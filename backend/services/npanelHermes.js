'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { execFile, spawn } = require('child_process');

const HOME = os.homedir();
const HERMES_HOME = process.env.HERMES_HOME || path.join(HOME, '.hermes');
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(HOME, '.npanel');
const STORE_FILE = path.join(DATA_DIR, 'hermes.json');
const CONFIG_FILE = path.join(HERMES_HOME, 'config.yaml');
const ENV_FILE = path.join(HERMES_HOME, '.env');
const SOUL_FILE = path.join(HERMES_HOME, 'SOUL.md');
const SKILLS_DIR = path.join(HERMES_HOME, 'skills');
const MEMORY_DIR = path.join(HERMES_HOME, 'memory');
const GATEWAY_LOG = path.join(HERMES_HOME, 'logs', 'gateway.log');
const BIN_CANDIDATES = [process.env.HERMES_BIN, path.join(HOME, '.local', 'bin', 'hermes'), '/usr/local/bin/hermes'].filter(Boolean);
const ALLOWED_CWD_ROOTS = [PROJECT_ROOT, HOME, '/var/www'];
const MAX_JOBS = 30;
const MAX_FILE = 256 * 1024;

const PROVIDERS = [
  { id: 'nous', name: 'Nous Portal OAuth', envKey: 'HERMES_PORTAL_TOKEN', models: ['nous-hermes-2', 'hermes-3-70b'], baseUrl: 'https://portal.nousresearch.com' },
  { id: 'openrouter', name: 'OpenRouter', envKey: 'OPENROUTER_API_KEY', models: ['anthropic/claude-sonnet-4.6', 'openai/gpt-4.1', 'deepseek/deepseek-chat'], baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'anthropic', name: 'Anthropic', envKey: 'ANTHROPIC_API_KEY', models: ['claude-sonnet-4-6', 'claude-opus-4-6'], baseUrl: 'https://api.anthropic.com' },
  { id: 'openai', name: 'OpenAI', envKey: 'OPENAI_API_KEY', models: ['gpt-4.1', 'o3'], baseUrl: 'https://api.openai.com' },
  { id: 'gemini', name: 'Google Gemini', envKey: 'GOOGLE_API_KEY', models: ['gemini-2.5-pro', 'gemini-2.5-flash'], baseUrl: 'https://generativelanguage.googleapis.com' },
  { id: 'ollama', name: 'Local Ollama / OpenAI-Compatible', envKey: 'OLLAMA_HOST', models: ['qwen2.5-coder:3b', 'gemma3:1b'], baseUrl: 'http://127.0.0.1:11434/v1' }
];

const CHANNELS = [
  { id: 'telegram', name: 'Telegram', icon: 'chat', tokenKeys: ['TELEGRAM_BOT_TOKEN'], handleKeys: ['TELEGRAM_BOT_HANDLE'], allowKeys: ['TELEGRAM_GROUP_ALLOWED_USERS'] },
  { id: 'whatsapp', name: 'WhatsApp', icon: 'chat', tokenKeys: ['WHATSAPP_SESSION'], handleKeys: ['WHATSAPP_NUMBER'], allowKeys: ['WHATSAPP_ALLOWED_USERS'] },
  { id: 'discord', name: 'Discord', icon: 'chat', tokenKeys: ['DISCORD_BOT_TOKEN'], handleKeys: ['DISCORD_HOME_CHANNEL'], allowKeys: ['DISCORD_ALLOWED_USERS'] },
  { id: 'slack', name: 'Slack', icon: 'chat', tokenKeys: ['SLACK_BOT_TOKEN'], handleKeys: ['SLACK_CHANNEL_ID'], allowKeys: ['SLACK_ALLOWED_USERS'] },
  { id: 'webhook', name: 'Email / Webhook', icon: 'api', tokenKeys: ['HERMES_WEBHOOK_URL'], handleKeys: ['HERMES_WEBHOOK_ENDPOINT'], allowKeys: ['HERMES_WEBHOOK_ALLOWED_USERS'] }
];

const TOOL_GROUPS = [
  { id: 'terminal', name: 'Terminal & Execute Code', icon: 'command-line', keys: ['terminal.execute', 'terminal.code_execution'] },
  { id: 'files', name: 'File Operations', icon: 'folder', keys: ['tools.filesystem'] },
  { id: 'web', name: 'Web Search & Browser', icon: 'web', keys: ['tools.web_search', 'tools.browser'] },
  { id: 'media', name: 'Image Gen & TTS', icon: 'image', keys: ['tools.image_gen', 'tools.tts'] }
];

