const CACHE_NAME = 'fourcut-v10';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('fourcut-')).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Safe pass-through: never break iOS Safari navigation or cross-origin font requests
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') return;
});
