// Mô hình ong 3D dựng bằng hình học, theo giống ong mật châu Á (Apis cerana): ngực đầy lông, bụng vằn vàng nâu,
// râu gấp khúc, bốn cánh trong, chân sau dẹt có giỏ phấn. Các loài ong khác dựng từ cùng một khung, xem species.js.
// Quy ước: đầu ong hướng +X, lưng hướng +Y, bên phải +Z. Ong thợ dài khoảng 1 đơn vị.
import * as THREE from '../lib/three.module.min.js';
import { merge, paint, ell, cone, tube, sweep, fuzz, segGeo } from './ant.js';

const col = new THREE.Color(), C3 = h => new THREE.Color(h);
const mix = (c, hex, k) => c.lerp(C3(hex), Math.max(0, Math.min(1, k)));

// ---------- Vằn trên bụng ----------
// t: 0 ở chỗ nối ngực, 1 ở chóp bụng; up: 1 ở lưng, -1 ở dưới bụng
export const bands = (light, dark, { n = 6, w = .42, hair = 0, tip = .84, low = null } = {}) => (c, t, up) => {
  const u = t * n, k = u - Math.floor(u); c.set(light); mix(c, dark, k > 1 - w ? 1 : Math.max(0, (k - (1 - w) + .16) / .16));
  if (hair && k < .16) mix(c, hair, .55); if (t > tip) mix(c, dark, (t - tip) * 9); if (t < .06) mix(c, dark, .6); if (up < -.15) mix(c, low ?? light, Math.min(.75, -up));
};

// ---------- Ba kiểu ong trong một đàn ----------
export const BASE = {
  th: [.175, .150, .152], thCol: 0x4a2f16, thHair: 0xd9a95a, hairN: 1, hairLen: 1, head: 1, headCol: 0x2a1c12, faceHair: 0xcfae78, eye: 'worker', eyeCol: 0x17100d,
  ab: [.50, .148], abFlat: .94, pat: bands(0xe0942c, 0x2c1709, { hair: 0xf0d59a, low: 0xc98a45 }), abHair: .55, abHairCol: 0xe6c488, droop: .10, sting: true,
  leg: 1, legR: 1, legCol: 0x3a2412, basket: 1, wing: 1, wingCol: 0xffffff, wingOp: 1, jaw: 1, tongue: 1, shine: .35
};
export const CASTES = {
  worker: { ...BASE },
  drone: { ...BASE, th: [.205, .182, .190], thCol: 0x33241a, thHair: 0xa98a5e, head: 1.12, eye: 'drone', eyeCol: 0x2a1712, ab: [.50, .185], pat: bands(0x7a5228, 0x1c110a, { n: 6, w: .55, hair: 0xb99768 }), abHair: .9, abHairCol: 0xb08c5c, sting: false, leg: 1.12, legR: 1.15, basket: 0, wing: 1.28, jaw: .7, tongue: .5 },
  queen: { ...BASE, th: [.190, .150, .160], thCol: 0x3c2414, thHair: 0xb98a4c, hairN: .6, hairLen: .7, head: .98, ab: [.92, .150], abFlat: .95, pat: bands(0xb5682a, 0x4a2410, { n: 7, w: .30, low: 0xc07a3a }), abHair: .12, droop: .05, leg: 1.22, legR: 1.1, legCol: 0x7a4420, basket: 0, wing: 1.02 }
};
export const CASTE = { worker: { size: 1 }, drone: { size: 1.12 }, queen: { size: 1.22 } };

