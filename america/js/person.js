'use strict';
/* 자본의 대륙 — 개인(투자자·창업자) 체계
   기업이 아니라 한 사람으로 시작한다. 개인 현금으로 주식·부동산에 투자하고, 원할 때 회사를 세우거나(창업) 사들이고(공개 매수),
   팔고(매각), 합친다(합병). 개인 순자산과 부호 순위, 소득세·양도세·상속세, 증거금 대출, 임원 영입을 다룬다.
   경영 시뮬레이션 장르(Capitalism류)의 개인·증권·부동산 체계에서 착안한 창작 구현이다. 금액 단위는 다른 곳과 같다(1 = 10만 달러, 2020년 실질). */

/* ── 역사 근사 계열(정확한 통계가 아니라 게임용 근사) ── */
function stepK(arr, x) { let v = arr[0][1]; for (const [k, y] of arr) { if (x >= k) v = y; else break; } return v; }
// 연방 소득세 최고 세율: 남북 전쟁 소득세(1862~1872), 수정 헌법 16조(1913) 뒤
const TAX_TOP = [[1836, 0], [1862.5, 0.05], [1865, 0.1], [1871, 0.025], [1872.9, 0], [1913.2, 0.07], [1916, 0.15], [1917, 0.67], [1918, 0.77], [1922, 0.58], [1924, 0.46], [1925, 0.25], [1932, 0.63], [1936, 0.79], [1941, 0.81], [1944, 0.94], [1946, 0.865], [1952, 0.92], [1954, 0.91], [1964, 0.77], [1965, 0.7], [1982, 0.5], [1987, 0.385], [1988, 0.28], [1991, 0.31], [1993, 0.396], [2001, 0.391], [2003, 0.35], [2013, 0.396], [2018, 0.37]];
// 장기 양도 소득세(1922년 우대 세율 도입 전에는 일반 소득으로 과세)
const TAX_CG = [[1836, 0], [1862.5, 0.05], [1872.9, 0], [1913.2, 0.07], [1917, 0.67], [1922, 0.125], [1934, 0.315], [1938, 0.15], [1942, 0.25], [1969, 0.3], [1971, 0.35], [1979, 0.28], [1981.5, 0.2], [1987, 0.28], [1997.4, 0.2], [2003.4, 0.15], [2013, 0.238]];
// 주식 위탁 수수료: 1975년 5월 고정 수수료 폐지("메이데이"), 2019년 무료 매매 확산
const COMMISSION = [[1836, 0.01], [1975.3, 0.01], [1975.4, 0.004], [1996, 0.002], [2010, 0.0006], [2019.8, 0]];
// 주식 담보 대출 비율: 1929년 전에는 증거금 10~25%로 빌려 샀고, 1934년 증권거래법(Reg T) 뒤 50%, 1946년엔 100% 현금
const MARGIN_LTV = [[1836, 0.5], [1900, 0.75], [1929.9, 0.5], [1934.5, 0.5], [1946.1, 0], [1947.1, 0.25], [1949.2, 0.5]];
// 부동산 담보 대출 비율: 1934년 연방 주택청(FHA) 장기 분할 상환 전에는 단기 일시 상환 대출 50% 안팎
const MORT_LTV = [[1836, 0.5], [1934.5, 0.5], [1935, 0.75], [1970, 0.8]];
function commissionAt(yf) { return stepK(COMMISSION, yf); }

// 주식 시장 충격(근사): d > 0 하락, d < 0 상승. h = 되돌림 반감기(달). types가 있으면 그 업종 기업만 추가로.
const STOCK_SHOCKS = [
  [1837.35, 0.3, '1837년 공황', 30], [1857.7, 0.25, '1857년 공황', 18], [1869.7, 0.1, '검은 금요일(금 매점 소동)', 8], [1873.7, 0.3, '1873년 공황', 36],
  [1884.4, 0.15, '1884년 공황', 12], [1893.4, 0.25, '1893년 공황', 30], [1901.35, 0.12, '노던 퍼시픽 매점 소동', 6, ['railroad']], [1907.8, 0.35, '1907년 공황', 18],
  [1914.6, 0.15, '1차 대전 발발(뉴욕 증권 거래소 넉 달 휴장)', 12], [1920.5, 0.25, '1920~21년 불황', 18], [1927.0, -0.2, '광란의 20년대 주가 상승', 30], [1928.6, -0.3, '투기 열풍', 14],
  [1929.8, 0.45, '대폭락(검은 목요일·화요일)', 60], [1930.8, 0.3, '대공황 심화', 60], [1931.6, 0.35, '대공황 심화', 60], [1937.7, 0.35, '1937~38년 불황', 30],
  [1962.4, 0.2, '1962년 폭락(케네디 슬라이드)', 12], [1973.1, 0.25, '1973~74년 약세장', 30], [1974.5, 0.2, '석유 파동 약세장', 30], [1982.6, -0.15, '1982년 강세장 시작', 36],
  [1987.8, 0.25, '검은 월요일', 12], [1995.0, -0.2, '1990년대 강세장', 48], [1998.5, -0.25, '닷컴 거품', 20, ['internet', 'phone', 'fab', 'telecom', 'content']],
  [2000.2, 0.25, '닷컴 거품 붕괴', 30, ['internet', 'phone', 'fab', 'telecom', 'content']], [2001.7, 0.15, '9·11 테러(거래소 나흘 휴장)', 12], [2002.5, 0.15, '회계 부정 사태', 18],
  [2008.7, 0.4, '세계 금융 위기', 30, ['finance']], [2020.15, 0.3, '코로나19 폭락', 6], [2021.0, -0.15, '저금리 강세장', 18], [2022.0, 0.2, '2022년 약세장', 18], [2023.5, -0.2, 'AI 강세장', 24, ['fab', 'internet']]
];
const RE_SHOCKS = [
  [1837.35, 0.35, '서부 토지 투기 붕괴', 48], [1857.7, 0.15, '1857년 공황', 30], [1873.7, 0.15, '1873년 공황', 36], [1893.4, 0.2, '1893년 공황', 36],
  [1920.5, -0.15, '1920년대 부동산 붐', 48], [1926.7, 0.1, '플로리다 땅 투기 붕괴', 24], [1929.8, 0.15, '대공황', 72], [1931.5, 0.2, '압류 사태', 72], [1932.5, 0.15, '압류 사태', 72],
  [1990.0, 0.15, '저축 대부 조합 사태·상업 부동산 침체', 48], [2003.0, -0.2, '주택 거품', 36], [2005.0, -0.15, '주택 거품', 30], [2007.5, 0.15, '주택 거품 붕괴', 48], [2008.7, 0.15, '서브프라임 위기', 60], [2009.5, 0.1, '압류 사태', 60]
];

