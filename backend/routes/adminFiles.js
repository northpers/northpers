'use strict';

const { requireSameOrigin: checkSameOrigin } = require('../utils/sameOrigin');
const express = require('express');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFile } = require('child_process');
const multer = require('multer');
const { adminAuth } = require('./admin');

const router = express.Router();
router.use(adminAuth);

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const ROOT_DEFS = [
  { id: 'project', label: 'Project', path: PROJECT_ROOT },
  { id: 'web', label: 'Web Root', path: '/var/www' },
  { id: 'nginx', label: 'Nginx', path: '/etc/nginx' },
];
const TRASH_DIR = path.join(PROJECT_ROOT, '.npanel_trash');
const TRASH_INDEX = path.join(TRASH_DIR, 'index.json');
const UPLOAD_DIR = path.join(os.tmpdir(), 'npanel-fm-uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(TRASH_DIR, { recursive: true });

const TEXT_EXT = new Set(['.js', '.mjs', '.cjs', '.json', '.jsonc', '.css', '.scss', '.less', '.html', '.htm', '.ts', '.tsx', '.jsx', '.md', '.txt', '.env', '.yml', '.yaml', '.xml', '.sql', '.sh', '.bash', '.zsh', '.py', '.php', '.conf', '.cfg', '.log', '.csv', '.svg', '.ini', '.toml', '.lock', '.gitignore', '.npmrc', '.editorconfig', '.htaccess', '.service', '.rules', '.properties', '.graphql', '.gql', '.prisma']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico', '.bmp', '.avif']);
const ARCHIVE_EXT = ['.tar.gz', '.tar.zst', '.tgz', '.tar', '.zip'];

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 2 * 1024 * 1024 * 1024, files: 40 },
});

