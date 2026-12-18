'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sps-test-'));
process.env.DB_PATH = path.join(dir, 'test.db');
process.env.ADMIN_USERNAME = 'spi';
process.env.ADMIN_PASSWORD = 'Admin@12345';
process.env.OTP_MODE = 'demo';
const { createApp } = require('../server/index');

let base, server;
test.before(async () => { server = createApp().listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const call = async (method, url, { token, body, headers = {}, form } = {}) => {
  const h = { ...headers }; if (token) h.Authorization = 'Bearer ' + token;
  let payload;
  if (form) payload = form; else if (body) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + url, { method, headers: h, body: payload });
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, body: j };
};
const login = async (u, p) => (await call('POST', '/api/auth/login', { body: { username: u, password: p } }));
const complaintForm = (o = {}) => {
  const f = new FormData();
  const d = { complainant_name: 'Test Citizen', mobile: '9876500001', address: '12 Test Society, Sanghvi', incident_at: new Date(Date.now() - 3600000).toISOString(),
    incident_place: 'Sanghvi Chowk', category: 'NUISANCE', description: 'Loud noise from a construction site at night.', in_area: 'true', ...o };
  for (const [k, v] of Object.entries(d)) if (v !== undefined) f.append(k, v);
  return f;
};

let adminTok, staffTok, staffId;

test('admin bootstrap: login forces password change, then works', async () => {
  const l = await login('spi', 'Admin@12345');
  assert.equal(l.status, 200); assert.equal(l.body.user.must_change_password, true);
  assert.equal((await call('GET', '/api/admin/users', { token: l.body.token })).body.error, 'PASSWORD_CHANGE_REQUIRED');
  const ch = await call('POST', '/api/auth/change-password', { token: l.body.token, body: { current_password: 'Admin@12345', new_password: 'weak' } });
  assert.equal(ch.body.error, 'PASSWORD_WEAK');
  assert.equal((await call('POST', '/api/auth/change-password', { token: l.body.token, body: { current_password: 'Admin@12345', new_password: 'NewAdmin@2026' } })).status, 200);
  adminTok = (await login('spi', 'NewAdmin@2026')).body.token;
  assert.equal((await call('GET', '/api/admin/users', { token: adminTok })).status, 200);
});

test('admin creates staff; staff cannot self-register or reach admin API', async () => {
  const c = await call('POST', '/api/admin/users', { token: adminTok, body: { username: 'psi.test', password: 'Staff@12345', full_name: 'Test PSI', rank: 'PSI', access_role: 'staff', duty_role: 'INVESTIGATING_OFFICER', posting: 'INVESTIGATION' } });
  assert.equal(c.status, 201); staffId = c.body.id;
  assert.equal((await call('POST', '/api/admin/users', { body: { username: 'x.y.z', password: 'Staff@12345' } })).status, 401);
  const l = await login('psi.test', 'Staff@12345');
  await call('POST', '/api/auth/change-password', { token: l.body.token, body: { current_password: 'Staff@12345', new_password: 'Staff@67890' } });
  staffTok = (await login('psi.test', 'Staff@67890')).body.token;
  assert.equal((await call('GET', '/api/admin/users', { token: staffTok })).status, 403);
  assert.equal((await call('POST', '/api/admin/users', { token: staffTok, body: {} })).status, 403);
});

test('BNS lookup is staff/admin only (backend)', async () => {
  assert.equal((await call('GET', '/api/staff/bns?q=103')).status, 401);
  const r = await call('GET', '/api/staff/bns?q=103', { token: staffTok });
  assert.equal(r.status, 200);
  assert.equal(r.body.results[0].section, '103'); assert.equal(r.body.results[0].is_offence, true);
  const def = await call('GET', '/api/staff/bns?q=101', { token: staffTok });
  assert.equal(def.body.results.find((x) => x.section === '101').is_offence, false);
  // Devanagari digits + Marathi/Hindi text search
  assert.equal((await call('GET', '/api/staff/bns?q=' + encodeURIComponent('३०३'), { token: staffTok })).body.results[0].section, '303');
  assert.ok((await call('GET', '/api/staff/bns?q=' + encodeURIComponent('चोरी'), { token: staffTok })).body.results.some((x) => x.section === '303'));
  assert.ok((await call('GET', '/api/staff/bns?q=' + encodeURIComponent('हत्या'), { token: staffTok })).body.results.some((x) => x.section === '103'));
  // an OTP token (public) must not unlock staff APIs
  const o = await call('POST', '/api/public/otp/request', { body: { mobile: '9876500002' } });
  const v = await call('POST', '/api/public/otp/verify', { body: { mobile: '9876500002', otp: o.body.demo_otp } });
  assert.equal((await call('GET', '/api/staff/bns?q=103', { token: v.body.otp_token })).status, 401);
});

