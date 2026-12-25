'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const http = require('http');
const https = require('https');
const { execFile, spawn } = require('child_process');

const DATA_DIR = process.env.NPANEL_AGENT_DIR || path.join(os.homedir(), '.npanel');
const STORE_FILE = path.join(DATA_DIR, 'agents.json');
const SECRET_FILE = path.join(DATA_DIR, '.secret');
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const ALLOWED_CWD_ROOTS = [PROJECT_ROOT, '/var/www', os.homedir()];
const MAX_JOBS = 40;

class AgentError extends Error {
  constructor(message, statusCode = 500, code = 'AGENT_ERROR') {
    super(message);
    this.name = 'AgentError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const PROVIDERS = [
  { id: 'anthropic', name: 'Anthropic (Claude)', envKey: 'ANTHROPIC_API_KEY', placeholder: 'sk-ant-...', models: ['claude-sonnet-4-6', 'claude-opus-4-6'], baseUrl: 'https://api.anthropic.com', testPath: '/v1/models', auth: 'anthropic' },
  { id: 'gemini', name: 'Google Gemini', envKey: 'GEMINI_API_KEY', placeholder: 'AIza...', models: ['gemini-2.5-pro', 'gemini-2.5-flash'], baseUrl: 'https://generativelanguage.googleapis.com', testPath: '/v1beta/models', auth: 'gemini' },
  { id: 'openai', name: 'OpenAI', envKey: 'OPENAI_API_KEY', placeholder: 'sk-...', models: ['gpt-4.1', 'o3', 'codex-mini'], baseUrl: 'https://api.openai.com', testPath: '/v1/models', auth: 'bearer' },
  { id: 'openrouter', name: 'OpenRouter', envKey: 'OPENROUTER_API_KEY', placeholder: 'sk-or-...', models: ['anthropic/claude-sonnet-4.6', 'deepseek/deepseek-chat'], baseUrl: 'https://openrouter.ai/api/v1', testPath: '/models', auth: 'bearer' },
  { id: 'deepseek', name: 'DeepSeek', envKey: 'DEEPSEEK_API_KEY', placeholder: 'sk-...', models: ['deepseek-chat', 'deepseek-reasoner'], baseUrl: 'https://api.deepseek.com', testPath: '/models', auth: 'bearer' },
  { id: 'groq', name: 'Groq', envKey: 'GROQ_API_KEY', placeholder: 'gsk_...', models: ['llama-3.3-70b-versatile'], baseUrl: 'https://api.groq.com/openai/v1', testPath: '/models', auth: 'bearer' },
  { id: 'ollama', name: 'Ollama / Local Endpoint', envKey: 'OLLAMA_HOST', placeholder: 'no key needed', models: ['qwen2.5-coder:3b', 'gemma3:1b'], baseUrl: 'http://127.0.0.1:11434/v1', testPath: '/models', auth: 'none' },
];

const AGENTS = [
  { id: 'opencode', name: 'OpenCode', description: 'Terminal-based AI coding agent with interactive TUI and multi-provider support.', runtime: 'Node.js', bin: 'opencode', install: { type: 'npm', pkg: 'opencode-ai' }, launch: [], run: ['run', '{prompt}'], providers: ['anthropic', 'openai', 'gemini', 'openrouter', 'ollama'] },
  { id: 'claude', name: 'Claude Code', description: 'Official Anthropic coding agent for codebase navigation and command execution.', runtime: 'Node.js', bin: 'claude', install: { type: 'npm', pkg: '@anthropic-ai/claude-code' }, launch: [], run: ['-p', '{prompt}'], providers: ['anthropic'] },
  { id: 'openclaw', name: 'OpenClaw', description: 'Autonomous AI assistant and workflow agent for server automation.', runtime: 'Node.js', bin: 'openclaw', install: { type: 'npm', pkg: 'openclaw' }, launch: [], run: ['run', '{prompt}'], providers: ['anthropic', 'openai', 'gemini', 'openrouter', 'ollama'] },
  { id: 'gemini', name: 'Gemini CLI', description: 'Google Gemini CLI agent with long context and tool access.', runtime: 'Node.js', bin: 'gemini', install: { type: 'npm', pkg: '@google/gemini-cli' }, launch: [], run: ['-p', '{prompt}'], providers: ['gemini'] },
  { id: 'codex', name: 'OpenAI Codex CLI', description: 'Lightweight terminal coding agent backed by OpenAI models.', runtime: 'Node.js', bin: 'codex', install: { type: 'npm', pkg: '@openai/codex' }, launch: [], run: ['exec', '{prompt}'], providers: ['openai'] },
  { id: 'aider', name: 'Aider', description: 'AI pair programming in the terminal, integrated with Git.', runtime: 'Python', bin: 'aider', install: { type: 'pipx', pkg: 'aider-chat' }, launch: [], run: ['--message', '{prompt}', '--yes'], providers: ['anthropic', 'openai', 'gemini', 'deepseek', 'ollama'] },
  { id: 'goose', name: 'Goose (Block)', description: 'Open-source extensible AI agent with MCP support.', runtime: 'Binary', bin: 'goose', install: { type: 'binary', cmd: 'curl -fsSL https://github.com/block/goose/releases/download/stable/download_cli.sh | bash' }, launch: [], run: ['run', '-t', '{prompt}'], providers: ['anthropic', 'openai', 'gemini', 'ollama', 'openrouter'] },
  { id: 'cline', name: 'Cline / Roo CLI', description: 'Autonomous file and terminal coding agent with MCP servers.', runtime: 'Node.js', bin: 'cline', install: { type: 'npm', pkg: 'cline' }, launch: [], run: ['-p', '{prompt}'], providers: ['openrouter', 'anthropic', 'openai', 'deepseek', 'ollama'] },
  { id: 'ollama', name: 'Ollama (Local LLM)', description: 'Local runtime for open-source models with no API cost.', runtime: 'Binary', bin: 'ollama', install: { type: 'binary', cmd: 'curl -fsSL https://ollama.com/install.sh | sh' }, launch: ['serve'], run: ['run', '{model}', '{prompt}'], providers: ['ollama'] },
];

const MCP_SERVERS = [
  { id: 'pranala', name: 'Pranala MCP', description: 'Cari chat, file proyek, dan GitHub dengan hasil ringkas agar hemat token.', command: process.execPath, args: [path.join(__dirname, 'pranalaMcpServer.js')] },
  { id: 'filesystem', name: 'Filesystem MCP', description: 'Read/write files inside an allowed directory.', command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem', PROJECT_ROOT] },
  { id: 'github', name: 'GitHub MCP', description: 'Repositories, issues, and pull requests.', command: 'npx', args: ['-y', '@modelcontextprotocol/server-github'], env: ['GITHUB_PERSONAL_ACCESS_TOKEN'] },
  { id: 'database', name: 'MariaDB / PostgreSQL MCP', description: 'Query the application database.', command: 'npx', args: ['-y', '@modelcontextprotocol/server-mysql'] },
  { id: 'fetch', name: 'Fetch / Browser MCP', description: 'Fetch URLs and browse the web.', command: 'npx', args: ['-y', '@modelcontextprotocol/server-fetch'] },
];

const jobs = new Map();
let jobSeq = 0;

function nowIso() { return new Date().toISOString(); }

async function ensureStore() {
  await fsp.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
}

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
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${enc.toString('base64')}`;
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

async function loadStore() {
  try {
    const data = JSON.parse(await fsp.readFile(STORE_FILE, 'utf8'));
    return {
      providers: data.providers && typeof data.providers === 'object' ? data.providers : {},
      agentConfigs: data.agentConfigs && typeof data.agentConfigs === 'object' ? data.agentConfigs : {},
      mcp: data.mcp && typeof data.mcp === 'object' ? data.mcp : {},
      updatedAt: data.updatedAt || null,
    };
  } catch (error) {
    return { providers: {}, agentConfigs: {}, mcp: {}, updatedAt: null };
  }
}

async function saveStore(store) {
  await ensureStore();
  store.updatedAt = nowIso();
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
  await fsp.rename(tmp, STORE_FILE);
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, {
      timeout: options.timeout || 60000,
      maxBuffer: options.maxBuffer || 8 * 1024 * 1024,
      env: options.env || process.env,
      cwd: options.cwd,
    }, (error, stdout, stderr) => {
      if (error) return reject(new AgentError(String(stderr || stdout || error.message).trim().slice(0, 2000), options.statusCode || 500, 'COMMAND_FAILED'));
      return resolve(String(stdout || ''));
    });
  });
}

async function which(bin) {
  try {
    return (await run('which', [bin], { timeout: 8000 })).trim();
  } catch (error) {
    return '';
  }
}

function getAgent(id) {
  const agent = AGENTS.find((item) => item.id === id);
  if (!agent) throw new AgentError('Agent tidak dikenal', 404, 'AGENT_NOT_FOUND');
  return agent;
}

function getProvider(id) {
  const provider = PROVIDERS.find((item) => item.id === id);
  if (!provider) throw new AgentError('Provider tidak dikenal', 404, 'PROVIDER_NOT_FOUND');
  return provider;
}

function resolveCwd(input) {
  const raw = String(input || '').trim() || PROJECT_ROOT;
  const resolved = path.resolve(raw);
  const allowed = ALLOWED_CWD_ROOTS.some((root) => resolved === root || resolved.startsWith(root + path.sep));
  if (!allowed) throw new AgentError('Working directory di luar allowed roots', 400, 'CWD_NOT_ALLOWED');
  let stat;
  try { stat = fs.statSync(resolved); } catch (error) { throw new AgentError('Working directory tidak ditemukan', 400, 'CWD_NOT_FOUND'); }
  if (!stat.isDirectory()) throw new AgentError('Working directory bukan folder', 400, 'CWD_NOT_DIRECTORY');
  return resolved;
}

/* ---------- jobs ---------- */
function createJob(kind, label) {
  jobSeq += 1;
  const job = { id: `agentjob-${Date.now()}-${jobSeq}`, kind, label, status: 'running', percent: 0, log: [], result: null, error: null, startedAt: nowIso(), finishedAt: null };
  jobs.set(job.id, job);
  if (jobs.size > MAX_JOBS) {
    const oldest = Array.from(jobs.keys()).slice(0, jobs.size - MAX_JOBS);
    oldest.forEach((id) => jobs.delete(id));
  }
  return job;
}

function jobLog(job, message, percent) {
  job.log.push({ at: nowIso(), message: String(message).slice(0, 4000) });
  if (job.log.length > 800) job.log.splice(0, job.log.length - 800);
  if (typeof percent === 'number') job.percent = Math.max(0, Math.min(100, Math.round(percent)));
}

function getJob(id) { return jobs.get(String(id)) || null; }

/* ---------- catalog ---------- */
async function detectAgent(agent) {
  const binPath = await which(agent.bin);
  if (!binPath) return { id: agent.id, name: agent.name, description: agent.description, runtime: agent.runtime, providers: agent.providers, installed: false, version: '', binPath: '' };
  let version = '';
  try {
    version = (await run(binPath, ['--version'], { timeout: 10000 })).trim().split('\n')[0].slice(0, 120);
  } catch (error) {
    version = 'installed';
  }
  return { id: agent.id, name: agent.name, description: agent.description, runtime: agent.runtime, providers: agent.providers, installed: true, version, binPath };
}

async function catalog() {
  const list = [];
  for (const agent of AGENTS) list.push(await detectAgent(agent));
  return list;
}

/* ---------- install / update / uninstall ---------- */
function spawnJob(job, command, args, options = {}) {
  return new Promise((resolve) => {
    const proc = spawn(command, args, { env: options.env || process.env, cwd: options.cwd || PROJECT_ROOT });
    proc.stdout.on('data', (data) => jobLog(job, data.toString()));
    proc.stderr.on('data', (data) => jobLog(job, data.toString()));
    proc.on('error', (error) => { jobLog(job, 'Error: ' + error.message, 100); job.status = 'failed'; job.error = error.message; job.finishedAt = nowIso(); resolve(); });
    proc.on('close', (code) => {
      if (job.status === 'failed') return resolve();
      if (code === 0) { job.status = 'completed'; jobLog(job, 'Selesai.', 100); }
      else { job.status = 'failed'; job.error = `${command} exited ${code}`; jobLog(job, job.error, 100); }
      job.finishedAt = nowIso();
      resolve();
    });
  });
}

async function installAgent(id) {
  const agent = getAgent(id);
  const job = createJob('install', `Install ${agent.name}`);
  const runner = (async () => {
    jobLog(job, `Menginstal ${agent.name} (${agent.runtime})...`, 10);
    if (agent.install.type === 'npm') await spawnJob(job, 'npm', ['install', '-g', agent.install.pkg]);
    else if (agent.install.type === 'pipx') await spawnJob(job, 'pipx', ['install', agent.install.pkg]);
    else await spawnJob(job, 'bash', ['-lc', agent.install.cmd]);
    if (job.status === 'completed') job.result = await detectAgent(agent);
  })();
  runner.catch((error) => { job.status = 'failed'; job.error = error.message; });
  return job;
}

async function updateAgent(id) {
  const agent = getAgent(id);
  const job = createJob('update', `Update ${agent.name}`);
  const runner = (async () => {
    jobLog(job, `Memperbarui ${agent.name}...`, 10);
    if (agent.install.type === 'npm') await spawnJob(job, 'npm', ['install', '-g', agent.install.pkg + '@latest']);
    else if (agent.install.type === 'pipx') await spawnJob(job, 'pipx', ['upgrade', agent.install.pkg]);
    else await spawnJob(job, 'bash', ['-lc', agent.install.cmd]);
    if (job.status === 'completed') job.result = await detectAgent(agent);
  })();
  runner.catch((error) => { job.status = 'failed'; job.error = error.message; });
  return job;
}

async function uninstallAgent(id) {
  const agent = getAgent(id);
  const job = createJob('uninstall', `Uninstall ${agent.name}`);
  const runner = (async () => {
    jobLog(job, `Menghapus ${agent.name}...`, 10);
    if (agent.install.type === 'npm') await spawnJob(job, 'npm', ['uninstall', '-g', agent.install.pkg]);
    else if (agent.install.type === 'pipx') await spawnJob(job, 'pipx', ['uninstall', agent.install.pkg]);
    else throw new AgentError('Uninstall otomatis tidak didukung untuk agent binary ini', 400, 'UNINSTALL_UNSUPPORTED');
    job.result = await detectAgent(agent);
  })();
  runner.catch((error) => { job.status = 'failed'; job.error = error.message; });
  return job;
}

/* ---------- providers ---------- */
function publicProvider(provider, stored) {
  const entry = stored || {};
  return {
    id: provider.id,
    name: provider.name,
    envKey: provider.envKey,
    placeholder: provider.placeholder,
    models: provider.models,
    defaultBaseUrl: provider.baseUrl,
    baseUrl: entry.baseUrl || provider.baseUrl,
    model: entry.model || provider.models[0] || '',
    hasKey: !!entry.apiKeyEnc,
    updatedAt: entry.updatedAt || null,
  };
}

async function listProviders() {
  const store = await loadStore();
  return PROVIDERS.map((provider) => publicProvider(provider, store.providers[provider.id]));
}

async function saveProvider(id, input = {}) {
  const provider = getProvider(id);
  const store = await loadStore();
  const entry = { ...(store.providers[id] || {}) };
  if (typeof input.apiKey === 'string' && input.apiKey.trim()) entry.apiKeyEnc = await encryptSecret(input.apiKey.trim());
  if (input.clearKey) entry.apiKeyEnc = '';
  entry.model = String(input.model || entry.model || provider.models[0] || '').slice(0, 120);
  entry.baseUrl = String(input.baseUrl || entry.baseUrl || provider.baseUrl).replace(/\/+$/, '').slice(0, 300);
  entry.updatedAt = nowIso();
  store.providers[id] = entry;
  await saveStore(store);
  return publicProvider(provider, entry);
}

async function deleteProvider(id) {
  const store = await loadStore();
  delete store.providers[id];
  await saveStore(store);
  return { removed: true };
}

function httpJson(url, headers) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request({
      method: 'GET',
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      headers,
      timeout: 20000,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let data = null;
        try { data = JSON.parse(text); } catch (error) {}
        if (res.statusCode >= 200 && res.statusCode < 300) return resolve({ status: res.statusCode, data, text });
        return reject(new AgentError(`HTTP ${res.statusCode}: ${(data && (data.error && (data.error.message || data.error)) || text).toString().slice(0, 300)}`, 400, 'PROVIDER_TEST_FAILED'));
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new AgentError('Koneksi provider timeout', 504)); });
    req.on('error', (error) => reject(new AgentError('Koneksi provider gagal: ' + error.message, 502)));
    req.end();
  });
}

async function testProvider(id) {
  const provider = getProvider(id);
  const store = await loadStore();
  const entry = store.providers[id] || {};
  const apiKey = entry.apiKeyEnc ? await decryptSecret(entry.apiKeyEnc) : '';
  if (!apiKey && provider.auth !== 'none') throw new AgentError('API key belum disimpan', 400, 'API_KEY_MISSING');
  const baseUrl = String(entry.baseUrl || provider.baseUrl).replace(/\/+$/, '');
  const headers = { Accept: 'application/json' };
  let url = baseUrl + provider.testPath;
  if (provider.auth === 'anthropic') {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
  } else if (provider.auth === 'gemini') {
    url += (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(apiKey);
  } else if (provider.auth === 'bearer') {
    headers.Authorization = 'Bearer ' + apiKey;
  }
  const res = await httpJson(url, headers);
  const models = res.data && Array.isArray(res.data.data) ? res.data.data.map((m) => m.id).filter(Boolean)
    : res.data && Array.isArray(res.data.models) ? res.data.models.map((m) => m.name || m.id).filter(Boolean)
    : [];
  return { connected: true, status: res.status, models: models.slice(0, 60) };
}

function providerEnvFor(agent, store) {
  const env = {};
  for (const providerId of agent.providers) {
    const provider = PROVIDERS.find((item) => item.id === providerId);
    const entry = store.providers[providerId];
    if (!provider || !entry) continue;
    if (entry.apiKeyEnc) {
      // Decryption happens in the caller (async).
    }
  }
  return env;
}

async function buildLaunchEnv(agent, store) {
  const env = {};
  for (const providerId of agent.providers) {
    const provider = PROVIDERS.find((item) => item.id === providerId);
    const entry = store.providers[providerId];
    if (!provider || !entry) continue;
    if (entry.apiKeyEnc) {
      const key = await decryptSecret(entry.apiKeyEnc);
      if (provider.id === 'ollama') env.OLLAMA_HOST = String(entry.baseUrl || 'http://127.0.0.1:11434').replace(/\/v1\/?$/, '');
      else env[provider.envKey] = key;
    }
    if (provider.id === 'ollama' && !env.OLLAMA_HOST) env.OLLAMA_HOST = 'http://127.0.0.1:11434';
    if (entry.baseUrl && provider.id !== 'ollama' && ['openai', 'openrouter', 'deepseek', 'groq'].includes(provider.id)) {
      env[provider.id === 'openai' ? 'OPENAI_BASE_URL' : provider.envKey.replace(/_API_KEY$/, '_BASE_URL')] = entry.baseUrl;
    }
  }
  return env;
}

async function launchAgent(id, input = {}) {
  const agent = getAgent(id);
  const cwd = resolveCwd(input.cwd);
  const binPath = await which(agent.bin);
  if (!binPath) throw new AgentError(`${agent.name} belum terpasang`, 400, 'AGENT_NOT_INSTALLED');
  const store = await loadStore();
  const env = await buildLaunchEnv(agent, store);
  return { shell: binPath, args: agent.launch.slice(), cwd, env, label: agent.name };
}

async function runAgentTask(id, input = {}) {
  const agent = getAgent(id);
  const cwd = resolveCwd(input.cwd);
  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new AgentError('Prompt wajib diisi', 400, 'PROMPT_REQUIRED');
  if (prompt.length > 8000) throw new AgentError('Prompt terlalu panjang', 400, 'PROMPT_TOO_LONG');
  const binPath = await which(agent.bin);
  if (!binPath) throw new AgentError(`${agent.name} belum terpasang`, 400, 'AGENT_NOT_INSTALLED');
  const store = await loadStore();
  const env = await buildLaunchEnv(agent, store);
  const config = store.agentConfigs[id] || {};
  const args = agent.run.map((arg) => {
    if (arg === '{prompt}') return prompt;
    if (arg === '{model}') return config.model || (store.providers[config.provider] && store.providers[config.provider].model) || 'qwen2.5-coder:3b';
    return arg;
  });
  const job = createJob('run', `${agent.name}: ${prompt.slice(0, 60)}`);
  jobLog(job, `$ ${agent.name} ${args.join(' ').slice(0, 200)}`, 5);
  jobLog(job, `cwd: ${cwd}`, 6);
  const proc = spawn(binPath, args, { cwd, env: { ...process.env, ...env } });
  proc.stdout.on('data', (data) => jobLog(job, data.toString()));
  proc.stderr.on('data', (data) => jobLog(job, data.toString()));
  proc.on('error', (error) => { job.status = 'failed'; job.error = error.message; jobLog(job, 'Error: ' + error.message, 100); job.finishedAt = nowIso(); });
  proc.on('close', (code) => {
    if (job.status === 'running') {
      if (code === 0) { job.status = 'completed'; jobLog(job, 'Task selesai.', 100); }
      else { job.status = 'failed'; job.error = `Agent exited ${code}`; jobLog(job, job.error, 100); }
    }
    job.finishedAt = nowIso();
  });
  job.pid = proc.pid;
  return job;
}

/* ---------- agent configs ---------- */
async function listAgentConfigs() {
  const store = await loadStore();
  return AGENTS.map((agent) => ({ id: agent.id, ...(store.agentConfigs[agent.id] || {}) }));
}

async function saveAgentConfig(id, input = {}) {
  getAgent(id);
  const store = await loadStore();
  store.agentConfigs[id] = {
    provider: String(input.provider || '').slice(0, 40),
    model: String(input.model || '').slice(0, 120),
    instructions: String(input.instructions || '').slice(0, 4000),
  };
  await saveStore(store);
  return { id, ...store.agentConfigs[id] };
}

/* ---------- MCP registry ---------- */
async function listMcp() {
  const store = await loadStore();
  return MCP_SERVERS.map((server) => ({ ...server, enabled: !!store.mcp[server.id], snippet: { command: server.command, args: server.args, ...(server.env ? { envHint: server.env } : {}) } }));
}

async function toggleMcp(id, enabled) {
  if (!MCP_SERVERS.find((server) => server.id === id)) throw new AgentError('MCP server tidak dikenal', 404);
  const store = await loadStore();
  store.mcp[id] = !!enabled;
  await saveStore(store);
  return { id, enabled: !!enabled };
}

module.exports = {
  AgentError,
  DATA_DIR,
  PROVIDERS,
  AGENTS,
  MCP_SERVERS,
  catalog,
  installAgent,
  updateAgent,
  uninstallAgent,
  getJob,
  listProviders,
  saveProvider,
  deleteProvider,
  testProvider,
  launchAgent,
  runAgentTask,
  listAgentConfigs,
  saveAgentConfig,
  listMcp,
  toggleMcp,
};
