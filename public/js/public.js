// Public (citizen) screens: language, home, register complaint (OTP), track.
import { t, setLang, getLang, LANGS } from './i18n.js';
import { api, esc, $, $$, field, opt, nowLocalInput, fmtDate, showFormError, clearErrors, errText, busy, toast, session, keep } from './core.js';

export function langScreen(root, { onDone }) {
  root.innerHTML = `<section class="card center lang-screen">
    <h1>Choose your language<br>भाषा निवडा · भाषा चुनें</h1>
    <div class="stack">${LANGS.map((l) => `<button class="btn big ${l.code === getLang() ? 'primary' : 'outline'}" data-l="${l.code}">${l.native}<small>${l.en}</small></button>`).join('')}</div></section>`;
  $$('[data-l]', root).forEach((b) => b.addEventListener('click', () => { setLang(b.dataset.l); onDone(); }));
}

export function home(root) {
  const loggedIn = !!session.token && session.user && !session.user.must_change_password;
  root.innerHTML = `
    <div class="banner emerg"><strong>${esc(t('home.emergency'))}</strong> ${esc(t('home.emergency_nums'))}</div>
    <h1 class="page-title">${esc(t('home.welcome'))}</h1>
    <p class="lead">${esc(t('home.lead'))}</p>
    <div class="stack">
      <a class="btn big primary" href="#/complain"><span class="ic">📝</span>${esc(t('home.register'))}<small>${esc(t('home.register_sub'))}</small></a>
      <a class="btn big outline" href="#/track"><span class="ic">🔎</span>${esc(t('home.track'))}<small>${esc(t('home.track_sub'))}</small></a>
      <a class="btn big dark" href="${loggedIn ? '#/dash' : '#/login'}"><span class="ic">🛡️</span>${esc(loggedIn ? t('home.dashboard') : t('home.police_login'))}<small>${esc(t('home.police_sub'))}</small></a>
    </div>`;
}

function fileInput() {
  return `<input type="file" id="files" accept="image/jpeg,image/png,image/webp,application/pdf" multiple>
    <ul class="filelist" id="filelist"></ul>`;
}
export function wireFiles(root, max, maxMb) {
  const input = $('#files', root), list = $('#filelist', root);
  let files = [];
  input.addEventListener('change', () => {
    const picked = [...input.files];
    const ok = [];
    for (const f of [...files, ...picked]) {
      if (f.size > maxMb * 1048576) { toast(t('err.FILE_TOO_BIG'), 'err'); continue; }
      if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type)) { toast(t('err.FILE_TYPE'), 'err'); continue; }
      ok.push(f);
    }
    if (ok.length > max) toast(t('err.TOO_MANY_FILES'), 'err');
    files = ok.slice(0, max); input.value = ''; draw();
  });
  const draw = () => {
    list.innerHTML = files.map((f, i) => `<li>${esc(f.name)} <small>(${Math.ceil(f.size / 1024)} KB)</small> <button type="button" class="link" data-rm="${i}" aria-label="${esc(t('common.remove'))}">✕</button></li>`).join('');
    $$('[data-rm]', list).forEach((b) => b.addEventListener('click', () => { files.splice(+b.dataset.rm, 1); draw(); }));
  };
  return () => files;
}

/** Shared complaint-details fields (public + staff). */
export function detailFields({ categories, localities, staff = false, groups }) {
  const catOpts = groups
    ? `<optgroup label="${esc(t('cat.group_general'))}">${groups.general.map((c) => opt(c, t('cat.' + c))).join('')}</optgroup>
       <optgroup label="${esc(t('cat.group_criminal'))}">${groups.criminal.map((c) => opt(c, t('cat.' + c))).join('')}</optgroup>`
    : categories.map((c) => opt(c, t('cat.' + c))).join('');
  return `
    ${field('complainant_name', 'f.name', `<input id="complainant_name" name="complainant_name" autocomplete="name" maxlength="100" required>`, { required: true })}
    ${staff ? field('mobile', 'f.mobile', `<input id="mobile" name="mobile" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="9XXXXXXXXX" required>`, { required: true, help: 'f.mobile_help' }) : ''}
    ${field('email', 'f.email', `<input id="email" name="email" type="email" autocomplete="email" maxlength="120">`, { help: 'f.optional' })}
    ${field('address', 'f.address', `<textarea id="address" name="address" rows="2" maxlength="300" autocomplete="street-address" required></textarea>`, { required: true, help: 'f.address_help' })}
    ${field('incident_at', 'f.incident_at', `<input id="incident_at" name="incident_at" type="datetime-local" max="${nowLocalInput()}" value="${nowLocalInput()}" required>`, { required: true })}
    ${field('incident_place', 'f.incident_place', `<input id="incident_place" name="incident_place" maxlength="200" required>`, { required: true, help: 'f.place_help' })}
    ${field('locality', 'f.locality', `<select id="locality" name="locality"><option value="">${esc(t('common.select'))}</option>${localities.map((l) => opt(l, t('loc.' + l))).join('')}</select>`)}
    ${field('category', 'f.category', `<select id="category" name="category" required><option value="">${esc(t('common.select'))}</option>${catOpts}</select>`, { required: true, help: staff ? 'f.category_help_staff' : 'f.category_help' })}
    ${field('description', 'f.description', `<textarea id="description" name="description" rows="5" maxlength="3000" required></textarea>`, { required: true, help: 'f.description_help' })}
    <div class="field"><label for="files">${esc(t('f.attachments'))}</label>${fileInput()}<div class="help">${esc(t('f.attachments_help'))}</div></div>`;
}

