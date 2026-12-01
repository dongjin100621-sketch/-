'use strict';
/* 기원 — 4단계 자료: 자원·행성·구역·일자리·건물·기술·함선·이념·이상 현상, 그리고 계보 보너스 */
const SD = {};

SD.RES = {
  energy: { n: '에너지', i: '⚡', c: '#ffd45c' },
  minerals: { n: '광물', i: '◆', c: '#ef8a5a' },
  food: { n: '식량', i: '❀', c: '#8fd16a' },
  alloys: { n: '합금', i: '⬢', c: '#c9a2ff' },
  authority: { n: '권위', i: '✦', c: '#7fd6ff' },
  phys: { n: '물리학', i: '⚛', c: '#5aa9ff' },
  soc: { n: '사회학', i: '❦', c: '#61e0a8' },
  eng: { n: '공학', i: '⚙', c: '#ffab4f' },
};
SD.STOCK = ['energy', 'minerals', 'food', 'alloys', 'authority'];
SD.BRANCH = { phys: '물리학', soc: '사회학', eng: '공학' };

/* 행성 종류: g = 기후 무리, w = [발전, 광산, 농업] 구역 비중 */
SD.PC = {
  ocean: { n: '대양', g: 'wet', col: '#3f7fd6', w: [1, 1, 3] },
  jungle: { n: '밀림', g: 'wet', col: '#3fa45a', w: [1, 1, 3] },
  continental: { n: '대륙', g: 'wet', col: '#5aa86a', w: [2, 2, 2] },
  desert: { n: '사막', g: 'dry', col: '#d8b46a', w: [2, 3, 1] },
  arid: { n: '건조', g: 'dry', col: '#c98f55', w: [3, 2, 1] },
  savanna: { n: '사바나', g: 'dry', col: '#b9b75a', w: [2, 1, 2] },
  tundra: { n: '툰드라', g: 'cold', col: '#8fb0a8', w: [2, 2, 1] },
  arctic: { n: '빙원', g: 'cold', col: '#cfe6f0', w: [3, 2, 1] },
  alpine: { n: '고산', g: 'cold', col: '#9a9aa8', w: [2, 3, 1] },
  paradise: { n: '낙원', g: 'any', col: '#5fe0b0', w: [2, 2, 2] },
  ash: { n: '잿빛 폐허', g: 'ash', col: '#6b6458', w: [2, 3, 1] },
  barren: { n: '불모', col: '#8a7f72' },
  molten: { n: '용암', col: '#d95a2b' },
  frozen: { n: '얼음', col: '#b8d4e6' },
  gas: { n: '가스 거성', col: '#c9a274' },
  asteroid: { n: '소행성대', col: '#77706a' },
};
SD.HABITABLE = ['ocean', 'jungle', 'continental', 'desert', 'arid', 'savanna', 'tundra', 'arctic', 'alpine'];
SD.GROUPS = { wet: '습윤', dry: '건조', cold: '한랭' };

SD.STARS = {
  yellow: { n: '황색 왜성', col: '#ffe38a', w: 20 },
  orange: { n: '주황 왜성', col: '#ffb46a', w: 22 },
  red: { n: '적색 왜성', col: '#ff7a5c', w: 26 },
  white: { n: '백색 항성', col: '#e8f0ff', w: 12 },
  blue: { n: '청색 거성', col: '#8ab8ff', w: 6 },
  pulsar: { n: '펄서', col: '#b8a0ff', w: 3 },
  hole: { n: '블랙홀', col: '#3a2a55', w: 2 },
};

