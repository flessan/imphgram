// ============================================
// Anonimbuz Service Worker v2.0
// Material Design 3 PWA - Offline Support
// ============================================

const CACHE_NAME = 'anonimbuz-v2';
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
];

// ── Install ──────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).catch((err) => {
      console.warn('[SW] Install cache failed (non-fatal):', err);
    })
  );
  self.skipWaiting();
});

// ── Activate ─────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// ── Fetch ────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip API and non-GET
  if (
    event.request.method !== 'GET' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/functions/')
  ) {
    return;
  }

  // Navigation: network-first
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return res;
        })
        .catch(() => {
          return caches.match('/') || new Response(
            `<!DOCTYPE html>
            <html lang="id">
            <head>
              <meta charset="UTF-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <meta name="theme-color" content="#141218">
              <title>Anonimbuz - Offline</title>
              <style>
                * { box-sizing: border-box; margin: 0; padding: 0; }
                body {
                  font-family: 'Inter', system-ui, sans-serif;
                  background: #141218;
                  color: #E6E0E9;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  min-height: 100vh;
                  text-align: center;
                  flex-direction: column;
                  gap: 16px;
                  padding: 24px;
                }
                .icon {
                  width: 64px;
                  height: 64px;
                  border-radius: 16px;
                  background: #4F378B;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  font-size: 32px;
                }
                h1 { font-size: 1.5rem; font-weight: 600; }
                p { color: #CAC4D0; font-size: 14px; line-height: 1.5; }
                button {
                  padding: 12px 24px;
                  background: #D0BCFF;
                  color: #381E72;
                  border: none;
                  border-radius: 20px;
                  font-size: 14px;
                  font-weight: 500;
                  cursor: pointer;
                  margin-top: 8px;
                }
              </style>
            </head>
            <body>
              <div class="icon">📡</div>
              <h1>Kamu Sedang Offline</h1>
              <p>Periksa koneksi internetmu dan coba lagi.</p>
              <button onclick="location.reload()">Coba Lagi</button>
            </body>
            </html>`,
            { headers: { 'Content-Type': 'text/html' } }
          );
        })
    );
    return;
  }

  // Static assets: cache-first
  if (url.pathname.match(/\.(js|css|woff2?|ttf|svg|png|ico|jpg|jpeg|webp|gif)$/)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return res;
        });
      })
    );
  }
});

// ── Push Notifications ───────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification(data.title || 'Anonimbuz', {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: data.url ? { url: data.url } : {},
      vibrate: [100, 50, 100],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.notification.data?.url) {
    event.waitUntil(clients.openWindow(event.notification.data.url));
  }
});
