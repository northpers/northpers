'use strict';

const { domainToASCII } = require('url');
const { isIP } = require('net');

const DNS_RECORD_TYPES = new Set(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA', 'PTR']);
const HOSTING_TYPES = new Set([
  'existing_server',
  'cloudflare_tunnel',
  'external_hosting',
  'custom',
]);
const SSL_MODES = new Set(['cloudflare', 'letsencrypt', 'none', 'custom']);
const DOMAIN_STATUSES = new Set(['pending', 'active', 'suspended']);

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function normalizeDomain(value) {
  if (typeof value !== 'string') {
    throw validationError('Domain name is required');
  }

  const domain = domainToASCII(value.trim().replace(/\.$/, '').toLowerCase());
  if (
    !domain ||
    domain.length > 253 ||
    !domain.includes('.') ||
    domain === 'localhost' ||
    isIP(domain) !== 0 ||
    domain.split('.').some((label) =>
      label.length === 0 ||
      label.length > 63 ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
    )
  ) {
    throw validationError('Domain name is invalid');
  }

  return domain;
}

function normalizeZoneId(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^[a-f0-9]{32}$/i.test(value.trim())) {
    throw validationError('Cloudflare Zone ID must be a 32-character hexadecimal ID');
  }
  return value.trim().toLowerCase();
}

function normalizePort(value) {
  if (value === undefined || value === null || value === '') return null;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw validationError('Application port must be an integer between 1 and 65535');
  }
  return port;
}

function normalizeDnsName(value, zoneName) {
  if (typeof value !== 'string') throw validationError('DNS record name is required');
  const rawName = value.trim().replace(/\.$/, '').toLowerCase();
  const name = rawName === '@' ? normalizeDomain(zoneName) : domainToASCII(rawName);
  if (
    !name ||
    name.length > 253 ||
    name.split('.').some((label) =>
      label.length === 0 ||
      label.length > 63 ||
      !(label === '*' || /^[a-z0-9_](?:[a-z0-9_-]*[a-z0-9])?$/.test(label)),
    )
  ) {
    throw validationError('DNS record name is invalid');
  }
  const normalizedZone = normalizeDomain(zoneName);
  if (name !== normalizedZone && !name.endsWith(`.${normalizedZone}`)) {
    throw validationError('DNS record name must be inside the selected Cloudflare zone');
  }
  return name;
}

