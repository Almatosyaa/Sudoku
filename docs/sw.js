// Офлайн-режим: сначала отдаём из кэша, в фоне обновляем.
const CACHE = 'sudoku-v20261221151352';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'menu-bg.webp', 'title.png', 'pearl.svg', 'heart.webp', 'heart-lost.webp', 'koi-gold.webp', 'koi-dark.webp', 'food-0.webp', 'food-1.webp', 'food-2.webp', 'food-3.webp', 'food-4.webp', 'food-5.webp', 'food-6.webp', 'food-7.webp', 'star-0.webp', 'star-1.webp', 'star-2.webp', 'star-3.webp', 'star-4.webp', 'bg-medium.webp', 'bg-hard.webp', 'bg-master.webp', 'snd/harp-click.mp3', 'snd/harp-hint.mp3', 'snd/harp-lose.mp3', 'snd/harp-mistake.mp3', 'snd/harp-note.mp3', 'snd/harp-tap.mp3', 'snd/harp-win.mp3', 'snd/koi-catch0.mp3', 'snd/koi-catch1.mp3', 'snd/koi-catch2.mp3', 'snd/koi-catch3.mp3', 'snd/koi-catch4.mp3', 'snd/koi-dark.mp3', 'snd/koi-lose.mp3', 'snd/koi-win.mp3', 'snd/m3-lose.mp3', 'snd/m3-match1.mp3', 'snd/m3-match2.mp3', 'snd/m3-match3.mp3', 'snd/m3-match4.mp3', 'snd/m3-nope.mp3', 'snd/m3-win.mp3'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const range = e.request.headers.get('range');
  if (range) { e.respondWith(partial(e.request, range)); return; }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});

// Музыка (<audio>) просит куски файла: отдаём их из кэша, сам файл кэшируем целиком
async function partial(req, range) {
  const c = await caches.open(CACHE), url = req.url.split('#')[0];
  let r = await c.match(url, { ignoreSearch: true });
  if (!r) { r = await fetch(url); if (r.ok) await c.put(url, r.clone()); else return r; }
  const buf = await r.arrayBuffer(), m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const size = buf.byteLength, start = m[1] ? +m[1] : m[2] ? size - +m[2] : 0, end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': r.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${size}`,
    'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
