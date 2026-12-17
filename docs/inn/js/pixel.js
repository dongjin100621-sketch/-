'use strict';
/* 절차적 고해상도 도트 그림 엔진.
   모든 그림은 색 단계(ramp, 어두운 색 → 밝은 색)와 빛 방향으로 칠하고,
   4×4 베이어 디더링과 안쪽 외곽선(selout)으로 도트 그림 느낌을 낸다. */

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const LIGHT = (() => { const v = [-0.55, -0.7, 0.75]; const l = Math.hypot(...v); return v.map((c) => c / l); })();

function rgb(c) { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function hash2(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
/* 색 단계 만들기: 기준색에서 어둡게/밝게 n단계 */
function ramp(base, n = 5, spread = 0.46, hueShift = 0.04) {
  const [r, g, b] = rgb(base);
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.55; // -0.55 .. 0.45
    const k = 1 + t * spread * 2;
    // 그림자는 푸르게, 빛은 노랗게(도트 그림의 색상 이동)
    let rr = r * k + (t > 0 ? t * 34 : t * 10);
    let gg = g * k + (t > 0 ? t * 24 : t * 4);
    let bb = b * k + (t > 0 ? -t * 10 : -t * 40 * hueShift * 10);
    out.push([clamp(rr | 0, 0, 255), clamp(gg | 0, 0, 255), clamp(bb | 0, 0, 255)]);
  }
  return out;
}

class Pix {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.d = new Uint8ClampedArray(w * h * 4);
    this.m = new Int16Array(w * h); // 재질 번호(0 = 빈칸)
    this.mat = 1;
  }
  set(x, y, c, mat = this.mat, a = 255) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x, j = i * 4;
    this.d[j] = c[0]; this.d[j + 1] = c[1]; this.d[j + 2] = c[2]; this.d[j + 3] = a; this.m[i] = mat;
  }
  get(x, y) { const j = (y * this.w + x) * 4; return [this.d[j], this.d[j + 1], this.d[j + 2], this.d[j + 3]]; }
  pick(r, s, x, y, dither = 1) {
    const n = r.length;
    const v = s * (n - 1) + (BAYER[(y & 3) * 4 + (x & 3)] - 0.5) * dither;
    return r[clamp(Math.round(v), 0, n - 1)];
  }
  next() { return ++this.mat; }
  /* 타원(공 모양으로 빛을 받는다) */
  ellipse(cx, cy, rx, ry, r, o = {}) {
    const mat = o.mat || this.next();
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dd = dx * dx + dy * dy;
      if (dd > 1) continue;
      if (o.clip && !o.clip(x, y)) continue;
      let s;
      if (o.flat !== undefined) s = o.flat;
      else {
        const nz = Math.sqrt(1 - dd);
        s = clamp(dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2], 0, 1);
        s = clamp(s * (o.contrast || 1) + (o.bias || 0), 0, 1);
      }
      this.set(x, y, this.pick(r, s, x, y, o.dither ?? 1), mat);
    }
    return mat;
  }
  /* 사각형: grad 'y'(위가 밝음) 'x'(원통) 'none' */
  rect(x0, y0, w, h, r, o = {}) {
    const mat = o.mat || this.next();
    x0 = Math.round(x0); y0 = Math.round(y0); w = Math.round(w); h = Math.round(h);
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      if (o.clip && !o.clip(x, y)) continue;
      let s = 0.6;
      const tx = (x - x0 + 0.5) / w, ty = (y - y0 + 0.5) / h;
      if (o.flat !== undefined) s = o.flat;
      else if (o.grad === 'y') s = 0.85 - ty * 0.6;
      else if (o.grad === 'x') s = 0.9 - Math.abs(tx - 0.32) * 1.1;
      else if (o.grad === 'xy') s = 0.95 - ty * 0.45 - Math.abs(tx - 0.3) * 0.5;
      if (o.noise) s += (hash2(x, y, o.seed || 3) - 0.5) * o.noise;
      this.set(x, y, this.pick(r, clamp(s + (o.bias || 0), 0, 1), x, y, o.dither ?? 1), mat);
    }
    return mat;
  }
  /* 다각형: 중심에서 빛 쪽이 밝다 */
  poly(pts, r, o = {}) {
    const mat = o.mat || this.next();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, cx = 0, cy = 0;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); cx += x; cy += y; }
    cx /= pts.length; cy /= pts.length;
    const sx = Math.max(1, (x1 - x0) / 2), sy = Math.max(1, (y1 - y0) / 2);
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      const px = x + 0.5, py = y + 0.5;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
      }
      if (!inside) continue;
      if (o.clip && !o.clip(x, y)) continue;
      let s;
      if (o.flat !== undefined) s = o.flat;
      else {
        const dx = (px - cx) / sx, dy = (py - cy) / sy;
        s = 0.62 + (dx * LIGHT[0] + dy * LIGHT[1]) * 0.42 * (o.contrast || 1) + (o.bias || 0);
      }
      this.set(x, y, this.pick(r, clamp(s, 0, 1), x, y, o.dither ?? 1), mat);
    }
    return mat;
  }
  line(x0, y0, x1, y1, c, mat) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c, mat || this.mat);
  }
  /* 안쪽 외곽선: 빈칸과 닿은 칸은 어둡게, 재질 경계의 아래·오른쪽도 살짝 어둡게 */
  outline(k = 0.42, k2 = 0.82, tint = [26, 14, 30]) {
    const { w, h, m, d } = this;
    const src = new Int16Array(m);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!src[i]) continue;
      const e = (xx, yy) => xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : src[yy * w + xx];
      let f = 1;
      if (!e(x - 1, y) || !e(x + 1, y) || !e(x, y - 1) || !e(x, y + 1)) f = k;
      else if ((e(x + 1, y) !== src[i] && e(x + 1, y) < src[i]) || (e(x, y + 1) !== src[i] && e(x, y + 1) < src[i])) f = k2;
      if (f < 1) {
        const j = i * 4;
        d[j] = d[j] * f + tint[0] * (1 - f); d[j + 1] = d[j + 1] * f + tint[1] * (1 - f); d[j + 2] = d[j + 2] * f + tint[2] * (1 - f);
      }
    }
  }
  canvas() {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return c;
  }
}

