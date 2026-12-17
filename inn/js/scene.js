'use strict';
/* 여관 1층(640×360)과 손님 방을 도트로 그린다. */
const SW = 640, SH = 360;

const WOOD = ramp('#6a4128', 6, 0.7);
const WOOD_D = ramp('#4a2c1c', 6, 0.7);
const FLOOR = ramp('#70482c', 6, 0.65);
const STONE = ramp('#8a8178', 6, 0.7);
const IRON = ramp('#4c4a50', 5, 0.7);

const TABLES = [
  { x: 128, y: 300, w: 136, seats: [0, 1] },
  { x: 330, y: 308, w: 136, seats: [2, 3] },
  { x: 494, y: 268, w: 128, seats: [4, 5] },
];
const SEATS = [
  { x: 96, t: 0 }, { x: 160, t: 0 },
  { x: 298, t: 1 }, { x: 362, t: 1 },
  { x: 464, t: 2 }, { x: 526, t: 2 },
];
const WINDOW = { x: 440, y: 54, w: 104, h: 104 };
const DOOR = { x: 570, y: 82, w: 60, h: 160 };

function paintInn() {
  const p = new Pix(SW, SH);
  // 벽 판자
  for (let i = 0; i * 22 < SW; i++) {
    const tone = (hash2(i, 1) - 0.5) * 0.25;
    const m = p.next();
    for (let y = 22; y < 214; y++) for (let x = i * 22; x < i * 22 + 22 && x < SW; x++) {
      const gx = x - i * 22;
      let s = 0.5 + tone + Math.sin((y + hash2(i, 7) * 50) * 0.21 + Math.sin(y * 0.05 + i) * 2) * 0.06;
      if (gx === 0) s = 0.08; else if (gx === 1) s -= 0.15; else if (gx === 21) s -= 0.2;
      if (hash2(x, y, 9) > 0.985) s -= 0.15;
      p.set(x, y, p.pick(WOOD, clamp(s, 0, 1), x, y), m);
    }
    p.set(i * 22 + 4, 40, IRON[1]); p.set(i * 22 + 4, 190, IRON[1]);
  }
  // 천장 들보
  p.rect(0, 0, SW, 22, WOOD_D, { grad: 'y', noise: 0.2 });
  p.rect(0, 20, SW, 4, WOOD_D, { flat: 0.15 });
  for (const bx of [150, 418]) { p.rect(bx, 0, 14, 214, WOOD_D, { grad: 'x', noise: 0.15 }); }
  // 징두리 판벽
  p.rect(0, 196, SW, 18, WOOD_D, { grad: 'y', noise: 0.15 });
  p.rect(0, 194, SW, 3, WOOD, { flat: 0.9 });
  // 바닥
  for (let row = 0; row * 12 < SH - 214; row++) {
    const y0 = 214 + row * 12, off = (row * 37) % 80;
    for (let x0 = -off; x0 < SW; x0 += 80) {
      const m = p.next(), tone = (hash2(x0, row, 4) - 0.5) * 0.25;
      for (let y = y0; y < y0 + 12 && y < SH; y++) for (let x = Math.max(0, x0); x < x0 + 80 && x < SW; x++) {
        let s = 0.48 + tone - (y - 214) * 0.0012 + Math.sin(x * 0.18 + row) * 0.03;
        if (y === y0) s = 0.12; else if (y === y0 + 1) s += 0.18;
        if (x === x0) s = 0.15;
        p.set(x, y, p.pick(FLOOR, clamp(s, 0, 1), x, y), m);
      }
    }
  }
  // 벽난로
  p.rect(20, 92, 126, 122, STONE, { flat: 0.3 });
  for (let row = 0; row < 8; row++) for (let c = 0; c < 6; c++) {
    const sx = 22 + c * 21 + (row % 2) * 10, sy = 96 + row * 15;
    if (sx > 140) continue;
    p.ellipse(sx + 9, sy + 7, 10.5, 7.5, STONE, { bias: (hash2(row, c) - 0.5) * 0.3 });
  }
  p.rect(42, 150, 82, 64, ramp('#1a1012', 4, 0.5), { flat: 0.2 });
  p.ellipse(83, 152, 41, 18, ramp('#1a1012', 4, 0.5), { flat: 0.2, clip: (x, y) => y < 152 });
  p.rect(12, 138, 142, 10, WOOD, { grad: 'y' });
  p.rect(14, 147, 138, 3, WOOD_D, { flat: 0.1 });
  for (const lx of [52, 70, 88, 104]) p.rect(lx, 204, 14, 6, ramp('#5a3a26'), { grad: 'y' });
  // 진열 선반과 병
  for (const sy of [84, 130]) {
    p.rect(176, sy, 160, 6, WOOD, { grad: 'y' });
    p.rect(180, sy + 6, 4, 6, WOOD_D, { flat: 0.2 }); p.rect(328, sy + 6, 4, 6, WOOD_D, { flat: 0.2 });
    let bx = 184;
    while (bx < 324) {
      const kind = hash2(bx, sy) * 4 | 0, h = 14 + (hash2(bx, sy, 2) * 12 | 0);
      const col = ['#3f7a4a', '#7a3a3a', '#a8833a', '#4a5a8c'][kind];
      if (kind === 2) { p.ellipse(bx + 7, sy - 7, 7, 7, ramp('#b98a52'), {}); bx += 16; continue; }
      p.rect(bx + 2, sy - h + 4, 8, h - 4, ramp(col, 5, 0.7), { grad: 'x' });
      p.rect(bx + 4, sy - h, 4, 5, ramp(col, 5, 0.7), { grad: 'x' });
      p.set(bx + 4, sy - h + 7, [240, 240, 230]);
      bx += 13;
    }
  }
  // 게시판
  p.rect(352, 74, 60, 56, WOOD_D, { grad: 'xy', noise: 0.2 });
  p.rect(355, 77, 54, 50, ramp('#a6845a'), { noise: 0.3, flat: 0.5 });
  for (const [qx, qy, c] of [[358, 80, '#efe6cf'], [382, 84, '#e9dcb4'], [366, 100, '#f2ecd8'], [390, 104, '#e3d6b0']]) {
    p.rect(qx, qy, 16, 18, ramp(c, 5, 0.35), { grad: 'y' });
    p.set(qx + 7, qy + 1, [170, 40, 40]);
    for (let l = 0; l < 3; l++) p.line(qx + 3, qy + 6 + l * 4, qx + 12, qy + 6 + l * 4, [110, 96, 80]);
  }
  // 창문(유리 칸은 비워 둔다 → 하늘이 비친다)
  const { x: wx, y: wy, w: ww, h: wh } = WINDOW;
  p.rect(wx - 8, wy - 8, ww + 16, wh + 16, WOOD_D, { grad: 'xy' });
  for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) { const i = y * SW + x; p.d[i * 4 + 3] = 0; p.m[i] = 0; }
  p.rect(wx + ww / 2 - 3, wy, 6, wh, WOOD_D, { grad: 'x' });
  p.rect(wx, wy + wh / 2 - 3, ww, 6, WOOD_D, { grad: 'y' });
  p.rect(wx - 12, wy + wh + 6, ww + 24, 7, WOOD, { grad: 'y' });
  // 문
  const { x: dx, y: dy, w: dw, h: dh } = DOOR;
  p.rect(dx - 6, dy - 6, dw + 12, dh + 6, WOOD_D, { grad: 'xy' });
  for (let i = 0; i < 4; i++) p.rect(dx + i * 15, dy, 15, dh, ramp('#7a4c2c', 6, 0.6), { grad: 'x', noise: 0.25 });
  for (const by of [dy + 24, dy + dh - 34]) p.rect(dx, by, dw, 6, IRON, { grad: 'y' });
  p.ellipse(dx + 10, dy + 86, 4, 4, ramp('#c9a24a'), {});
  p.outline(0.7, 0.9, [20, 10, 14]);
  return p.canvas();
}
/* 계산대(여관 주인 앞) */
function paintCounter() {
  const p = new Pix(SW, SH);
  p.rect(160, 198, 184, 10, WOOD, { grad: 'y' });
  p.rect(166, 208, 172, 50, WOOD_D, { grad: 'xy', noise: 0.2 });
  for (let i = 0; i < 4; i++) p.rect(174 + i * 42, 214, 34, 38, WOOD, { grad: 'xy', noise: 0.15, bias: -0.15 });
  p.rect(186, 190, 14, 9, ramp('#c8b89a', 5, 0.4), { grad: 'x' }); // 장부
  p.ellipse(298, 194, 9, 5, ramp('#9a7a5a'), {});                     // 빵 바구니
  p.outline(0.6, 0.9, [20, 10, 14]);
  return p.canvas();
}

