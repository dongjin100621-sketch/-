'use strict';
/* 자본의 대륙 — 실제 역사: 미국 기업의 경영자 승계·이름 변경·분할·합병·파산, 역대 대통령과 정책, 정치 사건
   연도·인물·사건은 실제를 따르고(일부 월은 근사), 효과 수치는 게임용이다. 확실하지 않은 경영자는 "전문 경영인"으로 적었다.
   기업 성장과 순위는 게임 안에서 정해지므로 실제와 다를 수 있다. 플레이어 회사의 자산은 이 대본이 건드리지 않는다. */

/* ── 공통 ─────────────────────────────── */
const REAL_TRAITS = ['engineer', 'merchant', 'networker', 'global', 'visionary', 'bulldozer', 'prudent', 'frugal', 'laborite', 'gentle'];
function realPerson(name, born, seed) { // 실존 인물: 특성은 중립적인 것 가운데 이름으로 고정해 고른다
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const a = REAL_TRAITS[Math.abs(h) % REAL_TRAITS.length], b = REAL_TRAITS[Math.abs(h >> 5) % REAL_TRAITS.length];
  return {n: name, born: born || null, f: false, tr: a === b ? [a] : [a, b], ab: 3 + (Math.abs(h >> 9) % 3), real: true};
}
function coLive(S, id) { const C = S.cos[id]; return C && C.alive && !C.dormant ? C : null; }
function hNewCo(S, d) { // 분할·해체로 새로 생기는 기업
  if (S.cos[d.id]) { const C = S.cos[d.id]; if (!C.alive) { C.alive = true; C.dormant = false; C.dead = null; } return C; }
  const C = newCompany(S, {id: d.id, n: d.n, color: d.color, ai: true, hq: d.hq || 'ny-manhattan', agg: d.agg || 0.8, plan: d.plan || [], cash: d.cash || 500});
  C.ceo = d.ceo ? realPerson(d.ceo[0], d.ceo[1]) : realPerson('전문 경영인', null);
  C.real = true; C.script = true; C.heirs = []; C.gov = 55; C.prosper = 60; C.infl = 60;
  TECHS.forEach(T => { if (yearF(S) >= T.ai) C.techs[T.id] = S.t; });
  S.cos[d.id] = C;
  return C;
}
// from 기업의 types 업종 공장을 to로 넘긴다(frac: 넘기는 비율). to가 'gov'면 채권단·정부 관리, 'foreign'이면 외국 기업에 팔려 사라진다
function hMove(S, from, to, types, frac, tag) {
  const F = S.cos[from]; if (!F || from === 'p') return 0;
  let moved = 0;
  S.bld.filter(b => b.o === from && types.includes(b.t) && (b.lv > 0 || b.q.length)).forEach(b => {
    let n = b.lv;
    if (frac != null && frac < 1) n = Math.max(1, Math.round(b.lv * frac));
    if (n <= 0) return;
    if (to === 'foreign') { b.lv -= n; b.book = (b.book || 0) * (b.lv / Math.max(1, b.lv + n)); if (b.lv <= 0 && !b.q.length) S.bld.splice(S.bld.indexOf(b), 1); moved += n; return; }
    const T = S.cos[to]; if (!T) return;
    if (!T.ch.includes(b.t)) T.ch.push(b.t);
    if (n >= b.lv) { b.o = to; b.q = []; b.qc = 0; b.acc = 0; if (tag) b.ex = tag; b.loss = 0; }
    else {
      const per = (b.book || 0) / Math.max(1, b.lv);
      b.lv -= n; b.book = per * b.lv;
      const nb = addBuilding(S, to, b.t, b.r, n, false); nb.book = (nb.book || 0) + per * n; nb.pm = Math.max(nb.pm || 0, b.pm); if (tag) nb.ex = tag;
    }
    moved += n;
  });
  if (frac == null || frac >= 1) { F.ch = F.ch.filter(t => !types.includes(t)); F.mono = F.mono.filter(t => !types.includes(t)); }
  return moved;
}
function hMoveTag(S, tag, to) { // 채권단이 맡아 둔 공장(tag)을 새 주인에게
  let n = 0; const T = S.cos[to]; if (!T) return 0;
  S.bld.filter(b => b.o === 'gov' && b.ex === tag).forEach(b => { b.o = to; if (!T.ch.includes(b.t)) T.ch.push(b.t); n += b.lv; });
  return n;
}
function hDebt(S, from, to, share) { const F = S.cos[from], T = S.cos[to]; if (!F || !T) return; const d = F.bank * share; F.bank -= d; T.bank += d; }
// 기업 해체: fate = {업종: 'gov'|'foreign'|기업id}, 나머지는 경매(플레이어 입찰 가능)·다른 기업 인수
function hDissolve(S, id, why, fate, tagp) {
  const C = coLive(S, id); if (!C) return false;
  fate = fate || {};
  for (const t in fate) hMove(S, id, fate[t], [t], 1, (tagp || id) + ':' + t);
  C.bank = 0; C.policy = 0; C.curb = 0; C.usd = 0; C.bonds = [];
  collapse(S, C, why);
  return true;
}
function hLog(S, m) { logMsg(S, 'hist', m); }
// 대본상 무너지지 않는 실제 기업이 게임 속에서 빚에 몰리면 해체 대신 채권단 주도 구조 조정(챕터 11 회생)을 한다
function hRestructure(S, C) {
  const list = S.bld.filter(b => b.o === C.id && b.lv > 0).sort((a, b) => (a.margin || 0) - (b.margin || 0));
  let target = bookOf(S, C) * 0.2, got = 0;
  for (const b of list) { if (target <= 0) break; const per = levelBook(S, b), n = Math.min(b.lv, Math.max(1, Math.ceil(target / Math.max(1, per)))); got += sellLevels(S, b, n, per * n * 0.5); target -= per * n; }
  repay(S, C, Math.max(0, got));
  const conv = C.bank * 0.5; C.bank -= conv; C.policyR = (C.policyR * C.policy + Math.max(2, S.nat.rate - 3) * conv) / Math.max(1e-9, C.policy + conv); C.policy += conv;
  if (C.cash < 0) { C.policy += -C.cash; C.cash = 0; }
  C.distress = 0; C.prosper = Math.max(10, C.prosper - 15); C.gov -= 5;
  logMsg(S, 'hist', `${C.n}이(가) 유동성 위기로 회생 절차(챕터 11)에 들어갔습니다. 사업 일부를 팔고 빚을 주식으로 바꿉니다.`);
}

// 공장이 하나도 없는 실제 기업(분리 직후 등): 계획 업종에서 작은 공장을 새로 짓는다
function hSeed(S, C) {
  const ts = C.ch.filter(t => typeAvail(S, C, t)).concat((C.plan || []).map(p => p[1]).filter(t => yearF(S) >= 0 && typeAvail(S, C, t)));
  const t = ts[0]; if (!t) return;
  if (!C.ch.includes(t)) C.ch.push(t);
  const r = bestRegion(S, C, t, true); if (!r) return;
  addBuilding(S, C.id, t, r, 2, true);
  C.cash = Math.max(C.cash, 200);
}
// 실제보다 지나치게 커진 기업은 사업 일부를 실제보다 작은 기업에 판다(역사적 인수·합병의 흐름)
function hDrift(S) {
  if (S.t % 3 !== 1) return;
  const big = Object.values(S.cos).filter(C => C.ai && C.real && C.alive && !C.dormant && (C.hm || 1) <= 0.45);
  big.forEach(C => {
    const bs = S.bld.filter(b => b.o === C.id && b.lv >= 3 && !isOv(b.r)).sort((a, b) => (a.margin || 0) - (b.margin || 0));
    for (const b of bs) {
      const buyers = Object.values(S.cos).filter(X => X.ai && X.real && X.alive && !X.dormant && X.id !== C.id && (X.hm || 1) >= 1.25 && (X.ch.includes(b.t) || (X.plan || []).some(p => p[1] === b.t)));
      if (!buyers.length) continue;
      buyers.sort((a, c) => (c.hm || 1) - (a.hm || 1));
      const X = buyers[0], n = Math.max(1, Math.round(b.lv * 0.25)), per = levelBook(S, b), price = per * n * 0.85;
      if (X.cash + Math.max(0, creditLimit(S, X) - debtOf(X)) * 0.5 < price) continue;
      if (X.cash < price) borrow(S, X, price - X.cash);
      X.cash -= price; C.cash += price;
      if (!X.ch.includes(b.t)) X.ch.push(b.t);
      b.lv -= n; b.book = per * b.lv;
      const nb = addBuilding(S, X.id, b.t, b.r, n, false); nb.book = (nb.book || 0) + price; nb.pm = Math.max(nb.pm || 0, b.pm);
      logMsg(S, 'ai', `${X.n}이(가) ${C.n}의 ${regionName(b.r)} ${BT[b.t].n} ${n}단계를 ${fmtMoney(price)}에 인수했습니다.`, 1);
      break;
    }
  });
}

