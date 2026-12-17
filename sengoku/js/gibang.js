'use strict';
/* 전국 가문기 — 유곽 구체화. social.js의 유곽 기본(정·출입·노래·선물·몸값)을 감싸 넓힌다.
   · 유녀마다 노래·와카(si)·춤(ga)·악기(ak)·특기(sp)·명성(fame)을 가진다. 명성은 재주와 용모, 이름난 손님에게서 자란다.
   · 등급: 유녀 → 으뜸 유녀(그 거리에서 가장 이름난 이) → 다유(명성 75 이상). 서른이 넘으면 유곽을 떠난다(social.js).
   · 경쟁 후원자: 이름난 가문의 자제(NPC)가 같은 유녀에게 마음을 둔다(g.pt, 그 정 g.pv). 연적과 부딪치면 벗·가문 관계가 흔들린다.
   · 풍류 연회: 벗들을 불러 유녀의 노래와 춤을 함께 즐긴다 — 벗의 정이 깊어지지만 난봉 소문의 위험이 있다.
   · 정인의 귀띔: 유곽에는 말이 모인다. 정인이 가중·시세 소문을 전해 준다.
   · 사건: 연적, 다이칸의 억지 요구, 난중의 유녀, 정인의 귀띔. 측실의 재주는 집안에 보탬이 된다.
   유녀 대부분이 빚과 인신매매에 묶여 있었다는 점을 가볍게 다루지 않도록, 몸값·난리 같은 일은 무게 있게 쓴다.
   역사 근거: 중세 일본의 유녀는 항구(무로쓰·에구치·간자키)와 역참에 모여 살았고, 1589년 도요토미 정권이 교토 니조 야나기마치에
   유곽을 허가했다고 전한다. 샤미센은 1560년대 무렵 류큐에서 사카이로 들어왔다고 한다. 다유(太夫)라는 등급 이름은 에도 초기에 굳었다.
   유녀가 읊는 옛 노래 첫 구는 고전 와카·《간긴슈》(1518) 고우타를 이 게임에서 한국어로 옮긴 것이다. 그 밖의 인물·수치는 게임용 근사·창작이다. */

GIBANG.push('다쓰노', '쓰루가', '나가사키', '오사카', '슨푸', '가고시마');
// 지역의 이름난 재주(새 유녀를 낼 때 그 재주를 더한다)
const GI_STYLE = {
  교토: {k: 'ga', n: '교토는 시라뵤시·구세마이 춤의 본고장'}, 사카이: {k: 'ak', n: '사카이는 류큐에서 건너온 샤미센이 먼저 퍼진 항구', sp: 'sori'},
  하카타: {k: 'ga', n: '하카타는 명·조선 상인이 드나드는 항구'}, 야마구치: {k: 'si', n: '야마구치는 오우치 가가 옮겨 온 교토 문화가 남았다', sp: 'geomungo'},
  나라: {k: 'si', n: '나라는 절과 노가쿠의 고장'}, 구와나: {k: 'ga', n: '구와나는 이세 참배길의 나루'},
  오다와라: {k: 'ak', n: '오다와라는 호조 가의 성하', sp: 'saenghwang'}, 오노미치: {k: 'ak', n: '오노미치는 세토 내해 뱃사람의 항구'},
  다쓰노: {k: 'si', n: '무로쓰는 예부터 유녀로 이름난 나루', sp: 'sijo'}, 쓰루가: {k: 'ga', n: '쓰루가는 동해 물산이 모이는 항구'},
  나가사키: {k: 'ak', n: '나가사키는 남만선이 드나드는 항구'}, 오사카: {k: 'ga', n: '오사카는 혼간지 문전 마을에서 큰 성하로', sp: 'geom'},
  슨푸: {k: 'si', n: '슨푸는 이마가와 가의 교토풍 문화'}, 가고시마: {k: 'ga', n: '가고시마는 시마즈 가의 성하'}
};
const GI_SP = {
  geom: {n: '구세마이(춤)', d: '연회의 흥이 크다(연회 효과 +40%)'}, gayageum: {n: '고토', d: '출입 때 정 +1'},
  geomungo: {n: '비와', d: '무사가 좋아한다(노래 창화 정 +1.5)'}, sijo: {n: '고우타', d: '노래로 화답하는 일이 잦다'},
  seohwa: {n: '서화', d: '노래를 받으면 그림으로 답한다(명성이 빨리 오른다)'}, sori: {n: '샤미센', d: '연회의 흥이 크다(연회 효과 +25%)'},
  saenghwang: {n: '피리(류테키)', d: '출입 때 정 +1'}
};
const gbClanN = C => C ? (typeof shortClan === 'function' ? shortClan(C) : C.n) : '';
const GI_RANK = {gi: '유녀', hs: '으뜸 유녀', mg: '다유'};
// 전하는 옛 노래의 첫 구(한국어 옮김). 높은 시재의 유녀가 이 노래로 화답한다
const GI_SIJO = [
  ['꽃의 빛깔은 바래고 말았구나, 덧없이', '오노노 고마치'],
  ['이 세상 떠난 뒤의 추억으로 삼게', '이즈미 시키부'],
  ['시즈여 시즈여, 실패를 감듯 되풀이하여', '시즈카 고젠'],
  ['오래 갈 마음인지 알 수 없어 검은 머리처럼', '호리카와'],
  ['무얼 하려나, 점잔 빼 봐야 한평생은 꿈이로다', '《간긴슈》 고우타'],
  ['내 소매는 썰물에도 드러나지 않는 바닷속 돌처럼', '니조인노 사누키']
];

