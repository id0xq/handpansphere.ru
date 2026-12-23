/* Handpan Sphere service worker: keeps the page and its files for offline use.
   The build (vite.config.ts) fills in VERSION and FILES; this file is a template. */
const VERSION = "8adf5750cfd3";
const FILES = ["./","assets/check-BVJA2q-0.js","assets/check-fRjxElDK.css","assets/clock.worker-CyZCxCfm.js","assets/encoder.worker-DtnvVzVw.js","assets/grain-DhYUbAKX.png","assets/i18n-4Kdca7er.js","assets/knob-DQuWyFTG.js","assets/latency-GaLqDvrC.js","assets/loop.worker-BzaaN4p5.js","assets/main-Bw3P_Aqg.css","assets/main-s4YFXg7j.js","assets/onest-cyrillic-ext-wght-normal-DOFToQv1.woff2","assets/onest-cyrillic-wght-normal-DayYxulF.woff2","assets/onest-latin-ext-wght-normal-QAhDxQuo.woff2","assets/onest-latin-wght-normal-Dun_Rd-l.woff2","assets/onest-math-wght-normal-Bl4ZGkZl.woff2","assets/onest-symbols-wght-normal-DxQzqQfC.woff2","assets/onest-vietnamese-wght-normal-BBxOatbv.woff2","assets/params-Dhw6qQ-j.js","assets/params-QhfIaQdQ.css","assets/render.worker-DNPe79c5.js","assets/unbounded-cyrillic-wght-normal-C627f1f8.woff2","assets/unbounded-latin-ext-wght-normal-D6H-S6MW.woff2","assets/unbounded-latin-wght-normal-D5afBTBx.woff2","assets/unbounded-vietnamese-wght-normal-rat7GD3o.woff2","assets/wash-CxQ38EFJ.js","assets/worklet-Cj_ib60t.js","icons/app-rounded.svg","icons/app.svg","icons/apple-touch-icon.png","icons/favicon-32.png","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","icons/maskable-512.png","icons/maskable.svg","manifest.webmanifest","qr-bandlink.svg"]; // paths relative to the scope; './' is the page itself
const CACHE = 'hs-app-' + VERSION;
const KEEP = ['hs-samples']; // caches that outlive app versions (note samples, the nature's recordings, the drum loops)

// A new version downloads everything first, then takes over; the open page keeps running on what it loaded.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page and its files come from the cache: instant start, also offline. A new version is fetched in the
// background (the browser checks sw.js on each visit) and opens next time, so it never cuts into a session.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // the lab pages (lab/), the terms of use (terms/) and the privacy policy (privacy/) are not part of the offline app:
  // they come from the network
  if (/\/(lab|terms|privacy)\//.test(new URL(req.url).pathname)) return;
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./', { cacheName: CACHE }).then((hit) => hit || fetch(req)));
    return;
  }
  // Note samples, the nature's recordings and the sampler's loops are not part of the version: each is fetched the first
  // time it is needed and kept in the lasting cache (file names carry their content's hash, so a changed sound is a new file).
  if (/\/(notes|nature|loops)\/[^/]+\.mp3$/.test(new URL(req.url).pathname)) {
    event.respondWith(caches.open(KEEP[0]).then((cache) => cache.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    }))));
    return;
  }
  event.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});

// Reminders (Web Push, bot/src/push.ts): the bot's server sends {title, body, url}, encrypted for this browser; each one
// is shown (a push the person does not see is not allowed). A tap opens the app, or brings its window forward.
self.addEventListener('push', (event) => {
  let m = {};
  try { m = event.data ? event.data.json() : {}; } catch (e) { m = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(m.title || 'Handpan Sphere', {
    body: m.body || '',
    icon: 'icons/icon-192.png',
    data: { url: m.url || './' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    // the app already open: forward, at the asked page when it is the app's own
    const open = list.find((c) => c.url.startsWith(self.registration.scope));
    if (open && url.startsWith(self.registration.scope)) return open.focus().then((c) => (c && url !== c.url && c.navigate ? c.navigate(url) : c));
    return self.clients.openWindow(url);
  }));
});
