'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');

function useStub(modulePath, exports) {
  const resolved = require.resolve(modulePath);
  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports,
    children: [],
    paths: [],
  };
}

async function createAttachedSocket(session) {
  useStub('../services/ptyService', {
    get: () => session,
    listSessions: () => [session],
    resize: () => true,
    write: () => true,
    kill: () => true,
    createSession: () => session,
  });
  useStub('../config/db', {
    execute: async () => [[{ id: 1, username: 'admin', role: 'admin', auth_version: 1 }]],
  });
  useStub('jsonwebtoken', {
    verify: () => ({ id: 1, auth_version: 1 }),
  });

  const { attach } = require('../services/ptySocket');
  const nsp = new EventEmitter();
  attach({ of: () => nsp });

  const socket = new EventEmitter();
  socket.handshake = { address: '127.0.0.1', auth: { token: 'test' }, headers: {} };
  socket.sent = [];
  socket.emit = function (event, payload) {
    this.sent.push([event, payload]);
  };
  socket.disconnect = () => {};
  socket.receive = (event, payload) => {
    for (const listener of socket.listeners(event)) listener(payload);
  };

  nsp.emit('connection', socket);
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  return socket;
}

test('re-attaching a session replays buffered PTY history', async () => {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(0);
  const session = {
    id: '1',
    label: 'bash-1',
    cwd: '/tmp',
    proc: { pid: 100 },
    user: 'admin',
    createdAt: Date.now(),
    persistent: true,
    emitter,
    buf: 'last login output\n',
  };

  const socket = await createAttachedSocket(session);
  const countHistory = () => socket.sent.filter(([event]) => event === 'pty-session-history').length;

  socket.receive('pty-attach', { sessionId: '1', cols: 90, rows: 26 });
  assert.equal(countHistory(), 1, 'first attach replays history');
  assert.deepEqual(socket.sent.at(-1), [
    'pty-session-history',
    { sessionId: '1', data: session.buf },
  ]);

  socket.receive('pty-attach', { sessionId: '1', cols: 90, rows: 26 });
  assert.equal(countHistory(), 2, 're-attach after a view remount replays history again');
});
