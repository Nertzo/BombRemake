// Service worker do Bomber Idle (1.0.9): deixa o jogo instalável e abrir sem
// internet. Estratégia "rede primeiro": com internet, sempre baixa a versão
// nova (os scripts têm ?v=versão); sem internet, usa a última cópia guardada.
// Não guarda o save: o save fica no IndexedDB (src/ui/boot-loader.js).
const CACHE = 'bomber-idle-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) {
        // Guarda a cópia nova e apaga as versões antigas do mesmo arquivo (?v= diferente).
        const copy = res.clone();
        event.waitUntil((async () => {
          for (const old of await cache.keys()) {
            const o = new URL(old.url);
            if (o.pathname === url.pathname && o.search !== url.search) await cache.delete(old);
          }
          await cache.put(req, copy);
        })());
      }
      return res;
    } catch (err) {
      const hit = await cache.match(req) || (req.mode === 'navigate' ? await cache.match('./') || await cache.match('index.html') : null);
      if (hit) return hit;
      throw err;
    }
  })());
});