function normalizeDnsRecordPayload(body, zoneName) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('DNS record must be an object');
  }
  const type = typeof body.type === 'string' ? body.type.trim().toUpperCase() : '';
  if (!DNS_RECORD_TYPES.has(type)) throw validationError('DNS record type is not supported');

  const name = normalizeDnsName(body.name, zoneName);
  const ttl = body.ttl === undefined || body.ttl === '' ? 1 : Number(body.ttl);
  if (!Number.isInteger(ttl) || (ttl !== 1 && (ttl < 60 || ttl > 86400))) {
    throw validationError('TTL must be automatic (1) or between 60 and 86400 seconds');
  }

  let proxied = false;
  if (body.proxied !== undefined) {
    if (typeof body.proxied !== 'boolean' && body.proxied !== 0 && body.proxied !== 1) {
      throw validationError('Proxy status must be true or false');
    }
    proxied = body.proxied === true || body.proxied === 1;
  }
  if (proxied && !['A', 'AAAA', 'CNAME'].includes(type)) {
    throw validationError('Cloudflare proxy is only available for A, AAAA, and CNAME records');
  }

  let content = body.content;
  let priority = null;
  let data = null;
  if (type === 'SRV' || type === 'CAA') {
    data = body.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw validationError(`${type} records require structured data`);
    }
    if (type === 'SRV') {
      const { service, proto, target } = data;
      const numberFields = ['priority', 'weight', 'port'];
      if (
        typeof service !== 'string' ||
        !/^_[a-z0-9-]{1,62}$/i.test(service) ||
        typeof proto !== 'string' ||
        !/^_[a-z0-9-]{1,62}$/i.test(proto)
      ) {
        throw validationError('SRV service and protocol must be DNS service labels (for example _sip and _tcp)');
      }
      for (const field of numberFields) {
        const number = Number(data[field]);
        const maximum = field === 'port' ? 65535 : 65535;
        if (!Number.isInteger(number) || number < 0 || number > maximum) {
          throw validationError(`SRV ${field} must be an integer between 0 and 65535`);
        }
        data[field] = number;
      }
      data = {
        service: service.toLowerCase(),
        proto: proto.toLowerCase(),
        name: normalizeDnsName(data.name || name, zoneName),
        priority: data.priority,
        weight: data.weight,
        port: data.port,
        target: normalizeDomain(target),
      };
      content = `${data.priority} ${data.weight} ${data.port} ${data.target}`;
    } else {
      const flags = Number(data.flags);
      if (!Number.isInteger(flags) || flags < 0 || flags > 255) {
        throw validationError('CAA flags must be an integer between 0 and 255');
      }
      if (!['issue', 'issuewild', 'iodef'].includes(data.tag)) {
        throw validationError('CAA tag must be issue, issuewild, or iodef');
      }
      if (typeof data.value !== 'string' || !data.value.trim() || data.value.length > 255) {
        throw validationError('CAA value must contain 1 to 255 characters');
      }
      data = { flags, tag: data.tag, value: data.value.trim() };
      content = `${flags} ${data.tag} "${data.value}"`;
    }
  } else {
    if (typeof content !== 'string' || !content.trim()) {
      throw validationError('DNS record content is required');
    }
    content = content.trim();
    if (content.length > (type === 'TXT' ? 2048 : 253)) {
      throw validationError('DNS record content is too long');
    }
    if (type === 'A' && isIP(content) !== 4) {
      throw validationError('A record content must be an IPv4 address');
    }
    if (type === 'AAAA' && isIP(content) !== 6) {
      throw validationError('AAAA record content must be an IPv6 address');
    }
    if (['CNAME', 'NS', 'MX', 'PTR'].includes(type)) content = normalizeDomain(content);
    if (type === 'MX') {
      priority = Number(body.priority);
      if (!Number.isInteger(priority) || priority < 0 || priority > 65535) {
        throw validationError('MX priority must be an integer between 0 and 65535');
      }
    }
    if (type === 'TXT' && /[\r\n]/.test(content)) {
      throw validationError('TXT content must not contain line breaks');
    }
  }

  const effectiveProxied = ['A', 'AAAA', 'CNAME'].includes(type) && proxied;
  const result = {
    type,
    name,
    content,
    ttl,
    proxied: effectiveProxied,
    priority,
    data,
  };
  if (body.comment !== undefined && body.comment !== null) {
    if (typeof body.comment !== 'string') {
      throw validationError('DNS record comment must be a string');
    }
    const trimmedComment = body.comment.trim();
    if (trimmedComment.length > 255) {
      throw validationError('DNS record comment must be 255 characters or fewer');
    }
    result.comment = trimmedComment || null;
  }
  return result;
}

