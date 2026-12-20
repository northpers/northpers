/**
 * Migration runner: menjalankan migrasi SQL di backend/migrations/ secara otomatis.
 *
 * - Setiap file .sql dilacak di tabel db_migrations setelah berhasil diterapkan.
 * - File yang gagal karena kondisi "sudah ada" (duplicate column/table/entry)
 *   dicatat sebagai applied agar server bisa jalan otomatis
 *   tanpa menghentikan service.
 * - Otomatis berjalan di startup server ("auto-update database").
 * - Boleh dijalankan berulang karena dilacak.
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const db = require('./db');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');
const TRACKER_TABLE = 'db_migrations';

let migrationPool = null;
function getMigrationPool() {
  if (!migrationPool) {
    const defaultSocket = '/run/mysqld/mysqld.sock';
    const socketPath = process.env.DB_SOCKET || (fs.existsSync(defaultSocket) ? defaultSocket : '');
    migrationPool = mysql.createPool({
      ...(socketPath ? { socketPath } : { host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT) || 3306 }),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      multipleStatements: true,
    });
  }
  return migrationPool;
}

async function ensureTracker() {
  await db.execute(`CREATE TABLE IF NOT EXISTS ${TRACKER_TABLE} (
    name VARCHAR(255) PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    status ENUM('applied', 'failed') NOT NULL DEFAULT 'applied'
  ) ENGINE=InnoDB`);
  const [cols] = await db.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = 'status'`,
    [TRACKER_TABLE],
  );
  if (!cols.length) {
    await db.execute(`ALTER TABLE ${TRACKER_TABLE} ADD COLUMN status ENUM('applied', 'failed') NOT NULL DEFAULT 'applied'`);
  }
}

async function listMigrationFiles() {
  return fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
}

async function getApplied() {
  await ensureTracker();
  const [rows] = await db.execute(`SELECT name FROM ${TRACKER_TABLE} WHERE status = 'applied'`);
  return new Set(rows.map((r) => r.name));
}

async function getFailed() {
  await ensureTracker();
  const [rows] = await db.execute(`SELECT name FROM ${TRACKER_TABLE} WHERE status = 'failed'`);
  return new Set(rows.map((r) => r.name));
}

async function getTrackerMap() {
  await ensureTracker();
  const [rows] = await db.execute(`SELECT name, status, applied_at FROM ${TRACKER_TABLE}`);
  const map = new Map();
  rows.forEach((r) => map.set(r.name, { status: r.status || 'applied', appliedAt: r.applied_at }));
  return map;
}

async function getLastMigrationRun() {
  const [rows] = await db.execute(`SELECT MAX(applied_at) AS lastRun FROM ${TRACKER_TABLE}`);
  return rows[0] ? rows[0].lastRun : null;
}

function isAlreadyExistsError(err) {
  const msg = String((err && (err.sqlMessage || err.message)) || '').toLowerCase();
  if (/duplicate (column|table|entry|key|name)|already exists/i.test(msg)) return true;
  const code = err && err.code;
  return code === 'ER_DUP_FIELD' || code === 'ER_DUP_KEY' || code === 'ER_DUP_ENTRY' || code === 'ER_TABLE_EXISTS_ERROR';
}

async function runMigrations() {
  await ensureTracker();
  const applied = await getApplied();
  const files = await listMigrationFiles();
  const result = { applied: [], alreadyApplied: [], failed: [], skipped: [] };
  const conn = await getMigrationPool().getConnection();
  try {
    for (const file of files) {
      if (applied.has(file)) {
        result.skipped.push(file);
        continue;
      }
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      try {
        await conn.query(sql);
        await db.execute(
          `INSERT INTO ${TRACKER_TABLE} (name, status) VALUES (?, 'applied') ON DUPLICATE KEY UPDATE status='applied', applied_at = CURRENT_TIMESTAMP()`,
          [file],
        );
        result.applied.push(file);
      } catch (err) {
        if (isAlreadyExistsError(err)) {
          // Sudah ada di database (migrasi dijalankan manual sebelumnya)
          await db.execute(
            `INSERT INTO ${TRACKER_TABLE} (name, status) VALUES (?, 'applied') ON DUPLICATE KEY UPDATE status='applied', applied_at = CURRENT_TIMESTAMP()`,
            [file],
          );
          result.alreadyApplied.push(file);
        } else {
          await db.execute(
            `INSERT INTO ${TRACKER_TABLE} (name, status) VALUES (?, 'failed') ON DUPLICATE KEY UPDATE status='failed', applied_at = NULL`,
            [file],
          );
          result.failed.push({ file, error: err.message });
          console.error(`[Migrations] Gagal terapkan ${file}:`, err.message);
        }
      }
    }
  } finally {
    await conn.release();
  }
  return result;
}

module.exports = {
  runMigrations,
  listMigrationFiles,
  getApplied,
  getFailed,
  getTrackerMap,
  getLastMigrationRun,
  ensureTracker,
  TRACKER_TABLE,
};
