'use strict';

const express = require('express');
const fs = require('fs/promises');
const { constants: fsConstants } = require('fs');
const path = require('path');
const { adminAuth } = require('./admin');
const { requireSameOrigin } = require('../utils/sameOrigin');
const discovery = require('../services/npanelDiscovery');
const settings = require('../services/npanelSettings');
const npanelEnv = require('../utils/npanelEnv');

const router = express.Router();

const WRITABLE_SETTINGS = new Set([
  'panel.server_name',
  'panel.web_root',
  'panel.backup_dir',
  'panel.timezone',
  'security.force_https',
  'security.open_basedir',
  'security.web_terminal_enabled',
  'security.block_root_ssh_password',
  'security.login_rate_limit_enabled',
  'security.login_rate_limit_attempts',
  'automation.pm2_watchdog',
  'automation.daily_backup',
  'automation.log_rotation',
  'automation.maintenance_mode',
  'monitoring.resource_telemetry',
  'panel.install_channel',
  'panel.security_path',
  'discovery.auto_rescan',
  'discovery.rescan_interval_minutes',
]);

const BOOLEAN_SERVER_SETTINGS = new Set([
  'security.force_https', 'security.open_basedir', 'security.web_terminal_enabled',
  'security.block_root_ssh_password', 'security.login_rate_limit_enabled',
  'automation.pm2_watchdog', 'automation.daily_backup', 'automation.log_rotation',
  'automation.maintenance_mode', 'monitoring.resource_telemetry',
]);
const PROTECTED_PATHS = ['/bin', '/boot', '/dev', '/etc', '/lib', '/lib64', '/proc', '/root', '/run', '/sbin', '/sys', '/usr'];

function pathIsProtected(value) {
  return PROTECTED_PATHS.some((blocked) => value === blocked || value.startsWith(`${blocked}${path.sep}`));
}

async function validateWritableDirectory(value, label) {
  if (typeof value !== 'string' || !path.isAbsolute(value)) {
    const error = new Error(`${label} harus berupa path absolut.`);
    error.statusCode = 400;
    throw error;
  }
  let current = path.resolve(value);
  const missing = [];
  while (true) {
    try {
      await fs.lstat(current);
      break;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const parent = path.dirname(current);
      if (parent === current) throw error;
      missing.unshift(path.basename(current));
      current = parent;
    }
  }
  const realParent = await fs.realpath(current);
  const canonical = path.resolve(realParent, ...missing);
  if (pathIsProtected(canonical)) {
    const error = new Error(`${label} tidak boleh mengarah ke direktori sistem.`);
    error.statusCode = 400;
    throw error;
  }
  const stat = await fs.stat(current);
  if (!stat.isDirectory()) {
    const error = new Error(`${label} harus berupa direktori.`);
    error.statusCode = 400;
    throw error;
  }
  await fs.access(current, fsConstants.W_OK);
  return path.resolve(value);
}

function validateTimezone(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format();
    return true;
  } catch (error) {
    return false;
  }
}

function sendError(res, error) {
  const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (status >= 500) console.error('[nPanel Discovery]', error);
  res.status(status).json({
    success: false,
    message: error.message || 'Discovery request failed',
    code: error.code || 'NPANEL_DISCOVERY_ERROR',
  });
}

function accessUrls(snapshot) {
  const port = snapshot.identity.panel.port;
  const secret = snapshot.identity.panel.securityPath;
  const publicIp = snapshot.network.publicIpv4 || snapshot.network.localIpv4[0] || '127.0.0.1';
  const base = `http://${publicIp}:${port}`;
  const local = `http://127.0.0.1:${port}`;
  return {
    external: secret ? `${base}/${secret}` : `${base}/AppNorthAdmin`,
    internal: secret ? `${local}/${secret}` : `${local}/AppNorthAdmin`,
    panel: `${base}/AppNorthAdmin`,
    securityPath: secret || null,
  };
}

