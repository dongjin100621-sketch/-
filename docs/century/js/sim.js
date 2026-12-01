'use strict';
/* 산업의 세기 — 시뮬레이션. DOM 없이 돌아가므로 node로 밸런스를 시험할 수 있다(tools/century_sim.js).
   한 틱 = 1주. 순서: 효과 집계 → 고용 → 생산 → 인구 소득·소비 → 무역 → 시장 가격 → 재정 → 건설 → 정치 → 인구·문해율 → 연구 → 외교 → 사건 */

const SIM = (() => {
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const rnd = () => Math.random();
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

  /* ── 날짜 ─────────────────────────────── */
  function dateOf(week) {
    const d = new Date(Date.UTC(START_YEAR, 0, 1) + week * 7 * 864e5);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }
  const dateStr = w => { const t = dateOf(w); return `${t.y}년 ${t.m}월 ${t.d}일`; };
  const year = S => dateOf(S.week).y;

  /* ── 기록 ─────────────────────────────── */
  function log(S, cat, t, cls) {
    if (S._warm) return;
    S.log.push({ w: S.week, cat, t, c: cls || '' });
    if (S.log.length > 250) S.log.splice(0, S.log.length - 250);
  }

  /* ── 효과(모디파이어) 집계 ─────────────── */
  function mods(S) {
    const m = {};
    const add = o => { for (const k in o) m[k] = (m[k] || 0) + o[k]; };
    for (const g in S.laws) add(LAWS[g].opts[S.laws[g]].mod || {});
    for (const t in S.techs) if (TECHS[t].mod) add(TECHS[t].mod);
    for (const x of S.timed) add({ [x.key]: x.val });
    for (const n in S.nations) {
      const N = S.nations[n], T = N.treaties;
      if (T.research) add({ innovMult: NATIONS[n].gdpX >= 1 ? 0.12 : 0.08 });
      if (T.nonaggr) add({ stability: 1 });
      if (T.alliance) add({ prestige: 10 });
      if (T.customs) add({ convoys: 20 });
    }
    let privCo = 0;
    for (const c of S.companies || []) {
      if (c.prosperity >= 70) add(COMPANY_TYPES[c.type].bonus);
      if (!c.state) privCo++;
      if (c.charter === 'monopoly') add({ ig_petite: -1, ig_unions: -0.5 });
    }
    if (privCo) add({ ig_industrialists: Math.min(2, privCo * 0.4) });
    // 전쟁: 피로가 쌓일수록 불안, 군부는 만족
    if (S.wars && S.wars.length) {
      const ex = Math.max(...S.wars.map(w => w.exh)), ws = Math.max(0.2, 1 + (m.warStab || 0));
      add({ stability: -(1 + ex * 0.1) * ws, ig_armed: 2, ig_unions: -ex / 30, ig_rural: -ex / 40, ig_intelligentsia: -ex / 40, legit: -Math.max(0, ex - 50) * 0.1 });
    }
    if (S.infamy > 25) add({ ig_intelligentsia: -(S.infamy - 25) / 25 });
    for (const n in S.nations) { const o = S.nations[n].openMkt; if (o && o.side === 'them' && o.until > S.week) add({ ig_industrialists: -1 }); }
    if ((S.reps || []).some(r => r.dir === 'out')) add({ stability: -1 });
    // 종교: 전국 신자 비율만큼 신앙별 효과, 교회 보조금
    if (S.faithNat) for (const f in FAITHS) { const sh = S.faithNat[f] || 0; for (const k in FAITHS[f].eff) add({ [k]: FAITHS[f].eff[k] * sh }); }
    if (S.churchSub) add({ ig_devout: S.churchSub * 1, stability: S.churchSub * 1, ig_intelligentsia: -S.churchSub * 0.5 });
    const P = S.policy;
    if (P) {
      const gap = (S.rateEff == null ? P.rate : S.rateEff) - NEUTRAL_RATE, inf = S.inflation || 0;
      add({ ig_landowners: clamp(gap * 25 - Math.max(0, inf - 0.03) * 25, -4, 3), ig_industrialists: clamp(-gap * 25 - Math.max(0, inf - 0.04) * 20, -4, 3),
            ig_unions: clamp(P.minWage * 1 + P.works * 0.7 - Math.max(0, inf - 0.03) * 30, -5, 4), ig_rural: clamp(P.works * 0.5 - gap * 15 - Math.max(0, inf - 0.03) * 25, -4, 3),
            ig_petite: clamp(-P.minWage * 0.5 - Math.max(0, inf - 0.03) * 30, -4, 2), ig_intelligentsia: -P.print * 0.5 });
      if (P.minWage) add({ ig_industrialists: -P.minWage * 0.7 });
      if (P.works) add({ ig_industrialists: -P.works * 0.3 });
    }
    return m;
  }
  const M = (S, k) => S._m[k] || 0;

  /* ── 해금 ─────────────────────────────── */
  const known = (S, t) => !t || !!S.techs[t];
  const goodOk = (S, g) => known(S, GOODS[g].unlock);
  const buildingOk = (S, b) => known(S, BUILDINGS[b].unlock);
  const lawOk = (S, g, o) => known(S, LAWS[g].opts[o].unlock);
  function techAvailable(S, t) { return !S.techs[t] && TECHS[t].req.every(r => S.techs[r]); }
  function techCost(S, t) {
    const T = TECHS[t];
    let c = ERA_COST[T.era];
    // 다른 나라들이 이미 알고 있는 시대의 기술은 싸진다
    const eraYear = START_YEAR + (T.era - 1) * 15;
    if (year(S) >= eraYear + 12) c *= 0.75;
    return Math.round(c);
  }

  /* ── 건물 사양(선택한 생산 방식 합산) ─── */
  function spec(S, id) {
    const B = BUILDINGS[id], st = S.b[id];
    const r = { in: {}, out: {}, jobs: {}, special: {}, pms: [] };
    B.groups.forEach((g, gi) => {
      const pm = g.pms[st.pm[gi]] || g.pms[0];
      r.pms.push(pm);
      for (const k in pm.in || {}) r.in[k] = (r.in[k] || 0) + pm.in[k];
      for (const k in pm.out || {}) r.out[k] = (r.out[k] || 0) + pm.out[k];
      for (const k in pm.jobs || {}) r.jobs[k] = (r.jobs[k] || 0) + pm.jobs[k];
      for (const k in pm.special || {}) r.special[k] = (r.special[k] || 0) + pm.special[k];
    });
    for (const k in r.jobs) if (r.jobs[k] < 0) r.jobs[k] = 0;
    return r;
  }
  const isState = (id) => BUILDINGS[id].owner === 'state';
  function resUsed(S, res) {
    let n = 0;
    for (const id in BUILDINGS) if (BUILDINGS[id].res === res) n += S.b[id].levels + queued(S, id);
    return n;
  }
  function queued(S, id) {
    let n = 0;
    for (const q of S.queue) if (q.b === id) n++;
    for (const q of S.privQueue) if (q.b === id) n++;
    return n;
  }
  function canBuild(S, id) {
    const B = BUILDINGS[id];
    if (!buildingOk(S, id)) return { ok: false, why: '기술 필요: ' + TECHS[B.unlock].name };
    if (B.res && resUsed(S, B.res) >= S.res[B.res]) return { ok: false, why: RESOURCES[B.res] + ' 부족 (' + S.res[B.res] + ' 중 모두 사용)' };
    if (S.regions && !S.regions.some((g, i) => canBuildIn(S, id, i).ok)) return { ok: false, why: B.coastal ? '지을 수 있는 해안 지역이 없습니다' : '모든 지역의 ' + (RESOURCES[B.res] || '자리') + '가 찼습니다' };
    return { ok: true };
  }

  /* ── 새 게임 ──────────────────────────── */
  function create(name) {
    const S = {
      v: 1, name: name || '아르덴 왕국', week: 0, speed: 1,
      treasury: 60000, taxLevel: 2, pop: START_POP, literacy: 0.18, wageIdx: 1,
      res: Object.assign({}, START_RES), b: {}, prices: {}, ratio: {}, world: {}, consTax: {},
      laws: Object.assign({}, START_LAWS), enacting: null,
      gov: { landowners: true, devout: true, armed: true }, govCooldown: 0,
      techs: {}, research: null, researchProg: 0, techQueue: [],
      queue: [], privQueue: [], pool: 20000, prestige: 0,
      routes: [], routeSeq: 1, nations: {}, loans: [],
      timed: [], log: [], hist: [], goals: {}, pending: null,
      nextEvent: 30 + Math.floor(rnd() * 20), nextProposal: 40 + Math.floor(rnd() * 30),
      stability: 60, legitimacy: 50, approval: {}, clout: {}, rank: 6, stats: {}, startGdp: 1,
      cycPh: rnd() * Math.PI * 2, cycShock: 0, cycle: 0, cycLabel: '확장', stockIdx: 100, startProfit: 1, devs: [], devDone: {}, companies: [], coSeq: 1,
      policy: { rate: 0.05, print: 0, minWage: 0, works: 0 }, rateEff: 0.05, inflation: 0.015, cpi: 100, bubble: 0, tariffOv: {}
    };
    for (const t of START_TECHS) S.techs[t] = true;
    for (const id in BUILDINGS) S.b[id] = { levels: START_BUILDINGS[id] || 0, pm: BUILDINGS[id].groups.map((g, i) => (START_PM[id] || [])[i] || 0), activity: 1, sub: false, stateLv: 0, last: null };
    for (const g in GOODS) { S.prices[g] = GOODS[g].base; S.ratio[g] = 1; S.world[g] = 1; }
    for (const g of START_CONS_TAX) S.consTax[g] = true;
    S.profile = rollProfile();
    const targets = profileTargets(S.profile);
    clampStartBuildings(S, targets);
    setupRegions(S, targets);
    for (const g of S.regions) g.oilPot = Math.round((g.oilPot || 0) * S.profile.oil);
    initFaith(S);
    for (const n in NATIONS) S.nations[n] = { rel: NATIONS[n].rel, treaties: {}, improving: false, embargo: false, aiEmbargo: false, gdp: 0, army: 0 };
    setupNations(S);
    initWar(S);
    // 시작 시장이 자리 잡도록 미리 돌린다
    S._warm = true;
    for (let i = 0; i < 60; i++) tick(S);
    S._warm = false;
    S.week = 0; S.hist = []; S.timed = [];
    S.treasury = 60000; S.pool = 20000;
    S.startGdp = S.stats.gdp;
    S.cycle = clamp(0.2 * Math.sin(S.cycPh), -0.5, 0.5); S.cycLabel = cycleLabel(S.cycle);
    S.startProfit = Math.max(1, S._privProfit || 1); S._profitSm = S.startProfit; S.stockIdx = 100;
    for (const n in NATIONS) {
      S.nations[n].gdp = S.startGdp * NATIONS[n].gdpX;
      S.nations[n].army = Math.max(50, S.stats.army) * NATIONS[n].armyX;
      S.nations[n].navy = Math.max(20, S.stats.navy || 0) * (NATIONS[n].navyX || 1);
    }
    computeRank(S);
    S.queue = []; S.privQueue = [];
    log(S, 'sys', `${dateStr(0)}, ${S.name}의 새 시대가 열렸습니다. 산업을 일으켜 열강의 반열에 오르십시오.`, 'good');
    log(S, 'sys', '도움말: 건물 탭에서 건설하고, 법 탭에서 개혁하며, 기술 탭에서 연구를 고르세요.', '');
    record(S);
    return S;
  }

  /* ── 한 주 진행 ───────────────────────── */
  function tick(S) {
    S._m = mods(S);
    const st = { goods: {}, budget: { inc: {}, exp: {} } };
    for (const g in GOODS) st.goods[g] = { prod: 0, imp: 0, pop: 0, bld: 0, exp: 0, sup: 0, dem: 0 };
    const G = st.goods;

    /* 노동 인구와 자격: 지역마다 그 지역 인구·문해율로 */
    const L = S.literacy;
    const share = clamp(1 / POP_PER_WORKER + M(S, 'workforce'), 0.3, 0.55);
    const RG = S.regions, NR = RG.length;
    const Wr = RG.map(g => g.pop * share);
    const W = Wr.reduce((a, b) => a + b, 0);
    const capR = RG.map((g, i) => { const l = g.lit, w = Wr[i]; return {
      machinists: w * (0.04 + 0.22 * l), clerks: w * 0.12 * l, bureaucrats: w * 0.05 * l,
      engineers: w * 0.05 * l * l, academics: w * 0.03 * l * l, officers: w * (0.003 + 0.012 * l),
      shopkeepers: w * 0.05, aristocrats: w * 0.02, capitalists: w * 0.02 }; });
    const cap = {}; for (const c of capR) for (const k in c) cap[k] = (cap[k] || 0) + c[k];
    const hiredR = RG.map(() => ({}));
    const wantP = {};
    const wpP = S.wpP || (S.wpP = {});
    const wageOf = p => BASE_WAGE * S.wageIdx * PROFS[p].wage * (wpP[p] || 1);
    const remR = Wr.slice();
    const wpR = S._wpR || RG.map(() => 1);         // 지역 임금 프리미엄(지난주)
    const infraRat = S._infraR || RG.map(() => 1);  // 지역 인프라 충족(지난주)

    /* 동원: 노동 인구 일부를 징집한다(고용보다 먼저 빠진다) */
    if (!S._warm) S.mobF = clamp((S.mobF || 0) + clamp(MOBILIZATION[S.mob || 0].share - (S.mobF || 0), -0.004, 0.0025 * (1 + M(S, 'mobSpeed'))), 0, 0.1);
    // 병영·관청 등 국가 시설이 사람을 뽑은 다음, 민간 고용보다 먼저 징집한다
    const mobR = RG.map(() => 0);
    let mobilized = 0, mobDone = false;
    const conscript = () => {
      mobDone = true;
      if (S._warm || !S.mobF) return;
      RG.forEach((g, i) => { const h = Math.min(remR[i], Wr[i] * S.mobF); mobR[i] = h; remR[i] -= h; mobilized += h; if (h > 0) hiredR[i].soldiers = (hiredR[i].soldiers || 0) + h; });
    };
    // 적에게 점령된 지역은 생산이 준다
    const occR = RG.map(() => 0);
    for (const w of S.wars || []) if (w.occ > 0 && w.occReg != null && occR[w.occReg] != null) occR[w.occReg] = Math.max(occR[w.occReg], w.occ);

    /* 안정도에 따른 생산 배수 */
    const stabF = S.stability < 30 ? 1 - (30 - S.stability) / 100 : S.stability > 70 ? 1.03 : 1;

    /* 고용: 국가 시설 먼저, 그다음 지난주 이윤이 높은 순 */
    const ids = Object.keys(BUILDINGS).filter(id => S.b[id].levels > 0);
    const order = ids.slice().sort((a, b) => prio(S, b) - prio(S, a));
    const R = {};
    for (const id of order) {
      if (!mobDone && !isState(id)) conscript();
      const b = S.b[id], sp = spec(S, id), B = BUILDINGS[id];
      const act = id === 'construction' ? clamp(S._constrUtil == null ? 1 : S._constrUtil + 0.1, 0.15, 1) : isState(id) || b.sub ? 1 : b.activity;
      let wantW = 0, gotW = 0, tm = 0, infF = 0;
      const hired = {}, hr = {};
      for (let i = 0; i < NR; i++) {
        const lv = b.rl[i] || 0;
        if (!lv) continue;
        hr[i] = {};
        for (const p in sp.jobs) {
          const want = sp.jobs[p] * lv * act;
          wantP[p] = (wantP[p] || 0) + want;
          let can = Math.min(want, remR[i]);
          if (capR[i][p] != null) can = Math.min(can, Math.max(0, capR[i][p] - (hiredR[i][p] || 0)));
          hr[i][p] = can; hired[p] = (hired[p] || 0) + can; hiredR[i][p] = (hiredR[i][p] || 0) + can; remR[i] -= can;
          const wt = PROFS[p].wage; wantW += want * wt; gotW += can * wt;
        }
        tm += lv * (1 + regionCat(RG[i], B.cat)) * (1 - occR[i]);
        infF += lv * (0.7 + 0.3 * Math.min(1, infraRat[i] == null ? 1 : infraRat[i]));
      }
      R[id] = { sp, hired, hr, staff: wantW > 0 ? gotW / wantW : 0, act, tm: b.levels ? tm / b.levels : 1, infF: b.levels ? infF / b.levels : 1 };
    }
    if (!mobDone) conscript();
    // 공공 사업: 지역마다 남은 노동력(실업자 우선, 자급농은 목표의 30%까지)
    const P = S.policy || { rate: 0.05, print: 0, minWage: 0, works: 0 };
    const pwR = RG.map((g, i) => {
      const tgt = Wr[i] * POLICY.works.share[P.works || 0];
      const h = Math.min(remR[i], tgt, ((S._unempR && S._unempR[i]) || 0) * Wr[i] + tgt * 0.3);
      remR[i] -= h; hiredR[i].laborers = (hiredR[i].laborers || 0) + h;
      return h;
    });
    const pwHired = pwR.reduce((a, b) => a + b, 0);
    const hiredTot = {};
    for (const h of hiredR) for (const p in h) hiredTot[p] = (hiredTot[p] || 0) + h[p];
    const remaining = remR.reduce((a, b) => a + b, 0);
    // 직업별 노동 시장: 구인난(빈 일자리)이면 그 직업 임금이 오르고, 남는 사람이 많으면 내린다
    const vacP = {};
    if (!S._warm) for (const p in wantP) {
      if (wantP[p] < 1 || PROFS[p].strata === 'upper') continue;
      const vac = Math.max(0, 1 - (hiredTot[p] || 0) / wantP[p]);
      vacP[p] = vac;
      const cur = wpP[p] || 1;
      // 실업자가 많으면 비숙련 임금이 눌린다(자급농은 일자리를 찾지 않으므로 빼고)
      const slack = PROFS[p].qual ? 0 : Math.min(1, (S._unempRate || 0) * 8);
      const tgt = vac > 0.03 ? cur * (1 + Math.min(0.012, vac * 0.04)) : cur + (1 - slack * 0.12 - cur) * 0.01;
      wpP[p] = clamp(tgt, 0.75, 3);
    }
    const employed = W - remaining;

    /* 자급농·실업자: 지역마다 남은 농지만큼 자급 */
    const peasR = [], unR = [];
    RG.forEach((g, i) => {
      let arUsed = 0;
      for (const id in BUILDINGS) if (BUILDINGS[id].res === 'arable') arUsed += S.b[id].rl[i] || 0;
      const slots = Wr[i] * 0.68 + Math.max(0, (g.res.arable || 0) - arUsed) * 40000;
      const pe = Math.min(remR[i], slots);
      peasR.push(pe); unR.push(remR[i] - pe);
    });
    const idle = remaining;
    const peasants = peasR.reduce((a, b) => a + b, 0);
    const unemployed = unR.reduce((a, b) => a + b, 0);

    /* 생산 */
    const out = {}; // special 합계
    const outR = RG.map(() => ({})), incR = RG.map(() => ({})), gdpR = RG.map(() => 0);
    let gdpW = 0, vaSum = 0, vaWorkers = 0, finFees = 0;
    const constrNeed = S.queue.length + S.privQueue.length > 0;
    for (const id of order) {
      const r = R[id], b = S.b[id], sp = r.sp, B = BUILDINGS[id];
      const base = b.levels * r.act * r.staff;
      // 투입재 충족률(가치 가중)
      let fv = 0, tv = 0;
      for (const g in sp.in) { const v = sp.in[g] * GOODS[g].base; tv += v; fv += v * S.ratio[g]; }
      const fin = tv > 0 ? fv / tv : 1;
      let util = 1;
      if (id === 'construction') util = r.act > 0 ? clamp((S._constrUtil == null ? 1 : S._constrUtil) / r.act, 0, 1) : 0;
      let pm = 1 + M(S, 'prod') + M(S, 'prod_' + B.cat);
      const scale = isState(id) ? 1 : scaleBonus(S, id) * (1 + coThroughput(S, id));
      const eff = base * (0.35 + 0.65 * fin) * stabF * (isState(id) ? 1 : r.infF * (1 + (S.cycle || 0) * 0.08) * (1 + Math.min(0, S.inflation || 0) * 1.5)) * pm * scale * r.tm;
      r.in = {}; r.out = {}; r.fin = fin;
      let inCost = 0, rev = 0;
      for (const g in sp.in) {
        const q = sp.in[g] * base * util * (id === 'barracks' && S.techs.m_logistics ? 0.9 : 1);
        r.in[g] = q; G[g].bld += q; inCost += q * S.prices[g] * S.ratio[g];
      }
      for (const g in sp.out) {
        const q = sp.out[g] * eff * (1 + M(S, 'out_' + g));
        r.out[g] = q; G[g].prod += q; rev += q * S.prices[g];
      }
      // 금융 지구는 투자 자금에서 수수료를 받는다
      if (sp.special.finance && !S._warm) { const fee = sp.special.finance * base * FIN_FEE * (1 + (S.cycle || 0)); r.fee = fee; rev += fee; finFees += fee; }
      for (const k in sp.special) {
        // 인프라·수송선은 시설이 있는 것만으로 제공(가동률 무관)
        const amt = k === 'infra' || k === 'convoys' ? b.levels * (0.5 + 0.5 * r.staff) : base * (0.35 + 0.65 * fin);
        out[k] = (out[k] || 0) + sp.special[k] * amt;
        for (const i in r.hr) outR[i][k] = (outR[i][k] || 0) + sp.special[k] * amt * b.rl[i] / b.levels;
      }
      let wages = 0;
      for (const i in r.hr) for (const p in r.hr[i]) {
        const wg = r.hr[i][p] * wageOf(p) * wpR[i];
        wages += wg; incR[i][p] = (incR[i][p] || 0) + wg;
      }
      for (const i in r.hr) gdpR[i] += rev * b.rl[i] / b.levels;
      r.rev = rev; r.inCost = inCost; r.wages = wages; r.profit = rev - inCost - wages; r.scale = scale;
      gdpW += rev;
      if (!isState(id)) { vaSum += rev - inCost; vaWorkers += sum(r.hired); }
    }

    /* 국가 시설 산출 */
    // 건설 부문은 일감만큼만 고용하므로, 능력치는 전원 고용을 가정해 계산한다
    const cs = S.b.construction, csR = R.construction;
    S._constrCap = cs.levels > 0 && csR ? (spec(S, 'construction').special.construction || 0) * cs.levels * (csR.staff || 0) * (0.35 + 0.65 * csR.fin) * (1 + M(S, 'constrMult')) : 0;
    const bureauSup = (out.bureaucracy || 0) * (1 + M(S, 'bureauMult')) + 20;
    const bureauDem = S.pop / 1e5 * 1.5 * (1 + M(S, 'bureauDemand')) + countTreaties(S) * 2;
    const taxEff = Math.min(1.1, (0.5 + 0.5 * Math.min(1, bureauSup / bureauDem)) * (1 + M(S, 'taxEff')));
    const pwUnits = pwHired / 1000;
    const pwIn = goodOk(S, 'cement') ? { wood: pwUnits * 0.15, cement: pwUnits * 0.15 } : { wood: pwUnits * 0.3 };
    let pwCost = pwHired * BASE_WAGE * S.wageIdx;
    for (const g in pwIn) { G[g].bld += pwIn[g]; pwCost += pwIn[g] * S.prices[g] * S.ratio[g]; }
    // 동원병: 급여와 군수품(소총·탄약·식료품·의복)
    const mobK = mobilized / 1000, mobWage = mobilized * BASE_WAGE * S.wageIdx * MOB_PAY;
    const mobIn = Object.assign({}, MOB_GOODS); if (S.techs.m_artillery) mobIn.artillery = MOB_ARTY;
    let mobGoodsCost = 0, mfv = 0, mtv = 0;
    for (const g in mobIn) {
      if (!G[g]) continue;
      const q = mobIn[g] * mobK; G[g].bld += q; mobGoodsCost += q * S.prices[g] * S.ratio[g];
      const v = mobIn[g] * GOODS[g].base; mtv += v; mfv += v * S.ratio[g];
    }
    const mobSupply = mtv > 0 ? mfv / mtv : 1;
    const mobCost = (mobWage + mobGoodsCost) * Math.max(0.3, 1 + M(S, 'mobCost'));
    const mobPower = mobK * MOB_POWER * (1 + M(S, 'armyMult')) * (1 + M(S, 'mobMult')) * (0.3 + 0.7 * mobSupply);
    const infraSupR = RG.map((g, i) => TERRAINS[g.terrain].infra + regionSum(g, 'infra') + M(S, 'infra') / NR + (outR[i].infra || 0) + pwR[i] / 1000 * 0.12 + (g.focus ? 6 : 0));
    const infraDemR = RG.map((g, i) => { let d = 0; for (const id of ids) if (!isState(id)) d += (S.b[id].rl[i] || 0) * 0.6; return d; });
    S._infraR = RG.map((g, i) => infraDemR[i] > 0 ? infraSupR[i] / infraDemR[i] : 2);
    const infraSup = infraSupR.reduce((a, b) => a + b, 0), infraDem = infraDemR.reduce((a, b) => a + b, 0);
    S._infraRatio = infraDem > 0 ? infraSup / infraDem : 1;
    const army = (out.army || 0) * (1 + M(S, 'armyMult'));
    const navy = (out.navy || 0) * (1 + M(S, 'navyMult'));
    const innovation = (20 + (out.innovation || 0) + L * 40 + (S._coInnov || 0) + RG.reduce((a, g) => a + regionSum(g, 'innov'), 0)) * (1 + M(S, 'innovMult'));
    const convoySup = (6 + (out.convoys || 0) + M(S, 'convoys') + RG.reduce((a, g) => a + regionSum(g, 'convoys'), 0)) * Math.max(0.1, 1 + M(S, 'convoyMult'));
    S._finPts = out.finance || 0;
    const healthSup = (out.health || 0) * (1 + M(S, 'healthMult')), healthDem = S.pop / 1e5;
    if (S._churchEduR) RG.forEach((g, i) => { outR[i].education = (outR[i].education || 0) + (S._churchEduR[i] || 0); out.education = (out.education || 0) + (S._churchEduR[i] || 0); });
    const eduSup = out.education || 0, eduDem = S.pop / 1e5 * 2;
    S._healthR = healthSup / healthDem; S._eduR = eduSup / eduDem;
    const goldInc = (out.gold || 0) * GOLD_PRICE * Math.max(0.2, 1 + M(S, 'goldValue'));

    /* 임금 수준: 민간 부가가치의 일부 + 노동 시장 압박 */
    const vaPer = vaWorkers > 0 ? vaSum / vaWorkers : BASE_WAGE;
    const tight = 1 + Math.max(0, employed / W - 0.55) * 1.5 - Math.min(0.5, (S._unempRate || 0) * 2);
    const wageFloor = M(S, 'wageFloor') || 0.6;
    const mwUp = S.laws.labor === 'none' ? 0 : POLICY.minWage.floor[P.minWage || 0];
    const wageTarget = clamp(vaPer * 0.55 / BASE_WAGE * tight * (1 + mwUp), wageFloor, 8);
    S.wageIdx += (wageTarget - S.wageIdx) * 0.03;
    if (S.wageIdx < wageFloor) S.wageIdx += (wageFloor - S.wageIdx) * 0.2;

    /* 소유·배당 */
    const nationalize = M(S, 'nationalize') > 0;
    const divTax = Math.max(0, M(S, 'tax_div') * (1 + M(S, 'taxDivMult'))) * TAX_LEVELS[S.taxLevel].mult;
    const rate = S.rateEff == null ? 0.05 : S.rateEff, gap = rate - NEUTRAL_RATE;
    const rateInvMult = clamp(1 - gap * 6, 0.3, 1.6);
    const reinvest = clamp((M(S, 'reinvest') + Math.min(0.15, (S._finPts || 0) / 400)) * (1 + (S.cycle || 0) * 1.5) * rateInvMult, 0, 0.7);
    const ptCostNow = constructionPointCost(S);
    let capCostTot = 0;
    let privProfit = 0;
    const income = {}; for (const p in PROFS) income[p] = 0;
    let govCost = 0, stateProfit = 0, subsidy = 0, divTaxInc = 0, poolIn = 0;
    for (const id of order) {
      const r = R[id], b = S.b[id], B = BUILDINGS[id];
      for (const i in r.hr) for (const p in r.hr[i]) income[p] += r.hr[i][p] * wageOf(p) * wpR[i];
      if (B.owner === 'state') {
        if (id !== 'construction') govCost += r.inCost + r.wages; else govCost += r.wages;
        continue;
      }
      // 기업 재무: 부채 이자를 내고, 흑자면 원금 상환·내부 유보, 적자면 현금을 쓰고 모자라면 빌린다
      const F = firmOf(S, id, ptCostNow);
      const value = b.levels * B.cost * ptCostNow;
      const frate = Math.max(0.005, rate + FIRM_SPREAD + M(S, 'firmSpread') + clamp(F.debt / Math.max(1, value) - 0.5, 0, 1) * 0.04);
      const capCost = S._warm ? 0 : F.debt * frate / 52;
      r.capCost = capCost; r.opProfit = r.profit; r.profit -= capCost; capCostTot += capCost;
      let profit = r.profit;
      if (!S._warm && !b.sub) {
        if (profit > 0) {
          const amort = Math.min(F.debt, F.debt * FIRM_AMORT + (F.debt > value * 0.7 ? profit * 0.2 : 0), profit * 0.5);
          F.debt -= amort; profit -= amort;
          const keep = F.cash < value * 0.2 ? profit * FIRM_RETAIN : 0;
          F.cash += keep; profit -= keep;
          F.distress = Math.max(0, (F.distress || 0) - 1);
        } else {
          F.cash += profit;
          if (F.cash < 0) { F.debt += -F.cash; F.cash = 0; }
          if (F.debt > value * 1.0) F.distress = (F.distress || 0) + 1;
          profit = 0;
        }
        F.rate = frate;
        if (F.distress >= 26 && b.levels > 0) bankrupt(S, id, F, value);
      }
      if (r.profit < 0 && b.sub) { subsidy += -r.profit; profit = 0; }
      if (profit > 0) {
        privProfit += profit;
        const co = companyOf(S, id);
        const stShare = nationalize || (co && co.state) ? 1 : b.levels > 0 ? Math.min(1, b.stateLv / b.levels) : 0;
        stateProfit += profit * stShare;
        let priv = profit * (1 - stShare);
        if (co && !co.state) { const cut = priv * 0.1; co.cash += cut; priv -= cut; }
        if (co && co.state) co.cash += profit * 0.05;
        const tx = priv * divTax; divTaxInc += tx;
        const net = priv - tx;
        poolIn += net * reinvest;
        income[B.owner] += net * (1 - reinvest);
        for (const i in r.hr) incR[i][B.owner] = (incR[i][B.owner] || 0) + net * (1 - reinvest) * b.rl[i] / b.levels;
      }
      // 가동률: 적자면 줄이고 흑자면 늘린다
      if (!b.sub) {
        const margin = r.rev > 0 ? r.profit / r.rev : -1;
        if (margin < -0.02) b.activity = Math.max(0.2, b.activity - 0.03);
        else if (margin > 0.04) b.activity = Math.min(1, b.activity + 0.03);
      } else b.activity = 1;
    }

    /* 복지 */
    const welfare = M(S, 'welfare'), pension = M(S, 'pension');
    const welfareCost = ((unemployed + peasants * 0.5) * welfare + pension * (employed + idle) * 0.3) * (1 - M(S, 'welfareEff'));
    income.unemployed += unemployed * welfare;
    income.peasants += peasants * (0.034 + welfare * 0.5) + (S._charity || 0) * 0.6;
    income.unemployed += (S._charity || 0) * 0.4;
    if (pension) for (const p of ['laborers', 'farmers', 'soldiers', 'machinists']) income[p] += (hiredTot[p] || 0) * pension * 0.3;
    // 투자 협정: 외국 자본 유입
    for (const n in S.nations) if (S.nations[n].treaties.investment) poolIn += S.nations[n].gdp / 52 * 0.0015;
    // 자본 비용(이자)은 은행을 가진 상류층 소득·투자 자금으로
    income.capitalists += capCostTot * 0.5; income.aristocrats += capCostTot * 0.2; poolIn += capCostTot * 0.3;
    // 고금리는 해외 자본을, 저금리는 자본 유출을 부른다
    const hotMoney = (S.stats.gdpW || 0) * clamp(gap, -0.04, 0.06) * 0.04;
    poolIn += hotMoney;
    income.laborers += pwHired * BASE_WAGE * S.wageIdx;
    income.soldiers = (income.soldiers || 0) + mobWage;
    RG.forEach((g, i) => {
      if (mobR[i] > 0) { incR[i].soldiers = (incR[i].soldiers || 0) + mobWage * mobR[i] / mobilized; gdpR[i] += mobWage * mobR[i] / mobilized; }
      incR[i].laborers = (incR[i].laborers || 0) + pwR[i] * BASE_WAGE * S.wageIdx;
      incR[i].peasants = peasR[i] * (0.034 + welfare * 0.5);
      incR[i].unemployed = unR[i] * welfare;
      gdpR[i] += peasR[i] * 0.034 + pwR[i] * BASE_WAGE * S.wageIdx;
    });
    // 지역에 직접 배분하지 않은 소득(연금·이자·무역 이윤 등)은 그 직업 인원 비율로 나눈다
    const workersR = RG.map((g, i) => Object.assign({}, hiredR[i], { peasants: peasR[i], unemployed: unR[i] }));

    /* 직업별 인원 */
    const workers = Object.assign({}, hiredTot);
    workers.peasants = peasants; workers.unemployed = unemployed;
    for (const p in PROFS) workers[p] = workers[p] || 0;

    /* 세금과 소비 */
    const tl = TAX_LEVELS[S.taxLevel];
    const taxRate = { lower: M(S, 'tax_lower') * tl.mult, middle: M(S, 'tax_middle') * tl.mult, upper: M(S, 'tax_upper') * tl.mult };
    let incomeTax = 0;
    const spend = { lower: 0, middle: 0, upper: 0 };
    const spendP = {};
    for (const p in PROFS) {
      const s = PROFS[p].strata;
      let inc = income[p];
      // 자급농 소득 중 60%는 스스로 먹는 곡물(시장 밖)
      const cash = p === 'peasants' ? inc * 0.4 : inc;
      const tx = p === 'peasants' ? inc * taxRate.lower : p === 'unemployed' ? 0 : cash * taxRate[s];
      incomeTax += tx;
      const sp = (cash - tx) * SPEND_RATE[s];
      spendP[p] = sp; spend[s] += sp;
      if (s === 'upper') poolIn += (cash - tx - sp) * reinvest * 0.5;
    }
    incomeTax *= taxEff; divTaxInc *= taxEff;
    // 쌓이기만 하는 투자 자금 일부는 상류층 소비로 흘러나온다
    const leak = S._warm ? 0 : Math.max(0, S.pool) * 0.006;
    S.pool -= leak; spend.upper += leak;
    spend.upper *= 1 + (S.cycle || 0) * 0.5; spend.middle *= 1 + (S.cycle || 0) * 0.2;
    // 금리가 높으면 저축이 늘고 소비가 준다
    const rateSpend = { upper: clamp(1 - gap * 3, 0.7, 1.15), middle: clamp(1 - gap * 1.5, 0.8, 1.08) };
    S.pool += spend.upper * (1 - rateSpend.upper) * 0.5;
    spend.upper *= rateSpend.upper * (1 + M(S, 'consumer')); spend.middle *= rateSpend.middle * (1 + M(S, 'consumer'));
    // 십일조·헌금: 신자 비율·신앙심만큼 하층·중산층 지출에서 교회로
    const relShare = S.faithNat ? 1 - (S.faithNat.secular || 0) : 0.9;
    const tithe = S._warm ? 0 : (spend.lower + spend.middle) * 0.025 * M(S, 'tithe') * (S.piety || 0.6) * relShare;
    spend.lower -= tithe * 0.7; spend.middle -= tithe * 0.3;

    /* 소비 수요(계층별) */
    const consRate = 0.15 * tl.mult;
    let consTaxInc = 0;
    const realBy = { lower: 0, middle: 0, upper: 0 };
    const needUse = {};
    for (const s of ['lower', 'middle', 'upper']) {
      const cats = NEEDS.filter(n => Object.keys(n.goods).some(g => goodOk(S, g)) && n.share[s] > 0);
      // 엥겔의 법칙: 1인당 지출이 많을수록 식량·난방 비중이 줄고 서비스·사치 비중이 는다
      let popS = 0; for (const p in PROFS) if (PROFS[p].strata === s) popS += (workers[p] || 0) * POP_PER_WORKER;
      const rel = clamp((spend[s] / Math.max(1, popS)) / ENGEL_REF[s], 0.3, 12);
      const shareOf = n => n.share[s] * Math.pow(rel, NECESSITY[n.id] || 0);
      const tot = cats.reduce((a, n) => a + shareOf(n), 0);
      needUse[s] = {}; st.engel = st.engel || {}; st.engel[s] = {};
      for (const n of cats) {
        const budget = spend[s] * shareOf(n) / tot;
        st.engel[s][n.id] = shareOf(n) / tot;
        const gs = Object.keys(n.goods).filter(g => goodOk(S, g));
        const eff = g => S.prices[g] * (S.consTax[g] ? 1 + consRate : 1);
        const w = gs.map(g => n.goods[g] * Math.pow(GOODS[g].base / eff(g), 2));
        const ws = w.reduce((a, b) => a + b, 0);
        let got = 0, want = 0;
        gs.forEach((g, i) => {
          const q = budget * w[i] / ws / eff(g);
          G[g].pop += q;
          const qGot = q * S.ratio[g];
          if (S.consTax[g]) consTaxInc += qGot * S.prices[g] * consRate;
          realBy[s] += qGot * GOODS[g].base;
          got += qGot * GOODS[g].base; want += q * GOODS[g].base;
        });
        needUse[s][n.id] = want > 0 ? got / want : 1;
      }
    }
    consTaxInc *= taxEff;

    /* 생활 수준 */
    const hR = Math.min(1, S._healthR || 0);
    const infl = S.inflation || 0, inflPen = Math.max(0, infl - 0.03);
    const solMod = { lower: M(S, 'sol_lower') + hR - inflPen * 40, middle: M(S, 'sol_middle') + hR * 0.5 - inflPen * 30, upper: -inflPen * 10 };
    const sol = {}, solP = {}, realP = {};
    for (const s of ['lower', 'middle', 'upper']) {
      let popS = 0; for (const p in PROFS) if (PROFS[p].strata === s) popS += workers[p] * POP_PER_WORKER;
      sol[s] = 0;
      for (const p in PROFS) {
        if (PROFS[p].strata !== s) continue;
        const pp = workers[p] * POP_PER_WORKER;
        if (pp < 1) { solP[p] = null; continue; }
        let real = spend[s] > 0 ? realBy[s] * spendP[p] / spend[s] / pp : 0;
        if (p === 'peasants') real += income.peasants * 0.6 / pp;
        const v = clamp(5 + 4.5 * Math.log2(Math.max(real, 1e-6) / SOL_REF) + solMod[s] + tl.sol, 0, 60);
        solP[p] = v; sol[s] += v * pp; realP[p] = real;
      }
      sol[s] = popS > 0 ? sol[s] / popS : 0;
    }
    /* 지역 생활 수준: 같은 직업이라도 지역 소득 차(임금 프리미엄·배당 위치)와 지역 보건·특성으로 갈린다 */
    for (const p in PROFS) {
      const tot = workers[p] || 0, assigned = RG.reduce((a, g, i) => a + (incR[i][p] || 0), 0);
      const extra = (income[p] || 0) - assigned;
      if (tot > 0 && Math.abs(extra) > 1e-6) RG.forEach((g, i) => { incR[i][p] = (incR[i][p] || 0) + extra * (workersR[i][p] || 0) / tot; });
    }
    const regSt = RG.map((g, i) => {
      const hRi = Math.min(1, (outR[i].health || 0) / Math.max(1, g.pop / 1e5));
      const eRi = Math.min(1, (outR[i].education || 0) / Math.max(1, g.pop / 1e5 * 2));
      let sv = 0, sw = 0, lv = 0, lw = 0;
      for (const p in PROFS) {
        const w = workersR[i][p] || 0;
        if (w < 1 || realP[p] == null || !workers[p]) continue;
        const rel = (incR[i][p] / w) / Math.max(1e-9, income[p] / workers[p]);
        const s2 = PROFS[p].strata;
        const v = clamp(5 + 4.5 * Math.log2(Math.max(realP[p] * rel, 1e-6) / SOL_REF) + solMod[s2] - (s2 === 'lower' ? hR : s2 === 'middle' ? hR * 0.5 : 0) + (s2 === 'lower' ? hRi : s2 === 'middle' ? hRi * 0.5 : 0) + regionSum(g, 'sol') - M(S, 'discrim') * minorityShare(g) + tl.sol - occR[i] * 8, 0, 60);
        sv += v * w; sw += w;
        if (s2 === 'lower') { lv += v * w; lw += w; }
      }
      const emp = Wr[i] - remR[i];
      return { W: Wr[i], emp, peas: peasR[i], unemp: unR[i], sol: sw ? sv / sw : 0, solLower: lw ? lv / lw : 0, gdp: gdpR[i] * 52, gdpPc: gdpR[i] * 52 / Math.max(1, g.pop),
        infraS: infraSupR[i], infraD: infraDemR[i], hR: hRi, eR: eRi, wp: wpR[i], empRate: Wr[i] > 0 ? emp / Wr[i] : 0 };
    });

    /* 무역로 */
    const tarImp = M(S, 'tarImp'), tarExp = M(S, 'tarExp');
    let convoyDem = 0;
    for (const rt of S.routes) convoyDem += rt.level * routeConvoy(S, rt);
    const blockUs = Math.max(0, ...(S.wars || []).map(w => w.blockUs || 0));
    const convoyF = (convoyDem > 0 ? Math.min(1, convoySup / convoyDem) : 1) * (1 - 0.6 * blockUs);
    let tariffInc = 0, tradeProfit = 0;
    const usedCap = {};
    for (const rt of S.routes) {
      const N = S.nations[rt.nation];
      const blocked = N.embargo || N.aiEmbargo || enemyOf(S, rt.nation);
      const om = N.openMkt && N.openMkt.until > S.week ? N.openMkt.side : null;
      const key = rt.nation + ':' + rt.good + ':' + rt.dir, cap = tradeCap(S, rt.nation, rt.good, rt.dir), used = usedCap[key] || 0;
      const q = blocked ? 0 : Math.max(0, Math.min(rt.level * TRADE_UNIT * convoyF, cap - used));
      usedCap[key] = used + q;
      // 많이 사 갈수록 비싸지고, 많이 팔수록 싸진다
      const u = cap > 0 ? (used + q) / cap : 1;
      const fp = foreignPrice(S, rt.nation, rt.good) * (rt.dir === 'imp' ? 1 + 0.35 * u : 1 - 0.25 * u) * (rt.dir === 'imp' && N.conc > S.week && RAW_GOODS[rt.good] ? 0.85 : 1);
      rt.cap = cap; rt.capped = q < rt.level * TRADE_UNIT * convoyF - 0.01 && !blocked;
      const dp = S.prices[rt.good];
      const tm = treatyTariffMult(S, rt.nation);
      const transport = N.treaties.customs ? 0.05 : 0.1;
      let profit;
      if (rt.dir === 'imp') {
        G[rt.good].imp += q;
        const ov = (S.tariffOv || {})[rt.good];
        const tar = ov === 'free' || om === 'them' ? 0 : q * dp * (tarImp + (ov === 'protect' ? TARIFF_OV.protect.add : 0)) * tm;
        profit = q * dp - q * fp * (1 + transport) - tar;
        tariffInc += tar;
      } else {
        G[rt.good].exp += q;
        const tar = exportCharter(S, rt.good) ? 0 : q * dp * tarExp * tm;
        profit = q * fp * (1 - NATIONS[rt.nation].tariff * tm * (om === 'us' ? 0 : 1)) - q * dp - q * fp * transport - tar;
        tariffInc += tar;
      }
      rt.q = q; rt.profit = profit; rt.fp = fp;
      tradeProfit += Math.max(0, profit);
      if (profit < 0 && q > 0) rt.loss = (rt.loss || 0) + 1; else rt.loss = 0;
    }
    tariffInc *= taxEff * (1 + M(S, 'tariffEff'));
    income.capitalists += tradeProfit * 0.5;
    // 손해 보는 무역로는 상인들이 줄인다
    for (const rt of S.routes.slice()) {
      if (rt.loss >= 8) {
        rt.loss = 0; rt.level--;
        log(S, 'econ', `${GOODS[rt.good].name} ${rt.dir === 'imp' ? '수입' : '수출'}로(${NATIONS[rt.nation].name})가 손해를 봐서 규모를 줄였습니다.`, 'warn');
        if (rt.level <= 0) S.routes.splice(S.routes.indexOf(rt), 1);
      }
    }

    /* 시장: 재고와 가격 */
    const stock = S.stock || (S.stock = {});
    let invChange = 0;
    for (const g in G) {
      const x = G[g];
      x.sup = x.prod + x.imp; x.dem = x.pop + x.bld + x.exp;
      const before = stock[g] || 0;
      let st0 = before;
      // 남으면 재고로, 모자라면 재고에서 꺼낸다
      if (x.sup >= x.dem) st0 += (x.sup - x.dem) * 0.95;
      const draw = x.sup < x.dem ? Math.min(st0, x.dem - x.sup) : 0;
      st0 -= draw;
      // 부패·보관 손실, 최대 보관량
      st0 *= 1 - Math.max(0, (PERISHABLE[g] || STOCK_DECAY) * (1 + M(S, 'spoil')));
      st0 = Math.min(st0, Math.max(x.dem, 1) * STOCK_MAX_WEEKS);
      stock[g] = st0;
      invChange += (st0 - before) * S.prices[g];
      const eff = x.sup + draw;
      x.draw = draw; x.stock = st0;
      x.cover = x.dem > 0 ? st0 / x.dem : 0;
      let target = GOODS[g].base;
      if (x.sup > 0 || x.dem > 0) {
        const d = (x.dem - x.sup) / Math.max(x.dem, x.sup);
        // 재고가 목표(3주치)보다 많으면 값이 내리고, 적으면 오른다
        const inv = x.dem > 0 ? clamp((STOCK_TARGET_WEEKS - x.cover) / 12, -0.15, 0.2) : 0;
        target = GOODS[g].base * (1 + 0.75 * Math.tanh(1.8 * clamp(d * 0.8 + inv, -1, 1)));
      }
      S.prices[g] += (target - S.prices[g]) * 0.2;
      S.ratio[g] = x.dem > 0 ? Math.min(1, eff / x.dem) : 1;
    }

    /* 건설 */
    let constrUsed = 0, govConstrPts = 0, privConstrPts = 0;
    const capPts = S._constrCap;
    const privShare = S.privQueue.length ? (S.queue.length ? clamp(M(S, 'privShare'), 0, 1) : 1) : 0;
    let privPts = capPts * privShare, govPts = capPts - privPts;
    const ptCost = constructionPointCost(S);
    // 빚이 한도를 넘으면 정부 건설 중단
    const credit = creditLimit(S);
    if (S.treasury < -credit) govPts = 0;
    if (S.pool <= 0) privPts = 0;
    govConstrPts = advanceQueue(S, S.queue, govPts, 'gov');
    let coConstrCost = 0;
    privConstrPts = advanceQueue(S, S.privQueue, privPts, 'priv', (q, pts) => {
      const c = q.co && (S.companies || []).find(x => x.id === q.co);
      if (c) { c.cash -= pts * ptCost; coConstrCost += pts * ptCost; }
    });
    constrUsed = govConstrPts + privConstrPts;
    S._constrUtil = capPts > 0 ? constrUsed / capPts : 0;
    const govConstrCost = govConstrPts * ptCost, privConstrCost = privConstrPts * ptCost - coConstrCost;
    S.pool += poolIn - privConstrCost - finFees;

    /* 교육·보건 */
    const eduCost = S.pop * M(S, 'eduCost');
    const healthCost = S.pop * M(S, 'healthCost');

    /* 이자·차관 */
    const debt = Math.max(0, -S.treasury);
    const premium = clamp(debt / Math.max(1, creditLimit(S)), 0, 1.5) * 0.03;
    const bondRate = Math.max(0.005, rate + 0.01 + premium + M(S, 'interest'));
    const interest = debt * bondRate / 52;
    const deposit = Math.max(0, S.treasury) * rate * 0.5 / 52;
    const seigniorage = (S.stats.gdpW || 0) * 0.004 * (P.print || 0);
    let loanInt = 0;
    for (const ln of S.loans) loanInt += ln.amount * 0.06 / 52;

    /* 재정 */
    const inc = st.budget.inc, exp = st.budget.exp;
    inc['소득세'] = incomeTax; inc['배당세'] = divTaxInc; inc['소비세'] = consTaxInc; inc['관세'] = tariffInc; inc['국영 기업 이윤'] = stateProfit; inc['금 채굴'] = goldInc; inc['예금 이자'] = deposit; inc['화폐 발행'] = seigniorage;
    exp['정부 시설'] = govCost; exp['건설'] = govConstrCost; exp['교육'] = eduCost; exp['보건'] = healthCost;
    exp['복지'] = welfareCost; exp['보조금'] = subsidy; exp['공공 사업'] = pwCost; exp['지역 개발'] = RG.reduce((a, g) => a + (g.focus ? focusCost(S, g) : 0), 0); exp['교회 보조금'] = (S.churchSub || 0) * S.pop * 0.00012; exp['이자'] = interest + loanInt;
    if (mobCost > 0) exp['군사 동원'] = mobCost;
    for (const r of S.reps || []) { const k = r.dir === 'in' ? inc : exp; k['배상금'] = (k['배상금'] || 0) + r.amt; }
    const net = sum(inc) - sum(exp);
    S.treasury += net;
    st.budget.net = net;

    /* 채무 불이행 */
    if (S.treasury < -credit * 1.25 && !S._warm) {
      S.treasury = -credit * 0.6;
      S.stability = Math.max(0, S.stability - 25);
      S.prestige -= 30;
      addTimed(S, 'prod', -0.1, 52, '채무 불이행 후유증');
      log(S, 'pol', '국가가 채무 불이행을 선언했습니다! 빚 일부가 탕감됐지만 안정도와 위신이 폭락했습니다.', 'bad');
    }

    /* 통계 저장 */
    S._unempRate = unemployed / W;
    S._unempR = RG.map((g, i) => Wr[i] > 0 ? unR[i] / Wr[i] : 0);
    // 일손이 귀한 지역은 임금을 더 준다
    const empAvg = W > 0 ? employed / W : 0;
    S._wpR = regSt.map(x => clamp(1 + (x.empRate - empAvg) * 0.8, 0.85, 1.3));
    RG.forEach((g, i) => { g.st = regSt[i]; });
    // 지역 격차: 1인당 GDP의 인구 가중 변동 계수
    const popT = RG.reduce((a, g) => a + g.pop, 0);
    const mPc = RG.reduce((a, g) => a + g.st.gdpPc * g.pop, 0) / Math.max(1, popT);
    const varPc = RG.reduce((a, g) => a + g.pop * Math.pow(g.st.gdpPc - mPc, 2), 0) / Math.max(1, popT);
    S.disparity = mPc > 0 ? Math.sqrt(varPc) / mPc : 0;
    const sols = RG.map(g => g.st.sol), lits = RG.map(g => g.lit);
    S.solGap = Math.max(...sols) - Math.min(...sols); S.litGap = Math.max(...lits) - Math.min(...lits);
    st.W = W; st.employed = employed; st.peasants = peasants; st.unemployed = unemployed; st.workers = workers;
    st.cap = cap; st.sol = sol; st.solP = solP; st.income = income; st.spend = spend; st.needUse = needUse;
    st.gdpGross = (gdpW + peasants * 0.034 + pwHired * BASE_WAGE * S.wageIdx) * 52;
    // 부가가치 GDP: 건물 매출 − 중간재 + 정부 서비스(국가 시설·공공 사업 임금) + 자급 농업
    const sec = { agri: peasants * 0.034, res: 0, man: 0, srv: 0, gov: pwHired * BASE_WAGE * S.wageIdx + mobWage };
    for (const id of order) {
      const r = R[id], B = BUILDINGS[id];
      const va = isState(id) ? r.wages : r.rev - r.inCost;
      const k = isState(id) ? 'gov' : B.cat === 'agri' ? 'agri' : B.cat === 'res' ? 'res' : B.cat === 'srv' ? 'srv' : 'man';
      sec[k] += va;
    }
    st.sectors = {}; for (const k in sec) st.sectors[k] = sec[k] * 52;
    st.gdpW = sum(sec); st.gdp = st.gdpW * 52;
    // 지출 측: 소비 + 투자(건설·재고 변화) + 정부 구매 + 순수출
    let ex = 0, im = 0;
    for (const rt of S.routes) { if (rt.dir === 'exp') ex += (rt.q || 0) * (rt.fp || 0); else im += (rt.q || 0) * (rt.fp || 0); }
    st.expend = { C: (spend.lower + spend.middle + spend.upper + peasants * 0.034 * 0.6 + (tithe || 0)) * 52, I: (govConstrCost + privConstrCost + coConstrCost + invChange) * 52, G: (govCost + pwCost + mobCost) * 52, NX: (ex - im) * 52 };
    st.realGdp = st.gdp / ((S.cpi || 100) / 100);
    st.vacP = vacP; st.wantP = wantP; st.invChange = invChange;
    // 기업 부채 합계
    let fd = 0, fc = 0; for (const id in S.b) { const F = S.b[id].fin; if (F) { fd += F.debt; fc += F.cash; } }
    st.firmDebt = fd; st.firmCash = fc;
    st.navy = navy + convoySup * 0.1; st.mobilized = mobilized; st.mobPower = mobPower; st.mobSupply = mobSupply; st.mobCost = mobCost;
    st.soldiers = Math.max(0, (hiredTot.soldiers || 0) - mobilized);
    st.innovation = innovation; st.army = army; st.bureauSup = bureauSup; st.bureauDem = bureauDem; st.taxEff = taxEff;
    st.infraSup = infraSup; st.infraDem = infraDem; st.convoySup = convoySup; st.convoyDem = convoyDem;
    st.constrCap = capPts; st.constrUsed = constrUsed; st.ptCost = ptCost; st.credit = credit;
    st.wageTarget = wageTarget; st.poolIn = poolIn;
    st.taxRate = taxRate; st.divTax = divTax;
    st.tithe = tithe;
    st.bondRate = bondRate; st.premium = premium; st.pwHired = pwHired; st.pwCost = pwCost; st.capCost = capCostTot; st.hotMoney = hotMoney; st.rateInvMult = rateInvMult; st.rateSpend = rateSpend;
    st.healthSup = healthSup; st.healthDem = healthDem; st.eduSup = eduSup; st.eduDem = eduDem; st.reinvest = reinvest; st.privProfit = privProfit;
    // 주가 지수: 민간 이윤 추세 × 경기 심리
    S._privProfit = privProfit;
    if (S._needStockBase && privProfit > 0 && !S._warm) { S.startProfit = privProfit; S._profitSm = privProfit; delete S._needStockBase; }
    S._profitSm = (S._profitSm || privProfit) * 0.95 + privProfit * 0.05;
    S.stockIdx = 100 * S._profitSm / Math.max(1, S.startProfit || 1) * (1 + (S.cycle || 0) * 0.6) * clamp(1 - gap * 5, 0.6, 1.3) * (1 + Math.min(1, S.bubble || 0) * 0.5);
    for (const id of order) {
      const r = R[id];
      S.b[id].last = { hired: r.hired, staff: r.staff, fin: r.fin, in: r.in, out: r.out, rev: r.rev, inCost: r.inCost, wages: r.wages, profit: r.profit, act: r.act, capCost: r.capCost || 0 };
    }
    for (const id in S.b) if (S.b[id].levels === 0) S.b[id].last = null;
    if (S._rebaseGdp && !S._warm && S._oldGdp > 0 && st.gdp > 0) { const k = st.gdp / S._oldGdp; S.startGdp *= k; for (const n in S.nations) S.nations[n].gdp *= k; for (const h of S.hist) h.gdp *= k; delete S._rebaseGdp; delete S._oldGdp; }
    S.stats = st;

    monetary(S, G);
    if (!S._warm) { businessCycle(S); developTick(S); companiesTick(S, R); }
    politics(S);
    population(S);
    if (!S._warm) religionTick(S);
    research(S);
    diplomacy(S);
    if (!S._warm) warTick(S);
    privateInvest(S);
    S.timed = S.timed.filter(x => x.until > S.week);
    if (!S._warm) {
      events(S);
      if (S.week % 4 === 0) { computeRank(S); record(S); checkGoals(S); }
    }
    S.week++;
  }

  function prio(S, id) {
    if (isState(id)) return 1e9 + (id === 'admin' ? 3 : id === 'construction' ? 2 : 1);
    const l = S.b[id].last;
    if (!l) return 0;
    const w = sum(l.hired) || 1;
    return (l.rev - l.inCost) / w;
  }

  /* ── 건설 진행 ────────────────────────── */
  function advanceQueue(S, Q, pts, who, charge) {
    let used = 0;
    while (pts > 0.001 && Q.length) {
      const q = Q[0], need = BUILDINGS[q.b].cost - q.prog;
      const use = Math.min(need, pts);
      q.prog += use; pts -= use; used += use;
      if (charge) charge(q, use);
      if (q.prog >= BUILDINGS[q.b].cost - 1e-6) {
        Q.shift();
        const b = S.b[q.b];
        let ri = q.r != null && S.regions[q.r] ? q.r : bestRegion(S, q.b);
        if (ri == null) ri = S.regions.findIndex(g => !BUILDINGS[q.b].coastal || g.coastal);
        b.levels++;
        b.rl[ri] = (b.rl[ri] || 0) + 1;
        if (b.levels === 1) b.activity = 1;
        if (who === 'gov' && !isState(q.b) && M(S, 'govOwn') > 0) b.stateLv++;
        const qc = q.co && (S.companies || []).find(x => x.id === q.co);
        if (!S._warm) log(S, 'build', `${S.regions[ri].name}: ${BUILDINGS[q.b].name} 건설 완료 (전국 ${b.levels}레벨)${qc ? ' — ' + qc.name : who === 'priv' ? ' — 민간 투자' : ''}`, who === 'priv' ? '' : 'good');
      }
    }
    return used;
  }
  function constructionPointCost(S) {
    const sp = spec(S, 'construction');
    let c = 0;
    for (const g in sp.in) c += sp.in[g] * S.prices[g];
    return c / (sp.special.construction || 1) / (1 + M(S, 'constrMult'));
  }
  function creditLimit(S) {
    return Math.max(50000, (S.stats.gdp || S.startGdp) * 0.25 * Math.max(0.2, 1 + M(S, 'creditMult') + (S._finPts || 0) / 250));
  }

  /* ── 규모의 경제: 레벨이 많을수록 효율(레벨당 +1%, 기본 한도 +20%) ── */
  function scaleBonus(S, id) {
    const lv = S.b[id].levels;
    return 1 + Math.min(0.2 + M(S, 'scaleCap'), Math.max(0, lv - 1) * 0.01);
  }

  /* ── 경기 순환: 약 9년 주기 + 무작위 충격 ── */
  function cycleLabel(c) { return c > 0.12 ? '호황' : c > 0 ? '확장' : c > -0.12 ? '둔화' : '불황'; }
  function businessCycle(S) {
    S.cycPh = (S.cycPh || 0) + Math.PI * 2 / (52 * 9);
    S.cycShock = (S.cycShock || 0) * 0.97 + (rnd() - 0.5) * 0.02;
    const damp = clamp(1 - M(S, 'cycleDamp'), 0.2, 1.5);
    S.cycle = clamp((0.2 * Math.sin(S.cycPh) + S.cycShock) * damp, -0.5, 0.5);
    // 경계에서 오르내릴 때 메시지가 반복되지 않도록 여유(±0.03)를 둔다
    let lb = cycleLabel(S.cycle);
    if (lb !== S.cycLabel && Math.abs(S.cycle - (lb === '호황' || S.cycLabel === '호황' ? 0.12 : lb === '불황' || S.cycLabel === '불황' ? -0.12 : 0)) < 0.03) lb = S.cycLabel;
    if (lb !== S.cycLabel) {
      if (lb === '불황') log(S, 'econ', '경기가 불황에 빠졌습니다. 민간 투자와 상류층 소비가 줄어듭니다.', 'bad');
      else if (lb === '호황') log(S, 'econ', '경기가 호황입니다! 민간 투자가 활발해집니다.', 'good');
      S.cycLabel = lb;
    }
  }

  /* ── 기업 재무 ────────────────────────── */
  function firmOf(S, id, ptCost) {
    const b = S.b[id];
    if (!b.fin) { const v = b.levels * BUILDINGS[id].cost * (ptCost || 50); b.fin = { cash: v * 0.1, debt: v * FIRM_LEVERAGE, distress: 0, lv: b.levels }; }
    // 레벨이 늘면 그만큼 새로 빌려 짓고 운전 자금을 받는다
    if (b.levels > (b.fin.lv || 0)) { const v = (b.levels - (b.fin.lv || 0)) * BUILDINGS[id].cost * (ptCost || 50); b.fin.debt += v * FIRM_LEVERAGE; b.fin.cash += v * 0.05; }
    b.fin.lv = b.levels;
    return b.fin;
  }
  function bankrupt(S, id, F, value) {
    const b = S.b[id];
    const reg = Object.keys(b.rl).reduce((m, i) => (b.rl[i] || 0) > (b.rl[m] || 0) ? i : m, Object.keys(b.rl)[0]);
    const share = 1 / b.levels;
    const lost = F.debt * share;
    // 채권자(은행) 손실은 투자 자금이 떠안는다
    S.pool -= lost * 0.6 * (1 - M(S, 'bankrCushion'));
    F.debt -= lost; F.distress = 0;
    F.debt = Math.min(F.debt, value * (1 - share) * 0.7);
    if (reg != null && b.rl[reg] > 0) b.rl[reg]--;
    b.levels--; F.lv = b.levels; if (b.stateLv > b.levels) b.stateLv = b.levels;
    S.bankruptcies = (S.bankruptcies || 0) + 1;
    S.bkLog = (S.bkLog || []).concat([{ w: S.week, id }]).slice(-40);
    log(S, 'econ', `${BUILDINGS[id].name} 1레벨이 빚을 못 갚아 파산했습니다 (${S.regions[reg] ? S.regions[reg].name : ''}, 채무 £${fmt(lost)} 손실).`, 'bad');
  }

  /* ── 종교 ─────────────────────────────── */
  const RELIGIOUS = ['state', 'reformed', 'folk', 'moon'];
  function majorFaith(g) { return Object.keys(FAITHS).reduce((m, f) => (g.faith[f] || 0) > (g.faith[m] || 0) ? f : m, 'state'); }
  function mainFaith(S) { return Object.keys(FAITHS).reduce((m, f) => (S.faithNat[f] || 0) > (S.faithNat[m] || 0) ? f : m, 'state'); }
  // 국교(성광회)도 무종교도 아닌 신자 비율(민간 신앙은 차별을 덜 받는다)
  function minorityShare(g) { if (!g.faith) return 0; return (g.faith.reformed || 0) + (g.faith.moon || 0) + (g.faith.folk || 0) * 0.3; }
  // from 목록의 비율을 to로 amt만큼(비율 그대로) 옮긴다
  function shiftFaith(g, to, amt, from) {
    const pool = from.reduce((a, f) => a + (g.faith[f] || 0), 0);
    if (pool <= 0 || amt <= 0) return;
    const take = Math.min(amt, pool);
    for (const f of from) g.faith[f] -= take * (g.faith[f] || 0) / pool;
    g.faith[to] = (g.faith[to] || 0) + take;
  }
  function initFaith(S) {
    for (const g of S.regions) {
      const rural = ['mountains', 'forest', 'plateau', 'hills'].includes(g.terrain) ? 0.12 : 0;
      const f = { state: 0.55 + rnd() * 0.2, folk: 0.12 + rnd() * 0.12 + rural, reformed: 0.03 + rnd() * 0.08 + (g.traits.includes('scholars') || g.traits.includes('industrial') ? 0.1 : 0),
        moon: (g.coastal || g.traits.includes('trade_hub') ? 0.03 + rnd() * 0.08 : rnd() * 0.02), secular: 0.01 + rnd() * 0.02 };
      const t = Object.values(f).reduce((a, b) => a + b, 0);
      for (const k in f) f[k] /= t;
      g.faith = f;
    }
    S.piety = S.piety == null ? 0.7 : S.piety; S.church = S.church || 20000; S.churchSub = S.churchSub || 0; S.missions = S.missions || [];
    faithNational(S);
  }
  function faithNational(S) {
    const P = S.regions.reduce((a, g) => a + g.pop, 0) || 1;
    S.faithNat = {};
    for (const f in FAITHS) S.faithNat[f] = S.regions.reduce((a, g) => a + (g.faith[f] || 0) * g.pop, 0) / P;
  }
  function religionTick(S) {
    const st = S.stats, RG = S.regions;
    const empN = st.W ? st.employed / st.W : 0.1;
    // 신앙심: 문해율·도시 고용이 높을수록 옅어진다
    const pTgt = clamp(0.82 - 0.35 * S.literacy - 0.3 * empN + M(S, 'piety') + (S.churchSub || 0) * 0.04, 0.08, 0.95);
    S.pietyTarget = pTgt;
    S.piety += clamp(pTgt - S.piety, -0.002, 0.002);
    const secM = Math.max(0, 1 + M(S, 'secularize')) * (1.2 - S.piety * 0.6);
    const conv = M(S, 'convert');
    let tW = 0;
    RG.forEach((g, i) => {
      const x = g.st || {}, lit = g.lit, emp = x.empRate || 0, F = g.faith;
      // 세속화: 교육·산업화
      shiftFaith(g, 'secular', Math.max(0, 0.00018 * (lit - 0.4) + 0.00015 * (emp - 0.25)) * secM * (1 - (F.secular || 0)), RELIGIOUS);
      // 개혁파 확산: 문해율, 자유방임에서 빠르게
      shiftFaith(g, 'reformed', 0.00015 * lit * (0.3 + (F.reformed || 0) * 3) * (S.laws.economy === 'laissez_faire' ? 1.3 : 1) * (conv > 1 ? 0.5 : 1), ['state', 'folk']);
      // 민간 신앙 쇠퇴: 공장 일자리
      const dec = 0.0003 * emp * (F.folk || 0) * 3;
      shiftFaith(g, 'state', dec * 0.6, ['folk']); shiftFaith(g, 'reformed', dec * 0.4, ['folk']);
      // 국교 개종 압력
      if (conv > 0 && S.laws.church === 'state') shiftFaith(g, 'state', 0.00012 * conv * (1 - (F.state || 0)), ['reformed', 'folk', 'moon']);
      // 이민: 해안 지역에 월광 교단
      if (M(S, 'migration') > 0 && (g.coastal || g.traits.includes('trade_hub'))) shiftFaith(g, 'moon', 0.0003, ['state', 'folk', 'reformed', 'secular']);
      // 선교
      for (const m of S.missions) if (m.reg === i) shiftFaith(g, m.faith, 0.004, Object.keys(FAITHS).filter(f => f !== m.faith && f !== 'secular'));
      // 긴장: 다양성 × 관용 × 신앙심
      const div = 1 - Object.values(F).reduce((a, v) => a + v * v, 0) - (F.secular || 0) * 0.5;
      g.tension = clamp(Math.max(0, div) * Math.max(0.1, 1 + M(S, 'tension')) * (0.4 + S.piety) * 0.35, 0, 1);
      tW += g.tension * g.pop;
    });
    for (const m of S.missions) m.left--;
    for (const m of S.missions.filter(x => x.left <= 0)) log(S, 'pol', `${RG[m.reg].name}의 ${FAITHS[m.faith].name} 선교가 끝났습니다 (신자 ${pct(RG[m.reg].faith[m.faith])}).`, '');
    S.missions = S.missions.filter(x => x.left > 0);
    faithNational(S);
    S.tension = tW / Math.max(1, S.pop);
    // 교회 재산: 십일조로 늘고 매주 3%를 자선·종교 교육에 쓴다
    S.church = (S.church || 0) + (st.tithe || 0);
    const spendC = S.church * 0.03;
    S.church -= spendC;
    S._charity = spendC * 0.5;
    const eduPts = spendC * 0.5 / 25;
    const relW = RG.map(g => g.pop * ((g.faith.state || 0) + (g.faith.reformed || 0)));
    const rt = relW.reduce((a, b) => a + b, 0) || 1;
    S._churchEduR = relW.map(w => eduPts * w / rt);
    S.churchSpend = spendC;
  }
  const pct = x => (x * 100).toFixed(0) + '%';

  /* ── 자원 편재 ────────────────────────── */
  function rollProfile() {
    const keys = PROFILE_KEYS.slice();
    for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
    const P = { arable: 0.8 + rnd() * 0.45 };
    for (const k of PROFILE_KEYS) P[k] = 0.8 + rnd() * 0.4;
    const absentC = keys.filter(k => PROFILE_ABSENT.includes(k));
    const absent = absentC[0];
    P[absent] = 0;
    const rest = keys.filter(k => k !== absent);
    rest.slice(0, 2).forEach(k => { P[k] = 1.5 + rnd() * 0.4; });
    rest.slice(2, 4).forEach(k => { P[k] = 0.3 + rnd() * 0.2; });
    if (P.coal < 0.3) P.coal = 0.3;
    return P;
  }
  function profileTargets(P) {
    const t = {};
    for (const k in START_RES) t[k] = Math.max(0, Math.round(START_RES[k] * (P[k] == null ? 1 : P[k])));
    if (P.gold > 0 && !t.gold) t.gold = 1;
    return t;
  }
  // 시작 건물이 자원 한도를 넘지 않게 줄인다
  function clampStartBuildings(S, t) {
    for (const res in t) {
      const ids = Object.keys(BUILDINGS).filter(id => BUILDINGS[id].res === res && S.b[id].levels > 0);
      let tot = ids.reduce((a, id) => a + S.b[id].levels, 0);
      while (tot > t[res]) { const id = ids.reduce((m, x) => S.b[x].levels > S.b[m].levels ? x : m, ids[0]); S.b[id].levels--; tot--; }
    }
  }
  function setupNations(S) {
    const sum = {};
    for (const n in NATIONS) {
      const N = S.nations[n], D = NATION_RES[n];
      N.res = {}; for (const k in D.res) N.res[k] = +(D.res[k] * (0.7 + rnd() * 0.6)).toFixed(2);
      N.crops = D.crops.slice();
      N.pf = {};
      for (const g in RAW_GOODS) { const E = nationE(S, n, g); N.pf[g] = +clamp(1.4 - 0.45 * E, 0.55, 1.65).toFixed(2); sum[g] = (sum[g] || 0) + E; }
      N.bans = {};
    }
    // 세계적으로 귀한 원자재일수록 세계 가격이 높다
    S.worldBase = {};
    for (const g in GOODS) S.worldBase[g] = RAW_GOODS[g] ? +clamp(1 + 0.3 * (1 - sum[g] / Object.keys(NATIONS).length), 0.85, 1.4).toFixed(2) : 1;
    for (const g in GOODS) S.world[g] = S.worldBase[g];
  }
  // 우리 나라 자원 수준(시작 기준량 대비)
  function homeLevel(S, k) {
    const base = START_RES[k] || (k === 'oil' ? 12 : 1);
    if (k === 'oil') return S.res.oil > 0 ? S.res.oil / 12 : (S.profile ? S.profile.oil : 1) * (S.regions.some(g => g.oilPot > 0) ? 1 : 0);
    return (S.res[k] || 0) / base;
  }
  function resLevel(x) { return RES_LEVEL.find(l => x >= l[0]) || RES_LEVEL[RES_LEVEL.length - 1]; }

  /* ── 지역 ─────────────────────────────── */
  function regionCat(g, cat) {
    let v = (TERRAINS[g.terrain].cat || {})[cat] || 0;
    for (const t of g.traits) v += ((REGION_TRAITS[t].cat || {})[cat]) || 0;
    return v;
  }
  function regionSum(g, k) { let v = 0; for (const t of g.traits) v += REGION_TRAITS[t][k] || 0; return v; }
  function focusCost(S, g) { return Math.round(1500 + g.pop * 0.0004); }
  // 나라 합계(인구·자원·문해율)를 지역 값에서 다시 계산
  function syncRegions(S) {
    const RG = S.regions;
    S.pop = RG.reduce((a, g) => a + g.pop, 0);
    S.literacy = RG.reduce((a, g) => a + g.lit * g.pop, 0) / Math.max(1, S.pop);
    for (const k in RESOURCES) S.res[k] = RG.reduce((a, g) => a + (g.res[k] || 0), 0);
  }
  function scalePop(S, f) { for (const g of S.regions) g.pop *= f; syncRegions(S); }
  function resUsedIn(S, res, ri) {
    let n = 0;
    for (const id in BUILDINGS) if (BUILDINGS[id].res === res) {
      n += S.b[id].rl[ri] || 0;
      for (const q of S.queue) if (q.b === id && q.r === ri) n++;
      for (const q of S.privQueue) if (q.b === id && q.r === ri) n++;
    }
    return n;
  }
  function canBuildIn(S, id, ri) {
    const B = BUILDINGS[id], g = S.regions[ri];
    if (!g) return { ok: false, why: '지역 없음' };
    if (!buildingOk(S, id)) return { ok: false, why: '기술 필요: ' + TECHS[B.unlock].name };
    if (B.coastal && !g.coastal) return { ok: false, why: `${g.name}은(는) 바다에 닿지 않습니다` };
    if (B.res && resUsedIn(S, B.res, ri) >= (g.res[B.res] || 0)) return { ok: false, why: `${g.name}의 ${RESOURCES[B.res]} 부족 (${resUsedIn(S, B.res, ri)}/${g.res[B.res] || 0})` };
    return { ok: true };
  }
  // 자동으로 고를 때: 특성·인프라·남는 일손·개발 거점을 본다
  function bestRegion(S, id) {
    const B = BUILDINGS[id];
    let best = null, bs = -1e9;
    S.regions.forEach((g, i) => {
      if (!canBuildIn(S, id, i).ok) return;
      const x = g.st || {};
      const idle = x.W ? (x.peas + x.unemp) / x.W : 0.5;
      let sc = regionCat(g, B.cat) * 25 + Math.min(1.2, (S._infraR && S._infraR[i]) || 1) * 4 + idle * 6 + (x.W ? x.unemp / x.W : 0) * 15 + (g.focus ? 6 : 0);
      if (B.res) sc += Math.min(4, (g.res[B.res] || 0) - resUsedIn(S, B.res, i)) * 0.5;
      // 인프라를 주는 건물(철도·항구·전신국)은 인프라가 모자란 곳으로
      const sp = spec(S, id);
      if (sp.special.infra) sc += (1.2 - Math.min(1.2, (S._infraR && S._infraR[i]) || 1)) * 30 - Math.min(1.2, (S._infraR && S._infraR[i]) || 1) * 4;
      if (B.owner === 'state' && (B.cat === 'gov')) sc += (x.W ? 0 : 0) + (1 - g.lit) * 2 + (id === 'school' ? (1 - Math.min(1, x.eR || 0)) * 10 : 0) + (id === 'hospital' ? (1 - Math.min(1, x.hR || 0)) * 10 : 0);
      if (sc > bs) { bs = sc; best = i; }
    });
    return best;
  }
  function addRegionRes(S, res, n, pref) {
    const RG = S.regions;
    let g = RG.filter(x => !pref || pref.includes(x.terrain)).sort((a, b) => (b.res[res] || 0) - (a.res[res] || 0))[0] || RG[0];
    g.res[res] = (g.res[res] || 0) + n;
    syncRegions(S);
    return g;
  }
  // 지역 생성 + 인구·건물 배치(새 게임과 옛 저장 파일 변환에 쓴다)
  function setupRegions(S, targets, seed) {
    S.seed = seed != null ? seed : Math.floor(rnd() * 1e9);
    S.regions = REGION_GEN.generate(S.seed, targets);
    const wT = S.regions.reduce((a, g) => a + g.popW, 0), pop0 = S.pop;
    for (const g of S.regions) { g.pop = pop0 * g.popW / wT; delete g.popW; if (S.literacy != null && S._litBase) g.lit = clamp(g.lit + (S.literacy - 0.18), 0.05, 0.98); }
    for (const id in BUILDINGS) {
      const B = BUILDINGS[id], b = S.b[id];
      b.rl = {};
      for (let k = 0; k < b.levels; k++) {
        let best = -1, bs = -1e9;
        S.regions.forEach((g, i) => {
          if (B.coastal && !g.coastal) return;
          let sc;
          if (B.res) {
            let used = 0; for (const o in BUILDINGS) if (BUILDINGS[o].res === B.res) used += S.b[o].rl ? (S.b[o].rl[i] || 0) : 0;
            const free = (g.res[B.res] || 0) - used;
            if (free <= 0) return;
            sc = free;
          } else sc = g.pop / 1e6 * (g.traits.includes('capital') ? 1.8 : 1) * (1 + regionCat(g, B.cat) * 3) / ((b.rl[i] || 0) + 1);
          if (sc > bs) { bs = sc; best = i; }
        });
        if (best < 0) best = S.regions.findIndex(g => !B.coastal || g.coastal);
        b.rl[best] = (b.rl[best] || 0) + 1;
      }
    }
    syncRegions(S);
  }

  /* ── 통화·물가 ────────────────────────── */
  function rateRange(S) { return S.techs.s_central_bank ? [0, 0.12] : [0.03, 0.08]; }
  function printMax(S) { return S.laws.currency === 'gold' ? 0 : S.laws.currency === 'fiat' ? 3 : 1; }
  function inflationTarget(S, G) {
    const P = S.policy;
    // 소비재 평균 가격(기준가 대비)이 높으면 물가 압력
    let a = 0, b = 0;
    for (const g in G) { a += G[g].pop * S.prices[g]; b += G[g].pop * GOODS[g].base; }
    const pressure = b > 0 ? (a / b - 1) * 0.08 : 0;
    let t = 0.015 + pressure + (NEUTRAL_RATE - S.rateEff) * 0.5 + P.print * 0.035 + (S.cycle || 0) * 0.05;
    if (S.laws.currency === 'gold') t = t * 0.6 - 0.01;
    if (S.inflation > 0.2 && P.print > 0) t += (S.inflation - 0.2) * 0.6;   // 악순환
    return clamp(t, -0.1, 0.8);
  }
  function monetary(S, G) {
    if (!S.policy) return;
    const P = S.policy, [lo, hi] = rateRange(S);
    P.rate = clamp(P.rate, lo, hi);
    P.print = Math.min(P.print, printMax(S));
    // 실효 금리는 목표를 천천히 따라간다(주 0.1%p)
    S.rateEff = S.rateEff + clamp(P.rate - S.rateEff, -0.001, 0.001);
    const tgt = inflationTarget(S, G);
    S.inflTarget = tgt;
    S.inflation += (tgt - S.inflation) * 0.04;
    S.cpi *= 1 + S.inflation / 52;
    if (S._warm) return;
    const wk = S.inflation / 52;
    // 물가가 오르면 빚의 실질 가치가 줄고(디플레이션이면 반대), 저축도 깎인다
    if (S.treasury < 0) S.treasury *= 1 - wk;
    for (const ln of S.loans) ln.amount *= 1 - wk;
    if (S.pool > 0 && S.inflation > 0) S.pool *= 1 - wk * 0.5;
    // 저금리가 이어지면 자산 거품이 쌓인다
    S.bubble = clamp((S.bubble || 0) * 0.995 + (NEUTRAL_RATE - S.rateEff) * 0.25, 0, 2);
    if (S.bubble > 0.6 && (S.rateEff > NEUTRAL_RATE || rnd() < (S.bubble - 0.6) * 0.02)) {
      S.pool *= 0.5; S.cycShock = (S.cycShock || 0) - 0.25; S.stability -= 6; S.bubble = 0;
      for (const c of S.companies || []) c.prosperity = Math.max(0, c.prosperity - 25);
      log(S, 'econ', '금융 위기! 자산 거품이 터져 투자 자금이 반 토막 나고 경기가 급락했습니다.', 'bad');
    }
    const st = S.inflation > 0.2 ? 'hyper' : S.inflation > 0.08 ? 'high' : S.inflation < -0.01 ? 'defl' : 'ok';
    if (st !== S._inflState) {
      if (st === 'hyper') log(S, 'econ', `물가가 폭등하고 있습니다(연 ${(S.inflation * 100).toFixed(0)}%)! 화폐 발행을 멈추고 금리를 올리세요.`, 'bad');
      else if (st === 'high') log(S, 'econ', `물가 상승률이 높습니다(연 ${(S.inflation * 100).toFixed(1)}%). 생활 수준과 안정도가 떨어집니다.`, 'warn');
      else if (st === 'defl') log(S, 'econ', `디플레이션입니다(연 ${(S.inflation * 100).toFixed(1)}%). 생산이 위축되고 빚 부담이 커집니다.`, 'warn');
      else if (S._inflState) log(S, 'econ', '물가가 안정됐습니다.', 'good');
      S._inflState = st;
    }
  }

  /* ── 기업 ─────────────────────────────── */
  function companyOf(S, bid) {
    for (const c of S.companies || []) if (c.ind.includes(bid)) return c;
    return null;
  }
  // 소속 건물 처리량: 기본 +10%(국영 +5%), 번영도에 따라 최대 +10%, 독점권 +6%
  function coThroughput(S, bid) {
    const c = companyOf(S, bid);
    if (!c) return 0;
    return (c.state ? 0.05 : 0.1) + c.prosperity / 1000 + (c.charter === 'monopoly' ? 0.06 : 0);
  }
  function exportCharter(S, g) {
    for (const c of S.companies || []) {
      if (c.charter !== 'export') continue;
      for (const bid of c.ind) for (const gr of BUILDINGS[bid].groups) for (const pm of gr.pms) if (pm.out && pm.out[g]) return true;
    }
    return false;
  }
  function companySlots(S) {
    let n = 2;
    if (S.techs.s_joint_stock) n++;
    if (S.techs.s_stock_exchange) n++;
    if (S.techs.p_assembly) n++;
    if (S.laws.economy === 'laissez_faire') n += 2;
    else if (S.laws.economy === 'interventionism') n++;
    return n;
  }
  function companyFoundCost(S) { return Math.round(COMPANY_FOUND_COST * Math.pow(1.2, (S.companies || []).length)); }
  // 이 종류로 새로 세울 때 가져올 건물(다른 기업에 속하지 않은 것)
  function freeIndustries(S, type) { return COMPANY_TYPES[type].ind.filter(b => BUILDINGS[b] && !companyOf(S, b)); }
  function canFound(S, type, state) {
    const T = COMPANY_TYPES[type];
    if (!known(S, T.unlock)) return { ok: false, why: TECHS[T.unlock].name + ' 기술 필요' };
    if ((S.companies || []).some(c => c.type === type)) return { ok: false, why: '이미 세운 종류입니다' };
    if ((S.companies || []).length >= companySlots(S)) return { ok: false, why: '기업 자리가 없습니다 (기술·경제 체제로 늘어남)' };
    const free = freeIndustries(S, type);
    if (!free.length) return { ok: false, why: '거느릴 건물이 모두 다른 기업 소속입니다' };
    const lv = free.reduce((a, b) => a + S.b[b].levels, 0);
    if (lv < COMPANY_MIN_LEVELS) return { ok: false, why: `소속 건물 레벨 합 ${lv}/${COMPANY_MIN_LEVELS}` };
    const cost = companyFoundCost(S);
    if (!state && M(S, 'nationalize') > 0) return { ok: false, why: '계획 경제에서는 국영 기업만 세울 수 있습니다' };
    if (state ? S.treasury < cost : S.pool < cost) return { ok: false, why: state ? '국고가 부족합니다' : '민간 투자 자금이 부족합니다' };
    return { ok: true, cost };
  }
  function companiesTick(S, R) {
    let innov = 0;
    for (const c of S.companies || []) {
      let rev = 0, profit = 0, lv = 0;
      for (const bid of c.ind) {
        const r = R[bid]; lv += S.b[bid].levels;
        if (r) { rev += r.rev; profit += r.profit; }
      }
      const margin = rev > 0 ? profit / rev : 0;
      const tgt = clamp(30 + margin * 150 + (S.cycle || 0) * 40 + (c.charter === 'monopoly' ? 8 : 0), 0, 100);
      const before = c.prosperity;
      c.prosperity = clamp(c.prosperity + clamp(tgt - c.prosperity, -1.5, 1.5), 0, 100);
      if (before < 70 && c.prosperity >= 70) log(S, 'econ', `${c.name}이(가) 번영기에 들어섰습니다: ${COMPANY_TYPES[c.type].bdesc}`, 'good');
      else if (before >= 70 && c.prosperity < 70) log(S, 'econ', `${c.name}의 번영기가 끝났습니다.`, 'warn');
      if (c.charter === 'research' && c.cash > 0) { const sp = c.cash * 0.02; c.cash -= sp; innov += sp / 60; }
      if (c.charterCd > 0) c.charterCd--;
      const value = Math.max(0, profit) * 52 * 8 * clamp((S.stockIdx || 100) / 100, 0.5, 3) + Math.max(0, c.cash);
      companyExpand(S, c);
      // 쓸 곳 없이 쌓인 자본금은 배당으로 나간다(민간 → 투자 자금, 국영 → 국고)
      const reserve = 600 * constructionPointCost(S);
      let div = 0;
      if (c.cash > reserve) { div = (c.cash - reserve) * 0.05; c.cash -= div; if (c.state) S.treasury += div; else S.pool += div; }
      c.last = { rev, profit, levels: lv, value, margin, div };
    }
    S._coInnov = innov;
  }
  // 자본금이 쌓이면 소속 건물 중 가장 남는 것을 스스로 증설한다
  function companyExpand(S, c) {
    if (S.privQueue.some(q => q.co === c.id)) return;
    const ptCost = constructionPointCost(S);
    let best = null, bestScore = 0;
    for (const bid of c.ind) {
      const B = BUILDINGS[bid];
      if (!canBuild(S, bid).ok || c.cash < B.cost * ptCost) continue;
      const b = S.b[bid], l = b.last;
      if (b.levels && b.activity < 0.9) continue;
      const sp = spec(S, bid);
      let over = false, pr = 0;
      for (const g in sp.out) { const x = S.stats.goods && S.stats.goods[g]; if (x && x.dem > 0 && (x.sup + sp.out[g]) / x.dem > 1.1) over = true; pr += S.prices[g] / GOODS[g].base; }
      if (over) continue;
      const score = (l && b.levels ? l.profit / b.levels : 0) / B.cost + pr * 0.1;
      if (score > bestScore) { bestScore = score; best = bid; }
    }
    if (best) { const r = bestRegion(S, best); if (r != null) S.privQueue.unshift({ b: best, prog: 0, co: c.id, r }); }
  }

  /* ── 자원 개발 사업 ───────────────────── */
  function devCost(S, r) { return Math.round(DEVELOP[r].cost * Math.max(0.3, 1 + M(S, 'devCost')) * Math.pow(1.25, (S.devDone[r] || 0) + S.devs.filter(d => d.r === r).length)); }
  function canDevelop(S, r) {
    const D = DEVELOP[r];
    if (!known(S, D.unlock)) return { ok: false, why: TECHS[D.unlock].name + ' 기술 필요' };
    if ((S.devDone[r] || 0) + S.devs.filter(d => d.r === r).length >= D.max) return { ok: false, why: '더 개발할 곳이 없습니다' };
    if (S.devs.length >= 3) return { ok: false, why: '동시에 3개 사업까지' };
    if (S.treasury < devCost(S, r)) return { ok: false, why: '국고가 부족합니다' };
    return { ok: true };
  }
  function developTick(S) {
    for (const d of S.devs) d.left--;
    for (const d of S.devs.filter(x => x.left <= 0)) {
      const D = DEVELOP[d.r], g = S.regions[d.reg] || S.regions[0];
      g.res[d.r] = (g.res[d.r] || 0) + D.gain;
      syncRegions(S);
      S.devDone[d.r] = (S.devDone[d.r] || 0) + 1;
      log(S, 'build', `${g.name} ${D.name} 완료: ${RESOURCES[d.r]} +${D.gain} (지역 ${g.res[d.r]}, 전국 ${S.res[d.r]})`, 'good');
    }
    S.devs = S.devs.filter(x => x.left > 0);
  }
  function ownershipValue(S, id) { return BUILDINGS[id].cost * constructionPointCost(S); }

  /* ── 민간 투자 ────────────────────────── */
  function privateInvest(S) {
    if (S._warm) return;
    if (M(S, 'privShare') <= 0) return;
    const maxQ = 1 + Math.floor((S._constrCap || 0) * (S.queue.length ? M(S, 'privShare') : 1) / 120);
    for (let k = 0; k < 3 && S.privQueue.length < maxQ; k++) if (!pickInvest(S)) break;
  }
  function pickInvest(S) {
    let committed = 0;
    for (const q of S.privQueue) committed += (BUILDINGS[q.b].cost - q.prog);
    const ptCost = constructionPointCost(S);
    let best = null, bestScore = 0;
    for (const id in BUILDINGS) {
      const B = BUILDINGS[id];
      if (B.owner === 'state' || !canBuild(S, id).ok) continue;
      const cost = B.cost * ptCost;
      if (S.pool - committed * ptCost < cost * 0.6) continue;
      // 지난주 실적(없으면 기준가로 추정)
      const sp = spec(S, id);
      let rev = 0, inc = 0;
      for (const g in sp.out) { if (!goodOk(S, g)) { rev = -1e9; break; } rev += sp.out[g] * S.prices[g]; }
      for (const g in sp.in) { if (!goodOk(S, g)) { rev = -1e9; break; } inc += sp.in[g] * S.prices[g] * (S.ratio[g] < 0.8 ? 2 : 1); }
      let wages = 0;
      for (const p in sp.jobs) wages += sp.jobs[p] * BASE_WAGE * S.wageIdx * PROFS[p].wage * ((S.wpP || {})[p] || 1);
      const profit = rev - inc - wages;
      const b = S.b[id];
      if (b.levels > 0 && b.activity < 0.9) continue;
      // 이미 짓고 있으면 그만큼 공급이 늘 것을 감안
      const pend = S.privQueue.filter(q => q.b === id).length + S.queue.filter(q => q.b === id).length;
      let over = false;
      for (const g in sp.out) { const x = S.stats.goods && S.stats.goods[g]; if (x && x.dem > 0 && (x.sup + sp.out[g] * (pend + 1)) / x.dem > 1.15) over = true; }
      if (over) continue;
      const score = profit / B.cost;
      if (score > bestScore) { bestScore = score; best = id; }
    }
    if (best && bestScore > 0.08) { const r = bestRegion(S, best); if (r == null) return false; S.privQueue.push({ b: best, prog: 0, r }); return true; }
    return false;
  }

  /* ── 정치 ─────────────────────────────── */
  function politics(S) {
    const st = S.stats, L = S.literacy;
    const vote = LAWS.power.opts[S.laws.power].vote;
    const igMult = {
      unions: 1 + M(S, 'unionMult'), devout: 1 + M(S, 'devoutMult'),
      intelligentsia: S.laws.education === 'public' ? 1.3 : 1, armed: S.laws.army === 'conscription' ? 1.2 : 1
    };
    const raw = {};
    let tot = 0;
    for (const ig in IGS) {
      let v = 0;
      for (const p in IGS[ig].members) {
        const s = PROFS[p].strata;
        const pp = (st.workers[p] || 0) * POP_PER_WORKER;
        const solF = clamp((st.solP[p] || 8) / 12, 0.5, 2.5);
        const litF = s === 'lower' ? 0.5 + L : 1;
        v += pp * IGS[ig].members[p] * STRATA_POWER[s] * vote[s] * solF * litF;
      }
      if (ig === 'devout' && S.faithNat) v *= clamp((1 - (S.faithNat.secular || 0)) * (S.piety || 0.6) / 0.5, 0.15, 2);
      raw[ig] = v * (igMult[ig] || 1); tot += raw[ig];
    }
    for (const ig in IGS) S.clout[ig] = tot > 0 ? raw[ig] / tot : 0;

    // 지지도
    for (const ig in IGS) {
      let a = 0;
      for (const g in S.laws) a += (LAWS[g].opts[S.laws[g]].ig || {})[ig] || 0;
      a = a * 0.8;
      if (S.gov[ig]) a += 2;
      // 구성원 생활 수준
      let sv = 0, sw = 0;
      for (const p in IGS[ig].members) {
        const pp = (st.workers[p] || 0) * IGS[ig].members[p];
        if (st.solP[p] != null) { sv += st.solP[p] * pp; sw += pp; }
      }
      if (sw > 0) {
        const solAvg = sv / sw;
        const expect = { landowners: 30, industrialists: 30 }[ig] || 13;
        a += clamp((solAvg - expect) * 0.3, -3, 3);
      }
      if (S.enacting) a += ((LAWS[S.enacting.g].opts[S.enacting.o].ig || {})[ig] || 0) * 0.5;
      a += M(S, 'ig_' + ig);
      S.approval[ig] = clamp(Math.round(a * 10) / 10, -10, 10);
    }

    // 정당성
    let lg = 0, govN = 0;
    for (const ig in S.gov) if (S.gov[ig]) { lg += S.clout[ig] * 100; govN++; if (S.approval[ig] < -2) lg -= 5; }
    lg += M(S, 'legit') - Math.max(0, govN - 3) * 5;
    S.legitimacy = clamp(Math.round(lg), 0, 100);

    // 안정도
    let tgt = 50;
    for (const ig in IGS) tgt += S.clout[ig] * S.approval[ig] * 3.5;
    tgt += M(S, 'stability') + TAX_LEVELS[S.taxLevel].stab;
    tgt -= Math.max(0, (S.disparity || 0) - 0.35) * 25;
    tgt -= (S.tension || 0) * 20;
    tgt -= Math.max(0, (S.inflation || 0) - 0.05) * 60 + Math.max(0, -(S.inflation || 0) - 0.02) * 40;
    tgt += (S.legitimacy - 40) * 0.15;
    tgt -= st.unemployed / Math.max(1, st.W) * 40;
    tgt = clamp(tgt, 0, 100);
    S.stability += (tgt - S.stability) * 0.06;
    S.stabTarget = tgt;

    // 법 제정
    if (S.enacting && !S._warm) {
      const E = S.enacting;
      const speed = (100 / 30) * (1 + M(S, 'lawSpeed')) * (0.6 + S.legitimacy / 125);
      const before = E.prog;
      E.prog += speed;
      for (const cp of [25, 50, 75]) {
        if (before < cp && E.prog >= cp) {
          const ch = lawChance(S, E.g, E.o);
          if (rnd() < ch) log(S, 'pol', `「${LAWS[E.g].opts[E.o].name}」 법안이 ${cp}% 고비를 넘겼습니다.`, '');
          else {
            E.stalls++; E.prog = cp - 12;
            if (E.stalls >= 3) {
              log(S, 'pol', `「${LAWS[E.g].opts[E.o].name}」 법안이 의회에서 끝내 부결됐습니다.`, 'bad');
              S.enacting = null; addTimed(S, 'legit', -5, 26, '법안 부결');
              return;
            }
            log(S, 'pol', `「${LAWS[E.g].opts[E.o].name}」 법안 논의가 교착 상태에 빠졌습니다 (실패 ${E.stalls}/3).`, 'warn');
          }
          break;
        }
      }
      if (E.prog >= 100) {
        S.laws[E.g] = E.o;
        log(S, 'pol', `새 법 제정: ${LAWS[E.g].name} → 「${LAWS[E.g].opts[E.o].name}」`, 'good');
        S.enacting = null;
        if (E.g === 'tax') trimConsTax(S);
      }
    }
    if (S.govCooldown > 0) S.govCooldown--;
  }
  function lawSupport(S, g, o) {
    let s = 0;
    for (const ig in IGS) s += S.clout[ig] * ((LAWS[g].opts[o].ig || {})[ig] || 0) * (S.gov[ig] ? 0.5 : 0.2);
    return s;
  }
  function lawChance(S, g, o) { return clamp(0.55 + lawSupport(S, g, o) + (S.legitimacy - 50) / 250, 0.1, 0.95); }

  /* ── 인구·문해율 ─────────────────────── */
  function population(S) {
    const st = S.stats, RG = S.regions;
    const solAvg = (st.sol.lower * 0.85 + st.sol.middle * 0.12 + st.sol.upper * 0.03);
    const ext = M(S, 'migration') > 0 && solAvg > 10 && st.unemployed / st.W < 0.08 ? Math.min(0.005, (solAvg - 10) * 0.001) : 0;
    // 지역 매력: 생활 수준·일자리·임금
    const attr = RG.map(g => { const x = g.st || {}; return (x.sol || 0) + 6 * (1 - (x.W ? x.unemp / x.W : 0)) + ((x.wp || 1) - 1) * 10 + regionSum(g, 'attract'); });
    const popT = RG.reduce((a, g) => a + g.pop, 0);
    const attrM = RG.reduce((a, g, i) => a + attr[i] * g.pop, 0) / Math.max(1, popT);
    const flows = RG.map((g, i) => g.pop * clamp((attr[i] - attrM) * 0.003, -0.03, 0.03) / 52);
    const fSum = flows.reduce((a, b) => a + b, 0);
    let gW = 0, tW = 0;
    RG.forEach((g, i) => {
      const x = g.st || {};
      const sl = x.solLower != null ? x.solLower * 0.85 + solAvg * 0.15 : solAvg;
      let gr = 0.004 + (sl - 8) * 0.001 + M(S, 'growth') + regionSum(g, 'growth');
      const ur = x.W ? x.unemp / x.W : 0;
      if (ur > 0.04) gr -= (ur - 0.04) * 0.12;
      gr = clamp(gr + ext, -0.02, 0.03) + 0.0025 * Math.min(1, x.hR || 0);
      gW += gr * g.pop;
      const mig = flows[i] - g.pop / Math.max(1, popT) * fSum;
      g.migW = mig * 52;
      g.pop = Math.max(10000, g.pop * (1 + gr / 52) + mig);
      g.growth = gr;
      const eR = Math.min(1, x.eR || 0);
      const tgt = clamp(0.1 + M(S, 'litTarget') + (S.techs.s_mass_media ? 0.05 : 0) + 0.3 * eR + regionSum(g, 'lit') + (g.focus ? 0.05 : 0), 0.05, 0.98);
      const rate = 0.0012 * (1 + M(S, 'litRate') + 0.5 * eR);
      g.lit += clamp(tgt - g.lit, -rate, rate);
      g.litT = tgt; tW += tgt * g.pop;
    });
    syncRegions(S);
    S.popGrowth = gW / Math.max(1, popT);
    S.litTarget = tW / Math.max(1, popT);
  }

  /* ── 연구 ─────────────────────────────── */
  function research(S) {
    if (S._warm) return;
    if (!S.research) {
      const nx = S.techQueue.find(t => techAvailable(S, t));
      if (nx) { S.research = nx; S.techQueue = S.techQueue.filter(t => t !== nx); }
      else return;
    }
    S.researchProg += S.stats.innovation;
    const cost = techCost(S, S.research);
    if (S.researchProg >= cost) {
      const t = S.research;
      S.techs[t] = true;
      S.researchProg -= cost;
      S.research = null;
      log(S, 'tech', `기술 개발 완료: ${TECHS[t].name} — ${TECHS[t].desc}`, 'good');
      if (t === 'p_combustion' && S.res.oil === 0) {
        let found = S.regions.filter(g => g.oilPot > 0);
        if (!found.length) found = [S.regions.reduce((a, g) => g.res.arable < a.res.arable ? g : a, S.regions[0])];
        for (const g of found) g.res.oil = g.oilPot || 4;
        syncRegions(S);
        log(S, 'tech', `지질 조사로 유전을 찾았습니다: ${found.map(g => `${g.name} ${g.res.oil}`).join(', ')}`, 'good');
      }
      if (t === 'p_rubber' && S.res.plantation < 16) {
        const g = addRegionRes(S, 'plantation', 4, ['tropical', 'coast']);
        log(S, 'tech', `${g.name}이(가) 고무 재배에 알맞다는 조사 결과가 나왔습니다 (플랜테이션 적지 +4).`, 'good');
      }
      const nx = S.techQueue.find(x => techAvailable(S, x));
      if (nx) { S.research = nx; S.techQueue = S.techQueue.filter(x => x !== nx); }
      else S.researchProg = Math.min(S.researchProg, 500);
    }
  }

  /* ── 외교 ─────────────────────────────── */
  function foreignPrice(S, n, g) {
    const N = S.nations[n];
    const f = ((N.pf && N.pf[g]) || NATIONS[n].prices[g] || 1) * S.world[g];
    return GOODS[g].base * f;
  }
  // 그 나라가 이 상품을 얼마나 가졌나(원자재는 부존량, 공산품은 산업 특화)
  function nationE(S, n, g) {
    const N = S.nations[n], R = RAW_GOODS[g];
    if (R && N.res) {
      if (R.crop) return N.crops.includes(R.crop) ? (N.res[R.res] || 0) : (R.base != null ? R.base : 0.12) * (R.crop === 'cotton' ? N.res.arable || 0 : 1);
      return N.res[R.res] || 0;
    }
    const pf = NATIONS[n].prices[g] || 1;
    return pf < 0.95 ? 1.6 : pf > 1.1 ? 0.4 : 1;
  }
  // 주간 무역 여력: imp = 그 나라가 우리에게 팔 수 있는 양, exp = 우리에게서 사 갈 수 있는 양
  function tradeCap(S, n, g, dir) {
    const N = S.nations[n];
    if ((N.bans || {})[g] > S.week && dir === 'imp') return 0;
    const sz = Math.sqrt(Math.max(0.2, N.gdp / Math.max(1, S.startGdp)));
    const E = nationE(S, n, g);
    const tm = N.treaties.customs ? 1.6 : N.treaties.trade ? 1.3 : 1;
    const tc = 1 + M(S, 'tradeCap');
    const om = N.openMkt && N.openMkt.until > S.week ? N.openMkt.side : null, aw = aiWarOf(S, n);
    if (dir === 'imp') return Math.round(E * 45 * sz * tm * tc * (N.conc > S.week && RAW_GOODS[g] ? 2 : 1) * (om === 'them' ? 1.5 : 1) * (aw ? 0.75 : 1));
    return Math.round((E < 0.6 ? 70 : E < 1.1 ? 35 : 12) * sz * tm * (om === 'us' ? 1.5 : 1) * (aw && GOODS[g].cat === 'mil' ? 2.5 : 1));
  }
  function treatyTariffMult(S, n) {
    const T = S.nations[n].treaties;
    return T.customs ? 0 : T.trade ? 0.5 : 1;
  }
  function routeConvoy(S, rt) {
    const T = S.nations[rt.nation].treaties;
    if (rt.dir === 'exp' && exportCharter(S, rt.good)) return 0.5;
    return T.customs || T.trade ? 0.5 : 1;
  }
  function countTreaties(S) {
    let n = 0;
    for (const k in S.nations) n += Object.keys(S.nations[k].treaties).length;
    return n;
  }
  function influence(S) {
    const capBy = S.rank <= 3 ? 120 : S.rank <= 6 ? 80 : 50;
    const cap = capBy + M(S, 'influence');
    let used = 0;
    for (const n in S.nations) {
      const N = S.nations[n];
      for (const t in N.treaties) if (!N.treaties[t].forced) used += TREATIES[t].upkeep;
      if (N.improving) used += 6;
    }
    return { cap, used };
  }
  function attitude(rel) {
    return rel >= 60 ? ['우호적', 'good'] : rel >= 25 ? ['협력적', 'good'] : rel >= -10 ? ['중립', ''] : rel >= -40 ? ['경계', 'warn'] : ['적대', 'bad'];
  }
  function diplomacy(S) {
    if (S._warm) return;
    const routeLv = {};
    for (const rt of S.routes) routeLv[rt.nation] = (routeLv[rt.nation] || 0) + rt.level;
    for (const n in S.nations) {
      const N = S.nations[n], D = NATIONS[n];
      // 경제 성장
      N.gdp *= 1 + (D.growth + (rnd() - 0.5) * 0.01) / 52;
      N.army *= 1 + (0.012 + D.growth * 0.4 + (rnd() - 0.5) * 0.004) / 52;
      if (aiWarOf(S, n)) N.gdp *= 1 - 0.02 / 52;
      // 관계 변화(악명이 높으면 모두가 경계한다)
      let d = (D.rel - (S.infamy || 0) * 0.4 - N.rel) * 0.004;
      if (enemyOf(S, n)) d -= 0.1;
      if (N.improving && !enemyOf(S, n)) d += N.rel < 100 ? 0.7 : 0;
      if (N.treaties.trade && N.rel < 60) d += 0.05;
      if (N.treaties.alliance && N.rel < 100) d += 0.08;
      if (N.treaties.customs && N.rel < 80) d += 0.05;
      if ((routeLv[n] || 0) > 0 && N.rel < 40) d += Math.min(0.06, routeLv[n] * 0.01);
      if (N.embargo) d -= 0.3;
      N.rel = clamp(N.rel + d, -100, 100);
      // 조약 만료
      for (const t in N.treaties) {
        if (N.treaties[t].until <= S.week) {
          const ac = acceptance(S, n, t, true);
          if (N.treaties[t].renew && ac.total >= 0 && t !== 'loan') {
            N.treaties[t].until = S.week + TREATIES[t].years * 52;
            log(S, 'dip', `${D.name}와(과)의 ${TREATIES[t].name}이(가) 갱신됐습니다.`, '');
          } else {
            if (t === 'loan') repayLoan(S, n);
            delete N.treaties[t];
            log(S, 'dip', `${D.name}와(과)의 ${TREATIES[t].name}이(가) 만료됐습니다.`, 'warn');
          }
        }
      }
      // 우리가 많이 사 가는 원자재를 관계가 나쁜 나라가 수출 통제할 수 있다
      for (const rt of S.routes) {
        if (rt.nation !== n || rt.dir !== 'imp' || !RAW_GOODS[rt.good] || (N.bans || {})[rt.good] > S.week) continue;
        const ch = N.rel < 5 ? 0.004 * (N.treaties.trade || N.treaties.customs ? 0.3 : 1) : 0;
        if (rnd() < ch) {
          N.bans = N.bans || {}; N.bans[rt.good] = S.week + 52;
          log(S, 'dip', `${D.name}이(가) ${GOODS[rt.good].name} 수출을 1년간 통제합니다! 다른 공급처를 찾으세요.`, 'bad');
        }
      }
      // 적대국의 금수 조치
      if (!N.aiEmbargo && N.rel < -60 && rnd() < 0.01) { N.aiEmbargo = true; log(S, 'dip', `${D.name}이(가) 우리에게 금수 조치를 내렸습니다! 이 나라와의 무역이 막힙니다.`, 'bad'); }
      if (N.aiEmbargo && N.rel > -30) { N.aiEmbargo = false; log(S, 'dip', `${D.name}이(가) 금수 조치를 풀었습니다.`, 'good'); }
    }
    // 영향력 초과 시 관계 개선부터 멈춤
    const inf = influence(S);
    if (inf.used > inf.cap) {
      for (const n in S.nations) if (S.nations[n].improving) { S.nations[n].improving = false; log(S, 'dip', `영향력이 모자라 ${NATIONS[n].name}과(와)의 관계 개선을 멈췄습니다.`, 'warn'); break; }
    }
    // 세계 가격 변동
    for (const g in S.world) {
      const wb = ((S.worldBase && S.worldBase[g]) || 1) * (GOODS[g].cat === 'mil' ? 1 + 0.15 * ((S.aiWars || []).length + (S.wars || []).length) : 1);
      S.world[g] += (wb - S.world[g]) * 0.01 + (rnd() - 0.5) * 0.025;
      S.world[g] = clamp(S.world[g], wb * 0.7, wb * 1.4);
    }
  }
  function nationScore(S, n) {
    if (n === 'me') return (S.stats.gdp || 0) / 1e5 + (S.stats.army || 0) * 0.5 + (S.stats.navy || 0) * 0.3 + S.prestige + M(S, 'prestige');
    const N = S.nations[n];
    return N.gdp / 1e5 + N.army * 0.5 + (N.navy || 0) * 0.3;
  }
  function computeRank(S) {
    const list = ['me', ...Object.keys(S.nations)].map(n => ({ n, s: nationScore(S, n) })).sort((a, b) => b.s - a.s);
    const before = S.rank;
    S.rank = list.findIndex(x => x.n === 'me') + 1;
    S.ranking = list;
    if (!S._warm && before && S.rank !== before && S.week > 0) {
      const tier = r => r <= 3 ? '열강' : r <= 6 ? '강대국' : '소국';
      if (tier(S.rank) !== tier(before)) log(S, 'dip', `국가 순위 ${S.rank}위 — 이제 ${S.name}은(는) ${tier(S.rank)}입니다.`, S.rank < before ? 'good' : 'bad');
    }
  }
  const rankTier = r => r <= 3 ? '열강' : r <= 6 ? '강대국' : '소국';

  function acceptance(S, n, t, renewing) {
    const N = S.nations[n], D = NATIONS[n], T = TREATIES[t];
    const parts = [];
    parts.push(['관계', Math.round((N.rel - T.minRel) * 0.6)]);
    const ratio = nationScore(S, 'me') / Math.max(1, nationScore(S, n));
    parts.push(['국력 비교', Math.round(clamp((ratio - 1) * 12, -15, 15))]);
    if (t === 'defense' || t === 'alliance') parts.push(['성향', -Math.round(D.temper * 12)]);
    if (t === 'trade') parts.push(['무역 성향', D.tariff <= 0.1 ? 6 : D.tariff >= 0.2 ? -4 : 0]);
    if (t === 'research') parts.push(['기술 유출 우려', ratio < 0.6 ? -4 : -8]);
    if (t === 'investment') parts.push(['투자 매력', Math.round(clamp((S.popGrowth || 0) * 300 + (S.stability - 50) * 0.2, -10, 10))]);
    if (t === 'loan') parts.push(['상환 능력', Math.round(clamp(-Math.max(0, -S.treasury) / Math.max(1, S.stats.gdp) * 60 + 5, -30, 8))]);
    if (t === 'customs') parts.push(['시장 규모', ratio > 1.2 ? -15 : ratio < 0.7 ? 8 : 0]);
    if (S.faithNat) { const mine = mainFaith(S), theirs = NATION_FAITH[n]; parts.push(['신앙', mine === theirs ? 6 : (mine === 'secular' ? 0 : -3)]); }
    const others = Object.keys(N.treaties).filter(x => x !== t).length;
    if (others) parts.push(['기존 조약', -others * 2]);
    if (N.embargo || N.aiEmbargo) parts.push(['금수 조치', -100]);
    if (enemyOf(S, n)) parts.push(['전쟁 중', -200]);
    if ((S.infamy || 0) >= 2) parts.push(['악명', -Math.round(S.infamy * 0.5)]);
    if ((t === 'defense' || t === 'alliance') && S.wars && S.wars.length) parts.push(['전쟁에 휘말릴 우려', -10]);
    if (renewing) parts.push(['관례', 5]);
    if (N.rel < T.minRel) parts.push([`최소 관계 ${T.minRel}`, -50]);
    const total = parts.reduce((a, p) => a + p[1], 0);
    return { parts, total };
  }

  /* ── 외교 분쟁·전쟁 ───────────────────── */
  function initWar(S) {
    S.wars = S.wars || []; S.plays = S.plays || []; S.aiWars = S.aiWars || [];
    S.mob = S.mob || 0; S.mobF = S.mobF || 0; S.infamy = S.infamy || 0;
    S.truce = S.truce || {}; S.lost = S.lost || []; S.reps = S.reps || []; S.warSeq = S.warSeq || 1;
    if (!S.aiRel) {
      S.aiRel = {};
      const ks = Object.keys(NATIONS);
      for (const a of ks) for (const b of ks) if (a < b) S.aiRel[a + ':' + b] = aiRelBase(a, b);
    }
    for (const n in S.nations) {
      const N = S.nations[n];
      if (N.navy == null) N.navy = Math.max(20, (S.stats && S.stats.navy) || 0) * (NATIONS[n].navyX || 1);
      if (N.mob == null) N.mob = 0;
    }
  }
  const pairKey = (a, b) => a < b ? a + ':' + b : b + ':' + a;
  function aiRelBase(a, b) { const v = AI_REL[a + ':' + b]; return v != null ? v : (AI_REL[b + ':' + a] || 0); }
  const aiRelOf = (S, a, b) => (S.aiRel || {})[pairKey(a, b)] || 0;
  const aiWarOf = (S, n) => (S.aiWars || []).find(w => w.a === n || w.b === n);
  const warWith = (S, n) => (S.wars || []).find(w => w.foe === n || w.foeAllies.includes(n));
  const enemyOf = (S, n) => !!warWith(S, n);
  const allyIn = (S, n) => (S.wars || []).some(w => w.ourAllies.includes(n)) || (S.plays || []).some(p => p.ourAllies.includes(n));
  const hotNation = (S, n) => !!(enemyOf(S, n) || allyIn(S, n) || aiWarOf(S, n) || (S.plays || []).some(p => p.foe === n || p.foeAllies.includes(n)));
  function ourPower(S) { const st = S.stats || {}; return (st.army || 0) + (st.mobPower || 0); }
  function foePower(S, n, mob) { const N = S.nations[n]; return N.army * (1 + (mob == null ? (N.mob || 0) : mob)); }
  // 분쟁·전쟁에서 양쪽 전력(동맹 포함, 방어하는 쪽 가산)
  function sides(S, x) {
    let us = ourPower(S), them = foePower(S, x.foe);
    for (const a of x.ourAllies || []) us += S.nations[a].army * (1 + (S.nations[a].mob || 0)) * 0.5;
    for (const a of x.foeAllies || []) them += S.nations[a].army * (1 + (S.nations[a].mob || 0)) * 0.6;
    const weDefend = x.attacker ? x.attacker === 'foe' : x.by !== 'me';
    if (weDefend) us *= 1.1 + M2(S, 'defBonus'); else them *= 1.1;
    return { us, them };
  }
  function navies(S, x) {
    let ours = (S.stats && S.stats.navy) || 0, theirs = S.nations[x.foe].navy;
    for (const a of x.ourAllies || []) ours += S.nations[a].navy * 0.5;
    for (const a of x.foeAllies || []) theirs += S.nations[a].navy * 0.5;
    return { ours, theirs };
  }
  // 상대가 물러서려면 필요한 전력비(우리/상대)
  function backNeed(S, p) {
    const D = NATIONS[p.foe];
    return 1.5 + D.temper * 0.6 + ({ annex: 0.6, concession: 0.25, open_market: 0.2, reparations: 0.1, humiliate: -0.2, reclaim: 0.1 }[p.goal] || 0);
  }
  function peaceAccept(S, w, kind) {
    const bonus = M2(S, 'peaceAccept'), G = WAR_GOALS[w.goal];
    if (kind === 'surrender') return { ok: true, need: 0 };
    if (kind === 'white') { const v = w.score + w.foeExh * 0.4 + bonus; return { ok: v >= 15, need: 15, v: Math.round(v) }; }
    const v = w.score + w.foeExh * 0.3 + bonus;
    return { ok: v >= G.score, need: G.score, v: Math.round(v) };
  }
  function mediateChance(S, w) { return clamp(0.2 + (8 - (S.rank || 8)) * 0.05 + (S.prestige || 0) / 300 + Math.min(S.nations[w.a].rel, S.nations[w.b].rel) / 400, 0.05, 0.8); }
  function canPlay(S, n, goal, joining) {
    const N = S.nations[n], G = WAR_GOALS[goal];
    if (!G || !N) return { ok: false, why: '알 수 없는 요구' };
    if ((S.wars || []).length || (S.plays || []).length) return { ok: false, why: '이미 진행 중인 분쟁이나 전쟁이 있습니다' };
    if ((S.truce[n] || 0) > S.week) return { ok: false, why: `휴전 중입니다 (~${dateOf(S.truce[n]).y}년)` };
    if (N.treaties.alliance || N.treaties.defense || N.treaties.nonaggr) return { ok: false, why: '동맹·방위·불가침 조약을 먼저 파기해야 합니다' };
    if (!joining && N.rel > 20) return { ok: false, why: '관계가 너무 좋습니다 (20 이하일 때 가능)' };
    if (!joining && aiWarOf(S, n)) return { ok: false, why: '이미 다른 나라와 전쟁 중입니다 — 전쟁 탭에서 참전할 수 있습니다' };
    if (goal === 'reclaim' && !S.lost.some(l => l.to === n)) return { ok: false, why: '이 나라에 빼앗긴 지역이 없습니다' };
    if (goal === 'annex' && S.week < 104) return { ok: false, why: '아직 정세가 안정되지 않았습니다 (1842년부터)' };
    return { ok: true };
  }
  // 분쟁에 끼어들 나라들
  function playAllies(S, foe, weAttack) {
    const ours = [], theirs = [];
    for (const x in S.nations) {
      if (x === foe || enemyOf(S, x) || aiWarOf(S, x)) continue;
      const X = S.nations[x], T = X.treaties, rf = aiRelOf(S, foe, x);
      if (T.alliance && (!weAttack || X.rel >= 50)) { ours.push(x); continue; }
      if (T.defense && !weAttack) { ours.push(x); continue; }
      if (rf >= 40 && X.rel < 25 && rnd() < 0.6) theirs.push(x);
      else if (rf <= -45 && X.rel >= 30 && rnd() < 0.45) ours.push(x);
      else if (S.infamy > 50 && X.rel < 0 && rnd() < (S.infamy - 50) / 80) theirs.push(x);   // 악명이 높으면 포위망
    }
    return { ours, theirs };
  }
  // 상대가 우리에게 걸 요구
  function aiGoal(S, n) {
    const D = NATIONS[n], ratio = foePower(S, n, 0.6 + D.temper * 0.6) / Math.max(1, ourPower(S));
    if (ratio > 2 && D.temper >= 0.5 && S.regions.length > 5 && S.week > 520 && rnd() < 0.5) return 'annex';
    if (S.lost.some(l => l.to === n) && rnd() < 0.3) return 'humiliate';
    return ['reparations', 'humiliate', 'open_market'][Math.floor(rnd() * 3)];
  }
  // 전선에 가까운(빼앗길 위험이 있는) 지역: 그 나라에서 편입한 곳, 없으면 수도가 아닌 곳 중 자원이 많은 곳
  function frontRegion(S, n) {
    const RG = S.regions;
    let i = RG.findIndex(g => g.from === n);
    if (i >= 0) return i;
    let best = -1, bs = -1;
    RG.forEach((g, k) => {
      if (g.traits.includes('capital')) return;
      const v = Object.values(g.res).reduce((a, b) => a + b, 0) + g.pop / 5e5 + rnd() * 6;
      if (v > bs) { bs = v; best = k; }
    });
    return best;
  }
  function startWar(S, p, attacker) {
    for (const x of [p.foe].concat(p.foeAllies)) {
      const X = S.nations[x];
      for (const t in X.treaties) { if (t === 'loan') continue; delete X.treaties[t]; }
      X.improving = false;
    }
    const w = { id: p.id, foe: p.foe, foeAllies: p.foeAllies.slice(), ourAllies: p.ourAllies.slice(), attacker,
      goal: attacker === 'me' ? p.goal : (S.lost.some(l => l.to === p.foe) ? 'reclaim' : 'reparations'),
      theirGoal: attacker === 'me' ? (p.theirGoal || aiGoal(S, p.foe)) : p.goal,
      front: p.front || 0, score: 0, exh: 0, foeExh: 0, weeks: 0, start: S.week, cas: 0, foeCas: 0, occ: 0, occReg: frontRegion(S, p.foe), joined: p.joined || null };
    S.wars.push(w);
    const allies = w.ourAllies.length ? ` 우리 편: ${w.ourAllies.map(a => NATIONS[a].name).join(', ')}.` : '';
    const foes = w.foeAllies.length ? ` 상대 편: ${w.foeAllies.map(a => NATIONS[a].name).join(', ')}.` : '';
    log(S, 'dip', `⚔ ${NATIONS[p.foe].name}과(와) 전쟁이 시작됐습니다! 우리 목표: ${WAR_GOALS[w.goal].name}, 상대 목표: ${WAR_GOALS[w.theirGoal].name}.${allies}${foes}`, 'bad');
    if (!S.mob) log(S, 'dip', '동원령을 내리지 않았습니다. 전쟁 탭에서 동원 수준을 정하세요.', 'warn');
    return w;
  }
  function playsTick(S) {
    for (const p of S.plays.slice()) {
      if (S.week < p.until) continue;
      S.plays = S.plays.filter(x => x !== p);
      const { us, them } = sides(S, p), D = NATIONS[p.foe], ratio = us / Math.max(1, them);
      if (p.by === 'me') {
        if (ratio >= backNeed(S, p) * (0.9 + rnd() * 0.2)) {
          log(S, 'dip', `${D.name}이(가) 물러서 ${WAR_GOALS[p.goal].name} 요구를 받아들였습니다. (전력비 ×${ratio.toFixed(2)})`, 'good');
          applyGoal(S, p.foe, p.goal, true);
          S.truce[p.foe] = S.week + TRUCE_WEEKS; S.prestige += 5;
        } else startWar(S, p, 'me');
      } else if (ratio >= (1.2 + D.temper * 0.3) * (0.9 + rnd() * 0.2)) {
        S.prestige += 10; S.nations[p.foe].rel -= 5; S.truce[p.foe] = S.week + 104;
        log(S, 'dip', `${D.name}이(가) 우리의 결의 앞에 요구를 거둬들였습니다. 위신 +10 (전력비 ×${ratio.toFixed(2)})`, 'good');
      } else startWar(S, p, 'foe');
      if (!S.wars.length && !S.plays.length && S.mob) { S.mob = 0; log(S, 'dip', '분쟁이 끝나 동원을 해제합니다.', ''); }
    }
  }
  function fight(S, w) {
    const st = S.stats, N = S.nations[w.foe], D = NATIONS[w.foe];
    w.weeks++;
    const { us, them } = sides(S, w);
    w.us = us; w.them = them;
    w.front = clamp(w.front + 3 * (us - them) / Math.max(1, us + them) + (rnd() - 0.5) * 1.6, -100, 100);
    // 해상 봉쇄
    const nv = navies(S, w), bk = 1 + M(S, 'blockade');
    w.navy = nv;
    w.blockUs = nv.theirs > nv.ours ? clamp(1 - nv.ours / Math.max(1, nv.theirs), 0, 0.85) : 0;
    w.blockThem = nv.ours > nv.theirs ? clamp((1 - nv.theirs / Math.max(1, nv.ours)) * bk, 0, 0.85) : 0;
    w.score = clamp(w.front * 0.75 + (w.blockThem - w.blockUs) * 20, -100, 100);
    // 사상자: 동원병과 상비군이 싸운다
    const engaged = (st.mobilized || 0) + (st.soldiers || 0);
    const cas = engaged * 0.0025 * (0.5 + them / Math.max(1, us + them)) * Math.max(0.2, 1 - M(S, 'casRed'));
    w.cas += cas;
    if (cas > 0 && S.pop > 0) scalePop(S, 1 - cas / S.pop);
    w.foeCas += cas * clamp(Math.sqrt(us / Math.max(1, them)), 0.5, 2);
    N.army *= 1 - 0.0012 * (0.5 + us / Math.max(1, us + them));
    N.gdp *= 1 - (0.03 + w.blockThem * 0.06) / 52;
    for (const a of w.ourAllies) S.nations[a].army *= 0.9995;
    // 전쟁 피로
    const exR = Math.max(0.3, 1 - M(S, 'exhRed'));
    w.exh = clamp(w.exh + (0.12 + S.mob * 0.03 + Math.max(0, -w.front) * 0.004 + w.blockUs * 0.15 + ((st.mobSupply == null ? 1 : st.mobSupply) < 0.6 && S.mob ? 0.12 : 0) + (S.treasury < -(st.credit || 0) ? 0.1 : 0)) * exR, 0, 100);
    w.foeExh = clamp(w.foeExh + (0.12 + (N.mob || 0) * 0.05 + Math.max(0, w.front) * 0.004 + w.blockThem * 0.15) * (1 - D.temper * 0.3) * (w.foeAllies.length ? 0.85 : 1), 0, 100);
    // 공세가 진척이 없으면 공격한 쪽이 더 빨리 지친다
    if (w.attacker === 'foe' && w.front > -10) w.foeExh = Math.min(100, w.foeExh + 0.1);
    if (w.attacker === 'me' && w.front < 10) w.exh = Math.min(100, w.exh + 0.1 * exR);
    // 전선이 밀리면 지역이 점령된다
    w.occ = w.front < -15 ? clamp((-w.front - 15) / 70, 0, 0.6) : 0;
    if (w.occ > 0 && w.weeks % 13 === 0 && S.regions[w.occReg]) log(S, 'dip', `${S.regions[w.occReg].name} 일부가 적에게 점령돼 생산이 ${Math.round(w.occ * 100)}% 줄었습니다.`, 'bad');
    // 끝내기
    if (w.exh >= 100) return endWar(S, w, w.score < 0 ? 'lose' : 'white', '전쟁 피로가 한계에 이르러');
    if (w.foeExh >= 100) return endWar(S, w, w.score >= 0 ? 'win' : 'white', `${D.name}이(가) 지쳐 무너지며`);
    if (S.pending) return;
    const tg = WAR_GOALS[w.theirGoal];
    if (w.weeks % 4 === 0 && w.score <= -tg.score + w.exh * 0.3) {
      S.pending = { id: 'peace_demand', war: w.id, title: '강화 요구', text: `${D.name}이(가) 강화 조건으로 ${tg.name}(${tg.desc})을(를) 요구합니다. 전쟁 점수 ${Math.round(w.score)}, 우리 전쟁 피로 ${Math.round(w.exh)}%.`,
        opts: [{ t: `받아들인다 (${tg.name})`, fx: 'peace_yield' }, { t: '거부하고 계속 싸운다', fx: 'none' }] };
    } else if (w.weeks % 6 === 0 && w.foeExh > 55 && w.score > -10 && w.score < WAR_GOALS[w.goal].score) {
      S.pending = { id: 'peace_offer', war: w.id, title: '백지 평화 제안', text: `지친 ${D.name}이(가) 아무 조건 없이 전쟁을 끝내자고 제안합니다. 전쟁 점수 ${Math.round(w.score)}, 상대 피로 ${Math.round(w.foeExh)}%.`,
        opts: [{ t: '받아들인다 (백지 평화)', fx: 'peace_white' }, { t: '거부하고 목표를 끝까지 노린다', fx: 'none' }] };
    }
  }
  function endWar(S, w, how, why) {
    S.wars = S.wars.filter(x => x !== w);
    const D = NATIONS[w.foe], pre = why ? why + ' ' : '';
    if (how === 'win') { log(S, 'dip', `🏳 ${pre}${D.name}이(가) 항복했습니다! ${WAR_GOALS[w.goal].name}을(를) 얻어 냈습니다.`, 'good'); applyGoal(S, w.foe, w.goal, true, w); S.prestige += 10; }
    else if (how === 'lose') { log(S, 'dip', `🏳 ${pre}${D.name}에게 패했습니다. ${WAR_GOALS[w.theirGoal].name}을(를) 내줍니다.`, 'bad'); applyGoal(S, w.foe, w.theirGoal, false, w); S.prestige -= 10; }
    else log(S, 'dip', `🕊 ${pre}${D.name}과(와) 백지 평화로 전쟁을 끝냈습니다.`, '');
    for (const n of [w.foe].concat(w.foeAllies)) { S.truce[n] = S.week + TRUCE_WEEKS; S.nations[n].rel = Math.min(S.nations[n].rel, -20); }
    for (const a of w.ourAllies) { S.nations[a].rel = Math.min(100, S.nations[a].rel + 10); S.aiRel[pairKey(a, w.foe)] = Math.min(aiRelOf(S, a, w.foe), -30); }
    if (w.exh > 30) addTimed(S, 'stability', -w.exh * 0.05, 52, '전쟁의 상처');
    log(S, 'dip', `전사자 ${fmt(w.cas)}명, 전쟁 기간 ${Math.round(w.weeks / 4.3)}개월.`, '');
    if (!S.wars.length && !S.plays.length && S.mob) { S.mob = 0; log(S, 'dip', '전쟁이 끝나 동원을 해제합니다.', ''); }
  }
  // 요구 실행: weWin이면 우리가 n에게서 얻고, 아니면 n이 우리에게서 얻는다
  function applyGoal(S, n, goal, weWin, w) {
    const N = S.nations[n], nm = NATIONS[n].name;
    if (goal === 'humiliate') {
      if (weWin) { S.prestige += 20; N.rel -= 10; log(S, 'dip', `${nm}에게 굴욕을 안겼습니다. 위신 +20`, 'good'); }
      else { S.prestige -= 20; addTimed(S, 'legit', -5, 104, '굴욕'); log(S, 'dip', `${nm}에게 굴욕을 당했습니다. 위신 −20, 정당성 −5`, 'bad'); }
    } else if (goal === 'reparations') {
      const amt = (weWin ? N.gdp : S.stats.gdp) * 0.008 / 52;
      S.reps.push({ n, dir: weWin ? 'in' : 'out', amt, until: S.week + 260 });
      log(S, 'dip', weWin ? `${nm}이(가) 5년간 매주 £${fmt(amt)}을(를) 배상합니다.` : `${nm}에 5년간 매주 £${fmt(amt)}을(를) 배상해야 합니다.`, weWin ? 'good' : 'bad');
    } else if (goal === 'open_market') {
      N.openMkt = { side: weWin ? 'us' : 'them', until: S.week + 520 };
      N.treaties.trade = { since: S.week, until: S.week + 520, renew: false, forced: true };
      log(S, 'dip', weWin ? `${nm} 시장이 10년간 우리 상품에 무관세로 열렸습니다.` : `10년간 ${nm} 상품에 관세를 매길 수 없게 됐습니다 (산업 자본가 불만).`, weWin ? 'good' : 'bad');
    } else if (goal === 'concession') {
      if (weWin) { N.conc = S.week + 520; log(S, 'dip', `${nm}의 원자재 이권을 얻었습니다. 10년간 원자재를 2배까지 15% 싸게 들여옵니다.`, 'good'); }
      else { S.prestige -= 10; S.reps.push({ n, dir: 'out', amt: S.stats.gdp * 0.004 / 52, until: S.week + 260 }); }
    } else if (goal === 'annex') {
      if (weWin) addRegionFrom(S, n); else loseRegion(S, n, w && w.occReg);
    } else if (goal === 'reclaim') {
      if (weWin) { if (!restoreRegion(S, n)) S.prestige += 10; }
      else { S.prestige -= 10; }
    }
  }
  function resetRegionCaches(S) { delete S._wpR; delete S._infraR; delete S._unempR; delete S._churchEduR; }
  function addRegionFrom(S, n) {
    const N = S.nations[n], R = N.res || {}, r = REGION_GEN.rng(Math.floor(rnd() * 1e9));
    const top = Object.keys(R).filter(k => k !== 'oil').sort((a, b) => R[b] - R[a])[0];
    const terr = { plantation: 'tropical', fish: 'coast', coal: 'hills', iron: 'mountains', forest: 'forest', arable: 'plains', sulfur: 'plateau', lead: 'hills', gold: 'mountains' }[top] || 'plains';
    const T = TERRAINS[terr], res = {};
    for (const k in T.res) res[k] = Math.round((T.res[k][0] + r() * (T.res[k][1] - T.res[k][0])) * clamp(R[k] == null ? 1 : R[k], 0.3, 2));
    const used = new Set(S.regions.map(g => g.name));
    let name;
    for (let k = 0; k < 30; k++) { name = REGION_SYL.a[Math.floor(r() * REGION_SYL.a.length)] + REGION_SYL.b[Math.floor(r() * REGION_SYL.b.length)] + ' ' + REGION_SYL.suffix[terr][Math.floor(r() * 2)]; if (!used.has(name)) break; }
    const i = S.regions.length;
    const pop = Math.min(S.pop * 0.12, NATIONS[n].pop * (N.popMul || 1) * 0.03);
    const g = { id: i, name, terrain: terr, coastal: !!T.coastal, traits: ['annexed'], res, pop, lit: clamp(S.literacy * 0.6 + r() * 0.05, 0.08, 0.6),
      oilPot: (R.oil || 0) > 1 ? Math.round(2 + R.oil * 2) : 0, x: i % 4, y: Math.floor(i / 4), focus: false, annexed: S.week, from: n };
    const nf = NATION_FAITH[n] || 'state';
    g.faith = {}; for (const f in FAITHS) g.faith[f] = f === nf ? 0.7 : 0.3 / (Object.keys(FAITHS).length - 1);
    S.regions.push(g);
    resetRegionCaches(S); syncRegions(S); faithNational(S);
    N.gdp *= 0.93; N.army *= 0.95; N.popMul = (N.popMul || 1) * 0.97;
    log(S, 'dip', `🗺 ${NATIONS[n].name}에게서 ${name}(${T.name}, 인구 ${fmt(pop)})을(를) 할양받았습니다. 10년간 '편입 지역'으로 불안정합니다.`, 'good');
    return g;
  }
  function loseRegion(S, n, idx) {
    const RG = S.regions;
    let i = idx != null && RG[idx] && !RG[idx].traits.includes('capital') ? idx : frontRegion(S, n);
    if (RG.length <= 3 || i < 0) { applyGoal(S, n, 'reparations', false); return; }
    const g = RG[i], kept = {};
    for (const id in S.b) {
      const b = S.b[id], lv = b.rl[i] || 0;
      if (lv) {
        kept[id] = lv;
        if (b.fin && b.levels) { b.fin.debt *= (b.levels - lv) / b.levels; b.fin.cash *= (b.levels - lv) / b.levels; }
        b.levels -= lv; if (b.fin) b.fin.lv = b.levels; if (b.stateLv > b.levels) b.stateLv = b.levels;
      }
      const nrl = {};
      for (const k in b.rl) { const j = +k; if (j < i) nrl[j] = b.rl[k]; else if (j > i) nrl[j - 1] = b.rl[k]; }
      b.rl = nrl;
    }
    const fixQ = Q => Q.filter(q => q.r !== i).map(q => { if (q.r != null && q.r > i) q.r--; return q; });
    S.queue = fixQ(S.queue); S.privQueue = fixQ(S.privQueue);
    S.devs = S.devs.filter(d => d.reg !== i); for (const d of S.devs) if (d.reg > i) d.reg--;
    S.missions = (S.missions || []).filter(m => m.reg !== i); for (const m of S.missions) if (m.reg > i) m.reg--;
    for (const w of S.wars) if (w.occReg != null) { if (w.occReg === i) w.occReg = frontRegion(S, w.foe); else if (w.occReg > i) w.occReg--; }
    RG.splice(i, 1);
    RG.forEach((x, k) => { x.id = k; x.x = k % 4; x.y = Math.floor(k / 4); });
    if (S._sectReg != null) S._sectReg = 0;
    resetRegionCaches(S); syncRegions(S); faithNational(S);
    S.lost.push({ to: n, week: S.week, region: g, rl: kept });
    const N = S.nations[n]; N.gdp *= 1.04; N.popMul = (N.popMul || 1) * 1.01;
    const nb = Object.values(kept).reduce((a, b) => a + b, 0);
    log(S, 'dip', `🗺 ${g.name}을(를) ${NATIONS[n].name}에 빼앗겼습니다 (인구 ${fmt(g.pop)}, 건물 ${nb}레벨). 실지 회복 전쟁으로 되찾을 수 있습니다.`, 'bad');
  }
  function restoreRegion(S, n) {
    const k = S.lost.findIndex(l => l.to === n);
    if (k < 0) return false;
    const L = S.lost.splice(k, 1)[0], g = L.region, i = S.regions.length;
    g.id = i; g.x = i % 4; g.y = Math.floor(i / 4); g.focus = false; delete g.st;
    S.regions.push(g);
    for (const id in L.rl) { const b = S.b[id]; if (!b) continue; b.levels += L.rl[id]; b.rl[i] = (b.rl[i] || 0) + L.rl[id]; }
    resetRegionCaches(S); syncRegions(S); faithNational(S);
    S.nations[n].gdp *= 0.96;
    log(S, 'dip', `🗺 ${g.name}을(를) 되찾았습니다! 남아 있던 건물도 돌아왔습니다.`, 'good');
    return true;
  }
  // 상대가 먼저 요구를 걸어온다(국경 위기)
  function aiDemand(S) {
    if (S.wars.length || S.plays.length) return null;
    const P = Math.max(1, ourPower(S));
    const foes = Object.keys(S.nations).filter(n => {
      const N = S.nations[n], T = N.treaties;
      return !T.nonaggr && !T.alliance && !T.defense && N.rel < S.infamy * 0.4 && !((S.truce[n] || 0) > S.week) && !aiWarOf(S, n)
        && foePower(S, n, 0.6 + NATIONS[n].temper * 0.6) >= P * (1.2 - Math.min(0.4, S.infamy / 100));
    });
    if (!foes.length) return null;
    const wt = foes.map(n => NATIONS[n].temper * clamp(foePower(S, n, 1) / P, 0.3, 3) * (1 + Math.max(0, -S.nations[n].rel) / 50));
    let x = rnd() * wt.reduce((a, b) => a + b, 0), n = foes[0];
    for (let k = 0; k < foes.length; k++) { x -= wt[k]; if (x <= 0) { n = foes[k]; break; } }
    const goal = aiGoal(S, n), G = WAR_GOALS[goal];
    S._demand = { n, goal };
    return { id: 'demand', title: '외교 분쟁', text: `${NATIONS[n].name}이(가) ${G.name}을(를) 요구합니다 — ${G.desc}. 거부하면 ${PLAY_WEEKS}주 동안 대치하고, 그사이 우리 전력이 충분하지 않으면 전쟁이 납니다. 상대 동원 전력 약 ${Math.round(foePower(S, n, 0.6 + NATIONS[n].temper * 0.6))}, 우리 상비군 ${Math.round(S.stats.army || 0)}.`,
      opts: [{ t: `요구를 들어준다 (${G.name}, 위신 −5)`, fx: 'demand_yield' }, { t: '거부한다 (대치 시작 — 동원과 동맹을 준비)', fx: 'demand_resist' }] };
  }
  function aiWarsTick(S) {
    for (const k in S.aiRel) { const [a, b] = k.split(':'); S.aiRel[k] = clamp(S.aiRel[k] + (aiRelBase(a, b) - S.aiRel[k]) * 0.003 + (rnd() - 0.5) * 0.9, -100, 100); }
    if (S.week % 4 === 0 && S.aiWars.length < 2) {
      for (const k in S.aiRel) {
        const [a, b] = k.split(':');
        if (S.aiRel[k] > -30 || hotNation(S, a) || hotNation(S, b)) continue;
        if (rnd() < 0.02 * (NATIONS[a].temper + NATIONS[b].temper) * (-S.aiRel[k] - 25) / 50) {
          S.aiWars.push({ id: S.warSeq++, a, b, front: 0, start: S.week, until: S.week + 52 + Math.floor(rnd() * 150) });
          log(S, 'dip', `⚔ ${NATIONS[a].name}과(와) ${NATIONS[b].name} 사이에 전쟁이 터졌습니다! 군수품 국제 가격이 오르고 두 나라와의 무역이 줄어듭니다. 전쟁 탭에서 중재하거나 참전할 수 있습니다.`, 'warn');
          break;
        }
      }
    }
    for (const w of S.aiWars.slice()) {
      const A = S.nations[w.a], B = S.nations[w.b];
      const pa = A.army * (1 + A.mob), pb = B.army * (1 + B.mob);
      w.front = clamp(w.front + 3 * (pa - pb) / Math.max(1, pa + pb) + (rnd() - 0.5) * 2, -100, 100);
      A.army *= 0.9993; B.army *= 0.9993; A.gdp *= 1 - 0.025 / 52; B.gdp *= 1 - 0.025 / 52;
      if (Math.abs(w.front) >= 60 || S.week >= w.until) endAiWar(S, w);
    }
  }
  function endAiWar(S, w, mediated) {
    S.aiWars = S.aiWars.filter(x => x !== w);
    const win = mediated ? null : w.front >= 15 ? w.a : w.front <= -15 ? w.b : null;
    if (win) {
      const lose = win === w.a ? w.b : w.a, Wn = S.nations[win], L = S.nations[lose], t = L.gdp * 0.03;
      Wn.gdp += t; L.gdp -= t; L.army *= 0.9;
      log(S, 'dip', `${NATIONS[win].name}이(가) ${NATIONS[lose].name}과(와)의 전쟁에서 이겼습니다.`, '');
    } else log(S, 'dip', `${NATIONS[w.a].name}과(와) ${NATIONS[w.b].name}의 전쟁이 ${mediated ? '우리 중재로' : ''} 백지 평화로 끝났습니다.`, mediated ? 'good' : '');
    S.aiRel[pairKey(w.a, w.b)] = -20;
  }
  function warTick(S) {
    S.infamy = Math.max(0, S.infamy - 0.08 * (1 + M(S, 'infamyDecay')));
    for (const n in S.nations) {
      const N = S.nations[n], D = NATIONS[n];
      const tgt = hotNation(S, n) ? 0.6 + D.temper * 0.6 : 0;
      N.mob = clamp((N.mob || 0) + clamp(tgt - (N.mob || 0), -0.05, 0.08), 0, 1.5);
      N.navy *= 1 + (0.01 + D.growth * 0.4 + (rnd() - 0.5) * 0.004) / 52;
      if (N.openMkt && N.openMkt.until <= S.week) delete N.openMkt;
    }
    playsTick(S);
    for (const w of S.wars.slice()) fight(S, w);
    aiWarsTick(S);
    S.reps = S.reps.filter(r => r.until > S.week);
    for (const g of S.regions) if (g.annexed != null && S.week - g.annexed >= 520) {
      g.traits = g.traits.filter(t => t !== 'annexed'); delete g.annexed;
      log(S, 'pol', `${g.name}이(가) 나라에 완전히 통합됐습니다.`, 'good');
    }
    // 악명이 높으면 이웃들이 먼저 요구를 걸어온다
    if (!S.pending && S.infamy > 40 && rnd() < (S.infamy - 40) * 0.0002) { const p = aiDemand(S); if (p) { S.pending = p; log(S, 'event', '사건: 외교 분쟁', 'warn'); } }
  }

  /* ── 사건 ─────────────────────────────── */
  const COND = {
    unionsAngry: S => (S.approval.unions || 0) <= -3 && S.clout.unions > 0.05,
    noHealth: S => S.laws.health === 'none',
    hasPool: S => S.pool > 30000,
    openMigration: S => S.laws.migration === 'open',
    hasRail: S => S.b.railway.levels > 0,
    crisisOk: S => S.week > 150,
    atWar: S => (S.wars || []).length > 0,
    warWeary: S => (S.wars || []).some(w => w.exh > 35),
    intelAngry: S => (S.approval.intelligentsia || 0) <= -3,
    bigGap: S => (S.disparity || 0) > 0.45 && S.week > 100,
    notSecularHeavy: S => S.faithNat && (S.faithNat.secular || 0) < 0.4,
    highTension: S => (S.regions || []).some(g => (g.tension || 0) > 0.3),
    secularLaws: S => S.laws.church === 'secular' || S.laws.education === 'public' || S.laws.tolerance === 'freedom',
    hasMonopoly: S => (S.companies || []).some(c => c.charter === 'monopoly'),
    hasProsperousCo: S => (S.companies || []).some(c => c.prosperity >= 70)
  };
  const weeklyRev = S => Math.max(2000, sum(S.stats.budget.inc));
  const FX = {
    none() {},
    famine_aid(S) { S.treasury -= weeklyRev(S) * 4; addTimed(S, 'out_grain', -0.15, 26, '흉작(구호)'); },
    famine_ignore(S) { addTimed(S, 'out_grain', -0.3, 26, '흉작'); S.stability -= 6; addTimed(S, 'ig_rural', -3, 52, '흉작 방치'); },
    strike_concede(S) { S.wageIdx *= 1.06; addTimed(S, 'ig_unions', 3, 52, '파업 양보'); addTimed(S, 'ig_industrialists', -2, 52, '파업 양보'); },
    strike_suppress(S) { S.stability -= 8; addTimed(S, 'ig_unions', -4, 104, '파업 진압'); addTimed(S, 'ig_armed', 2, 52, '파업 진압'); },
    inventor_fund(S) { S.treasury -= weeklyRev(S); if (S.research) S.researchProg += S.stats.innovation * 10; else S.researchProg += S.stats.innovation * 10; },
    gold_state(S) { addRegionRes(S, 'gold', 1, ['mountains', 'plateau', 'hills']); S.treasury += weeklyRev(S) * 8; addTimed(S, 'ig_landowners', -2, 52, '금광 국유화'); },
    gold_private(S) { addRegionRes(S, 'gold', 1, ['mountains', 'plateau', 'hills']); S.pool += weeklyRev(S) * 10; addTimed(S, 'ig_industrialists', 2, 52, '금광 민영화'); },
    cholera_aid(S) { S.treasury -= weeklyRev(S) * 3; scalePop(S, 0.997); },
    cholera_ignore(S) { scalePop(S, 0.99); S.stability -= 4; },
    expo_host(S) { S.treasury -= weeklyRev(S) * 5; S.prestige += 15; addTimed(S, 'innovMult', 0.1, 52, '박람회'); },
    bank_bailout(S) { S.treasury -= S.pool * 0.5; },
    bank_fail(S) { S.pool *= 0.4; addTimed(S, 'ig_industrialists', -3, 52, '은행 파산'); },
    migrants_yes(S) { scalePop(S, 1.015); },
    migrants_no(S) { addTimed(S, 'ig_industrialists', -2, 52, '이민 거부'); },
    rail_boom(S) { S.pool += weeklyRev(S) * 6; S.railBust = S.week + 52; },
    rail_calm(S) { S.stability += 2; },
    crisis_resist(S) {
      const foe = S.crisisFoe || 'tsardom';
      let mine = S.stats.army;
      for (const n in S.nations) {
        const T = S.nations[n].treaties;
        if (T.alliance) mine += S.nations[n].army * 0.5; else if (T.defense) mine += S.nations[n].army * 0.3;
      }
      const theirs = S.nations[foe].army * (0.35 + rnd() * 0.5);
      if (mine >= theirs) {
        S.prestige += 15; S.stability += 3;
        log(S, 'dip', `${NATIONS[foe].name}이(가) 물러섰습니다. 우리 군사력 ${Math.round(mine)} 대 ${Math.round(theirs)}. 위신 +15`, 'good');
      } else {
        S.prestige -= 25; S.stability -= 8; S.treasury -= weeklyRev(S) * 10;
        S.nations[foe].rel -= 20;
        log(S, 'dip', `${NATIONS[foe].name}과(와)의 국경 분쟁에서 밀렸습니다. 우리 군사력 ${Math.round(mine)} 대 ${Math.round(theirs)}. 배상금을 물었습니다.`, 'bad');
      }
    },
    crisis_yield(S) { S.prestige -= 15; S.stability -= 5; },
    reform_accept(S) { S.researchProg += S.stats.innovation * 6; addTimed(S, 'ig_intelligentsia', 3, 52, '개혁 수용'); addTimed(S, 'ig_landowners', -2, 52, '개혁 수용'); },
    reform_reject(S) { S.stability -= 3; addTimed(S, 'ig_intelligentsia', -4, 104, '개혁 탄압'); },
    revival_yes(S) { addTimed(S, 'piety', 0.08, 104, '신앙 부흥'); addTimed(S, 'ig_devout', 2, 52, '신앙 부흥'); addTimed(S, 'ig_intelligentsia', -1, 52, '신앙 부흥'); },
    sect_force(S) { S.stability -= 3; const g = S.regions[S._sectReg] || S.regions[0]; shiftFaith(g, 'state', 0.04, ['reformed', 'moon', 'folk']); },
    sect_mediate(S) { S.treasury -= weeklyRev(S) * 2; addTimed(S, 'tension', -0.4, 52, '종교 중재'); },
    letter_yield(S) { addTimed(S, 'legit', 5, 104, '교회에 양보'); addTimed(S, 'ig_devout', 2, 104, '교회에 양보'); addTimed(S, 'ig_intelligentsia', -2, 104, '교회에 양보'); },
    letter_ignore(S) { addTimed(S, 'ig_devout', -4, 104, '서한 무시'); addTimed(S, 'piety', -0.03, 104, '서한 무시'); },
    gap_fund(S) {
      const g = S.regions.reduce((a, x) => (x.st && a.st && x.st.sol < a.st.sol) ? x : a, S.regions[0]);
      S.treasury -= weeklyRev(S) * 4; g.lit = Math.min(0.98, g.lit + 0.04); g.focus = true;
      addTimed(S, 'ig_rural', 2, 52, '지역 개발 기금'); log(S, 'econ', `${g.name}에 지역 개발 기금을 풀고 개발 거점으로 지정했습니다.`, 'good');
    },
    gap_ignore(S) { S.stability -= 5; addTimed(S, 'ig_rural', -3, 52, '낙후 지역 방치'); addTimed(S, 'ig_unions', -1, 52, '낙후 지역 방치'); },
    trust_break(S) { for (const c of S.companies) if (c.charter === 'monopoly') { c.charter = 'none'; c.charterCd = 52; } addTimed(S, 'ig_petite', 2, 52, '독점 해체'); addTimed(S, 'ig_unions', 1, 52, '독점 해체'); addTimed(S, 'ig_industrialists', -2, 52, '독점 해체'); },
    trust_keep(S) { S.stability -= 4; addTimed(S, 'ig_industrialists', 1.5, 52, '독점 옹호'); addTimed(S, 'ig_petite', -1.5, 52, '독점 옹호'); },
    ipo_yes(S) { S.pool += weeklyRev(S) * 5; },
    ipo_no(S) { S.stability += 1; },
    // 외교 분쟁·전쟁
    demand_yield(S) { const d = S._demand; if (!d) return; applyGoal(S, d.n, d.goal, false); S.prestige -= 5; S.truce[d.n] = S.week + 104; delete S._demand; },
    demand_resist(S) {
      const d = S._demand; if (!d) return;
      const al = playAllies(S, d.n, false);
      S.plays.push({ id: S.warSeq++, by: d.n, foe: d.n, goal: d.goal, until: S.week + PLAY_WEEKS, start: S.week, ourAllies: al.ours, foeAllies: al.theirs });
      S.nations[d.n].rel = Math.max(-100, S.nations[d.n].rel - 10);
      log(S, 'dip', `${NATIONS[d.n].name}의 요구를 거부했습니다. ${PLAY_WEEKS}주 대치가 시작됩니다.${al.ours.length ? ' 우리 편: ' + al.ours.map(a => NATIONS[a].name).join(', ') + '.' : ''}${al.theirs.length ? ' 상대 편: ' + al.theirs.map(a => NATIONS[a].name).join(', ') + '.' : ''}`, 'warn');
      delete S._demand;
    },
    peace_yield(S) { const w = S.wars.find(x => x.id === S.pending.war); if (w) endWar(S, w, 'lose'); },
    peace_white(S) { const w = S.wars.find(x => x.id === S.pending.war); if (w) endWar(S, w, 'white'); },
    war_bonds(S) { S.treasury += weeklyRev(S) * 8; addTimed(S, 'interest', 0.005, 260, '전쟁 채권'); },
    war_tax(S) { S.treasury += weeklyRev(S) * 4; S.stability -= 3; },
    peace_repress(S) { S.stability -= 2; addTimed(S, 'ig_intelligentsia', -3, 52, '반전 운동 탄압'); for (const w of S.wars) w.exh = Math.max(0, w.exh - 5); },
    peace_listen(S) { addTimed(S, 'legit', 3, 52, '반전 여론 수용'); for (const w of S.wars) w.exh = Math.min(100, w.exh + 5); },
    // 외교 제안
    prop_accept(S) { const p = S.pending; signTreaty(S, p.nation, p.treaty); },
    prop_decline(S) { const p = S.pending; S.nations[p.nation].rel -= 5; }
  };
  function addTimed(S, key, val, weeks, label) { S.timed.push({ key, val, until: S.week + weeks, label }); }

  function events(S) {
    if (S.pending) return;
    // 철도 투기 붕괴
    if (S.railBust && S.week >= S.railBust) {
      S.railBust = null;
      if (rnd() < 0.5) { S.pool *= 0.5; S.stability -= 5; log(S, 'event', '철도 투기 거품이 꺼졌습니다! 투자 자금이 반 토막 났습니다.', 'bad'); }
      else log(S, 'event', '철도 투기 열풍이 무사히 가라앉았습니다.', '');
    }
    // 불안
    if (S.stability < 15 && rnd() < 0.04) {
      S.treasury -= weeklyRev(S) * 3;
      for (const id in S.b) if (!isState(id)) S.b[id].activity = Math.max(0.3, S.b[id].activity - 0.15);
      log(S, 'event', '전국에서 폭동이 일어나 공장과 관청이 습격당했습니다!', 'bad');
    }
    if (S.week >= S.nextEvent) {
      S.nextEvent = S.week + 26 + Math.floor(rnd() * 30);
      const list = EVENTS.filter(e => !e.when || COND[e.when](S));
      let tw = list.reduce((a, e) => a + e.w, 0), r = rnd() * tw;
      for (const e of list) {
        r -= e.w;
        if (r <= 0) {
          if (e.id === 'crisis') {
            const p = aiDemand(S);
            if (!p) break;
            S.pending = p;
          } else if (e.id === 'sectarian') {
            const i = S.regions.reduce((m, g, k) => (g.tension || 0) > (S.regions[m].tension || 0) ? k : m, 0), g = S.regions[i];
            S._sectReg = i;
            S.pending = { id: e.id, title: e.title, text: `${g.name}에서 ${FAITHS[majorFaith(g)].name} 신자들과 소수 종파 사이에 충돌이 벌어졌습니다 (종교 긴장 ${(g.tension * 100).toFixed(0)}%).`, opts: e.opts };
          } else S.pending = { id: e.id, title: e.title, text: e.text, opts: e.opts };
          log(S, 'event', `사건: ${e.title}`, 'warn');
          break;
        }
      }
    }
    if (!S.pending && S.week >= S.nextProposal) {
      S.nextProposal = S.week + 30 + Math.floor(rnd() * 40);
      const cands = [];
      for (const n in S.nations) {
        const N = S.nations[n];
        if (N.rel < 15 || N.embargo || N.aiEmbargo || enemyOf(S, n)) continue;
        for (const t of ['trade', 'research', 'nonaggr', 'investment', 'defense']) {
          if (N.treaties[t] || !known(S, TREATIES[t].unlock) || N.rel < TREATIES[t].minRel) continue;
          cands.push([n, t]);
        }
      }
      if (cands.length) {
        const [n, t] = cands[Math.floor(rnd() * cands.length)];
        S.pending = { id: 'proposal', nation: n, treaty: t, title: '외교 제안', text: `${NATIONS[n].name}이(가) ${TREATIES[t].name}을(를) 제안해 왔습니다. (${TREATIES[t].desc}, 영향력 ${TREATIES[t].upkeep} 사용)`,
          opts: [{ t: '수락한다', fx: 'prop_accept' }, { t: '거절한다 (관계 −5)', fx: 'prop_decline' }] };
        log(S, 'dip', `${NATIONS[n].name}의 ${TREATIES[t].name} 제안`, '');
      }
    }
  }

  /* ── 기록·목표 ────────────────────────── */
  function record(S) {
    const st = S.stats;
    S.hist.push({ w: S.week, gdp: st.gdp, pop: S.pop, tr: S.treasury, sol: st.sol ? st.sol.lower : 0, lit: S.literacy, inn: st.innovation, stk: S.stockIdx || 100, inf: S.inflation || 0, rate: S.rateEff || 0, rgdp: st.realGdp || st.gdp });
    if (S.hist.length > 1400) S.hist.shift();
  }
  function checkGoals(S) {
    for (const g of GOALS) if (!S.goals[g.id] && g.test(S)) { S.goals[g.id] = S.week; log(S, 'sys', `목표 달성: ${g.name} 🎉`, 'good'); }
  }

  /* ── 플레이어 행동 ───────────────────── */
  const A = {
    build(S, id, n = 1, reg) {
      let k = 0;
      for (let i = 0; i < n; i++) {
        const r = reg != null ? reg : bestRegion(S, id);
        if (r == null || !canBuildIn(S, id, r).ok) break;
        S.queue.push({ b: id, prog: 0, r }); k++;
      }
      return k;
    },
    setChurchSub(S, v) { S.churchSub = clamp(v, 0, 2); log(S, 'pol', `교회 보조금: ${CHURCH_SUBSIDY[S.churchSub]}`, ''); },
    mission(S, reg, faith) {
      if (!S.regions[reg] || !FAITHS[faith] || faith === 'secular') return { ok: false, why: '잘못된 선교' };
      if (S.missions.length >= 2) return { ok: false, why: '선교는 동시에 두 곳까지입니다' };
      if (S.missions.some(m => m.reg === reg)) return { ok: false, why: '이미 선교 중인 지역입니다' };
      if (S.treasury < MISSION_COST) return { ok: false, why: '국고가 부족합니다' };
      S.treasury -= MISSION_COST;
      S.missions.push({ reg, faith, left: MISSION_WEEKS });
      log(S, 'pol', `${S.regions[reg].name}에 ${FAITHS[faith].name} 선교를 지원합니다 (1년).`, '');
      return { ok: true };
    },
    confiscate(S) {
      if ((S.confiscatedAt || -9999) > S.week - 52 * 20) return { ok: false, why: '20년에 한 번만 할 수 있습니다' };
      if (S.church < 10000) return { ok: false, why: '몰수할 교회 재산이 거의 없습니다' };
      const v = S.church * 0.8;
      S.treasury += v; S.church = 0; S.confiscatedAt = S.week;
      S.stability -= 10;
      addTimed(S, 'ig_devout', -5, 156, '교회 재산 몰수'); addTimed(S, 'piety', -0.1, 156, '교회 재산 몰수'); addTimed(S, 'ig_intelligentsia', 1, 104, '교회 재산 몰수');
      log(S, 'pol', `교회 재산 £${fmt(v)}을(를) 몰수했습니다. 종교계가 격분했습니다.`, 'bad');
      return { ok: true };
    },
    toggleFocus(S, ri) {
      const g = S.regions[ri];
      if (!g) return { ok: false };
      if (!g.focus && S.regions.filter(x => x.focus).length >= 2) return { ok: false, why: '개발 거점은 두 곳까지입니다' };
      g.focus = !g.focus;
      log(S, 'econ', `${g.name}을(를) 개발 거점${g.focus ? '으로 지정했습니다' : '에서 해제했습니다'}.`, '');
      return { ok: true };
    },
    cancel(S, i, priv) {
      const Q = priv ? S.privQueue : S.queue;
      if (Q[i]) Q.splice(i, 1);
    },
    moveUp(S, i) { if (i > 0) { const q = S.queue; [q[i - 1], q[i]] = [q[i], q[i - 1]]; } },
    demolish(S, id, reg) {
      const b = S.b[id];
      if (b.levels <= 0) return;
      if (reg == null || !(b.rl[reg] > 0)) reg = Object.keys(b.rl).reduce((m, i) => (b.rl[i] || 0) > (b.rl[m] || 0) ? i : m, Object.keys(b.rl)[0]);
      if (!(b.rl[reg] > 0)) return;
      b.rl[reg]--;
      b.levels--; if (b.stateLv > b.levels) b.stateLv = b.levels;
      log(S, 'build', `${BUILDINGS[id].name} 1레벨을 철거했습니다.`, '');
    },
    setPM(S, id, gi, pi) {
      const pm = BUILDINGS[id].groups[gi].pms[pi];
      if (!known(S, pm.unlock)) return;
      S.b[id].pm[gi] = pi;
    },
    toggleSub(S, id) { S.b[id].sub = !S.b[id].sub; },
    setRate(S, r) {
      const [lo, hi] = rateRange(S);
      const v = clamp(Math.round(r / RATE_STEP) * RATE_STEP, lo, hi);
      if (Math.abs(v - S.policy.rate) < 1e-9) return false;
      log(S, 'econ', `기준 금리 목표를 ${(v * 100).toFixed(1)}%로 ${v > S.policy.rate ? '올렸습니다' : '내렸습니다'}.`, '');
      S.policy.rate = v; return true;
    },
    setPolicy(S, k, v) {
      if (k === 'print' && v > printMax(S)) return { ok: false, why: S.laws.currency === 'gold' ? '금본위제에서는 화폐를 찍을 수 없습니다' : '통화 제도가 허락하지 않습니다 (관리 통화 필요)' };
      if (k === 'minWage' && v > 0 && S.laws.labor === 'none') return { ok: false, why: '노동권 법이 「노동권 없음」이면 최저 임금을 정할 수 없습니다' };
      S.policy[k] = v;
      log(S, 'econ', `${POLICY[k].name}: ${POLICY[k].levels[v]}`, '');
      return { ok: true };
    },
    cycleTariff(S, g) {
      const cur = S.tariffOv[g];
      if (!cur) S.tariffOv[g] = 'protect'; else if (cur === 'protect') S.tariffOv[g] = 'free'; else delete S.tariffOv[g];
    },
    found(S, type, state) {
      const c = canFound(S, type, state);
      if (!c.ok) return c;
      if (state) S.treasury -= c.cost; else S.pool -= c.cost;
      const T = COMPANY_TYPES[type];
      const used = new Set((S.companies || []).map(x => x.name));
      const name = (T.names.find(n => !used.has(n)) || T.name) + (state ? ' (국영)' : '');
      const co = { id: S.coSeq++, type, name, state: !!state, ind: freeIndustries(S, type), prosperity: 50, cash: c.cost * 0.4, charter: 'none', charterCd: 0, founded: S.week, last: null };
      S.companies.push(co);
      log(S, 'econ', `${co.name}이(가) 설립됐습니다 — ${co.ind.map(b => BUILDINGS[b].name).join(', ')}`, 'good');
      return { ok: true };
    },
    disband(S, id) {
      const i = S.companies.findIndex(c => c.id === id);
      if (i < 0) return;
      const c = S.companies[i];
      if (c.state) S.treasury += Math.max(0, c.cash); else S.pool += Math.max(0, c.cash);
      S.privQueue = S.privQueue.filter(q => q.co !== id);
      S.companies.splice(i, 1);
      if (!c.state) addTimed(S, 'ig_industrialists', -1, 52, '기업 해산');
      log(S, 'econ', `${c.name}을(를) 해산했습니다.`, 'warn');
    },
    setCharter(S, id, ch) {
      const c = S.companies.find(x => x.id === id);
      if (!c || c.charter === ch) return { ok: false };
      if (c.charterCd > 0) return { ok: false, why: `${c.charterCd}주 뒤에 바꿀 수 있습니다` };
      c.charter = ch; c.charterCd = 52;
      log(S, 'econ', `${c.name}에 「${CHARTERS[ch].name}」 특권을 줬습니다.`, '');
      return { ok: true };
    },
    develop(S, r, reg) {
      const c = canDevelop(S, r);
      if (!c.ok) return c;
      if (reg == null || !S.regions[reg]) reg = S.regions.reduce((bi, g, i) => (g.res[r] || 0) > (S.regions[bi].res[r] || 0) ? i : bi, 0);
      if (r === 'fish' && !S.regions[reg].coastal && !(S.regions[reg].res.fish > 0)) return { ok: false, why: '바다나 큰 강이 없는 지역입니다' };
      if (r === 'oil' && !(S.regions[reg].oilPot > 0) && !(S.regions[reg].res.oil > 0)) return { ok: false, why: '이 지역에는 석유 징후가 없습니다' };
      const cost = devCost(S, r);
      S.treasury -= cost;
      S.devs.push({ r, reg, left: DEVELOP[r].weeks, total: DEVELOP[r].weeks });
      log(S, 'build', `${S.regions[reg].name} ${DEVELOP[r].name} 사업을 시작했습니다 (£${fmt(cost)}, ${DEVELOP[r].weeks}주).`, '');
      return { ok: true };
    },
    nationalize(S, id) {
      const b = S.b[id];
      if (isState(id) || b.stateLv >= b.levels) return { ok: false, why: '국유화할 민간 레벨이 없습니다' };
      const v = ownershipValue(S, id) * 0.8;
      S.treasury -= v; b.stateLv++;
      addTimed(S, 'ig_industrialists', -0.5, 52, '국유화'); addTimed(S, 'ig_unions', 0.3, 52, '국유화');
      log(S, 'econ', `${BUILDINGS[id].name} 1레벨을 £${fmt(v)}에 국유화했습니다.`, '');
      return { ok: true };
    },
    privatize(S, id) {
      const b = S.b[id];
      if (b.stateLv <= 0) return { ok: false, why: '국유 레벨이 없습니다' };
      const v = ownershipValue(S, id) * 0.6;
      if (S.pool < v) return { ok: false, why: `민간 투자 자금이 부족합니다 (£${fmt(v)} 필요)` };
      S.pool -= v; S.treasury += v; b.stateLv--;
      addTimed(S, 'ig_industrialists', 0.5, 52, '민영화');
      log(S, 'econ', `${BUILDINGS[id].name} 1레벨을 £${fmt(v)}에 민간에 팔았습니다.`, '');
      return { ok: true };
    },
    enact(S, g, o) {
      if (S.enacting || S.laws[g] === o || !lawOk(S, g, o)) return false;
      S.enacting = { g, o, prog: 0, stalls: 0 };
      log(S, 'pol', `「${LAWS[g].opts[o].name}」 법안 제정을 시작했습니다.`, '');
      return true;
    },
    cancelLaw(S) { if (S.enacting) { log(S, 'pol', `「${LAWS[S.enacting.g].opts[S.enacting.o].name}」 법안을 철회했습니다.`, ''); S.enacting = null; } },
    toggleGov(S, ig) {
      if (S.govCooldown > 0) return false;
      if (S.gov[ig]) { if (Object.values(S.gov).filter(Boolean).length <= 1) return false; delete S.gov[ig]; }
      else S.gov[ig] = true;
      S.govCooldown = 8;
      log(S, 'pol', `${IGS[ig].name}이(가) 정부${S.gov[ig] ? '에 들어왔습니다' : '에서 나갔습니다'}.`, '');
      return true;
    },
    setTax(S, i) { S.taxLevel = clamp(i, 0, TAX_LEVELS.length - 1); },
    toggleConsTax(S, g) {
      if (S.consTax[g]) { delete S.consTax[g]; return true; }
      const slots = M2(S, 'consSlots');
      if (Object.keys(S.consTax).length >= slots) return false;
      S.consTax[g] = true; return true;
    },
    setResearch(S, t) {
      if (!techAvailable(S, t)) { if (!S.techs[t] && !S.techQueue.includes(t)) S.techQueue.push(t); return; }
      if (S.research && S.research !== t) S.researchProg *= 0.9;
      S.research = t;
      S.techQueue = S.techQueue.filter(x => x !== t);
    },
    unqueue(S, t) { S.techQueue = S.techQueue.filter(x => x !== t); },
    addRoute(S, good, nation, dir) {
      const ex = S.routes.find(r => r.good === good && r.nation === nation && r.dir === dir);
      if (ex) { ex.level++; return ex; }
      if (S.routes.some(r => r.good === good && r.dir !== dir)) return null;
      const rt = { id: S.routeSeq++, good, nation, dir, level: 1, loss: 0 };
      S.routes.push(rt);
      log(S, 'econ', `${NATIONS[nation].name}과(와) ${GOODS[good].name} ${dir === 'imp' ? '수입' : '수출'} 무역로를 열었습니다.`, '');
      return rt;
    },
    routeLevel(S, id, d) {
      const rt = S.routes.find(r => r.id === id);
      if (!rt) return;
      rt.level += d;
      if (rt.level <= 0) S.routes = S.routes.filter(r => r !== rt);
    },
    setMob(S, v) { S.mob = clamp(v | 0, 0, MOBILIZATION.length - 1); },
    startPlay(S, n, goal) {
      const c = canPlay(S, n, goal);
      if (!c.ok) return c;
      const G = WAR_GOALS[goal], N = S.nations[n], al = playAllies(S, n, true);
      S.plays.push({ id: S.warSeq++, by: 'me', foe: n, goal, until: S.week + PLAY_WEEKS, start: S.week, ourAllies: al.ours, foeAllies: al.theirs, theirGoal: aiGoal(S, n) });
      S.infamy += G.infamy; N.rel = Math.max(-100, N.rel - 20); N.improving = false;
      for (const x in S.nations) if (x !== n) S.nations[x].rel -= G.infamy * 0.3;
      log(S, 'dip', `${NATIONS[n].name}에 ${G.name}을(를) 요구하는 외교 분쟁을 시작했습니다 (악명 +${G.infamy}). ${PLAY_WEEKS}주 뒤 상대가 물러서지 않으면 전쟁입니다.${al.ours.length ? ' 우리 편: ' + al.ours.map(a => NATIONS[a].name).join(', ') + '.' : ''}${al.theirs.length ? ' 상대 편: ' + al.theirs.map(a => NATIONS[a].name).join(', ') + '.' : ''}`, 'warn');
      return { ok: true };
    },
    backDown(S, id) {
      const p = S.plays.find(x => x.id === id);
      if (!p) return;
      S.plays = S.plays.filter(x => x !== p);
      if (p.by === 'me') { S.prestige -= 10; log(S, 'dip', `${NATIONS[p.foe].name}과(와)의 분쟁에서 물러섰습니다. 위신 −10`, 'warn'); }
      else { applyGoal(S, p.foe, p.goal, false); S.prestige -= 10; S.truce[p.foe] = S.week + 104; log(S, 'dip', `${NATIONS[p.foe].name}의 요구에 결국 굴복했습니다. 위신 −10`, 'bad'); }
      if (!S.wars.length && !S.plays.length && S.mob) { S.mob = 0; log(S, 'dip', '분쟁이 끝나 동원을 해제합니다.', ''); }
    },
    // 강화 제안: kind = goal(우리 목표), white(백지 평화), surrender(상대 목표 수용)
    peace(S, id, kind) {
      const w = S.wars.find(x => x.id === id);
      if (!w) return { ok: false };
      const pa = peaceAccept(S, w, kind);
      if (!pa.ok) { log(S, 'dip', `${NATIONS[w.foe].name}이(가) 강화 제안을 거절했습니다.`, 'warn'); return pa; }
      endWar(S, w, kind === 'goal' ? 'win' : kind === 'white' ? 'white' : 'lose');
      return { ok: true };
    },
    mediate(S, id) {
      const w = S.aiWars.find(x => x.id === id);
      if (!w) return { ok: false };
      if ((w.medCd || 0) > S.week) return { ok: false, why: '최근에 중재를 시도했습니다' };
      const cost = weeklyRev(S) * 2;
      S.treasury -= cost; w.medCd = S.week + 26;
      if (rnd() < mediateChance(S, w)) {
        endAiWar(S, w, true); S.prestige += 8;
        for (const n of [w.a, w.b]) S.nations[n].rel = Math.min(100, S.nations[n].rel + 5);
        return { ok: true };
      }
      for (const n of [w.a, w.b]) S.nations[n].rel -= 2;
      log(S, 'dip', `${NATIONS[w.a].name}과(와) ${NATIONS[w.b].name}의 중재가 실패했습니다.`, 'warn');
      return { ok: false, why: '중재 실패' };
    },
    joinWar(S, id, side, goal) {
      const w = S.aiWars.find(x => x.id === id);
      if (!w || (side !== w.a && side !== w.b)) return { ok: false };
      const foe = side === w.a ? w.b : w.a;
      const c = canPlay(S, foe, goal, true);
      if (!c.ok) return c;
      S.aiWars = S.aiWars.filter(x => x !== w);
      const G = WAR_GOALS[goal];
      S.infamy += Math.round(G.infamy * 0.5);
      S.nations[side].rel = Math.min(100, S.nations[side].rel + 15);
      S.nations[foe].rel = Math.min(S.nations[foe].rel, -30);
      startWar(S, { id: S.warSeq++, foe, goal, ourAllies: [side], foeAllies: [], theirGoal: aiGoal(S, foe), front: (side === w.a ? w.front : -w.front) * 0.5, joined: side }, 'me');
      return { ok: true };
    },
    propose(S, n, t) {
      const N = S.nations[n];
      if (N.treaties[t] || !known(S, TREATIES[t].unlock)) return { ok: false };
      const inf = influence(S);
      if (inf.used + TREATIES[t].upkeep > inf.cap) return { ok: false, why: '영향력이 부족합니다' };
      const ac = acceptance(S, n, t);
      if (ac.total < 0) { N.rel -= 2; log(S, 'dip', `${NATIONS[n].name}이(가) ${TREATIES[t].name} 제안을 거절했습니다.`, 'warn'); return { ok: false, why: '거절당했습니다' }; }
      signTreaty(S, n, t);
      return { ok: true };
    },
    breakTreaty(S, n, t) {
      const N = S.nations[n];
      if (!N.treaties[t]) return;
      if (t === 'loan') { repayLoan(S, n); }
      delete N.treaties[t];
      N.rel -= 25; S.prestige -= 5;
      log(S, 'dip', `${NATIONS[n].name}과(와)의 ${TREATIES[t].name}을(를) 파기했습니다. (관계 −25, 위신 −5)`, 'bad');
    },
    toggleRenew(S, n, t) { const x = S.nations[n].treaties[t]; if (x) x.renew = !x.renew; },
    toggleImprove(S, n) {
      const N = S.nations[n];
      if (!N.improving) { const inf = influence(S); if (inf.used + 6 > inf.cap) return false; }
      N.improving = !N.improving; return true;
    },
    toggleEmbargo(S, n) {
      const N = S.nations[n];
      N.embargo = !N.embargo;
      if (N.embargo) { N.rel -= 15; log(S, 'dip', `${NATIONS[n].name}에 금수 조치를 내렸습니다.`, 'warn'); }
      else log(S, 'dip', `${NATIONS[n].name}에 대한 금수 조치를 풀었습니다.`, '');
    },
    resolve(S, i) {
      const p = S.pending; if (!p) return;
      const o = p.opts[i];
      FX[o.fx](S);
      log(S, 'event', `${p.title}: ${o.t.replace(/ \(.*\)$/, '')}`, '');
      S.pending = null;
    }
  };
  const M2 = (S, k) => { S._m = S._m || mods(S); return S._m[k] || 0; };
  function trimConsTax(S) {
    S._m = mods(S);
    const slots = M(S, 'consSlots');
    const ks = Object.keys(S.consTax);
    while (ks.length > slots) delete S.consTax[ks.pop()];
  }
  function signTreaty(S, n, t) {
    const N = S.nations[n];
    N.treaties[t] = { since: S.week, until: S.week + TREATIES[t].years * 52, renew: true };
    if (t === 'loan') {
      const amt = N.gdp * 0.02;
      S.treasury += amt; S.loans.push({ n, amount: amt });
      log(S, 'dip', `${NATIONS[n].name}에서 £${fmt(amt)}을(를) 빌렸습니다.`, 'good');
    }
    N.rel = Math.min(100, N.rel + 5);
    log(S, 'dip', `${NATIONS[n].name}과(와) ${TREATIES[t].name}을(를) 맺었습니다.`, 'good');
  }
  function repayLoan(S, n) {
    const i = S.loans.findIndex(l => l.n === n);
    if (i >= 0) { S.treasury -= S.loans[i].amount; log(S, 'dip', `${NATIONS[n].name}에 차관 원금 £${fmt(S.loans[i].amount)}을(를) 갚았습니다.`, ''); S.loans.splice(i, 1); }
  }

  function fmt(x) {
    const a = Math.abs(x), s = x < 0 ? '−' : '';
    if (a >= 1e9) return s + (a / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return s + (a / 1e6).toFixed(2) + 'M';
    if (a >= 1e4) return s + (a / 1e3).toFixed(1) + 'K';
    if (a >= 100) return s + Math.round(a);
    if (a >= 10) return s + a.toFixed(1);
    return s + a.toFixed(2);
  }

  return {
    create, tick, A, spec, canBuild, resUsed, queued, techAvailable, techCost, known, goodOk, buildingOk, lawOk,
    lawSupport, lawChance, influence, attitude, acceptance, foreignPrice, treatyTariffMult, routeConvoy, rankTier,
    nationScore, dateStr, dateOf, year, fmt, mods, constructionPointCost, creditLimit, clamp, isState,
    scaleBonus, cycleLabel, devCost, canDevelop, ownershipValue,
    rateRange, printMax, inflationTarget, firmOf, initFaith, majorFaith, mainFaith, minorityShare, nationE, tradeCap, homeLevel, resLevel, setupNations, rollProfile, profileTargets, regionCat, regionSum, canBuildIn, bestRegion, resUsedIn, focusCost, setupRegions, syncRegions,
    companyOf, coThroughput, companySlots, companyFoundCost, canFound, freeIndustries,
    initWar, canPlay, backNeed, sides, navies, ourPower, foePower, peaceAccept, mediateChance, enemyOf, aiWarOf, warWith, aiRelOf, playAllies
  };
})();
if (typeof module !== 'undefined') module.exports = SIM;
