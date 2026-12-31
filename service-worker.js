// Service worker do Ritmixel (raiz do site, para controlar todas as páginas).
// Escopo propositalmente mínimo: apenas a página offline como fallback de
// navegação. Nenhuma resposta de API (Firebase, YouTube ou qualquer outra
// origem) é cacheada, e requisições que não são navegação passam direto
// para a rede, sem interceptação.
const OFFLINE_CACHE = 'ritmixel-offline-fallback-v2';
const OFFLINE_URL = new URL('./offline.html', self.location.href).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(OFFLINE_CACHE);
      await cache.add(OFFLINE_URL);
    } catch {
      // Sem a página offline em cache o site continua funcionando online;
      // o fallback de navegação apenas responde 503 (ver fetch abaixo).
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith('ritmixel-offline-fallback-') && key !== OFFLINE_CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  // Só navegações GET da própria origem são interceptadas. Todo o resto
  // (assets, Firebase/Firestore/Auth, YouTube, fontes etc.) segue para a
  // rede normalmente, sem passar por cache.
  if (request.method !== 'GET' || request.mode !== 'navigate') return;

  const requestedUrl = new URL(request.url);
  if (requestedUrl.origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      // Rede primeiro: páginas sempre frescas quando há conexão.
      return await fetch(request);
    } catch {
      const cachedOfflinePage = await caches.match(OFFLINE_URL);
      return cachedOfflinePage || new Response('Ritmixel está sem conexão.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  })());
});
