/* 실제 고도 자료를 받아 1:1 지형으로 쓴다.
   자리는 웹 메르카토르 [0,1]×[0,1](u, v)로 적고, 화면에는 기준점 둘레의 미터(x 동쪽, z 남쪽)로 옮겨 그린다. */
import { canPNG, png, despike } from './png.js';
import { clamp, noise, smooth, lerp } from './util.js';
import { crew, paper } from './crew.js';
export const R = 6371000, C = 40075016.686;
export const BOX = { w: 73.4, e: 135.1, s: 17.9, n: 53.7 };
export const lonU = (lon) => (lon + 180) / 360, latV = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
export const uLon = (u) => u * 360 - 180, vLat = (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) * 180 / Math.PI;
/* 기준점 */
export const O = { u: lonU(110.479), v: latV(24.9258), S: 1 };
export const setOrigin = (u, v) => { O.u = u; O.v = v; O.S = C * Math.cos(vLat(v) * Math.PI / 180); };
setOrigin(O.u, O.v); export const setOriginS = (S) => { O.S = S; };
export const toUV = (x, z) => [O.u + x / O.S, O.v + z / O.S], toXZ = (u, v) => [(u - O.u) * O.S, (v - O.v) * O.S];
export function dist(u0, v0, u1, v1) { const S = C * Math.cos(vLat((v0 + v1) / 2) * Math.PI / 180); return Math.hypot(u1 - u0, v1 - v0) * S; }

/* 받아 오기: 한꺼번에 몇 개만, 급한 것부터, 실패하면 세 번까지 다시 */
const Q = []; let busy = 0; export const Net = { fail: 0, ok: 0, cut: 0, focus: null, get wait() { return Q.length + busy; } };
/* 급한 정도. 구름을 타면(focus) 곧 닿을 자리에서 먼 조각일수록 뒤로 미루고, 멀리 지나쳐 온 조각은 아예 거둔다 */
const off = (a) => { const F = Net.focus, n = 2 ** a[0]; return Math.max(Math.abs(a[1] + .5 - F.u * n), Math.abs(a[2] + .5 - F.v * n)); }, rank = (j) => (Net.focus && j.at ? j.p - Math.min(9, off(j.at)) * .8 : j.p);
const cull = () => { for (let i = Q.length - 1; i >= 0; i--) { const j = Q[i]; if (j.at && j.at[0] >= 13 && j.gone && off(j.at) > 6) { Q.splice(i, 1); Net.cut++; j.gone(); } } };
const pump = () => { if (Net.focus && Q.length) cull(); while (busy < 10 && Q.length) { let bi = 0, bs = rank(Q[0]); for (let i = 1; i < Q.length; i++) { const s = rank(Q[i]); if (s > bs) { bs = s; bi = i; } } const j = Q.splice(bi, 1)[0]; busy++; j.go().then(() => { Net.ok++; }, () => { if (++j.n < 3) setTimeout(() => { Q.push(j); pump(); }, 700 * j.n); else { Net.fail++; j.bad(); } }).finally(() => { busy--; pump(); }); } };
/* at [z, x, y] 어느 조각인가, gone 받기 전에 거두었을 때 할 일 */
export const job = (p, go, bad = () => {}, at = null, gone = null) => { Q.push({ p, go, bad, at, gone, n: 0 }); pump(); };
export const get = async (url) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return r; } finally { clearTimeout(t); } };

