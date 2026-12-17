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

/* ───────── 인물(상반신) ─────────
   설계 공간 100×125 에서 그리고 W 픽셀 너비로 줄인다. 작은 크기에서는 눈·입을 1~2칸으로 단순화한다. */
const SKIN = { fair: '#f2c7a5', warm: '#e0a984', tan: '#c68a5e', pale: '#d9c9c4', ruddy: '#e6b08f' };

function figure(spec, W, expr = 'n', o = {}) {
  const k = W / 100, H = Math.round(125 * k);
  const p = new Pix(W, H);
  const S = (v) => v * k;
  const skin = ramp(SKIN[spec.skin] || spec.skin || SKIN.fair, 5, 0.42);
  const hair = ramp(spec.hair, 5, 0.6);
  const main = ramp(spec.main, 5, 0.6);
  const acc = ramp(spec.acc || '#c9a24a', 5, 0.6);
  const big = W >= 70;
  const E = (cx, cy, rx, ry, r, oo) => p.ellipse(S(cx), S(cy), S(rx), S(ry), r, oo);
  const P = (pts, r, oo) => p.poly(pts.map(([x, y]) => [S(x), S(y)]), r, oo);
  const R = (x, y, w, h, r, oo) => p.rect(S(x), S(y), Math.max(1, S(w)), Math.max(1, S(h)), r, oo);
  const st = spec.style || 'short';

  // 뒷머리
  if (st === 'long' || st === 'ponytail' || st === 'bun') P([[25, 38], [75, 38], [80, 90], [20, 90]], hair, { bias: -0.2, contrast: 0.7 });
  if (st === 'ponytail') E(80, 66, 8, 22, hair, { bias: -0.1 });
  if (st === 'hood') P([[18, 52], [30, 14], [70, 14], [82, 52], [90, 96], [10, 96]], ramp(spec.hood || spec.main, 5, 0.6), { bias: -0.2 });
  // 몸통
  const torso = [[4, 125], [8, 90], [24, 73], [76, 73], [92, 90], [96, 125]];
  P(torso, main, { contrast: 1.1 });
  if (spec.outfit === 'robe') {
    P([[36, 73], [50, 100], [64, 73]], acc, {});
    P([[43, 73], [50, 92], [57, 73]], skin, { bias: -0.2 });
    if (spec.stars) for (const [sx, sy] of [[22, 104], [76, 110], [64, 118], [30, 118]]) R(sx, sy, 3, 3, acc, { flat: 1 });
  } else if (spec.outfit === 'armor') {
    const pl = ramp(spec.plate || '#8a93a6', 6, 0.5);
    P([[28, 80], [72, 80], [74, 125], [26, 125]], pl, { contrast: 0.8, bias: -0.08 });
    P([[30, 74], [70, 74], [64, 84], [36, 84]], pl, { bias: -0.15 });
    E(19, 86, 15, 10, pl, { contrast: 0.75, bias: -0.12 });
    E(81, 86, 15, 10, pl, { contrast: 0.75, bias: -0.12 });
    R(10, 92, 18, 3, pl, { flat: 0.15 }); R(72, 92, 18, 3, pl, { flat: 0.15 });
    if (spec.crest) { P([[42, 94], [58, 94], [58, 106], [50, 114], [42, 106]], acc, {}); R(49, 96, 2, 14, ramp('#dfe6ee', 4, 0.3), { flat: 0.7 }); }
  } else if (spec.outfit === 'leather') {
    const lp = ramp(spec.plate || '#5b4033', 5, 0.45);
    P([[28, 78], [72, 78], [76, 125], [24, 125]], lp, { contrast: 0.8 });
    R(18, 104, 64, 5, acc, { grad: 'x' });
    P([[8, 92], [14, 80], [30, 76], [34, 92]], lp, { bias: -0.05 });
    P([[92, 92], [86, 80], [70, 76], [66, 92]], lp, { bias: -0.15 });
    p.line(S(40), S(82), S(60), S(120), acc[1]);
  } else if (spec.outfit === 'apron') {
    P([[34, 90], [66, 90], [70, 125], [30, 125]], ramp('#e2d6bc', 5, 0.3), { contrast: 0.6 });
    p.line(S(34), S(90), S(26), S(74), ramp('#e2d6bc', 5, 0.3)[1]); p.line(S(66), S(90), S(74), S(74), ramp('#e2d6bc', 5, 0.3)[1]);
    P([[41, 73], [50, 84], [59, 73]], skin, { bias: -0.2 });
  } else if (spec.outfit === 'tunic') {
    P([[42, 73], [50, 86], [58, 73]], skin, { bias: -0.2 });
    R(8, 108, 84, 5, acc, { grad: 'x' });
  } else if (spec.outfit === 'cloak') {
    P([[4, 125], [10, 90], [50, 76], [90, 90], [96, 125]], ramp(spec.hood || '#2b2a3a', 5, 0.6), { contrast: 0.9 });
    P([[40, 80], [50, 125], [60, 80]], main, {});
  }
  // 목도리
  // 목
  R(43, 60, 14, 15, skin, { bias: -0.32, contrast: 0.5 });
  R(43, 64, 14, 4, skin, { flat: 0.05 });
  if (spec.scarf) { R(32, 66, 36, 11, ramp(spec.scarf, 5, 0.5), { grad: 'x' }); P([[56, 74], [64, 74], [66, 92], [58, 90]], ramp(spec.scarf, 5, 0.5), {}); }
  // 귀·머리
  E(29, 49, 4.5, 6.5, skin, { bias: -0.1 });
  E(71, 49, 4.5, 6.5, skin, { bias: -0.1 });
  const head = E(50, 44, 21, 23, skin, { contrast: 0.75, bias: 0.12 });
  // 수염
  if (spec.beard) P([[32, 52], [68, 52], [64, 66], [50, 72], [36, 66]], hair, { clip: (x, y) => y > S(56) });
  // 얼굴
  const eyeC = ramp(spec.eye || '#3a5f8a', 4, 0.7);
  const dark = [40, 24, 30];
  const ey = 48;
  if (expr === 'b') {
    for (const ex of [40, 60]) p.line(S(ex - 4), S(ey + 1), S(ex + 4), S(ey + 1), dark, head);
  } else if (big) {
    for (const ex of [40, 60]) {
      p.ellipse(S(ex), S(ey), S(4.6), S(3.6), [[238, 232, 226], [250, 246, 240]], { flat: 1, mat: head });
      p.ellipse(S(ex + 0.4), S(ey + 0.4), S(2.7), S(3.4), eyeC, { mat: head, bias: -0.1 });
      p.ellipse(S(ex + 0.4), S(ey + 0.6), S(1.3), S(1.8), [[20, 14, 20]], { flat: 0, mat: head });
      p.set(S(ex - 0.8), S(ey - 1.2), [255, 255, 255], head);
      p.line(S(ex - 5), S(ey - 3.6), S(ex + 5), S(ey - 3.6), dark, head);
      if (spec.tired) p.line(S(ex - 3), S(ey + 4.6), S(ex + 3), S(ey + 4.6), skin[0], head);
    }
  } else if (W >= 50) {
    for (const ex of [40, 60]) {
      const x = Math.round(S(ex)), y = Math.round(S(ey));
      p.set(x - 1, y - 1, dark, head); p.set(x, y - 1, dark, head); p.set(x + 1, y - 1, dark, head);
      p.set(x - 1, y, [245, 240, 232], head); p.set(x, y, eyeC[1], head); p.set(x + 1, y, eyeC[0], head);
      p.set(x, y + 1, eyeC[0], head);
    }
  } else {
    for (const ex of [40, 60]) { p.set(S(ex), S(ey - 1), dark, head); p.set(S(ex), S(ey) + 1, dark, head); }
  }
  // 눈썹
  const bt = expr === 'd' ? 2.5 : expr === 'a' ? -2.5 : 0;
  if (big || W >= 40) {
    const bc = hair[0];
    p.line(S(35), S(40 - bt * (spec.side ? 0 : 0.2)), S(45), S(40 + bt), bc, head);
    p.line(S(55), S(40 + bt), S(65), S(40 - bt * 0.2), bc, head);
  }
  // 코·입·볼
  p.set(S(51), S(56), skin[1], head); if (big) p.set(S(51), S(55), skin[1], head);
  const mc = [120, 50, 50];
  if (expr === 's') { for (let i = -5; i <= 5; i++) p.set(S(50 + i), S(62 + (25 - i * i) * -0.05 + 1.2), mc, head); }
  else if (expr === 'd') { for (let i = -4; i <= 4; i++) p.set(S(50 + i), S(63 - (16 - i * i) * 0.06), mc, head); }
  else if (expr === 'o') { p.ellipse(S(50), S(63), S(2.2), S(2.6), [[90, 30, 40]], { flat: 0, mat: head }); }
  else p.line(S(46), S(62.5), S(54), S(62.5), mc, head);
  if (spec.blush || expr === 's') { for (const bx of [34, 66]) p.ellipse(S(bx), S(56), S(3.5), S(1.6), [[232, 140, 130]], { flat: 0, mat: head, dither: 0 }); }
  if (spec.freckles) for (const [fx, fy] of [[36, 53], [39, 55], [62, 54], [65, 52], [60, 56]]) p.set(S(fx), S(fy), skin[0], head);
  if (spec.scar) p.line(S(58), S(36), S(66), S(58), [150, 80, 80], head);
  // 앞머리
  const hp = { clip: (x, y) => true };
  if (st === 'bald') {
    // 없음
  } else if (st === 'hood') {
    P([[24, 52], [28, 22], [50, 14], [72, 22], [76, 52], [70, 40], [50, 30], [30, 40]], ramp(spec.hood || spec.main, 5, 0.6), {});
    P([[32, 40], [50, 30], [68, 40], [66, 34], [50, 27], [34, 34]], hair, {});
  } else {
    E(50, 33, 24, 17, hair, { clip: (x, y) => y < S(42), contrast: 0.7, bias: 0.05 });
    if (st !== 'messy' && st !== 'crop') { P([[26, 30], [32, 30], [31, 54], [26, 52]], hair, { bias: -0.1 }); P([[68, 30], [74, 30], [74, 52], [69, 54]], hair, { bias: -0.2 }); }
    if (st === 'messy') {
      for (const [a, b, c] of [[28, 40, 34], [36, 44, 40], [44, 42, 50], [54, 44, 58], [62, 40, 68], [70, 42, 74]])
        P([[a, 30], [c, 30], [b, 46]], hair, {});
      P([[24, 34], [20, 22], [32, 26]], hair, {}); P([[76, 34], [80, 22], [68, 26]], hair, {});
    } else if (st === 'short') {
      P([[27, 28], [73, 28], [74, 44], [66, 37], [58, 40], [52, 35], [44, 40], [36, 37], [26, 44]], hair, { contrast: 0.7 });
    } else if (st === 'crop') {
      P([[28, 28], [72, 28], [73, 42], [62, 34], [50, 36], [38, 34], [27, 42]], hair, { contrast: 0.7 });
    } else {
      P([[26, 30], [74, 30], [76, 58], [70, 42], [56, 36], [40, 40], [30, 44], [24, 58]], hair, {});
    }
    if (st === 'bun') E(50, 16, 10, 8, hair, {});
    if (st === 'ponytail') R(70, 38, 6, 5, acc, {});
  }
  // 모자
  if (spec.hat === 'wizard') {
    P([[50, -8], [26, 26], [76, 26]], ramp(spec.hatC || '#5a3b8c', 5, 0.6), { contrast: 1.3 });
    P([[50, -8], [64, -14], [58, 4]], ramp(spec.hatC || '#5a3b8c', 5, 0.6), {});
    E(50, 27, 34, 6, ramp(spec.hatC || '#5a3b8c', 5, 0.6), {});
    R(30, 21, 40, 4, acc, { grad: 'x' });
  } else if (spec.hat === 'pot') {
    E(50, 26, 27, 16, ramp('#6f737c', 5, 0.5), { clip: (x, y) => y < S(32), contrast: 0.9, bias: -0.05 });
    R(21, 29, 58, 4, ramp('#5a5d66', 5, 0.5), { grad: 'x' });
  } else if (spec.hat === 'band') {
    R(28, 30, 44, 4, acc, { grad: 'x' });
  }
  p.outline();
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
