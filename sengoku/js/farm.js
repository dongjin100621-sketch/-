'use strict';
/* 전국 가문기 — 농사·연공·군역·개간(하루 단위 날씨와 농사 달력)
   수치는 게임용 근사다. 1석 = 10말(斗), 1단 ≈ 300평(다이코 검지 기준. 그 전에는 360보 = 1단). 땅 등급은 상·중·하·하하전의 근사. */

const DAYS_IN_MONTH = 30; // 음력 한 달을 30일로 근사
// 도별 논 비율·땅 등급(전분 6등의 근사)
// 권역별 논 비율·땅 등급(근사)
const NON_SHARE = {ki: 0.65, tk: 0.6, ts: 0.45, hk: 0.7, si: 0.5, sy: 0.6, nk: 0.5, sk: 0.55};
const LAND_GRADE = {ki: 2, tk: 3, ts: 5, hk: 3, si: 5, sy: 3, nk: 4, sk: 4};
const majPerGyeol = z => 10 + (LAND_GRADE[z] - 1) * 4; // 석고 1석을 내는 땅의 넓이(단) — 상전 ≈ 0.7단의 근사를 게임용으로 늘린 값
const DU = 1 / 10; // 1말 = 1/10석

/* ── 경작 방식 ── */
const FARM_MODES = {
  byeong: {n: '정률 연공(검견)', d: '해마다 벼를 살펴(検見) 수확의 일정 몫을 연공으로 받는다. 풍흉의 위험을 농민과 함께 진다.'},
  doji: {n: '정액 연공(청부)', d: '마을이 해마다 정해진 양을 맡아 바친다(지게우케·햐쿠쇼우케). 흉년이면 농민이 고통받는다.', y0: 1500},
  jik: {n: '직영(데사쿠)', d: '게닌(하인)과 품팔이꾼을 부려 직접 짓는다. 소출을 다 갖지만 품삯과 관리가 든다. 본거지에서 멀면 효율이 떨어진다.'}
};
/* ── 밭 작물 ── v: 잡곡 대비 값, vol: 값 변동, lab: 일손 */
const CROPS = {
  grain: {n: '잡곡·콩', y0: 1467, v: 1, vol: 0.1, lab: 1, d: '보리·조·피·콩. 무난하다'},
  cotton: {n: '목화', y0: 1500, v: 1.4, vol: 0.2, lab: 1.2, d: '16세기 미카와·기나이에서 퍼졌다. 무명은 군복·화승·돛에 쓰인다', dos: ['ki', 'tk', 'sy', 'nk', 'sk']},
  tobacco: {n: '담배', y0: 1600, v: 1.9, vol: 0.3, lab: 1.5, d: '남만 상인이 들여온 상품 작물(1600년 무렵)'},
  veg: {n: '채소(교토 근교)', y0: 1467, v: 1.7, vol: 0.2, lab: 1.4, d: '교토 가까운 지역에서만 값이 난다', near: 1},
  ginseng: {n: '차(茶)', y0: 1467, v: 2.6, vol: 0.35, lab: 2, d: '우지·스루가의 차밭. 다도가 퍼지며 값이 오른다. 늦서리에 망칠 수 있다', dos: ['ki', 'tk']}
};
/* ── 개간 ── cost: 단당 석, days: 걸리는 날, f: 처음 지력 */
const RECLAIM = {
  jinjeon: {n: '황폐지 복구', d: '싸움으로 버려진 논을 되살린다. 오닌의 난 뒤(1477~1500)나 전란·흉년 든 권역에서만, 한 번에 30단까지', cost: 3.5, days: 150, f: 0.85, max: 30},
  gaegan: {n: '신전 개발', d: '풀숲과 자갈밭을 일구고 물길을 낸다', cost: 6, days: 540, f: 0.7},
  hwajeon: {n: '야키하타(화전)', d: '산비탈을 불태워 밭을 만든다. 소출이 낮다(도산도·산인도·난카이도)', cost: 2.5, days: 120, f: 0.45, dos: ['ts', 'si', 'nk']},
  ganchok: {n: '간척', d: '바닷가 갯벌에 둑을 쌓아 논을 만든다. 처음엔 소금기가 많다', cost: 10, days: 1080, f: 0.4, dos: ['ki', 'tk', 'sy', 'sk', 'hk'], min: 50}
};
const CREW = {few: {n: '일꾼 적게', sp: 0.6, c: 0.85}, norm: {n: '보통', sp: 1, c: 1}, many: {n: '일꾼 많이', sp: 1.7, c: 1.3}};
const POND_N = ['없음', '보(井堰)', '저수지(溜池)', '용수로 개착'];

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
// 내부 키 ian = 이모작(벼 뒤 보리). 서일본은 처음부터, 동·북은 16세기 중반부터 퍼진 근사
const WARM = ['ki', 'sy', 'nk', 'sk', 'tk'];
const ianOk = (S, r) => yearF(S) >= (WARM.includes(doOf(r)) ? 1467 : 1550);
const iboOk = (S, r) => WARM.includes(doOf(r)) || yearF(S) >= 1550;
function cropOk(S, r, k) {
  const C = CROPS[k], y = yearF(S);
  if (y < C.y0) return `${C.y0}년 이후`;
  if (C.dos && !C.dos.includes(doOf(r))) return '이 권역에서는 안 된다';
  if (C.near && !nearCapital(r)) return '교토 가까운 지역만';
  return '';
}
// 먼 영지 손실: 본거지에서 멀면 다이칸이 없을 때 연공이 샌다
function leakOf(S, r) { const d = distSeat(S, r), f = fmOf(S, r); return f.maeum ? Math.min(0.08, d / 2500) : Math.min(0.35, d / 450); }
function eraMul(S) { return lerpKeys([[1467, 1], [1590, 1.05], [1616, 1.08]], yearF(S)); }
// 그 지역의 올해 작황(날씨 + 수리 + 이모작의 지력 소모)
function condOf(S, r) {
  const f = fmOf(S, r), z = doOf(r), c0 = S.crop[z] ? S.crop[z].cond : 1;
  let c = 1 - (1 - c0) * (1 - 0.25 * (S.est.pond[r] || 0));
  if (f.ian) c = 1 - (1 - c) * 1.15;
  if (typeof bldFam === 'function') c = 1 - (1 - c) * bldFam(S);
  return clamp(c, 0.1, 1.15);
}
// 한 지역의 한 해 소출(석): 논과 밭
function grossOf(S, r, cond) {
  const n = S.est.land[r] || 0; if (!n) return {non: 0, bat: 0, g: 0};
  const f = fmOf(S, r), z = doOf(r), D = DO_INFO[z];
  const c = cond == null ? condOf(S, r) : cond;
  let m = c * eraMul(S) * f.fert * (1 + 0.06 * (S.est.pond[r] || 0));
  if (S.war && S.war.dos.includes(z)) m *= 1 - S.war.sev;
  const B = typeof bldYield === 'function' ? bldYield(S, r) : {mul: 1, bat: 1};
  const non = n * NON_SHARE[z] * D.yld * m * B.mul * (f.ian ? 1.12 : 1);
  const C = CROPS[cropOk(S, r, f.crop) ? 'grain' : f.crop];
  const bat = n * (1 - NON_SHARE[z]) * D.yld * 0.75 * m * B.mul * B.bat * C.v * (S.cpx[f.crop] || 1);
  return {non, bat, g: non + bat};
}
// 직영 일손: 게닌 1명이 6단, 모자라면 품팔이꾼을 산다(석/년)
function laborNeed(S) { let w = 0; for (const r in S.est.land) { const f = fmOf(S, r); if (f.mode === 'jik') w += S.est.land[r] / 6 * (CROPS[f.crop] ? (1 - NON_SHARE[doOf(r)]) * (CROPS[f.crop].lab - 1) + 1 : 1); } return w; }
const wageMeoseum = S => lerpKeys([[1467, 2.5], [1550, 2.8], [1600, 3.2]], yearF(S)) * (S.war ? 1.2 : 1); // 싸움 때는 일손이 군역에 끌려가 비싸다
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
  if (f.maeum && f.mode !== 'jik') inc *= 0.94; // 다이칸 몫
  if (f.manure) inc -= n * 0.1;
  return {n, g: G.g, non: G.non, bat: G.bat, inc, ten, leak};
}

