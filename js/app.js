import { route, start } from './router.js';
import { toast } from './ui.js';
import { store } from './store.js';
import { initAnalytics, trackPage, trackEvent } from './analytics.js';
window.__store = store;
// Each page's code is loaded when the student first opens it (the service worker already holds every file),
// so a first visit downloads only what the first screen needs.
const lazy = (file) => async (...a) => (await import(`./views/${file}.js`)).default(...a);
route('home', lazy('home'));
route('subject', lazy('subject'));
route('chapter', lazy('chapter'));
route('tests', lazy('tests'));
route('exam', lazy('exam'));
route('result', lazy('result'));
route('pyq', lazy('pyq'));
route('progress', lazy('progress'));
route('settings', lazy('settings'));
route('today', lazy('today'));
route('flashcards', lazy('flashcards'));
route('speed', lazy('speed'));
route('plan', lazy('plan'));
route('rank', lazy('rank'));
route('report', lazy('report'));
route('sheet', lazy('sheet'));
route('examday', lazy('examday'));
route('search', lazy('search'));
route('privacy', lazy('privacy'));
route('likely', lazy('likely'));
route('chapters', lazy('chapters'));
route('class', lazy('classtest'));
route('board', lazy('board'));
route('*', () => { const d = document.createElement('div'); d.className = 'empty'; d.textContent = 'Page not found.'; return d; });

const app = document.getElementById('app');
// Global loading indicator driven by data.js progress events
const loader = document.createElement('div'); loader.id = 'loader'; loader.className = 'loader hidden'; loader.innerHTML = '<div class="loader-box"><div class="spin"></div><div class="loader-text">Loading…</div><div class="progress"><span style="width:0%"></span></div><div class="muted" style="font-size:.8rem;margin-top:6px">First time on a chapter needs internet. After that it works offline.</div></div>';
document.body.appendChild(loader);
let loaderTimer;
window.addEventListener('kcet:loading', (e) => {
  const { done, total, label } = e.detail;
  loader.querySelector('.loader-text').textContent = `${label} ${done}/${total}`;
  loader.querySelector('.progress span').style.width = (total ? 100 * done / total : 0) + '%';
  clearTimeout(loaderTimer);
  if (done >= total) loaderTimer = setTimeout(() => loader.classList.add('hidden'), 250); else loader.classList.remove('hidden');
});
let cleanup = null, renderToken = 0;
// Which bottom tab is lit for each page.
const NAV = { home: 'home', today: 'home', search: 'home', chapters: 'chapters', subject: 'chapters', chapter: 'chapters', sheet: 'chapters', board: 'chapters', flashcards: 'chapters', likely: 'chapters', tests: 'tests', class: 'tests', exam: 'tests', result: 'tests', speed: 'tests', pyq: 'tests', progress: 'progress', plan: 'progress', rank: 'progress', report: 'progress', examday: 'progress', settings: 'progress', privacy: 'progress' };

// The welcome tour no longer opens by itself: a first-time student should reach a question in one tap.
// It can still be replayed from Settings.

initAnalytics();
window.addEventListener('kcet:event', (e) => trackEvent(e.detail.name, e.detail.params));
start(async (build, name) => {
  trackPage(name);
  if (typeof cleanup === 'function') { try { cleanup(); } catch {} cleanup = null; }
  window.scrollTo(0, 0);
  const tab = NAV[name] || name;
  document.querySelectorAll('.bottomnav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === tab));
  // Keep the current page on screen while the next one loads; show the spinner only if it takes a moment.
  const my = ++renderToken;
  const slow = setTimeout(() => { if (my === renderToken) app.innerHTML = '<div class="loading"><div class="spin"></div>Loading…</div>'; }, 180);
  try {
    const node = await build();
    clearTimeout(slow); if (my !== renderToken) return; // the student already moved on
    app.innerHTML = ''; window.scrollTo(0, 0);
    if (node) { app.appendChild(node); cleanup = node._cleanup || null; }
  } catch (e) {
    clearTimeout(slow); if (my !== renderToken) return;
    console.error(e);
    app.innerHTML = `<div class="card"><h2>Something went wrong</h2><p class="muted">${e.message}</p><a class="btn" href="#/">Go home</a></div>`;
  }
});

// PWA install prompt
let deferredPrompt = null;
const installBtn = document.getElementById('installBtn');
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; window.__installPrompt = e; installBtn.classList.remove('hidden'); window.dispatchEvent(new Event('kcet:installable')); });
installBtn.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  if (outcome === 'accepted') toast('App installed. Works offline now.');
  deferredPrompt = null; installBtn.classList.add('hidden');
});
window.addEventListener('appinstalled', () => installBtn.classList.add('hidden'));

if ('serviceWorker' in navigator) {
  // When a new version takes control, reload once so the page runs the new code (not on first install).
  let hadController = !!navigator.serviceWorker.controller, refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !refreshing) { refreshing = true; toast('Updating to the latest version…', 1500); setTimeout(() => location.reload(), 600); } hadController = true; });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('New version ready…', 2000);
        });
      });
    }).catch((e) => console.warn('SW failed', e));
  });
}
window.addEventListener('offline', () => toast('You are offline. Saved chapters still work.'));