/* ── 기업 이름·경영자(AI_GROUPS의 names·ceos) ─────────────── */
function histNames(S) {
  const yf = yearF(S);
  AI_GROUPS.forEach(a => {
    const C = S.cos[a.id]; if (!C || !C.alive) return;
    if (a.names) { let nm = a.n; a.names.forEach(([y, n]) => { if (yf >= y) nm = n; }); if (C.n !== nm && !C.renamed) { if (C.n && S.t > 0) hLog(S, `${C.n}이(가) 이름을 ${nm}(으)로 바꿨습니다.`); C.n = nm; } }
    if (a.ceos) {
      let cur = null; a.ceos.forEach(c => { if (yf >= c[0]) cur = c; });
      if (cur && (!C.ceo || C.ceo.n !== cur[1])) {
        const old = C.ceo && C.ceo.n;
        C.ceo = realPerson(cur[1], cur[2]); C.heirs = [];
        if (old && S.t > 0) { C.gen = (C.gen || 1) + 1; hLog(S, `${C.n}: ${old}에서 ${cur[1]} 체제로.`); }
      }
    }
  });
}

// 옛 저장: 없는 실제 기업을 더한다
function histMigrate(S) {
  const yf = yearF(S);
  AI_GROUPS.forEach(a => {
    let C = S.cos[a.id];
    if (!C) {
      C = newCompany(S, {id: a.id, n: a.n, color: a.color, ai: true, hq: a.hq, agg: a.agg, plan: a.plan, from: a.from, cash: a.cash || 600});
      C.ceo = realPerson(a.ceos[0][1], a.ceos[0][2]);
      S.cos[a.id] = C;
      if (a.from && a.from > yf) { C.alive = false; C.dormant = true; }
      else { (a.start || []).forEach(([t]) => { if (!C.ch.includes(t)) C.ch.push(t); }); hSeed(S, C); }
    }
    if (!C.real) { C.n = a.names ? a.names.filter(x => yf >= x[0]).pop()[1] : a.n; C.color = a.color; C.plan = a.plan; C.heirs = []; }
    C.real = true; C.script = !!a.ceos;
  });
  S.flags.hist = S.flags.hist || {};
  CORP_SCRIPT.forEach(e => { if (yf >= e.y) S.flags.hist[e.id] = S.flags.hist[e.id] || S.t; });
  HIST_BUILDS.forEach((h, i) => { if (yf >= h[0]) S.flags.hist['hb' + i] = S.flags.hist['hb' + i] || S.t; });
}

/* ── 기업사 대본 ─────────────────────────────
   y: 연도(소수 = 월), id: 한 번만 실행, fn: 실행, t: 기록 문구(없으면 fn이 남긴다), pop: 사건 창으로 알릴지 */
