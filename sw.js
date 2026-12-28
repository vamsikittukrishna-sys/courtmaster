const CACHE_NAME = 'courtmaster-pro-v146';
const CORE_ASSETS = ['./', './index.html', './manifest.json', './icon-192.png'];
const OPTIONAL_ASSETS = ['./viewer.html', './manifest-viewer.json', './icon-512.png'];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await cache.addAll(CORE_ASSETS);
      // Best-effort cache for viewer & 512px icon so install never breaks if uploaded separately
      await Promise.allSettled(OPTIONAL_ASSETS.map(url => cache.add(url)));
    })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(cacheNames => Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) return caches.delete(cacheName);
        })
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isHtml = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  const isJson = url.pathname.endsWith('.json');

  if (isHtml || isJson) {
    // Network-first for HTML & JSON so updates and live standings appear immediately when online
    const cacheKey = isJson ? url.pathname : req;
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(cacheKey, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(cacheKey, { ignoreSearch: true })
            .then(cached => cached || (isHtml ? caches.match('./viewer.html') : null))
            .then(cached => cached || (isHtml ? caches.match('./index.html') : new Response('', { status: 503 })))
        )
    );
    return;
  }

  // Cache-first for static assets (icons, etc.)
  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req))
  );
});
