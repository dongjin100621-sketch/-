/* 실제 고도 자료를 받아 1:1 지형으로 쓴다.
   자리는 웹 메르카토르 [0,1]×[0,1](u, v)로 적고, 화면에는 기준점 둘레의 미터(x 동쪽, z 남쪽)로 옮겨 그린다. */
import { clamp, noise, smooth, lerp } from './util.js';
export const R = 6371000, C = 40075016.686;
export const BOX = { w: 73.4, e: 135.1, s: 17.9, n: 53.7 };
export const lonU = (lon) => (lon + 180) / 360, latV = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
export const uLon = (u) => u * 360 - 180, vLat = (v) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) * 180 / Math.PI;
/* 기준점 */
export const O = { u: lonU(110.479), v: latV(24.9258), S: 1 };
export const setOrigin = (u, v) => { O.u = u; O.v = v; O.S = C * Math.cos(vLat(v) * Math.PI / 180); };
setOrigin(O.u, O.v);
export const toUV = (x, z) => [O.u + x / O.S, O.v + z / O.S], toXZ = (u, v) => [(u - O.u) * O.S, (v - O.v) * O.S];
export function dist(u0, v0, u1, v1) { const S = C * Math.cos(vLat((v0 + v1) / 2) * Math.PI / 180); return Math.hypot(u1 - u0, v1 - v0) * S; }

/* 받아 오기: 한꺼번에 몇 개만, 급한 것부터, 실패하면 세 번까지 다시 */
const Q = []; let busy = 0; export const Net = { fail: 0, ok: 0, get wait() { return Q.length + busy; } };
const pump = () => { while (busy < 10 && Q.length) { let bi = 0; for (let i = 1; i < Q.length; i++) if (Q[i].p > Q[bi].p) bi = i; const j = Q.splice(bi, 1)[0]; busy++; j.go().then(() => { Net.ok++; }, () => { if (++j.n < 3) setTimeout(() => { Q.push(j); pump(); }, 700 * j.n); else { Net.fail++; j.bad(); } }).finally(() => { busy--; pump(); }); } };
export const job = (p, go, bad = () => {}) => { Q.push({ p, go, bad, n: 0 }); pump(); };
export const get = async (url) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return r; } finally { clearTimeout(t); } };

