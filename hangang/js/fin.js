/* 한강의 기적 — 금리·환율·신용 등급·회사채·외화 차입
   - 기업 대출 금리(MACRO.rate)에 신용 등급 가산 금리를 더한다. 등급은 부채 비율·이자 보상 배율·규모·번영도·부도 위험으로 달마다 매긴다.
   - 회사채(1972년 사채 양성화 이후): BBB 이상이면 3년 만기 고정 금리로 발행. 금리가 오를 때 유리하고, 만기에 원금을 한 번에 갚는다.
   - 외화 차입(1966년 차관 시대부터): 미국 금리 + 가산 금리로 싸지만, 원화 가치가 떨어지면(외환 위기 등) 빚이 원화로 불어난다.
   - 실질 환율 지수(1 = 보통, 높을수록 원화 약세)는 수출 수요, 수입 원유 값, 외화 빚의 원화 가치에 영향을 준다.
   금리·환율 계열은 한국은행·미 연준 자료의 대략적인 흐름을 손으로 옮긴 근사값이다. 금액은 모두 2020년 실질 가치. */
const FIN = {
  // 한국은행 기준 금리(1999년 5월 도입 이후, %)
  base: [[1999.4, 4.75], [2000.1, 5.0], [2001.2, 4.0], [2004.6, 3.5], [2004.9, 3.25], [2005.8, 3.75], [2007.7, 5.0], [2008.8, 5.25], [2008.9, 4.0], [2009.1, 2.0], [2010.6, 2.25], [2011.5, 3.25],
    [2012.6, 2.75], [2013.4, 2.5], [2014.6, 2.0], [2015.5, 1.5], [2016.5, 1.25], [2017.9, 1.5], [2018.9, 1.75], [2019.6, 1.25], [2020.2, 0.5], [2021.7, 0.75], [2021.9, 1.0], [2022.5, 2.25], [2022.9, 3.25], [2023.1, 3.5],
    [2024.8, 3.25], [2024.9, 3.0], [2025.1, 2.75], [2025.4, 2.5], [2026, 2.5]],
  // 원/달러 환율(명목, 연평균 근사)
  fx: [[1960, 65], [1964, 214], [1965, 266], [1970, 310], [1974, 405], [1975, 484], [1980, 607], [1981, 681], [1985, 870], [1986, 881], [1988, 731], [1990, 708], [1995, 771], [1996, 805], [1997.8, 900], [1997.95, 1695],
    [1998.1, 1600], [1998.5, 1350], [1999, 1190], [2000, 1131], [2001, 1291], [2002, 1251], [2005, 1024], [2007, 929], [2008.7, 1100], [2008.9, 1400], [2009.2, 1450], [2010, 1156], [2014, 1053], [2016, 1160],
    [2018, 1100], [2020, 1180], [2022, 1292], [2023, 1306], [2024, 1364], [2024.95, 1470], [2025.3, 1450], [2025.6, 1380], [2026, 1400]],
  // 실질 환율 지수(1 = 보통, 높을수록 원화 약세·수출 유리) — 명목 환율에서 물가 차이를 걷어 낸 근사
  rx: [[1960, 0.9], [1963, 0.95], [1964.5, 1.1], [1970, 1.02], [1974, 1.05], [1979, 0.95], [1980, 1.1], [1985, 1.12], [1986, 1.15], [1988, 0.95], [1990, 0.9], [1995, 0.9], [1996, 0.93], [1997.8, 1.0], [1997.95, 1.65],
    [1998.1, 1.55], [1998.5, 1.3], [1999, 1.15], [2000, 1.05], [2001, 1.12], [2002, 1.08], [2005, 0.92], [2007, 0.86], [2008.7, 0.98], [2008.9, 1.2], [2009.2, 1.24], [2010, 1.05], [2014, 0.95], [2016, 1.02],
    [2018, 0.97], [2020, 1.01], [2022, 1.08], [2023, 1.06], [2024, 1.08], [2024.95, 1.16], [2025.3, 1.14], [2025.6, 1.08], [2026, 1.08]],
  // 국제 금리(달러 차입 기준, 명목 %)와 미국 물가 상승률(%)
  us: [[1960, 4], [1965, 4.5], [1970, 8], [1973, 9], [1975, 7], [1979, 12], [1981, 16], [1983, 10], [1985, 8.5], [1989, 9.5], [1993, 3.5], [1995, 6], [1998, 5.5], [2000, 6.5], [2002, 1.8], [2004, 1.5],
    [2006, 5.2], [2007.6, 5.3], [2008.9, 3], [2009, 0.8], [2015, 0.4], [2018, 2.4], [2019, 2.2], [2020.2, 0.4], [2021, 0.2], [2022.5, 2.5], [2023, 5.4], [2024, 5.3], [2025, 4.4], [2026, 3.9]],
  usInfl: [[1960, 1.5], [1965, 1.6], [1970, 5.7], [1973, 6.2], [1974, 11], [1975, 9.1], [1977, 6.5], [1979, 11.3], [1980, 13.5], [1982, 6.1], [1983, 3.2], [1990, 5.4], [1991, 4.2], [1995, 2.8], [2000, 3.4],
    [2002, 1.6], [2008, 3.8], [2009, -0.4], [2011, 3.2], [2015, 0.1], [2018, 2.4], [2020, 1.2], [2021, 4.7], [2022, 8.0], [2023, 4.1], [2024, 2.9], [2026, 2.7]],
  // 한국 국가 위험 가산 금리(외화 차입, %p)
  country: [[1960, 2.5], [1980, 2.0], [1990, 1.0], [1997.8, 1.0], [1997.95, 5.0], [1998.5, 3.5], [1999.5, 1.5], [2002, 0.8], [2008.8, 0.8], [2008.95, 3.0], [2009.5, 1.2], [2012, 0.6], [2026, 0.4]]
};
const RATINGS = ['AAA', 'AA', 'A', 'BBB', 'BB', 'B', 'CCC'];
const R_SPREAD = {AAA: 0, AA: 0.4, A: 1.0, BBB: 1.8, BB: 3.2, B: 5.2, CCC: 8}; // 기업 대출 기준(MACRO.rate)에 더하는 가산 금리
let FXR = 1; // 지금 실질 환율 지수(debtOf에서 쓴다)
function finMacro(S, yf) {
  const N = S.nat;
  let fxAdd = 0; S.mods.forEach(m => { if (m.fx) fxAdd += m.fx; });
  N.rx = Math.max(0.6, kf(FIN.rx, yf) + fxAdd); N.fxNom = kf(FIN.fx, yf) * (1 + fxAdd / Math.max(0.6, kf(FIN.rx, yf)));
  N.base = yf >= 1999.4 ? kf(FIN.base, yf) : null;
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
  if (yearF(S) < 1972) return '1972년 사채 양성화 조치 뒤 회사채 시장이 열립니다';
  if (RATINGS.indexOf(rating(C)) > 3) return '신용 등급 BBB 이상이어야 회사채를 낼 수 있습니다';
  return null;
}
function bondRate(S, C) { return Math.max(0.5, S.nat.rate - 0.8 + R_SPREAD[rating(C)] * 0.9); }
function usdOK(S, C) {
  const yf = yearF(S);
  if (yf < 1966) return '1966년 외자 도입법 이후 차관을 들여올 수 있습니다';
  if (yf < 1993 && C.gov < 40) return '1993년 금융 자유화 전에는 정부 지급 보증이 필요합니다(정부 관계 40 이상)';
  if (yf >= 1993 && RATINGS.indexOf(rating(C)) > 3) return '신용 등급 BBB 이상이어야 해외에서 빌릴 수 있습니다';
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
