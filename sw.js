/* KCET Prep service worker: offline-first for app shell, network-first for data with cache fallback. */
const VERSION = 'kcet-v64';
const SHELL = [
  './', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/analytics.js', './js/router.js', './js/store.js', './js/reminder.js', './js/data.js', './js/ui.js', './js/match.js', './js/next.js', './js/boardexam.js', './js/apply.js', './js/views/board.js', './js/classtest.js', './js/views/classtest.js',
  './js/views/home.js', './js/views/subject.js', './js/views/chapter.js',
  './js/views/tests.js', './js/views/exam.js', './js/views/result.js',
  './js/views/pyq.js', './js/views/progress.js', './js/views/settings.js', './js/views/today.js', './js/views/flashcards.js', './js/views/speed.js', './js/views/tour.js', './js/views/report.js', './js/views/sheet.js', './js/views/examday.js', './js/views/search.js', './js/views/privacy.js', './js/views/likely.js', './js/views/chapters.js', './js/views/chapter-pyq.js', './js/theme.js', './css/sheet.css', './js/views/plan.js', './js/views/rank.js', './data/rank-bands.json',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './data/syllabus.json', './data/pyq/index.json', './data/flashcards/physics.json', './data/flashcards/chemistry.json', './data/flashcards/maths.json'
];

// Chapter data and the maths library live in their own caches, which an app update does NOT delete.
// Before this, every release wiped the chapters a student had saved for offline use.
const DATA = 'kcet-data-v1', LIB = 'kcet-lib-v1';
const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
const LIBS = [KATEX + 'katex.min.css', KATEX + 'katex.min.js', KATEX + 'contrib/auto-render.min.js',
  ...['Main-Regular', 'Main-Bold', 'Main-Italic', 'Math-Italic', 'Size1-Regular', 'Size2-Regular', 'AMS-Regular'].map((f) => `${KATEX}fonts/KaTeX_${f}.woff2`)];

self.addEventListener('install', (e) => {
  // Maths library: fetched once, kept across updates, so formulas render on the very first offline visit.
  e.waitUntil(caches.open(LIB).then(async (c) => { for (const u of LIBS) { try { if (!(await c.match(u))) { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } } catch {} } }));
  e.waitUntil(caches.open(VERSION).then(async (c) => { for (const u of SHELL) { try { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + VERSION, { cache: 'no-cache' }); if (r.ok && !r.redirected) await c.put(u, r); } catch {} } }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys(); const data = await caches.open(DATA);
    for (const k of keys) {
      if (k === VERSION || k === DATA || k === LIB) continue;
      // One-time rescue: chapters saved under an old app version move to the data cache before that version is removed.
      try { const old = await caches.open(k); for (const req of await old.keys()) { if (new URL(req.url).pathname.includes('/data/') && !(await data.match(req))) { const res = await old.match(req); if (res) await data.put(req, res); } } } catch {}
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

// Never cache a redirected response: Safari refuses to use it ("Response served by service worker has redirections").
const cacheable = (res, url) => res && res.ok && !res.redirected && (url.origin === location.origin || url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com');

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // The static lesson and paper pages under /kcet/ are ordinary web pages: leave them to the browser,
  // so they are never served a stale stylesheet or the app shell at the wrong address.
  if (url.origin === location.origin && (url.pathname.startsWith('/kcet/') || url.pathname === '/sitemap.xml')) return;

  // Page navigations: network first, app shell from cache when offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('./')));
    return;
  }

  // Question data: network first (so new questions arrive), fall back to the saved copy.
  if (url.origin === location.origin && url.pathname.includes('/data/')) {
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then((res) => {
        if (cacheable(res, url)) { const copy = res.clone(); caches.open(DATA).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // Analytics is never cached.
  if (/google-analytics\.com|googletagmanager\.com/.test(url.hostname)) return;

  // Everything else: cache first, then network and store. Our own files go in the versioned app cache,
  // the maths library and fonts in the library cache that survives updates.
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (cacheable(res, url)) { const copy = res.clone(); caches.open(url.origin === location.origin ? VERSION : LIB).then((c) => c.put(req, copy)); }
      return res;
    }))
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});
