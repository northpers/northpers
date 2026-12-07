'use strict';

/**
 * Northpers NPanel Gitcorn service.
 *
 * GitHub account integration (Personal Access Token), SSH deploy keys,
 * repository clone, pull/push, post-deploy scripts, webhook auto-deploy,
 * commit history, and one-click rollback.
 *
 * All git / ssh operations are executed as the server user. This service is
 * admin-only (see routes/adminNPanel.js) and is intended for a localhost panel.
 */

const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile, spawn } = require('child_process');
const { promisify } = require('util');
const db = require('../config/db');

const execFileP = promisify(execFile);

const HOME_DIR = os.homedir();
const SSH_DIR = path.join(HOME_DIR, '.ssh');
const SSH_KEY_PATH = path.join(SSH_DIR, 'gitcorn_ed25519');
const SSH_PUB_PATH = SSH_KEY_PATH + '.pub';
const GITHUB_API = 'https://api.github.com';
const MAX_LOG_BYTES = 200000;
const MAX_JOBS = 60;
const DEPLOY_TIMEOUT = 15 * 60 * 1000;
const GIT_TIMEOUT = 10 * 60 * 1000;

const jobs = new Map();
let tablesReady = null;

function httpError(statusCode, message, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (code) error.code = code;
  return error;
}

function nowMs() {
  return Date.now();
}

/* ------------------------------------------------------------------ */
/* Encryption helpers (AES-256-GCM)                                    */
/* ------------------------------------------------------------------ */

function encryptionKey() {
  const secret = process.env.GITCORN_SECRET || process.env.JWT_SECRET || 'northpers-gitcorn-secret';
  return crypto.scryptSync(String(secret), 'northpers-gitcorn-v1', 32);
}

function encryptText(plain) {
  if (plain === undefined || plain === null) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('hex'), tag.toString('hex'), enc.toString('hex')].join(':');
}

