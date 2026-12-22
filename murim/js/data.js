/* 숫자와 글감. 난이도나 이름을 바꾸려면 여기만 고치면 된다. */
export const CFG = {
  hp: 100, mp: 100, posture: 100, potion: 3, potionHeal: .45,
  walk: 5.2, sprint: 9.4, jump: 8.6, gravity: 21, glide: -3.2,
  parry: .2, dodge: .42, iframe: .3, // 흘리기 허용 시간, 회피 길이, 무적 시간(초)
  mpHit: 5, mpParry: 14, mpDodge: 12, mpRegen: 3.2, waterCost: 13,
  xp: [60, 150, 270, 420, 600, 820, 1080], points: 2,
  foeDmg: 1.6, // 적이 주는 피해 배수. 1.3이면 쉽고 2면 어렵다
  bossPost: .55, // 두목은 막 두드려서는 자세가 잘 무너지지 않는다. 흘리기가 답이다
  flow: 3, art: [0, 35, 85, 210, 420], // 기세의 최대치, 1성~5성에 필요한 성취
  tokens: 2, // 졸개가 한꺼번에 공격할 수 있는 수
};
export const RANK = ['삼류', '이류', '일류', '절정', '초절정', '화경', '현경', '생사경'];
export const STATS = {
  body: { name: '근골', desc: '체력 +18, 받는 피해 -4%' }, blade: { name: '검의', desc: '검의 피해와 자세 피해 +10%' },
  qi: { name: '내공', desc: '내력 +15, 내력 회복 +20%' }, step: { name: '신법', desc: '이동 +4%, 흘리기·회피 여유 증가' },
};
/* 심법: 길(way)은 기세를 얻는 법, forks 는 초식의 두 갈래(2성), ult 는 절초(3성), deep 은 심화(4성) */
export const ARTS = {
  moon: { name: '월영심법', short: '월영', skill: 'wave', col: '#25506e', col2: '#a8e2ff', way: '흘리기, 반격', desc: '흘리면 기세가 오른다. 바로 이어 친 검은 매서운 반격이 되고, 맞으면 기세가 또 오른다.', forks: [['쌍월', '검기 둘이 갈라져 날아간다.'], ['만월', '크고 느린 검기 하나. 자세를 크게 깎고 날아오는 것을 지운다.']], ult: ['월락', '달이 지듯 검기 다발을 세 번 쏟아낸다.'], deep: '그냥 막아도 내 자세가 절반만 깎인다.' },
  wind: { name: '유풍심법', short: '유풍', skill: 'whirl', col: '#1f4a3f', col2: '#c2f0d8', way: '잔영, 여덟 번 연타', desc: '공격이 빠르고 가볍다. 아슬아슬하게 피하거나 안 맞고 몰아치면 기세가 오른다.', forks: [['용권', '도는 바람이 둘레의 적을 끌어당긴다.'], ['호신풍', '도는 내내 맞지 않고, 맞힌 만큼 체력을 되찾는다.']], ult: ['만풍', '큰 바람이 되어 적을 끌어모으며 거듭 벤다.'], deep: '잔영을 남기면 그 자리의 바람이 둘레를 벤다.' },
  thun: { name: '뇌정심법', short: '뇌정', skill: 'flash', col: '#5a3a12', col2: '#ffe08a', way: '끊기', desc: '강공이 무겁고, 치는 동안 맞아도 밀리지 않는다. 적이 치려는 순간을 강공으로 먼저 치면 기세가 오른다.', forks: [['연섬', '일섬 뒤에 바로 한 번 더, 내력 없이 쓸 수 있다.'], ['낙뢰', '멈춘 자리에 벼락이 떨어져 둘레의 자세를 깎는다.']], ult: ['천뢰', '벼락처럼 적 사이를 오가며 다섯 번 벤다.'], deep: '강공이 맞으면 둘레의 적에게도 충격이 번진다.' },
};
export const SKILL = {
  wave: { name: '월광참', art: 'moon', mp: 25, desc: '검에 내력을 실어 초승달 검기를 날린다.' },
  whirl: { name: '회풍검', art: 'wind', mp: 35, desc: '몸을 돌려 둘러싼 적을 모두 벤다.' },
  flash: { name: '일섬', art: 'thun', mp: 45, desc: '눈 깜짝할 사이 앞을 꿰뚫는다. 움직이는 동안 맞지 않는다.' },
};
/* 주인공의 초식: 준비·치기·마무리 시간(초) */
export const COMBO = [
  { m: 'slashR', wind: .1, act: .09, rec: .24, dmg: 10, post: 9, range: 2.7, arc: 1.25 },
  { m: 'slashL', wind: .09, act: .09, rec: .24, dmg: 10, post: 9, range: 2.7, arc: 1.25 },
  { m: 'up', wind: .12, act: .1, rec: .28, dmg: 13, post: 12, range: 2.7, arc: 1.1 },
  { m: 'over', wind: .2, act: .1, rec: .4, dmg: 20, post: 22, range: 3.0, arc: 1.0, big: true },
];
export const HEAVY = { m: 'thrust', wind: .34, act: .12, rec: .36, dmg: 26, post: 34, range: 3.7, arc: .6, big: true, lunge: 12 };
export const PLUNGE = { m: 'plunge', dmg: 24, post: 28, range: 3.0, arc: 3.2, big: true };
/* 적의 수: red 는 막을 수 없는 살초. 붉은 빛이 나면 피해야 한다 */
const A = (m, wind, dmg, o = {}) => ({ m, wind, act: .1, rec: .45, dmg, range: 2.7, arc: 1.1, lunge: 5, ...o });
export const WIJI = { robe: '#24474d', trim: '#e6d9b8', pants: '#1f2d31', female: 1, weapon: 'sword', pin: '#d9b45c', ribbon: '#d9b45c', skirt: .72, stern: 1 };
export const BAEK = { robe: '#e4dfd0', trim: '#6f8791', pants: '#8b8f8c', hair: '#e8e5dc', beard: '#efece4', brow: '#e8e5dc', weapon: 'sword', ribbon: '#6f8791', pin: '#c9a552', skirt: .76 };
export const FOE = {
  bandit: { name: '흑풍채 졸개', hp: 44, post: 42, sp: 3.6, xp: 12, guard: .12, look: [{ robe: '#6e5a49', trim: '#3b2f28', pants: '#4a4038', mask: '#2e2826', sleeve: 0, skirt: .34, weapon: 'dao', band: '#8a3b2e' }, { robe: '#5e6052', trim: '#33352c', pants: '#40392f', sleeve: 0, skirt: .34, weapon: 'dao', band: '#2e2826', beard: '#2a211d' }], atk: [{ w: 3, s: [A('slashR', .62, 10)] }, { w: 2, s: [A('slashR', .6, 9, { rec: .1 }), A('over', .5, 13)] }] },
  spear: { name: '흑풍채 창잡이', hp: 50, post: 48, sp: 3.3, xp: 16, guard: .2, pref: 3.3, look: [{ robe: '#4d5358', trim: '#2b2e31', pants: '#3a3733', sleeve: 0, skirt: .36, weapon: 'spear', hat: '#8a7550' }], atk: [{ w: 3, s: [A('thrust', .68, 12, { range: 4.0, arc: .45, lunge: 6 })] }, { w: 1, s: [A('sweep', .95, 16, { red: 1, range: 3.8, arc: 1.7, rec: .7 })] }] },
  duel: { name: '흑풍채 쾌도수', hp: 72, post: 64, sp: 4.7, xp: 28, guard: .32, look: [{ robe: '#3c3440', trim: '#8a3b2e', pants: '#2b272e', mask: '#1f1c22', sleeve: 0, skirt: .3, weapon: 'dao', band: '#b0402f' }], atk: [{ w: 3, s: [A('slashR', .52, 8, { rec: .04 }), A('slashL', .32, 8, { rec: .04 }), A('slashR', .32, 8, { rec: .06 }), A('up', .44, 13, { rec: .7 })] }, { w: 1, s: [A('thrust', .5, 11, { range: 3.4, arc: .5, lunge: 12, rec: .6 })], far: 1 }] },
  archer: { name: '흑풍채 활잡이', hp: 32, post: 30, sp: 3.6, xp: 14, pref: 12, ranged: 1, look: [{ robe: '#55604a', trim: '#2f3528', pants: '#3a3a30', mask: '#2e3328', sleeve: 0, skirt: .34, weapon: 'bow', band: '#2f3528', pack: '#6b4b30' }], atk: [{ w: 1, s: [A('shoot', 1.0, 10, { range: 24, shoot: 'arrow', rec: .7, lunge: 0 })] }] },
  brute: { name: '흑풍채 장사', hp: 125, post: 100, sp: 2.7, xp: 34, armor: 1, look: [{ scale: 1.22, bulk: 1.25, robe: '#7d6a55', trim: '#3c2f27', pants: '#443a32', armor: '#4c3a2e', sleeve: 0, skirt: .38, weapon: 'maul', beard: '#1f1916', bald: 1, stern: 1 }], atk: [{ w: 3, s: [A('over', 1.05, 26, { red: 1, range: 3.3, rec: .95, quake: 1 })] }, { w: 3, s: [A('slashR', .8, 17, { range: 3.2, rec: .3 }), A('slashL', .6, 17, { range: 3.2, rec: .7 })] }] },
  puppet: { name: '청송문 목인', hp: 66, post: 55, sp: 4.4, xp: 22, guard: .3, look: [{ wood: 1, robe: '#a98458', trim: '#6b4a2e', pants: '#8c6a45', boot: '#5a3f28', weapon: 'stick' }], atk: [{ w: 3, s: [A('slashR', .5, 11, { rec: .05 }), A('slashL', .34, 11, { rec: .05 }), A('up', .4, 13)] }, { w: 2, s: [A('thrust', .85, 19, { red: 1, range: 3.6, arc: .5, lunge: 10, rec: .7 })] }] },
  puppetS: { name: '청송문 창목인', hp: 74, post: 60, sp: 4.0, xp: 26, pref: 3.4, guard: .25, look: [{ wood: 1, robe: '#8f7050', trim: '#54402c', pants: '#7a5d40', boot: '#4c3624', weapon: 'spear' }], atk: [{ w: 3, s: [A('thrust', .55, 12, { range: 4.1, arc: .45, lunge: 7, rec: .05 }), A('thrust', .36, 12, { range: 4.1, arc: .45, lunge: 7 })] }, { w: 2, s: [A('sweep', .85, 19, { red: 1, range: 3.9, arc: 1.8, rec: .7 })] }] },
  puppetI: { name: '청송문 철목인', hp: 130, post: 95, sp: 3.4, xp: 38, armor: 1, guard: .2, look: [{ wood: 1, scale: 1.16, bulk: 1.2, robe: '#6f675c', trim: '#35322e', pants: '#57504a', boot: '#2f2b28', armor: '#3a3835', weapon: 'maul' }], atk: [{ w: 2, s: [A('over', .95, 25, { red: 1, range: 3.3, rec: .9, quake: 1 })] }, { w: 3, s: [A('slashR', .7, 16, { range: 3.2, rec: .15 }), A('slashL', .5, 16, { range: 3.2, rec: .6 })] }] },
  nogae: { name: '노개', title: '떠돌이 늙은 거지', hp: 170, post: 85, sp: 4.6, xp: 40, boss: 1, spar: 1, guard: .25, look: [{ robe: '#8a8068', trim: '#5c5341', pants: '#6a614d', hair: '#cfcac0', beard: '#dcd8ce', brow: '#dcd8ce', weapon: 'staff', skirt: .5, ribbon: '#6b5b45' }], atk: [{ w: 3, s: [A('slashR', .62, 8, { rec: .08 }), A('slashL', .46, 8, { rec: .08 }), A('over', .6, 10)] }, { w: 2, s: [A('sweep', .95, 13, { red: 1, range: 3.3, arc: 2, rec: .7 })] }, { w: 1, s: [A('thrust', .6, 9, { range: 3.8, lunge: 9 })] }] },
  guard: { name: '무림맹 무사', hp: 70, post: 60, sp: 4.4, xp: 24, guard: .34, look: [{ robe: '#34506b', trim: '#d8cfae', pants: '#26333f', skirt: .5, sleeve: 0, weapon: 'sword', hat: '#22262c' }, { robe: '#34506b', trim: '#d8cfae', pants: '#26333f', skirt: .5, sleeve: 0, weapon: 'sword', band: '#d8cfae', beard: '#26201c' }], atk: [{ w: 3, s: [A('slashR', .52, 11, { rec: .06 }), A('up', .42, 12)] }, { w: 2, s: [A('thrust', .6, 13, { range: 3.4, arc: .5, lunge: 10 })], far: 1 }] },
  guardS: { name: '무림맹 창무사', hp: 76, post: 62, sp: 4.0, xp: 26, pref: 3.4, guard: .28, look: [{ robe: '#34506b', trim: '#d8cfae', pants: '#26333f', skirt: .5, sleeve: 0, weapon: 'spear', hat: '#22262c' }], atk: [{ w: 3, s: [A('thrust', .58, 12, { range: 4.1, arc: .45, lunge: 7, rec: .06 }), A('thrust', .4, 12, { range: 4.1, arc: .45, lunge: 7 })] }, { w: 1, s: [A('sweep', .9, 18, { red: 1, range: 3.9, arc: 1.8, rec: .7 })] }] },
  wiji: { name: '위지현', title: '무림맹 감찰사', hp: 780, post: 175, sp: 5.4, xp: 150, boss: 1, armor: 1, guard: .3, look: [WIJI], atk: [{ w: 3, s: [A('thrust', .46, 11, { range: 3.7, arc: .5, lunge: 11, rec: .04 }), A('thrust', .3, 11, { range: 3.7, arc: .5, lunge: 8, rec: .04 }), A('slashL', .42, 13, { rec: .55 })] }, { w: 3, s: [A('slashR', .48, 12, { rec: .05 }), A('slashL', .34, 12, { rec: .05 }), A('up', .4, 14, { rec: .5 })] }, { w: 2, s: [A('thrust', .95, 24, { red: 1, range: 3.5, arc: .7, lunge: 22, rec: .85, dash: 1 })], far: 1 }, { w: 2, s: [A('sweep', .85, 18, { red: 1, range: 3.6, arc: 2, rec: .7 })] }] },
  baekT: { name: '백운 진인', title: '청송문 장문', hp: 190, post: 90, sp: 4.4, xp: 0, boss: 1, spar: 1, guard: .3, look: [BAEK], atk: [{ w: 3, s: [A('slashR', .66, 6, { rec: .1 }), A('slashL', .5, 6, { rec: .1 }), A('over', .62, 8, { rec: .7 })] }, { w: 1, s: [A('thrust', .9, 9, { red: 1, range: 3.5, arc: .6, lunge: 12, rec: .8 })], far: 1 }] },
  baek: { name: '백운 진인', title: '나를 잊은 스승', hp: 1050, post: 210, sp: 5.3, xp: 0, boss: 1, spar: 1, two: 1, armor: 1, guard: .32, look: [{ ...BAEK, ribbon: '#8d8a86' }], atk: [
    { w: 3, s: [A('slashR', .5, 13, { rec: .04 }), A('slashL', .3, 13, { rec: .04 }), A('slashR', .3, 13, { rec: .04 }), A('over', .6, 18, { rec: .75 })] }, { w: 2, s: [A('slashR', .55, 12, { range: 26, shoot: 'wave', rec: .1, lunge: 0 }), A('thrust', .55, 15, { range: 3.8, arc: .5, lunge: 14, rec: .6 })], far: 1 },
    { w: 2, s: [A('over', 1.05, 27, { red: 1, range: 4, arc: 1.6, lunge: 12, leap: 1, rec: .9, quake: 1 })], far: 1 }, { w: 2, p2: 1, s: [A('spin', .8, 24, { red: 1, range: 4.6, arc: 3.2, rec: .3, quake: 1 }), A('slashL', .5, 13, { range: 26, shoot: 'wave', rec: .6, lunge: 0 })] }] },
  gwak: { name: '곽철', title: '흑풍채 두목', hp: 860, post: 190, sp: 3.9, xp: 130, boss: 1, armor: 1, guard: .2, look: [{ scale: 1.16, bulk: 1.18, robe: '#4a2a26', trim: '#1f1816', pants: '#2c2623', armor: '#2f2a28', hair: '#191514', beard: '#191514', stern: 1, sleeve: 0, skirt: .6, weapon: 'bigdao', ribbon: '#7a2c22', band: '#7a2c22' }], atk: [{ w: 3, s: [A('slashR', .62, 15, { range: 3.2, rec: .08 }), A('slashL', .45, 15, { range: 3.2, rec: .1 }), A('over', .68, 20, { range: 3.3, rec: .75 })] }, { w: 2, s: [A('thrust', 1.0, 26, { red: 1, range: 3.8, arc: .7, lunge: 17, rec: .9 })], far: 1 }, { w: 2, s: [A('over', 1.1, 30, { red: 1, range: 4.2, arc: 3.2, rec: 1.0, leap: 1, quake: 1 })], far: 1 }, { w: 2, s: [A('sweep', .7, 16, { range: 3.4, arc: 1.7, rec: .1 }), A('spin', .75, 22, { red: 1, range: 3.7, arc: 3.2, rec: .9 })] }] },
  seo: { name: '서문강', title: '청송문 대사형', hp: 1400, post: 230, sp: 5.2, xp: 300, boss: 1, two: 1, armor: 1, guard: .34, look: [{ scale: 1.05, robe: '#2b2e38', trim: '#8d939c', pants: '#22242b', hair: '#15151a', stern: 1, weapon: 'sword', ribbon: '#8c2f2b', pin: '#c9ced4', skirt: .74 }], atk: [
    { w: 3, s: [A('slashR', .46, 13, { rec: .05 }), A('slashL', .32, 13, { rec: .05 }), A('up', .36, 14, { rec: .08 }), A('over', .55, 18, { rec: .7 })] }, { w: 2, s: [A('thrust', .5, 15, { range: 3.8, arc: .5, lunge: 12, rec: .1 }), A('slashL', .38, 14, { rec: .55 })], far: 1 },
    { w: 2, s: [A('thrust', .95, 28, { red: 1, range: 3.4, arc: .8, lunge: 24, rec: .8, dash: 1 })], far: 1 }, { w: 2, s: [A('slashR', .55, 13, { range: 26, shoot: 'wave', rec: .12, lunge: 0 }), A('slashL', .45, 13, { range: 26, shoot: 'wave', rec: .5, lunge: 0 })], far: 1 }, { w: 2, p2: 1, s: [A('spin', .8, 25, { red: 1, range: 4.6, arc: 3.2, rec: .7, quake: 1 })] }, { w: 2, p2: 1, s: [A('slashR', .4, 13, { range: 26, shoot: 'wave', rec: .05, lunge: 0 }), A('slashL', .34, 13, { range: 26, shoot: 'wave', rec: .05, lunge: 0 }), A('over', .95, 28, { red: 1, range: 4, arc: 1.5, lunge: 14, leap: 1, rec: .8 })], far: 1 }] },
};
/* 적 무리: [종류, x, z] */
export const GROUPS = {
  grove1: [['bandit', -6, -12], ['bandit', -9, -16]],
  grove2: [['bandit', -20, -32], ['spear', -23, -36], ['bandit', -18, -37]],
  road: [['spear', -30, -56], ['archer', -39, -59], ['bandit', -33, -58]],
  camp1: [['bandit', -58, -61], ['duel', -60, -68], ['archer', -63, -58], ['brute', -65, -66]],
  camp2: [['spear', -72, -74], ['duel', -76, -72], ['archer', -74, -57]],
  stair1: [['puppet', 23, -84], ['puppet', 27, -86]],
  stair2: [['puppet', 27, -124], ['puppetS', 23, -128], ['puppet', 20, -130]],
  hall1: [['guard', 60, -122], ['guardS', 64, -125.5]],
  hall2: [['guard', 91, -138], ['guardS', 88, -145], ['guard', 95, -135.5]],
  stair3: [['puppetS', -5, -174], ['puppetI', -8, -172], ['puppetS', -3, -178]],
};
export const CAMP = ['road', 'camp1', 'camp2'];
export const PLACE = { village: '청석촌', bamboo: '대숲 길', camp: '흑풍채', mount: '청송산', hall: '청송문 옛터', summit: '운해대' };
export const TIPS = {
  touch: { move: '왼쪽을 밀어 움직이고, 오른쪽을 밀어 둘러봐. 끝까지 밀면 달려.', fight: '흰 빛이 나면 막기를 맞춰 눌러 흘리고, 붉은 빛이 나면 회피해.', water: '물가에서 끝까지 밀어 달리면 내력으로 물 위를 달려.', air: '뛰고 나서 한 번 더 뛸 수 있어. 누르고 있으면 천천히 내려와.', guard: '적이 막고 있어. 강공이나 무공으로 깨자.', art: '무공 단추를 누르면 심법도 함께 바뀌어. 왼쪽 위 심법 이름을 누르면 심법만 바꿔.', fork: '초식의 갈래를 고를 수 있어. 차림표의 무공에서 골라 봐.', ult: '기세를 셋 모으면 절초 단추가 나타나.' },
  key: { move: '이동은 {up} {left} {down} {right} 또는 화살표. 같은 쪽을 두 번 빠르게 누르면 달려. 모든 키는 조작({help})에서 볼 수 있어.', fight: '흰 빛이 나면 막기({block}, 오른쪽 버튼)를 맞춰 눌러 흘리고, 붉은 빛이 나면 회피({dodge})로 피해.', water: '달리면서 물로 들어가면 내력으로 물 위를 달려.', air: '공중에서 뛰기({jump})를 한 번 더 누르면 다시 뛰고, 누르고 있으면 천천히 내려와.', guard: '적이 막고 있어. 강공({heavy})이나 무공으로 깨자.', art: '{wave} {whirl} {flash} 무공을 쓰면 심법도 함께 바뀌어. {school} 키는 심법만 바꿔. 심법마다 기세를 얻는 법이 달라.', fork: '초식의 갈래를 고를 수 있어. 무공({arts})에서 골라 봐.', ult: '기세를 셋 모으고 {ult} 키를 누르면 절초가 나가.' },
};
