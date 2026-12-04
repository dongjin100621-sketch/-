'use strict';
/* 자본의 대륙 — 사건
   역사 사건(EVENTS)은 정해진 연·월에 한 번 일어난다. on()은 선택과 상관없이 모두에게 적용되고, choices는 우리 회사의 선택이다.
   무작위 사건(RANDOM)은 매달 확률로 일어난다. 대기열(S.queue)의 사건은 화면이 하나씩 보여 주고 resolveEvent로 고른다.
   역사 서술은 게임용 요약이다. 기업·인물은 실존(history.js)이며, 게임 속 결과는 실제와 다를 수 있다. */

const P_ = S => S.cos.p;
const has = (C, t) => C.ch.includes(t);
const owns = (S, C, t) => S.bld.some(b => b.o === C.id && b.t === t && b.lv > 0);
const ownedTypes = (S, C) => [...new Set(S.bld.filter(b => b.o === C.id && b.lv > 0).map(b => b.t))];
const aliveAI = S => Object.values(S.cos).filter(c => c.ai && c.alive && !c.state);
const revOf = C => Math.max(1, C.f && C.f.rev || 1);
function cashHit(S, C, v, why) { C.cash -= v; if (!C.ai && why) logMsg(S, 'fin', `${why}: −${fmtMoney(v)}`, 1); }
function freeCharter(S, C, t) { if (!has(C, t)) { C.ch.push(t); if (!C.ai) logMsg(S, 'biz', `사업 인가: ${BT[t].n}`); } }
function sellShare(S, C, frac, mult) { // 공장 일부를 장부가 배수로 판다(적자 공장부터)
  let got = 0;
  const list = S.bld.filter(b => b.o === C.id && b.lv > 0).sort((a, b) => (a.margin || 0) - (b.margin || 0));
  let target = bookOf(S, C) * frac;
  for (const b of list) {
    if (target <= 0) break;
    const per = levelBook(S, b); const n = Math.min(b.lv, Math.max(1, Math.ceil(target / Math.max(1, per))));
    got += sellLevels(S, b, n, per * n * mult); target -= per * n;
  }
  return got;
}
function auctionPrivatize(S, t, label) { // 정부 소유 사업 매각: 우리 회사 입찰 선택지를 만든다
  const lots = S.bld.filter(b => b.o === 'gov' && b.t === t && b.lv > 0);
  const book = lots.reduce((a, b) => a + b.lv * levelBook(S, b), 0);
  S.queue.push({id: 'privatize', t, label, book, lots: lots.map(b => b.id)});
}

