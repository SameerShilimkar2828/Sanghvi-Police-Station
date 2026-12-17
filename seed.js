'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { db, audit, DB_PATH } = require('./db');
const { hashPassword } = require('./auth');
const { createComplaint } = require('./complaints');

function bootstrapAdmin() {
  if (db.prepare("SELECT 1 FROM users WHERE access_role='admin'").get()) return;
  const username = (process.env.ADMIN_USERNAME || 'spi').toLowerCase();
  const generated = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url') + '7a';
  db.prepare(`INSERT INTO users(username,password_hash,full_name,rank,access_role,duty_role,posting,must_change_password)
    VALUES(?,?,?,?,'admin','OTHER','STATION_HOUSE',1)`).run(username, hashPassword(password), process.env.ADMIN_NAME || 'Senior Police Inspector', 'SPI');
  audit({ username: 'system' }, 'ADMIN_BOOTSTRAPPED', username);
  const msg = `\n=== FIRST RUN: Senior Police Inspector (admin) account created ===\n  username: ${username}\n  password: ${password}${generated ? '  (random, shown once)' : ''}\n  You must change it at first login.\n`;
  console.log(msg);
  if (generated) { try { fs.writeFileSync(path.join(path.dirname(DB_PATH), 'FIRST_RUN_CREDENTIALS.txt'), msg, { mode: 0o600 }); } catch {} }
}

function seedDemo() {
  if (db.prepare("SELECT 1 FROM users WHERE username='demo.constable'").get()) return;
  const mk = (u, name, rank, duty, posting, role = 'staff') => db.prepare(`INSERT INTO users(username,password_hash,full_name,rank,access_role,duty_role,posting,must_change_password)
    VALUES(?,?,?,?,?,?,?,0)`).run(u, hashPassword('Demo@1234'), name, rank, role, duty, posting);
  mk('demo.constable', 'Demo Constable', 'CONSTABLE', 'STATION_DIARY', 'STATION_HOUSE');
  mk('demo.psi', 'Demo PSI', 'PSI', 'INVESTIGATING_OFFICER', 'INVESTIGATION');
  mk('demo.db', 'Demo DB Detective', 'DB_STAFF', 'DB_SQUAD', 'DB_SQUAD');
  db.prepare("UPDATE users SET password_hash=?, must_change_password=0 WHERE access_role='admin'").run(hashPassword('Demo@1234'));
  const base = { complainant_name: 'Sample Citizen', mobile: '9876543210', email: null, address: 'Sample Society, Sanghvi, Pimpri-Chinchwad', locality: 'SANGHVI' };
  const t = (d) => new Date(Date.now() - d * 86400000).toISOString();
  createComplaint({ ...base, incident_at: t(2), incident_place: 'Near Sanghvi bus stop', category: 'LOST_PROPERTY', description: 'Lost a black wallet with documents near the bus stop.' }, { source: 'public', lang: 'en' }, []);
  createComplaint({ ...base, incident_at: t(5), incident_place: 'Sanghvi Phata', category: 'NUISANCE', description: 'Loud music late at night from a nearby hall every weekend.' }, { source: 'public', lang: 'mr' }, []);
  createComplaint({ ...base, complainant_name: 'Ramesh Patil', incident_at: t(9), incident_place: 'Kasarwadi market', locality: 'KASARWADI', category: 'PROPERTY', bns_section: '303', description: 'Mobile phone stolen from shop counter.' }, { source: 'staff', status: 'INVESTIGATION', created_by: 1, assigned_to: 2 }, []);
  createComplaint({ ...base, complainant_name: 'Sunita Jadhav', incident_at: t(30), incident_place: 'Pimple Gurav', locality: 'PIMPLE_GURAV', category: 'CHEATING_FORGERY', bns_section: '318', description: 'Cheated in an online job offer; advance paid.', fir_no: '0123', fir_year: new Date().getFullYear() }, { source: 'staff', record_type: 'crime_record', status: 'REGISTERED', created_by: 1 }, []);
  console.log('Demo data created. Demo logins: demo.constable / demo.psi / demo.db and the admin, password Demo@1234 (TESTING ONLY)');
}
module.exports = { bootstrapAdmin, seedDemo };
