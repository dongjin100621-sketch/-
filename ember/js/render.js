/* 변경의 불씨 — 그리기: 손으로 그린 듯한 절차적 그림(지형·식물·건물·물건·인물), 지형 조각 캐시, 밤과 불빛, 날씨, 표시 */
(function () {
'use strict';
const G = globalThis.G;
const C = G.C;
const R = G.R = { UNDER: [], MID: [], OVER: [], cam: { x: 50, y: 50, z: 1.1 }, CH: 8, RES: 32, chunks: new Map(), spr: {}, t: 0 };
const U = 64; // 그림 단위: 한 칸 = 64

/* ───────────── 도우미 ───────────── */
function hash(i, k) { let h = (i * 374761393 + k * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function shade(h, f) { const [r, g, b] = hexRgb(h); const s = v => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)))); return `rgb(${s(r)},${s(g)},${s(b)})`; }
function mk(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); return c; }
function rr(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }
// 흑백 문양: 흰 글자에 검은 테두리 (EmberGlyph 글꼴로 그려 색 이모지가 나오지 않는다)
function glyph(x, ch, X, Y, ts) { x.lineJoin = 'round'; x.lineWidth = Math.max(2, ts / 12); x.strokeStyle = 'rgba(0,0,0,0.85)'; x.strokeText(ch, X, Y); x.fillStyle = '#fff'; x.fillText(ch, X, Y); }
R.glyph = glyph;
function circ(x, X, Y, r, f) { x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2); x.fillStyle = f; x.fill(); }
function ell(x, X, Y, rx, ry, f) { x.beginPath(); x.ellipse(X, Y, rx, ry, 0, 0, Math.PI * 2); x.fillStyle = f; x.fill(); }
/* 다른 모듈이 그림을 더하는 곳: R.ITEM_ART[k](x) · R.BLD_ART[k](x, d) — 64×64 캔버스에 그린다 */
Object.assign(R, { mk, rr, circ, ell, ITEM_ART: {}, BLD_ART: {} });
/* 재료(석재 종류)에 따라 물들인 그림이 있으면 그것을 쓴다 */
R.bs = (pre, b) => (b.mat && R.spr[pre + b.t + '@' + b.mat]) || R.spr[pre + b.t];
R.shade = shade;

/* ───────────── 그림 만들기 ───────────── */
function plantSprite(k) {
  const p = G.PLANT[G.PL[k]];
  if (p.tree) return mk(96, 128, (x) => {
    ell(x, 48, 116, 26, 9, 'rgba(0,0,0,0.28)');
    x.fillStyle = k === 'birch' ? '#e8e2d4' : '#5a3d24'; x.fillRect(43, 70, 10, 46);
    if (k === 'birch') { x.fillStyle = '#333'; for (let y = 76; y < 112; y += 9) x.fillRect(44, y, 6, 2); }
    if (k === 'pine') {
      for (let l = 0; l < 4; l++) { const y = 18 + l * 20, w = 18 + l * 9; x.beginPath(); x.moveTo(48, y - 14); x.lineTo(48 + w, y + 22); x.lineTo(48 - w, y + 22); x.closePath(); x.fillStyle = shade(p.col, -0.12 + l * 0.04); x.fill(); x.beginPath(); x.moveTo(48, y - 14); x.lineTo(48 - w * 0.9, y + 20); x.lineTo(48 - w * 0.2, y + 18); x.closePath(); x.fillStyle = shade(p.col, 0.12); x.fill(); }
    } else {
      const blobs = [[48, 48, 30], [30, 58, 20], [66, 58, 20], [40, 34, 18], [58, 32, 18], [48, 66, 20]];
      for (const [bx, by, r] of blobs) circ(x, bx, by + 3, r, shade(p.col, -0.3));
      for (const [bx, by, r] of blobs) circ(x, bx, by, r, p.col);
      for (const [bx, by, r] of blobs) circ(x, bx - r * 0.25, by - r * 0.3, r * 0.55, shade(p.col, 0.14));
      if (k === 'birch') for (let n = 0; n < 10; n++) circ(x, 22 + (n * 37) % 52, 22 + (n * 23) % 50, 3, shade(p.col, 0.3));
    }
  });
  return mk(64, 64, (x) => {
    const c = p.col;
    if (k === 'grass') { x.lineWidth = 2.5; x.lineCap = 'round'; const bl = [[14, 22, 3], [20, 12, -4], [26, 26, 5], [31, 8, -2], [37, 18, 6], [43, 28, -5], [48, 16, 3]]; bl.forEach(([bx, top, lean], n) => { x.strokeStyle = n % 3 === 0 ? shade(c, 0.12) : n % 3 === 1 ? c : shade(c, -0.12); x.beginPath(); x.moveTo(bx, 56); x.quadraticCurveTo(bx + lean * 0.3, 40, bx + lean, top + 14); x.stroke(); }); return; }
    if (k === 'shrub' || k === 'berry' || k === 'herbw') {
      ell(x, 32, 54, 22, 7, 'rgba(0,0,0,0.25)');
      for (const [bx, by, r] of [[32, 34, 18], [18, 40, 13], [46, 40, 13], [32, 46, 14]]) circ(x, bx, by, r, shade(c, -0.15));
      for (const [bx, by, r] of [[28, 30, 10], [40, 36, 8]]) circ(x, bx, by, r, shade(c, 0.15));
      if (k === 'herbw') { for (let n = 0; n < 5; n++) circ(x, 16 + n * 8, 24 + (n % 2) * 8, 3, '#e8e0a0'); }
      return;
    }
    // 작물: 세 포기 줄
    for (let n = 0; n < 3; n++) {
      const bx = 14 + n * 18, by = 52;
      ell(x, bx, by + 2, 7, 3, 'rgba(0,0,0,0.25)');
      if (k === 'wheat') { x.strokeStyle = '#b89a40'; x.lineWidth = 2.5; for (let s = -1; s <= 1; s++) { x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + s * 5, by - 34); x.stroke(); ell(x, bx + s * 5, by - 38, 3, 8, c); } }
      else if (k === 'flax') { x.strokeStyle = '#6a8a3a'; x.lineWidth = 2; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx, by - 32); x.stroke(); circ(x, bx, by - 34, 5, c); circ(x, bx, by - 34, 2, '#fff'); }
      else if (k === 'manabloom') { x.strokeStyle = '#4a7a5a'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx, by - 26); x.stroke(); circ(x, bx, by - 30, 8, 'rgba(160,140,255,0.35)'); for (let a = 0; a < 5; a++) circ(x, bx + Math.cos(a * 1.26) * 5, by - 30 + Math.sin(a * 1.26) * 5, 3.4, c); circ(x, bx, by - 30, 2.5, '#e8f4ff'); }
      else { for (let a = 0; a < 5; a++) ell(x, bx + Math.cos(a * 1.26 - 1.57) * 6, by - 12 + Math.sin(a * 1.26 - 1.57) * 6, 6, 4, a % 2 ? c : shade(c, 0.15)); if (k === 'hops') for (let a = 0; a < 3; a++) ell(x, bx - 4 + a * 4, by - 22, 3, 5, '#c8e08a'); }
    }
  });
}
function berryDots(x) { for (const [bx, by] of [[20, 32], [36, 28], [44, 42], [26, 46], [32, 38], [16, 42]]) circ(x, bx, by, 3.2, '#c8283a'); }

