'use strict';
/* 조선 가문기 — 경제 균형과 집사(위임)·일괄 처리
   · 고을마다 농지에 끝이 있다: 고을 농지 ≈ 면적(km²) × 도별 경지율 × 곡창 보정 × 1,512마지기(1km² ≈ 30만 평, 1마지기 ≈ 200평).
     한 집안이 한 고을 농지의 5%를 넘게 갖지 못하고, 한 해에 시장에 나오는 땅은 그 고을 농지의 0.5% 남짓이다.
   · 많이 가질수록 사는 값이 오르고(희소성), 큰 살림일수록 관리비가 늘고, 쌓아 둔 곡식은 묵어서 준다.
   수치는 모두 게임용 근사다(실제 조선 후기 전국 결총은 약 140만 결 안팎으로 알려져 있다). */

const ARABLE = {jl: 0.3, cc: 0.27, hh: 0.26, gg: 0.24, gs: 0.21, pa: 0.15, gw: 0.08, hg: 0.07};
// 곡창 지대(평야): 호남·호서·김해·밀양·재령·연백·안주·철원 평야 등
const GOKCHANG = new Set(['김제', '나주', '익산', '군산', '부안', '정읍', '고창', '영광', '영암', '함평', '무안', '해남', '강진', '담양', '논산', '부여', '당진', '예산', '서산', '홍성', '아산', '평택', '이천', '여주', '김포', '김해', '밀양', '상주', '재령', '연안', '배천', '안악', '신천', '봉산', '안주', '철원']);
const MAJ_PER_KM2 = 1512;
const LAND_SHARE_CAP = 0.05; // 한 집안이 한 고을 농지에서 가질 수 있는 몫
const MARKET_SHARE = 0.005; // 한 해에 한 고을에서 팔려 나오는 땅
const RECLAIM_SHARE = 0.025; // 한 고을에서 새로 일굴 수 있는 땅(진전·황무지·갯벌)
const _farmCache = {};
const isGokchang = r => DG[r] && GOKCHANG.has(DG[r].n);
function regionFarm(r) {
  if (_farmCache[r]) return _farmCache[r];
  const D = DG[r]; if (!D) return 0;
  // 고을마다 조금씩 다르게(번호로 정해지는 ±20%)
  const h = ((parseInt(r.slice(1), 10) || 0) * 2654435761 % 1000) / 1000;
  const v = Math.round(D.a * ARABLE[D.z] * (isGokchang(r) ? 1.6 : 0.85 + h * 0.4) * MAJ_PER_KM2);
  return (_farmCache[r] = Math.max(3000, v));
}
const regionGyeol = r => regionFarm(r) / majPerGyeol(doOf(r));
const landCap = (S, r) => Math.max(400, Math.round(regionFarm(r) * LAND_SHARE_CAP));
const pendingReclaim = (S, r) => (S.est.reclaim || []).filter(x => x.r === r).reduce((a, x) => a + x.n, 0);
function mktOf(S) { const y = yearOf(S.t); if (!S.est.mkt || S.est.mkt.y !== y) S.est.mkt = {y, r: {}}; return S.est.mkt; }
const marketSize = r => Math.max(40, Math.round(regionFarm(r) * MARKET_SHARE));
const marketLeft = (S, r) => Math.max(0, marketSize(r) - (mktOf(S).r[r] || 0));
const capLeft = (S, r) => Math.max(0, landCap(S, r) - (S.est.land[r] || 0) - pendingReclaim(S, r));
const buyRoom = (S, r) => Math.min(capLeft(S, r), marketLeft(S, r));
// 희소성 웃돈: 우리 몫이 한도에 가까울수록 비싸진다(한계 가격 ×1 → ×2.5). n마지기를 살 때의 평균 배수
function buyPremium(S, r, n) {
  const cap = landCap(S, r), s0 = (S.est.land[r] || 0) / cap, s1 = ((S.est.land[r] || 0) + n) / cap;
  if (s1 - s0 < 1e-9) return 1 + 1.5 * s0 * s0;
  return 1 + 1.5 * (s1 ** 3 - s0 ** 3) / (3 * (s1 - s0));
}
const buyCost = (S, r, n) => n * landPrice(S, r) * 1.05 * buyPremium(S, r, n);
function buyBlock(S, r) {
  if (!DG[r]) return '고을을 고르세요';
  if (S.flags.landReform && yearF(S) >= 1950) return '농지 개혁 뒤에는 땅을 늘릴 수 없습니다';
  if (S.flags.northLost && !DG[r].sk) return '북쪽 땅은 살 수 없습니다(분단)';
  if (capLeft(S, r) <= 0) return `한 집안이 이 고을에서 가질 수 있는 땅(${landCap(S, r).toLocaleString()}마지기, 고을 농지의 ${Math.round(LAND_SHARE_CAP * 100)}%)을 다 채웠습니다`;
  if (marketLeft(S, r) <= 0) return `올해 이 고을에 나온 땅(${marketSize(r)}마지기)을 다 샀습니다. 내년에 다시`;
  return '';
}
buyLand = function (S, r, n) {
  n = Math.floor(+n || 0); if (n <= 0) return '살 땅을 정하세요';
  const b = buyBlock(S, r); if (b) return b;
  const room = buyRoom(S, r); if (n > room) return `이 고을에서 지금 살 수 있는 땅은 ${room}마지기입니다`;
  const c = buyCost(S, r, n); if (c > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= c; S.est.land[r] = (S.est.land[r] || 0) + n;
  const M = mktOf(S); M.r[r] = (M.r[r] || 0) + n;
  logMsg(S, 'est', `${regionName(r)} 논밭 ${n}마지기를 ${fmtRice(S, c)}에 사들이다.`);
  return '';
};
// 살 수 있는 만큼(곳간의 여유분 안에서)
function buyMaxN(S, r, budget) {
  let lo = 0, hi = buyRoom(S, r);
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (buyCost(S, r, m) <= budget) lo = m; else hi = m - 1; }
  return lo;
}
function buyMax(S, r) {
  const b = buyBlock(S, r); if (b) return b;
  const n = buyMaxN(S, r, S.est.rice - autoCfg(S).reserve);
  if (n <= 0) return `곳간 여유분이 모자랍니다(집사 비축 ${fmtRice(S, autoCfg(S).reserve)} 제외)`;
  return buyLand(S, r, n);
}
// 개간도 고을 한도와 남은 미개간지 안에서
const reclaimLeft = (S, r) => Math.max(0, Math.round(regionFarm(r) * RECLAIM_SHARE) - ((S.est.rcl || {})[r] || 0));
// 땅값: 소작료 수입의 약 15~20년치가 되도록 올린다(게임용 근사)
const LAND_PRICE_MUL = 1.35;
const _landPriceB = landPrice;
landPrice = function (S, r) { return Math.round(_landPriceB(S, r) * LAND_PRICE_MUL * 10) / 10; };
const _startReclaimB = startReclaim;
startReclaim = function (S, r, k, n, crew) {
  if (DG[r]) {
    if (n > capLeft(S, r)) return `이 고을 땅 한도까지 ${capLeft(S, r)}마지기 남았습니다(개간 중인 땅 포함)`;
    if (n > reclaimLeft(S, r)) return `이 고을에 일굴 만한 땅이 ${reclaimLeft(S, r)}마지기 남았습니다`;
  }
  const e = _startReclaimB(S, r, k, n, crew);
  if (!e) { S.est.rcl = S.est.rcl || {}; S.est.rcl[r] = (S.est.rcl[r] || 0) + n; }
  return e;
};