export async function complainScreen(root) {
  const cfg = await api('/public/config', { auth: false });
  let otpToken = null, verifiedMobile = null;
  if (!keep.on) keep.otp = null;
  root.innerHTML = `
    <a class="back" href="#/">← ${esc(t('common.back'))}</a>
    <h1 class="page-title">${esc(t('pub.title'))}</h1>
    <div class="banner emerg small"><strong>${esc(t('home.emergency'))}</strong> ${esc(t('home.emergency_nums'))}</div>
    <p class="lead">${esc(t('pub.lead'))}</p>
    <section class="card" id="otp-card" aria-labelledby="otp-h">
      <h2 id="otp-h">1. ${esc(t('pub.verify_title'))}</h2>
      <div class="field" id="f-otp_mobile"><label for="otp_mobile">${esc(t('f.mobile'))} <span class="req">*</span></label>
        <input id="otp_mobile" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="9XXXXXXXXX">
        <div class="help">${esc(t('f.mobile_help'))}</div><div class="ferr" role="alert"></div></div>
      <button class="btn primary" id="otp-send" type="button">${esc(t('pub.send_otp'))}</button>
      <div id="otp-step2" hidden>
        <div class="banner info" id="otp-demo" hidden></div>
        <div class="field" id="f-otp_code"><label for="otp_code">${esc(t('pub.enter_otp'))}</label>
          <input id="otp_code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••"><div class="ferr" role="alert"></div></div>
        <button class="btn primary" id="otp-verify" type="button">${esc(t('pub.verify'))}</button>
      </div>
    </section>
    <form class="card" id="cform" novalidate hidden aria-labelledby="det-h">
      <h2 id="det-h">2. ${esc(t('pub.details_title'))}</h2>
      <div class="banner ok" id="verified-note"></div>
      ${detailFields({ categories: cfg.categories, localities: cfg.localities })}
      <div class="field" id="f-in_area"><label class="check"><input type="checkbox" id="in_area" name="in_area"><span>${esc(t('pub.in_area'))}</span></label><div class="ferr" role="alert"></div></div>
      <p class="notice">${esc(t('pub.notice'))}</p>
      <button class="btn big primary" type="submit">${esc(t('pub.submit'))}</button>
    </form>
    <div id="done" hidden></div>`;

  function showVerified() {
    otpToken = keep.otp.token; verifiedMobile = keep.otp.mobile;
    $('#otp-card', root).hidden = true; $('#cform', root).hidden = false;
    $('#verified-note', root).textContent = '✓ ' + t('pub.verified') + ' +91 ' + verifiedMobile;
  }
  if (keep.on && keep.otp && Date.now() - keep.otp.ts < 25 * 60 * 1000) showVerified();
  const sendBtn = $('#otp-send', root), verBtn = $('#otp-verify', root);
  const otpErr = (id, msg) => { const f = $('#f-' + id, root); f.classList.add('has-err'); $('.ferr', f).textContent = msg; };
  sendBtn.addEventListener('click', async () => {
    clearErrors($('#otp-card', root));
    busy(sendBtn, true);
    try {
      const r = await api('/public/otp/request', { method: 'POST', body: { mobile: $('#otp_mobile', root).value }, auth: false });
      $('#otp-step2', root).hidden = false;
      if (r.demo_otp) { const d = $('#otp-demo', root); d.hidden = false; d.textContent = t('pub.demo_otp') + ' ' + r.demo_otp; }
      sendBtn.textContent = sendBtn.dataset.label = t('pub.resend_otp');
      $('#otp_code', root).focus();
    } catch (e) { otpErr('otp_mobile', errText(e)); }
    busy(sendBtn, false);
  });
  verBtn.addEventListener('click', async () => {
    clearErrors($('#otp-card', root)); busy(verBtn, true);
    try {
      const mobile = $('#otp_mobile', root).value;
      const r = await api('/public/otp/verify', { method: 'POST', body: { mobile, otp: $('#otp_code', root).value }, auth: false });
      keep.otp = { token: r.otp_token, mobile: mobile.replace(/\D/g, '').slice(-10), ts: Date.now() };
      showVerified(); $('#cform', root).scrollIntoView({ behavior: 'smooth' }); $('#complainant_name', root).focus();
    } catch (e) { otpErr('otp_code', errText(e)); }
    busy(verBtn, false);
  });

  const getFiles = wireFiles(root, cfg.max_files, cfg.max_file_mb);
  const form = $('#cform', root);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault(); clearErrors(form);
    const btn = $('button[type=submit]', form); busy(btn, true);
    try {
      const fd = new FormData(form);
      fd.set('mobile', verifiedMobile); fd.set('lang', getLang());
      fd.set('in_area', $('#in_area', form).checked ? 'true' : 'false');
      fd.set('incident_at', new Date($('#incident_at', form).value).toISOString());
      getFiles().forEach((f) => fd.append('files', f));
      const r = await api('/public/complaints', { method: 'POST', form: fd, headers: { 'X-OTP-Token': otpToken }, auth: false });
      form.hidden = true; keep.otp = null;
      const d = $('#done', root); d.hidden = false;
      d.innerHTML = `<section class="card center success"><div class="big-ic">✅</div><h2>${esc(t('pub.done_title'))}</h2>
        <p>${esc(t('pub.done_ref'))}</p><div class="refno" id="refno">${esc(r.reference)}</div>
        <button class="btn outline" id="copy-ref" type="button">${esc(t('common.copy'))}</button>
        <p class="notice">${esc(t('pub.done_note'))}</p>
        <a class="btn primary" href="#/track">${esc(t('home.track'))}</a> <a class="btn ghost" href="#/">${esc(t('common.home'))}</a></section>`;
      $('#copy-ref', d).addEventListener('click', () => { navigator.clipboard?.writeText(r.reference); toast(t('common.copied')); });
      window.scrollTo(0, 0);
    } catch (e) { showFormError(form, e); }
    busy(btn, false);
  });
}

