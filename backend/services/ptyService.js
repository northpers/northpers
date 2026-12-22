const { spawn } = require('child_process');
const { EventEmitter } = require('events');
const { StringDecoder } = require('string_decoder');
const path = require('path');
const fs = require('fs');
const os = require('os');
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

const sessions = new Map(); // id -> { id, label, cwd, proc, emitter, buf, createdAt, persistent }
let nextId = 1;
const MAX_BUF_CHARS = 48000;

function detectRunningApp(pid) {
  if (process.platform !== 'linux') return '';
  let entries;
  try { entries = fs.readdirSync('/proc').filter((name) => /^\d+$/.test(name)); } catch { return ''; }
  const children = new Map();
  const commands = new Map();
  entries.forEach((entry) => {
    try {
      const base = `/proc/${entry}`;
      const status = fs.readFileSync(`${base}/status`, 'utf8');
      const parentMatch = status.match(/^PPid:\s*(\d+)/m);
      if (!parentMatch) return;
      const parent = parentMatch[1];
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent).push(entry);
      const cmd = fs.readFileSync(`${base}/cmdline`).toString().replace(/\0/g, ' ');
      const comm = fs.readFileSync(`${base}/comm`, 'utf8').trim();
      commands.set(entry, `${comm} ${cmd}`.toLowerCase());
    } catch {}
  });
  const stack = [String(pid)];
  const descendants = [];
  while (stack.length) {
    const parent = stack.pop();
    (children.get(parent) || []).forEach((child) => {
      descendants.push(child);
      stack.push(child);
    });
  }
  const labels = [
    [/opencode|opencode-ai/, 'OpenCode'],
    [/claude-code|@anthropic-ai\/claude/, 'Claude Code'],
    [/(^|[\s/])codex([\s/]|$)|@openai\/codex/, 'Codex'],
    [/@google\/gemini-cli|(^|[\s/])gemini([\s/]|$)/, 'Gemini'],
    [/(^|[\s/])aider([\s/]|$)/, 'Aider'],
    [/(^|[\s/])goose([\s/]|$)/, 'Goose'],
    [/(^|[\s/])openai([\s/]|$)/, 'OpenAI'],
  ];
  for (let i = descendants.length - 1; i >= 0; i -= 1) {
    const command = commands.get(descendants[i]) || '';
    const found = labels.find(([pattern]) => pattern.test(command));
    if (found) return found[1];
  }
  return '';
}

const appDetectionTimer = setInterval(() => {
  sessions.forEach((sess) => {
    if (!sess.persistent || sess.labelManual) return;
    const label = detectRunningApp(sess.proc.pid);
    if (label && label !== sess.label) {
      sess.label = label;
      sess.emitter.emit('label', label);
    }
  });
}, 1500);
if (typeof appDetectionTimer.unref === 'function') appDetectionTimer.unref();

function appendBuffer(sess, text) {
  if (!text) return;
  sess.buf += text;
  if (sess.buf.length > MAX_BUF_CHARS) {
    sess.buf = sess.buf.slice(sess.buf.length - MAX_BUF_CHARS);
  }
}

function createSession({ cwd, cols, rows, shell, shellArgs, env: envExtra, label, labelManual, persistent } = {}) {
  const id = String(nextId++);
  const sh = shell || (fs.existsSync('/bin/bash') ? '/bin/bash' : (process.env.SHELL || '/bin/sh'));
  const shArgs = Array.isArray(shellArgs) ? shellArgs.map(String) : ['-l'];
  const dir = cwd && fs.existsSync(cwd) ? cwd : PROJECT_ROOT;
  const py = `import os,pty,select,sys,fcntl,struct,termios; os.chdir(${JSON.stringify(dir)}); pid,fd=pty.fork()
if pid==0:
 os.execvp(${JSON.stringify(sh)},[${JSON.stringify(sh)}]+${JSON.stringify(shArgs)})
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
  if (envExtra && typeof envExtra === 'object') {
    for (const [key, value] of Object.entries(envExtra)) {
      if (/^[A-Z][A-Z0-9_]{1,60}$/.test(key) && typeof value === 'string' && value.length <= 4096) env[key] = value;
    }
  }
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
    labelManual: typeof labelManual === 'boolean' ? labelManual : Boolean(label),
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
      labelManual: s.labelManual,
      shell: s.shell || 'bash',
      cwd: s.cwd,
      pid: s.proc.pid || null,
      user: s.user,
      createdAt: s.createdAt,
    }));
}

function renameSession(id, label, manual = true) {
  const s = sessions.get(String(id));
  if (!s) return false;
  s.label = String(label);
  s.labelManual = manual;
  s.emitter.emit('label', s.label);
  return true;
}

module.exports = { createSession, write, resize, kill, get, listSessions, renameSession };
