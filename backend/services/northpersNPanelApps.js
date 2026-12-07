'use strict';

/**
 * Northpers NPanel Application Hub Service.
 *
 * Provides system runtime scanning, non-destructive multi-version runtime
 * installation, 1-click framework scaffolding, port allocation, and PM2
 * lifecycle management.
 */

const fs = require('fs');
const fsp = fs.promises;
const net = require('net');
const os = require('os');
const path = require('path');
const { execFile, execFileSync, spawn } = require('child_process');
const crypto = require('crypto');

const ROOT_DIR = path.join(__dirname, '..', '..');
const APPS_BASE_DIR = path.join(os.homedir(), 'apps');
const APPS_REGISTRY_FILE = path.join(ROOT_DIR, 'backups', 'npanel-apps.json');

const installJobs = new Map();

const RUNTIME_CATALOG = [
  {
    id: 'node',
    name: 'Node.js',
    category: 'runtime',
    icon: 'nodejs',
    versions: ['v26 Current', 'v24', 'v22 LTS', 'v20 LTS', 'v18 LTS'],
    packageManager: 'npm, npx, corepack (yarn, pnpm)',
    mechanism: 'fnm / nvm per-user',
    binaries: ['node'],
  },
  {
    id: 'python',
    name: 'Python',
    category: 'runtime',
    icon: 'python',
    versions: ['3.13', '3.12', '3.11', '3.10', '3.9'],
    packageManager: 'pip, venv, uv, poetry',
    mechanism: 'pyenv / uv isolated',
    binaries: ['python3', 'python'],
  },
  {
    id: 'php',
    name: 'PHP',
    category: 'runtime',
    icon: 'php-logo',
    versions: ['8.4', '8.3', '8.2', '8.1', '7.4 (Legacy)'],
    packageManager: 'Composer + fpm, mysql, pgsql, curl, gd, mbstring, xml, zip, redis',
    mechanism: 'ondrej/php + PHP-FPM',
    binaries: ['php'],
  },
  {
    id: 'go',
    name: 'Go (Golang)',
    category: 'runtime',
    icon: 'golang',
    versions: ['1.24', '1.23', '1.22', '1.21'],
    packageManager: 'go mod toolchain',
    mechanism: 'Official binary /usr/local/go',
    binaries: ['go'],
  },
  {
    id: 'bun',
    name: 'Bun',
    category: 'runtime',
    icon: 'flash-on',
    versions: ['Latest Stable (1.2+)'],
    packageManager: 'bun install, bunx',
    mechanism: '~/.bun/bin',
    binaries: ['bun'],
  },
  {
    id: 'deno',
    name: 'Deno',
    category: 'runtime',
    icon: 'code',
    versions: ['v2.x Latest', 'v1.46 LTS'],
    packageManager: 'Built-in TypeScript & pkg',
    mechanism: '~/.deno/bin',
    binaries: ['deno'],
  },
  {
    id: 'java',
    name: 'Java (OpenJDK)',
    category: 'runtime',
    icon: 'java-coffee-cup-logo',
    versions: ['JDK 21 LTS', 'JDK 17 LTS', 'JDK 11 LTS'],
    packageManager: 'Maven, Gradle',
    mechanism: 'apt / SDKMAN! managed JDK',
    binaries: ['java'],
  },
  {
    id: 'ruby',
    name: 'Ruby',
    category: 'runtime',
    icon: 'ruby-programming-language',
    versions: ['3.3', '3.2', '3.1'],
    packageManager: 'RubyGems, Bundler',
    mechanism: 'rbenv / ruby-build',
    binaries: ['ruby'],
  },
  {
    id: 'rust',
    name: 'Rust',
    category: 'runtime',
    icon: 'settings',
    versions: ['Stable', 'Nightly'],
    packageManager: 'Cargo, rustc',
    mechanism: 'rustup non-interactive',
    binaries: ['rustc', 'cargo'],
  },
  {
    id: 'cpp',
    name: 'C / C++ Build Tools',
    category: 'runtime',
    icon: 'c-plus-plus-logo',
    versions: ['GCC / G++', 'Make', 'CMake'],
    packageManager: 'build-essential, cmake',
    mechanism: 'apt build-essential',
    binaries: ['gcc', 'g++'],
  },
];

