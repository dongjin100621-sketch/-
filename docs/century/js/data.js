'use strict';
/* 산업의 세기 — 게임 자료(상품·건물·생산 방식·기술·법·이익 집단·국가·조약·사건).
   수치 단위: 돈 £, 상품은 단위/주, 일자리는 명/레벨. 한 틱 = 1주. */

const START_YEAR = 1840;
const BASE_WAGE = 0.1;          // 노동자 1명의 기본 주급(£)
const POP_PER_WORKER = 2.5;     // 노동자 1명이 부양하는 인구(본인 포함)
const TRADE_UNIT = 20;          // 무역로 1레벨당 주간 물량

/* ── 상품 ───────────────────────────────── */
const GOOD_CATS = [
  ['staple', '식량·생필품'], ['raw', '원자재'], ['ind', '공산품'], ['lux', '기호·사치품'], ['mil', '군수품'], ['srv', '서비스·에너지']
];
const GOODS = {
  grain:        { name: '곡물',     base: 20,  cat: 'staple' },
  fish:         { name: '생선',     base: 20,  cat: 'staple' },
  meat:         { name: '고기',     base: 30,  cat: 'staple' },
  groceries:    { name: '식료품',   base: 30,  cat: 'staple' },
  fabric:       { name: '직물',     base: 20,  cat: 'staple' },
  clothes:      { name: '의류',     base: 30,  cat: 'staple' },
  furniture:    { name: '가구',     base: 30,  cat: 'staple' },
  wood:         { name: '목재',     base: 20,  cat: 'raw' },
  coal:         { name: '석탄',     base: 30,  cat: 'raw' },
  iron:         { name: '철광석',   base: 40,  cat: 'raw' },
  sulfur:       { name: '유황',     base: 50,  cat: 'raw' },
  lead:         { name: '납',       base: 40,  cat: 'raw' },
  dye:          { name: '염료',     base: 40,  cat: 'raw' },
  silk:         { name: '비단',     base: 60,  cat: 'raw' },
  oil:          { name: '석유',     base: 40,  cat: 'raw', unlock: 'p_combustion' },
  rubber:       { name: '고무',     base: 40,  cat: 'raw', unlock: 'p_rubber' },
  paper:        { name: '종이',     base: 30,  cat: 'ind' },
  glass:        { name: '유리',     base: 40,  cat: 'ind' },
  tools:        { name: '공구',     base: 40,  cat: 'ind' },
  steel:        { name: '강철',     base: 50,  cat: 'ind', unlock: 'p_steel' },
  engines:      { name: '엔진',     base: 60,  cat: 'ind', unlock: 'p_steam' },
  fertilizer:   { name: '비료',     base: 30,  cat: 'ind', unlock: 'p_chem' },
  explosives:   { name: '폭약',     base: 50,  cat: 'ind', unlock: 'p_explosives' },
  cement:       { name: '시멘트',   base: 30,  cat: 'ind', unlock: 'p_cement' },
  ships:        { name: '선박',     base: 70,  cat: 'ind' },
  sugar:        { name: '설탕',     base: 30,  cat: 'lux' },
  tea:          { name: '차·커피',  base: 50,  cat: 'lux' },
  liquor:       { name: '주류',     base: 30,  cat: 'lux' },
  tobacco:      { name: '담배',     base: 30,  cat: 'lux' },
  lux_clothes:  { name: '고급 의류', base: 60, cat: 'lux' },
  lux_furniture:{ name: '고급 가구', base: 60, cat: 'lux' },
  automobiles:  { name: '자동차',   base: 100, cat: 'lux', unlock: 'p_automobile' },
  telephones:   { name: '전화기',   base: 70,  cat: 'lux', unlock: 'p_telephone' },
  radios:       { name: '라디오',   base: 80,  cat: 'lux', unlock: 'p_radio' },
  small_arms:   { name: '소총',     base: 60,  cat: 'mil' },
  ammunition:   { name: '탄약',     base: 50,  cat: 'mil' },
  artillery:    { name: '대포',     base: 70,  cat: 'mil', unlock: 'm_artillery' },
  aeroplanes:   { name: '항공기',   base: 120, cat: 'mil', unlock: 'p_aeroplanes' },
  services:     { name: '서비스',   base: 30,  cat: 'srv' },
  transportation:{ name: '운송',    base: 30,  cat: 'srv', unlock: 'p_railways' },
  electricity:  { name: '전력',     base: 30,  cat: 'srv', unlock: 'p_electricity' }
};

/* ── 직업(인구 집단) ───────────────────────
   wage: 기본 주급 배수, strata: 계층, qual: 자격 요건(문해율로 제한) */
const PROFS = {
  peasants:    { name: '자급농',  strata: 'lower',  wage: 0 },
  unemployed:  { name: '실업자',  strata: 'lower',  wage: 0 },
  laborers:    { name: '노동자',  strata: 'lower',  wage: 1 },
  farmers:     { name: '농부',    strata: 'lower',  wage: 1 },
  soldiers:    { name: '병사',    strata: 'lower',  wage: 1 },
  machinists:  { name: '기계공',  strata: 'lower',  wage: 1.8, qual: 'machinists' },
  shopkeepers: { name: '상점주',  strata: 'middle', wage: 2.4 },
  clerks:      { name: '사무원',  strata: 'middle', wage: 2.2, qual: 'clerks' },
  bureaucrats: { name: '관료',    strata: 'middle', wage: 2.6, qual: 'bureaucrats' },
  engineers:   { name: '기술자',  strata: 'middle', wage: 3.4, qual: 'engineers' },
  academics:   { name: '학자',    strata: 'middle', wage: 3.4, qual: 'academics' },
  officers:    { name: '장교',    strata: 'middle', wage: 3,   qual: 'officers' },
  aristocrats: { name: '지주',    strata: 'upper',  wage: 6 },
  capitalists: { name: '자본가',  strata: 'upper',  wage: 8 }
};
const STRATA = { lower: '하층', middle: '중산층', upper: '상류층' };
const WORKER_PROFS = ['laborers', 'farmers', 'soldiers', 'machinists', 'shopkeepers', 'clerks', 'bureaucrats', 'engineers', 'academics', 'officers', 'aristocrats', 'capitalists'];

/* 계층별 소비. share: 지출 비중, goods: 대체재와 선호도 */
const NEEDS = [
  { id: 'food',     name: '식량',   goods: { grain: 1, fish: 1, meat: 0.8, groceries: 1.3 }, share: { lower: 0.42, middle: 0.22, upper: 0.08 } },
  { id: 'clothing', name: '의복',   goods: { fabric: 1, clothes: 1.3 },                      share: { lower: 0.14, middle: 0.10, upper: 0.04 } },
  { id: 'heating',  name: '난방',   goods: { wood: 1, coal: 1.1 },                           share: { lower: 0.10, middle: 0.06, upper: 0.03 } },
  { id: 'furnish',  name: '살림',   goods: { furniture: 1 },                                 share: { lower: 0.06, middle: 0.08, upper: 0.04 } },
  { id: 'intox',    name: '기호품', goods: { liquor: 1, tobacco: 1, tea: 1.1, sugar: 0.9 },  share: { lower: 0.13, middle: 0.10, upper: 0.07 } },
  { id: 'services', name: '서비스', goods: { services: 1 },                                  share: { lower: 0.05, middle: 0.13, upper: 0.12 } },
  { id: 'transit',  name: '교통',   goods: { transportation: 1 },                            share: { lower: 0.05, middle: 0.08, upper: 0.07 } },
  { id: 'reading',  name: '교양',   goods: { paper: 1 },                                     share: { lower: 0.01, middle: 0.07, upper: 0.05 } },
  { id: 'luxury',   name: '사치',   goods: { lux_clothes: 1, lux_furniture: 1, silk: 0.6 },             share: { lower: 0,    middle: 0.05, upper: 0.32 } },
  { id: 'modern',   name: '현대 생활', goods: { electricity: 1, telephones: 0.9, automobiles: 0.9, radios: 0.9 }, share: { lower: 0.03, middle: 0.11, upper: 0.18 } }
];
// 소득 중 소비로 쓰는 비율(나머지는 저축 → 상류층 저축은 투자 자금)
const SPEND_RATE = { lower: 0.97, middle: 0.85, upper: 0.55 };
// 생활 수준 기준 소비액(1인당 주간 £, 기준가)
const SOL_REF = 0.009;

/* ── 지역 자원 ──────────────────────────── */
const RESOURCES = {
  arable:     '농지',
  plantation: '플랜테이션 적지',
  forest:     '삼림',
  fish:       '어장',
  coal:       '석탄 매장지',
  iron:       '철광 매장지',
  sulfur:     '유황 매장지',
  oil:        '유전',
  lead:       '납 매장지',
  gold:       '금 매장지'
};

/* ── 건물 ─────────────────────────────────
   cost: 건설 포인트, owner: 이익을 받는 계층(state = 국가 운영, 정부가 비용 부담)
   groups: 생산 방식 묶음. 각 방식의 in/out/jobs는 레벨당 주간 값이며 묶음끼리 더해진다.
   special: construction(건설력), bureaucracy(행정력), innovation(혁신), army(군사력), infra(인프라), convoys(수송선) */
const BUILD_CATS = [
  ['agri', '농업'], ['res', '자원 채취'], ['ind', '경공업'], ['heavy', '중공업'], ['srv', '서비스·기반 시설'], ['gov', '정부 시설']
];
const MECH_GROUP = (tools, tractors) => ({
  name: '기계화', pms: [
    { id: 'manual', name: '인력' },
    { id: 'tools', name: '농기구', unlock: 'p_mech_tools', in: { tools: tools }, jobs: { farmers: -1200, laborers: -1200 } },
    { id: 'tractors', name: '트랙터', unlock: 'p_tractors', in: { engines: tractors, oil: tractors }, jobs: { farmers: -2600, laborers: -2600 } }
  ]
});
const MINE_GROUPS = (good, base) => [
  { name: '채굴', pms: [
    { id: 'picks', name: '곡괭이', in: { tools: 2 }, out: { [good]: base }, jobs: { laborers: 4000, capitalists: 40 } },
    { id: 'pumps', name: '증기 펌프', unlock: 'p_steam', in: { tools: 2, engines: 1, coal: 3 }, out: { [good]: Math.round(base * 1.5) }, jobs: { laborers: 4000, machinists: 300, capitalists: 40 } },
    { id: 'drills', name: '기계 드릴', unlock: 'p_mech_mining', in: { tools: 3, engines: 2, coal: 4 }, out: { [good]: base * 2 }, jobs: { laborers: 2500, machinists: 700, engineers: 100, capitalists: 40 } }
  ] },
  { name: '발파', pms: [
    { id: 'none', name: '없음' },
    { id: 'blast', name: '폭약 발파', unlock: 'p_explosives', in: { explosives: 3 }, out: { [good]: Math.round(base * 0.5) } }
  ] }
];

