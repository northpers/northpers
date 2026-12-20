'use strict';

/**
 * nPanel System Discovery Engine.
 *
 * Every value the panel displays about the host is detected from the live
 * machine. Nothing in this module assumes a hostname, home directory, web
 * server path, process manager, or installed runtime from another server.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const npanelEnv = require('../utils/npanelEnv');

const execFileAsync = promisify(execFile);
const MAX_CONFIG_BYTES = 512 * 1024;
const PUBLIC_IP_ENDPOINTS = [
  'https://api.ipify.org?format=json',
  'https://icanhazip.com',
  'https://ifconfig.me/ip',
];

const RUNTIME_CATALOG = [
  { id: 'node', name: 'Node.js', category: 'runtime', binaries: ['node'], versionArgs: ['--version'] },
  { id: 'npm', name: 'npm', category: 'runtime', binaries: ['npm'], versionArgs: ['--version'] },
  { id: 'python3', name: 'Python 3', category: 'runtime', binaries: ['python3', 'python'], versionArgs: ['--version'] },
  { id: 'php', name: 'PHP', category: 'runtime', binaries: ['php'], versionArgs: ['-v'] },
  { id: 'go', name: 'Go', category: 'runtime', binaries: ['go'], versionArgs: ['version'] },
  { id: 'git', name: 'Git', category: 'tool', binaries: ['git'], versionArgs: ['--version'] },
  { id: 'docker', name: 'Docker Engine', category: 'tool', binaries: ['docker'], versionArgs: ['--version'] },
  { id: 'nginx', name: 'Nginx', category: 'server', binaries: ['nginx'], versionArgs: ['-v'] },
  { id: 'apache2', name: 'Apache', category: 'server', binaries: ['apache2', 'httpd'], versionArgs: ['-v'] },
  { id: 'mysql', name: 'MySQL / MariaDB', category: 'database', binaries: ['mysql', 'mariadb'], versionArgs: ['--version'] },
  { id: 'pm2', name: 'PM2', category: 'tool', binaries: ['pm2'], versionArgs: ['--version'] },
  { id: 'cloudflared', name: 'cloudflared', category: 'tool', binaries: ['cloudflared'], versionArgs: ['--version'] },
  { id: 'opencode', name: 'OpenCode', category: 'agent', binaries: ['opencode'], versionArgs: ['--version'] },
  { id: 'claude', name: 'Claude Code', category: 'agent', binaries: ['claude'], versionArgs: ['--version'] },
  { id: 'hermes', name: 'Hermes Agent', category: 'agent', binaries: ['hermes'], versionArgs: ['--version'] },
  { id: 'ollama', name: 'Ollama', category: 'agent', binaries: ['ollama'], versionArgs: ['--version'] },
  { id: 'codex', name: 'Codex CLI', category: 'agent', binaries: ['codex'], versionArgs: ['--version'] },
  { id: 'gemini', name: 'Gemini CLI', category: 'agent', binaries: ['gemini'], versionArgs: ['--version'] },
];

let cache = { at: 0, value: null };
let inflight = null;
const CACHE_TTL_MS = 30000;

function run(command, args = [], options = {}) {
  return execFileAsync(command, args, {
    encoding: 'utf8',
    timeout: options.timeout || 5000,
    maxBuffer: options.maxBuffer || 2 * 1024 * 1024,
    env: options.env || process.env,
  }).then(({ stdout, stderr }) => ({
    ok: true,
    output: String(stdout || '').trim(),
    stderr: String(stderr || '').trim(),
  })).catch((error) => ({
    ok: false,
    output: String(error.stdout || '').trim(),
    stderr: String(error.stderr || '').trim(),
    code: error.code || null,
    message: error.message,
  }));
}

function firstLine(text) {
  return String(text || '').split(/\r?\n/).map((line) => line.trim()).find(Boolean) || '';
}

function readSmall(file) {
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > MAX_CONFIG_BYTES) return null;
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    return null;
  }
}

function parseOsRelease(raw) {
  const out = {};
  String(raw || '').split(/\r?\n/).forEach((line) => {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) return;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[match[1]] = value;
  });
  return out;
}

function detectOs() {
  const release = parseOsRelease(readSmall('/etc/os-release') || '');
  const procVersion = readSmall('/proc/version') || '';
  const kernel = os.release();
  return {
    id: release.ID || 'unknown',
    name: release.NAME || os.type(),
    version: release.VERSION_ID || '',
    prettyName: release.PRETTY_NAME || `${os.type()} ${os.release()}`,
    family: /debian|ubuntu/i.test(`${release.ID} ${release.ID_LIKE}`) ? 'debian'
      : /rhel|fedora|centos|rocky|alma/i.test(`${release.ID} ${release.ID_LIKE}`) ? 'rhel'
        : /arch/i.test(release.ID || '') ? 'arch' : 'linux',
    kernel,
    arch: os.arch(),
    machine: firstLine(require('child_process').execFileSync('uname', ['-m'], { encoding: 'utf8' })) || os.arch(),
    wsl: /microsoft/i.test(procVersion),
  };
}

function detectUser() {
  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  const isRoot = uid === 0;
  let name = process.env.SUDO_USER || process.env.USER || os.userInfo().username;
  let home = os.homedir();
  if (name && name !== 'root') {
    const entry = firstLine((() => {
      try {
        return require('child_process').execFileSync('getent', ['passwd', name], { encoding: 'utf8' });
      } catch (error) {
        return '';
      }
    })());
    if (entry) {
      const parts = entry.split(':');
      home = parts[5] || home;
    }
  }
  if (!isRoot && name === 'root') name = os.userInfo().username;
  return {
    name,
    uid,
    isRoot,
    home,
    sudoUser: process.env.SUDO_USER || null,
    webRootCandidates: [
      process.env.NPANEL_WEB_ROOT,
      path.join('/home', name, 'var', 'www'),
      path.join('/home', name, 'www'),
      '/var/www',
      '/var/www/html',
    ].filter(Boolean),
  };
}

function detectWebRoot(user) {
  for (const candidate of user.webRootCandidates) {
    try {
      if (fs.statSync(candidate).isDirectory()) return candidate;
    } catch (error) {
      /* keep looking */
    }
  }
  return user.webRootCandidates[0] || '/var/www';
}

