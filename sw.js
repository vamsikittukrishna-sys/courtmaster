const CACHE_NAME = 'courtmaster-pro-v142';
const urlsToCache = ['./', './index.html', './manifest.json', './icon-192.png'];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache))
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

  const isHtmlNav = req.mode === 'navigate' || req.url.endsWith('.html') || req.url.endsWith('/');

  if (isHtmlNav) {
    // Network-first for HTML so GitHub Pages updates appear immediately when online
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          if (res.ok) caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first for static assets (manifest, icons, etc.)
  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req))
  );
});
