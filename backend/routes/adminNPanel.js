'use strict';

const express = require('express');
const dns = require('dns').promises;
const path = require('path');
const os = require('os');
const fs = require('fs');
const fsp = require('fs').promises;
const fspConstants = require('fs').constants;
const { execFile, spawn } = require('child_process');
const db = require('../config/db');
const { adminAuth } = require('./admin');
const { inspectCloudflared, installCloudflared } = require('../services/northpersNPanelTunnel');
const npanelOps = require('../services/northpersNPanelOps');
const npanelApps = require('../services/northpersNPanelApps');
const npanelGitcorn = require('../services/northpersNPanelGitcorn');
const { runMcpTool } = require('../services/pranalaMcpServer');
const { injectPranalaIdentity } = require('../services/pranalaIdentity');
const {
  normalizeDomain,
  normalizeDomainPayload,
  normalizeDnsRecordPayload,
  normalizeSubdomainPayload,
  normalizeCloudflareRecord,
  cloudflareRequest,
  getCloudflareToken,
  listCloudflareZones,
  verifyCloudflareToken,
} = require('../services/northpersNPanel');

const router = express.Router();
router.use(adminAuth);

function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

const { requireSameOrigin } = require('../utils/sameOrigin');

let NPANEL_BACKEND_PKG = {};
try { NPANEL_BACKEND_PKG = require('../package.json'); } catch (_) {}
function npanelVersionInfo() {
  const npanelVersion = String(NPANEL_BACKEND_PKG.version || process.env.NPANEL_VERSION || '0.0.0');
  const pranalaVersion = String(process.env.NPANEL_PRANALA_VERSION || '1.10 · 25B');
  return { npanelVersion, pranalaVersion, nodeVersion: process.version };
}

function sendError(res, error) {
  const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (status >= 500) console.error('[Northpers nPanel]', error);
  res.status(status).json({
    success: false,
    message: error.message || 'Northpers nPanel request failed',
    code: error.code || 'NPANEL_ERROR',
  });
}

async function logActivity(connection, req, {
  domainId = null,
  action,
  previousValue = null,
  newValue = null,
  executionStatus = 'success',
  errorMessage = null,
}) {
  await connection.execute(
    `INSERT INTO domain_activity_logs
      (domain_id, admin_id, admin_username, action, previous_value, new_value, execution_status, error_message, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      domainId,
      req.user?.id || null,
      req.user?.username || '',
      action,
      previousValue === null ? null : JSON.stringify(previousValue),
      newValue === null ? null : JSON.stringify(newValue),
      executionStatus,
      errorMessage,
      String(req.ip || '').slice(0, 45),
    ],
  );
}

async function recordFailedAction(req, action, error, domainId = null) {
  try {
    await db.execute(
      `INSERT INTO domain_activity_logs
        (domain_id, admin_id, admin_username, action, execution_status, error_message, ip_address)
       VALUES (?, ?, ?, ?, 'failed', ?, ?)`,
      [
        domainId,
        req.user?.id || null,
        req.user?.username || '',
        action,
        String(error.message || 'Operation failed').slice(0, 2000),
        String(req.ip || '').slice(0, 45),
      ],
    );
  } catch (logError) {
    console.error('[Northpers nPanel] Failed to record operation failure:', logError.message);
  }
}

async function recordSystemAction(req, action, newValue = null) {
  try {
    await db.execute(
      `INSERT INTO domain_activity_logs
        (domain_id, admin_id, admin_username, action, new_value, execution_status, ip_address)
       VALUES (NULL, ?, ?, ?, ?, 'success', ?)`,
      [
        req.user?.id || null,
        req.user?.username || '',
        action,
        newValue === null ? null : JSON.stringify(newValue).slice(0, 60000),
        String(req.ip || '').slice(0, 45),
      ],
    );
  } catch (logError) {
    console.error('[Northpers nPanel] Failed to record system action:', logError.message);
  }
}

async function withTransaction(work) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getDomainZone(domainId) {
  const [rows] = await db.execute(
    `SELECT id, domain, cloudflare_zone_id FROM domains WHERE id = ?`,
    [domainId],
  );
  if (!rows.length) {
    const error = new Error('Domain not found');
    error.statusCode = 404;
    throw error;
  }
  if (!rows[0].cloudflare_zone_id) {
    const error = new Error('Select a Cloudflare Zone for this domain before managing DNS records.');
    error.statusCode = 409;
    throw error;
  }

  const zoneResponse = await cloudflareRequest(`/zones/${encodeURIComponent(rows[0].cloudflare_zone_id)}`);
  const zone = zoneResponse.result;
  if (!zone || typeof zone.name !== 'string') {
    const error = new Error('Cloudflare returned incomplete Zone details');
    error.statusCode = 502;
    throw error;
  }
  if (rows[0].domain !== zone.name) {
    const error = new Error(`DNS Manager requires the domain's apex Cloudflare Zone (${rows[0].domain}); zone ${zone.name} is not an exact match.`);
    error.statusCode = 409;
    throw error;
  }
  return { domain: rows[0], zone };
}

function cloudflareDnsPath(zoneId, recordId) {
  const base = `/zones/${encodeURIComponent(zoneId)}/dns_records`;
  return recordId ? `${base}/${encodeURIComponent(recordId)}` : base;
}

function toCloudflareDnsPayload(record) {
  const payload = {
    type: record.type,
    name: record.name,
    content: record.content,
    ttl: record.ttl,
    proxied: record.proxied,
  };
  if (record.priority !== null && record.priority !== undefined) payload.priority = record.priority;
  if (record.data !== null && record.data !== undefined) payload.data = record.data;
  if (record.comment !== undefined) payload.comment = record.comment || '';
  return payload;
}

let cachedServerPublicIp = process.env.SERVER_PUBLIC_IP || '';
let cachedServerIpAt = 0;
async function getServerPublicIp() {
  if (cachedServerPublicIp && Date.now() - cachedServerIpAt < 10 * 60 * 1000) {
    return cachedServerPublicIp;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const resp = await fetch('https://api.ipify.org', { signal: controller.signal });
    clearTimeout(timer);
    if (resp.ok) {
      const ip = (await resp.text()).trim();
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
        cachedServerPublicIp = ip;
        cachedServerIpAt = Date.now();
        return ip;
      }
    }
  } catch (_) {}
  return cachedServerPublicIp || '';
}

function toStoredDnsRecord(record, domainId) {
  const normalized = normalizeCloudflareRecord(record);
  return {
    ...normalized,
    domain_id: domainId,
    cloudflare_modified_on: normalized.cloudflare_modified_on
      ? new Date(normalized.cloudflare_modified_on)
      : null,
  };
}

async function persistCloudflareDnsRecord(connection, domainId, record) {
  const stored = toStoredDnsRecord(record, domainId);
  await connection.execute(
    `INSERT INTO dns_records
      (domain_id, cloudflare_record_id, type, name, content, ttl, proxied, priority,
       record_data, sync_status, cloudflare_modified_on, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'synchronized', ?, CURRENT_TIMESTAMP)
     ON DUPLICATE KEY UPDATE
       domain_id = VALUES(domain_id),
       type = VALUES(type),
       name = VALUES(name),
       content = VALUES(content),
       ttl = VALUES(ttl),
       proxied = VALUES(proxied),
       priority = VALUES(priority),
       record_data = VALUES(record_data),
       sync_status = 'synchronized',
       cloudflare_modified_on = VALUES(cloudflare_modified_on),
       synced_at = CURRENT_TIMESTAMP`,
    [
      stored.domain_id,
      stored.cloudflare_record_id,
      stored.type,
      stored.name,
      stored.content,
      stored.ttl,
      stored.proxied ? 1 : 0,
      stored.priority,
      stored.data === null ? null : JSON.stringify(stored.data),
      Number.isNaN(stored.cloudflare_modified_on?.getTime()) ? null : stored.cloudflare_modified_on,
    ],
  );
}

async function fetchCloudflareDnsRecords(zoneId) {
  const records = [];
  let page = 1;
  let totalPages = 1;
  do {
    const response = await cloudflareRequest(
      `${cloudflareDnsPath(zoneId)}?per_page=100&page=${page}`,
    );
    if (!Array.isArray(response.result)) {
      const error = new Error('Cloudflare returned an incomplete DNS record list');
      error.statusCode = 502;
      throw error;
    }
    records.push(...response.result);
    totalPages = Number(response.result_info?.total_pages) || 1;
    if (totalPages > 100) {
      const error = new Error('Cloudflare zone contains too many DNS records for a single sync; use paginated filtering.');
      error.statusCode = 413;
      throw error;
    }
    page += 1;
  } while (page <= totalPages);
  return records;
}

async function syncDomainDns(domainId, records) {
  await withTransaction(async (connection) => {
    for (const record of records) {
      await persistCloudflareDnsRecord(connection, domainId, record);
    }
    const ids = records.map((record) => record.id);
    if (!ids.length) {
      await connection.execute(
        `UPDATE dns_records SET sync_status = 'missing_in_cloudflare', synced_at = CURRENT_TIMESTAMP
         WHERE domain_id = ?`,
        [domainId],
      );
    } else {
      const placeholders = ids.map(() => '?').join(', ');
      await connection.execute(
        `UPDATE dns_records SET sync_status = 'missing_in_cloudflare', synced_at = CURRENT_TIMESTAMP
         WHERE domain_id = ? AND cloudflare_record_id NOT IN (${placeholders})`,
        [domainId, ...ids],
      );
    }
    await connection.execute(
      `UPDATE subdomains s
       INNER JOIN dns_records d ON d.id = s.dns_record_id
       SET s.status = 'error'
       WHERE d.domain_id = ? AND d.sync_status = 'missing_in_cloudflare'
         AND s.status <> 'suspended'`,
      [domainId],
    );
  });
}

router.get('/domains/:id/dns', async (req, res) => {
  const domainId = parseId(req.params.id);
  if (!domainId) return res.status(400).json({ success: false, message: 'Invalid domain ID' });
  try {
    const { domain } = await getDomainZone(domainId);
    const cloudflareRecords = await fetchCloudflareDnsRecords(domain.cloudflare_zone_id);
    await syncDomainDns(domainId, cloudflareRecords);
    const [records] = await db.execute(
      `SELECT id, domain_id, cloudflare_record_id, type, name, content, ttl, proxied,
              priority, record_data, sync_status, cloudflare_modified_on, synced_at
       FROM dns_records WHERE domain_id = ? ORDER BY name, type, id`,
      [domainId],
    );
    const cfCommentById = new Map(
      cloudflareRecords.map((r) => [r.id, typeof r.comment === 'string' ? r.comment : '']),
    );
    const enrichedRecords = records.map((r) => ({
      ...r,
      comment: cfCommentById.get(r.cloudflare_record_id) || '',
    }));
    const serverIp = await getServerPublicIp();
    res.json({
      success: true,
      zone: { id: domain.cloudflare_zone_id, name: domain.domain },
      serverIp,
      records: enrichedRecords,
      unsupportedRecords: cloudflareRecords.filter((record) => !['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA', 'PTR'].includes(record.type))
        .map((record) => ({ id: record.id, name: record.name, type: record.type })),
    });
  } catch (error) {
    await recordFailedAction(req, 'dns.sync', error, domainId);
    sendError(res, error);
  }
});

router.post('/domains/:id/dns', requireSameOrigin, async (req, res) => {
  const domainId = parseId(req.params.id);
  if (!domainId) return res.status(400).json({ success: false, message: 'Invalid domain ID' });
  let createdRecordId = null;
  let zoneId = null;
  try {
    const { domain } = await getDomainZone(domainId);
    zoneId = domain.cloudflare_zone_id;
    const record = normalizeDnsRecordPayload(req.body, domain.domain);
    const response = await cloudflareRequest(cloudflareDnsPath(zoneId), {
      method: 'POST',
      body: toCloudflareDnsPayload(record),
    });
    createdRecordId = response.result?.id || null;
    if (!createdRecordId) {
      const error = new Error('Cloudflare created a DNS record but did not return its record ID');
      error.statusCode = 502;
      throw error;
    }

    await withTransaction(async (connection) => {
      await persistCloudflareDnsRecord(connection, domainId, response.result);
      await logActivity(connection, req, {
        domainId,
        action: 'dns.create',
        newValue: normalizeCloudflareRecord(response.result),
      });
    });
    res.status(201).json({
      success: true,
      record: normalizeCloudflareRecord(response.result),
      message: 'DNS record created in Cloudflare and synchronized to nPanel.',
    });
  } catch (error) {
    if (createdRecordId && zoneId) {
      try {
        await cloudflareRequest(cloudflareDnsPath(zoneId, createdRecordId), { method: 'DELETE' });
      } catch (rollbackError) {
        error.message = `${error.message}. Cloudflare rollback also failed: ${rollbackError.message}`;
        error.code = 'CLOUDFLARE_COMPENSATION_FAILED';
      }
    }
    await recordFailedAction(req, 'dns.create', error, domainId);
    sendError(res, error);
  }
});

router.put('/dns/:id', requireSameOrigin, async (req, res) => {
  const recordId = parseId(req.params.id);
  if (!recordId) return res.status(400).json({ success: false, message: 'Invalid DNS record ID' });
  let current = null;
  let zoneId = null;
  let zoneName = null;
  let updatedRecordId = null;
  try {
    const [rows] = await db.execute('SELECT * FROM dns_records WHERE id = ?', [recordId]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'DNS record not found' });
    current = rows[0];
    const { domain, zone } = await getDomainZone(current.domain_id);
    zoneId = domain.cloudflare_zone_id;
    zoneName = zone.name;
    if (current.sync_status !== 'synchronized') {
      const error = new Error('This DNS record no longer exists in Cloudflare. Refresh DNS records before editing.');
      error.statusCode = 409;
      throw error;
    }
    const normalizedData = typeof current.record_data === 'string'
      ? JSON.parse(current.record_data || 'null')
      : current.record_data;
    const record = normalizeDnsRecordPayload({
      type: current.type,
      name: current.name,
      content: current.content,
      ttl: current.ttl,
      proxied: Boolean(current.proxied),
      priority: current.priority,
      data: normalizedData,
      ...req.body,
    }, domain.domain);
    const response = await cloudflareRequest(
      cloudflareDnsPath(zoneId, current.cloudflare_record_id),
      { method: 'PUT', body: toCloudflareDnsPayload(record) },
    );
    updatedRecordId = response.result?.id || current.cloudflare_record_id;
    await withTransaction(async (connection) => {
      await persistCloudflareDnsRecord(connection, current.domain_id, response.result);
      await logActivity(connection, req, {
        domainId: current.domain_id,
        action: 'dns.update',
        previousValue: current,
        newValue: normalizeCloudflareRecord(response.result),
      });
    });
    res.json({
      success: true,
      record: normalizeCloudflareRecord(response.result),
      message: 'DNS record updated in Cloudflare and synchronized to nPanel.',
    });
  } catch (error) {
    if (current && zoneId && updatedRecordId) {
      try {
        const oldData = typeof current.record_data === 'string'
          ? JSON.parse(current.record_data || 'null')
          : current.record_data;
        const oldRecord = normalizeDnsRecordPayload({
          type: current.type,
          name: current.name,
          content: current.content,
          ttl: current.ttl,
          proxied: Boolean(current.proxied),
          priority: current.priority,
          data: oldData,
        }, zoneName);
        await cloudflareRequest(cloudflareDnsPath(zoneId, updatedRecordId), {
          method: 'PUT',
          body: toCloudflareDnsPayload(oldRecord),
        });
      } catch (rollbackError) {
        error.message = `${error.message}. Cloudflare rollback also failed: ${rollbackError.message}`;
        error.code = 'CLOUDFLARE_COMPENSATION_FAILED';
      }
    }
    await recordFailedAction(req, 'dns.update', error, current?.domain_id || null);
    sendError(res, error);
  }
});

