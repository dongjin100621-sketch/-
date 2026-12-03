/* 변경의 불씨 — 생산(3판): 품질 7단계, 석재 종류(돌덩이→석공 작업대→벽돌), 재료 고르기,
   연료(목재·마력 결정), 발효통(맥아즙·포도즙→에일·포도주), 식중독 위험, 조각(예술)과 마을 이야기,
   제련로, 서리 룬석(냉각), 의자·안락의자(편안함). */
(function () {
'use strict';
const G = globalThis.G, C = G.C;

/* ───────────── 품질 ───────────── */
G.QUAL = ['조악', '부족', '보통', '좋음', '훌륭', '걸작', '전설'];
const QM = {
  dmg: [0.8, 0.9, 1, 1.1, 1.2, 1.35, 1.5],
  armor: [0.6, 0.8, 1, 1.15, 1.3, 1.45, 1.8],
  val: [0.5, 0.75, 1, 1.25, 1.5, 2.5, 5],
  beauty: [-0.5, 0.5, 1, 1.5, 2, 3, 5],
  comfort: [0.75, 0.85, 1, 1.1, 1.2, 1.35, 1.5],
  rest: [0.85, 0.92, 1, 1.05, 1.1, 1.15, 1.25],
};
G.qMul = (k, q) => q == null ? 1 : QM[k][q];
G.qBeauty = q => q == null ? 1 : QM.beauty[q];
G.qName = q => q == null ? '' : G.QUAL[q];
/* 기술 → 품질: 평균 0.7+0.2×기술, 표준편차 약 1. 전설은 영감이나 아주 드문 경우만 */
G.rollQ = function (p, sk, bonus) {
  const lv = p ? G.lv(p, sk) : 4;
  const g = (G.rnd() + G.rnd() + G.rnd() - 1.5) * 1.4;
  let q = Math.round(0.7 + lv * 0.2 + g + (bonus || 0) + (p && p.sk && p.sk[sk] && p.sk[sk].pas ? 0.3 : 0));
  if (p && p.inspire && p.inspire.k === 'create') { q += 2; p.inspire = null; if (p.fac === 'col') G.msg(`${p.name.split(' ')[0]}의 창작 영감이 작품에 깃들었습니다.`, 'good'); }
  q = G.clamp(q, 0, 5);
  if (q === 5 && lv >= 16 && G.chance(0.1)) q = 6;
  return q;
};
const QUAL_CATS = { weapon: 1, apparel: 1 };
const isQualItem = k => { const d = G.ITEM[k]; return !!d && (QUAL_CATS[d.cat] || d.prost || d.art); };
const isQualBld = d => !d.wall && !d.door && d.layer !== 'floor' && (d.cat === 'furn' || d.cat === 'joy' || d.art || d.bed || d.comfort);

const _itemVal = G.itemVal;
G.itemVal = it => _itemVal(it) * G.qMul('val', it.q);
if (G.itemName) {
  const _itemName = G.itemName;
  G.itemName = it => _itemName(it) + (it.q != null ? ` (${G.QUAL[it.q]})` : '') + (it.mat && G.STONE[it.mat] && !it.t.startsWith('blk_') && !it.t.startsWith('chunk_') ? ` [${G.STONE[it.mat].name}]` : '');
}
G.meleeMul = (f => p => f(p) * G.qMul('dmg', p.q && p.q.weapon))(G.meleeMul || (() => 1));
G.rangedMul = p => G.qMul('dmg', p.q && p.q.weapon);
const _comfortT = G.comfort;
G.comfort = function (p) {
  const r = _comfortT(p); if (!p.q) return r;
  const extra = (p.armor && p.q.armor != null ? (G.APPAREL[p.armor].insul || 0) * (G.qMul('armor', p.q.armor) - 1) : 0) + (p.helm && p.q.helm != null ? (G.HELM[p.helm].insul || 0) * (G.qMul('armor', p.q.helm) - 1) : 0);
  return [r[0] - extra, r[1]];
};

/* ───────────── 석재 ───────────── */
G.STONE = {
  granite: { name: '화강암', item: 'stone', chunk: 'chunk_granite', col: '#8a8680', hp: 1, beauty: 0, work: 1 },
  marble: { name: '대리석', item: 'blk_marble', chunk: 'chunk_marble', col: '#e2ded6', hp: 0.75, beauty: 1, work: 1.1 },
  sandstone: { name: '사암', item: 'blk_sandstone', chunk: 'chunk_sandstone', col: '#c8a878', hp: 0.65, beauty: 0, work: 0.75 },
  slate: { name: '점판암', item: 'blk_slate', chunk: 'chunk_slate', col: '#5c6068', hp: 0.85, beauty: 0, work: 0.9 },
  limestone: { name: '석회암', item: 'blk_limestone', chunk: 'chunk_limestone', col: '#bab49e', hp: 0.95, beauty: 0, work: 1 },
};
G.ITEM.stone.name = '화강암 벽돌';
for (const k in G.STONE) {
  const s = G.STONE[k];
  if (k !== 'granite') G.ITEM[s.item] = { name: s.name + ' 벽돌', cat: 'mat', stack: 75, val: 1.5 + (k === 'marble' ? 0.3 : 0), block: k };
  G.ITEM.stone.block = 'granite';
  G.ITEM[s.chunk] = { name: s.name + ' 덩이', cat: 'chunk', stack: 1, val: 2, chunkOf: k, beauty: -1.5 };
  G.RECIPE['cut_' + k] = { name: s.name + ' 다듬기', ing: [{ any: [s.chunk], n: 1 }], out: { [s.item]: 15 }, work: 260, skill: 'craft', wt: 'craft' };
}
G.CATS.chunk = '돌덩이';
G.isBlock = k => !!(G.ITEM[k] && G.ITEM[k].block);
// 지도에 새 바위 종류
const ROCKS = { marble: '#a8a49c', sandstone: '#a08a66', slate: '#4e5258', limestone: '#9a9584' };
for (const k in ROCKS) if (G.RK[k] == null) { G.ROCK.push({ k, name: G.STONE[k].name, col: ROCKS[k], yield: { [G.STONE[k].chunk]: 1 }, work: Math.round(420 * G.STONE[k].work), stone: k }); G.RK[k] = G.ROCK.length - 1; }
G.ROCK[G.RK.granite].yield = { chunk_granite: 1 }; G.ROCK[G.RK.granite].stone = 'granite';

/* 청사진의 'stone' 비용은 고른 석재의 벽돌로 바뀐다 */
G.costKey = (b, k) => k === 'stone' && b.mat ? G.STONE[b.mat].item : k;
G.bpNeeds = function (b) {
  const d = G.BLD[b.t], out = {};
  for (const k in d.cost) { const kk = G.costKey(b, k); const n = d.cost[k] - (b.have[kk] || 0); if (n > 0) out[kk] = n; }
  return out;
};
const _placeBp = G.placeBp;
G.placeBp = function (k, i, mat) {
  const b = _placeBp(k, i);
  const d = G.BLD[k];
  if (d.cost.stone) b.mat = mat || (G.UI && G.UI.mat) || 'granite';
  return b;
};
const _removeBld = G.removeBld;
G.removeBld = function (b, refund) {
  if (refund && !b.bp && b.mat && b.mat !== 'granite') {
    const d = G.BLD[b.t];
    for (const k in d.cost) { const n = Math.floor(d.cost[k] * refund); if (n > 0) G.dropItem(b.i, G.costKey(b, k), n); }
    refund = 0;
  }
  _removeBld(b, refund);
};
const _maxHp = G.maxHp;
G.maxHp = b => _maxHp(b) * (b.mat ? G.STONE[b.mat].hp : 1);
G.workMul = b => b.mat ? G.STONE[b.mat].work : 1;
const _tileBeauty = G.tileBeauty;
G.tileBeauty = function (i) {
  let v = _tileBeauty(i);
  const b = G.bldAt(i); if (b && !b.bp && b.mat && G.STONE[b.mat].beauty) v += G.STONE[b.mat].beauty * (G.BLD[b.t].wall ? 0.5 : 1);
  if (b && !b.bp && b.q != null && !G.BLD[b.t].beauty && isQualBld(G.BLD[b.t])) v += (b.q - 2) * 0.4;
  return v;
};
// 가치: 재료와 품질
const _wealth = G.wealth;
G.wealth = function () {
  let w = _wealth();
  for (const b of G.S.blds.values()) if (!b.bp && b.q != null) { const d = G.BLD[b.t]; let base = 0; for (const k in d.cost) base += d.cost[k] * ((G.ITEM[k] && G.ITEM[k].val) || 1); w += base * (G.qMul('val', b.q) - 1); }
  return w;
};

/* 지도 만들 때: 화강암 자리에 2~3가지 석재를 큰 덩어리로 나눈다 */
function paintStones(S) {
  const rng = G.mkRng((S.seed || 1) * 7919 + 13);
  const all = ['granite', 'marble', 'sandstone', 'slate', 'limestone'];
  for (let k = all.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); [all[k], all[j]] = [all[j], all[k]]; }
  const kinds = all.slice(0, rng() < 0.5 ? 2 : 3);
  const W = S.W, H = S.H, seeds = [];
  for (let k = 0; k < 14; k++) seeds.push([rng() * W, rng() * H, kinds[k % kinds.length]]);
  const g = G.RK.granite;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = x + y * W; if (S.rock[i] !== g) continue;
    let best = null, bd = 1e9;
    for (const s of seeds) { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2; if (d < bd) { bd = d; best = s[2]; } }
    S.rock[i] = G.RK[best];
  }
  S.stones = kinds; S.prodV = 1;
}
const _newGame = G.newGame;
G.newGame = function (o) { _newGame(o); paintStones(G.S); initProd(G.S); G.rebuildCaches && G.rebuildCaches(); };
const _migrate = G.migrate;
G.migrate = function (S) {
  _migrate(S); G.S = S;
  if (!S.prodV) { S.stones = ['granite']; S.prodV = 1; }
  initProd(S);
};
function initProd(S) {
  if (!S.tales) S.tales = [];
  for (const b of S.blds.values()) { const d = G.BLD[b.t]; if (d.fuel && b.fuel == null) b.fuel = d.fuel.cap; }
  for (const p of S.pawns) if (p.sk && !p.sk.art && p.fac === 'col') p.sk.art = { lv: Math.floor(G.rnd() * 5), xp: 0, pas: 0 };
  for (const p of S.pawns) if (p.prio && p.prio.art == null) p.prio.art = G.canDo(p, 'art') ? 3 : 0;
}