// ---------- Thân ----------
/** Đầu và ngực của một con ong. Trả về hình cùng các chỗ nối. */
export function beeGeo(p, seg) {
  const hi = seg > 16, lite = seg < 10, S = seg, L = [], [tx, ty, tz] = p.th, k = ty / .150, cy = .12 + ty; // ngực càng to thì càng cao khỏi mặt đất
  const thorax = ell(.055, cy, 0, tx, ty, tz, p.thCol, S + 6);
  { const q = thorax.attributes.position; for (let i = 0; i < q.count; i++) { const x = (q.getX(i) - .055) / tx, y = (q.getY(i) - cy) / ty; q.setY(i, q.getY(i) + (x > 0 ? -.022 * x * x * k : -.05 * x * x * k) + (y > .2 ? .012 * k : 0)); q.setZ(i, q.getZ(i) * (1 - .12 * Math.max(0, x))); } thorax.computeVertexNormals(); }
  paint(thorax, p.thCol, (c, x, y, z) => { if (p.thPat) p.thPat(c, (x - .055) / tx, (y - cy) / ty, z / tz); else { mix(c, p.thHair, .22 * p.hairN); c.multiplyScalar(.85 + .3 * Math.abs(Math.sin(x * 40) * Math.sin(z * 37))); } }); L.push(thorax);
  // mảnh lưng nhỏ phía sau ngực và cổ
  L.push(ell(.055 - tx * .82, cy + ty * .30, 0, tx * .26, ty * .22, tz * .52, p.thCol, hi ? 18 : 8), ell(.055 - tx * .98, cy - ty * .08, 0, .035, .040, .040, p.legCol, 8), ell(.055 + tx * .98, cy - ty * .05, 0, .045, .042, .042, p.legCol, 8));
  for (const s of [1, -1]) { L.push(ell(.075, cy + ty * .42, s * tz * .80, .036, .022, .022, p.legCol, 10)); for (const x of [.145, .055, -.035]) L.push(ell(x, cy - ty * .74, s * tz * .46, .026, .034, .024, p.legCol, hi ? 14 : 7)); }
  // đầu: nhìn từ trước như hình tam giác úp ngược, trên rộng dưới hẹp, dẹt theo chiều trước sau
  const hx = .055 + tx + .085 * p.head, hy = cy - .035, r = .128 * p.head, drone = p.eye === 'drone';
  const head = ell(0, 0, 0, r * .60, r, r * 1.02, p.headCol, S + 4);
  const shape = (x, y, z) => { const v = y / r, w = 1 - .34 * Math.max(0, -v) - .06 * Math.max(0, v), X = x * (1 - .2 * Math.max(0, -v)) + r * .10 * Math.max(0, -v), a = -.16; return [hx + X * Math.cos(a) - y * Math.sin(a), hy + X * Math.sin(a) + y * Math.cos(a), z * w]; };
  { const q = head.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, ...shape(q.getX(i), q.getY(i), q.getZ(i))); head.computeVertexNormals(); }
  const at = (u, v, w) => shape(u * r * .60, v * r, w * r * 1.02);
  paint(head, p.headCol, (c, x, y, z) => { if (p.facePat) p.facePat(c, (y - hy) / r, z / r); else if (y < hy - r * .45 && x > hx) mix(c, 0x8a5a28, .55); }); L.push(head);
  for (const s of [1, -1]) {
    const dots = (c, x, y) => { if (hi) mix(c, 0x8b7d74, .16 + .22 * Math.sin((x + y * .5) / r * 120) * Math.sin(y / r * 120)); };
    const e = drone ? ell(0, 0, 0, r * .58, r * .86, r * .50, p.eyeCol, hi ? 34 : 12) : ell(0, 0, 0, r * .40, r * .72, r * .27, p.eyeCol, hi ? 34 : 10);
    const [ex, ey, ez] = drone ? at(.02, .22, s * .50) : at(.10, .14, s * .84); e.rotateX(drone ? s * -.42 : s * .16); e.translate(ex, ey, ez); L.push(paint(e, p.eyeCol, dots)); // mắt kép
    // hàm trên, để nhào sáp và quét dọn
    const a = at(.62, -.80, s * .42), b = at(.86, -1.12, s * .34), d = at(.90, -1.24, s * .06); L.push(tube([a, b, d], .026 * p.head * p.jaw, .012 * p.head, p.jawCol ?? 0x7a4a20, hi ? 12 : 5, hi ? 10 : 5));
  }
  for (const [u, w] of [[.96, 0], [.90, .15], [.90, -.15]]) { const [x, y, z] = at(.18, u, w); L.push(ell(x, y, z, .013, .013, .013, 0x0a0706, 8)); } // ba mắt đơn
  { const [x, y] = at(.86, -.52, 0); L.push(ell(x, y, 0, r * .16, r * .20, r * .34, p.lipCol ?? 0x6b4320, hi ? 16 : 8)); }
  // lông tơ
  const hn = p.hairN, hl = p.hairLen, hw = hi ? .0013 : lite ? .0065 : .0040;
  if (hn) L.push(...fuzz(thorax, Math.round((hi ? 6200 : lite ? 80 : 230) * hn), (hi ? .046 : .036) * hl * Math.sqrt(k), hi ? .0009 : hw, p.bald ? (x, y, z) => !(y > cy + ty * .55 && Math.hypot(x - .055, z) < tz * .62) : null, p.thHair));
  if (p.hair2) L.push(...fuzz(thorax, Math.round((hi ? 2400 : 46) * hn), .056 * hl * Math.sqrt(k), hw, p.hair2.ok(tx, cy, ty), p.hair2.col));
  if (hn) L.push(...fuzz(head, Math.round((hi ? 1500 : lite ? 10 : 30) * hn), (hi ? .030 : .024) * hl, hi ? .0008 : hw * .8, (x, y, z) => Math.abs(z) < r * .62, p.faceHair));
  const ant = at(.98, .02, .20), mouth = at(.80, -1.0, 0);
  return { geo: merge(L), fit: { gaster: [.055 - tx * 1.02, cy - ty * .06], ant, mouth, hip: cy / .27, wing: [.085, cy + ty * .52, tz * .74], glen: p.ab[0], grad: p.ab[1] } };
}
/** Bụng: gốc ở chỗ nối với ngực, kéo về phía -X, mỗi đốt gối lên đốt sau. */
export function gasterGeo(p, seg) {
  const hi = seg > 16, lite = seg < 10, [len, rad] = p.ab, n = p.segs || 6, N = hi ? 84 : 26, pts = [], long = len > .7, wasp = p.shape === 'wasp', ball = p.shape === 'ball';
  for (let i = 0; i <= N; i++) { const t = i / N; let r = ball ? Math.pow(Math.sin(Math.PI * Math.pow(t, .82)), .56) : wasp ? Math.pow(Math.sin(Math.PI * Math.pow(t, .60)), .62) : long ? Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .62) : Math.pow(Math.sin(Math.PI * Math.pow(t, .66)), .62); const k = (t * n) % 1; r *= rad * (1 - .045 * (k < .14 ? 1 - k / .14 : 0)); pts.push(new THREE.Vector2(i === 0 || i === N ? .0005 : Math.max(r, .0005), t * len)); }
  const g = new THREE.LatheGeometry(pts, hi ? seg * 2 : seg + 4); g.rotateZ(Math.PI / 2);
  { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const t = -q.getX(i) / len; q.setY(i, q.getY(i) * p.abFlat - (p.droop + (p.curl || 0) * t) * t * t * len); } g.computeVertexNormals(); }
  paint(g, 0xffffff, (c, x, y, z) => { const t = -x / len, y0 = -(p.droop + (p.curl || 0) * t) * t * t * len; p.pat(c, Math.min(.999, t), (y - y0) / rad, z / rad); });
  const L = [g], h = p.abHair; if (p.sting) { const y = -(p.droop + (p.curl || 0)) * len; L.push(cone([-len * .985, y, 0], [-len - .052, y - .018, 0], .008, 0x1c0d06, 8)); }
  if (h) L.push(...fuzz(g, Math.round((hi ? 900 : lite ? 16 : 44) * h), .040 * (p.abHairLen || 1), hi ? .0010 : .0042, x => { const t = -x / len; return t > .04 && t < .94; }, p.abHairCol));
  if (p.tail) L.push(...fuzz(g, hi ? 700 : 40, .060 * (p.abHairLen || 1), hi ? .0017 : .0046, x => -x / len > .70, p.tail));
  if (p.hair3) L.push(...fuzz(g, Math.round((hi ? 260 : 30) * h), .050 * (p.abHairLen || 1), hi ? .0017 : .0046, x => p.hair3.ok(-x / len), p.hair3.col));
  return merge(L);
}

