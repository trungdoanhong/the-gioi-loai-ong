// Khách không mời của tổ ong: ong bắp cày, nhện, đàn kiến, bướm sáp. Mỗi con có hình 3D và cách quấy phá riêng.
// Trong app không con ong nào chết: con bị bắt luôn được cứu hoặc tự vùng ra, và kẻ phá tổ thì bỏ đi.
import * as THREE from '../lib/three.module.min.js';
import { AntCrew, newAnt, STRIDE as ASTEP, merge, paint, ell, cone, tube, fuzz, segGeo } from './ant.js';
import { BeeCrew, newBee } from './bee.js';
import { makeSpecies } from './species.js';
import { ground, DOOR } from './world.js';

export const FOES = [
  { id: 'f_hornet', vi: 'ong bắp cày', en: 'hornet', color: 0xe07a1c, w: ['To, rình trước cửa tổ', 'Big, waits at the door'], f: ['Ong bắp cày to gấp mấy lần ong mật. Cả đàn ong mật vây kín lại rồi rung mình cho thật nóng, thế là ong bắp cày phải chịu thua.', 'The hornet is much bigger than a honeybee. The bees crowd around it and shiver until it gets too hot, so the hornet gives up.'], spot: ['hàm to khoẻ', 'strong jaws', [.52, .12, 0]] },
  { id: 'f_spider', vi: 'con nhện', en: 'spider', color: 0x6b5a48, w: ['Nấp trên hoa, vồ ong', 'Hides on flowers, pounces'], f: ['Nhện nấp trên bông hoa, chờ ong đậu xuống rồi vồ. Bạn bè bay tới vo ve quanh nhện để cứu ong ra.', 'The spider hides on a flower and pounces when a bee lands. Friends fly in and buzz around it to set her free.'], spot: ['tám mắt', 'eight eyes', [.44, .40, 0]] },
  { id: 'f_ants', vi: 'đàn kiến', en: 'ants', color: 0x7a3a1a, w: ['Trèo lên bệ, tìm mật', 'Climb up, look for honey'], f: ['Kiến trèo lên cửa tổ tìm mật. Ong gác quay lại, vỗ cánh thật mạnh, thổi kiến bay ra ngoài.', 'Ants climb up to find honey. Guard bees turn around, beat their wings hard and blow the ants away.'], spot: ['râu', 'antennae', [.42, .34, .1]] },
  { id: 'f_moth', vi: 'bướm sáp', en: 'wax moth', color: 0x9a8f80, w: ['Màu xám, lẻn vào tổ', 'Grey, sneaks into the hive'], f: ['Bướm sáp muốn lẻn vào tổ đẻ trứng, vì con của nó ăn sáp ong. Ong gác thấy là đuổi đi ngay.', 'The wax moth wants to lay eggs in the hive, because her babies eat beeswax. Guard bees chase her away.'], spot: ['cánh xám như vỏ cây', 'wings like tree bark', [-.35, .26, 0]] }
];
export const foeOf = Object.fromEntries(FOES.map(f => [f.id, f]));
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), BOARD = 1.56, FRONT = DOOR.z + 1.66;
const phys = o => new THREE.MeshPhysicalMaterial({ vertexColors: true, ...o });

