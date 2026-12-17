'use strict';
/* 전국 가문기 — 영지 다스림(영국 경영).
   농사(farm.js)·시설(farmbld.js) 위에 영주로서 다스리는 일을 얹는다.
   - 성하정(城下町): 본거지 성 아래 상인·장인 마을. 성의 단계만큼 키울 수 있고 상업 수입·동원 병력을 늘린다.
   - 라쿠이치·라쿠자(1549~): 자(座)의 독점을 풀어 시장을 키운다. 관소(關所): 통행세를 받지만 상업이 준다(1568~ 오다 쪽·1590~ 전국 철폐).
   - 분국법(가법) 제정·길과 다리 정비·자체 검지(사시다시)·절 기진·순찰과 치안.
   - 광산: 이와미 은광·이쿠노 은광·가이 금산·도이 금산·다다 은동산·사도 금은산·인나이 은산·아시오 동산. 그 지역에 땅이 있으면 채굴을 맡을 수 있다.
   - 다스림 사건: 물싸움(水論)·노부시·자 상인의 청원·절의 불입(不入) 요구·농민의 도산(逃散)·가신 다툼·낭인의 의탁.
   광산 개발 연도는 실제를 따르되(사도 1601, 아시오 1610 등) 수입 크기는 게임용 근사다. */

const TOWN_LV = ['없음', '장터 마을(이치바)', '성 아랫마을', '성하정', '큰 성하정'];
const TOWN_COST = [0, 80, 200, 500, 1200], TOWN_MO = [0, 3, 6, 9, 12];
const ROAD_LV = ['손대지 않음', '길·나루 정비', '역참·다리 정비'], ROAD_COST = [0, 100, 300];
const MINES = [
  {k: 'iwami', n: '이와미 은광(오모리)', r: '오다', ore: '은', y0: 1527, b: 34, d: '1526년 하카타 상인 가미야 주테이가 찾았다. 1533년 회취법(灰吹法)이 들어온 뒤 크게 늘었다'},
  {k: 'ikuno', n: '이쿠노 은광', r: '아사고', ore: '은', y0: 1542, b: 26, d: '다지마의 은광. 1542년 무렵 본격적으로 캤다'},
  {k: 'tada', n: '다다 은동산', r: '가와니시', ore: '은·구리', y0: 1467, b: 14, d: '셋쓰의 오래된 은·구리 광산'},
  {k: 'kai', n: '가이 금산(구로카와·유노오쿠)', r: '미노부', ore: '금', y0: 1500, b: 30, d: '다케다 가문의 고슈 금(甲州金)을 받친 금산'},
  {k: 'toi', n: '도이 금산', r: '이즈', ore: '금', y0: 1577, b: 26, d: '이즈 반도 서쪽 바닷가의 금산'},
  {k: 'sado', n: '사도 금은산(아이카와)', r: '사도', ore: '금·은', y0: 1601, b: 46, d: '1601년에 찾은 사도의 금은산. 막부의 직할이 된다'},
  {k: 'innai', n: '인나이 은산', r: '유자와(데와)', ore: '은', y0: 1606, b: 24, d: '데와 북쪽의 은산'},
  {k: 'ashio', n: '아시오 동산', r: '닛코', ore: '구리', y0: 1610, b: 16, d: '1610년에 찾은 시모쓰케의 구리 광산'}
];
const MINE_COST = [0, 150, 400, 900];