function itemSprite(k) {
  return mk(U, U, (x) => {
    ell(x, 32, 50, 20, 6, 'rgba(0,0,0,0.25)');
    if (R.ITEM_ART[k]) { R.ITEM_ART[k](x); return; }
    const W = G.WEAPON[k], A = G.APPAREL[k];
    if (W) {
      x.save(); x.translate(32, 32); x.rotate(-0.7); x.lineCap = 'round';
      if (W.melee) {
        x.strokeStyle = '#5a3a22'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 22); x.lineTo(0, k === 'spear' ? -26 : 6); x.stroke();
        if (k === 'club') { x.strokeStyle = W.col; x.lineWidth = 10; x.beginPath(); x.moveTo(0, 6); x.lineTo(0, -20); x.stroke(); }
        else if (k === 'spear') { x.fillStyle = W.col; x.beginPath(); x.moveTo(0, -36); x.lineTo(5, -24); x.lineTo(-5, -24); x.fill(); }
        else if (k === 'axe') { x.strokeStyle = '#5a3a22'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 6); x.lineTo(0, -24); x.stroke(); x.fillStyle = W.col; x.beginPath(); x.moveTo(0, -24); x.quadraticCurveTo(18, -22, 16, -6); x.lineTo(0, -12); x.fill(); }
        else { x.fillStyle = '#8a6a30'; x.fillRect(-9, 4, 18, 4); x.fillStyle = W.col; x.beginPath(); x.moveTo(-3.5, 4); x.lineTo(3.5, 4); x.lineTo(2.5, k === 'dagger' ? -16 : -32); x.lineTo(0, k === 'dagger' ? -20 : -36); x.lineTo(-2.5, k === 'dagger' ? -16 : -32); x.fill(); if (k === 'silversword') { x.fillStyle = 'rgba(200,220,255,0.6)'; x.fillRect(-1, -30, 2, 30); } }
      } else if (k === 'firestaff') {
        x.strokeStyle = '#6a4a2a'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 26); x.lineTo(0, -20); x.stroke(); circ(x, 0, -24, 9, 'rgba(255,140,60,0.4)'); circ(x, 0, -24, 5, '#ffb050');
      } else {
        x.strokeStyle = W.col; x.lineWidth = 4; x.beginPath(); x.arc(-10, 0, 26, -1.2, 1.2); x.stroke();
        x.strokeStyle = '#e8e0c8'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-10 + Math.cos(-1.2) * 26, Math.sin(-1.2) * 26); x.lineTo(-10 + Math.cos(1.2) * 26, Math.sin(1.2) * 26); x.stroke();
        if (k === 'crossbow') { x.fillStyle = '#5a4030'; x.fillRect(-4, -6, 30, 8); }
      }
      x.restore(); return;
    }
    if (A) {
      x.fillStyle = A.col; x.beginPath(); x.moveTo(18, 14); x.lineTo(46, 14); x.lineTo(54, 26); x.lineTo(46, 30); x.lineTo(46, 50); x.lineTo(18, 50); x.lineTo(18, 30); x.lineTo(10, 26); x.closePath(); x.fill();
      x.fillStyle = shade(A.col, -0.25); x.fillRect(18, 44, 28, 6);
      if (k === 'chain' || k === 'plate') { x.fillStyle = shade(A.col, 0.3); for (let yy = 18; yy < 44; yy += 6) for (let xx = 20; xx < 44; xx += 6) x.fillRect(xx, yy, 2, 2); }
      if (k === 'robe') { x.fillStyle = '#d8c060'; x.fillRect(30, 14, 4, 36); }
      if (k === 'fur') { x.fillStyle = '#d8c8a8'; x.fillRect(16, 12, 32, 6); }
      return;
    }
    const pile = (col, n, r) => { for (let a = 0; a < n; a++) circ(x, 20 + (a * 13) % 26, 44 - Math.floor(a / 3) * 8, r, a % 2 ? col : shade(col, 0.15)); };
    switch (k) {
      case 'wood': for (let a = 0; a < 3; a++) { rr(x, 12, 26 + a * 7 - (a === 2 ? 14 : 0), 40, 9, 4); x.fillStyle = a % 2 ? '#8a5a30' : '#9a6a3a'; x.fill(); circ(x, 14, 30 + a * 7 - (a === 2 ? 14 : 0), 4, '#c89a60'); } break;
      case 'stone': for (const [bx, by] of [[14, 34], [32, 34], [22, 22]]) { x.fillStyle = '#9a968e'; x.fillRect(bx, by, 18, 12); x.fillStyle = '#b8b4ac'; x.fillRect(bx, by, 18, 3); } break;
      case 'iron': case 'silver': for (const [bx, by] of [[14, 36], [30, 36], [22, 26]]) { x.fillStyle = k === 'iron' ? '#6a6c72' : '#d4d8e0'; x.beginPath(); x.moveTo(bx + 3, by); x.lineTo(bx + 17, by); x.lineTo(bx + 20, by + 10); x.lineTo(bx, by + 10); x.fill(); x.fillStyle = k === 'iron' ? '#8a8c92' : '#f4f6ff'; x.fillRect(bx + 4, by + 1, 12, 2); } break;
      case 'gold': for (let a = 0; a < 7; a++) { ell(x, 20 + (a * 11) % 26, 44 - Math.floor(a / 3) * 6, 8, 4, '#e8b830'); ell(x, 20 + (a * 11) % 26, 43 - Math.floor(a / 3) * 6, 6, 2.5, '#f8d860'); } break;
      case 'mana': for (const [bx, by, s] of [[24, 46, 1], [38, 46, 0.8], [31, 40, 1.2]]) { x.fillStyle = '#5ac8f0'; x.beginPath(); x.moveTo(bx, by - 22 * s); x.lineTo(bx + 6 * s, by - 8 * s); x.lineTo(bx, by); x.lineTo(bx - 6 * s, by - 8 * s); x.fill(); x.fillStyle = '#c8f4ff'; x.beginPath(); x.moveTo(bx, by - 22 * s); x.lineTo(bx + 2 * s, by - 9 * s); x.lineTo(bx - 3 * s, by - 8 * s); x.fill(); } break;
      case 'fiber': x.fillStyle = '#c8b888'; for (let a = 0; a < 9; a++) x.fillRect(16 + a * 3.5, 20, 2.5, 28); x.fillStyle = '#8a6a3a'; x.fillRect(14, 32, 36, 4); break;
      case 'leather': x.fillStyle = '#a0683a'; x.beginPath(); x.moveTo(14, 24); x.quadraticCurveTo(32, 16, 50, 24); x.lineTo(46, 46); x.quadraticCurveTo(32, 50, 18, 46); x.fill(); x.fillStyle = '#b87a48'; x.fillRect(20, 28, 24, 4); break;
      case 'scale': for (let a = 0; a < 6; a++) { x.fillStyle = a % 2 ? '#c83a2a' : '#e05a3a'; x.beginPath(); x.arc(18 + (a % 3) * 13, 32 + Math.floor(a / 3) * 10, 8, Math.PI, 0); x.fill(); } break;
      case 'herbs': for (let a = 0; a < 6; a++) ell(x, 20 + (a * 9) % 26, 38 - (a % 3) * 5, 7, 4, a % 2 ? '#4f9a5a' : '#6ab86a'); break;
      case 'medicine': rr(x, 22, 22, 20, 26, 4); x.fillStyle = '#d8d0b8'; x.fill(); x.fillStyle = '#8a5a3a'; x.fillRect(24, 18, 16, 6); x.fillStyle = '#c83a3a'; x.fillRect(29, 28, 6, 14); x.fillRect(25, 32, 14, 6); break;
      case 'potion': circ(x, 32, 38, 12, '#d83a5a'); circ(x, 28, 34, 4, 'rgba(255,255,255,0.5)'); x.fillStyle = '#a8c8d8'; x.fillRect(28, 16, 8, 12); x.fillStyle = '#8a5a3a'; x.fillRect(27, 13, 10, 4); break;
      case 'berries': pile('#c8283a', 9, 5); break;
      case 'grain': rr(x, 16, 18, 32, 32, 10); x.fillStyle = '#c8a868'; x.fill(); x.fillStyle = '#a88848'; x.fillRect(26, 16, 12, 6); x.fillStyle = '#e8d090'; x.fillRect(22, 30, 20, 3); break;
      case 'potato': pile('#a87a48', 8, 6); break;
      case 'hops': pile('#9ad05a', 8, 5); break;
      case 'meat': x.fillStyle = '#b83a3a'; x.beginPath(); x.ellipse(32, 36, 17, 11, -0.3, 0, 7); x.fill(); x.fillStyle = '#e8a0a0'; x.beginPath(); x.ellipse(28, 33, 7, 4, -0.3, 0, 7); x.fill(); x.fillStyle = '#f0e8d8'; x.fillRect(44, 24, 10, 4); break;
      case 'meal': case 'feast': ell(x, 32, 40, 18, 8, '#7a5a3a'); ell(x, 32, 36, 16, 7, k === 'feast' ? '#c86a3a' : '#b8986a'); if (k === 'feast') { circ(x, 26, 33, 4, '#e8c050'); circ(x, 38, 34, 4, '#6ab04a'); circ(x, 32, 31, 4, '#a03a2a'); } else { circ(x, 28, 34, 3, '#e8d8a0'); circ(x, 36, 35, 3, '#d8c888'); } break;
      case 'ration': rr(x, 14, 24, 36, 22, 4); x.fillStyle = '#a07a4a'; x.fill(); x.strokeStyle = '#6a4a2a'; x.lineWidth = 2; x.beginPath(); x.moveTo(14, 35); x.lineTo(50, 35); x.moveTo(32, 24); x.lineTo(32, 46); x.stroke(); x.fillStyle = '#c8a070'; x.fillRect(16, 26, 14, 7); break;
      case 'ale': rr(x, 22, 22, 18, 26, 3); x.fillStyle = '#8a5a30'; x.fill(); x.fillStyle = '#f0e8c8'; x.fillRect(22, 18, 18, 7); x.strokeStyle = '#8a5a30'; x.lineWidth = 3; x.beginPath(); x.arc(42, 34, 6, -1.4, 1.4); x.stroke(); break;
      case 'carcass': ell(x, 32, 38, 18, 9, '#8a6a4a'); circ(x, 50, 34, 6, '#7a5a3a'); x.strokeStyle = '#5a4030'; x.lineWidth = 3; for (const dx of [20, 28, 36, 42]) { x.beginPath(); x.moveTo(dx, 44); x.lineTo(dx + 3, 52); x.stroke(); } break;
      case 'corpse': ell(x, 32, 40, 20, 7, '#6a6a72'); circ(x, 12, 40, 6, '#9a948a'); break;
      default: circ(x, 32, 36, 10, '#aaa');
    }
  });
}

