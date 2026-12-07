/**
 * catalogStore — layer override admin untuk katalog statis.
 *
 * NORTHLINE_CATALOG (backend/routes/catalog.js) berisi data bawaan produk.
 * Admin bisa menambah / mengubah / menyembunyikan produk lewat panel admin;
 * perubahan itu disimpan di backend/data/catalog_overrides.json dan digabung
 * di atas data bawaan setiap kali katalog dibaca (lihat getMerged()).
 *
 * Tidak ada file yang hilang/terupdate di disk — "menghapus produk" di admin
 * hanya menambahkan id ke daftar `hidden` di file override (bisa dikembalikan
 * dengan mengedit/menghapus file itu).
 */

const fs = require("fs");
const path = require("path");

const OVERRIDES_PATH = path.join(__dirname, "..", "data", "catalog_overrides.json");
const ADMIN_CATALOG_PATH = path.join(__dirname, "..", "data", "catalog-products.json");

const PATCH_KEYS = new Set([
  "name",
  "price",
  "oldPrice",
  "stock",
  "deskripsi",
  "categories",
  "sizes",
  "colors",
  "models",
  "images",
  "avgRating",
  "totalReviews",
]);

let cachedRaw = null; // { mtimeMs, data }
let cachedAdminCatalog = null; // { mtimeMs, list }

function emptyOverrides() {
  return { hidden: [], updated: {}, custom: [] };
}

function normalize(overrides) {
  const out = emptyOverrides();
  if (!overrides || typeof overrides !== "object") return out;
  out.hidden = Array.isArray(overrides.hidden)
    ? [...new Set(overrides.hidden.map(Number).filter((n) => Number.isFinite(n) && n > 0))]
    : [];
  out.updated =
    overrides.updated && typeof overrides.updated === "object" && !Array.isArray(overrides.updated)
      ? overrides.updated
      : {};
  out.custom = Array.isArray(overrides.custom) ? overrides.custom : [];
  return out;
}

function readOverrides() {
  try {
    const stat = fs.statSync(OVERRIDES_PATH);
    if (cachedRaw && cachedRaw.mtimeMs === stat.mtimeMs) return cachedRaw.data;
    const parsed = JSON.parse(fs.readFileSync(OVERRIDES_PATH, "utf8"));
    const data = normalize(parsed);
    cachedRaw = { mtimeMs: stat.mtimeMs, data };
    return data;
  } catch (e) {
    return emptyOverrides();
  }
}

function writeOverrides(data) {
  const normalized = normalize(data);
  fs.mkdirSync(path.dirname(OVERRIDES_PATH), { recursive: true });
  fs.writeFileSync(OVERRIDES_PATH, JSON.stringify(normalized, null, 2) + "\n", "utf8");
  cachedRaw = null;
  return normalized;
}

function toStringArray(value, maxItems = 40, maxLen = 300) {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => String(v == null ? "" : v).trim())
    .filter(Boolean)
    .slice(0, maxItems)
    .map((v) => v.slice(0, maxLen));
}

function toUrlArray(value) {
  return toStringArray(value, 20, 1000).filter((u) => /^(https?:\/\/|\/)/.test(u));
}

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Bersihkan patch produk dari input admin. Melempar Error jika tidak valid sama sekali. */
function sanitizePatch(patch, { partial = true } = {}) {
  if (!patch || typeof patch !== "object") return {};
  const out = {};
  for (const [key, value] of Object.entries(patch)) {
    if (!PATCH_KEYS.has(key)) continue;
    switch (key) {
      case "name":
        out.name = String(value || "").trim().slice(0, 200);
        break;
      case "deskripsi":
        out.deskripsi = String(value || "").slice(0, 10000);
        break;
      case "price": {
        const n = Number(value);
        if (Number.isFinite(n) && n >= 0) out.price = Math.round(n);
        break;
      }
      case "oldPrice":
        out.oldPrice = toNumberOrNull(value);
        break;
      case "stock": {
        const n = Number(value);
        out.stock = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
        break;
      }
      case "avgRating": {
        const n = Number(value);
        out.avgRating = Number.isFinite(n) ? Math.min(5, Math.max(0, n)) : undefined;
        break;
      }
      case "totalReviews": {
        const n = Number(value);
        out.totalReviews = Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
        break;
      }
      case "categories":
        out.categories = toStringArray(value, 20, 40).map((v) => v.toLowerCase());
        break;
      case "sizes":
        out.sizes = toStringArray(value, 40, 40);
        break;
      case "colors":
        out.colors = toStringArray(value, 40, 40);
        break;
      case "models":
        out.models = toStringArray(value, 40, 60);
        break;
      case "images":
        out.images = toUrlArray(value);
        break;
      default:
        break;
    }
    if (out[key] === undefined) delete out[key];
  }
  return out;
}