test('public OTP flow, complaint creation, tracking; BNS fields rejected', async () => {
  const mobile = '9876500001';
  const o = await call('POST', '/api/public/otp/request', { body: { mobile } });
  assert.match(o.body.demo_otp, /^\d{6}$/);
  assert.equal((await call('POST', '/api/public/otp/verify', { body: { mobile, otp: '000000' === o.body.demo_otp ? '111111' : '000000' } })).body.error, 'OTP_WRONG');
  const v = await call('POST', '/api/public/otp/verify', { body: { mobile, otp: o.body.demo_otp } });
  const hdr = { 'x-otp-token': v.body.otp_token };
  assert.equal((await call('POST', '/api/public/complaints', { form: complaintForm(), headers: {} })).body.error, 'OTP_REQUIRED');
  assert.equal((await call('POST', '/api/public/complaints', { form: complaintForm({ bns_section: '303' }), headers: hdr })).body.error, 'NOT_ALLOWED');
  assert.equal((await call('POST', '/api/public/complaints', { form: complaintForm({ category: 'PROPERTY' }), headers: hdr })).body.error, 'CATEGORY_INVALID');
  assert.equal((await call('POST', '/api/public/complaints', { form: complaintForm({ mobile: '9123456789' }), headers: hdr })).body.error, 'OTP_MOBILE_MISMATCH');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const f = complaintForm(); f.append('files', new Blob([png], { type: 'image/png' }), 'p.png');
  const ok = await call('POST', '/api/public/complaints', { form: f, headers: hdr });
  assert.equal(ok.status, 201); assert.match(ok.body.reference, /^SPS-\d{4}-\d{6}$/);
  // token is single-use
  assert.equal((await call('POST', '/api/public/complaints', { form: complaintForm(), headers: hdr })).body.error, 'OTP_REQUIRED');
  const t = await call('POST', '/api/public/track', { body: { reference: ok.body.reference, mobile } });
  assert.equal(t.status, 200); assert.equal(t.body.status, 'RECEIVED'); assert.ok(!('bns_section' in t.body));
  assert.equal((await call('POST', '/api/public/track', { body: { reference: ok.body.reference, mobile: '9000000000' } })).status, 404);
  // staff cannot see anything without auth
  assert.equal((await call('GET', '/api/staff/complaints')).status, 401);
  const list = await call('GET', '/api/staff/complaints?q=' + ok.body.reference, { token: staffTok });
  assert.equal(list.body.total, 1);
  const det = await call('GET', '/api/staff/complaints/' + list.body.items[0].id, { token: staffTok });
  assert.equal(det.body.attachments.length, 1);
  const file = await fetch(base + '/api/staff/attachments/' + det.body.attachments[0].id, { headers: { Authorization: 'Bearer ' + staffTok } });
  assert.equal(file.headers.get('content-type'), 'image/png');
});

test('staff registration with BNS mapping + update flow', async () => {
  const noBns = await call('POST', '/api/staff/complaints', { token: staffTok, form: complaintForm({ category: 'PROPERTY' }) });
  assert.equal(noBns.body.error, 'BNS_REQUIRED');
  assert.equal((await call('POST', '/api/staff/complaints', { token: staffTok, form: complaintForm({ category: 'PROPERTY', bns_section: '999' }) })).body.error, 'BNS_INVALID');
  const ok = await call('POST', '/api/staff/complaints', { token: staffTok, form: complaintForm({ category: 'PROPERTY', bns_section: '303', assigned_to: String(staffId) }) });
  assert.equal(ok.status, 201);
  const up = await call('PATCH', '/api/staff/complaints/' + ok.body.id, { token: staffTok, body: { status: 'INVESTIGATION', note: 'Spot panchnama done', public_note: false } });
  assert.equal(up.status, 200);
  const d = await call('GET', '/api/staff/complaints/' + ok.body.id, { token: staffTok });
  assert.equal(d.body.complaint.status, 'INVESTIGATION'); assert.equal(d.body.complaint.bns_section, '303');
  assert.equal((await call('GET', '/api/staff/stats', { token: staffTok })).body.total, 2);
  const rec = await call('POST', '/api/staff/complaints', { token: staffTok, form: complaintForm({ category: 'BODY', bns_section: '115', record_type: 'crime_record' }) });
  assert.equal(rec.body.error, 'FIR_REQUIRED');
});

test('deactivation takes effect immediately; lockout; last admin protected', async () => {
  assert.equal((await call('PATCH', `/api/admin/users/${staffId}`, { token: adminTok, body: { active: false } })).status, 200);
  assert.equal((await call('GET', '/api/staff/bns?q=1', { token: staffTok })).status, 401);
  assert.equal((await login('psi.test', 'Staff@67890')).status, 403);
  await call('PATCH', `/api/admin/users/${staffId}`, { token: adminTok, body: { active: true } });
  for (let i = 0; i < 5; i++) await login('psi.test', 'wrong');
  assert.equal((await login('psi.test', 'Staff@67890')).status, 429);
  assert.equal((await call('POST', `/api/admin/users/${staffId}/reset-password`, { token: adminTok, body: { password: 'Reset@12345' } })).status, 200);
  assert.equal((await login('psi.test', 'Reset@12345')).body.user.must_change_password, true);
  const me = (await call('GET', '/api/auth/me', { token: adminTok })).body.user;
  assert.equal((await call('PATCH', `/api/admin/users/${me.id}`, { token: adminTok, body: { active: false } })).body.error, 'CANNOT_SELF_DEMOTE');
});

test('PWA shell is served', async () => {
  for (const p of ['/', '/manifest.webmanifest', '/sw.js', '/img/maharashtra-police-logo.svg']) {
    const r = await fetch(base + p); assert.equal(r.status, 200, p);
  }
});
