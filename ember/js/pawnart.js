/* 변경의 불씨 — 인물·동물 그림(2판)
   위에서 내려다본 큰 머리 인물: 굵은 외곽선, 네 방향(남·북·동·서), 몸통(옷) → 머리 → 머리카락/투구 → 무기 순서로 겹친다.
   동물도 외곽선과 종마다 다른 특징(뿔·귀·혹·털)을 갖는다. 모든 그림은 64단위(=한 칸) 공간에서 그린다. */
(function () {
'use strict';
const G = globalThis.G;
const OL = '#1b130d';

function shade(h, f) { return G.R.shade(h, f); }
function path(x, fn, fill, lw) { x.beginPath(); fn(); x.fillStyle = fill; x.fill(); x.lineWidth = lw || 2.6; x.strokeStyle = OL; x.stroke(); }
function circle(x, cx, cy, r, fill, lw) { path(x, () => x.arc(cx, cy, r, 0, Math.PI * 2), fill, lw); }
function ellipse(x, cx, cy, rx, ry, fill, lw, rot) { path(x, () => x.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2), fill, lw); }
function rrect(x, X, Y, W, H, r, fill, lw) { path(x, () => { x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }, fill, lw); }

/* 방향: 움직임으로 정한다(움직이지 않으면 마지막 방향) */
function facing(p) {
  if (p.down) return 'S';
  if (p.path && p.pi < p.path.length) {
    const n = p.path[p.pi], W = G.S.W, dx = n % W - p.x, dy = ((n / W) | 0) - p.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.02) p.face = Math.abs(dy) > Math.abs(dx) * 1.2 ? (dy < 0 ? 'N' : 'S') : (dx > 0 ? 'E' : 'W');
  } else if (p.working != null) {
    const W = G.S.W, dx = p.working % W - p.x, dy = ((p.working / W) | 0) - p.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.3) p.face = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 'N' : 'S') : (dx > 0 ? 'E' : 'W');
  }
  return p.face || (p.dir < 0 ? 'W' : 'S');
}

