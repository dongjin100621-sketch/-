/* 고을 짓기: 지도에 적힌 건물의 넓이와 높이를 당·송 때의 집으로 옮긴다. 높이는 그대로 쓰지 않고 집의 종류를 고르는 데만 쓴다 */
import * as THREE from './three.module.min.js';
import { Kit } from './build.js';
import { lerp, clamp } from './util.js';
const POST = new THREE.CylinderGeometry(1, 1, 1, 7), BALL = new THREE.SphereGeometry(1, 8, 6);
/* 지붕의 종류: 0 우진각, 1 팔작, 2 맞배. 당의 지붕(st 0)은 낮고 처마가 깊고, 송의 지붕(st 1)은 가파르고 처마 끝이 날렵하게 들린다 */
const roof = (s, st, big, skirt) => { const ov = lerp(1.45, 1.10, st) * (big ? 1.15 : .74); s.RZ = s.d / 2 + ov; s.RX = s.w / 2 + (s.k === 2 ? .62 : ov); s.RH = s.RZ * lerp(.50, .74, st) * (skirt ? .52 : 1); s.L = lerp(.24, .68, st) * (skirt ? 1.5 : 1) * (s.k === 2 ? .45 : 1); return s; };
const at = (t) => Math.pow(Math.max(0, t), 1.45);
/* 한 채를 층으로 나눈다. 층마다 벽과 지붕이 하나씩이고, 아래층 지붕은 위층 벽을 두르는 차양이 된다 */
export function storeys({ w, d, lv = 1, big = 0, st, r }) {
  const S = []; let y = 0; for (let i = 0; i < lv; i++) { const q = 1 - i * .15, s = { w: w * q, d: d * q, h: i ? 2.75 : big ? (lv > 1 ? 3.6 : 4.2) : 2.9 + r * .35, y, red: big ? 1 : 0, up: i > 0 ? 1 : 0, skirt: i < lv - 1 ? 1 : 0 }; s.k = s.skirt ? 0 : big ? (r < .3 ? 0 : 1) : r < .62 ? 2 : 1; roof(s, st, big, s.skirt); S.push(s); if (s.skirt) { const n = q - .15, tz = 1 - d * n / 2 / s.RZ, tx = (1 - w * n / 2 / s.RX) / .62; y += s.h + s.RH * at(Math.min(tz, tx)) - .12; } }
  return S;
}
export const topOf = (S) => { const s = S.at(-1); return s.y + s.h + s.RH; };
/* 넓이와 높이로 고른 집: 1 살림집 한 채, 2 누각, 3 담을 두른 여러 채. 탑은 patch가 칸마다 많아야 하나 고른다 */
export const sort = (w, d, h) => { const a = w * d, l = Math.max(w, d); return a < 135 && l < 17 ? (h > 9 ? 2 : 1) : a < 330 && l < 22 ? (h > 6.5 ? 2 : 1) : 3; };
/* 담을 두른 한 터: 안채, 마주 보는 곁채, 앞담의 문. (s, f)는 터 가운데에서 오른쪽과 앞쪽으로 잰 자리 */
export function court(W, D, R) {
  const mw = Math.min(14.5, W - 5), md = clamp(D * .32, 6, 8.2), wl = clamp(D * .36, 5.6, 9), wd = 4.4, U = [{ s: 0, f: -D / 2 + md / 2 + 1.9, w: mw, d: md, ry: 0, big: 1, lv: R() < .16 ? 2 : 1 }];
  const f = D / 2 - wl / 2 - 3; if (W > 15.5) for (const q of [-1, 1]) if (R() < .88) U.push({ s: q * (W / 2 - wd / 2 - 1.5), f, w: wl, d: wd, ry: -q * Math.PI / 2, big: 0, lv: 1 });
  const g = 1.6, a = W / 2, b = D / 2, F = [[0, -b, W, 0], [-a, 0, D, 1], [a, 0, D, 1], [-(a + g) / 2, b, a - g, 0], [(a + g) / 2, b, a - g, 0]];
  return { U, F, gate: { s: 0, f: b, w: g }, tree: [[(R() - .5) * W * .3, D * .10 + R() * 2, 0], [-W * .16, D * .26, 1], [W * .17, D * .24, 1]] };
}
/* 여러 층 나무 탑. 여덟모나 네모, 층마다 줄어드는 몸과 처마, 난간, 불 켜진 창살문, 꼭대기의 상륜 */
export function pagoda(R, st) {
  const k = new Kit(), n = R() < .7 ? 8 : 4, lv = 5 + Math.floor(R() * 3), r0 = 5.2 + R() * 1.3, off = Math.PI / n, RED = '#a5402f', WOOD = '#6e4a34', WHITE = '#e4dac4', LAMP = '#ffd98a', STONE = '#b9b1a0', GOLD = '#d29a3a', tile = [.075, .088, .092], lift = lerp(.45, 1.05, st);
  const face = (r) => r * Math.cos(off), side = (r) => 2 * r * Math.sin(off), ring = (r, f) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; k.at(Math.sin(a) * face(r), 0, Math.cos(a) * face(r), a); f(i, side(r)); k.up(); } };
  const cap = (y, r, i, rh) => { /* 처마가 깊고 귀가 들린 지붕 한 겹 */ const o = { P: [], N: [], C: [] }, u = { P: [], N: [], C: [] }, m = 4, T = [0, .3, .65, 1], pt = (a, q, t) => { const e = lerp(r, i, t), c = Math.abs(q), z = face(e), x = q * side(e) / 2, A = a / n * Math.PI * 2; return [Math.sin(A) * z + Math.cos(A) * x, y + rh * Math.pow(t, 1.4) + lift * (1 - t) ** 3 * c ** 3, Math.cos(A) * z - Math.sin(A) * x]; }, tri = (g, a, b, c, col, dn) => { const e = [0, 1, 2].map((q) => b[q] - a[q]), f = [0, 1, 2].map((q) => c[q] - a[q]); let N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = (Math.hypot(...N) || 1) * (N[1] * dn < 0 ? -1 : 1); N = N.map((q) => q / l); for (const p of [a, b, c]) { g.P.push(...p); g.N.push(...N); g.C.push(...col); } };
    for (let a = 0; a < n; a++) for (let j = 0; j < m; j++) { const q0 = j / m * 2 - 1, q1 = (j + 1) / m * 2 - 1; for (let t = 0; t < 3; t++) { const A = pt(a, q0, T[t]), B = pt(a, q1, T[t]), C = pt(a, q1, T[t + 1]), D = pt(a, q0, T[t + 1]); tri(o, A, B, C, tile, 1); tri(o, A, C, D, tile, 1); } const dn = (p, h) => [p[0], p[1] - h, p[2]], A = pt(a, q0, 0), B = pt(a, q1, 0), C = dn(pt(a, q1, .7), rh * .62 + .1), D = dn(pt(a, q0, .7), rh * .62 + .1), w = j % 2 ? [.13, .05, .035] : [.17, .065, .04]; tri(u, dn(A, .16), dn(B, .16), C, w, -1); tri(u, dn(A, .16), C, D, w, -1); tri(u, A, B, dn(B, .16), [.10, .06, .04], -1); tri(u, A, dn(B, .16), dn(A, .16), [.10, .06, .04], -1); }
    k.mass(o, 1); k.mass(u, 0); };
  k.box(STONE, 0, -3, 0, r0 * 2.7, 4, r0 * 2.7); k.box('#e9e2d0', 0, 1, 0, r0 * 2.35, .5, r0 * 2.35); k.solid(0, 0, 0, r0 * 1.35, r0 * 1.35, -4, 1); for (let i = 0; i < 4; i++) { k.box(STONE, 0, -3, r0 * 1.35 + .2 + i * .4, 3.4, 3.9 - i * .3, .42); k.solid(0, r0 * 1.35 + .2 + i * .4, 0, 1.7, .21, -4, .9 - i * .3); }
  let y = 1.5; for (let i = 0; i < lv; i++) { const r = r0 * (1 - i * .092), h = i ? 2.9 - i * .09 : 3.8, nx = r0 * (1 - (i + 1) * .092), rh = .95;
    ring(r, (j, L) => { k.box(WHITE, 0, y, -.15, L, h, .3); k.add(POST, RED, L / 2, y + h / 2, 0, .2, h, .2); k.box(RED, 0, y + h - .62, .06, L, .26, .22); k.box(WOOD, 0, y, .05, L, .16, .2); const w = Math.min(1.7, L * .46), H = h * .56, b = y + (i || j % (n / 4) ? h * .20 : .1); k.box(LAMP, 0, b, .02, w, H, .06); for (let q = 0; q <= 4; q++) k.box(WOOD, (q / 4 - .5) * w, b, .05, .07, H, .08); for (let q = 0; q <= 4; q++) k.box(WOOD, 0, b + q / 4 * H - .035, .05, w + .1, .07, .08);
      /* 공포: 두 겹으로 내민 받침 */ for (let q = 0; q <= 2; q++) { const x = (q / 2 - .5) * L * .96; k.box('#7d3a28', x, y + h - .36, .22, .24, .2, .6); k.box('#8a5a34', x, y + h - .16, .42, .62, .18, 1.0); }
      if (i) { k.box(RED, 0, y + .72, .52, L + .4, .09, .09); k.box(RED, 0, y + .34, .52, L + .4, .06, .06); for (let q = 0; q <= 3; q++) k.box(RED, (q / 3 - .5) * (L + .3), y - .1, .52, .08, .84, .08); } });
    cap(y + h, r + 2.0 - i * .1, i < lv - 1 ? nx * .98 : .25, i < lv - 1 ? rh : 2.5); k.solid(0, 0, 0, face(r), face(r), y - .5, y + h); y += h + (i < lv - 1 ? rh * .8 : 2.4); }
  k.add(POST, GOLD, 0, y + 1.7, 0, .09, 3.6, .09); for (let i = 0; i < 5; i++) k.add(POST, GOLD, 0, y + .5 + i * .5, 0, .62 - i * .09, .1, .62 - i * .09); k.add(BALL, GOLD, 0, y + 3.5, 0, .22, .3, .22);
  return { geo: k.geo(), solids: k.solids, r: r0 * 1.4, h: y };
}
