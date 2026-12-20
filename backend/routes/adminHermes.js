'use strict';

const { requireSameOrigin: checkSameOrigin } = require('../utils/sameOrigin');
const express = require('express');
const { adminAuth } = require('./admin');
const hermes = require('../services/npanelHermes');

const router = express.Router();
router.use(adminAuth);

function requireSameOrigin(req, res, next) { return checkSameOrigin(req, res, next); }

function sendError(res, error) {
  const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (status >= 500) console.error('[nPanel Hermes]', error);
  res.status(status).json({ success: false, message: error.message || 'Hermes request failed', code: error.code || 'HERMES_ERROR' });
}

router.get('/status', async (req, res) => {
  try { res.json({ success: true, status: await hermes.status() }); }
  catch (error) { sendError(res, error); }
});

router.post('/install', requireSameOrigin, async (req, res) => {
  try { res.status(202).json({ success: true, job: await hermes.install(req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

router.post('/update', requireSameOrigin, async (req, res) => {
  try { res.status(202).json({ success: true, job: await hermes.update() }); }
  catch (error) { sendError(res, error); }
});

router.post('/doctor', requireSameOrigin, async (req, res) => {
  try { res.status(202).json({ success: true, job: await hermes.doctor() }); }
  catch (error) { sendError(res, error); }
});

router.get('/jobs/:id', (req, res) => {
  const job = hermes.getJob(req.params.id);
  if (!job) return res.status(404).json({ success: false, message: 'Job not found' });
  res.json({ success: true, job });
});

router.get('/config', async (req, res) => {
  try { res.json({ success: true, config: await hermes.configGet() }); }
  catch (error) { sendError(res, error); }
});

router.put('/config', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, result: await hermes.configSave(req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

router.post('/config/check', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, result: await hermes.configCheck() }); }
  catch (error) { sendError(res, error); }
});

router.post('/config/raw', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, config: await hermes.configRawSave(req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

router.get('/gateway', async (req, res) => {
  try {
    const [gateway, channels] = await Promise.all([hermes.gatewayStatus(), hermes.channels()]);
    res.json({ success: true, gateway, channels });
  } catch (error) { sendError(res, error); }
});

router.post('/gateway/:action', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, result: await hermes.gatewayAction(req.params.action) }); }
  catch (error) { sendError(res, error); }
});

router.get('/gateway/logs', async (req, res) => {
  try { res.json({ success: true, result: await hermes.gatewayLogs() }); }
  catch (error) { sendError(res, error); }
});

router.put('/gateway/:id', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, channels: await hermes.channelSave(req.params.id, req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

router.get('/soul', async (req, res) => {
  try { res.json({ success: true, soul: await hermes.soulGet() }); }
  catch (error) { sendError(res, error); }
});

router.put('/soul', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, soul: await hermes.soulSave(req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

router.get('/skills', async (req, res) => {
  try { res.json({ success: true, skills: await hermes.skillsList() }); }
  catch (error) { sendError(res, error); }
});

router.get('/skills/:id', async (req, res) => {
  try { res.json({ success: true, skill: await hermes.skillInspect(req.params.id) }); }
  catch (error) { sendError(res, error); }
});

router.post('/skills', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, skill: await hermes.skillCreate(req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

router.post('/skills/:id/toggle', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, result: await hermes.skillToggle(req.params.id, !!(req.body && req.body.enabled)) }); }
  catch (error) { sendError(res, error); }
});

router.delete('/skills/:id', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, result: await hermes.skillDelete(req.params.id) }); }
  catch (error) { sendError(res, error); }
});

router.get('/memory', async (req, res) => {
  try { res.json({ success: true, items: await hermes.memory() }); }
  catch (error) { sendError(res, error); }
});

router.get('/tools', async (req, res) => {
  try { res.json({ success: true, tools: await hermes.tools() }); }
  catch (error) { sendError(res, error); }
});

router.post('/tools/:id', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, tools: await hermes.toolUpdate(req.params.id, req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

router.get('/mcp', async (req, res) => {
  try { res.json({ success: true, servers: await hermes.mcpList() }); }
  catch (error) { sendError(res, error); }
});

router.post('/mcp', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, servers: await hermes.mcpAdd(req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

router.post('/mcp/:id/toggle', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, servers: await hermes.mcpToggle(req.params.id, !!(req.body && req.body.enabled)) }); }
  catch (error) { sendError(res, error); }
});

router.delete('/mcp/:id', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, servers: await hermes.mcpDelete(req.params.id) }); }
  catch (error) { sendError(res, error); }
});

router.get('/cron', async (req, res) => {
  try { res.json({ success: true, automations: await hermes.cronList() }); }
  catch (error) { sendError(res, error); }
});

router.post('/cron', requireSameOrigin, async (req, res) => {
  try { res.status(201).json({ success: true, automations: await hermes.cronAdd(req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

router.post('/cron/:id/toggle', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, automations: await hermes.cronToggle(req.params.id, !!(req.body && req.body.enabled)) }); }
  catch (error) { sendError(res, error); }
});

router.delete('/cron/:id', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, automations: await hermes.cronDelete(req.params.id) }); }
  catch (error) { sendError(res, error); }
});

router.get('/sessions', async (req, res) => {
  try { res.json({ success: true, sessions: await hermes.sessions() }); }
  catch (error) { sendError(res, error); }
});

router.post('/sessions/launch', requireSameOrigin, async (req, res) => {
  try { res.json({ success: true, launch: await hermes.launch(req.body || {}) }); }
  catch (error) { sendError(res, error); }
});

module.exports = router;
