// Police staff / admin screens: login, change password, dashboard, complaint detail, register new complaint.
import { t } from './i18n.js';
import { api, esc, $, $$, field, opt, fmtDate, session, toast, errText, showFormError, clearErrors, busy, openModal, nowLocalInput, keep } from './core.js';
import { detailFields, wireFiles } from './public.js';

export function loginScreen(root) {
  root.innerHTML = `<a class="back" href="#/">← ${esc(t('common.back'))}</a>
    <h1 class="page-title">${esc(t('login.title'))}</h1><p class="lead">${esc(t('login.lead'))}</p>
    <form class="card" id="lform" novalidate>
      ${field('username', 'login.username', `<input id="username" autocapitalize="none" autocomplete="username" required>`, { required: true })}
      ${field('password', 'login.password', `<input id="password" type="password" autocomplete="current-password" required>`, { required: true })}
      <button class="btn big primary" type="submit">${esc(t('login.submit'))}</button>
      <p class="notice">${esc(t('login.no_register'))}</p></form>`;
  $('#lform', root).addEventListener('submit', async (ev) => {
    ev.preventDefault(); const form = ev.currentTarget; clearErrors(form);
    const btn = $('button', form); busy(btn, true);
    try {
      const r = await api('/auth/login', { method: 'POST', auth: false, body: { username: $('#username', form).value, password: $('#password', form).value } });
      session.set(r.token, r.user);
      location.hash = r.user.must_change_password ? '#/password' : '#/dash';
    } catch (e) { showFormError(form, e); }
    busy(btn, false);
  });
}

export function passwordScreen(root) {
  const forced = session.user?.must_change_password;
  root.innerHTML = `${forced ? '' : `<a class="back" href="#/dash">← ${esc(t('common.back'))}</a>`}
    <h1 class="page-title">${esc(t('pw.title'))}</h1>${forced ? `<div class="banner info">${esc(t('pw.forced'))}</div>` : ''}
    <form class="card" id="pform" novalidate>
      ${field('cur', 'pw.current', `<input id="cur" type="password" autocomplete="current-password" required>`, { required: true })}
      ${field('new1', 'pw.new', `<input id="new1" type="password" autocomplete="new-password" required>`, { required: true, help: 'pw.rules' })}
      ${field('new2', 'pw.confirm', `<input id="new2" type="password" autocomplete="new-password" required>`, { required: true })}
      <button class="btn big primary" type="submit">${esc(t('common.save'))}</button></form>`;
  $('#pform', root).addEventListener('submit', async (ev) => {
    ev.preventDefault(); const form = ev.currentTarget; clearErrors(form);
    if ($('#new1', form).value !== $('#new2', form).value) { const f = $('#f-new2', form); f.classList.add('has-err'); $('.ferr', f).textContent = t('err.PASSWORD_MISMATCH'); return; }
    const btn = $('button', form); busy(btn, true);
    try {
      await api('/auth/change-password', { method: 'POST', body: { current_password: $('#cur', form).value, new_password: $('#new1', form).value } });
      const me = await api('/auth/me'); session.setUser(me.user);
      toast(t('common.saved')); location.hash = '#/dash';
    } catch (e) { showFormError(form, e); }
    busy(btn, false);
  });
}

const STATUS_FILTERS = ['RECEIVED', 'VERIFICATION', 'REGISTERED', 'INVESTIGATION', 'CHARGESHEETED', 'CLOSED', 'REJECTED'];
let dashState = { q: '', status: '', category: '', source: '', record_type: '', assigned: '', page: 1 };

