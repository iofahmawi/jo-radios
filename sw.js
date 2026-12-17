// sw.js
const CACHE_NAME = 'jordan-radios-complete-v10';
// Station logos live in their own cache so they survive app updates (version bumps)
const IMG_CACHE = 'jordan-radios-images-v1';

const APP_SHELL_URLS = [
  './',
  'manifest.json',
  'icon-1600.png',
  'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr.min.css',
  'https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.1',
  'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.2/Sortable.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/plyr/3.7.8/plyr.polyfilled.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(APP_SHELL_URLS.map((url) => cache.add(url).catch(() => {})))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME && n !== IMG_CACHE).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

// Only static files are cached. Streams, playlists and the proxy always go to the network.
const isCacheable = (request) => {
  if (request.method !== 'GET' || request.headers.has('range')) return false;
  const url = new URL(request.url);
  if (url.searchParams.has('url') || /\.(m3u8?|ts|aac|mp3|m4s|mp4)$/i.test(url.pathname)) return false;
  if (['audio', 'video', 'track', ''].includes(request.destination)) return false;
  return true;
};

// Cache-first for external logos. Try a CORS fetch first so the cached copy is a real
// (small) response instead of an opaque one, which browsers count as ~7MB each in quota.
const handleImage = async (event) => {
  const { request } = event;
  const cache = await caches.open(IMG_CACHE);
  const cached = await cache.match(request.url, { ignoreVary: true });
  if (cached) return cached;
  const save = (res) => event.waitUntil(cache.put(request.url, res).catch(() => {}));
  try {
    const res = await fetch(request.url, { mode: 'cors', credentials: 'omit' });
    if (res.ok) save(res.clone());
    return res;
  } catch (e) {
    const res = await fetch(request);
    if (res.ok || res.type === 'opaque') save(res.clone());
    return res;
  }
};

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method === 'GET' && request.destination === 'image' && new URL(request.url).origin !== self.location.origin) {
    event.respondWith(handleImage(event));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (!isCacheable(request)) return;

  event.respondWith(
    caches.match(request).then((cached) =>
      cached ||
      fetch(request).then((response) => {
        if (response.ok || response.type === 'opaque') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
    )
  );
});