function bldSprite(k) {
  const d = G.BLD[k];
  return mk(U, U, (x) => {
    const wood = '#8a6238', dk = '#5a3d22';
    if (R.BLD_ART[k]) { R.BLD_ART[k](x, d); return; }
    switch (k) {
      case 'bed': rr(x, 10, 4, 44, 56, 5); x.fillStyle = dk; x.fill(); rr(x, 13, 7, 38, 50, 4); x.fillStyle = '#e8e0cc'; x.fill(); rr(x, 16, 10, 32, 12, 4); x.fillStyle = '#fff8e8'; x.fill(); rr(x, 13, 24, 38, 33, 3); x.fillStyle = '#7a8aa8'; x.fill(); x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(13, 24, 38, 4); break;
      case 'table': ell(x, 32, 54, 24, 6, 'rgba(0,0,0,0.25)'); rr(x, 8, 12, 48, 36, 4); x.fillStyle = '#9a6e44'; x.fill(); x.fillStyle = '#7a5430'; for (let a = 0; a < 4; a++) x.fillRect(8, 20 + a * 8, 48, 1.5); x.fillStyle = dk; x.fillRect(10, 46, 6, 10); x.fillRect(48, 46, 6, 10); break;
      case 'torch': x.fillStyle = dk; x.fillRect(29, 26, 6, 30); x.fillStyle = '#3a3a3a'; x.fillRect(26, 24, 12, 6); break;
      case 'campfire': for (let a = 0; a < 9; a++) circ(x, 32 + Math.cos(a * 0.7) * 20, 36 + Math.sin(a * 0.7) * 14, 6, a % 2 ? '#7a7670' : '#8f8a82'); x.strokeStyle = '#5a3a22'; x.lineWidth = 6; x.beginPath(); x.moveTo(20, 42); x.lineTo(44, 30); x.moveTo(20, 30); x.lineTo(44, 42); x.stroke(); break;
      case 'hearth': x.fillStyle = '#7a7670'; x.fillRect(6, 10, 52, 46); x.fillStyle = '#8f8a82'; for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) x.fillRect(8 + b * 17 + (a % 2) * 8, 12 + a * 11, 14, 9); x.fillStyle = '#2a2220'; rr(x, 18, 26, 28, 24, 10); x.fill(); x.fillStyle = '#4a4a4a'; x.fillRect(16, 6, 32, 6); break;
      case 'fireplace': x.fillStyle = '#8a857e'; x.fillRect(4, 8, 56, 50); x.fillStyle = '#a09a92'; for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) x.fillRect(6 + b * 14 + (a % 2) * 6, 10 + a * 10, 12, 8); x.fillStyle = '#2a2220'; x.beginPath(); x.moveTo(16, 58); x.lineTo(16, 30); x.quadraticCurveTo(32, 18, 48, 30); x.lineTo(48, 58); x.fill(); x.fillStyle = '#5a3a22'; x.fillRect(20, 50, 24, 5); break;
      case 'butcher': rr(x, 8, 14, 48, 34, 3); x.fillStyle = '#a07a50'; x.fill(); x.fillStyle = '#8a3a2a'; ell(x, 28, 28, 9, 5, '#8a3a2a'); x.fillStyle = '#c8ccd4'; x.fillRect(38, 20, 12, 4); x.fillStyle = dk; x.fillRect(46, 18, 6, 8); x.fillRect(10, 46, 6, 10); x.fillRect(48, 46, 6, 10); break;
      case 'workbench': rr(x, 4, 14, 56, 32, 3); x.fillStyle = '#9a7048'; x.fill(); x.fillStyle = '#7a5430'; x.fillRect(4, 22, 56, 2); x.fillStyle = '#c8ccd4'; x.fillRect(14, 18, 14, 3); x.fillStyle = dk; x.fillRect(36, 16, 4, 12); x.fillRect(32, 16, 12, 4); x.fillRect(6, 44, 6, 14); x.fillRect(52, 44, 6, 14); break;
      case 'tailor': rr(x, 6, 16, 52, 30, 3); x.fillStyle = '#9a7048'; x.fill(); x.fillStyle = '#c86a5a'; x.fillRect(12, 20, 20, 14); x.fillStyle = '#6a8ac8'; x.fillRect(22, 24, 18, 12); circ(x, 46, 26, 5, '#d8c890'); x.fillStyle = dk; x.fillRect(8, 44, 6, 14); x.fillRect(50, 44, 6, 14); break;
      case 'smithy': x.fillStyle = '#6a6660'; x.fillRect(4, 8, 30, 44); x.fillStyle = '#ff7a2a'; x.fillRect(10, 20, 18, 12); x.fillStyle = '#3a3a40'; x.beginPath(); x.moveTo(36, 30); x.lineTo(60, 30); x.lineTo(56, 38); x.lineTo(48, 38); x.lineTo(50, 50); x.lineTo(42, 50); x.lineTo(44, 38); x.lineTo(38, 36); x.fill(); x.fillStyle = '#5a5a62'; x.fillRect(36, 28, 24, 3); break;
      case 'apothecary': rr(x, 6, 16, 52, 30, 3); x.fillStyle = '#8a6a48'; x.fill(); for (let a = 0; a < 4; a++) { circ(x, 14 + a * 12, 26, 5, ['#5ab86a', '#d85a5a', '#5a8ad8', '#d8c85a'][a]); x.fillStyle = '#e8e0d0'; x.fillRect(12 + a * 12, 18, 4, 4); } ell(x, 32, 38, 8, 4, '#6a6a6a'); x.fillStyle = dk; x.fillRect(8, 44, 6, 14); x.fillRect(50, 44, 6, 14); break;
      case 'brewery': for (const bx of [18, 46]) { rr(x, bx - 13, 12, 26, 42, 8); x.fillStyle = '#8a5a30'; x.fill(); x.fillStyle = '#4a4a4a'; x.fillRect(bx - 13, 20, 26, 3); x.fillRect(bx - 13, 44, 26, 3); } break;
      case 'study': rr(x, 6, 12, 52, 34, 3); x.fillStyle = '#7a5434'; x.fill(); for (let a = 0; a < 5; a++) { x.fillStyle = ['#8a2a2a', '#2a4a7a', '#3a6a3a', '#7a6a2a', '#5a2a6a'][a]; x.fillRect(10 + a * 6, 14, 5, 14); } x.fillStyle = '#f0e8d0'; x.fillRect(36, 26, 16, 12); x.fillStyle = '#333'; x.fillRect(38, 29, 12, 1); x.fillRect(38, 32, 10, 1); x.fillStyle = dk; x.fillRect(8, 44, 6, 14); x.fillRect(50, 44, 6, 14); break;
      case 'arcane': rr(x, 6, 12, 52, 36, 4); x.fillStyle = '#3a2e5a'; x.fill(); x.strokeStyle = '#9ad8ff'; x.lineWidth = 1.5; x.beginPath(); x.arc(32, 30, 12, 0, 7); x.stroke(); x.beginPath(); for (let a = 0; a < 6; a++) { const an = a * Math.PI / 3; x.lineTo(32 + Math.cos(an) * 12, 30 + Math.sin(an) * 12); } x.closePath(); x.stroke(); circ(x, 32, 30, 4, '#c8f0ff'); x.fillStyle = '#2a2040'; x.fillRect(8, 46, 6, 12); x.fillRect(50, 46, 6, 12); break;
      case 'horseshoe': x.fillStyle = '#7a6a4a'; x.fillRect(30, 10, 4, 44); x.strokeStyle = '#8a8c92'; x.lineWidth = 4; for (const [bx, by] of [[18, 44], [44, 22], [22, 26]]) { x.beginPath(); x.arc(bx, by, 6, 0.4, Math.PI * 2 - 0.4 + Math.PI); x.stroke(); } break;
      case 'boardgame': rr(x, 8, 8, 48, 48, 4); x.fillStyle = '#8a6440'; x.fill(); for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) if ((a + b) % 2) { x.fillStyle = '#e8d8b0'; x.fillRect(14 + a * 6, 14 + b * 6, 6, 6); } circ(x, 23, 23, 3, '#222'); circ(x, 41, 41, 3, '#eee'); circ(x, 35, 23, 3, '#222'); break;
      case 'shrine': ell(x, 32, 54, 22, 6, 'rgba(0,0,0,0.3)'); x.fillStyle = '#9a968e'; x.fillRect(14, 40, 36, 14); x.fillStyle = '#b8b4ac'; x.beginPath(); x.moveTo(20, 40); x.lineTo(20, 18); x.quadraticCurveTo(32, 4, 44, 18); x.lineTo(44, 40); x.fill(); x.fillStyle = '#e8ecff'; x.beginPath(); x.arc(32, 22, 7, 0.5, Math.PI * 2 - 0.5); x.arc(35, 21, 6, Math.PI * 2 - 0.6, 0.6, true); x.fill(); break;
      case 'grave': ell(x, 32, 38, 18, 13, '#5a4632'); ell(x, 32, 36, 16, 11, '#6e5a42'); break;
      case 'trap': for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { x.fillStyle = '#7a5a34'; x.beginPath(); const bx = 16 + a * 16, by = 18 + b * 14; x.moveTo(bx - 4, by + 8); x.lineTo(bx, by - 8); x.lineTo(bx + 4, by + 8); x.fill(); x.fillStyle = '#c8b090'; x.fillRect(bx - 1, by - 8, 2, 4); } break;
      case 'barricade': x.fillStyle = dk; x.fillRect(4, 36, 56, 6); for (let a = 0; a < 6; a++) { x.fillStyle = a % 2 ? '#8a6238' : '#9a7244'; x.beginPath(); const bx = 8 + a * 10; x.moveTo(bx - 5, 52); x.lineTo(bx - 5, 18); x.lineTo(bx, 10); x.lineTo(bx + 5, 18); x.lineTo(bx + 5, 52); x.fill(); } x.fillStyle = dk; x.fillRect(4, 24, 56, 5); break;
      case 'ward': ell(x, 32, 56, 18, 6, 'rgba(0,0,0,0.35)'); x.fillStyle = '#8a8680'; x.beginPath(); x.moveTo(20, 56); x.lineTo(24, 10); x.lineTo(32, 2); x.lineTo(40, 10); x.lineTo(44, 56); x.fill(); x.fillStyle = '#a8a49c'; x.beginPath(); x.moveTo(20, 56); x.lineTo(24, 10); x.lineTo(32, 2); x.lineTo(30, 56); x.fill(); x.strokeStyle = '#8fe3ff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(32, 16); x.lineTo(28, 26); x.lineTo(36, 30); x.lineTo(30, 42); x.stroke(); break;
      case 'beacon': x.fillStyle = '#7a766e'; x.fillRect(10, 20, 44, 40); x.fillStyle = '#9a968e'; for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) x.fillRect(12 + b * 14 + (a % 2) * 6, 22 + a * 9, 12, 7); x.fillStyle = '#5a5650'; x.fillRect(6, 14, 52, 8); x.fillStyle = '#3a2a20'; x.fillRect(20, 4, 24, 12); break;
      case 'medbed': rr(x, 10, 4, 44, 56, 5); x.fillStyle = '#8a8c92'; x.fill(); rr(x, 13, 7, 38, 50, 4); x.fillStyle = '#f4f4f0'; x.fill(); rr(x, 16, 10, 32, 12, 4); x.fillStyle = '#ffffff'; x.fill(); rr(x, 13, 24, 38, 33, 3); x.fillStyle = '#e8eef4'; x.fill(); x.fillStyle = '#d83a3a'; x.fillRect(29, 31, 6, 18); x.fillRect(23, 37, 18, 6); break;
      case 'statue': ell(x, 32, 56, 20, 6, 'rgba(0,0,0,0.3)'); x.fillStyle = '#8a8680'; x.fillRect(16, 42, 32, 14); x.fillStyle = '#a8a49c'; x.fillRect(16, 42, 32, 4); circ(x, 32, 14, 7, '#c8c4bc'); rr(x, 24, 20, 16, 22, 5); x.fillStyle = '#c0bcb4'; x.fill(); x.strokeStyle = '#c0bcb4'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(25, 24); x.lineTo(16, 12); x.moveTo(39, 24); x.lineTo(44, 34); x.stroke(); break;
      case 'planter': x.fillStyle = '#9a5a3a'; x.beginPath(); x.moveTo(18, 38); x.lineTo(46, 38); x.lineTo(42, 56); x.lineTo(22, 56); x.fill(); x.fillStyle = '#7a4428'; x.fillRect(16, 36, 32, 5); for (const [bx, by, r] of [[32, 26, 11], [22, 30, 8], [42, 30, 8], [32, 18, 7]]) circ(x, bx, by, r, '#4f8a3a'); circ(x, 28, 22, 3, '#e8c8e0'); circ(x, 38, 27, 3, '#f0e070'); break;
      case 'banner': x.fillStyle = '#5a3d22'; x.fillRect(29, 6, 5, 52); x.fillStyle = '#b8302a'; x.beginPath(); x.moveTo(34, 8); x.lineTo(54, 8); x.lineTo(54, 34); x.lineTo(44, 28); x.lineTo(34, 34); x.fill(); x.fillStyle = '#e8b84c'; circ(x, 44, 18, 4, '#e8b84c'); ell(x, 32, 58, 8, 3, 'rgba(0,0,0,0.3)'); break;
      case 'manalamp': ell(x, 32, 58, 10, 3, 'rgba(0,0,0,0.3)'); x.fillStyle = '#8a8680'; x.fillRect(27, 24, 10, 34); x.fillStyle = '#a8a49c'; x.fillRect(23, 20, 18, 6); circ(x, 32, 13, 9, 'rgba(140,220,255,0.35)'); x.fillStyle = '#7ad8ff'; x.beginPath(); x.moveTo(32, 4); x.lineTo(38, 13); x.lineTo(32, 20); x.lineTo(26, 13); x.fill(); break;
      case 'ballista': ell(x, 32, 56, 22, 6, 'rgba(0,0,0,0.3)'); x.fillStyle = '#6a4a2a'; x.fillRect(14, 40, 36, 10); x.fillRect(29, 16, 6, 30); x.strokeStyle = '#5a3a22'; x.lineWidth = 5; x.beginPath(); x.arc(32, 30, 22, -2.6, -0.54); x.stroke(); x.strokeStyle = '#d8d0c0'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(32 + Math.cos(-2.6) * 22, 30 + Math.sin(-2.6) * 22); x.lineTo(32, 26); x.lineTo(32 + Math.cos(-0.54) * 22, 30 + Math.sin(-0.54) * 22); x.stroke(); x.fillStyle = '#c8ccd4'; x.beginPath(); x.moveTo(32, 4); x.lineTo(36, 12); x.lineTo(28, 12); x.fill(); break;
      case 'fence': x.fillStyle = '#7a5a34'; for (const bx of [8, 30, 52]) x.fillRect(bx - 3, 18, 6, 34); x.fillStyle = '#8a6a40'; x.fillRect(4, 24, 56, 5); x.fillRect(4, 38, 56, 5); break;
      case 'pyre': for (let a = 0; a < 4; a++) { rr(x, 10 + (a % 2) * 4, 22 + a * 8, 44 - (a % 2) * 8, 8, 3); x.fillStyle = a % 2 ? '#7a5030' : '#8a6038'; x.fill(); } x.fillStyle = '#3a2a20'; x.fillRect(14, 50, 36, 6); break;
      default: rr(x, 8, 8, 48, 48, 4); x.fillStyle = wood; x.fill();
    }
  });
}
function wallSprite(k, face) {
  const d = G.BLD[k];
  return mk(U, U, (x) => {
    const top = face ? 40 : 64;
    if (k === 'wall_wood') {
      x.fillStyle = '#7b5634'; x.fillRect(0, 0, 64, top);
      for (let a = 0; a < 4; a++) { x.fillStyle = a % 2 ? '#86603a' : '#71502f'; x.fillRect(a * 16, 0, 16, top); x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(a * 16 + 15, 0, 1.5, top); }
      x.fillStyle = 'rgba(255,240,200,0.12)'; x.fillRect(0, 0, 64, 4);
      if (face) { x.fillStyle = '#4e3520'; x.fillRect(0, top, 64, 64 - top); for (let a = 0; a < 4; a++) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(a * 16 + 15, top, 1.5, 64 - top); } x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, top, 64, 3); }
    } else {
      x.fillStyle = '#8a8680'; x.fillRect(0, 0, 64, top);
      for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) { x.fillStyle = (a + b) % 2 ? '#98948d' : '#8e8a83'; x.fillRect(b * 22 + (a % 2) * 11 - 11, a * 9, 21, 8); }
      x.fillStyle = 'rgba(255,255,255,0.1)'; x.fillRect(0, 0, 64, 4);
      if (face) { x.fillStyle = '#5e5b56'; x.fillRect(0, top, 64, 64 - top); for (let a = 0; a < 3; a++) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, top + a * 8, 64, 1.5); x.fillRect((a % 2) * 16 + 8, top + a * 8, 1.5, 8); x.fillRect((a % 2) * 16 + 40, top + a * 8, 1.5, 8); } x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(0, top, 64, 3); }
    }
  });
}
function doorSprite(k, open) {
  return mk(U, U, (x) => {
    const iron = k === 'door_iron';
    x.fillStyle = iron ? '#4a4e56' : '#5a3d22'; x.fillRect(0, 22, 64, 20);
    if (open) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(6, 24, 52, 16); return; }
    for (let a = 0; a < 4; a++) { x.fillStyle = iron ? (a % 2 ? '#6a6e76' : '#5e626a') : (a % 2 ? '#9a6e40' : '#8b5e34'); x.fillRect(4 + a * 14, 20, 14, 24); }
    x.fillStyle = iron ? '#9a9ea6' : '#3a3a3a'; x.fillRect(4, 26, 56, 3); x.fillRect(4, 36, 56, 3); circ(x, 46, 32, 2.5, '#d8c070');
  });
}