const CORP_SCRIPT = [
  {y: 1911.37, id: 'c_so_break', pop: 1, title: '스탠더드 오일 해체', t: '대법원 판결로 스탠더드 오일이 34개 회사로 나뉘었습니다. 뉴욕 법인(소코니)과 캘리포니아 법인이 따로 섭니다.',
    fn: S => { if (!coLive(S, 'standard')) return;
      hNewCo(S, {id: 'socony', n: '소코니(뉴욕 스탠더드 오일)', color: '#d9534f', hq: 'ny-manhattan', ceo: ['전문 경영인', null], plan: [[1920, 'petrochem'], [1930, 'oilgas']]}); hMove(S, 'standard', 'socony', ['refinery', 'shipping'], 0.25); hMove(S, 'standard', 'socony', ['oilgas'], 0.2);
      hNewCo(S, {id: 'socal', n: '스탠더드 오일(캘리포니아)', color: '#3a6fb0', hq: 'ca-sanfrancisco', ceo: ['전문 경영인', null], plan: [[1933, 'oilgas'], [1960, 'petrochem']]}); hMove(S, 'standard', 'socal', ['refinery'], 0.15); hMove(S, 'standard', 'socal', ['oilgas'], 0.25);
      hDebt(S, 'standard', 'socony', 0.2); hDebt(S, 'standard', 'socal', 0.15); }},
  {y: 1911.41, id: 'c_atc_break', t: '아메리칸 토바코도 해체 판결을 받아 R. J. 레이놀즈 등이 떨어져 나갔습니다.',
    fn: S => { if (!coLive(S, 'tobacco')) return; hNewCo(S, {id: 'rjr', n: 'R. J. 레이놀즈', color: '#a8643a', hq: 'nc-winstonsalem', ceo: ['리처드 J. 레이놀즈', 1850], plan: [[1960, 'food']]}); hMove(S, 'tobacco', 'rjr', ['tobaccof'], 0.4); }},
  {y: 1918.6, id: 'c_rjr_ceo', t: 'R. J. 레이놀즈: 창업자가 세상을 떠나 전문 경영인 체제로.', fn: S => { const C = coLive(S, 'rjr'); if (C) C.ceo = realPerson('전문 경영인', null); }},
  {y: 1920.95, id: 'c_dupont_gm', t: '듀폰 가문이 GM 지분을 크게 늘리고 피에르 듀폰이 GM 사장이 되었습니다(1920~1923).', fn: S => { const D = coLive(S, 'dupont'), G = coLive(S, 'gm'); if (D && G) { D.cash -= Math.min(D.cash * 0.3, 2000); G.cash += 1000; } }},
  {y: 1931.5, id: 'c_socony_vac', t: '소코니가 배큠 오일과 합쳐 소코니배큠이 되었습니다.', fn: S => { const C = coLive(S, 'socony'); if (C) C.n = '소코니배큠'; }},
  {y: 1966.4, id: 'c_mobil', t: '소코니배큠이 이름을 모빌로 바꿨습니다.', fn: S => { const C = coLive(S, 'socony'); if (C) C.n = '모빌'; }},
  {y: 1968.08, id: 'c_penncentral', pop: 1, title: '펜 센트럴 합병', t: '경영난에 빠진 두 철도 회사, 펜실베이니아 철도와 뉴욕 센트럴이 합쳐 펜 센트럴이 되었습니다.',
    fn: S => { const V = coLive(S, 'vanderbilt'), P = coLive(S, 'prr'); if (!V || !P) return; hMove(S, 'vanderbilt', 'prr', V.ch.slice(), 1); hDebt(S, 'vanderbilt', 'prr', 1); P.cash += Math.max(0, V.cash); V.alive = false; V.dead = S.t; V.merged = 'prr'; P.n = '펜 센트럴'; }},
  {y: 1970.47, id: 'c_pc_bk', pop: 1, title: '펜 센트럴 파산', t: '미국 최대 기업 파산: 펜 센트럴이 파산 보호를 신청했습니다. 화물 철도는 정부가 맡아 1976년 콘레일로 다시 묶습니다.',
    fn: S => hDissolve(S, 'prr', '파산(1970년 6월)', {railroad: 'gov'})},
  {y: 1980.0, id: 'c_chrysler_loan', t: '의회가 크라이슬러에 15억 달러 대출 보증을 승인했습니다.', fn: S => { const C = coLive(S, 'chrysler'); if (!C) return; const v = Math.max(500, ((C.f || {}).rev || 0) * 4); C.policy += v; C.policyR = 4; C.cash += v; C.distress = 0; }},
  {y: 1984.0, id: 'c_att_break', pop: 1, title: 'AT&T 분할', t: '반독점 소송 합의로 AT&T가 지역 전화 회사 7곳(베이비 벨)을 떼어 냈습니다. AT&T는 장거리 전화·장비만 남깁니다.',
    fn: S => { if (!coLive(S, 'att')) return; hNewCo(S, {id: 'bells', n: '지역 벨 회사들', color: '#2e8f5e', hq: 'ny-manhattan', ceo: ['전문 경영인', null], plan: [[1990, 'telecom'], [1997, 'internet']]}); hMove(S, 'att', 'bells', ['telecom'], 0.65); hDebt(S, 'att', 'bells', 0.5); }},
  {y: 1984.45, id: 'c_chevron', t: '스탠더드 오일(캘리포니아)이 걸프 오일을 사들이고 이름을 셰브론으로 바꿨습니다.', fn: S => { const C = coLive(S, 'socal'); if (C) { C.n = '셰브론'; C.cash -= Math.min(C.cash * 0.5, 4000); } }},
  {y: 1999.92, id: 'c_exxonmobil', pop: 1, title: '엑슨모빌 합병', t: '엑슨이 모빌을 합병해 세계 최대 민간 석유 회사 엑슨모빌이 되었습니다. 스탠더드 오일의 두 조각이 다시 합쳐집니다.',
    fn: S => { const M = coLive(S, 'socony'), X = coLive(S, 'standard'); if (!M || !X) return; hMove(S, 'socony', 'standard', M.ch.slice(), 1); hDebt(S, 'socony', 'standard', 1); X.cash += Math.max(0, M.cash); M.alive = false; M.dead = S.t; M.merged = 'standard'; }},
  {y: 2005.9, id: 'c_sbc_att', t: '베이비 벨 가운데 하나인 SBC가 옛 모회사 AT&T를 인수하고 AT&T 이름을 이어받았습니다.',
    fn: S => { const B = coLive(S, 'bells'), A = coLive(S, 'att'); if (!B || !A) return; hMove(S, 'bells', 'att', B.ch.slice(), 0.6); hDebt(S, 'bells', 'att', 0.6); }},
  {y: 2009.33, id: 'c_chrysler_bk', pop: 1, title: '크라이슬러 파산 보호', t: '크라이슬러가 파산 보호를 신청했습니다. 정부 지원 아래 피아트가 경영을 맡습니다.',
    fn: S => { const C = coLive(S, 'chrysler'); if (!C) return; C.bank *= 0.4; C.curb = 0; C.cash = Math.max(C.cash, 500); C.distress = 0; C.prosper = 30; }},
  {y: 2009.42, id: 'c_gm_bk', pop: 1, title: 'GM 파산 보호', t: '한때 세계 최대 기업이던 GM이 파산 보호를 신청했습니다. 연방 정부가 약 500억 달러를 넣고 지분 60%를 갖습니다(2013년 매각).',
    fn: S => { const C = coLive(S, 'gm'); if (!C) return; C.bank *= 0.35; C.curb = 0; C.cash = Math.max(C.cash, 2000); C.distress = 0; C.prosper = 30; C.family = 0; }},
  {y: 2018.78, id: 'c_sears_bk', pop: 1, title: '시어스 파산', t: '한때 미국 최대 소매업체였던 시어스가 파산 보호를 신청했습니다. 매장이 하나둘 문을 닫습니다.', fn: S => hDissolve(S, 'sears', '파산(2018년 10월)')},
  {y: 2025.46, id: 'c_nippon_uss', t: '일본제철이 US 스틸 인수를 마쳤습니다(정부의 "황금주" 조건).', fn: S => { const C = coLive(S, 'carnegie'); if (C) { C.n = 'US 스틸(일본제철)'; C.renamed = true; } }}
];
// 대본으로 생긴 회사의 대표(확실하지 않으면 전문 경영인)
const PRO_CEOS = {
  rjr: [[1911.41, '리처드 J. 레이놀즈', 1850], [1918.6, '전문 경영인', null]],
  socony: [[1911.37, '전문 경영인', null]],
  socal: [[1911.37, '전문 경영인', null], [2000.0, '데이비드 오라일리', 1947], [2010.0, '존 왓슨', 1957], [2018.1, '마이크 워스', 1960]],
  bells: [[1984.0, '전문 경영인', null]]
};
function histMonth(S) {
  const yf = yearF(S);
  S.flags.hist = S.flags.hist || {};
  CORP_SCRIPT.forEach(e => {
    if (yf < e.y || S.flags.hist[e.id]) return;
    S.flags.hist[e.id] = S.t;
    try { e.fn(S); } catch (err) { /* 대본 실패는 무시 */ }
    if (e.t) hLog(S, e.t);
    if (e.pop && S.cos.p && S.cos.p.alive) S.queue.push({id: 'hist_corp', title: e.title || '업계 소식', text: e.t});
  });
  for (const id in PRO_CEOS) {
    const C = coLive(S, id); if (!C) continue;
    let cur = null; PRO_CEOS[id].forEach(c => { if (yf >= c[0]) cur = c; });
    if (cur && C.ceo.n !== cur[1]) C.ceo = realPerson(cur[1], cur[2]);
  }
  histNames(S);
  histBuilds(S);
  histCalibrate(S);
  hDrift(S);
}

/* ── 실제 대형 투자(공장 터) ─────────────────────────────
   [연도, 기업, 업종, 도시권 id(또는 이름), 단계, 설명] — 그 기업이 살아 있으면 그 자리에 공장이 선다(비용은 기업이 낸다) */
