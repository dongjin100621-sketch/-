'use strict';
/* 기원 — 4단계: 은하 만들기
   나선팔을 따라 별을 흩뿌리고(최소 간격), 가까운 이웃 후보로 최소 신장 트리 + 교차하지 않는 여분 항로를 잇는다.
   제국들의 고향은 항로 거리로 서로 멀게(최원점 표본), 고향 근처에는 맞는 기후의 행성을 하나 이상 보장한다. */
const SG = (() => {
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const AI_TRAITS = [
    { n: '근면', mods: { minerals: 0.1 } }, { n: '영리함', mods: { research: 0.1 } }, { n: '다산', mods: { growth: 0.15 } },
    { n: '강인함', mods: { army: 0.25, hull: 0.05 } }, { n: '적응력', mods: { hab: 0.1 } }, { n: '카리스마', mods: { opinion: 10, stabFlat: 2 } },
    { n: '광합성', mods: { energy: 0.1 } }, { n: '농경 본능', mods: { food: 0.15 } },
  ];

  function segX(a, b, c, d) {
    const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    if (a === c || a === d || b === c || b === d) return false;
    return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
  }
  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / L, 0, 1);
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  }
  function hops(S, from) {
    const d = new Array(S.sys.length).fill(-1); d[from] = 0; const q = [from];
    for (let i = 0; i < q.length; i++) { const a = q[i]; for (const b of S.sys[a].lanes) if (d[b] < 0) { d[b] = d[a] + 1; q.push(b); } }
    return d;
  }

  function generate(lin, opt) {
    const seed = opt.seed != null ? opt.seed : Math.floor(Math.random() * 2 ** 31);
    const r = mkRng(seed);
    const N = { small: 60, medium: 100, large: 150 }[opt.size] || 100;
    const R = 1000, minD = R * Math.sqrt(Math.PI / N) * 0.6;
    const arms = N >= 120 ? 3 : 2;
    const stars = [];
    let tries = 0;
    const gauss = () => (r() + r() + r() - 1.5) / 1.5;
    while (stars.length < N && tries++ < N * 600) {
      let x, y;
      if (r() < 0.28) { const a = r() * 6.283, d = Math.sqrt(r()) * R * 0.95 + R * 0.05; x = Math.cos(a) * d; y = Math.sin(a) * d; }
      else {
        const t = r(), d = R * (0.16 + 0.82 * Math.pow(t, 0.85));
        const a = Math.floor(r() * arms) * 6.283 / arms + (d / R) * 3.4 + gauss() * 0.42 * (1.15 - t * 0.5);
        x = Math.cos(a) * d; y = Math.sin(a) * d;
      }
      if (Math.hypot(x, y) < R * 0.13 || Math.hypot(x, y) > R) continue;
      if (stars.some(s => (s.x - x) ** 2 + (s.y - y) ** 2 < minD * minD)) continue;
      stars.push({ x, y });
    }
    // 항로
    const cand = new Map();
    stars.forEach((s, i) => {
      const near = stars.map((t, j) => [j, Math.hypot(t.x - s.x, t.y - s.y)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 6);
      for (const [j, d] of near) { const k = i < j ? i + ',' + j : j + ',' + i; if (!cand.has(k)) cand.set(k, [Math.min(i, j), Math.max(i, j), d]); }
    });
    const edges = [...cand.values()].sort((a, b) => a[2] - b[2]);
    const par = stars.map((_, i) => i), find = x => par[x] === x ? x : (par[x] = find(par[x]));
    const lanes = [];
    const blocked = e => stars.some((s, k) => k !== e[0] && k !== e[1] && segDist(s, stars[e[0]], stars[e[1]]) < minD * 0.3);
    const crosses = e => lanes.some(l => segX(stars[e[0]], stars[e[1]], stars[l[0]], stars[l[1]]));
    for (const e of edges) { const a = find(e[0]), b = find(e[1]); if (a !== b && !crosses(e)) { par[a] = b; lanes.push(e); e.used = 1; } }
    for (const e of edges) { const a = find(e[0]), b = find(e[1]); if (a !== b) { par[a] = b; lanes.push(e); e.used = 1; } }   // 혹시 끊긴 곳
    for (const e of edges) if (!e.used && e[2] < minD * 2.2 && r() < 0.5 && !crosses(e) && !blocked(e)) lanes.push(e);

    const S = {
      v: 1, rs: (seed ^ 0x9e3779b9) >>> 0, seed, day: 0, R, opt: Object.assign({}, opt),
      sys: [], planets: [], emp: [], fleets: [], wars: [], anoms: [], log: [], seq: { fleet: 1, war: 1, anom: 1 },
      player: 0, crisis: { state: 'none', gates: [], wave: 0, next: 0 }, won: null, lost: false, ver: 0,
    };
    const used = new Set();
    const uname = () => { let n; do n = mkName(r, 2, 3); while (used.has(n)); used.add(n); return n; };
    stars.forEach((s, i) => {
      const st = wpick(Object.keys(SD.STARS), k => SD.STARS[k].w, r);
      S.sys.push({ id: i, x: Math.round(s.x), y: Math.round(s.y), name: uname(), star: st, lanes: [], pl: [], owner: -1, sb: null, surv: 0, mon: -1 });
    });
    for (const [a, b] of lanes) { S.sys[a].lanes.push(b); S.sys[b].lanes.push(a); }
    // 행성
    const W = { barren: 22, molten: 10, frozen: 12, gas: 18, asteroid: 10 };
    for (const sy of S.sys) {
      const n = sy.star === 'hole' ? Math.floor(r() * 2) : 1 + Math.floor(r() * 5);
      for (let k = 0; k < n; k++) {
        let cls;
        if (sy.star !== 'hole' && sy.star !== 'pulsar' && r() < 0.17) cls = pick(SD.HABITABLE, r);
        else cls = wpick(Object.keys(W), c => W[c], r);
        addPlanet(S, sy, cls, r);
      }
    }
    // 제국 고향
    const nE = 1 + (opt.ai != null ? opt.ai : 5);
    const okHome = sy => sy.lanes.length >= 2 && sy.star !== 'hole' && sy.star !== 'pulsar' && Math.hypot(sy.x, sy.y) > R * 0.28;
    const homes = [];
    const pool = S.sys.filter(okHome);
    homes.push(pick(pool, r));
    while (homes.length < nE) {
      const dists = homes.map(h => hops(S, h.id));
      let best = null, bd = -1;
      for (const sy of pool) { if (homes.includes(sy)) continue; const m = Math.min(...dists.map(d => d[sy.id] < 0 ? 99 : d[sy.id])); if (m > bd) { bd = m; best = sy; } }
      if (!best) break; homes.push(best);
    }
    // 제국
    const playerHue = lin.hue;
    const hues = shuffle([0, 25, 50, 80, 115, 150, 180, 205, 235, 260, 285, 315, 340].filter(h => Math.abs(((h - playerHue + 540) % 360) - 180) > 22), r);
    homes.forEach((h, i) => {
      let spec;
      if (i === 0) {
        const eth = lin.ethos || ['inquiry', 'concord'];
        spec = { ai: false, sp: lin.name, hue: playerHue, pref: lin.biome || 'continental', ethos: eth, traits: SD.lineageTraits(lin), gov: pick(SD.GOV[eth[0]], r) };
      } else {
        const a = pick(Object.keys(SD.ETHOS), r), b = pick(Object.keys(SD.ETHOS).filter(x => x !== a && SD.OPPOSED[a] !== x), r);
        const tr = pick(AI_TRAITS, r);
        spec = { ai: true, sp: uname(), hue: hues[i % hues.length], pref: pick(SD.HABITABLE, r), ethos: [a, b], traits: [{ src: 'sp', n: tr.n, mods: tr.mods, d: SD.modText(tr.mods) }], gov: pick(SD.GOV[a], r) };
      }
      const e = mkEmpire(S, i, spec);
      S.emp.push(e);
      setupHome(S, e, h, r, i === 0 ? lin : null);
    });
    // 고향 근처 살 만한 행성 보장
    for (const e of S.emp) {
      const d = hops(S, S.planets[e.cap].sys);
      const near = S.sys.filter(sy => d[sy.id] >= 1 && d[sy.id] <= 3 && !homes.includes(sy));
      const ok = near.some(sy => sy.pl.some(p => SD.PC[S.planets[p].cls].g === SD.PC[e.pref].g));
      for (let k = ok ? 1 : 0; k < 2 && near.length; k++) {
        const sy = pick(near, r);
        const sameG = SD.HABITABLE.filter(c => SD.PC[c].g === SD.PC[e.pref].g);
        addPlanet(S, sy, pick(sameG, r), r, 10 + Math.floor(r() * 8));
      }
    }
    // 원시 문명
    const farFromHomes = sy => homes.every(h => (hops(S, h.id)[sy.id] || 0) >= 3);
    const habs = S.planets.filter(p => SD.HABITABLE.includes(p.cls) && p.owner < 0 && farFromHomes(S.sys[p.sys]));
    shuffle(habs, r).slice(0, Math.max(2, Math.round(N / 25))).forEach(p => {
      const lvl = Math.floor(r() * 4);
      p.native = { n: mkName(r, 2, 2), lvl, pops: 5 + lvl * 2 + Math.floor(r() * 3) };
    });
    // 괴물과 낙원
    const homeD = homes.map(h => hops(S, h.id));
    const wild = shuffle(S.sys.filter(sy => homeD.every(d => d[sy.id] >= 3) && !sy.pl.some(p => S.planets[p].native)), r);
    const nMon = Math.round(N / 16);
    for (let k = 0; k < nMon && k < wild.length; k++) {
      const sy = wild[k], type = k % 3 === 0 ? 'guardian' : k % 3 === 1 ? 'swarm' : 'whale';
      spawnMonster(S, sy.id, type);
      if (type === 'guardian') addPlanet(S, sy, 'paradise', r, 14 + Math.floor(r() * 6));
      else if (sy.pl.length < 6) { const p = addPlanet(S, sy, pick(['asteroid', 'gas', 'barren'], r), r); p.dep = { [pick(['minerals', 'energy', 'phys', 'eng'], r)]: 6 + Math.floor(r() * 4) }; }
    }
    // 연구 선택지·관계
    for (const e of S.emp) {
      for (const f of S.emp) if (f !== e) e.rel[f.id] = { op: 0, tr: {}, war: false, truce: 0, contact: false, hist: 0 };
      for (const b of ['phys', 'soc', 'eng']) SS.drawOptions(S, e, b);
    }
    S.crisis.year = opt.crisisYear || 80;
    SS.recalcAll(S);
    return S;
  }
  function addPlanet(S, sy, cls, r, size) {
    const id = S.planets.length;
    const hab = SD.HABITABLE.includes(cls) || cls === 'paradise';
    const p = {
      id, sys: sy.id, name: sy.name + ' ' + ROMAN[sy.pl.length % ROMAN.length], cls,
      size: size || (hab ? 10 + Math.floor(r() * 11) : 5 + Math.floor(r() * 20)),
      dep: null, st: -1, owner: -1, pops: 0, grow: 0, dist: { city: 0, gen: 0, mine: 0, farm: 0 }, bld: [], q: [], stab: 50, col: 0, native: null, occ: -1, siege: 0,
    };
    if (!hab && r() < 0.55) {
      const opts = { barren: ['minerals', 'minerals', 'eng'], molten: ['minerals', 'energy'], frozen: ['soc', 'phys', 'minerals'], gas: ['energy', 'energy', 'phys'], asteroid: ['minerals', 'minerals', 'eng'] }[cls] || ['minerals'];
      const k = pick(opts, r);
      p.dep = { [k]: k === 'minerals' || k === 'energy' ? 2 + Math.floor(r() * 4) : 2 + Math.floor(r() * 3) };
    }
    if (hab) {
      const w = SD.PC[cls].w, tw = w[0] + w[1] + w[2];
      p.dcap = w.map(x => Math.max(1, Math.round(p.size * x / tw)));
    }
    S.planets.push(p); sy.pl.push(id);
    return p;
  }
  function mkEmpire(S, id, spec) {
    const name = spec.sp + ' ' + spec.gov;
    const lm = {};
    for (const t of spec.traits) for (const k in t.mods) lm[k] = (lm[k] || 0) + t.mods[k];
    return {
      id, ai: spec.ai, name, sp: spec.sp, hue: spec.hue, pref: spec.pref, ethos: spec.ethos, traits: spec.traits, lmods: lm,
      res: { energy: 100, minerals: 150, food: 100, alloys: 100, authority: 100 }, inc: {}, exp: {}, net: {},
      rsch: { phys: 0, soc: 0, eng: 0 }, tech: {}, cur: { phys: null, soc: null, eng: null }, prog: { phys: 0, soc: 0, eng: 0 }, opts: { phys: [], soc: [], eng: [] }, rep: { phys: 0, soc: 0, eng: 0 },
      xmods: {}, pol: {}, rel: {}, alive: true, cap: -1, exh: 0, lord: -1, deficit: {}, need: {}, mods: {}, size: 0, admin: 0, lost: 0, ai_s: { lastWar: -9999 }, fleetPow: 0, stat: {},
    };
  }
  function setupHome(S, e, sy, r, lin) {
    let p = sy.pl.map(i => S.planets[i]).find(x => !SD.HABITABLE.includes(x.cls) && x.cls !== 'gas');
    if (!p) p = addPlanet(S, sy, e.pref, r, 16);
    p.cls = e.pref; p.size = 16; p.dep = null; p.native = null;
    const w = SD.PC[p.cls].w, tw = w[0] + w[1] + w[2];
    p.dcap = w.map(x => Math.max(3, Math.round(p.size * x / tw)));
    p.owner = e.id; p.pops = 16; p.stab = 60;
    p.dist = { city: 1, gen: 2, mine: 2, farm: 2 };
    p.bld = ['capital', 'shipyard', 'foundry'];
    p.name = (lin ? lin.name : e.sp) + ' 본성';
    e.cap = p.id;
    sy.owner = e.id; sy.sb = { lvl: 1, hull: SD.STARBASE[1].hull, q: null };
    sy.surv |= 1 << e.id;
    const extra = lin && lin.unify === 'martial' ? 2 : 0;
    SS.newFleet(S, e.id, sy.id, Array(3 + extra).fill('corvette'), '본국 함대');
    SS.newFleet(S, e.id, sy.id, ['science'], '탐사선 1');
    SS.newFleet(S, e.id, sy.id, ['construct'], '건설선 1');
    if (lin && lin.unify === 'mercantile') e.res.energy += 100;
  }
  function spawnMonster(S, sysId, type) {
    const M = SD.MONSTERS[type];
    const f = SS.newFleet(S, -2, sysId, [], M.n);
    f.ships = M.ships.map(s => ({ t: s.t, hull: s.hull, sh: s.shield, mh: s.hull, ms: s.shield, atk: s.atk }));
    f.mtype = type;
    S.sys[sysId].mon = f.id;
    return f;
  }
  return { generate, hops, addPlanet, spawnMonster };
})();