/** Baca katalog produk dari panel admin (backend/data/catalog-products.json). */
function readAdminCatalog() {
  try {
    const stat = fs.statSync(ADMIN_CATALOG_PATH);
    if (cachedAdminCatalog && cachedAdminCatalog.mtimeMs === stat.mtimeMs) {
      return cachedAdminCatalog.list;
    }
    const parsed = JSON.parse(fs.readFileSync(ADMIN_CATALOG_PATH, "utf8"));
    const list = (Array.isArray(parsed) ? parsed : [])
      .filter((p) => p && Number.isFinite(Number(p.id)) && p.name)
      .map((p) => ({ ...p, id: Number(p.id) }));
    cachedAdminCatalog = { mtimeMs: stat.mtimeMs, list };
    return list;
  } catch (e) {
    return [];
  }
}

/**
 * Katalog dasar = NORTHLINE_CATALOG + produk dari admin yang belum ada di
 * katalog statis (mis. produk baru hasil input panel admin).
 */
function getBaseCatalog(baseCatalog) {
  const base = Array.isArray(baseCatalog) ? baseCatalog : [];
  const known = new Set(base.map((p) => Number(p && p.id)));
  const extras = readAdminCatalog().filter((p) => !known.has(Number(p.id)));
  return extras.length ? base.concat(extras) : base.slice();
}

/** mtime katalog admin + override, dipakai untuk invalidasi cache produk. */
function sourceMtimeMs() {
  let mtime = 0;
  for (const file of [OVERRIDES_PATH, ADMIN_CATALOG_PATH]) {
    try {
      mtime = Math.max(mtime, fs.statSync(file).mtimeMs);
    } catch (e) {
      /* file belum ada */
    }
  }
  return mtime;
}

/** Gabungkan katalog bawaan + override admin. Selalu kembalikan array baru. */
function getMerged(baseCatalog) {
  const base = getBaseCatalog(baseCatalog);
  const overrides = readOverrides();
  const hidden = new Set(overrides.hidden);
  const updated = overrides.updated || {};

  const patched = base
    .filter((p) => p && !hidden.has(Number(p.id)))
    .map((p) => {
      const patch = updated[String(p.id)];
      if (!patch) return { ...p };
      return { ...p, ...sanitizePatch(patch), id: p.id };
    });

  for (const custom of overrides.custom) {
    if (!custom || hidden.has(Number(custom.id))) continue;
    const baseEntry = { ...custom };
    const patch = updated[String(custom.id)];
    const merged = patch ? { ...baseEntry, ...sanitizePatch(patch) } : baseEntry;
    if (!merged.name || !Number.isFinite(Number(merged.price))) continue;
    merged.id = Number(merged.id);
    patched.push(merged);
  }

  return patched;
}

function listHiddenAndCustom() {
  return readOverrides();
}

function nextCustomId() {
  const overrides = readOverrides();
  let maxId = 200000;
  for (const custom of overrides.custom) {
    const id = Number(custom && custom.id);
    if (Number.isFinite(id) && id > maxId) maxId = id;
  }
  return maxId + 1;
}

