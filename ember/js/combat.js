/* 변경의 불씨 — 전투: 적대 판정, 공격(근접·원거리·브레스), 투사체, 엄폐, 건물 파괴, 수호석·덫,
   징집된 정착민, 적·야생동물·방문객의 움직임 */
(function () {
'use strict';
const G = globalThis.G;
const C = G.C;
C.fx = [];

/* ───────────── 효과(화면용, 저장하지 않음) ───────────── */
G.fxText = function (x, y, text, col) { if (G.headless) return; C.fx.push({ k: 'text', x, y, text, col, t: 0, life: 50 }); };
G.fxBurst = function (x, y, col) { if (G.headless) return; C.fx.push({ k: 'burst', x, y, col, t: 0, life: 24 }); };
G.fxBolt = function (x1, y1, x2, y2, col) { if (G.headless) return; C.fx.push({ k: 'bolt', x1, y1, x2, y2, col, t: 0, life: 14 }); };

G.hostile = function (a, b) {
  if (!a || !b || a === b || a.dead || b.dead) return false;
  const fa = a.fac, fb = b.fac, hs = G.S.huntSet || {};
  if (fa === 'prisoner' || fb === 'prisoner') return false;
  if (fa === 'pet') return fb === 'enemy' || (fb === 'wild' && b.angry === a.id) || (fb === 'col' && !!hs[a.id]);
  if (fb === 'pet') return fa === 'enemy' || (fa === 'wild' && a.angry === b.id) || (fa === 'col' && !!hs[b.id]);
  if (fa === 'enemy') return fb === 'col' || fb === 'trader' || fb === 'visitor' || fb === 'ally' || (fb === 'wild' && b.angry === a.id);
  if (fb === 'enemy') return fa === 'col' || fa === 'trader' || fa === 'visitor' || fa === 'ally' || (fa === 'wild' && a.angry === b.id);
  if (fa === 'wild') return a.angry === b.id || (fb === 'col' && !!hs[a.id]);
  if (fb === 'wild') return b.angry === a.id || (fa === 'col' && !!hs[b.id]);
  return false;
};
G.weaponOf = function (p) {
  const K = G.KINDS[p.kind];
  if (K.natural) return { name: K.natural.name, melee: true, dmg: K.natural.dmg, cd: K.natural.cd };
  return p.weapon ? G.WEAPON[p.weapon] : G.WEAPON.fists;
};
G.inRange = function (p, t) {
  const w = G.weaponOf(p);
  const d = Math.hypot(t.x - p.x, t.y - p.y);
  if (w.melee) return d <= 1.55;
  return d <= w.range && G.los(G.ptile(p), G.ptile(t));
};
G.coverOf = function (t, shooter) {
  const S = G.S, W = S.W;
  const ti = G.ptile(t), tx = ti % W, ty = (ti / W) | 0;
  const dx = Math.sign(Math.round(shooter.x) - tx), dy = Math.sign(Math.round(shooter.y) - ty);
  if (!dx && !dy) return 0;
  const c = (tx + dx) + (ty + dy) * W;
  if (!G.inb(tx + dx, ty + dy)) return 0;
  let cov = 0;
  if (S.rock[c]) cov = 0.35;
  const b = G.bldAt(c);
  if (b && !b.bp) { const d = G.BLD[b.t]; if (d.wall || d.block) cov = Math.max(cov, 0.35); else if (d.cover) cov = Math.max(cov, 0.3); else cov = Math.max(cov, 0.08); }
  const here = G.bldAt(ti); if (here && !here.bp && G.BLD[here.t].cover) cov = Math.max(cov, 0.22);
  if (S.plant[c] && G.PLANT[S.plant[c]].tree && S.growth[c] > 0.4) cov = Math.max(cov, 0.15);
  return cov;
};
G.tryAttack = function (p, t) {
  if (p.cd > 0) return false;
  const S = G.S, W = S.W, K = G.KINDS[p.kind];
  const tp = t.kind ? t : null;
  const tx = tp ? tp.x : t.i % W, ty = tp ? tp.y : (t.i / W) | 0;
  const d = Math.hypot(tx - p.x, ty - p.y);
  if (tx > p.x + 0.05) p.dir = 1; else if (tx < p.x - 0.05) p.dir = -1;
  const ti = tp ? G.ptile(tp) : t.i;
  if (K.breath && tp && d > 1.6 && d <= K.breath.range && (p.bcd || 0) <= 0 && G.los(G.ptile(p), ti)) {
    S.proj.push({ x: p.x, y: p.y - 0.4, tx, ty, src: p.id, tgt: tp.id, dmg: K.breath.dmg, hit: G.chance(0.8), kind: 'breath', splash: K.breath.splash, sfac: p.fac, dt: 'burn', pen: 0.4 });
    p.bcd = K.breath.cd; p.cd = 30; return true;
  }
  const w = G.weaponOf(p);
  if (w.melee || (!tp && d <= 1.6)) {
    if (d > 1.6) return false;
    const mw = w.melee ? w : G.WEAPON.fists;
    p.cd = mw.cd; p.swing = 10;
    if (tp) {
      const hit = (G.meleeHitAdd ? G.meleeHitAdd(p) : 0) + 0.56 + 0.025 * G.lv(p, 'melee') + (G.trait(p, 'brawler') ? 0.2 : 0) - 0.01 * G.lv(tp, 'melee');
      if (G.chance(G.clamp(hit, 0.15, 0.97))) {
        const dmg = mw.dmg * G.rf(0.8, 1.2) * (mw.undead && G.KINDS[tp.kind].undead ? mw.undead : 1);
        G.hurt(tp, dmg * (G.meleeMul ? G.meleeMul(p) : 1), p, { pierce: mw.pierce || 0, dtype: G.dtOf ? G.dtOf(mw, p) : null, pen: G.penOf ? G.penOf(mw) : 0 }); G.learn(p, 'melee', 14);
      } else G.fxText(tp.x, tp.y - 0.6, '빗나감', '#cfcfcf');
    } else G.hurtBld(t, mw.dmg * G.rf(0.8, 1.2) * (K.golem ? 1.2 : K.beast ? 2.5 : 1), p);
    return true;
  }
  if (d > w.range) return false;
  if (!G.los(G.ptile(p), ti)) return false;
  const sk = w.magic ? 'arcane' : 'shoot';
  let acc = 0.58 + 0.028 * G.lv(p, sk) + (w.acc || 0) - 0.012 * d;
  if (tp) acc -= G.coverOf(tp, p);
  if (G.S.weather.k === 'fog' || G.S.weather.k === 'storm') acc -= 0.08;
  if (G.accMul) acc *= G.accMul(p, w);
  const hit = G.chance(G.clamp(acc, 0.08, 0.95));
  let dmg = w.dmg * G.rf(0.85, 1.15) * (G.rangedMul ? G.rangedMul(p) : 1);
  if (w.magic) dmg *= G.traitVal(p, 'arcane', 1) * (p.armor && G.APPAREL[p.armor].arcane ? 1.15 : 1) * (p.helm && G.HELM[p.helm].arcane ? G.HELM[p.helm].arcane : 1);
  S.proj.push({ x: p.x, y: p.y - 0.25, tx, ty: ty - 0.1, src: p.id, tgt: tp ? tp.id : null, bld: tp ? null : t.id, dmg, hit, kind: w.frost ? 'frost' : w.chain ? 'storm' : w.magic ? 'fire' : p.weapon === 'sling' ? 'stone' : (p.weapon === 'crossbow' ? 'bolt' : 'arrow'), splash: w.splash || 0, frost: !!w.frost, chain: w.chain || 0, sfac: p.fac, dt: G.dtOf ? G.dtOf(w, p) : null, pen: G.penOf ? G.penOf(w) : 0 });
  p.cd = w.cd; G.learn(p, sk, 10);
  return true;
};
G.tickProjectiles = function () {
  const S = G.S, out = [];
  for (const pr of S.proj) {
    const t = pr.tgt ? G.pawn(pr.tgt) : null;
    if (t) { pr.tx = t.x; pr.ty = t.y - 0.1; }
    const dx = pr.tx - pr.x, dy = pr.ty - pr.y, d = Math.hypot(dx, dy), v = pr.kind === 'breath' ? 0.45 : 0.6;
    if (d > v) { pr.x += dx / d * v; pr.y += dy / d * v; out.push(pr); continue; }
    const src = G.pawn(pr.src) || { id: pr.src, name: '', fac: pr.sfac, kind: 'human' };
    if (pr.hit) {
      if (t) {
        G.hurt(t, pr.dmg, src, { dtype: pr.dt, pen: pr.pen });
        if (pr.frost && !t.dead) { t.slowUntil = S.tick + G.TPH * 2; G.fxBurst(t.x, t.y, '#9ad8ff'); }
        if (pr.chain) {
          let last = t; const hitSet = new Set([t.id]);
          for (let c = 0; c < pr.chain; c++) {
            let nb = null, bd = 3.5;
            for (const o of S.pawns) { if (o.dead || o.down || hitSet.has(o.id) || !G.hostile(src, o)) continue; const d = Math.hypot(o.x - last.x, o.y - last.y); if (d < bd) { bd = d; nb = o; } }
            if (!nb) break;
            G.fxBolt(last.x, last.y - 0.3, nb.x, nb.y - 0.3, '#f8f0a0'); G.hurt(nb, pr.dmg * 0.6, src, { dtype: 'burn', pen: 0.3 }); hitSet.add(nb.id); last = nb;
          }
        }
      }
      else if (pr.bld) { const b = S.blds.get(pr.bld); if (b) G.hurtBld(b, pr.dmg, src); }
    } else G.fxText(pr.tx, pr.ty - 0.5, '빗나감', '#cfcfcf');
    if (G.onProjHit) G.onProjHit(pr, t, src);
    if (pr.splash) {
      G.fxBurst(pr.tx, pr.ty, pr.kind === 'breath' ? '#ff6a2a' : '#ffae4a');
      for (const o of S.pawns) {
        if (o.dead || o === t || o.down) continue;
        if (Math.hypot(o.x - pr.tx, o.y - pr.ty) <= pr.splash + 0.3 && G.hostile(src, o)) G.hurt(o, pr.dmg * 0.5, src, { dtype: pr.kind === 'frost' ? 'frost' : 'burn', pen: 0.2 });
      }
    }
  }
  S.proj = out;
};
G.hurtBld = function (b, dmg, src) {
  if (!b || b.bp) return;
  b.hp -= dmg; b.hitT = G.S.tick;
  if (b.hp <= 0) {
    const d = G.BLD[b.t];
    G.msg(`${d.name}이(가) 부서졌습니다.`, 'bad', b.i);
    if (G.fxBurst) G.fxBurst(b.i % G.S.W, (b.i / G.S.W) | 0, '#a89a88');
    if (d.beacon && G.S.beacon && G.S.beacon.lit) G.beaconLost();
    G.removeBld(b, 0.2);
  }
};
G.nearestHostile = function (p, range, needLos) {
  const S = G.S; let best = null, bd = range + 0.001; const pi = G.ptile(p);
  for (const o of S.pawns) {
    if (o.dead || o.down || !G.hostile(p, o)) continue;
    const d = Math.hypot(o.x - p.x, o.y - p.y); if (d >= bd) continue;
    if (needLos && d > 1.6 && !G.los(pi, G.ptile(o))) continue;
    best = o; bd = d;
  }
  return best;
};

/* ───────────── 징집 ───────────── */
G.tickDrafted = function (p) {
  const S = G.S, o = p.order, w = G.weaponOf(p);
  if (o && o.type === 'attack') {
    const t = G.pawn(o.id);
    if (!t || t.down) p.order = null;
    else {
      if (G.inRange(p, t)) { G.tryAttack(p, t); return; }
      const r = G.goTo(p, G.ptile(t), w.melee ? { adj: true, lazy: true } : { range: w.range * 0.9, los: true, lazy: true });
      if (r === -1) p.order = null;
      return;
    }
  }
  if (o && o.type === 'move') { const r = G.goTo(p, o.to); if (r !== 0) p.order = null; return; }
  if (!G.isViolent(p)) return;
  if ((S.tick + p.id) % 12 === 0 || (p.autoT && !G.pawn(p.autoT))) {
    const t = G.nearestHostile(p, w.melee ? 1.55 : w.range, true); p.autoT = t ? t.id : null;
  }
  const t = p.autoT && G.pawn(p.autoT);
  if (t && G.inRange(p, t)) G.tryAttack(p, t);
};
G.setDraft = function (p, on) {
  if (p.down || p.dead || p.fac !== 'col') return;
  if (on && !G.isViolent(p)) G.msg(`${p.name.split(' ')[0]}은(는) 평화주의자라 싸우지 않습니다(이동만 합니다).`, 'warn');
  p.drafted = on; p.order = null; p.autoT = null;
  if (on) { G.endJob(p); if (p.mental) p.mental = null; }
};

/* ───────────── 적 ───────────── */
function pickTarget(p) {
  const S = G.S; let best = null, bd = 1e9;
  const L = p.lord && S.lords.find(l => l.id === p.lord);
  if (L && L.type === 'guardian' && S.ruins) {
    const R = S.ruins, cx = R.x0 + R.w / 2, cy = R.y0 + R.h / 2;
    for (const o of S.pawns) {
      if (o.dead || o.down || !G.hostile(p, o) || Math.hypot(o.x - cx, o.y - cy) > 22) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; }
    }
    return best ? { pid: best.id } : { home: Math.floor(cx) + Math.floor(cy) * S.W };
  }
  for (const o of S.pawns) {
    if (o.dead || o.down || !G.hostile(p, o) || o.carriedBy) continue;
    let d = Math.hypot(o.x - p.x, o.y - p.y); if (o.fac !== 'col') d += o.fac === 'pet' ? 4 : 8;
    if (d < bd) { bd = d; best = o; }
  }
  if (best) return { pid: best.id };
  for (const b of S.blds.values()) {
    if (b.bp) continue; const d = G.tdist(b.i, G.ptile(p)) + (G.BLD[b.t].wall ? 6 : 0);
    if (d < bd) { bd = d; best = b; }
  }
  return best ? { bid: best.id } : null;
}
G.leaveMap = function (p) {
  const S = G.S, W = S.W, H = S.H, i = G.ptile(p), x = i % W, y = (i / W) | 0;
  if (x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1) { p.gone = true; p.dead = true; G.unreserve(p); if (p.carry) p.carry = null; return; }
  if (p.exitTo == null) {
    const cands = [[0, y], [W - 1, y], [x, 0], [x, H - 1]].sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y));
    p.exitTo = cands[0][0] + cands[0][1] * W;
  }
  const K = G.KINDS[p.kind];
  const r = G.goTo(p, p.exitTo, { bash: true, fly: K.fly, lazy: true });
  if (r === -1) { p.exitTo = G.edgeSpawn(false); p.blockT = (p.blockT || 0) + 1; if (p.blockT > 20) { p.gone = true; p.dead = true; } }
  else if (r && r.bash) G.tryAttack(p, r.bash);
};
G.tickHostile = function (p) {
  const S = G.S, K = G.KINDS[p.kind];
  if (p.down) return;
  if (p.cd > 0) p.cd--; if (p.bcd > 0) p.bcd--;
  const L = p.lord ? S.lords.find(l => l.id === p.lord) : null;
  if (p.dormant) {
    if ((S.tick + p.id) % 30 === 0 || p.hitBy) {
      const R = S.ruins, inR = c => R && c.x >= R.x0 + 0.5 && c.x <= R.x0 + R.w - 1.5 && c.y >= R.y0 + 0.5 && c.y <= R.y0 + R.h - 1.5;
      const near = G.colonists().find(c => !c.down && (R ? inR(c) : Math.hypot(c.x - p.x, c.y - p.y) < 4 && G.los(G.ptile(c), G.ptile(p))));
      if (near || p.hitBy) G.wakeGuardians(L || { members: [p.id] });
    }
    return;
  }
  if (p.flee || (L && L.stage === 'flee')) { G.leaveMap(p); return; }
  if (L && L.stage === 'stage') {
    if (!p.job || p.job.type !== 'wander') { const x = (L.at % S.W) + G.ri(-3, 3), y = ((L.at / S.W) | 0) + G.ri(-3, 3); if (G.inb(x, y) && G.walkable(x + y * S.W)) p.job = { type: 'wander', to: x + y * S.W, s: 0 }; }
    if (p.job) { const r = G.JOBS.wander(p, p.job); if (r !== undefined) p.job = null; }
    return;
  }
  const w = G.weaponOf(p);
  // 가까이 있는 적부터
  if ((S.tick + p.id) % 15 === 0) { const o = G.nearestHostile(p, w.melee ? 1.55 : w.range, true); p.near = o ? o.id : null; }
  if (p.near) { const o = G.pawn(p.near); if (o && !o.down && G.inRange(p, o)) { if (G.tryAttack(p, o)) return; if (!w.melee) return; } else p.near = null; }
  if (K.breath && (p.bcd || 0) <= 0) {
    const o = G.nearestHostile(p, K.breath.range, true); if (o && G.tryAttack(p, o)) return;
  }
  if (!p.tgt || S.tick >= (p.retgt || 0)) { p.retgt = S.tick + 60 + (p.id % 25); p.tgt = pickTarget(p); p.path = null; }
  const tg = p.tgt; if (!tg) { G.leaveMap(p); return; }
  if (tg.home != null) {
    const r = G.goTo(p, tg.home, { adj: true, lazy: true, bash: true });
    if (r && r.bash) { G.tryAttack(p, r.bash); return; }
    if (r === 1 || r === -1 || Math.hypot(tg.home % S.W - p.x, ((tg.home / S.W) | 0) - p.y) < 3) {
      p.dormant = true; p.tgt = null; p.path = null;
      if (L && L.members.every(id => { const o = S.pawns.find(q => q.id === id); return !o || o.dead || o.dormant || o.down; })) L.stage = 'sleep';
    }
    return;
  }
  let ti, tp = null, tb = null;
  if (tg.pid) { tp = G.pawn(tg.pid); if (!tp || tp.down) { p.tgt = null; return; } ti = G.ptile(tp); }
  else { tb = S.blds.get(tg.bid); if (!tb || tb.bp) { p.tgt = null; return; } ti = tb.i; }
  if (tp && G.inRange(p, tp)) { G.tryAttack(p, tp); return; }
  if (tb && Math.hypot(ti % S.W - p.x, ((ti / S.W) | 0) - p.y) <= (w.melee ? 1.6 : w.range) && G.los(G.ptile(p), ti)) { G.tryAttack(p, tb); return; }
  const o = w.melee || tb ? { adj: true, bash: true, lazy: true, fly: K.fly } : { range: w.range * 0.85, los: true, bash: true, lazy: true, fly: K.fly };
  const r = G.goTo(p, ti, o);
  if (r && r.bash) { G.tryAttack(p, r.bash); return; }
  if (r === -1) { p.tgt = null; p.retgt = S.tick + 30; }
};

