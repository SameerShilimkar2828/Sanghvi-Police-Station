'use strict';
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { db, audit } = require('../db');
const { checkPassword, hashPassword, signUser, requireAuth, publicUser, passwordStrong } = require('../auth');
const { bad, str } = require('../validate');

const r = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'RATE_LIMITED' } });
const MAX_FAILS = 5, LOCK_MIN = 15;

r.post('/login', loginLimiter, (req, res) => {
  const username = str(req.body?.username).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const u = username && db.prepare('SELECT * FROM users WHERE username=?').get(username);
  // Same response for unknown user / wrong password so usernames cannot be probed.
  if (!u) { checkPassword(password, '$2b$11$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali'); throw bad('LOGIN_FAILED'); }
  if (u.locked_until && new Date(u.locked_until + 'Z') > new Date()) return res.status(429).json({ error: 'ACCOUNT_LOCKED' });
  if (!checkPassword(password, u.password_hash)) {
    const fails = u.failed_attempts + 1;
    if (fails >= MAX_FAILS) {
      db.prepare("UPDATE users SET failed_attempts=0, locked_until=datetime('now', ?) WHERE id=?").run(`+${LOCK_MIN} minutes`, u.id);
      audit(u, 'LOGIN_LOCKED', null, req.ip);
    } else db.prepare('UPDATE users SET failed_attempts=? WHERE id=?').run(fails, u.id);
    throw bad('LOGIN_FAILED');
  }
  if (!u.active) return res.status(403).json({ error: 'ACCOUNT_DISABLED' });
  db.prepare('UPDATE users SET failed_attempts=0, locked_until=NULL WHERE id=?').run(u.id);
  audit(u, 'LOGIN', null, req.ip);
  res.json({ token: signUser(u), user: publicUser(u) });
});

r.get('/me', requireAuth(['staff', 'admin'], { allowPwChange: true }), (req, res) => res.json({ user: publicUser(req.user) }));

r.post('/change-password', requireAuth(['staff', 'admin'], { allowPwChange: true }), (req, res) => {
  const { current_password, new_password } = req.body || {};
  if (!checkPassword(String(current_password || ''), req.user.password_hash)) throw bad('CURRENT_PASSWORD_WRONG');
  if (!passwordStrong(new_password)) throw bad('PASSWORD_WEAK');
  if (new_password === current_password) throw bad('PASSWORD_SAME');
  db.prepare("UPDATE users SET password_hash=?, must_change_password=0, updated_at=datetime('now') WHERE id=?").run(hashPassword(new_password), req.user.id);
  audit(req.user, 'PASSWORD_CHANGED', null, req.ip);
  res.json({ ok: true });
});
module.exports = r;
