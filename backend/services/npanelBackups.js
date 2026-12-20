'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const http = require('http');
const https = require('https');
const { execFile, spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BACKUP_ROOT = process.env.NPANEL_BACKUP_DIR
  ? path.resolve(process.env.NPANEL_BACKUP_DIR)
  : path.join(ROOT_DIR, 'backups', 'npanel');
const INDEX_FILE = path.join(BACKUP_ROOT, 'index.json');
const CONFIG_FILE = path.join(BACKUP_ROOT, 'config.json');
const SCHEDULES_FILE = path.join(BACKUP_ROOT, 'schedules.json');
const SECRET_FILE = path.join(BACKUP_ROOT, '.secret');
const TMP_ROOT = path.join(BACKUP_ROOT, '.tmp');

const ARCHIVE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,180}\.(?:tar\.gz|tar\.zst|tar\.gz\.enc|tar\.zst\.enc|sql\.gz|sql)$/;
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

const DEFAULT_EXCLUDES = [
  'node_modules', '.git', 'venv', '.venv', '.wwebjs_auth', '.wwebjs_cache',
  'backups', 'uploads', 'dist', 'build', '.cache', 'tmp',
];
const FILE_SCOPE_ROOTS = ['frontend', 'backend', 'private', 'public', 'package.json', 'package-lock.json', 'ecosystem.config.js', 'obfuscate_frontend.js'];
const CONFIG_TARGETS = [
  { source: '/etc/nginx/nginx.conf', key: 'nginx/nginx.conf' },
  { source: '/etc/nginx/sites-enabled', key: 'nginx/sites-enabled', dir: true },
  { source: '/etc/cloudflared/config.yml', key: 'cloudflared/config.yml' },
  { source: path.join(ROOT_DIR, 'ecosystem.config.js'), key: 'app/ecosystem.config.js' },
  { source: path.join(ROOT_DIR, '.env'), key: 'app/.env' },
  { source: path.join(ROOT_DIR, 'backend', '.env'), key: 'app/backend.env' },
];
const MAX_JOBS = 40;
const MAX_DISK_PERCENT_DEFAULT = 85;

