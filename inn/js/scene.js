'use strict';
/* 여관 1층(계산대 너머로 본 1인칭, 640×360)과 손님 방을 도트로 그린다. */
const SW = 640, SH = 360;

const WOOD = ramp('#6a4128', 6, 0.7);
const WOOD_D = ramp('#4a2c1c', 6, 0.7);
const FLOOR = ramp('#70482c', 6, 0.65);
const STONE = ramp('#8a8178', 6, 0.7);
const IRON = ramp('#4c4a50', 5, 0.7);

/* 1인칭: 계산대 너머로 손님을 한 명씩 마주 본다. */
const FOCUS = { x: 176, top: 30, W: 250 };
const COUNTER_Y = 292;
const WINDOW = { x: 44, y: 58, w: 105, h: 108 };

/* 가구·물건 그림: 사용자가 준 그림판(img/props.webp). 오기 전에는 도트로 그린다. */
const PROPIMG = new Image(); PROPIMG.src = 'img/props.webp';
function propOk() { return typeof PROPS !== 'undefined' && PROPIMG.complete && PROPIMG.naturalWidth > 0; }
/* (cx, by) = 물건 아래 가운데, k = 배율 */
function prop(g, name, cx, by, k = 1) {
  const r = PROPS[name]; if (!r) return;
  const w = Math.round(r[2] * k), h = Math.round(r[3] * k);
  g.imageSmoothingEnabled = k < 1; g.imageSmoothingQuality = 'high';
  g.drawImage(PROPIMG, r[0], r[1], r[2], r[3], Math.round(cx - w / 2), Math.round(by - h), w, h);
  g.imageSmoothingEnabled = false;
}
const DOOR = { x: 290, y: 80, w: 60, h: 156 };
const FIRE = { x: 530, y: 230, s: 0.7 };