const EVENTS = [
  {id: 'e1837_panic', y: 1837, m: 5, title: '1837년 공황', text: '뉴욕 은행들이 금·은 지급을 멈췄습니다. 토지 투기와 면화값 폭락이 겹쳐 수백 개 은행이 문을 닫고 긴 불황이 시작됩니다(1837~1843).',
    on: S => addMod(S, {id: 'panic37', n: '1837년 공황', months: 36, dem: {'*': -0.06}, rate: 2}),
    choices: [{t: '현금을 쌓아 버틴다', d: '1년 동안 건설비 +10%(투자 위축), 정부 관계 +2', fx: (S, P) => { addMod(S, {id: 'panic37p', n: '보수 경영', co: 'p', months: 12, cfx: {buildCost: 0.1}}); P.gov += 2; }}, {t: '헐값 매물을 노린다', d: '영향력 +15', fx: (S, P) => { P.infl += 15; }}]},
  {id: 'e1844_telegraph', y: 1844, m: 5, title: '전신 개통', text: '워싱턴과 볼티모어 사이 전신선에 첫 전보가 오갔습니다. 시장 정보가 몇 분 만에 퍼집니다.',
    on: S => addMod(S, {id: 'tele44', n: '전신 시대', months: 60, tp: {finance: 0.04, shipping: 0.03}}), choices: [{t: '확인', d: '5년 동안 금융·해운 처리량 상승'}]},
  {id: 'e1846_mex', y: 1846, m: 5, title: '미국·멕시코 전쟁', text: '텍사스 국경을 두고 전쟁이 일어났습니다(1846~1848). 무기·운송 수요가 늘고, 끝나면 캘리포니아와 남서부가 미국 땅이 됩니다.',
    on: S => addMod(S, {id: 'mexwar', n: '멕시코 전쟁', months: 20, dem: {arms: 0.6, shipping: 0.08}}), choices: [{t: '확인', d: '무기·해운 수요 증가'}]},
  {id: 'e1848_gold', y: 1848, m: 1, title: '캘리포니아 골드러시', text: '새터스 밀에서 금이 발견되었습니다. 이듬해 수만 명이 서부로 몰려갑니다.',
    on: S => addMod(S, {id: 'gold48', n: '골드러시', months: 72, dem: {shipping: 0.15, retail: 0.05, apparel: 0.05}, exp: {metals: 0.5}}),
    choices: [{t: '서부로 사람을 보낸다', d: '영향력 −10, 6년 동안 해운·금속 처리량 +10%', fx: (S, P) => { P.infl -= 10; addMod(S, {id: 'gold48p', n: '서부 진출', co: 'p', months: 72, tp: {shipping: 0.1, metalmine: 0.1}}); }}, {t: '확인', d: ''}]},
  {id: 'e1857_panic', y: 1857, m: 8, title: '1857년 공황', text: '오하이오 생명 보험 신탁 회사가 무너지며 철도 주식과 곡물값이 폭락했습니다.',
    on: S => addMod(S, {id: 'panic57', n: '1857년 공황', months: 18, dem: {'*': -0.04, rail: -0.15}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1859_drake', y: 1859, m: 8, title: '드레이크 유정', text: '펜실베이니아 타이터스빌에서 기계로 뚫은 유정이 석유를 뿜었습니다. 등유가 고래기름을 밀어냅니다.',
    on: S => addMod(S, {id: 'drake', n: '석유 붐', months: 120, wp: {whale: 0.3}, dem: {whale: -0.25}}),
    choices: [{t: '석유에 뛰어든다', d: '유전 사업 인가, 영향력 −10', fx: (S, P) => { freeCharter(S, P, 'oilgas'); P.infl -= 10; }}, {t: '확인', d: ''}]},
  {id: 'e1861_war', y: 1861, m: 4, title: '남북 전쟁', text: '섬터 요새 포격으로 남북 전쟁이 시작되었습니다(1861~1865). 남부 면화 수출이 끊기고, 북부 공장은 무기·군복·철도를 쏟아 냅니다.',
    on: S => addMod(S, {id: 'civilwar', n: '남북 전쟁', months: 48, exp: {cotton: -0.85, grain: 0.2}, dem: {arms: 2.5, apparel: 0.12, rail: 0.15, steel: 0.15, ships: 0.3}, wp: {cotton: 0.8}, infl: 6}),
    choices: [{t: '군수품 납품 계약을 딴다', d: '영향력 −15, 4년 동안 무기·의류 처리량 +15%, 정부 관계 +8', fx: (S, P) => { P.infl -= 15; P.gov += 8; addMod(S, {id: 'war61p', n: '군납 계약', co: 'p', months: 48, tp: {defense: 0.15, garment: 0.15}}); }}, {t: '확인', d: ''}]},
  {id: 'e1862_homestead', y: 1862, m: 5, title: '홈스테드법', text: '서부에서 5년 동안 농사지은 사람에게 160에이커를 무상으로 줍니다. 곡물·농기계 수요가 오래 늡니다.',
    on: S => addMod(S, {id: 'homestead', n: '서부 개척', months: 240, dem: {machinery: 0.06, grain: 0.04, rail: 0.05}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1865_end', y: 1865, m: 4, title: '남북 전쟁 종전·링컨 암살', text: '애퍼매틱스에서 남군이 항복하고, 며칠 뒤 링컨 대통령이 암살되었습니다. 군수 주문이 끊기고 남부 재건이 시작됩니다.',
    on: S => addMod(S, {id: 'peace65', n: '전후 조정', months: 12, dem: {arms: -0.6}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1869_rail', y: 1869, m: 5, title: '대륙 횡단 철도 개통', text: '유타 프로먼토리에서 동서 철도가 이어졌습니다. 뉴욕에서 샌프란시스코까지 일주일이면 갑니다.',
    on: S => addMod(S, {id: 'transcon', n: '대륙 횡단 철도', months: 120, dem: {rail: 0.15, tourism: 0.1}, tp: {railroad: 0.05}}),
    choices: [{t: '서부 노선에 투자한다', d: '철도 사업 인가, 영향력 −10', fx: (S, P) => { freeCharter(S, P, 'railroad'); P.infl -= 10; }}, {t: '확인', d: ''}]},
  {id: 'e1873_panic', y: 1873, m: 9, title: '1873년 공황', text: '철도 채권을 떠안은 제이 쿡 은행이 쓰러지며 뉴욕 증권 거래소가 열흘 동안 문을 닫았습니다. "장기 불황"이 시작됩니다(1873~1879).',
    on: S => addMod(S, {id: 'panic73', n: '장기 불황', months: 48, dem: {'*': -0.05, rail: -0.2}, rate: 1}),
    choices: [{t: '빚을 줄인다', d: '현금 −(매출 1달 치)로 빚 상환, 정부 관계 +2', need: (S, P) => revOf(P), fx: (S, P) => { const v = revOf(P); P.cash -= v; repay(S, P, v); P.gov += 2; }}, {t: '버틴다', d: ''}]},
  {id: 'e1876_phone', y: 1876, m: 3, title: '전화 발명', text: '벨이 전화 특허를 받았습니다. 다음 해 벨 전화 회사가 세워집니다.', on: S => {}, choices: [{t: '확인', d: ''}]},
  {id: 'e1877_strike', y: 1877, m: 7, title: '1877년 철도 대파업', text: '임금 삭감에 맞선 철도 노동자 파업이 볼티모어에서 시카고까지 번지고, 연방군이 투입되었습니다.',
    on: S => { addMod(S, {id: 'strike77', n: '철도 대파업', months: 2, tp: {railroad: -0.3}}); Object.values(S.cos).forEach(C => { C.labor -= 5; }); },
    choices: [{t: '임금을 되돌려 준다', d: '노사 관계 +10, 여론 +3', fx: (S, P) => { P.labor += 10; P.opinion += 3; P.wagePol = Math.min(2, P.wagePol + 1); }}, {t: '버틴다', d: '노사 관계 −5', fx: (S, P) => { P.labor -= 5; }}]},
  {id: 'e1879_light', y: 1879, m: 10, title: '백열전구', text: '에디슨이 오래 가는 탄소 필라멘트 전구를 시연했습니다. 1882년 뉴욕 펄가에 첫 상업 발전소가 섭니다.',
    on: S => addMod(S, {id: 'bulb', n: '전기 시대', months: 120, dem: {electronics: 0.1, power: 0.05}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1882_trust', y: 1882, m: 1, title: '스탠더드 오일 트러스트', text: '록펠러가 40개 회사의 주식을 수탁자 9명에게 맡겨 하나처럼 움직이는 "트러스트"를 만들었습니다. 독점 시대가 열립니다.',
    on: S => { const C = S.cos.standard; if (C && C.alive && !C.mono.includes('refinery')) C.mono.push('refinery'); }, choices: [{t: '확인', d: '스탠더드 오일의 정유 독점'}]},
  {id: 'e1886_haymarket', y: 1886, m: 5, title: '헤이마켓 사건', text: '하루 8시간 노동을 요구하던 시카고 집회에서 폭탄이 터졌습니다. 노동 운동이 탄압받고, 같은 해 미국 노동 총연맹(AFL)이 생깁니다.',
    on: S => Object.values(S.cos).forEach(C => { C.labor -= 3; }), choices: [{t: '하루 8시간제를 먼저 도입한다', d: '노사 관계 +12, 1년 동안 처리량 −3%', fx: (S, P) => { P.labor += 12; addMod(S, {id: 'eight86', n: '8시간제', co: 'p', months: 12, tpCat: {light: -0.03, heavy: -0.03}}); }}, {t: '확인', d: ''}]},
  {id: 'e1887_icc', y: 1887, m: 2, title: '주간 통상법', text: '철도 운임 차별을 막으려 첫 연방 규제 기관인 주간 통상 위원회(ICC)가 생겼습니다.',
    on: S => addMod(S, {id: 'icc', n: '철도 운임 규제', months: 240, price: {rail: -0.05}}), choices: [{t: '확인', d: '철도 운임 −5%'}]},
  {id: 'e1890_sherman', y: 1890, m: 7, title: '셔먼 반독점법', text: '거래를 제한하는 계약·결합과 독점을 금지하는 법이 통과되었습니다. 새로운 독점 인가는 없습니다.', on: S => {}, choices: [{t: '확인', d: ''}]},
  {id: 'e1893_panic', y: 1893, m: 5, title: '1893년 공황', text: '필라델피아·레딩 철도와 내셔널 코디지가 무너지며 은행 500곳이 문을 닫았습니다. 실업률이 10%를 넘습니다(1893~1897).',
    on: S => addMod(S, {id: 'panic93', n: '1893년 공황', months: 42, dem: {'*': -0.07, rail: -0.2}}),
    choices: [{t: '확인', d: ''}]},
  {id: 'e1894_pullman', y: 1894, m: 6, title: '풀먼 파업', text: '풀먼 침대차 노동자 파업이 전국 철도를 멈춰 세웠습니다. 연방 정부가 법원 명령과 군대로 진압합니다.',
    on: S => addMod(S, {id: 'pullman', n: '풀먼 파업', months: 2, tp: {railroad: -0.25}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1898_spain', y: 1898, m: 4, title: '미국·스페인 전쟁', text: '넉 달 만에 끝난 전쟁으로 미국이 필리핀·푸에르토리코·괌을 얻고 쿠바를 보호국으로 삼습니다.',
    on: S => addMod(S, {id: 'spain98', n: '미국·스페인 전쟁', months: 8, dem: {arms: 0.8, ships: 0.3}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1901_steel', y: 1901, m: 3, title: 'US 스틸 탄생', text: 'J. P. 모건이 카네기 스틸을 사들여 철강 회사 열 곳을 합친 US 스틸을 세웠습니다. 첫 10억 달러 기업입니다.', on: S => {}, choices: [{t: '확인', d: ''}]},
  {id: 'e1903_flight', y: 1903, m: 12, title: '라이트 형제의 첫 비행', text: '노스캐롤라이나 키티호크에서 동력 비행기가 12초 동안 날았습니다.', on: S => {}, choices: [{t: '확인', d: ''}]},
  {id: 'e1906_sf', y: 1906, m: 4, title: '샌프란시스코 대지진', text: '지진과 사흘 동안의 화재로 샌프란시스코의 80%가 무너졌습니다. 보험금 지급이 금 유출을 부릅니다.',
    on: S => { addMod(S, {id: 'sf06', n: '샌프란시스코 재건', months: 36, dem: {construction: 0.08, cement: 0.08}}); }, choices: [{t: '확인', d: ''}]},
  {id: 'e1907_panic', y: 1907, m: 10, title: '1907년 공황', text: '니커보커 신탁이 무너지자 예금 인출 사태가 번졌습니다. J. P. 모건이 은행가들을 모아 시장을 떠받칩니다. 이 일로 1913년 연방 준비 제도가 생깁니다.',
    on: S => addMod(S, {id: 'panic07', n: '1907년 공황', months: 15, dem: {'*': -0.06}, rate: 3}), choices: [{t: '확인', d: ''}]},
  {id: 'e1908_modelt', y: 1908, m: 10, title: '모델 T 출시', text: '포드가 누구나 살 수 있는 자동차를 내놓았습니다. 1913년 이동식 조립 라인으로 값이 계속 떨어집니다.',
    on: S => addMod(S, {id: 'modelt', n: '자동차 대중화', months: 180, dem: {cars: 0.2, fuel: 0.1, steel: 0.04}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1911_breakup', y: 1911, m: 5, title: '스탠더드 오일 해체 판결', text: '대법원이 스탠더드 오일을 34개 회사로 쪼개라고 명령했습니다. 같은 달 아메리칸 토바코에도 해체 판결이 내려집니다.', on: S => {}, choices: [{t: '확인', d: '남은 독점이 모두 풀림'}]},
  {id: 'e1913_fed', y: 1913, m: 12, title: '연방 준비 제도', text: '중앙은행인 연방 준비 제도가 생겼습니다. 같은 해 수정 헌법 16조로 연방 소득세가 생겼습니다.',
    on: S => addMod(S, {id: 'fed13', n: '중앙은행', months: 120, rate: -0.5}), choices: [{t: '확인', d: ''}]},
  {id: 'e1914_ww1', y: 1914, m: 8, title: '제1차 세계 대전 발발', text: '유럽이 전쟁에 들어갔습니다. 처음엔 수출이 막히지만 곧 연합국의 군수품·곡물 주문이 쏟아집니다.',
    on: S => addMod(S, {id: 'ww1', n: '유럽 전쟁 특수', months: 50, exp: {arms: 3, steel: 0.6, grain: 0.5, food: 0.4, fertilizer: 0.8, machinery: 0.3, ships: 0.6}}),
    choices: [{t: '연합국에 군수품을 판다', d: '영향력 −15, 4년 동안 무기·화약 처리량 +15%', fx: (S, P) => { P.infl -= 15; addMod(S, {id: 'ww1p', n: '연합국 군납', co: 'p', months: 48, tp: {defense: 0.15, fertilizer: 0.15}}); }}, {t: '확인', d: ''}]},
  {id: 'e1917_war', y: 1917, m: 4, title: '미국 참전', text: '독일의 무제한 잠수함 작전에 미국이 전쟁을 선포했습니다. 전시 산업국이 생산을 지휘합니다.',
    on: S => addMod(S, {id: 'ww1us', n: '전시 동원', months: 20, dem: {arms: 2, ships: 1, planes: 2, steel: 0.2}, infl: 8}), choices: [{t: '확인', d: ''}]},
  {id: 'e1918_flu', y: 1918, m: 10, title: '스페인 독감', text: '독감 대유행으로 미국에서만 약 67만 명이 숨졌습니다. 공장과 극장이 문을 닫습니다.',
    on: S => addMod(S, {id: 'flu18', n: '독감 대유행', months: 5, tpCat: {light: -0.08, heavy: -0.08, srv: -0.06}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1920_dep', y: 1920, m: 1, title: '1920~21년 불황', text: '전시 주문이 끊기고 물가가 급락했습니다. 실업이 늘지만 2년 만에 "광란의 20년대"가 옵니다.',
    on: S => addMod(S, {id: 'dep20', n: '전후 불황', months: 18, dem: {'*': -0.06, arms: -0.7}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1920_prohibition', y: 1920, m: 1, title: '금주법', text: '술의 제조·판매가 금지되었습니다(1933년 폐지).', on: S => addMod(S, {id: 'dry', n: '금주법', months: 166, dem: {food: -0.04}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1920_radio', y: 1920, m: 11, title: '라디오 방송 시작', text: '피츠버그 KDKA가 대통령 선거 결과를 방송했습니다. 라디오·광고·대중문화의 시대입니다.',
    on: S => addMod(S, {id: 'radio20', n: '라디오 붐', months: 108, dem: {electronics: 0.15, content: 0.15}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1929_crash', y: 1929, m: 10, title: '검은 목요일·검은 화요일', text: '뉴욕 증시가 폭락했습니다. 은행 9,000곳이 쓰러지고 실업률이 25%에 이르는 대공황이 시작됩니다(1929~1933).',
    on: S => { addMod(S, {id: 'crash29', n: '대공황', months: 42, dem: {'*': -0.12}, exp: {'*': -0.3}}); Object.values(S.cos).forEach(C => { C.prosper = Math.max(0, C.prosper - 10); }); },
    choices: [{t: '감원으로 버틴다', d: '현금 +(매출 1달 치), 노사 관계 −15, 여론 −6', fx: (S, P) => { P.cash += revOf(P); P.labor -= 15; P.opinion -= 6; }}, {t: '고용을 지킨다', d: '노사 관계 +10, 여론 +5, 1년 동안 본사 비용 +15%', fx: (S, P) => { P.labor += 10; P.opinion += 5; addMod(S, {id: 'keepjobs', n: '고용 유지', co: 'p', months: 12, cfx: {overhead: 0.15}}); }}]},
  {id: 'e1930_smoot', y: 1930, m: 6, title: '스무트·홀리 관세법', text: '수입품 2만여 품목의 관세가 크게 올랐습니다. 각국이 보복해 세계 무역이 반 토막 납니다.',
    on: S => addMod(S, {id: 'smoot', n: '보복 관세', months: 48, exp: {'*': -0.2}, imp: {'*': -0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1933_bank', y: 1933, m: 3, title: '은행 휴업·뉴딜', text: '루스벨트 대통령이 모든 은행을 닫고 건전한 곳만 다시 열었습니다. 글래스·스티걸법으로 상업 은행과 투자 은행이 나뉘고 예금 보험이 생깁니다.',
    on: S => addMod(S, {id: 'newdeal', n: '뉴딜', months: 96, dem: {construction: 0.15, cement: 0.1, power: 0.05}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1935_wagner', y: 1935, m: 7, title: '와그너법', text: '노동자의 단결권·단체 교섭권이 법으로 보장되었습니다. 1937년 GM·US 스틸에 노조가 들어섭니다.',
    on: S => Object.values(S.cos).forEach(C => { C.labor -= 6; C.wagePol = Math.min(2, (C.wagePol || 0) + (C.ai ? 0.5 : 0)); }),
    choices: [{t: '노조와 단체 협약을 맺는다', d: '임금 수준 +10%, 노사 관계 +20', fx: (S, P) => { P.wagePol = Math.min(2, P.wagePol + 1); P.labor += 20; }}, {t: '버틴다', d: '노사 관계 −10', fx: (S, P) => { P.labor -= 10; }}]},
  {id: 'e1937_rec', y: 1937, m: 9, title: '1937~38년 불황', text: '정부가 재정을 줄이고 연준이 지급 준비율을 올리자 회복하던 경기가 다시 꺾였습니다.',
    on: S => addMod(S, {id: 'rec37', n: '1937년 불황', months: 12, dem: {'*': -0.07}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1941_pearl', y: 1941, m: 12, title: '진주만 공습', text: '일본이 하와이를 공격해 미국이 제2차 세계 대전에 들어갔습니다. 자동차 공장이 폭격기·전차 공장이 되고, 민수용 자동차 생산이 멈춥니다(1942~1945).',
    on: S => addMod(S, {id: 'ww2', n: '전시 동원', months: 44, dem: {arms: 6, planes: 8, ships: 4, steel: 0.4, cars: -0.85, construction: -0.2}, tp: {auto: -0.5}, infl: 3}),
    choices: [{t: '전시 생산에 전력한다', d: '정부 관계 +15, 4년 동안 항공기·무기·조선 처리량 +20%', fx: (S, P) => { P.gov += 15; ['aircraft', 'defense', 'shipyard'].forEach(t => freeCharter(S, P, t)); addMod(S, {id: 'ww2p', n: '민주주의의 병기창', co: 'p', months: 44, tp: {aircraft: 0.2, defense: 0.2, shipyard: 0.2}}); }}, {t: '민수 사업을 지킨다', d: '여론 −5', fx: (S, P) => { P.opinion -= 5; }}]},
  {id: 'e1944_bw', y: 1944, m: 7, title: '브레턴우즈 협정', text: '달러를 금에 묶고 다른 통화를 달러에 묶는 전후 통화 체제가 정해졌습니다. 달러가 세계 기축 통화가 됩니다.',
    on: S => addMod(S, {id: 'bw', n: '달러 기축 통화', months: 300, rate: -0.5}), choices: [{t: '확인', d: ''}]},
  {id: 'e1945_end', y: 1945, m: 8, title: '제2차 세계 대전 종전', text: '전쟁이 끝났습니다. 군수 계약이 취소되고, 억눌린 소비와 제대 군인 지원법(GI Bill)이 전후 호황을 엽니다.',
    on: S => { addMod(S, {id: 'peace45', n: '전후 호황', months: 60, dem: {cars: 0.3, electronics: 0.2, construction: 0.2, retail: 0.1}}); addMod(S, {id: 'demob', n: '군수 축소', months: 18, dem: {arms: -0.8, planes: -0.6, ships: -0.6}}); }, choices: [{t: '확인', d: ''}]},
  {id: 'e1947_marshall', y: 1947, m: 6, title: '마셜 플랜', text: '유럽 재건에 4년 동안 130억 달러를 지원합니다. 미국 기계·곡물·차량 수출이 늘어납니다.',
    on: S => addMod(S, {id: 'marshall', n: '마셜 플랜', months: 48, exp: {machinery: 0.3, grain: 0.2, steel: 0.2, cars: 0.15}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1950_korea', y: 1950, m: 6, title: '한국 전쟁', text: '북한의 남침으로 전쟁이 일어났습니다(1950~1953). 국방 생산법으로 군수 생산이 다시 늘어납니다.',
    on: S => addMod(S, {id: 'korea50', n: '한국 전쟁', months: 37, dem: {arms: 1.2, planes: 0.8, steel: 0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1956_hwy', y: 1956, m: 6, title: '주간 고속도로법', text: '6만 6천 킬로미터 고속도로망을 짓는 계획이 시작되었습니다. 트럭과 교외가 철도를 밀어냅니다.',
    on: S => addMod(S, {id: 'interstate', n: '고속도로 건설', months: 180, dem: {construction: 0.12, cement: 0.15, cars: 0.08, rail: -0.12}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1957_sputnik', y: 1957, m: 10, title: '스푸트니크 충격', text: '소련이 첫 인공위성을 쏘아 올렸습니다. 우주·미사일·반도체 연구에 연방 예산이 쏟아집니다(1958년 NASA).',
    on: S => addMod(S, {id: 'sputnik', n: '우주 경쟁', months: 144, dem: {chips: 0.3, planes: 0.15, arms: 0.1}}),
    choices: [{t: '국방 연구에 뛰어든다', d: '영향력 −20, 5년 동안 연구 효율 +20%', fx: (S, P) => { P.infl -= 20; addMod(S, {id: 'sputp', n: '국방 연구 계약', co: 'p', months: 60, cfx: {rnd: 0.2}}); }}, {t: '확인', d: ''}]},
  {id: 'e1962_cuba', y: 1962, m: 10, title: '쿠바 미사일 위기', text: '소련 미사일이 쿠바에서 발견되어 13일 동안 핵전쟁 직전까지 갔습니다.',
    on: S => addMod(S, {id: 'cuba62', n: '핵 위기', months: 2, dem: {'*': -0.02}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1963_jfk', y: 1963, m: 11, title: '케네디 대통령 암살', text: '댈러스에서 케네디 대통령이 암살되었습니다. 존슨 부통령이 대통령직을 잇습니다.', on: S => addMod(S, {id: 'jfk', n: '국가적 충격', months: 2, dem: {'*': -0.01}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1965_vn', y: 1965, m: 3, title: '베트남 전쟁 확전', text: '미군 지상군이 베트남에 들어갔습니다. 군수와 복지 지출이 겹쳐 물가가 오르기 시작합니다.',
    on: S => addMod(S, {id: 'vietnam', n: '베트남 전쟁', months: 96, dem: {arms: 0.5, planes: 0.3}, infl: 1}), choices: [{t: '확인', d: ''}]},
  {id: 'e1969_moon', y: 1969, m: 7, title: '아폴로 11호 달 착륙', text: '인류가 처음 달에 발을 디뎠습니다.', on: S => Object.values(S.cos).forEach(C => { if (owns(S, C, 'aircraft')) C.prosper = Math.min(100, C.prosper + 3); }), choices: [{t: '확인', d: ''}]},
  {id: 'e1970_epa', y: 1970, m: 12, title: '환경 보호청·대기 청정법', text: '연방 환경 보호청이 생기고 배출 규제가 시작되었습니다. 제철·정유·화학 공장의 비용이 오릅니다.',
    on: S => addMod(S, {id: 'epa', n: '환경 규제', months: 360, capex: {steel: 0.08, refinery: 0.08, petrochem: 0.08, coalmine: 0.06}}), choices: [{t: '확인', d: '중화학 건설비 +6~8%'}]},
  {id: 'e1971_nixon', y: 1971, m: 8, title: '닉슨 쇼크', text: '달러의 금 태환을 멈추고 수입품에 10% 과징금을 매겼습니다. 임금·물가도 90일 동안 동결됩니다. 브레턴우즈 체제가 끝납니다.',
    on: S => addMod(S, {id: 'nixon', n: '닉슨 쇼크', months: 12, imp: {'*': -0.05}, fx: 0.05}), choices: [{t: '확인', d: ''}]},
  {id: 'e1973_oil', y: 1973, m: 10, title: '제1차 석유 파동', text: '아랍 산유국이 석유 수출을 끊었습니다. 원유값이 네 배로 뛰고 주유소마다 줄이 늘어섭니다. 경기 침체와 물가 상승이 겹친 "스태그플레이션"입니다.',
    on: S => addMod(S, {id: 'oil1', n: '석유 파동', months: 18, dem: {'*': -0.05, cars: -0.12}}),
    choices: [{t: '에너지 절약 경영', d: '현금 −(매출 1달 치), 3년 동안 에너지 비용 −8%', need: (S, P) => revOf(P), fx: (S, P) => { cashHit(S, P, revOf(P), '에너지 절약 투자'); addMod(S, {id: 'energysave', n: '에너지 절약', co: 'p', months: 36, cfx: {energyCost: -0.08}}); }}, {t: '확인', d: ''}]},
  {id: 'e1979_oil', y: 1979, m: 1, title: '제2차 석유 파동', text: '이란 혁명으로 원유값이 다시 두 배 넘게 뛰었습니다. 작은 일본차가 미국 시장을 파고듭니다.',
    on: S => addMod(S, {id: 'oil2', n: '석유 파동', months: 24, dem: {'*': -0.04, cars: -0.1}, imp: {cars: 0.12}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1979_volcker', y: 1979, m: 10, title: '볼커 쇼크', text: '연준 의장 볼커가 통화량을 조이며 금리를 20% 가까이 올렸습니다. 물가는 잡히지만 1980~82년 깊은 불황이 옵니다.',
    on: S => addMod(S, {id: 'volcker', n: '고금리 긴축', months: 30, dem: {construction: -0.15, cars: -0.1, '*': -0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1981_patco', y: 1981, m: 8, title: '항공 관제사 파업 해고', text: '레이건 대통령이 불법 파업을 벌인 관제사 1만 1천 명을 해고했습니다. 노조의 힘이 약해집니다.',
    on: S => Object.values(S.cos).forEach(C => { C.labor += 5; }), choices: [{t: '확인', d: ''}]},
  {id: 'e1985_plaza', y: 1985, m: 9, title: '플라자 합의', text: '선진 5개국이 달러 약세에 합의했습니다. 2년 만에 엔화 가치가 두 배가 되어 미국 수출품이 싸집니다.',
    on: S => addMod(S, {id: 'plaza', n: '달러 약세', months: 36, exp: {'*': 0.08}, imp: {'*': -0.04}}), choices: [{t: '확인', d: '수출 수요 +8%'}]},
  {id: 'e1987_black', y: 1987, m: 10, title: '블랙 먼데이', text: '다우 지수가 하루에 22.6% 떨어졌습니다. 연준이 즉시 유동성을 풀어 실물 경제로 번지지 않습니다.',
    on: S => addMod(S, {id: 'black87', n: '증시 폭락', months: 6, dem: {finance: -0.15}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1989_sl', y: 1989, m: 8, title: '저축 대부 조합 위기', text: '부실 대출로 저축 대부 조합 1,000여 곳이 무너졌습니다. 정부가 정리 신탁 공사(RTC)를 세웁니다.',
    on: S => addMod(S, {id: 'snl', n: '저축 대부 위기', months: 30, dem: {construction: -0.12, finance: -0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1989_wall', y: 1989, m: 11, title: '베를린 장벽 붕괴', text: '냉전이 끝나 갑니다. 국방비가 줄고 동유럽 시장이 열립니다.',
    on: S => addMod(S, {id: 'wall', n: '냉전 종식', months: 72, dem: {arms: -0.3, planes: -0.1}, exp: {'*': 0.02}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1990_gulf', y: 1990, m: 8, title: '걸프 전쟁', text: '이라크가 쿠웨이트를 침공해 원유값이 두 배로 뛰었습니다. 1991년 초 다국적군이 쿠웨이트를 되찾습니다.',
    on: S => addMod(S, {id: 'gulf', n: '걸프 전쟁', months: 8, wp: {crude: 0.6}, dem: {arms: 0.2}}), choices: [{t: '확인', d: '8달 동안 원유값 +60%'}]},
  {id: 'e1994_nafta', y: 1994, m: 1, title: 'NAFTA 발효', text: '미국·캐나다·멕시코 자유 무역 협정이 발효되었습니다. 자동차·가전 공장이 멕시코로 옮겨 갑니다.',
    on: S => addMod(S, {id: 'nafta', n: 'NAFTA', months: 300, ovP: {'ov:mexico': 0.12, 'ov:canada': 0.06}}),
    choices: [{t: '멕시코에 공장을 짓는다', d: '3년 동안 해외 건설비 −15%', fx: (S, P) => addMod(S, {id: 'naftap', n: '멕시코 진출', co: 'p', months: 36, cfx: {overseasCost: -0.15}})}, {t: '확인', d: ''}]},
  {id: 'e1995_web', y: 1995, m: 8, title: '인터넷 붐', text: '넷스케이프가 상장 첫날 주가가 두 배가 되었습니다. 닷컴 기업에 돈이 몰립니다.',
    on: S => addMod(S, {id: 'webboom', n: '닷컴 붐', months: 54, dem: {internet: 0.5, chips: 0.15, phones: 0.15, telecom: 0.1}}),
    choices: [{t: '인터넷 사업에 뛰어든다', d: '인터넷 사업 인가, 영향력 −10', fx: (S, P) => { freeCharter(S, P, 'internet'); P.infl -= 10; }}, {t: '확인', d: ''}]},
  {id: 'e2000_dotcom', y: 2000, m: 3, title: '닷컴 버블 붕괴', text: '나스닥 지수가 2년 동안 78% 떨어졌습니다. 수많은 인터넷 기업이 사라집니다.',
    on: S => addMod(S, {id: 'dotcom', n: '닷컴 붕괴', months: 30, dem: {internet: -0.35, telecom: -0.15, chips: -0.15}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2001_911', y: 2001, m: 9, title: '9·11 테러', text: '뉴욕 세계 무역 센터와 국방부가 공격받았습니다. 항공과 관광이 얼어붙고, 증시가 나흘 동안 닫힙니다.',
    on: S => addMod(S, {id: 'nine11', n: '9·11 테러', months: 12, dem: {air: -0.25, tourism: -0.2, arms: 0.3}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2001_cnwto', y: 2001, m: 12, title: '중국 WTO 가입', text: '중국이 세계 무역 기구에 들어갔습니다. 값싼 수입품이 몰려와 제조업 일자리가 줄어듭니다("차이나 쇼크").',
    on: S => addMod(S, {id: 'cnwto', n: '차이나 쇼크', months: 180, imp: {apparel: 0.25, sundries: 0.25, electronics: 0.15, fiber: 0.15, steel: 0.05}}),
    choices: [{t: '중국에서 생산한다', d: '3년 동안 해외 건설비 −15%', fx: (S, P) => addMod(S, {id: 'cnp', n: '중국 생산', co: 'p', months: 36, cfx: {overseasCost: -0.15}})}, {t: '확인', d: ''}]},
  {id: 'e2005_katrina', y: 2005, m: 8, title: '허리케인 카트리나', text: '뉴올리언스가 물에 잠겼습니다. 멕시코만 정유 시설이 멈춰 휘발유값이 뜁니다.',
    on: S => addMod(S, {id: 'katrina', n: '멕시코만 피해', months: 6, wp: {fuel: 0.2, crude: 0.08}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2007_iphone', y: 2007, m: 6, title: '스마트폰 등장', text: '터치스크린 스마트폰이 나왔습니다. 기술 "스마트폰"이 없는 컴퓨터·전화기 회사는 시장을 잃습니다.',
    on: S => Object.values(S.cos).forEach(C => { if (!C.techs.smart && owns(S, C, 'phone')) addMod(S, {id: 'smartshock_' + C.id, n: '스마트폰 충격', co: C.id, months: 30, price: {phones: -0.2}}); }), choices: [{t: '확인', d: ''}]},
  {id: 'e2008_gfc', y: 2008, m: 9, title: '리먼 브러더스 파산', text: '서브프라임 주택 담보 대출 부실로 투자 은행 리먼 브러더스가 파산했습니다. 대공황 뒤 최악의 금융 위기입니다.',
    on: S => addMod(S, {id: 'gfc', n: '금융 위기', months: 18, dem: {'*': -0.07, construction: -0.25, cars: -0.25, finance: -0.2}, exp: {'*': -0.12}}),
    choices: [{t: '구제 금융(TARP)을 신청한다', d: '현금 +(매출 2달 치) 저리 정책 대출, 정부 관계 −5, 여론 −8', fx: (S, P) => { const v = revOf(P) * 2; P.policy += v; P.policyR = 5; P.cash += v; P.gov -= 5; P.opinion -= 8; }}, {t: '스스로 버틴다', d: '여론 +3', fx: (S, P) => { P.opinion += 3; }}]},
  {id: 'e2010_shale', y: 2010, m: 1, title: '셰일 혁명', text: '수평 시추와 수압 파쇄로 미국 석유·가스 생산이 치솟습니다. 2015년 원유 수출 금지가 풀리고 미국은 에너지 수출국이 됩니다.',
    on: S => addMod(S, {id: 'shale', n: '셰일 혁명', months: 120, wp: {lng: -0.2}}), choices: [{t: '확인', d: '천연가스값 하락'}]},
  {id: 'e2014_oil', y: 2014, m: 11, title: '국제 유가 급락', text: 'OPEC이 감산을 거부해 원유값이 절반으로 떨어졌습니다. 셰일 업체들이 줄도산합니다.',
    on: S => addMod(S, {id: 'oil14', n: '저유가', months: 24, wp: {crude: -0.35}, tp: {oilgas: -0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2018_tradewar', y: 2018, m: 7, title: '미중 무역 전쟁', text: '미국과 중국이 서로 수천억 달러어치 상품에 관세를 매깁니다. 중국은 미국산 콩·돼지고기에 보복합니다.',
    on: S => addMod(S, {id: 'tradewar', n: '미중 무역 전쟁', months: 36, imp: {electronics: -0.1, steel: -0.1, sundries: -0.08}, exp: {grain: -0.2, cars: -0.05}, ovP: {'ov:china': -0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2020_covid', y: 2020, m: 3, title: '코로나19 대유행', text: '전국에 봉쇄령이 내려졌습니다. 실업률이 한 달 만에 15%로 치솟았다가, 거대한 재정 지출로 빠르게 회복합니다.',
    on: S => addMod(S, {id: 'covid', n: '코로나19', months: 18, dem: {air: -0.5, tourism: -0.5, retail: -0.1, internet: 0.25, content: 0.15, electronics: 0.1, pharma: 0.15}}),
    choices: [{t: '온라인으로 전환한다', d: '현금 −(매출 0.5달 치), 2년 동안 유통·콘텐츠 처리량 +10%', need: (S, P) => revOf(P) * 0.5, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.5, '디지털 전환'); addMod(S, {id: 'online', n: '온라인 전환', co: 'p', months: 24, tp: {retail: 0.1, content: 0.1}}); }}, {t: '확인', d: ''}]},
  {id: 'e2021_chip', y: 2021, m: 3, title: '반도체 부족', text: '반도체가 모자라 자동차 공장이 멈춰 섭니다.', on: S => addMod(S, {id: 'chipshort', n: '반도체 부족', months: 12, tp: {auto: -0.1}, wp: {chips: 0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2022_war', y: 2022, m: 3, title: '러시아·우크라이나 전쟁', text: '에너지·곡물값이 뛰고 연준이 40년 만에 가장 빠르게 금리를 올립니다. 유럽이 미국산 LNG를 사들입니다.',
    on: S => addMod(S, {id: 'war22', n: '전쟁과 물가', months: 18, wp: {lng: 0.5, grain: 0.2}, exp: {lng: 0.5, arms: 0.4}, infl: 3}), choices: [{t: '확인', d: ''}]},
  {id: 'e2023_ai', y: 2023, m: 5, title: 'AI 붐', text: '생성형 AI 열풍에 데이터 센터용 가속기가 없어서 못 팝니다. 기술 "AI 가속기"를 가진 기업의 반도체 값이 크게 오릅니다.',
    on: S => Object.values(S.cos).forEach(C => { if (C.techs.aichip) addMod(S, {id: 'ai_' + C.id, n: 'AI 특수', co: C.id, months: 36, price: {chips: 0.3}}); }), choices: [{t: '확인', d: ''}]},
  {id: 'e2025_tariff', y: 2025, m: 4, title: '상호 관세', text: '미국이 거의 모든 수입품에 10% 이상의 기본 관세를 매겼습니다. 교역국들의 보복과 협상이 이어집니다.',
    on: S => addMod(S, {id: 'tariff25', n: '상호 관세', months: 30, imp: {'*': -0.08}, exp: {'*': -0.05}, infl: 1}), choices: [{t: '확인', d: ''}]}
];
const EVK = {}; EVENTS.forEach(e => { EVK[e.id] = e; });

/* 무작위 사건 — p: 달마다 일어날 확률 */
const RANDOM = [
  {id: 'r_fire', p: 0.004, cond: (S, P) => totalLevels(S, 'p') >= 4, title: '공장 화재',
    setup: (S, q) => { const bs = S.bld.filter(b => b.o === 'p' && b.lv > 0); const b = pick(S, bs); q.b = b.id; q.text = `${regionName(b.r)} ${BT[b.t].n}에 큰불이 났습니다.`; },
    choices: [{t: '다시 짓는다', d: '1단계를 잃고 현금으로 복구(건설비의 40%)', need: (S, P, q) => { const b = S.bld.find(x => x.id === q.b); return b ? levelBook(S, b) * 0.4 : 0; }, fx: (S, P, q) => { const b = S.bld.find(x => x.id === q.b); if (b) cashHit(S, P, levelBook(S, b) * 0.4, '화재 복구'); }},
      {t: '그 단계를 접는다', d: '1단계를 잃음', fx: (S, P, q) => { const b = S.bld.find(x => x.id === q.b); if (b && b.lv > 0) sellLevels(S, b, 1, 0); }}]},
  {id: 'r_hit', p: 0.004, cond: (S, P) => totalLevels(S, 'p') >= 3, title: '신제품 대성공',
    setup: (S, q) => { const ts = ownedTypes(S, P_(S)); q.g = BT[pick(S, ts)].g; q.text = `새로 내놓은 ${GD[q.g].n} 제품이 날개 돋친 듯 팔립니다.`; },
    choices: [{t: '생산을 늘린다', d: '1년 동안 그 상품 판매 가격 +10%, 번영도 +5', fx: (S, P, q) => { addMod(S, {id: 'hit_' + S.t, n: '히트 상품', co: 'p', months: 12, price: {[q.g]: 0.1}}); P.prosper += 5; }}]},
  {id: 'r_tax', p: 0.003, cond: (S, P) => P.rank <= 6, title: '세무 조사', text: '국세청(IRS)이 우리 회사 계열사에 세무 조사를 나왔습니다.',
    choices: [{t: '추징금을 낸다', d: '현금 −(매출 0.5달 치)', need: (S, P, q) => revOf(P) * 0.5, fx: (S, P) => cashHit(S, P, revOf(P) * 0.5, '세금 추징')},
      {t: '로비스트를 쓴다', d: '영향력 −25, 정부 관계 −3', fx: (S, P) => { P.infl -= 25; P.gov -= 3; }}]},
  {id: 'r_order', p: 0.004, cond: (S, P) => ownedTypes(S, P).some(t => (GOODS.find(g => g.id === BT[t].g).exp || []).length), title: '해외 대량 주문',
    setup: (S, q) => { const ts = ownedTypes(S, P_(S)).filter(t => (GD[BT[t].g].exp || []).length); q.g = BT[pick(S, ts)].g; q.text = `해외 바이어가 ${GD[q.g].n}을(를) 대량으로 주문했습니다.`; },
    choices: [{t: '납기를 맞춘다', d: '1년 동안 그 상품 수출 수요 +10%', fx: (S, P, q) => addMod(S, {id: 'order_' + S.t, n: '대량 주문', months: 12, exp: {[q.g]: 0.1}})}]},
  {id: 'r_leak', p: 0.002, cond: (S, P) => yearF(S) >= 1880 && P.rnd.tgt, title: '기술 유출', text: '연구원들이 핵심 기술을 들고 경쟁사로 넘어갔습니다.',
    choices: [{t: '소송을 건다', d: '현금 −(매출 0.2달 치), 연구 진척 −20%', need: (S, P, q) => revOf(P) * 0.2, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.2, '소송 비용'); P.rnd.prog *= 0.8; }}, {t: '받아들인다', d: '연구 진척 −35%', fx: (S, P) => { P.rnd.prog *= 0.65; }}]},
  {id: 'r_favor', p: 0.003, cond: (S, P) => yearF(S) < 1907 && P.gov >= 60, title: '정치 머신의 제안',
    setup: (S, q) => { const P = P_(S); const ts = BTYPES.map(b => b.id).filter(t => !P.ch.includes(t) && !charterBlock(S, P, t)); if (!ts.length) { q.skip = 1; return; } q.t = pick(S, ts); q.text = `정당 보스가 선거 자금을 내면 ${BT[q.t].n} 사업 인가를 내주겠다고 합니다.`; },
    choices: [{t: '선거 자금을 낸다', d: '현금 −(매출 1달 치), 사업 인가, 추문 위험 증가', need: (S, P, q) => revOf(P), fx: (S, P, q) => { cashHit(S, P, revOf(P), '선거 자금'); freeCharter(S, P, q.t); P.slush += 3; P.gov += 5; }},
      {t: '거절한다', d: '정부 관계 −8, 여론 +2', fx: (S, P) => { P.gov -= 8; P.opinion += 2; }}]},
  {id: 'r_talent', p: 0.003, cond: (S, P) => totalLevels(S, 'p') >= 6, title: '인재 영입', text: '이름난 경영 전문가가 우리 회사에 오겠다고 합니다.',
    choices: [{t: '모셔 온다', d: '현금 −(매출 0.3달 치), 5년 동안 처리량 +4%', need: (S, P, q) => revOf(P) * 0.3, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.3, '영입'); addMod(S, {id: 'talent_' + S.t, n: '전문 경영인', months: 60, co: 'p', cfx: {mfgTp: 0.04}}); }}, {t: '사양한다', d: ''}]},
  {id: 'r_press', p: 0.006, cond: (S, P) => P.opinion < 35, title: '추문 폭로 기사', text: '독점과 노동 착취를 고발하는 기사(머크레이킹)가 쏟아집니다.',
    choices: [{t: '사회 공헌을 늘린다', d: '현금 −(매출 0.5달 치), 여론 +10', need: (S, P, q) => revOf(P) * 0.5, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.5, '사회 공헌'); P.opinion += 10; }}, {t: '무시한다', d: '여론 −5, 정부 관계 −5', fx: (S, P) => { P.opinion -= 5; P.gov -= 5; }}]},
  {id: 'r_hostile', p: 0.005, cond: (S, P) => yearF(S) >= 1980 && P.listed && P.family < 20, title: '적대적 인수 합병 위협', text: '기업 사냥꾼이 차입 매수(LBO)로 우리 회사 지분을 사들이며 경영권을 노립니다.',
    choices: [{t: '지분을 사들여 방어한다', d: '현금 −(시가 총액의 5%), 창업 가문 지분 +5%p', need: (S, P, q) => marketCap(S, P) * 0.05, fx: (S, P) => { cashHit(S, P, marketCap(S, P) * 0.05, '경영권 방어'); P.family += 5; }},
      {t: '배당을 늘려 달랜다', d: '배당 성향 40%, 번영도 −5', fx: (S, P) => { P.payout = 40; P.prosper -= 5; }}]},
  {id: 'r_health', p: 0.01, cond: (S, P) => P.ceo && age(S, P.ceo) >= 72, title: '회장의 건강 이상', setup: (S, q) => { q.text = `${P_(S).ceo.n} 회장(${age(S, P_(S).ceo)}세)이 쓰러졌다가 회복했습니다. 후계를 서둘러야 한다는 말이 나옵니다.`; },
    choices: [{t: '경영권을 넘긴다', d: '후계자를 고름', fx: (S, P) => { S.queue.push({id: 'succession', why: 'retire'}); }}, {t: '아직은 이르다', d: '번영도 −3', fx: (S, P) => { P.prosper -= 3; }}]}
];
const RNK = {}; RANDOM.forEach(e => { RNK[e.id] = e; });

/* 대기열 전용 사건 */
const SPECIAL = {
  succession: {
    title: (S, q) => q.why === 'retire' ? '경영권 승계' : '회장 별세',
    text: (S, q) => { const P = P_(S); return (q.why === 'retire' ? `${P.ceo.n} 회장이 물러나기로 했습니다.` : `${P.ceo.n} 회장이 ${age(S, P.ceo)}세로 세상을 떠났습니다.`) + ' 누가 회사를 이끌까요? 뽑히지 못한 "야심가" 형제는 계열사를 들고 나갈 수 있습니다.'; },
    choices: (S, q) => {
      const P = P_(S);
      let hs = P.heirs.filter(h => age(S, h) >= 22);
      if (!hs.length) hs = [makePerson(S, surOf(P.ceo.n), Math.floor(yearF(S)) - 40, false)];
      return hs.map(h => ({t: `${h.n} (${age(S, h)}세, 능력 ${h.ab}/5)`, d: h.tr.map(k => TRAITS[k].n + ': ' + TRAITS[k].d).join(' / '),
        fx: (S, P) => {
          const old = P.ceo; P.ceo = h; P.gen++;
          const others = P.heirs.filter(x => x !== h);
          P.heirs = makeHeirs(S, h);
          logMsg(S, 'biz', `${h.n} 회장 취임(${P.gen}대 경영).`);
          if (yearF(S) >= 1916.7) S.queue.push({id: 'inherit'}); // 연방 상속세(1916)
          const rival = others.find(x => x.tr.includes('ambitious') && age(S, x) >= 25);
          if (rival && ownedTypes(S, P).length >= 3) S.queue.push({id: 'brothers', who: rival.n, born: rival.born, tr: rival.tr, ab: rival.ab});
        }}));
    }},
  inherit: {
    title: () => '상속세', text: (S) => { const P = P_(S); return `창업 가문 지분(${P.family.toFixed(1)}%)의 가치는 ${fmtMoney(marketCap(S, P) * P.family / 100)}입니다. 연방 상속세(근사 ${Math.round(estateRate(yearF(S)) * 100)}%)를 어떻게 낼까요?`; },
    choices: (S) => {
      const P = P_(S); const tax = marketCap(S, P) * P.family / 100 * estateRate(yearF(S));
      return [
        {t: '회사 돈으로 낸다(배당)', d: `현금 −${fmtMoney(tax * 0.6)}, 번영도 −5`, need: (S, P, q) => tax * 0.6, fx: (S, P) => { cashHit(S, P, tax * 0.6, '상속세'); P.prosper -= 5; }},
        {t: '지분을 팔아 낸다', d: '창업 가문 지분 감소', fx: (S, P) => { P.family *= 1 - estateRate(yearF(S)) * 0.8; }},
        {t: '공익 재단으로 넘긴다', d: '영향력 −40, 추문 위험 증가, 여론 −8', fx: (S, P) => { P.infl -= 40; P.slush += 4; P.opinion -= 8; P.family *= 0.9; }}];
    }},
  brothers: {
    title: () => '가문 분쟁', text: (S, q) => `후계에서 밀린 ${q.who}이(가) 계열사를 나눠 달라고 요구합니다.`,
    choices: (S, q) => [
      {t: '계열 분리를 받아들인다', d: '업종 하나가 떨어져 나가 새 회사가 됨', fx: (S, P) => { splitCompany(S, P, {n: q.who, born: q.born, f: false, tr: q.tr, ab: q.ab}); }},
      {t: '경영권 분쟁을 벌인다', d: '현금 −(매출 1달 치), 여론 −12, 번영도 −10, 절반 확률로 결국 분리', need: (S, P, q) => revOf(P), fx: (S, P) => { cashHit(S, P, revOf(P), '소송·지분 매입'); P.opinion -= 12; P.prosper -= 10; if (rng(S) < 0.5) splitCompany(S, P, {n: q.who, born: q.born, f: false, tr: q.tr, ab: q.ab}); else logMsg(S, 'biz', `${q.who}이(가) 경영권 분쟁에서 졌습니다.`); }}]},
  bankrupt: {
    title: () => '부도 위기', text: (S) => { const P = P_(S); return `현금이 바닥나고 은행도 더는 빌려주지 않습니다. 부채 ${fmtMoney(debtOf(P))}, 자기 자본 ${fmtMoney(equityOf(S, P))}.`; },
    choices: (S) => {
      const P = P_(S); const out = [];
      if (bookOf(S, P) * 0.15 > Math.max(10, -P.cash)) out.push({t: '대규모 구조 조정', d: '자산 30%를 장부가 50%에 매각, 여론 −8', fx: (S, P) => { const got = sellShare(S, P, 0.3, 0.5); P.distress = 0; P.opinion -= 8; logMsg(S, 'warn', `구조 조정으로 ${fmtMoney(got)}을(를) 마련했습니다.`); }});
      if (P.gov >= 45) out.push({t: '정부에 구제 금융을 요청한다', d: '정책 대출로 빚 일부 전환, 창업 가문 지분 −30%, 정부 관계 −20', fx: (S, P) => { const v = Math.max(-P.cash, 0) + revOf(P) * 3; P.policy += v; P.policyR = Math.max(5, S.nat.rate - 2); P.cash += v; P.family *= 0.7; P.gov -= 20; P.distress = 0; }});
      if (S.me && S.me.mode === 'person') out.push({t: '회사를 청산한다', d: '공장은 다른 기업에 넘어가고 지분은 사라짐. 개인 재산은 남음(유한 책임)', fx: (S) => { liquidateP(S); rankAll(S); }});
      else out.push({t: '부도를 받아들인다', d: '게임 끝', fx: (S, P) => { S.over = {why: 'bankrupt'}; P.alive = false; rankAll(S); }});
      return out;
    }},
  auction: {
    title: (S, q) => `${S.cos[q.from].n} 계열사 매각`,
    text: (S, q) => `무너진 ${S.cos[q.from].n}의 공장을 장부가의 55%에 살 수 있습니다. 사지 않은 것은 다른 기업이 가져가거나 청산됩니다. 사면 해당 업종 사업 인가도 따라옵니다.`,
    choices: (S, q) => {
      const P = P_(S);
      const lots = q.lots.map(id => S.bld.find(b => b.id === id)).filter(b => b && b.o === q.from && b.lv > 0);
      const out = lots.map(b => { const price = b.lv * levelBook(S, b) * 0.55; return {t: `${regionName(b.r)} ${BT[b.t].n} ${b.lv}단계 — ${fmtMoney(price)}`, d: `월 매출 ${fmtMoney(b.rev)}, 이익률 ${((b.margin || 0) * 100).toFixed(0)}%`, keep: true, dis: P.cash < price ? '현금이 모자랍니다' : null,
        fx: (S, P) => { acquire(S, P, b, price); logMsg(S, 'biz', `인수: ${regionName(b.r)} ${BT[b.t].n} ${b.lv}단계(${fmtMoney(price)})`); }}; });
      out.push({t: '그만 산다', d: '남은 공장은 다른 기업에', fx: (S, P) => { lots.forEach(b => giveToAI(S, b, q.from)); }});
      return out;
    }},
  privatize: {
    title: (S, q) => `${q.label} 매각 입찰`,
    text: (S, q) => `장부가 ${fmtMoney(q.book)}. 입찰가를 정하세요. 다른 기업들도 입찰합니다. 이기면 ${BT[q.t].n} 사업 인가와 공장을 모두 얻습니다.`,
    choices: (S, q) => {
      const P = P_(S);
      const bid = k => ({t: `${Math.round(k * 100)}%에 입찰 — ${fmtMoney(q.book * k)}`, d: k >= 1.1 ? '이길 가능성이 큼' : k >= 0.9 ? '해 볼 만함' : '싸게 노림', dis: P.cash + Math.max(0, creditLimit(S, P) - debtOf(P)) < q.book * k ? '현금과 대출 여력이 모자랍니다' : null,
        fx: (S, P) => privatizeResolve(S, q, k)});
      return [bid(0.8), bid(1.0), bid(1.25), {t: '입찰하지 않는다', d: '', fx: (S, P) => privatizeResolve(S, q, 0)}];
    }},
  slush_hit: {title: () => '불법 정치 자금 수사', text: () => '우리 회사가 건넨 불법 정치 자금이 드러났습니다. 회장이 법정에 섭니다.',
    choices: () => [{t: '사과하고 벌금을 낸다', d: '현금 −(매출 1달 치), 여론 −12, 정부 관계 −10', need: (S, P, q) => revOf(P), fx: (S, P) => { cashHit(S, P, revOf(P), '벌금'); P.opinion -= 12; P.gov -= 10; P.slush = 0; P.polf = 0; }}]},
  slush_clean: {title: () => '불법 정치 자금 수사', text: () => '우리 회사는 수사망에 걸리지 않았습니다. 깨끗한 기업이라는 평판이 생깁니다.', choices: () => [{t: '확인', d: '여론 +6', fx: (S, P) => { P.opinion += 6; }}]},
  dismantle_p: {title: () => '반독점 소송', text: () => '법무부가 우리 회사를 반독점법 위반으로 기소했습니다. 법원이 회사 분할을 명령할 수 있습니다.',
    choices: () => [{t: '동의 명령으로 합의한다', d: '현금 −(매출 3달 치), 정부 관계 +35', need: (S, P, q) => revOf(P) * 3, fx: (S, P) => { cashHit(S, P, revOf(P) * 3, '합의금·소송비'); P.gov += 35; P.slush += 6; }},
      {t: '끝까지 다툰다', d: '패소: 계열사 1/3이 다른 기업에 넘어감', fx: (S, P) => { const ts = ownedTypes(S, P); ts.slice(0, Math.ceil(ts.length / 3)).forEach(t => { S.bld.filter(b => b.o === 'p' && b.t === t).forEach(b => giveToAI(S, b, 'p')); P.ch = P.ch.filter(x => x !== t); }); P.opinion += 10; }}]},
  strike: {title: () => '노사 분규', text: (S, q) => `${BT[q.t].n} 노동조합이 파업에 들어갔습니다.`,
    choices: (S, q) => [{t: '임금을 올려 준다', d: '임금 수준 +10%(최대 +20%), 노사 관계 +15', fx: (S, P) => { P.wagePol = Math.min(2, P.wagePol + 1); P.labor += 15; }},
      {t: '버틴다', d: '두 달 동안 그 업종 처리량 −35%, 여론 −4', fx: (S, P) => { addMod(S, {id: 'strike_' + q.t, n: '파업', co: 'p', strike: q.t, months: 2}); P.opinion -= 4; P.labor += 3; }}]}
};

// 연방 상속세 최고 세율 근사(1916 10% → 1935 70% → 1977 70% → 1982~ 하락 → 2013~ 40%)
function estateRate(yf) { return kf([[1916, 0.1], [1924, 0.4], [1932, 0.45], [1935, 0.7], [1941, 0.77], [1977, 0.7], [1982, 0.65], [1985, 0.55], [2002, 0.5], [2007, 0.45], [2013, 0.4], [2026, 0.4]], yf); }
function privatizeResolve(S, q, k) {
  const P = P_(S);
  const bids = [];
  if (k > 0) bids.push({c: P, v: q.book * k * (1 + P.gov / 500)});
  aliveAI(S).forEach(c => { const v = q.book * (0.75 + rng(S) * 0.55); if (c.cash + Math.max(0, creditLimit(S, c) - debtOf(c)) * 0.5 > v && v < Math.max(0, equityOf(S, c)) * 0.4) bids.push({c, v: v * (1 + c.gov / 500)}); });
  if (!bids.length) { logMsg(S, 'hist', `${q.label} 매각이 유찰되었습니다.`); return; }
  bids.sort((a, b) => b.v - a.v);
  const W = bids[0].c, price = bids[0].v / (1 + W.gov / 500);
  if (W.id !== 'p') { logMsg(S, 'hist', `${q.label} 매각: 우리 회사는 낙찰받지 못했습니다.`); return; } // 역사대로의 인수자는 history.js 대본이 정한다
  S.flags['privWon_' + q.t] = 1;
  if (W.cash < price) borrow(S, W, price - W.cash + 1);
  W.cash -= price;
  if (!W.ch.includes(q.t)) W.ch.push(q.t);
  if (q.t === 'steel') W.privSteel = true;
  if (W.id === 'p') S.flags.privWon = 1;
  S.bld.filter(b => b.o === 'gov' && b.t === q.t).forEach(b => { b.o = W.id; b.book = price * b.lv / Math.max(1, levelsOf(S, W.id, q.t) + b.lv); });
  S.cos.gov.lost = (S.cos.gov.lost || []).concat([q.t]);
  logMsg(S, W.ai ? 'hist' : 'biz', `${q.label} 매각: ${W.n}이(가) ${fmtMoney(price)}에 인수했습니다.`);
}

/* ── 사건 실행 ─────────────────────────── */
function runEvents(S) {
  const yf = yearF(S), y = Math.floor(yf + 1e-9), m = S.t % 12 + 1;
  EVENTS.forEach(e => {
    if (S.evDone[e.id] || e.y !== y || e.m !== m) return;
    S.evDone[e.id] = 1;
    if (e.on) e.on(S);
    logMsg(S, 'hist', `${y}년 ${m}월 ${e.title}`);
    if (e.choices && P_(S).alive && (!e.cond || e.cond(S))) S.queue.push({id: e.id});
  });
  const P = P_(S);
  if (!P.alive) return;
  RANDOM.forEach(e => {
    if (!e.p || rng(S) >= e.p || !e.cond(S, P)) return;
    if (S.queue.some(q => q.id === e.id)) return;
    const q = {id: e.id};
    if (e.setup) e.setup(S, q);
    if (!q.skip) S.queue.push(q);
  });
  // 노사 분규(1877년 철도 대파업 이후, 1930년대 산별 노조 시기에 가장 잦다)
  if (yf >= 1877 && totalLevels(S, 'p') >= 4) {
    const base = yf < 1934 ? 0.03 : yf < 1950 ? 0.05 : yf < 1981 ? 0.03 : 0.012;
    const fx = coFx(S, P);
    if (rng(S) < base * (100 - P.labor) / 60 * (1 + (fx.strike || 0)) * (typeof strikeMul === 'function' ? strikeMul(S) : 1)) {
      const ts = ownedTypes(S, P).filter(t => GD[BT[t].g].c !== 'srv' || t === 'construction');
      if (ts.length) S.queue.push({id: 'strike', t: pick(S, ts)});
    }
  }
}
function evDef(q) { return EVK[q.id] || RNK[q.id] || SPECIAL[q.id]; }
function evView(S, q) { // 화면에 보여 줄 제목·글·선택지
  const e = evDef(q); if (!e) return null;
  const f = (v) => typeof v === 'function' ? v(S, q) : v;
  const title = f(e.title), text = q.text || f(e.text) || '';
  let choices = typeof e.choices === 'function' ? e.choices(S, q) : (e.choices || [{t: '확인', d: ''}]);
  const yr = EVK[q.id] ? e.y : null;
  const P = P_(S);
  choices = choices.map(c => {
    const o = Object.assign({}, c);
    if (typeof o.dis === 'function') o.dis = o.dis(S, P, q);
    if (o.need && !o.dis) { const v = o.need(S, P, q); o.cost = v; if (v > 0 && P.cash < v) o.dis = `현금이 모자랍니다(${fmtMoney(v)} 필요)`; }
    return o;
  });
  if (choices.length && choices.every(c => c.dis)) choices[choices.length - 1].dis = null;
  return {title, text, choices, year: yr, hist: !!EVK[q.id]};
}
function resolveEvent(S, idx) {
  const q = S.queue[0]; if (!q) return;
  const v = evView(S, q); const P = P_(S);
  if (!v) { S.queue.shift(); return; }
  const c = v.choices[Math.min(idx, v.choices.length - 1)];
  if (c.dis) return false;
  if (c.fx) c.fx(S, P, q);
  P.gov = clamp(P.gov, 0, 100); P.opinion = clamp(P.opinion, 0, 100); P.labor = clamp(P.labor, 0, 100); P.prosper = clamp(P.prosper, 0, 100); P.infl = Math.max(0, P.infl);
  if (!c.keep || evView(S, q).choices.length <= 1) S.queue.shift();
  return true;
}