// 실제 상장 연도(알려진 것만, 근사). 나머지는 창립 3년 뒤 상장하는 게임 규칙.
const LIST_Y = {colt: 1855, vanderbilt: 1853, dupont: 1915, prr: 1847, ge: 1892.3, sears: 1906.5, cocacola: 1919.75, pfizer: 1942.5, morgan: 1940.3, carnegie: 1901.2,
  disney: 1940.3, ford: 1956.05, walmart: 1970.75, intel: 1971.8, apple: 1980.95, microsoft: 1986.2, amazon: 1997.4, nvidia: 1999.05, google: 2004.6, tesla: 2010.5, meta: 2012.4, berkshire: 1955.3};
function listYear(C) { return LIST_Y[C.id] != null ? LIST_Y[C.id] : (C.from || START_YEAR) + 3; }

/* ── 부동산 ── */
const RE_T = {
  farm: {n: '농지·목장', base: 0.4, y0: 1836, d: '곡물 값과 함께 지대가 오르내린다. 농촌·소도시에서만 살 수 있다.'},
  res: {n: '임대 주택', base: 0.6, y0: 1836, d: '셋집·연립 주택. 도시권 인구와 임금을 따라간다.'},
  com: {n: '상업용 건물', base: 2.5, y0: 1836, d: '상점·사무실 건물. 대도시일수록 비싸고 임대료도 높다.'},
  sky: {n: '고층 빌딩', base: 150, y0: 1885, d: '1885년 시카고 홈 인슈어런스 빌딩 이후. 인구 80만 이상 도시권에서만.'}
};
const RE_KEYS = Object.keys(RE_T);
function urbOfUnit(u, yf) { return zoneU(U[u].z, yf); }
function reAvail(S, u, k) {
  const yf = yearF(S), T = RE_T[k];
  if (!U[u] || !zoneOpen(U[u].z, yf) || yf < T.y0) return false;
  const up = unitPop(u, yf);
  if (k === 'sky') return up >= 80;
  if (k === 'farm') return up < 150;
  return true;
}
function reLoc(S, u, k) {
  const yf = yearF(S), up = Math.max(0.5, unitPop(u, yf)), ub = urbOfUnit(u, yf);
  if (k === 'farm') return clamp(Math.pow(30 / up, 0.2), 0.6, 1.4);
  if (k === 'res') return clamp(Math.pow(up / 30, 0.3), 0.5, 2.5) * (ub === 'm' ? 1.4 : ub === 'c' ? 1 : 0.7);
  if (k === 'com') return clamp(Math.pow(up / 30, 0.45), 0.4, 3.5) * (ub === 'm' ? 1.6 : ub === 'c' ? 1 : 0.6);
  return clamp(Math.pow(up / 100, 0.5), 0.6, 4);
}
function grainIdx(S) { const M = S.mkt.grain; return M ? clamp(M.p / Math.max(1e-6, M.ref || GD.grain.p0), 0.4, 2) : 1; }
function rePrice(S, u, k) { // 한 채(필지) 값
  const yf = yearF(S);
  let p = RE_T[k].base * Math.pow(gdppc(yf), 0.85) * reLoc(S, u, k) * ((S.me && S.me.reSent) || 1);
  if (k === 'farm') p *= Math.pow(grainIdx(S), 0.6);
  return p;
}
function reYield(S, k) { // 연 총임대 수익률
  const yf = yearF(S);
  if (k === 'farm') return kf([[1836, 0.07], [1900, 0.05], [1950, 0.04], [2026, 0.03]], yf) * grainIdx(S);
  return {res: 0.08, com: 0.09, sky: 0.075}[k];
}
function reOcc(S) { return clamp(1 - Math.max(0, (S.nat.unemp || 0.05) - 0.05) * 2.5, 0.5, 1); }
function reNetMonthly(S, u, k) { const p = rePrice(S, u, k); return p * (reYield(S, k) * (k === 'farm' ? 1 : reOcc(S)) - 0.02) / 12; }

/* ── 상태 ── */
function newMe(S, o) {
  const born = o.born || START_YEAR - 30 - Math.floor(rng(S) * 6);
  const person = o.person || {n: o.name || personName(S), born, f: false, tr: o.traits || randTraits(S, 2), ab: 3 + Math.floor(rng(S) * 2)};
  return {person, heirs: o.heirs || makeHeirs(S, person), gen: 1, cash: o.cash || 0, debt: 0, stk: {}, cost: {}, re: [], hist: [],
    inc: {div: 0, rent: 0, sal: 0, int: 0, cg: 0}, incY: null, taxPaid: 0, salLv: 1, pcost: 0, sent: 1, shock: 0, noise: 0, reSent: 1, reShock: 0,
    idx: 100, idxH: [], last: {}, bo: {}, goal: o.goal || 'rich', mode: o.mode || 'person', seen: {}};
}
function meOf(S) { return S.me || null; }
function founded(S) { const P = S.cos.p; return P && P.alive && !P.unfounded; }
function mePerson(S) { return founded(S) ? S.cos.p.ceo : S.me.person; }

/* ── 값 매기기 ── */
function coVal(S, C) { // 회사 지분 100%의 값(상장: 시장 시가 총액, 비상장: 장부·이익 기준)
  if (!C || !C.alive) return 0;
  return C.listed && C.mk ? C.mk : (C.fv || marketCap(S, C));
}
function sharePx(C) { return C.sh ? C.mk * 1e5 / (C.sh * 1e6) : 0; } // 1주 값(달러)
function myStakeP(S) { const P = S.cos.p; return founded(S) ? P.family / 100 : 0; }
function stockValue(S) { let v = 0; const me = S.me; for (const id in me.stk) { const C = S.cos[id]; if (C && C.alive) v += me.stk[id] * coVal(S, C); } return v; }
function reValue(S) { let v = 0; (S.me.re || []).forEach(h => { v += h.n * rePrice(S, h.u, h.k); }); return v; }
function companyStakeValue(S) { return founded(S) ? myStakeP(S) * coVal(S, S.cos.p) : 0; }
function netWorth(S) { const me = S.me; return me.cash + stockValue(S) + reValue(S) + companyStakeValue(S) - me.debt; }
function loanLimit(S) { const yf = yearF(S); return stockValue(S) * stepK(MARGIN_LTV, yf) + reValue(S) * stepK(MORT_LTV, yf) + companyStakeValue(S) * (S.cos.p.listed ? stepK(MARGIN_LTV, yf) * 0.6 : 0.2); }
function loanRate(S) { return S.nat.rate + 2; }

