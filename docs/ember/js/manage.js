/* 변경의 불씨 — 관리: 24시간 일과표, 허용 구역, 비축소 우선순위·품목 필터, 작업 지시 조건(기술·담당자), 약물 정책·소지품 */
(function () {
'use strict';
const G = globalThis.G, C = G.C;

/* ───────────── 1. 일과표 ───────────── */
// p.sched[시] = 'a'(아무거나) 'w'(일) 'j'(여가) 's'(잠)
G.SLOT = { a: '아무거나', w: '일', j: '여가', s: '잠' };
G.defaultSched = p => Array.from({ length: 24 }, (_, h) => G.trait(p, 'nightowl') ? (h >= 10 && h < 18 ? 's' : 'a') : (h >= 22 || h < 6 ? 's' : 'a'));
const slot = p => (p.sched || (p.sched = G.defaultSched(p)))[Math.floor(G.hour())];
G.slotOf = slot;
G.sleepWindow = p => p.fac === 'col' ? slot(p) === 's' : (G.trait(p, 'nightowl') ? G.hour() >= 10 && G.hour() < 18 : G.hour() >= 22 || G.hour() < 6);
G.THINK_MOD.push(function (p, tries, F) {
  if (p.fac !== 'col') return;
  const s = slot(p), joy = G.jobJoy2 || F.joy, isJoy = f => f === joy || f === F.joy;
  if (s === 'w' && p.joy >= 0.12) for (let k = tries.length - 1; k >= 0; k--) if (isJoy(tries[k])) tries.splice(k, 1);
  if (s === 'j' && p.joy < 0.97) { const w = tries.indexOf(F.work); for (let k = tries.length - 1; k >= 0; k--) if (isJoy(tries[k])) tries.splice(k, 1); tries.splice(w >= 0 ? tries.indexOf(F.work) : tries.length, 0, joy); }
});
// 여가 시간이 되면 하던 일을 내려놓는다
G.TICK_HOOKS.push(function () {
  const S = G.S; if (S.tick % 60) return;
  for (const p of G.colonists()) if (p.job && p.job.work && !p.carry && !p.mental && slot(p) === 'j' && p.joy < 0.9) G.endJob(p);
});

/* ───────────── 2. 허용 구역 ───────────── */
// S.areas = [{ id: 1..8, name, col }], S.areaMap 비트, p.area = 0(제한 없음) | -1(집 구역) | id
G.AREA_COLS = ['#5ab0ff', '#ffb04a', '#8ae07a', '#e07ad8', '#e0e05a', '#5ae0d0', '#ff6a5a', '#b08aff'];
G.inArea = function (p, i) {
  const a = p && p.area; if (!a) return true; const S = G.S;
  if (a === -1) return !!(S.home && S.home[i]);
  return !!(S.areaMap && (S.areaMap[i] & (1 << (a - 1))));
};
G.addArea = function () {
  const S = G.S; const used = new Set(S.areas.map(a => a.id));
  for (let id = 1; id <= 8; id++) if (!used.has(id)) { const a = { id, name: '구역 ' + id, col: G.AREA_COLS[id - 1] }; S.areas.push(a); return a; }
  return null;
};
G.delArea = function (id) {
  const S = G.S, m = ~(1 << (id - 1)) & 255; S.areas = S.areas.filter(a => a.id !== id);
  for (let i = 0; i < S.areaMap.length; i++) S.areaMap[i] &= m;
  for (const p of S.pawns) if (p.area === id) p.area = 0;
};
const _think = G.think;
G.think = function (p) { C.areaP = p.fac === 'col' && p.area ? p : null; try { _think(p); } finally { C.areaP = null; } };
const _reach = G.reachable;
G.reachable = function (from, to, adj) { if (C.areaP && !G.inArea(C.areaP, to)) return false; return _reach(from, to, adj); };
// 구역 밖에 있으면 가장 가까운 구역 칸으로 돌아간다
G.THINK_MOD.push(function (p, tries) {
  if (!p.area || G.inArea(p, G.ptile(p))) return;
  tries.unshift(pp => {
    const S = G.S, W = S.W, x0 = Math.round(pp.x), y0 = Math.round(pp.y);
    for (let r = 1; r < 60; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = x0 + dx, y = y0 + dy; if (!G.inb(x, y)) continue; const i = x + y * W;
      if (G.inArea(pp, i) && G.standable(i) && _reach(G.ptile(pp), i)) return { type: 'wander', to: i, label: '허용 구역으로 돌아가는 중' };
    }
    return null;
  });
});

/* ───────────── 3. 비축소 우선순위·품목 필터 ───────────── */
G.STOCK_PRI = ['낮음', '보통', '중요', '최우선'];
const zAccepts = (z, it) => z.type === 'stock' && z.filter[G.ITEM[it.t].cat] && !(z.deny && z.deny[it.t]);
G.stockAccepts = function (i, it) { const z = G.zoneAt(i); return !!(z && zAccepts(z, it)); };
G.findStore = function (p, it, from, minPri) {
  const S = G.S, W = S.W, fx = from % W, fy = (from / W) | 0, pt = G.ptile(p);
  let best = -1, bd = 1e9, bp = -1;
  const zs = [...S.zones.values()].filter(z => zAccepts(z, it) && (z.pri || 0) > (minPri == null ? -1 : minPri)).sort((a, b) => (b.pri || 0) - (a.pri || 0));
  for (const z of zs) {
    if (best >= 0 && (z.pri || 0) < bp) break; // 더 높은 우선순위에서 자리를 찾았다
    for (const i of G.zoneCells(z.id)) {
      if (i === from) continue;
      if (G.spaceFor(i, it.t) <= 0) continue;
      const cur = S.items.get(i);
      const d = Math.hypot(i % W - fx, ((i / W) | 0) - fy) - (cur ? 4 : 0);
      if (d >= bd || G.isRes('cell:' + i, p) || !G.reachable(pt, i, false)) continue;
      best = i; bd = d; bp = z.pri || 0;
    }
  }
  return best < 0 ? null : best;
};
// 낮은 비축소에 있는 물건을 더 높은 비축소로 옮긴다
const _haul = G.GIVERS.haul;
G.GIVERS.haul = function (p) {
  const j = _haul(p); if (j) return j;
  const S = G.S, W = S.W, from = G.ptile(p);
  const pris = new Set([...S.zones.values()].filter(z => z.type === 'stock').map(z => z.pri || 0)); if (pris.size < 2) return null;
  const top = Math.max(...pris), cands = [];
  for (const [i, it] of S.items) {
    if (it.forb) continue; const z = G.zoneAt(i); if (!z || z.type !== 'stock' || (z.pri || 0) >= top) continue;
    if (G.isRes('item:' + i, p)) continue;
    cands.push([i, it, z.pri || 0, Math.hypot(i % W - p.x, ((i / W) | 0) - p.y)]);
  }
  cands.sort((a, b) => a[3] - b[3]);
  let n = 0;
  for (const [i, it, pr] of cands) {
    if (++n > 12) break;
    if (!G.reachable(from, i)) continue;
    const dest = G.findStore(p, it, i, pr); if (dest == null) continue;
    return { type: 'haul', from: i, to: dest, t: it.t, key: 'item:' + i, res: ['item:' + i, 'cell:' + dest] };
  }
  return null;
};

/* ───────────── 4. 작업 지시 조건 ───────────── */
// bill.sk = 최소 기술, bill.who = 맡을 사람 id
const _billOk = G.billOk;
G.billOk = function (p, bill, r) {
  if (_billOk && !_billOk(p, bill, r)) return false;
  if (bill.who && bill.who !== p.id) return false;
  if (bill.sk && r.skill && G.lv(p, r.skill) < bill.sk) return false;
  return true;
};

/* ───────────── 5. 약물 정책·소지품 ───────────── */
G.DRUG_KEYS = ['ale', 'wine', 'pipeweed', 'ragedraught'];
function defPols() {
  return [
    { id: 1, name: '자유롭게', r: { ale: { joy: 1 }, wine: { joy: 1 }, pipeweed: { joy: 1 }, ragedraught: { combat: 1 } } },
    { id: 2, name: '적당히', r: { ale: { joy: 1 }, wine: { joy: 1 }, pipeweed: {}, ragedraught: {} } },
    { id: 3, name: '금지', r: { ale: {}, wine: {}, pipeweed: {}, ragedraught: {} } },
  ];
}
G.polOf = p => { const S = G.S; return S.dpols.find(x => x.id === p.dpol) || S.dpols.find(x => x.id === 2) || S.dpols[0]; };
G.drugPolicy = function (p, k, why) {
  if (why === 'addict') return true;
  const r = G.polOf(p).r[k] || {};
  return why === 'joy' ? !!r.joy : why === 'combat' ? !!r.combat : false;
};
// 전투 약은 몸에 지니고 다니다가 징집될 때 마신다
G.THINK_MOD.push(function (p, tries) {
  if (p.fac !== 'col') return;
  for (const k of G.DRUG_KEYS) {
    if (!G.drugPolicy(p, k, 'combat') || ((p.inv || {})[k] || 0) >= 1) continue;
    tries.splice(Math.max(0, tries.length - 1), 0, pp => { const i = G.findItem(pp, (it, ii) => it.t === k && !G.isRes('item:' + ii, pp), 80); return i != null ? { type: 'pickinv', i, t: k, res: ['item:' + i], label: '챙기기: ' + G.ITEM[k].name } : null; });
  }
});
G.JOBS.pickinv = function (p, j) {
  const S = G.S, it = S.items.get(j.i); if (!it || it.t !== j.t) return false;
  const r = G.goTo(p, j.i); if (r === -1) return false; if (r !== 1) return;
  const got = G.takeItem(j.i, 1); if (!got) return false;
  (p.inv || (p.inv = {}))[j.t] = (p.inv[j.t] || 0) + 1; return true;
};
const enemiesNear = () => G.S.pawns.some(o => !o.dead && !o.down && o.fac === 'enemy' && !o.dormant);
const _draft = G.setDraft;
G.setDraft = function (p, on) {
  _draft(p, on);
  if (!on || !p.drafted || !p.inv || !enemiesNear()) return;
  for (const k of G.DRUG_KEYS) if (p.inv[k] > 0 && G.drugPolicy(p, k, 'combat') && G.DRUG[k].rage && !(p.drug && p.drug.rage > 0.3)) {
    p.inv[k]--; G.useDrug(p, k); G.msg(`${p.name.split(' ')[0]}이(가) ${G.ITEM[k].name}을(를) 들이켰습니다.`, 'warn', G.ptile(p));
  }
};
const _kill = G.kill;
G.kill = function (p, src, why) {
  const inv = !p.dead && p.inv, i = G.ptile(p);
  _kill(p, src, why);
  if (p.dead && inv) { for (const k in inv) if (inv[k] > 0) G.dropItem(i, k, inv[k]); p.inv = {}; }
};

/* ───────────── 6. 새 게임·불러오기 ───────────── */
function initManage(S) {
  if (!S.areas) S.areas = [];
  if (!S.areaMap || S.areaMap.length !== S.W * S.H) S.areaMap = new Uint8Array(S.W * S.H);
  if (!S.dpols) S.dpols = defPols();
  for (const z of S.zones.values()) if (z.type === 'stock') { if (z.pri == null) z.pri = 1; if (!z.deny) z.deny = {}; }
  for (const p of S.pawns) if (p.fac === 'col' && !p.dead) { if (!p.sched) p.sched = G.defaultSched(p); if (p.area == null) p.area = 0; if (!p.dpol) p.dpol = 2; if (!p.inv) p.inv = {}; }
}
const _newZone = G.newZone;
G.newZone = function (type) { const z = _newZone(type); if (type === 'stock') { if (z.pri == null) z.pri = 1; z.deny = {}; } return z; };
const _recruit = G.recruit;
G.recruit = function (p) { _recruit(p); p.sched = G.defaultSched(p); p.area = 0; p.dpol = 2; p.inv = {}; };
G.HOUR_HOOKS.push(() => { for (const p of G.colonists()) if (!p.sched) { p.sched = G.defaultSched(p); p.dpol = p.dpol || 2; p.inv = p.inv || {}; p.area = p.area || 0; } });
const _newGame = G.newGame;
G.newGame = function (o) { _newGame(o); initManage(G.S); };
const _migrate = G.migrate;
G.migrate = function (S) { _migrate(S); G.S = S; initManage(S); };
})();