function paintInn() {
  const P = propOk();
  const p = new Pix(SW, SH);
  // 벽 판자
  for (let i = 0; i * 22 < SW; i++) {
    const tone = (hash2(i, 1) - 0.5) * 0.25;
    const m = p.next();
    for (let y = 22; y < 236; y++) for (let x = i * 22; x < i * 22 + 22 && x < SW; x++) {
      const gx = x - i * 22;
      let s = 0.52 + tone + Math.sin((y + hash2(i, 7) * 50) * 0.21 + Math.sin(y * 0.05 + i) * 2) * 0.05;
      if (gx === 0) s = 0.08; else if (gx === 1) s -= 0.15; else if (gx === 21) s -= 0.2;
      if (hash2(x, y, 9) > 0.985) s -= 0.15;
      p.set(x, y, p.pick(WOOD, clamp(s, 0, 1), x, y), m);
    }
  }
  // 천장 들보
  p.rect(0, 0, SW, 22, WOOD_D, { grad: 'y', noise: 0.2 });
  p.rect(0, 20, SW, 4, WOOD_D, { flat: 0.15 });
  for (const bx of [160, 440]) p.rect(bx, 0, 14, 236, WOOD_D, { grad: 'x', noise: 0.15 });
  // 징두리 판벽
  p.rect(0, 214, SW, 22, WOOD_D, { grad: 'y', noise: 0.15 });
  p.rect(0, 212, SW, 3, WOOD, { flat: 0.9 });
  // 바닥(멀수록 좁은 판자)
  let y0 = 236, hgt = 6, row = 0;
  while (y0 < SH) {
    const off = (row * 37) % 90;
    for (let x0 = -off; x0 < SW; x0 += 90) {
      const m = p.next(), tone = (hash2(x0, row, 4) - 0.5) * 0.25;
      for (let y = y0; y < y0 + hgt && y < SH; y++) for (let x = Math.max(0, x0); x < x0 + 90 && x < SW; x++) {
        let s = 0.42 + tone + (y - 236) * 0.0016 + Math.sin(x * 0.18 + row) * 0.03;
        if (y === y0) s = 0.12; else if (y === y0 + 1) s += 0.16;
        if (x === x0) s = 0.15;
        p.set(x, y, p.pick(FLOOR, clamp(s, 0, 1), x, y), m);
      }
    }
    y0 += hgt; hgt = Math.min(16, hgt + 2); row++;
  }
  // 창문(유리 칸은 비워 둔다 → 하늘이 비친다)
  const { x: wx, y: wy, w: ww, h: wh } = WINDOW;
  if (!P) p.rect(wx - 8, wy - 8, ww + 16, wh + 16, WOOD_D, { grad: 'xy' });
  for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) { const i = y * SW + x; p.d[i * 4 + 3] = 0; p.m[i] = 0; }
  if (!P) {
    p.rect(wx + ww / 2 - 3, wy, 6, wh, WOOD_D, { grad: 'x' });
    p.rect(wx, wy + wh / 2 - 3, ww, 6, WOOD_D, { grad: 'y' });
    p.rect(wx - 12, wy + wh + 6, ww + 24, 7, WOOD, { grad: 'y' });
  }
  // 진열 선반과 병
  if (!P) for (const sy of [86, 132]) {
    p.rect(184, sy, 96, 6, WOOD, { grad: 'y' });
    p.rect(188, sy + 6, 4, 6, WOOD_D, { flat: 0.2 }); p.rect(272, sy + 6, 4, 6, WOOD_D, { flat: 0.2 });
    let bx = 190;
    while (bx < 268) {
      const kind = hash2(bx, sy) * 4 | 0, h = 14 + (hash2(bx, sy, 2) * 12 | 0);
      const col = ['#3f7a4a', '#7a3a3a', '#a8833a', '#4a5a8c'][kind];
      if (kind === 2) { p.ellipse(bx + 7, sy - 7, 7, 7, ramp('#b98a52'), {}); bx += 16; continue; }
      p.rect(bx + 2, sy - h + 4, 8, h - 4, ramp(col, 5, 0.7), { grad: 'x' });
      p.rect(bx + 4, sy - h, 4, 5, ramp(col, 5, 0.7), { grad: 'x' });
      p.set(bx + 4, sy - h + 7, [240, 240, 230]);
      bx += 13;
    }
  }
  // 문
  const { x: dx, y: dy, w: dw, h: dh } = DOOR;
  if (!P) {
  p.rect(dx - 7, dy - 7, dw + 14, dh + 7, WOOD_D, { grad: 'xy' });
  for (let i = 0; i < 4; i++) p.rect(dx + i * 15, dy, 15, dh, ramp('#7a4c2c', 6, 0.6), { grad: 'x', noise: 0.25 });
  for (const by of [dy + 24, dy + dh - 34]) p.rect(dx, by, dw, 6, IRON, { grad: 'y' });
  p.ellipse(dx + 50, dy + 86, 4, 4, ramp('#c9a24a'), {});
  }
  p.rect(dx + 22, dy - 22, 16, 10, ramp('#c9a24a', 5, 0.5), { grad: 'y' }); // 문 위 종
  // 게시판
  p.rect(364, 84, 60, 56, WOOD_D, { grad: 'xy', noise: 0.2 });
  p.rect(367, 87, 54, 50, ramp('#a6845a'), { noise: 0.3, flat: 0.5 });
  if (!P) for (const [qx, qy, c] of [[370, 90, '#efe6cf'], [394, 94, '#e9dcb4'], [378, 110, '#f2ecd8'], [402, 114, '#e3d6b0']]) {
    p.rect(qx, qy, 16, 18, ramp(c, 5, 0.35), { grad: 'y' });
    p.set(qx + 7, qy + 1, [170, 40, 40]);
    for (let l = 0; l < 3; l++) p.line(qx + 3, qy + 6 + l * 4, qx + 12, qy + 6 + l * 4, [110, 96, 80]);
  }
  // 벽난로(오른쪽)
  if (!P) {
  p.rect(462, 100, 146, 136, STONE, { flat: 0.3 });
  for (let row2 = 0; row2 < 9; row2++) for (let c = 0; c < 8; c++) {
    const sx = 464 + c * 20 + (row2 % 2) * 10, sy = 104 + row2 * 15;
    if (sx > 600) continue;
    p.ellipse(sx + 9, sy + 7, 10, 7.5, STONE, { bias: (hash2(row2, c) - 0.5) * 0.3 });
  }
  p.rect(492, 172, 84, 64, ramp('#1a1012', 4, 0.5), { flat: 0.2 });
  p.ellipse(534, 174, 42, 18, ramp('#1a1012', 4, 0.5), { flat: 0.2, clip: (x, y) => y < 174 });
  p.rect(452, 152, 166, 10, WOOD, { grad: 'y' });
  p.rect(454, 161, 162, 3, WOOD_D, { flat: 0.1 });
  for (const lx of [502, 520, 538, 554]) p.rect(lx, 226, 14, 6, ramp('#5a3a26'), { grad: 'y' });
  }
  // 걸린 등
  for (const lx of [214, 420]) { p.line(lx, 0, lx, 30, IRON[1]); p.rect(lx - 6, 30, 12, 14, IRON, { grad: 'x' }); p.rect(lx - 4, 33, 8, 8, ramp('#ffd27a', 3, 0.2), { flat: 0.9 }); }
  p.outline(0.7, 0.9, [20, 10, 14]);
  const c = p.canvas();
  if (P) {
    const g = c.getContext('2d');
    prop(g, 'window', wx + 54, wy + 116);
    prop(g, 'bookshelf', 232, 240, 0.82);
    prop(g, 'door', DOOR.x + DOOR.w / 2, 238, 1.16);
    for (const [n, qx, qy, k] of [['parchment', 380, 110, 0.3], ['letter', 406, 112, 0.42], ['note', 384, 134, 0.42], ['paper', 408, 136, 0.4]]) prop(g, n, qx, qy, k);
    prop(g, 'fireplace', 534, 240, 1.1);
    prop(g, 'barrel', 392, 250, 0.72);
    prop(g, 'plant_big', 446, 254, 0.78);
  }
  return c;
}
/* 계산대(바로 앞, 화면 아래) */
function paintCounter() {
  const P = propOk();
  const p = new Pix(SW, SH);
  const top = ramp('#8a5a36', 6, 0.55);
  // 계산대 윗면: 멀리 가장자리 → 가까이 판자
  p.rect(0, COUNTER_Y - 4, SW, 6, ramp('#a87448', 5, 0.5), { grad: 'y' });
  let y0 = COUNTER_Y + 2, hgt = 10, row = 0;
  while (y0 < SH) {
    const m = p.next();
    for (let y = y0; y < y0 + hgt && y < SH; y++) for (let x = 0; x < SW; x++) {
      let s = 0.55 - (y - COUNTER_Y) * 0.0025 + (hash2(x >> 3, row, 6) - 0.5) * 0.08 + Math.sin(x * 0.045 + row * 2 + Math.sin(x * 0.01)) * 0.05;
      if (y === y0) s = 0.15;
      p.set(x, y, p.pick(top, clamp(s, 0, 1), x, y), m);
    }
    y0 += hgt; hgt += 6; row++;
  }
  // 장부와 깃펜
  if (!P) {
  p.poly([[24, 316], [112, 308], [122, 350], [30, 360]], ramp('#efe6cf', 5, 0.3), { flat: 0.6 });
  p.line(72, 311, 76, 355, [150, 130, 110]);
  for (let l = 0; l < 6; l++) { p.line(34, 322 + l * 6, 66, 319 + l * 6, [120, 100, 86]); p.line(82, 318 + l * 6, 112, 315 + l * 6, [120, 100, 86]); }
  p.poly([[110, 312], [140, 290], [143, 293], [114, 316]], ramp('#e8e4dc', 4, 0.3), {});
  // 잔
  p.rect(578, 304, 26, 30, ramp('#9a8a6a', 5, 0.6), { grad: 'x' });
  p.ellipse(591, 304, 13, 4, ramp('#4a2a1a', 3, 0.3), { flat: 0.4 });
  p.rect(603, 312, 8, 14, ramp('#9a8a6a', 5, 0.6), { grad: 'x', bias: -0.15 });
  }
  // 작은 종
  p.ellipse(500, 316, 12, 10, ramp('#c9a24a', 5, 0.6), { clip: (x, y) => y < 318 });
  p.rect(486, 316, 28, 4, ramp('#6a4a2a'), { grad: 'y' });
  p.rect(498, 302, 4, 4, ramp('#c9a24a'), {});
  p.outline(0.6, 0.9, [20, 10, 14]);
  const c = p.canvas();
  if (P) {
    const g = c.getContext('2d');
    prop(g, 'paper', 72, 358, 1.45);
    prop(g, 'quill', 128, 330, 0.95);
    prop(g, 'tankard', 592, 340, 0.95);
  }
  return c;
}

