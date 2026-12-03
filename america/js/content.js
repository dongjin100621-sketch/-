'use strict';
/* 자본의 대륙 — 추가 콘텐츠: 항공·방산·관광 산업의 역사 사건, 수주, 금리·인구 관련 사건
   역사 사건의 연도와 줄거리는 실제 흐름을 본떴고, 효과 수치는 게임용 근사다. 실존 기업은 history.js의 실제 기업으로 나온다. */
TENDERS.push(
  {y: 1892, n: '시카고 만국 박람회 숙박', t: 'hotel', size: 0.4, months: 12},
  {y: 1926, n: '항공 우편 노선 계약', t: 'airline', size: 0.4, months: 36, d: '항공 우편법(1925)으로 우정청이 우편 비행 노선을 민간에 맡기기 시작했다.'},
  {y: 1931, n: '로스앤젤레스 올림픽 선수촌·숙박', t: 'hotel', size: 0.4, months: 12},
  {y: 1941, n: '무기 대여법 군수품 공급', t: 'defense', size: 4, months: 48, ov: 1, d: '영국·소련 등 연합국에 무기를 빌려주는 법(1941).'},
  {y: 1950, n: '한국 전쟁 탄약·장비', t: 'defense', size: 3, months: 36},
  {y: 1952, n: '민간 예비 항공단 전세 수송', t: 'airline', size: 0.6, months: 24},
  {y: 1962, n: '전술 전투기 대량 조달', t: 'defense', size: 3, months: 60},
  {y: 1983, n: '로스앤젤레스 올림픽 숙박·연회', t: 'hotel', size: 0.6, months: 18},
  {y: 1985, n: '해외 군사 판매(동맹국 전투기)', t: 'defense', size: 2.5, months: 48, ov: 1},
  {y: 1995, n: '애틀랜타 올림픽 숙박', t: 'hotel', size: 0.6, months: 18},
  {y: 2024, n: '방공 미사일 증산', t: 'defense', size: 4, months: 48},
  {y: 2024, n: '항공 화물 장기 운송 계약', t: 'airline', size: 1.5, months: 36, ov: 1}
);
GENERIC_T.push(
  {n: '군 전세 수송 계약', t: 'airline', from: 1951, to: 2027, size: [0.3, 0.9], months: [12, 24]},
  {n: '박람회·국제 행사 숙박·연회', t: 'hotel', from: 1870, to: 2027, size: [0.3, 0.8], months: [6, 18]},
  {n: '우편·군수 화물 철도 운송', t: 'railroad', from: 1840, to: 1970, size: [0.4, 1.2], months: [12, 36]}
);
const EVENTS3 = [
  {id: 'e1926_airmail', y: 1926, m: 2, title: '항공 우편 노선 민간 위탁', text: '우정청이 항공 우편 노선을 민간 항공사에 입찰로 맡기기 시작했습니다. 우편 계약이 항공사의 첫 밥줄이 됩니다.',
    choices: [{t: '우편 노선에 입찰한다', d: '현금 −(매출 0.2달 치), 항공사 인가, 시카고에 항공사 1단계, 정부 관계 +3 (정부 관계 40 이상)', need: (S, P) => revOf(P) * 0.2,
      dis: (S, P) => P.gov < 40 ? '정부 관계 40 이상 필요' : null,
      fx: (S, P) => { cashHit(S, P, revOf(P) * 0.2, '우편 노선 입찰'); freeCharter(S, P, 'airline'); const r = mainSite('il-chicago', 'airline'); if (r) addBuilding(S, 'p', 'airline', r, 1, true); P.gov += 3; }},
      {t: '지켜본다', d: '다른 기업이 가져간다'}]},
  {id: 'e1933_gold', y: 1933, m: 4, title: '금 보유 금지·달러 평가 절하', text: '정부가 개인의 금 보유를 금지하고, 이듬해 금값을 온스당 20.67달러에서 35달러로 올렸습니다. 달러 값이 떨어져 수출이 쉬워집니다.',
    choices: [{t: '확인', d: '달러 약세(실질 환율 상승)로 수출이 유리해지고, 파운드 빚은 불어납니다'}]},
  {id: 'e1938_caa', y: 1938, m: 6, title: '민간 항공법', text: '연방 민간 항공 위원회가 항공 노선과 요금을 정하게 되었습니다. 새 항공사는 들어오기 어렵지만 기존 항공사는 안정됩니다.',
    on: S => addMod(S, {id: 'caa', n: '항공 규제', months: 480, tp: {airline: 0.03}}), choices: [{t: '확인', d: '항공사 처리량 +3%'}]},
  {id: 'e1940_arsenal', y: 1940, m: 12, title: '민주주의의 병기고', text: '대통령이 라디오 연설에서 미국이 연합국의 무기 공장이 되겠다고 선언했습니다. 군수 계약이 쏟아집니다.',
    choices: [{t: '군수 생산에 참여한다', d: '방산 공장 인가(정부 관계 45 이상), 정부 관계 +4', dis: (S, P) => P.gov < 45 ? '정부 관계 45 이상 필요' : null,
      fx: (S, P) => { freeCharter(S, P, 'defense'); P.gov += 4; }}, {t: '민수 사업에 집중한다', d: ''}]},
  {id: 'e1958_jet', y: 1958, m: 10, title: '제트 여객기 대서양 취항', text: '제트 여객기가 뉴욕–유럽 노선에 들어갔습니다. 대서양 횡단이 하룻밤 거리가 됩니다.',
    on: S => addMod(S, {id: 'jet58', n: '제트 시대', months: 120, dem: {air: 0.15, tourism: 0.05}, exp: {planes: 0.1}}), choices: [{t: '확인', d: '항공 수요 +15%, 항공기 수출 +10%'}]},
  {id: 'e1961_mic', y: 1961, m: 1, title: '군산 복합체 경고', text: '물러나는 대통령이 고별 연설에서 군과 군수 산업의 결합이 지나친 영향력을 가질 수 있다고 경고했습니다.',
    on: S => Object.values(S.cos).forEach(C => { if (owns(S, C, 'defense')) C.opinion -= 2; }), choices: [{t: '확인', d: '방산 기업 여론 −2'}]},
  {id: 'e1970_jumbo', y: 1970, m: 1, title: '점보 여객기 취항', text: '400석이 넘는 대형 여객기가 취항해 비행기 표값이 내려갑니다. 해외여행이 대중화됩니다.',
    on: S => addMod(S, {id: 'jumbo', n: '점보 여객기', months: 120, dem: {air: 0.1, tourism: 0.06}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1971_amtrak', y: 1971, m: 5, title: '여객 철도 공사 출범', text: '적자에 시달리던 철도 회사들이 장거리 여객 사업을 새 연방 공사에 넘겼습니다. 화물에 집중할 수 있습니다.',
    on: S => addMod(S, {id: 'amtrak', n: '여객 분리', months: 240, tp: {railroad: 0.04}}), choices: [{t: '확인', d: '철도 처리량 +4%'}]},
  {id: 'e1976_bicentennial', y: 1976, m: 7, title: '건국 200주년', text: '독립 선언 200주년을 맞아 전국에서 기념 행사가 열리고 관광객이 몰립니다.', on: S => addMod(S, {id: 'bicent', n: '200주년 특수', months: 6, dem: {tourism: 0.08, retail: 0.02}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1984_olympics', y: 1984, m: 7, title: '로스앤젤레스 올림픽', text: '세금 대신 중계권·기업 후원으로 치러 흑자를 낸 올림픽입니다. 스포츠 마케팅 시대가 열립니다.', on: S => addMod(S, {id: 'la84', n: '올림픽 특수', months: 6, dem: {tourism: 0.08, content: 0.05}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1986_shuttle', y: 1986, m: 1, title: '우주 왕복선 폭발', text: '우주 왕복선이 발사 73초 만에 폭발해 승무원 7명이 숨졌습니다. 부품 업체의 안전 관리가 도마에 오릅니다.',
    on: S => Object.values(S.cos).forEach(C => { if (owns(S, C, 'aircraft')) C.opinion -= 3; }), choices: [{t: '확인', d: '항공우주 기업 여론 −3'}]},
  {id: 'e1997_asia', y: 1997, m: 11, title: '아시아 외환 위기', text: '태국에서 시작된 외환 위기가 한국·인도네시아로 번졌습니다. 아시아 수요가 줄고 값싼 아시아 철강·전자 제품이 밀려옵니다.',
    on: S => addMod(S, {id: 'asia97', n: '아시아 위기', months: 18, exp: {'*': -0.04}, imp: {steel: 0.1, electronics: 0.05}}), choices: [{t: '확인', d: '수출 수요 −4%, 철강 수입 증가'}]},
  {id: 'e2003_sars', y: 2003, m: 4, title: '사스 유행', text: '중증 급성 호흡기 증후군이 아시아에 번져 태평양 하늘길이 한산해졌습니다.',
    on: S => addMod(S, {id: 'sars', n: '사스', months: 6, dem: {air: -0.08}, exp: {tourism: -0.1}}), choices: [{t: '확인', d: '항공·관광 수요 감소'}]},
  {id: 'e2017_travel', y: 2017, m: 1, title: '입국 제한 행정 명령', text: '몇몇 나라 국민의 입국을 막는 행정 명령이 나와 공항에서 혼란이 벌어지고, 외국인 관광이 주춤합니다.',
    on: S => addMod(S, {id: 'travel17', n: '입국 제한', months: 24, exp: {tourism: -0.05}}), choices: [{t: '확인', d: '관광 수출 수요 −5%'}]},
  {id: 'e2019_grounding', y: 2019, m: 3, title: '신형 여객기 운항 정지', text: '잇따른 추락 사고 뒤 세계 각국이 한 기종의 신형 여객기 운항을 멈췄습니다(2020년 말 재개).',
    on: S => { addMod(S, {id: 'ground19', n: '여객기 운항 정지', months: 20, exp: {planes: -0.15}}); Object.values(S.cos).forEach(C => { if (owns(S, C, 'aircraft')) C.opinion -= 3; }); }, choices: [{t: '확인', d: '항공기 수출 −15%'}]},
  {id: 'e2020_covid_air', y: 2020, m: 3, title: '하늘길이 막히다', text: '나라마다 국경을 닫아 여객기가 공항에 줄지어 섰습니다. 항공사들은 여객기 좌석을 뜯어 화물을 싣습니다.',
    choices: [{t: '여객기를 화물기로 돌린다', d: '현금 −(매출 0.1달 치), 18달 동안 우리 항공 가격 +15%', need: (S, P) => revOf(P) * 0.1, dis: (S, P) => owns(S, P, 'airline') ? null : '항공사가 없습니다',
      fx: (S, P) => { cashHit(S, P, revOf(P) * 0.1, '화물기 개조'); addMod(S, {id: 'cargo', n: '항공 화물 특수', co: 'p', months: 18, price: {air: 0.15}}); }}, {t: '확인', d: ''}]},
  {id: 'e2022_rate', y: 2022, m: 6, title: '자이언트 스텝 금리 인상', text: '물가를 잡으려 연방 준비 제도가 1994년 이후 처음으로 기준 금리를 한 번에 0.75%p 올렸습니다. 변동 금리로 빌린 기업과 가계가 긴장합니다.',
    choices: [{t: '빚을 줄인다', d: '현금의 30%로 빚 상환, 번영도 +2', fx: (S, P) => { repay(S, P, Math.max(0, P.cash) * 0.3); P.prosper += 2; }}, {t: '고정 금리 회사채로 갈아탄다', d: '회사채 발행(가능하면) 후 은행 빚 상환', fx: (S, P) => { if (typeof issueBond === 'function') { const g = issueBond(S, P, Math.min(P.bank, Math.max(0, creditLimit(S, P) * 1.25 - debtOf(P)) * 0.5)); if (g) repay(S, P, g); } }}, {t: '확인', d: ''}]},
  {id: 'e2022_arms', y: 2022, m: 4, title: '동맹국 무기 수요 급증', text: '유럽에서 전쟁이 벌어지자 동맹국들이 미국산 방공 미사일·포탄·전투기를 대량으로 주문합니다.',
    on: S => addMod(S, {id: 'arms22', n: '방산 수출 붐', months: 36, exp: {arms: 0.2}}), choices: [{t: '확인', d: '방산 수출 수요 +20%'}]},
  {id: 'e2024_birth', y: 2024, m: 4, title: '출산율 사상 최저', text: '합계 출산율이 1.6명대로 떨어져 사상 최저를 기록했습니다. 이민이 없으면 일할 사람이 줄어듭니다.',
    choices: [{t: '육아 휴직·보육 지원 확대', d: '현금 −(매출 0.2달 치), 여론 +5, 노사 관계 +5', need: (S, P) => revOf(P) * 0.2, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.2, '육아 지원'); P.opinion += 5; P.labor += 5; }}, {t: '확인', d: ''}]}
];
const RANDOM3 = [
  {id: 'r_layoff', p: 0.004, cond: (S, P) => yearF(S) >= 1870 && S.nat.unemp > S.nat.u0 * 1.2 && totalLevels(S, 'p') >= 8, title: '구조 조정 압박',
    setup: (S, q) => { q.text = `실업률이 ${pct(S.nat.unemp, 1)}까지 올랐습니다. 채권자와 주주는 인력 감축을 요구하고, 노조는 고용 보장을 요구합니다.`; },
    choices: [{t: '고용을 지킨다', d: '여론 +5, 노사 관계 +6, 번영도 −3', fx: (S, P) => { P.opinion += 5; P.labor += 6; P.prosper -= 3; }},
      {t: '정리 해고한다', d: '1년 동안 인건비 −8%(경공업·중공업), 여론 −6, 노사 관계 −8', fx: (S, P) => { addMod(S, {id: 'lay_' + S.t, n: '정리 해고', co: 'p', months: 12, cfx: {lightWage: -0.08}}); P.opinion -= 6; P.labor -= 8; }}]},
  {id: 'r_rating', p: 0.003, cond: (S, P) => yearF(S) >= 1909 && P.rating && ['BB', 'B', 'CCC'].includes(P.rating), title: '신용 평가사 경고',
    setup: (S, q) => { q.text = `신용 평가사가 우리 회사 등급(${S.cos.p.rating})을 더 낮출 수 있다고 경고했습니다.`; },
    choices: [{t: '자산을 팔아 빚을 줄인다', d: '가장 이익이 적은 공장 1단계 매각, 그 돈으로 빚 상환', fx: (S, P) => { const bs = S.bld.filter(b => b.o === 'p' && b.lv > 0).sort((a, b) => a.pr - b.pr); if (bs[0]) { const v = levelBook(S, bs[0]) * 0.5; bs[0].lv--; bs[0].book = Math.max(0, (bs[0].book || 0) - levelBook(S, bs[0])); P.cash += v; repay(S, P, v); } }},
      {t: '버틴다', d: '여론 −2', fx: (S, P) => { P.opinion -= 2; }}]},
  {id: 'r_ovrisk', p: 0.003, cond: (S, P) => S.bld.some(b => b.o === 'p' && b.lv > 0 && isOv(b.r)), title: '해외 법인 세무 조사',
    setup: (S, q) => { const bs = S.bld.filter(b => b.o === 'p' && b.lv > 0 && isOv(b.r)); q.r = pick(S, bs).r; q.text = `${regionName(q.r)} 당국이 우리 현지 법인의 이전 가격을 문제 삼아 세무 조사를 벌입니다.`; },
    choices: [{t: '추징금을 낸다', d: '현금 −(매출 0.15달 치)', need: (S, P) => revOf(P) * 0.15, fx: (S, P) => cashHit(S, P, revOf(P) * 0.15, '해외 추징금')},
      {t: '현지 정부와 다툰다', d: '1년 동안 그 거점 판매 가격 −10%', fx: (S, P, q) => addMod(S, {id: 'ovtax_' + S.t, n: '현지 세무 분쟁', months: 12, ovP: {[q.r]: -0.1}})}]}
];
EVENTS3.forEach(e => { EVENTS.push(e); EVK[e.id] = e; });
RANDOM3.forEach(e => { RANDOM.push(e); RNK[e.id] = e; });