/* 일자리: out = 한 사람이 달마다 내는 양, inp = 소모, stab = 안정도, garrison = 수비 */
SD.JOBS = {
  bureau: { n: '관료', out: { authority: 1 }, stab: 1, pr: 0 },
  smelter: { n: '제련공', out: { alloys: 3 }, inp: { minerals: 4 }, pr: 1 },
  rp: { n: '물리학자', out: { phys: 4 }, inp: { energy: 1 }, pr: 2 },
  rs: { n: '사회학자', out: { soc: 4 }, inp: { energy: 1 }, pr: 2 },
  re: { n: '공학자', out: { eng: 4 }, inp: { energy: 1 }, pr: 2 },
  enforcer: { n: '치안관', stab: 5, pr: 3 },
  artist: { n: '예술가', stab: 6, out: { authority: 0.3 }, pr: 3 },
  broker: { n: '거래인', out: { energy: 7 }, pr: 3 },
  clerk: { n: '사무원', out: { energy: 2 }, stab: 1.5, pr: 6 },
  farmer: { n: '농부', out: { food: 6 }, pr: 5 },
  tech: { n: '기술자', out: { energy: 4 }, pr: 5 },
  miner: { n: '광부', out: { minerals: 4 }, pr: 5 },
  soldier: { n: '수비병', garrison: 4, stab: 0.5, pr: 7 },
};
SD.DISTRICTS = {
  city: { n: '도시 구역', i: '▦', cost: { minerals: 80 }, days: 120, housing: 5, jobs: { clerk: 1 }, up: { energy: 1 } },
  gen: { n: '발전 구역', i: '⚡', cost: { minerals: 60 }, days: 120, housing: 2, jobs: { tech: 2 } },
  mine: { n: '광산 구역', i: '◆', cost: { minerals: 60 }, days: 120, housing: 2, jobs: { miner: 2 } },
  farm: { n: '농업 구역', i: '❀', cost: { minerals: 60 }, days: 120, housing: 2, jobs: { farmer: 2 } },
};
SD.DIST_IDX = { gen: 0, mine: 1, farm: 2 };
SD.BUILDINGS = {
  capital: { n: '행정 수도', jobs: { bureau: 2 }, housing: 3, stab: 5, flat: { phys: 3, soc: 3, eng: 3, authority: 2, energy: 3 }, noBuild: 1, d: '제국의 중심. 기본 연구와 권위를 냅니다.' },
  lab_p: { n: '물리 연구소', cost: { minerals: 100 }, days: 180, jobs: { rp: 2 }, up: { energy: 1 }, d: '물리학자 2' },
  lab_s: { n: '사회 연구소', cost: { minerals: 100 }, days: 180, jobs: { rs: 2 }, up: { energy: 1 }, d: '사회학자 2' },
  lab_e: { n: '공학 연구소', cost: { minerals: 100 }, days: 180, jobs: { re: 2 }, up: { energy: 1 }, d: '공학자 2' },
  foundry: { n: '합금 제련소', cost: { minerals: 120 }, days: 180, jobs: { smelter: 2 }, up: { energy: 2 }, d: '제련공 2 (광물 → 합금)' },
  hydro: { n: '수경 농장', cost: { minerals: 80 }, days: 150, jobs: { farmer: 2 }, up: { energy: 1 }, d: '농부 2 (구역 없이)' },
  precinct: { n: '치안 본부', cost: { minerals: 80 }, days: 150, jobs: { enforcer: 2 }, up: { energy: 1 }, d: '치안관 2: 안정도' },
  plaza: { n: '문화 광장', cost: { minerals: 100 }, days: 150, jobs: { artist: 2 }, up: { energy: 2 }, d: '예술가 2: 안정도와 약간의 권위', tech: 's5' },
  shipyard: { n: '궤도 조선소', cost: { minerals: 150 }, days: 200, up: { energy: 2 }, unique: 1, shipyard: 1, d: '이 행성에서 함선을 건조합니다.' },
  fortress: { n: '행성 요새', cost: { minerals: 100 }, days: 180, jobs: { soldier: 2 }, garrison: 10, up: { energy: 1 }, d: '수비병 2, 수비 +10: 침공을 막습니다.' },
  admin: { n: '행정청', cost: { minerals: 140 }, days: 200, jobs: { bureau: 2 }, up: { energy: 2 }, unique: 1, admin: 12, tech: 's7', d: '관료 2, 통치 한도 +12' },
  exchange: { n: '성간 거래소', cost: { minerals: 150 }, days: 200, jobs: { broker: 2 }, up: {}, tech: 's9', d: '거래인 2: 에너지' },
  clinic: { n: '유전자 클리닉', cost: { minerals: 120 }, days: 180, up: { energy: 2 }, growth: 0.4, stab: 3, unique: 1, tech: 's8', d: '이 행성 인구 증가 +40%, 안정도 +3' },
  starforge: { n: '항성 에너지 집속기', cost: { minerals: 300, alloys: 100 }, days: 360, flat: { energy: 25 }, up: {}, unique: 1, tech: 'p15', d: '에너지 +25' },
  nexus: { n: '통합 연구 단지', cost: { minerals: 250, alloys: 50 }, days: 300, jobs: { rp: 2, rs: 2, re: 2 }, up: { energy: 4 }, unique: 1, tech: 'p16', d: '세 분야 연구원 6' },
};

