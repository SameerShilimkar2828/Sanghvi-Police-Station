// BNS section lookup pop-up. Loaded ONLY for authenticated police (dynamic import from staff.js).
// All data comes from /api/staff/bns, which the server restricts to staff/admin tokens.
import { t, getLang } from './i18n.js';
import { api, esc, $, $$, openModal, errText } from './core.js';

export const bnsTitle = (b) => b['title_' + getLang()] || b.title_en;
const yn = (v) => ({ y: t('common.yes'), n: t('common.no'), v: t('bns.varies'), na: t('bns.na') }[v] || '—');
export function punText(p) {
  if (!p) return '—';
  if (p === 'var') return t('pun.var'); if (p === 'fine') return t('pun.fine');
  if (p === 'life') return t('pun.life'); if (p === 'death') return t('pun.death');
  const m = /^(\d+)([ym])$/.exec(p); if (m) return t(m[2] === 'y' ? 'pun.years' : 'pun.months').replace('{n}', m[1]);
  return p;
}
export const offenceBadge = (b) => b.is_offence
  ? `<span class="badge off-yes">⚠ ${esc(t('bns.offence_yes'))}</span>`
  : `<span class="badge off-no">ℹ ${esc(t('bns.offence_no'))}</span>`;

export function chipHtml(b) {
  return `<div class="bns-chip"><div class="bns-no">${esc(t('bns.section'))} ${esc(b.section)}</div><div class="bns-ti">${esc(bnsTitle(b))}</div>${offenceBadge(b)}</div>`;
}
export function detailHtml(b) {
  return `<dl class="bns-detail"><div><dt>${esc(t('bns.cognizable'))}</dt><dd>${esc(yn(b.cognizable))}</dd></div>
    <div><dt>${esc(t('bns.bailable'))}</dt><dd>${esc(yn(b.bailable))}</dd></div>
    <div><dt>${esc(t('bns.punishment'))}</dt><dd>${esc(punText(b.pun))}</dd></div></dl>`;
}

/** Opens the pop-up. onSelect(section) is called when the officer confirms a section. */
export function openBnsLookup({ initial = '', onSelect, onClose }) {
  const m = openModal(`
    <div class="modal-h"><h2>${esc(t('bns.popup_title'))}</h2><button class="btn ghost sm" data-close aria-label="${esc(t('common.close'))}">✕</button></div>
    <div class="field"><label for="bns-q">${esc(t('bns.search_label'))}</label>
      <input id="bns-q" inputmode="search" autocomplete="off" placeholder="${esc(t('bns.search_ph'))}" autofocus value="${esc(initial)}"></div>
    <div id="bns-list" class="bns-list" role="listbox" aria-label="${esc(t('bns.results'))}"></div>
    <div id="bns-sel" class="bns-sel" aria-live="polite"></div>
    <div class="row end sticky-actions"><button class="btn ghost" data-close>${esc(t('common.cancel'))}</button><button class="btn primary" id="bns-ok" disabled>${esc(t('bns.assign'))}</button></div>
    <p class="help">${esc(t('bns.verify_note'))}</p>`, { wide: true, onClose });
  const q = $('#bns-q', m.el), list = $('#bns-list', m.el), sel = $('#bns-sel', m.el), ok = $('#bns-ok', m.el);
  let chosen = null, timer, seq = 0, rows = [];
  const draw = () => {
    if (!rows.length) { list.innerHTML = `<p class="muted pad">${esc(t('bns.none'))}</p>`; return; }
    list.innerHTML = rows.map((b) => `<button type="button" role="option" class="bns-row ${chosen?.section === b.section ? 'on' : ''}" aria-selected="${chosen?.section === b.section}" data-s="${esc(b.section)}">
      <span class="bns-no">${esc(b.section)}</span><span class="bns-ti">${esc(bnsTitle(b))}</span>${offenceBadge(b)}</button>`).join('');
    $$('.bns-row', list).forEach((btn) => btn.addEventListener('click', () => {
      chosen = rows.find((x) => x.section === btn.dataset.s);
      ok.disabled = false; draw();
      sel.innerHTML = `<div class="sel-card"><div class="sel-h"><strong>${esc(t('bns.section'))} ${esc(chosen.section)}</strong> ${offenceBadge(chosen)}</div>
        <div>${esc(bnsTitle(chosen))}</div>${detailHtml(chosen)}
        ${chosen.is_offence ? '' : `<p class="help">${esc(t('bns.not_offence_help'))}</p>`}</div>`;
    }));
  };
  const search = async () => {
    const mine = ++seq;
    try {
      const r = await api('/staff/bns?limit=40&q=' + encodeURIComponent(q.value.trim()));
      if (mine !== seq) return; rows = r.results; draw();
    } catch (e) { list.innerHTML = `<p class="banner err">${esc(errText(e))}</p>`; }
  };
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 180); });
  ok.addEventListener('click', () => { if (chosen) { onSelect(chosen); m.close(); } });
  search();
  return m;
}
