'use strict';
/* 조선 가문기 — 농사·소작·조세·개간(하루 단위 날씨와 농사 달력)
   수치는 게임용 근사다. 1석 = 15두, 1마지기 ≈ 논 200평. 결부제의 1결 면적은 땅 등급(1~6등)에 따라 다르다. */

const DAYS_IN_MONTH = 30; // 음력 한 달을 30일로 근사
// 도별 논 비율·땅 등급(전분 6등의 근사)
const NON_SHARE = {gg: 0.55, cc: 0.6, jl: 0.7, gs: 0.6, gw: 0.3, hh: 0.45, pa: 0.35, hg: 0.2};
const LAND_GRADE = {gg: 4, cc: 3, jl: 3, gs: 3, gw: 5, hh: 4, pa: 5, hg: 6};
const majPerGyeol = z => 14 + (LAND_GRADE[z] - 1) * 8.2; // 1등전 1결 ≈ 14마지기 … 6등전 ≈ 55마지기
const DU = 1 / 15; // 1두 = 1/15석

/* ── 경작 방식 ── */
const FARM_MODES = {
  byeong: {n: '병작(타조)', d: '수확을 소작인과 나눈다(소작료율). 풍흉의 위험을 함께 진다.'},
  doji: {n: '도지(정액 소작)', d: '해마다 정해진 양을 받는다. 흉년이면 소작인이 고통받는다. 17세기 이후 퍼졌다.', y0: 1650},
  jik: {n: '직영(작개)', d: '노비·머슴을 부려 직접 짓는다. 소출을 다 갖지만 일꾼 품삯과 관리가 든다. 본가에서 멀면 효율이 떨어진다.'}
};
/* ── 밭 작물 ── v: 잡곡 대비 값, vol: 값 변동, lab: 일손 */
const CROPS = {
  grain: {n: '잡곡·콩', y0: 1394, v: 1, vol: 0.1, lab: 1, d: '보리·조·콩. 무난하다'},
  cotton: {n: '목화', y0: 1394, v: 1.35, vol: 0.2, lab: 1.2, d: '무명의 원료. 남부에서 잘 된다', dos: ['gg', 'cc', 'jl', 'gs', 'hh']},
  tobacco: {n: '담배', y0: 1620, v: 1.9, vol: 0.3, lab: 1.5, d: '17세기 초 들어와 크게 퍼진 상품 작물'},
  veg: {n: '채소(근교 농업)', y0: 1700, v: 1.7, vol: 0.2, lab: 1.4, d: '도성 가까운 고을에서만 값이 난다', near: 1},
  ginseng: {n: '인삼(가삼 재배)', y0: 1720, v: 3.0, vol: 0.4, lab: 2, d: '18세기 개성 일대에서 재배가 퍼졌다. 실패 위험이 크다', dos: ['gg', 'hh', 'cc']}
};
/* ── 개간 ── cost: 마지기당 석, days: 걸리는 날, f: 처음 지력 */
const RECLAIM = {
  jinjeon: {n: '진전 복구', d: '버려진 묵은 땅을 되살린다. 전란 뒤(1593~1680)나 흉년 든 도에서만, 한 번에 30마지기까지', cost: 3.5, days: 150, f: 0.85, max: 30},
  gaegan: {n: '황무지 개간', d: '풀숲과 자갈밭을 일군다', cost: 6, days: 540, f: 0.7},
  hwajeon: {n: '화전(산전)', d: '산비탈을 불태워 밭을 만든다. 소출이 낮다(강원·함경·평안·황해)', cost: 2.5, days: 120, f: 0.45, dos: ['gw', 'hg', 'pa', 'hh']},
  ganchok: {n: '간척', d: '바닷가 갯벌에 둑을 쌓아 논을 만든다. 처음엔 소금기가 많다(서·남해안 도)', cost: 10, days: 1080, f: 0.4, dos: ['jl', 'cc', 'gg', 'hh', 'pa', 'gs'], min: 50}
};
const CREW = {few: {n: '일꾼 적게', sp: 0.6, c: 0.85}, norm: {n: '보통', sp: 1, c: 1}, many: {n: '일꾼 많이', sp: 1.7, c: 1.3}};
const POND_N = ['없음', '보', '저수지', '수리 조합'];

