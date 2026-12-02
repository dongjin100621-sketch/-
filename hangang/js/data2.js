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
