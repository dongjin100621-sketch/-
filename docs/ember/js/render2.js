/* 변경의 불씨 — 화면 확장(3판): 오물·불길·지붕/집 구역/아름다움/빛/온도 겹쳐 보기.
   render.js 의 R.UNDER / R.MID / R.OVER 층에 그리기 함수를 붙인다. 새 체계의 그림은 이 파일에 모은다. */
(function () {
'use strict';
const G = globalThis.G, R = G.R;
const hash = (i, s) => { let h = (i * 374761393 + s * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* ───────────── 새 물건 그림 ───────────── */
const A = R.ITEM_ART, { circ, ell, rr } = R;
function rune(x, X, Y, s, col) { x.strokeStyle = col || '#8fe3ff'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(X, Y - s); x.lineTo(X - s * 0.6, Y); x.lineTo(X + s * 0.6, Y + s * 0.3); x.lineTo(X, Y + s); x.stroke(); }
A.pegleg = x => { x.fillStyle = '#8a6238'; x.beginPath(); x.moveTo(22, 14); x.lineTo(42, 14); x.lineTo(36, 30); x.lineTo(28, 30); x.fill(); x.fillStyle = '#7a5430'; x.fillRect(29, 30, 6, 20); x.fillStyle = '#4a3a2a'; x.fillRect(27, 48, 10, 4); x.fillStyle = '#5a3d22'; x.fillRect(22, 18, 20, 3); };
A.hookhand = x => { x.fillStyle = '#7a5030'; rr(x, 18, 34, 22, 14, 4); x.fill(); x.strokeStyle = '#b8bcc4'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(40, 40); x.lineTo(46, 30); x.arc(40, 24, 7, 0.2, -2.6, true); x.stroke(); };
A.silverleg = x => { x.fillStyle = '#d4d8e0'; x.beginPath(); x.moveTo(22, 12); x.lineTo(42, 12); x.lineTo(38, 30); x.lineTo(26, 30); x.fill(); x.fillStyle = '#c4c8d2'; x.fillRect(27, 30, 10, 18); x.fillStyle = '#a8acb6'; x.beginPath(); x.moveTo(24, 48); x.lineTo(44, 48); x.lineTo(44, 53); x.lineTo(24, 53); x.fill(); rune(x, 32, 22, 5); rune(x, 32, 39, 4); };
A.silverarm = x => { x.save(); x.translate(32, 32); x.rotate(-0.6); x.fillStyle = '#d4d8e0'; rr(x, -6, -24, 12, 30, 5); x.fill(); x.fillStyle = '#c4c8d2'; rr(x, -7, 4, 14, 12, 4); x.fill(); for (let a = 0; a < 4; a++) { x.fillRect(-7 + a * 3.8, 15, 2.6, 8); } rune(x, 0, -10, 6); x.restore(); };
A.runeeye = x => { circ(x, 32, 34, 13, '#f2f0ea'); circ(x, 32, 34, 7, '#3a7ad8'); circ(x, 32, 34, 3, '#0a1020'); x.strokeStyle = 'rgba(140,220,255,0.8)'; x.lineWidth = 1.5; x.beginPath(); x.arc(32, 34, 16, 0, 7); x.stroke(); circ(x, 29, 31, 2, 'rgba(255,255,255,0.8)'); };

/* 생산: 벽돌·돌덩이·발효 재료·만찬 */
function blocks(x, col) { const hi = col, lo = shade(col, -0.18), top = shade(col, 0.2); for (const [bx, by] of [[14, 34], [32, 34], [22, 22]]) { x.fillStyle = lo; x.fillRect(bx, by, 18, 12); x.fillStyle = hi; x.fillRect(bx, by, 18, 9); x.fillStyle = top; x.fillRect(bx, by, 18, 3); } }
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const t = f < 0 ? 0 : 255, a = Math.abs(f); r = Math.round(r + (t - r) * a); g = Math.round(g + (t - g) * a); b = Math.round(b + (t - b) * a); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); }
R.shade = shade;
function chunk(x, col) { x.fillStyle = shade(col, -0.25); x.beginPath(); x.moveTo(14, 46); x.lineTo(18, 26); x.lineTo(30, 16); x.lineTo(46, 20); x.lineTo(52, 38); x.lineTo(44, 50); x.lineTo(22, 52); x.fill(); x.fillStyle = col; x.beginPath(); x.moveTo(18, 40); x.lineTo(21, 27); x.lineTo(31, 19); x.lineTo(44, 23); x.lineTo(47, 36); x.lineTo(32, 38); x.fill(); x.fillStyle = shade(col, 0.25); x.beginPath(); x.moveTo(22, 28); x.lineTo(31, 21); x.lineTo(40, 24); x.lineTo(30, 30); x.fill(); }
for (const k in G.STONE || {}) { const st = G.STONE[k]; if (k !== 'granite') A[st.item] = x => blocks(x, st.col); A[st.chunk] = x => chunk(x, st.col); }
const keg = (x, top) => { rr(x, 18, 18, 28, 32, 8); x.fillStyle = '#8a5a30'; x.fill(); x.fillStyle = '#4a4a4a'; x.fillRect(18, 24, 28, 3); x.fillRect(18, 41, 28, 3); circ(x, 32, 18, 9, top); };
A.wort = x => keg(x, '#c89040'); A.must = x => keg(x, '#8a2a4a');
A.wine = x => { x.fillStyle = '#3a1a2a'; rr(x, 25, 22, 14, 28, 4); x.fill(); x.fillRect(29, 12, 6, 12); x.fillStyle = '#7a1a3a'; x.fillRect(26, 32, 12, 14); x.fillStyle = '#d8c890'; x.fillRect(27, 34, 10, 6); };
A.lavish = x => { ell(x, 32, 42, 22, 9, '#e8d8b0'); ell(x, 32, 40, 19, 7, '#f4ecd4'); circ(x, 25, 36, 6, '#a0502a'); circ(x, 34, 34, 5, '#c8a040'); circ(x, 40, 38, 4, '#5a9a3a'); circ(x, 30, 32, 3, '#d83a3a'); x.fillStyle = '#e8c050'; x.fillRect(22, 30, 3, 6); };

/* 새 건물 그림 */
const BA = R.BLD_ART, dk = '#5a3d22';
BA.stonecutter = x => { rr(x, 6, 16, 52, 30, 3); x.fillStyle = '#8a7a64'; x.fill(); x.fillStyle = '#a8a49c'; x.fillRect(12, 20, 16, 12); x.fillStyle = '#c8c4bc'; x.fillRect(12, 20, 16, 3); x.fillStyle = '#5a5a62'; x.fillRect(36, 18, 4, 16); x.fillStyle = '#8a6238'; x.fillRect(40, 20, 12, 5); x.fillStyle = dk; x.fillRect(8, 44, 6, 14); x.fillRect(50, 44, 6, 14); };
BA.smelter = x => { x.fillStyle = '#6a6660'; x.beginPath(); x.moveTo(10, 58); x.lineTo(14, 14); x.lineTo(50, 14); x.lineTo(54, 58); x.fill(); x.fillStyle = '#7a766e'; for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) x.fillRect(15 + b * 12 + (a % 2) * 5, 18 + a * 9, 10, 7); x.fillStyle = '#ff7a2a'; rr(x, 24, 40, 16, 12, 5); x.fill(); x.fillStyle = '#4a4a4a'; x.fillRect(22, 6, 20, 10); };
BA.barrel = x => { ell(x, 32, 56, 18, 5, 'rgba(0,0,0,0.3)'); rr(x, 14, 12, 36, 44, 12); x.fillStyle = '#8a5a30'; x.fill(); x.fillStyle = '#a06a3a'; x.fillRect(20, 12, 4, 44); x.fillRect(32, 12, 4, 44); x.fillStyle = '#4a4a4a'; x.fillRect(14, 20, 36, 3); x.fillRect(14, 46, 36, 3); circ(x, 32, 34, 3, '#3a2a1a'); };
BA.stool = x => { ell(x, 32, 54, 14, 4, 'rgba(0,0,0,0.3)'); x.fillStyle = dk; x.fillRect(20, 34, 4, 20); x.fillRect(40, 34, 4, 20); ell(x, 32, 32, 16, 8, '#9a6e44'); ell(x, 32, 30, 14, 6, '#b08050'); };
BA.armchair = x => { ell(x, 32, 56, 22, 5, 'rgba(0,0,0,0.3)'); rr(x, 12, 10, 40, 22, 8); x.fillStyle = '#7a3a2a'; x.fill(); rr(x, 8, 24, 12, 26, 5); x.fill(); rr(x, 44, 24, 12, 26, 5); x.fill(); rr(x, 18, 28, 28, 20, 5); x.fillStyle = '#9a4a34'; x.fill(); x.fillStyle = '#c8a060'; x.fillRect(18, 28, 28, 2); };
BA.frostrune = x => { ell(x, 32, 56, 18, 6, 'rgba(0,0,0,0.35)'); x.fillStyle = '#8a96a8'; x.beginPath(); x.moveTo(18, 56); x.lineTo(22, 16); x.lineTo(32, 6); x.lineTo(42, 16); x.lineTo(46, 56); x.fill(); x.fillStyle = '#a8b8cc'; x.beginPath(); x.moveTo(18, 56); x.lineTo(22, 16); x.lineTo(32, 6); x.lineTo(30, 56); x.fill(); x.strokeStyle = '#d8f4ff'; x.lineWidth = 2.5; x.beginPath(); for (let a = 0; a < 3; a++) { const an = a * Math.PI / 3; x.moveTo(32 - Math.cos(an) * 9, 30 - Math.sin(an) * 9); x.lineTo(32 + Math.cos(an) * 9, 30 + Math.sin(an) * 9); } x.stroke(); };
BA.statue_l = x => { ell(x, 32, 58, 26, 6, 'rgba(0,0,0,0.35)'); x.fillStyle = '#8a8680'; x.fillRect(10, 46, 44, 12); x.fillStyle = '#a8a49c'; x.fillRect(10, 46, 44, 3); circ(x, 32, 8, 6, '#d0ccc4'); rr(x, 24, 13, 16, 26, 5); x.fillStyle = '#c8c4bc'; x.fill(); x.strokeStyle = '#c0bcb4'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(25, 18); x.lineTo(14, 8); x.moveTo(39, 18); x.lineTo(50, 24); x.moveTo(28, 38); x.lineTo(26, 46); x.moveTo(36, 38); x.lineTo(38, 46); x.stroke(); x.fillStyle = '#dcd8d0'; x.beginPath(); x.moveTo(50, 24); x.lineTo(54, 2); x.lineTo(52, 24); x.fill(); };

/* 재료별로 물들인 벽·돌 건물 그림 */
const _bs = R.buildSprites;
R.buildSprites = function () {
  _bs();
  const s = R.spr, tint = (src, col, a) => R.mk(src.width, src.height, x => { x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, src.width, src.height); });
  for (const k in G.BLD) {
    const d = G.BLD[k]; if (!d.cost || !d.cost.stone) continue;
    for (const m in G.STONE) {
      if (m === 'granite') continue; const col = G.STONE[m].col, a = m === 'marble' ? 0.5 : 0.42;
      for (const pre of d.wall ? ['w_', 'wt_', 'wf_'] : d.door ? ['d_', 'do_'] : ['b_']) if (s[pre + k]) s[pre + k + '@' + m] = tint(s[pre + k], col, pre === 'wf_' ? a * 0.7 : a);
    }
  }
};

