/* 변경의 불씨 — 세계: 지도 생성, 타일 질의, 건물·물건·구역, 방·온도, 식물 생장, 길찾기, 저장 */
(function () {
'use strict';
const G = globalThis.G;
const C = G.C;

/* ───────────── 지도 생성 ───────────── */
function noiseLayer(W, H, cell, rng) {
  const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
  const g = new Float32Array(gw * gh); for (let i = 0; i < g.length; i++) g[i] = rng();
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
    let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const a = g[ix + iy * gw], b = g[ix + 1 + iy * gw], c = g[ix + (iy + 1) * gw], d = g[ix + 1 + (iy + 1) * gw];
    out[x + y * W] = (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
  }
  return out;
}
function fbm(W, H, rng, cells, ws) {
  const out = new Float32Array(W * H);
  cells.forEach((c, k) => { const l = noiseLayer(W, H, c, rng); for (let i = 0; i < out.length; i++) out[i] += l[i] * ws[k]; });
  let mn = 1e9, mx = -1e9; for (const v of out) { if (v < mn) mn = v; if (v > mx) mx = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) / (mx - mn || 1);
  return out;
}
function quantile(arr, q) { const a = Array.from(arr).sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(q * a.length))]; }

G.genMap = function (S) {
  const W = S.W, H = S.H, N = W * H, rng = G.mkRng(S.seed ^ 0x5bd1e995);
  const h = fbm(W, H, rng, [36, 18, 9, 4], [1, 0.5, 0.25, 0.12]);
  const m = fbm(W, H, rng, [30, 14, 7], [1, 0.5, 0.25]);
  const cx = W / 2, cy = H / 2;
  const ms = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = i % W, y = (i / W) | 0; ms[i] = h[i] * 0.8 + Math.hypot(x - cx, y - cy) / (W * 0.5) * 0.35; }
  const thrM = quantile(ms, 1 - (S.mountain || 0.2));
  const thrL = quantile(h, 0.045);
  const water = new Uint8Array(N); // 1 얕음, 2 깊음
  for (let i = 0; i < N; i++) if (h[i] < thrL && ms[i] < thrM) water[i] = h[i] < thrL * 0.85 ? 2 : 1;
  // 강: 지도를 가로지르고 얕은 여울을 몇 군데 둔다
  if (rng() < 0.6) {
    const vert = rng() < 0.5, L = vert ? H : W, Wd = vert ? W : H;
    let c = Wd * (0.2 + rng() * 0.6), drift = 0;
    const fords = []; for (let k = 0; k < 4; k++) fords.push(Math.floor(L * (0.1 + 0.8 * rng())));
    for (let t = 0; t < L; t++) {
      drift += (rng() - 0.5) * 0.5; drift = G.clamp(drift, -0.9, 0.9); c += drift; c = G.clamp(c, 4, Wd - 5);
      const ford = fords.some(f => Math.abs(f - t) <= 1);
      for (let d = -3; d <= 3; d++) {
        const u = Math.round(c + d); if (u < 0 || u >= Wd) continue;
        const i = vert ? u + t * W : t + u * W;
        const lvl = Math.abs(d) <= 1 && !ford ? 2 : (Math.abs(d) <= 2 ? 1 : 0);
        if (lvl > water[i]) water[i] = lvl;
      }
    }
  }
  // 물과의 거리
  const wd = new Uint8Array(N).fill(9); const q = [];
  for (let i = 0; i < N; i++) if (water[i]) { wd[i] = 0; q.push(i); }
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi]; if (wd[i] >= 3) continue; const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of G.N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = nx + ny * W; if (wd[j] > wd[i] + 1) { wd[j] = wd[i] + 1; q.push(j); } }
  }
  let rockN = 0;
  for (let i = 0; i < N; i++) {
    if (water[i] === 2) S.terrain[i] = G.T.deep;
    else if (water[i] === 1) S.terrain[i] = G.T.shallow;
    else if (ms[i] >= thrM) { S.rock[i] = G.RK.granite; S.terrain[i] = G.T.rockfloor; rockN++; }
    else if (wd[i] <= 1 && m[i] > 0.62) S.terrain[i] = G.T.marsh;
    else if (wd[i] <= 2 && m[i] < 0.58) S.terrain[i] = G.T.sand;
    else if (ms[i] > thrM - 0.05) S.terrain[i] = G.T.gravel;
    else if (m[i] > 0.63) S.terrain[i] = G.T.rich;
    else S.terrain[i] = G.T.soil;
  }
  // 광맥
  const rockTiles = []; for (let i = 0; i < N; i++) if (S.rock[i]) rockTiles.push(i);
  const veins = [['iron', 110, 7, 13], ['silver', 380, 4, 8], ['gold', 480, 4, 7], ['mana', 420, 3, 7]];
  for (const [k, per, lmin, lmax] of veins) {
    const cnt = Math.max(1, Math.round(rockN / per));
    for (let v = 0; v < cnt && rockTiles.length; v++) {
      let i = rockTiles[Math.floor(rng() * rockTiles.length)]; const len = lmin + Math.floor(rng() * (lmax - lmin + 1));
      for (let s = 0; s < len; s++) {
        if (S.rock[i]) S.rock[i] = G.RK[k];
        const [dx, dy] = G.N4[Math.floor(rng() * 4)]; const nx = i % W + dx, ny = ((i / W) | 0) + dy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && S.rock[nx + ny * W]) i = nx + ny * W;
      }
    }
  }
  // 식물
  for (let i = 0; i < N; i++) {
    if (S.rock[i] || water[i]) continue;
    const t = S.terrain[i], r = rng(), forest = Math.max(0, (m[i] - 0.35) / 0.65);
    if (t === G.T.soil || t === G.T.rich || t === G.T.gravel) {
      const tp = (t === G.T.gravel ? 0.12 : 0.42) * forest * forest + 0.015;
      if (r < tp) { const tr = rng(); S.plant[i] = tr < 0.45 ? G.PL.oak : tr < 0.75 ? G.PL.pine : G.PL.birch; S.growth[i] = 0.35 + rng() * 0.65; }
      else if (r < tp + 0.009) { S.plant[i] = G.PL.berry; S.growth[i] = rng(); }
      else if (r < tp + 0.015) { S.plant[i] = G.PL.herbw; S.growth[i] = rng(); }
      else if (r < tp + 0.05) { S.plant[i] = G.PL.shrub; S.growth[i] = 0.5 + rng() * 0.5; }
      else if (r < tp + 0.6) { S.plant[i] = G.PL.grass; S.growth[i] = 0.3 + rng() * 0.7; }
    } else if (t === G.T.marsh && r < 0.5) { S.plant[i] = G.PL.grass; S.growth[i] = 1; }
    else if (t === G.T.sand && r < 0.03) { S.plant[i] = G.PL.shrub; S.growth[i] = 1; }
  }
  // 시작 지점: 가운데 가까이 11×11이 트인 땅
  let best = -1;
  for (let r = 0; r < W / 2 && best < 0; r++) {
    for (let dy = -r; dy <= r && best < 0; dy++) for (let dx = -r; dx <= r && best < 0; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x0 = Math.floor(cx + dx), y0 = Math.floor(cy + dy); let ok = true;
      for (let yy = -5; yy <= 5 && ok; yy++) for (let xx = -5; xx <= 5 && ok; xx++) {
        const x = x0 + xx, y = y0 + yy; if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) { ok = false; break; }
        const j = x + y * W; if (S.rock[j] || water[j] || S.terrain[j] === G.T.marsh) ok = false;
      }
      if (ok) best = x0 + y0 * W;
    }
  }
  if (best < 0) best = Math.floor(cx) + Math.floor(cy) * W;
  S.start = best;
  const sx = best % W, sy = (best / W) | 0;
  for (let yy = -6; yy <= 6; yy++) for (let xx = -6; xx <= 6; xx++) {
    const x = sx + xx, y = sy + yy; if (!G.inb(x, y)) continue; const j = x + y * W;
    if (S.plant[j] && G.PLANT[S.plant[j]].tree && Math.hypot(xx, yy) < 5.5) { S.plant[j] = G.PL.grass; S.growth[j] = 0.6; }
  }
};