/* 기술: tier, b = 분야, mods = 제국 보너스, unlock = 건물/함선/기지, req = 선행 */
SD.TECH_COST = [0, 150, 450, 1100, 2200, 4000];
SD.TECHS = {
  p1: { n: '핵융합 발전', b: 'phys', tier: 1, mods: { energy: 0.1 }, d: '에너지 +10%' },
  p2: { n: '입자 레이저', b: 'phys', tier: 1, mods: { shipAtk: 0.1 }, d: '함선 공격 +10%' },
  p3: { n: '편향 보호막', b: 'phys', tier: 1, mods: { shield: 0.2 }, d: '함선 보호막 +20%' },
  p4: { n: '양자 센서', b: 'phys', tier: 1, mods: { survey: 0.3 }, d: '탐사 속도 +30%' },
  p5: { n: '반물질 발전', b: 'phys', tier: 2, req: ['p1'], mods: { energy: 0.15 }, d: '에너지 +15%' },
  p6: { n: '플라스마 포', b: 'phys', tier: 2, req: ['p2'], mods: { shipAtk: 0.15 }, d: '함선 공격 +15%' },
  p7: { n: '고급 보호막', b: 'phys', tier: 2, req: ['p3'], mods: { shield: 0.25 }, d: '함선 보호막 +25%' },
  p8: { n: '항로 안정화 이론', b: 'phys', tier: 2, mods: { shipSpeed: 0.2 }, d: '함선 속도 +20%' },
  p9: { n: '중성자 어뢰', b: 'phys', tier: 3, req: ['p6'], mods: { shipAtk: 0.2 }, d: '함선 공격 +20%' },
  p10: { n: '중력 보호막', b: 'phys', tier: 3, req: ['p7'], mods: { shield: 0.3 }, d: '함선 보호막 +30%' },
  p11: { n: '영점 에너지', b: 'phys', tier: 3, req: ['p5'], mods: { energy: 0.2 }, d: '에너지 +20%' },
  p12: { n: '아공간 도약', b: 'phys', tier: 3, req: ['p8'], mods: { shipSpeed: 0.25 }, d: '함선 속도 +25%' },
  p13: { n: '반양자 포', b: 'phys', tier: 4, req: ['p9'], mods: { shipAtk: 0.25 }, d: '함선 공격 +25%' },
  p14: { n: '차원 보호막', b: 'phys', tier: 4, req: ['p10'], mods: { shield: 0.35 }, d: '함선 보호막 +35%' },
  p15: { n: '항성 에너지 집속', b: 'phys', tier: 4, req: ['p11'], d: '건물: 항성 에너지 집속기' },
  p16: { n: '통합장 이론', b: 'phys', tier: 5, req: ['p13'], mods: { research: 0.1 }, d: '연구 +10%, 건물: 통합 연구 단지' },
  s1: { n: '행성 통합 행정', b: 'soc', tier: 1, mods: { adminCap: 10 }, d: '통치 한도 +10' },
  s2: { n: '유전자 작물', b: 'soc', tier: 1, mods: { food: 0.15 }, d: '식량 +15%' },
  s3: { n: '식민 개척 기술', b: 'soc', tier: 1, mods: { hab: 0.1 }, d: '거주 적합도 +10%' },
  s4: { n: '외교 의정서', b: 'soc', tier: 1, mods: { authorityFlat: 1, opinion: 10 }, d: '권위 +1, 다른 제국의 호감 +10' },
  s5: { n: '사회 안정 프로그램', b: 'soc', tier: 2, mods: { stabFlat: 5 }, d: '안정도 +5, 건물: 문화 광장' },
  s6: { n: '테라포밍 기초', b: 'soc', tier: 2, req: ['s3'], mods: { hab: 0.1 }, d: '거주 적합도 +10%' },
  s7: { n: '전산 관료제', b: 'soc', tier: 2, req: ['s1'], mods: { adminCap: 10 }, d: '통치 한도 +10, 건물: 행정청' },
  s8: { n: '유전자 클리닉', b: 'soc', tier: 2, req: ['s2'], mods: { growth: 0.1 }, d: '인구 증가 +10%, 건물: 유전자 클리닉' },
  s9: { n: '은하 무역망', b: 'soc', tier: 3, req: ['s4'], mods: { energy: 0.05 }, d: '에너지 +5%, 건물: 성간 거래소, 무역 협정 효과 2배' },
  s10: { n: '집단 의식 연구', b: 'soc', tier: 3, req: ['s5'], mods: { stabFlat: 5, authorityFlat: 2 }, d: '안정도 +5, 권위 +2' },
  s11: { n: '환경 적응 공학', b: 'soc', tier: 3, req: ['s6'], mods: { hab: 0.15 }, d: '거주 적합도 +15%' },
  s12: { n: '아콜로지 설계', b: 'soc', tier: 3, req: ['s7'], mods: { cityHousing: 3 }, d: '도시 구역 주거 +3' },
  s13: { n: '은하 의회 이론', b: 'soc', tier: 4, req: ['s10'], mods: { authorityFlat: 3, opinion: 20 }, d: '권위 +3, 호감 +20' },
  s14: { n: '생명 연장', b: 'soc', tier: 4, req: ['s8'], mods: { growth: 0.25 }, d: '인구 증가 +25%' },
  s15: { n: '초월 사회학', b: 'soc', tier: 5, req: ['s13'], mods: { research: 0.1, stabFlat: 5 }, d: '연구 +10%, 안정도 +5' },
  e1: { n: '자동 채굴', b: 'eng', tier: 1, mods: { minerals: 0.1 }, d: '광물 +10%' },
  e2: { n: '강화 장갑', b: 'eng', tier: 1, mods: { hull: 0.15 }, d: '함선 선체 +15%' },
  e3: { n: '구축함 설계', b: 'eng', tier: 1, d: '함선: 구축함' },
  e4: { n: '궤도 건설 기술', b: 'eng', tier: 1, mods: { build: 0.2 }, d: '건설 속도 +20%, 기지: 궤도 요새' },
  e5: { n: '나노 제련', b: 'eng', tier: 2, mods: { alloys: 0.15 }, d: '합금 +15%' },
  e6: { n: '순양함 설계', b: 'eng', tier: 2, req: ['e3'], d: '함선: 순양함' },
  e7: { n: '복합 장갑', b: 'eng', tier: 2, req: ['e2'], mods: { hull: 0.2 }, d: '함선 선체 +20%' },
  e8: { n: '심부 채굴', b: 'eng', tier: 2, req: ['e1'], mods: { minerals: 0.15 }, d: '광물 +15%' },
  e9: { n: '함대 지휘 체계', b: 'eng', tier: 2, mods: { navalCap: 10 }, d: '해군 한도 +10' },
  e10: { n: '요새 공학', b: 'eng', tier: 3, req: ['e4'], mods: { starbase: 0.5 }, d: '기지 전투력 +50%, 기지: 항성 성채' },
  e11: { n: '전함 설계', b: 'eng', tier: 3, req: ['e6'], d: '함선: 전함' },
  e12: { n: '네오 합금', b: 'eng', tier: 3, req: ['e5'], mods: { alloys: 0.2 }, d: '합금 +20%' },
  e13: { n: '자가 수복 장갑', b: 'eng', tier: 4, req: ['e7'], mods: { hull: 0.25, repair: 1 }, d: '함선 선체 +25%, 수리 속도 2배' },
  e14: { n: '기함 설계', b: 'eng', tier: 5, req: ['e11'], d: '함선: 기함' },
  e15: { n: '분자 조립', b: 'eng', tier: 4, req: ['e8'], mods: { build: 0.5, minerals: 0.1 }, d: '건설 속도 +50%, 광물 +10%' },
  e16: { n: '함대 병참학', b: 'eng', tier: 3, req: ['e9'], mods: { navalCap: 15 }, d: '해군 한도 +15' },
};
/* 끝없는 개량 연구 */
SD.REPEAT = {
  phys: { n: '무기 개량', mods: { shipAtk: 0.05 }, d: '함선 공격 +5%' },
  soc: { n: '사회 개량', mods: { growth: 0.05, stabFlat: 1 }, d: '인구 증가 +5%, 안정도 +1' },
  eng: { n: '선체 개량', mods: { hull: 0.05, alloys: 0.03 }, d: '함선 선체 +5%, 합금 +3%' },
};