/* ───────── 인물(상반신, 만화풍 도트) ─────────
   설계 공간 100×141(머리 위 여백 16 포함)에서 그리고 W 픽셀 너비로 줄인다.
   명암은 2~3단 평면, 바깥은 굵은 갈색 선, 겹친 부분은 가는 선으로 나눈다. */
const SKIN = { fair: '#f2c9a8', warm: '#e2a882', tan: '#c08458', pale: '#e6d2c6', ruddy: '#eab08e', deep: '#8a5a3c' };
const LINE = [62, 38, 34];
function toon(base, light = 1) {
  const [r, g, b] = rgb(base);
  const sh = [clamp(r * 0.74 - 4 | 0, 0, 255), clamp(g * 0.7 - 2 | 0, 0, 255), clamp(b * 0.78 + 14 | 0, 0, 255)];
  const hi = [clamp(r * 1.07 + 12 * light | 0, 0, 255), clamp(g * 1.07 + 9 * light | 0, 0, 255), clamp(b * 1.04 + 2 | 0, 0, 255)];
  return [sh, [r, g, b], hi];
}
/* 바깥 외곽선(th칸)과 재질 경계선 */
Pix.prototype.ink = function (th = 2, inner = 1, col = LINE) {
  const { w, h, m } = this;
  const src = new Int16Array(m);
  const isIn = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[y * w + x] > 0;
  // 경계선: 앞(나중에 그린) 재질의 가장자리에 선
  if (inner) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = src[y * w + x]; if (!v) continue;
      let edge = false;
      for (let d = 1; d <= inner && !edge; d++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx * d, yy = y + dy * d;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const u = src[yy * w + xx];
        if (u && u < v && !(this.soft && this.soft.has(v))) { edge = true; break; }
      }
      if (edge) { const j = (y * w + x) * 4; this.d[j] = col[0]; this.d[j + 1] = col[1]; this.d[j + 2] = col[2]; }
    }
  }
  // 바깥선
  let cur = src;
  for (let t = 0; t < th; t++) {
    const nx = new Int16Array(cur);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (cur[i]) continue;
      if ((x > 0 && cur[i - 1]) || (x < w - 1 && cur[i + 1]) || (y > 0 && cur[i - w]) || (y < h - 1 && cur[i + w])) {
        nx[i] = -1; const j = i * 4; this.d[j] = col[0]; this.d[j + 1] = col[1]; this.d[j + 2] = col[2]; this.d[j + 3] = 255;
      }
    }
    cur = nx;
  }
};

