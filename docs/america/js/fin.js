/* 자본의 대륙 — 금리·환율·신용 등급·회사채·파운드 차입
   - 기업 대출 금리(MACRO.rate)에 신용 등급 가산 금리를 더한다. 등급은 부채 비율·이자 보상 배율·규모·번영도·부도 위험으로 달마다 매긴다.
   - 회사채: BBB 이상이면 3년 만기 고정 금리로 발행(19세기 철도 채권부터). 금리가 오를 때 유리하고, 만기에 원금을 한 번에 갚는다.
   - 파운드 차입(런던 시장): 19세기 미국 철도·주 정부는 런던에서 돈을 빌렸다. 영국 금리 + 미국 위험 가산 금리로 빌리고,
     달러 값이 떨어지면(남북 전쟁 그린백, 1934년 평가 절하 등) 빚이 달러로 불어난다. 전쟁·자본 통제 기간에는 런던 시장이 닫힌다.
   - 실질 환율 지수(1 = 보통, 높을수록 달러 약세)는 수출 수요, 수입 원료 값, 파운드 빚의 달러 가치에 영향을 준다.
   금리·환율 계열은 연준·영란은행·역사 통계의 대략적인 흐름을 손으로 옮긴 근사값이다. 금액은 모두 2020년 실질 가치.
   (변수 이름 usd·us는 한국판과 같은 코드를 쓰기 위해 남겨 두었고, 미국판에서는 "외화(파운드)"·"영국"을 뜻한다.) */