/* ───────────── 타일 질의 ───────────── */
G.bldAt = i => { const id = C.bld[i]; return id ? G.S.blds.get(id) : null; };
G.fbpAt = i => { const id = C.fbp[i]; return id ? G.S.blds.get(id) : null; };
G.def = b => G.BLD[b.t];
G.done = b => b && !b.bp;
G.isWallLike = b => { if (!b || b.bp) return false; const d = G.BLD[b.t]; return !!(d.wall || d.block); };
/* 정착민 기준으로 지나갈 수 있는가 */
G.walkable = function (i) {
  const S = G.S; if (S.rock[i] || S.terrain[i] === G.T.deep) return false;
  const b = G.bldAt(i); return !G.isWallLike(b);
};
G.standable = function (i) { return G.walkable(i) && !G.TERRAIN[G.S.terrain[i]].water; };
G.blocksSight = function (i) {
  if (G.S.rock[i]) return true; const b = G.bldAt(i);
  if (!b || b.bp) return false; const d = G.BLD[b.t]; return !!(d.wall || d.block || d.door);
};
/* 이동 비용(0이면 막힘). fac: 'col' 정착민, 'enemy', 'wild', 'trader' */
function cost(i, o) {
  const S = G.S;
  if (S.rock[i]) return 0;
  const t = S.terrain[i];
  if (t === G.T.deep) return o.fly ? 1 : 0;
  if (o.fly) return 1;
  let c = S.floor[i] ? 1 : 1 / G.TERRAIN[t].speed;
  const p = S.plant[i]; if (p && G.PLANT[p].tree && S.growth[i] > 0.3) c += 0.6;
  const id = C.bld[i];
  if (id) {
    const b = S.blds.get(id);
    if (b && !b.bp) {
      const d = G.BLD[b.t];
      if (d.wall || d.block) { if (o.bash) c += 22; else return 0; }
      else if (d.door) { if (o.fac !== 'col') { if (o.bash) c += 14; else return 0; } else c += 0.4; }
      else if (d.slow) c *= d.slow;
      else if (d.trap && o.fac === 'col') c += 10;
      else c += 0.15;
    }
  }
  return c;
}
G.moveCost = (i, o) => cost(i, o || { fac: 'col' });