class FileError extends Error {
  constructor(message, statusCode = 500, code = 'FILE_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function sendError(res, error) {
  const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (status >= 500) console.error('[nPanel Files]', error);
  res.status(status).json({ success: false, message: error.message || 'File operation failed', code: error.code || 'FILE_ERROR' });
}

function requireSameOrigin(req, res, next) { return checkSameOrigin(req, res, next); }

function existingRoots() {
  return ROOT_DEFS.filter((root) => {
    try { return fs.statSync(root.path).isDirectory(); } catch (error) { return false; }
  });
}

function resolveSandboxed(input) {
  const raw = String(input || '').trim();
  const candidate = raw ? (path.isAbsolute(raw) ? raw : path.resolve(PROJECT_ROOT, raw)) : PROJECT_ROOT;
  const resolved = path.resolve(candidate);
  const roots = existingRoots();
  for (const root of roots) {
    const lexicalRoot = path.resolve(root.path);
    if (resolved !== lexicalRoot && !resolved.startsWith(lexicalRoot + path.sep)) continue;

    // Resolve symlinks in the target and its existing ancestors before using
    // the path. For a new file, resolve the nearest existing parent and append
    // the remaining components to its canonical location.
    const rootPath = fs.realpathSync(lexicalRoot);
    let existingPath = resolved;
    const missingParts = [];
    while (true) {
      try {
        fs.lstatSync(existingPath);
        break;
      } catch (error) {
        if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
        const parent = path.dirname(existingPath);
        if (parent === existingPath) throw new FileError('Path tidak dapat diverifikasi', 400, 'INVALID_PATH');
        missingParts.unshift(path.basename(existingPath));
        existingPath = parent;
      }
    }
    const canonicalExisting = fs.realpathSync(existingPath);
    const canonical = path.resolve(canonicalExisting, ...missingParts);
    if (canonical !== rootPath && !canonical.startsWith(rootPath + path.sep)) {
      throw new FileError('Path symlink berada di luar allowed roots', 400, 'PATH_OUTSIDE_ALLOWED_ROOTS');
    }
    return { abs: canonical, root, rel: path.relative(rootPath, canonical) };
  }
  throw new FileError('Path berada di luar allowed roots', 400, 'PATH_OUTSIDE_ALLOWED_ROOTS');
}

function requireWritable(target) {
  if (target.root.id === 'nginx' || target.abs.startsWith('/etc/')) {
    throw new FileError('Root ini read-only lewat panel. Gunakan sudo di server untuk mengubah konfigurasi sistem.', 403, 'READ_ONLY_ROOT');
  }
  return target;
}

function assertName(name) {
  const value = String(name || '').trim();
  if (!value || value === '.' || value === '..' || value.includes('/') || value.includes('\0') || value.length > 255) {
    throw new FileError('Nama tidak valid', 400, 'INVALID_NAME');
  }
  return value;
}

/* ---------- owner / group names ---------- */
const passwdCache = new Map();
const groupCache = new Map();
function loadIdMaps() {
  try {
    for (const line of fs.readFileSync('/etc/passwd', 'utf8').split('\n')) {
      const [name, , uid] = line.split(':');
      if (name && uid !== undefined) passwdCache.set(Number(uid), name);
    }
  } catch (error) {}
  try {
    for (const line of fs.readFileSync('/etc/group', 'utf8').split('\n')) {
      const [name, , gid] = line.split(':');
      if (name && gid !== undefined) groupCache.set(Number(gid), name);
    }
  } catch (error) {}
}
loadIdMaps();
function ownerName(uid) { return passwdCache.get(Number(uid)) || String(uid); }
function groupName(gid) { return groupCache.get(Number(gid)) || String(gid); }

function modeString(mode) {
  return (mode & 0o7777).toString(8).padStart(4, '0');
}
function modeSymbolic(mode) {
  const chars = 'rwxrwxrwx';
  let out = '';
  for (let i = 0; i < 9; i++) out += (mode & (1 << (8 - i))) ? chars[i] : '-';
  return out;
}

function isTextFile(filePath, size) {
  if (size > 2 * 1024 * 1024) return false;
  const lower = filePath.toLowerCase();
  const base = path.basename(lower);
  if (base.startsWith('.env') || base === 'dockerfile' || base === '.htaccess' || base === '.gitignore') return true;
  const ext = path.extname(lower);
  if (TEXT_EXT.has(ext)) return true;
  if (IMAGE_EXT.has(ext)) return false;
  if (ARCHIVE_EXT.some((suffix) => lower.endsWith(suffix))) return false;
  try {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(8192);
    const read = fs.readSync(fd, buffer, 0, buffer.length, 0);
    fs.closeSync(fd);
    for (let i = 0; i < read; i++) if (buffer[i] === 0) return false;
    return true;
  } catch (error) {
    return false;
  }
}

function entryInfo(filePath) {
  const stat = fs.lstatSync(filePath);
  const isSymlink = stat.isSymbolicLink();
  let targetStat = stat;
  let linkTarget = '';
  if (isSymlink) {
    try {
      linkTarget = fs.readlinkSync(filePath);
      targetStat = fs.statSync(filePath);
    } catch (error) {}
  }
  const isDirectory = targetStat.isDirectory();
  const ext = path.extname(filePath).toLowerCase();
  return {
    name: path.basename(filePath),
    path: filePath,
    isDirectory,
    isSymlink,
    linkTarget,
    size: isDirectory ? 0 : targetStat.size,
    mtime: targetStat.mtime.toISOString(),
    mode: modeString(stat.mode),
    modeSymbolic: modeSymbolic(stat.mode),
    owner: ownerName(stat.uid),
    group: groupName(stat.gid),
    uid: stat.uid,
    gid: stat.gid,
    isImage: IMAGE_EXT.has(ext),
    isArchive: ARCHIVE_EXT.some((suffix) => filePath.toLowerCase().endsWith(suffix)),
    isText: isDirectory ? false : isTextFile(filePath, targetStat.size),
  };
}

function breadcrumbFor(target) {
  const rootPath = path.resolve(target.root.path);
  const rel = path.relative(rootPath, target.abs);
  const segments = [{ name: target.root.label, path: rootPath }];
  if (rel) {
    let current = rootPath;
    for (const part of rel.split(path.sep)) {
      current = path.join(current, part);
      segments.push({ name: part, path: current });
    }
  }
  return segments;
}

/* ---------- trash ---------- */
async function loadTrash() {
  try {
    const data = JSON.parse(await fsp.readFile(TRASH_INDEX, 'utf8'));
    return Array.isArray(data.items) ? data : { items: [] };
  } catch (error) {
    return { items: [] };
  }
}
async function saveTrash(data) {
  await fsp.mkdir(TRASH_DIR, { recursive: true });
  const tmp = `${TRASH_INDEX}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(data, null, 2));
  await fsp.rename(tmp, TRASH_INDEX);
}

async function moveToTrash(targets) {
  const data = await loadTrash();
  const moved = [];
  for (const target of targets) {
    const id = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const stored = path.join(TRASH_DIR, id);
    try {
      await fsp.rename(target.abs, stored);
    } catch (error) {
      if (error.code !== 'EXDEV') throw error;
      await run('cp', ['-a', target.abs, stored]);
      await fsp.rm(target.abs, { recursive: true, force: true });
    }
    data.items.push({ id, name: path.basename(target.abs), originalPath: target.abs, root: target.root.id, deletedAt: new Date().toISOString(), stored });
    moved.push(id);
  }
  await saveTrash(data);
  return moved;
}

/* ---------- process helper ---------- */
function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout: options.timeout || 10 * 60 * 1000, maxBuffer: 16 * 1024 * 1024, cwd: options.cwd }, (error, stdout, stderr) => {
      if (error) return reject(new FileError(String(stderr || stdout || error.message).trim().slice(0, 2000), 500, 'COMMAND_FAILED'));
      return resolve(String(stdout || ''));
    });
  });
}

/* ---------- routes ---------- */
router.get('/roots', (req, res) => {
  res.json({
    success: true,
    roots: existingRoots().map((root) => ({ id: root.id, label: root.label, path: root.path })),
    home: os.homedir(),
    projectRoot: PROJECT_ROOT,
  });
});

router.get('/list', async (req, res) => {
  try {
    const target = resolveSandboxed(req.query.path || PROJECT_ROOT);
    const stat = await fsp.stat(target.abs);
    if (!stat.isDirectory()) throw new FileError('Bukan direktori', 400);
    const showHidden = req.query.hidden === '1';
    const entries = await fsp.readdir(target.abs, { withFileTypes: true });
    const items = [];
    for (const entry of entries) {
      if (!showHidden && entry.name.startsWith('.')) continue;
      if (entry.name === 'node_modules' && target.root.id === 'project') continue;
      try {
        const info = entryInfo(path.join(target.abs, entry.name));
        info.path = path.join(target.abs, entry.name);
        items.push(info);
      } catch (error) {}
    }
    items.sort((a, b) => (a.isDirectory === b.isDirectory ? a.name.localeCompare(b.name) : a.isDirectory ? -1 : 1));
    res.json({
      success: true,
      path: target.abs,
      root: { id: target.root.id, label: target.root.label, path: target.root.path },
      breadcrumb: breadcrumbFor(target),
      items,
    });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/disk', async (req, res) => {
  try {
    const target = resolveSandboxed(req.query.path || PROJECT_ROOT);
    const stats = await fsp.statfs(target.abs);
    const total = Number(stats.blocks) * Number(stats.bsize);
    const available = Number(stats.bavail) * Number(stats.bsize);
    res.json({ success: true, total, available, used: Math.max(0, total - available) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/tree', async (req, res) => {
  try {
    const target = resolveSandboxed(req.query.path || PROJECT_ROOT);
    const entries = await fsp.readdir(target.abs, { withFileTypes: true });
    const children = entries
      .filter((entry) => entry.isDirectory() && (!entry.name.startsWith('.') || entry.name === '.env') && entry.name !== 'node_modules')
      .map((entry) => ({ name: entry.name, path: path.join(target.abs, entry.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    res.json({ success: true, path: target.abs, children });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/content', async (req, res) => {
  try {
    const target = resolveSandboxed(req.query.path);
    const stat = await fsp.stat(target.abs);
    if (!stat.isFile()) throw new FileError('Bukan file', 400);
    const text = isTextFile(target.abs, stat.size);
    if (!text) {
      return res.json({ success: true, binary: true, size: stat.size, info: entryInfo(target.abs) });
    }
    const content = await fsp.readFile(target.abs, 'utf8');
    res.json({ success: true, binary: false, content, size: stat.size, info: entryInfo(target.abs) });
  } catch (error) {
    sendError(res, error);
  }
});

router.put('/content', requireSameOrigin, async (req, res) => {
  try {
    const target = requireWritable(resolveSandboxed(req.body && req.body.path));
    const content = String((req.body && req.body.content) || '');
    const stat = await fsp.stat(target.abs);
    if (content.length > 4 * 1024 * 1024) throw new FileError('File terlalu besar untuk disimpan lewat editor', 400);
    const tmp = `${target.abs}.npanel-${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fsp.writeFile(tmp, content, { mode: stat.mode & 0o7777 });
    await fsp.chmod(tmp, stat.mode & 0o7777);
    try { await fsp.chown(tmp, stat.uid, stat.gid); } catch (error) {}
    await fsp.rename(tmp, target.abs);
    res.json({ success: true, size: content.length });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/download', async (req, res) => {
  try {
    const target = resolveSandboxed(req.query.path);
    const stat = await fsp.stat(target.abs);
    if (stat.isDirectory()) throw new FileError('Direktori tidak bisa diunduh langsung, kompres dulu', 400);
    res.download(target.abs, path.basename(target.abs));
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/preview', async (req, res) => {
  try {
    const target = resolveSandboxed(req.query.path);
    res.sendFile(target.abs);
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/meta', async (req, res) => {
  try {
    const target = resolveSandboxed(req.query.path);
    res.json({ success: true, info: entryInfo(target.abs) });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/search', async (req, res) => {
  try {
    const target = resolveSandboxed(req.query.path || PROJECT_ROOT);
    const q = String(req.query.q || '').trim();
    const mode = req.query.mode === 'content' ? 'content' : 'name';
    if (!q) return res.json({ success: true, results: [] });
    const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 100));
    if (mode === 'content') {
      try {
        const output = await new Promise((resolve, reject) => {
          execFile('grep', ['-rnI', '-s', '--exclude-dir=node_modules', '--exclude-dir=.git', '--exclude-dir=.npanel_trash', '--exclude-dir=.wwebjs_auth', '--exclude-dir=.wwebjs_cache', '--exclude-dir=venv', '--exclude-dir=.venv', '--exclude-dir=uploads', '--exclude-dir=backups', '--max-count', '200', '-F', '--', q, target.abs], { timeout: 30000, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
            if (error && typeof error.code === 'string') return reject(error);
            return resolve(String(stdout || ''));
          });
        });
        const results = output.split('\n').filter(Boolean).slice(0, limit).map((line) => {
          const match = line.match(/^(.+?):(\d+):(.*)$/);
          return match ? { path: match[1], line: Number(match[2]), text: match[3].slice(0, 240) } : null;
        }).filter(Boolean);
        return res.json({ success: true, results });
      } catch (error) {
        return res.json({ success: true, results: [] });
      }
    }
    const results = [];
    const walk = async (dir, depth) => {
      if (results.length >= limit || depth > 8) return;
      let entries = [];
      try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch (error) { return; }
      for (const entry of entries) {
        if (results.length >= limit) return;
        if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) await walk(full, depth + 1);
        else if (entry.name.toLowerCase().includes(q.toLowerCase())) {
          try {
            const stat = await fsp.stat(full);
            results.push({ path: full, name: entry.name, size: stat.size, mtime: stat.mtime.toISOString() });
          } catch (error) {}
        }
      }
    };
    await walk(target.abs, 0);
    res.json({ success: true, results });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/mkdir', requireSameOrigin, async (req, res) => {
  try {
    const target = requireWritable(resolveSandboxed(req.body && req.body.path));
    const dir = path.join(target.abs, assertName(req.body && req.body.name));
    await fsp.mkdir(dir, { recursive: false });
    res.status(201).json({ success: true, path: dir });
  } catch (error) {
    if (error.code === 'EEXIST') return sendError(res, new FileError('Sudah ada', 409, 'EEXIST'));
    sendError(res, error);
  }
});

router.post('/newfile', requireSameOrigin, async (req, res) => {
  try {
    const target = requireWritable(resolveSandboxed(req.body && req.body.path));
    const file = path.join(target.abs, assertName(req.body && req.body.name));
    await fsp.writeFile(file, '', { flag: 'wx', mode: 0o644 });
    res.status(201).json({ success: true, path: file });
  } catch (error) {
    if (error.code === 'EEXIST') return sendError(res, new FileError('Sudah ada', 409, 'EEXIST'));
    sendError(res, error);
  }
});

router.post('/rename', requireSameOrigin, async (req, res) => {
  try {
    const target = requireWritable(resolveSandboxed(req.body && req.body.path));
    const next = path.join(path.dirname(target.abs), assertName(req.body && req.body.name));
    await fsp.rename(target.abs, next);
    res.json({ success: true, path: next });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/copy', requireSameOrigin, async (req, res) => {
  try {
    const dest = requireWritable(resolveSandboxed(req.body && req.body.dest));
    const paths = Array.isArray(req.body && req.body.paths) ? req.body.paths : [];
    if (!paths.length) throw new FileError('Tidak ada item yang dipilih', 400);
    for (const item of paths) {
      const target = resolveSandboxed(item);
      let copyName = path.basename(target.abs);
      if (path.dirname(target.abs) === dest.abs) {
        const ext = path.extname(copyName);
        copyName = copyName.slice(0, copyName.length - ext.length) + '.copy' + ext;
      }
      await run('cp', ['-a', target.abs, path.join(dest.abs, copyName)]);
    }
    res.json({ success: true });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/move', requireSameOrigin, async (req, res) => {
  try {
    const dest = requireWritable(resolveSandboxed(req.body && req.body.dest));
    const paths = Array.isArray(req.body && req.body.paths) ? req.body.paths : [];
    if (!paths.length) throw new FileError('Tidak ada item yang dipilih', 400);
    for (const item of paths) {
      const target = requireWritable(resolveSandboxed(item));
      const next = path.join(dest.abs, path.basename(target.abs));
      if (next.startsWith(target.abs + path.sep)) throw new FileError('Tidak bisa memindahkan folder ke dalam dirinya sendiri', 400);
      try {
        await fsp.rename(target.abs, next);
      } catch (error) {
        if (error.code !== 'EXDEV') throw error;
        await run('cp', ['-a', target.abs, next]);
        await fsp.rm(target.abs, { recursive: true, force: true });
      }
    }
    res.json({ success: true });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/delete', requireSameOrigin, async (req, res) => {
  try {
    const paths = Array.isArray(req.body && req.body.paths) ? req.body.paths : [];
    if (!paths.length) throw new FileError('Tidak ada item yang dipilih', 400);
    const permanent = !!(req.body && req.body.permanent);
    const targets = paths.map((item) => requireWritable(resolveSandboxed(item)));
    if (permanent) {
      for (const target of targets) await fsp.rm(target.abs, { recursive: true, force: true });
      return res.json({ success: true, permanent: true });
    }
    const ids = await moveToTrash(targets);
    res.json({ success: true, trashed: ids });
  } catch (error) {
    sendError(res, error);
  }
});

router.get('/trash', async (req, res) => {
  try {
    const data = await loadTrash();
    res.json({ success: true, items: data.items });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/trash/restore', requireSameOrigin, async (req, res) => {
  try {
    const data = await loadTrash();
    const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids : [req.body && req.body.id].filter(Boolean);
    const restored = [];
    for (const id of ids) {
      const item = data.items.find((entry) => entry.id === id);
      if (!item) continue;
      const dest = path.resolve(item.originalPath);
      const root = existingRoots().find((entry) => dest === entry.path || dest.startsWith(entry.path + path.sep));
      if (!root || root.id === 'nginx') continue;
      await fsp.mkdir(path.dirname(dest), { recursive: true });
      try {
        await fsp.rename(item.stored, dest);
      } catch (error) {
        if (error.code !== 'EXDEV') throw error;
        await run('cp', ['-a', item.stored, dest]);
        await fsp.rm(item.stored, { recursive: true, force: true });
      }
      data.items = data.items.filter((entry) => entry.id !== id);
      restored.push(dest);
    }
    await saveTrash(data);
    res.json({ success: true, restored });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/trash/empty', requireSameOrigin, async (req, res) => {
  try {
    const data = await loadTrash();
    for (const item of data.items) await fsp.rm(item.stored, { recursive: true, force: true }).catch(() => {});
    await saveTrash({ items: [] });
    res.json({ success: true });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/upload', requireSameOrigin, upload.array('files', 40), async (req, res) => {
  const files = req.files || [];
  try {
    const dest = requireWritable(resolveSandboxed(req.body && req.body.path));
    if (!files.length) throw new FileError('Tidak ada file yang diunggah', 400);
    const overwrite = String(req.body && req.body.overwrite) === '1';
    const saved = [];
    for (const file of files) {
      const name = assertName(path.basename(file.originalname || 'upload.bin'));
      const target = path.join(dest.abs, name);
      if (!overwrite && fs.existsSync(target)) {
        await fsp.rm(file.path, { force: true });
        continue;
      }
      await fsp.rename(file.path, target).catch(async (error) => {
        if (error.code !== 'EXDEV') throw error;
        await run('cp', ['-a', file.path, target]);
        await fsp.rm(file.path, { force: true });
      });
      saved.push(name);
    }
    res.status(201).json({ success: true, files: saved });
  } catch (error) {
    for (const file of files) await fsp.rm(file.path, { force: true }).catch(() => {});
    sendError(res, error);
  }
});

router.post('/chmod', requireSameOrigin, async (req, res) => {
  try {
    const target = requireWritable(resolveSandboxed(req.body && req.body.path));
    const modeText = String((req.body && req.body.mode) || '').trim();
    if (!/^[0-7]{3,4}$/.test(modeText)) throw new FileError('Mode CHMOD tidak valid (contoh 0755)', 400);
    const mode = parseInt(modeText, 8);
    const recursive = !!(req.body && req.body.recursive);
    await fsp.chmod(target.abs, mode);
    if (recursive) {
      const stat = await fsp.stat(target.abs);
      if (stat.isDirectory()) {
        const entries = await fsp.readdir(target.abs, { withFileTypes: true, recursive: true });
        for (const entry of entries) {
          try { await fsp.chmod(path.join(entry.parentPath || target.abs, entry.name), mode); } catch (error) {}
        }
      }
    }
    res.json({ success: true, mode: modeText });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/compress', requireSameOrigin, async (req, res) => {
  try {
    const dest = requireWritable(resolveSandboxed(req.body && req.body.dest));
    const paths = Array.isArray(req.body && req.body.paths) ? req.body.paths : [];
    if (!paths.length) throw new FileError('Tidak ada item yang dipilih', 400);
    const format = ['tar.gz', 'tar.zst'].includes(req.body && req.body.format) ? req.body.format : 'tar.gz';
    const baseName = String((req.body && req.body.name) || `archive-${Date.now()}`).replace(/[^A-Za-z0-9._-]/g, '-');
    const archiveName = baseName.endsWith(`.${format}`) ? baseName : `${baseName}.${format}`;
    const archivePath = path.join(dest.abs, archiveName);
    if (format === 'tar.zst') await run('tar', ['--zstd', '-cf', archivePath, '-C', '/', ...paths.map((item) => resolveSandboxed(item).abs.replace(/^\//, ''))]);
    else await run('tar', ['-czf', archivePath, '-C', '/', ...paths.map((item) => resolveSandboxed(item).abs.replace(/^\//, ''))]);
    res.status(201).json({ success: true, path: archivePath, name: archiveName });
  } catch (error) {
    sendError(res, error);
  }
});

router.post('/extract', requireSameOrigin, async (req, res) => {
  try {
    const source = resolveSandboxed(req.body && req.body.path);
    const dest = requireWritable(resolveSandboxed(req.body && req.body.dest));
    const lower = source.abs.toLowerCase();
    await fsp.mkdir(dest.abs, { recursive: true });
    if (lower.endsWith('.zip')) throw new FileError('Ekstraksi ZIP belum didukung di server ini (unzip tidak tersedia). Gunakan tar.gz / tar.zst.', 400);
    if (lower.endsWith('.tar.zst')) await run('tar', ['--zstd', '-xf', source.abs, '-C', dest.abs]);
    else if (lower.endsWith('.tar.gz') || lower.endsWith('.tgz')) await run('tar', ['-xzf', source.abs, '-C', dest.abs]);
    else if (lower.endsWith('.tar')) await run('tar', ['-xf', source.abs, '-C', dest.abs]);
    else throw new FileError('Format arsip tidak dikenal', 400);
    res.json({ success: true, dest: dest.abs });
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
