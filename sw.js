// Works offline, but always asks the site first, so an update shows on the next visit.
// The saved copy is only used when there's no connection.
const CACHE_NAME = 'cookbook-v4';
const ASSETS = [
  '/',
  '/assets/css/style.css',
  '/assets/js/theme.js',
  '/assets/js/filter.js',
  '/assets/js/cook.js',
  '/assets/js/timers.js',
  '/assets/images/icon-512.svg',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

// Throw away what older versions saved, then take over any open pages.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names
        .filter((name) => name.startsWith('cookbook-') && name !== CACHE_NAME)
        .map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request).then((response) => {
      // Save recipes and their photos as they are visited, and keep the core files fresh.
      if (response.ok && !response.redirected) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
      }
      return response;
    }).catch(() => savedCopy(request))
  );
});

// The site serves /recipes/x.html as /recipes/x, so a link to one finds a copy of the other.
async function savedCopy(request) {
  const url = new URL(request.url);
  const cache = await caches.open(CACHE_NAME);
  const found = await cache.match(request)
    || await cache.match(url.pathname.replace(/(index)?\.html$/, ''))
    || (request.mode === 'navigate' && await cache.match('/'));
  return found || Response.error();
}