/* ── 큰 살림의 비용 ── 마름·도조 관리·송사·잡비. 땅이 많고 흩어질수록 커진다(석/년) */
function estateMgmt(S) {
  const L = totalLand(S), n = Object.keys(S.est.land).length;
  return L * 0.1 * Math.sqrt(L / 1000) + n * 10;
}
// 묵은 곡식: 2천 석 넘는 몫은 해마다 6%, 2만 석 넘는 몫은 12%가 썩거나 새어 나간다(곳간 건물로 줄인다)
function riceSpoil(S) {
  const R = S.est.rice, k = typeof bldSpoil === 'function' ? bldSpoil(S) : 1;
  return (Math.max(0, R - 2000) * 0.06 + Math.max(0, R - 20000) * 0.06) * k;
}
const _yearEndB = yearEnd;
yearEnd = function (S) {
  const mg = estateMgmt(S); S.est.rice -= mg;
  _yearEndB(S);
  const L = S.est.ledger[S.est.ledger.length - 1]; if (L) L.mg = mg;
};

/* ── 집사(위임) ── 플레이어 대신 해마다·달마다 되풀이되는 일을 처리한다 */
const AUTO_DEF = {exam: 0, seek: 0, bribe: 0, marry: 0, edu: 0, msg: 0, reserve: 300};
function autoCfg(S) { S.auto = Object.assign({}, AUTO_DEF, S.auto || {}); return S.auto; }
const spare = S => S.est.rice - autoCfg(S).reserve;
function seekable(S, c) {
  return c.sex === 'm' && isAlive(c) && c.fam === 'p' && !c.off && ageOf(S, c) >= 18 && ageOf(S, c) < 70 && !(c.mourn && S.t < c.mourn)
    && !(S.cool && S.cool[c.id] > S.t) && officeChoices(S, c).length > 0;
}
// 자격 있는 사람 모두 천거
function seekAll(S, bribe) {
  bribe = +bribe || 0;
  if (!officeOpen(S)) return {n: 0, ok: 0, msg: '지금은 관직에 나갈 수 없습니다'};
  const L = famChars(S).filter(c => seekable(S, c));
  let ok = 0, n = 0;
  L.forEach(c => { if (bribe && spare(S) < bribe) return; n++; if (!seekOffice(S, c, bribe)) ok++; });
  return {n, ok, msg: n ? `${n}명이 천거를 구해 ${ok}명이 벼슬을 얻었다` : '천거를 구할 만한 사람이 없다(자격·상중·6개월 대기)'};
}
function marriable(S, c) {
  const a = ageOf(S, c);
  return isAlive(c) && c.fam === 'p' && !c.cheop && !c.gi && !(c.sp && S.chars[c.sp]) && (c.sex === 'm' ? a >= 17 && a <= 40 : a >= 16 && a <= 25);
}
// 혼기 찬 자녀를 받아 줄 만한(가능성 60% 이상) 가장 좋은 집안과 혼인시킨다
function marryAll(S) {
  let n = 0, ok = 0;
  famChars(S).filter(c => marriable(S, c)).forEach(c => {
    const m = matchList(S, c).filter(x => x.p >= 0.6 && x.cost <= spare(S)).sort((a, b) => b.pw - a.pw)[0];
    if (!m) return;
    n++; if (!marry(S, c, m.id)) ok++;
  });
  return {n, ok, msg: n ? `${n}건 혼담을 넣어 ${ok}건이 맺어졌다` : '혼담을 넣을 만한 자녀가 없다(혼기·곳간·상대)'};
}
function eduAll(S, t) {
  let n = 0;
  famChars(S).forEach(c => { const a = ageOf(S, c); if (a >= 5 && a < 16 && c.sex === 'm') { if (!c.edu) c.edu = {k: 'hak', t: 0, xp: 0}; if ((c.edu.t || 0) !== t) { c.edu.t = t; n++; } } });
  return n;
}
// 모든 땅에 한 번에(이앙·마름·거름)
function farmAll(S, k, v) {
  let n = 0;
  for (const r in S.est.land) {
    let vv = v;
    if (k === 'maeum' && v === 'far') vv = distSeat(S, r) > 40 ? 1 : 0;
    if (k === 'ian' && +vv && !ianOk(S, r)) continue;
    if (!setFarm(S, r, k, vv)) n++;
  }
  return n;
}
function stewardMonth(S) {
  const A = autoCfg(S), m = monthOf(S.t);
  if (S.over || yearF(S) >= HANDOFF_YEAR) return;
  if (A.seek && officeOpen(S)) famChars(S).filter(c => seekable(S, c)).forEach(c => { if (spare(S) >= A.bribe) seekOffice(S, c, A.bribe); });
  if (A.marry && (m === 2 || m === 8)) marryAll(S);
  if (A.edu && m === 1) eduAll(S, A.edu);
}
// 대기열: 과거 응시를 대신 정하고, 결과 알림을 연대기로 넘긴다
function stewardQueue(S) {
  const A = autoCfg(S);
  if (A.exam) for (let i = 0; i < S.queue.length; i++) {
    const q = S.queue[i]; if (q.k !== 'exam') continue;
    S.queue.splice(i, 1); S.queue.unshift(q);
    const v = evView(S, q);
    if (!v) { S.queue.shift(); i--; continue; }
    const pickI = v.choices.length >= 3 ? (A.exam === 1 ? 0 : 1) : v.choices.length - 1;
    const r = resolveChoice(S, pickI);
    if (S.queue[0] && S.queue[0].k === 'msg') S.queue.shift();
    logMsg(S, 'off', `[집사] ${q.n} — ${r ? r.replace(/\n/g, ' · ') : '응시자 없음'}`);
    i = -1;
  }
  if (A.msg) for (let i = S.queue.length - 1; i >= 0; i--) {
    const q = S.queue[i]; if (q.k !== 'msg') continue;
    S.queue.splice(i, 1); logMsg(S, 'fam', `${q.title}: ${String(q.text || '').replace(/\n+/g, ' · ')}`);
  }
}
const _dayTickB = dayTick;
dayTick = function (S) {
  const t = S.t; _dayTickB(S);
  if (S.t !== t) stewardMonth(S);
  if (S.queue.length && S.auto) stewardQueue(S);
};

