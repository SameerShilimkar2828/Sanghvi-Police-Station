'use strict';
// STAFF API: every route requires an authenticated police user (staff or admin). BNS lives only here.
const express = require('express');
const multer = require('multer');
const { db, audit } = require('../db');
const C = require('../constants');
const { requireAuth } = require('../auth');
const { bad, str, complaintFields } = require('../validate');
const { createComplaint } = require('../complaints');

const r = express.Router();
r.use(requireAuth(['staff', 'admin']));
const upload = multer({ storage: multer.memoryStorage(), limits: { files: C.MAX_FILES, fileSize: C.MAX_FILE_BYTES } });

const DEV = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
const asciiDigits = (s) => s.replace(/[०-९]/g, (d) => DEV[d]);
const likeEsc = (s) => s.replace(/[\\%_]/g, (m) => '\\' + m);

r.get('/meta', (req, res) => res.json({
  statuses: C.STATUSES, categories: [...C.PUBLIC_CATEGORIES, ...C.CRIMINAL_CATEGORIES], criminal_categories: C.CRIMINAL_CATEGORIES,
  localities: C.LOCALITIES, max_files: C.MAX_FILES, max_file_mb: C.MAX_FILE_BYTES / 1048576,
  officers: db.prepare('SELECT id, full_name, rank, badge_no FROM users WHERE active=1 ORDER BY full_name').all(),
}));

// ---- BNS section lookup (role-gated) ----
const bnsOut = (b) => ({ section: b.section, title_en: b.title_en, title_mr: b.title_mr, title_hi: b.title_hi, is_offence: !!b.is_offence, cognizable: b.cognizable, bailable: b.bailable, pun: b.pun });
r.get('/bns', (req, res) => {
  const q = asciiDigits(str(req.query.q)).slice(0, 60);
  const limit = Math.min(parseInt(req.query.limit, 10) || 30, 100);
  let rows;
  if (!q) rows = db.prepare('SELECT * FROM bns_sections ORDER BY sort_no LIMIT ?').all(limit);
  else if (/^\d+(\(\w+\))*$/.test(q)) {
    const base = q.replace(/\(.*$/, '');
    // Number search: exact match first, then sections that start with / contain the typed digits.
    rows = db.prepare(`SELECT * FROM bns_sections WHERE section LIKE ? ESCAPE '\\' ORDER BY (section = ?) DESC, (section LIKE ? ESCAPE '\\') DESC, sort_no LIMIT ?`)
      .all(`%${likeEsc(base)}%`, base, `${likeEsc(base)}%`, limit);
  } else {
    const like = `%${likeEsc(q)}%`;
    rows = db.prepare(`SELECT * FROM bns_sections WHERE title_en LIKE ? ESCAPE '\\' OR title_mr LIKE ? ESCAPE '\\' OR title_hi LIKE ? ESCAPE '\\' ORDER BY sort_no LIMIT ?`)
      .all(like, like, like, limit);
  }
  res.json({ results: rows.map(bnsOut) });
});
r.get('/bns/:section', (req, res) => {
  const b = db.prepare('SELECT * FROM bns_sections WHERE section=?').get(req.params.section);
  if (!b) return res.status(404).json({ error: 'NOT_FOUND' });
  res.json(bnsOut(b));
});

// ---- Stats ----
r.get('/stats', (req, res) => {
  const one = (sql, ...a) => db.prepare(sql).get(...a).n;
  const byStatus = Object.fromEntries(db.prepare('SELECT status, COUNT(*) n FROM complaints GROUP BY status').all().map((x) => [x.status, x.n]));
  res.json({
    total: one('SELECT COUNT(*) n FROM complaints'),
    today: one("SELECT COUNT(*) n FROM complaints WHERE date(created_at)=date('now')"),
    week: one("SELECT COUNT(*) n FROM complaints WHERE created_at>=datetime('now','-7 days')"),
    open: one("SELECT COUNT(*) n FROM complaints WHERE status NOT IN ('CLOSED','REJECTED','CHARGESHEETED')"),
    unassigned: one("SELECT COUNT(*) n FROM complaints WHERE assigned_to IS NULL AND status NOT IN ('CLOSED','REJECTED')"),
    public_new: one("SELECT COUNT(*) n FROM complaints WHERE source='public' AND status='RECEIVED'"),
    by_status: byStatus,
  });
});

// ---- Complaints ----
const SELECT = `SELECT c.*, b.title_en b_en, b.title_mr b_mr, b.title_hi b_hi, b.is_offence b_off,
  u.full_name officer_name, u.rank officer_rank, cu.full_name created_by_name
  FROM complaints c LEFT JOIN bns_sections b ON b.section=c.bns_section
  LEFT JOIN users u ON u.id=c.assigned_to LEFT JOIN users cu ON cu.id=c.created_by`;

r.get('/complaints', (req, res) => {
  const w = [], a = [];
  const q = asciiDigits(str(req.query.q)).slice(0, 80);
  if (q) {
    const like = `%${likeEsc(q)}%`;
    w.push(`(c.reference LIKE ? ESCAPE '\\' OR c.complainant_name LIKE ? ESCAPE '\\' OR c.mobile LIKE ? ESCAPE '\\' OR c.description LIKE ? ESCAPE '\\'
      OR c.incident_place LIKE ? ESCAPE '\\' OR c.fir_no LIKE ? ESCAPE '\\' OR c.bns_section = ?)`);
    a.push(like, like, like, like, like, like, q);
  }
  for (const [k, col] of [['status', 'c.status'], ['category', 'c.category'], ['source', 'c.source'], ['record_type', 'c.record_type'], ['bns', 'c.bns_section']]) {
    const v = str(req.query[k]); if (v) { w.push(`${col} = ?`); a.push(v); }
  }
  if (str(req.query.assigned) === 'none') w.push('c.assigned_to IS NULL');
  else if (str(req.query.assigned) === 'me') { w.push('c.assigned_to = ?'); a.push(req.user.id); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str(req.query.from))) { w.push('date(c.created_at) >= ?'); a.push(req.query.from); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str(req.query.to))) { w.push('date(c.created_at) <= ?'); a.push(req.query.to); }
  const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1), size = Math.min(parseInt(req.query.size, 10) || 15, 50);
  const total = db.prepare(`SELECT COUNT(*) n FROM complaints c ${where}`).get(...a).n;
  const items = db.prepare(`${SELECT} ${where} ORDER BY c.id DESC LIMIT ? OFFSET ?`).all(...a, size, (page - 1) * size)
    .map(({ description, ...c }) => ({ ...c, description: description.slice(0, 160) }));
  res.json({ items, total, page, size });
});

