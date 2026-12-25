// Arhaval Dashboard — Service Worker v7
// v7: üst güvenli alan ve klavye düzeltmesi (2026-12-25)
// v5: ana sayfa kurulumda saklanmaz (o kopya hep yenisinin önüne geçiyordu)
// v4: yeni tasarım (2026-12-17) — eski çevrimdışı ekran ve açılış görselleri silinsin.
// Görünüm değişen her yayında bu sürüm artırılır.
// v3: sürüm artışı eski önbellekleri siler (dev'de takılı kalan eski CSS dahil);
// localhost istekleri hiç yakalanmaz — dev'de dosya adları sabit, cache-first
// eski stili vermeye devam ediyordu.
// v6: bildirime basınca açılmıyordu (iOS'ta navigate() hata fırlatıyor).
const CACHE_VERSION = 'arhaval-v7';
const STATIC_CACHE  = `${CACHE_VERSION}-static`;
const DYNAMIC_CACHE = `${CACHE_VERSION}-dynamic`;

// Shell assets to pre-cache on install
const PRECACHE_ASSETS = [
  '/offline',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// ── Install: pre-cache shell ──────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      cache.addAll(PRECACHE_ASSETS)
    )
  );
  self.skipWaiting();
});

// ── Activate: remove old caches ───────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== DYNAMIC_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch ─────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Dev (localhost): hiçbir şeyi önbellekten verme — her şey ağdan.
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return;

  // Skip: API routes, Supabase, hot-reload, extension traffic
  if (
    url.pathname.startsWith('/api/') ||
    url.hostname.includes('supabase') ||
    url.pathname.startsWith('/_next/webpack-hmr') ||
    url.protocol === 'chrome-extension:'
  ) return;

  // Static assets (_next/static): cache-first
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(event.request, STATIC_CACHE));
    return;
  }

  // Images & icons: cache-first with dynamic cache
  if (
    url.pathname.startsWith('/icons/') ||
    url.pathname.match(/\.(png|jpg|jpeg|svg|webp|ico)$/)
  ) {
    event.respondWith(cacheFirst(event.request, DYNAMIC_CACHE));
    return;
  }

  // Navigation requests: network-first, fallback to /offline
  if (event.request.mode === 'navigate') {
    event.respondWith(navigationHandler(event.request));
    return;
  }

  // Everything else: network-first, fallback to cache
  event.respondWith(networkFirst(event.request, DYNAMIC_CACHE));
});

// ── Strategies ────────────────────────────────────────────────────────────────

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    return cached ?? new Response('', { status: 503 });
  }
}

async function navigationHandler(request) {
  try {
    const response = await fetch(request);
    // Cache successful navigations for offline use
    if (response.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    // Try exact match first, then the offline page
    const cached = await caches.match(request);
    if (cached) return cached;
    const offline = await caches.match('/offline');
    return offline ?? new Response('Çevrimdışısın', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

// ── Push Notifications ────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon || '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'arhaval',
      data: { url: data.url || '/' },
      requireInteraction: false,
    })
  );
});

// Bildirime basınca uygulamayı aç ve ilgili sayfaya git.
//
// iOS tuzağı: WindowClient.navigate() WebKit'te desteklenmiyor ve ÇAĞRILDIĞINDA
// HATA FIRLATIYOR. Eski sürümde bu hata bütün işleyiciyi düşürüyordu — ne
// odaklanma, ne openWindow; bildirime basınca hiçbir şey olmuyordu (iPhone'da
// doğrulandı, 2026-12-20).
//
// Yeni akış: önce pencereye odaklan (her yerde çalışır), sonra yönlendirmeyi
// DENE; olmazsa sayfaya mesaj gönder, yönlendirmeyi uygulama kendi yapsın.
// Açık pencere yoksa yenisini aç.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  const target = new URL(url, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });

      for (const client of windows) {
        if (!client.url.startsWith(self.location.origin)) continue;
        try {
          await client.focus();
        } catch {
          continue; // bu pencereye odaklanılamadı, sıradakine bak
        }
        // Uygulama açıksa yönlendirmeyi kendisi yapsın: iOS'ta navigate yok.
        try {
          client.postMessage({ type: 'bildirim-tikla', url });
        } catch {
          /* mesaj gitmezse aşağıdaki navigate denemesi kalıyor */
        }
        if (typeof client.navigate === 'function') {
          try {
            await client.navigate(target);
          } catch {
            /* iOS: desteklenmiyor — postMessage yolu devrede */
          }
        }
        return;
      }

      await self.clients.openWindow(target);
    })()
  );
});
