// Service worker de MELEE: la web funciona sin conexión.
// Estrategia: se sirve lo guardado al instante y se actualiza en segundo plano
// (la versión nueva aparece la siguiente vez que abres la web con internet).
// Solo toca sus propios archivos y su propia caché («melee-…»): no interfiere con otras webs del mismo dominio (como SKATE).
const CACHE = 'melee-v1';
const SCOPE = new URL(self.registration.scope).pathname;

self.addEventListener('install', e=>{
  // guarda la página nada más instalarse, para que funcione sin internet desde ya
  e.waitUntil(caches.open(CACHE).then(c=> c.add(new Request(SCOPE, { cache: 'reload' })).catch(()=>{})).then(()=> self.skipWaiting()));
});
self.addEventListener('activate', e=>{
  e.waitUntil(caches.keys()
    .then(ks=> Promise.all(ks.filter(k=> k.startsWith('melee-') && k !== CACHE).map(k=> caches.delete(k))))
    .then(()=> self.clients.claim()));
});
self.addEventListener('fetch', e=>{
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  // solo archivos de la propia web (la sincronización con GitHub va directa a internet)
  if(url.origin !== location.origin || !url.pathname.startsWith(SCOPE)) return;
  e.respondWith((async()=>{
    const cache = await caches.open(CACHE);
    // «/melee/» y «/melee/index.html» son la misma página
    const path = url.pathname.replace(/index\.html$/i, '');
    const key = req.mode === 'navigate' ? url.origin + path : req;
    const cached = await cache.match(key, { ignoreSearch: true });
    const net = fetch(req).then(res=>{
      if(res && res.ok && res.type === 'basic') cache.put(key, res.clone());
      return res;
    }).catch(()=> null);
    if(cached){ e.waitUntil(net); return cached; }
    const res = await net;
    if(res) return res;
    // sin conexión y sin copia exacta: devolver la página guardada
    if(req.mode === 'navigate'){
      const page = await cache.match(location.origin + SCOPE);
      if(page) return page;
    }
    return new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});