// ---------- Chân nhiều đốt ----------
class Limbs { // mỗi đoạn chân là một ống đơn vị kéo dài từ a tới b
  constructor(parent, n, hex, rad = 8) { this.o = new THREE.InstancedMesh(segGeo([[0, .7], [.08, 1], [.5, 1.08], [.9, .82], [1, .4]], rad, hex), phys({ roughness: .45, clearcoat: .3, clearcoatRoughness: .3 }), n); this.o.frustumCulled = false; this.o.castShadow = this.o.receiveShadow = true; parent.add(this.o); this.m = new THREE.Matrix4(); this.d = new V3(); this.u = new V3(); this.w = new V3(); this.r = new V3(); }
  begin() { this.o.count = 0; }
  seg(a, b, r) { const { d, u, w, r: q, o } = this; if (o.count >= o.instanceMatrix.count) return; d.subVectors(b, a); const L = d.length() || 1e-4; d.divideScalar(L); u.set(0, 0, 1); if (Math.abs(d.z) > .9) u.set(1, 0, 0); w.crossVectors(u, d).normalize(); q.crossVectors(d, w); this.m.set(w.x * r, d.x * L, q.x * r, a.x, w.y * r, d.y * L, q.y * r, a.y, w.z * r, d.z * L, q.z * r, a.z, 0, 0, 0, 1); o.setMatrixAt(o.count++, this.m); }
  end() { this.o.instanceMatrix.needsUpdate = true; }
}
const A = new V3(), B = new V3(), K = new V3(), P = new V3(), U = new V3(), X = new V3(), Y = new V3(), Z = new V3(), M4 = new THREE.Matrix4();
function knee(a, b, l1, l2, up) { P.subVectors(b, a); let d = P.length(); P.divideScalar(d || 1); d = Math.min(d, (l1 + l2) * .985); const e = (l1 * l1 - l2 * l2 + d * d) / (2 * d), k = Math.sqrt(Math.max(0, l1 * l1 - e * e)); U.copy(up).addScaledVector(P, -up.dot(P)).normalize(); return K.copy(a).addScaledVector(P, e).addScaledVector(U, k); }
function stand(g, pos, fwd, up, s) { Y.copy(up); X.copy(fwd).addScaledVector(Y, -fwd.dot(Y)).normalize(); Z.crossVectors(X, Y); M4.makeBasis(X, Y, Z); g.quaternion.setFromRotationMatrix(M4); g.position.copy(pos); g.scale.setScalar(s); }

