// sw.js
const CACHE_NAME = 'jordan-radios-complete-v30';

const APP_SHELL_URLS = [
  './',
  'manifest.json',
  'icon-1024.png',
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
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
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

self.addEventListener('fetch', (event) => {
  const { request } = event;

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
