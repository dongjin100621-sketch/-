/* 1인칭의 손: 엄지·검지·중지로 붓대를 잡고 약지와 새끼는 안으로 말아 받친 손, 흰 속소매와 완갑, 주름 잡힌 넓은 도포 소매.
   좁은 화각(40도)으로 따로 비춰 가장자리에서 찌그러지지 않고, 깊이는 눈앞으로 눌러 벽에 파묻히지 않는다. 먹선은 뒤집은 겉껍질로 그린다 */
import * as THREE from './three.module.min.js';
import { U, shared, MIST, SHADE } from './ink.js';
import { lerp, clamp, damp, smooth, angDiff } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), FOV = Math.tan(20 * Math.PI / 180);
const VS = `attribute vec3 color; attribute float aO; varying vec3 vC, vN, vO; varying vec2 vU; varying float vS, vA; uniform vec3 uF; uniform float uLine; ${MIST}
${SHADE}
void main() { vC = color; vA = aO; vO = position; vec3 n = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.); if (uLine > 0.) { v.xyz += n * uLine * (-v.z / .55); v.xyz *= 1. + .009 / max(-v.z, .05); } vN = normalize((vec4(n, 0.) * viewMatrix).xyz); vU = position.xy * 9. + position.z * 5.; vS = shade(cameraPosition + vec3(0., -.2, 0.), vec3(0., 1., 0.));
float w = max(-v.z, .02), z = 3.05 / 2.95 - .3 / (2.95 * w); gl_Position = vec4(v.x / uF.x, v.y / uF.y, (-1. + (z + 1.) * .30) * w, w); }`;
/* 손톱: 한가운데, 길이 쪽, 바깥쪽, 반길이, 반너비 */
const nail = (o) => { const [c, t, n, a, b] = o, f = (v) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`; return `{ vec3 d = vO - ${f(c)}; float u = dot(d, ${f(t)}) / ${a.toFixed(4)}, w = dot(d, ${f(n.clone().cross(t).normalize())}) / ${b.toFixed(4)}, r = pow(abs(u), 2.6) + pow(abs(w), 2.6); if (r < 1. && dot(d, ${f(n)}) > 0.) { c = mix(c * vec3(1.04, 1.03, 1.04), vec3(.98, .91, .85), ss(.55, .75, u)); c = mix(c, vC * vec3(.80, .66, .62), ss(.72, .9, r) * step(u, .6)); } }`; };
const FS = `precision highp float; varying vec3 vC, vN, vO; varying vec2 vU; varying float vS, vA; uniform float uLine; ${MIST}
void main() { float skin = 0.; if (uLine > 0.) { gl_FragColor = vec4(vC * vec3(.20, .17, .19) * (uAmb + uSunC * .5), 0.); return; }
#ifdef SKIN
skin = 1.;
#endif
vec3 n = normalize(vN); float q = dot(n, uSun) * .62 + n.y * .46 - (1. - vA) * .62 + skin * .07, l = ss(.10, .17, q) * mix(.35, 1., vS), t = texture2D(uInk, vU * .35).b - .485, deep = ss(.60, .44, vA); vec3 c = vC;
#ifdef SKIN
NAILS
#endif
/* 두 단 그늘: 볕 드는 위쪽은 환하고 아래쪽은 푸르게(살은 붉게) 가라앉는다. 맞닿은 틈은 한 단 더 짙다 */
c *= 1. + t * .35 * (1. - skin); vec3 sh = c * mix(vec3(.60, .64, .80), vec3(.97, .81, .76), skin); c = mix(sh, c * vec3(1.08, 1.05, .98), l); c = mix(c, c * 1.10 + .02, ss(.62, .70, q) * l); c *= mix(vec3(1.), mix(vec3(.58, .60, .72), vec3(.80, .64, .62), skin), deep);
gl_FragColor = vec4(c * (uAmb + uSunC * (.45 + .55 * l)), 0.); }`;
/* 여러 고리를 이은 겉면. 고리마다 가운데 c, 두 축 a, b(반너비), 네모진 정도 k, 주름 f(각도) */
class Skin {
  constructor() { this.P = []; this.A = []; this.C = []; this.I = []; this.c = new THREE.Color(); }
  pt(p) { this.P.push(p.x, p.y, p.z); this.C.push(this.c.r, this.c.g, this.c.b); this.A.push(1); return this.P.length / 3 - 1; }
  loft(col, R, m = 14, cap = 3) { this.c.set(col); let last = null; const ring = (r) => { const o = []; for (let j = 0; j < m; j++) { const t = j / m * 6.28318, e = 2 / (r.k || 2), x = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** e, y = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** e, f = r.f ? r.f(t) : 1, c0 = this.c.clone(); if (r.f) this.c.multiplyScalar(clamp(1 + (f - 1) * 2.6, .72, 1.05)); o.push(this.pt(r.c.clone().addScaledVector(r.a, x * f).addScaledVector(r.b, y * f))); this.c.copy(c0); } return o; };
    for (const r of R) { if (r.col) this.c.set(r.col); const o = ring(r); if (last) for (let j = 0; j < m; j++) { const q = (j + 1) % m; this.I.push(last[j], last[q], o[j], last[q], o[q], o[j]); } else if (cap & 1) { const z = this.pt(r.c); for (let j = 0; j < m; j++) this.I.push(z, o[(j + 1) % m], o[j]); } last = o; } if (cap & 2) { const z = this.pt(R.at(-1).c); for (let j = 0; j < m; j++) this.I.push(z, last[j], last[(j + 1) % m]); } return this; }
  /* 마디가 있는 손가락과 붓대: 점과 굵기를 부드럽게 잇고 두 끝을 둥글린다 */
  tube(col, P, W, m = 10, n = 5, flat = 1, up = V(0, 1, 0)) { const cu = new THREE.CatmullRomCurve3(P, false, 'centripetal'), N = (P.length - 1) * n, R = [], at = (s) => { const i = Math.min(P.length - 2, Math.floor(s)), f = s - i; return lerp(W[i], W[i + 1], f) * (1 - .10 * Math.sin(f * Math.PI)); }; const put = (p, d, r) => { const x = up.clone().cross(d).normalize(), y = d.clone().cross(x); R.push({ c: p, a: x.multiplyScalar(r * flat), b: y.multiplyScalar(r) }); };
    for (let i = 0; i <= N; i++) { const s = i / N, p = cu.getPoint(s), d = cu.getTangent(s), r = at(s * (P.length - 1)); if (!i) for (const a of [.12, .5, .85]) put(p.clone().addScaledVector(d, -r * Math.cos(a * 1.5708)), d, r * Math.sin(a * 1.5708)); put(p, d, r); if (i === N) for (const a of [.85, .5, .12]) put(p.clone().addScaledVector(d, r * Math.cos(a * 1.5708)), d, r * Math.sin(a * 1.5708)); } return this.loft(col, R, m); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(this.A, 1)); g.setIndex(this.I); g.computeVertexNormals(); return g; }
}
const SKIN = '#ecc39d', TIP = .212;
/* 손의 좌표(오른손): 손끝이 -z, 손등이 +y, 엄지가 -x, 손목이 원점. 붓대는 검지 뿌리 옆을 지나 세 손끝 사이로 빠진다 */
const D = V(.17, -.50, -.85).normalize(), REST = V(-.0495, .003, -.083), PIN = REST.clone().addScaledVector(D, .063), UP = V(0, 1, 0).addScaledVector(D, -D.y).normalize(), RT = D.clone().cross(UP).normalize(), O = PIN.clone().addScaledVector(D, -.040), at = (a, r, u) => PIN.clone().addScaledVector(D, a).addScaledVector(RT, r).addScaledVector(UP, u);
const ARM = V(.12, -.26, .95).normalize(), W0 = V(.001, -.003, .010);
/* 뼈대: 마디의 자리와 굵기. 뿌리에서 끝으로 갈수록 가늘어진다 */
const FING = [
  [[V(-.030, .005, -.091), .0112], [V(-.0300, .0085, -.1310), .0098], [at(.014, .0035, .0205), .0088], [at(.029, .0010, .0158), .0074]],
  [[V(-.009, .008, -.096), .0114], [V(-.0055, .0010, -.1400), .0101], [V(-.0085, -.0250, -.1530), .0091], [at(.012, .0125, -.0108), .0078]],
  [[V(.012, .005, -.090), .0108], [V(.0135, -.0120, -.1290), .0097], [V(.0085, -.0370, -.1260), .0088], [V(-.0010, -.0455, -.1080), .0077]],
  [[V(.0305, -.001, -.079), .0098], [V(.0320, -.0200, -.1070), .0086], [V(.0270, -.0390, -.1010), .0078], [V(.0190, -.0440, -.0860), .0068]]];
const THUMB = [[V(-.0215, -.016, -.020), .0190], [V(-.0480, -.0230, -.0640), .0142], [V(-.0635, -.0250, -.1010), .0112], [at(.004, -.0178, -.0010), .0088]];
const BODY = [[V(-.012, 0, -.004), V(-.027, .001, -.084), .0160, .0128], [V(-.003, .002, -.004), V(-.008, .003, -.086), .0165, .0132], [V(.006, .001, -.004), V(.011, .001, -.080), .0160, .0126], [V(.013, -.002, -.004), V(.028, -.004, -.068), .0150, .0118], [V(.018, -.012, -.016), V(.027, -.013, -.056), .0140, .0120],
  [V(-.011, 0, .002), V(-.011, 0, 0).addScaledVector(ARM, .15), .0195, .0250], [V(.012, -.001, .002), V(.012, -.001, 0).addScaledVector(ARM, .15), .0185, .0240], [V(-.036, -.012, -.052), V(-.031, -.004, -.080), .0085, .0090]];
const RIDGE = FING.map(([[k]], i) => [k.clone().add(V(0, .0042, .003)), V(k.x * .45, .0125, -.030), [.0078, .0082, .0076, .0066][i], .0040]);
const cone = (p, a, b, r0, r1) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, u = p.x - a.x, v = p.y - a.y, w = p.z - a.z, h = clamp((u * x + v * y + w * z) / (x * x + y * y + z * z), 0, 1); return Math.hypot(u - x * h, v - y * h, w - z * h) - lerp(r0, r1, h); }, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
/* 살의 거리장. 손바닥과 손가락 뿌리는 넉넉히 녹여 붙이고, 이웃한 손가락끼리는 거의 붙이지 않는다 */
function flesh(p) {
  let b = 1; for (const [a, c, r, q] of BODY) b = smin(b, cone(p, a, c, r, q), .014); for (const [a, c, r, q] of RIDGE) b = smin(b, cone(p, a, c, r, q), .007); b = smin(b, cone(p, THUMB[0][0], THUMB[1][0], THUMB[0][1], THUMB[1][1]), .016); let d = b; const F = [];
  for (const f of FING) { const r = cone(p, f[0][0], f[1][0], f[0][1], f[1][1]); d = smin(d, r, .009); F.push(smin(smin(r, cone(p, f[1][0], f[2][0], f[1][1], f[2][1]), .006), cone(p, f[2][0], f[3][0], f[2][1], f[3][1]), .006)); } const T = THUMB, t = smin(smin(cone(p, T[0][0], T[1][0], T[0][1], T[1][1]), cone(p, T[1][0], T[2][0], T[1][1], T[2][1]), .010), cone(p, T[2][0], T[3][0], T[2][1], T[3][1]), .008); d = smin(d, t, .0022); for (const f of F) d = smin(d, f, .0022); return d;
}
const shaft = (p) => { const u = p.x - PIN.x, v = p.y - PIN.y, w = p.z - PIN.z, h = u * D.x + v * D.y + w * D.z; return Math.hypot(u - D.x * h, v - D.y * h, w - D.z * h) - .0086; };
/* 거리장의 겉면을 그물로 뜬다(surface nets) */
function net(f, lo, hi, s) {
  const N = ['x', 'y', 'z'].map((k) => Math.ceil((hi[k] - lo[k]) / s) + 1), [X, Y, Z] = N, G = new Float32Array(X * Y * Z), id = (i, j, k) => i + X * (j + Y * k), p = V(0, 0, 0), P = [], M = new Int32Array(X * Y * Z).fill(-1), I = [];
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X;) { const d = f(p.set(lo.x + i * s, lo.y + j * s, lo.z + k * s)); let n = 1; if (d > s * 5) n = Math.max(1, Math.floor(d / s * .8)); for (let q = 0; q < n && i < X; q++, i++) G[id(i, j, k)] = d - q * s * .8; }
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { let n = 0, x = 0, y = 0, z = 0; const g = (a, b, c) => G[id(i + a, j + b, k + c)]; for (let e = 0; e < 12; e++) { const ax = e >> 2, u = e & 1, v = e >> 1 & 1, a = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0], b = a.slice(); b[ax] = 1; const A = g(...a), B = g(...b); if ((A < 0) === (B < 0)) continue; const t = A / (A - B); x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t; n++; } if (n) { M[id(i, j, k)] = P.length; P.push(V(lo.x + (i + x / n) * s, lo.y + (j + y / n) * s, lo.z + (k + z / n) * s)); } }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const a = G[id(i, j, k)] < 0; for (let ax = 0; ax < 3; ax++) { const b = G[ax === 0 ? id(i + 1, j, k) : ax === 1 ? id(i, j + 1, k) : id(i, j, k + 1)] < 0; if (a === b) continue; const c = (u, v) => M[ax === 0 ? id(i, j - u, k - v) : ax === 1 ? id(i - v, j, k - u) : id(i - u, j - v, k)], q = [c(0, 0), c(1, 0), c(1, 1), c(0, 1)]; if (q.some((n) => n < 0)) continue; if (a) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  return { P, I };
}
const grad = (f, p) => { const e = .0006, n = V(f(V(p.x + e, p.y, p.z)) - f(V(p.x - e, p.y, p.z)), f(V(p.x, p.y + e, p.z)) - f(V(p.x, p.y - e, p.z)), f(V(p.x, p.y, p.z + e)) - f(V(p.x, p.y, p.z - e))); return n.normalize(); };
/* 손의 좌표를 붓의 좌표(붓끝이 +y)로 */
const TO = (() => { const z = V(0, 0, 1).addScaledVector(D, -D.z).normalize(); return new THREE.Matrix4().makeBasis(D.clone().cross(z), D, z).setPosition(O).invert(); })();
function palm() {
  const { P, I } = net(flesh, V(-.080, -.066, -.182), V(.052, .036, .075), .0027), all = (p) => Math.min(flesh(p), shaft(p)), pos = [], nor = [], col = [], ao = [], c = new THREE.Color(SKIN), q = V(0, 0, 0);
  for (const p of P) { const n = grad(flesh, p); let o = 0; for (const [d, w] of [[.004, .45], [.009, .35], [.016, .20]]) o += w * clamp(all(q.copy(p).addScaledVector(n, d)) / d, 0, 1); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); const tip = Math.min(...[...FING, THUMB].map((f) => p.distanceTo(f[3][0]))), k = 1 - smooth(.008, .024, tip); col.push(c.r, c.g * (1 - .07 * k), c.b * (1 - .08 * k)); ao.push(o); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(ao, 1)); g.setIndex(I); return g;
}
const NAILS = () => { const f = (F, up, a, b) => { const t = F[3][0].clone().sub(F[2][0]).normalize(), n = up.clone().addScaledVector(t, -up.dot(t)).normalize(); return nail([F[3][0].clone().addScaledVector(t, .0015).addScaledVector(n, F[3][1] * .35), t, n, a, b]); }; return f(THUMB, V(-.95, .10, .25), .0072, .0060) + f(FING[0], V(-.10, 1, -.3), .0070, .0054) + f(FING[1], V(.35, .3, -1), .0070, .0055); };
function sleeve() {
  const s = new Skin(), arm = ARM, w0 = W0, B = V(1, 0, 0).addScaledVector(ARM, -ARM.x).normalize(), A = B.clone().cross(ARM).normalize();
  /* 흰 속소매 두 겹 */
  const along = (d) => w0.clone().addScaledVector(arm, d), band = (col, L, m = 20, cap = 0) => s.loft(col, L.map(([d, a, b, f, dy = 0, cc]) => ({ c: along(d).add(V(0, dy, 0)), a: A.clone().multiplyScalar(a * 1.04), b: B.clone().multiplyScalar(b * 1.08), k: 2.1, f, col: cc })), m, cap), pl = (n, k, o) => (t) => 1 + k * Math.sin(t * n + o);
  band('#f4efe4', [[.018, .0215, .0285], [.012, .0245, .0315, pl(5, .03, 0)], [.017, .0265, .0335, pl(5, .03, 0)], [.050, .0275, .0345]]);
  /* 완갑: 검푸른 천에 놋쇠 테와 가죽 끈 */
  band('#2b3547', [[.034, .0265, .0335], [.030, .0290, .0360], [.034, .0305, .0378], [.078, .0325, .0405], [.110, .0340, .0420]], 22); for (const d of [.034, .074]) band('#c39a52', [[d, .0300, .0372], [d + .001, .0322, .0398], [d + .006, .0326, .0402], [d + .007, .0305, .0378]], 22);
  for (let i = 0; i < 3; i++) { const d = .046 + i * .0095, L = []; for (let j = 0; j <= 14; j++) { const t = j / 14 * 6.2832, e = d + .006 * Math.sin(t * 1); L.push(along(e).addScaledVector(A, Math.cos(t) * 1.04 * (.0318 + i * .0008)).addScaledVector(B, Math.sin(t) * 1.08 * (.0394 + i * .001))); } s.tube('#7b4b30', L, L.map(() => .0021), 5, 1); }
  /* 도포 소매: 아래로 늘어진 넓은 통, 굵은 주름 셋, 짙은 끝단과 안감 */
  const fold = (o, k) => (t) => 1 + k * (.55 * (1 - 2 * Math.abs(Math.sin(t * 1.5 + o)) ** .7) * -1 + .45 * Math.sin(t * 7 - o * 1.7)) , ROBE = '#dcd8cd', HEM = '#34435a';
  band('#8d93a0', [[.140, .030, .038], [.094, .052, .074, fold(.4, .07), -.022], [.0795, .0600, .0880, fold(.4, .09), -.031, '#6f7788']], 34);
  band(HEM, [[.0795, .0600, .0880, fold(.4, .09), -.031], [.0775, .0625, .0905, fold(.4, .09), -.0315], [.0800, .0640, .0920, fold(.4, .09), -.0315], [.0970, .0645, .0925, fold(.5, .10), -.0310]], 34);
  const RB = [[.0965, .0640, .0918, fold(.5, .10), -.0310], [.0985, .0655, .0932, fold(.5, .10), -.0310], [.112, .0650, .0925, fold(.62, .15), -.030], [.128, .0645, .0905, fold(.85, .17), -.028], [.146, .0665, .0890, fold(1.1, .15), -.026], [.166, .0645, .0870, fold(1.4, .17), -.023], [.200, .0680, .0850, fold(1.9, .13), -.020], [.25, .070, .083, fold(2.2, .08), -.014], [.34, .076, .086, fold(2.8, .06), -.008], [.46, .082, .092, () => 1, 0]]; band(ROBE, RB, 42);
  /* 주름 골을 붓으로 그은 선: 끝단에서 팔꿈치 쪽으로 가늘어지며 휜다 */
  const surf = (d, t) => { let i = 0; while (i < RB.length - 2 && d > RB[i + 1][0]) i++; const p = RB[i], q = RB[i + 1], f = (d - p[0]) / (q[0] - p[0]), k = lerp(p[3](t), q[3](t), f); return along(d).add(V(0, lerp(p[4], q[4], f), 0)).addScaledVector(A, Math.cos(t) * 1.04 * lerp(p[1], q[1], f) * k).addScaledVector(B, Math.sin(t) * 1.08 * lerp(p[2], q[2], f) * k); };
  for (let i = 0; i < 11; i++) { const t0 = i * .571 + .2, d0 = [.100, .118, .108][i % 3], l = [.085, .055, .11][i % 3], w = [-.30, .26, -.16][i % 3], L = [], W = []; for (let j = 0; j <= 7; j++) { const u = j / 7; L.push(surf(d0 + l * u, t0 + w * u * u)); W.push(.0004 + .0019 * Math.sin(Math.min(1, u * 1.15 + .12) * 3.1416) * (1 - u * .5)); } s.tube('#9a99a6', L, W, 6, 2); }
  return s.geo();
}
function pen() {
  const s = new Skin(), lathe = (col, L) => s.loft(col, L.map(([y, r, cc]) => ({ c: V(0, y, 0), a: V(0, 0, r), b: V(r, 0, 0), col: cc })), 14);
  lathe('#8a5a34', [[-.128, .0060], [-.127, .0078], [-.078, .0082], [-.076, .0094], [-.073, .0094], [-.071, .0083], ...[...Array(26)].map((_, i) => [-.068 + i * .0045, .0084]), [.052, .0086], [.054, .0098], [.057, .0098], [.059, .0087], [.110, .0090]]); lathe('#c79a54', [[.108, .0100], [.110, .0116], [.126, .0122], [.128, .0108]]); lathe('#23232a', [[-.140, .0030], [-.138, .0052], [-.127, .0070]]);
  lathe('#f1ead9', [[.126, .0098], [.138, .0126], [.152, .0132], [.166, .0112], [.170, .0104, '#4a4850'], [.174, .0096, '#1a1a20'], [.190, .0056], [.203, .0022], [TIP, .0004]]);
  /* 붓꼬리의 붉은 매듭과 술 */
  s.tube('#b0342a', [V(0, -.139, 0), V(.004, -.150, .002), V(0, -.160, .003)], [.0016, .0016, .0016], 6, 3); s.tube('#c23c30', [V(0, -.158, .003), V(0, -.165, .003), V(.0003, -.173, .003)], [.0046, .0050, .0046], 10, 3); s.loft('#b0342a', [[-.170, .0046], [-.190, .0058], [-.214, .0074]].map(([y, r]) => ({ c: V(.0005, y, .003), a: V(0, 0, r), b: V(r, 0, 0), f: (t) => 1 + .14 * Math.sin(t * 6) })), 18); const inv = TO.clone().invert(), v = V(0, 0, 0), n = V(0, 0, 0); for (let i = 0; i < s.P.length / 3; i++) { v.fromArray(s.P, i * 3); n.set(v.x, 0, v.z).normalize(); if (v.y < -.11 || v.y > .10) continue; let o = 0; for (const d of [.003, .008, .014]) o += clamp(flesh(v.clone().addScaledVector(n, d).applyMatrix4(inv)) / d, 0, 1) / 3; s.A[i] = o; } return s.geo();
}
export class Hand {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); const h = this.h = new THREE.Group(); h.scale.setScalar(.84); this.g.add(h); this.uF = { value: new THREE.Vector3(1, 1, 1) }; const M = (l, side, d) => new THREE.ShaderMaterial({ defines: d ? { SKIN: 1 } : {}, vertexShader: VS, fragmentShader: FS.replace('NAILS', NAILS()), side, uniforms: shared({ uF: this.uF, uLine: { value: l } }) });
    for (const [g, t, k] of [[palm(), 1, 1], [sleeve(), 1, 0], [pen(), 0, 0]]) for (const m of [M(0, k ? THREE.FrontSide : THREE.DoubleSide, k), M(.00125, THREE.BackSide, k)]) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; if (t) { o.matrixAutoUpdate = false; o.matrix.copy(TO); } h.add(o); }
    /* 쉬는 자세: 붓은 왼쪽 앞으로 기울고, 팔은 오른쪽 아래에서 들어온다 */
    const pose = (y, z) => { const Y = V(...y).normalize(), Z = V(...z); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z)); };
    this.q0 = pose([-.56, .54, -.62], [.50, -.74, .46]); this.q1 = pose([-.52, .46, -.72], [.50, -.74, .46]); this.q = this.q0.clone(); this.p = V(.2, -.2, -.55); this.sw = { x: 0, y: 0, vx: 0, vy: 0 }; this.fl = { a: 0, v: 0 }; this.dip = 0; this.dv = 0; this.t = 0; this.v = V(0, 0, 0); this.e = new THREE.Euler(); this.k = new THREE.Quaternion(); this.dr = 0;
  }
  /* 획을 마치거나 그림을 담을 때 손목을 튕긴다 */
  flick(k = 1) { this.fl.v += 9 * k; }
  /* at = 긋고 있는 붓끝의 자리(-1~1) */
  update(cam, on, dt, p, at) {
    this.g.visible = on && !p.snap && p.state !== 'climb'; if (dt > .2) dt = .2; const yaw = Math.atan2(-cam.matrixWorld.elements[8], -cam.matrixWorld.elements[10]), pit = Math.asin(clamp(cam.matrixWorld.elements[9], -1, 1)); if (this.yw === undefined) { this.yw = yaw; this.pt = pit; } const dy = clamp(angDiff(this.yw, yaw), -.3, .3), dp = clamp(pit - this.pt, -.3, .3); this.yw = yaw; this.pt = pit; if (!on) return;
    /* 시선보다 조금 늦게 따라오는 용수철 */
    const S = this.sw, F = this.fl; S.x = clamp(S.x + dy * .55, -.16, .16); S.y = clamp(S.y + dp * .55, -.13, .13); for (let r = dt; r > 0; r -= 1 / 120) { const h = Math.min(r, 1 / 120); S.vx += (-120 * S.x - 15 * S.vx) * h; S.vy += (-120 * S.y - 15 * S.vy) * h; S.x += S.vx * h; S.y += S.vy * h; F.v += (-150 * F.a - 13 * F.v) * h; F.a += F.v * h; this.dv += (-170 * this.dip - 17 * this.dv) * h; this.dip += this.dv * h; }
    const ground = !p.air && p.state !== 'cloud' && p.state !== 'glide'; if (this.was === false && ground) this.dv -= .55; this.was = ground; const run = ground ? smooth(.4, 9, p.v) : 0, wk = ground ? smooth(.2, 2, p.v) : 0; this.t += dt * (1 + (p.v > 5 ? .5 : 0)); const ph = this.t * 6.5, br = Math.sin(this.t * 1.7);
    this.dr = damp(this.dr, at ? 1 : 0, at ? 14 : 7, dt); const w = FOV * cam.aspect, z = .60, v = this.v; this.uF.value.set(w, FOV, 1); this.k.copy(this.q0).slerp(this.q1, this.dr); let rx = 0, rz = 0;
    if (at) { const l = this.la || at, vx = clamp((at[0] - l[0]) / Math.max(dt, .008), -4, 4), vy = clamp((at[1] - l[1]) / Math.max(dt, .008), -4, 4); this.wx = damp(this.wx || 0, vx, 12, dt); this.wy = damp(this.wy || 0, vy, 12, dt); this.la = at; } else { this.la = null; this.wx = damp(this.wx || 0, 0, 7, dt); this.wy = damp(this.wy || 0, 0, 7, dt); } rz = -this.wx * .085; rx = this.wy * .07;
    this.e.set(S.y * 1.5 + rx - F.a * .55 + this.dip * .6 + br * .006 + run * .10, S.x * 1.6 + F.a * .35, S.x * .9 + rz + F.a * .5 + Math.sin(ph) * .018 * wk, 'YXZ'); this.q.setFromEuler(this.e).multiply(this.k);
    if (at) { v.set(0, TIP * .84, 0).applyQuaternion(this.q); const d = z + v.z * -1; v.set(at[0] * w * d - v.x, at[1] * FOV * d - v.y, -z); } else v.set(Math.min(.168, w * z * .46) + Math.sin(ph * .5) * .0055 * wk * (1 + run) + S.x * -.10, -.056 - Math.abs(Math.sin(ph * .5)) * .0075 * wk * (1 + run) + br * .0016 + S.y * -.08 + this.dip - run * .012, -z);
    this.p.lerp(v, 1 - Math.exp(-(at ? 30 : 13) * dt)); this.h.position.copy(this.p); this.h.quaternion.copy(this.q); this.g.position.copy(cam.position); this.g.quaternion.copy(cam.quaternion);
  }
}
