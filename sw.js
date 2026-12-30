// 인터넷이 끊겨도 마지막으로 본 화면을 연다. 연결되어 있으면 언제나 새 파일을 먼저 받는다. 노트와 메모는 여기서 다루지 않는다.
const BOX = 'sb-screen-1', HOME = new URL('./', self.registration.scope).pathname
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('sb-screen-') && k !== BOX) await caches.delete(k); await self.clients.claim() })()))
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(HOME) || u.pathname.endsWith('/version.json')) return
  e.respondWith((async () => {
    const box = await caches.open(BOX), key = u.origin + u.pathname
    try { const r = await fetch(q.mode === 'navigate' ? q : new Request(q, { cache: 'no-cache' })); if (r.ok && r.type === 'basic' && !r.redirected) e.waitUntil(box.put(key, r.clone())); return r } catch (x) { const old = await box.match(key); if (old) return old; throw x }
  })())
})