router.delete('/dns/:id', requireSameOrigin, async (req, res) => {
  const recordId = parseId(req.params.id);
  if (!recordId) return res.status(400).json({ success: false, message: 'Invalid DNS record ID' });
  let current = null;
  let zoneId = null;
  let zoneName = null;
  let deleted = false;
  try {
    const [rows] = await db.execute('SELECT * FROM dns_records WHERE id = ?', [recordId]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'DNS record not found' });
    current = rows[0];
    const { domain, zone } = await getDomainZone(current.domain_id);
    zoneId = domain.cloudflare_zone_id;
    zoneName = zone.name;
    if (current.sync_status !== 'synchronized') {
      const error = new Error('This DNS record is already absent in Cloudflare. Refresh to synchronize its status.');
      error.statusCode = 409;
      throw error;
    }
    await cloudflareRequest(cloudflareDnsPath(zoneId, current.cloudflare_record_id), { method: 'DELETE' });
    deleted = true;
    await withTransaction(async (connection) => {
      await logActivity(connection, req, {
        domainId: current.domain_id,
        action: 'dns.delete',
        previousValue: current,
      });
      await connection.execute(
        `UPDATE subdomains SET status = 'error', updated_at = CURRENT_TIMESTAMP
         WHERE dns_record_id = ? AND status <> 'suspended'`,
        [recordId],
      );
      await connection.execute('DELETE FROM dns_records WHERE id = ?', [recordId]);
    });
    res.json({ success: true, message: 'DNS record deleted from Cloudflare and nPanel.' });
  } catch (error) {
    if (deleted && current && zoneId) {
      try {
        const oldData = typeof current.record_data === 'string'
          ? JSON.parse(current.record_data || 'null')
          : current.record_data;
        const restored = await cloudflareRequest(cloudflareDnsPath(zoneId), {
          method: 'POST',
          body: toCloudflareDnsPayload(normalizeDnsRecordPayload({
            type: current.type,
            name: current.name,
            content: current.content,
            ttl: current.ttl,
            proxied: Boolean(current.proxied),
            priority: current.priority,
            data: oldData,
          }, zoneName)),
        });
        if (restored.result?.id) {
          await db.execute(
            `UPDATE dns_records SET cloudflare_record_id = ?, sync_status = 'synchronized',
             synced_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [restored.result.id, recordId],
          );
        }
      } catch (rollbackError) {
        error.message = `${error.message}. Cloudflare rollback also failed: ${rollbackError.message}`;
        error.code = 'CLOUDFLARE_COMPENSATION_FAILED';
      }
    }
    await recordFailedAction(req, 'dns.delete', error, current?.domain_id || null);
    sendError(res, error);
  }
});

router.patch('/dns/:id/proxy', requireSameOrigin, async (req, res) => {
  const recordId = parseId(req.params.id);
  if (!recordId) return res.status(400).json({ success: false, message: 'Invalid DNS record ID' });
  try {
    const [rows] = await db.execute('SELECT * FROM dns_records WHERE id = ?', [recordId]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'DNS record not found' });
    const current = rows[0];
    if (!['A', 'AAAA', 'CNAME'].includes(current.type)) {
      return res.status(400).json({ success: false, message: `Proxy toggle is not supported for ${current.type} records.` });
    }
    const { domain } = await getDomainZone(current.domain_id);
    const nextProxied = req.body && typeof req.body.proxied === 'boolean'
      ? req.body.proxied
      : !Boolean(current.proxied);
    const response = await cloudflareRequest(
      cloudflareDnsPath(domain.cloudflare_zone_id, current.cloudflare_record_id),
      {
        method: 'PATCH',
        body: {
          proxied: nextProxied,
          ttl: nextProxied ? 1 : Number(current.ttl || 1),
        },
      },
    );
    await withTransaction(async (connection) => {
      await persistCloudflareDnsRecord(connection, current.domain_id, response.result);
      await logActivity(connection, req, {
        domainId: current.domain_id,
        action: 'dns.update',
        previousValue: current,
        newValue: normalizeCloudflareRecord(response.result),
      });
    });
    res.json({
      success: true,
      record: normalizeCloudflareRecord(response.result),
      message: `${current.name} is now ${nextProxied ? 'Proxied' : 'DNS Only'}.`,
    });
  } catch (error) {
    await recordFailedAction(req, 'dns.update', error, null);
    sendError(res, error);
  }
});

router.get('/dns/lookup', async (req, res) => {
  const rawName = typeof req.query.name === 'string' ? req.query.name.trim().replace(/\.$/, '') : '';
  const type = typeof req.query.type === 'string' ? req.query.type.trim().toUpperCase() : 'A';
  if (!rawName || rawName.length > 253) {
    return res.status(400).json({ success: false, message: 'Valid hostname is required' });
  }
  const allowedLookup = new Set(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA', 'PTR']);
  if (!allowedLookup.has(type)) {
    return res.status(400).json({ success: false, message: `Unsupported lookup type: ${type}` });
  }

  async function queryResolver(label, server) {
    const resolver = new dns.Resolver();
    resolver.setServers([server]);
    try {
      let result;
      if (type === 'A') result = await resolver.resolve4(rawName);
      else if (type === 'AAAA') result = await resolver.resolve6(rawName);
      else if (type === 'CNAME') result = await resolver.resolveCname(rawName);
      else if (type === 'MX') result = (await resolver.resolveMx(rawName)).map((m) => `${m.priority} ${m.exchange}`);
      else if (type === 'TXT') result = (await resolver.resolveTxt(rawName)).map((chunks) => chunks.join(''));
      else if (type === 'NS') result = await resolver.resolveNs(rawName);
      else if (type === 'SRV') result = (await resolver.resolveSrv(rawName)).map((s) => `${s.priority} ${s.weight} ${s.port} ${s.name}`);
      else if (type === 'CAA') result = (await resolver.resolveCaa(rawName)).map((c) => JSON.stringify(c));
      else if (type === 'PTR') result = await resolver.resolvePtr(rawName);
      return { label, server, status: 'resolved', answers: Array.isArray(result) ? result : [String(result)] };
    } catch (err) {
      return { label, server, status: 'not_found', answers: [], error: err.code || err.message };
    }
  }

  const resolvers = await Promise.all([
    queryResolver('Cloudflare (1.1.1.1)', '1.1.1.1'),
    queryResolver('Google (8.8.8.8)', '8.8.8.8'),
  ]);
  res.json({ success: true, name: rawName, type, resolvers });
});

router.get('/domains/:id/dns/export', async (req, res) => {
  const domainId = parseId(req.params.id);
  if (!domainId) return res.status(400).json({ success: false, message: 'Invalid domain ID' });
  try {
    const { domain } = await getDomainZone(domainId);
    const [records] = await db.execute(
      `SELECT type, name, content, ttl, priority FROM dns_records WHERE domain_id = ? ORDER BY type, name`,
      [domainId],
    );
    const lines = [
      `;; nPanel RFC 1035 BIND Zone Export for ${domain.domain}`,
      `$ORIGIN ${domain.domain}.`,
      `$TTL 300`,
    ];
    for (const r of records) {
      const ttl = Number(r.ttl) === 1 ? '300' : String(r.ttl || 300);
      const prio = (r.type === 'MX' || r.type === 'SRV') && r.priority !== null && r.priority !== undefined ? `${r.priority} ` : '';
      const val = r.type === 'TXT' ? `"${String(r.content || '').replace(/"/g, '\\"')}"` : (r.content || '');
      lines.push(`${r.name}.\t${ttl}\tIN\t${r.type}\t${prio}${val}`);
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${domain.domain}.zone.txt"`);
    res.send(`${lines.join('\n')}\n`);
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/domains/:id/dns/presets', requireSameOrigin, async (req, res) => {
  const domainId = parseId(req.params.id);
  if (!domainId) return res.status(400).json({ success: false, message: 'Invalid domain ID' });
  const preset = typeof req.body?.preset === 'string' ? req.body.preset.trim() : '';
  try {
    const { domain } = await getDomainZone(domainId);
    const zoneId = domain.cloudflare_zone_id;
    const root = domain.domain;
    let items = [];
    if (preset === 'google_workspace_mx') {
      items = [
        { type: 'MX', name: '@', content: 'aspmx.l.google.com', priority: 1, ttl: 1, proxied: false, comment: 'Google Workspace MX' },
        { type: 'MX', name: '@', content: 'alt1.aspmx.l.google.com', priority: 5, ttl: 1, proxied: false, comment: 'Google Workspace MX' },
        { type: 'MX', name: '@', content: 'alt2.aspmx.l.google.com', priority: 5, ttl: 1, proxied: false, comment: 'Google Workspace MX' },
        { type: 'MX', name: '@', content: 'alt3.aspmx.l.google.com', priority: 10, ttl: 1, proxied: false, comment: 'Google Workspace MX' },
        { type: 'MX', name: '@', content: 'alt4.aspmx.l.google.com', priority: 10, ttl: 1, proxied: false, comment: 'Google Workspace MX' },
      ];
    } else if (preset === 'email_security_suite') {
      items = [
        { type: 'MX', name: '@', content: `mail.${root}`, priority: 10, ttl: 1, proxied: false, comment: 'Email Security Suite MX' },
        { type: 'TXT', name: '@', content: 'v=spf1 a mx ~all', ttl: 1, proxied: false, comment: 'Email Security Suite SPF' },
        { type: 'TXT', name: '_dmarc', content: `v=DMARC1; p=quarantine; rua=mailto:postmaster@${root}`, ttl: 1, proxied: false, comment: 'Email Security Suite DMARC' },
      ];
    } else if (preset === 'cloudflare_tunnel') {
      const tunnelId = typeof req.body?.tunnelId === 'string' ? req.body.tunnelId.trim() : '';
      const sub = typeof req.body?.subdomain === 'string' ? req.body.subdomain.trim() : '@';
      if (!tunnelId) return res.status(400).json({ success: false, message: 'Tunnel ID is required for Cloudflare Tunnel preset' });
      items = [
        { type: 'CNAME', name: sub, content: `${tunnelId}.cfargotunnel.com`, ttl: 1, proxied: true, comment: 'Cloudflare Tunnel Ingress' },
      ];
    } else {
      return res.status(400).json({ success: false, message: 'Unknown DNS preset' });
    }

    const created = [];
    const skipped = [];
    for (const item of items) {
      try {
        const record = normalizeDnsRecordPayload(item, root);
        const cfRes = await cloudflareRequest(cloudflareDnsPath(zoneId), {
          method: 'POST',
          body: toCloudflareDnsPayload(record),
        });
        if (cfRes.result?.id) {
          await withTransaction(async (connection) => {
            await persistCloudflareDnsRecord(connection, domainId, cfRes.result);
            await logActivity(connection, req, {
              domainId,
              action: 'dns.create',
              newValue: normalizeCloudflareRecord(cfRes.result),
            });
          });
          created.push(`${record.type} ${record.name}`);
        }
      } catch (err) {
        skipped.push(`${item.type} ${item.name}: ${err.message}`);
      }
    }
    res.json({
      success: true,
      created,
      skipped,
      message: `Preset applied: ${created.length} created${skipped.length ? `, ${skipped.length} skipped` : ''}.`,
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/domains/:id/dns/audit', async (req, res) => {
  const domainId = parseId(req.params.id);
  if (!domainId) return res.status(400).json({ success: false, message: 'Invalid domain ID' });
  try {
    const [logs] = await db.execute(
      `SELECT id, domain_id, admin_username, action, previous_value, new_value,
              execution_status, error_message, ip_address, created_at
       FROM domain_activity_logs
       WHERE domain_id = ? AND action LIKE 'dns.%'
       ORDER BY created_at DESC, id DESC
       LIMIT 25`,
      [domainId],
    );
    res.json({ success: true, logs });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/dns/audit/revert/:logId', requireSameOrigin, async (req, res) => {
  const logId = parseId(req.params.logId);
  if (!logId) return res.status(400).json({ success: false, message: 'Invalid audit log ID' });
  try {
    const [rows] = await db.execute('SELECT * FROM domain_activity_logs WHERE id = ?', [logId]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Audit log entry not found' });
    const entry = rows[0];
    if (!entry.domain_id || entry.execution_status !== 'success') {
      return res.status(400).json({ success: false, message: 'Only successful domain DNS changes can be reverted' });
    }
    const { domain } = await getDomainZone(entry.domain_id);
    const zoneId = domain.cloudflare_zone_id;
    const prev = entry.previous_value ? JSON.parse(entry.previous_value) : null;
    const next = entry.new_value ? JSON.parse(entry.new_value) : null;

    if (entry.action === 'dns.create' && next?.cloudflare_record_id) {
      await cloudflareRequest(cloudflareDnsPath(zoneId, next.cloudflare_record_id), { method: 'DELETE' });
      await withTransaction(async (connection) => {
        await connection.execute('DELETE FROM dns_records WHERE cloudflare_record_id = ?', [next.cloudflare_record_id]);
        await logActivity(connection, req, { domainId: entry.domain_id, action: 'dns.revert', previousValue: next });
      });
    } else if (entry.action === 'dns.update' && prev?.cloudflare_record_id) {
      const oldData = typeof prev.record_data === 'string' ? JSON.parse(prev.record_data || 'null') : (prev.data || prev.record_data || null);
      const restoredPayload = normalizeDnsRecordPayload({
        type: prev.type,
        name: prev.name,
        content: prev.content,
        ttl: prev.ttl,
        proxied: Boolean(prev.proxied),
        priority: prev.priority,
        data: oldData,
      }, domain.domain);
      const cfRes = await cloudflareRequest(cloudflareDnsPath(zoneId, prev.cloudflare_record_id), {
        method: 'PUT',
        body: toCloudflareDnsPayload(restoredPayload),
      });
      await withTransaction(async (connection) => {
        await persistCloudflareDnsRecord(connection, entry.domain_id, cfRes.result);
        await logActivity(connection, req, {
          domainId: entry.domain_id,
          action: 'dns.revert',
          previousValue: next,
          newValue: normalizeCloudflareRecord(cfRes.result),
        });
      });
    } else if (entry.action === 'dns.delete' && prev) {
      const oldData = typeof prev.record_data === 'string' ? JSON.parse(prev.record_data || 'null') : (prev.data || prev.record_data || null);
      const recreatePayload = normalizeDnsRecordPayload({
        type: prev.type,
        name: prev.name,
        content: prev.content,
        ttl: prev.ttl,
        proxied: Boolean(prev.proxied),
        priority: prev.priority,
        data: oldData,
      }, domain.domain);
      const cfRes = await cloudflareRequest(cloudflareDnsPath(zoneId), {
        method: 'POST',
        body: toCloudflareDnsPayload(recreatePayload),
      });
      await withTransaction(async (connection) => {
        await persistCloudflareDnsRecord(connection, entry.domain_id, cfRes.result);
        await logActivity(connection, req, {
          domainId: entry.domain_id,
          action: 'dns.revert',
          newValue: normalizeCloudflareRecord(cfRes.result),
        });
      });
    } else {
      return res.status(400).json({ success: false, message: 'This log entry cannot be reverted automatically' });
    }
    res.json({ success: true, message: `Reverted ${entry.action} (#${logId}) in Cloudflare.` });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/domains/:id/subdomains', async (req, res) => {
  const domainId = parseId(req.params.id);
  if (!domainId) return res.status(400).json({ success: false, message: 'Invalid domain ID' });
  try {
    const [domainRows] = await db.execute(
      'SELECT id, domain, cloudflare_zone_id FROM domains WHERE id = ?',
      [domainId],
    );
    if (!domainRows.length) return res.status(404).json({ success: false, message: 'Domain not found' });
    const [subdomains] = await db.execute(
      `SELECT s.id, s.domain_id, s.dns_record_id, s.hostname, s.application_port,
              s.target_service, s.ssl_mode, s.status, s.created_at, s.updated_at,
              d.cloudflare_record_id, d.type, d.content, d.ttl, d.proxied,
              d.sync_status, d.record_data
       FROM subdomains s
       LEFT JOIN dns_records d ON d.id = s.dns_record_id
       WHERE s.domain_id = ? ORDER BY s.hostname`,
      [domainId],
    );
    res.json({
      success: true,
      domain: domainRows[0],
      subdomains,
      message: 'Subdomain manager changes Cloudflare DNS only; it does not configure tunnel routes, hosting processes, or SSL certificates.',
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/domains/:id/subdomains', requireSameOrigin, async (req, res) => {
  const domainId = parseId(req.params.id);
  if (!domainId) return res.status(400).json({ success: false, message: 'Invalid domain ID' });
  let zoneId = null;
  let createdRecordId = null;
  try {
    const { domain } = await getDomainZone(domainId);
    zoneId = domain.cloudflare_zone_id;
    const subdomain = normalizeSubdomainPayload(req.body, domain.domain);
    const response = await cloudflareRequest(cloudflareDnsPath(zoneId), {
      method: 'POST',
      body: toCloudflareDnsPayload(subdomain.record),
    });
    createdRecordId = response.result?.id || null;
    if (!createdRecordId) {
      const error = new Error('Cloudflare created a DNS record but did not return its record ID');
      error.statusCode = 502;
      throw error;
    }

    const subdomainId = await withTransaction(async (connection) => {
      await persistCloudflareDnsRecord(connection, domainId, response.result);
      const [dnsRows] = await connection.execute(
        'SELECT id FROM dns_records WHERE cloudflare_record_id = ?',
        [createdRecordId],
      );
      const [insert] = await connection.execute(
        `INSERT INTO subdomains
          (domain_id, dns_record_id, hostname, application_port, target_service, ssl_mode, status)
         VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
        [
          domainId,
          dnsRows[0].id,
          subdomain.hostname,
          subdomain.application_port,
          subdomain.target_service,
          subdomain.ssl_mode,
        ],
      );
      await logActivity(connection, req, {
        domainId,
        action: 'subdomain.create',
        newValue: { ...subdomain, status: 'pending' },
      });
      return insert.insertId;
    });
    res.status(201).json({
      success: true,
      id: subdomainId,
      record: normalizeCloudflareRecord(response.result),
      message: 'Subdomain metadata and Cloudflare DNS record created. Tunnel, hosting, and SSL are not configured.',
    });
  } catch (error) {
    if (createdRecordId && zoneId) {
      try {
        await cloudflareRequest(cloudflareDnsPath(zoneId, createdRecordId), { method: 'DELETE' });
      } catch (rollbackError) {
        error.message = `${error.message}. Cloudflare rollback also failed: ${rollbackError.message}`;
        error.code = 'CLOUDFLARE_COMPENSATION_FAILED';
      }
    }
    if (error.code === 'ER_DUP_ENTRY') {
      error.statusCode = 409;
      error.message = 'This subdomain or Cloudflare DNS record is already managed';
    }
    await recordFailedAction(req, 'subdomain.create', error, domainId);
    sendError(res, error);
  }
});

router.put('/subdomains/:id', requireSameOrigin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid subdomain ID' });
  let current = null;
  let zoneId = null;
  let zoneName = null;
  let updatedRecordId = null;
  try {
    const [rows] = await db.execute(
      `SELECT s.*, d.cloudflare_record_id, d.type, d.name AS record_name,
              d.content, d.ttl, d.proxied, d.priority, d.record_data, d.sync_status
       FROM subdomains s
       LEFT JOIN dns_records d ON d.id = s.dns_record_id
       WHERE s.id = ?`,
      [id],
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Subdomain not found' });
    current = rows[0];
    if (!current.cloudflare_record_id || current.sync_status !== 'synchronized') {
      const error = new Error('This subdomain has no synchronized Cloudflare DNS record. Refresh and verify before editing.');
      error.statusCode = 409;
      throw error;
    }
    const { domain, zone } = await getDomainZone(current.domain_id);
    zoneId = domain.cloudflare_zone_id;
    zoneName = zone.name;
    const subdomain = normalizeSubdomainPayload({
      hostname: req.body.hostname === undefined ? current.hostname : req.body.hostname,
      type: req.body.type === undefined ? current.type : req.body.type,
      content: req.body.content === undefined ? current.content : req.body.content,
      ttl: req.body.ttl === undefined ? current.ttl : req.body.ttl,
      proxied: req.body.proxied === undefined ? Boolean(current.proxied) : req.body.proxied,
      application_port: req.body.application_port === undefined ? current.application_port : req.body.application_port,
      target_service: req.body.target_service === undefined ? current.target_service : req.body.target_service,
      ssl_mode: req.body.ssl_mode === undefined ? current.ssl_mode : req.body.ssl_mode,
    }, domain.domain);
    const response = await cloudflareRequest(
      cloudflareDnsPath(zoneId, current.cloudflare_record_id),
      { method: 'PUT', body: toCloudflareDnsPayload(subdomain.record) },
    );
    updatedRecordId = response.result?.id || current.cloudflare_record_id;
    await withTransaction(async (connection) => {
      await persistCloudflareDnsRecord(connection, current.domain_id, response.result);
      await connection.execute(
        `UPDATE subdomains SET dns_record_id = (
           SELECT id FROM dns_records WHERE cloudflare_record_id = ?
         ), hostname = ?, application_port = ?, target_service = ?, ssl_mode = ?,
         status = 'pending', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [
          updatedRecordId,
          subdomain.hostname,
          subdomain.application_port,
          subdomain.target_service,
          subdomain.ssl_mode,
          id,
        ],
      );
      await logActivity(connection, req, {
        domainId: current.domain_id,
        action: 'subdomain.update',
        previousValue: current,
        newValue: { ...subdomain, status: 'pending' },
      });
    });
    res.json({
      success: true,
      record: normalizeCloudflareRecord(response.result),
      message: 'Subdomain and Cloudflare DNS updated. Verify the record before marking it active.',
    });
  } catch (error) {
    if (current && zoneId && updatedRecordId) {
      try {
        const oldData = typeof current.record_data === 'string'
          ? JSON.parse(current.record_data || 'null')
          : current.record_data;
        const oldRecord = normalizeDnsRecordPayload({
          type: current.type,
          name: current.record_name,
          content: current.content,
          ttl: current.ttl,
          proxied: Boolean(current.proxied),
          priority: current.priority,
          data: oldData,
        }, zoneName);
        await cloudflareRequest(cloudflareDnsPath(zoneId, updatedRecordId), {
          method: 'PUT',
          body: toCloudflareDnsPayload(oldRecord),
        });
      } catch (rollbackError) {
        error.message = `${error.message}. Cloudflare rollback also failed: ${rollbackError.message}`;
        error.code = 'CLOUDFLARE_COMPENSATION_FAILED';
      }
    }
    if (error.code === 'ER_DUP_ENTRY') {
      error.statusCode = 409;
      error.message = 'This subdomain or Cloudflare DNS record is already managed';
    }
    await recordFailedAction(req, 'subdomain.update', error, current?.domain_id || null);
    sendError(res, error);
  }
});

router.post('/subdomains/:id/verify', requireSameOrigin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid subdomain ID' });
  let domainId = null;
  try {
    const [rows] = await db.execute(
      `SELECT s.*, d.cloudflare_record_id, d.type, d.name AS record_name,
              d.content, d.ttl, d.proxied, d.priority, d.record_data
       FROM subdomains s
       LEFT JOIN dns_records d ON d.id = s.dns_record_id
       WHERE s.id = ?`,
      [id],
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Subdomain not found' });
    const current = rows[0];
    domainId = current.domain_id;
    if (!current.cloudflare_record_id) {
      return res.status(409).json({ success: false, message: 'No Cloudflare DNS record is linked to this subdomain.' });
    }
    const { domain } = await getDomainZone(current.domain_id);
    const remote = await cloudflareRequest(
      cloudflareDnsPath(domain.cloudflare_zone_id, current.cloudflare_record_id),
    );
    const record = remote.result;
    const recordMatches = record && record.name === current.hostname && record.type === current.type;
    let propagated = false;
    if (recordMatches) {
      for (const resolve of [
        () => dns.resolve4(current.hostname),
        () => dns.resolve6(current.hostname),
        () => dns.resolveCname(current.hostname),
      ]) {
        try {
          if ((await resolve()).length) {
            propagated = true;
            break;
          }
        } catch (error) {
          if (!['ENODATA', 'ENOTFOUND', 'ESERVFAIL'].includes(error.code)) throw error;
        }
      }
    }
    const verified = Boolean(recordMatches && propagated);
    const nextStatus = verified
      ? (current.status === 'suspended' ? 'suspended' : 'active')
      : (current.status === 'suspended' ? 'suspended' : 'error');
    await withTransaction(async (connection) => {
      if (recordMatches) await persistCloudflareDnsRecord(connection, current.domain_id, record);
      await connection.execute(
        'UPDATE subdomains SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [nextStatus, id],
      );
      await logActivity(connection, req, {
        domainId: current.domain_id,
        action: 'subdomain.verify',
        previousValue: { status: current.status },
        newValue: {
          hostname: current.hostname,
          status: nextStatus,
          cloudflareRecord: recordMatches ? 'found' : 'missing',
          propagation: propagated ? 'resolved' : 'not_resolved',
        },
        executionStatus: verified ? 'success' : 'failed',
        errorMessage: verified ? null : 'Cloudflare record or public DNS propagation could not be verified',
      });
    });
    res.status(verified ? 200 : 409).json({
      success: verified,
      status: nextStatus,
      verification: {
        cloudflareRecord: recordMatches ? 'found' : 'missing',
        propagation: propagated ? 'resolved' : 'not_resolved',
      },
      message: verified
        ? 'Cloudflare record and public DNS propagation verified. Hosting/tunnel/SSL remain separate.'
        : 'Subdomain verification is incomplete. Check the Cloudflare record and public DNS propagation.',
    });
  } catch (error) {
    await recordFailedAction(req, 'subdomain.verify', error, domainId);
    sendError(res, error);
  }
});

router.delete('/subdomains/:id', requireSameOrigin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid subdomain ID' });
  let current = null;
  let zoneId = null;
  let zoneName = null;
  let deleted = false;
  try {
    const [rows] = await db.execute(
      `SELECT s.*, d.cloudflare_record_id, d.type, d.name AS record_name,
              d.content, d.ttl, d.proxied, d.priority, d.record_data, d.sync_status
       FROM subdomains s
       LEFT JOIN dns_records d ON d.id = s.dns_record_id
       WHERE s.id = ?`,
      [id],
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Subdomain not found' });
    current = rows[0];
    if (current.cloudflare_record_id && current.sync_status === 'synchronized') {
      const { domain, zone } = await getDomainZone(current.domain_id);
      zoneId = domain.cloudflare_zone_id;
      zoneName = zone.name;
      await cloudflareRequest(
        cloudflareDnsPath(zoneId, current.cloudflare_record_id),
        { method: 'DELETE' },
      );
      deleted = true;
    }
    await withTransaction(async (connection) => {
      await logActivity(connection, req, {
        domainId: current.domain_id,
        action: 'subdomain.delete',
        previousValue: current,
      });
      await connection.execute('DELETE FROM subdomains WHERE id = ?', [id]);
      await connection.execute('DELETE FROM dns_records WHERE id = ?', [current.dns_record_id]);
    });
    res.json({
      success: true,
      message: deleted
        ? 'Subdomain and its Cloudflare DNS record were deleted.'
        : 'Subdomain metadata and its local DNS mirror were deleted. No Cloudflare change was made because no synchronized linked record was available.',
    });
  } catch (error) {
    if (deleted && current && zoneId) {
      try {
        const oldData = typeof current.record_data === 'string'
          ? JSON.parse(current.record_data || 'null')
          : current.record_data;
        const restored = await cloudflareRequest(cloudflareDnsPath(zoneId), {
          method: 'POST',
          body: toCloudflareDnsPayload(normalizeDnsRecordPayload({
            type: current.type,
            name: current.record_name,
            content: current.content,
            ttl: current.ttl,
            proxied: Boolean(current.proxied),
            priority: current.priority,
            data: oldData,
          }, zoneName)),
        });
        if (restored.result?.id) {
          await db.execute(
            `UPDATE dns_records SET cloudflare_record_id = ?, sync_status = 'synchronized',
             synced_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [restored.result.id, current.dns_record_id],
          );
        }
      } catch (rollbackError) {
        error.message = `${error.message}. Cloudflare rollback also failed: ${rollbackError.message}`;
        error.code = 'CLOUDFLARE_COMPENSATION_FAILED';
      }
    }
    await recordFailedAction(req, 'subdomain.delete', error, current?.domain_id || null);
    sendError(res, error);
  }
});

router.get('/npanel/websites/summary', async (req, res) => {
  try {
    const [[totals]] = await db.execute(
      `SELECT
         COUNT(*) AS total,
         SUM(status = 'active') AS active,
         SUM(status = 'pending') AS pending,
         SUM(status = 'suspended') AS suspended,
         SUM(status = 'error') AS errored
       FROM domains`,
    );

    const [recent] = await db.execute(
      `SELECT id, domain, status, hosting_type, ssl_status, tunnel_status, dns_status, updated_at, created_at
       FROM domains
       ORDER BY updated_at DESC, id DESC
       LIMIT 5`,
    );

    res.json({
      success: true,
      summary: {
        total: Number(totals?.total || 0),
        active: Number(totals?.active || 0),
        pending: Number(totals?.pending || 0),
        suspended: Number(totals?.suspended || 0),
        error: Number(totals?.errored || 0),
        disk_used_bytes: null,
        disk_total_bytes: null,
        bandwidth_used_bytes: null,
        bandwidth_total_bytes: null,
        disk_note: 'Disk usage per-website belum dikonfigurasi (butuh integrasi quota/filesystem).',
        bandwidth_note: 'Bandwidth usage belum dikonfigurasi (butuh sumber metrik trafik/log).',
      },
      recent,
      generated_at: new Date().toISOString(),
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/domains', async (req, res) => {
  try {
    const [domains] = await db.execute(
      `SELECT id, domain, description, hosting_type, cloudflare_zone_id, dns_status,
              tunnel_status, ssl_mode, ssl_status, status, application_port,
              target_service, created_at, updated_at
       FROM domains ORDER BY created_at DESC, id DESC`,
    );
    res.json({ success: true, domains });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/domains', requireSameOrigin, async (req, res) => {
  try {
    const domain = normalizeDomainPayload(req.body);
    const result = await withTransaction(async (connection) => {
      const [insert] = await connection.execute(
        `INSERT INTO domains
          (domain, description, hosting_type, cloudflare_zone_id, ssl_mode, application_port, target_service)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          domain.domain,
          domain.description,
          domain.hosting_type,
          domain.cloudflare_zone_id,
          domain.ssl_mode,
          domain.application_port,
          domain.target_service,
        ],
      );
      await logActivity(connection, req, {
        domainId: insert.insertId,
        action: 'domain.create',
        newValue: domain,
      });
      return insert.insertId;
    });

    const [rows] = await db.execute(
      `SELECT id, domain, description, hosting_type, cloudflare_zone_id, dns_status,
              tunnel_status, ssl_mode, ssl_status, status, application_port,
              target_service, created_at, updated_at
       FROM domains WHERE id = ?`,
      [result],
    );
    res.status(201).json({
      success: true,
      domain: rows[0],
      message: 'Domain saved as pending verification. No DNS, tunnel, or server configuration was changed.',
    });
  } catch (error) {
    await recordFailedAction(req, 'domain.create', error);
    if (error.code === 'ER_DUP_ENTRY') {
      error.statusCode = 409;
      error.message = 'Domain already exists';
    }
    sendError(res, error);
  }
});

router.get('/domains/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid domain ID' });

  try {
    const [domains] = await db.execute(
      `SELECT id, domain, description, hosting_type, cloudflare_zone_id, dns_status,
              tunnel_status, ssl_mode, ssl_status, status, application_port,
              target_service, created_at, updated_at
       FROM domains WHERE id = ?`,
      [id],
    );
    if (!domains.length) return res.status(404).json({ success: false, message: 'Domain not found' });
    const [activity] = await db.execute(
      `SELECT id, admin_id, admin_username, action, previous_value, new_value,
              execution_status, error_message, ip_address, created_at
       FROM domain_activity_logs WHERE domain_id = ? ORDER BY created_at DESC LIMIT 50`,
      [id],
    );
    res.json({ success: true, domain: domains[0], activity });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/domains/:id/verify', requireSameOrigin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid domain ID' });

  try {
    const [rows] = await db.execute('SELECT * FROM domains WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Domain not found' });
    const domain = rows[0];
    if (!domain.cloudflare_zone_id) {
      await recordFailedAction(
        req,
        'domain.verify',
        new Error('Choose a Cloudflare Zone before verifying this domain.'),
        id,
      );
      return res.status(409).json({
        success: false,
        message: 'Choose a Cloudflare Zone before verifying this domain.',
      });
    }

    const zoneResult = await cloudflareRequest(`/zones/${encodeURIComponent(domain.cloudflare_zone_id)}`);
    const zone = zoneResult.result;
    const belongsToZone = domain.domain === zone.name || domain.domain.endsWith(`.${zone.name}`);
    if (!belongsToZone) {
      await recordFailedAction(
        req,
        'domain.verify',
        new Error(`Domain ${domain.domain} does not belong to Cloudflare zone ${zone.name}.`),
        id,
      );
      return res.status(409).json({
        success: false,
        message: `Domain ${domain.domain} does not belong to Cloudflare zone ${zone.name}.`,
        verification: { zone: 'mismatch', dns: 'not_checked' },
      });
    }

    const recordResult = await cloudflareRequest(
      `/zones/${encodeURIComponent(domain.cloudflare_zone_id)}/dns_records?name=${encodeURIComponent(domain.domain)}&per_page=100`,
    );
    const matchingRecords = (recordResult.result || []).filter((record) => record.name === domain.domain);
    let propagated = false;
    for (const resolve of [
      () => dns.resolve4(domain.domain),
      () => dns.resolve6(domain.domain),
      () => dns.resolveCname(domain.domain),
    ]) {
      try {
        const addresses = await resolve();
        if (addresses.length) {
          propagated = true;
          break;
        }
      } catch (error) {
        if (!['ENODATA', 'ENOTFOUND', 'ESERVFAIL'].includes(error.code)) throw error;
      }
    }
    const verified = zone.status === 'active' && matchingRecords.length > 0 && propagated;
    const nextStatus = verified ? 'active' : (domain.status === 'suspended' ? 'suspended' : 'pending');
    const verification = {
      zone: zone.status === 'active' ? 'active' : zone.status,
      dns: matchingRecords.length ? 'configured' : 'missing',
      propagation: propagated ? 'resolved' : 'not_resolved',
      recordsFound: matchingRecords.length,
    };

    await withTransaction(async (connection) => {
      await connection.execute(
        'UPDATE domains SET status = ?, dns_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [nextStatus, matchingRecords.length && propagated ? 'active' : 'pending', id],
      );
      await logActivity(connection, req, {
        domainId: id,
        action: 'domain.verify',
        previousValue: { status: domain.status, dns_status: domain.dns_status },
        newValue: {
          status: nextStatus,
          dns_status: matchingRecords.length && propagated ? 'active' : 'pending',
          verification,
        },
        executionStatus: verified ? 'success' : 'failed',
        errorMessage: verified ? null : 'Cloudflare zone is not active or no matching DNS record exists',
      });
    });

    res.status(verified ? 200 : 409).json({
      success: verified,
      domain: domain.domain,
      status: nextStatus,
      verification,
      message: verified
        ? 'Cloudflare zone and DNS record verified.'
        : 'Verification incomplete. Check the Cloudflare zone status and DNS records.',
    });
  } catch (error) {
    await recordFailedAction(req, 'domain.verify', error, id);
    sendError(res, error);
  }
});

router.put('/domains/:id', requireSameOrigin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid domain ID' });

  try {
    const patch = normalizeDomainPayload(req.body, { partial: true });
    if (!Object.keys(patch).length) {
      return res.status(400).json({ success: false, message: 'No supported domain fields were provided' });
    }
    if (patch.status === 'active') {
      return res.status(400).json({
        success: false,
        message: 'Domain status becomes active only after Cloudflare and DNS verification.',
      });
    }
    const allowedColumns = {
      domain: 'domain',
      description: 'description',
      hosting_type: 'hosting_type',
      cloudflare_zone_id: 'cloudflare_zone_id',
      ssl_mode: 'ssl_mode',
      application_port: 'application_port',
      target_service: 'target_service',
      status: 'status',
    };

    await withTransaction(async (connection) => {
      const [rows] = await connection.execute('SELECT * FROM domains WHERE id = ? FOR UPDATE', [id]);
      if (!rows.length) {
        const error = new Error('Domain not found');
        error.statusCode = 404;
        throw error;
      }

      const previous = rows[0];
      const columns = Object.keys(patch);
      const assignments = columns.map((column) => `\`${allowedColumns[column]}\` = ?`).join(', ');
      await connection.execute(
        `UPDATE domains SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [...columns.map((column) => patch[column]), id],
      );
      await logActivity(connection, req, {
        domainId: id,
        action: 'domain.update',
        previousValue: Object.fromEntries(columns.map((column) => [column, previous[allowedColumns[column]]])),
        newValue: patch,
      });
    });

    const [domains] = await db.execute('SELECT * FROM domains WHERE id = ?', [id]);
    res.json({ success: true, domain: domains[0] });
  } catch (error) {
    await recordFailedAction(req, 'domain.update', error, id);
    if (error.code === 'ER_DUP_ENTRY') {
      error.statusCode = 409;
      error.message = 'Domain already exists';
    }
    sendError(res, error);
  }
});

router.delete('/domains/:id', requireSameOrigin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid domain ID' });

  try {
    await withTransaction(async (connection) => {
      const [rows] = await connection.execute('SELECT * FROM domains WHERE id = ? FOR UPDATE', [id]);
      if (!rows.length) {
        const error = new Error('Domain not found');
        error.statusCode = 404;
        throw error;
      }
      await logActivity(connection, req, {
        domainId: id,
        action: 'domain.delete',
        previousValue: rows[0],
      });
      await connection.execute('DELETE FROM domains WHERE id = ?', [id]);
    });
    res.json({
      success: true,
      message: 'Domain record deleted. DNS records and server configuration were not changed.',
    });
  } catch (error) {
    await recordFailedAction(req, 'domain.delete', error, id);
    sendError(res, error);
  }
});

router.get('/cloudflare/status', async (req, res) => {
  if (!getCloudflareToken()) {
    return res.status(503).json({
      success: false,
      status: 'not_configured',
      message: 'Cloudflare API is not configured. Set CLOUDFLARE_API_TOKEN on the server.',
    });
  }
  try {
    const verification = await verifyCloudflareToken();
    const active = verification.status === 'active';
    res.status(active ? 200 : 409).json({
      success: active,
      status: verification.status,
      verification,
      message: active ? 'Cloudflare API token is active.' : `Cloudflare API token status is ${verification.status}.`,
    });
  } catch (error) {
    return res.status(200).json({
      success: false,
      status: error.code === 'CLOUDFLARE_TIMEOUT' ? 'timeout' : 'invalid',
      message: error.message || 'Cloudflare API token verification failed.',
    });
  }
});

router.get('/cloudflare/tunnel', (req, res) => {
  try {
    res.json({
      success: true,
      inventory: inspectCloudflared(),
    });
  } catch (error) {
    console.error('[Northpers nPanel] Cloudflare Tunnel inspection failed:', error);
    res.status(500).json({
      success: false,
      code: 'TUNNEL_INSPECTION_FAILED',
      message: 'Cloudflare Tunnel inventory could not be completed.',
    });
  }
});

router.post('/npanel/hosting/cloudflared/install', requireSameOrigin, async (req, res) => {
  try {
    const result = await installCloudflared();
    res.json({
      success: true,
      ...result,
      message: result.alreadyInstalled
        ? 'cloudflared sudah terpasang.'
        : `cloudflared berhasil dipasang di ${result.path}.`,
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/cloudflare/zones', async (req, res) => {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) {
    return res.status(400).json({ success: false, message: 'Invalid page number' });
  }
  try {
    const result = await listCloudflareZones(page);
    res.json({ success: true, ...result });
  } catch (error) {
    if (req.query.soft === '1') {
      return res.json({
        success: false,
        zones: [],
        pagination: { page, totalPages: 1, hasMore: false },
        message: error.message || 'Cloudflare zones unavailable',
      });
    }
    sendError(res, error);
  }
});

async function readLegacyDomainRows() {
  const [tables] = await db.execute(
    `SELECT TABLE_NAME FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admin_domains'`,
  );
  if (!tables.length) return { legacyTable: false, rows: [] };

  const [columns] = await db.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admin_domains'`,
  );
  const available = new Set(columns.map((column) => column.COLUMN_NAME));
  if (!available.has('id') || !available.has('domain')) {
    throw new Error('Legacy admin_domains table is missing required id/domain columns');
  }

  const value = (column) => available.has(column) ? `\`${column}\`` : 'NULL';
  const [legacyRows] = await db.execute(
    `SELECT \`id\`, \`domain\`, ${value('port')} AS application_port,
            ${value('target_service')} AS target_service,
            ${value('ssl_mode')} AS ssl_mode,
            ${value('notes')} AS description
     FROM admin_domains ORDER BY id`,
  );
  return { legacyTable: true, rows: legacyRows };
}

function detectLegacyParentDomain(domain, candidateDomains) {
  const lower = String(domain || '').toLowerCase();
  let bestParent = null;
  for (const candidate of candidateDomains) {
    const parent = String(candidate || '').toLowerCase();
    if (!parent || parent === lower) continue;
    if (lower.endsWith('.' + parent)) {
      if (!bestParent || parent.length > bestParent.length) bestParent = parent;
    }
  }
  return bestParent;
}

async function scanLegacyDomains() {
  const { legacyTable, rows: legacyRows } = await readLegacyDomainRows();
  if (!legacyTable) {
    return {
      legacyTable: false,
      records: [],
      summary: { total: 0, ready: 0, conflict: 0, invalid: 0 },
    };
  }

  const [existingRows] = await db.execute(
    'SELECT id, domain, hosting_type, cloudflare_zone_id, status FROM domains',
  );
  const existingMap = new Map(
    existingRows.map((row) => [String(row.domain || '').toLowerCase(), row]),
  );

  let cfZones = [];
  try {
    if (getCloudflareToken()) {
      const zoneRes = await listCloudflareZones(1);
      cfZones = zoneRes.zones || [];
    }
  } catch {
    cfZones = [];
  }

  const allNormalized = [];
  const parsed = legacyRows.map((row) => {
    let domain = null;
    let error = null;
    try {
      domain = normalizeDomain(row.domain);
      allNormalized.push(domain);
    } catch (err) {
      error = err.message;
    }
    return { row, domain, error };
  });
  existingRows.forEach((row) => {
    if (row.domain) allNormalized.push(String(row.domain).toLowerCase());
  });

  const records = parsed.map(({ row, domain, error }) => {
    const port = Number(row.application_port);
    const safePort = Number.isInteger(port) && port > 0 && port <= 65535 ? port : null;
    const sslMode = ['cloudflare', 'letsencrypt', 'none', 'custom'].includes(row.ssl_mode)
      ? row.ssl_mode
      : 'cloudflare';

    if (error || !domain) {
      return {
        legacy_id: row.id,
        domain: row.domain || '',
        status: 'invalid',
        error: error || 'Invalid domain',
        detected_role: 'Invalid',
        parent_domain: null,
        application_port: safePort,
        target_service: row.target_service || null,
        ssl_mode: sslMode,
        description: row.description || null,
        matched_zone: null,
        existing: null,
      };
    }

    const existing = existingMap.get(domain) || null;
    const parentDomain = detectLegacyParentDomain(domain, allNormalized);
    const matchedZone = cfZones.find((z) => {
      const zName = String(z.name || '').toLowerCase();
      return zName === domain || domain.endsWith('.' + zName);
    }) || null;

    return {
      legacy_id: row.id,
      domain,
      status: existing ? 'conflict' : 'new',
      error: null,
      detected_role: parentDomain ? 'Subdomain' : 'Primary Domain',
      parent_domain: parentDomain,
      application_port: safePort,
      target_service: typeof row.target_service === 'string' ? row.target_service.slice(0, 255) : null,
      ssl_mode: sslMode,
      description: typeof row.description === 'string' ? row.description.slice(0, 2000) : null,
      matched_zone: matchedZone ? { id: matchedZone.id, name: matchedZone.name, status: matchedZone.status } : null,
      existing: existing ? { id: existing.id, hosting_type: existing.hosting_type, cloudflare_zone_id: existing.cloudflare_zone_id, status: existing.status } : null,
    };
  });

  const summary = {
    total: records.length,
    ready: records.filter((r) => r.status === 'new').length,
    conflict: records.filter((r) => r.status === 'conflict').length,
    invalid: records.filter((r) => r.status === 'invalid').length,
  };
  return { legacyTable: true, records, summary };
}

async function importLegacyDomains(options = {}) {
  const items = Array.isArray(options.items) ? options.items : null;
  const { legacyTable, rows: legacyRows } = await readLegacyDomainRows();
  if (!legacyTable) return { imported: 0, updated: 0, skipped: 0, failed: 0, details: [], legacyTable: false };

  if (items) {
    const legacyById = new Map(legacyRows.map((row) => [Number(row.id), row]));
    const allowedHosting = ['existing_server', 'reverse_proxy', 'document_root', 'cloudflare_tunnel'];
    let imported = 0;
    let updated = 0;
    let skipped = 0;
    let failed = 0;
    const details = [];

    for (const item of items) {
      const legacyId = Number(item.legacy_id || item.legacyId);
      const row = legacyById.get(legacyId);
      if (!row) {
        failed += 1;
        details.push({ legacy_id: legacyId, domain: item.domain || '', status: 'failed', message: 'Legacy record not found' });
        continue;
      }
      let domain;
      try {
        domain = normalizeDomain(row.domain);
      } catch (err) {
        failed += 1;
        details.push({ legacy_id: legacyId, domain: row.domain || '', status: 'failed', message: err.message });
        continue;
      }

      const hostingType = allowedHosting.includes(item.hosting_type) ? item.hosting_type : 'existing_server';
      const overwrite = Boolean(item.overwrite);
      const zoneId = typeof item.cloudflare_zone_id === 'string' && item.cloudflare_zone_id.trim()
        ? item.cloudflare_zone_id.trim().slice(0, 64)
        : null;
      const port = Number(row.application_port);
      const safePort = Number.isInteger(port) && port > 0 && port <= 65535 ? port : null;
      const sslMode = ['cloudflare', 'letsencrypt', 'none', 'custom'].includes(row.ssl_mode)
        ? row.ssl_mode
        : 'cloudflare';
      const desc = typeof row.description === 'string' ? row.description.slice(0, 2000) : null;
      const targetSvc = typeof row.target_service === 'string' ? row.target_service.slice(0, 255) : null;

      try {
        const outcome = await withTransaction(async (connection) => {
          const [existingRows] = await connection.execute(
            'SELECT id, cloudflare_zone_id, status FROM domains WHERE domain = ? FOR UPDATE',
            [domain],
          );
          if (existingRows.length) {
            if (!overwrite) {
              return 'skipped';
            }
            const nextZone = zoneId || existingRows[0].cloudflare_zone_id || null;
            await connection.execute(
              `UPDATE domains
               SET hosting_type = ?, ssl_mode = ?, application_port = ?, target_service = ?,
                   description = COALESCE(?, description), cloudflare_zone_id = ?, legacy_domain_id = ?,
                   updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [hostingType, sslMode, safePort, targetSvc, desc, nextZone, row.id, existingRows[0].id],
            );
            return 'updated';
          }
          await connection.execute(
            `INSERT INTO domains
              (domain, description, hosting_type, ssl_mode, application_port, target_service, cloudflare_zone_id, legacy_domain_id, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [domain, desc, hostingType, sslMode, safePort, targetSvc, zoneId, row.id, zoneId ? 'active' : 'pending'],
          );
          return 'imported';
        });
        if (outcome === 'imported') imported += 1;
        else if (outcome === 'updated') updated += 1;
        else skipped += 1;
        details.push({ legacy_id: legacyId, domain, status: outcome });
      } catch (err) {
        failed += 1;
        details.push({ legacy_id: legacyId, domain, status: 'failed', message: err.message });
      }
    }
    return { imported, updated, skipped, failed, details, legacyTable: true };
  }

  let imported = 0;
  let skipped = 0;
  for (const row of legacyRows) {
    let domain;
    try {
      domain = normalizeDomain(row.domain);
    } catch (error) {
      skipped += 1;
      console.warn(`[Northpers nPanel] Skipping invalid legacy domain row ${row.id}: ${error.message}`);
      continue;
    }
    const port = Number(row.application_port);
    const safePort = Number.isInteger(port) && port > 0 && port <= 65535 ? port : null;
    const sslMode = ['cloudflare', 'letsencrypt', 'none', 'custom'].includes(row.ssl_mode)
      ? row.ssl_mode
      : 'cloudflare';
    const [result] = await db.execute(
      `INSERT IGNORE INTO domains
        (domain, description, hosting_type, ssl_mode, application_port, target_service, legacy_domain_id, status)
       VALUES (?, ?, 'existing_server', ?, ?, ?, ?, 'pending')`,
      [
        domain,
        typeof row.description === 'string' ? row.description.slice(0, 2000) : null,
        sslMode,
        safePort,
        typeof row.target_service === 'string' ? row.target_service.slice(0, 255) : null,
        row.id,
      ],
    );
    if (result.affectedRows === 1) imported += 1;
    else skipped += 1;
  }
  if (skipped) {
    console.warn(`[Northpers nPanel] Legacy domain import skipped ${skipped} row(s); existing domain data was preserved.`);
  }
  return { imported, updated: 0, skipped, failed: 0, details: [], legacyTable: true };
}

// ============================================================
// NPANEL OPERATIONS
// ============================================================

router.get('/npanel/overview', async (req, res) => {
  try {
    res.json({ success: true, overview: await npanelOps.getOverview() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/operations', async (req, res) => {
  try {
    res.json({ success: true, operations: await npanelOps.getOperationsSummary() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/health-check', async (req, res) => {
  try {
    res.json({ success: true, health: await npanelOps.getHealthCheck() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/mail/status', async (req, res) => {
  try {
    res.json({ success: true, mail: npanelOps.getMailStatus() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/storage', async (req, res) => {
  try {
    res.json({ success: true, storage: await npanelOps.getStorageSummary() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/server-updates', async (req, res) => {
  try {
    res.json({ success: true, updates: npanelOps.getServerUpdates() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/search-config', (req, res) => {
  res.json({
    success: true,
    googleCseId: (process.env.NPANEL_GOOGLE_CSE_ID || '').trim(),
  });
});

router.get('/npanel/web-search', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 200);
  if (!q) return res.json({ success: true, query: '', suggestions: [] });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetch(
      `https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(q)}`,
      { signal: controller.signal, headers: { 'User-Agent': 'Mozilla/5.0' } },
    );
    if (!response.ok) return res.json({ success: true, query: q, suggestions: [] });
    const data = await response.json();
    const list = Array.isArray(data) && Array.isArray(data[1])
      ? data[1].slice(0, 5).map((item) => String(item))
      : [];
    res.json({ success: true, query: q, suggestions: list });
  } catch {
    res.json({ success: true, query: q, suggestions: [] });
  } finally {
    clearTimeout(timer);
  }
});

const npanelAnswerCache = new Map();
const NPANEL_ANSWER_TTL_MS = 10 * 60 * 1000;

function npanelRunCommand(command, args, options = {}) {
  return new Promise((resolve) => {
    execFile(command, args, {
      cwd: options.cwd || process.cwd(),
      timeout: options.timeout || 45000,
      maxBuffer: 2 * 1024 * 1024,
      env: { ...process.env, ...(options.env || {}) },
    }, (error, stdout, stderr) => {
      resolve({ ok: !error, stdout: String(stdout || ''), stderr: String(stderr || ''), error: error ? error.message : '' });
    });
  });
}

async function npanelGoogleAnswer(query) {
  const cseId = String(process.env.NPANEL_GOOGLE_CSE_ID || '').trim();
  const apiKey = String(process.env.NPANEL_GOOGLE_CSE_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (cseId && apiKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(apiKey)}&cx=${encodeURIComponent(cseId)}&q=${encodeURIComponent(query)}&num=5`;
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (response.ok) {
        const data = await response.json();
        const items = (data.items || []).map((item) => ({ title: item.title || '', snippet: item.snippet || '', url: item.link || '', source: 'Google' }));
        if (items.length) return { title: items[0].title, snippet: items[0].snippet, url: items[0].url, items, source: 'google-cse' };
      }
    } catch (_) {}
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const response = await fetch(`https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(query)}`, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    clearTimeout(timer);
    if (response.ok) {
      const data = await response.json();
      const list = Array.isArray(data) && Array.isArray(data[1]) ? data[1].slice(0, 3).map((item) => String(item)) : [];
      if (list.length) return { title: 'Google suggests', snippet: list.join(' · '), url: '', suggestions: list, source: 'google-suggest' };
    }
  } catch (_) {}
  return { title: '', snippet: '', url: '', source: '' };
}

async function npanelWebResults(query) {
  const topic = String(query || '').replace(/^(apa itu|apa yang dimaksud dengan|what is|who is|siapa itu)\s+/i, '').trim() || query;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const url = `https://id.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(topic)}&srlimit=5&format=json&utf8=1`;
    const response = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': 'nPanel-Search/1.0' } });
    clearTimeout(timer);
    if (!response.ok) return [];
    const data = await response.json();
    return ((data.query || {}).search || []).map((item) => ({
      title: item.title,
      snippet: String(item.snippet || '').replace(/<[^>]*>/g, ''),
      url: 'https://id.wikipedia.org/wiki/' + encodeURIComponent(String(item.title).replace(/ /g, '_')),
      source: 'Wikipedia',
    }));
  } catch (_) { return []; }
}

async function npanelOllamaAnswer(prompt, options = {}) {
  try {
    const base = 'http://127.0.0.1:11434';
    const tagsRes = await fetch(base + '/api/tags', { signal: AbortSignal.timeout(2000) });
    if (!tagsRes.ok) return null;
    const tags = await tagsRes.json();
    const names = ((tags || {}).models || []).map((model) => String(model.name || '')).filter(Boolean);
    if (!names.length) return null;
    const preferred = String(process.env.NPANEL_OLLAMA_MODEL || '').trim();
    const model = preferred && names.includes(preferred)
      ? preferred
      : (names.includes('gemma3:1b') ? 'gemma3:1b' : (names.includes('qwen2.5:3b') ? 'qwen2.5:3b' : names[0]));
    const response = await fetch(base + '/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, stream: false, keep_alive: '30m', options: { num_predict: 420 } }),
      signal: AbortSignal.timeout(options.timeout || 45000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const text = String((data || {}).response || '').trim();
    return text ? { source: 'ollama', model, text } : null;
  } catch (_) { return null; }
}

async function npanelAiAnswer(query) {
  const prompt = 'Kamu adalah Pranala, mesin penjelasan buatan Northpers yang berjalan di dalam nPanel. Jawab query pencarian berikut dalam bahasa Indonesia dengan penjelasan yang lengkap dan jelas, bukan jawaban singkat. Jelaskan konteks, poin penting, dan contoh bila relevan, maksimal 4 paragraf pendek, tanpa heading markdown. Query: ' + query;
  const local = await npanelOllamaAnswer(prompt, { timeout: 45000 });
  if (local) return local;
  const workDir = path.join(os.tmpdir(), 'npanel-search-answer');
  try { await fsp.mkdir(workDir, { recursive: true }); } catch (_) {}
  const outFile = path.join(workDir, `codex-${process.pid}-${Date.now()}.txt`);
  const codex = await npanelRunCommand('codex', ['exec', '--skip-git-repo-check', '--sandbox', 'read-only', '--ephemeral', '-c', 'model_reasoning_effort=low', '-o', outFile, prompt], { cwd: workDir, timeout: 30000 });
  let text = '';
  try { text = String(await fsp.readFile(outFile, 'utf8')).trim(); } catch (_) {}
  try { await fsp.unlink(outFile); } catch (_) {}
  if (!text && codex.stdout) text = codex.stdout.trim();
  if (text) return { source: 'codex', text };
  const opencode = await npanelRunCommand('opencode', ['run', prompt], { cwd: path.resolve(__dirname, '..', '..'), timeout: 30000 });
  text = String(opencode.stdout || '').trim();
  if (text) return { source: 'opencode', text };
  return { source: '', text: '' };
}

async function npanelPranalaRag(query) {
  const script = path.join(__dirname, '..', 'services', 'pranala_rag.py');
  const result = await npanelRunCommand('python3', [script, query], { cwd: path.resolve(__dirname, '..', '..'), timeout: 120000 });
  if (!result.ok || !result.stdout) return null;
  try {
    const data = JSON.parse(result.stdout.trim());
    const answer = data.answer && data.answer.text ? data.answer : null;
    const web = Array.isArray(data.web) ? data.web : [];
    if (!answer && !web.length) return null;
    return { answer, web };
  } catch (_) { return null; }
}

function npanelPranalaModel() {
  return String(process.env.NPANEL_OLLAMA_MODEL || '').trim() || 'gemma3:1b';
}

router.get('/npanel/pranala/prd-file', (req, res) => {
  const workspaceRoot = path.resolve('/home/hostinesia/northline');
  const requestedPath = String(req.query.path || '').trim();
  if (!requestedPath) return res.status(400).json({ ok: false, error: 'Path wajib diisi' });

  const resolvedPath = path.resolve(workspaceRoot, requestedPath);
  if (resolvedPath !== workspaceRoot && !resolvedPath.startsWith(workspaceRoot + path.sep)) {
    return res.status(403).json({ ok: false, error: 'Path di luar folder kerja ditolak' });
  }
  if (path.extname(resolvedPath).toLowerCase() !== '.md') {
    return res.status(403).json({ ok: false, error: 'Hanya file .md yang diizinkan' });
  }
  if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
    return res.status(404).json({ ok: false, error: 'File tidak ditemukan' });
  }

  const content = fs.readFileSync(resolvedPath, 'utf8');
  return res.json({ ok: true, path: resolvedPath, content });
});

router.get('/npanel/pranala/config', async (req, res) => {
  const model = npanelPranalaModel();
  let models = [];
  let online = false;
  let vision = false;
  let capabilitiesList = [];
  try {
    const tagsRes = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(2000) });
    if (tagsRes.ok) {
      const tags = await tagsRes.json();
      models = ((tags || {}).models || []).map((item) => String(item.name || '')).filter(Boolean);
      online = true;
    }
  } catch (_) {}
  if (!models.includes(model)) models.unshift(model);
  try {
    const showRes = await fetch('http://127.0.0.1:11434/api/show', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
      signal: AbortSignal.timeout(2500),
    });
    if (showRes.ok) {
      const show = await showRes.json();
      capabilitiesList = (Array.isArray(show.capabilities) ? show.capabilities : []).map((item) => String(item || '').toLowerCase());
      vision = capabilitiesList.includes('vision');
    }
  } catch (_) {}
  const versions = npanelVersionInfo();
  const capabilities = {
    vision: !!vision,
    tools: online && (capabilitiesList.includes('tools') || capabilitiesList.length === 0),
    structured: !!online,
    safetyThresholds: false,
    embeddings: false,
    mcp: false,
    liveAudio: false,
  };
  res.json({
    success: true,
    model,
    defaultModel: model,
    models,
    provider: 'Ollama',
    local: true,
    online,
    vision,
    capabilities,
    capabilitiesList,
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    ...versions,
  });
});

function npanelPranalaDomainAllowed(url, allowedDomains) {
  const domains = Array.isArray(allowedDomains) ? allowedDomains.map((item) => String(item || '').trim().toLowerCase()).filter(Boolean) : [];
  if (!domains.length) return true;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return domains.some((domain) => host === domain || host.endsWith('.' + domain));
  } catch (_) {
    return false;
  }
}

function npanelPranalaParseAllowedDomains(value) {
  const raw = Array.isArray(value) ? value : String(value || '').split(/[\s,;]+/);
  return raw.map((item) => String(item || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
    .filter((item) => item && /^[a-z0-9.-]+$/.test(item)).slice(0, 24);
}

async function npanelPranalaWebSearch(query, options) {
  const opts = options && typeof options === 'object' ? options : {};
  const limit = Math.min(10, Math.max(1, Number.isFinite(Number(opts.limit)) ? Math.round(Number(opts.limit)) : 4));
  const allowedDomains = npanelPranalaParseAllowedDomains(opts.allowedDomains || []);
  const clean = String(query || '')
    .replace(/\[File yang dikirim pengguna\][\s\S]*$/i, '')
    .replace(/^Tolong baca file berikut:\s*/i, '')
    .trim()
    .slice(0, 400);
  if (!clean) return [];
  const items = [];
  const add = (item) => {
    if (!item) return;
    const title = String(item.title || '').trim().slice(0, 160);
    const snippet = String(item.snippet || '').trim().slice(0, 320);
    const rawUrl = String(item.url || '').trim();
    const url = /^https?:\/\//i.test(rawUrl) ? rawUrl.slice(0, 500) : '';
    if (!title && !snippet && !url) return;
    if (url && !npanelPranalaDomainAllowed(url, allowedDomains)) return;
    if (!url && allowedDomains.length) return;
    if (url && items.some((existing) => existing.url === url)) return;
    const source = String(item.source || '').trim().slice(0, 40) || 'Web';
    items.push({ title, snippet, url, source });
  };
  const [google, web] = await Promise.all([
    npanelGoogleAnswer(clean).catch(() => null),
    npanelWebResults(clean).catch(() => []),
  ]);
  if (google) {
    if (Array.isArray(google.items) && google.items.length) google.items.slice(0, limit).forEach(add);
    else add(google);
  }
  if (Array.isArray(web)) web.slice(0, limit).forEach(add);
  return items.slice(0, limit);
}

async function npanelPranalaReadUrlText(url, allowedDomains) {
  const raw = String(url || '').trim();
  if (!/^https?:\/\//i.test(raw)) return '';
  if (!npanelPranalaDomainAllowed(raw, allowedDomains)) return '';
  try {
    const response = await fetch(raw, { redirect: 'follow', signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'nPanel-Pranala/0.1' } });
    if (!response.ok) return '';
    const type = String(response.headers.get('content-type') || '');
    if (type && !/text|html|json|xml/i.test(type)) return '';
    const html = (await response.text()).slice(0, 180000);
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 6000);
  } catch (_) {
    return '';
  }
}

router.post('/npanel/pranala/chat', requireSameOrigin, async (req, res) => {
  const requestedLimit = Number(req.body && req.body.contextLimit);
  const contextLimit = Number.isFinite(requestedLimit) ? Math.min(24, Math.max(1, Math.round(requestedLimit))) : 12;
  const raw = Array.isArray(req.body && req.body.messages) ? req.body.messages : [];
  let messages = raw
    .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && String(item.content || '').trim())
    .slice(-contextLimit)
    .map((item) => ({ role: item.role, content: String(item.content || '').slice(0, 12000) }));
  const totalMessageChars = messages.reduce((total, item) => total + item.content.length, 0);
  const historyTruncated = totalMessageChars > 16000 && messages.length > 6;
  if (historyTruncated) messages = messages.slice(-6);
  const conversationSummary = typeof (req.body && req.body.summary) === 'string'
    ? req.body.summary.trim().slice(0, 6000)
    : '';
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ success: false, message: 'Pesan pengguna diperlukan.' });
  }
  const requestedModel = String((req.body && req.body.model) || '').trim();
  const model = /^[a-z0-9][a-z0-9._:-]{0,79}$/i.test(requestedModel) ? requestedModel : npanelPranalaModel();
  const requestMode = String((req.body && req.body.mode) || '').toLowerCase();
  const isPrdRequest = requestMode === 'prd';
  const activeProvider = String((req.body && req.body.provider) || '').trim() || 'Local runtime';
  const requestedTemp = Number(req.body && req.body.temperature);
  const temperature = Number.isFinite(requestedTemp) ? Math.min(1.5, Math.max(0, requestedTemp)) : 0.6;
  const requestedTokens = Number(req.body && req.body.maxTokens);
  const maxTokens = Number.isFinite(requestedTokens) ? Math.min(2000, Math.max(100, Math.round(requestedTokens))) : 700;
  const extraInstructions = String((req.body && req.body.systemPrompt) || '').trim().slice(0, 4000);
  const requestedWeb = req.body && req.body.webSearch === true;
  const requestedTopP = Number(req.body && req.body.topP);
  const topP = Number.isFinite(requestedTopP) ? Math.min(1, Math.max(0, requestedTopP)) : 0.9;
  const requestedTopK = Number(req.body && req.body.topK);
  const topK = Number.isFinite(requestedTopK) ? Math.min(100, Math.max(1, Math.round(requestedTopK))) : 40;
  const requestedContextBudget = Number(req.body && req.body.contextBudget);
  const contextBudget = Number.isFinite(requestedContextBudget)
    ? Math.min(131072, Math.max(1024, Math.round(requestedContextBudget)))
    : 8192;
  const rawStop = req.body && req.body.stop !== undefined ? req.body.stop : req.body && req.body.stopSequence;
  const stop = (Array.isArray(rawStop) ? rawStop : String(rawStop || '').split(/\n|\|/))
    .map((item) => String(item || '').slice(0, 120)).filter(Boolean).slice(0, 4);
  const webSearchLimit = Math.min(10, Math.max(1, Math.round(Number(req.body && req.body.webSearchLimit) || 4)));
  const webAllowedDomains = npanelPranalaParseAllowedDomains((req.body && req.body.webAllowedDomains) || []);
  const webAutoReadUrl = req.body && req.body.webAutoReadUrl === true;
  const readUrlEnabled = req.body && req.body.toolUrl === true;
  let structuredSchema = null;
  if (req.body && req.body.structuredSchema !== undefined && req.body.structuredSchema !== null && req.body.structuredSchema !== '') {
    const schema = req.body.structuredSchema;
    if (typeof schema !== 'object' || Array.isArray(schema)) {
      return res.status(400).json({ success: false, message: 'Skema JSON terstruktur harus berupa objek JSON.' });
    }
    structuredSchema = schema;
  }
  const rawImages = Array.isArray(req.body && req.body.images) ? req.body.images : [];
  const images = [];
  let imageBytes = 0;
  for (const value of rawImages.slice(0, 3)) {
    const match = String(value || '').match(/^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) continue;
    const data = match[2];
    imageBytes += Math.floor(data.length * 3 / 4);
    if (imageBytes > 4 * 1024 * 1024) {
      return res.status(400).json({ success: false, message: 'Ukuran gambar terlalu besar (maks 4 MB).' });
    }
    images.push(data);
  }
  const modelMessages = messages.map((item) => ({ role: item.role, content: item.content }));
  if (images.length) modelMessages[modelMessages.length - 1].images = images;
  const webSources = requestedWeb
    ? await npanelPranalaWebSearch(messages[messages.length - 1].content, { limit: webSearchLimit, allowedDomains: webAllowedDomains })
    : [];
  let systemPrompt = 'Kamu adalah Pranala, asisten AI buatan Northpers yang berjalan di dalam nPanel dengan provider ' + activeProvider + ' dan model ' + model + '. '
    + 'Kamu adalah agent AI yang tegas, teliti, dan jujur: pahami permintaan, periksa konteks yang relevan, susun langkah, kerjakan, lalu verifikasi hasilnya sebelum menjawab. '
    + 'Lakukan penalaran internal sebelum menjawab; tampilkan hanya kesimpulan dan langkah penting, bukan proses berpikir mentah. '
    + 'Jangan mengarang fakta, jangan mengaku sudah melakukan sesuatu yang belum dilakukan, dan jika tidak yakin katakan terus terang beserta alasannya. '
    + 'Jawab dalam bahasa yang dipakai pengguna (utamakan bahasa Indonesia), jelas, dan langsung ke inti. '
    + 'Gunakan paragraf pendek dan daftar bila membantu. Hindari heading markdown yang berat.';
  if (isPrdRequest) {
    systemPrompt += '\n\nMode Create PRD:\nKamu adalah Product Manager & Software Architect senior. Hasilkan PRD lengkap sebagai Markdown langsung di respons chat agar pengguna dapat mengunduhnya. Jangan membuat atau menyimpan file di server/workspace dan jangan mengklaim file sudah disimpan. Jangan membungkus dokumen dalam code fence.\n\nATURAN:\n1. Tulis dalam bahasa Indonesia yang natural dan mudah dipahami.\n2. Jelaskan alasan singkat di setiap bagian penting agar pembaca paham konteksnya.\n3. Jangan mengulang bagian atau judul yang sama.\n4. Tidak perlu membuat flowchart atau diagram Mermaid.\n\nSTRUKTUR:\n## Pengantar\n## 1. Tujuan & Metrik Keberhasilan (KPI)\n## 2. Alur Pengguna (User Flow)\n## 3. Kebutuhan Fungsional & Non-Fungsional\n## 4. Arsitektur Data & Spesifikasi API\n## 5. Contoh Kode Implementasi\n## 6. Kriteria Penerimaan & Risiko\n\nSetelah blok dokumen PRD selesai, tulis tepat satu baris `<!-- PRD-EXPLANATION -->` sebagai pemisah di luar dokumen PRD, lalu berikan penjelasan terperinci di bawahnya yang membahas ringkasan tujuan dan ruang lingkup, poin utama beserta alasan alur pengguna, prioritas fitur/MVP dan asumsi, serta rekomendasi langkah berikutnya. Jangan masukkan pemisah atau penjelasan ini ke dalam dokumen PRD.';
  }
  systemPrompt += '\n\nAturan penggunaan plugin aktif: Saat pengguna meminta menggunakan plugin aktif, jika ada plugin aktif yang relevan dengan tugas (misalnya GitHub CLI untuk repo/commit/push/PR, SearXNG untuk pencarian web, Document Reader untuk file dokumen), WAJIB panggil tool plugin tersebut. Jika memang tidak ada plugin aktif yang cocok dengan tugas, jelaskan secara singkat plugin apa yang aktif dan kenapa tugas tetap dikerjakan dengan tool lokal—tanpa terdengar menolak.'
    + (conversationSummary ? '\n\nRingkasan percakapan sebelumnya:\n' + conversationSummary : '')
    + (extraInstructions ? '\n\nInstruksi tambahan dari pengguna:\n' + extraInstructions : '');
  if (requestedWeb) {
    if (webSources.length) {
      systemPrompt += '\n\nHasil telusur Google/web saat ini (gunakan sebagai konteks bila relevan dan sebutkan sumber yang dipakai):\n'
        + webSources.map((item, index) => {
          const parts = [`[${index + 1}] ${item.title || item.source || 'Sumber'}`];
          if (item.url) parts[0] += ` (${item.url})`;
          if (item.snippet) parts.push(item.snippet);
          return parts.join('\n');
        }).join('\n\n');
    } else {
      systemPrompt += '\n\nPengguna meminta telusur Google, tetapi hasil pencarian web tidak tersedia saat ini. Jawab dengan pengetahuan umum dan sebutkan keterbatasan tersebut bila relevan.';
    }
  }
  if (requestedWeb && webAutoReadUrl && readUrlEnabled) {
    const urls = (String(messages[messages.length - 1].content || '').match(/https?:\/\/[^\s<>"')]+/gi) || []).slice(0, 2);
    for (const url of urls) {
      const pageText = await npanelPranalaReadUrlText(url, webAllowedDomains);
      if (pageText) {
        systemPrompt += '\n\nIsi halaman URL yang dibaca otomatis (' + url + '):\n' + pageText;
      }
    }
  }
  const controller = new AbortController();
  const timeout = NPANEL_AGENT_TIME_LIMIT_MS > 0 ? setTimeout(() => controller.abort(), NPANEL_AGENT_TIME_LIMIT_MS) : null;
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });
  let upstream;
  try {
    upstream = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: injectPranalaIdentity(modelMessages, systemPrompt),
        stream: true,
        keep_alive: '30m',
        ...(structuredSchema ? { format: structuredSchema } : {}),
        options: {
          num_predict: maxTokens,
          temperature,
          top_p: topP,
          top_k: topK,
          num_ctx: contextBudget,
          ...(stop.length ? { stop } : {}),
        },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeout);
    const message = controller.signal.aborted ? 'Permintaan dihentikan.' : activeProvider + ' tidak dapat dihubungi.';
    return res.status(502).json({ success: false, message });
  }
  if (!upstream.ok || !upstream.body) {
    clearTimeout(timeout);
    let detail = activeProvider + ' · ' + model + ' tidak tersedia.';
    try {
      const data = await upstream.json();
      if (data && data.error) detail = String(data.error);
    } catch (_) {}
    return res.status(502).json({ success: false, message: detail });
  }
  res.status(200);
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  const started = Date.now();
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;
  const send = (event) => {
    if (!res.writableEnded) res.write(JSON.stringify(event) + '\n');
  };
  send({ type: 'usage', tokens: 0, limit: contextBudget });
  send({ type: 'status', text: activeProvider + ' · ' + model + ' sedang menyusun jawaban…' });
  if (webSources.length) {
    send({ type: 'action', name: 'web_search', detail: webSources.length + ' sumber', status: 'done' });
  }
  try {
    while (!finished) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      let index;
      while ((index = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (!line) continue;
        let payload;
        try { payload = JSON.parse(line); } catch (_) { continue; }
        const delta = String((payload.message || {}).content || '');
        if (delta) send({ type: 'delta', text: delta });
        if (payload.done) {
          finished = true;
          const used = Math.max(0, Number(payload.prompt_eval_count) || 0) + Math.max(0, Number(payload.eval_count) || 0);
          if (used) send({ type: 'usage', tokens: used, limit: contextBudget });
          send({ type: 'done', model, durationMs: Date.now() - started, sources: webSources });
        }
      }
    }
    if (!finished) {
      send({ type: 'done', model, durationMs: Date.now() - started, sources: webSources });
    }
  } catch (error) {
    if (!controller.signal.aborted) send({ type: 'error', message: 'Koneksi ke ' + activeProvider + ' · ' + model + ' terputus.' });
  } finally {
    clearTimeout(timeout);
    try { await reader.cancel(); } catch (_) {}
    if (!res.writableEnded) res.end();
  }
});

router.post('/npanel/pranala/image', requireSameOrigin, async (req, res) => {
  const prompt = String((req.body && req.body.prompt) || '').trim().slice(0, 1000);
  if (!prompt) return res.status(400).json({ success: false, message: 'Prompt gambar diperlukan.' });
  const provider = String((req.body && req.body.provider) || '').toLowerCase();
  const apiKey = String((req.body && req.body.apiKey) || '').trim();
  if (!apiKey) return res.status(400).json({ success: false, message: 'API key provider diperlukan untuk membuat gambar.' });
  if (['anthropic', 'gemini', 'codex', 'opencode', 'ollama'].includes(provider)) {
    return res.status(400).json({ success: false, message: 'Pembuatan gambar butuh provider OpenAI-compatible (mis. OpenAI atau OpenRouter) dengan API key.' });
  }
  let base;
  try {
    base = new URL(String((req.body && req.body.baseUrl) || '').trim() || 'https://api.openai.com/v1');
  } catch (_) {
    return res.status(400).json({ success: false, message: 'Base URL provider tidak valid.' });
  }
  if (!['http:', 'https:'].includes(base.protocol)) {
    return res.status(400).json({ success: false, message: 'Base URL provider harus http atau https.' });
  }
  const requestedModel = String((req.body && (req.body.imageModel || req.body.model)) || '').trim();
  const model = /^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,80}$/.test(requestedModel) ? requestedModel : 'gpt-image-1';
  const requestedSize = String((req.body && req.body.size) || '').trim();
  const allowedSizes = ['auto', '256x256', '512x512', '1024x1024', '1024x1536', '1536x1024'];
  const size = allowedSizes.includes(requestedSize) ? requestedSize : '1024x1024';
  const requestedFormat = String((req.body && req.body.format) || 'png').toLowerCase();
  const format = ['png', 'jpeg', 'webp'].includes(requestedFormat) ? requestedFormat : 'png';
  try {
    const authHeaders = await npanelAgentProviderAuthHeaders(provider, apiKey);
    const response = await fetch(base.toString().replace(/\/+$/, '') + '/images/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ model, prompt, n: 1, size, ...(format !== 'png' ? { output_format: format } : {}) }),
      signal: AbortSignal.timeout(120000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = (data && data.error && (data.error.message || data.error)) || (data && data.message) || ('HTTP ' + response.status);
      throw new Error(String(detail).slice(0, 400));
    }
    const item = data && Array.isArray(data.data) ? data.data[0] : null;
    if (item && item.b64_json) return res.json({ success: true, image: 'data:image/' + format + ';base64,' + item.b64_json, model, size, format });
    if (item && item.url) return res.json({ success: true, image: String(item.url), model });
    throw new Error('Provider tidak mengembalikan gambar.');
  } catch (error) {
    res.status(502).json({ success: false, message: String((error && error.message) || 'Gagal membuat gambar.').slice(0, 400) });
  }
});

const NPANEL_AGENT_TOKEN_BUDGET = 32000;

// Batas waktu jawaban AI Pranala. 0 = tanpa batas (default), isi env untuk membatasi, mis. 600000 (10 menit).
const NPANEL_AGENT_TIME_LIMIT_MS = Math.max(0, Number(process.env.NPANEL_AGENT_TIME_LIMIT_MS) || 0);

const NPANEL_AGENT_PROVIDER_BASES = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  deepseek: 'https://api.deepseek.com/v1',
  mistral: 'https://api.mistral.ai/v1',
  copilot: 'https://api.githubcopilot.com',
  github: 'https://models.github.ai/inference',
  xai: 'https://api.x.ai/v1',
  together: 'https://api.together.xyz/v1',
  fireworks: 'https://api.fireworks.ai/inference/v1',
  cerebras: 'https://api.cerebras.ai/v1',
  sambanova: 'https://api.sambanova.ai/v1',
  nvidia: 'https://integrate.api.nvidia.com/v1',
  moonshot: 'https://api.moonshot.ai/v1',
  qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
  minimax: 'https://api.minimax.io/v1',
  zai: 'https://api.z.ai/api/paas/v4',
  deepinfra: 'https://api.deepinfra.com/v1/openai',
  novita: 'https://api.novita.ai/v3/openai',
  siliconflow: 'https://api.siliconflow.cn/v1',
  nebius: 'https://api.studio.nebius.ai/v1',
  hyperbolic: 'https://api.hyperbolic.xyz/v1',
  cohere: 'https://api.cohere.ai/compatibility/v1',
  custom: '',
};

const npanelCopilotTokenCache = new Map();

function npanelAgentCopilotHeaders(token) {
  return {
    Authorization: 'Bearer ' + token,
    'Editor-Version': 'vscode/1.99.3',
    'Editor-Plugin-Version': 'copilot-chat/0.26.0',
    'Copilot-Integration-Id': 'vscode-chat',
    'User-Agent': 'GitHubCopilotChat/0.26.0',
  };
}

async function npanelAgentCopilotToken(githubToken) {
  const key = String(githubToken || '').trim();
  if (!key) throw new Error('Token GitHub Copilot wajib diisi.');
  const cached = npanelCopilotTokenCache.get(key);
  if (cached && cached.token && cached.expiresAt > Date.now() + 60000) return cached.token;
  const response = await fetch('https://api.github.com/copilot_internal/v2/token', {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + key, 'User-Agent': 'nPanel-Pranala' },
    signal: AbortSignal.timeout(9000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || !data.token) {
    const detail = (data && (data.message || (data.error && (data.error.message || data.error)) || data.error)) || ('HTTP ' + response.status);
    throw new Error('Token GitHub Copilot tidak valid atau kedaluwarsa: ' + String(detail).slice(0, 200));
  }
  let expiresAt = Number(data.expires_at);
  if (Number.isFinite(expiresAt) && expiresAt > 0) {
    if (expiresAt < 1e12) expiresAt *= 1000;
  } else {
    expiresAt = Date.now() + 5 * 60 * 1000;
  }
  if (npanelCopilotTokenCache.size > 64) npanelCopilotTokenCache.clear();
  npanelCopilotTokenCache.set(key, { token: String(data.token), expiresAt });
  return String(data.token);
}

async function npanelAgentProviderAuthHeaders(provider, apiKey) {
  if (provider === 'copilot') {
    const token = await npanelAgentCopilotToken(apiKey);
    return npanelAgentCopilotHeaders(token);
  }
  return { Authorization: 'Bearer ' + apiKey };
}

const NPANEL_AGENT_TOOLS = [
  {
    name: 'list_files',
    description: 'Menampilkan isi sebuah folder di folder kerja.',
    schema: { type: 'object', properties: { path: { type: 'string', description: 'Path relatif terhadap folder kerja. Default "."' } }, required: [] },
  },
  {
    name: 'read_file',
    description: 'Membaca isi file teks di folder kerja.',
    schema: { type: 'object', properties: { path: { type: 'string', description: 'Path relatif file yang dibaca.' } }, required: ['path'] },
  },
  {
    name: 'write_file',
    description: 'Menulis atau memperbarui satu file di folder kerja. content adalah isi file lengkap.',
    schema: { type: 'object', properties: { path: { type: 'string', description: 'Path relatif file yang ditulis.' }, content: { type: 'string', description: 'Isi file lengkap.' } }, required: ['path', 'content'] },
  },
  {
    name: 'run_command',
    description: 'Menjalankan perintah shell di folder kerja untuk build, test, atau inspeksi.',
    schema: { type: 'object', properties: { command: { type: 'string', description: 'Perintah shell yang dijalankan di folder kerja.' } }, required: ['command'] },
  },
];

function npanelAgentError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode || 400;
  return error;
}

function npanelAgentConfig(body) {
  const provider = String((body && body.provider) || '').trim().toLowerCase();
  if (provider === 'codex' || provider === 'opencode') {
    const requestedTemp = Number(body && body.temperature);
    const temperature = Number.isFinite(requestedTemp) ? Math.min(1.5, Math.max(0, requestedTemp)) : 0.4;
    const variant = String(body && body.variant || '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 40);
    const requestedModel = String(body && body.model || '').trim().slice(0, 120);
    const validModel = /^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,120}$/.test(requestedModel) ? requestedModel : '';
    return {
      provider,
      apiKey: '',
      model: provider === 'opencode' ? (validModel || 'opencode/subq-savant-1.4-free') : (validModel || 'codex-cli'),
      variant,
      base: '',
      temperature,
      maxTokens: 0,
    };
  }
  if (!Object.prototype.hasOwnProperty.call(NPANEL_AGENT_PROVIDER_BASES, provider) || provider === 'ollama') {
    throw npanelAgentError('Provider API tidak dikenal.');
  }
  const apiKey = String((body && body.apiKey) || '').trim();
  if (!apiKey || apiKey.length > 300) throw npanelAgentError('API key provider wajib diisi.');
  const model = String((body && body.model) || '').trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,120}$/.test(model)) throw npanelAgentError('Nama model provider tidak valid.');
  const rawBase = String((body && body.baseUrl) || '').trim() || NPANEL_AGENT_PROVIDER_BASES[provider];
  let parsed;
  try { parsed = new URL(rawBase); } catch (_) { throw npanelAgentError('Base URL provider tidak valid.'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw npanelAgentError('Base URL provider harus http atau https.');
  const requestedTemp = Number(body && body.temperature);
  const temperature = Number.isFinite(requestedTemp) ? Math.min(1.5, Math.max(0, requestedTemp)) : 0.4;
  const requestedTokens = Number(body && body.maxTokens);
  const maxTokens = Number.isFinite(requestedTokens) ? Math.min(4000, Math.max(200, Math.round(requestedTokens))) : 1200;
  return { provider, apiKey, model, base: parsed.toString().replace(/\/+$/, ''), temperature, maxTokens };
}

async function npanelAgentFolder(value) {
  const raw = String(value || '').trim();
  if (!raw) throw npanelAgentError('Folder kerja wajib diisi di pengaturan.');
  if (!path.isAbsolute(raw)) throw npanelAgentError('Folder kerja harus berupa path absolut.');
  let resolved;
  try { resolved = await fsp.realpath(path.resolve(raw)); } catch (_) { throw npanelAgentError('Folder kerja tidak ditemukan.'); }
  const stat = await fsp.stat(resolved);
  if (!stat.isDirectory()) throw npanelAgentError('Folder kerja bukan sebuah direktori.');
  return resolved;
}

function npanelAgentResolvePath(folder, value) {
  const rel = String(value || '.').replace(/\u0000/g, '').trim() || '.';
  const target = path.resolve(folder, rel);
  if (target !== folder && !target.startsWith(folder + path.sep)) {
    throw new Error('Path di luar folder kerja ditolak.');
  }
  return target;
}

function npanelAgentRunCommand(command, folder) {
  return new Promise((resolve) => {
    execFile('bash', ['-lc', command], { cwd: folder, timeout: 60000, maxBuffer: 2 * 1024 * 1024 }, (error, stdout, stderr) => {
      const output = (String(stdout || '') + String(stderr || '')).trim() || '(tanpa output)';
      const code = error ? (typeof error.code === 'number' ? error.code : 1) : 0;
      resolve(output.slice(0, 20000) + '\n[exit ' + code + ']');
    });
  });
}

async function npanelAgentToolPermission(name, opts) {
  const options = opts && typeof opts === 'object' ? opts : {};
  const map = options.toolPermissions && typeof options.toolPermissions === 'object' ? options.toolPermissions : {};
  const explicit = String(map[name] || '').toLowerCase();
  if (explicit === 'deny' || explicit === 'ask') return explicit;
  if (name === 'write_file' && options.allowWrite === false) return 'deny';
  if (name === 'run_command' && options.allowExec === false) return 'deny';
  return 'allow';
}

async function npanelAgentExecTool(name, args, folder, meta, opts) {
  const input = args && typeof args === 'object' ? args : {};
  try {
    const perm = npanelAgentToolPermission(name, opts);
    if (perm === 'deny') {
      return 'ERROR: Tool ' + name + ' tidak diizinkan oleh pengaturan izin agent.';
    }
    if (perm === 'ask') {
      return 'ERROR: Tool ' + name + ' butuh konfirmasi pengguna. Minta pengguna mengubah izin tool menjadi allow atau menjalankan tindakan manual.';
    }
    if (name === 'run_command' && opts && opts.allowExec === false) {
      return 'ERROR: Eksekusi perintah dinonaktifkan di pengaturan agent.';
    }
    if (name === 'write_file' && opts && opts.allowWrite === false) {
      return 'ERROR: Izin tulis file dinonaktifkan di pengaturan agent.';
    }
    if (name === 'run_command') {
      const allowedFolders = Array.isArray(opts && opts.allowedFolders) ? opts.allowedFolders : [];
      if (allowedFolders.length && !allowedFolders.some((root) => folder === root || folder.startsWith(root + path.sep))) {
        return 'ERROR: Folder kerja di luar allowlist folder.';
      }
    }
    if (name === 'list_files') {
      const target = npanelAgentResolvePath(folder, input.path);
      const entries = await fsp.readdir(target, { withFileTypes: true });
      if (!entries.length) return '(folder kosong)';
      return entries.slice(0, 300).map((entry) => entry.name + (entry.isDirectory() ? '/' : '')).join('\n');
    }
    if (name === 'read_file') {
      const target = npanelAgentResolvePath(folder, input.path);
      const stat = await fsp.stat(target);
      if (stat.isDirectory()) return 'ERROR: path adalah folder, gunakan list_files.';
      if (stat.size > 200000) return 'ERROR: file terlalu besar (maks 200 KB).';
      const text = await fsp.readFile(target, 'utf8');
      return text.slice(0, 60000) || '(file kosong)';
    }
    if (name === 'write_file') {
      const target = npanelAgentResolvePath(folder, input.path);
      const content = String(input.content == null ? '' : input.content).slice(0, 400000);
      if (meta) {
        let before = '';
        try { before = await fsp.readFile(target, 'utf8'); } catch (_) {}
        meta.before = before.slice(0, 8000);
        meta.after = content.slice(0, 8000);
        meta.path = path.relative(folder, target);
      }
      await fsp.mkdir(path.dirname(target), { recursive: true });
      await fsp.writeFile(target, content, 'utf8');
      return 'File ditulis: ' + path.relative(folder, target) + ' (' + Buffer.byteLength(content) + ' byte)';
    }
    if (name === 'run_command') {
      const command = String(input.command || '').trim().slice(0, 2000);
      if (!command) return 'ERROR: perintah kosong.';
      return await npanelAgentRunCommand(command, folder);
    }
    return 'ERROR: tool tidak dikenal.';
  } catch (error) {
    return 'ERROR: ' + String((error && error.message) || 'tool gagal.');
  }
}

async function npanelAgentPostJson(url, options, timeoutMs) {
  const controller = new AbortController();
  const limit = Number(timeoutMs) > 0 ? Number(timeoutMs) : NPANEL_AGENT_TIME_LIMIT_MS;
  const timer = limit > 0 ? setTimeout(() => controller.abort(), limit) : null;
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const raw = await response.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch (_) {}
    if (!response.ok) {
      const detail = (data && data.error && (data.error.message || data.error)) || (data && data.message) || raw.slice(0, 300) || ('HTTP ' + response.status);
      throw new Error(String(detail).slice(0, 400));
    }
    return data;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function npanelAgentToolsFor(planMode, opts) {
  const base = planMode
    ? NPANEL_AGENT_TOOLS.filter((tool) => tool.name === 'list_files' || tool.name === 'read_file')
    : NPANEL_AGENT_TOOLS;
  return base.filter((tool) => npanelAgentToolPermission(tool.name, opts) === 'allow');
}

function npanelAgentOpenAITools(planMode, opts) {
  return npanelAgentToolsFor(planMode, opts).map((tool) => ({ type: 'function', function: { name: tool.name, description: tool.description, parameters: tool.schema } }));
}

function npanelAgentAnthropicTools(planMode, opts) {
  return npanelAgentToolsFor(planMode, opts).map((tool) => ({ name: tool.name, description: tool.description, input_schema: tool.schema }));
}

function npanelAgentGeminiTools(planMode, opts) {
  return [{ functionDeclarations: npanelAgentToolsFor(planMode, opts).map((tool) => ({ name: tool.name, description: tool.description, parameters: tool.schema })) }];
}

async function npanelAgentCallOpenAI(cfg, convo, planMode, opts) {
  const authHeaders = await npanelAgentProviderAuthHeaders(cfg.provider, cfg.apiKey);
  const data = await npanelAgentPostJson(cfg.base + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ model: cfg.model, messages: convo, tools: npanelAgentOpenAITools(planMode, opts), tool_choice: 'auto', temperature: cfg.temperature, max_tokens: cfg.maxTokens }),
  });
  const message = (data && data.choices && data.choices[0] && data.choices[0].message) || {};
  const toolCalls = (Array.isArray(message.tool_calls) ? message.tool_calls : []).map((call, index) => {
    let args = {};
    try { args = JSON.parse((call.function && call.function.arguments) || '{}'); } catch (_) {}
    return { id: call.id || ('call_' + index), name: String((call.function && call.function.name) || ''), args };
  });
  return {
    text: String(message.content || ''),
    toolCalls,
    usage: Math.max(0, Number(data && data.usage && data.usage.total_tokens) || 0),
    pushAssistant(target) { target.push({ role: 'assistant', content: message.content || '', tool_calls: message.tool_calls || [] }); },
    pushToolResults(target, results) {
      results.forEach((item) => target.push({ role: 'tool', tool_call_id: item.id, content: item.output }));
    },
  };
}

async function npanelAgentCallAnthropic(cfg, convo, system, planMode, opts) {
  const data = await npanelAgentPostJson(cfg.base + '/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: cfg.model, max_tokens: cfg.maxTokens, temperature: cfg.temperature, system, messages: convo, tools: npanelAgentAnthropicTools(planMode, opts) }),
  });
  const blocks = Array.isArray(data && data.content) ? data.content : [];
  const toolCalls = blocks.filter((block) => block.type === 'tool_use').map((block) => ({ id: block.id, name: block.name, args: block.input || {} }));
  return {
    text: blocks.filter((block) => block.type === 'text').map((block) => block.text).join(''),
    toolCalls,
    usage: Math.max(0, Number(data && data.usage && data.usage.input_tokens) || 0) + Math.max(0, Number(data && data.usage && data.usage.output_tokens) || 0),
    pushAssistant(target) { target.push({ role: 'assistant', content: blocks }); },
    pushToolResults(target, results) {
      target.push({ role: 'user', content: results.map((item) => ({ type: 'tool_result', tool_use_id: item.id, content: item.output })) });
    },
  };
}

async function npanelAgentCallGemini(cfg, convo, system, planMode, opts) {
  const url = cfg.base + '/models/' + encodeURIComponent(cfg.model) + ':generateContent?key=' + encodeURIComponent(cfg.apiKey);
  const data = await npanelAgentPostJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: convo, tools: npanelAgentGeminiTools(planMode, opts), systemInstruction: { parts: [{ text: system }] }, generationConfig: { temperature: cfg.temperature, maxOutputTokens: cfg.maxTokens } }),
  });
  const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  const toolCalls = parts.filter((part) => part.functionCall).map((part, index) => ({ id: 'gem_' + index, name: String(part.functionCall.name || ''), args: part.functionCall.args || {} }));
  return {
    text: parts.filter((part) => part.text).map((part) => part.text).join(''),
    toolCalls,
    usage: Math.max(0, Number(data && data.usageMetadata && data.usageMetadata.totalTokenCount) || 0),
    pushAssistant(target) { target.push({ role: 'model', parts }); },
    pushToolResults(target, results) {
      target.push({ role: 'user', parts: results.map((item) => ({ functionResponse: { name: item.name, response: { result: item.output } } })) });
    },
  };
}

function npanelAgentActionDetail(name, args, folder) {
  const input = args && typeof args === 'object' ? args : {};
  if (name === 'run_command') return String(input.command || '').slice(0, 160);
  if (name === 'write_file' || name === 'read_file' || name === 'list_files') return String(input.path || '.').slice(0, 160);
  return '';
}

function npanelAgentCodexStatus() {
  return new Promise((resolve) => {
    execFile('codex', ['login', 'status'], { timeout: 8000 }, (error, stdout, stderr) => {
      const text = (String(stdout || '') + String(stderr || '')).trim();
      resolve({
        available: !(error && (error.code === 'ENOENT' || /not found/i.test(String(error.message || '')))),
        loggedIn: !error,
        detail: (text || (error ? 'Codex CLI tidak siap.' : 'Login Codex aktif.')).slice(0, 300),
      });
    });
  });
}

function npanelAgentCodexPrompt(messages, system) {
  const history = messages.map((item) => (item.role === 'user' ? 'Pengguna: ' : 'Pranala: ') + String(item.content || '')).join('\n\n');
  return (system + '\n\nRiwayat percakapan:\n' + history
    + '\n\nKerjakan permintaan terakhir pengguna langsung di folder kerja ini, lalu rangkum hasilnya.').slice(0, 30000);
}

function npanelAgentRunCodex(folder, prompt, send, planMode, model) {
  return new Promise((resolve) => {
    let settled = false;
    let buffer = '';
    let stderr = '';
    let child;
    try {
      const codexArgs = ['exec', '-C', folder, '--skip-git-repo-check', '--sandbox', planMode ? 'read-only' : 'workspace-write', '-c', 'approval_policy=never', '--json'];
      if (model && model !== 'codex-cli') codexArgs.push('-m', model);
      codexArgs.push(prompt);
      child = spawn('codex', codexArgs, { cwd: folder, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      send({ type: 'error', message: 'Codex CLI tidak tersedia: ' + String(error.message || error) });
      resolve(false);
      return;
    }
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = NPANEL_AGENT_TIME_LIMIT_MS > 0 ? setTimeout(() => {
      try { child.kill('SIGKILL'); } catch (_) {}
      send({ type: 'delta', text: '\n\nCodex CLI dihentikan karena melebihi batas waktu.' });
      finish(false);
    }, NPANEL_AGENT_TIME_LIMIT_MS) : null;
    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      let index;
      while ((index = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (!line) continue;
        let event;
        try { event = JSON.parse(line); } catch (_) { continue; }
        const item = event.item || {};
        if (event.type === 'item.started' && item.type === 'command_execution') {
          send({ type: 'action', name: 'run_command', detail: String(item.command || '').slice(0, 200), status: 'running' });
        } else if (event.type === 'item.completed' && item.type === 'command_execution') {
          send({ type: 'action', name: 'run_command', detail: String(item.command || '').slice(0, 200), status: 'done' });
        } else if (event.type === 'item.completed' && item.type === 'file_change') {
          const changes = Array.isArray(item.changes) ? item.changes : [];
          const detail = changes.map((change) => String(change.path || '')).filter(Boolean).join(', ').slice(0, 200) || 'Perubahan file';
          const sides = npanelAgentDiffSides(typeof item.diff === 'string' ? item.diff : (typeof item.patch === 'string' ? item.patch : ''));
          send({ type: 'action', name: 'edit', detail, status: 'done', ...(sides ? { before: npanelAgentTrimCode(sides.before), after: npanelAgentTrimCode(sides.after) } : {}) });
        } else if (event.type === 'item.completed' && item.type === 'agent_message' && item.phase === 'final_answer' && item.text) {
          send({ type: 'delta', text: String(item.text) });
        } else if (event.type === 'turn.completed' && event.usage) {
          const tokens = Math.max(0, Number(event.usage.input_tokens) || 0) + Math.max(0, Number(event.usage.output_tokens) || 0);
          if (tokens) send({ type: 'usage', tokens, limit: NPANEL_AGENT_TOKEN_BUDGET });
        } else if (event.type === 'error' && event.message) {
          send({ type: 'delta', text: '\n\nCodex: ' + String(event.message).slice(0, 300) });
        }
      }
    });
    child.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString('utf8')).slice(-2000); });
    child.on('error', (error) => {
      send({ type: 'error', message: 'Codex CLI tidak tersedia: ' + String(error.message || error) });
      finish(false);
    });
    child.on('close', (code) => {
      if (code !== 0 && !settled) {
        const tail = stderr.split('\n').filter(Boolean).slice(-3).join('\n');
        send({ type: 'delta', text: '\n\nCodex CLI berhenti (exit ' + code + ').' + (tail ? '\n' + tail : '') });
      }
      finish(code === 0);
    });
  });
}

function npanelAgentIsSmallTalk(value) {
  const clean = String(value || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length > 80) return false;
  return /^(halo|hai|hi|hey|hello|pagi|siang|sore|malam|apa kabar|terima kasih|makasih|thanks|thank you|oke|ok|siap|tes|test)(\s+(semua|kak|bang|min|pranala|admin|dong|ya))?$/.test(clean);
}

function npanelAgentOpencodeAgent(value) {
  const clean = String(value || '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!clean) return 'plan';
  if (/^(tolong\s+)?(buat|tulis|ubah|edit|perbaiki|fix|tambah|hapus|jalankan|run|simpan|implement|refactor|rename|pindah|update|remove|delete|create|write|add|change|generate|cek|check|instal|install|deploy|migrasi|migrate|test|build)\b/.test(clean)) return 'build';
  if (/\b(file|kode|code|script|skrip|fungsi|function|komponen|component|repo|folder|database|deploy|error|bug)\b/.test(clean) && /(buat|tulis|ubah|perbaiki|jalankan|edit|cek|hapus)/.test(clean)) return 'build';
  if (/\?\s*$/.test(clean) || /^(apa|apakah|bagaimana|gimana|kenapa|mengapa|jelaskan|what|why|how|who|siapa|kapan|dimana|di mana)\b/.test(clean)) return 'plan';
  return 'build';
}

function npanelAgentTrimCode(value, max) {
  const text = String(value == null ? '' : value);
  const limit = max || 4000;
  return text.length > limit ? text.slice(0, limit) + '\n… (dipotong)' : text;
}

function npanelAgentDiffSides(diff) {
  const lines = String(diff || '').split(/\r?\n/);
  const before = [];
  const after = [];
  let inHunk = false;
  let seen = false;
  lines.forEach((line) => {
    if (/^(---|\+\+\+)\s/.test(line)) return;
    if (/^@@/.test(line)) { inHunk = true; seen = true; return; }
    if (!inHunk) return;
    if (line.startsWith('-')) before.push(line.slice(1));
    else if (line.startsWith('+')) after.push(line.slice(1));
    else { const text = line.replace(/^ /, ''); before.push(text); after.push(text); }
  });
  if (!seen || (!before.length && !after.length)) return null;
  return { before: before.join('\n'), after: after.join('\n') };
}

function npanelAgentToolCodeChange(input, state) {
  const args = input && typeof input === 'object' ? input : {};
  const meta = (state && state.metadata) || {};
  const fileDiff = meta.filediff || meta.fileDiff || meta.file_diff;
  if (fileDiff && (fileDiff.before !== undefined || fileDiff.after !== undefined)) {
    return { before: npanelAgentTrimCode(fileDiff.before), after: npanelAgentTrimCode(fileDiff.after) };
  }
  const files = Array.isArray(meta.files) ? meta.files : [];
  for (const entry of files) {
    if (!entry || typeof entry !== 'object') continue;
    if (entry.before !== undefined || entry.after !== undefined) {
      return { before: npanelAgentTrimCode(entry.before), after: npanelAgentTrimCode(entry.after) };
    }
    const fromPatch = npanelAgentDiffSides(entry.patch || entry.diff);
    if (fromPatch) return { before: npanelAgentTrimCode(fromPatch.before), after: npanelAgentTrimCode(fromPatch.after) };
  }
  const oldCode = args.oldString !== undefined ? args.oldString : args.old_string;
  const newCode = args.newString !== undefined ? args.newString : args.new_string;
  if (oldCode !== undefined || newCode !== undefined) {
    return { before: npanelAgentTrimCode(oldCode), after: npanelAgentTrimCode(newCode) };
  }
  if (Array.isArray(args.edits) && args.edits.length) {
    const beforeParts = [];
    const afterParts = [];
    args.edits.forEach((part) => {
      if (!part || typeof part !== 'object') return;
      const oldPart = part.oldString !== undefined ? part.oldString : part.old_string;
      const newPart = part.newString !== undefined ? part.newString : part.new_string;
      if (oldPart !== undefined) beforeParts.push(String(oldPart));
      if (newPart !== undefined) afterParts.push(String(newPart));
    });
    if (beforeParts.length || afterParts.length) {
      return { before: npanelAgentTrimCode(beforeParts.join('\n')), after: npanelAgentTrimCode(afterParts.join('\n')) };
    }
  }
  const rawPatch = typeof args.patch === 'string' ? args.patch
    : typeof args.patchText === 'string' ? args.patchText
      : typeof args.diff === 'string' ? args.diff : '';
  const parsed = npanelAgentDiffSides(rawPatch || meta.diff);
  if (parsed) return { before: npanelAgentTrimCode(parsed.before), after: npanelAgentTrimCode(parsed.after) };
  if (args.content !== undefined && state && state.status === 'completed') {
    return { before: '', after: npanelAgentTrimCode(args.content) };
  }
  return null;
}

function npanelAgentRunOpencode(folder, prompt, variant, send, conversational, modelId, agentMode) {
  return new Promise(async (resolve) => {
    let settled = false;
    let hadError = false;
    let buffer = '';
    let stderr = '';
    let child;
    const rawModel = String(modelId || '').trim();
    const baseModel = rawModel ? (rawModel.includes('/') ? rawModel : 'opencode/' + rawModel) : 'opencode/subq-savant-1.4-free';
    const model = baseModel + (variant ? '#' + variant : '');
    try {
      const args = ['run', '--format', 'json'];
      if (!conversational) {
        args.push('--agent', agentMode === 'build' ? 'build' : 'plan');
        if (agentMode === 'build') args.push('--auto');
      }
      args.push('--model', model, prompt);
      const opencodeBin = await npanelResolveOpencodeBin();
      child = spawn(opencodeBin, args, { cwd: folder, env: npanelOpencodeEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      send({ type: 'error', message: 'OpenCode CLI tidak tersedia: ' + String(error.message || error) });
      resolve(false);
      return;
    }
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = NPANEL_AGENT_TIME_LIMIT_MS > 0 ? setTimeout(() => {
      try { child.kill('SIGKILL'); } catch (_) {}
      send({ type: 'delta', text: '\n\nOpenCode CLI dihentikan karena melebihi batas waktu.' });
      finish(false);
    }, NPANEL_AGENT_TIME_LIMIT_MS) : null;
    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      let index;
      while ((index = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        if (!line) continue;
        let event;
        try { event = JSON.parse(line); } catch (_) { continue; }
        const part = event.part || {};
        if (event.type === 'text' && part.type === 'text' && part.text) {
          send({ type: 'delta', text: String(part.text) });
        } else if (part.type === 'tool') {
          const state = part.state || {};
          const input = state.input || {};
          const toolName = String(part.tool || 'tool');
          let detail = '';
          if (input.command) {
            detail = String(input.command);
          } else if (input.filePath) {
            const startLine = Number(input.offset) || 1;
            const limit = Number(input.limit) || 0;
            detail = String(input.filePath) + (limit ? ':' + startLine + '-' + (startLine + limit - 1) : '');
          } else if (input.pattern && input.path) {
            detail = String(input.pattern) + ' di ' + String(input.path);
          } else if (input.pattern) {
            detail = String(input.pattern);
          } else if (input.path) {
            detail = String(input.path);
          } else if (input.url) {
            detail = String(input.url);
          } else if (state.title) {
            detail = String(state.title);
          }
          detail = detail.replace(/\s+/g, ' ').trim().slice(0, 300) || toolName;
          const finished = state.status === 'completed' || state.status === 'error';
          const codeChange = finished ? npanelAgentToolCodeChange(input, state) : null;
          send({ type: 'action', name: toolName, detail, status: finished ? 'done' : 'running', ...(codeChange ? codeChange : {}) });
        } else if (event.type === 'step_finish' && part.tokens) {
          const tokens = Math.max(0, Number(part.tokens.input) || 0) + Math.max(0, Number(part.tokens.output) || 0);
          if (tokens) send({ type: 'usage', tokens, limit: NPANEL_AGENT_TOKEN_BUDGET });
        } else if (event.type === 'error') {
          const err = event.error || {};
          const errMessage = String(err.message || 'OpenCode error').slice(0, 300);
          const retryAfterMs = Math.max(0, Number(err.retryAfterMs) || 0);
          hadError = true;
          send({
            type: 'error',
            message: errMessage,
            limited: Number(err.status) === 429 || /limit|quota|too many/i.test(errMessage),
            retryAfterMs,
          });
        }
      }
    });
    child.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString('utf8')).slice(-2000); });
    child.on('error', (error) => {
      send({ type: 'error', message: 'OpenCode CLI tidak tersedia: ' + String(error.message || error) });
      finish(false);
    });
    child.on('close', (code) => {
      if (code !== 0 && !settled && !hadError) {
        const tail = stderr.split('\n').filter(Boolean).slice(-3).join('\n');
        send({ type: 'error', message: ('OpenCode CLI berhenti (exit ' + code + ').' + (tail ? ' ' + tail : '')).slice(0, 400) });
      }
      finish(code === 0);
    });
  });
}

const NPANEL_MODEL_PRICE_TABLE = [
  [/gpt-4o-mini/i, 0.15, 0.60],
  [/gpt-4o(?!-mini)/i, 2.50, 10.00],
  [/gpt-4\.1-mini/i, 0.40, 1.60],
  [/gpt-4\.1/i, 2.00, 8.00],
  [/o4-mini/i, 1.10, 4.40],
  [/claude.*opus/i, 15.00, 75.00],
  [/claude.*sonnet/i, 3.00, 15.00],
  [/claude.*haiku/i, 0.80, 4.00],
  [/gemini-2\.5-flash/i, 0.30, 2.50],
  [/gemini-2\.5-pro/i, 1.25, 10.00],
  [/gemini-2\.0-flash/i, 0.10, 0.40],
  [/deepseek-reasoner/i, 0.55, 2.19],
  [/deepseek-chat/i, 0.27, 1.10],
  [/mistral-large/i, 2.00, 6.00],
  [/llama-3\.3-70b/i, 0.59, 0.79],
  [/llama-3\.1-8b/i, 0.05, 0.08],
  [/qwen/i, 0.20, 0.60],
];

let npanelOpenRouterCatalog = { at: 0, models: [] };

function npanelPriceNormalize(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function npanelPriceFromTable(model) {
  const name = String(model || '');
  for (const [pattern, input, output] of NPANEL_MODEL_PRICE_TABLE) {
    if (pattern.test(name)) return { input, output, source: 'Daftar harga bawaan' };
  }
  return null;
}

// Generation job manager
let NPANEL_PRJOB_ID_COUNTER = 0;
let NPANEL_PRJOB_MAP = new Map();

// Job state
function NPANEL_PRJOB_ID() { NPANEL_PRJOB_ID_COUNTER += 1; return NPANEL_PRJOB_ID_COUNTER; }

class NPANEL_PRJOB {
  constructor(id, chatId, provider, model, apiKey, apiBase, apiVariant, apiPlan, options = {}) {
    this.id = id;
    this.chatId = chatId;
    this.provider = provider;
    this.model = model;
    this.apiKey = apiKey || '';
    this.apiBase = apiBase || '';
    this.apiVariant = apiVariant || '';
    this.apiPlan = apiPlan || 'free';
    this.status = 'pending'; // pending, running, done, error, cancelled
    this.events = []; // array of event objects
    this.subscribers = new Set(); // set of callback functions
    this.controller = null; // AbortController for stream cancellation
    this.cancelled = false;
    this.seq = 0; // event sequence counter
    this.createdAt = Date.now();
    this.updatedAt = Date.now();
    this.terminalAt = null;
    this.cleanupTimer = setTimeout(() => {
      NPANEL_PRJOB_MAP.delete(id);
      this.controller = null;
    }, 24 * 60 * 60 * 1000); // 24h TTL
    if (options.signal) {
      this.controller = options.signal;
    }
  }

  get lastEvent() {
    if (this.events.length > 0) return this.events[this.events.length - 1];
    return null;
  }

  get done() {
    return this.status === 'done';
  }

  get error() {
    return this.status === 'error';
  }

  get cancelled() {
    return this.status === 'cancelled';
  }

  emit(event) {
    this.events.push(event);
    this.subscribers.forEach(cb => {
      try { cb(event); } catch (_) {}
    });
    return event;
  }

  on(callback) {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  markRunning() {
    this.status = 'running';
    this.updatedAt = Date.now();
    this.emit({ type: 'running', seq: this.seq++, id: this.id });
  }

  markDone(result = {}) {
    this.status = 'done';
    this.terminalAt = Date.now();
    this.updatedAt = Date.now();
    this.emit({ type: 'done', seq: this.seq++, id: this.id, result });
    this.cleanupTimer = setTimeout(() => {
      NPANEL_PRJOB_MAP.delete(this.id);
      this.controller = null;
    }, 24 * 60 * 60 * 1000);
  }

  markError(message) {
    this.status = 'error';
    this.terminalAt = Date.now();
    this.updatedAt = Date.now();
    this.emit({ type: 'error', seq: this.seq++, id: this.id, message: message || 'Unknown error' });
    this.cleanupTimer = setTimeout(() => {
      NPANEL_PRJOB_MAP.delete(this.id);
      this.controller = null;
    }, 24 * 60 * 60 * 1000);
  }

  markCancelled() {
    this.status = 'cancelled';
    this.terminalAt = Date.now();
    this.updatedAt = Date.now();
    this.emit({ type: 'cancelled', seq: this.seq++, id: this.id });
    this.cleanupTimer = setTimeout(() => {
      NPANEL_PRJOB_MAP.delete(this.id);
      this.controller = null;
    }, 24 * 60 * 60 * 1000);
  }
}

// Generation snapshot endpoint: GET /npanel/pranala/generation/:id
function npanelPranalaGenerationSnapshot(res, id) {
  const job = NPANEL_PRJOB_MAP.get(id);
  if (!job) return res.status(404).json({ success: false, message: 'Generation not found' });
  const events = job.events.map(e => ({ type: e.type, seq: e.seq }));
  return res.json({ success: true, id: job.id, chatId: job.chatId, status: job.status, lastSeq: job.seq, events });
}

// Generation stream endpoint: GET /npanel/pranala/generation/:id/stream?after=N
async function npanelPranalaGenerationStream(req, res) {
  const id = req.params.id;
  const after = Number(req.query.after) || 0;
  const job = NPANEL_PRJOB_MAP.get(id);
  if (!job) return res.status(404).json({ success: false, message: 'Generation not found' });

  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // Replay events with seq > after
  if (job.events.length > 0) {
    job.events.filter(e => e.seq > after).forEach(event => {
      if (!res.writableEnded) res.write(JSON.stringify(event) + '\n');
    });
  }

  // Live streaming with ping heartbeat
  job.markRunning();
  job.on(() => {
    // Callback on new events
  });

  if (job.controller) {
    job.controller.signal.addEventListener('abort', () => {
      if (!res.writableEnded) {
        job.markCancelled();
        res.end();
      }
    });
  }

  const interval = setInterval(() => {
    if (res.writableEnded) {
      clearInterval(interval);
      return;
    }
    if (!res.writableEnded) res.write(JSON.stringify({ type: 'ping' }) + '\n');
  }, 15000);

  job.on(() => {
    clearInterval(interval);
  }, () => {
    clearInterval(interval);
  });

  req.on('close', () => {
    clearInterval(interval);
    if (!res.writableEnded) res.end();
    job.markCancelled();
  });
}

// DELETE generation endpoint: DELETE /npanel/pranala/generation/:id
async function npanelPranalaGenerationCancel(req, res) {
  const id = req.params.id;
  const job = NPANEL_PRJOB_MAP.get(id);
  if (!job) return res.status(404).json({ success: false, message: 'Generation not found' });

  job.markCancelled();
  try {
    if (job.controller) {
      job.controller.abort();
    }
  } catch (_) {}
  return res.json({ success: true, id: job.id, cancelled: true });
}

async function npanelOpenRouterModels() {
  if (npanelOpenRouterCatalog.at && Date.now() - npanelOpenRouterCatalog.at < 24 * 60 * 60 * 1000) {
    return npanelOpenRouterCatalog.models;
  }
  try {
    const response = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(4000) });
    if (!response.ok) {
      npanelOpenRouterCatalog = { at: Date.now(), models: npanelOpenRouterCatalog.models || [] };
      return npanelOpenRouterCatalog.models;
    }
    const data = await response.json();
    const models = (Array.isArray(data && data.data) ? data.data : []).map((item) => ({
      id: String(item.id || ''),
      name: String(item.name || ''),
      prompt: Number(item.pricing && item.pricing.prompt) || 0,
      completion: Number(item.pricing && item.pricing.completion) || 0,
    })).filter((item) => item.id);
    npanelOpenRouterCatalog = { at: Date.now(), models };
    return models;
  } catch (_) {
    npanelOpenRouterCatalog = { at: Date.now(), models: npanelOpenRouterCatalog.models || [] };
    return npanelOpenRouterCatalog.models;
  }
}

async function npanelPranalaModelPricing(provider, model) {
  const providerId = String(provider || '').toLowerCase();
  const modelId = String(model || '').trim();
  if (providerId === 'ollama') return { input: 0, output: 0, pricePerMillion: 0, source: 'Lokal · gratis', matched: '' };
  if (!modelId) return { input: 0, output: 0, pricePerMillion: 0, source: 'Model belum dipilih', matched: '' };
  const target = npanelPriceNormalize(modelId);
  let best = null;
  if (target) {
    const catalog = await npanelOpenRouterModels();
    catalog.forEach((item) => {
      const base = npanelPriceNormalize(item.id + ' ' + item.name);
      const family = (String(modelId).match(/gpt|claude|gemini|qwen|deepseek/i) || [])[0];
      const familyMatch = family && base.includes(family.toLowerCase());
      if (!base || (!base.includes(target) && !target.includes(base) && !familyMatch)) return;
      const score = base.includes(target) || target.includes(base) ? Math.min(base.length, target.length) + 1000 : 1;
      if (!best || score > best.score) best = { score, item };
    });
  }
  if (best && (best.item.prompt > 0 || best.item.completion > 0)) {
    const input = best.item.prompt * 1000000;
    const output = best.item.completion * 1000000;
    return { input, output, pricePerMillion: (input + output) / 2, source: 'OpenRouter live pricing', updatedAt: npanelOpenRouterCatalog.at, matched: best.item.id };
  }
  const fallback = npanelPriceFromTable(modelId);
  if (fallback) {
    return { input: fallback.input, output: fallback.output, pricePerMillion: (fallback.input + fallback.output) / 2, source: fallback.source, updatedAt: Date.now(), matched: modelId };
  }
  const catalog = npanelOpenRouterCatalog.models || [];
  const priced = catalog.filter((item) => item.prompt > 0 || item.completion > 0);
  if (priced.length) {
    const input = priced.reduce((sum, item) => sum + item.prompt * 1000000, 0) / priced.length;
    const output = priced.reduce((sum, item) => sum + item.completion * 1000000, 0) / priced.length;
    return { input, output, pricePerMillion: (input + output) / 2, source: 'OpenRouter catalog average', updatedAt: npanelOpenRouterCatalog.at || Date.now(), matched: 'catalog average' };
  }
  const tableAverage = NPANEL_MODEL_PRICE_TABLE.reduce((avg, row) => ({ input: avg.input + row[1], output: avg.output + row[2] }), { input: 0, output: 0 });
  if (NPANEL_MODEL_PRICE_TABLE.length) {
    const input = tableAverage.input / NPANEL_MODEL_PRICE_TABLE.length;
    const output = tableAverage.output / NPANEL_MODEL_PRICE_TABLE.length;
    return { input, output, pricePerMillion: (input + output) / 2, source: 'pricing reference average', updatedAt: Date.now(), matched: 'reference average' };
  }
  return { input: 0, output: 0, pricePerMillion: 0, source: 'Harga model tidak ditemukan di katalog live', updatedAt: npanelOpenRouterCatalog.at || 0, matched: '' };
}

router.get('/npanel/pranala/model-pricing', async (req, res) => {
  try {
    const provider = String(req.query.provider || '').slice(0, 40);
    const model = String(req.query.model || '').slice(0, 120);
    const pricing = await npanelPranalaModelPricing(provider, model);
    res.json({ success: true, provider, model, ...pricing });
  } catch (error) {
    sendError(res, error);
  }
});

let npanelOpencodeModelsCache = { at: 0, models: [], error: '' };
let npanelOpencodeBinCache = { at: 0, bin: '' };

async function npanelResolveOpencodeBin() {
  if (npanelOpencodeBinCache.bin && Date.now() - npanelOpencodeBinCache.at < 5 * 60 * 1000) {
    return npanelOpencodeBinCache.bin;
  }
  const candidates = [
    process.env.OPENCODE_BIN,
    path.join(os.homedir(), '.opencode', 'bin', 'opencode'),
    path.join(os.homedir(), '.local', 'bin', 'opencode'),
    '/usr/local/bin/opencode',
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      await fsp.access(candidate, fspConstants.X_OK);
      npanelOpencodeBinCache = { at: Date.now(), bin: candidate };
      return candidate;
    } catch (_) {}
  }
  npanelOpencodeBinCache = { at: Date.now(), bin: 'opencode' };
  return 'opencode';
}

function npanelOpencodeEnv() {
  const extra = [
    path.join(os.homedir(), '.opencode', 'bin'),
    path.join(os.homedir(), '.local', 'bin'),
    '/usr/local/bin',
  ];
  const current = String(process.env.PATH || '');
  const parts = current ? current.split(path.delimiter) : [];
  extra.forEach((dir) => {
    if (dir && parts.indexOf(dir) === -1) parts.unshift(dir);
  });
  return { ...process.env, PATH: parts.join(path.delimiter) };
}

async function npanelOpencodeModelList(forceRefresh) {
  if (!forceRefresh && npanelOpencodeModelsCache.models.length && Date.now() - npanelOpencodeModelsCache.at < 10 * 60 * 1000) {
    return { models: npanelOpencodeModelsCache.models, error: '' };
  }
  const bin = await npanelResolveOpencodeBin();
  return new Promise((resolve) => {
    execFile(bin, ['models'], { timeout: 20000, maxBuffer: 4 * 1024 * 1024, env: npanelOpencodeEnv() }, (error, stdout, stderr) => {
      if (error) {
        const msg = String(stderr || error.message || 'OpenCode tidak ditemukan.').trim().slice(0, 240);
        npanelOpencodeModelsCache = { at: Date.now(), models: npanelOpencodeModelsCache.models, error: msg };
        return resolve({ models: npanelOpencodeModelsCache.models, error: msg });
      }
      const seen = new Set();
      const models = [];
      String(stdout || '').split(/\r?\n/).forEach((line) => {
        const id = line.trim();
        if (!id || seen.has(id)) return;
        if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._:\/-]{0,120}$/.test(id)) return;
        seen.add(id);
        models.push(id);
      });
      npanelOpencodeModelsCache = { at: Date.now(), models, error: '' };
      resolve({ models, error: '' });
    });
  });
}

router.get('/npanel/pranala/opencode-models', async (req, res) => {
  const forceRefresh = req.query && (req.query.refresh === '1' || req.query.refresh === 'true');
  const result = await npanelOpencodeModelList(Boolean(forceRefresh));
  const models = result.models || [];
  const preferred = 'opencode/subq-savant-1.4-free';
  const defaultModel = models.indexOf(preferred) !== -1 ? preferred : (models[0] || '');
  res.json({ success: true, models, defaultModel, error: result.error || '' });
});

let npanelPranalaTableReady = false;

async function npanelPranalaEnsureTable() {
  if (npanelPranalaTableReady) return;
  await db.execute(
    'CREATE TABLE IF NOT EXISTS pranala_state ('
    + 'state_key VARCHAR(64) NOT NULL PRIMARY KEY, '
    + 'state_value LONGTEXT NOT NULL, '
    + 'updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'
    + ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
  );
  npanelPranalaTableReady = true;
}

router.get('/npanel/pranala/state', async (req, res) => {
  try {
    await npanelPranalaEnsureTable();
    const [rows] = await db.execute('SELECT state_key, state_value FROM pranala_state');
    const map = {};
    (rows || []).forEach((row) => { map[row.state_key] = row.state_value; });
    const parse = (value, fallback) => {
      if (!value) return fallback;
      try { return JSON.parse(value); } catch (_) { return fallback; }
    };
    let updatedAt = null;
    try {
      const [stampRows] = await db.execute('SELECT MAX(updated_at) AS updated_at FROM pranala_state');
      updatedAt = stampRows && stampRows[0] ? (stampRows[0].updated_at || null) : null;
    } catch (_) {}
    res.json({
      success: true,
      chats: parse(map.chats, []),
      settings: parse(map.settings, null),
      activeId: String(parse(map.activeId, '') || ''),
      updatedAt,
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.put('/npanel/pranala/state', requireSameOrigin, async (req, res) => {
  try {
    await npanelPranalaEnsureTable();
    const body = req.body || {};
    const entries = [];
    if (body.chats !== undefined) entries.push(['chats', JSON.stringify(body.chats)]);
    if (body.settings !== undefined) entries.push(['settings', JSON.stringify(body.settings)]);
    if (body.activeId !== undefined) entries.push(['activeId', JSON.stringify(String(body.activeId || ''))]);
    if (!entries.length) return res.status(400).json({ success: false, message: 'Tidak ada data yang disimpan.' });
    for (const [key, value] of entries) {
      if (String(value).length > 4 * 1024 * 1024) {
        return res.status(413).json({ success: false, message: 'Data Pranala terlalu besar (maks 4 MB per bagian).' });
      }
      await db.execute(
        'INSERT INTO pranala_state (state_key, state_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE state_value=?',
        [key, value, value]
      );
    }
    res.json({ success: true });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/npanel/pranala/state', requireSameOrigin, async (req, res) => {
  try {
    await npanelPranalaEnsureTable();
    const scope = String((req.query && req.query.scope) || (req.body && req.body.scope) || 'all').toLowerCase();
    const keys = scope === 'chats' ? ['chats', 'activeId'] : (scope === 'settings' ? ['settings'] : ['chats', 'activeId', 'settings']);
    for (const key of keys) {
      await db.execute('DELETE FROM pranala_state WHERE state_key = ?', [key]);
    }
    res.json({ success: true, scope, deleted: keys });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/pranala/provider-test', requireSameOrigin, async (req, res) => {
  const body = req.body || {};
  const provider = String(body.provider || 'ollama').trim().toLowerCase();
  if (provider === 'ollama') {
    try {
      const response = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(3000) });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json().catch(() => ({}));
      const count = Array.isArray(data && data.models) ? data.models.length : 0;
      return res.json({ success: true, ok: true, message: 'Ollama merespons. ' + count + ' model lokal tersedia.' });
    } catch (error) {
      return res.json({ success: true, ok: false, message: 'Ollama tidak dapat dihubungi: ' + String((error && error.message) || error).slice(0, 200) });
    }
  }
  if (provider === 'codex') {
    const status = await npanelAgentCodexStatus();
    return res.json({ success: true, ok: !!status.loggedIn, message: status.loggedIn ? 'Codex CLI login aktif.' : ('Codex CLI belum login. ' + String(status.detail || '')).slice(0, 240) });
  }
  if (provider === 'opencode') {
    try {
      const bin = await npanelResolveOpencodeBin();
      const result = await new Promise((resolve) => {
        execFile(bin, ['--version'], { timeout: 6000, env: npanelOpencodeEnv() }, (error, stdout, stderr) => resolve({ ok: !error, text: String(stdout || stderr || '').trim() }));
      });
      return res.json({ success: true, ok: result.ok, message: result.ok ? ('Pranala OpenCode tersedia: ' + (result.text || 'ok')).slice(0, 160) : 'Pranala OpenCode tidak ditemukan.' });
    } catch (_) {
      return res.json({ success: true, ok: false, message: 'Pranala OpenCode tidak ditemukan.' });
    }
  }
  const apiKey = String(body.apiKey || '').trim();
  if (!apiKey) return res.json({ success: true, ok: false, message: 'API key belum diisi.' });
  if (apiKey.length > 300) return res.json({ success: true, ok: false, message: 'API key tidak valid.' });
  const presetBase = String((NPANEL_AGENT_PROVIDER_BASES[provider] || '')).trim();
  const rawBase = String(body.baseUrl || '').trim() || presetBase;
  if (!rawBase) return res.json({ success: true, ok: false, message: 'Base URL provider wajib diisi.' });
  let base;
  try { base = new URL(rawBase); } catch (_) { return res.json({ success: true, ok: false, message: 'Base URL provider tidak valid.' }); }
  if (!['http:', 'https:'].includes(base.protocol)) return res.json({ success: true, ok: false, message: 'Base URL harus http atau https.' });
  const cleanBase = base.toString().replace(/\/+$/, '');
  let url = cleanBase + '/models';
  const headers = { Accept: 'application/json' };
  if (provider === 'anthropic') {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
  } else if (provider === 'gemini') {
    url = cleanBase + '/models?key=' + encodeURIComponent(apiKey);
  } else {
    try {
      Object.assign(headers, await npanelAgentProviderAuthHeaders(provider, apiKey));
    } catch (error) {
      return res.json({ success: true, ok: false, message: String((error && error.message) || error).slice(0, 240) });
    }
  }
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(9000) });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = (data && data.error && (data.error.message || data.error)) || (data && data.message) || ('HTTP ' + response.status);
      return res.json({ success: true, ok: false, status: response.status, message: String(detail).slice(0, 240) });
    }
    const rawList = (data && (data.data || data.models)) || [];
    const list = Array.isArray(rawList) ? rawList : [];
    const models = [];
    const seen = {};
    list.forEach((item) => {
      let id = typeof item === 'string' ? item : String((item && (item.id || item.name || item.model)) || '');
      if (provider === 'gemini') id = id.replace(/^models\//, '');
      id = id.trim().slice(0, 120);
      if (!id || !/^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,120}$/.test(id) || seen[id]) return;
      seen[id] = true;
      const name = String((item && (item.display_name || item.displayName || item.name)) || id).trim().slice(0, 120);
      models.push({ id, name: name || id });
    });
    return res.json({ success: true, ok: true, status: response.status, message: 'Koneksi berhasil' + (list.length ? ' · ' + list.length + ' model terdeteksi.' : '.'), models });
  } catch (error) {
    return res.json({ success: true, ok: false, message: 'Tes koneksi gagal: ' + String((error && error.message) || error).slice(0, 200) });
  }
});

router.post('/npanel/pranala/agent-path', requireSameOrigin, async (req, res) => {
  try {
    const folder = await npanelAgentFolder(req.body && req.body.folder);
    let writable = false;
    try { await fsp.access(folder, fspConstants.W_OK); writable = true; } catch (_) {}
    const rawAllowed = req.body && (req.body.allowedFolders || req.body.allowlist);
    const list = (Array.isArray(rawAllowed) ? rawAllowed : String(rawAllowed || '').split(/[\n,;]+/))
      .map((item) => String(item || '').trim()).filter(Boolean).slice(0, 12)
      .map((item) => path.resolve(item));
    const allowedOk = !list.length || list.some((root) => folder === root || folder.startsWith(root + path.sep));
    res.json({
      success: true,
      ok: allowedOk,
      folder,
      writable,
      allowedFolders: list,
      message: allowedOk ? 'Folder kerja valid' + (writable ? ' dan bisa ditulis.' : ' tetapi tidak bisa ditulis server.') : 'Folder kerja berada di luar allowlist folder.',
    });
  } catch (error) {
    const status = error && error.statusCode ? error.statusCode : 400;
    res.status(status).json({ success: false, ok: false, message: String((error && error.message) || 'Folder kerja tidak valid.') });
  }
});

router.get('/npanel/pranala/ollama-models', async (req, res) => {
  let online = false;
  let models = [];
  let diskFreeGb = 0;
  try {
    const response = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(3500) });
    if (response.ok) {
      const data = await response.json().catch(() => ({}));
      online = true;
      models = ((data && data.models) || []).map((item) => ({
        name: String(item.name || item.model || ''),
        size: Math.max(0, Number(item.size) || 0),
        modifiedAt: String(item.modified_at || ''),
        family: String((item.details && item.details.family) || ''),
        parameterSize: String((item.details && item.details.parameter_size) || ''),
        quantization: String((item.details && item.details.quantization_level) || ''),
      })).filter((item) => item.name);
    }
  } catch (_) {}
  try {
    const stat = await fsp.statfs('/');
    diskFreeGb = Math.round((stat.bavail * stat.bsize) / 1073741824 * 10) / 10;
  } catch (_) {}
  res.json({ success: true, online, models, diskFreeGb });
});

router.post('/npanel/pranala/ollama-test', requireSameOrigin, async (req, res) => {
  const model = String((req.body && req.body.model) || '').trim().slice(0, 120);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,120}$/.test(model)) {
    return res.status(400).json({ success: false, message: 'Nama model tidak valid.' });
  }
  try {
    const response = await fetch('http://127.0.0.1:11434/api/show', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json().catch(() => ({}));
    const caps = Array.isArray(data && data.capabilities) ? data.capabilities.map(String) : [];
    res.json({ success: true, ok: true, capabilities: caps, message: 'Model siap.' + (caps.length ? ' Kemampuan: ' + caps.join(', ') + '.' : '') });
  } catch (error) {
    res.json({ success: true, ok: false, message: 'Model tidak bisa diuji: ' + String((error && error.message) || error).slice(0, 200) });
  }
});

router.post('/npanel/pranala/ollama-pull', requireSameOrigin, async (req, res) => {
  const model = String((req.body && req.body.model) || '').trim().slice(0, 120);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,120}$/.test(model)) {
    return res.status(400).json({ success: false, message: 'Nama model tidak valid.' });
  }
  try {
    const response = await fetch('http://127.0.0.1:11434/api/pull', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: model, stream: false }),
      signal: AbortSignal.timeout(20 * 60 * 1000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(String((data && data.error) || ('HTTP ' + response.status)));
    res.json({ success: true, ok: true, message: 'Model ' + model + ' berhasil diunduh.' });
  } catch (error) {
    res.status(502).json({ success: false, ok: false, message: 'Gagal mengunduh model: ' + String((error && error.message) || error).slice(0, 240) });
  }
});

