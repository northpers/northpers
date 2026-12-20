'use strict';

function hostnameOf(value) {
  const text = String(value || '').trim();
  try {
    return new URL(/^[a-z]+:\/\//i.test(text) ? text : `http://${text}`).hostname.toLowerCase();
  } catch (error) {
    return text.split(':')[0].replace(/^\[|\]$/g, '').toLowerCase();
  }
}

function allowedOrigins() {
  return String(process.env.NPANEL_ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function reject(res, message) {
  return res.status(403).json({ success: false, message, code: 'SAME_ORIGIN_REQUIRED' });
}

function trustedProxyRequest(req) {
  const trustProxy = req.app && req.app.get('trust proxy fn');
  const remoteAddress = req.socket && req.socket.remoteAddress;
  return typeof trustProxy === 'function' && Boolean(remoteAddress) && trustProxy(remoteAddress, 0);
}

function requireSameOrigin(req, res, next) {
  const origin = req.get('origin');
  let requestHost = req.get('host');
  let requestProtocol = req.protocol;
  if (trustedProxyRequest(req)) {
    const forwardedHost = String(req.get('x-forwarded-host') || '').split(',')[0].trim();
    const forwardedProtocol = String(req.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
    if (forwardedHost) requestHost = forwardedHost;
    if (forwardedProtocol === 'http' || forwardedProtocol === 'https') requestProtocol = forwardedProtocol;
  }
  if (!origin || !requestHost) return reject(res, 'A same-origin request is required');

  try {
    const originUrl = new URL(origin);
    const requestOrigin = new URL(`${requestProtocol}://${requestHost}`).origin;
    if (originUrl.origin === requestOrigin) return next();

    const allowed = allowedOrigins().some((entry) => {
      try {
        return new URL(entry).origin === originUrl.origin;
      } catch (error) {
        return entry.replace(/\/+$/, '') === origin.replace(/\/+$/, '');
      }
    });
    if (allowed) return next();
    // Browsers set this forbidden request header themselves. It safely covers
    // same-origin browser calls when a reverse proxy rewrites Host or scheme.
    if (req.get('sec-fetch-site') === 'same-origin') return next();
    return reject(res, 'Cross-origin request rejected');
  } catch (error) {
    return reject(res, 'Invalid request origin');
  }
}

module.exports = { requireSameOrigin, hostnameOf };
