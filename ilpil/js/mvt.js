/* 지도 조각(MVT)에서 물·숲·길·마을을 읽어, 땅에 칠할 가림 그림을 만든다. R 물, G 숲(가득)과 풀(절반), B 큰길(가득), 농로와 오솔길(.86), 논밭(절반), A 물가까지의 거리(뭍 -12m ~ 물 36m) */
import { job, get, hook } from './geo.js';
import { clamp } from './util.js';
import { crew, paper } from './crew.js';
const dec = new TextDecoder();
class Pb {
  constructor(b) { this.b = b; this.i = 0; this.e = b.length; }
  v() { let r = 0, m = 1, c; do { c = this.b[this.i++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; }
  next() { if (this.i >= this.e) return false; const k = this.v(); this.f = k >> 3; this.w = k & 7; return true; }
  bytes() { const n = this.v(), s = this.b.subarray(this.i, this.i + n); this.i += n; return s; }
  skip() { if (this.w === 0) this.v(); else if (this.w === 2) this.i += this.v(); else this.i += this.w === 5 ? 4 : 8; }
  num() { const d = new DataView(this.b.buffer, this.b.byteOffset + this.i); if (this.w === 5) { this.i += 4; return d.getFloat32(0, true); } if (this.w === 1) { this.i += 8; return d.getFloat64(0, true); } return this.v(); }
}
const WANT = new Set(['water', 'waterway', 'landcover', 'transportation', 'building', 'place', 'mountain_peak', 'water_name']);
export function decode(buf) {
  const out = {}, p = new Pb(new Uint8Array(buf));
  while (p.next()) {
    if (p.f !== 3) { p.skip(); continue; } const l = new Pb(p.bytes()), keys = [], vals = [], fs = []; let name = '', ext = 4096;
    while (l.next()) {
      if (l.f === 1) { name = dec.decode(l.bytes()); if (!WANT.has(name)) break; } else if (l.f === 2) fs.push(l.bytes()); else if (l.f === 3) keys.push(dec.decode(l.bytes()));
      else if (l.f === 4) { const q = new Pb(l.bytes()); let x = null; while (q.next()) { if (q.f === 1) x = dec.decode(q.bytes()); else if (q.f === 6) { const n = q.v(); x = n % 2 ? -(n + 1) / 2 : n / 2; } else x = q.num(); } vals.push(x); } else if (l.f === 5) ext = l.v(); else l.skip();
    }
    if (!WANT.has(name)) continue;
    out[name] = fs.map((b) => {
      const q = new Pb(b), o = { type: 0, rings: [], p: {} };
      while (q.next()) {
        if (q.f === 2) { const t = new Pb(q.bytes()); while (t.i < t.e) { const k = t.v(), v = t.v(); o.p[keys[k]] = vals[v]; } } else if (q.f === 3) o.type = q.v();
        else if (q.f === 4) { const g = new Pb(q.bytes()); let x = 0, y = 0, r = null; const z = () => { const n = g.v(); return (n % 2 ? -(n + 1) / 2 : n / 2) / ext; }; while (g.i < g.e) { const c = g.v(), id = c & 7, n = c >> 3; if (id === 7) { if (r) r.push(r[0], r[1]); } else for (let i = 0; i < n; i++) { x += z(); y += z(); if (id === 1) o.rings.push(r = []); r.push(x, y); } } } else q.skip();
      } return o;
    });
  } return out;
}
let src = null; const ready = get('https://tiles.openfreemap.org/planet').then((r) => r.json()).then((j) => { src = j.tiles[0]; }).catch(() => {});
export async function vector(z, x, y, raw = {}) { await ready; if (!src) { const j = await (await get('https://tiles.openfreemap.org/planet')).json(); src = j.tiles[0]; } raw.b = await (await get(src.replace('{z}', z).replace('{x}', x).replace('{y}', y))).arrayBuffer(); return decode(raw.b); }

hook.water = vector;
const path = (g, f, n) => { for (const r of f.rings) { for (let i = 0; i < r.length; i += 2) i ? g.lineTo(r[i] * n, r[i + 1] * n) : g.moveTo(r[0] * n, r[1] * n); } };
const RW = { motorway: 14, trunk: 11, primary: 9, secondary: 7, tertiary: 6, minor: 5, service: 4, track: 4, path: 3 };
/* m: 조각 한 변의 실제 길이(미터) */
export function paintMask(L, z, n, m) {
  const q = 8, w = n + q * 2, c = cv.width === w ? cv : Object.assign(cv, { width: w, height: w }), g = c.getContext('2d', { willReadFrequently: true }), k = n / m; g.setTransform(1, 0, 0, 1, q, q); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(-q, -q, w, w); g.lineCap = g.lineJoin = 'round'; g.globalCompositeOperation = 'lighten';
  const fill = (f, s) => { g.fillStyle = s; g.beginPath(); path(g, f, n); g.fill('evenodd'); };
  for (const f of L.landcover || []) { const q = f.p.class; if (f.type === 3) { if (q === 'wood') fill(f, '#00ff00'); else if (q === 'grass' || q === 'wetland') fill(f, '#007000'); else if (q === 'farmland') fill(f, '#000070'); } }
  g.globalCompositeOperation = 'source-over'; for (const f of L.water || []) if (f.type === 3 && f.p.brunnel !== 'tunnel') fill(f, '#ff0000');
  g.globalCompositeOperation = 'lighten';
  for (const f of L.waterway || []) { if (f.p.brunnel === 'tunnel') continue; const w = f.p.class === 'river' ? 26 : f.p.class === 'canal' ? 12 : 3.5; if (z < 12 && f.p.class !== 'river') continue; g.strokeStyle = z < 10 ? '#900000' : '#ff0000'; g.lineWidth = Math.max(z >= 14 ? 1 : .9, w * k); g.beginPath(); path(g, f, n); g.stroke(); }
  /* 다리가 물을 지우기 전에 물가를 잰다. 이웃 조각의 물가도 보이게 여덟 칸 넓게 그린다 */
  const far = (L.water || []).length || (L.waterway || []).length ? shore(g.getImageData(0, 0, w, w).data, w, m / n) : null;
  if (z >= 12) for (const pass of [0, 1]) for (const f of L.transportation || []) { const w = RW[f.p.class]; if (!w || f.type !== 2 || f.p.brunnel === 'tunnel') continue; const br = f.p.brunnel === 'bridge'; if (br !== !!pass) continue; if (z < 14 && w < 6) continue; g.globalCompositeOperation = br ? 'source-over' : 'lighten'; g.strokeStyle = w < 6 && !br ? '#0000dc' : '#0000ff'; g.lineWidth = Math.max(z >= 14 ? 1.2 : .8, (w + (br ? 3 : 0)) * k); g.beginPath(); path(g, f, n); g.stroke(); }
  const d = g.getImageData(q, q, n, n).data; for (let j = 0, o = 3; j < n; j++) for (let i = 0; i < n; i++, o += 4) d[o] = far ? clamp((far[(j + q) * w + i + q] + 12) / 48 * 255, 0, 255) : 0;
  return new Uint8Array(d.buffer);
}
const cv = paper(1, 1);
/* 물가까지의 거리(m, 물 쪽이 +). 가장자리의 번진 농도로 칸보다 잘게 재고, 두 번 훑어 퍼뜨린다 */
function shore(d, w, px) {
  const n = w * w, D = sd.length === n ? sd : (sd = new Float32Array(n)), W = sw.length === n ? sw : (sw = new Uint8Array(n)), S = Math.SQRT2; let any = 0; D.fill(99);
  for (let o = 0; o < n; o++) { W[o] = d[o * 4]; if (W[o]) any = 1; } if (!any) return null;
  for (let j = 1; j < w - 1; j++) for (let o = j * w + 1, e = o + w - 2; o < e; o++) { const c = W[o], a = c > 127; if ((W[o - 1] > 127) !== a || (W[o + 1] > 127) !== a || (W[o - w] > 127) !== a || (W[o + w] > 127) !== a) { const v = Math.abs(c / 255 - .5); D[o] = v < .5 ? v : .5; } }
  for (let j = 1; j < w; j++) for (let o = j * w + 1, e = o + w - 2; o < e; o++) { let v = D[o], t = D[o - 1] + 1; if (t < v) v = t; t = D[o - w] + 1; if (t < v) v = t; t = D[o - w - 1] + S; if (t < v) v = t; t = D[o - w + 1] + S; if (t < v) v = t; D[o] = v; }
  for (let j = w - 2; j >= 0; j--) for (let o = j * w + w - 2, e = j * w; o > e; o--) { let v = D[o], t = D[o + 1] + 1; if (t < v) v = t; t = D[o + w] + 1; if (t < v) v = t; t = D[o + w + 1] + S; if (t < v) v = t; t = D[o + w - 1] + S; if (t < v) v = t; D[o] = v; }
  for (let o = 0; o < n; o++) D[o] *= W[o] > 127 ? px : -px; return D;
}
let sd = new Float32Array(0), sw = new Uint8Array(0);
const map = new Map(); let tick = 0; export const V = { px: 512 };
/* 지도 조각의 글과 도형(L)은 집을 짓거나 이름을 찾을 때에야 푼다 */
class Tile { constructor(z, x, y) { this.z = z; this.x = x; this.y = y; this.o = this.b = this.d = this.tex = null; this.use = 0; } get L() { if (this.b) { this.o = decode(this.b); this.b = null; } return this.o; } }
export function vtile(z, x, y, S, p = z - .5) {
  const k = (x * 32768 + y) * 32 + z; let t = map.get(k);
  if (!t) { t = new Tile(z, x, y); map.set(k, t); job(p, async () => { const n = z >= 14 ? V.px : 512, m = S / 2 ** z; let r = null; if (crew.on) try { r = await crew.map.ask({ t: 'mask', z, x, y, n, m }); } catch (e) { if (crew.on) throw e; } if (r) t.b = r.b; else { t.o = await vector(z, x, y); r = { d: paintMask(t.o, z, n, m) }; } t.n = n; t.d = r.d; }, () => setTimeout(() => map.delete(k), 9000), [z, x, y], () => map.delete(k)); }
  t.use = tick; return t.d ? t : null;
}
export function vsweep() { tick++; if (map.size > 100) for (const [k, t] of [...map].sort((a, b) => a[1].use - b[1].use).slice(0, map.size - 80)) if (t.d && t.use < tick - 3) { t.tex?.dispose(); map.delete(k); } }
/* 그 자리의 [물, 숲, 길]. 아직 못 받았으면 null */
export function maskAt(u, v, S) { const s = 2 ** 14, X = u * s, Y = v * s, x = Math.floor(X), y = Math.floor(Y), t = vtile(14, x, y, S); if (!t) return null; const n = t.n, i = Math.min(n - 1, ((X - x) * n) | 0), j = Math.min(n - 1, ((Y - y) * n) | 0), o = (j * n + i) * 4; return [t.d[o], t.d[o + 1], t.d[o + 2]]; }
