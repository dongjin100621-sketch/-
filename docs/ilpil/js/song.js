/* 송나라 성별 자료를 읽고, 검사하고, 자리마다 무엇을 지을지 고른다. 그림 그리는 일은 하지 않아서 Node에서도 돈다 (tools/ilpil_song.mjs) */
import { PROVINCES, GAZ, CITIES } from './songdata.js';
import { BORDER } from './songborder.js';
const M = 111320, rad = Math.PI / 180, list = (x) => (Array.isArray(x) ? x : x === undefined ? [] : [x]);
export const metres = (a, b, c, d) => Math.hypot((c - a) * M, (d - b) * M * Math.cos((a + c) / 2 * rad));
export const YEARS = { northern_song: [960, 1127], southern_song: [1127, 1279], liao: [907, 1125], jin: [1115, 1234], western_xia: [1038, 1227], dali: [937, 1253], beyond: [0, 9999] };
/* 등급마다: r 도시가 미치는 거리(m), gate 가운데에서 성문까지, gates 성문의 방향, lou 누각이 섞이는 몫, lv 가장 높은 층, tower 나무 탑이 서는 몫 */
export const TIERS = {
  capital: { r: 4600, gate: 1900, gates: [0, 1, 2, 3], lou: .46, lv: 3, tower: .34, big: 1.2 },
  prefecture: { r: 2600, gate: 1050, gates: [0, 2], lou: .26, lv: 3, tower: .22, big: 1 },
  port: { r: 2600, gate: 950, gates: [0, 2], lou: .32, lv: 2, tower: .16, big: .95 },
  pass: { r: 1700, gate: 620, gates: [0, 1, 2, 3], lou: .12, lv: 2, tower: .10, big: 1.1 },
  county: { r: 1300, gate: 430, gates: [2], lou: .13, lv: 2, tower: .08, big: .8 },
};
export const TYPES = ['octagonal_pagoda', 'hexagonal_pagoda', 'square_pagoda', 'hall', 'timber_tower', 'stone_bridge', 'wooden_bridge', 'city_gate', 'tomb'];
/* 지붕의 꼴: st 0은 낮고 깊은 처마, 1은 가파르고 끝이 들린 처마 (town.js) */
export const ROOFS = { tang_deep_eaves: .10, gentle_heavy_eaves: .36, song_official: .62, slender_upturned_eaves: .95 };
/* 벽과 기와, 성벽의 빛깔. thatch 는 마을에서 이엉을 얹은 집의 몫. canal 은 물길에 다리를 넉넉히 놓는 고장 */
export const PALETTES = {
  bianliang_red_post_grey_tile: { wall: ['#e0d2b4', '#d5c4a2', '#dccba8'], roof: ['#5b6366', '#525b5f', '#646a69'], fort: 'earth', thatch: .22, bridge: 'rainbow' },
  north_fort_grey: { wall: ['#cdbf9f', '#c2b18f', '#bdb29c'], roof: ['#565c5e', '#4f5557', '#5e6260'], fort: 'brick', thatch: .20, bridge: 'hump' },
  shanxi_dark_wood_grey_wall: { wall: ['#c9c2b2', '#bfb6a3', '#d0c6b0'], roof: ['#545856', '#4b504f', '#5f615c'], fort: 'earth', thatch: .16, bridge: 'hump' },
  shandong_shrine_axis: { wall: ['#d8cbb0', '#cdbd9c', '#c5b797'], roof: ['#555c5d', '#4d5456', '#5d6260'], fort: 'brick', thatch: .24, bridge: 'hump' },
  jiangnan_white_wall_black_tile: { wall: ['#eee9dd', '#e9e3d4', '#f0ece2'], roof: ['#3d4347', '#363c40', '#454a4c'], fort: 'brick', thatch: .12, bridge: 'hump', canal: 1 },
  minnan_granite_red_tile: { wall: ['#cfc4b2', '#c7a78c', '#d8cdb9'], roof: ['#8d4f3a', '#7f4634', '#955b43'], fort: 'stone', thatch: .06, bridge: 'hump' },
  yangtze_timber: { wall: ['#dccfb4', '#cfb994', '#e2d8c2'], roof: ['#4c5355', '#454c4f', '#555a59'], fort: 'brick', thatch: .20, bridge: 'hump' },
  shu_timber: { wall: ['#dcd2bd', '#c9b18a', '#e3dac7'], roof: ['#4e5352', '#474c4c', '#585b57'], fort: 'stone', thatch: .26, bridge: 'hump' },
  lingnan_grey_brick: { wall: ['#bfb7a6', '#cdc3ae', '#d8ccb4'], roof: ['#4d5150', '#565a56', '#6a5a4c'], fort: 'brick', thatch: .18, bridge: 'hump' },
  dali_white_wall: { wall: ['#ece6d8', '#e4dcc8', '#d9ccb0'], roof: ['#565a59', '#4e5353', '#62625c'], fort: 'earth', thatch: .16, bridge: 'hump' },
  liao_north: { wall: ['#c9b894', '#bfa984', '#d2c4a4'], roof: ['#565b5b', '#4e5456', '#605f59'], fort: 'earth', thatch: .26, bridge: 'hump' },
  /* 하이허 하구: 갈대 이엉과 젖은 나무, 옅은 청회색 기와 */
  haihe_reed_thatch: { wall: ['#c4b592', '#b3a07c', '#cbbf9f'], roof: ['#626b6d', '#586164', '#6c7472'], fort: 'earth', thatch: .55, bridge: 'hump' },
  /* 태항산 기슭: 돌담과 황토벽 */
  taihang_stone_loess: { wall: ['#b9a27c', '#a89a86', '#c6a97c'], roof: ['#5f605c', '#565854', '#696860'], fort: 'stone', thatch: .30, bridge: 'hump' },
  loess_earth_wall: { wall: ['#c9a87a', '#c29c6c', '#d2b48a'], roof: ['#625f58', '#585751', '#6d675c'], fort: 'earth', thatch: .10, bridge: 'hump' },
  oasis_mud_brick: { wall: ['#c9a87a', '#c0a075', '#d1b388'], roof: ['#a98a63', '#a08059', '#b0926b'], fort: 'earth', thatch: 0, bridge: 'hump' },
  plateau_white_stone: { wall: ['#e6ded0', '#dcd2c0', '#cbbda4'], roof: ['#8d7a62', '#7f6f5a', '#99866c'], fort: 'stone', thatch: 0, bridge: 'hump' },
};
/* 점이 테두리 안인가: 짝수 홀수 셈 */
const inside = (R, x, y) => { let q = false; for (let i = 0, j = R.length - 2; i < R.length; j = i, i += 2) if ((R[i + 1] > y) !== (R[j + 1] > y) && x < (R[j] - R[i]) * (y - R[i + 1]) / (R[j + 1] - R[i + 1]) + R[i]) q = !q; return q; };
const BB = Object.entries(BORDER).map(([k, Rs]) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const R of Rs) for (let i = 0; i < R.length; i += 2) { b[0] = Math.min(b[0], R[i]); b[1] = Math.min(b[1], R[i + 1]); b[2] = Math.max(b[2], R[i]); b[3] = Math.max(b[3], R[i + 1]); } return [k, Rs, b]; });
const edge = (Rs, x, y) => { let m = 1e9; for (const R of Rs) for (let i = 0; i < R.length - 2; i += 2) { const k = Math.cos(y / 100 * rad), ax = (R[i] - x) * k, ay = R[i + 1] - y, dx = (R[i + 2] - R[i]) * k, dy = R[i + 3] - R[i + 1], t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(ax + dx * t, ay + dy * t)); } return m * M / 100; };
/* 선 자리의 성. 성긴 테두리 틈에 빠지면 15km 안에서 가장 가까운 성 */
export function provinceAt(lat, lon) { const x = lon * 100, y = lat * 100; for (const [k, Rs, b] of BB) if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && Rs.some((R) => inside(R, x, y))) return k; let n = null, m = 15e3; for (const [k, Rs, b] of BB) { if (x < b[0] - 20 || x > b[2] + 20 || y < b[1] - 20 || y > b[3] + 20) continue; const d = edge(Rs, x, y); if (d < m) { m = d; n = k; } } return n; }
const offBy = (prov, lat, lon) => { const e = BB.find((b) => b[0] === prov); return !e || e[1].some((R) => inside(R, lon * 100, lat * 100)) ? 0 : edge(e[1], lon * 100, lat * 100); };
const num = (x) => typeof x === 'number' && x === x && Math.abs(x) < 1e9;
/* 자료를 합치고 검사한다. 잘못된 기록은 그 기록만 버리고, 고칠 수 있는 것은 고치고, 의심스러운 것은 알린다. 게임은 멈추지 않는다 */
export function load({ provinces = PROVINCES, gaz = GAZ, cities = CITIES } = {}) {
  const issues = [], say = (level, code, id, msg) => { issues.push({ level, code, id, msg }); return false; }, P = {}, LM = [], CT = [], ids = new Set();
  const place = (o, id, prov) => { /* 좌표: 빠짐, 뒤바뀜, 나라 밖, 다른 성 */
    if (!num(o.lat) || !num(o.lon)) return say('error', 'COORD_MISSING', id, '좌표가 없어. GAZ에 위도와 경도를 넣어 줘');
    if ((o.lat > 60 || o.lat < 0) && o.lon >= 17 && o.lon <= 54) { [o.lat, o.lon] = [o.lon, o.lat]; if (o.ends) o.ends = o.ends.map(([a, b]) => (a > 60 ? [b, a] : [a, b])); say('fixed', 'COORD_SWAPPED', id, '위도와 경도가 뒤바뀌어 바로잡았어'); }
    if (o.lat < 17.9 || o.lat > 53.7 || o.lon < 73.4 || o.lon > 135.1) return say('error', 'COORD_OUTSIDE', id, `지도 밖이야: ${o.lat}, ${o.lon}`);
    const off = offBy(prov, o.lat, o.lon); if (off > 15e3) return say('error', 'COORD_PROVINCE', id, `${prov}에서 ${Math.round(off / 1000)}km 벗어났어. 실제로는 ${provinceAt(o.lat, o.lon)}`); return true; };
  const known = (v, set, code, id, what) => (v in set ? true : say('error', code, id, `${what}에 없는 값이야: ${v}`));
  for (const p of provinces) {
    const id = p.province; if (!id || !(id in BORDER)) { say('error', 'PROVINCE_UNKNOWN', String(id), '모르는 성 이름이야'); continue; } if (P[id]) { say('error', 'ID_DUPLICATE', id, '같은 성이 두 번 나와'); continue; }
    const era = list(p.era_tag).filter((e) => known(e, YEARS, 'ERA_UNKNOWN', id, 'era_tag')), tier = list(p.tier).filter((t) => known(t, TIERS, 'TIER_UNKNOWN', id, 'tier'));
    if (!era.length) { say('fixed', 'ERA_DEFAULT', id, 'era_tag가 비어 northern_song으로 뒀어'); era.push('northern_song'); } if (!tier.length) { say('fixed', 'TIER_DEFAULT', id, 'tier가 비어 county로 뒀어'); tier.push('county'); }
    const pal = known(p.palette_id, PALETTES, 'PALETTE_UNKNOWN', id, 'palette_id') ? p.palette_id : 'bianliang_red_post_grey_tile', rs = known(p.roof_style, ROOFS, 'ROOF_UNKNOWN', id, 'roof_style') ? p.roof_style : 'song_official'; P[id] = { ...p, era_tag: era, tier, palette_id: pal, roof_style: rs };
    for (const l of p.landmarks || []) {
      if (!l.id || !l.name) { say('error', 'FIELD_MISSING', l.id || l.name || id, 'id와 name은 꼭 있어야 해'); continue; } if (ids.has(l.id)) { say('error', 'ID_DUPLICATE', l.id, '같은 id가 두 번 나와'); continue; } ids.add(l.id); if (!TYPES.includes(l.type)) { say('error', 'TYPE_UNKNOWN', l.id, `모르는 건물 종류야: ${l.type}`); continue; }
      const o = { state: 'standing', sure: { c: 0, f: 0 }, hanja: '', text: '', ...(gaz[l.id] || {}), ...l, province: id, region: p.name_ko, palette_id: pal, roof_style: rs }; o.era_tag = l.era_tag || era[0]; if (!known(o.era_tag, YEARS, 'ERA_UNKNOWN', l.id, 'era_tag')) o.era_tag = era[0];
      if (o.near) { const q = LM.find((x) => x.id === o.near.id); if (!q) { say('error', 'NEAR_UNKNOWN', l.id, `기준 유적 ${o.near.id}이 앞에 없어`); continue; } o.lat = q.lat - o.near.s / M; o.lon = q.lon + o.near.e / (M * Math.cos(q.lat * rad)); }
      if (!place(o, l.id, id)) continue;
      if (o.stories !== undefined && !(Number.isInteger(o.stories) && o.stories >= 1 && o.stories <= 20)) { say('error', 'STORIES_RANGE', l.id, `층수가 이상해: ${o.stories}`); continue; } if (o.height_m !== undefined && !(o.height_m > 2 && o.height_m < 150)) { say('error', 'HEIGHT_RANGE', l.id, `높이가 이상해: ${o.height_m}m`); continue; }
      if (/pagoda/.test(l.type)) { if (!o.stories) { o.stories = 7; say('fixed', 'STORIES_DEFAULT', l.id, '층수가 없어 7층으로 뒀어'); } if (!o.height_m) { o.height_m = o.stories * 5.5; say('fixed', 'HEIGHT_DEFAULT', l.id, '높이가 없어 층마다 5.5m로 뒀어'); } if (!o.base_m) { o.base_m = o.height_m * .24; say('fixed', 'BASE_DEFAULT', l.id, '밑지름이 없어 높이의 0.24배로 뒀어'); } const k = o.height_m / o.base_m; if (k > 9 || k < 1.6) say('warn', 'SLENDER', l.id, `높이가 밑지름의 ${k.toFixed(1)}배야`); }
      if (/bridge/.test(l.type)) { if (!o.ends) { say('error', 'ENDS_MISSING', l.id, '다리는 양 끝 좌표(ends)가 있어야 해'); continue; } const len = metres(...o.ends[0], ...o.ends[1]); if (len < 4 || len > 5000) { say('error', 'LENGTH_RANGE', l.id, `양 끝 사이가 ${Math.round(len)}m야`); continue; } if (o.length_m && Math.abs(len / o.length_m - 1) > .25) say('warn', 'LENGTH_MISMATCH', l.id, `적힌 길이 ${o.length_m}m, 좌표로 잰 길이 ${Math.round(len)}m`); }
      const y = YEARS[o.era_tag]; if (o.year && (o.year < y[0] || o.year > y[1])) say('warn', 'YEAR_ERA', l.id, `${o.year}년은 ${o.era_tag}(${y[0]}~${y[1]}) 밖이야`); if (!o.sure.c) say('warn', 'COORD_UNSURE', l.id, '좌표가 어림이야'); if (!o.sure.f) say('warn', 'FORM_UNSURE', l.id, '치수나 꼴이 어림이야');
      const twin = LM.find((x) => metres(x.lat, x.lon, o.lat, o.lon) < 25); if (twin) say('warn', 'TOO_CLOSE', l.id, `${twin.id}와 25m 안에 겹쳐`); LM.push(o);
    }
  }
  const seen = new Set(); for (const [id, name, hanja, province, lat, lon, tier, era] of cities) { const o = { id, name, hanja, province, lat, lon, tier, era_tag: era || P[province]?.era_tag[0] }; if (seen.has(id)) { say('error', 'ID_DUPLICATE', id, '같은 도시가 두 번 나와'); continue; } seen.add(id); if (!P[province]) { say('error', 'PROVINCE_UNKNOWN', id, `모르는 성이야: ${province}`); continue; } if (!known(tier, TIERS, 'TIER_UNKNOWN', id, 'tier') || !known(o.era_tag, YEARS, 'ERA_UNKNOWN', id, 'era_tag') || !place(o, id, province)) continue; if (!P[province].tier.includes(tier)) say('warn', 'TIER_PROVINCE', id, `${province}의 tier 목록에 ${tier}가 없어`); CT.push(o); }
  return { provinces: P, cities: CT, landmarks: LM, issues };
}
/* 자리의 성, 도시, 시대를 한데 모은다. core 는 도시 한가운데 1, 끝 0 */
/* 고을 밖 작은 마을은 고장의 낯빛(region.js 의 hamlet)을 따른다 */
export const REGIONS_HAMLET = { Tianjin: 'haihe_reed_thatch', Hebei: 'taihang_stone_loess' };
export function context(D, lat, lon) { const prov = provinceAt(lat, lon), P = D.provinces[prov] || Object.values(D.provinces)[0]; let city = null, core = 0; for (const c of D.cities) { if (Math.abs(c.lat - lat) > .05) continue; const d = metres(lat, lon, c.lat, c.lon), k = 1 - d / TIERS[c.tier].r; if (k > core) { core = k; city = c; } } const era = city ? city.era_tag : P.era_tag[0]; return { prov, city, core, tier: city ? city.tier : null, era, palette: (!city && REGIONS_HAMLET[prov]) || P.palette_id, st: ROOFS[era === 'liao' || era === 'jin' ? 'tang_deep_eaves' : P.roof_style] }; }
/* 집 고르기. 지도의 넓이와 높이에 등급, 비탈, 물가를 얹는다.
   red(붉은 칠과 공포)는 벼슬집과 큰 가게에만 준다: 『송사』 여복지 「凡民庶家, 不得施重栱、藻井及五色文采爲飾」 */