/* 연결 성분(정착민 기준): 도달 가능성 빠른 확인 */
G.updateComp = function () {
  const S = G.S, N = S.W * S.H;
  if (!C.comp || C.comp.length !== N) C.comp = new Int32Array(N);
  const comp = C.comp; comp.fill(0); let id = 0; const q = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (comp[s] || !G.walkable(s)) continue;
    id++; let h = 0, t = 0; q[t++] = s; comp[s] = id;
    while (h < t) {
      const i = q[h++], x = i % S.W, y = (i / S.W) | 0;
      if (x > 0 && !comp[i - 1] && G.walkable(i - 1)) { comp[i - 1] = id; q[t++] = i - 1; }
      if (x < S.W - 1 && !comp[i + 1] && G.walkable(i + 1)) { comp[i + 1] = id; q[t++] = i + 1; }
      if (y > 0 && !comp[i - S.W] && G.walkable(i - S.W)) { comp[i - S.W] = id; q[t++] = i - S.W; }
      if (y < S.H - 1 && !comp[i + S.W] && G.walkable(i + S.W)) { comp[i + S.W] = id; q[t++] = i + S.W; }
    }
  }
  C.compDirty = false;
};
G.compOf = i => { if (C.compDirty) G.updateComp(); return C.comp[i]; };
/* from 에서 to(또는 그 옆)로 갈 수 있는가 */
G.reachable = function (from, to, adj) {
  const c = G.compOf(from); if (!c) return false;
  if (C.comp[to] === c) return true;
  if (!adj) return false;
  for (const j of G.nbrs(to, true)) if (C.comp[j] === c) return true;
  return false;
};