G.wakeGuardians = function (L) {
  const S = G.S; let n = 0;
  for (const id of L.members) { const o = S.pawns.find(q => q.id === id); if (o && o.dormant) { o.dormant = false; n++; } }
  if (L.stage === 'sleep') { L.stage = 'assault'; G.letter({ title: '수호자가 깨어났다', kind: 'danger', danger: true, at: L.at, text: `고대 유적에 잠들어 있던 수호자 ${n}기가 깨어났습니다! 침입자를 쫓아옵니다.` }); }
};

/* ───────────── 길들인 동물 ───────────── */
G.tickPet = function (p) {
  const S = G.S, K = G.KINDS[p.kind];
  if (p.down) return;
  if (p.cd > 0) p.cd--;
  // 산물
  if (K.prod) {
    p.prodT = (p.prodT || 0) + 1;
    if (p.prodT >= K.prod.days * G.DAY) { p.prodT = 0; G.dropItem(G.ptile(p), K.prod.t, Math.round(K.prod.n * (S.research.done.husbandry ? 1.3 : 1))); }
  }
  // 경비: 가까운 적에게 덤빈다
  if (K.guard && (S.tick + p.id) % 20 === 0) { const o = G.nearestHostile(p, 9, true); p.gtgt = o ? o.id : null; }
  const t = p.gtgt && G.pawn(p.gtgt);
  if (t && !t.down) { if (G.inRange(p, t)) { G.tryAttack(p, t); return; } const r = G.goTo(p, G.ptile(t), { adj: true, lazy: true }); if (r === -1) p.gtgt = null; return; }
  if (p.hitBy && S.tick - p.hitT < 60) { const a = G.pawn(p.hitBy); if (a && G.hostile(p, a) && G.inRange(p, a)) { G.tryAttack(p, a); return; } }
  if (!p.job) {
    if (G.chance(0.006)) {
      const c = G.colonyCenter(), W = S.W;
      for (let k = 0; k < 8; k++) { const x = c % W + G.ri(-10, 10), y = ((c / W) | 0) + G.ri(-10, 10); if (G.inb(x, y) && G.standable(x + y * W) && G.reachable(G.ptile(p), x + y * W)) { p.job = { type: 'wander', to: x + y * W, s: 0 }; break; } }
    }
    return;
  }
  const r = G.JOBS.wander(p, p.job); if (r !== undefined) p.job = null;
};

