'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeDomain,
  normalizeDomainPayload,
  normalizeDnsName,
  normalizeDnsRecordPayload,
  normalizeSubdomainPayload,
  cloudflareRequest,
  verifyCloudflareToken,
} = require('../services/northpersNPanel');
const { parseTunnelConfig } = require('../services/northpersNPanelTunnel');

test('normalizes valid domains and internationalized hostnames', () => {
  assert.equal(normalizeDomain(' API.Example.COM. '), 'api.example.com');
  assert.equal(normalizeDomain('bücher.example'), 'xn--bcher-kva.example');
});

test('rejects invalid hostnames and command-like input', () => {
  for (const value of ['localhost', 'example', '127.0.0.1', 'example..com', '-bad.example', 'bad-.example', 'example.com;id']) {
    assert.throws(() => normalizeDomain(value), { statusCode: 400 });
  }
});

test('validates domain configuration and application ports', () => {
  assert.deepEqual(normalizeDomainPayload({
    domain: 'example.com',
    hosting_type: 'cloudflare_tunnel',
    cloudflare_zone_id: '0123456789abcdef0123456789abcdef',
    application_port: '8080',
    target_service: 'web',
  }), {
    domain: 'example.com',
    description: '',
    hosting_type: 'cloudflare_tunnel',
    cloudflare_zone_id: '0123456789abcdef0123456789abcdef',
    ssl_mode: 'cloudflare',
    application_port: 8080,
    target_service: 'web',
  });

  assert.throws(() => normalizeDomainPayload({
    domain: 'example.com',
    application_port: 70000,
  }), { statusCode: 400 });
});

test('discovers tunnel identifiers and hostname routes without exposing credentials', () => {
  const parsed = parseTunnelConfig([
    'tunnel: 01234567-89ab-cdef-0123-456789abcdef',
    'credentials-file: /private/path/credentials.json',
    'ingress:',
    '  - hostname: app.example.com',
    '    service: http://[::1]:9000/internal',
    '  - service: http_status:404',
  ].join('\n'));

  assert.deepEqual(parsed, {
    tunnelId: '01234567-89ab-cdef-0123-456789abcdef',
    routes: [{
      hostname: 'app.example.com',
      service: {
        kind: 'http',
        label: 'http://[::1]:9000',
        host: '[::1]',
        port: 9000,
      },
    }],
    hasFallbackRoute: true,
  });
  assert.equal(JSON.stringify(parsed).includes('credentials.json'), false);
  assert.equal(JSON.stringify(parsed).includes('/internal'), false);
});

test('ignores malformed tunnel hostnames and reports wildcard routes safely', () => {
  const parsed = parseTunnelConfig([
    'ingress:',
    '  - hostname: "*.example.com"',
    '    service: https://origin.example.net:8443/path',
    '  - hostname: invalid host',
    '    service: http://127.0.0.1:8080',
  ].join('\n'));
  assert.deepEqual(parsed.routes.map((route) => route.hostname), ['*.example.com']);
  assert.equal(parsed.routes[0].service.label, 'https://origin.example.net:8443');
});

test('normalizes subdomain DNS and hosting metadata without escaping its zone', () => {
  assert.deepEqual(normalizeSubdomainPayload({
    hostname: 'www',
    type: 'CNAME',
    content: 'origin.example.net',
    ttl: '300',
    proxied: true,
    application_port: '8080',
    target_service: 'web',
    ssl_mode: 'cloudflare',
  }, 'example.com'), {
    hostname: 'www.example.com',
    type: 'CNAME',
    record: {
      type: 'CNAME',
      name: 'www.example.com',
      content: 'origin.example.net',
      ttl: 300,
      proxied: true,
      priority: null,
      data: null,
    },
    application_port: 8080,
    target_service: 'web',
    ssl_mode: 'cloudflare',
  });
  assert.throws(() => normalizeSubdomainPayload({
    hostname: 'outside.example.net',
    type: 'A',
    content: '192.0.2.10',
  }, 'example.com'), { statusCode: 400 });
  assert.throws(() => normalizeSubdomainPayload({
    hostname: 'example.com',
    type: 'A',
    content: '192.0.2.10',
  }, 'example.com'), { statusCode: 400 });
  assert.throws(() => normalizeSubdomainPayload({
    hostname: 'www',
    type: 'TXT',
    content: 'not-supported',
  }, 'example.com'), { statusCode: 400 });
  assert.equal(normalizeSubdomainPayload({
    hostname: 'WWW',
    type: 'A',
    content: '192.0.2.10',
  }, 'EXAMPLE.COM').hostname, 'www.example.com');
});

