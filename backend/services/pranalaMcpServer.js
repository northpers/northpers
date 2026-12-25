#!/usr/bin/env node
'use strict';

/*
 * Pranala MCP server (stdio transport).
 * Menyediakan pencarian ringkas agar AI tidak perlu membaca seluruh isi
 * percakapan atau file. Hasil selalu dipotong agar hemat token.
 */

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const MAX_TEXT = 8000;

function send(payload) {
  process.stdout.write(JSON.stringify(payload) + '\n');
}

function textResult(text, isError) {
  return { content: [{ type: 'text', text: String(text || '').slice(0, MAX_TEXT) }], isError: !!isError };
}

function run(command, args, options) {
  return new Promise((resolve, reject) => {
    execFile(command, args, {
      cwd: PROJECT_ROOT,
      maxBuffer: 2 * 1024 * 1024,
      timeout: 15000,
      ...(options || {})
    }, (error, stdout, stderr) => {
      if (error && !stdout) reject(error);
      else resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

async function loadChats() {
  const db = require('../config/db');
  const query = db.execute('SELECT state_key, state_value FROM pranala_state');
  const timeout = new Promise((resolve, reject) => setTimeout(() => reject(new Error('Database timeout')), 8000));
  const [rows] = await Promise.race([query, timeout]);
  const row = (rows || []).find((item) => item.state_key === 'chats');
  if (!row) return [];
  try {
    const parsed = JSON.parse(row.state_value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

async function toolSearchChats(input) {
  const query = String(input.query || '').trim().toLowerCase();
  if (!query) return textResult('Query kosong.', true);
  const limit = Math.min(10, Math.max(1, Number(input.limit) || 5));
  const chats = await loadChats();
  const results = [];
  for (const chat of chats) {
    const messages = Array.isArray(chat.messages) ? chat.messages : [];
    const hits = messages.filter((message) => String(message.content || '').toLowerCase().includes(query));
    if (!hits.length && !String(chat.title || '').toLowerCase().includes(query)) continue;
    const first = hits[0];
    results.push('- ' + chat.id + ' · ' + chat.title + ' (' + hits.length + ' pesan cocok)'
      + (first ? '\n  ' + String(first.content).replace(/\s+/g, ' ').slice(0, 180) : ''));
    if (results.length >= limit) break;
  }
  return textResult(results.length ? results.join('\n') : 'Tidak ada chat yang cocok.');
}

async function toolReadChat(input) {
  const key = String(input.id || input.title || '').trim().toLowerCase();
  if (!key) return textResult('Isi id atau title.', true);
  const chats = await loadChats();
  const chat = chats.find((item) => String(item.id).toLowerCase() === key)
    || chats.find((item) => String(item.title || '').toLowerCase().includes(key));
  if (!chat) return textResult('Chat tidak ditemukan.', true);
  const limit = Math.min(30, Math.max(1, Number(input.limit) || 10));
  const messages = (chat.messages || []).slice(-limit).map((message) => {
    return (message.role === 'user' ? 'User' : 'Pranala') + ': ' + String(message.content || '').replace(/\s+/g, ' ').slice(0, 600);
  });
  return textResult('# ' + chat.title + ' (' + chat.id + ')\n' + messages.join('\n'));
}

async function toolSearchFiles(input) {
  const query = String(input.query || '').trim();
  if (!query) return textResult('Query kosong.', true);
  const limit = Math.min(15, Math.max(1, Number(input.limit) || 8));
  try {
    const result = await run('grep', [
      '-rIl', '--exclude-dir=node_modules', '--exclude-dir=.git', '--exclude-dir=uploads',
      '--exclude-dir=backups', '--exclude-dir=.venv', '--exclude-dir=.wwebjs_auth',
      '--fixed-strings', query, PROJECT_ROOT
    ]);
    const files = result.stdout.split('\n').filter(Boolean).slice(0, limit);
    if (!files.length) return textResult('Tidak ada file yang cocok.');
    return textResult(files.map((file) => path.relative(PROJECT_ROOT, file)).join('\n'));
  } catch (_) {
    return textResult('Tidak ada file yang cocok.');
  }
}

async function toolReadFile(input) {
  const requested = String(input.path || '').trim();
  if (!requested) return textResult('Path kosong.', true);
  const target = path.resolve(PROJECT_ROOT, requested.replace(/^~\//, os.homedir() + '/'));
  if (!(target === PROJECT_ROOT || target.startsWith(PROJECT_ROOT + path.sep))) {
    return textResult('Path harus di dalam project root: ' + PROJECT_ROOT, true);
  }
  const content = await fsp.readFile(target, 'utf8');
  const lines = content.split('\n');
  const start = Math.max(0, Number(input.start) || 0);
  const count = Math.min(200, Math.max(1, Number(input.lines) || 80));
  const end = Math.min(lines.length, start + count);
  return textResult('// ' + path.relative(PROJECT_ROOT, target) + ' baris ' + (start + 1) + '-' + end + ' dari ' + lines.length + '\n'
    + lines.slice(start, end).join('\n'));
}

async function toolGithubSearch(input) {
  const query = String(input.query || '').trim();
  if (!query) return textResult('Query kosong.', true);
  const token = String(process.env.GITHUB_PERSONAL_ACCESS_TOKEN || process.env.GITHUB_TOKEN || '').trim();
  const mode = String(input.mode || '').toLowerCase();
  const code = mode !== 'repo' && !!token;
  const url = code
    ? 'https://api.github.com/search/code?q=' + encodeURIComponent(query) + '&per_page=5'
    : 'https://api.github.com/search/repositories?q=' + encodeURIComponent(query) + '&per_page=5';
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'pranala-mcp' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(url, { headers });
  if (!res.ok) return textResult('GitHub HTTP ' + res.status, true);
  const data = await res.json();
  const items = Array.isArray(data.items) ? data.items : [];
  const lines = items.map((item) => {
    const repo = item.repository ? item.repository.full_name : item.full_name;
    return '- ' + repo + (item.path ? '/' + item.path : '') + ' | ' + item.html_url + (item.description ? ' | ' + item.description : '');
  });
  return textResult(lines.join('\n') || 'Tidak ada hasil.');
}

const TOOLS = {
  search_chats: {
    description: 'Cari percakapan Pranala yang tersimpan di server. Mengembalikan ringkasan singkat, bukan seluruh isi chat.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'number' } }, required: ['query'] },
    handler: toolSearchChats
  },
  read_chat: {
    description: 'Baca beberapa pesan terakhir dari satu percakapan berdasarkan id atau judul.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, limit: { type: 'number' } } },
    handler: toolReadChat
  },
  search_files: {
    description: 'Cari file proyek yang mengandung teks tertentu. Hanya mengembalikan daftar path.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'number' } }, required: ['query'] },
    handler: toolSearchFiles
  },
  read_file: {
    description: 'Baca sebagian file proyek berdasarkan path, offset baris, dan jumlah baris.',
    inputSchema: { type: 'object', properties: { path: { type: 'string' }, start: { type: 'number' }, lines: { type: 'number' } }, required: ['path'] },
    handler: toolReadFile
  },
  github_search: {
    description: 'Cari code atau repository GitHub. Code search butuh token GitHub di environment.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' }, mode: { type: 'string', enum: ['code', 'repo'] } }, required: ['query'] },
    handler: toolGithubSearch
  }
};

async function handleMessage(line) {
  let message;
  try { message = JSON.parse(line); } catch (_) { return; }
  const id = message.id;
  const method = String(message.method || '');
  const params = message.params || {};
  if (method === 'initialize') {
    send({ jsonrpc: '2.0', id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'pranala-mcp', version: '1.0.0' } } });
    return;
  }
  if (method === 'notifications/initialized') return;
  if (method === 'ping') { send({ jsonrpc: '2.0', id, result: {} }); return; }
  if (method === 'tools/list') {
    send({
      jsonrpc: '2.0', id,
      result: {
        tools: Object.keys(TOOLS).map((name) => ({ name, description: TOOLS[name].description, inputSchema: TOOLS[name].inputSchema }))
      }
    });
    return;
  }
  if (method === 'tools/call') {
    const name = String(params.name || '');
    const tool = TOOLS[name];
    if (!tool) {
      send({ jsonrpc: '2.0', id, result: textResult('Tool tidak dikenal: ' + name, true) });
      return;
    }
    try {
      send({ jsonrpc: '2.0', id, result: await tool.handler(params.arguments || {}) });
    } catch (error) {
      send({ jsonrpc: '2.0', id, result: textResult('Error: ' + ((error && error.message) || error), true) });
    }
    return;
  }
  if (id !== undefined && id !== null) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } });
  }
}

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf('\n')) !== -1) {
    const line = buffer.slice(0, index).trim();
    buffer = buffer.slice(index + 1);
    if (line) handleMessage(line).catch(() => {});
  }
});
