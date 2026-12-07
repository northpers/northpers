/**
 * aiModelRouter.js
 * ---------------------------------------------------------------------------
 * Router model AI yang DINAMIS.
 *
 *  1. Model aktif diambil dari tabel `ai_models` (provider apa pun).
 *  2. Urutan fallback disusun otomatis:
 *       - model aktif
 *       - model FREE (is_free=1) lebih dulu
 *       - model yang sehat (tidak cooldown) lebih dulu
 *       - priority kecil lebih dulu
 *  3. Kalau satu model kena limit (429/quota/402) atau error:
 *       - model tsb diberi cooldown (dilewati sementara)
 *       - request langsung pindah ke server/model berikutnya
 *       - kalau satu provider mati total, sisa model provider itu dilewati
 *         supaya fallback tidak lambat
 *  4. Sinkronisasi model dari OpenCode Server + GitHub Copilot bisa dilakukan
 *     kapan saja dari admin, atau otomatis saat backend start.
 *
 * Kolom tambahan di ai_models (dibuat otomatis oleh ensureSchema):
 *   is_free          TINYINT(1)  -> model gratis
 *   priority         INT         -> makin kecil makin didahulukan
 *   supports_vision  TINYINT(1)  -> bisa membaca gambar
 *   cooldown_until   DATETIME    -> dilewati sampai waktu ini
 */

const db = require("../config/db");
const {
    sendPrompt,
    listProviderModels,
    resolveProvider,
    resetOpencodeConnection,
} = require("./aiProviderRegistry");

const MODELS_TTL = 10000;
const RATE_LIMIT_COOLDOWN = Number(process.env.AI_RATE_LIMIT_COOLDOWN || 5 * 60 * 1000);
const ERROR_COOLDOWN = Number(process.env.AI_ERROR_COOLDOWN || 60 * 1000);
const MAX_ATTEMPTS = Math.max(1, Number(process.env.AI_MAX_FALLBACK_ATTEMPTS || 20));
const FALLBACK_BUDGET_MS = Math.max(30000, Number(process.env.AI_FALLBACK_BUDGET_MS || 180000));

let cache = null;
let cacheAt = 0;
let schemaReady = false;
let schemaPromise = null;

/* ----------------------------- schema ----------------------------- */

async function ensureSchema() {
    if (schemaReady) return;
    if (schemaPromise) return schemaPromise;
    schemaPromise = (async () => {
        const [columns] = await db.execute("SHOW COLUMNS FROM ai_models");
        const names = new Set(columns.map((column) => column.Field));
        const clauses = [];
        if (!names.has("is_free")) {
            clauses.push("ADD COLUMN is_free TINYINT(1) NOT NULL DEFAULT 0");
        }
        if (!names.has("priority")) {
            clauses.push("ADD COLUMN priority INT NOT NULL DEFAULT 0");
        }
        if (!names.has("supports_vision")) {
            clauses.push("ADD COLUMN supports_vision TINYINT(1) NOT NULL DEFAULT 0");
        }
        if (!names.has("cooldown_until")) {
            clauses.push("ADD COLUMN cooldown_until DATETIME NULL");
        }
        for (const clause of clauses) {
            try {
                await db.execute(`ALTER TABLE ai_models ${clause}`);
            } catch (err) {
                // Proses lain mungkin sudah menambahkan kolom yang sama.
                if (!/duplicate column/i.test(String(err.message || ""))) throw err;
            }
        }
        schemaReady = true;
    })().catch((err) => {
        schemaPromise = null;
        throw err;
    });
    return schemaPromise;
}

/* ----------------------------- baca model ----------------------------- */

async function getModels() {
    await ensureSchema();
    if (cache && Date.now() - cacheAt < MODELS_TTL) return cache;
    const [rows] = await db.execute(
        `SELECT id, provider, model_id, display_name, is_active, enabled, is_free, priority,
                supports_vision, last_error, last_checked_at, cooldown_until,
                total_messages, total_tokens, last_used_at
         FROM ai_models
         ORDER BY id ASC`
    );
    cache = rows;
    cacheAt = Date.now();
    return rows;
}

