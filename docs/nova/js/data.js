'use strict';
/* 노바 — 자료: 자원, 행성, 세력, 기술 바퀴(4분면 × 5시대), 성계 시설, 선체·무기, 전술 카드, 영웅, 정책, 소수 문명, 사건 */
const D = {};

D.RES = {
  food: { n: '식량', i: '❀', c: '#8fd16a' },
  ind: { n: '생산', i: '⚒', c: '#ff9f5a' },
  cred: { n: '크레딧', i: '¤', c: '#ffd45c' },
  sci: { n: '과학', i: '⚛', c: '#5aa9ff' },
  inf: { n: '영향력', i: '✦', c: '#c9a2ff' },
};
D.FIDS = ['food', 'ind', 'cred', 'sci'];

/* 행성: y = 인구 1명당 [식량, 생산, 크레딧, 과학], lvl = 정착에 필요한 기술 단계(0 기본, 1 극한 환경, 2 궤도 거주) */
D.PLANETS = {
  terran: { n: '대지', y: [3, 2, 1, 1], lvl: 0, col: '#5aa86a' },
  ocean: { n: '대양', y: [3, 1, 1, 2], lvl: 0, col: '#3f7fd6' },
  jungle: { n: '밀림', y: [4, 1, 1, 1], lvl: 0, col: '#3fa45a' },
  desert: { n: '사막', y: [1, 3, 2, 1], lvl: 0, col: '#d8b46a' },
  tundra: { n: '툰드라', y: [2, 2, 1, 2], lvl: 0, col: '#8fb0a8' },
  ice: { n: '빙결', y: [1, 1, 1, 3], lvl: 1, col: '#cfe6f0' },
  lava: { n: '용암', y: [0, 4, 1, 1], lvl: 1, col: '#d95a2b' },
  barren: { n: '불모', y: [0, 2, 2, 2], lvl: 1, col: '#8a7f72' },
  gas: { n: '가스 거성', y: [0, 1, 3, 2], lvl: 2, col: '#c9a274' },
  asteroid: { n: '소행성대', y: [0, 3, 2, 1], lvl: 2, col: '#77706a' },
  paradise: { n: '낙원', y: [4, 2, 2, 2], lvl: 0, col: '#5fe0b0' },
};
D.SIZES = [{ n: '작음', pop: 2 }, { n: '보통', pop: 3 }, { n: '큼', pop: 4 }, { n: '거대', pop: 5 }];
D.ANOM = [
  { n: '비옥한 토양', y: [3, 0, 0, 0] }, { n: '풍부한 광맥', y: [0, 3, 0, 0] }, { n: '수정 동굴', y: [0, 0, 3, 0] },
  { n: '고대 유적', y: [0, 0, 0, 3] }, { n: '극광 대기', y: [1, 0, 1, 1] }, { n: '거대 화석층', y: [0, 1, 0, 2] },
  { n: '유독한 대기', y: [-1, 1, 0, 0] }, { n: '지각 불안정', y: [0, -1, 0, 1] },
];
D.STRAT = { titan: { n: '티타늄', c: '#b8c4d6' }, flux: { n: '플럭시움', c: '#7fd6ff' }, voidst: { n: '보이드석', c: '#b892ff' } };
D.LUX = { bloom: { n: '빛꽃 향료', c: '#ff9ad5' }, wine: { n: '결정 와인', c: '#ff7a7a' }, silk: { n: '성운 비단', c: '#9adfff' }, pearl: { n: '중력 진주', c: '#f4e3b0' } };