/* 평면 명암: 빛 반대쪽 가장자리는 그림자, 앞에 겹친 것이 드리우는 그림자, 빛 쪽 가장자리는 밝게 */
Pix.prototype.cel = function (ds, dc, dh, skip) {
  const { w, h, m, d } = this;
  const src = new Int16Array(m);
  const ux = 0.78, uy = 0.62;
  const at = (x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = src[y * w + x]; if (!v || (skip && skip.has(v))) continue;
    const q = at(x + ds * ux, y + ds * uy), c = at(x - dc * ux, y - dc * uy);
    const shade = (q !== v && q < v) || (c > v && !(skip && skip.has(c)));
    const j = (y * w + x) * 4;
    if (shade) { d[j] = d[j] * 0.74 | 0; d[j + 1] = d[j + 1] * 0.7 | 0; d[j + 2] = Math.min(255, d[j + 2] * 0.78 + 14) | 0; continue; }
    const l = at(x - dh * ux, y - dh * uy);
    if (l !== v && l < v) { d[j] = Math.min(255, d[j] * 1.07 + 12); d[j + 1] = Math.min(255, d[j + 1] * 1.07 + 9); d[j + 2] = Math.min(255, d[j + 2] * 1.04 + 2); }
  }
};

function figure(spec, W, expr = 'n', o = {}) {
  const th = Math.max(1, Math.round(W / 85)), inn = Math.max(1, Math.round(W / 170));
  const pad = th + 1;
  const k = (W - pad * 2) / 100;
  const H = Math.round(141 * k) + pad;
  const p = new Pix(W, H);
  p.soft = new Set();
  const X = (v) => pad + v * k, Y = (v) => pad + (v + 16) * k, S = (v) => v * k;
  const skin = toon(SKIN[spec.skin] || spec.skin || SKIN.fair);
  const hair = toon(spec.hair, 0.6);
  const main = toon(spec.main);
  const acc = toon(spec.acc || '#c9a24a');
  const D = { dither: 0, flat: 0.5 };
  const E = (cx, cy, rx, ry, r, oo = {}) => p.ellipse(X(cx), Y(cy), S(rx), S(ry), r, { ...D, ...oo });
  const P = (pts, r, oo = {}) => p.poly(pts.map(([x, y]) => [X(x), Y(y)]), r, { ...D, ...oo });
  const R = (x, y, w, h, r, oo = {}) => p.rect(X(x), Y(y), Math.max(1, S(w)), Math.max(1, S(h)), r, { ...D, ...oo });
  const R0 = R, P0 = P, E0 = E;
  const Ln = (x0, y0, x1, y1, c, mat, wd = 1) => {
    const n = Math.max(Math.abs(X(x1) - X(x0)), Math.abs(Y(y1) - Y(y0)), 1);
    const r = Math.max(0, Math.round(S(wd) / 2 - 0.5));
    for (let i = 0; i <= n; i++) {
      const xx = Math.round(X(x0) + (X(x1) - X(x0)) * i / n), yy = Math.round(Y(y0) + (Y(y1) - Y(y0)) * i / n);
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) p.set(xx + a, yy + b, c, mat);
    }
  };
  const st = spec.style || 'short';
  const face = spec.face || 'round', nose = spec.nose || 'round', pose = spec.pose || 'down';

  // 뒷머리·두건
  if (st === 'long' || st === 'ponytail' || st === 'bun') P([[26, 36], [74, 36], [80, 92], [20, 92]], hair, { flat: 0.2 });
  if (st === 'ponytail') E(81, 66, 8, 22, hair, { flat: 0.2 });
  if (st === 'hood') P([[17, 54], [28, 12], [72, 12], [83, 54], [92, 98], [8, 98]], toon(spec.hood || spec.main), { flat: 0.2 });
  // 몸통(어깨가 넓고 둥글다)
  P([[1, 125], [3, 96], [10, 82], [28, 72], [72, 72], [90, 82], [97, 96], [99, 125]], main, { contrast: 0.9 });
  const tp = spec.outfit;
  if (tp === 'robe') {
    P([[36, 72], [50, 100], [64, 72]], acc, {});
    P([[43, 72], [50, 90], [57, 72]], skin, { flat: 0.2 });
    if (spec.stars) for (const [sx, sy] of [[22, 106], [78, 102], [66, 118], [30, 120]]) R(sx, sy, 3, 3, acc, { flat: 1 });
  } else if (tp === 'armor') {
    const pl = toon(spec.plate || '#8a93a6');
    P([[27, 80], [73, 80], [75, 125], [25, 125]], pl, { contrast: 0.8 });
    P([[31, 72], [69, 72], [64, 83], [36, 83]], pl, { bias: -0.15 });
    E(17, 86, 15, 11, pl, { contrast: 0.8 });
    E(83, 86, 15, 11, pl, { contrast: 0.8 });
    if (spec.crest) { P([[42, 92], [58, 92], [58, 105], [50, 113], [42, 105]], acc, {}); R(49, 94, 2.4, 15, toon('#e8eef4'), { flat: 0.5 }); }
  } else if (tp === 'leather') {
    const lp = toon(spec.plate || '#5b4033');
    P([[27, 78], [73, 78], [77, 125], [23, 125]], lp, { contrast: 0.8 });
    R(18, 104, 64, 6, acc, {});
    P([[6, 94], [12, 80], [30, 75], [34, 92]], lp, {});
    P([[94, 94], [88, 80], [70, 75], [66, 92]], lp, { bias: -0.2 });
  } else if (tp === 'apron') {
    P([[33, 88], [67, 88], [71, 125], [29, 125]], toon('#ece2cc'), { contrast: 0.6 });
    P([[41, 72], [50, 84], [59, 72]], skin, { flat: 0.2 });
  } else if (tp === 'tunic') {
    P([[42, 72], [50, 86], [58, 72]], skin, { flat: 0.2 });
    R(6, 110, 88, 6, acc, {});
  } else if (tp === 'cloak') {
    P([[1, 125], [6, 92], [50, 76], [94, 92], [99, 125]], toon(spec.hood || '#2b2a3a'), { contrast: 0.8 });
    P([[40, 80], [50, 125], [60, 80]], main, {});
  }
  // 팔
  if (pose === 'cross') {
    const sl = toon(spec.sleeve || spec.main);
    P([[84, 92], [95, 100], [40, 120], [30, 112]], sl, { bias: -0.15 });
    E(26, 113, 6, 5, skin, {});
    P([[8, 96], [17, 88], [76, 106], [72, 117]], sl, {});
    E(78, 109, 6, 5.5, skin, {});
  } else {
    const sl = toon(spec.sleeve || spec.main);
    P([[2, 125], [3, 96], [10, 82], [20, 80], [22, 125]], sl, { bias: -0.08 });
    P([[98, 125], [97, 96], [90, 82], [80, 80], [78, 125]], sl, { bias: -0.2 });
  }
  // 목
  R(43, 58, 14, 16, skin, { flat: 0.2 });
  if (spec.scarf) { const sc = toon(spec.scarf); R(30, 66, 40, 11, sc, {}); P([[55, 74], [64, 74], [67, 94], [57, 92]], sc, {}); }
  // 귀·머리
  const hw = face === 'long' ? 18.5 : face === 'round' ? 22 : 21;
  const hh = face === 'long' ? 25 : face === 'round' ? 22.5 : 23;
  E(50 - hw - 1, 50, 4.6, 6.5, skin, {});
  E(50 + hw + 1, 50, 4.6, 6.5, skin, { bias: -0.2 });
  const head = E(50, 44, hw, hh, skin, { contrast: 0.7, bias: 0.06 });
  if (face === 'square') p.rect(X(50 - hw + 1), Y(46), S(hw * 2 - 2), S(15), skin, { dither: 0, flat: 0.45, mat: head, clip: (x, y) => { const dx = (x - X(50)) / S(hw - 1), dy = (y - Y(46)) / S(18); return dx * dx * dx * dx + dy * dy * dy * dy <= 1; } });
  if (face === 'round') p.ellipse(X(50), Y(56), S(hw - 3), S(10), skin, { dither: 0, flat: 0.5, mat: head });
  // 수염
  if (spec.beard) P([[31, 52], [69, 52], [66, 66], [50, 74], [34, 66]], hair, { clip: (x, y) => y > Y(57) });
  // 얼굴
  const eyeD = toon(spec.eye || '#3a3a4a')[0].map((v) => v * 0.45 + 8 | 0);
  const ey = 47, exs = [40.5, 59.5];
  if (expr === 'b') {
    for (const ex of exs) Ln(ex - 3, ey + 0.5, ex + 3, ey + 0.5, LINE, head, 1.4);
  } else if (expr === 's') {
    for (const ex of exs) { Ln(ex - 3, ey + 1, ex, ey - 1.6, LINE, head, 1.4); Ln(ex, ey - 1.6, ex + 3, ey + 1, LINE, head, 1.4); }
  } else {
    for (const ex of exs) {
      p.ellipse(X(ex), Y(ey), S(1.9), S(2.6), [eyeD], { flat: 0, dither: 0, mat: head });
      if (W >= 150) p.set(X(ex - 0.6), Y(ey - 1.2), [250, 246, 236], head);
      if (spec.tired || expr === 'd') Ln(ex - 3.2, ey - 2.6, ex + 3.2, ey - 2.6, LINE, head, 1);
      if (spec.lash) { const sx = ex < 50 ? -1 : 1; Ln(ex + sx * 1.6, ey - 2, ex + sx * 3.8, ey - 3.4, LINE, head, 1.1); }
    }
  }
  // 눈썹(굵게)
  const bt = expr === 'd' ? 2.4 : expr === 'a' ? -2.6 : 0;
  const bw = spec.brow || 2.2;
  Ln(35, 40.5 + bt * 0.3, 45, 40.5 - bt, hair[0], head, bw);
  Ln(55, 40.5 - bt, 65, 40.5 + bt * 0.3, hair[0], head, bw);
  if (spec.scar) Ln(60, 36, 67, 56, [176, 92, 86], head, 1.2);
  if (spec.freckles) for (const [fx, fy] of [[35, 53], [38, 55], [62, 55], [65, 53], [36, 56.5]]) p.set(X(fx), Y(fy), skin[0], head);
  if (spec.blush || expr === 's') for (const bx of [34, 66]) p.ellipse(X(bx), Y(56), S(4), S(2), [[236, 150, 136]], { flat: 0, dither: 0, mat: head });
  // 입
  const mc = LINE;
  if (expr === 's') { Ln(44, 61.5, 50, 64, mc, head, 1.3); Ln(50, 64, 56, 61.5, mc, head, 1.3); }
  else if (expr === 'd') { Ln(45, 64, 50, 62.4, mc, head, 1.2); Ln(50, 62.4, 55, 64, mc, head, 1.2); }
  else if (expr === 'o') p.ellipse(X(50), Y(63), S(2.3), S(2.8), [[96, 40, 44]], { flat: 0, dither: 0, mat: head });
  else if (expr === 'a') { Ln(45, 63, 55, 63, mc, head, 1.3); Ln(44, 64.5, 45, 63, mc, head, 1.3); Ln(56, 64.5, 55, 63, mc, head, 1.3); }
  else Ln(46, 63, 54, 63, mc, head, 1.2);
  // 코(크고 둥글게, 따로 선을 두른다)
  const ns = toon(SKIN[spec.skin] || spec.skin || SKIN.fair);
  const nb = {};
  if (nose === 'big') E(50, 54, 7.6, 6.4, ns, nb);
  else if (nose === 'button') E(50, 54.5, 3.8, 3.3, ns, nb);
  else if (nose === 'long') E(50.5, 52, 4, 7, ns, nb);
  else if (nose === 'hook') E(51.5, 52.5, 5.2, 6.4, ns, nb);
  else E(50, 54, 5.6, 4.8, ns, nb);
  if (spec.mustache) P([[41, 60.5], [50, 58], [59, 60.5], [58, 63], [50, 61], [42, 63]], hair, {});
  // 앞머리
  if (st === 'hood') {
    P([[23, 54], [27, 22], [50, 13], [73, 22], [77, 54], [71, 40], [50, 30], [29, 40]], toon(spec.hood || spec.main), {});
    P([[32, 40], [50, 30], [68, 40], [66, 34], [50, 27], [34, 34]], hair, {});
  } else if (st !== 'bald') {
    const hm = p.next(); const HM = { mat: hm };
    const P = (pts, r, oo = {}) => P0(pts, r, { ...oo, ...HM }), E = (a, b, c, dd, r, oo = {}) => E0(a, b, c, dd, r, { ...oo, ...HM });
    E(50, 33, hw + 3, 17, hair, { clip: (x, y) => y < Y(st === 'crop' ? 33 : 34) });
    if (st !== 'messy' && st !== 'crop') { P([[50 - hw - 3, 30], [50 - hw + 4, 30], [50 - hw + 3, 54], [50 - hw - 2, 52]], hair, { bias: -0.1 }); P([[50 + hw - 4, 30], [50 + hw + 3, 30], [50 + hw + 2, 52], [50 + hw - 3, 54]], hair, { bias: -0.2 }); }
    if (st === 'messy') {
      for (const [a, b, c] of [[28, 40, 36], [35, 44, 43], [43, 42, 51], [51, 44, 59], [59, 41, 67], [66, 42, 74]]) P([[a, 30], [c, 30], [b, 46]], hair, {});
      P([[24, 34], [19, 21], [32, 26]], hair, {}); P([[76, 34], [81, 21], [68, 26]], hair, {});
    } else if (st === 'short') {
      // 옆으로 넘긴 앞머리: 굵은 다발 몇 개
      for (const [a, b, c, d2] of [[26, 30, 40, 47], [34, 37, 50, 43], [44, 46, 60, 40], [54, 56, 70, 39], [64, 70, 75, 45]]) P([[a, 28], [c, 28], [b, d2]], hair, {});
      P([[25, 26], [75, 26], [75, 34], [25, 34]], hair, {});
    } else if (st === 'crop') {
      P([[28, 28], [72, 28], [73, 38], [66, 34], [58, 36], [50, 33], [42, 36], [34, 34], [27, 38]], hair, {});
    } else {
      P([[26, 28], [74, 28], [77, 60], [71, 44], [62, 36], [52, 40], [50, 34], [40, 38], [30, 46], [23, 60]], hair, {});
    }
    if (st === 'bun') E(50, 15, 10, 8, hair, {});
    if (st === 'ponytail') R0(71, 37, 6, 5, acc, {});
  }
  // 모자
  if (spec.hat === 'wizard') {
    const hc = toon(spec.hatC || '#5a3b8c');
    P([[50, -12], [25, 26], [77, 26]], hc, { contrast: 1.1 });
    P([[49, -12], [64, -15], [57, 2]], hc, {});
    E(50, 27, 35, 6, hc, {});
    R(30, 20, 40, 5, acc, {});
  } else if (spec.hat === 'pot') {
    E(50, 26, 28, 17, toon('#7c808a'), { clip: (x, y) => y < Y(32), contrast: 0.9 });
    R(20, 29, 60, 5, toon('#62666e'), {});
  } else if (spec.hat === 'band') {
    R(27, 29, 46, 5, acc, {});
  }
  p.cel(S(5.5), S(2.2), S(1.6));
  p.ink(th, inn);
  return p.canvas();
}