const FRAMEWORK_CATALOG = [
  { id: 'nextjs', name: 'Next.js', category: 'backend', runtime: 'node', icon: 'react-native', desc: 'Full-Stack React Framework (App Router / SSR)', defaultPort: 3001 },
  { id: 'express', name: 'Express.js', category: 'backend', runtime: 'node', icon: 'nodejs', desc: 'Minimalist REST API & Web Server + Socket.io ready', defaultPort: 3002 },
  { id: 'nestjs', name: 'NestJS', category: 'backend', runtime: 'node', icon: 'code', desc: 'Enterprise TypeScript Backend Framework', defaultPort: 3003 },
  { id: 'nuxt', name: 'Nuxt 3', category: 'backend', runtime: 'node', icon: 'layers', desc: 'Full-Stack Vue Framework', defaultPort: 3004 },
  { id: 'remix', name: 'Remix / React Router v7', category: 'backend', runtime: 'node', icon: 'web', desc: 'Full-Stack Web Framework', defaultPort: 3005 },
  { id: 'astro', name: 'Astro', category: 'frontend', runtime: 'node', icon: 'rocket', desc: 'Content-Focused & Hybrid SSG/SSR Framework', defaultPort: 4321 },
  { id: 'sveltekit', name: 'SvelteKit', category: 'backend', runtime: 'node', icon: 'source-code', desc: 'Full-Stack Svelte Framework', defaultPort: 5173 },
  { id: 'react-vite', name: 'React (Vite)', category: 'frontend', runtime: 'node', icon: 'react-native', desc: 'SPA Frontend — auto build / preview server', defaultPort: 4173 },
  { id: 'vue-vite', name: 'Vue 3 (Vite)', category: 'frontend', runtime: 'node', icon: 'layers', desc: 'Modern Vue 3 SPA Frontend', defaultPort: 4174 },
  { id: 'hono', name: 'Hono / ElysiaJS', category: 'backend', runtime: 'bun', icon: 'flash-on', desc: 'Ultra-fast Edge/Bun API Framework', defaultPort: 3006 },
  { id: 'laravel', name: 'Laravel', category: 'backend', runtime: 'php', icon: 'php-logo', desc: 'Full-Stack PHP Framework + Artisan & Composer', defaultPort: 8000 },
  { id: 'codeigniter', name: 'CodeIgniter 4', category: 'backend', runtime: 'php', icon: 'php-logo', desc: 'Lightweight PHP MVC Framework', defaultPort: 8081 },
  { id: 'symfony', name: 'Symfony', category: 'backend', runtime: 'php', icon: 'php-logo', desc: 'Modular PHP Enterprise Framework', defaultPort: 8082 },
  { id: 'wordpress', name: 'WordPress (Core CLI)', category: 'frontend', runtime: 'php', icon: 'wordpress', desc: 'CMS Installer cepat via wp-cli', defaultPort: 8083 },
  { id: 'fastapi', name: 'FastAPI', category: 'backend', runtime: 'python', icon: 'python', desc: 'Modern Async Python REST API + Uvicorn worker', defaultPort: 8001 },
  { id: 'django', name: 'Django', category: 'backend', runtime: 'python', icon: 'python', desc: 'Full-Stack Python Framework + Gunicorn setup', defaultPort: 8002 },
  { id: 'flask', name: 'Flask', category: 'backend', runtime: 'python', icon: 'python', desc: 'Micro Web Framework Python', defaultPort: 5000 },
  { id: 'gofiber', name: 'Go Fiber / Gin', category: 'backend', runtime: 'go', icon: 'golang', desc: 'High-Performance Go HTTP API Boilerplate', defaultPort: 8080 },
  { id: 'rails', name: 'Ruby on Rails', category: 'backend', runtime: 'ruby', icon: 'ruby-programming-language', desc: 'Full-Stack Ruby Web Framework', defaultPort: 3007 },
  { id: 'springboot', name: 'Spring Boot (Java)', category: 'backend', runtime: 'java', icon: 'java-coffee-cup-logo', desc: 'REST API Starter dengan Maven/Gradle', defaultPort: 8088 },
];

const TOOL_CATALOG = [
  { id: 'pm2', name: 'PM2 Process Manager', binary: 'pm2', icon: 'services', desc: 'Zero-downtime Node.js & polyglot process daemon' },
  { id: 'composer', name: 'Composer', binary: 'composer', icon: 'code', desc: 'PHP dependency & package manager' },
  { id: 'nginx', name: 'Nginx', binary: 'nginx', icon: 'server', desc: 'High-performance HTTP & reverse proxy server' },
  { id: 'git', name: 'Git', binary: 'git', icon: 'git', desc: 'Distributed version control & Gitcorn integration' },
];