/* ───────────── 예술 기술·일 ───────────── */
if (!G.SK.art) { G.SKILLS.push({ k: 'art', name: '예술' }); G.SK.art = G.SKILLS[G.SKILLS.length - 1]; }
if (!G.WORKS.some(w => w.k === 'art')) G.WORKS.splice(G.WORKS.findIndex(w => w.k === 'craft') + 1, 0, { k: 'art', name: '예술', skill: 'art', desc: '조각상 깎기' });
G.GIVERS.art = function (p) {
  const S = G.S, cands = [], have = new Set();
  for (const it of S.items.values()) if (!it.forb) have.add(it.t);
  for (const b of S.blds.values()) {
    const d = G.BLD[b.t]; if (!b.bp || !d.art) continue;
    const need = G.bpNeeds(b), keys = Object.keys(need);
    if (keys.length && !keys.some(k => have.has(k))) continue;
    cands.push({ i: b.i, key: 'b:' + b.id, b });
  }
  const c = G.nearestOf(p, cands, true);
  return c ? { type: 'build', b: c.b.id, key: c.key } : null;
};

/* 마을 이야기: 중요한 편지를 기록해 두었다가 조각에 새긴다 */
const TALE_T = /습격|죽음|결혼|합류|대봉화|용|비룡|수호자|역병|화재|지붕 붕괴|전설|영입|탄생|기적|작위/;
const _letter = G.letter;
G.letter = function (o) {
  _letter(o);
  const S = G.S; if (S && S.tales && o.title && TALE_T.test(o.title)) { S.tales.push({ d: G.dateText ? G.dateText() : '', t: o.title, x: (o.text || '').split('\n')[0].slice(0, 70) }); if (S.tales.length > 60) S.tales.shift(); }
};
const ART_FALLBACK = ['변경 땅에 처음 불을 지핀 날', '들판을 바라보는 개척민', '겨울밤 모닥불 곁의 사람들', '숲을 가르는 사슴', '이름 모를 기사의 결투'];