function ruleInit(S) {
  S.rule = Object.assign({town: 0, tq: null, raku: 0, seki: 0, patrol: 0, law: 0, roads: 0, peace: 60, kmul: 1, kenchiY: -99, kishinT: -99, funyu: 0, mines: {}, incY: 0, costY: 0, sekiOff: 0, last: {}}, S.rule || {});
  return S.rule;
}
const ruleOf = S => S.rule || ruleInit(S);
const kashinRole = (S, role) => S.mil ? S.mil.kashin.find(k => k.role === role) : null;
const ruleLevyMul = S => 1 + 0.04 * ruleOf(S).town;
function townInc(S) {
  const R = ruleOf(S); if (!R.town) return 0;
  const kj = kashinRole(S, 'kanjo');
  return (kokuOf(S) * 0.015 + 15) * R.town * (R.raku ? 1.5 : 1) * (R.seki ? 0.85 : 1) * (1 + 0.1 * R.roads) * (kj ? 1 + kj.jeong * 0.01 : 1) * (S.war ? 0.8 : 1);
}
const sekiInc = S => ruleOf(S).seki ? kokuOf(S) * 0.03 + Object.keys(S.est.land).length * 2 : 0;
function mineInfo(S, M) {
  const R = ruleOf(S), r = ridByName(M.r), lv = R.mines[M.k] || 0, y = yearF(S);
  const own = r ? S.est.land[r] || 0 : 0;
  let inc = M.b * lv * (M.k === 'iwami' && y >= 1533 ? 1.6 : 1);
  const direct = y >= 1590 && ['toyotomi', 'tokugawa'].includes(lordOfRegion(r, y));
  if (direct) inc *= 0.5;
  return {r, lv, own, inc, direct, open: y >= M.y0};
}
const patrolCost = S => 1 + Object.keys(S.est.land).length * 0.3;
const sekiBan = S => { const y = yearF(S); return y >= 1590 || (y >= 1568 && ['oda', 'toyotomi', 'tokugawa'].includes(S.fam.fac)); };

