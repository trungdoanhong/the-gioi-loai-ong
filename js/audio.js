// Giọng đọc (thu sẵn), bài hát, và tiếng động tổng hợp.
let ctx, master, index, whole = {}, raw = new Map(), cache = new Map(), token = 0, now = null, queue = [], running = false, songEl = null;
export const sound = { on: true };
export const clips = () => index?.clips || {};
export const songWords = id => index?.songs[id] || [];

export function unlock() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); master = ctx.createGain(); master.connect(ctx.destination); }
  if (ctx.state !== 'running') ctx.resume()?.catch?.(() => {});
  quiet();
}
// iPhone, iPad: khi máy im lặng, hệ thống tắt Web Audio (giọng đọc, tiếng động) nhưng không tắt thẻ audio (bài hát).
// Xin kiểu "playback" là đủ nếu trang đứng riêng. Trong khung của Claude lời xin này bị bỏ qua, nên phải cho một tệp không tiếng chạy lặp để cả trang được tính là đang phát nhạc.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
let quietEl = null, needQuiet = ios;
if (ios) try { const a = navigator.audioSession; if (a) { a.type = 'playback'; if (a.type === 'playback' && window.top === window) needQuiet = false; } } catch { /* máy cũ */ }
function quiet() {
  if (!needQuiet) return;
  if (!ctx || !sound.on || songEl || document.hidden) { quietEl?.pause(); return; }
  if (!quietEl) { quietEl = new Audio('audio/quiet.mp3'); quietEl.loop = true; }
  if (quietEl.paused) quietEl.play()?.catch(() => { /* lần chạm sau sẽ thử lại */ });
}
// iPhone có thể ngắt tiếng khi có cuộc gọi hoặc chuyển app, và chỉ cho bật lại trong một cú chạm: chạm chỗ nào cũng thử bật lại.
for (const t of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(t, () => { if (ctx) unlock(); }, { capture: true, passive: true });
// Hai tệp giọng đọc nặng 13 MB nên không tải trọn: bé chạm tới chữ nào thì lấy đúng đoạn đó (vài KB). Vị trí trong voice-index.json tính từ đầu tệp.
let wantIndex = null;
const loadIndex = () => wantIndex ||= fetch('audio/voice-index.json').then(r => { if (!r.ok) throw new Error('voice index ' + r.status); return r.json(); }).then(j => index = j).catch(e => { wantIndex = null; throw e; });
/** Mục lục giọng đọc, đủ để vào chơi. first: những câu sẽ đọc ngay sau khi bé chạm nút, lấy trước. */
export async function loadVoices(first = []) { try { await loadIndex(); } catch { await wait(800); await loadIndex(); } for (const id of first) bytes(id).catch(() => 0); }
function bytes(id) {
  if (raw.has(id)) return raw.get(id);
  const p = (async () => {
    await loadIndex(); const c = index.clips[id]; if (!c) return null; const [l, at, n] = c; if (whole[l]) return whole[l].slice(at, at + n);
    const r = await fetch(`audio/voice-${l}.mp3`, { headers: { Range: `bytes=${at}-${at + n - 1}` }, cache: 'no-store' }); if (!r.ok) throw new Error('voice ' + r.status); const b = await r.arrayBuffer();
    if (r.status === 206) return b; whole[l] = b; return b.slice(at, at + n); // máy chủ không biết trả từng đoạn thì đã gửi cả tệp: giữ lại dùng luôn
  })();
  raw.set(id, p); p.catch(() => raw.delete(id)); return p; // lỗi mạng thì lần chạm sau thử lại
}
function decode(id) {
  if (!ctx || (index && !index.clips[id])) return Promise.resolve(null);
  if (cache.has(id)) return cache.get(id);
  const p = bytes(id).then(b => b && new Promise(ok => { const r = ctx.decodeAudioData(b.slice(0), ok, () => ok(null)); r?.catch?.(() => ok(null)); })).catch(() => { cache.delete(id); return null; });
  cache.set(id, p); if (cache.size > 90) cache.delete(cache.keys().next().value); return p;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function playClip(id, my, opt = {}) {
  const b = sound.on ? await Promise.race([decode(id), wait(5000)]) : null; if (my !== token) return false;
  const len = index?.clips[id]?.[3] || .6, from = opt.from || 0, dur = Math.max(.08, (opt.to ?? (b ? b.duration : len)) - from);
  opt.onStart?.(id, dur);
  if (b && sound.on) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.connect(g); g.connect(master); const t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .012); if (opt.to) { g.gain.setValueAtTime(1, t + dur - .03); g.gain.linearRampToValueAtTime(0, t + dur); } s.start(t, from, dur); now = s; }
  const t0 = performance.now(), T = dur * 1000 + (opt.gap ?? 90);
  while (performance.now() - t0 < T) { if (my !== token) return false; opt.tick?.((performance.now() - t0) / 1000 + from); await wait(Math.min(30, Math.max(4, T - (performance.now() - t0)))); }
  return true;
}
/** Đọc ngay một dãy đoạn, ngắt mọi thứ đang đọc. Trả về false nếu bị ngắt giữa chừng. */
export async function say(ids, opt = {}) {
  hush(); const my = token; running = true; if (sound.on) for (const id of [].concat(ids)) if (typeof id !== 'number') decode(id); // lấy trước cả dãy để đọc liền mạch
  for (const id of [].concat(ids)) { if (typeof id === 'number') { await wait(id); if (my !== token) return false; continue; } if (!await playClip(id, my, opt)) return false; }
  if (my === token) { running = false; next(); } return my === token;
}
/** Xếp hàng: đọc sau khi câu đang đọc xong. Bỏ qua nếu hàng đã dài. */
export function later(ids, opt) { if (queue.length > 1) return; queue.push([ids, opt]); if (!running) next(); }
function next() { const q = queue.shift(); if (!q) return; const rest = queue; queue = []; const p = say(q[0], q[1]); queue = rest; return p; }
export function hush() { token++; running = false; queue = []; try { now?.stop(); } catch { /* đã dừng */ } now = null; }
export const speaking = () => running;