/* ───────────── 완성 시 품질 ───────────── */
const _complete = G.completeBld;
G.completeBld = function (b) {
  _complete(b);
  const d = G.BLD[b.t]; if (!d || d.layer === 'floor' || !G.S.blds.has(b.id)) return;
  const p = C.builder;
  if (isQualBld(d) && b.q == null) {
    b.q = G.rollQ(p, d.art ? 'art' : 'build');
    if (p && p.fac === 'col' && b.q >= 4) G.msg(`${p.name.split(' ')[0]}이(가) ${G.QUAL[b.q]} 품질의 ${d.name}을(를) 만들었습니다!`, 'good', b.i);
  }
  if (d.art) {
    const S = G.S, tl = S.tales.length ? S.tales[Math.floor(G.rnd() * S.tales.length)] : null;
    b.tale = tl ? `${tl.d}, ${tl.t} — ${tl.x}` : G.pick(ART_FALLBACK);
    b.artist = p ? p.name.split(' ')[0] : '';
    if (b.q >= 5) G.letter({ title: b.q === 6 ? '전설의 작품' : '걸작', kind: 'good', at: b.i, text: `${b.artist}이(가) ${G.QUAL[b.q]} ${d.name}을(를) 완성했습니다.\n새긴 이야기: ${b.tale}` });
  }
  if (d.fuel && b.fuel == null) b.fuel = d.fuel.cap * 0.5;
};
G.craftExtra = function (p, r, k, b) {
  const out = {};
  if (isQualItem(k)) out.q = G.rollQ(p, r.skill);
  const d = G.ITEM[k];
  if (d && d.meal) {
    let pois = Math.max(0.003, 0.05 - G.lv(p, 'cook') * 0.0038);
    const S = G.S; if (S.envReady && b) { let f = 0; for (const n of G.nbrs(b.i, true)) f += S.filth[n] || 0; pois += Math.min(0.08, f * 0.012); }
    out.pois = Math.round(pois * 1000) / 1000;
  }
  return Object.keys(out).length ? out : undefined;
};