/* 함선 */
SD.SHIPS = {
  science: { n: '탐사선', civ: 1, cost: { minerals: 80 }, days: 60, hull: 100, up: { energy: 1 }, speed: 4.2 },
  construct: { n: '건설선', civ: 1, cost: { minerals: 80 }, days: 60, hull: 100, up: { energy: 1 }, speed: 3.8 },
  colony: { n: '식민선', civ: 1, cost: { minerals: 150, food: 80 }, days: 90, hull: 100, up: { energy: 1 }, speed: 3.4 },
  corvette: { n: '초계함', cost: { alloys: 30 }, days: 60, hull: 150, shield: 50, atk: 12, cmd: 1, troops: 0.5, up: { energy: 0.4 }, speed: 4.6 },
  destroyer: { n: '구축함', tech: 'e3', cost: { alloys: 70 }, days: 100, hull: 330, shield: 110, atk: 27, cmd: 2, troops: 1, up: { energy: 0.8 }, speed: 4.2 },
  cruiser: { n: '순양함', tech: 'e6', cost: { alloys: 150 }, days: 150, hull: 720, shield: 240, atk: 58, cmd: 4, troops: 2, up: { energy: 1.6 }, speed: 3.8 },
  battleship: { n: '전함', tech: 'e11', cost: { alloys: 320 }, days: 220, hull: 1550, shield: 500, atk: 125, cmd: 8, troops: 4, up: { energy: 3 }, speed: 3.4 },
  flagship: { n: '기함', tech: 'e14', cost: { alloys: 1000 }, days: 360, hull: 5200, shield: 1700, atk: 430, cmd: 16, troops: 10, up: { energy: 8 }, speed: 3.2, unique: 1 },
};
SD.MIL = ['corvette', 'destroyer', 'cruiser', 'battleship', 'flagship'];
SD.STARBASE = [
  { n: '전초 기지', hull: 300, atk: 6, up: 0.5 },
  { n: '우주 정거장', hull: 1400, atk: 24, up: 1, cost: { alloys: 100 }, days: 180 },
  { n: '궤도 요새', hull: 3500, atk: 60, up: 2, cost: { alloys: 250 }, days: 300, tech: 'e4' },
  { n: '항성 성채', hull: 8000, atk: 140, up: 3, cost: { alloys: 500 }, days: 420, tech: 'e10' },
];
SD.OUTPOST = { alloys: 50, authority: 40 };
SD.STATION = { minerals: 60 };

