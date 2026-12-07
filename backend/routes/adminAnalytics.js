const express = require('express');
const db = require('../config/db');
const { adminAuth } = require('./admin');
const { EVENT_TYPES } = require('../services/analyticsStore');

const router = express.Router();
router.use(adminAuth);

const RANGE_DAYS = { '7d': 7, '30d': 30, '90d': 90 };
const PRODUCT_SORTS = new Set(['views', 'clicks', 'impressions', 'ctr']);

function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
    const parsed = Date.parse(value + 'T00:00:00Z');
    return Number.isFinite(parsed) ? String(value) : null;
}

function getRange(query) {
    const key = String(query.range || '7d');
    if (key === 'custom') {
        const from = validDate(query.from);
        const to = validDate(query.to);
        if (!from || !to || from > to) {
            return { error: 'Range custom butuh from/to dengan format YYYY-MM-DD dan from <= to.' };
        }
        const days = Math.floor((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000) + 1;
        if (days > 366) return { error: 'Range custom maksimal 366 hari.' };
        return {
            key,
            label: `${from} s/d ${to}`,
            days,
            from,
            to,
            where: 'created_at >= ? AND created_at < DATE_ADD(?, INTERVAL 1 DAY)',
            params: [from, to],
            previous: null,
        };
    }

    if (key === 'today') {
        return {
            key,
            label: 'Hari ini',
            days: 1,
            where: 'created_at >= CURDATE()',
            params: [],
            previous: {
                where: 'created_at >= DATE_SUB(CURDATE(), INTERVAL 1 DAY) AND created_at < CURDATE()',
                params: [],
            },
        };
    }

    const days = RANGE_DAYS[key] || 7;
    return {
        key: RANGE_DAYS[key] ? key : '7d',
        label: `${days} hari terakhir`,
        days,
        where: 'created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)',
        params: [days - 1],
        previous: {
            where: 'created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY) AND created_at < DATE_SUB(CURDATE(), INTERVAL ? DAY)',
            params: [(days * 2) - 1, days - 1],
        },
    };
}

function actorFilter(actor) {
    if (actor === 'user') return { sql: "actor_type = 'user'", params: [] };
    if (actor === 'guest') return { sql: "actor_type = 'guest'", params: [] };
    if (actor === 'customer') {
        return {
            sql: 'user_id IN (SELECT DISTINCT user_id FROM transactions WHERE user_id IS NOT NULL)',
            params: [],
        };
    }
    return { sql: '', params: [] };
}

function buildFilter(range, actor, extraSql, extraParams) {
    const parts = ['is_bot = 0', `(${range.where})`];
    const params = [...range.params];
    const actorSql = actorFilter(actor);
    if (actorSql.sql) {
        parts.push(`(${actorSql.sql})`);
        params.push(...actorSql.params);
    }
    if (extraSql) {
        parts.push(extraSql);
        if (extraParams && extraParams.length) params.push(...extraParams);
    }
    return { sql: parts.join(' AND '), params };
}

function toNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
}

function withCtr(row) {
    const impressions = toNumber(row.impressions);
    const clicks = toNumber(row.clicks);
    return {
        ...row,
        impressions,
        clicks,
        views: toNumber(row.views),
        unique_viewers: toNumber(row.unique_viewers),
        ctr: impressions > 0 ? Math.round((clicks / impressions) * 10000) / 100 : 0,
    };
}

function mapOverview(row) {
    const result = {
        page_views: toNumber(row.page_views),
        unique_sessions: toNumber(row.unique_sessions),
        unique_users: toNumber(row.unique_users),
        website_clicks: toNumber(row.website_clicks),
        product_impressions: toNumber(row.product_impressions),
        product_clicks: toNumber(row.product_clicks),
        product_views: toNumber(row.product_views),
        checkout_starts: toNumber(row.checkout_starts),
        total_events: toNumber(row.total_events),
    };
    result.ctr = result.product_impressions > 0
        ? Math.round((result.product_clicks / result.product_impressions) * 10000) / 100
        : 0;
    return result;
}

async function queryOverview(range, actor) {
    const filter = buildFilter(range, actor);
    const [rows] = await db.execute(
        `SELECT
            COUNT(*) AS total_events,
            SUM(event_type = 'page_view') AS page_views,
            COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN session_id END) AS unique_sessions,
            COUNT(DISTINCT CASE WHEN event_type = 'page_view' AND user_id IS NOT NULL THEN user_id END) AS unique_users,
            SUM(event_type = 'ui_click') AS website_clicks,
            SUM(event_type = 'product_impression') AS product_impressions,
            SUM(event_type = 'product_click') AS product_clicks,
            SUM(event_type = 'product_view') AS product_views,
            SUM(event_type = 'checkout_start') AS checkout_starts
         FROM analytics_events
         WHERE ${filter.sql}`,
        filter.params
    );
    return mapOverview(rows[0] || {});
}

