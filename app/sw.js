// Erst Netz, dann Speicher: Änderungen am Fahrplan kommen sofort an, und ohne Internet läuft die App trotzdem.
const CACHE = 'aidastella-1';
const DATEIEN = [
  './', 'style.css', 'app.js', 'logik.js', 'fahrplan.js', 'routen.js', 'land.json', 'grenzen.json', 'manifest.webmanifest',
  'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/overpass.woff2', 'vendor/overpass-kursiv.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
const SELTEN = /\/(vendor|icons)\/|\/(land|grenzen)\.json$/; // ändert sich praktisch nie, spart Datenvolumen

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((alle) => Promise.all(alle.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Schiffspositionen nie zwischenspeichern
  e.respondWith(antwort(e.request, url));
});

async function antwort(anfrage, url) {
  const cache = await caches.open(CACHE);
  const alt = await cache.match(anfrage, { ignoreSearch: true });
  if (alt && SELTEN.test(url.pathname)) return alt;

  const netz = fetch(anfrage).then((neu) => {
    if (neu.ok && !url.search) cache.put(anfrage, neu.clone());
    return neu;
  });
  if (!alt) return netz;
  const zuLangsam = new Promise((fertig) => setTimeout(fertig, 4000, alt));
  return Promise.race([netz.catch(() => alt), zuLangsam]);
}