/* 하늘(창문) — phase: morning/day/afternoon/night/dawn, front: 0~100 마왕군을 밀어낸 정도 */
function paintSky(phase, front) {
  const { w, h } = WINDOW;
  const p = new Pix(w, h);
  const sk = {
    morning: ['#f2d6a2', '#c9d8e8', '#8fb4d8'], day: ['#bfe0f2', '#8cc4ea', '#5e9fd6'],
    afternoon: ['#f6b26b', '#e08a5a', '#8a5a8c'], night: ['#2a2f5a', '#1a1d3e', '#0c0e22'],
    dawn: ['#ffd9a0', '#f4b08a', '#9ab8e0'],
  }[phase];
  const cols = sk.map(rgb);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = 1 - y / h;
    const v = t * 2 + (BAYER[(y & 3) * 4 + (x & 3)] - 0.5) * 0.7;
    p.set(x, y, cols[clamp(Math.round(v), 0, 2)]);
  }
  if (phase === 'night') {
    for (let i = 0; i < 26; i++) p.set(hash2(i, 1) * w, hash2(i, 2) * h * 0.6, [230, 230, 255]);
    p.ellipse(76, 20, 9, 9, ramp('#f4efd2', 4, 0.3), { flat: 0.8 });
    p.ellipse(80, 17, 8, 8, cols[1], { flat: 0, dither: 0 });
  } else if (phase !== 'afternoon') {
    p.ellipse(22, 22, 8, 8, ramp('#fff3c4', 3, 0.2), { flat: 1, dither: 0 });
  } else {
    p.ellipse(28, 66, 11, 11, ramp('#ffd27a', 3, 0.2), { flat: 1, dither: 0 });
  }
  // 먼 산과 마왕성
  const dim = phase === 'night' ? 0.25 : phase === 'afternoon' ? 0.55 : 0.85;
  const mt = ramp(phase === 'night' ? '#1c2040' : '#5a6a8a', 4, 0.4);
  for (let x = 0; x < w; x++) {
    const top = 70 + Math.sin(x * 0.07) * 8 + Math.sin(x * 0.19 + 1) * 4;
    for (let y = top | 0; y < h; y++) p.set(x, y, p.pick(mt, dim * 0.6 - (y - top) * 0.004, x, y));
  }
  const fall = clamp(front / 100, 0, 1);
  if (fall < 1) {
    const cx = 78, base = 74;
    const tw = ramp('#2a1a2a', 4, 0.5);
    p.rect(cx - 8, base - 22, 16, 22, tw, { grad: 'x' });
    p.rect(cx - 3, base - 34, 6, 14, tw, { grad: 'x' });
    p.rect(cx - 14, base - 14, 5, 14, tw, { grad: 'x' }); p.rect(cx + 9, base - 16, 5, 16, tw, { grad: 'x' });
    p.set(cx, base - 26, [230, 60, 60]);
    // 먹구름: 전선이 밀릴수록 작아진다
    const r = 30 * (1 - fall) + 4;
    for (let i = 0; i < 6; i++) p.ellipse(cx - r + i * r * 0.4, base - 36 - (i % 2) * 6, r * 0.45, r * 0.25, ramp('#3a2a40', 4, 0.5), { bias: -0.1 });
  }
  // 가까운 언덕
  const hl = ramp(phase === 'night' ? '#1a2a22' : '#4a6a3a', 4, 0.5);
  for (let x = 0; x < w; x++) {
    const top = 88 + Math.sin(x * 0.05 + 2) * 5;
    for (let y = top | 0; y < h; y++) p.set(x, y, p.pick(hl, dim * 0.7, x, y));
  }
  return p.canvas();
}