export function trackScreen(root) {
  root.innerHTML = `<a class="back" href="#/">← ${esc(t('common.back'))}</a>
    <h1 class="page-title">${esc(t('track.title'))}</h1><p class="lead">${esc(t('track.lead'))}</p>
    <form class="card" id="tform" novalidate>
      ${field('reference', 'track.reference', `<input id="reference" autocapitalize="characters" placeholder="SPS-2026-000001" maxlength="30" required>`, { required: true })}
      ${field('mobile', 'f.mobile', `<input id="mobile" type="tel" inputmode="numeric" maxlength="14" placeholder="9XXXXXXXXX" required>`, { required: true })}
      <button class="btn primary big" type="submit">${esc(t('track.check'))}</button>
    </form><div id="tres"></div>`;
  $('#tform', root).addEventListener('submit', async (ev) => {
    ev.preventDefault(); const form = ev.currentTarget; clearErrors(form);
    const btn = $('button', form); busy(btn, true);
    try {
      const r = await api('/public/track', { method: 'POST', auth: false, body: { reference: $('#reference', form).value, mobile: $('#mobile', form).value } });
      $('#tres', root).innerHTML = `<section class="card"><div class="row between"><div class="refno sm">${esc(r.reference)}</div><span class="badge st-${esc(r.status)}">${esc(t('status.' + r.status))}</span></div>
        ${r.category ? `<p><strong>${esc(t('f.category'))}:</strong> ${esc(t('cat.' + r.category))}</p>` : ''}
        <p><strong>${esc(t('track.registered_on'))}:</strong> ${esc(fmtDate(r.created_at))}</p>
        <h3>${esc(t('track.history'))}</h3><ol class="timeline">${r.updates.map((u) => `<li><div class="tl-h">${u.status ? `<span class="badge st-${esc(u.status)}">${esc(t('status.' + u.status))}</span>` : ''} <small>${esc(fmtDate(u.created_at))}</small></div>${u.note ? `<div>${esc(u.note)}</div>` : ''}</li>`).reverse().join('')}</ol>
        <p class="notice">${esc(t('track.note'))}</p></section>`;
    } catch (e) { $('#tres', root).innerHTML = ''; showFormError(form, e.code === 'NOT_FOUND' || e.code === 'TRACK_INVALID' ? { code: 'TRACK_' + (e.code === 'NOT_FOUND' ? 'NOTFOUND' : 'INVALID') } : e); }
    busy(btn, false);
  });
}