/* ── 유녀 자료 ── 옛 저장의 유녀에게는 처음 볼 때 채운다 */
function giEnsure(S, g) {
  if (!g || g.ak != null) return g;
  const st = GI_STYLE[regionName(g.loc)] || {};
  g.ak = ri(S, 5, 15);
  if (st.k) g[st.k] = Math.min(20, (g[st.k] || 8) + ri(S, 1, 4));
  g.sp = st.sp && rnd(S) < 0.6 ? st.sp : pick(S, Object.keys(GI_SP));
  g.fame = clamp(Math.round((g.si + g.ga + g.ak - 27) * 1.6 + gTier(g, 'yong') * 6 + ri(S, 0, 14)), 0, 70);
  // 경쟁 후원자: 이름난 가문의 자제
  if (rnd(S) < 0.45) { const L = npcList(S).filter(n => n.sex === 'm' && ageOf(S, n) >= 18 && ageOf(S, n) <= 60); if (L.length) { g.pt = pick(S, L).id; g.pv = ri(S, 10, 45); } }
  return g;
}
const _newGisaeng0 = newGisaeng;
newGisaeng = function (S, r) { return giEnsure(S, _newGisaeng0(S, r)); };
const _giRoster0 = giRoster;
giRoster = function (S, r) {
  let L = _giRoster0(S, r);
  // 큰 유곽(교토·사카이·하카타)은 다섯까지
  const big = ['교토', '사카이', '하카타'].includes(regionName(r));
  while (big && L.length < 5) { L.push(newGisaeng(S, r)); S.soc.gi[r] = L.map(g => g.id); }
  L.forEach(g => giEnsure(S, g));
  return L;
};
function giRank(S, g) {
  if (g.fame >= 75) return 'mg';
  const L = (S.soc.gi[g.loc] || []).map(i => S.chars[i]).filter(x => x && x.fam === 'gi' && isAlive(x));
  const top = L.slice().sort((a, b) => (b.fame || 0) - (a.fame || 0))[0];
  return top && top.id === g.id && ageOf(S, g) >= 20 && g.fame >= 35 ? 'hs' : 'gi';
}
const giRankN = (S, g) => GI_RANK[giRank(S, g)];
const giPatron = (S, g) => { const n = g.pt && S.chars[g.pt]; return n && isAlive(n) ? n : null; };
// 이름난 유녀일수록 마음을 얻기 어렵다
const giHard = g => 1 - (g.fame || 0) / 260;
const giEra = S => yearF(S) >= 1589 ? 1.3 : 1; // 공인 유곽 뒤에는 값이 오른다

/* ── 비용 ── social.js의 비용에 명성과 시대를 곱한다 */
const giVisitCost2 = (S, a, g) => Math.round(giVisitCost(S, a, g) * (1 + (g.fame || 0) / 120) * giEra(S));
const GIFT = {
  s: {n: '비단 한 필', m: 1, af: 1},
  m: {n: '빗·비녀와 향', m: 2.6, af: 2.2},
  l: {n: '고소데 한 벌과 살림집', m: 7, af: 4.6, fame: 2}
};
const giGiftCost2 = (S, g, k) => Math.round(giGiftCost(g) * GIFT[k].m * (1 + (g.fame || 0) / 150) * giEra(S));
const giTakeCost2 = (S, g) => Math.round(giTakeCost(g) * (1 + (g.fame || 0) / 80) * (giPatron(S, g) && g.pv >= 40 ? 1.25 : 1) * giEra(S));
const giBanqCost = (S, g) => Math.round((45 + (g.fame || 0) * 0.8) * giEra(S));

/* ── 출입 ── 원래 계산을 쓰되 명성(마음 얻기 어려움)·악기·특기를 더한다 */
giVisit = function (S, a, id) {
  const b = actorBlock(S, a, 1); if (b) return b;
  const g = giEnsure(S, giFind(S, id)); if (!g) return '유녀가 없습니다';
  const cost = giVisitCost2(S, a, g); if (S.est.rice < cost) return `곳간이 모자랍니다(${cost}석)`;
  S.est.rice -= cost;
  const before = affOf(g, a);
  const d = (3 + gTier(a, 'yong') * 1.5 + statOf(S, a, 'cheo') / 5 + (g.ga >= 12 ? 1 : 0) + (g.ak >= 13 ? 0.6 : 0) + (g.sp === 'gayageum' || g.sp === 'saenghwang' ? 1 : 0)) * giMul(a) * giHard(g);
  giAff(g, a, d);
  g.lv = g.lv || {}; g.lv[a.id] = S.t;
  if (S.fam.pres >= 60 && rnd(S) < 0.3) g.fame = Math.min(100, g.fame + 0.5); // 이름난 집안 손님
  a.gv = (a.gv || 0) + 1; rakeCheck(S, a);
  const sp = GI_SP[g.sp] && g.sp !== 'seohwa' ? GI_SP[g.sp].n : '노래와 춤';
  return `${gibangN(S)}에서 ${g.n}의 ${jo(sp, '을', '를')} 즐겼다(정 ${Math.round(affOf(g, a))}).` + giCheck(S, a, g, before);
};

