'use strict';
// ADMIN API (Senior Police Inspector only): manage police personnel. Staff cannot self-register.
const express = require('express');
const { db, audit } = require('../db');
const C = require('../constants');
const { requireAuth, hashPassword, publicUser, passwordStrong } = require('../auth');
const { bad, str, normMobile } = require('../validate');

const r = express.Router();
r.use(requireAuth(['admin']));

function userFields(b, partial) {
  const o = {};
  const pick = (k, list) => { if (k in b || !partial) { const v = str(b[k]); if (!list.includes(v)) throw bad(k.toUpperCase() + '_INVALID'); o[k] = v; } };
  if ('full_name' in b || !partial) { o.full_name = str(b.full_name); if (o.full_name.length < 2 || o.full_name.length > 100) throw bad('NAME_REQUIRED'); }
  pick('rank', C.RANKS); pick('access_role', C.ACCESS_ROLES); pick('duty_role', C.DUTY_ROLES); pick('posting', C.POSTINGS);
  if ('badge_no' in b) { o.badge_no = str(b.badge_no).slice(0, 30) || null; }
  if ('phone' in b) { const p = str(b.phone); if (p && !normMobile(p)) throw bad('MOBILE_INVALID'); o.phone = p ? normMobile(p) : null; }
  return o;
}
const activeAdmins = () => db.prepare("SELECT COUNT(*) n FROM users WHERE access_role='admin' AND active=1").get().n;

r.get('/users', (req, res) => res.json({
  users: db.prepare('SELECT * FROM users ORDER BY active DESC, access_role, full_name').all().map(publicUser),
  options: { ranks: C.RANKS, duty_roles: C.DUTY_ROLES, postings: C.POSTINGS, access_roles: C.ACCESS_ROLES },
}));

r.post('/users', (req, res) => {
  const b = req.body || {};
  const username = str(b.username).toLowerCase();
  if (!/^[a-z0-9._]{3,30}$/.test(username)) throw bad('USERNAME_INVALID');
  if (db.prepare('SELECT 1 FROM users WHERE username=?').get(username)) throw bad('USERNAME_TAKEN');
  if (!passwordStrong(b.password)) throw bad('PASSWORD_WEAK');
  const f = userFields(b, false);
  const r2 = db.prepare(`INSERT INTO users(username,password_hash,full_name,rank,access_role,duty_role,posting,badge_no,phone,must_change_password,created_by)
    VALUES(@username,@h,@full_name,@rank,@access_role,@duty_role,@posting,@badge_no,@phone,1,@by)`)
    .run({ badge_no: null, phone: null, ...f, username, h: hashPassword(b.password), by: req.user.id });
  audit(req.user, 'USER_CREATED', `${username} ${f.access_role}/${f.rank}`, req.ip);
  res.status(201).json({ id: Number(r2.lastInsertRowid) });
});

r.patch('/users/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(id);
  if (!u) return res.status(404).json({ error: 'NOT_FOUND' });
  const b = req.body || {};
  const f = userFields(b, true);
  if ('active' in b) f.active = b.active ? 1 : 0;
  // Safety: the SPI cannot lock themselves out or remove the last admin.
  if (id === req.user.id && (f.active === 0 || (f.access_role && f.access_role !== 'admin'))) throw bad('CANNOT_SELF_DEMOTE');
  if (u.access_role === 'admin' && u.active && (f.active === 0 || (f.access_role && f.access_role !== 'admin')) && activeAdmins() <= 1) throw bad('LAST_ADMIN');
  if (!Object.keys(f).length) throw bad('NOTHING_TO_UPDATE');
  db.prepare(`UPDATE users SET ${Object.keys(f).map((k) => `${k}=@${k}`).join(',')}, updated_at=datetime('now') WHERE id=@id`).run({ ...f, id });
  audit(req.user, 'rank' in f || 'access_role' in f || 'active' in f ? 'USER_UPDATED' : 'USER_EDITED', `${u.username} ${Object.keys(f).join(',')}${'active' in f ? '=' + f.active : ''}`, req.ip);
  res.json({ ok: true });
});

r.post('/users/:id/reset-password', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(id);
  if (!u) return res.status(404).json({ error: 'NOT_FOUND' });
  if (!passwordStrong(req.body?.password)) throw bad('PASSWORD_WEAK');
  db.prepare("UPDATE users SET password_hash=?, must_change_password=1, failed_attempts=0, locked_until=NULL, updated_at=datetime('now') WHERE id=?").run(hashPassword(req.body.password), id);
  audit(req.user, 'PASSWORD_RESET', u.username, req.ip);
  res.json({ ok: true });
});

r.get('/audit', (req, res) => res.json({ items: db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 100').all() }));
module.exports = r;