function normalizeSubdomainPayload(body, zoneName, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Subdomain must be an object');
  }
  const hostnameInput = partial && body.hostname === undefined ? null : body.hostname;
  if (hostnameInput !== null && typeof hostnameInput !== 'string') {
    throw validationError('Subdomain hostname is required');
  }
  const normalizedZone = normalizeDomain(zoneName);
  const hostname = hostnameInput === null ? null : normalizeDomain(
    hostnameInput.includes('.') ? hostnameInput : `${hostnameInput}.${normalizedZone}`,
  );
  if (hostname && hostname !== normalizedZone && !hostname.endsWith(`.${normalizedZone}`)) {
    throw validationError('Subdomain hostname must be inside the selected Cloudflare zone');
  }
  if (hostname === normalizedZone) throw validationError('Subdomain hostname must be below the domain apex');

  const type = body.type === undefined && partial ? null : String(body.type || '').trim().toUpperCase();
  if (type !== null && !['A', 'AAAA', 'CNAME'].includes(type)) {
    throw validationError('Subdomains support A, AAAA, or CNAME records');
  }
  const record = type === null ? null : normalizeDnsRecordPayload({
    type,
    name: hostname,
    content: body.content,
    ttl: body.ttl,
    proxied: body.proxied,
  }, zoneName);
  const applicationPort = body.application_port === undefined && partial
    ? undefined
    : normalizePort(body.application_port);
  let targetService;
  if (body.target_service !== undefined || !partial) {
    if (body.target_service !== undefined && body.target_service !== null && typeof body.target_service !== 'string') {
      throw validationError('Target service must be a string');
    }
    targetService = typeof body.target_service === 'string' ? body.target_service.trim() : null;
    if (targetService && targetService.length > 255) {
      throw validationError('Target service must be 255 characters or fewer');
    }
  }
  const sslMode = body.ssl_mode === undefined && partial ? undefined : (body.ssl_mode || 'cloudflare');
  if (sslMode !== undefined && !SSL_MODES.has(sslMode)) {
    throw validationError('SSL mode is not supported');
  }

  return {
    hostname,
    type,
    record,
    application_port: applicationPort,
    target_service: targetService,
    ssl_mode: sslMode,
  };
}

function normalizeCloudflareRecord(record) {
  if (!record || typeof record.id !== 'string' || typeof record.type !== 'string' || typeof record.name !== 'string') {
    const error = new Error('Cloudflare returned an incomplete DNS record');
    error.statusCode = 502;
    throw error;
  }
  return {
    cloudflare_record_id: record.id,
    type: record.type,
    name: record.name,
    content: typeof record.content === 'string' ? record.content : null,
    ttl: Number.isInteger(Number(record.ttl)) ? Number(record.ttl) : 1,
    proxied: Boolean(record.proxied),
    priority: record.priority !== undefined &&
      record.priority !== null &&
      Number.isInteger(Number(record.priority))
      ? Number(record.priority)
      : null,
    data: record.data && typeof record.data === 'object' ? record.data : null,
    comment: typeof record.comment === 'string' ? record.comment : null,
    cloudflare_modified_on: record.modified_on || null,
  };
}

function normalizeDomainPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be an object');
  }

  const payload = {};
  if (!partial || Object.prototype.hasOwnProperty.call(body, 'domain')) {
    payload.domain = normalizeDomain(body.domain);
  }
  if (!partial || Object.prototype.hasOwnProperty.call(body, 'description')) {
    const description = body.description === undefined ? '' : body.description;
    if (typeof description !== 'string' || description.length > 2000) {
      throw validationError('Description must be a string of at most 2000 characters');
    }
    payload.description = description.trim();
  }
  if (!partial || Object.prototype.hasOwnProperty.call(body, 'hosting_type')) {
    const type = body.hosting_type === undefined ? 'existing_server' : body.hosting_type;
    if (!HOSTING_TYPES.has(type)) throw validationError('Hosting type is not supported');
    payload.hosting_type = type;
  }
  if (!partial || Object.prototype.hasOwnProperty.call(body, 'cloudflare_zone_id')) {
    payload.cloudflare_zone_id = normalizeZoneId(body.cloudflare_zone_id);
  }
  if (!partial || Object.prototype.hasOwnProperty.call(body, 'ssl_mode')) {
    const mode = body.ssl_mode === undefined ? 'cloudflare' : body.ssl_mode;
    if (!SSL_MODES.has(mode)) throw validationError('SSL mode is not supported');
    payload.ssl_mode = mode;
  }
  if (!partial || Object.prototype.hasOwnProperty.call(body, 'application_port')) {
    payload.application_port = normalizePort(body.application_port);
  }
  if (!partial || Object.prototype.hasOwnProperty.call(body, 'target_service')) {
    const service = body.target_service === undefined ? '' : body.target_service;
    if (typeof service !== 'string' || service.length > 255) {
      throw validationError('Target service must be a string of at most 255 characters');
    }
    payload.target_service = service.trim() || null;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    if (!DOMAIN_STATUSES.has(body.status)) throw validationError('Domain status is not supported');
    payload.status = body.status;
  }

  return payload;
}