/* 세력 */
D.FACTIONS = {
  aurel: { n: '아우렐 협약', short: '아우렐', d: '여러 종족이 모인 민주 연방. 영향력 +30%, 만족도 +8.', mods: { inf: 0.3, approval: 8 }, home: 'terran', hue: 210, aggr: 0.2 },
  varkh: { n: '바르크 군단', short: '바르크', d: '정복으로 살아가는 전사 종족. 함선 공격 +20%, 함선 생산 비용 −20%, 침공 병력 +50%. 과학 −10%.', mods: { atk: 0.2, shipCost: -0.2, troops: 0.5, sci: -0.1 }, home: 'desert', hue: 5, aggr: 0.8 },
  silene: { n: '실레네 학회', short: '실레네', d: '지식을 숭배하는 학자들. 과학 +30%, 인구 성장 −15%.', mods: { sci: 0.3, growth: -0.15 }, home: 'tundra', hue: 190, aggr: 0.15 },
  mur: { n: '무르 군체', short: '무르', d: '끝없이 퍼지는 군체. 성장 +40%, 식량 +15%, 확장 불만 절반. 크레딧 −15%.', mods: { growth: 0.4, food: 0.15, expand: -0.5, cred: -0.15 }, home: 'jungle', hue: 100, aggr: 0.5 },
  thar: { n: '타르 상회', short: '타르', d: '은하를 사고파는 상인. 크레딧 +30%, 즉시 구매 비용 −35%.', mods: { cred: 0.3, buyout: -0.35 }, home: 'ocean', hue: 45, aggr: 0.3 },
  kesh: { n: '케시 순례단', short: '케시', d: '별의 길을 따르는 유랑 신앙. 함대 이동 +1, 정찰 시야 넓음, 소수 문명 교류 효과 2배.', mods: { speed: 1, minor: 1 }, home: 'ocean', hue: 280, aggr: 0.35 },
};