/* ── 상태 ── */
function farmInit(S) {
  const E = S.est;
  E.fm = E.fm || {};
  Object.keys(E.land).forEach(r => fmOf(S, r));
  S.crop = S.crop || {};
  Object.keys(DO_INFO).forEach(z => { if (!S.crop[z]) S.crop[z] = {cond: 1, dry: 0, ev: 0}; });
  S.cpx = S.cpx || {};
  Object.keys(CROPS).forEach(k => { if (S.cpx[k] == null) S.cpx[k] = 1; });
  E.hwan = E.hwan || 0;
  E.taxLog = E.taxLog || null;
  if (!Array.isArray(E.reclaim)) E.reclaim = [];
  if (S.d == null) S.d = 1;
  if (typeof bldInit === 'function') bldInit(S);
}
function fmOf(S, r) {
  const E = S.est; E.fm = E.fm || {};
  if (!E.fm[r]) E.fm[r] = {mode: 'byeong', rent: E.rate || 0.5, crop: 'grain', ian: 0, maeum: 0, hide: 0, fert: 1, manure: 0, mood: E.mood || 60};
  return E.fm[r];
}
const distSeat = (S, r) => DG[r] && DG[S.fam.seat] ? Math.hypot(DG[r].lx - DG[S.fam.seat].lx, DG[r].ly - DG[S.fam.seat].ly) : 0;
const nearCapital = r => DG[r] && DG[CAPITAL] && Math.hypot(DG[r].lx - DG[CAPITAL].lx, DG[r].ly - DG[CAPITAL].ly) < 60;
const ianOk = (S, r) => yearF(S) >= (['cc', 'jl', 'gs'].includes(doOf(r)) ? 1600 : 1700);
const iboOk = (S, r) => ['cc', 'jl', 'gs'].includes(doOf(r)); // 벼-보리 그루갈이(이모작)
function cropOk(S, r, k) {
  const C = CROPS[k], y = yearF(S);
  if (y < C.y0) return `${C.y0}년 이후`;
  if (C.dos && !C.dos.includes(doOf(r))) return '이 도에서는 안 된다';
  if (C.near && !nearCapital(r)) return '도성 가까운 고을만';
  return '';
}
// 부재지주 손실: 본가에서 멀면 마름이 없을 때 소작료가 샌다
function leakOf(S, r) { const d = distSeat(S, r), f = fmOf(S, r); return f.maeum ? Math.min(0.08, d / 2500) : Math.min(0.35, d / 450); }
function eraMul(S) { return lerpKeys([[1394, 0.85], [1450, 1], [1592, 1], [1600, 0.7], [1650, 0.9], [1750, 0.95], [1850, 0.92], [1920, 1.05], [1945, 1]], yearF(S)); }
// 그 고을의 올해 작황(날씨 + 수리 + 이앙의 가뭄 민감도)
function condOf(S, r) {
  const f = fmOf(S, r), z = doOf(r), c0 = S.crop[z] ? S.crop[z].cond : 1;
  let c = 1 - (1 - c0) * (1 - 0.25 * (S.est.pond[r] || 0));
  if (f.ian) c = 1 - (1 - c) * 1.3;
  if (typeof bldFam === 'function') c = 1 - (1 - c) * bldFam(S);
  return clamp(c, 0.1, 1.15);
}
// 한 고을의 한 해 소출(석): 논과 밭
function grossOf(S, r, cond) {
  const n = S.est.land[r] || 0; if (!n) return {non: 0, bat: 0, g: 0};
  const f = fmOf(S, r), z = doOf(r), D = DO_INFO[z];
  const c = cond == null ? condOf(S, r) : cond;
  let m = c * eraMul(S) * f.fert * (1 + 0.06 * (S.est.pond[r] || 0));
  if (S.war && S.war.dos.includes(z)) m *= 1 - S.war.sev;
  const B = typeof bldYield === 'function' ? bldYield(S, r) : {mul: 1, bat: 1};
  const non = n * NON_SHARE[z] * D.yld * m * B.mul * (f.ian ? 1.25 : 1);
  const C = CROPS[cropOk(S, r, f.crop) ? 'grain' : f.crop];
  const bat = n * (1 - NON_SHARE[z]) * D.yld * 0.75 * m * B.mul * B.bat * C.v * (S.cpx[f.crop] || 1);
  return {non, bat, g: non + bat};
}
// 직영 일손: 노비 1명이 6마지기, 모자라면 머슴을 산다(석/년)
function laborNeed(S) { let w = 0; for (const r in S.est.land) { const f = fmOf(S, r); if (f.mode === 'jik') w += S.est.land[r] / 6 * (CROPS[f.crop] ? (1 - NON_SHARE[doOf(r)]) * (CROPS[f.crop].lab - 1) + 1 : 1); } return w; }
const wageMeoseum = S => lerpKeys([[1394, 2.5], [1700, 3], [1850, 3.5], [1910, 4], [1950, 4.5]], yearF(S));
function laborCost(S) { const need = laborNeed(S), free = (S.flags.nobiFree ? 0 : S.est.nobi) + (typeof bldLabor === 'function' ? bldLabor(S) : 0); return Math.max(0, need - free) * wageMeoseum(S); }