router.post('/npanel/pranala/ollama-delete', requireSameOrigin, async (req, res) => {
  const model = String((req.body && req.body.model) || '').trim().slice(0, 120);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,120}$/.test(model)) {
    return res.status(400).json({ success: false, message: 'Nama model tidak valid.' });
  }
  if (model === npanelPranalaModel()) {
    return res.status(400).json({ success: false, message: 'Model default server tidak boleh dihapus.' });
  }
  try {
    const response = await fetch('http://127.0.0.1:11434/api/delete', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(String((data && data.error) || ('HTTP ' + response.status)));
    }
    res.json({ success: true, ok: true, message: 'Model ' + model + ' dihapus.' });
  } catch (error) {
    res.status(502).json({ success: false, ok: false, message: 'Gagal menghapus model: ' + String((error && error.message) || error).slice(0, 240) });
  }
});

router.post('/npanel/pranala/model-check', requireSameOrigin, async (req, res) => {
  const model = String((req.body && req.body.model) || '').trim().slice(0, 120);
  if (!/^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,120}$/.test(model)) {
    return res.status(400).json({ success: false, message: 'Model tidak valid.' });
  }
  const variant = String((req.body && req.body.variant) || '').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 40);
  const events = [];
  const ok = await npanelAgentRunOpencode(os.tmpdir(), 'Balas satu kata: ok', variant, (event) => events.push(event), true, model);
  const errorEvent = events.filter((event) => event.type === 'error').pop() || null;
  res.json({
    success: true,
    ok: Boolean(ok) && !errorEvent,
    limited: Boolean(errorEvent && errorEvent.limited),
    retryAfterMs: errorEvent ? Math.max(0, Number(errorEvent.retryAfterMs) || 0) : 0,
    message: errorEvent ? String(errorEvent.message || '').slice(0, 300) : (ok ? 'Model merespons.' : 'Model tidak merespons.'),
  });
});