/* ── 상장 기업·시세 ── */
function listedCos(S) { return Object.values(S.cos).filter(C => C.alive && !C.state && !C.unfounded && C.listed); }
function ensureShares(C) { if (!C.sh && C.mk > 0) C.sh = Math.max(0.01, C.mk / 300); } // 처음 1주 30달러 안팎
function coTypes(S, C) { return [...new Set(S.bld.filter(b => b.o === C.id && b.lv > 0).map(b => b.t))]; }
function stockMonth(S) {
  const me = S.me, yf = yearF(S);
  // 시장 심리: 역사 충격 + 잡음, 반감기에 따라 되돌린다
  STOCK_SHOCKS.forEach(([y, d, n, h, ts]) => {
    if (Math.abs(yf - y) > 1 / 24 || me.seen['s' + y]) return;
    me.seen['s' + y] = 1;
    if (ts) Object.values(S.cos).forEach(C => { if (C.alive && coTypes(S, C).some(t => ts.includes(t))) { C.moodS = (C.moodS || 0) + Math.log(1 - d * 0.8); C.moodH = h; } });
    else { me.shock += Math.log(1 - d); me.shockH = h; }
    if (d > 0) logMsg(S, 'fin', `증시: ${n} — 주가 ${Math.round(d * 100)}% 안팎 하락`); else logMsg(S, 'fin', `증시: ${n}`, 1);
  });
  RE_SHOCKS.forEach(([y, d, n, h]) => {
    if (Math.abs(yf - y) > 1 / 24 || me.seen['r' + y]) return;
    me.seen['r' + y] = 1; me.reShock += Math.log(1 - d); me.reH = h;
    if (d > 0 && (me.re || []).length) logMsg(S, 'fin', `부동산: ${n} — 값 ${Math.round(d * 100)}% 안팎 하락`);
  });
  me.shock *= 1 - Math.LN2 / (me.shockH || 24);
  me.reShock *= 1 - Math.LN2 / (me.reH || 36);
  me.noise = me.noise * 0.9 + (rng(S) - 0.5) * 0.06;
  me.sent = Math.exp(me.shock + me.noise);
  me.reSent = Math.exp(me.reShock);
  // 상장(실제 상장 연도 또는 게임 규칙)
  Object.values(S.cos).forEach(C => {
    if (!C.ai || C.id === 'p' || C.state || !C.alive || C.dormant || C.listed) return;
    if (yf >= listYear(C)) {
      C.listed = true; if (C.family >= 99) C.family = 60;
      logMsg(S, 'fin', `상장: ${C.n}이(가) 뉴욕 증권 거래소에 상장했습니다.`, 1);
    }
  });
  // 기본 가치: 달마다 크게 흔들리는 장부·이익 기준 가치를 천천히 따라간다(한 달에 ±8% 이내)
  Object.values(S.cos).forEach(C => {
    if (!C.alive || C.state || C.unfounded) return;
    const mc = Math.max(1, marketCap(S, C));
    C.fv = C.fv > 0 ? C.fv * Math.exp(clamp(Math.log(mc / C.fv) * 0.12, -0.08, 0.08)) : mc;
  });
  // 시가 총액·주가
  let num = 0, den = 0;
  listedCos(S).forEach(C => {
    C.moodS = (C.moodS || 0) * (1 - Math.LN2 / (C.moodH || 24));
    C.mood = clamp((C.mood || 0) * 0.92 + (rng(S) - 0.5) * 0.08, -0.4, 0.4);
    const prev = C.mk || 0;
    C.mk = Math.max(1, C.fv * me.sent * Math.exp(C.mood + C.moodS));
    ensureShares(C);
    let px = sharePx(C);
    if (px > 300) { C.sh *= px > 600 ? 4 : 2; logMsg(S, 'fin', `${C.n} 주식 ${px > 600 ? 4 : 2}대 1 분할`, 1); }
    else if (px < 1) { C.sh /= 10; }
    if (prev > 0 && (C.lt || 0) === S.t - 1) { num += C.mk; den += prev; }
    C.lt = S.t;
    if (S.t % 3 === 0) { (C.ph = C.ph || []).push(+sharePx(C).toFixed(2)); if (C.ph.length > 300) C.ph.shift(); }
  });
  if (den > 0) me.idx *= num / den;
  if (S.t % 3 === 0) { me.idxH.push(+me.idx.toFixed(1)); if (me.idxH.length > 800) me.idxH.shift(); }
}

