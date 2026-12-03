/* 자본의 대륙 — 인구 팝(계층) 시스템
   주(51곳)마다 인구를 유소년 · 비경제활동 · 실업자 · 농민 · 자영업자 · 중소기업 등 기타 임금 노동자 ·
   이 게임 기업의 노동자(단순 노무 · 숙련 기능 · 사무 · 전문 기술)로 나눈다.
   - 기업 노동자는 직종별 노동 시장(주 일손 = 인구 × 기업 부문 비중 × 직종 구성)에서 뽑는다.
     직종마다 공급이 모자라면 그 직종을 많이 쓰는 업종의 가동 인원이 줄고 임금이 오른다.
   - 숙련 기능·전문 기술 인력은 수요가 많은 주에서 몇 해에 걸쳐 길러지고(양성·이주), 수요가 없으면 서서히 줄어든다.
   - 실업률 = 전국 실제 추이(근사) × 주별 고용 사정 + 감원 충격. 실업이 높은 주에서는 사람이 빠져나가고,
     일자리가 많은 주로 사람이 모인다(역사적 인구 추이에 더해지는 ±15% 이내의 이동).
   - 전국 실업률은 소비재 내수, 노사 분규 빈도, 임금 상승 압력에 영향을 준다.
   계열 수치는 센서스·노동 통계국 자료와 역사 추정치(1890년 이전 실업률은 추정 폭이 크다)의 대략적인 흐름을 손으로 옮긴 근사값이다(연도 사이는 선형 보간). */
