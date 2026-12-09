'use strict';
/* 한강의 기적 — 자원·보조 생산 방식·기술 확장(data.js 다음, sim.js 앞에 읽는다)
   ① 자원 상품: 원면·원목·LNG·비철·희소 금속(수입, 세계 가격 근사). 생산 방식의 "기타 원료" 일부를 이 상품으로 바꿔 실제로 사고판다.
   ② 보조 생산 방식(빅토리아 3의 생산 방식 그룹): 계열사(업종)마다 동력·물류·자동화를 고른다. 고른 방식은 상품을 소비하고
      처리량·인원·수출 가격을 바꾼다. 업종의 주 생산 방식(공장 칸)과 별개다.
   ③ 기술: 분야별 기술 트리. 보조 생산 방식과 업종별 처리량·가격 보너스를 연다. */

/* ── ① 자원 상품 ───────────────────────────── */
GOODS.splice(4, 0,
  {id: 'cotton', n: '원면', c: 'raw', p0: 30, importOnly: 1,
    wp: [[1960, 1], [1972, 1], [1973, 1.6], [1975, 1.1], [1980, 1.3], [1985, 0.8], [1995, 1.3], [2001, 0.7], [2008, 0.9], [2011, 1.9], [2012, 1.1], [2020, 0.9], [2022, 1.4], [2026, 1]]},
  {id: 'logs', n: '원목', c: 'raw', p0: 15, importOnly: 1,
    wp: [[1960, 1], [1973, 1.4], [1980, 1.3], [1993, 1.6], [2000, 1.1], [2008, 1.2], [2021, 1.4], [2026, 1.2]]},
  {id: 'lng', n: 'LNG', c: 'raw', p0: 35, importOnly: 1,
    wp: [[1960, 1], [1986, 1], [1990, 1.1], [2000, 1.1], [2008, 2.2], [2012, 2.6], [2016, 1.2], [2021, 2.8], [2022, 4.5], [2023, 2], [2026, 1.6]]},
  {id: 'metals', n: '비철·희소 금속', c: 'raw', p0: 40, importOnly: 1,
    wp: [[1960, 1], [1974, 1.4], [1980, 1.6], [1985, 1], [2000, 0.9], [2006, 2.2], [2008, 2.6], [2009, 1.6], [2011, 2.8], [2015, 1.5], [2018, 2.4], [2021, 2.6], [2022, 3.5], [2023, 1.8], [2026, 1.7]]}
);
// 생산 방식의 기타 원료(raw) 일부를 실제 자원으로: [업종, 생산 방식 번호, 자원, 비율]
[['spinning', 0, 'cotton', 0.32], ['spinning', 1, 'cotton', 0.3],
  ['plywood', 0, 'logs', 0.38], ['plywood', 1, 'logs', 0.36], ['plywood', 2, 'logs', 0.26],
  ['battery', 0, 'metals', 0.22], ['battery', 1, 'metals', 0.22], ['battery', 2, 'metals', 0.24],
  ['electronics', 3, 'metals', 0.04], ['fab', 4, 'metals', 0.03], ['fab', 5, 'metals', 0.03], ['phone', 3, 'metals', 0.03],
  ['steel', 0, 'metals', 0.04], ['machinery', 1, 'metals', 0.03]
].forEach(([t, i, g, v]) => {
  const B = BTYPES.find(b => b.id === t); if (!B || !B.pm[i]) return;
  const pm = B.pm[i]; pm.inp = Object.assign({}, pm.inp); pm.inp[g] = (pm.inp[g] || 0) + v; pm.raw = Math.max(0.02, pm.raw - v);
});

/* ── ② 보조 생산 방식 ───────────────────────────
   inp: 공장 매출 대비 투입 비율(그 해 기준 가격으로 물량 환산). tp: 처리량, wk: 인원 배율, xp: 수출 가격, cats: 쓸 수 있는 업종 성격 */