function weapon(x, k, f, swing, side) {
  const W = G.WEAPON[k]; if (!W) return;
  x.save();
  const hx = f === 'E' ? 12 : f === 'W' ? -12 : side * 15, hy = 4;
  x.translate(hx, hy);
  if (f === 'W') x.scale(-1, 1);
  x.rotate(W.melee ? -0.5 + swing * 1.5 : 0.15);
  x.lineCap = 'round';
  const stroke = (lw, col, x0, y0, x1, y1) => { x.lineWidth = lw + 2.6; x.strokeStyle = OL; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.lineWidth = lw; x.strokeStyle = col; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  if (W.melee) {
    const len = { spear: 36, halberd: 38, dagger: 13, rapier: 28 }[k] || 24;
    if (k === 'spear' || k === 'halberd') stroke(3, '#6a4a2a', 0, 10, 0, -len + 6);
    else stroke(3, '#5a3a22', 0, 6, 0, 0);
    if (k === 'club') stroke(7, W.col, 0, 0, 0, -20);
    else if (k === 'mace') { stroke(3, '#5a3a22', 0, 0, 0, -16); circle(x, 0, -19, 5.5, W.col, 2); }
    else if (k === 'axe') { stroke(3, '#5a3a22', 0, 0, 0, -22); path(x, () => { x.moveTo(0, -22); x.quadraticCurveTo(13, -21, 12, -9); x.lineTo(0, -13); x.closePath(); }, W.col, 2); }
    else if (k === 'halberd') path(x, () => { x.moveTo(0, -len); x.lineTo(4, -len + 10); x.lineTo(11, -len + 14); x.lineTo(2, -len + 18); x.closePath(); }, W.col, 2);
    else if (k === 'spear') path(x, () => { x.moveTo(0, -len - 4); x.lineTo(4, -len + 6); x.lineTo(-4, -len + 6); x.closePath(); }, W.col, 2);
    else { stroke(5, '#8a6a30', -5, 0, 5, 0); stroke(k === 'rapier' ? 2 : 3.5, W.col, 0, 0, 0, -len); }
  } else if (W.magic) {
    stroke(3, '#6a4a2a', 0, 12, 0, -24);
    x.globalAlpha = 0.45; circle(x, 0, -28, 8, W.col, 0.1); x.globalAlpha = 1; circle(x, 0, -28, 4.5, W.col, 2);
  } else {
    x.lineWidth = 5.4; x.strokeStyle = OL; x.beginPath(); x.arc(-6, -4, 15, -1.15, 1.15); x.stroke();
    x.lineWidth = 2.8; x.strokeStyle = W.col; x.beginPath(); x.arc(-6, -4, 15, -1.15, 1.15); x.stroke();
    x.lineWidth = 1; x.strokeStyle = '#e8e0c8'; x.beginPath(); x.moveTo(-6 + Math.cos(-1.15) * 15, -4 + Math.sin(-1.15) * 15); x.lineTo(-6 + Math.cos(1.15) * 15, -4 + Math.sin(1.15) * 15); x.stroke();
    if (k === 'crossbow') rrect(x, -4, -6, 18, 5, 2, '#5a4030', 2);
  }
  x.restore();
}

function hair(x, L, f, bob, kind) {
  const c = L.hair, y = -17 + bob;
  if (kind === 'skeleton' || kind === 'orc' || kind === 'goblin') return;
  if (f === 'N') { circle(x, 0, y - 1, 14.5, c); if (L.hs === 2) circle(x, 0, y - 10, 5, c, 2); if (L.hs === 1) rrect(x, -12, y, 24, 14, 6, c, 2); return; }
  path(x, () => { x.arc(0, y - 1, 14.6, Math.PI * 1.02, Math.PI * 1.98); if (f === 'S') { x.lineTo(10, y - 5); x.quadraticCurveTo(0, y - 1, -10, y - 5); } else { x.lineTo(f === 'E' ? -4 : 12, y - 3); x.lineTo(f === 'E' ? -13 : 4, y - 3); } x.closePath(); }, c, 2);
  if (L.hs === 1) { rrect(x, f === 'E' ? -15 : f === 'W' ? 6 : -15, y - 4, 9, 18, 4, c, 2); if (f === 'S') rrect(x, 6, y - 4, 9, 18, 4, c, 2); }
  if (L.hs === 2) circle(x, f === 'E' ? -11 : f === 'W' ? 11 : 0, y - 12, 5, c, 2);
  if (L.hs === 3) path(x, () => { x.moveTo(f === 'W' ? 10 : -10, y - 4); x.quadraticCurveTo(f === 'W' ? 22 : -22, y + 2, f === 'W' ? 15 : -15, y + 12); x.lineTo(f === 'W' ? 9 : -9, y + 2); x.closePath(); }, c, 2);
}
function helmet(x, k, f, bob) {
  const H = G.HELM[k]; if (!H) return;
  const y = -17 + bob, c = H.col;
  switch (k) {
    case 'lhat': path(x, () => { x.ellipse(0, y - 6, 18, 6, 0, 0, Math.PI * 2); }, shade(c, -0.1), 2); path(x, () => { x.arc(0, y - 7, 11, Math.PI, 0); x.closePath(); }, c, 2); break;
    case 'furhat': circle(x, 0, y - 6, 14, c, 2.4); path(x, () => { x.ellipse(0, y + 1, 16, 5, 0, 0, Math.PI * 2); }, shade(c, 0.35), 2); break;
    case 'ironhelm': path(x, () => { x.arc(0, y - 1, 15.2, Math.PI * 1.0, Math.PI * 2); x.lineTo(15.2, y + 2); x.lineTo(-15.2, y + 2); x.closePath(); }, c, 2.4); if (f === 'S') rrect(x, -1.6, y - 2, 3.2, 12, 1, shade(c, -0.15), 1.6); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(-9, y - 12, 5, 3); break;
    case 'greathelm': rrect(x, -14.5, y - 15, 29, 28, 7, c, 2.4); if (f !== 'N') { x.fillStyle = OL; x.fillRect(f === 'E' ? 0 : f === 'W' ? -12 : -10, y - 3, f === 'S' ? 20 : 12, 3); } x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(-10, y - 12, 4, 10); break;
    case 'wizhat': path(x, () => { x.ellipse(0, y - 5, 19, 5.5, 0, 0, Math.PI * 2); }, shade(c, -0.15), 2); path(x, () => { x.moveTo(-11, y - 6); x.quadraticCurveTo(2, y - 22, 9, y - 34); x.quadraticCurveTo(6, y - 18, 11, y - 6); x.closePath(); }, c, 2); circle(x, 9, y - 33, 2.5, '#e8d060', 1.4); break;
    case 'hood': path(x, () => { x.arc(0, y, 16, Math.PI * 0.95, Math.PI * 2.05); x.lineTo(13, y + 10); x.lineTo(-13, y + 10); x.closePath(); }, c, 2.4); if (f !== 'N') { x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(f === 'E' ? 4 : f === 'W' ? -4 : 0, y + 1, 10, 9, 0, 0, Math.PI * 2); x.fill(); } break;
  }
}

function human(x, p, f, moving, bob) {
  const K = G.KINDS[p.kind], und = K.undead, kind = p.kind;
  const L = p.look || { skin: '#d9a77e', hair: '#4a3222', hs: 0, cloth: '#7a6a4a' };
  const A = p.armor ? G.APPAREL[p.armor] : null;
  const skin = und ? '#ece6d2' : (K.skin || L.skin);
  const cloth = und ? '#d8d2c0' : (A ? A.col : L.cloth);
  const swing = (p.swing || 0) / 10;
  const side = 1;
  const leg = moving ? Math.sin(G.R.t * 0.45 + p.id) * 4 : 0;
  const pants = und ? '#cfc8b4' : kind === 'dwarf' ? '#5a4232' : '#3c3128';
  // 뒤로 든 무기(북쪽을 볼 때)
  if (f === 'N' && p.weapon) weapon(x, p.weapon, f, swing, side);
  // 다리
  if (f === 'E' || f === 'W') { rrect(x, -6 + leg, 7 + bob, 7, 13, 3, pants, 2.2); rrect(x, -1 - leg, 7 + bob, 7, 13, 3, shade(pants, -0.15), 2.2); }
  else { rrect(x, -9, 7 + bob + Math.max(0, leg), 8, 13 - Math.max(0, leg), 3, pants, 2.2); rrect(x, 1, 7 + bob + Math.max(0, -leg), 8, 13 - Math.max(0, -leg), 3, pants, 2.2); }
  // 몸통
  const wide = kind === 'dwarf' ? 1.2 : kind === 'orc' ? 1.12 : kind === 'goblin' ? 0.9 : 1;
  const long = p.armor === 'robe' ? 10 : 0;
  rrect(x, -13 * wide, -7 + bob, 26 * wide, 20 + long, 9, cloth, 2.6);
  x.save(); x.beginPath(); x.rect(-13 * wide, -7 + bob, 26 * wide, 20 + long); x.clip();
  x.fillStyle = 'rgba(255,255,255,0.13)'; x.fillRect(-13 * wide, -7 + bob, 9 * wide, 20 + long);
  x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(-13 * wide, 7 + bob + long, 26 * wide, 6);
  if (und) { x.strokeStyle = '#8a8474'; x.lineWidth = 1.6; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(-9, -2 + k * 5 + bob); x.lineTo(9, -2 + k * 5 + bob); x.stroke(); } }
  if (p.armor === 'chain' || p.armor === 'scalemail') { x.fillStyle = 'rgba(0,0,0,0.18)'; for (let yy = -5; yy < 12; yy += 4) for (let xx = -12; xx < 13; xx += 4) x.fillRect(xx + ((yy / 4) % 2 ? 2 : 0), yy + bob, 2, 2); }
  if (p.armor === 'plate') { x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(-2, -6 + bob, 4, 18); x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(-13, 2 + bob, 26, 2); }
  if (p.armor === 'fur') { x.fillStyle = '#e0d4bc'; x.fillRect(-13, -7 + bob, 26, 5); }
  if (p.armor === 'robe') { x.fillStyle = '#d8c060'; x.fillRect(-1.5, -7 + bob, 3, 30); }
  if (p.armor === 'gambeson') { x.strokeStyle = 'rgba(0,0,0,0.2)'; x.lineWidth = 1; for (let yy = -3; yy < 13; yy += 4) { x.beginPath(); x.moveTo(-13, yy + bob); x.lineTo(13, yy + bob); x.stroke(); } }
  if (p.fac === 'prisoner') { x.fillStyle = 'rgba(230,140,40,0.45)'; x.fillRect(-13, -7 + bob, 26, 20); }
  x.restore();
  // 손
  const hs = moving ? Math.sin(G.R.t * 0.45 + p.id) * 3 : 0;
  if (f === 'S' || f === 'N') { circle(x, -14 * wide, 4 + bob + hs, 4.2, skin, 2); circle(x, 14 * wide, 4 + bob - hs, 4.2, skin, 2); }
  else circle(x, (f === 'E' ? 1 : -1) * 4 + hs, 5 + bob, 4.2, skin, 2);
  // 머리
  const hy = -17 + bob;
  if (kind === 'goblin' || kind === 'orc' || kind === 'elf') {
    const ear = kind === 'elf' ? [9, 18, 5] : kind === 'goblin' ? [10, 21, 8] : [11, 17, 6];
    for (const s of f === 'E' ? [-1] : f === 'W' ? [1] : [-1, 1]) path(x, () => { x.moveTo(s * ear[0], hy - 4); x.lineTo(s * ear[1], hy - ear[2] - 4); x.lineTo(s * ear[0], hy + 3); x.closePath(); }, skin, 2);
  }
  circle(x, 0, hy, 14, skin, 2.6);
  x.save(); x.beginPath(); x.arc(0, hy, 14, 0, Math.PI * 2); x.clip(); x.fillStyle = 'rgba(0,0,0,0.12)'; x.beginPath(); x.arc(4, hy + 5, 14, 0, Math.PI * 2); x.fill(); x.restore();
  // 얼굴
  if (f !== 'N') {
    if (und) { const ex = f === 'S' ? [-5, 5] : [f === 'E' ? 6 : -6]; for (const e of ex) { x.fillStyle = '#2a2420'; x.beginPath(); x.ellipse(e, hy - 1, 3, 3.6, 0, 0, Math.PI * 2); x.fill(); } }
    else {
      const ex = f === 'S' ? [-5, 5] : [f === 'E' ? 7 : -7];
      x.fillStyle = '#1b130d'; for (const e of ex) { x.beginPath(); x.ellipse(e, hy, 1.7, 2.3, 0, 0, Math.PI * 2); x.fill(); }
      if (kind === 'orc') { x.fillStyle = '#f0e8d0'; for (const t of f === 'S' ? [-5, 5] : [f === 'E' ? 8 : -8]) { x.beginPath(); x.moveTo(t - 1.5, hy + 7); x.lineTo(t, hy + 2); x.lineTo(t + 1.5, hy + 7); x.fill(); } }
    }
  }
  const beard = kind === 'dwarf' || (L.beard && (kind === 'human' || kind === 'bandit'));
  if (beard && f !== 'N' && !und) path(x, () => { const bx = f === 'E' ? 5 : f === 'W' ? -5 : 0; x.moveTo(bx - 9, hy + 3); x.quadraticCurveTo(bx, hy + (kind === 'dwarf' ? 22 : 14), bx + 9, hy + 3); x.closePath(); }, L.hair, 2);
  if (p.helm && G.HELM[p.helm]) helmet(x, p.helm, f, bob); else hair(x, L, f, bob, kind);
  if (f !== 'N' && p.weapon) weapon(x, p.weapon, f, swing, side);
  if (p.carry && !p.down) { const s = G.R.spr['i_' + p.carry.t]; if (s) x.drawImage(s, -12, -4 + bob, 24, 24); }
}