/* ───────────── 야생동물 ───────────── */
G.tickWild = function (p) {
  const S = G.S, K = G.KINDS[p.kind];
  if (p.down) return;
  if (p.cd > 0) p.cd--;
  if (p.angry) {
    const t = G.pawn(p.angry);
    if (!t || t.down || S.tick > p.angryUntil) { p.angry = null; p.path = null; }
    else {
      if (G.inRange(p, t)) { G.tryAttack(p, t); return; }
      const r = G.goTo(p, G.ptile(t), { adj: true, lazy: true }); if (r === -1) p.angry = null;
      return;
    }
  }
  if (p.hitBy && S.tick - p.hitT < 3 && !p.fleeing) {
    const a = G.pawn(p.hitBy);
    if (a) {
      if (G.chance(K.aggro || 0)) { p.angry = a.id; p.angryUntil = S.tick + G.DAY * 0.6; G.msg(`${K.name}이(가) 분노해 ${a.name.split(' ')[0]}에게 달려듭니다!`, 'warn', G.ptile(p)); p.job = null; return; }
      const W = S.W, dx = Math.sign(p.x - a.x) || 1, dy = Math.sign(p.y - a.y) || 1;
      const x = G.clamp(Math.round(p.x + dx * 12), 1, W - 2), y = G.clamp(Math.round(p.y + dy * 12), 1, S.H - 2);
      p.job = { type: 'wander', to: x + y * W, s: 0 }; p.fleeing = S.tick + G.TPH;
    }
  }
  if (p.fleeing && S.tick > p.fleeing) p.fleeing = null;
  const L = p.lord ? S.lords.find(l => l.id === p.lord) : null;
  if (L && L.type === 'migrate') { const r = G.goTo(p, L.dest, { lazy: true }); if (r !== 0) { p.gone = true; p.dead = true; } return; }
  if (!p.job) {
    if (G.chance(0.004)) {
      const W = S.W;
      for (let k = 0; k < 6; k++) { const x = Math.round(p.x) + G.ri(-7, 7), y = Math.round(p.y) + G.ri(-7, 7); if (G.inb(x, y) && G.standable(x + y * W)) { p.job = { type: 'wander', to: x + y * W, s: 0 }; break; } }
    }
    return;
  }
  const r = G.JOBS.wander(p, p.job); if (r !== undefined) p.job = null;
};