async function queryActorSplit(range) {
    const filter = buildFilter(range, 'all');
    const [rows] = await db.execute(
        `SELECT
            actor_type,
            SUM(event_type = 'page_view') AS page_views,
            COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN session_id END) AS sessions,
            SUM(event_type = 'product_view') AS product_views
         FROM analytics_events
         WHERE ${filter.sql}
         GROUP BY actor_type
         ORDER BY actor_type ASC`,
        filter.params
    );
    return rows.map((row) => ({
        actor_type: row.actor_type,
        page_views: toNumber(row.page_views),
        sessions: toNumber(row.sessions),
        product_views: toNumber(row.product_views),
    }));
}

function enumerateDays(range) {
    const days = [];
    if (range.key === 'custom') {
        let cursor = new Date(range.from + 'T00:00:00Z');
        const end = new Date(range.to + 'T00:00:00Z');
        while (cursor <= end) {
            days.push(cursor.toISOString().slice(0, 10));
            cursor = new Date(cursor.getTime() + 86400000);
        }
        return days;
    }
    const count = range.days || 1;
    const end = new Date();
    const endUtc = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
    for (let i = count - 1; i >= 0; i -= 1) {
        days.push(new Date(endUtc.getTime() - i * 86400000).toISOString().slice(0, 10));
    }
    return days;
}

async function queryTimeseries(range, actor) {
    const filter = buildFilter(range, actor);
    const [rows] = await db.execute(
        `SELECT
            DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
            SUM(event_type = 'page_view') AS page_views,
            COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN session_id END) AS unique_sessions,
            SUM(event_type = 'ui_click') AS website_clicks,
            SUM(event_type = 'product_impression') AS product_impressions,
            SUM(event_type = 'product_click') AS product_clicks,
            SUM(event_type = 'product_view') AS product_views
         FROM analytics_events
         WHERE ${filter.sql}
         GROUP BY DATE(created_at)
         ORDER BY DATE(created_at) ASC`,
        filter.params
    );

    const byDay = new Map();
    for (const row of rows) {
        byDay.set(row.day, {
            day: row.day,
            page_views: toNumber(row.page_views),
            unique_sessions: toNumber(row.unique_sessions),
            website_clicks: toNumber(row.website_clicks),
            product_impressions: toNumber(row.product_impressions),
            product_clicks: toNumber(row.product_clicks),
            product_views: toNumber(row.product_views),
        });
    }

    return enumerateDays(range).map((day) => byDay.get(day) || {
        day,
        page_views: 0,
        unique_sessions: 0,
        website_clicks: 0,
        product_impressions: 0,
        product_clicks: 0,
        product_views: 0,
    });
}

async function queryPages(range, actor) {
    const filter = buildFilter(range, actor);
    const [pages] = await db.execute(
        `SELECT page_path,
            SUM(event_type = 'page_view') AS views,
            COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN session_id END) AS unique_sessions
         FROM analytics_events
         WHERE ${filter.sql}
         GROUP BY page_path
         HAVING views > 0
         ORDER BY views DESC
         LIMIT 20`,
        filter.params
    );

    const [clicks] = await db.execute(
        `SELECT target_type, target_label, target_url, page_path, COUNT(*) AS clicks
         FROM analytics_events
         WHERE ${filter.sql} AND event_type = 'ui_click'
         GROUP BY target_type, target_label, target_url, page_path
         ORDER BY clicks DESC
         LIMIT 20`,
        filter.params
    );

    const [referrers] = await db.execute(
        `SELECT referrer, COUNT(*) AS views
         FROM analytics_events
         WHERE ${filter.sql} AND event_type = 'page_view' AND referrer IS NOT NULL AND referrer <> ''
         GROUP BY referrer
         ORDER BY views DESC
         LIMIT 10`,
        filter.params
    );

    return {
        pages: pages.map((row) => ({
            page_path: row.page_path,
            views: toNumber(row.views),
            unique_sessions: toNumber(row.unique_sessions),
        })),
        clicks: clicks.map((row) => ({
            target_type: row.target_type || 'unknown',
            target_label: row.target_label || row.target_url || 'Unknown',
            target_url: row.target_url || '',
            page_path: row.page_path,
            clicks: toNumber(row.clicks),
        })),
        referrers: referrers.map((row) => ({
            referrer: row.referrer,
            views: toNumber(row.views),
        })),
    };
}

function productOrderBy(sort) {
    if (sort === 'clicks') return 'clicks DESC';
    if (sort === 'impressions') return 'impressions DESC';
    if (sort === 'ctr') {
        return 'CASE WHEN SUM(event_type = \'product_impression\') > 0 THEN SUM(event_type = \'product_click\') / SUM(event_type = \'product_impression\') ELSE 0 END DESC';
    }
    return 'views DESC';
}

