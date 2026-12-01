/* 변경의 불씨 — 정의 자료: 지형·암석·식물·물건·무기·의복·건물·제작법·연구·기술·특성·내력·종족·생각 */
(function () {
'use strict';
const G = globalThis.G = globalThis.G || {};

/* ── 지형 ── fert: 비옥도, speed: 이동 속도 배율, build: 건설 가능 */
G.TERRAIN = [
  { k: 'soil', name: '흙', fert: 1, speed: 1, build: true, col: '#5f6d38' },
  { k: 'rich', name: '비옥한 흙', fert: 1.4, speed: 1, build: true, col: '#47592a' },
  { k: 'gravel', name: '자갈땅', fert: 0.6, speed: 1, build: true, col: '#7d7766' },
  { k: 'sand', name: '모래', fert: 0.15, speed: 0.85, build: true, col: '#c9b383' },
  { k: 'marsh', name: '습지', fert: 0.5, speed: 0.5, build: false, col: '#435437' },
  { k: 'shallow', name: '얕은 물', fert: 0, speed: 0.4, build: false, col: '#4e7d9e', water: true },
  { k: 'deep', name: '깊은 물', fert: 0, speed: 0, build: false, col: '#2b4d75', water: true, block: true },
  { k: 'rockfloor', name: '바위 바닥', fert: 0, speed: 1, build: true, col: '#6c6864' },
];
G.T = {}; G.TERRAIN.forEach((t, i) => { G.T[t.k] = i; });

/* ── 암석(채굴 가능한 벽) ── */
G.ROCK = [null,
  { k: 'granite', name: '화강암', col: '#77736e', yield: { stone: 6 }, work: 420 },
  { k: 'iron', name: '철광맥', col: '#746a64', ore: '#c07a4a', yield: { iron: 12 }, work: 620 },
  { k: 'silver', name: '은광맥', col: '#77736e', ore: '#e4e8f0', yield: { silver: 9 }, work: 700 },
  { k: 'gold', name: '금광맥', col: '#77736e', ore: '#f2c84b', yield: { gold: 35 }, work: 720 },
  { k: 'mana', name: '마력 결정맥', col: '#6a6578', ore: '#8fe3ff', yield: { mana: 4 }, work: 820, glow: true },
];
G.RK = {}; G.ROCK.forEach((r, i) => { if (r) G.RK[r.k] = i; });

/* ── 식물 ── grow: 다 자라는 데 걸리는 날(비옥도 1, 따뜻할 때) */
G.PLANT = [null,
  { k: 'oak', name: '참나무', tree: true, grow: 16, yield: { wood: 26 }, work: 320, col: '#3d6a2c' },
  { k: 'pine', name: '전나무', tree: true, grow: 13, yield: { wood: 22 }, work: 280, col: '#2c5a3a', evergreen: true },
  { k: 'birch', name: '자작나무', tree: true, grow: 11, yield: { wood: 18 }, work: 240, col: '#6c8f3a' },
  { k: 'berry', name: '산딸기 덤불', wild: true, harvest: true, grow: 9, yield: { berries: 10 }, work: 90, regrow: 0.3, col: '#4a6b32' },
  { k: 'grass', name: '풀', decor: true, grow: 3, work: 20, col: '#6f8a3e' },
  { k: 'shrub', name: '관목', decor: true, grow: 7, work: 60, col: '#55733a' },
  { k: 'herbw', name: '야생 약초', wild: true, harvest: true, grow: 10, yield: { herbs: 3 }, work: 80, col: '#5e8a4a' },
  { k: 'wheat', name: '밀', crop: true, grow: 9, yield: { grain: 16 }, work: 70, col: '#d6b553', desc: '오래 보관되는 곡물' },
  { k: 'potato', name: '감자', crop: true, grow: 7, yield: { potato: 11 }, work: 70, col: '#6b8a3a', poorOk: true, desc: '척박한 땅에서도 잘 자람' },
  { k: 'flax', name: '아마', crop: true, grow: 9, yield: { fiber: 10 }, work: 70, col: '#7f9fd0', desc: '옷감이 되는 섬유' },
  { k: 'herb', name: '약초', crop: true, grow: 10, yield: { herbs: 5 }, work: 80, col: '#4f9a5a', req: 'herbal', desc: '상처약 재료' },
  { k: 'hops', name: '홉', crop: true, grow: 8, yield: { hops: 10 }, work: 70, col: '#8fc05a', req: 'brewing', desc: '에일 재료' },
  { k: 'manabloom', name: '마력꽃', crop: true, grow: 12, yield: { mana: 2 }, work: 120, col: '#8a7fe0', req: 'manabloom', desc: '마력 결정을 맺는 꽃' },
];
G.PL = {}; G.PLANT.forEach((p, i) => { if (p) G.PL[p.k] = i; });
G.CROPS = G.PLANT.filter(p => p && p.crop).map(p => p.k);

G.FLOOR = [null, { k: 'wood', name: '나무 바닥', col: '#8a6a44' }, { k: 'stone', name: '돌 바닥', col: '#8f8c86' }];

/* ── 물건 ── cat: 비축소 분류 */
G.CATS = { food: '음식', mat: '자재', med: '의약품', weapon: '무기', apparel: '의복', gold: '금화', joy: '기호품', carcass: '동물 사체', corpse: '사람 시체' };
G.ITEM = {
  wood: { name: '목재', cat: 'mat', stack: 75, val: 1.2 },
  stone: { name: '석재', cat: 'mat', stack: 75, val: 1.5 },
  iron: { name: '철', cat: 'mat', stack: 75, val: 4 },
  silver: { name: '은', cat: 'mat', stack: 75, val: 7 },
  gold: { name: '금화', cat: 'gold', stack: 500, val: 1 },
  mana: { name: '마력 결정', cat: 'mat', stack: 50, val: 15 },
  fiber: { name: '아마 섬유', cat: 'mat', stack: 75, val: 1.6 },
  leather: { name: '가죽', cat: 'mat', stack: 75, val: 2.5 },
  scale: { name: '용 비늘', cat: 'mat', stack: 50, val: 60 },
  herbs: { name: '약초', cat: 'med', stack: 50, val: 3, rot: 30 },
  medicine: { name: '상처약', cat: 'med', stack: 25, val: 15, med: 0.6 },
  potion: { name: '치유 물약', cat: 'med', stack: 10, val: 45, med: 1.1 },
  berries: { name: '산딸기', cat: 'food', stack: 75, val: 1.5, nut: 0.05, raw: true, veg: true, rot: 10 },
  grain: { name: '밀', cat: 'food', stack: 75, val: 1.2, nut: 0.05, raw: true, veg: true, rot: 60 },
  potato: { name: '감자', cat: 'food', stack: 75, val: 1.2, nut: 0.05, raw: true, veg: true, rot: 40 },
  meat: { name: '고기', cat: 'food', stack: 75, val: 2, nut: 0.05, raw: true, meat: true, rot: 4 },
  hops: { name: '홉', cat: 'mat', stack: 75, val: 1.5, rot: 40 },
  meal: { name: '간단한 식사', cat: 'food', stack: 10, val: 15, nut: 0.9, meal: true, rot: 6 },
  ration: { name: '행군 식량', cat: 'food', stack: 20, val: 18, nut: 0.8, meal: true },
  feast: { name: '푸짐한 식사', cat: 'food', stack: 10, val: 25, nut: 1, meal: true, rot: 6, thought: 'finemeal' },
  ale: { name: '에일', cat: 'joy', stack: 25, val: 12 },
  carcass: { name: '사체', cat: 'carcass', stack: 1, val: 5, rot: 3 },
  corpse: { name: '시체', cat: 'corpse', stack: 1, val: 0, rot: 5 },
};

/* ── 무기 ── cd: 공격 간격(틱), range: 사거리(칸) */
G.WEAPON = {
  fists: { name: '맨주먹', melee: true, dmg: 5, cd: 45 },
  club: { name: '몽둥이', melee: true, dmg: 9, cd: 50, val: 30, col: '#8a6238' },
  dagger: { name: '단검', melee: true, dmg: 8, cd: 34, val: 70, col: '#c8ccd4' },
  spear: { name: '창', melee: true, dmg: 11, cd: 52, val: 60, col: '#a8a49a' },
  sword: { name: '장검', melee: true, dmg: 15, cd: 50, val: 160, col: '#d8dde6' },
  axe: { name: '전투 도끼', melee: true, dmg: 19, cd: 64, val: 170, col: '#b8bcc4' },
  silversword: { name: '은검', melee: true, dmg: 16, cd: 48, undead: 2.2, val: 320, col: '#f2f5ff' },
  shortbow: { name: '짧은 활', dmg: 8, cd: 56, range: 13, acc: 0, val: 55, col: '#9b6a3a' },
  longbow: { name: '장궁', dmg: 11, cd: 70, range: 21, acc: 0.05, val: 110, col: '#7a4f2a' },
  crossbow: { name: '석궁', dmg: 17, cd: 110, range: 17, acc: 0.1, val: 190, col: '#6b5a48' },
  firestaff: { name: '화염 지팡이', dmg: 18, cd: 85, range: 16, acc: 0.05, magic: true, splash: 1, val: 420, col: '#ff8a3a' },
};
/* ── 의복(몸에 한 벌) ── insul: 추위 견딤(°C), armor: 피해 감소율 */
G.APPAREL = {
  tunic: { name: '아마 튜닉', insul: 9, armor: 0.05, val: 40, col: '#a8946a' },
  larmor: { name: '가죽 갑옷', insul: 11, armor: 0.22, val: 120, col: '#7a5030' },
  fur: { name: '모피 외투', insul: 27, armor: 0.12, val: 150, col: '#8c7458' },
  chain: { name: '사슬 갑옷', insul: 3, armor: 0.42, speed: 0.95, val: 330, col: '#9aa0a8' },
  plate: { name: '판금 갑옷', insul: 4, armor: 0.62, speed: 0.85, val: 620, col: '#c4cad4' },
  robe: { name: '마법사 로브', insul: 13, armor: 0.08, arcane: 1.3, val: 260, col: '#4a3c8a' },
  rags: { name: '누더기', insul: 4, armor: 0.02, val: 5, col: '#6a5a48' },
};
for (const k in G.WEAPON) if (k !== 'fists') G.ITEM[k] = { name: G.WEAPON[k].name, cat: 'weapon', stack: 1, val: G.WEAPON[k].val };
for (const k in G.APPAREL) G.ITEM[k] = { name: G.APPAREL[k].name, cat: 'apparel', stack: 1, val: G.APPAREL[k].val };

/* ── 건물 ── cat: 건축 메뉴 분류 */
G.BCATS = { struct: '구조물', furn: '가구', prod: '생산', joy: '오락', def: '방어', magic: '마법', floor: '바닥', misc: '기타' };
G.BLD = {
  wall_wood: { name: '나무 벽', cat: 'struct', cost: { wood: 5 }, work: 110, hp: 220, block: true, wall: true, col: '#7b5634', desc: '빠르게 세우는 벽. 불화살에 약하진 않지만 단단하지도 않다.' },
  wall_stone: { name: '석벽', cat: 'struct', cost: { stone: 5 }, work: 260, hp: 650, block: true, wall: true, col: '#8a8680', req: 'stonework', desc: '튼튼한 돌벽.' },
  door_wood: { name: '나무 문', cat: 'struct', cost: { wood: 12 }, work: 150, hp: 200, door: true, col: '#8b5e34', desc: '정착민만 지나다닐 수 있다. 적은 부수고 들어온다.' },
  door_iron: { name: '철문', cat: 'struct', cost: { iron: 25, stone: 10 }, work: 320, hp: 750, door: true, col: '#5f646c', req: 'smithing', desc: '아주 단단한 문.' },
  barricade: { name: '목책', cat: 'def', cost: { wood: 10 }, work: 90, hp: 160, cover: true, slow: 2.5, col: '#7a5a34', desc: '지나갈 수 있지만 느려진다. 뒤에 선 사람이 화살을 덜 맞는다.' },
  trap: { name: '가시 덫', cat: 'def', cost: { wood: 25 }, work: 200, hp: 80, trap: { dmg: 34 }, req: 'traps', desc: '적이 밟으면 큰 피해. 하루 뒤 다시 장전된다. 정착민은 밟지 않는다.' },
  ward: { name: '수호석', cat: 'magic', cost: { stone: 30, mana: 10 }, work: 600, hp: 420, block: true, turret: { dmg: 11, range: 8.5, cd: 80, undead: 2 }, light: 3, req: 'wards', desc: '가까운 적에게 번개를 내리친다. 언데드에게 두 배.' },
  floor_wood: { name: '나무 바닥', cat: 'floor', layer: 'floor', floor: 1, cost: { wood: 3 }, work: 40, desc: '걷기 편하고 방이 쾌적해진다.' },
  floor_stone: { name: '돌 바닥', cat: 'floor', layer: 'floor', floor: 2, cost: { stone: 3 }, work: 70, req: 'stonework', desc: '튼튼하고 깔끔한 바닥.' },
  bed: { name: '나무 침대', cat: 'furn', cost: { wood: 30 }, work: 220, hp: 120, bed: true, col: '#7c5a3a', desc: '정착민 한 명이 잔다. 다친 사람도 여기서 회복한다.' },
  table: { name: '식탁', cat: 'furn', cost: { wood: 24 }, work: 160, hp: 100, table: true, col: '#8a6440', desc: '식탁 없이 먹으면 기분이 나빠진다.' },
  torch: { name: '횃불', cat: 'furn', cost: { wood: 3 }, work: 40, hp: 40, light: 5, desc: '밤을 밝힌다.' },
  fireplace: { name: '벽난로', cat: 'furn', cost: { stone: 40 }, work: 280, hp: 250, heat: 700, light: 4, req: 'stonework', desc: '방을 데운다(작은 방일수록 효과가 크다).' },
  campfire: { name: '모닥불', cat: 'prod', cost: { wood: 20 }, work: 60, hp: 60, heat: 320, outheat: 12, light: 6, bench: true, recipes: ['meal'], desc: '간단한 식사를 요리한다. 바깥에선 둘레를 데우고, 방 안에 두면 방을 데운다.' },
  hearth: { name: '요리 화덕', cat: 'prod', cost: { stone: 30, wood: 10 }, work: 300, hp: 220, heat: 160, light: 3, bench: true, recipes: ['meal', 'feast', 'ration'], req: 'cookery', desc: '푸짐한 식사와, 상하지 않는 행군 식량(훈제·염장)을 만든다.' },
  butcher: { name: '도살대', cat: 'prod', cost: { wood: 30 }, work: 160, hp: 100, bench: true, recipes: ['butcher'], desc: '동물 사체를 고기와 가죽으로 나눈다.' },
  workbench: { name: '목공 작업대', cat: 'prod', cost: { wood: 50 }, work: 300, hp: 150, bench: true, recipes: ['club', 'spear', 'shortbow', 'longbow', 'crossbow'], desc: '나무 무기와 활을 만든다.' },
  tailor: { name: '재봉대', cat: 'prod', cost: { wood: 40 }, work: 250, hp: 120, bench: true, recipes: ['tunic', 'larmor', 'fur', 'robe'], desc: '옷과 가죽 갑옷을 만든다.' },
  smithy: { name: '대장간', cat: 'prod', cost: { stone: 50, iron: 25 }, work: 500, hp: 300, bench: true, heat: 200, light: 3, recipes: ['dagger', 'sword', 'axe', 'silversword', 'chain', 'plate'], req: 'smithing', desc: '쇠붙이 무기와 갑옷을 만든다.' },
  apothecary: { name: '약제대', cat: 'prod', cost: { wood: 30 }, work: 220, hp: 100, bench: true, recipes: ['medicine'], req: 'herbal', desc: '약초로 상처약을 빚는다.' },
  brewery: { name: '양조통', cat: 'prod', cost: { wood: 40 }, work: 250, hp: 120, bench: true, recipes: ['ale'], req: 'brewing', desc: '홉으로 에일을 빚는다.' },
  study: { name: '서재', cat: 'prod', cost: { wood: 60 }, work: 400, hp: 120, bench: true, research: true, desc: '학문을 연구한다.' },
  arcane: { name: '비전 탁자', cat: 'magic', cost: { wood: 40, mana: 6 }, work: 500, hp: 150, bench: true, research: true, arc: true, light: 2, recipes: ['potion', 'firestaff'], req: 'arcane1', desc: '비전 연구와 연금술·마법 도구 제작.' },
  horseshoe: { name: '편자 던지기', cat: 'joy', cost: { wood: 30 }, work: 150, hp: 80, joy: '편자 던지기', joyRate: 1, desc: '여가 활동.' },
  boardgame: { name: '전략판 탁자', cat: 'joy', cost: { wood: 45 }, work: 220, hp: 90, joy: '전략판 놀이', joyRate: 1.25, desc: '여가 활동.' },
  shrine: { name: '달의 성소', cat: 'joy', cost: { stone: 40, silver: 10 }, work: 400, hp: 200, joy: '기도', joyRate: 1.35, thought: 'prayed', light: 2, req: 'devotion', desc: '기도하면 마음이 편안해진다.' },
  grave: { name: '무덤', cat: 'misc', cost: {}, work: 220, hp: 100, grave: true, desc: '시체 한 구를 묻는다. 묻지 않은 시체는 정착민의 기분을 해친다.' },
  beacon: { name: '대봉화탑', cat: 'misc', cost: { stone: 300, iron: 120, mana: 30, gold: 600 }, work: 5000, hp: 2400, block: true, beacon: true, light: 9, req: 'charter', desc: '불을 붙이면 왕국에 신호가 간다. 10일 동안 버티면 승리.' },
};

/* ── 제작법 ── wt: 작업 종류, out: 결과물 */
G.RECIPE = {
  meal: { name: '간단한 식사', ing: [{ any: ['berries', 'grain', 'potato', 'meat'], n: 10 }], out: { meal: 1 }, work: 140, skill: 'cook', wt: 'cook' },
  feast: { name: '푸짐한 식사', ing: [{ any: ['meat'], n: 6 }, { any: ['berries', 'grain', 'potato'], n: 6 }], out: { feast: 1 }, work: 240, skill: 'cook', wt: 'cook', req: 'cookery' },
  ration: { name: '행군 식량', ing: [{ any: ['meat', 'berries', 'grain', 'potato'], n: 12 }], out: { ration: 1 }, work: 300, skill: 'cook', wt: 'cook', req: 'cookery' },
  butcher: { name: '사체 해체', ing: [{ any: ['carcass'], n: 1 }], out: 'butcher', work: 180, skill: 'cook', wt: 'cook' },
  club: { name: '몽둥이', ing: [{ any: ['wood'], n: 25 }], out: { club: 1 }, work: 300, skill: 'craft', wt: 'craft' },
  spear: { name: '창', ing: [{ any: ['wood'], n: 20 }, { any: ['iron'], n: 10 }], out: { spear: 1 }, work: 450, skill: 'craft', wt: 'craft' },
  shortbow: { name: '짧은 활', ing: [{ any: ['wood'], n: 35 }], out: { shortbow: 1 }, work: 500, skill: 'craft', wt: 'craft' },
  longbow: { name: '장궁', ing: [{ any: ['wood'], n: 60 }], out: { longbow: 1 }, work: 800, skill: 'craft', wt: 'craft', req: 'longbow' },
  crossbow: { name: '석궁', ing: [{ any: ['wood'], n: 30 }, { any: ['iron'], n: 35 }], out: { crossbow: 1 }, work: 1000, skill: 'craft', wt: 'craft', req: 'crossbow' },
  dagger: { name: '단검', ing: [{ any: ['iron'], n: 20 }], out: { dagger: 1 }, work: 400, skill: 'craft', wt: 'craft' },
  sword: { name: '장검', ing: [{ any: ['iron'], n: 45 }], out: { sword: 1 }, work: 900, skill: 'craft', wt: 'craft' },
  axe: { name: '전투 도끼', ing: [{ any: ['iron'], n: 50 }, { any: ['wood'], n: 10 }], out: { axe: 1 }, work: 900, skill: 'craft', wt: 'craft' },
  silversword: { name: '은검', ing: [{ any: ['iron'], n: 20 }, { any: ['silver'], n: 35 }], out: { silversword: 1 }, work: 1200, skill: 'craft', wt: 'craft', req: 'silverwork' },
  chain: { name: '사슬 갑옷', ing: [{ any: ['iron'], n: 80 }], out: { chain: 1 }, work: 1400, skill: 'craft', wt: 'craft', req: 'chain' },
  plate: { name: '판금 갑옷', ing: [{ any: ['iron'], n: 140 }, { any: ['silver'], n: 10 }], out: { plate: 1 }, work: 2400, skill: 'craft', wt: 'craft', req: 'plate' },
  tunic: { name: '아마 튜닉', ing: [{ any: ['fiber'], n: 30 }], out: { tunic: 1 }, work: 400, skill: 'craft', wt: 'craft' },
  larmor: { name: '가죽 갑옷', ing: [{ any: ['leather'], n: 50 }], out: { larmor: 1 }, work: 600, skill: 'craft', wt: 'craft' },
  fur: { name: '모피 외투', ing: [{ any: ['leather'], n: 60 }], out: { fur: 1 }, work: 700, skill: 'craft', wt: 'craft', req: 'furwork' },
  robe: { name: '마법사 로브', ing: [{ any: ['fiber'], n: 40 }, { any: ['mana'], n: 3 }], out: { robe: 1 }, work: 900, skill: 'craft', wt: 'craft', req: 'arcane1' },
  medicine: { name: '상처약', ing: [{ any: ['herbs'], n: 3 }], out: { medicine: 1 }, work: 200, skill: 'med', wt: 'craft' },
  ale: { name: '에일', ing: [{ any: ['hops'], n: 5 }], out: { ale: 2 }, work: 180, skill: 'cook', wt: 'cook' },
  potion: { name: '치유 물약', ing: [{ any: ['herbs'], n: 2 }, { any: ['mana'], n: 1 }], out: { potion: 1 }, work: 320, skill: 'arcane', wt: 'arcane', req: 'alchemy' },
  firestaff: { name: '화염 지팡이', ing: [{ any: ['wood'], n: 30 }, { any: ['mana'], n: 8 }], out: { firestaff: 1 }, work: 1200, skill: 'arcane', wt: 'arcane', req: 'fire' },
};

/* ── 연구 ── arc: 비전 탁자에서 비전 기술로 연구 */
G.RESEARCH = {
  stonework: { name: '석공술', cost: 1300, req: [], desc: '석벽·돌 바닥·벽난로' },
  cookery: { name: '요리법', cost: 1100, req: [], desc: '요리 화덕·푸짐한 식사·행군 식량(상하지 않음)' },
  herbal: { name: '약초학', cost: 1200, req: [], desc: '약초 재배·약제대·상처약' },
  furwork: { name: '모피 가공', cost: 900, req: [], desc: '모피 외투' },
  traps: { name: '함정술', cost: 1100, req: [], desc: '가시 덫' },
  longbow: { name: '장궁술', cost: 1600, req: [], desc: '장궁' },
  brewing: { name: '양조', cost: 1500, req: ['cookery'], desc: '홉 재배·양조통·에일' },
  devotion: { name: '달의 신앙', cost: 1300, req: [], desc: '달의 성소' },
  smithing: { name: '대장술', cost: 2200, req: ['stonework'], desc: '대장간·단검·장검·전투 도끼·철문' },
  chain: { name: '사슬 갑옷', cost: 2600, req: ['smithing'], desc: '사슬 갑옷' },
  crossbow: { name: '석궁', cost: 2800, req: ['smithing', 'longbow'], desc: '석궁' },
  silverwork: { name: '은 세공', cost: 2600, req: ['smithing'], desc: '은검(언데드에게 큰 피해)' },
  plate: { name: '판금 갑옷', cost: 5000, req: ['chain'], desc: '판금 갑옷' },
  fortify: { name: '성곽 축조', cost: 3200, req: ['stonework', 'traps'], desc: '벽·문 내구도 +50%' },
  arcane1: { name: '비전학 기초', cost: 2600, req: [], desc: '비전 탁자·마법사 로브' },
  alchemy: { name: '연금술', cost: 2600, req: ['arcane1', 'herbal'], arc: true, desc: '치유 물약' },
  manabloom: { name: '마력꽃 재배', cost: 3000, req: ['arcane1'], arc: true, desc: '마력꽃(마력 결정 수확)' },
  wards: { name: '수호 결계', cost: 4200, req: ['arcane1'], arc: true, desc: '수호석' },
  fire: { name: '화염 마법', cost: 4600, req: ['arcane1'], arc: true, desc: '화염 지팡이' },
  charter: { name: '왕국 칙허장', cost: 9000, req: ['fortify', 'plate', 'wards'], desc: '대봉화탑 — 승리로 가는 길' },
};

/* ── 기술·작업 ── */
G.SKILLS = [
  { k: 'melee', name: '근접전' }, { k: 'shoot', name: '궁술' }, { k: 'build', name: '건설' }, { k: 'mine', name: '채굴' },
  { k: 'cook', name: '요리' }, { k: 'plant', name: '재배' }, { k: 'craft', name: '제작' }, { k: 'med', name: '의술' },
  { k: 'intel', name: '학문' }, { k: 'arcane', name: '비전' }, { k: 'social', name: '사교' },
];
G.SK = {}; G.SKILLS.forEach(s => { G.SK[s.k] = s; });
G.WORKS = [
  { k: 'doctor', name: '의료', skill: 'med', desc: '치료, 쓰러진 동료 구조' },
  { k: 'cook', name: '요리', skill: 'cook', desc: '요리·도살·양조' },
  { k: 'hunt', name: '사냥', skill: 'shoot', desc: '사냥 지정 동물', violent: true },
  { k: 'build', name: '건설', skill: 'build', desc: '건설·해체·수리' },
  { k: 'grow', name: '재배', skill: 'plant', desc: '경작지 파종·수확' },
  { k: 'mine', name: '채굴', skill: 'mine', desc: '채굴 지정 바위' },
  { k: 'cut', name: '벌목', skill: 'plant', desc: '나무 베기·야생 식물 수확' },
  { k: 'craft', name: '제작', skill: 'craft', desc: '작업대 작업' },
  { k: 'arcane', name: '비전', skill: 'arcane', desc: '비전 탁자 작업·비전 연구' },
  { k: 'research', name: '연구', skill: 'intel', desc: '서재 연구' },
  { k: 'haul', name: '운반', skill: null, desc: '물건 옮기기·시체 매장' },
];

/* ── 특성 ── */
G.TRAITS = {
  diligent: { name: '근면', desc: '작업 속도 +20%', work: 1.2, x: 'lazy' },
  lazy: { name: '게으름', desc: '작업 속도 -20%', work: 0.8, x: 'diligent' },
  optimist: { name: '낙천가', desc: '기분 +10', mood: 10, x: 'pessimist' },
  pessimist: { name: '비관주의', desc: '기분 -10', mood: -10, x: 'optimist' },
  tough: { name: '강인함', desc: '받는 피해 -40%', dmgTaken: 0.6 },
  wimp: { name: '엄살쟁이', desc: '작은 통증에도 쓰러진다', painMul: 1.8, x: 'tough' },
  swift: { name: '날쌘 발', desc: '이동 속도 +20%', speed: 1.2, x: 'slow' },
  slow: { name: '느린 걸음', desc: '이동 속도 -20%', speed: 0.8, x: 'swift' },
  pacifist: { name: '평화주의자', desc: '싸우거나 사냥하지 않는다', noViolence: true, x: 'brawler' },
  brawler: { name: '싸움꾼', desc: '근접 명중 +20%. 활을 들면 기분이 나쁘다', brawler: true, x: 'pacifist' },
  gourmand: { name: '대식가', desc: '배가 1.5배 빨리 고프다', hunger: 1.5 },
  ascetic: { name: '금욕주의자', desc: '맨바닥·날음식에 불만이 없다', ascetic: true },
  nightowl: { name: '올빼미', desc: '밤에 일하고 낮에 잔다', nightowl: true },
  mageborn: { name: '마력 친화', desc: '비전 작업·마법 위력 +40%', arcane: 1.4 },
  greenthumb: { name: '초록 손', desc: '재배·벌목 속도 +30%', plant: 1.3 },
  steady: { name: '강철 신경', desc: '정신 붕괴 기준 -8', breakMod: -8, x: 'volatile' },
  volatile: { name: '예민함', desc: '정신 붕괴 기준 +8', breakMod: 8, x: 'steady' },
};

/* ── 내력: sk 기술 보너스, no 못 하는 작업 ── */
G.STORIES = {
  child: [
    { name: '방앗간 집 아이', sk: { plant: 2, cook: 1 } },
    { name: '대장장이의 도제', sk: { craft: 3, melee: 1 } },
    { name: '수도원 고아', sk: { intel: 2, med: 2 } },
    { name: '사냥꾼 집안 아이', sk: { shoot: 3, plant: 1 } },
    { name: '항구의 소매치기', sk: { melee: 1, social: 2 } },
    { name: '마법탑의 시동', sk: { arcane: 3, intel: 1 } },
    { name: '광부촌 아이', sk: { mine: 3, build: 1 } },
    { name: '몰락한 귀족가 막내', sk: { social: 3, intel: 1 }, no: ['haul'] },
    { name: '목동', sk: { plant: 1, shoot: 2 } },
    { name: '여관집 심부름꾼', sk: { cook: 2, social: 1 } },
    { name: '떠돌이 극단 아이', sk: { social: 2, melee: 1 } },
    { name: '약초꾼의 손주', sk: { med: 2, plant: 2 } },
  ],
  adult: [
    { name: '용병', sk: { melee: 4, shoot: 3 }, no: ['cook'] },
    { name: '떠돌이 학자', sk: { intel: 5, arcane: 2 }, no: ['mine'] },
    { name: '농부', sk: { plant: 5, cook: 2 } },
    { name: '석공', sk: { build: 5, mine: 3 } },
    { name: '산파', sk: { med: 5, social: 2 } },
    { name: '파문당한 마법사', sk: { arcane: 6, intel: 3 }, no: ['haul'] },
    { name: '숲지기', sk: { shoot: 4, plant: 3 } },
    { name: '영주관 요리사', sk: { cook: 6, social: 1 } },
    { name: '갑옷장이', sk: { craft: 5, build: 2 } },
    { name: '음유시인', sk: { social: 5, arcane: 1 }, no: ['mine'] },
    { name: '퇴역 기사', sk: { melee: 6, social: 2 }, no: ['haul', 'cut'] },
    { name: '광산 감독', sk: { mine: 5, build: 2 } },
    { name: '탈영한 궁수', sk: { shoot: 5, melee: 1 } },
    { name: '수도사', sk: { intel: 3, med: 3 }, no: ['hunt'] },
    { name: '목수', sk: { build: 4, craft: 3 } },
    { name: '행상인', sk: { social: 4, intel: 1 } },
    { name: '밀렵꾼', sk: { shoot: 3, cook: 2 } },
    { name: '연금술사의 조수', sk: { arcane: 3, med: 2 } },
  ],
};
G.NAMES = ['에드릭', '브란', '이졸데', '마렌', '토르빈', '엘가', '오스윈', '리세트', '하랄', '세릴', '고드윈', '베리스', '아델', '카이라', '롤란',
  '미라벨', '군힐드', '오도', '릴리안', '바르톨', '에스메', '레오릭', '시그리드', '알드레드', '네리사', '코르빈', '윌로', '태멀린', '플로라', '디어드리',
  '헤일', '아스트리드', '기욤', '로위나', '울프릭', '세렌', '마틸다', '케드릭', '이본', '라그나', '오필', '베아트릭스', '단테르', '그웬', '휴버트', '엘로웬'];
G.EPITHET = ['', '', '', '붉은손', '외눈', '늑대발', '잿빛', '조용한', '떠돌이', '곰가죽', '은방울', '서리', '갈대', '부엉이'];

/* ── 종족·생물 ── pts: 습격 점수, natural: 타고난 공격 */
G.KINDS = {
  human: { name: '사람', hp: 100, speed: 1, humanoid: true },
  goblin: { name: '고블린', hp: 55, speed: 1.1, humanoid: true, size: 0.8, skin: '#7aa04e', sk: [2, 5], gear: [['club', 3], ['spear', 2], ['shortbow', 3], ['dagger', 1]], armor: [['rags', 5], [null, 3]], pts: 22 },
  bandit: { name: '산적', hp: 100, speed: 1, humanoid: true, sk: [3, 7], gear: [['club', 2], ['spear', 2], ['sword', 1], ['shortbow', 3], ['longbow', 1]], armor: [['tunic', 3], ['larmor', 2], ['rags', 1]], pts: 40 },
  orc: { name: '오크 전사', hp: 150, speed: 0.95, humanoid: true, size: 1.15, skin: '#55703c', sk: [5, 9], gear: [['axe', 3], ['sword', 1], ['crossbow', 1], ['spear', 1]], armor: [['larmor', 2], ['chain', 1]], pts: 75 },
  skeleton: { name: '해골 병사', hp: 60, speed: 0.8, humanoid: true, undead: true, noBleed: true, noPain: true, skin: '#e8e2cf', sk: [3, 6], gear: [['sword', 2], ['spear', 2], ['shortbow', 1], ['club', 1]], armor: [[null, 1]], pts: 34, noCorpse: true },
  troll: { name: '숲 트롤', hp: 340, speed: 0.8, size: 1.6, natural: { name: '주먹', dmg: 26, cd: 75 }, regen: true, pts: 170, meat: 120, leather: 50, beast: true },
  wolf: { name: '늑대', hp: 55, speed: 1.4, animal: true, size: 0.8, natural: { name: '이빨', dmg: 9, cd: 40 }, meat: 30, leather: 12, aggro: 1, col: '#77736c', pts: 30 },
  boar: { name: '멧돼지', hp: 75, speed: 1, animal: true, size: 0.85, natural: { name: '엄니', dmg: 11, cd: 50 }, meat: 45, leather: 15, aggro: 0.5, col: '#5a4232' },
  deer: { name: '사슴', hp: 60, speed: 1.3, animal: true, size: 0.95, natural: { name: '뿔', dmg: 5, cd: 50 }, meat: 55, leather: 18, aggro: 0, col: '#a0764a' },
  rabbit: { name: '산토끼', hp: 20, speed: 1.2, animal: true, size: 0.45, natural: { name: '이빨', dmg: 2, cd: 40 }, meat: 8, leather: 3, aggro: 0, col: '#9c8a74' },
  bear: { name: '불곰', hp: 210, speed: 1, animal: true, size: 1.3, natural: { name: '발톱', dmg: 22, cd: 60 }, meat: 110, leather: 40, aggro: 0.9, col: '#5c3d28' },
  wyrm: { name: '붉은 비룡', hp: 1500, speed: 1, size: 2.6, fly: true, natural: { name: '발톱', dmg: 38, cd: 70 }, breath: { dmg: 22, range: 12, cd: 160, splash: 1 }, pts: 900, meat: 200, scale: 25, beast: true },
};

/* ── 생각(기분) ── v: 기분 변화, dur: 지속(일), stack: 최대 중첩 */
G.THOUGHT = {
  hungry: { name: '배고픔', v: -6 }, starving: { name: '굶주림', v: -20 },
  tired: { name: '피곤함', v: -5 }, exhausted: { name: '탈진', v: -14 },
  bored: { name: '무료함', v: -5 }, joyless: { name: '삶에 낙이 없음', v: -12 },
  cold: { name: '추위', v: -6 }, hot: { name: '더위', v: -6 },
  pain: { name: '통증', v: -6 }, painbad: { name: '심한 통증', v: -14 },
  soaked: { name: '비에 젖음', v: -2 },
  eclipse: { name: '검은 달이 떴다', v: -5 },
  beacon: { name: '대봉화가 타오른다', v: 6 },
  corpses: { name: '묻지 못한 시체', v: -4 },
  brawlerbow: { name: '활은 싫다', v: -8 },
  nice_room: { name: '쾌적한 침실', v: 4 },
  rawfood: { name: '날음식을 먹음', v: -7, dur: 1 },
  notable: { name: '식탁 없이 먹음', v: -3, dur: 0.5 },
  finemeal: { name: '푸짐한 식사', v: 6, dur: 1 },
  ale: { name: '에일 한잔', v: 8, dur: 0.5 },
  slept_out: { name: '야외에서 잠', v: -4, dur: 1 },
  slept_ground: { name: '맨바닥에서 잠', v: -3, dur: 1 },
  slept_cold: { name: '추운 곳에서 잠', v: -5, dur: 1 },
  col_died: { name: '동료의 죽음', v: -12, dur: 6, stack: 3 },
  victory: { name: '습격을 물리침', v: 7, dur: 3 },
  prayed: { name: '기도로 마음을 다스림', v: 5, dur: 1 },
  catharsis: { name: '카타르시스', v: 18, dur: 2 },
  bard: { name: '음유시인의 노래', v: 8, dur: 2 },
  rescued: { name: '거둬 준 은혜', v: 10, dur: 4 },
  feast_day: { name: '수확 잔치', v: 10, dur: 2 },
  harsh_life: { name: '고된 변경살이', v: 0 },
};

/* 정신 붕괴 */
G.MENTAL = {
  daze: { name: '멍하니 방황', desc: '정신이 나가 이리저리 떠돈다' },
  binge: { name: '폭식', desc: '음식을 마구 먹어 치운다' },
  tantrum: { name: '분노 발작', desc: '물건을 때려 부순다' },
  hide: { name: '틀어박힘', desc: '침대에 틀어박혀 일하지 않는다' },
};
})();
