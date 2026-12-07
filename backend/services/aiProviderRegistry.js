/**
 * aiProviderRegistry.js
 * ---------------------------------------------------------------------------
 * Registry "server AI" untuk Northpers.
 *
 * Semua permintaan AI (chat, rekomendasi, review otomatis, visual search, dsb)
 * tidak lagi terikat ke satu server. Registry ini yang menghubungi server,
 * sedangkan aiModelRouter yang memilih model + fallback otomatis.
 *
 * Transport:
 *   - opencode : OpenCode Server (default http://127.0.0.1:11436)
 *                Mendukung OpenCode API v2 (/api/...) dan v1 (/session, /provider).
 *                Provider lain di dalam gateway (google, ollama, openrouter, ...)
 *                otomatis ikut terdaftar, jadi server/model baru tidak perlu
 *                mengubah kode.
 *   - copilot  : GitHub Copilot (SDK resmi)
 *
 * Konfigurasi environment:
 *   OPENCODE_SERVER       = http://127.0.0.1:11436
 *   OPENCODE_API_MODE     = auto | v1 | v2
 *   OPENCODE_USERNAME     = opencode
 *   OPENCODE_PASSWORD     = (opsional, Basic Auth)
 *   OPENCODE_API_KEY      = (opsional, Bearer Token)
 *   OPENCODE_DIRECTORY    = (opsional, location/directory untuk API v2)
 *   OPENCODE_TIMEOUT      = 120000
 *   OPENCODE_POLL_INTERVAL= 500
 *
 * Jika OPENCODE_SERVER tidak diisi dan server 11436 tidak hidup, registry
 * mencoba menemukan service OpenCode lokal lewat `opencode service status`
 * dan membaca password dari ~/.config/opencode/service.json. Ini membuat
 * development di mesin ini langsung jalan tanpa konfigurasi tambahan.
 */

const os = require("os");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const DEFAULT_OPENCODE_SERVER = "http://127.0.0.1:11436";
const OPENCODE_TIMEOUT = Number(process.env.OPENCODE_TIMEOUT || 120000);
const OPENCODE_MIN_GENERATION_TIMEOUT = Math.max(
    30000,
    Number(process.env.OPENCODE_MIN_GENERATION_TIMEOUT) || 90000
);
const OPENCODE_POLL_INTERVAL = Math.max(150, Number(process.env.OPENCODE_POLL_INTERVAL || 500));
const OPENCODE_DIRECTORY = String(process.env.OPENCODE_DIRECTORY || "").trim();

const OLLAMA_SERVER = String(process.env.OLLAMA_SERVER || "http://127.0.0.1:11434").replace(/\/+$/, "");
const OLLAMA_TIMEOUT = Number(process.env.OLLAMA_TIMEOUT || 120000);

let discoveredBase = "";
let resolvedBasePromise = null;
const modeCache = new Map();

/* ----------------------------- utilitas ----------------------------- */

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeBase(url) {
    return String(url || "").trim().replace(/\/+$/, "");
}

function parseRetryAfter(header) {
    if (!header) return 0;
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000;
    const date = Date.parse(header);
    if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
    return 0;
}

function localServicePassword() {
    try {
        const file = path.join(os.homedir(), ".config", "opencode", "service.json");
        const data = JSON.parse(fs.readFileSync(file, "utf8"));
        return String(data.password || "");
    } catch (err) {
        return "";
    }
}

function discoverServiceUrl() {
    if (discoveredBase) return discoveredBase;
    const binaries = [
        process.env.OPENCODE_BIN,
        "opencode",
        path.join(os.homedir(), ".opencode", "bin", "opencode"),
    ].filter(Boolean);
    for (const bin of binaries) {
        try {
            const out = execFileSync(bin, ["service", "status"], {
                encoding: "utf8",
                timeout: 4000,
                stdio: ["ignore", "pipe", "ignore"],
            }).trim();
            const match = out.match(/https?:\/\/[^\s]+/);
            if (match) {
                discoveredBase = normalizeBase(match[0]);
                return discoveredBase;
            }
        } catch (err) {
            /* coba binary berikutnya */
        }
    }
    return "";
}