/* ───────────── 길찾기(A*) ───────────── */
const P = { stamp: 0 };
G.findPath = function (from, to, o) {
  o = o || {};
  const S = G.S, W = S.W, H = S.H, N = W * H;
  if (!P.g || P.g.length !== N) { P.g = new Float32Array(N); P.st = new Int32Array(N); P.cl = new Int32Array(N); P.came = new Int32Array(N); }
  const st = ++P.stamp, g = P.g, so = P.st, cl = P.cl, came = P.came;
  const tx = to % W, ty = (to / W) | 0;
  const isGoal = i => {
    if (o.adj) { const d = G.cheb(i, to); return d === 1 || (d === 0 && !o.adjOnly); }
    if (o.range) { const x = i % W, y = (i / W) | 0; return Math.hypot(x - tx, y - ty) <= o.range && (!o.los || G.los(i, to)); }
    return i === to;
  };
  if (isGoal(from)) return [];
  const heap = new G.Heap();
  const hfun = i => { const dx = Math.abs(i % W - tx), dy = Math.abs(((i / W) | 0) - ty); return (dx + dy) + (1.4142 - 2) * Math.min(dx, dy); };
  g[from] = 0; so[from] = st; heap.push(from, hfun(from));
  let n = 0; const max = o.max || 14000;
  while (heap.size) {
    const cur = heap.pop();
    if (cl[cur] === st) continue; cl[cur] = st;
    if (isGoal(cur)) {
      const path = []; let c = cur;
      while (c !== from) { path.push(c); c = came[c]; }
      return path.reverse();
    }
    if (++n > max) return null;
    const x = cur % W, y = (cur / W) | 0;
    for (let k = 0; k < 8; k++) {
      const dx = G.N8[k][0], dy = G.N8[k][1], nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = nx + ny * W; if (cl[ni] === st) continue;
      const c = cost(ni, o); if (!c) continue;
      if (dx && dy && (!cost(x + dx + y * W, o) || !cost(x + (y + dy) * W, o))) continue;
      const ng = g[cur] + c * (dx && dy ? 1.4142 : 1);
      if (so[ni] !== st || ng < g[ni]) { g[ni] = ng; so[ni] = st; came[ni] = cur; heap.push(ni, ng + hfun(ni)); }
    }
  }
  return null;
};
/* 시야: 브레젠험 선 위에 막는 타일이 있는가 */
G.los = function (a, b) {
  const W = G.S.W; let x0 = a % W, y0 = (a / W) | 0; const x1 = b % W, y1 = (b / W) | 0;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    if (x0 === x1 && y0 === y1) return true;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
    if (x0 === x1 && y0 === y1) return true;
    if (G.blocksSight(x0 + y0 * W)) return false;
  }
};

/* ───────────── 지도 변경 알림 ───────────── */
G.tileChanged = function (i, structural) {
  if (structural) { C.compDirty = true; C.roomDirty = true; }
  if (G.onTileChange) G.onTileChange(i);
};

/* ───────────── 건물 ───────────── */
G.maxHp = function (b) {
  const d = G.BLD[b.t]; let hp = d.hp || 100;
  if ((d.wall || d.door) && G.S.research.done.fortify) hp *= 1.5;
  return hp;
};
G.unlocked = k => { const d = G.BLD[k]; return !d.req || !!G.S.research.done[d.req]; };
G.canPlace = function (k, i) {
  const S = G.S, d = G.BLD[k];
  if (!G.unlocked(k)) return '연구가 필요합니다';
  if (S.rock[i]) return '바위';
  const t = G.TERRAIN[S.terrain[i]];
  if (!t.build) return t.name + '에는 지을 수 없습니다';
  if (d.layer === 'floor') {
    if (C.fbp[i]) return '이미 바닥 공사 중';
    if (S.floor[i] === d.floor) return '이미 같은 바닥';
    const b = G.bldAt(i); if (b && G.BLD[b.t].wall && !b.bp) return '벽 위';
    return '';
  }
  if (C.bld[i]) return '이미 건물이 있습니다';
  if (d.beacon && [...S.blds.values()].some(b => b.t === 'beacon')) return '대봉화탑은 하나만';
  return '';
};
G.placeBp = function (k, i) {
  const S = G.S, d = G.BLD[k];
  const b = { id: S.nextId++, t: k, i, bp: true, have: {}, work: 0, hp: 0 };
  if (d.bench) { b.bills = []; b.inv = {}; }
  S.blds.set(b.id, b);
  if (d.layer === 'floor') C.fbp[i] = b.id; else C.bld[i] = b.id;
  if (d.layer !== 'floor') {
    const p = S.plant[i];
    if (p) { if (G.PLANT[p].tree || G.PLANT[p].crop || G.PLANT[p].harvest) S.desig[i] |= 1; else { S.plant[i] = 0; S.growth[i] = 0; } }
  }
  G.tileChanged(i, false);
  return b;
};
G.bpNeeds = function (b) {
  const d = G.BLD[b.t], out = {};
  for (const k in d.cost) { const n = d.cost[k] - (b.have[k] || 0); if (n > 0) out[k] = n; }
  return out;
};
G.completeBld = function (b) {
  const S = G.S, d = G.BLD[b.t];
  if (d.layer === 'floor') {
    S.floor[b.i] = d.floor; S.blds.delete(b.id); C.fbp[b.i] = 0; G.tileChanged(b.i, false); return;
  }
  b.bp = false; b.hp = G.maxHp(b); delete b.have; b.work = 0;
  if (d.trap) b.armed = true;
  if (d.wall || d.block) {
    const it = S.items.get(b.i);
    if (it) { S.items.delete(b.i); G.dropItem(b.i, it.t, it.n, it); }
    for (const p of S.pawns) if (!p.dead && G.ptile(p) === b.i) G.nudge(p);
  }
  if (d.beacon) G.msg('대봉화탑이 완성되었습니다! 탑을 선택해 불을 붙이세요.', 'good', b.i);
  G.tileChanged(b.i, true);
};
G.removeBld = function (b, refund) {
  const S = G.S, d = G.BLD[b.t];
  if (refund) {
    const src = b.bp ? b.have : d.cost;
    for (const k in src) { const n = Math.floor((src[k] || 0) * (b.bp ? 1 : refund)); if (n > 0) G.dropItem(b.i, k, n); }
  }
  if (b.inv) for (const k in b.inv) if (b.inv[k] > 0) G.dropItem(b.i, k, b.inv[k]);
  if (b.corpse) G.dropItem(b.i, 'corpse', 1, b.corpse);
  S.blds.delete(b.id);
  if (d.layer === 'floor') C.fbp[b.i] = 0; else C.bld[b.i] = 0;
  for (const p of S.pawns) if (p.bed === b.id) p.bed = null;
  G.tileChanged(b.i, true);
};
G.nudge = function (p) {
  const i = G.ptile(p);
  for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = (i % G.S.W) + dx, y = ((i / G.S.W) | 0) + dy;
    if (G.inb(x, y) && G.standable(x + y * G.S.W)) { p.x = x; p.y = y; p.path = null; return; }
  }
};