/* ── 노래 창화 ── 원래 노래 주기 뒤에, 시재 높은 유녀가 옛 노래로 화답하면 정·명성이 더 오른다 */
const _giPoem0 = giPoem;
giPoem = function (S, a, id) {
  const g = giEnsure(S, giFind(S, id));
  const before = g ? affOf(g, a) : 0;
  let m = _giPoem0(S, a, id);
  if (!g || affOf(g, a) <= before) return m; // 막혔거나 시큰둥했다
  // 명성 높은 유녀는 정이 덜 오른다
  const gain = affOf(g, a) - before; giAff(g, a, -gain * (1 - giHard(g)));
  if (g.sp === 'geomungo') giAff(g, a, 1.5);
  if (g.si >= 14 && rnd(S) < (g.sp === 'sijo' ? 0.7 : 0.4)) {
    const [l, w] = pick(S, GI_SIJO);
    giAff(g, a, 2); g.fame = Math.min(100, g.fame + 0.8);
    m += ` ${jo(g.n, '이', '가')} 옛 노래 「${l}…」(${w})를 읊어 화답했다.`;
    if (poemQ(S, a, true) >= 17 && rnd(S) < 0.35) { a.pres += 1; S.fam.pres += 0.5; logMsg(S, 'fam', `${jo(fullName(S, a), '과', '와')} ${regionName(g.loc)} 유녀 ${jo(g.n, '이', '가')} 주고받은 노래가 사람들 입에 오르내리다.`); }
  }
  if (g.sp === 'seohwa' && rnd(S) < 0.5) { g.fame = Math.min(100, g.fame + 1); m += ' 답으로 부채에 매화 한 가지를 그려 보냈다.'; }
  return m;
};

/* ── 선물(세 가지) ── kind: s 비단 · m 빗·비녀 · l 고소데·살림집 */
giGift = function (S, a, id, kind) {
  const k = GIFT[kind] ? kind : 's';
  const b = actorBlock(S, a, 1); if (b) return b;
  const g = giEnsure(S, giFind(S, id)); if (!g) return '유녀가 없습니다';
  const cost = giGiftCost2(S, g, k); if (S.est.rice < cost) return `곳간이 모자랍니다(${cost}석)`;
  S.est.rice -= cost;
  const before = affOf(g, a);
  // 같은 달에 거듭 보내면 반씩 덜 기뻐한다
  g.gc = g.gc || {}; const gc = g.gc[a.id] && g.gc[a.id][0] === S.t ? g.gc[a.id][1] : 0; g.gc[a.id] = [S.t, gc + 1];
  giAff(g, a, (8 + (g.tr.includes('tam') ? 5 : 0) - (g.tr.includes('cheong') ? 4 : 0)) * GIFT[k].af * (a.tr.includes('jeolje') ? 0.7 : 1) * giHard(g) * Math.pow(0.5, gc));
  if (GIFT[k].fame) g.fame = Math.min(100, g.fame + GIFT[k].fame);
  // 큰 선물은 연적의 마음을 꺾고 소문이 난다
  if (k === 'l') { if (g.pv) g.pv = Math.max(0, g.pv - 12); a.gv = (a.gv || 0) + 1; rakeCheck(S, a); }
  g.lv = g.lv || {}; g.lv[a.id] = S.t;
  return `${g.n}에게 ${jo(GIFT[k].n, '을', '를')} 보냈다(${fmtRice(S, cost)}, 정 ${Math.round(affOf(g, a))}).` + giCheck(S, a, g, before);
};

