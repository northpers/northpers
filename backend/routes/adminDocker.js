'use strict';

const { requireSameOrigin: checkSameOrigin } = require('../utils/sameOrigin');
const express = require('express');
const { adminAuth } = require('./admin');
const docker = require('../services/dockerManager');

const router = express.Router();
router.use(adminAuth);

function requireSameOrigin(req, res, next) { return checkSameOrigin(req, res, next); }

function sendError(res, error) {
  const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (status >= 500) console.error('[Docker Manager]', error);
  res.status(status).json({
    success: false,
    message: error.message || 'Docker request failed',
    code: error.code || 'DOCKER_ERROR',
  });
}

router.get('/status', async (req, res) => {
  try {
    res.json({ success: true, status: await docker.status() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/engine/install', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.installEngine() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/containers', async (req, res) => {
  try {
    res.json({ success: true, containers: await docker.listContainers() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/containers/:id/logs', async (req, res) => {
  try {
    const log = await docker.containerLogs(req.params.id, req.query.tail);
    res.json({ success: true, log });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/containers/:id/inspect', async (req, res) => {
  try {
    res.json({ success: true, container: await docker.containerInspect(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/containers/run', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.runContainer(req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/containers/:id/:action(start|stop|restart|remove)', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.containerAction(req.params.id, req.params.action, req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/prune', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.systemPrune(req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/images', async (req, res) => {
  try {
    res.json({ success: true, images: await docker.listImages() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/images/pull', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.pullImage(req.body && req.body.image) });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/images/:id', requireSameOrigin, async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    res.json({ success: true, result: await docker.removeImage(req.params.id, force) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/volumes', async (req, res) => {
  try {
    res.json({ success: true, volumes: await docker.listVolumes() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/volumes', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.createVolume(req.body && req.body.name) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/volumes/prune', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.pruneVolumes() });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/volumes/:name', requireSameOrigin, async (req, res) => {
  try {
    const force = req.query.force === '1' || req.query.force === 'true';
    res.json({ success: true, result: await docker.removeVolume(req.params.name, force) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/networks', async (req, res) => {
  try {
    res.json({ success: true, networks: await docker.listNetworks() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/networks', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.createNetwork(req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/networks/:name', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.removeNetwork(req.params.name) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/stacks', async (req, res) => {
  try {
    res.json({ success: true, stacks: await docker.listStacks() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/stacks/templates', async (req, res) => {
  res.json({ success: true, templates: docker.getTemplates() });
});

router.get('/stacks/:name', async (req, res) => {
  try {
    res.json({ success: true, stack: await docker.getStack(req.params.name) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/stacks', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, stack: await docker.saveStack(req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/stacks/:name/:action(up|down|restart|pull)', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.stackAction(req.params.name, req.params.action) });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/stacks/:name', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await docker.deleteStack(req.params.name) });
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