// ---------- Nhện nhảy ----------
class Spider {
  constructor(scene, hi) {
    const g = this.g = new THREE.Group(), S = hi ? 40 : 18, BR = 0x5b4636, L = []; scene.add(g); const wht = new THREE.Color(0xe9dcc4), dk = new THREE.Color(0x1d1511);
    const cz = ell(.17, .30, 0, .27, .165, .215, BR, S); { const p = cz.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) - .17, k = Math.max(0, x / .27); p.setY(i, p.getY(i) + k * .05); p.setZ(i, p.getZ(i) * (1 + k * .08)); } cz.computeVertexNormals(); } paint(cz, BR, (c, x, y, z) => { c.lerp(dk, .25 + .2 * Math.sin(x * 70) * Math.sin(z * 60)); if (Math.abs(Math.abs(z) - .17) < .035 && y > .24) c.lerp(wht, .75); if (x > .36 && y < .30) c.lerp(wht, .6); }); L.push(cz, ...fuzz(cz, hi ? 420 : 90, .05, hi ? .0016 : .004, x => x < .40, 0x8d745a));
    const ab = ell(-.32, .30, 0, .30, .205, .225, BR, S, .06); paint(ab, BR, (c, x, y, z) => { const t = (x + .62) / .6; c.lerp(dk, .3); if (Math.abs(z) < .045 + .02 * Math.sin(t * 25) && y > .3) c.lerp(wht, .7); if (Math.abs(((t * 4.2 + Math.abs(z) * 3) % 1) - .5) < .13 && y > .27) c.lerp(wht, .45); }); L.push(ab, ...fuzz(ab, hi ? 520 : 110, .055, hi ? .0016 : .004, null, 0x9a8063)); L.push(ell(-.03, .28, 0, .06, .05, .05, 0x2a1d16, 12));
    for (const s of [1, -1]) { const eye = (x, y, z, r) => { L.push(ell(x, y, z * s, r * .8, r, r, 0x050506, hi ? 26 : 12)); L.push(ell(x + r * .62, y + r * .35, z * s - r * .1, r * .2, r * .22, r * .22, 0xbfd4e6, 8)); }; eye(.415, .345, .070, .070); eye(.385, .365, .165, .042); eye(.27, .435, .165, .020); eye(.16, .435, .175, .036); L.push(ell(.40, .20, s * .06, .045, .085, .045, 0x3c2a1e, 14), cone([.42, .13, s * .05], [.43, .06, s * .025], .014, 0x0c0705, 8)); }
    this.body = new THREE.Mesh(merge(L), phys({ roughness: .55, clearcoat: .25, clearcoatRoughness: .25 })); this.body.castShadow = this.body.receiveShadow = true; g.add(this.body); this.legs = new Limbs(g, 8 * 3 + 6, 0x5b4636, hi ? 14 : 7);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 5).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 })); t.visible = false; scene.add(t); this.thread = t;
  }
  pose(o) { // o: pos, fwd, up, phase, gait, t, air (đang bay), rear (giơ chân trước), hang
    stand(this.g, o.pos, o.fwd, o.up, o.scale); const l = this.legs; l.begin(); const H = [[.30, .24, .15], [.21, .22, .18], [.10, .22, .18], [.01, .22, .15]], F = [[.70, 0, .40], [.36, 0, .66], [-.08, 0, .68], [-.46, 0, .50]], bob = Math.sin(o.t * 2.2) * .01 + (o.rear || 0) * .05; this.body.position.y = bob; this.body.rotation.z = (o.rear || 0) * .22;
    for (let i = 0; i < 8; i++) { const j = i % 4, s = i < 4 ? 1 : -1, h = H[j], f = F[j]; let q = (o.phase + ((j + (s > 0 ? 0 : 1)) % 2) * .5) % 1; if (q < 0) q += 1; let dx, dy = 0; if (q < .6) dx = .13 - .26 * q / .6; else { const k = (q - .6) / .4; dx = -.13 + .26 * k; dy = Math.sin(k * Math.PI) * .12; } dx *= o.gait; dy *= o.gait;
      if (o.air) { dx = j < 2 ? .1 : -.25; dy = j < 2 ? .28 : .05; } if (o.hang) { dx = -f[0] * .55; dy = .18 + .06 * Math.sin(o.t * 3 + i); } if (j === 0) dy += (o.rear || 0) * (.42 + .05 * Math.sin(o.t * 9 + s));
      A.set(h[0], h[1] + bob, s * h[2]); B.set(f[0] + dx, f[1] + dy + .07, s * f[2] * (o.hang ? .6 : 1) * .86); knee(A, B, .34, .32, UP); l.seg(A, K, .040); l.seg(K, B, .029); A.set(f[0] * 1.10 + dx, f[1] + dy + .005, s * f[2] * (o.hang ? .6 : 1)); l.seg(B, A, .019); }
    for (const s of [1, -1]) { A.set(.40, .22, s * .10); B.set(.53, .24 + .03 * Math.sin(o.t * 6 + s), s * .12); l.seg(A, B, .026); A.set(.57, .13 + .04 * Math.sin(o.t * 6 + s), s * .09); l.seg(B, A, .030); } l.end();
    const T = this.thread; T.visible = !!o.hang && !!o.top; if (T.visible) { T.position.copy(o.pos); T.position.y += .5; T.scale.set(1, Math.max(.1, o.top - T.position.y), 1); }
  }
  show(v) { this.g.visible = v; if (!v) this.thread.visible = false; }
}
// ---------- Ong bắp cày ----------
class Hornet { constructor(scene, hi) { this.crew = new BeeCrew(scene, 1, { seg: hi ? 40 : 14, made: makeSpecies('s_mandarin', hi ? 40 : 14) }); this.b = newBee(3, 'worker', 1); } pose(o) { const b = this.b; b.scale = o.scale; b.pos.copy(o.pos); b.fwd.copy(o.fwd); b.up.copy(o.up); b.fly = o.fly || 0; b.fan = o.fan || 0; b.t = o.t; b.phase = o.phase || 0; b.gait = o.gait || 0; b.feel = .6; b.lift = o.lift || 0; b.tint = o.tint; this.crew.begin(); this.crew.add(b); this.crew.end(); } show(v) { for (const k in this.crew.m) this.crew.m[k].visible = v; } }
// ---------- Đàn kiến ----------
class Raiders { constructor(scene, hi, n = 7) { this.crew = new AntCrew(scene, n, { seg: hi ? 44 : 12 }); } show(v) { for (const k in this.crew.m) this.crew.m[k].visible = v; } }
// ---------- Bướm sáp ----------
class Moth {
  constructor(scene, hi) {
    const g = this.g = new THREE.Group(), S = hi ? 32 : 14, L = [], BR = 0x6e6354, dk = new THREE.Color(0x54493e), ink = new THREE.Color(0x231c16); scene.add(g);
    const th = ell(.10, .20, 0, .15, .105, .115, BR, S), ab = ell(-.20, .175, 0, .27, .085, .095, 0xa89a86, S); paint(ab, 0xa89a86, (c, x) => { if (((x + .5) * 13) % 1 < .3) c.lerp(dk, .3); }); L.push(th, ab, ...fuzz(th, hi ? 700 : 90, .06, hi ? .002 : .005, null, 0xb7aa98), ...fuzz(ab, hi ? 400 : 60, .045, hi ? .002 : .005, null, 0xc4b8a4), ell(.285, .19, 0, .075, .070, .080, BR, S)); for (const s of [1, -1]) { L.push(ell(.31, .20, s * .062, .030, .036, .022, 0x14100d, 12), tube([[.32, .24, s * .03], [.46, .32, s * .12], [.62, .31, s * .22]], .008, .004, 0x5a4c3e, 12, 6), tube([[.34, .17, s * .02], [.42, .18, s * .025], [.46, .15, s * .02]], .016, .010, 0x7d7060, 8, 6)); for (const [x, u, w] of [[.18, .32, .22], [.08, .10, .30], [-.02, -.22, .26]]) L.push(tube([[x, .12, s * .07], [(x + u) / 2, .13, s * w * .7], [u, .01, s * w]], .013, .007, 0x7d7060, 10, 6)); }
    this.body = new THREE.Mesh(merge(L), phys({ roughness: .9 })); this.body.castShadow = true; g.add(this.body); this.w = [];
    const wing = (len, wid, hex, back) => { const n = hi ? 72 : 14, m = hi ? 28 : 6, pos = [], col = [], ix = [], c = new THREE.Color(); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n, v = j / m, w = wid * (back ? Math.sin(Math.PI * (.18 + t * .62)) : .22 + .78 * Math.pow(t, .7)) * (t > .9 ? 1 - (t - .9) * 3 : 1); pos.push(-t * len * (1 - (back ? 0 : v * .10)) + .0, .012 * Math.sin(v * 3.1), v * w); c.set(hex); const q = Math.pow(Math.sin(t * 21 + Math.sin(v * 9) * 1.5 + Math.sin(v * 23 + t * 9) * .5) * .5 + .5, 1.6), h = Math.abs(Math.sin(i * 91.7 + j * 47.3)), z = Math.sin(v * 13 + t * 5) * Math.sin(t * 17 - v * 6); if (!back) { c.lerp(ink, q * .55 + h * .14); if (z > .35) c.lerp(new THREE.Color(0xb5a78f), (z - .35) * .8); if (t > .93) c.lerp(ink, .35 + .4 * (Math.sin(v * 60) > 0)); if (v < .25) c.lerp(new THREE.Color(0x7a5a38), .45 * (1 - v * 4)); } else if (t > .85) c.lerp(dk, .35); col.push(c.r, c.g, c.b); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setIndex(ix); o.computeVertexNormals(); return o; }, mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide }), G = [wing(.80, .35, 0x75695a, false), wing(.58, .36, 0x9c907c, true)];
    for (const s of [1, -1]) for (const k of [0, 1]) { const o = new THREE.Mesh(G[k], mt), p = new THREE.Group(); o.castShadow = true; p.scale.z = s; p.add(o); g.add(p); p.position.set(.16 - k * .08, .275 - k * .03, s * .02); this.w.push([p, o, s, k]); }
  }
  pose(o) { stand(this.g, o.pos, o.fwd, o.up, o.scale); const f = o.fly || 0, b = Math.sin(o.t * 26) * .9; for (const [p, w, s, k] of this.w) { p.rotation.set(s * ((1 - f) * (.42 + k * .1) - f * b), 0, 0); w.rotation.y = -f * (k ? .55 : 1.15); p.scale.z = s * (k ? .5 + .5 * f : 1); } }
  show(v) { this.g.visible = v; }
}
export const makeFoe = (id, scene, hi) => new { f_hornet: Hornet, f_spider: Spider, f_ants: Raiders, f_moth: Moth }[id](scene, hi);
/** Tạo dáng đứng yên, dùng cho màn Soi và ảnh nhỏ trong khay. */
export function showcase(id, m, t, k = 1, walk = 0) {
  const o = { pos: new V3(0, 0, 0), fwd: new V3(1, 0, 0), up: UP, phase: t * .8 * walk, gait: walk, t, scale: k };
  if (id === 'f_spider') m.pose({ ...o, rear: walk ? 0 : Math.max(0, Math.sin(t * .7) - .55) }); if (id === 'f_moth') { o.fly = walk; o.pos.set(.15 * k, walk * (.25 + .05 * Math.sin(t * 3)), 0); m.pose(o); } if (id === 'f_hornet') { o.fly = walk; o.gait = 0; o.pos.y = walk * .2; m.pose(o); }
  if (id === 'f_ants') { const c = m.crew; c.begin(); const a = m.solo ||= newAnt(1, 'worker', 1); a.scale = 1.3 * k; a.t = t; a.gait = walk; a.phase = t * walk; a.feel = .22; a.pos.set(0, 0, 0); c.add(a); c.end(); }
}