const SPM = {
  en: {n: '동력', cats: ['light', 'heavy', 'high', 'raw'], opts: [
    {id: 'coal', n: '석탄 보일러', y: 1955, inp: {coal: 0.03}, tp: 0, d: '값싸지만 효율이 낮다'},
    {id: 'oil', n: '중유 보일러', y: 1965, inp: {fuel: 0.03}, tp: 0.03, d: '처리량 +3%(원유값을 탄다)'},
    {id: 'elec', n: '전력화', y: 1972, inp: {power: 0.035}, tp: 0.05, d: '처리량 +5%'},
    {id: 'cogen', n: 'LNG 열병합', y: 1987, tech: 'cogen', inp: {lng: 0.025, power: 0.01}, tp: 0.07, d: '처리량 +7%(LNG값을 탄다)'},
    {id: 'renew', n: '재생 에너지(RE100)', y: 2015, tech: 're100', inp: {power: 0.035, machinery: 0.008}, tp: 0.07, xp: 0.02, d: '처리량 +7%, 수출 가격 +2%(친환경 인증)'}]},
  lg: {n: '물류·유통', cats: ['light', 'heavy', 'high', 'srv', 'raw'], opts: [
    {id: 'self', n: '자체 운반', y: 1955, inp: {}, tp: 0, d: '추가 비용 없음'},
    {id: 'truck', n: '화물 트럭', y: 1968, inp: {cars: 0.01, fuel: 0.01}, tp: 0.04, d: '처리량 +4%(고속도로 시대)'},
    {id: 'container', n: '컨테이너 물류', y: 1978, tech: 'container', inp: {shipping: 0.02, fuel: 0.005}, tp: 0.06, xp: 0.02, d: '처리량 +6%, 수출 가격 +2%'},
    {id: 'scm', n: '공급망 관리(SCM)', y: 1997, tech: 'scm', inp: {shipping: 0.02, internet: 0.006, electronics: 0.004}, tp: 0.08, xp: 0.03, d: '처리량 +8%, 수출 가격 +3%'},
    {id: 'smartlog', n: '스마트 물류', y: 2015, tech: 'smartlog', inp: {shipping: 0.015, internet: 0.01, chips: 0.005}, tp: 0.1, xp: 0.04, d: '처리량 +10%, 수출 가격 +4%'}]},
  au: {n: '자동화', cats: ['light', 'heavy', 'high', 'raw', 'srv'], opts: [
    {id: 'manual', n: '수작업', y: 1955, inp: {}, wk: 1, d: '사람이 한다'},
    {id: 'mech', n: '기계화', y: 1966, tech: 'mech', inp: {machinery: 0.02}, wk: 0.85, d: '인원 −15%'},
    {id: 'pa', n: '공정 자동화', y: 1980, tech: 'auto', inp: {machinery: 0.025, electronics: 0.01}, wk: 0.7, d: '인원 −30%'},
    {id: 'robot', n: '산업용 로봇', y: 1992, tech: 'robot', inp: {machinery: 0.03, chips: 0.01}, wk: 0.55, d: '인원 −45%'},
    {id: 'smartf', n: '스마트 공장·AI', y: 2016, tech: 'smartfac', inp: {machinery: 0.02, chips: 0.015, internet: 0.01}, wk: 0.45, d: '인원 −55%'}]}
};
const SPM_KEYS = ['en', 'lg', 'au'];