/* ── 부담 ── 해마다 12월. 우리 집안은 국인(작은 영주)이라 농민에게 연공을 받고, 주군에게 군역·단전·부역을 진다.
   다이코 검지(S.flags.kenchi, 1590년 이후 전국) 뒤에는 석고(石高)에 따라 군역을 매긴다 — 내부 키는 조선판 그대로 쓴다 */
function taxCalc(S) {
  const y = yearF(S), E = S.est, out = {jeonse: 0, daedong: 0, etc: 0, gongnap: 0, gunpo: 0, modern: 0, gyeol: 0, hidden: 0};
  const kenchi = S.flags.kenchi || y >= 1590;
  const warMul = S.war ? 1.5 : 1;
  for (const r in E.land) {
    const f = fmOf(S, r), z = doOf(r), n = E.land[r];
    const taxed = Math.max(0, n - (kenchi ? (f.hide || 0) * 0.3 : f.hide || 0)); out.hidden += f.hide || 0;
    const koku = taxed * DO_INFO[z].yld * 0.7; out.gyeol += koku; // 석고(표준 수확)
    out.jeonse += taxed * (y < 1590 ? 0.03 : 0.01); // 단전(段銭): 단마다 매기는 임시세. 검지 뒤 줄어든다
    out.etc += koku * (kenchi ? 0.075 : 0.05) * warMul; // 군역: 병사·말·무구를 대는 부담(쌀 환산)
  }
  out.gongnap = 12 + (y >= 1576 && y < 1615 ? 10 : 0); // 부역: 성 쌓기·길 닦기(아즈치·오사카·후시미·에도 공사)
  if (S.flags.hopo) out.gunpo = famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 16).length * 0.4;
  out.total = out.jeonse + out.daedong + out.etc + out.gongnap + out.gunpo + out.modern;
  return out;
}