/* 고도 조각 */
const N = 256, dem = new Map(); let tick = 0;
const cv = paper(N, N), cx = cv.getContext('2d', { willReadFrequently: true });
export const demURL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
/* 받은 그대로의 고도 */
const raws = new Map();
function raw(z, x, y) {
  const n = 2 ** z; if (y < 0 || y >= n) return Promise.reject(); x = (x + n) % n; const k = z + '/' + x + '/' + y; let q = raws.get(k); if (q) return q;
  q = (async () => {
    const buf = await (await get(demURL(z, x, y))).arrayBuffer(); let P = canPNG ? await png(buf).catch(() => null) : null; if (P && (P.w !== N || P.h !== N)) P = null; const exact = !!P;
    if (!P) { const im = await createImageBitmap(new Blob([buf], { type: 'image/png' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); cx.globalCompositeOperation = 'copy'; cx.drawImage(im, 0, 0); im.close(); P = { n: 4, d: cx.getImageData(0, 0, N, N).data }; }
    const d = P.d, e = P.n, h = new Float32Array(N * N), lon = uLon((x + .5) / n), lat = vLat((y + .5) / n);
    const low = lon > 88 && lon < 91 && lat > 42 && lat < 43.6 ? -160 : 0; // 투루판 분지만 바다보다 낮은 땅으로 둔다
    for (let i = 0; i < h.length; i++) h[i] = d[i * e] * 256 + d[i * e + 1] + d[i * e + 2] / 256 - 32768; if (!exact || z < 13) despike(h, N, !exact); for (let i = 0; i < h.length; i++) if (h[i] < low) h[i] = low; return h;
  })(); raws.set(k, q); q.catch(() => raws.delete(k)); if (raws.size > 90) raws.delete(raws.keys().next().value); return q;
}
/* 고도 조각을 받아 다듬는다. 일꾼이 있으면 거기서 돈다 */
export async function cook(z, x, y) {
  if (z < 11) { const h = (await raw(z, x, y)).slice(); return { h, w: null, nm: relief(h, N, 0, C * Math.cos(vLat((y + .5) / 2 ** z) * Math.PI / 180) / 2 ** z / N) }; }
  const lat = vLat((y + .5) / 2 ** z), lon = uLon((x + .5) / 2 ** z), m = C * Math.cos(lat * Math.PI / 180) / 2 ** z / N, wp = hook.water ? hook.water(z, x, y).catch(() => null) : null;
  const R = await Promise.all([-1, 0, 1].flatMap((b) => [-1, 0, 1].map((a) => (a || b ? raw(z, x + a, y + b).catch(() => null) : raw(z, x, y))))), h = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const a = i - PAD, b = j - PAD, ta = a < 0 ? 0 : a >= N ? 2 : 1, tb = b < 0 ? 0 : b >= N ? 2 : 1, q = R[tb * 3 + ta]; h[j * W + i] = q ? q[(b + N) % N * N + (a + N) % N] : R[4][Math.max(0, Math.min(N - 1, b)) * N + Math.max(0, Math.min(N - 1, a))]; }
  if (lat > 23 && lat < 26.4 && lon > 104 && lon < 112) karst(h, m); cliffs(h, m, z, x, y); const L = await wp; let wl = null; if (L) { peaks(h, L, m); await rest(); wl = await slow(level(h, L, m)); await rest(); }
  const o = new Float32Array(N * N); for (let j = 0; j < N; j++) o.set(h.subarray((j + PAD) * W + PAD, (j + PAD) * W + PAD + N), j * N); let w = null; if (wl) { w = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) w[j * N + i] = Math.min(1, wl[(j + PAD) * W + i + PAD] * 1.25) * 255; } return { h: o, w, nm: relief(h, W, PAD, m) };
}
const key = (z, x, y) => (x * 32768 + y) * 32 + z; let last = null, lk = -1;
export const keep = (z, x, y, r) => { const k = key(z, x, y), t = dem.get(k) || { use: tick }; t.h = r.h; t.w = r.w; dem.set(k, t); };
export function tile(z, x, y, p = z) {
  const k = key(z, x, y); if (k === lk) { last.use = tick; return last; } let t = dem.get(k);
  if (!t) {
    t = { h: null, w: null, use: 0, dead: false }; dem.set(k, t);
    job(p, async () => { let r = null; if (crew.on) try { r = await crew.land.ask({ t: 'dem', z, x, y }); } catch (e) { if (crew.on) throw e; } r ||= await cook(z, x, y); if (r.w) t.w = r.w; t.nm = r.nm; t.h = r.h; }, () => { t.dead = true; setTimeout(() => dem.delete(k), 8000); }, [z, x, y], () => dem.delete(k));
  }
  t.use = tick; if (!t.h) return null; lk = k; last = t; return t;
}
/* 아래 두 손질은 이웃 조각까지 둘러 붙인 넓은 판(W) 위에서 해서 조각 사이에 이음매가 없다 */
const PAD = 40, W = N + PAD * 2, wv = paper(W, W), wx = wv.getContext('2d', { willReadFrequently: true });
/* 둘레 R칸의 가장 낮은(높은) 값. 창을 두 배씩 키워 가며 구해 R이 커져도 느려지지 않는다 */
const slide = (h, R, f) => { const g = f === Math.min ? 1 : -1, n = 2 * R + 1, L = W + 2 * R, P = 2 ** Math.floor(Math.log2(n)), q = new Float32Array(L); let a = h;
  for (const [st, sl] of [[1, W], [W, 1]]) { const o = new Float32Array(W * W); for (let j = 0; j < W; j++) { q.fill(Infinity); for (let i = 0, p = j * sl; i < W; i++, p += st) q[i + R] = a[p] * g; for (let w = 1; w < P; w *= 2) for (let i = 0; i + w < L; i++) if (q[i + w] < q[i]) q[i] = q[i + w]; for (let i = 0, p = j * sl; i < W; i++, p += st) { const x = q[i], y = q[i + n - P]; o[p] = (x < y ? x : y) * g; } } a = o; } return a; };