/* ── 땅 한 곳의 한 해 예상(화면·수확 공용) ── */
function plotYear(S, r, cond) {
  const n = S.est.land[r] || 0, f = fmOf(S, r), G = grossOf(S, r, cond);
  const H0 = head(S), stew = H0 ? statOf(S, H0, 'jeong') : 8;
  const leak = f.mode === 'jik' ? 0 : leakOf(S, r) * (typeof bldLeakMul === 'function' ? bldLeakMul(S, r) : 1);
  let inc = 0, ten = 0;
  if (f.mode === 'byeong') { inc = G.g * f.rent; ten = G.g - inc; }
  else if (f.mode === 'doji') { const fix = n * DO_INFO[doOf(r)].yld * eraMul(S) * f.fert * 0.42; inc = Math.min(G.g * 0.9, fix); ten = G.g - inc; }
  else { const eff = (0.8 + stew * 0.02) * Math.max(0.45, 1 - distSeat(S, r) / 280); inc = G.g * eff; }
  inc *= (1 - leak) * (typeof bldIncMul === 'function' ? bldIncMul(S, r) : 1);
  if (f.maeum && f.mode !== 'jik') inc *= 0.94; // 마름 몫
  if (f.manure) inc -= n * 0.1;
  return {n, g: G.g, non: G.non, bat: G.bat, inc, ten, leak};
}

/* ── 조세 ── 해마다 12월. 결 단위 세금(두) + 공납·군포·근대 지세 */
function taxCalc(S) {
  const y = yearF(S), E = S.est, out = {jeonse: 0, daedong: 0, etc: 0, gongnap: 0, gunpo: 0, modern: 0, gyeol: 0, hidden: 0};
  const sedo = y >= 1800 && y < 1863 ? 2 : 1; // 삼정의 문란(도결 등 덧붙인 징수)
  for (const r in E.land) {
    const f = fmOf(S, r), z = doOf(r), n = E.land[r];
    const taxed = Math.max(0, n - (f.hide || 0)); out.hidden += f.hide || 0;
    const gy = taxed / majPerGyeol(z); out.gyeol += gy;
    if (y < 1894) {
      let js;
      if (y < 1444) js = 20; // 과전법: 1결 30두 수조의 근사(지주 부담분)
      else if (y < 1635) js = 4 + 16 * clamp((condOf(S, r) - 0.5) / 0.6, 0, 1); // 공법 연분 9등(4~20두)
      else js = 4; // 영정법
      out.jeonse += gy * js * DU * sedo;
      if (daedong(S, r)) out.daedong += gy * 12 * DU * sedo;
      out.etc += gy * ((y >= 1602 ? 2.2 : 0) + (y >= 1750 ? 2 : 0) + (y >= 1700 ? 6 : 0)) * DU * sedo; // 삼수미·결작·잡역(결렴)
    } else if (y < 1910) out.modern += gy * 25 * DU; // 결세(돈으로 걷음, 쌀 환산)
    else if (y < 1950) out.modern += n * landPrice(S, r) * 0.017; // 지세(지가의 1.7%)
    else out.modern += grossOf(S, r).g * 0.12; // 토지 수득세(현물) 근사
  }
  if (y < 1894 && !anyDaedong(S)) out.gongnap = 25 * (y >= 1500 && y < 1608 ? 1.6 : 1); // 공납(방납의 폐해)
  if (S.flags.hopo && y < 1894) out.gunpo = famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 16).length * 0.4; // 호포법
  out.total = out.jeonse + out.daedong + out.etc + out.gongnap + out.gunpo + out.modern;
  return out;
}