/* ── 사고팔기 ── */
function floatLeft(S, C) { return Math.max(0, 1 - C.family / 100 - (S.me.stk[C.id] || 0)); }
function buyBlockS(S, C, amt) {
  if (!C || !C.alive || !C.listed) return '상장 기업만 살 수 있습니다';
  if (C.id === 'p') return null;
  if (amt > S.me.cash + 1e-9) return '개인 현금이 모자랍니다';
  if (floatLeft(S, C) < 0.001) return '시장에 남은 유통 주식이 없습니다(공개 매수로 대주주 지분을 사야 합니다)';
  return null;
}
function buyStock(S, C, amt) { // amt: 쓸 돈
  const me = S.me, yf = yearF(S);
  amt = Math.min(amt, me.cash);
  if (C.id === 'p') return buyOwn(S, amt);
  const why = buyBlockS(S, C, amt); if (why || amt <= 0) return 0;
  const net = amt / (1 + commissionAt(yf));
  let frac = net / coVal(S, C);
  frac = frac / (1 + frac * 1.5); // 많이 살수록 값이 오른다
  frac = Math.min(frac, floatLeft(S, C));
  const spent = frac * coVal(S, C) * (1 + frac * 1.5) * (1 + commissionAt(yf));
  me.cash -= spent; me.stk[C.id] = (me.stk[C.id] || 0) + frac; me.cost[C.id] = (me.cost[C.id] || 0) + spent;
  logMsg(S, 'fin', `주식 매수: ${C.n} 지분 ${(frac * 100).toFixed(2)}% — ${fmtMoney(spent)}`, 1);
  return spent;
}
function sellStock(S, C, part) { // part: 가진 지분 중 파는 비율
  const me = S.me, yf = yearF(S), have = me.stk[C.id] || 0;
  if (C.id === 'p') return sellOwn(S, part);
  if (have <= 0) return 0;
  const frac = have * clamp(part, 0, 1);
  const got = frac * coVal(S, C) * (1 - frac * 1.0) * (1 - commissionAt(yf));
  const basis = (me.cost[C.id] || 0) * (frac / have);
  me.cash += got; me.stk[C.id] = have - frac; me.cost[C.id] = (me.cost[C.id] || 0) - basis;
  me.inc.cg += got - basis;
  if (me.stk[C.id] < 1e-6) { delete me.stk[C.id]; delete me.cost[C.id]; }
  logMsg(S, 'fin', `주식 매도: ${C.n} 지분 ${(frac * 100).toFixed(2)}% — ${fmtMoney(got)} (손익 ${fmtMoney(got - basis)})`, 1);
  return got;
}
// 우리 회사 주식: 상장했을 때 시장에서 사고팔아 지분율을 바꾼다
function buyOwn(S, amt) {
  const P = S.cos.p, me = S.me, yf = yearF(S);
  if (!founded(S) || !P.listed) return 0;
  amt = Math.min(amt, me.cash); if (amt <= 0) return 0;
  const room = Math.max(0, 1 - P.family / 100);
  let frac = Math.min(room, amt / (1 + commissionAt(yf)) / coVal(S, P) / 1.05);
  const spent = frac * coVal(S, P) * 1.05 * (1 + commissionAt(yf));
  me.cash -= spent; P.family += frac * 100; me.pcost += spent;
  logMsg(S, 'fin', `우리 회사 주식 매수: 지분 ${(frac * 100).toFixed(2)}%p — ${fmtMoney(spent)} (지분 ${P.family.toFixed(1)}%)`, 1);
  return spent;
}
function sellOwn(S, part) {
  const P = S.cos.p, me = S.me, yf = yearF(S);
  if (!founded(S) || !P.listed) return 0;
  const frac = P.family / 100 * clamp(part, 0, 1);
  const got = frac * coVal(S, P) * 0.95 * (1 - commissionAt(yf));
  const basis = me.pcost * (frac / Math.max(1e-9, P.family / 100));
  P.family -= frac * 100; me.cash += got; me.pcost -= basis; me.inc.cg += got - basis;
  logMsg(S, 'fin', `우리 회사 주식 매도: 지분 ${(frac * 100).toFixed(2)}%p — ${fmtMoney(got)} (지분 ${P.family.toFixed(1)}%)`, 1);
  return got;
}
function buyback(S, frac) { // 자사주 매입: 회사 돈으로 주식을 사서 없앤다 → 대주주 지분율 상승
  const P = S.cos.p;
  if (!founded(S) || !P.listed) return 0;
  const cost = coVal(S, P) * frac * 1.05;
  if (P.cash < cost) return 0;
  P.cash -= cost; P.family = Math.min(100, P.family / (1 - frac));
  if (P.sh) P.sh *= 1 - frac;
  logMsg(S, 'fin', `자사주 매입: ${fmtMoney(cost)} — 우리 지분 ${P.family.toFixed(1)}%`);
  return cost;
}

/* ── 공개 매수·경영권 ── */
function tenderAccept(prem) { return clamp(0.25 + prem * 1.6, 0, 1); }
function tenderPlan(S, C, prem) {
  const have = S.me.stk[C.id] || 0, need = Math.max(0, 0.51 - have);
  const flt = floatLeft(S, C), fromFloat = Math.min(need, flt * tenderAccept(prem));
  const fromFam = need - fromFloat;
  const cost = need * coVal(S, C) * (1 + prem) * (1 + commissionAt(yearF(S)));
  return {need, fromFloat, fromFam, cost};
}
function tenderBlock(S, C, prem) {
  if (!C || !C.alive || !C.listed || C.state || C.id === 'p') return '상장 기업만 공개 매수할 수 있습니다';
  if ((S.me.stk[C.id] || 0) >= 0.5) return '이미 경영권을 가지고 있습니다';
  const pl = tenderPlan(S, C, prem);
  if (pl.cost > S.me.cash + Math.max(0, loanLimit(S) - S.me.debt)) return `돈이 모자랍니다(${fmtMoney(pl.cost)} 필요, 개인 대출 포함)`;
  return null;
}
function tenderOffer(S, C, prem) {
  const me = S.me; const why = tenderBlock(S, C, prem); if (why) return {ok: false, why};
  const pl = tenderPlan(S, C, prem);
  let famOk = pl.fromFam <= 1e-6;
  if (!famOk) { // 대주주(창업 가문)가 지분을 넘길지
    const p = (prem >= 0.3 ? 0.25 + prem : 0.05) + (C.prosper < 45 ? 0.2 : 0) + (C.distress > 0 ? 0.3 : 0) - (C.real && C.script ? 0.15 : 0);
    famOk = pl.fromFam <= C.family / 100 && rng(S) < p;
  }
  if (!famOk) {
    const fee = pl.cost * 0.005; me.cash -= fee;
    logMsg(S, 'fin', `공개 매수 실패: ${C.n}의 대주주가 지분을 넘기지 않았습니다(자문 수수료 ${fmtMoney(fee)}).`);
    return {ok: false, why: '대주주가 거절했습니다'};
  }
  if (me.cash < pl.cost) meBorrow(S, pl.cost - me.cash + 0.01);
  me.cash -= pl.cost;
  me.stk[C.id] = (me.stk[C.id] || 0) + pl.need; me.cost[C.id] = (me.cost[C.id] || 0) + pl.cost;
  C.family = Math.max(0, C.family - pl.fromFam * 100);
  C.ctlAgg = C.ctlAgg || 1;
  logMsg(S, 'biz', `공개 매수 성공: ${C.n} 지분 51%를 확보해 경영권을 얻었습니다(${fmtMoney(pl.cost)}, 웃돈 ${Math.round(prem * 100)}%).`);
  return {ok: true};
}
function controls(S, C) { return C && C.alive && (S.me.stk[C.id] || 0) >= 0.5; }
function controlledCos(S) { return Object.values(S.cos).filter(C => C.id !== 'p' && controls(S, C)); }
function mergeBlock(S, C) {
  if (!founded(S)) return '먼저 우리 회사를 세워야 합니다';
  if (!controls(S, C)) return '경영권(지분 50% 이상)이 있어야 합니다';
  if (S.me.debt > 0 && S.me.debt > loanLimit(S) - S.me.stk[C.id] * coVal(S, C) * stepK(MARGIN_LTV, yearF(S))) return '이 주식이 개인 대출 담보입니다 — 합병하면 담보가 사라지니 먼저 빚을 줄이세요';
  const P = S.cos.p, need = (1 - S.me.stk[C.id]) * coVal(S, C) * 1.15;
  if (P.cash + Math.max(0, creditLimit(S, P) - debtOf(P)) < need) return `우리 회사 돈이 모자랍니다(소수 주주 몫 ${fmtMoney(need)})`;
  if (yearF(S) >= 1914.8) { // 클레이턴법: 합병 뒤 한 상품 점유율이 40%를 넘으면 막는다
    const bad = coTypes(S, C).map(t => BT[t].g).find(g => shareOf(S, 'p', g) + shareOf(S, C.id, g) > 0.4);
    if (bad) return `독점 금지법(클레이턴법): 합병하면 ${GD[bad].n} 점유율이 40%를 넘습니다`;
  }
  return null;
}
function mergeInto(S, C) {
  const why = mergeBlock(S, C); if (why) return false;
  const P = S.cos.p, me = S.me, frac = me.stk[C.id];
  const vP = coVal(S, P), vC = coVal(S, C), minority = (1 - frac) * vC * 1.15;
  if (P.cash < minority) borrow(S, P, minority - P.cash + 1);
  P.cash -= minority;
  S.bld.filter(b => b.o === C.id).forEach(b => {
    if (!P.ch.includes(b.t)) P.ch.push(b.t);
    const ex = S.bld.find(x => x.o === 'p' && x.t === b.t && x.r === b.r && x !== b);
    if (ex && !b.q.length && !ex.q.length) { ex.lv += b.lv; ex.book = (ex.book || 0) + (b.book || 0); ex.pm = Math.max(ex.pm, b.pm); S.bld.splice(S.bld.indexOf(b), 1); }
    else { b.o = 'p'; b.loss = 0; }
  });
  C.ch.forEach(t => { if (!P.ch.includes(t)) P.ch.push(t); });
  for (const k in C.techs) if (!P.techs[k]) P.techs[k] = S.t;
  for (const g in C.brands) if (!P.brands[g]) P.brands[g] = C.brands[g];
  P.cash += C.cash; P.bank += C.bank + C.policy + C.curb + (typeof usdW === 'function' ? usdW(C) + bondSum(C) : 0);
  if (P.listed) P.family = clamp((P.family / 100 * vP + frac * vC) / Math.max(1, vP + frac * vC) * 100, 0, 100);
  C.alive = false; C.dead = S.t; C.merged = 'p'; C.bank = 0; C.policy = 0; C.curb = 0; C.usd = 0; C.bonds = [];
  delete me.stk[C.id]; delete me.cost[C.id];
  P.infl += 20; P.opinion -= 2;
  logMsg(S, 'biz', `합병: ${C.n}을(를) ${P.n}에 흡수했습니다(소수 주주에게 ${fmtMoney(minority)} 지급).`);
  return true;
}