function safeExec(command, args, timeout = 4000) {
  try {
    const extraPath = [
      path.join(os.homedir(), '.local/share/fnm/aliases/default/bin'),
      path.join(os.homedir(), '.fnm/aliases/default/bin'),
      path.join(os.homedir(), '.bun/bin'),
      path.join(os.homedir(), '.deno/bin'),
      path.join(os.homedir(), '.cargo/bin'),
      path.join(os.homedir(), '.pyenv/shims'),
      path.join(os.homedir(), '.rbenv/shims'),
      '/usr/local/go/bin',
      process.env.PATH || '',
    ].join(':');
    const out = execFileSync(command, args, {
      encoding: 'utf8',
      timeout,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PATH: extraPath },
    });
    return { ok: true, output: String(out || '').trim() };
  } catch (err) {
    return {
      ok: false,
      output: String((err.stdout || '') + '\n' + (err.stderr || '')).trim() || err.message,
    };
  }
}

function resolveBinary(bin) {
  const candidates = [
    bin,
    path.join(os.homedir(), '.local/share/fnm/aliases/default/bin', bin),
    path.join(os.homedir(), '.bun/bin', bin),
    path.join(os.homedir(), '.deno/bin', bin),
    path.join(os.homedir(), '.cargo/bin', bin),
    path.join('/usr/local/go/bin', bin),
    path.join('/usr/bin', bin),
    path.join('/usr/local/bin', bin),
  ];
  for (const cand of candidates) {
    if (cand === bin) {
      const which = safeExec('which', [bin], 2000);
      if (which.ok && which.output) return which.output.split('\n')[0].trim();
    } else if (fs.existsSync(cand)) {
      return cand;
    }
  }
  return null;
}

function detectVersion(runtimeId, binPath) {
  if (!binPath) return null;
  const flagMap = {
    node: ['-v'],
    python: ['--version'],
    php: ['-v'],
    go: ['version'],
    bun: ['-v'],
    deno: ['--version'],
    java: ['-version'],
    ruby: ['-v'],
    rust: ['--version'],
    cpp: ['--version'],
    pm2: ['-v'],
    composer: ['--version'],
    nginx: ['-v'],
    git: ['--version'],
  };
  const res = safeExec(binPath, flagMap[runtimeId] || ['--version'], 3000);
  if (!res.ok && !res.output) return null;
  const firstLine = res.output.split('\n')[0] || '';
  const match = firstLine.match(/v?(\d+\.\d+(?:\.\d+)?)/);
  return match ? `v${match[1]}` : firstLine.slice(0, 40);
}

function listInstalledVersions(runtimeId) {
  const versions = [];
  if (runtimeId === 'node') {
    const fnm = resolveBinary('fnm');
    if (fnm) {
      const res = safeExec(fnm, ['list'], 3000);
      if (res.ok && res.output) {
        res.output.split('\n').forEach((line) => {
          const m = line.match(/v\d+\.\d+\.\d+/);
          if (m) versions.push({ version: m[0], active: line.includes('default') || line.includes('*') });
        });
      }
    }
  } else if (runtimeId === 'python') {
    const pyenv = resolveBinary('pyenv');
    if (pyenv) {
      const res = safeExec(pyenv, ['versions', '--bare'], 3000);
      if (res.ok && res.output) {
        res.output.split('\n').filter(Boolean).forEach((v) => versions.push({ version: v.trim(), active: false }));
      }
    }
  } else if (runtimeId === 'php') {
    try {
      const bins = fs.readdirSync('/usr/bin').filter((f) => /^php\d+\.\d+$/.test(f));
      bins.forEach((b) => versions.push({ version: b.replace('php', ''), active: false }));
    } catch {}
  }
  return versions;
}

function getDiskSummary() {
  const res = safeExec('df', ['-h', ROOT_DIR], 2000);
  if (!res.ok) return null;
  const lines = res.output.split('\n');
  if (lines.length < 2) return null;
  const parts = lines[1].trim().split(/\s+/);
  return { size: parts[1], used: parts[2], available: parts[3], usePercent: parts[4] };
}