// ---------- Trứng, ấu trùng, nhộng (phóng to trong màn Soi ong) ----------
export const eggGeo = (seg = 10) => { const c = tube([[-.13, .035, 0], [-.05, .055, 0], [.05, .06, 0], [.13, .045, 0]], .034, .040, 0xfffdf4, seg, seg); return merge([c, ell(-.13, .035, 0, .034, .034, .034, 0xfffdf4, seg), ell(.13, .045, 0, .040, .040, .040, 0xfffdf4, seg)]); };
export function larvaGeo(seg = 14) { // béo tròn, cuộn hình chữ C, không chân
  const L = []; for (let i = 0; i < 13; i++) { const t = i / 12, a = -2.35 + t * 4.7, r = .075 + .055 * Math.sin(Math.PI * Math.pow(t, .8)); L.push(ell(Math.cos(a) * .20, r, Math.sin(a) * .20, r, r, r * 1.02, i === 12 ? 0xefd9a8 : 0xfbf7ea, seg)); } return merge(L);
}
export function pupaGeo(seg = 16) { // đã có hình con ong nhưng trắng ngà và nằm im, mắt sẫm dần
  const w = 0xf7eedb, L = [ell(.30, .15, 0, .075, .115, .125, w, seg), ell(.10, .16, 0, .15, .13, .13, w, seg), ell(-.06, .15, 0, .04, .05, .05, w, 8), ell(-.27, .15, 0, .23, .125, .13, 0xf3e4c6, seg)];
  for (const s of [1, -1]) { L.push(ell(.315, .165, s * .100, .040, .078, .030, 0x7a4a52, 14)); for (let k = 0; k < 3; k++) L.push(tube([[.16 - k * .08, .07, s * .08], [.20 - k * .10, .03, s * .13], [-.02 - k * .08, .025, s * .07]], .021, .011, 0xeadcc0, 9, 7)); L.push(tube([[.37, .15, s * .03], [.36, .06, s * .08], [.18, .035, s * .07]], .013, .011, 0xeadcc0, 9, 6)); const g = ell(0, 0, 0, .13, .016, .055, 0xf1e6d2, 12); g.rotateX(s * .9); g.translate(.02, .16, s * .135); L.push(g); }
  for (let i = 1; i < 6; i++) L.push(ell(-.10 - i * .065, .15, 0, .006, .128 * Math.sin(Math.PI * (.32 + i * .10)), .133 * Math.sin(Math.PI * (.32 + i * .10)), 0xe2cfa9, seg)); return merge(L);
}