/* 이념 */
SD.ETHOS = {
  martial: { n: '투쟁', d: '함선 공격 +10%, 해군 한도 +6, 선전 포고 권위 비용 절반', mods: { shipAtk: 0.1, navalCap: 6 }, aggr: 0.7, col: '#ff7a5a' },
  concord: { n: '화합', d: '안정도 +5, 다른 제국 호감 +15', mods: { stabFlat: 5, opinion: 15 }, aggr: -0.6, col: '#61e0a8' },
  inquiry: { n: '탐구', d: '연구 +10%', mods: { research: 0.1 }, aggr: 0, col: '#5aa9ff' },
  mercantile: { n: '교역', d: '에너지 +10%, 무역 협정 효과 +50%', mods: { energy: 0.1, trade: 0.5 }, aggr: -0.1, col: '#ffd45c' },
  devotion: { n: '신앙', d: '권위 +1, 안정도 +3', mods: { authorityFlat: 1, stabFlat: 3 }, aggr: 0.25, col: '#c9a2ff' },
};
SD.OPPOSED = { martial: 'concord', concord: 'martial', inquiry: 'devotion', devotion: 'inquiry' };
SD.GOV = {
  martial: ['군사 정권', '전쟁 군주국', '투쟁 연합'],
  concord: ['화합 공화국', '평화 연방', '공동체 협의회'],
  inquiry: ['학술 의회', '탐구 공화국', '지식 연합'],
  mercantile: ['상업 연맹', '무역 공화국', '기업 연합체'],
  devotion: ['신성 왕정', '성약 교국', '신앙 공동체'],
};

