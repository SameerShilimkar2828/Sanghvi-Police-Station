// Shared helpers: session, API calls, small DOM utilities, modal, toast.
import { t, getLang } from './i18n.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---- Session (token kept in sessionStorage: closing the app signs the officer out) ----
export const session = {
  get token() { return sessionStorage.getItem('sps_token'); },
  get user() { try { return JSON.parse(sessionStorage.getItem('sps_user')); } catch { return null; } },
  set(token, user) { sessionStorage.setItem('sps_token', token); sessionStorage.setItem('sps_user', JSON.stringify(user)); },
  setUser(user) { sessionStorage.setItem('sps_user', JSON.stringify(user)); },
  clear() { sessionStorage.removeItem('sps_token'); sessionStorage.removeItem('sps_user'); },
};

export class ApiErr extends Error { constructor(status, code, details) { super(code); this.status = status; this.code = code; this.details = details; } }
export const errText = (e) => {
  const code = e?.code || 'SERVER_ERROR';
  const k = 'err.' + code;
  const base = t(k) !== k ? t(k) : t('err.SERVER_ERROR');
  return e?.details?.field ? base : base;
};

export async function api(path, { method = 'GET', body, form, headers = {}, auth = true } = {}) {
  const h = { ...headers };
  if (auth && session.token) h.Authorization = 'Bearer ' + session.token;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch('/api' + path, { method, headers: h, body: payload }); }
  catch { throw new ApiErr(0, 'NETWORK'); }
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) {
    const code = data?.error || 'SERVER_ERROR';
    if (res.status === 401 && auth && session.token && code !== 'LOGIN_FAILED') { session.clear(); location.hash = '#/login'; }
    if (code === 'PASSWORD_CHANGE_REQUIRED') location.hash = '#/password';
    throw new ApiErr(res.status, code, data?.details);
  }
  return data;
}

// ---- Toast ----
export function toast(msg, kind = 'ok') {
  const n = document.createElement('div');
  n.className = 'toast ' + kind; n.setAttribute('role', 'status'); n.textContent = msg;
  document.body.appendChild(n);
  setTimeout(() => n.remove(), 4200);
}

// ---- Modal (accessible dialog; returns { el, close }) ----
export function openModal(html, { onClose, wide = false } = {}) {
  const prev = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'modal-back';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('no-scroll');
  const el = wrap.firstElementChild;
  const close = () => {
    wrap.remove(); document.body.classList.remove('no-scroll');
    document.removeEventListener('keydown', onKey);
    prev?.focus?.(); onClose?.();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
  $$('[data-close]', el).forEach((b) => b.addEventListener('click', close));
  (el.querySelector('[autofocus]') || el).focus();
  return { el, close };
}

export function confirmBox(message, okLabel) {
  return new Promise((resolve) => {
    const m = openModal(`<p class="modal-text">${esc(message)}</p>
      <div class="row end"><button class="btn ghost" data-close>${esc(t('common.cancel'))}</button><button class="btn primary" id="cb-ok">${esc(okLabel || t('common.ok'))}</button></div>`, { onClose: () => resolve(false) });
    $('#cb-ok', m.el).addEventListener('click', () => { resolve(true); m.close(); });
  });
}

// ---- Formatting ----
const LOC = { en: 'en-IN', mr: 'mr-IN', hi: 'hi-IN' };
export function fmtDate(v, withTime = true) {
  if (!v) return '';
  const s = String(v);
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s.replace(' ', 'T') + 'Z');
  if (isNaN(d)) return s;
  return new Intl.DateTimeFormat(LOC[getLang()] || 'en-IN', { dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}), timeZone: 'Asia/Kolkata' }).format(d);
}
export const nowLocalInput = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

// ---- Form helpers ----
export const opt = (value, label, sel) => `<option value="${esc(value)}"${String(sel) === String(value) ? ' selected' : ''}>${esc(label)}</option>`;
export function field(id, labelKey, inner, { help, required } = {}) {
  return `<div class="field" id="f-${id}"><label for="${id}">${esc(t(labelKey))}${required ? ' <span class="req" aria-hidden="true">*</span>' : ''}</label>${inner}
    ${help ? `<div class="help">${esc(t(help))}</div>` : ''}<div class="ferr" role="alert"></div></div>`;
}
export function showFieldError(id, msg) {
  const f = document.getElementById('f-' + id); if (!f) return false;
  f.classList.add('has-err'); $('.ferr', f).textContent = msg; return true;
}
export function clearErrors(root = document) { $$('.field.has-err', root).forEach((f) => { f.classList.remove('has-err'); $('.ferr', f).textContent = ''; }); const b = $('.banner.err', root); if (b) b.remove(); }
// Map server error codes to the form field they belong to.
const ERR_FIELD = { NAME_REQUIRED: 'complainant_name', MOBILE_INVALID: 'mobile', EMAIL_INVALID: 'email', ADDRESS_REQUIRED: 'address', DATE_INVALID: 'incident_at', DATE_FUTURE: 'incident_at',
  PLACE_REQUIRED: 'incident_place', CATEGORY_REQUIRED: 'category', CATEGORY_INVALID: 'category', DESCRIPTION_SHORT: 'description', BNS_REQUIRED: 'bns_input', FIR_REQUIRED: 'fir_no', FIR_YEAR_INVALID: 'fir_year', AREA_CONFIRM: 'in_area' };
export function showFormError(form, e) {
  clearErrors(form);
  const id = ERR_FIELD[e?.code];
  const msg = errText(e);
  if (id && showFieldError(id, msg)) { document.getElementById('f-' + id)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  form.insertAdjacentHTML('afterbegin', `<div class="banner err" role="alert">${esc(msg)}</div>`);
  form.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
export const busy = (btn, on) => { btn.disabled = on; btn.dataset.label ??= btn.textContent; btn.textContent = on ? t('common.wait') : btn.dataset.label; };

// ---- Keep what the user typed when the language is switched mid-form ----
export const keep = { on: false, snap: null, bns: null, otp: null };
export function snapshotForm() {
  const snap = {};
  $$('#view input, #view select, #view textarea').forEach((el) => {
    if (el.type === 'file' || el.type === 'password') return;
    if (el.type === 'radio') { if (el.checked) snap['r:' + el.name] = el.value; return; }
    if (!el.id) return;
    snap[el.id] = el.type === 'checkbox' ? el.checked : el.value;
  });
  return snap;
}
export function restoreForm(snap) {
  if (!snap) return;
  for (const [k, v] of Object.entries(snap)) {
    if (k.startsWith('r:')) { const r = document.querySelector(`#view input[type=radio][name="${k.slice(2)}"][value="${v}"]`); if (r) { r.checked = true; r.dispatchEvent(new Event('change')); } continue; }
    const el = document.getElementById(k); if (!el) continue;
    if (el.type === 'checkbox') el.checked = v; else el.value = v;
  }
}