/* ── 창업·매각 ── */
const FOUND_MIN = 30; // 최소 자본 300만 달러
function foundBlock(S, cap) {
  if (founded(S)) return '이미 회사가 있습니다(매각한 뒤 새로 세울 수 있습니다)';
  if (cap < FOUND_MIN) return `자본금은 ${fmtMoney(FOUND_MIN)} 이상이어야 합니다`;
  if (cap > S.me.cash + 1e-9) return '개인 현금이 모자랍니다';
  return null;
}
function foundCompany(S, o) {
  const why = foundBlock(S, o.cap); if (why) return false;
  const me = S.me, yf = yearF(S), ct = CT[o.ct] || CTYPES[0];
  const hq = mainSite(o.hq || ct.hq);
  const P = newCompany(S, {id: 'p', n: o.n || '애틀랜틱', color: '#f2c14e', ct: ct.id, hq, cash: o.cap});
  P.ch = ct.types.slice();
  TECHS.forEach(T => { if (T.ai != null && yf >= T.ai + 5) P.techs[T.id] = S.t; }); // 이미 널리 퍼진 기술
  P.ceo = me.person; P.heirs = me.heirs; P.gen = me.gen; P.founded = S.t;
  P.f = {rev: 0, inp: 0, raw: 0, wage: 0, maint: 0, op: 0, capex: 0, mkt: 0, ovPr: 0, ovTax: 0, minority: 0, net: 0};
  const old = S.cos.p;
  P.hist = old && old.hist ? old.hist : [];
  S.cos.p = P;
  me.cash -= o.cap; me.pcost = o.cap;
  S.tenders = (S.tenders || []).map(T => Object.assign(T, {bid: null}));
  logMsg(S, 'biz', `창업: ${me.person.n}이(가) 자본금 ${fmtMoney(o.cap)}으로 ${P.n}(${ct.n})을(를) ${regionName(hq)}에 세웠습니다.`);
  return true;
}
function unfoundedP(S, keepHist) {
  const old = S.cos.p;
  const P = newCompany(S, {id: 'p', n: '(회사 없음)', color: '#f2c14e', cash: 0});
  P.f = {rev: 0, inp: 0, raw: 0, wage: 0, maint: 0, op: 0, capex: 0, mkt: 0, ovPr: 0, ovTax: 0, minority: 0, net: 0};
  P.alive = false; P.unfounded = true; P.ceo = S.me.person; P.heirs = S.me.heirs; P.gen = S.me.gen;
  P.hist = keepHist && old ? old.hist : [];
  S.cos.p = P;
  (S.contracts || []).forEach(c => { if (c.o === 'p') c.left = 0; });
  return P;
}
function sellCoBlock(S) {
  if (!founded(S)) return '팔 회사가 없습니다';
  if (totalLevels(S, 'p') === 0) return '공장이 하나도 없는 회사는 살 사람이 없습니다';
  if (!coBuyer(S)) return '이만한 회사를 살 돈이 있는 기업이 없습니다' + (S.cos.p.listed ? '(우리 주식을 시장에 나눠 팔 수는 있습니다)' : '');
  return null;
}
function coBuyer(S) {
  const val = coVal(S, S.cos.p) * 1.1;
  const buyers = Object.values(S.cos).filter(C => C.ai && C.alive && !C.state && !C.dormant && C.id !== 'p' && C.cash + Math.max(0, creditLimit(S, C) - debtOf(C)) > val * 0.6);
  buyers.sort((a, b) => coVal(S, b) - coVal(S, a));
  return buyers[0] || null;
}
function sellCompany(S) { // 회사 전체를 가장 큰 경쟁 기업에 판다(경영권 웃돈 10%)
  if (sellCoBlock(S)) return 0;
  const P = S.cos.p, me = S.me, val = coVal(S, P) * 1.1;
  const W = coBuyer(S);
  const mine = val * P.family / 100;
  if (W.cash < val) borrow(S, W, val - W.cash + 1);
  W.cash -= val;
  S.bld.filter(b => b.o === 'p').forEach(b => { if (!W.ch.includes(b.t)) W.ch.push(b.t); b.o = W.id; b.q = []; b.qc = 0; b.acc = 0; });
  W.cash += P.cash; W.bank += debtOf(P);
  me.cash += mine; me.inc.cg += mine - me.pcost; me.pcost = 0;
  logMsg(S, 'biz', `매각: ${P.n}을(를) ${W.n}에 ${fmtMoney(val)}에 팔았습니다. 내 몫 ${fmtMoney(mine)}(지분 ${P.family.toFixed(1)}%).`);
  me.sold = (me.sold || 0) + 1;
  unfoundedP(S, true);
  return mine;
}
// 우리 회사가 무너졌을 때(유한 책임: 개인 재산은 남는다)
function liquidateP(S, why) {
  const P = S.cos.p;
  S.bld.filter(b => b.o === 'p' && (b.lv > 0 || b.q.length)).forEach(b => { b.q = []; b.qc = 0; b.acc = 0; if (b.lv > 0) giveToAI(S, b, 'p'); else S.bld.splice(S.bld.indexOf(b), 1); });
  S.bld = S.bld.filter(b => b.o !== 'p');
  logMsg(S, 'warn', `${P.n} 청산 — ${why || '빚을 갚지 못했습니다'}. 지분은 휴지 조각이 됐지만 개인 재산은 남습니다(유한 책임).`);
  S.me.inc.cg -= S.me.pcost; S.me.pcost = 0;
  S.me.failed = (S.me.failed || 0) + 1;
  unfoundedP(S, true);
}
// 개인 돈을 회사에 넣는다(상장 회사면 새 주식을 시가에 받아 지분이 오른다)
function injectCap(S, amt) {
  const P = S.cos.p, me = S.me;
  if (!founded(S)) return 0;
  amt = Math.min(amt, me.cash); if (amt <= 0) return 0;
  if (P.listed) { const v = coVal(S, P); P.family = clamp((P.family / 100 * v + amt) / (v + amt) * 100, 0, 100); }
  me.cash -= amt; P.cash += amt; me.pcost += amt;
  logMsg(S, 'fin', `출자: 개인 돈 ${fmtMoney(amt)}을(를) ${P.n}에 넣었습니다.`);
  return amt;
}

