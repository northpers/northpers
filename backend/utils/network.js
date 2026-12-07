'use strict';

/**
 * Network address helpers shared by the HTTP server, admin auth, and the PTY
 * socket. The admin panel is meant for the local machine and devices on the
 * same LAN, never for the public internet.
 */

function isPrivateIpAddress(value) {
  let ip = String(value || '').trim().toLowerCase();
  if (!ip) return true; // no address info: keep the previous local-only behavior
  ip = ip.replace(/%.*$/, ''); // strip IPv6 zone id
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip === '::1' || ip === '127.0.0.1') return true;
  if (ip.startsWith('127.')) return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  const match = ip.match(/^172\.(\d{1,3})\./);
  if (match && Number(match[1]) >= 16 && Number(match[1]) <= 31) return true;
  if (/^f[cd][0-9a-f]{2}:/.test(ip)) return true; // IPv6 ULA fc00::/7
  if (/^fe[89ab][0-9a-f]:/.test(ip)) return true; // IPv6 link-local fe80::/10
  return false;
}

function isPrivateHostName(hostname) {
  const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.endsWith('.local') || host.endsWith('.lan') || host.endsWith('.home.arpa')) return true;
  return isPrivateIpAddress(host);
}

module.exports = { isPrivateIpAddress, isPrivateHostName };
