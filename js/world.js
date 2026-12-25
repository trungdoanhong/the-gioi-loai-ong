// Khu vườn và tổ ong: vườn hoa ở phía trước, tổ ong tròn treo dưới cành cây ở phía sau. Tổ là nhiều bánh tổ tròn xếp sát nhau; bánh to nhất ở giữa là nơi đàn ong sống, các bánh phía trước mở ra khi bé xem trong tổ.
import * as THREE from '../lib/three.module.min.js';
import { merge, paint, ell, weld } from './ant.js';
import { tex, tri, photo } from './tex.js';

export const TANK = { w: 22, zb: -19.5, zf: 8.9, deep: 2.4 };
export const NEST = { y: 12, r: 10.2, d: 7 }; // tâm, bán kính, bề sâu nửa trước của tổ
export const DOOR = { x: 0, y: 1.62, z: -7.3 }; // chỗ ong đậu trên khúc gỗ, ngay dưới tổ
export const WALL = -12; // mặt bánh tổ ở giữa, nơi ong bò

// ---------- Bánh tổ ----------
export const ROOMS = {
  r_honey:  { x: 0, y: 18.2, rx: 7, ry: 2, pin: [0, 19.2] },
  r_pollen: { x: -6.9, y: 11.6, rx: 1.4, ry: 2.4, pin: [-7.3, 13.6] },
  r_brood:  { x: 0, y: 11, rx: 5.9, ry: 4.1, pin: [0, 14] },
  r_queen:  { x: 5.5, y: 4.9, rx: 1.8, ry: 1.2, pin: [6.4, 6.6] },
  r_dance:  { x: -4.1, y: 5.5, rx: 2.6, ry: 1.3, pin: [-4.3, 7.2] }
};
export const PITCH = .54; const RX = PITCH / Math.sqrt(3), DY = PITCH * .866;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
export const fbm = (x, y) => vnoise(x, y) * .55 + vnoise(x * 2.1, y * 2.1) * .28 + vnoise(x * 4.3, y * 4.3) * .17;
const BR = ROOMS.r_brood, ring = (x, y) => Math.hypot((x - BR.x) / BR.rx, (y - BR.y) / BR.ry) + (fbm(x * .5, y * .5) - .5) * .28;
const rim = a => 1 + .010 * Math.sin(a * 3 + 1) + .007 * Math.sin(a * 7 + 2) + .006 * Math.sin(a * 13); // mép bánh tổ hơi lượn
export const rho = (x, y) => Math.hypot(x, y - NEST.y);
/** Giữ con ong nằm trong bánh tổ tròn. */
export const inComb = a => { const d = rho(a.x, a.y), m = NEST.r - .85; if (d > m) { a.x *= m / d; a.y = NEST.y + (a.y - NEST.y) * m / d; } return a; };
const LAYER = [1.3, 2.6, 3.9, 5.2, 6.3].map(z => ({ z, r: NEST.r * Math.sqrt(1 - (z / NEST.d) ** 2) }));
const ball = d => NEST.d * Math.sqrt(Math.max(0, 1 - (d / NEST.r) ** 2));
/** Mặt ngoài của tổ khi đóng: cao bao nhiêu so với bánh giữa. Mỗi bánh hơi phồng theo hình cầu nên giữa hai bánh có một bậc nhỏ. */
const skin = (i, d) => LAYER[i].z + (ball(d) - LAYER[i].z) * .62;
export const bulge = (x, y) => { const d = rho(x, y); let i = -1; while (i < 4 && d < LAYER[i + 1].r - .1) i++; return i < 0 ? 0 : skin(i, d); };
/** Mỗi ô sáp: { x, y, kind } với kind là honey, pollen, brood hoặc free. */
export const CELLS = (() => {
  const L = []; let row = 0;
  for (let y = NEST.y + 10.6; y > NEST.y - 10.6; y -= DY, row++) for (let x = -10.8 + (row % 2) * PITCH / 2; x < 10.8; x += PITCH) {
    if (rho(x, y) > NEST.r * rim(Math.atan2(y - NEST.y, x)) - .2) continue;
    const r = ring(x, y), kind = r < 1 ? 'brood' : r < 1.32 && y > 6.8 ? 'pollen' : y > 15.4 + (fbm(x * .4, 9) - .5) * 1.6 - Math.max(0, Math.abs(x) - 5) * .5 ? 'honey' : 'free'; L.push({ x, y, kind, r });
  }
  return L;
})();