/* ───────────── 상인·방문객 ───────────── */
G.tickVisitor = function (p) {
  const S = G.S, L = p.lord ? S.lords.find(l => l.id === p.lord) : null;
  if (p.down) return;
  if (p.cd > 0) p.cd--;
  if (!L || L.stage === 'leave') { G.leaveMap(p); return; }
  if (p.fac === 'ally') {
    if ((G.S.tick + p.id) % 20 === 0) { const t = G.nearestHostile(p, 30, false); p.atgt = t ? t.id : null; }
    const t = p.atgt && G.pawn(p.atgt);
    if (t && !t.down) { if (G.inRange(p, t)) { G.tryAttack(p, t); return; } const w = G.weaponOf(p); const r = G.goTo(p, G.ptile(t), w.melee ? { adj: true, lazy: true } : { range: w.range * 0.85, los: true, lazy: true }); if (r === -1) p.atgt = null; return; }
  }
  const o = G.nearestHostile(p, 1.55, false); if (o) { G.tryAttack(p, o); return; }
  if (!p.job) {
    const W = S.W, x = (L.at % W) + G.ri(-4, 4), y = ((L.at / W) | 0) + G.ri(-4, 4);
    if (G.inb(x, y) && G.standable(x + y * W)) p.job = { type: 'wander', to: x + y * W, s: 0 };
    return;
  }
  const r = G.JOBS.wander(p, p.job); if (r !== undefined) p.job = null;
};

