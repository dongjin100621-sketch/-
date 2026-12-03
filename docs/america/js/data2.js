'use strict';
/* 자본의 대륙 — 보조 생산 방식·기술 확장·해외 투자국(data.js 다음, sim.js 앞에 읽는다)
   ① 자원 이름: 국내 매장지 종류(UNIT_RES)
   ② 보조 생산 방식(빅토리아 3의 생산 방식 그룹): 계열사(업종)마다 동력·물류·자동화를 고른다. 고른 방식은 상품을 소비하고
      처리량·인원·수출 가격을 바꾼다. 업종의 주 생산 방식(공장 칸)과 별개다.
   ③ 기술: 분야별 기술 트리. 보조 생산 방식과 업종별 처리량·가격 보너스를 연다.
   ④ 해외 투자국: 통상 조약이 있는 나라에 진출. 전쟁·혁명·제재 기간에는 닫힌다. */

/* ── ① 국내 자원 매장지 이름 ───────────────────── */
const RES_NAME = {coal: '탄전', limestone: '석회석', ore: '철광석', oil: '유전 지대', gas: '가스전', metals: '금속 광상', timber: '삼림'};
const resName = r => RES_NAME[r] || r;

/* ── ② 보조 생산 방식 ───────────────────────────
   inp: 공장 매출 대비 투입 비율(그 해 기준 가격으로 물량 환산). tp: 처리량, wk: 인원 배율, xp: 수출 가격, cats: 쓸 수 있는 업종 성격 */
const SPM = {
  en: {n: '동력', cats: ['light', 'heavy', 'high', 'raw'], opts: [
    {id: 'water', n: '수차·사람 힘', y: 1836, inp: {}, tp: 0, d: '추가 비용이 없지만 물가에 묶인다'},
    {id: 'steam', n: '증기 기관', y: 1836, tech: 'steamengine', inp: {coal: 0.03}, tp: 0.03, d: '처리량 +3%(석탄값을 탄다)'},
    {id: 'elec', n: '전력화(전동기)', y: 1890, tech: 'electricity', inp: {power: 0.035}, tp: 0.06, d: '처리량 +6%'},
    {id: 'cogen', n: '가스 열병합', y: 1980, tech: 'cogen', inp: {lng: 0.025, power: 0.01}, tp: 0.08, d: '처리량 +8%(천연가스값을 탄다)'},
    {id: 'renew', n: '재생 에너지(RE100)', y: 2010, tech: 're100', inp: {power: 0.035, machinery: 0.008}, tp: 0.08, xp: 0.02, d: '처리량 +8%, 수출 가격 +2%(친환경 인증)'}]},
  lg: {n: '물류·유통', cats: ['light', 'heavy', 'high', 'srv', 'raw'], opts: [
    {id: 'self', n: '우마차·운하', y: 1836, inp: {}, tp: 0, d: '추가 비용 없음'},
    {id: 'railf', n: '철도 화물', y: 1845, inp: {rail: 0.02}, tp: 0.04, d: '처리량 +4%(철도망 시대)'},
    {id: 'truck', n: '화물 트럭', y: 1920, inp: {cars: 0.01, fuel: 0.01}, tp: 0.06, d: '처리량 +6%(고속도로 시대)'},
    {id: 'container', n: '컨테이너 물류', y: 1960, tech: 'container', inp: {shipping: 0.02, fuel: 0.005}, tp: 0.08, xp: 0.02, d: '처리량 +8%, 수출 가격 +2%'},
    {id: 'scm', n: '공급망 관리(SCM)', y: 1993, tech: 'scm', inp: {shipping: 0.02, internet: 0.006, electronics: 0.004}, tp: 0.1, xp: 0.03, d: '처리량 +10%, 수출 가격 +3%'},
    {id: 'smartlog', n: '스마트 물류', y: 2014, tech: 'smartlog', inp: {shipping: 0.015, internet: 0.01, chips: 0.005}, tp: 0.12, xp: 0.04, d: '처리량 +12%, 수출 가격 +4%'}]},
  au: {n: '자동화', cats: ['light', 'heavy', 'high', 'raw', 'srv'], opts: [
    {id: 'manual', n: '수작업', y: 1836, inp: {}, wk: 1, d: '사람이 한다'},
    {id: 'mech', n: '기계화', y: 1836, tech: 'mech', inp: {machinery: 0.02}, wk: 0.85, d: '인원 −15%'},
    {id: 'line', n: '컨베이어 흐름 작업', y: 1913, tech: 'assembly', inp: {machinery: 0.022, power: 0.005}, wk: 0.76, d: '인원 −24%'},
    {id: 'pa', n: '공정 자동화', y: 1955, tech: 'auto', inp: {machinery: 0.025, electronics: 0.01}, wk: 0.64, d: '인원 −36%'},
    {id: 'robot', n: '산업용 로봇', y: 1975, tech: 'robot', inp: {machinery: 0.03, chips: 0.01}, wk: 0.52, d: '인원 −48%'},
    {id: 'smartf', n: '스마트 공장·AI', y: 2015, tech: 'smartfac', inp: {machinery: 0.02, chips: 0.015, internet: 0.01}, wk: 0.42, d: '인원 −58%'}]}
};
const SPM_KEYS = ['en', 'lg', 'au'];

