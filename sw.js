const CACHE_NAME = 'photo-editor-v9';
const ASSETS = ['./', './index.html', './manifest.json', './icon-180.png', './icon-512.png'];

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(request).then(
      (res) => { clearTimeout(timer); resolve(res); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        ASSETS.map((asset) =>
          fetch(asset).then((res) => {
            if (res && res.status === 200) return cache.put(asset, res);
          }).catch(() => {})
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('photo-editor-') && k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  let url;
  try { url = new URL(e.request.url); } catch (_) { return; }
  // Never intercept cross-origin requests or child PWA apps
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/fourcut/') || url.pathname.includes('/postcard/')) return;

  // Serve cached shell immediately when offline; otherwise network-first with 2.5s timeout
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const isNavigate = e.request.mode === 'navigate';

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const hit = await cache.match(e.request, { ignoreSearch: true }) || (isNavigate ? await cache.match('./index.html', { ignoreSearch: true }) : null);
        if (hit) return hit;
      }

      try {
        const res = await fetchWithTimeout(e.request, 2500);
        if (res && res.status === 200) {
          cache.put(e.request, res.clone()).catch(() => {});
        }
        return res;
      } catch (_) {
        const hit = await cache.match(e.request, { ignoreSearch: true });
        if (hit) return hit;
        if (isNavigate) {
          const fallback = await cache.match('./index.html', { ignoreSearch: true });
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })()
  );
});
