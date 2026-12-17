const CACHE_NAME = 'fullstack-lab-runtime-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isImmutableRuntime =
    url.origin === 'https://cdn.jsdelivr.net' && url.pathname.startsWith('/pyodide/');
  const isLocalWasm = url.origin === self.location.origin && url.pathname.endsWith('.wasm');

  if (!isImmutableRuntime && !isLocalWasm) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') {
        void cache.put(req, res.clone());
      }
      return res;
    }),
  );
});
