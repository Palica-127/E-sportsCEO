// Rede primeiro (sempre pega a versão nova); o cache é só a reserva para jogar sem internet.
// O final do nome abaixo é trocado a cada build (vite.config.ts): versão nova instalada, cache da antiga apagado.
const V = 'esports-ceo-__BUILD__';
self.addEventListener('install', e => {
  self.skipWaiting();
  // já guarda a página e os arquivos dela, para a versão nova abrir sem internet
  e.waitUntil(caches.open(V).then(async c => {
    const r = await fetch('/', { cache: 'no-store' }); const html = await r.clone().text();
    await c.put('/', r);
    await c.addAll([...new Set(html.match(/\/assets\/[^"']+\.(?:js|css)/g) ?? [])]);
  }).catch(() => {}));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('esports-ceo-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && r.status === 200) { const c = r.clone(); e.waitUntil(caches.open(V).then(k => k.put(e.request, c)).catch(() => {})); } return r; }).catch(() => caches.match(e.request)));
});
