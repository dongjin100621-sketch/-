/* 변경의 불씨 — 환경(3판): 지붕(지은 지붕·얇은 바위·두꺼운 바위)과 붕괴, 빛과 어둠, 집 구역, 오물과 청소,
   아름다움, 화재(번짐·소방·번개), 바깥에 둔 물건의 노후화, 태양석 등 아래 실내 농사.
   story.js 다음에 읽혀 앞 모듈의 함수를 감싼다. */
(function () {
'use strict';
const G = globalThis.G;
const C = G.C;
const add = (o, m) => { for (const k in m) o[k] = m[k]; };

/* ───────────── 자료 ───────────── */
G.ROOF = ['', '지은 지붕', '얇은 바위 지붕', '두꺼운 바위 지붕'];
G.FILTH = [
  { k: 'dirt', name: '흙먼지', col: '#6a5238' }, { k: 'blood', name: '핏자국', col: '#7a1414' },
  { k: 'vomit', name: '토사물', col: '#8a8a3a' }, { k: 'ash', name: '재', col: '#3a3a3a' }, { k: 'rubble', name: '돌가루', col: '#8a857c' },
];
G.FL = {}; G.FILTH.forEach((f, i) => { G.FL[f.k] = i; });
G.WORKS.unshift({ k: 'fire', name: '소방', skill: null, desc: '집 구역의 불 끄기(가장 먼저 하는 일)' });
G.WORKS.splice(G.WORKS.findIndex(w => w.k === 'haul'), 0, { k: 'clean', name: '청소', skill: null, desc: '집 구역의 오물 치우기' });
add(G.BLD, {
  sunlamp: { name: '태양석 등', cat: 'magic', cost: { stone: 20, mana: 4, gold: 40 }, work: 600, hp: 120, light: 7, sun: true, beauty: 1, req: 'sunstone', desc: '햇빛처럼 밝은 빛을 낸다. 지붕 아래에서도 둘레 5칸의 작물이 자란다.' },
});
add(G.RESEARCH, { sunstone: { name: '태양석 연마', cost: 2200, req: ['arcane1', 'herbal'], arc: true, desc: '태양석 등(지붕 아래 농사)' } });
G.BLD.butcher.beauty = -2;
G.FLOOR[1].beauty = 1; G.FLOOR[2].beauty = 1.5;
add(G.THOUGHT, {
  in_dark: { name: '어둠 속', v: -3 },
  ugly_env: { name: '추한 환경', v: -5 }, pretty_env: { name: '아름다운 환경', v: 3 }, beautiful_env: { name: '눈부시게 아름다운 환경', v: 6 },
  roof_fell: { name: '지붕이 무너졌다', v: -6, dur: 2 },
});
/* 불에 타는 정도(0~1) */
const FLAM_ITEM = { wood: 1, fiber: 0.8, wool: 0.8, leather: 0.7, herbs: 0.8, hops: 0.8, corpse: 0.5, carcass: 0.5, ale: 0.3, wine: 0.3 };
G.itemFlam = k => { if (FLAM_ITEM[k] != null) return FLAM_ITEM[k]; const d = G.ITEM[k]; if (!d) return 0; if (d.cat === 'food') return 0.45; if (d.cat === 'weapon' || d.cat === 'apparel') return 0.4; if (d.cat === 'med') return 0.5; return 0; };
G.bldFlam = function (b) {
  const d = G.BLD[b.t]; if (d.flam != null) return d.flam;
  const c = d.cost || {}, ks = Object.keys(c);
  if (!ks.length) return 0;
  const wood = (c.wood || 0) + (c.fiber || 0), tot = ks.reduce((s, k) => s + c[k], 0);
  return wood / tot > 0.8 ? 1 : wood / tot > 0.3 ? 0.5 : 0;
};
const DET = d => d.cat === 'weapon' || d.cat === 'apparel' ? 35 : 0;
const DET_ITEM = { fiber: 30, wool: 30, leather: 30, medicine: 40, potion: 60, wood: 0 };
G.itemDet = k => { const d = G.ITEM[k]; if (!d) return 0; if (DET_ITEM[k] != null) return DET_ITEM[k]; return d.det || DET(d); };

/* ───────────── 초기화·이전 저장 ───────────── */
G.initRoofs = function (S) {
  const W = S.W, H = S.H, N = W * H;
  S.roof = new Uint8Array(N);
  const dist = new Uint8Array(N).fill(255), q = [];
  for (let i = 0; i < N; i++) if (!S.rock[i]) { dist[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0; if (dist[i] >= 8) continue;
    for (const [dx, dy] of G.N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = nx + ny * W; if (dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; q.push(j); } }
  }
  for (let i = 0; i < N; i++) if (S.rock[i]) S.roof[i] = dist[i] >= 4 ? 3 : 2;
};
G.initEnv = function (S, migrating) {
  const N = S.W * S.H;
  if (!S.roof) {
    G.initRoofs(S);
    // 이미 있는 방(유적·옛 저장의 집)은 지붕을 덮는다
    C.roomDirty = true; G.updateRooms();
    for (const r of C.rooms) if (r) for (const i of r.cells) if (!S.roof[i]) S.roof[i] = 1;
  }
  if (!S.home) {
    S.home = new Uint8Array(N);
    const W = S.W, sx = S.start % W, sy = (S.start / W) | 0;
    for (let y = sy - 9; y <= sy + 9; y++) for (let x = sx - 9; x <= sx + 9; x++) if (G.inb(x, y)) S.home[x + y * W] = 1;
    if (migrating) for (const b of S.blds.values()) if (!b.ruin) markHome(S, b.i, 3);
  }
  if (!S.rdes) S.rdes = new Uint8Array(N);
  if (!S.filth) { S.filth = new Uint8Array(N); S.filthT = new Uint8Array(N); }
  if (!S.fires) S.fires = new Map();
  S.envReady = true;
  C.roomDirty = true; C.lightDirty = true; rebuildFilthSet();
};
function markHome(S, i, r) {
  const W = S.W, x0 = i % W, y0 = (i / W) | 0;
  for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) if (G.inb(x, y)) S.home[x + y * W] = 1;
}
const _newGame = G.newGame;
G.newGame = function (opt) { const S = _newGame(opt); G.initEnv(S); G.updateTemps(true); return S; };
const _migrate = G.migrate;
G.migrate = function (S) { _migrate(S); G.S = S; G.initEnv(S, true); for (const p of S.pawns) if (p.fac === 'col' && p.prio) { if (p.prio.fire == null) p.prio.fire = 1; if (p.prio.clean == null) p.prio.clean = 3; } };
const _rebuild = G.rebuildCaches;
G.rebuildCaches = function () { _rebuild(); C.lightDirty = true; if (G.S.filth) rebuildFilthSet(); };

/* ───────────── 지붕 ───────────── */
G.roofed = i => !!(G.S.roof && G.S.roof[i]);
G.roofSupport = function (i) {
  const S = G.S, W = S.W, x0 = i % W, y0 = (i / W) | 0;
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    if (dx * dx + dy * dy > 44) continue;
    const x = x0 + dx, y = y0 + dy; if (!G.inb(x, y)) continue;
    const j = x + y * W; if (S.rock[j]) return true;
    const b = G.bldAt(j); if (b && !b.bp) { const d = G.BLD[b.t]; if (d.wall || d.door || d.block) return true; }
  }
  return false;
};
C.roofCheck = [];
function collapse(i) {
  const S = G.S, r = S.roof[i]; if (!r) return;
  S.roof[i] = 0;
  const victims = S.pawns.filter(p => !p.dead && G.ptile(p) === i && !p.carriedBy);
  if (r === 3) {
    const b = G.bldAt(i); if (b) G.removeBld(b, 0);
    S.items.delete(i); S.rock[i] = G.RK.granite; S.terrain[i] = G.T.rockfloor; S.roof[i] = 3; S.plant[i] = 0;
    for (const p of victims) G.kill(p, null, '무너진 바위에 깔림');
  } else {
    for (const p of victims) G.hurt(p, r === 2 ? 28 : 14, null, { dtype: 'blunt', part: 'head' });
    if (r === 2) G.dropItem(i, G.ITEM.chunk_granite ? 'chunk_granite' : 'stone', G.ITEM.chunk_granite ? 1 : 3);
    G.addFilth(i, G.FL.rubble, 2);
  }
  if (G.fxBurst) G.fxBurst(i % S.W, (i / S.W) | 0, '#a89a88');
  G.tileChanged(i, true);
  return victims.length;
}
function processRoofChecks() {
  const S = G.S; if (!C.roofCheck.length || !S.roof) return;
  const W = S.W, seen = new Set(), falls = [];
  for (const c of C.roofCheck.splice(0)) {
    const x0 = c % W, y0 = (c / W) | 0;
    for (let y = y0 - 7; y <= y0 + 7; y++) for (let x = x0 - 7; x <= x0 + 7; x++) {
      if (!G.inb(x, y)) continue; const i = x + y * W;
      if (seen.has(i) || !S.roof[i] || S.rock[i]) continue; seen.add(i);
      if (!G.roofSupport(i)) falls.push(i);
    }
  }
  if (!falls.length) return;
  let hurt = 0; for (const i of falls) hurt += collapse(i) || 0;
  G.letter({ title: '지붕 붕괴', kind: 'bad', at: falls[0], text: `받칠 벽이나 바위가 없어 지붕 ${falls.length}칸이 무너졌습니다.${hurt ? `\n그 아래 있던 ${hurt}명이 다쳤습니다.` : ''}\n지붕은 벽·문·바위에서 6칸 안에 있어야 버팁니다.` });
  for (const p of G.colonists()) if (falls.some(i => G.tdist(i, G.ptile(p)) < 10)) G.addMem(p, 'roof_fell');
}
const _tileChanged = G.tileChanged;
G.tileChanged = function (i, structural) {
  _tileChanged(i, structural);
  if (structural) { C.lightDirty = true; if (G.S.envReady) C.roofCheck.push(i); }
};
/* 방 통계: 지붕이 덮인 비율, 열린 방은 바깥과 같은 온도 */
const _roomStats = G.roomStats;
G.roomStats = function () {
  _roomStats();
  const S = G.S;
  for (const r of C.rooms) if (r) { let n = 0; if (S.roof) { for (const i of r.cells) if (S.roof[i]) n++; } else n = r.size; r.roofF = n / r.size; r.open = r.roofF < 0.75; }
};
G.indoors = i => { const r = G.roomAt(i); return !!(r && !r.open); };
G.updateTemps = function (snap) {
  if (!C.rooms) return;
  const out = G.outTemp();
  for (const r of C.rooms) if (r) {
    let target;
    if (r.open) target = out + Math.min(r.heat / Math.max(12, r.size * 2), 6);
    else {
      const base = r.cave > 0.6 ? 9 : 16;
      const passive = G.lerp(out, base, 0.45 + r.cave * 0.3);
      target = passive;
      if (r.heat > 0) target = Math.max(passive, Math.min(passive + r.heat / Math.max(6, r.size), Math.max(passive, 22)));
      if (r.cool > 0) target = Math.min(target, Math.max(r.coolTo != null ? r.coolTo : -12, target - r.cool / Math.max(6, r.size)));
    }
    r.temp = (snap || r.temp == null) ? target : r.temp + (target - r.temp) * 0.35;
  }
  C.outT = out;
};
/* 자동 지붕: 집 구역에 걸친 닫힌 방 */
function autoRoof() {
  const S = G.S; if (!C.rooms) G.updateRooms();
  for (const r of C.rooms) if (r) {
    if (!r.cells.some(i => S.home[i])) continue;
    for (const i of r.cells) if (!S.roof[i] && !S.rdes[i]) S.rdes[i] = 1;
  }
}
function roofTodo() {
  const S = G.S, out = [];
  for (let i = 0; i < S.rdes.length; i++) {
    const d = S.rdes[i]; if (!d) continue;
    if (d === 1 && S.roof[i]) { S.rdes[i] = 0; continue; }
    if (d === 2 && (!S.roof[i] || S.roof[i] === 3)) { S.rdes[i] = 0; continue; }
    out.push(i);
  }
  C.roofTodo = out;
}
G.GIVERS.build = (function (orig) {
  return function (p) {
    const j = orig(p); if (j) return j;
    const S = G.S; if (!C.roofTodo) roofTodo();
    const cands = [];
    for (const i of C.roofTodo) { if (!S.rdes[i]) continue; if (S.rdes[i] === 1 && !G.roofSupport(i)) continue; cands.push({ i, key: 'roof:' + i }); }
    const c = G.nearestOf(p, cands, true);
    return c ? { type: 'roof', i: c.i, key: c.key } : null;
  };
})(G.GIVERS.build);
G.JOBS.roof = function (p, j) {
  const S = G.S, i = j.i, want = S.rdes[i];
  if (!want || (want === 1 && S.roof[i]) || (want === 2 && !S.roof[i])) { S.rdes[i] = 0; return true; }
  const r = G.goTo(p, i, { adj: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = i; j.w = (j.w || 0) + G.workSpeed(p, 'build');
  if (j.w < 30) return;
  if (want === 1) { if (!G.roofSupport(i)) return false; S.roof[i] = 1; }
  else S.roof[i] = 0;
  S.rdes[i] = 0; G.learn(p, 'build', 8); C.roomDirty = true; C.lightDirty = true; G.tileChanged(i, false);
  if (want === 2) C.roofCheck.push(i);
  return true;
};

/* ───────────── 집 구역 ───────────── */
const _completeBld = G.completeBld;
G.completeBld = function (b) {
  _completeBld(b);
  const S = G.S; C.lightDirty = true;
  if (S.envReady && !b.ruin && !b.efac && S.home) markHome(S, b.i, 2);
};
G.inHome = i => !!(G.S.home && G.S.home[i]);

/* ───────────── 빛 ───────────── */
G.bldLit = b => !b.bp && (G.fuelOk ? G.fuelOk(b) : true);
G.updateLight = function () {
  const S = G.S, W = S.W, N = W * S.H;
  if (!C.light || C.light.length !== N) { C.light = new Float32Array(N); C.sun = new Uint8Array(N); }
  C.light.fill(0); C.sun.fill(0);
  for (const b of S.blds.values()) {
    const d = G.BLD[b.t]; if (!d.light || !G.bldLit(b)) continue;
    const L = d.light, x0 = b.i % W, y0 = (b.i / W) | 0, rs = G.roomAt(b.i);
    for (let dy = -L; dy <= L; dy++) for (let dx = -L; dx <= L; dx++) {
      const x = x0 + dx, y = y0 + dy; if (!G.inb(x, y)) continue;
      const dd = Math.hypot(dx, dy); if (dd > L) continue;
      const i = x + y * W;
      if (dd > 1.5) { const rt = C.room[i]; if (rt !== -1 && (rt > 0 ? C.rooms[rt] : null) !== rs) continue; }
      const v = dd <= L * 0.5 ? 1 : (L - dd) / (L * 0.5);
      if (v > C.light[i]) C.light[i] = v;
      if (d.sun && dd <= 5.5) C.sun[i] = 1;
    }
  }
  C.lightDirty = false;
};
G.artLight = function (i) {
  if (C.lightDirty || !C.light) G.updateLight();
  let v = C.light[i];
  const S = G.S;
  if (S.fires && S.fires.size && S.fires.size < 300) { const W = S.W, x = i % W, y = (i / W) | 0; for (const [f, sz] of S.fires) { const d = Math.hypot(f % W - x, ((f / W) | 0) - y); if (d < 3.5) v = Math.max(v, Math.min(1, sz) * (1 - d / 3.5) + 0.2); } }
  return v;
};
G.lightAt = function (i) { const v = G.artLight(i); return G.roofed(i) ? v : Math.max(v, G.daylight()); };
G.lit = i => G.artLight(i) > 0.3;
const _workSpeed = G.workSpeed;
G.workSpeed = function (p, sk) { let s = _workSpeed(p, sk); if (p.fac === 'col' && G.S.envReady && G.lightAt(G.ptile(p)) < 0.3) s *= 0.8; return s; };

/* ───────────── 식물: 지붕 아래엔 햇빛이 없다 ───────────── */
G.growthRate = function (i) {
  const S = G.S, p = G.PLANT[S.plant[i]]; if (!p) return 0;
  const t = G.tileTemp(i);
  let tf = t < 0 ? 0 : t < 10 ? t / 10 : t > 38 ? 0 : t > 32 ? (38 - t) / 6 : 1;
  if (p.tree && !p.evergreen && G.season() === 3) tf *= 0.3;
  let fert = S.floor[i] ? 0 : G.TERRAIN[S.terrain[i]].fert;
  const roof = S.roof && S.roof[i];
  if (p.cave) return roof && !G.lit(i) ? Math.max(0.35, tf) / (p.grow * 24) : 0;
  if (roof) { if (C.lightDirty || !C.sun) G.updateLight(); if (!C.sun[i]) return 0; }
  if (p.crop) { if (p.poorOk) fert = Math.max(fert, 0.85); if (p.wet && (S.terrain[i] === G.T.marsh || S.terrain[i] === G.T.mud)) fert = Math.max(fert, 1.35); if (S.terrain[i] === G.T.rockfloor && roof) fert = Math.max(fert, 0.7); }
  else if (p.tree || p.wild || p.decor) fert = Math.max(0.6, fert);
  if (S.ashSky > S.tick && !roof) tf *= 0.5;
  return tf * fert / (p.grow * 24) * (G.growMul ? G.growMul(i) : 1);
};
const _zoneOk = G.zoneOk;
G.zoneOk = function (type, i) {
  if (type === 'grow' && G.S.terrain[i] === G.T.rockfloor && !G.S.rock[i]) return !C.bld[i] && !G.S.floor[i] && G.roofed(i);
  return _zoneOk(type, i);
};

/* ───────────── 오물 ───────────── */
function rebuildFilthSet() { const S = G.S; C.filthSet = new Set(); if (!S.filth) return; for (let i = 0; i < S.filth.length; i++) if (S.filth[i]) C.filthSet.add(i); }
G.addFilth = function (i, type, n) {
  const S = G.S; if (!S.filth || i < 0 || i >= S.filth.length) return;
  if (S.rock[i] || G.TERRAIN[S.terrain[i]].water) return;
  const b = G.bldAt(i); if (b && !b.bp && G.isWallLike(b)) return;
  if (!S.filth[i]) S.filthT[i] = type;
  S.filth[i] = Math.min(6, S.filth[i] + (n || 1)); C.filthSet.add(i);
};
G.cleanFilth = function (i) { const S = G.S; if (S.filth[i]) S.filth[i]--; if (!S.filth[i]) C.filthSet.delete(i); };
const NATURAL = new Set(['soil', 'rich', 'gravel', 'sand', 'marsh', 'mud']);
const _onEnter = G.onEnter;
G.onEnter = function (p, i) {
  if (_onEnter) _onEnter(p, i);
  const S = G.S; if (!S.envReady) return;
  const prev = p.lastT; p.lastT = i;
  if (prev == null || p.fac === 'enemy' || G.KINDS[p.kind].fly) return;
  if (S.floor[i] || G.roofed(i)) {
    const pt = G.TERRAIN[S.terrain[prev]];
    if (!S.floor[prev] && !G.roofed(prev) && NATURAL.has(pt.k)) {
      const ch = (pt.k === 'mud' || pt.k === 'marsh' ? 0.18 : 0.045) * (G.KINDS[p.kind].animal ? 2 : 1) * (S.weather.k === 'rain' || S.weather.k === 'storm' ? 2 : 1);
      if (G.chance(ch)) G.addFilth(i, G.FL.dirt, 1);
    }
  }
};
const _kill = G.kill;
G.kill = function (p, src, why) { const noB = G.KINDS[p.kind].noBleed; const i = G.ptile(p); _kill(p, src, why); if (!noB && G.S.envReady) G.addFilth(i, G.FL.blood, 2); };
G.GIVERS.clean = function (p) {
  const S = G.S; if (!C.filthSet || !C.filthSet.size) return null;
  const cands = [];
  for (const i of C.filthSet) if (S.home[i] && (G.roofed(i) || S.floor[i])) cands.push({ i, key: 'clean:' + i });
  if (!cands.length) return null;
  const c = G.nearestOf(p, cands, true);
  return c ? { type: 'clean', i: c.i, key: c.key } : null;
};
G.JOBS.clean = function (p, j) {
  const S = G.S, i = j.i;
  if (!S.filth[i]) return true;
  const r = G.goTo(p, i, { adj: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = i; j.w = (j.w || 0) + 1;
  if (j.w < 40) return;
  j.w = 0; G.cleanFilth(i);
  if (!S.filth[i]) {
    // 바로 옆 오물로 이어 간다
    for (const n of G.nbrs(i, true)) if (S.filth[n] && S.home[n] && !G.isRes('clean:' + n, p) && G.reserve(p, 'clean:' + n)) { G.unres1(p, 'clean:' + i); j.i = n; return; }
    return true;
  }
};

/* ───────────── 아름다움 ───────────── */
G.tileBeauty = function (i) {
  const S = G.S; let v = 0;
  if (S.floor[i]) v += G.FLOOR[S.floor[i]].beauty || 0;
  const pk = S.plant[i];
  if (pk) { const pd = G.PLANT[pk]; if (pd.tree && S.growth[i] > 0.5) v += 1.2; else if (pd.k === 'berry' || pd.k === 'shrub') v += 0.4; else if (pd.beauty) v += pd.beauty * Math.min(1, S.growth[i] + 0.2); }
  const b = G.bldAt(i);
  if (b && !b.bp) { const d = G.BLD[b.t]; if (d.beauty) v += d.beauty * (G.qBeauty ? G.qBeauty(b.q) : 1); }
  const it = S.items.get(i);
  if (it) {
    const d = G.ITEM[it.t];
    if (it.t === 'corpse') v -= (it.rot || 0) > 0.4 ? 12 : 7;
    else if (it.t === 'carcass') v -= 4;
    else if (d.beauty) v += d.beauty * (G.qBeauty ? G.qBeauty(it.q) : 1);
    else if (!G.stockAccepts(i, it)) v -= 1;
  }
  if (S.filth && S.filth[i]) v -= Math.min(6, S.filth[i] * 1.5);
  if (S.fires && S.fires.has(i)) v -= 4;
  if (S.terrain[i] === G.T.shallow) v += 0.4;
  return v;
};
G.beautyAround = function (i) {
  const S = G.S, W = S.W, x0 = i % W, y0 = (i / W) | 0, r0 = G.roomAt(i);
  let s = 0, n = 0;
  for (let y = y0 - 4; y <= y0 + 4; y++) for (let x = x0 - 4; x <= x0 + 4; x++) {
    if (!G.inb(x, y)) continue; const j = x + y * W;
    const rid = C.room[j];
    if (r0) { if (rid !== r0.id && rid !== -1) continue; }
    else if (rid > 0 && !C.rooms[rid].open) continue;
    s += G.tileBeauty(j); n++;
  }
  return n ? s / n : 0;
};
function beautyHour() {
  for (const p of G.colonists()) {
    if (p.down && !p.inBed) continue;
    const avg = G.beautyAround(G.ptile(p));
    const tg = G.clamp(0.42 + avg * 0.13, 0, 1);
    if (p.beauty == null) p.beauty = tg;
    p.beauty += (tg - p.beauty) * 0.4;
  }
}
const _situational = G.situational;
G.situational = function (p) {
  const out = _situational(p);
  const S = G.S; if (!S.envReady) return out;
  const addT = k => out.push({ k, v: G.THOUGHT[k].v });
  const sleeping = p.job && p.job.lying;
  if (!sleeping && !p.down && !G.trait(p, 'nightowl') && G.lightAt(G.ptile(p)) < 0.25) addT('in_dark');
  if (p.beauty != null) { if (p.beauty < 0.2) addT('ugly_env'); else if (p.beauty > 0.85) addT('beautiful_env'); else if (p.beauty > 0.65) addT('pretty_env'); }
  return out;
};

/* ───────────── 화재 ───────────── */
G.tileFuel = function (i) {
  const S = G.S; let f = 0;
  const pk = S.plant[i]; if (pk) { const pd = G.PLANT[pk]; f = Math.max(f, (pd.tree ? 0.8 : 1) * Math.min(1, S.growth[i] + 0.25)); }
  const b = G.bldAt(i); if (b && !b.bp) f = Math.max(f, G.bldFlam(b));
  const it = S.items.get(i); if (it) f = Math.max(f, G.itemFlam(it.t));
  if (S.floor[i] === 1) f = Math.max(f, 0.25);
  return f;
};
G.ignite = function (i, size) {
  const S = G.S; if (!S.fires || i < 0 || i >= S.rock.length) return false;
  if (S.rock[i] || G.TERRAIN[S.terrain[i]].water) return false;
  if (G.tileFuel(i) <= 0 && !S.pawns.some(p => !p.dead && G.ptile(p) === i)) return false;
  const cur = S.fires.get(i) || 0; S.fires.set(i, Math.max(cur, size || 0.3));
  if (!cur && !C.fireMsgT || (!cur && S.tick - C.fireMsgT > G.TPH * 2)) { C.fireMsgT = S.tick; if (S.home && S.home[i]) G.msg('불이 났습니다! 소방 작업을 맡은 정착민이 끄러 갑니다.', 'danger', i); }
  return true;
};
function fireTick() {
  const S = G.S; if (!S.fires || !S.fires.size) return;
  const W = S.W, wet = S.weather.k === 'rain' ? 0.14 : S.weather.k === 'storm' ? 0.22 : S.weather.k === 'snow' ? 0.1 : 0;
  const spawn = [];
  for (const [i, sz0] of S.fires) {
    let sz = sz0;
    const fuel = G.tileFuel(i);
    if (fuel <= 0) sz -= 0.25; else sz = Math.min(1.5, sz + 0.06 * fuel);
    if (wet && !G.roofed(i)) sz -= wet;
    // 태운다
    const pk = S.plant[i];
    if (pk) { S.growth[i] -= sz * (G.PLANT[pk].tree ? 0.05 : 0.12); if (S.growth[i] <= 0.04) { S.plant[i] = 0; S.growth[i] = 0; S.desig[i] &= ~5; G.tileChanged(i, false); } }
    const b = G.bldAt(i); if (b && !b.bp) { const fl = G.bldFlam(b); if (fl > 0) G.hurtBld(b, sz * 9 * fl, null); }
    const it = S.items.get(i);
    if (it && G.itemFlam(it.t) > 0 && G.chance(0.35 * sz)) { it.n -= Math.max(1, Math.ceil(it.n * 0.15 * sz)); if (it.n <= 0) S.items.delete(i); G.tileChanged(i, false); }
    for (const p of S.pawns) if (!p.dead && !p.carriedBy && G.ptile(p) === i) { G.hurt(p, 2 + sz * 3, null, { dtype: 'burn' }); if (p.fac === 'col' && !p.down && !p.drafted) fleeFire(p); }
    // 번진다
    if (sz > 0.3) for (const n of G.nbrs(i, true)) {
      if (S.fires.has(n)) continue;
      const f = G.tileFuel(n); if (f <= 0) continue;
      const roofDamp = wet && !G.roofed(n) ? 0.3 : 1;
      if (G.chance(sz * 0.045 * f * roofDamp)) spawn.push(n);
    }
    if (sz <= 0) { S.fires.delete(i); G.addFilth(i, G.FL.ash, 1); }
    else S.fires.set(i, sz);
  }
  for (const n of spawn) S.fires.set(n, 0.2);
}
function fleeFire(p) {
  const S = G.S, i = G.ptile(p);
  for (const n of G.nbrs(i, true)) if (G.standable(n) && !S.fires.has(n)) { G.endJob(p); p.x = n % S.W; p.y = (n / S.W) | 0; return; }
}
G.GIVERS.fire = function (p) {
  const S = G.S; if (!S.fires || !S.fires.size) return null;
  const cands = [];
  for (const i of S.fires.keys()) if (S.home[i]) cands.push({ i, key: 'fire:' + i });
  const c = G.nearestOf(p, cands, true);
  return c ? { type: 'firefight', i: c.i, key: c.key } : null;
};
G.JOBS.firefight = function (p, j) {
  const S = G.S;
  if (!S.fires.has(j.i)) {
    let best = null, bd = 4;
    for (const i of S.fires.keys()) { const d = G.tdist(i, j.i); if (d < bd && !G.isRes('fire:' + i, p)) { bd = d; best = i; } }
    if (best == null) return true;
    G.unres1(p, 'fire:' + j.i); j.i = best; G.reserve(p, 'fire:' + best);
  }
  const r = G.goTo(p, j.i, { adj: true, adjOnly: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = j.i; j.t = (j.t || 0) + 1;
  if (j.t % 20 === 0) {
    const sz = S.fires.get(j.i) - 0.45 * G.healthF(p);
    if (sz <= 0) { S.fires.delete(j.i); G.addFilth(j.i, G.FL.ash, 1); } else S.fires.set(j.i, sz);
  }
};
G.onProjHit = function (pr, t) {
  const S = G.S; if (!S.envReady) return;
  const i = Math.round(pr.tx) + Math.round(pr.ty + 0.1) * S.W;
  if (pr.kind === 'fire' && G.chance(pr.hit ? 0.18 : 0.3)) G.ignite(i, 0.3);
  if (pr.kind === 'breath') { G.ignite(i, 0.6); for (const n of G.nbrs(i, true)) if (G.chance(0.3)) G.ignite(n, 0.3); }
};
function lightning() {
  const S = G.S, k = S.weather.k; if (k !== 'storm' && k !== 'drystorm') return;
  if (!G.chance(k === 'drystorm' ? 0.35 : 0.15)) return;
  const N = S.W * S.H;
  for (let t = 0; t < 30; t++) {
    const i = Math.floor(G.rnd() * N); if (G.roofed(i) || S.rock[i]) continue;
    if (G.fxBolt) G.fxBolt(i % S.W, ((i / S.W) | 0) - 12, i % S.W, (i / S.W) | 0, '#f0f4ff');
    for (const p of S.pawns) if (!p.dead && G.ptile(p) === i) G.hurt(p, 26, null, { dtype: 'burn' });
    const lit = G.ignite(i, k === 'drystorm' ? 0.7 : 0.35);
    if (lit && S.home[i]) G.msg('번개가 마을에 떨어져 불이 붙었습니다!', 'danger', i);
    return;
  }
}

/* ───────────── 노후화 ───────────── */
function deteriorate() {
  const S = G.S; const gone = {};
  const wet = S.weather.k === 'rain' || S.weather.k === 'storm' || S.weather.k === 'snow' ? 2 : 1;
  for (const [i, it] of S.items) {
    if (it.forb && it.ruin) continue;
    const det = G.itemDet(it.t); if (!det) continue;
    if (G.roofed(i)) continue;
    it.hp = (it.hp != null ? it.hp : 1) - wet / (det * 24);
    if (it.hp <= 0) { S.items.delete(i); const nm = G.itemName(it); gone[nm] = (gone[nm] || 0) + it.n; G.tileChanged(i, false); }
  }
  const ns = Object.keys(gone); if (ns.length) G.msg(ns.map(n => `${n} ${gone[n]}`).join(', ') + ' — 바깥에 두어 삭아 없어졌습니다.', 'bad');
}

/* ───────────── 시간마다 ───────────── */
G.TICK_HOOKS.push(function () {
  const S = G.S; if (!S.envReady) return;
  if (S.tick % 15 === 0) fireTick();
  if (S.tick % 10 === 0) processRoofChecks();
  if (S.tick % 90 === 0) for (const p of S.pawns) {
    if (p.dead || p.carriedBy) continue;
    let bl = 0; for (const j of p.inj) bl += j.bl || 0;
    if (bl > 2e-6 && G.chance(0.6)) G.addFilth(G.ptile(p), G.FL.blood, 1);
  }
});
G.HOUR_HOOKS.push(function () {
  const S = G.S; if (!S.envReady) return;
  if (G.hour() % 1 === 0 && Math.floor(G.hour()) % 3 === 0) { autoRoof(); }
  roofTodo();
  beautyHour(); deteriorate(); lightning();
  C.lightDirty = true;
  // 바깥 오물은 비에 씻기고 바람에 날린다
  if (C.filthSet && C.filthSet.size) {
    const rain = S.weather.k === 'rain' || S.weather.k === 'storm';
    for (const i of [...C.filthSet]) if (!G.roofed(i) && !S.floor[i] && G.chance(rain ? 0.25 : 0.03)) G.cleanFilth(i);
  }
});
})();