export async function dashboard(root, me) {
  const meta = await api('/staff/meta');
  const stats = await api('/staff/stats');
  root.innerHTML = `
    <div class="row between wrap"><h1 class="page-title">${esc(t('dash.title'))}</h1>
      <div class="row gap wrap"><a class="btn primary" href="#/new">+ ${esc(t('dash.new'))}</a>${me.access_role === 'admin' ? `<a class="btn outline" href="#/admin">👮 ${esc(t('admin.title'))}</a>` : ''}</div></div>
    <p class="muted">${esc(t('dash.hello'))}, <strong>${esc(me.full_name)}</strong> · ${esc(t('rank.' + me.rank))}</p>
    <div class="tiles">
      ${[['total', 'dash.total', ''], ['today', 'dash.today', ''], ['open', 'dash.open', 'open'], ['public_new', 'dash.public_new', 'pub'], ['unassigned', 'dash.unassigned', 'unas']]
        .map(([k, l, f]) => `<button class="tile" data-tile="${f}"><span class="n">${stats[k]}</span><span>${esc(t(l))}</span></button>`).join('')}
    </div>
    <section class="card filters">
      <div class="field"><label for="q" class="sr">${esc(t('dash.search'))}</label><input id="q" type="search" placeholder="${esc(t('dash.search_ph'))}" value="${esc(dashState.q)}"></div>
      <div class="grid2">
        <select id="f-status" aria-label="${esc(t('f.status'))}"><option value="">${esc(t('f.status'))}: ${esc(t('common.all'))}</option>${STATUS_FILTERS.map((s) => opt(s, t('status.' + s), dashState.status)).join('')}</select>
        <select id="f-category" aria-label="${esc(t('f.category'))}"><option value="">${esc(t('f.category'))}: ${esc(t('common.all'))}</option>${meta.categories.map((c) => opt(c, t('cat.' + c), dashState.category)).join('')}</select>
        <select id="f-source" aria-label="${esc(t('dash.source'))}"><option value="">${esc(t('dash.source'))}: ${esc(t('common.all'))}</option>${opt('public', t('dash.src_public'), dashState.source)}${opt('staff', t('dash.src_staff'), dashState.source)}</select>
        <select id="f-type" aria-label="${esc(t('dash.type'))}"><option value="">${esc(t('dash.type'))}: ${esc(t('common.all'))}</option>${opt('complaint', t('dash.type_complaint'), dashState.record_type)}${opt('crime_record', t('dash.type_record'), dashState.record_type)}</select>
        <select id="f-assigned" aria-label="${esc(t('dash.assigned'))}"><option value="">${esc(t('dash.assigned'))}: ${esc(t('common.all'))}</option>${opt('me', t('dash.assigned_me'), dashState.assigned)}${opt('none', t('dash.assigned_none'), dashState.assigned)}</select>
        <button class="btn ghost" id="reset">${esc(t('common.reset'))}</button>
      </div></section>
    <div id="clist" class="stack"></div><div id="pager" class="row between"></div>`;

  const load = async () => {
    const p = new URLSearchParams({ ...dashState, size: 10 }); [...p.keys()].forEach((k) => !p.get(k) && p.delete(k));
    const box = $('#clist', root);
    try {
      const r = await api('/staff/complaints?' + p);
      box.innerHTML = r.items.length ? r.items.map((c) => `<a class="card citem" href="#/c/${c.id}">
        <div class="row between"><span class="refno sm">${esc(c.reference)}</span><span class="badge st-${esc(c.status)}">${esc(t('status.' + c.status))}</span></div>
        <div><strong>${esc(c.complainant_name)}</strong> · ${esc(t('cat.' + c.category))}</div>
        <div class="muted clamp">${esc(c.description)}</div>
        <div class="chips">${c.bns_section ? `<span class="chip accent">${esc(t('bns.section'))} ${esc(c.bns_section)}</span>` : ''}
          <span class="chip">${esc(c.source === 'public' ? t('dash.src_public') : t('dash.src_staff'))}</span>
          ${c.record_type === 'crime_record' ? `<span class="chip">${esc(t('dash.type_record'))}${c.fir_no ? ' ' + esc(c.fir_no) + (c.fir_year ? '/' + c.fir_year : '') : ''}</span>` : ''}
          ${c.officer_name ? `<span class="chip">👮 ${esc(c.officer_name)}</span>` : ''}
          <span class="chip">${esc(fmtDate(c.created_at, false))}</span></div></a>`).join('') : `<p class="card center muted">${esc(t('dash.empty'))}</p>`;
      const pages = Math.max(1, Math.ceil(r.total / r.size));
      $('#pager', root).innerHTML = `<button class="btn outline" id="prev" ${r.page <= 1 ? 'disabled' : ''}>← ${esc(t('common.prev'))}</button><span>${r.page} / ${pages} · ${r.total}</span><button class="btn outline" id="next" ${r.page >= pages ? 'disabled' : ''}>${esc(t('common.next'))} →</button>`;
      $('#prev', root).onclick = () => { dashState.page--; load(); };
      $('#next', root).onclick = () => { dashState.page++; load(); };
    } catch (e) { box.innerHTML = `<div class="banner err">${esc(errText(e))}</div>`; }
  };
  let timer;
  $('#q', root).addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { dashState.q = e.target.value; dashState.page = 1; load(); }, 300); });
  for (const [id, k] of [['f-status', 'status'], ['f-category', 'category'], ['f-source', 'source'], ['f-type', 'record_type'], ['f-assigned', 'assigned']])
    $('#' + id, root).addEventListener('change', (e) => { dashState[k] = e.target.value; dashState.page = 1; load(); });
  $('#reset', root).addEventListener('click', () => { dashState = { q: '', status: '', category: '', source: '', record_type: '', assigned: '', page: 1 }; dashboard(root, me); });
  $$('[data-tile]', root).forEach((b) => b.addEventListener('click', () => {
    dashState = { q: '', status: '', category: '', source: '', record_type: '', assigned: '', page: 1 };
    if (b.dataset.tile === 'pub') { dashState.source = 'public'; dashState.status = 'RECEIVED'; }
    if (b.dataset.tile === 'unas') dashState.assigned = 'none';
    dashboard(root, me);
  }));
  load();
}

