'use strict';
/* 자본의 대륙 — 지역 특성(도시권). 실제 산업 집적지·제도·정책을 바탕으로 업종별 처리량·건설비·임금·연구에 효과를 준다.
   tp: {업종 id | 'c:성격' | 'mfg'(제조업) | '*': 처리량 가산}, capex: {같은 키: 건설비 가산}, wage: 임금 가산, rnd: 본사가 있으면 연구 효율 가산.
   시기·대상 지역은 실제를 따르되(근사), 효과 수치는 게임용이다. */
const RT = (n, d, from, to, units, fx) => ({n, d, from, to, units: units.filter(u => U[u]), fx});
const unitsOfZones = zs => UIDS.filter(u => zs.includes(U[u].z));
const RTW_STATES = ['tx', 'fl', 'ga', 'nc', 'sc', 'tn', 'al', 'ms', 'va', 'ar', 'la', 'az', 'ne', 'ia', 'nd', 'sd', 'nv', 'ut', 'ks', 'wy']; // 노동권법(1944~1958 무렵 도입한 주, 근사)
const FRONTIER = ZIDS.filter(z => (REGIONS[z].from || 0) >= 1845);
const REGION_TRAITS = [
  // 산업 집적지
  RT('뉴잉글랜드 섬유 공업', '로웰·맨체스터·프로비던스의 수력 방적 공장(1820년대~). 1920년대부터 남부로 옮겨 간다.', 1836, 1930, ['ma-lowell', 'nh-manchester', 'ri-providence', 'ma-newbedford', 'ma-worcester', 'me-portland'], {tp: {spinning: 0.15, garment: 0.08}}),
  RT('남부 섬유 벨트', '캐롤라이나·조지아 피드먼트의 방적 공장(1920년대~1990년대).', 1925, 2000, ['nc-greensboro', 'nc-charlotte', 'sc-greenville', 'ga-columbus', 'nc-winstonsalem'], {tp: {spinning: 0.12, garment: 0.1}}),
  RT('코네티컷강 무기 계곡', '스프링필드 조병창과 하트퍼드·뉴헤이븐의 무기·정밀 기계 공장.', 1836, 1970, ['ma-springfield', 'ct-hartford', 'ct-newhaven', 'ct-bridgeport'], {tp: {defense: 0.15, machinery: 0.1}}),
  RT('철강 벨트', '피츠버그·영스타운·베슬리헴의 제철소(1870년대~1970년대).', 1865, 1980, ['pa-pittsburgh', 'pa-johnstown', 'pa-bethlehem', 'oh-youngstown', 'wv-wheeling', 'al-birmingham'], {tp: {steel: 0.15, machinery: 0.04}}),
  RT('오대호 제철·수운', '메사비 철광석을 오대호로 실어 와 게리·클리블랜드·덜루스에서 녹인다.', 1890, 2027, ['in-gary', 'oh-cleveland', 'mn-duluth', 'oh-toledo', 'ny-buffalo'], {tp: {steel: 0.1, shipping: 0.08}}),
  RT('자동차 도시', '디트로이트·플린트·랜싱의 자동차 공장(1900년대~).', 1903, 2027, ['mi-detroit', 'mi-flint', 'mi-lansing', 'oh-toledo', 'mi-saginaw'], {tp: {auto: 0.15, machinery: 0.05}}),
  RT('고무 도시', '애크런의 타이어 회사들(1870~1980년대).', 1870, 1985, ['oh-akron'], {tp: {sundries: 0.15}}),
  RT('정육·곡물 중심지', '시카고 유니언 가축 수용소(1865~1971)와 캔자스시티·오마하 정육.', 1865, 1975, ['il-chicago', 'mo-kansascity', 'ne-omaha', 'oh-cincinnati'], {tp: {food: 0.15}}),
  RT('대평원 곡창', '밀·옥수수 지대: 식품 가공 원료가 가깝다.', 1870, 2027, unitsOfZones(['ks', 'ne', 'ia', 'nd', 'sd', 'mn']), {tp: {food: 0.08}}),
  RT('애팔래치아 탄전', '웨스트버지니아·켄터키·펜실베이니아 탄광.', 1850, 2027, ['wv-welch', 'ky-pikeville', 'va-wise', 'pa-pottsville', 'pa-scranton', 'wv-charleston'], {tp: {coalmine: 0.12}}),
  RT('클리블랜드·뉴저지 정유', '록펠러의 클리블랜드, 뉴저지 베이온 정유 단지.', 1865, 1960, ['oh-cleveland', 'nj-jerseycity', 'nj-newark', 'pa-philadelphia'], {tp: {refinery: 0.1}}),
  RT('멕시코만 석유화학', '스핀들톱(1901) 뒤 휴스턴 운하·배턴루지·레이크찰스의 정유·석유화학 단지.', 1901, 2027, ['tx-houston', 'tx-beaumont', 'la-batonrouge', 'la-lakecharles', 'tx-corpuschristi', 'tx-galveston'], {tp: {refinery: 0.15, petrochem: 0.15}}),
  RT('남부 캘리포니아 항공우주', '로스앤젤레스·샌디에이고 항공기·미사일 산업(1930년대~).', 1935, 2027, ['ca-losangeles', 'ca-sandiego', 'ca-anaheim', 'ca-riverside'], {tp: {aircraft: 0.12, defense: 0.1}}),
  RT('퓨젓사운드 항공', '시애틀·에버렛 항공기 공장(1916~).', 1916, 2027, ['wa-seattle', 'wa-everett', 'wa-tacoma'], {tp: {aircraft: 0.15}}),
  RT('우주 해안', '케이프커내버럴·헌츠빌·휴스턴의 로켓·우주 개발(1958~).', 1958, 2027, ['fl-capecanaveral', 'al-huntsville', 'tx-houston'], {tp: {aircraft: 0.1, defense: 0.1}, rnd: 0.1}),
  RT('실리콘밸리', '페어차일드(1957)·인텔(1968)에서 시작된 반도체·컴퓨터·인터넷 집적지.', 1957, 2027, ['ca-sanjose', 'ca-sanfrancisco', 'ca-oakland'], {tp: {fab: 0.15, phone: 0.12, internet: 0.2}, rnd: 0.2}),
  RT('128번 도로·켄들 스퀘어', '보스턴 둘레 전자 회사(1950년대~)와 바이오 기업(1990년대~).', 1955, 2027, ['ma-boston'], {tp: {electronics: 0.1, pharma: 0.12, fab: 0.05}, rnd: 0.15}),
  RT('연구 삼각 지대', '롤리·더럼·채플힐 연구 단지(1959~): 제약·정보 기술.', 1959, 2027, ['nc-raleigh', 'nc-durham'], {tp: {pharma: 0.15, internet: 0.06}, rnd: 0.15}),
  RT('실리콘 힐스·사막', '오스틴(1980년대~)과 피닉스(1980년대~) 반도체 공장.', 1980, 2027, ['tx-austin', 'az-phoenix', 'or-portland'], {tp: {fab: 0.12}}),
  RT('할리우드', '영화 제작사들이 로스앤젤레스로 옮겨 왔다(1910년대~).', 1915, 2027, ['ca-losangeles'], {tp: {content: 0.2}}),
  RT('라스베이거스', '네바다주 도박 합법화(1931)와 후버 댐 이후의 휴양 도시.', 1931, 2027, ['nv-lasvegas'], {tp: {hotel: 0.2}}),
  // 금융·항만
  RT('월가', '뉴욕 증권 거래소와 투자 은행들.', 1836, 2027, ['ny-manhattan'], {tp: {finance: 0.2, content: 0.08}}),
  RT('지역 금융 중심지', '보스턴·필라델피아·시카고·샌프란시스코의 은행가.', 1850, 2027, ['ma-boston', 'pa-philadelphia', 'il-chicago', 'ca-sanfrancisco'], {tp: {finance: 0.08}}),
  RT('대서양 관문 항구', '뉴욕·필라델피아·볼티모어·보스턴 항구.', 1836, 2027, ['ny-manhattan', 'ny-brooklyn', 'nj-jerseycity', 'pa-philadelphia', 'md-baltimore', 'ma-boston'], {tp: {shipping: 0.12}}),
  RT('미시시피강 관문', '뉴올리언스·세인트루이스·멤피스의 강 항구와 면화 거래.', 1836, 2027, ['la-neworleans', 'mo-stlouis', 'tn-memphis'], {tp: {shipping: 0.1, retail: 0.05}}),
  RT('태평양 관문 항구', '로스앤젤레스·롱비치·오클랜드·시애틀 컨테이너항.', 1960, 2027, ['ca-losangeles', 'ca-oakland', 'wa-seattle', 'wa-tacoma'], {tp: {shipping: 0.12}}),
  // 제도·정책
  RT('연방 수도권', '연방 정부와 국방 계약.', 1836, 2027, ['dc-washington', 'md-bethesda', 'va-fairfax'], {tp: {'c:srv': 0.08, defense: 0.05}}),
  RT('대학 도시', '연구 대학이 모여 전문·기술 인력이 많다.', 1836, 2027, ['ma-boston', 'ct-newhaven', 'ca-oakland', 'ca-sanjose', 'nj-newbrunswick', 'il-champaign', 'wi-madison', 'nc-durham', 'ny-manhattan'], {tp: {'c:high': 0.06, 'c:srv': 0.04}, rnd: 0.1}),
  RT('테네시강 유역 개발', '테네시강 유역 개발 공사(1933~)의 댐과 값싼 전기.', 1933, 2027, ['tn-knoxville', 'tn-chattanooga', 'al-huntsville', 'tn-oakridge', 'ky-paducah'], {tp: {'c:heavy': 0.06}, capex: {'*': -0.05}}),
  RT('원자력 연구 도시', '맨해튼 계획(1943~)의 오크리지·로스앨러모스·리치랜드.', 1943, 2027, ['tn-oakridge', 'nm-losalamos', 'wa-richland'], {tp: {'c:high': 0.06}, rnd: 0.15}),
  RT('노동권법 주', '태프트·하틀리법(1947) 뒤 노조 가입 강제를 금지한 주: 임금이 낮고 공장 유치에 적극적이다(근사).', 1947, 2027, unitsOfZones(RTW_STATES), {wage: -0.06, capex: {mfg: -0.05}}),
  RT('러스트 벨트', '1970년대 말부터 제철·자동차 공장이 문을 닫은 지역: 땅과 일손은 싸지만 기반 시설이 낡았다.', 1980, 2027, ['pa-pittsburgh', 'oh-youngstown', 'oh-cleveland', 'mi-detroit', 'mi-flint', 'in-gary', 'ny-buffalo', 'oh-akron', 'oh-toledo', 'wv-wheeling'], {capex: {'*': -0.1}, wage: -0.05, tp: {mfg: -0.03}}),
  RT('서부 개척지', '새로 편입된 주·준주: 일손이 귀하고 물자 수송이 비싸다(1890년 개척지 소멸 선언까지).', 1836, 1891, unitsOfZones(FRONTIER), {wage: 0.15, capex: {'*': 0.1}})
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