// ---------- Cách quấy phá ----------
const side = x => x < 0 ? -1 : 1, W1 = new V3();
export class Foes {
  constructor(colony, scene) { this.c = colony; this.scene = scene; this.list = []; this.pool = {}; }
  model(id) { return this.pool[id] ||= makeFoe(id, this.scene, false); }
  has(id) { return this.list.find(f => f.id === id); }
  add(id, x, z) {
    if (this.has(id)) return null; const s = side(x || rnd(-1, 1)), f = { id, d: foeOf[id], t: 0, st: 0, phase: 0, gait: 0, hp: 1, max: 1, n: 0, state: 'in', m: this.model(id), pos: new V3(s * 21, 7, 2), vel: new V3(), fwd: new V3(-s, 0, 0), up: new V3(0, 1, 0), scale: 1, side: s, fly: 0, th: s < 0 ? 0 : Math.PI, won: false };
    if (id === 'f_hornet') Object.assign(f, { scale: 2.5, hp: 5.5, fly: 1 }); if (id === 'f_moth') Object.assign(f, { scale: 1.7, hp: 1.6, fly: 1, spots: 0, goal: new V3(-3.2, BOARD, DOOR.z + .4) });
    if (id === 'f_spider') { const P = this.c.foods.filter(g => g.pl && g.state === 'rest' && !g.scrap).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; f.plant = P; if (P) { const c = P.o.userData.seats, i = Math.floor(rnd(c.length)), q = this.c.seatAt(P, i); f.base = q.p.clone(); f.base.y -= .05; f.n0 = q.n; } else { x = Math.max(-16, Math.min(16, x)); z = Math.max(-4, Math.min(5, z)); f.base = new V3(x, ground(x, z), z); } Object.assign(f, { scale: 1.7, hp: 7, y: 11, state: 'drop' }); }
    if (id === 'f_ants') { const n = 6; Object.assign(f, { hp: n, state: 'march', team: Array.from({ length: n }, (_, i) => Object.assign(newAnt(90 + i, 'worker', rnd(.95, 1.15)), { x: s * (20.5 + i * .9), y: 0, z: 1.5, st: 'go', bx: s * (1.2 + i * .62), hp: 1.1 })) }); }
    f.max = f.hp; f.m.show(true); this.list.push(f); this.c.on('foe', f); return f;
  }
  drop(f) { if (f.gone) return; f.gone = true; f.m.show(false); this.list.splice(this.list.indexOf(f), 1); for (const a of this.c.ants) { if (a.held === f) this.free(a); if (a.foe === f) a.foe = null; } }
  clearAll() { for (const f of [...this.list]) this.drop(f); }
  /** Bé chạm vào: con vật giật mình, chạm nhiều lần thì bỏ đi. */
  shoo(f) { f.poked = (f.poked || 0) + 1; if (f.poked >= 3) this.beat(f, true); else f.startle = .5; }
  free(a) { a.held = null; a.keepFly = false; this.c.lift(a, 'home'); a.find = null; }
  hit(f, k) { f.hp -= k * ({ f_hornet: .09, f_spider: .5, f_ants: 0, f_moth: .35 }[f.id]); }
  beat(f, quiet) { if (f.won) return; f.won = true; f.state = 'flee'; f.st = 0; if (f.prey) { this.free(f.prey); f.prey = null; if (!quiet) this.c.on('saved', f); } if (f.team) for (const e of f.team) if (e.st !== 'blown') e.st = 'flee'; if (!quiet) this.c.won(f); }
  /** Chỗ của con ong a khi đối phó với kẻ phá tổ f: điểm, hướng lưng, hướng đầu. */
  seat(f, a) {
    const i = a.slot || 0; if (f.id === 'f_hornet') { const u = 1 - (i + .5) / 16 * 1.12, g = i * 2.39996 + f.t * .1, r = Math.sqrt(Math.max(0, 1 - u * u)), n = new V3(Math.cos(g) * r, Math.max(-.1, u), Math.sin(g) * r), p = f.pos.clone().add(W1.set(n.x * 1.05 - .15 * f.fwd.x, .22 + n.y * .62, n.z * 1.05)); return { p, n: n.normalize(), f: new V3(-n.x * n.y + .3 * Math.sin(i), r, -n.z * n.y).normalize(), fly: 0, fan: .3, shake: true }; }
    if (f.team) { const x = (i % 6 - 2.5) * 1.15; return { p: new V3(x, BOARD, DOOR.z - .15), n: UP, f: new V3(0, -.02, -1), fly: 0, fan: 1 }; }
    const g = f.t * 1.9 + i * 1.05, R = f.id === 'f_moth' ? 1.15 : 1.5, p = new V3(f.pos.x + Math.cos(g) * R, f.pos.y + .75 + .35 * Math.sin(f.t * 3 + i * 2), f.pos.z + Math.sin(g) * R); p.z = Math.max(-8.2, p.z); return { p, n: UP, f: new V3(-Math.cos(g), -.2, -Math.sin(g)), fly: 1 };
  }
  go(f, g, sp, dt) { const L = W1.subVectors(g, f.pos).length(); W1.multiplyScalar(Math.min(sp, L * 2 + .3) / (L || 1)); W1.x += Math.sin(f.t * 2.1) * .5; W1.y += Math.sin(f.t * 3.3) * .5; f.vel.lerp(W1, Math.min(1, dt * 2.6)); f.pos.addScaledVector(f.vel, dt); if (Math.hypot(f.vel.x, f.vel.z) > .5) this.face(f, Math.atan2(f.vel.z, f.vel.x), dt); return L; }
  face(f, th, dt, k = 4) { f.th += wrap(th - f.th) * Math.min(1, dt * k); f.fwd.set(Math.cos(f.th), 0, Math.sin(f.th)); }
  step(dt) { for (const f of [...this.list]) { f.t += dt; f.st += dt; f.startle = Math.max(0, (f.startle || 0) - dt); f.n = this.c.ants.filter(a => a.state === 'fight' && a.foe === f).length; this[f.id](f, dt); } }
  away(f, dt) { f.fly = Math.min(1, f.fly + dt * 3); f.up.lerp(UP, dt * 4).normalize(); f.lift = 0; f.tint = undefined; if (this.go(f, new V3(f.side * 27, 11, 4), 7, dt) < 5 || f.st > 9) this.drop(f); }
  f_hornet(f, dt) {
    if (f.state === 'flee') return this.away(f, dt);
    if (f.state === 'in') { if (this.go(f, new V3(0, 4.4, -3.6), 5, dt) < .9) { f.state = 'hover'; f.st = 0; this.c.on('alarm', f); this.c.defend(f, 16); } }
    else if (f.state === 'hover') { this.go(f, new V3(Math.sin(f.t * .9) * 2.6, 3.6 + Math.sin(f.t * 1.7) * .4, -4.2), 3, dt); this.face(f, -Math.PI / 2, dt, 6); if (f.st > 5) { f.state = 'land'; f.st = 0; f.from = f.pos.clone(); } }
    else if (f.state === 'land') { const k = Math.min(1, f.st / .8); f.pos.lerpVectors(f.from, W1.set(0, BOARD, DOOR.z + .35), k * k * (3 - 2 * k)); f.fly = 1 - k; this.face(f, -Math.PI / 2, dt, 6); if (k >= 1) { f.state = 'ball'; f.st = 0; } }
    else { f.lift = f.n ? Math.sin(f.t * 23) * .02 : 0; f.fan = f.n > 3 ? .25 + .2 * Math.sin(f.t * 5) : 0; const h = 1 - Math.max(0, f.hp) / f.max; f.tint = new THREE.Color(1, 1 - h * .45, 1 - h * .6).getHex(); this.face(f, -Math.PI / 2 + Math.sin(f.t * 2) * .3, dt); if (f.hp <= 0) this.beat(f); else if (f.st > 45) this.beat(f, true); }
  }
  f_moth(f, dt) {
    if (f.state === 'flee') return this.away(f, dt); if (f.state === 'in') { f.fly = 1; if (this.go(f, W1.clone().copy(f.goal).add(new V3(0, .3, 0)), 4, dt) < .5) { f.state = 'sit'; f.st = 0; f.pos.copy(f.goal); if (!f.spots) { this.c.on('alarm', f); this.c.defend(f, 5); } } }
    else { f.fly = Math.max(0, f.fly - dt * 3); f.pos.copy(f.goal); const x = side(-f.pos.x); f.goal.x += x * dt * .35; this.face(f, x > 0 ? 0 : Math.PI, dt); if (f.n && f.st > 2.5 && f.spots < 2) { f.spots++; f.goal = new V3(f.spots === 1 ? 3.3 : -2.5, BOARD, DOOR.z + .3); f.state = 'in'; } if (f.hp <= 0 && f.spots > 0) this.beat(f); else if (f.t > 50) this.beat(f, true); }
  }
  f_spider(f, dt) {
    const P = f.plant; f.up.set(0, 1, 0); f.rear = Math.max(0, (f.rear || 0) - dt); if (P && (P.gone || P.state === 'held') && f.state !== 'flee') this.beat(f, true); f.top = 16; f.air = 0;
    if (f.state === 'drop') { f.y = Math.max(0, f.y - dt * (f.y > 2 ? 4.6 : 2.2)); f.hang = f.y > .2; if (f.y <= 0) { f.state = 'wait'; f.st = 0; this.c.on('land', f); } }
    else if (f.state === 'wait') { f.hang = false; let b = null, bd = 3.4; for (const a of this.c.ants) if (a.layer === 'top' && a.target && a.caste === 'worker' && !a.foe) { const d = a.pos.distanceTo(f.pos); if (d < bd) { bd = d; b = a; } } if (b) { this.face(f, Math.atan2(b.pos.z - f.pos.z, b.pos.x - f.pos.x), dt, 6); if (f.st > 2.5) { f.state = 'pounce'; f.st = 0; f.aim = b; f.from = f.pos.clone(); } } else if (f.st > 30) this.beat(f, true); }
    else if (f.state === 'pounce') { const a = f.aim, k = Math.min(1, f.st / .4); f.air = 1; W1.copy(a.pos).addScaledVector(f.fwd, -.55 * f.scale); f.base.lerpVectors(f.from, W1, k); f.base.y += Math.sin(k * Math.PI) * .7; if (k >= 1) { if (a.layer === 'top' && a.target) { this.c.leave(a); a.held = f; a.state = 'held'; a.foe = null; f.prey = a; f.state = 'hold'; f.st = 0; f.base.y = Math.max(f.base.y, f.from.y - .3); this.c.on('caught', f); this.c.defend(f, 7); } else { f.state = 'wait'; f.st = 0; } } }
    else if (f.state === 'hold') { f.rear = f.n ? .7 : .1; if (f.hp <= 0) this.beat(f); else if (f.st > 26) { this.c.on('slipped', f); this.beat(f, true); } }
    else if (f.state === 'flee') { f.hang = true; f.y += dt * 4.4; if (f.y > 13) return this.drop(f); }
    f.pos.copy(f.base); f.pos.y += Math.max(0, f.y) + (f.startle ? Math.abs(Math.sin(f.startle * 12)) * .3 : 0); if (f.prey) { const a = f.prey; a.pos.copy(f.pos).addScaledVector(f.fwd, .62 * f.scale); a.pos.y += .12; a.fwd.set(-f.fwd.z, .2 * Math.sin(a.t * 9), f.fwd.x).normalize(); a.up.set(0, 1, 0); a.lift = Math.sin(a.t * 22) * .03; } f.gait = 0;
  }
  f_ants(f, dt) {
    const T = f.team.filter(e => !e.gone); if (!T.length) { if (!f.won) f.won = true; return this.drop(f); } let x = 0, y = 0, z = 0;
    for (const e of T) { e.t += dt; let sp = 0; e.lift = 0; const gx = f.side * 4.0; e.up.set(0, 1, 0);
      if (e.st === 'go') { const tx = gx, tz = FRONT + .15, dx = tx - e.x, dz = tz - e.z, L = Math.hypot(dx, dz); sp = 3; const th = Math.atan2(dz, dx) + Math.sin(e.t * 3 + e.id) * .25; e.x += Math.cos(th) * sp * dt; e.z += Math.sin(th) * sp * dt; e.fwd.set(Math.cos(th), 0, Math.sin(th)); e.y = ground(e.x, e.z); if (L < .35) { e.st = 'up'; e.x = tx; e.z = tz - .1; } }
      else if (e.st === 'up') { sp = 1.8; e.y += sp * dt; e.fwd.set(0, 1, 0); e.up.set(0, 0, 1); if (e.y > BOARD) { e.y = BOARD; e.st = 'top'; if (!f.called) { this.c.on('alarm', f); this.c.defend(f, 6); } } }
      else if (e.st === 'top') { const stop = f.n ? DOOR.z + 1.05 : DOOR.z + .5, dx = e.bx - e.x, dz = stop - e.z, L = Math.hypot(dx, dz); if (L > .15) { sp = 1.6; e.x += dx / L * sp * dt; e.z += dz / L * sp * dt; e.fwd.set(dx / L, 0, dz / L); } else { e.fwd.lerp(W1.set(0, 0, -1), dt * 5).normalize(); e.feel = 1; e.lift = Math.sin(e.t * 15) * .015; } if (f.n) { e.hp -= dt * f.n * .10 * rnd(.4, 1.6); e.x += rnd(-.3, .3) * dt; } if (e.hp <= 0) { e.st = 'blown'; e.vx = rnd(-1.5, 1.5) + f.side; e.vz = rnd(4, 6); e.vy = rnd(3, 5); f.hp--; this.c.on('fling', f); if (f.hp <= 1 && !f.won) this.beat(f); } }
      else if (e.st === 'blown') { e.vy -= 13 * dt; e.x += e.vx * dt; e.z += e.vz * dt; e.y += e.vy * dt; e.spin = (e.spin || 0) + dt * 10; e.up.set(Math.sin(e.spin), Math.cos(e.spin), 0); e.fwd.set(0, 0, 1); const g = ground(e.x, e.z); if (e.y <= g) { e.y = g; e.st = 'flee'; e.up.set(0, 1, 0); } }
      else { sp = 4.4; if (e.y > ground(e.x, e.z) + .1) { e.y -= 3 * dt; e.z += 2 * dt; } else e.y = ground(e.x, e.z); const dx = f.side * 24 - e.x, dz = 2 - e.z, L = Math.hypot(dx, dz); e.x += dx / L * sp * dt; e.z += dz / L * sp * dt; e.fwd.set(dx / L, 0, dz / L); if (Math.abs(e.x) > 21.4) { e.gone = true; continue; } }
      e.phase += sp * dt / (ASTEP * e.scale); e.gait += ((sp ? 1 : 0) - e.gait) * Math.min(1, dt * 9); e.pos.set(e.x, e.y, e.z); x += e.x; y += e.y; z += e.z; }
    f.pos.set(x / T.length, y / T.length, z / T.length); if (f.t > 70 && !f.won) this.beat(f, true);
  }
  draw() { for (const f of this.list) { if (f.team) { const c = f.m.crew; c.begin(); for (const e of f.team) if (!e.gone && Math.abs(e.x) < 21.6) c.add(e); c.end(); } else f.m.pose(f); } }
  pick(proj, x, y) { let b = null, bd = 34; for (const f of this.list) for (const p of f.team ? f.team.filter(e => !e.gone).map(e => e.pos) : [f.pos]) { const [u, v, k] = proj(p, f.team ? .5 : f.scale * .5), d = Math.hypot(u - x, v - y) - k; if (d < bd) { bd = d; b = f; } } return bd < 14 ? b : null; }
}
void cone;
