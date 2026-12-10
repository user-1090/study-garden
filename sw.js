const cacheName =
  'study-garden-' + new URL(self.registration.scope).pathname + '-v1';
const files = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './views.js',
  './store.js',
  './core.js',
  './config.js',
  './manifest.webmanifest',
  './assets/garden.png',
  './assets/specimens.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
];
const urls = new Set(
  files.map((p) => new URL(p, self.registration.scope).href),
);
self.oninstall = (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(files)));
self.onmessage = (e) => {
  if (e.data === 'activate') self.skipWaiting();
};
self.onactivate = (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(cacheName.slice(0, -2)) && k !== cacheName)
          await caches.delete(k);
      await self.clients.claim();
    })(),
  );
self.onfetch = (e) => {
  if (e.request.method === 'GET' && urls.has(e.request.url.split('#')[0]))
    e.respondWith(
      caches
        .open(cacheName)
        .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
    );
};