const avg = (h, R) => { let a = h; for (const [st, sl] of [[1, W], [W, 1]]) { const o = new Float32Array(W * W); for (let j = 0; j < W; j++) { const b = j * sl; let v = 0, n = 0; for (let k = 0; k < R; k++) { v += a[b + k * st]; n++; } for (let i = 0; i < W; i++) { if (i + R < W) { v += a[b + (i + R) * st]; n++; } if (i > R) { v -= a[b + (i - R - 1) * st]; n--; } o[b + i * st] = v / n; } } a = o; } return a; };
/* 무거운 셈을 토막 내어 사이사이 화면이 그려지게 한다 */
const ch = new MessageChannel(), wq = []; ch.port1.onmessage = () => wq.shift()?.(); const rest = () => new Promise((r) => { wq.push(r); ch.port2.postMessage(0); });
const slow = async (g) => { let r; while (!(r = g.next()).done) await rest(); return r.value; };
/* 남쪽 석회암 봉우리: 30미터 자료에서는 벼랑이 뭉개져 보인다. 둘레의 바닥과 꼭대기 높이는 그대로 두고 그 사이의 비탈만 세운다 */
function karst(h, m) {
  const R = Math.min(5, Math.max(2, Math.round(150 / m))), lo = avg(slide(h, R, Math.min), R), hi = avg(slide(h, R, Math.max), R);
  for (let o = 0; o < h.length; o++) { const d = hi[o] - lo[o]; if (d < 50) continue; const w = Math.min(1, (d - 50) / 70) * .85, q = Math.min(1, Math.max(0, (h[o] - lo[o]) / d)), t = Math.min(1, Math.max(0, (q - .16) / .36)), n = lo[o] + d * (t * t * (3 - 2 * t) * .5 + q * q * .5); if (h[o] > lo[o] && h[o] < hi[o]) h[o] += (n - h[o]) * w; }
}
/* 산비탈을 바위 등성이와 골, 끊어진 턱으로 깎는다. 자료는 30미터 간격이라 벼랑이 둥글게 뭉개져 있다. 턱은 켜마다 군데군데에만 나고 옆으로 이어지지 않아
   온 산에 가로줄이 되풀이되지 않는다. 높이는 본디에서 수십 미터 안에서만 달라진다. 모래벌과 평지는 그대로 둔다 */