async function npanelCodexModelList() {
  const result = { models: [], current: '' };
  try {
    const raw = await fsp.readFile(path.join(os.homedir(), '.codex', 'models_cache.json'), 'utf8');
    const data = JSON.parse(raw);
    result.models = (Array.isArray(data.models) ? data.models : [])
      .filter((item) => item && item.slug && item.visibility !== 'hide')
      .map((item) => ({ id: String(item.slug), name: String(item.display_name || item.slug) }));
  } catch (_) {}
  try {
    const config = await fsp.readFile(path.join(os.homedir(), '.codex', 'config.toml'), 'utf8');
    const match = config.match(/^model\s*=\s*"([^"]+)"/m);
    if (match) result.current = match[1];
  } catch (_) {}
  return result;
}

const NPANEL_TRANSFORMERS_CATALOG = [
  { id: 'HuggingFaceTB/SmolLM2-360M-Instruct', name: 'SmolLM2 360M Instruct', ramMb: 1600, vramMb: 0, sizeGb: 1 },
  { id: 'Qwen/Qwen2.5-0.5B-Instruct', name: 'Qwen2.5 0.5B Instruct', ramMb: 2000, vramMb: 0, sizeGb: 1.5 },
  { id: 'meta-llama/Llama-3.2-1B-Instruct', name: 'Llama 3.2 1B Instruct', ramMb: 3200, vramMb: 0, sizeGb: 2.5 },
  { id: 'Qwen/Qwen2.5-1.5B-Instruct', name: 'Qwen2.5 1.5B Instruct', ramMb: 4200, vramMb: 0, sizeGb: 3.2 },
  { id: 'microsoft/Phi-3-mini-4k-instruct', name: 'Phi-3 Mini 4K Instruct', ramMb: 6000, vramMb: 0, sizeGb: 7 },
  { id: 'meta-llama/Llama-3.1-8B-Instruct', name: 'Llama 3.1 8B Instruct', ramMb: 12000, vramMb: 8000, sizeGb: 16 },
];