function getCloudflareToken() {
  return (process.env.CLOUDFLARE_API_TOKEN || '').trim();
}

async function cloudflareRequest(apiPath, { method = 'GET', body } = {}) {
  const token = getCloudflareToken();
  if (!token) {
    const error = new Error('Cloudflare API is not configured. Set CLOUDFLARE_API_TOKEN on the server.');
    error.statusCode = 503;
    error.code = 'CLOUDFLARE_NOT_CONFIGURED';
    throw error;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`https://api.cloudflare.com/client/v4${apiPath}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    let payload;
    try {
      payload = await response.json();
    } catch {
      const error = new Error('Cloudflare returned an unreadable response');
      error.statusCode = 502;
      throw error;
    }

    if (!response.ok || payload.success !== true) {
      const providerMessage = Array.isArray(payload.errors)
        ? payload.errors.map((item) => item.message).filter(Boolean).join('; ')
        : '';
      const error = new Error(providerMessage || `Cloudflare API request failed with HTTP ${response.status}`);
      error.statusCode = 502;
      error.code = 'CLOUDFLARE_API_ERROR';
      throw error;
    }

    return payload;
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeoutError = new Error('Cloudflare API request timed out');
      timeoutError.statusCode = 504;
      timeoutError.code = 'CLOUDFLARE_TIMEOUT';
      throw timeoutError;
    }
    if (!error.statusCode) {
      const networkError = new Error(`Could not reach Cloudflare API: ${error.message}`);
      networkError.statusCode = 502;
      networkError.code = 'CLOUDFLARE_NETWORK_ERROR';
      throw networkError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function verifyCloudflareToken() {
  try {
    const result = await cloudflareRequest('/user/tokens/verify');
    if (!result.result || typeof result.result.status !== 'string') {
      const error = new Error('Cloudflare returned an incomplete token verification response');
      error.statusCode = 502;
      throw error;
    }
    return {
      status: result.result.status,
      expires_on: result.result.expires_on || null,
      not_before: result.result.not_before || null,
    };
  } catch (err) {
    // Account API Tokens (cfat_...) are not accepted by /user/tokens/verify; fall back to /zones check.
    if (err && err.code === 'CLOUDFLARE_API_ERROR') {
      await cloudflareRequest('/zones?per_page=1');
      return {
        status: 'active',
        expires_on: null,
        not_before: null,
      };
    }
    throw err;
  }
}

async function listCloudflareZones(page = 1) {
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) {
    throw validationError('Cloudflare zone page must be a positive integer');
  }
  const result = await cloudflareRequest(`/zones?per_page=50&page=${page}`);
  if (!Array.isArray(result.result)) {
    const error = new Error('Cloudflare returned an incomplete zone list');
    error.statusCode = 502;
    throw error;
  }
  const zones = (result.result || []).map((zone) => ({
    id: zone.id,
    name: zone.name,
    status: zone.status,
    paused: Boolean(zone.paused),
    name_servers: Array.isArray(zone.name_servers) ? zone.name_servers : [],
  }));
  const totalPages = Number(result.result_info?.total_pages) || 1;
  return {
    zones,
    pagination: {
      page,
      totalPages,
      hasMore: page < totalPages,
    },
  };
}

module.exports = {
  normalizeDomain,
  normalizeDomainPayload,
  normalizePort,
  normalizeDnsName,
  normalizeDnsRecordPayload,
  normalizeSubdomainPayload,
  normalizeCloudflareRecord,
  normalizeZoneId,
  cloudflareRequest,
  getCloudflareToken,
  listCloudflareZones,
  verifyCloudflareToken,
};
