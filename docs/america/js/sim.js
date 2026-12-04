'use strict';
/* 자본의 대륙 — 시뮬레이션(화면과 무관). 1틱 = 1개월.
   순서: 거시·지역 → 공사 → 생산(투입·고용) → 시장 가격 → 손익 → 회사 재무 → 인공지능 → 국영 기업 → 사건 */

/* ── 기본 도구 ─────────────────────────────── */
const GD = {}; GOODS.forEach(g => { GD[g.id] = g; });
const BT = {}; BTYPES.forEach(b => { BT[b.id] = b; });
const CT = {}; CTYPES.forEach(c => { CT[c.id] = c; });
const TK = {}; TECHS.forEach(t => { TK[t.id] = t; });
const OV = {}; OVERSEAS.forEach(o => { OV[o.id] = o; });
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function kf(arr, x) {
  if (!arr || !arr.length) return 0;
  if (x <= arr[0][0]) return arr[0][1];
  for (let i = 1; i < arr.length; i++) {
    if (x <= arr[i][0]) { const a = arr[i - 1], b = arr[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  }
  return arr[arr.length - 1][1];
}
function kf0(arr, x) { // 첫 키 이전에는 0 (그때는 아직 없는 시장)
  if (!arr || !arr.length) return 0;
  if (arr[0][0] > START_YEAR && x < arr[0][0]) return 0;
  return kf(arr, x);
}
function rng(S) { // mulberry32
  let t = (S.rs = (S.rs + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (S, a) => a[Math.floor(rng(S) * a.length)];

/* ── 거시 지표 미리 계산 ───────────────────── */
const GDPI = {}, POPN = {};
(function () {
  let g = 1;
  for (let y = START_YEAR; y <= END_YEAR + 1; y++) {
    if (y > START_YEAR) g *= 1 + (MACRO.growth[y - 1] || 2) / 100;
    GDPI[y] = g;
  }
})();
function yearF(S) { return START_YEAR + S.t / 12; }
function gdpIdx(yf) { const y = Math.floor(yf), f = yf - y; const a = GDPI[Math.min(y, END_YEAR + 1)], b = GDPI[Math.min(y + 1, END_YEAR + 1)] || a; return a + (b - a) * f; }
function popNat(yf) { return kf(MACRO.pop, yf); }
function gdppc(yf) { return gdpIdx(yf) / (popNat(yf) / popNat(START_YEAR)); }
function wageBase(yf) { const y = Math.max(START_YEAR, yf); return MACRO.wage1960 * Math.pow(gdppc(y), 0.97) * kf(MACRO.wageAdj, y); }

/* 생산 방식 수치를 단위로 바꿔 둔다. 비율은 그 생산 방식이 나온 해의 기준 가격으로 계산한다(유가 연동 상품 포함). */
function baseRef(g, yf) {
  const G = GD[g];
  let p = G.p0 * kf(G.wp || [[0, 1]], yf);
  if (G.link) p *= (1 - G.link[1]) + G.link[1] * kf(GD[G.link[0]].wp, yf);
  return p;
}
BTYPES.forEach(b => {
  b.pm.forEach((pm, i) => {
    pm.i = i;
    const y0 = Math.max(START_YEAR, pm.y);
    const rev = pm.out * baseRef(b.g, y0);
    pm.inpU = {};
    for (const k in pm.inp) pm.inpU[k] = pm.inp[k] * rev / baseRef(k, y0);
    pm.pwU = pm.pw * rev / baseRef('power', y0);
    pm.rawV = pm.raw * rev;
    pm.capex = pm.cap * rev;
    pm.maint = pm.capex * (GD[b.g].c === 'high' ? 0.008 : 0.005);
    pm.w0 = pm.ls * rev / wageBase(Math.max(START_YEAR, pm.y));
  });
});
function zStaffOf(S, r, t) { return typeof zStaff === 'function' ? zStaff(S, r, t) : S.reg[DG[r].z].staff; }
function zWmOf(S, r, t) { return typeof zWm === 'function' ? zWm(S, r, t) : S.reg[DG[r].z].wm; }
function workersPer(pm, yf) { return pm.w0 / Math.min(1 + 0.06 * Math.max(0, yf - Math.max(START_YEAR, pm.y)), 2.6); }

/* ── 지역: 주(ZIDS, 노동 시장) 51곳 → 도시권(UIDS) → 카운티(RIDS, 공장 터) 3,142곳 ── */
const ZIDS = Object.keys(REGIONS);
const U = MAP.units, UIDS = MAP.uids;
const DG = {}; // 구역(읍면동)
MAP.dongs.forEach(d => { const u = UIDS[d[2]]; DG['d' + d[0]] = {n: U[u].n + '(' + d[1] + ')', dn: d[1], u, z: U[u].z, lx: d[4], ly: d[5], a: Math.max(0.3, d[6]), c: d[7], k: d[8], p: d[9] || 1}; });
const RIDS = Object.keys(DG);
const zoneOf = r => (DG[r] || U[r]).z;
const unitOf = r => DG[r] ? DG[r].u : r;
// 주 안 도시권 인구 비율: 2020년 실제 비율(지도 자료 p)과, 1836년 무렵 덜 몰린 분포(인구^0.55 × 면적^0.45)를 이어 붙인다(근사)
// 도시권 안 카운티 비율: 2020년 카운티 인구^0.85 × 면적^0.15(근사)
const SH60 = {}, SH25 = {}, DSH = {}, UD = {};
(function () {
  const by = {};
  UIDS.forEach(r => { (by[U[r].z] = by[U[r].z] || []).push(r); });
  for (const z in by) {
    const a = by[z].map(r => Math.max(0.1, U[r].p)), b = by[z].map(r => Math.pow(Math.max(0.1, U[r].p), 0.55) * Math.pow(Math.max(5, U[r].a), 0.45));
    const sa = a.reduce((x, y) => x + y, 0), sb = b.reduce((x, y) => x + y, 0);
    by[z].forEach((r, i) => { SH25[r] = a[i] / sa; SH60[r] = b[i] / sb; });
  }
  NOT_COAST.forEach(r => { if (U[r]) U[r].c = 0; });
  RIDS.forEach(r => { (UD[DG[r].u] = UD[DG[r].u] || []).push(r); if (NOT_COAST.includes(DG[r].u)) DG[r].c = 0; });
  YES_COAST.forEach(f => { const D = DG['d' + f]; if (D) { D.c = 1; U[D.u].c = 1; } }); // 오대호·큰 강 항구(내륙 항만)
  for (const u in UD) {
    const w = UD[u].map(r => Math.pow(Math.max(1, DG[r].p), 0.85) * Math.pow(DG[r].a, 0.15)), sw = w.reduce((x, y) => x + y, 0);
    UD[u].forEach((r, i) => { DSH[r] = w[i] / sw; });
  }
})();
function mainSite(u, t) { // 시군구의 대표 구역(그 업종을 지을 수 있는 곳 중 사람이 가장 많은 곳)
  if (DG[u]) return u;
  const list = (UD[u] || []).slice().sort((a, b) => DSH[b] - DSH[a]);
  return (t && list.find(r => regionOk(null, t, r))) || list[0];
}
function regionPops(yf) { // 권역 인구(만 명)를 전국 합에 맞춘다
  const raw = {}; let sum = 0;
  ZIDS.forEach(z => { const v = kf(POP_YEARS.map((y, i) => [y, REGIONS[z].pop[i]]), yf); raw[z] = v; sum += v; });
  const k = popNat(yf) / sum;
  ZIDS.forEach(z => { raw[z] *= k; });
  return raw;
}
function zoneInfra(z, yf) {
  const R = REGIONS[z];
  const prog = clamp((yf - START_YEAR) / (END_YEAR - START_YEAR), 0, 1);
  let v = R.inf + (92 - R.inf) * (prog * prog * (3 - 2 * prog)) * 0.62;
  PROJECTS.forEach(p => { if (yf >= p.y && (p.r === '*' || p.r.includes(z))) v += p.v; });
  return clamp(v, 0, 100);
}
// 시군구·구역 값은 달마다 한 번 계산해 둔다
const UC = {key: null, pop: {}, inf: {}, dens: {}, port: {}, cx: {}, urb: {}, upop: {}, uinf: {}};
let CX_ALL = COMPLEXES; // 정해진 산업 단지(시군구) + 플레이어가 조성한 단지(S.cx, 구역)
function setDynCx(S) { CX_ALL = COMPLEXES.concat(S.cx || []); UC.key = null; if (typeof SITE !== 'undefined') SITE.t = -99; }
function ucache(yf) {
  const key = Math.round(yf * 12);
  if (UC.key === key) return UC;
  UC.key = key;
  const zp = (typeof zonePopNow === 'function' && zonePopNow(yf)) || regionPops(yf);
  const w = clamp((yf - START_YEAR) / (2020 - START_YEAR), 0, 1), sw = w * w * (3 - 2 * w);
  const zi = {}; ZIDS.forEach(z => { zi[z] = zoneInfra(z, yf); });
  const zd = {}; ZIDS.forEach(z => { zd[z] = {p: 0, a: 0}; });
  UIDS.forEach(u => {
    const z = U[u].z;
    const p = zp[z] * (SH60[u] * (1 - sw) + SH25[u] * sw);
    UC.upop[u] = p; zd[z].p += p; zd[z].a += U[u].a;
  });
  UIDS.forEach(u => {
    const z = U[u].z, zden = zd[z].p * 1e4 / Math.max(3, zd[z].a), uden = UC.upop[u] * 1e4 / Math.max(3, U[u].a);
    UC.uinf[u] = clamp(zi[z] + clamp(4 * Math.log2(uden / Math.max(1, zden)), -8, 8), 0, 100);
  });
  const cxBy = {}; CX_ALL.forEach(c => { if (yf >= c.y) (cxBy[c.r] = cxBy[c.r] || []).push(c); });
  const uport = {}; UIDS.forEach(u => { let pt = UNIT_PORT[u] || 0; PROJECTS.forEach(pj => { if (yf >= pj.y && pj.port && pj.port[u] != null) pt = Math.max(pt, pj.port[u]); }); uport[u] = pt; });
  const none = [];
  RIDS.forEach(r => {
    const D = DG[r], u = D.u;
    const p = UC.upop[u] * DSH[r];
    UC.pop[r] = p; UC.dens[r] = p * 1e4 / D.a;
    UC.inf[r] = clamp(UC.uinf[u] + (D.k === '동' ? 3 : D.k === '면' ? -6 : 0), 0, 100);
    UC.port[r] = D.c ? uport[u] : 0;
    UC.cx[r] = cxBy[r] ? (cxBy[u] || none).concat(cxBy[r]) : (cxBy[u] || none);
    const d = UC.dens[r];
    UC.urb[r] = d > 1500 ? 'm' : d > 150 ? 'c' : 'r';
  });
  return UC;
}
function infraOf(r, yf) { const c = ucache(yf); return DG[r] ? c.inf[r] : c.uinf[r]; }
function portOf(r, yf) { return ucache(yf).port[r] || 0; }
function urbanOf(r, yf) { return ucache(yf).urb[r]; }
function unitPop(r, yf) { const c = ucache(yf); return DG[r] ? c.pop[r] : c.upop[r]; }
function complexesOf(r, yf) { return isOv(r) ? [] : ucache(yf).cx[r] || CX_ALL.filter(c => c.r === r && yf >= c.y); }
function inComplex(r, type, yf) { return !isOv(r) && (ucache(yf).cx[r] || []).some(c => c.t.includes(type)); }
function regionCostMul(r, yf) { const u = urbanOf(r, yf); return u === 'm' ? 1.35 : u === 'c' ? 1.1 : 0.9; }
// 주의 도시화 단계(r 농촌·c 도시·m 대도시)는 연도에 따라 바뀐다(REGIONS[z].u = [[연도, 단계], ...])
function zoneU(z, yf) { const a = REGIONS[z].u; if (typeof a === 'string') return a; let v = a[0][1]; for (let i = 0; i < a.length; i++) if (yf >= a[i][0]) v = a[i][1]; return v; }
function zoneOpen(z, yf) { return yf >= (REGIONS[z].from || START_YEAR); } // 주(준주) 편입 뒤에만
function regionWageMul(z, yf) { const u = zoneU(z, yf); return u === 'm' ? 1.12 : u === 'c' ? 1.0 : 0.88; }
function zoneName(z) { return MAP.zones[z] ? MAP.zones[z].n : z; }
function isOv(r) { return r.startsWith('ov:'); }
// 해외 거점: 인건비(주재원·관리비 포함)와 판매 가격(현지 경쟁·물류·관세, 같은 상품을 많이 만들수록 하락)
function ovWage(r, yf) { return Math.max(0.3, kf(OV[r.slice(3)].wage, yf) * 1.15); }
function ovPrice(S, M, r, t) {
  const ovk = Math.max(1, (M.X || 0) * 0.5 + (M.fin || 0) * 0.15) * (OV[r.slice(3)].mkt || 1);
  return M.ref * clamp(0.9 - 0.5 * (M.ov || 0) / ovk, 0.45, 0.9) * (1 + modSum(S, 'ovP', r) + modSum(S, 'ovPT', t));
}

/* 정책 금융 창구(연방·주 정부의 저리 자금) */
const POLICY = [
  {n: '주 정부 내부 개선 채권', from: 1836, to: 1842, rate: 5, share: 0.4, types: ['railroad', 'shipping', 'construction']},
  {n: '태평양 철도법 정부 채권', from: 1862, to: 1874, rate: 6, share: 0.5, types: ['railroad', 'construction', 'steel']},
  {n: '전시 금융 공사(WFC)', from: 1918, to: 1921, rate: 5, share: 0.5, types: ['steel', 'shipyard', 'defense', 'aircraft', 'fertilizer', 'machinery', 'railroad']},
  {n: '재건 금융 공사(RFC)', from: 1932, to: 1941, rate: 4, share: 0.4, types: ['railroad', 'finance', 'construction', 'steel', 'airline']},
  {n: '국방 공장 공사(DPC)', from: 1940.5, to: 1946, rate: 2, share: 0.8, types: ['aircraft', 'defense', 'shipyard', 'steel', 'machinery', 'petrochem', 'auto', 'refinery', 'metalmine']},
  {n: '국방 생산법 융자', from: 1950.7, to: 1955, rate: 3, share: 0.5, types: ['steel', 'aircraft', 'defense', 'machinery', 'metalmine']},
  {n: '첨단 차량 제조 융자(ATVM)', from: 2009, to: 2013, rate: 3, share: 0.4, types: ['auto', 'battery']},
  {n: 'CHIPS법·인플레이션 감축법', from: 2022.6, to: 2027, rate: 3, share: 0.3, types: ['fab', 'battery', 'auto']}
];
// 민간에 열리는 해(그 전에는 사업 인가를 받을 수 없다)
const CHARTER_OPEN = {airline: 1926, internet: 1991};
// 규제 산업은 사업 인가에 영향력이 더 든다(연방·주 인가·면허)
const RESTRICTED = {finance: 1.6, railroad: 1.5, telecom: 2, airline: 1.8, defense: 1.8, oilgas: 1.2, gasfield: 1.2, refinery: 1.3, steel: 1.4, metalmine: 1.2};

/* ── 새 게임 ─────────────────────────────── */
function personName(S, female) { return pick(S, female ? NAMES.f : NAMES.m) + ' ' + pick(S, NAMES.sur); }
function surOf(n) { const a = String(n || '').replace(/\(.*\)/, '').trim().split(' '); let k = a.length - 1; while (k > 0 && /^(주니어|[0-9]+세|2세|3세)$/.test(a[k])) k--; return a[k] || n; }
function randTraits(S, n) {
  const keys = Object.keys(TRAITS); const out = [];
  while (out.length < n) { const k = pick(S, keys); if (!out.includes(k) && !(k === 'frugal' && out.includes('lavish')) && !(k === 'lavish' && out.includes('frugal'))) out.push(k); }
  return out;
}
function makePerson(S, sur, born, female) {
  const nm = pick(S, female ? NAMES.f : NAMES.m) + ' ' + sur;
  return {n: nm, born, f: !!female, tr: randTraits(S, 2), ab: 1 + Math.floor(rng(S) * 5)};
}
function makeHeirs(S, parent) {
  const sur = surOf(parent.n); const k = 2 + Math.floor(rng(S) * 2); const out = [];
  for (let i = 0; i < k; i++) out.push(makePerson(S, sur, parent.born + 24 + Math.floor(rng(S) * 12), rng(S) < 0.3));
  return out.sort((a, b) => a.born - b.born);
}
function newCompany(S, o) {
  return Object.assign({
    id: o.id, n: o.n, color: o.color || '#e8b04a', ai: !!o.ai, ct: o.ct || null, hq: mainSite(o.hq || 'ny-manhattan'),
    cash: o.cash != null ? o.cash : 600, bank: 0, policy: 0, policyR: 8, curb: 0, curbR: 40,
    ch: [], mono: [], brands: {}, techs: {}, rnd: {tgt: null, prog: 0, pct: 0},
    prosper: 40, gov: 50, opinion: 50, infl: 20, labor: 55, wagePol: 0, donate: 0, polf: 0, slush: 0, payout: 0, usePolicy: 1,
    ceo: null, heirs: [], gen: 1, family: 100, listed: false, alive: true, fin: {}, ttm: [], distress: 0,
    agg: o.agg || 1, plan: o.plan || [], from: o.from || START_YEAR, rank: 0, assets: 0, mcap: 0, hist: []
  }, o.extra || {});
}
function newGame(opt) {
  opt = opt || {};
  const S = {v: 3, t: 0, d: 1, rs: (opt.seed || (Date.now() & 0xffffff)) | 0, seed: opt.seed || 0, cos: {}, bld: [], nextB: 1,
    mkt: {}, reg: {}, mods: [], log: [], queue: [], evDone: {}, flags: {}, speed: 0, diff: opt.diff || 'normal', over: null, nat: {}};
  S.rs = (S.rs ^ 0x9E3779B9) | 0;
  GOODS.forEach(g => { S.mkt[g.id] = {p: g.p0 * kf(g.wp || [[0, 1]], START_YEAR), s: 0, d: 0, x: 0, m: 0, bg: 0, fin: 0, int: 0, h: []}; });
  ZIDS.forEach(z => { S.reg[z] = {pop: 0, lab: 0, emp: 0, wm: 1, staff: 1, inf: 0}; });
  updateMacro(S);
  const ct = CT[opt.ct || 'trade'];
  const hq = mainSite(opt.hq || ct.hq);
  const personMode = opt.mode === 'person';
  const P = newCompany(S, {id: 'p', n: opt.name || '애틀랜틱', color: '#f2c14e', ct: ct.id, hq, cash: opt.diff === 'easy' ? 1500 : opt.diff === 'hard' ? 300 : 700});
  P.ch = ct.types.slice();
  P.ceo = {n: opt.founder || personName(S), born: START_YEAR - 36 + Math.floor(rng(S) * 6), f: false, tr: opt.traits || randTraits(S, 2), ab: 3 + Math.floor(rng(S) * 2)};
  P.heirs = makeHeirs(S, P.ceo);
  S.cos.p = P;
  ct.start.forEach(([t, n]) => { const r = regionOk(S, t, hq) ? hq : (bestRegion(S, P, t, true) || hq); addBuilding(S, 'p', t, r, n, true); });
  AI_GROUPS.forEach(a => { // 실제 미국 기업(data.js) — 경영자·이름은 history.js가 연도에 맞춰 바꾼다
    const n0 = a.names ? a.names[0][1] : a.n;
    const C = newCompany(S, {id: a.id, n: n0, color: a.color, ai: true, ct: a.ct || null, hq: a.hq, agg: a.agg, plan: a.plan, from: a.from, cash: a.cash || 600});
    const c0 = a.ceos ? a.ceos[0] : [0, a.founder || '창업자', START_YEAR - 40];
    C.ceo = typeof realPerson === 'function' ? realPerson(c0[1], c0[2]) : {n: c0[1], born: c0[2], f: false, tr: randTraits(S, 2), ab: 3};
    C.heirs = []; C.real = true; C.script = !!a.ceos;
    if (a.ct) { C.ch = CT[a.ct].types.slice(); }
    (a.start || []).forEach(([t]) => { if (!C.ch.includes(t)) C.ch.push(t); });
    if (a.from && a.from > START_YEAR) { C.alive = false; C.dormant = true; }
    else (a.start || (a.ct ? CT[a.ct].start : [])).forEach(([t, n]) => { const hq = mainSite(a.hq, t); addBuilding(S, a.id, t, regionOk(S, t, hq) ? hq : (bestRegion(S, C, t, true) || hq), n, true); });
    S.cos[a.id] = C;
  });
  S.cos.gov = newCompany(S, {id: 'gov', n: '연방 정부', color: '#9aa4a8', ai: true, cash: 1e9});
  S.cos.gov.state = true;
  statePlan(S);
  if (typeof newMe === 'function') { // 개인(person.js)
    S.me = newMe(S, {person: P.ceo, heirs: P.heirs, mode: personMode ? 'person' : 'company', goal: opt.goal || (personMode ? 'rich' : 'corp'),
      cash: personMode ? (opt.diff === 'easy' ? 3000 : opt.diff === 'hard' ? 600 : 1500) : 50});
    if (personMode) {
      S.bld = S.bld.filter(b => b.o !== 'p');
      unfoundedP(S, false);
      S.log.push({t: 0, k: 'hist', m: `${START_YEAR}년 1월. ${S.me.person.n}이(가) 개인 재산 ${fmtMoney(S.me.cash)}을(를) 들고 ${regionName(hq)}에 왔습니다. 주식·부동산에 투자하거나 회사를 세울 수 있습니다.`});
    } else S.me.pcost = Math.max(0, equityOf(S, P));
  }
  if (!S.me || S.me.mode !== 'person') S.log.push({t: 0, k: 'hist', m: `${START_YEAR}년 1월. ${P.n} ${ct.n === '토건' ? '건설' : ct.id === 'rail' ? '철도' : '상사'}가 ${regionName(P.hq)}에서 문을 열었습니다.`});
  // 시작 가격을 안정시키려 몇 번 시장만 돌린다
  for (let i = 0; i < 6; i++) { produce(S); market(S, true); }
  settle(S); rankAll(S);
  S.cx = []; setDynCx(S);
  if (typeof popMonth === 'function') { ZPM = null; popMonth(S); }
  return S;
}
function regionName(r) { if (!r) return ''; if (isOv(r)) return OV[r.slice(3)].n; return DG[r] ? DG[r].n : U[r] ? U[r].n : (MAP.zones[r] ? MAP.zones[r].n : r); }

/* ── 건물 ───────────────────────────────── */
function addBuilding(S, o, t, r, n, instant) {
  let b = S.bld.find(x => x.o === o && x.t === t && x.r === r);
  if (!b) {
    const C = S.cos[o];
    b = {id: S.nextB++, o, t, r, lv: 0, pm: bestPM(S, C, t, r), u: 1, q: [], qc: 0, loss: 0, pr: 0, rev: 0, out: 0};
    S.bld.push(b);
  }
  if (instant) { b.lv += n; b.book = (b.book || 0) + n * BT[t].pm[b.pm].capex * (isOv(r) ? OV[r.slice(3)].cost : regionCostMul(r, yearF(S))); }
  return b;
}
// 기술을 일찍 연구했으면 그 생산 방식도 최대 TECH_AHEAD년 일찍 쓸 수 있다(플레이어만: AI는 연도에 맞춰 기술을 얻는다)
function earlyTech(C, tech, y, yf) { return !!(tech && C && !C.ai && C.techs[tech] != null && typeof TECH_AHEAD === 'number' && yf >= y - TECH_AHEAD); }
function pmAvail(S, C, t, i, r) {
  const pm = BT[t].pm[i]; const yf = yearF(S);
  if (pm.y > yf && !earlyTech(C, pm.tech, pm.y, yf)) return false;
  if (pm.tech && !(C && (C.techs[pm.tech] || C.state))) return false;
  if (pm.pv && C && !C.state && yf < pm.pv && !(C.privSteel)) return false;
  if (pm.coast && r && !isOv(r) && !DG[r].c) return false;
  return true;
}
function bestPM(S, C, t, r) {
  let best = 0;
  BT[t].pm.forEach((pm, i) => { if (pmAvail(S, C, t, i, r)) best = i; });
  return best;
}
function typeAvail(S, C, t) { return BT[t].pm.some((pm, i) => pmAvail(S, C, t, i, null)); }
function regionOk(S, t, r) {
  const B = BT[t];
  if (isOv(r)) { const ov = OV[r.slice(3)]; if (!ov) return false; return (!S || ovOpen(ov, yearF(S))) && (ov.types.includes(t) || (ov.res || []).includes(t)); } // 통상 조약 뒤, 닫힌 기간 밖에서만
  if (!DG[r] || B.ovOnly) return false;
  if (S && !zoneOpen(DG[r].z, yearF(S))) return false; // 아직 미국 영토가 아니다
  if (B.coast && !DG[r].c) return false;
  if (B.res && !(UNIT_RES[DG[r].u] || []).includes(B.res)) return false;
  if (B.res && S && UNIT_RES_Y[DG[r].u] && yearF(S) < (UNIT_RES_Y[DG[r].u][B.res] || 0)) return false; // 매장지 발견 전
  if (B.air && !(AIRPORTS[DG[r].u] && (!S || yearF(S) >= AIRPORTS[DG[r].u]))) return false;
  return true;
}
function totalLevels(S, o) { let n = 0; S.bld.forEach(b => { if (b.o === o) n += b.lv; }); return n; }
function queuedLevels(S, o) { let n = 0; S.bld.forEach(b => { if (b.o === o) n += b.q.length; }); return n; }
function buildCap(S, o) {
  const n = totalLevels(S, o);
  let c = 2 + Math.floor(Math.sqrt(n) * 1.6);
  S.bld.forEach(b => { if (b.o === o && b.t === 'construction') c += Math.ceil(b.lv / 2); });
  return c;
}
function coFx(S, C) { // 회사에 걸린 효과 합계
  const fx = {};
  const add = o => { for (const k in o) fx[k] = (fx[k] || 0) + o[k]; };
  if (C.ceo) C.ceo.tr.forEach(k => add(TRAITS[k].fx));
  for (const k in C.techs) if (TK[k] && TK[k].fx) add(TK[k].fx);
  if (C.ct && C.prosper >= 70) add(CT[C.ct].fx);
  S.mods.forEach(m => { if (m.co === C.id || (!m.co && !m.reg)) add(m.cfx || {}); });
  if (C.ex && typeof exFx === 'function') add(exFx(C));
  return fx;
}
function buildCost(S, C, t, r, pmI) {
  const pm = BT[t].pm[pmI == null ? bestPM(S, C, t, r) : pmI];
  const fx = C ? coFx(S, C) : {};
  const yf = yearF(S);
  let k = isOv(r) ? OV[r.slice(3)].cost * (1 + (fx.overseasCost || 0)) : regionCostMul(r, yf);
  if (!isOv(r) && inComplex(r, t, yf)) k *= 0.9;
  k *= 1 + (fx.buildCost || 0);
  S.mods.forEach(m => { if (m.capex && m.capex[t]) k *= 1 + m.capex[t]; if (m.capex && m.capex['*']) k *= 1 + m.capex['*']; });
  if (!isOv(r) && typeof govCapexMul === 'function') k *= govCapexMul(S, r);
  if (!isOv(r) && typeof traitCapex === 'function') k *= Math.max(0.5, 1 + traitCapex(r, t, yf));
  S.mods.forEach(m => { if (m.capexR && m.capexR[r] && (!m.co || (C && m.co === C.id))) k *= 1 + m.capexR[r]; });
  let months = Math.round(BT[t].m * (1 + (fx.buildTime || 0)));
  return {cost: pm.capex * k, months: Math.max(2, months), pm: pm.i};
}
function policyFor(S, C, t) {
  const yf = yearF(S);
  if (!C || C.state || (C.gov < 35 && !C.ai)) return null;
  return POLICY.find(p => yf >= p.from && yf < p.to && p.types.includes(t)) || null;
}
function canBuild(S, C, t, r) {
  if (C.unfounded) return {ok: false, why: '먼저 회사를 세우세요'};
  if (!C.ch.includes(t)) return {ok: false, why: '사업 인가가 없습니다'};
  if (!typeAvail(S, C, t)) return {ok: false, why: '아직 이 업종의 기술이 없습니다'};
  if (!regionOk(S, t, r)) return {ok: false, why: BT[t].coast ? '해안 지역에만 지을 수 있습니다' : BT[t].air ? '공항이 있는 도시권에만 지을 수 있습니다' : BT[t].res ? resName(BT[t].res) + '이(가) 발견된 곳에만 지을 수 있습니다' : '이 거점에는 지을 수 없습니다'};
  const mono = Object.values(S.cos).find(x => x !== C && x.alive && x.mono.includes(t));
  if (mono) return {ok: false, why: `${mono.n}의 독점 사업입니다`};
  if (queuedLevels(S, C.id) >= buildCap(S, C.id)) return {ok: false, why: `동시 공사 한도(${buildCap(S, C.id)})에 찼습니다`};
  const bc = buildCost(S, C, t, r);
  return Object.assign({ok: true}, bc, {policy: policyFor(S, C, t)});
}
function build(S, o, t, r, n) {
  const C = S.cos[o];
  n = n || 1;
  let done = 0;
  for (let i = 0; i < n; i++) {
    const c = canBuild(S, C, t, r);
    if (!c.ok) break;
    const b = addBuilding(S, o, t, r, 0);
    if (b.lv === 0 && b.q.length === 0) b.pm = c.pm;
    b.q.push(c.months);
    b.qc += c.cost / c.months;
    b.qcost = (b.qcost || 0) + c.cost;
    done++;
  }
  return done;
}
function cancelBuild(S, b) { // 공사 중인 마지막 단계를 취소(들어간 돈은 돌려받지 못함)
  if (!b.q.length) return;
  const per = b.qc / b.q.length;
  b.q.pop(); b.qc -= per;
  if (b.qc < 1e-9) b.qc = 0;
}
function upgradeCost(S, C, b, i) {
  const now = BT[b.t].pm[b.pm], nw = BT[b.t].pm[i];
  const k = buildCost(S, C, b.t, b.r, i).cost / nw.capex;
  return b.lv * Math.max(nw.capex * 0.25, (nw.capex - now.capex * 0.6)) * k;
}
function upgradePM(S, b, i) {
  const C = S.cos[b.o];
  if (!pmAvail(S, C, b.t, i, b.r) || i === b.pm) return false;
  const cost = i > b.pm ? upgradeCost(S, C, b, i) : 0;
  if (C.cash < cost && !C.ai) return false;
  C.cash -= cost; b.pm = i; b.retool = 3;
  b.book = (b.book || 0) + cost;
  return true;
}
function sellLevels(S, b, n, price) { // 매각·폐쇄: 장부가의 일부를 돌려받는다
  n = Math.min(n, b.lv);
  const C = S.cos[b.o];
  const per = levelBook(S, b);
  const got = price != null ? price : per * n * 0.35;
  C.cash += got; b.lv -= n;
  b.book = (b.book || 0) * b.lv / (b.lv + n);
  if (b.lv <= 0 && !b.q.length) S.bld.splice(S.bld.indexOf(b), 1);
  return got;
}
function levelBook(S, b) { // 1단계 장부가(실제로 들인 돈에서 감가상각을 뺀 값)
  if (b.lv > 0 && b.book > 0) return b.book / (b.lv + b.q.length);
  const pm = BT[b.t].pm[b.pm]; return pm.capex * (isOv(b.r) ? OV[b.r.slice(3)].cost : regionCostMul(b.r, yearF(S))) * 0.7;
}

/* ── 사업 인가·독점·브랜드 ─────────────────── */
function charterCost(S, C, t) {
  const yf = yearF(S);
  let c = 25 * (1 + 0.3 * Math.max(0, C.ch.length - 2)) * (RESTRICTED[t] || 1);
  const fx = coFx(S, C);
  c *= 1 + (fx.charterCost || 0);
  if (typeof govCharterMul === 'function') c *= govCharterMul(S);
  if (C.gov < 30) c *= 1.5;
  return Math.round(c);
}
function charterBlock(S, C, t) {
  const yf = yearF(S);
  if (C.ch.includes(t)) return '이미 인가를 받았습니다';
  if (CHARTER_OPEN[t] && yf < CHARTER_OPEN[t]) return `${CHARTER_OPEN[t]}년부터 민간에 열립니다`;
  if (!typeAvail(S, C, t)) { const pm = BT[t].pm[0]; return pm.tech ? `기술 "${TK[pm.tech].n}"이(가) 필요합니다` : `${pm.y}년부터 가능합니다`; }
  if ((RESTRICTED[t] || 1) >= 1.8 && C.gov < 45) return '정부 관계가 45 이상이어야 합니다';
  return null;
}
function buyCharter(S, C, t) {
  if (charterBlock(S, C, t)) return false;
  const c = charterCost(S, C, t);
  if (C.infl < c) return false;
  C.infl -= c; C.ch.push(t);
  if (!C.ai) logMsg(S, 'biz', `사업 인가: ${BT[t].n}. 이제 ${BT[t].aff} 계열사를 거느릴 수 있습니다.`);
  return true;
}
function monoCost(S, C, t) { return Math.round(60 + 12 * C.mono.length); }
function monoBlock(S, C, t) {
  if (yearF(S) >= 1890.5) return '셔먼 반독점법(1890) 이후 독점은 허용되지 않습니다';
  if (!C.ch.includes(t)) return '먼저 사업 인가가 필요합니다';
  if (Object.values(S.cos).some(x => x.alive && x.mono.includes(t))) return '이미 독점 인가가 나갔습니다';
  if (C.gov < 60) return '정부 관계가 60 이상이어야 합니다';
  if (shareOf(S, C.id, BT[t].g) < 0.3) return '국내 생산 점유율 30% 이상이어야 합니다';
  return null;
}
function buyMono(S, C, t) {
  if (monoBlock(S, C, t)) return false;
  const c = monoCost(S, C, t); if (C.infl < c) return false;
  C.infl -= c; C.mono.push(t); C.opinion -= 4;
  logMsg(S, 'biz', `독점 인가: ${BT[t].n}. 다른 기업은 이 업종에 새로 투자할 수 없습니다.`);
  return true;
}
function brandSlots(S, C) { const fx = coFx(S, C); return (C.techs.expmkt ? 1 : 0) + (fx.brandSlots || 0) + (C.prosper >= 85 ? 1 : 0); }
function brandBlock(S, C, g) {
  if (C.brands[g]) return '이미 브랜드가 있습니다';
  if (!C.techs.expmkt) return '기술 "해외 판로 개척"이 필요합니다';
  if (Object.keys(C.brands).length >= brandSlots(S, C)) return '브랜드 칸이 모자랍니다';
  if (C.prosper < 60) return '번영도 60 이상이어야 합니다';
  if (shareOf(S, C.id, g) < 0.2) return '국내 생산 점유율 20% 이상이어야 합니다';
  return null;
}
function brandCost(S, C) { return 40 + 15 * Object.keys(C.brands).length; }
function launchBrand(S, C, g, name) {
  if (brandBlock(S, C, g)) return false;
  const c = brandCost(S, C); if (C.infl < c) return false;
  C.infl -= c; C.brands[g] = {n: name || (C.n + ' ' + GD[g].n), since: S.t};
  C.opinion += 2;
  logMsg(S, 'biz', `브랜드 출시: "${C.brands[g].n}" — ${GD[g].n}을(를) 더 비싸게 팝니다.`);
  return true;
}
function shareOf(S, o, g) {
  let mine = 0, all = 0;
  S.bld.forEach(b => { if (BT[b.t].g === g && !isOv(b.r)) { all += b.out; if (b.o === o) mine += b.out; } });
  return all > 0 ? mine / all : 0;
}

/* ── 연구 ───────────────────────────────── */
function techBlock(S, C, id) {
  const T = TK[id];
  if (C.techs[id]) return '이미 보유';
  const ahead = typeof TECH_AHEAD === 'number' ? TECH_AHEAD : 0;
  if (yearF(S) < T.y - ahead) return `${T.y - ahead}년부터 연구할 수 있습니다(연구 가능 ${T.y}년, ${ahead}년까지 앞당길 수 있음)`;
  const miss = (T.reqs || (T.req ? [T.req] : [])).filter(r => C.techs[r] == null);
  if (miss.length) return `먼저 ${miss.map(r => '"' + TK[r].n + '"').join(', ')}이(가) 필요합니다`;
  return null;
}
function techCost(S, C, id) { // AI가 이미 가진 기술은 싸진다(기술 확산)
  const T = TK[id]; const yf = yearF(S);
  let c = T.cost;
  if (yf >= T.ai) c *= 0.5;
  if (yf >= T.ai + 5) c *= 0.5;
  if (yf < T.y && typeof TECH_AHEAD_COST === 'number') c *= 1 + TECH_AHEAD_COST * (T.y - yf); // 시대를 앞선 연구는 비싸다
  return c;
}

/* ── 거시·지역 갱신 ─────────────────────── */
function updateMacro(S) {
  const yf = yearF(S);
  const N = S.nat;
  N.yf = yf; N.pop = popNat(yf); N.gdp = gdpIdx(yf); N.gdppc = gdppc(yf);
  N.wage = wageBase(yf);
  let rateAdd = 0, inflAdd = 0;
  S.mods.forEach(m => { if (m.rate) rateAdd += m.rate; if (m.infl) inflAdd += m.infl; });
  N.rate = kf(MACRO.rate, yf) + rateAdd; N.infl = kf(MACRO.infl, yf) + inflAdd;
  if (typeof finMacro === 'function') finMacro(S, yf);
  N.per = kf(MACRO.per, yf); N.tax = kf(MACRO.tax, yf) / 100; N.lev = kf(MACRO.lev, yf);
  N.growth = MACRO.growth[Math.floor(yf)] || 0;
  const pops = typeof zonePopsS === 'function' ? zonePopsS(S, yf) : regionPops(yf); const ind = kf(MACRO.indShare, yf);
  ZIDS.forEach(z => {
    const R = S.reg[z];
    R.pop = pops[z]; R.lab = pops[z] * 1e4 * ind; R.inf = zoneInfra(z, yf);
  });
  ucache(yf);
}

/* ── 생산 ───────────────────────────────── */
function modSum(S, key, sub) { let v = 0; S.mods.forEach(m => { if (m[key]) { if (m[key][sub] != null) v += m[key][sub]; if (m[key]['*'] != null) v += m[key]['*']; } }); return v; }
function throughput(S, b, C, fx) {
  const B = BT[b.t]; const cat = GD[B.g].c; const yf = yearF(S);
  let tp = 1 + 0.04 + C.prosper * 0.0011;
  if (C.state) tp = 1;
  tp += Math.min(0.01 * Math.max(0, b.lv - 1), 0.25); // 규모의 경제
  if (!isOv(b.r)) {
    if (inComplex(b.r, b.t, yf)) tp += 0.2;
    if (b.t === 'hotel' && TOUR_SPOTS.includes(DG[b.r].u)) tp += 0.15;
    if (typeof traitTp === 'function') tp += traitTp(b.r, b.t, yf); // 지역 특성(regions.js)
    if (cat !== 'srv') tp += (infraOf(b.r, yf) - 50) / 250;
    if (B.port) tp += 0.05 * portOf(b.r, yf);
    if (b.r === C.hq) tp += 0.03; else if (DG[C.hq] && DG[b.r].u === DG[C.hq].u) tp += 0.02; else if (DG[C.hq] && DG[b.r].z === DG[C.hq].z) tp += 0.01;
  } else tp -= 0.2; // 해외: 현지 숙련도·관리 부담
  if (cat === 'light') tp += (fx.lightTp || 0);
  if (cat === 'heavy' || b.t === 'machinery' || b.t === 'shipyard') tp += (fx.heavyTp || 0);
  if (cat !== 'srv') tp += (fx.mfgTp || 0);
  tp += fx['tp_' + b.t] || 0; // 업종별 기술
  if (!C.state) spmOpts(S, C, b.t).forEach(o => { tp += o.tp || 0; }); // 동력·물류
  if (C.ceo) tp += (C.ceo.ab - 3) * 0.02;
  if (C.prosper < 20) tp -= 0.05;
  if ((CT[C.ct] || {}).fx && C.prosper >= 70 && CT[C.ct].fx.consTp && GD[B.g].cons) tp += CT[C.ct].fx.consTp;
  tp += modSum(S, 'tp', b.t) + modSum(S, 'tpCat', cat);
  S.mods.forEach(m => { if (m.strike && m.co === C.id && m.strike === b.t) tp -= 0.35; });
  if (b.retool) tp *= 0.5;
  return Math.max(0.1, tp);
}
/* 보조 생산 방식(data2.js의 SPM): 계열사(업종)마다 동력·물류·자동화 */
function spmAvail(S, C, key, i, t) {
  const G = SPM[key], o = G.opts[i]; if (!o) return false;
  if (!G.cats.includes(GD[BT[t].g].c)) return i === 0;
  if (o.y > yearF(S) && !earlyTech(C, o.tech, o.y, yearF(S))) return false;
  if (o.tech && !(C && (C.techs[o.tech] || C.state))) return false;
  return true;
}
function spmBest(S, C, key, t) { let k = 0; SPM[key].opts.forEach((o, i) => { if (spmAvail(S, C, key, i, t)) k = i; }); return k; }
function spmSel(S, C, t) { // {en, lg, au} 번호
  C.spm = C.spm || {};
  if (!C.spm[t]) { C.spm[t] = {}; SPM_KEYS.forEach(k => { C.spm[t][k] = spmBest(S, C, k, t); }); }
  return C.spm[t];
}
function spmOpts(S, C, t) { const sel = spmSel(S, C, t); return SPM_KEYS.map(k => SPM[k].cats.includes(GD[BT[t].g].c) ? SPM[k].opts[sel[k]] || SPM[k].opts[0] : null).filter(Boolean); }
function spmCost(S, C, t) { let c = 0; S.bld.forEach(b => { if (b.o === C.id && b.t === t) c += b.lv * BT[t].pm[b.pm].capex * 0.04; }); return c; }
// 해외 자원 개발 판매 가격: 세계 가격 × 포화(우리나라 소비량의 30%를 넘게 들여오면 값이 깎인다)
function resPrice(S, g, r) {
  const M = S.mkt[g], use = Math.max(1, (M.int || 0) + (M.fin || 0));
  const k = ((S._ov || {})[g] || 0) / use;
  return M.p * clamp(1.05 - 0.8 * Math.max(0, k - 0.3), 0.35, 1.05) * (1 + modSum(S, 'ovP', r));
}
function produce(S) {
  const yf = yearF(S);
  const sup = {}, int = {}, ovOut = {};
  GOODS.forEach(g => { sup[g.id] = 0; int[g.id] = 0; ovOut[g.id] = 0; });
  // 지역 고용 수요
  ZIDS.forEach(z => { S.reg[z].emp = 0; });
  S._own = new Map(); S._sites = {};
  S.bld.forEach(b => {
    S._own.set(b.o + '|' + b.t + '|' + b.r, b.lv);
    if (!isOv(b.r)) { const k = b.o + '|' + b.t; (S._sites[k] = S._sites[k] || []).push(b.r); }
    if (b.lv > 0 && !isOv(b.r)) S.reg[DG[b.r].z].emp += b.lv * workersPer(BT[b.t].pm[b.pm], yf) * (0.4 + 0.6 * b.u);
  });
  if (typeof popLabor === 'function') popLabor(S, yf); // 직종별 노동 시장(pop.js)
  else ZIDS.forEach(z => {
    const R = S.reg[z]; const ratio = R.lab > 0 ? R.emp / R.lab : 9;
    R.staff = ratio > 1 ? 1 / ratio : 1;
    R.wm = regionWageMul(z, yf) * (1 + 0.6 * clamp(ratio - 0.75, 0, 1));
  });
  const fxC = {};
  for (const id in S.cos) fxC[id] = coFx(S, S.cos[id]);
  S.bld.forEach(b => {
    if (b.lv <= 0 || (isOv(b.r) && !ovOpen(OV[b.r.slice(3)], yf))) { b.out = 0; b.used = null; b.k = 0; if (b.staff == null) b.staff = 1; return; } // 닫힌 나라의 공장은 멈춘다
    const C = S.cos[b.o]; const pm = BT[b.t].pm[b.pm];
    const staff = isOv(b.r) ? 1 : zStaffOf(S, b.r, b.t);
    const tp = throughput(S, b, C, fxC[b.o]);
    const k = b.lv * tp * staff * b.u;
    b.tp = tp; b.staff = staff;
    b.out = pm.out * k;
    b.k = k;
    const g = BT[b.t].g;
    // 보조 생산 방식이 쓰는 상품(매출 대비 비율 → 그 해 기준 가격으로 물량)
    b.spq = null;
    if (!C.state) spmOpts(S, C, b.t).forEach(o => { for (const i in o.inp) { const q = o.inp[i] * b.out * baseRef(g, yf) / baseRef(i, yf); (b.spq = b.spq || {})[i] = (b.spq[i] || 0) + q; int[i] += q; } });
    if (isOv(b.r)) ovOut[g] += b.out; else sup[g] += b.out;
    for (const i in pm.inpU) int[i] += pm.inpU[i] * k;
    int.power += pm.pwU * k;
  });
  // 공사 중 투자 수요(건설·기계·철강·시멘트)와 앞으로 늘어날 공급
  const queued = {}; GOODS.forEach(g => { queued[g.id] = 0; });
  S.bld.forEach(b => {
    if (!b.q.length) return;
    if (!isOv(b.r)) queued[BT[b.t].g] += b.q.length * BT[b.t].pm[b.pm].out * (b.tp || 1.15);
    const pay = b.qc;
    int.construction += 0.42 * pay / S.mkt.construction.p;
    int.machinery += 0.25 * pay / S.mkt.machinery.p;
    int.steel += 0.08 * pay / S.mkt.steel.p;
    int.cement += 0.05 * pay / S.mkt.cement.p;
  });
  S._sup = sup; S._int = int; S._ov = ovOut; S._q = queued;
}
function refPrice(S, g, yf) {
  const G = GD[g];
  let p = G.p0 * kf(G.wp || [[0, 1]], yf);
  if (G.link) { const src = GD[G.link[0]]; p *= (1 - G.link[1]) + G.link[1] * kf(src.wp, yf) * (1 + modSum(S, 'wp', src.id)); }
  p *= 1 + modSum(S, 'wp', g);
  return p;
}
function market(S, quiet) {
  const yf = yearF(S);
  GOODS.forEach(G => {
    const g = G.id, M = S.mkt[g];
    const pref = refPrice(S, g, yf);
    M.ref = pref;
    if (G.importOnly || G.util) {
      M.p = G.importOnly ? pref * Math.pow(S.nat.rx || 1, 0.7) : pref; M.s = S._int[g]; M.d = S._int[g]; M.fin = 0; M.int = S._int[g]; M.x = 0; M.m = G.importOnly ? S._int[g] : 0; M.bg = G.util ? S._int[g] : 0; M.bal = 0;
      return;
    }
    const pr = M.p / pref;
    // 시장 규모(키프레임)는 금액이므로 기준 가격으로 나눠 물량으로 바꾼다
    const qref = baseRef(g, yf);
    let fin = kf0(G.dom, yf) * B2U / qref * Math.max(0.1, 1 + modSum(S, 'dem', g));
    if (G.cons) fin *= clamp(1 - 0.3 * (pr - 1), 0.6, 1.25) * (S.nat.dMul || 1);
    const intD = S._int[g];
    const bgShare = kf(G.bg || [[0, 0]], yf);
    const X = kf0(G.exp, yf) * B2U / qref * Math.max(0, 1 + modSum(S, 'exp', g)) * Math.pow(S.nat.rx || 1, 0.5) * (typeof tradeMul === 'function' ? tradeMul(S, g) : 1); // 달러 약세면 수출 수요가 는다 · 시장별 FTA·통상 장벽(trade.js)
    // 기타 생산자(중소기업·농가·외국계·이 게임에 나오지 않는 기업)가 최종 수요의 bg 비율(+나머지의 40%)과 중간재 수요의 45%를 채운다
    const bgS = G.bgAll ? bgShare : bgShare + (1 - bgShare) * 0.4;
    const bg = (G.bgAll ? (fin + intD + (G.bgX ? X : 0)) * bgS : (fin + X) * bgS + intD * 0.45) * clamp(0.6 + 0.4 * pr, 0.7, 1.25);
    const sd = S._sup[g];
    const short = Math.max(0, fin + intD - sd - bg);
    const imp = clamp(kf(G.imp || [[0, 0]], yf) + modSum(S, 'imp', g) + (typeof importOpen === 'function' ? importOpen(S) : 0), 0, 1);
    const m = imp * short;
    const B = fin + intD + X, Sp = sd + bg + m;
    const bal = (B - Sp) / Math.max(B, Sp, 1e-6);
    const target = pref * (1 + 0.75 * clamp(bal, -1, 1));
    M.p += (target - M.p) * (quiet ? 0.6 : 0.3);
    M.s = sd; M.fin = fin; M.int = intD; M.d = fin + intD; M.bg = bg; M.m = m; M.bal = bal;
    M.x = clamp(sd + bg + m - fin - intD, 0, X); M.X = X;
    M.ov = S._ov[g]; M.q = S._q[g];
    // 공사 중인 물량이 다 지어졌을 때의 예상 가격(투자 판단용)
    const S2 = Sp + M.q, bal2 = (B - S2) / Math.max(B, S2, 1e-6);
    M.pp = Math.min(M.p, pref * (1 + 0.75 * clamp(bal2, -1, 1)));
  });
}

/* ── 손익 ───────────────────────────────── */
function exportShare(S, g) { const M = S.mkt[g]; const tot = M.s + M.bg + M.m; return tot > 0 ? M.x / tot : 0; }
function settle(S) {
  const yf = yearF(S); const W = S.nat.wage;
  const fxC = {}; for (const id in S.cos) fxC[id] = coFx(S, S.cos[id]);
  for (const id in S.cos) { S.cos[id].f = {rev: 0, inp: 0, raw: 0, wage: 0, maint: 0, op: 0, capex: 0, mkt: 0, ovPr: 0, ovTax: 0, minority: 0}; }
  const MG = typeof mgPrice === 'function';
  S.bld.forEach(b => {
    const C = S.cos[b.o], F = C.f, fx = fxC[b.o];
    const B = BT[b.t], pm = B.pm[b.pm], g = B.g, M = S.mkt[g];
    if (b.retool) b.retool--;
    if (b.lv > 0) {
      let price = M.p;
      if (isOv(b.r) && BT[b.t].resdev) price = resPrice(S, g, b.r) * (1 + (fx.resTp || 0)); // 자원 개발: 세계 가격(포화)
      else if (isOv(b.r)) {
        price = ovPrice(S, M, b.r, b.t);
      } else {
        let xp = 0; if (!C.state) spmOpts(S, C, b.t).forEach(o => { xp += o.xp || 0; });
        price *= 1 + exportShare(S, g) * ((fx.exportP || 0) + xp + (C.net && typeof netPriceBonus === 'function' ? netPriceBonus(S, C) : 0));
        if (GD[g].cons) price *= 1 + (C.opinion - 50) / 600;
      }
      if (C.brands[g]) price *= 1.15 + (fx.brandP || 0);
      if (fx['px_' + g]) price *= 1 + fx['px_' + g]; // 기술 가격 보너스
      S.mods.forEach(m => { if (m.co === C.id && m.price && m.price[g]) price *= 1 + m.price[g]; });
      if (MG && C.pol) price *= mgPrice(C, b.t); // 마케팅(mgmt.js)
      const rev = b.out * price;
      let inp = 0;
      for (const i in pm.inpU) {
        let c = pm.inpU[i] * b.k * S.mkt[i].p;
        if ((i === 'coal' || i === 'fuel' || i === 'crude') && fx.energyCost) c *= 1 + fx.energyCost;
        inp += c;
      }
      inp += pm.pwU * b.k * S.mkt.power.p * (1 + (fx.energyCost || 0) * 0.5);
      if (b.spq) for (const i in b.spq) inp += b.spq[i] * S.mkt[i].p * ((i === 'coal' || i === 'fuel' || i === 'lng' || i === 'power') ? 1 + (fx.energyCost || 0) : 1);
      const raw = pm.rawV * b.k * Math.pow(S.nat.rx || 1, 0.4); // 수입 원료는 환율을 탄다
      let wm = isOv(b.r) ? ovWage(b.r, yf) : zWmOf(S, b.r, b.t) * (urbanOf(b.r, yf) === 'm' ? 1.04 : urbanOf(b.r, yf) === 'r' ? 0.97 : 1);
      if (GD[g].c === 'light' && fx.lightWage) wm *= 1 + fx.lightWage;
      wm *= 1 + 0.1 * (C.wagePol || 0);
      let au = MG && C.pol ? mgWork(C, b.t) : 1;
      if (!C.state) spmOpts(S, C, b.t).forEach(o => { if (o.wk) au *= o.wk; }); // 자동화
      if (MG && C.pol) wm *= mgWage(C, b.t);
      if (!isOv(b.r) && typeof traitWage === 'function') wm *= 1 + traitWage(b.r, yf);
      const workers = b.lv * workersPer(pm, yf) * (b.staff ?? 1) * (0.4 + 0.6 * b.u) * au; // 닫힌 나라에서 막 완공돼 한 번도 가동하지 않은 공장은 staff가 없다
      const wage = workers * W * wm;
      const maint = b.lv * pm.maint * (isOv(b.r) ? 1.2 : 1) * (MG && C.pol ? mgMaint(C, b.t) : 1);
      const mk = MG && C.pol ? rev * mgMkt(C, b.t) : 0;
      const pr = rev - inp - raw - wage - maint - mk;
      F.mkt += mk;
      if (isOv(b.r) && MG) { F.ovPr += pr; if (pr > 0) F.ovTax += pr * ovTax(b.r, yf); }
      if (C.sub && C.sub[b.t] && pr > 0) F.minority += pr * C.sub[b.t].f;
      b.rev = rev; b.pr = pr; b.workers = workers; b.price = price;
      b.margin = rev > 0 ? pr / rev : -1;
      F.rev += rev; F.inp += inp; F.raw += raw; F.wage += wage; F.maint += maint;
      // 가동률: 적자면 줄이고, 흑자면 늘린다
      if (!C.state) {
        const varCost = inp + raw + wage * 0.6;
        if (rev < varCost * 0.98) { b.u = Math.max(0.3, b.u - 0.08); b.loss++; }
        else { b.u = Math.min(1, b.u + 0.06); if (pr > 0) b.loss = Math.max(0, b.loss - 1); else b.loss++; }
      }
    } else { b.rev = 0; b.pr = 0; b.workers = 0; }
    b.book = (b.book || 0) * 0.9961; // 감가상각 연 4.6%
    F.op = F.rev - F.inp - F.raw - F.wage - F.maint;
    // 공사 진행
    if (b.acc > 0) { // 이번 달 하루하루 쌓인 공사비를 치른다
      const spent = b.acc; b.acc = 0;
      let pay = spent;
      F.capex += pay;
      const pol = policyFor(S, C, b.t);
      if (pol && C.usePolicy && !C.state) {
        const lim = C.ai ? Math.min(creditLimit(S, C), (C.tDebt || 0) * 1.15) : creditLimit(S, C) * 1.3;
        const amt = pay * pol.share;
        if (debtOf(C) + amt <= lim) {
          C.policyR = (C.policyR * C.policy + pol.rate * amt) / Math.max(1e-9, C.policy + amt);
          C.policy += amt; pay -= amt; F.policyNew = (F.policyNew || 0) + amt;
        }
      }
      C.cash -= pay;
      b.book = (b.book || 0) + spent;
      b.qcost = Math.max(0, (b.qcost || 0) - spent);
    }
  });
}
function debtOf(C) { return C.bank + C.policy + C.curb + (typeof usdW === 'function' ? usdW(C) + bondSum(C) : 0); } // 은행·정책 금융·사채·외화 차입·회사채
function bookOf(S, C) { let v = 0; S.bld.forEach(b => { if (b.o === C.id) v += b.book || 0; }); return v; } // 공사 중인 투자분 포함
function wipOf(S, C) { return 0; }
function equityOf(S, C) { return bookOf(S, C) + wipOf(S, C) + C.cash - debtOf(C); }
function creditLimit(S, C) { return Math.max(0, equityOf(S, C)) * S.nat.lev * (C.state ? 100 : 1) + 20; }
function bankRate(S, C) {
  const eq = Math.max(1, equityOf(S, C));
  const dr = debtOf(C) / eq;
  const fx = coFx(S, C);
  const spread = equityOf(S, C) <= 0 ? 8 : Math.min(8, Math.max(0, dr - 2) * 1.2);
  const sp = C.rating && typeof R_SPREAD !== 'undefined' ? R_SPREAD[C.rating] : 1 + spread; // 신용 등급 가산 금리(fin.js)
  return S.nat.rate + sp + (fx.rateAdj || 0) + (C.gov < 25 ? 1 : 0);
}
function borrow(S, C, amt) {
  const room = creditLimit(S, C) - debtOf(C);
  amt = Math.min(amt, room);
  if (amt <= 0) return 0;
  C.bank += amt; C.cash += amt; return amt;
}
function repay(S, C, amt) {
  amt = Math.min(amt, Math.max(0, C.cash));
  const order = ['curb', 'bank', 'policy'];
  let left = amt;
  order.forEach(k => { const x = Math.min(left, C[k]); C[k] -= x; left -= x; });
  C.cash -= amt - left;
  return amt - left;
}
function companyMonth(S, C) {
  const F = C.f, N = S.nat, fx = coFx(S, C);
  if (C.state) { C.cash = 1e9; return; }
  // 이자·물가
  // 금액은 실질 가치로 다룬다: 빚은 만기마다 다시 빌린다고 보고, 명목 금리에서 물가 상승률을 뺀 실질 금리만 현금으로 낸다.
  // 실질 금리가 마이너스면(1970년대 정책 금융) 그만큼 빚의 실질 가치가 줄어든다.
  const br = bankRate(S, C), inf = N.infl;
  let interest = 0;
  [['bank', br], ['policy', C.policyR], ['curb', C.curbR]].forEach(([k, r]) => {
    const real = r - inf;
    if (real >= 0) interest += C[k] * real / 1200;
    else C[k] *= 1 + real / 1200;
  });
  F.nomInterest = C.bank * br / 1200 + C.policy * C.policyR / 1200 + C.curb * C.curbR / 1200;
  if (typeof finInterest === 'function') { const fi = finInterest(S, C); interest += fi.interest; F.nomInterest += fi.nom; }
  const depR = Math.max(0.5, N.rate - 4);
  const cashInt = C.cash > 0 ? C.cash * (depR - inf) / 1200 : 0;
  F.interest = interest; F.cashInt = cashInt;
  F.op = F.rev - F.inp - F.raw - F.wage - F.maint - (F.mkt || 0);
  // 본사 비용: 기업이 커질수록 관리 비용 비율이 오른다(대기업병)
  const lvAll = totalLevels(S, C.id);
  C.ohRate = 0.025 + 0.012 * Math.max(0, Math.log2(Math.max(1, lvAll) / 40));
  F.overhead = F.rev * C.ohRate * (1 + (fx.overhead || 0)) * (C.holding ? 0.85 : 1) + (C.net && typeof netUpkeep === 'function' ? F.rev * netUpkeep(C) : 0) + (!C.ai && typeof exCost === 'function' ? exCost(S, C) : 0);
  if (!C.ai && !C.rnd.tgt && C.rnd.q && C.rnd.q.length && typeof techQueueNext === 'function') C.rnd.tgt = techQueueNext(S, C); // 대기열에서 이제 연구할 수 있게 된 기술
  F.rnd = C.ai || !C.rnd.tgt ? 0 : F.rev * C.rnd.pct / 100;
  F.donate = F.rev * C.donate / 100;
  F.polf = F.rev * C.polf / 100;
  const pre = F.op - interest + cashInt - F.overhead - F.rnd - F.donate - F.polf - (F.minority || 0);
  // 해외 법인 이익은 현지 법인세로, 나머지는 국내 법인세로
  const ovP = F.ovPr || 0, dom = pre - ovP;
  F.tax = (dom > 0 ? dom * N.tax : 0) + (F.ovTax || 0) * (ovP > 0 ? 1 : 0);
  if (pre <= 0) F.tax = 0;
  F.net = pre - F.tax;
  C.cash += F.net;
  C.ttm.push(F.net); if (C.ttm.length > 12) C.ttm.shift();
  // 연구
  if (!C.ai && C.rnd.tgt) {
    let eff = 1 + (fx.rnd || 0);
    if (COMPLEXES.some(c => c.rnd && c.r === C.hq && N.yf >= c.y)) eff += 0.15;
    if (typeof traitRnd === 'function') eff += traitRnd(C.hq, N.yf);
    C.rnd.prog += F.rnd * eff;
    const T = TK[C.rnd.tgt];
    if (techBlock(S, C, T.id)) { C.rnd.tgt = typeof techQueueNext === 'function' ? techQueueNext(S, C) : null; }
    else if (C.rnd.prog >= techCost(S, C, T.id)) {
      C.rnd.prog -= techCost(S, C, T.id); C.techs[T.id] = S.t; C.rnd.tgt = typeof techQueueNext === 'function' ? techQueueNext(S, C) : null;
      logMsg(S, 'biz', `연구 완료: ${T.n} — ${T.d}`, 1);
      if (T.fx && T.fx.opinion) C.opinion += T.fx.opinion;
    }
  }
  // 번영도(빅토리아 3의 회사 번영도: 이윤이 나면 오르고 적자면 내린다)
  // 목표 번영도는 총자산 이익률(연 환산)로 정하고 매달 조금씩 다가간다
  const assetsNow = Math.max(1, bookOf(S, C) + Math.max(0, C.cash));
  const roa = (F.op - interest) * 12 / assetsNow;
  C.roa = roa;
  const tgtP = clamp(35 + (roa - 0.05) * 450, 0, 100);
  const dp = (tgtP - C.prosper) * 0.05;
  C.prosper = clamp(C.prosper + clamp(dp, -2, 2) * (dp > 0 ? 1 + (fx.prosper || 0) : 1), 0, 100);
  // 영향력
  const assets = bookOf(S, C) + Math.max(0, C.cash);
  C.infl += 0.35 + C.prosper / 140 + Math.log10(Math.max(10, assets)) / 6 + (fx.infl || 0) + (C.rank && C.rank <= 3 ? 0.4 : 0) + (DG[C.hq] && (DG[C.hq].u === 'ny-manhattan' || DG[C.hq].u === 'dc-washington') ? 0.15 : 0);
  C.infl = Math.min(C.infl, 400);
  // 정부·여론·노사
  C.gov += (50 - C.gov) * 0.008 + C.polf * 0.9 + (fx.gov ? 0.05 : 0);
  C.opinion += (50 + (fx.opinion || 0) - C.opinion) * 0.01 + C.donate * 1.5 + (fx.opinionDrift || 0) / 12 - C.mono.length * 0.03;
  C.labor += (50 - C.labor) * 0.01 + (C.wagePol || 0) * 0.25 + (fx.laborDrift || 0) * 0.1;
  if (C.polf > 0 && N.yf >= 1907) C.slush += C.polf; // 틸먼법(1907): 기업 정치 자금 금지
  C.gov = clamp(C.gov, 0, 100); C.opinion = clamp(C.opinion, 0, 100); C.labor = clamp(C.labor, 0, 100);
  // 빚이 한도를 넘으면 은행이 상환을 요구한다(만기 연장 거부)
  const lim = creditLimit(S, C), dnow = debtOf(C);
  if (dnow > lim && C.cash > 0) { const pay = Math.min(C.cash * 0.5, (dnow - lim) * 0.04); repay(S, C, pay); F.forced = pay; }
  // 현금이 모자라면 대출 → 사채 → 부도
  if (C.cash < 0) {
    const need = -C.cash;
    const got = borrow(S, C, need * 1.05);
    if (C.cash < 0 && N.yf < 1934 && !C.ai) { // 증권거래법(1934) 전 콜머니·고리 사채
      const curbRoom = Math.max(0, bookOf(S, C) * 0.3 - C.curb);
      const x = Math.min(curbRoom, -C.cash * 1.05);
      if (x > 0) { C.curbR = (C.curbR * C.curb + 40 * x) / (C.curb + x); C.curb += x; C.cash += x; if (!C.ai) logMsg(S, 'warn', `현금이 모자라 고리 사채 ${fmtMoney(x)}을(를) 끌어 썼습니다(연 40%).`); }
    }
    if (C.cash < 0) C.distress++; else C.distress = Math.max(0, C.distress - 1);
    if (got > 0 && !C.ai && C.cash >= 0) logMsg(S, 'warn', `현금 부족으로 은행에서 ${fmtMoney(got)}을(를) 빌렸습니다.`);
  } else C.distress = Math.max(0, C.distress - 1);
  // 연말: 배당(인공지능은 남는 현금을 주주에게 돌려준다)
  if (S.t % 12 === 11) C.divPaid = 0;
  if (S.t % 12 === 11 && C.ai) {
    const yr = C.ttm.reduce((a, b) => a + b, 0);
    let out = Math.max(0, yr) * (C.ctl && C.ctlPay != null ? C.ctlPay : 0.3) + Math.max(0, C.cash - Math.max(C.f.rev, 1) * (C.real ? 4 : 10)) * 0.5;
    if (out > 0) { C.cash -= out; C.divPaid = out; }
  }
  if (S.t % 12 === 11 && C.payout > 0) {
    const yr = C.ttm.reduce((a, b) => a + b, 0);
    if (yr > 0 && C.cash > yr * C.payout / 100) { C.cash -= yr * C.payout / 100; C.divPaid = yr * C.payout / 100; C.prosper = Math.min(100, C.prosper + 1); }
  }
}
function marketCap(S, C) {
  const eq = Math.max(0, equityOf(S, C));
  const yr = C.ttm.length ? C.ttm.reduce((a, b) => a + b, 0) * 12 / C.ttm.length : 0;
  return Math.max(eq * 0.45, yr * S.nat.per) * (0.8 + C.prosper / 250);
}

/* ── 주식 ───────────────────────────────── */
function ipoBlock(S, C) {
  if (C.listed) return '이미 상장했습니다';
  if (C.ttm.reduce((a, b) => a + b, 0) <= 0) return '최근 1년 순이익이 흑자여야 합니다';
  return null;
}
function ipo(S, C) { // 지분 30%를 공모한다
  if (ipoBlock(S, C)) return 0;
  const got = marketCap(S, C) * 0.3 * 0.9;
  C.listed = true; C.family *= 0.7; C.cash += got; C.opinion += 3; C.gov += 3;
  logMsg(S, 'fin', `기업 공개: 지분 30%를 팔아 ${fmtMoney(got)}을(를) 마련했습니다. 창업 가문 지분 ${C.family.toFixed(1)}%.`);
  return got;
}
function rightsIssue(S, C) { // 유상 증자 10%
  if (!C.listed) return 0;
  if (C.lastRights != null && S.t - C.lastRights < 24) return 0;
  const got = marketCap(S, C) * 0.1 * 0.85;
  C.family /= 1.1; C.cash += got; C.lastRights = S.t; C.prosper = Math.max(0, C.prosper - 3);
  logMsg(S, 'fin', `유상 증자: ${fmtMoney(got)}을(를) 마련했습니다. 창업 가문 지분 ${C.family.toFixed(1)}%.`);
  return got;
}
function relocateHQ(S, C, r) {
  if (C.hq === r || isOv(r)) return false;
  const cost = Math.max(50, bookOf(S, C) * 0.005), inf = 20;
  if (C.cash < cost || C.infl < inf) return false;
  C.cash -= cost; C.infl -= inf; C.hq = r;
  logMsg(S, 'biz', `본사를 ${regionName(r)}(으)로 옮겼습니다.`);
  return true;
}

/* ── 순위·기록 ───────────────────────────── */
function rankAll(S) {
  const arr = Object.values(S.cos).filter(c => c.alive && !c.state);
  arr.forEach(c => { c.assets = bookOf(S, c) + wipOf(S, c) + Math.max(0, c.cash); c.mcap = marketCap(S, c); });
  arr.sort((a, b) => b.assets - a.assets);
  arr.forEach((c, i) => { c.rank = i + 1; });
  return arr;
}
function logMsg(S, k, m, minor) {
  S.log.push({t: S.t, d: S.d || 1, k, m, minor: !!minor}); S.logN = (S.logN || 0) + 1;
  if (S.log.length > 600) S.log.splice(0, S.log.length - 600);
}
function fmtMoney(v) {
  const a = Math.abs(v), s = v < 0 ? '−' : '';
  // 1 = 10만 달러(2020년 가치)
  if (a >= 1e7) return s + (a / 1e7).toFixed(a >= 1e8 ? 0 : 1) + '조 달러';
  if (a >= 1e5) return s + Math.round(a / 1e3).toLocaleString('ko-KR') + '억 달러';
  if (a >= 1e3) return s + (a / 1e3).toFixed(1) + '억 달러';
  return s + Math.round(a * 10).toLocaleString('ko-KR') + '만 달러';
}
function qLeft(q) { const d = Math.max(1, Math.ceil(q * 30.4)); return d >= 61 ? Math.round(d / 30.4) + '개월' : d + '일'; }
function dateStr(t, d) { return `${START_YEAR + Math.floor(t / 12)}년 ${t % 12 + 1}월` + (d ? ` ${d}일` : ''); }

/* ── 인공지능 기업 ───────────────────────── */
function estLevel(S, C, t, r, pmI, proj) { // 1단계 월 예상 손익(proj: 공사 중 물량까지 반영한 가격)
  const B = BT[t], pm = B.pm[pmI], yf = yearF(S), M = S.mkt[B.g];
  const fake = {t, r, lv: 1, pm: pmI, u: 1};
  const tp = throughput(S, fake, C, coFx(S, C));
  const staff = isOv(r) ? 1 : zStaffOf(S, r, t);
  const k = tp * staff;
  let price = proj && M.pp != null ? M.pp : M.p;
  if (isOv(r)) price = BT[t].resdev ? resPrice(S, BT[t].g, r) : ovPrice(S, M, r, t);
  if (C.brands[B.g]) price *= 1.15;
  const rev = pm.out * k * price;
  let cost = pm.rawV * k + pm.pwU * k * S.mkt.power.p;
  for (const i in pm.inpU) cost += pm.inpU[i] * k * S.mkt[i].p;
  const wm = isOv(r) ? ovWage(r, yf) : zWmOf(S, r, t) * (urbanOf(r, yf) === 'm' ? 1.04 : urbanOf(r, yf) === 'r' ? 0.97 : 1) * (typeof traitWage === 'function' ? 1 + traitWage(r, yf) : 1);
  cost += workersPer(pm, yf) * staff * S.nat.wage * wm;
  cost += pm.maint;
  const bc = buildCost(S, C, t, r, pmI);
  const profit = rev - cost;
  return {rev, cost, profit, capex: bc.cost, months: bc.months, roi: profit * 12 / bc.cost, workers: workersPer(pm, yf) * staff, tp};
}
// 입지 점수: 회사와 무관한 부분(기반 시설·일손·땅값)은 해마다 한 번 모든 구역을 줄 세워 두고,
// 업종별로는 그 순서에서 지을 수 있는 곳 + 산업 단지 + 항만을 골라 점수를 더한다
var SITE = {t: -1, base: {}, top: {}, order: null, s0: {}};
function siteBase(S, t) {
  if (SITE.t > S.t || S.t - SITE.t >= 12 || !SITE.order) {
    SITE.t = S.t; SITE.base = {}; SITE.top = {};
    const yf = yearF(S);
    RIDS.forEach(r => { const R = S.reg[DG[r].z]; SITE.s0[r] = infraOf(r, yf) * 0.25 + clamp((R.lab - R.emp) / 2000, -30, 20) - regionCostMul(r, yf) * 10; });
    SITE.order = RIDS.slice().sort((a, b) => SITE.s0[b] - SITE.s0[a]);
    SITE.cx = {}; SITE.port = [];
    RIDS.forEach(r => { complexesOf(r, yf).forEach(c => c.t.forEach(tt => { (SITE.cx[tt] = SITE.cx[tt] || []).push(r); })); if (portOf(r, yf) > 0) SITE.port.push(r); });
  }
  if (SITE.base[t]) return SITE.base[t];
  const yf = yearF(S), m = {}, B = BT[t];
  const score = r => { let v = SITE.s0[r]; if (inComplex(r, t, yf)) v += 25; if (B.port) v += 6 * portOf(r, yf); return v; };
  let n = 0;
  for (const r of SITE.order) { if (n >= 40) break; if (regionOk(S, t, r)) { m[r] = score(r); n++; } }
  (SITE.cx[t] || []).forEach(r => { if (regionOk(S, t, r)) m[r] = score(r); });
  if (B.port || B.coast) SITE.port.forEach(r => { if (regionOk(S, t, r)) m[r] = score(r); });
  if (B.res) RIDS.forEach(r => { if (m[r] == null && regionOk(S, t, r)) m[r] = score(r); });
  SITE.base[t] = m;
  SITE.top[t] = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 14);
  return m;
}
function regionScore(S, C, t, r) {
  if (isOv(r)) { if (!regionOk(S, t, r)) return -1e9; const e = estLevel(S, C, t, r, bestPM(S, C, t, r)); return e.roi * 100 - 8; }
  const m = siteBase(S, t);
  let s = m[r];
  if (s == null) { if (!regionOk(S, t, r)) return -1e9; const yf = yearF(S); s = (SITE.s0[r] || 0) + (inComplex(r, t, yf) ? 25 : 0) + (BT[t].port ? 6 * portOf(r, yf) : 0); }
  if (r === C.hq) s += 4;
  const ex = S._own ? S._own.get(C.id + '|' + t + '|' + r) : 0;
  if (ex) s += Math.min(10, ex);
  return s;
}
function siteCands(S, C, t) { // 좋은 자리 14곳 + 이미 공장이 있는 곳
  if (BT[t].ovOnly) return ovRegions(S).filter(r => regionOk(S, t, r)); // 해외 자원 개발
  siteBase(S, t);
  const set = new Set(SITE.top[t]);
  ((S._sites || {})[C.id + '|' + t] || []).forEach(r => set.add(r));
  if (DG[C.hq] && regionOk(S, t, C.hq)) set.add(C.hq);
  return [...set];
}
function bestRegion(S, C, t, noRandom) {
  let best = null, bs = -1e9;
  siteCands(S, C, t).forEach(r => { const s = regionScore(S, C, t, r) + (noRandom ? 0 : rng(S) * 6); if (s > bs) { bs = s; best = r; } });
  return bs > -1e8 ? best : null;
}
function ovRegions(S) { const yf = yearF(S); return OVERSEAS.filter(o => ovOpen(o, yf)).map(o => 'ov:' + o.id); }
function bestSite(S, C, t) { // 인공지능 투자처: 국내 후보 몇 곳과 해외 거점 중 예상 수익률이 가장 높은 곳
  const cand = siteCands(S, C, t).map(r => [r, regionScore(S, C, t, r) + rng(S) * 6]).filter(x => x[1] > -1e8).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
  if (!BT[t].ovOnly && (S.t % 6 === 0 || C.ov)) ovRegions(S).forEach(r => { if (regionOk(S, t, r)) cand.push(r); });
  let best = null;
  cand.forEach(r => {
    const e = estLevel(S, C, t, r, bestPM(S, C, t, r), true);
    if (!best || e.roi > best.e.roi) best = {r, e};
  });
  if (best && isOv(best.r)) C.ov = true;
  return best;
}
function aiMonth(S, C) {
  const yf = yearF(S);
  // 보조 생산 방식: 해마다 쓸 수 있는 가장 좋은 방식으로
  if (S.t % 12 === 3) C.ch.forEach(t => { const sel = spmSel(S, C, t); SPM_KEYS.forEach(k => { sel[k] = spmBest(S, C, k, t); }); });
  // 기술: 정해진 해에 얻는다
  TECHS.forEach(T => { if (!C.techs[T.id] && yf >= T.ai) C.techs[T.id] = S.t; });
  // 계획한 사업 인가
  C.plan.forEach(([y, t]) => {
    if (yf >= y && !C.ch.includes(t) && !charterBlock(S, C, t)) {
      const c = charterCost(S, C, t);
      if (C.infl >= c * 0.6) { C.infl -= c * 0.6; C.ch.push(t); logMsg(S, 'ai', `${C.n}이 ${BT[t].n} 사업에 진출했습니다.`, 1); }
    }
  });
  // 기회 사업: 아주 남는 업종이면 계획에 없어도 들어간다
  if (S.t % 12 === 6 && C.infl > 60 && rng(S) < 0.3 * Math.min(1, (C.hm || 1)) && !(C.real && (C.hm || 1) < 1.2)) {
    let bt = null, br = 0.3;
    BTYPES.forEach(B => {
      if (C.ch.includes(B.id) || charterBlock(S, C, B.id)) return;
      const r = bestRegion(S, C, B.id, true); if (!r) return;
      const e = estLevel(S, C, B.id, r, bestPM(S, C, B.id, r), true);
      if (e.roi > br) { br = e.roi; bt = B.id; }
    });
    if (bt) { const c = charterCost(S, C, bt); if (C.infl >= c) { C.infl -= c; C.ch.push(bt); logMsg(S, 'ai', `${C.n}이 수익성 높은 ${BT[bt].n} 사업에 뛰어들었습니다.`, 1); } }
  }
  // 생산 방식 갱신
  S.bld.forEach(b => {
    if (b.o !== C.id || b.lv <= 0) return;
    const best = bestPM(S, C, b.t, b.r);
    if (best > b.pm) {
      const cost = upgradeCost(S, C, b, best);
      const room = Math.max(0, Math.min(creditLimit(S, C) * 0.6, C.tDebt || 0) - debtOf(C));
      if (C.cash > cost * 1.1 || (C.cash + room * 0.5 > cost * 1.2 && b.margin < 0.05)) {
        if (C.cash < cost * 1.1) borrow(S, C, cost * 1.1 - C.cash);
        C.cash -= cost; b.pm = best; b.retool = 3; b.book = (b.book || 0) + cost;
      }
    }
    // 오래 적자면 줄인다
    if (b.loss > 14 && b.lv > 0 && rng(S) < 0.2) { sellLevels(S, b, Math.max(1, Math.ceil(b.lv * 0.2))); }
  });
  // 돈이 모자라면: 공사 취소 → 적자 공장 매각
  if (C.cash < 0) {
    S.bld.filter(b => b.o === C.id && b.q.length).forEach(b => { while (b.q.length && C.cash < 0) { cancelBuild(S, b); } });
    if (C.distress >= 2) {
      const worst = S.bld.filter(b => b.o === C.id && b.lv > 0).sort((a, b) => (a.margin || 0) - (b.margin || 0))[0];
      if (worst) sellLevels(S, worst, Math.max(1, Math.ceil(worst.lv * 0.3)), levelBook(S, worst) * Math.max(1, Math.ceil(worst.lv * 0.3)) * 0.5);
    }
  }
  // 빚 관리: 목표보다 많으면 갚고, 이자 감당이 어려우면 공장을 판다
  const eq = equityOf(S, C);
  const opYr = Math.max(0, (C.f.op || 0) * 12);
  const aggE = C.agg * Math.pow(C.hm || 1, 1.5) * (C.ctl && C.ctlAgg ? C.ctlAgg : 1); // 실제 규모 보정(history.js)
  const targetDebt = Math.min(Math.max(0, eq) * (0.6 + 1.2 * C.agg) * (S.nat.lev / 4), opYr * (1.5 + 2 * C.agg));
  C.tDebt = targetDebt;
  const reserve = Math.max(10, (C.f.rev || 0) * 0.4);
  if (debtOf(C) > targetDebt && C.cash > reserve) repay(S, C, Math.min(C.cash - reserve, (debtOf(C) - targetDebt) * 0.08 + Math.max(0, C.f.net || 0) * 0.5));
  const cover = (C.f.op || 0) / Math.max(1, C.f.interest || 0);
  if (S.t % 3 === 0 && (C.f.interest || 0) > 0 && cover < 1.4 && debtOf(C) > 0) {
    const list = S.bld.filter(b => b.o === C.id && b.lv > 0).sort((a, b) => (a.margin || 0) - (b.margin || 0));
    let target = bookOf(S, C) * 0.06;
    for (const b of list) {
      if (target <= 0) break;
      const per = levelBook(S, b), n = Math.min(b.lv, Math.max(1, Math.ceil(target / Math.max(1, per))));
      const got = sellLevels(S, b, n, per * n * 0.6); target -= per * n; repay(S, C, got);
    }
  }
  // 투자
  if (S.t % 2 !== (C.id.length % 2)) return;
  if (cover < 2.5 && (C.f.interest || 0) > 0) return;
  const debtRoom = Math.max(0, Math.min(creditLimit(S, C), targetDebt) - debtOf(C));
  if ((C.hm || 1) < 0.5) return; // 실제보다 훨씬 크면 쉰다
  let budget = (Math.max(0, C.cash - Math.max(10, C.f.rev * 0.5)) + debtRoom * 0.35) * Math.min(1.6, C.hm || 1);
  if (budget <= 0) { if (C.cash > 0 && debtOf(C) > 0 && C.distress === 0 && rng(S) < 0.3) repay(S, C, C.cash * 0.3); return; }
  const hurdle = (Math.max(0.1, (S.nat.rate - S.nat.infl) / 100 + 0.08) + (C.ohRate || 0.03) * 1.5) / Math.sqrt(aggE);
  let tries = 0;
  while (budget > 0 && tries < 6 && queuedLevels(S, C.id) < buildCap(S, C.id)) {
    tries++;
    let best = null;
    C.ch.forEach(t => {
      if (!typeAvail(S, C, t)) return;
      if (Object.values(S.cos).some(x => x !== C && x.alive && x.mono.includes(t))) return;
      const site = bestSite(S, C, t); if (!site) return;
      const e = site.e, r = site.r;
      const sc = e.roi + rng(S) * 0.04;
      if (e.roi > hurdle && (!best || sc > best.sc)) best = {t, r, e, sc};
    });
    if (!best) break;
    if (best.e.capex > budget * 1.2) break;
    const n = Math.max(1, Math.min(4, Math.floor(budget / best.e.capex)));
    const pol = policyFor(S, C, best.t);
    const need = best.e.capex * n * (pol ? 1 - pol.share : 1);
    if (C.cash < need * 0.5) borrow(S, C, Math.min(debtRoom, need * 0.6 - C.cash * 0.5));
    const done = build(S, C.id, best.t, best.r, n);
    budget -= best.e.capex * done;
    if (!done) break;
  }
  if (C.cash > C.f.rev * 3 + 50 && debtOf(C) > 0) repay(S, C, (C.cash - C.f.rev * 3) * 0.5);
}

/* ── 국영 기업 ───────────────────────────── */
function statePlan(S, full) {
  const yf = yearF(S), G = S.cos.gov;
  const want = {};
  STATE_PLAN.forEach(([y, r, t, n]) => { if (yf >= y) want[mainSite(r, t) + '|' + t] = n; });
  for (const k in want) {
    const [r, t] = k.split('|');
    if (G.lost && G.lost.includes(t)) continue;
    let b = S.bld.find(x => x.o === 'gov' && x.t === t && x.r === r);
    if (!b) b = addBuilding(S, 'gov', t, r, 0);
    const have = b.lv + b.q.length;
    if (have < want[k]) { b.lv += full ? want[k] - have : Math.min(want[k] - have, 1); }
    if (b.lv > want[k]) b.lv = want[k];
    const best = bestPM(S, G, t, r); if (best > b.pm) b.pm = best;
  }
}

/* ── 승계 ───────────────────────────────── */
function age(S, p) { return p.born == null ? null : Math.floor(yearF(S)) - p.born; }
function ceoCheck(S, C) {
  if (!C.ceo || S.t % 12 !== 0 || C.script || C.ceo.born == null) return; // 실제 기업 대표는 history.js 대본대로
  const a = age(S, C.ceo);
  const p = a < 62 ? 0.004 : 0.012 + (a - 62) * 0.009;
  if (rng(S) < p) {
    if (C.ai) aiSuccession(S, C);
    else S.queue.push({id: 'succession', why: 'death'});
  }
}
function aiSuccession(S, C) {
  const old = C.ceo;
  const heirs = C.heirs.filter(h => age(S, h) >= 25);
  if (!heirs.length) { C.ceo = makePerson(S, surOf(old.n), Math.floor(yearF(S)) - 45, false); C.heirs = makeHeirs(S, C.ceo); return; }
  heirs.sort((a, b) => b.ab - a.ab);
  const h = heirs[0];
  C.ceo = h; C.gen++; C.heirs = makeHeirs(S, h);
  logMsg(S, 'ai', `${C.n}: 경영자 ${old.n} 사망, ${h.n}이(가) 경영을 잇습니다(${C.gen}대).`);
  // 계열 분리: 야심가 형제가 있으면 업종 하나를 떼어 나간다
  const rival = heirs.slice(1).find(x => x.tr.includes('ambitious'));
  if (rival && C.ch.length >= 4 && rng(S) < 0.7) splitCompany(S, C, rival);
  C.family *= 0.75;
}
function splitCompany(S, C, person, types) {
  const cand = C.ch.filter(t => S.bld.some(b => b.o === C.id && b.t === t && b.lv > 0));
  if (!types) {
    if (cand.length < 2) return null;
    cand.sort((a, b) => levelsOf(S, C.id, a) - levelsOf(S, C.id, b));
    types = [cand[Math.floor(cand.length / 2)]];
  }
  const id = 'sp' + S.t + '_' + C.id;
  const nm = C.n + ' ' + BT[types[0]].aff;
  const N = newCompany(S, {id, n: nm, color: shade(C.color), ai: true, hq: C.hq, agg: 0.9, cash: 500});
  N.ceo = person; N.heirs = makeHeirs(S, person); N.ch = types.slice(); N.gen = C.gen; N.prosper = C.prosper; N.gov = 50;
  N.plan = types.map(t => [START_YEAR, t]);
  S.cos[id] = N;
  let moved = 0;
  S.bld.forEach(b => { if (b.o === C.id && types.includes(b.t)) { b.o = id; moved += b.lv; } });
  C.ch = C.ch.filter(t => !types.includes(t));
  C.mono = C.mono.filter(t => !types.includes(t));
  // 빚도 자산 비율만큼 넘긴다
  const share = moved / Math.max(1, totalLevels(S, C.id) + moved);
  const d = C.bank * share; C.bank -= d; N.bank += d;
  logMsg(S, C.ai ? 'ai' : 'warn', `계열 분리: ${person.n}이(가) ${types.map(t => BT[t].n).join('·')}을(를) 들고 ${nm}으로 독립했습니다.`);
  return N;
}
function levelsOf(S, o, t) { let n = 0; S.bld.forEach(b => { if (b.o === o && b.t === t) n += b.lv; }); return n; }
function shade(hex) { const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; const f = x => Math.round(x * 0.75 + 40).toString(16).padStart(2, '0'); return '#' + f(r) + f(g) + f(b); }

/* ── 부도·인수 ───────────────────────────── */
function collapse(S, C, why) {
  C.alive = false; C.dead = S.t;
  const assets = S.bld.filter(b => b.o === C.id && (b.lv > 0 || b.q.length));
  assets.forEach(b => { b.q = []; b.qc = 0; b.acc = 0; });
  logMsg(S, 'hist', `${C.n} 부도 — ${why || '빚을 갚지 못했습니다'}. 계열사 ${assets.length}곳이 매물로 나옵니다.`);
  const lots = assets.filter(b => b.lv > 0).sort((a, b) => b.lv * levelBook(S, b) - a.lv * levelBook(S, a)).slice(0, 8);
  if (lots.length) S.queue.push({id: 'auction', from: C.id, lots: lots.map(b => b.id)});
  // 나머지는 다른 기업이 가져간다
  assets.forEach(b => { if (!lots.includes(b)) giveToAI(S, b, C.id); });
}
function giveToAI(S, b, except) {
  const price = b.lv * levelBook(S, b) * 0.4;
  const cands = Object.values(S.cos).filter(c => c.ai && c.alive && !c.state && c.id !== except && c.cash > price * 1.5 && c.distress === 0);
  if (!cands.length) { S.bld.splice(S.bld.indexOf(b), 1); return; } // 사는 곳이 없으면 청산
  cands.sort((a, c) => (c.cash + (c.ch.includes(b.t) ? 5000 : 0)) - (a.cash + (a.ch.includes(b.t) ? 5000 : 0)));
  const W = cands[0];
  W.cash -= price; b.book *= 0.4;
  if (!W.ch.includes(b.t)) W.ch.push(b.t);
  const ex = S.bld.find(x => x.o === W.id && x.t === b.t && x.r === b.r && x !== b);
  if (ex) { ex.lv += b.lv; S.bld.splice(S.bld.indexOf(b), 1); } else b.o = W.id;
}
function acquire(S, C, b, price) {
  C.cash -= price; b.book = price;
  if (!C.ch.includes(b.t)) C.ch.push(b.t);
  const ex = S.bld.find(x => x.o === C.id && x.t === b.t && x.r === b.r && x !== b);
  if (ex) { ex.lv += b.lv; ex.pm = Math.max(ex.pm, b.pm); S.bld.splice(S.bld.indexOf(b), 1); }
  else { b.o = C.id; b.loss = 0; b.u = 1; }
}
function checkBankrupt(S, C) {
  if (C.state || !C.alive) return;
  const eq = equityOf(S, C);
  if (!C.ai && C.cash < 0 && totalLevels(S, C.id) === 0 && !S.bld.some(b => b.o === C.id && b.q.length)) {
    if (S.me && S.me.mode === 'person' && typeof liquidateP === 'function') { liquidateP(S, '공장 없이 현금이 바닥났습니다'); return; }
    if (!S.over) { S.over = {why: 'bankrupt'}; C.alive = false; } return;
  }
  if (C.distress >= 4 || (C.distress >= 2 && eq < 0)) {
    if (C.ai && C.real && typeof hRestructure === 'function') { if (!C.restr || S.t - C.restr >= 18) { hRestructure(S, C); C.restr = S.t; } else C.distress = 1; } // 실제 기업은 대본에 없는 해체 대신 워크아웃
    else if (C.ai) collapse(S, C);
    else if (!S.over && !S.queue.some(q => q.id === 'bankrupt')) S.queue.push({id: 'bankrupt'});
  }
}

/* ── 효과(모디파이어) ────────────────────── */
function addMod(S, m) { // m: {id, n, months, ...효과}
  S.mods = S.mods.filter(x => x.id !== m.id);
  m.until = S.t + (m.months || 12);
  S.mods.push(m);
}
function tickMods(S) {
  const gone = S.mods.filter(m => m.until <= S.t);
  S.mods = S.mods.filter(m => m.until > S.t);
  return gone;
}

/* ── 하루·한 달 진행 ────────────────────── */
// 시간은 하루 단위로 흐른다(S.d = 그 달의 며칠). 공사는 날마다 나아가고 공사비도 날마다 쌓이며,
// 생산·시장·재무·인구 같은 경제 결산은 달이 바뀔 때 한 번에 한다.
function daysIn(t) { const y = START_YEAR + Math.floor(t / 12), m = t % 12; return m === 1 ? ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28) : [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m]; }
function dayTick(S) {
  if (S.over) return;
  if (!S.d) S.d = 1;
  const dim = daysIn(S.t), inc = 1 / dim;
  for (const b of S.bld) {
    if (!b.q.length) continue;
    b.acc = (b.acc || 0) + b.qc * inc;
    for (let i = 0; i < b.q.length; i++) b.q[i] -= inc;
    let done = 0;
    while (b.q.length && b.q[0] <= 1e-6) {
      const per = b.qc / b.q.length;
      b.q.shift(); b.qc = Math.max(0, b.qc - per); b.lv++; done++;
    }
    if (done && b.o === 'p') logMsg(S, 'biz', `준공: ${regionName(b.r)} ${BT[b.t].n} ${b.lv}단계`, 1);
    if (!b.q.length) b.qc = 0;
  }
  S.d++;
  if (S.d > dim) { S.d = 1; monthStep(S); }
}
function step(S) { // 남은 날을 모두 흘려 다음 달 1일로(시험·빨리 감기용)
  if (S.over) return;
  const t0 = S.t;
  let g = 0;
  while (S.t === t0 && !S.over && g++ < 40) dayTick(S);
}
function monthStep(S) {
  if (S.over) return;
  S.t++;
  const yf = yearF(S);
  tickMods(S);
  if (typeof govMonth === 'function') govMonth(S); // 역대 정부 정책(history.js)
  updateMacro(S);
  if (S.t % 12 === 0) statePlan(S);
  // 1911년 스탠더드 오일 해체 판결·1914년 클레이턴법: 남은 독점은 모두 풀린다
  if (yf >= 1911.4 && !S.flags.trustBust) { S.flags.trustBust = 1; Object.values(S.cos).forEach(C => { if (C.mono.length) { logMsg(S, 'hist', `반독점 판결: ${C.n}의 독점(${C.mono.map(t => BT[t].n).join('·')})이 풀렸습니다.`); C.mono = []; } }); }
  // 휴면 AI 깨우기
  Object.values(S.cos).forEach(C => {
    if (C.dormant && C.ai && yf >= C.from) {
      C.dormant = false; C.alive = true; C.infl = 90;
      const a = AI_GROUPS.find(x => x.id === C.id);
      (a.start || []).forEach(([t, n]) => { if (!C.ch.includes(t)) C.ch.push(t); TECHS.forEach(T => { if (yf >= T.ai) C.techs[T.id] = S.t; }); addBuilding(S, C.id, t, bestRegion(S, C, t, true) || C.hq, n, true); });
      logMsg(S, 'ai', `새 기업 등장: ${C.n}(${a.start.map(s => BT[s[0]].n).join('·')}).`);
    }
  });
  // 단계도 공사도 없는 빈 기록은 지운다(공사 취소 등)
  S.bld = S.bld.filter(b => b.lv > 0 || b.q.length);
  produce(S);
  market(S);
  settle(S);
  Object.values(S.cos).forEach(C => {
    if (!C.alive) return;
    companyMonth(S, C);
    if (C.ai && !C.state) { aiMonth(S, C); ceoCheck(S, C); }
    if (!C.ai) ceoCheck(S, C);
    checkBankrupt(S, C);
  });
  if (typeof tradeMonth === 'function') tradeMonth(S);
  if (typeof finMonth === 'function') finMonth(S);
  if (typeof popMonth === 'function') popMonth(S);
  if (typeof mgMonth === 'function') mgMonth(S);
  if (typeof personMonth === 'function') personMonth(S); // 개인 재산·증시·부동산(person.js)
  // 공장도 공사도 없이 1년 넘게 버틴 기업은 문을 닫는다
  if (S.t % 12 === 0) Object.values(S.cos).forEach(C => {
    if (!C.ai || C.state || !C.alive || C.dormant) return;
    if (totalLevels(S, C.id) === 0 && !S.bld.some(b => b.o === C.id && b.q.length)) {
      C.idle = (C.idle || 0) + 1;
      if (C.real && typeof hSeed === 'function') { if (C.idle >= 1) { hSeed(S, C); C.idle = 0; } }
      else if (C.idle >= 2 && C.cash < 2000) { C.alive = false; C.dead = S.t; logMsg(S, 'ai', `${C.n}이 사업을 모두 정리하고 해산했습니다.`); }
    } else C.idle = 0;
  });
  if (S.t % 3 === 0) {
    const ranks = rankAll(S);
    const P = S.cos.p;
    P.hist.push({t: S.t, rev: P.f.rev, net: P.f.net, cash: P.cash, debt: debtOf(P), assets: P.assets, rank: P.rank, mcap: P.mcap, pro: P.prosper});
    if (P.hist.length > 400) P.hist.shift();
    ranks.forEach(c => { if (c.ai) { c.hist.push({t: S.t, assets: c.assets}); if (c.hist.length > 300) c.hist.shift(); } });
    GOODS.forEach(g => { const M = S.mkt[g.id]; M.h.push(+(M.p / g.p0).toFixed(3)); if (M.h.length > 300) M.h.shift(); });
  }
  if (typeof histMonth === 'function') histMonth(S); // 재계 역사 대본(history.js)
  if (typeof npMonth === 'function') npMonth(S); // 국가 사업(national.js)
  if (typeof runEvents === 'function') runEvents(S);
  if (typeof bizMonth === 'function') bizMonth(S);
  PROJECTS.forEach(p => { if (Math.abs(yf - p.y) < 1e-6) logMsg(S, 'hist', `${p.y}년: ${p.n} — ${p.r === '*' ? '전국' : p.r.map(regionName).join(', ')} 기반 시설이 좋아졌습니다.`); });
  COMPLEXES.forEach(c => { if (Math.abs(yf - c.y) < 1e-6) logMsg(S, 'hist', `${c.y}년: ${c.n}(${regionName(c.r)}) 지정 — ${c.t.map(t => BT[t].n).join('·')} 처리량 +20%.`); });
  if (S.t >= (END_YEAR - START_YEAR + 1) * 12) { S.over = {why: 'end'}; rankAll(S); }
}

/* ── 저장 ───────────────────────────────── */
function migrateV2(S) { // 권역 40곳 시절 저장 → 시군구 251곳
  const yf = yearF(S);
  const pickUnit = (z, t) => {
    let best = null, bv = -1;
    UIDS.forEach(r => { if (U[r].z !== z) return; if (SH25[r] > bv) { bv = SH25[r]; best = r; } });
    return mainSite(best || UIDS.find(r => U[r].z === z), t);
  };
  S.bld = S.bld.filter(b => b.o !== 'gov');
  S.bld.forEach(b => { if (REGIONS[b.r]) b.r = pickUnit(b.r, b.t); });
  // 같은 곳으로 모인 기록은 합친다
  const seen = {};
  S.bld = S.bld.filter(b => { const k = b.o + '|' + b.t + '|' + b.r; if (seen[k]) { seen[k].lv += b.lv; seen[k].q = seen[k].q.concat(b.q); seen[k].qc += b.qc; seen[k].book = (seen[k].book || 0) + (b.book || 0); return false; } seen[k] = b; return true; });
  Object.values(S.cos).forEach(C => { if (REGIONS[C.hq]) C.hq = pickUnit(C.hq); });
  S.reg = {}; ZIDS.forEach(z => { S.reg[z] = {pop: 0, lab: 0, emp: 0, wm: 1, staff: 1, inf: 0}; });
  void yf;
  S.v = 2;
  statePlan(S, true);
}
function migrateV3(S) { // 시군구 251곳 시절 저장 → 구역(읍면동) 3,481곳
  S.bld.forEach(b => { if (!isOv(b.r) && !DG[b.r] && U[b.r]) b.r = mainSite(b.r, b.t); });
  const seen = {};
  S.bld = S.bld.filter(b => { const k = b.o + '|' + b.t + '|' + b.r; if (seen[k]) { seen[k].lv += b.lv; seen[k].q = seen[k].q.concat(b.q); seen[k].qc += b.qc; seen[k].book = (seen[k].book || 0) + (b.book || 0); return false; } seen[k] = b; return true; });
  Object.values(S.cos).forEach(C => { if (C.hq && !DG[C.hq] && U[C.hq]) C.hq = mainSite(C.hq); });
  (S.cx || []).forEach(c => { if (U[c.r]) c.r = mainSite(c.r, c.t[0]); });
  (S.tenders || []).forEach(() => {});
  S.v = 3;
}
const SAVE_SKIP = new Set(['spq', 'pool', 'dem', 'fill', 'tight', 'staffC', 'wmC']); // 불러올 때 다시 계산하는 값
function saveStr(S) { const c = Object.assign({}, S); ['_sup', '_int', '_ov', '_q', '_own', '_sites', '_msh'].forEach(k => delete c[k]); return JSON.stringify(c, (k, v) => SAVE_SKIP.has(k) ? undefined : v); }
function loadStr(str) {
  const S = JSON.parse(str);
  if (!S || !S.cos || !S.cos.p) throw new Error('저장 형식이 아닙니다');
  if (!S.v || S.v < 2) migrateV2(S);
  if (S.v < 3) migrateV3(S);
  // 나중에 추가된 상품(항공·방산·관광 등)의 시장을 채운다
  GOODS.forEach(g => { if (!S.mkt[g.id]) S.mkt[g.id] = {p: g.p0 * kf(g.wp || [[0, 1]], yearF(S)), s: 0, d: 0, x: 0, m: 0, bg: 0, fin: 0, int: 0, h: []}; });
  if (!S.d) S.d = 1;
  setDynCx(S);
  if (typeof histMigrate === 'function' && Object.values(S.cos).some(C => C.ai && !C.state && !C.real)) histMigrate(S);
  if (typeof ZPM !== 'undefined') ZPM = S.pmul || null;
  updateMacro(S); produce(S); market(S, true);
  if (typeof popMonth === 'function' && !S.nat.st) popMonth(S);
  if (typeof personMigrate === 'function') personMigrate(S);
  return S;
}
