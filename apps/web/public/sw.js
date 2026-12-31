// Punjab Ayurved College's Pharmacy — Static-shell Service Worker.
// SAFETY RULE: Never cache authenticated APIs, prescriptions, medical records,
// live medicine stock, or payment responses.

const CACHE_NAME = 'pamch-shell-v1';
const STATIC_ASSETS = ['/pamch-logo.png', '/icon.png', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/')) return;
  if (
    url.pathname.startsWith('/portal') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/pharmacist') ||
    url.pathname.startsWith('/chairman') ||
    url.pathname.startsWith('/free-consultation') ||
    url.pathname.startsWith('/prescriptions')
  ) {
    return;
  }
  if (STATIC_ASSETS.some((asset) => url.pathname === asset)) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request)),
    );
  }
});
