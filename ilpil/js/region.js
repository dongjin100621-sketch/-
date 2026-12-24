/* 고장의 낯빛: 같은 화풍과 톤매핑 위에서 안개, 햇빛의 각도, 땅의 빛깔, 소품의 몫만 고장마다 달리하고 경계에서는 서서히 섞는다.
   자료만 고치면 고장이 늘어난다. 그림 그리는 일은 하지 않아 Node에서도 돈다 (tools/ilpil_region.mjs)
   fog.col, fog.mix 안개의 빛깔과 섞는 몫 / fog.moist 습기. 안개가 시작하는 거리(6km→700m)와 짙기(FogExp2 꼴)를 함께 당긴다 / fog.clear 맑기. 1보다 작으면 먼 산이 더 또렷하다
   sun.az, sun.el 해의 방위와 높이를 트는 각(라디안) / soil, grass, rock [빛깔, 몫] / slab 마을 길에 깔린 얇은 석판의 몫, grey 물빛을 옥빛에서 청회색으로 가라앉히는 몫, terrace 비탈에 층층이 낸 마른 밭의 몫
   reed 갈대가 늘어나는 배수 / props 한 칸(약 460m)에 놓을 소품의 수 / 고을 밖 작은 마을의 집 빛깔은 song.js 의 REGIONS_HAMLET */
import { provinceAt } from './song.js';
export const NEUTRAL = { fog: { col: '#cfd6d8', mix: 0, moist: 0, clear: 1 }, sun: { az: 0, el: 0 }, soil: ['#b09a74', 0], grass: ['#8d9a5c', 0], rock: ['#9a9a96', 0], slab: 0, reed: 1, props: { jars: 2, cart: 1, hay: 1 } };
export const REGIONS = {
  /* 요나라 남경(연경): 황토와 청회색, 마른 공기에 옅은 흙먼지, 낮게 비끼는 해 */
  Beijing: { name: '베이징', fog: { col: '#d8cdb8', mix: .34, moist: .10, clear: 1 }, sun: { az: -.16, el: -.05 }, soil: ['#bfa276', .42], grass: ['#8c8f5c', .34], rock: ['#8f979b', .30], slab: 1, grey: .3, reed: 1, props: { stall: 6, jars: 5, cart: 4, hay: 1 } },
  /* 하구와 물길: 청회색 물안개, 갈대와 젖은 나무의 빛깔, 부드럽게 퍼진 해 */
  Tianjin: { name: '톈진', fog: { col: '#bccbd0', mix: .46, moist: .40, clear: 1 }, sun: { az: .20, el: -.02 }, soil: ['#9c8e74', .40], grass: ['#a39d62', .42], rock: ['#8b9294', .2], slab: 0, grey: .62, reed: 4, props: { dock: 3, boat: 7, stall: 8, jars: 7, rack: 4, cart: 1 } },
  /* 태항산과 연산의 변방: 거칠고 맑은 공기, 높고 센 해, 황토와 돌담 */
  Hebei: { name: '허베이성', fog: { col: '#cfd8e0', mix: .12, moist: 0, clear: .72 }, sun: { az: .05, el: .10 }, soil: ['#c4a06a', .30], grass: ['#93925a', .24], rock: ['#a39a8c', .34], slab: 0, terrace: 1, reed: .7, props: { jars: 3, cart: 3, hay: 5 } },
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/* 섞기 쉽게 한 줄로 편 값 */
export const flat = (r) => [...hex(r.fog.col), r.fog.mix, r.fog.moist, r.fog.clear, r.sun.az, r.sun.el, ...hex(r.soil[0]), r.soil[1], ...hex(r.grass[0]), r.grass[1], ...hex(r.rock[0]), r.rock[1], r.slab, r.terrace || 0, r.grey || 0];
const F0 = flat(NEUTRAL), FL = Object.fromEntries(Object.entries(REGIONS).map(([k, r]) => [k, flat(r)]));
export const regionAt = (lat, lon) => REGIONS[provinceAt(lat, lon)] || NEUTRAL;
/* 둘레 두 겹(6km, 12km)을 짚어 어느 고장이 얼마나 가까운지 잰다. 경계에서 0과 1 사이로 이어진다 */
export function weights(lat, lon) { const W = {}, k = 1 / Math.cos(lat * Math.PI / 180), add = (a, b, w) => { const p = provinceAt(a, b); if (REGIONS[p]) W[p] = (W[p] || 0) + w; }; add(lat, lon, .04); for (const [R, w] of [[.054, .07], [.108, .05]]) for (let i = 0; i < 8; i++) { const t = i * .7854; add(lat + Math.cos(t) * R, lon + Math.sin(t) * R * k, w); } return W; }
export const blend = (W) => { let n = 0; const o = F0.map(() => 0); for (const k in W) { n += W[k]; FL[k].forEach((v, i) => { o[i] += v * W[k]; }); } const r = Math.max(0, 1 - n); return o.map((v, i) => v + F0[i] * r); };
export class Region {
  constructor() { this.v = [...F0]; this.to = F0; this.at = null; }
  /* 600m 넘게 옮겼을 때만 다시 짚고, 값은 시간에 따라 서서히 다가간다 */
  update(lat, lon, dt, snap = false) { if (snap || !this.at || Math.abs(lat - this.at[0]) + Math.abs(lon - this.at[1]) > .006) { this.at = [lat, lon]; this.to = blend(weights(lat, lon)); } const k = snap ? 1 : 1 - Math.exp(-.45 * dt), v = this.v; for (let i = 0; i < v.length; i++) v[i] += (this.to[i] - v[i]) * k; return this; }
  /* 셰이더와 하늘에 넘긴다. 톤매핑은 건드리지 않는다. rush 빨리 날 때의 흐림 */
  apply(U, rush = 0) {
    const v = this.v, m = v[3] * (1 - U.uNight.value * .7), L = (c, k) => { const g = c.r * .3 + c.g * .55 + c.b * .15; c.r += (v[0] * g / .80 - c.r) * k; c.g += (v[1] * g / .80 - c.g) * k; c.b += (v[2] * g / .80 - c.b) * k; }; L(U.uPaper.value, m); L(U.uHaze.value, m * .9);
    const s = U.uSun.value, a = Math.cos(v[6]), b = Math.sin(v[6]), x = s.x, z = s.z; s.x = x * a - z * b; s.z = x * b + z * a; s.y = Math.max(.05, s.y + v[7] * Math.min(1, s.y * 3)); s.normalize();
    U.uFog.value = v[5] / 26000; U.uMoist.value = Math.min(1, Math.max(v[4], rush * .30) + Math.min(v[4], rush * .30) * .4); U.uSoil.value.set(v[8], v[9], v[10], v[11]); U.uGrassT.value.set(v[12], v[13], v[14], v[15]); U.uRockT.value.set(v[16], v[17], v[18], v[19]); U.uLandK.value.set(v[20], v[21], v[22]);
  }
}
