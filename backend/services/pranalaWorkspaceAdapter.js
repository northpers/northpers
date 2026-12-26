'use strict';

const path = require('path');

function workspaceRoot(options) {
  const opts = options || {};
  const configured = opts.workspaceRoot || process.env.PRANALA_WORKSPACE_ROOT || process.cwd();
  return path.resolve(configured);
}

function resolveWorkspacePath(requestedPath, options) {
  const root = workspaceRoot(options);
  const requested = String(requestedPath || '').trim();
  if (!requested) {
    const error = new Error('Path wajib diisi');
    error.statusCode = 400;
    throw error;
  }
  const resolved = path.resolve(root, requested);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    const error = new Error('Path di luar folder kerja ditolak');
    error.statusCode = 403;
    throw error;
  }
  return { root, resolved };
}

function isWithinWorkspace(folder, options) {
  const root = workspaceRoot(options);
  const resolved = path.resolve(String(folder || ''));
  return resolved === root || resolved.startsWith(root + path.sep);
}

module.exports = { workspaceRoot, resolveWorkspacePath, isWithinWorkspace };
