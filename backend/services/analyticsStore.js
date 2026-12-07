const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const {
    parseUserAgent,
    generateFingerprint,
    BOT_PATTERNS,
} = require('../middleware/requestLogger');

const JWT_SECRET = process.env.JWT_SECRET;
const MAX_EVENTS_PER_REQUEST = 20;

const EVENT_TYPES = new Set([
    'page_view',
    'ui_click',
    'product_impression',
    'product_click',
    'product_view',
    'checkout_start',
    'add_to_cart',
    'outbound_click',
    'search',
]);

const ALLOWED_QUERY_KEYS = new Set(['product', 'q', 'category', 'page', 'sort', 'filter', 'search']);

const EVENT_COLUMNS = [
    'event_id',
    'event_type',
    'session_id',
    'visitor_fingerprint',
    'actor_type',
    'user_id',
    'page_path',
    'page_title',
    'referrer',
    'target_type',
    'target_id',
    'target_label',
    'target_url',
    'product_source',
    'product_id',
    'product_code',
    'product_name',
    'metadata',
    'ip',
    'user_agent',
    'browser',
    'os',
    'device_type',
    'is_bot',
];

function cleanString(value, maxLength) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength);
}

function cleanNullable(value, maxLength) {
    const cleaned = cleanString(value, maxLength);
    return cleaned || null;
}

function getRequestIp(req) {
    const forwarded = req.headers && req.headers['x-forwarded-for'];
    const raw = forwarded
        ? String(forwarded).split(',')[0].trim()
        : ((req.ip || (req.connection && req.connection.remoteAddress)) || '');
    return raw.replace(/^::ffff:/i, '').slice(0, 45);
}

function getCookie(req, name) {
    const header = (req.headers && req.headers.cookie) || '';
    for (const part of header.split(';')) {
        const item = part.trim();
        if (item.startsWith(name + '=')) {
            try {
                return decodeURIComponent(item.slice(name.length + 1));
            } catch (err) {
                return null;
            }
        }
    }
    return null;
}

function sanitizePagePath(rawPath) {
    let value = cleanString(rawPath, 700);
    if (!value) return '/';

    if (!value.startsWith('/')) {
        try {
            const parsed = new URL(value);
            value = parsed.pathname + parsed.search;
        } catch (err) {
            return '/';
        }
    }

    const hashIndex = value.indexOf('#');
    if (hashIndex !== -1) value = value.slice(0, hashIndex);

    const queryIndex = value.indexOf('?');
    const pathname = (queryIndex === -1 ? value : value.slice(0, queryIndex)).slice(0, 400) || '/';
    let query = '';
    if (queryIndex !== -1) {
        try {
            const source = new URLSearchParams(value.slice(queryIndex + 1));
            const result = new URLSearchParams();
            for (const key of source.keys()) {
                const normalized = key.toLowerCase();
                if (!ALLOWED_QUERY_KEYS.has(normalized)) continue;
                const item = source.get(key);
                if (item) result.set(key, cleanString(item, 120));
            }
            const serialized = result.toString();
            if (serialized) query = '?' + serialized;
        } catch (err) {
            query = '';
        }
    }
    return (pathname + query).slice(0, 512);
}

function isExcludedPath(pagePath) {
    const value = String(pagePath || '').toLowerCase();
    return value.startsWith('/appnorthadmin')
        || value.startsWith('/appnorthauthadmin')
        || value.startsWith('/appnorthdbmanager')
        || value.startsWith('/api/')
        || value.startsWith('/socket.io')
        || value.startsWith('/uploads/');
}

function normalizeEventId(value) {
    const candidate = cleanString(value, 64);
    if (/^[A-Za-z0-9_-]{8,64}$/.test(candidate)) return candidate;
    return crypto.randomUUID();
}

function normalizeSessionId(value, fingerprint) {
    const candidate = cleanString(value, 64);
    if (/^[A-Za-z0-9_-]{8,64}$/.test(candidate)) return candidate;
    return ('fp-' + (fingerprint || crypto.randomUUID().replace(/-/g, ''))).slice(0, 64);
}

