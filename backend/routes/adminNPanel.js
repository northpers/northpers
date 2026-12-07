'use strict';

const express = require('express');
const dns = require('dns').promises;
const path = require('path');
const db = require('../config/db');
const { adminAuth } = require('./admin');
const { inspectCloudflared } = require('../services/northpersNPanelTunnel');
const npanelOps = require('../services/northpersNPanelOps');
const npanelApps = require('../services/northpersNPanelApps');
const npanelGitcorn = require('../services/northpersNPanelGitcorn');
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

function requireSameOrigin(req, res, next) {
  const origin = req.get('origin');
  const requestHost = req.get('host');
  if (!origin || !requestHost) {
    return res.status(403).json({ success: false, message: 'A same-origin request is required' });
  }
  try {
    if (new URL(origin).host.toLowerCase() !== requestHost.toLowerCase()) {
      return res.status(403).json({ success: false, message: 'Cross-origin request rejected' });
    }
  } catch {
    return res.status(403).json({ success: false, message: 'Invalid request origin' });
  }
  return next();
}

function sendError(res, error) {
  const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (status >= 500) console.error('[Northpers NPanel]', error);
  res.status(status).json({
    success: false,
    message: error.message || 'Northpers NPanel request failed',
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
    console.error('[Northpers NPanel] Failed to record operation failure:', logError.message);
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
    console.error('[Northpers NPanel] Failed to record system action:', logError.message);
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
      message: 'DNS record created in Cloudflare and synchronized to NPanel.',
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
      message: 'DNS record updated in Cloudflare and synchronized to NPanel.',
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
    res.json({ success: true, message: 'DNS record deleted from Cloudflare and NPanel.' });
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
      `;; NPanel RFC 1035 BIND Zone Export for ${domain.domain}`,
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
    console.error('[Northpers NPanel] Cloudflare Tunnel inspection failed:', error);
    res.status(500).json({
      success: false,
      code: 'TUNNEL_INSPECTION_FAILED',
      message: 'Cloudflare Tunnel inventory could not be completed.',
    });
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
      console.warn(`[Northpers NPanel] Skipping invalid legacy domain row ${row.id}: ${error.message}`);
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
    console.warn(`[Northpers NPanel] Legacy domain import skipped ${skipped} row(s); existing domain data was preserved.`);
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
      const bridgeScript = `<script>(function(){document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;var h=a.getAttribute('href');if(!h||h.startsWith('#')||h.startsWith('javascript:'))return;try{var u=new URL(h,document.baseURI).href;e.preventDefault();window.parent.postMessage({type:'np-browser-nav',url:u},'*');}catch(_){}});})();</script>`;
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
    res.status(502).setHeader('Content-Type', 'text/html; charset=utf-8').send(
      `<!doctype html><html><body style="font-family:system-ui,-apple-system,sans-serif;background:#fff;color:#111827;padding:48px 24px;text-align:center">`
      + `<h2 style="margin:0 0 8px;color:#DF414F;font-size:18px">Unable to load page in np-screen</h2>`
      + `<p style="margin:0 0 16px;color:#6B7280;font-size:13px">${String(err.message || 'Connection failed').replace(/</g, '&lt;')}</p>`
      + `<a href="${parsed.toString().replace(/"/g, '&quot;')}" target="_blank" rel="noopener" style="display:inline-block;padding:8px 16px;background:#DF414F;color:#fff;text-decoration:none;border-radius:6px;font-size:12px;font-weight:700">Open in External Browser</a>`
      + `</body></html>`,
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
      return res.status(409).json({ success: false, message: 'Target domain already exists in NPanel' });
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

module.exports = router;
module.exports.importLegacyDomains = importLegacyDomains;