/* ───────────── 물건 ───────────── */
G.itemOk = function (i) {
  const S = G.S; if (S.rock[i]) return false;
  if (G.TERRAIN[S.terrain[i]].water) return false;
  const b = G.bldAt(i); if (b && !b.bp) { const d = G.BLD[b.t]; if (d.wall || d.block || d.door || d.bench || d.bed || d.grave || d.trap) return false; }
  return true;
};
G.spaceFor = function (i, t) {
  if (!G.itemOk(i)) return 0;
  const it = G.S.items.get(i), st = G.ITEM[t].stack;
  if (!it) return st;
  if (it.t !== t || st === 1) return 0;
  return st - it.n;
};
/* 정확히 i 에 놓는다. 남은 개수를 돌려준다 */
G.placeItem = function (i, t, n, extra) {
  const sp = G.spaceFor(i, t); if (sp <= 0) return n;
  const put = Math.min(sp, n), it = G.S.items.get(i);
  if (it) { it.rot = ((it.rot || 0) * it.n + (extra && extra.rot || 0) * put) / (it.n + put); it.n += put; }
  else {
    const o = { t, n: put };
    if (extra) for (const k in extra) if (k !== 't' && k !== 'n') o[k] = extra[k];
    G.S.items.set(i, o);
  }
  G.tileChanged(i, false);
  return n - put;
};
/* i 근처에 나선형으로 흩어 놓는다 */
G.dropItem = function (i, t, n, extra) {
  const W = G.S.W, x0 = i % W, y0 = (i / W) | 0;
  if (!G.ITEM[t]) return;
  for (let r = 0; r < 12 && n > 0; r++) {
    for (let dy = -r; dy <= r && n > 0; dy++) for (let dx = -r; dx <= r && n > 0; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = x0 + dx, y = y0 + dy; if (!G.inb(x, y)) continue;
      n = G.placeItem(x + y * W, t, n, extra);
    }
  }
};
G.takeItem = function (i, n) {
  const it = G.S.items.get(i); if (!it) return null;
  const k = Math.min(n, it.n); const out = Object.assign({}, it, { n: k });
  it.n -= k; if (it.n <= 0) G.S.items.delete(i);
  G.tileChanged(i, false);
  return out;
};
G.countItem = function (t) {
  let n = 0; for (const it of G.S.items.values()) if (it.t === t) n += it.n;
  return n;
};
G.countCat = function (cat) {
  let n = 0; for (const it of G.S.items.values()) if (G.ITEM[it.t].cat === cat) n += it.n;
  return n;
};
G.itemName = function (it) {
  if (it.t === 'carcass') return (G.KINDS[it.kind] ? G.KINDS[it.kind].name : '동물') + ' 사체';
  if (it.t === 'corpse') return (it.name || '누군가') + '의 시체';
  return G.ITEM[it.t].name;
};
G.itemVal = it => (G.ITEM[it.t].val || 0) * it.n;