/* ── ③ 기술 확장 ───────────────────────────── 분야: f */
const TECH_FIELDS = {proc: '생산 공정', mat: '소재·화학', elec: '전자·반도체', mech: '기계·조선·자동차', energy: '에너지·자원', dist: '물류·유통', ict: '정보 통신', bio: '바이오', mgmt: '경영'};
TECHS.push(
  // 생산 공정(보조 생산 방식)
  {id: 'mech', f: 'proc', n: '기계화 설비', y: 1964, cost: 40, ai: 1968, d: '자동화 "기계화"(인원 −15%)'},
  {id: 'robot', f: 'proc', n: '산업용 로봇', y: 1988, cost: 3500, ai: 1993, d: '자동화 "산업용 로봇"(인원 −45%)', req: 'auto'},
  {id: 'smartfac', f: 'proc', n: '스마트 공장·AI', y: 2014, cost: 15000, ai: 2018, d: '자동화 "스마트 공장·AI"(인원 −55%)', req: 'robot'},
  {id: 'sixsigma', f: 'proc', n: '6시그마 품질 경영', y: 1995, cost: 1500, ai: 1999, d: '모든 제조업 처리량 +3%', fx: {mfgTp: 0.03}, req: 'qc'},
  {id: 'cnc', f: 'mech', n: 'CNC 공작 기계', y: 1978, cost: 900, ai: 1983, d: '기계 공장 처리량 +8%', fx: {tp_machinery: 0.08}},
  // 소재·화학
  {id: 'pvc', f: 'mat', n: 'PVC·플라스틱 가공', y: 1966, cost: 60, ai: 1970, d: '잡화 공장 처리량 +8%', fx: {tp_sundries: 0.08}},
  {id: 'engplastic', f: 'mat', n: '엔지니어링 플라스틱', y: 1988, cost: 2500, ai: 1993, d: '석유화학 처리량 +6%', fx: {tp_petrochem: 0.06}},
  {id: 'carbon', f: 'mat', n: '탄소 섬유', y: 2005, cost: 6000, ai: 2012, d: '방직 공장 처리량 +10%', fx: {tp_spinning: 0.1}, req: 'synth'},
  {id: 'cathode', f: 'mat', n: '양극재·소재 내재화', y: 2015, cost: 12000, ai: 2019, d: '배터리 공장 처리량 +8%', fx: {tp_battery: 0.08}, req: 'evcell'},
  {id: 'hydrogen', f: 'energy', n: '수소 경제', y: 2018, cost: 9000, ai: 2022, d: '에너지 비용 −6%, 자동차 처리량 +3%', fx: {energyCost: -0.06, tp_auto: 0.03}},
  // 전자·반도체
  {id: 'semiasm', f: 'elec', n: '반도체 조립 기술', y: 1965, cost: 80, ai: 1968, d: '반도체 공장 처리량 +8%', fx: {tp_fab: 0.08}},
  {id: 'euv', f: 'elec', n: 'EUV 미세 공정', y: 2017, cost: 50000, ai: 2020, d: '반도체 공장 처리량 +10%', fx: {tp_fab: 0.1}, req: 'gdram'},
  {id: 'foundry', f: 'elec', n: '파운드리(위탁 생산)', y: 2005, cost: 20000, ai: 2010, d: '반도체 공장 처리량 +6%, 반도체 가격 +3%', fx: {tp_fab: 0.06, px_chips: 0.03}, req: 'mdram'},
  {id: 'qd', f: 'elec', n: '퀀텀닷·마이크로 LED', y: 2014, cost: 15000, ai: 2018, d: '디스플레이 가격 +6%', fx: {px_displays: 0.06}, req: 'oled'},
  {id: 'foldable', f: 'elec', n: '폴더블 폰', y: 2017, cost: 20000, ai: 2019, d: '휴대폰 가격 +8%', fx: {px_phones: 0.08}, req: 'smart'},
  {id: 'ssd', f: 'elec', n: '낸드 플래시·SSD', y: 2002, cost: 12000, ai: 2006, d: '반도체 가격 +4%', fx: {px_chips: 0.04}, req: 'mdram'},
  // 기계·조선·자동차
  {id: 'plant', f: 'mech', n: '플랜트 엔지니어링', y: 1975, cost: 600, ai: 1979, d: '건설 처리량 +6%, 해외 수주 이익 유리', fx: {tp_construction: 0.06}},
  {id: 'dieselengine', f: 'mech', n: '선박 엔진', y: 1979, cost: 1500, ai: 1984, d: '조선소 처리량 +6%', fx: {tp_shipyard: 0.06}, req: 'heavy'},
  {id: 'hybrid', f: 'mech', n: '하이브리드 차량', y: 2005, cost: 15000, ai: 2009, d: '자동차 가격 +5%', fx: {px_cars: 0.05}, req: 'engine'},
  {id: 'adas', f: 'mech', n: '자율 주행', y: 2018, cost: 30000, ai: 2023, d: '자동차 가격 +6%', fx: {px_cars: 0.06}, req: 'ev'},
  {id: 'k9', f: 'mech', n: '자주포·전차 국산화', y: 1990, cost: 4000, ai: 1998, d: '방산 공장 처리량 +8%', fx: {tp_defense: 0.08}},
  {id: 'kf21', f: 'mech', n: '초음속 전투기', y: 2015, cost: 40000, ai: 2021, d: '방산 가격 +8%', fx: {px_arms: 0.08}, req: 'aero'},
  {id: 'mro', f: 'mech', n: '항공기 정비(MRO)', y: 1985, cost: 1500, ai: 1990, d: '항공사 처리량 +6%', fx: {tp_airline: 0.06}},
  // 에너지·자원
  {id: 'cogen', f: 'energy', n: 'LNG 열병합 발전', y: 1986, cost: 1200, ai: 1990, d: '동력 "LNG 열병합"(처리량 +7%)'},
  {id: 're100', f: 'energy', n: '재생 에너지 조달', y: 2013, cost: 6000, ai: 2019, d: '동력 "재생 에너지"(처리량 +7%, 수출 가격 +2%)', req: 'cogen'},
  {id: 'nuclearcon', f: 'energy', n: '원전 시공', y: 1985, cost: 3000, ai: 1990, d: '건설 처리량 +5%', fx: {tp_construction: 0.05}, req: 'plant'},
  {id: 'explore', f: 'energy', n: '해외 자원 탐사', y: 1976, cost: 800, ai: 1980, d: '해외 자원 개발 사업 효율 +10%', fx: {resTp: 0.1}},
  {id: 'deepsea', f: 'energy', n: '심해 시추·해양 플랜트', y: 2005, cost: 12000, ai: 2010, d: '해외 자원 개발 효율 +10%, 조선소 처리량 +4%', fx: {resTp: 0.1, tp_shipyard: 0.04}, req: 'explore'},
  // 물류·유통
  {id: 'container', f: 'dist', n: '컨테이너 물류', y: 1976, cost: 300, ai: 1980, d: '물류 "컨테이너 물류"(처리량 +6%, 수출 가격 +2%)'},
  {id: 'scm', f: 'dist', n: '공급망 관리(SCM)', y: 1995, cost: 2500, ai: 1999, d: '물류 "SCM"(처리량 +8%, 수출 가격 +3%)', req: 'container'},
  {id: 'smartlog', f: 'dist', n: '스마트 물류', y: 2013, cost: 9000, ai: 2017, d: '물류 "스마트 물류"(처리량 +10%, 수출 가격 +4%)', req: 'scm'},
  {id: 'pos', f: 'dist', n: 'POS·바코드', y: 1987, cost: 600, ai: 1991, d: '유통 처리량 +6%', fx: {tp_retail: 0.06}},
  {id: 'cvs', f: 'dist', n: '편의점 체인', y: 1989, cost: 900, ai: 1993, d: '유통 가격 +4%', fx: {px_retail: 0.04}, req: 'pos'},
  {id: 'coldchain', f: 'dist', n: '콜드 체인', y: 1998, cost: 1200, ai: 2003, d: '식품 처리량 +6%', fx: {tp_food: 0.06}},
  // 정보 통신
  {id: 'erp', f: 'ict', n: 'ERP 전사 자원 관리', y: 1995, cost: 1500, ai: 1999, d: '본사 비용 −10%', fx: {overhead: -0.1}},
  {id: 'cloud', f: 'ict', n: '클라우드', y: 2010, cost: 6000, ai: 2014, d: '인터넷 처리량 +8%', fx: {tp_internet: 0.08}, req: 'portal'},
  {id: 'g5', f: 'ict', n: '5G 이동 통신', y: 2016, cost: 15000, ai: 2019, d: '통신 처리량 +8%', fx: {tp_telecom: 0.08}, req: 'cdma'},
  {id: 'fintech', f: 'ict', n: '핀테크', y: 2014, cost: 4000, ai: 2017, d: '금융 처리량 +8%', fx: {tp_finance: 0.08}},
  {id: 'dx', f: 'ict', n: '디지털 전환', y: 2017, cost: 8000, ai: 2021, d: '본사 비용 −8%, 모든 제조업 처리량 +2%', fx: {overhead: -0.08, mfgTp: 0.02}, req: 'erp'},
  // 바이오
  {id: 'vaccine', f: 'bio', n: '백신 생산', y: 2008, cost: 6000, ai: 2012, d: '제약 가격 +5%', fx: {px_pharma: 0.05}},
  {id: 'cdmo', f: 'bio', n: '바이오 위탁 개발·생산', y: 2014, cost: 15000, ai: 2018, d: '제약 처리량 +8%', fx: {tp_pharma: 0.08}, req: 'bio'},
  {id: 'mrna', f: 'bio', n: 'mRNA·차세대 신약', y: 2020, cost: 25000, ai: 2024, d: '제약 가격 +8%', fx: {px_pharma: 0.08}, req: 'cdmo'},
  // 경영
  {id: 'globalhr', f: 'mgmt', n: '글로벌 인재 경영', y: 1993, cost: 1200, ai: 1997, d: '해외 거점 건설비 −10%', fx: {overseasCost: -0.1}},
  {id: 'hallyu', f: 'mgmt', n: '한류 마케팅', y: 2005, cost: 2500, ai: 2010, d: '소비재 수출 가격 +3%', fx: {exportP: 0.03}, req: 'expmkt'}
);
// 기존 기술 분야
(function () { const F = {qc: 'proc', expmkt: 'mgmt', tv: 'elec', synth: 'mat', heavy: 'mech', owncar: 'mech', colortv: 'elec', vlcc: 'mech', mem: 'elec', engine: 'mech', auto: 'proc', mdram: 'elec', brand: 'mgmt',
  cdma: 'ict', tft: 'elec', portal: 'ict', gdram: 'elec', lng: 'mech', oled: 'elec', evcell: 'energy', kfood: 'dist', smart: 'elec', bio: 'bio', kcontent: 'ict', hbm: 'elec', ev: 'mech', ecoship: 'mech', aiplat: 'ict', esg: 'mgmt', aero: 'mech'};
  TECHS.forEach(T => { if (!T.f) T.f = F[T.id] || 'mgmt'; });
  const auto = TECHS.find(T => T.id === 'auto'); if (auto) { auto.d = '모든 제조업 처리량 +6%, 자동화 "공정 자동화"(인원 −30%)'; auto.req = 'mech'; }
  TECHS.sort((a, b) => a.y - b.y);
})();

