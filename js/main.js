import * as THREE from '../lib/three.module.min.js';
import { pwa, keep } from './pwa.js';
import { BeeCrew, newBee, CASTE, eggGeo, larvaGeo, pupaGeo } from './bee.js';
import { buildWorld, studioEnv, gardenBackdrop, ROOMS, WALL, placeAt } from './world.js';
import { WORDS } from './rimes.js';
import { Colony } from './sim.js';
import { makeFood, isPlant, PHYS, freeFood } from './foods.js';
import { have, fetchTex, settled, setSharp, tex, tri, setDetail } from './tex.js';
import { FOODS, FOOD_GROUPS, INFO, LETTERS_VI, LETTERS_EN, BLEND_EN, STORIES } from './data.js';
import { SPECIES, speciesOf, makeSpecies } from './species.js';
import { FOES, foeOf, makeFoe, showcase } from './foes.js';
import * as A from './audio.js';
import { Stage } from './stage.js';
import { makeLearn, $, el, ico, pic } from './learn.js';
import * as store from './store.js';

const step = p => $('#load').style.setProperty('--p', p + '%'); step(25);
const sky = have('garden');
const saved = store.load();
const state = { lang: saved.lang || 'both', sound: saved.sound !== false, seen: saved.seen || {}, seeds: saved.seeds || 0, colony: saved.colony || {}, savedAt: saved.savedAt || 0 };
A.sound.on = state.sound;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Mức hình: app tự hạ khi máy chậm, bố mẹ chọn được trong Góc bố mẹ ----------
// mp: số điểm ảnh tối đa (triệu); dpr: tỉ lệ điểm ảnh tối đa; shadow: cỡ bản đồ bóng, 0 là không có bóng đổ; every: mấy khung hình thì vẽ lại bóng một lần
const QUAL = [
  { mp: 4.2, dpr: 2, shadow: 2048, every: 1, aniso: 8, bump: true },
  { mp: 2.6, dpr: 1.75, shadow: 2048, every: 2, aniso: 4, bump: true },
  { mp: 1.7, dpr: 1.5, shadow: 2048, every: 2, aniso: 2, bump: true },
  { mp: 1.15, dpr: 1.25, shadow: 1024, every: 2, aniso: 1, bump: false },
  { mp: .75, dpr: 1, shadow: 0, every: 2, aniso: 1, bump: false }];
const GKEY = 'the-gioi-loai-ong.gfx', gfx = (() => { try { return JSON.parse(localStorage.getItem(GKEY)) || {}; } catch { return {}; } })();
const touch = matchMedia('(pointer: coarse)').matches; let q = gfx.m === 'best' ? 0 : gfx.m === 'fast' ? 4 : gfx.q ?? (touch ? 2 : 1), shadowDue = true;
setSharp(touch && gfx.m !== 'best' ? 512 : 1024); fetchTex(['top', 'wood', 'swatch']); // xin ảnh ngay; chi tiết của ảnh được tính ở luồng phụ trong lúc luồng chính dựng cảnh
const voices = A.loadVoices((state.lang === 'both' ? ['vi', 'en'] : [state.lang]).flatMap(l => [`${l}_say_welcome`, `${l}_say_feed`])); voices.catch(() => 0);
await sky; step(50); await new Promise(ok => setTimeout(ok));
// Bóng mềm có sẵn của three đọc bản đồ bóng 16 lần cho mỗi điểm. Bản này đọc 4 lần rồi pha theo vị trí: mép bóng vẫn mềm mà nhẹ hơn nhiều.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_VSM \)/, `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 st = shadowCoord.xy * shadowMapSize - 0.5, sf = fract( st ), se = 1.0 / shadowMapSize, uv = ( floor( st ) + 0.5 ) * se;
			shadow = mix( mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( se.x, 0.0 ), shadowCoord.z ), sf.x ),
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, se.y ), shadowCoord.z ), texture2DCompare( shadowMap, uv + se, shadowCoord.z ), sf.x ), sf.y );
		#elif defined( SHADOWMAP_TYPE_VSM )`);

// ---------- Dựng cảnh ----------
const canvas = $('#gl'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: q < 3, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }); }
catch { $('#start').classList.add('fail'); $('#load').textContent = 'Máy này chưa bật được đồ hoạ 3D. Hãy thử mở bằng Chrome hoặc Safari bản mới.'; throw new Error('no webgl'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
{ // máy không có card đồ hoạ (trình duyệt tự vẽ bằng CPU) thì vào thẳng mức nhẹ nhất
  let name = ''; try { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); name = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { /* không đọc được tên card */ }
  if (gfx.q === undefined && !gfx.m && /swiftshader|llvmpipe|software|basic render|warp/i.test(name)) q = 4;
}
setDetail(QUAL[q].aniso, QUAL[q].bump, renderer);
const env = studioEnv(renderer);
const world = new THREE.Scene(); world.background = gardenBackdrop(); world.environment = env; world.environmentIntensity = .55; world.backgroundIntensity = 1;
const W = buildWorld(world);
const cam = new THREE.PerspectiveCamera(34, 1, .5, 400);
const colony = new Colony(world, W, state.colony, onAnt);
const stage = new Stage(env);

// ---------- Ong phóng to ----------
const lab = new THREE.Scene(); lab.background = gardenBackdrop(); lab.environment = env; lab.environmentIntensity = .5;
lab.add(new THREE.HemisphereLight(0xeaf6ff, 0x9a7a50, 1.5)); { const f = new THREE.DirectionalLight(0xdfeeff, 1.1); f.position.set(4, 2.5, 5); lab.add(f); } const ll = new THREE.DirectionalLight(0xfff0d2, 2.7); ll.position.set(-3, 6, 4); ll.castShadow = true; ll.shadow.mapSize.set(2048, 2048); Object.assign(ll.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 1, far: 16 }); ll.shadow.bias = -.0004; ll.shadow.normalBias = .01; lab.add(ll);
const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.62, .14, 72), tri(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), tex('top'), 1.15, .14)); plate.position.y = -.07; plate.receiveShadow = true; lab.add(plate);
{ const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: .4 }), 420), M = new THREE.Matrix4(), c = new THREE.Color(), cs = [0xd8cbb6, 0xc4ad8c, 0xa98660, 0x7a5f48, 0xe4d9c6]; for (let i = 0; i < 420; i++) { const h = n => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }, a = h(1) * 6.2832, d = Math.sqrt(h(2)) * 1.5, r = .004 + h(3) ** 5 * .022; M.makeScale(r, r * .8, r).setPosition(Math.cos(a) * d, r * .3, Math.sin(a) * d); m.setMatrixAt(i, M); m.setColorAt(i, c.set(cs[i % 5])); } m.castShadow = m.receiveShadow = true; lab.add(m); }
let labC = null; const labCrew = () => labC ||= new BeeCrew(lab, 1, { seg: 44 }); const labAnt = newBee(1, 'worker', 1);
const labBrood = {}; for (const [k, g] of [['k_egg', eggGeo(40)], ['k_larva', larvaGeo(30)], ['k_pupa', pupaGeo(34)]]) { const o = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .5, sheen: .4 })); o.castShadow = o.receiveShadow = true; o.visible = false; o.scale.setScalar(k === 'k_egg' ? 4.6 : k === 'k_larva' ? 2.1 : 2); lab.add(o); labBrood[k] = o; }
const labCam = new THREE.PerspectiveCamera(30, 1, .05, 60); let labKind = 'k_worker', labYaw = .2, labPitch = .34, labZoom = 1, labWalk = false, labSpin = true;
const parts = (h, b, q) => ({ b_head: [.30 + h, .36, 0], b_antenna: [.56 + h, .27, .10], b_eye: [.345 + h, .27, .11], b_tongue: [.42 + h, .10, 0], b_thorax: [.02, .40, 0], b_wing: q ? [-.42, .36, .20] : [-.40, .34, .16], b_belly: [b, .24, .12], ...(q === 'drone' ? {} : { b_sting: q ? [-1.12, .20, 0] : [-.72, .20, 0] }), ...(q ? {} : { b_basket: [-.20, .10, .24] }) });
const PARTS = { k_worker: parts(0, -.42), k_drone: parts(.02, -.46, 'drone'), k_queen: parts(.02, -.72, 'queen') };
const LABSCALE = { k_worker: 1.5, k_drone: 1.22, k_queen: .92 };

// ---------- Trạng thái màn hình ----------
let mode = 'feed', view = 'world', W0 = 1, H0 = 1, follow = null, picked = 'sunflower', size = 1, started = false;
const rig = { x: 0, y: 0, z: 0, d: 60, yaw: 0, pitch: .8, gx: 0, gy: 0, gz: 0, gd: 60, gyaw: 0, gpitch: .8, zoom: 1, px: 0, py: 0 };
const app = { state, stage, told: {}, langs: () => state.lang === 'both' ? ['vi', 'en'] : [state.lang], earn, backdrop(v, sc) { view = v; scene(sc); } };
const learn = makeLearn(app);
const L2 = (vi, en) => state.lang === 'en' ? en : vi;
const info = Object.fromEntries([...INFO, ...[...SPECIES, ...FOES].map(s => [s.id, s.vi, s.en, ...s.f])].map(i => [i[0], i]));