function detectHardware() {
  const cpus = os.cpus() || [];
  const total = os.totalmem();
  const free = os.freemem();
  const load = os.loadavg();
  return {
    cpu: {
      cores: cpus.length,
      model: cpus[0]?.model?.trim() || 'Unknown CPU',
      speedMHz: cpus[0]?.speed || null,
      load1: Number(load[0].toFixed(2)),
      usagePercent: cpus.length ? Math.min(100, Math.round((load[0] / cpus.length) * 100)) : 0,
    },
    memory: {
      totalBytes: total,
      freeBytes: free,
      usedBytes: total - free,
      percent: total ? Math.round(((total - free) / total) * 100) : 0,
    },
    disk: null,
    uptimeSeconds: Math.floor(os.uptime()),
  };
}

async function detectDisk() {
  const result = await run('df', ['-B1', '--output=size,used,avail,pcent', '/'], { timeout: 3000 });
  if (!result.ok) return null;
  const lines = result.output.split(/\r?\n/).filter(Boolean);
  const data = lines[lines.length - 1] || '';
  const parts = data.trim().split(/\s+/);
  if (parts.length < 4) return null;
  const total = Number(parts[0]);
  const used = Number(parts[1]);
  const avail = Number(parts[2]);
  return {
    totalBytes: Number.isFinite(total) ? total : null,
    usedBytes: Number.isFinite(used) ? used : null,
    availableBytes: Number.isFinite(avail) ? avail : null,
    percent: Number(String(parts[3]).replace('%', '')) || 0,
  };
}