const FIN = {
  // 정책 금리: 1914년 11월 연준 영업 개시 ~1954년 뉴욕 연은 재할인율, 그 뒤 연방 기금 금리(%)
  base: [[1914.9, 6], [1915, 4], [1917, 3.5], [1919, 4.75], [1920, 7], [1922, 4.5], [1924, 3], [1928, 5], [1929.6, 6], [1930, 3], [1931, 1.5], [1931.8, 3.5], [1932, 2.5], [1933, 2], [1934, 1.5],
    [1937, 1], [1946, 1], [1948, 1.5], [1953, 2], [1955, 2.5], [1957, 3.5], [1958, 1.75], [1960, 3.2], [1962, 2.7], [1966, 5.1], [1969, 8.2], [1971, 4.7], [1973, 8.7], [1974, 10.5], [1975, 5.8], [1977, 5.5],
    [1979, 11.2], [1980.3, 17.6], [1980.6, 9], [1981.1, 19.1], [1981.9, 13], [1982.9, 9.5], [1984.6, 11.6], [1986.9, 5.9], [1989.3, 9.8], [1992.8, 3], [1994, 3], [1995.1, 6], [1998.8, 4.75], [2000.4, 6.5],
    [2001.9, 2], [2003.5, 1], [2004.4, 1], [2006.5, 5.25], [2007.6, 5.25], [2008, 3], [2008.95, 0.125], [2015.95, 0.375], [2018.95, 2.375], [2019.6, 2.125], [2019.9, 1.625], [2020.2, 0.125],
    [2022.2, 0.375], [2022.5, 1.625], [2022.95, 4.375], [2023.6, 5.375], [2024.7, 4.875], [2024.95, 4.375], [2025.7, 4.125], [2025.85, 3.875], [2025.95, 3.625], [2026, 3.625]],
  // 달러/파운드 환율(명목, 근사) — 1879~1914 금 본위 4.87달러, 남북 전쟁 그린백 시기에 급등
  fx: [[1836, 4.8], [1861, 4.86], [1862.5, 6], [1864.5, 10], [1865.3, 7], [1870, 5.8], [1879, 4.87], [1914.6, 4.87], [1915, 4.75], [1919.5, 4.4], [1920.2, 3.4], [1925.3, 4.86], [1931.7, 4.86], [1932, 3.5],
    [1933.3, 3.4], [1934.1, 5.0], [1939, 4.4], [1940, 4.03], [1949.7, 4.03], [1949.75, 2.8], [1967.85, 2.8], [1967.9, 2.4], [1971.6, 2.44], [1972.5, 2.5], [1976.9, 1.7], [1980.9, 2.4], [1985.1, 1.1],
    [1988, 1.8], [1991, 1.77], [1992.7, 1.5], [1995, 1.58], [2000, 1.52], [2001, 1.44], [2004, 1.83], [2007.9, 2.05], [2009, 1.56], [2014.5, 1.7], [2016.4, 1.45], [2016.8, 1.25], [2018, 1.33],
    [2020, 1.28], [2021, 1.37], [2022.75, 1.1], [2023, 1.24], [2024, 1.28], [2025, 1.25], [2025.5, 1.36], [2026, 1.34]],
  // 실질 환율 지수(1 = 보통, 높을수록 달러 약세·수출 유리) — 무역 가중 실질 달러 지수의 대략적인 흐름(근사)
  rx: [[1836, 1], [1861, 1], [1862.5, 1.15], [1864.5, 1.5], [1866, 1.2], [1870, 1.1], [1879, 1], [1914, 1], [1920, 0.95], [1931.5, 0.95], [1931.8, 0.85], [1933.3, 0.95], [1934.1, 1.15], [1940, 1],
    [1946, 0.9], [1950, 1], [1960, 0.95], [1971.6, 0.95], [1973, 1.1], [1979, 1.15], [1980, 1.12], [1985.1, 0.72], [1988, 1], [1995.3, 1.1], [2001.9, 0.85], [2008, 1.15], [2011, 1.18], [2014, 1.08],
    [2015.5, 0.92], [2020, 0.9], [2022.8, 0.8], [2024, 0.85], [2025.5, 0.92], [2026, 0.92]],
  // 런던 금리(영란은행 금리 근사, 명목 %)와 영국 물가 상승률(%)
  us: [[1836, 4], [1847, 5], [1857.85, 10], [1858, 3], [1866.35, 10], [1867, 3], [1873, 6], [1880, 3], [1890, 4], [1900, 4], [1907.85, 7], [1910, 4], [1914.6, 6], [1915, 5], [1920, 7], [1922, 3.5],
    [1925, 5], [1929, 6], [1932, 2], [1951, 2], [1952, 3], [1957, 7], [1961, 7], [1964, 7], [1967, 8], [1973, 13], [1976, 15], [1979, 17], [1982, 10], [1985, 12], [1989, 15], [1992, 7], [1995, 6.5],
    [2000, 6], [2003, 3.75], [2007, 5.75], [2009, 0.5], [2016.6, 0.25], [2018, 0.75], [2020.2, 0.1], [2022, 1], [2023, 5], [2024, 5.25], [2025, 4.5], [2026, 3.75]],
  usInfl: [[1836, 1], [1840, -2], [1847, 5], [1850, -2], [1855, 4], [1860, 0], [1870, 1], [1880, -1], [1890, 0], [1900, 2], [1913, 1], [1915, 15], [1918, 20], [1920, 15], [1921, -10], [1923, -3],
    [1930, -3], [1935, 1], [1940, 15], [1945, 3], [1950, 3], [1952, 9], [1955, 4], [1960, 1], [1965, 4.7], [1970, 6.4], [1975, 24], [1978, 8], [1980, 18], [1983, 4.6], [1990, 9.5], [1993, 1.6], [2000, 0.8],
    [2008, 3.6], [2011, 4.5], [2015, 0], [2018, 2.5], [2020, 0.9], [2021, 2.6], [2022, 9.1], [2023, 7.3], [2024, 2.5], [2026, 3]],
  // 미국 위험 가산 금리(런던 차입, %p) — 1841~43년 주 정부 채무 불이행, 남북 전쟁, 1873·1893년 공황
  country: [[1836, 1.5], [1841, 3], [1845, 2], [1855, 1.5], [1861, 3], [1866, 2], [1873.7, 3], [1879, 1], [1893.5, 2], [1897, 0.8], [1914, 0.5], [1946, 0.3], [2026, 0.2]]
};
const LONDON_SHUT = [[1914.6, 1925.3], [1931.7, 1958.95]]; // 영국 전시·자본 통제로 외국 채권 발행이 막힌 시기(근사)
const RATINGS = ['AAA', 'AA', 'A', 'BBB', 'BB', 'B', 'CCC'];
const R_SPREAD = {AAA: 0, AA: 0.4, A: 1.0, BBB: 1.8, BB: 3.2, B: 5.2, CCC: 8}; // 기업 대출 기준(MACRO.rate)에 더하는 가산 금리
let FXR = 1; // 지금 실질 환율 지수(debtOf에서 쓴다)
function finMacro(S, yf) {
  const N = S.nat;
  let fxAdd = 0; S.mods.forEach(m => { if (m.fx) fxAdd += m.fx; });
  N.rx = Math.max(0.6, kf(FIN.rx, yf) + fxAdd); N.fxNom = kf(FIN.fx, yf) * (1 + fxAdd / Math.max(0.6, kf(FIN.rx, yf)));
  N.base = yf >= 1914.9 ? kf(FIN.base, yf) : null;
  N.us = kf(FIN.us, yf); N.usInfl = kf(FIN.usInfl, yf); N.ctry = kf(FIN.country, yf);
  FXR = N.rx;
}
function usdW(C) { return (C.usd || 0) * FXR; }
function bondSum(C) { let v = 0; (C.bonds || []).forEach(b => { v += b.a; }); return v; }
function rating(C) { return C.rating || 'BBB'; }
// 신용 점수: 부채 비율 · 이자 보상 배율 · 규모 · 번영도 · 부도 위험
function creditScore(S, C) {
  const eq = equityOf(S, C), d = debtOf(C), F = C.f || {};
  const parts = [];
  const dr = eq > 0 ? d / eq : 99;
  const pDR = eq <= 0 ? -3 : dr <= 0.5 ? 4 : dr <= 1 ? 3 : dr <= 2 ? 2 : dr <= 3.5 ? 1 : dr <= 5 ? 0 : -1;
  parts.push(['부채 비율', eq > 0 ? (dr * 100).toFixed(0) + '%' : '자본 잠식', pDR]);
  const ni = F.nomInterest || 0, icr = ni > 0.01 ? (F.op || 0) / ni : 99;
  const pIC = icr >= 8 ? 3 : icr >= 4 ? 2 : icr >= 2 ? 1 : icr >= 1 ? 0 : -1;
  parts.push(['이자 보상 배율', icr >= 99 ? '빚 없음' : icr.toFixed(1) + '배', pIC]);
  const assets = Math.max(1, bookOf(S, C) + Math.max(0, C.cash)), lg = Math.log10(assets);
  const pSz = lg >= 5 ? 2 : lg >= 4 ? 1 : 0;
  parts.push(['규모(자산)', fmtMoney(assets), pSz]);
  const pPr = C.prosper >= 70 ? 1 : C.prosper < 25 ? -1 : 0;
  parts.push(['번영도', Math.round(C.prosper), pPr]);
  const pDs = C.distress > 0 ? -2 : 0;
  if (pDs) parts.push(['현금 부족', C.distress + '달', pDs]);
  const sc = pDR + pIC + pSz + pPr + pDs;
  return {sc, parts};
}
function ratingOf(sc) { return sc >= 9 ? 'AAA' : sc >= 7 ? 'AA' : sc >= 5 ? 'A' : sc >= 3 ? 'BBB' : sc >= 1 ? 'BB' : sc >= -1 ? 'B' : 'CCC'; }
function bondOK(S, C) {
  if (RATINGS.indexOf(rating(C)) > 3) return '신용 등급 BBB 이상이어야 회사채를 낼 수 있습니다';
  return null;
}
function bondRate(S, C) { return Math.max(0.5, S.nat.rate - 0.8 + R_SPREAD[rating(C)] * 0.9); }
function usdOK(S, C) {
  const yf = yearF(S);
  if (LONDON_SHUT.some(([a, b]) => yf >= a && yf < b)) return '전쟁·자본 통제로 런던 시장이 외국 채권 발행을 막고 있습니다';
  if (yf < 1909 && C.prosper < 40) return '런던 투자 은행의 신뢰가 필요합니다(번영도 40 이상)';
  if (yf >= 1909 && RATINGS.indexOf(rating(C)) > 3) return '신용 등급 BBB 이상이어야 런던에서 빌릴 수 있습니다';
  return null;
}
function usdRate(S, C) { return S.nat.us + S.nat.ctry + 0.8 + R_SPREAD[rating(C)] * 0.6; }
function issueBond(S, C, amt) {
  const why = bondOK(S, C); if (why) return 0;
  const room = creditLimit(S, C) * 1.25 - debtOf(C);
  amt = Math.min(amt, room); if (amt <= 1) return 0;
  (C.bonds = C.bonds || []).push({a: amt, r: +bondRate(S, C).toFixed(2), due: S.t + 36, t0: S.t});
  C.cash += amt;
  return amt;
}
function borrowUSD(S, C, amt) {
  if (usdOK(S, C)) return 0;
  const room = creditLimit(S, C) - debtOf(C);
  amt = Math.min(amt, room, Math.max(0, equityOf(S, C)) * 0.8 + 20 - usdW(C)); if (amt <= 1) return 0;
  C.usdR = ((C.usdR || usdRate(S, C)) * usdW(C) + usdRate(S, C) * amt) / Math.max(1e-9, usdW(C) + amt);
  C.usd = (C.usd || 0) + amt / FXR; C.cash += amt;
  return amt;
}
function repayUSD(S, C, amt) {
  amt = Math.min(amt, Math.max(0, C.cash), usdW(C)); if (amt <= 0) return 0;
  C.usd -= amt / FXR; if (C.usd < 1e-6) C.usd = 0;
  C.cash -= amt; return amt;
}
// 달마다(companyMonth 이자 계산 안에서): 외화·회사채 이자(실질)와 만기 상환
function finInterest(S, C) {
  const N = S.nat; let interest = 0, nom = 0;
  if (C.usd > 0) {
    if (C.usdR == null) C.usdR = usdRate(S, C);
    C.usdR += (usdRate(S, C) - C.usdR) * 0.05; // 변동 금리: 몇 해에 걸쳐 시장 금리를 따라간다
    const real = C.usdR - N.usInfl, w = usdW(C);
    if (real >= 0) interest += w * real / 1200; else C.usd *= 1 + real / 1200;
    nom += w * C.usdR / 1200;
  }
  (C.bonds || []).forEach(b => {
    const real = b.r - N.infl;
    if (real >= 0) interest += b.a * real / 1200; else b.a *= 1 + real / 1200;
    nom += b.a * b.r / 1200;
  });
  return {interest, nom};
}
function finMonth(S) {
  for (const id in S.cos) {
    const C = S.cos[id];
    if (!C.alive || C.state || C.dormant) continue;
    // 신용 등급: 점수의 이동 평균으로 매기고, 바뀌면 알린다
    const {sc} = creditScore(S, C);
    C.csc = C.csc == null ? sc : C.csc + (sc - C.csc) * 0.15;
    const r = ratingOf(C.csc), old = C.rating;
    C.rating = r;
    if (!C.ai && old && old !== r) {
      const up = RATINGS.indexOf(r) < RATINGS.indexOf(old);
      logMsg(S, up ? 'biz' : 'warn', `신용 등급 ${up ? '상향' : '하향'}: ${old} → ${r} (대출 가산 금리 ${R_SPREAD[r].toFixed(1)}%p)`);
      if (!up && RATINGS.indexOf(r) >= 4) C.opinion -= 1;
    }
    // 회사채 만기
    if (C.bonds && C.bonds.length) {
      C.bonds = C.bonds.filter(b => {
        if (b.due > S.t) return true;
        C.cash -= b.a;
        if (!C.ai) logMsg(S, 'biz', `회사채 만기 상환 ${fmtMoney(b.a)} (${b.r.toFixed(1)}%, ${dateStr(b.t0)} 발행)`, 1);
        if (C.cash < 0) borrow(S, C, -C.cash * 1.02);
        return false;
      });
    }
  }
  if (S.t % 3 === 0) {
    const N = S.nat;
    (S.finH = S.finH || []).push({t: S.t, r: +N.rate.toFixed(2), b: N.base, us: +N.us.toFixed(2), rx: +N.rx.toFixed(3), fx: Math.round(N.fxNom)});
    if (S.finH.length > 300) S.finH.shift();
  }
}
