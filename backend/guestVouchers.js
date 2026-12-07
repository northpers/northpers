// Guest voucher helpers: claimed-by-IP guest vouchers usable at checkout.
const db = require('./config/db');
const { cachedQuery, invalidate } = require('./config/redis');
const {
  findVoucher,
  isVoucherExpired,
  productMatchesCategories,
  computeVoucherDiscount,
} = require('./voucher');

// Same client-IP notion used by the guest claim endpoint (X-Forwarded-For
// first entry, falling back to the direct peer address).
function getGuestClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  let ip = forwarded ? forwarded.split(',')[0].trim() : '';
  if (!ip) ip = req.ip || (req.connection && req.connection.remoteAddress) || (req.socket && req.socket.remoteAddress) || 'unknown';
  return String(ip).replace('::ffff:', '');
}

async function ensureGuestClaimsTable() {
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS voucher_guest_claims (
        id INT AUTO_INCREMENT PRIMARY KEY,
        client_ip VARCHAR(45) NOT NULL,
        voucher_code VARCHAR(50) NOT NULL,
        claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP NULL DEFAULT NULL,
        used_at TIMESTAMP NULL DEFAULT NULL,
        used_order_id VARCHAR(64) NULL DEFAULT NULL,
        UNIQUE KEY unique_guest_voucher (client_ip, voucher_code)
      )
    `);
    await db.execute('ALTER TABLE voucher_guest_claims ADD COLUMN IF NOT EXISTS used_at TIMESTAMP NULL DEFAULT NULL');
    await db.execute('ALTER TABLE voucher_guest_claims ADD COLUMN IF NOT EXISTS used_order_id VARCHAR(64) NULL DEFAULT NULL');
  } catch (e) {
    console.error('ensure guest claims table error:', e.message);
  }
}

// Map of voucher_code -> 'claimed' | 'used' for this IP (non-expired claim rows).
async function getGuestClaimsMap(ip) {
  const cacheKey = `guest:claims:${ip}`;
  return cachedQuery(cacheKey, 300, async () => {
    try {
      await ensureGuestClaimsTable();
      const [rows] = await db.execute(
        'SELECT voucher_code, used_at FROM voucher_guest_claims WHERE client_ip = ? AND (expires_at IS NULL OR expires_at > NOW())',
        [ip]
      );
      const map = {};
      rows.forEach((r) => { map[r.voucher_code] = r.used_at ? 'used' : 'claimed'; });
      return map;
    } catch (e) {
      console.error('guest claims error:', e.message);
      return {};
    }
  });
}

async function getGuestClaim(ip, code) {
  try {
    await ensureGuestClaimsTable();
    const [rows] = await db.execute(
      'SELECT used_at FROM voucher_guest_claims WHERE client_ip = ? AND voucher_code = ? AND (expires_at IS NULL OR expires_at > NOW()) LIMIT 1',
      [ip, code]
    );
    if (rows.length === 0) return null;
    return rows[0].used_at ? 'used' : 'claimed';
  } catch (e) {
    console.error('guest claim lookup error:', e.message);
    return null;
  }
}

async function computeGuestVoucherDiscount(ip, voucherId, subtotal, quantity, productCategories) {
  const voucher = voucherId ? findVoucher(voucherId) : null;
  if (!voucher || voucher.group !== 'guest') return { discountAmount: 0, voucherLabel: '' };
  if (isVoucherExpired(voucher)) return { discountAmount: 0, voucherLabel: voucher.label };
  if (!productMatchesCategories(voucher, productCategories)) return { discountAmount: 0, voucherLabel: voucher.label };
  const state = await getGuestClaim(ip, voucher.code);
  if (state !== 'claimed') return { discountAmount: 0, voucherLabel: voucher.label };
  return computeVoucherDiscount(voucher, subtotal, quantity);
}

async function markGuestVoucherUsed(ip, voucherId, orderId) {
  const voucher = voucherId ? findVoucher(voucherId) : null;
  if (!ip || !voucher || voucher.group !== 'guest') return;
  try {
    await db.execute(
      'UPDATE voucher_guest_claims SET used_at = NOW(), used_order_id = ? WHERE client_ip = ? AND voucher_code = ? AND used_at IS NULL',
      [orderId || null, ip, voucher.code]
    );
    await invalidate(`guest:claims:${ip}`);
  } catch (e) {
    console.error('markGuestVoucherUsed skip:', e.message);
  }
}

module.exports = {
  getGuestClientIp,
  ensureGuestClaimsTable,
  getGuestClaimsMap,
  getGuestClaim,
  computeGuestVoucherDiscount,
  markGuestVoucherUsed,
};
