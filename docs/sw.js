// Офлайн-режим: сначала отдаём из кэша, в фоне обновляем.
const CACHE = 'sudoku-v20261221144918';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'menu-bg.webp', 'title.png', 'pearl.svg', 'heart.webp', 'heart-lost.webp', 'koi-gold.webp', 'koi-dark.webp', 'food-0.webp', 'food-1.webp', 'food-2.webp', 'food-3.webp', 'food-4.webp', 'food-5.webp', 'food-6.webp', 'food-7.webp', 'star-0.webp', 'star-1.webp', 'star-2.webp', 'star-3.webp', 'star-4.webp', 'bg-medium.webp', 'bg-hard.webp', 'bg-master.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