/* ── 행동 ── */
function townBlock(S) {
  const R = ruleOf(S), lv = R.town + 1;
  if (lv >= TOWN_LV.length) return '더 키울 수 없다';
  if (R.tq) return '공사 중이다';
  const cl = S.mil ? S.mil.castle : 0; if (cl < lv - 1) return `성을 먼저 '${CASTLE_LV[lv - 1].n}'까지 쌓아야 한다`;
  if (S.est.rice < TOWN_COST[lv] * 0.5) return `곳간이 모자랍니다(먼저 ${TOWN_COST[lv] * 0.5}석)`;
  return '';
}
function buildTown(S) {
  const e = townBlock(S); if (e) return e;
  const R = ruleOf(S), lv = R.town + 1;
  S.est.rice -= TOWN_COST[lv] * 0.5; R.tq = {lv, left: TOWN_MO[lv], pay: TOWN_COST[lv] * 0.5 / TOWN_MO[lv]};
  logMsg(S, 'est', `${regionName(S.fam.seat)}에 ${TOWN_LV[lv]}을 일구기 시작하다.`); return '';
}
function setRule(S, k, v) {
  const R = ruleOf(S), y = yearF(S);
  if (k === 'raku') { if (v && y < 1549) return '라쿠이치령은 1549년(롯카쿠 가문) 무렵부터'; if (v && !R.town) return '장터 마을이 있어야 한다'; R.raku = v ? 1 : 0; if (v) { logMsg(S, 'est', '라쿠이치·라쿠자를 펴다. 누구나 장사할 수 있다.'); if (!R.last.raku) { R.last.raku = 1; addPres(S, 1); } } return ''; }
  if (k === 'seki') { if (v && sekiBan(S)) return '주군이 관소를 없애라 명했다'; R.seki = v ? 1 : 0; return ''; }
  if (k === 'patrol') { R.patrol = v ? 1 : 0; return ''; }
  return '';
}
function makeLaw(S) {
  const R = ruleOf(S); if (R.law) return '이미 가법을 정했다';
  const H0 = head(S), karo = kashinRole(S, 'karo');
  if (statOf(S, H0, 'jeong') < 9 && !(karo && karo.jeong >= 10)) return '가주의 정사 9 이상(또는 정사 10 넘는 가로)이 있어야 한다';
  if (S.est.rice < 60) return '곳간이 모자랍니다(60석)';
  S.est.rice -= 60; R.law = 1; R.peace = Math.min(100, R.peace + 10);
  for (const r in S.est.land) fmOf(S, r).mood = clamp(fmOf(S, r).mood + 5, 0, 100);
  addPres(S, 2); logMsg(S, 'est', `${S.fam.n}의 가법(분국법)을 정하다. 싸움은 양쪽 모두 벌하고(겐카 료세이바이), 연공과 소송의 법도를 밝힌다.`); return '';
}
function buildRoad(S) {
  const R = ruleOf(S), lv = R.roads + 1; if (lv >= ROAD_LV.length) return '더 할 것이 없다';
  if (S.est.rice < ROAD_COST[lv]) return '곳간이 모자랍니다';
  S.est.rice -= ROAD_COST[lv]; R.roads = lv; logMsg(S, 'est', `영지의 ${ROAD_LV[lv]}을 마치다.`); return '';
}
function kenchiCost(S) { return 30 + Object.keys(S.est.land).length * 5; }
function selfKenchi(S) {
  const R = ruleOf(S), H0 = head(S), kj = kashinRole(S, 'kanjo');
  if (yearOf(S.t) - R.kenchiY < 10) return `검지는 10년에 한 번(다음: ${R.kenchiY + 10}년)`;
  if (statOf(S, H0, 'jeong') < 8 && !kj) return '가주의 정사 8 이상 또는 간조 부교가 있어야 한다';
  if (R.kmul >= 1.2) return '더 찾아낼 땅이 없다';
  const c = kenchiCost(S); if (S.est.rice < c) return '곳간이 모자랍니다';
  S.est.rice -= c; R.kenchiY = yearOf(S.t);
  const gain = Math.min(1.2 - R.kmul, 0.04 + (kj ? kj.jeong * 0.003 : statOf(S, H0, 'jeong') * 0.002));
  R.kmul += gain;
  for (const r in S.est.land) fmOf(S, r).mood = clamp(fmOf(S, r).mood - 10, 0, 100);
  logMsg(S, 'est', `영지의 논밭을 새로 재다(사시다시 검지). 장부에 없던 땅이 드러나 연공이 ${wpct(gain)} 늘다. 농민의 원망이 크다.`); return '';
}
function kishin(S) {
  const R = ruleOf(S); if (S.t - R.kishinT < 12) return '한 해에 한 번';
  if (S.est.rice < 50) return '곳간이 모자랍니다(50석)';
  S.est.rice -= 50; R.kishinT = S.t; R.peace = Math.min(100, R.peace + 5); addPres(S, 1);
  for (const r in S.est.land) fmOf(S, r).mood = clamp(fmOf(S, r).mood + 4, 0, 100);
  logMsg(S, 'est', '영지의 절과 신사에 논과 쌀을 기진하다.'); return '';
}
function mineUp(S, k) {
  const M = MINES.find(x => x.k === k); if (!M) return '';
  const I = mineInfo(S, M), lv = I.lv + 1;
  if (!I.open) return `${M.y0}년부터 캘 수 있다`;
  if (I.own < 30) return `${M.r}에 땅이 30단 넘게 있어야 채굴을 맡을 수 있다`;
  if (lv > 3) return '더 늘릴 수 없다';
  if (S.est.rice < MINE_COST[lv]) return '곳간이 모자랍니다';
  S.est.rice -= MINE_COST[lv]; ruleOf(S).mines[k] = lv;
  logMsg(S, 'est', `${M.n}의 갱도를 넓히다(${lv}단계).`); return '';
}