/* 의자 등받이(인물 뒤) */
function paintChairs() {
  const p = new Pix(SW, SH);
  for (const s of SEATS) {
    const t = TABLES[s.t];
    const top = t.y - 46;
    p.rect(s.x - 24, top, 5, 44, WOOD_D, { grad: 'x' });
    p.rect(s.x + 19, top, 5, 44, WOOD_D, { grad: 'x' });
    p.rect(s.x - 25, top - 2, 50, 6, WOOD, { grad: 'y' });
    p.rect(s.x - 20, top + 16, 40, 4, WOOD, { grad: 'y', bias: -0.1 });
  }
  p.outline(0.6, 0.9);
  return p.canvas();
}

/* 식탁(인물 앞) */
function paintTables() {
  const p = new Pix(SW, SH);
  for (const t of TABLES) {
    const x0 = t.x - t.w / 2;
    p.rect(x0 + 8, t.y + 12, 6, SH - t.y, WOOD_D, { grad: 'x' });
    p.rect(x0 + t.w - 14, t.y + 12, 6, SH - t.y, WOOD_D, { grad: 'x' });
    p.rect(x0, t.y + 8, t.w, 8, WOOD_D, { grad: 'y' });
    p.ellipse(t.x, t.y + 2, t.w / 2 + 2, 10, ramp('#7d5232', 6, 0.6), { contrast: 0.6, bias: 0.2 });
    p.rect(x0 + 2, t.y + 2, t.w - 4, 8, ramp('#7d5232', 6, 0.6), { grad: 'y', bias: -0.15 });
  }
  p.outline(0.6, 0.9);
  return p.canvas();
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
  const p = new Pix(SW, SH);
  if (warmth >= 3) { // 깔개
    for (let y = 318; y < 352; y++) for (let x = 200; x < 450; x++) {
      const e = (x - 325) * (x - 325) / (125 * 125) + (y - 335) * (y - 335) / (17 * 17);
      if (e > 1) continue;
      const band = e > 0.75 ? 0 : e > 0.45 ? 1 : 2;
      p.set(x, y, p.pick(ramp(['#7a2a2a', '#a8763a', '#8a3a3a'][band], 4, 0.4), 0.5 + ((x + y) % 6 < 3 ? 0.15 : -0.1), x, y));
    }
  }
  if (deco.ethan) { // 벽난로 위 낡은 가문 방패
    p.poly([[70, 104], [96, 104], [96, 122], [83, 134], [70, 122]], ramp('#3a5a8a', 5, 0.6), {});
    p.rect(82, 106, 3, 24, ramp('#dfe6ee'), { flat: 0.8 });
  }
  if (deco.lira) { // 게시판 옆 목표 쪽지
    p.rect(418, 92, 18, 22, ramp('#efe6cf', 5, 0.3), { grad: 'y' });
    for (let i = 0; i < 4; i++) p.line(421, 97 + i * 4, 432, 97 + i * 4, i < 3 ? [176, 58, 50] : [43, 43, 68]);
  }
  if (deco.toby) { // 기둥에 붙은 양 그림
    p.rect(126, 52, 22, 20, ramp('#f3ecd8', 5, 0.3), { grad: 'y' });
    p.ellipse(137, 63, 6, 4, ramp('#f8f6ee', 4, 0.2), { flat: 0.9 });
    p.ellipse(132, 62, 2, 2, ramp('#3a3030'), { flat: 0.3 });
  }
  if (deco.marta) { // 계산대 위 잔
    p.rect(320, 186, 8, 12, ramp('#9a8a6a', 5, 0.6), { grad: 'x' });
  }
  if (deco.noah) { // 창턱 화분
    p.rect(450, 154, 14, 10, ramp('#a8583a'), { grad: 'x' });
    for (const [lx, ly] of [[453, 146], [458, 142], [462, 147]]) p.ellipse(lx, ly, 3, 4, ramp('#5d8c3a'), {});
  }
  p.outline(0.6, 0.9);
  // 꽃병·초(식탁 위) — 식탁 앞에 그려야 해서 따로 돌려준다
  const q = new Pix(SW, SH);
  for (const t of TABLES) {
    if (warmth >= 1) {
      q.rect(t.x - 4, t.y - 12, 8, 12, ramp('#4a6a8a', 5, 0.6), { grad: 'x' });
      for (const [fx, fy, c] of [[-3, -16, '#e86a6a'], [2, -18, '#f2d06a'], [4, -14, '#e8e0f0']]) q.ellipse(t.x + fx, t.y + fy, 2.5, 2.5, ramp(c), {});
    }
    if (warmth >= 2) {
      q.rect(t.x + 18, t.y - 9, 4, 9, ramp('#efe6cf', 4, 0.3), { grad: 'x' });
    }
  }
  q.outline(0.6, 0.9);
  return { back: p.canvas(), front: q.canvas() };
}