const HIST_BUILDS = [
  [1855.5, 'colt', 'defense', 'ct-hartford', 3, '콜트 하트퍼드 무기 공장'],
  [1863.5, 'standard', 'refinery', 'oh-cleveland', 2, '록펠러·앤드루스 클리블랜드 정유소'],
  [1875.7, 'carnegie', 'steel', 'pa-pittsburgh', 4, '에드거 톰슨 제철소(브래덕)'],
  [1882.7, 'ge', 'electronics', 'ny-manhattan', 1, '에디슨 펄가 발전소'],
  [1886.5, 'ge', 'electronics', 'ny-schenectady', 3, '에디슨 기계 공장(스키넥터디)'],
  [1889.5, 'standard', 'refinery', 'in-gary', 4, '스탠더드 오일 화이팅 정유소'],
  [1901.0, 'standard', 'oilgas', 'tx-beaumont', 2, '스핀들톱 유전 개발'],
  [1908.5, 'carnegie', 'steel', 'in-gary', 8, 'US 스틸 게리 제철소'],
  [1910.0, 'ford', 'auto', 'mi-detroit', 4, '포드 하일랜드 파크 공장'],
  [1917.5, 'ford', 'auto', 'mi-detroit', 4, '포드 리버 루지 단지'],
  [1919.5, 'gm', 'auto', 'mi-flint', 4, 'GM 플린트 공장'],
  [1936.5, 'boeing', 'aircraft', 'wa-seattle', 3, '보잉 플랜트 2'],
  [1941.5, 'ford', 'aircraft', 'mi-detroit', 5, '윌로 런 폭격기 공장'],
  [1955.55, 'disney', 'hotel', 'ca-anaheim', 3, '디즈니랜드'],
  [1962.5, 'walmart', 'retail', 'ar-bentonville', 1, '월마트 1호점(로저스)'],
  [1967.5, 'boeing', 'aircraft', 'wa-everett', 5, '보잉 에버렛 공장(747)'],
  [1971.8, 'disney', 'hotel', 'fl-orlando', 4, '월트 디즈니 월드'],
  [1980.5, 'intel', 'fab', 'az-phoenix', 3, '인텔 챈들러 공장'],
  [1996.5, 'intel', 'fab', 'or-portland', 4, '인텔 힐스버러 연구 공장'],
  [2010.8, 'tesla', 'auto', 'ca-oakland', 3, '테슬라 프리몬트 공장'],
  [2016.6, 'tesla', 'battery', 'nv-reno', 4, '테슬라 기가팩토리 네바다'],
  [2022.3, 'tesla', 'auto', 'tx-austin', 4, '테슬라 기가 텍사스'],
  [2024.5, 'intel', 'fab', 'az-phoenix', 4, '인텔 애리조나 팹 증설']
];
const UNIT_BY_NAME = {}; for (const id in MAP.units) UNIT_BY_NAME[MAP.units[id].n] = id;
function histBuilds(S) {
  const yf = yearF(S);
  HIST_BUILDS.forEach((h, i) => {
    const key = 'hb' + i;
    if (yf < h[0] || S.flags.hist[key]) return;
    S.flags.hist[key] = S.t;
    const C = coLive(S, h[1]), u = MAP.units[h[3]] ? h[3] : UNIT_BY_NAME[h[3]]; if (!C || !u) return;
    if (!C.ch.includes(h[2])) C.ch.push(h[2]);
    if (!typeAvail(S, C, h[2])) { TECHS.forEach(T => { if (yf >= T.ai) C.techs[T.id] = S.t; }); if (!typeAvail(S, C, h[2])) return; }
    const r = mainSite(u, h[2]); if (!r || !regionOk(S, h[2], r)) return;
    const b = addBuilding(S, C.id, h[2], r, h[4], true);
    const cost = (b.book || 0) * h[4] / Math.max(1, b.lv) * 0.6;
    if (C.cash < cost) borrow(S, C, cost - C.cash);
    C.cash -= cost;
    logMsg(S, 'ai', `${h[5]}: ${C.n}이(가) ${regionName(r)}에 ${BT[h[2]].n} ${h[4]}단계를 세웠습니다.`, 1);
  });
}

/* ── 기업 규모 보정 ─────────────────────────────
   그 해 실제 기업들의 상대적 규모(자산 근사, 10억 달러 — 은행·지주 회사는 자기 자본 근사)를 바탕으로 AI 기업이 느슨하게 따라가도록
   투자 의욕(hm)을 조절한다. 게임 보정용 대략값이며 정확한 통계가 아니다. 플레이어가 시장을 차지하면 실제와 다른 결과가 나온다. */
const HIST_ASSETS = {
  1840: {vanderbilt: 1, dupont: 0.5, colt: 0.15},
  1860: {vanderbilt: 3, prr: 3, dupont: 1, colt: 0.5, pfizer: 0.1},
  1880: {prr: 25, vanderbilt: 20, standard: 10, morgan: 5, carnegie: 3, dupont: 2, att: 1, colt: 0.5, pfizer: 0.3, ge: 0.3},
  1900: {prr: 40, vanderbilt: 35, standard: 30, carnegie: 15, morgan: 12, att: 10, tobacco: 5, ge: 4, dupont: 3, cocacola: 0.5, sears: 0.5, pfizer: 0.5, colt: 0.5},
  1917: {carnegie: 2.4, prr: 2.0, vanderbilt: 1.8, att: 1.0, morgan: 0.8, standard: 0.6, socony: 0.25, socal: 0.2, tobacco: 0.3, ge: 0.25, dupont: 0.3, ford: 0.2, gm: 0.2, rjr: 0.1, sears: 0.2, bofa: 0.1, cocacola: 0.05, ibm: 0.03, pfizer: 0.03, colt: 0.03, boeing: 0.005},
  1929: {att: 4.2, prr: 2.6, vanderbilt: 2.4, carnegie: 2.3, standard: 1.8, gm: 1.3, morgan: 1.0, bofa: 0.8, ford: 0.8, socony: 0.7, socal: 0.6, ge: 0.5, dupont: 0.5, sears: 0.3, tobacco: 0.3, rjr: 0.2, chrysler: 0.2, cocacola: 0.1, pfizer: 0.05, boeing: 0.05, ibm: 0.04, colt: 0.03, lockheed: 0.01, disney: 0.002},
  1955: {att: 15, standard: 6, gm: 5, bofa: 4, socony: 3, carnegie: 3, ford: 2.5, ge: 2.5, dupont: 2.4, prr: 2.5, vanderbilt: 2.5, socal: 2, morgan: 2, sears: 1.5, chrysler: 1.5, ibm: 0.7, tobacco: 0.7, rjr: 0.6, boeing: 0.3, lockheed: 0.3, cocacola: 0.3, pfizer: 0.2, disney: 0.05, colt: 0.05, berkshire: 0.05},
  1980: {att: 125, standard: 56, gm: 34, sears: 28, ibm: 26, ford: 24, socony: 32, socal: 24, ge: 18, carnegie: 13, morgan: 8, bofa: 6, dupont: 8.9, chrysler: 6.6, boeing: 6, rjr: 5, cocacola: 4.4, pfizer: 3.5, tobacco: 3, lockheed: 2.5, disney: 1.3, berkshire: 1.0, intel: 0.8, walmart: 0.6, apple: 0.06, microsoft: 0.01},
  2000: {ge: 437, gm: 303, ford: 284, standard: 149, att: 242, socal: 41, morgan: 42, bofa: 47, berkshire: 62, ibm: 88, walmart: 78, microsoft: 52, intel: 48, disney: 45, boeing: 42, dupont: 39, sears: 36, pfizer: 33, lockheed: 30, cocacola: 21, chrysler: 60, carnegie: 8, bells: 100, apple: 7, amazon: 2, nvidia: 0.2, google: 0.1},
  2024: {morgan: 345, bofa: 295, berkshire: 650, amazon: 625, microsoft: 512, google: 450, standard: 453, att: 395, meta: 276, apple: 365, ford: 285, gm: 280, socal: 256, walmart: 260, pfizer: 213, chrysler: 200, intel: 196, disney: 196, boeing: 156, ibm: 137, ge: 123, tesla: 122, nvidia: 112, cocacola: 100, lockheed: 55, dupont: 37, carnegie: 21}
};
const HA_Y = Object.keys(HIST_ASSETS).map(Number);
function histTarget(id, yf) {
  let a = null, b = null;
  HA_Y.forEach(y => { if (HIST_ASSETS[y][id] != null) { if (y <= yf) a = y; else if (b == null) b = y; } });
  if (a == null && b == null) return null;
  if (a == null) return HIST_ASSETS[b][id];
  if (b == null) return HIST_ASSETS[a][id];
  const k = (yf - a) / (b - a);
  return Math.exp(Math.log(HIST_ASSETS[a][id]) * (1 - k) + Math.log(HIST_ASSETS[b][id]) * k);
}
function histCalibrate(S) {
  const yf = yearF(S), list = [];
  for (const id in S.cos) {
    const C = S.cos[id]; if (!C.ai || C.state || !C.alive || C.dormant) continue;
    const tg = histTarget(id, yf); if (tg == null) { C.hm = 1; continue; }
    list.push({C, tg, a: Math.max(1, bookOf(S, C) + Math.max(0, C.cash))});
  }
  const st = list.reduce((x, o) => x + o.tg, 0), sa = list.reduce((x, o) => x + o.a, 0);
  list.forEach(o => {
    const r = (o.tg / st) / Math.max(1e-6, o.a / sa);
    o.C.hm = clamp(Math.pow(r, 0.6), 0.4, 2.2);
    // 크게 뒤처진 기업: 모델에 없는 계열사 이익이 들어온다고 보고 목표와의 차이를 조금씩 메운다(현금이 이미 많으면 주지 않는다)
    if (r > 1.4) { const gap = (o.tg / st) * sa - o.a; if (gap > 0 && o.C.cash < Math.max(50, ((o.C.f || {}).rev || 0) * 4)) o.C.cash += gap * 0.006; }
  });
}


