'use strict';

/**
 * Persistent nPanel system settings and first-run onboarding state.
 *
 * Values live in the `system_settings` table as JSON. Integration secrets are
 * encrypted with the panel vault and are never serialized back to the client.
 */

const db = require('../config/db');
const vault = require('./npanelVault');
const discovery = require('./npanelDiscovery');
const { normalizeDomain } = require('./northpersNPanel');

const TABLE = 'system_settings';
const SECRET_KEYS = new Set(['secret.cloudflare_token']);
let schemaReady = null;

async function ensureSchema() {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
    await db.execute(`CREATE TABLE IF NOT EXISTS ${TABLE} (
      setting_key VARCHAR(191) NOT NULL,
      setting_value LONGTEXT NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (setting_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  })().catch((error) => {
    schemaReady = null;
    throw error;
  });
  return schemaReady;
}

function decodeValue(raw) {
  if (raw === null || raw === undefined) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    return raw;
  }
}

async function rawGet(key) {
  await ensureSchema();
  const [rows] = await db.execute(`SELECT setting_value FROM ${TABLE} WHERE setting_key = ? LIMIT 1`, [key]);
  return rows.length ? decodeValue(rows[0].setting_value) : null;
}

async function get(key, fallback = null) {
  const value = await rawGet(key);
  return value === null || value === undefined ? fallback : value;
}

async function set(key, value) {
  await ensureSchema();
  await db.execute(
    `INSERT INTO ${TABLE} (setting_key, setting_value) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [key, JSON.stringify(value === undefined ? null : value)],
  );
  return value;
}

async function setMany(values) {
  await ensureSchema();
  const entries = Object.entries(values || {});
  for (const [key, value] of entries) {
    await set(key, value);
  }
  return entries.length;
}

async function allRaw() {
  await ensureSchema();
  const [rows] = await db.execute(`SELECT setting_key, setting_value, updated_at FROM ${TABLE}`);
  const out = {};
  rows.forEach((row) => {
    out[row.setting_key] = { value: decodeValue(row.setting_value), updatedAt: row.updated_at };
  });
  return out;
}

async function getSecret(key, envKey) {
  const encrypted = await rawGet(key);
  if (encrypted) {
    const value = await vault.decrypt(encrypted);
    if (value) return value;
  }
  if (envKey && process.env[envKey]) return String(process.env[envKey]).trim();
  return '';
}

async function setSecret(key, value, envKey) {
  const text = String(value || '').trim();
  if (!text) {
    await ensureSchema();
    await db.execute(`DELETE FROM ${TABLE} WHERE setting_key = ?`, [key]);
    if (envKey) delete process.env[envKey];
    return '';
  }
  const encrypted = await vault.encrypt(text);
  await set(key, encrypted);
  if (envKey) process.env[envKey] = text;
  return text;
}

async function integrationState() {
  const cloudflareToken = await getSecret('secret.cloudflare_token', 'CLOUDFLARE_API_TOKEN');
  let github = null;
  try {
    const gitcorn = require('./northpersNPanelGitcorn');
    const status = await gitcorn.getStatus();
    github = {
      configured: Boolean(status && status.account),
      account: status && status.account ? {
        login: status.account.login || null,
        avatarUrl: status.account.avatarUrl || null,
        repoCount: status.repoCount || 0,
      } : null,
    };
  } catch (error) {
    github = { configured: false, account: null, error: error.message };
  }
  return {
    cloudflare: {
      configured: Boolean(cloudflareToken),
      masked: cloudflareToken ? vault.mask(cloudflareToken) : '',
      source: cloudflareToken && process.env.CLOUDFLARE_API_TOKEN === cloudflareToken ? 'vault+env' : 'vault',
    },
    github,
  };
}

async function publicSettings() {
  const raw = await allRaw();
  const settings = {};
  Object.entries(raw).forEach(([key, entry]) => {
    if (SECRET_KEYS.has(key) || key.startsWith('secret.')) return;
    settings[key] = entry.value;
  });
  return {
    settings,
    integrations: await integrationState(),
  };
}

async function onboardingState() {
  const completed = await get('onboarding.completed', false);
  const dismissed = await get('onboarding.dismissed', false);
  const completedAt = await get('onboarding.completed_at', null);
  const identity = await get('onboarding.identity', null);
  return {
    completed: completed === true,
    dismissed: dismissed === true,
    completedAt,
    identity,
    integrations: await integrationState(),
  };
}