/* ── 달마다 ── */
function ruleMonth(S) {
  const R = ruleOf(S), E = S.est;
  let inc = (townInc(S) + sekiInc(S)) / 12, cost = 0;
  MINES.forEach(M => { const I = mineInfo(S, M); if (I.lv && I.own >= 30) inc += I.inc / 12; else if (I.lv && I.own < 30) { R.mines[M.k] = 0; logMsg(S, 'warn', `${M.r}의 땅을 잃어 ${M.n} 채굴권도 잃었다.`); } });
  if (R.patrol) cost += patrolCost(S);
  if (R.tq) { cost += R.tq.pay; if (--R.tq.left <= 0) { R.town = R.tq.lv; R.tq = null; addPres(S, 1); logMsg(S, 'est', `${regionName(S.fam.seat)}의 ${TOWN_LV[R.town]}이 들어서다.`); } }
  E.rice += inc - cost; R.incY += inc; R.costY += cost;
  // 치안
  const gd = kashinRole(S, 'gundai');
  R.peace += (50 + (R.law ? 10 : 0) - R.peace) * 0.04 + (R.patrol ? 3 : 0) + (gd ? gd.mo * 0.15 : 0) - (S.war && Object.keys(E.land).some(r => S.war.dos.includes(doOf(r))) ? 2 : 0);
  R.peace = clamp(R.peace, 0, 100);
  // 가로: 민심을 돌본다 / 관소: 원망
  const karo = kashinRole(S, 'karo');
  if (karo || R.seki) for (const r in E.land) { const f = fmOf(S, r); f.mood = clamp(f.mood + (karo ? karo.jeong * 0.015 : 0) - (R.seki ? 0.25 : 0), 0, 100); }
  if (R.seki && sekiBan(S)) { R.seki = 0; logMsg(S, 'est', '주군의 명으로 영지의 관소를 없애다.'); }
  // 다스림 사건
  if (!S.queue.length && rnd(S) < 1 / 16) { const L = RULE_EV.filter(X => !X.when || X.when(S)); if (L.length) S.queue.push({k: 'rule', id: pick(S, L).id, r: pick(S, Object.keys(E.land))}); }
}

