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

async function toolSearxng(input) {
  const action = String(input.action || 'search').toLowerCase();
  const config = input.config && typeof input.config === 'object' ? input.config : {};
  const baseUrl = String(input.url || config.url || process.env.SEARXNG_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) return textResult('SEARXNG_URL belum dikonfigurasi.', true);
  if (action !== 'search' && action !== 'engines') return textResult('Aksi SearXNG tidak dikenal: ' + action, true);
  const url = action === 'search'
    ? baseUrl + '/search?q=' + encodeURIComponent(String(input.query || input.q || '').trim()) + '&format=json'
    : baseUrl + '/engines';
  if (action === 'search' && !String(input.query || input.q || '').trim()) return textResult('Query kosong.', true);
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return textResult('SearXNG HTTP ' + res.status, true);
  return textResult(JSON.stringify(await res.json()));
}

async function toolDocumentReader(input) {
  const action = String(input.action || '').toLowerCase();
  if (!['extract_text', 'read_pdf', 'summarize'].includes(action)) return textResult('Aksi Document Reader tidak dikenal: ' + action, true);
  const requested = String(input.path || input.file || '').trim();
  if (!requested) return textResult('Parameter path wajib diisi.', true);
  const target = path.resolve(PROJECT_ROOT, requested);
  if (target !== PROJECT_ROOT && !target.startsWith(PROJECT_ROOT + path.sep)) return textResult('Path harus berada di dalam project root.', true);
  const ext = path.extname(target).toLowerCase();
  if (action === 'read_pdf' || ext === '.pdf') return textResult('Parser PDF belum tersedia; isi PDF tidak dapat diekstrak.', true);
  if (!['.txt', '.md', '.json', '.csv', '.js', '.jsx', '.ts', '.tsx', '.html', '.css', '.yml', '.yaml', '.xml', '.log'].includes(ext)) return textResult('Ekstensi file tidak diizinkan.', true);
  const stat = await fsp.stat(target);
  if (!stat.isFile()) return textResult('Path bukan file biasa.', true);
  if (stat.size > 2 * 1024 * 1024) return textResult('Ukuran file melebihi batas 2 MB.', true);
  const content = await fsp.readFile(target, 'utf8');
  if (action === 'summarize') return textResult(JSON.stringify({ path: path.relative(PROJECT_ROOT, target), characters: content.length, lines: content.split(/\r?\n/).length, preview: content.slice(0, 1200) }));
  return textResult(content);
}

