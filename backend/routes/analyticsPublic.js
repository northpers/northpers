const express = require('express');
const rateLimit = require('express-rate-limit');
const {
    MAX_EVENTS_PER_REQUEST,
    normalizeEvent,
    insertEvents,
    resolveOptionalUser,
} = require('../services/analyticsStore');

const router = express.Router();

const analyticsLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Terlalu banyak event analytics, coba lagi nanti.' },
});

router.post('/', analyticsLimiter, async (req, res) => {
    try {
        const events = req.body && Array.isArray(req.body.events) ? req.body.events : null;
        if (!events || events.length === 0) {
            return res.status(400).json({ success: false, message: 'events wajib diisi' });
        }
        if (events.length > MAX_EVENTS_PER_REQUEST) {
            return res.status(400).json({ success: false, message: 'Terlalu banyak event dalam satu request' });
        }

        const user = await resolveOptionalUser(req);
        const ctx = { req, user };
        const rows = [];
        for (const raw of events) {
            const row = normalizeEvent(raw, ctx);
            if (row && !row.is_bot) rows.push(row);
        }

        if (rows.length) {
            await insertEvents(rows);
        }
    } catch (err) {
        console.error('[AnalyticsCollector]', err.message);
    }

    // Collector tidak boleh mengganggu halaman publik. Selalu balas 204
    // setelah payload valid, termasuk kalau insert gagal.
    return res.status(204).end();
});

module.exports = router;
