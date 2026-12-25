// Hành vi đàn ong. Ong trinh sát bay quanh vườn tìm hoa; tìm được thì hút mật hoặc lấy phấn, bay về, mớm mật cho bạn,
// rồi nhảy múa để chỉ đường. Bạn xem múa xong thì bay đúng tới chỗ hoa đó. Trong tổ, chúa đẻ trứng, ong thợ chăm em bé.
import * as THREE from '../lib/three.module.min.js';
import { BeeCrew, newBee, STRIDE, CASTE, eggGeo, larvaGeo, pupaGeo } from './bee.js';
import { ROOMS, CELLS, ground, DOOR, WALL, SUN, NEST, inComb, bulge } from './world.js';
import { makeFood, isPlant, FACTOR, SIZES, PHYS, shape, wrinkle, pierce, flatten, freeFood } from './foods.js';
import { poly, disc, edge, overlap } from './body.js';
import { FOODS } from './data.js';
import { Foes } from './foes.js';

const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)], wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), BY = Object.fromEntries(FOODS.map(f => [f.id, f]));
export const MAX_ANTS = 72;
const BOARD = 1.56, EXIT = 3.05, HONEY = CELLS.filter(c => c.kind === 'honey'), POLLEN = CELLS.filter(c => c.kind === 'pollen').sort((a, b) => a.r - b.r), BROOD = CELLS.filter(c => c.kind === 'brood').sort((a, b) => a.r - b.r);
HONEY.sort((a, b) => (b.y - a.y) + (Math.abs(b.x) - Math.abs(a.x)) * .12);
const LIFE = { egg: 1400, larva: 1700, pupa: 1600 }, T = new V3(), T2 = new V3();
const FR = new THREE.Frustum(), PM = new THREE.Matrix4(), SP = new THREE.Sphere();
const isIn = a => a.layer === 'nest';