function cliffs(h, m, z, x, y) {
  const n = 2 ** z, k = 2 ** (16 - z), a = avg(h, 1), c = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => smooth(.03, .16, climate(vLat((y + j) / n), uLon((x + i) / n))[0]));
  const T = hook.calm.map(([a, b]) => [a * n - x, b * n - y]).filter(([a, b]) => a > -.2 && b > -.2 && a < 1.2 && b < 1.2); /* 명승 둘레는 발 디딜 자리와 건물이 어긋나지 않게 본디 땅으로 둔다 */
  for (let j = 1; j < W - 1; j++) for (let i = 1; i < W - 1; i++) {
    const o = j * W + i, s = Math.hypot(a[o + 1] - a[o - 1], a[o + W] - a[o - W]) / (2 * m); if (s < .2) continue; const X = (x * N + i - PAD) * k, Y = (y * N + j - PAD) * k, p = noise(X / 640, Y / 640), q = noise(X / 640 + 40, Y / 640), r = noise((X + p * 700) / 270, (Y + q * 700) / 270);
    const u = (i - PAD) / N, v = (j - PAD) / N, w = smooth(.2, .55, s) * smooth(.26, .62, r * .6 + q * .5) * lerp(lerp(c[0], c[1], u), lerp(c[2], c[3], u), v); if (w < .01) continue;
    let e = 1; for (const [a, b] of T) e = Math.min(e, smooth(170, 420, Math.hypot(u - a, v - b) * N * m)); if (e < .01) continue; const st = 58 + 96 * p * p, t = h[o] / st + (r - .5) * 2.4 + q * 1.6, l = Math.floor(t), f = t - l, on = smooth(.46, .64, noise(X / 230 + l * 17.3, Y / 230 + l * 9.1));
    const wx2 = (r - .5) * 260, r1 = 1 - Math.abs(noise((X + wx2) / 250 + 9, (Y - wx2) / 250) * 2 - 1), r2 = 1 - Math.abs(noise((X - wx2) / 115, (Y + wx2) / 115 + 5) * 2 - 1), rib = ((r1 * r1 - .42) * 62 + (r2 * r2 - .42) * 30 * (.4 + r1)) * smooth(.25, .95, s), rb = rib > 0 ? rib * .55 : rib;
    h[o] += ((smooth(.40, .86, f) - f) * st * on + rb) * w * e;
  }
}
/* 바늘 같은 봉우리는 위성 레이더 자료에서 뭉개져 낮게 나온다(화산은 150미터쯤). 지도에 적힌 봉우리 높이가 더 높으면 그만큼 뾰족하게 올린다 */
function peaks(h, L, m) {
  const done = [], R = Math.min(PAD - 4, Math.max(3, Math.round(260 / m))); for (const f of (L.mountain_peak || []).map((f) => ({ x: Math.round(f.rings[0][0] * N + PAD), y: Math.round(f.rings[0][1] * N + PAD), e: parseFloat(f.p.ele) })).filter((f) => f.e > 100 && f.x >= 0 && f.y >= 0 && f.x < W && f.y < W).sort((a, b) => b.e - a.e)) {
    if (done.some((d) => Math.hypot(d.x - f.x, d.y - f.y) < R)) continue; let t = -1e9, X = 0, Y = 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const x = f.x + i, y = f.y + j; if (x < 0 || y < 0 || x >= W || y >= W) continue; const v = h[y * W + x]; if (v > t) { t = v; X = x; Y = y; } }
    const d = f.e - t; done.push(f); if (d < 6 || d > 260 || d > t * .25) continue; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const x = X + i, y = Y + j, q = Math.hypot(i, j) / R; if (q >= 1 || x < 0 || y < 0 || x >= W || y >= W) continue; const w = (1 - q * q) ** 3; h[y * W + x] += d * w; }
  }
}
/* 강과 호수 자리의 땅을 둘레의 가장 낮은 높이로 고른다. 고도 자료와 지도의 강이 조금 어긋나 물이 비탈을 타고 오르는 것을 막는다 */
export const hook = { water: null, calm: [] };
function* level(h, L, m) {
  wx.fillStyle = '#000'; wx.fillRect(0, 0, W, W); wx.fillStyle = wx.strokeStyle = '#f00'; wx.lineJoin = wx.lineCap = 'round'; let any = 0;
  const path = (f) => { wx.beginPath(); for (const r of f.rings) for (let i = 0; i < r.length; i += 2) i ? wx.lineTo(r[i] * N + PAD, r[i + 1] * N + PAD) : wx.moveTo(r[0] * N + PAD, r[1] * N + PAD); };
  for (const f of L.water || []) if (f.type === 3 && f.p.class !== 'ocean') { any = 1; path(f); wx.fill('evenodd'); wx.lineWidth = Math.max(2, 90 / m); wx.stroke(); } for (const f of L.waterway || []) if (f.p.class === 'river') { any = 1; path(f); wx.lineWidth = Math.max(1.5, 60 / m); wx.stroke(); }
  let sea = 0; wx.globalCompositeOperation = 'lighter'; wx.fillStyle = '#0f0'; for (const f of L.water || []) if (f.type === 3 && f.p.class === 'ocean') { sea = 1; path(f); wx.fill('evenodd'); } wx.globalCompositeOperation = 'source-over';
  if (!any && !sea) return null; const d = wx.getImageData(0, 0, W, W).data; yield; const a = new Float32Array(W * W), b = new Float32Array(W * W); let wet = 0; for (let i = 0; i < a.length; i++) { a[i] = d[i * 4] / 255; b[i] = Math.max(a[i], d[i * 4 + 1] / 255); wet += b[i]; } if (!wet) return null; if (!any) return avg(b, 1); yield; const R = Math.min(4, Math.max(2, Math.round(130 / m))), h1 = avg(h, 1), lo = avg(slide(h1, R, Math.min), Math.max(1, R >> 1)), k = avg(a, 1); yield;
  /* 물이 있는 칸끼리만 넓게 고르게 한다: 강을 가로질러서는 반듯하고, 흐르는 쪽으로만 천천히 낮아진다 */
  /* 댐으로 물이 불어난 골짜기: 고도 자료에는 좁던 옛 강이, 지도에는 넓어진 지금의 물이 있다. 넓은 물일수록 더 멀리서 가장 낮은 수면을 찾는다 */
  const B = Math.min(20, Math.round(700 / m)), wide = avg(a, 9); let any2 = 0; for (let o = 0; o < a.length; o++) if (wide[o] > .34 && a[o] > .5) { any2 = 1; break; } yield;
  if (any2) { const big = slide(h1.map((v, o) => (a[o] > .5 ? v : 1e6)), B, Math.min); yield; for (let o = 0; o < lo.length; o++) if (big[o] < 1e5) lo[o] += Math.min(0, big[o] - lo[o]) * smooth(.30, .50, wide[o]); yield; }
  const S = any2 ? 14 : 7, la = lo.map((v, o) => v * a[o]), s1 = avg(la, S), s0 = avg(a, S); yield;
  for (let o = 0; o < h.length; o++) if (k[o] > 0) h[o] += ((s0[o] > .001 ? s1[o] / s0[o] : lo[o]) - h[o]) * Math.min(1, k[o] * 1.25); return avg(b, 1);
}
/* 고도 자료의 결을 하나도 버리지 않으려고, 조각마다 비탈의 방향과 골·등성이(둘레보다 낮은지 높은지)를 그림으로 구워 멀리 있는 산의 명암에 쓴다 */
function relief(h, w, pad, m) {
  const o = new Uint8Array(N * N * 4), box = (r) => { const a = new Float32Array(w * w), b = new Float32Array(w * w); for (let j = 0; j < w; j++) { let s = 0; for (let i = -r; i <= r; i++) s += h[j * w + clamp(i, 0, w - 1)]; for (let i = 0; i < w; i++) { a[j * w + i] = s; s += h[j * w + Math.min(w - 1, i + r + 1)] - h[j * w + Math.max(0, i - r)]; } } for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += a[clamp(j, 0, w - 1) * w + i]; for (let j = 0; j < w; j++) { b[j * w + i] = s; s += a[Math.min(w - 1, j + r + 1) * w + i] - a[Math.max(0, j - r) * w + i]; } } const k = (2 * r + 1) ** 2; for (let i = 0; i < b.length; i++) b[i] /= k; return b; };
  const a = box(2), b = box(9), e = (v) => Math.round(127.5 + 127.5 * Math.sign(v) * Math.sqrt(Math.abs(v)));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = (j + pad) * w + i + pad, l = i + pad > 0 ? 1 : 0, r = i + pad < w - 1 ? 1 : 0, u = j + pad > 0 ? w : 0, d = j + pad < w - 1 ? w : 0, nx = (h[q - l] - h[q + r]) / ((l + r) * m), nz = (h[q - u] - h[q + d]) / ((u + d) / w * m), k = 1 / Math.hypot(nx, 1, nz), p = (j * N + i) * 4; o[p] = e(nx * k); o[p + 1] = e(nz * k); o[p + 2] = clamp(127.5 + (h[q] - a[q]) / m * 420, 0, 255); o[p + 3] = clamp(127.5 + (h[q] - b[q]) / m * 110, 0, 255); }
  return o;
}
export function sweep(max = 240) { tick++; lk = -1; if (dem.size > max) for (const [k, t] of [...dem].sort((a, b) => a[1].use - b[1].use).slice(0, dem.size - max * .84)) if (t.h && t.use < tick - 3) { t.nt?.dispose(); dem.delete(k); }; }
const px = (z, i, j) => { const t = tile(z, i >> 8, j >> 8); return t ? t.h[(j & 255) * N + (i & 255)] : NaN; };
const cub = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export function hAt(z, u, v) {
  const s = N * 2 ** z, X = u * s - .5, Y = v * s - .5, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, li = i & 255, lj = j & 255;
  if (li > 0 && li < 254 && lj > 0 && lj < 254) {
    const t = tile(z, i >> 8, j >> 8); if (!t) return NaN; const h = t.h; let o = (lj - 1) * N + li; const r = (q) => cub(h[q - 1], h[q], h[q + 1], h[q + 2], a);
    return cub(r(o), r(o += N), r(o += N), r(o += N), b);
  }
  const r = (q) => cub(px(z, i - 1, q), px(z, i, q), px(z, i + 1, q), px(z, i + 2, q), a); return cub(r(j - 1), r(j), r(j + 1), r(j + 2), b);
}
/* 자료는 약 30m 간격이라, 그보다 작은 바위 결은 비탈의 가파르기에 맞춰 보탠다 */
export const FZ = 12, UN = 2 ** 24;
export let flats = []; export const setFlats = (l) => { flats = l; for (const q of l) q.w = q.r * 2 / O.S; crew.set({ S: O.S, flats: l.map((q) => ({ u: q.u, v: q.v, r: q.r })) }); };
let onW = 0; /* 방금 잰 자리가 물인 정도 */
function slopeAt(u, v) { const s = N * 2 ** FZ, X = u * s - .5, Y = v * s - .5, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, m = O.S / s; const wt = (i, j) => { const t = tile(FZ, i >> 8, j >> 8); return t?.w ? t.w[(j & 255) * N + (i & 255)] / 255 : 0; }, li = i & 255, lj = j & 255;
  if (li < 255 && lj < 255) { const t = tile(FZ, i >> 8, j >> 8); if (t) { const o = lj * N + li, h = t.h, w = t.w; onW = w ? lerp(lerp(w[o], w[o + 1], a), lerp(w[o + N], w[o + N + 1], a), b) / 255 : 0; return Math.hypot(lerp(h[o + 1] - h[o], h[o + N + 1] - h[o + N], b), lerp(h[o + N] - h[o], h[o + N + 1] - h[o + 1], a)) / m; } }
  onW = lerp(lerp(wt(i, j), wt(i + 1, j), a), lerp(wt(i, j + 1), wt(i + 1, j + 1), a), b); const p = px(FZ, i, j), q = px(FZ, i + 1, j), r = px(FZ, i, j + 1), w = px(FZ, i + 1, j + 1); return Math.hypot(lerp(q - p, w - r, b), lerp(r - p, w - q, a)) / m; }