/* 빛과 어둠: 반 해상도에서 디더링한 어둠층 */
const LIGHTS_BASE = [
  { x: 83, y: 196, r: 170, w: 1, fire: true },
  { x: 300, y: 36, r: 120, w: 0.8 },
  { x: 392, y: 36, r: 100, w: 0.7 },
];
function paintLight(phase, warmth, flick, extra = []) {
  const w = SW, h = SH;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h), d = img.data;
  const dark = { morning: 0.18, day: 0.05, afternoon: 0.3, night: 0.72, dawn: 0.25, room: 0.35 }[phase] ?? 0.3;
  const tint = phase === 'night' ? [12, 10, 34] : phase === 'afternoon' ? [60, 24, 30] : [20, 16, 30];
  const lights = phase === 'room' ? [] : LIGHTS_BASE.slice();
  if (phase !== 'night' && phase !== 'room') lights.push({ x: 492, y: 140, r: 200, w: phase === 'afternoon' ? 0.7 : 1 });
  if (warmth >= 2 && phase !== 'room') for (const t of TABLES) lights.push({ x: t.x + 20, y: t.y - 12, r: 46, w: 0.6, fire: true });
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
  // 선반
  p.rect(440, 96, 140, 6, WOOD, { grad: 'y' });
  p.outline(0.7, 0.9, [20, 10, 14]);
  return p.canvas();
}
/* 방 안 흔적이 놓이는 자리 */
const ROOM_SPOTS = [
  { x: 470, y: 162 }, // 책상 위
  { x: 540, y: 162 },
  { x: 176, y: 168 }, // 침대 위
  { x: 506, y: 78 },  // 선반 위
  { x: 96, y: 92 },   // 벽
];
const ROOM_SECRET = { x: 66, y: 170 }; // 베개 밑
