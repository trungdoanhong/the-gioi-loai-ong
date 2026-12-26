// Giữ toàn bộ app trong máy để chạy không cần mạng. Danh sách tệp do tools-sw.mjs ghi.
const FILES = /*FILES*/{
 "index.html": "73a0d34bd7",
 "manifest.webmanifest": "dce3dd99f6",
 "css/app.css": "027281430f",
 "css/fonts.css": "60bf4257e1",
 "fonts/andika-latin-400-normal.woff2": "dd6bb7266c",
 "fonts/andika-latin-700-normal.woff2": "61c90acb5f",
 "fonts/andika-latin-ext-400-normal.woff2": "3b5fd6ac2e",
 "fonts/andika-latin-ext-700-normal.woff2": "60bde176a3",
 "fonts/andika-vietnamese-400-normal.woff2": "656c0fe2f6",
 "fonts/andika-vietnamese-700-normal.woff2": "afbc6f5d03",
 "fonts/baloo-2-latin-ext-wght-normal.woff2": "dfd52ee2e6",
 "fonts/baloo-2-latin-wght-normal.woff2": "26fb4610d4",
 "fonts/baloo-2-vietnamese-wght-normal.woff2": "fb54af34d6",
 "icons/apple-180.png": "24351066b4",
 "icons/icon-192.png": "c615122366",
 "icons/icon-512.png": "e0e5712b94",
 "icons/mask-512.png": "037afba7dd",
 "img/khay.webp": "ce3471f542",
 "img/words-1.webp": "55d5e9e149",
 "img/words-2.webp": "6d5b647aeb",
 "img/words-3.webp": "f6c4c66302",
 "img/words-4.webp": "3b167616d9",
 "img/words-5.webp": "b496ab2609",
 "img/words-6.webp": "dc22d488ad",
 "js/ant.js": "29f526a143",
 "js/audio.js": "f019f68b7e",
 "js/bee.js": "efbc5dfdb7",
 "js/body.js": "170c6c2752",
 "js/data.js": "d411c74385",
 "js/foes.js": "e9ccb78f97",
 "js/foods.js": "fc62ccc9b0",
 "js/learn.js": "e3a3bf753c",
 "js/main.js": "73eb0e4ba0",
 "js/pwa.js": "16da1bf00d",
 "js/rimes.js": "28e9091b7e",
 "js/sim.js": "a3029dfce4",
 "js/species.js": "e415cf85a0",
 "js/stage.js": "736a51c28c",
 "js/store.js": "e514d5f35d",
 "js/tex.js": "f1945fa76d",
 "js/vn.js": "bc200c4732",
 "js/world.js": "0d4a80c303",
 "lib/three.core.min.js": "61ba0df005",
 "lib/three.module.min.js": "e2b5ee6bcc",
 "tex/garden.webp": "afce5817dd",
 "tex/round.webp": "5b2791006e",
 "tex/swatch.webp": "cbc3be6a55",
 "tex/top.webp": "176f0d961d",
 "tex/wood.webp": "ea45e8fe12",
 "audio/quiet.mp3": "a5bbc97b27",
 "audio/song_abc_en.mp3": "4c2e38f08d",
 "audio/song_bees_en.mp3": "ea809d0abf",
 "audio/song_bees_vi.mp3": "2bd2d910ff",
 "audio/song_blend_vi.mp3": "99ca749a27",
 "audio/voice-en.mp3": "889316f680",
 "audio/voice-index.json": "2bae7ef04d",
 "audio/voice-vi.mp3": "d2df10c2f4"
}/*END*/;
const CACHE = 'the-gioi-loai-ong', ROOT = new URL('./', self.location).href, key = f => `${ROOT}${f}?h=${FILES[f]}`;

async function tell(m) { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); }
const LOW = { priority: 'low' };
/** Trang vừa tải xong tệp này thì lấy lại từ bộ nhớ của trình duyệt, miễn là đúng nội dung; không tải hai lần. */
async function reuse(f) {
  if (f.startsWith('audio/') || !self.crypto?.subtle) return null;
  try { const r = await fetch(ROOT + f, LOW); if (!r.ok) return null; const h = new Uint8Array(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer())); return [...h].map(x => x.toString(16).padStart(2, '0')).join('').startsWith(FILES[f]) ? r : null; } catch { return null; }
}
async function grab(cache, f) {
  if (await cache.match(key(f))) return;
  const have = await reuse(f); if (have) return cache.put(key(f), have);
  for (let i = 0; ; i++) { try { const r = await fetch(key(f), { cache: 'no-cache', ...LOW }); if (!r.ok) throw new Error(f + ' ' + r.status); return await cache.put(key(f), r); } catch (e) { if (i >= 2) throw e; } }
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), list = Object.keys(FILES); let n = 0;
  const run = async l => { while (l.length) { await grab(cache, l.shift()); tell({ t: 'got', n: ++n, of: list.length }); } };
  const small = list.filter(f => !f.startsWith('audio/')), big = list.filter(f => f.startsWith('audio/')); // tiếng nặng thì để sau, từng tệp một, chừa mạng cho bé đang chơi
  try { await Promise.all([run(small), run(small), run(small)]); await run(big); } catch (err) { tell({ t: 'fail' }); throw err; }
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), keep = new Set(Object.keys(FILES).map(key));
  for (const r of await cache.keys()) if (!keep.has(r.url)) await cache.delete(r);
  await self.clients.claim();
})()));

const blobs = new Map(); // giọng đọc được lấy từng đoạn nhỏ liên tục: đọc tệp ra một lần rồi cắt
/** Safari chỉ phát nhạc khi được trả lời đúng từng đoạn (mã 206). */
async function part(res, range, k) {
  if (!blobs.has(k)) { const p = res.blob(); blobs.set(k, p); p.catch(() => blobs.delete(k)); }
  const b = await blobs.get(k), m = /bytes=(\d*)-(\d*)/.exec(range), size = b.size; if (!m || (!m[1] && !m[2])) return new Response(b, { headers: res.headers });
  const from = m[1] ? +m[1] : Math.max(0, size - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (from >= size || from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${from}-${to}/${size}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || !u.href.startsWith(ROOT)) return;
  const f = decodeURIComponent(u.href.slice(ROOT.length).replace(/[?#].*$/, '')) || 'index.html'; if (!(f in FILES)) return;
  e.respondWith((async () => { const hit = await (await caches.open(CACHE)).match(key(f)); if (!hit) return fetch(q); const r = q.headers.get('range'); return r ? part(hit, r, key(f)) : hit; })());
});