function quad(x, p, moving, bob) {
  const K = G.KINDS[p.kind], col = K.col || '#8a6a4a', k = p.kind, dk = shade(col, -0.3);
  const leg = moving ? Math.sin(G.R.t * 0.5 + p.id) * 4 : 0;
  if (k === 'grouse') {
    ellipse(x, -10, -2 + bob, 6, 3, dk, 2, -0.4);
    ellipse(x, 0, 0 + bob, 11, 9, col, 2.4); circle(x, 9, -9 + bob, 5.5, col, 2.2);
    x.fillStyle = '#e8a030'; x.beginPath(); x.moveTo(14, -9 + bob); x.lineTo(18, -8 + bob); x.lineTo(14, -6 + bob); x.fill();
    x.fillStyle = OL; x.beginPath(); x.arc(10, -10 + bob, 1.3, 0, 7); x.fill();
    x.strokeStyle = '#c87a30'; x.lineWidth = 2; x.beginPath(); x.moveTo(-2, 8); x.lineTo(-2 + leg * 0.4, 14); x.moveTo(3, 8); x.lineTo(3 - leg * 0.4, 14); x.stroke();
    return;
  }
  if (k === 'spider') {
    x.strokeStyle = OL; x.lineWidth = 3.4; x.lineCap = 'round';
    for (let s = -1; s <= 1; s += 2) for (let l = 0; l < 4; l++) { const a = -0.9 + l * 0.6, w = moving ? Math.sin(G.R.t * 0.6 + l + s) * 0.15 : 0; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a + w) * 14 * s, Math.sin(a + w) * 10 - 6); x.lineTo(Math.cos(a + w) * 22 * s, Math.sin(a + w) * 12 + 8); x.stroke(); }
    ellipse(x, -7, 0 + bob, 13, 10, col, 2.6); circle(x, 9, -1 + bob, 7, shade(col, 0.15), 2.4);
    x.fillStyle = '#e04040'; for (const e of [[11, -4], [14, -2], [12, 1]]) { x.beginPath(); x.arc(e[0], e[1] + bob, 1.4, 0, 7); x.fill(); }
    return;
  }
  // 다리
  for (const lx of [-11, -5, 6, 12]) rrect(x, lx - 2 + (lx % 2 ? leg : -leg) * 0.5, 2, 5, 15, 2, dk, 2);
  const bw = k === 'bear' ? 20 : k === 'camel' ? 18 : k === 'wildsheep' ? 18 : k === 'rabbit' || k === 'fennec' ? 13 : 17;
  const bh = k === 'bear' ? 13 : k === 'wildsheep' ? 12 : 10;
  if (k === 'wildsheep') { for (const [bx, by] of [[-10, -2], [-3, -6], [5, -5], [10, -1], [0, 2], [-7, 3], [7, 3]]) circle(x, bx, by + bob, 7, col, 2); }
  else ellipse(x, 0, -2 + bob, bw, bh, col, 2.6);
  if (k === 'camel') { circle(x, -3, -12 + bob, 7, col, 2.4); }
  x.save(); x.beginPath(); x.ellipse(0, -2 + bob, bw, bh, 0, 0, Math.PI * 2); x.clip(); x.fillStyle = 'rgba(255,255,255,0.13)'; x.fillRect(-bw, -2 - bh + bob, bw * 2, bh * 0.7); x.restore();
  // 꼬리
  if (k === 'wolf' || k === 'fennec') path(x, () => { x.moveTo(-bw + 2, -4 + bob); x.quadraticCurveTo(-bw - 12, -6, -bw - 10, 6); x.lineTo(-bw + 3, 0 + bob); x.closePath(); }, k === 'fennec' ? shade(col, 0.2) : dk, 2);
  // 머리
  const hx = bw - 1, hy = (k === 'camel' ? -18 : -9) + bob, hr = k === 'bear' ? 9 : k === 'rabbit' || k === 'fennec' ? 6.5 : 7.5;
  if (k === 'camel') rrect(x, bw - 6, hy, 5, 16, 2, col, 2);
  circle(x, hx, hy, hr, k === 'wildsheep' ? '#3a3230' : col, 2.4);
  ellipse(x, hx + hr * 0.8, hy + 2, hr * 0.55, hr * 0.45, shade(col, -0.15), 2);
  x.fillStyle = OL; x.beginPath(); x.arc(hx + 3, hy - 2, 1.5, 0, 7); x.fill();
  if (k === 'rabbit') { ellipse(x, hx - 3, hy - 11, 2.5, 7.5, col, 2); ellipse(x, hx + 1, hy - 11, 2.5, 7.5, col, 2); }
  else if (k === 'fennec') { path(x, () => { x.moveTo(hx - 5, hy - 3); x.lineTo(hx - 8, hy - 17); x.lineTo(hx, hy - 5); x.closePath(); }, col, 2); path(x, () => { x.moveTo(hx, hy - 4); x.lineTo(hx + 3, hy - 17); x.lineTo(hx + 5, hy - 3); x.closePath(); }, col, 2); }
  else path(x, () => { x.moveTo(hx - 4, hy - hr + 2); x.lineTo(hx - 3, hy - hr - 5); x.lineTo(hx + 1, hy - hr + 1); x.closePath(); }, dk, 2);
  x.lineCap = 'round';
  const horn = (pts, c) => { x.lineWidth = 4.4; x.strokeStyle = OL; x.beginPath(); pts.forEach((q, n) => n ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); x.lineWidth = 2; x.strokeStyle = c; x.beginPath(); pts.forEach((q, n) => n ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); };
  if (k === 'deer') { horn([[hx - 1, hy - 6], [hx - 6, hy - 18], [hx - 10, hy - 22]], '#e0d0a8'); horn([[hx - 5, hy - 15], [hx, hy - 21]], '#e0d0a8'); }
  if (k === 'reindeer') { horn([[hx - 1, hy - 6], [hx - 8, hy - 20], [hx - 15, hy - 24]], '#d8c8a0'); horn([[hx - 6, hy - 16], [hx - 2, hy - 24]], '#d8c8a0'); horn([[hx + 1, hy - 6], [hx + 6, hy - 18]], '#d8c8a0'); }
  if (k === 'goat') { horn([[hx - 2, hy - 6], [hx - 9, hy - 12], [hx - 11, hy - 5]], '#d8d0b8'); path(x, () => { x.moveTo(hx + 4, hy + 5); x.lineTo(hx + 6, hy + 11); x.lineTo(hx + 8, hy + 5); x.closePath(); }, '#f0e8d8', 1.6); }
  if (k === 'boar') horn([[hx + 6, hy + 3], [hx + 10, hy - 3]], '#f0e8d0');
  if (p.fac === 'pet') { x.strokeStyle = '#d83a3a'; x.lineWidth = 2.4; x.beginPath(); x.arc(hx - 2, hy + 2, hr * 0.9, 1.2, 2.6); x.stroke(); }
}
function bigBeast(x, p, moving, bob) {
  const k = p.kind;
  if (k === 'troll') {
    const leg = moving ? Math.sin(G.R.t * 0.4 + p.id) * 4 : 0, c = '#6a7a5a', sw = (p.swing || 0) / 10;
    rrect(x, -10 + leg, 8, 9, 14, 3, shade(c, -0.25), 2.4); rrect(x, 2 - leg, 8, 9, 14, 3, shade(c, -0.25), 2.4);
    ellipse(x, 0, -2 + bob, 17, 16, c, 2.8);
    rrect(x, -24, -6 + bob, 9, 22 - sw * 6, 4, c, 2.4); rrect(x, 15, -6 + bob, 9, 22 - sw * 6, 4, c, 2.4);
    circle(x, 3, -20 + bob, 10, shade(c, 0.1), 2.6);
    x.fillStyle = '#ffd040'; x.beginPath(); x.arc(7, -21 + bob, 2, 0, 7); x.arc(0, -21 + bob, 2, 0, 7); x.fill();
    return;
  }
  if (k === 'golem') {
    const c = '#8a8680', d = '#6a6660', sw = (p.swing || 0) / 10;
    rrect(x, -11, 8, 9, 14, 2, d, 2.6); rrect(x, 2, 8, 9, 14, 2, d, 2.6);
    rrect(x, -15, -12 + bob, 30, 24, 4, c, 3);
    rrect(x, -26, -10 + bob - sw * 4, 11, 26, 3, d, 2.6); rrect(x, 15, -10 + bob - sw * 4, 11, 26, 3, d, 2.6);
    rrect(x, -8, -26 + bob, 16, 14, 3, c, 2.8);
    x.fillStyle = '#8fe3ff'; x.fillRect(-5, -21 + bob, 3, 3); x.fillRect(2, -21 + bob, 3, 3);
    x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(-6, -8 + bob); x.lineTo(2, 0 + bob); x.lineTo(-2, 8 + bob); x.stroke();
    return;
  }
  // 비룡
  const fl = Math.sin(G.R.t * 0.18 + p.id) * 0.5;
  for (const s of [-1, 1]) path(x, () => { x.moveTo(-4, -12); x.quadraticCurveTo(-30, -58 - fl * 28, -60, -22 + s * 6 - fl * 18); x.lineTo(-38, -14); x.lineTo(-22, -4); x.closePath(); }, s < 0 ? '#6a1610' : '#7a1a14', 2.6);
  path(x, () => { x.moveTo(-26, -4); x.quadraticCurveTo(-56, 2, -62, 20); x.lineTo(-24, 6); x.closePath(); }, '#b8281e', 2.6);
  ellipse(x, 0, -6 + bob, 30, 16, '#b8281e', 3); ellipse(x, 2, 2 + bob, 22, 8, '#e0a050', 2);
  ellipse(x, 30, -22 + bob, 14, 10, '#c8301e', 2.6);
  x.fillStyle = '#ffe050'; x.beginPath(); x.arc(36, -26 + bob, 2.5, 0, 7); x.fill();
  path(x, () => { x.moveTo(24, -30); x.lineTo(20, -44); x.lineTo(30, -32); x.closePath(); }, '#e8d8b0', 2);
}