/* ── 풍류 연회 ── 정 깊은 벗 셋을 불러 유녀의 노래와 춤을 즐긴다. 석 달에 한 번 */
function giBanquet(S, a, id) {
  const b = actorBlock(S, a, 1); if (b) return b;
  const g = giEnsure(S, giFind(S, id)); if (!g) return '유녀가 없습니다';
  if (!coolOk(S, 'gb' + a.id)) return '연회는 석 달에 한 번 엽니다';
  const cost = giBanqCost(S, g); if (S.est.rice < cost) return `곳간이 모자랍니다(${cost}석)`;
  const guests = npcList(S).filter(n => n.sex === 'm' && relOf(a, n) >= 5 && !(n.ex && S.t < n.ex)).sort((x, y) => relOf(a, y) - relOf(a, x)).slice(0, 3);
  if (!guests.length) return '함께할 벗이 없습니다(벗의 정 5 이상)';
  S.est.rice -= cost; setCool(S, 'gb' + a.id, 3);
  const fx = 1 + (g.sp === 'geom' ? 0.4 : g.sp === 'sori' ? 0.25 : 0) + (g.ga + g.ak - 20) * 0.02 + (g.fame || 0) / 200;
  guests.forEach(n => {
    let d = (5 + compat(a, n) * 1.5) * fx;
    if (n.tr.includes('cheong') || n.tr.includes('gyeom')) d *= 0.5; // 청렴하거나 겸손한 이는 덜 즐긴다
    relAdd(a, n, d); relAdd(n, a, d * 0.7);
    if (giPatron(S, g) && giPatron(S, g).id === n.id) g.pv = Math.max(0, g.pv - 5);
  });
  const before = affOf(g, a);
  giAff(g, a, 5 * giMul(a) * giHard(g)); g.lv = g.lv || {}; g.lv[a.id] = S.t;
  g.fame = Math.min(100, g.fame + 1.5);
  if (g.fame >= 50) { a.pres += 1; S.fam.pres += 0.5; }
  a.gv = (a.gv || 0) + 2; rakeCheck(S, a);
  logMsg(S, 'fam', `${jo(fullName(S, a), '이', '가')} ${regionName(g.loc)}에서 ${jo(g.n, '을', '를')} 불러 풍류 연회를 열다: ${guests.map(n => fullName(S, n)).join(', ')}.`);
  return `연회를 열었다(${fmtRice(S, cost)}): ${guests.map(n => `${fullName(S, n)} 정 ${Math.round(relOf(a, n))}`).join(', ')}.` + giCheck(S, a, g, before);
}

/* ── 몸값 ── 경쟁 후원자가 있으면 그와 그 가문이 서운해한다 */
const _giTake0 = giTake;
giTake = function (S, a, id) {
  const g = giEnsure(S, giFind(S, id)); if (!g) return '유녀가 없습니다';
  const n = giPatron(S, g), pv = g.pv || 0;
  // 원래 몸값 대신 명성을 반영한 값을 받는다: 차액을 먼저 확인하고 원 함수가 기본값을 뺀다
  const extra = giTakeCost2(S, g) - giTakeCost(g);
  if (S.est.rice < giTakeCost2(S, g)) return `몸값이 모자랍니다(${giTakeCost2(S, g)}석)`;
  const m = _giTake0(S, a, id);
  if (g.cheop !== a.id) return m;
  S.est.rice -= Math.max(0, extra);
  g.fame = Math.round(g.fame);
  if (n && pv >= 30) {
    relAdd(a, n, -15); relAdd(n, a, -15); const C = clanOf(n); if (C) clanAdd(S, C.id, -5);
    logMsg(S, 'clan', `${jo(fullName(S, n), '이', '가')} 마음에 둔 ${jo(g.n, '을', '를')} 빼앗겼다며 서운해하다(${C ? gbClanN(C) : ''} 관계 −5).`);
    return m + ` 연적 ${jo(fullName(S, n), '이', '가')} 서운해한다.`;
  }
  return m;
};

/* ── 양보 ── 연적에게 유녀를 양보한다: 정은 사라지고 그와의 정이 깊어진다 */
function giYield(S, a, id) {
  const g = giEnsure(S, giFind(S, id)); if (!g) return '유녀가 없습니다';
  const n = giPatron(S, g); if (!n) return '경쟁하는 이가 없습니다';
  if (affOf(g, a) < 10) return '양보할 만한 정이 없습니다';
  g.af[a.id] = 0; g.pv = Math.min(100, (g.pv || 0) + 15);
  relAdd(a, n, 12); relAdd(n, a, 12);
  return `${jo(g.n, '을', '를')} ${fullName(S, n)}에게 양보했다(벗의 정 ${Math.round(relOf(a, n))}).`;
}

/* ── 측실의 재주 ── 시재 높은 측실은 남편의 노래를 다듬고, 춤·악기에 능한 측실은 렌가회를 빛낸다 */
const cheopOf = (S, a) => (a.cheops || []).map(i => S.chars[i]).filter(x => x && isAlive(x) && x.fam === 'p');
const _poemQ0 = poemQ;
poemQ = function (S, c, noRand) {
  const q = _poemQ0(S, c, noRand);
  return cheopOf(S, c).some(w => (w.si || 0) >= 13) ? q + 1.5 : q;
};
const _sihoe0 = sihoe;
sihoe = function (S, a) {
  const m = _sihoe0(S, a);
  const w = cheopOf(S, a).find(x => (x.ga || 0) >= 13 || (x.ak || 0) >= 13);
  if (w && /^렌가회를 열었다/.test(m)) { S.fam.pres += 0.5; return m + ` 측실 ${w.n}의 ${jo(GI_SP[w.sp] ? GI_SP[w.sp].n : '노래와 춤', '이', '가')} 자리를 빛냈다(명망 +0.5).`; }
  return m;
};

