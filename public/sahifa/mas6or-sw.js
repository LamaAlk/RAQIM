/* «مسطور» — load once, then it opens from the device.
 * Everything the page needs (the page, its scripts, its data, three.js, the path tracer) is kept in this cache the
 * first time; after that the page opens from the cache, also with no network, and quietly refreshes what changed
 * for the next visit. The admin's published look (Supabase) always comes from the network. */
const CACHE = 'mas6or-v1';
const CDN = 'https://cdn.jsdelivr.net/';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const mine = url.origin === self.location.origin && url.pathname.startsWith(new URL('./', self.registration.scope).pathname);
  if (!mine && !req.url.startsWith(CDN)) return;   // Supabase and anything else: straight to the network
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(req, { ignoreSearch: mine && url.pathname.endsWith('.html') });
    const fresh = fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(fresh); return hit; }   // from the device now; the newer copy waits for the next visit
    return (await fresh) || new Response('', { status: 504 });
  })());
});