function localAddresses() {
  const interfaces = os.networkInterfaces() || {};
  const out = { ipv4: [], ipv6: [] };
  Object.values(interfaces).forEach((entries) => {
    (entries || []).forEach((entry) => {
      if (!entry || entry.internal) return;
      const address = entry.address;
      if (!address || address.startsWith('fe80') || address === '::1') return;
      if (entry.family === 'IPv4' || entry.family === 4) out.ipv4.push(address);
      else out.ipv6.push(address);
    });
  });
  return out;
}

async function fetchText(url, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'user-agent': 'nPanel-Discovery/1.0' },
      redirect: 'follow',
    });
    if (!response.ok) return null;
    const text = String(await response.text()).trim();
    if (!text) return null;
    try {
      const parsed = JSON.parse(text);
      return String(parsed.ip || parsed.address || '').trim() || null;
    } catch (error) {
      return text.split(/\s+/)[0] || null;
    }
  } catch (error) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function detectPublicIps() {
  const local = localAddresses();
  const results = await Promise.allSettled(PUBLIC_IP_ENDPOINTS.map((url) => fetchText(url)));
  const publicIps = [];
  results.forEach((result) => {
    if (result.status === 'fulfilled' && result.value && !publicIps.includes(result.value)) {
      publicIps.push(result.value);
    }
  });
  return {
    publicIps,
    publicIpv4: publicIps.find((ip) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)) || null,
    publicIpv6: publicIps.find((ip) => ip.includes(':') && !ip.includes('.')) || null,
    localIpv4: [...new Set(local.ipv4)],
    localIpv6: [...new Set(local.ipv6)],
    source: publicIps.length ? 'external-echo' : (local.ipv4[0] ? 'local-interface' : null),
  };
}

function splitNginxServerBlocks(content) {
  const blocks = [];
  const text = String(content || '');
  let index = 0;
  while (index < text.length) {
    const match = /server\s*\{/g;
    match.lastIndex = index;
    const found = match.exec(text);
    if (!found) break;
    let depth = 0;
    let i = found.index + found[0].length - 1;
    let inQuote = null;
    let inComment = false;
    for (; i < text.length; i++) {
      const ch = text[i];
      if (inComment) {
        if (ch === '\n') inComment = false;
        continue;
      }
      if (inQuote) {
        if (ch === inQuote && text[i - 1] !== '\\') inQuote = null;
        continue;
      }
      if (ch === '#') { inComment = true; continue; }
      if (ch === '"' || ch === "'") { inQuote = ch; continue; }
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    blocks.push(text.slice(found.index, i + 1));
    index = i + 1;
  }
  return blocks;
}

function matchAll(block, regex, group = 1) {
  const out = [];
  let match;
  while ((match = regex.exec(block))) out.push(String(match[group] || '').trim());
  return out;
}

function parseNginxVhosts() {
  const dirs = npanelEnv.nginxConfigDirs();
  const seen = new Set();
  const vhosts = [];
  for (const dir of dirs) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir);
    } catch (error) {
      continue;
    }
    for (const entry of entries) {
      if (entry.startsWith('.') || entry.includes('.bak')) continue;
      const file = path.join(dir, entry);
      const content = readSmall(file);
      if (!content) continue;
      const enabled = dir.includes('sites-enabled') || !fs.existsSync('/etc/nginx/sites-enabled');
      for (const block of splitNginxServerBlocks(content)) {
        const serverNames = matchAll(block, /\bserver_name\s+([^;]+);/g)
          .flatMap((value) => value.split(/\s+/))
          .map((name) => name.toLowerCase().replace(/\.$/, ''))
          .filter((name) => name && name !== '_' && !name.startsWith('~') && !name.includes('*'));
        const roots = matchAll(block, /\broot\s+([^;]+);/g);
        const proxies = matchAll(block, /\bproxy_pass\s+([^;]+);/g);
        const listens = matchAll(block, /\blisten\s+([^;]+);/g);
        const ssl = /\bssl_certificate\b/.test(block);
        if (!serverNames.length) continue;
        const key = serverNames.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        vhosts.push({
          file,
          enabled,
          serverNames,
          roots,
          proxies,
          listens,
          ssl,
          source: 'nginx',
        });
      }
    }
  }
  return vhosts;
}