export function fine(u, v) {
  let h = hAt(FZ, u, v); if (h !== h) return h; const s = slopeAt(u, v), dry = 1 - onW, x = u * UN, y = v * UN; let k = smooth(.18, 1.1, s), f = 0;
  for (const q of flats) { if (u - q.u > q.w || q.u - u > q.w || v - q.v > q.w || q.v - v > q.w) continue; const d = Math.hypot(u - q.u, v - q.v) * O.S; if (d < q.r * 2) { const w = 1 - smooth(q.r, q.r * 2, d); f = Math.max(f, w); if (q.h === undefined) q.h = hAt(FZ, q.u, q.v); if (q.h === q.h) h = lerp(h, q.h, w); else { q.h = undefined; return NaN; } } }
  k *= (1 - f) * dry; const g = (1 - f) * dry, w1 = noise(x / 90, y / 90), rid = (l, o) => { const r = 1 - Math.abs(noise((x * .8 + y * .6) / l + o, (y * .8 - x * .6) / l) * 2 - 1); return r * r * 1.25; };
  if (k > .01) {
    /* 여러 겹의 바위 등: 큰 굴곡 위에 작은 굴곡, 앞 겹의 등성이에서 다음 겹이 더 거칠다 */
    let a = rid(38, w1 * 2), n = (a - .5) * 15, p = a; for (const [l, m] of [[17, 7], [8, 3.6], [3.7, 1.7], [1.8, .8]]) { a = rid(l, l); n += (a - .5) * m * (.35 + p); p = a; } h += k * n;
    /* 가파른 곳에는 턱이 군데군데 */
    const t = smooth(.52, 1.1, s) * g * (.45 + .5 * smooth(.35, .65, noise(x / 60 + 7, y / 60))); if (t > .01) { const st = 7 + w1 * 6, q = (h + (noise(x / 14, y / 14) - .5) * 9) / st, z = Math.floor(q), r = q - z; h += (smooth(.45, .90, r) - r) * st * t * smooth(.44, .62, noise(x / 27 + z * 7.3, y / 27 + z * 3.1)); }
  }
  /* 평지에도 있는 잔굴곡 */
  return h + ((noise(x / 21, y / 21) - .5) * .9 + (noise(x / 6, y / 6) - .5) * .4 + (noise(x / 2.2, y / 2.2) - .5) * .14) * g * (.5 + smooth(.01, .12, s));
}
/* 가장 가까운 조각과 똑같은 삼각형 위의 높이 */
export const GZ = 18, SEG = 48;
export function ground(x, z) {
  const [u, v] = toUV(x, z), n = SEG * 2 ** GZ, X = u * n, Y = v * n, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j;
  const p = gp(i, j, n), s = gp(i + 1, j + 1, n); return a > b ? (() => { const q = gp(i + 1, j, n); return p + (q - p) * a + (s - q) * b; })() : (() => { const q = gp(i, j + 1, n); return p + (q - p) * b + (s - q) * a; })();
}
const gc = new Map(); export const clearGround = () => gc.clear();
function gp(i, j, n) { const k = i * 67108864 + j; let h = gc.get(k); if (h === undefined) { h = fine(i / n, j / n); if (h !== h) return h; if (gc.size > 60000) gc.clear(); gc.set(k, h); } return h; }

