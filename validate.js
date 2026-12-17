'use strict';
const C = require('./constants');
class ApiError extends Error { constructor(status, code, details) { super(code); this.status = status; this.code = code; this.details = details; } }
const bad = (code, details) => new ApiError(400, code, details);

const str = (v) => (typeof v === 'string' ? v.trim() : '');
function normMobile(v) {
  let m = str(v).replace(/[\s-]/g, '');
  if (/^(\+91|91)\d{10}$/.test(m)) m = m.replace(/^(\+91|91)/, '');
  else if (/^0\d{10}$/.test(m)) m = m.slice(1);
  return /^[6-9]\d{9}$/.test(m) ? m : null;
}
function req(v, code, max) { const s = str(v); if (!s) throw bad(code); if (s.length > max) throw bad('TOO_LONG', { field: code }); return s; }

/** Validate the shared complaint fields. `opts.staff` allows criminal categories. */
function complaintFields(b, { staff }) {
  const out = {};
  out.complainant_name = req(b.complainant_name, 'NAME_REQUIRED', 100);
  out.mobile = normMobile(b.mobile); if (!out.mobile) throw bad('MOBILE_INVALID');
  out.email = str(b.email) || null;
  if (out.email && (out.email.length > 120 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(out.email))) throw bad('EMAIL_INVALID');
  out.address = req(b.address, 'ADDRESS_REQUIRED', 300);
  const d = new Date(str(b.incident_at));
  if (!str(b.incident_at) || isNaN(d)) throw bad('DATE_INVALID');
  if (d.getTime() > Date.now() + 5 * 60 * 1000) throw bad('DATE_FUTURE');
  out.incident_at = d.toISOString();
  out.incident_place = req(b.incident_place, 'PLACE_REQUIRED', 200);
  out.locality = str(b.locality) || null;
  if (out.locality && !C.LOCALITIES.includes(out.locality)) throw bad('LOCALITY_INVALID');
  out.category = str(b.category);
  const allowed = staff ? [...C.PUBLIC_CATEGORIES, ...C.CRIMINAL_CATEGORIES] : C.PUBLIC_CATEGORIES;
  if (!out.category) throw bad('CATEGORY_REQUIRED');
  if (!allowed.includes(out.category)) throw bad('CATEGORY_INVALID');
  out.description = str(b.description);
  if (out.description.length < 10) throw bad('DESCRIPTION_SHORT');
  if (out.description.length > 3000) throw bad('TOO_LONG', { field: 'description' });
  return out;
}

// Light magic-byte sniffing so a renamed .exe cannot be stored as "image/png".
function sniffMime(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.slice(0, 5).toString() === '%PDF-') return 'application/pdf';
  return null;
}

module.exports = { ApiError, bad, str, normMobile, complaintFields, sniffMime };
