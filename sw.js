/* service worker: التطبيق يشتغل أوفلاين ويتثبّت على لابتوب الفرع */
const CACHE = 'khatib-v15';
const ASSETS = [
  './', './index.html', './styles.css', './fonts.css', './manifest.webmanifest',
  './core.js', './barcode.js', './product-images.js', './photos.js', './scan-image.js',
  './pos.js', './views.js', './coding.js', './oldcode.js', './returns.js', './transfers.js',
  './suppliers.js', './customers.js', './accounts.js', './staff.js', './main.js',
  './gate-default.jpg', './brand-logo.png', './decode128.js', './icon-192.png', './icon-512.png', './apple-touch-icon.png'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (u.pathname.indexOf('/api/') === 0) return;
  /* شبكة الأول (عشان التحديثات توصل)، والكاش وقت ما النت يقطع */
  e.respondWith(fetch(r).then((res) => {
    if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true })));
});