router.get('/discovery', adminAuth, async (req, res) => {
  try {
    const snapshot = await discovery.scan({ force: req.query.force === '1' || req.query.force === 'true' });
    res.json({ success: true, discovery: snapshot, access: accessUrls(snapshot) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/discovery/rescan', adminAuth, requireSameOrigin, async (req, res) => {
  try {
    discovery.invalidate();
    const snapshot = await discovery.scan({ force: true });
    await settings.setMany({
      'discovery.last_scan_at': snapshot.generatedAt,
      'discovery.last_scan_summary': {
        hostname: snapshot.identity.hostname,
        siteCount: snapshot.webServer.siteCount,
        runtimeCount: snapshot.runtimes.installedCount,
        processManagers: snapshot.processes.managers,
      },
    });
    res.json({ success: true, discovery: snapshot, access: accessUrls(snapshot) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/settings', adminAuth, async (req, res) => {
  try {
    res.json({ success: true, ...(await settings.publicSettings()) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/settings', adminAuth, requireSameOrigin, async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const patch = {};
    for (const [key, value] of Object.entries(body)) {
      if (!WRITABLE_SETTINGS.has(key)) continue;
      if (BOOLEAN_SERVER_SETTINGS.has(key) && typeof value !== 'boolean') {
        return res.status(400).json({ success: false, message: `${key} harus bernilai true atau false.` });
      }
      if (key === 'security.login_rate_limit_attempts') {
        const attempts = Number(value);
        if (!Number.isInteger(attempts) || attempts < 1 || attempts > 20) {
          return res.status(400).json({ success: false, message: 'Batas percobaan login harus antara 1 dan 20.' });
        }
        patch[key] = attempts;
        continue;
      }
      if (key === 'panel.timezone' && !validateTimezone(value)) {
        return res.status(400).json({ success: false, message: 'Zona waktu tidak valid.' });
      }
      if (key === 'panel.web_root' || key === 'panel.backup_dir') {
        try {
          patch[key] = await validateWritableDirectory(value, key === 'panel.web_root' ? 'Web root' : 'Backup directory');
        } catch (error) {
          return res.status(error.statusCode || 400).json({ success: false, message: error.message || 'Direktori tidak dapat digunakan.' });
        }
        continue;
      }
      if (key === 'panel.server_name' && typeof value !== 'string') {
        return res.status(400).json({ success: false, message: 'Nama server harus berupa teks.' });
      }
      if (value !== null && typeof value === 'object' && JSON.stringify(value).length > 8192) {
        return res.status(400).json({ success: false, message: `Setting ${key} is too large` });
      }
      if (typeof value === 'string' && value.length > 4096) {
        return res.status(400).json({ success: false, message: `Setting ${key} is too long` });
      }
      patch[key] = value;
    }
    if (!Object.keys(patch).length) {
      return res.status(400).json({ success: false, message: 'No writable settings supplied' });
    }
    await settings.setMany(patch);
    res.json({ success: true, ...(await settings.publicSettings()) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/server-settings/clear-cache', adminAuth, requireSameOrigin, (req, res) => {
  discovery.invalidate();
  res.json({ success: true, message: 'Discovery cache dibersihkan.' });
});

router.post('/server-settings/restart', adminAuth, requireSameOrigin, (req, res) => {
  if (process.env.pm_id === undefined || process.env.pm_id === '') {
    return res.status(409).json({ success: false, message: 'Restart otomatis hanya tersedia saat daemon dijalankan oleh PM2.' });
  }
  res.status(202).json({ success: true, message: 'Restart daemon dimulai oleh PM2.' });
  const restartTimer = setTimeout(() => process.exit(0), 250);
  if (restartTimer.unref) restartTimer.unref();
});

router.get('/onboarding', adminAuth, async (req, res) => {
  try {
    const [state, snapshot] = await Promise.all([
      settings.onboardingState(),
      discovery.scan(),
    ]);
    res.json({
      success: true,
      onboarding: state,
      discovery: snapshot,
      access: accessUrls(snapshot),
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/onboarding', adminAuth, requireSameOrigin, async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = await settings.completeOnboarding(body);
    discovery.invalidate();
    const snapshot = await discovery.scan({ force: true });
    res.json({
      success: true,
      message: 'Initial server setup saved.',
      result,
      onboarding: await settings.onboardingState(),
      discovery: snapshot,
      access: accessUrls(snapshot),
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/onboarding/dismiss', adminAuth, requireSameOrigin, async (req, res) => {
  try {
    const onboarding = await settings.dismissOnboarding();
    res.json({ success: true, onboarding });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/onboarding/import', adminAuth, requireSameOrigin, async (req, res) => {
  try {
    const result = await settings.importDiscoveredSites(req.body && req.body.vhosts);
    res.json({
      success: true,
      result,
      message: `Imported ${result.imported} site${result.imported === 1 ? '' : 's'} from the live web server configuration.`,
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/installer', adminAuth, async (req, res) => {
  try {
    const snapshot = await discovery.scan();
    res.json({
      success: true,
      installer: {
        command: 'curl -fsSL https://get.npanel.io/install.sh | sudo bash',
        directory: process.env.NPANEL_INSTALL_DIR || '/usr/local/npanel',
        service: 'npanel.service',
        cli: 'npanel',
        channel: await settings.get('panel.install_channel', 'stable'),
        version: npanelEnv.panelVersion(),
      },
      access: accessUrls(snapshot),
      host: {
        os: snapshot.identity.os.prettyName,
        arch: snapshot.identity.os.arch,
        wsl: snapshot.identity.os.wsl,
      },
    });
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