/* ───────────── 수호석·덫 ───────────── */
G.tickTurrets = function () {
  const S = G.S, W = S.W;
  const fake = { id: -1, name: '수호석', fac: 'col', kind: 'human' };
  for (const b of S.blds.values()) {
    if (b.bp) continue; const d = G.BLD[b.t];
    if (d.turret && G.bldLit && !G.bldLit(b)) continue;
    if (d.turret) {
      if ((b.cd || 0) > 0) { b.cd--; continue; }
      const bx = b.i % W, by = (b.i / W) | 0;
      let best = null, bd = d.turret.range;
      for (const o of S.pawns) {
        if (o.dead || o.down || !(o.fac === 'enemy' || (o.fac === 'wild' && o.angry))) continue;
        const dd = Math.hypot(o.x - bx, o.y - by); if (dd > bd || dd < (d.turret.min || 0)) continue;
        if (!G.los(b.i, G.ptile(o))) continue; best = o; bd = dd;
      }
      if (!best) { b.cd = 15; continue; }
      const dmg = d.turret.dmg * G.rf(0.8, 1.2) * (G.KINDS[best.kind].undead ? d.turret.undead : 1);
      if (d.turret.proj) S.proj.push({ x: bx, y: by - 0.6, tx: best.x, ty: best.y, src: -1, tgt: best.id, dmg, hit: G.chance(0.75 - bd * 0.01), kind: 'bolt', sfac: 'col' });
      else { G.fxBolt(bx, by - 0.5, best.x, best.y - 0.2, '#9fe0ff'); G.hurt(best, dmg, fake, { noArmor: true, dtype: 'burn' }); }
      b.cd = d.turret.cd;
    } else if (d.trap && !b.armed && S.tick >= (b.rearm || 0)) b.armed = true;
  }
};
G.onEnter = function (p, i) {
  if (!(p.fac === 'enemy' || (p.fac === 'wild' && p.angry))) return;
  const b = G.bldAt(i);
  if (b && !b.bp && G.BLD[b.t].trap && b.armed && !G.KINDS[p.kind].fly) {
    b.armed = false; b.rearm = G.S.tick + G.DAY;
    G.hurt(p, G.BLD[b.t].trap.dmg * G.rf(0.8, 1.2), { id: -1, name: '가시 덫', fac: 'col', kind: 'human' }, { noArmor: true, dtype: 'stab', legs: true });
    G.fxBurst(p.x, p.y, '#c8a070');
  }
};
})();
