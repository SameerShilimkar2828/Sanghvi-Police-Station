// Admin area: Senior Police Inspector manages police personnel. Loaded only for the admin role.
import { t } from './i18n.js';
import { api, esc, $, $$, field, opt, openModal, confirmBox, toast, errText, showFormError, clearErrors, busy, fmtDate } from './core.js';

const genPw = () => { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const a = crypto.getRandomValues(new Uint32Array(10)); return [...a].map((n) => c[n % c.length]).join('') + '7a'; };

export async function adminScreen(root, me) {
  root.innerHTML = `<a class="back" href="#/dash">← ${esc(t('common.back'))}</a>
    <div class="row between wrap"><h1 class="page-title">${esc(t('admin.title'))}</h1><button class="btn primary" id="add">+ ${esc(t('admin.add'))}</button></div>
    <p class="lead">${esc(t('admin.lead'))}</p><div id="ulist" class="stack"><p class="muted">${esc(t('common.loading'))}</p></div>`;
  let data;
  const load = async () => {
    try { data = await api('/admin/users'); } catch (e) { $('#ulist', root).innerHTML = `<div class="banner err">${esc(errText(e))}</div>`; return; }
    $('#ulist', root).innerHTML = data.users.map((u) => `<article class="card user ${u.active ? '' : 'inactive'}">
      <div class="row between"><div><strong>${esc(u.full_name)}</strong>${u.id === me.id ? ` <small>(${esc(t('admin.you'))})</small>` : ''}<div class="muted">@${esc(u.username)}${u.badge_no ? ' · ' + esc(t('admin.badge')) + ' ' + esc(u.badge_no) : ''}</div></div>
      <span class="badge ${u.active ? 'st-CLOSED' : 'st-REJECTED'}">${esc(u.active ? t('admin.active') : t('admin.inactive'))}</span></div>
      <div class="chips"><span class="chip">${esc(t('rank.' + u.rank))}</span><span class="chip ${u.access_role === 'admin' ? 'accent' : ''}">${esc(t('role.' + u.access_role))}</span><span class="chip">${esc(t('duty.' + u.duty_role))}</span><span class="chip">${esc(t('post.' + u.posting))}</span></div>
      ${u.phone ? `<div class="muted">📞 ${esc(u.phone)}</div>` : ''}
      <div class="row wrap gap"><button class="btn outline sm" data-edit="${u.id}">${esc(t('common.edit'))}</button>
        <button class="btn outline sm" data-pw="${u.id}">${esc(t('admin.reset_pw'))}</button>
        ${u.id === me.id ? '' : `<button class="btn ${u.active ? 'danger' : 'primary'} sm" data-tog="${u.id}">${esc(u.active ? t('admin.deactivate') : t('admin.activate'))}</button>`}</div></article>`).join('');
    $$('[data-edit]', root).forEach((b) => b.addEventListener('click', () => userForm(data.users.find((u) => u.id === +b.dataset.edit))));
    $$('[data-pw]', root).forEach((b) => b.addEventListener('click', () => pwForm(data.users.find((u) => u.id === +b.dataset.pw))));
    $$('[data-tog]', root).forEach((b) => b.addEventListener('click', async () => {
      const u = data.users.find((x) => x.id === +b.dataset.tog);
      if (!await confirmBox(t(u.active ? 'admin.confirm_deactivate' : 'admin.confirm_activate').replace('{name}', u.full_name), u.active ? t('admin.deactivate') : t('admin.activate'))) return;
      try { await api('/admin/users/' + u.id, { method: 'PATCH', body: { active: !u.active } }); toast(t('common.saved')); load(); } catch (e) { toast(errText(e), 'err'); }
    }));
  };

  function userForm(u) {
    const o = data.options, edit = !!u;
    const m = openModal(`<div class="modal-h"><h2>${esc(edit ? t('admin.edit') : t('admin.add'))}</h2><button class="btn ghost sm" data-close aria-label="${esc(t('common.close'))}">✕</button></div>
      <form id="uf" novalidate>
        ${edit ? '' : field('username', 'admin.username', `<input id="username" autocapitalize="none" autocomplete="off" maxlength="30" required>`, { required: true, help: 'admin.username_help' })}
        ${edit ? '' : field('password', 'admin.temp_password', `<div class="row gap"><input id="password" autocomplete="new-password" required><button type="button" class="btn outline sm" id="gen">${esc(t('admin.generate'))}</button></div>`, { required: true, help: 'admin.temp_password_help' })}
        ${field('full_name', 'admin.full_name', `<input id="full_name" maxlength="100" required value="${esc(u?.full_name || '')}">`, { required: true })}
        ${field('rank', 'admin.rank', `<select id="rank">${o.ranks.map((r) => opt(r, t('rank.' + r), u?.rank)).join('')}</select>`, { required: true })}
        ${field('access_role', 'admin.access_role', `<select id="access_role">${o.access_roles.map((r) => opt(r, t('role.' + r), u?.access_role || 'staff')).join('')}</select>`, { help: 'admin.access_help' })}
        ${field('duty_role', 'admin.duty_role', `<select id="duty_role">${o.duty_roles.map((r) => opt(r, t('duty.' + r), u?.duty_role)).join('')}</select>`)}
        ${field('posting', 'admin.posting', `<select id="posting">${o.postings.map((r) => opt(r, t('post.' + r), u?.posting)).join('')}</select>`)}
        ${field('badge_no', 'admin.badge_no', `<input id="badge_no" maxlength="30" value="${esc(u?.badge_no || '')}">`)}
        ${field('phone', 'admin.phone', `<input id="phone" type="tel" inputmode="numeric" maxlength="14" value="${esc(u?.phone || '')}">`)}
        <div class="row end"><button type="button" class="btn ghost" data-close>${esc(t('common.cancel'))}</button><button class="btn primary" type="submit">${esc(t('common.save'))}</button></div>
      </form>`);
    const form = $('#uf', m.el);
    $('#gen', m.el)?.addEventListener('click', () => { $('#password', m.el).value = genPw(); $('#password', m.el).type = 'text'; });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault(); clearErrors(form);
      const body = {}; ['full_name', 'rank', 'access_role', 'duty_role', 'posting', 'badge_no', 'phone'].forEach((k) => { body[k] = $('#' + k, form).value; });
      const btn = $('button[type=submit]', form); busy(btn, true);
      try {
        if (edit) await api('/admin/users/' + u.id, { method: 'PATCH', body });
        else await api('/admin/users', { method: 'POST', body: { ...body, username: $('#username', form).value, password: $('#password', form).value } });
        m.close(); toast(t('common.saved')); load();
      } catch (e) {
        const map = { USERNAME_INVALID: 'username', USERNAME_TAKEN: 'username', PASSWORD_WEAK: 'password', NAME_REQUIRED: 'full_name', MOBILE_INVALID: 'phone' };
        const f = map[e.code] && document.getElementById('f-' + map[e.code]);
        if (f) { f.classList.add('has-err'); $('.ferr', f).textContent = errText(e); } else showFormError(form, e);
      }
      busy(btn, false);
    });
  }

  function pwForm(u) {
    const pw = genPw();
    const m = openModal(`<div class="modal-h"><h2>${esc(t('admin.reset_pw'))}</h2><button class="btn ghost sm" data-close>✕</button></div>
      <p>${esc(u.full_name)} (@${esc(u.username)})</p>
      <form id="pf" novalidate>${field('password', 'admin.temp_password', `<input id="password" value="${esc(pw)}" autocomplete="off">`, { help: 'admin.temp_password_help' })}
      <div class="row end"><button type="button" class="btn ghost" data-close>${esc(t('common.cancel'))}</button><button class="btn primary" type="submit">${esc(t('admin.reset_pw'))}</button></div></form>`);
    $('#pf', m.el).addEventListener('submit', async (ev) => {
      ev.preventDefault(); const form = ev.currentTarget; clearErrors(form);
      try { await api(`/admin/users/${u.id}/reset-password`, { method: 'POST', body: { password: $('#password', form).value } }); m.close(); toast(t('admin.pw_reset_done')); load(); }
      catch (e) { const f = document.getElementById('f-password'); f.classList.add('has-err'); $('.ferr', f).textContent = errText(e); }
    });
  }
  $('#add', root).addEventListener('click', () => userForm(null));
  load();
}
