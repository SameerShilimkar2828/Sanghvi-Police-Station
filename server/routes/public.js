'use strict';
// PUBLIC API: no BNS lookup, no criminal classification, no access to other people's records.
const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');
const { db } = require('../db');
const C = require('../constants');
const { signOtp, verifyOtpToken } = require('../auth');
const { bad, str, normMobile, complaintFields } = require('../validate');
const { createComplaint } = require('../complaints');
const { sendSms } = require('../sms');

const r = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { files: C.MAX_FILES, fileSize: C.MAX_FILE_BYTES } });
const lim = (n, mins) => rateLimit({ windowMs: mins * 60 * 1000, limit: n, standardHeaders: true, legacyHeaders: false, message: { error: 'RATE_LIMITED' } });
const OTP_DEMO = (process.env.OTP_MODE || 'demo') === 'demo';
const hashOtp = (mobile, code) => crypto.createHash('sha256').update(`${mobile}:${code}`).digest('hex');

r.get('/config', (req, res) => res.json({
  station: C.STATION_NAME, area: C.AREA, categories: C.PUBLIC_CATEGORIES, localities: C.LOCALITIES,
  max_files: C.MAX_FILES, max_file_mb: C.MAX_FILE_BYTES / 1048576, otp_demo: OTP_DEMO,
}));

r.post('/otp/request', lim(20, 60), async (req, res) => {
  const mobile = normMobile(req.body?.mobile); if (!mobile) throw bad('MOBILE_INVALID');
  const since = Date.now() - 3600 * 1000;
  const n = db.prepare('SELECT COUNT(*) n FROM otps WHERE mobile=? AND created_at>?').get(mobile, since).n;
  if (n >= 5) return res.status(429).json({ error: 'OTP_LIMIT' });
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  db.prepare('INSERT INTO otps(mobile,code_hash,expires_at,created_at) VALUES(?,?,?,?)').run(mobile, hashOtp(mobile, code), Date.now() + 5 * 60 * 1000, Date.now());
  if (!OTP_DEMO) { try { await sendSms(mobile, `Sanghvi Police: your OTP is ${code}. Valid for 5 minutes.`); } catch { return res.status(502).json({ error: 'SMS_FAILED' }); } }
  res.json({ ok: true, expires_in: 300, ...(OTP_DEMO ? { demo_otp: code } : {}) });
});

r.post('/otp/verify', lim(30, 15), (req, res) => {
  const mobile = normMobile(req.body?.mobile); if (!mobile) throw bad('MOBILE_INVALID');
  const code = str(req.body?.otp);
  const o = db.prepare('SELECT * FROM otps WHERE mobile=? AND verified=0 ORDER BY id DESC LIMIT 1').get(mobile);
  if (!o || o.expires_at < Date.now()) throw bad('OTP_EXPIRED');
  if (o.attempts >= 5) throw bad('OTP_EXPIRED');
  db.prepare('UPDATE otps SET attempts=attempts+1 WHERE id=?').run(o.id);
  const a = Buffer.from(hashOtp(mobile, code)), b = Buffer.from(o.code_hash);
  if (!/^\d{6}$/.test(code) || !crypto.timingSafeEqual(a, b)) throw bad('OTP_WRONG');
  db.prepare('UPDATE otps SET verified=1 WHERE id=?').run(o.id);
  res.json({ otp_token: signOtp(o.id, mobile) });
});

r.post('/complaints', lim(15, 60), upload.array('files', C.MAX_FILES), (req, res) => {
  const b = req.body || {};
  // Public users may never send BNS / criminal-classification data.
  for (const k of ['bns_section', 'bns', 'record_type', 'fir_no', 'fir_year', 'status', 'assigned_to']) if (k in b) throw bad('NOT_ALLOWED');
  const tok = verifyOtpToken(req.headers['x-otp-token']);
  if (!tok) throw bad('OTP_REQUIRED');
  const fields = complaintFields(b, { staff: false });
  if (fields.mobile !== tok.mobile) throw bad('OTP_MOBILE_MISMATCH');
  if (b.in_area !== 'true' && b.in_area !== true) throw bad('AREA_CONFIRM');
  const lang = ['en', 'mr', 'hi'].includes(b.lang) ? b.lang : null;
  const result = db.transaction(() => {
    const used = db.prepare('UPDATE otps SET consumed=1 WHERE id=? AND verified=1 AND consumed=0').run(tok.otp);
    if (!used.changes) throw bad('OTP_REQUIRED');
    return createComplaint(fields, { source: 'public', record_type: 'complaint', status: 'RECEIVED', lang }, req.files);
  })();
  res.status(201).json({ reference: result.reference });
});

r.post('/track', lim(30, 15), (req, res) => {
  const reference = str(req.body?.reference).toUpperCase();
  const mobile = normMobile(req.body?.mobile);
  if (!reference || !mobile) throw bad('TRACK_INVALID');
  const c = db.prepare('SELECT * FROM complaints WHERE reference=? AND mobile=?').get(reference, mobile);
  if (!c) return res.status(404).json({ error: 'NOT_FOUND' });
  const updates = db.prepare('SELECT status, note, created_at FROM complaint_updates WHERE complaint_id=? AND public_visible=1 ORDER BY id').all(c.id);
  // Public view: status and category only. No BNS section, no officer details, no internal notes.
  res.json({ reference: c.reference, status: c.status, category: C.PUBLIC_CATEGORIES.includes(c.category) ? c.category : null, incident_at: c.incident_at, created_at: c.created_at, updates });
});
module.exports = r;