function outline(c, w, col) {
  w = w || 2.2; col = col || 'rgba(24,17,11,0.95)';
  const sil = mk(c.width, c.height, s => { s.drawImage(c, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = col; s.fillRect(0, 0, c.width, c.height); });
  return mk(c.width, c.height, x => { for (const [dx, dy] of [[w, 0], [-w, 0], [0, w], [0, -w], [w * 0.7, w * 0.7], [-w * 0.7, w * 0.7], [w * 0.7, -w * 0.7], [-w * 0.7, -w * 0.7]]) x.drawImage(sil, dx, dy); x.drawImage(c, 0, 0); });
}
R.outline = outline;
function wallTex(k, face) {
  return mk(U, U, (x) => {
    if (k === 'wall_wood') {
      for (let a = 0; a < 4; a++) { x.fillStyle = face ? (a % 2 ? '#5a3c22' : '#4e3420') : (a % 2 ? '#a07a4c' : '#93693f'); x.fillRect(a * 16, 0, 16, 64); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(a * 16 + 15, 0, 1.5, 64); }
      if (!face) { x.fillStyle = 'rgba(0,0,0,0.12)'; for (let a = 0; a < 4; a++) x.fillRect(a * 16 + 4, 20 + (a * 13) % 28, 6, 2); }
    } else if (face) {
      x.fillStyle = '#55524d'; x.fillRect(0, 0, 64, 64);
      for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) { x.fillStyle = (a + b) % 2 ? '#625e58' : '#4e4b46'; x.fillRect(b * 22 + (a % 2) * 11 - 11 + 1, a * 8 + 1, 20, 6.5); }
    } else {
      const g = x.createLinearGradient(0, 0, 64, 64); g.addColorStop(0, '#c4c0b6'); g.addColorStop(1, '#a8a49b'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      x.fillStyle = 'rgba(0,0,0,0.07)'; for (let a = 0; a < 6; a++) x.fillRect((a * 23) % 56, (a * 37) % 56, 9, 3);
    }
  });
}
R.buildSprites = function () {
  const s = R.spr;
  for (const p of G.PLANT) if (p) { const sp = plantSprite(p.k); s['p_' + p.k] = p.k === 'grass' ? sp : outline(sp, p.tree ? 2.6 : 1.8); }
  s.berryRipe = mk(64, 64, x => { x.drawImage(s.p_berry, 0, 0); berryDots(x); });
  for (const k in G.ITEM) s['i_' + k] = outline(itemSprite(k), 2);
  for (const k in G.BLD) {
    const d = G.BLD[k];
    if (d.wall) { s['w_' + k] = wallSprite(k, true); s['wt_' + k] = wallTex(k, false); s['wf_' + k] = wallTex(k, true); }
    else if (d.door) { s['d_' + k] = doorSprite(k, false); s['do_' + k] = doorSprite(k, true); }
    else if (d.layer !== 'floor') s['b_' + k] = outline(bldSprite(k), 2.2);
  }
  s.graveFull = mk(64, 64, x => { x.drawImage(s.b_grave, 0, 0); x.fillStyle = '#8a8680'; rr(x, 24, 8, 16, 26, 7); x.fill(); x.fillStyle = '#a09c94'; x.fillRect(28, 16, 8, 2); x.fillRect(31, 12, 2, 10); });
  s.floor_wood = mk(64, 64, x => { for (let a = 0; a < 4; a++) { x.fillStyle = ['#8f6c46', '#86643f', '#94714a', '#8a6842'][a]; x.fillRect(0, a * 16, 64, 16); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, a * 16 + 15, 64, 1.5); x.fillRect(((a * 23) % 48) + 8, a * 16, 1.5, 16); } });
  s.floor_stone = mk(64, 64, x => { x.fillStyle = '#6e6b66'; x.fillRect(0, 0, 64, 64); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { x.fillStyle = (a + b) % 2 ? '#9a968f' : '#928e87'; x.fillRect(a * 32 + 1.5, b * 32 + 1.5, 29, 29); } });
};