/* 정책: 달마다 권위를 쓰며 켜 두는 효과 */
SD.POLICIES = {
  war_econ: { n: '전시 경제', cost: 1, mods: { alloys: 0.2, stabFlat: -5 }, d: '합금 +20%, 안정도 −5' },
  research_drive: { n: '연구 장려', cost: 1, mods: { research: 0.1 }, d: '연구 +10%' },
  expansion: { n: '개척 장려', cost: 1, mods: { growth: 0.15, outpostCost: -0.3 }, d: '인구 증가 +15%, 전초 기지 비용 −30%' },
  festivals: { n: '축제의 달', cost: 1, mods: { stabFlat: 8 }, d: '안정도 +8' },
  mining_rush: { n: '채굴 증산', cost: 1, mods: { minerals: 0.15, stabFlat: -3 }, d: '광물 +15%, 안정도 −3' },
};

/* 이상 현상: 탐사 중 발견 → 탐사선이 조사 → 결과 */
SD.ANOMALIES = [
  { n: '떠도는 화석 구름', d: '얼어붙은 먼지 속에서 원시 세포의 화석이 발견되었습니다. 놀랍게도 우리 조상과 닮았습니다.', w: 3, out: { research: { soc: 1.2 } } },
  { n: '버려진 채굴 기지', d: '오래전 누군가 쓰던 채굴 장비가 남아 있습니다.', w: 4, out: { res: { minerals: 250 } } },
  { n: '광물 결정 지대', d: '행성 표면이 귀한 결정으로 덮여 있습니다.', w: 4, out: { deposit: { minerals: 6 } } },
  { n: '고대 신호 비컨', d: '수만 년 동안 같은 신호를 보내던 비컨입니다. 해독하자 항법 자료가 나왔습니다.', w: 3, out: { research: { phys: 1.2 } } },
  { n: '무너진 함선 잔해', d: '이름 모를 전투의 잔해에서 쓸 만한 합금을 건졌습니다.', w: 4, out: { res: { alloys: 150 } } },
  { n: '살아 있는 숲 위성', d: '위성 전체가 하나의 숲처럼 숨 쉽니다. 이 행성이 낙원으로 변했습니다.', w: 1, out: { paradise: 1 } },
  { n: '중력 이상', d: '공간이 미세하게 휘어 있습니다. 관측 자료가 공학 연구를 앞당깁니다.', w: 3, out: { research: { eng: 1.2 } } },
  { n: '에너지 간헐천', d: '행성 핵에서 에너지가 뿜어져 나옵니다.', w: 4, out: { deposit: { energy: 6 } } },
  { n: '잠든 수호 드론', d: '조사하던 중 오래된 방어 드론이 깨어났습니다!', w: 2, out: { monster: 1 } },
  { n: '선조의 무기고', d: '사라진 문명의 무기 설계도를 찾았습니다. 함선 공격력이 영구히 올랐습니다.', w: 1, out: { mod: { shipAtk: 0.05 } } },
  { n: '빛나는 바다', d: '얼음 아래 바다가 스스로 빛납니다. 연구 가치가 높습니다.', w: 3, out: { deposit: { soc: 4 } } },
  { n: '시간이 느린 성운', d: '이곳에서는 시간이 느리게 흐릅니다. 물리학 연구 기지에 알맞습니다.', w: 3, out: { deposit: { phys: 4 } } },
  { n: '표류 중인 생존자', d: '난파한 식민선의 생존자들이 합류를 원합니다. 수도에 인구 2가 늘었습니다.', w: 2, out: { pops: 2 } },
  { n: '고대 도시의 폐허', d: '지하에 거대한 도시가 잠들어 있습니다. 공학 연구에 큰 도움이 됩니다.', w: 2, out: { research: { eng: 1.5 }, res: { minerals: 100 } } },
];