function authHeaders(base) {
    const headers = { "content-type": "application/json" };
    const apiKey = String(process.env.OPENCODE_API_KEY || "").trim();
    if (apiKey) {
        headers.authorization = `Bearer ${apiKey}`;
        return headers;
    }
    const password =
        String(process.env.OPENCODE_PASSWORD || "").trim() ||
        (base && base === discoveredBase ? localServicePassword() : "");
    if (password) {
        const username = String(process.env.OPENCODE_USERNAME || "opencode");
        headers.authorization = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
    }
    return headers;
}

async function httpJson(url, options = {}, timeout = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const res = await fetch(url, { ...options, signal: controller.signal });
        const text = await res.text();
        let data = null;
        try {
            data = text ? JSON.parse(text) : null;
        } catch (err) {
            data = null;
        }
        if (!res.ok) {
            const detail =
                (data && (data.message || data.error || data.data)) ||
                text ||
                res.statusText ||
                "";
            const error = new Error(
                `HTTP ${res.status}${detail ? `: ${String(detail).slice(0, 300)}` : ""}`
            );
            error.status = res.status;
            error.retryAfterMs = parseRetryAfter(res.headers.get("retry-after"));
            error.response = { status: res.status, data };
            throw error;
        }
        return data;
    } catch (err) {
        if (err.name === "AbortError") {
            const timeoutError = new Error(`Timeout ${timeout}ms saat menghubungi ${url}`);
            timeoutError.status = 504;
            throw timeoutError;
        }
        throw err;
    } finally {
        clearTimeout(timer);
    }
}

/* ----------------------------- OpenCode: koneksi ----------------------------- */

async function probeBase(base) {
    const headers = authHeaders(base);
    // API v2
    try {
        const info = await httpJson(`${base}/api/info`, { headers }, 3000);
        if (info && (info.version || info.pid)) {
            modeCache.set(base, "v2");
            return true;
        }
    } catch (err) {
        /* bukan v2 / belum hidup */
    }
    // API v1
    for (const endpoint of ["/provider", "/config/providers"]) {
        try {
            const data = await httpJson(`${base}${endpoint}`, { headers }, 3000);
            if (data && (Array.isArray(data.providers) || (data.data && data.data.providers))) {
                modeCache.set(base, "v1");
                return true;
            }
        } catch (err) {
            /* coba endpoint berikutnya */
        }
    }
    return false;
}

async function resolveOpencodeBase() {
    const explicit = normalizeBase(process.env.OPENCODE_SERVER);
    const candidates = [];
    if (explicit) {
        candidates.push(explicit);
    } else {
        candidates.push(DEFAULT_OPENCODE_SERVER);
        const discovered = discoverServiceUrl();
        if (discovered && !candidates.includes(discovered)) candidates.push(discovered);
    }

    for (const base of candidates) {
        if (await probeBase(base)) return base;
    }
    // Belum hidup: pakai kandidat pertama supaya error-nya jelas saat dipakai.
    return candidates[0];
}

function getOpencodeBase() {
    if (!resolvedBasePromise) {
        resolvedBasePromise = resolveOpencodeBase().catch((err) => {
            resolvedBasePromise = null;
            throw err;
        });
    }
    return resolvedBasePromise;
}

function resetOpencodeConnection() {
    resolvedBasePromise = null;
    discoveredBase = "";
    modeCache.clear();
}

