/* 바위 그림 한 장: R 암석 결(높이), G 미세 크랙(1이 틈), B 이끼·먼지의 얼룩, A 오목한 데의 그늘(1이 밝다).
   이어 붙는 512×512 RGBA8. 켤 때 한 번 굽고, 그린 그림으로 바꾸고 싶으면 같은 네 칸 규격의 그림을 넣으면 된다.
   결은 격자를 흔든 다각형 면(보로노이)이다. 방향이 있는 줄을 긋지 않아 산에 가로줄과 세로줄이 생기지 않는다 */
import { rng } from './util.js';
/* 이어 붙는 다각형 면: 면마다 높이와 기울기가 다르고, 가장자리에서 틈까지의 거리를 함께 돌려준다 */
const facets = (n, m, R) => { const X = new Float32Array(n * m), Y = new Float32Array(n * m), H = new Float32Array(n * m), A = new Float32Array(n * m), B = new Float32Array(n * m); for (let i = 0; i < n * m; i++) { X[i] = .08 + R() * .84; Y[i] = .08 + R() * .84; H[i] = R(); const t = R() * 6.2832, s = .35 + R() * .65; A[i] = Math.cos(t) * s; B[i] = Math.sin(t) * s; }
  return (u, v, o) => { const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9, k1 = 0, k2 = 0, ax = 0, ay = 0, bx = 0, by = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = ((i + a) % n + n) % n, q = ((j + b) % m + m) % m, k = q * n + p, dx = i + a + X[k] - x, dy = j + b + Y[k] - y, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; k2 = k1; bx = ax; by = ay; d1 = d; k1 = k; ax = dx; ay = dy; } else if (d < d2) { d2 = d; k2 = k; bx = dx; by = dy; } }
    /* 두 씨앗의 한가운데 금까지의 거리 */ const l = Math.hypot(bx - ax, by - ay) || 1; o.e = ((ax + bx) * (bx - ax) + (ay + by) * (by - ay)) / (2 * l); o.h = H[k1]; o.s = H[k2] - H[k1]; o.t = -(ax * A[k1] + ay * B[k1]); }; };
const soft = (n, R) => { const G = new Float32Array(n * n); for (let i = 0; i < n * n; i++) G[i] = R(); return (u, v) => { const x = (u - Math.floor(u)) * n, y = (v - Math.floor(v)) * n, i = x | 0, j = y | 0, a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), p = i % n, q = (i + 1) % n, r = (j % n) * n, w = ((j + 1) % n) * n; return (G[r + p] * (1 - s) + G[r + q] * s) * (1 - t) + (G[w + p] * (1 - s) + G[w + q] * s) * t; }; };
const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function rockTex(THREE, an) { const t = new THREE.DataTexture(rockData(), 512, 512, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = an; t.needsUpdate = true; return t; }
export function rockData(N = 512, seed = 41) {
  const R = rng(seed), F = [[facets(8, 4, R), .46, .60], [facets(21, 10, R), .33, .8], [facets(47, 27, R), .17, .9]], w = [soft(5, R), soft(5, R), soft(17, R), soft(17, R)], n4 = soft(4, R), n9 = soft(9, R), n31 = soft(31, R), n90 = soft(90, R), o = { e: 0, h: 0, t: 0 }, H = new Float32Array(N * N), K = new Float32Array(N * N), S = new Float32Array(N * N), M = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, U = u + (w[0](u, v) - .5) * .13 + (w[2](u, v) - .5) * .034, V = v + (w[1](u, v) - .5) * .13 + (w[3](u, v) - .5) * .034, br = n9(u, v), q = y * N + x; let h = 0, c = 0, sh = 0;
    for (let k = 0; k < 3; k++) { F[k][0](U, V, o); h += (o.h * .62 + .19 + o.t * F[k][2] * .42) * F[k][1]; /* 틈은 이웃 면보다 푹 꺼진 쪽에만, 굵기를 달리하며 끊겨 앉는다. 모든 금을 이으면 마른 진흙이나 돌담처럼 보인다 */ const f = n31(u + k * .3, v), on = st(.22, .60, o.s) * st(.30, .62, k ? f * .5 + br * .5 : br * .7 + f * .3), wd = (.018 + .075 * f) * (1 + k * .5); c = Math.max(c, st(wd, .002, o.e) * on * [1, .75, .45][k]); /* 꺼진 면의 가장자리에 고이는 옅은 그늘 */ sh = Math.max(sh, st(.30, 0, o.e) * st(.1, .6, o.s) * [.8, .6, .3][k]); }
    H[q] = h + (n90(u, v) - .5) * .07 - c * .10; K[q] = c; S[q] = sh; M[q] = n4(u, v) * .42 + br * .30 + n31(u, v) * .18 + n90(u, v) * .10;
  }
  const blur = (a, r) => { for (const [s, l] of [[1, N], [N, 1]]) { const b = new Float32Array(N * N); for (let j = 0; j < N; j++) { let t = 0; for (let k = -r; k <= r; k++) t += a[j * l + ((k + N) % N) * s]; for (let i = 0; i < N; i++) { b[j * l + i * s] = t / (2 * r + 1); t += a[j * l + ((i + r + 1) % N) * s] - a[j * l + ((i - r + N) % N) * s]; } } a = b; } return a; };
  /* 셰이더가 먹 그림(uInk)의 구름결과 같은 셈으로 쓰도록 평균 .485, 퍼짐 .115로 맞춘다 */
  const fit = (a, sd) => { let m = 0, s = 0; for (const c of a) m += c; m /= a.length; for (const c of a) s += (c - m) ** 2; s = Math.sqrt(s / a.length) || 1; return a.map((c) => .485 + (c - m) / s * sd); };
  const lo = blur(blur(H, 7), 7), r = fit(H, .15), b = fit(M, .115), d = new Uint8Array(N * N * 4), q8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < N * N; i++) { d[i * 4] = q8(r[i]); d[i * 4 + 1] = q8(K[i]); d[i * 4 + 2] = q8(b[i]); d[i * 4 + 3] = q8(Math.min(1, .86 + (H[i] - lo[i]) * 1.1 - K[i] * .40 - S[i] * .42)); }
  return d;
}