/* 고도 조각 */
const N = 256, dem = new Map(); let tick = 0;
const cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d', { willReadFrequently: true });
export const demURL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
/* 받은 그대로의 고도 */
const raws = new Map();
function raw(z, x, y) {
  const n = 2 ** z; if (y < 0 || y >= n) return Promise.reject(); x = (x + n) % n; const k = z + '/' + x + '/' + y; let q = raws.get(k); if (q) return q;
  q = (async () => {
    const b = await (await get(demURL(z, x, y))).blob(), im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    cx.globalCompositeOperation = 'copy'; cx.drawImage(im, 0, 0); im.close(); const d = cx.getImageData(0, 0, N, N).data, h = new Float32Array(N * N), lon = uLon((x + .5) / n), lat = vLat((y + .5) / n);
    const low = lon > 88 && lon < 91 && lat > 42 && lat < 43.6 ? -160 : 0; // 투루판 분지만 바다보다 낮은 땅으로 둔다
    for (let i = 0; i < h.length; i++) h[i] = Math.max(low, d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768); return h;
  })(); raws.set(k, q); q.catch(() => raws.delete(k)); if (raws.size > 90) raws.delete(raws.keys().next().value); return q;
}
export function tile(z, x, y, p = z) {
  const k = z + '/' + x + '/' + y; let t = dem.get(k);
  if (!t) {
    t = { h: null, use: 0, dead: false }; dem.set(k, t);
    job(p, async () => {
      if (z < 11) { t.h = (await raw(z, x, y)).slice(); return; }
      const lat = vLat((y + .5) / 2 ** z), lon = uLon((x + .5) / 2 ** z), m = C * Math.cos(lat * Math.PI / 180) / 2 ** z / N, wp = hook.water ? hook.water(z, x, y).catch(() => null) : null;
      const R = await Promise.all([-1, 0, 1].flatMap((b) => [-1, 0, 1].map((a) => (a || b ? raw(z, x + a, y + b).catch(() => null) : raw(z, x, y))))), h = new Float32Array(W * W);
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const a = i - PAD, b = j - PAD, ta = a < 0 ? 0 : a >= N ? 2 : 1, tb = b < 0 ? 0 : b >= N ? 2 : 1, q = R[tb * 3 + ta]; h[j * W + i] = q ? q[(b + N) % N * N + (a + N) % N] : R[4][Math.max(0, Math.min(N - 1, b)) * N + Math.max(0, Math.min(N - 1, a))]; }
      if (lat > 23 && lat < 26.4 && lon > 104 && lon < 112) karst(h, m); const L = await wp; if (L) level(h, L, m);
      const o = new Float32Array(N * N); for (let j = 0; j < N; j++) o.set(h.subarray((j + PAD) * W + PAD, (j + PAD) * W + PAD + N), j * N); t.h = o;
    }, () => { t.dead = true; setTimeout(() => dem.delete(k), 8000); });
  }
  t.use = tick; return t.h ? t : null;
}
/* 아래 두 손질은 이웃 조각까지 둘러 붙인 넓은 판(W) 위에서 해서 조각 사이에 이음매가 없다 */
const PAD = 18, W = N + PAD * 2, wv = document.createElement('canvas'); wv.width = wv.height = W; const wx = wv.getContext('2d', { willReadFrequently: true });
const slide = (h, R, f) => { let a = h; for (const [st, sl] of [[1, W], [W, 1]]) { const o = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { let v = a[j * sl + i * st]; for (let k = Math.max(0, i - R); k <= Math.min(W - 1, i + R); k++) v = f(v, a[j * sl + k * st]); o[j * sl + i * st] = v; } a = o; } return a; };
const avg = (h, R) => { let a = h; for (const [st, sl] of [[1, W], [W, 1]]) { const o = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { let v = 0, n = 0; for (let k = Math.max(0, i - R); k <= Math.min(W - 1, i + R); k++) { v += a[j * sl + k * st]; n++; } o[j * sl + i * st] = v / n; } a = o; } return a; };
/* 남쪽 석회암 봉우리: 30미터 자료에서는 벼랑이 뭉개져 보인다. 둘레의 바닥과 꼭대기 높이는 그대로 두고 그 사이의 비탈만 세운다 */
function karst(h, m) {
  const R = Math.min(5, Math.max(2, Math.round(150 / m))), lo = avg(slide(h, R, Math.min), R), hi = avg(slide(h, R, Math.max), R);
  for (let o = 0; o < h.length; o++) { const d = hi[o] - lo[o]; if (d < 50) continue; const w = Math.min(1, (d - 50) / 70) * .85, q = Math.min(1, Math.max(0, (h[o] - lo[o]) / d)), t = Math.min(1, Math.max(0, (q - .16) / .36)), n = lo[o] + d * (t * t * (3 - 2 * t) * .5 + q * q * .5); if (h[o] > lo[o] && h[o] < hi[o]) h[o] += (n - h[o]) * w; }
}
/* 강과 호수 자리의 땅을 둘레의 가장 낮은 높이로 고른다. 고도 자료와 지도의 강이 조금 어긋나 물이 비탈을 타고 오르는 것을 막는다 */
export const hook = { water: null };
function level(h, L, m) {
  wx.fillStyle = '#000'; wx.fillRect(0, 0, W, W); wx.fillStyle = wx.strokeStyle = '#f00'; wx.lineJoin = wx.lineCap = 'round'; let any = 0;
  const path = (f) => { wx.beginPath(); for (const r of f.rings) for (let i = 0; i < r.length; i += 2) i ? wx.lineTo(r[i] * N + PAD, r[i + 1] * N + PAD) : wx.moveTo(r[0] * N + PAD, r[1] * N + PAD); };
  for (const f of L.water || []) if (f.type === 3 && f.p.class !== 'ocean') { any = 1; path(f); wx.fill('evenodd'); wx.lineWidth = Math.max(2, 90 / m); wx.stroke(); } for (const f of L.waterway || []) if (f.p.class === 'river') { any = 1; path(f); wx.lineWidth = Math.max(1.5, 60 / m); wx.stroke(); }
  if (!any) return; const d = wx.getImageData(0, 0, W, W).data, a = new Float32Array(W * W); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255; const R = Math.min(4, Math.max(2, Math.round(130 / m))), lo = avg(slide(avg(h, 1), R, Math.min), Math.max(1, R >> 1)), k = avg(a, 1);
  for (let o = 0; o < h.length; o++) if (k[o] > 0) h[o] += (lo[o] - h[o]) * Math.min(1, k[o] * 1.25);
}
export function sweep() { tick++; if (dem.size > 170) for (const [k, t] of [...dem].sort((a, b) => a[1].use - b[1].use).slice(0, dem.size - 140)) if (t.h && t.use < tick - 3) dem.delete(k); }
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
export let flats = []; export const setFlats = (l) => { flats = l; };
function slopeAt(u, v) { const s = N * 2 ** FZ, X = u * s - .5, Y = v * s - .5, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, m = O.S / s; const p = px(FZ, i, j), q = px(FZ, i + 1, j), r = px(FZ, i, j + 1), w = px(FZ, i + 1, j + 1); return Math.hypot(lerp(q - p, w - r, b), lerp(r - p, w - q, a)) / m; }
export function fine(u, v) {
  let h = hAt(FZ, u, v); if (h !== h) return h; const s = slopeAt(u, v), x = u * UN, y = v * UN; let k = smooth(.18, 1.1, s), f = 0;
  for (const q of flats) { const d = Math.hypot(u - q.u, v - q.v) * O.S; if (d < q.r * 2) { const w = 1 - smooth(q.r, q.r * 2, d); f = Math.max(f, w); if (q.h === undefined) q.h = hAt(FZ, q.u, q.v); if (q.h === q.h) h = lerp(h, q.h, w); else { q.h = undefined; return NaN; } } }
  k *= 1 - f; if (k > .01) { const a = 1 - Math.abs(noise(x / 27, y / 27) * 2 - 1), b = 1 - Math.abs(noise(x / 11 + 9, y / 11) * 2 - 1); h += k * ((a - .5) * 13 + (b - .5) * 5 + (noise(x / 4, y / 4) - .5) * 1.6); }
  return h + (noise(x / 9, y / 9) - .5) * .5 * (1 - f);
}
/* 가장 가까운 조각과 똑같은 삼각형 위의 높이 */
export const GZ = 17, SEG = 48;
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