async function detectOpencodeMode(base) {
    const forced = String(process.env.OPENCODE_API_MODE || "auto").toLowerCase();
    if (forced === "v1" || forced === "v2") return forced;
    if (modeCache.has(base)) return modeCache.get(base);

    const headers = authHeaders(base);
    try {
        const info = await httpJson(`${base}/api/info`, { headers }, 3000);
        if (info && (info.version || info.pid)) {
            modeCache.set(base, "v2");
            return "v2";
        }
    } catch (err) {
        /* lanjut cek v1 */
    }
    try {
        const data = await httpJson(`${base}/provider`, { headers }, 3000);
        if (data && (Array.isArray(data.providers) || (data.data && data.data.providers))) {
            modeCache.set(base, "v1");
            return "v1";
        }
    } catch (err) {
        /* default */
    }
    const fallback = "v2";
    modeCache.set(base, fallback);
    return fallback;
}

/* ----------------------------- OpenCode: model ----------------------------- */

function detectFreeModel(modelID, meta) {
    if (meta && (meta.free === true || meta.isFree === true)) return true;
    const cost = meta && meta.cost;
    if (Array.isArray(cost) && cost.length) {
        const allZero = cost.every((tier) => {
            const input = Number(tier && tier.input);
            const output = Number(tier && tier.output);
            return (!Number.isFinite(input) || input === 0) && (!Number.isFinite(output) || output === 0);
        });
        if (allZero) return true;
    } else if (cost && typeof cost === "object") {
        const input = Number(cost.input);
        const output = Number(cost.output);
        if ((!Number.isFinite(input) || input === 0) && (!Number.isFinite(output) || output === 0)) {
            return true;
        }
    }
    const id = String(modelID || "");
    const name = String((meta && meta.name) || "");
    return /(^|[-_.])free($|[-_.])/i.test(id) || /\(free\)/i.test(name) || /\bfree\b/i.test(name);
}

function detectVisionModel(modelID, meta, providerID) {
    const caps = meta && meta.capabilities;
    if (caps && Array.isArray(caps.input)) {
        return caps.input.map((x) => String(x).toLowerCase()).includes("image") ? 1 : 0;
    }
    const text = `${modelID || ""} ${(meta && meta.name) || ""}`.toLowerCase();
    if (/\b(vl|vision|llava|moondream|bakllava|multimodal)\b/.test(text)) return 1;
    if (String(providerID || "").toLowerCase() === "copilot") return 1;
    return 0;
}

function defaultProviderPriority(providerID) {
    const id = String(providerID || "").toLowerCase();
    if (id === "opencode") return 0;
    if (id === "google") return 100;
    if (id === "ollama") return 150;
    if (id === "copilot") return 200;
    return 100;
}

function parseV2Models(data) {
    const list = (data && data.data) || [];
    if (!Array.isArray(list)) return [];
    return list
        .filter((model) => model && model.modelID && model.providerID && model.enabled !== false)
        .map((model) => ({
            providerID: String(model.providerID),
            modelID: String(model.modelID),
            name: String(model.name || model.modelID),
            free: detectFreeModel(model.modelID, model),
            supportsVision: detectVisionModel(model.modelID, model, model.providerID),
            priority: defaultProviderPriority(model.providerID),
        }));
}

function parseGatewayModels(data) {
    const out = [];
    const list =
        (data && data.providers) ||
        (data && data.data && data.data.providers) ||
        (Array.isArray(data) ? data : []);
    if (!Array.isArray(list)) return out;

    for (const provider of list) {
        if (!provider) continue;
        const providerID = provider.id || provider.providerID || provider.provider || provider.name;
        if (!providerID) continue;
        const models = provider.models || provider.modelList || {};
        if (Array.isArray(models)) {
            for (const model of models) {
                const id = model && (model.id || model.modelID || model.name);
                if (!id) continue;
                out.push({
                    providerID: String(providerID),
                    modelID: String(id),
                    name: String((model && model.name) || id),
                    free: detectFreeModel(id, model),
                    supportsVision: detectVisionModel(id, model, providerID),
                    priority: defaultProviderPriority(providerID),
                });
            }
        } else {
            for (const [id, meta] of Object.entries(models)) {
                out.push({
                    providerID: String(providerID),
                    modelID: String(id),
                    name: String((meta && meta.name) || id),
                    free: detectFreeModel(id, meta),
                    supportsVision: detectVisionModel(id, meta, providerID),
                    priority: defaultProviderPriority(providerID),
                });
            }
        }
    }
    return out;
}