/* 장식(여관의 모습) — warmth: 손님 맞이 준비 단계, deco: 인연이 남긴 것 */
function paintDecor(warmth, deco) {
  if (propOk()) return paintDecorProps(warmth, deco);
  const p = new Pix(SW, SH);
  if (warmth >= 3) { // 들보에 건 꽃줄
    for (let x = 0; x < SW; x += 2) { const y = 26 + Math.sin(x / SW * Math.PI * 4) * 6 + 6; p.set(x, y, [90, 120, 60]); }
    for (let i = 0; i < 16; i++) { const x = 20 + i * 40, y = 32 + Math.sin(x / SW * Math.PI * 4) * 6; p.ellipse(x, y, 3, 3, ramp(['#e86a6a', '#f2d06a', '#e8e0f0'][i % 3]), {}); }
  }
  if (deco.ethan) { // 벽난로 위 낡은 가문 방패
    p.poly([[520, 112], [548, 112], [548, 132], [534, 146], [520, 132]], ramp('#3a5a8a', 5, 0.6), {});
    p.rect(532, 114, 4, 26, ramp('#dfe6ee'), { flat: 0.8 });
  }
  if (deco.lira) { // 게시판 옆 목표 쪽지
    p.rect(430, 96, 18, 22, ramp('#efe6cf', 5, 0.3), { grad: 'y' });
    for (let i = 0; i < 4; i++) p.line(433, 101 + i * 4, 444, 101 + i * 4, i < 3 ? [176, 58, 50] : [43, 43, 68]);
  }
  if (deco.toby) { // 기둥에 붙은 양 그림
    p.rect(156, 150, 22, 20, ramp('#f3ecd8', 5, 0.3), { grad: 'y' });
    p.ellipse(167, 161, 6, 4, ramp('#f8f6ee', 4, 0.2), { flat: 0.9 });
    p.ellipse(162, 160, 2, 2, ramp('#3a3030'), { flat: 0.3 });
  }
  if (deco.noah) { // 창턱 화분
    p.rect(52, 156, 14, 10, ramp('#a8583a'), { grad: 'x' });
    for (const [lx, ly] of [[55, 148], [60, 144], [64, 149]]) p.ellipse(lx, ly, 3, 4, ramp('#5d8c3a'), {});
  }
  p.outline(0.6, 0.9);
  // 계산대 위 물건 — 손님 앞에 그려야 해서 따로 돌려준다
  const q = new Pix(SW, SH);
  if (warmth >= 1) { // 꽃병
    q.rect(410, 296, 18, 30, ramp('#4a6a8a', 5, 0.6), { grad: 'x' });
    for (const [fx, fy, c] of [[-6, -8, '#e86a6a'], [3, -12, '#f2d06a'], [9, -5, '#e8e0f0'], [-1, -2, '#e86a6a']]) q.ellipse(419 + fx, 296 + fy, 5, 5, ramp(c), {});
  }
  if (warmth >= 2) { // 초
    q.ellipse(170, 322, 16, 6, ramp('#8a8a90', 4, 0.5), {});
    q.rect(164, 296, 12, 26, ramp('#efe6cf', 4, 0.3), { grad: 'x' });
    q.rect(169, 290, 2, 6, ramp('#ffd27a', 3, 0.2), { flat: 1 });
  }
  if (deco.marta) { // 마르타가 남긴 잔
    q.rect(250, 302, 16, 22, ramp('#7a6a5a', 5, 0.6), { grad: 'x' });
  }
  q.outline(0.6, 0.9);
  return { back: p.canvas(), front: q.canvas() };
}