/* ───────────── 지형 조각 ───────────── */
const RANK = [6, 7, 5, 3, 2, 1, 0, 4, 4.5, 2.5];
const TEX = { soil: [0.16, 0.07], rich: [0.14, 0.06], gravel: [0.1, 0.2], sand: [0.07, 0.07], marsh: [0.16, 0.08], shallow: [0.06, 0.03], deep: [0.05, 0.02], rockfloor: [0.1, 0.14], ice: [0.05, 0.04], mud: [0.14, 0.08] };
let NT = null;
function noiseTex() {
  if (NT) return NT;
  const N = 256; NT = new Float32Array(N * N); const rng = G.mkRng(4242);
  const oct = (cell, amp) => {
    const g = cell, L = new Float32Array(g * g); for (let k = 0; k < L.length; k++) L[k] = rng();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x * g / N, fy = y * g / N, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const a0 = L[(ix % g) + (iy % g) * g], b0 = L[((ix + 1) % g) + (iy % g) * g], c0 = L[(ix % g) + ((iy + 1) % g) * g], d0 = L[((ix + 1) % g) + ((iy + 1) % g) * g];
      NT[x + y * N] += ((a0 + (b0 - a0) * tx) * (1 - ty) + (c0 + (d0 - c0) * tx) * ty) * amp;
    }
  };
  oct(8, 0.5); oct(32, 0.3); oct(128, 0.2);
  return NT;
}
const nt = (x, y) => NT[((y & 255) << 8) | (x & 255)];
let TRGB = null;
function terrRGB() { if (!TRGB) TRGB = G.TERRAIN.map(t => hexRgb(t.col)); return TRGB; }
function paintChunk(x, S, cx, cy) {
  noiseTex(); terrRGB();
  const CH = R.CH, RES = R.RES, Wp = CH * RES, img = x.createImageData(Wp, Wp), D = img.data, W = S.W, H = S.H;
  const OLc = [30, 26, 22];
  for (let ty0 = 0; ty0 < CH; ty0++) for (let tx0 = 0; tx0 < CH; tx0++) {
    const tx = cx * CH + tx0, ty = cy * CH + ty0;
    if (!G.inb(tx, ty)) { for (let py = 0; py < RES; py++) for (let px = 0; px < RES; px++) { const o = ((ty0 * RES + py) * Wp + tx0 * RES + px) * 4; D[o] = 12; D[o + 1] = 13; D[o + 2] = 16; D[o + 3] = 255; } continue; }
    const i = tx + ty * W, t = S.terrain[i], rk = S.rock[i];
    const nb = [ty > 0 ? i - W : -1, ty < H - 1 ? i + W : -1, tx > 0 ? i - 1 : -1, tx < W - 1 ? i + 1 : -1]; // 북 남 서 동
    const nT = nb.map(j => j < 0 ? t : S.terrain[j]), nR = nb.map(j => j < 0 ? 1 : S.rock[j]);
    const T = G.TERRAIN[t];
    if (rk) {
      const rc = hexRgb(G.ROCK[rk].col), top = [rc[0] * 0.82, rc[1] * 0.82, rc[2] * 0.84], face = [rc[0] * 0.55, rc[1] * 0.53, rc[2] * 0.52];
      for (let py = 0; py < RES; py++) for (let px = 0; px < RES; px++) {
        const wx = tx * RES + px, wy = ty * RES + py, fx = (px + 0.5) / RES, fy = (py + 0.5) / RES;
        const n1 = nt(wx >> 1, wy >> 1), n2 = nt(wx * 3 + 11, wy * 3 + 7);
        const j = 0.06 + n2 * 0.1;
        const n3 = nt(wx * 7 + 3, wy * 7 + 41);
        let c = top, f = 0.78 + n1 * 0.44 + (n2 - 0.5) * 0.16 + (n3 > 0.8 ? -0.12 : 0);
        const faceH = !nR[1] ? 0.3 : 0;
        if (faceH && fy > 1 - faceH) { c = face; f = 0.8 + (fy - (1 - faceH)) * 0.6 + (n2 - 0.5) * 0.2; if (fy < 1 - faceH + 0.05) c = OLc; }
        else if ((!nR[0] && fy < j) || (!nR[2] && fx < j) || (!nR[3] && fx > 1 - j) || (!nR[1] && fy > 1 - faceH - j && !faceH)) { c = OLc; f = 1; }
        const o = ((ty0 * RES + py) * Wp + tx0 * RES + px) * 4;
        D[o] = Math.min(255, c[0] * f); D[o + 1] = Math.min(255, c[1] * f); D[o + 2] = Math.min(255, c[2] * f); D[o + 3] = 255;
      }
      continue;
    }
    for (let py = 0; py < RES; py++) for (let px = 0; px < RES; px++) {
      const wx = tx * RES + px, wy = ty * RES + py, fx = (px + 0.5) / RES, fy = (py + 0.5) / RES;
      let tt = t;
      const nb2 = nt(wx * 2 + 91, wy * 2 + 33);
      let bestR = RANK[t];
      for (let d = 0; d < 4; d++) {
        const o2 = nT[d]; if (o2 === t || nR[d] || RANK[o2] <= bestR) continue;
        const dist = d === 0 ? fy : d === 1 ? 1 - fy : d === 2 ? fx : 1 - fx;
        if (dist < 0.42 * (0.25 + 0.75 * nb2)) { tt = o2; bestR = RANK[o2]; }
      }
      const c = TRGB[tt], tex = TEX[G.TERRAIN[tt].k] || [0.1, 0.06];
      const n1 = nt(wx >> 1, wy >> 1), n2 = nt(wx * 3 + 17, wy * 3 + 5);
      let f = 1 + (n1 - 0.5) * tex[0] * 2 + (n2 - 0.5) * tex[1] * 2;
      if (G.TERRAIN[tt].water) f += Math.sin((wx + wy * 0.6) * 0.18 + n1 * 6) * 0.025;
      // 절벽·벽 그림자(북쪽·서쪽에 바위)
      if (nR[0] && fy < 0.34) f *= 0.62 + fy * 1.1;
      if (nR[2] && fx < 0.2) f *= 0.78 + fx * 1.1;
      const o = ((ty0 * RES + py) * Wp + tx0 * RES + px) * 4;
      D[o] = Math.min(255, c[0] * f); D[o + 1] = Math.min(255, c[1] * f); D[o + 2] = Math.min(255, c[2] * f); D[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
}
function hexA(h, a) { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; }
function drawOre(x, S, i, px, py, s) {
  const rk = G.ROCK[S.rock[i]]; if (!rk.ore) return;
  for (let k = 0; k < 5; k++) {
    const ox = px + 4 + hash(i, 80 + k) * (s - 10), oy = py + 3 + hash(i, 90 + k) * (s * 0.62 - 9);
    x.fillStyle = '#1e1a16'; x.beginPath(); x.moveTo(ox - 1, oy + 4); x.lineTo(ox + 3, oy - 1); x.lineTo(ox + 7, oy + 4); x.lineTo(ox + 3, oy + 7); x.fill();
    x.fillStyle = rk.ore; x.beginPath(); x.moveTo(ox, oy + 4); x.lineTo(ox + 3, oy); x.lineTo(ox + 6, oy + 4); x.lineTo(ox + 3, oy + 6); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(ox + 2, oy + 1, 1.5, 1.5);
  }
}
function drawFloorTile(x, S, i, px, py, s) {
  const f = S.floor[i]; if (!f) return;
  x.drawImage(R.spr['floor_' + G.FLOOR[f].k], px, py, s, s);
}
function drawDecor(x, S, i, px, py, s) {
  const p = G.PLANT[S.plant[i]]; if (!p || !p.decor || S.floor[i]) return;
  const g = S.growth[i], hv = hash(i, 5);
  if (p.k === 'grass' && hash(i, 9) > 0.62) return;
  if (hash(i, 8) > 0.5) { x.save(); x.translate(px * 2 + s, 0); x.scale(-1, 1); drawDecorInner(x, S, i, px, py, s, p, g, hv); x.restore(); return; }
  drawDecorInner(x, S, i, px, py, s, p, g, hv);
}
function drawDecorInner(x, S, i, px, py, s, p, g, hv) {
  const sz = s * (p.k === 'grass' ? 0.5 + 0.4 * Math.min(1, g) * (0.75 + hv * 0.3) : 0.78);
  x.globalAlpha = G.season() === 3 ? 0.5 : p.k === 'grass' ? 0.8 : 1;
  const ox = (hv - 0.5) * (s - sz) * 0.8, oy = (hash(i, 6) - 0.5) * (s - sz) * 0.5;
  x.drawImage(R.spr['p_' + p.k], px + s / 2 - sz / 2 + ox, py + s - sz + Math.min(0, oy), sz, sz);
  x.globalAlpha = 1;
}
const tileSig = (S, i) => { const p = S.plant[i], d = p && G.PLANT[p].decor; return (S.terrain[i] << 20 | S.rock[i] << 16 | S.floor[i] << 12) + (d ? p * 4 + Math.min(3, Math.floor(S.growth[i] * 4)) : 0); };
function buildChunk(cx, cy) {
  const S = G.S, CH = R.CH, RES = R.RES;
  let c = R.chunks.get(cx + ',' + cy);
  if (!c) { c = { cv: mk(CH * RES, CH * RES, () => {}) }; R.chunks.set(cx + ',' + cy, c); }
  const x = c.cv.getContext('2d');
  paintChunk(x, S, cx, cy);
  for (let yy = 0; yy < CH; yy++) for (let xx = 0; xx < CH; xx++) {
    const tx = cx * CH + xx, ty = cy * CH + yy; if (!G.inb(tx, ty)) continue;
    const i = tx + ty * S.W, px = xx * RES, py = yy * RES;
    if (S.rock[i]) drawOre(x, S, i, px, py, RES);
    else { drawFloorTile(x, S, i, px, py, RES); drawDecor(x, S, i, px, py, RES); }
  }
  c.dirty = false; c.used = R.t;
  return c;
}
R.shadow = null;
R.onTileChange = function (i) {
  const S = G.S; if (!R.shadow) return;
  const v = tileSig(S, i);
  if (R.shadow[i] === v) return;
  R.shadow[i] = v;
  ovTile(i);
  const W = S.W, tx = i % W, ty = (i / W) | 0;
  for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const c = R.chunks.get(Math.floor((tx + dx) / R.CH) + ',' + Math.floor((ty + dy) / R.CH)); if (c) c.dirty = true;
  }
  R.ovDirty = true;
};
R.resetMap = function () {
  const S = G.S; R.chunks.clear();
  R.shadow = new Int32Array(S.W * S.H);
  for (let i = 0; i < R.shadow.length; i++) R.shadow[i] = tileSig(S, i);
  R.ovDirty = true; R.season = G.season();
  G.onTileChange = R.onTileChange;
};
const OV = 8;
function ovTile(i) {
  const S = G.S; if (!R.ov || R.ovDirty) return;
  const x = R.ov.getContext('2d'), tx = i % S.W, ty = (i / S.W) | 0;
  if (S.rock[i]) { const rk = G.ROCK[S.rock[i]]; x.fillStyle = shade(rk.col, (hash(i, 3) - 0.5) * 0.12); x.fillRect(tx * OV, ty * OV, OV, OV); if (ty + 1 < S.H && !S.rock[i + S.W]) { x.fillStyle = shade(rk.col, -0.38); x.fillRect(tx * OV, ty * OV + OV * 0.7, OV, OV * 0.3); } if (rk.ore) { x.fillStyle = rk.ore; x.fillRect(tx * OV + 2, ty * OV + 2, 3, 3); } return; }
  const T = G.TERRAIN[S.terrain[i]];
  const sm = (Math.sin(tx * 0.31 + ty * 0.17) + Math.sin(ty * 0.29 - tx * 0.11) + Math.sin((tx + ty) * 0.53 + 1.7)) / 3;
  x.fillStyle = S.floor[i] ? G.FLOOR[S.floor[i]].col : shade(T.col, sm * 0.05); x.fillRect(tx * OV, ty * OV, OV, OV);
  const p = G.PLANT[S.plant[i]];
  if (p && p.decor && !S.floor[i]) { x.fillStyle = shade(p.col, -0.1); x.globalAlpha = 0.5; x.fillRect(tx * OV + 2, ty * OV + 3, 4, 3); x.globalAlpha = 1; }
}
function overview() {
  const S = G.S;
  if (!R.ov || R.ov.width !== S.W * OV) { R.ov = mk(S.W * OV, S.H * OV, () => {}); R.ovDirty = true; }
  if (!R.ovDirty) return R.ov;
  R.ovDirty = false;
  for (let i = 0; i < S.W * S.H; i++) ovTile(i);
  return R.ov;
}

/* ───────────── 화면 ───────────── */
R.init = function (cv) {
  R.cv = cv; R.x = cv.getContext('2d');
  R.lc = document.createElement('canvas'); R.lx = R.lc.getContext('2d');
  R.resize(); R.buildSprites();
  window.addEventListener('resize', R.resize);
};
R.resize = function () {
  const d = Math.min(2, window.devicePixelRatio || 1); R.dpr = d;
  R.cv.width = Math.round(innerWidth * d); R.cv.height = Math.round(innerHeight * d);
  R.cv.style.width = innerWidth + 'px'; R.cv.style.height = innerHeight + 'px';
  R.lc.width = Math.ceil(R.cv.width / 2); R.lc.height = Math.ceil(R.cv.height / 2);
};
R.ts = () => 32 * R.cam.z * R.dpr;
R.toScreen = (wx, wy) => { const ts = R.ts(); return [(wx - R.cam.x) * ts + R.cv.width / 2, (wy - R.cam.y) * ts + R.cv.height / 2]; };
R.toWorld = (cx, cy) => { const ts = R.ts(); return [(cx * R.dpr - R.cv.width / 2) / ts + R.cam.x, (cy * R.dpr - R.cv.height / 2) / ts + R.cam.y]; };
R.tileAt = (cx, cy) => { const [wx, wy] = R.toWorld(cx, cy); const x = Math.floor(wx), y = Math.floor(wy); return G.inb(x, y) ? x + y * G.S.W : -1; };
R.clampCam = function () {
  const S = G.S; R.cam.z = G.clamp(R.cam.z, 0.15, 3.2);
  R.cam.x = G.clamp(R.cam.x, 0, S.W); R.cam.y = G.clamp(R.cam.y, 0, S.H);
};
R.center = function (i) { const S = G.S; R.cam.x = i % S.W + 0.5; R.cam.y = ((i / S.W) | 0) + 0.5; };

/* ───────────── 인물 ───────────── */
function drawPawn(x, p, sx, sy, ts, sel) { G.drawPawnArt(x, p, sx, sy, ts, sel); }

/* ───────────── 한 장면 ───────────── */
R.draw = function (ui) {
  const S = G.S, x = R.x, cw = R.cv.width, ch = R.cv.height, ts = R.ts(), W = S.W;
  R.t++;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#0c0d10'; x.fillRect(0, 0, cw, ch);
  const [wx0, wy0] = [R.cam.x - cw / 2 / ts, R.cam.y - ch / 2 / ts];
  const x0 = Math.max(0, Math.floor(wx0) - 1), y0 = Math.max(0, Math.floor(wy0) - 1);
  const x1 = Math.min(W - 1, Math.ceil(wx0 + cw / ts) + 1), y1 = Math.min(S.H - 1, Math.ceil(wy0 + ch / ts) + 2);
  const scr = (tx, ty) => [(tx - R.cam.x) * ts + cw / 2, (ty - R.cam.y) * ts + ch / 2];
  // 지형
  if (G.season() !== R.season) { R.season = G.season(); R.chunks.clear(); }
  if (ts < 20) {
    const [ox, oy] = scr(0, 0); x.drawImage(overview(), ox, oy, W * ts, S.H * ts);
  } else {
    const CH = R.CH, cs = CH * ts;
    for (let cy = Math.floor(y0 / CH); cy <= Math.floor(y1 / CH); cy++) for (let cx = Math.floor(x0 / CH); cx <= Math.floor(x1 / CH); cx++) {
      let c = R.chunks.get(cx + ',' + cy);
      if (!c || c.dirty) c = buildChunk(cx, cy);
      c.used = R.t;
      const [sx, sy] = scr(cx * CH, cy * CH);
      x.drawImage(c.cv, Math.floor(sx), Math.floor(sy), Math.ceil(cs) + 1, Math.ceil(cs) + 1);
    }
    if (R.chunks.size > 140) { const arr = [...R.chunks.entries()].sort((a, b) => a[1].used - b[1].used); for (let k = 0; k < arr.length - 120; k++) if (arr[k][1].used !== R.t) R.chunks.delete(arr[k][0]); }
  }
  // 눈
  if (S.snow > 0.02 && ts < 20) {
    const [ox, oy] = scr(0, 0); x.fillStyle = `rgba(240,244,250,${Math.min(0.8, S.snow * 0.75)})`; x.fillRect(ox, oy, W * ts, S.H * ts);
  } else if (S.snow > 0.02) {
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const i = tx + ty * W; if (S.rock[i] || S.floor[i] || (G.roofed ? G.roofed(i) : G.indoors(i))) continue;
      const wat = G.TERRAIN[S.terrain[i]].water;
      x.fillStyle = wat ? `rgba(200,225,240,${Math.min(0.75, S.snow * 0.9)})` : `rgba(240,244,250,${Math.min(0.88, S.snow * (0.75 + hash(i, 7) * 0.25))})`;
      const [sx, sy] = scr(tx, ty); x.fillRect(sx, sy, ts + 0.5, ts + 0.5);
    }
  }
  // 구역
  const showZones = ui.tool && (ui.tool.zone || ui.tool.k === 'zdel') || ui.zoneView;
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const i = tx + ty * W, z = S.zone[i]; if (!z) continue;
    const zz = S.zones.get(z); if (!zz) continue;
    const [sx, sy] = scr(tx, ty);
    const col = zz.type === 'stock' ? '240,200,90' : '130,220,100';
    x.fillStyle = `rgba(${col},${showZones ? 0.22 : 0.08})`; x.fillRect(sx, sy, ts, ts);
    x.strokeStyle = `rgba(${col},${showZones ? 0.7 : 0.35})`; x.lineWidth = Math.max(1, ts / 24);
    if (ty === 0 || S.zone[i - W] !== z) { x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + ts, sy); x.stroke(); }
    if (ty === S.H - 1 || S.zone[i + W] !== z) { x.beginPath(); x.moveTo(sx, sy + ts); x.lineTo(sx + ts, sy + ts); x.stroke(); }
    if (tx === 0 || S.zone[i - 1] !== z) { x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx, sy + ts); x.stroke(); }
    if (tx === W - 1 || S.zone[i + 1] !== z) { x.beginPath(); x.moveTo(sx + ts, sy); x.lineTo(sx + ts, sy + ts); x.stroke(); }
  }
  const lights = [];
  for (const f of R.UNDER) f(x, S, scr, ts, x0, y0, x1, y1, lights, ui);
  // 바닥 공사 청사진
  for (const b of S.blds.values()) {
    const d = G.BLD[b.t]; const tx = b.i % W, ty = (b.i / W) | 0;
    if (tx < x0 || tx > x1 || ty < y0 || ty > y1) { if (!b.bp && d.light && (!G.bldLit || G.bldLit(b))) lights.push([tx + 0.5, ty + 0.5, d.light, d]); continue; }
    if (d.layer === 'floor') { const [sx, sy] = scr(tx, ty); x.globalAlpha = 0.45; x.drawImage(R.spr['floor_' + G.FLOOR[d.floor].k], sx, sy, ts, ts); x.globalAlpha = 1; x.fillStyle = 'rgba(90,150,255,0.25)'; x.fillRect(sx, sy, ts, ts); }
  }
  // 그림자(벽·막는 건물·나무)
  x.fillStyle = 'rgba(0,0,0,0.2)';
  for (const b of S.blds.values()) {
    if (b.bp) continue; const d = G.BLD[b.t]; if (!(d.wall || d.block)) continue;
    const tx = b.i % W, ty = (b.i / W) | 0; if (tx < x0 - 1 || tx > x1 || ty < y0 - 1 || ty > y1) continue;
    const [sx, sy] = scr(tx, ty); x.fillRect(sx + ts * 0.18, sy + ts * 0.3, ts, ts * 0.9);
  }
  // 물건
  for (const [i, it] of S.items) {
    const tx = i % W, ty = (i / W) | 0; if (tx < x0 || tx > x1 || ty < y0 || ty > y1) continue;
    const [sx, sy] = scr(tx, ty); const s = R.spr['i_' + it.t]; if (s) x.drawImage(s, sx, sy, ts, ts);
    if (it.n > 1 && ts >= 22) { x.font = `600 ${Math.round(ts * 0.3)}px EmberGlyph, sans-serif`; x.textAlign = 'right'; x.fillStyle = 'rgba(0,0,0,0.7)'; x.fillText(it.n, sx + ts - 1, sy + ts - 1); x.fillStyle = '#fff'; x.fillText(it.n, sx + ts - 2, sy + ts - 2); }
    if (it.rot > 0.6 && ts >= 16) { x.fillStyle = 'rgba(120,160,60,0.35)'; x.fillRect(sx, sy + ts * 0.8, ts * Math.min(1, it.rot), ts * 0.08); }
  }
  for (const f of R.MID) f(x, S, scr, ts, x0, y0, x1, y1, lights, ui);
  // 식물·건물·인물을 y 순서로
  const draws = [];
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const i = tx + ty * W, pk = S.plant[i]; if (!pk || G.PLANT[pk].decor) continue;
    if (ts < 20 && !G.PLANT[pk].tree && !G.PLANT[pk].crop) continue;
    draws.push([ty + 0.98, 0, i]);
  }
  for (const b of S.blds.values()) {
    const d = G.BLD[b.t]; if (d.layer === 'floor') continue;
    const tx = b.i % W, ty = (b.i / W) | 0; if (tx < x0 - 1 || tx > x1 + 1 || ty < y0 || ty > y1 + 2) continue;
    draws.push([ty + (d.wall ? 0.995 : d.door ? 0.5 : 0.4), 1, b]);
    if (!b.bp && d.light && (!G.bldLit || G.bldLit(b))) lights.push([tx + 0.5, ty + 0.5, d.light, d]);
  }
  for (const p of S.pawns) {
    if (p.dead || p.x < x0 - 2 || p.x > x1 + 2 || p.y < y0 - 2 || p.y > y1 + 2) continue;
    draws.push([p.y + 0.9 + (p.down ? -0.3 : 0), 2, p]);
  }
  draws.sort((a, b) => a[0] - b[0]);
  const selSet = new Set(ui.sel.filter(s => s.pawn).map(s => s.pawn));
  for (const [, k, o] of draws) {
    if (k === 0) drawPlant(x, S, o, scr, ts);
    else if (k === 1) drawBld(x, S, o, scr, ts);
    else { const [sx, sy] = scr(o.x + 0.5, o.y + 0.5); drawPawn(x, o, sx, sy, ts, selSet.has(o.id)); }
  }
  // 투사체
  for (const pr of S.proj) {
    const [sx, sy] = scr(pr.x + 0.5, pr.y + 0.5), dx = pr.tx - pr.x, dy = pr.ty - pr.y, d = Math.hypot(dx, dy) || 1;
    if (pr.kind === 'fire' || pr.kind === 'breath') { const r = ts * (pr.kind === 'breath' ? 0.3 : 0.16); x.fillStyle = 'rgba(255,120,40,0.4)'; x.beginPath(); x.arc(sx, sy, r * 1.8, 0, 7); x.fill(); x.fillStyle = '#ffd070'; x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill(); lights.push([pr.x + 0.5, pr.y + 0.5, 2.5]); }
    else { x.strokeStyle = pr.kind === 'bolt' ? '#d8d0c0' : '#e8dcc0'; x.lineWidth = Math.max(1, ts / 22); x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - dx / d * ts * 0.45, sy - dy / d * ts * 0.45); x.stroke(); }
  }
  // 지정 표시
  if (ts >= 10) for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const i = tx + ty * W, dg = S.desig[i]; if (!dg) continue;
    const [sx, sy] = scr(tx, ty);
    const ic = dg & 2 ? '◆' : dg & 8 ? '✖' : dg & 4 ? '✋' : '♣';
    x.font = `${Math.round(ts * 0.42)}px EmberGlyph, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.arc(sx + ts / 2, sy + ts / 2, ts * 0.27, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.fillText(ic, sx + ts / 2, sy + ts / 2 + 1);
  }
  x.textBaseline = 'alphabetic';
  // 진행 막대·이름표·상태
  for (const p of S.pawns) {
    if (p.dead) continue;
    const [sx, sy] = scr(p.x + 0.5, p.y + 0.5);
    if (sx < -ts || sy < -ts || sx > cw + ts || sy > ch + ts) continue;
    const K = G.KINDS[p.kind], sz = K.size || 1;
    if (p.working != null && p.job) {
      const pr = jobProgress(p);
      if (pr != null) { const wi = p.working, [bx, by] = scr(wi % W, (wi / W) | 0); bar(x, bx + ts * 0.1, by - ts * 0.12, ts * 0.8, Math.max(2, ts * 0.08), pr, '#e8c860'); }
    }
    const dmg = G.dmgSum(p);
    if (dmg > 0 && (p.fac !== 'col' || dmg > 1)) bar(x, sx - ts * 0.4, sy - ts * (0.85 * sz + 0.1), ts * 0.8, Math.max(2, ts * 0.07), 1 - dmg / G.maxHP(p), p.fac === 'col' ? '#7ad88a' : '#e86a5a');
    if (p.job && p.job.lying && !p.down && R.t % 90 < 60) { x.font = `600 ${Math.round(ts * 0.35)}px EmberGlyph, sans-serif`; x.fillStyle = 'rgba(230,240,255,0.85)'; x.fillText('z', sx + ts * 0.3, sy - ts * 0.5 - (R.t % 90) / 90 * ts * 0.3); }
    if (p.fac === 'col' && ts >= 20) {
      const nm = p.name.split(' ')[0];
      x.font = `600 ${Math.max(10, Math.round(ts * 0.3))}px EmberGlyph, "IBM Plex Sans KR", sans-serif`; x.textAlign = 'center';
      const tw = x.measureText(nm).width + 8, ty = sy + ts * 0.62;
      x.fillStyle = p.drafted ? 'rgba(150,30,30,0.8)' : p.mental ? 'rgba(120,60,140,0.85)' : 'rgba(10,12,16,0.62)';
      rr(x, sx - tw / 2, ty - ts * 0.27, tw, ts * 0.36, 4); x.fill();
      x.fillStyle = p.down ? '#ff9a8a' : '#f2ecd8'; x.fillText(nm, sx, ty);
    }
    if (p.mental && R.t % 60 < 40) { x.font = `${Math.round(ts * 0.4)}px EmberGlyph, sans-serif`; x.textAlign = 'center'; glyph(x, (G.MENTAL[p.mental.k] || {}).icon || '✺', sx, sy - ts * 0.95, ts); }
    if (S.tameSet && S.tameSet[p.id]) { x.strokeStyle = '#8af08a'; x.lineWidth = Math.max(1.5, ts / 16); x.setLineDash([ts / 10, ts / 12]); x.beginPath(); x.arc(sx, sy - ts * 0.1, ts * 0.45, 0, 7); x.stroke(); x.setLineDash([]); }
    if (S.capSet && S.capSet[p.id]) { x.font = `${Math.round(ts * 0.36)}px EmberGlyph, sans-serif`; x.textAlign = 'center'; glyph(x, '⚯', sx, sy - ts * 0.75, ts); }
    if (p.fac === 'prisoner' && ts >= 20) { x.font = `600 ${Math.max(10, Math.round(ts * 0.28))}px EmberGlyph, "IBM Plex Sans KR", sans-serif`; x.textAlign = 'center'; x.fillStyle = 'rgba(10,12,16,0.62)'; const tw = x.measureText('죄수').width + 8; rr(x, sx - tw / 2, sy + ts * 0.62 - ts * 0.27, tw, ts * 0.36, 4); x.fill(); x.fillStyle = '#ffb060'; x.fillText('죄수', sx, sy + ts * 0.62); }
    if (p.fac === 'pet' && p.pname && ts >= 22) { x.font = `${Math.max(9, Math.round(ts * 0.26))}px EmberGlyph, "IBM Plex Sans KR", sans-serif`; x.textAlign = 'center'; x.fillStyle = 'rgba(10,12,16,0.55)'; const tw = x.measureText(p.pname).width + 8; rr(x, sx - tw / 2, sy + ts * 0.5 - ts * 0.24, tw, ts * 0.32, 4); x.fill(); x.fillStyle = '#b8f0b0'; x.fillText(p.pname, sx, sy + ts * 0.5); }
    if (S.huntSet && S.huntSet[p.id]) { x.strokeStyle = '#ff7a5a'; x.lineWidth = Math.max(1.5, ts / 16); x.beginPath(); x.arc(sx, sy - ts * 0.1, ts * 0.42, 0, 7); x.moveTo(sx - ts * 0.55, sy - ts * 0.1); x.lineTo(sx - ts * 0.25, sy - ts * 0.1); x.moveTo(sx + ts * 0.25, sy - ts * 0.1); x.lineTo(sx + ts * 0.55, sy - ts * 0.1); x.stroke(); }
  }
  // 효과
  for (const f of C.fx) {
    f.t++;
    const a = 1 - f.t / f.life;
    if (f.k === 'text') { const [sx, sy] = scr(f.x + 0.5, f.y + 0.5 - f.t * 0.015); x.globalAlpha = Math.max(0, a); x.font = `700 ${Math.max(10, Math.round(ts * 0.32))}px EmberGlyph, sans-serif`; x.textAlign = 'center'; x.fillStyle = '#000'; x.fillText(f.text, sx + 1, sy + 1); x.fillStyle = f.col; x.fillText(f.text, sx, sy); x.globalAlpha = 1; }
    else if (f.k === 'burst') { const [sx, sy] = scr(f.x + 0.5, f.y + 0.5); x.globalAlpha = Math.max(0, a); x.strokeStyle = f.col; x.lineWidth = ts * 0.08; x.beginPath(); x.arc(sx, sy, ts * (0.2 + f.t / f.life * 0.8), 0, 7); x.stroke(); x.globalAlpha = 1; lights.push([f.x + 0.5, f.y + 0.5, 3 * a]); }
    else if (f.k === 'bolt') { const [ax, ay] = scr(f.x1 + 0.5, f.y1 + 0.5), [bx, by] = scr(f.x2 + 0.5, f.y2 + 0.5); x.globalAlpha = Math.max(0, a); x.strokeStyle = f.col; x.lineWidth = ts * 0.07; x.beginPath(); x.moveTo(ax, ay); for (let k = 1; k < 6; k++) { const t = k / 6; x.lineTo(ax + (bx - ax) * t + (Math.random() - 0.5) * ts * 0.4, ay + (by - ay) * t + (Math.random() - 0.5) * ts * 0.4); } x.lineTo(bx, by); x.stroke(); x.globalAlpha = 1; lights.push([(f.x1 + f.x2) / 2 + 0.5, (f.y1 + f.y2) / 2 + 0.5, 3 * a]); }
  }
  C.fx = C.fx.filter(f => f.t < f.life);
  for (const f of R.OVER) f(x, S, scr, ts, x0, y0, x1, y1, lights, ui);
  // 밤·불빛
  drawNight(x, S, lights, scr, ts, cw, ch);
  drawWeather(x, S, cw, ch, ts);
  // 도구 표시
  if (ui.drawOverlay) ui.drawOverlay(x, scr, ts);
};
function bar(x, X, Y, w, h, f, col) { x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(X - 1, Y - 1, w + 2, h + 2); x.fillStyle = col; x.fillRect(X, Y, w * G.clamp(f, 0, 1), h); }
function jobProgress(p) {
  const j = p.job, S = G.S;
  if (j.type === 'build') { const b = S.blds.get(j.b); return b && b.bp ? b.work / G.BLD[b.t].work : null; }
  if (j.type === 'mine') return S.rock[j.i] ? (j.w || 0) / G.ROCK[S.rock[j.i]].work : null;
  if (j.type === 'cut') { const pd = G.PLANT[S.plant[j.i]]; return pd ? (j.w || 0) / (j.act === 'clear' && !pd.tree ? pd.work * 0.4 : pd.work) : null; }
  if (j.type === 'bill' && j.s === 3) { const b = S.blds.get(j.b); const bill = b && b.bills.find(x => x.id === j.bill); return bill ? (j.w || 0) / G.RECIPE[bill.r].work : null; }
  if (j.type === 'research') { const k = S.research.cur; return k ? (S.research.prog[k] || 0) / G.RESEARCH[k].cost : null; }
  if (j.type === 'tend') return (j.w || 0) / 100;
  if (j.type === 'sow') return (j.w || 0) / 45;
  if (j.type === 'decon') return null;
  return null;
}
function drawPlant(x, S, i, scr, ts) {
  const W = S.W, tx = i % W, ty = (i / W) | 0, p = G.PLANT[S.plant[i]], g = S.growth[i];
  const [sx, sy] = scr(tx, ty);
  if (p.tree) {
    const s = ts * (0.45 + 0.85 * Math.min(1, g)), w = s * 1.5, h = s * 2;
    const sway = Math.sin(R.t * 0.02 + i) * ts * 0.01;
    let spr = R.spr['p_' + p.k];
    if (G.season() === 3 && !p.evergreen) { x.globalAlpha = 0.85; }
    x.drawImage(spr, sx + ts / 2 - w / 2 + sway, sy + ts - h * 0.92, w, h);
    x.globalAlpha = 1;
    if (G.season() === 2 && !p.evergreen) { x.fillStyle = 'rgba(210,120,30,0.28)'; x.beginPath(); x.arc(sx + ts / 2, sy + ts - h * 0.55, w * 0.33, 0, 7); x.fill(); }
    if (G.S.snow > 0.3) { x.fillStyle = `rgba(245,248,255,${(G.S.snow - 0.3) * 0.8})`; x.beginPath(); x.arc(sx + ts / 2, sy + ts - h * 0.68, w * 0.22, Math.PI, 0); x.fill(); }
    return;
  }
  const hv = hash(i, 5);
  const s = ts * (p.decor ? (p.k === 'grass' ? 0.45 + 0.45 * Math.min(1, g) * (0.7 + hv * 0.4) : 0.8) : 0.35 + 0.65 * Math.min(1, g));
  const spr = p.k === 'berry' && g >= 1 ? R.spr.berryRipe : R.spr['p_' + p.k];
  if (G.season() === 3 && p.decor) x.globalAlpha = 0.55;
  else if (p.k === 'grass') x.globalAlpha = 0.8;
  const ox = p.decor ? (hv - 0.5) * ts * 0.4 : 0, oy = p.decor ? (hash(i, 6) - 0.5) * ts * 0.3 : 0;
  x.drawImage(spr, sx + ts / 2 - s / 2 + ox, sy + ts - s + oy, s, s);
  x.globalAlpha = 1;
  if (p.crop && g >= 1) { x.fillStyle = 'rgba(255,230,120,0.9)'; x.beginPath(); x.arc(sx + ts * 0.85, sy + ts * 0.15, ts * 0.07, 0, 7); x.fill(); }
}
function drawBld(x, S, b, scr, ts) {
  const W = S.W, d = G.BLD[b.t], tx = b.i % W, ty = (b.i / W) | 0;
  const [sx, sy] = scr(tx, ty);
  let spr;
  if (d.wall && !b.bp) { drawWall(x, S, b, sx, sy, ts); return; }
  if (d.wall) spr = R.bs('w_', b);
  else if (d.door) { const open = S.pawns.some(p => !p.dead && G.ptile(p) === b.i); spr = R.spr[(open ? 'do_' : 'd_') + b.t]; }
  else if (d.grave && b.corpse) spr = R.spr.graveFull;
  else spr = R.bs('b_', b);
  if (b.bp) {
    x.globalAlpha = 0.42; if (spr) x.drawImage(spr, sx, sy, ts, ts); x.globalAlpha = 1;
    x.fillStyle = 'rgba(80,140,255,0.28)'; x.fillRect(sx + 1, sy + 1, ts - 2, ts - 2);
    x.strokeStyle = 'rgba(140,190,255,0.8)'; x.lineWidth = Math.max(1, ts / 28); x.setLineDash([ts / 8, ts / 10]); x.strokeRect(sx + 1.5, sy + 1.5, ts - 3, ts - 3); x.setLineDash([]);
    const need = G.bpNeeds(b); if (Object.keys(need).length && ts >= 18) { x.fillStyle = 'rgba(255,255,255,0.85)'; x.font = `${Math.round(ts * 0.28)}px EmberGlyph, sans-serif`; x.textAlign = 'center'; x.fillText('…', sx + ts / 2, sy + ts / 2); }
    return;
  }
  if (d.beacon) {
    const h = ts * 2.6;
    x.drawImage(spr, sx - ts * 0.15, sy + ts - h, ts * 1.3, h);
    if (S.beacon && S.beacon.lit) flame(x, sx + ts / 2, sy + ts - h + ts * 0.1, ts * 0.9);
    return;
  }
  if (d.trap && !b.armed) x.globalAlpha = 0.45;
  if (spr) x.drawImage(spr, sx, sy, ts, ts);
  x.globalAlpha = 1;
  const lit = !G.bldLit || G.bldLit(b);
  if (!lit) { /* 연료가 떨어져 꺼짐 */ }
  else if (b.t === 'campfire') flame(x, sx + ts / 2, sy + ts * 0.58, ts * 0.42);
  else if (b.t === 'torch') flame(x, sx + ts / 2, sy + ts * 0.36, ts * 0.22);
  else if (b.t === 'fireplace' || b.t === 'hearth') flame(x, sx + ts / 2, sy + ts * 0.78, ts * 0.28);
  else if (b.t === 'smithy') flame(x, sx + ts * 0.3, sy + ts * 0.42, ts * 0.18);
  else if (b.t === 'ward' && b.cd > 40) { x.fillStyle = `rgba(150,220,255,${0.3 + Math.sin(R.t * 0.3) * 0.15})`; x.beginPath(); x.arc(sx + ts / 2, sy + ts * 0.35, ts * 0.3, 0, 7); x.fill(); }
  if (b.hp < G.maxHp(b) && ts >= 14 && S.tick - (b.hitT || -1e9) < G.DAY) bar(x, sx + ts * 0.1, sy - ts * 0.08, ts * 0.8, Math.max(2, ts * 0.06), b.hp / G.maxHp(b), '#d8b060');
}
function drawWall(x, S, b, sx, sy, ts) {
  const W = S.W, i = b.i, tx = i % W, ty = (i / W) | 0;
  const con = j => { const o = G.bldAt(j); if (!o || o.bp) return false; const d = G.BLD[o.t]; return !!(d.wall || d.door); };
  const n = ty > 0 && con(i - W), so = ty < S.H - 1 && con(i + W), w = tx > 0 && con(i - 1), e = tx < W - 1 && con(i + 1);
  const fh = so ? 0 : ts * 0.3;
  x.drawImage(R.bs('wt_', b), sx, sy, ts + 0.5, ts - fh + 0.5);
  if (fh) x.drawImage(R.bs('wf_', b), sx, sy + ts - fh, ts + 0.5, fh + 0.5);
  const bv = Math.max(1, ts * 0.07);
  x.fillStyle = 'rgba(255,255,255,0.16)'; if (!n) x.fillRect(sx, sy, ts, bv); if (!w) x.fillRect(sx, sy, bv, ts - fh);
  x.fillStyle = 'rgba(0,0,0,0.16)'; if (!e) x.fillRect(sx + ts - bv, sy, bv, ts - fh);
  x.strokeStyle = '#1b130d'; x.lineWidth = Math.max(1.6, ts / 15); x.beginPath();
  if (!n) { x.moveTo(sx, sy); x.lineTo(sx + ts, sy); }
  if (!w) { x.moveTo(sx, sy); x.lineTo(sx, sy + ts); }
  if (!e) { x.moveTo(sx + ts, sy); x.lineTo(sx + ts, sy + ts); }
  if (fh) { x.moveTo(sx, sy + ts - fh); x.lineTo(sx + ts, sy + ts - fh); x.moveTo(sx, sy + ts); x.lineTo(sx + ts, sy + ts); }
  x.stroke();
  if (b.hp < G.maxHp(b) * 0.98 && ts >= 14 && S.tick - (b.hitT || -1e9) < G.DAY) bar(x, sx + ts * 0.1, sy - ts * 0.08, ts * 0.8, Math.max(2, ts * 0.06), b.hp / G.maxHp(b), '#d8b060');
}
function flame(x, cx, cy, s) {
  const t = R.t * 0.25, f = 1 + Math.sin(t) * 0.08 + Math.sin(t * 2.3) * 0.05;
  x.fillStyle = 'rgba(255,140,40,0.35)'; x.beginPath(); x.arc(cx, cy - s * 0.2, s * 0.75 * f, 0, 7); x.fill();
  x.fillStyle = '#ff8a2a'; x.beginPath(); x.moveTo(cx - s * 0.35, cy); x.quadraticCurveTo(cx - s * 0.3, cy - s * 0.6, cx, cy - s * f); x.quadraticCurveTo(cx + s * 0.3, cy - s * 0.6, cx + s * 0.35, cy); x.closePath(); x.fill();
  x.fillStyle = '#ffd860'; x.beginPath(); x.moveTo(cx - s * 0.16, cy); x.quadraticCurveTo(cx - s * 0.12, cy - s * 0.35, cx, cy - s * 0.6 * f); x.quadraticCurveTo(cx + s * 0.12, cy - s * 0.35, cx + s * 0.16, cy); x.closePath(); x.fill();
}
function drawNight(x, S, lights, scr, ts, cw, ch) {
  const day = G.daylight();
  const ecl = S.eclipse && S.eclipse > S.tick;
  let a = (1 - day) * 0.5; if (ecl) a = Math.max(a, 0.62);
  if (S.weather.k === 'storm' || S.weather.k === 'rain') a = Math.max(a, 0.12);
  if (a < 0.02) return;
  const L = R.lx, lw = R.lc.width, lh = R.lc.height, k = lw / cw;
  L.globalCompositeOperation = 'source-over';
  L.clearRect(0, 0, lw, lh);
  L.fillStyle = ecl ? `rgba(30,6,30,${a})` : `rgba(8,12,34,${a})`; L.fillRect(0, 0, lw, lh);
  L.globalCompositeOperation = 'destination-out';
  for (const [wx, wy, r] of lights) {
    const [sx, sy] = scr(wx, wy); const rad = r * ts * k * (1 + Math.sin(R.t * 0.2 + wx) * 0.03);
    if (sx * k < -rad || sy * k < -rad || sx * k > lw + rad || sy * k > lh + rad) continue;
    const g = L.createRadialGradient(sx * k, sy * k, 0, sx * k, sy * k, rad);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    L.fillStyle = g; L.beginPath(); L.arc(sx * k, sy * k, rad, 0, 7); L.fill();
  }
  L.globalCompositeOperation = 'source-over';
  x.drawImage(R.lc, 0, 0, cw, ch);
  // 불빛의 따뜻한 색
  if (a > 0.15) {
    x.globalCompositeOperation = 'lighter';
    for (const [wx, wy, r] of lights) {
      const [sx, sy] = scr(wx, wy), rad = r * ts * 0.7;
      if (sx < -rad || sy < -rad || sx > cw + rad || sy > ch + rad) continue;
      const g = x.createRadialGradient(sx, sy, 0, sx, sy, rad); g.addColorStop(0, `rgba(255,150,60,${0.16 * a})`); g.addColorStop(1, 'rgba(255,150,60,0)');
      x.fillStyle = g; x.beginPath(); x.arc(sx, sy, rad, 0, 7); x.fill();
    }
    x.globalCompositeOperation = 'source-over';
  }
}
const drops = [];
function drawWeather(x, S, cw, ch, ts) {
  const k = S.weather.k;
  if (k === 'fog') { x.fillStyle = 'rgba(200,205,210,0.22)'; x.fillRect(0, 0, cw, ch); return; }
  if (k === 'drystorm' && Math.random() < 0.006) R.flash = 6;
  if (k !== 'rain' && k !== 'storm' && k !== 'snow') { drops.length = 0; if (R.flash > 0) { x.fillStyle = `rgba(230,235,255,${R.flash * 0.05})`; x.fillRect(0, 0, cw, ch); R.flash--; } return; }
  const n = k === 'storm' ? 260 : k === 'rain' ? 150 : 140;
  while (drops.length < n) drops.push({ x: Math.random() * cw, y: Math.random() * ch, v: 0.6 + Math.random() * 0.6 });
  drops.length = n;
  const snow = k === 'snow';
  x.strokeStyle = 'rgba(190,210,235,0.45)'; x.fillStyle = 'rgba(250,252,255,0.85)'; x.lineWidth = R.dpr;
  x.beginPath();
  for (const d of drops) {
    if (snow) { d.y += d.v * 2 * R.dpr; d.x += Math.sin((R.t + d.v * 100) * 0.03) * R.dpr; x.moveTo(d.x, d.y); x.arc(d.x, d.y, 1.6 * R.dpr * d.v, 0, 7); }
    else { d.y += d.v * 18 * R.dpr; d.x -= d.v * 4 * R.dpr; x.moveTo(d.x, d.y); x.lineTo(d.x + 3 * R.dpr, d.y - 12 * R.dpr); }
    if (d.y > ch) { d.y = -10; d.x = Math.random() * cw; } if (d.x < -10) d.x = cw;
  }
  if (snow) x.fill(); else x.stroke();
  if (k === 'storm' && Math.random() < 0.004) R.flash = 6;
  if (R.flash > 0) { x.fillStyle = `rgba(230,235,255,${R.flash * 0.05})`; x.fillRect(0, 0, cw, ch); R.flash--; }
}
R.drawPawnAt = drawPawn;
})();