async function listOpencodeModels() {
    const base = await getOpencodeBase();
    const mode = await detectOpencodeMode(base);
    const headers = authHeaders(base);

    if (mode === "v2") {
        const data = await httpJson(`${base}/api/model?types=chat`, { headers }, 15000);
        // Ollama dikelola langsung oleh transport lokal (bukan lewat gateway),
        // supaya urutan "paling ringan" dan fallback terakhir tetap akurat.
        return parseV2Models(data).filter((model) => model.providerID !== "ollama");
    }

    for (const endpoint of ["/provider", "/providers", "/config/providers"]) {
        try {
            const data = await httpJson(`${base}${endpoint}`, { headers }, 10000);
            const models = parseGatewayModels(data).filter((model) => model.providerID !== "ollama");
            if (models.length) return models;
        } catch (err) {
            /* endpoint tidak tersedia -> coba berikutnya */
        }
    }
    return [];
}

/* ----------------------------- OpenCode: kirim prompt ----------------------------- */

function combinePrompt(systemPrompt, prompt) {
    const system = String(systemPrompt || "").trim();
    const user = String(prompt || "").trim();
    if (!system) return user;
    return `<system>\n${system}\n</system>\n\n<user>\n${user}\n</user>`;
}

function buildV1Parts(prompt, attachments) {
    const parts = [{ type: "text", text: String(prompt || "") }];
    (attachments || []).forEach((att) => {
        if (!att) return;
        if (att.url) {
            parts.push({
                type: "file",
                mime: att.mime || "image/png",
                filename: att.filename || att.displayName || "image",
                url: att.url,
            });
        } else if (att.path) {
            parts.push({
                type: "file",
                mime: att.mime || "image/png",
                filename: att.displayName || path.basename(att.path),
                url: `file://${att.path}`,
            });
        }
    });
    return parts;
}

function buildV2Files(attachments) {
    const files = [];
    (attachments || []).forEach((att) => {
        if (!att) return;
        const name = att.displayName || att.filename || (att.path ? path.basename(att.path) : "image");
        if (att.url) {
            files.push({ uri: String(att.url), name });
        } else if (att.path) {
            files.push({ uri: `file://${att.path}`, name });
        } else if (att.data) {
            files.push({
                uri: `data:${att.mime || "image/png"};base64,${att.data}`,
                name,
            });
        }
    });
    return files;
}

function extractV1Reply(data) {
    const payload = (data && data.data) || data;
    if (!payload) return "";
    if (Array.isArray(payload.parts)) {
        return payload.parts
            .filter((part) => part && part.type === "text" && part.text)
            .map((part) => String(part.text))
            .join("")
            .trim();
    }
    if (typeof payload.text === "string") return payload.text.trim();
    if (typeof payload.content === "string") return payload.content.trim();
    return "";
}

function extractV2Reply(message) {
    if (!message || !Array.isArray(message.content)) return "";
    return message.content
        .filter((part) => part && part.type === "text" && part.text)
        .map((part) => String(part.text))
        .join("")
        .trim();
}

async function deleteSession(base, sessionID, headers) {
    try {
        await httpJson(`${base}/api/session/${encodeURIComponent(sessionID)}`, {
            method: "DELETE",
            headers,
        }, 5000);
    } catch (err) {
        try {
            await httpJson(`${base}/session/${encodeURIComponent(sessionID)}`, {
                method: "DELETE",
                headers,
            }, 5000);
        } catch (err2) {
            /* sesi bisa dibiarkan; tidak memengaruhi jawaban */
        }
    }
}