/* ── ③ 기술 확장 ───────────────────────────── 분야: f */
const TECH_FIELDS = {proc: '생산 공정', mat: '소재·화학', elec: '전기·전자', mech: '기계·교통·국방', energy: '에너지·자원', dist: '물류·유통', ict: '정보 통신·미디어', bio: '바이오', mgmt: '경영'};
TECHS.push(
  // 생산 공정(보조 생산 방식)
  {id: 'steamengine', f: 'proc', n: '고정식 증기 기관', y: 1836, cost: 15, ai: 1840, d: '동력 "증기 기관"(처리량 +3%)'},
  {id: 'mech', f: 'proc', n: '기계화 설비', y: 1836, cost: 20, ai: 1845, d: '자동화 "기계화"(인원 −15%)'},
  {id: 'robot', f: 'proc', n: '산업용 로봇', y: 1972, cost: 5000, ai: 1980, d: '자동화 "산업용 로봇"(인원 −48%)', req: 'auto'},
  {id: 'smartfac', f: 'proc', n: '스마트 공장·AI', y: 2012, cost: 20000, ai: 2018, d: '자동화 "스마트 공장·AI"(인원 −58%)', req: 'robot'},
  {id: 'qc', f: 'proc', n: '통계적 품질 관리', y: 1931, cost: 600, ai: 1945, d: '모든 제조업 처리량 +2%', fx: {mfgTp: 0.02}, req: 'taylor'},
  {id: 'sixsigma', f: 'proc', n: '6시그마 품질 경영', y: 1986, cost: 3000, ai: 1995, d: '모든 제조업 처리량 +3%', fx: {mfgTp: 0.03}, req: 'qc'},
  // 소재·화학
  {id: 'bakelite', f: 'mat', n: '합성수지(베이클라이트)', y: 1909, cost: 300, ai: 1915, d: '잡화 공장 처리량 +8%', fx: {tp_sundries: 0.08}},
  {id: 'plastics', f: 'mat', n: '플라스틱 대량 생산', y: 1950, cost: 2000, ai: 1955, d: '석유화학 처리량 +6%', fx: {tp_petrochem: 0.06}, req: 'nylon'},
  {id: 'carbon', f: 'mat', n: '탄소 섬유·복합재', y: 1985, cost: 6000, ai: 1995, d: '방직 공장 처리량 +8%, 항공기 가격 +3%', fx: {tp_spinning: 0.08, px_planes: 0.03}, req: 'plastics'},
  {id: 'cathode', f: 'mat', n: '양극재·소재 내재화', y: 2016, cost: 15000, ai: 2021, d: '배터리 공장 처리량 +8%', fx: {tp_battery: 0.08}, req: 'gigafactory'},
  // 전기·전자
  {id: 'acpower', f: 'elec', n: '교류 송전', y: 1886, cost: 200, ai: 1893, d: '에너지 비용 −5%', fx: {energyCost: -0.05}, req: 'electricity'},
  {id: 'foundry', f: 'elec', n: '파운드리(위탁 생산)', y: 1990, cost: 15000, ai: 1998, d: '반도체 공장 처리량 +6%, 반도체 가격 +3%', fx: {tp_fab: 0.06, px_chips: 0.03}, req: 'micro'},
  {id: 'euv', f: 'elec', n: 'EUV 미세 공정', y: 2017, cost: 50000, ai: 2021, d: '반도체 공장 처리량 +10%', fx: {tp_fab: 0.1}, req: 'finfet'},
  {id: 'lcd', f: 'elec', n: '평판 디스플레이', y: 1995, cost: 8000, ai: 2000, d: '정밀 기기 가격 +5%', fx: {px_displays: 0.05}, req: 'transistor'},
  // 기계·교통·국방
  {id: 'steamboat', f: 'mech', n: '하천 증기선', y: 1836, cost: 15, ai: 1838, d: '해운 처리량 +6%', fx: {tp_shipping: 0.06}},
  {id: 'airbrake', f: 'mech', n: '자동 연결기·표준 궤간', y: 1886, cost: 300, ai: 1893, d: '철도 회사 처리량 +8%', fx: {tp_railroad: 0.08}, req: 'steelrail'},
  {id: 'hybrid', f: 'mech', n: '하이브리드 차량', y: 2000, cost: 12000, ai: 2006, d: '자동차 가격 +5%', fx: {px_cars: 0.05}, req: 'lean'},
  {id: 'adas', f: 'mech', n: '자율 주행', y: 2016, cost: 30000, ai: 2023, d: '자동차 가격 +6%', fx: {px_cars: 0.06}, req: 'ev'},
  {id: 'space', f: 'mech', n: '우주 발사체', y: 1958, cost: 15000, ai: 1965, d: '무기 가격 +6%, 항공기 공장 처리량 +4%', fx: {px_arms: 0.06, tp_aircraft: 0.04}, req: 'missile'},
  {id: 'reusable', f: 'mech', n: '재사용 로켓', y: 2012, cost: 40000, ai: 2018, d: '항공기 공장 처리량 +8%, 통신 처리량 +5%', fx: {tp_aircraft: 0.08, tp_telecom: 0.05}, req: 'space'},
  {id: 'interstate', f: 'mech', n: '고속도로·트럭 수송', y: 1956, cost: 2000, ai: 1960, d: '자동차 공장 처리량 +4%, 유통 처리량 +4%', fx: {tp_auto: 0.04, tp_retail: 0.04}},
  // 에너지·자원
  {id: 'cogen', f: 'energy', n: '가스 열병합 발전', y: 1978, cost: 3000, ai: 1985, d: '동력 "가스 열병합"(처리량 +8%)'},
  {id: 're100', f: 'energy', n: '재생 에너지 조달', y: 2008, cost: 8000, ai: 2016, d: '동력 "재생 에너지"(처리량 +8%, 수출 가격 +2%)', req: 'cogen'},
  {id: 'nuclear', f: 'energy', n: '원자력 발전', y: 1957, cost: 8000, ai: 1965, d: '에너지 비용 −6%', fx: {energyCost: -0.06}, req: 'electricity'},
  {id: 'explore', f: 'energy', n: '지구 물리 탐사', y: 1924, cost: 600, ai: 1930, d: '자원 개발 사업 효율 +10%', fx: {resTp: 0.1}},
  {id: 'deepsea', f: 'energy', n: '심해 시추·해양 플랜트', y: 1995, cost: 12000, ai: 2002, d: '자원 개발 효율 +10%, 조선소 처리량 +4%', fx: {resTp: 0.1, tp_shipyard: 0.04}, req: 'offshore'},
  // 물류·유통
  {id: 'scm', f: 'dist', n: '공급망 관리(SCM)', y: 1990, cost: 4000, ai: 1996, d: '물류 "SCM"(처리량 +10%, 수출 가격 +3%)', req: 'container'},
  {id: 'smartlog', f: 'dist', n: '스마트 물류', y: 2012, cost: 12000, ai: 2017, d: '물류 "스마트 물류"(처리량 +12%, 수출 가격 +4%)', req: 'scm'},
  {id: 'barcode', f: 'dist', n: 'POS·바코드', y: 1974, cost: 1500, ai: 1980, d: '유통 처리량 +6%', fx: {tp_retail: 0.06}},
  {id: 'franchise', f: 'dist', n: '프랜차이즈 체인', y: 1955, cost: 1500, ai: 1962, d: '유통 가격 +4%, 호텔 처리량 +5%', fx: {px_retail: 0.04, tp_hotel: 0.05}},
  {id: 'coldchain', f: 'dist', n: '냉동 식품·콜드 체인', y: 1930, cost: 800, ai: 1940, d: '식품 처리량 +6%', fx: {tp_food: 0.06}, req: 'refrig'},
  // 정보 통신·미디어
  {id: 'tabulator', f: 'ict', n: '천공 카드 집계기', y: 1890, cost: 200, ai: 1900, d: '본사 비용 −5%', fx: {overhead: -0.05}},
  {id: 'erp', f: 'ict', n: 'ERP 전사 자원 관리', y: 1990, cost: 3000, ai: 1996, d: '본사 비용 −10%', fx: {overhead: -0.1}, req: 'mainframe'},
  {id: 'g5', f: 'ict', n: '5G 이동 통신', y: 2016, cost: 15000, ai: 2020, d: '통신 처리량 +8%', fx: {tp_telecom: 0.08}, req: 'cellular'},
  {id: 'fintech', f: 'ict', n: '전자 결제·핀테크', y: 2000, cost: 6000, ai: 2006, d: '금융 처리량 +8%', fx: {tp_finance: 0.08}},
  {id: 'dx', f: 'ict', n: '디지털 전환', y: 2014, cost: 10000, ai: 2020, d: '본사 비용 −8%, 모든 제조업 처리량 +2%', fx: {overhead: -0.08, mfgTp: 0.02}, req: 'erp'},
  // 바이오
  {id: 'vaccine', f: 'bio', n: '백신 대량 생산', y: 1950, cost: 2500, ai: 1956, d: '제약 가격 +5%', fx: {px_pharma: 0.05}, req: 'antibiotic'},
  {id: 'cdmo', f: 'bio', n: '바이오 위탁 개발·생산', y: 2005, cost: 15000, ai: 2012, d: '제약 처리량 +8%', fx: {tp_pharma: 0.08}, req: 'biotech'},
  // 경영
  {id: 'holding', f: 'mgmt', n: '지주 회사 구조', y: 1889, cost: 200, ai: 1899, d: '본사 비용 −5%, 새 사업 진출 영향력 −10%', fx: {overhead: -0.05, charterCost: -0.1}},
  {id: 'multinational', f: 'mgmt', n: '다국적 경영', y: 1950, cost: 2000, ai: 1958, d: '해외 거점 건설비 −10%', fx: {overseasCost: -0.1}},
  {id: 'hollywood', f: 'mgmt', n: '미국 문화 마케팅', y: 1946, cost: 1500, ai: 1952, d: '소비재 수출 가격 +3%', fx: {exportP: 0.03}, req: 'brand'}
);
(function () {
  const seen = {};
  for (let i = TECHS.length - 1; i >= 0; i--) { if (seen[TECHS[i].id]) TECHS.splice(i, 1); else seen[TECHS[i].id] = 1; }
  TECHS.forEach(T => { if (!T.f) T.f = 'mgmt'; });
  const auto = TECHS.find(T => T.id === 'auto'); if (auto) auto.d = '모든 제조업 처리량 +6%, 자동화 "공정 자동화"(인원 −36%)';
  const asm = TECHS.find(T => T.id === 'assembly'); if (asm) asm.d += ', 자동화 "컨베이어 흐름 작업"(인원 −24%)';
  const el = TECHS.find(T => T.id === 'electricity'); if (el) el.d += ', 동력 "전력화"(처리량 +6%)';
  TECHS.sort((a, b) => a.y - b.y);
})();