function normalizeMetadata(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    try {
        const serialized = JSON.stringify(value);
        if (!serialized || serialized === '{}' || serialized.length > 4000) return null;
        return serialized;
    } catch (err) {
        return null;
    }
}

async function resolveOptionalUser(req) {
    if (!JWT_SECRET) return null;
    const authorization = (req.headers && req.headers.authorization) || '';
    const bearer = authorization.startsWith('Bearer ') ? authorization.slice(7) : null;
    const token = bearer || getCookie(req, 'nl_jwt');
    if (!token) return null;

    let decoded;
    try {
        decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
        return null;
    }

    const userId = Number(decoded && decoded.id);
    if (!Number.isSafeInteger(userId) || userId < 1) return null;

    try {
        const [rows] = await db.execute(
            'SELECT id, username, auth_version FROM user_northline WHERE id = ? LIMIT 1',
            [userId]
        );
        if (!rows.length) return null;
        if (Number(decoded.authVersion || 0) !== Number(rows[0].auth_version || 0)) return null;
        return { id: userId, username: rows[0].username || '' };
    } catch (err) {
        return null;
    }
}

function normalizeEvent(raw, ctx) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const eventType = cleanString(raw.event_type, 32);
    if (!EVENT_TYPES.has(eventType)) return null;

    const req = ctx.req;
    const user = ctx.user || null;
    const userAgent = cleanString((req.headers && req.headers['user-agent']) || '', 512);
    const ip = getRequestIp(req);
    const fingerprint = generateFingerprint(ip, userAgent);
    const pagePath = sanitizePagePath(raw.page_path);
    if (isExcludedPath(pagePath)) return null;

    const productSource = raw.product_source === 'catalog' || raw.product_source === 'seller'
        ? raw.product_source
        : null;
    const productId = productSource ? cleanNullable(raw.product_id, 64) : null;
    if ((eventType === 'product_impression' || eventType === 'product_click' || eventType === 'product_view') && !productId) {
        return null;
    }

    const uaInfo = parseUserAgent(userAgent);
    const referrer = cleanNullable(raw.referrer || (req.headers && (req.headers.referer || req.headers.referrer)) || '', 1024);

    return {
        event_id: normalizeEventId(raw.event_id),
        event_type: eventType,
        session_id: normalizeSessionId(raw.session_id, fingerprint),
        visitor_fingerprint: fingerprint,
        actor_type: user ? 'user' : 'guest',
        user_id: user ? user.id : null,
        page_path: pagePath,
        page_title: cleanString(raw.page_title, 255),
        referrer,
        target_type: cleanNullable(raw.target_type, 32),
        target_id: cleanNullable(raw.target_id, 64),
        target_label: cleanNullable(raw.target_label, 255),
        target_url: cleanNullable(raw.target_url, 1024),
        product_source: productSource,
        product_id: productId,
        product_code: productSource ? cleanNullable(raw.product_code, 64) : null,
        product_name: productSource ? cleanNullable(raw.product_name, 255) : null,
        metadata: normalizeMetadata(raw.metadata),
        ip,
        user_agent: userAgent || null,
        browser: uaInfo.browser,
        os: uaInfo.os,
        device_type: uaInfo.device,
        is_bot: BOT_PATTERNS.test(userAgent) ? 1 : 0,
    };
}

async function insertEvents(rows) {
    if (!rows.length) return 0;
    const values = rows.map((row) => EVENT_COLUMNS.map((column) => row[column]));
    await db.query(
        `INSERT IGNORE INTO analytics_events (${EVENT_COLUMNS.join(', ')}) VALUES ?`,
        [values]
    );
    return rows.length;
}

module.exports = {
    MAX_EVENTS_PER_REQUEST,
    EVENT_TYPES,
    sanitizePagePath,
    normalizeEvent,
    insertEvents,
    resolveOptionalUser,
    getRequestIp,
};
