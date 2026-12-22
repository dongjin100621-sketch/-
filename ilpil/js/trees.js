/* 나무: 줄기와 가지가 드러나고 잎 뭉치가 층을 이루는 입체 모형. 가까운 나무는 이 모형으로, 먼 나무는 같은 모형을 찍은 그림(leaf.js)으로 그린다 */
import * as THREE from './three.module.min.js';
import { shared, MIST, SHADE } from './ink.js';
import { rng, lerp, clamp } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
/* 잎의 붓자국 네 칸: 도톰한 잎 다발, 끝이 뭉툭한 부채꼴 바늘잎, 위로 펼친 솔잎 부채, 늘어진 잎. 빛깔은 두세 단만 두고 모양은 굵게 */
function leafTex(q) {
  const S = q === 'low' ? 256 : 384, c = document.createElement('canvas'); c.width = c.height = S * 2; const g = c.getContext('2d'), R = rng(23), r = (a, b) => a + R() * (b - a); g.scale(S / 256, S / 256); g.lineCap = g.lineJoin = 'round';
  const cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 2) * 256 + 3, (i >> 1) * 256 + 3, 250, 250); g.clip(); g.translate((i % 2) * 256 + 128, (i >> 1) * 256 + 128); f(); g.restore(); }, T = ['#3d5f3b', '#4f7546', '#648a51'];
  const dab = (x, y, l, w, a, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(-l * .5, 0); g.bezierCurveTo(-l * .3, -w, l * .25, -w, l * .55, 0); g.bezierCurveTo(l * .25, w, -l * .3, w, -l * .5, 0); g.fill(); g.restore(); };
  /* 0: 가운데는 꽉 차고 가장자리는 둥근 잎이 삐죽삐죽 */
  cell(0, () => { g.fillStyle = T[1]; g.beginPath(); g.arc(0, 0, 74, 0, 7); g.fill(); for (let k = 0; k < 5; k++) { const n = [27, 24, 19, 13, 7][k], q = [98, 79, 58, 36, 14][k]; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + k * .37 + r(-.10, .10), l = r(30, 40); dab(Math.cos(a) * q, Math.sin(a) * q, l, l * .29, a + r(-.6, .6), T[(i * 2 + k) % 3]); } } });
  /* 1: 왼쪽 가운데가 뿌리. 가운데 가지에서 깃처럼 갈라진 잔가지마다 짧은 붓자국이 겹친다. 가장자리는 톱니처럼 뭉툭하다 */
  cell(1, () => { g.strokeStyle = T[0]; g.lineWidth = 16; g.beginPath(); g.moveTo(-118, 0); g.lineTo(96, 0); g.stroke(); for (let k = 0; k < 3; k++) for (let i = 0; i < 17; i++) for (const sd of [-1, 1]) { const u = i / 16, x = -118 + u * 196, L = (.30 + .70 * Math.sin(Math.min(1, u * 1.5 + .12) * 1.57)) * (1 - u * .52) * 122 * [1, .74, .46][k] * r(.90, 1.06), a = sd * lerp(1.02, .30, u), c2 = Math.cos(a), s2 = Math.sin(a), w = 8; g.fillStyle = T[clamp(k + (i % 3 === (sd > 0 ? 0 : 1) ? 1 : 0) - (R() < .14 ? 1 : 0), 0, 2)]; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + c2 * L * .6 - s2 * w, s2 * L * .6 + c2 * w); g.lineTo(x + c2 * L * .95 - s2 * w * .55, s2 * L * .95 + c2 * w * .55); g.lineTo(x + c2 * L, s2 * L); g.lineTo(x + c2 * L * .9 + s2 * w * .8, s2 * L * .9 - c2 * w * .8); g.lineTo(x + c2 * L * .6 + s2 * w, s2 * L * .6 - c2 * w); g.fill(); } g.strokeStyle = '#4c3d31'; g.lineWidth = 4; g.beginPath(); g.moveTo(-126, 0); g.lineTo(10, 0); g.stroke(); });
  /* 2: 아래 가운데에서 위로 펼친 솔잎 부채 */
  cell(2, () => { for (let k = 0; k < 2; k++) for (let i = -8; i <= 8; i++) { const a = i * .178 + r(-.03, .03), l = (222 - Math.abs(i) * 8) * r(.88, 1) * (k ? .78 : 1); g.strokeStyle = k ? T[1 + ((i + 8) % 2)] : T[(i + 8) % 2]; g.lineWidth = k ? 15 : 19; g.beginPath(); g.moveTo(Math.sin(a) * 26, 112 - Math.cos(a) * 26); g.lineTo(Math.sin(a) * l * .62, 112 - Math.cos(a) * l); g.stroke(); } });
  cell(3, () => { for (let k = 0; k < 7; k++) { const x = -96 + k * 32 + r(-5, 5), l = r(190, 238), b = r(-12, 12); g.strokeStyle = '#56713f'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, -124); g.quadraticCurveTo(x + b, 0, x + b * .6, -124 + l); g.stroke(); for (let i = 0; i < 17; i++) { const t = i / 17; dab(x + b * 2 * t * (1 - t) + b * .6 * t * t + (i % 2 ? 7 : -7), -112 + l * t, r(28, 36), 7.5, 1.57 + (i % 2 ? -1 : 1) * r(.25, .55), T[(i + k) % 3]); } } });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return t;
}
/* 모형 짓기. 높이를 1로 본다. 꼭짓점마다 잎인지, 그늘의 깊이, 흔들림, 운을 적는다 */
class Tree {
  constructor(seed) { this.R = rng(seed); this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; }
  r(a, b) { return a + this.R() * (b - a); }
  v(p, n, u, v, c) { this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(u, v); this.C.push(...c); return this.P.length / 3 - 1; }
  /* 줄기와 가지: 점들을 잇는 통 */
  limb(pts, r0, r1, k = 5) { const m = pts.length - 1; let a = null; for (let i = 0; i <= m; i++) { const d = pts[Math.min(m, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), x = V(0, 0, 1).cross(d); if (x.lengthSq() < .01) x.set(1, 0, 0); x.normalize(); const z = d.clone().cross(x), w = lerp(r0, r1, i / m), ring = []; for (let j = 0; j <= k; j++) { const t = j / k * 6.2832, n = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(z, Math.sin(t)); ring.push(this.v(pts[i].clone().addScaledVector(n, w), n, j / k, pts[i].y, [0, i / m > .8 ? .7 : 1, 0, .5])); } if (a) for (let j = 0; j < k; j++) this.I.push(a[j], ring[j], a[j + 1], a[j + 1], ring[j], ring[j + 1]); a = ring; } }
  /* 잎 한 장: 가운데 c에서 두 방향 a, b로 뻗는다. nf는 자리마다의 둥근 방향 */
  card(c, a, b, k, nf, ao = [1, 1]) { const u0 = (k % 2) * .5 + .006, v0 = 1 - (k >> 1) * .5 - .006, s = .488, rn = this.R(), q = []; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = c.clone().addScaledVector(a, i).addScaledVector(b, j); q.push(this.v(p, nf(p), u0 + (i + 1) / 2 * s, v0 - (1 - j) / 2 * s, [1, i < 0 ? ao[0] : ao[1], .5 + .5 * rn, rn])); } this.I.push(q[0], q[1], q[2], q[2], q[1], q[3]); }
  /* 가운데에서 꺾여 처지는 잎가지: o → m → e, 옆너비 sd */
  spray(o, m, e, sd, k, nf, dim = 1) { const u0 = (k % 2) * .5 + .006, v0 = 1 - (k >> 1) * .5 - .006, s = .488, rn = this.R(), q = []; [[o, 0, .62], [m, .52, .88], [e, 1, 1]].forEach(([c, t, ao]) => { for (const j of [-1, 1]) { const p = c.clone().addScaledVector(sd, j * (t < .1 ? .55 : 1)); p.y -= sd.length() * .16 * t; q.push(this.v(p, nf(p), u0 + t * s, v0 - (1 - j) / 2 * s, [1, ao * dim, .4 + .6 * t, rn])); } }); this.I.push(q[0], q[2], q[1], q[1], q[2], q[3], q[2], q[4], q[3], q[3], q[4], q[5]); }
  /* 엽군 한 덩이: 속은 부풀린 반구 모양의 찬 덩어리, 겉은 여러 각도로 기울인 작은 잎 다발. 빛의 방향은 잎마다가 아니라 덩이와 우듬지의 한가운데에서 바깥으로 */
  puff(c, rx, ry, n, s, k, crown, mix = .45) {
    const nf = (p) => p.clone().sub(c).divide(V(rx, ry, rx)).normalize().multiplyScalar(1 - mix).add(p.clone().sub(crown).normalize().multiplyScalar(mix)).add(V(0, .10, 0)).normalize(), uv = [.25, .75], rn = this.R(), ao = (y) => clamp(.62 + (y - (c.y - ry)) / (ry * 2) * .38, .5, 1), id = [], ph = this.r(0, 6);
    for (let i = 0; i < CORE.v.length; i++) { const d = CORE.v[i], w = .80 + .10 * Math.sin(d.x * 5 + ph) * Math.sin(d.z * 5 - ph) + .05 * Math.sin(d.y * 7 + ph), p = c.clone().add(V(d.x * rx * w, d.y * ry * w * (d.y < 0 ? .72 : 1), d.z * rx * w)); id.push(this.v(p, nf(p), uv[0] + d.x * .07, uv[1] + d.z * .07, [1, ao(p.y) * .92, .25, rn])); } for (const i of CORE.i) this.I.push(id[i]);
    for (let i = 0; i < n; i++) { const y = 1 - 1.72 * (i + .5) / n, a = i * 2.39996 + ph, h = Math.sqrt(1 - y * y), d = V(Math.cos(a) * h, y, Math.sin(a) * h), p = c.clone().add(V(d.x * rx, d.y * ry * (y < 0 ? .75 : 1), d.z * rx).multiplyScalar(this.r(.72, .90))), t = V(this.r(-1, 1), this.r(-1, 1), this.r(-1, 1)).cross(d).normalize(), b = d.clone().cross(t), z = s * this.r(.8, 1.2), tilt = this.r(-.75, .75), o = ao(p.y); t.addScaledVector(d, tilt).normalize(); b.addScaledVector(d, this.r(-.6, .6)).normalize(); this.card(p, t.multiplyScalar(z), b.multiplyScalar(z), k, nf, [o, o]); }
  }
  /* 솔잎 한 층: 납작한 덩이 위로 부채를 세운다 */
  pad(c, rx, n, s, crown) { this.puff(c, rx, rx * .36, 0, 0, 0, crown, .2); const nf = (p) => p.clone().sub(c).divide(V(rx, rx * .5, rx)).add(V(0, .55, 0)).normalize(); for (let i = 0; i < n; i++) { const a = i * 2.39996 + this.r(-.3, .3), q = Math.sqrt((i + .3) / n), d = V(Math.cos(a), 0, Math.sin(a)), up = V(0, lerp(1, .42, q), 0).addScaledVector(d, q * .9).normalize(), z = s * this.r(.85, 1.15), t = V(-d.z, 0, d.x).applyAxisAngle(up, this.r(-.8, .8)), p = c.clone().addScaledVector(d, q * rx * .74).add(V(0, rx * .10 * (1 - q), 0)).addScaledVector(up, z * .72); this.card(p, t.multiplyScalar(z), up.multiplyScalar(z), 2, nf, [.95, .95]); } }
  geo() { const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', this.P, 3], ['aN', this.N, 3], ['aU', this.U, 2], ['aC', this.C, 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(this.I); return g; }
}
const CORE = (() => { const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position.array, m = new Map(), v = [], i = []; for (let k = 0; k < P.length; k += 3) { const q = [P[k], P[k + 1], P[k + 2]].map((x) => x.toFixed(3)).join(); if (!m.has(q)) { m.set(q, v.length); v.push(V(P[k], P[k + 1], P[k + 2])); } i.push(m.get(q)); } return { v, i }; })();
const curve = (a, b, bend, n = 4) => Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n).add(bend.clone().multiplyScalar(Math.sin(i / n * Math.PI))));
/* 전나무·삼나무: 곧은 줄기에서 부채꼴 잎 단이 층층이 뻗는다. 단과 단 사이로 줄기와 가지가 보인다. 한 단은 위아래 두 겹 */
function conifer(seed, w, lay, start, per, droop, pw = .85) {
  const T = new Tree(seed); T.limb([V(0, -.02, 0), V(0, .05, 0), V(.004, .5, .002), V(0, .97, 0)], .025, .003, 7); const step = (.97 - start) / lay;
  for (let i = 0; i < lay; i++) { const t = i / (lay - 1), y0 = lerp(start, .935, 1 - (1 - t) ** 1.42) + (i && t < .9 ? T.r(-.16, .16) * step * (1.3 - t) : 0), L = w * (1 - t) ** pw * T.r(.72, 1.14) + .030, n = t > .82 ? 5 : t > .5 ? per - 2 : per, off = T.r(0, 6), hh = Math.min(step * .92 * (1 - t) ** .42 + .010, L * .55);
    for (let u = 0; u < 2; u++) for (let j = 0; j < n; j++) { const a = off + (j + u * .5) / n * 6.2832 + T.r(-.10, .10), d = V(Math.cos(a), 0, Math.sin(a)), l = L * T.r(.62, 1.16) * (u ? .80 : 1), dr = droop * T.r(.8, 1.2) * (u ? 1.35 : 1), o = V(0, y0 + hh * .42 - u * hh * .20, 0), m = V(d.x * l * .52, y0 + hh * .22 - l * dr * .26 - u * hh * .24, d.z * l * .52), e = V(d.x * l, y0 - l * dr * .86 - u * hh * .26, d.z * l);
      if (T.R() < .13 * (1 - t)) { if (t < .7) T.limb([V(0, y0, 0), V(d.x * l * .7, y0 - l * dr * .2, d.z * l * .7)], .006, .002, 3); continue; }
      if (!u && t < .8 && j % 2 === 0) T.limb([V(0, y0 - hh * .05, 0), V(d.x * l * .55, y0 - l * dr * .42, d.z * l * .55)], .0055 * (1.25 - t), .002, 3);
      const c = V(0, y0 - hh * .4, 0), nf = (p) => { const q = p.clone().sub(c); return V(q.x / l, .30 + .42 * (1 - Math.hypot(q.x, q.z) / l) - u * .42, q.z / l).normalize(); }; T.spray(o, m, e, V(-d.z, 0, d.x).multiplyScalar(l * Math.tan(Math.PI / n) * 1.10), 1, nf, u ? .74 : 1); } }
  T.puff(V(0, .955, 0), .010, .036, 0, 0, 0, V(0, .9, 0)); return T.geo();
}
/* 소나무: 굽은 줄기, 옆으로 뻗은 가지 끝마다 납작한 솔잎 층 */
function pine(seed) {
  const T = new Tree(seed), S = []; for (let i = 0; i <= 8; i++) { const t = i / 8; S.push(V(Math.sin(t * 4.2) * .075 * t, -.02 + t * .90, Math.sin(t * 3.1 + 1) * .05 * t)); } T.limb(S, .031, .009, 7); const at = (t) => { const k = t * 8, i = Math.min(7, k | 0); return S[i].clone().lerp(S[i + 1], k - i); };
  for (let i = 0; i < 9; i++) { const t = lerp(.46, .97, i / 8), o = at(t), a = i * 2.35 + T.r(-.3, .3), l = lerp(.37, .10, (i / 8) ** 1.4) * T.r(.85, 1.1), e = o.clone().add(V(Math.cos(a) * l, .035 + T.r(-.01, .03), Math.sin(a) * l)); T.limb(curve(o, e, V(0, -.02, 0), 3), .011 * (1.3 - t), .004, 4); for (const [f, k] of [[1, 1], [.55, .74]]) { if (f < 1 && l < .2) continue; const c = o.clone().lerp(e, f).add(V(0, .016, 0)); T.pad(c, .128 * k * (1.15 - i * .035), f < 1 ? 8 : 12, .042 * (.7 + k * .3), V(0, c.y - .08, 0)); } }
  T.pad(at(1).add(V(0, .02, 0)), .115, 13, .044, V(0, .85, 0)); return T.geo();
}
/* 넓은잎나무: 갈라져 오르는 굵은 가지와 둥근 잎 뭉치 여러 덩이 */
function broad(seed, { cy, rx, ry, n, s, fork, k = 0, card = 15, r = .030, low = 0 }) {
  const T = new Tree(seed), C = V(0, cy, 0), f = V(T.r(-.02, .02), fork, T.r(-.02, .02)); T.limb([V(0, -.02, 0), V(0, .03, 0), V(T.r(-.012, .012), fork * .55, 0), f], r, r * .62, 7);
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996 + T.r(-.35, .35), h = Math.sqrt(1 - y * y), q = T.r(.70, 1.0), c = V(Math.cos(a) * h * rx * q, cy + y * ry * q + low * h, Math.sin(a) * h * rx * q), z = T.r(.29, .48); if (y > -.75) T.limb(curve(f, c, V(Math.cos(a) * .02, .015, Math.sin(a) * .02), 3), r * .50, r * .13, 4); T.puff(c, rx * z * 1.08, ry * z * .84, card, s, k, C, .30); }
  return { T, C };
}
const willow = () => { const { T, C } = broad(41, { cy: .72, rx: .36, ry: .22, n: 9, s: .075, fork: .36, card: 9 }); for (let i = 0; i < 74; i++) { const a = i * 2.39996, q = Math.sqrt((i + .5) / 74) * .40, l = T.r(.12, .24) * (.7 + q), y = .80 - q * q * .8, d = V(Math.cos(a), 0, Math.sin(a)), c = V(d.x * q, Math.max(l + .05, y - l), d.z * q), sd = V(-d.z, 0, d.x).multiplyScalar(.075); T.card(c, sd, V(d.x * -.02, l, d.z * -.02), 3, (p) => d.clone().multiplyScalar(.9).add(V(0, .25 + (p.y - .5), 0)).normalize(), [.9, .9]); } void C; return T.geo(); };
const bamboo = () => { const T = new Tree(43); for (let i = 0; i < 11; i++) { const a = i * 2.39996, q = Math.sqrt(i / 11) * .15, h = T.r(.74, .97), b = V(Math.cos(a) * T.r(.03, .13), 0, Math.sin(a) * T.r(.03, .13)), P = Array.from({ length: 6 }, (_, j) => V(Math.cos(a) * q, -.02 + h * j / 5, Math.sin(a) * q).addScaledVector(b, (j / 5) ** 2.2)); T.limb(P, .0062, .002, 4); for (let j = 0; j < 9; j++) { const t = lerp(.42, 1, j / 8), k = t * 5, m = Math.min(4, k | 0), o = P[m].clone().lerp(P[m + 1], k - m), e = j * 2.4 + i, d = V(Math.cos(e), 0, Math.sin(e)), z = T.r(.055, .085); T.card(o.addScaledVector(d, z * .8), V(-d.z, 0, d.x).multiplyScalar(z).addScaledVector(d, z * .5), V(d.x * -.3, 1, d.z * -.3).multiplyScalar(z), 3, () => d.clone().add(V(0, .7, 0)).normalize(), [.85, 1]); } } return T.geo(); };
const palm = () => { const T = new Tree(47), S = Array.from({ length: 7 }, (_, i) => V(.07 * (i / 6) ** 2, -.02 + .78 * i / 6, 0)); T.limb(S, .022, .013, 6); const o = S[6]; for (let i = 0; i < 17; i++) { const a = i * 2.39996, d = V(Math.cos(a), 0, Math.sin(a)), up = lerp(.75, -.35, i / 16), l = T.r(.26, .33), m = o.clone().addScaledVector(d, l * .55).add(V(0, up * l * .55, 0)), e = m.clone().addScaledVector(d, l * .5).add(V(0, (up - 1.1) * l * .5, 0)), sd = V(-d.z, 0, d.x); for (const [p, q, w] of [[o, m, .055], [m, e, .045]]) { const ax = q.clone().sub(p).multiplyScalar(.54); T.card(p.clone().lerp(q, .5), ax, sd.clone().multiplyScalar(w), 1, () => d.clone().multiplyScalar(.5).add(V(0, .8, 0)).normalize(), [.8, 1]); } } return T.geo(); };
const shrub = () => { const T = new Tree(53), C = V(0, .30, 0); for (let i = 0; i < 6; i++) { const a = i * 1.047 + T.r(-.2, .2), q = i ? .22 : 0, c = V(Math.cos(a) * q, i ? T.r(.30, .46) : .60, Math.sin(a) * q); T.limb([V(Math.cos(a) * .03, -.03, Math.sin(a) * .03), c], .014, .005, 4); T.puff(c, .24, .24, 12, .105, 0, C, .4); } return T.geo(); };
/* 종류 번호(leaf.js의 칸 번호와 같다) → 모형, 잎의 제 빛깔 */
const GOLD = new THREE.Vector4(.98, .76, .30, 1), PINK = new THREE.Vector4(1.02, .80, .80, 1), NONE = new THREE.Vector4(1, 1, 1, 0);
const SPEC = { 0: [() => pine(31)], 1: [() => broad(33, { cy: .63, rx: .36, ry: .31, n: 11, s: .092, fork: .34 }).T.geo()], 2: [bamboo], 3: [() => conifer(35, .245, 10, .22, 8, .26)], 4: [willow], 5: [() => broad(37, { cy: .62, rx: .27, ry: .32, n: 10, s: .078, fork: .36, r: .020 }).T.geo(), GOLD], 6: [() => broad(39, { cy: .55, rx: .12, ry: .43, n: 12, s: .062, fork: .16, r: .018, card: 10 }).T.geo()], 7: [shrub], 10: [palm], 14: [() => broad(45, { cy: .66, rx: .38, ry: .26, n: 11, s: .085, fork: .30 }).T.geo(), PINK], 16: [() => conifer(49, .150, 13, .24, 6, .24, .66)], 17: [() => broad(51, { cy: .62, rx: .46, ry: .27, n: 14, s: .10, fork: .28, r: .038 }).T.geo()], 18: [() => conifer(57, .21, 10, .20, 8, .40)] };
export const is3D = (k) => k in SPEC;
const VS = `attribute vec3 aN; attribute vec2 aU, aD; attribute vec4 aC, aI, aS; varying vec2 vU; varying vec3 vP, vN, vL; varying vec4 vC; varying float vD, vS, vT; ${MIST}
${SHADE}
uniform float uT3, uKind; uniform vec3 uHero;
float h1(vec2 p) { return fract(sin(dot(floor(p * 4.), vec2(12.9898, 78.233))) * 43758.5453); }
#define LEAN (vec3(cos(rnd * 57.), 0., sin(rnd * 57.)) * h1(aD + 9.1) * .11 * h * aS.y)
void main() { vU = aU; vC = aC; vN = aN; vT = 1.;
#ifdef BAKE
vP = position; vD = 0.; vS = 1.; vL = vec3(1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
#else
if (distance(aI.xz, uHero.xz) > uT3
#ifdef SOFT
|| distance(aI.xz, cameraPosition.xz) > 16. + aS.x * .5
#endif
) { gl_Position = vec4(2., 2., 2., 1.); return; }
vec2 wo = aI.xz + uOff; float rnd = h1(aD), a = h1(aD + 5.3) * 6.2832, ca = cos(a), sa = sin(a), h = max(position.y, 0.); mat2 M = mat2(ca, sa, -sa, ca); vec3 p = position;
/* 같은 모형도 그루마다 다르게: 우듬지의 배부른 데와 쏠린 쪽이 다르고, 잎가지 몇은 비어 줄기와 가지가 드러난다 */
float cf = step(uKind, .7), q1 = h1(aD + 2.7), q2 = h1(aD + 8.9); if (aC.x > .5 && aC.z > .35 && fract(aC.w * 7.31 + rnd * 3.7) < mix(.17, .15, cf)) { gl_Position = vec4(2., 2., 2., 1.); return; }
p.xz *= 1. + mix(.20, .10, cf) * sin(h * mix(5., 9., q1) + q2 * 6.283) * ss(.15, .45, h); p.xz += vec2(cos(q2 * 40.), sin(q2 * 40.)) * mix(.075, .018, cf) * sin(max(h - .12, 0.) * mix(3., 5.5, q1)); p.xz = M * p.xz; vN.xz = M * vN.xz;
/* 바람: leaf.js와 같은 돌풍에 줄기가 휘고, 잎 뭉치마다 따로 살랑인다 */
float gust = texture2D(uInk, wo / 190. + uTime * vec2(-.017, .006)).b - .40, ph = rnd * 6.283, wv = sin(uTime * (1.2 + rnd * .5) + ph + wo.x * .06) * .5 + sin(uTime * 2.9 + ph * 3. + h * 2.) * .18, sway = (gust * 1.5 + wv * (.35 + gust)) * .11 * h * h * aS.w;
vec3 w = aI.xyz + vec3(p.x * aS.x, (p.y - .04) * aS.y, p.z * aS.x) + LEAN * mix(1., .35, cf) + vec3(.9, -.12, .42) * sway * aS.y; w += vN * sin(uTime * (2.3 + aC.w * 2.2) + aC.w * 31. + dot(w, vec3(.9, .7, .8))) * aC.x * aC.z * (.022 + .05 * max(gust, 0.));
float k = clamp((texture2D(uInk, wo / 420.).b - .485) * 2.6 + .42 + (rnd - .5) * .55, 0., 1.) * uKind; vL = k < .55 ? mix(vec3(.21, .37, .36), vec3(.33, .45, .29), k / .55) : mix(vec3(.33, .45, .29), vec3(.54, .58, .31), (k - .55) / .45); vT = aS.z;
vS = shade(aI.xyz + vec3(0., h * aS.y, 0.) + uSun * aS.x * .5, vec3(0., 1., 0.)); vP = w; vD = distance(w, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
#endif
}`;
const FS = `precision highp float; uniform sampler2D uLeaf; uniform vec4 uTint; uniform vec3 uHero; uniform float uFirst; varying vec2 vU; varying vec3 vP, vN, vL; varying vec4 vC; varying float vD, vS, vT; ${MIST}
void main() { vec3 c; float lm0 = .4, a = 1., lf = step(.5, vC.x);
if (lf > .5) { vec4 t = texture2D(uLeaf, vU); a = t.a; c = t.rgb / max(a, .01); float lm = dot(c, vec3(.3, .55, .15)); lm0 = lm; lf = ss(.02, .10, c.g - max(c.r * .96, c.b)); c = mix(c, uTint.rgb * (lm * 1.05 + .30), uTint.w * lf);
#ifndef BAKE
c = mix(c, vL * lm * 1.80, lf * .78 * (1. - uTint.w)) * vT; { float g = dot(c, vec3(.3, .55, .15)); c = mix(c, vec3(g) * vec3(.98, 1.02, .96), .22 * lf); }
#endif
} else { float b = texture2D(uInk, vec2(vU.x * 1.0, vU.y * 1.6)).r, b2 = texture2D(uInk, vec2(vU.x * 2., vU.y * 5.)).b; c = mix(vec3(.38, .34, .30), vec3(.20, .18, .17), ss(.15, .6, b)) * (.72 + .56 * b2); }
#ifdef BAKE
if (a < .45) discard; gl_FragColor = vec4(c * (.42 + .58 * vC.y) * mix(.80, 1.12, vN.y * .5 + .5), 1.);
#else
/* 눈앞의 잎은 점점이 지우지 않고 맑게 옅어진다. 옅어지는 조각은 뒤에서 따로 섞어 그리고 깊이를 남기지 않아 테두리 선이 생기지 않는다 */
float f = mix(1., ss(.7, 3.4, vD), vC.x); if (uFirst < .5 && vD < 24.) { vec3 hv = uHero + vec3(0., 1.1, 0.) - cameraPosition, pv = vP - cameraPosition; float hd = length(hv), al = dot(pv, hv) / hd, pd = length(pv - hv * al / hd) * hd / max(al, .1); f = min(ss(1.6, 5., vD), al > 0. && al < hd - .5 ? mix(.14, 1., ss(1., 2.8, pd)) : 1.); }
#ifdef SOFT
if (f > .995) discard; float A = ss(.18, .62, a) * f; if (A < .01) discard;
#else
if (f <= .995 || a < mix(.46, .24, ss(12., 70., vD))) discard;
#endif
/* 두 단으로 끊은 그늘: 하늘을 보는 쪽은 밝고 아래는 차분하다 */
vec3 V = normalize(vP - cameraPosition), n = normalize(vN); float d = dot(n, uSun), l = (.10 + .46 * ss(-.12, .02, d) + .44 * ss(.36, .50, d)) * mix(.34, 1., vS), up = n.y * .5 + .5; l *= .55 + .45 * vC.y;
float lt = (lm0 - .40) * .55 * lf, t1 = ss(.40, .45, up * .62 + l * .30 + vC.y * .10 + lt), t2 = ss(.70, .76, up * .62 + l * .34 + vC.y * .06 + lt); c = mix(mix(c, c * vec3(.46, .57, .69), lf), mix(c, c * vec3(1.02, 1.06, .96), lf), t1); c = mix(c, c * vec3(1.26, 1.30, 1.04) + vec3(.012, .030, .016) * lf, t2 * lf); c *= mix(.86, 1.08, ss(.25, .75, up)) * (.66 + .34 * vC.y); vec3 o = c * (uAmb + uSunC * (.42 + .58 * l));
float s = max(dot(V, uSun), 0.); o += c * vec3(1.30, 1.20, .68) * uGlow * (pow(s, 3.) * .55 + pow(s, 14.) * .8) * (.25 + .85 * lf * vC.y) * mix(.25, 1., vS) * lf * (1. - uNight); float rim = ss(.62, .95, 1. - abs(dot(V, n))) * ss(-.25, .5, dot(V, uSun)); o += c * vec3(1.25, 1.05, .52) * uSunC * rim * .55 * lf * mix(.2, 1., vS) * (1. - uNight); o = mist(o, vP, vD);
#ifdef SOFT
gl_FragColor = vec4(o, A);
#else
gl_FragColor = vec4(o, .07 + .26 * ss(.62, .96, 1. - abs(dot(V, n))) * lf); /* 안쪽 잎에는 선을 거의 두지 않고 덩이의 둘레에만 */
#endif
#endif
}`;
export class Trees {
  constructor(life, r, q) {
    this.life = life; this.R = q === 'low' ? 46 : q === 'high' ? 110 : 76; this.uT3 = { value: this.R }; this.uFirst = { value: 1 }; this.g = new THREE.Group(); this.near = []; this.stamp = 0; const leaf = leafTex(q), M = (d, k, tint, o = {}) => new THREE.ShaderMaterial({ defines: d, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: shared({ uLeaf: { value: leaf }, uT3: this.uT3, uFirst: this.uFirst, uKind: { value: k }, uTint: { value: tint } }), ...o });
    life.mat.uniforms.uT3 = this.uT3; life.mat.uniforms.uFirst = this.uFirst; this.sp = {}; const soft = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
    for (const [k, [f, tint = NONE]] of Object.entries(SPEC)) { const base = f(), kk = [0, 3, 16, 18].includes(+k) ? .52 : 1, mesh = (mat) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const n in base.attributes) g.setAttribute(n, base.attributes[n]); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; this.g.add(m); return m; }; this.sp[k] = { base, tint, a: mesh(M({}, kk, tint)), b: mesh(M({ SOFT: 1 }, kk, tint, soft)), cap: 0 }; }
    this.bake(r, leaf, M);
  }
  /* 먼 나무의 그림: 모형을 옆에서 찍어 leaf.js의 그림판에 옮겨 적는다 */
  bake(r, leaf, M) {
    const at = this.life.mat.uniforms.uMap.value, cv = at.image, g = cv.getContext('2d'), S = cv.width / 4, Z = 512, rt = new THREE.WebGLRenderTarget(Z, Z), cam = new THREE.OrthographicCamera(-.5, .5, 1, 0, 0, 4), sc = new THREE.Scene(), t = document.createElement('canvas'), d = new Uint8Array(Z * Z * 4); t.width = t.height = Z; const tg = t.getContext('2d'), im = tg.createImageData(Z, Z), ca = r.getClearAlpha(), cc = r.getClearColor(new THREE.Color()); cam.position.set(0, 0, 2); r.setClearColor(0x2a3a2a, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    for (const [k, s] of Object.entries(this.sp)) { const m = new THREE.Mesh(s.base, M({ BAKE: 1 }, 1, s.tint)); m.frustumCulled = false; sc.add(m); r.setRenderTarget(rt); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, Z, Z, d); sc.remove(m); m.material.dispose(); for (let y = 0; y < Z; y++) im.data.set(d.subarray((Z - 1 - y) * Z * 4, (Z - y) * Z * 4), y * Z * 4); tg.putImageData(im, 0, 0); const X = (k % 4) * S, Y = Math.floor(k / 4) * S, b = S / 256; g.clearRect(X, Y, S, S); g.imageSmoothingQuality = 'high'; g.drawImage(t, X + b, Y + b, S - 2 * b, S - 4 * b); }
    r.setRenderTarget(null); r.setClearColor(cc, ca); rt.dispose(); at.needsUpdate = true;
  }
  /* 도사 둘레의 나무를 모은다 */
  update(p, cam) {
    const L = this.life; if (!this.at || Math.hypot(p.x - this.at[0], p.z - this.at[1]) > 4 || this.n !== L.stamp) {
      this.at = [p.x, p.z]; this.n = L.stamp; this.stamp++; const R = this.R + 6, B = {}, N = this.near = [];
      for (const c of [...L.p.values(), ...L.sites.values()]) { const T = c.T; if (!T) continue; if (c.u !== undefined && (Math.abs(p.x - c.ox - 280) > 620 || Math.abs(p.z - c.oz - 280) > 620)) continue; for (let i = 0; i < T.length; i += 8) { const x = T[i] + c.ox, z = T[i + 2] + c.oz, d = Math.hypot(x - p.x, z - p.z); if (d > R) continue; const k = Math.floor(T[i + 3] + 1e-4); if (!this.sp[k]) continue; const o = { x, y: T[i + 1] + c.oy, z, k, d, w: T[i + 4], h: T[i + 5], a: T, i, r: this.girth(k, T[i + 5]) }; N.push(o); (B[k] ||= []).push(o); } }
      for (const [k, s] of Object.entries(this.sp)) { const l = B[k]; s.n = l ? l.length : 0; s.a.visible = s.n > 0; s.l = l; if (!l) { s.b.visible = false; continue; } l.sort((a, b) => a.d - b.d); if (l.length > s.cap) { s.cap = l.length + 24; for (const m of [s.a, s.b]) m.geometry.dispose(); s.I = new THREE.InstancedBufferAttribute(new Float32Array(s.cap * 4), 4); s.S = new THREE.InstancedBufferAttribute(new Float32Array(s.cap * 4), 4); s.D = new THREE.InstancedBufferAttribute(new Float32Array(s.cap * 2), 2); for (const m of [s.a, s.b]) { m.geometry.setAttribute('aI', s.I); m.geometry.setAttribute('aS', s.S); m.geometry.setAttribute('aD', s.D); } } l.forEach((o, i) => { s.I.setXYZW(i, o.x, o.y, o.z, 0); s.S.setXYZW(i, o.w, o.h, o.a[o.i + 6], o.a[o.i + 7]); s.D.setXY(i, o.a[o.i], o.a[o.i + 2]); }); s.I.needsUpdate = s.S.needsUpdate = s.D.needsUpdate = true; s.a.geometry.instanceCount = l.length; }
    }
    /* 옅어지는 조각은 눈 가까운 몇 그루만 다시 그린다 */
    const C = cam.position; for (const s of Object.values(this.sp)) if (s.l) { let n = 0; const reach = (this.uFirst.value ? 4 : 14); s.l.forEach((o, i) => { if (Math.hypot(o.x - C.x, o.z - C.z) < reach + o.w * .5) n = i + 1; }); s.b.visible = n > 0; s.b.geometry.instanceCount = n; }
  }
  /* (둘레 R 안의 나무마다 한 번씩) */
  gather(p, R, f) { const L = this.life; for (const c of [...L.p.values(), ...L.sites.values()]) { const T = c.T; if (!T) continue; if (c.u !== undefined && (Math.abs(p.x - c.ox - 280) > 620 || Math.abs(p.z - c.oz - 280) > 620)) continue; for (let i = 0; i < T.length; i += 8) { const x = T[i] + c.ox, z = T[i + 2] + c.oz; if (Math.abs(x - p.x) > R || Math.abs(z - p.z) > R) continue; const k = Math.floor(T[i + 3] + 1e-4); f(x, z, [T[i], T[i + 2]], k, T[i + 4], T[i + 5], this.girth(k, T[i + 5])); } } }
  girth(k, h) { return k === 7 || !this.sp[k] ? 0 : h * ({ 17: .034, 0: .028, 2: 0, 10: .02 }[k] ?? .022); }
  /* 줄기에 부딪치는가 */
  trunk(x, y, z, x0, z0) { for (const o of this.near) if (o.r && y < o.y + o.h * .3 && y > o.y - 3) { const d = Math.hypot(o.x - x, o.z - z); if (d < o.r + .30 && d < Math.hypot(o.x - x0, o.z - z0)) return true; } return false; }
  clear() { this.at = null; this.near = []; for (const s of Object.values(this.sp)) { s.l = null; s.a.visible = s.b.visible = false; } }
}
