'use strict';
/* 한강의 기적 — 사건
   역사 사건(EVENTS)은 정해진 연·월에 한 번 일어난다. on()은 선택과 상관없이 모두에게 적용되고, choices는 우리 그룹의 선택이다.
   무작위 사건(RANDOM)은 매달 확률로 일어난다. 대기열(S.queue)의 사건은 화면이 하나씩 보여 주고 resolveEvent로 고른다.
   역사 서술은 게임용 요약이다. 등장하는 그룹·인물은 모두 가상이다. */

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
function auctionPrivatize(S, t, label) { // 국영 기업 민영화: 우리 그룹 입찰 선택지를 만든다
  const lots = S.bld.filter(b => b.o === 'gov' && b.t === t && b.lv > 0);
  const book = lots.reduce((a, b) => a + b.lv * levelBook(S, b), 0);
  S.queue.push({id: 'privatize', t, label, book, lots: lots.map(b => b.id)});
}

const EVENTS = [
  {id: 'e1960_419', y: 1960, m: 4, title: '4·19 혁명', text: '부정 선거에 항의하는 시위로 자유당 정권이 무너졌습니다. 정국이 어수선해 소비가 위축됩니다.',
    on: S => addMod(S, {id: 'unrest60', n: '정국 혼란', months: 8, dem: {'*': -0.04}}),
    choices: [{t: '사태를 지켜본다', d: '변화 없음'}, {t: '새 정부 인사들과 줄을 댄다', d: '영향력 −10, 정부 관계 +8', fx: (S, P) => { P.infl -= 10; P.gov += 8; }}]},
  {id: 'e1961_516', y: 1961, m: 5, title: '5·16 군사 정변', text: '군부가 정권을 잡았습니다. 새 정부는 "경제 개발"을 내걸고 기업인들을 불러들이기 시작합니다.', choices: [{t: '확인', d: ''}]},
  {id: 'e1961_illicit', y: 1961, m: 6, title: '부정 축재 처리', text: '군사 정부가 기업인들을 부정 축재 혐의로 조사합니다. 기업인들은 벌금 대신 공장을 지어 국가에 바치겠다고 나섰습니다.',
    choices: [
      {t: '공장을 지어 헌납하겠다', d: '현금 −20%, 정부 관계 +20, 영향력 +15', need: (S, P, q) => Math.max(0, P.cash) * 0.2, fx: (S, P) => { cashHit(S, P, Math.max(0, P.cash) * 0.2, '공장 헌납'); P.gov += 20; P.infl += 15; }},
      {t: '벌금을 낸다', d: '현금 −30%, 정부 관계 +4', need: (S, P, q) => Math.max(0, P.cash) * 0.3, fx: (S, P) => { cashHit(S, P, Math.max(0, P.cash) * 0.3, '벌금'); P.gov += 4; }},
      {t: '버틴다', d: '정부 관계 −25, 번영도 −15 (총수 구속 위험)', fx: (S, P) => { P.gov -= 25; P.prosper -= 15; }}]},
  {id: 'e1962_plan', y: 1962, m: 1, title: '제1차 경제 개발 5개년 계획', text: '정부가 공업화 계획을 내놓았습니다. 수출 기업에는 낮은 금리의 정책 금융("수출 금융")이 나갑니다.',
    choices: [{t: '계획에 맞춰 투자하겠다', d: '정부 관계 +6', fx: (S, P) => { P.gov += 6; }}]},
  {id: 'e1962_cur', y: 1962, m: 6, title: '긴급 통화 조치', text: '화폐 단위가 환에서 원으로 바뀌고(10환 = 1원) 예금 일부가 묶였습니다.',
    on: S => Object.values(S.cos).forEach(C => { if (!C.state && C.cash > 0) C.cash *= 0.95; }), choices: [{t: '확인', d: '현금 −5%'}]},
  {id: 'e1964_exp', y: 1964, m: 11, title: '수출 1억 달러 달성', text: '연간 수출이 처음으로 1억 달러를 넘었습니다. 이날(11월 30일)은 "수출의 날"이 됩니다.',
    choices: [{t: '수출에 더 힘쓴다', d: '영향력 −10, 5년 동안 수출 가격 +4%', fx: (S, P) => { P.infl -= 10; addMod(S, {id: 'expday', n: '수출 진흥', co: 'p', months: 60, cfx: {exportP: 0.04}}); }},
      {t: '내수에 집중한다', d: '여론 +3', fx: (S, P) => { P.opinion += 3; }}]},
  {id: 'e1965_jp', y: 1965, m: 6, title: '한일 국교 정상화', text: '청구권 자금이 들어오고 일본 기업과의 기술 제휴 길이 열렸습니다. 반대 시위도 거셉니다.',
    on: S => addMod(S, {id: 'jpfund', n: '청구권 자금', months: 72, capex: {steel: -0.1, refinery: -0.05, fertilizer: -0.1}}),
    choices: [{t: '일본 기업과 기술 제휴', d: '현금 −(매출 2달 치), 지금 연구 중인 기술 진척 +40%', need: (S, P, q) => revOf(P) * 2, fx: (S, P) => { cashHit(S, P, revOf(P) * 2, '기술 도입료'); if (P.rnd.tgt) P.rnd.prog += techCost(S, P, P.rnd.tgt) * 0.4; else P.rnd.prog += 30; }},
      {t: '독자 노선', d: '여론 +5', fx: (S, P) => { P.opinion += 5; }}]},
  {id: 'e1966_vn', y: 1966, m: 1, title: '베트남 특수', text: '파병과 함께 군납·건설·수송 일감이 쏟아집니다(1966~1972).',
    on: S => addMod(S, {id: 'vietnam', n: '베트남 특수', months: 84, exp: {construction: 1.5, shipping: 0.6, apparel: 0.15}}),
    choices: [{t: '군납과 현지 공사에 뛰어든다', d: '영향력 −15, 건설 사업 인가', fx: (S, P) => { P.infl -= 15; freeCharter(S, P, 'construction'); }}, {t: '지켜본다', d: ''}]},
  {id: 'e1968_hwy', y: 1968, m: 2, title: '경부 고속도로 착공', text: '서울과 부산을 잇는 고속도로 공사가 시작되었습니다. 건설 수요가 크게 늘어납니다.',
    on: S => addMod(S, {id: 'gbhwy', n: '고속도로 공사', months: 30, dem: {construction: 0.25, cement: 0.15}}), choices: [{t: '확인', d: '건설·시멘트 수요 증가'}]},
  {id: 'e1970_jty', y: 1970, m: 11, title: '평화시장 노동자의 분신', text: '평화시장 재단사 전태일이 "근로기준법을 지켜라"를 외치며 분신했습니다. 봉제 공장의 열악한 노동 조건이 사회 문제가 됩니다.',
    choices: [{t: '근로 조건을 개선한다', d: '임금 수준 +10%, 노사 관계 +12, 여론 +4', fx: (S, P) => { P.wagePol = Math.max(P.wagePol, 1); P.labor += 12; P.opinion += 4; }},
      {t: '모른 척한다', d: '여론 −6', fx: (S, P) => { P.opinion -= 6; }}]},
  {id: 'e1972_83', y: 1972, m: 8, title: '8·3 사채 동결 조치', text: '정부가 기업의 사채를 모두 동결하고 낮은 금리의 장기 대출로 바꿨습니다. 빚 많은 기업들이 한숨 돌립니다.',
    on: S => Object.values(S.cos).forEach(C => { if (C.curb > 0) { C.policyR = (C.policyR * C.policy + 16.2 * C.curb) / (C.policy + C.curb); C.policy += C.curb; C.curb = 0; } C.bank *= 0.95; }),
    choices: [{t: '확인', d: '사채가 연 16.2% 정책 대출로 바뀜'}]},
  {id: 'e1972_ipo', y: 1972, m: 12, title: '기업 공개 촉진법', text: '정부가 대기업에 주식 상장을 압박합니다.',
    choices: [{t: '상장한다', d: '지분 30% 공모, 정부 관계 +8', fx: (S, P) => { if (!P.listed) ipo(S, P); P.gov += 8; }},
      {t: '미룬다', d: '정부 관계 −10', fx: (S, P) => { P.gov -= 10; }}]},
  {id: 'e1973_hci', y: 1973, m: 1, title: '중화학 공업화 선언', text: '정부가 철강·조선·기계·석유화학·전자를 키우겠다고 선언했습니다. 1979년까지 중화학 사업 인가는 영향력이 절반만 들고, 연 10% "중화학 공업 육성 자금"이 공사비의 70%까지 나옵니다.',
    choices: [
      {t: '조선에 뛰어든다', d: '조선소 사업 인가', fx: (S, P) => { freeCharter(S, P, 'shipyard'); P.gov += 5; }},
      {t: '기계 공업에 뛰어든다', d: '기계 공장 사업 인가', fx: (S, P) => { freeCharter(S, P, 'machinery'); P.gov += 5; }},
      {t: '석유화학에 뛰어든다', d: '석유화학 단지 사업 인가', fx: (S, P) => { freeCharter(S, P, 'petrochem'); P.gov += 5; }},
      {t: '하던 사업에 집중한다', d: '정부 관계 −5, 번영도 +5', fx: (S, P) => { P.gov -= 5; P.prosper += 5; }}]},
  {id: 'e1973_oil', y: 1973, m: 10, title: '제1차 석유 파동', text: '중동 전쟁으로 원유값이 네 배 가까이 뛰었습니다. 물가가 치솟고 경기가 식습니다.',
    on: S => addMod(S, {id: 'oil1', n: '석유 파동', months: 15, dem: {'*': -0.06}}),
    choices: [{t: '에너지 절약 경영', d: '현금 −(매출 1달 치), 3년 동안 에너지 비용 −8%', need: (S, P, q) => revOf(P), fx: (S, P) => { cashHit(S, P, revOf(P), '설비 교체'); addMod(S, {id: 'save1', n: '에너지 절약', co: 'p', months: 36, cfx: {energyCost: -0.08}}); }}, {t: '버틴다', d: ''}]},
  {id: 'e1975_me', y: 1975, m: 12, title: '중동 건설 붐', text: '오일 머니로 중동에 공사가 넘칩니다(1975~1983). 해외 건설 수주가 수출의 큰 몫이 됩니다.',
    choices: [{t: '중동에 진출한다', d: '건설 사업 인가, 8년 동안 건설 처리량 +12%', fx: (S, P) => { freeCharter(S, P, 'construction'); P.infl -= 10; addMod(S, {id: 'mideast', n: '중동 진출', months: 96, tp: {construction: 0.12}}); }}, {t: '국내에 머문다', d: ''}]},
  {id: 'e1977_100', y: 1977, m: 12, title: '수출 100억 달러 달성', text: '1964년 1억 달러에서 13년 만에 100배가 되었습니다.', on: S => Object.values(S.cos).forEach(C => { C.opinion += 2; }), choices: [{t: '확인', d: ''}]},
  {id: 'e1979_oil', y: 1979, m: 2, title: '제2차 석유 파동', text: '이란 혁명으로 원유값이 다시 치솟습니다. 중화학 과잉 투자의 후유증도 드러납니다.',
    on: S => { addMod(S, {id: 'oil2', n: '석유 파동', months: 24, dem: {'*': -0.06}}); }, choices: [{t: '확인', d: ''}]},
  {id: 'e1979_1026', y: 1979, m: 10, title: '10·26 사태', text: '대통령이 시해되었습니다. 정치가 극도로 불안해지고 이듬해 경제는 뒷걸음질합니다.',
    on: S => addMod(S, {id: 'crisis80', n: '1980년 불황', months: 18, dem: {'*': -0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1980_518', y: 1980, m: 5, title: '5·18 민주화 운동', text: '광주에서 일어난 민주화 운동이 계엄군에 의해 유혈 진압되었습니다. 신군부가 권력을 잡습니다.', choices: [{t: '확인', d: ''}]},
  {id: 'e1980_adj', y: 1980, m: 10, title: '중화학 투자 조정', text: '새 정부가 중복 투자를 정리하겠다며 자동차·발전 설비·중공업 사업을 한 그룹에 몰아주라고 요구합니다.',
    cond: S => ['auto', 'machinery', 'shipyard'].some(t => owns(S, P_(S), t)),
    choices: [
      {t: '정부 안을 따른다', d: '가장 작은 중공업 사업 하나를 다른 그룹에 넘김, 정부 관계 +25', fx: (S, P) => {
        const t = ['auto', 'machinery', 'shipyard'].filter(t => owns(S, P, t)).sort((a, b) => levelsOf(S, 'p', a) - levelsOf(S, 'p', b))[0];
        const W = aliveAI(S).sort((a, b) => levelsOf(S, b.id, t) - levelsOf(S, a.id, t))[0];
        if (W) { S.bld.filter(b => b.o === 'p' && b.t === t).forEach(b => { W.cash -= b.lv * levelBook(S, b) * 0.6; P.cash += b.lv * levelBook(S, b) * 0.6; b.o = W.id; }); if (!W.ch.includes(t)) W.ch.push(t); P.ch = P.ch.filter(x => x !== t); logMsg(S, 'warn', `${BT[t].n} 사업을 ${W.n}그룹에 넘겼습니다(장부가의 60%).`); }
        P.gov += 25; }},
      {t: '거부한다', d: '정부 관계 −30, 영향력 −30', fx: (S, P) => { P.gov -= 30; P.infl -= 30; }}]},
  {id: 'e1980_oilpriv', y: 1980, m: 12, title: '국영 석유 회사 민영화', text: '정부가 국영 정유 회사를 민간에 팝니다.', on: S => auctionPrivatize(S, 'refinery', '국영 석유 회사')},
  {id: 'e1981_ftc', y: 1981, m: 4, title: '공정거래법 시행', text: '독과점 규제가 시작되었습니다. 지금까지의 독점 인가가 모두 취소됩니다.',
    on: S => Object.values(S.cos).forEach(C => { C.mono = []; }), choices: [{t: '확인', d: '독점 인가 취소'}]},
  {id: 'e1983_semi', y: 1983, m: 2, title: '반도체를 전략 산업으로', text: '정부가 반도체를 전략 산업으로 정하고 지원을 약속했습니다. 메모리 반도체에 도전할 때입니다.',
    choices: [{t: '반도체에 승부를 건다', d: '반도체 사업 인가, 기술 "메모리 반도체" 진척 +40%(연구 대상으로 지정)', fx: (S, P) => { freeCharter(S, P, 'fab'); if (!P.techs.mem && !techBlock(S, P, 'mem')) { P.rnd.tgt = 'mem'; P.rnd.prog += techCost(S, P, 'mem') * 0.4; if (P.rnd.pct < 3) P.rnd.pct = 3; } }},
      {t: '위험이 너무 크다', d: ''}]},
  {id: 'e1985_dismantle', y: 1985, m: 2, title: '재계 상위 그룹 해체', text: '정부가 정치 자금 요구에 소극적이던 대형 그룹을 해체시켰다는 말이 돕니다.',
    on: S => {
      const P = P_(S);
      const target = aliveAI(S).filter(c => c.rank && c.rank <= 8).sort((a, b) => a.gov - b.gov)[0];
      if (P.gov < 25 && P.rank <= 7) S.queue.push({id: 'dismantle_p'});
      else if (target) collapse(S, target, '정부가 주거래 은행을 통해 그룹을 해체했습니다');
    }},
  {id: 'e1986_3low', y: 1986, m: 1, title: '3저 호황', text: '저유가·저금리·저달러(엔고)가 겹쳐 수출이 날개를 답니다(1986~1988).',
    on: S => addMod(S, {id: '3low', n: '3저 호황', months: 36, exp: {'*': 0.12}}), choices: [{t: '확인', d: '수출 수요 +12%'}]},
  {id: 'e1987_labor', y: 1987, m: 7, title: '노동자 대투쟁', text: '6월 민주 항쟁 뒤 전국에서 노동조합이 생기고 파업이 이어집니다. 임금이 빠르게 오릅니다.',
    on: S => Object.values(S.cos).forEach(C => { C.labor -= 20; }),
    choices: [{t: '노조와 대화한다', d: '임금 수준 +10%, 노사 관계 +25', fx: (S, P) => { P.wagePol = Math.max(P.wagePol, 1); P.labor += 25; }},
      {t: '강경하게 대응한다', d: '노사 관계 −15, 여론 −10', fx: (S, P) => { P.labor -= 15; P.opinion -= 10; }}]},
  {id: 'e1988_olym', y: 1988, m: 9, title: '서울 올림픽', text: '서울 올림픽이 열렸습니다. 컬러 TV와 자가용이 집집마다 퍼집니다.',
    on: S => { addMod(S, {id: 'olym', n: '올림픽 특수', months: 12, dem: {electronics: 0.15, retail: 0.1, cars: 0.1}}); Object.values(S.cos).forEach(C => { C.opinion += 3; }); }, choices: [{t: '확인', d: ''}]},
  {id: 'e1989_house', y: 1989, m: 4, title: '주택 200만 호 건설', text: '분당·일산 등 신도시 건설이 시작되었습니다(1989~1992).',
    on: S => addMod(S, {id: 'house', n: '신도시 건설', months: 48, dem: {construction: 0.25, cement: 0.2}}), choices: [{t: '확인', d: '건설 수요 +25%'}]},
  {id: 'e1992_cn', y: 1992, m: 8, title: '한중 수교', text: '중국과 국교를 맺었습니다. 값싼 노동력의 거대한 생산 기지가 열립니다.',
    choices: [{t: '중국에 진출한다', d: '3년 동안 중국 거점 건설비 −20%', fx: (S, P) => { addMod(S, {id: 'cnopen', n: '중국 진출 지원', months: 36, co: 'p', cfx: {overseasCost: -0.2}}); }}, {t: '아직 이르다', d: ''}]},
  {id: 'e1993_real', y: 1993, m: 8, title: '금융 실명제', text: '가명·차명 금융 거래가 금지되었습니다. 사채 시장이 사라지고, 숨겨 둔 비자금은 위험해집니다.',
    on: S => Object.values(S.cos).forEach(C => { if (C.curb > 0) { C.bank += C.curb; C.curb = 0; } }),
    choices: [{t: '투명 경영을 선언한다', d: '정치 자금 0, 여론 +6', fx: (S, P) => { P.polf = 0; P.opinion += 6; }}, {t: '비자금을 그대로 둔다', d: '나중에 드러날 수 있음', fx: (S, P) => { P.slush += 5; }}]},
  {id: 'e1995_slush', y: 1995, m: 10, title: '전직 대통령 비자금 사건', text: '전직 대통령들의 거액 비자금이 드러났습니다. 돈을 건넨 기업인들도 줄줄이 소환됩니다.',
    on: S => { const P = P_(S); S.queue.push({id: P.slush > 3 || P.polf > 0 ? 'slush_hit' : 'slush_clean'}); }},
  {id: 'e1996_oecd', y: 1996, m: 12, title: 'OECD 가입', text: '선진국 클럽에 들어갔습니다. 해외 단기 자금을 싸게 빌릴 수 있게 되었습니다.',
    choices: [{t: '해외 단기 차입을 늘린다', d: '현금 +(자산의 8%) 대출(낮은 금리)', fx: (S, P) => { const v = bookOf(S, P) * 0.08; P.usd = (P.usd || 0) + v / (S.nat.rx || 1); P.usdR = P.usdR || 7; P.cash += v; P.shortDebt = v; }}, {t: '보수적으로 간다', d: '변화 없음'}]},
  {id: 'e1997_hanbo', y: 1997, m: 1, title: '대기업 연쇄 부도', text: '빚더미 위에 사업을 늘리던 대기업들이 하나둘 쓰러집니다.',
    on: S => { const v = aliveAI(S).filter(c => debtOf(c) / Math.max(1, equityOf(S, c)) > 4).sort((a, b) => debtOf(b) / Math.max(1, equityOf(S, b)) - debtOf(a) / Math.max(1, equityOf(S, a)))[0]; if (v) collapse(S, v, '부채 비율이 너무 높아 은행이 돈줄을 끊었습니다'); },
    choices: [{t: '확인', d: ''}]},
  {id: 'e1997_imf', y: 1997, m: 11, title: '외환 위기', text: '외환 보유고가 바닥나 국제 통화 기금(IMF)에 구제 금융을 신청했습니다. 금리가 치솟고 은행은 대출을 회수하며, 부채 비율 200%를 맞추라고 요구합니다.',
    on: S => { addMod(S, {id: 'imf1', n: '외환 위기 고금리', months: 9, rate: 12}); addMod(S, {id: 'imf2', n: '외환 위기 불황', months: 18, dem: {'*': -0.15, construction: -0.25}, exp: {'*': 0.1}}); },
    choices: [
      {t: '공장을 팔아 빚을 줄인다', d: '자산 20%를 장부가 70%에 매각해 빚을 갚음', fx: (S, P) => { const got = sellShare(S, P, 0.2, 0.7); repay(S, P, got); logMsg(S, 'fin', `구조 조정: ${fmtMoney(got)}어치를 팔아 빚을 갚았습니다.`); }},
      {t: '외국 자본을 들인다', d: '지분 25%를 팔아 현금 확보, 총수 일가 지분 감소', fx: (S, P) => { const v = marketCap(S, P) * 0.25; P.cash += v; P.family *= 0.75; P.listed = true; repay(S, P, v * 0.7); }},
      {t: '버틴다', d: '변화 없음(위험)'}]},
  {id: 'e1998_bigdeal', y: 1998, m: 9, title: '빅딜(사업 맞교환)', text: '정부가 과잉 투자 업종을 정리하라며 그룹끼리 사업을 맞바꾸라고 압박합니다.',
    cond: S => ownedTypes(S, P_(S)).length >= 4,
    choices: [
      {t: '가장 약한 사업을 넘긴다', d: '가장 이익률 낮은 업종을 다른 그룹에 장부가 80%에 매각, 정부 관계 +20', fx: (S, P) => {
        const types = ownedTypes(S, P).map(t => [t, S.bld.filter(b => b.o === 'p' && b.t === t).reduce((a, b) => a + (b.pr || 0), 0)]).sort((a, b) => a[1] - b[1]);
        const t = types[0][0]; let got = 0;
        S.bld.filter(b => b.o === 'p' && b.t === t).forEach(b => { got += b.lv * levelBook(S, b) * 0.8; giveToAI(S, b, 'p'); });
        P.cash += got; P.ch = P.ch.filter(x => x !== t); P.gov += 20; logMsg(S, 'fin', `빅딜: ${BT[t].n} 사업을 ${fmtMoney(got)}에 넘겼습니다.`); }},
      {t: '거부한다', d: '정부 관계 −25, 은행 금리 상승', fx: (S, P) => { P.gov -= 25; }}]},
  {id: 'e1999_collapse', y: 1999, m: 7, title: '거대 그룹의 해체', text: '"세계 경영"을 외치며 빚으로 몸집을 불리던 거대 그룹이 무너집니다.',
    on: S => { const v = aliveAI(S).filter(c => c.rank <= 6).sort((a, b) => debtOf(b) / Math.max(1, equityOf(S, b)) - debtOf(a) / Math.max(1, equityOf(S, a)))[0]; if (v && debtOf(v) / Math.max(1, equityOf(S, v)) > 2) collapse(S, v, '외환 위기 뒤 빚을 감당하지 못했습니다'); },
    choices: [{t: '확인', d: ''}]},
  {id: 'e1999_venture', y: 1999, m: 3, title: '벤처·IT 붐', text: '인터넷 기업 주가가 하늘을 찌릅니다. 코스닥 열풍이 붑니다.',
    on: S => addMod(S, {id: 'itboom', n: 'IT 붐', months: 24, dem: {internet: 0.5, content: 0.2, telecom: 0.1}}),
    choices: [{t: '인터넷 사업에 뛰어든다', d: '인터넷 사업 인가, 기술 "인터넷 포털" 진척', fx: (S, P) => { freeCharter(S, P, 'internet'); if (!P.techs.portal && !techBlock(S, P, 'portal')) { P.rnd.tgt = 'portal'; P.rnd.prog += techCost(S, P, 'portal') * 0.5; } }}, {t: '거품이다', d: ''}]},
  {id: 'e2000_steel', y: 2000, m: 10, title: '국영 제철 민영화', text: '정부가 국영 제철소 지분을 모두 시장에 내놓습니다.', on: S => auctionPrivatize(S, 'steel', '국영 제철')},
  {id: 'e2001_imfend', y: 2001, m: 8, title: 'IMF 구제 금융 조기 상환', text: '빌린 돈을 예정보다 3년 일찍 갚았습니다. 위기가 끝났습니다.', on: S => Object.values(S.cos).forEach(C => { C.opinion += 2; }), choices: [{t: '확인', d: ''}]},
  {id: 'e2002_tel', y: 2002, m: 5, title: '국영 통신 민영화', text: '국영 통신 회사의 정부 지분이 모두 팔립니다.', on: S => auctionPrivatize(S, 'telecom', '국영 통신')},
  {id: 'e2002_wc', y: 2002, m: 6, title: '한일 월드컵', text: '4강 신화. 거리 응원으로 온 나라가 들썩입니다.', on: S => addMod(S, {id: 'wc', n: '월드컵 특수', months: 6, dem: {retail: 0.08, content: 0.15, electronics: 0.08}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2003_card', y: 2003, m: 3, title: '카드 대란', text: '마구 발급한 신용 카드 빚이 터졌습니다. 카드사들이 휘청입니다.',
    on: S => addMod(S, {id: 'card', n: '카드 대란', months: 18, dem: {finance: -0.2, retail: -0.06}}),
    choices: [{t: '금융 계열사에 돈을 붓는다', d: '금융 사업이 있으면 현금 −(매출 1달 치), 여론 +3', need: (S, P, q) => revOf(P), fx: (S, P) => { if (owns(S, P, 'finance')) { cashHit(S, P, revOf(P), '금융 계열사 증자'); P.opinion += 3; } }}, {t: '확인', d: ''}]},
  {id: 'e2007_fta', y: 2007, m: 4, title: '한미 FTA 타결', text: '미국과 자유 무역 협정을 맺었습니다(2012년 발효). 자동차·전자 수출에 유리합니다.',
    on: S => addMod(S, {id: 'fta', n: '한미 FTA', months: 150, exp: {cars: 0.08, electronics: 0.05}, imp: {food: 0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2008_gfc', y: 2008, m: 9, title: '세계 금융 위기', text: '미국 투자 은행이 파산하며 세계 금융이 얼어붙었습니다. 수출 주문이 끊깁니다.',
    on: S => addMod(S, {id: 'gfc', n: '세계 금융 위기', months: 15, exp: {'*': -0.15}, dem: {'*': -0.04}}),
    choices: [{t: '투자를 줄이고 현금을 쌓는다', d: '공사 중인 사업을 모두 멈춤(들인 돈은 잃음)', fx: (S, P) => { S.bld.filter(b => b.o === 'p').forEach(b => { while (b.q.length) cancelBuild(S, b); }); }},
      {t: '위기가 기회다 — 투자를 밀어붙인다', d: '영향력 +10, 번영도 −5', fx: (S, P) => { P.infl += 10; P.prosper -= 5; }}]},
  {id: 'e2009_iphone', y: 2009, m: 11, title: '스마트폰 충격', text: '외국 스마트폰이 들어오자 휴대폰 시장이 순식간에 뒤집혔습니다. 기술 "스마트폰"이 없는 휴대폰 공장은 3년 동안 처리량이 줄어듭니다.',
    on: S => Object.values(S.cos).forEach(C => { if (!C.techs.smart && owns(S, C, 'phone')) addMod(S, {id: 'smartshock_' + C.id, n: '스마트폰 충격', co: C.id, months: 36, cfx: {}, price: {phones: -0.2}}); }),
    choices: [{t: '스마트폰 개발에 총력', d: '현금 −(매출 2달 치), "스마트폰" 연구 진척 +40%', need: (S, P, q) => revOf(P) * 2, fx: (S, P) => { if (!P.techs.smart && !techBlock(S, P, 'smart')) { cashHit(S, P, revOf(P) * 2, '긴급 개발'); P.rnd.tgt = 'smart'; P.rnd.prog += techCost(S, P, 'smart') * 0.4; } }}, {t: '확인', d: ''}]},
  {id: 'e2011_jp', y: 2011, m: 3, title: '동일본 대지진', text: '일본 부품 공장이 멈춰 한국산 반도체·디스플레이를 찾는 손님이 늘었습니다.', on: S => addMod(S, {id: 'jp311', n: '일본 공급 차질', months: 9, exp: {chips: 0.06, displays: 0.08, steel: 0.04}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2016_ship', y: 2016, m: 6, title: '조선·해운 구조 조정', text: '수주 절벽에 조선소와 해운사가 무너집니다. 정부가 구조 조정에 나섰습니다.',
    on: S => addMod(S, {id: 'shipcut', n: '조선·해운 불황', months: 30, tp: {shipyard: -0.12, shipping: -0.1}}),
    choices: [{t: '감원과 자산 매각', d: '조선·해운 공장 20% 매각(장부가 50%), 여론 −4', fx: (S, P) => { S.bld.filter(b => b.o === 'p' && (b.t === 'shipyard' || b.t === 'shipping') && b.lv > 0).forEach(b => sellLevels(S, b, Math.max(1, Math.round(b.lv * 0.2)), levelBook(S, b) * Math.max(1, Math.round(b.lv * 0.2)) * 0.5)); P.opinion -= 4; }},
      {t: '버틴다', d: ''}]},
  {id: 'e2017_thaad', y: 2017, m: 3, title: '사드 갈등', text: '중국이 한국 관광·콘텐츠·유통을 막아 섰습니다(한한령).',
    on: S => addMod(S, {id: 'thaad', n: '한한령', months: 48, exp: {content: -0.15, food: -0.05}, ovP: {'ov:china': -0.2}}), choices: [{t: '확인', d: '중국 거점 판매 가격 −20%'}]},
  {id: 'e2018_52', y: 2018, m: 7, title: '주 52시간 근무제', text: '법정 근로 시간이 주 52시간으로 줄었습니다.', on: S => Object.values(S.cos).forEach(C => { C.labor += 5; }), choices: [{t: '확인', d: '인건비 상승'}]},
  {id: 'e2019_jpx', y: 2019, m: 7, title: '일본 수출 규제', text: '일본이 반도체·디스플레이 핵심 소재 수출을 묶었습니다.',
    on: S => addMod(S, {id: 'jpx', n: '소재 수출 규제', months: 8, tp: {fab: -0.08, display: -0.08}}),
    choices: [{t: '소재·부품 국산화에 투자한다', d: '현금 −(매출 1.5달 치), 5년 동안 반도체·디스플레이 처리량 +5%, 여론 +5', need: (S, P, q) => revOf(P) * 1.5, fx: (S, P) => { cashHit(S, P, revOf(P) * 1.5, '국산화 투자'); addMod(S, {id: 'sobujang', n: '소부장 국산화', months: 60, tp: {fab: 0.05, display: 0.05}}); P.opinion += 5; }},
      {t: '다른 수입선을 찾는다', d: '현금 −(매출 0.3달 치)', need: (S, P, q) => revOf(P) * 0.3, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.3, '수입선 교체'); }}]},
  {id: 'e2020_covid', y: 2020, m: 2, title: '코로나19 대유행', text: '전염병이 세계를 덮쳤습니다. 매장은 텅 비고, 사람들은 집에서 화면을 봅니다.',
    on: S => addMod(S, {id: 'covid', n: '코로나19', months: 18, dem: {retail: -0.15, shipping: 0.1, internet: 0.25, content: 0.15, electronics: 0.1, phones: 0.05}, exp: {'*': -0.06, chips: 0.1}}),
    choices: [{t: '온라인으로 전환한다', d: '현금 −(매출 0.5달 치), 2년 동안 유통·콘텐츠 처리량 +10%', need: (S, P, q) => revOf(P) * 0.5, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.5, '디지털 전환'); addMod(S, {id: 'online', n: '온라인 전환', months: 24, tp: {retail: 0.1, content: 0.1}}); }}, {t: '버틴다', d: ''}]},
  {id: 'e2021_chip', y: 2021, m: 3, title: '차량용 반도체 부족', text: '반도체가 모자라 자동차 공장이 멈춰 섭니다.', on: S => addMod(S, {id: 'chipshort', n: '반도체 부족', months: 12, tp: {auto: -0.1}, wp: {chips: 0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2022_war', y: 2022, m: 3, title: '러시아·우크라이나 전쟁', text: '에너지와 곡물값이 뛰고, 각국이 금리를 급하게 올립니다.', on: S => addMod(S, {id: 'war22', n: '전쟁과 물가', months: 18, dem: {'*': -0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2022_ira', y: 2022, m: 8, title: '미국 인플레이션 감축법·반도체법', text: '미국이 자국 안에 지은 배터리·반도체·전기차 공장에 보조금을 줍니다.',
    choices: [{t: '미국에 공장을 짓는다', d: '2년 동안 해외 건설비 −20%, 5년 동안 미국 거점 판매 가격 +20%', fx: (S, P) => { addMod(S, {id: 'iraP', n: '미국 진출', co: 'p', months: 24, cfx: {overseasCost: -0.2}}); addMod(S, {id: 'iraUS', n: '미국 보조금', months: 60, ovP: {'ov:usa': 0.2}}); }}, {t: '국내에 짓는다', d: ''}]},
  {id: 'e2023_ai', y: 2023, m: 5, title: 'AI 반도체 붐', text: '생성형 AI 열풍에 고대역폭 메모리(HBM)가 없어서 못 팝니다. 기술 "HBM 고대역폭 메모리"를 가진 그룹의 반도체 값이 크게 오릅니다.',
    on: S => Object.values(S.cos).forEach(C => { if (C.techs.hbm) addMod(S, {id: 'hbm_' + C.id, n: 'HBM 특수', co: C.id, months: 36, price: {chips: 0.25}}); }), choices: [{t: '확인', d: ''}]},
  {id: 'e2024_pol', y: 2024, m: 12, title: '정치 불안', text: '비상계엄 선포와 해제, 이어진 탄핵 정국으로 금융 시장이 출렁입니다.', on: S => addMod(S, {id: 'pol24', n: '정치 불안', months: 5, dem: {'*': -0.02}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2025_tariff', y: 2025, m: 4, title: '미국 관세 인상', text: '미국이 수입품에 높은 관세를 매깁니다. 미국에 공장이 있는 기업은 피해가 적습니다.',
    on: S => addMod(S, {id: 'tariff', n: '미국 관세', months: 30, exp: {cars: -0.1, steel: -0.12, electronics: -0.05}, ovP: {'ov:usa': 0.1}}), choices: [{t: '확인', d: ''}]}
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
  {id: 'r_tax', p: 0.003, cond: (S, P) => P.rank <= 6, title: '세무 조사', text: '국세청이 그룹 계열사에 세무 조사를 나왔습니다.',
    choices: [{t: '추징금을 낸다', d: '현금 −(매출 0.5달 치)', need: (S, P, q) => revOf(P) * 0.5, fx: (S, P) => cashHit(S, P, revOf(P) * 0.5, '세금 추징')},
      {t: '정치권에 손을 쓴다', d: '영향력 −25, 정부 관계 −3', fx: (S, P) => { P.infl -= 25; P.gov -= 3; }}]},
  {id: 'r_order', p: 0.004, cond: (S, P) => ownedTypes(S, P).some(t => (GOODS.find(g => g.id === BT[t].g).exp || []).length), title: '해외 대량 주문',
    setup: (S, q) => { const ts = ownedTypes(S, P_(S)).filter(t => (GD[BT[t].g].exp || []).length); q.g = BT[pick(S, ts)].g; q.text = `해외 바이어가 ${GD[q.g].n}을(를) 대량으로 주문했습니다.`; },
    choices: [{t: '납기를 맞춘다', d: '1년 동안 그 상품 수출 수요 +10%', fx: (S, P, q) => addMod(S, {id: 'order_' + S.t, n: '대량 주문', months: 12, exp: {[q.g]: 0.1}})}]},
  {id: 'r_leak', p: 0.002, cond: (S, P) => yearF(S) >= 1990 && P.rnd.tgt, title: '기술 유출', text: '연구원들이 핵심 기술을 들고 경쟁사로 넘어갔습니다.',
    choices: [{t: '소송을 건다', d: '현금 −(매출 0.2달 치), 연구 진척 −20%', need: (S, P, q) => revOf(P) * 0.2, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.2, '소송 비용'); P.rnd.prog *= 0.8; }}, {t: '받아들인다', d: '연구 진척 −35%', fx: (S, P) => { P.rnd.prog *= 0.65; }}]},
  {id: 'r_favor', p: 0.003, cond: (S, P) => yearF(S) < 1993 && P.gov >= 60, title: '정부의 특혜 제안',
    setup: (S, q) => { const P = P_(S); const ts = BTYPES.map(b => b.id).filter(t => !P.ch.includes(t) && !charterBlock(S, P, t)); if (!ts.length) { q.skip = 1; return; } q.t = pick(S, ts); q.text = `실세가 정치 자금을 내면 ${BT[q.t].n} 사업 인가를 내주겠다고 합니다.`; },
    choices: [{t: '정치 자금을 낸다', d: '현금 −(매출 1달 치), 사업 인가, 비자금 위험 증가', need: (S, P, q) => revOf(P), fx: (S, P, q) => { cashHit(S, P, revOf(P), '정치 자금'); freeCharter(S, P, q.t); P.slush += 3; P.gov += 5; }},
      {t: '거절한다', d: '정부 관계 −8, 여론 +2', fx: (S, P) => { P.gov -= 8; P.opinion += 2; }}]},
  {id: 'r_talent', p: 0.003, cond: (S, P) => totalLevels(S, 'p') >= 6, title: '인재 영입', text: '세계적인 경영 전문가가 우리 그룹에 오겠다고 합니다.',
    choices: [{t: '모셔 온다', d: '현금 −(매출 0.3달 치), 5년 동안 처리량 +4%', need: (S, P, q) => revOf(P) * 0.3, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.3, '영입'); addMod(S, {id: 'talent_' + S.t, n: '전문 경영인', months: 60, co: 'p', cfx: {mfgTp: 0.04}}); }}, {t: '사양한다', d: ''}]},
  {id: 'r_press', p: 0.006, cond: (S, P) => P.opinion < 35, title: '언론의 재벌 비판', text: '문어발 경영과 총수 일가의 횡포를 비판하는 기사가 쏟아집니다.',
    choices: [{t: '사회 공헌을 늘린다', d: '현금 −(매출 0.5달 치), 여론 +10', need: (S, P, q) => revOf(P) * 0.5, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.5, '사회 공헌'); P.opinion += 10; }}, {t: '무시한다', d: '여론 −5, 정부 관계 −5', fx: (S, P) => { P.opinion -= 5; P.gov -= 5; }}]},
  {id: 'r_hostile', p: 0.005, cond: (S, P) => yearF(S) >= 1998 && P.listed && P.family < 20, title: '적대적 인수 합병 위협', text: '외국계 펀드가 그룹 지주 회사 지분을 사들이며 경영권을 노립니다.',
    choices: [{t: '지분을 사들여 방어한다', d: '현금 −(시가 총액의 5%), 총수 일가 지분 +5%p', need: (S, P, q) => marketCap(S, P) * 0.05, fx: (S, P) => { cashHit(S, P, marketCap(S, P) * 0.05, '경영권 방어'); P.family += 5; }},
      {t: '배당을 늘려 달랜다', d: '배당 성향 40%, 번영도 −5', fx: (S, P) => { P.payout = 40; P.prosper -= 5; }}]},
  {id: 'r_health', p: 0.01, cond: (S, P) => P.ceo && age(S, P.ceo) >= 72, title: '총수의 건강 이상', setup: (S, q) => { q.text = `${P_(S).ceo.n} 회장(${age(S, P_(S).ceo)}세)이 쓰러졌다가 회복했습니다. 후계를 서둘러야 한다는 말이 나옵니다.`; },
    choices: [{t: '경영권을 넘긴다', d: '후계자를 고름', fx: (S, P) => { S.queue.push({id: 'succession', why: 'retire'}); }}, {t: '아직은 이르다', d: '번영도 −3', fx: (S, P) => { P.prosper -= 3; }}]}
];
const RNK = {}; RANDOM.forEach(e => { RNK[e.id] = e; });

/* 대기열 전용 사건 */
const SPECIAL = {
  succession: {
    title: (S, q) => q.why === 'retire' ? '경영권 승계' : '총수 별세',
    text: (S, q) => { const P = P_(S); return (q.why === 'retire' ? `${P.ceo.n} 회장이 물러나기로 했습니다.` : `${P.ceo.n} 회장이 ${age(S, P.ceo)}세로 세상을 떠났습니다.`) + ' 누가 그룹을 이끌까요? 뽑히지 못한 "야심가" 형제는 계열사를 들고 나갈 수 있습니다.'; },
    choices: (S, q) => {
      const P = P_(S);
      let hs = P.heirs.filter(h => age(S, h) >= 22);
      if (!hs.length) hs = [makePerson(S, P.ceo.n[0], Math.floor(yearF(S)) - 40, false)];
      return hs.map(h => ({t: `${h.n} (${age(S, h)}세, 능력 ${'★'.repeat(h.ab)}${'☆'.repeat(5 - h.ab)})`, d: h.tr.map(k => TRAITS[k].n + ': ' + TRAITS[k].d).join(' / '),
        fx: (S, P) => {
          const old = P.ceo; P.ceo = h; P.gen++;
          const others = P.heirs.filter(x => x !== h);
          P.heirs = makeHeirs(S, h);
          logMsg(S, 'biz', `${h.n} 회장 취임(${P.gen}세 경영).`);
          if (yearF(S) >= 1965) S.queue.push({id: 'inherit'});
          const rival = others.find(x => x.tr.includes('ambitious') && age(S, x) >= 25);
          if (rival && ownedTypes(S, P).length >= 3) S.queue.push({id: 'brothers', who: rival.n, born: rival.born, tr: rival.tr, ab: rival.ab});
        }}));
    }},
  inherit: {
    title: () => '상속세', text: (S) => { const P = P_(S); return `총수 일가 지분(${P.family.toFixed(1)}%)의 가치는 ${fmtMoney(marketCap(S, P) * P.family / 100)}입니다. 상속세(약 50%)를 어떻게 낼까요?`; },
    choices: (S) => {
      const P = P_(S); const tax = marketCap(S, P) * P.family / 100 * 0.5;
      return [
        {t: '그룹 돈으로 낸다(배당)', d: `현금 −${fmtMoney(tax * 0.6)}, 번영도 −5`, need: (S, P, q) => tax * 0.6, fx: (S, P) => { cashHit(S, P, tax * 0.6, '상속세'); P.prosper -= 5; }},
        {t: '지분을 팔아 낸다', d: '총수 일가 지분 40% 감소', fx: (S, P) => { P.family *= 0.6; }},
        {t: '편법 승계', d: '영향력 −40, 비자금 위험 증가, 여론 −8', fx: (S, P) => { P.infl -= 40; P.slush += 4; P.opinion -= 8; P.family *= 0.9; }}];
    }},
  brothers: {
    title: () => '형제의 난', text: (S, q) => `후계에서 밀린 ${q.who}이(가) 계열사를 나눠 달라고 요구합니다.`,
    choices: (S, q) => [
      {t: '계열 분리를 받아들인다', d: '업종 하나가 떨어져 나가 새 그룹이 됨', fx: (S, P) => { splitCompany(S, P, {n: q.who, born: q.born, f: false, tr: q.tr, ab: q.ab}); }},
      {t: '경영권 분쟁을 벌인다', d: '현금 −(매출 1달 치), 여론 −12, 번영도 −10, 절반 확률로 결국 분리', need: (S, P, q) => revOf(P), fx: (S, P) => { cashHit(S, P, revOf(P), '소송·지분 매입'); P.opinion -= 12; P.prosper -= 10; if (rng(S) < 0.5) splitCompany(S, P, {n: q.who, born: q.born, f: false, tr: q.tr, ab: q.ab}); else logMsg(S, 'biz', `${q.who}이(가) 경영권 분쟁에서 졌습니다.`); }}]},
  bankrupt: {
    title: () => '부도 위기', text: (S) => { const P = P_(S); return `현금이 바닥나고 은행도 더는 빌려주지 않습니다. 부채 ${fmtMoney(debtOf(P))}, 자기 자본 ${fmtMoney(equityOf(S, P))}.`; },
    choices: (S) => {
      const P = P_(S); const out = [];
      if (bookOf(S, P) * 0.15 > Math.max(10, -P.cash)) out.push({t: '대규모 구조 조정', d: '자산 30%를 장부가 50%에 매각, 여론 −8', fx: (S, P) => { const got = sellShare(S, P, 0.3, 0.5); P.distress = 0; P.opinion -= 8; logMsg(S, 'warn', `구조 조정으로 ${fmtMoney(got)}을(를) 마련했습니다.`); }});
      if (P.gov >= 45) out.push({t: '정부에 구제 금융을 요청한다', d: '정책 대출로 빚 일부 전환, 총수 일가 지분 −30%, 정부 관계 −20', fx: (S, P) => { const v = Math.max(-P.cash, 0) + revOf(P) * 3; P.policy += v; P.policyR = Math.max(5, S.nat.rate - 2); P.cash += v; P.family *= 0.7; P.gov -= 20; P.distress = 0; }});
      out.push({t: '부도를 받아들인다', d: '게임 끝', fx: (S, P) => { S.over = {why: 'bankrupt'}; P.alive = false; rankAll(S); }});
      return out;
    }},
  auction: {
    title: (S, q) => `${S.cos[q.from].n}그룹 계열사 매각`,
    text: (S, q) => `무너진 ${S.cos[q.from].n}그룹의 공장을 장부가의 55%에 살 수 있습니다. 사지 않은 것은 다른 그룹이 가져가거나 청산됩니다. 사면 해당 업종 사업 인가도 따라옵니다.`,
    choices: (S, q) => {
      const P = P_(S);
      const lots = q.lots.map(id => S.bld.find(b => b.id === id)).filter(b => b && b.o === q.from && b.lv > 0);
      const out = lots.map(b => { const price = b.lv * levelBook(S, b) * 0.55; return {t: `${regionName(b.r)} ${BT[b.t].n} ${b.lv}단계 — ${fmtMoney(price)}`, d: `월 매출 ${fmtMoney(b.rev)}, 이익률 ${((b.margin || 0) * 100).toFixed(0)}%`, keep: true, dis: P.cash < price ? '현금이 모자랍니다' : null,
        fx: (S, P) => { acquire(S, P, b, price); logMsg(S, 'biz', `인수: ${regionName(b.r)} ${BT[b.t].n} ${b.lv}단계(${fmtMoney(price)})`); }}; });
      out.push({t: '그만 산다', d: '남은 공장은 다른 그룹에', fx: (S, P) => { lots.forEach(b => giveToAI(S, b, q.from)); }});
      return out;
    }},
  privatize: {
    title: (S, q) => `${q.label} 민영화 입찰`,
    text: (S, q) => `장부가 ${fmtMoney(q.book)}. 입찰가를 정하세요. 다른 그룹들도 입찰합니다. 이기면 ${BT[q.t].n} 사업 인가와 공장을 모두 얻습니다.`,
    choices: (S, q) => {
      const P = P_(S);
      const bid = k => ({t: `${Math.round(k * 100)}%에 입찰 — ${fmtMoney(q.book * k)}`, d: k >= 1.1 ? '이길 가능성이 큼' : k >= 0.9 ? '해 볼 만함' : '싸게 노림', dis: P.cash + Math.max(0, creditLimit(S, P) - debtOf(P)) < q.book * k ? '현금과 대출 여력이 모자랍니다' : null,
        fx: (S, P) => privatizeResolve(S, q, k)});
      return [bid(0.8), bid(1.0), bid(1.25), {t: '입찰하지 않는다', d: '', fx: (S, P) => privatizeResolve(S, q, 0)}];
    }},
  slush_hit: {title: () => '비자금 수사', text: () => '우리 그룹이 건넨 정치 자금이 드러났습니다. 총수가 법정에 섭니다.',
    choices: () => [{t: '사과하고 벌금을 낸다', d: '현금 −(매출 1달 치), 여론 −12, 정부 관계 −10', need: (S, P, q) => revOf(P), fx: (S, P) => { cashHit(S, P, revOf(P), '벌금'); P.opinion -= 12; P.gov -= 10; P.slush = 0; P.polf = 0; }}]},
  slush_clean: {title: () => '비자금 수사', text: () => '우리 그룹은 수사망에 걸리지 않았습니다. 깨끗한 기업이라는 평판이 생깁니다.', choices: () => [{t: '확인', d: '여론 +6', fx: (S, P) => { P.opinion += 6; }}]},
  dismantle_p: {title: () => '그룹 해체 위기', text: () => '정부가 우리 그룹을 손보려 합니다. 주거래 은행이 대출을 끊겠다고 통보했습니다.',
    choices: () => [{t: '거액의 정치 자금을 낸다', d: '현금 −(매출 3달 치), 정부 관계 +35', need: (S, P, q) => revOf(P) * 3, fx: (S, P) => { cashHit(S, P, revOf(P) * 3, '정치 자금'); P.gov += 35; P.slush += 6; }},
      {t: '버틴다', d: '계열사 1/3이 다른 그룹에 넘어감', fx: (S, P) => { const ts = ownedTypes(S, P); ts.slice(0, Math.ceil(ts.length / 3)).forEach(t => { S.bld.filter(b => b.o === 'p' && b.t === t).forEach(b => giveToAI(S, b, 'p')); P.ch = P.ch.filter(x => x !== t); }); P.opinion += 10; }}]},
  strike: {title: () => '노사 분규', text: (S, q) => `${BT[q.t].n} 노동조합이 파업에 들어갔습니다.`,
    choices: (S, q) => [{t: '임금을 올려 준다', d: '임금 수준 +10%(최대 +20%), 노사 관계 +15', fx: (S, P) => { P.wagePol = Math.min(2, P.wagePol + 1); P.labor += 15; }},
      {t: '버틴다', d: '두 달 동안 그 업종 처리량 −35%, 여론 −4', fx: (S, P) => { addMod(S, {id: 'strike_' + q.t, n: '파업', co: 'p', strike: q.t, months: 2}); P.opinion -= 4; P.labor += 3; }}]}
};

function privatizeResolve(S, q, k) {
  const P = P_(S);
  const bids = [];
  if (k > 0) bids.push({c: P, v: q.book * k * (1 + P.gov / 500)});
  aliveAI(S).forEach(c => { const v = q.book * (0.75 + rng(S) * 0.55); if (c.cash + Math.max(0, creditLimit(S, c) - debtOf(c)) * 0.5 > v && v < Math.max(0, equityOf(S, c)) * 0.4) bids.push({c, v: v * (1 + c.gov / 500)}); });
  if (!bids.length) { logMsg(S, 'hist', `${q.label} 민영화가 유찰되었습니다.`); return; }
  bids.sort((a, b) => b.v - a.v);
  const W = bids[0].c, price = bids[0].v / (1 + W.gov / 500);
  if (W.cash < price) borrow(S, W, price - W.cash + 1);
  W.cash -= price;
  if (!W.ch.includes(q.t)) W.ch.push(q.t);
  if (q.t === 'steel') W.privSteel = true;
  if (W.id === 'p') S.flags.privWon = 1;
  S.bld.filter(b => b.o === 'gov' && b.t === q.t).forEach(b => { b.o = W.id; b.book = price * b.lv / Math.max(1, levelsOf(S, W.id, q.t) + b.lv); });
  S.cos.gov.lost = (S.cos.gov.lost || []).concat([q.t]);
  logMsg(S, W.ai ? 'hist' : 'biz', `${q.label} 민영화: ${W.n}그룹이 ${fmtMoney(price)}에 인수했습니다.`);
}

/* ── 사건 실행 ─────────────────────────── */
function runEvents(S) {
  const yf = yearF(S), y = Math.floor(yf + 1e-9), m = S.t % 12 + 1;
  EVENTS.forEach(e => {
    if (S.evDone[e.id] || e.y !== y || e.m !== m) return;
    S.evDone[e.id] = 1;
    if (e.on) e.on(S);
    logMsg(S, 'hist', `${y}년 ${m}월 ${e.title}`);
    if (e.choices && (!e.cond || e.cond(S))) S.queue.push({id: e.id});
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
  // 노사 분규(1987년 이후)
  if (yf >= 1987 && totalLevels(S, 'p') >= 4) {
    const base = yf < 1991 ? 0.06 : yf < 1998 ? 0.025 : 0.015;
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