async function toolMaps(input) {
  const action = String(input.action || '').toLowerCase();
  if (!['render_map', 'route'].includes(action)) return textResult('Aksi Maps tidak dikenal: ' + action, true);
  async function locate(value) {
    const text = String(value || '').trim();
    const match = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (match) return { lat: Number(match[1]), lon: Number(match[2]), display_name: text };
    if (!text) throw new Error('Nama lokasi atau koordinat wajib diisi.');
    const response = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(text), { headers: { 'User-Agent': 'Pranala/1.0', Accept: 'application/json' } });
    if (!response.ok) throw new Error('Nominatim HTTP ' + response.status);
    const results = await response.json();
    if (!Array.isArray(results) || !results[0]) throw new Error('Lokasi tidak ditemukan: ' + text);
    return { lat: Number(results[0].lat), lon: Number(results[0].lon), display_name: results[0].display_name };
  }
  try {
    if (action === 'render_map') {
      const point = await locate(input.location || input.query || (input.lat != null && (input.lon != null || input.lng != null) ? input.lat + ',' + (input.lon != null ? input.lon : input.lng) : ''));
      return textResult(JSON.stringify({ ...point, zoom: 13, mapUrl: 'https://www.openstreetmap.org/?mlat=' + point.lat + '&mlon=' + point.lon + '#map=13/' + point.lat + '/' + point.lon }));
    }
    const from = await locate(input.from || input.origin);
    const to = await locate(input.to || input.destination);
    const response = await fetch('https://router.project-osrm.org/route/v1/driving/' + from.lon + ',' + from.lat + ';' + to.lon + ',' + to.lat + '?overview=false', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('OSRM HTTP ' + response.status);
    const data = await response.json();
    if (!data.routes || !data.routes[0]) throw new Error('Rute tidak ditemukan oleh OSRM.');
    return textResult(JSON.stringify({ distanceKm: data.routes[0].distance / 1000, durationMinutes: data.routes[0].duration / 60, origin: from, destination: to, routeUrl: 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=' + from.lat + '%2C' + from.lon + '%3B' + to.lat + '%2C' + to.lon }));
  } catch (error) { return textResult('Maps gagal: ' + ((error && error.message) || error), true); }
}

async function toolSystemMonitor(input) {
  const action = String(input.action || '').toLowerCase();
  if (action === 'stats') {
    return textResult(JSON.stringify({ uptimeSeconds: os.uptime(), loadAverage: os.loadavg(), cpuCount: os.cpus().length, totalRamBytes: os.totalmem(), freeRamBytes: os.freemem() }));
  }
  if (action === 'memory') {
    const memory = { totalRamBytes: os.totalmem(), freeRamBytes: os.freemem(), usedRamBytes: Math.max(0, os.totalmem() - os.freemem()), swapTotalBytes: null, swapFreeBytes: null };
    if (process.platform === 'linux') {
      try {
        const info = await fsp.readFile('/proc/meminfo', 'utf8');
        const values = {};
        info.split(/\r?\n/).forEach((line) => { const match = line.match(/^(MemTotal|MemAvailable|SwapTotal|SwapFree):\s+(\d+)\s+kB$/); if (match) values[match[1]] = Number(match[2]) * 1024; });
        if (values.MemTotal != null) memory.totalRamBytes = values.MemTotal;
        if (values.MemAvailable != null) memory.freeRamBytes = values.MemAvailable;
        memory.usedRamBytes = Math.max(0, memory.totalRamBytes - memory.freeRamBytes);
        memory.swapTotalBytes = values.SwapTotal == null ? 0 : values.SwapTotal;
        memory.swapFreeBytes = values.SwapFree == null ? 0 : values.SwapFree;
      } catch (_) { return textResult('Gagal membaca /proc/meminfo; detail swap tidak tersedia.', true); }
    }
    return textResult(JSON.stringify(memory));
  }
  if (action === 'disk') {
    try {
      const result = await run('df', ['-h']);
      return textResult(result.stdout.trim() || result.stderr.trim() || 'df tidak mengembalikan data.');
    } catch (error) { return textResult('Gagal menjalankan df -h: ' + ((error && error.message) || error), true); }
  }
  return textResult('Aksi System Monitor tidak dikenal: ' + action, true);
}

async function toolPm2Manager(input) {
  const action = String(input.action || '').toLowerCase();
  const name = String(input.name || '').trim();
  if (action === 'list') {
    try {
      const result = await run('pm2', ['jlist']);
      let apps;
      try { apps = JSON.parse(result.stdout); } catch (_) { return textResult('Output pm2 jlist bukan JSON yang valid.', true); }
      if (!Array.isArray(apps)) return textResult('Output pm2 jlist tidak berisi daftar proses.', true);
      return textResult(JSON.stringify(apps.map((app) => {
        const startedAt = Number(app.pm2_env && app.pm2_env.pm_uptime) || 0;
        return { name: app.name, id: app.pm_id, status: app.pm2_env && app.pm2_env.status, cpu: app.monit && Number(app.monit.cpu) || 0, memoryBytes: app.monit && Number(app.monit.memory) || 0, uptimeSeconds: startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0 };
      })));
    } catch (error) { return textResult('Gagal menjalankan pm2 jlist: ' + ((error && error.message) || error), true); }
  }
  if (!['logs', 'restart'].includes(action)) return textResult('Aksi PM2 Manager tidak dikenal: ' + action, true);
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(name)) return textResult('Nama proses wajib diisi dan hanya boleh berisi huruf, angka, - atau _.', true);
  if (action === 'restart' && input.confirm !== true) return textResult('Restart ditolak: input.confirm harus bernilai true.', true);
  try {
    const result = action === 'logs'
      ? await run('pm2', ['logs', name, '--lines', '30', '--nostream'])
      : await run('pm2', ['restart', name]);
    return textResult((result.stdout || result.stderr || 'PM2 selesai tanpa output.').trim());
  } catch (error) { return textResult('PM2 ' + action + ' gagal: ' + ((error && error.message) || error), true); }
}

function toolZod(input) {
  const action = String(input.action || '').toLowerCase();
  if (action === 'infer') {
    let sample = input.data;
    if (typeof sample === 'string') { try { sample = JSON.parse(sample); } catch (_) { return textResult(JSON.stringify({ error: 'Sample data bukan JSON valid.' }), true); } }
    function infer(value) {
      if (value === null) return 'null';
      if (Array.isArray(value)) return { type: 'array', items: value.length ? infer(value[0]) : 'unknown' };
      if (typeof value === 'object') { const properties = {}; Object.keys(value).forEach((key) => { properties[key] = infer(value[key]); }); return { type: 'object', properties, required: Object.keys(value) }; }
      return typeof value;
    }
    return textResult(JSON.stringify({ schema: infer(sample), typescript: 'type Inferred = ' + (sample && typeof sample === 'object' && !Array.isArray(sample) ? Object.keys(sample).map((key) => key + ': ' + (typeof sample[key] === 'string' ? 'string' : Array.isArray(sample[key]) ? 'unknown[]' : sample[key] === null ? 'null' : typeof sample[key])).join('; ') : (sample === null ? 'null' : Array.isArray(sample) ? 'unknown[]' : typeof sample)) + ';' }));
  }
  if (action !== 'parse' && action !== 'safeParse') return textResult(JSON.stringify({ success: false, errors: [{ path: '', reason: 'Aksi harus parse, safeParse, atau infer.' }] }), true);
  const data = input.data;
  const schema = input.schema;
  const errors = [];
  function check(value, spec, path, present) {
    if (!spec || typeof spec !== 'object') { errors.push({ path, reason: 'Schema harus berupa object.' }); return; }
    if (!present && spec.required !== false && spec.optional !== true) { errors.push({ path, reason: 'Nilai wajib diisi.' }); return; }
    if (!present) return;
    if (Array.isArray(spec.enum) && !spec.enum.some((item) => Object.is(item, value))) { errors.push({ path, reason: 'Nilai tidak termasuk enum.' }); return; }
    const type = spec.type;
    if (type === 'array') { if (!Array.isArray(value)) errors.push({ path, reason: 'Harus berupa array.' }); else if (spec.items) value.forEach((item, i) => check(item, spec.items, path + '[' + i + ']', true)); return; }
    if (type === 'object') { if (!value || typeof value !== 'object' || Array.isArray(value)) errors.push({ path, reason: 'Harus berupa object.' }); else Object.keys(spec.properties || {}).forEach((key) => check(value[key], spec.properties[key], path ? path + '.' + key : key, Object.prototype.hasOwnProperty.call(value, key))); return; }
    if (type && typeof value !== type) errors.push({ path, reason: 'Harus bertipe ' + type + '.' });
  }
  try { check(data, schema, '$', Object.prototype.hasOwnProperty.call(input, 'data')); } catch (error) { errors.push({ path: '$', reason: error.message }); }
  if (action === 'parse') return errors.length ? textResult(JSON.stringify({ errors }), true) : textResult(JSON.stringify(data));
  return textResult(JSON.stringify(errors.length ? { success: false, errors } : { success: true, data }));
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
  },
  searxng: {
    description: 'Cari web atau ambil daftar engine SearXNG yang aktif.',
    inputSchema: { type: 'object', properties: { action: { type: 'string', enum: ['search', 'engines'] }, query: { type: 'string' }, q: { type: 'string' }, url: { type: 'string' }, config: { type: 'object' } }, required: ['action'] },
    handler: toolSearxng
  },
  document_reader: {
    description: 'Baca teks proyek, ekstrak PDF bila parser tersedia, atau kembalikan metadata dan preview.',
    inputSchema: { type: 'object', properties: { action: { type: 'string', enum: ['extract_text', 'read_pdf', 'summarize'] }, path: { type: 'string' } }, required: ['action', 'path'] },
    handler: toolDocumentReader
  },
  maps: {
    description: 'Tampilkan peta atau hitung rute berkendara.',
    inputSchema: { type: 'object', properties: { action: { type: 'string', enum: ['render_map', 'route'] }, location: { type: 'string' }, query: { type: 'string' }, lat: { type: 'number' }, lon: { type: 'number' }, lng: { type: 'number' }, from: { type: 'string' }, to: { type: 'string' }, origin: { type: 'string' }, destination: { type: 'string' } }, required: ['action'] },
    handler: toolMaps
  },
  system_monitor: {
    description: 'Pantau uptime, beban CPU, RAM, swap, dan kapasitas disk server.',
    inputSchema: { type: 'object', properties: { action: { type: 'string', enum: ['stats', 'disk', 'memory'] } }, required: ['action'] },
    handler: toolSystemMonitor
  },
  pm2_manager: {
    description: 'Lihat proses PM2, baca 30 baris log, atau restart satu proses dengan nama tervalidasi.',
    inputSchema: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'logs', 'restart'] }, name: { type: 'string' } }, required: ['action'] },
    handler: toolPm2Manager
  },
  zod: {
    description: 'Validasi data JSON dengan schema ringan atau infer schema dari sample.',
    inputSchema: { type: 'object', properties: { action: { type: 'string', enum: ['parse', 'safeParse', 'infer'] }, data: {}, schema: { type: 'object' } }, required: ['action'] },
    handler: toolZod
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

async function runMcpTool(name, args) {
  const tool = TOOLS[String(name || '')];
  if (!tool) return null;
  try { return await tool.handler(args && typeof args === 'object' ? args : {}); }
  catch (error) { return textResult('Error: ' + ((error && error.message) || error), true); }
}

module.exports = { toolSearxng, toolDocumentReader, toolMaps, toolSystemMonitor, toolPm2Manager, toolZod, runMcpTool };

if (require.main === module) {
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
}
