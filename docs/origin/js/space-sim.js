'use strict';
/* 기원 — 4단계: 은하 시뮬레이션 (화면과 무관, node에서도 돈다)
   하루: 함대 이동 → 민간 작업 → 전투 → 침공 → 건설 → 수리. 30일마다 경제·연구·외교·AI·위기·승패.
   행성 경제: 구역·건물이 일자리와 주거를 만들고, 인구가 우선순위(전문직 → 노동직)대로 일자리를 채운다.
   같은 우선순위 안에서는 제국이 지금 가장 모자란 자원(need)부터 사람을 배치한다. */
const SS = (() => {
  const MONTH = 30, YEAR = 360;
  const BR = ['phys', 'soc', 'eng'];
  const MONSTER = -2, CRISIS = -3;

  /* ── 작은 도구 ── */
  const dist = (S, a, b) => { const A = S.sys[a], B = S.sys[b]; return Math.hypot(A.x - B.x, A.y - B.y); };
  const year = S => 1 + Math.floor(S.day / YEAR);
  const dateStr = S => `${year(S)}년 ${1 + Math.floor(S.day % YEAR / MONTH)}월`;
  const owned = (S, e) => S.planets.filter(p => p.owner === e.id);
  const colonies = (S, e) => S.planets.filter(p => p.owner === e.id && p.col <= 0);
  const fleetsOf = (S, id) => S.fleets.filter(f => f.o === id);
  const isCiv = f => f.ships.length > 0 && f.ships.every(s => SD.SHIPS[s.t] && SD.SHIPS[s.t].civ);
  const isMil = f => f.ships.some(s => !SD.SHIPS[s.t] || !SD.SHIPS[s.t].civ);
  function log(S, m, cls = '', sys = -1, who = null) {
    if (who && !who.includes(S.player)) return;
    S.log.unshift({ d: S.day, m, cls, sys });
    if (S.log.length > 200) S.log.length = 200;
  }
  function note(S, n) { (S.notes || (S.notes = [])).push(n); }
  const ename = (S, id) => id === MONSTER ? '우주 괴물' : id === CRISIS ? SD.CRISIS.n : S.emp[id] ? S.emp[id].name : '?';
  function costOk(e, c, k = 1) { for (const r in c) if ((e.res[r] || 0) < c[r] * k) return false; return true; }
  function pay(e, c, k = 1) { for (const r in c) e.res[r] -= c[r] * k; }
  function refund(e, c, k = 1) { for (const r in c) e.res[r] += c[r] * k; }

  /* ── 보정치 ── */
  function recalcMods(S, e) {
    const m = {};
    const add = (mods, k = 1) => { for (const x in mods) m[x] = (m[x] || 0) + mods[x] * k; };
    add(e.lmods);
    add(SD.ETHOS[e.ethos[0]].mods); add(SD.ETHOS[e.ethos[1]].mods, 0.5);
    for (const t in e.tech) if (SD.TECHS[t] && SD.TECHS[t].mods) add(SD.TECHS[t].mods);
    for (const b of BR) if (e.rep[b]) add(SD.REPEAT[b].mods, e.rep[b]);
    add(e.xmods);
    for (const p in e.pol) if (e.pol[p]) add(SD.POLICIES[p].mods);
    if (e.ai && S.opt.diff && S.opt.diff !== 1) for (const r of ['energy', 'minerals', 'food', 'alloys', 'research']) m[r] = (m[r] || 0) + (S.opt.diff - 1);
    e.mods = m;
  }
  function recalcAll(S) { for (const e of S.emp) { recalcMods(S, e); for (const p of owned(S, e)) p._e = planetEcon(S, p); } }
  function hab(e, cls) {
    const P = SD.PC[cls]; if (!P || !P.g) return 0;
    if (cls === 'paradise') return 1;
    let h = cls === 'ash' ? 0.1 : cls === e.pref ? 1 : P.g === SD.PC[e.pref].g ? 0.6 : 0.3;
    if (cls !== e.pref) h += e.mods.hab || 0;
    return clamp(h, 0, 1);
  }

  /* ── 행성 경제 ── */
  const JOB_RES = j => { const o = SD.JOBS[j].out; return o ? Object.keys(o)[0] : null; };
  function fill(slots, pops, need) {
    const filled = {}; let left = pops;
    const groups = {};
    for (const j in slots) { const pr = SD.JOBS[j].pr; (groups[pr] || (groups[pr] = [])).push(j); }
    for (const pr of Object.keys(groups).map(Number).sort((a, b) => a - b)) {
      const js = groups[pr].sort((a, b) => ((need[JOB_RES(b)] || 0) - (need[JOB_RES(a)] || 0)));
      let moved = true;
      while (left > 0 && moved) {
        moved = false;
        for (const j of js) { if (left <= 0) break; if ((filled[j] || 0) < slots[j]) { filled[j] = (filled[j] || 0) + 1; left--; moved = true; } }
      }
    }
    return filled;
  }
  function slotsOf(p) { return Math.max(1, Math.min(1 + Math.floor(p.pops / 5), Math.ceil(p.size / 2))); }
  function planetEcon(S, p) {
    const e = S.emp[p.owner];
    const m = e.mods;
    let housing = 2 + p.dist.city * (5 + (m.cityHousing || 0)) + (p.dist.gen + p.dist.mine + p.dist.farm) * 2;
    const slots = {}, flat = {}, up = {};
    const addJ = (jobs, k = 1) => { for (const j in jobs) slots[j] = (slots[j] || 0) + jobs[j] * k; };
    const addU = (u, k = 1) => { for (const r in u || {}) up[r] = (up[r] || 0) + u[r] * k; };
    for (const d in SD.DISTRICTS) if (p.dist[d]) { addJ(SD.DISTRICTS[d].jobs, p.dist[d]); addU(SD.DISTRICTS[d].up, p.dist[d]); }
    let stabB = 0, garrison = 0, growthB = 0, admin = 0;
    for (const b of p.bld) {
      const B = SD.BUILDINGS[b]; if (!B) continue;
      if (B.jobs) addJ(B.jobs); addU(B.up);
      housing += B.housing || 0; stabB += B.stab || 0; garrison += B.garrison || 0; growthB += B.growth || 0; admin += B.admin || 0;
      if (B.flat) for (const k in B.flat) flat[k] = (flat[k] || 0) + B.flat[k];
    }
    const pops = Math.floor(p.pops);
    const filled = fill(slots, pops, e.need || {});
    let workers = 0; for (const j in filled) workers += filled[j];
    const unemployed = pops - workers, homeless = Math.max(0, pops - housing);
    const h = hab(e, p.cls);
    let stab = 50 + (m.stabFlat || 0) + stabB;
    for (const j in filled) stab += (SD.JOBS[j].stab || 0) * filled[j];
    stab -= unemployed * 2 + homeless * 3 + (1 - h) * 15;
    if (e.deficit.food) stab -= 15;
    if (e.deficit.energy) stab -= 10;
    if (e.exh > 0.5) stab -= (e.exh - 0.5) * 20;
    if (p.stabHit > 0) stab -= p.stabHit;
    stab = clamp(stab, 0, 100);
    const sm = stab >= 50 ? 1 + (stab - 50) / 250 : 1 - (50 - stab) / 100;
    const out = {}, inp = {};
    for (const j in filled) {
      const J = SD.JOBS[j], n = filled[j];
      for (const r in J.out || {}) out[r] = (out[r] || 0) + J.out[r] * n;
      for (const r in J.inp || {}) inp[r] = (inp[r] || 0) + J.inp[r] * n;
      if (J.garrison) garrison += J.garrison * n;
    }
    for (const k in flat) out[k] = (out[k] || 0) + flat[k];
    for (const r in out) {
      let k = 1 + (m[r] || 0);
      if (BR.includes(r)) k += m.research || 0;
      if (r === 'energy' && e.deficit.energy) k -= 0.25;
      out[r] *= k * (r === 'authority' ? 1 : sm);
    }
    if (e.deficit.minerals && out.alloys) { out.alloys *= 0.3; inp.minerals = (inp.minerals || 0) * 0.3; }
    inp.food = (inp.food || 0) + p.pops;
    garrison = (garrison + 3 + p.pops * 0.5) * (1 + (m.army || 0));
    return { housing, slots, filled, unemployed, homeless, stab, sm, out, inp, up, garrison, growthB, admin, h, slotsMax: slotsOf(p) };
  }

  /* ── 함선·함대 ── */
  function shipMax(S, o, s) {
    if (s.mh != null) return { hull: s.mh, sh: s.ms, atk: s.atk, troops: 0 };
    const D = SD.SHIPS[s.t], e = S.emp[o], m = e ? e.mods : {};
    return { hull: D.hull * (1 + (m.hull || 0)), sh: (D.shield || 0) * (1 + (m.shield || 0)), atk: (D.atk || 0) * (1 + (m.shipAtk || 0)), troops: (D.troops || 0) * (1 + (m.army || 0)) };
  }
  function newShip(S, o, t) { const mx = shipMax(S, o, { t }); return { t, hull: mx.hull, sh: mx.sh }; }
  function newFleet(S, o, sys, types, name) {
    const f = { id: S.seq.fleet++, o, n: name || '', ships: types.map(t => newShip(S, o, t)), sys, path: [], mv: null, ord: null, q: [], busy: 0, auto: false };
    if (!name && o >= 0) { const e = S.emp[o]; e.fseq = (e.fseq || 0) + 1; f.n = isCiv(f) ? `${SD.SHIPS[types[0]].n} ${e.fseq}` : `제${e.fseq}함대`; }
    if (o >= 0 && S.emp[o] && types.length && types.every(t => t === 'science')) f.auto = true;
    S.fleets.push(f);
    return f;
  }
  function fleetStats(S, f) {
    let A = 0, H = 0, MH = 0, T = 0, cmd = 0;
    for (const s of f.ships) { const mx = shipMax(S, f.o, s); A += mx.atk; H += s.hull + s.sh; MH += mx.hull + mx.sh; T += mx.troops; cmd += (SD.SHIPS[s.t] && SD.SHIPS[s.t].cmd) || 0; }
    return { atk: A, hp: H, maxhp: MH, troops: T, cmd, pow: Math.sqrt(A * H) };
  }
  const fleetPow = (S, f) => fleetStats(S, f).pow;
  function fleetSpeed(S, f) {
    let sp = 99;
    for (const s of f.ships) sp = Math.min(sp, SD.SHIPS[s.t] ? SD.SHIPS[s.t].speed : 3);
    const e = S.emp[f.o];
    return sp * (1 + (e ? e.mods.shipSpeed || 0 : 0));
  }
  function sbStats(S, sy) {
    if (sy.gate) return { atk: sy.gate.atk, hp: sy.gate.hull, pow: Math.sqrt(sy.gate.atk * sy.gate.hull) };
    if (!sy.sb || sy.owner < 0) return { atk: 0, hp: 0, pow: 0 };
    const L = SD.STARBASE[sy.sb.lvl], e = S.emp[sy.owner], k = 1 + (e.mods.starbase || 0);
    return { atk: L.atk * k, hp: sy.sb.hull, maxhp: L.hull * k, pow: Math.sqrt(L.atk * k * sy.sb.hull) };
  }

  /* ── 길찾기 ── */
  function path(S, from, to, avoid) {
    if (from === to) return [];
    const n = S.sys.length, d = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    d[from] = 0;
    for (;;) {
      let u = -1, best = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && d[i] < best) { best = d[i]; u = i; }
      if (u < 0 || u === to) break;
      done[u] = 1;
      for (const v of S.sys[u].lanes) {
        if (avoid && v !== to && avoid(v)) continue;
        const nd = d[u] + dist(S, u, v);
        if (nd < d[v]) { d[v] = nd; prev[v] = u; }
      }
    }
    if (d[to] === Infinity) return null;
    const p = []; for (let v = to; v !== from; v = prev[v]) p.unshift(v);
    return p;
  }
  function hops(S, from) {
    const d = new Int16Array(S.sys.length).fill(-1); d[from] = 0; const q = [from];
    for (let i = 0; i < q.length; i++) { const a = q[i]; for (const b of S.sys[a].lanes) if (d[b] < 0) { d[b] = d[a] + 1; q.push(b); } }
    return d;
  }
  function civAvoid(S, eid) {
    return v => { const sy = S.sys[v]; if (sy.mon >= 0 || sy.gate) return true; if (sy.owner >= 0 && sy.owner !== eid && atWar(S, eid, sy.owner)) return true; return S.fleets.some(f => f.sys === v && !f.mv && (f.o === CRISIS)); };
  }
  function order(S, f, sysId, ord, civ) {
    const p = f.sys === sysId ? [] : path(S, f.sys, sysId, civ ? civAvoid(S, f.o) : null);
    if (!p) return false;
    f.path = p; f.mv = null; f.ord = ord || null; f.busy = 0;
    return true;
  }

  /* ── 전쟁 관계 ── */
  function atWar(S, a, b) {
    if (a === b) return false;
    if (a < 0 || b < 0) return !(a === MONSTER && b === MONSTER) && !(a === CRISIS && b === CRISIS);
    for (const w of S.wars) if ((w.att.includes(a) && w.def.includes(b)) || (w.att.includes(b) && w.def.includes(a))) return true;
    return false;
  }
  const warOf = (S, a, b) => S.wars.find(w => (w.att.includes(a) && w.def.includes(b)) || (w.att.includes(b) && w.def.includes(a)));
  const atAnyWar = (S, a) => S.wars.some(w => w.att.includes(a) || w.def.includes(a));

  /* ── 하루 ── */
  function tick(S) {
    if (S.lost) return;
    S.day++;
    moveFleets(S);
    civWork(S);
    combat(S);
    sieges(S);
    queues(S);
    repair(S);
    if (S.day % 5 === 0) contacts(S);
    if (S.day % 10 === 0) for (const e of S.emp) if (e.alive && e.ai && atAnyWar(S, e.id)) aiFleets(S, e);
    if (S.day % 10 === 5) crisisFleets(S);
    if (S.day % MONTH === 0) monthly(S);
  }
  function moveFleets(S) {
    for (const f of S.fleets) {
      if (f.busy > 0 || !f.path.length) continue;
      if (!f.mv) f.mv = { to: f.path[0], p: 0, L: dist(S, f.sys, f.path[0]) };
      f.mv.p += fleetSpeed(S, f);
      if (f.mv.p >= f.mv.L) {
        f.sys = f.mv.to; f.path.shift(); f.mv = null;
        // 적이 버티는 성계에 닿으면 군함은 멈춘다
        if (isMil(f) && f.path.length && hostilesAt(S, f.sys, f.o).length) f.path = [];
        if (!f.path.length) arrive(S, f);
      }
    }
  }
  function hostilesAt(S, sysId, o) {
    const out = [];
    for (const g of S.fleets) if (g.sys === sysId && !g.mv && g.o !== o && atWar(S, o, g.o) && isMil(g)) out.push(g);
    const sy = S.sys[sysId];
    if (sy.gate && o !== CRISIS) out.push({ sb: sy });
    else if (sy.sb && sy.owner >= 0 && sy.owner !== o && atWar(S, o, sy.owner)) out.push({ sb: sy });
    return out;
  }
  function arrive(S, f) {
    const o = f.ord; if (!o) return;
    const e = S.emp[f.o]; if (!e) return;
    const m = e.mods;
    if (o.k === 'survey') f.busy = Math.ceil(30 / (1 + (m.survey || 0)));
    else if (o.k === 'anom') f.busy = Math.ceil(60 / (1 + (m.survey || 0)));
    else if (o.k === 'outpost') f.busy = Math.ceil(40 / (1 + (m.build || 0)));
    else if (o.k === 'station' || o.k === 'obs') f.busy = 30;
    else if (o.k === 'colonize') finishTask(S, f);
    else if (o.k === 'move' || o.k === 'attack') f.ord = null;
  }
  function civWork(S) {
    for (const f of S.fleets) {
      if (f.busy > 0) { f.busy--; if (f.busy === 0) finishTask(S, f); continue; }
      if (f.o < 0 || f.path.length || f.mv) continue;
      if (!f.ord && f.q && f.q.length) { const nx = f.q.shift(); startOrder(S, f, nx); continue; }
      if (!f.ord && f.auto && S.day % 3 === 0) autoScience(S, f);
    }
  }
  function startOrder(S, f, o) {
    const tgtSys = o.k === 'survey' || o.k === 'outpost' ? o.tgt : o.k === 'anom' ? S.anoms.find(a => a.id === o.tgt)?.sys : S.planets[o.tgt]?.sys;
    if (tgtSys == null) return;
    if (!order(S, f, tgtSys, o, true)) { if (f.o === S.player) log(S, `${f.n}: ${S.sys[tgtSys].name}(으)로 가는 안전한 길이 없습니다.`, 'bad', tgtSys); if (o.cost) refund(S.emp[f.o], o.cost); return; }
    if (!f.path.length) arrive(S, f);
  }
  function finishTask(S, f) {
    const o = f.ord; f.ord = null;
    if (!o) return;
    const e = S.emp[f.o];
    if (o.k === 'survey') {
      const sy = S.sys[o.tgt];
      if (sy.surv & (1 << e.id)) return;
      sy.surv |= 1 << e.id;
      e.stat.surveyed = (e.stat.surveyed || 0) + 1;
      if (srnd(S) < 0.16 && sy.pl.length) {
        const pl = S.planets[pick(sy.pl, () => srnd(S))];
        const type = wpick(SD.ANOMALIES.map((a, i) => i), i => SD.ANOMALIES[i].w, () => srnd(S));
        const an = { id: S.seq.anom++, sys: sy.id, pl: pl.id, type, emp: e.id, done: false };
        S.anoms.push(an);
        if (e.id === S.player) { log(S, `이상 현상 발견: <b>${SD.ANOMALIES[type].n}</b> (${pl.name})`, 'ev', sy.id); note(S, { kind: 'toast', m: `🔭 이상 현상 발견: ${SD.ANOMALIES[type].n}`, cls: 'ev' }); }
      }
    } else if (o.k === 'anom') {
      const an = S.anoms.find(a => a.id === o.tgt);
      if (an && !an.done) resolveAnomaly(S, e, an, f);
    } else if (o.k === 'outpost') {
      const sy = S.sys[o.tgt];
      if (sy.owner < 0 && sy.mon < 0 && !sy.gate) {
        sy.owner = e.id; sy.sb = { lvl: 0, hull: SD.STARBASE[0].hull, q: null };
        sy.surv |= 1 << e.id;
        S.ver++;
        log(S, `${sy.name} 성계에 전초 기지를 세웠습니다.`, 'good', sy.id, [e.id]);
      } else { refund(e, o.cost || {}); log(S, `${sy.name}: 전초 기지를 세울 수 없습니다.`, 'bad', sy.id, [e.id]); }
    } else if (o.k === 'station') {
      const p = S.planets[o.tgt];
      if (S.sys[p.sys].owner === e.id && p.dep && p.st < 0) { p.st = e.id; log(S, `${p.name}에 ${depName(p.dep)} 기지를 세웠습니다.`, 'good', p.sys, [e.id]); }
      else refund(e, o.cost || {});
    } else if (o.k === 'obs') {
      const p = S.planets[o.tgt];
      if (p.native && p.obs == null) { p.obs = e.id; log(S, `${p.name}의 원시 문명 <b>${p.native.n}</b>을(를) 관찰하기 시작했습니다.`, 'good', p.sys, [e.id]); }
    } else if (o.k === 'colonize') {
      const p = S.planets[o.tgt], sy = S.sys[p.sys];
      if (p.owner < 0 && !p.native && hab(e, p.cls) > 0 && (sy.owner < 0 || sy.owner === e.id)) {
        p.owner = e.id; p.col = 180; p.pops = 0; p.grow = 0; p.dist = { city: 0, gen: 0, mine: 0, farm: 0 }; p.bld = []; p.q = [];
        if (sy.owner < 0) { sy.owner = e.id; sy.sb = { lvl: 0, hull: SD.STARBASE[0].hull, q: null }; }
        S.ver++;
        log(S, `${p.name}에 식민지를 세우기 시작했습니다.`, 'good', p.sys, [e.id]);
        S.fleets = S.fleets.filter(x => x !== f);
      } else {
        log(S, `${p.name}: 식민지를 세울 수 없어 식민선을 해체했습니다. (광물 일부 회수)`, 'bad', p.sys, [e.id]);
        e.res.minerals += 75; S.fleets = S.fleets.filter(x => x !== f);
      }
    }
  }
  const depName = dep => Object.keys(dep).map(r => SD.RES[r].n).join('·');
  function resolveAnomaly(S, e, an, f) {
    an.done = true;
    const A = SD.ANOMALIES[an.type], O = A.out, p = S.planets[an.pl], txt = [];
    if (O.res) { for (const r in O.res) { e.res[r] += O.res[r]; txt.push(`${SD.RES[r].n} +${O.res[r]}`); } }
    if (O.research) for (const b in O.research) { const amt = Math.round(SD.TECH_COST[Math.min(5, maxTier(e, b))] * 0.5 * O.research[b]); e.prog[b] += amt; txt.push(`${SD.RES[b].n} 연구 +${amt}`); }
    if (O.deposit) { p.dep = Object.assign({}, O.deposit); txt.push(`${p.name}에 자원 매장(${depName(O.deposit)} +${Object.values(O.deposit)[0]})`); }
    if (O.paradise) { p.cls = 'paradise'; p.size = Math.max(p.size, 14); const w = SD.PC.paradise.w; p.dcap = w.map(x => Math.round(p.size * x / 6)); p.dep = null; txt.push(`${p.name}이(가) 낙원 행성이 되었습니다`); }
    if (O.monster) { SG.spawnMonster(S, an.sys, 'drone'); txt.push('적대적인 드론이 성계를 지킵니다'); }
    if (O.mod) { for (const k in O.mod) e.xmods[k] = (e.xmods[k] || 0) + O.mod[k]; recalcMods(S, e); txt.push(SD.modText(O.mod)); }
    if (O.pops) { const c = S.planets[e.cap]; if (c) c.pops += O.pops; txt.push(`인구 +${O.pops}`); }
    if (e.id === S.player) {
      log(S, `<b>${A.n}</b> 조사 완료 — ${txt.join(', ')}`, 'ev', an.sys);
      note(S, { kind: 'event', title: A.n, body: `<p>${A.d}</p><p class="gold">${txt.join('<br>')}</p>` });
    }
  }
  function autoScience(S, f) {
    const e = S.emp[f.o]; if (!e) return;
    const bit = 1 << e.id;
    // 우리 이상 현상 먼저
    const busyA = new Set(S.fleets.filter(g => g.o === e.id && g.ord && g.ord.k === 'anom').map(g => g.ord.tgt));
    const av = civAvoid(S, e.id);
    const anomList = S.anoms.filter(a => a.emp === e.id && !a.done && !busyA.has(a.id) && !av(a.sys));
    const d = hops(S, f.sys);
    if (anomList.length) {
      const a = anomList.sort((x, y) => d[x.sys] - d[y.sys])[0];
      startOrder(S, f, { k: 'anom', tgt: a.id }); return;
    }
    const taken = new Set(S.fleets.filter(g => g.o === e.id && g !== f && g.ord && g.ord.k === 'survey').map(g => g.ord.tgt));
    let best = -1, bd = 999;
    for (const sy of S.sys) {
      if (sy.surv & bit || taken.has(sy.id) || d[sy.id] < 0 || av(sy.id)) continue;
      if (d[sy.id] < bd) { bd = d[sy.id]; best = sy.id; }
    }
    if (best >= 0) startOrder(S, f, { k: 'survey', tgt: best });
  }

  /* ── 전투 ── */
  function combat(S) {
    const at = new Map();
    for (const f of S.fleets) { if (f.mv || !f.ships.length) continue; if (!at.has(f.sys)) at.set(f.sys, []); at.get(f.sys).push(f); }
    S.battles = S.battles || {};
    for (const [sid, fl] of at) {
      const sy = S.sys[sid];
      const units = fl.map(f => ({ f, o: f.o, mil: isMil(f) }));
      if (sy.gate) units.push({ gate: sy, o: CRISIS, mil: true });
      else if (sy.sb && sy.owner >= 0) units.push({ sb: sy, o: sy.owner, mil: true });
      if (units.length < 2) continue;
      let fought = false;
      for (const u of units) {
        if (!u.mil) continue;
        const foes = units.filter(v => v !== u && atWar(S, u.o, v.o) && !(u.o === MONSTER && v.o === MONSTER) && alive(v));
        if (!foes.length) continue;
        // 군 함대가 같은 성계의 적 민간선만 있을 때도 공격한다
        const milFoes = foes.filter(v => v.mil);
        const tgt = (milFoes.length ? milFoes : foes)[Math.floor(srnd(S) * (milFoes.length ? milFoes.length : foes.length))];
        let atk = u.f ? fleetStats(S, u.f).atk : u.gate ? u.gate.gate.atk : sbStats(S, u.sb).atk;
        atk *= 0.55 + srnd(S) * 0.6;
        if (u.f && u.f.o === MONSTER && u.f.mtype === 'whale') atk *= 0.6;
        damage(S, tgt, atk, u.o);
        fought = true;
      }
      if (fought) S.battles[sid] = S.day;
      // 정리
      for (const u of units) {
        if (u.f) {
          const before = u.f.ships.length;
          u.f.ships = u.f.ships.filter(s => s.hull > 0);
          const lost = before - u.f.ships.length;
          if (lost && u.f.o >= 0) {
            const e = S.emp[u.f.o];
            e.stat.lostShips = (e.stat.lostShips || 0) + lost;
            if (atAnyWar(S, e.id)) e.exh = Math.min(1, e.exh + lost * 0.012);
          }
          if (!u.f.ships.length) fleetDestroyed(S, u.f, u.lastHit);
        } else if (u.sb && u.sb.sb && u.sb.sb.hull <= 0) starbaseDown(S, u.sb, u.lastHit);
        else if (u.gate && u.gate.gate.hull <= 0) gateDown(S, u.gate, u.lastHit);
      }
    }
    S.fleets = S.fleets.filter(f => f.ships.length);
  }
  function alive(u) { return u.f ? u.f.ships.some(s => s.hull > 0) : u.gate ? u.gate.gate.hull > 0 : u.sb.sb && u.sb.sb.hull > 0; }
  function damage(S, u, dmg, from) {
    u.lastHit = from;
    if (u.gate) { u.gate.gate.hull -= dmg; return; }
    if (u.sb) { u.sb.sb.hull -= dmg; return; }
    const ships = u.f.ships.filter(s => s.hull > 0); if (!ships.length) return;
    const parts = Math.min(3, ships.length);
    for (let k = 0; k < parts; k++) {
      const s = ships[Math.floor(srnd(S) * ships.length)];
      let d = dmg / parts;
      const a = Math.min(s.sh, d); s.sh -= a; d -= a;
      s.hull -= d;
    }
  }
  function fleetDestroyed(S, f, by) {
    if (f.o === MONSTER) {
      const sy = S.sys[f.sys]; if (sy.mon === f.id) sy.mon = -1;
      const M = SD.MONSTERS[f.mtype];
      const winner = strongestAt(S, f.sys, by);
      if (winner != null && winner >= 0 && M) {
        const e = S.emp[winner];
        const txt = [];
        for (const r in M.reward) {
          if (r === 'research') for (const b of BR) { const a = Math.round(SD.TECH_COST[Math.min(5, maxTier(e, b))] * 0.4 * M.reward.research); e.prog[b] += a; }
          else { e.res[r] += M.reward[r]; txt.push(`${SD.RES[r].n} +${M.reward[r]}`); }
        }
        if (M.reward.research) txt.push('연구 진척');
        log(S, `<b>${M.n}</b>을(를) 물리쳤습니다! ${txt.join(', ')}`, 'good', f.sys, [winner]);
      }
    } else if (f.o >= 0) {
      log(S, `${f.n}이(가) ${S.sys[f.sys].name}에서 격침되었습니다.`, 'bad', f.sys, [f.o]);
      if (by === S.player) log(S, `${ename(S, f.o)}의 ${f.n}을(를) 격파했습니다.`, 'good', f.sys);
    }
  }
  function strongestAt(S, sysId, prefer) {
    let best = prefer != null && prefer >= 0 ? prefer : null, bp = -1;
    for (const g of S.fleets) if (g.sys === sysId && g.o >= 0 && !g.mv && isMil(g)) { const p = fleetPow(S, g); if (p > bp) { bp = p; best = g.o; } }
    return best;
  }
  function starbaseDown(S, sy, by) {
    const old = sy.owner;
    const cap = by != null && by >= 0 ? strongestAt(S, sy.id, by) : by;
    if (cap != null && cap >= 0 && atWar(S, cap, old)) {
      sy.owner = cap; sy.sb = { lvl: 0, hull: SD.STARBASE[0].hull * 0.3, q: null };
      const w = warOf(S, cap, old); if (w) { w.gain[cap] = (w.gain[cap] || 0) + 1; }
      S.emp[old].exh = Math.min(1, S.emp[old].exh + 0.03);
      log(S, `${ename(S, cap)}이(가) ${sy.name} 성계를 점령했습니다.`, cap === S.player ? 'good' : 'bad', sy.id, [cap, old]);
    } else {
      sy.owner = -1; sy.sb = null;
      log(S, `${sy.name}의 기지가 파괴되었습니다.`, 'bad', sy.id, [old]);
    }
    for (const id of sy.pl) { const p = S.planets[id]; if (p.st === old) p.st = -1; }
    S.ver++;
  }
  function gateDown(S, sy, by) {
    sy.gate = null; S.crisis.gates = S.crisis.gates.filter(g => g !== sy.id);
    log(S, `<b>${SD.CRISIS.gate}</b>가 ${sy.name}에서 무너졌습니다! (남은 관문 ${S.crisis.gates.length})`, 'good', sy.id);
    if (by === S.player) S.emp[S.player].stat.gates = (S.emp[S.player].stat.gates || 0) + 1;
    if (!S.crisis.gates.length) {
      S.crisis.state = 'defeated';
      S.fleets = S.fleets.filter(f => f.o !== CRISIS);
      log(S, `<b>${SD.CRISIS.n}</b>이(가) 무너졌습니다. 은하가 살아남았습니다!`, 'good');
      S.crisisWon = true;
      note(S, { kind: 'victory', type: 'crisis' });
    }
    S.ver++;
  }
  function repair(S) {
    if (S.day % 2) return;
    const fighting = new Set(Object.entries(S.battles || {}).filter(([, d]) => d >= S.day - 1).map(([s]) => +s));
    for (const f of S.fleets) {
      if (fighting.has(f.sys) && !f.mv) continue;
      const e = S.emp[f.o], rk = e && e.mods.repair ? 2 : 1;
      const own = e && S.sys[f.sys].owner === f.o;
      const yard = own && S.sys[f.sys].pl.some(id => S.planets[id].owner === f.o && S.planets[id].bld.includes('shipyard'));
      for (const s of f.ships) {
        const mx = shipMax(S, f.o, s);
        s.sh = Math.min(mx.sh, s.sh + mx.sh * 0.1);
        const hr = yard ? 0.05 : own ? 0.012 : f.o < 0 ? 0.01 : 0.003;
        s.hull = Math.min(mx.hull, s.hull + mx.hull * hr * rk);
      }
    }
    for (const sy of S.sys) if (sy.sb && sy.owner >= 0 && !fighting.has(sy.id)) { const mx = SD.STARBASE[sy.sb.lvl].hull * (1 + (S.emp[sy.owner].mods.starbase || 0)); sy.sb.hull = Math.min(mx, sy.sb.hull + mx * 0.02); }
  }

  /* ── 침공 ── */
  function garrisonOf(S, p) {
    if (p.native) return 5 + p.native.lvl * 6 + p.native.pops * 0.5;
    if (p.owner < 0) return 0;
    return (p._e || planetEcon(S, p)).garrison;
  }
  function canInvade(S, f, p) {
    if (f.sys !== p.sys || f.mv) return false;
    if (p.native) return true;
    if (p.owner < 0 || !atWar(S, f.o, p.owner)) return false;
    const sy = S.sys[p.sys];
    if (sy.owner === p.owner && sy.sb && sy.sb.hull > 0) return false;
    return !hostilesAt(S, p.sys, f.o).some(h => h.ships);
  }
  function sieges(S) {
    for (const f of S.fleets) {
      if (!f.ord || f.ord.k !== 'invade' || f.mv || f.path.length) continue;
      const p = S.planets[f.ord.tgt];
      if (!canInvade(S, f, p)) { if (f.sys === p.sys) { f.siege = 0; } continue; }
      f.siege = (f.siege || 0) + 1;
      if (f.siege < 10) continue;
      f.siege = 0;
      const T = fleetStats(S, f).troops, G = garrisonOf(S, p);
      const hurt = k => { for (const s of f.ships) s.hull -= shipMax(S, f.o, s).hull * k; f.ships = f.ships.filter(s => s.hull > 0); };
      if (T > G) {
        hurt(Math.min(0.3, 0.15 * G / T));
        capturePlanet(S, p, f.o);
        f.ord = null;
      } else {
        hurt(Math.min(0.5, 0.3 * G / Math.max(1, T)));
        f.ord = null;
        log(S, `${p.name} 침공이 실패했습니다. (병력 ${Math.round(T)} vs 수비 ${Math.round(G)})`, 'bad', p.sys, [f.o]);
      }
    }
    S.fleets = S.fleets.filter(f => f.ships.length);
  }
  function capturePlanet(S, p, to) {
    const old = p.owner, e = S.emp[to];
    if (p.native) {
      const N = p.native; p.native = null;
      setupColonyFrom(S, p, to, N.pops);
      log(S, `원시 문명 ${N.n}의 행성 ${p.name}을(를) 점령했습니다.`, 'ev', p.sys, [to]);
      for (const o of S.emp) if (o !== e && o.alive && o.ethos[0] === 'concord' && o.rel[to]) o.rel[to].hist -= 15;
    } else {
      p.owner = to; p.q = []; p.stabHit = 25; p.col = 0;
      const w = warOf(S, to, old); if (w) w.gain[to] = (w.gain[to] || 0) + 3;
      S.emp[old].exh = Math.min(1, S.emp[old].exh + 0.12);
      if (S.emp[old].cap === p.id) relocateCapital(S, S.emp[old], p);
      if (p.bld.includes('capital')) { p.bld = p.bld.filter(b => b !== 'capital'); }
      log(S, `${ename(S, to)}이(가) <b>${p.name}</b>을(를) 점령했습니다!`, to === S.player ? 'good' : 'bad', p.sys, [to, old]);
      checkDead(S, S.emp[old]);
    }
    if (S.sys[p.sys].owner < 0) { S.sys[p.sys].owner = to; S.sys[p.sys].sb = { lvl: 0, hull: 90, q: null }; }
    S.ver++;
  }
  function setupColonyFrom(S, p, to, pops) {
    p.owner = to; p.pops = pops; p.col = 0; p.q = []; p.bld = []; p.stabHit = 20;
    if (!p.dcap) { const w = SD.PC[p.cls].w || [2, 2, 2], tw = w[0] + w[1] + w[2]; p.dcap = w.map(x => Math.max(1, Math.round(p.size * x / tw))); }
    const n = Math.max(1, Math.round(pops / 3));
    p.dist = { city: 1, gen: Math.ceil(n / 3), mine: Math.ceil(n / 3), farm: Math.ceil(n / 3) };
  }
  function relocateCapital(S, e, lostP) {
    const cand = colonies(S, e).filter(p => p !== lostP).sort((a, b) => b.pops - a.pops)[0];
    if (cand) { e.cap = cand.id; if (!cand.bld.includes('capital')) cand.bld.unshift('capital'); log(S, `${e.name}의 수도가 ${cand.name}(으)로 옮겨졌습니다.`, 'warn', cand.sys, [e.id]); }
    else e.cap = -1;
  }
  function checkDead(S, e) {
    if (!e.alive) return;
    if (S.planets.some(p => p.owner === e.id)) return;
    e.alive = false;
    for (const sy of S.sys) if (sy.owner === e.id) { sy.owner = -1; sy.sb = null; }
    S.fleets = S.fleets.filter(f => f.o !== e.id);
    for (const w of S.wars) { w.att = w.att.filter(x => x !== e.id); w.def = w.def.filter(x => x !== e.id); }
    S.wars = S.wars.filter(w => w.att.length && w.def.length);
    for (const o of S.emp) if (o.lord === e.id) o.lord = -1;
    log(S, `<b>${e.name}</b>이(가) 멸망했습니다.`, 'ev');
    if (e.id === S.player) { S.lost = true; note(S, { kind: 'defeat' }); }
    S.ver++;
  }

  /* ── 건설 ── */
  function queues(S) {
    for (const p of S.planets) {
      if (p.owner < 0) continue;
      const e = S.emp[p.owner];
      if (p.col > 0) {
        p.col--;
        if (p.col === 0) {
          p.pops = 1; p.grow = 0; p.dist.city = Math.max(1, p.dist.city);
          log(S, `${p.name} 식민지가 자리를 잡았습니다.`, 'good', p.sys, [e.id]);
        }
        continue;
      }
      if (p.stabHit > 0 && S.day % 30 === 0) p.stabHit = Math.max(0, p.stabHit - 2);
      if (p.uplift && !p.native) p.uplift = null;
      if (p.uplift && --p.uplift.left <= 0) {
        const N = p.native, to = p.uplift.e; p.uplift = null; p.native = null;
        setupColonyFrom(S, p, to, N.pops); p.stabHit = 0;
        if (S.sys[p.sys].owner < 0) { S.sys[p.sys].owner = to; S.sys[p.sys].sb = { lvl: 0, hull: SD.STARBASE[0].hull, q: null }; }
        log(S, `원시 문명 <b>${N.n}</b>이(가) 별들의 시대로 이끌려 우리 제국에 합류했습니다.`, 'good', p.sys, [to]);
        S.ver++;
      }
      const spd = 1 + (e.mods.build || 0);
      for (let i = 0; i < Math.min(2, p.q.length); i++) {
        const it = p.q[i];
        it.left -= spd;
        if (it.left <= 0) { p.q.splice(i, 1); i--; done(S, p, it); }
      }
    }
    for (const sy of S.sys) {
      if (!sy.sb || !sy.sb.q || sy.owner < 0) continue;
      sy.sb.q.left -= 1 + (S.emp[sy.owner].mods.build || 0);
      if (sy.sb.q.left <= 0) {
        sy.sb.lvl = sy.sb.q.lvl; sy.sb.q = null;
        sy.sb.hull = SD.STARBASE[sy.sb.lvl].hull * (1 + (S.emp[sy.owner].mods.starbase || 0));
        log(S, `${sy.name}: ${SD.STARBASE[sy.sb.lvl].n} 완공`, 'good', sy.id, [sy.owner]);
      }
    }
  }
  function done(S, p, it) {
    const e = S.emp[p.owner];
    if (it.k === 'd') p.dist[it.id]++;
    else if (it.k === 'b') p.bld.push(it.id);
    else if (it.k === 's') {
      const D = SD.SHIPS[it.id];
      if (D.civ) {
        const f = newFleet(S, e.id, p.sys, [it.id]);
        if (it.then) { f.q.push(it.then); }
        if (e.id === S.player) log(S, `${p.name}에서 ${D.n} 건조 완료`, 'good', p.sys);
      } else {
        let f = S.fleets.find(g => g.o === e.id && g.sys === p.sys && !g.mv && !g.path.length && isMil(g) && !g.ord);
        if (!f) f = newFleet(S, e.id, p.sys, []);
        f.ships.push(newShip(S, e.id, it.id));
        if (e.id === S.player) log(S, `${p.name}에서 ${D.n} 건조 완료 → ${f.n}`, 'good', p.sys);
      }
    }
    if (it.k !== 's') p._e = planetEcon(S, p);
  }
  function queued(p, k, id) { return p.q.filter(x => x.k === k && (id == null || x.id === id)).length; }
  function canDistrict(S, p, k) {
    const tot = p.dist.city + p.dist.gen + p.dist.mine + p.dist.farm + queued(p, 'd');
    if (tot >= p.size) return '구역 한도가 찼습니다';
    if (k !== 'city') { const i = SD.DIST_IDX[k]; if (p.dist[k] + queued(p, 'd', k) >= p.dcap[i]) return '이 행성에는 더 지을 수 없습니다'; }
    return null;
  }
  function buildDistrict(S, p, k) {
    const e = S.emp[p.owner], D = SD.DISTRICTS[k];
    const why = canDistrict(S, p, k); if (why) return why;
    if (p.col > 0) return '식민지가 아직 자리 잡는 중입니다';
    if (!costOk(e, D.cost)) return '자원이 모자랍니다';
    pay(e, D.cost); p.q.push({ k: 'd', id: k, left: D.days, tot: D.days, cost: D.cost });
    return null;
  }
  function canBuilding(S, p, b) {
    const e = S.emp[p.owner], B = SD.BUILDINGS[b];
    if (B.noBuild) return '지을 수 없습니다';
    if (B.tech && !e.tech[B.tech]) return '기술이 필요합니다';
    if (B.unique && (p.bld.includes(b) || queued(p, 'b', b))) return '행성에 하나만 지을 수 있습니다';
    if (p.bld.length + queued(p, 'b') >= slotsOf(p)) return `건물 칸이 없습니다 (인구 5명마다 1칸)`;
    return null;
  }
  function buildBuilding(S, p, b) {
    const e = S.emp[p.owner], B = SD.BUILDINGS[b];
    const why = canBuilding(S, p, b); if (why) return why;
    if (p.col > 0) return '식민지가 아직 자리 잡는 중입니다';
    if (!costOk(e, B.cost)) return '자원이 모자랍니다';
    pay(e, B.cost); p.q.push({ k: 'b', id: b, left: B.days, tot: B.days, cost: B.cost });
    return null;
  }
  function demolish(S, p, b) { const i = p.bld.indexOf(b); if (i >= 0 && !SD.BUILDINGS[b].noBuild) { p.bld.splice(i, 1); p._e = planetEcon(S, p); } }
  function shipAllowed(S, e, t) {
    const D = SD.SHIPS[t];
    if (D.tech && !e.tech[D.tech]) return '기술이 필요합니다';
    if (D.unique && (S.fleets.some(f => f.o === e.id && f.ships.some(s => s.t === t)) || S.planets.some(p => p.owner === e.id && queued(p, 's', t)))) return '하나만 가질 수 있습니다';
    return null;
  }
  function buildShip(S, p, t, then) {
    const e = S.emp[p.owner], D = SD.SHIPS[t];
    if (!p.bld.includes('shipyard')) return '조선소가 없습니다';
    const why = shipAllowed(S, e, t); if (why) return why;
    if (!costOk(e, D.cost)) return '자원이 모자랍니다';
    pay(e, D.cost); p.q.push({ k: 's', id: t, left: D.days, tot: D.days, cost: D.cost, then });
    return null;
  }
  function cancelQ(S, p, i) { const it = p.q[i]; if (!it) return; refund(S.emp[p.owner], it.cost || {}); p.q.splice(i, 1); }
  function upgradeStarbase(S, sy) {
    const e = S.emp[sy.owner]; if (!e || !sy.sb || sy.sb.q) return '진행 중입니다';
    const nx = SD.STARBASE[sy.sb.lvl + 1]; if (!nx) return '최고 단계입니다';
    if (nx.tech && !e.tech[nx.tech]) return '기술이 필요합니다';
    if (!costOk(e, nx.cost)) return '자원이 모자랍니다';
    pay(e, nx.cost); sy.sb.q = { lvl: sy.sb.lvl + 1, left: nx.days, tot: nx.days, cost: nx.cost };
    return null;
  }
  function yards(S, e) { return colonies(S, e).filter(p => p.bld.includes('shipyard')); }
  function nearestYard(S, e, sysId) {
    const ys = yards(S, e); if (!ys.length) return null;
    const d = hops(S, sysId);
    return ys.sort((a, b) => (d[a.sys] < 0 ? 999 : d[a.sys]) - (d[b.sys] < 0 ? 999 : d[b.sys]) || a.q.length - b.q.length)[0];
  }

  /* ── 민간 명령 (플레이어·AI 공용) ── */
  function civShips(S, e, type) { return S.fleets.filter(f => f.o === e.id && f.ships.length === 1 && f.ships[0].t === type); }
  function assign(S, e, type, ord) {
    const ships = civShips(S, e, type);
    if (!ships.length) return null;
    const load = f => (f.ord ? 1 : 0) + f.q.length + (f.busy > 0 ? 0.5 : 0);
    const tgtSys = ord.k === 'survey' || ord.k === 'outpost' ? ord.tgt : ord.k === 'anom' ? S.anoms.find(a => a.id === ord.tgt).sys : S.planets[ord.tgt].sys;
    const d = hops(S, tgtSys);
    const f = ships.sort((a, b) => load(a) - load(b) || d[a.sys] - d[b.sys])[0];
    f.q.push(ord);
    if (type === 'science' && ord.k !== 'survey' && ord.k !== 'anom') f.auto = false;
    return f;
  }
  function cmdSurvey(S, e, sysId) { const f = assign(S, e, 'science', { k: 'survey', tgt: sysId }); return f ? null : '탐사선이 없습니다'; }
  function cmdAnom(S, e, anId) { const f = assign(S, e, 'science', { k: 'anom', tgt: anId }); return f ? null : '탐사선이 없습니다'; }
  function outpostCost(e) { const k = 1 + (e.mods.outpostCost || 0); return { alloys: Math.round(SD.OUTPOST.alloys * k), authority: Math.round(SD.OUTPOST.authority * k) }; }
  function canOutpost(S, e, sysId) {
    const sy = S.sys[sysId];
    if (sy.owner >= 0) return '이미 누군가의 성계입니다';
    if (!(sy.surv & (1 << e.id))) return '먼저 탐사해야 합니다';
    if (sy.mon >= 0 || sy.gate) return '적대 세력이 버티고 있습니다';
    if (!sy.lanes.some(n => S.sys[n].owner === e.id)) return '우리 영토와 맞닿은 성계만 가능합니다';
    if (S.fleets.some(f => f.o === e.id && ((f.ord && f.ord.k === 'outpost' && f.ord.tgt === sysId) || f.q.some(o => o.k === 'outpost' && o.tgt === sysId)))) return '이미 건설선이 향하고 있습니다';
    return null;
  }
  function cmdOutpost(S, e, sysId) {
    const why = canOutpost(S, e, sysId); if (why) return why;
    const c = outpostCost(e);
    if (!civShips(S, e, 'construct').length) return '건설선이 없습니다';
    if (!costOk(e, c)) return '자원이 모자랍니다';
    pay(e, c); assign(S, e, 'construct', { k: 'outpost', tgt: sysId, cost: c });
    return null;
  }
  function canStation(S, e, p) {
    if (!p.dep) return '자원이 없습니다';
    if (p.st >= 0) return '이미 기지가 있습니다';
    if (S.sys[p.sys].owner !== e.id) return '우리 성계여야 합니다';
    if (S.fleets.some(f => f.o === e.id && ((f.ord && f.ord.k === 'station' && f.ord.tgt === p.id) || f.q.some(o => o.k === 'station' && o.tgt === p.id)))) return '이미 건설선이 향하고 있습니다';
    return null;
  }
  function cmdStation(S, e, p) {
    const why = canStation(S, e, p); if (why) return why;
    if (!civShips(S, e, 'construct').length) return '건설선이 없습니다';
    if (!costOk(e, SD.STATION)) return '자원이 모자랍니다';
    pay(e, SD.STATION); assign(S, e, 'construct', { k: 'station', tgt: p.id, cost: SD.STATION });
    return null;
  }
  function canColonize(S, e, p) {
    if (p.owner >= 0) return '이미 주인이 있습니다';
    if (p.native) return '원시 문명이 살고 있습니다';
    if (!(S.sys[p.sys].surv & (1 << e.id))) return '먼저 탐사해야 합니다';
    if (hab(e, p.cls) <= 0) return '살 수 없는 행성입니다';
    const sy = S.sys[p.sys];
    if (sy.owner >= 0 && sy.owner !== e.id) return '다른 제국의 성계입니다';
    if (sy.mon >= 0) return '적대 세력이 버티고 있습니다';
    if (sy.owner < 0 && !sy.lanes.some(n => S.sys[n].owner === e.id)) return '우리 영토와 맞닿은 곳이어야 합니다';
    if (S.planets.some(x => x.owner === e.id && x.q.some(it => it.then && it.then.tgt === p.id)) || S.fleets.some(f => f.o === e.id && ((f.ord && f.ord.k === 'colonize' && f.ord.tgt === p.id) || f.q.some(o => o.k === 'colonize' && o.tgt === p.id)))) return '이미 식민선을 보냈습니다';
    return null;
  }
  function cmdColonize(S, e, p) {
    const why = canColonize(S, e, p); if (why) return why;
    const y = nearestYard(S, e, p.sys); if (!y) return '조선소가 없습니다';
    return buildShip(S, y, 'colony', { k: 'colonize', tgt: p.id });
  }
  function cmdObserve(S, e, p) {
    if (!p.native || p.obs != null) return '관찰할 수 없습니다';
    if (S.sys[p.sys].owner >= 0 && S.sys[p.sys].owner !== e.id) return '다른 제국의 성계입니다';
    if (!civShips(S, e, 'science').length) return '탐사선이 없습니다';
    assign(S, e, 'science', { k: 'obs', tgt: p.id });
    return null;
  }
  function cmdUplift(S, e, p) {
    if (!p.native || p.obs !== e.id || p.uplift) return '먼저 관찰 기지가 있어야 합니다';
    if (e.res.authority < 150) return '권위가 모자랍니다 (150)';
    e.res.authority -= 150; p.uplift = { e: e.id, left: 360 };
    log(S, `${p.name}의 <b>${p.native.n}</b>을(를) 계몽하기 시작했습니다. (1년)`, 'good', p.sys, [e.id]);
    return null;
  }

  /* ── 군사 명령 ── */
  function moveFleet(S, f, sysId) { if (!order(S, f, sysId, { k: 'move' }, isCiv(f))) return '갈 수 있는 길이 없습니다'; if (isCiv(f)) { f.q = []; f.auto = false; } if (!f.path.length) f.ord = null; return null; }
  function invade(S, f, p) {
    if (f.sys !== p.sys) { if (!order(S, f, p.sys, { k: 'invade', tgt: p.id })) return '길이 없습니다'; return null; }
    if (!canInvade(S, f, p)) return p.native ? '침공할 수 없습니다' : '먼저 성계의 적 기지와 함대를 무너뜨려야 합니다';
    f.ord = { k: 'invade', tgt: p.id }; f.siege = 0;
    return null;
  }
  function mergeHere(S, f) {
    const others = S.fleets.filter(g => g !== f && g.o === f.o && g.sys === f.sys && !g.mv && isMil(g) && isMil(f));
    for (const g of others) { f.ships.push(...g.ships); g.ships = []; }
    S.fleets = S.fleets.filter(g => g.ships.length);
    return others.length;
  }
  function splitFleet(S, f) {
    if (f.ships.length < 2) return null;
    const half = f.ships.splice(Math.ceil(f.ships.length / 2));
    const g = newFleet(S, f.o, f.sys, []); g.ships = half;
    return g;
  }

  /* ── 연구 ── */
  function maxTier(e, b) {
    let t = 1;
    for (let k = 2; k <= 5; k++) { const n = Object.keys(e.tech).filter(id => SD.TECHS[id].b === b && SD.TECHS[id].tier >= k - 1).length; if (n >= 2) t = k; else break; }
    return t;
  }
  function techCost(S, e, id) {
    let base;
    if (id.startsWith('rep_')) base = 4500 * Math.pow(1.2, e.rep[id.slice(4)] || 0);
    else base = SD.TECH_COST[SD.TECHS[id].tier];
    return Math.round(base * (1 + 0.005 * Math.max(0, e.size - e.admin)));
  }
  function drawOptions(S, e, b) {
    const mt = maxTier(e, b);
    const av = Object.keys(SD.TECHS).filter(id => { const T = SD.TECHS[id]; return T.b === b && !e.tech[id] && T.tier <= mt && (T.req || []).every(r => e.tech[r]); });
    const opts = [];
    const pool = av.slice();
    while (opts.length < 3 && pool.length) {
      const id = wpick(pool, x => 6 - SD.TECHS[x].tier + (SD.TECHS[x].tier === mt ? 1 : 0), () => srnd(S));
      opts.push(id); pool.splice(pool.indexOf(id), 1);
    }
    if (opts.length < 3) opts.push('rep_' + b);
    e.opts[b] = opts;
  }
  function chooseTech(S, e, b, id) { if (!e.opts[b].includes(id)) return; e.cur[b] = id; checkResearch(S, e, b); }
  function techName(id) { return id.startsWith('rep_') ? SD.REPEAT[id.slice(4)].n : SD.TECHS[id].n; }
  function techDesc(id) { return id.startsWith('rep_') ? SD.REPEAT[id.slice(4)].d : SD.TECHS[id].d; }
  function checkResearch(S, e, b) {
    let guard = 0;
    while (e.cur[b] && guard++ < 5) {
      const id = e.cur[b], c = techCost(S, e, id);
      if (e.prog[b] < c) break;
      e.prog[b] -= c;
      if (id.startsWith('rep_')) e.rep[b]++; else e.tech[id] = 1;
      e.cur[b] = null;
      recalcMods(S, e);
      drawOptions(S, e, b);
      if (e.id === S.player) { log(S, `연구 완료: <b>${techName(id)}</b> — ${techDesc(id)}`, 'good'); note(S, { kind: 'toast', m: `🔬 ${techName(id)} 연구 완료`, cls: 'good' }); }
      if (e.ai || (e.autoR && e.autoR[b])) e.cur[b] = aiPickTech(S, e, b);
    }
  }
  function aiPickTech(S, e, b) {
    const pref = { martial: ['shipAtk', 'hull', 'navalCap', 'shield'], concord: ['stabFlat', 'opinion', 'growth'], inquiry: ['research'], mercantile: ['energy', 'trade'], devotion: ['authorityFlat', 'stabFlat'] }[e.ethos[0]];
    return wpick(e.opts[b], id => {
      if (id.startsWith('rep_')) return 0.5;
      const T = SD.TECHS[id]; let w = 1 + (T.d.includes('함선:') ? 2.5 : 0) + (T.d.includes('건물') ? 0.8 : 0);
      for (const k in T.mods || {}) if (pref.includes(k)) w += 1.5;
      if (T.mods && (T.mods.minerals || T.mods.energy || T.mods.alloys || T.mods.adminCap)) w += 1;
      return w;
    }, () => srnd(S));
  }

  /* ── 한 달 ── */
  function monthly(S) {
    for (const e of S.emp) if (e.alive) economy(S, e);
    diplomacy(S);
    for (const e of S.emp) if (e.alive && e.ai) { try { aiMonth(S, e); } catch (err) { if (typeof console !== 'undefined') console.error(err); } }
    if (S.autoPlayer && S.emp[S.player].alive) aiMonth(S, S.emp[S.player]);
    crisisMonth(S);
    victory(S);
  }
  function economy(S, e) {
    recalcMods(S, e);
    const inc = {}, exp = {};
    const add = (o, src, k = 1) => { for (const r in src) o[r] = (o[r] || 0) + src[r] * k; };
    let admin = 30 + (e.mods.adminCap || 0);
    const mine = colonies(S, e);
    let pops = 0;
    for (const p of mine) {
      const pe = planetEcon(S, p); p._e = pe; p.stab = pe.stab;
      add(inc, pe.out); add(exp, pe.inp); add(exp, pe.up);
      admin += pe.admin; pops += p.pops;
      // 인구 증가
      if (pe.housing > p.pops && !e.deficit.food) {
        p.grow += 6 * (1 + (e.mods.growth || 0) + pe.growthB) * Math.max(0.3, pe.h) * (p.pops < 4 ? 1.6 : 1);
        if (p.grow >= 100) { p.grow -= 100; p.pops++; }
      } else if (e.deficit.food && p.pops > 1 && srnd(S) < 0.08) p.pops--;
      if (pe.homeless > 1 && srnd(S) < 0.05) p.pops--;
    }
    for (const p of S.planets) {
      if (p.st === e.id && p.dep && S.sys[p.sys].owner === e.id) for (const r in p.dep) {
        let k = 1 + (e.mods[r] || 0); if (BR.includes(r)) k += e.mods.research || 0;
        inc[r] = (inc[r] || 0) + p.dep[r] * k;
      }
      if (p.native && p.obs === e.id) inc.soc = (inc.soc || 0) + 2 + p.native.lvl;
    }
    let nSys = 0, sbCap = 0;
    for (const sy of S.sys) if (sy.owner === e.id && sy.sb) { nSys++; exp.energy = (exp.energy || 0) + SD.STARBASE[sy.sb.lvl].up; if (sy.sb.lvl >= 1) sbCap += 2; }
    let used = 0, shipUp = 0;
    for (const f of S.fleets) if (f.o === e.id) for (const s of f.ships) { const D = SD.SHIPS[s.t]; used += D.cmd || 0; shipUp += D.up.energy || 0; }
    const cap = 20 + (e.mods.navalCap || 0) + sbCap;
    if (used > cap) shipUp *= 1 + (used - cap) / cap;
    exp.energy = (exp.energy || 0) + shipUp;
    e.naval = { used, cap };
    inc.authority = (inc.authority || 0) + (e.mods.authorityFlat || 0);
    for (const k in e.pol) if (e.pol[k]) exp.authority = (exp.authority || 0) + SD.POLICIES[k].cost;
    // 조약
    let nRes = 0;
    for (const id in e.rel) {
      const r = e.rel[id]; if (!S.emp[id].alive) continue;
      if (r.tr.trade) inc.energy = (inc.energy || 0) + 3 * (1 + (e.mods.trade || 0)) * (e.tech.s9 ? 2 : 1);
      if (r.tr.research) nRes++;
    }
    if (nRes) for (const b of BR) inc[b] = (inc[b] || 0) * (1 + 0.05 * Math.min(3, nRes));
    // 종속국 공물
    if (e.lord >= 0 && S.emp[e.lord].alive) {
      for (const r of ['energy', 'minerals']) { const t = (inc[r] || 0) * 0.2; inc[r] -= t; const L = S.emp[e.lord]; L.res[r] += t; L.inc['tribute_' + r] = (L.inc['tribute_' + r] || 0) + t; }
    }
    for (const r of SD.STOCK) {
      e.res[r] += (inc[r] || 0) - (exp[r] || 0);
      e.deficit[r] = e.res[r] < 0;
      if (e.res[r] < 0) e.res[r] = 0;
      if (r === 'authority') e.res[r] = Math.min(e.res[r], 1000);
      e.net[r] = (inc[r] || 0) - (exp[r] || 0);
    }
    e.inc = inc; e.exp = exp;
    e.need = {};
    for (const r of ['food', 'energy', 'minerals']) e.need[r] = (e.net[r] < 0 ? 2 : 0) + (e.res[r] < 150 ? 1 : 0) + (r === 'minerals' ? 0.5 : 0);
    // 연구
    for (const b of BR) { e.rsch[b] = inc[b] || 0; e.prog[b] += e.rsch[b]; if (!e.cur[b] && e.ai) e.cur[b] = aiPickTech(S, e, b); if (!e.cur[b] && e.autoR && e.autoR[b]) e.cur[b] = aiPickTech(S, e, b); checkResearch(S, e, b); }
    e.size = nSys + mine.length * 5;
    e.admin = admin;
    e.pops = pops;
    // 전쟁 피로
    if (atAnyWar(S, e.id)) e.exh = Math.min(1, e.exh + 0.008); else e.exh = Math.max(0, e.exh - 0.03);
    // 함대 전력
    e.fleetPow = S.fleets.filter(f => f.o === e.id && isMil(f)).reduce((s, f) => s + fleetPow(S, f), 0);
    e.ver = (e.ver || 0) + 1;
  }

  /* ── 접촉 ── */
  function contacts(S) {
    const n = S.sys.length;
    const vis = S.emp.map(() => new Uint8Array(n));
    for (const sy of S.sys) if (sy.owner >= 0) { vis[sy.owner][sy.id] = 1; for (const l of sy.lanes) vis[sy.owner][l] = 1; }
    for (const f of S.fleets) if (f.o >= 0) { vis[f.o][f.sys] = 1; if (f.mv) vis[f.o][f.mv.to] = 1; }
    S.vis = vis[S.player];
    for (const e of S.emp) {
      if (!e.alive) continue;
      for (const o of S.emp) {
        if (o === e || !o.alive || e.rel[o.id].contact) continue;
        let met = false;
        for (const sy of S.sys) if (vis[e.id][sy.id] && sy.owner === o.id) { met = true; break; }
        if (!met) for (const f of S.fleets) if (f.o === o.id && vis[e.id][f.sys]) { met = true; break; }
        if (met) {
          e.rel[o.id].contact = true; o.rel[e.id].contact = true;
          if (e.id === S.player || o.id === S.player) {
            const other = e.id === S.player ? o : e;
            log(S, `첫 접촉: <b>${other.name}</b>`, 'ev');
            note(S, { kind: 'contact', id: other.id });
          }
        }
      }
    }
  }

  /* ── 외교 ── */
  const TR = { nap: { n: '불가침 조약', need: 0, op: 15 }, trade: { n: '무역 협정', need: 10, op: 15 }, research: { n: '연구 협정', need: 25, op: 10 }, defense: { n: '방위 조약', need: 50, op: 25 }, alliance: { n: '동맹', need: 85, op: 40 } };
  function borderCount(S, a, b) {
    let n = 0;
    for (const sy of S.sys) if (sy.owner === a && sy.lanes.some(l => S.sys[l].owner === b)) n++;
    return n;
  }
  function opinionParts(S, a, b) {
    // a가 b를 어떻게 보는가
    const A = S.emp[a], B = S.emp[b], r = A.rel[b], L = [];
    const e0 = A.ethos[0], f0 = B.ethos[0];
    if (e0 === f0) L.push(['같은 이념', 20]);
    else if (SD.OPPOSED[e0] === f0) L.push(['반대 이념', -25]);
    else if (A.ethos[1] === f0 || B.ethos[1] === e0) L.push(['비슷한 이념', 8]);
    if (B.mods.opinion) L.push(['호감을 사는 문화', B.mods.opinion]);
    for (const k in TR) if (r.tr[k]) L.push([TR[k].n, TR[k].op]);
    if (e0 !== 'concord') { const bc = borderCount(S, a, b); if (bc) L.push(['국경 마찰', -Math.min(30, bc * 3)]); }
    if (atWar(S, a, b)) L.push(['전쟁 중', -100]);
    else if (r.truce > S.day) L.push(['휴전', -15]);
    if (r.hist) L.push(['지난 일들', Math.round(r.hist)]);
    if (B.lord === a) L.push(['우리 종속국', 30]); if (A.lord === b) L.push(['종주국', 20]);
    if (B.fleetPow > A.fleetPow * 2 && B.ethos[0] === 'martial') L.push(['위협', -15]);
    if (e0 === 'martial') L.push(['투쟁 이념의 경계심', -10]);
    return L;
  }
  function diplomacy(S) {
    for (const A of S.emp) {
      if (!A.alive) continue;
      for (const id in A.rel) {
        const r = A.rel[id], B = S.emp[id];
        if (!B.alive || !r.contact) continue;
        const tgt = opinionParts(S, A.id, B.id).reduce((s, x) => s + x[1], 0);
        r.op += (tgt - r.op) * 0.2;
        if (r.hist) r.hist = r.hist > 0 ? Math.max(0, r.hist - 0.5) : Math.min(0, r.hist + 0.5);
      }
    }
    // AI 사이 조약
    for (const A of S.emp) for (const B of S.emp) {
      if (A.id >= B.id || !A.alive || !B.alive || !A.ai || !B.ai || !A.rel[B.id].contact || atWar(S, A.id, B.id)) continue;
      const op = Math.min(A.rel[B.id].op, B.rel[A.id].op);
      for (const k of Object.keys(TR)) {
        const has = A.rel[B.id].tr[k];
        if (!has && op >= TR[k].need + 15 && srnd(S) < 0.08) setTreaty(S, A.id, B.id, k, true);
        else if (has && op < TR[k].need - 25) setTreaty(S, A.id, B.id, k, false);
      }
    }
    // 전쟁 결정·강화
    for (const A of S.emp) if (A.alive && A.ai && A.lord < 0) aiWarDecision(S, A);
    for (const w of S.wars.slice()) warMonth(S, w);
    // AI → 플레이어 제안
    const P = S.emp[S.player];
    if (P.alive && S.day % 90 === 0) for (const A of S.emp) {
      if (!A.ai || !A.alive || !A.rel[P.id].contact || atWar(S, A.id, P.id)) continue;
      const op = A.rel[P.id].op;
      for (const k of ['nap', 'trade', 'research', 'defense']) {
        if (A.rel[P.id].tr[k] || op < TR[k].need + 20 || srnd(S) > 0.15) continue;
        if ((A.ai_s.offered || 0) > S.day - YEAR * 2) break;
        A.ai_s.offered = S.day;
        note(S, { kind: 'offer', from: A.id, tr: k });
        break;
      }
    }
  }
  function setTreaty(S, a, b, k, on) {
    S.emp[a].rel[b].tr[k] = on; S.emp[b].rel[a].tr[k] = on;
    if (on && k === 'alliance') { setTreaty(S, a, b, 'defense', true); setTreaty(S, a, b, 'nap', true); }
    if (!on && k === 'nap') for (const x of ['defense', 'alliance']) if (S.emp[a].rel[b].tr[x]) setTreaty(S, a, b, x, false);
    if (a === S.player || b === S.player) log(S, `${TR[k].n} ${on ? '체결' : '파기'}: ${ename(S, a === S.player ? b : a)}`, on ? 'good' : 'warn');
  }
  function acceptance(S, from, to, k) {
    const A = S.emp[from], B = S.emp[to], r = B.rel[from];
    const L = [['그들의 호감', Math.round(r.op)], ['요구 조건', -TR[k].need]];
    if (k === 'research' && Object.keys(A.tech).length > Object.keys(B.tech).length * 1.3) L.push(['연구 격차', 10]);
    if (k === 'defense' || k === 'alliance') {
      const threats = S.emp.filter(o => o.alive && o !== A && o !== B && o.fleetPow > B.fleetPow * 1.5 && B.rel[o.id] && B.rel[o.id].op < 0).length;
      if (threats) L.push(['공동의 위협', 15 * threats]);
    }
    if (B.ethos[0] === 'martial' && k !== 'nap') L.push(['투쟁 이념', -10]);
    if (B.ethos[0] === 'concord') L.push(['화합 이념', 10]);
    if (atWar(S, from, to)) L.push(['전쟁 중', -1000]);
    return { score: L.reduce((s, x) => s + x[1], 0), parts: L };
  }
  function proposeTreaty(S, from, to, k) {
    const a = acceptance(S, from, to, k);
    if (a.score >= 0) { setTreaty(S, from, to, k, true); return null; }
    S.emp[to].rel[from].hist -= 2;
    return '거절당했습니다';
  }
  function breakTreaty(S, from, to, k) { setTreaty(S, from, to, k, false); S.emp[to].rel[from].hist -= 20; }
  function giftCost(S) { return 100 + year(S) * 4; }
  function gift(S, from, to) {
    const c = giftCost(S); const A = S.emp[from];
    if (A.res.energy < c) return '에너지가 모자랍니다';
    A.res.energy -= c; S.emp[to].res.energy += c; S.emp[to].rel[from].hist += 15;
    return null;
  }
  function warCost(S, e) { return Math.round(60 * (e.ethos[0] === 'martial' ? 0.5 : 1)); }
  function canDeclare(S, a, b) {
    const A = S.emp[a], r = A.rel[b];
    if (!r || !r.contact) return '접촉하지 않았습니다';
    if (atWar(S, a, b)) return '이미 전쟁 중입니다';
    if (r.tr.nap || r.tr.defense || r.tr.alliance) return '불가침·방위 조약을 먼저 파기해야 합니다';
    if (r.truce > S.day) return `휴전 중입니다 (${Math.ceil((r.truce - S.day) / YEAR * 10) / 10}년)`;
    if (A.lord >= 0) return '종속국은 전쟁을 선포할 수 없습니다';
    if (S.emp[b].lord === a) return '우리 종속국입니다';
    if (A.res.authority < warCost(S, A)) return `권위가 모자랍니다 (${warCost(S, A)})`;
    return null;
  }
  function declareWar(S, a, b) {
    const why = canDeclare(S, a, b); if (why) return why;
    const A = S.emp[a]; A.res.authority -= warCost(S, A);
    const w = { id: S.seq.war++, att: [a], def: [b], start: S.day, gain: {} };
    for (const k of Object.keys(TR)) if (A.rel[b].tr[k]) setTreaty(S, a, b, k, false);
    // 방위 조약·동맹·종속국 참전
    const join = (side, leader, enemy) => {
      for (const o of S.emp) {
        if (!o.alive || side.includes(o.id) || o.id === enemy) continue;
        const r = o.rel[leader];
        if ((r && (r.tr.defense || r.tr.alliance)) || o.lord === leader) { if (!w.att.includes(o.id) && !w.def.includes(o.id)) side.push(o.id); }
      }
    };
    join(w.def, b, a); join(w.att, a, b);
    S.wars.push(w);
    for (const o of S.emp) if (o.alive && o.id !== a && o.rel[a]) o.rel[a].hist -= 10;
    S.emp[b].rel[a].hist -= 40;
    S.emp[a].ai_s.lastWar = S.day;
    const names = l => l.map(x => ename(S, x)).join(', ');
    log(S, `⚔ 전쟁: ${names(w.att)} → ${names(w.def)}`, 'bad', -1, w.att.concat(w.def));
    if (w.def.includes(S.player) || w.att.includes(S.player)) note(S, { kind: 'war', war: w.id });
    return null;
  }
  function warMonth(S, w) {
    const side = id => w.att.includes(id) ? 'att' : 'def';
    const lead = { att: S.emp[w.att[0]], def: S.emp[w.def[0]] };
    if (!lead.att || !lead.def) { endWar(S, w, 'status'); return; }
    for (const s of ['att', 'def']) if (lead[s].exh >= 1) { endWar(S, w, 'status', `${lead[s].name}이(가) 전쟁 피로를 견디지 못했습니다.`); return; }
    const months = (S.day - w.start) / MONTH;
    // AI 지도자의 강화 제안
    for (const s of ['att', 'def']) {
      const L = lead[s], O = lead[s === 'att' ? 'def' : 'att'];
      if (!L.ai || months < 12) continue;
      const losing = (w.gain[O.id] || 0) > (w.gain[L.id] || 0) + 2 || L.fleetPow < O.fleetPow * 0.6;
      if ((L.exh > 0.6 || losing && months > 24) && srnd(S) < 0.3) {
        if (O.id === S.player) { if (!w.offered || S.day - w.offered > YEAR) { w.offered = S.day; note(S, { kind: 'peace', war: w.id, from: L.id }); } }
        else if (O.exh > 0.35 || !(O.fleetPow > L.fleetPow * 1.5)) { endWar(S, w, 'status'); return; }
      }
      // 압도적으로 이기면 종속 요구
      if (L.ai && O.ai && (O.exh > 0.85 || (S.emp[O.id].cap >= 0 && S.planets[S.emp[O.id].cap].owner !== O.id)) && (w.gain[L.id] || 0) > 6) { endWar(S, w, 'subject', null, L.id, O.id); return; }
    }
  }
  function peaceAcceptance(S, w, from, type) {
    const mySide = w.att.includes(from) ? 'att' : 'def', oth = mySide === 'att' ? w.def : w.att;
    const O = S.emp[oth[0]], A = S.emp[from];
    const L = [];
    L.push(['상대 전쟁 피로', Math.round(O.exh * 100)]);
    L.push(['우리 전과', Math.round((w.gain[from] || 0) * 6)]);
    L.push(['상대 전과', -Math.round((w.gain[O.id] || 0) * 6)]);
    const ratio = A.fleetPow / Math.max(1, O.fleetPow);
    L.push(['함대 전력 비', Math.round(clamp((ratio - 1) * 25, -40, 40))]);
    if (type === 'status') L.push(['현상 유지', 20]);
    else { L.push(['종속 요구', -70]); if (O.cap < 0 || S.planets[O.cap].owner !== O.id) L.push(['수도 함락', 50]); }
    L.push(['전쟁 기간', Math.round(Math.min(30, (S.day - w.start) / YEAR * 6))]);
    if (S.day - w.start < YEAR) L.push(['전쟁 초기', -35]);
    return { score: L.reduce((s, x) => s + x[1], 0), parts: L };
  }
  function proposePeace(S, w, from, type) {
    const a = peaceAcceptance(S, w, from, type);
    if (a.score < 0) return '거절당했습니다';
    const oth = w.att.includes(from) ? w.def[0] : w.att[0];
    endWar(S, w, type, null, from, oth);
    return null;
  }
  function endWar(S, w, type, why, winner, loser) {
    S.wars = S.wars.filter(x => x !== w);
    for (const a of w.att) for (const b of w.def) {
      if (!S.emp[a] || !S.emp[b]) continue;
      S.emp[a].rel[b].truce = S.emp[b].rel[a].truce = S.day + YEAR * 10;
      S.emp[a].rel[b].hist -= 20; S.emp[b].rel[a].hist -= 20;
    }
    let txt = `강화: ${w.att.map(x => ename(S, x)).join(', ')} ↔ ${w.def.map(x => ename(S, x)).join(', ')} — 현재 점령지를 유지합니다.`;
    if (type === 'subject' && winner != null) {
      const L = S.emp[loser]; L.lord = winner;
      for (const o of S.emp) if (o.lord === loser) o.lord = winner;
      txt = `강화: <b>${ename(S, loser)}</b>이(가) ${ename(S, winner)}의 종속국이 되었습니다.`;
    }
    if (why) txt = why + ' ' + txt;
    log(S, txt, 'ev', -1, w.att.concat(w.def));
    if (w.att.includes(S.player) || w.def.includes(S.player)) note(S, { kind: 'toast', m: txt, cls: 'ev' });
    S.ver++;
  }
  function aiWarDecision(S, A) {
    if (atAnyWar(S, A.id) || S.day - A.ai_s.lastWar < YEAR * 4 || year(S) < 8) return;
    const ag = SD.ETHOS[A.ethos[0]].aggr + 0.5 * SD.ETHOS[A.ethos[1]].aggr;
    if (srnd(S) > 0.012 + Math.max(0, ag) * 0.08) return;
    const cands = [];
    for (const o of S.emp) {
      if (o === A || !o.alive || !A.rel[o.id].contact || canDeclare(S, A.id, o.id) || borderCount(S, A.id, o.id) === 0) continue;
      const allies = S.emp.filter(x => x.alive && x !== o && x.rel[o.id] && (x.rel[o.id].tr.defense || x.rel[o.id].tr.alliance || x.lord === o.id));
      const theirs = o.fleetPow + allies.reduce((s, x) => s + x.fleetPow * 0.6, 0);
      const op = A.rel[o.id].op;
      if (A.fleetPow > theirs * (1.5 - ag * 0.3) && op < ag * 40) cands.push([o, A.fleetPow / Math.max(1, theirs)]);
    }
    if (!cands.length) return;
    const [o] = cands.sort((a, b) => b[1] - a[1])[0];
    declareWar(S, A.id, o.id);
  }

  /* ── AI ── */
  function aiMonth(S, e) {
    const m = S.day / MONTH;
    for (const b of BR) if (!e.cur[b]) e.cur[b] = aiPickTech(S, e, b);
    // 정책
    const war = atAnyWar(S, e.id);
    e.pol.war_econ = war && e.res.authority > 50;
    e.pol.research_drive = !war && e.res.authority > 250;
    e.pol.expansion = !war && e.res.authority > 400;
    if (e.deficit.authority) e.pol = {};
    // 행성 개발
    for (const p of colonies(S, e)) if (p.q.length < (e.res.minerals > 1500 ? 3 : e.res.minerals > 500 ? 2 : 1)) aiPlanet(S, e, p);
    // 민간선
    const sci = civShips(S, e, 'science'), con = civShips(S, e, 'construct');
    const unsurveyed = S.sys.filter(sy => !(sy.surv & (1 << e.id))).length;
    const capP = S.planets[e.cap];
    const yard = capP && capP.owner === e.id && capP.bld.includes('shipyard') ? capP : yards(S, e)[0];
    const inQ = t => S.planets.filter(p => p.owner === e.id).reduce((s, p) => s + queued(p, 's', t), 0);
    if (yard) {
      const wantSci = unsurveyed > 0 ? (year(S) > 15 ? 2 : 1) + (S.anoms.filter(a => a.emp === e.id && !a.done).length > 1 ? 1 : 0) : 0;
      if (sci.length + inQ('science') < wantSci && e.res.minerals > 120) buildShip(S, yard, 'science');
      const work = S.fleets.filter(f => f.o === e.id && f.ships[0] && f.ships[0].t === 'construct').reduce((s, f) => s + f.q.length + (f.ord ? 1 : 0), 0);
      if (con.length + inQ('construct') < (work > 3 ? 2 : 1) + (year(S) > 25 ? 1 : 0) && e.res.minerals > 120) buildShip(S, yard, 'construct');
    }
    for (const f of sci) f.auto = true;
    // 전초 기지
    const oc = outpostCost(e);
    const pending = S.fleets.filter(f => f.o === e.id).reduce((s, f) => s + f.q.filter(o => o.k === 'outpost').length + (f.ord && f.ord.k === 'outpost' ? 1 : 0), 0);
    if (con.length && pending < 2 && e.res.authority >= oc.authority && e.res.alloys >= oc.alloys + 40 && e.size < e.admin * 1.5 + 10) {
      let best = null, bs = -1;
      for (const sy of S.sys) {
        if (canOutpost(S, e, sy.id)) continue;
        let sc = 1;
        for (const id of sy.pl) { const p = S.planets[id]; if (p.dep) sc += 1.5; const h = hab(e, p.cls); if (h >= 0.5 && !p.native && p.owner < 0) sc += 3 * h; }
        sc += srnd(S) * 0.5;
        if (sc > bs) { bs = sc; best = sy.id; }
      }
      if (best != null) cmdOutpost(S, e, best);
    }
    // 채굴·연구 기지
    if (con.length && e.res.minerals > 160) {
      const p = S.planets.find(p => !canStation(S, e, p));
      if (p) cmdStation(S, e, p);
    }
    // 식민
    const colonizing = S.planets.filter(p => p.owner === e.id && p.col > 0).length + inQ('colony') + S.fleets.filter(f => f.o === e.id && f.ships[0] && f.ships[0].t === 'colony').length;
    if (colonizing < 1 + (year(S) > 20 ? 1 : 0) && e.res.minerals > 200 && e.res.food > 100 && e.net.food > 0) {
      let best = null, bs = 0;
      for (const p of S.planets) { if (canColonize(S, e, p)) continue; const h = hab(e, p.cls); const sc = h * p.size + (p.cls === 'paradise' ? 20 : 0); if (h >= 0.5 || (h >= 0.3 && year(S) > 30)) if (sc > bs) { bs = sc; best = p; } }
      if (best) cmdColonize(S, e, best);
    }
    // 원시 문명
    for (const p of S.planets) if (p.native && S.sys[p.sys].owner === e.id) {
      if (p.obs == null && sci.length && !S.fleets.some(f => f.o === e.id && f.q.some(o => o.k === 'obs' && o.tgt === p.id))) cmdObserve(S, e, p);
      else if (p.obs === e.id && !p.uplift && e.res.authority > 300 && e.ethos[0] !== 'martial') cmdUplift(S, e, p);
    }
    // 기지 강화
    if (capP && capP.owner === e.id) {
      const sy = S.sys[capP.sys];
      if (sy.owner === e.id && sy.sb && !sy.sb.q && e.res.alloys > 300 + (SD.STARBASE[sy.sb.lvl + 1] || {}).cost?.alloys) upgradeStarbase(S, sy);
    }
    for (const p of colonies(S, e)) { const sy = S.sys[p.sys]; if (sy.owner === e.id && sy.sb && sy.sb.lvl === 0 && !sy.sb.q && e.res.alloys > 350 && p.pops >= 6) { upgradeStarbase(S, sy); break; } }
    // 군함
    const ag = Math.max(0, SD.ETHOS[e.ethos[0]].aggr);
    const want = war || S.crisis.state === 'active' ? 1.05 : 0.35 + ag * 0.4 + (year(S) > 40 ? 0.15 : 0);
    if (e.naval && yard && e.naval.used < e.naval.cap * want) {
      const types = SD.MIL.filter(t => !shipAllowed(S, e, t));
      const best = types[types.length - 1];
      const t = types.length > 1 && srnd(S) < 0.35 ? types[types.length - 2] : best;
      const reserve = war ? 20 : 120;
      if (e.res.alloys >= SD.SHIPS[t].cost.alloys + reserve && yard.q.filter(x => x.k === 's').length < 2) buildShip(S, yard, t);
    }
    // 조선소 추가
    if (yards(S, e).length < 1 + Math.floor(colonies(S, e).length / 5)) {
      const p = colonies(S, e).filter(p => !p.bld.includes('shipyard') && p.pops >= 8).sort((a, b) => b.pops - a.pops)[0];
      if (p && e.res.minerals > 300) buildBuilding(S, p, 'shipyard');
    }
    aiFleets(S, e);
  }
  function aiPlanet(S, e, p) {
    const pe = p._e || planetEcon(S, p);
    const free = pe.housing - p.pops, un = pe.unemployed, net = e.net;
    const tryD = k => !buildDistrict(S, p, k);
    const tryB = b => !buildBuilding(S, p, b);
    const minR = 80;
    if (e.res.minerals < minR) return;
    if ((net.food < 2 || e.res.food < 40) && (tryD('farm') || tryB('hydro'))) return;
    if ((net.energy < 4 || e.deficit.energy) && tryD('gen')) return;
    if (p.stab < 35 && (tryB('plaza') || tryB('precinct'))) return;
    if (un >= (e.res.minerals > 800 ? 1 : 2) && pe.slotsMax > p.bld.length + queued(p, 'b')) {
      const opts = [];
      const alloyNet = net.alloys || 0;
      if ((net.minerals || 0) > 10 && alloyNet < (net.minerals || 0) * 0.6) opts.push('foundry');
      opts.push(pick(['lab_p', 'lab_s', 'lab_e'], () => srnd(S)));
      if (e.tech.s7 && !p.bld.includes('admin') && e.size > e.admin) opts.unshift('admin');
      if (e.tech.s9) opts.push('exchange');
      if (e.tech.s8 && p.pops < 12) opts.push('clinic');
      if (e.tech.p15) opts.push('starforge');
      if (e.tech.p16) opts.push('nexus');
      if (atAnyWar(S, e.id) && p.pops > 10) opts.push('fortress');
      for (const b of opts) if (tryB(b)) return;
    }
    if (free < 2 && tryD('city')) return;
    if (un >= 1 || free >= 3) {
      const order = (net.minerals || 0) < 8 + year(S) * 0.4 ? ['mine', 'gen', 'farm'] : (net.energy || 0) < 10 + year(S) * 0.3 ? ['gen', 'mine', 'farm'] : ['mine', 'gen', 'farm'];
      if (un >= 1 && pe.slotsMax > p.bld.length + queued(p, 'b') && tryB(pick(['lab_p', 'lab_s', 'lab_e'], () => srnd(S)))) return;
      for (const k of order) if (free >= 2 || un === 0) { if (tryD(k)) return; }
    }
    if (free <= 0) tryD('city') || tryD('gen') || tryD('mine');
  }
  function aiFleets(S, e) {
    const mil = S.fleets.filter(f => f.o === e.id && isMil(f));
    if (!mil.length) return;
    // 같은 곳에 서 있는 함대는 합친다
    for (const f of mil) if (f.ships.length && !f.mv && !f.path.length) mergeHere(S, f);
    const fl = S.fleets.filter(f => f.o === e.id && isMil(f)).sort((a, b) => fleetPow(S, b) - fleetPow(S, a));
    if (!fl.length) return;
    const main = fl[0], mp = fleetPow(S, main);
    const capSys = e.cap >= 0 ? S.planets[e.cap].sys : main.sys;
    // 작은 함대는 본대로
    for (const f of fl.slice(1)) if (!f.mv && !f.path.length && f.sys !== main.sys && !(f.ord && f.ord.k === 'invade')) order(S, f, main.path.length ? main.path[main.path.length - 1] : main.sys, { k: 'move' });
    if (main.ord && main.ord.k === 'invade' && main.sys === S.planets[main.ord.tgt].sys) return;
    // 전투 중 열세면 후퇴
    const here = hostilesAt(S, main.sys, e.id);
    if (here.length) {
      const hp = here.reduce((s, h) => s + (h.ships ? fleetPow(S, h) : sbStats(S, h.sb).pow), 0);
      if (hp > mp * 1.6 && main.sys !== capSys) { order(S, main, capSys, { k: 'move' }); return; }
      if (!main.path.length) return;
    }
    if (main.path.length) return;
    const d = hops(S, main.sys);
    // 영토 안의 적(위기·전쟁 상대) 요격
    let threat = null, tp = 0;
    for (const g of S.fleets) {
      if (g.o === e.id || g.mv || !isMil(g) || !atWar(S, e.id, g.o) || g.o === MONSTER) continue;
      if (S.sys[g.sys].owner !== e.id) continue;
      const p = fleetPow(S, g);
      if (p < mp * 1.1 && (!threat || d[g.sys] < d[threat.sys])) { threat = g; tp = p; }
    }
    if (threat) { order(S, main, threat.sys, { k: 'attack' }); return; }
    const enemies = S.emp.filter(o => o.alive && o !== e && atWar(S, e.id, o.id));
    if (enemies.length) {
      // 함락 가능한 적 행성 → 침공
      const ids = new Set(enemies.map(o => o.id));
      const T = fleetStats(S, main).troops;
      let target = null, best = 1e9;
      for (const p of S.planets) {
        if (!ids.has(p.owner) || d[p.sys] < 0) continue;
        const sy = S.sys[p.sys];
        const defended = sy.owner === p.owner && sy.sb && sy.sb.hull > 0;
        const sbP = defended ? sbStats(S, sy).pow : 0;
        if (sbP > mp * 0.9) continue;
        if (garrisonOf(S, p) > T * 0.95 && !defended) continue;
        const sc = d[p.sys] * 3 + (defended ? 2 : 0) - (p.id === S.emp[p.owner].cap ? 3 : 0);
        if (sc < best) { best = sc; target = p; }
      }
      if (target) {
        const sy = S.sys[target.sys];
        if (main.sys === target.sys) { if (!(sy.owner === target.owner && sy.sb && sy.sb.hull > 0)) invade(S, main, target); }
        else order(S, main, target.sys, { k: 'invade', tgt: target.id });
        return;
      }
      // 아니면 적 기지
      let ts = null; best = 1e9;
      for (const sy of S.sys) { if (!ids.has(sy.owner) || d[sy.id] < 0) continue; const sp = sbStats(S, sy).pow; if (sp > mp * 0.9) continue; if (d[sy.id] < best) { best = d[sy.id]; ts = sy; } }
      if (ts) { order(S, main, ts.id, { k: 'attack' }); return; }
    }
    // 위기: 가까운 위기 함대나 관문을 친다
    if (S.crisis.state === 'active' && !enemies.length) {
      let best = null, bs = 1e9;
      for (const g of S.fleets) {
        if (g.o !== CRISIS || g.mv || d[g.sys] < 0 || d[g.sys] > 6) continue;
        if (fleetPow(S, g) * 1.2 > mp) continue;
        if (d[g.sys] < bs) { bs = d[g.sys]; best = g.sys; }
      }
      if (best == null) for (const gid of S.crisis.gates) {
        const gsy = S.sys[gid]; if (d[gid] < 0 || d[gid] > 12) continue;
        const guard = S.fleets.filter(g => g.o === CRISIS && g.sys === gid && !g.mv).reduce((s, g) => s + fleetPow(S, g), 0);
        if (mp > (sbStats(S, gsy).pow + guard) * 1.3 && d[gid] < bs) { bs = d[gid]; best = gid; }
      }
      if (best != null) { order(S, main, best, { k: 'attack' }); return; }
    }
    // 평화 시: 이웃 괴물 사냥
    if (!enemies.length && mp > 0) {
      for (const sy of S.sys) {
        if (sy.mon < 0 || d[sy.id] < 0 || d[sy.id] > 6) continue;
        if (!sy.lanes.some(l => S.sys[l].owner === e.id)) continue;
        const M = S.fleets.find(f => f.id === sy.mon); if (!M) { sy.mon = -1; continue; }
        if (mp > fleetPow(S, M) * 1.6) { order(S, main, sy.id, { k: 'attack' }); return; }
      }
    }
    if (main.sys !== capSys && !enemies.length) order(S, main, capSys, { k: 'move' });
  }

  /* ── 위기 ── */
  function crisisMonth(S) {
    const C = S.crisis;
    if (C.state === 'none' && year(S) >= C.year) {
      const caps = S.emp.filter(e => e.alive && e.cap >= 0).map(e => hops(S, S.planets[e.cap].sys));
      const rim = S.sys.filter(sy => Math.hypot(sy.x, sy.y) > S.R * 0.7 && sy.mon < 0);
      rim.sort((a, b) => Math.min(...caps.map(d => d[b.id] < 0 ? 99 : d[b.id])) - Math.min(...caps.map(d => d[a.id] < 0 ? 99 : d[a.id])));
      const gates = [];
      for (const sy of rim) { if (gates.length >= 3) break; if (gates.some(g => Math.hypot(S.sys[g].x - sy.x, S.sys[g].y - sy.y) < S.R * 0.6)) continue; gates.push(sy.id); }
      const scale = crisisScale(S);
      for (const g of gates) {
        const sy = S.sys[g];
        if (sy.owner >= 0) { sy.owner = -1; sy.sb = null; }
        for (const id of sy.pl) { const p = S.planets[id]; if (p.owner >= 0) { const o = S.emp[p.owner]; p.owner = -1; p.pops = 0; p.cls = SD.PC[p.cls].g ? 'ash' : p.cls; checkDead(S, o); } }
        sy.gate = { hull: 12000 * scale, atk: 60 * scale };
        spawnCrisis(S, g, 1);
      }
      C.gates = gates; C.state = 'active'; C.next = S.day + YEAR * 2.5; C.wave = 1;
      log(S, `<b>${SD.CRISIS.n}</b>이(가) 은하 가장자리에 관문을 열었습니다! 관문 ${gates.length}개를 모두 무너뜨려야 합니다.`, 'bad');
      note(S, { kind: 'crisis' });
      S.ver++;
    } else if (C.state === 'active' && S.day >= C.next) {
      C.wave++; C.next = S.day + YEAR * 2.5;
      const have = S.fleets.filter(f => f.o === CRISIS).reduce((s, f) => s + f.ships.length, 0);
      if (have < 90) for (const g of C.gates) spawnCrisis(S, g, C.wave);
      log(S, `${SD.CRISIS.n}의 새 함대가 관문에서 쏟아져 나옵니다. (${C.wave}차)`, 'bad');
    }
    // 정화: 위기 함대가 머무는 적 행성은 인구가 줄어든다
    if (C.state === 'active') for (const f of S.fleets) {
      if (f.o !== CRISIS || f.mv) continue;
      const sy = S.sys[f.sys];
      if (sy.sb && sy.owner >= 0) continue;
      for (const id of sy.pl) {
        const p = S.planets[id]; if (p.owner < 0 && !p.native) continue;
        if (p.native) { p.native.pops -= 2; if (p.native.pops <= 0) { p.native = null; p.cls = 'ash'; } continue; }
        p.pops -= 2;
        if (p.pops <= 0) {
          const o = S.emp[p.owner]; p.owner = -1; p.pops = 0; p.q = []; p.bld = []; p.dist = { city: 0, gen: 0, mine: 0, farm: 0 }; p.cls = 'ash';
          log(S, `${p.name}이(가) ${SD.CRISIS.n}에게 정화되었습니다.`, 'bad', p.sys, [o.id]);
          if (o.cap === p.id) relocateCapital(S, o, p);
          checkDead(S, o); S.ver++;
        }
      }
    }
  }
  function crisisScale(S) {
    const top = Math.max(200, ...S.emp.filter(e => e.alive).map(e => e.fleetPow));
    return clamp(top / 1500, 0.6, 6);
  }
  function spawnCrisis(S, gid, wave) {
    const pows = S.emp.filter(e => e.alive).map(e => e.fleetPow).sort((a, b) => b - a);
    const top = Math.max(300, ((pows[0] || 0) + (pows[1] || pows[0] || 0)) / 2);
    const target = top * (0.35 + 0.08 * wave) * (S.opt.crisisK || 1);
    const per = Math.sqrt(48 * 820);
    const n = clamp(Math.round(target / per), 4, 40);
    const f = newFleet(S, CRISIS, gid, [], `${SD.CRISIS.n} ${wave}차 함대`);
    f.ships = Array.from({ length: n }, () => ({ t: 'c_hunter', hull: 620, sh: 200, mh: 620, ms: 200, atk: 48 }));
  }
  function crisisFleets(S) {
    if (S.crisis.state !== 'active') return;
    for (const f of S.fleets) {
      if (f.o !== CRISIS || f.mv || f.path.length) continue;
      const sy = S.sys[f.sys];
      if ((sy.owner >= 0 && sy.sb) || sy.pl.some(id => S.planets[id].owner >= 0 || S.planets[id].native)) continue;
      const d = hops(S, f.sys);
      let best = -1, bd = 999;
      for (const s2 of S.sys) {
        if (d[s2.id] < 0) continue;
        const juicy = (s2.owner >= 0 && s2.sb) || s2.pl.some(id => S.planets[id].owner >= 0);
        if (!juicy) continue;
        const sc = d[s2.id] - (s2.pl.some(id => S.planets[id].owner >= 0) ? 1.5 : 0);
        if (sc < bd) { bd = sc; best = s2.id; }
      }
      if (best >= 0) order(S, f, best, { k: 'attack' });
    }
  }

  /* ── 승패 ── */
  function victory(S) {
    const P = S.emp[S.player];
    if (!P.alive) return;
    const total = S.sys.length;
    const mine = S.sys.filter(sy => sy.owner === P.id || (sy.owner >= 0 && S.emp[sy.owner].lord === P.id)).length;
    S.domin = mine / total;
    const rivals = S.emp.filter(e => e.alive && e !== P && e.lord !== P.id).length;
    if (!S.won && S.domin >= 0.5) { S.won = 'domination'; note(S, { kind: 'victory', type: 'domination' }); }
    else if (!S.won && rivals === 0) { S.won = 'conquest'; note(S, { kind: 'victory', type: 'conquest' }); }
  }

  return {
    MONTH, YEAR, MONSTER, CRISIS, TR,
    dist, year, dateStr, owned, colonies, isCiv, isMil, hab, planetEcon, slotsOf, fleetStats, fleetPow, fleetSpeed, sbStats, shipMax, newFleet, newShip,
    path, hops, atWar, warOf, atAnyWar, recalcMods, recalcAll, drawOptions, chooseTech, techCost, techName, techDesc, maxTier,
    tick, monthly, aiMonth, buildDistrict, buildBuilding, buildShip, cancelQ, demolish, upgradeStarbase, canDistrict, canBuilding, shipAllowed, queued, yards, nearestYard,
    cmdSurvey, cmdAnom, cmdOutpost, cmdStation, cmdColonize, cmdObserve, cmdUplift, canOutpost, canStation, canColonize, outpostCost, civShips,
    moveFleet, invade, canInvade, mergeHere, splitFleet, garrisonOf,
    opinionParts, acceptance, proposeTreaty, breakTreaty, gift, giftCost, canDeclare, declareWar, warCost, peaceAcceptance, proposePeace, endWar, setTreaty, borderCount,
    crisisScale, log, note, ename, costOk,
  };
})();