const DEFAULT_MCP = [
  { id: 'github', name: 'GitHub', command: 'npx', args: ['-y', '@modelcontextprotocol/server-github'], envKeys: ['GITHUB_PERSONAL_ACCESS_TOKEN'], enabled: true },
  { id: 'filesystem', name: 'Filesystem', command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem', HOME], envKeys: [], enabled: true },
  { id: 'mariadb', name: 'MariaDB / MySQL', command: 'npx', args: ['-y', '@modelcontextprotocol/server-mysql'], envKeys: [], enabled: false }
];

const jobs = new Map();
let jobSeq = 0;

class HermesError extends Error {
  constructor(message, statusCode = 500, code = 'HERMES_ERROR') {
    super(message);
    this.name = 'HermesError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function nowIso() { return new Date().toISOString(); }
function safeId(id) { return /^[A-Za-z0-9_-]{1,64}$/.test(String(id || '')) ? String(id) : ''; }
function masked(value) {
  const text = String(value || '');
  if (!text) return '';
  return text.slice(0, 3) + '••••' + text.slice(-4);
}
function shellQuote(value) { return "'" + String(value).replace(/'/g, "'\\''") + "'"; }

async function ensureDir(dir, mode) {
  await fsp.mkdir(dir, { recursive: true, mode: mode || 0o700 });
}

async function loadStore() {
  try {
    const data = JSON.parse(await fsp.readFile(STORE_FILE, 'utf8'));
    return {
      mcp: Array.isArray(data.mcp) ? data.mcp : [],
      disabledSkills: Array.isArray(data.disabledSkills) ? data.disabledSkills : [],
      automations: Array.isArray(data.automations) ? data.automations : [],
      updatedAt: data.updatedAt || null
    };
  } catch (error) {
    return { mcp: JSON.parse(JSON.stringify(DEFAULT_MCP)), disabledSkills: [], automations: [], updatedAt: null };
  }
}

async function saveStore(store) {
  await ensureDir(DATA_DIR);
  store.updatedAt = nowIso();
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
  await fsp.rename(tmp, STORE_FILE);
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, {
      timeout: options.timeout || 20000,
      maxBuffer: options.maxBuffer || MAX_FILE,
      env: options.env || process.env,
      cwd: options.cwd
    }, (error, stdout, stderr) => {
      if (error) {
        const detail = String(stderr || stdout || error.message).trim().slice(0, 3000);
        return reject(new HermesError(detail || `${command} exited with error`, options.statusCode || 500, 'COMMAND_FAILED'));
      }
      return resolve(String(stdout || ''));
    });
  });
}

async function resolveBin() {
  for (const candidate of BIN_CANDIDATES) {
    try {
      await fsp.access(candidate, fs.constants.X_OK);
      return candidate;
    } catch (error) {}
  }
  try {
    const found = (await run('which', ['hermes'], { timeout: 5000 })).trim().split('\n')[0];
    return found || '';
  } catch (error) {
    return '';
  }
}

function createJob(kind, label) {
  jobSeq += 1;
  const job = { id: `hermesjob-${Date.now()}-${jobSeq}`, kind, label, status: 'running', percent: 0, log: [], result: null, error: null, startedAt: nowIso(), finishedAt: null };
  jobs.set(job.id, job);
  if (jobs.size > MAX_JOBS) Array.from(jobs.keys()).slice(0, jobs.size - MAX_JOBS).forEach((id) => jobs.delete(id));
  return job;
}

function jobLog(job, message, percent) {
  job.log.push({ at: nowIso(), message: String(message).slice(0, 4000) });
  if (job.log.length > 800) job.log.splice(0, job.log.length - 800);
  if (typeof percent === 'number') job.percent = Math.max(0, Math.min(100, Math.round(percent)));
}

function getJob(id) { return jobs.get(String(id)) || null; }

function spawnJob(job, command, args, options = {}) {
  return new Promise((resolve) => {
    const proc = spawn(command, args, { env: options.env || process.env, cwd: options.cwd || HERMES_HOME });
    proc.stdout.on('data', (data) => jobLog(job, data.toString()));
    proc.stderr.on('data', (data) => jobLog(job, data.toString()));
    proc.on('error', (error) => {
      jobLog(job, 'Error: ' + error.message, 100);
      job.status = 'failed';
      job.error = error.message;
      job.finishedAt = nowIso();
      resolve();
    });
    proc.on('close', (code) => {
      if (job.status === 'failed') return resolve();
      if (code === 0) { job.status = 'completed'; jobLog(job, 'Selesai.', 100); }
      else { job.status = 'failed'; job.error = `${command} exited ${code}`; jobLog(job, job.error, 100); }
      job.finishedAt = nowIso();
      resolve();
    });
  });
}

/* ---------- config files ---------- */
async function readText(file) {
  try {
    const content = await fsp.readFile(file, 'utf8');
    return content.length > MAX_FILE ? content.slice(0, MAX_FILE) : content;
  } catch (error) {
    return '';
  }
}

function parseEnv(raw) {
  const values = {};
  String(raw || '').split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const index = trimmed.indexOf('=');
    if (index <= 0) return;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    values[key] = value;
  });
  return values;
}