function paintDecorProps(warmth, deco) {
  const p = new Pix(SW, SH);
  if (warmth >= 3) { // 들보에 건 꽃줄
    for (let x = 0; x < SW; x += 2) { const y = 26 + Math.sin(x / SW * Math.PI * 4) * 6 + 6; p.set(x, y, [90, 120, 60]); }
    for (let i = 0; i < 16; i++) { const x = 20 + i * 40, y = 32 + Math.sin(x / SW * Math.PI * 4) * 6; p.ellipse(x, y, 3, 3, ramp(['#e86a6a', '#f2d06a', '#e8e0f0'][i % 3]), {}); }
    p.outline(0.6, 0.9);
  }
  const back = p.canvas(), b = back.getContext('2d');
  if (deco.ethan) prop(b, 'shield', 534, 104, 0.55); // 벽난로 위 낡은 가문 방패
  if (deco.lira) prop(b, 'note', 440, 120, 0.5);    // 게시판 옆 목표 쪽지
  if (deco.toby) prop(b, 'picture', 167, 172, 0.42); // 기둥에 붙은 양 그림
  if (deco.noah) prop(b, 'plant', 64, 172, 0.5);     // 창턱 화분
  const front = new Pix(SW, SH).canvas(), f = front.getContext('2d');
  if (warmth >= 1) prop(f, 'plant', 419, 330, 0.95); // 화분
  if (warmth >= 2) prop(f, 'candle', 170, 328, 0.95); // 초
  if (deco.marta) prop(f, 'tankard', 258, 328, 0.7); // 마르타가 남긴 잔
  return { back, front };
}