/* ── 화면 조각 ── */
function landCapLine(S, r) {
  const F = regionFarm(r), cap = landCap(S, r), n = S.est.land[r] || 0;
  return `고을 농지 약 <b>${F.toLocaleString()}</b>마지기(≈${Math.round(regionGyeol(r)).toLocaleString()}결)${isGokchang(r) ? ' · <b class="good">곡창</b>' : ''} · 우리 한도 <b>${cap.toLocaleString()}</b>마지기(${pct(n / cap)} 채움)${pendingReclaim(S, r) ? ` · 개간 중 ${pendingReclaim(S, r)}` : ''} · 올해 매물 <b>${marketLeft(S, r)}</b>/${marketSize(r)} · 미개간지 ${reclaimLeft(S, r).toLocaleString()}`;
}
function buyBtns(S, r) {
  const b = buyBlock(S, r), room = buyRoom(S, r);
  if (b) return `<span class="small bad">${esc(b)}</span>`;
  const ks = [10, 50, 200].filter(k => k <= room);
  const mx = buyMaxN(S, r, S.est.rice - autoCfg(S).reserve);
  return ks.map(k => `<button class="btn sm" data-a="buy" data-v="${k}">${k}마지기 사기(${fmtRice(S, buyCost(S, r, k))})</button>`).join('')
    + (mx > 0 ? `<button class="btn sm ghost" data-a="buyMax" title="곳간에서 집사 비축분을 뺀 만큼">살 수 있는 만큼(${mx}마지기, ${fmtRice(S, buyCost(S, r, mx))})</button>` : '');
}
function farmAllCard(S) {
  return `<h4>모든 땅에 한 번에</h4><div class="seg">
    <button class="btn xs ghost" data-a="farmAll" data-k="ian" data-v="1">이앙법 쓰기</button><button class="btn xs ghost" data-a="farmAll" data-k="maeum" data-v="far">먼 땅(40리 넘게)에 마름</button>
    <button class="btn xs ghost" data-a="farmAll" data-k="manure" data-v="1">거름 내기</button><button class="btn xs ghost" data-a="farmAll" data-k="manure" data-v="0">거름 끊기</button></div>
    <p class="small dim">살림이 클수록 관리비(마름·도조 관리·송사)가 늘고, 2천 석 넘게 쌓아 둔 곡식은 해마다 묵어서 준다. 올해 관리비 약 ${fmtRice(S, estateMgmt(S))}.</p>`;
}
function stewardCard(S) {
  const A = autoCfg(S);
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, n]) => `<button class="btn xs ${A[k] === v ? 'on' : 'ghost'}" data-a="auto" data-k="${k}" data-v="${v}">${n}</button>`).join('')}</div>`;
  const nSeek = famChars(S).filter(c => seekable(S, c)).length, nMar = famChars(S).filter(c => marriable(S, c)).length;
  return `<div class="card"><h3>집사 <span class="dim small">되풀이되는 일을 맡긴다</span></h3>
    <h4>한 번에 처리</h4><div class="btns">
      <button class="btn sm" data-a="seekAll" data-v="0" ${nSeek ? '' : 'disabled'}>모두 천거(${nSeek}명)</button><button class="btn sm ghost" data-a="seekAll" data-v="50" ${nSeek ? '' : 'disabled'}>모두 청탁 천거(1인 50석)</button>
      <button class="btn sm" data-a="marryAll" ${nMar ? '' : 'disabled'}>혼기 찬 자녀 모두 혼담(${nMar}명)</button></div>
    <p class="small dim">천거: 자격(급제·음서)이 있고 상중·대기 중이 아닌 18세 이상 남자. 혼담: 받아 줄 가능성 60% 이상인 집안 가운데 위세가 가장 높은 곳.</p>
    <h4>맡겨 두기</h4>
    <table class="tbl small"><tr><td>과거 응시</td><td>${seg('exam', [[0, '직접'], [1, '모두 응시'], [2, '20% 넘는 사람만']])}</td></tr>
      <tr><td>천거</td><td>${seg('seek', [[0, '직접'], [1, '자격 있으면 늘']])}${A.seek ? seg('bribe', [[0, '청탁 없이'], [50, '청탁 50석'], [150, '청탁 150석']]) : ''}</td></tr>
      <tr><td>혼인</td><td>${seg('marry', [[0, '직접'], [1, '2·8월에 혼담']])}</td></tr>
      <tr><td>교육</td><td>${seg('edu', [[0, '직접'], [1, '서당'], [2, '향교·선비'], [3, '대학자']])}</td></tr>
      <tr><td>결과 알림</td><td>${seg('msg', [[0, '창으로'], [1, '연대기에만']])}</td></tr>
      <tr><td>곳간 비축</td><td>${seg('reserve', [[0, '없음'], [300, '300석'], [1000, '1천 석'], [3000, '3천 석']])}</td></tr></table>
    <p class="small dim">집사는 비축분 아래로 곳간을 쓰지 않는다. 역사 사건과 집안의 큰일은 언제나 직접 정한다.</p></div>`;
}