/* 심리·사회: 여가 시설·약물 그림 */
BA.dice = x => { ell(x, 32, 56, 22, 6, 'rgba(0,0,0,0.3)'); x.fillStyle = dk; x.fillRect(14, 36, 5, 18); x.fillRect(45, 36, 5, 18); rr(x, 8, 22, 48, 18, 6); x.fillStyle = '#6a8a4a'; x.fill(); x.strokeStyle = '#8a6238'; x.lineWidth = 3; x.stroke(); for (const [dx, dy] of [[24, 30], [36, 28]]) { rr(x, dx - 4, dy - 4, 8, 8, 2); x.fillStyle = '#f2ecd8'; x.fill(); circ(x, dx, dy, 1.2, '#2a2a2a'); } };
BA.harp = x => { ell(x, 32, 58, 16, 5, 'rgba(0,0,0,0.3)'); x.strokeStyle = '#a0703a'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(20, 56); x.lineTo(20, 10); x.quadraticCurveTo(36, 6, 46, 22); x.lineTo(40, 56); x.closePath(); x.stroke(); x.strokeStyle = '#e8e4d8'; x.lineWidth = 1; for (let k = 0; k < 6; k++) { const xx = 23 + k * 3; x.beginPath(); x.moveTo(xx, 12 + k * 1.5); x.lineTo(xx, 54); x.stroke(); } x.fillStyle = '#d8b050'; x.fillRect(17, 6, 6, 6); };
BA.bookshelf = x => { x.fillStyle = '#5a3d22'; x.fillRect(8, 8, 48, 50); x.fillStyle = '#3a2814'; x.fillRect(12, 12, 40, 42); const cols = ['#8a2a2a', '#2a4a8a', '#3a6a3a', '#a08030', '#6a3a6a', '#7a4a2a']; for (let row = 0; row < 3; row++) { let bx = 13; while (bx < 50) { const w = 3 + ((bx * 7 + row * 5) % 3); x.fillStyle = cols[(bx + row * 3) % cols.length]; x.fillRect(bx, 14 + row * 14, w, 11); bx += w + 1; } x.fillStyle = '#5a3d22'; x.fillRect(12, 25 + row * 14, 40, 3); } };
BA.starglass = x => { ell(x, 32, 58, 18, 5, 'rgba(0,0,0,0.3)'); x.strokeStyle = '#5a3d22'; x.lineWidth = 3; x.beginPath(); x.moveTo(32, 36); x.lineTo(20, 58); x.moveTo(32, 36); x.lineTo(44, 58); x.moveTo(32, 36); x.lineTo(32, 58); x.stroke(); x.save(); x.translate(32, 32); x.rotate(-0.7); rr(x, -6, -22, 12, 34, 4); x.fillStyle = '#c89a40'; x.fill(); x.fillStyle = '#e8c060'; x.fillRect(-6, -22, 12, 4); x.fillStyle = '#8fd0ff'; x.fillRect(-4, -24, 8, 3); x.restore(); };
A.pipeleaf = x => { for (const [dx, r] of [[24, -0.4], [34, 0.1], [40, 0.6]]) { x.save(); x.translate(dx, 38); x.rotate(r); ell(x, 0, -10, 6, 14, '#7a8a3a'); x.strokeStyle = '#5a6a2a'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, 2); x.lineTo(0, -22); x.stroke(); x.restore(); } };
A.pipeweed = x => { x.strokeStyle = '#6a4a2a'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(14, 26); x.quadraticCurveTo(30, 40, 40, 34); x.stroke(); rr(x, 38, 24, 12, 16, 3); x.fillStyle = '#7a5430'; x.fill(); ell(x, 44, 24, 6, 3, '#4a6a2a'); x.fillStyle = 'rgba(220,220,220,0.5)'; circ(x, 46, 16, 3, 'rgba(220,220,220,0.5)'); circ(x, 49, 10, 4, 'rgba(220,220,220,0.35)'); };
A.ragedraught = x => { rr(x, 22, 24, 20, 26, 8); x.fillStyle = '#5a1a1a'; x.fill(); rr(x, 24, 32, 16, 16, 6); x.fillStyle = '#c82a2a'; x.fill(); x.fillStyle = '#8a6238'; x.fillRect(28, 14, 8, 11); x.fillStyle = '#ffb0a0'; x.fillRect(27, 34, 3, 6); };