function createProduct(data) {
  const patch = sanitizePatch(data);
  if (!patch.name) {
    const err = new Error("Nama produk wajib diisi");
    err.statusCode = 400;
    throw err;
  }
  if (!Number.isFinite(Number(patch.price)) || Number(patch.price) <= 0) {
    const err = new Error("Harga Setelah Discount wajib diisi dan harus lebih dari 0");
    err.statusCode = 400;
    throw err;
  }
  const overrides = readOverrides();
  const product = {
    id: nextCustomId(),
    name: patch.name,
    price: Math.round(Number(patch.price)),
    oldPrice: patch.oldPrice != null ? patch.oldPrice : null,
    avgRating: 5,
    totalReviews: 1,
    images: Array.isArray(patch.images) ? patch.images : [],
    colors: Array.isArray(patch.colors) ? patch.colors : [],
    sizes: Array.isArray(patch.sizes) ? patch.sizes : [],
    models: Array.isArray(patch.models) ? patch.models : [],
    categories: Array.isArray(patch.categories) ? patch.categories : [],
    stock: Number.isFinite(Number(patch.stock)) ? Number(patch.stock) : 0,
    deskripsi: patch.deskripsi || "",
  };
  overrides.custom.push(product);
  writeOverrides(overrides);
  return product;
}

/** Cari id sebagai produk bawaan atau produk custom. */
function findAny(baseCatalog, id) {
  const numId = Number(id);
  if (!Number.isFinite(numId)) return null;
  const base = (Array.isArray(baseCatalog) ? baseCatalog : []).find((p) => Number(p.id) === numId);
  if (base) return { source: "base", product: base };
  const overrides = readOverrides();
  const custom = overrides.custom.find((p) => Number(p.id) === numId);
  if (custom) return { source: "custom", product: custom };
  return null;
}

function updateProduct(baseCatalog, id, patchInput) {
  const numId = Number(id);
  if (!Number.isFinite(numId)) {
    const err = new Error("ID produk tidak valid");
    err.statusCode = 400;
    throw err;
  }
  const found = findAny(baseCatalog, numId);
  if (!found) {
    const err = new Error("Produk tidak ditemukan");
    err.statusCode = 404;
    throw err;
  }
  const patch = sanitizePatch(patchInput);
  if (patch.name !== undefined && !patch.name) {
    const err = new Error("Nama produk tidak boleh kosong");
    err.statusCode = 400;
    throw err;
  }
  if (patch.price !== undefined && (!Number.isFinite(patch.price) || patch.price <= 0)) {
    const err = new Error("Harga Setelah Discount harus lebih dari 0");
    err.statusCode = 400;
    throw err;
  }
  const overrides = readOverrides();
  if (found.source === "custom") {
    overrides.custom = overrides.custom.map((p) =>
      Number(p.id) === numId ? { ...p, ...patch, id: numId } : p,
    );
    // Patch individual untuk custom juga disimpan agar konsisten dengan getMerged().
    delete overrides.updated[String(numId)];
  } else {
    overrides.updated[String(numId)] = {
      ...(overrides.updated[String(numId)] || {}),
      ...patch,
    };
  }
  writeOverrides(overrides);
  const merged = getMerged(baseCatalog).find((p) => Number(p.id) === numId) || null;
  return merged;
}

function hideProduct(baseCatalog, id) {
  const numId = Number(id);
  if (!Number.isFinite(numId)) {
    const err = new Error("ID produk tidak valid");
    err.statusCode = 400;
    throw err;
  }
  const found = findAny(baseCatalog, numId);
  if (!found) {
    const err = new Error("Produk tidak ditemukan");
    err.statusCode = 404;
    throw err;
  }
  const overrides = readOverrides();
  if (!overrides.hidden.includes(numId)) overrides.hidden.push(numId);
  writeOverrides(overrides);
  return true;
}

/** Callback invalidasi cache (diregister oleh catalog.js). */
const invalidators = [];
function registerInvalidate(fn) {
  if (typeof fn === "function" && !invalidators.includes(fn)) invalidators.push(fn);
}
function invalidateAll() {
  for (const fn of invalidators) {
    try { fn(); } catch (e) { /* abaikan */ }
  }
}

module.exports = {
  OVERRIDES_PATH,
  ADMIN_CATALOG_PATH,
  readOverrides,
  writeOverrides,
  getBaseCatalog,
  getMerged,
  sourceMtimeMs,
  createProduct,
  updateProduct,
  hideProduct,
  sanitizePatch,
  registerInvalidate,
  invalidateAll,
};