/* ── 달마다 ── 명성·연적·사건 */
function gibangMonth(S) {
  const y = yearF(S), m = monthOf(S.t);
  Object.keys(S.soc.gi || {}).forEach(r => {
    (S.soc.gi[r] || []).forEach(id => {
      const g = S.chars[id]; if (!g || g.fam !== 'gi' || !isAlive(g)) return;
      giEnsure(S, g);
      const age = ageOf(S, g);
      // 명성: 젊어서는 재주만큼 오르고, 스물여섯이 넘으면 내린다
      g.fame = clamp(g.fame + ((g.si + g.ga + g.ak) / 45 + gTier(g, 'yong') * 0.15 - 0.55) * 0.12 - (age > 26 ? 0.12 : 0), 0, 100);
      // 연적
      const n = giPatron(S, g);
      if (g.pt && !n) { g.pt = 0; g.pv = 0; }
      if (n) {
        g.pv = clamp((g.pv || 0) + (rnd(S) - 0.42) * 3, 0, 100);
        // 연적이 그녀의 몸값을 치러 데려간다
        if (g.pv >= 70 && rnd(S) < 0.025) {
          Object.entries(g.af || {}).forEach(([aid, v]) => { const a = S.chars[aid]; if (a && v >= 50) { relAdd(a, n, -10); if (v >= 60 && !a.tr.includes('sangsa')) a.tr.push('sangsa'); logMsg(S, 'fam', `${fullName(S, a)}의 정인 ${jo(g.n, '을', '를')} ${jo(fullName(S, n), '이', '가')} 몸값을 치러 데려갔다.`); } });
          g.fam = 'gix'; S.soc.gi[r] = S.soc.gi[r].filter(i => i !== g.id);
          if (!g.kids.length) delete S.chars[g.id];
          return;
        }
        // 연적과 부딪친다
        const rival = Object.keys(g.af || {}).map(aid => S.chars[aid]).find(a => a && isAlive(a) && a.fam === 'p' && affOf(g, a) >= 45 && relOf(a, n) < 75);
        if (rival && g.pv >= 40 && rnd(S) < 0.02 && !S.queue.some(q => q.k === 'gb')) S.queue.push({k: 'gb', e: 'rival', g: g.id, a: rival.id, n: n.id});
      } else if (rnd(S) < 0.004) { const L = npcList(S).filter(x => x.sex === 'm' && ageOf(S, x) >= 18 && ageOf(S, x) <= 60); if (L.length) { g.pt = pick(S, L).id; g.pv = ri(S, 10, 35); } }
      // 정인의 소문
      Object.keys(g.af || {}).forEach(aid => {
        const a = S.chars[aid]; if (!a || !isAlive(a) || a.fam !== 'p' || g.af[aid] < 55) return;
        if (S.t - ((g.lv && g.lv[aid]) || -99) <= 3 && rnd(S) < 1 / 30 && !S.queue.some(q => q.k === 'gb')) S.queue.push({k: 'gb', e: 'info', g: g.id, a: a.id});
      });
      // 난중의 유녀: 싸움이 그녀의 지역에 닥치면
      if (S.war && S.war.dos.includes(doOf(r)) && !g.uigi && Object.values(g.af || {}).some(v => v >= 50) && rnd(S) < 0.05 && !S.queue.some(q => q.k === 'gb')) { g.uigi = 1; S.queue.push({k: 'gb', e: 'uigi', g: g.id}); }
    });
  });
  // 억지 요구: 집안 사람이 유곽이 있는 지역의 다이칸일 때
  if (rnd(S) < 1 / 40) {
    const towns = giTowns();
    const c = famChars(S).find(x => x.off && x.post && towns.includes(x.post) && typeof grpOf === 'function' && grpOf(x) === 'su');
    if (c && !S.queue.some(q => q.k === 'gb')) { const g = giRoster(S, c.post).find(x => !affOf(x, c)); if (g) S.queue.push({k: 'gb', e: 'sucheong', g: g.id, c: c.id}); }
  }
  if (m === 12) famChars(S).filter(w => w.cheop && w.gi).forEach(w => { if (w.si >= 13) { const h = S.chars[w.cheop]; if (isAlive(h)) h.px = (h.px || 0) + 1; } });
}
const _socialMonth1 = socialMonth;
socialMonth = function (S) { _socialMonth1(S); if (S.soc) gibangMonth(S); };