G.drawPawnArt = function (x, p, sx, sy, ts, sel) {
  const K = G.KINDS[p.kind], sz = (K.size || 1), u = ts / 64;
  x.save(); x.translate(sx, sy); x.scale(u, u);
  const moving = !!(p.path && p.path.length && p.pi < p.path.length);
  const bob = moving ? Math.abs(Math.sin(G.R.t * 0.45 + p.id)) * -2 : 0;
  const f = facing(p);
  // 그림자
  x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.ellipse(0, 20 * sz, (K.animal ? 18 : 14) * sz * (K.fly ? 1.6 : 1), 5 * sz, 0, 0, Math.PI * 2); x.fill();
  if (sel) { x.strokeStyle = p.fac === 'col' ? '#ffe08a' : p.fac === 'pet' ? '#a8f0a8' : '#ff8a7a'; x.lineWidth = 2.4; x.beginPath(); x.ellipse(0, 20 * sz, 23 * sz, 9 * sz, 0, 0, Math.PI * 2); x.stroke(); }
  if (p.down || (p.job && p.job.lying)) { x.rotate(Math.PI / 2 * (p.dir || 1)); x.translate(0, -4); }
  if (p.dormant) x.globalAlpha = 0.85;
  x.scale(sz * 1.08, sz * 1.08);
  if (K.humanoid) human(x, p, f, moving, bob);
  else if (p.kind === 'troll' || p.kind === 'golem' || p.kind === 'wyrm') { if (f === 'W' || (f !== 'E' && p.dir < 0)) x.scale(-1, 1); bigBeast(x, p, moving, bob); }
  else { if (f === 'W' || ((f === 'N' || f === 'S') && p.dir < 0)) x.scale(-1, 1); quad(x, p, moving, bob); }
  x.restore();
};
})();
