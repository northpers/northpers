const { spawn } = require('child_process');
const { EventEmitter } = require('events');
const { StringDecoder } = require('string_decoder');
const path = require('path');
const fs = require('fs');
const os = require('os');

const sessions = new Map(); // id -> { id, label, cwd, proc, emitter, buf, createdAt, persistent }
let nextId = 1;
const MAX_BUF_CHARS = 48000;

function appendBuffer(sess, text) {
  if (!text) return;
  sess.buf += text;
  if (sess.buf.length > MAX_BUF_CHARS) {
    sess.buf = sess.buf.slice(sess.buf.length - MAX_BUF_CHARS);
  }
}

function createSession({ cwd, cols, rows, shell, label, persistent } = {}) {
  const id = String(nextId++);
  const sh = shell || process.env.SHELL || '/bin/bash';
  const dir = cwd && fs.existsSync(cwd) ? cwd : process.cwd();
  const py = `import os,pty,select,sys,fcntl,struct,termios; os.chdir(${JSON.stringify(dir)}); pid,fd=pty.fork()
if pid==0:
 os.execvp(${JSON.stringify(sh)},[${JSON.stringify(sh)},'-l'])
else:
 import signal,fcntl as F
 def setsize(r,c):
  try: fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', r,c,0,0))
  except: pass
 setsize(${rows || 24},${cols || 80})
 sys.stdout.write('\\x1b]0;PTY\\x07')
 sys.stdout.flush()
 while True:
  r,_,_=select.select([fd,0],[],[],0.05)
  if 0 in r:
   d=os.read(0,4096)
   if not d: break
   if d.startswith(b'__RESIZE__'):
    try:
     _,rr,cc=d.strip().split(b':',2); setsize(int(rr),int(cc))
    except: pass
    continue
   os.write(fd,d)
  if fd in r:
   try: d=os.read(fd,4096)
   except OSError: break
   if not d: break
   os.write(1,d)`;
  const shName = path.basename(sh).toLowerCase();
  const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor' };
  if (shName === 'bash') {
    if (!env.PS1) env.PS1 = '\\u@\\h:\\w \\$ ';
    const osc7 = 'printf "\\033]7;file://%s%s\\007" "${HOSTNAME:-localhost}" "$PWD"';
    env.PROMPT_COMMAND = env.PROMPT_COMMAND ? `${env.PROMPT_COMMAND}; ${osc7}` : osc7;
  }
  const proc = spawn('python3', ['-u', '-c', py], {
    cwd: dir,
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const emitter = new EventEmitter();
  emitter.setMaxListeners(30);
  const sess = {
    id,
    label: label || `bash-${id}`,
    shell: shName || 'bash',
    cwd: dir,
    proc,
    emitter,
    buf: '',
    createdAt: Date.now(),
    persistent: Boolean(persistent),
    user: os.userInfo().username,
  };
  sessions.set(id, sess);

  const stdoutDecoder = new StringDecoder('utf8');
  const stderrDecoder = new StringDecoder('utf8');
  proc.stdout.on('data', (data) => {
    const text = stdoutDecoder.write(data);
    if (text) {
      appendBuffer(sess, text);
      emitter.emit('data', text);
    }
  });
  proc.stderr.on('data', (data) => {
    const text = stderrDecoder.write(data);
    if (text) {
      appendBuffer(sess, text);
      emitter.emit('data', text);
    }
  });
  proc.stdout.on('end', () => {
    const text = stdoutDecoder.end();
    if (text) {
      appendBuffer(sess, text);
      emitter.emit('data', text);
    }
  });
  proc.stderr.on('end', () => {
    const text = stderrDecoder.end();
    if (text) {
      appendBuffer(sess, text);
      emitter.emit('data', text);
    }
  });
  proc.on('exit', (code) => {
    emitter.emit('exit', code);
    sessions.delete(id);
  });
  return sess;
}

function write(id, data) {
  const s = sessions.get(String(id));
  if (!s) return false;
  try {
    s.proc.stdin.write(data);
    return true;
  } catch {
    return false;
  }
}

function resize(id, cols, rows) {
  const s = sessions.get(String(id));
  if (!s) return false;
  try {
    s.proc.stdin.write(`__RESIZE__:${rows}:${cols}\n`);
    return true;
  } catch {
    return false;
  }
}

function kill(id) {
  const s = sessions.get(String(id));
  if (!s) return false;
  try {
    s.proc.kill('SIGTERM');
  } catch {}
  sessions.delete(String(id));
  return true;
}

function get(id) {
  return sessions.get(String(id));
}

function listSessions() {
  return [...sessions.values()]
    .filter((s) => s.persistent)
    .map((s) => ({
      id: s.id,
      label: s.label,
      shell: s.shell || 'bash',
      cwd: s.cwd,
      pid: s.proc.pid || null,
      user: s.user,
      createdAt: s.createdAt,
    }));
}

module.exports = { createSession, write, resize, kill, get, listSessions };