/* ── 개인 대출 ── */
function meBorrow(S, amt) { const me = S.me; amt = Math.min(amt, Math.max(0, loanLimit(S) - me.debt)); if (amt <= 0) return 0; me.debt += amt; me.cash += amt; return amt; }
function meRepay(S, amt) { const me = S.me; amt = Math.min(amt, Math.max(0, me.cash), me.debt); if (amt <= 0) return 0; me.debt -= amt; me.cash -= amt; return amt; }

/* ── 부동산 사고팔기 ── */
function reBuy(S, u, k, n) {
  const me = S.me; if (!reAvail(S, u, k)) return 0;
  const cost = rePrice(S, u, k) * n * 1.03;
  if (me.cash < cost) return 0;
  me.cash -= cost;
  let h = me.re.find(x => x.u === u && x.k === k);
  if (!h) { h = {u, k, n: 0, cost: 0}; me.re.push(h); }
  h.n += n; h.cost += cost;
  logMsg(S, 'fin', `부동산 매입: ${U[u].n} ${RE_T[k].n} ${n}채 — ${fmtMoney(cost)}`, 1);
  return cost;
}
function reSell(S, u, k, n) {
  const me = S.me, h = me.re.find(x => x.u === u && x.k === k); if (!h || h.n <= 0) return 0;
  n = Math.min(n, h.n);
  const got = rePrice(S, u, k) * n * 0.94, basis = h.cost * n / h.n;
  h.n -= n; h.cost -= basis; me.cash += got; me.inc.cg += got - basis;
  if (h.n <= 0) me.re.splice(me.re.indexOf(h), 1);
  logMsg(S, 'fin', `부동산 매각: ${U[u].n} ${RE_T[k].n} ${n}채 — ${fmtMoney(got)} (손익 ${fmtMoney(got - basis)})`, 1);
  return got;
}

/* ── 임원(우리 회사) ── */
const EXECS = [
  {k: 'coo', n: '생산 담당 임원(COO)', d: '본사 비용 −7%, 공사 기간 −5% (단계마다)', fx: l => ({overhead: -0.07 * l, buildTime: -0.05 * l})},
  {k: 'cto', n: '기술 담당 임원(CTO)', d: '연구 효율 +15% (단계마다)', fx: l => ({rnd: 0.15 * l})},
  {k: 'cmo', n: '마케팅 담당 임원(CMO)', d: '브랜드 가격 +2%, 수출 가격 +1%, 여론 (단계마다)', fx: l => ({brandP: 0.02 * l, exportP: 0.01 * l, opinionDrift: 0.5 * l})},
  {k: 'cfo', n: '재무 담당 임원(CFO)', d: '대출 금리 −0.25%p (단계마다)', fx: l => ({rateAdj: -0.25 * l})}
];
function exFx(C) { const fx = {}; EXECS.forEach(E => { const l = (C.ex || {})[E.k] || 0; if (l) { const o = E.fx(l); for (const k in o) fx[k] = (fx[k] || 0) + o[k]; } }); return fx; }
function exPay(S, l) { return l * S.nat.wage * 30; } // 한 사람 월급(단계마다)
function salaryOf(S) { return S.me && founded(S) ? (S.me.salLv || 0) * S.nat.wage * 25 : 0; }
function exCost(S, C) { // companyMonth가 본사 비용에 더한다
  if (C.id !== 'p') return 0;
  let v = 0; EXECS.forEach(E => { v += exPay(S, (C.ex || {})[E.k] || 0); });
  C.f.exec = v; C.f.sal = salaryOf(S);
  return v + C.f.sal;
}