function parseApacheVhosts() {
  const dirs = ['/etc/apache2/sites-enabled', '/etc/httpd/conf.d'];
  const vhosts = [];
  for (const dir of dirs) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir);
    } catch (error) {
      continue;
    }
    for (const entry of entries) {
      if (entry.startsWith('.') || entry.includes('.bak')) continue;
      const file = path.join(dir, entry);
      const content = readSmall(file);
      if (!content) continue;
      const blocks = content.match(/<VirtualHost[\s\S]*?<\/VirtualHost>/gi) || [];
      for (const block of blocks) {
        const serverNames = matchAll(block, /\bServerName\s+([^\s]+)/g)
          .map((name) => name.toLowerCase().replace(/\.$/, ''));
        const aliases = matchAll(block, /\bServerAlias\s+([^\r\n]+)/g)
          .flatMap((value) => value.split(/\s+/))
          .map((name) => name.toLowerCase());
        const roots = matchAll(block, /\bDocumentRoot\s+([^\s]+)/g);
        const proxies = matchAll(block, /\bProxyPass\s+([^\s]+)/g);
        const names = [...new Set([...serverNames, ...aliases])].filter(Boolean);
        if (!names.length) continue;
        vhosts.push({
          file,
          enabled: true,
          serverNames: names,
          roots,
          proxies,
          listens: [],
          ssl: /SSLEngine\s+on/i.test(block),
          source: 'apache',
        });
      }
    }
  }
  return vhosts;
}

async function detectWebServer() {
  const [nginxActive, apacheActive, httpdActive, nginxVersion] = await Promise.all([
    run('systemctl', ['is-active', 'nginx'], { timeout: 2000 }),
    run('systemctl', ['is-active', 'apache2'], { timeout: 2000 }),
    run('systemctl', ['is-active', 'httpd'], { timeout: 2000 }),
    run('nginx', ['-v'], { timeout: 2000 }),
  ]);
  const nginxVhosts = parseNginxVhosts();
  const apacheVhosts = nginxVhosts.length ? [] : parseApacheVhosts();
  const engine = nginxVhosts.length ? 'nginx' : (apacheVhosts.length ? 'apache' : (nginxActive.ok ? 'nginx' : (apacheActive.ok || httpdActive.ok ? 'apache' : null)));
  return {
    engine,
    version: firstLine(nginxVersion.stderr || nginxVersion.output) || null,
    configDirs: npanelEnv.nginxConfigDirs(),
    services: {
      nginx: nginxActive.ok ? nginxActive.output : 'unavailable',
      apache2: apacheActive.ok ? apacheActive.output : 'unavailable',
      httpd: httpdActive.ok ? httpdActive.output : 'unavailable',
    },
    vhosts: nginxVhosts.length ? nginxVhosts : apacheVhosts,
    siteCount: (nginxVhosts.length || apacheVhosts.length),
    primaryConfig: npanelEnv.nginxConfigPath(),
  };
}

async function detectCloudflared() {
  try {
    const { inspectCloudflared } = require('./northpersNPanelTunnel');
    return inspectCloudflared();
  } catch (error) {
    return { detected: false, error: error.message };
  }
}