/* ───────────── 구역 ───────────── */
G.newZone = function (type) {
  const S = G.S, id = S.nextId++;
  const n = [...S.zones.values()].filter(z => z.type === type).length + 1;
  const z = { id, type, name: (type === 'stock' ? '비축소 ' : '경작지 ') + n };
  if (type === 'stock') { z.filter = {}; for (const c in G.CATS) z.filter[c] = c !== 'corpse'; z.pri = 1; }
  else z.crop = 'potato';
  S.zones.set(id, z); return z;
};
G.zoneOk = function (type, i) {
  const S = G.S; if (S.rock[i]) return false;
  const t = G.TERRAIN[S.terrain[i]];
  if (type === 'stock') { if (t.water) return false; const b = G.bldAt(i); return !(b && (G.BLD[b.t].wall || G.BLD[b.t].block || G.BLD[b.t].door)); }
  if (type === 'grow') { if (!t.fert || t.water) return false; return !C.bld[i] && !S.floor[i]; }
  return false;
};
G.setZone = function (i, id) { G.S.zone[i] = id; C.zoneDirty = true; G.tileChanged(i, false); };
G.zoneCells = function (id) {
  if (C.zoneDirty || !C.zcells) {
    C.zcells = new Map(); const z = G.S.zone;
    for (let i = 0; i < z.length; i++) if (z[i]) { let a = C.zcells.get(z[i]); if (!a) C.zcells.set(z[i], a = []); a.push(i); }
    C.zoneDirty = false;
    for (const zid of [...G.S.zones.keys()]) if (!C.zcells.has(zid)) G.S.zones.delete(zid);
  }
  return C.zcells.get(id) || [];
};
G.zoneAt = i => { const id = G.S.zone[i]; return id ? G.S.zones.get(id) : null; };
G.stockAccepts = function (i, it) {
  const z = G.zoneAt(i); return !!(z && z.type === 'stock' && z.filter[G.ITEM[it.t].cat]);
};