/* ── 하루 ── 날씨·농사 달력·개간 */
function dayTick(S) {
  if (S.d == null) farmInit(S);
  if (S.d >= DAYS_IN_MONTH) { S.d = 1; monthTick(S); farmMonth(S); }
  else S.d++;
  const m = monthOf(S.t), d = S.d;
  // 날씨: 3~9월 권역별 비·가뭄(장마·태풍)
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
  // 보리 수확(5월 그믐): 이모작 지역
  if (m === 5 && d === DAYS_IN_MONTH) barley(S);
  // 스이코(出挙) 갚기(10월 그믐)
  if (m === 10 && d === DAYS_IN_MONTH && S.est.hwan > 0) { const v = S.est.hwan * 1.2; S.est.rice -= v; logMsg(S, 'est', `스이코(봄에 꾼 씨나락) ${fmtRice(S, S.est.hwan)}을 이자 2할을 붙여 갚다(${fmtRice(S, v)}).`); S.est.hwan = 0; }
}
const jinjeonOk = (S, r) => { const y = yearF(S); return (y >= 1477 && y < 1500) || !!S.famine[doOf(r)] || (S.war && S.war.dos.includes(doOf(r))); };
const ownsIn = (S, z) => Object.keys(S.est.land).some(r => doOf(r) === z);
function flood(S, z) { if (ownsIn(S, z)) logMsg(S, 'warn', `${DO_INFO[z].n}에 큰물이 지다(장마·태풍). 논밭이 잠겼다.`); }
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
      logMsg(S, 'est', `${regionName(x.r)} ${R.n} ${x.n}단 완료.`);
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
  if (ten) logMsg(S, 'est', `뒷그루 보리 ${fmtRice(S, ten)}은 관행대로 농민 몫이다(연공을 매기지 않는다).`);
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
  // 검지: 사시데 검지(신고, 1568~ 오다 영지)·다이코 검지(1583 기나이 둘레, 1590~ 전국)
  [[1584, '다이코 검지(기나이·도카이도)', ['ki', 'tk', 'hk', 'sy']], [1591, '다이코 검지(전국)', null]].forEach(([yy, n, dos]) => {
    if (yearOf(S.t) === yy && m === 9 && !S.flags['yj' + yy]) { S.flags['yj' + yy] = 1; logMsg(S, 'hist', `${n}: 검지 부교가 논밭을 장대로 재어 검지장을 만들다.`); logMsg(S, 'est', yangjeon(S, dos, n)); }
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
  // 사건이 고친 전체 민심(E.mood) 변화를 지역마다 나눠 반영
  const dM = E.moodRef != null ? E.mood - E.moodRef : 0;
  if (dM) for (const r in E.land) fmOf(S, r).mood = clamp(fmOf(S, r).mood + dM, 0, 100);
  for (const r in E.land) {
    const f = fmOf(S, r), P = plotYear(S, r);
    inc += P.inc; gross += P.g; ten += P.ten; leak += P.g * P.leak;
    // 지역 민심: 연공률·정액 연공의 흉년 부담·온후/냉혹
    let dm = 0;
    if (f.mode === 'byeong') dm = (0.5 - f.rent) * 30;
    else if (f.mode === 'doji') dm = condOf(S, r) < 0.8 ? -8 : 2;
    else dm = S.flags.nobiFree ? 0 : -1;
    dm += (H0 && H0.tr.includes('on') ? 3 : 0) - (H0 && H0.tr.includes('naeng') ? 3 : 0) + (60 - (f.mood || 60)) * 0.1;
    f.mood = clamp((f.mood || 60) + dm, 0, 100);
    wsum += P.n; msum += P.n * f.mood;
    // 차밭은 늦서리에 망칠 수 있다
    if (f.crop === 'ginseng' && rnd(S) < 0.2) { const lost = P.bat * (f.mode === 'byeong' ? f.rent : 1) * 0.6; inc -= lost; logMsg(S, 'warn', `${regionName(r)} 차밭이 늦서리를 맞았다(${fmtRice(S, lost)} 손실).`); }
  }
  const lab = laborCost(S);
  E.moodRef = E.mood;
  inc -= lab;
  E.rice += inc;
  E.mood = wsum ? msum / wsum : E.mood;
  E.lastInc = inc; E.lastGross = gross; E.lastLab = lab; E.lastLeak = leak;
  // 흉년 판정: 작황이 나쁜 권역은 이듬해까지 흉년
  S.famine = {}; Object.keys(S.crop).forEach(z => { const c = S.crop[z].cond; if (c < 0.75) S.famine[z] = clamp(1 - c, 0.2, 0.6); });
  const bad = Object.keys(S.famine).filter(z => ownsIn(S, z)).map(z => DO_INFO[z].n);
  logMsg(S, 'est', `가을걷이: ${fmtRice(S, inc)} 거둠(총 소출 ${fmtRice(S, gross)}${lab ? `, 품삯 ${fmtRice(S, lab)}` : ''}${leak > 1 ? `, 샌 몫 ${fmtRice(S, leak)}` : ''})${bad.length ? ' — 흉년: ' + bad.join('·') : ''}.`);
  const worst = Object.keys(E.land).sort((a, b) => fmOf(S, a).mood - fmOf(S, b).mood)[0];
  if (worst && fmOf(S, worst).mood < 25 && rnd(S) < 0.4) S.queue.push({k: 'riot', r: worst});
}

/* ── 행동 ── */
function setFarm(S, r, k, v) {
  if (!S.est.land[r]) return '그 지역에 땅이 없습니다';
  const f = fmOf(S, r);
  if (k === 'mode') { if (FARM_MODES[v].y0 && yearF(S) < FARM_MODES[v].y0) return `${FARM_MODES[v].y0}년 이후에 쓸 수 있습니다`; f.mode = v; }
  else if (k === 'rent') f.rent = +v;
  else if (k === 'crop') { const b = cropOk(S, r, v); if (b) return b; f.crop = v; }
  else if (k === 'ian') { if (+v && !ianOk(S, r)) return '이모작(벼 뒤 보리)은 아직 이 권역에 퍼지지 않았습니다(동·북 일본은 1550년 무렵부터)'; f.ian = +v; }
  else if (k === 'maeum') f.maeum = +v;
  else if (k === 'manure') f.manure = +v;
  else if (k === 'hide') { f.hide = Math.round(clamp(+v, 0, 0.3) * S.est.land[r]); }
  return '';
}
function setAllRent(S, v) { S.est.rate = v; for (const r in S.est.land) { const f = fmOf(S, r); if (f.mode === 'byeong') f.rent = v; } }
function startReclaim(S, r, k, n, crew) {
  const R = RECLAIM[k]; if (!R || !DG[r]) return '지역을 고르세요';
  if (R.dos && !R.dos.includes(doOf(r))) return `${R.n}은(는) ${R.dos.map(z => DO_INFO[z].n).join('·')}에서만 할 수 있습니다`;
  if (R.min && n < R.min) return `${R.n}은(는) ${R.min}단 이상`;
  if (R.max && n > R.max) return `${R.n}은(는) 한 번에 ${R.max}단까지`;
  if (k === 'jinjeon' && !jinjeonOk(S, r)) return '버려진 논은 오닌의 난 뒤(1477~1500)나 전란·흉년 든 권역에만 있습니다';
  if (S.est.reclaim.length >= 4) return '개간은 한 번에 네 곳까지';
  const disc = S.flags.cheapReclaim > S.t ? 0.5 : 1;
  const cost = n * R.cost * CREW[crew].c * disc, first = cost * 0.3;
  if (first > S.est.rice) return `곳간이 모자랍니다(먼저 ${fmtRice(S, first)})`;
  S.est.rice -= first;
  S.est.reclaim.push({r, k, n, crew, cost, paid0: 0.3, days: R.days, prog: 0, t0: S.t});
  logMsg(S, 'est', `${regionName(r)}에서 ${R.n} ${n}단을 시작하다(약 ${Math.round(R.days / CREW[crew].sp / 30)}개월, ${fmtRice(S, cost)}).`);
  return '';
}
function reclaimLand(S, r, n) { return startReclaim(S, r, 'gaegan', n, 'norm'); }
function buildPond(S, r) {
  const lv = S.est.pond[r] || 0, max = yearF(S) >= 1560 ? 3 : 2;
  if (lv >= max) return lv >= 3 ? '수리 시설이 다 갖춰졌습니다' : '큰 용수로 개착은 1560년 무렵 이후(다이묘의 치수 사업)';
  if (!S.est.land[r]) return '그 지역에 땅이 없습니다';
  const c = 120 * (lv + 1); if (c > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= c; S.est.pond[r] = lv + 1; fmOf(S, r).mood = Math.min(100, (fmOf(S, r).mood || 60) + 5);
  logMsg(S, 'est', `${regionName(r)}에 ${POND_N[lv + 1]}를 갖추다(소출 +6%, 가뭄 피해 −25%).`);
  return '';
}
function borrowHwan(S, v) {
  const m = monthOf(S.t); if (m < 2 || m > 5) return '스이코는 봄(2~5월)에 꿉니다';
  if (S.est.hwan + v > 200) return '스이코는 200석까지';
  S.est.hwan += v; S.est.rice += v; logMsg(S, 'est', `절·사카야에서 스이코(씨나락) ${fmtRice(S, v)}을 꾸다(가을에 2할 이자).`); return '';
}
// 검지: 숨긴 논(가쿠시다)이 드러날 수 있다
function yangjeon(S, dos, name) {
  let found = 0, fine = 0;
  for (const r in S.est.land) {
    const f = fmOf(S, r); if (!f.hide || (dos && !dos.includes(doOf(r)))) continue;
    if (rnd(S) < 0.6) { found += f.hide; fine += f.hide / majPerGyeol(doOf(r)) * 30 * DU * 3; f.hide = 0; }
  }
  if (found) { S.est.rice -= fine; S.fam.pres = Math.max(0, S.fam.pres - 3); return `${name}에서 숨긴 논 ${found}단이 드러나 벌로 ${fmtRice(S, fine)}을 물었다(명망 −3).`; }
  return `${name}: 우리 땅의 검지장은 문제가 없었다.`;
}

// 역사 기근·흉년 사건은 그 해 작황을 떨어뜨린다
if (typeof famine === 'function') {
  const _famine0 = famine;
  famine = function (S, dos, sev) { _famine0(S, dos, sev); if (S.crop) dos.forEach(z => { if (S.crop[z]) S.crop[z].cond = Math.max(0.2, S.crop[z].cond - sev * 0.7); }); };
}