/* 빛과 어둠: 반 해상도에서 디더링한 어둠층 */
const LIGHTS_BASE = [
  { x: 534, y: 214, r: 200, w: 1, fire: true },
  { x: 214, y: 40, r: 130, w: 0.8 },
  { x: 420, y: 40, r: 120, w: 0.7 },
];
function paintLight(phase, warmth, flick, extra = []) {
  const w = SW, h = SH;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h), d = img.data;
  const dark = { morning: 0.18, day: 0.05, afternoon: 0.3, night: 0.72, dawn: 0.25, room: 0.35 }[phase] ?? 0.3;
  const tint = phase === 'night' ? [12, 10, 34] : phase === 'afternoon' ? [60, 24, 30] : [20, 16, 30];
  const lights = phase === 'room' ? [] : LIGHTS_BASE.slice();
  if (phase !== 'night' && phase !== 'room') lights.push({ x: 96, y: 120, r: 220, w: phase === 'afternoon' ? 0.7 : 1 });
  if (warmth >= 2 && phase !== 'room') lights.push({ x: 170, y: 292, r: 90, w: 0.7, fire: true });
  lights.push(...extra);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let lit = 0, warm = 0;
    for (const L of lights) {
      const rr = L.r * (L.fire ? flick : 1);
      const dd = Math.hypot(x - L.x, (y - L.y) * 1.15) / rr;
      if (dd < 1) { const v = (1 - dd) * (1 - dd) * L.w; lit += v; if (L.fire) warm += v; }
    }
    const a = clamp(dark * (1 - lit * 1.3), 0, 0.92);
    const b = BAYER[(y & 3) * 4 + (x & 3)];
    const q = Math.floor(a * 10 + b * 0.95) / 10;
    const j = (y * w + x) * 4;
    const wv = clamp(warm * (dark + 0.2), 0, 0.5);
    const wq = Math.floor(wv * 10 + b * 0.95) / 10;
    if (wq > q) { d[j] = 255; d[j + 1] = 170; d[j + 2] = 80; d[j + 3] = wq * 90; }
    else { d[j] = tint[0]; d[j + 1] = tint[1]; d[j + 2] = tint[2]; d[j + 3] = q * 255; }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/* 불꽃(매 프레임) */