async function queryProducts(range, actor, options) {
    const source = options.source === 'catalog' || options.source === 'seller' ? options.source : null;
    const search = String(options.search || '').trim().slice(0, 100);
    const sort = PRODUCT_SORTS.has(options.sort) ? options.sort : 'views';
    const limit = Math.min(100, Math.max(1, parseInt(options.limit, 10) || 20));

    const extras = ['product_id IS NOT NULL', "product_id <> ''"];
    const params = [];
    if (source) {
        extras.push('product_source = ?');
        params.push(source);
    }
    if (search) {
        extras.push('(product_name LIKE ? OR product_id LIKE ? OR product_code LIKE ?)');
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const filter = buildFilter(range, actor, extras.join(' AND '), params);
    const [rows] = await db.execute(
        `SELECT
            product_source,
            product_id,
            MAX(product_code) AS product_code,
            MAX(product_name) AS product_name,
            SUM(event_type = 'product_impression') AS impressions,
            SUM(event_type = 'product_click') AS clicks,
            SUM(event_type = 'product_view') AS views,
            COUNT(DISTINCT CASE WHEN event_type = 'product_view' THEN session_id END) AS unique_viewers
         FROM analytics_events
         WHERE ${filter.sql}
         GROUP BY product_source, product_id
         ORDER BY ${productOrderBy(sort)}
         LIMIT ${limit}`,
        filter.params
    );

    return rows.map(withCtr);
}

async function queryProductDetail(range, actor, source, productId) {
    const extras = ['product_source = ?', 'product_id = ?'];
    const filter = buildFilter(range, actor, extras.join(' AND '), [source, productId]);
    const [totalsRows] = await db.execute(
        `SELECT
            product_source,
            product_id,
            MAX(product_code) AS product_code,
            MAX(product_name) AS product_name,
            SUM(event_type = 'product_impression') AS impressions,
            SUM(event_type = 'product_click') AS clicks,
            SUM(event_type = 'product_view') AS views,
            COUNT(DISTINCT CASE WHEN event_type = 'product_view' THEN session_id END) AS unique_viewers
         FROM analytics_events
         WHERE ${filter.sql}
         GROUP BY product_source, product_id
         LIMIT 1`,
        filter.params
    );

    const [seriesRows] = await db.execute(
        `SELECT
            DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
            SUM(event_type = 'product_impression') AS impressions,
            SUM(event_type = 'product_click') AS clicks,
            SUM(event_type = 'product_view') AS views
         FROM analytics_events
         WHERE ${filter.sql}
         GROUP BY DATE(created_at)
         ORDER BY DATE(created_at) ASC`,
        filter.params
    );

    const [actorRows] = await db.execute(
        `SELECT
            actor_type,
            SUM(event_type = 'product_impression') AS impressions,
            SUM(event_type = 'product_click') AS clicks,
            SUM(event_type = 'product_view') AS views
         FROM analytics_events
         WHERE ${filter.sql}
         GROUP BY actor_type
         ORDER BY actor_type ASC`,
        filter.params
    );

    const byDay = new Map(seriesRows.map((row) => [row.day, row]));
    const series = enumerateDays(range).map((day) => {
        const row = byDay.get(day);
        return {
            day,
            impressions: toNumber(row && row.impressions),
            clicks: toNumber(row && row.clicks),
            views: toNumber(row && row.views),
        };
    });

    return {
        product: totalsRows.length ? withCtr(totalsRows[0]) : null,
        series,
        actors: actorRows.map((row) => ({
            actor_type: row.actor_type,
            impressions: toNumber(row.impressions),
            clicks: toNumber(row.clicks),
            views: toNumber(row.views),
        })),
    };
}

function csvCell(value) {
    const text = value === null || value === undefined ? '' : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
}

// =====================
// ENDPOINTS
// =====================

router.get('/overview', async (req, res) => {
    try {
        const range = getRange(req.query);
        if (range.error) return res.status(400).json({ success: false, message: range.error });
        const actor = String(req.query.actor || 'all');
        const current = await queryOverview(range, actor);
        const previous = range.previous
            ? await queryOverview({ ...range, ...range.previous }, actor)
            : null;
        const actors = await queryActorSplit(range);
        return res.json({
            success: true,
            range: { key: range.key, label: range.label, from: range.from || null, to: range.to || null },
            current,
            previous,
            actors,
        });
    } catch (err) {
        console.error('[AdminAnalytics] overview:', err.message);
        return res.status(500).json({ success: false, message: 'Gagal memuat analytics overview.' });
    }
});

router.get('/timeseries', async (req, res) => {
    try {
        const range = getRange(req.query);
        if (range.error) return res.status(400).json({ success: false, message: range.error });
        const actor = String(req.query.actor || 'all');
        const rows = await queryTimeseries(range, actor);
        return res.json({ success: true, range: { key: range.key, label: range.label }, series: rows });
    } catch (err) {
        console.error('[AdminAnalytics] timeseries:', err.message);
        return res.status(500).json({ success: false, message: 'Gagal memuat timeseries analytics.' });
    }
});

router.get('/pages', async (req, res) => {
    try {
        const range = getRange(req.query);
        if (range.error) return res.status(400).json({ success: false, message: range.error });
        const actor = String(req.query.actor || 'all');
        const data = await queryPages(range, actor);
        return res.json({ success: true, range: { key: range.key, label: range.label }, ...data });
    } catch (err) {
        console.error('[AdminAnalytics] pages:', err.message);
        return res.status(500).json({ success: false, message: 'Gagal memuat analytics halaman.' });
    }
});

router.get('/products', async (req, res) => {
    try {
        const range = getRange(req.query);
        if (range.error) return res.status(400).json({ success: false, message: range.error });
        const actor = String(req.query.actor || 'all');
        const products = await queryProducts(range, actor, req.query);
        return res.json({ success: true, range: { key: range.key, label: range.label }, products });
    } catch (err) {
        console.error('[AdminAnalytics] products:', err.message);
        return res.status(500).json({ success: false, message: 'Gagal memuat analytics produk.' });
    }
});

router.get('/products/:source/:id', async (req, res) => {
    try {
        const range = getRange(req.query);
        if (range.error) return res.status(400).json({ success: false, message: range.error });
        const source = req.params.source;
        if (source !== 'catalog' && source !== 'seller') {
            return res.status(400).json({ success: false, message: 'Source produk tidak valid.' });
        }
        const productId = String(req.params.id || '').slice(0, 64);
        if (!productId) return res.status(400).json({ success: false, message: 'ID produk wajib diisi.' });
        const actor = String(req.query.actor || 'all');
        const data = await queryProductDetail(range, actor, source, productId);
        return res.json({ success: true, range: { key: range.key, label: range.label }, ...data });
    } catch (err) {
        console.error('[AdminAnalytics] product detail:', err.message);
        return res.status(500).json({ success: false, message: 'Gagal memuat detail analytics produk.' });
    }
});

router.get('/events', async (req, res) => {
    try {
        const range = getRange(req.query);
        if (range.error) return res.status(400).json({ success: false, message: range.error });
        const actor = String(req.query.actor || 'all');
        const type = String(req.query.type || '').trim();
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
        const offset = (page - 1) * limit;

        const extras = [];
        const extraParams = [];
        if (type && EVENT_TYPES.has(type)) {
            extras.push('event_type = ?');
            extraParams.push(type);
        }
        const filter = buildFilter(range, actor, extras.join(' AND '), extraParams);
        const [rows] = await db.execute(
            `SELECT id, event_type, created_at, actor_type, user_id, session_id,
                    page_path, target_type, target_label, product_source, product_id,
                    product_code, product_name
             FROM analytics_events
             WHERE ${filter.sql}
             ORDER BY id DESC
             LIMIT ${limit} OFFSET ${offset}`,
            filter.params
        );
        return res.json({ success: true, page, limit, events: rows });
    } catch (err) {
        console.error('[AdminAnalytics] events:', err.message);
        return res.status(500).json({ success: false, message: 'Gagal memuat event analytics.' });
    }
});

router.get('/export', async (req, res) => {
    try {
        const range = getRange(req.query);
        if (range.error) return res.status(400).json({ success: false, message: range.error });
        const actor = String(req.query.actor || 'all');
        const products = await queryProducts(range, actor, { ...req.query, limit: 500 });
        const lines = [
            ['source', 'product_id', 'product_code', 'product_name', 'impressions', 'clicks', 'views', 'unique_viewers', 'ctr_percent'].map(csvCell).join(','),
            ...products.map((row) => [
                row.product_source,
                row.product_id,
                row.product_code,
                row.product_name,
                row.impressions,
                row.clicks,
                row.views,
                row.unique_viewers,
                row.ctr,
            ].map(csvCell).join(',')),
        ];
        const filename = `northline-product-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        return res.send('\ufeff' + lines.join('\n'));
    } catch (err) {
        console.error('[AdminAnalytics] export:', err.message);
        return res.status(500).json({ success: false, message: 'Gagal export analytics.' });
    }
});

module.exports = router;
module.exports.getRange = getRange;
module.exports.queryOverview = queryOverview;
module.exports.queryTimeseries = queryTimeseries;
module.exports.queryProducts = queryProducts;
module.exports.enumerateDays = enumerateDays;
