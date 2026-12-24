/* 고도 PNG를 그림판(canvas)을 거치지 않고 숫자 그대로 읽는다.
   추적을 막는 브라우저는 그림판에서 읽은 값을 1씩 흔드는데, 고도는 빨강 1이 256미터라 평지에 뾰족한 봉우리가 솟는다 */
export const canPNG = typeof DecompressionStream === 'function';
/* 8비트 RGB(A), 층층이 아닌 PNG만. 돌려주는 값은 { w, h, n 한 점의 바이트 수, d }. 다른 꼴이면 null */
export async function png(buf) {
  const b = new Uint8Array(buf), v = new DataView(buf); if (b.length < 45 || v.getUint32(0) !== 0x89504e47) return null;
  const w = v.getUint32(16), h = v.getUint32(20), n = { 2: 3, 6: 4 }[b[25]]; if (b[24] !== 8 || !n || b[28]) return null;
  const parts = []; for (let p = 8; p + 12 <= b.length;) { const l = v.getUint32(p), t = v.getUint32(p + 4); if (t === 0x49444154) parts.push(b.subarray(p + 8, p + 8 + l)); if (t === 0x49454e44) break; p += l + 12; }
  const s = new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), L = w * n; if (s.length < (L + 1) * h) return null; const d = new Uint8Array(L * h);
  for (let y = 0; y < h; y++) {
    const f = s[y * (L + 1)], q = y * (L + 1) + 1, o = y * L, u = o - L; if (f > 4) return null;
    for (let i = 0; i < L; i++) {
      const A = i >= n ? d[o + i - n] : 0, B = y ? d[u + i] : 0; let r = 0;
      if (f === 1) r = A; else if (f === 2) r = B; else if (f === 3) r = (A + B) >> 1; else if (f === 4) { const c = y && i >= n ? d[u + i - n] : 0, e = A + B - c, a1 = Math.abs(e - A), b1 = Math.abs(e - B), c1 = Math.abs(e - c); r = a1 <= b1 && a1 <= c1 ? A : b1 <= c1 ? B : c; }
      d[o + i] = s[q + i] + r;
    }
  }
  return { w, h, n, d };
}
const M = new Float32Array(8), RING = [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]];
/* 튄 점 다듬기. shaky: 그림판으로 읽어 흔들렸을 값에서 256미터의 배수를 걷는다.
   그 밖에는 둘레가 고른 평지에서 저 혼자 튄 점만 둘레의 가운데 값으로 맞춘다. 산은 둘레가 고르지 않아 건드리지 않는다 */
export function despike(h, N, shaky = false) {
  const s = h.slice(); let k = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * N + i, c = s[o], l = s[i ? o - 1 : o + 1], r = s[i < N - 1 ? o + 1 : o - 1]; if (Math.abs(c - l) < 30 && Math.abs(c - r) < 30) continue;
    let m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && i + a >= 0 && i + a < N && j + b >= 0 && j + b < N) M[m++] = s[o + b * N + a]; const q = M.subarray(0, m).sort(), md = (q[(m - 1) >> 1] + q[m >> 1]) / 2, d = c - md;
    if (shaky) { const t = Math.round(d / 256); if (t && Math.abs(d - t * 256) < 60) { h[o] = c - t * 256; k++; continue; } }
    if (m === 8 && Math.abs(d) > 30 && q[6] - q[1] < 25) { /* 한 겹 바깥도 같은 높이여야 평지다 */ let g = 0, z = 0; for (const [a, b] of RING) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N) continue; z++; if (Math.abs(s[y * N + x] - md) < 15) g++; } if (g >= z * .7) { h[o] = md; k++; } }
  }
  return k;
}