const FIRE_COLS = ['#4a140e', '#9a2a16', '#d8501c', '#f48a28', '#ffc04a', '#fff2b0'].map(rgb).map((c) => `rgb(${c[0]},${c[1]},${c[2]})`);
function drawFire(ctx, t, x = 83, y = 210, scale = 1) {
  // 장작 위 불덩이: 겹친 혀 모양을 2픽셀 격자로 그린다
  for (let gy = -56; gy <= 0; gy += 2) for (let gx = -34; gx <= 34; gx += 2) {
    const u = gx / (34 * scale), v = -gy / (56 * scale);
    const sway = Math.sin(t * 0.006 + v * 5 + Math.sin(gx * 0.2 + t * 0.003)) * 0.18 * v;
    const tongues = 0.55 + 0.45 * Math.sin((u + sway) * 9 + t * 0.004 + Math.sin(t * 0.002) * 2);
    const w = (1 - v) * (0.75 + 0.35 * tongues);
    let heat = w - Math.abs(u + sway) * 1.25 - v * 0.35 + (hash2(gx + (t / 70 | 0) * 7, gy, 1) - 0.5) * 0.22;
    if (heat <= 0.05) continue;
    ctx.fillStyle = FIRE_COLS[clamp(Math.round(heat * 6.2), 0, 5)];
    ctx.fillRect(x + gx, y + gy, 2, 2);
  }
  for (let i = 0; i < 10; i++) { // 불티
    const life = ((t * 0.0004 + hash2(i, 8)) % 1);
    ctx.fillStyle = life < 0.5 ? '#ffd060' : '#c8501c';
    ctx.fillRect(Math.round(x + (hash2(i, 9) - 0.5) * 50 + Math.sin(t * 0.003 + i) * 6), Math.round(y - 40 - life * 60), 1, 1);
  }
}

/* 손님 방(치우기) */
function paintRoom(theme) {
  const P = propOk();
  const p = new Pix(SW, SH);
  const wall = ramp(theme.wall || '#7a6a58', 6, 0.5);
  for (let y = 0; y < 230; y++) for (let x = 0; x < SW; x++) {
    let s = 0.5 + (hash2(x >> 2, y >> 2, 11) - 0.5) * 0.12 - y * 0.0008;
    if (y % 46 === 0) s -= 0.2;
    p.set(x, y, p.pick(wall, clamp(s, 0, 1), x, y), 1);
  }
  p.rect(0, 222, SW, 10, WOOD_D, { grad: 'y' });
  for (let row = 0; row * 12 < SH - 232; row++) for (let x0 = -(row * 29 % 70); x0 < SW; x0 += 70) {
    const m = p.next(), tone = (hash2(x0, row, 5) - 0.5) * 0.2;
    for (let y = 232 + row * 12; y < 244 + row * 12 && y < SH; y++) for (let x = Math.max(0, x0); x < x0 + 70 && x < SW; x++)
      p.set(x, y, p.pick(FLOOR, clamp(y === 232 + row * 12 || x === x0 ? 0.12 : 0.45 + tone, 0, 1), x, y), m);
  }
  // 작은 창
  if (!P) {
  p.rect(268, 40, 104, 84, WOOD_D, { grad: 'xy' });
  p.rect(276, 48, 88, 68, ramp('#2a3260', 4, 0.4), { grad: 'y' });
  for (let i = 0; i < 9; i++) p.set(278 + hash2(i, 7) * 84, 50 + hash2(i, 8) * 40, [220, 220, 250]);
  p.rect(548, 166, 6, 14, ramp('#efe6cf', 4, 0.3), { grad: 'x' }); // 책상 초
  p.rect(318, 48, 4, 68, WOOD_D, { flat: 0.3 });
  // 침대
  p.rect(30, 200, 190, 60, WOOD_D, { grad: 'xy' });
  p.rect(34, 186, 182, 26, ramp('#d9d0bc', 5, 0.4), { grad: 'y' });
  p.rect(110, 184, 106, 40, ramp(theme.blanket || '#6a7a9a', 5, 0.6), { grad: 'xy' });
  p.ellipse(68, 188, 28, 10, ramp('#efe8d8', 5, 0.3), {});
  p.rect(24, 140, 10, 120, WOOD_D, { grad: 'x' });
  // 책상·의자
  p.rect(430, 180, 160, 10, WOOD, { grad: 'y' });
  p.rect(438, 190, 8, 80, WOOD_D, { grad: 'x' }); p.rect(574, 190, 8, 80, WOOD_D, { grad: 'x' });
  p.rect(480, 196, 50, 6, WOOD, { grad: 'y' }); p.rect(484, 150, 6, 50, WOOD_D, { grad: 'x' });
  }
  // 선반
  p.rect(440, 96, 140, 6, WOOD, { grad: 'y' });
  p.outline(0.7, 0.9, [20, 10, 14]);
  const c = p.canvas();
  if (P) {
    const g = c.getContext('2d');
    const bl = rgb(theme.blanket || '#6a7a9a');
    const bed = bl[2] >= bl[0] && bl[2] >= bl[1] ? 'bed_blue' : bl[1] >= bl[0] ? 'bed_green' : 'bed_red';
    prop(g, 'window_arch', 320, 140, 1.05);
    prop(g, 'wardrobe', 250, 246, 1.25);
    prop(g, 'rug', 340, 366, 1.2);
    prop(g, bed, 96, 372, 1.7);
    prop(g, 'table', 510, 304, 1.2);
    prop(g, 'stool', 610, 320, 1);
    prop(g, 'candle', 572, 236, 0.7);
  }
  return c;
}
/* 방 안 흔적이 놓이는 자리 */
const ROOM_SPOTS = [
  { x: 470, y: 226 }, // 책상 위
  { x: 530, y: 226 },
  { x: 96, y: 300 },  // 침대 위
  { x: 506, y: 78 },  // 선반 위
  { x: 400, y: 160 }, // 벽
];
const ROOM_SECRET = { x: 96, y: 228 }; // 베개 밑

