'use strict';

/**
 * Runtime environment resolution for nPanel.
 *
 * The PRD forbids hardcoded deployment values. Every path, port, and log
 * location used by the panel is resolved here from the live environment with
 * safe fallbacks, so the same source tree can run on any Linux server.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

const NGINX_DIRS = [
  '/etc/nginx/sites-enabled',
  '/etc/nginx/sites-available',
  '/etc/nginx/conf.d',
];

const NGINX_LOG_DIR = '/var/log/nginx';

function parseEnvFile(file) {
  const out = {};
  let raw = '';
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (error) {
    return out;
  }
  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const index = trimmed.indexOf('=');
    if (index <= 0) return;
    const key = trimmed.slice(0, index).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return;
    let value = trimmed.slice(index + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  });
  return out;
}

let envCache = null;
function panelEnv() {
  if (envCache) return envCache;
  const fileEnv = parseEnvFile(path.join(PROJECT_ROOT, '.env'));
  envCache = { ...fileEnv, ...process.env };
  return envCache;
}

function appPort() {
  const env = panelEnv();
  const candidates = [env.PORT, env.NPANEL_PORT, env.APP_PORT];
  for (const candidate of candidates) {
    const port = Number(candidate);
    if (Number.isInteger(port) && port > 0 && port <= 65535) return port;
  }
  return 9000;
}

function securityPath() {
  const value = String(panelEnv().NPANEL_SECURITY_PATH || '').trim().replace(/^\/+|\/+$/g, '');
  return /^[A-Za-z0-9_-]{4,64}$/.test(value) ? value : '';
}

function projectRoot() {
  return PROJECT_ROOT;
}

function nginxConfigDirs() {
  return NGINX_DIRS.filter((dir) => {
    try {
      return fs.statSync(dir).isDirectory();
    } catch (error) {
      return false;
    }
  });
}

function readIfSmall(file, maxBytes = 512 * 1024) {
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > maxBytes) return null;
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    return null;
  }
}

/**
 * Pick the Nginx config that fronts the panel: the file that proxies to the
 * live application port, or that declares the panel hostname.
 */
function nginxConfigPath() {
  const port = appPort();
  const hostname = os.hostname();
  const candidates = [];
  for (const dir of nginxConfigDirs()) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir);
    } catch (error) {
      continue;
    }
    for (const entry of entries) {
      if (entry.includes('.bak') || entry.startsWith('.')) continue;
      const full = path.join(dir, entry);
      candidates.push(full);
    }
  }

  let best = null;
  let bestScore = 0;
  for (const file of candidates) {
    const content = readIfSmall(file);
    if (!content) continue;
    let score = 0;
    if (new RegExp(`proxy_pass[^;]*:${port}(?:[^0-9]|$)`).test(content)) score += 6;
    if (new RegExp(`listen[^;]*:${port}(?:[^0-9]|$)`).test(content)) score += 5;
    if (content.includes(hostname)) score += 2;
    if (/server_name\s+[^;]*npanel/.test(content)) score += 2;
    if (file.includes('sites-enabled')) score += 1;
    if (score > bestScore) {
      bestScore = score;
      best = file;
    }
  }
  if (best) return best;

  for (const fallback of ['/etc/nginx/sites-available/northline', '/etc/nginx/sites-available/default', '/etc/nginx/conf.d/default.conf']) {
    if (fs.existsSync(fallback)) return fallback;
  }
  return null;
}

function nginxFallbackPath() {
  for (const candidate of ['/etc/nginx/sites-available/default', '/etc/nginx/conf.d/default.conf']) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveLogPath(value) {
  if (!value) return null;
  const cleaned = String(value).split(/\s+/)[0].replace(/;$/, '');
  if (!cleaned || cleaned === 'off') return null;
  if (path.isAbsolute(cleaned)) return cleaned;
  return path.join(NGINX_LOG_DIR, cleaned);
}

function nginxLogPaths() {
  const fallback = {
    access: path.join(NGINX_LOG_DIR, 'access.log'),
    error: path.join(NGINX_LOG_DIR, 'error.log'),
    configPath: nginxConfigPath(),
  };
  const content = readIfSmall(fallback.configPath || '');
  if (!content) return fallback;
  const access = [];
  const error = [];
  const accessRe = /^\s*access_log\s+([^;]+);/gm;
  const errorRe = /^\s*error_log\s+([^;]+);/gm;
  let match;
  while ((match = accessRe.exec(content))) access.push(resolveLogPath(match[1]));
  while ((match = errorRe.exec(content))) error.push(resolveLogPath(match[1]));
  return {
    access: access.find(Boolean) || fallback.access,
    error: error.find(Boolean) || fallback.error,
    configPath: fallback.configPath,
  };
}

function cloudflaredConfigCandidates() {
  const home = os.homedir();
  return [
    process.env.CLOUDFLARED_CONFIG,
    '/etc/cloudflared/config.yml',
    '/etc/cloudflared/config.yaml',
    home ? path.join(home, '.cloudflared', 'config.yml') : null,
    home ? path.join(home, '.cloudflared', 'config.yaml') : null,
  ].filter(Boolean);
}

function cloudflaredConfigPath() {
  for (const candidate of cloudflaredConfigCandidates()) {
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch (error) {
      /* keep looking */
    }
  }
  return cloudflaredConfigCandidates()[1] || null;
}

function panelVersion() {
  try {
    return JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8')).version || '0.0.0';
  } catch (error) {
    return '0.0.0';
  }
}

function resetCache() {
  envCache = null;
}

module.exports = {
  PROJECT_ROOT,
  projectRoot,
  appPort,
  securityPath,
  panelEnv,
  panelVersion,
  nginxConfigDirs,
  nginxConfigPath,
  nginxFallbackPath,
  nginxLogPaths,
  cloudflaredConfigCandidates,
  cloudflaredConfigPath,
  parseEnvFile,
  resetCache,
};