function parsePm2List(raw) {
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.map((proc) => ({
      name: proc.name || '',
      pid: proc.pid || null,
      status: proc.pm2_env?.status || 'unknown',
      cpu: proc.monit?.cpu ?? null,
      memory: proc.monit?.memory ?? null,
      restarts: proc.pm2_env?.restart_time ?? null,
      cwd: proc.pm2_env?.pm_cwd || null,
      port: proc.pm2_env?.PORT || proc.pm2_env?.port || null,
    }));
  } catch (error) {
    return [];
  }
}

function parseListeningPorts(raw) {
  const ports = [];
  String(raw || '').split(/\r?\n/).forEach((line) => {
    if (!line.trim()) return;
    const tokens = line.trim().split(/\s+/);
    const address = tokens.find((token) => /:\d+$/.test(token));
    if (!address) return;
    const match = address.match(/(?:\[[^\]]*\]|[^:]+):(\d+)$/);
    if (!match) return;
    const port = Number(match[1]);
    if (!port || ports.some((entry) => entry.port === port && entry.address === address)) return;
    ports.push({ port, address, family: address.startsWith('[') ? 'ipv6' : 'ipv4' });
  });
  return ports.sort((a, b) => a.port - b.port);
}

async function detectProcesses() {
  const [pm2Raw, ssResult, systemdResult] = await Promise.all([
    run('pm2', ['jlist'], { timeout: 5000, maxBuffer: 4 * 1024 * 1024 }),
    run('ss', ['-tlnH'], { timeout: 4000 }),
    run('systemctl', ['list-units', '--type=service', '--state=running', '--no-legend', '--no-pager'], { timeout: 4000 }),
  ]);

  const pm2 = pm2Raw.ok ? parsePm2List(pm2Raw.output) : [];
  const ports = ssResult.ok ? parseListeningPorts(ssResult.output) : [];
  const services = systemdResult.ok
    ? systemdResult.output.split(/\r?\n/).filter(Boolean).map((line) => {
      const parts = line.trim().replace(/^[●*]\s*/, '').split(/\s+/);
      return { name: parts[0] || '', load: parts[1] || '', active: parts[2] || '', sub: parts[3] || '', description: parts.slice(4).join(' ') };
    }).filter((service) => service.name.endsWith('.service'))
    : [];

  return {
    pm2,
    listeningPorts: ports,
    services,
    managers: {
      pm2: pm2Raw.ok,
      systemd: systemdResult.ok,
    },
  };
}

function resolveBinary(names) {
  const dirs = [
    ...String(process.env.PATH || '').split(':'),
    path.join(os.homedir(), '.local', 'bin'),
    path.join(os.homedir(), '.npm-global', 'bin'),
    path.join(os.homedir(), '.bun', 'bin'),
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
  ].filter(Boolean);
  for (const name of names) {
    if (name.includes('/') && fs.existsSync(name)) return name;
    for (const dir of dirs) {
      const candidate = path.join(dir, name);
      try {
        const stat = fs.statSync(candidate);
        if (stat.isFile()) return candidate;
      } catch (error) {
        /* next */
      }
    }
  }
  return null;
}

async function detectRuntimes() {
  const rows = await Promise.all(RUNTIME_CATALOG.map(async (item) => {
    const binaryPath = resolveBinary(item.binaries);
    if (!binaryPath) {
      return {
        id: item.id,
        name: item.name,
        category: item.category,
        installed: false,
        binaryPath: null,
        version: null,
      };
    }
    const versionResult = await run(binaryPath, item.versionArgs, { timeout: 2500 });
    return {
      id: item.id,
      name: item.name,
      category: item.category,
      installed: true,
      binaryPath,
      version: firstLine(versionResult.stderr || versionResult.output).slice(0, 160) || 'installed',
    };
  }));
  return {
    items: rows,
    installedCount: rows.filter((row) => row.installed).length,
    agents: rows.filter((row) => row.category === 'agent'),
  };
}