/* ── 사건 화면 ── */
function gbView(S, q) {
  const g = S.chars[q.g];
  if (q.e === 'rival') {
    const a = S.chars[q.a], n = S.chars[q.n];
    if (!g || g.fam !== 'gi' || !isAlive(a) || !isAlive(n)) return null;
    const C = clanOf(n), my = poemQ(S, a, true), his = statOf(S, n, 'hak') * 0.6 + 6;
    return {title: `연적 — ${g.n}`, text: `${regionName(g.loc)}의 ${giRankN(S, g)} ${jo(g.n, '을', '를')} 두고 ${C ? gbClanN(C) + '의 ' : ''}${fullName(S, n)}(${ageOf(S, n)}세${n.rank ? ', ' + rankName(n.rank) : ''})과 ${jo(fullName(S, a), '이', '가')} 부딪쳤다. 기방에 소문이 자자하다. (${fullName(S, a)}의 정 ${Math.round(affOf(g, a))} · 연적의 정 ${Math.round(g.pv)})`, choices: [
      {t: '노래로 겨룬다', d: `시재 ${Math.round(my)} 대 약 ${Math.round(his)}. 이기면 명망·정, 지면 웃음거리`, fn: () => { const w = poemQ(S, a) - (his + ri(S, 0, 6)); if (w >= 0) { giAff(g, a, 10); g.pv = Math.max(0, g.pv - 30); a.pres += 1; S.fam.pres += 1; relAdd(n, a, -4); logMsg(S, 'fam', `${jo(fullName(S, a), '이', '가')} ${jo(g.n, '을', '를')} 두고 ${jo(fullName(S, n), '과', '와')} 시를 겨루어 이기다.`); return '노래로 이겼다(정 +10, 명망 +1).'; } giAff(g, a, -5); S.fam.pres = Math.max(0, S.fam.pres - 1); g.pv = Math.min(100, g.pv + 10); return '시가 처져 웃음거리가 되었다(명망 −1).'; }},
      {t: '정면으로 맞선다', d: '정 +8, 연적의 정 −20. 그와 그 가문의 관계가 나빠진다', fn: () => { giAff(g, a, 8); g.pv = Math.max(0, g.pv - 20); relAdd(a, n, -15); relAdd(n, a, -15); if (C) clanAdd(S, C.id, -4); return ''; }},
      {t: '양보한다', d: '정이 사라지고 그와의 정이 깊어진다(+12)', fn: () => giYield(S, a, g.id)}]};
  }
  if (q.e === 'info') {
    const a = S.chars[q.a];
    if (!g || g.fam !== 'gi' || !isAlive(a) || a.fam !== 'p') return null;
    if (a.off) {
      return {title: `정인의 귀띔 — ${g.n}`, text: `${regionName(g.loc)}의 ${jo(g.n, '이', '가')} 술자리에서 들은 말을 ${fullName(S, a)}에게 넌지시 전했다. 주군 가중의 누가 ${a.off ? offName(S, OFF[a.off]) + ' ' : ''}${jo(fullName(S, a), '을', '를')} 두고 무슨 말을 하는지, 다음 인사가 어떻게 될지.`, choices: [
        {t: '귀띔대로 처신한다', d: '총애 +4, 평정 +4', fn: () => { a.fav = Math.min(100, (a.fav || 0) + 4); a.merit += 4; return ''; }},
        {t: '유곽의 말은 흘려듣는다', d: '절제 — 명망 +0.5', fn: () => { S.fam.pres += 0.5; return ''; }}]};
    }
    const gain = ri(S, 20, 60);
    return {title: `정인의 귀띔 — ${g.n}`, text: `${regionName(g.loc)}의 ${jo(g.n, '이', '가')} 도매상(도이야)과 상인들이 하는 말을 ${fullName(S, a)}에게 전했다. 쌀값이 곧 오를 것이라 한다.`, choices: [
      {t: '귀띔대로 곡식을 사고판다', d: `이득 약 ${gain}석(빗나갈 수도 있다)`, fn: () => { const ok = rnd(S) < 0.7; S.est.rice += ok ? gain : -Math.round(gain / 2); return ok ? `소문이 맞았다(+${gain}석).` : '소문이 빗나갔다.'; }},
      {t: '흘려듣는다', d: '', fn: () => ''}]};
  }
  if (q.e === 'sucheong') {
    const c = S.chars[q.c];
    if (!g || g.fam !== 'gi' || !isAlive(c) || !c.off || !c.post) return null;
    return {title: `억지 요구 — ${regionName(c.post)}`, text: `${regionName(c.post)}의 다이칸 ${jo(fullName(S, c), '이', '가')} 연회 자리에 부르려 한 유녀 ${jo(g.n, '이', '가')} 거절했다. 마음에 둔 사람이 있다며 어떤 벌을 받더라도 갈 수 없다고 한다. 유곽 주인이 눈치를 본다.`, choices: [
      {t: '그 뜻을 존중한다', d: '명망 +2, 평정 +1. 마을에 칭송이 돈다', fn: () => { S.fam.pres += 2; c.merit += 1; giAff(g, c, 15); g.fame = Math.min(100, g.fame + 3); if (S.est.land[c.post] && typeof fmOf === 'function') fmOf(S, c.post).mood += 3; logMsg(S, 'off', `${regionName(c.post)} 다이칸 ${jo(fullName(S, c), '이', '가')} 부름을 거절한 유녀 ${g.n}의 뜻을 받아 주다.`); return ''; }},
      {t: '권세로 벌한다', d: '명망 −2, 탐학 소문(평정 −6, 메쓰케의 눈길)', fn: () => { S.fam.pres = Math.max(0, S.fam.pres - 2); c.merit -= 6; if (S.est.land[c.post] && typeof fmOf === 'function') fmOf(S, c.post).mood -= 6; if (rnd(S) < 0.25 && !S.queue.some(x => x.k === 'amhaeng')) S.queue.push({k: 'amhaeng', c: c.id}); logMsg(S, 'warn', `${regionName(c.post)} 다이칸 ${jo(fullName(S, c), '이', '가')} 부름을 거절한 유녀를 벌했다는 소문이 돈다.`); return ''; }},
      {t: '모른 체한다', d: '', fn: () => ''}]};
  }
  if (q.e === 'uigi') {
    if (!g || g.fam !== 'gi' || !isAlive(g) || !S.war) return null;
    const lovers = Object.keys(g.af || {}).map(i => S.chars[i]).filter(a => a && isAlive(a) && a.fam === 'p' && affOf(g, a) >= 50);
    return {title: `난중의 유녀 — ${g.n}`, text: `${S.war.n}의 불길이 ${regionName(g.loc)}에 닥쳤다. ${lovers.length ? fullName(S, lovers[0]) + '의 정인 ' : ''}${jo(g.n, '이', '가')} 달아나지 않고 마을에 남아 다친 이들을 돌보겠다고 한다.`, choices: [
      {t: '데려와 피신시킨다(40석)', d: '그녀는 살지만 소문은 엇갈린다', dis: S.est.rice < 40 ? '곳간이 모자랍니다' : '', fn: () => { S.est.rice -= 40; lovers.forEach(a => giAff(g, a, 15)); return `${jo(g.n, '을', '를')} 피신시켰다.`; }},
      {t: '그 뜻을 기린다', d: '그녀는 마을에 남다가 목숨을 잃을 수 있다. 살아남든 죽든 이름이 남는다(명망 +3)', fn: () => { S.fam.pres += 3; g.fame = 100; if (rnd(S) < 0.5) { lovers.forEach(a => { if (!a.tr.includes('sangsa')) a.tr.push('sangsa'); }); kill(S, g, S.war.n + ' 중 난리에'); logMsg(S, 'hist', `${regionName(g.loc)}의 유녀 ${jo(g.n, '이', '가')} ${S.war.n} 중에 다친 이들을 돌보다 목숨을 잃다. 사람들이 그 이름을 기억한다.`); return `${jo(g.n, '이', '가')} 끝내 돌아오지 못했다. 사람들이 그 이름을 기억한다.`; } logMsg(S, 'hist', `${regionName(g.loc)}의 유녀 ${jo(g.n, '이', '가')} ${S.war.n} 중에 백성을 도와 이름을 얻다.`); return `${jo(g.n, '이', '가')} 살아남아 이름을 얻었다.`; }}]};
  }
  return null;
}
const _evView2 = evView;
evView = function (S, q) { if (q.k === 'gb') return gbView(S, q); return _evView2(S, q); };

