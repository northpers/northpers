/**
 * update_chat_widget.js
 * ---------------------------------------------------------------------------
 * Sinkronkan chat-widget (tampilan AppNorthChatStore) ke seluruh halaman
 * publik yang punya chat-widget.
 *
 * Sumber tunggal markup : frontend/html/AppNorthChatWidget.html
 * Sumber tunggal CSS    : frontend/css/chat.css
 * Script widget         : frontend/java/AppNorthChatWidget.js  (dari private/frontend-src)
 * Script UI bersama     : frontend/src/services/AppNorthChatUI.js (dari private/frontend-src)
 *
 * Jalankan: node update_chat_widget.js
 * ---------------------------------------------------------------------------
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const FRONTEND_DIR = path.join(ROOT, 'frontend');
const CANONICAL_FILE = path.join(FRONTEND_DIR, 'html', 'AppNorthChatWidget.html');
const MARKER = 'NORTHLINE CHAT WIDGET - CANONICAL';

/* Aset yang dipakai widget (versi query dihitung dari hash isi file,
   supaya browser selalu menarik file terbaru). */
const ASSETS = [
  { kind: 'css', url: '/css/chat.css', file: path.join(FRONTEND_DIR, 'css', 'chat.css') },
  {
    kind: 'js',
    url: '/src/services/AppNorthChatUI.js',
    file: path.join(FRONTEND_DIR, 'src', 'services', 'AppNorthChatUI.js'),
  },
  {
    kind: 'js',
    url: '/java/AppNorthChatWidget.js',
    file: path.join(FRONTEND_DIR, 'java', 'AppNorthChatWidget.js'),
  },
];

function computeVersion() {
  const hash = crypto.createHash('md5');
  ASSETS.forEach((asset) => {
    try {
      hash.update(fs.readFileSync(asset.file));
    } catch (err) {
      hash.update(asset.url);
    }
  });
  return 'ncw' + hash.digest('hex').slice(0, 8);
}

const VERSION = computeVersion();

function assetSnippet(asset) {
  const v = `?v=${VERSION}`;
  return asset.kind === 'css'
    ? `<link rel="stylesheet" href="${asset.url}${v}">`
    : `<script src="${asset.url}${v}"></script>`;
}


function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'backups' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

/* Cari blok <div ... id="chat-widget" ...> ... </div> penutupnya. */
function findLegacyWidgetBlock(html) {
  const idIdx = html.indexOf('id="chat-widget"');
  if (idIdx === -1) return null;

  const start = html.lastIndexOf('<div', idIdx);
  if (start === -1) return null;

  // berhenti di tag <script> berikutnya: markup widget tidak berisi script
  const scriptLimit = html.indexOf('<script', idIdx);
  const limit = scriptLimit === -1 ? html.length : scriptLimit;

  // depth 1 = tag pembuka <div id="chat-widget"> sudah dihitung
  let depth = 1;
  let cursor = start + 4; // lewati tag pembuka "<div"
  while (cursor < limit) {
    const nextOpen = html.indexOf('<div', cursor);
    const nextClose = html.indexOf('</div>', cursor);
    if (nextOpen !== -1 && (nextClose === -1 || nextOpen < nextClose)) {
      depth += 1;
      cursor = nextOpen + 4;
    } else if (nextClose !== -1) {
      depth -= 1;
      cursor = nextClose + 6;
      if (depth === 0) return { start, end: cursor };
    } else {
      return null;
    }
  }
  return null;
}

/* Cari blok kanonik yang sudah terpasang (<div id="ncw-widget"> ... </div>).
   Rentang penggantian dimulai dari baris pembuka blok. */
function findCanonicalBlock(html) {
  const idIdx = html.indexOf('id="ncw-widget"');
  if (idIdx === -1) return null;
  const divStart = html.lastIndexOf('<div', idIdx);
  if (divStart === -1) return null;

  const scriptLimit = html.indexOf('<script', idIdx);
  const limit = scriptLimit === -1 ? html.length : scriptLimit;

  let depth = 1;
  let cursor = divStart + 4;
  while (cursor < limit) {
    const nextOpen = html.indexOf('<div', cursor);
    const nextClose = html.indexOf('</div>', cursor);
    if (nextOpen !== -1 && (nextClose === -1 || nextOpen < nextClose)) {
      depth += 1;
      cursor = nextOpen + 4;
    } else if (nextClose !== -1) {
      depth -= 1;
      cursor = nextClose + 6;
      if (depth === 0) {
        const lineStart = html.lastIndexOf('\n', divStart) + 1;
        return { start: lineStart, end: cursor };
      }
    } else {
      return null;
    }
  }
  return null;
}