function invalidateModelsCache() {
    cache = null;
    cacheAt = 0;
}

function isFree(row) {
    if (Number(row.is_free) === 1) return true;
    const id = String(row.model_id || "");
    return /(^|[-_.])free($|[-_.])/i.test(id);
}

function isVision(row) {
    return Number(row.supports_vision) === 1;
}

function inCooldown(row) {
    if (!row.cooldown_until) return false;
    const until = new Date(row.cooldown_until).getTime();
    return Number.isFinite(until) && until > Date.now();
}

function cooldownRemainingMs(row) {
    if (!row.cooldown_until) return 0;
    const until = new Date(row.cooldown_until).getTime();
    if (!Number.isFinite(until)) return 0;
    return Math.max(0, until - Date.now());
}

/**
 * Skor prioritas (makin kecil = makin didahulukan).
 * Aktif > gratis > sehat > tanpa error > priority.
 */
function scoreModel(row) {
    let score = 0;
    if (Number(row.is_active) === 1) score -= 1000;
    if (isFree(row)) score -= 500;
    if (inCooldown(row)) score += 100000;
    if (row.last_error) score += 100;
    score += Number(row.priority || 0) * 10;
    return score;
}

function sortModels(rows) {
    return [...rows].sort((a, b) => {
        const diff = scoreModel(a) - scoreModel(b);
        if (diff !== 0) return diff;
        return (
            String(a.provider).localeCompare(String(b.provider)) ||
            String(a.model_id).localeCompare(String(b.model_id))
        );
    });
}