export async function complaintDetail(root, id, me) {
  root.innerHTML = `<a class="back" href="#/dash">← ${esc(t('common.back'))}</a><p class="muted">${esc(t('common.loading'))}</p>`;
  let d, meta;
  try { [d, meta] = await Promise.all([api('/staff/complaints/' + id), api('/staff/meta')]); } catch (e) { root.innerHTML = `<a class="back" href="#/dash">←</a><div class="banner err">${esc(errText(e))}</div>`; return; }
  const bns = await import('./bns.js');
  const c = d.complaint;
  let bnsSel = c.bns_section ? await api('/staff/bns/' + encodeURIComponent(c.bns_section)) : null;
  const row = (k, v) => v ? `<div class="kv"><dt>${esc(t(k))}</dt><dd>${v}</dd></div>` : '';
  root.innerHTML = `<a class="back" href="#/dash">← ${esc(t('common.back'))}</a>
    <div class="row between wrap"><h1 class="page-title"><span class="refno sm">${esc(c.reference)}</span></h1><span class="badge st-${esc(c.status)}">${esc(t('status.' + c.status))}</span></div>
    <section class="card"><dl>
      ${row('f.name', esc(c.complainant_name))}${row('f.mobile', `<a href="tel:${esc(c.mobile)}">${esc(c.mobile)}</a>`)}${row('f.email', esc(c.email))}${row('f.address', esc(c.address))}
      ${row('f.incident_at', esc(fmtDate(c.incident_at)))}${row('f.incident_place', esc(c.incident_place))}${row('f.locality', c.locality ? esc(t('loc.' + c.locality)) : '')}
      ${row('f.category', esc(t('cat.' + c.category)))}${row('dash.source', esc(c.source === 'public' ? t('dash.src_public') : t('dash.src_staff')))}
      ${row('dash.type', esc(c.record_type === 'crime_record' ? t('dash.type_record') : t('dash.type_complaint')))}
      ${row('f.fir', c.fir_no ? esc(c.fir_no + (c.fir_year ? ' / ' + c.fir_year : '')) : '')}
      ${row('dash.assigned', c.officer_name ? esc(c.officer_name + ' (' + t('rank.' + c.officer_rank) + ')') : '')}
      ${row('detail.registered_by', c.created_by_name ? esc(c.created_by_name) : '')}${row('track.registered_on', esc(fmtDate(c.created_at)))}
    </dl><h3>${esc(t('f.description'))}</h3><p class="pre">${esc(c.description)}</p>
    ${d.attachments.length ? `<h3>${esc(t('f.attachments'))}</h3><div class="chips" id="atts">${d.attachments.map((a) => `<button class="btn outline sm" data-att="${a.id}" data-mime="${esc(a.mime)}">📎 ${esc(a.filename)}</button>`).join('')}</div>` : ''}</section>
    <section class="card"><h2>${esc(t('bns.title'))}</h2><div id="bns-box"></div>
      <div class="row gap wrap"><button class="btn outline" id="bns-change">🔎 ${esc(t('bns.change'))}</button>${bnsSel ? `<button class="btn ghost" id="bns-clear">${esc(t('bns.clear'))}</button>` : ''}</div></section>
    <form class="card" id="uform" novalidate><h2>${esc(t('detail.update'))}</h2>
      ${field('status', 'f.status', `<select id="status">${meta.statuses.map((s) => opt(s, t('status.' + s), c.status)).join('')}</select>`)}
      ${field('assigned_to', 'dash.assigned', `<select id="assigned_to"><option value="">${esc(t('detail.unassigned'))}</option>${meta.officers.map((o) => opt(o.id, `${o.full_name} (${t('rank.' + o.rank)})`, c.assigned_to)).join('')}</select>`)}
      ${field('fir_no', 'f.fir_no', `<input id="fir_no" maxlength="30" value="${esc(c.fir_no || '')}">`)}${field('fir_year', 'f.fir_year', `<input id="fir_year" inputmode="numeric" maxlength="4" value="${esc(c.fir_year || '')}">`)}
      ${field('note', 'detail.note', `<textarea id="note" rows="3" maxlength="1000"></textarea>`)}
      <label class="check"><input type="checkbox" id="public_note"><span>${esc(t('detail.public_note'))}</span></label>
      <button class="btn primary big" type="submit">${esc(t('common.save'))}</button></form>
    <section class="card"><h2>${esc(t('detail.history'))}</h2><ol class="timeline">${d.updates.map((u) => `<li><div class="tl-h">${u.status ? `<span class="badge st-${esc(u.status)}">${esc(t('status.' + u.status))}</span>` : ''} <small>${esc(fmtDate(u.created_at))}${u.user_name ? ' · ' + esc(u.user_name) : ''}${u.public_visible ? ' · 👁 ' + esc(t('detail.visible')) : ''}</small></div>${u.note ? `<div>${esc(u.note)}</div>` : ''}</li>`).join('')}</ol></section>`;

  const drawBns = () => {
    $('#bns-box', root).innerHTML = bnsSel ? `${bns.chipHtml(bnsSel)}${bns.detailHtml(bnsSel)}` : `<p class="muted">${esc(t('bns.none_assigned'))}</p>`;
    $('#bns-clear', root)?.addEventListener('click', async () => {
      try { await api('/staff/complaints/' + id, { method: 'PATCH', body: { bns_section: '' } }); toast(t('common.saved')); complaintDetail(root, id, me); } catch (e) { toast(errText(e), 'err'); }
    });
  };
  drawBns();
  $('#bns-change', root).addEventListener('click', () => bns.openBnsLookup({ onSelect: async (b) => {
    try { await api('/staff/complaints/' + id, { method: 'PATCH', body: { bns_section: b.section } }); toast(t('common.saved')); complaintDetail(root, id, me); } catch (e) { toast(errText(e), 'err'); }
  } }));
  $$('[data-att]', root).forEach((b) => b.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/staff/attachments/' + b.dataset.att, { headers: { Authorization: 'Bearer ' + session.token } });
      if (!res.ok) throw new Error(); window.open(URL.createObjectURL(await res.blob()), '_blank', 'noopener');
    } catch { toast(t('err.SERVER_ERROR'), 'err'); }
  }));
  $('#uform', root).addEventListener('submit', async (ev) => {
    ev.preventDefault(); const form = ev.currentTarget; clearErrors(form);
    const body = { status: $('#status', form).value, assigned_to: $('#assigned_to', form).value || null, fir_no: $('#fir_no', form).value, fir_year: $('#fir_year', form).value, note: $('#note', form).value, public_note: $('#public_note', form).checked };
    const btn = $('button[type=submit]', form); busy(btn, true);
    try { await api('/staff/complaints/' + id, { method: 'PATCH', body }); toast(t('common.saved')); complaintDetail(root, id, me); }
    catch (e) { showFormError(form, e); busy(btn, false); }
  });
}