/* ── 하루 ── 날씨·농사 달력·개간 */
function dayTick(S) {
  if (S.d == null) farmInit(S);
  if (S.d >= DAYS_IN_MONTH) { S.d = 1; monthTick(S); farmMonth(S); }
  else S.d++;
  const m = monthOf(S.t), d = S.d;
  // 날씨: 3~9월 도별 비·가뭄
  if (m >= 3 && m <= 9) {
    for (const z in S.crop) {
      const C = S.crop[z];
      const pr = m === 7 ? 0.55 : m === 8 ? 0.45 : m === 6 ? 0.38 : 0.28;
      if (rnd(S) < pr) { C.dry = 0; if ((m === 7 || m === 8) && rnd(S) < 0.006) { C.cond -= 0.08; flood(S, z); } }
      else C.dry++;
      if (C.dry > 12 && m >= 4 && m <= 7) C.cond -= 0.005 * (m === 5 ? 1.4 : 1);
      if (m === 8 && rnd(S) < 0.0015) { C.cond -= 0.1; if (ownsIn(S, z)) logMsg(S, 'est', `${DO_INFO[z].n}에 병충해가 돌다.`); }
      if (C.dry === 0 && C.cond < 1) C.cond += 0.0015;
      C.cond = clamp(C.cond, 0.2, 1.1);
      if (C.dry === 20 && !C.ev && ownsIn(S, z) && m >= 4 && m <= 7) { C.ev = 1; S.queue.push({k: 'drought', z}); }
    }
  }
  // 개간
  E_reclaimDay(S);
  if (typeof bldDay === 'function') bldDay(S);
  // 보리 수확(5월 그믐): 이앙·그루갈이 고을
  if (m === 5 && d === DAYS_IN_MONTH) barley(S);
  // 환곡 갚기(10월 그믐)
  if (m === 10 && d === DAYS_IN_MONTH && S.est.hwan > 0) { const v = S.est.hwan * 1.1; S.est.rice -= v; logMsg(S, 'est', `환곡 ${fmtRice(S, S.est.hwan)}을 이자 1할을 붙여 갚다(${fmtRice(S, v)}).`); S.est.hwan = 0; }
}
const jinjeonOk = (S, r) => { const y = yearF(S); return (y >= 1593 && y < 1680) || !!S.famine[doOf(r)] || (S.war && S.war.dos.includes(doOf(r))); };
const ownsIn = (S, z) => Object.keys(S.est.land).some(r => doOf(r) === z);
function flood(S, z) { if (ownsIn(S, z)) logMsg(S, 'warn', `${DO_INFO[z].n}에 큰물이 지다(장마). 논밭이 잠겼다.`); }
function E_reclaimDay(S) {
  const E = S.est, m = monthOf(S.t);
  E.reclaim = E.reclaim.filter(x => {
    if (x.done != null && x.days == null) { x.days = 360 * 3; x.prog = Math.max(0, 1 - (x.done - S.t) / 36) * x.days; x.k = 'gaegan'; x.crew = 'norm'; x.paid = 1; } // 옛 저장
    const R = RECLAIM[x.k] || RECLAIM.gaegan;
    const sp = CREW[x.crew || 'norm'].sp * (m === 12 || m <= 2 ? 0.4 : m === 7 ? 0.6 : 1) * (S.war && S.war.dos.includes(doOf(x.r)) ? 0.3 : 1);
    x.prog = (x.prog || 0) + sp;
    // 남은 비용을 날마다 치른다
    const daily = x.cost * (1 - (x.paid0 || 0.3)) / (x.days / CREW[x.crew || 'norm'].sp);
    if (!x.paid) { E.rice -= daily; x.spent = (x.spent || 0) + daily; }
    if (x.prog >= x.days) {
      const f = fmOf(S, x.r), old = E.land[x.r] || 0;
      E.land[x.r] = old + x.n;
      f.fert = (f.fert * old + R.f * x.n) / (old + x.n);
      if (x.k === 'ganchok') f.salt = (f.salt || 0) + x.n;
      logMsg(S, 'est', `${regionName(x.r)} ${R.n} ${x.n}마지기 완료.`);
      return false;
    }
    return true;
  });
}
function barley(S) {
  let own = 0, ten = 0;
  for (const r in S.est.land) {
    const f = fmOf(S, r); if (!f.ian || !iboOk(S, r)) continue;
    const z = doOf(r), v = S.est.land[r] * NON_SHARE[z] * DO_INFO[z].yld * 0.22 * S.crop[z].cond * eraMul(S);
    f.fert = Math.max(0.6, f.fert - 0.004); // 그루갈이는 지력을 쓴다
    if (f.mode === 'jik') own += v; else { ten += v; f.mood = clamp((f.mood || 60) + 1.5, 0, 100); }
  }
  if (own) { S.est.rice += own; logMsg(S, 'est', `보리 수확: 직영지에서 ${fmtRice(S, own)}.`); }
  if (ten) logMsg(S, 'est', `보리 수확 ${fmtRice(S, ten)}은 관행대로 소작인 몫이다(보릿고개를 넘긴다).`);
}