/* ───────────── 연료 ───────────── */
const FUEL = {
  torch: { item: 'wood', cap: 10, day: 1 }, campfire: { item: 'wood', cap: 20, day: 3 }, fireplace: { item: 'wood', cap: 30, day: 4 },
  hearth: { item: 'wood', cap: 30, day: 3 }, smithy: { item: 'wood', cap: 40, day: 4 },
  ward: { item: 'mana', cap: 6, day: 0.5 }, manalamp: { item: 'mana', cap: 4, day: 0.35 }, sunlamp: { item: 'mana', cap: 8, day: 1.2 },
};
for (const k in FUEL) if (G.BLD[k]) G.BLD[k].fuel = FUEL[k];
G.fuelOk = b => { const d = G.BLD[b.t]; return !d.fuel || b.fuel == null || b.fuel > 0; };
G.bldLit = b => !b.bp && G.fuelOk(b);
function burnFuel() {
  const S = G.S; let out = null;
  for (const b of S.blds.values()) {
    const d = G.BLD[b.t]; if (b.bp || !d.fuel || b.fuel == null) continue;
    if (b.fuel <= 0) continue;
    b.fuel = Math.max(0, b.fuel - d.fuel.day / 24);
    if (b.fuel <= 0) { out = b; C.lightDirty = true; C.roomDirty = true; }
  }
  if (out) G.msg(`${G.BLD[out.t].name}의 ${G.josa(G.ITEM[G.BLD[out.t].fuel.item].name, '이', '가')} 다 떨어졌습니다.`, 'warn', out.i);
}
G.HOUR_HOOKS.push(burnFuel);
const _roomStats = G.roomStats;
G.roomStats = function () {
  _roomStats();
  for (const r of C.rooms || []) if (r) { r.cool = 0; r.coolTo = null; r.comfort = 0; }
  for (const b of G.S.blds.values()) {
    if (b.bp) continue; const d = G.BLD[b.t]; const r = G.roomAt(b.i); if (!r) continue;
    if (d.heat && !G.fuelOk(b)) r.heat -= d.heat;
    if (d.cool && G.fuelOk(b)) { r.cool = (r.cool || 0) + d.cool; r.coolTo = d.coolTo; }
    if (d.comfort) r.comfort = Math.max(r.comfort || 0, d.comfort);
  }
};
const _outHeat = G.updateOutHeat;
G.updateOutHeat = function () { _outHeat(); if (C.outHeat) C.outHeat = C.outHeat.filter(h => { const b = G.bldAt(h.i); return !b || G.fuelOk(b); }); };
G.HOUR_HOOKS.push(() => { if (G.updateOutHeat) G.updateOutHeat(); if (C.rooms) G.roomStats(); });

