'use strict';

/**
 * Northpers nPanel operations service.
 *
 * Every operation in this module uses fixed executables and validated
 * arguments. No user supplied value is ever passed to a shell.
 */

const fs = require('fs');
const fsp = fs.promises;
const net = require('net');
const os = require('os');
const path = require('path');
const { execFile, execFileSync } = require('child_process');
const yaml = require('js-yaml');
const db = require('../config/db');
const {
  normalizeDomain,
  normalizeZoneId,
  getCloudflareToken,
  cloudflareRequest,
} = require('./northpersNPanel');
const { inspectCloudflared, parseTunnelConfig } = require('./northpersNPanelTunnel');

const npanelEnv = require('../utils/npanelEnv');
const ROOT_DIR = npanelEnv.projectRoot();
const BACKUP_DIR = path.join(ROOT_DIR, 'backups', 'npanel');
const SCRIPTS_DIR = path.join(ROOT_DIR, 'backups', 'scripts');
// Resolved from the live host, never hardcoded (PRD zero-hardcode rule).
const NGINX_CONFIG = npanelEnv.nginxConfigPath();
const NGINX_FALLBACK = npanelEnv.nginxFallbackPath();
const CLOUDFLARED_CONFIG = npanelEnv.cloudflaredConfigPath();
const APP_PORT = npanelEnv.appPort();
const BACKUP_NAME_PATTERN = /^(?:db-\d{8}-\d{6}\.sql\.gz|config-\d{8}-\d{6}\.tar\.gz)$/;
const MAX_LOG_LINES = 500;

function commandResult(command, args, options = {}) {
  try {
    return {
      available: true,
      success: true,
      output: execFileSync(command, args, {
        encoding: 'utf8',
        timeout: options.timeout || 8000,
        maxBuffer: options.maxBuffer || 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: options.env || process.env,
      }).trim(),
    };
  } catch (error) {
    return {
      available: error.code !== 'ENOENT',
      success: false,
      output: [error.stdout, error.stderr]
        .filter(Boolean)
        .map((value) => String(value).trim())
        .filter(Boolean)
        .join('\n') || error.message,
      exitCode: Number.isInteger(error.status) ? error.status : null,
    };
  }
}

function commandResultAsync(command, args, options = {}) {
  return new Promise((resolve) => {
    execFile(command, args, {
      encoding: 'utf8',
      timeout: options.timeout || 15000,
      maxBuffer: options.maxBuffer || 4 * 1024 * 1024,
      env: options.env || process.env,
    }, (error, stdout, stderr) => {
      resolve({
        available: !error || error.code !== 'ENOENT',
        success: !error,
        output: [stdout, stderr].filter(Boolean).map((value) => String(value).trim()).filter(Boolean).join('\n')
          || (error ? error.message : ''),
        exitCode: error && Number.isInteger(error.code) ? error.code : null,
      });
    });
  });
}

function serviceStatus(name) {
  const result = commandResult('systemctl', ['is-active', name], { timeout: 3000 });
  return result.output || (result.available ? 'unknown' : 'unavailable');
}

function readTextFile(filePath, maximumBytes = 1024 * 1024) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > maximumBytes) return null;
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function firstReadable(paths) {
  for (const candidate of paths) {
    if (!candidate) continue;
    const content = readTextFile(candidate);
    if (content !== null) return { path: candidate, content };
  }
  return null;
}

function parseNginxServerNames(content) {
  const names = [];
  const regex = /server_name\s+([^;]+);/g;
  let match;
  while ((match = regex.exec(content || '')) !== null) {
    for (const name of match[1].trim().split(/\s+/)) {
      if (name && name !== '_' && !names.includes(name)) names.push(name);
    }
  }
  return names;
}

