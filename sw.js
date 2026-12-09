const CACHE_NAME = 'cap-tranlam-v1-0-1';
const PRECACHE_FILES = [
  './index.html',
  './assets/audio/music/flowerbed_fields.ogg',
  './assets/audio/sfx/answer_correct.ogg',
  './assets/audio/sfx/answer_wrong.ogg',
  './assets/audio/sfx/collision.ogg',
  './assets/audio/sfx/npc_collision.ogg',
  './assets/audio/sfx/player_squash.ogg',
  './assets/audio/sfx/ui_click.ogg',
  './assets/audio/voice/voice_lv1_correct.ogg',
  './assets/audio/voice/voice_lv1_wrong.ogg',
  './assets/audio/voice/voice_lv2_correct.ogg',
  './assets/audio/voice/voice_lv2_wrong.ogg',
  './assets/audio/voice/voice_lv3_correct.ogg',
  './assets/audio/voice/voice_lv3_wrong.ogg',
  './assets/audio/voice/voice_lv4_correct.ogg',
  './assets/audio/voice/voice_lv4_wrong.ogg',
  './assets/audio/voice/voice_lv5_correct.ogg',
  './assets/audio/voice/voice_lv5_wrong.ogg'
];
const APP_URL = new URL('./index.html', self.registration.scope).toString();
const ASSET_PREFIX = new URL('./assets/audio/', self.registration.scope).pathname;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const requests = PRECACHE_FILES.map(file => new Request(new URL(file, self.registration.scope).toString(), { cache: 'reload' }));
    await cache.addAll(requests);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith('kmm-shell-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function serveRangeRequest(request, response) {
  const range = request.headers.get('range');
  if (!range) return response;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match) return new Response(null, { status: 416 });
  const data = await response.arrayBuffer();
  const size = data.byteLength;
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= size || end < start) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  const part = data.slice(start, end + 1);
  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(part.byteLength));
  return new Response(part, { status: 206, statusText: 'Partial Content', headers });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith(ASSET_PREFIX)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request.url);
      if (cached) return serveRangeRequest(request, cached);
      try {
        const response = await fetch(request);
        if (response && response.ok && response.status === 200) await cache.put(request.url, response.clone());
        return response;
      } catch (error) {
        return new Response('', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  if (request.mode !== 'navigate') return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(APP_URL, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await caches.match(APP_URL);
      return cached || new Response('Không thể mở game khi offline vì thiết bị chưa lưu bản game. Hãy kết nối Internet và mở lại đường dẫn.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