export class Colony {
  constructor(scene, world, save, on) {
    this.scene = scene; this.world = world; this.on = on; this.foods = []; this.bits = []; this.time = 0; this.speed = 1; this.showTrail = true; this.uid = 1; this.ants = [];
    this.crew = new BeeCrew(scene, MAX_ANTS + 4); this.far = new BeeCrew(scene, MAX_ANTS + 4, { seg: 7 }); this.honey = Math.min(HONEY.length, save.honey ?? Math.round(HONEY.length * .42)); this.pollens = save.pollens || Array.from({ length: Math.round(POLLEN.length * .45) }, () => pick([0xf2b51d, 0xe98a1c, 0xf7d64a, 0xd9682a, 0xe9c98a]));
    this.born = save.born || 0; this.threat = save.threat || 0; this.brood = []; this.used = new Set(); this.eatT = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new V3(); this.sc = new V3(); this.cc = new THREE.Color(); this.e = new THREE.Euler();
    const q = this.queen = this.spawn('queen'); q.x = 1; q.y = 11.5; q.layT = 5; const n = Math.max(40, Math.min(MAX_ANTS - 1, save.ants || 46)); for (let i = 1; i < n; i++) this.spawn(i <= 3 ? 'drone' : 'worker');
    if (save.brood) for (const [k, t] of save.brood) this.addBrood(k, t); else { for (let i = 0; i < 95; i++) this.addBrood('pupa', rnd(0, 1580)); for (let i = 0; i < 48; i++) this.addBrood('larva', rnd(1690)); for (let i = 0; i < 42; i++) this.addBrood('egg', rnd(1390)); }
    const add = (g, n, m) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.receiveShadow = true; scene.add(o); return o; };
    const baby = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .6, clearcoatRoughness: .2 }); this.babies = { egg: add(eggGeo(8), 260, baby()), larva: add(larvaGeo(10), 260, baby()), pupa: add(pupaGeo(10), 260, baby()) };
    this.trail = add(new THREE.SphereGeometry(.085, 10, 8), 700, new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false })); this.trail.receiveShadow = false;
    this.bitM = add(new THREE.DodecahedronGeometry(1, 0), 220, new THREE.MeshStandardMaterial({ roughness: .7 })); this.bitM.castShadow = true;
    this.rocks = world.obst.map(o => disc(o.x, o.z, o.r * .92)); this.door = disc(0, -7.6, 4.6, 20); this.foes = new Foes(this, scene); this.sched = 0; this.brewT = 0;
    let k = 0; for (const a of this.ants) if (a.caste === 'worker' && k < 6) { k++; this.launch(a, rnd(-13, 13), rnd(2.5, 5), rnd(-3, 5)); a.patience = rnd(25, 70); a.fly = 1; }
    this.drawBrood(); this.drawStores();
  }
  toSave() { return { ants: this.ants.length, honey: this.honey, pollens: this.pollens.slice(), born: this.born, threat: this.threat, brood: this.brood.slice(0, 260).map(b => [b.k, Math.round(b.t)]) }; }
  soldiers() { return this.ants.filter(a => a.caste === 'drone').length; }
  spawn(caste) {
    const a = newBee(this.uid++, caste, caste === 'queen' ? 1.5 : 1.25 * (caste === 'worker' ? rnd(.94, 1.06) : 1)); Object.assign(a, { layer: 'nest', state: 'idle', x: 0, y: 0, z: 0, th: rnd(6.28), vel: new V3(), wait: rnd(4), ignore: {}, target: null, dive: 0, job: null });
    if (caste !== 'queen') { a.room = caste === 'drone' ? 'r_honey' : pick(['r_honey', 'r_pollen', 'r_brood', 'r_brood', 'r_brood', 'r_queen', 'r_dance', 'r_dance']);[a.x, a.y] = this.spot(a.room); } this.ants.push(a); return a;
  }
  spot(r) { if (r === 'door') return [rnd(-1.9, 1.9), EXIT]; const L = { r_honey: HONEY, r_pollen: POLLEN, r_brood: BROOD }[r]; if (L) { const c = pick(L); const q = inComb({ x: c.x, y: c.y }); return [q.x, q.y]; } const R = ROOMS[r], t = rnd(6.28), k = Math.sqrt(rnd()) * .85; return [R.x + Math.cos(t) * k * R.rx, R.y + Math.sin(t) * k * R.ry]; }
  addBrood(k, t = 0, cell) {
    if (!cell) { const from = { pupa: 0, larva: .30, egg: .52 }[k] * BROOD.length | 0; for (let i = 0; i < BROOD.length && !cell; i++) { const c = BROOD[(from + i) % BROOD.length]; if (!this.used.has(c) && Math.random() < .86) cell = c; } } if (!cell) return null;
    this.used.add(cell); const b = { k, t, x: cell.x, y: cell.y, c: cell, r: rnd(6.28), n: Math.random() }; this.brood.push(b); return b;
  }

  // ---------- Hoa và các món trong vườn ----------
  findSpot(f, x, z) {
    const others = this.foods.filter(g => g !== f && g.state !== 'held').map(g => poly(g)), cl = (v, a, b) => Math.max(a, Math.min(b, v));
    for (let i = 0; i < 460; i++) { const a = i * 2.39996, d = .42 * Math.sqrt(i), X = cl(x + Math.cos(a) * d, -19.5, 19.5), Z = cl(z + Math.sin(a) * d, -6.4, 6.9), P = poly(f, X, Z);
      if (P.some(q => q[0] < -20.8 || q[0] > 20.8 || q[1] < -7.6 || q[1] > 7.9)) continue; if (overlap(P, this.door) || this.rocks.some(q => overlap(q, P, .08)) || others.some(q => overlap(q, P, .22))) continue; return [X, Z]; } return null;
  }
  drop(id, x, z, size) {
    const d = BY[id], ph = PHYS[id], o = makeFood(id, size), pl = isPlant(id); const f = { id, d, ph, x, z, size, o, pl, s: pl ? 1 : SIZES[size] * FACTOR[id], k: 1, sp: 1, ry: pl ? 0 : rnd(6.28), y0: pl ? 0 : 9, vy: 0, vx: 0, vz: 0, w: 0, wv: 0, eaten: 0, want: 0, state: 'falling', age: 0, seen: 0, grow: pl ? 0 : 1, smell: d.smell * (.9 + size * .25), uid: Math.random(), taken: new Set() };
    if (ph.mat === 'liquid') { const g = this.foods.find(g => g.id === id && g.state === 'rest' && Math.hypot(g.x - x, g.z - z) < edge(g, 0) + .3 && g.s < 3); if (g) { freeFood(o); g.total += [6, 12, 22][size]; g.s = Math.min(3, Math.cbrt(g.s ** 3 + f.s ** 3)); g.wv -= 3; this.settle(g); this.on('land', g); return g; } }
    let at; while (!(at = this.findSpot(f, x, z))) { const old = this.foods.filter(g => g.state !== 'held').sort((a, b) => (b.scrap ? 1 : 0) - (a.scrap ? 1 : 0) || b.age - a.age)[0]; if (!old) { freeFood(o); return null; } this.remove(old); } [f.x, f.z] = at;
    f.total = pl ? Math.max(3, [14, 34, 60][size]) : [8, 16, 28][size]; o.traverse(m => { m.userData.food = f; }); this.scene.add(o); this.foods.push(f); if (this.foods.length > 9) this.remove(this.foods.find(q => q !== f && q.scrap) || this.foods.find(q => q !== f && q.state !== 'held')); this.placeFood(f); return f;
  }
  settle(f) { for (let i = 0; i < 30; i++) this.solve(); this.placeFood(f); }
  placeFood(f) {
    const y = ground(f.x, f.z), k = f.s * f.k, q = f.w, liq = f.ph.mat === 'liquid', e = .8; f.o.position.set(f.x, y + f.y0 - (f.pl ? .04 : 0), f.z);
    if (f.pl) { const g = f.grow, w = g < 1 ? 1 - Math.pow(1 - g, 3) + Math.sin(g * Math.PI) * .14 : 1; f.o.scale.set(w * (1 - q * .15), w * (1 + q * .3), w * (1 - q * .15)); f.o.rotation.set(0, f.ry, (f.lean || 0)); }
    else { this.v.set((ground(f.x - e, f.z) - ground(f.x + e, f.z)) / (2 * e), 1, (ground(f.x, f.z - e) - ground(f.x, f.z + e)) / (2 * e)).normalize(); f.o.quaternion.setFromUnitVectors(UP, this.v).multiply(this.q.setFromAxisAngle(UP, f.ry)); const kk = f.ph.dish ? f.s : k; f.o.scale.set(kk * (1 - q * .5), kk * (1 + q) * (liq && !f.ph.dish ? Math.cbrt(f.s) / f.s : 1), kk * (1 - q * .5)); if (f.ph.dish) { const w = f.o.userData.pivot.children[1]; if (w) w.scale.setScalar(Math.max(.05, f.k)); } }
    f.r = f.s * f.k * Math.max(...shape(f.id, f.size).hull.map(p => Math.hypot(p[0], p[1])));
  }
  remove(f) { if (!f || f.gone) return; f.gone = true; this.scene.remove(f.o); freeFood(f.o); this.foods.splice(this.foods.indexOf(f), 1); this.scatter(f); }
  scatter(f) { f.taken.clear(); f.want = 0; for (const a of this.ants) if (a.target === f) { a.target = null; a.sip = 0; if (a.layer === 'top' || a.layer === 'air') this.lift(a, a.belly > .4 || a.pollen > .4 ? 'home' : 'scout'); } }
  tidy() { this.foes.clearAll(); for (const f of [...this.foods]) this.remove(f); this.bits = []; }
  poke(f) { f.wv += f.ph.mat === 'liquid' ? -4 : -3; if (f.ph.skin && !f.open) { f.open = true; pierce(f, f.x + .6, f.z + .5); f.smell *= 1.5; for (const a of this.ants) delete a.ignore[f.uid]; f.said = false; this.on('crack', f); return; } if (f.pl && !f.scrap) this.dust(f, 5); if (f.ph.roll) { const a = rnd(6.28); f.vx = Math.cos(a) * 2.5; f.vz = Math.sin(a) * 2.5; } this.on('poke', f); }
  grab(f) { if (f.gone || f.state === 'falling') return false; if (f.ph.mat === 'liquid') { f.wv -= 3; this.on('poke', f); return false; } this.scatter(f); f.state = 'held'; f.hx = f.x; f.hz = f.z; f.vx = f.vz = 0; this.on('poke', f); return true; }
  carry(f, x, z) { f.hx = Math.max(-19.5, Math.min(19.5, x)); f.hz = Math.max(-6.4, Math.min(6.9, z)); }
  letGo(f, vx = 0, vz = 0) { if (f.gone || f.state !== 'held') return; const at = this.findSpot(f, f.x, f.z); if (!at) { this.remove(f); return; } [f.x, f.z] = at; const v = Math.hypot(vx, vz), k = f.ph.roll ? Math.min(1, 9 / (v || 1)) * .7 : 0; f.vx = vx * k; f.vz = vz * k; f.vy = 0; f.state = 'falling'; }
  dust(f, n) { const s = f.o.userData.seats; for (let i = 0; i < n; i++) { const p = this.seatAt(f, Math.floor(rnd(s.length))).p, a = rnd(6.28); this.bits.push({ x: p.x, z: p.z, y: p.y - ground(p.x, p.z) + .1, vx: Math.cos(a) * rnd(.3, 1), vz: Math.sin(a) * rnd(.3, 1), vy: rnd(.6, 1.8), r: rnd(.03, .06), a, c: f.d.pollen || 0xf2b51d, t: rnd(4, 7), g: 4 }); } this.trimBits(); }
  crumble(f, n) { for (let i = 0; i < n; i++) { const a = rnd(6.28), v = rnd(.6, 2.2), r = edge(f, a); this.bits.push({ x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r, y: .3, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(1, 3), r: rnd(.05, .13), a, c: f.d.color, t: rnd(18, 30) }); } this.trimBits(); }
  trimBits() { if (this.bits.length > 220) this.bits.splice(0, this.bits.length - 220); }
  stepBits(dt) { const M = this.bitM; let n = 0; for (const b of this.bits) { b.t -= dt; if (b.y > 0 || b.vy > 0) { b.vy -= (b.g || 14) * dt; b.y = Math.max(0, b.y + b.vy * dt); b.x += b.vx * dt; b.z += b.vz * dt; } const k = b.r * Math.min(1, Math.max(0, b.t) / 2); this.e.set(b.a, b.a * 3, 0); this.m.compose(this.v.set(b.x, ground(b.x, b.z) + b.y + b.r * .5, b.z), this.q.setFromEuler(this.e), this.sc.setScalar(k)); M.setMatrixAt(n, this.m); M.setColorAt(n++, this.cc.set(b.c)); } this.bits = this.bits.filter(b => b.t > 0); M.count = n; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; }
  solve() { // đẩy các món đang lấn nhau ra
    const L = this.foods.filter(f => f.state !== 'held'), P = L.map(f => poly(f)), W = L.map(f => f.ph.mat === 'liquid' || f.pl ? 0 : 1 / f.ph.m), shift = (i, x, z) => { const f = L[i]; if (Math.abs(x) + Math.abs(z) < 1e-4) return; f.x += x; f.z += z; f.moved = true; for (const p of P[i]) { p[0] += x; p[1] += z; } P[i].c = [f.x, f.z]; };
    const bounce = (f, x, z) => { const v = f.vx * x + f.vz * z; if (v < 0) { f.vx -= v * (1 + f.ph.e) * x; f.vz -= v * (1 + f.ph.e) * z; if (v < -1.5) this.on('knock', f); } };
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const o = overlap(P[i], P[j], .04); if (!o) continue; let a = W[i], b = W[j]; if (a + b === 0) a = b = 1; const t = a + b; shift(i, -o.x * o.d * a / t, -o.z * o.d * a / t); shift(j, o.x * o.d * b / t, o.z * o.d * b / t); if (a) bounce(L[i], -o.x, -o.z); if (b) bounce(L[j], o.x, o.z); }
    for (let i = 0; i < L.length; i++) { const f = L[i]; for (const q of [...this.rocks, this.door]) { const o = overlap(q, P[i], .03); if (o) { shift(i, o.x * o.d, o.z * o.d); bounce(f, o.x, o.z); } } const X = Math.max(-20, Math.min(20, f.x)), Z = Math.max(-7, Math.min(7.4, f.z)); if (X !== f.x) { shift(i, X - f.x, 0); f.vx *= -.4; } if (Z !== f.z) { shift(i, 0, Z - f.z); f.vz *= -.4; } }
  }
  stepFood(f, dt) {
    f.age += dt; if (Math.abs(f.w) + Math.abs(f.wv) > .002) { const S = f.pl ? 90 : 130, D = f.pl ? 4 : 6; f.wv += (-S * f.w - D * f.wv) * dt; f.w = Math.max(-.4, Math.min(.4, f.w + f.wv * dt)); f.moved = true; }
    if (f.state === 'held') { const k = Math.min(1, dt * 14 / Math.sqrt(f.ph.m)); f.lean = Math.max(-.35, Math.min(.35, -(f.hx - f.x) * .12)); f.x += (f.hx - f.x) * k; f.z += (f.hz - f.z) * k; f.y0 += (1.1 - f.y0) * k; this.placeFood(f); return; }
    if (f.ph.roll && f.state === 'rest') { const v = Math.hypot(f.vx, f.vz); if (v > .06) { f.x += f.vx * dt; f.z += f.vz * dt; const q = Math.exp(-dt * f.ph.roll); f.vx *= q; f.vz *= q; const R = shape(f.id).cy * f.s || .5, ax = new V3(f.vz, 0, -f.vx).normalize().applyAxisAngle(UP, -f.ry); f.o.userData.pivot.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, v * dt / R)); f.moved = true; } else f.vx = f.vz = 0; }
    if (f.fruiting !== undefined && f.fruiting < 1) { f.fruiting = Math.min(1, f.fruiting + dt * .9); const u = f.o.userData; u.blooms.visible = f.fruiting < .5; u.fruits.visible = f.fruiting >= .5; f.wv += Math.sin(f.fruiting * 20) * .4; }
    if (f.state === 'falling') {
      f.lean = (f.lean || 0) * .8; if (f.pl && f.grow < 1) { if (!f.landed) { f.landed = true; this.on('land', f); } f.grow = Math.min(1, f.grow + dt * 1.15); if (f.grow >= 1) f.state = 'rest'; this.placeFood(f); return; }
      f.vy -= 38 * dt; f.y0 += f.vy * dt; if (f.y0 <= 0) { const hit = -f.vy; f.y0 = 0; if (hit * f.ph.e > 1.2) { f.vy = hit * f.ph.e; f.y0 = .01; } else { f.vy = 0; f.state = 'rest'; f.lean = 0; } if (hit > 4) { f.wv -= f.ph.mat === 'liquid' ? 7 : 3; if (f.ph.roll && !f.landed && !f.vx) { const a = rnd(6.28), v = f.id === 'marble' ? 4 : 1.8; f.vx = Math.cos(a) * v; f.vz = Math.sin(a) * v; } } if (!f.landed) { f.landed = true; this.on('land', f); } else if (hit > 4) this.on('knock', f); }
      this.placeFood(f); return; }
    if (!f.seen && !f.scrap && f.age > (f.scoutAt ||= 1.6)) { f.scoutAt = f.age + 4; let b = null, bd = 1e9; for (const a of this.ants) if (a.layer === 'air' && a.state === 'scout') { const d = Math.hypot(a.pos.x - f.x, a.pos.z - f.z); if (d < bd) { bd = d; b = a; } } if (b) { delete b.ignore[f.uid]; this.aim(b, f); } }
    if (f.want > 0 && (f.calm = (f.calm || 0) + dt) > 90) { f.calm = 0; f.want = Math.max(0, f.want - 2); }
  }
  // ---------- Chỗ đậu ----------
  seatAt(f, i) {
    if (f.pl) { const s = f.o.userData.seats[i], c = Math.cos(f.ry), z = Math.sin(f.ry); return { p: new V3(f.x + s.p.x * c + s.p.z * z, f.o.position.y + s.p.y, f.z + s.p.z * c - s.p.x * z), n: new V3(s.n.x * c + s.n.z * z, s.n.y, s.n.z * c - s.n.x * z), th: i * 1.7 }; }
    const g = i / 9 * 6.283 + .4, far = f.d.kind === 'avoid' || f.d.kind === 'ignore' ? 1.1 : 0, dish = f.ph.dish, R = edge(f, g) * (dish ? .86 : 1) + (dish ? .30 : .60) + far, x = f.x + Math.cos(g) * R, z = f.z + Math.sin(g) * R; return { p: new V3(x, ground(x, z) + (dish ? .13 * f.s : 0) + .02, z), n: new V3(0, 1, 0), th: g + Math.PI };
  }
  aim(a, f) { // chọn một chỗ còn trống trên món f rồi bay tới
    const n = f.pl ? f.o.userData.seats.length : 9, L = []; for (let i = 0; i < n; i++) if (!f.taken.has(i)) L.push(i); if (a.si !== undefined && a.target) a.target.taken.delete(a.si); if (!L.length) { a.target = null; a.si = undefined; a.state = 'scout'; a.goal = null; return false; }
    let b = L[0], bd = 1e9; for (const i of L) { const d = this.seatAt(f, i).p.distanceTo(a.pos) * rnd(.6, 1.4); if (d < bd && !(a.last === i && L.length > 1)) { bd = d; b = i; } } f.taken.add(b); a.si = b; a.last = b; a.target = f; a.seat = this.seatAt(f, b); a.state = 'approach'; a.layer = 'air'; a.sip = 0; return true;
  }
  leave(a) { if (a.target && a.si !== undefined) a.target.taken.delete(a.si); a.si = undefined; }
  launch(a, x, y, z) { a.layer = 'air'; a.state = 'scout'; a.pos.set(x, y, z); a.goal = null; a.job = null; }
  lift(a, state) { this.leave(a); a.layer = 'air'; a.state = state; a.goal = null; a.sip = 0; a.fan = 0; a.groom = false; a.lift = 0; a.vel.set(rnd(-.6, .6), 1.6, rnd(-.2, .8)); }

  react(a, f) {
    const k = f.d.kind, first = !f.said; f.seen++; f.said = true;
    if (k === 'avoid') { a.ignore[f.uid] = 1; if (first) this.on('dislike', f); this.lift(a, 'scout'); a.target = null; a.vel.copy(a.pos).sub(T.set(f.x, a.pos.y - 1, f.z)).setLength(5); a.goal = a.pos.clone().addScaledVector(a.vel, 1.3); this.clampGoal(a.goal); return; }
    if (k === 'ignore' || (f.ph.skin && !f.open)) { a.ignore[f.uid] = 1; if (first) this.on(k === 'ignore' ? 'ignore' : 'skin', f); this.lift(a, 'scout'); a.target = null; a.patience = Math.max(a.patience, 14); return; }
    if (first) this.on('like', f); a.state = k === 'pollen' ? 'collect' : k === 'resin' ? 'resin' : 'drink'; a.wait = k === 'nectar' ? rnd(2.4, 4) : k === 'pollen' ? rnd(2.2, 3.4) : rnd(4, 6);
  }
  took(f, a) {
    f.eaten++; if (f.pl) { f.wv -= .5; if (f.eaten >= f.total && !f.scrap) { f.scrap = true; f.want = 0; f.smell = 0; f.fruiting = 0; this.dust(f, 14); this.on('finished', f); return true; } return false; }
    const t = Math.min(1, f.eaten / f.total); if (f.ph.mat === 'liquid') f.k = Math.max(.12, Math.cbrt(1 - t)); else if (f.ph.skin) wrinkle(f, t); else if (f.id === 'watermelon' && t > .4) flatten(f, (t - .4) * 1.1); f.moved = true;
    if (f.eaten >= f.total) { this.on('finished', f); if (f.ph.mat === 'liquid') this.remove(f); else { f.scrap = true; f.want = 0; f.smell = 0; } return true; } return false;
  }
  recruit(f) { if (!f || f.gone || f.scrap) return; if (!f.want) this.on('trail', f); const cap = [5, 9, 14][f.size]; f.calm = 0; f.want = Math.min(cap, Math.max(f.want + 2, Math.ceil(cap * .6 * f.d.love))); }

  // ---------- Từng khung hình ----------
  step(dt) {
    dt = Math.min(dt, .05) * this.speed; this.time += dt; for (const f of [...this.foods]) this.stepFood(f, dt); this.solve(); for (const f of this.foods) if (f.moved && f.state !== 'falling') { f.moved = false; this.placeFood(f); } this.stepBits(dt);
    if ((this.sched -= dt) < 0) { this.sched = .5; this.schedule(); }
    for (const a of this.ants) { a.t += dt; const p = T2.copy(a.pos), w = a.layer; if (w === 'nest') this.stepNest(a, dt); else if (w === 'door') this.stepDoor(a, dt); else if (w === 'air') this.stepAir(a, dt); else this.stepTop(a, dt);
      const v = a.layer === 'air' ? 0 : Math.min(.3, a.pos.distanceTo(p)); a.phase += v / (STRIDE * a.scale * CASTE[a.caste].size); a.gait += ((v > dt * .12 && a.fly < .3 ? 1 : 0) - a.gait) * Math.min(1, dt * 9); if (a.layer !== 'air') { if (!a.keepFly) a.fly = Math.max(0, a.fly - dt * 3.4); } if (a.layer !== 'nest') { a.x = a.pos.x; a.z = a.pos.z; } }
    this.foes.step(dt); this.separate(dt); this.stepBrood(dt); this.stepTrail();
  }
  /** Con ở gần vẽ bản nhiều lông, con ở xa vẽ bản nhẹ, con ngoài khung hình thì bỏ qua. */
  draw(cam, h = 800) {
    const c = this.crew, f = this.far; c.begin(); f.begin(); let k = 0; if (cam) { FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); k = h / 2 / Math.tan(cam.fov * Math.PI / 360); }
    for (const a of this.ants) { if (!cam) { c.add(a); continue; } SP.center.copy(a.pos); SP.radius = 2.5; if (!FR.intersectsSphere(SP)) continue; const px = a.scale * k / Math.max(1, cam.position.distanceTo(a.pos)); a.fine = px > (a.fine ? 58 : 66); (a.fine ? c : f).add(a); }
    c.end(); f.end(); this.foes.draw();
  }
  schedule() {
    const out = this.ants.filter(a => !isIn(a) || a.job === 'out'), idle = this.ants.filter(a => isIn(a) && !a.job && a.caste === 'worker' && a.belly < .3 && a.pollen < .1 && ['idle', 'walk', 'nurse'].includes(a.state)); const send = (f, post) => { const a = idle.splice(Math.floor(rnd(idle.length)), 1)[0]; if (!a) return null; a.job = post ? 'guard' : 'out'; a.target = f || null; a.dive = 0; this.go(a, 'door'); return a; };
    for (const f of this.foods) { f.on = this.ants.filter(a => a.target === f).length; for (let i = 0; i < 2 && f.want > f.on && out.length < this.ants.length * .55; i++) if (send(f)) { f.on++; out.push(0); } }
    if (out.filter(a => a && a.state !== 'guard').length < 6) send(null); if (this.ants.filter(a => a.state === 'guard' || a.job === 'guard').length < 2) send(null, true);
    if (this.ants.filter(a => a.job === 'fan').length < 3) { const a = idle.find(a => a.state === 'idle'); if (a) { a.job = 'fan'; this.go(a, 'door'); a.path[0] = pick([-3.6, 3.7]) + rnd(-.7, .7); a.path[1] = 3.75; } }
  }
  go(a, room) { a.state = 'walk'; a.dest = room; a.path = this.spot(room); a.dive = 0; }
  turnTo(a, th, rate, dt) { const d = wrap(th - a.th); a.th += Math.max(-rate * dt, Math.min(rate * dt, d)); return Math.abs(d); }
  walk(a, x, y, sp, dt) { const dx = x - a.x, dy = y - a.y, L = Math.hypot(dx, dy); if (L < .22) return true; const off = this.turnTo(a, Math.atan2(dy, dx) + Math.sin(a.t * 2 + a.id) * .22 * Math.min(1, L / 2), 5, dt), v = sp * Math.max(.2, 1 - off * .6); a.x += Math.cos(a.th) * v * dt; a.y += Math.sin(a.th) * v * dt; return false; }

  // ---------- Trên bánh tổ ----------
  stepNest(a, dt) {
    a.feel = .15; a.tilt *= 1 - Math.min(1, dt * 4); a.fan = Math.max(0, a.fan - dt * 2); let dive = 0;
    if (a.caste === 'queen') return this.stepQueen(a, dt);
    switch (a.state) {
      case 'walk': if (this.walk(a, a.path[0], a.path[1], a.rush ? 5.5 : a.caste === 'drone' ? 1.2 : a.job ? 2.6 : 1.7, dt)) this.arrive(a); break;
      case 'share': { a.wait -= dt; a.feel = .9; a.sip = 1; const o = a.mate; if (a.giver) a.belly = Math.max(0, a.belly - dt * .28); else a.belly = Math.min(.8, a.belly + dt * .24); if (a.wait < 0 || !o) { a.sip = 0; a.mate = null; if (a.giver) { a.belly = 0; a.giver = false; this.after(a); } else { a.job = 'store'; this.go(a, 'r_honey'); const c = HONEY[Math.min(HONEY.length - 1, Math.floor(this.honey))]; a.path = [c.x, Math.min(19.9, c.y - .3)]; } } break; }
      case 'put': a.wait -= dt; dive = 1; if (a.wait < 0) { if (a.job === 'store') { a.belly = 0; this.gain('honey'); } else if (a.pollen > 0) { this.gain('pollen', a.pollenCol); a.pollen = 0; } a.job = null; this.after(a); } break;
      case 'dance': this.dance(a, dt); break;
      case 'watch': { a.wait -= dt; const d = a.mate; if (!d || d.state !== 'dance' || a.wait < 0) { a.state = 'idle'; a.wait = rnd(1, 3); a.mate = null; a.job = null; break; } const g = a.id * 2.4 + d.dn * .2, R = 1.35 + (a.id % 3) * .25, x = d.x0 + Math.cos(g) * R, y = d.y0 + Math.sin(g) * R; if (Math.hypot(x - a.x, y - a.y) > .4) this.walk(a, x, y, 1.9, dt); else { this.turnTo(a, Math.atan2(d.y - a.y, d.x - a.x), 5, dt); a.feel = 1; } break; }
      case 'court': { const q = this.queen, g = q.th + 1 + (a.id % 5) * 1.05, R = 1.85, x = q.x + Math.cos(g) * R, y = q.y + Math.sin(g) * R; a.wait -= dt; if (Math.hypot(x - a.x, y - a.y) > .35) this.walk(a, x, y, 1.5, dt); else { this.turnTo(a, Math.atan2(q.y - a.y, q.x - a.x), 5, dt); a.feel = .9; } if (a.wait < 0) { a.state = 'idle'; a.wait = rnd(2); a.job = null; } break; }
      case 'nurse': a.wait -= dt; dive = 1; a.lift = Math.sin(a.t * 3) * .015; if (a.wait < 0) { a.state = 'idle'; a.wait = rnd(1, 3); a.lift = 0; } break;
      case 'fan': a.wait -= dt; this.turnTo(a, Math.PI / 2, 3, dt); a.fan = Math.min(1, a.fan + dt * 4); a.tilt = -.12; if (a.wait < 0) { a.state = 'idle'; a.job = null; a.wait = 1; } break;
      default: { a.wait -= dt; a.groom = Math.sin(a.t * .6 + a.id * 2) > .75; if (a.wait < 0) { a.groom = false; if (a.belly > .35 || a.pollen > .1) { this.unload(a); break; } if (a.caste === 'drone') { this.go(a, pick(['r_honey', 'r_honey', 'r_dance'])); break; }
        const n = this.ants.filter(b => b.state === 'court').length; if (n < 5 && Math.random() < .4) { a.state = 'court'; a.job = 'court'; a.wait = rnd(15, 30); } else this.go(a, pick(['r_brood', 'r_brood', 'r_brood', 'r_pollen', 'r_honey', 'r_dance', 'r_queen'])); } }
    }
    a.dive += (dive - a.dive) * Math.min(1, dt * 3.5); this.poseNest(a);
  }
  arrive(a) {
    const d = a.dest; a.room = d; a.rush = false;
    if (a.job === 'fan') { a.state = 'fan'; a.wait = rnd(12, 24); return; } if (d === 'door') { a.layer = 'door'; a.out = true; a.p = 0; a.dx = Math.max(-2.3, Math.min(2.3, a.x)); return; }
    if (a.job === 'store' || a.job === 'pollen') { a.state = 'put'; a.wait = 1.8; return; } if (a.job === 'dance') { const f = a.find; if (!f || f.gone || f.scrap) { a.job = null; a.state = 'idle'; return; } this.startDance(a, f); return; }
    if (d === 'r_brood') { const b = this.brood.find(b => b.k !== 'pupa' && Math.hypot(b.x - a.x, b.y - a.y) < .8); if (b) { a.state = 'nurse'; a.wait = rnd(2, 4.5); a.th = Math.PI / 2; a.x = b.x; a.y = b.y - .42; return; } } a.state = 'idle'; a.wait = rnd(1.5, 6);
  }
  /** Ong đi lấy mật hoặc phấn về: mớm mật cho bạn, hoặc cất phấn vào ô. */
  unload(a) {
    if (a.pollen > .1) { if (a.resin) { a.pollen = 0; a.resin = false; this.on('stored'); this.after(a); return; } a.job = 'pollen'; this.go(a, 'r_pollen'); const c = POLLEN[Math.min(POLLEN.length - 1, this.pollens.length)]; a.path = [c.x, c.y - .3]; return; }
    let o = null, bd = 9; for (const b of this.ants) if (b !== a && isIn(b) && b.caste === 'worker' && !b.job && b.belly < .2 && b.pollen < .1 && ['idle', 'walk', 'nurse'].includes(b.state)) { const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < bd) { bd = d; o = b; } } if (!o) { a.wait = 1; a.state = 'idle'; return; }
    const g = Math.atan2(o.y - a.y, o.x - a.x); o.x = a.x + (o.x - a.x) * Math.min(1, 1.5 / bd); o.y = a.y + (o.y - a.y) * Math.min(1, 1.5 / bd); a.th = g; o.th = g + Math.PI; const L = 1.38, mx = (a.x + o.x) / 2, my = (a.y + o.y) / 2; a.x = mx - Math.cos(g) * L / 2; a.y = my - Math.sin(g) * L / 2; o.x = mx + Math.cos(g) * L / 2; o.y = my + Math.sin(g) * L / 2; for (const b of [a, o]) { b.state = 'share'; b.wait = 3.4; b.dive = 0; b.job = 'share'; } a.mate = o; o.mate = a; a.giver = true; o.giver = false;
  }
  after(a) { a.job = null; const f = a.find; if (f && !f.gone && !f.scrap && this.ants.filter(b => b.job === 'dance' || b.state === 'dance').length < 2) { a.job = 'dance'; this.go(a, 'r_dance'); a.rush = false; } else { if (f && !f.gone && !f.scrap) this.recruit(f); a.find = null; a.state = 'idle'; a.wait = rnd(1, 4); } }
  startDance(a, f) { // hướng nhảy so với chiều thẳng đứng đúng bằng hướng hoa so với mặt trời; hoa càng xa thì lắc càng lâu
    const az = Math.atan2(f.z - DOOR.z, f.x - DOOR.x), D = Math.hypot(f.z - DOOR.z, f.x - DOOR.x); a.state = 'dance'; a.da = Math.PI / 2 - (az - SUN); a.dl = .85 + Math.min(1.1, D * .055); a.x0 = a.x + Math.cos(a.da) * a.dl / 2; a.y0 = a.y + Math.sin(a.da) * a.dl / 2; a.dp = 0; a.dn = 0; a.sx = a.x; a.sy = a.y; a.crowd = [];
    let n = 4; for (const b of this.ants.filter(b => isIn(b) && b.caste === 'worker' && !b.job && ['idle', 'walk'].includes(b.state)).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))) { if (n-- <= 0) break; b.state = 'watch'; b.job = 'watch'; b.mate = a; b.wait = 26; a.crowd.push(b); } this.on('dance', f);
  }
  dance(a, dt) {
    const L = a.dl, run = L / .62, back = Math.PI * L / 2 / 1.7, c = Math.cos(a.da), s = Math.sin(a.da), side = a.dn % 2 ? 1 : -1; a.dp += dt; a.feel = .6;
    if (a.dp < run) { const k = a.dp / run, w = Math.sin(a.t * 48); a.x = a.sx + c * L * k - s * w * .045; a.y = a.sy + s * L * k + c * w * .045; a.th = a.da + w * .20; a.fan = .22; a.phase += dt * 1.5; }
    else { const u = Math.min(1, (a.dp - run) / back), g = u * Math.PI, m = Math.cos(g) * L / 2, n = Math.sin(g) * L * .42 * side; a.x = a.x0 + c * m - s * n; a.y = a.y0 + s * m + c * n; const tx = -Math.sin(g) * L / 2, ty = Math.cos(g) * L * .42 * side; a.th = Math.atan2(s * tx + c * ty, c * tx - s * ty); if (u >= 1) { a.dp = 0; a.dn++; const f = a.find; if (a.dn >= 6 || !f || f.gone || f.scrap) { a.job = null; a.find = null; a.state = 'idle'; a.wait = 2; if (f && !f.gone && !f.scrap) { this.recruit(f); for (const b of a.crowd) if (b.mate === a) { b.mate = null; b.job = 'out'; b.target = f; this.go(b, 'door'); } } } } }
  }
  stepQueen(a, dt) {
    a.feel = .15; if (a.laying > 0) { a.laying -= dt; a.tilt += (.30 - a.tilt) * Math.min(1, dt * 4); a.lift = .02; if (a.laying <= 0 && a.cell) { if (!this.used.has(a.cell)) this.addBrood('egg', 0, a.cell); a.cell = null; } } else { a.lift = 0;
      if (!a.path || this.walk(a, a.path[0], a.path[1], .8, dt)) { if (a.path && a.cell && !this.used.has(a.cell)) { a.laying = 2.4; a.path = null; } else { const L = BROOD.filter(c => !this.used.has(c) && Math.hypot(c.x - a.x, c.y - a.y) < 5 && Math.hypot(c.x - a.x, c.y - a.y) > 1.6); a.cell = L.length ? pick(L) : null; const c = a.cell || pick(BROOD), g = Math.atan2(c.y - a.y, c.x - a.x); a.path = [c.x + Math.cos(g) * .95, c.y + Math.sin(g) * .95]; } } }
    this.poseNest(a);
  }
  poseNest(a) { const d = a.dive || 0; let wave = 0; const h = this.foes.list.find(f => f.id === 'f_hornet' && f.state === 'hover'); if (h && a.caste === 'worker') { wave = Math.max(0, Math.sin(this.time * 7 - a.x * .55)) ** 4; a.fan = Math.max(a.fan, wave * .3); a.tilt = -wave * .5; } a.pos.set(a.x, a.y, WALL + (a.caste === 'queen' ? .07 : .01) - d * .12); a.fwd.set(Math.cos(a.th), Math.sin(a.th), -d * .75); a.up.set(Math.cos(a.th) * d * .6, Math.sin(a.th) * d * .6, 1).normalize();
    const k = this.world.state.k; if (k > 0) { const z = bulge(a.x, a.y) * k; a.bz = a.bz === undefined ? z : a.bz + (z - a.bz) * .12; a.pos.z += a.bz; const t = .55 * k * Math.min(1, z / 1.3), nx = a.x / NEST.r * t, ny = (a.y - NEST.y) / NEST.r * t, u = a.fwd.x * nx + a.fwd.y * ny; a.up.x += nx; a.up.y += ny; a.up.normalize(); a.fwd.z -= u; a.fwd.normalize(); } else a.bz = 0; }
  separate(dt) { const L = this.ants.filter(a => isIn(a) && !['share', 'dance', 'nurse', 'put'].includes(a.state)); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > 1.65 || Math.abs(dy) > 1.65) continue; const d = Math.hypot(dx, dy) || .01, r = a.caste === 'queen' || b.caste === 'queen' ? 1.65 : .78; if (d < r) { const p = (r - d) * Math.min(1, dt * 3), k = a.caste === 'queen' ? 0 : b.caste === 'queen' ? 1 : .5; a.x -= dx / d * p * k; a.y -= dy / d * p * k; b.x += dx / d * p * (1 - k); b.y += dy / d * p * (1 - k); } } for (const a of L) inComb(a); }

  // ---------- Qua cửa tổ ----------
  stepDoor(a, dt) { // từ bánh tổ bò xuống khe cửa rồi ra bệ đậu, hoặc ngược lại
    a.p += dt * (a.rush ? 2.2 : .85); const t = a.out ? Math.min(1, a.p) : 1 - Math.min(1, a.p), u = 1 - t, x = a.dx, z0 = WALL + bulge(x, EXIT) * this.world.state.k, P = [[EXIT, z0 + .02], [1.55, z0 + .1], [BOARD, DOOR.z - .6]], y = u * u * P[0][0] + 2 * u * t * P[1][0] + t * t * P[2][0], z = u * u * P[0][1] + 2 * u * t * P[1][1] + t * t * P[2][1], fy = 2 * u * (P[1][0] - P[0][0]) + 2 * t * (P[2][0] - P[1][0]), fz = 2 * u * (P[1][1] - P[0][1]) + 2 * t * (P[2][1] - P[1][1]);
    a.pos.set(x, y, z); a.fwd.set(0, fy, fz).normalize(); a.up.set(0, a.fwd.z, -a.fwd.y); if (!a.out) a.fwd.negate(); a.feel = .5; a.dive = 0; if (a.p < 1) return;
    if (a.out) { a.layer = 'top'; a.th = Math.PI / 2; a.seat = null; a.rush = false; a.ignore = {}; if (a.foe && !a.foe.gone && !a.foe.won) { this.lift(a, 'charge'); a.job = null; } else if (a.job === 'guard') { a.job = null; a.state = 'guard'; a.wait = rnd(40, 70); a.gx = pick([-1, 1]) * rnd(1.2, 3.4); } else { a.job = null; a.state = 'ready'; a.wait = rnd(.3, 1); a.patience = rnd(35, 80); } }
    else { a.layer = 'nest'; a.x = x; a.y = EXIT; a.th = Math.PI / 2; a.foe = null; a.job = null; a.target = null; a.state = 'walk'; a.dest = 'r_dance'; a.path = [ROOMS.r_dance.x + rnd(1, 5), rnd(4.6, 7)]; a.wait = 0; a.arr = true; }
  }

  // ---------- Bay ----------
  clampGoal(g) { g.x = Math.max(-19, Math.min(19, g.x)); g.z = Math.max(-5.6, Math.min(7, g.z)); g.y = Math.max(ground(g.x, g.z) + 1, Math.min(9, g.y)); return g; }
  flyTo(a, g, sp, dt, soft = true) {
    const p = a.pos, dx = g.x - p.x, dz = g.z - p.z, D = Math.hypot(dx, dz), y = g.y + (soft ? Math.min(2.4, D * .22) : 0), L = Math.hypot(dx, y - p.y, dz), v = Math.min(sp, L * 2.4 + .25) / (L || 1);
    T.set(dx * v + Math.sin(a.t * 2.7 + a.id) * .5 * Math.min(1, L / 3), (y - p.y) * v + Math.sin(a.t * 3.9 + a.id * 2) * .35, dz * v + Math.cos(a.t * 2.2 + a.id * 3) * .5 * Math.min(1, L / 3)); a.vel.lerp(T, Math.min(1, dt * 3.6)); p.addScaledVector(a.vel, dt); const gy = p.z < -5.5 && Math.abs(p.x) < 4.8 ? BOARD : ground(p.x, p.z); if (p.y < gy + .06) { p.y = gy + .06; a.vel.y = Math.max(0, a.vel.y); } if (p.z < -8.4) p.z = -8.4;
    const h = Math.hypot(a.vel.x, a.vel.z); if (h > .5) this.turnTo(a, Math.atan2(a.vel.z, a.vel.x), 6, dt); a.fly = Math.min(1, a.fly + dt * 4); a.fwd.set(Math.cos(a.th), Math.max(-.3, Math.min(.35, a.vel.y * .07 + .10)), Math.sin(a.th)).normalize(); T.set(0, 1, 0).addScaledVector(a.vel, .045); a.up.lerp(T.normalize(), Math.min(1, dt * 6)).normalize(); a.feel = .3; a.dive = 0; a.tilt *= 1 - Math.min(1, dt * 4); return Math.hypot(dx, g.y - p.y, dz);
  }
  stepAir(a, dt) {
    const f = a.target;
    switch (a.state) {
      case 'scout': {
        a.patience -= dt; if (!a.goal || this.flyTo(a, a.goal, 4.2, dt, false) < 1) a.goal = this.clampGoal(new V3(a.pos.x + rnd(-8, 8), rnd(1.6, 5.5), rnd(-4.5, 6.5))); if (a.patience < 0) { a.state = 'home'; a.find = null; break; } if (this.foes.list.some(q => q.pos.distanceTo(a.pos) < 3)) a.goal = this.clampGoal(a.pos.clone().multiplyScalar(-.5).setY(6));
        for (const g of this.foods) { if (g.state !== 'rest' || g.scrap || a.ignore[g.uid]) continue; const d = Math.hypot(g.x - a.pos.x, g.z - a.pos.z); if (d < g.smell && Math.random() < dt * (g.want ? .5 : g.taken.size < 2 ? 1.1 : .06)) { this.aim(a, g); break; } } break; }
      case 'approach': {
        if (!f || f.gone || f.scrap || f.state === 'held') { this.leave(a); a.target = null; a.state = a.belly > .4 || a.pollen > .4 ? 'home' : 'scout'; a.goal = null; break; }
        T2.copy(a.seat.p).addScaledVector(a.seat.n, .55); T2.y += .15; const L = this.flyTo(a, T2, 5, dt); if (f.d.kind === 'avoid' && L < 2.2) { this.react(a, f); break; } if (L < .5) this.land(a, 'inspect'); break; }
      case 'home': { const g = T2.set(a.hx ??= rnd(-2.2, 2.2), BOARD + .5, DOOR.z + .5); if (this.flyTo(a, g, a.belly > .5 || a.pollen > .5 ? 4.2 : 5, dt) < .55) { a.seat = { p: new V3(a.hx, BOARD, DOOR.z + .1), n: UP, th: -Math.PI / 2 }; a.hx = undefined; this.land(a, 'enter'); } break; }
      case 'hop': if (!f || f.gone || f.scrap || f.state === 'held' || !this.aim(a, f)) { a.state = a.belly > .2 || a.pollen > .2 ? 'home' : 'scout'; a.goal = null; } break;
      case 'held': break;
      case 'charge': { const q = a.foe; if (!q || q.gone || q.won) { a.foe = null; a.state = 'home'; a.find = null; break; } const s = this.foes.seat(q, a); if (this.flyTo(a, s.p, 7, dt, false) < .55) { a.state = 'fight'; } break; }
      case 'fight': { const q = a.foe; if (!q || q.gone || q.won) { a.foe = null; a.fan = 0; this.lift(a, 'home'); a.find = null; break; } const s = this.foes.seat(q, a), k = Math.min(1, dt * 7); a.pos.lerp(s.p, k); a.up.lerp(s.n, k).normalize(); a.fwd.lerp(s.f, k).normalize(); a.th = Math.atan2(a.fwd.z, a.fwd.x); a.fly += ((s.fly ?? 1) - a.fly) * k; a.fan = s.fan || 0; a.vel.set(0, 0, 0); a.lift = s.shake ? Math.sin(a.t * 40) * .02 : 0; this.foes.hit(q, dt); break; }
    }
  }
  land(a, next) { a.layer = 'top'; a.state = 'land'; a.next = next; a.lp = 0; a.from = a.pos.clone(); a.u0 = a.up.clone(); a.keepFly = true; }
  setFwd(a, n) { if (n.y < .62) a.fwd.set(-n.x * .3, 1, -n.z * .3); else a.fwd.set(Math.cos(a.th), 0, Math.sin(a.th)); }

  stepTop(a, dt) {
    const f = a.target, s = a.seat;
    switch (a.state) {
      case 'land': { a.lp = Math.min(1, a.lp + dt * 2.1); const k = a.lp * a.lp * (3 - 2 * a.lp); a.pos.lerpVectors(a.from, s.p, k); a.up.lerpVectors(a.u0, s.n, k).normalize(); this.turnTo(a, s.th, 6, dt); this.setFwd(a, a.up); a.fly = Math.min(a.fly, 1 - Math.max(0, a.lp - .55) / .45); if (a.lp >= 1) { a.keepFly = false; a.fly = 0; a.state = a.next; a.wait = rnd(.6, 1.1); if (f?.pl) f.wv -= .35; } break; }
      case 'ready': a.wait -= dt; a.pos.z = Math.min(DOOR.z + 1.2, a.pos.z + dt * 1.5); a.pos.y = BOARD; a.fwd.set(0, 0, 1); a.up.set(0, 1, 0); a.th = Math.PI / 2; if (a.wait < 0 && a.pos.z >= DOOR.z + 1.15) { this.lift(a, 'scout'); if (a.target && !a.target.gone && !a.target.scrap) this.aim(a, a.target); else a.target = null; } break;
      case 'enter': a.pos.z -= dt * 2; a.fwd.set(0, 0, -1); a.up.set(0, 1, 0); a.pos.y = BOARD; a.pos.x += (Math.max(-2.3, Math.min(2.3, a.pos.x)) - a.pos.x) * dt * 3; if (a.pos.z <= DOOR.z - .6) { a.layer = 'door'; a.out = false; a.p = 0; a.dx = a.pos.x; } break;
      case 'guard': { a.wait -= dt; const x = a.gx + Math.sin(a.t * .23 + a.id) * .8, dx = x - a.pos.x, dz = DOOR.z + .5 - a.pos.z, L = Math.hypot(dx, dz); a.up.set(0, 1, 0); a.pos.y = BOARD; if (L > .3) { this.turnTo(a, Math.atan2(dz, dx), 4, dt); a.pos.x += Math.cos(a.th) * dt; a.pos.z += Math.sin(a.th) * dt; } else this.turnTo(a, Math.PI / 2 + Math.sin(a.t * .5 + a.id) * .7, 2, dt); a.fwd.set(Math.cos(a.th), 0, Math.sin(a.th)); a.feel = .6; if (a.wait < 0) { a.state = 'enter'; a.find = null; } break; }
      case 'inspect': a.feel = 1; a.wait -= dt; if (!f || f.gone) { this.lift(a, 'scout'); break; } if (a.wait < 0) this.react(a, f); break;
      case 'drink': case 'collect': case 'resin': {
        if (!f || f.gone || f.scrap || f.state === 'held') { this.lift(a, a.belly > .2 || a.pollen > .2 ? 'home' : 'scout'); a.target = null; break; } a.wait -= dt; a.feel = .2; a.th += Math.sin(a.t * .8 + a.id) * dt * (f.pl ? .5 : .08); this.setFwd(a, a.up); const pl = f.pl;
        if (a.state === 'drink') { a.sip = Math.min(1, a.sip + dt * 3); a.belly = Math.min(1, a.belly + dt * (pl ? .085 : .17)); a.tilt = Math.sin(a.t * 6) * .04; if (pl && f.d.kind === 'nectar') { a.pollen = Math.min(.25, a.pollen + dt * .01); a.pollenCol = f.d.pollen || 0xf2b51d; } }
        else { a.lift = Math.abs(Math.sin(a.t * 14)) * .03; a.phase += dt * 1.2; a.gait = .7; a.pollen = Math.min(1, a.pollen + dt * .10); a.pollenCol = f.d.pollen || f.d.color; a.fan = Math.sin(a.t * 3) > .7 ? .3 : 0; if (pl && Math.random() < dt * 1.5) this.dust(f, 1); }
        if (a.wait < 0) { a.lift = 0; a.fan = 0; a.resin = f.d.kind === 'resin'; const full = a.belly > .92 || a.pollen > .92 || (!pl && a.belly + a.pollen > .7); a.find = f; const end = this.took(f, a); if (end) { if (f.gone || f.scrap) { this.lift(a, 'home'); a.target = null; a.find = null; } } else if (full) { this.lift(a, 'home'); } else if (pl) this.lift(a, 'hop'); else a.wait = 2; } break; }
      case 'held': a.keepFly = true; a.fly = .4 + .4 * Math.abs(Math.sin(a.t * 5)); a.feel = 1; break;
    }
  }

  // ---------- Bảo vệ tổ ----------
  defend(f, n) { if (f.called) return; f.called = true; this.on('call', f); const L = this.ants.filter(a => a.caste === 'worker' && !a.foe && a.state !== 'held' && a.state !== 'share' && a.state !== 'dance' && a.layer !== 'door').sort((a, b) => (isIn(a) ? 6 + Math.hypot(a.x, a.y - EXIT) * .5 : 0) - (isIn(b) ? 6 + Math.hypot(b.x, b.y - EXIT) * .5 : 0)).slice(0, n); L.forEach((a, i) => { a.foe = f; a.slot = i; a.target && this.leave(a); a.target = null; if (isIn(a)) { a.job = 'out'; a.rush = true; a.mate = null; this.go(a, 'door'); a.rush = true; } else this.lift(a, 'charge'); a.keepFly = false; }); }
  won(f) { this.threat++; this.on('won', f); }

  // ---------- Em bé ong ----------
  stepBrood(dt) {
    if ((this.eatT += dt) > 24) { this.eatT = 0; if (this.honey > 60) this.honey--; if (this.pollens.length > 30) this.pollens.pop(); this.drawStores(); }
    for (const b of [...this.brood]) { b.t += dt; if (b.t < LIFE[b.k]) continue; if (b.k === 'pupa') { if (this.ants.length >= MAX_ANTS) { b.t = LIFE.pupa - rnd(60, 300); continue; } this.brood.splice(this.brood.indexOf(b), 1); this.used.delete(b.c); const a = this.spawn(this.soldiers() < 4 && this.born % 9 === 8 ? 'drone' : 'worker'); a.x = b.x; a.y = b.y; a.state = 'nurse'; a.wait = 3; a.dive = 1; a.tint = 0xffe9c4; a.young = 60; this.born++; this.on('born', a); } else { b.k = b.k === 'egg' ? 'larva' : 'pupa'; b.t = 0; } }
    for (const a of this.ants) if (a.young) { a.young -= dt; if (a.young <= 0) { a.young = 0; a.tint = undefined; } } if ((this.brewT -= dt) < 0) { this.brewT = .25; this.drawBrood(); }
  }
  drawBrood() {
    const B = this.babies; if (!B) return; for (const k in B) B[k].count = 0; const cap = this.world.caps; let n = 0; const z = new V3(0, 0, 1);
    for (const b of this.brood) { if (b.k === 'pupa' && b.n > .22) { if (n < cap.instanceMatrix.count) { this.m.makeTranslation(b.x, b.y, WALL + .01); cap.setMatrixAt(n, this.m); cap.setColorAt(n++, this.cc.set(0xc99a58).multiplyScalar(.85 + b.n * .3)); } continue; }
      const g = b.k === 'egg' ? .95 : b.k === 'larva' ? .50 + b.t / LIFE.larva * .62 : 1, o = B[b.k]; if (o.count >= o.instanceMatrix.count) continue;
      if (b.k === 'egg') { this.e.set(0, -.9, b.r % .8); this.q.setFromEuler(this.e); this.v.set(b.x, b.y, WALL - .42); } else if (b.k === 'larva') { this.q.setFromAxisAngle(z, b.r + Math.sin(this.time * 1.5 + b.r * 9) * .12).multiply(this.w ||= new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), Math.PI / 2)); this.v.set(b.x, b.y, WALL - .30); } else { this.q.setFromAxisAngle(new V3(0, 1, 0), -Math.PI / 2); this.v.set(b.x, b.y - .12, WALL - .42); }
      this.m.compose(this.v, this.q, this.sc.setScalar(g)); o.setMatrixAt(o.count++, this.m); }
    this.capN = n; for (const k in B) B[k].instanceMatrix.needsUpdate = true; this.drawCaps();
  }
  gain(what, col) { if (what === 'honey') this.honey = Math.min(HONEY.length, this.honey + 1); else { this.pollens.push(col); if (this.pollens.length > POLLEN.length) this.pollens.shift(); } this.drawStores(); this.on('stored'); }
  drawStores() {
    const { honey: H, pollen: P } = this.world; const n = Math.floor(this.honey); H.count = 0; const capped = Math.max(0, n - 130); this.sealed = capped;
    for (let i = capped; i < n; i++) { const c = HONEY[i], h = Math.abs(Math.sin(i * 78.2)); this.m.makeTranslation(c.x, c.y, WALL - .10 - (i > n - 25 ? (i - n + 25) * .012 : 0)); H.setMatrixAt(H.count, this.m); H.setColorAt(H.count++, this.cc.set(0xe58a0c).lerp(T3.set(0xf7b832), h)); } H.instanceMatrix.needsUpdate = true; if (H.instanceColor) H.instanceColor.needsUpdate = true;
    P.count = Math.min(POLLEN.length, this.pollens.length); for (let i = 0; i < P.count; i++) { const c = POLLEN[i]; this.m.makeTranslation(c.x, c.y, WALL - .09 - Math.abs(Math.sin(i * 12.9)) * .10); P.setMatrixAt(i, this.m); P.setColorAt(i, this.cc.set(this.pollens[i])); } P.instanceMatrix.needsUpdate = true; if (P.instanceColor) P.instanceColor.needsUpdate = true; this.drawCaps();
  }
  drawCaps() { const cap = this.world.caps; let n = this.capN || 0; for (let i = 0; i < (this.sealed || 0) && n < cap.instanceMatrix.count; i++) { const c = HONEY[i]; this.m.makeTranslation(c.x, c.y, WALL + .005); cap.setMatrixAt(n, this.m); cap.setColorAt(n++, this.cc.set(0xffe9b8).multiplyScalar(.88 + Math.abs(Math.sin(i * 3.7)) * .14)); } cap.count = n; cap.instanceMatrix.needsUpdate = true; if (cap.instanceColor) cap.instanceColor.needsUpdate = true; }
  /** Đường bay từ tổ tới chỗ hoa đang được gọi bạn tới. */
  stepTrail() {
    const M = this.trail; let n = 0; if (this.showTrail) for (const f of this.foods) { if (f.want <= 0 || f.state !== 'rest') continue; const x0 = DOOR.x, y0 = BOARD + .4, z0 = DOOR.z + 1, y1 = ground(f.x, f.z) + (f.pl ? shape(f.id, f.size).h * .9 : .6), L = Math.hypot(f.x - x0, f.z - z0), N = Math.min(60, Math.round(L * 2.2)); for (let i = 0; i < N && n < 700; i++) { const t = ((i + this.time * 1.2) % N) / N, e = Math.min(1, Math.min(t, 1 - t) * 8), s = Math.sin(t * Math.PI); this.m.compose(this.v.set(x0 + (f.x - x0) * t + Math.sin(t * 12) * .18 * s, y0 + (y1 - y0) * t + s * (1 + L * .10), z0 + (f.z - z0) * t), this.q.identity(), this.sc.setScalar(.4 + e * .6)); M.setMatrixAt(n, this.m); M.setColorAt(n++, this.cc.set(f.d.color).lerp(T3.set(0xffffff), .35)); } } M.count = n; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true;
  }
}
const T3 = new THREE.Color();