/* 기술 바퀴: q = 분면(군사·과학·경제·확장), era = 1~5 */
D.QUAD = { mil: { n: '군사', i: '⚔', c: '#ff7a5a' }, sci: { n: '과학', i: '⚛', c: '#5aa9ff' }, eco: { n: '경제', i: '¤', c: '#ffd45c' }, exp: { n: '확장', i: '✧', c: '#61e0a8' } };
D.ERA_COST = [0, 45, 180, 550, 1350, 3000];
D.ERA_NEED = 4;   // 다음 시대를 열려면 이 시대 기술을 몇 개 알아야 하는가
D.TECHS = {
  m1a: { n: '레일건 개량', q: 'mil', era: 1, eff: { wk: 1 }, d: '동력탄 무기 +1단계' },
  m1b: { n: '구축함 설계', q: 'mil', era: 1, hull: 'destroyer', d: '선체: 구축함' },
  m1c: { n: '복합 장갑', q: 'mil', era: 1, eff: { da: 1 }, d: '장갑 +1 (동력탄 피해 감소, 선체 +10%)' },
  s1a: { n: '응용 물리학', q: 'sci', era: 1, eff: { sci: 0.1 }, d: '과학 +10%' },
  s1b: { n: '광선 무기 이론', q: 'sci', era: 1, eff: { wb: 1 }, d: '무기: 광선' },
  s1c: { n: '항로 탐사학', q: 'sci', era: 1, imp: 'observ', eff: { scoutSpeed: 1 }, d: '정찰선 이동 +1, 시설: 궤도 관측소' },
  e1a: { n: '행성 경제학', q: 'eco', era: 1, eff: { cred: 0.1 }, d: '크레딧 +10%' },
  e1b: { n: '자동화 공장', q: 'eco', era: 1, imp: 'factory', d: '시설: 자동화 공장' },
  e1c: { n: '자원 채굴', q: 'eco', era: 1, imp: 'mining', d: '시설: 자원 채굴장 (전략·사치 자원)' },
  x1a: { n: '극한 환경 거주', q: 'exp', era: 1, eff: { colLvl: 1 }, d: '빙결·용암·불모 행성 정착' },
  x1b: { n: '성장 촉진제', q: 'exp', era: 1, eff: { growth: 0.2 }, d: '인구 성장 +20%' },
  x1c: { n: '외교 의정서', q: 'exp', era: 1, eff: { inf: 0.15, treaties: 1 }, d: '영향력 +15%, 연구·교역 협정' },
  m2a: { n: '순양함 설계', q: 'mil', era: 2, hull: 'cruiser', d: '선체: 순양함 (티타늄)' },
  m2b: { n: '유도 미사일', q: 'mil', era: 2, eff: { wm: 1 }, d: '무기: 미사일' },
  m2c: { n: '편향 보호막', q: 'mil', era: 2, eff: { ds: 1 }, d: '보호막 +1 (광선 피해 감소)' },
  s2a: { n: '연구 네트워크', q: 'sci', era: 2, imp: 'lab', d: '시설: 연구소' },
  s2b: { n: '레이저 집속', q: 'sci', era: 2, eff: { wb: 1 }, d: '광선 무기 +1단계' },
  s2c: { n: '전자전 교리', q: 'sci', era: 2, card: 'jam', d: '전술: 전자 교란' },
  e2a: { n: '교역 항로', q: 'eco', era: 2, imp: 'trade', d: '시설: 교역소' },
  e2b: { n: '수경 재배', q: 'eco', era: 2, imp: 'hydro', d: '시설: 수경 농장' },
  e2c: { n: '산업 표준화', q: 'eco', era: 2, eff: { ind: 0.1 }, d: '생산 +10%' },
  x2a: { n: '궤도 거주구', q: 'exp', era: 2, eff: { colLvl: 2 }, d: '가스 거성·소행성대 정착' },
  x2b: { n: '행성 방어망', q: 'exp', era: 2, imp: 'defense', d: '시설: 행성 방어망' },
  x2c: { n: '영사 제도', q: 'exp', era: 2, imp: 'consul', d: '시설: 영사관' },
  m3a: { n: '전함 설계', q: 'mil', era: 3, hull: 'battleship', d: '선체: 전함 (티타늄·플럭시움)' },
  m3b: { n: '중력탄', q: 'mil', era: 3, eff: { wk: 1 }, d: '동력탄 무기 +1단계' },
  m3c: { n: '요격 체계', q: 'mil', era: 3, eff: { dp: 1 }, d: '요격 +1 (미사일 피해 감소)' },
  s3a: { n: '양자 연산', q: 'sci', era: 3, eff: { sci: 0.15 }, d: '과학 +15%' },
  s3b: { n: '플라스마 광선', q: 'sci', era: 3, eff: { wb: 1 }, d: '광선 무기 +1단계' },
  s3c: { n: '총력전 교리', q: 'sci', era: 3, card: 'total', d: '전술: 총력전' },
  e3a: { n: '우주 엘리베이터', q: 'eco', era: 3, imp: 'elevator', d: '시설: 우주 엘리베이터' },
  e3b: { n: '사치 경제', q: 'eco', era: 3, eff: { luxBonus: 3 }, d: '사치 자원 하나마다 만족도 +3 더' },
  e3c: { n: '은하 은행', q: 'eco', era: 3, eff: { cred: 0.15 }, d: '크레딧 +15%' },
  x3a: { n: '유전자 연구', q: 'exp', era: 3, imp: 'gene', d: '시설: 유전자 연구실' },
  x3b: { n: '행성 개조', q: 'exp', era: 3, eff: { pop: 1 }, d: '모든 행성 최대 인구 +1' },
  x3c: { n: '행정 개혁', q: 'exp', era: 3, imp: 'admin', eff: { slots: 1 }, d: '시설: 행정 청사, 정책 칸 +1' },
  m4a: { n: '지원함 설계', q: 'mil', era: 4, hull: 'support', d: '선체: 지원함 (전투 중 수리)' },
  m4b: { n: '군집 미사일', q: 'mil', era: 4, eff: { wm: 1 }, d: '미사일 무기 +1단계' },
  m4c: { n: '적응 장갑', q: 'mil', era: 4, eff: { da: 1 }, d: '장갑 +1' },
  s4a: { n: '공명 연구', q: 'sci', era: 4, imp: 'resonance', d: '시설: 공명 연구소' },
  s4b: { n: '차원 이론', q: 'sci', era: 4, eff: { sci: 0.15 }, d: '과학 +15%' },
  s4c: { n: '아공간 항법', q: 'sci', era: 4, eff: { speed: 1 }, d: '모든 함대 이동 +1' },
  e4a: { n: '은하 증권', q: 'eco', era: 4, imp: 'exchange', d: '시설: 은하 증권소' },
  e4b: { n: '나노 제조', q: 'eco', era: 4, eff: { ind: 0.15 }, d: '생산 +15%' },
  e4c: { n: '자원 합성', q: 'eco', era: 4, eff: { synth: 1 }, d: '티타늄·플럭시움 매 턴 +1' },
  x4a: { n: '거대 도시', q: 'exp', era: 4, eff: { pop: 1 }, d: '모든 행성 최대 인구 +1' },
  x4b: { n: '문화 패권', q: 'exp', era: 4, eff: { inf: 0.3 }, d: '영향력 +30%' },
  x4c: { n: '지휘 체계', q: 'exp', era: 4, eff: { fleetCap: 2, heroes: 1 }, d: '함대당 함선 +2, 영웅 +1' },
  m5a: { n: '반물질 탄두', q: 'mil', era: 5, eff: { wm: 1, wk: 1 }, d: '미사일·동력탄 +1단계' },
  m5b: { n: '위상 보호막', q: 'mil', era: 5, eff: { ds: 1, da: 1 }, d: '보호막·장갑 +1' },
  m5c: { n: '기함 설계', q: 'mil', era: 5, hull: 'flagship', d: '선체: 기함 (보이드석)' },
  s5a: { n: '특이점 연산', q: 'sci', era: 5, eff: { sci: 0.25 }, d: '과학 +25%' },
  s5b: { n: '감마 광선', q: 'sci', era: 5, eff: { wb: 1 }, d: '광선 무기 +1단계' },
  s5c: { n: '차원 관문 이론', q: 'sci', era: 5, imp: 'gate', d: '불가사의: 차원 관문 (과학 승리)' },
  e5a: { n: '탈희소 경제', q: 'eco', era: 5, eff: { food: 0.1, ind: 0.1, cred: 0.1, sci: 0.1 }, d: '식량·생산·크레딧·과학 +10%' },
  e5b: { n: '은하 시장', q: 'eco', era: 5, eff: { cred: 0.25 }, d: '크레딧 +25%' },
  e5c: { n: '완전 자동화', q: 'eco', era: 5, eff: { ind: 0.2 }, d: '생산 +20%' },
  x5a: { n: '은하 의회', q: 'exp', era: 5, eff: { inf: 0.3, approval: 10 }, d: '영향력 +30%, 만족도 +10' },
  x5b: { n: '생명 설계', q: 'exp', era: 5, eff: { growth: 0.4 }, d: '인구 성장 +40%' },
  x5c: { n: '거주 혁명', q: 'exp', era: 5, eff: { pop: 2 }, d: '모든 행성 최대 인구 +2' },
};

