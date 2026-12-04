'use strict';
/* 노바 — 턴 시뮬레이션 (화면과 무관, node에서도 돈다)
   턴 끝: AI 계획 → 이동(한 칸씩, 적 함대를 만나면 멈춤) → 전투 → 정착·포위 → 경제(성계 생산·성장·대기열, 연구, 영향력, 만족도) → 소수 문명 → 외교 → 승패.
   성계 산출 = Σ 인구 × 행성 산출 + 시설 고정치, 그 위에 (1 + 제국·시설·총독 보정) × 만족도 배율. */
const NOVA = (() => {
  const ok = (e, id) => !!e.tech[id];
  const lname = (S, o) => o === -9 ? '소수 문명' : S.emp[o] ? S.emp[o].name : '?';
  function log(S, m, cls = '', sys = -1, who = null) { if (who && !who.includes(0)) return; S.log.unshift({ t: S.turn, m, cls, sys }); if (S.log.length > 250) S.log.length = 250; }
  function note(S, n) { S.notes.push(n); }

  /* ── 보정치 ── */
  function recalcMods(S, e) {
    const m = { wk: 1, wb: 0, wm: 0, da: 0, ds: 0, dp: 0, colLvl: 0, pop: 0, slots: 2, heroes: 2, fleetCap: 6, speed: 0 };
    const add = mods => { for (const k in mods) m[k] = (m[k] || 0) + mods[k]; };
    add(D.FACTIONS[e.fac].mods);
    for (const t in e.tech) if (D.TECHS[t].eff) add(D.TECHS[t].eff);
    for (const p of e.pol) add(D.POLICY[p].mods);
    add(e.minorMods);
    if (e.ai && S.opt.diff && S.opt.diff !== 1) for (const k of ['food', 'ind', 'cred', 'sci']) m[k] = (m[k] || 0) + (S.opt.diff - 1);
    e.mods = m;
  }
  function recalc(S) {
    for (const e of S.emp) if (e.alive) recalcMods(S, e);
    for (const e of S.emp) if (e.alive) { e.approval = approval(S, e); if (!e.net || e.net.sci == null) e.net = preview(S, e); }
    for (const sy of S.sys) if (sy.owner >= 0 && sy.def == null || (sy.owner >= 0 && S.turn === 1)) sy.def = defMax(S, sy);
    computeVis(S);
  }
  // 첫 턴처럼 아직 경제를 돌리지 않았을 때 보여 줄 예상 수지
  function preview(S, e) {
    let cred = 0, sci = 0, inf = 0, up = 0, pops = 0, food = 0, ind = 0;
    for (const sy of mySys(S, e)) { if (sy.outpost > 0) continue; const y = yields(S, sy); cred += y.cred; sci += y.sci; inf += y.inf; pops += y.pops; food += y.food; ind += y.ind; for (const k of sy.imps) up += D.IMP[k].up; }
    for (const f of S.fleets) if (f.o === e.id) for (const s of f.ships) up += D.HULLS[s.h].up;
    const pol = e.pol.reduce((s, p) => s + D.POLICY[p].cost, 0);
    return { cred: cred - up, sci, inf: inf - pol, up, pops, food, ind, gross: cred };
  }

  /* ── 성계 ── */
  const mySys = (S, e) => S.sys.filter(s => s.owner === e.id);
  const sysPops = (S, sy) => sy.pl.reduce((s, id) => s + (S.planets[id].col ? S.planets[id].pops : 0), 0);
  const maxPop = (S, e, p) => D.SIZES[p.size].pop + (e ? e.mods.pop || 0 : 0);
  const canSettle = (e, p) => D.PLANETS[p.t].lvl <= (e.mods.colLvl || 0);
  function apprState(a) { return a < 20 ? ['반란', 0.5, 'bad'] : a < 40 ? ['불만', 0.85, 'warn'] : a < 60 ? ['보통', 1, ''] : a < 80 ? ['만족', 1.1, 'good'] : ['열광', 1.2, 'good']; }
  function luxTypes(S, e) {
    const t = new Set();
    for (const sy of mySys(S, e)) if (sy.imps.includes('mining') && !sy.outpost) for (const id of sy.pl) { const p = S.planets[id]; if (p.dep && !p.dep.strat) t.add(p.dep.k); }
    return t;
  }
  function expandLimit(S, e) { return 6 + Math.floor(Object.keys(e.tech).length / 8) + mySys(S, e).reduce((s, sy) => s + (sy.imps.includes('admin') ? D.IMP.admin.expand : 0), 0); }
  function approval(S, e, parts) {
    const L = [['기본', 65]];
    if (e.mods.approval) L.push(['세력·기술·정책', e.mods.approval]);
    const lux = luxTypes(S, e).size; if (lux) L.push([`사치 자원 ${lux}종`, lux * (5 + (e.mods.luxBonus || 0))]);
    const n = mySys(S, e).length, lim = expandLimit(S, e);
    if (n > lim) L.push([`확장 (${n}/${lim} 성계)`, -Math.round((n - lim) * 3 * (1 + (e.mods.expand || 0)))]);
    if (atAnyWar(S, e.id)) L.push(['전쟁', -5]);
    if (e.apprHit && e.apprHit.t > 0) L.push(['사건', -e.apprHit.v]);
    const v = clamp(L.reduce((s, x) => s + x[1], 0), 0, 100);
    return parts ? L : v;
  }
  function sysApproval(S, sy) {
    const e = S.emp[sy.owner];
    let a = e.approval;
    for (const k of sy.imps) a += D.IMP[k].appr || 0;
    return clamp(a, 0, 100);
  }
  function yields(S, sy) {
    const e = S.emp[sy.owner], m = e.mods;
    const out = { food: 0, ind: 0, cred: 0, sci: 0, inf: 0, pops: 0, cons: 0 };
    if (sy.outpost > 0) { out.ind = 1; out.inf = 0.5; return out; }
    let pops = 0;
    for (const id of sy.pl) {
      const p = S.planets[id]; if (!p.col) continue;
      const y = D.PLANETS[p.t].y;
      for (let k = 0; k < 4; k++) out[D.FIDS[k]] += y[k] * p.pops + (p.anom >= 0 ? D.ANOM[p.anom].y[k] : 0);
      pops += p.pops;
    }
    out.inf += 1;
    if (sy.cap) { out.ind += 5; out.cred += 5; out.sci += 5; out.inf += 3; out.food += 2; }
    const pc = { food: m.food || 0, ind: m.ind || 0, cred: m.cred || 0, sci: m.sci || 0, inf: m.inf || 0 };
    for (const k of sy.imps) {
      const I = D.IMP[k];
      if (I.ind) out.ind += I.ind; if (I.cred) out.cred += I.cred; if (I.sci) out.sci += I.sci; if (I.inf) out.inf += I.inf;
      if (I.foodPop) out.food += I.foodPop * pops;
      if (I.indP) pc.ind += I.indP; if (I.credP) pc.cred += I.credP; if (I.sciP) pc.sci += I.sciP;
    }
    const gov = sy.gov >= 0 ? S.heroes.find(h => h.id === sy.gov) : null;
    if (gov) for (const k of D.FIDS) pc[k] += 0.1 + 0.05 * (gov.lvl - 1);
    const ap = sysApproval(S, sy), am = apprState(ap)[1];
    for (const k of ['food', 'ind', 'cred', 'sci', 'inf']) out[k] = Math.max(0, out[k] * (1 + pc[k]) * am);
    out.pops = pops; out.cons = pops; out.appr = ap;
    out.growth = (1 + (m.growth || 0) + (sy.imps.includes('gene') ? D.IMP.gene.growthP : 0)) * (ap < 20 ? 0 : 1);
    return out;
  }
  const growNeed = pops => 15 + 8 * pops;
  function defMax(S, sy) {
    if (sy.minor) return sy.minor.defMax;
    return 40 + sysPops(S, sy) * 8 + (sy.cap ? 60 : 0) + (sy.imps.includes('defense') ? D.IMP.defense.def : 0);
  }
  function garrison(S, sy) {
    if (sy.minor) return sysPops(S, sy) * 3 + 4;
    if (sy.outpost > 0) return 2;
    return sysPops(S, sy) * 2 + (sy.cap ? 10 : 0) + (sy.imps.includes('defense') ? D.IMP.defense.garr : 0);
  }

  /* ── 함대 ── */
  function newShip(S, o, h, w) { const e = S.emp[o]; return { h, w: w || 'kinetic', hp: hullHp(e, h) }; }
  function hullHp(e, h) { return D.HULLS[h].hp * (1 + 0.1 * (e ? e.mods.da || 0 : 0)); }
  function newFleet(S, o, sys, hulls, w) {
    const e = S.emp[o];
    const f = { id: S.seq.fleet++, o, sys, prev: sys, ships: hulls.map(h => newShip(S, o, h, w)), path: [], hero: -1, ord: null };
    e.fseq = (e.fseq || 0) + 1;
    f.n = isCiv(f) ? `${D.HULLS[hulls[0]].n} ${e.fseq}` : `제${e.fseq}함대`;
    S.fleets.push(f);
    return f;
  }
  const isCiv = f => f.ships.length > 0 && f.ships.every(s => D.HULLS[s.h].civ);
  const isMil = f => f.ships.some(s => !D.HULLS[s.h].civ);
  function shipDmg(e, s, ph) {
    const H = D.HULLS[s.h]; if (!H.wpn) return 0;
    const W = D.WPN[s.w] || D.WPN.kinetic, lv = Math.max(1, e.mods[W.lv] || 0);
    return H.wpn * W.base * (1 + 0.3 * (lv - 1)) * W.ph[ph];
  }
  function fleetPower(S, f) {
    const e = S.emp[f.o]; if (!e) return 0;
    let dmg = 0, hp = 0;
    for (const s of f.ships) { dmg += (shipDmg(e, s, 0) + shipDmg(e, s, 1) + shipDmg(e, s, 2)) / 3; hp += s.hp; }
    const hero = heroOf(S, f);
    return Math.sqrt(dmg * (1 + (e.mods.atk || 0) + (hero && hero.cls === 'admiral' ? 0.1 + 0.05 * hero.lvl : 0)) * hp) / 2;
  }
  function empPower(S, e) { return S.fleets.filter(f => f.o === e.id && isMil(f)).reduce((s, f) => s + fleetPower(S, f), 0); }
  function speed(S, f) {
    const e = S.emp[f.o];
    let sp = Math.min(...f.ships.map(s => D.HULLS[s.h].speed));
    if (f.ships.every(s => s.h === 'scout')) sp += e.mods.scoutSpeed || 0;
    sp += e.mods.speed || 0;
    const h = heroOf(S, f); if (h && h.cls === 'explorer') sp += 1;
    return sp;
  }
  const heroOf = (S, f) => f.hero >= 0 ? S.heroes.find(h => h.id === f.hero) : null;
  const troops = (S, f) => f.ships.reduce((s, x) => s + D.HULLS[x.h].troops, 0) * (1 + (S.emp[f.o].mods.troops || 0));
  function path(S, from, to) {
    if (from === to) return [];
    const prev = new Array(S.sys.length).fill(-2); prev[from] = -1; const q = [from];
    for (let i = 0; i < q.length; i++) { const a = q[i]; if (a === to) break; for (const b of S.sys[a].lanes) if (prev[b] === -2) { prev[b] = a; q.push(b); } }
    if (prev[to] === -2) return null;
    const p = []; for (let v = to; v !== from; v = prev[v]) p.unshift(v);
    return p;
  }
  function hops(S, from) { return GEN.hops(S, from); }
  function moveFleet(S, f, to) { const p = path(S, f.sys, to); if (!p) return '길이 없습니다'; f.path = p; if (f.ord && f.ord.k !== 'colonize') f.ord = null; return null; }
  function mergeHere(S, f) {
    const cap = S.emp[f.o].mods.fleetCap;
    let n = 0;
    for (const g of S.fleets) {
      if (g === f || g.o !== f.o || g.sys !== f.sys || isCiv(g) !== isCiv(f)) continue;
      while (g.ships.length && f.ships.length < cap) { f.ships.push(g.ships.shift()); n++; }
      if (!g.ships.length && g.hero >= 0 && f.hero < 0) { f.hero = g.hero; const h = S.heroes.find(x => x.id === g.hero); if (h) h.at = { f: f.id }; g.hero = -1; }
    }
    cleanup(S);
    return n;
  }
  function splitFleet(S, f) {
    if (f.ships.length < 2) return null;
    const g = newFleet(S, f.o, f.sys, []); g.ships = f.ships.splice(Math.ceil(f.ships.length / 2));
    return g;
  }
  function cleanup(S) {
    for (const f of S.fleets) if (!f.ships.length && f.hero >= 0) { const h = S.heroes.find(x => x.id === f.hero); if (h) h.at = null; f.hero = -1; }
    S.fleets = S.fleets.filter(f => f.ships.length);
  }

  /* ── 전쟁 관계 ── */
  const rel = (S, a, b) => S.emp[a].rel[b];
  function atWar(S, a, b) { if (a === b || a < 0 || b < 0) return false; return rel(S, a, b).state === 'war'; }
  const atAnyWar = (S, a) => S.emp.some(o => o.alive && o.id !== a && atWar(S, a, o.id));

  /* ── 시야 ── */
  function computeVis(S) {
    S.vis = S.emp.map(() => new Uint8Array(S.sys.length));
    for (const sy of S.sys) if (sy.owner >= 0) { const v = S.vis[sy.owner]; v[sy.id] = 1; for (const l of sy.lanes) v[l] = 1; if (sy.imps.includes('observ')) for (const l of sy.lanes) for (const l2 of S.sys[l].lanes) v[l2] = 1; }
    for (const f of S.fleets) { const v = S.vis[f.o]; if (!v) continue; v[f.sys] = 1; if (f.ships.some(s => s.h === 'scout') || S.emp[f.o].fac === 'kesh') for (const l of S.sys[f.sys].lanes) v[l] = 1; }
    for (const e of S.emp) { const v = S.vis[e.id]; for (const sy of S.sys) if (v[sy.id] && (S.fleets.some(f => f.o === e.id && f.sys === sy.id) || sy.owner === e.id)) sy.known |= 1 << e.id; }
    // 접촉
    for (const e of S.emp) for (const o of S.emp) {
      if (e === o || !e.alive || !o.alive || e.rel[o.id].state !== 'none') continue;
      const v = S.vis[e.id];
      if (S.sys.some(sy => v[sy.id] && sy.owner === o.id) || S.fleets.some(f => f.o === o.id && v[f.sys])) {
        e.rel[o.id].state = o.rel[e.id].state = 'neutral';
        if (e.id === 0 || o.id === 0) { const x = e.id === 0 ? o : e; log(S, `첫 접촉: <b>${x.name}</b>`, 'ev'); note(S, { kind: 'contact', id: x.id }); }
      }
    }
  }

  /* ── 생산 대기열 ── */
  function shipCost(S, e, h) { return Math.round(D.HULLS[h].cost * (1 + (e.mods.shipCost || 0))); }
  function colCost(S, sy) { return 40 + 25 * sy.pl.filter(id => S.planets[id].col).length; }
  function buildOptions(S, sy) {
    const e = S.emp[sy.owner], out = [];
    for (const id of sy.pl) { const p = S.planets[id]; if (!p.col && canSettle(e, p) && !sy.q.some(x => x.k === 'col' && x.p === id)) out.push({ k: 'col', p: id, cost: colCost(S, sy) }); }
    for (const k in D.IMP) {
      const I = D.IMP[k];
      if (sy.imps.includes(k) || sy.q.some(x => x.k === 'imp' && x.id === k)) continue;
      const t = Object.keys(D.TECHS).find(t => D.TECHS[t].imp === k);
      if (t && !ok(e, t)) continue;
      if (I.wonder && S.sys.some(s => s.q.some(x => x.id === k && s.owner === e.id))) continue;
      out.push({ k: 'imp', id: k, cost: I.cost });
    }
    for (const h in D.HULLS) {
      const t = Object.keys(D.TECHS).find(t => D.TECHS[t].hull === h);
      if (t && !ok(e, t)) continue;
      out.push({ k: 'ship', id: h, cost: shipCost(S, e, h), res: D.HULLS[h].res });
    }
    return out;
  }
  function weapons(e) { return Object.keys(D.WPN).filter(w => (e.mods[D.WPN[w].lv] || 0) >= 1); }
  function bestWeapon(e) { return weapons(e).sort((a, b) => (e.mods[D.WPN[b].lv] || 0) - (e.mods[D.WPN[a].lv] || 0))[0] || 'kinetic'; }
  function enqueue(S, sy, opt, w) {
    const e = S.emp[sy.owner];
    if (sy.outpost > 0) return '전초 기지는 아직 생산할 수 없습니다';
    if (opt.k === 'ship') {
      const H = D.HULLS[opt.id];
      for (const r in H.res || {}) if ((e.strat[r] || 0) < H.res[r]) return `${D.STRAT[r].n}이(가) 모자랍니다`;
      if (H.unique && (S.fleets.some(f => f.o === e.id && f.ships.some(s => s.h === opt.id)) || S.sys.some(s => s.owner === e.id && s.q.some(x => x.id === opt.id)))) return '하나만 가질 수 있습니다';
      for (const r in H.res || {}) e.strat[r] -= H.res[r];
    }
    sy.q.push({ k: opt.k, id: opt.id, p: opt.p, cost: opt.cost, prog: 0, w: w || (opt.k === 'ship' ? bestWeapon(e) : null), res: opt.k === 'ship' ? D.HULLS[opt.id].res : null });
    return null;
  }
  function cancelQ(S, sy, i) { const it = sy.q[i]; if (!it) return; const e = S.emp[sy.owner]; for (const r in it.res || {}) e.strat[r] += it.res[r]; sy.q.splice(i, 1); }
  function buyCost(S, sy, it) { return Math.ceil((it.cost - it.prog) * 2 * (1 + (S.emp[sy.owner].mods.buyout || 0))); }
  function buyout(S, sy) {
    const it = sy.q[0], e = S.emp[sy.owner]; if (!it) return '대기열이 비었습니다';
    const c = buyCost(S, sy, it); if (e.res.cred < c) return '크레딧이 모자랍니다';
    e.res.cred -= c; it.prog = it.cost; it.bought = true;
    return null;
  }
  function complete(S, sy, it) {
    const e = S.emp[sy.owner];
    if (it.k === 'col') { const p = S.planets[it.p]; p.col = true; p.pops = Math.max(p.pops, 1); log(S, `${p.name}에 정착했습니다.`, 'good', sy.id, [e.id]); }
    else if (it.k === 'imp') {
      sy.imps.push(it.id);
      if (it.id === 'gate') { log(S, `<b>${e.name}</b>이(가) 차원 관문을 완성했습니다!`, 'ev', sy.id); S.wonder = e.id; }
      else log(S, `${sy.name}: ${D.IMP[it.id].n} 완공`, 'good', sy.id, [e.id]);
    } else {
      const H = D.HULLS[it.id];
      let f = !H.civ ? S.fleets.find(g => g.o === e.id && g.sys === sy.id && isMil(g) && !g.path.length && g.ships.length < e.mods.fleetCap) : null;
      if (!f) f = newFleet(S, e.id, sy.id, []);
      f.ships.push(newShip(S, e.id, it.id, it.w));
      log(S, `${sy.name}: ${H.n} 건조 → ${f.n}`, 'good', sy.id, [e.id]);
    }
  }

  /* ── 연구 ── */
  function eraOpen(e, era) { if (era <= 1) return true; return Object.keys(e.tech).filter(t => D.TECHS[t].era === era - 1).length >= D.ERA_NEED; }
  function techCost(S, e, id) { const T = D.TECHS[id]; const known = Object.keys(e.tech).filter(t => D.TECHS[t].era === T.era).length; return Math.round(D.ERA_COST[T.era] * (1 + 0.07 * known) * (S.opt.size === 'large' ? 1.15 : S.opt.size === 'small' ? 0.85 : 1)); }
  const techAvail = (e, id) => !e.tech[id] && eraOpen(e, D.TECHS[id].era);
  function research(S, e, sci) {
    e.prog += sci;
    let guard = 0;
    while (guard++ < 4) {
      e.rq = e.rq.filter(id => !e.tech[id]);
      if (!e.rq.length && e.ai) aiPickTech(S, e);
      const id = e.rq[0]; if (!id || !techAvail(e, id)) { if (id && !techAvail(e, id)) e.rq.shift(); break; }
      const c = techCost(S, e, id); if (e.prog < c) break;
      e.prog -= c; e.tech[id] = 1; e.rq.shift();
      recalcMods(S, e);
      if (e.id === 0) { log(S, `연구 완료: <b>${D.TECHS[id].n}</b> — ${D.TECHS[id].d}`, 'good'); note(S, { kind: 'toast', m: `⚛ ${D.TECHS[id].n} 연구 완료`, cls: 'good' }); }
    }
  }
  function aiPickTech(S, e) {
    const F = D.FACTIONS[e.fac];
    const av = Object.keys(D.TECHS).filter(id => techAvail(e, id));
    if (!av.length) return;
    const id = wpick(av, t => {
      const T = D.TECHS[t]; let w = 1 + (6 - T.era) * 0.3;
      if (T.q === 'mil') w += F.aggr * 2; if (T.q === 'sci' && e.fac === 'silene') w += 1.5;
      if (T.imp && !D.IMP[T.imp].wonder) w += 1; if (T.hull) w += 1.2; if (t === 'x1a' || t === 'e1c' || t === 'e1b') w += 2;
      if (T.imp === 'gate') w += 3;
      return w;
    }, () => srnd(S));
    e.rq.push(id);
  }

  /* ── 영웅 ── */
  function refreshPool(S) {
    const r = () => srnd(S);
    S.pool = [];
    const usedN = new Set(S.heroes.map(h => h.n));
    for (let i = 0; i < 3; i++) {
      const names = D.HERO_NAMES.filter(n => !usedN.has(n) && !S.pool.some(p => p.n === n));
      if (!names.length) break;
      S.pool.push({ n: pick(names, r), cls: pick(Object.keys(D.HERO), r), lvl: 1 + Math.floor(r() * 2) });
    }
  }
  function heroCost(S, e) { return 120 + 90 * S.heroes.filter(h => h.o === e.id).length; }
  function hire(S, e, i, free) {
    const p = S.pool[i]; if (!p) return '없는 영웅입니다';
    if (S.heroes.filter(h => h.o === e.id).length >= e.mods.heroes) return '영웅 자리가 없습니다';
    const c = heroCost(S, e); if (!free && e.res.cred < c) return '크레딧이 모자랍니다';
    if (!free) e.res.cred -= c;
    S.heroes.push({ id: S.seq.hero++, n: p.n, cls: p.cls, lvl: p.lvl, xp: 0, o: e.id, at: null });
    S.pool.splice(i, 1);
    return null;
  }
  function assignHero(S, h, target) {
    if (h.at) { if (h.at.f) { const f = S.fleets.find(x => x.id === h.at.f); if (f) f.hero = -1; } if (h.at.s != null) S.sys[h.at.s].gov = -1; }
    h.at = null;
    if (!target) return;
    if (target.f) { const f = S.fleets.find(x => x.id === target.f); if (f.hero >= 0) assignHero(S, S.heroes.find(x => x.id === f.hero), null); f.hero = h.id; h.at = { f: f.id }; }
    else { const sy = S.sys[target.s]; if (sy.gov >= 0) assignHero(S, S.heroes.find(x => x.id === sy.gov), null); sy.gov = h.id; h.at = { s: sy.id }; }
  }
  function heroXp(S, h, x) { h.xp += x; while (h.xp >= 100 * h.lvl && h.lvl < 8) { h.xp -= 100 * h.lvl; h.lvl++; if (h.o === 0) log(S, `영웅 <b>${h.n}</b>이(가) ${h.lvl}등급이 되었습니다.`, 'good'); } }

  /* ── 전투 ── */
  function battleCards(S, e) { return Object.keys(D.CARDS).filter(c => !D.CARDS[c].tech || ok(e, D.CARDS[c].tech)); }
  function aiCard(S, e, mine, theirs) {
    const cs = battleCards(S, e);
    if (mine < theirs * 0.45) return 'retreat';
    return pick(cs.filter(c => c !== 'retreat'), () => srnd(S));
  }
  function resolveBattle(S, sysId, A, B, cardA, cardB) {
    // A, B: {o, fleets}
    const sides = [{ ...A, card: cardA }, { ...B, card: cardB }];
    for (const s of sides) { s.e = S.emp[s.o]; s.hero = s.fleets.map(f => heroOf(S, f)).filter(Boolean).sort((a, b) => b.lvl - a.lvl)[0] || null; s.start = s.fleets.reduce((n, f) => n + f.ships.length, 0); s.hpStart = s.fleets.reduce((n, f) => n + f.ships.reduce((m, x) => m + x.hp, 0), 0); }
    const eff = (s, o) => { const C = D.CARDS[s.card]; if (!C) return null; if (D.CARDS[o.card] && D.CARDS[o.card].cancel) return null; if (D.CARDS[o.card] && D.CARDS[o.card].beats === s.card) return null; return C; };
    const phases = [];
    for (let ph = 0; ph < 3; ph++) {
      const dmg = [0, 0];
      for (let i = 0; i < 2; i++) {
        const s = sides[i], o = sides[1 - i];
        if (s.gone) continue;
        const C = eff(s, o);
        let k = 1 + (s.e.mods.atk || 0) + (C ? C.ph[ph] : 0);
        if (s.hero) k += s.hero.cls === 'admiral' ? 0.1 + 0.05 * s.hero.lvl : s.hero.cls === 'explorer' ? 0.04 * s.hero.lvl : 0;
        const byW = {};
        for (const f of s.fleets) for (const sh of f.ships) if (sh.hp > 0) byW[sh.w] = (byW[sh.w] || 0) + shipDmg(s.e, sh, ph) * k;
        // 상대 방어
        const oc = eff(o, s), taken = 1 + (oc && oc.taken ? oc.taken : 0) - (o.hero && o.hero.cls === 'admiral' ? 0.05 + 0.03 * o.hero.lvl : 0);
        for (const w in byW) dmg[i] += byW[w] * Math.max(0.35, 1 - 0.12 * (o.e.mods[D.WPN[w].def] || 0)) * taken * (0.85 + srnd(S) * 0.3);
      }
      for (let i = 0; i < 2; i++) {
        const o = sides[1 - i]; if (o.gone || !dmg[i]) continue;
        const ships = o.fleets.flatMap(f => f.ships).filter(x => x.hp > 0);
        let left = dmg[i];
        for (let g = 0; g < 40 && left > 0 && ships.some(x => x.hp > 0); g++) {
          const alive = ships.filter(x => x.hp > 0), t = alive[Math.floor(srnd(S) * alive.length)];
          const hit = Math.min(t.hp, Math.max(left / Math.max(1, alive.length / 2), 20));
          t.hp -= hit; left -= hit;
        }
      }
      // 지원함 수리
      for (const s of sides) { const sup = s.fleets.flatMap(f => f.ships).filter(x => x.hp > 0 && D.HULLS[x.h].repair).length; if (sup) for (const f of s.fleets) for (const x of f.ships) if (x.hp > 0) x.hp = Math.min(hullHp(s.e, x.h), x.hp + hullHp(s.e, x.h) * D.HULLS.support.repair * sup / 2); }
      phases.push({ dmg, alive: sides.map(s => s.fleets.reduce((n, f) => n + f.ships.filter(x => x.hp > 0).length, 0)), hp: sides.map(s => s.fleets.reduce((n, f) => n + f.ships.reduce((m, x) => m + Math.max(0, x.hp), 0), 0)) });
      for (const s of sides) if (ph === 0 && D.CARDS[s.card] && D.CARDS[s.card].retreat) s.gone = true;
    }
    // 정리
    const res = { sys: sysId, sides: sides.map(s => ({ o: s.o, card: s.card, start: s.start, hpStart: s.hpStart, lost: 0, retreat: !!s.gone })), phases };
    sides.forEach((s, i) => {
      for (const f of s.fleets) { const b = f.ships.length; f.ships = f.ships.filter(x => x.hp > 0); res.sides[i].lost += b - f.ships.length; }
      if (s.gone) for (const f of s.fleets) { if (f.ships.length) { f.sys = retreatTo(S, f); f.path = []; } }
      if (s.hero) heroXp(S, s.hero, 30);
    });
    const alive = sides.map(s => s.fleets.reduce((n, f) => n + f.ships.length, 0));
    res.winner = alive[0] && !alive[1] ? 0 : alive[1] && !alive[0] ? 1 : sides[0].gone ? 1 : sides[1].gone ? 0 : (phases[2].hp[0] / Math.max(1, sides[0].hpStart) > phases[2].hp[1] / Math.max(1, sides[1].hpStart) ? 0 : 1);
    cleanup(S);
    const nm = S.sys[sysId].name;
    log(S, `${nm} 전투: ${lname(S, sides[0].o)} (${res.sides[0].lost}척 손실) vs ${lname(S, sides[1].o)} (${res.sides[1].lost}척 손실) — ${lname(S, sides[res.winner].o)} 우세`, sides.some(s => s.o === 0) ? (sides[res.winner].o === 0 ? 'good' : 'bad') : '', sysId, [sides[0].o, sides[1].o]);
    return res;
  }
  function retreatTo(S, f) {
    const sy = S.sys[f.sys];
    const own = sy.lanes.find(l => S.sys[l].owner === f.o) ?? (f.prev !== f.sys ? f.prev : sy.lanes[0]);
    return own;
  }

  /* ── 턴 끝 ── */
  async function endTurn(S, chooseCard) {
    if (S.lost || S.over) return;
    S.battles = [];
    for (const e of S.emp) if (e.alive && e.ai) { try { aiTurn(S, e); } catch (err) { console.error(err); } }
    if (S.autoPlayer && S.emp[0].alive) aiTurn(S, S.emp[0]);
    // 이동
    for (const f of S.fleets) f.mp = speed(S, f);
    for (let step = 0; step < 6; step++) {
      let moved = false;
      for (const f of S.fleets) {
        if (!f.path.length || f.mp <= 0) continue;
        const nx = f.path[0];
        f.prev = f.sys; f.sys = nx; f.path.shift(); f.mp--; moved = true;
        if (isMil(f) && S.fleets.some(g => g.sys === nx && g.o !== f.o && atWar(S, f.o, g.o) && isMil(g))) { f.path = []; }
      }
      if (!moved) break;
    }
    computeVis(S);
    // 전투
    const seen = new Set();
    for (const sy of S.sys) {
      const here = S.fleets.filter(f => f.sys === sy.id);
      const owners = [...new Set(here.map(f => f.o))];
      for (const a of owners) for (const b of owners) {
        if (a >= b || !atWar(S, a, b) || seen.has(sy.id)) continue;
        const A = { o: a, fleets: here.filter(f => f.o === a) }, B = { o: b, fleets: here.filter(f => f.o === b) };
        if (!A.fleets.some(isMil) && !B.fleets.some(isMil)) continue;
        seen.add(sy.id);
        // 군함이 없는 쪽은 바로 격침
        if (!A.fleets.some(isMil) || !B.fleets.some(isMil)) {
          const victim = A.fleets.some(isMil) ? B : A, hunter = victim === A ? B : A;
          for (const f of victim.fleets) f.ships = [];
          cleanup(S);
          log(S, `${sy.name}: ${lname(S, hunter.o)}의 함대가 ${lname(S, victim.o)}의 민간선을 격침했습니다.`, victim.o === 0 ? 'bad' : '', sy.id, [a, b]);
          continue;
        }
        const pA = A.fleets.reduce((s, f) => s + fleetPower(S, f), 0), pB = B.fleets.reduce((s, f) => s + fleetPower(S, f), 0);
        let cA = S.emp[a].ai || S.autoPlayer ? aiCard(S, S.emp[a], pA, pB) : null, cB = S.emp[b].ai || S.autoPlayer ? aiCard(S, S.emp[b], pB, pA) : null;
        if (!cA || !cB) {
          const mine = a === 0 ? A : B, them = a === 0 ? B : A;
          const c = chooseCard ? await chooseCard({ sys: sy.id, mine, them, pm: a === 0 ? pA : pB, pt: a === 0 ? pB : pA, cards: battleCards(S, S.emp[0]) }) : 'volley';
          if (a === 0) cA = c; else cB = c;
        }
        const res = resolveBattle(S, sy.id, A, B, cA, cB);
        if (a === 0 || b === 0) S.battles.push(res);
      }
    }
    // 정착
    for (const f of S.fleets.slice()) {
      if (!f.ord || f.ord.k !== 'colonize' || f.path.length || f.sys !== f.ord.sys) continue;
      const sy = S.sys[f.sys], e = S.emp[f.o];
      if (sy.owner < 0 && !sy.minor && !S.fleets.some(g => g.sys === sy.id && atWar(S, f.o, g.o) && isMil(g))) {
        sy.owner = e.id; sy.outpost = Math.max(2, 6 + (e.mods.colonyTime || 0)); sy.q = []; sy.imps = []; sy.food = 0; sy.known |= 1 << e.id;
        const si = f.ships.findIndex(s => s.h === 'colony'); f.ships.splice(si, 1); cleanup(S);
        log(S, `${sy.name}에 전초 기지를 세웠습니다.`, 'good', sy.id, [e.id]); S.ver++;
      } else { f.ord = null; if (e.id === 0) log(S, `${sy.name}: 정착할 수 없습니다.`, 'bad', sy.id); }
    }
    // 포위
    sieges(S);
    // 경제
    for (const e of S.emp) if (e.alive) economy(S, e);
    minors(S);
    diplomacy(S);
    for (const e of S.emp) if (e.alive && e.apprHit && --e.apprHit.t <= 0) e.apprHit = null;
    if (S.turn % 10 === 0) refreshPool(S);
    for (const h of S.heroes) if (h.at && h.at.s != null) heroXp(S, h, 4);
    if (!S.autoPlayer && S.turn > 4 && srnd(S) < 0.08) note(S, { kind: 'event', i: Math.floor(srnd(S) * D.EVENTS.length) });
    S.turn++;
    recalc(S);
    victory(S);
  }
  function sieges(S) {
    for (const sy of S.sys) {
      const tgtOwner = sy.minor ? -9 : sy.owner;
      if (tgtOwner === -1) { sy.siege = null; continue; }
      const att = S.fleets.filter(f => f.sys === sy.id && isMil(f) && (sy.minor ? (sy.minor.hostile[f.o]) : atWar(S, f.o, sy.owner)));
      const defenders = sy.minor ? [] : S.fleets.filter(f => f.sys === sy.id && f.o === sy.owner && isMil(f));
      const max = defMax(S, sy);
      if (att.length && !defenders.length) {
        const by = att[0].o;
        const pw = att.filter(f => f.o === by).reduce((s, f) => s + f.ships.reduce((m, x) => m + D.HULLS[x.h].wpn, 0), 0) * 9;
        if (sy.minor) sy.minor.def = Math.max(0, sy.minor.def - pw); else sy.def = Math.max(0, sy.def - pw);
        sy.siege = { by, t: (sy.siege && sy.siege.by === by ? sy.siege.t : 0) + 1 };
        if ((sy.minor ? sy.minor.def : sy.def) <= 0 && (S.emp[by].ai || S.autoPlayer)) invade(S, sy, by);
      } else {
        sy.siege = null;
        if (sy.minor) sy.minor.def = Math.min(max, sy.minor.def + max * 0.15); else sy.def = Math.min(max, (sy.def || 0) + max * 0.15);
      }
      if (!sy.minor && sy.def > max) sy.def = max;
    }
  }
  function invade(S, sy, by) {
    if ((sy.minor ? sy.minor.def : sy.def) > 0) return '방어가 아직 남아 있습니다';
    const T = S.fleets.filter(f => f.sys === sy.id && f.o === by && isMil(f)).reduce((s, f) => s + troops(S, f), 0), G = garrison(S, sy);
    if (T <= G) { if (by === 0) log(S, `${sy.name} 침공 실패: 병력 ${Math.round(T)} < 수비대 ${Math.round(G)}`, 'bad', sy.id); return `병력이 모자랍니다 (${Math.round(T)} / ${Math.round(G)})`; }
    const old = sy.owner, e = S.emp[by];
    if (sy.minor) {
      const M = D.MINORS[sy.minor.idx]; sy.minor = null;
      for (const k in M.mods) e.minorMods[k] = (e.minorMods[k] || 0) + M.mods[k] * 0.5;
      log(S, `소수 문명 <b>${M.n}</b>을(를) 무력으로 병합했습니다.`, 'ev', sy.id, [by]);
      for (const o of S.emp) if (o !== e && o.alive && o.rel[by]) o.rel[by].hist -= o.fac === 'aurel' ? 20 : 8;
    } else {
      S.emp[old].lostSys++;
      log(S, `${lname(S, by)}이(가) <b>${sy.name}</b>을(를) 점령했습니다!`, by === 0 ? 'good' : old === 0 ? 'bad' : '', sy.id, [by, old]);
      if (sy.gov >= 0) { const h = S.heroes.find(x => x.id === sy.gov); if (h) assignHero(S, h, null); }
    }
    sy.owner = by; sy.q = []; sy.siege = null; sy.def = defMax(S, sy) * 0.3; if (sy.outpost > 0) sy.outpost = 1;
    const wasCap = sy.cap; sy.cap = false;
    for (const id of sy.pl) { const p = S.planets[id]; if (p.col) p.pops = Math.max(1, p.pops - 1); }
    if (old >= 0) {
      const oe = S.emp[old];
      if (wasCap) { const nc = mySys(S, oe).sort((a, b) => sysPops(S, b) - sysPops(S, a))[0]; if (nc) { nc.cap = true; oe.cap = nc.id; } }
      if (!mySys(S, oe).length) { oe.alive = false; S.fleets = S.fleets.filter(f => f.o !== old); for (const h of S.heroes) if (h.o === old) h.o = -1; log(S, `<b>${oe.name}</b>이(가) 멸망했습니다.`, 'ev'); if (old === 0) { S.lost = true; note(S, { kind: 'defeat' }); } }
    }
    S.ver++;
    return null;
  }
  function economy(S, e) {
    let cred = 0, sci = 0, inf = 0, up = 0, popsT = 0, foodT = 0, indT = 0;
    e.approval = approval(S, e);
    for (const sy of mySys(S, e)) {
      if (sy.outpost > 0) { sy.outpost--; if (sy.outpost === 0) settleOutpost(S, sy, e); continue; }
      const y = yields(S, sy); sy._y = y;
      cred += y.cred; sci += y.sci; inf += y.inf; popsT += y.pops; foodT += y.food; indT += y.ind;
      // 성장
      const surplus = y.food - y.cons;
      sy.food += surplus > 0 ? surplus * y.growth : surplus;
      const need = growNeed(y.pops);
      if (sy.food >= need) {
        const room = sy.pl.map(id => S.planets[id]).filter(p => p.col && p.pops < maxPop(S, e, p)).sort((a, b) => D.PLANETS[b.t].y[0] + D.PLANETS[b.t].y[1] - D.PLANETS[a.t].y[0] - D.PLANETS[a.t].y[1])[0];
        if (room) { room.pops++; sy.food -= need; } else sy.food = need;
      } else if (sy.food < -need / 2) { const p = sy.pl.map(id => S.planets[id]).filter(p => p.col && p.pops > 1)[0]; if (p) { p.pops--; if (e.id === 0) log(S, `${sy.name}에서 굶주림으로 인구가 줄었습니다.`, 'bad', sy.id); } sy.food = 0; }
      // 생산
      let ind = y.ind;
      while (sy.q.length && ind > 0) {
        const it = sy.q[0], need2 = it.cost - it.prog, use = Math.min(need2, ind);
        it.prog += use; ind -= use;
        if (it.prog >= it.cost) { sy.q.shift(); complete(S, sy, it); } else break;
      }
      if (!sy.q.length && ind > 0) cred += ind * 0.25;
      if (sy.q[0] && sy.q[0].prog >= sy.q[0].cost) { const it = sy.q.shift(); complete(S, sy, it); }
      for (const k of sy.imps) up += D.IMP[k].up;
      // 방어
      if (!sy.siege) sy.def = Math.min(defMax(S, sy), (sy.def || 0) + defMax(S, sy) * 0.15);
      // 자원
      if (sy.imps.includes('mining')) for (const id of sy.pl) { const p = S.planets[id]; if (p.dep && p.dep.strat) e.strat[p.dep.k] += p.dep.amt; }
    }
    if (e.mods.synth) { e.strat.titan++; e.strat.flux++; }
    for (const f of S.fleets) if (f.o === e.id) for (const s of f.ships) up += D.HULLS[s.h].up;
    // 협정
    let resT = 0;
    for (const id in e.rel) { const r = e.rel[id]; if (!S.emp[id].alive) continue; if (r.tr.trade) cred += 4 + popsT * 0.05; if (r.tr.research) resT++; }
    sci *= 1 + 0.06 * Math.min(3, resT);
    const polCost = e.pol.reduce((s, p) => s + D.POLICY[p].cost, 0);
    e.net = { cred: cred - up, sci, inf: inf - polCost, up, pops: popsT, food: foodT, ind: indT, gross: cred };
    e.res.cred += cred - up; e.credEarned += Math.max(0, cred);
    e.res.inf += inf - polCost;
    if (e.res.inf < 0) { e.res.inf = 0; if (e.pol.length) { e.pol.pop(); recalcMods(S, e); if (e.id === 0) log(S, '영향력이 모자라 정책 하나가 해제되었습니다.', 'bad'); } }
    if (e.res.cred < 0) {
      // 파산: 가장 비싼 함선부터 해체
      const f = S.fleets.filter(x => x.o === e.id && isMil(x)).sort((a, b) => b.ships.length - a.ships.length)[0];
      if (f) { f.ships.pop(); cleanup(S); if (e.id === 0) log(S, '크레딧이 바닥나 함선 한 척이 해체되었습니다.', 'bad'); }
      e.res.cred = 0;
    }
    research(S, e, sci);
    e.score = Math.round(popsT * 5 + mySys(S, e).length * 10 + Object.keys(e.tech).length * 6 + empPower(S, e) / 20 + e.credEarned / 150);
  }
  function settleOutpost(S, sy, e) {
    const p = sy.pl.map(id => S.planets[id]).filter(p => canSettle(e, p)).sort((a, b) => (D.SIZES[b.size].pop + D.PLANETS[b.t].y[0]) - (D.SIZES[a.size].pop + D.PLANETS[a.t].y[0]))[0];
    if (p) { p.col = true; p.pops = Math.max(1, p.pops); }
    sy.def = defMax(S, sy) * 0.5;
    log(S, `${sy.name} 전초 기지가 식민지가 되었습니다.${p ? ` (${p.name})` : ' (살 수 있는 행성이 없어 인구 없음)'}`, 'good', sy.id, [e.id]);
  }

  /* ── 소수 문명 ── */
  function minorContact(S, e, sy) { return sy.lanes.some(l => S.sys[l].owner === e.id) || S.fleets.some(f => f.o === e.id && f.sys === sy.id); }
  function befriend(S, e, sy) {
    if (!sy.minor) return '소수 문명이 없습니다';
    if (!minorContact(S, e, sy)) return '우리 영토와 맞닿거나 함대가 가 있어야 합니다';
    if (e.res.inf < 20) return '영향력이 모자랍니다 (20)';
    e.res.inf -= 20;
    sy.minor.rel[e.id] = (sy.minor.rel[e.id] || 0) + 16 * (1 + (e.mods.minor || 0));
    if (sy.minor.rel[e.id] >= 100) {
      const M = D.MINORS[sy.minor.idx]; sy.minor = null; sy.owner = e.id; sy.def = defMax(S, sy); sy.q = []; sy.known |= 1 << e.id;
      for (const k in M.mods) e.minorMods[k] = (e.minorMods[k] || 0) + M.mods[k];
      recalcMods(S, e);
      log(S, `소수 문명 <b>${M.n}</b>이(가) ${e.name}에 평화롭게 합류했습니다. (${SDmod(M.mods)})`, 'ev', sy.id, [e.id]);
      S.ver++;
    }
    return null;
  }
  const SDmod = m => Object.entries(m).map(([k, v]) => `${({ sci: '과학', ind: '생산', cred: '크레딧', inf: '영향력', food: '식량', atk: '함선 공격', approval: '만족도' })[k]} +${k === 'approval' ? v : Math.round(v * 100) + '%'}`).join(', ');
  function attackMinor(S, e, sy) { if (!sy.minor) return '소수 문명이 없습니다'; sy.minor.hostile[e.id] = true; return null; }
  function minors(S) { for (const sy of S.sys) if (sy.minor) for (const k in sy.minor.rel) sy.minor.rel[k] = Math.max(0, sy.minor.rel[k] - 1.5); }

  /* ── 외교 ── */
  function borderCount(S, a, b) { let n = 0; for (const sy of S.sys) if (sy.owner === a && sy.lanes.some(l => S.sys[l].owner === b)) n++; return n; }
  function opinionParts(S, a, b) {
    const A = S.emp[a], B = S.emp[b], r = A.rel[b], L = [];
    const FA = D.FACTIONS[A.fac];
    if (FA.aggr > 0.6) L.push(['호전적인 성향', -10]); else if (FA.aggr < 0.25) L.push(['온건한 성향', 10]);
    if (A.fac === B.fac) L.push(['같은 뿌리', 15]);
    const bc = borderCount(S, a, b); if (bc) L.push(['국경 마찰', -Math.min(24, bc * 3)]);
    if (r.state === 'war') L.push(['전쟁 중', -60]); else if (r.state === 'peace') L.push(['평화 협정', 15]); else if (r.state === 'alliance') L.push(['동맹', 35]);
    if (r.tr.research) L.push(['연구 협정', 8]); if (r.tr.trade) L.push(['교역 협정', 10]);
    if (r.hist) L.push(['지난 일들', Math.round(r.hist)]);
    const pa = empPower(S, A), pb = empPower(S, B);
    if (pb > pa * 2 && D.FACTIONS[B.fac].aggr > 0.5) L.push(['위협', -12]);
    if (B.fac === 'aurel') L.push(['아우렐의 외교술', 8]);
    return L;
  }
  function diplomacy(S) {
    for (const A of S.emp) if (A.alive) for (const id in A.rel) {
      const r = A.rel[id]; if (r.state === 'none' || !S.emp[id].alive) continue;
      const tgt = opinionParts(S, A.id, +id).reduce((s, x) => s + x[1], 0);
      r.op += (tgt - r.op) * 0.25;
      if (r.hist) r.hist = r.hist > 0 ? Math.max(0, r.hist - 1) : Math.min(0, r.hist + 1);
      if (r.state === 'war') r.warT = (r.warT || 0) + 1;
    }
  }
  function setState(S, a, b, st) {
    const A = S.emp[a].rel[b], B = S.emp[b].rel[a];
    const prev = A.state;
    A.state = B.state = st;
    if (st === 'war') { A.tr = {}; B.tr = {}; A.warT = B.warT = 0; S.emp[a].wars++; }
    if (prev === 'war' && st !== 'war') { A.truce = B.truce = S.turn + 10; }
    if (a === 0 || b === 0) log(S, `${{ war: '⚔ 전쟁', peace: '평화 협정', alliance: '동맹', neutral: '중립' }[st]}: ${lname(S, a === 0 ? b : a)}`, st === 'war' ? 'bad' : 'good');
    S.ver++;
  }
  function canDeclare(S, a, b) {
    const r = S.emp[a].rel[b];
    if (r.state === 'none') return '접촉하지 않았습니다';
    if (r.state === 'war') return '이미 전쟁 중입니다';
    if (r.state === 'peace' || r.state === 'alliance') return '평화 협정·동맹을 먼저 파기해야 합니다';
    if (r.truce > S.turn) return `휴전 중입니다 (${r.truce - S.turn}턴)`;
    if (S.emp[a].res.inf < 30) return '영향력이 모자랍니다 (30)';
    return null;
  }
  function declareWar(S, a, b) {
    const why = canDeclare(S, a, b); if (why) return why;
    S.emp[a].res.inf -= 30;
    setState(S, a, b, 'war');
    S.emp[b].rel[a].hist -= 30;
    for (const o of S.emp) if (o.alive && o.id !== a && o.id !== b && o.rel[b] && o.rel[b].state === 'alliance' && o.rel[a].state !== 'none' && o.rel[a].state !== 'war') { setState(S, o.id, a, 'war'); log(S, `${o.name}이(가) 동맹 ${S.emp[b].name}을(를) 돕기 위해 참전했습니다.`, 'warn', -1, [o.id, a]); }
    if (b === 0) note(S, { kind: 'war', from: a });
    return null;
  }
  const PROPOSALS = { peace: { n: '평화 협정', from: ['war', 'neutral'] }, alliance: { n: '동맹', from: ['peace'] }, research: { n: '연구 협정', tr: 1 }, trade: { n: '교역 협정', tr: 1 } };
  function acceptance(S, from, to, k) {
    const A = S.emp[from], B = S.emp[to], r = B.rel[from], L = [['그들의 호감', Math.round(r.op)]];
    if (k === 'peace') {
      if (r.state === 'war') {
        L.push(['전쟁 기간', Math.min(30, (r.warT || 0) * 2)]);
        const ratio = empPower(S, A) / Math.max(1, empPower(S, B));
        L.push(['군사력 비', Math.round(clamp((ratio - 1) * 30, -40, 40))]);
        L.push(['그들이 잃은 성계', B.lostSys * 4]);
        L.push(['성향', -Math.round(D.FACTIONS[B.fac].aggr * 25)]);
        L.push(['기본', 10]);
      } else L.push(['요구 조건', -10]);
    } else if (k === 'alliance') L.push(['요구 조건', -55]);
    else { L.push(['요구 조건', -10]); if (r.state === 'war') L.push(['전쟁 중', -999]); if (!A.mods.treaties) L.push(['외교 의정서 필요', -999]); }
    return { score: L.reduce((s, x) => s + x[1], 0), parts: L };
  }
  function propose(S, from, to, k) {
    const a = acceptance(S, from, to, k);
    if (a.score < 0) { S.emp[to].rel[from].hist -= 2; return '거절당했습니다'; }
    if (k === 'peace') setState(S, from, to, 'peace');
    else if (k === 'alliance') setState(S, from, to, 'alliance');
    else { S.emp[from].rel[to].tr[k] = S.emp[to].rel[from].tr[k] = true; if (from === 0 || to === 0) log(S, `${PROPOSALS[k].n} 체결: ${lname(S, from === 0 ? to : from)}`, 'good'); }
    return null;
  }
  function breakPact(S, a, b) { setState(S, a, b, 'neutral'); S.emp[b].rel[a].hist -= 35; S.emp[a].rel[b].truce = S.emp[b].rel[a].truce = S.turn + 5; }
  function gift(S, a, b) { const c = 100; if (S.emp[a].res.cred < c) return '크레딧이 모자랍니다'; S.emp[a].res.cred -= c; S.emp[b].res.cred += c; S.emp[b].rel[a].hist += 12; return null; }

  /* ── AI ── */
  function aiTurn(S, e) {
    const F = D.FACTIONS[e.fac];
    if (!e.rq.length) aiPickTech(S, e);
    const mine = mySys(S, e), war = atAnyWar(S, e.id);
    // 정책
    if (e.approval < 40 && e.pol.includes('industry')) { e.pol = e.pol.filter(x => x !== 'industry'); recalcMods(S, e); }
    while (e.pol.length < e.mods.slots && e.net.inf > 3) {
      const pref = e.approval < 45 ? ['festival', 'frontier', 'science'] : war ? ['war', 'industry', 'science'] : e.approval < 55 ? ['festival', 'growth', 'science'] : e.fac === 'silene' ? ['science', 'growth'] : e.fac === 'thar' ? ['trade', 'science'] : ['industry', 'growth', 'science', 'trade', 'frontier'];
      const p = pref.find(x => !e.pol.includes(x)); if (!p) break; e.pol.push(p); recalcMods(S, e);
    }
    // 생산
    const colonyShips = S.fleets.filter(f => f.o === e.id && f.ships.some(s => s.h === 'colony')).length + mine.reduce((s, sy) => s + sy.q.filter(x => x.id === 'colony').length, 0);
    const scouts = S.fleets.filter(f => f.o === e.id && f.ships.every(s => s.h === 'scout')).length + mine.reduce((s, sy) => s + sy.q.filter(x => x.id === 'scout').length, 0);
    const targets = colonyTargets(S, e);
    const pw = empPower(S, e), threat = Math.max(0, ...S.emp.filter(o => o.alive && o !== e && e.rel[o.id].state !== 'none').map(o => empPower(S, o)));
    const wantMil = war ? 1.3 : 0.6 + F.aggr * 0.5;
    for (const sy of mine) {
      if (sy.outpost > 0 || sy.q.length >= 2) continue;
      const opts = buildOptions(S, sy), has = k => opts.find(o => o.k === 'imp' && o.id === k);
      const y = sy._y || yields(S, sy);
      let pickO = null;
      const ship = h => opts.find(o => o.k === 'ship' && o.id === h && Object.entries(o.res || {}).every(([r, v]) => e.strat[r] >= v));
      const econ = () => {
        const order = [e.approval < 55 ? 'dome' : null, 'factory', 'mining', 'lab', 'trade', 'hydro', war ? 'defense' : null, e.approval < 50 ? 'admin' : null, 'consul', 'elevator', 'gene', 'admin', 'resonance', 'exchange', 'observ', 'defense'];
        for (const k of order) { if (!k) continue; const o = has(k); if (o && !(k === 'mining' && !sy.pl.some(id => S.planets[id].dep)) && !(k === 'dome' && e.approval > 70) && !(k === 'defense' && !war && S.turn < 60)) return o; }
        return null;
      };
      const warship = () => ship('flagship') || ship('battleship') || ship('cruiser') || ship('destroyer') || ship('frigate');
      const lastWasShip = sy.lastShip && S.turn - sy.lastShip < 3;
      if (has('gate') && sy.cap) { pickO = has('gate'); log(S, `⚠ <b>${e.name}</b>이(가) ${sy.name}에서 차원 관문 건설을 시작했습니다!`, 'bad', sy.id); note(S, { kind: 'toast', m: `⚠ ${e.name}이(가) 차원 관문 건설을 시작했습니다`, cls: 'bad' }); }
      else if (scouts < 1 && sy.cap && S.turn < 60) pickO = ship('scout');
      else if ((war && pw < threat * 1.2 || pw < threat * 0.5) && y.ind >= 8 && !lastWasShip) pickO = warship();
      else if (targets.length > colonyShips && colonyShips < 2 && y.ind >= 6 && mySys(S, e).length < expandLimit(S, e) + 3 + (F.aggr < 0.5 ? 2 : 0)) pickO = ship('colony');
      if (!pickO) pickO = opts.find(o => o.k === 'col');
      if (!pickO) pickO = econ();
      if (!pickO && y.ind >= 6 && pw < threat * wantMil + 50) pickO = warship();
      if (pickO && pickO.k === 'ship' && pickO.id !== 'colony' && pickO.id !== 'scout') sy.lastShip = S.turn;
      if (pickO) enqueue(S, sy, pickO, pickO.k === 'ship' ? bestWeapon(e) : null);
    }
    // 즉시 구매
    const capSy = S.sys[e.cap];
    if (capSy && capSy.owner === e.id && capSy.q[0] && e.res.cred > 400 + buyCost(S, capSy, capSy.q[0])) buyout(S, capSy);
    for (const sy of mine.slice().sort((a, b) => sysPops(S, b) - sysPops(S, a))) { const it = sy.q[0]; if (it && !it.bought && e.res.cred > 600 + buyCost(S, sy, it)) buyout(S, sy); }
    // 영웅
    const myHeroes = S.heroes.filter(h => h.o === e.id);
    if (myHeroes.length < e.mods.heroes && S.pool.length && e.res.cred > heroCost(S, e) * 2.2) hire(S, e, 0);
    for (const h of S.heroes.filter(h => h.o === e.id && !h.at)) {
      if (h.cls === 'governor') { const sy = mySys(S, e).filter(s => s.gov < 0 && !s.outpost).sort((a, b) => sysPops(S, b) - sysPops(S, a))[0]; if (sy) assignHero(S, h, { s: sy.id }); }
      else { const f = S.fleets.filter(f => f.o === e.id && isMil(f) && f.hero < 0).sort((a, b) => fleetPower(S, b) - fleetPower(S, a))[0]; if (f) assignHero(S, h, { f: f.id }); }
    }
    // 정찰·식민
    for (const f of S.fleets.filter(f => f.o === e.id && isCiv(f) && !f.path.length)) {
      if (f.ships.some(s => s.h === 'colony')) {
        const taken = new Set(S.fleets.filter(g => g.o === e.id && g.ord && g.ord.k === 'colonize').map(g => g.ord.sys));
        const d = hops(S, f.sys);
        const t = targets.filter(t => !taken.has(t.sy.id) && d[t.sy.id] >= 0).sort((a, b) => (d[a.sy.id] * 2 - a.v) - (d[b.sy.id] * 2 - b.v))[0];
        if (t) { f.ord = { k: 'colonize', sys: t.sy.id }; moveFleet(S, f, t.sy.id); f.ord = { k: 'colonize', sys: t.sy.id }; }
      } else {
        const d = hops(S, f.sys), bit = 1 << e.id;
        const t = S.sys.filter(sy => !(sy.known & bit) && d[sy.id] > 0 && !S.fleets.some(g => g.o === e.id && g !== f && g.path.length && g.path[g.path.length - 1] === sy.id)).sort((a, b) => d[a.id] - d[b.id])[0];
        if (t) moveFleet(S, f, t.id);
      }
    }
    // 소수 문명
    if (e.res.inf > 45) { const sy = S.sys.find(sy => sy.minor && minorContact(S, e, sy) && !sy.minor.hostile[e.id]); if (sy) befriend(S, e, sy); }
    // 외교
    aiDiplo(S, e);
    aiFleets(S, e);
  }
  function colonyTargets(S, e) {
    const out = [];
    const reach = new Set(); for (const sy of mySys(S, e)) { reach.add(sy.id); for (const l of sy.lanes) { reach.add(l); for (const l2 of S.sys[l].lanes) reach.add(l2); } }
    for (const id of reach) {
      const sy = S.sys[id]; if (sy.owner >= 0 || sy.minor) continue;
      let v = 0; for (const pid of sy.pl) { const p = S.planets[pid]; if (canSettle(e, p)) v += D.SIZES[p.size].pop + D.PLANETS[p.t].y[0] * 0.5; if (p.dep) v += 1.5; if (p.anom >= 0) v += 1; }
      if (v >= 3) out.push({ sy, v });
    }
    return out;
  }
  function aiDiplo(S, e) {
    const F = D.FACTIONS[e.fac];
    for (const o of S.emp) {
      if (o === e || !o.alive) continue;
      const r = e.rel[o.id]; if (r.state === 'none') continue;
      const pe = empPower(S, e), po = empPower(S, o);
      if (r.state === 'war') {
        if ((r.warT || 0) > 8 && (pe < po * 0.8 || e.lostSys > 0 && srnd(S) < 0.2 || (r.warT || 0) > 30 && srnd(S) < 0.1)) {
          if (o.ai) { if (acceptance(S, e.id, o.id, 'peace').score >= 0) propose(S, e.id, o.id, 'peace'); }
          else if (!r.offered || S.turn - r.offered > 8) { r.offered = S.turn; note(S, { kind: 'peace', from: e.id }); }
        }
        continue;
      }
      if (r.state === 'neutral' && S.turn > 25 && !atAnyWar(S, e.id) && borderCount(S, e.id, o.id) > 0 && pe > po * (1.6 - F.aggr * 0.5) && r.op < F.aggr * 40 - 10 && srnd(S) < 0.08 * F.aggr) declareWar(S, e.id, o.id);
      else if (o.ai) {
        if (r.state === 'neutral' && r.op > 25 && srnd(S) < 0.1 && acceptance(S, e.id, o.id, 'peace').score >= 0) propose(S, e.id, o.id, 'peace');
        for (const k of ['research', 'trade']) if (!r.tr[k] && r.op > 20 && srnd(S) < 0.08 && acceptance(S, e.id, o.id, k).score >= 0) propose(S, e.id, o.id, k);
      } else if (r.op > 30 && S.turn % 12 === e.id % 12) {
        const k = r.state === 'neutral' ? 'peace' : !r.tr.trade && e.mods.treaties ? 'trade' : !r.tr.research && e.mods.treaties ? 'research' : null;
        if (k) note(S, { kind: 'offer', from: e.id, k });
      }
    }
  }
  function aiFleets(S, e) {
    const mil = S.fleets.filter(f => f.o === e.id && isMil(f));
    for (const f of mil) if (!f.path.length) mergeHere(S, f);
    const fl = S.fleets.filter(f => f.o === e.id && isMil(f)).sort((a, b) => fleetPower(S, b) - fleetPower(S, a));
    if (!fl.length) return;
    const main = fl[0], mp = fleetPower(S, main);
    const capSys = e.cap;
    for (const f of fl.slice(1)) if (!f.path.length && f.sys !== main.sys && f.ships.length < e.mods.fleetCap) moveFleet(S, f, main.sys);
    const enemies = S.emp.filter(o => o.alive && atWar(S, e.id, o.id));
    const d = hops(S, main.sys);
    // 우리 성계를 포위하는 적
    for (const sy of mySys(S, e)) if (sy.siege && atWar(S, e.id, sy.siege.by)) {
      const ep = S.fleets.filter(g => g.sys === sy.id && g.o === sy.siege.by).reduce((s, g) => s + fleetPower(S, g), 0);
      if (mp > ep * 1.1 && d[sy.id] >= 0) { moveFleet(S, main, sy.id); return; }
    }
    if (enemies.length) {
      const ids = new Set(enemies.map(o => o.id));
      // 함락 가능한 성계
      if (S.sys[main.sys].owner >= 0 && ids.has(S.sys[main.sys].owner) && !main.path.length) { const sy = S.sys[main.sys]; if (sy.def <= 0) invade(S, sy, e.id); return; }
      let best = null, bs = 1e9;
      for (const sy of S.sys) {
        if (!ids.has(sy.owner) || d[sy.id] < 0) continue;
        const ep = S.fleets.filter(g => g.sys === sy.id && g.o === sy.owner && isMil(g)).reduce((s, g) => s + fleetPower(S, g), 0);
        if (ep > mp * 0.9) continue;
        const sc = d[sy.id] * 2 + sy.def / 100 - (sy.cap ? 2 : 0);
        if (sc < bs) { bs = sc; best = sy; }
      }
      if (best) { moveFleet(S, main, best.id); return; }
    }
    // 적대 소수 문명(호전 세력)
    if (!enemies.length && D.FACTIONS[e.fac].aggr > 0.6 && mp > 80) {
      const sy = S.sys.find(sy => sy.minor && minorContact(S, e, sy) && d[sy.id] >= 0 && d[sy.id] < 4 && (sy.minor.rel[e.id] || 0) < 30);
      if (sy) { attackMinor(S, e, sy); if (main.sys === sy.id) { if (sy.minor.def <= 0) invade(S, sy, e.id); } else moveFleet(S, main, sy.id); return; }
    }
    if (!main.path.length && main.sys !== capSys) moveFleet(S, main, capSys);
  }

  /* ── 승패 ── */
  function victory(S) {
    if (S.won || S.lost) return;
    const P = S.emp[0];
    const total = S.sys.length;
    const res = (who, type) => { S.won = { who, type }; S.over = true; note(S, { kind: who === 0 ? 'victory' : 'loss', type, who }); };
    if (S.wonder != null) return res(S.wonder, 'science');
    for (const e of S.emp) {
      if (!e.alive) continue;
      if (mySys(S, e).length >= Math.ceil(total * 0.55)) return res(e.id, 'expansion');
      if (e.credEarned >= econTarget(S)) return res(e.id, 'economy');
    }
    if (P.alive && S.emp.every(e => e === P || !e.alive)) return res(0, 'conquest');
    if (S.turn > S.maxTurn) { const best = S.emp.filter(e => e.alive).sort((a, b) => b.score - a.score)[0]; return res(best.id, 'score'); }
  }
  const econTarget = S => ({ small: 40000, medium: 60000, large: 85000 })[S.opt.size] || 60000;

  /* ── 사건 적용 (플레이어) ── */
  function applyEvent(S, i, ci) {
    const E = D.EVENTS[i], ef = E.c[ci][1], e = S.emp[0];
    if (ef.cred) e.res.cred = Math.max(0, e.res.cred + ef.cred);
    if (ef.inf) e.res.inf += ef.inf;
    if (ef.pop) { const p = S.sys[e.cap].pl.map(id => S.planets[id]).find(p => p.col); if (p) p.pops++; }
    if (ef.research) e.prog += e.rq[0] ? techCost(S, e, e.rq[0]) * ef.research : 50;
    if (ef.stall) { const sy = mySys(S, e).find(s => s.q.length); if (sy) sy.q[0].prog = 0; }
    if (ef.apprHit) e.apprHit = { v: ef.apprHit, t: 5 };
    if (ef.food) for (const sy of mySys(S, e)) sy.food += ef.food;
    if (ef.titan) e.strat.titan += ef.titan;
    if (ef.flux) e.strat.flux += ef.flux;
    if (ef.hero) { refreshPool(S); hire(S, e, 0, true); }
    recalc(S);
  }

  return {
    log, note, recalc, recalcMods, mySys, sysPops, maxPop, canSettle, apprState, approval, sysApproval, yields, growNeed, defMax, garrison, luxTypes, expandLimit,
    newFleet, isCiv, isMil, fleetPower, empPower, speed, heroOf, troops, path, moveFleet, mergeHere, splitFleet, cleanup, shipDmg, hullHp,
    atWar, atAnyWar, computeVis, buildOptions, enqueue, cancelQ, buyCost, buyout, weapons, bestWeapon, shipCost,
    eraOpen, techCost, techAvail, refreshPool, heroCost, hire, assignHero, battleCards, resolveBattle,
    endTurn, invade, befriend, attackMinor, minorContact, opinionParts, acceptance, propose, breakPact, gift, canDeclare, declareWar, PROPOSALS,
    econTarget, applyEvent, aiTurn, lname, SDmod,
  };
})();
