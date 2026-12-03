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
    x.font = `${Math.round(ts * 0.34)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const i = tx + ty * W, d = S.rdes && S.rdes[i]; if (!d) continue;
      const [sx, sy] = scr(tx, ty); x.fillStyle = '#fff'; x.fillText(d === 1 ? '⌂' : '✕', sx + ts / 2, sy + ts / 2);
    }
    x.textBaseline = 'alphabetic';
  }
});
})();
