/**
 * [ FIRST MODEL HUB - SERVICE WORKER ENGINE ]
 * High-Performance Cache-First (Versioned) & Network-First (HTML)
 * + Ultra-Bandwidth Saver: Cloudinary Profile Images Caching
 */

const swUrl = new URL(self.location);
const CURRENT_SW_VER = swUrl.searchParams.get('v') || 'v_luxe_2027_pro10';
const CACHE_NAME = `firstmodelhub-cache-${CURRENT_SW_VER}`;

const STATIC_ASSETS = [
  '/manifest.webmanifest',
  '/images/favicon.ico',
  '/images/apple-touch-icon.png',
  '/offline.html',
  '/fonts/prompt-v11-latin_thai-regular.woff2',
  '/fonts/prompt-v11-latin_thai-700.woff2'
];

// ติดตั้ง Service Worker และดึงไฟล์พื้นฐานมาเก็บในแคช
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return Promise.allSettled(
        STATIC_ASSETS.map(url =>
          cache.add(url).catch(err => console.warn(`[SW] Precache skipped: ${url}`, err))
        )
      );
    })
  );
});

// อัปเดตเวอร์ชันใหม่: ล้างแคชเวอร์ชันเก่าทิ้งทั้งหมดทันที
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// ดักจับคำสั่งล้างแคชจากหน้าบ้าน (ถ้ามีส่ง event มา)
self.addEventListener('message', event => {
  if (event.data && (event.data === 'clear-cache' || event.data.action === 'clear-cache')) {
    caches.delete(CACHE_NAME).then(() => {
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage({ status: 'success' });
      }
    });
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.headers.has('range')) return;

  const url = new URL(event.request.url);
  if (!url.protocol.startsWith('http')) return;

  // 1. แคชรูปภาพ Cloudinary (Cache-First) ประหยัด Bandwidth สูงสุด
  if (url.origin.includes('res.cloudinary.com')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        const cached = await cache.match(event.request);
        if (cached) return cached; // ถ้ามีในเครื่องแล้ว ใช้จากเครื่องทันที (0 Network / 0 Bandwidth)

        try {
          const networkResponse = await fetch(event.request);
          // แคชทั้งแบบ CORS (200) และ Opaque CDN (0)
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        } catch (_) {
          return cached || new Response('', { status: 503, statusText: 'Offline' });
        }
      })
    );
    return;
  }

  // ยกเว้นพวก API, ระบบสถิติ และไฟล์ระบบ ไม่ต้องแคช
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.endsWith('.xml') ||
    url.pathname === '/robots.txt' ||
    url.pathname === '/ads.txt' ||
    url.origin.includes('supabase.co') ||
    url.origin.includes('googletagmanager.com') ||
    url.origin.includes('google-analytics.com') ||
    url.origin.includes('clarity.ms') ||
    url.origin.includes('maps.google.com')
  ) {
    return;
  }

  // 2. HTML ใช้ Network-First เพื่อรับอัปเดตโปรไฟล์และ SEO สดใหม่
  if (event.request.mode === 'navigate' || event.request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cachedOffline = await caches.match('/offline.html');
        if (cachedOffline) return cachedOffline;

        return new Response(
          '<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ออฟไลน์ - FirstModelHub</title></head><body style="text-align:center;padding:50px;font-family:Prompt,sans-serif;background:#F8F6FC;color:#140F22;"><h2>🔌 ไม่มีการเชื่อมต่ออินเทอร์เน็ต</h2><p>กรุณาตรวจสอบสัญญาณอินเทอร์เน็ตของคุณ แล้วลองใหม่อีกครั้ง</p></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      })
    );
    return;
  }

  // 3. Local Assets (JS/CSS ที่ติด ?v=... และ Fonts) ใช้ Cache-First
  if (url.origin === self.location.origin) {
    const isImmutable = url.searchParams.has('v') || url.pathname.startsWith('/fonts/');

    if (isImmutable) {
      event.respondWith(
        caches.open(CACHE_NAME).then(cache => {
          return cache.match(event.request).then(cached => {
            if (cached) return cached;
            return fetch(event.request).then(res => {
              if (res && res.status === 200 && res.type === 'basic') {
                cache.put(event.request, res.clone());
              }
              return res;
            }).catch(() => new Response('', { status: 503, statusText: 'Offline' }));
          });
        })
      );
      return;
    }

    // 4. Local Assets อื่นๆ (ไอคอน, manifest) ใช้ Stale-While-Revalidate
    let resolveBgSync;
    const bgSyncDone = new Promise(resolve => { resolveBgSync = resolve; });
    event.waitUntil(bgSyncDone);

    event.respondWith(
      caches.open(CACHE_NAME).then(cache => {
        return cache.match(event.request).then(cachedResponse => {
          const networkFetch = fetch(event.request).then(networkResponse => {
            if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
              return cache.put(event.request, networkResponse.clone()).then(() => networkResponse);
            }
            return networkResponse;
          }).catch(() => cachedResponse || new Response('', { status: 503, statusText: 'Offline' }))
            .finally(() => resolveBgSync());

          return cachedResponse || networkFetch;
        });
      }).catch(() => {
        resolveBgSync();
        return fetch(event.request).catch(() => new Response('', { status: 503, statusText: 'Offline' }));
      })
    );
  }
});