export function pick({ tier, core, w, d, h, slope, water, palette, r, r2 }) {
  const T = tier ? TIERS[tier] : null, a = w * d, l = Math.max(w, d), P = PALETTES[palette]; let lou = (T ? T.lou * (.35 + .65 * Math.min(1, core * 1.6)) : .03) + (h > 9 ? .22 : h > 6.5 ? .08 : 0) + (water ? .22 : 0);
  let kind = a < 135 && l < 17 ? 'minga' : a < 330 && l < 22 ? 'minga' : 'court'; if (slope > .16) { lou *= .35; if (kind === 'court') kind = 'minga'; } if (water && kind === 'court' && a < 700) kind = 'lou'; if (kind === 'minga' && a > 38 && r < lou) kind = 'lou';
  let lv = 1; if (kind === 'lou') lv = T && T.lv > 2 && core > .35 && slope < .1 && r2 < .34 ? 3 : 2; const red = kind === 'minga' ? 0 : tier ? (r2 < (tier === 'capital' ? .72 : tier === 'county' ? .3 : .5) ? 1 : 0) : r2 < .10 ? 1 : 0;
  return { kind, lv, red, thatch: kind === 'minga' && !tier && a < 110 && r2 > 1 - P.thatch ? 1 : 0 };
}
/* 도시의 성문: 등급이 정한 방향과 거리. 정확한 자리는 땅을 본 뒤 life 쪽에서 가까운 길로 옮긴다 */
export const gatesOf = (c) => TIERS[c.tier].gates.map((q) => { const a = q * Math.PI / 2, r = TIERS[c.tier].gate; return { id: `gate_${c.id}_${q}`, name: `${c.name} ${['남', '동', '북', '서'][q]}문`, type: 'city_gate', tier: c.tier, city: c.id, province: c.province, era_tag: c.era_tag, a, lat: c.lat - Math.cos(a) * r / M, lon: c.lon + Math.sin(a) * r / (M * Math.cos(c.lat * rad)) }; });
