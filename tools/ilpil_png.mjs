/* 일필만리 고도 PNG 읽기 검사: node tools/ilpil_png.mjs */
import { deflateSync } from 'node:zlib';
import { png, despike } from '../ilpil/js/png.js';
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4, 'latin1'); d.copy(o, 8); return o; };
const pae = (a, b, c) => { const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? b : c; };
/* 줄마다 다른 거르개로 누르고 IDAT를 둘로 나눈 PNG */
function make(w, h, n, d) { const L = w * n, s = Buffer.alloc((L + 1) * h); for (let y = 0; y < h; y++) { const f = y % 5; s[y * (L + 1)] = f; for (let i = 0; i < L; i++) { const A = i >= n ? d[y * L + i - n] : 0, B = y ? d[(y - 1) * L + i] : 0, c = y && i >= n ? d[(y - 1) * L + i - n] : 0; s[y * (L + 1) + 1 + i] = d[y * L + i] - [0, A, B, (A + B) >> 1, pae(A, B, c)][f]; } } const z = deflateSync(s), H = Buffer.alloc(13); H.writeUInt32BE(w, 0); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = n === 3 ? 2 : 6; const b = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', H), chunk('IDAT', z.subarray(0, 100)), chunk('IDAT', z.subarray(100)), chunk('IEND', Buffer.alloc(0))]); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }
for (const n of [3, 4]) { const d = Uint8Array.from({ length: 64 * 64 * n }, (_, i) => (Math.sin(i * .37) * 90 + i / 40 + (i * 7919) % 31) & 255), r = await png(make(64, 64, n, d)); ok(r && r.w === 64 && r.n === n && r.d.every((v, i) => v === d[i]), `${n === 3 ? 'RGB' : 'RGBA'} 그림을 한 점도 틀리지 않고 읽는다 (거르개 다섯)`); }
ok(await png(new ArrayBuffer(80)) === null, 'PNG가 아니면 null');
const N = 64, flat = () => Float32Array.from({ length: N * N }, (_, i) => 40 + (i % N) * .1); let h = flat(); h[20 * N + 20] += 256; h[30 * N + 9] -= 256; h[0] += 256; despike(h, N, true); ok(h.every((v, i) => Math.abs(v - flat()[i]) < .01), '흔들린 값의 256미터를 걷는다');
h = flat(); h[20 * N + 20] += 90; ok(despike(h, N) === 1 && Math.abs(h[20 * N + 20] - 42) < 1, '평지에서 튄 점을 맞춘다');
h = Float32Array.from({ length: N * N }, (_, i) => 900 - 45 * Math.hypot(i % N - 32, (i / N | 0) - 32)); const h0 = h.slice(); despike(h, N); ok(h.every((v, i) => v === h0[i]), '가파른 산봉우리는 그대로 둔다');
console.log(bad ? `FAIL ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