export async function newComplaint(root, me) {
  const meta = await api('/staff/meta');
  const bns = await import('./bns.js');
  const general = meta.categories.filter((c) => !meta.criminal_categories.includes(c));
  let chosen = keep.on ? keep.bns : null; keep.bns = chosen;
  root.innerHTML = `<a class="back" href="#/dash">← ${esc(t('common.back'))}</a>
    <h1 class="page-title">${esc(t('new.title'))}</h1><p class="lead">${esc(t('new.lead'))}</p>
    <form class="card" id="nform" novalidate>
      <fieldset class="radios"><legend>${esc(t('new.record_kind'))}</legend>
        <label class="check"><input type="radio" name="record_type" value="complaint" checked><span>${esc(t('dash.type_complaint'))}</span></label>
        <label class="check"><input type="radio" name="record_type" value="crime_record"><span>${esc(t('new.existing_record'))}</span></label></fieldset>
      <div id="fir-box" hidden><div class="grid2">${field('fir_no', 'f.fir_no', `<input id="fir_no" name="fir_no" maxlength="30">`, { required: true })}${field('fir_year', 'f.fir_year', `<input id="fir_year" name="fir_year" inputmode="numeric" maxlength="4" value="${new Date().getFullYear()}">`)}</div></div>
      ${detailFields({ localities: meta.localities, staff: true, groups: { general, criminal: meta.criminal_categories } })}
      <div class="field" id="f-bns_input"><label for="bns_input">${esc(t('bns.field_label'))}</label>
        <div class="row gap"><input id="bns_input" inputmode="search" autocomplete="off" placeholder="${esc(t('bns.search_ph'))}"><button type="button" class="btn outline" id="bns_open">🔎 ${esc(t('bns.search'))}</button></div>
        <div class="help">${esc(t('bns.field_help'))}</div><div id="bns-chosen"></div><div class="ferr" role="alert"></div></div>
      ${field('assigned_to', 'dash.assigned', `<select id="assigned_to" name="assigned_to"><option value="">${esc(t('detail.unassigned'))}</option>${meta.officers.map((o) => opt(o.id, `${o.full_name} (${t('rank.' + o.rank)})`, '')).join('')}</select>`)}
      <p class="notice">${esc(t('new.notice'))}</p>
      <button class="btn big primary" type="submit">${esc(t('new.submit'))}</button></form>`;
  const form = $('#nform', root);
  $$('[name=record_type]', form).forEach((r) => r.addEventListener('change', () => { $('#fir-box', form).hidden = form.record_type.value !== 'crime_record'; }));
  const draw = () => {
    keep.bns = chosen;
    $('#bns-chosen', form).innerHTML = chosen ? `${bns.chipHtml(chosen)}<button type="button" class="link" id="bns-x">${esc(t('bns.clear'))}</button>` : '';
    $('#bns-x', form)?.addEventListener('click', () => { chosen = null; $('#bns_input', form).value = ''; draw(); });
  };
  draw();
  const open = (initial, onClose) => bns.openBnsLookup({ initial, onClose, onSelect: (b) => { chosen = b; $('#bns_input', form).value = b.section; draw(); } });
  $('#bns_open', form).addEventListener('click', () => open($('#bns_input', form).value));
  let pop = false;
  // Typing a section number (or part of it) opens the pop-up with matching sections.
  $('#bns_input', form).addEventListener('input', (e) => {
    if (chosen) { chosen = null; draw(); }
    const v = e.target.value.trim();
    if (v && !pop) { pop = true; open(v, () => { pop = false; }); }
  });
  const getFiles = wireFiles(form, meta.max_files, meta.max_file_mb);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault(); clearErrors(form);
    const btn = $('button[type=submit]', form); busy(btn, true);
    try {
      const fd = new FormData(form);
      fd.delete('files'); fd.set('incident_at', new Date($('#incident_at', form).value).toISOString());
      if (chosen) fd.set('bns_section', chosen.section); else fd.delete('bns_section');
      fd.set('lang', document.documentElement.lang);
      getFiles().forEach((f) => fd.append('files', f));
      const r = await api('/staff/complaints', { method: 'POST', form: fd });
      toast(t('new.done') + ' ' + r.reference); location.hash = '#/c/' + r.id;
    } catch (e) { showFormError(form, e); }
    busy(btn, false);
  });
}
