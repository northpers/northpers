'use strict';

const fs = require('fs').promises;
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const STACKS_DIR = process.env.DOCKER_STACKS_DIR || path.join(os.homedir(), 'docker-stacks');
const DEFAULT_TIMEOUT = 20000;
const PULL_TIMEOUT = 15 * 60 * 1000;
const INSTALL_TIMEOUT = 10 * 60 * 1000;

const NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/;
const IMAGE_RE = /^[a-zA-Z0-9][a-zA-Z0-9._\/:@-]{0,254}$/;
const PORT_RE = /^\d{1,5}:\d{1,5}(?:\/(?:tcp|udp))?$/;
const VOLUME_RE = /^[^\s:]+:[^\s:]+(?::(?:ro|rw))?$/;
const ENV_RE = /^[A-Za-z_][A-Za-z0-9_]*=.*$/;
const NETWORK_RE = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/;
const RESTART_POLICIES = new Set(['no', 'always', 'unless-stopped', 'on-failure']);
const COMPOSE_FILES = ['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml'];

class DockerError extends Error {
  constructor(message, statusCode = 500, code = 'DOCKER_ERROR', details = null) {
    super(message);
    this.name = 'DockerError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function runDocker(args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile('docker', args, {
      timeout: options.timeout || DEFAULT_TIMEOUT,
      maxBuffer: options.maxBuffer || 32 * 1024 * 1024,
      env: process.env,
      cwd: options.cwd,
    }, (error, stdout, stderr) => {
      if (error) {
        const message = String(stderr || error.message || 'docker command failed').trim();
        return reject(new DockerError(message, options.statusCode || 500, options.code || 'DOCKER_CLI_ERROR'));
      }
      return resolve(String(stdout || ''));
    });
  });
}

function parseJsonLines(text) {
  const rows = [];
  for (const line of String(text || '').split('\n')) {
    const value = line.trim();
    if (!value) continue;
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) rows.push(...parsed);
      else if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.Items)) rows.push(...parsed.Items);
        else rows.push(parsed);
      }
    } catch (error) {
      // Ignore non-JSON noise (some Docker versions print warnings to stdout).
    }
  }
  return rows;
}

function parseJsonMaybe(text) {
  const value = String(text || '').trim();
  if (!value) return null;
  try { return JSON.parse(value); } catch (error) { return null; }
}

function parseSizeToBytes(value) {
  if (value === undefined || value === null) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const match = String(value).trim().match(/^([\d.]+)\s*([kmgtp]?i?b)$/i);
  if (!match) return 0;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const factors = {
    b: 1,
    kb: 1e3, kib: 1024,
    mb: 1e6, mib: 1024 ** 2,
    gb: 1e9, gib: 1024 ** 3,
    tb: 1e12, tib: 1024 ** 4,
    pb: 1e15, pib: 1024 ** 5,
  };
  return Math.round((amount || 0) * (factors[unit] || 0));
}

function assertName(value, label = 'name') {
  const name = String(value || '').trim();
  if (!NAME_RE.test(name)) {
    throw new DockerError(`${label} tidak valid`, 400, 'INVALID_NAME');
  }
  return name;
}

function assertImage(value) {
  const image = String(value || '').trim();
  if (!IMAGE_RE.test(image)) {
    throw new DockerError('Nama image tidak valid', 400, 'INVALID_IMAGE');
  }
  return image;
}

function readStringArray(value, label) {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => String(entry || '').trim()).filter(Boolean);
}

function parsePorts(raw) {
  return String(raw || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const match = entry.match(/^(?:\[?([^\]]*?)\]?:)?(\d+)(?:-(\d+))?->(\d+)(?:-(\d+))?\/(tcp|udp)$/);
      if (!match) return { raw: entry, host: '', container: '', protocol: '' };
      return {
        raw: entry,
        host: match[1] || '',
        hostPort: match[2],
        container: match[4],
        protocol: match[6],
      };
    });
}

