'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_CONFIG_BYTES = 1024 * 1024;
const TUNNEL_ID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function commandResult(command, args) {
  try {
    return {
      available: true,
      output: execFileSync(command, args, {
        encoding: 'utf8',
        timeout: 3000,
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim(),
    };
  } catch (error) {
    const output = [error.stdout, error.stderr]
      .filter(Boolean)
      .map((value) => String(value).trim())
      .filter(Boolean)
      .join('\n');
    return {
      available: error.code !== 'ENOENT',
      output,
      exitCode: Number.isInteger(error.status) ? error.status : null,
    };
  }
}

function cleanYamlScalar(value) {
  return String(value || '').trim().replace(/\s+#.*$/, '').replace(/^(['"])(.*)\1$/, '$2');
}

function normalizeHostname(value) {
  const hostname = cleanYamlScalar(value).toLowerCase();
  const wildcard = hostname.startsWith('*.');
  const normalized = wildcard ? hostname.slice(2) : hostname;
  if (!normalized || normalized.length > 253 ||
      normalized.split('.').some((label) =>
        !label || label.length > 63 ||
        !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label))) {
    return null;
  }
  return wildcard ? `*.${normalized}` : normalized;
}

function summarizeService(value) {
  const service = cleanYamlScalar(value);
  if (!service) return { kind: 'unknown', label: 'Not specified' };
  const statusMatch = service.match(/^http_status:(\d{3})$/i);
  if (statusMatch) {
    return { kind: 'fallback', label: `HTTP status ${statusMatch[1]}` };
  }
  if (/^unix:/.test(service)) {
    return { kind: 'unix_socket', label: 'Unix socket service' };
  }
  try {
    const parsed = new URL(service);
    if (!['http:', 'https:', 'tcp:', 'ssh:'].includes(parsed.protocol)) {
      return { kind: 'unsupported', label: 'Unsupported service protocol' };
    }
    return {
      kind: parsed.protocol.slice(0, -1),
      label: `${parsed.protocol.slice(0, -1)}://${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}`,
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : null,
    };
  } catch {
    return { kind: 'unrecognized', label: 'Unrecognized service target' };
  }
}

function parseTunnelConfig(content) {
  if (typeof content !== 'string') throw new TypeError('Tunnel configuration must be text');
  if (Buffer.byteLength(content, 'utf8') > MAX_CONFIG_BYTES) {
    const error = new Error('Tunnel configuration exceeds the 1 MiB inspection limit');
    error.code = 'TUNNEL_CONFIG_TOO_LARGE';
    throw error;
  }

  let tunnelId = null;
  let inIngress = false;
  let currentRoute = null;
  const routes = [];
  const flushRoute = () => {
    if (!currentRoute) return;
    if (currentRoute.hostname || currentRoute.service) {
      routes.push({
        hostname: currentRoute.hostname,
        service: summarizeService(currentRoute.service),
      });
    }
    currentRoute = null;
  };

  for (const line of content.split(/\r?\n/)) {
    const tunnelMatch = line.match(/^tunnel:\s*(.*?)\s*$/);
    if (tunnelMatch) {
      const candidate = cleanYamlScalar(tunnelMatch[1]);
      tunnelId = TUNNEL_ID_PATTERN.test(candidate) ? candidate.toLowerCase() : null;
      continue;
    }
    if (/^ingress:\s*(?:#.*)?$/.test(line)) {
      flushRoute();
      inIngress = true;
      continue;
    }
    if (!inIngress) continue;

    const itemMatch = line.match(/^\s*-\s*(.*)$/);
    if (itemMatch) {
      flushRoute();
      currentRoute = {};
      const inlinePair = itemMatch[1].match(/^(hostname|service):\s*(.*?)\s*$/);
      if (inlinePair) {
        currentRoute[inlinePair[1]] = cleanYamlScalar(inlinePair[2]);
      }
      continue;
    }
    const fieldMatch = line.match(/^\s+(hostname|service):\s*(.*?)\s*$/);
    if (fieldMatch && currentRoute) {
      currentRoute[fieldMatch[1]] = cleanYamlScalar(fieldMatch[2]);
    }
  }
  flushRoute();

  const normalizedRoutes = routes
    .filter((route) => route.hostname)
    .map((route) => ({
      hostname: normalizeHostname(route.hostname),
      service: route.service,
    }))
    .filter((route) => route.hostname);

  return {
    tunnelId,
    routes: normalizedRoutes,
    hasFallbackRoute: routes.some((route) => !route.hostname && route.service),
  };
}

function getTunnelConfigCandidates() {
  const home = os.homedir();
  const candidates = [
    process.env.CLOUDFLARED_CONFIG,
    '/etc/cloudflared/config.yml',
    '/etc/cloudflared/config.yaml',
    home ? path.join(home, '.cloudflared', 'config.yml') : null,
    home ? path.join(home, '.cloudflared', 'config.yaml') : null,
  ].filter(Boolean);
  return [...new Set(candidates.map((candidate) => path.resolve(candidate)))];
}

function inspectCloudflared() {
  const versionResult = commandResult('cloudflared', ['--version']);
  const serviceResult = commandResult('systemctl', ['is-active', 'cloudflared']);
  const processResult = commandResult('pgrep', ['-x', '-c', 'cloudflared']);
  const processCount = processResult.available && /^\d+$/.test(processResult.output)
    ? Number(processResult.output)
    : processResult.available && processResult.exitCode === 1
      ? 0
      : null;

  let configPath = null;
  let configError = null;
  let config = null;
  for (const candidate of getTunnelConfigCandidates()) {
    try {
      const stat = fs.statSync(candidate);
      if (!stat.isFile()) continue;
      if (stat.size > MAX_CONFIG_BYTES) {
        configError = 'Tunnel configuration exceeds the 1 MiB inspection limit';
        break;
      }
      config = parseTunnelConfig(fs.readFileSync(candidate, 'utf8'));
      configPath = candidate;
      break;
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'EACCES') {
        configError = error.message;
      }
    }
  }

  const serviceStatus = serviceResult.output || (serviceResult.available ? 'unknown' : 'unavailable');
  const connectorStatus = serviceStatus === 'active' && processCount > 0
    ? 'running_unverified'
    : serviceStatus === 'active' || processCount > 0
      ? 'process_detected'
      : serviceStatus === 'inactive' || processCount === 0
        ? 'not_running'
        : 'unknown';

  return {
    inspectedAt: new Date().toISOString(),
    installation: {
      detected: versionResult.available && Boolean(versionResult.output),
      version: versionResult.output || null,
      status: versionResult.available ? (versionResult.output ? 'installed' : 'unknown') : 'not_found',
    },
    service: {
      manager: serviceResult.available ? 'systemd' : 'unavailable',
      status: serviceStatus,
    },
    connector: {
      processCount,
      status: connectorStatus,
      health: 'not_verified',
      lastHeartbeat: null,
    },
    configuration: {
      detected: Boolean(configPath),
      path: configPath,
      error: configError,
      tunnelId: config?.tunnelId || null,
      routes: config?.routes || [],
      hasFallbackRoute: config?.hasFallbackRoute || false,
    },
    safety: {
      readOnly: true,
      credentialsExposed: false,
      routeChangesApplied: false,
      note: 'Inventory only. Tunnel credentials and raw configuration are never returned; connector health requires a separate authenticated Cloudflare check.',
    },
  };
}

/**
 * Install the official cloudflared binary when it is missing.
 *
 * The binary is downloaded from Cloudflare's GitHub release into a writable
 * bin directory. No shell is involved and no service is registered: running
 * the connector as a systemd service still needs root and is documented to
 * the admin in the result.
 */
async function installCloudflared() {
  const existing = commandResult('cloudflared', ['--version']);
  if (existing.available && existing.output) {
    return { installed: true, alreadyInstalled: true, version: existing.output, path: 'cloudflared' };
  }
  // The panel process may run with a narrower PATH than an SSH shell, so also
  // probe the standard install locations before downloading anything.
  for (const candidate of [
    '/usr/local/bin/cloudflared',
    '/usr/bin/cloudflared',
    path.join(os.homedir(), '.local', 'bin', 'cloudflared'),
  ]) {
    try {
      if (!fs.statSync(candidate).isFile()) continue;
    } catch {
      continue;
    }
    const probe = commandResult(candidate, ['--version']);
    if (probe.available && probe.output) {
      return { installed: true, alreadyInstalled: true, version: probe.output, path: candidate };
    }
  }

  const archMap = { x64: 'amd64', arm64: 'arm64', arm: 'arm' };
  const arch = archMap[process.arch];
  if (!arch) {
    const error = new Error(`Unsupported CPU architecture for cloudflared: ${process.arch}`);
    error.statusCode = 400;
    throw error;
  }

  const candidates = [
    process.env.NPANEL_BIN_DIR,
    '/usr/local/bin',
    path.join(os.homedir(), '.local', 'bin'),
  ].filter(Boolean);
  let targetDir = null;
  for (const candidate of candidates) {
    try {
      fs.accessSync(candidate, fs.constants.W_OK);
      targetDir = candidate;
      break;
    } catch {
      /* try the next writable directory */
    }
  }
  if (!targetDir) {
    targetDir = path.join(os.homedir(), '.local', 'bin');
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const url = `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${arch}`;
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok) {
    const error = new Error(`cloudflared download failed with HTTP ${response.status}`);
    error.statusCode = 502;
    throw error;
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 1024 * 1024 || buffer.length > 200 * 1024 * 1024) {
    const error = new Error('Downloaded cloudflared binary has an unexpected size');
    error.statusCode = 502;
    throw error;
  }

  const target = path.join(targetDir, 'cloudflared');
  const tmp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, buffer, { mode: 0o755 });
  fs.renameSync(tmp, target);

  const version = commandResult(target, ['--version']);
  return {
    installed: true,
    alreadyInstalled: false,
    path: target,
    version: version.output || null,
    serviceHint: 'To run it on boot: sudo cloudflared service install <tunnel-token> (requires root).',
  };
}

module.exports = {
  parseTunnelConfig,
  inspectCloudflared,
  installCloudflared,
};