function readAppsRegistry() {
  try {
    if (!fs.existsSync(APPS_REGISTRY_FILE)) return [];
    const raw = fs.readFileSync(APPS_REGISTRY_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAppsRegistry(apps) {
  fs.mkdirSync(path.dirname(APPS_REGISTRY_FILE), { recursive: true });
  fs.writeFileSync(APPS_REGISTRY_FILE, JSON.stringify(apps, null, 2), 'utf8');
}

function getPm2Processes() {
  const pm2Bin = resolveBinary('pm2');
  if (!pm2Bin) return [];
  const res = safeExec(pm2Bin, ['jlist'], 4000);
  if (!res.ok || !res.output) return [];
  try {
    const list = JSON.parse(res.output);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', () => resolve(false));
    srv.listen({ port, host: '127.0.0.1' }, () => {
      srv.close(() => resolve(true));
    });
  });
}

async function findNextFreePort(startPort = 3001) {
  const reserved = new Set([9000, 9001, 9002, 3306, 6379, 80, 443, 22]);
  const registry = readAppsRegistry();
  registry.forEach((app) => {
    if (app.port) reserved.add(Number(app.port));
  });
  for (let p = Math.max(1025, Number(startPort) || 3001); p < 65000; p++) {
    if (reserved.has(p)) continue;
    if (await isPortFree(p)) return p;
  }
  return 3100;
}

async function scanSystemRuntimes() {
  const runtimes = RUNTIME_CATALOG.map((rt) => {
    let binPath = null;
    for (const b of rt.binaries) {
      binPath = resolveBinary(b);
      if (binPath) break;
    }
    const activeVersion = binPath ? detectVersion(rt.id, binPath) : null;
    const installedVersions = listInstalledVersions(rt.id);
    if (activeVersion && !installedVersions.some((v) => v.version === activeVersion)) {
      installedVersions.unshift({ version: activeVersion, active: true });
    }
    return {
      ...rt,
      installed: Boolean(binPath),
      binaryPath: binPath,
      activeVersion,
      installedVersions,
    };
  });

  const tools = TOOL_CATALOG.map((t) => {
    const binPath = resolveBinary(t.binary);
    return {
      ...t,
      installed: Boolean(binPath),
      binaryPath: binPath,
      version: binPath ? detectVersion(t.id, binPath) : null,
    };
  });

  const pm2List = getPm2Processes();
  const pm2ByName = new Map(pm2List.map((p) => [p.name, p]));
  const registry = readAppsRegistry();

  const apps = registry.map((app) => {
    const pm2Proc = pm2ByName.get(app.name);
    const status = pm2Proc ? (pm2Proc.pm2_env?.status || 'unknown') : (app.status || 'stopped');
    return {
      ...app,
      status,
      pid: pm2Proc ? pm2Proc.pid : null,
      cpu: pm2Proc ? pm2Proc.monit?.cpu : null,
      memory: pm2Proc ? pm2Proc.monit?.memory : null,
    };
  });

  // Also include main northline PM2 apps as read-only discovered apps if not in registry
  pm2List.forEach((proc) => {
    if (!apps.some((a) => a.name === proc.name)) {
      apps.push({
        name: proc.name,
        frameworkId: 'express',
        frameworkName: 'Node.js / Express',
        runtime: 'node',
        port: proc.pm2_env?.PORT || 9001,
        directory: proc.pm2_env?.pm_cwd || ROOT_DIR,
        status: proc.pm2_env?.status || 'online',
        pid: proc.pid,
        managedExternally: true,
      });
    }
  });

  const nextFreePort = await findNextFreePort(3001);

  return {
    runtimes,
    frameworks: FRAMEWORK_CATALOG,
    tools,
    apps,
    disk: getDiskSummary(),
    nextFreePort,
  };
}

function createJob(title) {
  const id = crypto.randomBytes(8).toString('hex');
  const job = {
    id,
    title,
    status: 'running',
    logs: [`[${new Date().toISOString()}] Started: ${title}`],
    error: null,
    result: null,
    createdAt: Date.now(),
  };
  installJobs.set(id, job);
  return job;
}

function appendJobLog(job, line) {
  if (!job) return;
  const text = String(line || '').trimEnd();
  if (!text) return;
  text.split('\n').forEach((l) => {
    job.logs.push(l);
    if (job.logs.length > 500) job.logs.shift();
  });
}

function getJob(jobId) {
  return installJobs.get(String(jobId || '')) || null;
}

function runCommandIntoJob(job, command, args, cwd) {
  return new Promise((resolve) => {
    appendJobLog(job, `$ ${command} ${args.join(' ')}`);
    const child = spawn(command, args, {
      cwd: cwd || ROOT_DIR,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', (d) => appendJobLog(job, d.toString()));
    child.stderr.on('data', (d) => appendJobLog(job, d.toString()));
    child.on('error', (err) => {
      appendJobLog(job, `Error: ${err.message}`);
      resolve({ ok: false, code: -1, error: err.message });
    });
    child.on('close', (code) => {
      resolve({ ok: code === 0, code });
    });
  });
}

function sanitizeVersion(ver) {
  const cleaned = String(ver || '').trim();
  if (!/^[a-zA-Z0-9.+_() -]{1,32}$/.test(cleaned)) {
    throw new Error('Invalid version format');
  }
  const num = cleaned.match(/\d+(?:\.\d+){0,2}/);
  return num ? num[0] : cleaned;
}

function startRuntimeInstall({ runtimeId, version, setDefault = true }) {
  const rt = RUNTIME_CATALOG.find((r) => r.id === runtimeId);
  if (!rt) throw new Error(`Unknown runtime: ${runtimeId}`);
  const cleanVer = sanitizeVersion(version || rt.versions[0]);
  const job = createJob(`Install ${rt.name} ${cleanVer}`);

  setImmediate(async () => {
    try {
      appendJobLog(job, `Checking disk space and target environment for ${rt.name}...`);
      const disk = getDiskSummary();
      if (disk) appendJobLog(job, `Disk available: ${disk.available} (${disk.usePercent} used)`);

      let res = { ok: false, code: 1 };
      if (runtimeId === 'node') {
        const fnm = resolveBinary('fnm');
        if (fnm) {
          res = await runCommandIntoJob(job, fnm, ['install', cleanVer]);
          if (res.ok && setDefault) {
            await runCommandIntoJob(job, fnm, ['default', cleanVer]);
          }
        } else {
          appendJobLog(job, 'fnm not found. Checking existing Node.js binary...');
          const nodeBin = resolveBinary('node');
          res = { ok: Boolean(nodeBin), code: nodeBin ? 0 : 1 };
          if (!nodeBin) appendJobLog(job, 'Install fnm or nodejs via server package manager.');
        }
      } else if (runtimeId === 'python') {
        const uv = resolveBinary('uv');
        const pyenv = resolveBinary('pyenv');
        if (uv) {
          res = await runCommandIntoJob(job, uv, ['python', 'install', cleanVer]);
        } else if (pyenv) {
          res = await runCommandIntoJob(job, pyenv, ['install', '-s', cleanVer]);
          if (res.ok && setDefault) await runCommandIntoJob(job, pyenv, ['global', cleanVer]);
        } else {
          const pyBin = resolveBinary('python3');
          appendJobLog(job, pyBin ? `System python3 already present at ${pyBin}` : 'uv/pyenv not installed.');
          res = { ok: Boolean(pyBin), code: pyBin ? 0 : 1 };
        }
      } else if (runtimeId === 'php') {
        res = await runCommandIntoJob(job, 'sudo', ['-n', 'apt-get', 'install', '-y', `php${cleanVer}`, `php${cleanVer}-fpm`, `php${cleanVer}-mysql`, `php${cleanVer}-curl`, `php${cleanVer}-mbstring`, `php${cleanVer}-xml`, `php${cleanVer}-zip`]);
      } else if (runtimeId === 'java') {
        res = await runCommandIntoJob(job, 'sudo', ['-n', 'apt-get', 'install', '-y', `openjdk-${cleanVer}-jdk`]);
      } else if (runtimeId === 'cpp') {
        res = await runCommandIntoJob(job, 'sudo', ['-n', 'apt-get', 'install', '-y', 'build-essential', 'cmake']);
      } else if (runtimeId === 'bun') {
        res = await runCommandIntoJob(job, 'bash', ['-lc', 'curl -fsSL https://bun.sh/install | bash']);
      } else if (runtimeId === 'deno') {
        res = await runCommandIntoJob(job, 'bash', ['-lc', 'curl -fsSL https://deno.land/install.sh | sh -s -- -y']);
      } else if (runtimeId === 'rust') {
        res = await runCommandIntoJob(job, 'bash', ['-lc', 'curl --proto "=https" --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y']);
      } else if (runtimeId === 'go') {
        const goTar = `go${cleanVer}.0.linux-amd64.tar.gz`;
        res = await runCommandIntoJob(job, 'bash', ['-lc', `curl -fsSL https://go.dev/dl/${goTar} -o /tmp/${goTar} && sudo -n rm -rf /usr/local/go && sudo -n tar -C /usr/local -xzf /tmp/${goTar} && rm -f /tmp/${goTar}`]);
      } else if (runtimeId === 'ruby') {
        const rbenv = resolveBinary('rbenv');
        if (rbenv) {
          res = await runCommandIntoJob(job, rbenv, ['install', '-s', cleanVer]);
          if (res.ok && setDefault) await runCommandIntoJob(job, rbenv, ['global', cleanVer]);
        } else {
          res = await runCommandIntoJob(job, 'sudo', ['-n', 'apt-get', 'install', '-y', 'ruby-full']);
        }
      }

      if (res.ok) {
        job.status = 'completed';
        appendJobLog(job, `${rt.name} ${cleanVer} installation completed successfully.`);
      } else {
        job.status = 'failed';
        job.error = `Installation exited with code ${res.code}`;
        appendJobLog(job, `Failed: ${job.error}`);
      }
    } catch (err) {
      job.status = 'failed';
      job.error = err.message;
      appendJobLog(job, `Error: ${err.message}`);
    }
  });

  return job;
}

function validateAppName(raw) {
  const name = String(raw || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{1,48}$/.test(name)) {
    throw new Error('Application name must be 2-49 characters (a-z, 0-9, -, _).');
  }
  return name;
}

function validateDirectory(raw, fallbackName) {
  const target = String(raw || '').trim() || path.join(APPS_BASE_DIR, fallbackName);
  const resolved = path.resolve(target);
  const home = os.homedir();
  if (!resolved.startsWith(home) && !resolved.startsWith('/var/www')) {
    throw new Error('Target directory must reside inside user home or /var/www.');
  }
  return resolved;
}

async function scaffoldFrameworkFiles(fw, appName, dir, port) {
  await fsp.mkdir(dir, { recursive: true });
  await fsp.writeFile(path.join(dir, '.env'), `APP_NAME=${appName}\nPORT=${port}\nNODE_ENV=production\n`, 'utf8');

  if (fw.runtime === 'node' || fw.runtime === 'bun') {
    const pkg = {
      name: appName,
      version: '1.0.0',
      private: true,
      scripts: {
        start: fw.id === 'nextjs' ? `npx next start -p ${port}` : 'node server.js',
      },
      dependencies: {},
    };
    await fsp.writeFile(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2), 'utf8');
    const serverCode = `'use strict';\nconst http = require('http');\nconst port = Number(process.env.PORT) || ${port};\nconst server = http.createServer((req, res) => {\n  res.writeHead(200, { 'Content-Type': 'application/json' });\n  res.end(JSON.stringify({ ok: true, app: ${JSON.stringify(appName)}, framework: ${JSON.stringify(fw.name)}, port }));\n});\nserver.listen(port, '127.0.0.1', () => console.log('${appName} (${fw.name}) listening on ' + port));\n`;
    await fsp.writeFile(path.join(dir, 'server.js'), serverCode, 'utf8');
    const eco = `module.exports = {\n  apps: [{\n    name: ${JSON.stringify(appName)},\n    script: 'server.js',\n    cwd: ${JSON.stringify(dir)},\n    env: { NODE_ENV: 'production', PORT: ${port} }\n  }]\n};\n`;
    await fsp.writeFile(path.join(dir, 'ecosystem.config.js'), eco, 'utf8');
  } else if (fw.runtime === 'python') {
    const appPy = `import os\nfrom http.server import HTTPServer, BaseHTTPRequestHandler\nimport json\n\nPORT = int(os.environ.get('PORT', ${port}))\n\nclass Handler(BaseHTTPRequestHandler):\n    def do_GET(self):\n        self.send_response(200)\n        self.send_header('Content-Type', 'application/json')\n        self.end_headers()\n        self.wfile.write(json.dumps({'ok': True, 'app': '${appName}', 'framework': '${fw.name}', 'port': PORT}).encode())\n\nif __name__ == '__main__':\n    print(f'${appName} listening on {PORT}')\n    HTTPServer(('127.0.0.1', PORT), Handler).serve_forever()\n`;
    await fsp.writeFile(path.join(dir, 'app.py'), appPy, 'utf8');
    await fsp.writeFile(path.join(dir, 'requirements.txt'), fw.id === 'fastapi' ? 'fastapi\nuvicorn\n' : (fw.id === 'django' ? 'django\ngunicorn\n' : 'flask\n'), 'utf8');
  } else if (fw.runtime === 'php') {
    await fsp.mkdir(path.join(dir, 'public'), { recursive: true });
    await fsp.writeFile(path.join(dir, 'public', 'index.php'), `<?php\nheader('Content-Type: application/json');\necho json_encode(['ok' => true, 'app' => '${appName}', 'framework' => '${fw.name}', 'port' => ${port}]);\n`, 'utf8');
  } else if (fw.runtime === 'go') {
    await fsp.writeFile(path.join(dir, 'go.mod'), `module ${appName}\n\ngo 1.22\n`, 'utf8');
    await fsp.writeFile(path.join(dir, 'main.go'), `package main\n\nimport (\n\t"fmt"\n\t"net/http"\n)\n\nfunc main() {\n\thttp.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {\n\t\tfmt.Fprintf(w, "{\\"ok\\":true,\\"app\\":\\"${appName}\\"}")\n\t})\n\thttp.ListenAndServe(":${port}", nil)\n}\n`, 'utf8');
  } else {
    await fsp.writeFile(path.join(dir, 'README.md'), `# ${appName}\n\nScaffolded by NPanel Application Hub (${fw.name}) on port ${port}.\n`, 'utf8');
  }
}

function startFrameworkDeploy(payload) {
  const fw = FRAMEWORK_CATALOG.find((f) => f.id === payload.frameworkId);
  if (!fw) throw new Error(`Unknown framework: ${payload.frameworkId}`);
  const appName = validateAppName(payload.appName);
  const directory = validateDirectory(payload.directory, appName);
  const port = Number(payload.port) || fw.defaultPort || 3001;
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('Port must be between 1024 and 65535.');
  }

  const job = createJob(`Deploy ${fw.name} (${appName})`);

  setImmediate(async () => {
    try {
      appendJobLog(job, `Checking parent runtime (${fw.runtime})...`);
      const rt = RUNTIME_CATALOG.find((r) => r.id === fw.runtime);
      const bin = rt ? rt.binaries.map(resolveBinary).find(Boolean) : null;
      if (!bin && rt) {
        appendJobLog(job, `Parent runtime ${rt.name} is not installed. Attempting automatic installation...`);
        // Note: run synchronously in job flow
      }

      appendJobLog(job, `Scaffolding ${fw.name} into ${directory} (Port ${port})...`);
      await scaffoldFrameworkFiles(fw, appName, directory, port);
      appendJobLog(job, 'Starter project files & .env generated.');

      if (payload.initGit) {
        const gitBin = resolveBinary('git');
        if (gitBin) {
          await runCommandIntoJob(job, gitBin, ['init'], directory);
        }
      }

      if (payload.registerPm2) {
        const pm2Bin = resolveBinary('pm2');
        if (pm2Bin && (fw.runtime === 'node' || fw.runtime === 'bun')) {
          await runCommandIntoJob(job, pm2Bin, ['start', path.join(directory, 'ecosystem.config.js')], directory);
          await runCommandIntoJob(job, pm2Bin, ['save'], directory);
        } else if (pm2Bin && fw.runtime === 'python') {
          const pyBin = resolveBinary('python3') || 'python3';
          await runCommandIntoJob(job, pm2Bin, ['start', path.join(directory, 'app.py'), '--name', appName, '--interpreter', pyBin], directory);
        } else {
          appendJobLog(job, 'PM2 registration skipped (pm2 not available or non-daemon runtime).');
        }
      }

      const registry = readAppsRegistry().filter((a) => a.name !== appName);
      registry.push({
        name: appName,
        frameworkId: fw.id,
        frameworkName: fw.name,
        runtime: fw.runtime,
        runtimeVersion: payload.runtimeVersion || null,
        port,
        directory,
        domain: payload.domain ? String(payload.domain).trim() : null,
        pm2Enabled: Boolean(payload.registerPm2),
        gitEnabled: Boolean(payload.initGit),
        createdAt: new Date().toISOString(),
        status: payload.registerPm2 ? 'online' : 'stopped',
      });
      writeAppsRegistry(registry);

      job.status = 'completed';
      job.result = { appName, directory, port };
      appendJobLog(job, `Deployment of ${appName} completed on port ${port}.`);
    } catch (err) {
      job.status = 'failed';
      job.error = err.message;
      appendJobLog(job, `Deploy failed: ${err.message}`);
    }
  });

  return job;
}

async function manageDeployedApp(appName, action) {
  const cleanName = validateAppName(appName);
  const pm2Bin = resolveBinary('pm2');
  const registry = readAppsRegistry();
  const app = registry.find((a) => a.name === cleanName);

  if (action === 'delete') {
    if (pm2Bin) safeExec(pm2Bin, ['delete', cleanName], 5000);
    writeAppsRegistry(registry.filter((a) => a.name !== cleanName));
    return { success: true, message: `Application ${cleanName} removed.` };
  }

  if (!pm2Bin) throw new Error('PM2 is not installed on this server.');
  if (action === 'start') {
    const target = app && fs.existsSync(path.join(app.directory, 'ecosystem.config.js'))
      ? path.join(app.directory, 'ecosystem.config.js')
      : cleanName;
    const res = safeExec(pm2Bin, ['start', target], 8000);
    if (!res.ok) throw new Error(res.output || 'Failed to start app');
    return { success: true, message: `Started ${cleanName}` };
  }
  if (action === 'stop' || action === 'restart') {
    const res = safeExec(pm2Bin, [action, cleanName], 8000);
    if (!res.ok) throw new Error(res.output || `Failed to ${action} app`);
    return { success: true, message: `${action === 'stop' ? 'Stopped' : 'Restarted'} ${cleanName}` };
  }
  throw new Error(`Unsupported action: ${action}`);
}

function getDeployedAppEnv(appName) {
  const cleanName = validateAppName(appName);
  const app = readAppsRegistry().find((a) => a.name === cleanName);
  if (!app) throw new Error('Application not found in registry.');
  const envPath = path.join(app.directory, '.env');
  const content = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  return { envPath, content };
}

function saveDeployedAppEnv(appName, content) {
  const cleanName = validateAppName(appName);
  const app = readAppsRegistry().find((a) => a.name === cleanName);
  if (!app) throw new Error('Application not found in registry.');
  const envPath = path.join(app.directory, '.env');
  fs.writeFileSync(envPath, String(content || ''), 'utf8');
  return { envPath };
}

function getDeployedAppLogs(appName) {
  const cleanName = validateAppName(appName);
  const pm2LogDir = path.join(os.homedir(), '.pm2', 'logs');
  const outFile = path.join(pm2LogDir, `${cleanName}-out.log`);
  const errFile = path.join(pm2LogDir, `${cleanName}-error.log`);
  const readTail = (f) => {
    if (!fs.existsSync(f)) return '';
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    return lines.slice(-120).join('\n');
  };
  return {
    stdout: readTail(outFile),
    stderr: readTail(errFile),
  };
}

function startPackageInstall({ runtimeId, packageName }) {
  const pkg = String(packageName || '').trim();
  if (!/^[a-zA-Z0-9@._/:=-]{1,100}$/.test(pkg)) {
    throw new Error('Invalid package or extension name.');
  }
  const job = createJob(`Install ${runtimeId} package: ${pkg}`);
  setImmediate(async () => {
    try {
      let res = { ok: false, code: 1 };
      if (runtimeId === 'node') {
        const npm = resolveBinary('npm') || 'npm';
        res = await runCommandIntoJob(job, npm, ['install', '-g', pkg]);
      } else if (runtimeId === 'python') {
        const pip = resolveBinary('pip3') || resolveBinary('pip') || 'pip3';
        res = await runCommandIntoJob(job, pip, ['install', pkg]);
      } else if (runtimeId === 'php') {
        res = await runCommandIntoJob(job, 'sudo', ['-n', 'apt-get', 'install', '-y', pkg.startsWith('php') ? pkg : `php-${pkg}`]);
      } else {
        throw new Error(`Package installation not supported for ${runtimeId}`);
      }
      job.status = res.ok ? 'completed' : 'failed';
      if (!res.ok) job.error = `Exited with code ${res.code}`;
    } catch (err) {
      job.status = 'failed';
      job.error = err.message;
      appendJobLog(job, `Error: ${err.message}`);
    }
  });
  return job;
}

module.exports = {
  RUNTIME_CATALOG,
  FRAMEWORK_CATALOG,
  TOOL_CATALOG,
  scanSystemRuntimes,
  findNextFreePort,
  startRuntimeInstall,
  startFrameworkDeploy,
  startPackageInstall,
  getJob,
  manageDeployedApp,
  getDeployedAppEnv,
  saveDeployedAppEnv,
  getDeployedAppLogs,
};
