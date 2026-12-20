'use strict';

const { requireSameOrigin: checkSameOrigin } = require('../utils/sameOrigin');
const express = require('express');
const { adminAuth } = require('./admin');
const agents = require('../services/npanelAgents');

const router = express.Router();
router.use(adminAuth);

function requireSameOrigin(req, res, next) { return checkSameOrigin(req, res, next); }

function sendError(res, error) {
  const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (status >= 500) console.error('[nPanel Agent]', error);
  res.status(status).json({ success: false, message: error.message || 'Agent request failed', code: error.code || 'AGENT_ERROR' });
}

router.get('/catalog', async (req, res) => {
  try {
    res.json({ success: true, agents: await agents.catalog() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/agents/:id/install', requireSameOrigin, async (req, res) => {
  try {
    res.status(202).json({ success: true, job: await agents.installAgent(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/agents/:id/update', requireSameOrigin, async (req, res) => {
  try {
    res.status(202).json({ success: true, job: await agents.updateAgent(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/agents/:id/uninstall', requireSameOrigin, async (req, res) => {
  try {
    res.status(202).json({ success: true, job: await agents.uninstallAgent(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/jobs/:id', (req, res) => {
  const job = agents.getJob(req.params.id);
  if (!job) return res.status(404).json({ success: false, message: 'Job not found' });
  res.json({ success: true, job });
});

router.post('/agents/:id/launch', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, launch: await agents.launchAgent(req.params.id, req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/agents/:id/run', requireSameOrigin, async (req, res) => {
  try {
    res.status(202).json({ success: true, job: await agents.runAgentTask(req.params.id, req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/providers', async (req, res) => {
  try {
    res.json({ success: true, providers: await agents.listProviders() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/providers/:id', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, provider: await agents.saveProvider(req.params.id, req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/providers/:id/test', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await agents.testProvider(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/providers/:id', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await agents.deleteProvider(req.params.id) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/config', async (req, res) => {
  try {
    res.json({ success: true, configs: await agents.listAgentConfigs() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/config/:id', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, config: await agents.saveAgentConfig(req.params.id, req.body || {}) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/mcp', async (req, res) => {
  try {
    res.json({ success: true, servers: await agents.listMcp() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/mcp/:id/toggle', requireSameOrigin, async (req, res) => {
  try {
    res.json({ success: true, result: await agents.toggleMcp(req.params.id, !!(req.body && req.body.enabled)) });
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
