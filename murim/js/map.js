/* 지도: 땅의 높이와 길을 읽어 종이에 먹으로 그린다. 길이 기니까 옆으로 눕혀서, 왼쪽이 마을이고 오른쪽이 산꼭대기다 */
import { G } from './game.js';
import { LAKE } from './world.js';
import { smooth, clamp } from './util.js';
const BOX = [-104, -240, 124, 128], NAMES = [['청석촌', -34, 84], ['호수', LAKE[0] + 22, LAKE[1]], ['대숲 길', 26, 0], ['흑풍채', -88, -66], ['청송산', 8, -104], ['청송문', 111, -140], ['운해대', 32, -208]];
let base = null;
function paint() {
  const [x0, z0, x1, z1] = BOX, w = x1 - x0, h = z1 - z0, W = G.world, c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'), I = g.createImageData(w * 2, h * 2);
  for (let j = 0; j < h * 2; j++) for (let i = 0; i < w * 2; i++) {
    const x = x0 + i / 2, z = z0 + j / 2, n = (j * w * 2 + i) * 4, o = W.out(x, z), y = W.h(x, z), s = clamp((W.h(x + 1.5, z + 1.5) - y) * .22, -1, 1), wall = smooth(-1, 9, o), far = smooth(14, 60, o);
    let r = 239, q = 231, b = 214; const d = wall * (.5 - .42 * far) * (1 + s * .9); r -= (r - 38) * d; q -= (q - 40) * d; b -= (b - 44) * d; if (W.inLake(x, z) && y < .75) { r = 137; q = 168; b = 178; } I.data[n] = r; I.data[n + 1] = q; I.data[n + 2] = b; I.data[n + 3] = 255;
  }
  g.putImageData(I, 0, 0); return c;
}
export function inkMap(cv, tgt) {
  base = base || paint(); const k = 2.6, [x0, z0, x1, z1] = BOX; cv.width = (z1 - z0) * k; cv.height = (x1 - x0) * k; const g = cv.getContext('2d'), at = (x, z) => [(z1 - z) * k, (x - x0) * k]; g.setTransform(0, k / 2, -k / 2, 0, cv.width, 0); g.drawImage(base, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
  g.textAlign = 'center'; g.lineJoin = 'round'; const text = (t, x, z, f, col) => { const [a, b] = at(x, z); g.font = f; g.lineWidth = 6; g.strokeStyle = '#efe7d6'; g.strokeText(t, a, b); g.fillStyle = col; g.fillText(t, a, b); };
  for (const [t, x, z] of NAMES) text(t, x, z, '46px Brush', '#1a181b');
  for (const a of G.world.altars) { const [x, y] = at(a.x, a.z); g.fillStyle = a.id === G.S.altar ? '#c79b4a' : '#6f5a35'; g.strokeStyle = '#efe7d6'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.stroke(); }
  if (tgt) { const [x, y] = at(tgt.x, tgt.z); g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#a5322a'; g.strokeStyle = '#efe7d6'; g.lineWidth = 4; g.fillRect(-10, -10, 20, 20); g.strokeRect(-10, -10, 20, 20); g.restore(); }
  const P = G.player, [x, y] = at(P.pos.x, P.pos.z); g.save(); g.translate(x, y); g.rotate(-P.a.yaw - Math.PI / 2); g.fillStyle = '#1a181b'; g.strokeStyle = '#efe7d6'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -19); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.stroke(); g.fill(); g.restore();
  const L = [['나', '#1a181b'], ['목표', '#a5322a'], ['향로', '#6f5a35']]; g.textAlign = 'left'; L.forEach(([t, c], i) => { g.fillStyle = c; g.fillRect(16, 18 + i * 30, 15, 15); g.font = '21px Batang'; g.fillStyle = '#1a181b'; g.fillText(t, 40, 32 + i * 30); });
}