class BackupError extends Error {
  constructor(message, statusCode = 500, code = 'BACKUP_ERROR') {
    super(message);
    this.name = 'BackupError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const jobs = new Map();
let jobSeq = 0;
let schedulerTimer = null;

function nowIso() { return new Date().toISOString(); }

function shortStamp() {
  const d = new Date();
  const p = (v) => String(v).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
}

async function ensureStore() {
  await fsp.mkdir(BACKUP_ROOT, { recursive: true });
  await fsp.mkdir(TMP_ROOT, { recursive: true });
}

async function readJson(file, fallback) {
  try {
    const text = await fsp.readFile(file, 'utf8');
    return JSON.parse(text);
  } catch (error) {
    return fallback;
  }
}

async function writeJson(file, value) {
  await ensureStore();
  const tmp = `${file}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
  await fsp.rename(tmp, file);
}

async function loadIndex() {
  const data = await readJson(INDEX_FILE, { archives: [] });
  return Array.isArray(data.archives) ? data : { archives: [] };
}

async function saveIndex(index) { await writeJson(INDEX_FILE, index); }

async function loadConfig() {
  const data = await readJson(CONFIG_FILE, {});
  return {
    maxDiskPercent: Number(data.maxDiskPercent) || MAX_DISK_PERCENT_DEFAULT,
    destinations: Array.isArray(data.destinations) ? data.destinations : [],
    localDir: BACKUP_ROOT,
  };
}

async function saveConfig(config) {
  await writeJson(CONFIG_FILE, {
    maxDiskPercent: Number(config.maxDiskPercent) || MAX_DISK_PERCENT_DEFAULT,
    destinations: Array.isArray(config.destinations) ? config.destinations : [],
  });
}

/* ---------- credential encryption (AES-256-GCM) ---------- */
async function secretKey() {
  await ensureStore();
  try {
    const hex = (await fsp.readFile(SECRET_FILE, 'utf8')).trim();
    if (/^[0-9a-f]{64}$/i.test(hex)) return Buffer.from(hex, 'hex');
  } catch (error) {}
  const key = crypto.randomBytes(32);
  await fsp.writeFile(SECRET_FILE, key.toString('hex'), { mode: 0o600 });
  return key;
}

async function encryptSecret(value) {
  if (!value) return '';
  const key = await secretKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

async function decryptSecret(payload) {
  if (!payload) return '';
  const parts = String(payload).split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') return '';
  const key = await secretKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parts[1], 'base64'));
  decipher.setAuthTag(Buffer.from(parts[2], 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(parts[3], 'base64')), decipher.final()]).toString('utf8');
}

/* ---------- process helpers ---------- */
function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, {
      timeout: options.timeout || 5 * 60 * 1000,
      maxBuffer: options.maxBuffer || 16 * 1024 * 1024,
      env: options.env || process.env,
      cwd: options.cwd,
    }, (error, stdout, stderr) => {
      if (error) {
        const message = String(stderr || stdout || error.message || `${command} failed`).trim();
        return reject(new BackupError(message.slice(0, 4000), options.statusCode || 500, options.code || 'COMMAND_FAILED'));
      }
      return resolve(String(stdout || ''));
    });
  });
}

function runWithInput(command, args, input, options = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, { env: options.env || process.env, cwd: options.cwd });
    let out = '';
    let err = '';
    const timer = setTimeout(() => { try { proc.kill('SIGKILL'); } catch (e) {} reject(new BackupError(`${command} timed out`)); }, options.timeout || 5 * 60 * 1000);
    proc.stdout.on('data', (d) => { out += d.toString(); });
    proc.stderr.on('data', (d) => { err += d.toString(); });
    proc.on('error', (error) => { clearTimeout(timer); reject(new BackupError(error.message)); });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new BackupError(String(err || out || `${command} exited ${code}`).trim().slice(0, 4000)));
      return resolve(out);
    });
    if (input) proc.stdin.write(input);
    proc.stdin.end();
  });
}

async function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(file);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

async function diskUsage() {
  try {
    const st = await fsp.statfs(BACKUP_ROOT);
    const total = Number(st.blocks) * Number(st.bsize);
    const free = Number(st.bavail) * Number(st.bsize);
    const used = total - free;
    return { total, free, used, percent: total ? Math.round((used / total) * 100) : 0 };
  } catch (error) {
    return { total: 0, free: 0, used: 0, percent: 0 };
  }
}

function archivePath(name) {
  if (typeof name !== 'string' || !ARCHIVE_RE.test(name) || path.basename(name) !== name) {
    throw new BackupError('Invalid archive name', 400, 'INVALID_NAME');
  }
  const resolved = path.resolve(BACKUP_ROOT, name);
  if (path.dirname(resolved) !== path.resolve(BACKUP_ROOT)) {
    throw new BackupError('Invalid archive path', 400, 'INVALID_PATH');
  }
  return resolved;
}

async function fileSize(file) {
  try { return (await fsp.stat(file)).size; } catch (error) { return 0; }
}

/* ---------- archive index ---------- */
async function scanArchives() {
  const index = await loadIndex();
  const known = new Map(index.archives.map((entry) => [entry.name, entry]));
  let entries = [];
  try {
    entries = await fsp.readdir(BACKUP_ROOT, { withFileTypes: true });
  } catch (error) {
    return [];
  }
  const archives = [];
  for (const entry of entries) {
    if (!entry.isFile() || !ARCHIVE_RE.test(entry.name)) continue;
    const stat = await fsp.stat(path.join(BACKUP_ROOT, entry.name));
    const meta = known.get(entry.name) || {};
    archives.push({
      name: entry.name,
      label: meta.label || (entry.name.startsWith('db-') ? 'Legacy database backup' : entry.name.startsWith('config-') ? 'Legacy configuration backup' : 'Archive'),
      scope: meta.scope || (entry.name.startsWith('db-') ? 'databases' : entry.name.startsWith('config-') ? 'config' : 'external'),
      size: stat.size,
      sha256: meta.sha256 || '',
      verified: !!meta.sha256,
      locations: Array.isArray(meta.locations) && meta.locations.length ? meta.locations : ['local'],
      createdAt: meta.createdAt || stat.mtime.toISOString(),
      encrypted: !!meta.encrypted || /\.enc$/.test(entry.name),
      contents: meta.contents || null,
      status: meta.status || 'completed',
    });
  }
  archives.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return archives;
}

async function overview() {
  const archives = await scanArchives();
  const config = await loadConfig();
  const disk = await diskUsage();
  const totalSize = archives.reduce((sum, item) => sum + Number(item.size || 0), 0);
  const last = archives.find((item) => item.status === 'completed');
  const remote = config.destinations || [];
  return {
    archiveCount: archives.length,
    totalSize,
    lastBackup: last ? { name: last.name, createdAt: last.createdAt, scope: last.scope, verified: last.verified } : null,
    disk,
    maxDiskPercent: config.maxDiskPercent,
    localDir: BACKUP_ROOT,
    destinations: remote.map((d) => ({ id: d.id, name: d.name, type: d.type, status: d.status || 'unknown' })),
    remoteConnected: remote.length > 0,
    schedules: (await listSchedules()).filter((s) => s.active).length,
  };
}

/* ---------- jobs ---------- */
function createJob(kind, label) {
  jobSeq += 1;
  const job = { id: `job-${Date.now()}-${jobSeq}`, kind, label, status: 'running', stage: 'init', percent: 0, log: [], result: null, error: null, startedAt: nowIso(), finishedAt: null };
  jobs.set(job.id, job);
  if (jobs.size > MAX_JOBS) {
    const oldest = Array.from(jobs.keys()).slice(0, jobs.size - MAX_JOBS);
    oldest.forEach((id) => jobs.delete(id));
  }
  return job;
}

function jobLog(job, message, percent) {
  job.log.push({ at: nowIso(), message: String(message) });
  if (job.log.length > 400) job.log.splice(0, job.log.length - 400);
  if (typeof percent === 'number') job.percent = Math.max(0, Math.min(100, Math.round(percent)));
}

function getJob(id) {
  return jobs.get(String(id)) || null;
}

/* ---------- database dump / restore ---------- */
function dbEnv() {
  const env = { ...process.env, MYSQL_PWD: process.env.DB_PASSWORD || '' };
  return env;
}

function dbName() {
  return process.env.DB_NAME || 'northline';
}

async function dumpDatabases(targetDir) {
  await fsp.mkdir(targetDir, { recursive: true });
  const { DB_USER } = process.env;
  if (!DB_USER) throw new BackupError('Database credentials are not configured on the server.', 400);
  const sqlFile = path.join(targetDir, `${dbName()}.sql`);
  await run('mysqldump', [
    '--no-defaults', '--single-transaction', '--quick', '--routines', '--triggers', '--events',
    '--no-tablespaces', '--user', DB_USER, '--result-file', sqlFile, dbName(),
  ], { env: dbEnv(), timeout: 20 * 60 * 1000 });
  await run('gzip', ['-f', sqlFile]);
  const dumps = [`${dbName()}.sql.gz`];
  try {
    const redisFile = path.join(targetDir, 'redis.rdb');
    await run('redis-cli', ['--rdb', redisFile], { timeout: 2 * 60 * 1000 });
    if (await fileSize(redisFile)) dumps.push('redis.rdb');
    else await fsp.rm(redisFile, { force: true });
  } catch (error) {
    // Redis is optional.
  }
  return dumps;
}

async function restoreDatabaseDump(manifest, extractDir, job) {
  const dbTargets = (manifest.contents && manifest.contents.databases) || [];
  const sqlGz = dbTargets.find((name) => String(name).endsWith('.sql.gz'));
  if (!sqlGz) throw new BackupError('Archive does not contain a MySQL dump', 400);
  const file = path.join(extractDir, 'databases', sqlGz);
  jobLog(job, 'Pre-restore database snapshot...', 55);
  const preDir = path.join(TMP_ROOT, `pre_restore_db_${Date.now()}`);
  await dumpDatabases(preDir);
  const preFile = path.join(preDir, `${dbName()}.sql.gz`);
  jobLog(job, 'Restoring database...', 70);
  await runWithInput('bash', ['-lc', `gzip -dc ${JSON.stringify(file)} | mysql --no-defaults --user=${JSON.stringify(process.env.DB_USER || '')} ${JSON.stringify(dbName())}`], '', { env: dbEnv(), timeout: 30 * 60 * 1000 });
  return { preDir, preFile };
}

/* ---------- S3 / R2 (AWS Signature V4, no SDK) ---------- */
function encodeS3Path(value) {
  return String(value).split('/').map((part) => encodeURIComponent(part).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())).join('/');
}

function s3SignedRequest(dest, method, key, body) {
  const endpoint = new URL(dest.endpoint);
  const bucket = String(dest.bucket || '');
  const region = dest.region || 'auto';
  const accessKey = dest.accessKey || '';
  const secretKey = dest.secretKey || '';
  const payload = body || Buffer.alloc(0);
  const payloadHash = crypto.createHash('sha256').update(payload).digest('hex');
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const canonicalUri = '/' + [bucket, key].filter(Boolean).map(encodeS3Path).join('/');
  const host = endpoint.host;
  const headers = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (dest.contentType) headers['content-type'] = dest.contentType;
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${String(headers[name]).trim()}\n`).join('');
  const signedHeaders = signedHeaderNames.join(';');
  const canonicalRequest = [method, canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, crypto.createHash('sha256').update(canonicalRequest).digest('hex')].join('\n');
  const kDate = crypto.createHmac('sha256', 'AWS4' + secretKey).update(dateStamp).digest();
  const kRegion = crypto.createHmac('sha256', kDate).update(region).digest();
  const kService = crypto.createHmac('sha256', kRegion).update('s3').digest();
  const kSigning = crypto.createHmac('sha256', kService).update('aws4_request').digest();
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const url = `${endpoint.protocol}//${host}${canonicalUri}`;
  return { url, method, headers, body: payload };
}

function httpRequest({ url, method, headers, body }) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request({
      method,
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      headers,
      timeout: 5 * 60 * 1000,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode >= 200 && res.statusCode < 300) return resolve(text);
        return reject(new BackupError(`S3 ${method} ${res.statusCode}: ${text.slice(0, 500)}`, 502, 'S3_ERROR'));
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new BackupError('S3 request timed out', 504, 'S3_TIMEOUT')); });
    req.on('error', (error) => reject(new BackupError(`S3 connection failed: ${error.message}`, 502, 'S3_ERROR')));
    if (body && body.length) req.write(body);
    req.end();
  });
}

