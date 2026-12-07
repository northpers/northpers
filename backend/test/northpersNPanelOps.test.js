'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const {
  BACKUP_DIR,
  BACKUP_NAME_PATTERN,
  normalizePurgePayload,
  resolveBackup,
} = require('../services/northpersNPanelOps');

test('accepts an explicit purge-everything request', () => {
  assert.deepEqual(normalizePurgePayload({ purgeEverything: true }), { purge_everything: true });
});

test('normalizes purge URLs and hostnames', () => {
  assert.deepEqual(
    normalizePurgePayload({
      files: ['https://Example.com/path?x=1#fragment'],
      hosts: ['Example.COM.'],
    }),
    {
      files: ['https://example.com/path?x=1#fragment'],
      hosts: ['example.com'],
    },
  );
});

test('rejects unsafe or empty cache purge payloads', () => {
  for (const value of [null, [], 'everything', 42]) {
    assert.throws(() => normalizePurgePayload(value), { statusCode: 400 });
  }
  assert.throws(() => normalizePurgePayload({}), { statusCode: 400 });
  assert.throws(() => normalizePurgePayload({ files: ['javascript:alert(1)'] }), { statusCode: 400 });
  assert.throws(() => normalizePurgePayload({ files: ['not a url'] }), { statusCode: 400 });
  assert.throws(() => normalizePurgePayload({ hosts: ['bad host'] }), { statusCode: 400 });
});

test('limits individual cache purge files to 30', () => {
  const files = Array.from({ length: 31 }, (_, index) => `https://example.com/${index}`);
  assert.throws(() => normalizePurgePayload({ files }), { statusCode: 400 });
});

test('resolves only generated backup archive names inside the backup directory', () => {
  const name = 'db-20261205-120000.sql.gz';
  assert.equal(BACKUP_NAME_PATTERN.test(name), true);
  assert.equal(resolveBackup(name), path.resolve(BACKUP_DIR, name));

  for (const value of [
    '../db-20261205-120000.sql.gz',
    '/etc/passwd',
    'db-20261205-120000.sql.gz/../../secret',
    'db-20261205-120000.sql',
    'config-20261205-120000.sql.gz',
    'db-20261205-120000.tar.gz',
    '',
    null,
  ]) {
    assert.throws(() => resolveBackup(value), { statusCode: 400 });
  }
});
