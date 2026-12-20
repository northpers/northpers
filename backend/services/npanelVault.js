'use strict';

/**
 * Small AES-256-GCM vault for panel integration secrets.
 *
 * The master key is generated once and stored with mode 0600 outside the
 * database. Integration tokens are never returned to the browser in clear
 * text; the API only exposes masked previews.
 */

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = process.env.NPANEL_DATA_DIR || path.join(__dirname, '..', 'data');
const KEY_FILE = path.join(DATA_DIR, 'npanel-vault.key');

async function ensureDir() {
  await fsp.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
}

async function masterKey() {
  await ensureDir();
  try {
    const raw = (await fsp.readFile(KEY_FILE, 'utf8')).trim();
    if (/^[0-9a-f]{64}$/i.test(raw)) return Buffer.from(raw, 'hex');
  } catch (error) {
    /* generate below */
  }
  const key = crypto.randomBytes(32);
  await fsp.writeFile(KEY_FILE, key.toString('hex'), { mode: 0o600 });
  return key;
}

async function encrypt(value) {
  if (!value) return '';
  const key = await masterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const payload = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${payload.toString('base64')}`;
}

async function decrypt(encoded) {
  if (!encoded) return '';
  const parts = String(encoded).split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') return '';
  try {
    const key = await masterKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parts[1], 'base64'));
    decipher.setAuthTag(Buffer.from(parts[2], 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(parts[3], 'base64')), decipher.final()]).toString('utf8');
  } catch (error) {
    return '';
  }
}

function mask(value) {
  const text = String(value || '');
  if (!text) return '';
  if (text.length <= 8) return '••••';
  return `${text.slice(0, 4)}••••${text.slice(-4)}`;
}

module.exports = { encrypt, decrypt, mask, KEY_FILE };