/* 우주 괴물 */
SD.MONSTERS = {
  guardian: { n: '고대 방어 위성', ships: [{ t: 'm_guard', hull: 3000, shield: 800, atk: 70 }], reward: { alloys: 300, research: 1 } },
  swarm: { n: '포식 군체', ships: Array.from({ length: 6 }, () => ({ t: 'm_drone', hull: 250, shield: 0, atk: 14 })), reward: { minerals: 300, research: 0.5 } },
  whale: { n: '성운 고래', ships: [{ t: 'm_whale', hull: 6000, shield: 0, atk: 30 }], reward: { food: 400, research: 1 } },
  drone: { n: '깨어난 수호 드론', ships: [{ t: 'm_guard', hull: 1200, shield: 300, atk: 30 }], reward: { alloys: 120 } },
};
SD.CRISIS = { n: '흑요 성단', gate: '흑요 관문' };

/* ── 계보 보너스: 앞 단계의 선택 → 은하 시대 보정치 ── */
SD.MOD_NAMES = {
  energy: '에너지', minerals: '광물', food: '식량', alloys: '합금', research: '연구', phys: '물리학', soc: '사회학', eng: '공학',
  authorityFlat: '권위(월)', stabFlat: '안정도', growth: '인구 증가', hab: '거주 적합도', shipAtk: '함선 공격', hull: '함선 선체', shield: '보호막',
  shipSpeed: '함선 속도', army: '지상군', survey: '탐사 속도', navalCap: '해군 한도', opinion: '호감', adminCap: '통치 한도', build: '건설 속도', trade: '무역 협정',
};
SD.modText = mods => Object.entries(mods).map(([k, v]) => {
  const flat = /Flat$|navalCap|opinion|adminCap|cityHousing/.test(k);
  return `${SD.MOD_NAMES[k] || k} ${v >= 0 ? '+' : '−'}${flat ? Math.abs(v) : Math.round(Math.abs(v) * 100) + '%'}`;
}).join(', ');
SD.lineageTraits = function (lin) {
  const L = [];
  const add = (src, n, mods, d) => L.push({ src, n, mods, d: d || SD.modText(mods) });
  const P = lin.cellParts || {};
  if (lin.diet === 'herb') add('cell', '초식 계보', { food: 0.12 });
  else if (lin.diet === 'carn') add('cell', '포식자 계보', { shipAtk: 0.08, army: 0.15 });
  else if (lin.diet === 'omni') add('cell', '잡식 계보', { growth: 0.1 });
  if ((P.flag || 0) >= 2) add('cell', '빠른 유영', { shipSpeed: 0.1 });
  if ((P.spike || 0) + (P.poison || 0) >= 2) add('cell', '방어 본능', { hull: 0.08, army: 0.1 });
  if (P.chloro) add('cell', '빛을 먹는 자', { energy: 0.08 });
  if (P.eye) add('cell', '예민한 감각', { survey: 0.25 });
  if ((P.membrane || 0) >= 2) add('cell', '질긴 세포막', { hab: 0.05 });
  if (P.cilia) add('cell', '섬세한 섬모', { build: 0.1 });
  if (typeof EVO !== 'undefined') for (const id of lin.evo || []) { const t = EVO.T[id]; if (t && t.sp) add('evo', t.n, t.sp); }
  if (lin.ethos) {
    const u = lin.unify || lin.ethos[0];
    const U = {
      martial: ['통일 전쟁의 기억', { navalCap: 4, shipAtk: 0.05 }, '해군 한도 +4, 함선 공격 +5%, 초계함 2척 더 보유'],
      concord: ['평화 통일의 유산', { opinion: 15, stabFlat: 3 }],
      devotion: ['하나의 믿음', { stabFlat: 5, authorityFlat: 1 }],
      mercantile: ['행성 교역망', { energy: 0.1 }, '에너지 +10%, 시작 에너지 +100'],
      inquiry: ['학자들의 행성', { research: 0.1 }],
    }[u];
    if (U) add('civ', U[0], U[1], U[2]);
    if ((lin.civFull || 0) >= 0.95) add('civ', '완전한 통일', { stabFlat: 5, adminCap: 5 });
  }
  return L;
};