/* ───────────── 방·온도 ───────────── */
G.roomBoundary = function (i) {
  if (G.S.rock[i]) return true; const b = G.bldAt(i);
  if (!b || b.bp) return false; const d = G.BLD[b.t]; return !!(d.wall || d.door);
};
G.updateRooms = function () {
  const S = G.S, W = S.W, H = S.H, N = W * H;
  if (!C.room || C.room.length !== N) C.room = new Int32Array(N);
  const room = C.room; room.fill(0); const rooms = [null]; const q = new Int32Array(N); const seen = new Uint8Array(N);
  for (let s = 0; s < N; s++) {
    if (seen[s] || G.roomBoundary(s)) { if (!seen[s]) room[s] = -1; continue; }
    let h = 0, t = 0; q[t++] = s; seen[s] = 1; let edge = false; const cells = [];
    while (h < t) {
      const i = q[h++]; cells.push(i); const x = i % W, y = (i / W) | 0;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge = true;
      for (const [dx, dy] of G.N4) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = nx + ny * W; if (seen[j]) continue;
        if (G.roomBoundary(j)) { room[j] = -1; continue; }
        seen[j] = 1; q[t++] = j;
      }
    }
    if (edge || cells.length > 360) { for (const i of cells) room[i] = 0; continue; }
    const id = rooms.length; let rockB = 0, allB = 0;
    for (const i of cells) {
      room[i] = id; const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of G.N4) { const j = (x + dx) + (y + dy) * W; if (G.roomBoundary(j)) { allB++; if (S.rock[j]) rockB++; } }
    }
    rooms.push({ id, cells, size: cells.length, cave: allB ? rockB / allB : 0, temp: null });
  }
  // 이전 온도를 이어받는다(같은 타일에 있던 방)
  const old = C.rooms || [];
  for (const r of rooms) if (r) {
    const prev = C.roomOf ? old[C.roomOf[r.cells[0]]] : null;
    r.temp = prev && prev.temp != null ? prev.temp : null;
  }
  C.rooms = rooms; C.roomOf = room.slice(); C.roomDirty = false;
  G.roomStats(); G.updateTemps(true);
};
G.roomAt = i => { if (C.roomDirty || !C.room) G.updateRooms(); const r = C.room[i]; return r > 0 ? C.rooms[r] : null; };
G.indoors = i => !!G.roomAt(i);
G.roomStats = function () {
  for (const r of C.rooms) if (r) { r.heat = 0; r.beds = 0; r.furn = 0; r.floor = 0; }
  for (const b of G.S.blds.values()) {
    if (b.bp) continue; const r = G.roomAt(b.i); const d = G.BLD[b.t]; if (!r) continue;
    if (d.heat) r.heat += d.heat; if (d.bed) r.beds++; if (!d.wall && !d.door) r.furn++;
  }
  for (const r of C.rooms) if (r) { let f = 0; for (const i of r.cells) if (G.S.floor[i]) f++; r.floor = f / r.size; }
};
G.outTemp = function () {
  const S = G.S, yp = G.yearPos(), h = G.hour();
  let t = 10 + 15 * Math.cos(2 * Math.PI * (yp - 0.375)) + 5.5 * Math.cos(2 * Math.PI * (h - 15) / 24);
  t += (S.diffTemp || 0);
  if (S.tempMod && S.tempMod.until > S.tick) t += S.tempMod.v;
  if (S.weather.k === 'rain' || S.weather.k === 'storm') t -= 2;
  return t;
};
G.updateTemps = function (snap) {
  if (!C.rooms) return;
  const out = G.outTemp();
  for (const r of C.rooms) if (r) {
    const base = r.cave > 0.6 ? 9 : 16;
    const passive = G.lerp(out, base, 0.45 + r.cave * 0.3);
    let target = passive;
    if (r.heat > 0) target = Math.max(passive, Math.min(passive + r.heat / Math.max(6, r.size), Math.max(passive, 22)));
    r.temp = (snap || r.temp == null) ? target : r.temp + (target - r.temp) * 0.35;
  }
  C.outT = out;
};
G.tileTemp = function (i) {
  const r = G.roomAt(i); if (r) return r.temp;
  let t = C.outT != null ? C.outT : G.outTemp();
  if (C.outHeat) for (const h of C.outHeat) { const d = G.tdist(h.i, i); if (d < 4.5) t += h.v * (1 - d / 4.5); }
  return t;
};
G.updateOutHeat = function () {
  C.outHeat = [];
  for (const b of G.S.blds.values()) { if (b.bp) continue; const d = G.BLD[b.t]; if (d.outheat && !G.roomAt(b.i)) C.outHeat.push({ i: b.i, v: d.outheat }); }
};

/* ───────────── 식물 생장(매시간) ───────────── */
G.growthRate = function (i) {
  const S = G.S, p = G.PLANT[S.plant[i]]; if (!p) return 0;
  const t = G.tileTemp(i);
  let tf = t < 0 ? 0 : t < 10 ? t / 10 : t > 38 ? 0 : t > 32 ? (38 - t) / 6 : 1;
  if (p.tree && !p.evergreen && G.season() === 3) tf *= 0.3;
  let fert = S.floor[i] ? 0 : G.TERRAIN[S.terrain[i]].fert;
  if (p.crop) { if (p.poorOk) fert = Math.max(fert, 0.85); }
  else if (p.tree || p.wild || p.decor) fert = Math.max(0.6, fert);
  return tf * fert / (p.grow * 24);
};
G.tickPlants = function () {
  const S = G.S, N = S.W * S.H; let frost = 0;
  for (let i = 0; i < N; i++) {
    const pk = S.plant[i]; if (!pk) continue;
    const p = G.PLANT[pk];
    if (p.crop && C.outT < -5 && !G.indoors(i)) {
      S.growth[i] -= 0.05; if (S.growth[i] <= 0.02) { S.plant[i] = 0; S.growth[i] = 0; frost++; G.tileChanged(i, false); }
      continue;
    }
    if (S.growth[i] < 1) {
      const g0 = S.growth[i]; S.growth[i] = Math.min(1, g0 + G.growthRate(i));
      if ((g0 < 1 && S.growth[i] >= 1) || Math.floor(g0 * 4) !== Math.floor(S.growth[i] * 4)) G.tileChanged(i, false);
    }
  }
  if (frost) G.msg(`서리로 작물 ${frost}포기가 얼어 죽었습니다.`, 'bad');
  // 야생 식물이 조금씩 다시 퍼진다
  if (C.outT > 4) for (let k = 0; k < 6; k++) {
    const i = Math.floor(G.rnd() * N);
    if (S.plant[i] || S.rock[i] || C.bld[i] || C.fbp[i] || S.zone[i] || S.floor[i] || S.items.has(i)) continue;
    const t = S.terrain[i]; if (t !== G.T.soil && t !== G.T.rich && t !== G.T.gravel) continue;
    if (G.tdist(i, S.start) < 14) { if (G.chance(0.5)) { S.plant[i] = G.PL.grass; S.growth[i] = 0.05; } continue; }
    const r = G.rnd(); S.plant[i] = r < 0.25 ? G.pick([G.PL.oak, G.PL.pine, G.PL.birch]) : r < 0.32 ? G.PL.berry : r < 0.36 ? G.PL.herbw : G.PL.grass;
    S.growth[i] = 0.05; G.tileChanged(i, false);
  }
};
G.plantName = i => { const p = G.PLANT[G.S.plant[i]]; return p ? p.name : ''; };
G.harvestable = function (i) {
  const p = G.PLANT[G.S.plant[i]]; if (!p) return false;
  if (p.crop || p.harvest) return G.S.growth[i] >= 0.999;
  return false;
};

