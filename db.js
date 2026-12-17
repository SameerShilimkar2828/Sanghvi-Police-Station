'use strict';
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const bnsRows = require('./bns-data');

const DB_PATH = path.resolve(process.env.DB_PATH || path.join(__dirname, '..', 'data', 'sanghvi.db'));
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  rank TEXT NOT NULL,
  access_role TEXT NOT NULL CHECK (access_role IN ('staff','admin')),
  duty_role TEXT NOT NULL DEFAULT 'OTHER',
  posting TEXT NOT NULL DEFAULT 'OTHER',
  badge_no TEXT,
  phone TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 1,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS bns_sections (
  section TEXT PRIMARY KEY,
  sort_no INTEGER NOT NULL,
  title_en TEXT NOT NULL, title_mr TEXT NOT NULL, title_hi TEXT NOT NULL,
  is_offence INTEGER NOT NULL,
  cognizable TEXT NOT NULL, bailable TEXT NOT NULL,
  pun TEXT
);
CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL CHECK (source IN ('public','staff')),
  record_type TEXT NOT NULL DEFAULT 'complaint' CHECK (record_type IN ('complaint','crime_record')),
  complainant_name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT,
  address TEXT NOT NULL,
  incident_at TEXT NOT NULL,
  incident_place TEXT NOT NULL,
  locality TEXT,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  bns_section TEXT REFERENCES bns_sections(section),
  status TEXT NOT NULL DEFAULT 'RECEIVED',
  assigned_to INTEGER REFERENCES users(id),
  fir_no TEXT, fir_year INTEGER,
  lang TEXT,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_c_status ON complaints(status);
CREATE INDEX IF NOT EXISTS idx_c_mobile ON complaints(mobile);
CREATE INDEX IF NOT EXISTS idx_c_created ON complaints(created_at);
CREATE TABLE IF NOT EXISTS complaint_updates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id),
  status TEXT, note TEXT,
  public_visible INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS attachments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  filename TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL,
  data BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS otps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mobile TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  consumed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_mobile ON otps(mobile, created_at);
CREATE TABLE IF NOT EXISTS counters (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER, username TEXT, action TEXT NOT NULL, detail TEXT, ip TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

// (Re)load the built-in BNS reference table. Idempotent: keeps the table in sync with bns-data.js.
const upsert = db.prepare(`INSERT INTO bns_sections (section, sort_no, title_en, title_mr, title_hi, is_offence, cognizable, bailable, pun)
  VALUES (@section, @sort_no, @title_en, @title_mr, @title_hi, @is_offence, @cognizable, @bailable, @pun)
  ON CONFLICT(section) DO UPDATE SET sort_no=excluded.sort_no, title_en=excluded.title_en, title_mr=excluded.title_mr,
  title_hi=excluded.title_hi, is_offence=excluded.is_offence, cognizable=excluded.cognizable, bailable=excluded.bailable, pun=excluded.pun`);
db.transaction(() => bnsRows.forEach((r, i) => upsert.run({ ...r, sort_no: parseInt(r.section, 10) * 100 + i % 100 })))();

function nextReference(prefix) {
  const year = new Date().getFullYear();
  const key = `ref-${year}`;
  const n = db.transaction(() => {
    db.prepare('INSERT INTO counters(key,value) VALUES(?,0) ON CONFLICT(key) DO NOTHING').run(key);
    db.prepare('UPDATE counters SET value=value+1 WHERE key=?').run(key);
    return db.prepare('SELECT value FROM counters WHERE key=?').get(key).value;
  })();
  return `${prefix}-${year}-${String(n).padStart(6, '0')}`;
}

function audit(user, action, detail, ip) {
  db.prepare('INSERT INTO audit_log(user_id,username,action,detail,ip) VALUES(?,?,?,?,?)')
    .run(user?.id ?? null, user?.username ?? null, action, detail ? String(detail).slice(0, 500) : null, ip || null);
}

module.exports = { db, nextReference, audit, DB_PATH };
