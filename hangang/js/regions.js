'use strict';
/* 한강의 기적 — 지역 특성(시군구). 실제 지정·정책을 바탕으로 업종별 처리량·건설비·임금·연구에 강한 효과를 준다.
   tp: {업종 id | 'c:성격' | 'mfg'(제조업) | '*': 처리량 가산}, capex: {같은 키: 건설비 가산}, wage: 임금 가산, rnd: 본사가 있으면 연구 효율 가산.
   지정 연도·대상 지역은 실제를 따르되(일부 근사), 효과 수치는 게임용이다. */
const RT = (n, d, from, to, units, fx) => ({n, d, from, to, units, fx});
const UNITS_CAPITAL = UIDS.filter(u => /^k(11|23|31)/.test(u)); // 서울·인천·경기
const GREENBELT = ['k31101', 'k31110', 'k31180', 'k31130', 'k31170', 'k31150', 'k31120', 'k31030', 'k31060', 'k31040'].filter(u => U[u]); // 서울 둘레(근사)
const COUNTIES = UIDS.filter(u => /군(\(|$)/.test(U[u].n));
const REGION_TRAITS = [
  // 규제
  RT('수도권 과밀 억제', '수도권정비계획법(1982): 수도권에 공장을 새로 짓기 어렵다. 1994년 공장 총량제로 더 엄격.', 1982, 2027, UNITS_CAPITAL, {capex: {mfg: 0.2}}),
  RT('공장 총량제', '수도권 공장 건축 면적 총량 규제(1994~).', 1994, 2027, UNITS_CAPITAL, {capex: {mfg: 0.15}}),
  RT('개발 제한 구역', '그린벨트(1971): 서울 둘레 녹지를 묶어 땅값은 싸지만 공장 짓기가 까다롭다.', 1971, 2027, GREENBELT, {capex: {'*': 0.25}}),
  RT('접경 지역', '군사 시설 보호 구역: 땅값은 싸지만 개발 제한과 안보 위험이 있다.', 1960, 2027, ['k31200', 'k31350', 'k32360', 'k32370', 'k32380', 'k32390', 'k32400', 'k31230', 'k23310', 'k23320'], {capex: {'*': -0.15}, tp: {'*': -0.05}}),
  // 산업 클러스터(실제 집적지)
  RT('전자 산업 클러스터', '구미 국가 산업 단지(1969~): 전자·통신 기기 집적지.', 1971, 2027, ['k37050'], {tp: {electronics: 0.15, phone: 0.15, display: 0.12}}),
  RT('기계 산업 클러스터', '창원 국가 산업 단지(1974~): 기계·방산 집적지.', 1976, 2027, ['k38111', 'k38112'], {tp: {machinery: 0.15, defense: 0.15, auto: 0.06}}),
  RT('중화학 클러스터', '울산 미포·온산 국가 산업 단지: 자동차·조선·석유화학.', 1968, 2027, ['k26020', 'k26030', 'k26040', 'k26310'].filter(u => U[u]), {tp: {auto: 0.12, shipyard: 0.12, petrochem: 0.12, refinery: 0.12}}),
  RT('철강 클러스터', '포항(1973)·광양(1987) 제철 단지.', 1973, 2027, ['k37011', 'k36060'], {tp: {steel: 0.15, machinery: 0.04}}),
  RT('석유화학 클러스터', '여수 석유화학 단지(1974~)·대산(1989~).', 1976, 2027, ['k36020', 'k34050'], {tp: {petrochem: 0.15, refinery: 0.1}}),
  RT('조선 클러스터', '거제·통영·진해 조선소 집적지.', 1974, 2027, ['k38090', 'k38050', 'k38115'], {tp: {shipyard: 0.15}}),
  RT('반도체 벨트', '기흥·화성·이천·평택·용인 반도체 집적지.', 1984, 2027, ['k31192', 'k31240', 'k31210', 'k31070', 'k31191'], {tp: {fab: 0.15}}),
  RT('디스플레이 클러스터', '파주 LCD 단지(2006~)·아산 탕정(2004~).', 2004, 2027, ['k31200', 'k34040'].filter(u => U[u]), {tp: {display: 0.15}}),
  RT('이차 전지 클러스터', '오창·청주 배터리 단지(2011~).', 2011, 2027, ['k33310', 'k33012'], {tp: {battery: 0.15}}),
  RT('바이오 클러스터', '송도 바이오(2008~)·오송 생명 과학 단지.', 2008, 2027, ['k23040', 'k33310'], {tp: {pharma: 0.15}}),
  RT('정보 기술 클러스터', '판교 테크노밸리(2012~)·구로 디지털 단지(2000~).', 2000, 2027, ['k31023', 'k11170', 'k11180'], {tp: {internet: 0.15, content: 0.1, phone: 0.05}}),
  RT('금융 중심지', '여의도·강남 금융가, 부산 문현 금융 단지(2014~).', 1979, 2027, ['k11190', 'k11230', 'k21050'], {tp: {finance: 0.15}}),
  RT('항만 물류 중심지', '부산항·인천항·광양항 물류.', 1960, 2027, ['k21010', 'k21030', 'k23010', 'k36060'], {tp: {shipping: 0.12}}),
  // 연구·교육
  RT('대덕 연구 단지', '대덕 연구 단지(1973~): 정부 출연 연구소·카이스트.', 1978, 2027, ['k25040'], {tp: {'c:high': 0.1}, rnd: 0.25}),
  RT('대학 도시', '대학이 모여 전문·기술 인력이 많다.', 1960, 2027, ['k11210', 'k11080', 'k11130', 'k11060', 'k22050', 'k24040', 'k21110', 'k37100', 'k31011'], {tp: {'c:high': 0.06, 'c:srv': 0.04}, rnd: 0.1}),
  RT('포스텍·연구 중심', '포항공대(1986)와 방사광 가속기.', 1986, 2027, ['k37011'], {tp: {'c:high': 0.06}, rnd: 0.1}),
  // 국가 균형 발전
  RT('경제 자유 구역', '인천·부산진해·광양만(2003), 대구경북·황해·새만금(2008) 경제 자유 구역: 세제·규제 혜택.', 2003, 2027, ['k23040', 'k23010', 'k23080', 'k21120', 'k38115', 'k36060', 'k36020', 'k36030', 'k38360', 'k35020', 'k31070'], {capex: {'*': -0.1}, tp: {'*': 0.05}}),
  RT('혁신 도시', '공공 기관 지방 이전(2007~2015): 서비스업 수요가 생긴다.', 2010, 2027, ['k36040', 'k38030', 'k37030', 'k32020', 'k33350', 'k33370', 'k35310', 'k26010', 'k21070', 'k21040', 'k22020', 'k39020'], {tp: {'c:srv': 0.08}, capex: {'*': -0.05}}),
  RT('행정 중심 복합 도시', '세종시(2012~): 정부 부처가 옮겨 왔다.', 2012, 2027, ['k29010'], {tp: {'c:srv': 0.1}}),
  RT('산업 위기 대응 지역', '조선·자동차 구조 조정 지역 지정(2018~2024): 지원금과 싼 일손.', 2018, 2024.5, ['k35020', 'k38090', 'k38050', 'k38340', 'k38115', 'k26030', 'k36010', 'k36410', 'k36400'], {capex: {'*': -0.2}, wage: -0.08}),
  RT('인구 감소 지역', '인구 감소 지역(2021 지정): 일손이 귀하지만 정부 지원이 많다.', 2021, 2027, COUNTIES, {capex: {'*': -0.15}, tp: {'c:light': -0.03, 'c:heavy': -0.03}}),
  RT('곡창 지대', '넓은 들(김제·나주·해남·당진 등): 식품 가공 원료가 가깝다.', 1960, 2027, ['k35060', 'k36040', 'k36400', 'k34080', 'k31210'].filter(u => U[u]), {tp: {food: 0.1}})
];
const RT_CACHE = {y: null, m: {}};
function regionTraits(u, yf) {
  const y = Math.floor(yf);
  if (RT_CACHE.y !== y) { RT_CACHE.y = y; RT_CACHE.m = {}; }
  if (RT_CACHE.m[u]) return RT_CACHE.m[u];
  const out = REGION_TRAITS.filter(T => yf >= T.from && yf < T.to && T.units.includes(u));
  if (typeof TOUR_SPOTS !== 'undefined' && TOUR_SPOTS.includes(u)) out.push({n: '관광지', d: '관광객이 몰리는 곳: 호텔 처리량 +15%.', fx: {}});
  if (typeof AIRPORTS !== 'undefined' && AIRPORTS[u] && yf >= AIRPORTS[u]) out.push({n: '공항', d: '항공사를 지을 수 있다.', fx: {}});
  RT_CACHE.m[u] = out;
  return out;
}
function rtKeyMatch(k, t, cat) { return k === '*' || k === t || k === 'c:' + cat || (k === 'mfg' && cat !== 'srv'); }
function rtSum(u, t, yf, field) {
  if (!u) return 0;
  const cat = GD[BT[t].g].c; let v = 0;
  regionTraits(u, yf).forEach(T => { const o = T.fx[field]; if (o) for (const k in o) if (rtKeyMatch(k, t, cat)) v += o[k]; });
  return v;
}
function traitTp(r, t, yf) { return DG[r] ? rtSum(DG[r].u, t, yf, 'tp') : 0; }
function traitCapex(r, t, yf) { return DG[r] ? rtSum(DG[r].u, t, yf, 'capex') : 0; }
function traitWage(r, yf) { if (!DG[r]) return 0; let v = 0; regionTraits(DG[r].u, yf).forEach(T => { v += T.fx.wage || 0; }); return v; }
function traitRnd(r, yf) { if (!DG[r]) return 0; let v = 0; regionTraits(DG[r].u, yf).forEach(T => { v += T.fx.rnd || 0; }); return v; }
function traitDesc(T) { // 화면 표시용 요약
  const f = T.fx, parts = [], nm = k => k === '*' ? '전 업종' : k === 'mfg' ? '제조업' : k.startsWith('c:') ? ({light: '경공업', heavy: '중화학', high: '첨단', srv: '서비스', raw: '원자재'})[k.slice(2)] : (BT[k] ? BT[k].n : k);
  for (const k in f.tp || {}) parts.push(`${nm(k)} 처리량 ${f.tp[k] > 0 ? '+' : ''}${Math.round(f.tp[k] * 100)}%`);
  for (const k in f.capex || {}) parts.push(`${nm(k)} 건설비 ${f.capex[k] > 0 ? '+' : ''}${Math.round(f.capex[k] * 100)}%`);
  if (f.wage) parts.push(`임금 ${Math.round(f.wage * 100)}%`);
  if (f.rnd) parts.push(`본사 연구 효율 +${Math.round(f.rnd * 100)}%`);
  return parts.join(', ');
}