/* ───────────── 발효통 ───────────── */
Object.assign(G.ITEM, {
  wort: { name: '맥아즙', cat: 'mat', stack: 25, val: 4, rot: 20 },
  must: { name: '포도즙', cat: 'mat', stack: 25, val: 5, rot: 20 },
  lavish: { name: '호화로운 만찬', cat: 'food', stack: 10, val: 40, nut: 1, meal: true, rot: 6, thought: 'lavishmeal' },
});
if (!G.ITEM.wine) G.ITEM.wine = { name: '포도주', cat: 'joy', stack: 25, val: 18 };
G.FERM = { wort: { out: 'ale', name: '에일', days: 5 }, must: { out: 'wine', name: '포도주', days: 7 } };
G.RECIPE.ale = { name: '맥아즙 끓이기', ing: [{ any: ['hops'], n: 5 }], out: { wort: 3 }, work: 160, skill: 'cook', wt: 'cook' };
G.RECIPE.wine = { name: '포도즙 짜기', ing: [{ any: ['berries', 'grapes'].filter(k => G.ITEM[k]), n: 8 }], out: { must: 3 }, work: 160, skill: 'cook', wt: 'cook', req: 'brewing' };
G.RECIPE.lavish = { name: '호화로운 만찬', ing: [{ any: G.FOOD_PROT, n: 10 }, { any: G.FOOD_VEG, n: 10 }], out: { lavish: 1 }, work: 380, skill: 'cook', wt: 'cook', req: 'cuisine' };
G.BLD.hearth.recipes.push('lavish');
G.THOUGHT.lavishmeal = { name: '호화로운 만찬을 먹었다', v: 12, dur: 1 };
G.THOUGHT.wine = G.THOUGHT.wine || { name: '포도주 한잔', v: 10, dur: 0.5 };