function parseYaml(raw) {
  const values = {};
  const stack = [];
  String(raw || '').split(/\r?\n/).forEach((line) => {
    if (!line.trim() || line.trim().startsWith('#')) return;
    const match = line.match(/^(\s*)([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
    if (!match) return;
    const indent = match[1].length;
    const key = match[2];
    let value = match[3].trim();
    while (stack.length && indent <= stack[stack.length - 1][0]) stack.pop();
    const fullKey = stack.map((entry) => entry[1]).concat(key).join('.');
    if (!value || value === '|' || value === '>') {
      stack.push([indent, key]);
      if (!value) values[fullKey] = '';
    } else {
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      values[fullKey] = value;
    }
  });
  return values;
}

function setYamlValue(raw, dottedKey, value) {
  const parts = String(dottedKey).split('.');
  const leaf = parts.pop();
  const lines = String(raw || '').split('\n');
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const findLine = (key, indent) => lines.findIndex((line) => {
    const match = line.match(/^(\s*)([A-Za-z0-9_.-]+)\s*:/);
    return Boolean(match && match[2] === key && match[1].length === indent);
  });

  // Make sure every parent section exists before writing the leaf value.
  let insertAt = findLine(leaf, parts.length * 2);
  if (insertAt < 0) insertAt = lines.length;
  for (let i = 0; i < parts.length; i++) {
    if (findLine(parts[i], i * 2) < 0) {
      lines.splice(insertAt, 0, `${'  '.repeat(i)}${parts[i]}:`);
      insertAt += 1;
    }
  }

  const leafIndex = findLine(leaf, parts.length * 2);
  const serialized = `${'  '.repeat(parts.length)}${leaf}: ${JSON.stringify(String(value))}`;
  if (leafIndex >= 0) lines[leafIndex] = serialized;
  else lines.push(serialized);
  return lines.join('\n').replace(/\n+$/, '') + '\n';
}

async function writeFileAtomic(file, content, mode) {
  await ensureDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, content, { mode: mode || 0o600 });
  await fsp.rename(tmp, file);
}

async function writeEnv(patch) {
  const entries = Object.entries(patch || {}).filter(([key, value]) => /^[A-Z][A-Z0-9_]*$/.test(key) && value !== undefined && value !== null && value !== '');
  if (!entries.length) return;
  const raw = await readText(ENV_FILE);
  const lines = raw.split('\n');
  entries.forEach(([key, value]) => {
    const index = lines.findIndex((line) => /^\s*[A-Z][A-Z0-9_]*\s*=/ .test(line) && line.trim().split('=')[0].trim() === key);
    const serialized = `${key}=${String(value).replace(/\r?\n/g, ' ')}`;
    if (index >= 0) lines[index] = serialized;
    else lines.push(serialized);
  });
  await writeFileAtomic(ENV_FILE, lines.join('\n').replace(/\n+$/, '') + '\n', 0o600);
}

async function configSet(key, value) {
  const bin = await resolveBin();
  if (bin) {
    try {
      await run(bin, ['config', 'set', key, String(value)], { timeout: 12000 });
      return true;
    } catch (error) {
      // Hermes versions without `config set` fall back to a direct YAML write.
    }
  }
  const raw = await readText(CONFIG_FILE);
  await writeFileAtomic(CONFIG_FILE, setYamlValue(raw, key, value), 0o600);
  return false;
}

async function configGet() {
  const rawYaml = await readText(CONFIG_FILE);
  const envRaw = await readText(ENV_FILE);
  const values = parseYaml(rawYaml);
  const env = parseEnv(envRaw);
  const displayValues = Object.assign({}, values);
  const maskValue = (key) => {
    if (displayValues[key]) displayValues[key] = masked(displayValues[key]);
  };
  ['api_key', 'token', 'secret', 'password'].forEach((part) => {
    Object.keys(displayValues).filter((key) => key.toLowerCase().indexOf(part) !== -1).forEach(maskValue);
  });
  const envDisplay = envRaw.split('\n').map((line) => {
    const match = line.match(/^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (!match || !match[2]) return line;
    return `${match[1]}=${masked(match[2])}`;
  }).join('\n');
  return {
    home: HERMES_HOME,
    yamlPath: CONFIG_FILE,
    envPath: ENV_FILE,
    configExists: Boolean(rawYaml),
    envExists: Boolean(envRaw),
    rawYaml,
    rawEnv: envDisplay,
    values: displayValues,
    model: { provider: values['model.provider'] || values.provider || '', name: values['model.name'] || values.model || '' },
    providers: PROVIDERS.map((provider) => Object.assign({}, provider, { hasKey: Boolean(env[provider.envKey]), keyMasked: masked(env[provider.envKey]) }))
  };
}

async function configSave(input = {}) {
  const settings = [];
  const put = (key, value) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') settings.push([key, String(value).trim()]);
  };
  put('model.provider', input.provider);
  put('model.name', input.model);
  put('model.context_window', input.contextWindow);
  put('terminal.backend', input.backend);
  put('terminal.home_mode', input.homeMode);
  put('updates.pre_update_backup', input.backupPolicy);
  put('updates.backup_keep', input.backupKeep);

  const envPatch = {};
  const provider = PROVIDERS.filter((item) => item.id === input.provider)[0];
  if (input.apiKey && provider) envPatch[provider.envKey] = input.apiKey;
  if (input.env && typeof input.env === 'object') {
    Object.keys(input.env).forEach((key) => {
      if (/^[A-Z][A-Z0-9_]*$/.test(key) && input.env[key] && !String(input.env[key]).includes('••••')) envPatch[key] = input.env[key];
    });
  }
  await writeEnv(envPatch);
  let usedFallback = false;
  for (const [key, value] of settings) {
    if (await configSet(key, value)) usedFallback = true;
  }
  return { saved: settings.length, envKeys: Object.keys(envPatch), directYamlFallback: usedFallback, config: await configGet() };
}

async function configCheck() {
  const bin = await resolveBin();
  if (bin) {
    const output = await run(bin, ['config', 'check'], { timeout: 30000 });
    const lower = output.toLowerCase();
    return { ok: !/invalid|error|failed/.test(lower), output: output.slice(0, 12000), source: 'hermes config check' };
  }
  const raw = await readText(CONFIG_FILE);
  const values = parseYaml(raw);
  return { ok: Boolean(raw), output: raw ? `Config lokal terbaca (${Object.keys(values).length} keys). Install Hermes CLI untuk validasi penuh.` : 'config.yaml belum ada.', source: 'local parser' };
}

async function configRawSave(input = {}) {
  if (typeof input.yaml === 'string') {
    if (input.yaml.length > MAX_FILE) throw new HermesError('YAML terlalu besar (maks 256 KB)', 400, 'FILE_TOO_LARGE');
    await writeFileAtomic(CONFIG_FILE, input.yaml, 0o600);
  }
  if (typeof input.env === 'string') {
    if (input.env.length > MAX_FILE) throw new HermesError('.env terlalu besar (maks 256 KB)', 400, 'FILE_TOO_LARGE');
    const filtered = input.env.split('\n').filter((line) => !/=\s*[^\s]*••••/.test(line)).join('\n');
    await writeFileAtomic(ENV_FILE, filtered, 0o600);
  }
  return configGet();
}

/* ---------- runtime / doctor ---------- */
async function resolveCwd(input) {
  const candidate = path.resolve(String(input || HOME));
  if (!ALLOWED_CWD_ROOTS.some((root) => candidate === root || candidate.startsWith(root + path.sep))) {
    throw new HermesError('Working directory di luar root yang diizinkan', 400, 'CWD_NOT_ALLOWED');
  }
  return candidate;
}

async function status() {
  const bin = await resolveBin();
  let version = '';
  if (bin) {
    try { version = (await run(bin, ['--version'], { timeout: 10000 })).trim().split('\n')[0].slice(0, 120); }
    catch (error) { version = 'installed'; }
  }
  const config = await configGet();
  const gw = await gatewayStatus();
  const store = await loadStore();
  const skills = await skillsList();
  return {
    installed: Boolean(bin),
    version,
    binPath: bin || path.join(HOME, '.local', 'bin', 'hermes'),
    home: HERMES_HOME,
    configExists: config.configExists,
    envExists: config.envExists,
    model: config.model,
    gateway: gw,
    skillsCount: skills.length,
    mcpCount: store.mcp.filter((item) => item.enabled).length,
    updatedAt: nowIso()
  };
}

async function install(input = {}) {
  const job = createJob('install', 'Install Hermes Agent');
  const runner = async () => {
    await ensureDir(HERMES_HOME);
    jobLog(job, 'Menjalankan installer resmi Nous Research...', 5);
    const command = 'curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash';
    await spawnJob(job, 'bash', ['-lc', command]);
    if (job.status === 'completed') jobLog(job, 'Installer selesai.', input.chromium ? 80 : 95);
    if (job.status === 'completed' && input.chromium) {
      jobLog(job, 'Memasang Chromium & CUA browser driver...', 85);
      await spawnJob(job, 'bash', ['-lc', 'npx -y playwright install chromium'], { cwd: HERMES_HOME });
      if (job.status === 'completed') jobLog(job, 'Chromium & CUA driver selesai.', 95);
    }
    if (job.status === 'completed') job.result = await status();
  };
  runner().catch((error) => { job.status = 'failed'; job.error = error.message; job.finishedAt = nowIso(); });
  return job;
}

async function update() {
  const bin = await resolveBin();
  if (!bin) throw new HermesError('Hermes CLI belum terpasang', 400, 'NOT_INSTALLED');
  const job = createJob('update', 'Update Hermes Agent');
  const runner = async () => {
    await spawnJob(job, bin, ['update'], { cwd: HERMES_HOME });
    if (job.status === 'completed') job.result = await status();
  };
  runner().catch((error) => { job.status = 'failed'; job.error = error.message; job.finishedAt = nowIso(); });
  return job;
}

async function doctor() {
  const bin = await resolveBin();
  if (!bin) throw new HermesError('Hermes CLI belum terpasang', 400, 'NOT_INSTALLED');
  const job = createJob('doctor', 'hermes doctor');
  const runner = async () => {
    jobLog(job, `$ ${bin} doctor`, 5);
    await spawnJob(job, bin, ['doctor'], { cwd: HERMES_HOME });
    if (job.status === 'completed') {
      const lines = job.log.map((entry) => entry.message).join('\n').split('\n');
      const checks = lines.filter((line) => /\[(ok|pass|fail|warn)\]|✓|✗|passed|failed/i.test(line)).slice(0, 60).map((line) => ({
        ok: !/\[(fail|warn)\]|✗|failed/i.test(line),
        label: line.replace(/^[\[✓✗\s]+|[\]\s]+$/g, '').trim().slice(0, 180)
      }));
      job.result = { checks, output: lines.join('\n').slice(0, 12000) };
    }
  };
  runner().catch((error) => { job.status = 'failed'; job.error = error.message; job.finishedAt = nowIso(); });
  return job;
}

/* ---------- gateway ---------- */
async function gatewayStatus() {
  let service = 'unknown';
  try { service = (await run('systemctl', ['--user', 'is-active', 'hermes-gateway.service'], { timeout: 5000 })).trim(); }
  catch (error) { service = 'inactive'; }
  let processRunning = false;
  try { processRunning = Boolean((await run('pgrep', ['-u', String(process.getuid()), '-f', 'hermes gateway'], { timeout: 5000 })).trim()); }
  catch (error) { processRunning = false; }
  let linger = false;
  try { linger = /yes/i.test(await run('loginctl', ['show-user', os.userInfo().username, '-p', 'Linger'], { timeout: 5000 })); }
  catch (error) { linger = false; }
  const env = parseEnv(await readText(ENV_FILE));
  const channels = CHANNELS.map((channel) => ({ id: channel.id, active: channel.tokenKeys.some((key) => Boolean(env[key])) }));
  return { running: service === 'active' || processRunning, service, processRunning, linger, channels };
}

async function gatewayAction(action) {
  const bin = await resolveBin();
  if (!bin) throw new HermesError('Hermes CLI belum terpasang', 400, 'NOT_INSTALLED');
  if (!['start', 'restart', 'stop'].includes(action)) throw new HermesError('Aksi gateway tidak dikenal', 400, 'BAD_ACTION');
  await ensureDir(path.dirname(GATEWAY_LOG), 0o700);
  if (action === 'stop' || action === 'restart') {
    try { await run('pkill', ['-u', String(process.getuid()), '-f', `${bin} gateway`], { timeout: 8000 }); }
    catch (error) {}
  }
  if (action === 'stop') return { action, running: false };
  try { await run('loginctl', ['enable-linger', os.userInfo().username], { timeout: 8000 }); }
  catch (error) {}
  const command = `nohup ${shellQuote(bin)} gateway >> ${shellQuote(GATEWAY_LOG)} 2>&1 &`;
  await run('bash', ['-lc', command], { timeout: 10000 });
  return { action, running: true, logPath: GATEWAY_LOG };
}

async function gatewayLogs() {
  const raw = await readText(GATEWAY_LOG);
  const lines = raw.split('\n');
  return { logPath: GATEWAY_LOG, logs: lines.slice(-300).join('\n') };
}

async function channels() {
  const env = parseEnv(await readText(ENV_FILE));
  const gw = await gatewayStatus();
  return CHANNELS.map((channel) => {
    const handle = channel.handleKeys.map((key) => env[key]).filter(Boolean).join(' · ');
    const allowed = channel.allowKeys.map((key) => env[key]).filter(Boolean).join(' · ');
    const configured = channel.tokenKeys.some((key) => Boolean(env[key]));
    return {
      id: channel.id,
      name: channel.name,
      icon: channel.icon,
      handle: handle || '-',
      allowed: allowed || '-',
      configured,
      running: configured && gw.channels.filter((item) => item.id === channel.id).some((item) => item.active),
      keys: channel.tokenKeys.concat(channel.handleKeys, channel.allowKeys).map((key) => ({ key, hasValue: Boolean(env[key]), masked: masked(env[key]) }))
    };
  });
}

async function channelSave(id, input = {}) {
  const channel = CHANNELS.filter((item) => item.id === safeId(id))[0];
  if (!channel) throw new HermesError('Platform tidak dikenal', 404, 'CHANNEL_NOT_FOUND');
  const allowed = channel.tokenKeys.concat(channel.handleKeys, channel.allowKeys);
  const patch = {};
  Object.keys(input || {}).forEach((key) => {
    if (allowed.includes(key) && input[key] && !String(input[key]).includes('••••')) patch[key] = input[key];
  });
  await writeEnv(patch);
  return channels();
}

/* ---------- SOUL.md ---------- */
async function soulGet() {
  return { path: SOUL_FILE, content: await readText(SOUL_FILE) };
}

async function soulSave(input = {}) {
  const content = String(input.content || '');
  if (content.length > MAX_FILE) throw new HermesError('SOUL.md terlalu besar (maks 256 KB)', 400, 'FILE_TOO_LARGE');
  await writeFileAtomic(SOUL_FILE, content, 0o600);
  return soulGet();
}

/* ---------- skills & memory ---------- */
function skillTextInfo(content) {
  const front = {};
  let inFront = false;
  String(content || '').split('\n').slice(0, 40).forEach((line) => {
    if (/^---\s*$/.test(line.trim())) { inFront = !inFront; return; }
    if (!inFront) return;
    const match = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (match) front[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
  });
  return front;
}

async function skillsList() {
  await ensureDir(SKILLS_DIR);
  const store = await loadStore();
  const entries = await fsp.readdir(SKILLS_DIR, { withFileTypes: true });
  const skills = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const id = safeId(entry.name);
    if (!id) continue;
    const skillFile = path.join(SKILLS_DIR, id, 'SKILL.md');
    let content = '';
    try { content = await fsp.readFile(skillFile, 'utf8'); } catch (error) { continue; }
    const meta = skillTextInfo(content);
    const stat = await fsp.stat(path.join(SKILLS_DIR, id));
    const origin = meta.origin || (/^(auto|learned|self)-/i.test(id) ? 'Auto-Learned' : /^(hub|community)-/i.test(id) ? 'Skills Hub' : 'Built-in');
    skills.push({
      id,
      name: meta.name || id.replace(/[-_]/g, ' '),
      origin,
      tools: String(meta.tools || '').split(/[,\s]+/).filter(Boolean).slice(0, 12),
      description: String(meta.description || '').slice(0, 240),
      enabled: !store.disabledSkills.includes(id),
      lastUsed: stat.mtime.toISOString(),
      content: content.slice(0, 4000)
    });
  }
  return skills.sort((a, b) => b.lastUsed.localeCompare(a.lastUsed));
}

async function skillInspect(id) {
  const safe = safeId(id);
  if (!safe) throw new HermesError('Skill ID tidak valid', 400, 'BAD_ID');
  const content = await readText(path.join(SKILLS_DIR, safe, 'SKILL.md'));
  if (!content) throw new HermesError('SKILL.md tidak ditemukan', 404, 'SKILL_NOT_FOUND');
  return { id: safe, content };
}

async function skillToggle(id, enabled) {
  const safe = safeId(id);
  if (!safe) throw new HermesError('Skill ID tidak valid', 400, 'BAD_ID');
  const store = await loadStore();
  store.disabledSkills = enabled ? store.disabledSkills.filter((item) => item !== safe) : Array.from(new Set(store.disabledSkills.concat(safe)));
  await saveStore(store);
  return { id: safe, enabled: Boolean(enabled) };
}

async function skillDelete(id) {
  const safe = safeId(id);
  if (!safe) throw new HermesError('Skill ID tidak valid', 400, 'BAD_ID');
  const dir = path.join(SKILLS_DIR, safe);
  await ensureDir(SKILLS_DIR);
  await fsp.rm(dir, { recursive: true, force: true });
  const store = await loadStore();
  store.disabledSkills = store.disabledSkills.filter((item) => item !== safe);
  await saveStore(store);
  return { deleted: safe };
}

async function skillCreate(input = {}) {
  const name = String(input.name || '').trim();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || `skill-${Date.now().toString(36)}`;
  const content = String(input.content || '').trim() || `---\nname: ${slug}\ndescription: Skill baru\norigin: Auto-Learned\ntools: terminal, filesystem\n---\n\n# ${name || slug}\n`;
  const dir = path.join(SKILLS_DIR, slug);
  await ensureDir(dir);
  await writeFileAtomic(path.join(dir, 'SKILL.md'), content, 0o600);
  return { id: slug, content };
}

async function memory() {
  const files = [
    path.join(HERMES_HOME, 'MEMORY.md'),
    path.join(PROJECT_ROOT, 'CONTEXT.md'),
    path.join(PROJECT_ROOT, '.hermes.md')
  ];
  try {
    const entries = await fsp.readdir(MEMORY_DIR, { withFileTypes: true });
    entries.filter((entry) => entry.isFile() && /\.md$/i.test(entry.name)).slice(0, 40).forEach((entry) => files.push(path.join(MEMORY_DIR, entry.name)));
  } catch (error) {}
  const items = [];
  for (const file of files) {
    const content = await readText(file);
    if (!content && !file.endsWith('CONTEXT.md') && !file.endsWith('.hermes.md') && !file.endsWith('MEMORY.md')) continue;
    items.push({ path: file, content: content.slice(0, 12000), exists: Boolean(content), kind: file.startsWith(PROJECT_ROOT) ? 'Project Context' : 'Persistent Memory' });
  }
  return items;
}

/* ---------- tools, MCP, cron ---------- */
async function tools() {
  const config = parseYaml(await readText(CONFIG_FILE));
  return TOOL_GROUPS.map((group) => {
    const enabledValue = group.keys.map((key) => config[key]).find((value) => value !== undefined);
    const enabled = enabledValue === undefined ? true : !/^(false|off|no|0)$/i.test(String(enabledValue));
    const approvalKey = `${group.id}.approval`;
    return { id: group.id, name: group.name, icon: group.icon, enabled, approval: config[approvalKey] || 'auto', keys: group.keys };
  });
}

async function toolUpdate(id, input = {}) {
  const group = TOOL_GROUPS.filter((item) => item.id === safeId(id))[0];
  if (!group) throw new HermesError('Tool group tidak dikenal', 404, 'TOOL_NOT_FOUND');
  const enabled = input.enabled === undefined ? true : Boolean(input.enabled);
  for (const key of group.keys) await configSet(key, enabled ? 'true' : 'false');
  if (input.approval && ['auto', 'confirm'].includes(input.approval)) await configSet(`${group.id}.approval`, input.approval);
  return tools();
}

async function mcpList() {
  const store = await loadStore();
  const config = parseYaml(await readText(CONFIG_FILE));
  const fromYaml = Object.keys(config).filter((key) => /^mcp_servers\.[^.]+\.command$/.test(key)).map((key) => key.split('.')[1]);
  const all = store.mcp.slice();
  fromYaml.forEach((name) => {
    if (!all.some((item) => item.id === name)) all.push({ id: name, name, command: config[`mcp_servers.${name}.command`] || '', args: [], envKeys: [], enabled: true, source: 'config.yaml' });
  });
  return all.map((item) => Object.assign({}, item, { args: Array.isArray(item.args) ? item.args : [] }));
}

async function mcpAdd(input = {}) {
  const id = safeId(input.id);
  const command = String(input.command || '').trim();
  if (!id || !command) throw new HermesError('ID dan command wajib diisi', 400, 'MCP_INVALID');
  const store = await loadStore();
  const item = {
    id,
    name: String(input.name || id).slice(0, 80),
    command,
    args: String(input.args || '').split(/\s+/).filter(Boolean).slice(0, 30),
    envKeys: String(input.envKeys || '').split(/[,\s]+/).filter((key) => /^[A-Z][A-Z0-9_]*$/.test(key)).slice(0, 20),
    enabled: input.enabled === undefined ? true : Boolean(input.enabled)
  };
  store.mcp = store.mcp.filter((server) => server.id !== id).concat(item);
  await saveStore(store);
  return mcpList();
}

async function mcpToggle(id, enabled) {
  const safe = safeId(id);
  const store = await loadStore();
  store.mcp = store.mcp.map((item) => item.id === safe ? Object.assign({}, item, { enabled: Boolean(enabled) }) : item);
  await saveStore(store);
  return mcpList();
}

async function mcpDelete(id) {
  const safe = safeId(id);
  const store = await loadStore();
  store.mcp = store.mcp.filter((item) => item.id !== safe);
  await saveStore(store);
  return mcpList();
}

async function cronList() {
  const store = await loadStore();
  return store.automations;
}

async function cronAdd(input = {}) {
  const name = String(input.name || '').trim();
  const schedule = String(input.schedule || '').trim();
  if (!name || !schedule) throw new HermesError('Nama dan jadwal wajib diisi', 400, 'CRON_INVALID');
  const store = await loadStore();
  const item = {
    id: `auto-${Date.now().toString(36)}`,
    name: name.slice(0, 80),
    schedule: schedule.slice(0, 80),
    channel: String(input.channel || 'telegram').slice(0, 40),
    prompt: String(input.prompt || '').slice(0, 4000),
    enabled: true,
    createdAt: nowIso()
  };
  store.automations.push(item);
  await saveStore(store);
  return cronList();
}

async function cronToggle(id, enabled) {
  const safe = safeId(id);
  const store = await loadStore();
  store.automations = store.automations.map((item) => item.id === safe ? Object.assign({}, item, { enabled: Boolean(enabled) }) : item);
  await saveStore(store);
  return cronList();
}

async function cronDelete(id) {
  const safe = safeId(id);
  const store = await loadStore();
  store.automations = store.automations.filter((item) => item.id !== safe);
  await saveStore(store);
  return cronList();
}

/* ---------- sessions & live CLI ---------- */
async function sessions() {
  const bin = await resolveBin();
  if (!bin) return [];
  let output = '';
  try { output = await run(bin, ['sessions', 'list'], { timeout: 20000 }); } catch (error) { output = String(error.message || ''); }
  const rows = output.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const parts = line.split(/\s{2,}|\s*\|\s*/).map((part) => part.trim()).filter(Boolean);
    return { id: parts[0] || '', title: parts[1] || parts[0] || '', model: parts[2] || '-', time: parts[3] || '-', messages: parts[4] || '-' };
  }).filter((row) => row.id && !/^(id|session|no)\b/i.test(row.id));
  return rows.slice(0, 100);
}