const px = () => { const Q = QUAL[q]; return Math.max(.5, Math.min(devicePixelRatio || 1, Q.dpr, Math.sqrt(Q.mp * 1e6 / Math.max(1, W0 * H0)))); };
function lights() { const n = QUAL[q].shadow; for (const l of [W.sun, ll, stage.sun]) { const s = l === stage.sun ? Math.min(1024, n) : n; l.castShadow = n > 0; if (n && l.shadow.mapSize.x !== s) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; } } shadowDue = true; }
function setQ(n, keep) {
  q = Math.max(0, Math.min(4, n)); lights(); setDetail(QUAL[q].aniso, QUAL[q].bump, renderer); renderer.setPixelRatio(px()); renderer.setSize(W0, H0, false);
  if (keep) { if ((gfx.m || 'auto') === 'auto') gfx.q = q; try { localStorage.setItem(GKEY, JSON.stringify(gfx)); } catch { /* máy chặn lưu */ } }
}
// Người gác tốc độ. Đo khoảng cách giữa các khung hình theo từng đợt chừng hai giây:
// chậm kéo dài thì hạ một mức; hạ tới mức nhẹ nhất mà vẫn không nhanh hơn thì máy đang tự giới hạn khung hình chứ không phải do hình nặng, nên trả lại mức cũ và thôi;
// chạy êm lâu ở màn vườn thì thử nâng một mức, mỗi lần mở app một lần, hai lần hỏng thì không thử mức đó nữa.
const gov = { n: 0, sum: 0, slow: 0, skip: 120, ref: null, off: false, good: 0, probe: -1, tried: false };
function watch(ms) {
  if ((gfx.m || 'auto') !== 'auto' || gov.off || !started) return; if (gov.skip > 0) { gov.skip--; return; }
  gov.n++; gov.sum += ms; if (ms > 24) gov.slow++; if (gov.n < 110) return;
  const avg = gov.sum / gov.n, bad = gov.slow / gov.n; gov.n = gov.sum = gov.slow = 0;
  if (gov.probe >= 0) { const back = gov.probe; gov.probe = -1; gfx.bad ||= {}; if (bad > .25) { gfx.bad[q] = (gfx.bad[q] || 0) + 1; setQ(back, true); gov.skip = 30; } else { gfx.bad[q] = 0; setQ(q, true); } return; }
  if (bad > .25) { gov.good = 0; if (q < 4) { gov.ref ||= { avg, q }; setQ(q + 1, true); gov.skip = 30; } else if (gov.ref && avg > gov.ref.avg * .9) { setQ(gov.ref.q, true); gov.off = true; } else gov.ref = null; return; }
  gov.ref = null; gov.good = bad < .04 && view === 'world' ? gov.good + 1 : 0;
  if (gov.good >= 10 && !gov.tried && q > 1 && (gfx.bad?.[q - 1] || 0) < 2) { gov.tried = true; gov.probe = q; setQ(q - 1); gov.skip = 30; }
}
function free() { // vùng trống không bị nút che
  const r = { x: 0, y: $('#bar').offsetHeight, w: W0, h: H0 - $('#bar').offsetHeight }, n = $('#nav').getBoundingClientRect(); if (n.width < W0 * .5) { r.x = n.right; r.w = W0 - n.right; } else r.h = n.top - r.y;
  const low = ['#tray', '#castes'].map(s => $(s)).find(e => !e.hidden); if (low) r.h = low.getBoundingClientRect().top - r.y;
  if (['letters', 'blend', 'story', 'song', 'tone'].includes(mode)) { const s = $('#screen'); let t = r.y + r.h; for (const q of s.querySelectorAll('.wordcard,.steps,.strip,.shelf.row,.karaoke,.reader,.askbtn')) if (!q.closest('.head') && !(H0 < 560 && W0 > H0 && q.classList.contains('wordcard'))) t = Math.min(t, q.getBoundingClientRect().top); let hb = 0; for (const q of s.querySelectorAll('.head')) hb = Math.max(hb, q.getBoundingClientRect().bottom - r.y); r.h = Math.max(110, t - r.y - hb - 6); r.y += hb; }
  return r;
}
function resize() { W0 = innerWidth; H0 = innerHeight; renderer.setPixelRatio(px()); renderer.setSize(W0, H0, false); for (const s of [world, lab, stage.scene]) { const t = s.background, k = W0 / H0 / 1.6; t.repeat.set(Math.min(1, k), Math.min(1, 1 / k)); t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2); } aim(); learn.resize(); }
let storyScene = null;
function scene(s) { storyScene = s || null; if (s === 'hornet') { if (!colony.foes.has('f_hornet')) colony.foes.add('f_hornet', 5, 2.6); } else if (s === 'flower' || s === 'fruit') { const id = s === 'flower' ? 'sunflower' : 'pumpkin'; if (!colony.foods.some(f => f.id === id && !f.scrap)) colony.drop(id, 3.5, .5, 1); } aim(); }
function aim() { // đặt máy quay theo màn
  if (!started) { rig.box = { x: 0, y: 0, w: W0, h: H0 }; rig.gd = Math.max(48 / W0, 46 / H0) * H0 / 2 / Math.tan(cam.fov * Math.PI / 360); rig.gx = 0; rig.gy = 11; rig.gz = -6; rig.gpitch = .2; rig.gyaw = -.3; return; }
  const b = free(), k = Math.tan(cam.fov * Math.PI / 360); desc.style.bottom = Math.max(8, H0 - b.y - b.h + 8) + 'px'; desc.style.left = (b.x + b.w / 2) + 'px'; desc.style.maxWidth = (b.w - 16) + 'px'; const px = (w, h) => Math.max(w / b.w, h / b.h) * H0 / 2 / k; rig.box = b; if (mode === 'model' && !desc.hidden) {
    if (H0 < 560 && W0 > H0) { const w = Math.round(b.w * .42); desc.style.maxWidth = w + 'px'; desc.style.left = (b.x + w / 2 + 6) + 'px'; b.x += w + 10; b.w -= w + 10; } // điện thoại nằm ngang: lời giới thiệu ở bên trái, kiến ở bên phải
    else b.h = Math.max(150, b.h - desc.offsetHeight - 12); }
  if (mode === 'nest' || storyScene === 'nest') { const q = storyScene === 'nest', tall = b.h > b.w * 1.05; rig.gx = 0; rig.gy = q ? 11 : 10.6; rig.gz = WALL; rig.gd = q ? px(17, 9) : px(tall ? 22 : 24, 26); rig.gyaw = 0; rig.gpitch = .02; }
  else { const s = storyScene, tall = b.h > b.w * 1.05; const door = s === 'hornet'; rig.gx = s ? door ? 0 : 2.6 : tall ? -.5 : 0; rig.gy = s ? 3 : tall ? 4.4 : 3.2; rig.gz = s ? door ? -5.5 : -1 : -1.6; rig.gd = s ? px(18, 10.5) : px(tall ? 23 : 36, tall ? 27 : 18.5); rig.gyaw = s ? .12 : tall ? .1 : .14; rig.gpitch = s ? .34 : tall ? .5 : .56; }
}
function go(m) {
  shadowDue = true; gov.skip = Math.max(gov.skip, 30); mode = m; follow = null; $('#follow').hidden = true; $('#follow').style.bottom = ''; learn.clear(); storyScene = null; rig.zoom = 1; rig.px = rig.py = 0; document.body.dataset.mode = m; $('#screen').className = ''; tag(null);
  for (const b of $('#nav').children) { const on = b.dataset.m === m; b.classList.toggle('on', on); if (on) { b.setAttribute('aria-current', 'page'); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' }); } else b.removeAttribute('aria-current'); }
  $('#tray').hidden = m !== 'feed'; $('#castes').hidden = m !== 'model'; $('#tools').hidden = m !== 'feed'; view = { feed: 'world', nest: 'world', model: 'lab', story: 'world' }[m] || 'stage'; desc.hidden = m !== 'nest' && m !== 'model'; if (m === 'nest') describe('hint', true); pinsFor(m);
  if (m === 'letters') learn.letters(); if (m === 'blend') learn.blend(); if (m === 'tone') learn.tones(); if (m === 'story') learn.stories(); if (m === 'song') learn.songs();
  if (m === 'model') { setKind(labKind, true); } const pr = { feed: 'feed', nest: 'nest', model: 'model' }[m]; if (pr && !app.told[pr]) { app.told[pr] = 1; A.later(app.langs().map(l => `${l}_say_${pr}`)); } aim();
}
// ---------- Thẻ chữ ở trên ----------
let tagT = 0;
function tag(id, vi, en, keep = 6) { const t = $('#tag'); if (!id) { t.hidden = true; return; } t.hidden = false; t.textContent = ''; for (const l of app.langs()) { const s = el('span', l); s.lang = l; s.textContent = l === 'vi' ? vi : en; t.append(s); } { const w = PHYS[id]?.w || foeOf[id]?.w; if (w) { const s = el('small'); s.textContent = app.langs().map(l => w[l === 'vi' ? 0 : 1]).join(' / '); t.append(s); } } tagT = keep; t.dataset.id = id; }
function name(prefix, id, vi, en, fact) { // hiện chữ to và đọc: tên, rồi một câu ngắn
  tag(id, vi, en, 9); const ids = []; for (const l of app.langs()) { ids.push(`${l}_${prefix}n_${id}`, 150); if (fact) ids.push(`${l}_${prefix}f_${id}`, 250); } return A.say(ids, { onStart: c => { for (const s of $('#tag').children) s.classList.toggle('now', !!s.lang && c.startsWith(s.lang)); } });
}
$('#tag').onclick = () => { const id = $('#tag').dataset.id, f = FOODS.find(f => f.id === id); if (f) name('f', id, f.vi, f.en, true); else if (info[id]) name('i', id, info[id][1], info[id][2], true); };

// ---------- Khi ong có chuyện ----------
let lastTrail = -99, lastKnock = 0, lastFruit = -99, lastDance = -99;
function onAnt(e, d) {
  if (!started) return; const w = app.langs();
  if (mode === 'story' && e !== 'land') return; if (e === 'land') { A.sfx.drop(); if (d.ph) A.sfx.mat(d.ph.mat, .7); } if (e === 'stored' && mode === 'nest') A.sfx.seed(); if (e === 'born') { $('#count').textContent = colony.ants.length; persist(); }
  if (mode !== 'feed') { if (e === 'born' && mode === 'nest') A.later(w.map(l => l + '_say_born')); return; }
  if (e === 'like' || e === 'dislike' || e === 'ignore') { const f = d.d; seen('food', f.id); tag(f.id, f.vi, f.en, 10); A.later(w.flatMap(l => e === 'like' ? [`${l}_ff_${f.id}`, 200] : [`${l}_say_${e}`, 120, `${l}_ff_${f.id}`, 200])); }
  if (e === 'foe') { seen('foe', d.id); tag(d.id, d.d.vi, d.d.en, 9); A.later(w.flatMap(l => [`${l}_in_${d.id}`, 120, `${l}_if_${d.id}`, 200])); }
  if (e === 'alarm') { A.sfx.alarm(); A.later(w.map(l => l + '_say_alarm')); } if (e === 'call') A.sfx.alarm(); if (e === 'fling' && performance.now() - lastKnock > 200) { lastKnock = performance.now(); A.sfx.mat('crisp', .8); }
  if (e === 'caught') { A.sfx.no(); A.later(w.map(l => l + '_say_caught')); } if (e === 'saved' || e === 'slipped') { A.sfx.good(); A.later(w.map(l => l + '_say_saved')); } if (e === 'won') { A.sfx.good(); A.later(w.map(l => l + '_say_won')); }
  if (e === 'trail' && colony.time - lastTrail > 45) { lastTrail = colony.time; A.later(w.map(l => l + '_say_trail')); } if (e === 'born') A.later(w.map(l => l + '_say_born'));
  if (e === 'finished') { A.sfx.good(); if (isPlant(d.id) && colony.time - lastFruit > 40) { lastFruit = colony.time; A.later(w.map(l => l + '_say_fruit')); } } if (e === 'skin') A.later(w.map(l => l + '_say_skin')); if (e === 'dance' && colony.time - lastDance > 70) { lastDance = colony.time; A.later(w.map(l => l + '_say_dance')); } if (e === 'poke') A.sfx.mat(d.ph.mat); if (e === 'crack') { A.sfx.mat(d.ph.skin ? 'soft' : 'hard'); setTimeout(() => A.sfx.mat('crisp', .7), 60); } if (e === 'knock' && performance.now() - lastKnock > 130) { lastKnock = performance.now(); A.sfx.mat(d.ph.mat, .5); }
}
function seen(kind, id) { const k = kind + ':' + id, n = !state.seen[k]; state.seen[k] = (state.seen[k] || 0) + 1; persist(); return n; }
const COLORS = [0xf7d02a, 0xf29a12, 0xe9d28a, 0xe5653a, 0xb8c24a, 0xf4e6b4];
function earn(kind, id, prize) { const first = seen(kind, id); if (!prize && !first) return; state.seeds++; colony.gain(state.seeds % 2 ? 'honey' : 'pollen', COLORS[state.seeds % 6]); const s = $('#seeds'); $('#seedn').textContent = state.seeds; s.classList.remove('hot'); void s.offsetWidth; s.classList.add('hot'); A.sfx.seed(); persist(); }
let pT; function persist() { clearTimeout(pT); pT = setTimeout(saveNow, 1500); }
function saveNow() { if (!started) return; state.colony = colony.toSave(); store.save({ lang: state.lang, sound: state.sound, seen: state.seen, seeds: state.seeds, colony: state.colony }); }
setInterval(() => started && !document.hidden && saveNow(), 30000); addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveNow(); A.suspend(); } else if (started) A.resume(); });

