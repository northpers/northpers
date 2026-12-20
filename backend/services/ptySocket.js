const jwt = require('jsonwebtoken');
const db = require('../config/db');
const pty = require('./ptyService');
const { isPrivateIpAddress } = require('../utils/network');

const JWT_SECRET = process.env.JWT_SECRET;

function getCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  const m = String(cookieHeader).match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}

async function verifyAdmin(socket) {
  try {
    const ip = socket.handshake.address || '';
    if (!isPrivateIpAddress(ip)) return null;
    const token = socket.handshake.auth?.token || getCookie(socket.handshake.headers.cookie, 'nl_jwt');
    if (!token) return null;
    const decoded = jwt.verify(token, JWT_SECRET);
    const [users] = await db.execute('SELECT id, username, role, auth_version FROM user_northline WHERE id=?', [decoded.id]);
    if (!users.length || users[0].role !== 'admin') return null;
    if (decoded.auth_version !== undefined && String(decoded.auth_version) !== String(users[0].auth_version ?? 0)) return null;
    return users[0];
  } catch {
    return null;
  }
}

function attach(io) {
  const nsp = io.of('/admin-pty');
  nsp.on('connection', async (socket) => {
    const admin = await verifyAdmin(socket);
    if (!admin) {
      console.warn('[PTY] unauthorized', socket.handshake.address);
      socket.emit('pty-exit', { message: 'Unauthorized' });
      socket.disconnect(true);
      return;
    }
    console.log('[PTY] connected', admin.username || admin.id);

    let legacySid = null;
    const attached = new Map(); // sessionId -> { onData, onExit }

    function detachSession(sessionId) {
      const key = String(sessionId);
      const listeners = attached.get(key);
      if (!listeners) return;
      const sess = pty.get(key);
      if (sess) {
        sess.emitter.off('data', listeners.onData);
        sess.emitter.off('exit', listeners.onExit);
        sess.emitter.off('label', listeners.onLabel);
      }
      attached.delete(key);
    }

    function attachSession(sess, { replayHistory = true } = {}) {
      const key = String(sess.id);
      if (attached.has(key)) return;
      const onData = (text) => socket.emit('pty-session-data', { sessionId: key, data: text });
      const onExit = (code) => {
        socket.emit('pty-session-exit', { sessionId: key, code });
        attached.delete(key);
      };
      const onLabel = (label) => socket.emit('pty-session-label', { sessionId: key, label });
      sess.emitter.on('data', onData);
      sess.emitter.on('exit', onExit);
      sess.emitter.on('label', onLabel);
      attached.set(key, { onData, onExit, onLabel });
      if (replayHistory && sess.buf) {
        socket.emit('pty-session-history', { sessionId: key, data: sess.buf });
      }
    }

    socket.on('pty-list', () => {
      socket.emit('pty-session-list', { sessions: pty.listSessions() });
    });

    socket.on('pty-create', (payload = {}) => {
      const { cwd, cols, rows, label, labelManual, multi, shell, shellArgs, env } = payload || {};
      if (multi) {
        const sess = pty.createSession({ cwd, cols, rows, label, labelManual, shell, shellArgs, env, persistent: true });
        attachSession(sess, { replayHistory: false });
        socket.emit('pty-session-created', {
          session: {
            id: sess.id,
            label: sess.label,
            labelManual: sess.labelManual,
            shell: sess.shell || 'bash',
            cwd: sess.cwd,
            pid: sess.proc.pid || null,
            user: sess.user,
            createdAt: sess.createdAt,
          },
        });
        return;
      }

      // Legacy single-session mode (File Manager integrated terminal)
      if (legacySid) {
        detachSession(legacySid);
        pty.kill(legacySid);
        legacySid = null;
      }
      const sess = pty.createSession({ cwd, cols, rows, persistent: false });
      legacySid = sess.id;
      const onData = (text) => socket.emit('pty-data', text);
      const onExit = (code) => {
        socket.emit('pty-exit', { code });
        if (legacySid === sess.id) legacySid = null;
        attached.delete(`legacy:${sess.id}`);
      };
      sess.emitter.on('data', onData);
      sess.emitter.on('exit', onExit);
      attached.set(`legacy:${sess.id}`, { onData, onExit });
      socket.emit('pty-ready', { id: legacySid });
    });

    socket.on('pty-attach', ({ sessionId, cols, rows } = {}) => {
      const sess = pty.get(sessionId);
      if (!sess) {
        socket.emit('pty-session-exit', { sessionId: String(sessionId), code: -1, missing: true });
        return;
      }
      // A re-attach happens whenever np-screen re-mounts a terminal view
      // (menu switch, split toggle, reconnect). Drop the old listener first so
      // the fresh xterm instance receives the buffered history again.
      detachSession(sessionId);
      attachSession(sess, { replayHistory: true });
      if (cols && rows) pty.resize(sess.id, cols, rows);
    });

    socket.on('pty-input', (payload) => {
      if (payload && typeof payload === 'object' && payload.sessionId) {
        pty.write(payload.sessionId, payload.data || '');
      } else if (legacySid) {
        pty.write(legacySid, payload);
      }
    });

    socket.on('pty-resize', (payload = {}) => {
      const { sessionId, cols, rows } = payload || {};
      if (sessionId) pty.resize(sessionId, cols, rows);
      else if (legacySid) pty.resize(legacySid, cols, rows);
    });

    socket.on('pty-close', ({ sessionId } = {}) => {
      if (!sessionId) return;
      detachSession(sessionId);
      pty.kill(sessionId);
      socket.emit('pty-session-list', { sessions: pty.listSessions() });
    });

    socket.on('pty-rename', ({ sessionId, label, manual = true } = {}) => {
      const cleanLabel = String(label || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!sessionId || !cleanLabel) return;
      pty.renameSession(sessionId, cleanLabel, manual === true);
    });

    socket.on('disconnect', () => {
      for (const key of [...attached.keys()]) {
        if (key.startsWith('legacy:')) {
          const id = key.slice(7);
          const l = attached.get(key);
          const sess = pty.get(id);
          if (sess && l) {
            sess.emitter.off('data', l.onData);
            sess.emitter.off('exit', l.onExit);
            sess.emitter.off('label', l.onLabel);
          }
          attached.delete(key);
        } else {
          detachSession(key);
        }
      }
      if (legacySid) {
        pty.kill(legacySid);
        legacySid = null;
      }
    });
  });
}

module.exports = { attach };