async function s3Put(dest, key, file) {
  const body = await fsp.readFile(file);
  const req = s3SignedRequest(dest, 'PUT', key, body);
  await httpRequest(req);
}

async function s3Delete(dest, key) {
  const req = s3SignedRequest(dest, 'DELETE', key);
  await httpRequest(req);
}

async function s3Test(dest) {
  const key = `npanel-healthcheck-${Date.now()}.tmp`;
  const body = Buffer.from('npanel healthcheck');
  await httpRequest(s3SignedRequest({ ...dest, contentType: 'text/plain' }, 'PUT', key, body));
  await httpRequest(s3SignedRequest(dest, 'GET', key));
  await httpRequest(s3SignedRequest(dest, 'DELETE', key));
}

/* ---------- SFTP (key based) ---------- */
function sftpTarget(dest) {
  return `${dest.username}@${dest.host}`;
}

async function sftpBatch(dest, commands) {
  const args = ['-b', '-', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-P', String(dest.port || 22)];
  if (dest.keyPath) args.push('-i', dest.keyPath);
  const input = commands.join('\n') + '\n';
  await runWithInput('sftp', args.concat(sftpTarget(dest)), input, { timeout: 10 * 60 * 1000 });
}

async function sftpPut(dest, remotePath, file) {
  const dir = path.posix.dirname(remotePath);
  await sftpBatch(dest, [`-mkdir ${dir}`, `put ${JSON.stringify(file)} ${JSON.stringify(remotePath)}`]);
}

async function sftpDelete(dest, remotePath) {
  await sftpBatch(dest, [`rm ${JSON.stringify(remotePath)}`]);
}

async function sftpTest(dest) {
  const local = path.join(TMP_ROOT, `healthcheck-${Date.now()}.tmp`);
  await fsp.writeFile(local, 'npanel healthcheck');
  const remote = path.posix.join(dest.remotePath || '.', `npanel-healthcheck-${Date.now()}.tmp`);
  try {
    await sftpPut(dest, remote, local);
    await sftpDelete(dest, remote);
  } finally {
    await fsp.rm(local, { force: true });
  }
}

function destinationKey(dest, archiveName) {
  const prefix = String(dest.prefix || 'npanel-backups').replace(/^\/+|\/+$/g, '');
  return prefix ? `${prefix}/${archiveName}` : archiveName;
}

async function uploadArchive(dest, archiveName) {
  const local = archivePath(archiveName);
  if (dest.type === 's3') {
    await s3Put(dest, destinationKey(dest, archiveName), local);
  } else if (dest.type === 'sftp') {
    const remote = path.posix.join(dest.remotePath || '.', destinationKey(dest, archiveName));
    await sftpPut(dest, remote, local);
  } else {
    throw new BackupError('Unsupported destination type', 400);
  }
}

async function deleteRemoteArchive(dest, archiveName) {
  try {
    if (dest.type === 's3') await s3Delete(dest, destinationKey(dest, archiveName));
    else if (dest.type === 'sftp') await sftpDelete(dest, path.posix.join(dest.remotePath || '.', destinationKey(dest, archiveName)));
  } catch (error) {
    // Remote deletion is best effort.
  }
}

/* ---------- destinations CRUD ---------- */
async function listDestinations() {
  const config = await loadConfig();
  return config.destinations.map((dest) => ({
    id: dest.id,
    name: dest.name,
    type: dest.type,
    endpoint: dest.type === 's3' ? dest.endpoint : '',
    bucket: dest.type === 's3' ? dest.bucket : '',
    region: dest.type === 's3' ? (dest.region || 'auto') : '',
    prefix: dest.prefix || '',
    host: dest.type === 'sftp' ? dest.host : '',
    port: dest.type === 'sftp' ? dest.port : '',
    username: dest.type === 'sftp' ? dest.username : '',
    remotePath: dest.type === 'sftp' ? dest.remotePath : '',
    hasSecret: !!dest.secretKeyEnc || !!dest.passwordEnc,
    status: dest.status || 'unknown',
    lastTestAt: dest.lastTestAt || null,
  }));
}

function sanitizeDestination(input, existing) {
  const type = input.type === 'sftp' ? 'sftp' : 's3';
  const dest = {
    id: existing ? existing.id : `dest-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    name: String(input.name || (type === 's3' ? 'S3 / R2 Storage' : 'SFTP Server')).slice(0, 80),
    type,
    prefix: String(input.prefix || '').slice(0, 120),
    status: 'unknown',
    lastTestAt: null,
  };
  if (type === 's3') {
    const endpoint = String(input.endpoint || '').trim();
    if (!/^https?:\/\/[^\s]+$/i.test(endpoint)) throw new BackupError('Endpoint URL tidak valid (https://...)', 400, 'INVALID_ENDPOINT');
    if (!input.bucket) throw new BackupError('Bucket wajib diisi', 400, 'INVALID_BUCKET');
    dest.endpoint = endpoint.replace(/\/+$/, '');
    dest.bucket = String(input.bucket).trim();
    dest.region = String(input.region || 'auto').trim();
    dest.accessKey = String(input.accessKey || '').trim();
  } else {
    if (!input.host) throw new BackupError('Host SFTP wajib diisi', 400, 'INVALID_HOST');
    dest.host = String(input.host).trim();
    dest.port = Number(input.port) || 22;
    dest.username = String(input.username || '').trim();
    dest.remotePath = String(input.remotePath || '/').trim();
    dest.keyPath = String(input.keyPath || '').trim();
  }
  return dest;
}

async function saveDestination(input) {
  const config = await loadConfig();
  let existing = null;
  if (input.id) existing = config.destinations.find((dest) => dest.id === input.id) || null;
  const dest = sanitizeDestination(input, existing);
  if (dest.type === 's3') {
    const secret = String(input.secretKey || '').trim();
    dest.secretKeyEnc = secret ? await encryptSecret(secret) : (existing && existing.secretKeyEnc) || '';
    if (!dest.secretKeyEnc) throw new BackupError('Secret Access Key wajib diisi', 400, 'INVALID_SECRET');
  } else {
    const password = String(input.password || '').trim();
    dest.passwordEnc = password ? await encryptSecret(password) : (existing && existing.passwordEnc) || '';
  }
  if (existing) config.destinations = config.destinations.filter((item) => item.id !== existing.id);
  config.destinations.push(dest);
  await saveConfig(config);
  return (await listDestinations()).find((item) => item.id === dest.id);
}

async function deleteDestination(id) {
  const config = await loadConfig();
  config.destinations = config.destinations.filter((dest) => dest.id !== id);
  await saveConfig(config);
  return { removed: true };
}

async function testDestination(id) {
  const config = await loadConfig();
  const dest = config.destinations.find((item) => item.id === id);
  if (!dest) throw new BackupError('Destination tidak ditemukan', 404);
  const resolved = { ...dest, secretKey: dest.secretKeyEnc ? await decryptSecret(dest.secretKeyEnc) : '' };
  if (dest.type === 's3') await s3Test(resolved);
  else if (dest.type === 'sftp') await sftpTest(resolved);
  else throw new BackupError('Unsupported destination type', 400);
  dest.status = 'connected';
  dest.lastTestAt = nowIso();
  await saveConfig(config);
  return { connected: true };
}

/* ---------- backup creation ---------- */
function normalizeScope(value) {
  return ['full', 'files', 'databases', 'config'].includes(value) ? value : 'full';
}

function parsePathList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item || '').trim()).filter(Boolean).filter((item) => !item.includes('..') && !path.isAbsolute(item)).slice(0, 60);
}

async function createBackupJob(payload = {}) {
  const scope = normalizeScope(payload.scope);
  const label = String(payload.label || '').slice(0, 120) || `${scope} backup`;
  const job = createJob('backup', label);
  const runPromise = (async () => {
    const config = await loadConfig();
    const disk = await diskUsage();
    if (disk.total && disk.percent > config.maxDiskPercent) {
      throw new BackupError(`Insufficient local disk space (${disk.percent}% used). Enable prune or raise the disk threshold.`, 409, 'DISK_FULL');
    }
    await ensureStore();
    const workDir = path.join(TMP_ROOT, job.id);
    await fsp.mkdir(workDir, { recursive: true });
    const manifest = { version: 1, scope, label, createdAt: nowIso(), contents: { files: [], databases: [], config: [] }, excluded: [] };
    jobLog(job, 'Preparing backup workspace...', 5);

    if (scope === 'full' || scope === 'databases') {
      jobLog(job, '[1/5] Dumping databases...', 12);
      manifest.contents.databases = await dumpDatabases(path.join(workDir, 'databases'));
    }
    if (scope === 'full' || scope === 'config') {
      jobLog(job, 'Collecting configuration files...', 22);
      const configDir = path.join(workDir, 'config');
      for (const target of CONFIG_TARGETS) {
        try {
          const stat = await fsp.stat(target.source);
          const dest = path.join(configDir, target.key);
          await fsp.mkdir(path.dirname(dest), { recursive: true });
          if (stat.isDirectory()) {
            await run('cp', ['-a', target.source, dest]);
          } else {
            await fsp.copyFile(target.source, dest);
          }
          manifest.contents.config.push({ key: target.key, source: target.source });
        } catch (error) {}
      }
      const appConfigs = ['ecosystem.config.js'];
      for (const name of appConfigs) {
        try {
          await fsp.mkdir(path.join(configDir, 'app'), { recursive: true });
          await fsp.copyFile(path.join(ROOT_DIR, name), path.join(configDir, 'app', name));
        } catch (error) {}
      }
    }
    let filePaths = [];
    if (scope === 'full' || scope === 'files') {
      const requested = parsePathList(payload.paths);
      filePaths = requested.length ? requested.filter((item) => fs.existsSync(path.join(ROOT_DIR, item))) : FILE_SCOPE_ROOTS.filter((item) => fs.existsSync(path.join(ROOT_DIR, item)));
      manifest.contents.files = filePaths;
      manifest.excluded = DEFAULT_EXCLUDES;
    }
    await fsp.writeFile(path.join(workDir, 'npanel-manifest.json'), JSON.stringify(manifest, null, 2));

    jobLog(job, '[2/5] Archiving payload...', 32);
    const payloadTar = path.join(workDir, 'payload.tar');
    const stagingEntries = [];
    for (const name of ['databases', 'config', 'npanel-manifest.json']) {
      if (fs.existsSync(path.join(workDir, name))) stagingEntries.push(name);
    }
    if (stagingEntries.length) await run('tar', ['-cf', payloadTar, '-C', workDir, ...stagingEntries], { timeout: 30 * 60 * 1000 });
    else await run('tar', ['-cf', payloadTar, '--files-from', '/dev/null'], { timeout: 60 * 1000 });
    if (filePaths.length) {
      const excludeArgs = DEFAULT_EXCLUDES.map((name) => `--exclude=${name}`);
      await run('tar', ['-rf', payloadTar, '-C', ROOT_DIR, ...excludeArgs, '--transform', 's,^,files/,', ...filePaths], { timeout: 60 * 60 * 1000 });
    }

    jobLog(job, '[3/5] Compressing archive...', 50);
    const compression = payload.compression === 'gz' ? 'gz' : 'zst';
    const encSuffix = payload.encrypt && payload.passphrase ? '.enc' : '';
    const archiveName = `${scope}-${shortStamp()}.tar.${compression}${encSuffix}`;
    const finalPath = path.join(BACKUP_ROOT, archiveName);
    const compressedPath = path.join(workDir, `payload.tar.${compression}`);
    if (compression === 'zst') await run('zstd', ['-T0', '-6', '-f', '-o', compressedPath, payloadTar], { timeout: 60 * 60 * 1000 });
    else await run('gzip', ['-6', '-c', payloadTar], { timeout: 60 * 60 * 1000 }).then((out) => fsp.writeFile(compressedPath, out));
    let archiveTmp = compressedPath;
    if (encSuffix) {
      jobLog(job, 'Encrypting archive (AES-256)...', 58);
      const encPath = path.join(workDir, `payload.tar.${compression}.enc`);
      await run('openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-salt', '-in', compressedPath, '-out', encPath, '-pass', `pass:${payload.passphrase}`], { timeout: 30 * 60 * 1000 });
      archiveTmp = encPath;
    }
    await fsp.rename(archiveTmp, finalPath);

    jobLog(job, '[4/5] Generating SHA-256 checksum...', 66);
    const sha256 = await sha256File(finalPath);
    const size = await fileSize(finalPath);

    jobLog(job, '[5/5] Uploading to remote destinations...', 74);
    const uploadIds = Array.isArray(payload.destinationIds) ? payload.destinationIds : [];
    const locations = ['local'];
    const uploadErrors = [];
    const destinations = config.destinations.filter((dest) => uploadIds.includes(dest.id));
    for (const dest of destinations) {
      try {
        const resolved = { ...dest, secretKey: dest.secretKeyEnc ? await decryptSecret(dest.secretKeyEnc) : '' };
        await uploadArchive(resolved, archiveName);
        locations.push(dest.type === 's3' ? `s3:${dest.name}` : `sftp:${dest.name}`);
      } catch (error) {
        uploadErrors.push(`${dest.name}: ${error.message}`);
      }
    }

    const index = await loadIndex();
    index.archives = index.archives.filter((entry) => entry.name !== archiveName);
    index.archives.push({
      name: archiveName, label, scope, sha256, size, locations,
      createdAt: nowIso(), encrypted: !!encSuffix, contents: manifest.contents, status: uploadErrors.length ? 'local-only' : 'completed',
    });
    await saveIndex(index);

    if (payload.retention && Number(payload.retention) > 0) {
      jobLog(job, `Applying retention (keep ${Number(payload.retention)})...`, 92);
      await applyRetention(Number(payload.retention));
    }
    await fsp.rm(workDir, { recursive: true, force: true });
    jobLog(job, `Backup selesai: ${archiveName}${uploadErrors.length ? ' (cloud sync failed)' : ''}`, 100);
    job.result = { archive: archiveName, size, sha256, locations, uploadErrors };
    job.status = 'completed';
  })();
  runPromise.catch(async (error) => {
    job.status = 'failed';
    job.error = error.message;
    jobLog(job, 'Backup gagal: ' + error.message, 100);
    try { await fsp.rm(path.join(TMP_ROOT, job.id), { recursive: true, force: true }); } catch (e) {}
  }).finally(() => { job.finishedAt = nowIso(); });
  return job;
}

async function applyRetention(keep) {
  const archives = await scanArchives();
  const config = await loadConfig();
  const excess = archives.slice(Math.max(0, keep));
  for (const archive of excess) {
    try {
      for (const dest of config.destinations) {
        const location = archive.locations.find((loc) => loc.endsWith(dest.name));
        if (location) await deleteRemoteArchive({ ...dest, secretKey: dest.secretKeyEnc ? await decryptSecret(dest.secretKeyEnc) : '' }, archive.name);
      }
      await fsp.rm(archivePath(archive.name), { force: true });
      const index = await loadIndex();
      index.archives = index.archives.filter((entry) => entry.name !== archive.name);
      await saveIndex(index);
    } catch (error) {}
  }
  return { removed: excess.length };
}

async function deleteArchive(name) {
  const file = archivePath(name);
  try { await fsp.rm(file); } catch (error) {
    if (error.code === 'ENOENT') throw new BackupError('Archive not found', 404);
    throw error;
  }
  const index = await loadIndex();
  index.archives = index.archives.filter((entry) => entry.name !== name);
  await saveIndex(index);
  return { removed: true };
}

/* ---------- upload external archive ---------- */
async function registerUploadedArchive(tempPath, originalName) {
  const base = path.basename(String(originalName || 'uploaded-archive.tar.gz')).replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 120);
  const name = `${shortStamp()}-${base}`;
  const target = path.join(BACKUP_ROOT, name);
  await ensureStore();
  await fsp.rename(tempPath, target);
  try {
    await run('tar', ['-tf', target], { timeout: 2 * 60 * 1000 });
  } catch (error) {
    await fsp.rm(target, { force: true });
    throw new BackupError('File bukan arsip tar yang valid', 400, 'INVALID_ARCHIVE');
  }
  const sha256 = await sha256File(target);
  const index = await loadIndex();
  index.archives.push({ name, label: 'Uploaded archive', scope: 'external', sha256, size: await fileSize(target), locations: ['local'], createdAt: nowIso(), encrypted: false, contents: null, status: 'completed' });
  await saveIndex(index);
  return { name, sha256 };
}

/* ---------- restore ---------- */
async function restoreArchive(name, options = {}) {
  const file = archivePath(name);
  const index = await loadIndex();
  const meta = index.archives.find((entry) => entry.name === name) || null;
  const job = createJob('restore', `Restore ${name}`);
  const runPromise = (async () => {
    jobLog(job, 'Verifying archive checksum...', 5);
    const expected = meta && meta.sha256;
    if (expected) {
      const actual = await sha256File(file);
      if (actual !== expected) throw new BackupError('SHA-256 checksum mismatch, restore dibatalkan', 400, 'CHECKSUM_MISMATCH');
    }
    const workDir = path.join(TMP_ROOT, job.id);
    await fsp.mkdir(workDir, { recursive: true });
    let payload = file;
    if (/\.enc$/.test(name)) {
      if (!options.passphrase) throw new BackupError('Passphrase diperlukan untuk arsip terenkripsi', 400, 'PASSPHRASE_REQUIRED');
      jobLog(job, 'Decrypting archive...', 12);
      const dec = path.join(workDir, 'payload.dec');
      await run('openssl', ['enc', '-d', '-aes-256-cbc', '-pbkdf2', '-in', file, '-out', dec, '-pass', `pass:${options.passphrase}`], { timeout: 30 * 60 * 1000 });
      payload = dec;
    }
    jobLog(job, 'Extracting archive to staging...', 20);
    const tarFile = path.join(workDir, 'payload.tar');
    if (/\.zst(\.enc)?$/.test(name)) await run('zstd', ['-d', '-f', '-o', tarFile, payload], { timeout: 60 * 60 * 1000 });
    else if (/\.gz(\.enc)?$/.test(name)) await runWithInput('bash', ['-lc', `gzip -dc ${JSON.stringify(payload)} > ${JSON.stringify(tarFile)}`], '', { timeout: 60 * 60 * 1000 });
    else await fsp.copyFile(payload, tarFile);
    const extractDir = path.join(workDir, 'extract');
    await fsp.mkdir(extractDir, { recursive: true });
    await run('tar', ['-xf', tarFile, '-C', extractDir], { timeout: 60 * 60 * 1000 });
    let manifest = { contents: { files: [], databases: [], config: [] } };
    try { manifest = JSON.parse(await fsp.readFile(path.join(extractDir, 'npanel-manifest.json'), 'utf8')); } catch (error) {}

    const wantFiles = options.files !== false && (manifest.contents.files || []).length > 0;
    const wantDb = options.databases !== false && (manifest.contents.databases || []).length > 0;
    const wantConfig = !!options.config && (manifest.contents.config || []).length > 0;

    const preSnapshot = path.join(TMP_ROOT, `pre_restore_${Date.now()}.tar.zst`);
    if (wantFiles && options.mode !== 'temp') {
      jobLog(job, 'Creating pre-restore rollback snapshot...', 35);
      const snapshotSources = (manifest.contents.files || []).filter((item) => fs.existsSync(path.join(ROOT_DIR, item)));
      if (snapshotSources.length) {
        const excludes = DEFAULT_EXCLUDES.map((item) => `--exclude=${item}`);
        await run('tar', ['--zstd', '-cf', preSnapshot, '-C', ROOT_DIR, ...excludes, ...snapshotSources], { timeout: 60 * 60 * 1000 });
      }
    }

    if (wantFiles) {
      jobLog(job, 'Restoring website files...', 50);
      const mode = options.mode === 'temp' ? 'temp' : 'overwrite';
      if (mode === 'temp') {
        const tempTarget = path.join('/tmp', `restore_${Date.now()}`);
        await fsp.mkdir(tempTarget, { recursive: true });
        await run('cp', ['-a', path.join(extractDir, 'files') + '/.', tempTarget]);
        job.result = { restoredTo: tempTarget };
      } else {
        try {
          await run('cp', ['-a', path.join(extractDir, 'files') + '/.', ROOT_DIR], { timeout: 60 * 60 * 1000 });
        } catch (error) {
          if (fs.existsSync(preSnapshot)) {
            jobLog(job, 'Restore failed, rolling back from snapshot...', 55);
            await run('tar', ['--zstd', '-xf', preSnapshot, '-C', ROOT_DIR], { timeout: 60 * 60 * 1000 });
          }
          throw error;
        }
      }
    }

    if (wantDb) {
      const dbBackup = await restoreDatabaseDump(manifest, extractDir, job);
      job.result = { ...(job.result || {}), preRestoreDatabase: dbBackup.preDir };
    }

    if (wantConfig) {
      jobLog(job, 'Restoring configuration files...', 85);
      for (const entry of manifest.contents.config) {
        const source = path.join(extractDir, 'config', entry.key);
        try {
          await fsp.access(source);
          await run('sudo', ['-n', 'cp', '-a', source, entry.source], { timeout: 2 * 60 * 1000 });
        } catch (error) {
          jobLog(job, `Config dilewati (${entry.source}): ${error.message}`);
        }
      }
      try { await run('sudo', ['-n', 'nginx', '-t'], { timeout: 60 * 1000 }); } catch (error) {
        jobLog(job, 'nginx -t gagal: ' + error.message);
      }
      try { await run('sudo', ['-n', 'systemctl', 'reload', 'nginx'], { timeout: 60 * 1000 }); } catch (error) {}
    }

    await fsp.rm(workDir, { recursive: true, force: true });
    if (wantFiles && fs.existsSync(preSnapshot)) {
      jobLog(job, `Rollback snapshot tersimpan: ${preSnapshot}`, 100);
      job.result = { ...(job.result || {}), preRestoreSnapshot: preSnapshot };
    } else {
      jobLog(job, 'Restore selesai.', 100);
    }
    job.status = 'completed';
  })();
  runPromise.catch((error) => {
    job.status = 'failed';
    job.error = error.message;
    jobLog(job, 'Restore gagal: ' + error.message, 100);
  }).finally(() => { job.finishedAt = nowIso(); });
  return job;
}

/* ---------- schedules ---------- */
async function loadSchedules() {
  const data = await readJson(SCHEDULES_FILE, { schedules: [] });
  return Array.isArray(data.schedules) ? data : { schedules: [] };
}

async function saveSchedules(data) { await writeJson(SCHEDULES_FILE, data); }

function cronMatches(expr, date) {
  const fields = String(expr || '').trim().split(/\s+/);
  if (fields.length !== 5) return false;
  const values = [date.getMinutes(), date.getHours(), date.getDate(), date.getMonth() + 1, date.getDay()];
  const ranges = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]];
  return fields.every((field, index) => {
    const [min, max] = ranges[index];
    return field.split(',').some((part) => {
      const stepMatch = part.match(/^(\*|\d+(-\d+)?)\/(\d+)$/);
      let base = part;
      let step = 1;
      if (stepMatch) { base = stepMatch[1]; step = Number(stepMatch[3]); }
      if (base === '*') {
        for (let v = min; v <= max; v += step) if (values[index] === v) return true;
        return false;
      }
      const rangeMatch = base.match(/^(\d+)-(\d+)$/);
      if (rangeMatch) {
        const start = Number(rangeMatch[1]);
        const end = Number(rangeMatch[2]);
        for (let v = start; v <= end; v += step) if (values[index] === v) return true;
        return false;
      }
      return Number(base) === values[index];
    });
  });
}

function nextRunTime(cron, from) {
  const date = new Date(from.getTime());
  date.setSeconds(0, 0);
  date.setMinutes(date.getMinutes() + 1);
  for (let i = 0; i < 366 * 24 * 60; i++) {
    if (cronMatches(cron, date)) return date.toISOString();
    date.setMinutes(date.getMinutes() + 1);
  }
  return null;
}

function normalizeCron(frequency, custom) {
  if (frequency === '6h') return '0 */6 * * *';
  if (frequency === 'weekly') return '0 2 * * 0';
  if (frequency === 'monthly') return '0 2 1 * *';
  if (frequency === 'daily') return '0 2 * * *';
  const expr = String(custom || '').trim();
  if (expr.split(/\s+/).length !== 5) throw new BackupError('Cron expression tidak valid (5 field)', 400, 'INVALID_CRON');
  return expr;
}

async function listSchedules() {
  const data = await loadSchedules();
  return data.schedules;
}

async function saveSchedule(input) {
  const data = await loadSchedules();
  const id = input.id || `sch-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const existing = data.schedules.find((item) => item.id === id) || null;
  const name = String(input.name || '').trim().slice(0, 100);
  if (!name) throw new BackupError('Nama jadwal wajib diisi', 400);
  const cron = normalizeCron(input.frequency, input.cron);
  const schedule = {
    id,
    name,
    scope: normalizeScope(input.scope),
    cron,
    destinationIds: Array.isArray(input.destinationIds) ? input.destinationIds : [],
    compression: input.compression === 'gz' ? 'gz' : 'zst',
    retention: Math.max(0, Math.min(365, Number(input.retention) || 7)),
    active: input.active !== false,
    createdAt: existing ? existing.createdAt : nowIso(),
    lastRunAt: existing ? existing.lastRunAt : null,
    lastStatus: existing ? existing.lastStatus : null,
    nextRunAt: input.active === false ? null : nextRunTime(cron, new Date()),
  };
  data.schedules = data.schedules.filter((item) => item.id !== id);
  data.schedules.push(schedule);
  await saveSchedules(data);
  return schedule;
}

async function deleteSchedule(id) {
  const data = await loadSchedules();
  data.schedules = data.schedules.filter((item) => item.id !== id);
  await saveSchedules(data);
  return { removed: true };
}

async function runSchedule(id) {
  const data = await loadSchedules();
  const schedule = data.schedules.find((item) => item.id === id);
  if (!schedule) throw new BackupError('Schedule tidak ditemukan', 404);
  const job = await createBackupJob({
    scope: schedule.scope,
    label: `Scheduled: ${schedule.name}`,
    compression: schedule.compression,
    destinationIds: schedule.destinationIds,
    retention: schedule.retention,
  });
  schedule.lastRunAt = nowIso();
  schedule.lastStatus = 'running';
  schedule.nextRunAt = schedule.active ? nextRunTime(schedule.cron, new Date()) : null;
  await saveSchedules(data);
  return { schedule, job };
}

async function schedulerTick() {
  const lockFile = path.join(BACKUP_ROOT, '.scheduler.lock');
  try {
    await ensureStore();
    const stat = await fsp.stat(lockFile).catch(() => null);
    if (stat && Date.now() - stat.mtimeMs < 120000) return;
    await fsp.writeFile(lockFile, `${process.pid}:${Date.now()}`, { flag: 'wx', mode: 0o600 });
  } catch (error) {
    return;
  }
  try {
    const data = await loadSchedules();
    const now = new Date();
    let changed = false;
    for (const schedule of data.schedules) {
      if (!schedule.active) continue;
      if (!schedule.nextRunAt || new Date(schedule.nextRunAt) > now) continue;
      schedule.lastRunAt = now.toISOString();
      schedule.lastStatus = 'running';
      schedule.nextRunAt = nextRunTime(schedule.cron, now);
      changed = true;
      createBackupJob({
        scope: schedule.scope,
        label: `Scheduled: ${schedule.name}`,
        compression: schedule.compression,
        destinationIds: schedule.destinationIds,
        retention: schedule.retention,
      }).then(() => {}).catch(() => {});
      data.schedules.forEach((item) => { if (item.id === schedule.id) item.lastStatus = 'triggered'; });
    }
    if (changed) await saveSchedules(data);
  } catch (error) {
    // Scheduler must never crash the server.
  } finally {
    await fsp.rm(lockFile, { force: true }).catch(() => {});
  }
}

function startScheduler() {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(schedulerTick, 60 * 1000);
  if (schedulerTimer.unref) schedulerTimer.unref();
}

async function updateSettings(input = {}) {
  const config = await loadConfig();
  if (input.maxDiskPercent !== undefined) {
    const value = Number(input.maxDiskPercent);
    if (!Number.isFinite(value) || value < 50 || value > 99) throw new BackupError('Max disk threshold harus 50-99%', 400);
    config.maxDiskPercent = value;
  }
  await saveConfig(config);
  return { maxDiskPercent: config.maxDiskPercent };
}

module.exports = {
  BackupError,
  BACKUP_ROOT,
  overview,
  scanArchives,
  archivePath,
  createBackupJob,
  getJob,
  deleteArchive,
  registerUploadedArchive,
  restoreArchive,
  applyRetention,
  listSchedules,
  saveSchedule,
  deleteSchedule,
  runSchedule,
  listDestinations,
  saveDestination,
  deleteDestination,
  testDestination,
  updateSettings,
  startScheduler,
  schedulerTick,
};