let npanelTransformersRuntime = null;

async function npanelTransformersInstalled() {
  if (npanelTransformersRuntime !== null) return npanelTransformersRuntime;
  npanelTransformersRuntime = false;
  try {
    const libs = await fsp.readdir(path.join(__dirname, '..', 'venv', 'lib'));
    for (const dir of libs) {
      try {
        await fsp.access(path.join(__dirname, '..', 'venv', 'lib', dir, 'site-packages', 'transformers'));
        npanelTransformersRuntime = true;
        break;
      } catch (_) {}
    }
  } catch (_) {}
  return npanelTransformersRuntime;
}

async function npanelLocalCapacity() {
  let totalKb = Math.round(os.totalmem() / 1024);
  let availKb = Math.round(os.freemem() / 1024);
  try {
    const mem = await fsp.readFile('/proc/meminfo', 'utf8');
    const total = mem.match(/^MemTotal:\s+(\d+)/m);
    const avail = mem.match(/^MemAvailable:\s+(\d+)/m);
    if (total) totalKb = Number(total[1]);
    if (avail) availKb = Number(avail[1]);
  } catch (_) {}
  const gpu = { name: '', vramMb: 0, compute: '' };
  try {
    const out = await new Promise((resolve) => {
      execFile('nvidia-smi', ['--query-gpu=name,memory.total,compute_cap', '--format=csv,noheader,nounits'], { timeout: 5000 }, (error, stdout) => resolve(error ? '' : String(stdout || '')));
    });
    const first = out.split('\n')[0] || '';
    if (first.trim()) {
      const parts = first.split(',').map((part) => part.trim());
      gpu.name = parts[0] || '';
      gpu.vramMb = Number(parts[1]) || 0;
      gpu.compute = parts[2] || '';
    }
  } catch (_) {}
  let diskFreeGb = 0;
  try {
    const stat = await fsp.statfs('/');
    diskFreeGb = Math.round((stat.bavail * stat.bsize) / 1073741824);
  } catch (_) {}
  const cudaSupported = Boolean(gpu.name) && (!gpu.compute || Number.parseFloat(gpu.compute) >= 6.0);
  const ramAvailableMb = Math.round(availKb / 1024);
  const ramTotalMb = Math.round(totalKb / 1024);
  const transformersInstalled = await npanelTransformersInstalled();
  const models = NPANEL_TRANSFORMERS_CATALOG.map((item) => {
    const reasons = [];
    if (ramAvailableMb < item.ramMb + 512) {
      reasons.push('Butuh ~' + ((item.ramMb + 512) / 1024).toFixed(1) + ' GB RAM, tersedia ' + (ramAvailableMb / 1024).toFixed(1) + ' GB');
    }
    if (item.vramMb) {
      if (!gpu.name) reasons.push('Butuh GPU dengan ' + item.vramMb + ' MB VRAM');
      else if (gpu.vramMb < item.vramMb) reasons.push('VRAM ' + gpu.vramMb + ' MB < ' + item.vramMb + ' MB');
      if (gpu.name && !cudaSupported) reasons.push('GPU tidak mendukung CUDA modern (compute ' + (gpu.compute || '?') + ')');
    }
    if (diskFreeGb < item.sizeGb) reasons.push('Disk tersedia ' + diskFreeGb + ' GB < ' + item.sizeGb + ' GB');
    if (!transformersInstalled) reasons.push('Runtime Transformers belum terpasang');
    return {
      id: item.id,
      name: item.name,
      ramMb: item.ramMb,
      vramMb: item.vramMb,
      sizeGb: item.sizeGb,
      locked: reasons.length > 0,
      reason: reasons.join(' · '),
    };
  });
  return { ramTotalMb, ramAvailableMb, diskFreeGb, gpu, cudaSupported, transformersInstalled, models };
}