// ---------- Cánh ----------
const OUT = [[0, .02], [.10, .045], [.35, .075], [.62, .085], [.84, .070], [.96, .020], [1, -.055], [.95, -.150], [.80, -.215], [.58, -.235], [.34, -.185], [.14, -.090], [0, -.03]]; // [dọc cánh, trước sau]
function wingGeo(len, wid) { // cánh nằm trong mặt XZ, gốc ở (0,0,0), vươn ra +Z, mép trước ở +X
  const n = 14, m = 5, pos = [], uv = [], ix = [], edge = (t, top) => { const L = top ? OUT.slice(0, 7) : [...OUT.slice(6)].reverse(); for (let i = 0; i < L.length - 1; i++) if (t >= L[i][0] && t <= L[i + 1][0]) { const k = (t - L[i][0]) / (L[i + 1][0] - L[i][0] || 1), s = k * k * (3 - 2 * k); return L[i][1] + (L[i + 1][1] - L[i][1]) * s; } return L[L.length - 1][1]; };
  for (let i = 0; i <= n; i++) { const t = Math.sin(i / n * Math.PI / 2), a = edge(t, true), b = edge(t, false); for (let j = 0; j <= m; j++) { const x = a + (b - a) * j / m; pos.push(x * wid / .3, Math.sin(j / m * Math.PI) * .008 * t - .012 * t * t, t * len); uv.push(t, (x + .25) / .35); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
let wingTex; function wingMap() { // màng trong hơi óng, gân nâu như cánh ong mật thật: ba ô nhỏ gần mép trước, các ô lớn phía ngoài
  if (wingTex) return wingTex; const W = 1024, H = 420, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), X = t => t * W, Y = x => H - (x + .25) / .35 * H;
  const f = g.createLinearGradient(0, 0, W, H); f.addColorStop(0, 'rgba(236,226,196,.42)'); f.addColorStop(.5, 'rgba(226,236,238,.30)'); f.addColorStop(1, 'rgba(238,226,240,.34)'); g.fillStyle = f; g.fillRect(0, 0, W, H);
  const v = (w, a, ...p) => { g.lineWidth = w; g.strokeStyle = `rgba(74,46,24,${a})`; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(p[0][0]), Y(p[0][1])); if (p.length === 2) g.lineTo(X(p[1][0]), Y(p[1][1])); else for (let i = 1; i < p.length - 1; i++) { const e = i === p.length - 2, mx = e ? p[i + 1][0] : (p[i][0] + p[i + 1][0]) / 2, my = e ? p[i + 1][1] : (p[i][1] + p[i + 1][1]) / 2; g.quadraticCurveTo(X(p[i][0]), Y(p[i][1]), X(mx), Y(my)); } g.stroke(); };
  v(15, .95, [0, .012], [.12, .036], [.36, .064], [.60, .074], [.82, .058]); v(9, .9, [0, .0], [.14, .018], [.36, .040], [.58, .050]); v(8, .85, [.05, -.03], [.25, -.06], [.46, -.075], [.62, -.12]); v(7, .8, [.02, -.045], [.20, -.115], [.36, -.165]);
  v(6, .8, [.36, .040], [.40, .0], [.43, -.07]); v(6, .8, [.56, .055], [.72, .048], [.86, .025]); v(6, .78, [.40, .0], [.55, .012], [.70, .008], [.80, -.02]); v(5, .75, [.52, .012], [.50, -.03], [.53, -.085]); v(5, .75, [.62, .010], [.63, -.04], [.68, -.115]); v(5, .72, [.74, .0], [.76, -.05], [.74, -.10]); v(5, .72, [.53, -.085], [.66, -.105], [.78, -.12], [.88, -.13]); v(5, .7, [.24, -.055], [.27, -.10], [.29, -.145]);
  wingTex = new THREE.CanvasTexture(c); wingTex.colorSpace = THREE.SRGBColorSpace; wingTex.anisotropy = 4; return wingTex;
}

// ---------- Chân, râu ----------
const beads = (n, club) => { const L = [[0, .5]]; for (let i = 0; i < n; i++) { const w = club ? .9 + i * .012 : 1 - i * .07, a = i / n, d = 1 / n; L.push([a + d * .16, w * .84], [a + d * .6, w], [a + d * .94, w * .74]); } L.push([1, .3]); return L; };
function hairy(g, n, len, hex) { const L = [g]; for (let i = 0; i < n; i++) { const y = .08 + .86 * i / n, a = i * 2.4; L.push(cone([Math.cos(a) * .8, y, Math.sin(a) * .8], [Math.cos(a) * len, y + .05, Math.sin(a) * len], .018, hex, 3)); } return merge(L); }
const HIP = [[.150, -.115, .062], [.055, -.120, .070], [-.040, -.112, .066]], FOOT = [[.40, .27], [.09, .40], [-.33, .33]], LEN = [[.23, .27], [.24, .28], [.29, .37]];
const TUCK = [[.27, .10, .085], [.10, .02, .17], [-.30, .03, .13]]; // chân co lại khi bay
const M = new THREE.Matrix4(), S = new THREE.Matrix4(), T = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3(), A = V(), B = V(), K = V(), D = V(), P = V(), U = V(), W = V(), R = V(), X = V(), Y = V(), F = V(), Q = V();

export class BeeCrew {
  constructor(scene, max, { seg = 12, shadow = true, made = null, castes = ['worker', 'drone', 'queen'] } = {}) { // made: một loài khác, dựng trong species.js
    this.max = max; this.fit = {}; this.par = {}; this.m = {}; const hi = this.hi = seg > 16, Mat = hi ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial, coat = (c, r) => hi ? { clearcoat: c, clearcoatRoughness: r } : {};
    const p0 = made || CASTES.worker, sh = p0.shine, mat = new Mat({ vertexColors: true, roughness: .62, ...coat(sh * .4, .4) }), shiny = new Mat({ vertexColors: true, roughness: Math.max(.16, .46 - sh * .3), metalness: p0.metal || 0, ...coat(sh, .22) }), legM = new Mat({ vertexColors: true, roughness: .5, ...coat(.3, .3) });
    const wingM = this.wingM = new Mat({ map: wingMap(), color: p0.wingCol, transparent: true, opacity: p0.wingOp, side: THREE.DoubleSide, depthWrite: false, roughness: .22, metalness: 0, envMapIntensity: 1.1, ...(hi ? { iridescence: .55, iridescenceIOR: 1.4 } : {}) });
    const add = (k, g, n, mt = mat, cast = shadow) => { const o = new THREE.InstancedMesh(g, mt, n); o.count = 0; o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = true; scene.add(o); this.m[k] = o; return o; };
    for (const c of made ? ['worker'] : castes) { const p = made || CASTES[c], n = c === 'worker' ? max : Math.min(max, 12), b = beeGeo(p, seg); this.fit[c] = b.fit; this.par[c] = p; add(c, b.geo, n); add(c + 'G', gasterGeo(p, seg), n, shiny); }
    const rad = hi ? 14 : seg < 10 ? 4 : 6, LC = p0.legCol, HC = p0.legHair ?? 0xb98a4c, H = (g, n, l) => hi ? hairy(g, n, l, HC) : g;
    add('femur', H(segGeo([[0, .45], [.06, .8], [.25, 1.15], [.6, 1.2], [.92, .8], [1, .62]], rad, LC), 60, 2.1), max * 6, legM);
    add('tibia', H(segGeo([[0, .62], [.08, .85], [.5, 1.05], [.85, 1.15], [.97, .85], [1, .5]], rad, LC), 80, 2.2), max * 4, legM);
    add('hind', H(segGeo([[0, .40], [.10, .75], [.45, 1.2], [.85, 1.55], [.97, 1.3], [1, .5]], rad, LC), 110, 2.2), max * 2, legM); // ống chân sau loe rộng làm giỏ
    add('tarsus', H(segGeo([[0, .5], [.05, 1.1], [.36, 1.25], [.42, .7], [.5, .75], [.56, .55], [.64, .7], [.70, .5], [.78, .65], [.84, .5], [.95, .6], [1, .25]], rad, LC), 40, 2.0), max * 6, legM);
    add('scape', segGeo([[0, .7], [.06, .5], [.14, .85], [.8, 1], [1, .7]], rad, p0.antCol ?? 0x2a1a10), max * 2, legM); add('fun', segGeo(hi ? beads(11, true) : [[0, .6], [.2, .95], [.9, 1.05], [1, .5]], rad, p0.antCol ?? 0x2a1a10), max * 2, legM);
    add('tongue', segGeo([[0, .9], [.35, 1], [.7, .7], [1, .35]], hi ? 10 : 5, 0x8a4a22), max, legM);
    add('fore', wingGeo(.66, .30), max * 6, wingM, false).renderOrder = 3; add('rear', wingGeo(.46, .22), max * 6, wingM, false).renderOrder = 3;
    { const g = new THREE.IcosahedronGeometry(1, hi ? 4 : 1), q = g.attributes.position; if (!g.index) g.setIndex([...Array(q.count).keys()]); for (let i = 0; i < q.count; i++) { const f = .93 + .09 * Math.sin(q.getX(i) * 9 + q.getY(i) * 7) * Math.sin(q.getZ(i) * 11); q.setXYZ(i, q.getX(i) * f, q.getY(i) * f, q.getZ(i) * f); } g.computeVertexNormals(); add('pollen', g, max * 2, new THREE.MeshStandardMaterial({ roughness: .95 })); }
    add('load', new THREE.SphereGeometry(1, hi ? 24 : 10, hi ? 16 : 7), max, new THREE.MeshPhysicalMaterial({ roughness: .12, clearcoat: 1, transparent: true, opacity: .9 }));
    for (const k of [...Object.keys(this.fit).flatMap(c => [c, c + 'G']), 'pollen', 'load']) { const o = this.m[k]; for (let i = 0; i < o.instanceMatrix.count; i++) o.setColorAt(i, col.set(0xffffff)); } // cấp sẵn màu từng con; cấp muộn thì có lúc con ong hiện ra màu đen
  }
  begin() { for (const k in this.m) this.m[k].count = 0; }
  put(k, mat, color) { const o = this.m[k]; if (o.count >= o.instanceMatrix.count) return; o.setMatrixAt(o.count, mat); if (color !== undefined) o.setColorAt(o.count, col.set(color)); o.count++; }
  link(k, a, b, r, rz = r) { D.subVectors(b, a); const L = D.length() || 1e-4; D.divideScalar(L); U.set(0, 0, 1); if (Math.abs(D.z) > .9) U.set(1, 0, 0); W.crossVectors(U, D).normalize(); R.crossVectors(D, W); T.set(W.x * r, D.x * L, R.x * rz, a.x, W.y * r, D.y * L, R.y * rz, a.y, W.z * r, D.z * L, R.z * rz, a.z, 0, 0, 0, 1); S.multiplyMatrices(M, T); this.put(k, S); }
  flap(k, x, y, z, sd, th, ph, tw, s) { // đặt một cánh: th góc xếp ra sau, ph góc vỗ lên xuống, tw góc nghiêng mép cánh
    const ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ph), sp = Math.sin(ph); Q.set(-st * cp, sp, sd * ct * cp); F.set(ct, 0, sd * st); W.crossVectors(Q, F); const c = Math.cos(tw), n = Math.sin(tw) * sd; F.multiplyScalar(c).addScaledVector(W, n); W.crossVectors(Q, F);
    T.set(F.x * s, W.x * s, Q.x * s, x, F.y * s, W.y * s, Q.y * s, y, F.z * s, W.z * s, Q.z * s, sd * z, 0, 0, 0, 1); S.multiplyMatrices(M, T); this.put(k, S);
  }
  // a: {pos, fwd, up, caste, scale, phase, gait, t, feel, belly, tilt, fly, fan, pollen, pollenCol, sip, load, lift, tint}
  add(a) {
    const q = this.fit[a.caste], p = this.par[a.caste], s = a.scale * (this.par === undefined ? 1 : CASTE[a.caste].size), t = a.t, still = 1 - a.gait, fly = a.fly || 0, lk = p.leg, h = q.hip;
    Y.copy(a.up); X.copy(a.fwd).addScaledVector(Y, -a.fwd.dot(Y)).normalize(); R.crossVectors(X, Y);
    const bob = Math.sin(a.phase * 12.566) * .006 * a.gait * (1 - fly) + Math.sin(t * 1.9 + a.id) * .003 * still + (a.lift || 0);
    M.set(X.x * s, Y.x * s, R.x * s, a.pos.x + Y.x * bob * s, X.y * s, Y.y * s, R.y * s, a.pos.y + Y.y * bob * s, X.z * s, Y.z * s, R.z * s, a.pos.z + Y.z * bob * s, 0, 0, 0, 1);
    const tint = a.tint === undefined ? 0xffffff : a.tint; this.put(a.caste, M, tint);
    // bụng: phồng lên khi uống no, khẽ co bóp để thở; khi bay thì hơi chúc xuống
    const b = 1 + (a.belly || 0) * .24, br = 1 + Math.sin(t * 5.5 + a.id * 3) * .018, tl = (a.tilt || 0) + fly * .16 + (p.up || 0), c = Math.cos(tl), z = Math.sin(tl);
    T.set(c * (1 + (a.belly || 0) * .12) * br, -z * b, 0, q.gaster[0], z * br, c * b, 0, q.gaster[1], 0, 0, b, 0, 0, 0, 0, 1); S.multiplyMatrices(M, T); this.put(a.caste + 'G', S, tint);
    // sáu chân: đi ba chân một lượt, khi bay thì co lại
    const cy = q.hip * .27, ground = -bob;
    for (let i = 0; i < 6; i++) {
      const j = i % 3, sd = i < 3 ? 1 : -1, H = HIP[j], G = FOOT[j], hx = H[0], hy = cy + H[1] * h, hz = H[2] * h;
      let f = (a.phase + ((j + (sd > 0 ? 0 : 1)) % 2) * .5) % 1; if (f < 0) f += 1; let dx, dy = 0; if (f < .6) dx = .10 - .20 * f / .6; else { const g = (f - .6) / .4; dx = -.10 + .20 * g; dy = Math.sin(g * Math.PI) * .075; } dx *= a.gait; dy *= a.gait;
      if (a.groom && j === 0) { dx += .02; dy += .15 + Math.sin(t * 13 + sd) * .04; }
      A.set(hx, hy, sd * hz); let ox = G[0] * h * lk + dx, oy = dy + .030 + ground, oz = G[1] * h * lk * (a.groom && j === 0 ? .42 : 1), ty = dy * .7 + .004 + ground;
      if (fly > 0) { const u = TUCK[j]; ox += (u[0] * h * lk - ox) * fly; oy += (u[1] * h + .02 * Math.sin(t * 3 + i) - oy) * fly; oz += (u[2] * h * lk - oz) * fly; ty += (oy - .06 - ty) * fly; }
      const ol = Math.hypot(ox - A.x, oz - hz) || 1, ux = (ox - A.x) / ol, uz = (oz - hz) / ol; B.set(ox - ux * .085, oy, sd * (oz - uz * .085));
      const L1 = LEN[j][0] * h * lk, L2 = LEN[j][1] * h * lk; P.subVectors(B, A); let d = P.length(); P.divideScalar(d || 1); d = Math.min(d, (L1 + L2) * .985); const e = (L1 * L1 - L2 * L2 + d * d) / (2 * d), k = Math.sqrt(Math.max(0, L1 * L1 - e * e));
      U.copy(up).addScaledVector(P, -P.y).normalize(); K.copy(A).addScaledVector(P, e).addScaledVector(U, k); if (fly > .5) K.y -= k * .5 * (fly - .5);
      const lr = p.legR * Math.min(1.3, h); this.link('femur', A, K, .0200 * lr); if (j === 2) this.link('hind', K, B, .0165 * lr, .0165 * lr * (p.basket ? 1.25 : 1)); else this.link('tibia', K, B, .0145 * lr);
      if (j === 2 && a.pollen > .03) { const z2 = .062 * Math.cbrt(a.pollen) * h; T.makeScale(z2 * 1.25, z2, z2 * .95).setPosition(K.x * .42 + B.x * .58, K.y * .42 + B.y * .58 + .008, K.z * .42 + B.z * .58 + sd * z2 * .55); S.multiplyMatrices(M, T); this.put('pollen', S, a.pollenCol ?? 0xf2b51d); }
      A.set(ox + ux * .055, ty, sd * (oz + uz * .055)); this.link('tarsus', B, A, .0100 * lr);
    }
    // râu gấp khúc: đốt gốc chĩa ra trước và lên, đoạn sau gập xuống và luôn dò dẫm
    const g = a.feel || 0, r = q.ant, hs = p.head;
    for (const sd of [1, -1]) { const w = Math.sin(t * (3 + g * 13) + sd * 1.3 + a.id), v = Math.sin(t * (2.3 + g * 10) + sd * 2.1 + a.id * 2); A.set(r[0] - .012, r[1], sd * r[2]); K.set(A.x + .065 * hs + .012 * v, A.y + .070 * hs + .012 * w, A.z + sd * (.055 * hs + .012 * w)); B.set(K.x + (.125 + .02 * w) * hs, K.y - (.050 + g * .05) * hs + .03 * v * (1 + g), K.z + sd * (.055 - g * .05) * hs + .02 * w); if (p.stub) { K.set(A.x + .030, A.y + .012, A.z + sd * .012); B.set(K.x + .035, K.y - .030, K.z + sd * .008); } this.link('scape', A, K, .0088 * hs); this.link('fun', K, B, .0098 * hs * (p.antR || 1)); }
    // vòi: gập dưới cằm, duỗi ra khi uống
    { const o = q.mouth, e = a.sip || 0, n = .17 * p.tongue * hs; A.set(o[0] - .01, o[1], 0); B.set(o[0] - n * .75 * (1 - e) + n * (.42 + .1 * Math.sin(t * 9)) * e, o[1] - .022 - n * .72 * e, 0); if (e < .5) this.link('tongue', A, B, .0085 * hs); else { K.lerpVectors(A, B, .5); K.x += .02; this.link('tongue', A, B, .0085 * hs); } }
    // bốn cánh: xếp trên lưng khi đậu; khi bay vẽ ba lần ở ba góc vỗ cho ra vệt mờ
    const [wx, wy, wz] = q.wing, beat = Math.max(fly, a.fan || 0), ws = p.wing * Math.sqrt(h);
    for (const sd of [1, -1]) {
      if (beat < .06) { const o = .03 * Math.sin(t * 1.3 + a.id); this.flap('fore', wx - .01, wy + .030, wz * .72, sd, 1.29 + o, -.03, -.10, ws); if (!p.two) this.flap('rear', wx - .055, wy + .012, wz * .62, sd, 1.18 + o, -.02, -.10, ws); }
      else for (let n = 0; n < 3; n++) { const ph = t * (52 + (a.id % 5)) + n * 2.09, amp = (.30 + .62 * fly) * beat, th = 1.29 + ((.12 + .16 * Math.cos(ph)) * fly + .95 * (1 - fly) - 1.29) * beat, f = Math.sin(ph) * amp + .16 * fly; this.flap('fore', wx, wy + .02, wz, sd, th, f, -.35 * Math.cos(ph) * beat, ws); if (!p.two) this.flap('rear', wx - .05, wy + .01, wz * .95, sd, th + .22, f * .94, -.30 * Math.cos(ph) * beat, ws); }
    }
    if (a.load !== undefined && a.load !== null) { const z2 = a.loadSize || .05, o = q.mouth; T.makeScale(z2, z2, z2).setPosition(o[0] + z2 * .7, o[1] - z2 * .5, 0); S.multiplyMatrices(M, T); this.put('load', S, a.load); }
  }
  end() { for (const k in this.m) { const o = this.m[k]; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } }
}
export const STRIDE = .333; // quãng đường thân đi được trong một chu kỳ chân
export const newBee = (id, caste = 'worker', scale = 1.25) => ({ id, caste, scale, pos: new THREE.Vector3(), fwd: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0), phase: (id * .37) % 1, gait: 0, t: id * 1.7, feel: 0, belly: 0, tilt: 0, fly: 0, fan: 0, sip: 0, pollen: 0, load: null });
void sweep;
