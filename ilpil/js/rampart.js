/* 성벽과 봉수대. 능선이나 성터의 조절점을 Catmull-Rom 스플라인으로 잇고, 그 위에 같은 토막을 InstancedMesh 로 늘어놓는다.
   자리는 관문의 어림 좌표이고, 능선을 따라가는 길은 땅의 높이에서 셈한 연출이다. 실제 유적의 선이 아니다 */
import * as THREE from './three.module.min.js';
import { O, fine, toXZ, lonU, latV } from './geo.js';
import { maskAt } from './mvt.js';
import { MAT, DEPTH } from './build.js';
import { Mason } from './songkit.js';
import { hash, clamp } from './util.js';
/* ridge: 가까운 등성이를 찾아 올라 양쪽으로 half 미터씩 / ring: 네모난 성터 [남, 서, 북, 동]. 문은 변마다 둘 */
export const RAMPARTS = [
  { id: 'zijing', kind: 'ridge', name: '자형관 능선', lat: 39.436, lon: 115.166, half: 2400, mat: 'stone' },
  { id: 'daoma', kind: 'ridge', name: '도마관 능선', lat: 39.08, lon: 114.63, half: 2400, mat: 'stone' },
  { id: 'feihu', kind: 'ridge', name: '비호구 능선', lat: 39.70, lon: 114.62, half: 2100, mat: 'earth' },
  { id: 'jingxing', kind: 'ridge', name: '정형 능선', lat: 38.03, lon: 114.10, half: 2100, mat: 'stone' },
  { id: 'gubeikou', kind: 'ridge', name: '고북구 능선', lat: 40.69, lon: 117.16, half: 2400, mat: 'earth' },
  { id: 'songting', kind: 'ridge', name: '송정관 능선', lat: 40.40, lon: 118.33, half: 2100, mat: 'stone' },
  /* 『요사』 지리지: 둘레 36리, 높이 3장, 문 여덟. 자리는 연구마다 다른 어림값이다 */
  { id: 'nanjing', kind: 'ring', name: '요나라 남경성', box: [39.874, 116.325, 39.902, 116.367], mat: 'rammed' },
];
const STEP = 6, MATS = { stone: { c: ['#958f82', '#867f72', '#a29a8a', '#7d786d'], b: 4.2, t: 1.9, h: 3.5, k: 5, j: .9 }, earth: { c: ['#b3946a', '#a98a60', '#bd9f75', '#a18259'], b: 5, t: 2.2, h: 3.4, k: 0, j: .7 }, rammed: { c: ['#b89a70', '#ad8f65', '#c1a47b', '#a68860'], b: 8.5, t: 5, h: 8, k: 0, j: .3 } };
/* 토막 하나: 아래가 넓고 위가 거칠게 닳은 벽. 켜마다 조금씩 어긋난 돌이나 다진 흙 */
function piece(M) { const m = new Mason(), n = 4, z = [-STEP / 2 - .25, -STEP / 6, STEP / 6, STEP / 2 + .25], r = (i, j) => hash(i * 7 + 3, j * 13 + 5) - .5, X = (j, i) => { const t = j / n; return (M.b + (M.t - M.b) * t) / 2 + (i % 3 ? r(i, j) * .7 : 0) * (j ? 1 : 0); }, Y = (j, i) => M.h * j / n + (j === n && i % 3 ? r(i, 9) * M.j : 0); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const q = (j, a) => [s * X(j, a + (s > 0 ? 0 : 0)), Y(j, a), z[a]], f = (a, b, c, d, e) => (s > 0 ? m.quad(a, b, c, d, e, M.k) : m.quad(b, a, d, c, e, M.k)); const lo = (a) => [s * (M.b / 2 + .9), -5, z[a]]; f(lo(i + 1), lo(i), q(0, i), q(0, i + 1), M.c[3]); for (let j = 0; j < n; j++) f(q(j, i + 1), q(j, i), q(j + 1, i), q(j + 1, i + 1), M.c[(i + j * 2 + (s > 0 ? 1 : 0)) % 4]); } for (let i = 0; i < 3; i++) m.quad([-X(n, i + 1), Y(n, i + 1), z[i + 1]], [X(n, i + 1), Y(n, i + 1), z[i + 1]], [X(n, i), Y(n, i), z[i]], [-X(n, i), Y(n, i), z[i]], M.c[2], M.k); return m.geo(); }
/* 봉수대: 위로 좁아지는 네모난 대, 꼭대기에 낮은 턱과 땔나무 더미 */
function beacon(M) { const m = new Mason(), H = M.h + 4.4, w = M.b + 3.4; m.box(M.c[1], M.k, 0, -5, 0, w + .8, 5.2, w + .8); m.box(M.c[0], M.k, 0, 0, 0, w, H, w, .95); const t = w - 2; for (const [x, z, a, b] of [[0, t / 2, t, .5], [0, -t / 2, t, .5], [t / 2, 0, .5, t], [-t / 2, 0, .5, t]]) m.box(M.c[2], M.k, x, H, z, a, .75, b); for (let i = 0; i < 4; i++) m.box(i % 2 ? '#6d5238' : '#8a6a48', 3, 0, H + i * .3, 0, i % 2 ? 1.8 : .5, .3, i % 2 ? .5 : 1.8); return m.geo(); }
/* 성문 자리: 벽이 끊긴 양옆의 대와 문루 */
function gatehouse(M) { const m = new Mason(); for (const s of [-1, 1]) m.box(M.c[0], M.k, s * 0, -4, s * 6.4, M.b + 2, M.h + 4.4, 7, .5); m.box('#5a4531', 3, 0, M.h - 1.6, 0, M.t + 1.6, .5, 7); m.box(M.c[2], M.k, 0, M.h - 1.1, 0, M.t + 2.4, 1.5, 7.4); m.box('#8a6b4c', 3, 0, M.h + .4, 0, 4.6, 3, 11); const y = M.h + 3.4, p = [[-3.6, y, -7], [3.6, y, -7], [3.6, y, 7], [-3.6, y, 7]], a = [0, y + 2.5, -4.4], b = [0, y + 2.5, 4.4]; m.quad(p[2], p[1], a, b, '#565b5b', 1); m.quad(p[0], p[3], b, a, '#565b5b', 1); m.quad(p[1], p[0], a, a, '#4e5456', 1); m.quad(p[3], p[2], b, b, '#4e5456', 1); return m.geo(); }
/* 조절점을 부드럽게 잇는다. 고른 간격으로 잘라 [x, z] 를 돌려준다 */
export function spline(P, step = STEP) { const o = [], at = (i) => P[clamp(i, 0, P.length - 1)]; let rest = 0; for (let i = 0; i < P.length - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), l = Math.hypot(c[0] - b[0], c[1] - b[1]), n = Math.max(4, Math.ceil(l / 1.5)); let q = b; for (let k = 1; k <= n; k++) { const t = k / n, f = (j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t), r = [f(0), f(1)]; let e = Math.hypot(r[0] - q[0], r[1] - q[1]); while (rest + e >= step) { const g = (step - rest) / e; q = [q[0] + (r[0] - q[0]) * g, q[1] + (r[1] - q[1]) * g]; o.push(q); e = Math.hypot(r[0] - q[0], r[1] - q[1]); rest = 0; } rest += e; q = r; } } return o; }
const KEEP = { ridge: 5200, ring: 5200 };
export class Ramparts {
  constructor(g) { this.g = new THREE.Group(); g.add(this.g); this.live = new Map(); this.G = {}; this.chunks = []; this.job = null; this.stamp = 0; this.L = RAMPARTS.map((q) => (q.kind === 'ring' ? { ...q, u: lonU((q.box[1] + q.box[3]) / 2), v: latV((q.box[0] + q.box[2]) / 2) } : { ...q, u: lonU(q.lon), v: latV(q.lat) })); }
  /* 성벽이 지나는 자리의 조절점. 땅의 자료가 덜 왔으면 null */
  *trace(q) {
    const S = O.S, H = (x, z) => fine(q.u + x / S, q.v + z / S);
    if (q.kind === 'ring') { const [a, b, c, d] = q.box, P = [[a, b], [c, b], [c, d], [a, d]].map(([la, lo]) => [(lonU(lo) - q.u) * S, (latV(la) - q.v) * S]), R = []; for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4], l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.floor(l / STEP), W = []; for (let k = 0; k <= n; k++) W.push([A[0] + (B[0] - A[0]) * k / n, A[1] + (B[1] - A[1]) * k / n, Math.abs(k / n - .32) * l < 11 || Math.abs(k / n - .68) * l < 11 ? 1 : 0]); R.push(W); } return R; }
    let best = null, bh = -1e9; for (let i = 0; i < 160; i++) { const t = i * 2.4, r = 40 + Math.sqrt(i) * 62, x = Math.sin(t) * r, z = Math.cos(t) * r, h = H(x, z); if (h !== h) return null; if (h - r * .12 > bh) { bh = h - r * .12; best = [x, z]; } if (i % 40 === 39) yield; }
    /* 한 걸음마다 둘레보다 높은 쪽으로 튼다: 멀리와 가까이를 함께 보아 등성이를 놓치지 않는다 */
    const walk = function* (a0) { let [x, z] = best, a = a0; const P = []; for (let i = 0; i < q.half / 45; i++) { let bs = -1e9, ba = a; const h0 = H(x, z); for (let t = -6; t <= 6; t++) { const A = a + t * .15, f = (r) => H(x + Math.sin(A) * r, z + Math.cos(A) * r), h = f(45) + f(110) * .55 + f(200) * .25 - Math.abs(t) * 1.4; if (h !== h) return null; if (h > bs) { bs = h; ba = A; } } a = ba; const X = x + Math.sin(a) * 45, Z = z + Math.cos(a) * 45, h1 = H(X, Z); if (Math.abs(h1 - h0) > 40 && P.length > 6) break; if (P.length > 8 && P.slice(0, -8).some((p) => Math.hypot(p[0] - X, p[1] - Z) < 70)) break; x = X; z = Z; P.push([x, z]); if (i % 12 === 11) yield; } return P; };
    let a0 = 0, m = -1e9; for (let i = 0; i < 24; i++) { const t = i * .2618, h = H(best[0] + Math.sin(t) * 220, best[1] + Math.cos(t) * 220); if (h !== h) return null; if (h > m) { m = h; a0 = t; } } const A = yield* walk(a0), B = A && (yield* walk(a0 + Math.PI)); if (!B) return null; const C = [...B.reverse(), best, ...A]; return [spline(C.map((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)]; return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4]; })).map((p) => [...p, 0])];
  }
  *make(q) {
    const S = O.S, M = MATS[q.mat], runs = yield* this.trace(q); if (!runs) return null; const W = [], T = [], D = [], segs = []; let n = 0;
    for (const P of runs) { const Y = []; for (const [x, z] of P) { const h = fine(q.u + x / S, q.v + z / S); if (h !== h) return null; Y.push(h); if (++n % 60 === 0) yield; } let last = -99, gate = 0; for (let i = 0; i < P.length - 1; i++) { const [x, z, g] = P[i], [X, Z] = P[i + 1], mx = (x + X) / 2, mz = (z + Z) / 2, wet = maskAt(q.u + mx / S, q.v + mz / S, S), a = Y[i], b = Y[i + 1], ry = Math.atan2(X - x, Z - z); if (q.kind === 'ring' && wet === null) return null; if (g) { if (!gate) { gate = 1; const e = P[Math.min(P.length - 1, i + 2)]; D.push([e[0], Y[Math.min(P.length - 1, i + 2)], e[1], ry]); } continue; } gate = 0; if (wet && wet[0] > 90) continue; /* 군데군데 무너져 낮아진 데가 있다 */ const w = Math.sin(i * .21 + q.u * 1e4) * .5 + hash(i, 7) * .5, low = q.kind === 'ring' ? .97 + hash(i, 3) * .06 : clamp(1.02 + w * .22 - (hash((i / 9) | 0, 11) > .86 ? .45 : 0), .5, 1.2); W.push([mx, (a + b) / 2, mz, ry, -Math.atan2(b - a, Math.hypot(X - x, Z - z)), low]); if (!segs.length || i % 8 === 0) segs.push([x, z, X, Z]); else { segs.at(-1)[2] = X; segs.at(-1)[3] = Z; }
      /* 봉수대: 둘레보다 솟은 데에 380m 넘게 띄워 */ if (q.kind === 'ridge' && i > 6 && (i - last) * STEP > 380) { let top = true; for (let k = -7; k <= 7; k++) if (Y[i + k] > a + .8) top = false; if (top || (i - last) * STEP > 700) { last = i; T.push([x, a, z, ry]); } } } yield; }
    return { W, T, D, segs, M };
  }
  mesh(k, make, n) { const g = this.G[k] || (this.G[k] = make()), m = new THREE.InstancedMesh(g, MAT, n); m.userData.dm = DEPTH; return m; }
  add(q, r) {
    const g = new THREE.Group(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), fill = (m, L, f) => { L.forEach((e, i) => { const [p, a, b, s] = f(e); _q.setFromEuler(_e.set(b, a, 0)); m.setMatrixAt(i, _m.compose(_p.set(...p), _q, _s.set(1, s, 1))); }); m.computeBoundingSphere(); g.add(m); };
    /* 토막은 240개씩 나눠 화면 밖의 것은 그리지 않는다 */
    for (let i = 0; i < r.W.length; i += 240) { const L = r.W.slice(i, i + 240); fill(this.mesh('w' + q.mat, () => piece(r.M), L.length), L, ([x, y, z, a, b, s]) => [[x, y, z], a, b, s]); }
    if (r.T.length) fill(this.mesh('t' + q.mat, () => beacon(r.M), r.T.length), r.T, ([x, y, z, a]) => [[x, y, z], a, 0, 1]); if (r.D.length) fill(this.mesh('g' + q.mat, () => gatehouse(r.M), r.D.length), r.D, ([x, y, z, a]) => [[x, y, z], a, 0, 1]);
    const C = [], S = []; for (const [x, y, z, a, b, s] of r.W) { const t = r.M.h * s, d = Math.tan(-b) * STEP / 2; S.push({ x, z, fx: Math.sin(a), fz: Math.cos(a), hw: (r.M.t + r.M.b) / 4, hl: STEP / 2 + .1, y0: y - 5, a: y + t - d, b: y + t + d }); } for (const [x, y, z, a] of r.T) { const w = r.M.b / 2 + 1.5; S.push({ x, z, fx: Math.sin(a), fz: Math.cos(a), hw: w, hl: w, y0: y - 5, a: y + r.M.h + 4.4, b: y + r.M.h + 4.4 }); } for (const [x, y, z, a] of r.D) for (const s of [-1, 1]) S.push({ x: x + Math.sin(a) * 6.4 * s, z: z + Math.cos(a) * 6.4 * s, fx: Math.sin(a), fz: Math.cos(a), hw: r.M.b / 2 + .8, hl: 3.4, y0: y - 5, a: y + r.M.h + .4, b: y + r.M.h + .4 });
    for (let i = 0; i < S.length; i += 40) { const L = S.slice(i, i + 40), cx = L[0].x, cz = L[0].z; let R = 0; for (const s of L) { s.x -= cx; s.z -= cz; R = Math.max(R, Math.hypot(s.x, s.z)); } C.push({ solids: L, dx: cx, dz: cz, oy: 0, r: R + 12, fort: 1 }); }
    const e = { q, g, C, n: r.W.length, segs: r.segs.map(([a, b, c, d]) => ({ song: true, fort: 1, A: [q.u + a / O.S, q.v + b / O.S], B: [q.u + c / O.S, q.v + d / O.S], clear: r.M.b / 2 + 2.5 })) }; this.place(e); this.g.add(g); this.live.set(q, e); this.stamp++; this.gather();
  }
  place(e) { const [x, z] = toXZ(e.q.u, e.q.v); e.g.position.set(x, 0, z); for (const c of e.C) { c.ox = x + c.dx; c.oz = z + c.dz; } }
  gather() { this.chunks = [...this.live.values()].flatMap((e) => e.C); }
  /* 둘레의 성벽을 하나씩 짓는다. 한 번에 ms 만큼만 */
  update(p, ms = 2) {
    this.want = 0; let next = null; for (const q of this.L) { if (Math.abs(q.u - O.u) > .0008 || Math.abs(q.v - O.v) > .0008) { const e = this.live.get(q); if (e) this.del(e); continue; } const [x, z] = toXZ(q.u, q.v), d = Math.hypot(x - p.x, z - p.z), e = this.live.get(q); if (e) { if (d > KEEP[q.kind] * 1.4) this.del(e); } else if (d < KEEP[q.kind]) { this.want++; if (!next) next = q; } }
    if (this.job && this.job.q !== next) this.job = null; if (!next) return; if (this.hold > 0) { this.hold--; return; } if (!this.job) this.job = { q: next, it: this.make(next) }; const t = performance.now(); let r; do r = this.job.it.next(); while (!r.done && performance.now() - t < ms); if (r.done) { this.job = null; if (r.value) this.add(next, r.value); else this.hold = 5; }
  }
  /* 칸(u0, v0, s)에 걸친 성벽: 집과 나무가 비켜 선다 */
  near(u0, v0, s) { const o = [], e = 40 / O.S; for (const l of this.live.values()) for (const q of l.segs) if (Math.min(q.A[0], q.B[0]) < u0 + s + e && Math.max(q.A[0], q.B[0]) > u0 - e && Math.min(q.A[1], q.B[1]) < v0 + s + e && Math.max(q.A[1], q.B[1]) > v0 - e) o.push(q); return o; }
  del(e) { this.g.remove(e.g); e.g.traverse((m) => m.isInstancedMesh && m.dispose()); this.live.delete(e.q); this.stamp++; this.gather(); }
  rebase() { this.job = null; for (const e of this.live.values()) this.place(e); }
  clear() { this.job = null; this.hold = 0; for (const e of [...this.live.values()]) this.del(e); }
}