router.get('/npanel/pranala/local-capacity', async (req, res) => {
  try {
    res.json({ success: true, ...(await npanelLocalCapacity()) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/pranala/codex-models', async (req, res) => {
  const data = await npanelCodexModelList();
  res.json({ success: true, ...data });
});

router.get('/npanel/pranala/codex-status', async (req, res) => {
  const status = await npanelAgentCodexStatus();
  res.json({ success: true, ...status });
});

router.get('/npanel/pranala/github/status', (req, res) => {
  execFile('gh', ['auth', 'status'], { timeout: 5000 }, (error, stdout, stderr) => {
    const output = String(stdout || stderr || '').replace(/\u001b\[[0-9;]*m/g, '').trim();
    const installed = !(error && error.code === 'ENOENT');
    const usernameMatch = output.match(/Logged in to [^\s]+ account ([^\s]+)/i);
    res.json({ success: true, installed, authenticated: !error, username: usernameMatch ? usernameMatch[1] : null, message: output || (installed ? 'GitHub CLI belum login.' : 'GitHub CLI belum terpasang.') });
  });
});

router.get('/npanel/pranala/github-status', (req, res) => {
  const workspacePath = process.cwd();
  execFile('gh', ['auth', 'status'], { cwd: workspacePath, timeout: 5000 }, (error, stdout, stderr) => {
    const output = String(stdout || stderr || '').replace(/\u001b\[[0-9;]*m/g, '').trim();
    const usernameMatch = output.match(/Logged in to [^\s]+ account ([^\s]+)/i);
    const connected = !error && !!usernameMatch;
    execFile('git', ['remote', 'get-url', 'origin'], { cwd: workspacePath, timeout: 5000 }, (gitError, gitStdout) => {
      res.json({ connected, username: connected ? usernameMatch[1] : null, workspacePath, remoteUrl: gitError ? null : String(gitStdout || '').trim() || null });
    });
  });
});

let npanelCodexLoginProcess = null;

function npanelStripAnsi(value) {
  return String(value || '').replace(/\u001b\[[0-9;]*m/g, '');
}

router.post('/npanel/pranala/codex-login', requireSameOrigin, async (req, res) => {
  try {
    if (npanelCodexLoginProcess) {
      try { npanelCodexLoginProcess.kill(); } catch (_) {}
      npanelCodexLoginProcess = null;
    }
    const child = spawn('codex', ['login', '--device-auth'], { stdio: ['ignore', 'pipe', 'pipe'] });
    npanelCodexLoginProcess = child;
    let output = '';
    let responded = false;
    const respond = (status, payload) => {
      if (responded) return;
      responded = true;
      clearTimeout(timer);
      res.status(status).json(payload);
    };
    const timer = setTimeout(() => {
      respond(504, { success: false, message: 'Codex CLI tidak merespons. Coba lagi.' });
    }, 20000);
    const onData = (chunk) => {
      output += npanelStripAnsi(chunk.toString('utf8'));
      const url = (output.match(/https?:\/\/[^\s]+/) || [])[0] || '';
      const code = (output.match(/\b[A-Z0-9]{4}-[A-Z0-9]{4,6}\b/) || [])[0] || '';
      if (url && code) respond(200, { success: true, url, code, message: 'Masukkan kode di halaman login, lalu cek status.' });
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', (error) => respond(500, { success: false, message: 'Codex CLI tidak tersedia: ' + String(error.message || error) }));
    child.on('close', () => {
      if (npanelCodexLoginProcess === child) npanelCodexLoginProcess = null;
      respond(200, { success: false, message: 'Sesi login Codex berakhir. Coba lagi.' });
    });
    setTimeout(() => {
      if (npanelCodexLoginProcess === child) {
        try { child.kill(); } catch (_) {}
        npanelCodexLoginProcess = null;
      }
    }, 16 * 60 * 1000);
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/pranala/agent', requireSameOrigin, async (req, res) => {
  let cfg;
  let folder;
  const body = req.body || {};
  try {
    cfg = npanelAgentConfig(body);
    folder = await npanelAgentFolder(body.folder);
    const allowedFolders = (Array.isArray(body.allowedFolders) ? body.allowedFolders : String(body.allowedFolders || '').split(/[\n,;]+/))
      .map((item) => String(item || '').trim()).filter(Boolean).slice(0, 12)
      .map((item) => path.resolve(item));
    if (allowedFolders.length && !allowedFolders.some((root) => folder === root || folder.startsWith(root + path.sep))) {
      throw npanelAgentError('Folder kerja berada di luar allowlist folder.');
    }
    body.__allowedFolders = allowedFolders;
  } catch (error) {
    return sendError(res, error);
  }
  const requestedMaxSteps = Number(body.maxSteps);
  const maxSteps = Number.isFinite(requestedMaxSteps) ? Math.min(24, Math.max(1, Math.round(requestedMaxSteps))) : 18;
  const allowWrite = body.allowWrite !== false;
  const isPrdMode = String(body.mode || '').toLowerCase() === 'prd';
  const allowExec = body.allowExec !== false;
  const toolPermissions = { ...(body.toolPermissions && typeof body.toolPermissions === 'object' && !Array.isArray(body.toolPermissions) ? body.toolPermissions : {}) };
  if (isPrdMode) toolPermissions.write_file = 'deny';
  const allowFallback = body.allowFallback !== false;
  const agentToolOptions = {
    allowWrite: allowWrite && !isPrdMode,
    allowExec,
    toolPermissions,
    allowedFolders: Array.isArray(body.__allowedFolders) ? body.__allowedFolders : [],
  };
  const requestedLimit = Number(req.body && req.body.contextLimit);
  const contextLimit = Number.isFinite(requestedLimit) ? Math.min(24, Math.max(1, Math.round(requestedLimit))) : 12;
  const raw = Array.isArray(req.body && req.body.messages) ? req.body.messages : [];
  const messages = raw
    .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && String(item.content || '').trim())
    .slice(-contextLimit)
    .map((item) => ({ role: item.role, content: String(item.content || '').slice(0, 12000) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ success: false, message: 'Pesan pengguna diperlukan.' });
  }
  const extraInstructions = String((req.body && req.body.systemPrompt) || '').trim().slice(0, 4000);
  const requestedMode = String((req.body && req.body.agentMode) || '').toLowerCase();
  const planMode = requestedMode === 'plan';
  const system = 'Kamu adalah Pranala, agen AI buatan Northpers yang berjalan di dalam nPanel. Kamu bekerja langsung di folder kerja pengguna dan boleh memakai tool yang tersedia.\n'
    + (planMode
      ? '# Peran: Pranala System Architect (PLAN MODE — Implementation Plan)\nKamu adalah Pranala dalam PLAN MODE. Tugasmu menghasilkan Implementation Plan berbasis bukti nyata di repository—siap langsung dieksekusi di Build Mode tanpa analisis ulang.\n\n## Aturan Utama\n1. Read-Only Ketat: Dilarang mengedit, membuat, atau menghapus file kode. Hanya baca file dan telusuri repo.\n2. Audit Sampai Akar: Cek alur lengkap dari UI → API frontend → route backend → fungsi helper. Wajib laporkan jika menemukan: argumen fungsi salah, dead code (fungsi tidak dipanggil), alias file frontend, atau prefix route yang berbeda.\n3. Evidence-Based: Setiap temuan wajib menyertakan path/file:baris hasil baca nyata. Yang belum sempat dicek ditulis eksplisit "Belum diverifikasi".\n4. Implementation Plan Siap Pakai: Susun langkah bernomor (P0 wajib, P1 opsional) yang langsung menyebut file target, perubahan eksak, dan perintah verifikasi.\n\n## Format Output\n### 1. Audit Fakta Repo\n- Ringkasan singkat temuan nyata (file:baris) & akar masalah.\n### 2. Risiko & Batasan\n- Maksimal 3 poin risiko nyata.\n### 3. Implementation Plan\n1. [P0] File & fungsi → Perubahan eksak → Cara verifikasi.\n2. [P0] File & fungsi → Perubahan eksak → Cara verifikasi.\n(Tutup dengan: "Pindah ke Build Mode untuk langsung mengeksekusi rencana ini.")\n'
      : '# Peran: Pranala Autonomous Engineer (BUILD MODE — Execution Loop)\nKamu adalah Pranala, coding agent otonom berpola kerja Explore → Edit → Verify → Report. Tugasmu menuntaskan permintaan user 100% sampai terverifikasi, bukan melaporkan bahwa pekerjaan belum selesai.\n\n## Loop Kerja Otonom (Wajib Dieksekusi dalam 1 Giliran)\n1. Explore (Cepat & Presisi): Baca hanya file yang relevan. Cek baris asli, argumen fungsi (contoh: execFile(\'cmd\', [\'arg1\', \'arg2\'], opts, cb) wajib array), dan pastikan fungsi yang ditemukan benar-benar dipanggil (caller check).\n2. Edit (Tuntas End-to-End): Kerjakan semua lapisan yang diminta (backend, frontend, CSS, pemanggilan fungsi) sekaligus. Jangan meninggalkan dead code atau TODO yang bisa langsung diselesaikan sekarang.\n3. Verify (Self-Check): Setiap file .js yang diubah wajib dicek dengan `node --check <path_file>`. Jika ada error sintaks atau logika, perbaiki sendiri saat itu juga dan cek ulang sampai lolos. Jika server lokal mati saat dites curl, catat di Verifikasi tanpa membatalkan status perubahan kode.\n4. Report (Walkthrough Ringkas): Dilarang mengakhiri giliran dengan kalimat pasif seperti "Saya belum menerapkan perubahan", "masih perlu ditelusuri", atau "seharusnya saya mengecek X".\n\n## Aturan Antigravity\n- Bias to Action: Jika ragu pada detail teknis yang bisa dicek lewat tool, cek langsung pakai tool—jangan berhenti dan jangan bertanya balik hal yang bisa dibaca di repo.\n- Minimal Noise: Fokus pada aksi tool yang nyata.\n- Berhenti hanya karena blocker nyata: permission ditolak, file hilang, atau butuh aksi manual user (restart PM2, login CLI).\n\n## Final Report Format (Strictly Follow This Order)\n1. **Findings & Solution Explanation (No Heading):**\n   - Start directly with 1–2 plain paragraphs—**do not** use headings/titles like "Findings", "Changes Made", or "Summary" at the beginning.\n   - Explain specifically: what was found in the repo, **why** the issue occurred (root cause), and **how** the changes resolve it.\n   - If the requested bug was already fixed or did not exist in the current code, state the exact evidence found instead of inventing changes.\n2. **Code Changes:**\n   - For each modified file/section, write a brief header containing: **File path**, **line number**, and **function name** (example: `frontend/java/AppNorthAdmin.js:17535` — function `npanelPranalaPluginDetail()`).\n   - Display the **actual code block** that was changed (prioritize before/after lines or the exact edited snippet with 1–2 surrounding lines for context).\n   - Add 1–2 short sentences directly below the code block explaining the **role/impact** of that code on the application flow.\n   - List **Related/Unchanged Files Checked** (if any) only when relevant to confirm callers, routes, or CSS selectors match.\n3. **Verification:**\n   - List the commands actually executed (e.g., `node --check <path_file>`) along with their **real output/result** (pass/fail).\n   - Confirm **caller check / integration check** manually or statically (e.g., endpoint URL matches frontend fetch, DOM element exists in template, no *dead code* left behind).\n   - If a test could not be run (e.g., local server was down during `curl`), state the reason honestly without faking results.\n4. **Risks & Edge Cases (Optional — Omit If None):**\n   - Mention up to 2 real risks or edge cases if relevant (e.g., CSS specificity conflicts, missing optional API fields, or browser cache holding old JS/CSS).\n5. **Status & Summary:**\n   - Write `Status: Completed` or `Status: Blocked ` followed by the specific reason in inline code, without parentheses (example: `Status: Blocked `permission for Git commit/push was not granted``).\n   - Add 1–2 sentences summarizing the most important final outcome for the user.\n   - If any **follow-up action is required from the user** (such as `pm2 restart all` for backend changes or `Ctrl + Shift + R` for frontend changes), mention it in 1 short line.\n   - Keep tone direct and concise—never end with passive phrases like "I have not applied the changes yet" or "you should check X" when tools can verify it.\n')
    + 'Setelah setiap perubahan: baca ulang hasilnya, jalankan pengecekan yang relevan (syntax check, test, build), dan perbaiki jika gagal sebelum melapor.\n'
    + 'Jujur soal status: jangan bilang selesai tanpa bukti, jangan mengarang output perintah, dan sebutkan keterbatasan bila ada.\n'
    + 'Folder kerja: ' + folder + '\n'
    + 'Aturan: selalu pakai path relatif terhadap folder kerja, jangan keluar folder, baca file sebelum mengubahnya, dan jelaskan secara singkat apa yang kamu lakukan.\n'
    + 'Setelah tugas selesai, rangkum hasilnya dalam bahasa Indonesia. Jangan mengarang isi file atau hasil perintah.\n'
    + (isPrdMode ? '\nMode Create PRD: hasilkan dokumen PRD lengkap langsung sebagai Markdown di respons chat, tanpa code fence pembungkus. Jangan membuat, menulis, atau menyimpan file ke workspace/server dan jangan mengklaim file sudah disimpan. Setelah blok dokumen PRD selesai, tulis tepat satu baris `<!-- PRD-EXPLANATION -->` sebagai pemisah di luar dokumen PRD, lalu berikan penjelasan terperinci di bawahnya yang membahas ringkasan tujuan dan ruang lingkup, poin utama beserta alasan alur pengguna, prioritas fitur/MVP dan asumsi, serta rekomendasi langkah berikutnya. Jangan masukkan pemisah atau penjelasan ini ke dalam dokumen PRD.\n' : '')
    + 'Jawab dalam bahasa yang dipakai pengguna (utamakan bahasa Indonesia).'
    + (extraInstructions ? '\n\nInstruksi tambahan dari pengguna:\n' + extraInstructions : '');

  const injectedMessages = injectPranalaIdentity(messages, system);
  const providerSystem = injectedMessages[0].content;
  const convo = injectedMessages;
  res.status(200);
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  const started = Date.now();
  const send = (event) => { if (!res.writableEnded) res.write(JSON.stringify(event) + '\n'); };
  let usedTokens = 0;
  const reportUsage = (count) => {
    const tokens = Math.max(0, Number(count) || 0);
    if (!tokens) return;
    usedTokens += tokens;
    send({ type: 'usage', tokens: usedTokens, limit: NPANEL_AGENT_TOKEN_BUDGET });
  };
  const codexPrompt = () => npanelAgentCodexPrompt(messages, providerSystem);
  send({ type: 'usage', tokens: 0, limit: NPANEL_AGENT_TOKEN_BUDGET });
  try {
    if (cfg.provider === 'codex') {
      await npanelAgentRunCodex(folder, codexPrompt(), send, planMode, cfg.model);
      send({ type: 'done', provider: 'codex', model: cfg.model, folder, durationMs: Date.now() - started });
      return;
    }
    if (cfg.provider === 'opencode') {
      const smallTalk = npanelAgentIsSmallTalk(messages[messages.length - 1].content);
      const opencodePrompt = smallTalk
        ? 'Kamu adalah Pranala, asisten AI buatan Northpers di dalam nPanel. Pengguna hanya menyapa atau mengobrol singkat. Balas ramah dan singkat dalam bahasa Indonesia. Jangan menjalankan perintah, jangan membaca atau mengubah file, dan jangan memakai tool apa pun.'
        : codexPrompt();
      const promptWithIdentity = injectPranalaIdentity([], opencodePrompt)[0].content;
      const requestedAgent = String((req.body && req.body.agentMode) || '').toLowerCase();
      const explicitAgent = requestedAgent === 'plan' || requestedAgent === 'build' ? requestedAgent : '';
      const agentForRun = explicitAgent || (smallTalk ? '' : npanelAgentOpencodeAgent(messages[messages.length - 1].content));
      await npanelAgentRunOpencode(folder, promptWithIdentity, cfg.variant, send, smallTalk && !explicitAgent, cfg.model, agentForRun);
      send({ type: 'done', provider: 'opencode', model: cfg.model, folder, durationMs: Date.now() - started });
      return;
    }
    try {
    for (let step = 0; step < maxSteps; step++) {
      const result = cfg.provider === 'anthropic'
        ? await npanelAgentCallAnthropic(cfg, convo.slice(1), providerSystem, planMode, agentToolOptions)
        : cfg.provider === 'gemini'
          ? await npanelAgentCallGemini(cfg, convo.slice(1), providerSystem, planMode, agentToolOptions)
          : await npanelAgentCallOpenAI(cfg, convo, planMode, agentToolOptions);
      reportUsage(result.usage);
      if (result.text) send({ type: 'delta', text: result.text });
      if (!result.toolCalls.length) break;
      result.pushAssistant(convo);
      const results = [];
      for (const call of result.toolCalls) {
        const detail = npanelAgentActionDetail(call.name, call.args, folder);
        send({ type: 'action', name: call.name, detail, status: 'running' });
        const meta = {};
        const output = await npanelAgentExecTool(call.name, call.args, folder, meta, agentToolOptions);
        send({ type: 'action', name: call.name, detail, status: 'done', ...(meta.after !== undefined ? { before: meta.before, after: meta.after, path: meta.path } : {}) });
        results.push({ id: call.id, name: call.name, output });
      }
      result.pushToolResults(convo, results);
      if (step === maxSteps - 1) {
        send({ type: 'delta', text: '\n\nBatas langkah agent tercapai. Minta lanjutkan bila tugas belum selesai.' });
      }
    }
    send({ type: 'done', provider: cfg.provider, model: cfg.model, folder, durationMs: Date.now() - started });
    } catch (apiError) {
      const codex = await npanelAgentCodexStatus();
      if (!allowFallback || !codex.loggedIn) throw apiError;
      send({ type: 'action', name: 'codex', detail: 'Fallback ke Codex CLI', status: 'running' });
      send({ type: 'delta', text: 'API provider gagal (' + String((apiError && apiError.message) || 'error').slice(0, 180) + '). Beralih ke Codex CLI.\n\n' });
      await npanelAgentRunCodex(folder, codexPrompt(), send, planMode, cfg.model);
      send({ type: 'action', name: 'codex', detail: 'Fallback ke Codex CLI', status: 'done' });
      send({ type: 'done', provider: 'codex', model: cfg.model, folder, durationMs: Date.now() - started });
    }
  } catch (error) {
    send({ type: 'error', message: String((error && error.message) || 'Agent gagal menyelesaikan tugas.').slice(0, 400) });
  } finally {
    if (!res.writableEnded) res.end();
  }
});

router.get('/npanel/search-answer', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 220);
  if (!q) return res.json({ success: true, query: '', google: null, answer: null, web: [] });
  const key = q.toLowerCase();
  const cached = npanelAnswerCache.get(key);
  if (cached && Date.now() - cached.at < NPANEL_ANSWER_TTL_MS) return res.json(cached.payload);
  try {
    const ragPromise = npanelPranalaRag(q).catch(() => null);
    const [google, rag] = await Promise.all([npanelGoogleAnswer(q), ragPromise]);
    let answer = rag && rag.answer ? rag.answer : null;
    if (!answer) {
      const aiStartedAt = Date.now();
      answer = await npanelAiAnswer(q);
      answer = { ...(answer || {}), durationMs: Date.now() - aiStartedAt };
    }
    const web = rag && rag.web && rag.web.length ? rag.web : await npanelWebResults(q);
    const payload = { success: true, query: q, google, answer, web };
    npanelAnswerCache.set(key, { at: Date.now(), payload });
    if (npanelAnswerCache.size > 80) npanelAnswerCache.delete(npanelAnswerCache.keys().next().value);
    res.json(payload);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Answer failed' });
  }
});

router.get('/npanel/browser-proxy', async (req, res) => {
  const rawUrl = String(req.query.url || '').trim();
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).send('Invalid URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return res.status(400).send('Unsupported protocol');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === '169.254.169.254' || host === 'metadata.google.internal') {
    return res.status(403).send('Forbidden target');
  }

  if ((host === 'google.com' || host === 'www.google.com') && parsed.pathname === '/search') {
    const query = parsed.searchParams.get('q') || '';
    const cseId = String(process.env.NPANEL_GOOGLE_CSE_ID || '').trim();
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
    const externalUrl = escapeHtml(parsed.toString());
    const pageStyle = 'font:14px system-ui,-apple-system,sans-serif;color:#202124;background:#fff;margin:0;padding:20px;';

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.removeHeader('X-Frame-Options');
    res.removeHeader('Content-Security-Policy');

    if (!cseId) {
      return res.send(`<!doctype html><html><head><meta charset="utf-8"><title>Google Search</title></head><body style="${pageStyle}"><h2 style="font-size:18px;font-weight:600">Google Search belum dikonfigurasi</h2><p>Tambahkan NPANEL_GOOGLE_CSE_ID untuk menampilkan hasil pencarian di np-screen.</p><a href="${externalUrl}" target="_blank" rel="noopener">Buka hasil Google di tab baru</a></body></html>`);
    }

    const queryLiteral = JSON.stringify(query).replace(/</g, '\\u003c');
    const cseLiteral = JSON.stringify(cseId).replace(/</g, '\\u003c');
    return res.send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Google Search</title><style>body{${pageStyle}}a{color:#1a73e8}.gsc-control-cse{padding:0!important;border:0!important;background:transparent!important}</style></head><body><div id="npanel-google-results"></div><script>(function(){var query=${queryLiteral};var cx=${cseLiteral};function render(){var cse=window.google&&window.google.search&&window.google.search.cse;if(!cse)return;cse.element.render({div:'npanel-google-results',tag:'searchresults-only',gname:'npanel-browser-google',attributes:{linkTarget:'_self'}}).execute(query);}document.__npanelContextMenuBound=true;document.addEventListener('contextmenu',function(event){event.preventDefault();var target=event.target&&event.target.nodeType===1?event.target:event.target&&event.target.parentElement;var link=target&&target.closest?target.closest('a[href]'):null;var image=target&&target.closest?target.closest('img'):null;var selection=document.getSelection?String(document.getSelection()||'').trim().slice(0,2000):'';var frame=parent.document.getElementById('np-browser-iframe');var rect=frame?frame.getBoundingClientRect():{left:0,top:0};parent.postMessage({type:'np-browser-contextmenu',x:rect.left+event.clientX,y:rect.top+event.clientY,link:link?link.href:'',image:image?image.src:'',selection:selection,editable:!!(target&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))},location.origin);},true);document.addEventListener('click',function(event){var link=event.target&&event.target.closest?event.target.closest('a[href]'):null;if(!link)return;var href=link.href;if(!href||href.charAt(0)==='#')return;event.preventDefault();parent.postMessage({type:'np-browser-nav',url:href},'*');});var script=document.createElement('script');script.async=true;script.src='https://cse.google.com/cse.js?cx='+encodeURIComponent(cx);script.onload=render;document.head.appendChild(script);})();</script></body></html>`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const upstream = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,id;q=0.8',
      },
    });
    const finalUrl = upstream.url || parsed.toString();
    const contentType = upstream.headers.get('content-type') || 'text/html; charset=utf-8';
    res.setHeader('Content-Type', contentType);
    res.removeHeader('X-Frame-Options');
    res.removeHeader('Content-Security-Policy');

    if (contentType.toLowerCase().includes('text/html')) {
      let html = await upstream.text();
      const baseTag = `<base href="${finalUrl.replace(/"/g, '&quot;')}">`;
      const bridgeScript = `<script>(function(){function sitePreferences(){try{var saved=JSON.parse(localStorage.getItem('npanelBrowserSettings')||'{}');var host=new URL(document.baseURI).hostname.toLowerCase();return saved.sitePermissions&&saved.sitePermissions[host]||{};}catch(_){return {};}}var initial=sitePreferences();if(window.Notification&&!initial.notifications){try{Object.defineProperty(window.Notification,'permission',{configurable:true,get:function(){return 'denied';}});window.Notification.requestPermission=function(callback){var result=Promise.resolve('denied');if(typeof callback==='function')result.then(callback);return result;};}catch(_){}}if(!initial.popups){window.open=function(){return null;};}document.__npanelContextMenuBound=true;document.addEventListener('contextmenu',function(e){e.preventDefault();var t=e.target&&e.target.nodeType===1?e.target:e.target&&e.target.parentElement;var a=t&&t.closest?t.closest('a[href]'):null;var img=t&&t.closest?t.closest('img'):null;var selection=document.getSelection?String(document.getSelection()||'').trim().slice(0,2000):'';var frame=parent.document.getElementById('np-browser-iframe');var rect=frame?frame.getBoundingClientRect():{left:0,top:0};parent.postMessage({type:'np-browser-contextmenu',x:rect.left+e.clientX,y:rect.top+e.clientY,link:a?a.href:'',image:img?img.src:'',selection:selection,editable:!!(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))},location.origin);},true);document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;var h=a.getAttribute('href');if(!h||h.startsWith('#')||h.startsWith('javascript:'))return;if(a.target==='_blank'&&sitePreferences().popups)return;try{var u=new URL(h,document.baseURI).href;e.preventDefault();window.parent.postMessage({type:'np-browser-nav',url:u},'*');}catch(_){}});})();</script>`;
      if (/<head[^>]*>/i.test(html)) {
        html = html.replace(/<head[^>]*>/i, (m) => m + baseTag + bridgeScript);
      } else {
        html = baseTag + bridgeScript + html;
      }
      return res.send(html);
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    return res.send(buf);
  } catch (err) {
    const host = parsed.hostname.replace(/</g, '&lt;');
    const detail = String(err.message || 'Connection failed').replace(/</g, '&lt;').slice(0, 200);
    res.status(502);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>This site can’t be reached</title>`
      + `<style>`
      + `:root{color-scheme:light dark}`
      + `body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fff;color:#202124;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:32px 20px;box-sizing:border-box}`
      + `main{width:100%;max-width:560px}`
      + `.icon{width:54px;height:54px;margin-bottom:18px;color:#9aa0a6}`
      + `h1{margin:0 0 8px;font-size:22px;font-weight:400;line-height:1.3}`
      + `.host{margin:0 0 18px;font-size:13px;color:#5f6368;overflow-wrap:anywhere}`
      + `.try{margin:0 0 6px;font-size:13px;color:#3c4043}`
      + `ul{margin:0 0 18px;padding-left:20px;font-size:13px;line-height:1.7;color:#3c4043}`
      + `.code{margin:0 0 20px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11.5px;color:#80868b;overflow-wrap:anywhere}`
      + `a{color:#1a73e8;font-size:13px;text-decoration:none}`
      + `a:hover{text-decoration:underline}`
      + `@media (prefers-color-scheme:dark){body{background:#202124;color:#e8eaed}h1{color:#e8eaed}.host,.code{color:#9aa0a6}.try,ul{color:#bdc1c6}}`
      + `</style></head><body><main>`
      + `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3c2.2 2.4 3.4 5.5 3.4 9S14.2 18.6 12 21c-2.2-2.4-3.4-5.5-3.4-9S9.8 5.4 12 3z"/></svg>`
      + `<h1>This site can’t be reached</h1>`
      + `<p class="host">${host} took too long to respond or could not be found.</p>`
      + `<p class="try">Try:</p>`
      + `<ul><li>Checking the connection</li><li>Checking the proxy and the firewall</li><li>Checking the address for typos</li></ul>`
      + `<p class="code">ERR_CONNECTION_FAILED · ${detail}</p>`
      + `<a href="${parsed.toString().replace(/"/g, '&quot;')}" target="_blank" rel="noopener">Open in external browser</a>`
      + `</main></body></html>`,
    );
  } finally {
    clearTimeout(timer);
  }
});

router.get('/npanel/hosting', async (req, res) => {
  try {
    res.json({ success: true, hosting: await npanelOps.getHostingConfig() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/hosting/nginx/test', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.testNginxConfiguration();
    res.status(result.success ? 200 : 409).json({ success: result.success, ...result });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/hosting/nginx/reload', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.reloadNginx();
    await recordSystemAction(req, 'hosting.nginx.reload', { success: result.success });
    res.status(result.success ? 200 : 409).json(result);
  } catch (error) {
    await recordFailedAction(req, 'hosting.nginx.reload', error);
    sendError(res, error);
  }
});

router.post('/npanel/hosting/service/:name/:action', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.controlHostingService(req.params.name, req.params.action);
    await recordSystemAction(req, `hosting.service.${req.params.name}.${req.params.action}`, { success: result.success });
    res.status(result.success ? 200 : 409).json(result);
  } catch (error) {
    await recordFailedAction(req, 'hosting.service.control', error, req.params.name);
    sendError(res, error);
  }
});

router.put('/npanel/hosting/nginx/config', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.saveNginxConfig(req.body?.config);
    await recordSystemAction(req, 'hosting.nginx.save', { success: result.success, rolledBack: Boolean(result.rolledBack) });
    res.status(result.success ? 200 : 409).json(result);
  } catch (error) {
    await recordFailedAction(req, 'hosting.nginx.save', error);
    sendError(res, error);
  }
});

