'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('./db');

function loadSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET !== 'change-me') return process.env.JWT_SECRET;
  // Fallback for local use: persist a random secret next to the database.
  const f = path.join(path.dirname(path.resolve(process.env.DB_PATH || path.join(__dirname, '..', 'data', 'x'))), '.jwt_secret');
  try { return fs.readFileSync(f, 'utf8').trim(); } catch {}
  const s = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(f, s, { mode: 0o600 });
  return s;
}
const SECRET = loadSecret();

const hashPassword = (p) => bcrypt.hashSync(p, 11);
const checkPassword = (p, h) => bcrypt.compareSync(p, h);
const signUser = (u) => jwt.sign({ sub: u.id, typ: 'staff' }, SECRET, { expiresIn: '8h' });
const signOtp = (otpId, mobile) => jwt.sign({ otp: otpId, mobile, typ: 'otp' }, SECRET, { expiresIn: '30m' });
const verifyOtpToken = (t) => { try { const p = jwt.verify(t, SECRET); return p.typ === 'otp' ? p : null; } catch { return null; } };

const publicUser = (u) => ({
  id: u.id, username: u.username, full_name: u.full_name, rank: u.rank, access_role: u.access_role,
  duty_role: u.duty_role, posting: u.posting, badge_no: u.badge_no, phone: u.phone,
  active: !!u.active, must_change_password: !!u.must_change_password, created_at: u.created_at,
});

/**
 * Authentication + role check. The user row is re-read on EVERY request, so a deactivated
 * account or a changed role takes effect immediately (no stale token privileges).
 * allowedRoles: array of access_role values; allowPwChange: let must_change_password users through.
 */
function requireAuth(allowedRoles, { allowPwChange = false } = {}) {
  return (req, res, next) => {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'AUTH_REQUIRED' });
    let p;
    try { p = jwt.verify(h.slice(7), SECRET); } catch { return res.status(401).json({ error: 'AUTH_REQUIRED' }); }
    if (p.typ !== 'staff') return res.status(401).json({ error: 'AUTH_REQUIRED' });
    const u = db.prepare('SELECT * FROM users WHERE id=?').get(p.sub);
    if (!u || !u.active) return res.status(401).json({ error: 'ACCOUNT_DISABLED' });
    if (!allowedRoles.includes(u.access_role)) return res.status(403).json({ error: 'FORBIDDEN' });
    if (u.must_change_password && !allowPwChange) return res.status(403).json({ error: 'PASSWORD_CHANGE_REQUIRED' });
    req.user = u;
    next();
  };
}

function passwordStrong(p) {
  return typeof p === 'string' && p.length >= 8 && p.length <= 100 && /[A-Za-z]/.test(p) && /\d/.test(p);
}

module.exports = { hashPassword, checkPassword, signUser, signOtp, verifyOtpToken, requireAuth, publicUser, passwordStrong };