/* ───────────── 건물·연구·제작법 ───────────── */
Object.assign(G.BLD, {
  stonecutter: { name: '석공 작업대', cat: 'prod', cost: { wood: 40 }, work: 300, hp: 160, bench: true, recipes: Object.keys(G.STONE).map(k => 'cut_' + k), desc: '돌덩이를 다듬어 벽돌을 만든다. 벽돌은 돌로 짓는 모든 것의 재료.' },
  smelter: { name: '제련로', cat: 'prod', cost: { stone: 60, iron: 10 }, work: 600, hp: 260, bench: true, heat: 150, light: 2, req: 'smithing', recipes: ['smelt'], desc: '낡은 쇠붙이 무기·갑옷을 녹여 철을 되찾는다.' },
  barrel: { name: '발효통', cat: 'prod', cost: { wood: 30 }, work: 200, hp: 100, barrel: 25, req: 'brewing', desc: '맥아즙(→에일)이나 포도즙(→포도주)을 담아 며칠 묵힌다. 7~32°C에서만 익는다.' },
  stool: { name: '나무 의자', cat: 'furn', cost: { wood: 15 }, work: 90, hp: 60, comfort: 0.5, seat: true, desc: '앉아서 먹고 쉬면 편안하다.' },
  armchair: { name: '안락의자', cat: 'furn', cost: { wood: 40, leather: 20 }, work: 300, hp: 100, comfort: 0.8, seat: true, beauty: 1, req: 'furwork', desc: '푹신한 의자. 아주 편안하다.' },
  frostrune: { name: '서리 룬석', cat: 'magic', cost: { stone: 40, mana: 4 }, work: 500, hp: 200, cool: 260, coolTo: -8, light: 1, req: 'wards', desc: '방을 차갑게 식힌다. 음식 저장고에 두면 잘 상하지 않는다(마력 결정 연료).' },
  statue_l: { name: '거대 조각상', cat: 'joy', cost: { stone: 180 }, work: 4200, hp: 600, beauty: 10, art: true, block: true, req: 'sculpture', desc: '예술 일을 맡은 정착민이 깎는다. 품질이 높을수록 아름답다.' },
});
if (G.BLD.statue) Object.assign(G.BLD.statue, { art: true, desc: '예술 일을 맡은 정착민이 그 자리에서 깎는다. 마을의 이야기를 새긴다.' });
if (!G.BLD.frostrune.fuel) G.BLD.frostrune.fuel = { item: 'mana', cap: 6, day: 1 };
G.RECIPE.smelt = { name: '쇠붙이 녹이기', ing: [{ any: ['dagger', 'sword', 'axe', 'mace', 'halberd', 'rapier', 'chain', 'plate', 'scalemail', 'ironhelm', 'greathelm', 'spear'].filter(k => G.ITEM[k]), n: 1 }], out: { iron: 15 }, work: 300, skill: 'craft', wt: 'craft' };
Object.assign(G.RESEARCH, {
  cuisine: { name: '미식', cost: 1600, req: ['cookery'], desc: '호화로운 만찬(기분 +12)' },
});
if (!G.RESEARCH.sculpture) G.RESEARCH.sculpture = { name: '조각술', cost: 1400, req: ['stonework'], desc: '조각상·거대 조각상' };
else G.RESEARCH.sculpture.desc = '조각상·거대 조각상(예술 일, 품질·이야기)';

