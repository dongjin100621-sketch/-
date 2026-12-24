/* 땅 조각 하나(z/x/y)의 꼭짓점: 높이, 법선, 기후, 그리고 이음매를 가리는 치마. 그림 그리는 일은 하지 않아 일꾼에서도 돈다 */
import { O, FZ, fine, hAt, climate, uLon, vLat } from './geo.js';
const src = (z) => { const dz = Math.min(FZ, Math.max(0, z - 2)); return z >= 15 ? fine : (u, v) => hAt(dz, u, v); };
/* 네 귀의 높이를 아는가. 모르면 받아 오기가 저절로 걸린다 */
export const known = (z, x, y) => { const f = src(z), s = 1 / 2 ** z; let ok = true; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (Number.isNaN(f((x + a) * s, (y + b) * s))) ok = false; return ok; };
export function mesh(z, x, y, n) {
  if (!known(z, x, y)) return null; const f = src(z), w = n + 1, s = 1 / 2 ** z, u0 = x * s, v0 = y * s, H = new Float32Array((w + 2) * (w + 2)); let bad = false, lo = 1e9, hi = -1e9;
  for (let j = 0; j < w + 2; j++) for (let i = 0; i < w + 2; i++) { const h = f(u0 + (i - 1) / n * s, v0 + (j - 1) / n * s); if (h !== h) bad = true; H[j * (w + 2) + i] = h; } if (bad) return null;
  const P = new Float32Array((w * w + 4 * w) * 3), Nn = new Float32Array(P.length), B = new Float32Array(P.length), step = O.S * s / n, sk = Math.max(6, O.S * s * .05);
  const cl = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => climate(vLat(v0 + s * b), uLon(u0 + s * a)));
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const o = (j * w + i) * 3, q = (j + 1) * (w + 2) + i + 1, h = H[q], nx = (H[q - 1] - H[q + 1]) / (2 * step), nz = (H[q - w - 2] - H[q + w + 2]) / (2 * step), l = 1 / Math.hypot(nx, 1, nz), a = i / n, b = j / n; P[o] = a; P[o + 1] = h; P[o + 2] = b; Nn[o] = nx * l; Nn[o + 1] = l; Nn[o + 2] = nz * l; if (h < lo) lo = h; if (h > hi) hi = h;
    for (let k = 0; k < 3; k++) B[o + k] = (cl[0][k] * (1 - a) + cl[1][k] * a) * (1 - b) + (cl[2][k] * (1 - a) + cl[3][k] * a) * b;
  }
  let o = w * w * 3; for (const f2 of [(i) => i, (i) => n * w + i, (i) => i * w, (i) => i * w + n]) for (let i = 0; i < w; i++) { const p = f2(i) * 3; for (let k = 0; k < 3; k++) { P[o + k] = P[p + k]; Nn[o + k] = Nn[p + k]; B[o + k] = B[p + k]; } P[o + 1] -= sk; o += 3; }
  return { P, Nn, B, lo, hi, sk };
}

