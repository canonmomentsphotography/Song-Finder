// Network-first service worker: always tries the live site/sheet, falls back to cache offline.
const CACHE = 'spotify-vault-v2';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

// Never cache Spotify embeds/API or the allorigins proxy
const SKIP_HOSTS = ['spotify.com', 'scdn.co', 'allorigins.win', 'google.com', 'googleusercontent.com'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (SKIP_HOSTS.some(h => url.hostname === h || url.hostname.endsWith('.' + h))) return;

  // The sheet URL has a cache-busting "&t=" param; store it under one stable key
  const cacheKey = req;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(cacheKey, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(cacheKey).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
      )
  );
});