const POPS = {
  a15: [[1836, 0.58], [1850, 0.59], [1880, 0.62], [1900, 0.655], [1920, 0.68], [1940, 0.75], [1960, 0.69], [1970, 0.715], [1980, 0.775], [1990, 0.785], [2000, 0.79], [2010, 0.8], [2020, 0.815], [2026, 0.825]], // 15세 이상 비율
  lfpr: [[1836, 0.5], [1880, 0.52], [1900, 0.55], [1930, 0.56], [1950, 0.59], [1960, 0.594], [1970, 0.604], [1980, 0.638], [1990, 0.665], [2000, 0.671], [2010, 0.647], [2015, 0.627], [2020, 0.617], [2024, 0.626], [2026, 0.624]], // 경제활동 참가율
  u: [[1836, 3], [1837.5, 8], [1840, 8], [1845, 4], [1850, 4], [1857.8, 8], [1860, 5], [1865, 3], [1869, 5], [1873.8, 8], [1876, 12], [1879, 6], [1882, 4], [1885, 7], [1890, 4], [1893.5, 12], [1894, 15],
    [1896, 13], [1899, 6.5], [1900, 5], [1906, 2], [1908, 8], [1910, 6], [1914, 8], [1918, 1.4], [1920, 5.2], [1921, 11.7], [1923, 2.4], [1929, 3.2], [1930, 8.7], [1931, 15.9], [1932, 23.6], [1933, 24.9],
    [1935, 20], [1937, 14.3], [1938, 19], [1940, 14.6], [1942, 4.7], [1944, 1.2], [1946, 3.9], [1949, 5.9], [1953, 2.9], [1958, 6.8], [1961, 6.7], [1966, 3.8], [1969, 3.5], [1971, 5.9], [1975, 8.5],
    [1979, 5.8], [1982, 9.7], [1983, 9.6], [1989, 5.3], [1992, 7.5], [2000, 4.0], [2003, 6.0], [2007, 4.6], [2009.8, 10], [2010, 9.6], [2015, 5.3], [2019, 3.7], [2020.2, 3.7], [2020.3, 14.7],
    [2020.9, 6.7], [2021, 5.4], [2022, 3.6], [2023, 3.6], [2024, 4.0], [2025, 4.2], [2026, 4.4]],
  farm: [[1836, 0.7], [1850, 0.64], [1870, 0.53], [1880, 0.51], [1900, 0.4], [1910, 0.31], [1920, 0.27], [1930, 0.22], [1940, 0.17], [1950, 0.12], [1960, 0.083], [1970, 0.046], [1980, 0.034], [1990, 0.026], [2000, 0.019], [2010, 0.016], [2020, 0.013], [2026, 0.013]], // 취업자 중 농림어업
  selfNF: [[1836, 0.3], [1880, 0.25], [1900, 0.2], [1950, 0.12], [1970, 0.08], [1990, 0.08], [2010, 0.07], [2020, 0.065], [2026, 0.065]], // 비농 취업자 중 자영업·무급 가족
  farmInc: [[1836, 0.7], [1900, 0.6], [1930, 0.4], [1940, 0.45], [1950, 0.6], [1970, 0.75], [2000, 1.0], [2026, 1.05]], // 농가 소득 ÷ 평균 임금(근사)
  selfInc: [[1836, 1.0], [2026, 1.0]]
};
// 기업 부문 직종: 단순 노무 · 숙련 기능 · 사무·판매 · 전문·기술
const OCC = [
  {id: 'lab', n: '단순 노무', c: '#8ea0b4', sh: [[1836, 0.68], [1880, 0.62], [1920, 0.55], [1950, 0.45], [1975, 0.36], [2000, 0.24], [2026, 0.18]], prem: [[1836, 0.85], [2026, 0.85]]},
  {id: 'mach', n: '숙련 기능', c: '#e0a33a', sh: [[1836, 0.18], [1880, 0.22], [1920, 0.24], [1950, 0.27], [1975, 0.25], [2000, 0.2], [2026, 0.18]], prem: [[1836, 1.2], [1950, 1.1], [2026, 1.05]]},
  {id: 'cler', n: '사무·판매', c: '#5aa9e6', sh: [[1836, 0.1], [1880, 0.12], [1920, 0.16], [1950, 0.21], [1975, 0.27], [2000, 0.32], [2026, 0.32]], prem: [[1836, 1.15], [1950, 1.05], [2026, 1.0]]},
  {id: 'eng', n: '전문·기술', c: '#b48cf0', sh: [[1836, 0.04], [1880, 0.04], [1920, 0.05], [1950, 0.07], [1975, 0.12], [2000, 0.24], [2026, 0.32]], prem: [[1836, 2.0], [1950, 1.6], [1980, 1.5], [2026, 1.7]]}
];
const OIDS = OCC.map(o => o.id);
// 업종 성격별 직종 구성(근사)
const MIX = {
  raw: {lab: 0.70, mach: 0.20, cler: 0.07, eng: 0.03},
  light: {lab: 0.72, mach: 0.14, cler: 0.10, eng: 0.04},
  heavy: {lab: 0.48, mach: 0.32, cler: 0.10, eng: 0.10},
  high: {lab: 0.30, mach: 0.25, cler: 0.15, eng: 0.30},
  srv: {lab: 0.22, mach: 0.08, cler: 0.55, eng: 0.15}
};
const CATS = Object.keys(MIX);
// 계층(화면 표시 순서)
const STRATA = [
  ['eng', '전문·기술', '#b48cf0'], ['cler', '사무·판매', '#5aa9e6'], ['mach', '숙련 기능', '#e0a33a'], ['lab', '단순 노무', '#8ea0b4'],
  ['smb', '중소기업·기타 임금', '#4fb59a'], ['self', '자영업', '#d98a6a'], ['farm', '농민', '#7fb04f'],
  ['unemp', '실업자', '#e05a5a'], ['inact', '비경제활동', '#4a5666'], ['kid', '15세 미만', '#323c48']
];
// 주의 농촌 정도: 도시권 인구 비중 × 그 안의 농촌 카운티(1)·소도시(0.5)·도심(0.05) 비중
const ZRUR = {};
(function () {
  ZIDS.forEach(z => { ZRUR[z] = 0; });
  UIDS.forEach(u => {
    let r = 0; (UD[u] || []).forEach(d => { r += DSH[d] * ({면: 1, 읍: 0.5, 동: 0.05})[DG[d].k]; });
    ZRUR[U[u].z] += SH25[u] * r;
  });
})();
// 주 성격(그 해의 도시화 단계)에 따른 직종 구성 보정
function zoneOccShare(z, yf) {
  const ty = zoneU(z, yf);
  const adj = ty === 'm' ? {lab: 0.85, mach: 0.8, cler: 1.2, eng: 1.6} : ty === 'r' ? {lab: 1.15, mach: 1.0, cler: 0.8, eng: 0.5} : {lab: 1, mach: 1.1, cler: 1, eng: 0.9};
  const o = {}; let s = 0;
  OCC.forEach(c => { o[c.id] = kf(c.sh, yf) * adj[c.id]; s += o[c.id]; });
  OCC.forEach(c => { o[c.id] /= s; });
  return o;
}
function occPrem(yf) { const o = {}; OCC.forEach(c => { o[c.id] = kf(c.prem, yf); }); return o; }

