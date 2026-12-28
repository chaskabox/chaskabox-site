/* Only a static offline explanation is cached. All catalogue, auth, and orders stay live. */
const CACHE = 'chaskabox-offline-v1';
const OFFLINE = '/app-offline.html';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(new Request(OFFLINE,{cache:'reload'}))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('chaskabox-offline-') && k !== CACHE).map(k => caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || req.mode !== 'navigate' || url.origin !== self.location.origin) return;
  // Never intercept account, admin, checkout, payments, or API routes.
  if (url.pathname !== '/' && !/^\/(?:shop|products?|category|categories|brands?|bundles|snack-boxes)(?:\/|$)/.test(url.pathname)) return;
  event.respondWith(fetch(req).catch(async () => (await caches.match(OFFLINE)) || new Response('You are offline. Connect to the internet and try again.',{status:503,headers:{'Content-Type':'text/plain'}})));
});