test('requires a server-side Cloudflare token before making a request', async () => {
  const previousToken = process.env.CLOUDFLARE_API_TOKEN;
  delete process.env.CLOUDFLARE_API_TOKEN;
  try {
    await assert.rejects(cloudflareRequest('/zones'), {
      statusCode: 503,
      code: 'CLOUDFLARE_NOT_CONFIGURED',
    });
  } finally {
    if (previousToken === undefined) delete process.env.CLOUDFLARE_API_TOKEN;
    else process.env.CLOUDFLARE_API_TOKEN = previousToken;
  }
});

test('verifies Cloudflare credentials without returning the token', async () => {
  const previousToken = process.env.CLOUDFLARE_API_TOKEN;
  const previousFetch = globalThis.fetch;
  process.env.CLOUDFLARE_API_TOKEN = 'test-token-value';
  let authorization;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.cloudflare.com/client/v4/user/tokens/verify');
    authorization = options.headers.Authorization;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        result: { status: 'active', expires_on: null, not_before: null },
      }),
    };
  };
  try {
    assert.deepEqual(await verifyCloudflareToken(), {
      status: 'active',
      expires_on: null,
      not_before: null,
    });
    assert.equal(authorization, 'Bearer test-token-value');
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.CLOUDFLARE_API_TOKEN;
    else process.env.CLOUDFLARE_API_TOKEN = previousToken;
  }
});

test('validates DNS record names stay within the Cloudflare zone', () => {
  assert.equal(normalizeDnsName('@', 'example.com'), 'example.com');
  assert.equal(normalizeDnsName('www.example.com.', 'example.com'), 'www.example.com');
  assert.equal(normalizeDnsName('_sip._tcp.example.com', 'example.com'), '_sip._tcp.example.com');
  assert.equal(normalizeDnsName('*.example.com', 'example.com'), '*.example.com');
  assert.throws(() => normalizeDnsName('example.org', 'example.com'), { statusCode: 400 });
});

test('validates supported Cloudflare DNS record payloads', () => {
  assert.deepEqual(normalizeDnsRecordPayload({
    type: 'A',
    name: '@',
    content: '192.0.2.10',
    ttl: '300',
    proxied: true,
  }, 'example.com'), {
    type: 'A',
    name: 'example.com',
    content: '192.0.2.10',
    ttl: 300,
    proxied: true,
    priority: null,
    data: null,
  });

  assert.equal(normalizeDnsRecordPayload({
    type: 'MX',
    name: 'example.com',
    content: 'mail.example.com.',
    priority: '10',
  }, 'example.com').content, 'mail.example.com');

  assert.equal(normalizeDnsRecordPayload({
    type: 'SRV',
    name: '_sip._tcp.example.com',
    data: {
      service: '_sip',
      proto: '_tcp',
      priority: '10',
      weight: '5',
      port: '5060',
      target: 'sip.example.com',
    },
  }, 'example.com').content, '10 5 5060 sip.example.com');
});

test('rejects invalid DNS content, proxy combinations, and priorities', () => {
  assert.throws(() => normalizeDnsRecordPayload({
    type: 'A',
    name: 'example.com',
    content: 'not-an-ip',
  }, 'example.com'), { statusCode: 400 });
  assert.throws(() => normalizeDnsRecordPayload({
    type: 'TXT',
    name: 'example.com',
    content: 'hello',
    proxied: true,
  }, 'example.com'), { statusCode: 400 });
  assert.throws(() => normalizeDnsRecordPayload({
    type: 'MX',
    name: 'example.com',
    content: 'mail.example.com',
    priority: 65536,
  }, 'example.com'), { statusCode: 400 });
  assert.throws(() => normalizeDnsRecordPayload({
    type: 'CAA',
    name: 'example.com',
    data: { flags: 300, tag: 'issue', value: 'ca.example' },
  }, 'example.com'), { statusCode: 400 });
});