async function waitV2Reply(base, sessionID, headers, timeout) {
    const started = Date.now();
    let lastText = "";
    let lastError = null;

    while (Date.now() - started < timeout) {
        await sleep(OPENCODE_POLL_INTERVAL);
        let data;
        try {
            data = await httpJson(
                `${base}/api/session/${encodeURIComponent(sessionID)}/message?order=asc&limit=100`,
                { headers },
                15000
            );
        } catch (err) {
            lastError = err;
            continue;
        }
        const messages = (data && data.data) || [];
        const assistants = messages.filter((message) => message && message.type === "assistant");
        if (!assistants.length) continue;
        const message = assistants[assistants.length - 1];

        if (message.error) {
            const error = new Error(
                message.error.message || `OpenCode error${message.error.type ? ` (${message.error.type})` : ""}`
            );
            error.status = Number(message.error.status) || 502;
            error.retryAfterMs = Number(message.error.retryAfterMs) || 0;
            error.response = { status: error.status, data: message.error };
            throw error;
        }

        const text = extractV2Reply(message);
        if (text) lastText = text;
        const completed = Boolean(
            (message.time && message.time.completed) ||
            message.finish ||
            (message.time && message.time.streamed && !text)
        );
        if (completed) {
            if (!text) throw new Error("OpenCode tidak mengembalikan jawaban");
            return text;
        }
    }

    if (lastText) return lastText;
    const error = lastError || new Error(`Timeout ${timeout}ms menunggu jawaban OpenCode`);
    if (!error.status) error.status = 504;
    throw error;
}

async function sendOpencodeV2({ base, providerID, modelID, prompt, systemPrompt, attachments, timeout }) {
    const headers = authHeaders(base);
    const createBody = {
        title: "Northpers AI",
        model: { providerID, id: modelID },
        // Public chat tidak boleh menjalankan tool apa pun di server.
        permissions: [{ action: "*", resource: "*", effect: "deny" }],
    };
    if (OPENCODE_DIRECTORY) createBody.location = { directory: OPENCODE_DIRECTORY };

    const created = await httpJson(`${base}/api/session`, {
        method: "POST",
        headers,
        body: JSON.stringify(createBody),
    }, 20000);
    const sessionID =
        (created && created.data && created.data.id) ||
        (created && created.id) ||
        (created && created.sessionID);
    if (!sessionID) throw new Error("OpenCode Server tidak mengembalikan session id");

    try {
        const text = combinePrompt(systemPrompt, prompt);
        const files = buildV2Files(attachments);
        await httpJson(`${base}/api/session/${encodeURIComponent(sessionID)}/prompt`, {
            method: "POST",
            headers,
            body: JSON.stringify(files.length ? { text, files } : { text }),
        }, timeout);
        return await waitV2Reply(base, sessionID, headers, timeout);
    } finally {
        deleteSession(base, sessionID, headers);
    }
}

async function sendOpencodeV1({ base, providerID, modelID, prompt, systemPrompt, attachments, timeout }) {
    const headers = authHeaders(base);
    const created = await httpJson(`${base}/session`, {
        method: "POST",
        headers,
        body: "{}",
    }, 15000);
    const sessionID =
        (created && created.id) ||
        (created && created.sessionID) ||
        (created && created.sessionId) ||
        (created && created.data && created.data.id);
    if (!sessionID) throw new Error("OpenCode Server tidak mengembalikan session id");

    try {
        const data = await httpJson(`${base}/session/${encodeURIComponent(sessionID)}/message`, {
            method: "POST",
            headers,
            body: JSON.stringify({
                model: { providerID, modelID },
                parts: buildV1Parts(prompt, attachments),
                system: systemPrompt,
            }),
        }, timeout);
        const reply = extractV1Reply(data);
        if (!reply) throw new Error("OpenCode tidak mengembalikan jawaban");
        return reply;
    } finally {
        deleteSession(base, sessionID, headers);
    }
}