/* ── 달마다 ── 봄 준비, 지력, 값 */
function farmMonth(S) {
  const m = monthOf(S.t), E = S.est;
  if (m === 2) { // 새 농사철: 작황 초기화, 작물 값
    Object.values(S.crop).forEach(C => { C.cond = 1; C.dry = 0; C.ev = 0; });
    Object.keys(CROPS).forEach(k => { S.cpx[k] = clamp(S.cpx[k] * 0.5 + (1 + (rnd(S) - 0.5) * 2 * CROPS[k].vol) * 0.5, 0.5, 1.6); });
  }
  if (m === 3) { // 씨앗·거름: 직영지
    let seed = 0; for (const r in E.land) { const f = fmOf(S, r); if (f.mode === 'jik') seed += E.land[r] * 0.06; }
    if (seed) { E.rice -= seed; }
  }
  // 역사 양전: 갑술양전(1634, 삼남)·경자양전(1720, 삼남)·광무양전(1898~, 전국)
  [[1634, '갑술양전', ['cc', 'jl', 'gs']], [1720, '경자양전', ['cc', 'jl', 'gs']], [1898, '광무양전', null]].forEach(([yy, n, dos]) => {
    if (yearOf(S.t) === yy && m === 9 && !S.flags['yj' + yy]) { S.flags['yj' + yy] = 1; logMsg(S, 'hist', `${n}: 나라가 토지를 다시 재어 양안을 고치다.`); logMsg(S, 'est', yangjeon(S, dos, n)); }
  });
  if (m === 11 && typeof bldYear === 'function') bldYear(S);
  if (m === 1 && typeof bldFert === 'function') bldFert(S);
  if (m === 1) { // 지력: 거름이면 회복, 간척지는 소금기가 빠진다
    for (const r in E.land) { const f = fmOf(S, r); if (f.manure) f.fert = Math.min(1.2, f.fert + 0.03); else if (f.fert < 0.9) f.fert += 0.01; if (f.salt) { f.fert = Math.min(1, f.fert + 0.08); f.salt = Math.max(0, f.salt - (E.land[r] || 0) * 0.25); } }
  }
}