/* ── ④ 해외 투자국: 실제 투자 협정 서명 뒤에만 진출 ─────────────
   from = max(1968년 해외 투자 허가제 시작, 투자 보장 협정(BIT) 또는 투자 조항이 있는 협정의 서명일). 출처: UNCTAD IIA Navigator(tools/hangang_treaties.tsv).
   미국과는 BIT가 없어 한미 FTA 서명(2007년 6월)부터, 호주·캐나다도 FTA 서명(2014년)부터다.
   tier: H 선진국 · M 중진국 · U 중상위 · L 저소득(인건비·건설비 근사). res: 해외 자원 개발 업종. iso: 세계 지도 국가 번호 */
const OV_TIER = {
  H: {wage: [[1960, 8], [1970, 6], [1980, 3.5], [1990, 1.8], [2000, 1.6], [2010, 1.4], [2026, 1.25]], cost: 1.35},
  M: {wage: [[1960, 1.2], [1980, 0.6], [1990, 0.35], [2010, 0.3], [2026, 0.3]], cost: 0.95},
  U: {wage: [[1960, 2], [1980, 1], [1990, 0.6], [2000, 0.45], [2010, 0.4], [2026, 0.38]], cost: 1.05},
  L: {wage: [[1960, 0.8], [1980, 0.35], [1990, 0.12], [2005, 0.12], [2026, 0.18]], cost: 0.85}
};
const OV_LIST = [
  // id, 이름, iso, 협정 서명(연.월), 협정, tier, 세율 표, 위험, 시장, 제조 업종, 자원, 설명
  ['germany', '독일', '276', 1964.08, '한·독 투자 보장 협정(1964, 한국 최초)', 'H', [[1964, 50], [2001, 38], [2008, 30]], 0.3, 1.2, ['auto', 'electronics', 'pharma', 'battery', 'content', 'retail'], [], '유럽 최대 시장. 1964년 한국 첫 투자 협정. 광부·간호사 파견의 나라.'],
  ['netherlands', '네덜란드', '528', 1974.75, '한·네덜란드 투자 보장 협정(1974)', 'H', [[1974, 48], [2007, 25.5]], 0.3, 0.6, ['shipping', 'retail', 'electronics'], [], '유럽 물류의 관문 로테르담.'],
  ['uk', '영국', '826', 1976.17, '한·영 투자 보장 협정(1976)', 'H', [[1976, 52], [1984, 35], [1999, 30], [2011, 26], [2017, 19], [2023, 25]], 0.35, 1.0, ['electronics', 'finance', 'content', 'retail', 'auto'], [], '금융 중심지 런던. 1990년대 가전 공장 진출.'],
  ['france', '프랑스', '250', 1977.92, '한·프 투자 보장 협정(1977)', 'H', [[1977, 50], [1993, 33], [2022, 25]], 0.4, 0.9, ['content', 'retail', 'pharma', 'finance', 'hotel'], [], '명품·문화 시장.'],
  ['srilanka', '스리랑카', '144', 1980.17, '한·스리랑카 투자 보장 협정(1980)', 'L', [[1980, 40], [2010, 28]], 1.2, 0.3, ['garment'], [], '봉제 하청 기지.'],
  ['bangladesh', '방글라데시', '050', 1986.42, '한·방글라데시 투자 보장 협정(1986)', 'L', [[1986, 40], [2020, 30]], 1.3, 0.6, ['garment', 'sundries'], [], '1980년대 봉제 공장 진출(수출 자유 지역).'],
  ['malaysia', '말레이시아', '458', 1988.25, '한·말레이시아 투자 보장 협정(1988)', 'M', [[1988, 35], [2000, 28], [2016, 24]], 0.6, 0.7, ['electronics', 'fab', 'petrochem', 'retail', 'battery'], ['oilgas', 'forestry'], '전자 부품 조립과 석유·가스.'],
  ['pakistan', '파키스탄', '586', 1988.33, '한·파키스탄 투자 보장 협정(1988)', 'L', [[1988, 45], [2019, 29]], 1.5, 0.5, ['garment', 'electronics'], [], '면직물과 가전 조립.'],
  ['europe', '헝가리', '348', 1988.92, '한·헝가리 투자 보장 협정(1988, 동구권 최초)', 'U', [[1988, 40], [1995, 18], [2017, 9]], 0.5, 0.8, ['electronics', 'auto', 'battery', 'display'], [], '동구권 첫 수교국(1989). 2010년대 배터리 공장 집결.'],
  ['thailand', '태국', '764', 1989.17, '한·태국 투자 보장 협정(1989)', 'M', [[1989, 30], [2013, 20]], 0.8, 0.8, ['auto', 'electronics', 'petrochem', 'food'], [], '동남아 자동차 생산 기지.'],
  ['poland', '폴란드', '616', 1989.83, '한·폴란드 투자 보장 협정(1989)', 'U', [[1989, 40], [2004, 19]], 0.6, 0.7, ['electronics', 'battery', 'auto', 'display', 'defense'], [], '유럽 배터리·가전 기지, 2022년 K-방산 최대 고객.'],
  ['russia', '러시아', '643', 1990.92, '한·소 투자 보장 협정(1990)', 'U', [[1990, 35], [2002, 24], [2009, 20]], 1.5, 1.0, ['auto', 'electronics', 'food', 'hotel'], ['oilgas', 'coalov', 'forestry'], '1990년 수교. 자원 부국이지만 정치 위험이 크다(2022년 제재).'],
  ['indonesia', '인도네시아', '360', 1991.08, '한·인도네시아 투자 보장 협정(1991)', 'L', [[1991, 30], [2010, 25], [2022, 22]], 1.2, 0.8, ['plywood', 'garment', 'sundries', 'steel', 'battery', 'retail'], ['forestry', 'coalov', 'oilgas', 'metalmine'], '원목·석탄·니켈과 2억 인구 시장.'],
  ['turkey', '튀르키예', '792', 1991.33, '한·터키 투자 보장 협정(1991)', 'M', [[1991, 46], [2006, 20], [2023, 25]], 1.1, 0.8, ['auto', 'electronics', 'petrochem'], [], '유럽과 중동 사이의 생산 기지.'],
  ['mongolia', '몽골', '496', 1991.17, '한·몽골 투자 보장 협정(1991)', 'L', [[1991, 30], [2010, 25]], 1.2, 0.2, [], ['coalov', 'metalmine'], '석탄·구리 자원.'],
  ['czech', '체코', '203', 1992.25, '한·체코 투자 보장 협정(1992)', 'U', [[1992, 40], [2010, 19], [2024, 21]], 0.5, 0.5, ['auto', 'electronics'], [], '2008년 자동차 공장.'],
  ['uzbek', '우즈베키스탄', '860', 1992.42, '한·우즈베키스탄 투자 보장 협정(1992)', 'L', [[1992, 35], [2019, 15]], 1.3, 0.4, ['auto', 'garment'], ['cottonfarm', 'oilgas'], '1996년 자동차 공장, 면화와 가스.'],
  ['china', '중국', '156', 1992.67, '한·중 투자 보장 협정(1992년 9월, 수교 한 달 뒤)', 'L', [[1992, 15], [2008, 25]], 1.0, 1.5, ['garment', 'sundries', 'electronics', 'auto', 'fab', 'display', 'phone', 'battery', 'petrochem', 'steel', 'retail', 'hotel'], ['coalov'], '값싼 노동력과 거대한 시장. 2017년 사드 갈등.'],
  ['vietnam', '베트남', '704', 1993.33, '한·베트남 투자 보장 협정(1993)', 'L', [[1993, 25], [2009, 10]], 0.9, 0.8, ['garment', 'sundries', 'electronics', 'phone', 'display', 'shipyard', 'retail'], ['oilgas'], '2008년 이후 휴대폰·전자 생산 기지. 15-1 광구 원유(1998).'],
  ['peru', '페루', '604', 1993.42, '한·페루 투자 보장 협정(1993)', 'U', [[1993, 30], [2015, 29.5]], 1.0, 0.4, [], ['metalmine', 'oilgas'], '구리·아연과 카미시아 LNG.'],
  ['spain', '스페인', '724', 1994.0, '한·스페인 투자 보장 협정(1994)', 'H', [[1994, 35], [2016, 25]], 0.5, 0.7, ['auto', 'retail', 'hotel'], [], '남유럽 시장.'],
  ['philippines', '필리핀', '608', 1994.25, '한·필리핀 투자 보장 협정(1994)', 'L', [[1994, 35], [2009, 30], [2021, 25]], 1.1, 0.7, ['electronics', 'shipyard', 'garment', 'food'], ['metalmine'], '수빅 조선소(2006)와 니켈.'],
  ['argentina', '아르헨티나', '032', 1994.33, '한·아르헨티나 투자 보장 협정(1994)', 'U', [[1994, 35], [2018, 30]], 1.6, 0.5, [], ['metalmine'], '리튬 삼각 지대(2018년 염호 인수).'],
  ['southafrica', '남아프리카 공화국', '710', 1995.5, '한·남아공 투자 보장 협정(1995)', 'U', [[1995, 35], [2008, 28], [2023, 27]], 1.1, 0.5, ['electronics', 'auto'], ['coalov', 'metalmine'], '아프리카 최대 경제, 석탄·백금.'],
  ['brazil', '브라질', '076', 1995.67, '한·브라질 투자 보장 협정(1995 서명, 미발효)', 'M', [[1995, 34]], 1.3, 1.0, ['auto', 'electronics', 'steel'], ['iron'], '남미 최대 시장, 철광석. 높은 관세.'],
  ['india', '인도', '356', 1996.08, '한·인도 투자 보장 협정(1996)', 'L', [[1996, 40], [2005, 33], [2019, 25]], 1.1, 1.3, ['auto', 'electronics', 'phone', 'steel', 'retail', 'internet'], [], '1998년 첸나이 자동차 공장. 14억 인구 시장.'],
  ['egypt', '이집트', '818', 1996.17, '한·이집트 투자 보장 협정(1996)', 'L', [[1996, 40], [2005, 20], [2023, 22.5]], 1.3, 0.6, ['electronics', 'garment'], [], '중동·아프리카 가전 기지.'],
  ['kazakh', '카자흐스탄', '398', 1996.17, '한·카자흐스탄 투자 보장 협정(1996)', 'U', [[1996, 30], [2009, 20]], 1.1, 0.5, [], ['oilgas', 'metalmine'], '카스피해 원유와 우라늄·구리.'],
  ['chile', '칠레', '152', 1996.67, '한·칠레 투자 보장 협정(1996), FTA(2004 발효)', 'U', [[1996, 15], [2014, 27]], 0.6, 0.4, ['retail'], ['metalmine'], '구리와 리튬.'],
  ['cambodia', '캄보디아', '116', 1997.08, '한·캄보디아 투자 보장 협정(1997)', 'L', [[1997, 20]], 1.2, 0.3, ['garment', 'sundries'], [], '봉제 공장.'],
  ['nigeria', '나이지리아', '566', 1998.17, '한·나이지리아 투자 보장 협정(1998)', 'L', [[1998, 30]], 2.0, 0.6, ['electronics'], ['oilgas'], '아프리카 최대 산유국.'],
  ['iran', '이란', '364', 1998.75, '한·이란 투자 보장 협정(1998)', 'U', [[1998, 25]], 2.0, 0.6, ['auto', 'electronics'], ['oilgas'], '가스전 플랜트. 경제 제재 위험이 크다.'],
  ['qatar', '카타르', '634', 1999.25, '한·카타르 투자 보장 협정(1999)', 'H', [[1999, 35], [2010, 10]], 0.5, 0.3, [], ['gasfield'], '세계 최대 LNG 수출국(1999년 한국 첫 도입).'],
  ['mexico', '멕시코', '484', 2000.83, '한·멕시코 투자 보장 협정(2000)', 'M', [[2000, 35], [2005, 30]], 1.0, 0.9, ['electronics', 'auto', 'steel', 'battery'], ['metalmine'], '북미 시장으로 가는 길목(가전·자동차).'],
  ['japan', '일본', '392', 2002.17, '한·일 투자 협정(2002)', 'H', [[2002, 30], [2012, 25.5], [2018, 23.2]], 0.3, 1.3, ['electronics', 'content', 'retail', 'internet', 'food', 'finance'], [], '가깝지만 까다로운 시장.'],
  ['saudi', '사우디아라비아', '682', 2002.25, '한·사우디 투자 보장 협정(2002)', 'H', [[2002, 45], [2004, 20]], 0.8, 0.8, ['petrochem', 'construction'], ['oilgas'], '최대 원유 공급국.'],
  ['uae', '아랍에미리트', '784', 2002.42, '한·UAE 투자 보장 협정(2002)', 'H', [[2002, 0], [2023, 9]], 0.6, 0.6, ['construction', 'retail', 'hotel'], ['oilgas'], '원전 수출(2009)과 원유 광구 참여(2012).'],
  ['oman', '오만', '512', 2003.75, '한·오만 투자 보장 협정(2003)', 'H', [[2003, 12], [2017, 15]], 0.6, 0.2, [], ['gasfield'], 'LNG 장기 공급.'],
  ['slovakia', '슬로바키아', '703', 2005.33, '한·슬로바키아 투자 보장 협정(2005)', 'U', [[2005, 19], [2017, 21]], 0.5, 0.4, ['auto', 'electronics'], [], '2006년 질리나 자동차 공장.'],
  ['libya', '리비아', '434', 2006.67, '한·리비아 투자 보장 협정(2006)', 'U', [[2006, 20]], 2.2, 0.3, ['construction'], ['oilgas'], '대수로 공사의 나라. 2011년 내전.'],
  ['usa', '미국', '840', 2007.42, '한미 FTA 서명(2007년 6월, 투자 장) — 미국과는 BIT가 없다', 'H', [[2007, 35], [2018, 21]], 0.4, 1.6, ['electronics', 'auto', 'fab', 'battery', 'phone', 'pharma', 'internet', 'content', 'retail', 'hotel', 'steel'], ['oilgas'], '시장은 크지만 비싸다. 2022년 이후 보조금(IRA·반도체법).'],
  ['australia', '호주', '036', 2014.25, '한·호주 FTA 서명(2014, 투자 장)', 'H', [[2014, 30]], 0.3, 0.6, ['retail', 'finance'], ['iron', 'coalov', 'gasfield', 'metalmine'], '철광석·석탄·LNG·리튬 자원 부국.'],
  ['myanmar', '미얀마', '104', 2014.42, '한·미얀마 투자 보장 협정(2014)', 'L', [[2014, 25], [2022, 22]], 1.6, 0.4, ['garment', 'sundries'], ['gasfield'], '슈웨 가스전. 2021년 군부 쿠데타.'],
  ['canada', '캐나다', '124', 2014.67, '한·캐나다 FTA 서명(2014, 투자 장)', 'H', [[2014, 26.5]], 0.3, 0.8, ['auto', 'battery'], ['coalov', 'metalmine', 'oilgas'], '자원 부국. 2023년 배터리 공장.']
];
// 이미 진출 업종 목록이 있던 거점(옛 저장 호환)의 인건비 곡선은 유지한다
const OV_OLD = {}; OVERSEAS.forEach(o => { OV_OLD[o.id] = o; });
OVERSEAS.length = 0;
OV_LIST.forEach(([id, n, iso, from, treaty, tier, tax, risk, mkt, types, res, desc]) => {
  const T = OV_TIER[tier], old = OV_OLD[id];
  OVERSEAS.push({id, n, iso, from: Math.max(1968, from), treaty, tier, wage: old ? old.wage : T.wage, cost: old ? old.cost : T.cost, tax, risk, mkt, types, res, desc});
});
OVERSEAS.sort((a, b) => a.from - b.from);

