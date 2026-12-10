const CACHE_NAME = 'cruscotto-b-uscite-v1-20261210';
const ASSETS = ['./index.html', './avvio.js?v=locale-2', './style.css?v=uscite-v1-20261210', './app.js?v=uscite-v1-20261210', './firebase-client.js?v=uscite-v1-20261210',
    './firebase-config.js?v=sicurezza-1', './dati.js?v=dettaglio-vendite-v1-20261209', './manifest.json', './icone/dashboard192.png?v=teal-20261209', './icone/dashboard512.png?v=teal-20261209'];
const urls = new Set(ASSETS.map(path => new URL(path, self.location.href).href));
self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS.map(path => new Request(path, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('cruscotto-b-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    // Firebase e autenticazione non vengono mai intercettati o salvati.
    if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
    const root = new URL('./', self.location.href).href;
    const key = url.href === root ? new URL('./index.html', self.location.href).href : url.href;
    if (!urls.has(key)) return;
    event.respondWith(caches.open(CACHE_NAME).then(async cache => (await cache.match(key)) || fetch(event.request)));
});
