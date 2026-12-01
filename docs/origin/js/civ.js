'use strict';
/* 기원 — 3단계: 문명 (턴제, 행성 지도)
   부족 하나에서 시작해 지역을 개척·정복·문화 동화·평화 통합하며 행성을 묶는다.
   육지 지역 60% 이상 + 초광속 이론 → 우주로. 어떤 방식으로 넓혔는지(정복·외교·문화·교역·학문)가 은하 시대 이념이 된다. */
const CIV = (() => {
  const GW = 384, GH = 192;            // 지도 격자
  const TERR = {
    ocean: { n: '바다', f: 0, p: 0, g: 0, def: 1, col: [28, 72, 128] },
    marsh: { n: '습지', f: 3, p: 1, g: 0, def: 1.1, col: [74, 130, 98] },
    jungle: { n: '밀림', f: 3, p: 1, g: 0, def: 1.25, col: [46, 120, 58] },
    forest: { n: '숲', f: 2, p: 2, g: 0, def: 1.15, col: [78, 136, 70] },
    grass: { n: '초원', f: 3, p: 1, g: 0.5, def: 1, col: [160, 158, 82] },
    desert: { n: '사막', f: 1, p: 2, g: 1, def: 1, col: [205, 175, 112] },
    tundra: { n: '툰드라', f: 1, p: 2, g: 0.5, def: 1.05, col: [150, 172, 165] },
    alpine: { n: '산악', f: 1, p: 3, g: 0.5, def: 1.4, col: [132, 128, 136] },
  };
  const BLD = {
    farm: { n: '농장', i: '🌾', d: '식량과 인구 한도' },
    work: { n: '공방', i: '⚒', d: '생산' },
    school: { n: '학당', i: '📜', d: '과학' },
    temple: { n: '신전', i: '⛩', d: '문화(이웃 지역 동화)' },
    market: { n: '시장', i: '⚖', d: '금' },
    fort: { n: '요새', i: '🛡', d: '방어 +30%/단계' },
  };
  const ERAS = ['부족', '고대', '중세', '근대', '산업', '원자', '우주'];
  const ERA_COST = [5, 10, 18, 28, 40, 55, 70];
  const ERA_YEARS = [120, 60, 30, 15, 8, 4, 2];
  const TECH = {
    fire: { n: '불 다루기', era: 0, eff: { food: 0.1 }, d: '식량 +10%' },
    stone: { n: '석기', era: 0, eff: { mil: 0.15, prod: 0.1 }, d: '군사력 +15%, 생산 +10%' },
    herding: { n: '목축', era: 0, eff: { food: 0.1 }, d: '식량 +10%' },
    agri: { n: '농경', era: 0, req: ['fire'], eff: { food: 0.2 }, d: '식량 +20%' },
    ritual: { n: '의식', era: 0, eff: { cul: 0.3 }, d: '문화 +30%' },
    bronze: { n: '청동기', era: 1, req: ['stone'], eff: { mil: 0.3 }, d: '군사력 +30%' },
    writing: { n: '문자', era: 1, eff: { sci: 0.25 }, d: '과학 +25%' },
    wheel: { n: '바퀴', era: 1, eff: { prod: 0.15 }, d: '생산 +15%' },
    math: { n: '수학', era: 1, req: ['writing'], eff: { sci: 0.15 }, d: '과학 +15%' },
    currency: { n: '화폐', era: 1, req: ['writing'], eff: { gold: 0.25 }, d: '금 +25%, 교역로 개설' },
    iron: { n: '철기', era: 2, req: ['bronze'], eff: { mil: 0.3 }, d: '군사력 +30%' },
    sailing: { n: '항해술', era: 2, req: ['wheel'], eff: { gold: 0.1 }, d: '바다 건너 지역과 이웃이 됨, 금 +10%' },
    philo: { n: '철학', era: 2, req: ['math'], eff: { cul: 0.25, sci: 0.1 }, d: '문화 +25%, 과학 +10%' },
    masonry: { n: '축성술', era: 2, eff: { def: 0.25 }, d: '방어 +25%' },
    gunpowder: { n: '화약', era: 3, req: ['iron'], eff: { mil: 0.5 }, d: '군사력 +50%' },
    printing: { n: '인쇄술', era: 3, req: ['philo'], eff: { sci: 0.25, cul: 0.15 }, d: '과학 +25%, 문화 +15%' },
    astro: { n: '천문학', era: 3, req: ['sailing', 'math'], eff: { sci: 0.1 }, d: '모든 나라와 접촉, 과학 +10%' },
    banking: { n: '은행', era: 3, req: ['currency'], eff: { gold: 0.3 }, d: '금 +30%' },
    steam: { n: '증기 기관', era: 4, req: ['printing'], eff: { prod: 0.3 }, d: '생산 +30%' },
    rail: { n: '철도', era: 4, req: ['steam'], eff: { prod: 0.2, mil: 0.2 }, d: '생산 +20%, 군사력 +20%' },
    electric: { n: '전기', era: 4, req: ['steam'], eff: { sci: 0.25 }, d: '과학 +25%' },
    nuclear: { n: '핵물리학', era: 5, req: ['electric'], eff: { mil: 0.5, sci: 0.1 }, d: '군사력 +50%, 과학 +10%' },
    computer: { n: '컴퓨터', era: 5, req: ['electric'], eff: { sci: 0.4 }, d: '과학 +40%' },
    rocketry: { n: '로켓 공학', era: 5, req: ['computer'], eff: { prod: 0.1 }, d: '생산 +10%' },
    orbital: { n: '궤도 발사', era: 6, req: ['rocketry'], eff: { cul: 0.2 }, d: '문화 +20%' },
    fusion: { n: '핵융합', era: 6, req: ['nuclear'], eff: { prod: 0.3 }, d: '생산 +30%' },
    ftl: { n: '초광속 이론', era: 6, req: ['orbital', 'fusion'], eff: {}, d: '별 사이를 건널 수 있습니다. 우주 시대의 열쇠' },
  };
  const TECH_IDS = Object.keys(TECH);
  const PERS = { aggr: { n: '호전적', base: -12 }, peace: { n: '온건한', base: 12 }, trade: { n: '상업적', base: 16 }, faith: { n: '신앙심 깊은', base: 0 } };
  const NAT_FORMS = ['왕국', '부족 연합', '도시 국가', '제국', '공화국', '연맹'];

  let C = null, sel = null, tab = 'region', mapImg = null, mapDirty = true, grid = null, raf = 0;

  /* ── 값 잡음 ── */
  function noise2(seed) {
    const r = mkRng(seed), P = new Float32Array(256 * 256);
    for (let i = 0; i < P.length; i++) P[i] = r();
    const at = (x, y) => P[((y & 255) << 8) | (x & 255)];
    const sm = t => t * t * (3 - 2 * t);
    const n = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi); return lerp(lerp(at(xi, yi), at(xi + 1, yi), xf), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), xf), yf); };
    return (x, y) => n(x, y) * 0.55 + n(x * 2.1, y * 2.1) * 0.3 + n(x * 4.3, y * 4.3) * 0.15;
  }

  /* ── 행성 만들기 ── */
  function gen() {
    const lin = O.G.lin, seed = Math.floor(Math.random() * 1e9), r = mkRng(seed);
    const seeds = [];
    const cols = 8, rows = 4;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) seeds.push({ x: (i + 0.15 + r() * 0.7) / cols * GW, y: (j + 0.15 + r() * 0.7) / rows * GH });
    const nz = noise2(seed + 1), wz = noise2(seed + 2);
    // 격자 → 지역 (가장자리 비틀기)
    const g = new Int16Array(GW * GH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const wx = x + (wz(x / 40, y / 40) - 0.5) * 34, wy = y + (wz(x / 40 + 9, y / 40 + 9) - 0.5) * 34;
      let best = 0, bd = 1e9;
      for (let k = 0; k < seeds.length; k++) {
        let dx = Math.abs(seeds[k].x - wx); dx = Math.min(dx, GW - dx);
        const d = dx * dx + (seeds[k].y - wy) ** 2;
        if (d < bd) { bd = d; best = k; }
      }
      g[y * GW + x] = best;
    }
    // 이웃
    const adj = seeds.map(() => new Set());
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const a = g[y * GW + x], b = g[y * GW + (x + 1) % GW], c = y < GH - 1 ? g[(y + 1) * GW + x] : a;
      if (a !== b) { adj[a].add(b); adj[b].add(a); }
      if (a !== c) { adj[a].add(c); adj[c].add(a); }
    }
    // 지형
    const regs = seeds.map((s, i) => ({ id: i, cx: s.x, cy: s.y, e: nz(s.x / 60, s.y / 60) + r() * 0.15, adj: [...adj[i]], owner: -1, pop: 1, b: {}, infl: 0, name: mkName(r, 2, 2) }));
    const sorted = regs.slice().sort((a, b) => a.e - b.e);
    sorted.forEach((reg, i) => { reg.t = i < Math.round(regs.length * 0.34) ? 'ocean' : null; });
    for (const reg of regs) if (!reg.t) {
      const lat = Math.abs(reg.cy / GH - 0.5) * 2;
      const pool = lat > 0.72 ? ['tundra', 'tundra', 'alpine', 'forest'] : lat > 0.4 ? ['forest', 'grass', 'alpine', 'marsh', 'tundra'] : ['jungle', 'grass', 'desert', 'marsh', 'jungle', 'desert'];
      reg.t = reg.e > 0.62 ? 'alpine' : pick(pool, r);
    }
    for (const reg of regs) reg.coast = reg.t !== 'ocean' && reg.adj.some(a => regs[a].t === 'ocean');
    const land = regs.filter(x => x.t !== 'ocean');
    // 시작 지역
    const want = { shallow: 'marsh', deep: 'marsh' }[lin.homeBiome] || lin.homeBiome || 'forest';
    let start = land.filter(x => x.t === want && x.adj.filter(a => regs[a].t !== 'ocean').length >= 2)[0] || land.sort((a, b) => b.adj.length - a.adj.length)[0];
    start.t = TERR[want] ? want : start.t;
    start.owner = 0; start.pop = 2; start.name = lin.name;
    // 다른 나라: 시작 지역에서 먼 땅부터
    const hop = bfs(regs, start.id, true);
    const far = land.filter(x => x !== start).sort((a, b) => (hop[b.id] || 99) - (hop[a.id] || 99));
    const nations = [];
    const used = new Set([start.id]);
    const hues = shuffle([10, 40, 70, 120, 190, 230, 270, 310].filter(h => Math.abs(((h - lin.hue + 540) % 360) - 180) > 30), r);
    for (const reg of far) {
      if (nations.length >= 5) break;
      if (reg.adj.some(a => used.has(a)) || (hop[reg.id] || 99) < 2) continue;
      const id = nations.length + 1;
      const nm = mkName(r, 2, 2);
      nations.push({ id, name: nm + ' ' + pick(NAT_FORMS, r), short: nm, hue: hues[id % hues.length], pers: pick(Object.keys(PERS), r), rel: 0, war: false, ally: 0, trade: false, truce: 0, wt: 0, alive: true, army: 4, gold: 10, tl: 0, tp: 0, gift: 0, met: false });
      reg.owner = id; reg.pop = 2; used.add(reg.id);
    }
    for (const n of nations) n.rel = PERS[n.pers].base;
    return {
      seed, turn: 1, year: 1, regions: regs, nations, grid: Array.from(g),
      me: { gold: 12, prod: 6, army: 4, sci: 0, cul: 0, cur: 'fire', techs: [] },
      cnt: { conquest: 0, diplo: 0, culture: 0, trade: 0, science: 0 },
      log: [], stats: { lastIncome: null },
    };
  }
  function bfs(regs, from, landOnly) {
    const d = {}; d[from] = 0; const q = [from];
    while (q.length) { const a = q.shift(); for (const b of regs[a].adj) if (d[b] == null && (!landOnly || regs[b].t !== 'ocean')) { d[b] = d[a] + 1; q.push(b); } }
    return d;
  }

  /* ── 계산 ── */
  const hasT = id => C.me.techs.includes(id);
  const era = () => C.me.techs.reduce((m, t) => Math.max(m, TECH[t].era), 0);
  function mod(k) { let m = 0; for (const t of C.me.techs) m += TECH[t].eff[k] || 0; return m; }
  const mil = () => { let m = 1; for (const t of C.me.techs) m *= 1 + (TECH[t].eff.mil || 0); if (O.G.lin.diet === 'carn') m *= 1.1; return m; };
  const natMil = n => 1 + 0.16 * n.tl + 0.02 * n.tl * n.tl;
  const mine = () => C.regions.filter(r => r.owner === 0);
  const landCount = () => C.regions.filter(r => r.t !== 'ocean').length;
  function neighbors(reg) {
    const s = new Set(reg.adj.filter(a => C.regions[a].t !== 'ocean'));
    if (hasT('sailing') && reg.coast) for (const o of reg.adj) if (C.regions[o].t === 'ocean') for (const b of C.regions[o].adj) if (b !== reg.id && C.regions[b].t !== 'ocean') s.add(b);
    return [...s];
  }
  function frontier() { const s = new Set(); for (const r of mine()) for (const n of neighbors(r)) if (C.regions[n].owner !== 0) s.add(n); return s; }
  function out(reg) {
    const T0 = TERR[reg.t], b = reg.b, L = k => b[k] || 0;
    const f = (T0.f + L('farm') * 1.5) * (1 + mod('food') + (O.G.lin.diet === 'herb' ? 0.1 : 0));
    return {
      food: f,
      cap: 2 + f * 1.3,
      prod: (T0.p + L('work') * 1.6 + reg.pop * 0.35) * (1 + mod('prod')),
      sci: (L('school') * 1.6 + reg.pop * 0.3) * (1 + mod('sci')),
      cul: (L('temple') * 1.6 + reg.pop * 0.06) * (1 + mod('cul')),
      gold: (L('market') * 1.6 + reg.pop * 0.18 + T0.g) * (1 + mod('gold')),
    };
  }
  function totals() {
    const t = { prod: 0, sci: 0, cul: 0, gold: 0, food: 0, pop: 0 };
    for (const r of mine()) { const o = out(r); t.prod += o.prod; t.sci += o.sci; t.cul += o.cul; t.gold += o.gold; t.food += o.food; t.pop += r.pop; }
    const tr = C.nations.filter(n => n.alive && n.trade);
    t.trade = tr.reduce((s, n) => s + 2 + 0.6 * natRegions(n).length, 0) * (1 + mod('gold'));
    t.gold += t.trade;
    t.upkeep = C.me.army * 0.15;
    return t;
  }
  const natRegions = n => C.regions.filter(r => r.owner === n.id);
  const techCost = id => ERA_COST[TECH[id].era];
  const bldCost = (reg, k) => 5 + (reg.b[k] || 0) * 6;
  const bldMax = () => era() + 1;
  const settleCost = () => ({ gold: Math.round(8 + 3 * Math.pow(mine().length, 0.85)), prod: 4 });
  const power = n => n ? natRegions(n).length * 2 + n.army * natMil(n) / 4 + n.tl : mine().length * 2 + C.me.army * mil() / 4 + C.me.techs.length;
  function known(n) {
    if (n.met) return true;
    if (hasT('astro')) return (n.met = true);
    const f = frontier();
    for (const id of f) if (C.regions[id].owner === n.id) return (n.met = true);
    return false;
  }
  function defense(reg) {
    const T0 = TERR[reg.t], fort = reg.b.fort || 0;
    if (reg.owner === 0) return (C.me.army * 0.45 + reg.pop * 0.6) * (1 + fort * 0.3 + mod('def')) * T0.def * mil();
    const n = C.nations[reg.owner - 1];
    return (n.army * 0.5 / Math.sqrt(Math.max(1, natRegions(n).length)) * 1.6 + reg.pop * 0.6) * (1 + fort * 0.3) * T0.def * natMil(n);
  }
  function attackOdds(reg) {
    const A = C.me.army * mil(), D = defense(reg);
    return { A, D, p: A * A / (A * A + D * D + 1e-9) };
  }

  /* ── 한 턴 ── */
  function nextTurn() {
    const t = totals(), me = C.me;
    me.prod += t.prod; me.gold += t.gold - t.upkeep; me.sci += t.sci; me.cul += t.cul;
    C.cnt.trade += t.trade * 0.6;
    if (me.gold < 0) { const lost = Math.ceil(me.army * 0.1); me.army -= lost; me.gold = 0; say(`금이 모자라 군대 ${lost}이(가) 흩어졌습니다.`, 'bad'); }
    // 인구
    for (const r of C.regions) if (r.t !== 'ocean' && r.owner >= 0) { const o = out(r); r.pop += (o.cap - r.pop) * 0.18; r.pop = Math.max(0.5, r.pop); }
    // 연구
    if (me.cur) {
      const c = techCost(me.cur);
      if (me.sci >= c) {
        me.sci -= c; me.techs.push(me.cur);
        say(`기술 <b>${TECH[me.cur].n}</b>을(를) 얻었습니다.`, 'good');
        if (TECH[me.cur].era > era() - 1) C.cnt.science += 1;
        if (me.cur === 'astro') for (const n of C.nations) n.met = true;
        const prev = me.cur; me.cur = null;
        const av = available(); if (av.length) me.cur = av.sort((a, b) => techCost(a) - techCost(b))[0];
        if (prev === 'ftl') UI.toast('초광속 이론 완성! 행성의 60%를 묶으면 우주로 나갈 수 있습니다', 'good');
      }
    }
    // 문화 동화
    const fr = [...frontier()].filter(id => C.regions[id].owner > 0);
    if (fr.length && t.cul > 0) {
      const each = t.cul * 1.2 / Math.sqrt(fr.length);
      for (const id of fr) {
        const reg = C.regions[id], n = C.nations[reg.owner - 1];
        if (n.war) continue;
        reg.infl += each;
        const need = 22 + reg.pop * 7 + (reg.b.temple || 0) * 10 + n.tl * 3;
        if (reg.infl >= need) {
          take(reg, 'culture');
          say(`<b>${reg.name}</b>(${esc(n.short)})이(가) 우리 문화에 동화되어 합류했습니다.`, 'good');
        }
      }
    }
    // 다른 나라
    for (const n of C.nations) if (n.alive) aiTurn(n);
    aiVsAi();
    // 시간
    C.turn++; C.year += ERA_YEARS[era()];
    for (const n of C.nations) { if (n.truce > 0) n.truce--; if (n.war) n.wt++; n.gift *= 0.85; }
    if (Math.random() < 0.12 && C.turn > 4) randomEvent();
    C.stats.lastIncome = t;
    mapDirty = true;
    render();
  }
  function take(reg, how) {
    const prev = reg.owner;
    reg.owner = 0; reg.infl = 0;
    if (how) C.cnt[how] += how === 'conquest' ? 1 : how === 'culture' ? 1 : 0;
    if (prev > 0) {
      const n = C.nations[prev - 1];
      if (!natRegions(n).length) { n.alive = false; n.war = false; say(`<b>${esc(n.name)}</b>이(가) 역사 속으로 사라졌습니다.`, 'ev'); }
    }
    mapDirty = true;
  }
  function aiTurn(n) {
    const regs = natRegions(n);
    if (!regs.length) { n.alive = false; return; }
    const k = regs.length, ag = n.pers === 'aggr' ? 1.5 : 1;
    for (const r of regs) { r.pop = Math.max(0.5, r.pop); if (Math.random() < 0.06 * (C.turn > 10 ? 1 : 0.5)) { const ks = Object.keys(BLD); const b = pick(ks); if ((r.b[b] || 0) < n.tl / 3 + 1) r.b[b] = (r.b[b] || 0) + 1; } }
    n.army = Math.min(n.army + 0.45 * k * ag, 5 + 7 * k * ag);
    n.gold += k * 1.2;
    n.tp += 0.75 + k * 0.62 * (n.pers === 'peace' ? 1.15 : 1);
    const nextC = ERA_COST[Math.min(6, Math.floor(n.tl / 4.3))];
    if (n.tp >= nextC) { n.tp -= nextC; n.tl++; }
    // 개척
    if (C.turn > 2 && Math.random() < 0.22) {
      const free = [];
      for (const r of regs) for (const a of r.adj) if (C.regions[a].owner === -1 && C.regions[a].t !== 'ocean') free.push(a);
      if (free.length) { const reg = C.regions[pick(free)]; reg.owner = n.id; reg.pop = 1; mapDirty = true; }
    }
    // 관계
    const border = C.regions.filter(r => r.owner === 0 && r.adj.some(a => C.regions[a].owner === n.id)).length;
    let tgt = PERS[n.pers].base - Math.min(20, border * 3) + (n.trade ? 15 : 0) + (n.ally ? 25 : 0) + n.gift - C.cnt.conquest * 2 + (O.G.lin.ethosHint === 'concord' ? 5 : 0);
    if (n.war) tgt -= 50;
    n.rel += (tgt - n.rel) * 0.3;
    if (!known(n)) return;
    if (n.war) {
      // 공격
      const targets = C.regions.filter(r => r.owner === 0 && neighbors(r).some(a => C.regions[a].owner === n.id));
      if (targets.length && Math.random() < 0.55) {
        const reg = targets.sort((a, b) => defense(a) - defense(b))[0];
        const A = n.army * 0.55 * natMil(n), D = defense(reg);
        const p = A * A / (A * A + D * D + 1e-9);
        if (Math.random() < p) {
          reg.owner = n.id; reg.pop *= 0.8; mapDirty = true;
          n.army -= n.army * 0.2 * D / (A + D);
          C.me.army -= C.me.army * 0.15;
          say(`<b>${esc(n.short)}</b>이(가) <b>${reg.name}</b>을(를) 빼앗았습니다!`, 'bad');
          if (!mine().length) gameOver();
        } else {
          n.army -= n.army * 0.35 * D / (A + D);
          C.me.army -= C.me.army * 0.1 * A / (A + D);
          say(`<b>${reg.name}</b>에서 ${esc(n.short)}의 공격을 막아 냈습니다.`, 'good');
        }
      }
      // 평화 제안
      if (n.wt >= 6 && (n.army < C.me.army * mil() / natMil(n) * 0.7 || Math.random() < 0.08)) {
        n.war = false; n.truce = 6; n.wt = 0;
        say(`<b>${esc(n.short)}</b>이(가) 강화를 맺자고 해 와 전쟁이 끝났습니다.`, 'ev');
      }
    } else if (!n.ally && n.truce <= 0) {
      const strong = n.army * natMil(n) > C.me.army * mil() * 1.35;
      const want = n.pers === 'aggr' ? -5 : n.pers === 'faith' ? -25 : -45;
      if (strong && n.rel < want && C.turn > 6 && Math.random() < 0.25) {
        n.war = true; n.wt = 0; n.trade = false;
        say(`<b>${esc(n.name)}</b>이(가) 우리에게 전쟁을 선포했습니다!`, 'bad');
        UI.modal(`<h2>⚔ 전쟁 선포</h2><div class="mbody"><p><b>${esc(n.name)}</b>이(가) 우리 땅을 노리고 쳐들어옵니다. 군대를 늘리고 요새를 지어 막아 내세요.</p></div><div class="mbtns"><button class="btn primary" data-a="ui.close">대비한다</button></div>`);
      }
    }
  }
  function aiVsAi() {
    for (const n of C.nations) {
      if (!n.alive || n.pers !== 'aggr' || Math.random() > 0.12) continue;
      const regs = natRegions(n), cand = [];
      for (const r of regs) for (const a of r.adj) { const o = C.regions[a].owner; if (o > 0 && o !== n.id) cand.push(a); }
      if (!cand.length) continue;
      const reg = C.regions[pick(cand)], m = C.nations[reg.owner - 1];
      if (n.army * natMil(n) > m.army * natMil(m) * 1.1) {
        reg.owner = n.id; n.army *= 0.8; m.army *= 0.75; mapDirty = true;
        if (!natRegions(m).length) { m.alive = false; say(`<b>${esc(m.name)}</b>이(가) ${esc(n.short)}에게 멸망했습니다.`, 'ev'); }
        else if (n.met && m.met) say(`${esc(n.short)}이(가) ${esc(m.short)}의 ${reg.name}을(를) 차지했습니다.`, 'dim');
      }
    }
  }
  function randomEvent() {
    const me = C.me, regs = mine();
    const evs = [
      ['황금기', '예술과 학문이 꽃핍니다. 과학과 문화가 크게 쌓였습니다.', () => { me.sci += 6 + C.turn * 0.4; me.cul += 5; }],
      ['풍년', '들판이 넘칩니다. 모든 지역의 인구가 늘었습니다.', () => regs.forEach(r => r.pop += 0.6)],
      ['역병', '병이 돌아 인구가 줄었습니다.', () => regs.forEach(r => r.pop *= 0.82)],
      ['위대한 학자', '한 학자가 세상의 이치를 꿰뚫었습니다. 현재 연구가 크게 앞당겨졌습니다.', () => { me.sci += me.cur ? techCost(me.cur) * 0.5 : 5; }],
      ['금광 발견', '산에서 금맥이 나왔습니다. 금 +25', () => { me.gold += 25; }],
      ['반란', '변방이 들끓어 군대 일부가 진압에 나섰습니다.', () => { me.army *= 0.85; }],
      ['명장의 등장', '이름난 장수가 군을 조련했습니다. 군대 +6', () => { me.army += 6; }],
    ];
    const [n, d, f] = pick(evs);
    f(); say(`<b>${n}</b> — ${d}`, 'ev');
    UI.toast(`<b>${n}</b> — ${d}`, 'ev');
  }
  function gameOver() {
    UI.modal(`<h2>문명의 몰락</h2><div class="mbody"><p>마지막 땅마저 잃었습니다. 살아남은 이들이 다시 모여 처음부터 일어섭니다.</p></div><div class="mbtns"><button class="btn primary" data-a="v.restart">다시 일어선다</button></div>`, { noX: true, cls: 'lock' });
  }
  const available = () => TECH_IDS.filter(id => !hasT(id) && (TECH[id].req || []).every(hasT) && TECH[id].era <= era() + 1);
  function say(m, cls = '') { C.log.unshift({ t: C.turn, m, cls }); C.log.length = Math.min(C.log.length, 60); }

  /* ── 지도 그리기 ── */
  function buildMap() {
    const cvs = document.createElement('canvas'); cvs.width = GW; cvs.height = GH;
    const g = cvs.getContext('2d'), im = g.createImageData(GW, GH), d = im.data;
    const nz = noise2(C.seed + 5);
    const ownCol = o => o === 0 ? hsl(O.G.lin.hue, 75, 60) : o > 0 ? hsl(C.nations[o - 1].hue, 60, 55) : null;
    const cols = C.regions.map(r => ownCol(r.owner));
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const i = y * GW + x, id = grid[i], reg = C.regions[id], T0 = TERR[reg.t];
      const sh = 0.82 + nz(x / 14, y / 14) * 0.36;
      let [r, gg, b] = T0.col.map(c => c * sh);
      const oc = cols[id];
      if (oc && reg.t !== 'ocean') { r = r * 0.68 + oc[0] * 0.32; gg = gg * 0.68 + oc[1] * 0.32; b = b * 0.68 + oc[2] * 0.32; }
      const R = grid[y * GW + (x + 1) % GW], D = y < GH - 1 ? grid[i + GW] : id;
      if (R !== id || D !== id) {
        const other = R !== id ? R : D;
        const ownEdge = C.regions[other].owner !== reg.owner && (reg.owner >= 0 || C.regions[other].owner >= 0) && reg.t !== 'ocean' && C.regions[other].t !== 'ocean';
        if (ownEdge) { const c = oc || cols[other]; r = c[0]; gg = c[1]; b = c[2]; }
        else if (reg.t !== 'ocean' || C.regions[other].t !== 'ocean') { r *= 0.62; gg *= 0.62; b *= 0.62; }
      }
      d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    mapImg = cvs; mapDirty = false;
  }
  function hsl(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [f(0) * 255, f(8) * 255, f(4) * 255];
  }
  function drawMap(t) {
    const cv = $('#cmap'); if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mapDirty || !mapImg) buildMap();
    g.imageSmoothingEnabled = false;
    g.drawImage(mapImg, 0, 0, w, h);
    const sx = w / GW, sy = h / GH;
    const fr = frontier();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const r of C.regions) {
      if (r.t === 'ocean') continue;
      const x = r.cx * sx, y = r.cy * sy;
      if (r.owner >= 0) {
        const size = 2.5 + Math.sqrt(r.pop) * 2.2;
        g.fillStyle = r.owner === 0 ? '#fff' : 'rgba(255,255,255,.75)';
        g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(x, y, size, 0, 6.28); g.fill(); g.stroke();
        if (r.b.fort) { g.strokeStyle = '#ffd36a'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, size + 3, 0, 6.28); g.stroke(); }
      }
      if (w > 520) {
        g.font = `${r.owner === 0 ? 600 : 500} ${Math.max(9, Math.min(12, w / 70))}px "IBM Plex Sans KR",sans-serif`;
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(r.name, x + 1, y + 13);
        g.fillStyle = r.owner === 0 ? '#fff' : '#e8e8e8'; g.fillText(r.name, x, y + 12);
      }
      if (fr.has(r.id) && r.owner > 0 && C.nations[r.owner - 1].war) { g.fillStyle = '#ff5a5a'; g.font = '13px sans-serif'; g.fillText('⚔', x + 12, y - 8); }
      if (r.owner > 0 && r.infl > 0) {
        const n = C.nations[r.owner - 1], need = 22 + r.pop * 7 + (r.b.temple || 0) * 10 + n.tl * 3;
        g.strokeStyle = '#c9a2ff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, -Math.PI / 2, -Math.PI / 2 + 6.28 * Math.min(1, r.infl / need)); g.stroke();
      }
    }
    if (sel != null) {
      const r = C.regions[sel], x = r.cx * sx, y = r.cy * sy;
      g.strokeStyle = `rgba(255,230,120,${0.6 + 0.4 * Math.sin(t / 200)})`; g.lineWidth = 2.5;
      g.beginPath(); g.arc(x, y, 16, 0, 6.28); g.stroke();
    }
  }
  function loop(t) { raf = requestAnimationFrame(loop); drawMap(t); }

  /* ── 패널 ── */
  function regionPanel() {
    if (sel == null) return '<p class="dim">지도에서 지역을 누르세요.</p>';
    const r = C.regions[sel], T0 = TERR[r.t];
    if (r.t === 'ocean') return `<h3>바다</h3><p class="dim">${hasT('sailing') ? '항해술로 바다 건너 해안 지역들이 이웃이 되었습니다.' : '항해술을 익히면 바다 건너 해안과 이웃이 됩니다.'}</p>`;
    const o = out(r), fr = frontier();
    const head = `<h3>${esc(r.name)} <span class="dim small">${T0.n}</span></h3>
      <p class="small">인구 <b>${r.pop.toFixed(1)}</b>/${o.cap.toFixed(1)} · 🌾${o.food.toFixed(1)} ⚒${o.prod.toFixed(1)} 📜${o.sci.toFixed(1)} ✦${o.cul.toFixed(1)} 💰${o.gold.toFixed(1)} · 방어 ×${T0.def}</p>`;
    if (r.owner === 0) {
      const mx = bldMax();
      return head + `<div class="bgrid">${Object.entries(BLD).map(([k, b]) => {
        const l = r.b[k] || 0, c = bldCost(r, k), ok = l < mx && C.me.prod >= c;
        return `<div class="bcell"><div><b>${b.i} ${b.n}</b> <span class="pips">${l}/${mx}</span></div><div class="dim small">${b.d}</div>
          <button class="btn small ${ok ? 'primary' : ''}" data-a="v.build" data-v="${k}" ${ok ? '' : 'disabled'}>${l >= mx ? '최대' : '⚒ ' + c}</button></div>`;
      }).join('')}</div>`;
    }
    if (r.owner === -1) {
      if (!fr.has(r.id)) return head + '<p class="dim">우리 땅과 맞닿은 곳만 개척할 수 있습니다.</p>';
      const c = settleCost(), ok = C.me.gold >= c.gold && C.me.prod >= c.prod;
      return head + `<p>아무도 살지 않는 땅입니다.</p><button class="btn primary" data-a="v.settle" ${ok ? '' : 'disabled'}>개척하기 (💰${c.gold} ⚒${c.prod})</button>`;
    }
    const n = C.nations[r.owner - 1];
    if (!known(n)) return head + '<p class="dim">아직 만나지 못한 문명의 땅입니다.</p>';
    const need = 22 + r.pop * 7 + (r.b.temple || 0) * 10 + n.tl * 3;
    let act = '';
    if (fr.has(r.id)) {
      if (n.war) {
        const od = attackOdds(r);
        act = `<p>우리 군세 <b>${fmt(od.A)}</b> vs 방어 <b>${fmt(od.D)}</b> · 승산 <b class="${od.p > 0.6 ? 'good' : od.p < 0.35 ? 'bad' : 'warn'}">${pct(od.p)}</b></p>
          <button class="btn danger" data-a="v.attack" ${C.me.army >= 1 ? '' : 'disabled'}>공격</button>`;
      } else act = `<p class="dim small">문화 영향 ${fmt(r.infl)}/${fmt(need)} · 전쟁 중이 아니면 문화로 동화할 수 있습니다.</p><button class="btn" data-a="v.nation" data-v="${n.id}">${esc(n.short)}와(과) 외교</button>`;
    } else act = '<p class="dim small">우리 땅과 맞닿아 있지 않습니다.</p>';
    return head + `<p><span class="sw" style="--h:${n.hue}"></span><b>${esc(n.name)}</b>의 땅 ${n.war ? '<span class="bad">(전쟁 중)</span>' : ''}</p>` + act;
  }
  function techPanel() {
    const av = available();
    const cur = C.me.cur;
    return `<p class="small">시대 <b>${ERAS[era()]}</b> · 과학 ${fmt(C.me.sci, 1)}${cur ? ` / ${techCost(cur)} (${TECH[cur].n})` : ''}</p>
      <div class="tlist">${TECH_IDS.map(id => {
      const t = TECH[id], own = hasT(id), can = av.includes(id);
      return `<button class="titem ${own ? 'own' : can ? '' : 'lock'} ${cur === id ? 'cur' : ''}" data-a="v.tech" data-v="${id}" ${can ? '' : 'disabled'}>
          <span class="te">${ERAS[t.era]}</span><b>${t.n}</b><span class="dim small">${t.d}</span><span class="tc">${own ? '✔' : techCost(id)}</span></button>`;
    }).join('')}</div>`;
  }
  function diploPanel() {
    const rows = C.nations.map(n => {
      if (!known(n)) return `<div class="nrow dim">? 미지의 문명${n.alive ? '' : ' (멸망)'}</div>`;
      if (!n.alive) return `<div class="nrow dim"><s>${esc(n.name)}</s> 멸망</div>`;
      return `<button class="nrow" data-a="v.nation" data-v="${n.id}"><span class="sw" style="--h:${n.hue}"></span><b>${esc(n.name)}</b>
        <span class="small">${PERS[n.pers].n} · 땅 ${natRegions(n).length} · 관계 <b class="${n.rel >= 30 ? 'good' : n.rel < -20 ? 'bad' : ''}">${Math.round(n.rel)}</b>
        ${n.war ? '<span class="bad">⚔ 전쟁</span>' : ''}${n.ally ? '<span class="good">동맹</span>' : ''}${n.trade ? '<span class="gold">교역</span>' : ''}</span></button>`;
    }).join('');
    return `<p class="small dim">우리 국력 ${fmt(power())} — 땅 ${mine().length}, 군대 ${fmt(C.me.army)}×${mil().toFixed(2)}, 기술 ${C.me.techs.length}</p>${rows}`;
  }
  function nationDialog(id) {
    const n = C.nations[id - 1]; if (!n || !n.alive) return;
    const me = C.me, myP = power(), thP = power(n);
    const giftOk = me.gold >= 15;
    const tradeOk = !n.war && !n.trade && n.rel >= 10 && hasT('currency');
    const allyOk = !n.war && !n.ally && n.rel >= 45;
    const uniOk = n.ally >= 4 && n.rel >= 75 && myP >= thP * 1.5;
    const peaceP = n.war ? clamp((me.army * mil() / Math.max(1, n.army * natMil(n)) - 0.6) + n.wt * 0.06, 0, 0.95) : 0;
    UI.modal(`<h2><span class="sw" style="--h:${n.hue}"></span>${esc(n.name)}</h2><div class="mbody">
      <p>${PERS[n.pers].n} 문명 · 땅 ${natRegions(n).length} · 군대 ${fmt(n.army)} · 기술 수준 ${n.tl} · 국력 ${fmt(thP)} (우리 ${fmt(myP)})</p>
      <p>관계 <b>${Math.round(n.rel)}</b> ${n.ally ? `· 동맹 ${n.ally}턴째` : ''} ${n.trade ? '· 교역 중' : ''} ${n.war ? `· <span class="bad">전쟁 ${n.wt}턴째</span>` : ''} ${n.truce ? `· 휴전 ${n.truce}턴` : ''}</p>
      <div class="dbtns">
        <button class="btn" data-a="v.d" data-v="gift:${id}" ${giftOk ? '' : 'disabled'}>선물 보내기 <span class="dim">(💰15 → 관계 +12)</span></button>
        ${n.trade ? `<button class="btn" data-a="v.d" data-v="untrade:${id}">교역 중단</button>` : `<button class="btn" data-a="v.d" data-v="trade:${id}" ${tradeOk ? '' : 'disabled'}>교역로 개설 <span class="dim">(관계 10↑, 화폐 필요)</span></button>`}
        ${n.ally ? '' : `<button class="btn" data-a="v.d" data-v="ally:${id}" ${allyOk ? '' : 'disabled'}>동맹 <span class="dim">(관계 45↑)</span></button>`}
        <button class="btn primary" data-a="v.d" data-v="unify:${id}" ${uniOk ? '' : 'disabled'}>평화 통합 <span class="dim">(동맹 4턴↑, 관계 75↑, 국력 1.5배↑)</span></button>
        ${n.war ? `<button class="btn" data-a="v.d" data-v="peace:${id}">강화 제안 <span class="dim">(수락 가능성 ${pct(peaceP)})</span></button>`
        : `<button class="btn danger" data-a="v.d" data-v="war:${id}" ${n.truce > 0 || n.ally ? 'disabled' : ''}>선전 포고</button>`}
      </div></div>`);
  }
  function html() {
    const t = totals(), me = C.me, land = landCount(), myL = mine().length;
    const canGo = hasT('ftl') && myL / land >= 0.6;
    const tabs = [['region', '지역'], ['tech', '기술'], ['diplo', '외교'], ['log', '기록']];
    let body = tab === 'region' ? regionPanel() : tab === 'tech' ? techPanel() : tab === 'diplo' ? diploPanel()
      : `<div class="clog">${C.log.map(l => `<p class="${l.cls}"><span class="dim">${l.t}</span> ${l.m}</p>`).join('')}</div>`;
    return `<header class="chead">
        <div class="ct"><b>${esc(O.G.lin.name)} 문명</b><span class="dim">${ERAS[era()]} 시대 · 문명력 ${C.year.toLocaleString('ko-KR')}년 · ${C.turn}턴</span></div>
        <div class="cres">
          <span title="생산">⚒ <b>${fmt(me.prod)}</b><i>+${t.prod.toFixed(1)}</i></span>
          <span title="금">💰 <b>${fmt(me.gold)}</b><i>${sfmt(t.gold - t.upkeep)}</i></span>
          <span title="과학">📜 <b>${fmt(me.sci)}</b><i>+${t.sci.toFixed(1)}</i></span>
          <span title="문화">✦ <i>+${t.cul.toFixed(1)}</i></span>
          <span title="군대">⚔ <b>${fmt(me.army)}</b><i>×${mil().toFixed(2)}</i></span>
          <span title="영토">🗺 <b>${myL}</b>/${land}</span>
        </div>
        <div class="cb">${canGo ? '<button class="btn primary glow" data-a="v.space">우주로 ▶</button>' : ''}<button class="btn primary" data-a="v.next">다음 턴 ▶</button><button class="btn icon" data-a="ui.menu" aria-label="메뉴">☰</button></div>
      </header>
      <div class="cbody">
        <div class="cmapw"><canvas id="cmap"></canvas>
          <div class="cgoal small">목표: 육지 60% (${myL}/${Math.ceil(land * 0.6)}) ${hasT('ftl') ? '✔' : '+ 초광속 이론'}</div></div>
        <aside class="cside">
          <div class="army"><span>군대 늘리기</span>
            <button class="btn small" data-a="v.army" data-v="5" ${me.prod >= 10 ? '' : 'disabled'}>+5 (⚒10)</button>
            <button class="btn small" data-a="v.army" data-v="20" ${me.prod >= 36 ? '' : 'disabled'}>+20 (⚒36)</button></div>
          <nav class="tabs">${tabs.map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-a="v.tab" data-v="${k}">${n}</button>`).join('')}</nav>
          <div class="cpanel">${body}</div>
        </aside>
      </div>`;
  }
  function render() { patch($('#civ'), html()); }

  function finish() {
    const lin = O.G.lin, cnt = C.cnt;
    const score = { martial: cnt.conquest * 10, concord: cnt.diplo * 10, devotion: cnt.culture * 10 + sumB('temple') * 2, mercantile: cnt.trade / 8 + sumB('market') * 2, inquiry: cnt.science * 4 + sumB('school') * 2 };
    const ord = Object.keys(score).sort((a, b) => score[b] - score[a]);
    lin.ethos = [ord[0], ord[1]];
    lin.unify = ord[0];
    lin.civTech = C.me.techs.length;
    lin.civFull = mine().length / landCount();
    const how = { martial: '정복 전쟁', concord: '외교와 평화 통합', devotion: '문화와 신앙의 동화', mercantile: '교역망', inquiry: '학문과 기술' }[ord[0]];
    const gains = SD.lineageTraits(lin).filter(x => x.src === 'civ').map(x => `<b>${x.n}</b> — ${x.d}`);
    O.complete('civ', {
      title: '행성의 통일',
      text: `${C.turn}턴(문명력 ${C.year.toLocaleString('ko-KR')}년)에 걸쳐 ${esc(lin.name)}은(는) 행성 육지의 ${pct(lin.civFull)}를 하나로 묶었다. 정복한 땅 ${cnt.conquest}곳, 평화롭게 합친 땅 ${cnt.diplo}곳, 문화로 동화한 땅 ${cnt.culture}곳. 무엇보다 <b>${how}</b>이(가) 이 문명을 만들었다. 초광속 이론을 손에 넣은 그들은 이제 별들을 바라본다.`,
      gains,
    });
  }
  const sumB = k => mine().reduce((s, r) => s + (r.b[k] || 0), 0);

  /* ── 지도 입력 ── */
  function bindMap() {
    const cv = $('#cmap'); if (!cv || cv._b) return; cv._b = 1;
    cv.addEventListener('click', e => {
      const r = cv.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * GW), y = Math.floor((e.clientY - r.top) / r.height * GH);
      if (x < 0 || y < 0 || x >= GW || y >= GH) return;
      sel = grid[y * GW + x]; tab = 'region'; render();
    });
  }

  return {
    TECH,
    enter() {
      if (!O.G.civ) O.G.civ = gen();
      C = O.G.civ; grid = Int16Array.from(C.grid); mapDirty = true; sel = C.regions.find(r => r.owner === 0)?.id ?? null; tab = 'region';
      $('#app').innerHTML = '<div class="stage civ" id="civ"></div>';
      render(); bindMap();
      raf = requestAnimationFrame(loop);
      if (C.turn === 1 && !C.intro) {
        C.intro = 1;
        UI.modal(`<h2>문명</h2><div class="mbody"><p>${esc(O.G.lin.name)}의 첫 부족이 모닥불 곁에 모였습니다.</p>
          <ul><li>지역을 눌러 <b>건물</b>을 짓고, 맞닿은 빈 땅을 <b>개척</b>하세요.</li>
          <li>다른 문명과는 <b>교역·동맹·평화 통합</b>을 하거나 <b>전쟁</b>으로 땅을 빼앗을 수 있습니다. <b>신전</b>의 문화는 이웃 땅을 천천히 동화시킵니다.</li>
          <li>육지의 <b>60%</b>를 묶고 <b>초광속 이론</b>을 연구하면 우주로 나갑니다.</li>
          <li>어떤 방법을 가장 많이 썼는지가 은하 시대의 <b>이념</b>이 됩니다.</li></ul></div>
          <div class="mbtns"><button class="btn primary" data-a="ui.close">시작</button></div>`);
      }
    },
    leave() { cancelAnimationFrame(raf); },
    act(a, el) {
      const v = el.dataset.v, me = C.me;
      if (a === 'v.next') nextTurn();
      else if (a === 'v.tab') { tab = v; render(); }
      else if (a === 'v.tech') { me.cur = v; render(); }
      else if (a === 'v.build') {
        const r = C.regions[sel], c = bldCost(r, v);
        if (r.owner !== 0 || me.prod < c || (r.b[v] || 0) >= bldMax()) return;
        me.prod -= c; r.b[v] = (r.b[v] || 0) + 1; render();
      } else if (a === 'v.settle') {
        const r = C.regions[sel], c = settleCost();
        if (r.owner !== -1 || me.gold < c.gold || me.prod < c.prod) return;
        me.gold -= c.gold; me.prod -= c.prod; r.owner = 0; r.pop = 1; mapDirty = true;
        say(`<b>${r.name}</b>을(를) 개척했습니다.`, 'good'); render();
      } else if (a === 'v.army') {
        const n = +v, c = n === 5 ? 10 : 36;
        if (me.prod < c) return; me.prod -= c; me.army += n; render();
      } else if (a === 'v.attack') {
        const r = C.regions[sel]; if (!r || r.owner <= 0) return;
        const n = C.nations[r.owner - 1]; if (!n.war) return;
        const od = attackOdds(r);
        if (Math.random() < od.p) {
          me.army -= me.army * 0.3 * od.D / (od.A + od.D);
          n.army -= n.army * 0.3;
          r.pop *= 0.8;
          take(r, 'conquest');
          say(`<b>${r.name}</b>을(를) 정복했습니다!`, 'good');
          for (const m of C.nations) if (m !== n) m.rel -= 3;
        } else {
          me.army -= me.army * 0.45 * od.D / (od.A + od.D);
          n.army -= n.army * 0.12;
          say(`<b>${r.name}</b> 공격이 실패했습니다.`, 'bad');
        }
        render();
      } else if (a === 'v.nation') nationDialog(+v);
      else if (a === 'v.d') {
        const [k, ids] = v.split(':'), n = C.nations[+ids - 1];
        if (k === 'gift' && me.gold >= 15) { me.gold -= 15; n.gift += 12; n.rel += 12; }
        else if (k === 'trade') { n.trade = true; say(`${esc(n.short)}와(과) 교역로를 열었습니다.`, 'good'); }
        else if (k === 'untrade') n.trade = false;
        else if (k === 'ally') { n.ally = 1; C.cnt.diplo += 0.5; say(`${esc(n.short)}와(과) 동맹을 맺었습니다.`, 'good'); }
        else if (k === 'war') {
          n.war = true; n.wt = 0; n.trade = false; n.ally = 0; n.rel -= 40;
          for (const m of C.nations) if (m !== n && m.alive) m.rel -= 6;
          say(`<b>${esc(n.name)}</b>에 전쟁을 선포했습니다.`, 'bad');
        } else if (k === 'peace') {
          const p = clamp((me.army * mil() / Math.max(1, n.army * natMil(n)) - 0.6) + n.wt * 0.06, 0, 0.95);
          if (Math.random() < p) { n.war = false; n.truce = 6; n.wt = 0; say(`${esc(n.short)}와(과) 강화를 맺었습니다.`, 'ev'); }
          else UI.toast(`${esc(n.short)}이(가) 강화를 거절했습니다`, 'bad');
        } else if (k === 'unify') {
          const regs = natRegions(n);
          for (const r of regs) { r.owner = 0; }
          n.alive = false; n.ally = 0; C.cnt.diplo += regs.length; mapDirty = true;
          say(`<b>${esc(n.name)}</b>이(가) 우리와 하나의 나라가 되었습니다! (땅 ${regs.length}곳)`, 'good');
        }
        UI.close(); if (k !== 'unify' && n.alive) nationDialog(n.id);
        render();
      } else if (a === 'v.space') {
        UI.confirm('우주로', `행성 육지의 ${pct(mine().length / landCount())}를 묶었습니다. 이제 은하로 나아갈까요?`, '은하로', finish);
      } else if (a === 'v.restart') {
        UI._close = null; UI.close(); O.G.civ = null; CIV.enter();
      }
    },
    quick(lin) {
      const opts = ['martial', 'concord', 'devotion', 'mercantile', 'inquiry'];
      const a = pick(opts), b = pick(opts.filter(x => x !== a));
      lin.ethos = [a, b]; lin.unify = a; lin.civTech = 28; lin.civFull = 0.7;
      lin.chron.push({ stage: 'civ', title: '행성의 통일', text: `${esc(lin.name)}은(는) 고향 행성을 하나로 묶고 초광속 이론을 손에 넣었다. (건너뛴 단계)`, gains: [] });
    },
  };
})();
O.stages.civ = CIV;