/* ── ⑤ 해외 자원 개발(해외에서만) ───────────────
   생산물은 세계 가격(시장 가격)에 판다 — 원자재 값이 뛰면(석유 파동) 큰돈을 벌고, 떨어지면 손해를 본다. */
BTYPES.push(
  {id: 'oilgas', n: '해외 유전', g: 'crude', m: 30, aff: '자원개발', ovOnly: 1, resdev: 1, pm: [
    {n: '지분 참여', y: 1977, out: 1, inp: {machinery: 0.04}, raw: 0.08, ls: 0.06, pw: 0.01, cap: 40},
    {n: '운영권 개발', y: 1993, tech: 'explore', out: 2.5, inp: {machinery: 0.05, steel: 0.02}, raw: 0.08, ls: 0.05, pw: 0.01, cap: 40},
    {n: '심해·셰일 개발', y: 2008, tech: 'deepsea', out: 5, inp: {machinery: 0.06, steel: 0.02}, raw: 0.08, ls: 0.04, pw: 0.01, cap: 42}]},
  {id: 'gasfield', n: '해외 가스전·LNG', g: 'lng', m: 36, aff: '자원개발', ovOnly: 1, resdev: 1, pm: [
    {n: 'LNG 지분 도입', y: 1986, out: 1, inp: {machinery: 0.04}, raw: 0.08, ls: 0.05, pw: 0.02, cap: 40},
    {n: '가스전 운영', y: 2004, tech: 'explore', out: 2.5, inp: {machinery: 0.05, ships: 0.02}, raw: 0.08, ls: 0.04, pw: 0.02, cap: 40}]},
  {id: 'iron', n: '해외 철광산', g: 'ore', m: 24, aff: '자원개발', ovOnly: 1, resdev: 1, pm: [
    {n: '장기 구매 지분', y: 1976, out: 1, inp: {machinery: 0.05}, raw: 0.1, ls: 0.1, pw: 0.03, cap: 30},
    {n: '광산 직접 개발', y: 1995, tech: 'explore', out: 2.5, inp: {machinery: 0.07}, raw: 0.1, ls: 0.07, pw: 0.03, cap: 30}]},
  {id: 'coalov', n: '해외 탄광', g: 'coal', m: 18, aff: '자원개발', ovOnly: 1, resdev: 1, pm: [
    {n: '노천 탄광 지분', y: 1977, out: 1, inp: {machinery: 0.05}, raw: 0.08, ls: 0.12, pw: 0.03, cap: 22},
    {n: '대형 노천 탄광', y: 1995, out: 2.5, inp: {machinery: 0.07}, raw: 0.08, ls: 0.08, pw: 0.03, cap: 22}]},
  {id: 'metalmine', n: '비철·리튬 광산', g: 'metals', m: 30, aff: '자원개발', ovOnly: 1, resdev: 1, pm: [
    {n: '구리·아연 광산', y: 1985, out: 1, inp: {machinery: 0.06}, raw: 0.1, ls: 0.1, pw: 0.04, cap: 32},
    {n: '니켈·리튬 염호', y: 2010, tech: 'explore', out: 2.5, inp: {machinery: 0.06, petrochem: 0.03}, raw: 0.1, ls: 0.07, pw: 0.04, cap: 34}]},
  {id: 'forestry', n: '해외 조림·벌채', g: 'logs', m: 12, aff: '자원개발', ovOnly: 1, resdev: 1, pm: [
    {n: '원목 벌채', y: 1968, out: 1, inp: {machinery: 0.03}, raw: 0.06, ls: 0.2, pw: 0.01, cap: 14},
    {n: '조림·지속 가능 임업', y: 1995, out: 2, inp: {machinery: 0.04}, raw: 0.06, ls: 0.15, pw: 0.01, cap: 14}]},
  {id: 'cottonfarm', n: '해외 면화 농장', g: 'cotton', m: 12, aff: '자원개발', ovOnly: 1, resdev: 1, pm: [
    {n: '면화 농장·조면', y: 1992, out: 1, inp: {machinery: 0.03, fertilizer: 0.04}, raw: 0.06, ls: 0.22, pw: 0.02, cap: 14}]}
);
// 자원 개발 사업 인가는 정부 관계가 필요하다(해외 자원 개발 촉진법 1978)
// 실제 그룹의 해외 자원 개발 진출(근사): SK 1983 예멘 마리브 유전, 포스코 1981 호주 철광(협정 뒤 2014), LG상사 2000년대 광물, 대우 1980년대 자원
[['hwarang', 1983, 'oilgas'], ['hwarang', 1999, 'gasfield'], ['nuri', 2005, 'metalmine'], ['cheonghae', 1990, 'coalov'], ['daewoo', 1990, 'gasfield'], ['baekdu', 1995, 'oilgas'], ['nuri', 1980, 'forestry']].forEach(([id, y, t]) => {
  const a = AI_GROUPS.find(g => g.id === id); if (a) a.plan.push([y, t]);
});