/* 주 인구: 역사적 추이 × 이동 배율(합은 전국 인구에 맞춘다) */
let ZPM = null;
function zonePopsS(S, yf) {
  const base = regionPops(yf);
  const m = S && S.pmul; if (!m) return base;
  let a = 0, b = 0; const o = {};
  ZIDS.forEach(z => { a += base[z]; o[z] = base[z] * (m[z] || 1); b += o[z]; });
  ZIDS.forEach(z => { o[z] *= a / b; });
  return o;
}
function zonePopNow(yf) { return ZPM ? zonePopsS({pmul: ZPM}, yf) : null; }

/* 직종별 노동 시장(생산 직전, 달마다): 가동 인원(staff)과 임금 배율(wm)을 업종 성격별로 정한다 */
function popLabor(S, yf) {
  const prem = occPrem(yf);
  const dem = {}; ZIDS.forEach(z => { const o = {}; OIDS.forEach(k => { o[k] = 0; }); dem[z] = o; });
  S.bld.forEach(b => {
    if (b.lv <= 0 || isOv(b.r)) return;
    const pm = BT[b.t].pm[b.pm];
    const C = S.cos[b.o]; let wk = 1; if (C && !C.state) spmOpts(S, C, b.t).forEach(o => { if (o.wk) wk *= o.wk; });
    const w = b.lv * workersPer(pm, yf) * (0.4 + 0.6 * b.u) * wk, mx = MIX[GD[BT[b.t].g].c] || MIX.light;
    const d = dem[DG[b.r].z];
    for (const k in mx) d[k] += w * mx[k];
  });
  const uNat = (S.nat.unemp != null ? S.nat.unemp : kf(POPS.u, yf) / 100), u0 = kf(POPS.u, yf) / 100;
  ZIDS.forEach(z => {
    const R = S.reg[z];
    if (!R.sk) R.sk = {lab: 1, mach: 1, cler: 1, eng: 1};
    const sh = zoneOccShare(z, yf);
    const pool = {}, fill = {}, tight = {};
    let empT = 0;
    OIDS.forEach(k => {
      pool[k] = Math.max(1, R.lab * sh[k] * R.sk[k]);
      const d = dem[z][k], r = d / pool[k];
      fill[k] = r > 1 ? 1 / r : 1;
      tight[k] = 1 + 0.6 * clamp(r - 0.75, 0, 1);
      empT += d;
    });
    const uz = R.unemp != null ? R.unemp : uNat;
    const uw = clamp(1 - 2 * (uz - u0), 0.92, 1.04);
    const base = regionWageMul(z, yf) * uw;
    R.pool = pool; R.dem = dem[z]; R.fill = fill; R.tight = tight; R.emp = empT;
    R.staffC = {}; R.wmC = {};
    CATS.forEach(c => {
      const mx = MIX[c]; let st = 0, a = 0, bq = 0;
      for (const k in mx) { st += mx[k] * fill[k]; a += mx[k] * prem[k] * tight[k]; bq += mx[k] * prem[k]; }
      R.staffC[c] = st; R.wmC[c] = base * a / bq;
    });
    // 예전 값(주 전체 평균)도 남긴다
    let wa = 0, ws = 0; OIDS.forEach(k => { wa += sh[k] * prem[k] * tight[k]; ws += sh[k] * prem[k]; });
    R.wm = base * wa / ws;
    R.staff = R.staffC.light;
    // 직종 임금(원/월, 실질)
    R.wage = {}; OIDS.forEach(k => { R.wage[k] = S.nat.wage * base * prem[k] * tight[k]; });
  });
}
function zStaff(S, r, t) { const R = S.reg[DG[r].z]; return R.staffC ? R.staffC[GD[BT[t].g].c] : R.staff; }
function zWm(S, r, t) { const R = S.reg[DG[r].z]; return R.wmC ? R.wmC[GD[BT[t].g].c] : R.wm; }