/* ── 역대 대통령과 정책 ─────────────────────────────
   stance: biz(친기업 −1~1), reform(반독점·규제 0~1), labor(노동 친화 0~1). policies: 그 정부 동안 걸리는 효과(y0~y1 생략 시 임기 내내).
   취임일은 실제(3월 4일 → 1937년부터 1월 20일, 임기 중 사망·사임 포함), 정책 효과 수치는 게임용 근사다. */
const T_HIGH = {imp: {'*': -0.08}}, T_LOW = {imp: {'*': 0.05}};
const GOVS = [
  {from: 1829.17, n: '잭슨 행정부', pres: '앤드루 잭슨', party: '민주당', stance: {biz: -0.3, reform: 0.6, labor: 0.2}, desc: '"은행 전쟁": 합중국 제2은행의 인가 연장을 거부하고 연방 예금을 주 은행으로 옮겼다. 1836년 금·은으로만 공유지를 사게 한 정금 회람이 공황의 불씨가 된다.',
    policies: [{n: '정금 회람', d: '금리 +1%p(신용 경색)', mod: {rate: 1}}]},
  {from: 1837.17, n: '밴뷰런 행정부', pres: '마틴 밴뷰런', party: '민주당', stance: {biz: -0.1, reform: 0.4, labor: 0.2}, desc: '취임 두 달 만에 1837년 공황. 연방 독립 재무부를 만들어 정부 돈을 은행에서 뺀다.',
    policies: [{n: '독립 재무부', d: '금리 +0.5%p', mod: {rate: 0.5}, y0: 1840.5}]},
  {from: 1841.17, n: '해리슨 행정부', pres: '윌리엄 헨리 해리슨', party: '휘그당', stance: {biz: 0.5, reform: 0, labor: 0}, desc: '취임 한 달 만에 폐렴으로 세상을 떠났다.', policies: []},
  {from: 1841.26, n: '타일러 행정부', pres: '존 타일러', party: '휘그당(제명)', stance: {biz: 0.2, reform: 0.2, labor: 0}, desc: '국립 은행 법안에 거부권을 행사해 휘그당에서 쫓겨났다. 1842년 관세 인상, 1845년 텍사스 병합.',
    policies: [{n: '1842년 관세', d: '수입 −8%(보호 관세)', mod: T_HIGH, y0: 1842.6}]},
  {from: 1845.17, n: '포크 행정부', pres: '제임스 K. 포크', party: '민주당', stance: {biz: 0, reform: 0.3, labor: 0.1}, desc: '"명백한 운명": 오리건 분할, 멕시코 전쟁으로 캘리포니아·남서부 획득. 워커 관세로 관세를 낮췄다.',
    policies: [{n: '워커 관세', d: '수입 +5%, 수출 +3%', mod: {imp: {'*': 0.05}, exp: {'*': 0.03}}, y0: 1846.6}]},
  {from: 1849.18, n: '테일러 행정부', pres: '재커리 테일러', party: '휘그당', stance: {biz: 0.4, reform: 0, labor: 0}, desc: '멕시코 전쟁 영웅. 노예제 확대를 둘러싼 갈등 속에 1850년 7월 세상을 떠났다.', policies: []},
  {from: 1850.52, n: '필모어 행정부', pres: '밀러드 필모어', party: '휘그당', stance: {biz: 0.4, reform: 0, labor: 0}, desc: '1850년 타협. 페리 제독을 일본에 보내 개항을 요구했다.', policies: [{n: '철도 토지 공여', d: '철도 건설비 −8%', mod: {capex: {railroad: -0.08}}}]},
  {from: 1853.17, n: '피어스 행정부', pres: '프랭클린 피어스', party: '민주당', stance: {biz: 0.2, reform: 0.1, labor: 0}, desc: '개즈던 매입(1853). 캔자스·네브래스카법으로 노예제 갈등이 폭발한다.', policies: []},
  {from: 1857.17, n: '뷰캐넌 행정부', pres: '제임스 뷰캐넌', party: '민주당', stance: {biz: 0.1, reform: 0.1, labor: 0}, desc: '1857년 공황, 드레드 스콧 판결. 임기 말 남부 주들이 연방을 떠난다.', policies: [{n: '1857년 관세', d: '수입 +5%(저관세)', mod: T_LOW}]},
  {from: 1861.17, n: '링컨 행정부', pres: '에이브러햄 링컨', party: '공화당', stance: {biz: 0.6, reform: 0.1, labor: 0.2}, desc: '남북 전쟁. 모릴 관세, 국법 은행법, 홈스테드법, 태평양 철도법으로 북부 산업 체제를 만들었다. 노예 해방 선언(1863).',
    policies: [{n: '모릴 관세', d: '수입 −12%(높은 보호 관세)', mod: {imp: {'*': -0.12}}}, {n: '그린백 발행', d: '물가 +4%p', mod: {infl: 4}, y0: 1862.1}, {n: '태평양 철도법', d: '철도 건설비 −10%', mod: {capex: {railroad: -0.1}}, y0: 1862.5}]},
  {from: 1865.29, n: '앤드루 존슨 행정부', pres: '앤드루 존슨', party: '국민 연합', stance: {biz: 0.3, reform: 0.1, labor: 0}, desc: '남부 재건을 두고 의회와 다투다 탄핵 소추되었다(상원 1표 차로 무죄). 알래스카 매입(1867).',
    policies: [{n: '보호 관세 유지', d: '수입 −10%', mod: {imp: {'*': -0.1}}}]},
  {from: 1869.17, n: '그랜트 행정부', pres: '율리시스 S. 그랜트', party: '공화당', stance: {biz: 0.7, reform: 0, labor: -0.2}, desc: '대륙 횡단 철도 개통과 철도 붐. 크레디 모빌리에 추문, 1873년 공황. 금 본위로 돌아가는 정화 재개법(1875).',
    policies: [{n: '보호 관세', d: '수입 −10%', mod: {imp: {'*': -0.1}}}, {n: '정화 재개법', d: '물가 −2%p', mod: {infl: -2}, y0: 1875.05}]},
  {from: 1877.17, n: '헤이스 행정부', pres: '러더퍼드 B. 헤이스', party: '공화당', stance: {biz: 0.6, reform: 0.2, labor: -0.4}, desc: '재건 시대가 끝났다. 1877년 철도 대파업에 연방군을 보냈다.', policies: [{n: '보호 관세', d: '수입 −10%', mod: {imp: {'*': -0.1}}}]},
  {from: 1881.17, n: '가필드 행정부', pres: '제임스 A. 가필드', party: '공화당', stance: {biz: 0.6, reform: 0.3, labor: 0}, desc: '취임 넉 달 만에 엽관 운동가의 총에 맞아 9월에 세상을 떠났다.', policies: []},
  {from: 1881.72, n: '아서 행정부', pres: '체스터 A. 아서', party: '공화당', stance: {biz: 0.6, reform: 0.3, labor: 0}, desc: '펜들턴 공무원법(1883)으로 엽관제를 고쳤다.', policies: [{n: '보호 관세', d: '수입 −10%', mod: {imp: {'*': -0.1}}}]},
  {from: 1885.17, n: '클리블랜드 행정부(1기)', pres: '그로버 클리블랜드', party: '민주당', stance: {biz: 0.4, reform: 0.4, labor: 0}, desc: '남북 전쟁 뒤 첫 민주당 대통령. 주간 통상법(1887)으로 철도 규제를 시작했다.', policies: [{n: '관세 인하 시도', d: '수입 −6%', mod: {imp: {'*': -0.06}}}]},
  {from: 1889.17, n: '해리슨 행정부', pres: '벤저민 해리슨', party: '공화당', stance: {biz: 0.7, reform: 0.4, labor: 0}, desc: '셔먼 반독점법(1890)과 매킨리 관세(평균 약 50%)가 같은 해에 나왔다.',
    policies: [{n: '매킨리 관세', d: '수입 −15%', mod: {imp: {'*': -0.15}}, y0: 1890.75}]},
  {from: 1893.17, n: '클리블랜드 행정부(2기)', pres: '그로버 클리블랜드', party: '민주당', stance: {biz: 0.4, reform: 0.3, labor: -0.3}, desc: '취임하자마자 1893년 공황. 풀먼 파업에 연방군을 보냈고, J. P. 모건에게서 금을 빌려 금 본위를 지켰다.',
    policies: [{n: '윌슨·고먼 관세', d: '수입 −6%', mod: {imp: {'*': -0.06}}, y0: 1894.6}]},
  {from: 1897.17, n: '매킨리 행정부', pres: '윌리엄 매킨리', party: '공화당', stance: {biz: 0.9, reform: 0.1, labor: -0.2}, desc: '딩글리 관세(1897)와 금 본위법(1900). 미국·스페인 전쟁. 첫 기업 합병 물결(1895~1904). 1901년 9월 암살되었다.',
    policies: [{n: '딩글리 관세', d: '수입 −15%', mod: {imp: {'*': -0.15}}}, {n: '합병 물결', d: '사업 인가 영향력 −15%', mod: {}, charter: -0.15}]},
  {from: 1901.70, n: '시어도어 루스벨트 행정부', pres: '시어도어 루스벨트', party: '공화당', stance: {biz: 0.3, reform: 0.9, labor: 0.4}, desc: '"트러스트 버스터": 노던 시큐리티스 해체(1904), 순수 식품·의약품법(1906). 파나마 운하 착공.',
    policies: [{n: '트러스트 규제', d: '상위 기업 정부 관계 하락', mod: {}}, {n: '파나마 운하 공사', d: '해운 처리량 +4%', mod: {tp: {shipping: 0.04}}, y0: 1904.4}]},
  {from: 1909.17, n: '태프트 행정부', pres: '윌리엄 하워드 태프트', party: '공화당', stance: {biz: 0.4, reform: 0.8, labor: 0.2}, desc: '루스벨트보다 많은 반독점 소송. 스탠더드 오일·아메리칸 토바코 해체(1911). 법인세(1909) 도입.',
    policies: [{n: '페인·올드리치 관세', d: '수입 −12%', mod: {imp: {'*': -0.12}}}]},
  {from: 1913.17, n: '윌슨 행정부', pres: '우드로 윌슨', party: '민주당', stance: {biz: 0, reform: 0.8, labor: 0.5}, desc: '언더우드 관세 인하와 소득세, 연방 준비 제도(1913), 클레이턴 반독점법·연방 거래 위원회(1914). 제1차 세계 대전 참전.',
    policies: [{n: '언더우드 관세', d: '수입 +6%(관세 인하)', mod: {imp: {'*': 0.06}}}, {n: '전시 산업국', d: '무기·조선 처리량 +10%', mod: {tp: {defense: 0.1, shipyard: 0.1}}, y0: 1917.5, y1: 1919}]},
  {from: 1921.17, n: '하딩 행정부', pres: '워런 G. 하딩', party: '공화당', stance: {biz: 0.9, reform: 0.1, labor: -0.3}, desc: '"정상으로 돌아가자". 포드니·매컴버 관세(1922), 감세. 티포트 돔 추문. 1923년 8월 세상을 떠났다.',
    policies: [{n: '포드니·매컴버 관세', d: '수입 −12%', mod: {imp: {'*': -0.12}}, y0: 1922.7}]},
  {from: 1923.59, n: '쿨리지 행정부', pres: '캘빈 쿨리지', party: '공화당', stance: {biz: 1, reform: 0, labor: -0.3}, desc: '"미국의 본업은 비즈니스다". 감세와 작은 정부, 광란의 20년대 호황.',
    policies: [{n: '멜론 감세', d: '국내 수요 +2%', mod: {dem: {'*': 0.02}}}, {n: '고관세', d: '수입 −12%', mod: {imp: {'*': -0.12}}}]},
  {from: 1929.17, n: '후버 행정부', pres: '허버트 후버', party: '공화당', stance: {biz: 0.7, reform: 0.2, labor: 0}, desc: '취임 7달 만에 대공황. 스무트·홀리 관세(1930), 재건 금융 공사(1932).',
    policies: [{n: '스무트·홀리 관세', d: '수입 −18%', mod: {imp: {'*': -0.18}}, y0: 1930.45}]},
  {from: 1933.17, n: '프랭클린 루스벨트 행정부', pres: '프랭클린 D. 루스벨트', party: '민주당', stance: {biz: -0.3, reform: 0.8, labor: 0.9}, desc: '뉴딜: 은행 개혁, 금 본위 이탈, 테네시강 유역 개발 공사(TVA), 사회 보장법, 와그너법. 1941년부터 전시 경제("민주주의의 병기창").',
    policies: [{n: '공공 사업(PWA·WPA)', d: '건설·시멘트 수요 +12%', mod: {dem: {construction: 0.12, cement: 0.1}}, y1: 1942}, {n: '호혜 통상 협정법', d: '수입 +5%, 수출 +5%', mod: {imp: {'*': 0.05}, exp: {'*': 0.05}}, y0: 1934.45},
      {n: '테네시강 유역 개발', d: '테네시·앨라배마·켄터키·미시시피 건설비 −10%, 전력 가격 −5%', mod: {wp: {power: -0.05}}, zoneCapex: {zones: ['tn', 'al', 'ky', 'ms'], k: -0.1}, y0: 1933.4},
      {n: '전시 가격 통제', d: '물가 −2%p, 무기·항공기 처리량 +10%', mod: {infl: -2, tp: {defense: 0.1, aircraft: 0.1}}, y0: 1942}]},
  {from: 1945.28, n: '트루먼 행정부', pres: '해리 S. 트루먼', party: '민주당', stance: {biz: 0.2, reform: 0.5, labor: 0.5}, desc: '종전과 전시 통제 해제, 태프트·하틀리법(1947, 거부권이 무산됨), 마셜 플랜, GATT 가입, 한국 전쟁.',
    policies: [{n: 'GATT 관세 인하', d: '수입 +5%, 수출 +5%', mod: {imp: {'*': 0.05}, exp: {'*': 0.05}}, y0: 1948}]},
  {from: 1953.05, n: '아이젠하워 행정부', pres: '드와이트 D. 아이젠하워', party: '공화당', stance: {biz: 0.6, reform: 0.3, labor: 0.2}, desc: '주간 고속도로(1956), 세인트로렌스 수로(1959). 퇴임 연설에서 "군산 복합체"를 경고했다.',
    policies: [{n: '고속도로 건설', d: '자동차·시멘트 수요 +8%', mod: {dem: {cars: 0.08, cement: 0.08}}, y0: 1956.5}, {n: '냉전 국방 예산', d: '무기·항공기 수요 +15%', mod: {dem: {arms: 0.15, planes: 0.15}}}]},
  {from: 1961.05, n: '케네디 행정부', pres: '존 F. 케네디', party: '민주당', stance: {biz: 0.3, reform: 0.4, labor: 0.5}, desc: '아폴로 계획, 투자 세액 공제, 무역 확대법(1962). 1963년 11월 암살되었다.',
    policies: [{n: '아폴로 계획', d: '항공기·반도체 수요 +15%', mod: {dem: {planes: 0.15, chips: 0.15}}}, {n: '투자 세액 공제', d: '건설비 −4%', mod: {capex: {'*': -0.04}}, y0: 1962.8}]},
  {from: 1963.89, n: '린든 존슨 행정부', pres: '린든 B. 존슨', party: '민주당', stance: {biz: 0.3, reform: 0.5, labor: 0.6}, desc: '"위대한 사회": 감세(1964), 민권법, 메디케어. 베트남 확전으로 물가가 오르기 시작한다.',
    policies: [{n: '1964년 감세', d: '국내 수요 +3%', mod: {dem: {'*': 0.03}}}, {n: '메디케어', d: '제약 수요 +10%', mod: {dem: {pharma: 0.1}}, y0: 1965.6}, {n: '총과 버터', d: '물가 +1%p', mod: {infl: 1}, y0: 1966}]},
  {from: 1969.05, n: '닉슨 행정부', pres: '리처드 닉슨', party: '공화당', stance: {biz: 0.4, reform: 0.6, labor: 0.2}, desc: '환경 보호청(1970), 닉슨 쇼크·임금 물가 동결(1971), 중국 방문(1972). 워터게이트로 1974년 8월 사임했다.',
    policies: [{n: '임금·물가 통제', d: '물가 −2%p', mod: {infl: -2}, y0: 1971.6, y1: 1974.3}, {n: '환경 규제', d: '중화학 건설비 +4%', mod: {capex: {steel: 0.04, refinery: 0.04, petrochem: 0.04}}, y0: 1970.9}]},
  {from: 1974.61, n: '포드 행정부', pres: '제럴드 포드', party: '공화당', stance: {biz: 0.5, reform: 0.3, labor: 0.2}, desc: '닉슨을 사면했다. "지금 인플레이션을 잡자(WIN)" 운동, 1975년 불황과 감세.', policies: [{n: '1975년 감세', d: '국내 수요 +2%', mod: {dem: {'*': 0.02}}, y0: 1975.25}]},
  {from: 1977.05, n: '카터 행정부', pres: '지미 카터', party: '민주당', stance: {biz: 0.3, reform: 0.4, labor: 0.5}, desc: '항공(1978)·트럭·철도 규제 완화, 에너지부 신설. 2차 석유 파동과 두 자릿수 물가, 볼커 연준 의장 임명(1979).',
    policies: [{n: '항공 규제 완화', d: '항공 사업 인가가 쉬워짐, 항공 운임 −10%', mod: {price: {air: -0.1}}, charter: -0.1, y0: 1978.8}]},
  {from: 1981.05, n: '레이건 행정부', pres: '로널드 레이건', party: '공화당', stance: {biz: 0.9, reform: 0.2, labor: -0.5}, desc: '"레이거노믹스": 대규모 감세(1981·1986), 국방 확대, 규제 완화. 저축 대부 조합 위기, 플라자 합의(1985).',
    policies: [{n: '경제 회복 세법', d: '국내 수요 +3%, 건설비 −5%(가속 감가상각)', mod: {dem: {'*': 0.03}, capex: {'*': -0.05}}}, {n: '국방 증강', d: '무기·항공기 수요 +25%', mod: {dem: {arms: 0.25, planes: 0.15}}}, {n: '규제 완화', d: '사업 인가 영향력 −15%', mod: {}, charter: -0.15}]},
  {from: 1989.05, n: '조지 H. W. 부시 행정부', pres: '조지 H. W. 부시', party: '공화당', stance: {biz: 0.6, reform: 0.3, labor: 0}, desc: '냉전 종식과 걸프 전쟁. 장애인법·대기 청정법 개정(1990), "증세는 없다" 약속을 깨고 증세.',
    policies: [{n: '평화 배당', d: '무기 수요 −15%', mod: {dem: {arms: -0.15}}, y0: 1990.5}]},
  {from: 1993.05, n: '클린턴 행정부', pres: '빌 클린턴', party: '민주당', stance: {biz: 0.6, reform: 0.4, labor: 0.4}, desc: 'NAFTA(1994)와 WTO 출범(1995), 통신법(1996), 균형 재정. 글래스·스티걸법 폐지(1999). 닷컴 호황.',
    policies: [{n: '정보 고속도로', d: '인터넷·통신 처리량 +6%', mod: {tp: {internet: 0.06, telecom: 0.06}}}, {n: '자유 무역', d: '수입 +6%, 수출 +4%', mod: {imp: {'*': 0.06}, exp: {'*': 0.04}}}]},
  {from: 2001.05, n: '조지 W. 부시 행정부', pres: '조지 W. 부시', party: '공화당', stance: {biz: 0.8, reform: 0.2, labor: -0.2}, desc: '감세(2001·2003), 9·11 뒤 아프가니스탄·이라크 전쟁, 사베인스·옥슬리법(2002). 2008년 금융 위기와 구제 금융(TARP).',
    policies: [{n: '부시 감세', d: '국내 수요 +2%', mod: {dem: {'*': 0.02}}}, {n: '테러와의 전쟁', d: '무기 수요 +20%', mod: {dem: {arms: 0.2}}, y0: 2001.8}, {n: '철강 세이프가드', d: '철강 수입 −30%', mod: {imp: {steel: -0.3}}, y0: 2002.2, y1: 2003.95}]},
  {from: 2009.05, n: '오바마 행정부', pres: '버락 오바마', party: '민주당', stance: {biz: 0.3, reform: 0.6, labor: 0.6}, desc: '경기 부양법(2009), GM·크라이슬러 구조 조정, 도드·프랭크 금융 개혁(2010), 오바마케어(2010), 파리 기후 협정.',
    policies: [{n: '경기 부양법', d: '국내 수요 +3%, 배터리·자동차 처리량 +5%', mod: {dem: {'*': 0.03}, tp: {battery: 0.05, auto: 0.05}}, y1: 2011}, {n: '도드·프랭크법', d: '금융 처리량 −5%', mod: {tp: {finance: -0.05}}, y0: 2010.55}]},
  {from: 2017.05, n: '트럼프 행정부(1기)', pres: '도널드 트럼프', party: '공화당', stance: {biz: 0.8, reform: 0.2, labor: 0.1}, desc: '법인세 35%→21%(2018), 규제 완화, 철강·알루미늄 관세(2018)와 미중 무역 전쟁, USMCA(2020). 코로나19 대유행.',
    policies: [{n: '감세·일자리법', d: '국내 수요 +2%', mod: {dem: {'*': 0.02}}, y0: 2018}, {n: '232조 철강 관세', d: '철강 수입 −30%, 철강 가격 +8%', mod: {imp: {steel: -0.3}, wp: {steel: 0.08}}, y0: 2018.2}, {n: '규제 완화', d: '사업 인가 영향력 −10%', mod: {}, charter: -0.1}]},
  {from: 2021.05, n: '바이든 행정부', pres: '조 바이든', party: '민주당', stance: {biz: 0.3, reform: 0.7, labor: 0.8}, desc: '미국 구조 계획(2021), 인프라 투자법(2021), 반도체법·인플레이션 감축법(2022). 연준의 급격한 금리 인상.',
    policies: [{n: '인프라 투자법', d: '건설·시멘트·철강 수요 +8%', mod: {dem: {construction: 0.08, cement: 0.08, steel: 0.05}}, y0: 2021.9}, {n: '반도체법·IRA', d: '반도체·배터리 건설비 −15%', mod: {capex: {fab: -0.15, battery: -0.15}}, y0: 2022.6}]},
  {from: 2025.05, n: '트럼프 행정부(2기)', pres: '도널드 트럼프', party: '공화당', stance: {biz: 0.7, reform: 0.3, labor: 0.1}, desc: '광범위한 상호 관세, 규제 완화, 감세 연장(2025).',
    policies: [{n: '상호 관세', d: '수입 −12%, 국내 물가 +1%p', mod: {imp: {'*': -0.12}, infl: 1}, y0: 2025.3}, {n: '감세 연장', d: '국내 수요 +1%', mod: {dem: {'*': 0.01}}, y0: 2025.5}]}
];
function govAt(yf) { let g = GOVS[0]; GOVS.forEach(x => { if (yf >= x.from) g = x; }); return g; }
function govIdx(yf) { let i = 0; GOVS.forEach((x, k) => { if (yf >= x.from) i = k; }); return i; }
function govEnd(i) { return GOVS[i + 1] ? GOVS[i + 1].from : END_YEAR + 1; }
function policyActive(p, yf) { return (p.y0 == null || yf >= p.y0) && (p.y1 == null || yf < p.y1); }
function govMonth(S) {
  const yf = yearF(S), i = govIdx(yf), G = GOVS[i];
  // 정책 효과를 다시 건다(임기 중 시작·끝나는 정책 포함)
  S.mods = S.mods.filter(m => !String(m.id).startsWith('gov_'));
  G.policies.forEach((p, k) => { if (policyActive(p, yf) && Object.keys(p.mod).length) S.mods.push(Object.assign({id: 'gov_' + k, n: p.n, until: S.t + 2, govp: 1}, p.mod)); });
  if (S.govI !== i) {
    const first = S.govI == null;
    S.govI = i;
    if (!first) {
      hLog(S, `정권 교체: ${G.n} 출범(${G.pres}, ${G.party}).`);
      if (S.cos.p && S.cos.p.alive) S.queue.push({id: 'gov_change', g: i});
      // 새 정부는 옛 정부와 가까웠던 기업을 경계한다
      Object.values(S.cos).forEach(C => { if (C.alive && !C.state) C.gov += (50 - C.gov) * 0.3; });
    }
  }
  // 정부 관계: 친기업이면 오르고, 반독점 성향이 강한 정부는 상위 기업을 견제한다
  const st = G.stance;
  Object.values(S.cos).forEach(C => {
    if (!C.alive || C.state) return;
    let tgt = 50 + 12 * st.biz - (C.rank && C.rank <= 5 ? 14 * st.reform : 0);
    C.gov += (tgt - C.gov) * 0.006;
    if (st.labor > 0.5) C.labor += (st.labor - 0.5) * 0.05;
    C.gov = clamp(C.gov, 0, 100);
  });
  S.nat.gov = {i, n: G.n, pres: G.pres};
}
// 다른 모듈에서 쓰는 정책 배율
function govCharterMul(S) { const yf = yearF(S), G = govAt(yf); let k = 1; G.policies.forEach(p => { if (p.charter && policyActive(p, yf)) k *= 1 + p.charter; }); return k; }
function govCapexMul(S, r) { // 지역 개발(예: 테네시강 유역 개발 공사): 해당 주 건설비
  const yf = yearF(S), G = govAt(yf);
  if (!DG[r]) return 1;
  let k = 1; G.policies.forEach(p => { if (p.zoneCapex && policyActive(p, yf) && p.zoneCapex.zones.includes(DG[r].z)) k *= 1 + p.zoneCapex.k; });
  return k;
}

