/* 변경의 불씨 — 위협과 이야기꾼
   1. 이야기꾼 3명: 사건의 간격·세기·고르는 방식
   2. 새 적: 투석기·고블린 공병·비룡 기수·거미 둥지·저주 오벨리스크
   3. 공성(진지·투석기 포격), 공병(벽 허물기), 땅굴 습격, 비룡 기수, 거미 둥지, 저주 오벨리스크
   4. 둥지 수비대·움직이지 않는 적의 행동
   5. 오인 사격: 빗나간 화살이 사선 위의 사람에게 맞는다
   6. 작은 사건: 도둑·독기 안개·성자의 종소리
   7. 새 게임·불러오기 */
(function () {
'use strict';
const G = globalThis.G, C = G.C;
const add = (o, m) => { for (const k in m) o[k] = m[k]; };
const first = s => String(s || '').split(' ')[0];

/* ───────────── 1. 이야기꾼 ───────────── */
G.TELLERS = {
  steady: { name: '연대기 기록자 오르덴', desc: '위협이 고르게, 점점 거세게 찾아온다. 큰 위기 뒤에는 숨 돌릴 틈을 준다.', gap: 1, pts: 1, minor: 1 },
  calm: { name: '느긋한 이야기꾼 미라벨', desc: '긴 평화 뒤에 한 번씩 큰 위협. 집을 짓고 가꾸기 좋다.', gap: 1.8, pts: 1.2, minor: 0.85 },
  random: { name: '운명의 주사위 굴리는 자', desc: '무엇이든, 언제든. 사흘 내리 습격이 올 수도, 열흘 동안 조용할 수도 있다.', gap: 1, pts: 1, minor: 1.25, random: true },
};
G.teller = () => G.TELLERS[G.S.teller] || G.TELLERS.steady;
G.tellerSelect = st => `<label>이야기꾼 <select id="tteller">${Object.entries(G.TELLERS).map(([k, t]) => `<option value="${k}" ${(st.teller || 'steady') === k ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label>`;
const _tp = G.threatPoints;
G.threatPoints = function () {
  const S = G.S, T = G.teller(); let pts = _tp() * T.pts;
  // 최근에 정착민을 잃었으면 조금 봐준다
  const lastDeath = (S.fallen || []).length ? S.fallen[S.fallen.length - 1].day : -99;
  if (G.day() - lastDeath < 5) pts *= 0.8;
  if (T.random && S.story.rollMul) pts *= S.story.rollMul;
  return G.clamp(pts, 35, 3200);
};
const _tick = G.tickStory;
G.tickStory = function () {
  const S = G.S, st = S.story, T = G.teller(), tn = st.threatNext, mn = st.next;
  _tick();
  if (st.threatNext !== tn) {
    const left = st.threatNext - S.tick;
    if (T.random) { st.threatNext = S.tick + Math.round(G.DAY * G.rf(0.8, 9)); st.rollMul = G.rf(0.5, 1.6); }
    else st.threatNext = S.tick + Math.round(left * T.gap);
  }
  if (st.next !== mn) st.next = S.tick + Math.round((st.next - S.tick) / T.minor);
};

/* ───────────── 2. 새 적 ───────────── */
add(G.KINDS, {
  catapult: { name: '투석기', hp: 300, speed: 0, size: 1.4, natural: { name: '바위', dmg: 0, cd: 999 }, pts: 0, noBleed: true, noPain: true, noCorpse: true, static: true, artillery: { dmg: 42, range: 32, cd: 360, splash: 1.6 }, wreck: { wood: 60 } },
  sapper: { name: '고블린 공병', hp: 70, speed: 1.05, humanoid: true, size: 0.75, skin: '#7a9a5a', sk: [3, 6], gear: [['mace', 2], ['axe', 1]], armor: [['larmor', 1], [null, 2]], helm: [['ironhelm', 1], [null, 2]], pts: 38, sapper: true },
  wyvernrider: { name: '비룡 기수', hp: 190, speed: 1.5, size: 1.7, fly: true, natural: { name: '발톱과 창', dmg: 15, cd: 52 }, pts: 120, beast: true },
  spiderhive: { name: '거미 둥지', hp: 380, speed: 0, size: 1.5, natural: { name: '없음', dmg: 0, cd: 999 }, pts: 0, noBleed: true, noPain: true, noCorpse: true, static: true, nest: { kind: 'spider', every: 0.45, max: 7, guard: 16 }, wreck: { silk: 30 } },
  obelisk: { name: '저주 오벨리스크', hp: 600, speed: 0, size: 1.5, natural: { name: '없음', dmg: 0, cd: 999 }, pts: 0, noBleed: true, noPain: true, noCorpse: true, static: true, nest: { kind: 'skeleton', every: 0.6, max: 6, guard: 14 }, wreck: { mana: 18, stone: 40 }, drone: true },
});
add(G.ITEM, { silk: { name: '거미 비단', cat: 'mat', stack: 75, val: 6, desc: '질기고 가벼운 옷감' } });
add(G.THOUGHT, {
  obelisk_drone: { name: '오벨리스크의 속삭임', v: -10, dur: 0.1 },
  bell_blessing: { name: '성자의 종소리', v: 8, dur: 2 },
  miasma: { name: '독기 안개', v: -5, dur: 0.1 },
  shot_by_ally: { name: '동료가 쏜 화살에 맞음', v: -6, dur: 2 },
});
G.THREATS.push(
  { k: 'sapper', w: 1.1, day: 12, pts: 120 }, { k: 'tunnel', w: 0.8, day: 18, pts: 150 },
  { k: 'wyvern', w: 0.5, day: 26, pts: 320 }, { k: 'hive', w: 0.6, day: 15, pts: 140 }, { k: 'obelisk', w: 0.45, day: 22, pts: 220 },
);
G.THREAT_FN = G.THREAT_FN || {};

/* ───────────── 3. 위협 ───────────── */
function hostileFac() {
  const S = G.S, day = G.day();
  const hs = S.facs.filter(f => G.facRel(f) === 'hostile' && G.FTYPES[f.type].raid && day >= (G.FTYPES[f.type].minDay || 0));
  return hs.length ? G.wpick(hs, f => -f.gw + 10) : null;
}
function towards(from, to, dist) {
  const S = G.S, W = S.W, fx = from % W, fy = (from / W) | 0, tx = to % W, ty = (to / W) | 0, d = Math.hypot(fx - tx, fy - ty) || 1;
  const x = Math.round(tx + (fx - tx) / d * dist), y = Math.round(ty + (fy - ty) / d * dist);
  return G.nearSpot(G.clamp(x, 2, W - 3) + G.clamp(y, 2, S.H - 3) * W, 4);
}
// 공성: 진지를 마을에서 화살이 닿지 않는 거리에 치고 투석기를 세운다
G.THREAT_FN.siege = function (pts) {
  const S = G.S, L = G.factionRaid(pts * 1.3, true); if (!L) return;
  const c = G.colonyCenter(), camp = towards(L.at, c, 26);
  L.at = camp; L.goAt = S.tick + G.DAY * 1.1; L.siege = true;
  const n = pts > 900 ? 2 : 1; L.cata = [];
  for (let k = 0; k < n; k++) { const cp = G.spawnKind('catapult', 'enemy', G.nearSpot(camp, 3), { siegeOf: L.id, cd: G.TPH * 2 }); L.cata.push(cp.id); }
  G.letter({ title: '투석기', kind: 'danger', at: camp, text: `${L.name}이(가) 마을에서 멀찍이 진지를 치고 투석기 ${n}대를 세웁니다.\n투석기는 벽과 건물에 바위를 퍼붓습니다. 기다릴수록 피해가 쌓이니, 나가서 부수거나 수호석·장궁으로 맞서세요.` });
};
G.THREAT_FN.sapper = function (pts) {
  const S = G.S, f = hostileFac();
  const L = G.evRaid(f ? G.FTYPES[f.type].raid : 'goblin', pts * 0.7, true, f);
  L.name = (f ? f.name : '고블린') + ' 공병대'; L.sap = true;
  for (let k = 0; k < Math.max(2, Math.round(pts / 120)); k++) { const p = G.spawnKind('sapper', 'enemy', G.nearSpot(L.at, 3), { lord: L.id, fid: L.fid }); L.members.push(p.id); }
  for (const id of L.members) { const p = G.pawn(id); if (p) p.sapper = true; }
  L.n0 = L.members.length;
  G.letter({ title: '공병: ' + L.name, kind: 'danger', danger: true, at: L.at, text: `${L.name} ${L.n0}명이 다가옵니다. 이들은 문을 찾지 않고 벽을 곧장 허물며 들어옵니다.\n벽이 두껍다고 안심하지 마세요. 벽 안쪽에서 기다렸다가 맞서는 편이 낫습니다.` });
};
function tunnelSpot() {
  const S = G.S, W = S.W, c = G.colonyCenter(), cx = c % W, cy = (c / W) | 0;
  for (let k = 0; k < 200; k++) {
    const a = G.rnd() * Math.PI * 2, r = G.rf(10, 20), x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
    if (!G.inb(x, y)) continue; const i = x + y * W;
    if (G.standable(i) && !G.bldAt(i) && !(S.home && S.home[i]) && G.reachable(i, c, true)) return i;
  }
  return G.edgeSpawn(true);
}
G.THREAT_FN.tunnel = function (pts) {
  const S = G.S, f = hostileFac(), k = f ? G.FTYPES[f.type].raid : 'goblin';
  const L = G.evRaid(k === 'elf' ? 'dwarf' : k, pts * 0.9, true, f);
  const at = tunnelSpot(); L.at = at; L.stage = 'assault'; L.name = (f ? f.name : '고블린') + ' 땅굴대';
  for (const id of L.members) { const p = G.pawn(id); if (p) { const i = G.nearSpot(at, 2); p.x = i % S.W; p.y = (i / S.W) | 0; p.path = null; } }
  if (G.fxBurst) G.fxBurst(at % S.W, (at / S.W) | 0, '#6a5038');
  if (S.envReady && G.addFilth && G.FL && G.FL.dirt != null) for (const n of G.nbrs(at, true)) G.addFilth(n, G.FL.dirt, 2);
  G.letter({ title: '땅굴 습격: ' + L.name, kind: 'danger', danger: true, at, text: `땅이 흔들리더니 마을 바로 곁에서 굴이 뚫렸습니다! ${L.n0}명이 기어 나와 곧장 덤벼듭니다.\n준비할 틈이 없습니다. 가까운 사람부터 무기를 드세요.` });
};
G.THREAT_FN.wyvern = function (pts) {
  const S = G.S, at = G.edgeSpawn(false), n = G.clamp(Math.round(pts / 130), 1, 6);
  const L = { id: S.nextId++, type: 'raid', name: '비룡 기수대', stage: 'stage', at, goAt: S.tick + G.TPH, members: [], n0: n, fid: null };
  for (let k = 0; k < n; k++) { const p = G.spawnKind('wyvernrider', 'enemy', G.nearSpot(at, 3), { lord: L.id }); L.members.push(p.id); }
  S.lords.push(L); S.stats.raids++;
  G.letter({ title: '비룡 기수대', kind: 'danger', danger: true, at, text: `하늘 저편에서 비룡을 탄 기수 ${n}이(가) 날아옵니다. 벽을 넘어 곧장 마을 한가운데로 내려앉습니다.\n활과 쇠뇌가 있는 사람을 모으세요.` });
};
function hiveSpot() {
  const S = G.S, W = S.W, c = G.colonyCenter(), cand = [];
  for (let k = 0; k < 4000; k++) { const i = G.ri(0, W * S.H - 1); if (!S.rock[i] && S.roof && S.roof[i] >= 2 && G.standable(i) && !G.bldAt(i) && G.tdist(i, c) > 8) cand.push(i); if (cand.length > 20) break; }
  if (cand.length) return cand.sort((a, b) => G.tdist(a, c) - G.tdist(b, c))[0];
  return towards(G.edgeSpawn(true), c, G.ri(18, 28));
}
function makeNest(kind, at, title, text, pts) {
  const S = G.S, K = G.KINDS[kind];
  const L = { id: S.nextId++, type: 'nest', name: K.name, stage: 'assault', at, members: [], n0: 0, nextSpawn: S.tick + G.DAY * K.nest.every };
  const core = G.spawnKind(kind, 'enemy', at, { nestOf: L.id });
  L.core = core.id;
  const n0 = G.clamp(Math.round(pts / G.KINDS[K.nest.kind].pts), 2, K.nest.max);
  for (let k = 0; k < n0; k++) { const p = G.spawnKind(K.nest.kind, 'enemy', G.nearSpot(at, 3), { lord: L.id }); L.members.push(p.id); }
  L.n0 = L.members.length; S.lords.push(L);
  G.letter({ title, kind: 'danger', danger: true, at, text });
  return L;
}
G.THREAT_FN.hive = function (pts) {
  makeNest('spiderhive', hiveSpot(), '거미 둥지', `어두운 곳에 거대 거미가 둥지를 틀었습니다. 둥지는 반나절마다 새 거미를 낳고, 가까이 오는 사람을 습격합니다.\n둥지를 부수면 거미 비단을 얻습니다. 내버려 두면 점점 커집니다.`, pts);
};
G.THREAT_FN.obelisk = function (pts) {
  const at = towards(G.edgeSpawn(true), G.colonyCenter(), G.ri(16, 24));
  if (G.fxBurst) G.fxBurst(at % G.S.W, (at / G.S.W) | 0, '#8a3aff');
  makeNest('obelisk', at, '저주 오벨리스크', `하늘이 갈라지며 검은 오벨리스크가 땅에 꽂혔습니다. 오벨리스크는 사람들의 마음을 갉아먹는 속삭임을 내고(기분 −10), 주변에 해골 병사를 일으켜 지키게 합니다.\n부수면 마력 결정을 얻습니다.`, pts);
};

/* ───────────── 4. 움직이지 않는 적·둥지 수비대·공병 ───────────── */
function fireArtillery(p) {
  const S = G.S, K = G.KINDS[p.kind], A = K.artillery, L = S.lords.find(l => l.id === p.siegeOf);
  if (!L || L.stage === 'flee') return;
  if ((p.cd || 0) > 0) { p.cd--; return; }
  const W = S.W, cands = [];
  for (const b of S.blds.values()) { if (b.bp) continue; const d = Math.hypot(b.i % W - p.x, ((b.i / W) | 0) - p.y); if (d <= A.range && d > 6) cands.push(b); }
  if (!cands.length) { p.cd = 60; return; }
  const b = G.pick(cands), bx = b.i % W, by = (b.i / W) | 0, hit = G.chance(0.45);
  const tx = hit ? bx : bx + G.rf(-2.5, 2.5), ty = hit ? by : by + G.rf(-2.5, 2.5);
  S.proj.push({ x: p.x, y: p.y - 0.8, tx, ty, src: p.id, tgt: null, bld: hit ? b.id : null, dmg: A.dmg, hit, kind: 'stone', splash: A.splash, sfac: 'enemy', dt: 'blunt', pen: 0.3, boulder: true });
  p.cd = A.cd + G.ri(-40, 40); p.swing = 14;
}
const _tickHostile = G.tickHostile;
G.tickHostile = function (p) {
  const S = G.S, K = G.KINDS[p.kind];
  if (K.static) {
    if (p.down) { G.kill(p, null, '파괴'); return; }
    if (K.artillery) fireArtillery(p);
    return;
  }
  // 공병: 문 대신 가장 가까운 벽을 노린다
  if (p.sapper && !p.down && (S.tick + p.id) % 40 === 0) {
    const L = p.lord && S.lords.find(l => l.id === p.lord);
    if (L && L.stage === 'assault' && !(p.tgt && p.tgt.pid && G.pawn(p.tgt.pid) && Math.hypot(G.pawn(p.tgt.pid).x - p.x, G.pawn(p.tgt.pid).y - p.y) < 4)) {
      const c = G.colonyCenter(), W = S.W; let best = null, bd = 1e9;
      for (const b of S.blds.values()) {
        const d0 = G.BLD[b.t]; if (b.bp || !(d0.wall || d0.door)) continue;
        if (G.tdist(b.i, c) > 30) continue;
        const d = Math.hypot(b.i % W - p.x, ((b.i / W) | 0) - p.y); if (d < bd) { bd = d; best = b; }
      }
      if (best) { p.tgt = { bid: best.id }; p.retgt = S.tick + 300; }
    }
  }
  // 둥지 수비대: 둥지 가까이 온 적만 쫓는다
  const L = p.lord && S.lords.find(l => l.id === p.lord);
  if (L && L.type === 'nest' && !p.down) {
    const core = G.pawn(L.core), Kc = core && G.KINDS[core.kind];
    if (core && !core.dead) {
      const R = Kc.nest.guard;
      if ((S.tick + p.id) % 30 === 0) {
        const o = G.nearestHostile(p, 14, true);
        p.guardT = o && Math.hypot(o.x - core.x, o.y - core.y) < R + 4 ? o.id : (p.hitBy && S.tick - (p.hitT || 0) < 300 ? p.hitBy : null);
      }
      if (!p.guardT) {
        if (p.cd > 0) p.cd--;
        if (!p.job || p.job.type !== 'wander') { const x = Math.round(core.x) + G.ri(-4, 4), y = Math.round(core.y) + G.ri(-4, 4); if (G.inb(x, y) && G.walkable(x + y * S.W)) p.job = { type: 'wander', to: x + y * S.W, s: 0 }; }
        if (p.job) { const r = G.JOBS.wander(p, p.job); if (r !== undefined) p.job = null; }
        return;
      }
      p.tgt = { pid: p.guardT }; p.retgt = S.tick + 60;
    }
  }
  _tickHostile(p);
};
// 공병은 벽을 두 배로 빨리 허문다
const _hurtBld = G.hurtBld;
G.hurtBld = function (b, dmg, src) { return _hurtBld(b, src && src.sapper ? dmg * 2 : dmg, src); };
// 투석기 바위는 떨어진 자리 주변 건물도 부순다
const _onProjHit = G.onProjHit;
G.onProjHit = function (pr, t, src) {
  if (_onProjHit) _onProjHit(pr, t, src);
  if (!pr.boulder) return;
  const S = G.S, W = S.W, cx = Math.round(pr.tx), cy = Math.round(pr.ty);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = cx + dx, y = cy + dy; if (!G.inb(x, y)) continue;
    const b = G.bldAt(x + y * W); if (b && b.id !== pr.bld) G.hurtBld(b, pr.dmg * (dx || dy ? 0.35 : 0.7), src);
  }
  if (G.shake) G.shake(4);
};
// 부서진 투석기·둥지는 잔해를 남긴다
const _kill = G.kill;
G.kill = function (p, src, why) {
  const was = !p.dead, K = G.KINDS[p.kind], i = G.ptile(p);
  _kill(p, src, why);
  if (!was || !p.dead || p.gone) return;
  if (K.wreck) for (const k in K.wreck) G.dropItem(G.nearSpot(i, 1), k, K.wreck[k]);
  if (p.nestOf) {
    const S = G.S, L = S.lords.find(l => l.id === p.nestOf);
    if (L) { L.stage = 'flee'; L.coreDead = true; }
    for (const o of G.colonists()) G.addMem(o, 'victory');
    G.letter({ title: K.name + ' 파괴', kind: 'good', at: i, text: `${K.name}을(를) 부쉈습니다!${K.drone ? ' 속삭임이 멎었습니다.' : ''} 남은 무리는 흩어집니다.` });
  }
};
const _tickLords = G.tickLords;
G.tickLords = function () {
  const S = G.S;
  for (const L of S.lords) {
    if (L.type !== 'nest' || L.stage === 'flee') continue;
    const core = G.pawn(L.core); if (!core || core.dead) { L.stage = 'flee'; continue; }
    const K = G.KINDS[core.kind];
    L.members = L.members.filter(id => { const o = G.pawn(id); return o && !o.dead; });
    if (S.tick >= L.nextSpawn) {
      L.nextSpawn = S.tick + G.DAY * K.nest.every;
      if (L.members.length < K.nest.max) { const p = G.spawnKind(K.nest.kind, 'enemy', G.nearSpot(G.ptile(core), 2), { lord: L.id }); L.members.push(p.id); }
    }
    if (K.drone) for (const c of G.colonists()) G.addMem(c, 'obelisk_drone');
  }
  // 둥지 무리가 다 죽어도 둥지가 남아 있으면 끝나지 않는다
  const keep = S.lords.filter(L => L.type === 'nest' && L.stage !== 'flee');
  _tickLords();
  for (const L of keep) if (!S.lords.includes(L)) { const core = G.pawn(L.core); if (core && !core.dead) { L.done = false; S.lords.push(L); } }
  // 진지가 무너지면 투석기도 버려진다
  for (const p of S.pawns) {
    if (p.dead || !p.siegeOf) continue;
    const L = S.lords.find(l => l.id === p.siegeOf);
    if (!L || L.stage === 'flee') { G.msg('버려진 투석기가 무너졌습니다. 목재를 거둘 수 있습니다.', 'good', G.ptile(p)); G.kill(p, null, '버려짐'); }
  }
};

/* ───────────── 5. 오인 사격 ───────────── */
const _tryAttack = G.tryAttack;
G.tryAttack = function (p, t) {
  const S = G.S, n0 = S.proj.length, r = _tryAttack(p, t);
  if (S.proj.length > n0) {
    const pr = S.proj[S.proj.length - 1];
    if (!pr.hit && !pr.splash && pr.kind !== 'breath' && pr.src === p.id) {
      const x0 = p.x, y0 = p.y, x1 = pr.tx, y1 = pr.ty, L2 = (x1 - x0) ** 2 + (y1 - y0) ** 2;
      if (L2 > 4) for (const o of S.pawns) {
        if (o.dead || o.down || o === p || o.id === pr.tgt || o.carriedBy) continue;
        const u = ((o.x - x0) * (x1 - x0) + (o.y - y0) * (y1 - y0)) / L2; if (u < 0.12 || u > 1) continue;
        const dx = x0 + u * (x1 - x0) - o.x, dy = y0 + u * (y1 - y0) - o.y; if (dx * dx + dy * dy > 0.5) continue;
        // 바로 옆에 붙어 선 사람은 쏘는 사람이 피해서 쏜다
        if (Math.hypot(o.x - x0, o.y - y0) < 1.6 || !G.chance(0.3)) continue;
        pr.tgt = o.id; pr.hit = true; pr.ff = !G.hostile(p, o); pr.dmg *= 0.85;
        if (pr.ff && o.fac === 'col') { G.msg(`${first(p.name)}의 화살이 빗나가 ${first(o.name)}에게 맞았습니다!`, 'warn', G.ptile(o)); if (p.fac === 'col') G.addMem(o, 'shot_by_ally'); }
        break;
      }
    }
  }
  return r;
};

/* ───────────── 6. 작은 사건 ───────────── */
G.EV.thief = function () {
  const S = G.S, at = G.edgeSpawn(true);
  let best = null, bv = 40;
  for (const [i, it] of S.items) { const v = (G.ITEM[it.t].val || 0) * Math.min(it.n, 30); if (v > bv && !it.forb && it.t !== 'corpse') { bv = v; best = i; } }
  if (best == null) return;
  const p = G.spawnKind('bandit', 'enemy', at, { thief: best, weapon: 'dagger' in G.WEAPON ? 'dagger' : null });
  p.armor = null;
  G.letter({ title: '도둑', kind: 'warn', at, text: `수상한 사람이 마을 어귀로 숨어들었습니다. 값나가는 물건을 노리는 도둑입니다.\n붙잡거나 쓰러뜨리지 않으면 훔친 것을 들고 달아납니다.` });
};
const _th2 = G.tickHostile;
G.tickHostile = function (p) {
  if (p.thief == null) return _th2(p);
  if (p.down) { if (p.carry) { G.dropCarry(p); G.msg('도둑을 쓰러뜨려 훔친 물건을 되찾았습니다.', 'good', G.ptile(p)); } return; }
  if (p.cd > 0) p.cd--;
  if (p.hitBy && G.S.tick - (p.hitT || 0) < 60) { const a = G.pawn(p.hitBy); if (a && !a.down && G.inRange(p, a)) { G.tryAttack(p, a); return; } }
  if (p.carry) { const t = p.carry.t, n = p.carry.n; G.leaveMap(p); if (p.gone) G.msg(`도둑이 ${G.ITEM[t].name} ${n}개를 들고 달아났습니다.`, 'bad'); return; }
  const S = G.S, it = S.items.get(p.thief);
  if (!it) { p.thief = null; p.flee = true; G.leaveMap(p); return; }
  const r = G.goTo(p, p.thief, { lazy: true }); if (r === -1) { p.flee = true; G.leaveMap(p); return; }
  if (r === 1) { p.carry = G.takeItem(p.thief, Math.min(it.n, 30)); G.msg(`도둑이 ${G.ITEM[p.carry.t].name}을(를) 훔쳤습니다! 달아나기 전에 붙잡으세요.`, 'danger', G.ptile(p)); }
};
G.EV.miasma = function () {
  const S = G.S; S.miasma = S.tick + G.DAY * G.rf(1, 2);
  G.letter({ title: '독기 안개', kind: 'warn', text: '늪에서 피어오른 누런 안개가 땅을 덮었습니다. 바깥에 있으면 숨이 막히고 기분이 나빠지며, 바깥 작물이 시듭니다.\n하루나 이틀이면 걷힙니다.' });
};
G.EV.bells = function () {
  for (const p of G.colonists()) G.addMem(p, 'bell_blessing');
  G.letter({ title: '성자의 종소리', kind: 'good', text: '먼 수도원에서 성자의 축일을 알리는 종소리가 바람을 타고 들려왔습니다. 마음이 맑아집니다.' });
};
G.MINOR.push({ k: 'thief', w: 0.5, cd: 8, day: 5 }, { k: 'miasma', w: 0.35, cd: 15, day: 8, seasons: [0, 1, 2] }, { k: 'bells', w: 0.4, cd: 10 });
G.HOUR_HOOKS.push(function () {
  const S = G.S;
  if (S.miasma && S.tick < S.miasma) {
    for (const p of G.colonists()) if (!G.roofed(G.ptile(p))) G.addMem(p, 'miasma');
    for (let k = 0; k < 300; k++) { const i = G.ri(0, S.W * S.H - 1); const pl = S.plant[i]; if (pl && G.PLANT[pl].crop && !G.roofed(i)) S.growth[i] = Math.max(0.05, S.growth[i] - 0.15); }
  } else if (S.miasma) S.miasma = 0;
});

/* ───────────── 7. 새 게임·불러오기 ───────────── */
const _newGame = G.newGame;
G.newGame = function (o) { _newGame(o); G.S.teller = (o && o.teller) || G.S.teller || 'steady'; };
const _migrate = G.migrate;
G.migrate = function (S) { _migrate(S); G.S = S; if (!S.teller) S.teller = 'steady'; };
})();