/* 기후: 알려진 고장의 대강의 기온(℃, 바닷가 높이로 고친 값)과 물기를 이어 붙인다. [위도, 경도, 물기, 기온, 붉은 흙] */
const CL = [[24.9, 110.5, 1, 21, .1], [30.1, 118.2, 1, 18, .05], [29.3, 110.4, 1, 18, .1], [40.3, 116, .55, 13, .1], [36.2, 117.1, .6, 14, .1], [34.5, 109.5, .5, 15, .35], [37.3, 109.5, .28, 14, .55], [36.1, 110.5, .32, 14, .5], [39.8, 98.2, .1, 14, .3], [40, 94.7, .02, 14, .25], [39, 83, 0, 15, .2], [41, 88, 0, 14, .2], [42.9, 89.6, 0, 17, .8], [43.9, 88, .55, 10, .1], [45.5, 87, .15, 9, .2], [48.8, 87, .75, 7, 0], [43.5, 82, .55, 11, .1], [39.8, 102.3, 0, 13, .25], [38.95, 100.1, .2, 14, .9], [42, 107, .12, 11, .25], [44, 116, .4, 8, .1], [49, 118, .5, 5, 0], [51, 124, .8, 3, 0], [45.8, 126.6, .65, 8, 0], [42, 128, .85, 9, 0], [29.7, 91.1, .3, 27, .25], [31.1, 81.3, .12, 24, .3], [33, 88, .15, 21, .25], [36.9, 100.2, .35, 18, .15], [35, 93, .15, 19, .3], [33.1, 103.9, .85, 19, .05], [30, 95, .85, 23, .1], [27.1, 100.2, .75, 23, .2], [25.8, 100.2, .7, 23, .3], [24.8, 103.3, .75, 22, .5], [23, 102.8, .95, 23, .35], [21.5, 101, 1, 24, .3], [29.5, 103.5, .95, 19, .15], [30.6, 104, .9, 18, .1], [26, 105.6, .95, 19, .1], [18.3, 109.4, .95, 26, .1], [23, 113.5, 1, 23, .2], [24.7, 117, 1, 22, .3], [31.2, 121, .95, 17, 0], [30.6, 114, .95, 18, .05], [28, 86.9, .15, 27, .2], [27.5, 88.8, .8, 25, .1]];
export function climate(lat, lon) { let W = 0, m = 0, t = 0, r = 0; for (const c of CL) { const a = lat - c[0], b = (lon - c[1]) * .8, w = 1 / ((a * a + b * b + .15) ** 2); W += w; m += w * c[2]; t += w * c[3]; r += w * c[4]; } return [m / W, t / W, r / W]; }
export const inBox = (u, v) => [clamp(u, lonU(BOX.w), lonU(BOX.e)), clamp(v, latV(BOX.n), latV(BOX.s))];