/* ── 정치 사건(사건 창) ─────────────────────── */
const EVENTS4 = [
  {id: 'p1868_impeach', y: 1868, m: 5, title: '대통령 탄핵 심판', text: '하원이 앤드루 존슨 대통령을 탄핵 소추했지만 상원에서 한 표 차로 무죄가 되었습니다.', on: S => addMod(S, {id: 'imp68', n: '정국 혼란', months: 2, dem: {'*': -0.01}}), choices: [{t: '확인', d: ''}]},
  {id: 'p1901_mckinley', y: 1901, m: 9, title: '매킨리 대통령 암살', text: '버펄로 범아메리카 박람회에서 매킨리 대통령이 총에 맞아 세상을 떠났습니다. 시어도어 루스벨트가 최연소 대통령이 됩니다.', on: S => {}, choices: [{t: '확인', d: ''}]},
  {id: 'p1904_nsec', y: 1904, m: 3, title: '노던 시큐리티스 판결', text: '대법원이 J. P. 모건의 철도 지주 회사를 셔먼법 위반으로 해체하라고 판결했습니다. 반독점법이 실제로 쓰이기 시작합니다.',
    on: S => Object.values(S.cos).forEach(C => { if (C.rank && C.rank <= 3) C.gov -= 5; }), choices: [{t: '확인', d: '상위 3개 기업 정부 관계 −5'}]},
  {id: 'p1906_jungle', y: 1906, m: 6, title: '순수 식품·의약품법', text: '시카고 정육 공장을 고발한 소설 "정글"이 나온 뒤, 식품·의약품 검사가 연방 법으로 정해졌습니다.',
    on: S => addMod(S, {id: 'pfda', n: '식품 검사', months: 60, capex: {food: 0.05, pharma: 0.05}}), choices: [{t: '위생 시설에 먼저 투자한다', d: '여론 +6', fx: (S, P) => { P.opinion += 6; }}, {t: '확인', d: ''}]},
  {id: 'p1974_watergate', y: 1974, m: 8, title: '닉슨 대통령 사임', text: '워터게이트 추문으로 닉슨 대통령이 사임했습니다. 기업의 불법 정치 자금도 드러나 선거 자금 규제가 강해집니다.',
    on: S => Object.values(S.cos).forEach(C => { if (C.slush > 0) { C.opinion -= 5; C.slush *= 0.5; } }), choices: [{t: '확인', d: ''}]},
  {id: 'p1998_msft', y: 1998, m: 5, title: '마이크로소프트 반독점 소송', text: '법무부와 20개 주가 마이크로소프트를 운영 체제 독점 남용 혐의로 기소했습니다(2001년 합의).',
    on: S => { const C = S.cos.microsoft; if (C && C.alive) { C.gov -= 10; C.opinion -= 5; } }, choices: [{t: '확인', d: ''}]},
  {id: 'p2001_enron', y: 2001, m: 12, title: '엔론 파산', text: '회계 부정이 드러난 에너지 회사 엔론이 파산했습니다. 이듬해 사베인스·옥슬리법으로 회계 감사가 엄해집니다.',
    on: S => Object.values(S.cos).forEach(C => { if (C.listed) C.opinion -= 2; }), choices: [{t: '내부 감사를 강화한다', d: '현금 −(매출 0.2달 치), 여론 +5', need: (S, P) => revOf(P) * 0.2, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.2, '내부 감사'); P.opinion += 5; }}, {t: '확인', d: ''}]},
  {id: 'p2011_occupy', y: 2011, m: 9, title: '월가를 점령하라', text: '"우리는 99%다" — 불평등과 금융 구제에 항의하는 시위가 월가에서 시작되었습니다.',
    on: S => Object.values(S.cos).forEach(C => { if (C.rank && C.rank <= 5) C.opinion -= 4; }), choices: [{t: '확인', d: ''}]}
];
const SPECIAL4 = {
  hist_corp: {title: (S, q) => q.title, text: (S, q) => q.text, choices: () => [{t: '확인', d: ''}]},
  gov_change: {title: (S, q) => '새 대통령: ' + GOVS[q.g].pres,
    text: (S, q) => { const G = GOVS[q.g]; return `${G.n} (${G.party}). ${G.desc} 주요 정책: ${G.policies.map(p => p.n + '(' + p.d + ')').join(', ') || '없음'}.`; },
    choices: (S, q) => [{t: '새 정부와 손잡는다', d: '정치 후원금 0.3%로, 정부 관계 +8, 여론 −2', fx: (S, P) => { P.polf = Math.max(P.polf, 0.3); P.gov += 8; P.opinion -= 2; }},
      {t: '거리를 둔다', d: '여론 +2', fx: (S, P) => { P.opinion += 2; }}]}
};
EVENTS4.forEach(e => { EVENTS.push(e); EVK[e.id] = e; });
Object.assign(SPECIAL, SPECIAL4);