async function detectFirewall() {
  const [ufw, firewalld] = await Promise.all([
    run('ufw', ['status'], { timeout: 2500 }),
    run('firewall-cmd', ['--state'], { timeout: 2500 }),
  ]);
  return {
    ufw: ufw.ok ? 'available' : 'unavailable',
    firewalld: firewalld.ok ? 'available' : 'unavailable',
    ufwActive: /status:\s*active/i.test(ufw.output),
    firewalldActive: /running/i.test(firewalld.output),
  };
}

async function detectPackageManager() {
  const managers = [
    { id: 'apt', binary: 'apt-get' },
    { id: 'dnf', binary: 'dnf' },
    { id: 'yum', binary: 'yum' },
    { id: 'pacman', binary: 'pacman' },
    { id: 'zypper', binary: 'zypper' },
    { id: 'apk', binary: 'apk' },
  ];
  const found = managers.find((manager) => resolveBinary([manager.binary]));
  return found ? found.id : null;
}

function detectCapabilities({ processes, runtimes, webServer }) {
  return {
    root: typeof process.getuid === 'function' && process.getuid() === 0,
    systemd: processes.managers.systemd,
    pm2: processes.managers.pm2,
    docker: runtimes.items.some((item) => item.id === 'docker' && item.installed),
    nginx: webServer.engine === 'nginx',
    apache: webServer.engine === 'apache',
    cloudflared: runtimes.items.some((item) => item.id === 'cloudflared' && item.installed),
    wsl: /microsoft/i.test(readSmall('/proc/version') || ''),
  };
}

async function scanRaw() {
  const started = Date.now();
  const osInfo = detectOs();
  const user = detectUser();
  const hardware = detectHardware();

  const [disk, network, webServer, cloudflared, processes, runtimes, firewall, packageManager] = await Promise.all([
    detectDisk(),
    detectPublicIps(),
    detectWebServer(),
    detectCloudflared(),
    detectProcesses(),
    detectRuntimes(),
    detectFirewall(),
    detectPackageManager(),
  ]);

  hardware.disk = disk;

  const panelPort = npanelEnv.appPort();
  const identity = {
    hostname: os.hostname(),
    serverName: os.hostname(),
    os: osInfo,
    user: {
      name: user.name,
      uid: user.uid,
      isRoot: user.isRoot,
      home: user.home,
      webRoot: detectWebRoot(user),
    },
    panel: {
      version: npanelEnv.panelVersion(),
      port: panelPort,
      node: process.version,
      pid: process.pid,
      projectRoot: npanelEnv.projectRoot(),
      securityPath: npanelEnv.securityPath() || null,
    },
  };

  return {
    success: true,
    generatedAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    identity,
    hardware,
    network,
    webServer,
    cloudflared: {
      detected: Boolean(cloudflared && cloudflared.installation && cloudflared.installation.detected),
      service: cloudflared?.service || null,
      connector: cloudflared?.connector || null,
      configuration: cloudflared?.configuration ? {
        detected: cloudflared.configuration.detected,
        path: cloudflared.configuration.path,
        tunnelId: cloudflared.configuration.tunnelId,
        routeCount: (cloudflared.configuration.routes || []).length,
        hasFallbackRoute: cloudflared.configuration.hasFallbackRoute,
      } : null,
    },
    processes,
    runtimes,
    firewall,
    packageManager,
    capabilities: detectCapabilities({ processes, runtimes, webServer }),
  };
}

async function scan(options = {}) {
  const force = Boolean(options.force);
  const now = Date.now();
  if (!force && cache.value && now - cache.at < CACHE_TTL_MS) {
    return { ...cache.value, cached: true };
  }
  if (inflight) return inflight;
  inflight = scanRaw()
    .then((value) => {
      cache = { at: Date.now(), value };
      return { ...value, cached: false };
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

function invalidate() {
  cache = { at: 0, value: null };
}

module.exports = {
  scan,
  invalidate,
  run,
  resolveBinary,
  parseNginxVhosts,
  parseApacheVhosts,
  RUNTIME_CATALOG,
};
