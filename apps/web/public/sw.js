// KOLO CRM : service worker de l'application installable.
// - Fichiers versionnés (_next/static, icônes, polices) : servis depuis le cache, téléchargés une seule fois.
// - Pages : toujours demandées au réseau ; hors connexion, la dernière version vue est affichée.
// - API et autres domaines : jamais interceptés ni mis en cache (données toujours fraîches, rien de sensible stocké).
const CACHE = 'kolo-crm-v1';
const SCOPE = new URL(self.registration.scope).pathname;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(SCOPE)) return;
  const statique = url.pathname.startsWith(SCOPE + '_next/static/') || url.pathname.startsWith(SCOPE + 'icons/');
  if (statique) {
    e.respondWith(caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
      return res;
    }).catch(async () => (await caches.match(req)) || (await caches.match(SCOPE)) || Response.error()));
  }
});