export function ground(x, z) { const f = Math.min(1, Math.max(0, (z + 8.6) / 3)); return (fbm(x * .16 + 9, z * .16 + 4) - .5) * 1.1 * f - .1 * (1 - f); }
export const gardenBackdrop = () => photo('garden');
/** Chỗ (x, y) trên bánh tổ là gì. */
export function placeAt(x, y) {
  if (y < 2.2) return Math.abs(x) < 5 ? 'door' : 'top'; if (rho(x, y) > NEST.r + .3) return y > 20 ? 'wood' : 'top';
  const Q = ROOMS.r_queen, D = ROOMS.r_dance; if (((x - Q.x) / Q.rx) ** 2 + ((y - Q.y) / Q.ry) ** 2 < 1.1) return 'r_queen'; if (((x - D.x) / D.rx) ** 2 + ((y - D.y) / D.ry) ** 2 < 1) return 'r_dance';
  let b = null, bd = .4; for (const c of CELLS) { const d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; b = c; } } return b ? { honey: 'r_honey', pollen: 'r_pollen', brood: 'r_brood', free: 'comb' }[b.kind] : 'comb';
}
export function studioEnv(renderer) {
  const s = new THREE.Scene(); { const t = photo('garden'); t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(2, 1); const m = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })); s.add(m); }
  const box = (x, y, z, w, h, d, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); };
  box(0, 9, 0, 8, .2, 8, 0xffffff, 7); box(-9, 5, 3, .2, 6, 6, 0xfff1d6, 6); box(9, 4, -3, .2, 4, 8, 0xd6ecff, 2.5); box(0, -6, 0, 30, .2, 30, 0x6b4a30, .7); box(0, 3, 10, 5, 3, .2, 0xffffff, 3);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}