/* 달마다: 실업률 · 계층 · 이동 · 기업에 미치는 영향 */
function popMonth(S) {
  const yf = yearF(S);
  const u0 = kf(POPS.u, yf) / 100, a15 = kf(POPS.a15, yf), lf = kf(POPS.lfpr, yf);
  if (!S.pmul) { S.pmul = {}; ZIDS.forEach(z => { S.pmul[z] = 1; }); }
  let eS = 0, lS = 0;
  ZIDS.forEach(z => { eS += S.reg[z].emp || 0; lS += S.reg[z].lab || 0; });
  const rNat = eS / Math.max(1, lS);
  let modU = 0; S.mods.forEach(m => { if (m.unemp) modU += m.unemp; });
  const raw = {}, LF = {}; let rw = 0, lw = 0;
  ZIDS.forEach(z => {
    const R = S.reg[z];
    const rel = (R.emp || 0) / Math.max(1, R.lab) / Math.max(0.01, rNat);
    raw[z] = clamp(1.35 - 0.35 * rel, 0.55, 1.6);
    LF[z] = R.pop * 1e4 * a15 * lf;
    rw += raw[z] * LF[z]; lw += LF[z];
    // 감원 충격: 일자리가 크게 줄면 실업이 튀고 몇 달에 걸쳐 흡수된다
    const prev = R.emp0 == null ? R.emp : R.emp0, drop = prev - (R.emp || 0);
    R.shock = (R.shock || 0) * 0.92;
    if (drop > 0.002 * LF[z]) R.shock += (drop - 0.002 * LF[z]) / LF[z] * 0.5;
    else if (drop < 0) R.shock = Math.max(0, R.shock + drop / LF[z] * 0.5);
    R.shock = Math.min(R.shock, 0.15);
    R.emp0 = R.emp || 0;
  });
  const avg = rw / Math.max(1, lw);
  let uS = 0;
  const farmNat = kf(POPS.farm, yf), selfNF = kf(POPS.selfNF, yf);
  let rurW = 0, eW = 0;
  ZIDS.forEach(z => { const e = LF[z] * (1 - u0); rurW += ZRUR[z] * e; eW += e; });
  const rurAvg = rurW / Math.max(1, eW);
  const nat = {}; STRATA.forEach(s => { nat[s[0]] = 0; });
  ZIDS.forEach(z => {
    const R = S.reg[z];
    R.unemp = clamp(u0 * raw[z] / avg + R.shock + modU, 0.005, 0.35);
    uS += R.unemp * LF[z];
    // 계층
    const N = R.pop * 1e4, ad = N * a15, L = LF[z], un = L * R.unemp, E = L - un;
    const farm = E * clamp(farmNat * ZRUR[z] / Math.max(0.01, rurAvg), 0, 0.9);
    const corpD = R.dem ? R.dem : {lab: 0, mach: 0, cler: 0, eng: 0};
    let corp = 0; const co = {};
    OIDS.forEach(k => { co[k] = corpD[k] * (R.fill ? R.fill[k] : 1); corp += co[k]; });
    const cap = Math.max(0, (E - farm) * 0.95), sc = corp > cap ? cap / corp : 1;
    OIDS.forEach(k => { co[k] *= sc; }); corp *= sc;
    const rest = Math.max(0, E - farm - corp), self = Math.min(rest, (E - farm) * selfNF);
    const st = {kid: N - ad, inact: ad - L, unemp: un, farm, self, smb: rest - self, lab: co.lab, mach: co.mach, cler: co.cler, eng: co.eng};
    R.st = st;
    for (const k in st) nat[k] += st[k];
    // 인력 양성과 유입: 수요가 공급의 80%를 넘으면 늘고(숙련·전문 최대 3배, 단순 노무 1.6배), 40%에 못 미치면 줄어든다
    if (R.pool && R.sk) OIDS.forEach(k => {
      const r = (R.dem[k] || 0) / Math.max(1, R.pool[k]), cap = k === 'lab' ? 1.6 : 3, sp = k === 'lab' ? 0.006 : 0.015;
      if (r > 0.8) R.sk[k] = Math.min(cap, R.sk[k] * (1 + sp * Math.min(2, r - 0.8 + 0.3)));
      else if (r < 0.4 && R.sk[k] > 1) R.sk[k] = Math.max(1, R.sk[k] * 0.996);
    });
  });
  const uNat = uS / Math.max(1, lw);
  S.nat.unemp = uNat; S.nat.u0 = u0; S.nat.st = nat;
  S.nat.dMul = clamp(1 - 1.5 * (uNat - u0), 0.9, 1.03); // 소비재 내수
  // 이동: 일자리가 많고 임금이 높은 주으로(역사적 추이에 대한 편차, ±15%)
  let wmA = 0; ZIDS.forEach(z => { wmA += (S.reg[z].wm || 1) * LF[z]; }); wmA /= Math.max(1, lw);
  ZIDS.forEach(z => {
    const R = S.reg[z]; let m = S.pmul[z] || 1;
    m += 0.0012 * (uNat - R.unemp) / Math.max(0.01, uNat) + 0.0006 * ((R.wm || 1) / wmA - 1) + (1 - m) * 0.008;
    S.pmul[z] = clamp(m, 0.85, 1.15);
  });
  ZPM = S.pmul;
  // 기록(분기마다)
  if (S.t % 3 === 0) { (S.popH = S.popH || []).push({t: S.t, u: +uNat.toFixed(4), f: +(nat.farm / Math.max(1, nat.farm + nat.self + nat.smb + nat.lab + nat.mach + nat.cler + nat.eng)).toFixed(3)}); if (S.popH.length > 300) S.popH.shift(); }
  popPlayer(S, yf);
}
// 플레이어의 고용: 큰 감원은 여론·노사 관계를 깎고, 실업이 높은 주의 대규모 채용은 정부 관계를 높인다
function popPlayer(S, yf) {
  const P = S.cos.p; if (!P || !P.alive) return;
  const byZ = {}; let tot = 0;
  S.bld.forEach(b => { if (b.o === 'p' && b.lv > 0 && !isOv(b.r)) { const z = DG[b.r].z; byZ[z] = (byZ[z] || 0) + (b.workers || 0); tot += b.workers || 0; } });
  const prev = P.wk0 == null ? tot : P.wk0, prevZ = P.wkZ || {};
  P.wk0 = tot; P.wkZ = byZ;
  const d = tot - prev;
  if (d < -Math.max(1500, prev * 0.08)) {
    const hit = clamp(-d / 4000, 0.5, 4);
    P.opinion -= hit; P.labor -= hit * 0.6;
    if (!P.lastLay || S.t - P.lastLay >= 6) { logMsg(S, 'biz', `감원: 우리 회사 고용이 한 달 새 ${Math.round(-d).toLocaleString()}명 줄었습니다 — 여론 −${hit.toFixed(1)}, 노사 관계 −${(hit * 0.6).toFixed(1)}`); P.lastLay = S.t; }
  }
  let good = 0;
  for (const z in byZ) { const g = byZ[z] - (prevZ[z] || 0); if (g > 300 && S.reg[z].unemp > S.nat.u0 * 1.3) good += g; }
  if (good > 0) P.gov = Math.min(100, P.gov + Math.min(1.5, good / 6000));
}
// 노사 분규 빈도 배율: 실업이 낮을수록(일손이 귀할수록) 노조 힘이 세다
function strikeMul(S) { return clamp(1 + 12 * (0.035 - (S.nat.unemp != null ? S.nat.unemp : 0.035)), 0.5, 1.6); }
// 플레이어 노동자 직종 구성
function playerOcc(S) {
  const o = {}; OIDS.forEach(k => { o[k] = 0; });
  S.bld.forEach(b => { if (b.o !== 'p' || !b.workers) return; const mx = MIX[GD[BT[b.t].g].c] || MIX.light; for (const k in mx) o[k] += b.workers * mx[k]; });
  return o;
}