function mapContainer(row, statsByName) {
  const name = String(row.Names || '').replace(/^\//, '');
  const stats = statsByName[name] || null;
  return {
    id: String(row.ID || ''),
    shortId: String(row.ID || '').slice(0, 12),
    name,
    image: String(row.Image || ''),
    command: String(row.Command || ''),
    state: String(row.State || '').toLowerCase(),
    status: String(row.Status || ''),
    runningFor: String(row.RunningFor || ''),
    createdAt: String(row.CreatedAt || ''),
    ports: String(row.Ports || ''),
    portList: parsePorts(row.Ports),
    networks: String(row.Networks || ''),
    health: String(row.HealthStatus || ''),
    cpu: stats ? String(stats.CPUPerc || '') : '',
    memory: stats ? String(stats.MemUsage || '') : '',
    memoryPercent: stats ? String(stats.MemPerc || '') : '',
    pids: stats ? String(stats.PIDs || '') : '',
  };
}

async function getStats() {
  try {
    const output = await runDocker(['stats', '--no-stream', '--format', '{{json .}}'], { timeout: 15000 });
    const map = {};
    for (const row of parseJsonLines(output)) {
      const key = String(row.Name || row.Container || '').replace(/^\//, '');
      if (key) map[key] = row;
    }
    return map;
  } catch (error) {
    return {};
  }
}

async function status() {
  const result = {
    installed: false,
    running: false,
    version: '',
    composeVersion: '',
    containers: 0,
    containersRunning: 0,
    containersStopped: 0,
    containersPaused: 0,
    images: 0,
    volumes: 0,
    networks: 0,
    disk: { images: 0, containers: 0, volumes: 0, buildCache: 0, total: 0 },
    stacks: 0,
  };

  try {
    const info = parseJsonMaybe(await runDocker(['info', '--format', '{{json .}}'])) || {};
    result.installed = true;
    result.running = true;
    result.version = String(info.ServerVersion || '');
    result.containers = Number(info.Containers || 0);
    result.containersRunning = Number(info.ContainersRunning || 0);
    result.containersStopped = Number(info.ContainersStopped || 0);
    result.containersPaused = Number(info.ContainersPaused || 0);
    result.images = Number(info.Images || 0);
  } catch (error) {
    // Docker CLI may exist while the daemon is down; probe the binary too.
    try {
      const version = await runDocker(['--version']);
      result.installed = true;
      const match = String(version).match(/version\s+([0-9.]+)/i);
      result.version = match ? match[1] : '';
    } catch (binaryError) {
      return result;
    }
  }

  if (!result.installed) return result;

  try {
    const compose = parseJsonMaybe(await runDocker(['compose', 'version', '--format', 'json'])) || {};
    result.composeVersion = String(compose.version || '');
  } catch (error) {
    result.composeVersion = '';
  }

  try {
    const df = parseJsonLines(await runDocker(['system', 'df', '--format', 'json']));
    for (const row of df) {
      const type = String(row.Type || '').toLowerCase();
      const bytes = parseSizeToBytes(row.Size);
      if (type.includes('image')) result.disk.images = bytes;
      else if (type.includes('container')) result.disk.containers = bytes;
      else if (type.includes('volume')) result.disk.volumes = bytes;
      else if (type.includes('build')) result.disk.buildCache = bytes;
    }
    result.disk.total = result.disk.images + result.disk.containers + result.disk.volumes + result.disk.buildCache;
  } catch (error) {
    // Ignore disk usage failures.
  }

  try {
    const volumes = await runDocker(['volume', 'ls', '-q']);
    result.volumes = volumes.split('\n').filter(Boolean).length;
  } catch (error) {}

  try {
    const networks = await runDocker(['network', 'ls', '-q']);
    result.networks = networks.split('\n').filter(Boolean).length;
  } catch (error) {}

  try {
    result.stacks = (await listStacks()).length;
  } catch (error) {}

  return result;
}

async function listContainers() {
  const [list, stats] = await Promise.all([
    runDocker(['ps', '-a', '--no-trunc', '--format', '{{json .}}']),
    getStats(),
  ]);
  return parseJsonLines(list).map((row) => mapContainer(row, stats));
}

async function containerLogs(id, tail = 300) {
  const name = assertName(id, 'container');
  const limit = Math.max(1, Math.min(5000, Number(tail) || 300));
  const output = await runDocker(['logs', '--tail', String(limit), '--timestamps', name], { maxBuffer: 16 * 1024 * 1024 });
  return output;
}

async function containerInspect(id) {
  const name = assertName(id, 'container');
  const parsed = JSON.parse(await runDocker(['inspect', name]));
  return parsed[0] || null;
}

async function containerAction(id, action, options = {}) {
  const name = assertName(id, 'container');
  if (!['start', 'stop', 'restart', 'remove'].includes(action)) {
    throw new DockerError('Aksi container tidak dikenal', 400, 'INVALID_ACTION');
  }
  if (action === 'remove') {
    const args = ['rm', name];
    if (options.force !== false) args.splice(1, 0, '-f');
    if (options.volumes) args.push('-v');
    await runDocker(args);
    return { removed: true };
  }
  await runDocker([action, name]);
  return { action };
}

function normalizeRunPayload(payload = {}) {
  const image = assertImage(payload.image);
  const name = payload.name ? assertName(payload.name, 'container name') : '';
  const ports = readStringArray(payload.ports, 'ports');
  const env = readStringArray(payload.env, 'env');
  const volumes = readStringArray(payload.volumes, 'volumes');
  const network = String(payload.network || '').trim();
  const restart = String(payload.restart || 'no').trim();

  for (const port of ports) {
    if (!PORT_RE.test(port)) throw new DockerError(`Port mapping tidak valid: ${port}`, 400, 'INVALID_PORT');
  }
  for (const item of env) {
    if (!ENV_RE.test(item)) throw new DockerError(`Environment tidak valid: ${item}`, 400, 'INVALID_ENV');
  }
  for (const item of volumes) {
    if (!VOLUME_RE.test(item)) throw new DockerError(`Volume mapping tidak valid: ${item}`, 400, 'INVALID_VOLUME');
  }
  if (network && !NETWORK_RE.test(network)) throw new DockerError('Network tidak valid', 400, 'INVALID_NETWORK');
  if (!RESTART_POLICIES.has(restart)) throw new DockerError('Restart policy tidak valid', 400, 'INVALID_RESTART');

  const args = ['run', '-d'];
  if (name) args.push('--name', name);
  for (const port of ports) args.push('-p', port);
  for (const item of env) args.push('-e', item);
  for (const item of volumes) args.push('-v', item);
  if (network) args.push('--network', network);
  args.push('--restart', restart);
  args.push(image);
  if (Array.isArray(payload.command)) {
    for (const part of payload.command) args.push(String(part));
  }
  return { args, name, image };
}

async function runContainer(payload) {
  const normalized = normalizeRunPayload(payload);
  const output = await runDocker(normalized.args, { timeout: 10 * 60 * 1000 });
  return { id: output.trim(), name: normalized.name, image: normalized.image };
}

async function listImages() {
  const [imagesOutput, containersOutput] = await Promise.all([
    runDocker(['images', '--format', '{{json .}}']),
    runDocker(['ps', '-a', '--format', '{{json .}}']),
  ]);
  const used = new Set();
  for (const row of parseJsonLines(containersOutput)) {
    const image = String(row.Image || '');
    if (image) {
      used.add(image);
      used.add(image.split(':')[0]);
    }
  }
  return parseJsonLines(imagesOutput).map((row) => {
    const repository = String(row.Repository || '');
    const tag = String(row.Tag || '');
    const imageId = String(row.ID || '');
    const ref = `${repository}:${tag}`;
    return {
      id: imageId,
      repository,
      tag,
      ref,
      createdSince: String(row.CreatedSince || ''),
      createdAt: String(row.CreatedAt || ''),
      size: String(row.Size || ''),
      sizeBytes: parseSizeToBytes(row.Size),
      digest: String(row.Digest || ''),
      inUse: used.has(ref) || used.has(repository) || used.has(imageId.slice(0, 19)) || used.has(imageId),
    };
  });
}

async function pullImage(image) {
  const ref = assertImage(image);
  const output = await runDocker(['pull', ref], { timeout: PULL_TIMEOUT, maxBuffer: 64 * 1024 * 1024 });
  const lines = output.split('\n').map((line) => line.trim()).filter(Boolean);
  return { image: ref, output: lines.slice(-40) };
}

async function removeImage(id, force = false) {
  const reference = assertImage(id);
  const args = ['rmi'];
  if (force) args.push('-f');
  args.push(reference);
  await runDocker(args);
  return { removed: true };
}

async function listVolumes() {
  const output = await runDocker(['volume', 'ls', '--format', '{{json .}}']);
  let usage = {};
  try {
    const detailed = parseJsonMaybe(await runDocker(['system', 'df', '-v', '--format', 'json'])) || {};
    for (const row of (detailed.Volumes || [])) {
      usage[row.Name] = { size: row.Size || '', links: row.Links || 0 };
    }
  } catch (error) {}
  return parseJsonLines(output).map((row) => ({
    name: String(row.Name || ''),
    driver: String(row.Driver || ''),
    scope: String(row.Scope || ''),
    mountpoint: String(row.Mountpoint || ''),
    size: usage[row.Name] ? usage[row.Name].size : '',
    links: usage[row.Name] ? usage[row.Name].links : 0,
  }));
}

async function createVolume(name) {
  const volume = assertName(name, 'volume');
  await runDocker(['volume', 'create', volume]);
  return { name: volume };
}

async function removeVolume(name, force = false) {
  const volume = assertName(name, 'volume');
  const args = ['volume', 'rm'];
  if (force) args.push('-f');
  args.push(volume);
  await runDocker(args);
  return { removed: true };
}

async function pruneVolumes() {
  const output = await runDocker(['volume', 'prune', '-f']);
  return { output: String(output).trim() };
}

function mapNetwork(row, inspect) {
  const ipam = inspect && inspect.IPAM && Array.isArray(inspect.IPAM.Config) ? (inspect.IPAM.Config[0] || {}) : {};
  const attached = inspect && inspect.Containers ? Object.values(inspect.Containers).map((entry) => ({
    name: String(entry.Name || ''),
    ipv4: String(entry.IPv4Address || ''),
  })) : [];
  return {
    id: String(row.ID || (inspect && inspect.Id) || ''),
    name: String(row.Name || (inspect && inspect.Name) || ''),
    driver: String(row.Driver === 'null' ? 'none' : (row.Driver || (inspect && inspect.Driver) || '')),
    scope: String(row.Scope || ''),
    subnet: String(ipam.Subnet || ''),
    gateway: String(ipam.Gateway || ''),
    containers: attached,
    internal: !!(inspect && inspect.Internal),
  };
}

async function listNetworks() {
  const output = await runDocker(['network', 'ls', '--format', '{{json .}}']);
  const rows = parseJsonLines(output);
  const names = rows.map((row) => String(row.Name || '')).filter(Boolean);
  const inspected = {};
  await Promise.all(names.map(async (name) => {
    try {
      const parsed = JSON.parse(await runDocker(['network', 'inspect', name]));
      inspected[name] = parsed[0] || null;
    } catch (error) {}
  }));
  return rows.map((row) => mapNetwork(row, inspected[String(row.Name || '')]));
}

async function createNetwork(payload = {}) {
  const name = assertName(payload.name, 'network');
  const driver = String(payload.driver || 'bridge').trim();
  if (!['bridge', 'overlay', 'macvlan'].includes(driver)) {
    throw new DockerError('Driver network tidak didukung', 400, 'INVALID_DRIVER');
  }
  const args = ['network', 'create', '--driver', driver];
  if (payload.internal) args.push('--internal');
  if (payload.subnet) {
    const subnet = String(payload.subnet).trim();
    if (!/^\d{1,3}(?:\.\d{1,3}){3}\/\d{1,2}$/.test(subnet)) {
      throw new DockerError('Subnet tidak valid', 400, 'INVALID_SUBNET');
    }
    args.push('--subnet', subnet);
  }
  args.push(name);
  await runDocker(args);
  return { name, driver };
}

async function removeNetwork(name) {
  const network = assertName(name, 'network');
  await runDocker(['network', 'rm', network]);
  return { removed: true };
}

function stackDir(name) {
  return path.join(STACKS_DIR, name);
}

async function stackComposeFile(name) {
  for (const candidate of COMPOSE_FILES) {
    const file = path.join(stackDir(name), candidate);
    try {
      await fs.access(file);
      return file;
    } catch (error) {}
  }
  return null;
}

async function composeExec(name, args, options = {}) {
  const file = await stackComposeFile(name);
  if (!file) throw new DockerError(`Stack ${name} tidak ditemukan`, 404, 'STACK_NOT_FOUND');
  return runDocker(['compose', '-p', name, '-f', file, ...args], options);
}

async function stackSummary(name) {
  const file = await stackComposeFile(name);
  if (!file) return null;
  let services = [];
  try {
    const output = await composeExec(name, ['config', '--services']);
    services = output.split('\n').map((line) => line.trim()).filter(Boolean);
  } catch (error) {}
  let rows = [];
  try {
    rows = parseJsonLines(await composeExec(name, ['ps', '-a', '--format', 'json']));
  } catch (error) {}
  const running = rows.filter((row) => String(row.State || '').toLowerCase() === 'running').length;
  const total = rows.length || services.length;
  const state = total === 0 ? 'down' : running === 0 ? 'down' : running >= total ? 'active' : 'partial';
  return {
    name,
    file,
    services,
    serviceCount: services.length || total,
    containers: rows.map((row) => ({
      name: String(row.Name || row.Service || ''),
      service: String(row.Service || ''),
      state: String(row.State || ''),
      status: String(row.Status || ''),
      ports: String(row.Publishers ? row.Publishers.map((p) => `${p.PublishedPort || ''}->${p.TargetPort || ''}`).join(', ') : ''),
    })),
    running,
    total,
    state,
  };
}

async function listStacks() {
  await fs.mkdir(STACKS_DIR, { recursive: true });
  const entries = await fs.readdir(STACKS_DIR, { withFileTypes: true });
  const stacks = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !NAME_RE.test(entry.name)) continue;
    try {
      const summary = await stackSummary(entry.name);
      if (summary) stacks.push(summary);
    } catch (error) {}
  }
  stacks.sort((a, b) => a.name.localeCompare(b.name));
  return stacks;
}