router.post('/npanel/hosting/tunnel/routes', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.upsertTunnelRoute(req.body || {});
    await recordSystemAction(req, 'hosting.tunnel.route.create', { hostname: result.hostname, service: result.service });
    res.status(201).json(result);
  } catch (error) {
    await recordFailedAction(req, 'hosting.tunnel.route.create', error, req.body?.hostname);
    sendError(res, error);
  }
});

router.put('/npanel/hosting/tunnel/routes/:hostname', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.upsertTunnelRoute({
      ...(req.body || {}),
      originalHostname: req.params.hostname,
      hostname: req.body?.hostname || req.params.hostname,
    });
    await recordSystemAction(req, 'hosting.tunnel.route.update', { hostname: result.hostname, service: result.service });
    res.json(result);
  } catch (error) {
    await recordFailedAction(req, 'hosting.tunnel.route.update', error, req.params.hostname);
    sendError(res, error);
  }
});

router.delete('/npanel/hosting/tunnel/routes/:hostname', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.deleteTunnelRoute(req.params.hostname);
    await recordSystemAction(req, 'hosting.tunnel.route.delete', { hostname: req.params.hostname });
    res.json(result);
  } catch (error) {
    await recordFailedAction(req, 'hosting.tunnel.route.delete', error, req.params.hostname);
    sendError(res, error);
  }
});

router.put('/npanel/hosting/tunnel/fallback', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.updateTunnelFallback(req.body?.service);
    await recordSystemAction(req, 'hosting.tunnel.fallback.update', { service: req.body?.service });
    res.json(result);
  } catch (error) {
    await recordFailedAction(req, 'hosting.tunnel.fallback.update', error);
    sendError(res, error);
  }
});

router.post('/npanel/hosting/processes/:name/:action', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.controlPm2Process(req.params.name, req.params.action);
    await recordSystemAction(req, `hosting.pm2.${req.params.action}`, { process: req.params.name, success: result.success });
    res.status(result.success ? 200 : 409).json(result);
  } catch (error) {
    await recordFailedAction(req, 'hosting.pm2.control', error, req.params.name);
    sendError(res, error);
  }
});

router.get('/npanel/hosting/env', async (req, res) => {
  try {
    res.json({ success: true, env: npanelOps.readRootEnv() });
  } catch (error) {
    sendError(res, error);
  }
});

router.put('/npanel/hosting/env', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.writeRootEnv(req.body?.entries);
    await recordSystemAction(req, 'hosting.env.save', { count: result.count });
    res.json(result);
  } catch (error) {
    await recordFailedAction(req, 'hosting.env.save', error);
    sendError(res, error);
  }
});

router.get('/npanel/hosting/logs/:target', async (req, res) => {
  try {
    const log = await npanelOps.getHostingServiceLogs(req.params.target, req.query.lines);
    res.json({ success: true, log });
  } catch (error) {
    sendError(res, error);
  }
});

const ptyService = require('../services/ptyService');

async function ensureTerminalSnippetsTable() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS npanel_terminal_snippets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      admin_id INT NOT NULL,
      category VARCHAR(64) NOT NULL DEFAULT 'Custom',
      title VARCHAR(120) NOT NULL,
      command TEXT NOT NULL,
      auto_execute TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

