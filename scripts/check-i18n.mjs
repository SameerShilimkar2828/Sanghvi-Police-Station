import fs from 'fs';
global.localStorage = { getItem: () => 'en', setItem() {} }; global.document = { documentElement: {} };
const { DICT } = await import('../public/js/i18n.js');
const keys = new Set();
for (const f of fs.readdirSync('public/js')) { const s = fs.readFileSync('public/js/' + f, 'utf8'); for (const m of s.matchAll(/['"]((?:f|admin|pub|track|bns|dash|detail|new|pw|login|home|disc|install|credit|app|common|lang|pun|err)\.[A-Za-z_]+)['"]/g)) keys.add(m[1]); }
const srv = fs.readFileSync('server/constants.js', 'utf8');
const enums = { status: 'STATUSES', cat: 'PUBLIC_CATEGORIES|CRIMINAL_CATEGORIES', loc: 'LOCALITIES', rank: 'RANKS', duty: 'DUTY_ROLES', post: 'POSTINGS' };
for (const [p, n] of Object.entries(enums)) for (const nm of n.split('|')) { const m = srv.match(new RegExp(nm + ": \\[([^\\]]*)\\]")); for (const v of m[1].match(/'[^']+'/g)) keys.add(p + '.' + v.slice(1, -1)); }
keys.add('role.staff'); keys.add('role.admin');
// server error codes
for (const f of ['validate.js', 'routes/auth.js', 'routes/public.js', 'routes/staff.js', 'routes/admin.js', 'auth.js', 'index.js', 'complaints.js']) { const s = fs.readFileSync('server/' + f, 'utf8'); for (const m of s.matchAll(/(?:bad|ApiError\(\d+,|error: )\s*\(?'([A-Z_]+)'/g)) keys.add('err.' + m[1]); for (const m of s.matchAll(/'([A-Z]+_INVALID)'/g)) keys.add('err.' + m[1]); }
['RANK_INVALID','ACCESS_ROLE_INVALID','DUTY_ROLE_INVALID','POSTING_INVALID'].forEach(k=>keys.add('err.'+k));
let bad = 0;
for (const l of ['en', 'mr', 'hi']) { for (const k of keys) if (!DICT[l][k]) { console.log('MISSING', l, k); bad++; } }
for (const l of ['mr', 'hi']) for (const k of Object.keys(DICT.en)) if (!DICT[l][k]) { console.log('MISSING', l, k); bad++; }
console.log('keys checked:', keys.size, 'problems:', bad);