/* ── 화면 행동 ── */
const _socAct1 = socAct;
socAct = function (S, a, d) {
  const A = S.chars[UI.sa] || head(S);
  switch (a) {
    case 'gSel': UI.gsel = d.v; return '';
    case 'gGift': return giGift(S, A, d.v, d.k);
    case 'gBanq': return giBanquet(S, A, d.v);
    case 'gYield': return giYield(S, A, d.v);
  }
  return _socAct1(S, a, d);
};

/* ── 유곽 카드(교유 탭) ── 명부 표 + 고른 유녀의 자세한 모습 */
const giBar = (v, max, col) => `<span class="bar"><i style="width:${clamp(v / max * 100, 0, 100).toFixed(0)}%;background:${col || 'var(--gold)'}"></i></span>`;
function gibangCard(S, A) {
  const towns = giTowns();
  let T = UI.gtown && towns.includes(UI.gtown) ? UI.gtown : (towns.includes(A.off && A.post) ? A.post : towns.slice().sort((p, q) => { const r0 = A.loc || S.fam.seat; const d = r => DG[r0] && DG[r] ? Math.hypot(DG[r0].lx - DG[r].lx, DG[r0].ly - DG[r].ly) : 0; return d(p) - d(q); })[0]);
  UI.gtown = T;
  const G = giRoster(S, T), gb = actorBlock(S, A, 1), st = GI_STYLE[regionName(T)];
  let g = S.chars[UI.gsel]; if (!g || !G.includes(g)) { g = G.slice().sort((x, y) => affOf(y, A) - affOf(x, A) || y.fame - x.fame)[0]; UI.gsel = g && g.id; }
  let h = `<div class="card gibang"><h3>${gibangN(S)} <span class="dim small">${esc(regionName(T))}${st ? ' · ' + esc(st.n) : ''}</span></h3>
    <div class="seg">${towns.map(r => `<button class="btn xs ${r === T ? 'on' : 'ghost'}" data-a="gtown" data-v="${r}">${esc(regionName(r))}</button>`).join('')}</div>
    <p class="small dim">유녀를 골라 자세히 본다. 출입·노래 창화·선물·연회로 정(0~100)을 쌓는다. 이름난 유녀(명성)일수록 값이 비싸고 마음을 얻기 어렵다. 정 50이면 정인(아이를 볼 수 있고 소문을 전해 준다), 60이면 몸값을 치러 측실로 들인다. 이름난 가문의 자제가 같은 유녀에게 마음을 두면 연적이 된다.</p>
    ${gb ? `<p class="small bad">${esc(gb)}</p>` : ''}
    <table class="tbl gi-list"><tr><th>이름</th><th class="r">나이</th><th>등급</th><th class="r">명성</th><th class="r">노래·춤·악기</th><th class="r">정</th></tr>
    ${G.map(x => { const v = affOf(x, A), on = g && x.id === g.id; return `<tr class="${on ? 'mine' : ''} clk" data-a="gSel" data-v="${x.id}"><td><span class="pt-name">${portraitFace(S, x)}<span>${esc(x.n)}<br><span class="small dim">${esc(GI_SP[x.sp] ? GI_SP[x.sp].n : '')}</span></span></span></td><td class="r">${ageOf(S, x)}</td><td class="small">${giRankN(S, x)}</td><td class="r">${Math.round(x.fame)}</td><td class="r small">${x.si}·${x.ga}·${x.ak}</td><td class="r"><b class="${v >= 50 ? 'violet' : ''}">${Math.round(v)}</b>${v >= 50 ? '<br><span class="small violet">정인</span>' : ''}</td></tr>`; }).join('')}</table>`;
  if (g) h += giProfile(S, A, g, gb);
  return h + '</div>';
}
function giProfile(S, A, g, gb) {
  const v = affOf(g, A), yt = gTier(g, 'yong'), n = giPatron(S, g), dis = gb ? 'disabled' : '';
  const others = famChars(S).filter(c => c.id !== A.id && affOf(g, c) >= 5);
  const tk = giTakeCost2(S, g), bq = giBanqCost(S, g), bqOk = coolOk(S, 'gb' + A.id);
  const per = g.tr.filter(t => PERSONALITY.includes(t)).map(t => TRAITS[t].n).join('·');
  return `<div class="gi-prof">
    <div class="gi-pt">${portraitImg(S, g, 'gi')}</div>
    <div class="gi-info">
      <h4>${esc(g.n)} <span class="dim small">${ageOf(S, g)}세 · ${giRankN(S, g)} · ${yt ? esc(trName(g, GENE.yong.ids[yt])) : '용모 보통'}${per ? ' · ' + esc(per) : ''}</span></h4>
      <div class="facrow"><span>노래·와카</span>${giBar(g.si, 20)}<b>${g.si}</b></div>
      <div class="facrow"><span>춤</span>${giBar(g.ga, 20)}<b>${g.ga}</b></div>
      <div class="facrow"><span>악기</span>${giBar(g.ak, 20)}<b>${g.ak}</b></div>
      <div class="facrow"><span>명성</span>${giBar(g.fame, 100, 'var(--violet)')}<b>${Math.round(g.fame)}</b></div>
      <div class="facrow"><span>${esc(A.n)}의 정</span>${giBar(v, 100, 'var(--bad)')}<b>${Math.round(v)}</b></div>
      <p class="small">특기 <b>${esc(GI_SP[g.sp] ? GI_SP[g.sp].n : '-')}</b> <span class="dim">— ${esc(GI_SP[g.sp] ? GI_SP[g.sp].d : '')}</span></p>
      ${n ? `<p class="small">연적 <b>${esc(fullName(S, n))}</b> <span class="dim">${esc(gbClanN(clanOf(n)))} · ${ageOf(S, n)}세 · 그의 정 ${Math.round(g.pv)} · 우리와의 정 ${Math.round(relOf(A, n))}</span></p>` : '<p class="small dim">마음을 둔 다른 후원자는 없다.</p>'}
      ${others.length ? `<p class="small dim">집안의 다른 사내: ${others.map(c => `${esc(fullName(S, c))} 정 ${Math.round(affOf(g, c))}`).join(', ')}</p>` : ''}
    </div></div>
    <div class="btns gi-act">
      <button class="btn sm" data-a="gVisit" data-v="${g.id}" ${dis}>출입 ${giVisitCost2(S, A, g)}석</button>
      <button class="btn sm" data-a="gPoem" data-v="${g.id}" ${dis || (coolOk(S, 'gp' + A.id + g.id) ? '' : 'disabled title="이달에 이미 노래를 주었다"')}>노래 창화</button>
      <button class="btn sm ghost" data-a="gBanq" data-v="${g.id}" ${dis || (bqOk ? '' : 'disabled title="석 달에 한 번"')} title="벗 셋을 불러 함께 즐긴다">풍류 연회 ${bq}석</button>
    </div>
    <div class="btns gi-act"><span class="small dim">선물</span>${Object.entries(GIFT).map(([k, x]) => `<button class="btn xs ghost" data-a="gGift" data-v="${g.id}" data-k="${k}" ${dis}>${esc(x.n)} ${giGiftCost2(S, g, k)}석</button>`).join('')}</div>
    <div class="btns gi-act">${v >= 60 ? `<button class="btn sm" data-a="gTake" data-v="${g.id}" ${dis}>몸값 치러 측실로 ${tk}석</button>` : `<span class="small dim">몸값: 정 60 이상(값 약 ${tk}석)</span>`}${n && v >= 10 ? `<button class="btn xs ghost" data-a="gYield" data-v="${g.id}">연적에게 양보</button>` : ''}</div>`;
}
