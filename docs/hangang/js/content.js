'use strict';
/* 한강의 기적 — 추가 콘텐츠: 항공·방산·관광 산업의 역사 사건, 수주, 금리·환율·인구 관련 사건
   역사 사건의 연도와 줄거리는 실제 흐름을 본떴고, 효과 수치는 게임용 근사다. 실존 기업은 history.js의 실제 그룹으로 나온다. */
TENDERS.push(
  {y: 1974, n: '율곡 사업 1차 장비 조달', t: 'defense', size: 1.2, months: 36, d: '자주 국방을 위한 무기 국산화 사업.'},
  {y: 1981, n: '중동 왕실 전용기 정비·운항 계약', t: 'airline', size: 0.6, months: 24, ov: 1},
  {y: 1986, n: '아시안 게임 선수단 숙박', t: 'hotel', size: 0.5, months: 12},
  {y: 1987, n: '올림픽 공식 항공 운송', t: 'airline', size: 0.8, months: 18},
  {y: 1999, n: '고등 훈련기 개발 사업', t: 'defense', size: 2.5, months: 72},
  {y: 2001, n: '인천국제공항 화물 터미널 운영', t: 'airline', size: 1.2, months: 36},
  {y: 2011, n: '고등 훈련기 해외 수출', t: 'defense', size: 1.5, months: 36, ov: 1},
  {y: 2016, n: '평창 올림픽 선수촌·숙박', t: 'hotel', size: 0.8, months: 24},
  {y: 2023, n: '중동 방공 체계 수출', t: 'defense', size: 4, months: 48, ov: 1},
  {y: 2024, n: '항공 화물 장기 운송 계약', t: 'airline', size: 1.5, months: 36, ov: 1}
);
GENERIC_T.push(
  {n: '군 장비 정기 조달', t: 'defense', from: 1976, to: 2027, size: [0.4, 1.2], months: [18, 36]},
  {n: '전세기·화물기 운항 계약', t: 'airline', from: 1975, to: 2027, size: [0.3, 0.9], months: [12, 24], ov: 1},
  {n: '국제 행사 숙박·연회', t: 'hotel', from: 1975, to: 2027, size: [0.3, 0.8], months: [6, 18]}
);
const EVENTS3 = [
  {id: 'e1969_kal', y: 1969, m: 3, title: '국영 항공사 민영화', text: '적자에 시달리던 국영 항공사를 정부가 민간에 넘기려 합니다. 비행기 몇 대와 김포 노선이 딸려 옵니다.',
    on: S => { const T = S.cos.taebaek; if (T && T.alive) { freeCharter(S, T, 'airline'); } },
    choices: [{t: '인수한다', d: '현금 −300억, 항공사 인가와 김포 항공사 2단계, 정부 관계 +5 (정부 관계 40 이상)', need: () => 300,
      dis: (S, P) => P.gov < 40 ? '정부 관계 40 이상 필요' : null,
      fx: (S, P) => { cashHit(S, P, 300, '항공사 인수'); freeCharter(S, P, 'airline'); addBuilding(S, 'p', 'airline', mainSite('k11160', 'airline'), 2, true); P.gov += 5; }},
      {t: '사양한다', d: '다른 그룹이 가져간다'}]},
  {id: 'e1973_defense', y: 1973, m: 4, title: '방위 산업 육성', text: '정부가 자주 국방을 내걸고 소총·탄약부터 무기를 국산화하기로 했습니다. 방산 업체로 지정되면 일감과 저리 자금이 보장됩니다.',
    choices: [{t: '방산 업체 지정을 신청한다', d: '방산 공장 인가(정부 관계 45 이상), 정부 관계 +4, 여론 −2', dis: (S, P) => P.gov < 45 ? '정부 관계 45 이상 필요' : null,
      fx: (S, P) => { freeCharter(S, P, 'defense'); P.gov += 4; P.opinion -= 2; }}, {t: '민수 사업에 집중한다', d: ''}]},
  {id: 'e1978_tour', y: 1978, m: 1, title: '외래 관광객 100만 명', text: '한 해 외국인 관광객이 처음으로 100만 명을 넘었습니다. 호텔이 모자랍니다.',
    on: S => addMod(S, {id: 'tour78', n: '관광 붐', months: 36, exp: {tourism: 0.15}}), choices: [{t: '확인', d: '관광 수출 수요 +15%'}]},
  {id: 'e1983_kal007', y: 1983, m: 9, title: '여객기 격추 사건', text: '항로를 벗어난 여객기가 격추되어 승객 전원이 숨졌습니다. 항공 안전과 안보 불안이 커집니다.',
    on: S => addMod(S, {id: 'kal007', n: '항공 안보 불안', months: 12, exp: {air: -0.1, tourism: -0.08}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1988_airline2', y: 1988, m: 2, title: '제2 민항 출범', text: '정부가 두 번째 국적 항공사를 허가했습니다. 항공 시장에 경쟁이 시작됩니다.',
    choices: [{t: '항공업에 뛰어든다', d: '항공사 인가(영향력 −40, 정부 관계 40 이상)', dis: (S, P) => P.gov < 40 ? '정부 관계 40 이상 필요' : P.infl < 40 ? '영향력이 모자랍니다' : null,
      fx: (S, P) => { P.infl -= 40; freeCharter(S, P, 'airline'); }}, {t: '지켜본다', d: ''}]},
  {id: 'e1993_daejeon', y: 1993, m: 8, title: '대전 세계 박람회', text: '대전에서 세계 박람회가 열려 관람객 1,400만 명이 몰렸습니다.',
    on: S => addMod(S, {id: 'expo93', n: '박람회 특수', months: 4, dem: {tourism: 0.2, retail: 0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1997_kal801', y: 1997, m: 8, title: '괌 여객기 추락', text: '여객기가 괌에서 추락해 많은 사람이 숨졌습니다. 항공 안전 등급이 떨어집니다.',
    on: S => { addMod(S, {id: 'guam', n: '항공 안전 불신', months: 18, exp: {air: -0.12}}); Object.values(S.cos).forEach(C => { if (owns(S, C, 'airline')) C.opinion -= 4; }); }, choices: [{t: '확인', d: '항공 수출 수요 −12%, 항공사 여론 −4'}]},
  {id: 'e1997_fx', y: 1997, m: 11, title: '환율 폭등', text: '외환 보유고가 바닥나 원화 값이 반 토막 났습니다. 달러 빚을 진 기업들의 부채가 하룻밤 새 두 배가 되었습니다.',
    on: S => { const P = S.cos.p; if (P.usd > 0) logMsg(S, 'warn', `외화 빚이 원화로 ${fmtMoney(P.usd * 1.6)} 수준까지 불어날 수 있습니다.`); },
    choices: [{t: '외화 빚을 서둘러 갚는다', d: '가진 현금으로 외화 빚 상환', fx: (S, P) => { if (typeof repayUSD === 'function') repayUSD(S, P, Math.max(0, P.cash)); }}, {t: '버틴다', d: ''}]},
  {id: 'e2001_icn', y: 2001, m: 3, title: '인천국제공항 개항', text: '영종도에 24시간 운영하는 국제공항이 문을 열었습니다. 동북아 항공·물류 허브를 노립니다.',
    on: S => addMod(S, {id: 'icn', n: '인천국제공항', months: 120, exp: {air: 0.12, shipping: 0.03}, tp: {airline: 0.05}}), choices: [{t: '확인', d: '항공 수출 수요 +12%, 항공사 처리량 +5% · 인천 중구에 항공사를 지을 수 있음'}]},
  {id: 'e2003_sars', y: 2003, m: 4, title: '사스 유행', text: '중증 급성 호흡기 증후군이 아시아에 번져 하늘길이 한산해졌습니다.',
    on: S => addMod(S, {id: 'sars', n: '사스', months: 6, exp: {air: -0.3, tourism: -0.25}}), choices: [{t: '확인', d: '항공·관광 수출 수요 급감'}]},
  {id: 'e2005_lcc', y: 2005, m: 8, title: '저비용 항공사 등장', text: '값싼 항공권을 내건 신생 항공사들이 등장했습니다.',
    on: S => addMod(S, {id: 'lcc', n: '저비용 항공 경쟁', months: 120, dem: {air: 0.15}, wp: {air: -0.06}}), choices: [{t: '확인', d: '항공 수요 +15%, 항공 가격 −6%'}]},
  {id: 'e2008_lehman_fx', y: 2008, m: 10, title: '금융 위기 환율 급등', text: '세계 금융 위기로 달러가 귀해져 원/달러 환율이 1,400원을 넘었습니다. 키코(KIKO) 통화 옵션에 가입한 중소기업들이 무너집니다.',
    choices: [{t: '수출 단가를 낮춰 점유율을 늘린다', d: '1년 동안 우리 소비재 가격 −4%, 번영도 +3', fx: (S, P) => { addMod(S, {id: 'fxpush', n: '환율 효과 공세', co: 'p', months: 12, price: {cars: -0.04, electronics: -0.04, phones: -0.04}}); P.prosper += 3; }}, {t: '이익을 챙긴다', d: ''}]},
  {id: 'e2010_g20', y: 2010, m: 11, title: '서울 G20 정상 회의', text: '서울에서 주요 20개국 정상 회의가 열렸습니다.', on: S => addMod(S, {id: 'g20', n: 'G20 특수', months: 3, dem: {tourism: 0.08}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2012_hallyu', y: 2012, m: 9, title: '한류 관광 붐', text: '아이돌 음악이 세계를 휩쓸면서 외국인 관광객이 1,000만 명을 넘었습니다. 면세점 앞에 줄이 늘어섭니다.',
    on: S => addMod(S, {id: 'hallyu', n: '한류 관광', months: 48, exp: {tourism: 0.2, retail: 0.03}}), choices: [{t: '확인', d: '관광 수출 수요 +20%'}]},
  {id: 'e2014_sewol', y: 2014, m: 4, title: '여객선 참사', text: '여객선이 침몰해 수학여행 길의 학생 등 300여 명이 숨졌습니다. 온 나라가 슬픔에 잠기고 안전 규제가 강화됩니다.',
    on: S => { addMod(S, {id: 'sewol', n: '추모·안전 규제', months: 8, dem: {tourism: -0.12, retail: -0.03, content: -0.05}}); Object.values(S.cos).forEach(C => { if (owns(S, C, 'shipping')) C.opinion -= 3; }); },
    choices: [{t: '안전 점검과 성금', d: '현금 −(매출 0.2달 치), 여론 +5', need: (S, P) => revOf(P) * 0.2, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.2, '성금·안전 점검'); P.opinion += 5; }}, {t: '확인', d: ''}]},
  {id: 'e2017_thaad_tour', y: 2017, m: 3, title: '단체 관광 금지', text: '중국이 한국 단체 관광을 막아 면세점과 호텔이 텅 비었습니다.',
    on: S => addMod(S, {id: 'thaadtour', n: '단체 관광 금지', months: 36, exp: {tourism: -0.35}}), choices: [{t: '확인', d: '관광 수출 수요 −35%'}]},
  {id: 'e2018_pyeongchang', y: 2018, m: 2, title: '평창 동계 올림픽', text: '평창에서 동계 올림픽이 열렸습니다. 강원도로 가는 고속 철도가 놓였습니다.',
    on: S => addMod(S, {id: 'pc18', n: '동계 올림픽 특수', months: 4, dem: {tourism: 0.12}, exp: {tourism: 0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2020_covid_air', y: 2020, m: 3, title: '하늘길이 막히다', text: '나라마다 국경을 닫아 여객기가 공항에 줄지어 섰습니다. 항공사들은 여객기 좌석을 뜯어 화물을 싣습니다.',
    choices: [{t: '여객기를 화물기로 돌린다', d: '현금 −(매출 0.1달 치), 18달 동안 우리 항공 가격 +15%', need: (S, P) => revOf(P) * 0.1, dis: (S, P) => owns(S, P, 'airline') ? null : '항공사가 없습니다',
      fx: (S, P) => { cashHit(S, P, revOf(P) * 0.1, '화물기 개조'); addMod(S, {id: 'cargo', n: '항공 화물 특수', co: 'p', months: 18, price: {air: 0.15}}); }}, {t: '확인', d: ''}]},
  {id: 'e2022_rate', y: 2022, m: 7, title: '빅 스텝 금리 인상', text: '물가를 잡으려 한국은행이 처음으로 기준 금리를 한 번에 0.5%p 올렸습니다. 변동 금리로 빌린 기업과 가계가 긴장합니다.',
    choices: [{t: '빚을 줄인다', d: '현금의 30%로 빚 상환, 번영도 +2', fx: (S, P) => { repay(S, P, Math.max(0, P.cash) * 0.3); P.prosper += 2; }}, {t: '고정 금리 회사채로 갈아탄다', d: '회사채 발행(가능하면) 후 은행 빚 상환', fx: (S, P) => { if (typeof issueBond === 'function') { const g = issueBond(S, P, Math.min(P.bank, Math.max(0, creditLimit(S, P) * 1.25 - debtOf(P)) * 0.5)); if (g) repay(S, P, g); } }}, {t: '확인', d: ''}]},
  {id: 'e2022_kdef', y: 2022, m: 8, title: 'K-방산 대규모 수출 계약', text: '유럽 나라가 한국산 전차·자주포·전투기를 대량으로 사기로 했습니다.',
    on: S => addMod(S, {id: 'kdef', n: 'K-방산 붐', months: 36, exp: {arms: 0.2}}), choices: [{t: '확인', d: '방산 수출 수요 +20%'}]},
  {id: 'e2024_lowbirth', y: 2024, m: 2, title: '합계 출산율 0.72명', text: '출산율이 세계 최저를 다시 갈아 치웠습니다. 일할 사람이 줄어드는 시대가 다가옵니다.',
    choices: [{t: '직장 어린이집·육아 휴직 확대', d: '현금 −(매출 0.2달 치), 여론 +5, 노사 관계 +5', need: (S, P) => revOf(P) * 0.2, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.2, '육아 지원'); P.opinion += 5; P.labor += 5; }}, {t: '확인', d: ''}]}
];
const RANDOM3 = [
  {id: 'r_layoff', p: 0.004, cond: (S, P) => yearF(S) >= 1987 && S.nat.unemp > S.nat.u0 * 1.2 && totalLevels(S, 'p') >= 8, title: '구조 조정 압박',
    setup: (S, q) => { q.text = `실업률이 ${pct(S.nat.unemp, 1)}까지 올랐습니다. 채권단은 인력 감축을 요구하고, 노조는 고용 보장을 요구합니다.`; },
    choices: [{t: '고용을 지킨다', d: '여론 +5, 노사 관계 +6, 번영도 −3', fx: (S, P) => { P.opinion += 5; P.labor += 6; P.prosper -= 3; }},
      {t: '희망 퇴직을 받는다', d: '1년 동안 인건비 −8%(경공업·중공업), 여론 −6, 노사 관계 −8', fx: (S, P) => { addMod(S, {id: 'lay_' + S.t, n: '희망 퇴직', co: 'p', months: 12, cfx: {lightWage: -0.08}}); P.opinion -= 6; P.labor -= 8; }}]},
  {id: 'r_rating', p: 0.003, cond: (S, P) => yearF(S) >= 1985 && P.rating && ['BB', 'B', 'CCC'].includes(P.rating), title: '신용 평가사 경고',
    setup: (S, q) => { q.text = `신용 평가사가 우리 그룹 등급(${S.cos.p.rating})을 더 낮출 수 있다고 경고했습니다.`; },
    choices: [{t: '자산을 팔아 빚을 줄인다', d: '가장 이익이 적은 공장 1단계 매각, 그 돈으로 빚 상환', fx: (S, P) => { const bs = S.bld.filter(b => b.o === 'p' && b.lv > 0).sort((a, b) => a.pr - b.pr); if (bs[0]) { const v = levelBook(S, bs[0]) * 0.5; bs[0].lv--; bs[0].book = Math.max(0, (bs[0].book || 0) - levelBook(S, bs[0])); P.cash += v; repay(S, P, v); } }},
      {t: '버틴다', d: '여론 −2', fx: (S, P) => { P.opinion -= 2; }}]},
  {id: 'r_ovrisk', p: 0.003, cond: (S, P) => S.bld.some(b => b.o === 'p' && b.lv > 0 && isOv(b.r)), title: '해외 법인 세무 조사',
    setup: (S, q) => { const bs = S.bld.filter(b => b.o === 'p' && b.lv > 0 && isOv(b.r)); q.r = pick(S, bs).r; q.text = `${regionName(q.r)} 당국이 우리 현지 법인의 이전 가격을 문제 삼아 세무 조사를 벌입니다.`; },
    choices: [{t: '추징금을 낸다', d: '현금 −(매출 0.15달 치)', need: (S, P) => revOf(P) * 0.15, fx: (S, P) => cashHit(S, P, revOf(P) * 0.15, '해외 추징금')},
      {t: '현지 정부와 다툰다', d: '1년 동안 그 거점 판매 가격 −10%', fx: (S, P, q) => addMod(S, {id: 'ovtax_' + S.t, n: '현지 세무 분쟁', months: 12, ovP: {[q.r]: -0.1}})}]}
];
EVENTS3.forEach(e => { EVENTS.push(e); EVK[e.id] = e; });
RANDOM3.forEach(e => { RANDOM.push(e); RNK[e.id] = e; });