/* Pasang/segarkan tag aset: kalau sudah ada, versinya diperbarui (cache busting). */
function ensureAsset(html, asset) {
  const snippet = assetSnippet(asset);
  const escaped = asset.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    asset.kind === 'css'
      ? `<link[^>]*href="${escaped}\\?v=[^"]*"[^>]*>`
      : `<script[^>]*src="${escaped}\\?v=[^"]*"[^>]*><\\/script>`
  );
  const match = html.match(re);
  if (match) {
    if (match[0] === snippet) return { html, changed: false };
    return { html: html.replace(re, snippet), changed: true };
  }
  const position = asset.kind === 'css' ? 'head' : 'body';
  if (position === 'head') {
    const idx = html.indexOf('</head>');
    if (idx === -1) return { html, changed: false };
    const pad = html[idx - 1] === '\n' ? '' : '\n';
    html = html.slice(0, idx) + pad + snippet + '\n' + html.slice(idx);
    return { html, changed: true };
  }
  const idx = html.indexOf('</body>');
  if (idx === -1) return { html, changed: false };
  const pad = html[idx - 1] === '\n' ? '' : '\n';
  html = html.slice(0, idx) + pad + snippet + '\n' + html.slice(idx);
  return { html, changed: true };
}

function main() {
  const force = process.argv.includes("--force");
  if (!fs.existsSync(CANONICAL_FILE)) {
    console.error('File kanonik tidak ditemukan:', CANONICAL_FILE);
    process.exit(1);
  }
  const canonical = fs.readFileSync(CANONICAL_FILE, 'utf8').trimEnd();
  const files = walk(FRONTEND_DIR);
  const report = [];

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    if (path.resolve(file) === path.resolve(CANONICAL_FILE)) {
      report.push([rel, 'sumber kanonik (dilewati)', []]);
      continue;
    }
    let html = fs.readFileSync(file, 'utf8');
    const original = html;
    const notes = [];

    if (html.includes('id="ncw-widget"')) {
      if (force) {
        const current = findCanonicalBlock(html);
        if (!current) {
          report.push([rel, 'LEWAT (blok kanonik tidak ketemu)', notes]);
          continue;
        }
        html = html.slice(0, current.start) + canonical + html.slice(current.end);
        notes.push('markup widget diperbarui');
      }
    } else {
      const block = findLegacyWidgetBlock(html);
      if (!block) {
        report.push([rel, 'LEWAT (blok widget tidak ketemu)', notes]);
        continue;
      }
      if (!html.slice(block.start, block.end).includes('chat-messages')) {
        report.push([rel, 'LEWAT (blok widget tidak sesuai)', notes]);
        continue;
      }
      html = html.slice(0, block.start) + canonical + html.slice(block.end);
      notes.push('markup widget diganti');
    }

    /* Selalu segarkan versi query aset (cache busting) di halaman yg punya widget */
    ASSETS.forEach((asset) => {
      const res = ensureAsset(html, asset);
      html = res.html;
      if (res.changed) notes.push(asset.url.split('/').pop());
    });

    if (html !== original) {
      fs.writeFileSync(file, html, 'utf8');
      report.push([rel, force ? 'OK (force)' : 'OK', notes]);
    } else {
      report.push([rel, 'tidak berubah', notes]);
    }
  }

  console.log('== Sinkronisasi chat widget ==');
  for (const [rel, status, notes] of report) {
    const extra = notes.length ? ` (${notes.join(', ')})` : '';
    console.log(`  ${status.padEnd(32)} ${rel}${extra}`);
  }
  const changed = report.filter((r) => r[1] === 'OK' || r[1].startsWith('OK')).length;
  console.log(`\n${changed} halaman diperbarui dari ${report.length} halaman yang diperiksa.`);
}

main();
