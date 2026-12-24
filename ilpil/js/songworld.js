/* 송나라 유적과 성문을 흘려보낸다: 땅과 집보다 먼저 자리를 잡고, 가까우면 제 꼴로 빚고, 멀면 한 도형에 모은 윤곽으로 바꾸고, 더 멀면 거둔다 */
import * as THREE from './three.module.min.js';
import { O, fine, toXZ, lonU, latV, uLon, vLat } from './geo.js';
import { maskAt } from './mvt.js';
import { MAT, DEPTH } from './build.js';
import { Mason, make, proxy } from './songkit.js';
import { load, context, gatesOf, PALETTES, ROOFS, TIERS } from './song.js';
/* 같은 꼴은 도형 하나를 돌려쓴다. 쓰는 곳이 없어진 도형은 keep 개만 남기고 오래된 것부터 버린다 */
export class Pool {
  constructor(keep = 6) { this.m = new Map(); this.keep = keep; this.t = 0; }
  has(k) { return this.m.has(k); }
  put(k, geo, solids) { this.m.set(k, { geo, solids, n: 0, t: ++this.t }); }
  take(k) { const e = this.m.get(k); e.n++; e.t = ++this.t; return e; }
  free(k) { const e = this.m.get(k); if (!e) return; e.n = Math.max(0, e.n - 1); e.t = ++this.t; const idle = [...this.m].filter(([, x]) => !x.n).sort((a, b) => a[1].t - b[1].t); for (let i = 0; i < idle.length - this.keep; i++) { idle[i][1].geo.dispose(); this.m.delete(idle[i][0]); } }
  get bytes() { let b = 0; for (const e of this.m.values()) for (const k in e.geo.attributes) b += e.geo.attributes[k].array.byteLength; return b; }
}
const TURN = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };
export const turnSolids = (S, x, y, z, ry, kz = 1) => { const c = Math.cos(ry), s = Math.sin(ry); return S.map((q) => { const Z = q.z * kz; return { ...q, x: x + q.x * c + Z * s, z: z - q.x * s + Z * c, fx: q.fx * c + q.fz * s, fz: -q.fx * s + q.fz * c, hl: q.hl * kz, y0: q.y0 + y, a: q.a + y, b: q.b + y }; }); };
/* 다리 치수: 놓일 틈의 길이로 정한다. 같은 급은 같은 도형을 늘려 쓴다 */
export const SPANS = [9, 13, 18, 25, 34, 46];
export function spanOf(len, form) { let L = SPANS[0]; for (const s of SPANS) if (len > s * .84) L = s; const rise = form === 'rainbow' ? L * .15 + .5 : Math.min(5, L * .17 + .5); return { type: form === 'rainbow' ? 'wooden_bridge' : 'stone_bridge', form, L, rise, open: L * (form === 'rainbow' ? .9 : .58), width_m: form === 'rainbow' ? 5.4 : 3.8, key: `${form}${L}` }; }
export class SongWorld {
  constructor(q) {
    this.g = new THREE.Group(); this.q = q; this.D = load(); this.in = q === 'low' ? 420 : q === 'high' ? 950 : 650; this.far = q === 'low' ? 7000 : 12000; this.max = q === 'low' ? 5 : q === 'high' ? 12 : 8; this.pool = new Pool(q === 'low' ? 4 : 8); this.live = new Map(); this.sites = []; this.proxy = null; this.stamp = 0; this.wait = 0;
    const bad = this.D.issues.filter((i) => i.level === 'error'); if (bad.length) console.warn('송나라 자료에서 뺀 기록 ' + bad.length + '개: ' + bad.map((i) => `${i.id} ${i.code}`).join(', '));
    this.list = [...this.D.landmarks.map((l) => this.site(l)), ...this.D.cities.flatMap(gatesOf).map((g) => this.site({ ...g, palette_id: this.D.provinces[g.province].palette_id, roof_style: this.D.provinces[g.province].roof_style, state: 'rule' }))]; this.marks = this.list.filter((q) => q.type !== 'city_gate');
  }
  site(l) { const p = /pagoda/.test(l.type), b = /bridge/.test(l.type), s = l.size_m || [18, 13], o = { ...l, u: lonU(l.lon), v: latV(l.lat), song: true, back: 0, tops: [], kind: b ? 'arch' : p ? 'pagoda' : l.type === 'city_gate' ? 'gate' : 'hall', ry: l.type === 'city_gate' ? l.a : TURN[l.face || 's'] }; o.span = p ? l.height_m : 60; if (b) { const [[a, c], [d, e]] = l.ends; o.A = [lonU(c), latV(a)]; o.B = [lonU(e), latV(d)]; o.span = l.length_m; o.clear = 12; o.r = 0; } else { o.clear = p ? l.base_m * .8 + 7 : l.type === 'city_gate' ? 42 : l.type === 'tomb' ? 44 : Math.hypot(...s) / 2 + (l.pool ? 16 : 9); o.r = l.type === 'city_gate' ? 0 : l.type === 'tomb' ? 34 : o.clear * .82; } o.ok = l.type !== 'city_gate'; return o; }
  /* 둘레 20km 남짓의 유적. 기준점을 옮길 때마다 다시 고른다 */
  setNear() { this.sites = this.list.filter((q) => Math.abs(q.u - O.u) < .0006 && Math.abs(q.v - O.v) < .0006 && !q.dead); this.dirty = true; return this.sites; }
  /* 자리(칸의 좌표)까지의 빈틈. 다리는 선분으로 잰다 */
  gap(q, u, v) { if (!q.A) return Math.hypot(u - q.u, v - q.v) * O.S - q.clear; const dx = q.B[0] - q.A[0], dy = q.B[1] - q.A[1], t = Math.max(0, Math.min(1, ((u - q.A[0]) * dx + (v - q.A[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(u - q.A[0] - dx * t, v - q.A[1] - dy * t) * O.S - q.clear; }
  /* 칸을 짓기에 앞서 둘레 유적의 자리를 굳힌다. 아직 땅의 자료가 없으면 null 을 돌려 칸이 기다리게 한다 */
  claim(u0, v0, s) { const pad = 130 / O.S, L = []; for (const q of this.sites) { const a = q.A ? Math.min(q.A[0], q.B[0]) : q.u, b = q.A ? Math.max(q.A[0], q.B[0]) : q.u, c = q.A ? Math.min(q.A[1], q.B[1]) : q.v, d = q.A ? Math.max(q.A[1], q.B[1]) : q.v, m = q.ok ? pad : pad * 4; if (b < u0 - m || a > u0 + s + m || d < v0 - m || c > v0 + s + m) continue; if (!q.ok && !this.settle(q)) return null; if (!q.dead) L.push(q); } return L; }
  /* 성문을 가까운 길 위의 평평한 땅으로 옮긴다. 물이나 비탈뿐이면 세우지 않는다 */
  settle(q) {
    if (q.ok || q.dead) return true; q.t0 ??= performance.now(); if (performance.now() - q.t0 > 9000) { q.dead = true; return true; } const dx = Math.sin(q.a), dz = Math.cos(q.a), e = 1 / O.S; let best = null, bs = 1e9;
    for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const r = i * 55, t = j * 24, u = q.u + (dx * r + dz * t) * e, v = q.v + (dz * r - dx * t) * e, M = maskAt(u, v, O.S); if (!M) return false; if (M[0] > 60) continue; const y = fine(u, v), a = fine(u + 14 * dz * e, v - 14 * dx * e), b = fine(u - 14 * dz * e, v + 14 * dx * e); if (y !== y || a !== a || b !== b) return false; const W = maskAt(u + 26 * dz * e, v - 26 * dx * e, O.S), X = maskAt(u - 26 * dz * e, v + 26 * dx * e, O.S); if (!W || !X) return false; if (W[0] > 90 || X[0] > 90) continue; const sl = Math.max(Math.abs(a - y), Math.abs(b - y)); if (sl > 2.6) continue; const sc = (M[2] > 170 ? 0 : 260) + Math.abs(r) * .5 + Math.abs(t) * .6 + sl * 40; if (sc < bs) { bs = sc; best = [u, v]; } }
    if (!best) q.dead = true; else { [q.u, q.v] = best; q.ok = true; q.lat = vLat(q.v); q.lon = uLon(q.u); } this.dirty = true; return true;
  }
  /* 바닥의 높이. 다리는 양 끝과 가운데 땅을 재어 상판의 높이를 정한다 */
  foot(q) { if (q.h0 === q.h0 && q.h0 !== undefined) return true; if (!q.A) { const h = fine(q.u, q.v); if (h !== h) return false; q.h0 = h; return true; } const h = []; for (let i = 0; i <= 24; i++) { const t = i / 24, y = fine(q.A[0] + (q.B[0] - q.A[0]) * t, q.A[1] + (q.B[1] - q.A[1]) * t); if (y !== y) return false; h.push(y); } const mid = [...h].sort((a, b) => a - b), L = Math.hypot(q.B[0] - q.A[0], q.B[1] - q.A[1]) * O.S; q.L = L; q.ry = Math.atan2(q.B[0] - q.A[0], q.B[1] - q.A[1]); q.mu = (q.A[0] + q.B[0]) / 2; q.mv = (q.A[1] + q.B[1]) / 2; if (q.form === 'beam') { q.h0 = mid[12]; q.top = Math.min(mid[24] - q.h0 + .4, 4.5) + 1.7; q.y0 = h[0] - q.h0; q.y1 = h[24] - q.h0; } else { const len = Math.max(q.length_m || L, L); q.L = len; q.h0 = Math.min(h[0], h[24]); q.rise = q.rise_m || len * .16; q.open = q.open_m || len * .6; } return true; }
  key(q) { return q.type === 'city_gate' ? `gate/${q.tier}/${q.palette_id}/${q.roof_style}` : q.id; }
  spot(q) { return toXZ(q.mu ?? q.u, q.mv ?? q.v); }
  dist(q, p) { if (!q.A) { const [x, z] = toXZ(q.u, q.v); return Math.hypot(x - p.x, z - p.z); } return Math.max(0, this.gap(q, O.u + p.x / O.S, O.v + p.z / O.S)); }
  /* 가까운 것부터 빚는다. 한 장면에 ms 만큼만 */
  update(p, ms = 4) {
    const N = []; let near = 0; for (const q of this.sites) { if (q.dead) continue; const d = this.dist(q, p); q.d = d; if (!q.ok) { if (d < this.in * 2.2) this.settle(q); continue; } const had = this.live.has(q); if (d < this.in * (had ? 1.25 : 1)) N.push([d - (had ? 40 : 0), q]); } N.sort((a, b) => a[0] - b[0]); N.length = Math.min(N.length, this.max); const keep = new Set(N.map((n) => n[1]));
    for (const [q, e] of this.live) if (!keep.has(q)) this.del(q, e); this.want = 0;
    for (const [, q] of N) { if (this.live.has(q)) continue; if (!this.foot(q)) { this.want++; continue; } const k = this.key(q); if (!this.pool.has(k)) { this.want++; if (!this.job) { const m = new Mason(); this.job = { k, m, it: make(m, q) }; } if (this.job.k !== k) continue; const t = performance.now(); let r; do r = this.job.it.next(); while (!r.done && performance.now() - t < ms); if (!r.done) return; const m = this.job.m; this.pool.put(k, m.geo(), m.solids); this.job = null; this.want--; } this.add(q, k); }
    if (this.job && !N.some(([, q]) => this.key(q) === this.job.k)) this.job = null; if (this.dirty || --this.wait < 0) { this.wait = 40; this.gather(p); }
  }
  add(q, k) { const e = this.pool.take(k), me = new THREE.Mesh(e.geo, MAT); me.userData.dm = DEPTH; me.rotation.y = q.ry; const s = { k, me, r: 1e4, solids: turnSolids(e.solids, 0, 0, 0, q.ry) }; this.put(q, s); this.g.add(me); this.live.set(q, s); this.stamp++; this.dirty = true; }
  put(q, s) { const [x, z] = this.spot(q); s.me.position.set(x, q.h0, z); s.ox = x; s.oz = z; s.oy = q.h0; }
  del(q, e) { this.g.remove(e.me); this.pool.free(e.k); this.live.delete(q); this.stamp++; this.dirty = true; }
  /* 먼 윤곽: 둘레의 모든 유적을 도형 하나로 */
  gather(p) {
    const L = this.sites.filter((q) => q.ok && !q.dead && !this.live.has(q) && q.d < this.far && (q.d < 3500 || q.span > 30 && q.type !== 'city_gate')).sort((a, b) => a.d - b.d).slice(0, 24).filter((q) => this.foot(q)), sig = L.map((q) => q.id).join() + '|' + O.u; if (sig === this.sig) { this.dirty = false; return; } this.sig = sig; this.dirty = false; if (this.proxy) { this.g.remove(this.proxy); this.proxy.geometry.dispose(); this.proxy = null; } if (!L.length) return; const m = new Mason(); for (const q of L) { const [x, z] = this.spot(q); m.at(x, q.h0, z, q.ry, () => proxy(m, q)); } this.proxy = new THREE.Mesh(m.geo(), MAT); this.proxy.userData.dm = DEPTH; this.g.add(this.proxy);
  }
  rebase() { this.setNear(); this.sig = null; for (const [q, e] of this.live) this.sites.includes(q) ? this.put(q, e) : this.del(q, e); this.dirty = true; }
  clear() { this.job = null; for (const [q, e] of this.live) this.del(q, e); if (this.proxy) { this.g.remove(this.proxy); this.proxy.geometry.dispose(); this.proxy = null; } this.sig = null; for (const q of this.list) { q.h0 = undefined; if (!q.ok) { q.dead = false; q.t0 = undefined; } } }
  context(u, v) { return context(this.D, vLat(v), uLon(u)); }
  /* 둘레의 이름 있는 유적 */
  named(u, v) { let b = null, m = 1; for (const q of this.sites) { if (q.type === 'city_gate' && !q.ok) continue; const d = this.gap(q, u, v) / (q.type === 'city_gate' ? 40 : 190); if (d < m) { m = d; b = q; } } return b; }
  get stats() { return { live: this.live.size, geos: this.pool.m.size, MB: +(this.pool.bytes / 1048576).toFixed(2), far: this.proxy ? this.proxy.geometry.attributes.aK.count / 3 : 0 }; }
}
export { PALETTES, ROOFS, TIERS };
