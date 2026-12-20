'use strict';

const { requireSameOrigin: checkSameOrigin } = require('../utils/sameOrigin');
const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { adminAuth } = require('./admin');
const backups = require('../services/npanelBackups');

const router = express.Router();
router.use(adminAuth);

const UPLOAD_DIR = path.join(backups.BACKUP_ROOT, '.tmp', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 20 * 1024 * 1024 * 1024 },
});

function requireSameOrigin(req, res, next) { return checkSameOrigin(req, res, next); }

function sendError(res, error) {
  const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (status >= 500) console.error('[nPanel Backups]', error);
  res.status(status).json({ success: false, message: error.message || 'Backup request failed', code: error.code || 'BACKUP_ERROR' });
}

router.get('/overview', async (req, res) => {
  try {
    res.json({ success: true, overview: await backups.overview() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/archives', async (req, res) => {
  try {
    res.json({ success: true, archives: await backups.scanArchives(), directory: backups.BACKUP_ROOT });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/create', requireSameOrigin, async (req, res) => {
  try {
    const job = await backups.createBackupJob(req.body || {});
    res.status(202).json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/jobs/:id', (req, res) => {
  const job = backups.getJob(req.params.id);
  if (!job) return res.status(404).json({ success: false, message: 'Job not found' });
  res.json({ success: true, job });
});

router.get('/archives/:name/download', async (req, res) => {
  try {
    const file = backups.archivePath(req.params.name);
    await fs.promises.access(file);
    res.download(file, req.params.name);
  } catch (error) {
    if (error.code === 'ENOENT') return res.status(404).json({ success: false, message: 'Archive not found' });
    sendError(res, error);
  }
});

router.delete('/archives/:name', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await backups.deleteArchive(req.params.name) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/archives/upload', requireSameOrigin, upload.single('archive'), async (req, res) => {
  try {
    if (!req.file) throw new backups.BackupError('File arsip wajib diunggah', 400);
    const result = await backups.registerUploadedArchive(req.file.path, req.file.originalname);
    res.status(201).json({ success: true, result });
  } catch (error) {
    if (req.file && req.file.path) fs.promises.rm(req.file.path, { force: true }).catch(() => {});
    sendError(res, error);
  }
});

router.post('/archives/:name/restore', requireSameOrigin, async (req, res) => {
  try {
    const job = await backups.restoreArchive(req.params.name, req.body || {});
    res.status(202).json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/schedules', async (req, res) => {
  try {
    res.json({ success: true, schedules: await backups.listSchedules() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/schedules', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, schedule: await backups.saveSchedule(req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/schedules/:id', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await backups.deleteSchedule(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/schedules/:id/run', requireSameOrigin, async (req, res) => {
  try {
    res.status(202).json({ success: true, result: await backups.runSchedule(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/destinations', async (req, res) => {
  try {
    res.json({ success: true, destinations: await backups.listDestinations() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/destinations', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, destination: await backups.saveDestination(req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/destinations/:id/test', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await backups.testDestination(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/destinations/:id', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await backups.deleteDestination(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/settings', async (req, res) => {
  try {
    const overview = await backups.overview();
    res.json({ success: true, settings: { maxDiskPercent: overview.maxDiskPercent, localDir: overview.localDir, disk: overview.disk } });
  } catch (error) {
    sendError(res, error);
  }
});

router.put('/settings', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, settings: await backups.updateSettings(req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
