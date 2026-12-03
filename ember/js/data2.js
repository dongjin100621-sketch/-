/* 변경의 불씨 — 확장 자료(2판): 생물군계, 세력, 새 지형·식물·동물·적, 투구, 무기·의복·음식, 건물, 제작법, 연구, 작업(교도·사육), 생각, 사건.
   data.js 의 표를 덮어쓰지 않고 뒤에 덧붙인다(배열 끝에 추가하므로 예전 저장의 번호가 그대로 유지된다). */
(function () {
'use strict';
const G = globalThis.G;
const add = (obj, more) => { for (const k in more) obj[k] = more[k]; };

/* ── 지형: 얼음 평원 ── */
G.TERRAIN.push({ k: 'ice', name: '얼음 평원', fert: 0, speed: 0.9, build: true, col: '#dfe7ec' });
G.TERRAIN.push({ k: 'mud', name: '진흙', fert: 0.8, speed: 0.7, build: true, col: '#5b4a33' });
G.TERRAIN.forEach((t, i) => { G.T[t.k] = i; });

/* ── 식물 ── */
G.PLANT.push(
  { k: 'palm', name: '야자나무', tree: true, grow: 12, yield: { wood: 18 }, work: 260, col: '#3f8a3a', evergreen: true },
  { k: 'cactus', name: '선인장', decor: true, grow: 14, work: 80, col: '#5f8a4a' },
  { k: 'pumpkin', name: '호박', crop: true, grow: 9, yield: { pumpkin: 18 }, work: 80, col: '#e08a2a', desc: '오래 보관되는 채소' },
  { k: 'rice', name: '벼', crop: true, grow: 6, yield: { rice: 12 }, work: 70, col: '#b8c860', wet: true, desc: '빨리 자람, 습지·진흙에서 잘 자람' },
  { k: 'grape', name: '포도', crop: true, grow: 11, yield: { grape: 14 }, work: 90, col: '#7a3a8a', req: 'viticulture', desc: '포도주 재료' },
  { k: 'mushroom', name: '동굴 버섯', crop: true, grow: 9, yield: { mushroom: 10 }, work: 70, col: '#c8b8a0', req: 'mycology', cave: true, desc: '빛이 없는 실내(바위 바닥 포함)에서만 자람' },
  { k: 'cotton', name: '목화', crop: true, grow: 10, yield: { fiber: 14 }, work: 70, col: '#f0f0e8', desc: '아마보다 섬유가 많음' },
);
G.PLANT.forEach((p, i) => { if (p) G.PL[p.k] = i; });
G.CROPS = G.PLANT.filter(p => p && p.crop).map(p => p.k);

/* ── 물건 ── */
add(G.ITEM, {
  wool: { name: '양모', cat: 'mat', stack: 75, val: 2.2 },
  egg: { name: '달걀', cat: 'food', stack: 75, val: 1.8, nut: 0.05, raw: true, meat: true, rot: 15 },
  milk: { name: '우유', cat: 'food', stack: 75, val: 1.6, nut: 0.05, raw: true, rot: 4 },
  pumpkin: { name: '호박', cat: 'food', stack: 75, val: 1.2, nut: 0.05, raw: true, veg: true, rot: 50 },
  rice: { name: '쌀', cat: 'food', stack: 75, val: 1.1, nut: 0.05, raw: true, veg: true, rot: 60 },
  grape: { name: '포도', cat: 'food', stack: 75, val: 1.6, nut: 0.05, raw: true, veg: true, rot: 8 },
  mushroom: { name: '동굴 버섯', cat: 'food', stack: 75, val: 1.4, nut: 0.05, raw: true, veg: true, rot: 12 },
  bread: { name: '빵', cat: 'food', stack: 20, val: 9, nut: 0.45, meal: true, rot: 14 },
  cheese: { name: '치즈', cat: 'food', stack: 20, val: 11, nut: 0.45, meal: true, rot: 70, thought: 'cheese' },
  wine: { name: '포도주', cat: 'joy', stack: 25, val: 22 },
});
G.FOOD_VEG = ['berries', 'grain', 'potato', 'pumpkin', 'rice', 'grape', 'mushroom'];
G.FOOD_PROT = ['meat', 'egg', 'milk'];

/* ── 무기 ── */
add(G.WEAPON, {
  mace: { name: '철퇴', melee: true, dmg: 15, cd: 56, pierce: 0.5, val: 150, col: '#a8acb4' },
  halberd: { name: '미늘창', melee: true, dmg: 21, cd: 72, val: 210, col: '#c0c4cc' },
  rapier: { name: '레이피어', melee: true, dmg: 11, cd: 31, val: 230, col: '#e8ecf4' },
  sling: { name: '투석끈', dmg: 6, cd: 50, range: 11, acc: -0.05, val: 20, col: '#8a6a48' },
  froststaff: { name: '서리 지팡이', dmg: 13, cd: 80, range: 15, acc: 0.08, magic: true, frost: true, val: 380, col: '#9ad8ff' },
  stormstaff: { name: '번개 지팡이', dmg: 16, cd: 95, range: 17, acc: 0.1, magic: true, chain: 2, val: 560, col: '#f0e870' },
});
/* ── 의복 ── */
add(G.APPAREL, {
  gambeson: { name: '누비 갑옷', insul: 14, armor: 0.18, val: 90, col: '#b8a888' },
  scalemail: { name: '용비늘 갑옷', insul: 16, armor: 0.66, val: 1400, col: '#c8402e' },
});
/* ── 투구(머리 한 칸) ── */
G.HELM = {
  lhat: { name: '가죽 모자', insul: 4, armor: 0.08, val: 35, col: '#7a5030' },
  furhat: { name: '털모자', insul: 12, armor: 0.04, val: 60, col: '#9a8468' },
  ironhelm: { name: '철 투구', insul: 1, armor: 0.26, val: 140, col: '#9aa0a8' },
  greathelm: { name: '기사 투구', insul: 2, armor: 0.4, speed: 0.97, val: 290, col: '#c4cad4' },
  wizhat: { name: '마법사 고깔', insul: 3, armor: 0.03, arcane: 1.15, val: 180, col: '#4a3c8a' },
  hood: { name: '두건', insul: 3, armor: 0.02, val: 10, col: '#6a2a2a' },
};
for (const k in G.WEAPON) if (k !== 'fists' && !G.ITEM[k]) G.ITEM[k] = { name: G.WEAPON[k].name, cat: 'weapon', stack: 1, val: G.WEAPON[k].val };
for (const k in G.APPAREL) if (!G.ITEM[k]) G.ITEM[k] = { name: G.APPAREL[k].name, cat: 'apparel', stack: 1, val: G.APPAREL[k].val };
for (const k in G.HELM) G.ITEM[k] = { name: G.HELM[k].name, cat: 'apparel', stack: 1, val: G.HELM[k].val, helm: true };

/* ── 동물·적 ── tame: 길들이기 어려움(0~1), prod: 길들이면 나오는 물건, guard: 적과 싸움, eats: 길들일 때 먹이 */
add(G.KINDS.wolf, { tame: 0.75, guard: true, eats: 'meat' });
add(G.KINDS.boar, { tame: 0.55, eats: 'veg' });
add(G.KINDS.deer, { tame: 0.6, eats: 'veg' });
add(G.KINDS.rabbit, { tame: 0.3, eats: 'veg' });
add(G.KINDS.bear, { tame: 0.9, guard: true, eats: 'meat' });
add(G.KINDS, {
  reindeer: { name: '순록', hp: 80, speed: 1.15, animal: true, size: 1, natural: { name: '뿔', dmg: 8, cd: 55 }, meat: 70, leather: 22, aggro: 0.1, col: '#8a7058', tame: 0.45, eats: 'veg', prod: { t: 'milk', n: 10, days: 2 } },
  grouse: { name: '멧닭', hp: 18, speed: 1, animal: true, size: 0.45, natural: { name: '부리', dmg: 2, cd: 40 }, meat: 6, leather: 0, aggro: 0, col: '#8a6a4a', tame: 0.2, eats: 'veg', prod: { t: 'egg', n: 6, days: 1 }, bird: true },
  wildsheep: { name: '야생 양', hp: 55, speed: 0.95, animal: true, size: 0.85, natural: { name: '머리', dmg: 4, cd: 50 }, meat: 40, leather: 10, aggro: 0.05, col: '#e8e2d4', tame: 0.3, eats: 'veg', prod: { t: 'wool', n: 25, days: 6 } },
  goat: { name: '산양', hp: 50, speed: 1.05, animal: true, size: 0.75, natural: { name: '뿔', dmg: 6, cd: 50 }, meat: 35, leather: 10, aggro: 0.2, col: '#b8aa94', tame: 0.35, eats: 'veg', prod: { t: 'milk', n: 8, days: 1.5 } },
  camel: { name: '낙타', hp: 110, speed: 1, animal: true, size: 1.2, natural: { name: '발굽', dmg: 8, cd: 60 }, meat: 90, leather: 30, aggro: 0.1, col: '#c8a070', tame: 0.4, eats: 'veg', prod: { t: 'milk', n: 12, days: 2 } },
  fennec: { name: '사막여우', hp: 22, speed: 1.3, animal: true, size: 0.45, natural: { name: '이빨', dmg: 3, cd: 40 }, meat: 7, leather: 4, aggro: 0.1, col: '#e0b878', tame: 0.4, eats: 'meat' },
  spider: { name: '거대 거미', hp: 90, speed: 1.15, animal: true, size: 1, natural: { name: '독니', dmg: 12, cd: 50 }, meat: 30, leather: 0, aggro: 1, col: '#3a3030', tame: 0.95, guard: true, eats: 'meat', pts: 45 },
  golem: { name: '돌 골렘', hp: 320, speed: 0.6, size: 1.5, natural: { name: '돌주먹', dmg: 30, cd: 90 }, pts: 220, noBleed: true, noPain: true, noCorpse: true, beast: true, golem: true },
  dwarf: { name: '난쟁이 전사', hp: 120, speed: 0.9, humanoid: true, size: 0.85, sk: [5, 9], gear: [['axe', 3], ['mace', 2], ['crossbow', 2]], armor: [['chain', 2], ['larmor', 1]], helm: [['ironhelm', 3], [null, 1]], pts: 70 },
  elf: { name: '숲엘프 궁수', hp: 85, speed: 1.15, humanoid: true, size: 1.05, skin: '#f0dcc4', sk: [5, 10], gear: [['longbow', 5], ['rapier', 1]], armor: [['larmor', 2], ['robe', 1]], helm: [['hood', 1], [null, 2]], pts: 55 },
});
add(G.KINDS.goblin, { helm: [['hood', 1], [null, 4]] });
add(G.KINDS.bandit, { helm: [['hood', 2], ['lhat', 2], ['ironhelm', 1], [null, 2]] });
add(G.KINDS.orc, { helm: [['ironhelm', 2], [null, 2]], gear: [['axe', 3], ['sword', 1], ['crossbow', 1], ['spear', 1], ['halberd', 1], ['mace', 1]] });
add(G.KINDS.skeleton, { helm: [['ironhelm', 1], [null, 3]] });

/* ── 생물군계 ── temp: 연평균 기온 기준(행성에서 덮어씀), trees: 나무 비율, forest: 숲 밀도, animals: [종, 무게] */
G.BIOMES = {
  temperate: { name: '온대림', col: '#5b8a3c', trees: { oak: 0.45, birch: 0.3, pine: 0.25 }, forest: 1, berry: 1, sand: 0, animals: [['deer', 5], ['rabbit', 6], ['boar', 2], ['bear', 0.6], ['wolf', 0.6], ['grouse', 3], ['wildsheep', 1.5], ['goat', 1]], desc: '사계절이 뚜렷하고 땅이 기름지다. 처음 하기에 알맞다.', grade: '쉬움' },
  boreal: { name: '한대 침엽수림', col: '#3c6a4c', trees: { pine: 0.8, birch: 0.2 }, forest: 1.1, berry: 0.6, animals: [['deer', 3], ['reindeer', 3], ['wolf', 1.5], ['bear', 1], ['rabbit', 5], ['grouse', 2]], desc: '짧은 여름과 긴 겨울. 나무는 많지만 농사철이 짧다.', grade: '보통' },
  tundra: { name: '툰드라', col: '#8c9a86', trees: { pine: 1 }, forest: 0.06, berry: 0.2, gravel: 0.35, fert: -0.25, animals: [['reindeer', 5], ['wolf', 1.5], ['rabbit', 2], ['grouse', 1]], desc: '얼어붙은 들판. 농사는 실내에서나 가능하다.', grade: '어려움' },
  icesheet: { name: '빙원', col: '#e2eaef', trees: {}, forest: 0, berry: 0, ice: 0.95, animals: [['reindeer', 0.5]], desc: '끝없는 얼음. 동굴 버섯과 사냥으로 버텨야 한다.', grade: '극한' },
  desert: { name: '사막', col: '#d8c08a', trees: { palm: 1 }, forest: 0.02, berry: 0.1, sand: 0.75, cactus: 0.04, animals: [['camel', 3], ['fennec', 3], ['rabbit', 1]], desc: '모래와 열기. 물가를 빼면 거의 아무것도 자라지 않는다.', grade: '어려움' },
  arid: { name: '건조 관목지', col: '#b6a868', trees: { oak: 0.6, birch: 0.4 }, forest: 0.18, berry: 0.6, sand: 0.25, gravel: 0.15, cactus: 0.01, animals: [['deer', 2], ['boar', 2], ['camel', 1], ['rabbit', 4], ['goat', 2]], desc: '덥고 메마르지만 농사는 일 년 내내 가능하다.', grade: '보통' },
  jungle: { name: '열대 우림', col: '#2c7838', trees: { palm: 0.4, oak: 0.6 }, forest: 1.7, berry: 1.4, animals: [['boar', 3], ['spider', 0.6], ['deer', 2], ['rabbit', 3], ['grouse', 3]], desc: '덥고 습하다. 나무와 열매가 넘치지만 병과 짐승이 많다.', grade: '보통' },
  swamp: { name: '늪지', col: '#4a6448', trees: { birch: 0.5, oak: 0.5 }, forest: 0.7, berry: 0.8, marsh: 0.32, mud: 0.2, animals: [['boar', 2], ['spider', 1], ['deer', 2], ['grouse', 2]], desc: '진흙과 습지. 벼가 잘 자라지만 건설할 땅이 적다.', grade: '어려움' },
  ocean: { name: '바다', col: '#2a4f7a', ocean: true },
};
G.HILLS = ['평지', '낮은 구릉', '높은 구릉', '산악'];

/* ── 세력 ── base: 처음 호의, perm: 늘 적대 */
G.FTYPES = {
  kingdom: { name: '제국', col: '#4a7ae0', base: 25, trader: 'kingdom', raid: null, never: true, names: ['아우렐리온 대제국', '세라핀 신성제국', '발하임 대제국', '루멘티아 대제국'] },
  dwarves: { name: '난쟁이 씨족', col: '#c8843a', base: 5, trader: 'dwarf', raid: 'dwarf', names: ['무쇠망치 씨족', '깊은굴 씨족', '잿빛수염 씨족', '붉은모루 씨족'] },
  elves: { name: '숲엘프 회합', col: '#5ac878', base: -5, trader: 'elf', raid: 'elf', names: ['달그늘 회합', '은잎 회합', '고요숲 회합'] },
  goblins: { name: '고블린 부족', col: '#7aa04e', base: -80, perm: true, raid: 'goblin', names: ['썩은이빨 부족', '검은귀 부족', '진흙발 부족', '독버섯 부족'] },
  bandits: { name: '산적단', col: '#b83a3a', base: -70, perm: true, raid: 'bandit', names: ['붉은두건단', '외눈 갈까마귀단', '녹슨칼 무리'] },
  orcs: { name: '오크 부족', col: '#556a3a', base: -90, perm: true, raid: 'orc', minDay: 12, names: ['피도끼 부족', '해골북 부족', '부서진산 부족'] },
};

/* ── 작업·기술 ── */
G.SKILLS.push({ k: 'animals', name: '조련' });
G.SK.animals = G.SKILLS[G.SKILLS.length - 1];
G.WORKS.splice(1, 0, { k: 'warden', name: '교도', skill: 'social', desc: '죄수 포획·식사·영입 설득' });
G.WORKS.splice(4, 0, { k: 'animals', name: '사육', skill: 'animals', desc: '동물 길들이기' });
G.STORIES.child.push({ name: '양치기 소년·소녀', sk: { animals: 3, plant: 1 } }, { name: '마구간 아이', sk: { animals: 2, build: 1 } });
G.STORIES.adult.push({ name: '조련사', sk: { animals: 5, melee: 1 } }, { name: '감옥지기', sk: { social: 3, melee: 3 } }, { name: '사냥꾼', sk: { shoot: 4, animals: 3 } }, { name: '수도원 의사', sk: { med: 6, intel: 2 }, no: ['hunt'] });
for (const s of G.STORIES.child.concat(G.STORIES.adult)) if (/목동|숲지기/.test(s.name)) s.sk.animals = (s.sk.animals || 0) + 2;

/* ── 건물 ── */
add(G.BLD, {
  medbed: { name: '의료용 침대', cat: 'furn', cost: { wood: 40, fiber: 15 }, work: 400, hp: 140, bed: true, med: true, col: '#d8e0e8', req: 'medicine2', desc: '회복이 빠르고 치료가 잘 된다.' },
  statue: { name: '조각상', cat: 'joy', cost: { stone: 60 }, work: 900, hp: 300, beauty: 4, req: 'sculpture', desc: '방을 아름답게 만든다(방 품격 크게 상승).' },
  planter: { name: '화분', cat: 'furn', cost: { wood: 10 }, work: 80, hp: 40, beauty: 1, desc: '방을 조금 아름답게 만든다.' },
  banner: { name: '깃발', cat: 'furn', cost: { wood: 10, fiber: 10 }, work: 90, hp: 50, beauty: 1.5, desc: '마을의 깃발. 방 품격이 오른다.' },
  manalamp: { name: '마력등', cat: 'magic', cost: { stone: 10, mana: 2 }, work: 200, hp: 80, light: 6, beauty: 1, req: 'runes', desc: '연기 없이 푸른 빛을 낸다.' },
  ballista: { name: '쇠뇌 망루', cat: 'def', cost: { wood: 60, iron: 25, stone: 20 }, work: 900, hp: 380, block: true, turret: { dmg: 22, range: 21, cd: 150, min: 3, proj: true, undead: 1 }, req: 'siegecraft', desc: '멀리 있는 적에게 큰 화살을 쏜다(가까운 적은 못 쏨).' },
  fence: { name: '울타리', cat: 'struct', cost: { wood: 3 }, work: 50, hp: 80, slow: 4, desc: '지나갈 수는 있지만 매우 느려진다. 길들인 동물을 가둔다.' },
  pyre: { name: '화장대', cat: 'misc', cost: { wood: 30 }, work: 150, hp: 60, pyre: true, desc: '시체를 태운다(무덤 대신). 한 번에 하나씩.' },
});
G.BLD.study.recipes = null;
G.BLD.hearth.recipes = ['meal', 'feast', 'ration', 'bread', 'cheese'];
G.BLD.brewery.recipes = ['ale', 'wine'];
G.BLD.smithy.recipes = ['dagger', 'sword', 'axe', 'mace', 'halberd', 'rapier', 'silversword', 'chain', 'plate', 'scalemail', 'ironhelm', 'greathelm'];
G.BLD.tailor.recipes = ['tunic', 'gambeson', 'larmor', 'fur', 'robe', 'lhat', 'furhat', 'wizhat'];
G.BLD.workbench.recipes = ['club', 'spear', 'sling', 'shortbow', 'longbow', 'crossbow'];
G.BLD.arcane.recipes = ['potion', 'firestaff', 'froststaff', 'stormstaff'];
G.BLD.campfire.recipes = ['meal'];
G.BLD.bed.beauty = 0; G.BLD.table.beauty = 0.5; G.BLD.shrine.beauty = 3; G.BLD.fireplace.beauty = 1.5;

/* ── 제작법 ── */
const V = G.FOOD_VEG, P = G.FOOD_PROT;
G.RECIPE.meal.ing = [{ any: V.concat(P), n: 10 }];
G.RECIPE.feast.ing = [{ any: P, n: 6 }, { any: V, n: 6 }];
G.RECIPE.ration.ing = [{ any: V.concat(P), n: 12 }];
for (const k of ['tunic', 'robe']) G.RECIPE[k].ing.forEach(sp => { if (sp.any.includes('fiber')) sp.any = ['fiber', 'wool']; });
add(G.RECIPE, {
  bread: { name: '빵', ing: [{ any: ['grain', 'rice'], n: 10 }], out: { bread: 2 }, work: 200, skill: 'cook', wt: 'cook', req: 'baking' },
  cheese: { name: '치즈', ing: [{ any: ['milk'], n: 10 }], out: { cheese: 2 }, work: 260, skill: 'cook', wt: 'cook', req: 'cheesemaking' },
  wine: { name: '포도주', ing: [{ any: ['grape'], n: 6 }], out: { wine: 2 }, work: 240, skill: 'cook', wt: 'cook', req: 'viticulture' },
  mace: { name: '철퇴', ing: [{ any: ['iron'], n: 40 }, { any: ['wood'], n: 10 }], out: { mace: 1 }, work: 850, skill: 'craft', wt: 'craft', req: 'polearms' },
  halberd: { name: '미늘창', ing: [{ any: ['iron'], n: 50 }, { any: ['wood'], n: 30 }], out: { halberd: 1 }, work: 1100, skill: 'craft', wt: 'craft', req: 'polearms' },
  rapier: { name: '레이피어', ing: [{ any: ['iron'], n: 35 }, { any: ['silver'], n: 5 }], out: { rapier: 1 }, work: 1100, skill: 'craft', wt: 'craft', req: 'fencing' },
  sling: { name: '투석끈', ing: [{ any: ['leather', 'fiber', 'wool'], n: 15 }], out: { sling: 1 }, work: 250, skill: 'craft', wt: 'craft' },
  froststaff: { name: '서리 지팡이', ing: [{ any: ['wood'], n: 30 }, { any: ['mana'], n: 10 }], out: { froststaff: 1 }, work: 1300, skill: 'arcane', wt: 'arcane', req: 'frost' },
  stormstaff: { name: '번개 지팡이', ing: [{ any: ['wood'], n: 30 }, { any: ['mana'], n: 16 }, { any: ['silver'], n: 10 }], out: { stormstaff: 1 }, work: 1700, skill: 'arcane', wt: 'arcane', req: 'storm' },
  gambeson: { name: '누비 갑옷', ing: [{ any: ['fiber', 'wool'], n: 50 }], out: { gambeson: 1 }, work: 600, skill: 'craft', wt: 'craft' },
  scalemail: { name: '용비늘 갑옷', ing: [{ any: ['scale'], n: 40 }, { any: ['iron'], n: 30 }], out: { scalemail: 1 }, work: 3000, skill: 'craft', wt: 'craft', req: 'dragonscale' },
  lhat: { name: '가죽 모자', ing: [{ any: ['leather'], n: 15 }], out: { lhat: 1 }, work: 250, skill: 'craft', wt: 'craft' },
  furhat: { name: '털모자', ing: [{ any: ['leather', 'wool'], n: 25 }], out: { furhat: 1 }, work: 350, skill: 'craft', wt: 'craft', req: 'furwork' },
  wizhat: { name: '마법사 고깔', ing: [{ any: ['fiber', 'wool'], n: 20 }, { any: ['mana'], n: 2 }], out: { wizhat: 1 }, work: 600, skill: 'craft', wt: 'craft', req: 'runes' },
  ironhelm: { name: '철 투구', ing: [{ any: ['iron'], n: 30 }], out: { ironhelm: 1 }, work: 600, skill: 'craft', wt: 'craft', req: 'helmcraft' },
  greathelm: { name: '기사 투구', ing: [{ any: ['iron'], n: 60 }], out: { greathelm: 1 }, work: 1200, skill: 'craft', wt: 'craft', req: 'plate' },
});

/* ── 연구 ── */
add(G.RESEARCH, {
  husbandry: { name: '축산', cost: 1000, req: [], desc: '길들이기 성공률 +50%, 동물 산물 +30%' },
  baking: { name: '제빵', cost: 900, req: ['cookery'], desc: '빵(곡물·쌀 → 오래가는 음식)' },
  cheesemaking: { name: '치즈 제조', cost: 1100, req: ['husbandry'], desc: '치즈(우유 → 아주 오래가는 음식)' },
  viticulture: { name: '포도 재배', cost: 1400, req: ['brewing'], desc: '포도·포도주' },
  mycology: { name: '버섯 재배', cost: 1500, req: ['herbal'], desc: '동굴 버섯(빛 없는 실내 농사)' },
  medicine2: { name: '의학', cost: 2400, req: ['herbal'], desc: '의료용 침대, 치료 품질 +15%' },
  sculpture: { name: '조각술', cost: 1300, req: ['stonework'], desc: '조각상' },
  helmcraft: { name: '투구 제작', cost: 1500, req: ['smithing'], desc: '철 투구' },
  polearms: { name: '장병기', cost: 1800, req: ['smithing'], desc: '철퇴(갑옷 관통)·미늘창' },
  fencing: { name: '검술', cost: 2000, req: ['smithing'], desc: '레이피어(빠른 찌르기)' },
  siegecraft: { name: '공성술', cost: 3500, req: ['fortify', 'crossbow'], desc: '쇠뇌 망루' },
  dragonscale: { name: '용비늘 세공', cost: 5000, req: ['plate'], desc: '용비늘 갑옷(용 비늘 필요)' },
  runes: { name: '룬 각인', cost: 3600, req: ['wards'], arc: true, desc: '마력등·마법사 고깔' },
  frost: { name: '서리 마법', cost: 4200, req: ['arcane1'], arc: true, desc: '서리 지팡이(맞은 적이 느려짐)' },
  storm: { name: '번개 마법', cost: 6000, req: ['fire'], arc: true, desc: '번개 지팡이(주변 적에게 번개가 튐)' },
});
G.RESEARCH.plate.desc += '·기사 투구';

/* ── 생각 ── */
add(G.THOUGHT, {
  cheese: { name: '고소한 치즈', v: 3, dur: 0.5 },
  wine: { name: '포도주 한잔', v: 11, dur: 0.6 },
  aurora: { name: '오로라를 봄', v: 7, dur: 1 },
  grand_room: { name: '근사한 침실', v: 8 },
  nice_dining: { name: '멋진 식당에서 식사', v: 4, dur: 0.5 },
  ugly_room: { name: '누추한 침실', v: -3 },
  prisoner_joined: { name: '새 식구', v: 3, dur: 2 },
  pet_died: { name: '동물 친구의 죽음', v: -5, dur: 3 },
  ash_sky: { name: '잿빛 하늘', v: -4 },
});
G.HEDIFF_EXTRA = { flu: { name: '독감', tend: true } };
})();