const BUILDINGS = {
  /* 농업 */
  farm: { name: '농장', cat: 'agri', cost: 200, owner: 'aristocrats', res: 'arable',
    desc: '곡물을 재배한다. 농지를 차지해 자급농이 쓸 땅이 줄어든다.',
    groups: [
      { name: '농법', pms: [
        { id: 'three', name: '삼포식', out: { grain: 40 }, jobs: { farmers: 4400, aristocrats: 100 } },
        { id: 'rotation', name: '윤작', unlock: 'p_crop', out: { grain: 54 }, jobs: { farmers: 4400, aristocrats: 100 } },
        { id: 'fert', name: '비료 농법', unlock: 'p_fertilization', in: { fertilizer: 6 }, out: { grain: 76 }, jobs: { farmers: 4400, aristocrats: 100 } }
      ] },
      MECH_GROUP(3, 2)
    ] },
  ranch: { name: '목장', cat: 'agri', cost: 200, owner: 'aristocrats', res: 'arable',
    desc: '고기와 양모(직물)를 생산한다.',
    groups: [
      { name: '사육', pms: [
        { id: 'graze', name: '방목', out: { meat: 20, fabric: 10 }, jobs: { farmers: 3400, aristocrats: 100 } },
        { id: 'barn', name: '축사 사육', unlock: 'p_crop', in: { grain: 10 }, out: { meat: 32, fabric: 14 }, jobs: { farmers: 3400, aristocrats: 100 } },
        { id: 'fridge', name: '냉장 처리', unlock: 'p_refrigeration', in: { grain: 10, electricity: 5 }, out: { meat: 44, fabric: 16 }, jobs: { farmers: 3400, machinists: 200, aristocrats: 100 } }
      ] },
      MECH_GROUP(2, 1)
    ] },
  cotton: { name: '면화 농장', cat: 'agri', cost: 200, owner: 'aristocrats', res: 'arable',
    desc: '면화를 길러 직물을 만든다.',
    groups: [
      { name: '수확', pms: [
        { id: 'hand', name: '수작업', out: { fabric: 42 }, jobs: { laborers: 4400, aristocrats: 100 } },
        { id: 'gin', name: '조면기', unlock: 'p_mech_tools', in: { tools: 2 }, out: { fabric: 60 }, jobs: { laborers: 4400, aristocrats: 100 } }
      ] },
      MECH_GROUP(2, 2)
    ] },
  sugar: { name: '사탕수수 농장', cat: 'agri', cost: 200, owner: 'aristocrats', res: 'plantation',
    desc: '설탕을 생산하는 플랜테이션.',
    groups: [
      { name: '수확', pms: [
        { id: 'hand', name: '수작업', out: { sugar: 36 }, jobs: { laborers: 4400, aristocrats: 100 } },
        { id: 'mill', name: '증기 압착', unlock: 'p_steam', in: { coal: 4 }, out: { sugar: 52 }, jobs: { laborers: 4000, machinists: 200, aristocrats: 100 } }
      ] }
    ] },
  tobacco: { name: '담배 농장', cat: 'agri', cost: 200, owner: 'aristocrats', res: 'plantation',
    desc: '담배를 재배하는 플랜테이션.',
    groups: [
      { name: '수확', pms: [
        { id: 'hand', name: '수작업', out: { tobacco: 36 }, jobs: { laborers: 4400, aristocrats: 100 } },
        { id: 'cure', name: '건조 창고', unlock: 'p_mech_tools', in: { wood: 4 }, out: { tobacco: 50 }, jobs: { laborers: 4400, aristocrats: 100 } }
      ] }
    ] },
  rubber: { name: '고무 농장', cat: 'agri', cost: 250, owner: 'aristocrats', res: 'plantation', unlock: 'p_rubber',
    desc: '고무나무를 심어 고무를 채취한다.',
    groups: [
      { name: '채취', pms: [
        { id: 'tap', name: '수액 채취', out: { rubber: 34 }, jobs: { laborers: 4400, aristocrats: 100 } }
      ] }
    ] },
  vineyard: { name: '포도원', cat: 'agri', cost: 200, owner: 'aristocrats', res: 'arable',
    desc: '포도를 길러 술을 빚는다.',
    groups: [
      { name: '재배', pms: [
        { id: 'hand', name: '수작업', out: { liquor: 30 }, jobs: { farmers: 4400, aristocrats: 100 } },
        { id: 'cellar', name: '숙성 저장고', unlock: 'p_crop', in: { glass: 3, wood: 2 }, out: { liquor: 44 }, jobs: { farmers: 4400, aristocrats: 100 } }
      ] }
    ] },
  tea_plant: { name: '차 농장', cat: 'agri', cost: 200, owner: 'aristocrats', res: 'plantation',
    desc: '차와 커피를 재배한다.',
    groups: [
      { name: '수확', pms: [
        { id: 'hand', name: '수작업', out: { tea: 30 }, jobs: { laborers: 4400, aristocrats: 100 } },
        { id: 'dry', name: '건조 공장', unlock: 'p_steam', in: { coal: 3 }, out: { tea: 42 }, jobs: { laborers: 4000, machinists: 200, aristocrats: 100 } }
      ] }
    ] },
  dye_plant: { name: '염료 농장', cat: 'agri', cost: 200, owner: 'aristocrats', res: 'plantation',
    desc: '쪽과 꼭두서니로 천연 염료를 만든다.',
    groups: [
      { name: '수확', pms: [
        { id: 'hand', name: '수작업', out: { dye: 28 }, jobs: { laborers: 4400, aristocrats: 100 } }
      ] }
    ] },
  silk_farm: { name: '양잠 농장', cat: 'agri', cost: 250, owner: 'aristocrats', res: 'arable',
    desc: '누에를 쳐 비단을 얻는다. 상류층이 직접 사기도 한다.',
    groups: [
      { name: '양잠', pms: [
        { id: 'hand', name: '수작업', out: { silk: 18 }, jobs: { farmers: 4400, aristocrats: 100 } },
        { id: 'filature', name: '기계 제사', unlock: 'p_mech_tools', in: { tools: 2, coal: 2 }, out: { silk: 28 }, jobs: { farmers: 3800, machinists: 300, aristocrats: 100 } }
      ] }
    ] },
  /* 자원 채취 */
  fishing: { name: '어항', cat: 'res', cost: 200, owner: 'capitalists', res: 'fish',
    desc: '연안에서 고기를 잡는다.',
    groups: [
      { name: '어선', pms: [
        { id: 'sail', name: '돛단배', in: { tools: 1 }, out: { fish: 40 }, jobs: { laborers: 4400, capitalists: 30 } },
        { id: 'trawler', name: '증기 트롤선', unlock: 'p_steamships', in: { coal: 5, ships: 1 }, out: { fish: 62 }, jobs: { laborers: 4000, machinists: 300, capitalists: 30 } }
      ] }
    ] },
  logging: { name: '벌목장', cat: 'res', cost: 200, owner: 'aristocrats', res: 'forest',
    desc: '목재를 베어 낸다.',
    groups: [
      { name: '벌목', pms: [
        { id: 'axe', name: '도끼', in: { tools: 2 }, out: { wood: 44 }, jobs: { laborers: 4400, aristocrats: 60 } },
        { id: 'saw', name: '톱', unlock: 'p_mech_tools', in: { tools: 3 }, out: { wood: 58 }, jobs: { laborers: 4400, aristocrats: 60 } },
        { id: 'steamsaw', name: '증기 톱', unlock: 'p_railways', in: { tools: 3, coal: 5, engines: 1 }, out: { wood: 80 }, jobs: { laborers: 3200, machinists: 300, aristocrats: 60 } }
      ] }
    ] },
  coal_mine:   { name: '탄광',      cat: 'res', cost: 300, owner: 'capitalists', res: 'coal',   desc: '석탄을 캔다. 증기 시대의 연료.', groups: MINE_GROUPS('coal', 32) },
  iron_mine:   { name: '철광산',    cat: 'res', cost: 300, owner: 'capitalists', res: 'iron',   desc: '철광석을 캔다.', groups: MINE_GROUPS('iron', 26) },
  sulfur_mine: { name: '유황 광산', cat: 'res', cost: 300, owner: 'capitalists', res: 'sulfur', desc: '유황을 캔다. 화학·폭약 산업의 원료.', groups: MINE_GROUPS('sulfur', 22) },
  oil_rig: { name: '유정', cat: 'res', cost: 350, owner: 'capitalists', res: 'oil', unlock: 'p_combustion',
    desc: '석유를 뽑아 올린다.',
    groups: [
      { name: '시추', pms: [
        { id: 'derrick', name: '케이블 시추', in: { engines: 2, tools: 2 }, out: { oil: 42 }, jobs: { laborers: 3000, machinists: 800, engineers: 150, capitalists: 40 } },
        { id: 'rotary', name: '회전식 시추', unlock: 'p_assembly', in: { engines: 3, steel: 2 }, out: { oil: 64 }, jobs: { laborers: 2500, machinists: 900, engineers: 200, capitalists: 40 } }
      ] }
    ] },
  lead_mine: { name: '납 광산', cat: 'res', cost: 300, owner: 'capitalists', res: 'lead', desc: '납을 캔다. 탄약의 원료.', groups: MINE_GROUPS('lead', 26) },
  gold_mine: { name: '금광', cat: 'res', cost: 300, owner: 'state', res: 'gold',
    desc: '금을 캐서 곧바로 국고에 넣는다(금 1단위 £50, 금본위제면 £75). 국가 운영.',
    groups: [
      { name: '채굴', pms: [
        { id: 'pan', name: '사금 채취', in: { tools: 2 }, special: { gold: 20 }, jobs: { laborers: 3000 } },
        { id: 'stamp', name: '쇄광기', unlock: 'p_steam', in: { tools: 2, coal: 3, engines: 1 }, special: { gold: 32 }, jobs: { laborers: 3000, machinists: 300 } },
        { id: 'cyanide', name: '시안화 제련', unlock: 'p_chem', in: { tools: 2, coal: 3, engines: 1, sulfur: 2 }, special: { gold: 46 }, jobs: { laborers: 2500, machinists: 400, engineers: 50 } }
      ] }
    ] },
  /* 경공업 */
  food_ind: { name: '식품 공장', cat: 'ind', cost: 400, owner: 'capitalists',
    desc: '곡물을 가공해 식료품을, 부업으로 술을 만든다.',
    groups: [
      { name: '식품', pms: [
        { id: 'mill', name: '제분·제빵', in: { grain: 30 }, out: { groceries: 40 }, jobs: { laborers: 2600, machinists: 300, clerks: 150, capitalists: 50 } },
        { id: 'can', name: '통조림', unlock: 'p_canning', in: { grain: 30, fish: 10, meat: 10, iron: 3 }, out: { groceries: 76 }, jobs: { laborers: 2600, machinists: 500, clerks: 150, capitalists: 50 } },
        { id: 'frozen', name: '냉동 식품', unlock: 'p_refrigeration', in: { grain: 30, fish: 15, meat: 15, electricity: 5 }, out: { groceries: 100 }, jobs: { laborers: 2400, machinists: 600, engineers: 50, clerks: 150, capitalists: 50 } }
      ] },
      { name: '양조', pms: [
        { id: 'none', name: '없음' },
        { id: 'brew', name: '양조장', in: { grain: 14, sugar: 5 }, out: { liquor: 24 }, jobs: { laborers: 500 } }
      ] }
    ] },
  textile: { name: '섬유 공장', cat: 'ind', cost: 400, owner: 'capitalists',
    desc: '직물로 의류와 고급 의류를 만든다.',
    groups: [
      { name: '봉제', pms: [
        { id: 'hand', name: '수공 재봉', in: { fabric: 40, tools: 1 }, out: { clothes: 46 }, jobs: { laborers: 3000, machinists: 200, clerks: 100, capitalists: 50 } },
        { id: 'sewing', name: '재봉틀', unlock: 'p_sewing', in: { fabric: 50, tools: 3 }, out: { clothes: 72 }, jobs: { laborers: 3000, machinists: 500, clerks: 100, capitalists: 50 } },
        { id: 'loom', name: '전동 직기', unlock: 'p_electricity', in: { fabric: 60, electricity: 10 }, out: { clothes: 96 }, jobs: { laborers: 2000, machinists: 600, clerks: 150, capitalists: 50 } }
      ] },
      { name: '고급 의류', pms: [
        { id: 'none', name: '없음' },
        { id: 'lux', name: '양장점', in: { fabric: 10, silk: 3, dye: 2 }, out: { lux_clothes: 14 }, jobs: { laborers: 300, machinists: 100 } }
      ] },
      { name: '염색', pms: [
        { id: 'none', name: '없음' },
        { id: 'dye', name: '염색 공정', in: { dye: 4 }, out: { clothes: 12 }, jobs: { laborers: 300 } }
      ] }
    ] },
  furniture: { name: '가구 공장', cat: 'ind', cost: 400, owner: 'capitalists',
    desc: '목재로 가구와 고급 가구를 만든다.',
    groups: [
      { name: '가공', pms: [
        { id: 'hand', name: '수작업', in: { wood: 40, tools: 2 }, out: { furniture: 48 }, jobs: { laborers: 3000, machinists: 200, clerks: 100, capitalists: 50 } },
        { id: 'lathe', name: '선반 가공', unlock: 'p_lathe', in: { wood: 45, tools: 4 }, out: { furniture: 70 }, jobs: { laborers: 3000, machinists: 500, clerks: 100, capitalists: 50 } },
        { id: 'machine', name: '기계 가공', unlock: 'p_electricity', in: { wood: 55, electricity: 10 }, out: { furniture: 96 }, jobs: { laborers: 2000, machinists: 600, clerks: 150, capitalists: 50 } }
      ] },
      { name: '고급 가구', pms: [
        { id: 'none', name: '없음' },
        { id: 'lux', name: '공방', in: { wood: 12, glass: 2 }, out: { lux_furniture: 10 }, jobs: { laborers: 300, machinists: 100 } }
      ] }
    ] },
  paper_mill: { name: '제지 공장', cat: 'ind', cost: 400, owner: 'capitalists',
    desc: '종이를 만든다. 관청과 대학이 많이 쓴다.',
    groups: [
      { name: '펄프', pms: [
        { id: 'pulp', name: '기계 펄프', in: { wood: 40 }, out: { paper: 40 }, jobs: { laborers: 3000, machinists: 200, clerks: 100, capitalists: 50 } },
        { id: 'sulfite', name: '아황산 펄프', unlock: 'p_chem', in: { wood: 40, sulfur: 5 }, out: { paper: 62 }, jobs: { laborers: 3000, machinists: 400, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  glassworks: { name: '유리 공장', cat: 'ind', cost: 400, owner: 'capitalists',
    desc: '유리를 만든다.',
    groups: [
      { name: '가마', pms: [
        { id: 'forest', name: '숲 유리', in: { wood: 30 }, out: { glass: 26 }, jobs: { laborers: 3000, machinists: 200, clerks: 100, capitalists: 50 } },
        { id: 'coal', name: '석탄 가마', unlock: 'p_steam', in: { coal: 20, lead: 2 }, out: { glass: 42 }, jobs: { laborers: 3000, machinists: 400, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  /* 중공업 */
  tooling: { name: '공구 공장', cat: 'heavy', cost: 400, owner: 'capitalists',
    desc: '공구를 만든다. 거의 모든 산업의 투입재.',
    groups: [
      { name: '재료', pms: [
        { id: 'wood', name: '목제 공구', in: { wood: 40 }, out: { tools: 30 }, jobs: { laborers: 3000, machinists: 200, clerks: 100, capitalists: 50 } },
        { id: 'iron', name: '철제 공구', unlock: 'p_lathe', in: { iron: 25, wood: 5 }, out: { tools: 46 }, jobs: { laborers: 3000, machinists: 500, clerks: 100, capitalists: 50 } },
        { id: 'steel', name: '강철 공구', unlock: 'p_open_hearth', in: { steel: 25 }, out: { tools: 72 }, jobs: { laborers: 2500, machinists: 700, engineers: 100, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  steel_mill: { name: '제철소', cat: 'heavy', cost: 500, owner: 'capitalists', unlock: 'p_steel',
    desc: '철광석과 석탄으로 강철을 만든다.',
    groups: [
      { name: '제강', pms: [
        { id: 'bess', name: '베서머 전로', in: { iron: 40, coal: 20 }, out: { steel: 56 }, jobs: { laborers: 2500, machinists: 800, engineers: 150, clerks: 100, capitalists: 50 } },
        { id: 'hearth', name: '평로', unlock: 'p_open_hearth', in: { iron: 45, coal: 25 }, out: { steel: 76 }, jobs: { laborers: 2500, machinists: 900, engineers: 200, clerks: 100, capitalists: 50 } },
        { id: 'arc', name: '전기로', unlock: 'p_assembly', in: { iron: 45, electricity: 25 }, out: { steel: 96 }, jobs: { laborers: 2000, machinists: 900, engineers: 300, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  motor_ind: { name: '기계 공장', cat: 'heavy', cost: 500, owner: 'capitalists', unlock: 'p_steam',
    desc: '엔진과(기술 개발 후) 자동차를 만든다.',
    groups: [
      { name: '엔진', pms: [
        { id: 'steam', name: '증기 기관', in: { iron: 30, tools: 10 }, out: { engines: 36 }, jobs: { laborers: 2500, machinists: 700, engineers: 100, clerks: 100, capitalists: 50 } },
        { id: 'steel', name: '강철 엔진', unlock: 'p_open_hearth', in: { steel: 30, tools: 10 }, out: { engines: 58 }, jobs: { laborers: 2500, machinists: 800, engineers: 200, clerks: 100, capitalists: 50 } }
      ] },
      { name: '자동차', pms: [
        { id: 'none', name: '없음' },
        { id: 'auto', name: '자동차 조립', unlock: 'p_automobile', in: { steel: 15, rubber: 10, engines: 10, lead: 3 }, out: { automobiles: 26 }, jobs: { laborers: 1000, machinists: 300, engineers: 50 } }
      ] }
    ] },
  chemical: { name: '화학 공장', cat: 'heavy', cost: 500, owner: 'capitalists', unlock: 'p_chem',
    desc: '비료를 만든다.',
    groups: [
      { name: '비료', pms: [
        { id: 'phos', name: '인산 비료', in: { sulfur: 14, coal: 5 }, out: { fertilizer: 46 }, jobs: { laborers: 2500, machinists: 600, engineers: 150, clerks: 100, capitalists: 50 } },
        { id: 'nitro', name: '질소 고정', unlock: 'p_nitrogen', in: { electricity: 15, coal: 10 }, out: { fertilizer: 72 }, jobs: { laborers: 2500, machinists: 700, engineers: 250, clerks: 100, capitalists: 50 } }
      ] },
      { name: '합성', pms: [
        { id: 'none', name: '없음' },
        { id: 'rubber', name: '합성 고무', unlock: 'p_synth_rubber', in: { oil: 10, coal: 4 }, out: { rubber: 24 }, jobs: { laborers: 800, machinists: 300, engineers: 100 } }
      ] }
    ] },
  explosives_f: { name: '폭약 공장', cat: 'heavy', cost: 500, owner: 'capitalists', unlock: 'p_explosives',
    desc: '광산 발파와 탄약에 쓸 폭약을 만든다.',
    groups: [
      { name: '폭약', pms: [
        { id: 'nitro', name: '니트로글리세린', in: { sulfur: 14, fertilizer: 10 }, out: { explosives: 34 }, jobs: { laborers: 2500, machinists: 600, engineers: 150, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  arms: { name: '군수 공장', cat: 'heavy', cost: 400, owner: 'capitalists',
    desc: '소총과 대포를 만든다.',
    groups: [
      { name: '소화기', pms: [
        { id: 'musket', name: '머스킷', in: { iron: 14, wood: 10 }, out: { small_arms: 20 }, jobs: { laborers: 3000, machinists: 300, clerks: 100, capitalists: 50 } },
        { id: 'rifle', name: '강선 소총', unlock: 'm_rifling', in: { iron: 10, tools: 6, wood: 5 }, out: { small_arms: 34 }, jobs: { laborers: 3000, machinists: 500, clerks: 100, capitalists: 50 } },
        { id: 'mg', name: '기관총', unlock: 'm_machine_guns', in: { steel: 16, tools: 8 }, out: { small_arms: 50 }, jobs: { laborers: 2500, machinists: 700, engineers: 100, clerks: 100, capitalists: 50 } }
      ] },
      { name: '포', pms: [
        { id: 'none', name: '없음' },
        { id: 'cannon', name: '대포 주조', unlock: 'm_artillery', in: { steel: 14, tools: 4 }, out: { artillery: 16 }, jobs: { laborers: 800, machinists: 200 } }
      ] }
    ] },
  munitions: { name: '탄약 공장', cat: 'heavy', cost: 400, owner: 'capitalists',
    desc: '탄약을 만든다.',
    groups: [
      { name: '장약', pms: [
        { id: 'powder', name: '흑색 화약', in: { sulfur: 10, lead: 8 }, out: { ammunition: 30 }, jobs: { laborers: 3000, machinists: 300, clerks: 100, capitalists: 50 } },
        { id: 'smokeless', name: '무연 화약', unlock: 'p_explosives', in: { explosives: 10, lead: 8 }, out: { ammunition: 48 }, jobs: { laborers: 3000, machinists: 500, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  electrics: { name: '전기 산업', cat: 'heavy', cost: 500, owner: 'capitalists', unlock: 'p_telephone',
    desc: '전화기를 만든다.',
    groups: [
      { name: '제품', pms: [
        { id: 'phone', name: '전화기 조립', in: { rubber: 8, steel: 8, glass: 5, lead: 2 }, out: { telephones: 30 }, jobs: { laborers: 2500, machinists: 700, engineers: 250, clerks: 100, capitalists: 50 } }
      ] },
      { name: '가전', pms: [
        { id: 'none', name: '없음' },
        { id: 'radio', name: '라디오 조립', unlock: 'p_radio', in: { rubber: 4, glass: 4, steel: 4 }, out: { radios: 22 }, jobs: { laborers: 1000, machinists: 300, engineers: 100 } }
      ] }
    ] },
  shipyard: { name: '조선소', cat: 'heavy', cost: 450, owner: 'capitalists', coastal: true,
    desc: '선박을 만든다. 증기선 항구와 트롤선이 쓴다.',
    groups: [
      { name: '선체', pms: [
        { id: 'wood', name: '목선', in: { wood: 30, fabric: 10 }, out: { ships: 20 }, jobs: { laborers: 3000, machinists: 300, clerks: 100, capitalists: 50 } },
        { id: 'iron', name: '철선', unlock: 'p_steamships', in: { iron: 20, wood: 10, engines: 3 }, out: { ships: 30 }, jobs: { laborers: 3000, machinists: 500, engineers: 50, clerks: 100, capitalists: 50 } },
        { id: 'steel', name: '강철선', unlock: 'p_steel_ships', in: { steel: 22, engines: 4 }, out: { ships: 44 }, jobs: { laborers: 2800, machinists: 700, engineers: 100, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  cement_f: { name: '시멘트 공장', cat: 'heavy', cost: 400, owner: 'capitalists', unlock: 'p_cement',
    desc: '시멘트를 만든다. 강철·콘크리트 건설과 수력 발전이 쓴다.',
    groups: [
      { name: '소성', pms: [
        { id: 'kiln', name: '회전 가마', in: { coal: 15 }, out: { cement: 40 }, jobs: { laborers: 3000, machinists: 400, clerks: 100, capitalists: 50 } },
        { id: 'electric', name: '전기 가마', unlock: 'p_hydro', in: { coal: 6, electricity: 10 }, out: { cement: 56 }, jobs: { laborers: 2500, machinists: 500, engineers: 50, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  synth_dye: { name: '합성 염료 공장', cat: 'heavy', cost: 500, owner: 'capitalists', unlock: 'p_dyes',
    desc: '콜타르로 염료를 만든다. 염료 농장보다 훨씬 싸다.',
    groups: [
      { name: '공정', pms: [
        { id: 'aniline', name: '아닐린 염료', in: { coal: 10, sulfur: 4 }, out: { dye: 36 }, jobs: { laborers: 2500, machinists: 600, engineers: 150, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  aircraft: { name: '항공기 공장', cat: 'heavy', cost: 600, owner: 'capitalists', unlock: 'p_aeroplanes',
    desc: '항공기를 만든다.',
    groups: [
      { name: '기체', pms: [
        { id: 'biplane', name: '복엽기', in: { engines: 8, steel: 6, fabric: 6, rubber: 3 }, out: { aeroplanes: 16 }, jobs: { laborers: 2000, machinists: 800, engineers: 300, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  /* 서비스·기반 시설 */
  power_plant: { name: '발전소', cat: 'srv', cost: 500, owner: 'capitalists', unlock: 'p_electricity',
    desc: '전력을 생산한다.',
    groups: [
      { name: '연료', pms: [
        { id: 'coal', name: '석탄 화력', in: { coal: 25 }, out: { electricity: 56 }, jobs: { laborers: 1500, machinists: 900, engineers: 300, clerks: 100, capitalists: 50 } },
        { id: 'oil', name: '석유 화력', unlock: 'p_combustion', in: { oil: 20 }, out: { electricity: 72 }, jobs: { laborers: 1200, machinists: 900, engineers: 300, clerks: 100, capitalists: 50 } },
        { id: 'hydro', name: '수력 발전', unlock: 'p_hydro', in: { tools: 3, cement: 2 }, out: { electricity: 64 }, jobs: { laborers: 1000, machinists: 700, engineers: 300, clerks: 100, capitalists: 50 } }
      ] }
    ] },
  railway: { name: '철도', cat: 'srv', cost: 450, owner: 'capitalists', unlock: 'p_railways',
    desc: '운송을 공급하고 인프라를 크게 늘린다.',
    groups: [
      { name: '기관차', pms: [
        { id: 'steam', name: '증기 기관차', in: { engines: 4, coal: 12 }, out: { transportation: 44 }, special: { infra: 12 }, jobs: { laborers: 2500, machinists: 900, engineers: 100, clerks: 200, capitalists: 50 } },
        { id: 'electric', name: '전기 철도', unlock: 'p_electricity', in: { engines: 3, electricity: 18 }, out: { transportation: 66 }, special: { infra: 18 }, jobs: { laborers: 2000, machinists: 1000, engineers: 200, clerks: 200, capitalists: 50 } }
      ] }
    ] },
  commerce: { name: '상업 지구', cat: 'srv', cost: 300, owner: 'capitalists',
    desc: '상점과 사무실. 서비스를 공급한다.',
    groups: [
      { name: '상점', pms: [
        { id: 'shops', name: '상점가', in: { paper: 3 }, out: { services: 42 }, jobs: { laborers: 2000, shopkeepers: 1000, clerks: 600, capitalists: 30 } },
        { id: 'dept', name: '백화점', unlock: 'p_electricity', in: { paper: 4, electricity: 8 }, out: { services: 70 }, jobs: { laborers: 2000, shopkeepers: 1000, clerks: 800, capitalists: 30 } }
      ] }
    ] },
  port: { name: '항구', cat: 'srv', cost: 300, owner: 'state', coastal: true,
    desc: '수송선(무역로 용량)과 인프라를 제공한다. 국가 운영.',
    groups: [
      { name: '선박', pms: [
        { id: 'sail', name: '범선', in: { wood: 10, fabric: 5 }, special: { convoys: 8, infra: 4 }, jobs: { laborers: 2000, machinists: 200, clerks: 200 } },
        { id: 'steam', name: '증기선', unlock: 'p_steamships', in: { coal: 10, ships: 2 }, special: { convoys: 20, infra: 6 }, jobs: { laborers: 2000, machinists: 400, clerks: 200 } },
        { id: 'liner', name: '강철 화물선', unlock: 'p_steel_ships', in: { coal: 8, oil: 4, ships: 3 }, special: { convoys: 34, infra: 8 }, jobs: { laborers: 1800, machinists: 500, clerks: 200 } }
      ] }
    ] },
  construction: { name: '건설 부문', cat: 'srv', cost: 300, owner: 'state',
    desc: '건설력을 만든다. 쓰는 만큼 자재를 산다. 국가 운영.',
    groups: [
      { name: '공법', pms: [
        { id: 'wood', name: '목조', in: { wood: 30, fabric: 5, tools: 2 }, special: { construction: 15 }, jobs: { laborers: 4500 } },
        { id: 'iron', name: '철골', unlock: 'p_lathe', in: { wood: 15, iron: 15, tools: 5 }, special: { construction: 25 }, jobs: { laborers: 4500, machinists: 200 } },
        { id: 'steel', name: '강철 골조', unlock: 'p_open_hearth', in: { steel: 18, glass: 8, tools: 5, cement: 4 }, special: { construction: 40 }, jobs: { laborers: 4300, machinists: 400 } },
        { id: 'concrete', name: '철근 콘크리트', unlock: 'p_concrete', in: { steel: 16, glass: 6, cement: 18, explosives: 2, engines: 2 }, special: { construction: 60 }, jobs: { laborers: 4000, machinists: 600, engineers: 100 } }
      ] }
    ] },
  finance: { name: '금융 지구', cat: 'srv', cost: 400, owner: 'capitalists', unlock: 's_joint_stock',
    desc: '은행과 증권사. 서비스를 공급하고 금융력으로 민간 투자율과 신용 한도를 높인다.',
    groups: [
      { name: '금융', pms: [
        { id: 'bank', name: '상업 은행', in: { paper: 5 }, out: { services: 30 }, special: { finance: 10 }, jobs: { clerks: 1500, shopkeepers: 300, capitalists: 100 } },
        { id: 'exchange', name: '증권 거래소', unlock: 's_stock_exchange', in: { paper: 6, telephones: 2 }, out: { services: 40 }, special: { finance: 20 }, jobs: { clerks: 1800, shopkeepers: 300, capitalists: 150 } }
      ] }
    ] },
  /* 정부 */
  admin: { name: '정부 청사', cat: 'gov', cost: 300, owner: 'state',
    desc: '행정력을 만든다. 모자라면 세금이 샌다.',
    groups: [
      { name: '사무', pms: [
        { id: 'scribes', name: '필경사', in: { paper: 10 }, special: { bureaucracy: 30 }, jobs: { bureaucrats: 1000, clerks: 300 } },
        { id: 'typewriter', name: '타자기', unlock: 's_mass_media', in: { paper: 12, tools: 2 }, special: { bureaucracy: 46 }, jobs: { bureaucrats: 1000, clerks: 300 } },
        { id: 'phones', name: '전화 교환', unlock: 'p_telephone', in: { paper: 12, telephones: 4 }, special: { bureaucracy: 66 }, jobs: { bureaucrats: 1000, clerks: 400 } }
      ] }
    ] },
  university: { name: '대학', cat: 'gov', cost: 300, owner: 'state',
    desc: '혁신(연구)을 만든다.',
    groups: [
      { name: '학풍', pms: [
        { id: 'scholastic', name: '학자 단체', in: { paper: 10 }, special: { innovation: 10 }, jobs: { academics: 1000, clerks: 500 } },
        { id: 'lab', name: '실험 연구소', unlock: 's_positivism', in: { paper: 12, glass: 4 }, special: { innovation: 16 }, jobs: { academics: 1200, clerks: 500 } },
        { id: 'institute', name: '연구 단지', unlock: 'p_electricity', in: { paper: 14, glass: 4, electricity: 8 }, special: { innovation: 24 }, jobs: { academics: 1500, engineers: 200, clerks: 500 } }
      ] }
    ] },
  school: { name: '학교', cat: 'gov', cost: 200, owner: 'state',
    desc: '교육력을 만든다. 인구 대비 교육력이 넉넉하면 문해율 목표와 상승 속도가 오른다.',
    groups: [
      { name: '교실', pms: [
        { id: 'village', name: '마을 학교', in: { paper: 4 }, special: { education: 10 }, jobs: { clerks: 600 } },
        { id: 'modern', name: '근대 학교', unlock: 's_public_schools', in: { paper: 6, glass: 1 }, special: { education: 18 }, jobs: { clerks: 800, academics: 50 } },
        { id: 'high', name: '고등 교육', unlock: 's_mass_media', in: { paper: 8, furniture: 2, electricity: 2 }, special: { education: 28 }, jobs: { clerks: 900, academics: 120 } }
      ] }
    ] },
  hospital: { name: '병원', cat: 'gov', cost: 250, owner: 'state',
    desc: '보건력을 만든다. 인구 대비 보건력이 넉넉하면 인구 증가와 하층 생활 수준이 오른다.',
    groups: [
      { name: '의료', pms: [
        { id: 'clinic', name: '자선 진료소', in: { services: 3, fabric: 2 }, special: { health: 10 }, jobs: { laborers: 800, clerks: 200 } },
        { id: 'modern', name: '근대 병원', unlock: 's_medicine', in: { services: 4, glass: 3, paper: 2 }, special: { health: 20 }, jobs: { laborers: 900, clerks: 300, academics: 80 } },
        { id: 'general', name: '종합 병원', unlock: 's_germ_theory', in: { services: 5, glass: 4, electricity: 4 }, special: { health: 32 }, jobs: { laborers: 1000, clerks: 300, academics: 150 } }
      ] }
    ] },
  telegraph: { name: '전신국', cat: 'gov', cost: 200, owner: 'state', unlock: 'p_telegraph',
    desc: '싼 행정력과 약간의 인프라를 제공한다.',
    groups: [
      { name: '통신', pms: [
        { id: 'wire', name: '전신선', in: { tools: 1, paper: 2, lead: 1 }, special: { bureaucracy: 16, infra: 3 }, jobs: { clerks: 300, laborers: 500, machinists: 100 } },
        { id: 'radio', name: '무선 전신', unlock: 'p_radio', in: { radios: 2, paper: 2 }, special: { bureaucracy: 26, infra: 4 }, jobs: { clerks: 300, laborers: 300, engineers: 50 } }
      ] }
    ] },
  barracks: { name: '병영', cat: 'gov', cost: 200, owner: 'state',
    desc: '군사력. 위신과 국가 순위, 위기 대응에 쓰인다.',
    groups: [
      { name: '보병', pms: [
        { id: 'line', name: '전열 보병', in: { small_arms: 3, ammunition: 3 }, special: { army: 10 }, jobs: { soldiers: 2500, officers: 120 } },
        { id: 'rifle', name: '강선 보병', unlock: 'm_rifling', in: { small_arms: 5, ammunition: 5 }, special: { army: 18 }, jobs: { soldiers: 2500, officers: 150 } },
        { id: 'trench', name: '참호 보병', unlock: 'm_machine_guns', in: { small_arms: 7, ammunition: 9 }, special: { army: 30 }, jobs: { soldiers: 2500, officers: 180 } }
      ] },
      { name: '포병', pms: [
        { id: 'none', name: '없음' },
        { id: 'arty', name: '포병 대대', unlock: 'm_artillery', in: { artillery: 4, ammunition: 3 }, special: { army: 12 }, jobs: { soldiers: 500, officers: 50 } }
      ] },
      { name: '지원', pms: [
        { id: 'none', name: '없음' },
        { id: 'motor', name: '기계화 부대', unlock: 'm_mobile', in: { automobiles: 2, oil: 2 }, special: { army: 15 }, jobs: { soldiers: 300, officers: 50 } },
        { id: 'air', name: '항공 지원', unlock: 'm_aviation', in: { aeroplanes: 2, oil: 2 }, special: { army: 22 }, jobs: { soldiers: 300, officers: 80 } }
      ] }
    ] },
  naval_base: { name: '해군 기지', cat: 'gov', cost: 250, owner: 'state', coastal: true,
    desc: '해군력. 전쟁 때 해상 봉쇄를 하거나 막는다. 수송선도 조금 보호한다.',
    groups: [
      { name: '함대', pms: [
        { id: 'sail', name: '범선 함대', in: { ships: 1, wood: 2, ammunition: 1 }, special: { navy: 8 }, jobs: { soldiers: 900, officers: 60 } },
        { id: 'ironclad', name: '증기 철갑함', unlock: 'p_steel_ships', in: { ships: 2, coal: 3, ammunition: 2 }, special: { navy: 18 }, jobs: { soldiers: 900, officers: 90, machinists: 100 } },
        { id: 'dread', name: '노급 전함', unlock: 'm_dreadnought', in: { ships: 3, oil: 3, ammunition: 3, artillery: 1 }, special: { navy: 34 }, jobs: { soldiers: 1000, officers: 120, machinists: 200 } }
      ] },
      { name: '보조', pms: [
        { id: 'none', name: '없음' },
        { id: 'sub', name: '잠수함 전대', unlock: 'm_submarine', in: { ships: 1, oil: 1, ammunition: 1 }, special: { navy: 10 }, jobs: { soldiers: 200, officers: 40, machinists: 60 } }
      ] }
    ] }
};

/* ── 기술 ─────────────────────────────────
   tree: p 생산, s 사회, m 군사 / era 1~5. mod: 상시 효과 */
const TECH_TREES = { p: '생산', s: '사회', m: '군사' };
const ERA_COST = [0, 3200, 6400, 14000, 28000, 45000];
const TECHS = {
  // 생산
  p_crop:          { name: '윤작',          tree: 'p', era: 1, req: [], desc: '농장·목장 생산 방식 개선' },
  p_lathe:         { name: '선반',          tree: 'p', era: 1, req: [], desc: '철제 공구·선반 가공·철골 건설' },
  p_mech_tools:    { name: '기계 공구',     tree: 'p', era: 1, req: ['p_lathe'], desc: '농기구·톱·조면기' },
  p_steam:         { name: '증기 기관',     tree: 'p', era: 1, req: ['p_lathe'], desc: '기계 공장(엔진), 증기 펌프, 석탄 가마' },
  p_railways:      { name: '철도',          tree: 'p', era: 2, req: ['p_steam'], desc: '철도 건설, 운송 상품', mod: { infra: 10 } },
  p_steel:         { name: '베서머 제강',   tree: 'p', era: 2, req: ['p_steam'], desc: '제철소, 강철 상품' },
  p_canning:       { name: '통조림',        tree: 'p', era: 2, req: ['p_crop'], desc: '식품 공장 통조림 생산' },
  p_sewing:        { name: '재봉틀',        tree: 'p', era: 2, req: ['p_mech_tools'], desc: '섬유 공장 재봉틀' },
  p_chem:          { name: '화학 공업',     tree: 'p', era: 2, req: ['p_steam'], desc: '화학 공장(비료), 아황산 펄프' },
  p_steamships:    { name: '증기선',        tree: 'p', era: 2, req: ['p_steam'], desc: '증기선 항구, 증기 트롤선', mod: { convoyMult: 0.1 } },
  p_fertilization: { name: '비료 농법',     tree: 'p', era: 3, req: ['p_chem', 'p_crop'], desc: '농장 비료 농법' },
  p_explosives:    { name: '폭약',          tree: 'p', era: 3, req: ['p_chem'], desc: '폭약 공장, 발파 채굴, 무연 화약' },
  p_mech_mining:   { name: '기계화 채굴',   tree: 'p', era: 3, req: ['p_railways'], desc: '광산 기계 드릴' },
  p_open_hearth:   { name: '평로 제강',     tree: 'p', era: 3, req: ['p_steel'], desc: '평로, 강철 공구·엔진, 강철 골조 건설' },
  p_electricity:   { name: '전기',          tree: 'p', era: 3, req: ['p_open_hearth', 's_positivism'], desc: '발전소, 전력 상품, 전기 생산 방식들' },
  p_combustion:    { name: '내연 기관',     tree: 'p', era: 4, req: ['p_open_hearth'], desc: '유정, 석유 상품, 석유 화력' },
  p_rubber:        { name: '고무 가공',     tree: 'p', era: 4, req: ['p_chem'], desc: '고무 농장, 고무 상품' },
  p_telephone:     { name: '전화',          tree: 'p', era: 4, req: ['p_electricity', 'p_rubber'], desc: '전기 산업, 전화기, 전화 교환' },
  p_automobile:    { name: '자동차',        tree: 'p', era: 4, req: ['p_combustion', 'p_rubber'], desc: '자동차 조립' },
  p_concrete:      { name: '철근 콘크리트', tree: 'p', era: 4, req: ['p_open_hearth', 'p_explosives'], desc: '철근 콘크리트 건설', mod: { infra: 10 } },
  p_tractors:      { name: '트랙터',        tree: 'p', era: 5, req: ['p_automobile'], desc: '농업 기계화(트랙터)' },
  p_assembly:      { name: '조립 라인',     tree: 'p', era: 5, req: ['p_automobile', 'p_electricity'], desc: '전기로, 회전식 시추, 공업 생산 +10%, 규모의 경제 한도 +10%p', mod: { prod_ind: 0.1, prod_heavy: 0.1, scaleCap: 0.1 } },
  p_seed_drill:    { name: '파종기',        tree: 'p', era: 1, req: [], desc: '곡물 생산 +10%', mod: { out_grain: 0.1 } },
  p_coke:          { name: '코크스 제련',   tree: 'p', era: 1, req: [], desc: '철광석 +10%, 강철 +5%', mod: { out_iron: 0.1, out_steel: 0.05 } },
  p_water_frame:   { name: '수력 방적기',   tree: 'p', era: 1, req: ['p_lathe'], desc: '의류 +8%, 직물 +5%', mod: { out_clothes: 0.08, out_fabric: 0.05 } },
  p_drainage:      { name: '배수 개량',     tree: 'p', era: 1, req: ['p_seed_drill'], desc: '곡물 +5%, 자원 개발 비용 −15%', mod: { out_grain: 0.05, devCost: -0.15 } },
  p_interchangeable:{ name: '호환 부품',    tree: 'p', era: 2, req: ['p_mech_tools'], desc: '공구·소총 +10%', mod: { out_tools: 0.1, out_small_arms: 0.1 } },
  p_gas_light:     { name: '가스 조명',     tree: 'p', era: 2, req: ['p_steam'], desc: '서비스·기반 시설 생산 +5%, 중산층 생활 수준 +0.3', mod: { prod_srv: 0.05, sol_middle: 0.3 } },
  p_rotary_press:  { name: '윤전 인쇄기',   tree: 'p', era: 2, req: ['p_steam'], desc: '종이 +12%, 행정력 +5%', mod: { out_paper: 0.12, bureauMult: 0.05 } },
  p_harvester:     { name: '기계식 수확기', tree: 'p', era: 3, req: ['p_mech_tools', 'p_steel'], desc: '곡물 +10%, 농업 생산 +5%', mod: { out_grain: 0.1, prod_agri: 0.05 } },
  p_pasteurization:{ name: '저온 살균',     tree: 'p', era: 3, req: ['p_canning'], desc: '식료품 +10%, 식품 부패 −50%, 인구 증가 +0.1%p', mod: { out_groceries: 0.1, spoil: -0.5, growth: 0.001 } },
  p_rail_signal:   { name: '철도 신호 체계', tree: 'p', era: 3, req: ['p_railways', 'p_telegraph'], desc: '운송 +15%, 인프라 +6', mod: { out_transportation: 0.15, infra: 6 } },
  p_turbine:       { name: '증기 터빈',     tree: 'p', era: 4, req: ['p_electricity'], desc: '전력 +15%, 수송선 +10%', mod: { out_electricity: 0.15, convoyMult: 0.1 } },
  p_refrig_ships:  { name: '냉동선',        tree: 'p', era: 4, req: ['p_refrigeration', 'p_steel_ships'], desc: '상대국 무역 여력 +20%, 부패 −30%', mod: { tradeCap: 0.2, spoil: -0.3 } },
  p_elevator:      { name: '엘리베이터·고층 건물', tree: 'p', era: 4, req: ['p_open_hearth', 'p_electricity'], desc: '서비스·기반 시설 생산 +8%', mod: { prod_srv: 0.08 } },
  p_electric_light:{ name: '전기 조명',     tree: 'p', era: 4, req: ['p_electricity'], desc: '서비스 +8%, 중산층 생활 수준 +0.5', mod: { out_services: 0.08, sol_middle: 0.5 } },
  p_sci_mgmt:      { name: '과학적 관리',   tree: 'p', era: 4, req: ['p_electricity', 's_statistics'], desc: '경공업·중공업 생산 +5%', mod: { prod_ind: 0.05, prod_heavy: 0.05 } },
  p_diesel:        { name: '디젤 기관',     tree: 'p', era: 5, req: ['p_combustion'], desc: '운송 +10%, 수송선 +15%', mod: { out_transportation: 0.1, convoyMult: 0.15 } },
  p_synth_rubber:  { name: '합성 고무',     tree: 'p', era: 5, req: ['p_rubber', 'p_combustion'], desc: '화학 공장 합성 고무(석유→고무)' },
  p_canal:         { name: '운하 건설',     tree: 'p', era: 1, req: ['p_lathe'], desc: '인프라 +12', mod: { infra: 12 } },
  p_cement:        { name: '포틀랜드 시멘트', tree: 'p', era: 2, req: ['p_steam'], desc: '시멘트 공장, 시멘트 상품' },
  p_telegraph:     { name: '전신',          tree: 'p', era: 2, req: ['p_steam'], desc: '전신국, 행정력 +5%', mod: { bureauMult: 0.05 } },
  p_steel_ships:   { name: '강철 선박',     tree: 'p', era: 3, req: ['p_open_hearth', 'p_steamships'], desc: '강철선 조선, 강철 화물선 항구, 수송선 +15%', mod: { convoyMult: 0.15 } },
  p_dyes:          { name: '합성 염료',     tree: 'p', era: 3, req: ['p_chem'], desc: '합성 염료 공장' },
  p_refrigeration: { name: '냉동 기술',     tree: 'p', era: 4, req: ['p_electricity'], desc: '냉동 식품, 냉장 목축' },
  p_nitrogen:      { name: '질소 고정',     tree: 'p', era: 4, req: ['p_electricity', 'p_fertilization'], desc: '화학 공장 질소 고정' },
  p_hydro:         { name: '수력 발전',     tree: 'p', era: 4, req: ['p_electricity', 'p_cement'], desc: '수력 발전소, 전기 가마' },
  p_radio:         { name: '무선 통신',     tree: 'p', era: 5, req: ['p_telephone'], desc: '라디오 상품·조립, 무선 전신' },
  p_aeroplanes:    { name: '동력 비행',     tree: 'p', era: 5, req: ['p_automobile'], desc: '항공기 공장, 항공기 상품' },
  // 사회
  s_rationalism:   { name: '합리주의',      tree: 's', era: 1, req: [], desc: '혁신 +10%, 세속주의 법', mod: { innovMult: 0.1 } },
  s_banking:       { name: '근대 은행업',   tree: 's', era: 1, req: [], desc: '신용 한도 +50%, 투자율 +5%p', mod: { creditMult: 0.5, reinvest: 0.05 } },
  s_civil_service: { name: '공무원 제도',   tree: 's', era: 1, req: [], desc: '능력주의 관료제, 행정력 +10%', mod: { bureauMult: 0.1 } },
  s_economics:     { name: '고전 경제학',   tree: 's', era: 1, req: ['s_banking'], desc: '비례 과세, 관세 수입 +10%', mod: { tariffEff: 0.1 } },
  s_positivism:    { name: '실증주의',      tree: 's', era: 2, req: ['s_rationalism'], desc: '실험 연구소, 공교육 사상', mod: { innovMult: 0.1 } },
  s_public_schools:{ name: '공교육',        tree: 's', era: 2, req: ['s_positivism'], desc: '공교육 법, 아동 노동 금지 법' },
  s_medicine:      { name: '근대 의학',     tree: 's', era: 2, req: ['s_rationalism'], desc: '공공 보건 법, 인구 증가', mod: { growth: 0.002 } },
  s_democracy:     { name: '민주주의',      tree: 's', era: 2, req: ['s_rationalism'], desc: '의회 공화국·보통 선거 법' },
  s_labor:         { name: '노동 운동',     tree: 's', era: 2, req: ['s_economics'], desc: '규제 기관·노동자 보호·누진 과세 법' },
  s_intl_relations:{ name: '국제 관계',     tree: 's', era: 2, req: ['s_civil_service'], desc: '방위 조약·동맹, 영향력 +20', mod: { influence: 20 } },
  s_central_bank:  { name: '중앙은행',      tree: 's', era: 3, req: ['s_economics'], desc: '신용 한도 +50%, 이자 −1%p', mod: { creditMult: 0.5, interest: -0.01 } },
  s_mass_media:    { name: '대중 매체',     tree: 's', era: 3, req: ['s_public_schools'], desc: '타자기 행정, 영향력 +15, 정당성 +5', mod: { influence: 15, legit: 5 } },
  s_intl_trade:    { name: '국제 무역',     tree: 's', era: 3, req: ['s_intl_relations', 's_economics'], desc: '관세 동맹 조약, 수송선 +25%', mod: { convoyMult: 0.25 } },
  s_socialism:     { name: '사회주의',      tree: 's', era: 3, req: ['s_labor'], desc: '계획 경제 법' },
  s_welfare:       { name: '사회 보장',     tree: 's', era: 4, req: ['s_socialism', 's_medicine'], desc: '노령 연금 법' },
  s_suffrage:      { name: '여성 참정권',   tree: 's', era: 4, req: ['s_democracy', 's_mass_media'], desc: '노동 인구 +5%p', mod: { workforce: 0.05 } },
  s_bookkeeping:   { name: '근대 회계',     tree: 's', era: 1, req: [], desc: '세금 징수 +3%, 기업 대출 가산 금리 −0.5%p', mod: { taxEff: 0.03, firmSpread: -0.005 } },
  s_statistics:    { name: '국가 통계',     tree: 's', era: 2, req: ['s_civil_service'], desc: '행정력 +10%, 세금 징수 +2%', mod: { bureauMult: 0.1, taxEff: 0.02 } },
  s_income_tax:    { name: '소득세 행정',   tree: 's', era: 2, req: ['s_economics'], desc: '세금 징수 +4%', mod: { taxEff: 0.04 } },
  s_limited_liab:  { name: '유한 책임 회사', tree: 's', era: 2, req: ['s_joint_stock'], desc: '투자율 +3%p, 파산 손실 −50%', mod: { reinvest: 0.03, bankrCushion: 0.5 } },
  s_sanitation:    { name: '위생 개혁',     tree: 's', era: 2, req: ['s_medicine'], desc: '인구 증가 +0.2%p, 보건력 +15%', mod: { growth: 0.002, healthMult: 0.15 } },
  s_vaccination:   { name: '예방 접종',     tree: 's', era: 3, req: ['s_sanitation'], desc: '인구 증가 +0.2%p', mod: { growth: 0.002 } },
  s_credit_rating: { name: '신용 평가',     tree: 's', era: 3, req: ['s_central_bank'], desc: '기업 가산 금리 −1%p, 신용 한도 +20%', mod: { firmSpread: -0.01, creditMult: 0.2 } },
  s_advertising:   { name: '광고·대중 소비', tree: 's', era: 4, req: ['s_mass_media'], desc: '중산층·상류층 소비 +4%', mod: { consumer: 0.04 } },
  s_antitrust:     { name: '독점 규제법',   tree: 's', era: 4, req: ['s_economics', 's_mass_media'], desc: '모든 생산 +2%, 소시민 +1', mod: { prod: 0.02, ig_petite: 1 } },
  s_social_ins:    { name: '사회 보험',     tree: 's', era: 4, req: ['s_welfare'], desc: '복지 비용 −20%, 보건력 +10%', mod: { welfareEff: 0.2, healthMult: 0.1 } },
  s_antibiotics:   { name: '항생제',        tree: 's', era: 5, req: ['s_vaccination', 'p_chem'], desc: '인구 증가 +0.3%p, 보건력 +20%', mod: { growth: 0.003, healthMult: 0.2 } },
  s_planning:      { name: '경제 계획 기법', tree: 's', era: 5, req: ['s_socialism', 's_statistics'], desc: '건설 효율 +10%', mod: { constrMult: 0.1 } },
  s_joint_stock:   { name: '주식회사',      tree: 's', era: 1, req: ['s_banking'], desc: '금융 지구, 투자율 +3%p', mod: { reinvest: 0.03 } },
  s_surveying:     { name: '지질 조사',     tree: 's', era: 1, req: [], desc: '광물 탐사(자원 개발) 가능' },
  s_stock_exchange:{ name: '증권 거래소',   tree: 's', era: 3, req: ['s_central_bank', 's_joint_stock'], desc: '금융 지구 증권 거래소, 민간 건설 몫 +10%p', mod: { privShare: 0.1 } },
  s_germ_theory:   { name: '세균설',        tree: 's', era: 3, req: ['s_medicine'], desc: '종합 병원, 인구 증가 +0.2%p', mod: { growth: 0.002 } },
  s_macro:         { name: '거시 경제학',   tree: 's', era: 5, req: ['s_central_bank', 's_welfare'], desc: '경기 변동 폭 −40%', mod: { cycleDamp: 0.4 } },
  s_psychology:    { name: '현대 경영학',   tree: 's', era: 5, req: ['s_mass_media', 's_central_bank'], desc: '모든 생산 +5%, 혁신 +10%', mod: { prod: 0.05, innovMult: 0.1 } },
  // 군사
  m_drill:         { name: '근대 훈련',     tree: 'm', era: 1, req: [], desc: '군사력 +10%', mod: { armyMult: 0.1 } },
  m_rifling:       { name: '강선',          tree: 'm', era: 2, req: ['m_drill', 'p_lathe'], desc: '강선 소총·강선 보병' },
  m_conscription:  { name: '징병제',        tree: 'm', era: 2, req: ['m_drill'], desc: '징병제 법' },
  m_artillery:     { name: '근대 포병',     tree: 'm', era: 2, req: ['m_rifling', 'p_steel'], desc: '대포 주조, 포병 대대' },
  m_general_staff: { name: '참모 본부',     tree: 'm', era: 3, req: ['m_conscription'], desc: '군사력 +20%, 영향력 +10', mod: { armyMult: 0.2, influence: 10 } },
  m_machine_guns:  { name: '기관총',        tree: 'm', era: 4, req: ['m_artillery', 'p_open_hearth'], desc: '기관총 생산, 참호 보병' },
  m_telegraph_cmd: { name: '전신 지휘',     tree: 'm', era: 3, req: ['p_telegraph', 'm_drill'], desc: '군사력 +5%, 영향력 +5', mod: { armyMult: 0.05, influence: 5 } },
  m_rail_mobil:    { name: '철도 동원',     tree: 'm', era: 3, req: ['p_railways', 'm_general_staff'], desc: '군사력 +10%', mod: { armyMult: 0.1 } },
  m_naval_guns:    { name: '근대 함포',     tree: 'm', era: 4, req: ['p_steel_ships', 'm_artillery'], desc: '수송선 +10, 군사력 +5%, 해군력 +15%', mod: { convoys: 10, armyMult: 0.05, navyMult: 0.15 } },
  m_air_defense:   { name: '방공',          tree: 'm', era: 5, req: ['m_aviation'], desc: '군사력 +10%', mod: { armyMult: 0.1 } },
  m_breech:        { name: '후장식 소총',   tree: 'm', era: 3, req: ['m_rifling'], desc: '군사력 +10%', mod: { armyMult: 0.1 } },
  m_mobile:        { name: '기계화 부대',   tree: 'm', era: 5, req: ['p_automobile', 'm_logistics'], desc: '병영 기계화 부대' },
  m_aviation:      { name: '군용 항공',     tree: 'm', era: 5, req: ['p_aeroplanes', 'm_machine_guns'], desc: '병영 항공 지원' },
  m_fortify:       { name: '근대 요새',     tree: 'm', era: 2, req: ['m_drill', 'p_cement'], desc: '방어전 전투력 +15%', mod: { defBonus: 0.15 } },
  m_field_hosp:    { name: '야전 병원',     tree: 'm', era: 2, req: ['m_drill', 's_medicine'], desc: '전사자 −25%, 전쟁 피로 −10%', mod: { casRed: 0.25, exhRed: 0.1 } },
  m_mass_mobil:    { name: '대량 동원',     tree: 'm', era: 3, req: ['m_conscription', 'p_railways'], desc: '동원병 전투력 +25%, 동원 속도 2배', mod: { mobMult: 0.25, mobSpeed: 1 } },
  m_dreadnought:   { name: '노급 전함',     tree: 'm', era: 4, req: ['m_naval_guns'], desc: '해군 기지 노급 전함, 해군력 +10%', mod: { navyMult: 0.1 } },
  m_submarine:     { name: '잠수함',        tree: 'm', era: 5, req: ['m_dreadnought', 'p_diesel'], desc: '해군 기지 잠수함 전대, 봉쇄 효과 +25%', mod: { blockade: 0.25 } },
  m_combined_arms: { name: '제병 협동',     tree: 'm', era: 5, req: ['m_machine_guns', 'm_logistics'], desc: '군사력 +10%, 동원병 전투력 +15%', mod: { armyMult: 0.1, mobMult: 0.15 } },
  s_intl_law:      { name: '국제법',        tree: 's', era: 3, req: ['s_intl_relations'], desc: '악명 감소 2배, 강화 수락 +10', mod: { infamyDecay: 1, peaceAccept: 10 } },
  s_war_economy:   { name: '전시 경제',     tree: 's', era: 4, req: ['s_statistics', 'm_general_staff'], desc: '동원 비용 −20%, 전쟁 피로 −15%', mod: { mobCost: -0.2, exhRed: 0.15 } },
  s_propaganda:    { name: '전시 선전',     tree: 's', era: 4, req: ['s_mass_media'], desc: '전쟁 중 안정도 하락 −30%, 전쟁 피로 −10%', mod: { warStab: -0.3, exhRed: 0.1 } },
  m_logistics:     { name: '군수 보급',     tree: 'm', era: 4, req: ['m_general_staff', 'p_railways'], desc: '군사력 +15%, 병영 투입재 −10%', mod: { armyMult: 0.15 } }
};
const START_TECHS = [];

/* ── 이익 집단 ─────────────────────────────
   members: 직업별 가입 비율 */
const IGS = {
  landowners:    { name: '지주층',     color: '#c9a35a', members: { aristocrats: 1, farmers: 0.15 } },
  industrialists:{ name: '산업 자본가', color: '#6fa8dc', members: { capitalists: 1, engineers: 0.2, shopkeepers: 0.15 } },
  unions:        { name: '노동조합',   color: '#e06666', members: { laborers: 0.4, machinists: 0.6, soldiers: 0.1, unemployed: 0.3 } },
  intelligentsia:{ name: '지식인',     color: '#8e7cc3', members: { academics: 0.8, clerks: 0.2, engineers: 0.4, bureaucrats: 0.1 } },
  petite:        { name: '소시민',     color: '#93c47d', members: { shopkeepers: 0.6, clerks: 0.4, bureaucrats: 0.4, farmers: 0.1 } },
  devout:        { name: '종교계',     color: '#d5a6bd', members: { peasants: 0.3, farmers: 0.2, laborers: 0.15 } },
  armed:         { name: '군부',       color: '#a0a0a0', members: { officers: 1, soldiers: 0.5 } },
  rural:         { name: '농민 단체',  color: '#b6a36b', members: { peasants: 0.55, farmers: 0.5, laborers: 0.1, unemployed: 0.3 } }
};
const STRATA_POWER = { lower: 1, middle: 6, upper: 60 };

/* ── 법 ───────────────────────────────────
   ig: 이익 집단 선호(-2~+2), mod: 효과 */
const LAWS = {
  governance: { name: '통치 원칙', opts: {
    monarchy:      { name: '군주제',       ig: { landowners: 2, devout: 1, armed: 1, intelligentsia: -1 }, mod: { legit: 10 }, desc: '정당성 +10' },
    presidential:  { name: '대통령 공화국', ig: { industrialists: 1, petite: 1, armed: 1, intelligentsia: 1, landowners: -1, devout: -1 }, mod: { legit: 5, lawSpeed: 0.1 }, desc: '정당성 +5, 법 제정 +10%' },
    parliamentary: { name: '의회 공화국',  unlock: 's_democracy', ig: { intelligentsia: 2, unions: 1, industrialists: 1, landowners: -2, armed: -1 }, mod: { lawSpeed: 0.25, stability: 3 }, desc: '법 제정 +25%, 안정도 +3' }
  } },
  power: { name: '권력 분배', opts: {
    autocracy:  { name: '전제정',     ig: { landowners: 1, armed: 1, intelligentsia: -2, unions: -2, industrialists: -1, petite: -1 }, vote: { lower: 0.05, middle: 0.2, upper: 1 }, mod: { bureauDemand: -0.2 }, desc: '하층·중산층 정치력 매우 낮음, 행정 수요 −20%' },
    oligarchy:  { name: '과두정',     ig: { landowners: 2, industrialists: 1, intelligentsia: -1, unions: -2, rural: -1 }, vote: { lower: 0.1, middle: 0.5, upper: 1 }, desc: '상류층 중심' },
    wealth:     { name: '재산 선거권', ig: { industrialists: 2, petite: 1, landowners: -1, unions: -1 }, vote: { lower: 0.3, middle: 1, upper: 1 }, mod: { legit: 5 }, desc: '정당성 +5' },
    universal:  { name: '보통 선거',  unlock: 's_democracy', ig: { intelligentsia: 2, unions: 2, rural: 1, landowners: -2, industrialists: -1 }, vote: { lower: 1, middle: 1, upper: 0.6 }, mod: { legit: 10, bureauDemand: 0.1 }, desc: '정당성 +10, 행정 수요 +10%' }
  } },
  economy: { name: '경제 체제', opts: {
    traditionalism: { name: '전통주의', ig: { landowners: 2, devout: 1, rural: 1, industrialists: -2, intelligentsia: -1 }, mod: { privShare: 0.2, reinvest: 0.1, prod_agri: 0.05 }, desc: '민간 건설 20%, 투자율 10%, 농업 +5%' },
    interventionism:{ name: '간섭주의', ig: { petite: 1, armed: 1, landowners: -1 }, mod: { privShare: 0.3, reinvest: 0.2, govOwn: 1 }, desc: '민간 건설 30%, 투자율 20%, 정부가 지은 건물은 국유(이윤이 국고로)' },
    laissez_faire:  { name: '자유방임', ig: { industrialists: 2, intelligentsia: 1, unions: -1, landowners: -1, armed: -1 }, mod: { privShare: 0.5, reinvest: 0.35, taxDivMult: -0.5 }, desc: '민간 건설 50%, 투자율 35%, 배당세 절반' },
    command:        { name: '계획 경제', unlock: 's_socialism', ig: { unions: 2, intelligentsia: 1, industrialists: -2, landowners: -2, petite: -2 }, mod: { privShare: 0, reinvest: 0, govOwn: 1, constrMult: 0.25, nationalize: 1 }, desc: '민간 투자 없음, 모든 이윤 국유화, 건설 효율 +25%' }
  } },
  trade: { name: '무역 정책', opts: {
    mercantilism:  { name: '중상주의', ig: { landowners: 1, armed: 1, industrialists: -1, intelligentsia: -1 }, mod: { tarImp: 0.3, tarExp: 0.05 }, desc: '수입 관세 30%, 수출 관세 5%' },
    protectionism: { name: '보호 무역', ig: { industrialists: 1, petite: 1, intelligentsia: -1 }, mod: { tarImp: 0.2, tarExp: 0 }, desc: '수입 관세 20%' },
    free_trade:    { name: '자유 무역', ig: { industrialists: 1, intelligentsia: 1, petite: -1, unions: -1 }, mod: { tarImp: 0.03, tarExp: 0, convoyMult: 0.25 }, desc: '관세 3%, 수송선 +25%' },
    isolationism:  { name: '고립주의', ig: { devout: 1, rural: 1, industrialists: -2, intelligentsia: -2 }, mod: { tarImp: 0.5, tarExp: 0.3, convoyMult: -0.6, stability: 3 }, desc: '관세 50%/30%, 수송선 −60%, 안정도 +3' }
  } },
  tax: { name: '과세', opts: {
    consumption: { name: '소비세 중심', ig: { landowners: 1, industrialists: 1, unions: -1, rural: -1 }, mod: { tax_lower: 0.06, tax_middle: 0.08, tax_upper: 0.08, tax_div: 0.1, consSlots: 4 }, desc: '소득세 6~8%, 배당세 10%, 소비세 4종' },
    land:        { name: '토지세',     ig: { industrialists: 1, landowners: -2, rural: -1 }, mod: { tax_lower: 0.08, tax_middle: 0.05, tax_upper: 0.08, tax_div: 0.12, consSlots: 2 }, desc: '지주 배당에 무거운 세금, 소비세 2종' },
    per_capita:  { name: '인두세',     ig: { landowners: 2, industrialists: 1, unions: -2, rural: -2 }, mod: { tax_lower: 0.12, tax_middle: 0.1, tax_upper: 0.06, tax_div: 0.06, consSlots: 2 }, desc: '하층에 무거운 세금' },
    proportional:{ name: '비례 과세',  unlock: 's_economics', ig: { petite: 1, intelligentsia: 1, landowners: -1 }, mod: { tax_lower: 0.12, tax_middle: 0.12, tax_upper: 0.12, tax_div: 0.12, consSlots: 1 }, desc: '모두 12%' },
    graduated:   { name: '누진 과세',  unlock: 's_labor', ig: { unions: 2, intelligentsia: 1, rural: 1, industrialists: -2, landowners: -2 }, mod: { tax_lower: 0.05, tax_middle: 0.15, tax_upper: 0.3, tax_div: 0.25, consSlots: 1 }, desc: '하층 5%, 중산층 15%, 상류층 30%' }
  } },
  labor: { name: '노동권', opts: {
    none:       { name: '노동권 없음', ig: { industrialists: 2, landowners: 1, unions: -2, intelligentsia: -1 }, mod: { wageFloor: 0.6, unionMult: -0.4 }, desc: '최저 임금 없음, 노동조합 영향력 −40%' },
    regulatory: { name: '규제 기관',  unlock: 's_labor', ig: { petite: 1, intelligentsia: 1, industrialists: -1 }, mod: { wageFloor: 0.8, prod: 0.03 }, desc: '임금 하한 0.8, 생산 +3%' },
    protection: { name: '노동자 보호', unlock: 's_labor', ig: { unions: 2, intelligentsia: 1, rural: 1, industrialists: -2, landowners: -1 }, mod: { wageFloor: 1.0, sol_lower: 1.5, unionMult: 0.3 }, desc: '임금 하한 1.0, 하층 생활 수준 +1.5' }
  } },
  child: { name: '아동 노동', opts: {
    allowed:    { name: '허용',   ig: { industrialists: 1, landowners: 1, intelligentsia: -2, unions: -1 }, mod: { workforce: 0.05, litTarget: -0.1 }, desc: '노동 인구 +5%p, 문해율 목표 −10%p' },
    restricted: { name: '제한',   ig: { intelligentsia: 1, devout: 1 }, mod: {}, desc: '효과 없음' },
    banned:     { name: '금지',   unlock: 's_public_schools', ig: { intelligentsia: 2, unions: 1, industrialists: -2 }, mod: { workforce: -0.03, litTarget: 0.1, litRate: 0.3 }, desc: '노동 인구 −3%p, 문해율 목표 +10%p' }
  } },
  education: { name: '교육', opts: {
    none:      { name: '교육 없음', ig: { landowners: 1, intelligentsia: -2, devout: -1 }, mod: { litTarget: 0.1 }, desc: '문해율 목표 10%' },
    religious: { name: '종교 학교', ig: { devout: 2, landowners: 1, intelligentsia: -1 }, mod: { litTarget: 0.3, eduCost: 0.00025 }, desc: '문해율 목표 30%, 1인당 비용 소' },
    public:    { name: '공교육',   unlock: 's_public_schools', ig: { intelligentsia: 2, petite: 1, unions: 1, devout: -2 }, mod: { litTarget: 0.7, eduCost: 0.0008, litRate: 0.5 }, desc: '문해율 목표 70%, 1인당 비용 큼' }
  } },
  health: { name: '보건', opts: {
    none:    { name: '없음',      ig: { industrialists: 1, unions: -1, rural: -1 }, mod: {}, desc: '전염병에 취약' },
    charity: { name: '자선 병원', ig: { devout: 2, petite: 1 }, mod: { growth: 0.002, healthCost: 0.0002 }, desc: '인구 증가 +0.2%p/년' },
    public:  { name: '공공 보건', unlock: 's_medicine', ig: { unions: 2, intelligentsia: 1, rural: 1, industrialists: -1, devout: -1 }, mod: { growth: 0.005, healthCost: 0.0006, sol_lower: 1, sol_middle: 1 }, desc: '인구 증가 +0.5%p/년, 생활 수준 +1' }
  } },
  welfare: { name: '복지', opts: {
    none:     { name: '없음',     ig: { industrialists: 1, landowners: 1, unions: -2 }, mod: {}, desc: '실업자에게 지원 없음' },
    relief:   { name: '빈민 구제', ig: { devout: 1, unions: 1, rural: 1 }, mod: { welfare: 0.02 }, desc: '실업자·자급농 1인당 주급 £0.02 지원' },
    pensions: { name: '노령 연금', unlock: 's_welfare', ig: { unions: 2, intelligentsia: 1, petite: 1, industrialists: -2, landowners: -1 }, mod: { welfare: 0.035, pension: 0.012, sol_lower: 1 }, desc: '실업자 지원 + 모든 하층에 연금' }
  } },
  church: { name: '종교와 국가', opts: {
    state:    { name: '국교',       ig: { devout: 2, landowners: 1, intelligentsia: -2 }, mod: { devoutMult: 0.5, legit: 5, tithe: 1, piety: 0.08 }, desc: '종교계 영향력 +50%, 정당성 +5, 국교회가 십일조를 걷음(교회 재산↑), 신앙심 +8%p, 국교로 개종 압력' },
    separate: { name: '정교 분리',  ig: { intelligentsia: 1, petite: 1, industrialists: 1, devout: -1 }, mod: { tithe: 0.5 }, desc: '교회는 헌금으로만 운영(교회 재산 증가 절반)' },
    secular:  { name: '세속주의',   unlock: 's_rationalism', ig: { intelligentsia: 2, devout: -2, rural: -1 }, mod: { devoutMult: -0.5, innovMult: 0.1, tithe: 0.25, piety: -0.1, secularize: 0.5 }, desc: '종교계 영향력 −50%, 혁신 +10%, 신앙심 −10%p, 세속화 +50%' }
  } },
  tolerance: { name: '종교 관용', opts: {
    persecution: { name: '이교 탄압',   ig: { devout: 2, landowners: 1, intelligentsia: -2, petite: -1 }, mod: { tension: 0.6, discrim: 2, convert: 1.5, stability: -2 }, desc: '국교로 강하게 개종시키지만 종교 긴장 +60%, 소수 신자 생활 수준 −2' },
    privileged:  { name: '국교 우대',   ig: { devout: 1, landowners: 1, intelligentsia: -1 }, mod: { discrim: 1, convert: 0.6 }, desc: '소수 신자 생활 수준 −1, 국교로 약한 개종 압력' },
    tolerance:   { name: '종교 관용',   unlock: 's_rationalism', ig: { intelligentsia: 1, petite: 1, devout: -1 }, mod: { tension: -0.4 }, desc: '종교 긴장 −40%, 차별 없음' },
    freedom:     { name: '신앙의 자유', unlock: 's_democracy', ig: { intelligentsia: 2, unions: 1, devout: -2, landowners: -1 }, mod: { tension: -0.7, secularize: 0.25, migAttract: 1 }, desc: '종교 긴장 −70%, 세속화 +25%, 이민 매력 +' }
  } },
  migration: { name: '이민', opts: {
    closed: { name: '이민 제한', ig: { rural: 1, devout: 1, industrialists: -1 }, mod: { migration: 0 }, desc: '이민 없음' },
    open:   { name: '이민 개방', ig: { industrialists: 2, intelligentsia: 1, rural: -1, unions: -1 }, mod: { migration: 1 }, desc: '생활 수준이 높으면 이민자 유입' }
  } },
  bureaucracy: { name: '관료제', opts: {
    hereditary:  { name: '세습 관료',  ig: { landowners: 2, intelligentsia: -1, petite: -1 }, mod: { bureauMult: -0.15 }, desc: '행정력 −15%' },
    patronage:   { name: '엽관제',    ig: { armed: 1, petite: 1 }, mod: {}, desc: '' },
    meritocratic:{ name: '능력주의',  unlock: 's_civil_service', ig: { intelligentsia: 2, petite: 1, landowners: -2 }, mod: { bureauMult: 0.2 }, desc: '행정력 +20%' }
  } },
  currency: { name: '통화 제도', opts: {
    bimetallic: { name: '복본위제', ig: {}, mod: {}, desc: '금·은 병용. 효과 없음' },
    gold:       { name: '금본위제', ig: { industrialists: 1, landowners: 1, unions: -1, rural: -1 }, mod: { creditMult: -0.25, interest: -0.005, goldValue: 0.5, stability: 2, cycleDamp: -0.15 }, desc: '신용 한도 −25%, 이자 −0.5%p, 금 가치 +50%, 안정도 +2, 경기 변동 +15%' },
    fiat:       { name: '관리 통화', unlock: 's_central_bank', ig: { intelligentsia: 1, unions: 1, landowners: -2, industrialists: -1 }, mod: { creditMult: 0.75, cycleDamp: 0.3, goldValue: -0.3 }, desc: '신용 한도 +75%, 경기 변동 −30%, 금 가치 −30%' }
  } },
  army: { name: '군대', opts: {
    professional: { name: '직업 군대', ig: { armed: 2, landowners: 1 }, mod: { armyMult: 0.15 }, desc: '군사력 +15%' },
    militia:      { name: '민병대',   ig: { rural: 1, landowners: 1, armed: -2 }, mod: { armyMult: -0.3, stability: 2 }, desc: '군사력 −30%, 안정도 +2' },
    conscription: { name: '징병제',   unlock: 'm_conscription', ig: { armed: 1, rural: -2, unions: -1 }, mod: { armyMult: 0.4 }, desc: '군사력 +40%' }
  } }
};
const START_LAWS = {
  governance: 'monarchy', power: 'oligarchy', economy: 'traditionalism', trade: 'mercantilism', tax: 'consumption',
  labor: 'none', child: 'allowed', education: 'religious', health: 'none', welfare: 'none', church: 'state',
  migration: 'closed', tolerance: 'privileged', bureaucracy: 'hereditary', currency: 'bimetallic', army: 'professional'
};
const TAX_LEVELS = [
  { name: '매우 낮음', mult: 0.5, sol: 0.6, stab: 3 },
  { name: '낮음',     mult: 0.75, sol: 0.3, stab: 1 },
  { name: '보통',     mult: 1,    sol: 0,   stab: 0 },
  { name: '높음',     mult: 1.3,  sol: -0.4, stab: -3 },
  { name: '매우 높음', mult: 1.6, sol: -0.9, stab: -7 }
];

/* ── 국가(외교 상대) ──────────────────────
   gdpX: 시작 시 우리 GDP 대비 배수, growth: 연 성장률, prices: 그 나라 시장 가격 배수(낮을수록 싸게 판다),
   tariff: 그 나라 관세, temper: 성향(공격성) */
const NATIONS = {
  albion:   { name: '알비온 연합왕국', color: '#c0504d', gdpX: 3.4, growth: 0.020, armyX: 1.6, navyX: 2.6, pop: 26e6, tariff: 0.05, temper: 0.4, rel: 10,
              prices: { clothes: 0.75, fabric: 0.8, tools: 0.8, engines: 0.8, steel: 0.85, coal: 0.85, tea: 0.85, grain: 1.2, wood: 1.15, liquor: 1.1 } },
  gallia:   { name: '갈리아 공화국', color: '#4f81bd', gdpX: 2.3, growth: 0.016, armyX: 1.5, navyX: 1.4, pop: 35e6, tariff: 0.15, temper: 0.5, rel: 0,
              prices: { liquor: 0.7, lux_clothes: 0.7, lux_furniture: 0.75, glass: 0.85, grain: 0.95, iron: 1.15, coal: 1.2 } },
  teutonia: { name: '테우토니아 연방', color: '#7f7f7f', gdpX: 1.25, growth: 0.034, armyX: 1.3, navyX: 0.9, pop: 30e6, tariff: 0.15, temper: 0.6, rel: 5,
              prices: { coal: 0.75, iron: 0.85, steel: 0.85, fertilizer: 0.75, explosives: 0.8, paper: 0.9, tea: 1.2, sugar: 1.2 } },
  tsardom:  { name: '북방 차르국', color: '#9bbb59', gdpX: 1.4, growth: 0.014, armyX: 1.8, navyX: 0.8, pop: 52e6, tariff: 0.25, temper: 0.7, rel: -10,
              prices: { grain: 0.65, wood: 0.65, fabric: 0.9, iron: 0.9, oil: 0.75, tools: 1.3, clothes: 1.2, engines: 1.35 } },
  orient:   { name: '동방 제국', color: '#f79646', gdpX: 2.6, growth: 0.007, armyX: 1.2, navyX: 0.7, pop: 380e6, tariff: 0.08, temper: 0.3, rel: 0,
              prices: { tea: 0.55, fabric: 0.7, sugar: 0.85, grain: 0.85, lux_clothes: 0.8, tools: 1.4, engines: 1.5, small_arms: 1.4 } },
  columbia: { name: '신대륙 연방', color: '#4bacc6', gdpX: 1.1, growth: 0.045, armyX: 0.5, navyX: 0.9, pop: 17e6, tariff: 0.25, temper: 0.3, rel: 15,
              prices: { grain: 0.7, meat: 0.7, wood: 0.75, fabric: 0.65, tobacco: 0.75, coal: 0.85, oil: 0.7, lux_clothes: 1.3, tools: 1.15 } },
  sultanate:{ name: '남해 술탄국', color: '#8064a2', gdpX: 0.7, growth: 0.012, armyX: 0.8, navyX: 0.6, pop: 30e6, tariff: 0.1, temper: 0.4, rel: 5,
              prices: { tea: 0.6, sugar: 0.6, rubber: 0.55, tobacco: 0.7, fish: 0.8, tools: 1.3, small_arms: 1.3, clothes: 1.15 } }
};

/* ── 조약 ─────────────────────────────────
   upkeep: 주간 영향력 사용, minRel: 최소 관계, years: 기간 */
const TREATIES = {
  trade:     { name: '무역 협정',   upkeep: 8,  minRel: 0,  years: 5, desc: '서로의 관세 절반, 관계 서서히 상승, 이 나라와의 무역로 수송선 비용 절반' },
  research:  { name: '연구 협력',   upkeep: 10, minRel: 20, years: 5, desc: '혁신 +8% (상대가 더 크면 +12%)' },
  investment:{ name: '투자 협정',   upkeep: 8,  minRel: 10, years: 10, desc: '상대국 자본이 국내 민간 투자 자금에 유입 (배당 일부는 해외로)' },
  nonaggr:   { name: '불가침 조약', upkeep: 4,  minRel: -20, years: 10, desc: '위기 위협 감소, 안정도 +1' },
  defense:   { name: '방위 조약',   upkeep: 12, minRel: 40, years: 10, unlock: 's_intl_relations', desc: '위기 때 상대 군사력 일부를 우리 편으로' },
  alliance:  { name: '동맹',        upkeep: 20, minRel: 65, years: 10, unlock: 's_intl_relations', desc: '위기 때 상대 군사력 절반, 위신 +10, 관계 상승' },
  customs:   { name: '관세 동맹',   upkeep: 15, minRel: 50, years: 10, unlock: 's_intl_trade', desc: '이 나라와 관세 0, 운송비 절반, 수송선 +20' },
  loan:      { name: '차관 협정',   upkeep: 3,  minRel: 10, years: 10, desc: '즉시 상대 연간 GDP의 2%를 빌리고 10년간 연 6% 이자' }
};

/* ── 사건 ─────────────────────────────────
   when(S): 발생 조건, w: 가중치, opts: [{t: 문구, fx(S)}] (fx는 sim.js에서 정의) */
const EVENTS = [
  { id: 'famine',   title: '흉작', text: '올해 비가 오지 않아 곡물 수확이 크게 줄 것 같습니다.', w: 3,
    opts: [ { t: '구호 곡물을 사들인다 (국고 −주간 세입의 4배)', fx: 'famine_aid' }, { t: '시장에 맡긴다 (안정도 −6, 농민 불만)', fx: 'famine_ignore' } ] },
  { id: 'strike',   title: '총파업', text: '노동조합이 임금 인상을 요구하며 공장 문을 닫았습니다.', w: 2, when: 'unionsAngry',
    opts: [ { t: '요구를 들어준다 (임금 +6%, 노동조합 만족)', fx: 'strike_concede' }, { t: '군대로 해산한다 (안정도 −8, 군부 만족)', fx: 'strike_suppress' } ] },
  { id: 'inventor', title: '젊은 발명가', text: '한 젊은 발명가가 정부 지원을 청했습니다.', w: 3,
    opts: [ { t: '후원한다 (국고 −주간 세입, 연구 진행 +혁신 10주분)', fx: 'inventor_fund' }, { t: '거절한다', fx: 'none' } ] },
  { id: 'gold',     title: '금광 발견', text: '산골에서 금이 발견되어 사람들이 몰려듭니다.', w: 1,
    opts: [ { t: '국고로 귀속한다 (국고 +주간 세입의 8배, 지주층 불만)', fx: 'gold_state' }, { t: '민간에 맡긴다 (투자 자금 +주간 세입의 10배)', fx: 'gold_private' } ] },
  { id: 'cholera',  title: '콜레라 유행', text: '도시에 콜레라가 퍼지고 있습니다.', w: 2, when: 'noHealth',
    opts: [ { t: '격리하고 병원을 연다 (국고 −주간 세입의 3배, 인구 −0.3%)', fx: 'cholera_aid' }, { t: '어쩔 수 없다 (인구 −1%, 안정도 −4)', fx: 'cholera_ignore' } ] },
  { id: 'expo',     title: '만국 박람회', text: '수도에서 박람회를 열자는 제안이 들어왔습니다.', w: 2,
    opts: [ { t: '연다 (국고 −주간 세입의 5배, 위신 +15, 혁신 1년 +10%)', fx: 'expo_host' }, { t: '사양한다', fx: 'none' } ] },
  { id: 'bank',     title: '은행 공황', text: '대형 은행이 파산하며 예금 인출 사태가 번지고 있습니다.', w: 1, when: 'hasPool',
    opts: [ { t: '구제 금융 (국고 −투자 자금의 절반, 투자 자금 유지)', fx: 'bank_bailout' }, { t: '파산하게 둔다 (투자 자금 −60%, 산업 자본가 불만)', fx: 'bank_fail' } ] },
  { id: 'migrants', title: '이민 물결', text: '바다 건너에서 일자리를 찾아 이민자들이 들어오고 있습니다.', w: 2, when: 'openMigration',
    opts: [ { t: '환영한다 (인구 +1.5%)', fx: 'migrants_yes' }, { t: '돌려보낸다 (산업 자본가 불만)', fx: 'migrants_no' } ] },
  { id: 'railboom', title: '철도 투기 열풍', text: '너도나도 철도 주식을 사들입니다.', w: 2, when: 'hasRail',
    opts: [ { t: '부추긴다 (투자 자금 +주간 세입 6배, 1년 뒤 위험)', fx: 'rail_boom' }, { t: '규제한다 (안정도 +2)', fx: 'rail_calm' } ] },
  { id: 'crisis',   title: '외교 분쟁', text: '이웃 나라가 요구를 들이밉니다.', w: 2, when: 'crisisOk',
    opts: [ { t: '거부한다', fx: 'crisis_resist' }, { t: '양보한다', fx: 'crisis_yield' } ] },
  { id: 'warbonds', title: '전쟁 자금', text: '전비가 바닥나고 있습니다. 재무 대신이 자금 조달 방법을 묻습니다.', w: 4, when: 'atWar',
    opts: [ { t: '전쟁 채권을 발행한다 (국고 +주간 세입 8배, 5년간 국채 금리 +0.5%p)', fx: 'war_bonds' }, { t: '전시 특별세를 걷는다 (국고 +주간 세입 4배, 안정도 −3)', fx: 'war_tax' } ] },
  { id: 'antiwar',  title: '반전 운동', text: '길어지는 전쟁에 지친 시민들이 거리로 나와 평화를 외칩니다.', w: 4, when: 'warWeary',
    opts: [ { t: '집회를 금지한다 (안정도 −2, 지식인 불만, 전쟁 피로 −5)', fx: 'peace_repress' }, { t: '여론에 귀 기울인다 (정당성 +3, 전쟁 피로 +5)', fx: 'peace_listen' } ] },
  { id: 'gap',      title: '낙후 지역의 불만', text: '가난한 지방에서 "중앙만 잘산다"는 불만이 터져 나오고 있습니다.', w: 3, when: 'bigGap',
    opts: [ { t: '지역 개발 기금을 푼다 (국고 −주간 세입 4배, 가장 가난한 지역을 개발 거점으로·문해율 +4%p)', fx: 'gap_fund' }, { t: '무시한다 (안정도 −5, 농민 단체·노동조합 불만)', fx: 'gap_ignore' } ] },
  { id: 'revival',  title: '신앙 부흥 운동', text: '떠돌이 설교자들이 시골을 돌며 사람들의 신앙심을 일깨우고 있습니다.', w: 2, when: 'notSecularHeavy',
    opts: [ { t: '지원한다 (신앙심 +8%p, 종교계 만족, 지식인 불만)', fx: 'revival_yes' }, { t: '거리를 둔다', fx: 'none' } ] },
  { id: 'sectarian', title: '종파 충돌', text: '', w: 3, when: 'highTension',
    opts: [ { t: '군대로 진압한다 (안정도 −3, 소수 신자 국교로 개종 압력)', fx: 'sect_force' }, { t: '종교 지도자들을 중재한다 (국고 −주간 세입 2배, 1년간 종교 긴장 −40%)', fx: 'sect_mediate' } ] },
  { id: 'holyletter', title: '성좌의 서한', text: '성광회 최고 지도자가 정부의 세속화 정책을 비판하는 공개서한을 보냈습니다.', w: 2, when: 'secularLaws',
    opts: [ { t: '교회에 양보한다 (정당성 +5, 종교계 만족, 지식인 불만)', fx: 'letter_yield' }, { t: '무시한다 (종교계 격분, 신앙심 −3%p)', fx: 'letter_ignore' } ] },
  { id: 'trust',    title: '반독점 여론', text: '신문들이 독점 기업의 횡포를 연일 비판하고 있습니다.', w: 3, when: 'hasMonopoly',
    opts: [ { t: '독점권을 모두 회수한다 (소시민·노동조합 만족)', fx: 'trust_break' }, { t: '기업 편을 든다 (안정도 −4, 산업 자본가 만족)', fx: 'trust_keep' } ] },
  { id: 'boom_co',  title: '기업 공개 열풍', text: '번영하는 기업의 주식을 사려는 사람들이 줄을 섰습니다.', w: 2, when: 'hasProsperousCo',
    opts: [ { t: '상장을 장려한다 (투자 자금 +주간 세입 5배)', fx: 'ipo_yes' }, { t: '거품을 경계한다 (안정도 +1)', fx: 'ipo_no' } ] },
  { id: 'reform',   title: '개혁 청원', text: '지식인들이 근대화 개혁을 요구하는 청원을 올렸습니다.', w: 2, when: 'intelAngry',
    opts: [ { t: '받아들인다 (연구 +혁신 6주분, 지식인 만족, 지주 불만)', fx: 'reform_accept' }, { t: '탄압한다 (안정도 −3, 지식인 격분)', fx: 'reform_reject' } ] }
];

/* ── 목표(업적) ─────────────────────────── */
const GOALS = [
  { id: 'gdp2',   name: 'GDP 2배',          test: S => S.stats.gdp >= S.startGdp * 2 },
  { id: 'gdp5',   name: 'GDP 5배',          test: S => S.stats.gdp >= S.startGdp * 5 },
  { id: 'gdp10',  name: 'GDP 10배',         test: S => S.stats.gdp >= S.startGdp * 10 },
  { id: 'major',  name: '강대국 진입',       test: S => S.rank <= 6 },
  { id: 'great',  name: '열강 진입',         test: S => S.rank <= 3 },
  { id: 'top',    name: '세계 제일',         test: S => S.rank === 1 },
  { id: 'lit50',  name: '문해율 50%',        test: S => S.literacy >= 0.5 },
  { id: 'sol15',  name: '하층 생활 수준 15', test: S => S.stats.sol.lower >= 15 },
  { id: 'rail',   name: '철도 20레벨',       test: S => (S.b.railway ? S.b.railway.levels : 0) >= 20 },
  { id: 'tech',   name: '모든 기술 완료',     test: S => Object.keys(TECHS).every(t => S.techs[t]) },
  { id: 'nodebt', name: '부채 없이 국고 £1M', test: S => S.debt <= 0 && S.treasury >= 1e6 },
  { id: 'stock',  name: '주가 지수 1000',     test: S => (S.stockIdx || 0) >= 1000 },
  { id: 'health', name: '보건·교육 충분',     test: S => (S._healthR || 0) >= 1 && (S._eduR || 0) >= 1 },
  { id: 'co5',    name: '기업 5개',           test: S => (S.companies || []).length >= 5 },
  { id: 'cap',    name: '시가총액 합계 £50M',  test: S => (S.companies || []).reduce((a, c) => a + ((c.last && c.last.value) || 0), 0) >= 5e7 },
  { id: 'balance', name: '지역 격차 지수 0.25 이하(1880년 이후)', test: S => S.week > 52 * 40 && (S.disparity || 1) <= 0.25 },
  { id: 'demo',   name: '보통 선거 의회 공화국', test: S => S.laws.power === 'universal' && S.laws.governance === 'parliamentary' }
];

/* 시작 건물 레벨 */
const START_BUILDINGS = {
  farm: 18, ranch: 5, cotton: 5, sugar: 2, tobacco: 2, fishing: 4, logging: 8, coal_mine: 3, iron_mine: 1, sulfur_mine: 1,
  food_ind: 3, textile: 3, furniture: 3, paper_mill: 2, tooling: 3, arms: 1, munitions: 1, lead_mine: 1, gold_mine: 1, dye_plant: 1, school: 2, hospital: 1,
  commerce: 3, port: 2, construction: 4, admin: 4, university: 1, barracks: 3, naval_base: 1
};
const START_PM = { food_ind: [0, 1], textile: [0, 1], furniture: [0, 1] };
const START_CONS_TAX = ['liquor', 'tobacco', 'tea', 'sugar'];
const START_RES = { arable: 60, plantation: 12, forest: 24, fish: 14, coal: 18, iron: 18, sulfur: 8, oil: 0, lead: 8, gold: 2 };
const START_POP = 7.5e6;

/* 자원 개발 사업: 돈을 들여 몇 주 뒤 자원 한도를 늘린다. cost는 첫 사업 기준(할 때마다 25%씩 비싸짐), max는 최대 횟수 */
const DEVELOP = {
  arable:     { name: '개간',        cost: 15000, weeks: 26, gain: 2, max: 10 },
  plantation: { name: '플랜테이션 조성', cost: 18000, weeks: 30, gain: 1, max: 8 },
  forest:     { name: '조림',        cost: 8000,  weeks: 40, gain: 2, max: 8 },
  fish:       { name: '어항 정비',    cost: 10000, weeks: 20, gain: 1, max: 8 },
  coal:       { name: '탄맥 탐사',    cost: 20000, weeks: 26, gain: 2, max: 8, unlock: 's_surveying' },
  iron:       { name: '철광 탐사',    cost: 20000, weeks: 26, gain: 2, max: 8, unlock: 's_surveying' },
  sulfur:     { name: '유황 탐사',    cost: 22000, weeks: 26, gain: 2, max: 6, unlock: 's_surveying' },
  lead:       { name: '납 탐사',      cost: 20000, weeks: 26, gain: 2, max: 6, unlock: 's_surveying' },
  gold:       { name: '금맥 탐사',    cost: 40000, weeks: 39, gain: 1, max: 5, unlock: 's_surveying' },
  oil:        { name: '유전 탐사',    cost: 30000, weeks: 26, gain: 2, max: 8, unlock: 'p_combustion' }
};
const GOLD_PRICE = 50;
const FIN_FEE = 30;   // 금융력 1당 주간 수수료(£)

/* ── 기업 ─────────────────────────────────
   ind: 거느리는 건물 종류(한 건물은 한 기업에만 속한다), bonus: 번영(70 이상)일 때 나라 전체 효과,
   unlock: 필요 기술, names: 설립 때 고르는 이름 */
const COMPANY_TYPES = {
  agri:       { name: '농업 회사',       ind: ['farm', 'ranch', 'vineyard'], bonus: { prod_agri: 0.05 }, bdesc: '농업 생산 +5%', names: ['대평원 농산', '황금들 농업', '남부 곡물 상사'] },
  plantation: { name: '플랜테이션 회사', ind: ['sugar', 'tobacco', 'tea_plant', 'dye_plant', 'rubber'], bonus: { convoys: 10 }, bdesc: '수송선 +10', names: ['남방 식산', '열대 무역 상사', '향신 플랜테이션'] },
  textile_co: { name: '섬유 회사',       ind: ['cotton', 'silk_farm', 'textile'], bonus: { sol_middle: 0.5 }, bdesc: '중산층 생활 수준 +0.5', names: ['은실 방적', '백조 직물', '동방 비단 상사'] },
  timber:     { name: '목재 회사',       ind: ['logging', 'furniture', 'paper_mill'], bonus: { constrMult: 0.05 }, bdesc: '건설 효율 +5%', names: ['북숲 임업', '참나무 목재', '청송 제지'] },
  mining:     { name: '광업 회사',       ind: ['coal_mine', 'iron_mine', 'lead_mine', 'sulfur_mine'], bonus: { devCost: -0.25 }, bdesc: '자원 개발 비용 −25%', names: ['흑암 광업', '대산 광산', '철령 채광'] },
  food_co:    { name: '식품 회사',       ind: ['food_ind', 'fishing'], bonus: { sol_lower: 0.5 }, bdesc: '하층 생활 수준 +0.5', names: ['바다곳간 식품', '풍년 제분', '항구 통조림'] },
  shipping:   { name: '해운 회사',       ind: ['shipyard'], bonus: { convoys: 12, convoyMult: 0.05 }, bdesc: '수송선 +12, +5%', names: ['대양 해운', '등대 조선', '북해 선박'] },
  arms_co:    { name: '군수 회사',       ind: ['arms', 'munitions', 'aircraft'], bonus: { armyMult: 0.1 }, bdesc: '군사력 +10%', names: ['철갑 병기', '왕립 조병창', '천둥 화약'] },
  steel_co:   { name: '철강 회사',       ind: ['steel_mill', 'tooling'], unlock: 'p_steel', bonus: { constrMult: 0.08 }, bdesc: '건설 효율 +8%', names: ['용광 제철', '강철 연합', '붉은 용광로'] },
  machine_co: { name: '기계 회사',       ind: ['motor_ind', 'electrics'], unlock: 'p_steam', bonus: { innovMult: 0.05 }, bdesc: '혁신 +5%', names: ['정밀 기계', '증기 동력', '톱니 공업'] },
  chem_co:    { name: '화학 회사',       ind: ['chemical', 'explosives_f', 'synth_dye'], unlock: 'p_chem', bonus: { innovMult: 0.03, prod_agri: 0.03 }, bdesc: '혁신 +3%, 농업 생산 +3%', names: ['청색 화학', '연금 화학 공업', '결정 화학'] },
  rail_co:    { name: '철도 회사',       ind: ['railway'], unlock: 'p_railways', bonus: { infra: 15 }, bdesc: '인프라 +15', names: ['대륙 횡단 철도', '은하 철도', '중앙 철도'] },
  materials:  { name: '건자재 회사',     ind: ['cement_f', 'glassworks'], unlock: 'p_cement', bonus: { constrMult: 0.06 }, bdesc: '건설 효율 +6%', names: ['반석 시멘트', '수정 유리', '대지 건자재'] },
  bank_co:    { name: '금융 그룹',       ind: ['finance', 'commerce'], unlock: 's_joint_stock', bonus: { reinvest: 0.04 }, bdesc: '투자율 +4%p', names: ['왕국 상업 은행', '황금 저축', '제일 신탁'] },
  oil_co:     { name: '석유 회사',       ind: ['oil_rig'], unlock: 'p_combustion', bonus: { infra: 8, out_oil: 0.1 }, bdesc: '인프라 +8, 석유 생산 +10%', names: ['검은 황금 석유', '사막 유전', '표준 석유'] },
  power_co:   { name: '전력 회사',       ind: ['power_plant'], unlock: 'p_electricity', bonus: { prod_srv: 0.05 }, bdesc: '서비스·기반 시설 생산 +5%', names: ['번개 전력', '빛고을 전기', '연합 발전'] }
};
/* 특권: 기업마다 하나. 바꾸면 1년 동안 다시 못 바꾼다 */
const CHARTERS = {
  none:     { name: '없음',       desc: '특별한 특권 없음' },
  monopoly: { name: '독점권',     desc: '소속 건물 처리량 +6%. 소시민 −1, 노동조합 −0.5 (기업마다)' },
  export:   { name: '수출 특권',  desc: '이 기업 산출품의 수출 무역로는 수출 관세 0, 수송선 절반' },
  research: { name: '기업 연구소', desc: '자본금의 2%를 매주 연구에 써 혁신을 만든다' }
};
const COMPANY_FOUND_COST = 25000;   // 첫 기업 설립비(기업이 늘 때마다 20%씩 비싸짐)
const COMPANY_MIN_LEVELS = 4;        // 설립에 필요한 소속 건물 레벨 합

/* ── 경제 정책(정책 탭에서 조절) ─────────── */
const NEUTRAL_RATE = 0.04;          // 경제에 중립적인 기준 금리
const RATE_STEP = 0.005;
const POLICY = {
  minWage: { name: '최저 임금', levels: ['법 기준', '낮음', '보통', '높음'], floor: [0, 0.08, 0.16, 0.25],
             desc: '시장 임금보다 8/16/25% 높게 정한다. 고용된 노동자 임금·소비↑, 기업 이윤↓·가동률↓(실업 위험). 노동권 법이 「노동권 없음」이면 쓸 수 없다.' },
  works:   { name: '공공 사업', levels: ['없음', '소규모', '중규모', '대규모'], share: [0, 0.01, 0.02, 0.035],
             desc: '정부가 실업자(부족하면 자급농 일부)를 직접 고용해 길·제방을 만든다. 실업↓·인프라↑·소비↑, 국고 부담. 실업이 많을 때 효과적.' },
  print:   { name: '화폐 발행', levels: ['없음', '소량', '중량', '대량'],
             desc: '돈을 찍어 국고를 채운다(GDP의 0.4%/주 × 단계). 물가 상승률이 크게 오른다. 금본위제에서는 불가, 복본위제는 소량까지, 관리 통화는 대량까지.' }
};
const TARIFF_OV = { protect: { name: '보호', add: 0.25 }, free: { name: '면세', add: null } };

/* ── 자원 편재 ─────────────────────────────
   국가마다 자원 부존량이 다르다. 숫자는 세계 평균 = 1 기준의 경향이고, 새 게임마다 ±30% 흔들린다.
   crops: 기후상 재배할 수 있는 작물(차·고무·비단·염료·설탕·담배·면화) */
const NATION_RES = {
  albion:    { res: { coal: 1.6, iron: 1.3, fish: 1.4, forest: 0.6, arable: 0.7, plantation: 1.0, oil: 0.2, sulfur: 0.5, lead: 1.0, gold: 0.6 }, crops: ['tea', 'sugar', 'cotton', 'dye'] },
  gallia:    { res: { arable: 1.4, forest: 1.0, iron: 1.0, coal: 0.8, plantation: 0.5, sulfur: 0.7, lead: 0.8, fish: 1.0, oil: 0.1, gold: 0.4 }, crops: ['silk', 'sugar', 'dye'] },
  teutonia:  { res: { coal: 1.8, iron: 1.5, sulfur: 0.9, lead: 1.3, arable: 0.9, forest: 1.2, fish: 0.6, plantation: 0, oil: 0.2, gold: 0.3 }, crops: [] },
  tsardom:   { res: { arable: 1.6, forest: 1.9, oil: 1.6, iron: 1.1, coal: 1.0, gold: 1.2, fish: 0.8, sulfur: 0.6, lead: 0.8, plantation: 0.2 }, crops: ['cotton'] },
  orient:    { res: { arable: 1.4, plantation: 1.5, fish: 1.2, coal: 1.0, iron: 0.6, forest: 0.9, sulfur: 0.5, lead: 0.6, oil: 0.2, gold: 0.5 }, crops: ['tea', 'silk', 'dye', 'cotton', 'tobacco', 'sugar'] },
  columbia:  { res: { arable: 1.8, forest: 1.6, coal: 1.4, iron: 1.2, oil: 1.8, gold: 1.3, fish: 1.0, plantation: 0.9, sulfur: 1.0, lead: 1.2 }, crops: ['tobacco', 'cotton', 'sugar'] },
  sultanate: { res: { plantation: 1.9, fish: 1.3, oil: 1.3, arable: 0.8, coal: 0.2, iron: 0.4, forest: 1.1, sulfur: 1.2, lead: 0.4, gold: 0.8 }, crops: ['tea', 'rubber', 'sugar', 'tobacco', 'dye'] }
};
/* 원자재 상품이 어느 자원에서 나오는지. crop이 있으면 그 작물을 기를 수 있는 나라만 많이 판다 */
const RAW_GOODS = {
  grain: { res: 'arable' }, meat: { res: 'arable' }, fish: { res: 'fish' }, wood: { res: 'forest' },
  fabric: { res: 'arable', crop: 'cotton', base: 0.5 }, coal: { res: 'coal' }, iron: { res: 'iron' }, sulfur: { res: 'sulfur' },
  lead: { res: 'lead' }, oil: { res: 'oil' }, rubber: { res: 'plantation', crop: 'rubber' }, tea: { res: 'plantation', crop: 'tea' },
  sugar: { res: 'plantation', crop: 'sugar' }, tobacco: { res: 'plantation', crop: 'tobacco' }, dye: { res: 'plantation', crop: 'dye' },
  silk: { res: 'plantation', crop: 'silk', base: 0 }
};
const CROP_NAMES = { tea: '차·커피', rubber: '고무', silk: '비단', dye: '염료', sugar: '설탕', tobacco: '담배', cotton: '면화' };
/* 우리 나라 자원 특성: 풍부 2·부족 2·없음 1(새 게임마다 무작위) */
const PROFILE_KEYS = ['plantation', 'forest', 'fish', 'coal', 'iron', 'sulfur', 'lead', 'gold', 'oil'];
const PROFILE_ABSENT = ['plantation', 'sulfur', 'lead', 'oil', 'gold'];
const RES_LEVEL = [[1.45, '풍부', 'good'], [1.1, '넉넉', 'good'], [0.75, '보통', ''], [0.35, '부족', 'warn'], [0.01, '희소', 'bad'], [-1, '없음', 'bad']];

/* ── 종교 ─────────────────────────────────
   지역마다 신자 비율이 있고, 문해율·산업화·이민·법·정책에 따라 바뀐다.
   eff: 전국 신자 비율 1당 효과(비율만큼 곱해 적용) */
const FAITHS = {
  state:    { name: '성광회',    color: '#f4c862', icon: '☀', desc: '국가와 오랜 동맹을 맺은 위계적 교회. 정당성·안정의 기둥', eff: { legit: 10 } , edesc: '정당성 +10 × 비율' },
  reformed: { name: '개혁파',    color: '#66b9ff', icon: '✚', desc: '성서 읽기와 근면을 강조하는 개혁 교회. 문해율과 투자를 끌어올린다', eff: { litRate: 0.8, reinvest: 0.06 }, edesc: '문해율 상승 +80%, 투자율 +6%p × 비율' },
  folk:     { name: '민간 신앙', color: '#7ccb6a', icon: '❀', desc: '마을 신령과 조상을 모시는 오래된 믿음. 대가족과 농촌 공동체', eff: { growth: 0.004, innovMult: -0.1 }, edesc: '인구 증가 +0.4%p, 혁신 −10% × 비율' },
  moon:     { name: '월광 교단', color: '#b892ff', icon: '☾', desc: '바다 건너에서 들어온 교단. 동방·남해와 같은 신앙', eff: { convoys: 20 }, edesc: '수송선 +20 × 비율(동방·남해 상인 연결망)' },
  secular:  { name: '무종교',    color: '#9aa5a8', icon: '○', desc: '교육과 도시화로 늘어나는 세속적 인구', eff: { innovMult: 0.15 }, edesc: '혁신 +15% × 비율, 종교계 영향력 감소' }
};
const NATION_FAITH = { albion: 'reformed', gallia: 'state', teutonia: 'reformed', tsardom: 'state', orient: 'moon', columbia: 'reformed', sultanate: 'moon' };
const CHURCH_SUBSIDY = ['없음', '소액', '후원'];
const MISSION_COST = 12000, MISSION_WEEKS = 52;

/* ── 경제 세부 ─────────────────────────────
   재고: 상하는 상품은 매주 더 많이 없어진다. 가격은 재고 주수(몇 주치 수요를 쌓아 두었나)에도 반응한다. */
const PERISHABLE = { grain: 0.02, fish: 0.05, meat: 0.04, groceries: 0.02, liquor: 0.005, sugar: 0.01, tea: 0.01, tobacco: 0.01 };
const STOCK_DECAY = 0.004, STOCK_TARGET_WEEKS = 3, STOCK_MAX_WEEKS = 8;
/* 엥겔의 법칙: 1인당 소득이 기준보다 높으면 필수재 비중이 줄고 서비스·사치재 비중이 는다 */
const NECESSITY = { food: -0.35, heating: -0.3, clothing: -0.15, furnish: 0, intox: 0, services: 0.25, transit: 0.2, reading: 0.25, luxury: 0.35, modern: 0.35 };
const ENGEL_REF = { lower: 0.03, middle: 0.12, upper: 1.2 };   // 1인당 주간 지출 기준(£)
/* 기업 재무: 새 레벨은 가치의 일부를 빌려 짓고, 영업 이익으로 이자·원금을 갚는다 */
const FIRM_LEVERAGE = 0.4, FIRM_SPREAD = 0.02, FIRM_AMORT = 0.0012, FIRM_RETAIN = 0.2;
const GDP_SECTORS = { agri: '농업', res: '광업·임업', man: '제조업', srv: '서비스', gov: '정부' };

/* ── 외교 분쟁·전쟁 ─────────────────────────
   외교 분쟁: 요구(전쟁 목표)를 내걸고 PLAY_WEEKS 동안 대치한다. 상대가 물러서면 요구가 그대로 이뤄지고, 아니면 전쟁.
   전쟁: 매주 양쪽 전투력(상비군 + 동원병 + 동맹)으로 전선이 움직이고, 전쟁 점수가 목표 점수를 넘으면 강화를 받아낼 수 있다.
   score: 강화로 받아내는 데 필요한 전쟁 점수, infamy: 분쟁을 걸 때 쌓이는 악명 */
const WAR_GOALS = {
  humiliate:   { name: '굴욕',      score: 15, infamy: 3,  desc: '위신 +20, 상대 위신 하락' },
  reparations: { name: '배상금',    score: 25, infamy: 5,  desc: '5년간 상대 GDP의 0.8%를 매년 받는다' },
  open_market: { name: '시장 개방', score: 30, infamy: 6,  desc: '10년간 상대가 우리 상품에 관세를 매기지 못하고, 무역 협정이 강제된다' },
  concession:  { name: '자원 이권', score: 35, infamy: 8,  desc: '10년간 이 나라 원자재를 2배까지 더 싸게(−15%) 들여온다' },
  annex:       { name: '영토 할양', score: 60, infamy: 20, desc: '상대 영토 일부가 우리 새 지역이 된다(상대 자원·신앙을 지님)' },
  reclaim:     { name: '실지 회복', score: 40, infamy: 2,  desc: '이 나라에 빼앗긴 지역을 건물째 되찾는다' }
};
const PLAY_WEEKS = 8, TRUCE_WEEKS = 260;
/* 동원: share = 노동 인구 중 징집 비율, cost = 동원병 1인당 주간 급여(기본 임금 배수) */
const MOBILIZATION = [
  { name: '평시',      share: 0,     desc: '상비군(병영·해군 기지)만 유지한다' },
  { name: '부분 동원', share: 0.015, desc: '노동 인구의 1.5%를 징집한다. 일손이 줄고 소총·탄약 수요가 는다' },
  { name: '총동원',    share: 0.04,  desc: '노동 인구의 4%를 징집한다. 경제에 큰 부담' }
];
const MOB_GOODS = { small_arms: 0.35, ammunition: 0.6, groceries: 0.4, clothes: 0.15 };   // 동원병 1000명당 주간 소비
const MOB_ARTY = 0.12;              // 근대 포병 이후 동원병 1000명당 대포
const MOB_POWER = 1.0;              // 동원병 1000명당 전투력
const MOB_PAY = 0.5;                // 동원병 급여(기본 임금 대비)
/* 열강 사이의 관계(서로). 나쁠수록 그 둘이 전쟁할 가능성이 크다 */
const AI_REL = {
  'albion:gallia': -25, 'gallia:teutonia': -45, 'albion:tsardom': -30, 'teutonia:tsardom': -15, 'tsardom:orient': -35,
  'albion:orient': -10, 'albion:columbia': 15, 'gallia:sultanate': -10, 'orient:sultanate': -20, 'albion:teutonia': 10,
  'gallia:columbia': 20, 'teutonia:sultanate': 10, 'columbia:orient': 0, 'tsardom:sultanate': -40
};
