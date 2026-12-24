/* 마을터: 지도에 집이 적혀 있지 않은 고장에서, 위성사진으로 마을의 자리와 생김새를 읽는다.
   마을은 푸르지 않으면서 지붕과 그늘이 촘촘히 엇갈려 명암이 거칠다. 갈아 둔 밭은 푸르지 않아도 매끈하다 */
export const G = 64;
/* d: 256×256 RGBA. 돌려주는 값: 칸마다 마을의 번호(0은 마을 아님)와, 마을마다 가운데와 넓이 */
export function towns(d, N = 256) {
  const s = N / G, n = G * G, gr = new Float32Array(n), l1 = new Float32Array(n), l2 = new Float32Array(n);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, r = d[o] / 255, g = d[o + 1] / 255, b = d[o + 2] / 255, l = r * .3 + g * .59 + b * .11, i = ((y / s) | 0) * G + ((x / s) | 0); gr[i] += (g - Math.max(r, b * .92)) / Math.max(l, .05); l1[i] += l; l2[i] += l * l; }
  /* 푸른 칸의 비율. 풀 한 포기 없는 모래벌과 돌산을 마을로 잘못 읽지 않게 하는 데 쓴다 */ let leaf = 0; for (let i = 0; i < n; i++) if (gr[i] / (s * s) > .13) leaf++; leaf /= n;
  const on = new Uint8Array(n), dry = new Uint8Array(n), c = s * s;
  /* 칸 하나 안의 거칠기. 밭과 밭의 경계는 한 줄만 거칠고 마을은 두루 거칠다 */ const ro = new Uint8Array(n); for (let o = 0; o < n; o++) { const m = l1[o] / c; ro[o] = Math.sqrt(Math.max(0, l2[o] / c - m * m)) / Math.max(m, .05) > .085 ? 1 : 0; }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { let q9 = 0, g = 0, a = 0, b = 0, k = 0; for (let q = Math.max(0, j - 1); q <= Math.min(G - 1, j + 1); q++) for (let p = Math.max(0, i - 1); p <= Math.min(G - 1, i + 1); p++) { const o = q * G + p; g += gr[o]; q9 += ro[o]; a += l1[o]; b += l2[o]; k += c; } g /= k; a /= k; const sd = Math.sqrt(Math.max(0, b / k - a * a)) / Math.max(a, .05); dry[j * G + i] = g < .07 && a > .18 && a < .85 ? 1 : 0; on[j * G + i] = g < .10 && sd > .165 && q9 * c >= k * .66 && a > .16 && a < .72 ? 1 : 0; }
  /* 큰 지붕이나 마당처럼 매끈한 맨땅도 마을에 붙어 있으면 마을이다. 모래벌로 번지지 않게 이백 미터쯤에서 멈춘다 */
  for (let t = 0; t < 7; t++) { const s = on.slice(); for (let j = 1; j < G - 1; j++) for (let i = 1; i < G - 1; i++) { const o = j * G + i; if (!s[o] && dry[o] && s[o - 1] + s[o + 1] + s[o - G] + s[o + G] + s[o - G - 1] + s[o - G + 1] + s[o + G - 1] + s[o + G + 1] >= 3) on[o] = 1; } }
  /* 마을 안의 마당과 밝은 빈터도 마을이다: 둘레가 거의 마을인 칸을 메운다 */
  for (let t = 0; t < 4; t++) { const s = on.slice(); for (let j = 1; j < G - 1; j++) for (let i = 1; i < G - 1; i++) { const o = j * G + i; if (s[o]) continue; const k = s[o - 1] + s[o + 1] + s[o - G] + s[o + G] + s[o - G - 1] + s[o - G + 1] + s[o + G - 1] + s[o + G + 1]; if (k >= 5 && gr[o] / c < .16) on[o] = 1; } }
  /* 이어진 칸끼리 한 마을. 길처럼 가늘거나 너무 작은 것은 버린다 */
  const id = new Uint8Array(n), L = [null], st = [];
  for (let o = 0; o < n; o++) { if (!on[o] || id[o] || L.length > 250) continue; const me = L.length, C = []; id[o] = me; st.push(o); while (st.length) { const q = st.pop(), x = q % G, y = (q / G) | 0; C.push(q); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, k = Y * G + X; if (X >= 0 && X < G && Y >= 0 && Y < G && on[k] && !id[k]) { id[k] = me; st.push(k); } } }
    let u = 0, v = 0, inner = 0; for (const q of C) { u += q % G + .5; v += ((q / G) | 0) + .5; if (id[q + 1] === me && id[q - 1] === me && id[q + G] === me && id[q - G] === me) inner++; } if (C.length < 9 || inner < C.length * .16) { for (const q of C) id[q] = 255; L.push(null); continue; } L.push({ u: u / C.length / G, v: v / C.length / G, n: C.length }); }
  for (let o = 0; o < n; o++) if (id[o] === 255) id[o] = 0; return { id, L, leaf };
}
/* 한 점에서 가장 가까운 길: [거리(미터), 길의 쪽(라디안)]. S는 조각 한 변의 미터, 자리는 조각 안의 [0,1] */
export function roadAt(V, u, v, S, min = 0) {
  let b = 1e9, an = 0; for (const f of V.L.transportation || []) { if (f.type !== 2 || !/primary|secondary|tertiary|minor|service|trunk|track/.test(f.p.class)) continue; for (const r of f.rings) for (let i = 0; i < r.length - 2; i += 2) { const dx = r[i + 2] - r[i], dy = r[i + 3] - r[i + 1], l = dx * dx + dy * dy; if (l * S * S < min * min || l === 0) continue; const t = Math.max(0, Math.min(1, ((u - r[i]) * dx + (v - r[i + 1]) * dy) / l)), D = Math.hypot(r[i] + dx * t - u, r[i + 1] + dy * t - v) * S; if (D < b) { b = D; an = Math.atan2(dy, dx); } } } return [b, an];
}
const h2 = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
/* 마을 하나의 집 자리. 골목은 가까운 길의 쪽을 따르되 완만히 굽고, 집은 두 줄씩 골목을 마주 본다. 자리마다 번호로 씨를 삼아 어느 칸에서 지어도 같다.
   box [x0, z0, x1, z1]와 자리는 조각 안의 미터. inside(x, z)는 그 마을 안인가 */
