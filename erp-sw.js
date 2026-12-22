const CACHE_NAME = 'sketch-erp-v10';
const APP_SHELL = [
  '/erp.html',
  '/erp-manifest.json',
  '/supabase-config.js',
  '/assets/favicon-32.png',
  '/assets/favicon-192.png',
  '/assets/erp-apple-touch-icon.png',
  '/assets/erp-icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('sketch-erp-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never cache Supabase API / auth calls
  if (url.hostname.includes('supabase.co')) return;

  // Network-first for HTML pages and Supabase config so updates show up immediately when online
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/supabase-config.js')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/erp.html')))
    );
    return;
  }

  // Cache-first with network fallback for icons/scripts/assets
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
