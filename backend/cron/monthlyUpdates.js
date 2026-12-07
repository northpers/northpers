/**
 * Maintenance bulanan: auto-update database (migrasi) + refresh data.
 * Jalan di tanggal 1 jam 00:10 (setelah logCleanup jam 00:05).
 */
const db = require('../config/db');
const { runMigrations } = require('../config/migrations');
const { aggregateDailyTraffic } = require('./logCleanup');

async function ensureDataUpdateTable() {
  await db.execute(`CREATE TABLE IF NOT EXISTS data_update_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    run_at DATETIME DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);
}

async function monthlyDataRefresh() {
  await ensureDataUpdateTable();
  const result = await runMigrations(); // auto-update database
  // Refresh aggregates bulanan: gap-fill daily_traffic dari server_logs
  try {
    await aggregateDailyTraffic();
  } catch (e) {
    console.error('[MonthlyUpdates] Aggregation error:', e.message);
  }
  await db.execute('INSERT INTO data_update_log (run_at) VALUES (NOW())');
  console.log(`[MonthlyUpdates] ${new Date().toISOString()} - migrations applied: ${result.applied.length}, alreadyApplied: ${result.alreadyApplied.length}, failed: ${result.failed.length}`);
  return result;
}

async function getMonthlyUpdateStatus() {
  await ensureDataUpdateTable();
  const [rows] = await db.execute('SELECT MAX(run_at) AS lastRun FROM data_update_log');
  return {
    lastMonthlyRun: rows[0] ? rows[0].lastRun : null,
    nextMonthlyRun: nextMonthlyRunTime().toISOString(),
  };
}

async function getMonthlyUpdateHistory(limit = 12) {
  await ensureDataUpdateTable();
  const n = Math.min(Math.max(1, Math.floor(Number(limit) || 12)), 100);
  const [rows] = await db.execute(`SELECT run_at FROM data_update_log ORDER BY id DESC LIMIT ${n}`);
  return rows.map((r) => r.run_at);
}

function nextMonthlyRunTime() {
  const now = new Date();
  const next = new Date(now);
  next.setMonth(next.getMonth() + 1, 1);
  next.setHours(0, 10, 0, 0);
  if (next.getTime() <= now.getTime()) {
    next.setMonth(next.getMonth() + 1);
  }
  return next;
}

function scheduleMonthly() {
  const next = nextMonthlyRunTime();
  const remaining = next.getTime() - Date.now();
  // Node timers overflow above 2^31-1 ms and fire immediately. When the next
  // run is further away, wake up at the maximum safe interval and re-check.
  const delay = Math.max(Math.min(remaining, 2147483647), 1000);
  setTimeout(() => {
    if (Date.now() < next.getTime()) {
      scheduleMonthly();
      return;
    }
    monthlyDataRefresh()
      .catch((e) => console.error('[MonthlyUpdates] Error:', e.message))
      .finally(scheduleMonthly);
  }, delay);
  console.log(`[MonthlyUpdates] Cron scheduled. Next run: ${next.toISOString()}`);
}

function startMonthlyUpdatesCron() {
  ensureDataUpdateTable().catch((e) => console.error('[MonthlyUpdates] ensure error:', e.message));
  scheduleMonthly();
}

module.exports = { monthlyDataRefresh, getMonthlyUpdateStatus, getMonthlyUpdateHistory, startMonthlyUpdatesCron };