async function getStack(name) {
  const stack = assertName(name, 'stack');
  const file = await stackComposeFile(stack);
  if (!file) throw new DockerError('Stack tidak ditemukan', 404, 'STACK_NOT_FOUND');
  const compose = await fs.readFile(file, 'utf8');
  let env = '';
  try { env = await fs.readFile(path.join(stackDir(stack), '.env'), 'utf8'); } catch (error) {}
  const summary = await stackSummary(stack);
  return { ...summary, compose, env };
}

async function saveStack(payload = {}) {
  const name = assertName(payload.name, 'stack name');
  const compose = String(payload.compose || '').trim();
  if (!compose) throw new DockerError('Isi docker-compose.yml wajib', 400, 'EMPTY_COMPOSE');
  if (compose.length > 512 * 1024) throw new DockerError('docker-compose.yml terlalu besar', 400, 'COMPOSE_TOO_LARGE');
  const dir = stackDir(name);
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, 'docker-compose.yml');
  await fs.writeFile(file, compose + '\n', 'utf8');
  if (typeof payload.env === 'string') {
    await fs.writeFile(path.join(dir, '.env'), payload.env, 'utf8');
  }
  // Validate with docker compose config (throws with details when invalid).
  await runDocker(['compose', '-p', name, '-f', file, 'config', '-q']);
  return stackSummary(name);
}