/* ── 가을걷이(10월 1일) ── */
function farmHarvest(S) {
  const E = S.est;
  let inc = 0, gross = 0, ten = 0, leak = 0, wsum = 0, msum = 0;
  const H0 = head(S);
  // 사건이 고친 전체 민심(E.mood) 변화를 고을마다 나눠 반영
  const dM = E.moodRef != null ? E.mood - E.moodRef : 0;
  if (dM) for (const r in E.land) fmOf(S, r).mood = clamp(fmOf(S, r).mood + dM, 0, 100);
  for (const r in E.land) {
    const f = fmOf(S, r), P = plotYear(S, r);
    inc += P.inc; gross += P.g; ten += P.ten; leak += P.g * P.leak;
    // 고을 민심: 소작료·도지의 흉년 부담·온후/냉혹
    let dm = 0;
    if (f.mode === 'byeong') dm = (0.5 - f.rent) * 30;
    else if (f.mode === 'doji') dm = condOf(S, r) < 0.8 ? -8 : 2;
    else dm = S.flags.nobiFree ? 0 : -1;
    dm += (H0 && H0.tr.includes('on') ? 3 : 0) - (H0 && H0.tr.includes('naeng') ? 3 : 0) + (60 - (f.mood || 60)) * 0.1;
    f.mood = clamp((f.mood || 60) + dm, 0, 100);
    wsum += P.n; msum += P.n * f.mood;
    // 인삼은 실패할 수 있다
    if (f.crop === 'ginseng' && rnd(S) < 0.25) { const lost = P.bat * (f.mode === 'byeong' ? f.rent : 1) * 0.7; inc -= lost; logMsg(S, 'warn', `${regionName(r)} 인삼밭이 썩었다(${fmtRice(S, lost)} 손실).`); }
  }
  const lab = laborCost(S);
  E.moodRef = E.mood;
  inc -= lab;
  E.rice += inc;
  E.mood = wsum ? msum / wsum : E.mood;
  E.lastInc = inc; E.lastGross = gross; E.lastLab = lab; E.lastLeak = leak;
  // 흉년 판정: 작황이 나쁜 도는 이듬해까지 흉년
  S.famine = {}; Object.keys(S.crop).forEach(z => { const c = S.crop[z].cond; if (c < 0.75) S.famine[z] = clamp(1 - c, 0.2, 0.6); });
  const bad = Object.keys(S.famine).filter(z => ownsIn(S, z)).map(z => DO_INFO[z].n);
  logMsg(S, 'est', `가을걷이: ${fmtRice(S, inc)} 거둠(총 소출 ${fmtRice(S, gross)}${lab ? `, 머슴 품삯 ${fmtRice(S, lab)}` : ''}${leak > 1 ? `, 샌 몫 ${fmtRice(S, leak)}` : ''})${bad.length ? ' — 흉년: ' + bad.join('·') : ''}.`);
  const worst = Object.keys(E.land).sort((a, b) => fmOf(S, a).mood - fmOf(S, b).mood)[0];
  if (worst && fmOf(S, worst).mood < 25 && rnd(S) < 0.4) S.queue.push({k: 'riot', r: worst});
}

