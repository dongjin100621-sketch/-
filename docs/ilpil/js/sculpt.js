/* 돌을 깎는 곳: 부드럽게 이어 붙인 덩어리(거리장)를 그물로 떠서 불상을 만들고, 결을 주어 바위 벼랑과 돌기둥을 세운다 */
import * as THREE from './three.module.min.js';
import { noise, clamp, lerp, smooth, rng } from './util.js';
const H = Math.hypot, mn = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, mx = (a, b, k) => -mn(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const k0 = H(x / a, y / b, z / c), k1 = H(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, A, B, r, q) => { const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return H(px - bx * t, py - by * t, pz - bz * t) - (r + (q - r) * t); };
const rbox = (x, y, z, a, b, c, r) => { const p = Math.abs(x) - a + r, q = Math.abs(y) - b + r, s = Math.abs(z) - c + r; return H(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(p, q, s), 0) - r; };
/* 거리장 f 를 한 칸 s 의 그물로 뜬다 (surface nets) */
function net(f, lo, hi, s) {
  const nx = Math.ceil((hi[0] - lo[0]) / s) + 1, ny = Math.ceil((hi[1] - lo[1]) / s) + 1, nz = Math.ceil((hi[2] - lo[2]) / s) + 1, D = new Float32Array(nx * ny * nz).fill(9), id = (i, j, k) => (k * ny + j) * nx + i, B = 5;
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) { const d = f(lo[0] + (I + B / 2) * s, lo[1] + (J + B / 2) * s, lo[2] + (K + B / 2) * s); if (Math.abs(d) > B * s * 1.35) { if (d < 0) for (let k = K; k < Math.min(nz, K + B); k++) for (let j = J; j < Math.min(ny, J + B); j++) for (let i = I; i < Math.min(nx, I + B); i++) D[id(i, j, k)] = -9; continue; } for (let k = K; k < Math.min(nz, K + B); k++) for (let j = J; j < Math.min(ny, J + B); j++) for (let i = I; i < Math.min(nx, I + B); i++) D[id(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s); }
  const V = [], ix = [], at = new Int32Array(D.length).fill(-1), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); n++; } if (n) { at[id(i, j, k)] = V.length / 3; V.push(lo[0] + (i + x / n) * s, lo[1] + (j + y / n) * s, lo[2] + (k + z / n) * s); } }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? ix.push(a, b, c, a, c, d) : ix.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[id(i, j, k)] < 0; if (a !== D[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], a); if (a !== D[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], a); if (a !== D[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], a); }
  const N = new Float32Array(V.length), h = s * .35; for (let i = 0; i < V.length; i += 3) { const [x, y, z] = [V[i], V[i + 1], V[i + 2]], a = f(x + h, y, z) - f(x - h, y, z), b = f(x, y + h, z) - f(x, y - h, z), c = f(x, y, z + h) - f(x, y, z - h), l = H(a, b, c) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l; }
  return { V, N, ix };
}
/* 낙산대불: 두 다리를 내리고 앉아 손을 무릎에 얹은 미륵. 발바닥이 y=0, 앞이 +z, 키 71 */
const fold = (t, a) => { const s = Math.abs(((t % 1) + 1) % 1 - .5) * 2; return (s * s * (3 - 2 * s) - .5) * a; };
function body(X, y, z) {
  const x = Math.abs(X); let d;
  /* 다리와 무릎, 두 다리 사이로 늘어진 옷자락 */
  const shin = cap(x, y, z, [6.7, 4, 8], [7.5, 25.6, 7.6], 3.7, 4.7), thigh = cap(x, y, z, [7.5, 26.3, 7], [5.6, 27.5, -8], 4.9, 6.2); let leg = mn(shin, thigh, 2.4);
  const drape = rbox(x, y - 15.5, z - 4.6, 6.6, 12.5, 3.4, 2.6); leg = mn(leg, drape, 3); leg += Math.sin((y + x * x * .11) * 1.75) * .11 * smooth(7, 3.5, x) * smooth(3, 7, y) * smooth(29, 24, y) + fold((x * 1.1 + y * .06) / 1.7, .22) * smooth(5.5, 8, x) * smooth(24, 18, y);
  leg = mx(leg, 3.1 + Math.sin(x * 1.5) * .25 - y, .8); d = leg;
  /* 몸통 */
  let t = mn(ell(x, y - 29, z + 9, 13.6, 8.5, 8.6), ell(x, y - 40, z + 9.4, 11, 15.5, 7.2), 5); t = mn(t, ell(x, y - 47.6, z + 8.8, 11.6, 7.6, 7), 4); t = mn(t, cap(x, y, z, [0, 52, -9.6], [9.8, 50.4, -9.8], 4.1, 4.3), 4);
  /* 팔과 소매 */
  let arm = mn(cap(x, y, z, [12, 49.6, -9.6], [14, 37, -6.4], 4, 3.7), cap(x, y, z, [14, 37, -6.4], [9.6, 32.8, 5.6], 3.7, 2.5), 2.2); arm = mn(arm, ell(x - 13.2, y - 33.4, z + 3.4, 3.4, 6.4, 5.4), 3); arm += fold((y * .8 + z * .75) / 2.5, .32) * smooth(8, 11, x);
  t += fold((y + (x - 3) * .95 - z * .12) / 2.5, .36) * smooth(33, 37, y) * smooth(.4, 1.6, x - Math.max(0, y - 37.5) * .42) * smooth(-6.5, -4, z); d = mn(d, mn(t, arm, 2.2), 2.4);
  /* 가슴이 드러난 옷깃 */
  const open = Math.max(x - (y - 38) * .44, 38.6 - y); if (z > -9 && y > 37 && y < 55) d += (smooth(.7, -.7, open) * .5 - smooth(1.7, .3, Math.abs(open - .9)) * .5) * smooth(55, 51, y);
  /* 손: 손등과 다섯 손가락 */
  let hand = rbox(x - 8.1, y - 32.2 + (z - 8) * .06, z - 8, 2.7, 1, 3.4, .9); for (let i = 0; i < 4; i++) { const q = 6 + i * 1.4, e = i === 0 || i === 3 ? 1 : 0; hand = mn(hand, mn(cap(x, y, z, [q, 32, 10.6], [q, 31.2, 13 - e * .4], .72, .68), cap(x, y, z, [q, 31.2, 13 - e * .4], [q + .05, 28.4 + e * .7, 13.6 - e * .3], .68, .56), .3), .45); } hand = mn(hand, cap(x, y, z, [5.6, 32, 6.6], [4.5, 30.9, 9.8], .85, .62), .5); d = mn(d, hand, .5);
  /* 발 */
  let foot = rbox(x - 6.7, y - 1.7, z - 12.6, 3.3, 1.7, 6.2, 1.3); foot = mn(foot, ell(x - 6.7, y - 2.6, z - 10, 3.1, 3.3, 5.4), 1.4); for (let i = 0; i < 5; i++) foot = mn(foot, ell(x - 4.2 - i * 1.25, y - 1.1, z - 18.6 + i * i * .09, i ? .62 : .85, .85, 1.2), .3); d = mn(d, foot, .7);
  return mn(d, cap(x, y, z, [0, 53, -9.2], [0, 60, -8.4], 3.9, 3.4), 1.6);
}
function head(X, y, z) {
  const x = Math.abs(X); let d = mn(ell(x, y - 63.4, z + 7.8, 5, 6.2, 5.3), ell(x, y - 60, z + 7, 4.5, 4, 4.6), 2.2); d = mn(d, ell(x - 2.5, y - 60.6, z + 4.4, 1.9, 2.1, 1.7), 1.6); d = mn(d, ell(x, y - 57.3, z + 4.2, 1.7, 1.2, 1.2), 1.2);
  /* 눈두덩을 파고 반쯤 감은 눈을 얹는다 */
  d = mx(d, -ell(x - 2.25, y - 63.15, z + 1.55, 1.8, .85, .9), 1); d = mn(d, ell(x - 2.15, y - 62.95, z + 3.25, 1.45, .72, .95), .25); d = mx(d, -rbox(x - 2.15, y - 62.62 - (x - 2.15) ** 2 * .09, z + 2.25, 1.35, .09, .55, .05), .15);
  d = mn(d, cap(x, y, z, [1, 64.35, -2.5], [2.5, 64.95, -2.95], .16, .2), .8); d = mn(d, cap(x, y, z, [2.5, 64.95, -2.95], [4.1, 64.3, -4.2], .2, .14), .8);
  /* 코와 입 */
  d = mn(d, cap(x, y, z, [0, 64, -2.35], [0, 60.9, -1.75], .42, .74), .55); d = mn(d, ell(x - .72, y - 60.7, z + 2.15, .5, .42, .55), .3); d = mx(d, -ell(x, y - 59.95, z + 1.9, .35, .55, .3), .25);
  d = mn(d, ell(x, y - 59.2 + x * x * -.07, z + 2.75, 1.55, .32, .62), .2); d = mn(d, ell(x, y - 58.5 + x * x * -.05, z + 2.8, 1.2, .38, .66), .2);
  /* 어깨까지 늘어진 귀 */
  let ear = ell(x - 5.35, y - 61.6, z + 8, .8, 3.9, 1.5); ear = mx(ear, -ell(x - 6, y - 62.2, z + 7.6, .6, 2.2, .7), .4); d = mn(d, ear, .5);
  /* 목의 세 줄 주름 */
  d = mn(d, cap(x, y, z, [0, 53, -8.8], [0, 59, -8], 3.9, 3.3) - Math.abs(Math.sin((y - 53) * 1.7)) * .16, .9);
  /* 머리카락 자리와 육계 */
  const hy = 66.1 + Math.max(0, 1.2 - x * .4) * -.35 - smooth(3, 5.2, x) * 4.4 - smooth(-6, -11, z) * 6; let hair = ell(x, y - 64.7, z + 8.5, 5.75, 5.6, 5.9); hair = mx(hair, hy - y, .4); hair = mn(hair, ell(x, y - 70, z + 8.7, 3, 1.9, 3), 1.1); return mn(d, hair, .25);
}
const hairY = (x, z) => 66.1 + Math.max(0, 1.2 - x * .4) * -.35 - smooth(3, 5.2, x) * 4.4 - smooth(-6, -11, z) * 6;
let BUD = null;
export function buddhaMesh() {
  if (BUD) return BUD; const P = [], N = [], C = [], c1 = new THREE.Color(), pal = ['#bca48b', '#a98f78', '#927965', '#cdb79d', '#6d6355', '#76784f', '#5a524a', '#a3604f'].map((h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace));
  const put = ({ V, N: n, ix }, hd) => { const S = []; for (let i = 0; i < V.length; i += 3) { const x = V[i], y = V[i + 1], z = V[i + 2], ny = n[i + 1], q = Math.abs(x);
    const a = noise(x * .5 + 40, y * .16 + 9), b = noise(x * .9 + 9, y * .9 + z * .7 + 50); c1.copy(pal[0]).lerp(pal[1], a).lerp(pal[2], smooth(.55, .85, b) * .6);
    c1.lerp(pal[4], smooth(.58, .8, noise(x * 1.5 + 70, y * .1 + z * .2 + 3)) * (hd ? .16 : .42) * smooth(.75, .1, Math.abs(ny))); c1.lerp(pal[5], smooth(.45, .9, ny) * smooth(.3, .6, noise(x * .35 + 5, z * .35 + 20)) * (hd ? .25 : .75)); const low = smooth(16, 1, y); c1.lerp(pal[2], low * .35);
    if (hd) { const face = smooth(-9, -6, z); c1.lerp(pal[3], face * .6); if (y > hairY(q, z) - .15 && z < -2) c1.copy(pal[6]).lerp(pal[4], b * .5); else { if (Math.abs(y - 62.62 - (q - 2.15) ** 2 * .09) < .2 && Math.abs(q - 2.15) < 1.45 && z > -4.6) c1.copy(pal[6]); if (q < 1.6 - Math.abs(y - 58.85) * .9 && Math.abs(y - 58.85) < .75 && z > -4) c1.lerp(pal[7], .2); if (z > -4.8 && y > 64.3 && y < 65.35 && q > .7 && q < 4 && ny < .4) c1.lerp(pal[6], .12); } }
    /* 옷 주름의 골을 어둡게 */
    const f = hd ? head : body, o = f(x + n[i] * 1.3, y + ny * 1.3, z + n[i + 2] * 1.3); c1.multiplyScalar(.70 + .30 * clamp(o / 1.3) + .06 * a); S.push(c1.r, c1.g, c1.b); }
  for (let t = 0; t < ix.length; t += 3) { const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2]; if ((uy * vz - uz * vy) * n[a] + (uz * vx - ux * vz) * n[a + 1] + (ux * vy - uy * vx) * n[a + 2] < 0) { const q = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = q; } }
  for (const j of ix) { for (let k = 0; k < 3; k++) { P.push(V[j * 3 + k]); N.push(n[j * 3 + k]); C.push(S[j * 3 + k]); } } };
  put(net(body, [-19, -1, -19], [19, 58, 22], .55)); put(net(head, [-7.5, 53, -15.5], [7.5, 73, .5], .24), 1);
  /* 소라 모양 머리카락 */
  const ico = new THREE.IcosahedronGeometry(1, 0), A = ico.attributes.position.array, R = rng(8); for (let i = 0; i < 900; i++) { const y = 1 - i / 900 * 1.7, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399963; let px = Math.cos(a) * r * 5.75, py = 64.7 + y * 5.6, pz = -8.5 + Math.sin(a) * r * 5.9; if (py < hairY(Math.abs(px), pz) + .1) continue; if (H(px / 3, (pz + 8.7) / 3) < 1) py = Math.max(py, 70 + 1.9 * Math.sqrt(Math.max(0, 1 - (px / 3) ** 2 - ((pz + 8.7) / 3) ** 2))); const s = .42; c1.copy(pal[6]).multiplyScalar(.8 + R() * .35); for (let k = 0; k < A.length; k += 3) { P.push(px + A[k] * s, py + A[k + 1] * s, pz + A[k + 2] * s); N.push(A[k], A[k + 1], A[k + 2]); C.push(c1.r, c1.g, c1.b); } }
  return (BUD = { P, N, C });
}
/* 바위 벼랑. path [[x,z]…] 를 따라 높이 h(t) 만큼 세우고 뒤로 덮는다. 바깥은 진행 방향의 오른쪽 */
const facet = (out, a, b, c, col) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = H(x, y, z) || 1; for (const p of [a, b, c]) out.P.push(...p); for (let i = 0; i < 3; i++) out.N.push(x / l, y / l, z / l); const q = col(a, y / l); for (let i = 0; i < 3; i++) out.C.push(q.r, q.g, q.b); };
const tint = (cols, seed) => { const K = cols.map((h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace)), o = new THREE.Color(); return (p, ny) => { const [x, y, z] = p, st = noise(y * .42 + seed, noise(x * .05 + seed, z * .05) * 3), a = noise(x * .3 + seed, y * .5 + z * .3); o.copy(K[0]).lerp(K[1], st).lerp(K[2], smooth(.62, .86, noise(x * .45 + z * .45 + seed * 3, y * .06)) * .7); o.multiplyScalar(.84 + a * .32); return o.lerp(K[3], smooth(.35, .8, ny) * (ny > .9 ? .9 : .9 * smooth(.35, .6, noise(x * .12 + seed, y * .12 + z * .1)))); }; };
export function crag(path, h, { seed = 1, step = 2.2, amp = 5, deep = 16, base = -8, cols }) {
  const L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1] + H(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const T = L.at(-1), n = Math.round(T / step), out = { P: [], N: [], C: [], tops: [] }, col = tint(cols, seed);
  const at = (d) => { let i = 1; while (i < L.length - 1 && L[i] < d) i++; const t = clamp((d - L[i - 1]) / (L[i] - L[i - 1])), a = path[i - 1], b = path[i]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), b[0] - a[0], b[1] - a[1]]; }, G = [];
  for (let i = 0; i <= n; i++) { const d = i / n * T, [x, z] = at(d), a = at(Math.max(0, d - 5)), b = at(Math.min(T, d + 5)); let tx = b[0] - a[0], tz = b[1] - a[1]; const l = H(tx, tz); tx /= l; tz /= l; const nx = -tz, nz = tx, top = h(i / n) + (noise(d / 9, seed * 7) - .5) * 9, m = Math.round((h(.5) - base) / step), c = [];
    for (let j = 0; j <= m; j++) { const y = base + (top - base) * j / m, q = noise(d / 13 + seed, y / 40), r = 1 - Math.abs(noise(d / 7, y / 26 + seed) * 2 - 1), s = noise(d / 2.6, y / 3.4 + seed * 5), y2 = y / 6.5 + q * 1.4, led = smooth(.55, 1, y2 - Math.floor(y2)) * smooth(.4, .75, noise(d / 19 + seed, Math.floor(y2) * 1.7)), e = (q - .5) * amp * 1.6 + (r - .6) * amp + (s - .5) * 1.8 + led * 1.5 - (j / m) ** 2 * amp * .7 + (1 - j / m) ** 3 * 2.5; c.push([x + nx * e, y + (s - .5) * .6, z + nz * e]); if (j > 2 && j < m - 1 && noise(i * 3.7 + seed, j * 2.9) > .86) out.tops.push([x + nx * (e + .3), y, z + nz * (e + .3), 0]); }
    const e = c[m]; for (const [w, u] of [[.18, 1.4], [.45, 1.2], [.75, -3], [1, -26]]) c.push([e[0] - nx * deep * w, e[1] + u + noise(d / 6 + w * 9, seed) * 2, e[2] - nz * deep * w]); if (i % 3 === 1) { const o = c[m + 1 + (i % 2)]; out.tops.push([o[0], o[1], o[2], 3.4]); } G.push(c); }
  for (let i = 0; i < n; i++) for (let j = 0; j < G[i].length - 1; j++) { const a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1]; if ((i + j) & 1) { facet(out, a, b, c, col); facet(out, a, c, d, col); } else { facet(out, a, b, d, col); facet(out, b, c, d, col); } } return out;
}
/* 홀로 선 돌기둥: 켜켜이 쌓인 층마다 굵기가 다르고 세로로 금이 간다 */
export function pillar(out, x, y, z, w, h, seed, { cols, n = 11, taper = .25, lay = 6, sharp = 0 }) {
  const col = tint(cols, seed), m = clamp(Math.round(h / lay), 5, 46), G = [], bx = (noise(seed, 3) - .5) * w * .5, bz = (noise(seed, 8) - .5) * w * .5;
  for (let j = 0; j <= m; j++) { const t = j / m, c = [], q = noise(seed * 1.7, j * .9), led = noise(seed * 3.1, Math.floor(j * lay / 11) * 1.9), l = (1 - taper * t) * (.80 + noise(seed * 1.7, j * lay / 10) * .26 + led * .10) * (1 + (1 - t) ** 4 * .35) * (sharp ? 1 - sharp * smooth(.55, 1, t) : 1); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, e = i / n * 11, rg = 1 - Math.abs(noise(Math.sin(a) * 2.6 + seed * 5, Math.cos(a) * 2.6 + j * lay * .008) * 2 - 1), k = .82 + .30 * noise(Math.sin(a) * 1.8 + seed * 9 + 40, Math.cos(a) * 1.8 + j * lay * .018 + 40) - .20 * rg ** 5 + .14 * (noise(e * 2.3 + seed, j * lay / 11) - .5); c.push([x + bx * t + Math.sin(a) * w * l * k, y + h * t + (noise(i + seed, j) - .5) * lay * .3 * (t < 1 ? 1 : 1.6), z + bz * t + Math.cos(a) * w * l * k * .86]); } G.push(c); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, a = G[j][i], b = G[j][k], c = G[j + 1][k], d = G[j + 1][i]; if ((i + j) & 1) { facet(out, a, b, c, col); facet(out, a, c, d, col); } else { facet(out, a, b, d, col); facet(out, b, c, d, col); } }
  const o = [x + bx, y + h + w * (sharp ? .5 : .1), z + bz]; for (let i = 0; i < n; i++) facet(out, G[m][i], G[m][(i + 1) % n], o, col); return out;
}
/* 벼랑에 덧대는 암괴: 높이가 다른 돌기둥 서넛이 맞붙은 덩어리. 폭과 높이를 1로 본다. 앞(+z)이 골짜기 쪽 */
export const cragGeo = (seed) => { const o = { P: [], N: [], C: [] }, R = rng(seed * 131), cols = ['#eceef0', '#d5d8dc', '#a9adb3', '#5f7a3c'], n = 3 + (seed % 2); for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5, m = 1 - Math.abs(t) * 1.1; pillar(o, t * 10 + (R() - .5) * 2, 0, (R() - .5) * 3 - Math.abs(t) * 2, 3.9 + R() * 1.8, 11.4 * (.62 + .38 * m * (.7 + R() * .4)), seed * 7 + i, { cols, n: 7 + (i % 2) * 2, taper: .30 + R() * .15, lay: 1.9, sharp: .22 + R() * .24 }); }
  /* 층마다 어긋나 앉은 돌: 꼭대기로 갈수록 뒤로 물러나고 옆으로 조금 쏠린다 */ const le = (R() - .5) * .3; for (let i = 0; i < o.P.length; i += 3) { const y = o.P[i + 1] / 12; o.P[i] += y * y * le * 12; o.P[i + 2] -= y * y * 2.6; } for (let i = 0; i < o.P.length; i++) o.P[i] /= 12; return o; };
/* 굴러 있는 바위 */
export const rockGeo = (seed) => { const g = new THREE.IcosahedronGeometry(1, 1), A = g.attributes.position.array, out = { P: [], N: [], C: [] }, w = new THREE.Color(), f = (i) => { const x = A[i], y = A[i + 1], z = A[i + 2], r = .72 + .5 * noise(x * 1.7 + seed * 9 + 20, y * 1.7 + z * 2.1 + 30), t = Math.min(1, r); return [x * r * 1.1, Math.max(-.35, y * r * .78), z * t]; }; for (let i = 0; i < A.length; i += 9) facet(out, f(i), f(i + 3), f(i + 6), (p, ny) => w.setScalar(.82 + noise(p[0] * 5 + seed, p[2] * 5) * .3 + ny * .1)); return out; };
