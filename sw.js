const CACHE = 'gestit-v1';
const APP_SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/css/styles.css',
  'assets/icons/icon-180.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/favicon-32.png',
  'src/js/app.js',
  'src/js/money.js',
  'src/js/calc.js',
  'src/js/store.js',
  'src/js/quotes.js',
  'src/js/charts.js',
  'data/cours.json',
];

self.addEventListener('install', (evenement) => {
  evenement.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evenement) => {
  evenement.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((cle) => cle !== CACHE).map((cle) => caches.delete(cle))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evenement) => {
  const url = new URL(evenement.request.url);
  if (evenement.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const estDonnee = url.pathname.endsWith('/data/cours.json');
  if (evenement.request.mode === 'navigate' || estDonnee) {
    evenement.respondWith(
      fetch(evenement.request)
        .then((reponse) => {
          const copie = reponse.clone();
          caches.open(CACHE).then((cache) => cache.put(evenement.request, copie));
          return reponse;
        })
        .catch(() => caches.match(evenement.request).then((misEnCache) => misEnCache || caches.match('index.html'))),
    );
    return;
  }
  evenement.respondWith(
    caches.match(evenement.request).then((misEnCache) => misEnCache || fetch(evenement.request).then((reponse) => {
      const copie = reponse.clone();
      caches.open(CACHE).then((cache) => cache.put(evenement.request, copie));
      return reponse;
    })),
  );
});