/* ── 달마다 ── */
function personMonth(S) {
  const me = S.me; if (!me) return;
  const yf = yearF(S), N = S.nat, P = S.cos.p;
  stockMonth(S);
  // 합병·분할·파산을 따라 지분을 옮긴다
  stakeTrack(S);
  // 배당(연말)
  if (S.t % 12 === 11) {
    let div = 0;
    for (const id in me.stk) { const C = S.cos[id]; if (C && C.alive && C.divPaid > 0) div += C.divPaid * me.stk[id]; }
    if (founded(S) && P.divPaid > 0) div += P.divPaid * P.family / 100;
    if (div > 0) { me.cash += div; me.inc.div += div; logMsg(S, 'fin', `배당금 ${fmtMoney(div)}을(를) 받았습니다.`, 1); }
  }
  // 월급·임대료·이자·생활비
  const sal = salaryOf(S); if (sal > 0) { me.cash += sal; me.inc.sal += sal; }
  let rent = 0; (me.re || []).forEach(h => { rent += h.n * reNetMonthly(S, h.u, h.k); }); me.cash += rent; me.inc.rent += rent;
  const dep = Math.max(0.5, N.rate - 4);
  if (me.cash > 0) { const i = me.cash * (dep - N.infl) / 1200; me.cash += i; me.inc.int += Math.max(0, me.cash * dep / 1200); }
  if (me.debt > 0) { const real = loanRate(S) - N.infl; if (real >= 0) me.cash -= me.debt * real / 1200; else me.debt *= 1 + real / 1200; }
  me.cash -= N.wage * 6; // 생활비
  // 증거금 부족(마진 콜): 한도를 넘으면 주식을 팔아 갚는다
  const lim = loanLimit(S);
  if (me.debt > lim * 1.05 + 1) {
    const ids = Object.keys(me.stk).filter(id => S.cos[id] && S.cos[id].alive);
    let need = me.debt - lim;
    ids.sort((a, b) => coVal(S, S.cos[b]) * me.stk[b] - coVal(S, S.cos[a]) * me.stk[a]).forEach(id => { if (need <= 0) return; const v = me.stk[id] * coVal(S, S.cos[id]); const part = Math.min(1, need / Math.max(1e-6, v) * 1.1); need -= sellStock(S, S.cos[id], part); });
    meRepay(S, me.debt - Math.max(lim, 0));
    logMsg(S, 'warn', '증거금 부족(마진 콜): 담보 주식을 팔아 대출을 줄였습니다.');
  }
  // 현금이 모자라면 개인 대출 → 자산 매각 → 개인 파산
  if (me.cash < 0) {
    meBorrow(S, -me.cash + 0.01);
    if (me.cash < 0) { const ids = Object.keys(me.stk); for (const id of ids) { if (me.cash >= 0) break; if (S.cos[id] && S.cos[id].alive) sellStock(S, S.cos[id], 1); } }
    if (me.cash < 0) { for (const h of me.re.slice()) { if (me.cash >= 0) break; reSell(S, h.u, h.k, h.n); } }
    if (me.cash < 0 && founded(S) && P.cash > 0) { // 대주주 특별 배당(회사 돈을 개인에게)
      const gross = Math.min(P.cash * 0.5, -me.cash / Math.max(0.01, P.family / 100) * 1.05);
      P.cash -= gross; const mine = gross * P.family / 100; me.cash += mine; me.inc.div += mine;
      logMsg(S, 'fin', `개인 빚을 막으려 ${P.n}에서 특별 배당 ${fmtMoney(gross)}(내 몫 ${fmtMoney(mine)})을 받았습니다.`);
    }
    if (me.cash < 0 && founded(S) && P.listed && P.family > 0) sellOwn(S, Math.min(1, -me.cash / Math.max(1, companyStakeValue(S)) * 1.2));
    if (me.cash < 0) { me.debt += -me.cash; me.cash = 0; } // 갚지 못한 돈은 연체 빚으로
  }
  if (me.debt > loanLimit(S) * 1.3 + 10) {
    if (founded(S) && !sellCoBlock(S)) { logMsg(S, 'warn', '개인 빚이 담보를 크게 넘어 채권단이 회사 매각을 강제했습니다.'); sellCompany(S); meRepay(S, me.debt); }
    else {
      Object.keys(me.stk).forEach(id => { if (S.cos[id] && S.cos[id].alive) sellStock(S, S.cos[id], 1); });
      me.re.slice().forEach(h => reSell(S, h.u, h.k, h.n));
      meRepay(S, me.debt);
      if (me.debt > 0.5) logMsg(S, 'warn', '채권단이 개인 자산을 모두 처분했습니다.');
    }
    if (me.debt > 0.5 && me.cash <= 0 && netWorth(S) < 0) { S.over = {why: 'personal'}; logMsg(S, 'warn', '개인 파산 — 빚을 갚을 재산이 남지 않았습니다.'); return; }
  }
  // 12월: 소득세·양도세
  if (S.t % 12 === 11) {
    const top = stepK(TAX_TOP, yf), cgr = yf >= 1922 ? stepK(TAX_CG, yf) : top;
    const ordR = top * 0.75, divR = yf >= 2003.4 ? cgr : ordR;
    const tax = Math.max(0, (me.inc.rent + me.inc.sal + me.inc.int) * ordR + me.inc.div * divR + Math.max(0, me.inc.cg) * cgr);
    me.incY = Object.assign({}, me.inc, {tax, y: Math.floor(yf)});
    if (tax > 0) { me.cash -= tax; me.taxPaid += tax; logMsg(S, 'fin', `개인 소득세·양도세 ${fmtMoney(tax)}을(를) 냈습니다(최고 세율 ${Math.round(top * 100)}%).`, 1); }
    me.inc = {div: 0, rent: 0, sal: 0, int: 0, cg: 0};
  }
  // 경영권: 50% 넘게 가진 회사는 방침을 정할 수 있다
  Object.values(S.cos).forEach(C => { if (C.ai) C.ctl = controls(S, C); });
  // 사람: 회사가 없을 때는 여기서 나이 들고 죽는다(회사가 있으면 회사 승계 사건이 처리)
  if (!founded(S) && S.t % 12 === 0 && me.person.born != null) {
    const a = age(S, me.person), p = a < 62 ? 0.004 : 0.012 + (a - 62) * 0.009;
    if (rng(S) < p && !S.queue.some(q => q.id === 'me_heir')) S.queue.push({id: 'me_heir'});
  }
  if (founded(S) && P.ceo) { // 회사 승계로 대표가 바뀌면 그 사람이 나다 → 개인 재산 상속세
    const key = P.ceo.n + '|' + P.ceo.born;
    if (me.pkey && me.pkey !== key) { estateOnPersonal(S); me.gen++; me.person = P.ceo; me.heirs = P.heirs; }
    me.pkey = key;
  }
  // 기록
  if (S.t % 3 === 0) {
    me.hist.push({t: S.t, nw: netWorth(S), cash: me.cash, stk: stockValue(S), re: reValue(S), co: companyStakeValue(S), debt: me.debt});
    if (me.hist.length > 800) me.hist.shift();
  }
}
function estateOnPersonal(S) { // 회사 지분 밖의 개인 재산(현금·주식·부동산)에 상속세
  const me = S.me, yf = yearF(S); if (yf < 1916.7) return 0;
  const base = Math.max(0, me.cash + stockValue(S) + reValue(S) - me.debt);
  const rate = typeof estateRate === 'function' ? estateRate(yf) * 0.6 : 0.3; // 공제·신탁을 고려한 실효 세율 근사
  const tax = base * rate;
  me.cash -= tax;
  logMsg(S, 'fin', `개인 재산 상속세 ${fmtMoney(tax)}(실효 ${Math.round(rate * 100)}% 근사).`);
  return tax;
}
// 합병·분할·파산에 따라 지분을 옮긴다(직전 달 공장 주인 기록으로 추적)
function stakeTrack(S) {
  const me = S.me, prevBo = me.bo || {}, now = {};
  S.bld.forEach(b => { now[b.id] = b.o; });
  // 새로 생긴 회사: 공장을 가장 많이 내준 회사의 주주가 같은 비율의 주식을 받는다(분할·스핀오프)
  Object.values(S.cos).forEach(C => {
    if (!C.alive || C.state || C.id === 'p' || me.last[C.id]) return;
    const from = {}; S.bld.forEach(b => { if (b.o === C.id && prevBo[b.id] && prevBo[b.id] !== C.id) from[prevBo[b.id]] = (from[prevBo[b.id]] || 0) + b.lv; });
    const par = Object.keys(from).sort((a, b) => from[b] - from[a])[0];
    if (par && me.stk[par] && par !== 'p') { me.stk[C.id] = Math.min(me.stk[par], 1 - C.family / 100); me.cost[C.id] = 0; logMsg(S, 'fin', `분할: ${S.cos[par].n} 주주로서 ${C.n} 주식(지분 ${(me.stk[C.id] * 100).toFixed(2)}%)을 받았습니다.`); }
  });
  // 사라진 회사: 공장을 가장 많이 받은 회사 주식으로 바꾸고(합병), 없으면 휴지 조각(파산·청산)
  for (const id in me.stk) {
    const C = S.cos[id]; if (C && C.alive) continue;
    const last = me.last[id] || {v: 0};
    const val = me.stk[id] * last.v;
    const to = {}; for (const bid in prevBo) if (prevBo[bid] === id && now[bid] && now[bid] !== id) to[now[bid]] = (to[now[bid]] || 0) + 1;
    let tgt = C && C.merged ? C.merged : Object.keys(to).sort((a, b) => to[b] - to[a])[0];
    const T = tgt && S.cos[tgt];
    if (T && T.alive && !T.state && tgt !== 'p' && T.listed && !(C && C.dead != null && !C.merged && C.collapsed)) {
      const add = Math.min(val / Math.max(1, coVal(S, T)), floatLeft(S, T));
      me.stk[tgt] = (me.stk[tgt] || 0) + add; me.cost[tgt] = (me.cost[tgt] || 0) + (me.cost[id] || 0);
      logMsg(S, 'fin', `합병: ${C ? C.n : id} 주식이 ${T.n} 주식(지분 ${(add * 100).toFixed(2)}%)으로 바뀌었습니다.`);
    } else if (T && tgt === 'p' && founded(S)) {
      me.cash += val; me.inc.cg += val - (me.cost[id] || 0); logMsg(S, 'fin', `${C ? C.n : id} 주식이 합병 대금 ${fmtMoney(val)}(으)로 바뀌었습니다.`);
    } else {
      me.inc.cg -= me.cost[id] || 0;
      logMsg(S, 'warn', `${C ? C.n : id}이(가) 사라져 가진 주식이 휴지 조각이 됐습니다.`);
    }
    delete me.stk[id]; delete me.cost[id];
  }
  me.bo = now;
  me.last = {}; Object.values(S.cos).forEach(C => { if (C.alive && !C.state) me.last[C.id] = {v: coVal(S, C)}; });
}