function parseNginxRoots(content) {
  const roots = [];
  const regex = /^\s*root\s+([^;]+);/gm;
  let match;
  while ((match = regex.exec(content || '')) !== null) {
    const value = match[1].trim().replace(/^['"]|['"]$/g, '');
    if (value && !roots.includes(value)) roots.push(value);
  }
  return roots;
}

function parseNginxListens(content) {
  const listens = [];
  const regex = /^\s*listen\s+([^;]+);/gm;
  let match;
  while ((match = regex.exec(content || '')) !== null) {
    if (!listens.includes(match[1].trim())) listens.push(match[1].trim());
  }
  return listens;
}

function getDiskUsage() {
  const result = commandResult('df', ['-B1', '/'], { timeout: 3000 });
  if (!result.success) return null;
  const lines = result.output.split(/\r?\n/);
  if (lines.length < 2) return null;
  const parts = lines[1].trim().split(/\s+/);
  const total = Number(parts[1]);
  const used = Number(parts[2]);
  const free = Number(parts[3]);
  if (![total, used, free].every(Number.isFinite)) return null;
  return {
    total,
    used,
    free,
    percent: total > 0 ? Math.round((used / total) * 100) : 0,
  };
}

function getPm2ProcessesRaw() {
  const result = commandResult('pm2', ['jlist'], { timeout: 5000, maxBuffer: 4 * 1024 * 1024 });
  if (!result.success) return [];
  try {
    return JSON.parse(result.output || '[]');
  } catch {
    return [];
  }
}

function getListeningPortInfo() {
  const result = commandResult('ss', ['-tlnp'], { timeout: 4000 });
  const pidPorts = new Map();
  const ports = new Set();
  if (!result.success || !result.output) return { pidPorts, ports: [] };
  for (const line of result.output.split(/\r?\n/)) {
    const portMatch = line.match(/:(\d+)\s+\S+:\*/);
    if (!portMatch) continue;
    const port = Number(portMatch[1]);
    if (Number.isInteger(port) && port > 0) ports.add(port);
    const pidMatches = line.matchAll(/pid=(\d+)/g);
    for (const m of pidMatches) {
      const pid = Number(m[1]);
      if (!pidPorts.has(pid)) pidPorts.set(pid, []);
      if (!pidPorts.get(pid).includes(port)) pidPorts.get(pid).push(port);
    }
  }
  return { pidPorts, ports: [...ports].sort((a, b) => a - b) };
}

function getPm2Processes() {
  const list = getPm2ProcessesRaw();
  const { pidPorts } = getListeningPortInfo();
  return list.map((proc) => {
    const envPort = proc.pm2_env?.PORT ? Number(proc.pm2_env.PORT) : null;
    const detectedPorts = proc.pid && pidPorts.has(proc.pid) ? pidPorts.get(proc.pid) : [];
    const port = detectedPorts[0] || envPort || null;
    return {
      pm_id: proc.pm_id,
      name: proc.name,
      pid: proc.pid,
      port,
      cwd: proc.pm2_env?.pm_cwd || null,
      status: proc.pm2_env?.status || 'unknown',
      cpu: proc.monit?.cpu || 0,
      memory: proc.monit?.memory || 0,
      restarts: proc.pm2_env?.restart_time || 0,
      uptime: proc.pm2_env?.pm_uptime || 0,
    };
  });
}

async function safeDbQuery(sql, params = []) {
  try {
    const [rows] = await db.execute(sql, params);
    return rows;
  } catch (error) {
    return [];
  }
}

async function getOverview() {
  const [statusRows, subdomainRows, dnsRows, activityRows] = await Promise.all([
    safeDbQuery('SELECT status, COUNT(*) AS count FROM domains GROUP BY status'),
    safeDbQuery('SELECT COUNT(*) AS count FROM subdomains'),
    safeDbQuery('SELECT COUNT(*) AS count FROM dns_records'),
    safeDbQuery(
      `SELECT id, domain_id, admin_username, action, execution_status, error_message, created_at
       FROM domain_activity_logs ORDER BY created_at DESC LIMIT 8`,
    ),
  ]);

  const statusCounts = { total: 0, active: 0, pending: 0, suspended: 0, error: 0 };
  for (const row of statusRows) {
    const count = Number(row.count) || 0;
    statusCounts.total += count;
    if (Object.prototype.hasOwnProperty.call(statusCounts, row.status)) statusCounts[row.status] = count;
  }

  const cpus = os.cpus();
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();
  const load = os.loadavg();

  let tunnel = null;
  let tunnelError = null;
  try {
    tunnel = inspectCloudflared();
  } catch (error) {
    tunnelError = error.message;
  }

  const nginxContent = firstReadable([NGINX_CONFIG, NGINX_FALLBACK]);

  return {
    generatedAt: new Date().toISOString(),
    resources: {
      cpu: {
        cores: cpus.length,
        model: cpus[0]?.model || 'Unknown',
        load1: Number(load[0].toFixed(2)),
        usagePercent: cpus.length ? Math.min(100, Math.round((load[0] / cpus.length) * 100)) : 0,
      },
      memory: {
        total: totalMemory,
        free: freeMemory,
        used: totalMemory - freeMemory,
        percent: totalMemory ? Math.round(((totalMemory - freeMemory) / totalMemory) * 100) : 0,
      },
      disk: getDiskUsage(),
      uptime: os.uptime(),
      hostname: os.hostname(),
      platform: `${os.type()} ${os.release()}`,
    },
    services: {
      nginx: serviceStatus('nginx'),
      cloudflared: serviceStatus('cloudflared'),
      mysql: serviceStatus('mysql'),
    },
    domains: statusCounts,
    subdomains: Number(subdomainRows[0]?.count) || 0,
    dnsRecords: Number(dnsRows[0]?.count) || 0,
    pm2: getPm2Processes(),
    hosting: {
      nginxConfigPath: nginxContent?.path || null,
      cloudflaredConfigPath: fs.existsSync(CLOUDFLARED_CONFIG) ? CLOUDFLARED_CONFIG : null,
      applicationPort: APP_PORT,
      serverNames: parseNginxServerNames(nginxContent?.content || ''),
    },
    tunnel: tunnel ? {
      installation: tunnel.installation,
      service: tunnel.service,
      connector: tunnel.connector,
      configuration: {
        detected: tunnel.configuration.detected,
        path: tunnel.configuration.path,
        tunnelId: tunnel.configuration.tunnelId,
        routeCount: tunnel.configuration.routes.length,
        hasFallbackRoute: tunnel.configuration.hasFallbackRoute,
      },
    } : null,
    tunnelError,
    cloudflare: {
      configured: Boolean(getCloudflareToken()),
    },
    recentActivity: activityRows,
  };
}

async function getOperationsSummary() {
  const [{ ports }, backups] = await Promise.all([
    Promise.resolve(getListeningPortInfo()),
    listBackups().catch(() => []),
  ]);
  const npm = commandResult('npm', ['--version'], { timeout: 3000 });
  const latestBackup = backups[0] || null;
  return {
    generatedAt: new Date().toISOString(),
    runtime: {
      node: process.version,
      npm: npm.success ? npm.output : null,
      pid: process.pid,
      environment: process.env.NODE_ENV || 'development',
    },
    network: {
      listeningPorts: ports,
      count: ports.length,
    },
    backups: {
      count: backups.length,
      latest: latestBackup ? {
        name: latestBackup.name,
        type: latestBackup.type,
        size: latestBackup.size,
        modifiedAt: latestBackup.modifiedAt,
      } : null,
    },
    scheduler: {
      cronReadable: Boolean(commandResult('crontab', ['-l'], { timeout: 3000 }).success),
    },
  };
}

async function getHealthCheck() {
  const [overview, operations] = await Promise.all([getOverview(), getOperationsSummary()]);
  const serviceCheck = (label, value) => ({
    key: label.toLowerCase().replace(/\s+/g, '-'),
    label,
    status: value === 'active' || value === 'configured' ? 'ok' : (value === 'unknown' ? 'warn' : 'info'),
    detail: value || 'unknown',
  });
  const checks = [
    serviceCheck('Nginx', overview.services.nginx),
    serviceCheck('MySQL', overview.services.mysql),
    serviceCheck('Cloudflare Tunnel', overview.services.cloudflared),
    {
      key: 'disk', label: 'Disk capacity',
      status: !overview.resources.disk || overview.resources.disk.percent >= 90 ? 'warn' : 'ok',
      detail: overview.resources.disk ? `${overview.resources.disk.percent}% used` : 'unavailable',
    },
    {
      key: 'memory', label: 'Memory capacity',
      status: overview.resources.memory.percent >= 90 ? 'warn' : 'ok',
      detail: `${overview.resources.memory.percent}% used`,
    },
    {
      key: 'backup', label: 'Backup availability',
      status: operations.backups.count > 0 ? 'ok' : 'warn',
      detail: operations.backups.count > 0 ? `${operations.backups.count} archive(s)` : 'No backup archive found',
    },
  ];
  return {
    generatedAt: new Date().toISOString(),
    summary: {
      ok: checks.filter((item) => item.status === 'ok').length,
      warn: checks.filter((item) => item.status === 'warn').length,
      total: checks.length,
    },
    checks,
  };
}

async function getStorageSummary() {
  const disk = getDiskUsage();
  let directories = [];
  try {
    const entries = await fsp.readdir(ROOT_DIR, { withFileTypes: true });
    directories = await Promise.all(entries.filter((entry) => entry.isDirectory()).slice(0, 40).map(async (entry) => {
      const target = path.join(ROOT_DIR, entry.name);
      const result = commandResult('du', ['-sb', target], { timeout: 5000 });
      const size = result.success ? Number(String(result.output).split(/\s+/)[0]) : 0;
      return { name: entry.name, path: target, size: Number.isFinite(size) ? size : 0 };
    }));
    directories.sort((a, b) => b.size - a.size);
  } catch {
    directories = [];
  }
  return {
    generatedAt: new Date().toISOString(),
    mount: { path: '/', ...(disk || {}) },
    projectRoot: ROOT_DIR,
    directories: directories.slice(0, 12),
  };
}

function getServerUpdates() {
  const managers = [
    { name: 'apt', command: 'apt', args: ['list', '--upgradable'] },
    { name: 'dnf', command: 'dnf', args: ['check-update', '--quiet'] },
    { name: 'yum', command: 'yum', args: ['check-update', '--quiet'] },
  ];
  const manager = managers.find((item) => commandResult(item.command, ['--version'], { timeout: 2500 }).available) || null;
  let output = '';
  let available = false;
  if (manager) {
    const result = commandResult(manager.command, manager.args, { timeout: 15000, maxBuffer: 2 * 1024 * 1024 });
    output = result.output || '';
    available = result.available;
  }
  const lines = output.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const updates = manager?.name === 'apt'
    ? lines.filter((line) => line.includes('/') && !line.toLowerCase().startsWith('listing')).length
    : lines.filter((line) => !line.toLowerCase().startsWith('last metadata')).length;
  return {
    generatedAt: new Date().toISOString(),
    packageManager: manager?.name || null,
    available,
    updates,
    rebootRequired: fs.existsSync('/var/run/reboot-required'),
    note: manager ? 'Package inventory is read-only. nPanel never installs updates automatically.' : 'No supported package manager detected.',
  };
}

function getMailStatus() {
  const postfix = serviceStatus('postfix');
  const dovecot = serviceStatus('dovecot');
  const postfixInstalled = commandResult('postconf', ['mail_version'], { timeout: 3000 });
  const dovecotInstalled = commandResult('dovecot', ['--version'], { timeout: 3000 });
  return {
    generatedAt: new Date().toISOString(),
    installed: postfixInstalled.available || dovecotInstalled.available,
    postfix: { installed: postfixInstalled.available, service: postfix },
    dovecot: { installed: dovecotInstalled.available, service: dovecot },
    management: 'read-only',
    note: 'Mail accounts and delivery rules are not modified by nPanel. Configure the mail stack at OS level first.',
  };
}

function probeTcpPort(host, port, timeoutMs = 750) {
  return new Promise((resolve) => {
    const targetPort = Number(port);
    if (!Number.isInteger(targetPort) || targetPort < 1 || targetPort > 65535) {
      return resolve(false);
    }
    const targetHost = host && host !== '*' ? host : '127.0.0.1';
    const socket = net.createConnection({ host: targetHost, port: targetPort });
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function getNginxSites() {
  try {
    const availDir = '/etc/nginx/sites-available';
    const enabledDir = '/etc/nginx/sites-enabled';
    if (!fs.existsSync(availDir)) return [];
    const files = fs.readdirSync(availDir).filter((name) => !name.endsWith('.bak') && !name.startsWith('.'));
    return files.map((name) => ({
      name,
      path: path.join(availDir, name),
      enabled: fs.existsSync(path.join(enabledDir, name)),
    }));
  } catch {
    return [];
  }
}

async function getHostingConfig() {
  const nginx = firstReadable([NGINX_CONFIG, NGINX_FALLBACK]);
  const cloudflared = readTextFile(CLOUDFLARED_CONFIG);
  const tunnel = cloudflared ? parseTunnelConfig(cloudflared) : null;
  let yamlDoc = null;
  if (cloudflared) {
    try {
      yamlDoc = yaml.load(cloudflared);
    } catch {
      yamlDoc = null;
    }
  }

  const yamlIngress = Array.isArray(yamlDoc?.ingress) ? yamlDoc.ingress : [];
  const fallbackEntry = yamlIngress.find((entry) => entry && !entry.hostname && entry.service);
  const baseRoutes = tunnel?.routes || [];
  const enrichedRoutes = await Promise.all(baseRoutes.map(async (route) => {
    const rawEntry = yamlIngress.find((entry) => entry && String(entry.hostname || '').toLowerCase() === String(route.hostname || '').toLowerCase());
    const svc = route.service || {};
    const reachable = svc.port ? await probeTcpPort(svc.host || '127.0.0.1', svc.port) : null;
    return {
      ...route,
      rawService: rawEntry?.service || svc.label || '',
      noTLSVerify: Boolean(rawEntry?.originRequest?.noTLSVerify),
      httpHostHeader: rawEntry?.originRequest?.httpHostHeader || '',
      reachable,
    };
  }));

  const { ports: listeningPorts } = getListeningPortInfo();

  return {
    applicationRoot: ROOT_DIR,
    applicationPort: APP_PORT,
    nginx: {
      path: nginx?.path || null,
      exists: Boolean(nginx),
      serverNames: parseNginxServerNames(nginx?.content || ''),
      roots: parseNginxRoots(nginx?.content || ''),
      listens: parseNginxListens(nginx?.content || ''),
      sites: getNginxSites(),
      config: nginx?.content || null,
    },
    cloudflared: {
      path: fs.existsSync(CLOUDFLARED_CONFIG) ? CLOUDFLARED_CONFIG : null,
      exists: Boolean(cloudflared),
      tunnelId: tunnel?.tunnelId || null,
      routes: enrichedRoutes,
      hasFallbackRoute: tunnel?.hasFallbackRoute || false,
      fallbackService: fallbackEntry?.service || 'http_status:404',
    },
    runtime: {
      node: process.version,
      pm2: getPm2Processes(),
      listeningPorts,
      user: os.userInfo().username,
    },
    ssl: getLocalCertificate(),
    services: {
      nginx: serviceStatus('nginx'),
      cloudflared: serviceStatus('cloudflared'),
    },
  };
}

function getLocalCertificate() {
  const candidates = [
    '/etc/nginx/ssl/cert.pem',
    '/etc/ssl/certs/ssl-cert-snakeoil.pem',
    '/etc/letsencrypt/live',
  ];
  const certificatePath = candidates[0];
  if (!fs.existsSync(certificatePath)) {
    return {
      source: 'Cloudflare (proxy)',
      available: false,
      managedBy: 'cloudflare',
      note: 'No local certificate file was found at /etc/nginx/ssl/cert.pem. When the domain is proxied by Cloudflare, TLS is terminated at the Cloudflare edge.',
    };
  }
  const result = commandResult('openssl', [
    'x509', '-in', certificatePath, '-noout', '-subject', '-issuer', '-dates', '-serial', '-fingerprint', '-sha256',
  ]);
  if (!result.success) {
    return {
      source: 'Local certificate',
      available: false,
      managedBy: 'local',
      path: certificatePath,
      error: 'Certificate exists but could not be inspected.',
    };
  }
  return {
    source: 'Local certificate',
    available: true,
    managedBy: 'local',
    path: certificatePath,
    details: result.output,
  };
}

function getFtpStatus() {
  const installed = commandResult('which', ['vsftpd'], { timeout: 3000 });
  const service = serviceStatus('vsftpd');
  const config = readTextFile('/etc/vsftpd.conf');
  return {
    installed: installed.success && Boolean(installed.output),
    service,
    configReadable: Boolean(config),
    note: installed.success
      ? 'FTP service state is read from systemd. Account management is intentionally restricted to the server administrator.'
      : 'vsftpd is not installed on this server. Install it with the operating system package manager before creating FTP accounts.',
  };
}

function getCronStatus() {
  const result = commandResult('crontab', ['-l'], { timeout: 3000 });
  const lines = result.success
    ? result.output.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
    : [];
  const crontabEntries = lines.map((line) => {
    const parts = line.split(/\s+/);
    if (parts.length < 6) return { schedule: '', command: line, managed: false };
    return {
      schedule: parts.slice(0, 5).join(' '),
      command: parts.slice(5).join(' '),
      managed: false,
    };
  });
  return {
    user: os.userInfo().username,
    readable: result.success,
    entries: crontabEntries,
    note: 'Only the current administrator crontab is shown. Arbitrary shell commands are never created by nPanel.',
  };
}

async function listBackups() {
  try {
    const entries = await fsp.readdir(BACKUP_DIR, { withFileTypes: true });
    const backups = [];
    for (const entry of entries) {
      if (!entry.isFile() || !BACKUP_NAME_PATTERN.test(entry.name)) continue;
      const stat = await fsp.stat(path.join(BACKUP_DIR, entry.name));
      backups.push({
        name: entry.name,
        type: entry.name.startsWith('db-') ? 'database' : 'configuration',
        size: stat.size,
        createdAt: stat.birthtime.toISOString(),
        modifiedAt: stat.mtime.toISOString(),
        downloadUrl: `/api/admin/npanel/backups/${encodeURIComponent(entry.name)}/download`,
      });
    }
    backups.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
    return backups;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function timestamp() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`;
}

async function createDatabaseBackup() {
  const { DB_USER, DB_PASSWORD, DB_NAME } = process.env;
  if (!DB_USER || !DB_NAME) throw new Error('Database credentials are not configured on the server.');
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
  const stamp = timestamp();
  const sqlFile = path.join(BACKUP_DIR, `db-${stamp}.sql`);
  const gzipFile = `${sqlFile}.gz`;

  const dump = await commandResultAsync('mysqldump', [
    '--no-defaults',
    '--single-transaction',
    '--quick',
    '--routines',
    '--triggers',
    '--events',
    '--no-tablespaces',
    '--user', DB_USER,
    '--result-file', sqlFile,
    DB_NAME,
  ], {
    timeout: 10 * 60 * 1000,
    env: { ...process.env, MYSQL_PWD: DB_PASSWORD || '' },
  });

  if (!dump.success) {
    await fsp.rm(sqlFile, { force: true }).catch(() => {});
    throw new Error(`Database backup failed: ${dump.output || 'mysqldump returned an error'}`);
  }

  const gzip = await commandResultAsync('gzip', ['-f', sqlFile], { timeout: 5 * 60 * 1000 });
  if (!gzip.success) {
    await fsp.rm(sqlFile, { force: true }).catch(() => {});
    throw new Error(`Database backup compression failed: ${gzip.output}`);
  }

  const stat = await fsp.stat(gzipFile);
  return { name: path.basename(gzipFile), type: 'database', size: stat.size, createdAt: stat.birthtime.toISOString() };
}

async function createConfigurationBackup() {
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
  const stamp = timestamp();
  const archive = path.join(BACKUP_DIR, `config-${stamp}.tar.gz`);
  const files = [];
  if (fs.existsSync(NGINX_CONFIG)) files.push(NGINX_CONFIG);
  if (fs.existsSync(CLOUDFLARED_CONFIG)) files.push(CLOUDFLARED_CONFIG);
  if (!files.length) throw new Error('No configuration files were readable for backup.');
  const args = ['-czf', archive, '-C', '/', ...files.map((file) => file.replace(/^\//, ''))];
  const result = await commandResultAsync('tar', args, { timeout: 60000 });
  if (!result.success) {
    await fsp.rm(archive, { force: true }).catch(() => {});
    throw new Error(`Configuration backup failed: ${result.output}`);
  }
  const stat = await fsp.stat(archive);
  return { name: path.basename(archive), type: 'configuration', size: stat.size, createdAt: stat.birthtime.toISOString() };
}

async function createBackup(type) {
  if (type === 'database') return createDatabaseBackup();
  if (type === 'configuration') return createConfigurationBackup();
  const error = new Error('Backup type must be "database" or "configuration"');
  error.statusCode = 400;
  throw error;
}

function resolveBackup(name) {
  if (typeof name !== 'string' || !BACKUP_NAME_PATTERN.test(name)) {
    const error = new Error('Invalid backup name');
    error.statusCode = 400;
    throw error;
  }
  const resolved = path.resolve(BACKUP_DIR, name);
  if (path.dirname(resolved) !== path.resolve(BACKUP_DIR)) {
    const error = new Error('Invalid backup path');
    error.statusCode = 400;
    throw error;
  }
  return resolved;
}

async function deleteBackup(name) {
  const filePath = resolveBackup(name);
  try {
    await fsp.unlink(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      const notFound = new Error('Backup not found');
      notFound.statusCode = 404;
      throw notFound;
    }
    throw error;
  }
  return { name };
}

function buildDomainRouting(domain, hosting) {
  const nginxContent = hosting.nginx?.config;
  if (!nginxContent) {
    const error = new Error('The Nginx configuration could not be read');
    error.statusCode = 503;
    throw error;
  }
  const domainName = normalizeDomain(domain.domain);
  const zoneName = domain.domain;
  const serverNameMatch = nginxContent.match(/server_name\s+([^;]+);/);
  if (!serverNameMatch) {
    const error = new Error('The Nginx configuration has no server_name directive to update');
    error.statusCode = 409;
    throw error;
  }
  const currentNames = serverNameMatch[1].trim().split(/\s+/);
  const proposedNames = [...new Set([...currentNames, domainName])];
  const proposedNginx = nginxContent.replace(
    /server_name\s+[^;]+;/,
    `server_name ${proposedNames.join(' ')};`,
  );

  const tunnelConfig = readTextFile(CLOUDFLARED_CONFIG);
  if (!tunnelConfig) {
    const error = new Error('The Cloudflare Tunnel configuration could not be read');
    error.statusCode = 503;
    throw error;
  }

  const parsedTunnel = parseTunnelConfig(tunnelConfig);
  const existingRoutes = parsedTunnel.routes
    .filter((route) => route.hostname && route.hostname !== domainName)
    .map((route) => {
      const kind = ['http', 'https', 'tcp', 'ssh'].includes(route.service.kind) ? route.service.kind : 'http';
      const host = route.service.host || '[::1]';
      const port = route.service.port || APP_PORT;
      return { hostname: route.hostname, service: `${kind}://${host}:${port}` };
    });

  const existingDomainRoute = parsedTunnel.routes.find((route) => route.hostname === domainName);
  const targetPort = Number(domain.application_port) || APP_PORT;
  const domainService = existingDomainRoute
    ? (() => {
      const kind = ['http', 'https', 'tcp', 'ssh'].includes(existingDomainRoute.service.kind)
        ? existingDomainRoute.service.kind
        : 'http';
      return `${kind}://${existingDomainRoute.service.host || '[::1]'}:${existingDomainRoute.service.port || targetPort}`;
    })()
    : `http://[::1]:${targetPort}`;
  const proposedRoutes = [...existingRoutes, { hostname: domainName, service: domainService }];
  const alreadyInNginx = currentNames.includes(domainName);
  const alreadyInTunnel = Boolean(existingDomainRoute);
  const effectivePort = existingDomainRoute
    ? Number(existingDomainRoute.service.port) || targetPort
    : targetPort;

  // Preserve the original tunnel configuration (credentials-file and any
  // advanced route options) and only insert the new hostname route. Rewriting
  // the whole YAML from parsed fields would drop unsupported keys.
  let proposedTunnel = tunnelConfig;
  if (!alreadyInTunnel) {
    const newRoute = `  - hostname: ${domainName}\n    service: ${domainService}`;
    const fallbackPattern = /^([ \t]*-\s*service:\s*http_status:404[^\n]*)$/m;
    if (fallbackPattern.test(tunnelConfig)) {
      proposedTunnel = tunnelConfig.replace(fallbackPattern, `${newRoute}\n$1`);
    } else {
      proposedTunnel = `${tunnelConfig.replace(/\s*$/, '')}\n${newRoute}\n`;
    }
  }

  return {
    domain: domainName,
    zone: zoneName,
    applicationPort: effectivePort,
    alreadyInNginx,
    alreadyInTunnel,
    needsChange: !alreadyInNginx || !alreadyInTunnel,
    nginx: {
      serverNames: proposedNames,
      preview: proposedNginx,
    },
    cloudflared: {
      routes: proposedRoutes,
      preview: proposedTunnel,
    },
  };
}

async function previewDomainRouting(domainId) {
  const [rows] = await db.execute(
    'SELECT id, domain, application_port, target_service, hosting_type FROM domains WHERE id = ?',
    [domainId],
  );
  if (!rows.length) {
    const error = new Error('Domain not found');
    error.statusCode = 404;
    throw error;
  }
  const hosting = await getHostingConfig();
  return buildDomainRouting(rows[0], hosting);
}

async function writeScriptFile(prefix, content) {
  await fsp.mkdir(SCRIPTS_DIR, { recursive: true });
  const filePath = path.join(SCRIPTS_DIR, `${prefix}-${Date.now()}.conf`);
  await fsp.writeFile(filePath, content, { mode: 0o644 });
  return filePath;
}

function sudoResult(args) {
  return commandResult('sudo', ['-n', ...args], { timeout: 30000 });
}

async function applyDomainRouting(domainId, confirmation) {
  const preview = await previewDomainRouting(domainId);
  if (confirmation !== preview.domain) {
    const error = new Error('Type the exact domain name to confirm the live routing change');
    error.statusCode = 400;
    throw error;
  }
  if (!preview.needsChange) {
    return { applied: false, message: 'Domain routing is already configured in Nginx and the Cloudflare Tunnel; no change was applied.', preview };
  }

  const steps = [];

  if (!preview.alreadyInNginx) {
    const hosting = await getHostingConfig();
    const nginxBackup = await writeScriptFile('nginx-restore', hosting.nginx?.config || '');
    const nginxCandidate = await writeScriptFile('nginx-candidate', preview.nginx.preview);
    const copyNginx = sudoResult(['/bin/cp', nginxCandidate, NGINX_CONFIG]);
    steps.push({ step: 'Copy Nginx candidate', ...copyNginx });
    if (!copyNginx.success) {
      return { applied: false, preview, steps, message: 'Nginx configuration could not be written.' };
    }

    const test = sudoResult(['/usr/sbin/nginx', '-t']);
    steps.push({ step: 'Test Nginx configuration', ...test });
    if (!test.success) {
      sudoResult(['/bin/cp', nginxBackup, NGINX_CONFIG]);
      return { applied: false, preview, steps, message: 'Nginx configuration test failed; the previous configuration was restored.' };
    }

    const reload = sudoResult(['/usr/bin/systemctl', 'reload', 'nginx']);
    steps.push({ step: 'Reload Nginx', ...reload });
    if (!reload.success) {
      sudoResult(['/bin/cp', nginxBackup, NGINX_CONFIG]);
      sudoResult(['/usr/bin/systemctl', 'reload', 'nginx']);
      return { applied: false, preview, steps, message: 'Nginx reload failed; the previous configuration was restored.' };
    }
  } else {
    steps.push({ step: 'Nginx configuration', success: true, output: 'Already present; skipped.' });
  }

  if (!preview.alreadyInTunnel) {
    const tunnelBackup = await writeScriptFile('cloudflared-restore', readTextFile(CLOUDFLARED_CONFIG) || '');
    const tunnelCandidate = await writeScriptFile('cloudflared-candidate', preview.cloudflared.preview);
    const copyTunnel = sudoResult(['/bin/cp', tunnelCandidate, CLOUDFLARED_CONFIG]);
    steps.push({ step: 'Copy Tunnel candidate', ...copyTunnel });
    if (!copyTunnel.success) {
      return { applied: false, preview, steps, message: 'Tunnel configuration could not be written.' };
    }

    const tunnelRestart = sudoResult(['/usr/bin/systemctl', 'restart', 'cloudflared']);
    steps.push({ step: 'Restart Cloudflare Tunnel', ...tunnelRestart });
    if (!tunnelRestart.success) {
      sudoResult(['/bin/cp', tunnelBackup, CLOUDFLARED_CONFIG]);
      sudoResult(['/usr/bin/systemctl', 'restart', 'cloudflared']);
      return { applied: false, preview, steps, message: 'Cloudflare Tunnel restart failed; the previous configuration was restored.' };
    }
  } else {
    steps.push({ step: 'Tunnel configuration', success: true, output: 'Already present; skipped.' });
  }

  return {
    applied: true,
    preview,
    steps,
    message: 'Domain routing was applied to Nginx and the Cloudflare Tunnel.',
  };
}

async function testNginxConfiguration() {
  const result = sudoResult(['/usr/sbin/nginx', '-t']);
  return { success: result.success, output: result.output };
}

async function reloadNginx() {
  const test = await testNginxConfiguration();
  if (!test.success) return { success: false, output: test.output, message: 'Configuration test failed.' };
  const result = sudoResult(['/usr/bin/systemctl', 'reload', 'nginx']);
  return { success: result.success, output: result.output, message: result.success ? 'Nginx reloaded.' : 'Nginx reload failed.' };
}

async function getCloudflareOverview() {
  if (!getCloudflareToken()) {
    return {
      configured: false,
      message: 'Cloudflare API is not configured. Set CLOUDFLARE_API_TOKEN on the server.',
      zones: [],
    };
  }
  let verification = null;
  let zonesResponse = null;
  try {
    zonesResponse = await cloudflareRequest('/zones?per_page=50&page=1');
    try {
      verification = await cloudflareRequest('/user/tokens/verify');
    } catch {
      verification = { result: { status: 'active', expires_on: null } };
    }
  } catch (err) {
    return {
      configured: true,
      token: {
        status: 'invalid',
        expiresOn: null,
        error: err.message,
      },
      pagination: { page: 1, totalPages: 1, hasMore: false },
      zones: [],
      message: err.message || 'Cloudflare API token verification failed.',
    };
  }
  const zones = Array.isArray(zonesResponse.result) ? zonesResponse.result : [];

  const zoneDetails = await Promise.all(zones.slice(0, 20).map(async (zone) => {
    let ssl = null;
    try {
      const sslResponse = await cloudflareRequest(`/zones/${encodeURIComponent(zone.id)}/settings/ssl`);
      ssl = {
        mode: sslResponse.result?.value || null,
        modifiedOn: sslResponse.result?.modified_on || null,
      };
    } catch (error) {
      ssl = { mode: null, error: error.message };
    }
    return {
      id: zone.id,
      name: zone.name,
      status: zone.status,
      paused: Boolean(zone.paused),
      nameServers: Array.isArray(zone.name_servers) ? zone.name_servers : [],
      ssl,
    };
  }));

  return {
    configured: true,
    token: {
      status: verification.result?.status || 'unknown',
      expiresOn: verification.result?.expires_on || null,
    },
    pagination: {
      page: 1,
      totalPages: Number(zonesResponse.result_info?.total_pages) || 1,
      hasMore: (Number(zonesResponse.result_info?.total_pages) || 1) > 1,
    },
    zones: zoneDetails,
  };
}

function normalizePurgePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    const error = new Error('Cache purge payload must be an object');
    error.statusCode = 400;
    throw error;
  }
  if (body.purgeEverything === true) return { purge_everything: true };
  const payload = {};
  if (Array.isArray(body.files) && body.files.length) {
    payload.files = body.files.map((value) => {
      if (typeof value !== 'string' || value.length > 2048) {
        const error = new Error('Cache purge files must be valid URL strings');
        error.statusCode = 400;
        throw error;
      }
      let url;
      try {
        url = new URL(value);
      } catch {
        const error = new Error('Cache purge files must be valid URLs');
        error.statusCode = 400;
        throw error;
      }
      if (!['http:', 'https:'].includes(url.protocol)) {
        const error = new Error('Cache purge files must use HTTP or HTTPS');
        error.statusCode = 400;
        throw error;
      }
      return url.toString();
    });
    if (payload.files.length > 30) {
      const error = new Error('At most 30 individual files can be purged at once');
      error.statusCode = 400;
      throw error;
    }
  }
  if (Array.isArray(body.hosts) && body.hosts.length) {
    payload.hosts = body.hosts.map((value) => {
      if (typeof value !== 'string' || value.length > 253) {
        const error = new Error('Cache purge hosts must be valid hostnames');
        error.statusCode = 400;
        throw error;
      }
      return normalizeDomain(value);
    });
  }
  if (!payload.files && !payload.hosts) {
    const error = new Error('Provide purgeEverything, files, or hosts');
    error.statusCode = 400;
    throw error;
  }
  return payload;
}

async function purgeCloudflareCache(zoneIdValue, body) {
  const zoneId = normalizeZoneId(zoneIdValue);
  if (!zoneId) {
    const error = new Error('A Cloudflare Zone is required');
    error.statusCode = 400;
    throw error;
  }
  const payload = normalizePurgePayload(body);
  const response = await cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/purge_cache`, {
    method: 'POST',
    body: payload,
  });
  return { zoneId, result: response.result || {} };
}

function readTail(filePath, requestedLines = 100) {
  const lines = Math.min(MAX_LOG_LINES, Math.max(1, Number(requestedLines) || 100));
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) throw new Error('not a file');
  } catch {
    return null;
  }
  const result = commandResult('tail', ['-n', String(lines), filePath], { timeout: 5000, maxBuffer: 4 * 1024 * 1024 });
  return result.success ? result.output : null;
}

async function getLogs(lines = 100) {
  const actionLogs = await safeDbQuery(
    `SELECT id, admin_username, action, target, details, ip, created_at
     FROM admin_action_logs ORDER BY id DESC LIMIT 25`,
  );
  const logPaths = npanelEnv.nginxLogPaths();
  return {
    access: readTail(logPaths.access, lines),
    error: readTail(logPaths.error, lines),
    actionLogs,
    paths: {
      access: logPaths.access,
      error: logPaths.error,
    },
  };
}

async function getSslOverview() {
  const domains = await safeDbQuery(
    `SELECT id, domain, ssl_mode, ssl_status, cloudflare_zone_id, status, updated_at
     FROM domains ORDER BY domain`,
  );
  return {
    local: getLocalCertificate(),
    domains,
    cloudflareConfigured: Boolean(getCloudflareToken()),
  };
}

function parseNginxAccessLine(line) {
  const match = String(line || '').match(/\[([^\]]+)\]\s+"([A-Z]+)\s+([^\s"]+)[^"]*"\s+(\d{3})\s+(\d+|-)/);
  if (!match) return null;
  const [, rawTime, method, urlPath, statusStr, bytesStr] = match;
  const status = Number(statusStr);
  const bytes = bytesStr === '-' ? 0 : (Number(bytesStr) || 0);
  // Parse Nginx timestamp like 05/Dec/2026:21:50:12 +0700
  const parsedTime = Date.parse(rawTime.replace(':', ' '));
  return {
    timestamp: Number.isFinite(parsedTime) ? parsedTime : null,
    method,
    path: urlPath.split('?')[0] || '/',
    status,
    bytes,
  };
}

function measureDirectoryStats(dirPath) {
  if (!dirPath || typeof dirPath !== 'string') return { diskBytes: null, fileCount: null, path: null };
  const resolved = path.resolve(dirPath);
  if (!resolved.startsWith('/home/') && !resolved.startsWith('/var/www/')) {
    return { diskBytes: null, fileCount: null, path: resolved };
  }
  try {
    if (!fs.statSync(resolved).isDirectory()) return { diskBytes: null, fileCount: null, path: resolved };
  } catch {
    return { diskBytes: null, fileCount: null, path: resolved };
  }
  const du = commandResult('du', ['-sb', '--exclude=node_modules', '--exclude=.git', resolved], { timeout: 3000 });
  const diskBytes = du.success ? (Number(String(du.output || '').split(/\s+/)[0]) || null) : null;
  const fc = commandResult('find', [resolved, '-maxdepth', '4', '-type', 'f'], { timeout: 3000, maxBuffer: 2 * 1024 * 1024 });
  const fileCount = fc.success ? String(fc.output || '').split('\n').filter(Boolean).length : null;
  return { diskBytes, fileCount, path: resolved };
}

async function getWebsiteMetrics(domainId, period = '24h') {
  const [rows] = await db.execute(
    `SELECT id, domain, description, hosting_type, cloudflare_zone_id, dns_status,
            tunnel_status, ssl_mode, ssl_status, status, application_port,
            target_service, created_at, updated_at
     FROM domains WHERE id = ? LIMIT 1`,
    [domainId],
  );
  if (!rows.length) {
    const error = new Error('Domain not found');
    error.statusCode = 404;
    throw error;
  }
  const domain = rows[0];
  const hosting = await getHostingConfig();
  const candidateRoot = (hosting.nginx && Array.isArray(hosting.nginx.roots) && hosting.nginx.roots[0])
    || (domain.target_service === 'northline' ? ROOT_DIR : null);
  const dirStats = measureDirectoryStats(candidateRoot);

  const dbStatsRows = await safeDbQuery(
    `SELECT COUNT(*) AS table_count,
            COALESCE(SUM(data_length + index_length), 0) AS total_bytes
     FROM information_schema.TABLES
     WHERE table_schema = DATABASE()`,
  );
  const dbStats = dbStatsRows[0] || { table_count: 0, total_bytes: 0 };

  const pm2List = getPm2Processes();
  const matchedPm2 = pm2List.find((proc) => {
    const name = String(proc.name || '').toLowerCase();
    const target = String(domain.target_service || '').toLowerCase();
    return target && (name === target || name.includes(target) || target.includes(name));
  }) || pm2List[0] || null;

  const rawAccess = readTail(npanelEnv.nginxLogPaths().access, 500);
  const parsedLines = rawAccess ? rawAccess.split('\n').map(parseNginxAccessLine).filter(Boolean) : [];
  const now = Date.now();
  const windowMs = period === '30d' ? 30 * 86400000 : (period === '7d' ? 7 * 86400000 : 86400000);
  const filteredLines = parsedLines.filter((entry) => !entry.timestamp || (now - entry.timestamp) <= windowMs);

  let bandwidthBytes = 0;
  let errorCount = 0;
  const statusCodes = { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 };
  const pathCounts = {};
  const bucketMap = {};

  filteredLines.forEach((entry) => {
    bandwidthBytes += entry.bytes;
    if (entry.status >= 500) { statusCodes['5xx'] += 1; errorCount += 1; }
    else if (entry.status >= 400) { statusCodes['4xx'] += 1; errorCount += 1; }
    else if (entry.status >= 300) { statusCodes['3xx'] += 1; }
    else if (entry.status >= 200) { statusCodes['2xx'] += 1; }

    pathCounts[entry.path] = (pathCounts[entry.path] || 0) + 1;
    if (entry.timestamp) {
      const d = new Date(entry.timestamp);
      const label = period === '24h'
        ? String(d.getHours()).padStart(2, '0') + ':00'
        : d.toISOString().slice(5, 10);
      if (!bucketMap[label]) bucketMap[label] = { label, requests: 0, errors: 0, bytes: 0 };
      bucketMap[label].requests += 1;
      if (entry.status >= 400) bucketMap[label].errors += 1;
      bucketMap[label].bytes += entry.bytes;
    }
  });

  const topPaths = Object.entries(pathCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([routePath, hits]) => ({ path: routePath, hits }));

  const totalRequests = filteredLines.length;
  const errorRate = totalRequests > 0 ? Number(((errorCount / totalRequests) * 100).toFixed(2)) : 0;

  return {
    domainId: domain.id,
    period,
    disk: dirStats,
    database: {
      tableCount: Number(dbStats.table_count || 0),
      sizeBytes: Number(dbStats.total_bytes || 0),
    },
    pm2: matchedPm2,
    traffic: {
      available: rawAccess !== null,
      totalRequests,
      bandwidthBytes: rawAccess !== null ? bandwidthBytes : null,
      errorRate: rawAccess !== null ? errorRate : null,
      statusCodes,
      topPaths,
      series: Object.values(bucketMap),
    },
    backups: (await listBackups()).length,
    routing: buildDomainRouting(domain, hosting),
    generatedAt: new Date().toISOString(),
  };
}

async function controlHostingService(name, action) {
  if (!['nginx', 'cloudflared'].includes(name)) {
    const err = new Error('Unsupported service');
    err.statusCode = 400;
    throw err;
  }
  if (!['reload', 'restart'].includes(action)) {
    const err = new Error('Unsupported service action');
    err.statusCode = 400;
    throw err;
  }
  if (name === 'nginx') {
    const test = await testNginxConfiguration();
    if (!test.success) {
      return { success: false, output: test.output, status: serviceStatus(name), message: 'Nginx configuration test failed; action aborted.' };
    }
  }
  const result = sudoResult(['/usr/bin/systemctl', action, name]);
  return {
    success: result.success,
    output: result.output,
    status: serviceStatus(name),
    message: result.success ? `${name} ${action} succeeded.` : `${name} ${action} failed.`,
  };
}

function validateTunnelHostname(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return null;
  if (clean.startsWith('*.')) {
    const base = normalizeDomain(clean.slice(2));
    return base ? `*.${base}` : null;
  }
  return normalizeDomain(clean);
}

function validateTunnelServiceTarget(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return null;
  if (/^http_status:(404|403|503)$/i.test(clean)) return clean.toLowerCase();
  if (/^unix:\/[^\s]+$/.test(clean)) return clean;
  try {
    const parsed = new URL(clean);
    if (!['http:', 'https:', 'tcp:', 'ssh:'].includes(parsed.protocol)) return null;
    return clean;
  } catch {
    return null;
  }
}

async function saveTunnelConfigAtomic(yamlDoc) {
  const previousText = readTextFile(CLOUDFLARED_CONFIG) || '';
  const serialized = yaml.dump(yamlDoc, { lineWidth: -1, noRefs: true });
  const backupPath = await writeScriptFile('cloudflared-restore', previousText);
  const candidatePath = await writeScriptFile('cloudflared-candidate', serialized);

  const copyRes = sudoResult(['/bin/cp', candidatePath, CLOUDFLARED_CONFIG]);
  if (!copyRes.success) {
    try {
      await fsp.writeFile(CLOUDFLARED_CONFIG, serialized, 'utf8');
    } catch {
      const err = new Error(copyRes.output || 'Unable to write Cloudflare Tunnel configuration.');
      err.statusCode = 500;
      throw err;
    }
  }

  const validate = commandResult('cloudflared', ['tunnel', 'ingress', 'validate', '--config', CLOUDFLARED_CONFIG], { timeout: 8000 });
  if (validate.available && !validate.success) {
    sudoResult(['/bin/cp', backupPath, CLOUDFLARED_CONFIG]);
    const err = new Error(`Tunnel validation failed: ${validate.output || 'Invalid ingress rules'}`);
    err.statusCode = 400;
    throw err;
  }

  const restart = sudoResult(['/usr/bin/systemctl', 'restart', 'cloudflared']);
  if (!restart.success) {
    sudoResult(['/bin/cp', backupPath, CLOUDFLARED_CONFIG]);
    sudoResult(['/usr/bin/systemctl', 'restart', 'cloudflared']);
    const err = new Error(`Cloudflare Tunnel restart failed (restored backup): ${restart.output || 'systemctl error'}`);
    err.statusCode = 500;
    throw err;
  }

  return { success: true, output: restart.output || validate.output || 'Cloudflare Tunnel reloaded.' };
}

async function syncCloudflareCname(hostname, tunnelId) {
  if (!getCloudflareToken() || !tunnelId || hostname.startsWith('*.')) {
    return { synced: false, reason: 'Skipped DNS sync (token or tunnelId unavailable).' };
  }
  try {
    const zonesRes = await cloudflareRequest('/zones?per_page=50&page=1');
    const zones = Array.isArray(zonesRes.result) ? zonesRes.result : [];
    const zone = zones
      .filter((z) => hostname === z.name || hostname.endsWith('.' + z.name))
      .sort((a, b) => b.name.length - a.name.length)[0];
    if (!zone) return { synced: false, reason: `No matching Cloudflare zone found for ${hostname}.` };
    const target = `${tunnelId}.cfargotunnel.com`;
    const existing = await cloudflareRequest(`/zones/${encodeURIComponent(zone.id)}/dns_records?type=CNAME&name=${encodeURIComponent(hostname)}`);
    const record = Array.isArray(existing.result) ? existing.result[0] : null;
    if (record) {
      await cloudflareRequest(`/zones/${encodeURIComponent(zone.id)}/dns_records/${encodeURIComponent(record.id)}`, {
        method: 'PUT',
        body: { type: 'CNAME', name: hostname, content: target, proxied: true, ttl: 1 },
      });
    } else {
      await cloudflareRequest(`/zones/${encodeURIComponent(zone.id)}/dns_records`, {
        method: 'POST',
        body: { type: 'CNAME', name: hostname, content: target, proxied: true, ttl: 1 },
      });
    }
    return { synced: true, target };
  } catch (err) {
    return { synced: false, reason: err.message };
  }
}

function loadTunnelYamlDoc() {
  const raw = readTextFile(CLOUDFLARED_CONFIG);
  if (!raw) {
    const err = new Error('Cloudflare Tunnel config.yml was not found.');
    err.statusCode = 404;
    throw err;
  }
  const doc = yaml.load(raw);
  if (!doc || typeof doc !== 'object') {
    const err = new Error('Cloudflare Tunnel config.yml is invalid YAML.');
    err.statusCode = 500;
    throw err;
  }
  if (!Array.isArray(doc.ingress)) doc.ingress = [{ service: 'http_status:404' }];
  return doc;
}

async function upsertTunnelRoute({ originalHostname, hostname, service, noTLSVerify, httpHostHeader, autoCreateDns }) {
  const cleanHost = validateTunnelHostname(hostname);
  const cleanService = validateTunnelServiceTarget(service);
  if (!cleanHost) {
    const err = new Error('Invalid hostname.');
    err.statusCode = 400;
    throw err;
  }
  if (!cleanService || cleanService.startsWith('http_status:')) {
    const err = new Error('Invalid service target URL (expected http://, https://, tcp://, ssh://, or unix:).');
    err.statusCode = 400;
    throw err;
  }

  const doc = loadTunnelYamlDoc();
  const prevHost = originalHostname ? validateTunnelHostname(originalHostname) : null;
  const newEntry = { hostname: cleanHost, service: cleanService };
  const originRequest = {};
  if (noTLSVerify) originRequest.noTLSVerify = true;
  if (httpHostHeader && String(httpHostHeader).trim()) {
    originRequest.httpHostHeader = String(httpHostHeader).trim();
  }
  if (Object.keys(originRequest).length > 0) newEntry.originRequest = originRequest;

  const ingress = doc.ingress.filter((item) => item && typeof item === 'object');
  const matchKey = prevHost || cleanHost;
  const existingIdx = ingress.findIndex((item) => String(item.hostname || '').toLowerCase() === matchKey);

  if (existingIdx !== -1) {
    ingress[existingIdx] = newEntry;
  } else {
    const fallbackIdx = ingress.findIndex((item) => !item.hostname && item.service);
    if (fallbackIdx !== -1) ingress.splice(fallbackIdx, 0, newEntry);
    else {
      ingress.push(newEntry, { service: 'http_status:404' });
    }
  }
  doc.ingress = ingress;

  const result = await saveTunnelConfigAtomic(doc);
  const dnsSync = autoCreateDns ? await syncCloudflareCname(cleanHost, doc.tunnel) : null;
  return { ...result, hostname: cleanHost, service: cleanService, dnsSync };
}

async function deleteTunnelRoute(hostname) {
  const cleanHost = validateTunnelHostname(hostname);
  if (!cleanHost) {
    const err = new Error('Invalid hostname.');
    err.statusCode = 400;
    throw err;
  }
  const doc = loadTunnelYamlDoc();
  const before = doc.ingress.length;
  doc.ingress = doc.ingress.filter((item) => !item || !item.hostname || String(item.hostname).toLowerCase() !== cleanHost);
  if (doc.ingress.length === before) {
    const err = new Error(`Ingress route for ${cleanHost} was not found.`);
    err.statusCode = 404;
    throw err;
  }
  return saveTunnelConfigAtomic(doc);
}

async function updateTunnelFallback(service) {
  const cleanService = validateTunnelServiceTarget(service);
  if (!cleanService) {
    const err = new Error('Invalid fallback service.');
    err.statusCode = 400;
    throw err;
  }
  const doc = loadTunnelYamlDoc();
  const idx = doc.ingress.findIndex((item) => item && !item.hostname && item.service);
  if (idx !== -1) doc.ingress[idx] = { service: cleanService };
  else doc.ingress.push({ service: cleanService });
  return saveTunnelConfigAtomic(doc);
}

async function saveNginxConfig(content) {
  if (typeof content !== 'string' || !content.trim()) {
    const err = new Error('Nginx configuration cannot be empty.');
    err.statusCode = 400;
    throw err;
  }
  const current = readTextFile(NGINX_CONFIG) || '';
  const backupPath = await writeScriptFile('nginx-restore', current);
  const candidatePath = await writeScriptFile('nginx-candidate', content);
  const copyRes = sudoResult(['/bin/cp', candidatePath, NGINX_CONFIG]);
  if (!copyRes.success) {
    return { success: false, output: copyRes.output, message: 'Failed to write Nginx configuration.' };
  }
  const test = await testNginxConfiguration();
  if (!test.success) {
    sudoResult(['/bin/cp', backupPath, NGINX_CONFIG]);
    return {
      success: false,
      rolledBack: true,
      output: test.output,
      message: 'Nginx configuration test failed; previous configuration was automatically restored.',
    };
  }
  const reload = sudoResult(['/usr/bin/systemctl', 'reload', 'nginx']);
  if (!reload.success) {
    sudoResult(['/bin/cp', backupPath, NGINX_CONFIG]);
    sudoResult(['/usr/bin/systemctl', 'reload', 'nginx']);
    return {
      success: false,
      rolledBack: true,
      output: reload.output,
      message: 'Nginx reload failed; previous configuration was restored.',
    };
  }
  return { success: true, output: test.output || 'Nginx configuration saved and reloaded.', message: 'Nginx configuration saved and reloaded.' };
}

async function controlPm2Process(name, action) {
  if (!['restart', 'stop', 'start'].includes(action)) {
    const err = new Error('Unsupported PM2 action.');
    err.statusCode = 400;
    throw err;
  }
  const processes = getPm2Processes();
  const found = processes.find((p) => p.name === name);
  if (!found) {
    const err = new Error(`PM2 process "${name}" was not found.`);
    err.statusCode = 404;
    throw err;
  }
  const res = commandResult('pm2', [action, found.name], { timeout: 15000 });
  return {
    success: res.success,
    output: res.output,
    message: res.success ? `Process ${found.name} ${action}ed.` : `Failed to ${action} ${found.name}.`,
    processes: getPm2Processes(),
  };
}

function readRootEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  const raw = readTextFile(envPath) || '';
  const entries = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1);
    entries.push({ key, value: '', hasValue: value.length > 0, preserve: true });
  }
  return { path: envPath, entries };
}

async function writeRootEnv(entries) {
  if (!Array.isArray(entries)) {
    const err = new Error('Environment entries must be an array.');
    err.statusCode = 400;
    throw err;
  }
  const envPath = path.join(ROOT_DIR, '.env');
  const existing = readTextFile(envPath) || '';
  const currentValues = new Map();
  for (const line of existing.split(/\r?\n/)) {
    const trimmed = line.trim();
    const separator = trimmed.indexOf('=');
    if (!trimmed || trimmed.startsWith('#') || separator <= 0) continue;
    currentValues.set(trimmed.slice(0, separator).trim(), trimmed.slice(separator + 1));
  }
  const lines = [];
  const seen = new Set();
  for (const item of entries) {
    const key = String(item?.key || '').trim();
    if (!key) continue;
    if (!/^[A-Z0-9_]+$/.test(key)) {
      const err = new Error(`Invalid environment key: ${key}`);
      err.statusCode = 400;
      throw err;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    const val = item?.preserve === true && String(item?.value ?? '') === ''
      ? (currentValues.get(key) ?? '')
      : String(item?.value ?? '').replace(/\r?\n/g, '');
    lines.push(`${key}=${val}`);
  }
  if (existing) await writeScriptFile('env-backup', existing);
  await fsp.writeFile(envPath, lines.join('\n') + '\n', { mode: 0o600 });
  return { success: true, count: lines.length, message: '.env saved. Restart PM2 processes to apply changes.' };
}

async function getHostingServiceLogs(target, lines = 120) {
  const safeLines = Math.min(Math.max(Number(lines) || 120, 20), MAX_LOG_LINES);
  if (target === 'nginx-access') {
    const file = firstReadable(['/var/log/nginx/access.log']);
    return { target, path: file?.path || '/var/log/nginx/access.log', content: tailLines(file?.content || 'Log file is not readable.', safeLines) };
  }
  if (target === 'nginx-error') {
    const file = firstReadable(['/var/log/nginx/error.log']);
    return { target, path: file?.path || '/var/log/nginx/error.log', content: tailLines(file?.content || 'Log file is not readable.', safeLines) };
  }
  if (target === 'cloudflared') {
    const res = commandResult('journalctl', ['-u', 'cloudflared', '-n', String(safeLines), '--no-pager'], { timeout: 5000 });
    return { target, path: 'systemd:cloudflared', content: res.output || 'No cloudflared journal logs available.' };
  }
  if (String(target || '').startsWith('pm2:')) {
    const procName = String(target).slice(4);
    const rawList = getPm2ProcessesRaw();
    const proc = rawList.find((p) => p.name === procName);
    if (!proc) {
      const err = new Error(`PM2 process "${procName}" not found.`);
      err.statusCode = 404;
      throw err;
    }
    const outPath = proc.pm2_env?.pm_out_log_path;
    const errPath = proc.pm2_env?.pm_err_log_path;
    const outText = outPath ? tailLines(readTextFile(outPath) || '', Math.ceil(safeLines / 2)) : '';
    const errText = errPath ? tailLines(readTextFile(errPath) || '', Math.ceil(safeLines / 2)) : '';
    const combined = [
      outText ? `=== STDOUT (${outPath}) ===\n${outText}` : '',
      errText ? `=== STDERR (${errPath}) ===\n${errText}` : '',
    ].filter(Boolean).join('\n\n') || 'No PM2 logs available.';
    return { target, path: outPath || errPath || procName, content: combined };
  }
  const err = new Error('Unsupported log target.');
  err.statusCode = 400;
  throw err;
}

module.exports = {
  BACKUP_DIR,
  BACKUP_NAME_PATTERN,
  buildDomainRouting,
  controlHostingService,
  controlPm2Process,
  createBackup,
  deleteBackup,
  deleteTunnelRoute,
  applyDomainRouting,
  getCloudflareOverview,
  getCronStatus,
  getFtpStatus,
  getHostingConfig,
  getHostingServiceLogs,
  getLocalCertificate,
  getLogs,
  getOverview,
  getOperationsSummary,
  getHealthCheck,
  getMailStatus,
  getStorageSummary,
  getServerUpdates,
  getSslOverview,
  getWebsiteMetrics,
  listBackups,
  normalizePurgePayload,
  previewDomainRouting,
  purgeCloudflareCache,
  readRootEnv,
  reloadNginx,
  resolveBackup,
  saveNginxConfig,
  testNginxConfiguration,
  updateTunnelFallback,
  upsertTunnelRoute,
  writeRootEnv,
};
