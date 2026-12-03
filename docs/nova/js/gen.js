'use strict';
/* 노바 — 은하 만들기: 나선팔 별 배치(최소 간격) → 최소 신장 트리 + 교차하지 않는 여분 항로 → 행성·자원·이상 지형 → 세력 고향(항로 거리 최원점) → 소수 문명 */
const GEN = (() => {
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  const STARS = { yellow: '#ffe38a', orange: '#ffb46a', red: '#ff7a5c', white: '#e8f0ff', blue: '#8ab8ff', violet: '#c9a2ff' };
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
  function addPlanet(S, sy, t, r, size) {
    const p = { id: S.planets.length, sys: sy.id, name: sy.name + ' ' + ROMAN[sy.pl.length % 6], t, size: size != null ? size : Math.floor(r() * 4), pops: 0, col: false, anom: -1, dep: null };
    if (r() < 0.22) p.anom = Math.floor(r() * D.ANOM.length);
    if (r() < 0.22) { const strat = r() < 0.6; const keys = Object.keys(strat ? D.STRAT : D.LUX); const k = strat ? wpick(keys, x => x === 'voidst' ? 1 : 3, r) : pick(keys, r); p.dep = { k, strat, amt: 1 + (r() < 0.3 ? 1 : 0) }; }
    S.planets.push(p); sy.pl.push(p.id);
    return p;
  }

  function generate(opt) {
    const seed = opt.seed != null ? opt.seed : Math.floor(Math.random() * 2 ** 31);
    const r = mkRng(seed);
    const N = { small: 40, medium: 70, large: 110 }[opt.size] || 70;
    const R = 1000, minD = R * Math.sqrt(Math.PI / N) * 0.6;
    const stars = []; let tries = 0;
    const gauss = () => (r() + r() + r() - 1.5) / 1.5;
    while (stars.length < N && tries++ < N * 800) {
      let x, y;
      if (r() < 0.3) { const a = r() * 6.283, d = Math.sqrt(r()) * R * 0.92 + R * 0.08; x = Math.cos(a) * d; y = Math.sin(a) * d; }
      else { const t = r(), d = R * (0.15 + 0.82 * Math.pow(t, 0.85)); const a = Math.floor(r() * 2) * Math.PI + (d / R) * 3.3 + gauss() * 0.45 * (1.15 - t * 0.5); x = Math.cos(a) * d; y = Math.sin(a) * d; }
      if (Math.hypot(x, y) < R * 0.1 || Math.hypot(x, y) > R) continue;
      if (stars.some(s => (s.x - x) ** 2 + (s.y - y) ** 2 < minD * minD)) continue;
      stars.push({ x, y });
    }
    const cand = new Map();
    stars.forEach((s, i) => {
      stars.map((t, j) => [j, Math.hypot(t.x - s.x, t.y - s.y)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 5)
        .forEach(([j, d]) => { const k = Math.min(i, j) + ',' + Math.max(i, j); if (!cand.has(k)) cand.set(k, [Math.min(i, j), Math.max(i, j), d]); });
    });
    const edges = [...cand.values()].sort((a, b) => a[2] - b[2]);
    const par = stars.map((_, i) => i), find = x => par[x] === x ? x : (par[x] = find(par[x]));
    const lanes = [];
    const crosses = e => lanes.some(l => segX(stars[e[0]], stars[e[1]], stars[l[0]], stars[l[1]]));
    const blocked = e => stars.some((s, k) => k !== e[0] && k !== e[1] && segDist(s, stars[e[0]], stars[e[1]]) < minD * 0.3);
    for (const e of edges) { const a = find(e[0]), b = find(e[1]); if (a !== b && !crosses(e)) { par[a] = b; lanes.push(e); e.u = 1; } }
    for (const e of edges) { const a = find(e[0]), b = find(e[1]); if (a !== b) { par[a] = b; lanes.push(e); e.u = 1; } }
    for (const e of edges) if (!e.u && e[2] < minD * 2 && r() < 0.42 && !crosses(e) && !blocked(e)) lanes.push(e);

    const S = { v: 1, seed, rs: (seed ^ 0x9e3779b9) >>> 0, turn: 1, R, opt: Object.assign({}, opt), sys: [], planets: [], emp: [], fleets: [], heroes: [], pool: [], log: [], notes: [], seq: { fleet: 1, hero: 1 }, won: null, lost: false, ver: 0, maxTurn: opt.maxTurn || 250 };
    const used = new Set();
    const uname = () => { let n; do n = mkName(r, 2, 3); while (used.has(n)); used.add(n); return n; };
    stars.forEach((s, i) => S.sys.push({ id: i, x: Math.round(s.x), y: Math.round(s.y), name: uname(), star: wpick(Object.keys(STARS), k => ({ yellow: 5, orange: 5, red: 6, white: 3, blue: 2, violet: 1 })[k], r), lanes: [], pl: [], owner: -1, outpost: 0, food: 0, q: [], imps: [], def: 0, defMax: 0, siege: null, minor: null, known: 0, gov: -1, cap: false }));
    for (const [a, b] of lanes) { S.sys[a].lanes.push(b); S.sys[b].lanes.push(a); }
    const PW = { terran: 4, ocean: 4, jungle: 4, desert: 5, tundra: 5, ice: 6, lava: 5, barren: 8, gas: 7, asteroid: 5, paradise: 0.4 };
    for (const sy of S.sys) { const n = 1 + Math.floor(r() * 4) + (r() < 0.3 ? 1 : 0); for (let k = 0; k < n; k++) addPlanet(S, sy, wpick(Object.keys(PW), t => PW[t], r), r); }
    // 고향
    const nE = 1 + (opt.ai != null ? opt.ai : 4);
    const pool = S.sys.filter(sy => sy.lanes.length >= 2 && Math.hypot(sy.x, sy.y) > R * 0.3);
    const homes = [pick(pool, r)];
    while (homes.length < nE) {
      const ds = homes.map(h => hops(S, h.id));
      let best = null, bd = -1;
      for (const sy of pool) { if (homes.includes(sy)) continue; const m = Math.min(...ds.map(d => d[sy.id] < 0 ? 99 : d[sy.id])); if (m > bd) { bd = m; best = sy; } }
      if (!best) break; homes.push(best);
    }
    const facs = Object.keys(D.FACTIONS).filter(f => f !== opt.fac);
    shuffle(facs, r);
    homes.forEach((h, i) => {
      const fac = i === 0 ? opt.fac : facs[(i - 1) % facs.length];
      const F = D.FACTIONS[fac];
      const e = {
        id: i, ai: i !== 0, fac, name: i === 0 && opt.name ? opt.name : F.n, hue: F.hue, res: { cred: 150, sci: 0, inf: 30 }, strat: { titan: 0, flux: 0, voidst: 0 },
        tech: {}, rq: [], prog: 0, mods: {}, cap: h.id, alive: true, rel: {}, pol: [], net: {}, approval: 65, credEarned: 0, apprHit: null, fseq: 0, minorMods: {}, score: 0, lostSys: 0, wars: 0,
      };
      if (i > 0 && S.emp.some(o => o.fac === fac)) { e.name = F.short + ' ' + pick(['분파', '제2정권', '망명 정부', '신생 연합'], r); e.hue = (F.hue + 40) % 360; }
      S.emp.push(e);
      // 고향 성계
      h.pl.forEach(pid => { S.planets[pid].t === 'paradise' && (S.planets[pid].t = 'terran'); });
      let hp = S.planets[h.pl[0]]; hp.t = F.home; hp.size = 3; hp.anom = -1; hp.dep = null;
      if (h.pl.length < 3) addPlanet(S, h, pick(['barren', 'gas', 'tundra', 'desert'], r), r);
      if (h.pl.length < 3) addPlanet(S, h, pick(['ice', 'lava', 'asteroid'], r), r);
      const sp = S.planets[h.pl[1]]; sp.dep = { k: 'titan', strat: true, amt: 1 };
      hp.col = true; hp.pops = 3;
      h.owner = i; h.cap = true; h.known |= 1 << i; h.food = 0; h.imps = [];
      NOVA.newFleet(S, i, h.id, ['scout']);
      NOVA.newFleet(S, i, h.id, ['colony']);
      NOVA.newFleet(S, i, h.id, ['frigate', 'frigate']);
      // 고향 주변 정착지 보장
      const d = hops(S, h.id);
      const near = S.sys.filter(sy => d[sy.id] >= 1 && d[sy.id] <= 2);
      for (const sy of near.slice(0, 2)) { const p = S.planets[sy.pl[0]]; if (D.PLANETS[p.t].lvl > 0) p.t = pick(['terran', 'ocean', 'jungle', 'desert', 'tundra'], r); }
    });
    // 소수 문명
    const dH = homes.map(h => hops(S, h.id));
    const cands = shuffle(S.sys.filter(sy => sy.owner < 0 && dH.every(d => d[sy.id] >= 2)), r);
    const nMin = Math.max(3, Math.round(N / 12));
    cands.slice(0, nMin).forEach((sy, k) => {
      const idx = k % D.MINORS.length;
      const p = S.planets[sy.pl[0]];
      if (D.PLANETS[p.t].lvl > 0) p.t = pick(['terran', 'ocean', 'jungle', 'desert', 'tundra'], r);
      p.col = true; p.pops = 2 + Math.floor(r() * 3); p.size = Math.max(p.size, 2);
      sy.minor = { idx, rel: {}, def: 60 + p.pops * 15, defMax: 60 + p.pops * 15, hostile: {} };
    });
    for (const e of S.emp) for (const o of S.emp) if (o !== e) e.rel[o.id] = { state: 'none', op: 0, tr: {}, truce: 0, hist: 0 };
    NOVA.refreshPool(S);
    NOVA.recalc(S);
    return S;
  }
  return { generate, hops, STARS };
})();