function decryptText(payload) {
  if (!payload) return '';
  const parts = String(payload).split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') return '';
  try {
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const data = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

/* ------------------------------------------------------------------ */
/* Database                                                            */
/* ------------------------------------------------------------------ */

async function ensureTables() {
  if (tablesReady) return tablesReady;
  tablesReady = (async () => {
    await db.execute(`CREATE TABLE IF NOT EXISTS npanel_git_accounts (
      id INT UNSIGNED NOT NULL DEFAULT 1,
      provider VARCHAR(20) NOT NULL DEFAULT 'github',
      login VARCHAR(191) NOT NULL DEFAULT '',
      avatar_url VARCHAR(600) NULL,
      scopes VARCHAR(600) NULL,
      token_enc TEXT NULL,
      repo_count INT NOT NULL DEFAULT 0,
      connected_at DATETIME NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await db.execute(`CREATE TABLE IF NOT EXISTS npanel_git_repositories (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      account_id INT UNSIGNED NOT NULL DEFAULT 1,
      github_id BIGINT NULL,
      full_name VARCHAR(255) NOT NULL,
      owner VARCHAR(191) NOT NULL DEFAULT '',
      name VARCHAR(191) NOT NULL DEFAULT '',
      private TINYINT(1) NOT NULL DEFAULT 0,
      html_url VARCHAR(600) NULL,
      clone_url VARCHAR(600) NULL,
      ssh_url VARCHAR(600) NULL,
      default_branch VARCHAR(191) NOT NULL DEFAULT 'main',
      branch VARCHAR(191) NOT NULL DEFAULT 'main',
      local_path VARCHAR(600) NOT NULL,
      auto_deploy TINYINT(1) NOT NULL DEFAULT 1,
      deploy_script TEXT NULL,
      webhook_id VARCHAR(64) NULL,
      webhook_secret VARCHAR(128) NULL,
      pinned_commit VARCHAR(64) NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_git_local_path (local_path),
      KEY idx_git_full_name (full_name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await db.execute(`CREATE TABLE IF NOT EXISTS npanel_git_logs (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      repo_id BIGINT UNSIGNED NULL,
      action VARCHAR(64) NOT NULL,
      status ENUM('running','success','failed') NOT NULL DEFAULT 'success',
      message VARCHAR(600) NULL,
      output MEDIUMTEXT NULL,
      duration_ms INT NULL,
      source VARCHAR(32) NOT NULL DEFAULT 'manual',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_git_logs_repo (repo_id, created_at),
      KEY idx_git_logs_created (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  })().catch((error) => {
    tablesReady = null;
    throw error;
  });
  return tablesReady;
}

async function getAccountRow() {
  await ensureTables();
  const [rows] = await db.execute('SELECT * FROM npanel_git_accounts WHERE id = 1 LIMIT 1');
  return rows[0] || null;
}

async function saveAccount({ login, avatarUrl, scopes, token, repoCount }) {
  await ensureTables();
  await db.execute(
    `INSERT INTO npanel_git_accounts (id, provider, login, avatar_url, scopes, token_enc, repo_count, connected_at)
     VALUES (1, 'github', ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON DUPLICATE KEY UPDATE
       login = VALUES(login), avatar_url = VALUES(avatar_url), scopes = VALUES(scopes),
       token_enc = VALUES(token_enc), repo_count = VALUES(repo_count),
       connected_at = CURRENT_TIMESTAMP`,
    [login || '', avatarUrl || null, scopes || null, encryptText(token), Number(repoCount) || 0],
  );
}

async function getToken() {
  const row = await getAccountRow();
  if (!row) return '';
  return decryptText(row.token_enc);
}

async function accountPublic() {
  const row = await getAccountRow();
  if (!row || !row.token_enc) {
    return { connected: false };
  }
  return {
    connected: true,
    login: row.login,
    avatarUrl: row.avatar_url,
    scopes: row.scopes,
    repoCount: row.repo_count,
    connectedAt: row.connected_at,
  };
}

async function getRepoRow(id) {
  await ensureTables();
  const repoId = Number(id);
  if (!Number.isSafeInteger(repoId) || repoId <= 0) throw httpError(400, 'Invalid repository id');
  const [rows] = await db.execute('SELECT * FROM npanel_git_repositories WHERE id = ? LIMIT 1', [repoId]);
  if (!rows.length) throw httpError(404, 'Repository is not managed by Gitcorn');
  return rows[0];
}

/* ------------------------------------------------------------------ */
/* GitHub API                                                          */
/* ------------------------------------------------------------------ */

async function githubRequest(endpoint, options = {}) {
  const token = options.token || (await getToken());
  if (!token) throw httpError(401, 'GitHub account is not connected', 'GITCORN_NO_GITHUB');
  const url = endpoint.startsWith('http') ? endpoint : GITHUB_API + endpoint;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: 'Bearer ' + token,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Northpers-Gitcorn',
  };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (error) {
    throw httpError(502, 'Tidak dapat menghubungi GitHub API: ' + error.message, 'GITCORN_GITHUB_NETWORK');
  }
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message = (data && data.message) ? data.message : `GitHub API error (${response.status})`;
    const error = httpError(response.status === 401 ? 401 : 502, message, 'GITCORN_GITHUB_ERROR');
    error.githubStatus = response.status;
    throw error;
  }
  return data;
}

async function listGithubRepos(query, tokenOverride) {
  const token = tokenOverride || (await getToken());
  if (!token) throw httpError(401, 'GitHub account is not connected', 'GITCORN_NO_GITHUB');
  const repos = [];
  for (let page = 1; page <= 3; page += 1) {
    const batch = await githubRequest(`/user/repos?per_page=100&page=${page}&sort=updated&affiliation=owner,collaborator,organization_member`, { token });
    if (!Array.isArray(batch) || !batch.length) break;
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  const needle = String(query || '').trim().toLowerCase();
  const mapped = repos
    .filter((repo) => !needle || String(repo.full_name || '').toLowerCase().includes(needle))
    .map((repo) => ({
      id: repo.id,
      fullName: repo.full_name,
      owner: repo.owner && repo.owner.login,
      name: repo.name,
      private: !!repo.private,
      defaultBranch: repo.default_branch || 'main',
      htmlUrl: repo.html_url,
      cloneUrl: repo.clone_url,
      sshUrl: repo.ssh_url,
      updatedAt: repo.updated_at,
      description: repo.description,
    }));
  return mapped;
}

async function listBranches(fullName) {
  if (!fullName || !/^[\w.-]+\/[\w.-]+$/.test(String(fullName))) {
    throw httpError(400, 'A valid owner/repo name is required');
  }
  const data = await githubRequest(`/repos/${fullName}/branches?per_page=100`);
  return (Array.isArray(data) ? data : []).map((branch) => branch.name);
}

/* ------------------------------------------------------------------ */
/* SSH deploy key                                                      */
/* ------------------------------------------------------------------ */

async function ensureSshKey() {
  await fsp.mkdir(SSH_DIR, { recursive: true, mode: 0o700 });
  try {
    await fsp.access(SSH_KEY_PATH);
  } catch {
    await execFileP('ssh-keygen', ['-t', 'ed25519', '-N', '', '-C', 'northpers-gitcorn', '-f', SSH_KEY_PATH], {
      timeout: 30000,
    });
    try {
      await fsp.chmod(SSH_KEY_PATH, 0o600);
    } catch { /* ignore */ }
  }
  const publicKey = (await fsp.readFile(SSH_PUB_PATH, 'utf8')).trim();
  return { path: SSH_KEY_PATH, publicKey };
}

async function getSshInfo() {
  try {
    await fsp.access(SSH_KEY_PATH);
    await fsp.access(SSH_PUB_PATH);
  } catch {
    return { exists: false, publicKey: '', fingerprint: '' };
  }
  const publicKey = (await fsp.readFile(SSH_PUB_PATH, 'utf8')).trim();
  let fingerprint = '';
  try {
    const { stdout } = await execFileP('ssh-keygen', ['-lf', SSH_PUB_PATH], { timeout: 10000 });
    fingerprint = String(stdout || '').trim();
  } catch { /* ignore */ }
  return { exists: true, publicKey, fingerprint };
}

async function registerSshKeyOnGithub() {
  const token = await getToken();
  if (!token) throw httpError(401, 'GitHub account is not connected', 'GITCORN_NO_GITHUB');
  const { publicKey } = await ensureSshKey();
  const title = 'Northpers Gitcorn @ ' + os.hostname();
  const existing = await githubRequest('/user/keys?per_page=100');
  const isThere = Array.isArray(existing) && existing.some((key) => {
    const keyBody = String(key.key || '').split(' ').slice(0, 2).join(' ');
    return keyBody && publicKey.startsWith(keyBody);
  });
  if (!isThere) {
    await githubRequest('/user/keys', {
      method: 'POST',
      body: { title, key: publicKey, read_only: false },
    });
  }
  return { publicKey, alreadyPresent: isThere };
}

function sshEnv() {
  return 'ssh -i ' + SSH_KEY_PATH + ' -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new';
}

/* ------------------------------------------------------------------ */
/* Git helpers                                                         */
/* ------------------------------------------------------------------ */

function gitEnv(token) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
  env.GIT_SSH_COMMAND = sshEnv();
  if (token) {
    env.GIT_CONFIG_COUNT = '1';
    env.GIT_CONFIG_KEY_0 = 'http.https://github.com/.extraheader';
    env.GIT_CONFIG_VALUE_0 = 'AUTHORIZATION: Bearer ' + token;
  }
  return env;
}

function gitMessage(error) {
  const stderr = String((error && error.stderr) || '').trim();
  const stdout = String((error && error.stdout) || '').trim();
  return stderr || stdout || (error && error.message) || 'git command failed';
}

async function runGit(args, options = {}) {
  try {
    const { stdout, stderr } = await execFileP('git', args, {
      cwd: options.cwd || HOME_DIR,
      env: gitEnv(options.token),
      timeout: options.timeout || GIT_TIMEOUT,
      maxBuffer: 32 * 1024 * 1024,
    });
    return { stdout: String(stdout || ''), stderr: String(stderr || '') };
  } catch (error) {
    const wrapped = httpError(options.statusCode || 500, gitMessage(error), 'GITCORN_GIT_ERROR');
    wrapped.stdout = String(error.stdout || '');
    wrapped.stderr = String(error.stderr || '');
    throw wrapped;
  }
}

function normalizeTargetPath(input) {
  const raw = String(input || '').trim();
  if (!raw) throw httpError(400, 'Target path is required');
  if (!path.isAbsolute(raw)) throw httpError(400, 'Target path must be an absolute path');
  const resolved = path.resolve(raw);
  if (resolved === HOME_DIR) throw httpError(400, 'Target path cannot be the home directory');
  if (!resolved.startsWith(HOME_DIR + path.sep)) {
    throw httpError(400, 'Target path must be inside ' + HOME_DIR);
  }
  return resolved;
}

async function pathExists(target) {
  try {
    await fsp.access(target);
    return true;
  } catch {
    return false;
  }
}

async function isGitRepo(target) {
  try {
    const stat = await fsp.stat(path.join(target, '.git'));
    return stat.isDirectory() || stat.isFile();
  } catch {
    return false;
  }
}

async function localRepoInfo(localPath, branch) {
  const target = String(localPath || '');
  if (!target) return { installed: false, error: 'Missing local path' };
  if (!(await pathExists(target))) return { installed: false, error: 'Directory not found' };
  if (!(await isGitRepo(target))) return { installed: false, error: 'Not a git repository' };
  try {
    const [{ stdout: headOut }, { stdout: branchOut }, { stdout: statusOut }, { stdout: logOut }] = await Promise.all([
      runGit(['-C', target, 'rev-parse', '--short', 'HEAD'], { timeout: 15000 }),
      runGit(['-C', target, 'rev-parse', '--abbrev-ref', 'HEAD'], { timeout: 15000 }),
      runGit(['-C', target, 'status', '--porcelain'], { timeout: 15000 }),
      runGit(['-C', target, 'log', '-1', '--pretty=format:%h%x09%an%x09%at%x09%s'], { timeout: 15000 }),
    ]);
    const parts = logOut.split('\t');
    const info = {
      installed: true,
      head: headOut.trim(),
      branch: branchOut.trim(),
      dirty: statusOut.trim().length > 0,
      dirtyCount: statusOut.trim() ? statusOut.trim().split('\n').length : 0,
      commit: {
        sha: parts[0] || headOut.trim(),
        author: parts[1] || '',
        at: parts[2] ? Number(parts[2]) * 1000 : null,
        subject: parts[3] || '',
      },
      behind: 0,
      ahead: 0,
    };
    try {
      const { stdout: countOut } = await runGit(
        ['-C', target, 'rev-list', '--left-right', '--count', 'HEAD...@{upstream}'],
        { timeout: 15000 },
      );
      const [aheadRaw, behindRaw] = countOut.trim().split(/\s+/);
      info.ahead = Number(aheadRaw) || 0;
      info.behind = Number(behindRaw) || 0;
    } catch { /* no upstream configured */ }
    return info;
  } catch (error) {
    return { installed: true, error: error.message };
  }
}

/* ------------------------------------------------------------------ */
/* Logging                                                             */
/* ------------------------------------------------------------------ */

async function recordLog({ repoId, action, status, message, output, durationMs, source }) {
  try {
    await db.execute(
      `INSERT INTO npanel_git_logs (repo_id, action, status, message, output, duration_ms, source)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        repoId || null,
        String(action || 'action').slice(0, 64),
        status || 'success',
        message ? String(message).slice(0, 600) : null,
        output ? String(output).slice(-MAX_LOG_BYTES) : null,
        Number.isFinite(durationMs) ? Math.round(durationMs) : null,
        String(source || 'manual').slice(0, 32),
      ],
    );
  } catch (error) {
    console.error('[Gitcorn] Failed to record log:', error.message);
  }
}

function pruneJobs() {
  if (jobs.size <= MAX_JOBS) return;
  const sorted = [...jobs.values()].sort((a, b) => a.startedAt - b.startedAt);
  while (sorted.length > MAX_JOBS) {
    const oldest = sorted.shift();
    jobs.delete(oldest.id);
  }
}

function createJob(type, meta = {}) {
  const id = crypto.randomUUID();
  const job = {
    id,
    type,
    status: 'running',
    output: '',
    startedAt: nowMs(),
    finishedAt: null,
    message: '',
    repoId: meta.repoId || null,
    source: meta.source || 'manual',
    action: meta.action || type,
    steps: [],
  };
  jobs.set(id, job);
  pruneJobs();
  return job;
}

function appendJob(job, chunk) {
  if (!job) return;
  job.output += String(chunk || '');
  if (job.output.length > MAX_LOG_BYTES) job.output = job.output.slice(-MAX_LOG_BYTES);
}

async function finishJob(job, status, message) {
  job.status = status;
  job.message = message || '';
  job.finishedAt = nowMs();
  await recordLog({
    repoId: job.repoId,
    action: job.action,
    status,
    message,
    output: job.output,
    durationMs: job.finishedAt - job.startedAt,
    source: job.source,
  });
}

function getJob(id) {
  return jobs.get(String(id || '')) || null;
}

/* ------------------------------------------------------------------ */
/* Deploy script                                                       */
/* ------------------------------------------------------------------ */

function runDeployScript(script, cwd, job) {
  return new Promise((resolve, reject) => {
    const child = spawn('bash', ['-lc', String(script)], {
      cwd,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
      reject(new Error('Deploy script timed out'));
    }, DEPLOY_TIMEOUT);
    if (child.stdout) child.stdout.on('data', (data) => appendJob(job, data.toString()));
    if (child.stderr) child.stderr.on('data', (data) => appendJob(job, data.toString()));
    child.on('error', (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error('Deploy script exited with code ' + code));
    });
  });
}

/* ------------------------------------------------------------------ */
/* Webhook registration                                                */
/* ------------------------------------------------------------------ */

function normalizePublicUrl(value) {
  const raw = String(value || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw httpError(400, 'Public URL for webhooks is invalid');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw httpError(400, 'Public URL must use http or https');
  }
  return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, ''));
}

async function registerWebhook(repoRow, publicUrl) {
  if (!repoRow || !repoRow.full_name) throw httpError(400, 'Repository information is incomplete');
  const base = normalizePublicUrl(publicUrl);
  if (!base) throw httpError(400, 'Public URL is required to register a webhook');
  const secret = repoRow.webhook_secret || crypto.randomBytes(32).toString('hex');
  const payloadUrl = base + '/api/gitcorn/webhook/' + repoRow.id;
  const hook = await githubRequest(`/repos/${repoRow.full_name}/hooks`, {
    method: 'POST',
    body: {
      name: 'web',
      active: true,
      events: ['push'],
      config: { url: payloadUrl, content_type: 'json', secret, insecure_ssl: '0' },
    },
  });
  await db.execute(
    'UPDATE npanel_git_repositories SET webhook_id = ?, webhook_secret = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [hook && hook.id ? String(hook.id) : null, secret, repoRow.id],
  );
  return { webhookId: hook && hook.id ? String(hook.id) : null, url: payloadUrl };
}

async function unregisterWebhook(repoRow) {
  if (!repoRow || !repoRow.webhook_id) {
    await db.execute('UPDATE npanel_git_repositories SET webhook_id = NULL WHERE id = ?', [repoRow.id]);
    return { removed: false };
  }
  try {
    await githubRequest(`/repos/${repoRow.full_name}/hooks/${repoRow.webhook_id}`, { method: 'DELETE' });
  } catch (error) {
    if (error.githubStatus !== 404) throw error;
  }
  await db.execute('UPDATE npanel_git_repositories SET webhook_id = NULL WHERE id = ?', [repoRow.id]);
  return { removed: true };
}

/* ------------------------------------------------------------------ */
/* Clone                                                               */
/* ------------------------------------------------------------------ */

function parseRepoFullNameFromUrl(url) {
  const raw = String(url || '').trim();
  let match = raw.match(/github\.com[:/]+([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i);
  if (match) return { owner: match[1], name: match[2], fullName: match[1] + '/' + match[2] };
  match = raw.match(/[:/]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  if (match) return { owner: match[1], name: match[2], fullName: match[1] + '/' + match[2] };
  return null;
}

async function resolveCloneSource({ fullName, manualUrl, branch, authMode }) {
  if (fullName) {
    const meta = await githubRequest(`/repos/${fullName}`);
    const useSsh = authMode !== 'token';
    const url = useSsh ? (meta.ssh_url || meta.clone_url) : (meta.clone_url || meta.ssh_url);
    return {
      url,
      branch: branch || meta.default_branch || 'main',
      useSsh,
      token: useSsh ? '' : await getToken(),
      meta: {
        githubId: meta.id,
        fullName: meta.full_name,
        owner: meta.owner && meta.owner.login,
        name: meta.name,
        private: !!meta.private,
        htmlUrl: meta.html_url,
        cloneUrl: meta.clone_url,
        sshUrl: meta.ssh_url,
        defaultBranch: meta.default_branch || 'main',
      },
    };
  }
  const raw = String(manualUrl || '').trim();
  if (!raw) throw httpError(400, 'Select a GitHub repository or provide a git URL');
  const parsed = parseRepoFullNameFromUrl(raw);
  const isGithub = /github\.com/i.test(raw);
  const useSsh = authMode !== 'token' && /^git@/i.test(raw);
  return {
    url: raw,
    branch: branch || 'main',
    useSsh,
    token: !useSsh && isGithub && authMode !== 'ssh' ? await getToken() : '',
    meta: {
      githubId: null,
      fullName: parsed ? parsed.fullName : raw,
      owner: parsed ? parsed.owner : '',
      name: parsed ? parsed.name : path.basename(raw).replace(/\.git$/i, ''),
      private: false,
      htmlUrl: parsed && isGithub ? 'https://github.com/' + parsed.fullName : null,
      cloneUrl: raw,
      sshUrl: /^git@/i.test(raw) ? raw : null,
      defaultBranch: branch || 'main',
    },
  };
}

async function startClone(payload = {}) {
  await ensureTables();
  const targetPath = normalizeTargetPath(payload.targetPath);
  if (await pathExists(targetPath)) {
    const stat = await fsp.stat(targetPath);
    if (!stat.isDirectory()) throw httpError(409, 'Target path already exists and is not a directory');
    const entries = await fsp.readdir(targetPath).catch(() => []);
    if (entries.length) throw httpError(409, 'Target directory is not empty: ' + targetPath);
  }
  const source = await resolveCloneSource({
    fullName: payload.fullName,
    manualUrl: payload.manualUrl,
    branch: payload.branch,
    authMode: payload.authMode,
  });
  const job = createJob('clone', { action: 'clone', source: payload.source || 'manual' });
  const autoDeploy = payload.autoDeploy !== false;
  const deployScript = String(payload.deployScript || '').trim();
  const publicUrl = payload.publicUrl;

  (async () => {
    try {
      const cloneArgs = ['clone', '--branch', source.branch, '--single-branch', source.url, targetPath];
      if (source.useSsh) await ensureSshKey();
      appendJob(job, '$ git clone --branch ' + source.branch + ' --single-branch ' + source.url + ' ' + targetPath + '\n');
      await runGit(cloneArgs, { cwd: HOME_DIR, token: source.token });
      appendJob(job, 'Clone complete.\n');

      const [result] = await db.execute(
        `INSERT INTO npanel_git_repositories
          (account_id, github_id, full_name, owner, name, private, html_url, clone_url, ssh_url,
           default_branch, branch, local_path, auto_deploy, deploy_script)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          source.meta.githubId || null,
          source.meta.fullName,
          source.meta.owner || '',
          source.meta.name || '',
          source.meta.private ? 1 : 0,
          source.meta.htmlUrl || null,
          source.meta.cloneUrl || null,
          source.meta.sshUrl || null,
          source.meta.defaultBranch || source.branch,
          source.branch,
          targetPath,
          autoDeploy ? 1 : 0,
          deployScript || null,
        ],
      );
      const repoId = result.insertId;
      job.repoId = repoId;
      appendJob(job, 'Repository registered (# ' + repoId + ').\n');

      if (autoDeploy && /^[\w.-]+\/[\w.-]+$/.test(source.meta.fullName)) {
        try {
          const hook = await registerWebhook(
            { ...source.meta, id: repoId, webhook_secret: null },
            publicUrl,
          );
          appendJob(job, 'Webhook registered: ' + hook.url + '\n');
        } catch (error) {
          appendJob(job, 'Webhook registration failed: ' + error.message + '\n');
        }
      }

      if (deployScript) {
        appendJob(job, '\n$ ' + deployScript + '\n');
        await runDeployScript(deployScript, targetPath, job);
      }
      await finishJob(job, 'success', 'Clone & deploy completed');
    } catch (error) {
      appendJob(job, '\nERROR: ' + error.message + '\n');
      await finishJob(job, 'failed', error.message);
    }
  })();

  return job;
}

/* ------------------------------------------------------------------ */
/* Pull / deploy / push / rollback                                     */
/* ------------------------------------------------------------------ */

async function startPull(repoId, options = {}) {
  const repo = await getRepoRow(repoId);
  if (!(await isGitRepo(repo.local_path))) throw httpError(409, 'Local path is not a git repository');
  const job = createJob('pull', { repoId: repo.id, action: options.deploy ? 'deploy' : 'pull', source: options.source || 'manual' });
  const deployScript = String(repo.deploy_script || '').trim();
  const shouldDeploy = options.deploy !== false && !!deployScript;

  (async () => {
    try {
      const token = await getToken().catch(() => '');
      appendJob(job, '$ git fetch origin ' + repo.branch + '\n');
      await runGit(['-C', repo.local_path, 'fetch', 'origin', repo.branch], { token: token || undefined });
      appendJob(job, '$ git pull --ff-only origin ' + repo.branch + '\n');
      const pull = await runGit(['-C', repo.local_path, 'pull', '--ff-only', 'origin', repo.branch], { token: token || undefined });
      if (pull.stdout) appendJob(job, pull.stdout);
      if (pull.stderr) appendJob(job, pull.stderr);
      await db.execute('UPDATE npanel_git_repositories SET pinned_commit = NULL WHERE id = ?', [repo.id]);

      if (shouldDeploy) {
        appendJob(job, '\n$ ' + deployScript + '\n');
        await runDeployScript(deployScript, repo.local_path, job);
      }
      const info = await localRepoInfo(repo.local_path, repo.branch);
      appendJob(job, '\nHEAD now at ' + (info.head || '?') + '\n');
      await finishJob(job, 'success', shouldDeploy ? 'Pull & deploy completed' : 'Pull completed');
    } catch (error) {
      appendJob(job, '\nERROR: ' + error.message + '\n');
      await finishJob(job, 'failed', error.message);
    }
  })();

  return job;
}

async function startPush(repoId, message) {
  const repo = await getRepoRow(repoId);
  if (!(await isGitRepo(repo.local_path))) throw httpError(409, 'Local path is not a git repository');
  const job = createJob('push', { repoId: repo.id, action: 'push', source: 'manual' });
  const commitMessage = String(message || '').trim() || 'Northpers Gitcorn sync';

  (async () => {
    try {
      const token = await getToken().catch(() => '');
      await runGit(['-C', repo.local_path, 'config', 'user.email', 'gitcorn@northpers.local'], { timeout: 10000 });
      await runGit(['-C', repo.local_path, 'config', 'user.name', 'Northpers Gitcorn'], { timeout: 10000 });
      appendJob(job, '$ git add -A\n');
      await runGit(['-C', repo.local_path, 'add', '-A']);
      const { stdout: statusOut } = await runGit(['-C', repo.local_path, 'status', '--porcelain']);
      if (statusOut.trim()) {
        appendJob(job, '$ git commit -m "' + commitMessage + '"\n');
        await runGit(['-C', repo.local_path, 'commit', '-m', commitMessage]);
      } else {
        appendJob(job, 'No local changes to commit.\n');
      }
      appendJob(job, '$ git push origin ' + repo.branch + '\n');
      const push = await runGit(['-C', repo.local_path, 'push', 'origin', repo.branch], { token: token || undefined });
      if (push.stdout) appendJob(job, push.stdout);
      if (push.stderr) appendJob(job, push.stderr);
      await finishJob(job, 'success', 'Push completed');
    } catch (error) {
      appendJob(job, '\nERROR: ' + error.message + '\n');
      await finishJob(job, 'failed', error.message);
    }
  })();

  return job;
}

function normalizeRemoteUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) throw httpError(400, 'Repository URL is required');
  // Only network git transports. Never allow ext:: / file:// (they can run local commands).
  const isHttps = /^https?:\/\/[^\s]+$/i.test(raw);
  const isSsh = /^(?:ssh:\/\/|git@)[^\s]+$/i.test(raw);
  if (!isHttps && !isSsh) {
    throw httpError(400, 'Only https://, ssh:// or git@ repository URLs are supported');
  }
  if (raw.startsWith('-')) throw httpError(400, 'Invalid repository URL');
  if (isHttps) {
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      throw httpError(400, 'Invalid repository URL');
    }
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
      throw httpError(400, 'Invalid repository URL');
    }
  }
  return raw;
}

function normalizeBranchName(value) {
  const branch = String(value || '').trim();
  if (!branch) throw httpError(400, 'Branch is required');
  if (branch.startsWith('-') || branch.includes('..') || /[\s~^:?*\[\\]/.test(branch)) {
    throw httpError(400, 'Invalid branch name');
  }
  if (!/^[A-Za-z0-9._\/-]{1,191}$/.test(branch)) throw httpError(400, 'Invalid branch name');
  return branch;
}

async function startPushUrl(payload = {}) {
  const localPath = normalizeTargetPath(payload.localPath);
  if (!(await isGitRepo(localPath))) throw httpError(409, 'Local path is not a git repository');
  const remoteUrl = normalizeRemoteUrl(payload.remoteUrl);
  const branch = normalizeBranchName(payload.branch || 'main');
  const commitMessage = String(payload.message || '').trim() || 'Push from Northpers Gitcorn';
  const force = payload.force === true;
  const usesSsh = /^(?:ssh:\/\/|git@)/i.test(remoteUrl);
  if (usesSsh) await ensureSshKey();
  const job = createJob('push', { action: force ? 'push-force' : 'push-url', source: 'manual' });

  (async () => {
    try {
      const token = usesSsh ? '' : await getToken().catch(() => '');
      await runGit(['-C', localPath, 'config', 'user.email', 'gitcorn@northpers.local'], { timeout: 10000 });
      await runGit(['-C', localPath, 'config', 'user.name', 'Northpers Gitcorn'], { timeout: 10000 });
      appendJob(job, '$ git add -A\n');
      await runGit(['-C', localPath, 'add', '-A']);
      const { stdout: statusOut } = await runGit(['-C', localPath, 'status', '--porcelain']);
      if (statusOut.trim()) {
        appendJob(job, '$ git commit -m "' + commitMessage + '"\n');
        await runGit(['-C', localPath, 'commit', '-m', commitMessage]);
      } else {
        appendJob(job, 'No local changes to commit.\n');
      }
      try {
        await runGit(['-C', localPath, 'rev-parse', '--verify', 'HEAD'], { timeout: 10000 });
      } catch {
        appendJob(job, 'Repository has no commits yet, creating an initial commit.\n');
        await runGit(['-C', localPath, 'commit', '--allow-empty', '-m', commitMessage]);
      }
      appendJob(job, '$ git push' + (force ? ' --force' : '') + ' ' + remoteUrl + ' HEAD:refs/heads/' + branch + '\n');
      const push = await runGit(
        ['-C', localPath, 'push', ...(force ? ['--force'] : []), remoteUrl, 'HEAD:refs/heads/' + branch],
        { token: token || undefined },
      );
      if (push.stdout) appendJob(job, push.stdout);
      if (push.stderr) appendJob(job, push.stderr);
      await finishJob(job, 'success', 'Pushed to ' + remoteUrl + ' (' + branch + ')');
    } catch (error) {
      appendJob(job, '\nERROR: ' + error.message + '\n');
      await finishJob(job, 'failed', error.message);
    }
  })();

  return job;
}

async function startRollback(repoId, sha) {
  const repo = await getRepoRow(repoId);
  const targetSha = String(sha || '').trim();
  if (!/^[0-9a-f]{7,40}$/i.test(targetSha)) throw httpError(400, 'A valid commit SHA is required');
  if (!(await isGitRepo(repo.local_path))) throw httpError(409, 'Local path is not a git repository');
  const job = createJob('rollback', { repoId: repo.id, action: 'rollback', source: 'manual' });
  const deployScript = String(repo.deploy_script || '').trim();

  (async () => {
    try {
      appendJob(job, '$ git checkout ' + repo.branch + '\n');
      await runGit(['-C', repo.local_path, 'checkout', repo.branch]);
      appendJob(job, '$ git reset --hard ' + targetSha + '\n');
      const reset = await runGit(['-C', repo.local_path, 'reset', '--hard', targetSha]);
      if (reset.stdout) appendJob(job, reset.stdout);
      if (reset.stderr) appendJob(job, reset.stderr);
      await db.execute('UPDATE npanel_git_repositories SET pinned_commit = ? WHERE id = ?', [targetSha, repo.id]);
      if (deployScript) {
        appendJob(job, '\n$ ' + deployScript + '\n');
        await runDeployScript(deployScript, repo.local_path, job);
      }
      const info = await localRepoInfo(repo.local_path, repo.branch);
      appendJob(job, '\nRolled back to ' + (info.head || targetSha) + '\n');
      await finishJob(job, 'success', 'Rollback to ' + targetSha + ' completed');
    } catch (error) {
      appendJob(job, '\nERROR: ' + error.message + '\n');
      await finishJob(job, 'failed', error.message);
    }
  })();

  return job;
}

async function getHistory(repoId) {
  const repo = await getRepoRow(repoId);
  if (!(await isGitRepo(repo.local_path))) throw httpError(409, 'Local path is not a git repository');
  const { stdout } = await runGit(
    ['-C', repo.local_path, 'log', '-n', '20', '--pretty=format:%H%x1f%h%x1f%an%x1f%ae%x1f%at%x1f%s%x1e'],
    { timeout: 20000 },
  );
  const commits = stdout
    .split('\x1e')
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [full, short, author, email, at, subject] = chunk.split('\x1f');
      return {
        sha: full,
        short,
        author,
        email,
        at: at ? Number(at) * 1000 : null,
        subject,
      };
    });
  const info = await localRepoInfo(repo.local_path, repo.branch);
  return { repo: publicRepo(repo), commits, head: info.head || '', pinnedCommit: repo.pinned_commit || null };
}

/* ------------------------------------------------------------------ */
/* Webhook receiver                                                    */
/* ------------------------------------------------------------------ */

function verifySignature(secret, rawBody, signature) {
  if (!secret || !signature) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

async function handleWebhook(req) {
  const repoId = Number(req.params.repoId);
  if (!Number.isSafeInteger(repoId) || repoId <= 0) {
    return { status: 404, body: { success: false, message: 'Unknown repository' } };
  }
  await ensureTables();
  const [rows] = await db.execute('SELECT * FROM npanel_git_repositories WHERE id = ? LIMIT 1', [repoId]);
  if (!rows.length) {
    return { status: 404, body: { success: false, message: 'Unknown repository' } };
  }
  const repo = rows[0];
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
  if (!verifySignature(repo.webhook_secret, rawBody, req.get('x-hub-signature-256'))) {
    return { status: 401, body: { success: false, message: 'Invalid webhook signature' } };
  }
  const event = String(req.get('x-github-event') || '');
  if (event === 'ping') {
    return { status: 200, body: { success: true, message: 'pong' } };
  }
  if (event !== 'push') {
    return { status: 200, body: { success: true, message: 'Event ignored' } };
  }
  let payload = req.body;
  if (!payload) {
    try { payload = JSON.parse(rawBody.toString('utf8')); } catch { payload = null; }
  }
  const expectedRef = 'refs/heads/' + repo.branch;
  if (!payload || payload.ref !== expectedRef) {
    return { status: 200, body: { success: true, message: 'Ref ignored' } };
  }
  if (!repo.auto_deploy) {
    return { status: 200, body: { success: true, message: 'Auto-deploy disabled' } };
  }
  const job = await startPull(repo.id, { deploy: true, source: 'webhook' });
  return { status: 202, body: { success: true, jobId: job.id } };
}

/* ------------------------------------------------------------------ */
/* Public repository view + status                                     */
/* ------------------------------------------------------------------ */

function publicRepo(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    githubId: row.github_id ? Number(row.github_id) : null,
    fullName: row.full_name,
    owner: row.owner,
    name: row.name,
    private: !!row.private,
    htmlUrl: row.html_url,
    cloneUrl: row.clone_url,
    sshUrl: row.ssh_url,
    defaultBranch: row.default_branch,
    branch: row.branch,
    localPath: row.local_path,
    autoDeploy: !!row.auto_deploy,
    deployScript: row.deploy_script || '',
    webhookId: row.webhook_id || null,
    webhookUrl: row.webhook_secret ? '/api/gitcorn/webhook/' + row.id : null,
    pinnedCommit: row.pinned_commit || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getStatus() {
  await ensureTables();
  const account = await accountPublic();
  const [repoRows] = await db.execute('SELECT * FROM npanel_git_repositories ORDER BY id DESC');
  const repos = await Promise.all(
    repoRows.map(async (row) => ({
      ...publicRepo(row),
      status: await localRepoInfo(row.local_path, row.branch),
    })),
  );
  const [logs] = await db.execute(
    `SELECT id, repo_id, action, status, message, duration_ms, source, created_at
     FROM npanel_git_logs ORDER BY id DESC LIMIT 15`,
  );
  const ssh = await getSshInfo();
  let lastLog = null;
  if (logs.length) {
    const [full] = await db.execute('SELECT output FROM npanel_git_logs WHERE id = ? LIMIT 1', [logs[0].id]);
    lastLog = full.length ? full[0].output : '';
  }
  return {
    account,
    repos,
    logs,
    ssh,
    lastLog,
    homeDir: HOME_DIR,
    publicUrl: process.env.NPANEL_PUBLIC_URL || '',
    gitVersion: await gitVersion(),
  };
}

async function getLog(id) {
  await ensureTables();
  const logId = Number(id);
  if (!Number.isSafeInteger(logId) || logId <= 0) throw httpError(400, 'Invalid log id');
  const [rows] = await db.execute('SELECT * FROM npanel_git_logs WHERE id = ? LIMIT 1', [logId]);
  if (!rows.length) throw httpError(404, 'Log entry not found');
  return rows[0];
}

async function gitVersion() {
  try {
    const { stdout } = await execFileP('git', ['--version'], { timeout: 5000 });
    return String(stdout || '').trim();
  } catch {
    return '';
  }
}

async function updateRepo(repoId, payload = {}) {
  const repo = await getRepoRow(repoId);
  const fields = [];
  const values = [];
  if (payload.branch !== undefined) {
    const branch = String(payload.branch || '').trim();
    if (!branch) throw httpError(400, 'Branch is required');
    fields.push('branch = ?');
    values.push(branch);
  }
  if (payload.deployScript !== undefined) {
    fields.push('deploy_script = ?');
    values.push(String(payload.deployScript || ''));
  }
  if (payload.autoDeploy !== undefined) {
    fields.push('auto_deploy = ?');
    values.push(payload.autoDeploy ? 1 : 0);
  }
  if (fields.length) {
    values.push(repo.id);
    await db.execute(`UPDATE npanel_git_repositories SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, values);
  }
  const updated = await getRepoRow(repo.id);
  return publicRepo(updated);
}

async function removeRepo(repoId) {
  const repo = await getRepoRow(repoId);
  if (repo.webhook_id) {
    try { await unregisterWebhook(repo); } catch { /* ignore */ }
  }
  await db.execute('DELETE FROM npanel_git_repositories WHERE id = ?', [repo.id]);
  return { removed: true };
}

async function enableWebhook(repoId, publicUrl) {
  const repo = await getRepoRow(repoId);
  const result = await registerWebhook(repo, publicUrl);
  return { ...result, repo: publicRepo(await getRepoRow(repo.id)) };
}

async function disableWebhook(repoId) {
  const repo = await getRepoRow(repoId);
  const result = await unregisterWebhook(repo);
  return { ...result, repo: publicRepo(await getRepoRow(repo.id)) };
}

async function connectGithub(token) {
  const raw = String(token || '').trim();
  if (!raw) throw httpError(400, 'GitHub token is required');
  const user = await githubRequest('/user', { token: raw });
  const repos = await listGithubRepos('', raw).catch(() => []);
  await saveAccount({
    login: user && user.login,
    avatarUrl: user && user.avatar_url,
    scopes: '',
    token: raw,
    repoCount: repos.length,
  });
  return { account: await accountPublic(), repoCount: repos.length };
}

async function disconnectGithub() {
  await ensureTables();
  await db.execute('DELETE FROM npanel_git_accounts WHERE id = 1');
  return { disconnected: true };
}

async function syncRepoCount() {
  const repos = await listGithubRepos('');
  await db.execute('UPDATE npanel_git_accounts SET repo_count = ? WHERE id = 1', [repos.length]);
  return repos.length;
}

module.exports = {
  ensureTables,
  getStatus,
  connectGithub,
  disconnectGithub,
  syncRepoCount,
  listGithubRepos,
  listBranches,
  getSshInfo,
  ensureSshKey,
  registerSshKeyOnGithub,
  startClone,
  startPull,
  startPush,
  startPushUrl,
  startRollback,
  getHistory,
  getJob,
  getLog,
  updateRepo,
  removeRepo,
  enableWebhook,
  disableWebhook,
  handleWebhook,
  normalizeTargetPath,
};