// ---------- Hình ô sáp ----------
const hexAt = (i, r) => { const a = i * Math.PI / 3 + Math.PI / 6; return [Math.cos(a) * r, Math.sin(a) * r]; };
function cellGeo() { // ống lục giác hở miệng: vành miệng hơi tròn, thành ống, đáy
  const pos = [], colr = [], ix = [], q = (a, b, c, d, sa, sc) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...d); for (const s of [sa, sa, sc, sc]) colr.push(s, s, s); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const P = (i, r, z) => [...hexAt(i, r), z], ri = RX * .84;
  for (let i = 0; i < 6; i++) { q(P(i, RX * 1.005, -.03), P(i + 1, RX * 1.005, -.03), P(i + 1, RX * .92, .012), P(i, RX * .92, .012), .92, 1.06); q(P(i, RX * .92, .012), P(i + 1, RX * .92, .012), P(i + 1, ri, -.03), P(i, ri, -.03), 1.06, .95); q(P(i, ri, -.03), P(i + 1, ri, -.03), P(i + 1, ri * .97, -.55), P(i, ri * .97, -.55), .9, .42); q(P(i, ri * .97, -.55), P(i + 1, ri * .97, -.55), [0, 0, -.62], [0, 0, -.62], .42, .36); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function plugGeo(dome) { // mặt mật (hơi trũng) hoặc nắp sáp (hơi phồng) trong một ô
  const pos = [], ix = [], N = 12, r = RX * .86, K = 4; pos.push(0, 0, dome); for (let k = 1; k <= K; k++) for (let i = 0; i < N; i++) { const t = k / K, a = i / N * 6.2832, c = Math.abs(((a / (Math.PI / 3)) % 1) - .5) * Math.PI / 3, hex = Math.cos(Math.PI / 6) / Math.cos(Math.PI / 6 - Math.abs(Math.PI / 6 - c * 1)) || 1; pos.push(Math.cos(a) * r * t * Math.min(1, .93 + .07 * hex), Math.sin(a) * r * t * Math.min(1, .93 + .07 * hex), dome * (1 - t * t)); }
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; ix.push(0, 1 + i, 1 + j); for (let k = 0; k < K - 1; k++) { const a = 1 + k * N + i, b = 1 + k * N + j; ix.push(a, a + N, b, b, a + N, b + N); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function buildWorld(scene) {
  const W = TANK.w, zb = TANK.zb, zf = TANK.zf, c1 = new THREE.Color(), c2 = new THREE.Color();
  const topMat = tri(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97 }), tex('top'), .075, .22, true);
  // mặt vườn: đất nâu xen cỏ xanh
  const top = new THREE.PlaneGeometry(1, 1, 150, 84); top.rotateX(-Math.PI / 2);
  { const p = top.attributes.position, k = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2 * W, z = zb + (p.getZ(i) + .5) * (zf - zb); p.setXYZ(i, x, ground(x, z), z); c1.set(0x587a2c).lerp(c2.set(0x365c22), fbm(x * .35 + 40, z * .35)); const soil = Math.max(0, fbm(x * .2 + 3, z * .22 + 80) - .47) * 5; c1.lerp(c2.set(0x6e4a2c), Math.min(.8, soil)); if (z < -8.8) c1.lerp(c2.set(0x4f3b26), .6); k.set([c1.r, c1.g, c1.b], i * 3); } top.setAttribute('color', new THREE.BufferAttribute(k, 3)); top.computeVertexNormals(); }
  const topM = new THREE.Mesh(top, topMat); topM.receiveShadow = true; scene.add(topM);

  // bồn gỗ quanh vườn, mặt bàn
  const woodMat = tri(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }), tex('wood'), .06, .05), lite = tri(new THREE.MeshStandardMaterial({ color: 0xffe9c8, roughness: .6 }), tex('wood'), .085, .05), paintM = tri(new THREE.MeshStandardMaterial({ color: 0xbfe0ea, roughness: .55 }), tex('wood'), .07, .06);
  const bar = (x, y, z, w, h, d, m = woodMat, ry = 0, rz = 0, r = .09) => { const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let e = 0; for (const [v, s] of [[p.getX(i), w], [p.getY(i), h], [p.getZ(i), d]]) if (Math.abs(v) > s / 2 - 1e-4) e++; if (e < 2) { const s = [[p.getX(i), w], [p.getY(i), h], [p.getZ(i), d]].map(([v, s]) => Math.abs(v) > s / 2 - 1e-4 ? v : Math.sign(v) * (s / 2 - r)); p.setXYZ(i, ...s); } else { const s = [[p.getX(i), w], [p.getY(i), h], [p.getZ(i), d]].map(([v, s]) => Math.abs(v) > s / 2 - 1e-4 ? Math.sign(v) * (s / 2 - r * .3) : Math.sign(v) * (s / 2 - r)); p.setXYZ(i, ...s); } } g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const cz = (zb + zf) / 2, dz = zf - zb; for (const [k, y] of [[0, -.35], [1, -1.75]]) { bar(0, y, zf + .35, W * 2 + 1.6, 1.36, .7, woodMat, 0, 0, .12); for (const s of [1, -1]) bar(s * (W + .35), y, cz, .7, 1.36, dz + .7, woodMat, 0, 0, .12); void k; } bar(0, -1.05, zb - .35, W * 2 + 1.6, 2.7, .7);
  for (const s of [1, -1]) bar(s * (W + .4), -.95, zf + .42, 1.15, 3.2, 1.15, woodMat, 0, 0, .14);
  const table = new THREE.Mesh(new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2), tri(new THREE.MeshStandardMaterial({ color: 0xd8b48c, roughness: .45 }), tex('wood'), .022, .1)); table.position.y = -TANK.deep - .2; table.receiveShadow = true; scene.add(table);

  // khúc gỗ chẻ dưới tổ: mặt trên phẳng có vân tròn, chỗ ong đậu trước khi vào tổ
  const lip = new THREE.Group(); scene.add(lip);
  { const N = 120, pos = [], k = [], ix = [], cz0 = -9.35, se = a => { const c = Math.cos(a), t = Math.sin(a), q = Math.pow(Math.abs(c) ** 5 + Math.abs(t) ** 5, -.2) * (1 + .012 * Math.sin(a * 9) + .008 * Math.sin(a * 23)); return [5.2 * c * q, 3.7 * t * q]; };
    const ringAt = (f, y, col, grow = 0) => { for (let i = 0; i <= N; i++) { const a = i / N * 6.28318, [x, z] = se(a), g = 1 + grow * (.5 + fbm(a * 9 + 3, y * 2)); pos.push(x * f * g, y, cz0 + z * f * g); col(x * f, z * f, a); k.push(c1.r, c1.g, c1.b); } };
    const rings = 34, topC = f => (x, z, a) => { const w = f * 15 + fbm(x * .8, z * .8) * 1.6, l = Math.abs((w % 1) - .5) * 2; c1.set(0xb07c42).lerp(c2.set(0x74481f), Math.pow(l, 4) * .75).lerp(c2.set(0x7a4f28), Math.max(0, f - .93) * 9); void a; }, bark = (x, z, a) => { c1.set(0x6b4a30).multiplyScalar(.6 + .8 * fbm(a * 14, x + z)); };
    for (let r = 0; r <= rings; r++) ringAt(Math.max(.001, r / rings), 1.54 - (r === rings ? .06 : 0), topC(r / rings)); for (const [y, g] of [[1.42, .012], [.9, .02], [.3, .03], [-.5, .05]]) ringAt(1, y, bark, g);
    for (let r = 0; r < rings + 4; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; scene.add(o); }

  // cây: thân uốn thành cành ngang, tổ treo dưới cành
  { const limb = (pts, r0, r1, seg) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), RS = 26, g = new THREE.TubeGeometry(c, seg, 1, RS), p = g.attributes.position, o = new THREE.Vector3(), L = c.getLength();
      for (let i = 0; i <= seg; i++) { const t = i / seg; c.getPointAt(t, o); for (let j = 0; j <= RS; j++) { const n = i * (RS + 1) + j, a = j / RS * 6.28318, r = (r0 + (r1 - r0) * Math.pow(t, .8)) * (1 + .10 * Math.sin(a * 5 + Math.sin(t * L * .5) * 1.2) * Math.sin(a * 2 + 1) + .10 * (fbm(Math.cos(a) * 2 + 9, t * L * .5 + Math.sin(a) * 2) - .5)) * (1 + .55 * Math.exp(-t * L / 1.6)); p.setXYZ(n, o.x + (p.getX(n) - o.x) * r, o.y + (p.getY(n) - o.y) * r, o.z + (p.getZ(n) - o.z) * r); } }
      g.computeVertexNormals(); return paint(g, 0x7a5a40, (q, X, Y, Z) => q.multiplyScalar(.62 + .7 * fbm(X * 1.1 + Z, Y * .35 + X * .3))); };
    const cap = (x, y, z, r) => ell(x, y, z, r, r, r, 0x7a5a40, 12);
    const wood = [limb([[-16.6, -.6, -15.6], [-17, 7, -16], [-16.4, 14, -15.4], [-14.2, 20, -14], [-9, 23.2, -12.7], [0, 23.3, -12], [9, 24, -12], [17, 26.6, -12.4]], 2.1, .45, 110), limb([[-15.6, 16.5, -14.9], [-18, 21, -15.6], [-19.5, 25.5, -15], [-19.2, 29, -14.4]], 1.3, .35, 40), limb([[6, 23.7, -12], [9.5, 26.4, -13.4], [11.6, 29.4, -13.6]], .6, .2, 26), limb([[-7, 23.3, -12.4], [-6, 26.2, -14], [-3.4, 28.6, -14.6]], .7, .2, 26), cap(17, 26.6, -12.4, .45), cap(-19.2, 29, -14.4, .35)];
    const o = new THREE.Mesh(merge(wood), tri(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), tex('swatch', 6), .16, .22, true)); o.castShadow = o.receiveShadow = true; scene.add(o);
    const lf = new THREE.PlaneGeometry(1, 1, 4, 8), p = lf.attributes.position, kc = []; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, u = p.getX(i) * 2, w = .27 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .96 + .03)), .8) * (1.15 - .4 * t); p.setXYZ(i, u * w, t * 1.5, .10 * u * u - .35 * t * t); const v = 1 - .22 * (1 - Math.abs(u)); kc.push(v, v, v); } lf.setAttribute('color', new THREE.Float32BufferAttribute(kc, 3)); lf.computeVertexNormals();
    let z0 = 77; const rr = (a, b) => { z0 = (z0 * 16807) % 2147483647; return a + (b - a) * z0 / 2147483647; }, tips = [[17, 26.8, -12.4, 1.9, 60], [13, 25.7, -12.2, 1.5, 34], [11.6, 29.2, -13.6, 2, 60], [-3.4, 28.6, -14.6, 2, 60], [-19.2, 29, -14.4, 2.3, 80], [-18.6, 23.5, -15.4, 1.5, 26], [-5.8, 25.6, -13.8, 1.3, 24], [9.6, 26.4, -13.2, 1.3, 24]], n = tips.reduce((q, t) => q + t[4], 0), leaves = new THREE.InstancedMesh(lf, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide }), n), d = new THREE.Object3D(); let q = 0;
    for (const [x, y, z, r, m] of tips) for (let i = 0; i < m; i++) { d.position.set(x + rr(-r, r) * .75, y + rr(-r, r) * .55, z + rr(-r, r) * .65); d.rotation.set(rr(-.5, 1.3), rr(0, 6.28), rr(-1.6, 1.6)); d.scale.setScalar(rr(.8, 1.35)); d.updateMatrix(); leaves.setMatrixAt(q, d.matrix); leaves.setColorAt(q++, c1.set([0x4f9236, 0x68a842, 0x3c7a30, 0x86b84a][i % 4])); } leaves.castShadow = leaves.receiveShadow = true; leaves.frustumCulled = false; scene.add(leaves); }

  // bánh tổ tròn ở giữa
  const M = new THREE.Matrix4(), wax = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, side: THREE.DoubleSide });
  const comb = new THREE.InstancedMesh(cellGeo(), wax, CELLS.length); CELLS.forEach((c, i) => { M.makeTranslation(c.x, c.y, WALL - .02); comb.setMatrixAt(i, M); const n = fbm(c.x * .7 + 20, c.y * .7), old = Math.max(0, 1.15 - c.r); c1.set(0xe6a83e).lerp(c2.set(0xc07a22), n).lerp(c2.set(0x9a6228), Math.min(.75, old * 1.1)); if (c.kind === 'honey') c1.lerp(c2.set(0xffdf9a), .45); comb.setColorAt(i, c1); }); comb.receiveShadow = true; comb.frustumCulled = false; scene.add(comb);
  // mép các bánh tổ, lõi sáp phía sau, và các bánh phía trước mở ra được
  const rimM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), coreM = new THREE.MeshStandardMaterial({ color: 0x6a4218, roughness: .9 });
  const edge = (r, z, th, seed) => { const N = 150, K = 12, pos = [], k = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * 6.28318, R1 = r * rim(a + seed); for (let j = 0; j <= K; j++) { const b = -Math.PI / 2 + j / K * Math.PI, q = R1 - .45 + .45 * Math.cos(b) + .035 * Math.sin(a * 40 + j); pos.push(Math.cos(a) * q, NEST.y + Math.sin(a) * q, z + Math.sin(b) * th); c1.set(0xe2a040).lerp(c2.set(0xa8641c), fbm(a * 6 + seed, j * .4 + z)); k.push(c1.r, c1.g, c1.b); } } for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const back = [edge(NEST.r + .12, WALL - .42, .44, 0), ...LAYER.map((l, i) => edge(l.r, WALL - .5 - l.z, .46, i + 1))]; { const o = new THREE.Mesh(merge(back), rimM); o.castShadow = o.receiveShadow = true; scene.add(o); }
  { const g = new THREE.SphereGeometry(1, 60, 30, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(NEST.r * .95, NEST.r * .95, NEST.d * .98).translate(0, NEST.y, WALL - .7), o = new THREE.Mesh(g, coreM); o.castShadow = true; scene.add(o); const s = new THREE.Mesh(new THREE.CircleGeometry(NEST.r * .97, 60), coreM); s.position.set(0, NEST.y, WALL - .66); scene.add(s); }
  const peel = LAYER.map((l, i) => { const G = new THREE.Group(), next = LAYER[i + 1]?.r ?? 0, L = [], sh = .27 * (i % 2); G.position.set(0, NEST.y, WALL); let row = 0; for (let y = 10.8; y > -10.8; y -= DY, row++) for (let x = -10.8 + (row % 2) * PITCH / 2 + sh; x < 10.8; x += PITCH) { const d = Math.hypot(x, y); if (d < l.r * rim(Math.atan2(y, x) + i + 1) - .28 && d > next - .9) L.push([x, y, d]); }
    const o = new THREE.InstancedMesh(cellGeo(), wax, L.length), d3 = new THREE.Object3D(); L.forEach(([x, y, d], n) => { d3.position.set(x, y, skin(i, d)); const t = d / NEST.r * .62 * Math.min(1.1, NEST.d / NEST.r / Math.sqrt(Math.max(.12, 1 - (d / NEST.r) ** 2))); d3.lookAt(x + x / (d || 1) * t, y + y / (d || 1) * t, d3.position.z + 1); d3.updateMatrix(); o.setMatrixAt(n, d3.matrix); const f = fbm(x * .5 + i * 7, y * .5); c1.set(0xe6a43a).lerp(c2.set(0xb26c1c), f).lerp(c2.set(0xffe2a0), Math.max(0, y / 10.2 - .35) * .7); o.setColorAt(n, c1); }); o.receiveShadow = true; o.castShadow = false; o.frustumCulled = false;
    const e = new THREE.Mesh(edge(l.r, 0, .46, i + 1).translate(0, -NEST.y, l.z - .42), rimM); e.castShadow = e.receiveShadow = true;
    const N = 48, K = 8, pos = [], ix = []; for (let r = 0; r <= K; r++) for (let j = 0; j <= N; j++) { const d = Math.max(0, next - 1.2) + (l.r - .3 - Math.max(0, next - 1.2)) * r / K, a = j / N * 6.28318; pos.push(Math.cos(a) * d, Math.sin(a) * d, skin(i, d) - .6); } for (let r = 0; r < K; r++) for (let j = 0; j < N; j++) { const a = r * (N + 1) + j, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(ix); bg.computeVertexNormals(); const bm = new THREE.Mesh(bg, coreM); bm.castShadow = true;
    G.add(o, e, bm); scene.add(G); return G; });
  const inst = (g, n, m) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.receiveShadow = true; o.setColorAt(0, c1.set(0xffffff)); scene.add(o); return o; };
  const nH = CELLS.filter(c => c.kind === 'honey').length, nP = CELLS.filter(c => c.kind === 'pollen').length;
  const honey = inst(plugGeo(-.035), nH, new THREE.MeshPhysicalMaterial({ roughness: .06, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.5 })), pollen = inst(plugGeo(.05), nP, new THREE.MeshStandardMaterial({ roughness: .95 })), caps = inst(plugGeo(.075), nH + 240, tri(new THREE.MeshStandardMaterial({ roughness: .75 }), tex('swatch', 0), 1.4, .03));
  // mũ chúa: ô to như củ lạc, chúc miệng xuống, ở mép dưới bánh tổ
  { const L = []; for (const [x, y, s] of [[4.7, 3.2, 1], [5.9, 3.9, 1.1], [7, 4.8, .86]]) { const pts = [[0, .55], [.25, .52], [.37, .25], [.42, -.15], [.38, -.6], [.28, -.95], [.18, -1.12], [.12, -1.1]].map(([r, h]) => new THREE.Vector2(r * s, h * s)), g = new THREE.LatheGeometry(pts.reverse(), 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), d = 1 + .06 * Math.sin(a * 7 + Math.floor(p.getY(i) * 6) * 2) * Math.sin(p.getY(i) * 19); p.setXYZ(i, p.getX(i) * d, p.getY(i), p.getZ(i) * d); } g.computeVertexNormals(); g.translate(x, y, WALL + .30); L.push(paint(g, 0xc98a3c, (c, X, Y, Z) => c.multiplyScalar(.75 + .45 * fbm(X * 5, Y * 5 + Z * 3)))); } const o = new THREE.Mesh(merge(L), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; scene.add(o); }

  // đá, cỏ, sỏi
  const obst = []; let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, stones = [], greens = [];
  const rock = (x, z, r, hex) => { const g = weld(new THREE.IcosahedronGeometry(1, 10)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + (fbm(p.getX(i) * 1.6 + x, p.getY(i) * 1.6 + p.getZ(i) + z) - .5) * .8 + (fbm(p.getX(i) * 6 + p.getZ(i) * 2, p.getY(i) * 6 + z) - .5) * .10; p.setXYZ(i, p.getX(i) * r * n, p.getY(i) * r * .68 * n, p.getZ(i) * r * n); } g.computeVertexNormals(); g.translate(x, ground(x, z) + r * .22, z); stones.push(paint(g, hex, (c, a, b, d) => c.multiplyScalar(.8 + .4 * fbm(a * 2, b * 2 + d)))); obst.push({ x, z, r: r * 1.12 }); };
  rock(-19.4, -4.8, 1.5, 0x9a958c); rock(-20.3, -2.6, .8, 0xb6a999); rock(19.4, -5.4, 1.3, 0x8c8a86); rock(20, 5.6, .8, 0xa89c8e);
  const blade = (x, z, h, lean, a, hex) => { const g = new THREE.PlaneGeometry(1, 1, 2, 6), p = g.attributes.position, y0 = ground(x, z); for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, w = p.getX(i) * (.10 + h * .055) * (1 - t * t), b = lean * t * t; p.setXYZ(i, w * Math.cos(a) + b * Math.sin(a), t * h, -w * Math.sin(a) + b * Math.cos(a) + Math.abs(p.getX(i)) * .05); } g.computeVertexNormals(); g.translate(x, y0 - .05, z); greens.push(paint(g, hex, (c, X, Y) => c.multiplyScalar(.6 + .55 * Math.min(1, (Y - y0) / h)))); };
  const GR = [0x4a8a30, 0x639f3a, 0x3a7530, 0x78ad45];
  for (const [cx, z0, n, sp] of [[-17, -11.4, 46, 3.2], [18.6, -13, 46, 2.4], [9.5, -15, 30, 3], [-20.8, 2.5, 12, .7], [20.8, 1, 12, .7]]) for (let i = 0; i < n; i++) blade(Math.max(-21.5, Math.min(21.5, cx + (R() - .5) * sp * 2)), z0 + (R() - .5) * 4.4, 1.6 + R() * 3, .6 + R() * 1.4, R() * 6.28, GR[Math.floor(R() * 4)]);
  for (let i = 0; i < 820; i++) { const x = (R() - .5) * 43, z = -8.4 + R() * 17; if (fbm(x * .2 + 3, z * .22 + 80) > .53) continue; const n = 2 + Math.floor(R() * 3); for (let k = 0; k < n; k++) blade(x + (R() - .5) * .3, z + (R() - .5) * .3, .22 + R() * .42, .1 + R() * .25, R() * 6.28, GR[Math.floor(R() * 4)]); }
  for (let i = 0; i < 60; i++) { const x = (R() - .5) * 42, z = -7.5 + R() * 16, r = .06 + R() * .16; stones.push(ell(x, ground(x, z) + r * .4, z, r * 1.2, r * .8, r, [0xbfb2a0, 0x9b8c7b, 0xd9cbb4, 0x8b6f57][i % 4], 7)); }
  const add = (l, m, cast = true) => { const o = new THREE.Mesh(merge(l), m); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
  add(stones, tri(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), tex('top'), .22, .12, true)); add(greens, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .65, side: THREE.DoubleSide }));

  // ánh sáng
  scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x6a6038, .62)); const fill = new THREE.DirectionalLight(0xffe6c0, .5); fill.position.set(6, 12, 30); scene.add(fill);
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.35); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 24, bottom: -26, near: 5, far: 110 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  let fs = 0; const focus = (x, y, z, half) => { const h = Math.min(27, Math.max(5, half)), k = h > 22 ? 0 : 1; x *= k; y = k ? y : 7; z = k ? z : -3; const c = sun.shadow.camera; if (Math.abs(fs - h) > .4) { fs = h; Object.assign(c, { left: -h, right: h, top: h * .95, bottom: -h * .97 }); c.updateProjectionMatrix(); } const u = h / 512; x = Math.round(x / u) * u; y = Math.round(y / u) * u; z = Math.round(z / u) * u; sun.target.position.set(x, y, z); sun.position.set(x - 17, y + 32, z + 34); };
  // k: 1 là tổ đóng tròn, 0 là đã mở để nhìn vào trong. Các bánh phía trước tách ra lần lượt từ ngoài vào.
  const ins = [comb, honey, pollen, caps]; const state = { k: 1 };
  const shut = (want, dt) => { const k0 = state.k; state.k = Math.max(0, Math.min(1, state.k + (want ? 1 : -1) * dt / .9)); if (k0 === state.k && state.set) return false; state.set = true; peel.forEach((g, i) => { const q = Math.max(0, Math.min(1, state.k * 1.8 - i * .2)), e = q * q * (3 - 2 * q); g.visible = e > .02; g.scale.set(e, e, .3 + .7 * e); g.position.z = WALL + (1 - e) * (3 + i); }); for (const o of ins) o.visible = state.k < 1; return true; }; shut(true, 1);
  return { focus, shut, state, lip, ground: topM, obst, comb, honey, pollen, caps, sun };
}
export const SUN = Math.atan2(34, -17); // hướng mặt trời nhìn từ trên xuống, ong lấy làm mốc khi nhảy múa