async function stackAction(name, action) {
  const stack = assertName(name, 'stack');
  if (!['up', 'down', 'restart', 'pull'].includes(action)) {
    throw new DockerError('Aksi stack tidak dikenal', 400, 'INVALID_ACTION');
  }
  let output = '';
  if (action === 'up') output = await composeExec(stack, ['up', '-d', '--remove-orphans'], { timeout: 10 * 60 * 1000 });
  else if (action === 'down') output = await composeExec(stack, ['down', '--remove-orphans']);
  else if (action === 'restart') output = await composeExec(stack, ['restart']);
  else output = await composeExec(stack, ['pull'], { timeout: 10 * 60 * 1000 });
  return { action, output: String(output).trim().slice(-4000), stack: await stackSummary(stack) };
}

async function deleteStack(name) {
  const stack = assertName(name, 'stack');
  const file = await stackComposeFile(stack);
  if (file) {
    try { await composeExec(stack, ['down', '--remove-orphans']); } catch (error) {}
  }
  await fs.rm(stackDir(stack), { recursive: true, force: true });
  return { removed: true };
}

function getTemplates() {
  return [
    {
      id: 'mariadb-phpmyadmin',
      name: 'MariaDB + phpMyAdmin',
      description: 'Database MariaDB dengan panel phpMyAdmin.',
      compose: [
        'services:',
        '  db:',
        '    image: mariadb:11',
        '    restart: unless-stopped',
        '    environment:',
        '      MARIADB_ROOT_PASSWORD: ${MARIADB_ROOT_PASSWORD}',
        '      MARIADB_DATABASE: ${MARIADB_DATABASE}',
        '    volumes:',
        '      - mariadb_data:/var/lib/mysql',
        '    ports:',
        '      - "127.0.0.1:3307:3306"',
        '  phpmyadmin:',
        '    image: phpmyadmin:5',
        '    restart: unless-stopped',
        '    environment:',
        '      PMA_HOST: db',
        '    ports:',
        '      - "127.0.0.1:8081:80"',
        '    depends_on:',
        '      - db',
        'volumes:',
        '  mariadb_data:',
      ].join('\n'),
      env: 'MARIADB_ROOT_PASSWORD=change-me\nMARIADB_DATABASE=northpers\n',
    },
    {
      id: 'postgres-pgadmin',
      name: 'PostgreSQL + pgAdmin',
      description: 'PostgreSQL 16 dengan pgAdmin 4.',
      compose: [
        'services:',
        '  db:',
        '    image: postgres:16-alpine',
        '    restart: unless-stopped',
        '    environment:',
        '      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}',
        '      POSTGRES_DB: ${POSTGRES_DB}',
        '    volumes:',
        '      - pg_data:/var/lib/postgresql/data',
        '    ports:',
        '      - "127.0.0.1:5433:5432"',
        '  pgadmin:',
        '    image: dpage/pgadmin4:latest',
        '    restart: unless-stopped',
        '    environment:',
        '      PGADMIN_DEFAULT_EMAIL: ${PGADMIN_EMAIL}',
        '      PGADMIN_DEFAULT_PASSWORD: ${PGADMIN_PASSWORD}',
        '    ports:',
        '      - "127.0.0.1:8082:80"',
        '    depends_on:',
        '      - db',
        'volumes:',
        '  pg_data:',
      ].join('\n'),
      env: 'POSTGRES_PASSWORD=change-me\nPOSTGRES_DB=northpers\nPGADMIN_EMAIL=admin@example.com\nPGADMIN_PASSWORD=change-me\n',
    },
    {
      id: 'redis',
      name: 'Redis Cache',
      description: 'Redis 7 dengan konfigurasi append-only.',
      compose: [
        'services:',
        '  redis:',
        '    image: redis:7-alpine',
        '    restart: unless-stopped',
        '    command: ["redis-server", "--appendonly", "yes"]',
        '    volumes:',
        '      - redis_data:/data',
        '    ports:',
        '      - "127.0.0.1:6380:6379"',
        'volumes:',
        '  redis_data:',
      ].join('\n'),
      env: '',
    },
    {
      id: 'minio',
      name: 'MinIO (S3)',
      description: 'Object storage kompatibel S3.',
      compose: [
        'services:',
        '  minio:',
        '    image: minio/minio:latest',
        '    restart: unless-stopped',
        '    command: server /data --console-address ":9001"',
        '    environment:',
        '      MINIO_ROOT_USER: ${MINIO_ROOT_USER}',
        '      MINIO_ROOT_PASSWORD: ${MINIO_ROOT_PASSWORD}',
        '    volumes:',
        '      - minio_data:/data',
        '    ports:',
        '      - "127.0.0.1:9005:9000"',
        '      - "127.0.0.1:9006:9001"',
        'volumes:',
        '  minio_data:',
      ].join('\n'),
      env: 'MINIO_ROOT_USER=northpers\nMINIO_ROOT_PASSWORD=change-me-please\n',
    },
    {
      id: 'wordpress',
      name: 'WordPress + MariaDB',
      description: 'WordPress dengan database MariaDB.',
      compose: [
        'services:',
        '  db:',
        '    image: mariadb:11',
        '    restart: unless-stopped',
        '    environment:',
        '      MARIADB_DATABASE: ${MARIADB_DATABASE}',
        '      MARIADB_USER: ${MARIADB_USER}',
        '      MARIADB_PASSWORD: ${MARIADB_PASSWORD}',
        '      MARIADB_ROOT_PASSWORD: ${MARIADB_ROOT_PASSWORD}',
        '    volumes:',
        '      - wp_db:/var/lib/mysql',
        '  wordpress:',
        '    image: wordpress:6',
        '    restart: unless-stopped',
        '    environment:',
        '      WORDPRESS_DB_HOST: db',
        '      WORDPRESS_DB_NAME: ${MARIADB_DATABASE}',
        '      WORDPRESS_DB_USER: ${MARIADB_USER}',
        '      WORDPRESS_DB_PASSWORD: ${MARIADB_PASSWORD}',
        '    volumes:',
        '      - wp_data:/var/www/html',
        '    ports:',
        '      - "127.0.0.1:8083:80"',
        '    depends_on:',
        '      - db',
        'volumes:',
        '  wp_db:',
        '  wp_data:',
      ].join('\n'),
      env: 'MARIADB_DATABASE=wordpress\nMARIADB_USER=wordpress\nMARIADB_PASSWORD=change-me\nMARIADB_ROOT_PASSWORD=change-me\n',
    },
    {
      id: 'n8n',
      name: 'n8n Workflow',
      description: 'Otomasi workflow n8n dengan PostgreSQL.',
      compose: [
        'services:',
        '  n8n:',
        '    image: n8nio/n8n:latest',
        '    restart: unless-stopped',
        '    environment:',
        '      DB_TYPE: postgresdb',
        '      DB_POSTGRESDB_HOST: db',
        '      DB_POSTGRESDB_DATABASE: ${POSTGRES_DB}',
        '      DB_POSTGRESDB_USER: ${POSTGRES_USER}',
        '      DB_POSTGRESDB_PASSWORD: ${POSTGRES_PASSWORD}',
        '    volumes:',
        '      - n8n_data:/home/node/.n8n',
        '    ports:',
        '      - "127.0.0.1:5678:5678"',
        '    depends_on:',
        '      - db',
        '  db:',
        '    image: postgres:16-alpine',
        '    restart: unless-stopped',
        '    environment:',
        '      POSTGRES_DB: ${POSTGRES_DB}',
        '      POSTGRES_USER: ${POSTGRES_USER}',
        '      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}',
        '    volumes:',
        '      - n8n_db:/var/lib/postgresql/data',
        'volumes:',
        '  n8n_data:',
        '  n8n_db:',
      ].join('\n'),
      env: 'POSTGRES_DB=n8n\nPOSTGRES_USER=n8n\nPOSTGRES_PASSWORD=change-me\n',
    },
  ];
}