/* 성계 시설 */
D.IMP = {
  dome: { n: '여가 돔', cost: 50, up: 1, appr: 10, d: '이 성계 만족도 +10' },
  observ: { n: '궤도 관측소', cost: 50, up: 1, sci: 2, d: '과학 +2, 시야 +1 항로' },
  factory: { n: '자동화 공장', cost: 80, up: 2, ind: 3, indP: 0.1, d: '생산 +3, +10%' },
  mining: { n: '자원 채굴장', cost: 70, up: 1, extract: 1, d: '성계의 전략·사치 자원을 캡니다' },
  hydro: { n: '수경 농장', cost: 80, up: 1, foodPop: 1, d: '인구 1명당 식량 +1' },
  lab: { n: '연구소', cost: 100, up: 2, sci: 4, sciP: 0.15, d: '과학 +4, +15%' },
  trade: { n: '교역소', cost: 90, up: 0, cred: 4, credP: 0.15, d: '크레딧 +4, +15%' },
  defense: { n: '행성 방어망', cost: 90, up: 1, def: 80, garr: 8, d: '방어 +80, 수비대 +8' },
  consul: { n: '영사관', cost: 90, up: 2, inf: 3, d: '영향력 +3' },
  elevator: { n: '우주 엘리베이터', cost: 180, up: 3, indP: 0.2, d: '생산 +20%' },
  gene: { n: '유전자 연구실', cost: 150, up: 2, growthP: 0.5, d: '이 성계 성장 +50%' },
  admin: { n: '행정 청사', cost: 200, up: 3, appr: 10, expand: 2, d: '만족도 +10, 확장 한도 +2' },
  resonance: { n: '공명 연구소', cost: 300, up: 4, sciP: 0.3, d: '과학 +30%' },
  exchange: { n: '은하 증권소', cost: 300, up: 0, credP: 0.3, d: '크레딧 +30%' },
  gate: { n: '차원 관문', cost: 9000, up: 0, wonder: 1, d: '완성하면 과학 승리' },
};