/* ───────── 작은 도트 물건(흔적·장식) ───────── */
function itemIcon(kind, W = 40) {
  const p = new Pix(W, W);
  const k = W / 40;
  const R = (x, y, w, h, c, o) => p.rect(x * k, y * k, Math.max(1, w * k), Math.max(1, h * k), ramp(c, 5, 0.6), o || { grad: 'xy' });
  const E = (x, y, rx, ry, c, o) => p.ellipse(x * k, y * k, rx * k, ry * k, ramp(c, 5, 0.6), o || {});
  const P = (pts, c, o) => p.poly(pts.map(([x, y]) => [x * k, y * k]), ramp(c, 5, 0.6), o || {});
  const L = (x0, y0, x1, y1, c) => p.line(x0 * k, y0 * k, x1 * k, y1 * k, rgb(c));
  switch (kind) {
    case 'letters': for (let i = 0; i < 4; i++) R(6 + i, 24 - i * 4, 26, 12, i % 2 ? '#e8dcc0' : '#d9cba8');
      L(6, 16, 34, 16, '#8a3b2a'); L(19, 10, 19, 30, '#8a3b2a'); E(19, 16, 2.5, 2.5, '#a8322a'); break;
    case 'cloth': P([[6, 30], [14, 10], [34, 14], [28, 32]], '#7f8a9c'); E(20, 20, 5, 5, '#c9a24a'); break;
    case 'glove': P([[12, 34], [10, 14], [14, 8], [18, 12], [20, 6], [24, 10], [27, 8], [29, 14], [32, 12], [30, 34]], '#8a5b3c'); break;
    case 'pouch': E(20, 26, 12, 10, '#9c7a4f'); R(16, 12, 8, 6, '#7a5a38'); for (let i = 0; i < 5; i++) E(14 + i * 3, 18 + (i % 2), 1.4, 2, '#e3c56f', { flat: 0.8 }); break;
    case 'list': R(8, 4, 24, 32, '#efe6cf'); for (let i = 0; i < 6; i++) { L(11, 9 + i * 4, 28, 9 + i * 4, i < 5 ? '#6b5a4a' : '#2b2b44'); if (i < 5) L(10, 9 + i * 4, 29, 8 + i * 4, '#b03a32'); } break;
    case 'cert': R(6, 8, 28, 24, '#e9dcb4'); L(10, 14, 30, 14, '#5a4a3a'); L(10, 18, 26, 18, '#5a4a3a'); L(10, 22, 28, 22, '#5a4a3a'); E(27, 28, 4, 4, '#b8322a'); break;
    case 'papers': for (let i = 0; i < 3; i++) R(8 + i * 3, 10 + i * 5, 18, 14, ['#f0d878', '#e9cf6a', '#f6e08a'][i]); break;
    case 'shell': E(20, 22, 12, 10, '#f0c9b4', { contrast: 1.3 }); for (let i = -2; i <= 2; i++) L(20, 30, 20 + i * 5, 14, '#c98f7a'); break;
    case 'notebook': R(8, 6, 24, 30, '#6d4b2c'); R(10, 8, 20, 26, '#eadfc4'); for (let i = 0; i < 5; i++) L(12, 12 + i * 4, 27, 12 + i * 4, '#7a6a5a'); break;
    case 'wool': for (const [x, y, r] of [[14, 22, 8], [24, 20, 9], [20, 28, 8], [28, 28, 7]]) E(x, y, r, r * 0.9, '#f2efe6'); break;
    case 'flute': P([[6, 30], [10, 34], [34, 10], [30, 6]], '#b98a52'); for (let i = 0; i < 4; i++) E(14 + i * 4, 26 - i * 4, 1, 1, '#4a3020', { flat: 0 }); break;
    case 'menu': R(8, 6, 24, 30, '#f3ead2'); for (let i = 0; i < 6; i++) L(11, 11 + i * 4, 23 + (i % 3) * 2, 11 + i * 4, '#4a6a3a'); break;
    case 'cups': for (let i = 0; i < 5; i++) { R(2 + i * 7.4, 18 + (i % 2) * 4, 6, 12, i === 4 ? '#b6b0a2' : '#9a8a6a'); } break;
    case 'cushion': E(20, 24, 15, 9, '#8c3a3a'); E(20, 22, 10, 5, '#a84848'); break;
    case 'banner': P([[8, 6], [32, 6], [32, 32], [20, 26], [8, 32]], '#5a6b3a'); E(20, 16, 5, 5, '#d9c06a'); break;
    case 'tea': E(20, 24, 12, 10, '#7a8a4a'); L(14, 18, 26, 18, '#4a5a2a'); break;
    case 'scope': P([[6, 26], [10, 32], [34, 14], [30, 8]], '#8a7a5a'); E(31, 11, 4, 4, '#9ab8c8'); break;
    case 'receipt': R(11, 4, 18, 32, '#f6f1e3', { flat: 0.7 }); for (let i = 0; i < 6; i++) L(14, 9 + i * 4, 25 - (i % 2) * 3, 9 + i * 4, '#4a4a5a'); break;
    case 'insignia': P([[20, 4], [34, 14], [30, 34], [20, 30], [10, 34], [6, 14]], '#2a2230'); P([[20, 10], [26, 18], [20, 26], [14, 18]], '#b02a3a'); break;
    case 'map': R(5, 8, 30, 24, '#d9c79a'); L(8, 28, 16, 18, '#7a2a2a'); L(16, 18, 26, 20, '#7a2a2a'); L(26, 20, 32, 11, '#7a2a2a'); E(32, 11, 2, 2, '#b02a2a', { flat: 0.5 }); break;
    case 'herb': for (let i = 0; i < 5; i++) P([[18 + i, 34], [10 + i * 5, 8 + (i % 2) * 4], [16 + i * 4, 12]], i % 2 ? '#5d8c3a' : '#76a646'); R(14, 28, 12, 4, '#9c7a4f'); break;
    case 'bandage': E(20, 20, 13, 13, '#efe7da'); E(20, 20, 5, 5, '#cfc6b6'); break;
    case 'lunch': R(6, 16, 28, 16, '#9c6b3f'); R(6, 12, 28, 6, '#c89a5a'); break;
    case 'gift': R(8, 14, 24, 20, '#7a4a8c'); R(18, 14, 4, 20, '#e3c56f'); E(16, 11, 5, 3, '#e3c56f'); E(24, 11, 5, 3, '#e3c56f'); break;
    case 'arrow': L(6, 34, 32, 8, '#7a5a3a'); P([[32, 8], [26, 10], [30, 14]], '#9aa0aa'); P([[6, 34], [4, 28], [10, 30]], '#e8e2d0'); break;
    case 'ribbon': P([[20, 20], [6, 12], [8, 28]], '#d0526a'); P([[20, 20], [34, 12], [32, 28]], '#d0526a'); E(20, 20, 3, 3, '#e86a82'); break;
    case 'prayer': R(8, 6, 24, 28, '#e3d6b0'); P([[20, 10], [22, 16], [28, 16], [23, 20], [25, 27], [20, 23], [15, 27], [17, 20], [12, 16], [18, 16]], '#c9a24a'); break;
    case 'drawing': R(6, 6, 28, 28, '#f3ecd8'); E(20, 22, 6, 8, '#d08a6a'); L(12, 32, 28, 32, '#5a8a3a'); E(14, 14, 3, 3, '#e8c040'); break;
    case 'sword': L(8, 32, 30, 10, '#c9d0da'); L(9, 32, 31, 10, '#8a93a6'); L(10, 26, 16, 32, '#7a5a3a'); break;
    case 'whetstone': R(8, 16, 24, 10, '#6a6e78'); break;
    default: E(20, 20, 12, 12, '#999999');
  }
  p.outline(0.5, 0.85);
  return p.canvas();
}