async function sendOpencodePrompt({
    providerID,
    modelID,
    prompt,
    systemPrompt,
    attachments = [],
    timeout = OPENCODE_TIMEOUT,
}) {
    const base = await getOpencodeBase();
    const mode = await detectOpencodeMode(base);
    const generationTimeout = Math.max(
        OPENCODE_MIN_GENERATION_TIMEOUT,
        Number(timeout) || OPENCODE_TIMEOUT
    );
    if (mode === "v2") {
        return sendOpencodeV2({
            base,
            providerID,
            modelID,
            prompt,
            systemPrompt,
            attachments,
            timeout: generationTimeout
        });
    }
    return sendOpencodeV1({
        base,
        providerID,
        modelID,
        prompt,
        systemPrompt,
        attachments,
        timeout: generationTimeout
    });
}

/* ----------------------------- Ollama lokal ----------------------------- */

let ollamaCache = null;
let ollamaCacheAt = 0;

/**
 * Daftar model Ollama langsung dari server lokal (bukan lewat OpenCode),
 * diurutkan dari yang paling ringan (size terkecil) ke paling besar.
 * Priority 1000+ membuat Ollama selalu menjadi fallback terakhir.
 */
async function listOllamaModels() {
    if (ollamaCache && Date.now() - ollamaCacheAt < 60000) return ollamaCache;
    try {
        const data = await httpJson(`${OLLAMA_SERVER}/api/tags`, {}, 5000);
        const list = (data && data.models) || [];
        const models = list
            .map((model) => {
                const name = String(model.name || model.model || "").trim();
                if (!name) return null;
                const size = Number(model.size) || 0;
                const details = model.details || {};
                const text = `${name} ${details.family || ""} ${details.parameter_size || ""}`.toLowerCase();
                return {
                    providerID: "ollama",
                    modelID: name,
                    name,
                    free: true,
                    supportsVision: /llava|vision|vl|moondream|bakllava|clip/.test(text) ? 1 : 0,
                    priority: 1000,
                    size,
                };
            })
            .filter(Boolean)
            .sort((a, b) => a.size - b.size || a.modelID.localeCompare(b.modelID));

        models.forEach((model, index) => {
            model.priority = 1000 + index;
            delete model.size;
        });
        ollamaCache = models;
        ollamaCacheAt = Date.now();
        return models;
    } catch (err) {
        return [];
    }
}

async function sendOllamaPrompt({
    model,
    prompt,
    systemPrompt,
    attachments = [],
    timeout = OLLAMA_TIMEOUT,
}) {
    const models = await listOllamaModels();
    if (!models.length) {
        throw new Error(
            `Ollama lokal tidak tersedia di ${OLLAMA_SERVER}. Jalankan "ollama serve" lalu coba lagi.`
        );
    }

    let target = model ? models.find((item) => item.modelID === model) : null;
    if (!target) {
        // Fallback terakhir: model paling ringan. Kalau ada gambar, cari model
        // vision paling ringan yang tersedia.
        target = (attachments.length && models.find((item) => item.supportsVision)) || models[0];
    } else if (attachments.length && !target.supportsVision) {
        const vision = models.find((item) => item.supportsVision);
        if (vision) target = vision;
    }

    const messages = [];
    if (systemPrompt) {
        messages.push({ role: "system", content: String(systemPrompt) });
    }
    const userMessage = { role: "user", content: String(prompt || "") };
    const images = [];
    for (const attachment of attachments || []) {
        if (!attachment || !attachment.path) continue;
        try {
            images.push(fs.readFileSync(attachment.path).toString("base64"));
        } catch (err) {
            /* lewati gambar yang tidak bisa dibaca */
        }
    }
    if (images.length) userMessage.images = images;
    messages.push(userMessage);

    const data = await httpJson(
        `${OLLAMA_SERVER}/api/chat`,
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                model: target.modelID,
                messages,
                stream: false,
                keep_alive: "5m",
            }),
        },
        timeout
    );

    const reply = data && data.message && data.message.content;
    if (!reply || !String(reply).trim()) throw new Error("Ollama tidak mengembalikan jawaban");
    return String(reply);
}