/* ── 다스림 사건 ── */
const RULE_EV = [
  {id: 'suiron', t: '물싸움(水論)', when: S => Object.keys(S.est.land).length >= 1, x: (S, q) => `가뭄 끝에 ${regionName(q.r)}의 두 마을이 같은 물길을 두고 낫과 몽둥이를 들었다. 판결을 청한다.`, ch: [
    ['가주가 직접 판결한다', '정사로 판단', (S, q) => { const ok = roll(S, head(S), 'jeong', 10); fmOf(S, q.r).mood = clamp(fmOf(S, q.r).mood + (ok ? 6 : -8), 0, 100); return ok ? '물을 나누는 날짜를 정해 주었다. 두 마을이 따른다.' : '한쪽 편을 든 판결이라는 원망을 샀다.'; }],
    ['새 용수로를 낸다(60석)', '민심 +8, 수리 시설 한 단계', (S, q) => { S.est.rice -= 60; const f = fmOf(S, q.r); f.mood = clamp(f.mood + 8, 0, 100); S.est.pond[q.r] = Math.min(3, (S.est.pond[q.r] || 0) + 1); return '새 물길을 내 다툼의 뿌리를 없앴다.'; }, S => S.est.rice < 60 && '곳간이 모자란다'],
    ['다이칸에게 맡긴다', '', (S, q) => { fmOf(S, q.r).mood = clamp(fmOf(S, q.r).mood - 2, 0, 100); return '다이칸이 어물쩍 넘겼다.'; }]]},
  {id: 'nobushi', t: '산적 소굴', when: S => ruleOf(S).peace < 60, x: (S, q) => `${regionName(q.r)} 근처 산에 노부시(들도적) 떼가 자리 잡고 길손과 장꾼을 턴다.`, ch: [
    ['병사를 보내 토벌한다', '병력으로 판단', (S, q) => { const P = milPower(S, 0.5, cmdList(S)[0]); if (P.p * (0.6 + rnd(S) * 0.8) > 10) { ruleOf(S).peace = Math.min(100, ruleOf(S).peace + 15); addPres(S, 1); return '도적 떼를 소탕했다(치안 +15).'; } ruleOf(S).peace -= 8; return '도적이 산속으로 흩어져 잡지 못했다(치안 −8).'; }],
    ['두목을 회유해 아시가루로 쓴다', '아시가루 +8, 치안 +5, 명망 −1', S => { if (S.mil) S.mil.ashi += 8; ruleOf(S).peace += 5; addPres(S, -1); return '도적들이 우리 아시가루가 되었다.'; }],
    ['내버려 둔다', '치안 −12', S => { ruleOf(S).peace -= 12; return ''; }]]},
  {id: 'za', t: '자(座) 상인의 청원', when: S => ruleOf(S).town >= 1, x: () => '기름·소금을 다루는 자(座)의 상인들이 우리 성하정에서 장사를 독점하게 해 달라며 예물을 들고 왔다.', ch: [
    ['독점을 허락한다', '예물 40석, 라쿠이치는 풀린다', S => { S.est.rice += 40; ruleOf(S).raku = 0; return '예물을 받고 독점을 허락했다.'; }],
    ['거절한다', '라쿠이치를 지킨다. 명망 +1', S => { addPres(S, 1); return '누구나 장사할 수 있다고 못 박았다.'; }]]},
  {id: 'funyu', t: '절의 불입(不入) 요구', when: S => ruleOf(S).funyu < 4, x: (S, q) => `${regionName(q.r)}의 큰 절이 '절의 땅에는 영주의 관리가 들어올 수 없다(守護不入)'며 연공 면제를 요구한다.`, ch: [
    ['들어준다', '영지 수입 −2%, 명망 +1, 치안 +4', S => { ruleOf(S).funyu++; addPres(S, 1); ruleOf(S).peace += 4; return '절의 특권을 인정했다.'; }],
    ['거절한다', '민심 −6. 잇코슈가 센 곳에서는 잇키가 일어날 수 있다', (S, q) => { for (const r in S.est.land) fmOf(S, r).mood = clamp(fmOf(S, r).mood - 6, 0, 100); if (['hk', 'ki'].includes(doOf(q.r)) && yearF(S) < 1580 && rnd(S) < 0.3) { S.queue.push({k: 'riot', r: q.r}); return '승려들이 문도를 부추기기 시작했다.'; } return '거절했다. 절과 사이가 틀어졌다.'; }]]},
  {id: 'chosan', t: '농민의 도산(逃散)', when: S => Object.keys(S.est.land).some(r => fmOf(S, r).mood < 40), x: (S, q) => { const r = Object.keys(S.est.land).sort((a, b) => fmOf(S, a).mood - fmOf(S, b).mood)[0]; q.r = r; return `${regionName(r)}의 농민들이 연공에 항의해 마을을 비우고 이웃 영지로 달아났다(逃散). 이대로면 논이 묵는다.`; }, ch: [
    ['연공을 깎아 주고 불러들인다', '그 땅 연공률 −10%p, 민심 +15', (S, q) => { const f = fmOf(S, q.r); if (f.mode === 'byeong') f.rent = Math.max(0.3, f.rent - 0.1); f.mood = clamp(f.mood + 15, 0, 100); return '농민들이 돌아왔다.'; }],
    ['병사를 보내 끌고 온다', '민심 −5, 치안 −5, 명망 −1', (S, q) => { const f = fmOf(S, q.r); f.mood = clamp(f.mood - 5, 0, 100); ruleOf(S).peace -= 5; addPres(S, -1); return '억지로 데려왔지만 원망이 쌓였다.'; }],
    ['내버려 둔다', '올해 그 땅 소출 −30%', (S, q) => { const f = fmOf(S, q.r); f.dmgY = yearOf(S.t); f.dmg = Math.min(0.8, (f.dmg || 0) + 0.3); return '빈 마을의 논이 묵는다.'; }]]},
  {id: 'kenka', t: '가신 다툼', when: S => S.mil && S.mil.kashin.length >= 2, x: (S, q) => { const K = S.mil.kashin; q.a = K[0].id; q.b = K[1].id; return `가신 ${jo(K[0].n, '과', '와')} ${jo(K[1].n, '이', '가')} 술자리에서 칼을 뽑을 뻔했다. 서로 상대를 벌해 달라 한다.`; }, ch: [
    ['양쪽 모두 벌한다(겐카 료세이바이)', '가법이 있으면 원망이 적다', (S, q) => { const d = ruleOf(S).law ? -4 : -10; S.mil.kashin.forEach(k => { if (k.id === q.a || k.id === q.b) k.loy += d; }); return '법도대로 두 사람 모두 근신시켰다.'; }],
    ['앞의 사람 편을 든다', '한쪽 충성 +10, 다른 쪽 −20', (S, q) => { S.mil.kashin.forEach(k => { if (k.id === q.a) k.loy += 10; if (k.id === q.b) k.loy -= 20; }); return '한쪽 손을 들어 주었다.'; }],
    ['술과 예물로 화해시킨다(30석)', '둘 다 충성 +4', (S, q) => { S.est.rice -= 30; S.mil.kashin.forEach(k => { if (k.id === q.a || k.id === q.b) k.loy += 4; }); return '술자리를 다시 열어 화해시켰다.'; }]]},
  {id: 'ronin', t: '낭인의 의탁', when: S => S.mil && S.mil.kashin.length < kashinCap(S), x: () => '주군가가 망해 떠돌던 무사가 찾아와, 녹봉은 적어도 좋으니 받아 달라 청한다.', ch: [
    ['받아들인다', '싼 녹봉의 가신 한 명', S => { const M = S.mil; const k = {id: 'k' + (M.kid++), n: `${pick(S, KASHIN_SUR)} ${genName(S, 'm')}`, mu: ri(S, 6, 13), jeong: ri(S, 3, 10), mo: ri(S, 3, 11), b: S.t - 12 * ri(S, 25, 45), sal: ri(S, 12, 20), loy: 70, role: 'none'}; M.kashin.push(k); logMsg(S, 'war', `낭인 ${jo(k.n, '을', '를')} 가신으로 받아들이다.`); return `${jo(k.n, '이', '가')} 가신이 되었다(무예 ${k.mu}, 녹봉 ${k.sal}석).`; }],
    ['돌려보낸다', '', () => '']]}
];
const RULE_ID = {}; RULE_EV.forEach(X => { RULE_ID[X.id] = X; });
function ruleView(S, q) {
  const X = RULE_ID[q.id]; if (!X) return null;
  const text = typeof X.x === 'function' ? X.x(S, q) : X.x;
  return {title: X.t, text, choices: X.ch.map(([t, d, fn, block]) => ({t, d, dis: block ? block(S, q) || '' : '', fn: () => fn(S, q)}))};
}

