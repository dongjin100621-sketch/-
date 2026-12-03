/* 변경의 불씨 — 일: 예약, 생각(무엇을 할지), 작업 종류별 일감 찾기, 일의 단계별 실행 */
(function () {
'use strict';
const G = globalThis.G;
const C = G.C;
const J = G.JOBS = {};

/* ───────────── 예약 ───────────── */
G.isRes = function (key, p) { const o = G.S.resv[key]; return !!(o && (!p || o !== p.id) && G.pawn(o)); };
G.reserve = function (p, key) {
  if (G.isRes(key, p)) return false;
  G.S.resv[key] = p.id; (p.rk || (p.rk = [])).push(key); return true;
};
G.unres1 = function (p, key) { if (G.S.resv[key] === p.id) delete G.S.resv[key]; if (p.rk) p.rk = p.rk.filter(k => k !== key); };
G.unreserve = function (p) { if (p.rk) for (const k of p.rk) if (G.S.resv[k] === p.id) delete G.S.resv[k]; p.rk = []; };
const bad = (p, key) => p.bad && p.bad[key] > G.S.tick;

G.setJob = function (p, j) {
  G.endJob(p);
  for (const k of (j.res || [])) if (!G.reserve(p, k)) { G.unreserve(p); return false; }
  j.s = j.s || 0; p.job = j; return true;
};
G.endJob = function (p, fail) {
  const j = p.job;
  G.unreserve(p);
  if (p.carryPawn) { const o = G.pawn(p.carryPawn); if (o) { o.carriedBy = null; o.x = Math.round(p.x); o.y = Math.round(p.y); } p.carryPawn = null; }
  if (p.carry) G.dropCarry(p);
  p.job = null; p.path = null; p.inBed = null; p.working = null;
  if (fail) {
    p.thinkAt = G.S.tick + 40;
    if (j && j.key) { (p.bad || (p.bad = {}))[j.key] = G.S.tick + G.TPH * 2; }
  }
};
G.runJob = function (p) {
  const j = p.job, f = J[j.type];
  if (!f) { G.endJob(p, true); return; }
  const r = f(p, j);
  if (r === true) G.endJob(p); else if (r === false) G.endJob(p, true);
};

/* ───────────── 찾기 도우미 ───────────── */
function nearestOf(p, cands, adj) {
  const W = G.S.W, from = G.ptile(p);
  for (const c of cands) c.d = Math.hypot(c.i % W - p.x, ((c.i / W) | 0) - p.y);
  cands.sort((a, b) => a.d - b.d);
  for (const c of cands) {
    if (c.key && (G.isRes(c.key, p) || bad(p, c.key))) continue;
    if (!G.reachable(from, c.i, adj)) continue;
    if (G.allowedTile && !G.allowedTile(p, c.i)) continue;
    return c;
  }
  return null;
}
G.nearestOf = nearestOf;
G.findItem = function (p, pred, maxD) {
  const S = G.S, W = S.W, from = G.ptile(p), cands = [];
  for (const [i, it] of S.items) {
    if (it.forb || !pred(it, i)) continue;
    const d = Math.hypot(i % W - p.x, ((i / W) | 0) - p.y); if (maxD && d > maxD) continue;
    cands.push([i, d]);
  }
  cands.sort((a, b) => a[1] - b[1]);
  for (const [i] of cands) {
    if (G.isRes('item:' + i, p) || bad(p, 'item:' + i)) continue;
    if (!G.reachable(from, i, false)) continue;
    return i;
  }
  return null;
};
G.findStore = function (p, it, from) {
  const S = G.S, W = S.W, fx = from % W, fy = (from / W) | 0, pt = G.ptile(p);
  let best = -1, bd = 1e9;
  const cat = G.ITEM[it.t].cat;
  for (const z of S.zones.values()) {
    if (z.type !== 'stock' || !z.filter[cat]) continue;
    for (const i of G.zoneCells(z.id)) {
      if (i === from) continue;
      const sp = G.spaceFor(i, it.t); if (sp <= 0) continue;
      const cur = S.items.get(i);
      const d = Math.hypot(i % W - fx, ((i / W) | 0) - fy) - (cur ? 4 : 0) - (z.pri || 1) * 0;
      if (d >= bd) continue;
      if (G.isRes('cell:' + i, p)) continue;
      if (!G.reachable(pt, i, false)) continue;
      best = i; bd = d;
    }
  }
  return best < 0 ? null : best;
};
G.bedOccupied = function (b, except) {
  for (const o of G.S.pawns) if (!o.dead && o !== except && o.inBed === b.id) return true;
  return false;
};
G.findBed = function (p, carrier) {
  const S = G.S; const from = G.ptile(carrier || p);
  const pris = p.fac === 'prisoner';
  if (p.bed) { const b = S.blds.get(p.bed); if (b && !b.bp && !!b.prison === pris && !G.bedOccupied(b, p) && G.reachable(from, b.i)) return b; if (!b || b.bp || !!b.prison !== pris) p.bed = null; }
  const owned = new Set(S.pawns.filter(o => !o.dead && o.fac === 'col' && o.bed).map(o => o.bed));
  const cands = [];
  for (const b of S.blds.values()) if (!b.bp && G.BLD[b.t].bed && !!b.prison === pris && !G.bedOccupied(b, p)) cands.push({ i: b.i, b, own: owned.has(b.id) });
  const free = cands.filter(c => !c.own);
  const pickFrom = free.length ? free : (p.down || G.needsBedRest(p) ? cands : []);
  const c = nearestOf(carrier || p, pickFrom, false);
  if (!c) return null;
  if (!c.own && (p.fac === 'col' || pris)) p.bed = c.b.id;
  return c.b;
};
G.findSeat = function (p) {
  const S = G.S, from = G.ptile(p), cands = [];
  for (const b of S.blds.values()) if (!b.bp && G.BLD[b.t].table && G.cheb(b.i, from) < 30) cands.push({ i: b.i, b });
  const W = S.W;
  for (const c of cands) c.d = G.tdist(c.i, from);
  cands.sort((a, b) => a.d - b.d);
  // 의자가 놓인 자리를 먼저, 없으면 식탁 옆 빈칸
  for (const chair of [true, false]) for (const c of cands) {
    for (const n of G.nbrs(c.i, false)) {
      const sb = G.bldAt(n), isChair = !!(sb && !sb.bp && G.BLD[sb.t].seat);
      if (chair !== isChair || !G.standable(n) || (sb && !isChair) || G.isRes('seat:' + n, p) || !G.reachable(from, n)) continue;
      if (G.reserve(p, 'seat:' + n)) return n;
    }
  }
  return null;
};
G.invKey = it => it.t === 'carcass' ? 'carcass:' + it.kind : it.t;
G.invCount = function (b, any) {
  let n = 0; if (!b.inv) return 0;
  for (const k in b.inv) if (any.includes(k.split(':')[0])) n += b.inv[k];
  return n;
};
G.billWants = function (bill) {
  if (bill.mode === 'n') return bill.left > 0;
  if (bill.mode === 'until') { const r = G.RECIPE[bill.r]; const k = r.out === 'butcher' ? 'meat' : Object.keys(r.out)[0]; return G.countItem(k) < bill.n; }
  return true;
};
G.ingAvail = function (b, r, haveTypes) {
  for (const sp of r.ing) {
    let n = G.invCount(b, sp.any);
    if (n >= sp.n) continue;
    for (const it of G.S.items.values()) if (!it.forb && sp.any.includes(it.t)) { n += it.n; if (n >= sp.n) break; }
    if (n < sp.n) return false;
  }
  return true;
};

/* ───────────── 생각 ───────────── */
/* G.THINK_MOD: 다른 모듈이 할 일 후보 목록(tries)을 고치는 함수 (p, tries, THINK_F) */
const THINK_F = {};
G.think = function (p) {
  if (!THINK_F.work) Object.assign(THINK_F, { eat: jobEat, warm: jobWarm, bedrest: jobBedRest, sleep: jobSleep, joy: jobJoy, gear: jobGear, work: jobWork, idle: jobIdle });
  const S = G.S;
  if (S.tick < (p.thinkAt || 0)) return;
  const tries = [];
  const hy = G.hed(p, 'hypo') || G.hed(p, 'heat');
  // 굶주림이 가장 먼저(병상·몸 녹이기는 배고프면 스스로 끝나므로 순서가 바뀌면 같은 일을 되풀이한다)
  if (p.food < 0.15) tries.push(jobEat);
  if (hy && hy.sev > 0.22 && p.food >= 0.15) tries.push(jobWarm);
  if (p.food >= 0.15 && p.food < 0.3) tries.push(jobEat);
  if (p.food >= 0.2 && ((G.needsBedRest(p) && G.pain(p) > 0.12) || p.blood < 0.6 || G.hed(p, 'plague'))) tries.push(jobBedRest);
  if (p.rest < 0.22 || (G.sleepWindow(p) && p.rest < 0.85)) tries.push(jobSleep);
  if (p.joy < 0.3 && !G.sleepWindow(p)) tries.push(jobJoy);
  if (S.tick >= (p.gearAt || 0)) { p.gearAt = S.tick + G.TPH * 2; tries.push(jobGear); }
  tries.push(jobWork);
  if (p.joy < 0.8) tries.push(jobJoy);
  tries.push(jobIdle);
  for (const f of G.THINK_MOD) f(p, tries, THINK_F);
  for (const f of tries) {
    const j = f(p);
    if (j && G.setJob(p, j)) return;
  }
  p.thinkAt = S.tick + 30;
};
/* 체온: 가장 가까운 알맞은 온도의 칸(방 안이나 모닥불 곁)으로 가서 쉰다 */
G.findComfy = function (p) {
  const S = G.S, from = G.ptile(p), [mn, mx] = G.comfort(p), cold = !!G.hed(p, 'hypo');
  const ok = t => cold ? t >= mn - 2 : t <= mx + 2;
  let best = null, bd = 1e9;
  if (C.rooms) for (const r of C.rooms) {
    if (!r || !ok(r.temp)) continue;
    for (const i of r.cells) { const d = G.tdist(i, from); if (d < bd && G.standable(i) && !G.bldAt(i) && G.reachable(from, i)) { bd = d; best = i; } }
  }
  if (best == null && cold && C.outHeat) for (const h of C.outHeat) for (const n of G.nbrs(h.i, true)) {
    const d = G.tdist(n, from); if (d < bd && G.standable(n) && !G.bldAt(n) && G.reachable(from, n)) { bd = d; best = n; }
  }
  return best;
};
function jobWarm(p) {
  const to = G.findComfy(p); if (to == null) return null;
  return { type: 'warm', to };
}
J.warm = function (p, j) {
  if (j.s === 0) { const r = G.goTo(p, j.to); if (r === -1) return false; if (r === 1) j.s = 1; return; }
  const h = G.hed(p, 'hypo') || G.hed(p, 'heat');
  if (!h || h.sev < 0.06 || p.food < 0.15) return true;
  p.rest = Math.min(1, p.rest + 1 / (20 * G.TPH));
};
function jobBedRest(p) {
  const b = G.findBed(p);
  return { type: 'bedrest', b: b ? b.id : null, at: G.ptile(p) };
}
function jobEat(p) {
  const S = G.S, W = S.W, from = G.ptile(p);
  let best = null, bs = 1e9;
  for (const [i, it] of S.items) {
    const d = G.ITEM[it.t]; if (!d.nut || it.forb) continue;
    const s = Math.hypot(i % W - p.x, ((i / W) | 0) - p.y) + (d.raw ? 14 : 0) - (it.t === 'feast' ? 4 : 0) + (it.rot || 0) * -3;
    if (s >= bs) continue;
    if (!G.reachable(from, i, false) || bad(p, 'item:' + i)) continue;
    best = i; bs = s;
  }
  if (best == null) return null;
  const it = S.items.get(best), d = G.ITEM[it.t];
  const n = d.meal ? 1 : G.clamp(Math.ceil((1 - p.food) / d.nut), 1, it.n);
  return { type: 'eat', i: best, n, key: 'item:' + best };
}
function jobSleep(p) {
  const b = G.findBed(p);
  return { type: 'sleep', b: b ? b.id : null, at: G.ptile(p) };
}
function jobJoy(p) {
  const S = G.S, from = G.ptile(p), opts = [];
  for (const b of S.blds.values()) {
    const d = G.BLD[b.t]; if (b.bp || !d.joy) continue;
    if (G.isRes('joy:' + b.id, p) || G.cheb(b.i, from) > 45 || !G.reachable(from, b.i, true)) continue;
    opts.push({ w: d.joyRate * 2, j: { type: 'joy', b: b.id, res: ['joy:' + b.id] } });
  }
  if (p.joy < 0.6) {
    const ale = G.findItem(p, it => it.t === 'ale' || it.t === 'wine', 50);
    if (ale != null) opts.push({ w: 2.2, j: { type: 'joy', ale: ale, res: ['item:' + ale] } });
  }
  opts.push({ w: 1, j: { type: 'joy', walk: true } });
  return G.wpick(opts, o => o.w).j;
}
function jobIdle(p) {
  const S = G.S, W = S.W, from = G.ptile(p);
  for (let k = 0; k < 8; k++) {
    const x = Math.round(p.x) + G.ri(-5, 5), y = Math.round(p.y) + G.ri(-5, 5);
    if (!G.inb(x, y)) continue; const i = x + y * W;
    if (G.standable(i) && G.reachable(from, i)) return { type: 'wander', to: i };
  }
  return { type: 'wait', until: S.tick + 60 };
}
G.weaponScore = function (p, k) {
  if (!k) return 0.06 + G.lv(p, 'melee') * 0.004;
  const w = G.WEAPON[k], dps = w.dmg / w.cd;
  if (w.melee) return dps * (0.6 + 0.04 * G.lv(p, 'melee')) * (G.trait(p, 'brawler') ? 1.5 : 1);
  if (w.magic) { const a = G.lv(p, 'arcane'); if (a < 4) return 0; return dps * (0.5 + 0.045 * a) * 1.7 * G.traitVal(p, 'arcane', 1); }
  return dps * (0.5 + 0.045 * G.lv(p, 'shoot')) * (1 + w.range / 25) * (G.trait(p, 'brawler') ? 0.3 : 1);
};
G.armorScore = function (p, k) {
  if (!k) return 0; const A = G.APPAREL[k] || G.HELM[k], cold = G.outTemp() < 8;
  return A.armor * 100 + A.insul * (cold ? 1.6 : 0.3) + (A.arcane && G.lv(p, 'arcane') >= 5 ? 25 : 0) - (A.speed ? (1 - A.speed) * 70 : 0);
};
function jobGear(p) {
  if (p.gearLock) return null;
  const S = G.S;
  if (G.isViolent(p)) {
    const qf = q => G.qMul ? G.qMul('dmg', q) : 1;
    const cur = G.weaponScore(p, p.weapon) * qf(p.q && p.q.weapon);
    let best = null, bs = cur * 1.12 + 0.001;
    for (const [i, it] of S.items) {
      if (G.ITEM[it.t].cat !== 'weapon' || it.forb) continue;
      const s = G.weaponScore(p, it.t) * qf(it.q); if (s > bs && !G.isRes('item:' + i, p) && G.reachable(G.ptile(p), i)) { bs = s; best = i; }
    }
    if (best != null) return { type: 'equip', i: best, slot: 'weapon', t: S.items.get(best).t, res: ['item:' + best] };
  }
  for (const slot of ['armor', 'helm']) {
    const qa = q => G.qMul ? G.qMul('armor', q) : 1;
    const cur = G.armorScore(p, p[slot]) * qa(p.q && p.q[slot]);
    let best = null, bs = cur + 3;
    for (const [i, it] of S.items) {
      const d = G.ITEM[it.t]; if (d.cat !== 'apparel' || it.forb || !!d.helm !== (slot === 'helm')) continue;
      const s = G.armorScore(p, it.t) * qa(it.q); if (s > bs && !G.isRes('item:' + i, p) && G.reachable(G.ptile(p), i)) { bs = s; best = i; }
    }
    if (best != null) return { type: 'equip', i: best, slot, t: S.items.get(best).t, res: ['item:' + best] };
  }
  return null;
}
function jobWork(p) {
  for (let pr = 1; pr <= 4; pr++) for (const w of G.WORKS) {
    if (p.prio[w.k] !== pr) continue;
    const j = GIVERS[w.k](p);
    if (j) { j.work = true; j.wt = w.k; if (j.key && !j.res) j.res = [j.key]; return j; }
  }
  return null;
}

/* ───────────── 작업 종류별 일감 ───────────── */
// 병상에 누운 사람은 남을 치료하러 가지 않으므로 '다른 의사'로 치지 않는다(모두 누우면 아무도 치료하지 않던 문제)
function otherDoctor(p) { return G.colonists().some(o => o !== p && !o.down && !o.mental && o.prio.doctor > 0 && !o.drafted && !(o.job && o.job.type === 'bedrest' && G.needsBedRest(o))); }
const GIVERS = {
  doctor(p) {
    const S = G.S, from = G.ptile(p);
    for (const o of G.colonists()) {
      if (o === p || !o.down || o.inBed || o.carriedBy || G.isRes('pat:' + o.id, p) || bad(p, 'pat:' + o.id)) continue;
      if (!G.reachable(from, G.ptile(o), true)) continue;
      const b = G.findBed(o, p);
      if (!b && (G.indoors(G.ptile(o)) || nearestIndoor(p) == null)) continue;
      return { type: 'rescue', pid: o.id, b: b ? b.id : null, key: 'pat:' + o.id };
    }
    const cands = [];
    for (const o of G.S.pawns.filter(q => !q.dead && (q.fac === 'col' || q.fac === 'prisoner'))) {
      if (!G.needsTend(o)) continue;
      if (o === p) { if (otherDoctor(p)) continue; }
      else if (!(o.down || o.inBed || (o.job && o.job.type === 'bedrest' && o.job.lying))) continue;
      cands.push({ i: G.ptile(o), key: 'tend:' + o.id, o });
    }
    for (const o of G.colonists()) if (o.down && o.food < 0.3 && o !== p) cands.push({ i: G.ptile(o), key: 'feed:' + o.id, o, feed: true });
    const c = nearestOf(p, cands, true);
    if (!c) return null;
    return { type: c.feed ? 'feed' : 'tend', pid: c.o.id, key: c.key };
  },
  cook(p) { return G.billGiver(p, 'cook'); },
  craft(p) { return G.billGiver(p, 'craft'); },
  arcane(p) { return G.billGiver(p, 'arcane') || researchGiver(p, true); },
  research(p) { return researchGiver(p, false); },
  warden(p) {
    const S = G.S, from = G.ptile(p), cands = [];
    // 포획: 쓰러진 적을 죄수 침대로
    if (S.capSet) for (const id in S.capSet) {
      const o = G.pawn(+id);
      if (!o || o.fac !== 'enemy' || !o.down || o.carriedBy) { if (!o || o.fac !== 'enemy') delete S.capSet[id]; continue; }
      if (G.isRes('cap:' + o.id, p) || bad(p, 'cap:' + o.id) || !G.reachable(from, G.ptile(o), true)) continue;
      const b = G.findBed(Object.assign({}, o, { fac: 'prisoner', bed: null, id: o.id }), p);
      if (!b) continue;
      return { type: 'capture', pid: o.id, b: b.id, key: 'cap:' + o.id };
    }
    for (const o of S.pawns) {
      if (o.dead || o.fac !== 'prisoner') continue;
      const i = G.ptile(o);
      if (o.food < 0.35) { cands.push({ i, key: 'feed:' + o.id, o, t: 'feed' }); continue; }
      if (!o.down && o.pmode !== 'hold' && S.tick >= (o.chatAt || 0)) cands.push({ i, key: 'chat:' + o.id, o, t: 'chat' });
      if (o.pmode === 'release' && !o.down) cands.push({ i, key: 'rel:' + o.id, o, t: 'release' });
    }
    const c = nearestOf(p, cands, true);
    return c ? { type: c.t, pid: c.o.id, key: c.key } : null;
  },
  animals(p) {
    const S = G.S; if (!S.tameSet) return null;
    const cands = [];
    for (const id in S.tameSet) {
      const o = G.pawn(+id); if (!o || o.fac !== 'wild' || o.down) { delete S.tameSet[id]; continue; }
      if (S.tick < (o.tameAt || 0)) continue;
      const K = G.KINDS[o.kind];
      const food = K.eats === 'meat' ? G.FOOD_PROT : G.FOOD_VEG;
      if (!G.findItem(p, it => food.includes(it.t))) continue;
      cands.push({ i: G.ptile(o), key: 'tame:' + o.id, o });
    }
    const c = nearestOf(p, cands, true);
    return c ? { type: 'tame', pid: c.o.id, key: c.key } : null;
  },
  hunt(p) {
    const S = G.S; if (!S.huntSet || !G.isViolent(p)) return null;
    const cands = [];
    for (const id in S.huntSet) { const o = G.pawn(+id); if (!o || o.down) { delete S.huntSet[id]; continue; } cands.push({ i: G.ptile(o), key: 'hunt:' + o.id, o }); }
    const c = nearestOf(p, cands, true);
    return c ? { type: 'hunt', pid: c.o.id, key: c.key } : null;
  },
  build(p) {
    const S = G.S, cands = [], have = new Set();
    for (const it of S.items.values()) if (!it.forb) have.add(it.t);
    for (const b of S.blds.values()) {
      const d = G.BLD[b.t];
      if (b.bp) {
        if (d.art) continue; // 조각은 예술 일
        if (d.layer !== 'floor' && S.plant[b.i] && G.PLANT[S.plant[b.i]].tree) continue;
        if (d.layer === 'floor' && C.bld[b.i] && G.isWallLike(G.bldAt(b.i))) continue;
        const need = G.bpNeeds(b), keys = Object.keys(need);
        if (keys.length && !keys.some(k => have.has(k))) continue;
        cands.push({ i: b.i, key: 'b:' + b.id, b, t: 'build' });
      } else if ((S.desig[b.i] & 8) && d.layer !== 'floor') cands.push({ i: b.i, key: 'b:' + b.id, b, t: 'decon' });
      else if (!b.ruin && b.hp < G.maxHp(b) && S.tick - (b.hitT || -1e9) > G.TPH * 2) cands.push({ i: b.i, key: 'b:' + b.id, b, t: 'repair' });
    }
    for (let i = 0; i < S.desig.length; i++) if ((S.desig[i] & 8) && !C.bld[i] && S.floor[i]) cands.push({ i, key: 'f:' + i, t: 'decon', floor: true });
    const c = nearestOf(p, cands, true);
    if (!c) return null;
    return { type: c.t, b: c.b ? c.b.id : null, fl: c.floor ? c.i : null, key: c.key };
  },
  grow(p) {
    const S = G.S, cands = [];
    const canSow = (C.outT || 0) > 3;
    for (const z of S.zones.values()) {
      if (z.type !== 'grow') continue;
      const crop = G.PL[z.crop], cd = G.PLANT[crop], ok = !cd.req || S.research.done[cd.req];
      for (const i of G.zoneCells(z.id)) {
        const pk = S.plant[i];
        if (pk) {
          const pd = G.PLANT[pk];
          if (pd.crop) {
            if (G.harvestable(i)) cands.push({ i, key: 't:' + i, act: 'harvest' });
            else if (pk !== crop && S.growth[i] < 0.5) cands.push({ i, key: 't:' + i, act: 'clear' });
          } else cands.push({ i, key: 't:' + i, act: pd.tree ? 'chop' : 'clear' });
        } else if (ok && canSow && !C.bld[i] && !C.fbp[i] && !S.rock[i]) cands.push({ i, key: 't:' + i, act: 'sow', crop: z.crop });
      }
    }
    const c = nearestOf(p, cands, true);
    if (!c) return null;
    return c.act === 'sow' ? { type: 'sow', i: c.i, crop: c.crop, key: c.key } : { type: 'cut', i: c.i, act: c.act, key: c.key };
  },
  mine(p) {
    const S = G.S, cands = [];
    for (let i = 0; i < S.desig.length; i++) if ((S.desig[i] & 2) && S.rock[i]) cands.push({ i, key: 't:' + i });
    const c = nearestOf(p, cands, true);
    return c ? { type: 'mine', i: c.i, key: c.key } : null;
  },
  cut(p) {
    const S = G.S, cands = [];
    for (let i = 0; i < S.desig.length; i++) {
      const d = S.desig[i]; if (!(d & 5)) continue;
      if (!S.plant[i]) { S.desig[i] &= ~5; continue; }
      if ((d & 4) && !(d & 1) && !G.harvestable(i)) continue;
      cands.push({ i, key: 't:' + i, act: (d & 4) && G.harvestable(i) ? 'harvest' : (G.PLANT[S.plant[i]].tree ? 'chop' : (G.harvestable(i) ? 'harvest' : 'clear')) });
    }
    const c = nearestOf(p, cands, true);
    return c ? { type: 'cut', i: c.i, act: c.act, key: c.key } : null;
  },
  haul(p) {
    const S = G.S, W = S.W, from = G.ptile(p);
    // 매장
    const graves = []; for (const b of S.blds.values()) if (!b.bp && (G.BLD[b.t].grave || G.BLD[b.t].pyre) && !b.corpse && !G.isRes('grave:' + b.id, p)) graves.push(b);
    if (graves.length) {
      const ci = G.findItem(p, (it, i) => it.t === 'corpse' && !G.stockAccepts(i, it));
      if (ci != null) {
        const g = nearestOf(p, graves.map(b => ({ i: b.i, b })), true);
        if (g) return { type: 'bury', i: ci, b: g.b.id, key: 'item:' + ci, res: ['item:' + ci, 'grave:' + g.b.id] };
      }
    }
    const cands = [];
    for (const [i, it] of S.items) {
      if (it.forb || G.stockAccepts(i, it)) continue;
      if (G.isRes('item:' + i, p) || bad(p, 'item:' + i)) continue;
      cands.push([i, it, Math.hypot(i % W - p.x, ((i / W) | 0) - p.y)]);
    }
    cands.sort((a, b) => a[2] - b[2]);
    let tries = 0;
    for (const [i, it] of cands) {
      if (!G.reachable(from, i)) continue;
      const dest = G.findStore(p, it, i);
      if (dest == null) { if (++tries > 6) break; continue; }
      return { type: 'haul', from: i, to: dest, t: it.t, key: 'item:' + i, res: ['item:' + i, 'cell:' + dest] };
    }
    return null;
  },
};
G.GIVERS = GIVERS;
G.billGiver = function (p, wt) {
  const S = G.S, cands = [];
  for (const b of S.blds.values()) {
    if (b.bp || !b.bills || !b.bills.length) continue;
    if (G.bldLit && G.BLD[b.t].fuel && !G.bldLit(b)) continue; // 연료가 떨어진 작업대
    for (const bill of b.bills) {
      if (bill.sus) continue; const r = G.RECIPE[bill.r];
      if (G.billOk && !G.billOk(p, bill, r)) continue;
      if (r.wt !== wt || (r.req && !S.research.done[r.req])) continue;
      if (!G.billWants(bill) || !G.ingAvail(b, r)) continue;
      cands.push({ i: b.i, key: 'bench:' + b.id, b, bill }); break;
    }
  }
  const c = nearestOf(p, cands, true);
  return c ? { type: 'bill', b: c.b.id, bill: c.bill.id, key: c.key } : null;
};
function researchGiver(p, arc) {
  const S = G.S, r = S.research.cur; if (!r) return null;
  const d = G.RESEARCH[r]; if (!!d.arc !== arc) return null;
  const cands = [];
  for (const b of S.blds.values()) {
    const bd = G.BLD[b.t]; if (b.bp || !bd.research) continue;
    if (arc ? !bd.arc : bd.arc) continue;
    cands.push({ i: b.i, key: 'bench:' + b.id, b });
  }
  const c = nearestOf(p, cands, true);
  return c ? { type: 'research', b: c.b.id, key: c.key } : null;
}
G.finishResearch = function (k) {
  const S = G.S; S.research.done[k] = true; if (S.research.cur === k) S.research.cur = null;
  const d = G.RESEARCH[k];
  G.letter({ title: '연구 완료: ' + d.name, text: `${d.name} 연구를 마쳤습니다.\n새로 할 수 있는 것: ${d.desc}`, kind: 'good' });
  if (k === 'fortify') for (const b of S.blds.values()) if (!b.bp && (G.BLD[b.t].wall || G.BLD[b.t].door)) b.hp *= 1.5;
};

/* ───────────── 일의 단계 ───────────── */
J.wait = (p, j) => (G.S.tick >= j.until ? true : undefined);
J.wander = function (p, j) {
  if (j.s === 0) { const r = G.goTo(p, j.to); if (r === -1) return false; if (r === 1) { j.s = 1; j.until = G.S.tick + G.ri(40, 160); } return; }
  if (G.S.tick >= j.until) return true;
};
J.eat = function (p, j) {
  const S = G.S;
  if (j.s === 0) {
    const it = S.items.get(j.i); if (!it || !G.ITEM[it.t].nut) return false;
    const r = G.goTo(p, j.i); if (r === -1) return false; if (r !== 1) return;
    p.carry = G.takeItem(j.i, Math.min(j.n, it.n));
    j.seat = p.mental ? null : G.findSeat(p); j.s = 1;
  }
  if (j.s === 1) {
    if (j.seat != null) { const r = G.goTo(p, j.seat); if (r === -1) { j.seat = null; j.s = 2; } else if (r === 1) j.s = 2; return; }
    j.s = 2;
  }
  if (!p.carry) return false;
  j.t = (j.t || 0) + 1; p.working = G.ptile(p);
  const d = G.ITEM[p.carry.t];
  if (j.t < (d.meal ? 90 : 120)) return;
  p.food = Math.min(1, p.food + d.nut * p.carry.n);
  if (d.raw && !G.trait(p, 'ascetic')) G.addMem(p, 'rawfood');
  if (d.thought) G.addMem(p, d.thought);
  if (j.seat == null && !G.trait(p, 'ascetic') && !p.mental) G.addMem(p, 'notable');
  else if (j.seat != null) { const r = G.roomAt(j.seat); if (r && G.impress(r) >= 35) G.addMem(p, 'nice_dining'); }
  for (const f of G.ON_EAT) f(p, p.carry, j);
  p.carry = null; return true;
};
function lieDown(p, j) {
  const S = G.S;
  if (j.lying) return true;
  let to = j.at;
  if (j.b) { const b = S.blds.get(j.b); if (!b || b.bp || G.bedOccupied(b, p)) { j.b = null; j.at = G.ptile(p); return false; } to = b.i; }
  const r = G.goTo(p, to); if (r === -1) { j.b = null; j.at = G.ptile(p); return false; } if (r !== 1) return false;
  j.lying = true; p.inBed = j.b || null; j.start = S.tick;
  return true;
}
function wakeThoughts(p, j) {
  if (G.trait(p, 'ascetic')) return;
  const i = G.ptile(p);
  if (!j.b) G.addMem(p, 'slept_ground');
  if (!G.indoors(i)) G.addMem(p, 'slept_out');
  if (G.tileTemp(i) < G.comfort(p)[0]) G.addMem(p, 'slept_cold');
}
J.sleep = function (p, j) {
  if (!lieDown(p, j)) return;
  p.rest = Math.min(1, p.rest + (j.b ? 1 / (7 * G.TPH) : 1 / (10 * G.TPH)));
  if (p.rest >= 0.999 || (!G.sleepWindow(p) && p.rest > 0.9)) { wakeThoughts(p, j); return true; }
  if (p.food < 0.08 && G.S.tick - j.start > G.TPH) return true;
};
J.bedrest = function (p, j) {
  if (!lieDown(p, j)) return;
  p.rest = Math.min(1, p.rest + (j.b ? 1 / (7 * G.TPH) : 1 / (10 * G.TPH)));
  if (!G.needsBedRest(p) && p.rest > 0.5) return true;
  if (p.food < 0.2) return true;
  if (G.S.tick % 120 === 0 && G.needsTend(p) && p.prio && p.prio.doctor > 0 && !otherDoctor(p) && G.S.tick - j.start > 60) {
    G.endJob(p); G.setJob(p, { type: 'tend', pid: p.id, res: ['tend:' + p.id] });
  }
};
J.joy = function (p, j) {
  const S = G.S;
  if (j.walk) {
    if (j.to == null || j.s === 1) {
      const W = S.W;
      for (let k = 0; k < 10; k++) { const x = Math.round(p.x) + G.ri(-10, 10), y = Math.round(p.y) + G.ri(-10, 10); if (G.inb(x, y) && G.standable(x + y * W) && G.reachable(G.ptile(p), x + y * W)) { j.to = x + y * W; break; } }
      j.s = 0; if (j.to == null) return true;
    }
    const r = G.goTo(p, j.to); if (r === -1) { j.to = null; return; } if (r === 1) j.s = 1;
    p.joy = Math.min(1, p.joy + 1 / (2.2 * G.TPH));
    j.t = (j.t || 0) + 1;
    return p.joy >= 0.98 || j.t > 2.5 * G.TPH ? true : undefined;
  }
  if (j.ale != null) {
    if (j.s === 0) { const it = S.items.get(j.ale); if (!it || (it.t !== 'ale' && it.t !== 'wine')) return false; const r = G.goTo(p, j.ale); if (r === -1) return false; if (r !== 1) return; p.carry = G.takeItem(j.ale, 1); j.s = 1; }
    j.t = (j.t || 0) + 1; p.working = G.ptile(p);
    if (j.t < 70) return;
    const wine = p.carry && p.carry.t === 'wine'; p.carry = null; p.joy = Math.min(1, p.joy + (wine ? 0.5 : 0.4)); G.addMem(p, wine ? 'wine' : 'ale'); return true;
  }
  const b = S.blds.get(j.b); if (!b || b.bp) return false;
  if (j.s === 0) { const r = G.goTo(p, b.i, { adj: true, adjOnly: true }); if (r === -1) return false; if (r !== 1) return; j.s = 1; }
  const d = G.BLD[b.t]; p.working = b.i;
  p.joy = Math.min(1, p.joy + d.joyRate / (1.5 * G.TPH));
  j.t = (j.t || 0) + 1;
  if (p.joy >= 0.99 || j.t > 3 * G.TPH) { if (d.thought) G.addMem(p, d.thought); return true; }
};
J.haul = function (p, j) {
  const S = G.S;
  if (j.s === 0) {
    const it = S.items.get(j.from); if (!it || it.t !== j.t) return false;
    const r = G.goTo(p, j.from); if (r === -1) return false; if (r !== 1) return;
    const n = Math.min(it.n, Math.max(1, G.spaceFor(j.to, it.t)));
    p.carry = G.takeItem(j.from, n); j.s = 1; return;
  }
  if (!p.carry) return false;
  const r = G.goTo(p, j.to); if (r === -1) return false; if (r !== 1) return;
  const left = G.placeItem(j.to, p.carry.t, p.carry.n, p.carry);
  if (left > 0) { p.carry.n = left; G.dropCarry(p); }
  p.carry = null; return true;
};
J.build = function (p, j) {
  const S = G.S, b = S.blds.get(j.b);
  if (!b) return false; if (!b.bp) return true;
  const d = G.BLD[b.t];
  if (j.s === 0) {
    const need = G.bpNeeds(b), keys = Object.keys(need);
    if (!keys.length) j.s = 3;
    else {
      for (const k of keys) {
        const src = G.findItem(p, it => it.t === k); if (src == null) continue;
        if (!G.reserve(p, 'item:' + src)) continue;
        j.src = src; j.k = k; j.n = need[k]; j.s = 1; break;
      }
      if (j.s === 0) return false;
    }
  }
  if (j.s === 1) {
    const it = S.items.get(j.src); if (!it || it.t !== j.k) { G.unres1(p, 'item:' + j.src); j.s = 0; return; }
    const r = G.goTo(p, j.src); if (r === -1) return false; if (r !== 1) return;
    p.carry = G.takeItem(j.src, Math.min(j.n, it.n, G.ITEM[j.k].stack)); G.unres1(p, 'item:' + j.src); j.s = 2; return;
  }
  if (j.s === 2) {
    if (!p.carry) { j.s = 0; return; }
    const r = G.goTo(p, b.i, { adj: true }); if (r === -1) return false; if (r !== 1) return;
    const k = p.carry.t, need = G.bpNeeds(b)[k] || 0, put = Math.min(need, p.carry.n);
    b.have[k] = (b.have[k] || 0) + put; p.carry.n -= put;
    if (p.carry.n <= 0) p.carry = null; else G.dropCarry(p);
    j.s = 0; return;
  }
  if (d.layer !== 'floor' && S.plant[b.i] && G.PLANT[S.plant[b.i]].tree) return false;
  const blocking = !!(d.wall || d.block || d.door);
  const r = G.goTo(p, b.i, { adj: true, adjOnly: blocking }); if (r === -1) return false; if (r !== 1) return;
  p.working = b.i;
  const bsk = d.art ? 'art' : 'build';
  b.work += G.workSpeed(p, bsk); G.learn(p, bsk, 0.5);
  if (b.work >= d.work * (G.workMul ? G.workMul(b) : 1)) { C.builder = p; G.completeBld(b); C.builder = null; return true; }
};
J.decon = function (p, j) {
  const S = G.S;
  const i = j.fl != null ? j.fl : (S.blds.get(j.b) || {}).i;
  if (i == null) return false;
  const b = j.b ? S.blds.get(j.b) : null;
  if (j.fl == null && !b) return true;
  if (j.fl != null && !S.floor[i]) { S.desig[i] &= ~8; return true; }
  const r = G.goTo(p, i, { adj: true, adjOnly: !!(b && (G.BLD[b.t].wall || G.BLD[b.t].block)) }); if (r === -1) return false; if (r !== 1) return;
  p.working = i; j.w = (j.w || 0) + G.workSpeed(p, 'build');
  const need = b ? Math.max(30, G.BLD[b.t].work * 0.5) : 30;
  if (j.w < need) return;
  if (b) G.removeBld(b, 0.5);
  else { const f = G.FLOOR[S.floor[i]]; S.floor[i] = 0; G.dropItem(i, f.k === 'wood' ? 'wood' : 'stone', 1); G.tileChanged(i, false); }
  S.desig[i] &= ~8; return true;
};
J.repair = function (p, j) {
  const b = G.S.blds.get(j.b); if (!b || b.bp) return false;
  if (b.hp >= G.maxHp(b)) return true;
  const r = G.goTo(p, b.i, { adj: true, adjOnly: G.isWallLike(b) }); if (r === -1) return false; if (r !== 1) return;
  p.working = b.i; b.hp = Math.min(G.maxHp(b), b.hp + 0.6 * G.workSpeed(p, 'build'));
};
J.mine = function (p, j) {
  const S = G.S, i = j.i;
  if (!S.rock[i]) { S.desig[i] &= ~2; return true; }
  const r = G.goTo(p, i, { adj: true, adjOnly: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = i; j.w = (j.w || 0) + G.workSpeed(p, 'mine'); G.learn(p, 'mine', 0.5);
  const rd = G.ROCK[S.rock[i]];
  if (j.w < rd.work) return;
  S.rock[i] = 0; S.terrain[i] = G.T.rockfloor; S.desig[i] &= ~2;
  G.tileChanged(i, true);
  for (const k in rd.yield) G.dropItem(i, k, Math.max(1, Math.round(rd.yield[k] * (0.8 + 0.02 * G.lv(p, 'mine')))));
  return true;
};
J.cut = function (p, j) {
  const S = G.S, i = j.i;
  if (!S.plant[i]) { S.desig[i] &= ~5; return true; }
  const r = G.goTo(p, i, { adj: true }); if (r === -1) return false; if (r !== 1) return;
  const pd = G.PLANT[S.plant[i]];
  p.working = i; j.w = (j.w || 0) + G.workSpeed(p, 'plant'); G.learn(p, 'plant', 0.4);
  const need = j.act === 'clear' && !pd.tree ? pd.work * 0.4 : pd.work;
  if (j.w < need) return;
  if (j.act === 'harvest' && G.harvestable(i)) {
    for (const k in pd.yield) G.dropItem(i, k, Math.max(1, Math.round(pd.yield[k] * (0.8 + 0.02 * G.lv(p, 'plant')))));
    if (pd.regrow) S.growth[i] = pd.regrow; else { S.plant[i] = 0; S.growth[i] = 0; }
    S.stats.harvest = (S.stats.harvest || 0) + 1;
  } else {
    if (pd.tree && pd.yield) { const n = Math.round(pd.yield.wood * S.growth[i]); if (n > 0) G.dropItem(i, 'wood', n); }
    S.plant[i] = 0; S.growth[i] = 0;
  }
  S.desig[i] &= ~5; G.tileChanged(i, false); return true;
};
J.sow = function (p, j) {
  const S = G.S, i = j.i;
  if (S.plant[i] || C.bld[i]) return true;
  const z = G.zoneAt(i); if (!z || z.type !== 'grow') return true;
  const r = G.goTo(p, i, { adj: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = i; j.w = (j.w || 0) + G.workSpeed(p, 'plant'); G.learn(p, 'plant', 0.3);
  if (j.w < 45) return;
  S.plant[i] = G.PL[z.crop]; S.growth[i] = 0.02; G.tileChanged(i, false); return true;
};
J.bill = function (p, j) {
  const S = G.S, b = S.blds.get(j.b);
  if (!b || b.bp) return false;
  const bill = b.bills.find(x => x.id === j.bill); if (!bill || bill.sus) return false;
  const r = G.RECIPE[bill.r];
  if (j.s === 0) {
    if (!G.billWants(bill)) return true;
    for (const sp of r.ing) {
      const have = G.invCount(b, sp.any);
      if (have >= sp.n) continue;
      const src = G.findItem(p, it => sp.any.includes(it.t));
      if (src == null || !G.reserve(p, 'item:' + src)) return false;
      j.src = src; j.n = sp.n - have; j.any = sp.any; j.s = 1; return;
    }
    j.s = 3;
  }
  if (j.s === 1) {
    const it = S.items.get(j.src); if (!it || !j.any.includes(it.t)) { G.unres1(p, 'item:' + j.src); j.s = 0; return; }
    const rr = G.goTo(p, j.src); if (rr === -1) return false; if (rr !== 1) return;
    p.carry = G.takeItem(j.src, Math.min(j.n, it.n)); G.unres1(p, 'item:' + j.src); j.s = 2; return;
  }
  if (j.s === 2) {
    if (!p.carry) { j.s = 0; return; }
    const rr = G.goTo(p, b.i, { adj: true, adjOnly: true }); if (rr === -1) return false; if (rr !== 1) return;
    const k = G.invKey(p.carry); b.inv[k] = (b.inv[k] || 0) + p.carry.n; p.carry = null; j.s = 0; return;
  }
  const rr = G.goTo(p, b.i, { adj: true, adjOnly: true }); if (rr === -1) return false; if (rr !== 1) return;
  p.working = b.i;
  j.w = (j.w || 0) + G.workSpeed(p, r.skill); G.learn(p, r.skill, 0.5);
  if (j.w < r.work) return;
  let carcass = null;
  for (const sp of r.ing) {
    let need = sp.n;
    for (const k of Object.keys(b.inv)) {
      if (need <= 0) break;
      if (!sp.any.includes(k.split(':')[0])) continue;
      const take = Math.min(need, b.inv[k]); b.inv[k] -= take; need -= take;
      if (k.startsWith('carcass:')) carcass = k.split(':')[1];
      if (b.inv[k] <= 0) delete b.inv[k];
    }
  }
  const at = G.ptile(p);
  if (r.out === 'butcher') {
    const K = G.KINDS[carcass] || { meat: 20, leather: 5 };
    const f = 0.75 + G.lv(p, 'cook') * 0.02;
    if (K.meat) G.dropItem(at, 'meat', Math.round(K.meat * f));
    if (K.leather) G.dropItem(at, 'leather', Math.round(K.leather * f));
  } else for (const k in r.out) G.dropItem(at, k, r.out[k], G.craftExtra ? G.craftExtra(p, r, k, b) : undefined);
  bill.done = (bill.done || 0) + 1; if (bill.mode === 'n') bill.left--;
  S.stats.crafted = (S.stats.crafted || 0) + 1;
  return true;
};
J.research = function (p, j) {
  const S = G.S, b = S.blds.get(j.b); if (!b || b.bp) return false;
  const k = S.research.cur; if (!k) return true;
  const rr = G.goTo(p, b.i, { adj: true, adjOnly: true }); if (rr === -1) return false; if (rr !== 1) return;
  p.working = b.i;
  const d = G.RESEARCH[k], sk = d.arc ? 'arcane' : 'intel';
  S.research.prog[k] = (S.research.prog[k] || 0) + G.workSpeed(p, sk) * 0.25 * (G.S.diff === 'peace' ? 1.3 : 1);
  G.learn(p, sk, 0.5);
  if (S.research.prog[k] >= d.cost) { G.finishResearch(k); return true; }
  j.t = (j.t || 0) + 1; if (j.t > 5 * G.TPH) return true;
};
J.tend = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || !G.needsTend(o)) return true;
  if (j.s === 0) {
    const serious = G.pain(o) > 0.45 || G.hed(o, 'plague') || o.blood < 0.5;
    const order = serious ? ['potion', 'medicine', 'herbs'] : ['medicine', 'herbs', 'potion'];
    j.s = 2;
    for (const k of order) {
      const src = G.findItem(p, it => it.t === k, 60);
      if (src != null && G.reserve(p, 'item:' + src)) { j.src = src; j.s = 1; break; }
    }
  }
  if (j.s === 1) {
    const it = S.items.get(j.src); if (!it) { j.s = 2; return; }
    const r = G.goTo(p, j.src); if (r === -1) { j.s = 2; return; } if (r !== 1) return;
    p.carry = G.takeItem(j.src, 1); G.unres1(p, 'item:' + j.src); j.s = 2; return;
  }
  if (j.s === 2) {
    if (o !== p) { const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return; }
    j.s = 3;
  }
  if (o !== p && G.cheb(G.ptile(o), G.ptile(p)) > 1) { j.s = 2; return; }
  p.working = G.ptile(o);
  j.w = (j.w || 0) + G.workSpeed(p, 'med');
  if (j.w < 100) return;
  const q = G.tend(o, p, p.carry ? p.carry.t : null);
  p.carry = null; G.learn(p, 'med', 60);
  if (G.fxText) G.fxText(o.x, o.y - 0.7, '치료 ' + Math.round(q * 100) + '%', '#9fe8b0');
  return true;
};
J.feed = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || !(o.down || o.fac === 'prisoner') || o.food > 0.6) return true;
  if (j.s === 0) {
    const src = G.findItem(p, it => !!G.ITEM[it.t].nut);
    if (src == null) return false;
    const r = G.goTo(p, src); if (r === -1) return false; if (r !== 1) return;
    const it = S.items.get(src); p.carry = G.takeItem(src, G.ITEM[it.t].meal ? 1 : 12); j.s = 1; return;
  }
  if (!p.carry) return false;
  const r = G.goTo(p, G.ptile(o), { adj: true }); if (r === -1) return false; if (r !== 1) return;
  j.w = (j.w || 0) + 1; if (j.w < 80) return;
  o.food = Math.min(1, o.food + G.ITEM[p.carry.t].nut * p.carry.n); p.carry = null; return true;
};
J.rescue = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || !o.down || (o.carriedBy && o.carriedBy !== p.id)) return true;
  if (j.s === 0) {
    if (o.inBed) return true;
    const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
    o.carriedBy = p.id; p.carryPawn = o.id; j.s = 1;
  }
  let b = j.b ? S.blds.get(j.b) : null;
  if (b && (b.bp || G.bedOccupied(b, o))) b = G.findBed(o, p);
  if (!b) {
    if (!j.home) { j.home = nearestIndoor(p); }
    if (j.home != null) { const r = G.goTo(p, j.home); if (r === 0) return; }
    o.carriedBy = null; p.carryPawn = null; o.x = Math.round(p.x); o.y = Math.round(p.y); return true;
  }
  j.b = b.id;
  const r = G.goTo(p, b.i); if (r === -1) return false; if (r !== 1) return;
  o.carriedBy = null; p.carryPawn = null; o.x = b.i % S.W; o.y = (b.i / S.W) | 0; o.inBed = b.id; if (!o.bed) o.bed = b.id;
  G.msg(`${p.name.split(' ')[0]}이(가) ${o.name.split(' ')[0]}을(를) 침대로 옮겼습니다.`, 'info');
  return true;
};
function nearestIndoor(p) {
  const from = G.ptile(p); let best = null, bd = 1e9;
  if (!C.rooms) return null;
  for (const r of C.rooms) if (r) { const i = r.cells[Math.floor(r.cells.length / 2)]; const d = G.tdist(i, from); if (d < bd && G.standable(i) && G.reachable(from, i)) { bd = d; best = i; } }
  return best;
}
J.hunt = function (p, j) {
  const t = G.pawn(j.pid);
  if (!t || t.down || !G.S.huntSet || !G.S.huntSet[t.id]) return true;
  if (G.inRange(p, t)) { G.tryAttack(p, t); return; }
  const w = G.weaponOf(p);
  const o = w.melee ? { adj: true, lazy: true } : { range: Math.max(2, w.range * 0.85), los: true, lazy: true };
  const r = G.goTo(p, G.ptile(t), o); if (r === -1) return false;
};
J.bury = function (p, j) {
  const S = G.S, b = S.blds.get(j.b);
  if (!b || b.bp || b.corpse) return false;
  if (j.s === 0) {
    const it = S.items.get(j.i); if (!it || it.t !== 'corpse') return false;
    const r = G.goTo(p, j.i); if (r === -1) return false; if (r !== 1) return;
    p.carry = G.takeItem(j.i, 1); j.s = 1; return;
  }
  if (!p.carry) return false;
  const r = G.goTo(p, b.i, { adj: true }); if (r === -1) return false; if (r !== 1) return;
  j.w = (j.w || 0) + 1; p.working = b.i; if (j.w < 60) return;
  if (G.BLD[b.t].pyre) { if (G.fxBurst) G.fxBurst(b.i % S.W, (b.i / S.W) | 0, '#ff8a3a'); p.carry = null; S.stats.buried = (S.stats.buried || 0) + 1; return true; }
  b.corpse = { name: p.carry.name, kind: p.carry.kind, fac: p.carry.fac, day: G.day() }; p.carry = null;
  S.stats.buried = (S.stats.buried || 0) + 1; G.tileChanged(b.i, false); return true;
};
J.capture = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || o.fac !== 'enemy' || (o.carriedBy && o.carriedBy !== p.id)) return true;
  if (!o.down && !o.carriedBy) return true;
  if (j.s === 0) {
    const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
    o.carriedBy = p.id; p.carryPawn = o.id; j.s = 1;
  }
  const b = S.blds.get(j.b); if (!b || b.bp || !b.prison) return false;
  const r = G.goTo(p, b.i); if (r === -1) return false; if (r !== 1) return;
  o.carriedBy = null; p.carryPawn = null; o.x = b.i % S.W; o.y = (b.i / S.W) | 0;
  G.makePrisoner(o, b);
  return true;
};
G.makePrisoner = function (o, b) {
  const S = G.S, K = G.KINDS[o.kind];
  const L = S.lords.find(l => l.id === o.lord); if (L) L.members = L.members.filter(id => id !== o.id);
  o.fac = 'prisoner'; o.lord = null; o.job = null; o.drafted = false; o.inBed = b ? b.id : null; o.bed = b ? b.id : null;
  o.resist = Math.round((K.humanoid ? 12 : 30) + (G.lv(o, 'melee') + G.lv(o, 'shoot')) * 1.5 + G.rf(0, 10));
  o.pmode = 'recruit'; o.food = Math.max(o.food, 0.5); o.rest = 0.8; o.joy = 0.5; o.mem = [];
  if (S.capSet) delete S.capSet[o.id];
  G.msg(`${o.name}을(를) 죄수로 붙잡았습니다. 교도 작업을 맡은 정착민이 영입을 설득합니다.`, 'good', G.ptile(o));
};
J.chat = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || o.fac !== 'prisoner' || o.down) return true;
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = G.ptile(o); j.w = (j.w || 0) + 1; if (j.w < 120) return;
  o.chatAt = S.tick + G.DAY * 0.5; G.learn(p, 'social', 60);
  const soc = G.lv(p, 'social');
  if (o.resist > 0) {
    const d = Math.max(1, (1 + soc * 0.45) * G.rf(0.7, 1.3) * (o.mood > 40 ? 1.2 : 0.8));
    o.resist = Math.max(0, o.resist - d);
    if (G.fxText) G.fxText(o.x, o.y - 0.7, '저항 −' + d.toFixed(1), '#c8e0ff');
  } else if (G.KINDS[o.kind].humanoid && o.pmode === 'recruit') {
    if (G.chance(G.clamp(0.25 + soc * 0.035, 0.1, 0.95))) G.recruit(o);
    else if (G.fxText) G.fxText(o.x, o.y - 0.7, '거절당함', '#ffc0a0');
  }
  return true;
};
J.release = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || o.fac !== 'prisoner' || o.down) return true;
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
  j.w = (j.w || 0) + 1; if (j.w < 60) return;
  o.fac = 'visitor'; o.lord = null; o.inBed = null; o.bed = null; o.flee = true;
  if (o.fid) G.goodwill(o.fid, 12, '죄수 석방');
  G.msg(`${o.name}을(를) 풀어 주었습니다.`, 'info', G.ptile(o));
  return true;
};
J.tame = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || o.fac !== 'wild' || o.down || !S.tameSet || !S.tameSet[o.id]) return true;
  const K = G.KINDS[o.kind], food = K.eats === 'meat' ? G.FOOD_PROT : G.FOOD_VEG;
  if (j.s === 0) {
    const src = G.findItem(p, it => food.includes(it.t)); if (src == null) return false;
    const r = G.goTo(p, src); if (r === -1) return false; if (r !== 1) return;
    p.carry = G.takeItem(src, 4); j.s = 1; return;
  }
  if (!p.carry) return false;
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = G.ptile(o); j.w = (j.w || 0) + 1; if (j.w < 90) return;
  p.carry = null; o.tameAt = S.tick + G.DAY * 0.4;
  const ch = G.clamp(0.12 + G.lv(p, 'animals') * 0.035 - (K.tame || 0.5) * 0.35, 0.02, 0.92) * (S.research.done.husbandry ? 1.5 : 1);
  G.learn(p, 'animals', 80);
  if (G.chance(ch)) {
    o.fac = 'pet'; o.lord = null; o.angry = null; o.job = null; delete S.tameSet[o.id];
    o.pname = G.pick(['바람', '보리', '구름', '밤톨', '얼룩이', '번개', '솔', '단풍', '모래', '꼬마', '그림자', '호박']);
    G.msg(`${p.name.split(' ')[0]}이(가) ${K.name}을(를) 길들였습니다! 이름은 ${o.pname}.`, 'good', G.ptile(o));
  } else {
    if (G.fxText) G.fxText(o.x, o.y - 0.7, '실패', '#ffc0a0');
    if (G.chance((K.aggro || 0) * 0.5)) { o.angry = p.id; o.angryUntil = S.tick + G.TPH * 4; G.msg(`${K.name}이(가) 길들이려던 ${p.name.split(' ')[0]}에게 덤벼듭니다!`, 'warn', G.ptile(o)); }
  }
  return true;
};
/* 죄수: 침대에서 지낸다 */
G.tickPrisoner = function (p) {
  if (p.carriedBy) { const c = G.pawn(p.carriedBy); if (c && c.carryPawn === p.id) { p.x = c.x; p.y = c.y; return; } p.carriedBy = null; }
  if (p.down) { p.food = Math.max(0, p.food - 1 / (1.6 * G.DAY) * 0.6); return; }
  G.tickNeeds(p); p.joy = Math.max(p.joy, 0.4);
  if (p.flee) { G.leaveMap(p); return; }
  if (!p.job) {
    const b = G.findBed(p);
    p.job = b ? { type: 'bedrest', b: b.id, s: 0, at: G.ptile(p) } : { type: 'wait', until: G.S.tick + 120, s: 0 };
  }
  const r = J[p.job.type](p, p.job);
  if (p.job && p.job.type === 'bedrest' && p.job.lying) { p.rest = Math.min(1, p.rest + 1 / (7 * G.TPH)); if (r === true && p.food >= 0.2) return; }
  if (r === true || r === false) { p.job = null; p.inBed = null; }
};
J.equip = function (p, j) {
  const S = G.S, it = S.items.get(j.i);
  if (!it || it.t !== j.t) return false;
  const r = G.goTo(p, j.i); if (r === -1) return false; if (r !== 1) return;
  const nq = it.q; G.takeItem(j.i, 1);
  const old = p[j.slot], oq = p.q && p.q[j.slot]; p[j.slot] = j.t;
  p.q = p.q || {}; if (nq != null) p.q[j.slot] = nq; else delete p.q[j.slot];
  if (old && old !== 'rags') G.dropItem(G.ptile(p), old, 1, oq != null ? { q: oq } : undefined);
  return true;
};
J.smash = function (p, j) {
  const b = G.S.blds.get(j.b); if (!b || b.bp) return true;
  const r = G.goTo(p, b.i, { adj: true, adjOnly: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = b.i;
  j.t = (j.t || 0) + 1; if (j.t % 40 === 0) G.hurtBld(b, 7, p);
};

/* ───────────── 정신 붕괴 중 행동 ───────────── */
G.tickMental = function (p) {
  const S = G.S, m = p.mental;
  if (S.tick >= m.until) {
    p.mental = null; G.endJob(p); G.addMem(p, 'catharsis');
    G.msg(`${p.name.split(' ')[0]}이(가) 정신을 차렸습니다.`, 'good'); return;
  }
  if (!p.job) {
    let j = null;
    if (m.k === 'binge') {
      const i = G.findItem(p, it => !!G.ITEM[it.t].nut);
      if (i != null) { const it = S.items.get(i); j = { type: 'eat', i, n: G.ITEM[it.t].meal ? 1 : Math.min(it.n, 20) }; }
    } else if (m.k === 'tantrum') {
      const from = G.ptile(p), list = [...S.blds.values()].filter(b => !b.bp && G.cheb(b.i, from) < 25 && G.reachable(from, b.i, true) && !G.BLD[b.t].beacon);
      if (list.length) j = { type: 'smash', b: G.pick(list).id };
    } else if (m.k === 'hide') {
      const b = G.findBed(p); j = { type: 'wander', to: b ? b.i : G.ptile(p) };
    }
    if (!j) {
      const W = S.W;
      for (let k = 0; k < 10 && !j; k++) { const x = Math.round(p.x) + G.ri(-12, 12), y = Math.round(p.y) + G.ri(-12, 12); if (G.inb(x, y) && G.standable(x + y * W) && G.reachable(G.ptile(p), x + y * W)) j = { type: 'wander', to: x + y * W }; }
    }
    if (j) G.setJob(p, j);
    if (!p.job) return;
  }
  G.runJob(p);
};

/* ───────────── 정착민 한 틱 ───────────── */
G.tickColonist = function (p) {
  const S = G.S;
  if (p.carriedBy) {
    const c = G.pawn(p.carriedBy);
    if (c && c.carryPawn === p.id) { p.x = c.x; p.y = c.y; return; }
    p.carriedBy = null;
  }
  if (p.down) { p.food = Math.max(0, p.food - 1 / (1.6 * G.DAY) * 0.6); return; }
  G.tickNeeds(p);
  if (p.cd > 0) p.cd--;
  if (p.mental) { G.tickMental(p); return; }
  if (p.drafted) { G.tickDrafted(p); return; }
  if (p.hitBy && S.tick - p.hitT < 90 && G.isViolent(p)) {
    const a = G.pawn(p.hitBy);
    if (a && !a.down && G.hostile(p, a) && G.cheb(G.ptile(a), G.ptile(p)) <= 1) {
      if (p.job && p.job.lying) G.endJob(p);
      G.tryAttack(p, a); return;
    }
  }
  if (p.job && p.job.work) {
    if (p.food < 0.1 || p.rest < 0.06 || (G.pain(p) > 0.35 && G.needsBedRest(p))) G.endJob(p);
    else if (G.sleepWindow(p) && p.rest < 0.5 && !p.carry) G.endJob(p);
  }
  if (!p.job) G.think(p);
  if (p.job) G.runJob(p);
};
})();