// ---------- Tiếng động ----------
function tone(f, t, d, type, v, f2) { if (!ctx || !sound.on) return; const o = ctx.createOscillator(), g = ctx.createGain(), T = ctx.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, T); if (f2) o.frequency.exponentialRampToValueAtTime(f2, T + d); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + .008); g.gain.exponentialRampToValueAtTime(.0008, T + d); o.connect(g); g.connect(master); o.start(T); o.stop(T + d + .05); }
export const sfx = {
  tap: () => tone(520, 0, .07, 'triangle', .10, 700),
  drop: () => { tone(260, 0, .16, 'sine', .3, 90); tone(900, 0, .03, 'triangle', .06); },
  good: () => [659, 784, 1047].forEach((f, i) => tone(f, i * .09, .3, 'triangle', .13)),
  no: () => tone(300, 0, .22, 'sine', .14, 210),
  join: () => { tone(392, 0, .12, 'triangle', .14); tone(523, .1, .22, 'triangle', .14); },
  alarm: () => { for (let i = 0; i < 3; i++) tone(740, i * .16, .09, 'triangle', .12, 980); },
  seed: () => tone(1200, 0, .09, 'sine', .07, 1700),
  mat: (m, k = 1) => { // tiếng chạm vào từng loại chất
    if (m === 'liquid') { tone(300, 0, .14, 'sine', .13 * k, 130); tone(520, .07, .10, 'sine', .07 * k, 760); } else if (m === 'soft') tone(170, 0, .12, 'sine', .20 * k, 80);
    else if (m === 'crisp') for (const [f, d] of [[1500, 0], [1100, .025], [1900, .05]]) tone(f, d, .03, 'square', .035 * k, f * .5); else if (m === 'grain') for (let i = 0; i < 6; i++) tone(2400 + i * 330, i * .03, .02, 'triangle', .05 * k);
    else if (m === 'glass') { tone(2300, 0, .35, 'sine', .08 * k); tone(3480, 0, .22, 'sine', .04 * k); } else { tone(900, 0, .05, 'triangle', .14 * k, 420); tone(1500, .01, .03, 'square', .03 * k, 700); } },
  note: f => { tone(f, 0, .9, 'sine', .26); tone(f * 3.98, 0, .22, 'sine', .07); tone(f * 2, 0, .5, 'triangle', .05); }
};
// ---------- Bài hát ----------
export function playSong(id, from, onEnd) { stopSong(); hush(); songEl = new Audio(`audio/${id}.mp3`); songEl.muted = !sound.on; songEl.onended = () => { songEl = null; quiet(); onEnd(); }; songEl.onerror = () => { songEl = null; quiet(); onEnd(true); }; const go = () => { try { songEl.currentTime = from; } catch { /* chưa tua được */ } }; songEl.addEventListener('loadedmetadata', go, { once: true }); songEl.play()?.catch(() => { if (songEl) { songEl = null; quiet(); onEnd(true); } }); quiet(); }
export function stopSong() { if (songEl) { songEl.onended = null; songEl.onerror = null; songEl.pause(); songEl = null; quiet(); } }
export const songTime = () => songEl ? songEl.currentTime : -1;
export function setSound(on) { sound.on = on; if (!on) { try { now?.stop(); } catch { /* đã dừng */ } } if (songEl) songEl.muted = !on; quiet(); }
export const suspend = () => { ctx?.suspend(); songEl?.pause(); quietEl?.pause(); };
export const resume = () => { ctx?.resume()?.catch?.(() => {}); songEl?.play()?.catch(() => {}); quiet(); };