r.get('/complaints/:id', (req, res) => {
  const c = db.prepare(`${SELECT} WHERE c.id=?`).get(req.params.id);
  if (!c) return res.status(404).json({ error: 'NOT_FOUND' });
  const updates = db.prepare(`SELECT up.*, u.full_name user_name, u.rank user_rank FROM complaint_updates up LEFT JOIN users u ON u.id=up.user_id WHERE complaint_id=? ORDER BY up.id DESC`).all(c.id);
  const attachments = db.prepare('SELECT id, filename, mime, size FROM attachments WHERE complaint_id=?').all(c.id);
  res.json({ complaint: c, updates, attachments });
});

function bnsChecked(sec) {
  const s = str(sec); if (!s) return null;
  if (!db.prepare('SELECT 1 FROM bns_sections WHERE section=?').get(s)) throw bad('BNS_INVALID');
  return s;
}
function firFields(b, out) {
  out.fir_no = str(b.fir_no) || null;
  if (out.fir_no && out.fir_no.length > 30) throw bad('TOO_LONG', { field: 'fir_no' });
  out.fir_year = b.fir_year ? parseInt(b.fir_year, 10) : null;
  if (out.fir_year !== null && !(out.fir_year >= 1950 && out.fir_year <= new Date().getFullYear())) throw bad('FIR_YEAR_INVALID');
}