/* 마지막 날: 바로 앞에서 본 문 */
function paintDoorClose() {
  const p = new Pix(SW, SH);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const s = 0.35 + (hash2(x >> 3, y >> 2, 12) - 0.5) * 0.12 - Math.abs(x - 320) * 0.0006;
    p.set(x, y, p.pick(WOOD_D, clamp(s, 0, 1), x, y), 1);
  }
  p.rect(150, 0, 340, SH, WOOD_D, { grad: 'x', bias: -0.15 });
  for (let i = 0; i < 6; i++) p.rect(164 + i * 52, 0, 52, SH, ramp('#7a4c2c', 6, 0.6), { grad: 'x', noise: 0.3, bias: (hash2(i, 3) - 0.5) * 0.15 });
  for (const by of [40, 270]) { p.rect(164, by, 312, 14, IRON, { grad: 'y' }); for (let i = 0; i < 6; i++) p.ellipse(186 + i * 52, by + 7, 3, 3, IRON, {}); }
  p.ellipse(410, 186, 22, 22, ramp('#c9a24a', 5, 0.6), { clip: (x, y) => Math.hypot(x - 410, y - 186) > 15 });
  p.rect(398, 160, 24, 14, ramp('#a8833a', 5, 0.6), { grad: 'y' });
  p.outline(0.7, 0.9, [20, 10, 14]);
  const c = p.canvas(), g = c.getContext('2d');
  const gr = g.createRadialGradient(320, 380, 40, 320, 300, 420);
  gr.addColorStop(0, 'rgba(255,170,80,0.18)'); gr.addColorStop(1, 'rgba(10,6,16,0.75)');
  g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
  return c;
}
/* 1인칭: 문으로 뻗는 내 손 */
function paintHand() {
  const W = 220, H = 240, p = new Pix(W, H);
  const sk = toon('#e2a882'), sl = toon('#5a7a5a');
  p.poly([[70, 240], [150, 240], [140, 120], [100, 112]], sl, { dither: 0, flat: 0.5 });
  p.rect(92, 112, 52, 14, toon('#ece2cc'), { dither: 0, flat: 0.5 });
  p.poly([[96, 116], [142, 118], [150, 70], [92, 68]], sk, { dither: 0, flat: 0.5 });
  for (const [fx, fy, l] of [[96, 70, 34], [110, 66, 42], [124, 66, 40], [138, 70, 30]]) {
    p.ellipse(fx + 6, fy - l / 2, 6.5, l / 2 + 4, sk, { dither: 0, flat: 0.5 });
  }
  p.ellipse(86, 96, 8, 16, sk, { dither: 0, flat: 0.5 });
  p.cel(6, 2, 2);
  p.ink(2, 1);
  return p.canvas();
}