/* ───────────── 물건 상함(매시간) ───────────── */
G.tickRot = function () {
  const S = G.S; const gone = {};
  for (const [i, it] of S.items) {
    const d = G.ITEM[it.t]; if (!d.rot) continue;
    const t = G.tileTemp(i); if (t < 0) continue;
    it.rot = (it.rot || 0) + 1 / (d.rot * 24) * (t < 10 ? 0.4 : 1);
    if (it.rot >= 1) { S.items.delete(i); gone[G.itemName(it)] = (gone[G.itemName(it)] || 0) + it.n; G.tileChanged(i, false); }
  }
  const names = Object.keys(gone);
  if (names.length) G.msg(names.map(n => `${n} ${gone[n]}`).join(', ') + ' — 썩어서 버렸습니다.', 'bad');
};

/* ───────────── 재산 ───────────── */
G.wealth = function () {
  const S = G.S; let w = 0;
  for (const it of S.items.values()) w += G.itemVal(it);
  for (const b of S.blds.values()) { if (b.bp) continue; const d = G.BLD[b.t]; for (const k in d.cost) w += d.cost[k] * (G.ITEM[k].val || 1); }
  for (const p of S.pawns) if (p.fac === 'col' && !p.dead) {
    w += 300; if (p.weapon) w += G.ITEM[p.weapon].val; if (p.armor) w += G.ITEM[p.armor].val;
  }
  let f = 0; for (let i = 0; i < S.floor.length; i++) if (S.floor[i]) f++;
  return w + f * 4;
};

/* ───────────── 캐시 재구성·저장 ───────────── */
G.rebuildCaches = function () {
  const S = G.S, N = S.W * S.H;
  C.bld = new Int32Array(N); C.fbp = new Int32Array(N);
  for (const b of S.blds.values()) { if (G.BLD[b.t].layer === 'floor') C.fbp[b.i] = b.id; else C.bld[b.i] = b.id; }
  C.compDirty = true; C.roomDirty = true; C.zoneDirty = true; C.rooms = null; C.roomOf = null;
  G.updateComp(); G.updateRooms(); G.updateOutHeat();
};
G.serialize = function () {
  const S = G.S; const o = {};
  for (const k in S) {
    const v = S[k];
    if (v instanceof Uint8Array || v instanceof Uint16Array || v instanceof Float32Array) o[k] = { $ta: v.constructor.name, d: G.enc(v) };
    else if (v instanceof Map) o[k] = { $map: [...v.entries()] };
    else o[k] = v;
  }
  return JSON.stringify(o, (key, val) => (key === 'path' ? undefined : val));
};
G.deserialize = function (str) {
  const o = JSON.parse(str); const S = {};
  const T = { Uint8Array, Uint16Array, Float32Array };
  for (const k in o) {
    const v = o[k];
    if (v && v.$ta) S[k] = G.dec(v.d, T[v.$ta]);
    else if (v && v.$map) S[k] = new Map(v.$map);
    else S[k] = v;
  }
  for (const p of S.pawns) { p.path = null; }
  G.S = S; G.rebuildCaches();
  return S;
};
})();