async function systemPrune(payload = {}) {
  const args = ['system', 'prune', '-f'];
  if (payload.all !== false) args.splice(1, 0, '-a');
  if (payload.volumes) args.push('--volumes');
  const output = await runDocker(args, { timeout: 5 * 60 * 1000 });
  return { output: String(output).trim() };
}

async function installEngine() {
  const current = await status();
  if (current.installed && current.running) {
    throw new DockerError('Docker Engine sudah terpasang dan berjalan', 409, 'DOCKER_ALREADY_INSTALLED');
  }
  const output = await new Promise((resolve, reject) => {
    execFile('bash', ['-lc', 'curl -fsSL https://get.docker.com | sudo -n sh'], {
      timeout: INSTALL_TIMEOUT,
      maxBuffer: 32 * 1024 * 1024,
    }, (error, stdout, stderr) => {
      if (error) return reject(new DockerError(String(stderr || error.message).trim(), 500, 'DOCKER_INSTALL_FAILED'));
      return resolve(`${stdout || ''}${stderr || ''}`);
    });
  });
  return { output: output.slice(-8000), status: await status() };
}

module.exports = {
  DockerError,
  STACKS_DIR,
  status,
  listContainers,
  containerLogs,
  containerInspect,
  containerAction,
  runContainer,
  listImages,
  pullImage,
  removeImage,
  listVolumes,
  createVolume,
  removeVolume,
  pruneVolumes,
  listNetworks,
  createNetwork,
  removeNetwork,
  listStacks,
  getStack,
  saveStack,
  stackAction,
  deleteStack,
  getTemplates,
  systemPrune,
  installEngine,
};
