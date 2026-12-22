// MY-TAG: giúp mở app khi mất mạng và hiện thông báo trên Android.
const CACHE = 'mytag-v3.3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('mytag-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

// Lần mở đầu tiên trang chưa đi qua service worker nên app nhờ lưu giúp
self.addEventListener('message', e => {
  const urls = (e.data && e.data.cache) || [];
  e.waitUntil(caches.open(CACHE).then(async c => {
    for (const u of urls) if (!(await c.match(u))) await c.add(u).catch(() => {});
  }));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && url.origin === location.origin) {
    // Trang app: ưu tiên bản mới trên mạng, mất mạng thì dùng bản đã lưu
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res.ok) await cache.put(url.origin + url.pathname, res.clone());
        return res;
      } catch (err) {
        return (await cache.match(url.origin + url.pathname)) || Response.error();
      }
    })());
  } else if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    // Thư viện Firebase có số phiên bản cố định nên lưu lại dùng mãi
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) await cache.put(req.url, res.clone());
      return res;
    })());
  }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    return wins.length ? wins[0].focus() : self.clients.openWindow(self.registration.scope);
  })());
});
