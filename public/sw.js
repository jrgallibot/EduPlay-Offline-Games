/* eslint-disable no-restricted-globals */
/**
 * EduPlay Offline — Offline-First Progressive Web App Service Worker
 * Precaches the app shell, JS bundles, icons, and animal audio so all 18 games
 * work completely offline on mobile and desktop (even in Airplane Mode).
 */
const CACHE_NAME = 'eduplay-offline-v1.1.0-dev';

// Auto-populated with all built JS bundles & audio assets during `npm run build:web`
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  '/favicon.png',
  '/apple-touch-icon.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          try {
            const req = new Request(url, { cache: 'reload' });
            const res = await fetch(req);
            if (res && res.ok) {
              await cache.put(url, res);
            }
          } catch (_) {
            // Skip unavailable dev URLs gracefully
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('eduplay-offline-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache large .apk binaries or live Metro HMR sockets in SW cache
  if (
    url.pathname.endsWith('.apk') ||
    url.pathname.startsWith('/downloads/') ||
    url.pathname.includes('hot-update') ||
    url.pathname.includes('__webpack') ||
    url.pathname.includes('symbolicate')
  ) {
    return;
  }

  // SPA Navigation requests: network-first with instant cached app-shell fallback offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put('/', copy).catch(() => {});
            });
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match('/')) ||
            (await cache.match('/index.html')) ||
            new Response('Offline — please reopen EduPlay Offline once connected.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Static & runtime assets (JS bundles, PNG icons, MP3 animal sounds, fonts, CSS):
  // Cache-first for instant offline playback, caching on first visit if missing.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(request)
        .then((response) => {
          if (response && response.ok && (response.type === 'basic' || response.type === 'cors')) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, copy).catch(() => {});
            });
          }
          return response;
        })
        .catch(() => caches.match('/'));
    })
  );
});