/* 선체: wpn = 무기 칸, troops = 침공 병력, res = 전략 자원 */
D.HULLS = {
  scout: { n: '정찰선', cost: 30, hp: 80, wpn: 0, troops: 0, civ: 1, up: 0.5, speed: 3 },
  colony: { n: '식민선', cost: 70, hp: 80, wpn: 0, troops: 0, civ: 1, up: 1, speed: 2 },
  frigate: { n: '프리깃', cost: 45, hp: 220, wpn: 1, troops: 1, up: 1, speed: 2 },
  destroyer: { n: '구축함', cost: 90, hp: 420, wpn: 2, troops: 2, up: 2, speed: 2 },
  cruiser: { n: '순양함', cost: 160, res: { titan: 2 }, hp: 820, wpn: 3, troops: 3, up: 3, speed: 2 },
  battleship: { n: '전함', cost: 300, res: { titan: 3, flux: 2 }, hp: 1650, wpn: 5, troops: 5, up: 5, speed: 2 },
  support: { n: '지원함', cost: 140, res: { flux: 1 }, hp: 600, wpn: 1, troops: 1, up: 2, speed: 2, repair: 0.12 },
  flagship: { n: '기함', cost: 650, res: { titan: 4, voidst: 3 }, hp: 4200, wpn: 9, troops: 8, up: 8, speed: 2, unique: 1 },
};
D.MIL = ['frigate', 'destroyer', 'cruiser', 'battleship', 'support', 'flagship'];
/* 무기: phase = 장거리·중거리·근접 단계 배율, def = 막는 방어 */
D.WPN = {
  kinetic: { n: '동력탄', base: 12, ph: [0.35, 1, 1.4], def: 'da', lv: 'wk' },
  beam: { n: '광선', base: 11, ph: [1, 1, 0.8], def: 'ds', lv: 'wb' },
  missile: { n: '미사일', base: 15, ph: [1.35, 0.75, 0.2], def: 'dp', lv: 'wm' },
};
D.PHASES = ['장거리', '중거리', '근접'];
D.CARDS = {
  volley: { n: '일제 사격', d: '장거리 단계 피해 +50%', ph: [0.5, 0, 0], beats: 'flank' },
  charge: { n: '근접 돌격', d: '근접 단계 피해 +60%, 장거리 −20%', ph: [-0.2, 0, 0.6], beats: 'volley' },
  flank: { n: '측면 기동', d: '중거리 단계 피해 +40%', ph: [0, 0.4, 0], beats: 'guard' },
  guard: { n: '방어 진형', d: '받는 피해 −30%, 주는 피해 −10%', ph: [-0.1, -0.1, -0.1], taken: -0.3, beats: 'charge' },
  jam: { n: '전자 교란', d: '상대 전술의 효과를 지웁니다', ph: [0, 0, 0], cancel: 1, tech: 's2c' },
  total: { n: '총력전', d: '모든 단계 피해 +20%', ph: [0.2, 0.2, 0.2], tech: 's3c' },
  retreat: { n: '후퇴', d: '장거리 단계만 싸우고 이웃 성계로 물러납니다', ph: [0, 0, 0], retreat: 1 },
};

/* 영웅 */
D.HERO = {
  admiral: { n: '제독', d: '함대 공격 +10%(+5%/등급), 받는 피해 −5%(−3%/등급)' },
  governor: { n: '총독', d: '성계의 식량·생산·크레딧·과학 +10%(+5%/등급)' },
  explorer: { n: '탐험가', d: '함대 이동 +1, 공격 +4%/등급, 탐사 사건 보상 증가' },
};
D.HERO_NAMES = ['이렌 바스', '카델 모르', '세나 울', '토비아스 크렌', '나야 펠', '오린 사드', '벨라 쿼스', '드라칸', '미루 테', '하스 엘더', '실바 노른', '주노 레크', '엘라 브리스', '타오 칸', '루시엔 오', '그레타 볼'];