/* ── 덧붙임 ── */
const _plotYearR = plotYear;
plotYear = function (S, r, cond) {
  const P = _plotYearR(S, r, cond), R = ruleOf(S);
  const karo = kashinRole(S, 'karo'), kj = kashinRole(S, 'kanjo');
  let lm = (R.law ? 0.9 : 1) * (1 - 0.12 * R.roads) * (karo ? 1 - karo.jeong * 0.02 : 1) * (R.peace < 40 ? 1.3 : 1);
  if (P.leak > 0 && P.leak < 0.99 && lm !== 1) { const nl = clamp(P.leak * lm, 0, 0.9); P.inc = P.inc / (1 - P.leak) * (1 - nl); P.leak = nl; }
  const m = R.kmul * (kj ? 1 + kj.jeong * 0.006 : 1) * (1 - 0.02 * R.funyu);
  if (m !== 1) P.inc *= m;
  return P;
};
const _evViewR = evView;
evView = function (S, q) { if (q.k === 'rule') return ruleView(S, q); return _evViewR(S, q); };
const _yearEndR = yearEnd;
yearEnd = function (S) {
  _yearEndR(S);
  const R = ruleOf(S), L = S.est.ledger[S.est.ledger.length - 1];
  if (L) L.rule = R.incY - R.costY;
  R.incY = 0; R.costY = 0;
};
const _warMonthR = warMonth;
warMonth = function (S) { _warMonthR(S); ruleMonth(S); };
const _farmInitR = farmInit;
farmInit = function (S) { _farmInitR(S); ruleInit(S); };