async function launch(input = {}) {
  const bin = await resolveBin();
  if (!bin) throw new HermesError('Hermes CLI belum terpasang', 400, 'NOT_INSTALLED');
  const cwd = await resolveCwd(input.cwd || HOME);
  const sessionId = safeId(input.sessionId);
  const args = sessionId ? ['--session', sessionId] : ['--continue'];
  const env = parseEnv(await readText(ENV_FILE));
  const safeEnv = {};
  Object.keys(env).filter((key) => /^[A-Z][A-Z0-9_]*$/.test(key)).forEach((key) => { safeEnv[key] = env[key]; });
  return { shell: bin, args, cwd, env: safeEnv, label: sessionId ? `Hermes · ${sessionId}` : 'Hermes · Continue' };
}

module.exports = {
  HermesError,
  HERMES_HOME,
  PROVIDERS,
  CHANNELS,
  TOOL_GROUPS,
  status,
  install,
  update,
  doctor,
  getJob,
  configGet,
  configSave,
  configCheck,
  configRawSave,
  gatewayStatus,
  gatewayAction,
  gatewayLogs,
  channels,
  channelSave,
  soulGet,
  soulSave,
  skillsList,
  skillInspect,
  skillToggle,
  skillDelete,
  skillCreate,
  memory,
  tools,
  toolUpdate,
  mcpList,
  mcpAdd,
  mcpToggle,
  mcpDelete,
  cronList,
  cronAdd,
  cronToggle,
  cronDelete,
  sessions,
  launch
};