/* ───────────── 운반: 연료 넣기·발효통 채우기/비우기 ───────────── */
function needFuel(b) { const d = G.BLD[b.t]; return d.fuel && b.fuel != null && b.fuel < d.fuel.cap * 0.5; }
function urgentFuel(b) { const d = G.BLD[b.t]; return d.fuel && b.fuel != null && b.fuel < d.fuel.cap * 0.2; }
function fermTemp(b) { const t = G.tileTemp(b.i); return t >= 7 && t <= 32; }
function haulExtra(p, urgent) {
  const S = G.S, cands = [];
  for (const b of S.blds.values()) {
    if (b.bp) continue; const d = G.BLD[b.t];
    if (d.fuel && (urgent ? urgentFuel(b) : needFuel(b)) && G.countItem(d.fuel.item) > 0) cands.push({ i: b.i, key: 'fuel:' + b.id, b, k: 'fuel' });
    if (!urgent && d.barrel) {
      const f = b.ferm;
      if (f && f.n > 0 && f.prog >= 1) cands.push({ i: b.i, key: 'barrel:' + b.id, b, k: 'empty' });
      else if (!f || (f.prog < 0.01 && f.n < d.barrel)) { const want = f ? [f.k] : Object.keys(G.FERM); if (want.some(k => G.countItem(k) > 0)) cands.push({ i: b.i, key: 'barrel:' + b.id, b, k: 'fill' }); }
    }
  }
  const c = G.nearestOf(p, cands, true);
  return c ? { type: 'supply', b: c.b.id, k: c.k, key: c.key } : null;
}
const _haul = G.GIVERS.haul;
G.GIVERS.haul = p => haulExtra(p, true) || _haul(p) || haulExtra(p, false);
// 연료가 바닥나기 직전이면 '불 관리'(소방) 일로도 넣는다: 소방은 맨 앞 일이라 바쁜 마을에서도 불이 꺼지지 않는다
const _fireG = G.GIVERS.fire;
G.GIVERS.fire = p => _fireG(p) || haulExtra(p, true);
const fw = G.WORKS.find(w => w.k === 'fire'); if (fw) { fw.name = '불 관리'; fw.desc = '불 끄기, 횃불·화덕에 연료 넣기'; }
G.JOBS.supply = function (p, j) {
  const S = G.S, b = S.blds.get(j.b); if (!b || b.bp) return false;
  const d = G.BLD[b.t];
  if (j.k === 'empty') {
    const r = G.goTo(p, b.i, { adj: true }); if (r === -1) return false; if (r !== 1) return;
    j.w = (j.w || 0) + 1; p.working = b.i; if (j.w < 60) return;
    const f = b.ferm; if (!f || f.prog < 1) return true;
    G.dropItem(G.ptile(p), G.FERM[f.k].out, f.n); b.ferm = null; G.learn(p, 'cook', 20);
    return true;
  }
  if (!j.s) {
    const wantK = j.k === 'fuel' ? [d.fuel.item] : (b.ferm ? [b.ferm.k] : Object.keys(G.FERM));
    const src = G.findItem(p, it => wantK.includes(it.t)); if (src == null || !G.reserve(p, 'item:' + src)) return false;
    j.src = src; j.s = 1;
  }
  if (j.s === 1) {
    const it = S.items.get(j.src); if (!it) { G.unres1(p, 'item:' + j.src); return false; }
    const r = G.goTo(p, j.src); if (r === -1) return false; if (r !== 1) return;
    const room = j.k === 'fuel' ? Math.ceil(d.fuel.cap - b.fuel) : d.barrel - (b.ferm ? b.ferm.n : 0);
    p.carry = G.takeItem(j.src, Math.max(1, Math.min(room, it.n))); G.unres1(p, 'item:' + j.src); j.s = 2; return;
  }
  if (!p.carry) return false;
  const r = G.goTo(p, b.i, { adj: true }); if (r === -1) return false; if (r !== 1) return;
  j.w = (j.w || 0) + 1; p.working = b.i; if (j.w < 40) return;
  if (j.k === 'fuel') { const was = b.fuel <= 0; b.fuel = Math.min(d.fuel.cap, b.fuel + p.carry.n); p.carry = null; if (was) { C.lightDirty = true; C.roomDirty = true; } return true; }
  if (!b.ferm) b.ferm = { k: p.carry.t, n: 0, prog: 0 };
  if (b.ferm.k !== p.carry.t) { G.dropCarry(p); return true; }
  const put = Math.min(d.barrel - b.ferm.n, p.carry.n); b.ferm.n += put; p.carry.n -= put;
  if (p.carry.n <= 0) p.carry = null; else G.dropCarry(p);
  return true;
};
G.HOUR_HOOKS.push(function ferment() {
  for (const b of G.S.blds.values()) {
    const f = b.ferm; if (!f || b.bp || f.prog >= 1 || f.n <= 0) continue;
    if (!fermTemp(b)) { f.paused = true; continue; } f.paused = false;
    // 반쯤 차면 바로 익히기 시작(채우는 중엔 시작하지 않는다)
    if (f.n < G.BLD[b.t].barrel * 0.5 && f.prog === 0) continue;
    f.prog = Math.min(1, f.prog + 1 / (G.FERM[f.k].days * 24));
    if (f.prog >= 1) G.msg(`발효통의 ${G.FERM[f.k].name}이(가) 다 익었습니다.`, 'good', b.i);
  }
});


/* ───────────── 편안함: 앉을 곳 ───────────── */
G.seatComfort = function (i) { const b = G.bldAt(i); if (!b || b.bp) return 0; const d = G.BLD[b.t]; return d.comfort ? d.comfort * G.qMul('comfort', b.q) : d.bed ? 0.6 * G.qMul('comfort', b.q) : 0; };
G.PASSABLE_SEAT = true;
})();