/* ── 부호 순위 ── */
function richList(S) {
  const out = [{n: mePerson(S).n, co: founded(S) ? S.cos.p.n : '개인 투자자', w: netWorth(S), me: true}];
  Object.values(S.cos).forEach(C => {
    if (!C.ai || C.state || !C.alive || C.dormant || !C.ceo || C.family < 3) return;
    if (/전문 경영인|창업자/.test(C.ceo.n)) return;
    out.push({n: C.ceo.n, co: C.n, w: C.family / 100 * coVal(S, C) - (S.me.stk[C.id] || 0) * 0});
  });
  return out.sort((a, b) => b.w - a.w);
}
function richRank(S) { return richList(S).findIndex(x => x.me) + 1; }

/* ── 사건(대기열) ── */
if (typeof SPECIAL !== 'undefined') {
  SPECIAL.me_heir = {
    title: () => '별세와 상속',
    text: S => `${S.me.person.n}이(가) ${age(S, S.me.person)}세로 세상을 떠났습니다. 누가 재산을 물려받아 뒤를 이을까요?${yearF(S) >= 1916.7 ? ' 연방 상속세가 붙습니다.' : ''}`,
    choices: S => {
      const me = S.me;
      let hs = me.heirs.filter(h => age(S, h) >= 18);
      if (!hs.length) hs = [makePerson(S, surOf(me.person.n), Math.floor(yearF(S)) - 35, false)];
      return hs.map(h => ({t: `${h.n} (${age(S, h)}세, 능력 ${h.ab}/5)`, d: h.tr.map(k => TRAITS[k].n).join(' · '),
        fx: S2 => { estateOnPersonal(S2); me.person = h; me.heirs = makeHeirs(S2, h); me.gen++; logMsg(S2, 'biz', `${h.n}이(가) 재산을 물려받았습니다(${me.gen}대).`); }}));
    }};
}

/* ── 저장 호환: 개인 체계가 없던 저장 ── */
function personMigrate(S) {
  if (S.me) return;
  const P = S.cos.p;
  S.me = newMe(S, {person: P.ceo, heirs: P.heirs, cash: 0, mode: 'company', goal: 'corp'});
  S.me.pcost = Math.max(0, equityOf(S, P)) * P.family / 100;
}
