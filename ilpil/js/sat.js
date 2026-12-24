/* 위성사진 조각: 어디서든 그 땅의 실제 빛깔을 알려 준다.
   EOxCloudless 2020 (Sentinel-2, CC BY-NC-SA 4.0). 상업용으로 바꾸려면 LAYER 를 's2cloudless_3857'(2016년판, CC BY 4.0, 구름이 남아 있음)로 */
import * as THREE from './three.module.min.js';
import { job, get } from './geo.js';
import { AN } from './ink.js';
const LAYER = 's2cloudless-2020_3857', MAX = 14, N = 256, map = new Map(); let tick = 0;
const url = (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/${LAYER}/default/g/${z}/${y}/${x}.jpg`;
const cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d', { willReadFrequently: true });
const key = (z, x, y) => (x * 32768 + y) * 32 + z;
export function stile(z, x, y, p = z - .7) {
  const k = key(z, x, y); let t = map.get(k);
  if (!t) { t = { im: null, d: null, tex: null, use: 0, z, x, y }; map.set(k, t); job(p, async () => { t.im = await createImageBitmap(await (await get(url(z, x, y))).blob(), { colorSpaceConversion: 'none' }); }, () => { t.dead = true; setTimeout(() => map.delete(k), 15000); }, [z, x, y], () => map.delete(k)); }
  t.use = tick; return t.im ? t : null;
}
export const satTex = (t) => { if (!t.tex) { const x = t.tex = new THREE.Texture(t.im); x.flipY = false; x.colorSpace = THREE.NoColorSpace; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = AN.map; x.needsUpdate = true; } return t.tex; };
/* 그 칸에 쓸 가장 또렷한 사진. 아직이면 받아 둔 더 넓은 사진이라도 */
export function satFor(z, x, y) { let e = Math.min(MAX, z), d = z - e, X = x >> d, Y = y >> d, t = stile(e, X, Y), last = !!t || map.get(key(e, X, Y))?.dead; while (!t && e > 6) { e--; X >>= 1; Y >>= 1; const q = map.get(key(e, X, Y)); if (q?.im) { q.use = tick; t = q; } } if (!t) return null; const m = 2 ** (z - e), k = 1 / m; return { t, o: [(x % m) * k, (y % m) * k, k], last: last && t.z === Math.min(MAX, z) }; }
/* 땅 한 칸(z14)의 밑그림 자료. 못 받았으면 null, 끝내 못 받으면 false */
export function satData(x, y) { const t = stile(MAX, x, y); if (!t) return map.get(key(MAX, x, y))?.dead ? false : null; if (!t.d) { cx.globalCompositeOperation = 'copy'; cx.drawImage(t.im, 0, 0); t.d = cx.getImageData(0, 0, N, N).data; let g = 0, l = 0; for (let i = 0; i < t.d.length; i += 64) { const [a, b, c] = tone(t.d, i); g += b; l += a; } const n = t.d.length / 64; t.green = g / n; t.lum = l / n; } return t; }
/* [밝기, 푸른 정도, 붉은 정도] */
const tone = (d, i) => { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, l = r * .3 + g * .59 + b * .11; return [l, (g - Math.max(r, b * .92)) / Math.max(l, .05), (r - b) / Math.max(l, .05)]; };
export const satAt = (t, a, b) => tone(t.d, (Math.min(N - 1, (b * N) | 0) * N + Math.min(N - 1, (a * N) | 0)) * 4);
export function ssweep() { tick++; if (map.size > 260) for (const [k, t] of [...map].sort((a, b) => a[1].use - b[1].use).slice(0, map.size - 210)) if (t.im && t.use < tick - 3) { t.tex?.dispose(); t.im.close(); t.gone = true; map.delete(k); } }
export const touch = (t) => { t.use = tick; };