function dedupeModels(rows) {
    const seen = new Set();
    const out = [];
    for (const row of rows) {
        const key = `${row.provider}::${row.model_id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(row);
    }
    return out;
}

/**
 * Fallback terakhir: Ollama lokal dengan model paling ringan.
 * Priority Ollama dibuat 1000+ oleh registry, jadi model terkecil selalu
 * mendapat priority terkecil di antara model Ollama.
 */
function pickOllamaLastResort(models, wantsVision = false) {
    let candidates = models.filter(
        (row) => row.provider === "ollama" && Number(row.enabled) === 1
    );
    if (!candidates.length) return null;
    if (wantsVision) {
        const vision = candidates.filter(isVision);
        if (vision.length) candidates = vision;
    }
    return [...candidates].sort(
        (a, b) =>
            Number(a.priority || 0) - Number(b.priority || 0) ||
            String(a.model_id).localeCompare(String(b.model_id))
    )[0];
}

function toPublicModel(row) {
    return {
        provider: row.provider,
        modelID: row.model_id,
        isFree: isFree(row),
        supportsVision: isVision(row),
        priority: Number(row.priority || 0),
        inCooldown: inCooldown(row),
        cooldownRemainingMs: cooldownRemainingMs(row),
    };
}

async function getActiveModel() {
    const models = dedupeModels(await getModels()).filter((row) => Number(row.enabled) === 1);
    if (!models.length) {
        throw new Error(
            "Belum ada model AI aktif. Buka halaman admin > Model AI untuk sinkronkan model."
        );
    }
    const active = models.find((row) => Number(row.is_active) === 1) || sortModels(models)[0];
    return { provider: active.provider, modelID: active.model_id, ...toPublicModel(active) };
}

async function getFallbackOrder() {
    const models = dedupeModels(await getModels()).filter((row) => Number(row.enabled) === 1);
    return sortModels(models).map((row) => toPublicModel(row));
}

/**
 * Kalau belum ada model aktif, pilih otomatis model gratis yang sehat.
 */
async function ensureActiveModel() {
    await ensureSchema();
    const models = dedupeModels(await getModels()).filter((row) => Number(row.enabled) === 1);
    if (!models.length) return null;

    const active = models.find((row) => Number(row.is_active) === 1);
    if (active) {
        return { provider: active.provider, modelID: active.model_id, ...toPublicModel(active) };
    }

    const chosen = sortModels(models)[0];
    await db.execute("UPDATE ai_models SET is_active=0 WHERE is_active=1");
    await db.execute("UPDATE ai_models SET is_active=1, enabled=1 WHERE id=?", [chosen.id]);
    invalidateModelsCache();
    return { provider: chosen.provider, modelID: chosen.model_id, ...toPublicModel(chosen) };
}

/* ----------------------------- error & cooldown ----------------------------- */

function isRateLimitError(err) {
    const status = Number(err && (err.status || (err.response && err.response.status)));
    const msg = String((err && err.message) || "").toLowerCase();
    if (status === 429 || status === 402) return true;
    return /rate.?limit|too many requests|quota|insufficient (credit|balance|kredit)|kena limit|limit reached|out of credit|overloaded/.test(
        msg
    );
}

function isProviderWideError(err) {
    const status = Number(err && (err.status || (err.response && err.response.status)));
    const msg = String((err && err.message) || "").toLowerCase();
    if ([401, 403, 502, 503, 504].includes(status)) return true;
    return /econnrefused|econnreset|enotfound|fetch failed|network error|belum terautentikasi|not authenticated|unauthorized|invalid api key|api key.*invalid|free usage limit reached|subscribe to opencode go|connect a provider/.test(
        msg
    );
}

async function markModelError(provider, modelID, msg) {
    try {
        await db.execute(
            "UPDATE ai_models SET last_error=?, last_checked_at=NOW() WHERE provider=? AND model_id=?",
            [String(msg || "").substring(0, 290), provider, modelID]
        );
        invalidateModelsCache();
    } catch (err) {
        /* ignore */
    }
}

async function markCooldown(provider, modelID, ms) {
    const seconds = Math.max(5, Math.round(Number(ms || 0) / 1000));
    try {
        await db.execute(
            `UPDATE ai_models
             SET cooldown_until = DATE_ADD(NOW(), INTERVAL ? SECOND),
                 last_error=?, last_checked_at=NOW()
             WHERE provider=? AND model_id=?`,
            [seconds, `Cooldown ${seconds}d - limit/error`, provider, modelID]
        );
        invalidateModelsCache();
    } catch (err) {
        /* ignore */
    }
}

async function clearCooldown(provider, modelID) {
    try {
        await db.execute(
            `UPDATE ai_models
             SET cooldown_until=NULL, last_error=NULL, last_checked_at=NOW()
             WHERE provider=? AND model_id=?`,
            [provider, modelID]
        );
        invalidateModelsCache();
    } catch (err) {
        /* ignore */
    }
}

async function resetAllCooldowns() {
    try {
        await db.execute(
            "UPDATE ai_models SET cooldown_until=NULL, last_error=NULL, last_checked_at=NOW() WHERE cooldown_until IS NOT NULL OR last_error IS NOT NULL"
        );
        invalidateModelsCache();
    } catch (err) {
        /* ignore */
    }
}

async function recordModelUsage(provider, modelID, replyText) {
    try {
        const estTokens = Math.max(1, Math.ceil((replyText || "").length / 4));
        await db.execute(
            `UPDATE ai_models
             SET total_messages = total_messages + 1,
                 total_tokens = total_tokens + ?,
                 last_used_at = NOW(),
                 last_error = NULL,
                 cooldown_until = NULL,
                 last_checked_at = NOW()
             WHERE provider=? AND model_id=?`,
            [estTokens, provider, modelID]
        );
        invalidateModelsCache();
    } catch (err) {
        /* ignore */
    }
}

/* ----------------------------- fallback ----------------------------- */

/**
 * Kirim prompt ke AI dengan fallback otomatis antar server/model.
 *
 * Urutan: model aktif -> model FREE lain -> model lain yang sehat.
 * Kalau attachments berisi gambar, model yang mendukung vision didahulukan.
 */
async function sendWithFallback({
    prompt,
    systemPrompt,
    attachments = [],
    timeout = 120000,
    maxAttempts = MAX_ATTEMPTS,
    budgetMs = FALLBACK_BUDGET_MS,
} = {}) {
    await ensureSchema();
    const startedAt = Date.now();
    const allModels = dedupeModels(await getModels()).filter((row) => Number(row.enabled) === 1);
    if (!allModels.length) {
        throw new Error(
            "Belum ada model AI aktif. Buka halaman admin > Model AI untuk sinkronkan model."
        );
    }

    const wantsVision = Array.isArray(attachments) && attachments.length > 0;
    let pool = allModels;
    if (wantsVision) {
        const visionModels = allModels.filter(isVision);
        if (visionModels.length) pool = visionModels;
    }

    const ordered = sortModels(pool);
    const available = ordered.filter((row) => !inCooldown(row));
    const cooling = ordered
        .filter((row) => inCooldown(row))
        .sort((a, b) => cooldownRemainingMs(a) - cooldownRemainingMs(b));
    const queue = [...available, ...cooling].slice(0, Math.max(1, maxAttempts));

    // Pastikan Ollama lokal (model paling ringan) selalu jadi percobaan terakhir,
    // walaupun jumlah model lain sudah memenuhi batas maxAttempts.
    const lastResort = pickOllamaLastResort(allModels, wantsVision);
    if (lastResort) {
        const alreadyQueued = queue.some(
            (row) => row.provider === lastResort.provider && row.model_id === lastResort.model_id
        );
        if (!alreadyQueued) {
            if (queue.length >= Math.max(1, maxAttempts)) {
                queue[queue.length - 1] = lastResort;
            } else {
                queue.push(lastResort);
            }
        }
    }

    const failedProviders = new Set();
    const attempts = [];
    let lastError = null;

    for (const row of queue) {
        if (failedProviders.has(row.provider)) {
            attempts.push({ model: `${row.provider}/${row.model_id}`, skipped: "provider down" });
            continue;
        }

        const isLastResort =
            lastResort &&
            row.provider === lastResort.provider &&
            row.model_id === lastResort.model_id;
        if (!isLastResort && attempts.length > 0 && Date.now() - startedAt > budgetMs) {
            attempts.push({ model: "budget", skipped: "waktu fallback habis" });
            break;
        }

        const label = `${row.provider}/${row.model_id}`;
        try {
            const reply = await sendPrompt({
                provider: row.provider,
                model: row.model_id,
                prompt,
                systemPrompt,
                attachments,
                timeout,
            });
            if (!reply || !String(reply).trim()) {
                throw new Error("Jawaban AI kosong");
            }
            await recordModelUsage(row.provider, row.model_id, reply);
            return {
                reply: String(reply),
                usedModel: label,
                provider: row.provider,
                modelID: row.model_id,
                isFree: isFree(row),
                supportsVision: isVision(row),
                attempts,
            };
        } catch (err) {
            lastError = err;
            const message = String(err.message || "gagal");
            attempts.push({ model: label, error: message });
            await markModelError(row.provider, row.model_id, message);

            if (isProviderWideError(err)) {
                failedProviders.add(row.provider);
                const cooldown =
                    isRateLimitError(err) && Number(err.retryAfterMs) > 0
                        ? Number(err.retryAfterMs)
                        : ERROR_COOLDOWN;
                await markCooldown(row.provider, row.model_id, cooldown);
                console.warn(
                    `[AI] provider ${row.provider} bermasalah -> lewati sisa model provider ini (cooldown ${Math.round(
                        cooldown / 1000
                    )}s)`
                );
            } else if (isRateLimitError(err)) {
                const cooldown =
                    Number(err.retryAfterMs) > 0 ? Number(err.retryAfterMs) : RATE_LIMIT_COOLDOWN;
                await markCooldown(row.provider, row.model_id, cooldown);
                console.warn(
                    `[AI] ${label} kena limit -> pindah model berikutnya (cooldown ${Math.round(
                        cooldown / 1000
                    )}s)`
                );
            } else {
                await markCooldown(row.provider, row.model_id, ERROR_COOLDOWN);
                console.warn(`[AI] ${label} gagal: ${message}`);
            }
        }
    }

    const detail = attempts
        .slice(-4)
        .map((attempt) => (attempt.error ? `${attempt.model}: ${attempt.error}` : attempt.model))
        .join(" | ");
    const error = new Error(
        `Semua model AI gagal${detail ? ` (${detail})` : ""}. Coba lagi sebentar atau sinkronkan model dari admin.`
    );
    error.status = 503;
    error.attempts = attempts;
    error.cause = lastError;
    throw error;
}

/* ----------------------------- sinkronisasi ----------------------------- */

async function syncProviderModels(provider = "all") {
    await ensureSchema();
    const targets =
        !provider || provider === "all"
            ? ["opencode", "ollama", "copilot"]
            : [String(provider)];

    const results = [];
    let totalSynced = 0;

    for (const target of targets) {
        try {
            const list = await listProviderModels(target);
            const mapped = Array.from(
                new Map(
                    (list || [])
                        .filter((model) => model && model.modelID)
                        .map((model) => {
                            const providerID = model.providerID || resolveProvider(target).key;
                            return [
                                `${providerID}::${model.modelID}`,
                                {
                                    provider: providerID,
                                    modelID: String(model.modelID),
                                    name: String(model.name || model.modelID),
                                    free: model.free ? 1 : 0,
                                    supportsVision: model.supportsVision ? 1 : 0,
                                    priority: Number(model.priority || 0),
                                },
                            ];
                        })
                ).values()
            );

            if (!mapped.length) {
                results.push({ provider: target, synced: 0, error: "Provider tidak mengembalikan model." });
                continue;
            }

            const connection = await db.getConnection();
            try {
                await connection.beginTransaction();
                for (const model of mapped) {
                    const [existing] = await connection.execute(
                        "SELECT id FROM ai_models WHERE provider=? AND model_id=? LIMIT 1",
                        [model.provider, model.modelID]
                    );
                    if (existing.length) {
                        await connection.execute(
                            `UPDATE ai_models
                             SET display_name=?, is_free=?, supports_vision=?, priority=?, last_checked_at=NOW()
                             WHERE id=?`,
                            [model.name, model.free, model.supportsVision, model.priority, existing[0].id]
                        );
                    } else {
                        await connection.execute(
                            `INSERT INTO ai_models
                             (provider, model_id, display_name, is_active, enabled, is_free, supports_vision, priority)
                             VALUES (?, ?, ?, 0, 1, ?, ?, ?)`,
                            [
                                model.provider,
                                model.modelID,
                                model.name,
                                model.free,
                                model.supportsVision,
                                model.priority,
                            ]
                        );
                    }
                }
                await connection.commit();
            } catch (err) {
                try {
                    await connection.rollback();
                } catch (rollbackError) {
                    /* ignore */
                }
                throw err;
            } finally {
                connection.release();
            }

            totalSynced += mapped.length;
            results.push({ provider: target, synced: mapped.length });
        } catch (err) {
            console.error(`[AI] Sinkronisasi provider ${target} gagal:`, err.message);
            results.push({ provider: target, synced: 0, error: err.message });
        }
    }

    invalidateModelsCache();
    const active = await ensureActiveModel();

    if (!totalSynced) {
        const detail = results
            .map((result) => `${result.provider}: ${result.error || "tidak ada model"}`)
            .join(" | ");
        const error = new Error(`Tidak ada model yang berhasil disinkronkan. ${detail}`);
        error.status = 502;
        error.results = results;
        throw error;
    }

    return { synced: totalSynced, results, active };
}

async function syncAllProviders() {
    return syncProviderModels("all");
}

module.exports = {
    ensureSchema,
    getModels,
    invalidateModelsCache,
    getActiveModel,
    getFallbackOrder,
    ensureActiveModel,
    sendWithFallback,
    syncProviderModels,
    syncAllProviders,
    markModelError,
    markCooldown,
    clearCooldown,
    resetAllCooldowns,
    recordModelUsage,
    isFree,
    isVision,
    inCooldown,
    cooldownRemainingMs,
    isRateLimitError,
    isProviderWideError,
    sortModels,
    resetOpencodeConnection,
};