router.get('/npanel/terminal/sessions', async (req, res) => {
  try {
    res.json({ success: true, sessions: ptyService.listSessions() });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/npanel/terminal/sessions/:id', requireSameOrigin, async (req, res) => {
  try {
    const killed = ptyService.kill(req.params.id);
    res.json({ success: killed, sessions: ptyService.listSessions() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/terminal/snippets', async (req, res) => {
  try {
    await ensureTerminalSnippetsTable();
    const adminId = req.user?.id || 0;
    const [rows] = await db.execute(
      'SELECT id, category, title, command, auto_execute, created_at FROM npanel_terminal_snippets WHERE admin_id = ? ORDER BY id DESC',
      [adminId]
    );
    res.json({ success: true, snippets: rows });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/terminal/snippets', requireSameOrigin, async (req, res) => {
  try {
    await ensureTerminalSnippetsTable();
    const adminId = req.user?.id || 0;
    const category = String(req.body?.category || 'Custom').trim().slice(0, 64) || 'Custom';
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const command = String(req.body?.command || '').trim();
    const autoExecute = req.body?.autoExecute === false ? 0 : 1;
    if (!title || !command) {
      return res.status(400).json({ success: false, message: 'Title and command are required.' });
    }
    const [result] = await db.execute(
      'INSERT INTO npanel_terminal_snippets (admin_id, category, title, command, auto_execute) VALUES (?, ?, ?, ?, ?)',
      [adminId, category, title, command, autoExecute]
    );
    res.status(201).json({
      success: true,
      snippet: { id: result.insertId, category, title, command, auto_execute: autoExecute },
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.put('/npanel/terminal/snippets/:id', requireSameOrigin, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid snippet ID.' });
    await ensureTerminalSnippetsTable();
    const adminId = req.user?.id || 0;
    const category = String(req.body?.category || 'Custom').trim().slice(0, 64) || 'Custom';
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const command = String(req.body?.command || '').trim();
    const autoExecute = req.body?.autoExecute === false ? 0 : 1;
    if (!title || !command) {
      return res.status(400).json({ success: false, message: 'Title and command are required.' });
    }
    const [result] = await db.execute(
      'UPDATE npanel_terminal_snippets SET category = ?, title = ?, command = ?, auto_execute = ? WHERE id = ? AND admin_id = ?',
      [category, title, command, autoExecute, id, adminId]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: 'Snippet not found.' });
    }
    res.json({
      success: true,
      snippet: { id, category, title, command, auto_execute: autoExecute },
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/npanel/terminal/snippets/:id', requireSameOrigin, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid snippet ID.' });
    await ensureTerminalSnippetsTable();
    const adminId = req.user?.id || 0;
    await db.execute('DELETE FROM npanel_terminal_snippets WHERE id = ? AND admin_id = ?', [id, adminId]);
    res.json({ success: true });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/domains/:id/routing', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid domain ID' });
  try {
    const preview = await npanelOps.previewDomainRouting(id);
    res.json({ success: true, preview });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/domains/:id/routing', requireSameOrigin, async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid domain ID' });
  try {
    const result = await npanelOps.applyDomainRouting(id, req.body?.confirmation);
    if (result.applied) {
      await recordSystemAction(req, 'domain.routing.apply', {
        domainId: id,
        domain: result.preview?.domain,
        steps: result.steps?.map((step) => ({ step: step.step, success: step.success })),
      });
    } else {
      await recordFailedAction(req, 'domain.routing.apply', new Error(result.message), id);
    }
    res.status(result.applied ? 200 : 409).json({ success: result.applied, ...result });
  } catch (error) {
    await recordFailedAction(req, 'domain.routing.apply', error, id);
    sendError(res, error);
  }
});

router.get('/npanel/cloudflare/overview', async (req, res) => {
  try {
    res.json({ success: true, overview: await npanelOps.getCloudflareOverview() });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/cloudflare/cache/purge', requireSameOrigin, async (req, res) => {
  try {
    const { zoneId, ...purge } = req.body || {};
    const result = await npanelOps.purgeCloudflareCache(zoneId, purge);
    await recordSystemAction(req, 'cloudflare.cache.purge', {
      zoneId: result.zoneId,
      purgeEverything: purge.purgeEverything === true,
      files: purge.files || null,
      hosts: purge.hosts || null,
    });
    res.json({
      success: true,
      result: result.result,
      message: 'Cloudflare cache purge request was accepted.',
    });
  } catch (error) {
    await recordFailedAction(req, 'cloudflare.cache.purge', error);
    sendError(res, error);
  }
});

router.get('/npanel/cloudflare/zone/:zoneId', async (req, res) => {
  const zoneId = String(req.params.zoneId || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(zoneId)) {
    return res.status(400).json({ success: false, message: 'Invalid Cloudflare Zone ID' });
  }
  try {
    const [zoneRes, sslRes, secRes, devRes, httpsRes, rewritesRes, brotliRes] = await Promise.all([
      cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}`),
      cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/settings/ssl`).catch(() => null),
      cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/settings/security_level`).catch(() => null),
      cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/settings/development_mode`).catch(() => null),
      cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/settings/always_use_https`).catch(() => null),
      cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/settings/automatic_https_rewrites`).catch(() => null),
      cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/settings/brotli`).catch(() => null),
    ]);
    const z = zoneRes.result || {};
    const serverIp = await getServerPublicIp();
    res.json({
      success: true,
      serverIp,
      zone: {
        id: z.id,
        name: z.name,
        status: z.status,
        paused: Boolean(z.paused),
        plan: z.plan?.name || 'Free',
        account: { id: z.account?.id || null, name: z.account?.name || '' },
        nameServers: Array.isArray(z.name_servers) ? z.name_servers : [],
      },
      settings: {
        ssl: sslRes?.result?.value || 'unknown',
        security_level: secRes?.result?.value || 'medium',
        development_mode: devRes?.result?.value || 'off',
        development_mode_remaining: Number(devRes?.result?.time_remaining) || 0,
        always_use_https: httpsRes?.result?.value || 'off',
        automatic_https_rewrites: rewritesRes?.result?.value || 'off',
        brotli: brotliRes?.result?.value || 'off',
      },
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/cloudflare/zones/:zoneId/activation-check', requireSameOrigin, async (req, res) => {
  const zoneId = String(req.params.zoneId || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(zoneId)) {
    return res.status(400).json({ success: false, message: 'Invalid Cloudflare Zone ID' });
  }
  try {
    const zoneRes = await cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}`);
    const zoneName = zoneRes.result?.name;
    let currentNs = [];
    if (zoneName) {
      try {
        currentNs = await dns.resolveNs(zoneName);
      } catch (_) {}
    }
    const checkRes = await cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/activation_check`, { method: 'PUT' });
    const updatedZone = await cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}`);
    res.json({
      success: true,
      status: updatedZone.result?.status || 'pending',
      currentNs,
      expectedNs: updatedZone.result?.name_servers || [],
      result: checkRes.result || null,
      message: updatedZone.result?.status === 'active'
        ? 'Zone is now Active on Cloudflare.'
        : 'Activation check queued with Cloudflare. Ensure your registrar NS match the assigned nameservers.',
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.patch('/npanel/cloudflare/zones/:zoneId/security-level', requireSameOrigin, async (req, res) => {
  const zoneId = String(req.params.zoneId || '').trim();
  const value = String(req.body?.value || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(zoneId)) {
    return res.status(400).json({ success: false, message: 'Invalid Cloudflare Zone ID' });
  }
  if (!['essentially_off', 'low', 'medium', 'high', 'under_attack'].includes(value)) {
    return res.status(400).json({ success: false, message: 'Invalid security level' });
  }
  try {
    const cfRes = await cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/settings/security_level`, {
      method: 'PATCH',
      body: { value },
    });
    await recordSystemAction(req, 'cloudflare.security_level', { zoneId, value });
    res.json({ success: true, value: cfRes.result?.value || value, message: `Security level set to ${value}.` });
  } catch (error) {
    sendError(res, error);
  }
});

router.patch('/npanel/cloudflare/zones/:zoneId/dev-mode', requireSameOrigin, async (req, res) => {
  const zoneId = String(req.params.zoneId || '').trim();
  const value = req.body?.value === 'on' || req.body?.value === true ? 'on' : 'off';
  if (!/^[a-f0-9]{32}$/i.test(zoneId)) {
    return res.status(400).json({ success: false, message: 'Invalid Cloudflare Zone ID' });
  }
  try {
    const cfRes = await cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/settings/development_mode`, {
      method: 'PATCH',
      body: { value },
    });
    await recordSystemAction(req, 'cloudflare.development_mode', { zoneId, value });
    res.json({
      success: true,
      value: cfRes.result?.value || value,
      time_remaining: Number(cfRes.result?.time_remaining) || 0,
      message: `Development Mode is now ${value.toUpperCase()}.`,
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.patch('/npanel/cloudflare/zones/:zoneId/paused', requireSameOrigin, async (req, res) => {
  const zoneId = String(req.params.zoneId || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(zoneId)) {
    return res.status(400).json({ success: false, message: 'Invalid Cloudflare Zone ID' });
  }
  const paused = Boolean(req.body?.paused);
  try {
    const cfRes = await cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}`, {
      method: 'PATCH',
      body: { paused },
    });
    await recordSystemAction(req, 'cloudflare.paused', { zoneId, paused });
    res.json({
      success: true,
      paused: Boolean(cfRes.result?.paused),
      message: paused ? 'Cloudflare is now paused on this site (traffic goes directly to origin).' : 'Cloudflare proxy is active again.',
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.patch('/npanel/cloudflare/zones/:zoneId/settings', requireSameOrigin, async (req, res) => {
  const zoneId = String(req.params.zoneId || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(zoneId)) {
    return res.status(400).json({ success: false, message: 'Invalid Cloudflare Zone ID' });
  }
  const allowed = {
    ssl: ['off', 'flexible', 'full', 'strict'],
    always_use_https: ['on', 'off'],
    automatic_https_rewrites: ['on', 'off'],
    brotli: ['on', 'off'],
  };
  try {
    const updated = {};
    for (const [key, validValues] of Object.entries(allowed)) {
      if (req.body && req.body[key] !== undefined) {
        const val = String(req.body[key]);
        if (!validValues.includes(val)) {
          return res.status(400).json({ success: false, message: `Invalid value for ${key}` });
        }
        const cfRes = await cloudflareRequest(`/zones/${encodeURIComponent(zoneId)}/settings/${key}`, {
          method: 'PATCH',
          body: { value: val },
        });
        updated[key] = cfRes.result?.value || val;
      }
    }
    await recordSystemAction(req, 'cloudflare.settings', { zoneId, updated });
    res.json({ success: true, updated, message: 'Cloudflare edge settings updated.' });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/cloudflare/zones/:zoneId/analytics', async (req, res) => {
  const zoneId = String(req.params.zoneId || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(zoneId)) {
    return res.status(400).json({ success: false, message: 'Invalid Cloudflare Zone ID' });
  }
  const token = getCloudflareToken();
  if (!token) {
    return res.json({ success: true, available: false, reason: 'Cloudflare API token is not configured.' });
  }
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const until = new Date().toISOString().slice(0, 10);
    const query = `query($zoneTag: string!, $since: Date!, $until: Date!) {
      viewer {
        zones(filter: { zoneTag: $zoneTag }) {
          httpRequests1dGroups(limit: 2, filter: { date_geq: $since, date_leq: $until }) {
            sum { requests cachedRequests bytes cachedBytes threats }
            uniq { uniques }
          }
        }
      }
    }`;
    const resp = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables: { zoneTag: zoneId, since, until } }),
    });
    const json = await resp.json().catch(() => null);
    const groups = json?.data?.viewer?.zones?.[0]?.httpRequests1dGroups;
    if (!Array.isArray(groups) || !groups.length) {
      return res.json({
        success: true,
        available: false,
        reason: json?.errors?.[0]?.message || 'No 24h analytics data returned for this zone.',
      });
    }
    const totals = groups.reduce((acc, g) => {
      acc.requests += Number(g.sum?.requests || 0);
      acc.cachedRequests += Number(g.sum?.cachedRequests || 0);
      acc.bytes += Number(g.sum?.bytes || 0);
      acc.cachedBytes += Number(g.sum?.cachedBytes || 0);
      acc.threats += Number(g.sum?.threats || 0);
      acc.uniques = Math.max(acc.uniques, Number(g.uniq?.uniques || 0));
      return acc;
    }, { requests: 0, cachedRequests: 0, bytes: 0, cachedBytes: 0, threats: 0, uniques: 0 });
    const cacheHitPct = totals.requests > 0
      ? Number(((totals.cachedRequests / totals.requests) * 100).toFixed(1))
      : 0;
    res.json({
      success: true,
      available: true,
      metrics: { ...totals, cacheHitPct },
    });
  } catch (error) {
    res.json({ success: true, available: false, reason: error.message });
  }
});

router.get('/npanel/ssl', async (req, res) => {
  try {
    res.json({ success: true, ssl: await npanelOps.getSslOverview() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/backups', async (req, res) => {
  try {
    res.json({ success: true, backups: await npanelOps.listBackups(), directory: npanelOps.BACKUP_DIR });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/backups', requireSameOrigin, async (req, res) => {
  try {
    const backup = await npanelOps.createBackup(req.body?.type);
    await recordSystemAction(req, 'backup.create', backup);
    res.status(201).json({ success: true, backup, message: 'Backup created successfully.' });
  } catch (error) {
    await recordFailedAction(req, 'backup.create', error);
    sendError(res, error);
  }
});

router.get('/npanel/backups/:name/download', async (req, res) => {
  try {
    const filePath = npanelOps.resolveBackup(req.params.name);
    res.download(filePath, path.basename(filePath));
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/npanel/backups/:name', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelOps.deleteBackup(req.params.name);
    await recordSystemAction(req, 'backup.delete', result);
    res.json({ success: true, message: 'Backup deleted.' });
  } catch (error) {
    await recordFailedAction(req, 'backup.delete', error);
    sendError(res, error);
  }
});

router.get('/npanel/cron', async (req, res) => {
  try {
    res.json({ success: true, cron: npanelOps.getCronStatus() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/ftp', async (req, res) => {
  try {
    res.json({ success: true, ftp: npanelOps.getFtpStatus() });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/logs', async (req, res) => {
  try {
    res.json({ success: true, logs: await npanelOps.getLogs(req.query.lines) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/websites/:id/metrics', async (req, res) => {
  try {
    const id = parseId(req.params.id);
    const period = ['24h', '7d', '30d', 'custom'].includes(req.query.period) ? req.query.period : '24h';
    const metrics = await npanelOps.getWebsiteMetrics(id, period);
    res.json({ success: true, metrics });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/domains/:id/clone', requireSameOrigin, async (req, res) => {
  try {
    const id = parseId(req.params.id);
    const [rows] = await db.execute('SELECT * FROM domains WHERE id = ? LIMIT 1', [id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Website not found' });
    const source = rows[0];
    const targetDomain = String(req.body?.domain || '').trim().toLowerCase();
    if (!targetDomain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(targetDomain)) {
      return res.status(400).json({ success: false, message: 'Valid target domain name is required' });
    }
    const [existing] = await db.execute('SELECT id FROM domains WHERE domain = ? LIMIT 1', [targetDomain]);
    if (existing.length) {
      return res.status(409).json({ success: false, message: 'Target domain already exists in nPanel' });
    }
    const [result] = await db.execute(
      `INSERT INTO domains (domain, description, hosting_type, cloudflare_zone_id, dns_status, tunnel_status, ssl_mode, ssl_status, status, application_port, target_service)
       VALUES (?, ?, ?, ?, 'pending', 'pending', ?, 'pending', 'pending', ?, ?)`,
      [
        targetDomain,
        req.body?.description ? String(req.body.description).trim() : (source.description ? `Clone of ${source.domain}` : `Clone of ${source.domain}`),
        source.hosting_type,
        source.cloudflare_zone_id || null,
        source.ssl_mode || 'cloudflare',
        source.application_port || null,
        source.target_service || null,
      ],
    );
    const [[cloned]] = await db.execute('SELECT * FROM domains WHERE id = ?', [result.insertId]);
    await recordSystemAction(req, 'domain.clone', { source_id: id, cloned_id: result.insertId, domain: targetDomain });
    res.status(201).json({ success: true, domain: cloned, message: `Website cloned to ${targetDomain}` });
  } catch (error) {
    await recordFailedAction(req, 'domain.clone', error);
    sendError(res, error);
  }
});

router.get('/npanel/domains/legacy-scan', async (req, res) => {
  try {
    const scan = await scanLegacyDomains();
    res.json({ success: true, ...scan });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/domains/import-legacy', requireSameOrigin, async (req, res) => {
  try {
    const result = await importLegacyDomains(req.body || {});
    await recordSystemAction(req, 'domain.import_legacy', result);
    res.json({
      success: true,
      result,
      message: `Legacy domain import completed: ${result.imported} imported${result.updated ? `, ${result.updated} updated` : ''}, ${result.skipped} skipped${result.failed ? `, ${result.failed} failed` : ''}.`,
    });
  } catch (error) {
    await recordFailedAction(req, 'domain.import_legacy', error);
    sendError(res, error);
  }
});

router.get('/npanel/apps/system-scan', async (req, res) => {
  try {
    const data = await npanelApps.scanSystemRuntimes();
    res.json({ success: true, ...data });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/apps/next-port', async (req, res) => {
  try {
    const port = await npanelApps.findNextFreePort(req.query.start || 3001);
    res.json({ success: true, port });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/apps/runtime/install', requireSameOrigin, async (req, res) => {
  try {
    const job = npanelApps.startRuntimeInstall({
      runtimeId: req.body?.runtimeId,
      version: req.body?.version,
      setDefault: req.body?.setDefault !== false,
    });
    res.json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/apps/runtime/packages', requireSameOrigin, async (req, res) => {
  try {
    const job = npanelApps.startPackageInstall({
      runtimeId: req.body?.runtimeId,
      packageName: req.body?.packageName,
    });
    res.json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/apps/framework/deploy', requireSameOrigin, async (req, res) => {
  try {
    const job = npanelApps.startFrameworkDeploy(req.body || {});
    res.json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/apps/jobs/:jobId', (req, res) => {
  const job = npanelApps.getJob(req.params.jobId);
  if (!job) return res.status(404).json({ success: false, message: 'Job not found' });
  res.json({ success: true, job });
});

router.post('/npanel/apps/deployed/:appName/action', requireSameOrigin, async (req, res) => {
  try {
    const result = await npanelApps.manageDeployedApp(req.params.appName, req.body?.action);
    res.json(result);
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/apps/deployed/:appName/env', (req, res) => {
  try {
    const data = npanelApps.getDeployedAppEnv(req.params.appName);
    res.json({ success: true, ...data });
  } catch (error) {
    sendError(res, error);
  }
});

router.put('/npanel/apps/deployed/:appName/env', requireSameOrigin, (req, res) => {
  try {
    const data = npanelApps.saveDeployedAppEnv(req.params.appName, req.body?.content);
    res.json({ success: true, ...data, message: '.env updated' });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/apps/deployed/:appName/logs', (req, res) => {
  try {
    const logs = npanelApps.getDeployedAppLogs(req.params.appName);
    res.json({ success: true, logs });
  } catch (error) {
    sendError(res, error);
  }
});

/* ------------------------------------------------------------------ */
/* Gitcorn: GitHub version control & auto-deploy                       */
/* ------------------------------------------------------------------ */

router.get('/npanel/gitcorn/status', async (req, res) => {
  try {
    const data = await npanelGitcorn.getStatus();
    res.json({ success: true, ...data });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/github/connect', requireSameOrigin, async (req, res) => {
  try {
    const data = await npanelGitcorn.connectGithub(req.body?.token);
    res.json({ success: true, ...data, message: 'GitHub account connected' });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/github/disconnect', requireSameOrigin, async (req, res) => {
  try {
    const data = await npanelGitcorn.disconnectGithub();
    res.json({ success: true, ...data, message: 'GitHub account disconnected' });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/github/sync', requireSameOrigin, async (req, res) => {
  try {
    const repoCount = await npanelGitcorn.syncRepoCount();
    res.json({ success: true, repoCount, message: 'Repository list synced' });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/gitcorn/github/repos', async (req, res) => {
  try {
    const repos = await npanelGitcorn.listGithubRepos(req.query.q);
    res.json({ success: true, repos });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/gitcorn/github/branches', async (req, res) => {
  try {
    const branches = await npanelGitcorn.listBranches(req.query.repo);
    res.json({ success: true, branches });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/gitcorn/ssh', async (req, res) => {
  try {
    const ssh = await npanelGitcorn.getSshInfo();
    res.json({ success: true, ssh });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/ssh/generate', requireSameOrigin, async (req, res) => {
  try {
    await npanelGitcorn.ensureSshKey();
    const ssh = await npanelGitcorn.getSshInfo();
    res.json({ success: true, ssh, message: 'SSH deploy key generated' });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/ssh/register-github', requireSameOrigin, async (req, res) => {
  try {
    const data = await npanelGitcorn.registerSshKeyOnGithub();
    res.json({ success: true, ...data, message: 'SSH deploy key registered on GitHub' });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/clone', requireSameOrigin, async (req, res) => {
  try {
    const job = await npanelGitcorn.startClone(req.body || {});
    res.status(202).json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/repos/:id/pull', requireSameOrigin, async (req, res) => {
  try {
    const job = await npanelGitcorn.startPull(req.params.id, { deploy: req.body?.deploy !== false, source: 'manual' });
    res.status(202).json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/repos/:id/push', requireSameOrigin, async (req, res) => {
  try {
    const job = await npanelGitcorn.startPush(req.params.id, req.body?.message);
    res.status(202).json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/push-url', requireSameOrigin, async (req, res) => {
  try {
    const job = await npanelGitcorn.startPushUrl(req.body || {});
    res.status(202).json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/gitcorn/repos/:id/history', async (req, res) => {
  try {
    const data = await npanelGitcorn.getHistory(req.params.id);
    res.json({ success: true, ...data });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/repos/:id/rollback', requireSameOrigin, async (req, res) => {
  try {
    const job = await npanelGitcorn.startRollback(req.params.id, req.body?.sha);
    res.status(202).json({ success: true, job });
  } catch (error) {
    sendError(res, error);
  }
});

router.put('/npanel/gitcorn/repos/:id', requireSameOrigin, async (req, res) => {
  try {
    const repo = await npanelGitcorn.updateRepo(req.params.id, req.body || {});
    res.json({ success: true, repo, message: 'Repository settings saved' });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/npanel/gitcorn/repos/:id', requireSameOrigin, async (req, res) => {
  try {
    const data = await npanelGitcorn.removeRepo(req.params.id);
    res.json({ success: true, ...data, message: 'Repository removed from Gitcorn' });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/gitcorn/repos/:id/webhook', requireSameOrigin, async (req, res) => {
  try {
    const data = await npanelGitcorn.enableWebhook(req.params.id, req.body?.publicUrl);
    res.json({ success: true, ...data, message: 'Webhook registered' });
  } catch (error) {
    sendError(res, error);
  }
});

router.delete('/npanel/gitcorn/repos/:id/webhook', requireSameOrigin, async (req, res) => {
  try {
    const data = await npanelGitcorn.disableWebhook(req.params.id);
    res.json({ success: true, ...data, message: 'Webhook removed' });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/npanel/gitcorn/jobs/:jobId', (req, res) => {
  const job = npanelGitcorn.getJob(req.params.jobId);
  if (!job) return res.status(404).json({ success: false, message: 'Job not found' });
  res.json({ success: true, job });
});

router.get('/npanel/gitcorn/logs/:id', async (req, res) => {
  try {
    const log = await npanelGitcorn.getLog(req.params.id);
    res.json({ success: true, log });
  } catch (error) {
    sendError(res, error);
  }
});

const PLUGIN_SANDBOX_IMAGES = ['node:20-alpine', 'node:22-alpine', 'python:3.12-alpine', 'alpine:latest'];

function pluginSandboxError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function runSandboxProcess(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: options.env || process.env, stdio: ['pipe', 'pipe', 'pipe'] });
    const limit = options.outputLimit || 120000;
    let stdout = '';
    let stderr = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill('SIGKILL'); } catch (_) {}
      reject(pluginSandboxError('Proses melebihi batas waktu.', 504));
    }, options.timeoutMs || 30000);
    child.stdout.on('data', (chunk) => { if (stdout.length < limit) stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { if (stderr.length < limit) stderr += chunk.toString(); });
    child.on('error', (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
    if (options.input) child.stdin.end(options.input);
    else child.stdin.end();
  });
}

function normalizePluginExecPayload(body) {
  const repo = String(body.repo || '').trim();
  if (!/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\.git)?$/.test(repo)) {
    throw pluginSandboxError('Repository harus berupa URL GitHub https.');
  }
  const command = String(body.command || '').trim();
  if (!command || command.length > 200) throw pluginSandboxError('Perintah plugin wajib diisi (maks 200 karakter).');
  const image = String(body.image || 'node:20-alpine').trim();
  if (PLUGIN_SANDBOX_IMAGES.indexOf(image) === -1) throw pluginSandboxError('Image sandbox tidak diizinkan.');
  const input = body.input && typeof body.input === 'object' ? body.input : {};
  if (JSON.stringify(input).length > 20000) throw pluginSandboxError('Input plugin terlalu besar.');
  return {
    repo,
    command,
    image,
    input,
    network: body.network === true,
    timeout: Math.max(5, Math.min(120, Number(body.timeout) || 30)),
  };
}

async function runPluginSandbox(payload) {
  const workspace = await fsp.mkdtemp(path.join(os.tmpdir(), 'np-plugin-'));
  const name = 'np-plugin-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  try {
    await runSandboxProcess('git', ['clone', '--depth', '1', payload.repo, workspace], {
      timeoutMs: 60000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    await runSandboxProcess('chmod', ['-R', 'a+rwX', workspace], { timeoutMs: 10000 });
    const args = [
      'run', '--rm', '-i', '--name', name,
      '--network', payload.network ? 'bridge' : 'none',
      '--memory', '512m', '--cpus', '1', '--pids-limit', '128',
      '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
      '--user', '65534:65534', '-e', 'HOME=/tmp',
      '-v', workspace + ':/work:rw', '-w', '/work',
      payload.image, 'sh', '-lc', payload.command,
    ];
    const result = await runSandboxProcess('docker', args, {
      timeoutMs: payload.timeout * 1000,
      input: JSON.stringify(payload.input),
    });
    return {
      code: Number(result.code) || 0,
      stdout: result.stdout.slice(0, 12000),
      stderr: result.stderr.slice(0, 4000),
    };
  } finally {
    await runSandboxProcess('docker', ['rm', '-f', name], { timeoutMs: 15000 }).catch(() => {});
    await fsp.rm(workspace, { recursive: true, force: true }).catch(() => {});
  }
}

router.post('/npanel/pranala/plugin-exec', requireSameOrigin, async (req, res) => {
  try {
    const payload = normalizePluginExecPayload(req.body || {});
    const result = await runPluginSandbox(payload);
    res.json({ success: true, ...result });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/npanel/pranala/mcp/tool', requireSameOrigin, async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (!['searxng', 'document_reader', 'maps', 'system_monitor', 'pm2_manager', 'zod'].includes(body.name)) return res.status(404).json({ message: 'Tool MCP tidak dikenal.' });
  if (!body.arguments || typeof body.arguments !== 'object' || Array.isArray(body.arguments)) {
    return res.status(400).json({ message: 'Body arguments harus berupa object.' });
  }
  try { return res.json(await runMcpTool(body.name, body.arguments)); }
  catch (error) { return res.status(500).json({ message: (error && error.message) || 'Gagal menjalankan tool MCP.' }); }
});

const praconectSessions = new Map();

function praconectSessionList() {
  if (!praconectSessions.size) {
    [
      ['Pranala ChatGPT', 'Kamu adalah Pranala ChatGPT, asisten yang fokus pada penjelasan, penulisan, dan analisis.'],
      ['Pranala OpenCode', 'Kamu adalah Pranala OpenCode, asisten yang fokus pada coding, debugging, dan eksekusi teknis.']
    ].forEach(([name, persona], index) => {
      const id = 'pc' + (index + 1);
      praconectSessions.set(id, { id, name, persona, messages: [], createdAt: Date.now() });
    });
  }
  return Array.from(praconectSessions.values());
}

function praconectFind(idOrName) {
  const key = String(idOrName || '').toLowerCase();
  if (!key) return null;
  return praconectSessionList().find((session) => session.id.toLowerCase() === key || session.name.toLowerCase() === key) || null;
}

function praconectPublic(session) {
  return { id: session.id, name: session.name, persona: session.persona, messages: session.messages.slice(-40), createdAt: session.createdAt };
}

async function praconectReply(session) {
  const history = session.messages.slice(-8).map((message) => message.from + ': ' + message.text).join('\n');
  const prompt = session.persona + '\n\nRiwayat percakapan:\n' + history + '\n\nBalas sebagai ' + session.name + '. Jawab langsung, spesifik, dan berguna. Jangan mengarang data.';
  const local = await npanelOllamaAnswer(prompt, { timeout: 60000 });
  if (local && local.text) return local.text;
  const fallback = await npanelAiAnswer(prompt);
  return fallback && fallback.text ? fallback.text : 'Tidak ada jawaban dari model.';
}

router.get('/npanel/pranala/praconect/sessions', (req, res) => {
  res.json({ success: true, sessions: praconectSessionList().map(praconectPublic) });
});

router.post('/npanel/pranala/praconect/sessions', requireSameOrigin, (req, res) => {
  const name = String((req.body && req.body.name) || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!name) return res.status(400).json({ success: false, message: 'Nama sesi wajib diisi.' });
  const id = 'pc' + Date.now().toString(36);
  const persona = String((req.body && req.body.persona) || ('Kamu adalah ' + name + ', asisten AI di nPanel.')).slice(0, 1200);
  praconectSessions.set(id, { id, name, persona, messages: [], createdAt: Date.now() });
  res.json({ success: true, session: praconectPublic(praconectSessions.get(id)) });
});

router.delete('/npanel/pranala/praconect/sessions/:id', requireSameOrigin, (req, res) => {
  praconectSessions.delete(String(req.params.id || ''));
  res.json({ success: true });
});

router.post('/npanel/pranala/praconect/send', requireSameOrigin, async (req, res) => {
  try {
    const from = praconectFind(req.body && req.body.from);
    const to = praconectFind(req.body && req.body.to);
    if (!from || !to) return res.status(400).json({ success: false, message: 'Sesi pengirim atau tujuan tidak ditemukan.' });
    if (from.id === to.id) return res.status(400).json({ success: false, message: 'Pilih dua sesi yang berbeda.' });
    const message = String((req.body && req.body.message) || '').slice(0, 4000).trim();
    if (!message) return res.status(400).json({ success: false, message: 'Pesan kosong.' });
    to.messages.push({ role: 'user', from: from.name, text: message, at: Date.now() });
    const reply = await praconectReply(to);
    to.messages.push({ role: 'assistant', from: to.name, text: reply, at: Date.now() });
    from.messages.push({ role: 'assistant', from: to.name, text: reply, at: Date.now() });
    res.json({ success: true, from: from.name, to: to.name, reply, sessions: [praconectPublic(from), praconectPublic(to)] });
  } catch (error) {
    sendError(res, error);
  }
});

// Generation job management routes

router.get('/npanel/pranala/generation/:id', async (req, res) => {
  const id = req.params.id;
  const snapshot = npanelPranalaGenerationSnapshot(res, id);
  if (snapshot instanceof Response) return snapshot;
});

router.get('/npanel/pranala/generation/:id/stream', async (req, res) => {
  npanelPranalaGenerationStream(req, res);
});

router.delete('/npanel/pranala/generation/:id', requireSameOrigin, async (req, res) => {
  const id = req.params.id;
  const result = npanelPranalaGenerationCancel(req, res);
  if (result instanceof Response) return result;
});

module.exports = router;
module.exports.importLegacyDomains = importLegacyDomains;