/* 대화 말풍선 */
R.OVER.push(function bubbles(x, S, scr, ts) {
  const C = G.C; if (!C.bubbles || !C.bubbles.length) return;
  C.bubbles = C.bubbles.filter(b => S.tick - b.t < 70 && G.pawn(b.pid));
  if (ts < 14) return;
  x.textAlign = 'center'; x.font = `${Math.round(ts * 0.34)}px EmberGlyph, sans-serif`;
  for (const b of C.bubbles) {
    const p = G.pawn(b.pid); const [sx, sy] = scr(p.x + 0.5, p.y + 0.5);
    const bx = sx + ts * 0.35, by = sy - ts * 1.05, w = ts * 0.55, h = ts * 0.45;
    x.fillStyle = 'rgba(250,246,232,0.92)'; rr(x, bx - w / 2, by - h / 2, w, h, h * 0.4); x.fill();
    x.beginPath(); x.moveTo(bx - w * 0.2, by + h / 2 - 1); x.lineTo(bx - w * 0.4, by + h * 0.85); x.lineTo(bx, by + h / 2 - 1); x.fill();
    x.fillStyle = '#16120c'; x.fillText(b.icon, bx, by + ts * 0.12);
  }
});

/* 오물: 칸마다 정해진 무늬로 얼룩 몇 개 */
R.UNDER.push(function filth(x, S, scr, ts, x0, y0, x1, y1) {
  const C = G.C; if (!S.filth || !C.filthSet || !C.filthSet.size) return;
  const W = S.W;
  for (const i of C.filthSet) {
    const tx = i % W, ty = (i / W) | 0; if (tx < x0 || tx > x1 || ty < y0 || ty > y1) continue;
    const n = S.filth[i]; if (!n) continue;
    const f = G.FILTH[S.filthT[i]] || G.FILTH[0];
    const [sx, sy] = scr(tx, ty);
    x.fillStyle = f.col;
    const k = Math.min(6, n + 1);
    for (let a = 0; a < k; a++) {
      const px = sx + ts * (0.15 + hash(i, a) * 0.7), py = sy + ts * (0.15 + hash(i, a + 9) * 0.7), r = ts * (0.06 + hash(i, a + 20) * 0.09);
      x.globalAlpha = f.k === 'blood' ? 0.75 : 0.55;
      x.beginPath(); x.ellipse(px, py, r * 1.4, r, hash(i, a + 40) * 3, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
  }
});

/* 불길: 화염 혀 몇 갈래 + 불빛 */
function flame(x, sx, sy, ts, sz, seed) {
  const t = R.t * 0.18 + seed * 7;
  const h = ts * (0.45 + Math.min(1.5, sz) * 0.45);
  for (let k = 0; k < 3; k++) {
    const ox = (k - 1) * ts * 0.22 + Math.sin(t + k * 2) * ts * 0.04;
    const hh = h * (k === 1 ? 1 : 0.7) * (0.85 + Math.sin(t * 1.7 + k) * 0.15);
    const bx = sx + ts / 2 + ox, by = sy + ts * 0.85;
    const g = x.createLinearGradient(bx, by, bx, by - hh);
    g.addColorStop(0, 'rgba(255,90,20,0.95)'); g.addColorStop(0.5, 'rgba(255,170,40,0.85)'); g.addColorStop(1, 'rgba(255,240,160,0)');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(bx - ts * 0.16, by);
    x.quadraticCurveTo(bx - ts * 0.2, by - hh * 0.5, bx + Math.sin(t + k) * ts * 0.06, by - hh);
    x.quadraticCurveTo(bx + ts * 0.2, by - hh * 0.5, bx + ts * 0.16, by); x.fill();
  }
}
R.OVER.push(function fires(x, S, scr, ts, x0, y0, x1, y1, lights) {
  if (!S.fires || !S.fires.size) return;
  const W = S.W;
  for (const [i, sz] of S.fires) {
    const tx = i % W, ty = (i / W) | 0;
    lights.push([tx + 0.5, ty + 0.5, 2 + Math.min(1.5, sz) * 2]);
    if (tx < x0 - 1 || tx > x1 + 1 || ty < y0 - 1 || ty > y1 + 1) continue;
    const [sx, sy] = scr(tx, ty);
    x.fillStyle = 'rgba(255,120,30,0.18)'; x.beginPath(); x.arc(sx + ts / 2, sy + ts / 2, ts * 0.7, 0, 7); x.fill();
    flame(x, sx, sy, ts, sz, i % 17);
    // 연기
    const t = (R.t + i * 13) % 90 / 90;
    x.fillStyle = `rgba(60,60,60,${0.35 * (1 - t)})`;
    x.beginPath(); x.arc(sx + ts / 2 + Math.sin(t * 6 + i) * ts * 0.2, sy - t * ts * 1.4, ts * (0.15 + t * 0.3), 0, 7); x.fill();
  }
});

/* 겹쳐 보기: UI.overlay 또는 도구가 정한 종류 */
const OVL = R.OVL = {
  roof: (S, i) => {
    const r = S.roof && S.roof[i], d = S.rdes && S.rdes[i];
    if (d === 1) return 'rgba(90,200,255,0.35)';
    if (d === 2) return 'rgba(255,120,80,0.35)';
    return r === 1 ? 'rgba(120,150,255,0.28)' : r === 2 ? 'rgba(160,160,160,0.3)' : r === 3 ? 'rgba(40,40,50,0.45)' : null;
  },
  home: (S, i) => S.home && S.home[i] ? 'rgba(80,160,255,0.22)' : null,
  beauty: (S, i) => {
    const b = G.tileBeauty(i); if (!b) return null;
    const a = Math.min(0.55, Math.abs(b) * 0.08 + 0.08);
    return b > 0 ? `rgba(110,220,120,${a})` : `rgba(230,80,70,${a})`;
  },
  light: (S, i) => { const v = G.lightAt(i); return `rgba(${v > 0.3 ? '255,230,120' : '20,20,60'},${v > 0.3 ? Math.min(0.4, v * 0.35) : 0.45 - v})`; },
  temp: (S, i) => {
    const t = G.tileTemp(i);
    if (t < 10) return `rgba(80,150,255,${Math.min(0.55, (10 - t) * 0.025 + 0.08)})`;
    if (t > 26) return `rgba(255,90,40,${Math.min(0.55, (t - 26) * 0.025 + 0.08)})`;
    return 'rgba(120,220,120,0.12)';
  },
};
R.OVER.push(function overlays(x, S, scr, ts, x0, y0, x1, y1, lights, ui) {
  const T = ui.tool && ui.TOOLS && ui.TOOLS[ui.tool.k];
  const kind = (T && T.overlay) || ui.overlay;
  const f = kind && OVL[kind]; if (!f) return;
  const W = S.W;
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const i = tx + ty * W, c = f(S, i); if (!c) continue;
    const [sx, sy] = scr(tx, ty); x.fillStyle = c; x.fillRect(sx, sy, ts + 0.5, ts + 0.5);
  }
  if (kind === 'roof' && ts >= 14) {
    x.font = `${Math.round(ts * 0.34)}px EmberGlyph, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const i = tx + ty * W, d = S.rdes && S.rdes[i]; if (!d) continue;
      const [sx, sy] = scr(tx, ty); x.fillStyle = '#fff'; x.fillText(d === 1 ? '⌂' : '✕', sx + ts / 2, sy + ts / 2);
    }
    x.textBaseline = 'alphabetic';
  }
});
})();

/* ───────────── 새 짐승·환수 그림, 새끼는 작게 ───────────── */
(function () {
const A = G.R.ITEM_ART, ell = G.R.ell;
const OL = '#1b130d';
const shade = (c, a) => { const n = parseInt(c.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = v => Math.max(0, Math.min(255, Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a))); return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1); };
function E(x, cx, cy, rx, ry, col, lw, rot) { x.beginPath(); x.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2); x.fillStyle = col; x.fill(); x.lineWidth = lw || 2.4; x.strokeStyle = OL; x.stroke(); }
function P(x, fn, col, lw) { x.beginPath(); fn(); x.fillStyle = col; x.fill(); x.lineWidth = lw || 2.2; x.strokeStyle = OL; x.stroke(); }
function L(x, pts, col, w) { x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = w + 2.4; x.strokeStyle = OL; x.beginPath(); pts.forEach((q, n) => n ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); x.lineWidth = w; x.strokeStyle = col; x.beginPath(); pts.forEach((q, n) => n ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); }
function legs(x, xs, top, len, col, leg, w) { xs.forEach((lx, n) => { const o = (n % 2 ? leg : -leg) * 0.5; L(x, [[lx, top], [lx + o, top + len]], col, w || 4.4); }); }
function eye(x, ex, ey, c) { x.fillStyle = c || OL; x.beginPath(); x.arc(ex, ey, 1.6, 0, 7); x.fill(); }
const BEAST = {
  hound(x, p, leg, bob) {
    const c = G.KINDS.hound.col, d = shade(c, -0.3);
    legs(x, [-10, -5, 7, 12], 2, 13, d, leg);
    L(x, [[-15, -4 + bob], [-22, -14 + bob], [-20, -18 + bob]], c, 3.4);
    E(x, 0, -2 + bob, 16, 8.5, c); x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(-12, -9 + bob, 24, 3);
    E(x, 16, -10 + bob, 7.5, 6.5, c); E(x, 22, -8 + bob, 4.5, 3.2, shade(c, -0.12), 2);
    E(x, 13, -6 + bob, 3, 6.5, d, 2, 0.25); eye(x, 18, -12 + bob); eye(x, 26, -8 + bob, '#2a1a10');
    if (p.fac === 'pet') { x.strokeStyle = '#d83a3a'; x.lineWidth = 2.4; x.beginPath(); x.arc(13, -7 + bob, 6.5, 1.0, 2.6); x.stroke(); }
  },
  direwolf(x, p, leg, bob) {
    const c = G.KINDS.direwolf.col, d = shade(c, -0.3);
    legs(x, [-12, -6, 8, 14], 2, 15, d, leg, 5);
    P(x, () => { x.moveTo(-17, -6 + bob); x.quadraticCurveTo(-32, -6, -30, 8); x.lineTo(-16, 0 + bob); x.closePath(); }, d);
    E(x, 0, -3 + bob, 19, 11, c, 2.8); P(x, () => { x.moveTo(-6, -13 + bob); x.lineTo(0, -18 + bob); x.lineTo(6, -13 + bob); x.lineTo(12, -17 + bob); x.lineTo(16, -10 + bob); x.closePath(); }, shade(c, -0.15), 2);
    E(x, 19, -12 + bob, 8.5, 7.5, c); P(x, () => { x.moveTo(22, -13 + bob); x.lineTo(32, -10 + bob); x.lineTo(22, -6 + bob); x.closePath(); }, shade(c, -0.1), 2);
    P(x, () => { x.moveTo(14, -18 + bob); x.lineTo(15, -27 + bob); x.lineTo(20, -19 + bob); x.closePath(); }, d, 2);
    eye(x, 22, -14 + bob, '#ffb030');
    if (p.fac === 'pet') { x.strokeStyle = '#d83a3a'; x.lineWidth = 2.4; x.beginPath(); x.arc(17, -9 + bob, 7.5, 1.0, 2.6); x.stroke(); }
  },
  horse(x, p, leg, bob, k) {
    const uni = k === 'unicorn', c = G.KINDS[k].col, d = shade(c, -0.28), mane = uni ? '#c8b8f0' : shade(c, -0.55);
    legs(x, [-13, -7, 9, 15], 0, 20, uni ? '#e0dcd4' : d, leg, 4.6);
    L(x, [[-19, -6 + bob], [-25, 4 + bob], [-23, 12 + bob]], mane, 4.5);
    E(x, 0, -6 + bob, 20, 10, c, 2.8); x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(-15, -14 + bob, 30, 3);
    P(x, () => { x.moveTo(11, -12 + bob); x.lineTo(18, -30 + bob); x.lineTo(25, -27 + bob); x.lineTo(20, -6 + bob); x.closePath(); }, c);
    E(x, 25, -30 + bob, 8, 5.5, c, 2.4, 0.5); E(x, 30, -26 + bob, 4, 3.4, shade(c, -0.12), 2);
    L(x, [[13, -12 + bob], [17, -27 + bob], [20, -32 + bob]], mane, 3.6);
    P(x, () => { x.moveTo(20, -34 + bob); x.lineTo(21, -40 + bob); x.lineTo(24, -34 + bob); x.closePath(); }, d, 1.8);
    eye(x, 26, -32 + bob);
    if (uni) {
      L(x, [[28, -35 + bob], [36, -47 + bob]], '#f0d070', 2.6);
      x.strokeStyle = 'rgba(160,110,20,0.8)'; x.lineWidth = 1; for (let k2 = 1; k2 < 4; k2++) { const t = k2 / 4; x.beginPath(); x.moveTo(28 + 8 * t - 2, -35 - 12 * t + bob); x.lineTo(28 + 8 * t + 2, -35 - 12 * t + 1 + bob); x.stroke(); }
      const g = 0.25 + 0.15 * Math.sin(G.R.t * 0.08 + p.id); x.fillStyle = `rgba(220,210,255,${g})`; x.beginPath(); x.arc(4, -14 + bob, 30, 0, 7); x.fill();
    }
    if (p.fac === 'pet') { x.strokeStyle = '#d83a3a'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(17, -16 + bob); x.lineTo(24, -18 + bob); x.stroke(); }
  },
  aurochs(x, p, leg, bob) {
    const c = G.KINDS.aurochs.col, d = shade(c, -0.3);
    legs(x, [-14, -8, 9, 15], 4, 14, d, leg, 6);
    L(x, [[-21, -6 + bob], [-25, 6 + bob]], d, 2.5);
    E(x, 0, -3 + bob, 22, 13, c, 3); E(x, 8, -10 + bob, 12, 9, shade(c, 0.08), 2.4);
    E(x, 22, -6 + bob, 8.5, 8, c); E(x, 28, -2 + bob, 4.5, 4, shade(c, 0.25), 2);
    L(x, [[19, -12 + bob], [12, -15 + bob], [9, -22 + bob]], '#efe6cc', 3.2); L(x, [[24, -12 + bob], [32, -16 + bob], [35, -23 + bob]], '#efe6cc', 3.2);
    eye(x, 25, -8 + bob);
    if (p.fac === 'pet') { x.strokeStyle = '#d83a3a'; x.lineWidth = 2.4; x.beginPath(); x.arc(21, -3 + bob, 8, 1.0, 2.6); x.stroke(); }
  },
  griffin(x, p, leg, bob) {
    const c = G.KINDS.griffin.col, d = shade(c, -0.3), wing = '#7a5a34';
    const fl = p.path && p.pi < p.path.length ? Math.sin(G.R.t * 0.3 + p.id) : 0;
    legs(x, [-12, -6], 2, 15, d, leg, 5); L(x, [[8, 2], [9 + leg * 0.3, 16]], '#e0b040', 3.6); L(x, [[14, 2], [15 - leg * 0.3, 16]], '#e0b040', 3.6);
    L(x, [[-18, -4 + bob], [-28, -10 + bob], [-30, -16 + bob]], d, 2.8); E(x, -30, -17 + bob, 3, 4, shade(c, -0.45), 1.8);
    P(x, () => { x.moveTo(-4, -10 + bob); x.quadraticCurveTo(-20, -40 - fl * 16, -34, -30 - fl * 18); x.lineTo(-24, -18); x.lineTo(-30, -12); x.lineTo(-10, -4 + bob); x.closePath(); }, wing, 2.4);
    E(x, 0, -3 + bob, 19, 10.5, c, 2.8);
    E(x, 13, -8 + bob, 9, 9, '#f2eee4', 2.4);
    P(x, () => { x.moveTo(-2, -6 + bob); x.quadraticCurveTo(-8, -32 + fl * 10, 6, -36 + fl * 14); x.lineTo(8, -20); x.lineTo(14, -14 + bob); x.closePath(); }, shade(wing, 0.12), 2.4);
    E(x, 19, -17 + bob, 8, 7.5, '#f6f2ea', 2.4);
    P(x, () => { x.moveTo(25, -19 + bob); x.quadraticCurveTo(33, -18 + bob, 30, -11 + bob); x.lineTo(25, -14 + bob); x.closePath(); }, '#f0c030', 2);
    eye(x, 21, -19 + bob, '#c03010');
    P(x, () => { x.moveTo(14, -22 + bob); x.lineTo(11, -29 + bob); x.lineTo(18, -24 + bob); x.closePath(); }, '#e8e2d6', 1.8);
  },

  catapult(x, p) {
    const wood = '#8a6238', dk = '#5a3e22', sw = (p.swing || 0) / 14;
    for (const wx of [-16, 16]) { x.beginPath(); x.arc(wx, 14, 7, 0, 7); x.fillStyle = dk; x.fill(); x.lineWidth = 2.4; x.strokeStyle = OL; x.stroke(); x.beginPath(); x.moveTo(wx - 6, 14); x.lineTo(wx + 6, 14); x.moveTo(wx, 8); x.lineTo(wx, 20); x.strokeStyle = '#3a2814'; x.lineWidth = 1.4; x.stroke(); }
    L(x, [[-24, 10], [24, 10]], wood, 5);
    L(x, [[-8, 10], [0, -14], [8, 10]], wood, 4.4);
    const a = -0.5 - sw * 1.6, ax = Math.cos(a), ay = Math.sin(a);
    L(x, [[-ax * 14, -14 - ay * 14 + 14 * 0], [ax * 30, -14 + ay * 30]], dk, 3.6);
    E(x, ax * 30, -14 + ay * 30 - 2, 5, 3.5, '#6a4a2a', 2);
    if (!sw) E(x, ax * 30, -14 + ay * 30 - 5, 3.6, 3.2, '#8a8680', 1.8);
    E(x, -ax * 14, -14 - ay * 14, 5, 5, '#77736e', 2);
  },
  spiderhive(x, p) {
    const c = '#d8d2c4', d = '#9a9286';
    for (const [bx, by, r] of [[-14, 6, 11], [12, 7, 12], [0, -4, 15], [-6, 12, 9], [9, -14, 8]]) E(x, bx, by, r, r * 0.8, c, 2.4);
    x.fillStyle = '#2a2220'; for (const [hx, hy, r] of [[0, -2, 5], [-14, 7, 3.4], [12, 8, 3.8]]) { x.beginPath(); x.ellipse(hx, hy, r, r * 0.7, 0, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(240,240,235,0.6)'; x.lineWidth = 1; for (let k = 0; k < 8; k++) { const a = k * 0.8; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 26, Math.sin(a) * 18 + 4); x.stroke(); }
    x.strokeStyle = d; x.lineWidth = 1; for (const r of [10, 18]) { x.beginPath(); x.ellipse(0, 4, r * 1.3, r * 0.9, 0, 0, 7); x.stroke(); }
  },
  obelisk(x, p) {
    const g = 0.5 + 0.5 * Math.sin(G.R.t * 0.07 + p.id);
    x.fillStyle = `rgba(150,60,255,${0.12 + g * 0.12})`; x.beginPath(); x.arc(0, -10, 30, 0, 7); x.fill();
    P(x, () => { x.moveTo(-14, 18); x.lineTo(14, 18); x.lineTo(10, 10); x.lineTo(-10, 10); x.closePath(); }, '#3a3446', 2.4);
    P(x, () => { x.moveTo(-8, 11); x.lineTo(8, 11); x.lineTo(5, -36); x.lineTo(0, -46); x.lineTo(-5, -36); x.closePath(); }, '#2a2434', 2.6);
    x.fillStyle = `rgba(190,120,255,${0.5 + g * 0.5})`; for (const [rx, ry] of [[0, -32], [-2, -20], [2, -10], [0, 0]]) { x.fillRect(rx - 2, ry - 3, 4, 2); x.fillRect(rx - 1, ry - 1, 2, 4); }
  },
  wyvernrider(x, p, leg, bob) {
    const c = '#5a7a5a', d = shade(c, -0.3), fl = Math.sin(G.R.t * 0.22 + p.id);
    for (const s2 of [-1, 1]) P(x, () => { x.moveTo(-2, -10 + bob); x.quadraticCurveTo(-22, -48 - fl * 22, -46, -20 + s2 * 4 - fl * 14); x.lineTo(-30, -12); x.lineTo(-16, -4 + bob); x.closePath(); }, s2 < 0 ? d : shade(c, -0.15), 2.4);
    P(x, () => { x.moveTo(-18, -2 + bob); x.quadraticCurveTo(-40, 2, -46, 14); x.lineTo(-18, 4 + bob); x.closePath(); }, c, 2.2);
    E(x, 0, -4 + bob, 22, 11, c, 2.8); E(x, 2, 2 + bob, 15, 5, '#c8c890', 2);
    L(x, [[16, -8 + bob], [24, -20 + bob]], c, 7); E(x, 28, -24 + bob, 9, 6.5, c, 2.4); eye(x, 31, -26 + bob, '#ffd040');
    P(x, () => { x.moveTo(23, -28 + bob); x.lineTo(19, -36 + bob); x.lineTo(27, -30 + bob); x.closePath(); }, '#d8d0b0', 1.8);
    // 기수
    E(x, -2, -18 + bob, 6, 7, '#7a2a2a', 2.2); E(x, -1, -28 + bob, 5, 5, '#e0b890', 2); P(x, () => { x.moveTo(-6, -30 + bob); x.quadraticCurveTo(-1, -38 + bob, 4, -30 + bob); x.closePath(); }, '#a8acb4', 2);
    L(x, [[-10, -10 + bob], [14, -36 + bob]], '#7a5a34', 2); P(x, () => { x.moveTo(14, -36 + bob); x.lineTo(18, -42 + bob); x.lineTo(16, -34 + bob); x.closePath(); }, '#c0c4cc', 1.6);
  },
};
BEAST.unicorn = BEAST.horse;
const _draw = G.drawPawnArt;
G.drawPawnArt = function (x, p, sx, sy, ts, sel) {
  const K = G.KINDS[p.kind], f = p.grow != null ? 0.45 + 0.55 * p.grow : 1, art = BEAST[p.kind];
  if (!art) { if (f === 1) return _draw(x, p, sx, sy, ts, sel); return _draw(x, p, sx, sy + 20 * (K.size || 1) * (1 - f) * ts / 64, ts * f, sel); }
  const sz = K.size || 1, u = ts * f / 64;
  x.save(); x.translate(sx, sy + 20 * sz * (1 - f) * ts / 64); x.scale(u, u);
  const moving = !!(p.path && p.path.length && p.pi < p.path.length);
  const bob = moving ? Math.abs(Math.sin(G.R.t * 0.45 + p.id)) * -2 : 0, leg = moving ? Math.sin(G.R.t * 0.5 + p.id) * 4 : 0;
  x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.ellipse(0, 20 * sz, 20 * sz, 5 * sz, 0, 0, Math.PI * 2); x.fill();
  if (sel) { x.strokeStyle = p.fac === 'pet' ? '#a8f0a8' : '#ff8a7a'; x.lineWidth = 2.4; x.beginPath(); x.ellipse(0, 20 * sz, 25 * sz, 9 * sz, 0, 0, Math.PI * 2); x.stroke(); }
  if (p.down) { x.rotate(Math.PI / 2 * (p.dir || 1)); x.translate(0, -4); }
  x.scale(sz * 0.98, sz * 0.98);
  if (p.dir < 0 && !K.static) x.scale(-1, 1);
  art(x, p, leg, bob, p.kind);
  x.restore();
};
A.hay = x => { for (const [dx, dy] of [[18, 40], [32, 36], [44, 42]]) { x.save(); x.translate(dx, dy); ell(x, 0, 0, 10, 7, '#c8b860'); x.strokeStyle = '#8a7a3a'; x.lineWidth = 1.2; for (let k = -6; k <= 6; k += 3) { x.beginPath(); x.moveTo(k, -6); x.lineTo(k + 2, 6); x.stroke(); } x.restore(); } x.strokeStyle = '#7a5a2a'; x.lineWidth = 2; x.beginPath(); x.moveTo(10, 40); x.lineTo(54, 40); x.stroke(); };
A.gfeather = x => { x.save(); x.translate(32, 34); x.rotate(-0.6); ell(x, 0, 0, 7, 20, '#c8a060'); ell(x, 0, -6, 4, 12, '#f2eee4'); x.strokeStyle = '#5a4020'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, 22); x.lineTo(0, -18); x.stroke(); x.restore(); };
})();
