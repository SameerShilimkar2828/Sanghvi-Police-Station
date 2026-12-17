// App shell: layout (logo + credit), language persistence, hash router, role guards, PWA install.
import { t, getLang, setLang, hasLang, LANGS } from './i18n.js';
import { esc, $, $$, session, api, openModal, errText, keep, snapshotForm, restoreForm } from './core.js';
import * as pub from './public.js';
import * as staff from './staff.js';

// Replace this one path to use the official logo (see README, "Logo").
const LOGO_URL = '/img/maharashtra-police-logo.svg';
const root = document.getElementById('app');
let deferredInstall = null;

function shell() {
  const u = session.user;
  document.documentElement.lang = getLang();
  document.title = t('app.station') + ' · ' + t('app.name');
  root.innerHTML = `
    <header class="top">
      <a class="brand" href="#/" aria-label="${esc(t('app.station'))}">
        <div class="logo-col">
          <img class="logo" src="${LOGO_URL}" alt="${esc(t('app.logo_alt'))}" width="64" height="64">
          <div class="credit"><b>Prashant Shitole Sarkaar</b><span>${esc(t('credit.dev'))}: Prashant Shitole</span></div>
        </div>
        <div class="station"><strong>${esc(t('app.station'))}</strong><span>${esc(t('app.area'))}</span></div>
      </a>
      <div class="tools">
        <div class="langs" role="group" aria-label="${esc(t('lang.change'))}">${LANGS.map((l) => `<button data-l="${l.code}" class="${l.code === getLang() ? 'on' : ''}" aria-pressed="${l.code === getLang()}" lang="${l.code}">${l.short}</button>`).join('')}</div>
        ${u && session.token ? `<button class="btn ghost sm" id="logout">${esc(t('common.logout'))}</button>` : ''}
      </div>
    </header>
    <main id="view" tabindex="-1"></main>
    <footer class="foot">
      <div class="disclaimer"><strong>${esc(t('disc.title'))}</strong> ${esc(t('disc.text'))}</div>
      <div class="row gap wrap center"><button class="link" id="install">${esc(t('install.btn'))}</button>${u && session.token && !u.must_change_password ? `<a href="#/password">${esc(t('pw.title'))}</a>` : ''}</div>
      <div class="muted center">© ${esc(t('app.station'))} · <span>Prashant Shitole Sarkaar</span></div>
    </footer>`;
  $$('.langs [data-l]', root).forEach((b) => b.addEventListener('click', () => {
    keep.on = true; keep.snap = snapshotForm(); setLang(b.dataset.l); shell();
    route().finally(() => { restoreForm(keep.snap); keep.on = false; keep.snap = null; });
  }));
  $('#logout', root)?.addEventListener('click', () => { session.clear(); location.hash = '#/'; shell(); route(); });
  const inst = $('#install', root);
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) inst.hidden = true;
  inst.addEventListener('click', async () => {
    if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const m = openModal(`<h2>${esc(t('install.btn'))}</h2><p>${esc(ios ? t('install.ios') : t('install.android'))}</p><div class="row end"><button class="btn primary" data-close>${esc(t('common.ok'))}</button></div>`);
  });
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

const need = (roles) => {
  const u = session.user;
  if (!session.token || !u) { location.hash = '#/login'; return null; }
  if (u.must_change_password) { location.hash = '#/password'; return null; }
  if (!roles.includes(u.access_role)) { location.hash = '#/dash'; return null; }
  return u;
};

async function route() {
  const view = $('#view', root); if (!view) return;
  const [, p1, p2] = (location.hash || '#/').split('/');
  window.scrollTo(0, 0);
  try {
    if (!hasLang()) return pub.langScreen(view, { onDone: () => { shell(); route(); } });
    switch (p1 || '') {
      case '': return pub.home(view);
      case 'complain': return await pub.complainScreen(view);
      case 'track': return pub.trackScreen(view);
      case 'login': if (session.token && session.user && !session.user.must_change_password) { location.hash = '#/dash'; return; } return staff.loginScreen(view);
      case 'password': if (!session.token) { location.hash = '#/login'; return; } return staff.passwordScreen(view);
      case 'dash': { const u = need(['staff', 'admin']); return u && await staff.dashboard(view, u); }
      case 'c': { const u = need(['staff', 'admin']); return u && await staff.complaintDetail(view, p2, u); }
      case 'new': { const u = need(['staff', 'admin']); return u && await staff.newComplaint(view, u); }
      case 'admin': { const u = need(['admin']); if (!u) return; return (await import('./admin.js')).adminScreen(view, u); }
      default: location.hash = '#/';
    }
  } catch (e) { view.innerHTML = `<div class="banner err">${esc(errText(e))}</div><a class="btn primary" href="#/">${esc(t('common.home'))}</a>`; }
  finally { if (!hasLang()) $('.langs', root).hidden = false; }
}

window.addEventListener('hashchange', () => { shell(); route(); });
shell(); route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
