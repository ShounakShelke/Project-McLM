const CACHE_NAME = 'project-mclm-v3-1-1';

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

const APP_SHELL_FILES = [
  'manifest.webmanifest',
  'favicon.svg',
  'favicon-32x32.png',
  'apple-touch-icon.png',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_FILES.map((file) => cache.add(scopeUrl(file)))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept cross-origin requests (Supabase, Google Fonts, etc.)
  if (url.origin !== self.location.origin) return;

  // Never intercept requests outside this app's scope
  if (!request.url.startsWith(self.registration.scope)) return;

  // Navigation, HTML, JS, MJS, and CSS: ALWAYS network-first so stale hashed chunks
  // never cause "Importing a module script failed." after a GitHub Pages deploy.
  const isCodeOrNav =
    request.mode === 'navigate' ||
    /\.(html|js|mjs|css)(\?.*)?$/i.test(url.pathname);

  if (isCodeOrNav) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => {
            if (cached) return cached;
            if (request.mode === 'navigate') {
              return caches.match(scopeUrl('index.html'));
            }
            return Response.error();
          })
        )
    );
    return;
  }

  // Static icons/images: cache-first with background refresh
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