/* ── 행동 ── */
function setFarm(S, r, k, v) {
  if (!S.est.land[r]) return '그 고을에 땅이 없습니다';
  const f = fmOf(S, r);
  if (k === 'mode') { if (FARM_MODES[v].y0 && yearF(S) < FARM_MODES[v].y0) return `${FARM_MODES[v].y0}년 이후에 쓸 수 있습니다`; f.mode = v; }
  else if (k === 'rent') f.rent = +v;
  else if (k === 'crop') { const b = cropOk(S, r, v); if (b) return b; f.crop = v; }
  else if (k === 'ian') { if (+v && !ianOk(S, r)) return '이앙법(모내기)은 아직 이 도에 퍼지지 않았습니다(삼남 1600, 그 밖 1700년 무렵)'; f.ian = +v; }
  else if (k === 'maeum') f.maeum = +v;
  else if (k === 'manure') f.manure = +v;
  else if (k === 'hide') { if (yearF(S) >= 1910) return '토지 조사 뒤에는 숨길 수 없습니다'; f.hide = Math.round(clamp(+v, 0, 0.3) * S.est.land[r]); }
  return '';
}
function setAllRent(S, v) { S.est.rate = v; for (const r in S.est.land) { const f = fmOf(S, r); if (f.mode === 'byeong') f.rent = v; } }
function startReclaim(S, r, k, n, crew) {
  const R = RECLAIM[k]; if (!R || !DG[r]) return '고을을 고르세요';
  if (R.dos && !R.dos.includes(doOf(r))) return `${R.n}은(는) ${R.dos.map(z => DO_INFO[z].n).join('·')}에서만 할 수 있습니다`;
  if (R.min && n < R.min) return `${R.n}은(는) ${R.min}마지기 이상`;
  if (R.max && n > R.max) return `${R.n}은(는) 한 번에 ${R.max}마지기까지`;
  if (k === 'jinjeon' && !jinjeonOk(S, r)) return '묵은 땅(진전)은 전란 뒤(1593~1680)나 흉년 든 도에만 있습니다';
  if (S.flags.landReform && yearF(S) >= 1950) return '농지 개혁 뒤에는 땅을 늘릴 수 없습니다';
  if (S.flags.northLost && !DG[r].sk) return '북쪽 땅은 개간할 수 없습니다(분단)';
  if (S.est.reclaim.length >= 4) return '개간은 한 번에 네 곳까지';
  const disc = S.flags.cheapReclaim > S.t ? 0.5 : 1;
  const cost = n * R.cost * CREW[crew].c * disc, first = cost * 0.3;
  if (first > S.est.rice) return `곳간이 모자랍니다(먼저 ${fmtRice(S, first)})`;
  S.est.rice -= first;
  S.est.reclaim.push({r, k, n, crew, cost, paid0: 0.3, days: R.days, prog: 0, t0: S.t});
  logMsg(S, 'est', `${regionName(r)}에서 ${R.n} ${n}마지기를 시작하다(약 ${Math.round(R.days / CREW[crew].sp / 30)}개월, ${fmtRice(S, cost)}).`);
  return '';
}
function reclaimLand(S, r, n) { return startReclaim(S, r, 'gaegan', n, 'norm'); }
function buildPond(S, r) {
  const lv = S.est.pond[r] || 0, max = yearF(S) >= 1920 ? 3 : 2;
  if (lv >= max) return lv >= 3 ? '수리 시설이 다 갖춰졌습니다' : '수리 조합은 1920년 이후';
  if (!S.est.land[r]) return '그 고을에 땅이 없습니다';
  const c = 120 * (lv + 1); if (c > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= c; S.est.pond[r] = lv + 1; fmOf(S, r).mood = Math.min(100, (fmOf(S, r).mood || 60) + 5);
  logMsg(S, 'est', `${regionName(r)}에 ${POND_N[lv + 1]}를 갖추다(소출 +6%, 가뭄 피해 −25%).`);
  return '';
}
function borrowHwan(S, v) {
  const m = monthOf(S.t); if (m < 2 || m > 5) return '환곡은 봄(2~5월)에 받습니다';
  if (yearF(S) >= 1894) return '환곡은 갑오개혁 뒤 사환제로 바뀌었습니다';
  if (S.est.hwan + v > 200) return '환곡은 200석까지';
  S.est.hwan += v; S.est.rice += v; logMsg(S, 'est', `환곡 ${fmtRice(S, v)}을 받다(가을에 1할 이자).`); return '';
}
// 양전: 숨긴 땅(은결)이 드러날 수 있다
function yangjeon(S, dos, name) {
  let found = 0, fine = 0;
  for (const r in S.est.land) {
    const f = fmOf(S, r); if (!f.hide || (dos && !dos.includes(doOf(r)))) continue;
    if (rnd(S) < 0.6) { found += f.hide; fine += f.hide / majPerGyeol(doOf(r)) * 30 * DU * 3; f.hide = 0; }
  }
  if (found) { S.est.rice -= fine; S.fam.pres = Math.max(0, S.fam.pres - 3); return `${name}에서 숨긴 땅 ${found}마지기가 드러나 밀린 세금 ${fmtRice(S, fine)}을 물었다(명망 −3).`; }
  return `${name}: 우리 땅의 양안은 문제가 없었다.`;
}

// 역사 기근·흉년 사건은 그 해 작황을 떨어뜨린다
if (typeof famine === 'function') {
  const _famine0 = famine;
  famine = function (S, dos, sev) { _famine0(S, dos, sev); if (S.crop) dos.forEach(z => { if (S.crop[z]) S.crop[z].cond = Math.max(0.2, S.crop[z].cond - sev * 0.7); }); };
}