async function validateCloudflareToken(token) {
  try {
    const { verifyCloudflareToken } = require('./northpersNPanel');
    const result = await verifyCloudflareToken(token);
    return { ok: true, result };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

async function connectGithub(token) {
  const gitcorn = require('./northpersNPanelGitcorn');
  return gitcorn.connectGithub(token);
}

async function importDiscoveredSites(vhosts) {
  const list = Array.isArray(vhosts) && vhosts.length ? vhosts : (await discovery.scan({ force: true })).webServer.vhosts;
  const seen = new Set();
  const imported = [];
  const skipped = [];

  for (const vhost of list) {
    const rawName = (Array.isArray(vhost.serverNames) ? vhost.serverNames : [])
      .find((name) => typeof name === 'string' && name.includes('.') && name !== 'localhost');
    if (!rawName) {
      skipped.push({ site: (vhost.serverNames || [])[0] || vhost.file, reason: 'no_public_hostname' });
      continue;
    }
    let domain;
    try {
      domain = normalizeDomain(rawName);
    } catch (error) {
      skipped.push({ site: rawName, reason: error.message });
      continue;
    }
    if (seen.has(domain)) continue;
    seen.add(domain);

    const proxy = (vhost.proxies || []).find(Boolean) || '';
    const portMatch = proxy.match(/:(\d{2,5})(?:\/|$)/);
    const port = portMatch ? Number(portMatch[1]) : null;
    const target = proxy ? proxy.replace(/^https?:\/\//, '').split('/')[0].split(':')[0] : null;
    const description = `Imported from ${vhost.source === 'apache' ? 'Apache' : 'Nginx'} (${vhost.file})`;

    try {
      const [result] = await db.execute(
        `INSERT IGNORE INTO domains
          (domain, description, hosting_type, ssl_status, status, application_port, target_service)
         VALUES (?, ?, 'existing_server', ?, 'active', ?, ?)`,
        [domain, description.slice(0, 2000), vhost.ssl ? 'active' : 'not_configured', Number.isInteger(port) ? port : null, target ? target.slice(0, 255) : null],
      );
      if (result.affectedRows > 0) imported.push({ domain, port, source: vhost.source });
      else skipped.push({ site: domain, reason: 'already_exists' });
    } catch (error) {
      skipped.push({ site: domain, reason: error.message });
    }
  }

  await setMany({
    'discovery.last_import_at': new Date().toISOString(),
    'discovery.last_import_summary': { imported: imported.length, skipped: skipped.length },
  });

  return {
    imported: imported.length,
    skipped: skipped.length,
    importedDomains: imported,
    skippedDomains: skipped.slice(0, 50),
  };
}

async function completeOnboarding(input = {}) {
  const serverName = typeof input.serverName === 'string' ? input.serverName.trim().slice(0, 253) : '';
  const webRoot = typeof input.webRoot === 'string' ? input.webRoot.trim().slice(0, 4096) : '';
  if (webRoot && !webRoot.startsWith('/')) {
    const error = new Error('Web root must be an absolute path');
    error.statusCode = 400;
    throw error;
  }

  const identity = {
    serverName: serverName || (await get('onboarding.identity.serverName', '')),
    webRoot,
    confirmedAt: new Date().toISOString(),
  };

  await setMany({
    'onboarding.identity': identity,
    'onboarding.completed': true,
    'onboarding.dismissed': false,
    'onboarding.completed_at': identity.confirmedAt,
    'panel.server_name': identity.serverName,
    'panel.web_root': identity.webRoot,
  });

  const result = {
    identity,
    integrations: { cloudflare: null, github: null },
    imported: null,
  };

  const cloudflareToken = typeof input.cloudflareToken === 'string' ? input.cloudflareToken.trim() : '';
  if (cloudflareToken) {
    const verification = await validateCloudflareToken(cloudflareToken);
    if (!verification.ok) {
      const error = new Error(`Cloudflare token rejected: ${verification.error}`);
      error.statusCode = 400;
      throw error;
    }
    await setSecret('secret.cloudflare_token', cloudflareToken, 'CLOUDFLARE_API_TOKEN');
    await set('integrations.cloudflare.verified_at', new Date().toISOString());
    result.integrations.cloudflare = { connected: true, masked: vault.mask(cloudflareToken) };
  }

  const githubToken = typeof input.githubToken === 'string' ? input.githubToken.trim() : '';
  if (githubToken) {
    const account = await connectGithub(githubToken);
    await set('integrations.github.connected_at', new Date().toISOString());
    result.integrations.github = { connected: true, account: account.account || null };
  }

  if (input.importSites) {
    result.imported = await importDiscoveredSites();
  }

  return result;
}

async function dismissOnboarding() {
  await setMany({
    'onboarding.dismissed': true,
    'onboarding.dismissed_at': new Date().toISOString(),
  });
  return onboardingState();
}

/**
 * Load encrypted integration secrets into process.env during startup so
 * existing services keep reading one source of truth.
 */
async function loadSecretsIntoEnv() {
  try {
    const cloudflareToken = await getSecret('secret.cloudflare_token', 'CLOUDFLARE_API_TOKEN');
    if (cloudflareToken && !process.env.CLOUDFLARE_API_TOKEN) {
      process.env.CLOUDFLARE_API_TOKEN = cloudflareToken;
    }
  } catch (error) {
    console.error('[nPanel Settings] Unable to load integration secrets:', error.message);
  }
}

module.exports = {
  TABLE,
  ensureSchema,
  get,
  set,
  setMany,
  allRaw,
  publicSettings,
  onboardingState,
  completeOnboarding,
  dismissOnboarding,
  importDiscoveredSites,
  getSecret,
  setSecret,
  integrationState,
  loadSecretsIntoEnv,
};
