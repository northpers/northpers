#!/usr/bin/env node
'use strict';

/**
 * nPanel install bootstrap and credential utility.
 *
 * Used by install.sh and by the `npanel` CLI:
 *   init                 prepare database, admin account, and access info
 *   password [value]     reset (or generate) the admin password
 *   username [value]     reset the admin username
 *   info                 print stored access information
 *   discovery            rescan the host and print a compact summary
 *   migrate              apply pending database migrations
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// `npanel info | head` must not crash with EPIPE.
process.stdout.on('error', (error) => {
  if (error.code === 'EPIPE') process.exit(0);
});

const ROOT = path.resolve(__dirname, '..', '..');
const ENV_FILE = path.join(ROOT, '.env');
require('dotenv').config({ path: ENV_FILE });

// The panel .env is authoritative, matching systemd EnvironmentFile semantics.
// Without this, DB_* / PORT values exported by the invoking shell could point
// an install at an unrelated application.
(function applyEnvFile() {
  let raw = '';
  try {
    raw = fs.readFileSync(ENV_FILE, 'utf8');
  } catch (error) {
    return;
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
    process.env[key] = value;
  });
})();

const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

const PANEL_HOME = process.env.NPANEL_HOME || ROOT;
const DATA_DIR = process.env.NPANEL_DATA_DIR || path.join(ROOT, 'data');
const ACCESS_FILE = path.join(DATA_DIR, 'access-info.json');

function out(message) {
  process.stdout.write(`${message}\n`);
}

function fail(message, code = 1) {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function dbTarget() {
  const defaultSocket = '/run/mysqld/mysqld.sock';
  const socket = process.env.DB_SOCKET || (fs.existsSync(defaultSocket) ? defaultSocket : '');
  if (socket) return { socketPath: socket };
  return { host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT) || 3306 };
}

function baseConnection(multipleStatements = false) {
  return {
    ...dbTarget(),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements,
  };
}

async function ensureDatabase() {
  const name = process.env.DB_NAME;
  if (!name || !/^[A-Za-z0-9_]+$/.test(name)) fail('DB_NAME is missing or invalid in the environment file');
  const conn = await mysql.createConnection(baseConnection());
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.end();
  out(`Database ready: ${name}`);
  return name;
}

async function tableExists(conn, database, table) {
  const [rows] = await conn.execute(
    'SELECT COUNT(*) AS count FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
    [database, table],
  );
  return Number(rows[0].count) > 0;
}

async function columnExists(conn, database, table, column) {
  const [rows] = await conn.execute(
    'SELECT COUNT(*) AS count FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?',
    [database, table, column],
  );
  return Number(rows[0].count) > 0;
}

async function importBaseSchema() {
  const database = process.env.DB_NAME;
  const conn = await mysql.createConnection({ ...baseConnection(true), database });
  try {
    if (await tableExists(conn, database, 'user_northline')) {
      out('Base schema already present; import skipped.');
      return false;
    }
    const dump = path.join(ROOT, 'northline.sql');
    if (!fs.existsSync(dump)) fail(`Base schema dump not found: ${dump}`);
    const sql = fs.readFileSync(dump, 'utf8');
    out('Importing base schema (northline.sql)...');
    await conn.query(sql);
    out('Base schema imported.');
    return true;
  } finally {
    await conn.end();
  }
}

async function ensureAdminColumns() {
  const database = process.env.DB_NAME;
  const conn = await mysql.createConnection({ ...baseConnection(), database });
  try {
    const wanted = [
      ['role', "VARCHAR(20) NOT NULL DEFAULT 'user'"],
      ['auth_version', 'INT NOT NULL DEFAULT 0'],
      ['csrf_token', 'VARCHAR(64) NULL'],
      ['name', 'VARCHAR(255) NULL'],
    ];
    for (const [column, definition] of wanted) {
      if (!(await columnExists(conn, database, 'user_northline', column))) {
        await conn.query(`ALTER TABLE user_northline ADD COLUMN \`${column}\` ${definition}`);
        out(`Added user_northline.${column}`);
      }
    }
  } finally {
    await conn.end();
  }
}

function randomPassword(length = 16) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789#%+=?';
  const bytes = crypto.randomBytes(length);
  let value = '';
  for (let i = 0; i < length; i += 1) value += alphabet[bytes[i] % alphabet.length];
  return value;
}

async function findAdmin(conn, database) {
  const username = process.env.NPANEL_ADMIN_USER || 'admin';
  const [rows] = await conn.execute(
    `SELECT id, username FROM user_northline WHERE role = 'admin' ORDER BY id LIMIT 1`,
  );
  if (rows.length) return rows[0];
  const [byName] = await conn.execute('SELECT id, username FROM user_northline WHERE username = ? LIMIT 1', [username]);
  return byName[0] || null;
}

async function upsertAdmin({ username, password, email }) {
  const database = process.env.DB_NAME;
  const conn = await mysql.createConnection({ ...baseConnection(), database });
  try {
    const existing = await findAdmin(conn, database);
    const hash = await bcrypt.hash(password, 10);
    if (existing) {
      await conn.execute(
        "UPDATE user_northline SET username = ?, password = ?, role = 'admin', auth_version = auth_version + 1 WHERE id = ?",
        [username, hash, existing.id],
      );
      out(`Admin account updated: ${username} (id ${existing.id})`);
      return existing.id;
    }
    const [[maxRow]] = await conn.query('SELECT COALESCE(MAX(id), 0) AS maxId FROM user_northline');
    const id = Number(maxRow.maxId) + 1;
    await conn.execute(
      "INSERT INTO user_northline (id, username, name, email, password, role, auth_version) VALUES (?, ?, 'nPanel Admin', ?, ?, 'admin', 0)",
      [id, username, email || 'admin@localhost', hash],
    );
    out(`Admin account created: ${username} (id ${id})`);
    return id;
  } finally {
    await conn.end();
  }
}

async function panelPort() {
  return Number(process.env.PORT || process.env.NPANEL_PORT || 9000);
}

function securityPath() {
  const value = String(process.env.NPANEL_SECURITY_PATH || '').trim().replace(/^\/+|\/+$/g, '');
  return /^[A-Za-z0-9_-]{4,64}$/.test(value) ? value : '';
}

async function publicAddress() {
  try {
    const discovery = require('../services/npanelDiscovery');
    const snapshot = await discovery.scan({ force: true });
    return snapshot.network.publicIpv4 || snapshot.network.localIpv4[0] || '127.0.0.1';
  } catch (error) {
    return '127.0.0.1';
  }
}

async function writeAccessInfo(extra = {}) {
  const port = await panelPort();
  const secret = securityPath();
  const host = extra.host || await publicAddress();
  const panelPath = '/AppNorthAdmin';
  const suffix = secret ? `/${secret}${panelPath}` : panelPath;
  const info = {
    port,
    securityPath: secret || null,
    externalUrl: `http://${host}:${port}${suffix}`,
    internalUrl: `http://127.0.0.1:${port}${suffix}`,
    panelUrl: `http://${host}:${port}${panelPath}`,
    host,
    updatedAt: new Date().toISOString(),
  };
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(ACCESS_FILE, JSON.stringify(info, null, 2), { mode: 0o600 });
  return info;
}

async function readAccessInfo() {
  try {
    return JSON.parse(fs.readFileSync(ACCESS_FILE, 'utf8'));
  } catch (error) {
    return writeAccessInfo();
  }
}

async function ensurePanelSettings(username) {
  try {
    const settings = require('../services/npanelSettings');
    await settings.ensureSchema();
    const existing = await settings.get('panel.admin_username', null);
    if (!existing) await settings.set('panel.admin_username', username);
  } catch (error) {
    out(`Panel settings warning: ${error.message}`);
  }
}

async function cmdInit() {
  await ensureDatabase();
  await importBaseSchema();
  await ensureAdminColumns();

  const username = process.env.NPANEL_ADMIN_USER || 'admin';
  const password = process.env.NPANEL_ADMIN_PASSWORD || '';
  const email = process.env.NPANEL_ADMIN_EMAIL || 'admin@localhost';

  let adminPassword = password;
  const existingAdmin = await (async () => {
    const conn = await mysql.createConnection({ ...baseConnection(), database: process.env.DB_NAME });
    try {
      return await findAdmin(conn, process.env.DB_NAME);
    } finally {
      await conn.end();
    }
  })();
  if (existingAdmin && !password) {
    out(`Admin account already exists: ${existingAdmin.username} (password unchanged)`);
    adminPassword = '';
  } else {
    adminPassword = password || randomPassword();
    await upsertAdmin({ username, password: adminPassword, email });
  }
  await ensurePanelSettings(existingAdmin ? existingAdmin.username : username);

  try {
    const { runMigrations } = require('../config/migrations');
    const result = await runMigrations();
    out(`Migrations: applied=${result.applied.length} failed=${result.failed.length} skipped=${result.skipped.length}`);
    if (result.failed.length) {
      result.failed.slice(0, 5).forEach((item) => out(`  failed: ${item.file}: ${item.error}`));
    }
  } catch (error) {
    out(`Migration warning: ${error.message}`);
  }

  const info = await writeAccessInfo();
  out(JSON.stringify({ adminUser: existingAdmin ? existingAdmin.username : username, adminPassword, access: info }));
}

async function cmdPassword(value) {
  const password = value || randomPassword();
  if (password.length < 8) fail('Password must be at least 8 characters');
  const username = process.env.NPANEL_ADMIN_USER || 'admin';
  await ensureDatabase();
  await upsertAdmin({ username, password });
  out(`PASSWORD=${password}`);
}

async function cmdUsername(value) {
  if (!value || !/^[A-Za-z0-9._-]{3,50}$/.test(value)) fail('Username must be 3-50 characters (letters, numbers, . _ -)');
  await ensureDatabase();
  const conn = await mysql.createConnection({ ...baseConnection(), database: process.env.DB_NAME });
  const admin = await findAdmin(conn, process.env.DB_NAME);
  await conn.end();
  if (!admin) fail('No admin account found');
  await upsertAdmin({ username: value, password: randomPassword(), email: 'admin@localhost' });
  out(`Username updated: ${value}`);
  out('A new random password was generated; run `npanel password <new>` to set a known one.');
}

async function cmdInfo() {
  const info = await readAccessInfo();
  out('');
  out('==================================================================');
  out('  nPanel Access Information');
  out('==================================================================');
  out(`  External Access URL : ${info.externalUrl}`);
  out(`  Internal Access URL : ${info.internalUrl}`);
  out(`  Admin Username      : ${process.env.NPANEL_ADMIN_USER || 'admin'}`);
  out(`  Security Entrance   : ${info.securityPath || 'disabled'}`);
  out('------------------------------------------------------------------');
  out('  Manage panel via CLI: run `npanel` in terminal');
  out('==================================================================');
  out('');
}

async function cmdDiscovery() {
  const discovery = require('../services/npanelDiscovery');
  const snapshot = await discovery.scan({ force: true });
  out(JSON.stringify({
    hostname: snapshot.identity.hostname,
    os: snapshot.identity.os.prettyName,
    arch: snapshot.identity.os.arch,
    wsl: snapshot.identity.os.wsl,
    publicIp: snapshot.network.publicIpv4,
    webServer: snapshot.webServer.engine,
    sites: snapshot.webServer.siteCount,
    runtimes: snapshot.runtimes.items.filter((item) => item.installed).map((item) => `${item.id}@${item.version}`),
    pm2: snapshot.processes.pm2.map((item) => item.name),
    ports: snapshot.processes.listeningPorts.map((item) => item.port),
    capabilities: snapshot.capabilities,
  }, null, 2));
}

async function cmdMigrate() {
  await ensureDatabase();
  const { runMigrations } = require('../config/migrations');
  const result = await runMigrations();
  out(`Migrations: applied=${result.applied.length} failed=${result.failed.length} skipped=${result.skipped.length}`);
  if (result.failed.length) process.exitCode = 2;
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  switch (command) {
    case 'init': return cmdInit();
    case 'password': return cmdPassword(args.join(' ').trim());
    case 'username': return cmdUsername(args.join(' ').trim());
    case 'info': return cmdInfo();
    case 'discovery': return cmdDiscovery();
    case 'migrate': return cmdMigrate();
    case 'access-write': return out(JSON.stringify(await writeAccessInfo()));
    case 'random-password': return out(randomPassword());
    default:
      fail('Usage: npanel-bootstrap <init|password|username|info|discovery|migrate>');
  }
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  if (process.env.NPANEL_DEBUG) process.stderr.write(`${error.stack}\n`);
  process.exit(1);
});