export function* rows(T, k, ang, S, box, inside, most = 300) {
  const c = Math.cos(ang), s = Math.sin(ang), ox = T.u * S, oz = T.v * S, /* 큰 마을은 한 칸에 놓을 수 있는 집의 수에 맞춰 터를 넓힌다. 앞줄부터 채우다 끊기면 한쪽만 붐빈다. 마을마다 한 값이라 칸의 경계에서 줄이 어긋나지 않는다 */ gr = Math.max(1, Math.min(2, Math.sqrt(Math.min(T.n, 256) * 900 / 196 * .70 / most))), W = 14.5 * gr, D = 13.5 * gr; let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9;
  for (const [x, z] of [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]]) { const a = (x - ox) * c + (z - oz) * s, b = -(x - ox) * s + (z - oz) * c; i0 = Math.min(i0, a); i1 = Math.max(i1, a); j0 = Math.min(j0, b); j1 = Math.max(j1, b); }
  const bend = (a, j) => Math.sin(a / 83 + k * 2.1) * 9 + Math.sin(a / 37 + j * .35 + k) * 3.2, slope = (a, j) => Math.cos(a / 83 + k * 2.1) * 9 / 83 + Math.cos(a / 37 + j * .35 + k) * 3.2 / 37;
  for (let j = Math.floor((j0 - 14) / D); j <= Math.ceil((j1 + 14) / D); j++) { const lane = (j & 1 ? 2.6 : -2.6) * gr, sh = h2(j >> 1, k, 3) * W; for (let i = Math.floor((i0 - 20) / W); i <= Math.ceil((i1 + 20) / W); i++) {
    const r = h2(i, j, k), r2 = h2(i, j, k + 31), gap = h2(Math.floor((i + (j >> 1) * 3) / 7), j >> 1, k + 7); if (r > (gap < .22 ? .28 : .86)) continue; /* 빈터와 텃밭이 군데군데 */
    const a = i * W + sh + (r2 - .5) * 4.5, b = j * D + lane + bend(a, j >> 1) + (h2(i, j, k + 5) - .5) * 2.4, x = ox + a * c - b * s, z = oz + a * s + b * c; if (x < box[0] || x >= box[2] || z < box[1] || z >= box[3] || !inside(x, z)) continue;
    /* 집의 쪽: 골목을 바라본다. 골목의 굽이를 따르고 조금씩 틀어진다 */ const dir = ang + Math.atan(slope(a, j >> 1)) + (h2(i, j, k + 11) - .5) * .16; yield [x, z, (8.2 + r2 * 4.6) * Math.min(gr, 1.22), (5.4 + h2(i, j, k + 17) * 2.4) * Math.min(gr, 1.15), -dir + (j & 1 ? Math.PI : 0), 3 + (h2(i, j, k + 23) < .10 ? 3 : 0)]; } }
}