// ---------- Khay thức ăn ----------
const thumbs = {};
/** Cho card đồ hoạ dựng mọi chất liệu của một cảnh cùng lúc, thay vì từng cái một khi vẽ. */
const compile = (s, c) => renderer.compileAsync ? renderer.compileAsync(s, c).catch(() => 0) : 0;
/** Chụp ảnh nhỏ của một vật 3D để làm nút. Đèn giống hệt đèn ngoài vườn (bóng không với tới), để chất liệu dựng ở đây dùng lại được khi vật ra sân, không phải dựng lần hai. */
async function shots(list) {
  const s = new THREE.Scene(); s.environment = env; s.add(new THREE.HemisphereLight(0xffffff, 0xb08a60, 1.1)); const d = new THREE.DirectionalLight(0xfff0d2, 2.6); d.position.set(-3, 6, 4); s.add(d); const c = new THREE.PerspectiveCamera(28, 1, .1, 40), n = 176; d.castShadow = QUAL[q].shadow > 0; d.shadow.mapSize.set(16, 16); d.shadow.camera.far = 1; list = list.map(q => { const o = new THREE.Group(); s.add(o); return { ...q, o, done: q.make(o) }; }); await compile(s, c); for (const q of list) q.o.visible = false; renderer.setPixelRatio(1); renderer.setSize(n, n, false); renderer.setClearColor(0, 0);
  for (const { id, o, done, y = 2.6, z = 3.4, x = 0, r: R0, at, zoom = 1 } of list) { o.visible = true; let r = R0, m = at && new THREE.Vector3(...at); if (!r) { const look = zoom < 1 && o.children[0].userData.blooms, b = new THREE.Box3().setFromObject(look || o); m = b.getCenter(new THREE.Vector3()); r = b.getSize(new THREE.Vector3()).length() / 2 * (look ? zoom : 1); } c.position.set(m.x + r * x, m.y + r * y, m.z + r * z); c.lookAt(m); c.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; renderer.render(s, c); const k = document.createElement('canvas'); k.width = k.height = n; k.getContext('2d').drawImage(canvas, 0, 0, n, n); thumbs[id] = k; s.remove(o); done?.(); freeFood(o); }
}
// Ảnh nhỏ được chụp sẵn vào img/khay.webp (chạy tao-khay.mjs mỗi khi sửa hình hoa, kẻ lạ hay loài ong). Thiếu tệp này thì app tự chụp lúc mở.
const SHEET = [...FOODS, ...FOES, ...SPECIES].map(f => f.id), ready2 = location.hash === '#khay' ? 0 : new Promise(ok => { const i = new Image(); i.onload = () => { if (i.width === 176 * 8 && i.height === 176 * Math.ceil(SHEET.length / 8)) SHEET.forEach((id, n) => { const k = document.createElement('canvas'); k.width = k.height = 176; k.getContext('2d').drawImage(i, -(n % 8) * 176, -Math.floor(n / 8) * 176); thumbs[id] = k; }); ok(); }; i.onerror = () => ok(); i.src = 'img/khay.webp'; });
async function sheet() { await shots(kindShots()); resize(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 176 * 8; c.height = 176 * Math.ceil(SHEET.length / 8); SHEET.forEach((id, n) => g.drawImage(thumbs[id], n % 8 * 176, Math.floor(n / 8) * 176)); return c.toDataURL('image/webp', .93); }
/** Dựng trước các thứ chưa dùng tới trong lúc bé còn ở màn mở đầu, từng món một để hình không bị khựng. */
async function warm() {
  const rest = () => new Promise(ok => window.requestIdleCallback ? requestIdleCallback(ok, { timeout: 400 }) : setTimeout(ok, 60));
  // Hai đàn ong lớn dựng hơi lâu: chỉ dựng trước khi bé chưa vào chơi; vào rồi thì để tới lúc mở đúng màn đó
  const T = [], run = async (k, f) => { await rest(); gov.skip = Math.max(gov.skip, 40); const t = performance.now(); await f(); T.push([k, Math.round(performance.now() - t)]); }; window.__app.warm = T;
  for (const [k, f] of [['soi', labCrew], ['san', () => void stage.crew], ['soi2', () => compile(lab, labCam)], ['san2', () => compile(stage.scene, stage.cam)]]) if (!started) await run(k, f);
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, .1, 40), d = new THREE.DirectionalLight(0xfff0d2, 2.6); s.environment = env; s.add(new THREE.HemisphereLight(0xffffff, 0xb08a60, 1.1), d); d.castShadow = QUAL[q].shadow > 0;
  for (const f of FOODS) await run(f.id, async () => { const o = makeFood(f.id); s.add(o); await compile(s, c); s.remove(o); freeFood(o); });
  for (const f of FOES) await run(f.id, async () => { const o = new THREE.Group(), done = showcase(f.id, makeFoe(f.id, o, false), .6, 1); s.add(o); await compile(s, c); s.remove(o); done?.(); freeFood(o); });
  T.push('xong');
}
const foodShots = () => FOODS.map(f => ({ id: f.id, ...(isPlant(f.id) ? { y: 1.7, z: 3.4, zoom: .92 } : {}), make: g => { const o = makeFood(f.id); o.rotation.y = f.id === 'watermelon' ? .25 : isPlant(f.id) ? .1 : -.35; g.add(o); } }));
const FOEV = { f_hornet: [.95, 1.12], f_spider: [.92, 1.42], f_ants: [.9, 1], f_moth: [1.12, 1.6] }; // cỡ trong ảnh nhỏ và trên bàn soi
const foeShots = () => FOES.map(f => ({ id: f.id, r: .78, at: [f.id === 'f_moth' || f.id === 'f_hornet' ? -.1 : .04, .24, 0], x: 1.6, y: 1.9, z: 2.6, make: g => showcase(f.id, makeFoe(f.id, g, false), .6, FOEV[f.id][0]) }));
const kindShots = () => SPECIES.map(p => ({ id: p.id, r: .74, at: [-.12, .26, 0], x: 1.6, y: 1.5, z: 2.6, make: g => { const made = makeSpecies(p.id, 17), w = new BeeCrew(g, 1, { seg: 17, made }), a = newBee(1, 'worker', labFit(made) * .84); a.fly = .7; a.t = .4; w.begin(); w.add(a); w.end(); } }));
const labFit = made => Math.min(1.62, 1.72 / (.30 + made.th[0] * 2 + made.ab[0]));
function tray() {
  const t = $('#foods'); t.textContent = ''; for (const [g, vi, en] of FOOD_GROUPS) { const box = el('div', 'group'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', vi); const h = el('span', 'glabel'); h.textContent = L2(vi, en); box.append(h); const row = el('div', 'grow'); for (const f of FOODS.filter(f => f.group === g)) { const b = el('button', 'food' + (f.id === picked ? ' on' : '')); b.dataset.id = f.id; b.setAttribute('aria-label', f.vi); b.append(thumbs[f.id]); const s = el('span'); s.textContent = L2(f.vi, f.en); b.append(s); grab(b, f); row.append(b); } box.append(row); t.append(box); }
  { const box = el('div', 'group foes'), h = el('span', 'glabel'), row = el('div', 'grow'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Kẻ lạ tới gần tổ'); h.textContent = L2('Kẻ lạ', 'Strangers'); box.append(h, row); for (const f of FOES) { const b = el('button', 'food' + (f.id === picked ? ' on' : '')), s = el('span'); b.dataset.id = f.id; b.setAttribute('aria-label', f.vi); s.textContent = L2(f.vi, f.en); b.append(thumbs[f.id], s); grab(b, f); row.append(b); } t.append(box); }
}
function choose(f) { picked = f.id; for (const b of document.querySelectorAll('.food')) b.classList.toggle('on', b.dataset.id === f.id); $('#sizes').classList.toggle('off', !!foeOf[f.id]); name(foeOf[f.id] ? 'i' : 'f', f.id, f.vi, f.en); hint = 6; }
function grab(b, f) { // chạm để chọn, hoặc kéo thả thẳng xuống đất
  let sx, sy, drag = null; b.onpointerdown = e => { sx = e.clientX; sy = e.clientY; drag = 0; };
  b.onpointermove = e => { if (drag === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (!drag && dy < -14 && -dy > Math.abs(dx)) { drag = 1; b.setPointerCapture(e.pointerId); const g = $('#ghost'); g.textContent = ''; const c = document.createElement('canvas'); c.width = c.height = 176; c.getContext('2d').drawImage(thumbs[f.id], 0, 0); g.append(c); g.hidden = false; } if (drag) { e.preventDefault(); $('#ghost').style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-70%)`; } };
  const end = e => { const was = drag; drag = null; $('#ghost').hidden = true; if (was === 1) { b.skip = true; setTimeout(() => b.skip = false, 60); if (e.type === 'pointerup') { choose(f); dropAt(e.clientX, e.clientY); } } }; b.onpointerup = end; b.onpointercancel = end; b.onclick = () => { if (b.skip) return; A.sfx.tap(); choose(f); };
}
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let hint = 0;
const cast = (x, y, c) => { v2.set(x / W0 * 2 - 1, 1 - y / H0 * 2); ray.setFromCamera(v2, c); return ray; };
function dropAt(x, y) { if (cast(x, y, cam).ray.intersectPlane(wallP, hit) && hit.y > 1.2 && Math.abs(hit.x) < 16) return false; const h = cast(x, y, cam).intersectObject(W.ground)[0]; if (!h) return false; if (foeOf[picked]) { if (!colony.foes.add(picked, h.point.x, h.point.z)) { const f = foeOf[picked]; name('i', picked, f.vi, f.en, true); } hint = 0; return true; } colony.drop(picked, h.point.x, h.point.z, size); hint = 0; return true; }
[...$('#sizes').children].forEach((b, i) => b.onclick = () => { size = i; A.sfx.tap(); [...$('#sizes').children].forEach((q, k) => { q.classList.toggle('on', k === i); q.setAttribute('aria-pressed', k === i); }); });
$('#tidy').onclick = () => { A.sfx.tap(); colony.tidy(); tag(null); };
$('#enemy').onclick = () => { A.sfx.tap(); const t = $('#foods'), g = $('.group.foes'), far = t.scrollLeft < g.offsetLeft - t.offsetLeft - t.clientWidth / 2; t.scrollTo({ left: far ? g.offsetLeft - t.offsetLeft : 0, behavior: calm ? 'auto' : 'smooth' }); };
$('#scent').onclick = () => { A.sfx.tap(); colony.showTrail = !colony.showTrail; $('#scent').classList.toggle('on', colony.showTrail); $('#scent').setAttribute('aria-pressed', colony.showTrail); };

// ---------- Nhãn bám theo cảnh ----------
let pins = [];
function pinsFor(m) {
  const P = $('#pins'); P.textContent = ''; pins = [];
  if (m === 'nest') for (const k in ROOMS) { const R = ROOMS[k], b = el('button', 'pin'); b.textContent = L2(info[k][1], info[k][2]); b.onclick = () => { A.sfx.tap(); seen('room', k); describe(k); name('i', k, info[k][1], info[k][2], true); }; P.append(b); pins.push({ b, at: () => tmp.set(H0 < 560 && W0 > H0 ? { r_pollen: -13.5, r_dance: -13, r_queen: 15 }[k] ?? R.pin[0] : R.pin[0], R.pin[1], WALL + 1) }); }
  if (m === 'nest') { const b = el('button', 'pin queen'), k = 'k_queen'; b.append(el('i', '', '<svg viewBox="0 0 24 18" width="24" height="18" aria-hidden="true"><path d="M2 4l5 5 5-8 5 8 5-5-2 12H4z" fill="#ffc42e" stroke="#7a4208" stroke-width="1.6" stroke-linejoin="round"/></svg>'), L2(info[k][1], info[k][2])); b.onclick = () => { A.sfx.tap(); follow = colony.queen; $('#follow').hidden = false; describe(k); name('i', k, info[k][1], info[k][2], true); }; P.append(b); pins.push({ b, at: () => tmp.copy(colony.queen.pos).setY(colony.queen.pos.y + (follow ? 1.5 : 2)) }); }
  if (m === 'model' && (speciesOf[labKind] || foeOf[labKind])) { const b = el('button', 'pin dot'), s = el('span'), p = (speciesOf[labKind] || foeOf[labKind]).spot; b.innerHTML = '<i></i>'; s.textContent = L2(p[0], p[1]); b.append(s); b.onclick = () => { A.sfx.tap(); labSpin = false; name('i', labKind, info[labKind][1], info[labKind][2], true); }; P.append(b); const k = labKind; pins.push({ b, at: () => spotAt(k) }); }
  if (m === 'model' && PARTS[labKind]) for (const k in PARTS[labKind]) { const p = PARTS[labKind][k], b = el('button', 'pin dot'); b.innerHTML = '<i></i>'; const s = el('span'); s.textContent = L2(info[k][1], info[k][2]); b.append(s); b.dataset.up = 'b_wing b_thorax b_head b_antenna'.includes(k) ? 1 : ''; b.onclick = () => { A.sfx.tap(); labSpin = false; seen('body', k); for (const q of pins) q.b.classList.toggle('on', q.b === b); name('i', k, info[k][1], info[k][2], true); }; P.append(b); const sc = LABSCALE[labKind] * CASTE[labAnt.caste].size; pins.push({ b, at: () => tmp.set(p[0], p[1], p[2]).multiplyScalar(sc).setY(p[1] * sc + labAnt.pos.y) }); }
}
const tmp = new THREE.Vector3();
/** Màn hẹp: xếp nhãn thành hàng phía trên và phía dưới con ong, có dây chỉ vào đúng chỗ, để không che mất ong. */
function bands(rc) {
  const bx = rig.box || free(), all = pins.map((p, i) => ({ p, x: rc[i][0], y: rc[i][1], w: p.b.classList.contains('lead') && p.w ? p.w : (p.b.classList.add('lead'), p.w = p.b.offsetWidth) })), top = $('#tag').getBoundingClientRect().bottom;
  for (const up of [1, 0]) {
    const g = all.filter(q => !!q.p.b.dataset.up === !!up).sort((a, b) => a.x - b.x); if (!g.length) continue;
    const rows = [[]]; let sum = 0; for (const q of g) { if (sum + q.w + 6 > W0 - 12) { rows.push([]); sum = 0; } rows.at(-1).push(q); sum += q.w + 6; }
    const y0 = up ? Math.max(Math.max(bx.y, top) + 22 + (rows.length - 1) * 38, Math.min(...all.map(q => q.y)) - 58) : Math.min(bx.y + bx.h - 24 - (rows.length - 1) * 38, Math.max(...all.map(q => q.y)) + 66);
    rows.forEach((row, n) => {
      let at = 6; for (const q of row) { q.l = Math.max(at, q.x - q.w / 2); at = q.l + q.w + 6; }
      let lim = W0 - 6; for (const q of [...row].reverse()) { q.l = Math.min(q.l, lim - q.w); lim = q.l - 6; }
      const y = y0 + (up ? -38 : 38) * n; for (const q of row) { const dx = q.x - (q.l + q.w / 2), dy = q.y - y, st = q.p.b.style; st.transform = `translate(${q.l.toFixed(1)}px,${(y - 17).toFixed(1)}px)`; st.setProperty('--px', dx.toFixed(1) + 'px'); st.setProperty('--py', dy.toFixed(1) + 'px'); st.setProperty('--len', Math.hypot(dx, dy).toFixed(1) + 'px'); st.setProperty('--ang', Math.atan2(dy, dx).toFixed(3) + 'rad'); }
    });
  }
}
function placePins(c) { const rc = pins.map(p => { const v = p.at().project(c); return [(v.x + 1) / 2 * W0, (1 - v.y) / 2 * H0]; }); if (mode === 'model' && pins.length > 3 && W0 < 620) return bands(rc); if (mode === 'model') { const o = pins.map((p, i) => ({ p, x: rc[i][0], y: rc[i][1] })).sort((a, b) => a.y - b.y), dn = []; for (const q of o) { q.w ||= 0; const w = q.p.w ||= q.p.b.offsetWidth; let y = q.y; for (let t = 0; t < 8; t++) { const h = dn.find(z => Math.abs(z.y - y) < 40 && q.x < z.x + z.w + 4 && q.x + w > z.x - 4); if (!h) break; y = h.y + 41; } dn.push({ x: q.x, y, w }); const flip = q.x - 10 + w > W0; if (flip !== !!q.p.flip) { q.p.flip = flip; q.p.b.classList.toggle('flip', flip); } q.p.b.style.transform = `translate(${(flip ? q.x + 14 - w : q.x - 14).toFixed(1)}px,${(y - 20).toFixed(1)}px)`; q.p.b.style.visibility = H0 < 560 && W0 > H0 && rig.box && y + 14 > rig.box.y + rig.box.h ? 'hidden' : ''; const dy = Math.max(0, y - q.y), sh = dy > 9; q.p.b.style.setProperty('--dy', (sh ? dy : 0).toFixed(1) + 'px'); q.p.b.style.setProperty('--ds', sh ? '9px' : '0px'); } } else pins.forEach((p, i) => { p.w ||= p.b.offsetWidth; p.b.style.transform = `translate(${Math.max(p.w / 2 + 6, Math.min(W0 - p.w / 2 - 6, rc[i][0])).toFixed(1)}px,${rc[i][1].toFixed(1)}px) translate(-50%,-50%)`; }); }
const HOME = ['k_worker', 'k_drone', 'k_queen', 'k_egg', 'k_larva', 'k_pupa'], TABS = [['home', 'Đàn ong của bé', 'My bees', HOME], ['kinds', 'Các loài ong', 'Kinds of bees', SPECIES.map(s => s.id)], ['foes', 'Kẻ lạ', 'Strangers', FOES.map(f => f.id)]];
const tabOf = k => k[0] === 's' ? 'kinds' : foeOf[k] ? 'foes' : 'home', lastIn = { home: 'k_worker', kinds: 's_bumble', foes: 'f_spider' }; let stripAt = 0;
function castes() {
  const c = $('#castes'), tab = tabOf(labKind); c.textContent = ''; const seg = el('div', 'seg small tabs'); for (const [k, vi, en] of TABS) { const b = el('button', k === tab ? 'on' : ''); b.textContent = L2(vi, en); b.setAttribute('aria-pressed', k === tab); b.onclick = () => { A.sfx.tap(); stripAt = 0; if (k !== tab) setKind(lastIn[k]); }; seg.append(b); }
  const onFoot = labKind === 'f_spider' || labKind === 'f_ants', w = el('button', 'walk' + (labWalk ? ' on' : '')); w.textContent = labWalk ? onFoot ? L2('Đứng lại', 'Stop') : L2('Đậu xuống', 'Land') : onFoot ? L2('Cho đi', 'Walk') : L2('Cho bay', 'Fly'); w.onclick = () => { A.sfx.tap(); labWalk = !labWalk; castes(); }; const top = el('div', 'caserow'); top.append(seg); if (PARTS[labKind] || tab === 'kinds' || tab === 'foes') top.append(w); c.append(top);
  const row = el('div', tab === 'home' ? 'caserow' : 'caserow pics'); for (const k of TABS.find(t => t[0] === tab)[3]) { const b = el('button', k === labKind ? 'on' : ''); if (tab !== 'home' && thumbs[k]) { const v = document.createElement('canvas'); v.width = v.height = 176; v.getContext('2d').drawImage(thumbs[k], 0, 0); b.append(v); } const s = el('span'); s.textContent = L2(info[k][1], info[k][2]); b.append(s); b.onclick = () => { A.sfx.tap(); stripAt = row.scrollLeft; setKind(k); }; b.dataset.k = k; row.append(b); } c.append(row); row.scrollLeft = stripAt; const on = row.querySelector('.on'); if (on && (on.offsetLeft < row.scrollLeft || on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = on.offsetLeft - row.clientWidth / 2 + on.offsetWidth / 2; }
// Loài khác và thiên địch chỉ dựng khi bé mở tới, giữ lại vài con gần nhất
const extra = new Map(); let kindsShot = false;
function labExtra(k) {
  let e = extra.get(k); if (e) { extra.delete(k); extra.set(k, e); return e; } const g = new THREE.Group(); lab.add(g);
  if (speciesOf[k]) { const made = makeSpecies(k, 44), crew = new BeeCrew(g, 1, { seg: 44, made }); e = { g, crew, scale: labFit(made) }; } else { const v = FOEV[k][1]; e = { g, foe: makeFoe(k, g, true), scale: v }; }
  extra.set(k, e); if (extra.size > 5) { const [k0, o] = extra.entries().next().value; extra.delete(k0); lab.remove(o.g); freeFood(o.g); } return e;
}
function spotAt(k) { const e = labExtra(k), p = (speciesOf[k] || foeOf[k]).spot[2]; const v = k === 'f_ants' ? 1.3 * e.scale : e.scale; tmp.set(p[0], p[1], p[2]).multiplyScalar(v); if (e.crew) tmp.y += labAnt.pos.y; return tmp; }
function setKind(k, quiet) {
  const other = tabOf(k) !== 'home'; if (k[0] === 's' && !kindsShot && !thumbs[k]) { kindsShot = true; shots(kindShots()).then(() => { if (tabOf(labKind) === 'kinds') castes(); resize(); }); } labKind = k; lastIn[tabOf(k)] = k; labSpin = true; labAnt.caste = { k_drone: 'drone', k_queen: 'queen' }[k] || 'worker'; const e = other && labExtra(k); labAnt.scale = other ? e.scale : LABSCALE[k] || 1; labYaw = other ? .45 : .2; for (const [i, x] of extra) x.g.visible = i === k; for (const q in labBrood) labBrood[q].visible = q === k; castes(); if (mode === 'model') { pinsFor('model'); describe(k, true); aim(); }
  if (!quiet) { seen(k[0] === 's' ? 'species' : foeOf[k] ? 'foe' : 'kind', k); name('i', k, info[k][1], info[k][2], true); } else tag(k, info[k][1], info[k][2], 9);
}

// ---------- Mô tả từng nơi trong tổ, hiện phía dưới khi rê chuột hoặc chạm ----------
const DESC = {
  hint: ['Trong tổ ong', 'Rê chuột, hoặc chạm, vào từng nơi trong tổ để đọc mô tả ở đây.', 'Inside the hive', 'Move the mouse over a place in the hive, or tap it, to read about it here.'],
  r_honey: ['Kho mật', 'Mật được cất ở phần cao nhất của bánh tổ. Ong thợ quạt cánh cho nước bay bớt, mật đặc lại thì đậy nắp sáp trắng. Đây là thức ăn của cả đàn khi trời lạnh, trời mưa.', 'The honey store', 'Honey is stored at the top of the comb. Workers fan it with their wings until it is thick, then close the cell with white wax. The colony eats it on cold and rainy days.'],
  r_pollen: ['Kho phấn hoa', 'Các ô nhiều màu này đựng phấn hoa, mỗi loài hoa một màu. Kho nằm sát phòng em bé để ong thợ lấy cho nhanh, vì em bé cần nhiều phấn hoa mới lớn được.', 'The pollen store', 'These colorful cells hold pollen, one color for each flower. The store is right beside the nursery, because the babies need a lot of pollen to grow.'],
  r_brood: ['Phòng em bé', 'Ong chúa đẻ mỗi ô một quả trứng. Trứng nở thành ấu trùng trắng tròn, ong thợ cho ăn cả ngày. Khi em bé hoá nhộng, ô được đậy nắp sáp nâu. Ong luôn giữ chỗ này ấm như thân người.', 'The nursery', 'The queen lays one egg in each cell. The egg becomes a round white larva that the workers feed all day. When it turns into a pupa, the cell gets a brown wax lid. The bees always keep this place as warm as your body.'],
  r_queen: ['Phòng của ong chúa mới', 'Khi cần một ong chúa mới, ong thợ xây những ô to như củ lạc, treo ở mép bánh tổ. Em bé trong đó được ăn toàn sữa ong chúa.', 'The queen cells', 'When a new queen is needed, the workers build big cells shaped like peanuts at the edge of the comb. The babies inside eat only royal jelly.'],
  r_dance: ['Sàn nhảy', 'Ong tìm được hoa thì về đây vừa đi vừa lắc bụng. Hướng ong đi cho biết hoa ở phía nào so với mặt trời. Lắc càng lâu là hoa càng xa.', 'The dance floor', 'A bee that has found flowers walks here and waggles her belly. The way she points tells where the flowers are compared with the sun. A longer waggle means they are farther away.'],
  comb: ['Bánh tổ', 'Bánh tổ làm bằng sáp do ong thợ tiết ra từ dưới bụng. Ô nào cũng có sáu cạnh, xếp khít vào nhau nên vừa chắc vừa tốn ít sáp.', 'The comb', 'The comb is made of wax that comes from under the belly of worker bees. Every cell has six sides, so they fit together tightly, strong and with little wax.'],
  door: ['Cửa tổ', 'Lối ra vào của cả đàn. Ong gác cửa ngửi từng con đi vào, đúng mùi nhà mình mới cho qua.', 'The hive door', 'The way in and out for the whole colony. Guard bees smell everyone who comes in, and only let family pass.'],
  wood: ['Cành cây', 'Ong mật thường làm tổ trong hốc cây. Khi không tìm được hốc cây, đàn ong xây nhiều bánh tổ treo dưới cành, nhìn từ xa tròn như quả bóng.', 'The branch', 'Honeybees usually live in hollow trees. When they cannot find one, they hang many combs under a branch, and from far away it looks round like a ball.'],
  top: ['Khu vườn', 'Nơi ong thợ đi tìm hoa. Ong thật có thể bay xa nhà vài cây số rồi vẫn tìm được đường về.', 'The garden', 'Where the workers look for flowers. A real bee can fly a few kilometres away and still find her way home.']
};
for (const k of HOME) { const i = info[k], up = t => t[0].toUpperCase() + t.slice(1); DESC[k] = [up(i[1]), i[3], up(i[2]), i[4]]; }
for (const s of [...SPECIES, ...FOES]) { const up = t => t[0].toUpperCase() + t.slice(1); DESC[s.id] = [up(s.vi), s.f[0], up(s.en), s.f[1]]; }
DESC.k_worker[1] += ' Lúc mới lớn thì dọn ô, nuôi em, xây sáp; lớn hơn mới ra ngoài tìm hoa.'; DESC.k_worker[3] += ' Young ones clean, feed babies and build wax. Older ones fly out to find flowers.';
DESC.k_drone[1] += ' Ong đực to hơn ong thợ và không đi lấy mật.'; DESC.k_drone[3] += ' They are bigger than workers and do not collect nectar.';
DESC.k_queen[1] += ' Mỗi tổ thường chỉ có một ong chúa.'; DESC.k_queen[3] += ' A hive usually has only one queen.';
const desc = el('div'); desc.id = 'desc'; desc.hidden = true; desc.setAttribute('aria-live', 'polite'); document.body.append(desc);
function describe(k, force) { if (!DESC[k] || (desc.dataset.k === k && !force)) return; desc.dataset.k = k; const d = DESC[k]; desc.textContent = ''; for (const l of app.langs()) { const p = el('p', l), b = el('b'); p.lang = l; b.textContent = d[l === 'vi' ? 0 : 2]; p.append(b, d[l === 'vi' ? 1 : 3]); desc.append(p); }
  const s = speciesOf[k]; if (!s) return; const vi = state.lang !== 'en', n = s.mm[1] / 7, box = el('div', 'grains'), num = x => vi ? String(x).replace('.', ',') : String(x); for (let i = 0; i < Math.ceil(n - .05); i++) { const g = el('i'); g.style.setProperty('--w', Math.min(1, n - i)); box.append(g); }
  const t = el('span'); t.textContent = vi ? `Dài ${num(s.mm[0])} đến ${num(s.mm[1])} mm (mỗi hạt gạo khoảng 7 mm). ${s.where[0]}.` : `${s.mm[0]} to ${s.mm[1]} mm long (a rice grain is about 7 mm). ${s.where[1]}.`; box.append(t); desc.append(box); }
const wallP = new THREE.Plane(new THREE.Vector3(0, 0, 1), -WALL), hit = new THREE.Vector3();
function nestAt(x, y) {
  let best = null, bd = 20; for (const a of colony.ants) if (a.layer === 'nest') { tmp.copy(a.pos).project(cam); const d = Math.hypot((tmp.x + 1) / 2 * W0 - x, (1 - tmp.y) / 2 * H0 - y) / (a.caste === 'queen' ? 2.2 : 1); if (d < bd) { bd = d; best = a; } } if (best) return 'k_' + best.caste;
  if (!cast(x, y, cam).ray.intersectPlane(wallP, hit) || hit.y < .9 || Math.abs(hit.x) > 12 || hit.y > 24.5) return 'top'; for (const b of colony.brood) if (Math.hypot(b.x - hit.x, b.y - hit.y) < .38) return 'k_' + b.k;
  return placeAt(hit.x, hit.y);
}
canvas.addEventListener('pointermove', e => { if (mode === 'nest' && view === 'world' && e.pointerType === 'mouse' && !ptr.size) describe(nestAt(e.clientX, e.clientY)); });

// ---------- Ngón tay ----------
const ptr = new Map(); let moved = 0, pinch = 0, hold = null; // hold: món bé đang chạm hoặc đang kéo
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spot = (x, y) => cast(x, y, cam).ray.intersectPlane(floor, tmp);
function foodAt(x, y) {
  if (mode !== 'feed' || view !== 'world') return null; const h = cast(x, y, cam).intersectObjects(colony.foods.map(f => f.o), true)[0]; if (h) return h.object.userData.food;
  let best = null, bd = 24; for (const f of colony.foods) { tmp.copy(f.o.position).project(cam); const d = Math.hypot((tmp.x + 1) / 2 * W0 - x, (1 - tmp.y) / 2 * H0 - y); if (d < bd) { bd = d; best = f; } } return best; // món bé xíu thì cho chạm rộng tay hơn
}
function carryTo(x, y) { const p = spot(x, y); if (!p) return; const n = performance.now(), dt = Math.max(8, n - hold.t) / 1000, k = Math.min(1, dt * 14); hold.vx += ((p.x + hold.ox - hold.lx) / dt - hold.vx) * k; hold.vz += ((p.z + hold.oz - hold.lz) / dt - hold.vz) * k; hold.lx = p.x + hold.ox; hold.lz = p.z + hold.oz; hold.t = n; colony.carry(hold.f, hold.lx, hold.lz); }
function release() { if (hold?.on) { const late = performance.now() - hold.t > 110; colony.letGo(hold.f, late ? 0 : hold.vx, late ? 0 : hold.vz); } hold = null; }
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) { moved = 0; const f = foodAt(e.clientX, e.clientY); if (f) { const p = spot(e.clientX, e.clientY); hold = p && { f, ox: f.x - p.x, oz: f.z - p.z, lx: f.x, lz: f.z, vx: 0, vz: 0, t: performance.now() }; } } if (ptr.size === 2) { release(); const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; } };
canvas.onpointermove = e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom(pinch / d); pinch = d; pan(dx / 2, dy / 2); return; } if (moved < 9) return; if (hold) { if (hold.f.gone) { hold = null; return; } if (hold.on === undefined) { hold.on = colony.grab(hold.f); if (hold.on) hint = 0; } if (hold.on) carryTo(e.clientX, e.clientY); return; } if (view === 'lab') { labSpin = false; labYaw -= dx * .008; labPitch = Math.max(-.05, Math.min(1.45, labPitch + dy * .006)); } else if (mode === 'feed' && !follow && rig.zoom > .97) { rig.gyaw = Math.max(-1, Math.min(1, rig.gyaw - dx * .004)); rig.gpitch = Math.max(.22, Math.min(1.4, rig.gpitch + dy * .004)); } else pan(dx, dy); };
canvas.onpointerup = canvas.onpointercancel = e => { ptr.delete(e.pointerId); if (hold?.on !== undefined) moved = 99; release(); if (e.type === 'pointerup' && moved < 9) tapAt(e.clientX, e.clientY); };
canvas.onwheel = e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); };
function zoom(k) { if (view === 'lab') labZoom = Math.max(.35, Math.min(1.5, labZoom * k)); else if (view === 'world') { rig.zoom = Math.max(.16, Math.min(1.12, rig.zoom * k)); clampPan(); } }
function pan(dx, dy) { if (view !== 'world' || follow) return; const k = rig.d * 2 * Math.tan(cam.fov * Math.PI / 360) / H0; rig.px -= dx * k; rig.py += dy * k; clampPan(); }
function clampPan() { const m = Math.max(0, 1 - rig.zoom), t = innerHeight > innerWidth ? 9 : 0; rig.px = Math.max(-21 * m - t, Math.min(21 * m + t, rig.px)); rig.py = Math.max(-12 * m, Math.min(11 * m, rig.py)); }
function tapAt(x, y) {
  if (view !== 'world' || mode === 'story') return; if (mode === 'nest') describe(nestAt(x, y)); let best = null, bd = 30; for (const a of colony.ants) { tmp.copy(a.pos).project(cam); const d = Math.hypot((tmp.x + 1) / 2 * W0 - x, (1 - tmp.y) / 2 * H0 - y); if (d < bd && (mode !== 'nest' || a.layer === 'nest' || a.layer === 'door')) { bd = d; best = a; } }
  if (mode === 'feed') { const e = colony.foes.pick((p, up) => { tmp.copy(p); tmp.y += up * .5; const D = tmp.distanceTo(cam.position); tmp.project(cam); return [(tmp.x + 1) / 2 * W0, (1 - tmp.y) / 2 * H0, up * H0 / 2 / Math.tan(cam.fov * Math.PI / 360) / D]; }, x, y); if (e) { A.sfx.tap(); colony.foes.shoo(e); name('i', e.id, e.d.vi, e.d.en, true); return; } }
  const f = foodAt(x, y); if (f) { colony.poke(f); name('f', f.id, f.d.vi, f.d.en, true); return; }
  if (best && bd < (mode === 'feed' ? 20 : 30)) { follow = best; $('#follow').hidden = false; const k = 'k_' + best.caste; A.sfx.tap(); name('i', k, info[k][1], info[k][2]); return; } if (mode === 'feed') dropAt(x, y);
}
$('#unfollow').onclick = () => { A.sfx.tap(); follow = null; $('#follow').hidden = true; aim(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && follow) $('#unfollow').click(); });

// ---------- Thanh trên ----------
function lang(l) { state.lang = l; for (const b of $('#lang').children) { b.classList.toggle('on', b.dataset.l === l); b.setAttribute('aria-pressed', b.dataset.l === l); } document.documentElement.lang = l === 'en' ? 'en' : 'vi'; for (const b of $('#nav').children) b.lastElementChild.textContent = l === 'en' ? b.dataset.en : b.dataset.vi; $('#nav [data-m=tone]').hidden = l === 'en'; $('#unfollow span').textContent = L2('Về vườn', 'Back'); }
for (const b of $('#lang').children) b.onclick = () => { A.unlock(); A.sfx.tap(); lang(b.dataset.l); app.told = {}; tray(); castes(); if (started) { go(mode === 'tone' && state.lang === 'en' ? 'blend' : mode); persist(); } };
function soundBtn() { $('#sound').innerHTML = ico(state.sound ? 'ear' : 'mute'); $('#sound').setAttribute('aria-label', state.sound ? 'Tắt tiếng' : 'Bật tiếng'); }
$('#sound').onclick = () => { state.sound = !state.sound; A.setSound(state.sound); soundBtn(); persist(); };
for (const b of $('#nav').children) { const p = b.dataset.p; if (p) b.prepend(pic(p)); b.onclick = () => { A.unlock(); A.sfx.tap(); go(b.dataset.m); }; }
pwa($('#report'), () => !started && !dlg.open, () => { $('#play').disabled = true; $('#load').hidden = false; $('#load').textContent = 'Đang mở bản mới'; }); const dlg = $('#parents'); $('#adult').onclick = () => { report(); gfxUI(); dlg.showModal(); };
function gfxUI() { const m = gfx.m || 'auto'; for (const b of $('#gfx').children) { const on = b.dataset.g === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } $('#gfxnote').textContent = m === 'auto' ? `App tự chọn mức hình theo sức máy, hiện ở mức ${5 - q} trên 4. Nếu vẫn thấy giật, hãy chọn Nhẹ nhất.` : m === 'best' ? 'Hình nét nhất, hợp với máy mạnh. Nếu thấy giật, hãy chọn Tự động.' : 'Hình mờ hơn và không có bóng đổ, đổi lại chạy mượt trên máy yếu.'; }
for (const b of $('#gfx').children) b.onclick = () => { A.sfx.tap(); gfx.m = b.dataset.g; Object.assign(gov, { n: 0, sum: 0, slow: 0, skip: 60, ref: null, off: false, good: 0, probe: -1 }); setQ(gfx.m === 'best' ? 0 : gfx.m === 'fast' ? 4 : Math.max(1, gfx.q ?? 1), true); gfxUI(); }; $('#close').onclick = () => dlg.close(); dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
function report() {
  const n = p => Object.keys(state.seen).filter(k => k.startsWith(p)).length, rows = [['Chữ tiếng Việt đã nghe', n('letter:vi'), LETTERS_VI.length], ['Chữ tiếng Anh đã nghe', n('letter:en'), LETTERS_EN.length], ['Tiếng Việt đã nối vần', n('blend:vi'), WORDS.length], ['Từ tiếng Anh đã ghép', n('blend:en'), BLEND_EN.flat().length], ['Truyện đã đọc hết', n('story:'), STORIES.length], ['Hoa và món đã cho ong thử', n('food:'), FOODS.length], ['Loài ong đã xem', n('species:'), SPECIES.length], ['Kẻ lạ đã gặp', n('foe:'), FOES.length]];
  $('#report').textContent = ''; for (const [t, a, b] of rows) { const r = el('div', 'row'); const s = el('span'); s.textContent = t; const m = el('span', 'meter'); m.style.setProperty('--p', Math.min(100, a / b * 100) + '%'); const c = el('b'); c.textContent = `${a}/${b}`; r.append(s, m, c); $('#report').append(r); }
  $('#colony').textContent = `Đàn có ${colony.ants.length} con ong, trong đó có ${colony.soldiers()} ong đực và một ong chúa, ${colony.brood.length} em bé trong ô sáp, đã nở thêm ${colony.born} con. Kho có ${colony.honey} ô mật và ${colony.pollens.length} ô phấn hoa.`; $('#reset').textContent = 'Nuôi đàn ong mới'; $('#reset').dataset.sure = '';
}
$('#reset').onclick = () => { const b = $('#reset'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Chạm lần nữa để thay đàn mới'; return; } state.colony = {}; started = false; store.save({ lang: state.lang, sound: state.sound, seen: state.seen, seeds: state.seeds, colony: {} }); setTimeout(() => location.reload(), 900); };

// ---------- Vòng lặp ----------
let last = 0, fno = 0;
function frame(t) {
  requestAnimationFrame(frame); if (document.hidden || window.__app.still) { last = 0; return; }
  const gap = t - last; if (last && gap < 10) return; // màn 120 Hz trở lên: vẽ 60 khung hình mỗi giây là đủ mượt, máy đỡ nóng
  last = t; if (gap < 250) watch(gap); tick(Math.min(.05, gap / 1000 || .016));
}
function tick(dt) {
  if (shadowDue || ++fno % QUAL[q].every === 0) { renderer.shadowMap.needsUpdate = true; shadowDue = false; }
  colony.step(dt); if (tagT > 0 && (tagT -= dt) <= 0 && mode !== 'model') tag(null); if (hint > 0) hint -= dt;
  const ring = $('#hint'); ring.hidden = !(mode === 'feed' && hint > 0 && !colony.foods.length);
  if (view === 'world') {
    if (W.shut(!(mode === 'nest' || storyScene === 'nest' || (follow && (follow.layer === 'nest' || follow.layer === 'door'))), dt)) shadowDue = true;
    colony.draw(cam, H0); W.focus(rig.x, rig.y, rig.z, rig.d * .36);  const b = rig.box || (rig.box = free()), e = Math.min(1, dt * (calm ? 30 : 3.2)); let gx = rig.gx + rig.px, gy = rig.gy, gz = rig.gz, gd = rig.gd * rig.zoom, yaw = rig.gyaw, pit = rig.gpitch; if (mode === 'nest') gy += rig.py; else gz -= rig.py;
    if (storyScene === 'nest') { gx = colony.queen.x * .8; gy = colony.queen.y; }
    if (follow) { const s = follow.scale * CASTE[follow.caste].size; gx = follow.pos.x; gy = follow.pos.y + .2; gz = follow.pos.z; gd = 7.5 + s * 3; if (follow.layer === 'nest' || follow.layer === 'door') { yaw = .2; pit = .16; } else { yaw = .3; pit = .36; } }
    const q = follow ? Math.min(1, dt * 6) : e; rig.x += (gx - rig.x) * q; rig.y += (gy - rig.y) * q; rig.z += (gz - rig.z) * q; rig.d += (gd - rig.d) * e; rig.yaw += (yaw - rig.yaw) * e; rig.pitch += (pit - rig.pitch) * e;
    const cp = Math.cos(rig.pitch); cam.position.set(rig.x + Math.sin(rig.yaw) * cp * rig.d, rig.y + Math.sin(rig.pitch) * rig.d, rig.z + Math.cos(rig.yaw) * cp * rig.d); cam.lookAt(rig.x, rig.y, rig.z); cam.aspect = W0 / H0; cam.setViewOffset(W0, H0, W0 / 2 - (b.x + b.w / 2), H0 / 2 - (b.y + b.h / 2), W0, H0); cam.updateMatrixWorld(); if (mode === 'nest') { placePins(cam); if (follow) $('#follow').style.bottom = H0 - desc.getBoundingClientRect().top + 8 + 'px'; } renderer.render(world, cam);
  } else if (view === 'lab') {
    if (labSpin && !calm) labYaw += dt * .16; labAnt.t += dt; labAnt.fly += ((labWalk ? 1 : 0) - labAnt.fly) * Math.min(1, dt * 5); labAnt.feel = .22; labAnt.pos.set(0, labAnt.fly * (.24 + .04 * Math.sin(labAnt.t * 2.3)), 0); { const w = labCrew(); w.begin(); if (PARTS[labKind]) w.add(labAnt); w.end(); } { const e = extra.get(labKind); if (e?.crew) { e.crew.begin(); e.crew.add(labAnt); e.crew.end(); } else if (e?.foe) showcase(labKind, e.foe, labAnt.t, e.scale, labAnt.fly); } if (labKind === 'k_larva') labBrood.k_larva.rotation.y = Math.sin(labAnt.t * 1.3) * .12;
    const b = rig.box || free(), need = Math.max(2.75 / b.w, 1.75 / b.h) * H0, d = need / 2 / Math.tan(labCam.fov * Math.PI / 360) * labZoom, cp = Math.cos(labPitch); const ly = .2 + labAnt.fly * .2; labCam.position.set(Math.sin(labYaw) * cp * d, ly + Math.sin(labPitch) * d, Math.cos(labYaw) * cp * d); labCam.lookAt(0, ly, 0); labCam.aspect = W0 / H0; labCam.setViewOffset(W0, H0, W0 / 2 - (b.x + b.w / 2), H0 / 2 - (b.y + b.h / 2), W0, H0); labCam.updateMatrixWorld(); placePins(labCam); renderer.render(lab, labCam);
  } else { stage.frame(W0, H0, rig.box || free()); stage.step(dt); learn.place(); renderer.render(stage.scene, stage.cam); }
}
new MutationObserver(() => { if (['letters', 'blend', 'tone', 'story', 'song'].includes(mode)) requestAnimationFrame(aim); }).observe($('#screen'), { childList: true, subtree: true });

// ---------- Mở app ----------
if (location.hash !== '#test') renderer.setAnimationLoop(null);
step(75); lights(); await Promise.all([compile(world, cam), ready2, settled()]); step(90); if (!thumbs.sunflower) await shots([...foodShots(), ...foeShots()]); lang(state.lang); tray(); soundBtn(); castes(); $('#seedn').textContent = state.seeds; $('#count').textContent = colony.ants.length;
for (const [k, i] of [['#tidy', 'broom'], ['#scent', 'scent'], ['#enemy', 'hornet'], ['#adult', 'people'], ['#close', 'x']]) $(k).innerHTML = ico(i); $('#unfollow').prepend(el('i', '', ico('back')));
$('#nav').hidden = $('#tray').hidden = $('#tools').hidden = true; mode = 'feed'; rig.gyaw = .3; resize(); rig.box = { x: 0, y: 0, w: W0, h: H0 }; Object.assign(rig, { x: 0, y: 11, z: -6, d: 100, yaw: -.35, pitch: .3 }); 
for (let i = 0; i < 260; i++) colony.step(.05); addEventListener('resize', resize);
shadowDue = true; tick(0);
requestAnimationFrame(frame); if (location.hash !== '#khay') setTimeout(warm, 1500);
const btn = $('#play'), open = () => { if (started) return; A.unlock(); started = true; document.body.classList.add('in'); $('#start').remove(); $('#nav').hidden = false; app.told.feed = 1; go('feed'); const w = app.langs(); A.say(w.flatMap(l => [`${l}_say_welcome`, 150]).concat(w.flatMap(l => [`${l}_say_feed`, 150]))); hint = 14; };
// Khu vườn vẽ xong là vào chơi được, không chờ giọng đọc: câu nào chưa về thì chờ riêng câu đó.
btn.disabled = false; btn.onclick = open; $('#load').hidden = true; try { sessionStorage.removeItem('again'); } catch { /* máy chặn lưu */ }
voices.catch(() => { const l = $('#load'); if (l) { l.hidden = false; l.textContent = 'Chưa tải được giọng đọc. Bé vào chơi trước được, app sẽ tự thử lại khi cần đọc.'; } });
for (const k of [1, 2]) new Image().src = `img/words-${k}.webp`; keep(); // hai tờ tranh của các nút màn chơi
store.connect(state.savedAt, v => { Object.assign(state, { seen: v.seen || {}, seeds: v.seeds || 0 }); $('#seedn').textContent = state.seeds; if (!started && v.colony?.ants) { while (colony.ants.length < Math.min(60, v.colony.ants)) colony.spawn('worker'); if (v.colony.honey) colony.honey = v.colony.honey; if (v.colony.pollens?.length) colony.pollens = v.colony.pollens.slice(); colony.drawStores(); colony.born = v.colony.born || 0; $('#count').textContent = colony.ants.length; } });
window.__app = { sheet, colony, go, tick, rig, learn, stage, state, A, tapAt, choose, set follow(a) { follow = a; $('#follow').hidden = false; }, setKind, hold: () => hold, cam, gl: renderer, world, lab, gov, setQ, watch, gfx, q: () => q };