async function getOllamaInfo() {
    try {
        const models = await listOllamaModels();
        return {
            base: OLLAMA_SERVER,
            models: models.map((model) => ({
                modelID: model.modelID,
                name: model.name,
                priority: model.priority,
                supportsVision: model.supportsVision,
            })),
        };
    } catch (err) {
        return { base: OLLAMA_SERVER, models: [], error: err.message };
    }
}

/* ----------------------------- Registry ----------------------------- */

const PROVIDER_META = {
    opencode: { label: "OpenCode Server", transport: "opencode" },
    ollama: { label: "Ollama (lokal)", transport: "ollama" },
    google: { label: "Google (via OpenCode)", transport: "opencode" },
    copilot: { label: "GitHub Copilot", transport: "copilot" },
};

function resolveProvider(provider) {
    const key = String(provider || "").trim();
    const meta = PROVIDER_META[key];
    if (meta) return { key, label: meta.label, transport: meta.transport };
    // Provider lain diasumsikan tersedia lewat OpenCode gateway.
    return { key, label: `${key || "unknown"} (via OpenCode)`, transport: "opencode" };
}

function listKnownProviders() {
    return Object.entries(PROVIDER_META).map(([key, meta]) => ({
        key,
        label: meta.label,
        transport: meta.transport,
    }));
}

async function sendPrompt({
    provider,
    model,
    prompt,
    systemPrompt,
    attachments = [],
    timeout = 120000,
}) {
    const target = resolveProvider(provider);
    if (target.transport === "copilot") {
        const { sendCopilotPrompt } = require("./copilotAiClient");
        return sendCopilotPrompt({ model, prompt, systemPrompt, attachments, timeout });
    }
    if (target.transport === "ollama") {
        return sendOllamaPrompt({ model, prompt, systemPrompt, attachments, timeout });
    }
    return sendOpencodePrompt({
        providerID: target.key,
        modelID: model,
        prompt,
        systemPrompt,
        attachments,
        timeout,
    });
}

async function listProviderModels(provider) {
    const key = String(provider || "opencode").trim();
    if (key === "ollama") {
        return listOllamaModels();
    }
    if (key === "copilot") {
        const { listCopilotModels } = require("./copilotAiClient");
        const list = await listCopilotModels();
        return (list || [])
            .filter((model) => model && model.id)
            .map((model) => ({
                providerID: "copilot",
                modelID: String(model.id),
                name: String(model.name || model.id),
                free: detectFreeModel(model.id, model),
                supportsVision: detectVisionModel(model.id, model, "copilot"),
                priority: defaultProviderPriority("copilot"),
            }));
    }

    const all = await listOpencodeModels();
    if (key === "opencode" || key === "all") return all;
    return all.filter((model) => model.providerID === key);
}

async function testProvider(provider, model) {
    return sendPrompt({
        provider,
        model,
        prompt: "Balas dengan satu kata: OK",
        systemPrompt: "Kamu adalah bot uji. Balas HANYA dengan satu kata: OK",
        timeout: 30000,
    });
}

async function getOpencodeInfo() {
    const base = await getOpencodeBase();
    const mode = await detectOpencodeMode(base);
    const headers = authHeaders(base);
    let info = null;
    try {
        info = mode === "v2"
            ? await httpJson(`${base}/api/info`, { headers }, 5000)
            : await httpJson(`${base}/app`, { headers }, 5000);
    } catch (err) {
        info = { error: err.message };
    }
    return { base, mode, info };
}

module.exports = {
    OPENCODE_SERVER: DEFAULT_OPENCODE_SERVER,
    OLLAMA_SERVER,
    resolveProvider,
    listKnownProviders,
    listProviderModels,
    listOpencodeModels,
    listOllamaModels,
    sendPrompt,
    testProvider,
    getOpencodeBase,
    getOpencodeInfo,
    getOllamaInfo,
    resetOpencodeConnection,
};