/* 정책: 영향력을 매 턴 소모 */
D.POLICY = {
  industry: { n: '산업 동원', cost: 2, mods: { ind: 0.15, approval: -5 }, d: '생산 +15%, 만족도 −5' },
  science: { n: '과학 우선', cost: 2, mods: { sci: 0.15 }, d: '과학 +15%' },
  trade: { n: '자유 무역', cost: 2, mods: { cred: 0.2 }, d: '크레딧 +20%' },
  growth: { n: '인구 장려', cost: 2, mods: { growth: 0.3 }, d: '성장 +30%' },
  war: { n: '전시 체제', cost: 3, mods: { atk: 0.1, shipCost: -0.15, approval: -5 }, d: '함선 공격 +10%, 함선 비용 −15%, 만족도 −5' },
  festival: { n: '축제와 예술', cost: 2, mods: { approval: 12 }, d: '만족도 +12' },
  frontier: { n: '변경 개척', cost: 2, mods: { expand: -0.4, colonyTime: -2 }, d: '확장 불만 −40%, 전초 기지 정착 2턴 단축' },
};

/* 소수 문명 */
D.MINORS = [
  { n: '오르 수도회', d: '별을 그리는 수도사들', mods: { sci: 0.08 } },
  { n: '테말 광부 연합', d: '소행성을 파먹는 광부들', mods: { ind: 0.08 } },
  { n: '유르 상인단', d: '떠도는 상선의 후예', mods: { cred: 0.1 } },
  { n: '시아 가객', d: '노래로 역사를 전하는 종족', mods: { inf: 0.12, approval: 3 } },
  { n: '블렌 농경 부족', d: '거대한 버섯 숲의 정원사', mods: { food: 0.1 } },
  { n: '카그 용병 씨족', d: '싸움을 파는 씨족', mods: { atk: 0.08 } },
  { n: '니벨 기계 군락', d: '스스로 고치는 기계 무리', mods: { ind: 0.05, sci: 0.05 } },
  { n: '아샤 꿈꾸는 자들', d: '잠 속에서 미래를 보는 종족', mods: { approval: 5 } },
];

/* 사건(플레이어만): c = 선택지 [이름, 효과] */
D.EVENTS = [
  { n: '표류하는 피난선', d: '연료가 바닥난 피난선이 구조를 요청합니다.', c: [['받아들인다 (수도 인구 +1, 크레딧 −40)', { pop: 1, cred: -40 }], ['보급만 준다 (영향력 +20)', { inf: 20 }]] },
  { n: '태양 폭풍', d: '항성 폭풍이 한 성계를 덮쳤습니다.', c: [['방어막을 켠다 (크레딧 −60)', { cred: -60 }], ['견딘다 (그 성계 생산 대기열 진척 손실)', { stall: 1 }]] },
  { n: '고대 데이터 보관소', d: '탐사대가 사라진 문명의 기록 보관소를 찾았습니다.', c: [['해독한다 (과학 +현재 연구 비용의 60%)', { research: 0.6 }], ['팔아 넘긴다 (크레딧 +150)', { cred: 150 }]] },
  { n: '광산 노동자 파업', d: '광산 노동자들이 처우 개선을 요구합니다.', c: [['요구를 들어준다 (크레딧 −80)', { cred: -80 }], ['진압한다 (만족도 5턴간 −10)', { apprHit: 10 }]] },
  { n: '떠돌이 함대 사령관', d: '이름난 용병 사령관이 일자리를 찾습니다.', c: [['고용한다 (크레딧 −120, 영웅 합류)', { cred: -120, hero: 1 }], ['돌려보낸다', {}]] },
  { n: '풍요의 해', d: '모든 식민지에서 풍년이 들었습니다.', c: [['비축한다 (모든 성계 식량 +30)', { food: 30 }], ['수출한다 (크레딧 +100)', { cred: 100 }]] },
  { n: '예언자의 등장', d: '변경에서 별의 계시를 받았다는 예언자가 나타났습니다.', c: [['후원한다 (영향력 +40, 크레딧 −50)', { inf: 40, cred: -50 }], ['무시한다 (만족도 5턴간 −5)', { apprHit: 5 }]] },
  { n: '전략 자원 매장지', d: '정찰선이 귀한 광맥을 찾아냈습니다.', c: [['캔다 (티타늄 +4)', { titan: 4 }], ['캔다 (플럭시움 +3)', { flux: 3 }]] },
];