/* ── ④ 해외 투자국 ─────────────────────────────
   from: 미국과 통상 조약(우호·통상·항해 조약 등)을 맺었거나 미국 자본이 들어갈 수 있게 된 때(연.월 근사).
   closed: 전쟁·혁명·국유화·제재로 새 투자가 막힌 기간 [시작, 끝). 닫히면 그 나라 공장은 돌지 않는다.
   tier: H 선진국 · M 중진국 · U 중상위 · L 저소득(미국 대비 인건비·건설비 근사). res: 자원 개발 업종. iso: 세계 지도 국가 번호.
   세율은 그 나라 법인세 최고 세율의 근사다(19세기는 낮게 잡았다). */
const OV_TIER = {
  H: {wage: [[1836, 0.7], [1900, 0.6], [1950, 0.4], [1970, 0.7], [1990, 0.95], [2010, 0.95], [2026, 0.85]], cost: 1.15},
  M: {wage: [[1836, 0.45], [1900, 0.35], [1950, 0.25], [1980, 0.22], [2026, 0.22]], cost: 0.9},
  U: {wage: [[1836, 0.5], [1913, 0.5], [1950, 0.3], [1990, 0.2], [2026, 0.3]], cost: 0.95},
  L: {wage: [[1836, 0.25], [1900, 0.15], [1950, 0.08], [1990, 0.05], [2026, 0.1]], cost: 0.8}
};
const OV_LIST = [
  // id, 이름, iso, 진출 가능(연.월), 근거, tier, 세율 표, 위험, 시장, 제조 업종, 자원, 설명, 닫힌 기간
  ['uk', '영국', '826', 1836.0, '1815년 영미 통상 협약', 'H', [[1836, 5], [1915, 20], [1947, 40], [1984, 35], [1999, 30], [2011, 26], [2017, 19], [2023, 25]], 0.3, 1.3,
    ['finance', 'retail', 'auto', 'electronics', 'content', 'pharma', 'internet', 'hotel'], [], '19세기 세계 금융의 중심. 미국 철도 채권을 사던 나라에서 1900년대 미국 기업이 진출하는 나라로.', []],
  ['canada', '캐나다', '124', 1836.0, '영국령 북아메리카(1815 협약), 1854년 호혜 조약', 'H', [[1836, 5], [1917, 10], [1950, 40], [1990, 28], [2012, 15]], 0.25, 0.7,
    ['auto', 'food', 'plywood', 'retail', 'finance', 'steel'], ['forestry', 'metalmine', 'oilgas', 'iron'], '가장 가까운 해외. 1904년 포드 캐나다, 1965년 자동차 협정.', []],
  ['mexico', '멕시코', '484', 1836.0, '1831년 미국·멕시코 우호 통상 항해 조약', 'M', [[1836, 5], [1925, 15], [1965, 42], [1990, 35], [2005, 30]], 1.1, 0.6,
    ['garment', 'electronics', 'auto', 'food', 'steel'], ['oilgas', 'metalmine'], '은·구리·석유. 1938년 석유 국유화, 1965년 마킬라도라, 1994년 NAFTA.', [[1846.4, 1848.2], [1914.2, 1917.1]]],
  ['cuba', '쿠바', '192', 1836.0, '스페인령(1795 핀크니 조약), 1902년 독립·1903년 호혜 조약', 'M', [[1836, 5], [1940, 20]], 1.2, 0.3,
    ['food', 'tobaccof', 'hotel'], ['cottonfarm'], '설탕·담배. 1959년 혁명 뒤 1960년 미국 자산 국유화, 금수 조치.', [[1898.3, 1898.7], [1960.6, 2100]]],
  ['brazil', '브라질', '076', 1836.0, '1828년 미국·브라질 우호 통상 항해 조약', 'M', [[1836, 5], [1950, 30], [1990, 34]], 1.2, 0.8,
    ['auto', 'food', 'electronics', 'steel'], ['iron', 'forestry'], '커피와 철광석. 1950년대 자동차 공장 유치.', []],
  ['chile', '칠레', '152', 1836.0, '1832년 미국·칠레 통상 조약', 'U', [[1836, 5], [1950, 30], [1984, 10], [2014, 27]], 0.9, 0.3,
    ['retail'], ['metalmine'], '구리. 1971년 구리 광산 국유화, 2000년대 리튬.', [[1971.5, 1974.0]]],
  ['venezuela', '베네수엘라', '862', 1836.0, '1836년 미국·베네수엘라 평화·우호·통상 조약', 'M', [[1836, 5], [1943, 30], [1976, 50], [2000, 34]], 1.4, 0.4,
    ['food'], ['oilgas'], '1914년 마라카이보 유전. 1976년 석유 국유화, 2019년 제재.', [[1976.0, 1993.0], [2019.1, 2100]]],
  ['russia', '러시아', '643', 1836.0, '1832년 미러 통상 항해 조약', 'U', [[1836, 5], [1992, 32], [2002, 24], [2009, 20]], 1.5, 0.9,
    ['auto', 'electronics', 'food', 'hotel', 'machinery'], ['oilgas', 'forestry'], '싱어 재봉틀 공장(1902). 1917년 혁명·1918년 국유화, 1992년 재개, 2022년 제재.', [[1917.85, 1992.0], [2022.15, 2100]]],
  ['france', '프랑스', '250', 1836.0, '1822년 미불 항해 통상 협약', 'H', [[1836, 5], [1917, 10], [1950, 38], [1993, 33], [2022, 25]], 0.4, 1.0,
    ['content', 'retail', 'pharma', 'finance', 'hotel', 'auto'], [], '명품·문화 시장. 두 차례 세계 대전의 전장.', [[1940.45, 1944.7]]],
  ['germany', '독일', '276', 1836.0, '1828년 미국·프로이센 통상 조약, 1923년 미독 우호 통상 조약', 'H', [[1836, 5], [1920, 15], [1950, 50], [2001, 38], [2008, 30]], 0.35, 1.2,
    ['auto', 'electronics', 'pharma', 'machinery', 'retail', 'content'], [], '유럽 최대 공업국. 1929년 GM의 오펠 인수. 두 차례 대미 전쟁.', [[1917.25, 1921.65], [1941.95, 1949.4]]],
  ['netherlands', '네덜란드·동인도', '528', 1836.0, '1782년 미국·네덜란드 우호 통상 조약', 'H', [[1836, 5], [1950, 45], [2007, 25.5]], 0.3, 0.6,
    ['shipping', 'retail', 'food', 'petrochem'], ['oilgas'], '로테르담 항구, 1912년부터 네덜란드령 동인도 석유 개발.', [[1940.35, 1945.35]]],
  ['china', '중국', '156', 1844.55, '1844년 왕샤 조약', 'L', [[1844, 5], [1949, 30], [1980, 33], [2008, 25]], 1.1, 1.5,
    ['garment', 'sundries', 'electronics', 'auto', 'fab', 'phone', 'battery', 'retail', 'tobaccof', 'food'], ['coalov'], '상하이 조계와 담배 시장. 1949년 혁명으로 닫혔다가 1979년 수교, 2001년 WTO 가입.', [[1941.95, 1945.7], [1949.8, 1979.0]]],
  ['colombia', '콜롬비아·파나마', '170', 1846.95, '1846년 맬러리노·비드락 조약', 'M', [[1846, 5], [1950, 30], [2019, 33]], 1.3, 0.4,
    ['food', 'shipping'], ['oilgas'], '바나나·커피. 1855년 파나마 철도, 1914년 파나마 운하.', []],
  ['argentina', '아르헨티나', '032', 1853.55, '1853년 미국·아르헨티나 우호 통상 항해 조약', 'U', [[1853, 5], [1950, 33], [2018, 30]], 1.4, 0.6,
    ['food', 'auto'], ['metalmine'], '곡물과 소고기. 1910년대 미국 정육 회사 진출.', []],
  ['japan', '일본', '392', 1858.55, '1854년 가나가와 조약, 1858년 미일 수호 통상 조약', 'H', [[1858, 5], [1950, 35], [1990, 37.5], [2012, 25.5], [2018, 23.2]], 0.4, 1.2,
    ['electronics', 'content', 'retail', 'internet', 'food', 'finance', 'auto'], [], '1950~80년대 가장 강한 경쟁자. 전쟁 기간에는 닫힌다.', [[1941.95, 1952.3]]],
  ['iran', '이란', '364', 1856.95, '1856년 미국·페르시아 우호 통상 조약', 'U', [[1856, 5], [1960, 25]], 1.6, 0.5,
    ['auto', 'electronics'], ['oilgas'], '1954년 컨소시엄으로 미국 석유 회사 진출. 1979년 혁명 뒤 제재.', [[1979.85, 2100]]],
  ['india', '인도', '356', 1836.0, '영국령 인도(1815 협약), 1947년 독립', 'L', [[1836, 5], [1950, 45], [2005, 33], [2019, 25]], 1.1, 1.2,
    ['garment', 'auto', 'electronics', 'phone', 'pharma', 'internet', 'retail'], ['cottonfarm'], '면화와 거대한 시장. 1991년 개방, 2000년대 정보 기술 위탁.', []],
  ['southafrica', '남아프리카', '710', 1836.0, '영국령 케이프(1815 협약)', 'U', [[1836, 5], [1950, 35], [2008, 28], [2023, 27]], 1.1, 0.5,
    ['auto', 'electronics'], ['metalmine', 'coalov'], '금·다이아몬드·백금. 1986년 반아파르트헤이트법으로 새 투자 금지(1991년 해제).', [[1986.8, 1991.55]]],
  ['australia', '호주', '036', 1836.0, '영국 식민지(1815 협약), 1901년 연방', 'H', [[1836, 5], [1950, 40], [2001, 30]], 0.3, 0.6,
    ['retail', 'finance', 'auto'], ['iron', 'coalov', 'gasfield', 'metalmine'], '철광석·석탄·LNG·리튬 자원 부국.', []],
  ['korea', '한국', '410', 1882.4, '1882년 조미 수호 통상 조약', 'L', [[1882, 5], [1950, 30], [1990, 34], [2009, 22], [2023, 24]], 1.0, 0.9,
    ['electronics', 'garment', 'auto', 'retail', 'fab'], ['metalmine'], '운산 금광(1895). 1950년 전쟁 뒤 동맹국, 2012년 한미 FTA 발효.', [[1941.95, 1945.7], [1950.5, 1953.6]]],
  ['philippines', '필리핀', '608', 1899.1, '1898년 파리 조약(미국령), 1946년 독립', 'L', [[1899, 5], [1950, 30], [2009, 30], [2021, 25]], 1.0, 0.5,
    ['food', 'electronics', 'garment'], ['forestry', 'metalmine'], '설탕·코코넛. 반도체 조립(1970년대~).', [[1941.95, 1945.15]]],
  ['saudi', '사우디아라비아', '682', 1933.35, '1933년 석유 양허 계약(SOCAL)', 'H', [[1933, 5], [1950, 50], [2004, 20]], 0.8, 0.6,
    ['petrochem', 'construction'], ['oilgas', 'gasfield'], '1938년 담맘 유전. 아람코는 1980년 사우디 정부 소유가 된다.', [[1980.0, 1990.0]]],
  ['ireland', '아일랜드', '372', 1922.95, '1922년 아일랜드 자유국', 'H', [[1922, 20], [1956, 0], [1981, 10], [2003, 12.5], [2024, 15]], 0.3, 0.3,
    ['pharma', 'internet', 'fab', 'electronics'], [], '1956년 수출 소득 면세, 2003년 법인세 12.5%. 제약·정보 기술 기업의 유럽 본부.', []],
  ['taiwan', '대만', '158', 1950.0, '1946년 중미 우호 통상 항해 조약(중화민국)', 'L', [[1950, 25], [2010, 17], [2018, 20]], 0.7, 0.5,
    ['electronics', 'fab', 'phone', 'garment'], [], '1960년대 전자 조립, 1987년 파운드리의 나라.', []],
  ['israel', '이스라엘', '376', 1951.65, '1951년 미국·이스라엘 우호 통상 항해 조약', 'H', [[1951, 40], [2018, 23]], 0.8, 0.3,
    ['fab', 'internet', 'pharma', 'defense'], [], '1974년 인텔 하이파 연구소. 기술 창업 국가.', []],
  ['vietnam', '베트남', '704', 1995.55, '1995년 수교, 2001년 미·베트남 무역 협정', 'L', [[1995, 32], [2009, 25], [2016, 20]], 0.9, 0.6,
    ['garment', 'sundries', 'electronics', 'phone'], ['oilgas'], '1975년 전쟁이 끝나고 20년 뒤 수교. 2010년대 생산 기지 이전.', []],
  ['poland', '폴란드', '616', 1919.2, '1919년 독립 승인', 'U', [[1919, 10], [1990, 40], [2004, 19]], 0.6, 0.6,
    ['electronics', 'auto', 'battery', 'defense', 'retail'], [], '1989년 체제 전환 뒤 유럽 생산 기지.', [[1939.7, 1990.0]]]
];
OVERSEAS.length = 0;
OV_LIST.forEach(([id, n, iso, from, treaty, tier, tax, risk, mkt, types, res, desc, closed]) => {
  const T = OV_TIER[tier];
  OVERSEAS.push({id, n, iso, from, treaty, tier, wage: T.wage, cost: T.cost, tax, risk, mkt, types, res, desc, closed: closed || []});
});
OVERSEAS.sort((a, b) => a.from - b.from);
// 그 해에 투자·가동할 수 있는가(조약 뒤, 닫힌 기간 밖)
function ovOpen(o, yf) { return yf >= o.from && !(o.closed || []).some(([a, b]) => yf >= a && yf < b); }
function ovClosedNow(o, yf) { return (o.closed || []).find(([a, b]) => yf >= a && yf < b) || null; }
