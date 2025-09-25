const CACHE_NAME = 'choiceboard-cache-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-256.png',
  './icons/icon-384.png',
  './icons/icon-512.png',
];

// Imágenes utilizadas por defecto (para cachearlas)
const IMAGE_ASSETS = [
  'https://i.imgur.com/gSim74G.png', // Dinosaurios
  'https://i.imgur.com/zsZp18B.png', // Granja
  'https://i.imgur.com/gvZeRKM.png', // Carritos
  'https://i.imgur.com/Mu5wXhm.png', // Jeep
  'https://i.imgur.com/jcPF3sf.png', // Camión (actualizado)
  'https://i.imgur.com/T9MCw9A.png', // Bloques
  'https://i.imgur.com/jcPF3sf.png', // Escabadora (misma imagen por ahora)
  'https://i.imgur.com/RNNfD4x.png', // Baño
  'https://i.imgur.com/fHOaFto.png', // Descanso
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS);
    // Caché de imágenes: si alguna falla (CORS), se ignora para no romper la instalación
    for (const url of IMAGE_ASSETS) {
      try { await cache.add(url); } catch(e) { /* ignore */ }
    }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    self.clients.claim();
  })());
});

// Estrategia mixta: 
// - HTML/JS/CSS: network-first con fallback a caché
// - Imágenes: cache-first con fallback a red
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.destination === 'image' || IMAGE_ASSETS.includes(req.url)) {
    event.respondWith(cacheFirst(req));
  } else if (req.destination === 'document' || req.destination === 'script' || req.destination === 'style' || url.pathname.endsWith('.webmanifest')) {
    event.respondWith(networkFirst(req));
  }
});

async function cacheFirst(req){
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);
  if (cached) return cached;
  const fresh = await fetch(req);
  if (fresh && fresh.status === 200) cache.put(req, fresh.clone());
  return fresh;
}
async function networkFirst(req){
  const cache = await caches.open(CACHE_NAME);
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.status === 200) cache.put(req, fresh.clone());
    return fresh;
  } catch(e){
    const cached = await cache.match(req);
    if (cached) return cached;
    throw e;
  }
}