r.post('/complaints', upload.array('files', C.MAX_FILES), (req, res) => {
  const b = req.body || {};
  const f = complaintFields(b, { staff: true });
  f.bns_section = bnsChecked(b.bns_section);
  if (C.CRIMINAL_CATEGORIES.includes(f.category) && !f.bns_section) throw bad('BNS_REQUIRED');
  firFields(b, f);
  const record_type = b.record_type === 'crime_record' ? 'crime_record' : 'complaint';
  if (record_type === 'crime_record' && !f.fir_no) throw bad('FIR_REQUIRED');
  let assigned_to = null;
  if (b.assigned_to) {
    assigned_to = parseInt(b.assigned_to, 10);
    if (!db.prepare('SELECT 1 FROM users WHERE id=? AND active=1').get(assigned_to)) throw bad('OFFICER_INVALID');
  }
  const lang = ['en', 'mr', 'hi'].includes(b.lang) ? b.lang : null;
  const status = record_type === 'crime_record' ? 'REGISTERED' : 'RECEIVED';
  const out = createComplaint(f, { source: 'staff', record_type, status, assigned_to, created_by: req.user.id, lang }, req.files);
  audit(req.user, 'COMPLAINT_CREATED', `${out.reference} ${f.bns_section ? 'BNS ' + f.bns_section : ''}`, req.ip);
  res.status(201).json(out);
});

r.patch('/complaints/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM complaints WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'NOT_FOUND' });
  const b = req.body || {};
  const set = {}, notes = [];
  if ('status' in b) { if (!C.STATUSES.includes(b.status)) throw bad('STATUS_INVALID'); set.status = b.status; }
  if ('category' in b) {
    if (![...C.PUBLIC_CATEGORIES, ...C.CRIMINAL_CATEGORIES].includes(b.category)) throw bad('CATEGORY_INVALID'); set.category = b.category;
  }
  if ('bns_section' in b) set.bns_section = bnsChecked(b.bns_section);
  if ('assigned_to' in b) {
    if (b.assigned_to === null || b.assigned_to === '') set.assigned_to = null;
    else {
      const id = parseInt(b.assigned_to, 10);
      if (!db.prepare('SELECT 1 FROM users WHERE id=? AND active=1').get(id)) throw bad('OFFICER_INVALID');
      set.assigned_to = id;
    }
  }
  if ('fir_no' in b || 'fir_year' in b) { const t = {}; firFields(b, t); set.fir_no = t.fir_no; set.fir_year = t.fir_year; }
  const finalCat = set.category ?? c.category, finalBns = 'bns_section' in set ? set.bns_section : c.bns_section;
  if (C.CRIMINAL_CATEGORIES.includes(finalCat) && !finalBns) throw bad('BNS_REQUIRED');
  const note = str(b.note); if (note.length > 1000) throw bad('TOO_LONG', { field: 'note' });
  if (!Object.keys(set).length && !note) throw bad('NOTHING_TO_UPDATE');
  db.transaction(() => {
    if (Object.keys(set).length) {
      const cols = Object.keys(set).map((k) => `${k}=@${k}`).join(',');
      db.prepare(`UPDATE complaints SET ${cols}, updated_at=datetime('now') WHERE id=@id`).run({ ...set, id: c.id });
    }
    const statusChanged = set.status && set.status !== c.status;
    if (statusChanged || note) {
      db.prepare('INSERT INTO complaint_updates(complaint_id,user_id,status,note,public_visible) VALUES(?,?,?,?,?)')
        .run(c.id, req.user.id, statusChanged ? set.status : null, note || null, b.public_note ? 1 : (statusChanged ? 1 : 0));
    }
  })();
  audit(req.user, 'COMPLAINT_UPDATED', `${c.reference} ${Object.keys(set).join(',')}`, req.ip);
  res.json({ ok: true });
});

r.get('/attachments/:id', (req, res) => {
  const a = db.prepare('SELECT * FROM attachments WHERE id=?').get(req.params.id);
  if (!a) return res.status(404).json({ error: 'NOT_FOUND' });
  res.set({ 'Content-Type': a.mime, 'Content-Disposition': `inline; filename="${a.filename.replace(/"/g, '')}"`, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'", 'Cache-Control': 'private, no-store' });
  res.send(a.data);
});
module.exports = r;
