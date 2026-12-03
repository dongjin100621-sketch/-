/* 변경의 불씨 — 원정대: 행성 위 이동, 정착지 방문(교역·선물·용병·의뢰), 임무 지역(야영지·유적·굴·수레·구출·성소), 정착지 공격(추상 전투)
   S.cars = [{ id, name, pawns:[지도를 떠난 폰], items:{k:n}, v:[x,y,z], at(행성 칸), dest:{k:'setl'|'site'|'home', t, sid}, state:'form'|'go'|'at', hunger, formUntil, log }]
   S.sites = [{ id, k, t, until, pts, f?, pid? }], S.setlInfo = { [칸]: { stock, gold, next, hireT, askT } }
   원정 중인 폰은 S.pawns에서 빠져 있다(지도 위 계산에 끼지 않음). 돌아오면 지도 가장자리에 다시 나타난다. */
(function () {
'use strict';
const G = globalThis.G, J = G.JOBS;
const first = n => String(n || '').split(' ')[0];

/* ───────────── 자료 ───────────── */
G.CARRY = { horse: 120, camel: 110, aurochs: 100, reindeer: 70, goat: 25, wildsheep: 20 };
const HUMAN_CARRY = 45;
G.itemWt = function (k) {
  const I = G.ITEM[k] || {};
  if (k === 'gold') return 0.01; if (k === 'silver') return 0.04; if (k === 'mana') return 0.1;
  if (I.cat === 'weapon' || I.cat === 'apparel') return 2; if (I.cat === 'food') return I.meal ? 0.35 : 0.5;
  if (I.cat === 'med') return 0.2; return 0.5;
};
const BIOME_SPD = { temperate: 1, boreal: 0.85, tundra: 0.75, icesheet: 0.4, desert: 0.8, arid: 0.9, jungle: 0.6, swamp: 0.55, ocean: 0.45 };
const HILL_SPD = [1, 0.85, 0.62, 0.38];
const DEF = { goblins: 130, bandits: 170, orcs: 280, dwarves: 320, elves: 250, kingdom: 650 };
G.SITE_T = {
  camp: { name: '산적 야영지', icon: '△', foe: '산적 떼', pts: [110, 240], days: 12, desc: '산적들이 약탈품을 쌓아 둔 야영지. 쓸어버리면 금화와 무기를 얻는다.' },
  ruin: { name: '잊힌 유적', icon: '⚜', foe: '유적의 수호자', pts: [160, 330], days: 15, desc: '옛 마법사의 무너진 탑. 수호자를 물리치면 주문서·마력 결정·은을 얻는다.' },
  den: { name: '괴수의 굴', icon: '♉', foe: '굴의 괴수들', pts: [130, 290], days: 12, desc: '거대한 짐승들의 굴. 가죽·비늘과 굴 속 뼈 무더기의 보물.' },
  cache: { name: '버려진 수레', icon: '⊞', foe: null, days: 7, desc: '길가에 버려진 짐수레. 서두르면 실린 물건을 거둘 수 있다.' },
  rescue: { name: '붙잡힌 사람', icon: '⚯', foe: '납치범', pts: [90, 210], days: 10, desc: '누군가 붙잡혀 있다. 구해 내면 합류한다.' },
  shrine: { name: '옛 성소', icon: '✧', foe: null, days: 14, desc: '이끼 낀 고대의 성소. 순례하면 신앙의 힘과 마력 결정을 얻는다.' },
};

/* ───────────── 상태·도우미 ───────────── */
const st = () => { const S = G.S; if (!S.cars) S.cars = []; if (!S.sites) S.sites = []; if (!S.setlInfo) S.setlInfo = {}; return S; };
G.planetOn = () => !!(G.S && G.S.planet && G.S.planet.site != null);
const PL = () => G.genPlanet(G.S.planet.seed, G.S.planet.n, G.S.planet);
const vecOf = (pl, i) => [pl.x[i], pl.y[i], pl.z[i]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const angV = (a, b) => Math.acos(G.clamp(dot(a, b), -1, 1));
function nearestTile(pl, v) { let best = 0, bd = -2; for (let i = 0; i < pl.n; i++) { const d = pl.x[i] * v[0] + pl.y[i] * v[1] + pl.z[i] * v[2]; if (d > bd) { bd = d; best = i; } } return best; }
function slerp(a, b, t) {
  const om = angV(a, b); if (om < 1e-6) return b.slice();
  const s = Math.sin(om), k1 = Math.sin((1 - t) * om) / s, k2 = Math.sin(t * om) / s;
  const v = [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2], l = Math.hypot(...v); return v.map(c => c / l);
}
G.tileTravelMul = function (pl, i) {
  const b = G.tileBiome(pl, i); let m = (BIOME_SPD[b] || 0.8) * (G.BIOMES[b].ocean ? 1 : HILL_SPD[pl.hill[i]] || 1);
  if (pl.river[i]) m *= 0.9;
  // 한겨울(그 칸의 계절 기온이 영하)에는 눈길
  const t = pl.temp[i] + pl.amp[i] * Math.cos(2 * Math.PI * (G.yearPos() - 0.375)); if (t < 0) m *= 0.75;
  return m;
};
G.carHumans = car => car.pawns.filter(p => G.KINDS[p.kind].humanoid && !p.dead);
G.carPets = car => car.pawns.filter(p => !G.KINDS[p.kind].humanoid && !p.dead);
G.carCap = car => car.pawns.reduce((s, p) => s + (G.KINDS[p.kind].humanoid ? HUMAN_CARRY : (G.CARRY[p.kind] || G.KINDS[p.kind].carry || 0)), 0);
G.carLoad = car => Object.entries(car.items).reduce((s, [k, n]) => s + G.itemWt(k) * n, 0);
G.carSpeed = function (car) { // 하루에 걷는 칸 수(지형 무시)
  const cap = G.carCap(car), load = G.carLoad(car);
  let v = 12 * (load > cap ? Math.max(0.3, cap / load) : 1);
  if (G.carHumans(car).some(p => injFrac(p) > 0.35)) v *= 0.8;
  return v;
};
G.carFood = car => Object.entries(car.items).reduce((s, [k, n]) => s + ((G.ITEM[k] && G.ITEM[k].cat === 'food' && G.ITEM[k].nut) ? G.ITEM[k].nut * n : 0), 0);
G.carFoodDays = car => { const h = G.carHumans(car).length; return h ? G.carFood(car) / (h * 1.6) : 99; };
G.carDist = (a, b) => { const pl = PL(); return angV(Array.isArray(a) ? a : vecOf(pl, a), vecOf(pl, b)) / pl.spacing; }; // 칸 수
G.carEtaDays = function (car, t) { return G.carDist(car.v || car.at, t) / (G.carSpeed(car) * 0.82) * 24 / 16; };
G.etaFromHome = (t, speed) => G.carDist(G.S.planet.site, t) / ((speed || 12) * 0.82) * 24 / 16;
const injFrac = p => p.inj.reduce((s, j) => s + (j.perm ? 0 : j.d), 0) / G.maxHP(p);
G.setlAt = t => (G.S.setl || []).find(s => s.t === t) || null;
G.siteOf = id => (G.S.sites || []).find(s => s.id === id) || null;
G.destName = function (d) {
  if (!d) return '-'; if (d.k === 'home') return G.S.name || '고향';
  if (d.k === 'setl') { const s = G.setlAt(d.t); return s ? s.name : '사라진 정착지'; }
  const s = G.siteOf(d.sid); return s ? G.SITE_T[s.k].name : '사라진 임무 지역';
};
function carLog(car, t) { car.log.push(`${G.day()}일: ${t}`); if (car.log.length > 30) car.log.shift(); }

/* ───────────── 원정대 꾸리기 ───────────── */
G.carFormBlock = function (pids, items, dest) {
  const S = st(); if (!G.planetOn()) return '행성이 없는 판입니다';
  const ps = pids.map(G.pawn).filter(Boolean), hum = ps.filter(p => p.fac === 'col');
  if (!hum.length) return '정착민을 한 명 이상 골라야 합니다';
  for (const p of ps) { if (p.down) return `${first(p.name)}: 쓰러져 있음`; if (p.mental) return `${first(p.name)}: 정신 붕괴 중`; if (p.carF) return `${first(p.name)}: 이미 원정대에 속함`; }
  if (!dest) return '목적지를 골라야 합니다';
  if (dest.k === 'setl' && !G.setlAt(dest.t)) return '정착지가 없습니다';
  if (dest.k === 'site' && !G.siteOf(dest.sid)) return '임무 지역이 사라졌습니다';
  const stock = G.colonyStock(); for (const k in items) if ((stock[k] || 0) < items[k]) return `${G.ITEM[k].name}이(가) 모자랍니다`;
  return '';
};
G.formCaravan = function (pids, items, dest) {
  const why = G.carFormBlock(pids, items, dest); if (why) return why;
  const S = st(), pl = PL(), ps = pids.map(G.pawn).filter(Boolean);
  const its = {}; for (const k in items) if (items[k] > 0) { G.removeItems(k, items[k]); its[k] = items[k]; }
  const lead = ps.find(p => p.fac === 'col');
  const car = { id: S.nextId++, name: `${first(lead.name)}의 원정대`, pawns: [], pids: ps.map(p => p.id), items: its, v: vecOf(pl, S.planet.site), at: S.planet.site, dest, state: 'form', hunger: 0, formUntil: S.tick + G.TPH * 4, log: [], t0: S.tick };
  S.cars.push(car);
  for (const p of ps) { p.carF = car.id; if (p.job) G.endJob(p); p.thinkAt = 0; p.drafted = false; }
  carLog(car, `${G.destName(dest)}(으)로 떠날 채비`);
  G.msg(`${car.name}이(가) 채비를 마치고 마을 가장자리로 모입니다.`, 'info');
  return '';
};
// 가장자리까지 걸어간다
function edgeTile(p) {
  const S = G.S, W = S.W, H = S.H, x = Math.round(p.x), y = Math.round(p.y), from = G.ptile(p);
  const cands = [[0, y], [W - 1, y], [x, 0], [x, H - 1]].sort((a, b) => Math.min(a[0], W - 1 - a[0], a[1], H - 1 - a[1]) - Math.min(b[0], W - 1 - b[0], b[1], H - 1 - b[1]) || (Math.abs(a[0] - x) + Math.abs(a[1] - y)) - (Math.abs(b[0] - x) + Math.abs(b[1] - y)));
  for (const [cx, cy] of cands) for (let r = 0; r < 25; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
    const tx = G.clamp(cx + dx, 0, W - 1), ty = G.clamp(cy + dy, 0, H - 1), i = tx + ty * W;
    if (G.standable(i) && G.reachable(from, i)) return i;
  }
  return null;
}
function jobCarLeave(p) {
  if (!p.carF) return null; const i = edgeTile(p);
  return i == null ? { type: 'carleave', to: null, label: '원정 채비' } : { type: 'carleave', to: i, label: '원정을 떠나는 중' };
}
J.carleave = function (p, j) {
  const car = (G.S.cars || []).find(c => c.id === p.carF); if (!car) { delete p.carF; return true; }
  if (j.to == null) { depart(p, car); return true; }
  const r = G.goTo(p, j.to); if (r === -1) { depart(p, car); return true; }
  if (r === 1) { depart(p, car); return true; }
};
G.THINK_MOD.push(function (p, tries) { if (p.carF && !p.down && !p.mental) tries.unshift(jobCarLeave); });
function depart(p, car) {
  const S = G.S; const k = S.pawns.indexOf(p); if (k < 0) return;
  if (p.job) G.endJob(p); G.dropCarry(p); G.unreserve(p);
  p.path = null; p.job = null; delete p.carF; p.drafted = false;
  S.pawns.splice(k, 1); car.pawns.push(p);
}
// 동물은 사람을 따라 한꺼번에 떠난다. 채비 시간이 지나면 남은 사람도 떠난다
G.TICK_HOOKS.push(function () {
  const S = G.S; if (!S.cars || !S.cars.length || S.tick % 30) return;
  for (const car of S.cars) if (car.state === 'form') {
    const left = car.pids.map(id => S.pawns.find(p => p.id === id && !p.dead)).filter(Boolean);
    const humansLeft = left.filter(p => G.KINDS[p.kind].humanoid && p.carF === car.id);
    if (!humansLeft.length || S.tick >= car.formUntil) {
      for (const p of left) if (p.carF === car.id && !p.down) depart(p, car);
      for (const p of left) if (p.carF === car.id && p.down) delete p.carF; // 쓰러진 사람은 남는다
      if (!G.carHumans(car).length) { returnHome(car, true); continue; }
      car.state = 'go'; carLog(car, '마을을 떠남');
      G.letter({ title: '원정대 출발', kind: 'info', text: `${car.name}(${G.carHumans(car).map(p => first(p.name)).join(', ')})이(가) ${G.destName(car.dest)}(으)로 떠났습니다.\n예상 ${G.carEtaDays(car, destTile(car)).toFixed(1)}일 · 식량 ${G.carFoodDays(car).toFixed(1)}일분.\n♞ 원정 창에서 진행을 볼 수 있습니다.` });
    }
  }
});
const destTile = car => car.dest.k === 'home' ? G.S.planet.site : car.dest.k === 'setl' ? car.dest.t : (G.siteOf(car.dest.sid) || { t: car.at }).t;

/* ───────────── 이동·식량·길 위의 사건 ───────────── */
G.HOUR_HOOKS.push(function () {
  const S = G.S; if (!S.cars || !S.cars.length || !G.planetOn()) return;
  const pl = PL(), h = Math.floor(G.hour());
  for (const car of S.cars.slice()) {
    if (car.state === 'form') continue;
    if (!G.carHumans(car).length) { endCar(car); continue; }
    eat(car);
    if (car.state !== 'go') { if (car.state === 'at' && G.headless && S.tick > (car.atUntil || 0)) G.carSend(car, { k: 'home' }); continue; }
    if (h < 6 || h >= 22) continue; // 밤에는 쉰다
    const tgt = destTile(car), tv = vecOf(pl, tgt), rem = angV(car.v, tv);
    const step = G.carSpeed(car) / 16 * pl.spacing * G.tileTravelMul(pl, car.at);
    if (rem <= step) { car.v = tv; car.at = tgt; arrive(car); continue; }
    car.v = slerp(car.v, tv, step / rem); car.at = nearestTile(pl, car.v);
    roadEvent(car);
  }
});
function eat(car) {
  const need = G.carHumans(car).length * 1.6 / 24;
  if (car.state === 'at' && car.dest.k === 'setl') { const s = G.setlAt(car.dest.t), f = s && G.fac(s.f); if (f && G.facRel(f) !== 'hostile') return; } // 손님 대접
  // 들풀·사냥으로 조금 채운다(겨울·사막·빙원 제외)
  const pl = PL(), b = G.tileBiome(pl, car.at), t = pl.temp[car.at] + pl.amp[car.at] * Math.cos(2 * Math.PI * (G.yearPos() - 0.375));
  let forage = 0; if (t > 3 && !['desert', 'icesheet', 'ocean'].includes(b)) forage = G.carHumans(car).reduce((s, p) => s + 0.012 + G.lv(p, 'plants') * 0.0025 + G.lv(p, 'shoot') * 0.0015, 0);
  let left = Math.max(0, need - forage);
  const foods = Object.keys(car.items).filter(k => G.ITEM[k].cat === 'food' && G.ITEM[k].nut).sort((a, b) => (G.ITEM[b].meal ? 1 : 0) - (G.ITEM[a].meal ? 1 : 0) || (G.ITEM[a].rot || 999) - (G.ITEM[b].rot || 999));
  car.nutBank = car.nutBank || 0;
  if (car.nutBank >= left) { car.nutBank -= left; left = 0; }
  else { left -= car.nutBank; car.nutBank = 0; }
  for (const k of foods) { while (left > 0 && car.items[k] > 0) { car.items[k]--; car.nutBank += G.ITEM[k].nut; const u = Math.min(left, car.nutBank); left -= u; car.nutBank -= u; } if (!car.items[k]) delete car.items[k]; if (left <= 0) break; }
  if (left > 1e-6) { car.hunger += left / need; if (!car.hungryMsg) { car.hungryMsg = true; G.letter({ title: '원정대 식량 바닥', kind: 'bad', danger: true, text: `${car.name}의 식량이 떨어졌습니다! 굶주리며 걷고 있습니다.\n정착지에서 식량을 사거나 서둘러 돌아오세요. 엿새 넘게 굶으면 죽는 사람이 나옵니다.` }); } }
  else { car.hunger = Math.max(0, car.hunger - 0.5); car.hungryMsg = false; }
  // 오래 굶으면 쓰러지고 끝내 죽는다
  if (car.hunger > 24 * 6) for (const p of G.carHumans(car)) if (G.chance(0.02)) carDeath(car, p, '굶주림');
}
function roadEvent(car) {
  const S = G.S; if (G.day() < 4) return;
  const r = G.rnd();
  if (r < 0.004) { // 매복
    const hos = S.facs.filter(f => G.facRel(f) === 'hostile');
    const f = hos.length && G.chance(0.7) ? G.pick(hos) : null;
    const C = car.pawns.reduce((s, p) => s + G.pawnPts(p), 0);
    const pts = Math.round(G.clamp(C * G.rf(0.45, 1.05), 30, Math.max(40, G.threatPoints() * 0.6)));
    const foe = f ? f.name + ' 매복조' : G.pick(['굶주린 늑대 떼', '길목의 산적', '떠도는 트롤']);
    const res = G.carBattle(car, pts, foe);
    G.letter({ title: '원정대 매복', kind: res.win ? 'warn' : 'bad', danger: !res.win, text: `${car.name}이(가) 길에서 ${foe}에게 습격당했습니다.\n\n${res.text}` });
    if (res.win && f) G.goodwill(f.id, -2, null);
    if (res.win) { const loot = lootFor('camp', pts * 0.5); addItems(car, loot); }
  } else if (r < 0.009) {
    const loot = lootFor('cache', G.ri(60, 160)); addItems(car, loot);
    carLog(car, '길가에서 물건을 주움: ' + itemsText(loot));
    G.msg(`${car.name}이(가) 길가에서 ${itemsText(loot)}을(를) 주웠습니다.`, 'good');
  }
}
function arrive(car) {
  const S = G.S, d = car.dest;
  if (d.k === 'home') { returnHome(car); return; }
  if (d.k === 'setl') {
    const s = G.setlAt(d.t); if (!s) { carLog(car, '정착지가 사라져 돌아섬'); G.carSend(car, { k: 'home' }); return; }
    const f = G.fac(s.f), rel = f ? G.facRel(f) : 'neutral';
    car.state = 'at'; car.atUntil = S.tick + G.DAY; carLog(car, `${s.name}에 도착`);
    G.letter({ title: '원정대 도착: ' + s.name, kind: 'info', text: rel === 'hostile' ? `${car.name}이(가) 적대 세력 ${f.name}의 ${s.name} 앞에 이르렀습니다.\n♞ 원정 창에서 공격하거나 돌아설 수 있습니다.` : `${car.name}이(가) ${f ? f.name + '의 ' : ''}${s.name}에 도착했습니다.\n♞ 원정 창에서 교역·선물·용병 고용·의뢰 묻기를 할 수 있습니다. 머무는 동안은 손님으로 대접받습니다.` });
    return;
  }
  const site = G.siteOf(d.sid); if (!site) { carLog(car, '임무 지역이 사라져 돌아섬'); G.carSend(car, { k: 'home' }); return; }
  resolveSite(car, site);
}

/* ───────────── 추상 전투 ───────────── */
G.pawnPts = function (p) {
  const K = G.KINDS[p.kind];
  if (!K.humanoid) return (K.guard || K.aggro >= 0.3 || p.trn) ? (K.pts || K.hp * 0.25) * Math.max(0, 1 - injFrac(p) * 1.4) : 0;
  const w = G.WEAPON[p.weapon || 'fists'] || G.WEAPON.fists, dps = w.dmg * 50 / w.cd, sk = G.lv(p, w.range ? 'shoot' : 'melee');
  let v = 50 * (dps / 10.5) * (0.55 + 0.05 * sk) * (1 + G.armorOf(p)) / 1.15;
  if (p.mag && p.mag.lv) v += p.mag.lv * 9 + (p.mag.mana || 0) / 120;
  if (p.sw && p.sw.st) v += p.sw.st * 14 + (p.sw.st >= 4 ? 40 : 0) + (p.sw.st >= 7 ? 90 : 0);
  if (G.traitVal) v *= G.traitVal(p, 'dmgTaken', 1) > 1 ? 0.9 : 1;
  return v * Math.max(0, 1 - injFrac(p) * 1.4);
};
const able = p => !p.dead && injFrac(p) < 0.6;
function hit(p, dmg) {
  const B = G.bodyOf(p), parts = Object.keys(B).filter(k => !B[k].in && !(p.miss && p.miss[k]) && !B[k].vital || k === 'torso');
  const part = G.wpick(parts, k => B[k].w || 1), dt = G.pick(G.KINDS[p.kind].humanoid ? ['cut', 'stab', 'blunt'] : ['bite', 'cut', 'blunt']);
  dmg = Math.max(1, Math.round(dmg * (1 - G.armorOf(p) * 0.6)));
  const cap = G.partHP(p, part) * 0.9, cur = p.inj.filter(j => j.part === part).reduce((s, j) => s + j.d, 0);
  dmg = Math.min(dmg, Math.max(0, cap - cur)); if (dmg <= 0) return 0;
  p.inj.push({ d: dmg, bl: G.KINDS[p.kind].noBleed ? 0 : dmg * 1.7e-6, tq: 0, part, dt, t0: G.S.tick, big: dmg >= G.partHP(p, part) * 0.4 ? 1 : 0 });
  if (p.inj.length > 14) { const a = p.inj.shift(); p.inj[0].d += a.d; }
  return dmg;
}
G.carBattle = function (car, pts, foe, opts) {
  opts = opts || {};
  const side = car.pawns.filter(p => !p.dead);
  const C0 = side.reduce((s, p) => s + G.pawnPts(p), 0); let E = pts; const E0 = pts;
  let rounds = 0, win = false;
  for (; rounds < 12; rounds++) {
    const C = side.filter(able).reduce((s, p) => s + G.pawnPts(p), 0);
    if (C <= C0 * 0.25 || C <= 0) break;
    E -= C * G.rf(0.14, 0.24);
    if (E <= E0 * 0.2) { win = true; break; }
    let dmg = E * G.rf(0.14, 0.24) * 2.5;
    for (let k = 0; k < 40 && dmg > 0; k++) { const tg = side.filter(able); if (!tg.length) break; const t = G.wpick(tg, p => G.KINDS[p.kind].humanoid ? 2 : 1); dmg -= Math.max(1, hit(t, Math.min(dmg, G.ri(6, 18)))); }
  }
  const dead = [], captured = [];
  for (const p of side) if (injFrac(p) >= 0.85 && G.chance(0.45)) dead.push(p);
  const nAble = side.filter(p => able(p) && !dead.includes(p)).length; // 성한 동료가 있으면 쓰러진 사람을 업고 물러난다
  if (!win) for (const p of side) if (!dead.includes(p) && !able(p) && G.KINDS[p.kind].humanoid && G.chance(nAble ? 0.15 : 0.6)) captured.push(p);
  for (const p of dead) carDeath(car, p, foe);
  for (const p of captured) captureOf(car, p, foe);
  tendCar(car);
  for (const p of G.carHumans(car)) { G.addMem(p, win ? 'car_won' : 'car_lost'); if (win) G.learn(p, G.WEAPON[p.weapon || 'fists'].range ? 'shoot' : 'melee', 80); }
  const hurtN = side.filter(p => !p.dead && injFrac(p) > 0.1).length;
  const text = `${win ? '승리' : '패배 — 물러났습니다'} (우리 전력 ${Math.round(C0)} : 적 ${Math.round(E0)}, ${rounds + 1}합)` +
    (hurtN ? `\n다친 사람 ${hurtN}` : '') + (dead.length ? `\n전사: ${dead.map(p => first(p.name || G.KINDS[p.kind].name)).join(', ')}` : '') + (captured.length ? `\n붙잡혀 감: ${captured.map(p => first(p.name)).join(', ')} — 구출 임무가 생겼습니다` : '');
  carLog(car, `${foe}와 싸움 — ${win ? '승리' : '패배'}`);
  return { win, dead, captured, text, rounds };
};
function tendCar(car) {
  const docs = G.carHumans(car).filter(able); if (!docs.length) return;
  const doc = docs.sort((a, b) => G.lv(b, 'doctor') - G.lv(a, 'doctor'))[0];
  for (const p of car.pawns) for (const j of p.inj) {
    if (j.tq || j.perm) continue;
    const med = ['potion', 'medicine', 'herbs'].find(k => car.items[k] > 0);
    const q = G.clamp(0.25 + G.lv(doc, 'doctor') * 0.05 + (med === 'medicine' ? 0.2 : med === 'potion' ? 0.3 : med === 'herbs' ? 0.08 : -0.1), 0.1, 0.95);
    if (med) { car.items[med]--; if (!car.items[med]) delete car.items[med]; }
    j.tq = q; j.bl = 0;
  }
}
function carDeath(car, p, why) {
  const S = G.S; if (p.dead) return;
  p.dead = true; car.pawns = car.pawns.filter(o => o !== p);
  if (p.fac === 'col') {
    S.stats.dead++; S.fallen.push({ name: p.name, day: G.day(), why: why + ' (원정 중)' });
    G.letter({ title: '원정 중 죽음', kind: 'bad', text: `${p.name}이(가) 원정 중에 숨졌습니다. (${why})\n동료들이 길가에 묻어 주었습니다.` });
    for (const o of G.colonists().concat(G.carHumans(car))) G.addMem(o, 'col_died');
  } else if (p.fac === 'pet') G.msg(`원정에 따라간 ${G.KINDS[p.kind].name}${p.pname ? ' ' + p.pname : ''}이(가) 죽었습니다.`, 'bad');
}
function captureOf(car, p, foe) {
  const S = st(); car.pawns = car.pawns.filter(o => o !== p);
  const pl = PL(), t = nearTile(pl, car.at, 0.08, 0.2);
  S.sites.push({ id: S.nextId++, k: 'rescue', t, until: S.tick + G.DAY * 15, pts: Math.round(G.rf(100, 220) * (1 + G.day() / 80)), captive: p, foe });
}
function nearTile(pl, from, a, b) {
  const v0 = vecOf(pl, from);
  for (let k = 0; k < 400; k++) { const i = G.ri(0, pl.n - 1); const d = angV(v0, vecOf(pl, i)); if (d >= a && d <= b && !G.BIOMES[G.tileBiome(pl, i)].ocean && !G.setlAt(i) && !(G.S.sites || []).some(s => s.t === i)) return i; }
  return from;
}

/* ───────────── 전리품 ───────────── */
function addItems(car, it) { for (const k in it) car.items[k] = (car.items[k] || 0) + it[k]; }
const itemsText = it => Object.entries(it).map(([k, n]) => `${G.ITEM[k].name} ${n}`).join(', ') || '없음';
function lootFor(k, budget) {
  const out = {}, add = (t, n) => { if (G.ITEM[t] && n > 0) out[t] = (out[t] || 0) + Math.round(n); };
  const pool = {
    camp: [['gold', 1, 0.5], ['iron', 3, 0.2], ['ration', 18, 0.15], [G.pick(['sword', 'axe', 'shortbow', 'mace', 'crossbow']), 0, 1], ['ale', 8, 0.1]],
    ruin: [['silver', 6, 0.35], ['mana', 20, 0.3], ['gold', 1, 0.2], ['tome', 0, 1], ['potion', 30, 0.1]],
    den: [['leather', 3, 0.35], ['gold', 1, 0.3], ['silver', 6, 0.15], ['scale', 12, 0.1], ['gfeather', 30, 0.05]],
    cache: [['ration', 18, 0.35], ['medicine', 18, 0.2], ['iron', 3, 0.2], ['gold', 1, 0.15], ['wool', 3, 0.1]],
    setl: [['gold', 1, 0.6], ['silver', 6, 0.2], ['iron', 3, 0.2]],
  }[k];
  for (const [t, v, w] of pool) { if (v === 0) { if (G.chance(0.6)) add(t, 1); continue; } add(t, budget * w / v); }
  return out;
}

/* ───────────── 임무 지역 ───────────── */
G.addSite = function (k, opt) {
  const S = st(); if (!G.planetOn()) return null; opt = opt || {};
  const pl = PL(), T = G.SITE_T[k], from = opt.near != null ? opt.near : S.planet.site;
  const t = nearTile(pl, from, opt.min != null ? opt.min : pl.spacing * 3, opt.max || Math.max(0.25, pl.spacing * 14));
  const s = { id: S.nextId++, k, t, until: S.tick + G.DAY * (T.days + G.ri(-2, 3)), pts: T.pts ? Math.round(G.rf(T.pts[0], T.pts[1]) * (1 + G.day() / 70)) : 0 };
  if (opt.f) { s.f = opt.f; s.gold = opt.gold; }
  S.sites.push(s); return s;
};
function resolveSite(car, site) {
  const S = G.S, T = G.SITE_T[site.k];
  S.sites = S.sites.filter(s => s !== site);
  let text = '', ok = true, loot = {};
  if (T.foe) {
    const res = G.carBattle(car, site.pts, site.foe || T.foe); ok = res.win; text = res.text;
    if (ok) loot = lootFor(site.k === 'rescue' ? 'camp' : site.k, site.pts * 1.6);
  } else if (site.k === 'cache') { loot = lootFor('cache', G.ri(120, 260)); text = '버려진 수레에서 쓸 만한 물건을 거두었습니다.'; }
  else if (site.k === 'shrine') {
    loot = { mana: G.ri(4, 10) }; text = '성소에서 기도를 올렸습니다.';
    if (S.faith) { G.faith().pts += 60; text += ' 신앙의 힘 +60.'; }
    for (const p of G.carHumans(car)) { G.addMem(p, 'pilgrimage'); if (p.dev != null) p.dev = Math.min(1, p.dev + 0.25); }
  }
  if (ok) {
    addItems(car, loot);
    if (site.k === 'rescue') {
      let p = site.captive;
      if (!p) { const c = G.rollColonist(); p = G.spawnPawn(c, G.edgeSpawn(true)); G.S.pawns.splice(G.S.pawns.indexOf(p), 1); p.armor = G.pick(['tunic', 'rags']); S.stats.joined++; G.addMem(p, 'rescued'); }
      p.inj.forEach(j => { j.tq = j.tq || 0.3; j.bl = 0; });
      car.pawns.push(p); text += `\n${p.name}을(를) 구해 냈습니다. 원정대와 함께 돌아갑니다.`;
    }
    if (site.f) { G.goodwill(site.f, 12, '의뢰 완수'); if (site.gold) addItems(car, { gold: site.gold }); text += `\n의뢰를 맡긴 ${(G.fac(site.f) || {}).name || '세력'}이(가) 고마워합니다${site.gold ? ` (보수 금화 ${site.gold})` : ''}.`; }
    if (Object.keys(loot).length) text += `\n얻은 것: ${itemsText(loot)}`;
  } else if (site.k === 'rescue' && site.captive) { S.sites.push(Object.assign(site, { until: Math.max(site.until, S.tick + G.DAY * 4) })); }
  carLog(car, `${T.name}: ${ok ? '성공' : '실패'}`);
  G.letter({ title: `${T.icon} ${T.name}`, kind: ok ? 'good' : 'bad', text: `${car.name}\n${text}\n\n원정대는 마을로 돌아갑니다.` });
  if (G.carHumans(car).length) G.carSend(car, { k: 'home' });
}
// 기한이 지난 임무 지역은 사라진다
G.HOUR_HOOKS.push(function () {
  const S = G.S; if (!S.sites || !S.sites.length) return;
  const gone = S.sites.filter(s => S.tick > s.until && !(S.cars || []).some(c => c.dest.sid === s.id));
  for (const s of gone) if (s.captive) G.letter({ title: '구출 실패', kind: 'bad', text: `${s.captive.name}을(를) 끝내 구하지 못했습니다. 어디론가 끌려갔습니다.` });
  if (gone.length) S.sites = S.sites.filter(s => !gone.includes(s));
});

/* ───────────── 정착지 ───────────── */
G.setlInfo = function (s) {
  const S = st(); let I = S.setlInfo[s.t];
  const f = G.fac(s.f), T = f ? G.FTYPES[f.type] : {};
  if (!I || S.tick >= I.next) {
    const stock = T.trader ? G.traderStock(T.trader) : {};
    if (T.perm) Object.assign(stock, { gold: 0 });
    I = S.setlInfo[s.t] = Object.assign(I || { hireT: 0, askT: 0 }, { stock, gold: T.trader ? G.ri(500, 1100) : 0, next: S.tick + G.DAY * 12 });
    delete I.stock.gold;
  }
  I.def = Math.round((DEF[f ? f.type : 'bandits'] || 200) * (1 + G.day() / 80) * (I.dmg ? 0.7 : 1));
  return I;
};
G.carHere = car => car.state === 'at' && car.dest.k === 'setl' ? G.setlAt(car.dest.t) : null;
G.carPrice = function (car, k, buy) {
  const tr = G.carHumans(car).sort((a, b) => G.lv(b, 'social') - G.lv(a, 'social'))[0], s = tr ? G.lv(tr, 'social') : 0, v = G.ITEM[k].val || 1;
  const set = G.carHere(car), f = set && G.fac(set.f), ally = f && G.facRel(f) === 'ally';
  return buy ? v * (1.45 - s * 0.014) * (ally ? 0.9 : 1) : v * (0.55 + s * 0.012) * (ally ? 1.08 : 1);
};
G.carDealValue = function (car, deal) { let g = 0; for (const k in deal) { const n = deal[k]; if (n > 0) g -= Math.ceil(G.carPrice(car, k, true) * n); else if (n < 0) g += Math.floor(G.carPrice(car, k, false) * -n); } return g; };
G.carTrade = function (car, deal) {
  const s = G.carHere(car); if (!s) return '정착지에 머물러 있지 않습니다';
  const f = G.fac(s.f); if (!f || G.facRel(f) === 'hostile' || !G.FTYPES[f.type].trader) return '이 정착지와는 교역할 수 없습니다';
  const I = G.setlInfo(s), net = G.carDealValue(car, deal);
  if (net < 0 && (car.items.gold || 0) < -net) return '금화가 모자랍니다';
  if (net > 0 && I.gold < net) return '정착지의 금화가 모자랍니다';
  for (const k in deal) { if (deal[k] < 0 && (car.items[k] || 0) < -deal[k]) return G.ITEM[k].name + '이(가) 모자랍니다'; if (deal[k] > 0 && (I.stock[k] || 0) < deal[k]) return '정착지에 ' + G.ITEM[k].name + '이(가) 모자랍니다'; }
  let v = 0;
  for (const k in deal) { const n = deal[k]; v += Math.abs(n) * (G.ITEM[k].val || 1); if (n > 0) { I.stock[k] -= n; if (!I.stock[k]) delete I.stock[k]; car.items[k] = (car.items[k] || 0) + n; } else if (n < 0) { car.items[k] += n; if (!car.items[k]) delete car.items[k]; I.stock[k] = (I.stock[k] || 0) - n; } }
  car.items.gold = (car.items.gold || 0) + net; I.gold -= net; if (!car.items.gold) delete car.items.gold;
  const g = Math.floor(v / 250); if (g > 0) G.goodwill(f.id, Math.min(5, g), '교역');
  for (const p of G.carHumans(car)) G.learn(p, 'social', 60);
  carLog(car, `${s.name}에서 교역 (${net >= 0 ? '+' : ''}${net} 금화)`);
  return '';
};
G.carGift = function (car, k, n) {
  const s = G.carHere(car); if (!s) return '정착지에 머물러 있지 않습니다';
  const f = G.fac(s.f); if (!f || G.FTYPES[f.type].perm) return '이 세력은 선물을 받지 않습니다';
  if ((car.items[k] || 0) < n) return '물건이 모자랍니다';
  car.items[k] -= n; if (!car.items[k]) delete car.items[k];
  const v = (G.ITEM[k].val || 1) * n, g = Math.max(1, Math.min(15, Math.round(v / 30)));
  G.goodwill(f.id, g, '원정대의 선물'); carLog(car, `${s.name}에 선물 (호의 +${g})`); return '';
};
G.HIRE_COST = 450;
G.carHireBlock = function (car) {
  const s = G.carHere(car); if (!s) return '정착지에 머물러 있지 않습니다';
  const f = G.fac(s.f); if (!f || G.FTYPES[f.type].perm || G.facRel(f) === 'hostile') return '용병을 구할 수 없는 곳';
  const I = G.setlInfo(s); if (G.S.tick < I.hireT) return `${G.durText(I.hireT - G.S.tick)} 뒤에 다시`;
  if ((car.items.gold || 0) < G.HIRE_COST) return `금화 ${G.HIRE_COST} 필요`;
  return '';
};
G.carHire = function (car) {
  const why = G.carHireBlock(car); if (why) return why;
  const S = G.S, s = G.carHere(car), f = G.fac(s.f), I = G.setlInfo(s);
  car.items.gold -= G.HIRE_COST; if (!car.items.gold) delete car.items.gold; I.hireT = S.tick + G.DAY * 10;
  const c = G.rollColonist(); const p = G.spawnPawn(c, G.edgeSpawn(true)); S.pawns.splice(S.pawns.indexOf(p), 1);
  p.weapon = G.pick(f.type === 'elves' ? ['longbow'] : f.type === 'dwarves' ? ['axe', 'mace', 'crossbow'] : ['sword', 'spear', 'shortbow']);
  p.armor = G.pick(['larmor', 'gambeson', 'chain']); for (const k of ['melee', 'shoot']) if (p.sk[k]) p.sk[k].lv = Math.max(p.sk[k].lv, G.ri(5, 9));
  car.pawns.push(p); S.stats.joined++;
  G.letter({ title: '용병 고용', kind: 'good', text: `${s.name}에서 ${p.name}(${p.age}세)을(를) 금화 ${G.HIRE_COST}에 고용했습니다. 원정대와 함께 마을로 갑니다.\n잘하는 일: ${G.topSkills(p)}` });
  carLog(car, `${s.name}에서 ${first(p.name)} 고용`); return '';
};
G.carAskBlock = function (car) {
  const s = G.carHere(car); if (!s) return '정착지에 머물러 있지 않습니다';
  const f = G.fac(s.f); if (!f || G.FTYPES[f.type].perm || G.facRel(f) === 'hostile') return '의뢰를 줄 사람이 없는 곳';
  const I = G.setlInfo(s); if (G.S.tick < I.askT) return `${G.durText(I.askT - G.S.tick)} 뒤에 다시`;
  if (G.S.sites.filter(x => x.f).length >= 3) return '맡은 의뢰가 너무 많음';
  return '';
};
G.carAsk = function (car) {
  const why = G.carAskBlock(car); if (why) return why;
  const S = G.S, s = G.carHere(car), f = G.fac(s.f), I = G.setlInfo(s); I.askT = S.tick + G.DAY * 5;
  const k = G.pick(['camp', 'camp', 'den', 'ruin']); const site = G.addSite(k, { near: s.t, min: PL().spacing * 2, max: PL().spacing * 9, f: f.id, gold: G.ri(150, 320) });
  if (!site) return '마땅한 곳이 없습니다';
  site.until = S.tick + G.DAY * 12;
  G.letter({ title: `의뢰: ${G.SITE_T[k].name}`, kind: 'info', text: `${f.name}의 ${s.name}에서 근처의 ${G.SITE_T[k].name}을(를) 치워 달라고 부탁했습니다.\n보수 금화 ${site.gold}, 호의 +12. 12일 안에.\n${G.SITE_T[k].desc}` });
  carLog(car, `${s.name}에서 의뢰를 받음`); return '';
};
G.carAttack = function (car) {
  const S = G.S, s = G.carHere(car); if (!s) return '정착지 앞에 있지 않습니다';
  const f = G.fac(s.f), I = G.setlInfo(s);
  if (f && G.facRel(f) !== 'hostile') G.goodwill(f.id, -80, '원정대의 기습');
  const res = G.carBattle(car, I.def, (f ? f.name : '') + ' 수비대');
  let text = res.text;
  if (res.win) {
    const loot = lootFor('setl', I.def * 2.2); for (const k in I.stock) if (G.chance(0.5)) loot[k] = (loot[k] || 0) + Math.ceil(I.stock[k] * 0.6);
    addItems(car, loot); S.setl = S.setl.filter(x => x !== s); delete S.setlInfo[s.t]; S.stats.razed = (S.stats.razed || 0) + 1;
    text += `\n\n${s.name}을(를) 무너뜨렸습니다! 얻은 것: ${itemsText(loot)}`;
    if (f) { G.goodwill(f.id, -20, null); if (!S.setl.some(x => x.f === f.id)) text += `\n${f.name}의 마지막 거점이었습니다.`; }
    for (const p of G.carHumans(car)) G.addMem(p, 'razed');
  } else { I.dmg = true; text += '\n성벽을 넘지 못했습니다.'; }
  G.letter({ title: `공격: ${s.name}`, kind: res.win ? 'good' : 'bad', danger: !res.win, text });
  if (G.carHumans(car).length) G.carSend(car, { k: 'home' });
  return '';
};
G.carSend = function (car, dest) {
  if (dest.k === 'setl' && !G.setlAt(dest.t)) return '정착지가 없습니다';
  if (dest.k === 'site' && !G.siteOf(dest.sid)) return '임무 지역이 없습니다';
  car.dest = dest; car.state = 'go'; carLog(car, `${G.destName(dest)}(으)로 출발`); return '';
};

/* ───────────── 귀환 ───────────── */
function returnHome(car, quiet) {
  const S = G.S; S.cars = S.cars.filter(c => c !== car);
  const at = G.edgeSpawn(true);
  for (const p of car.pawns) {
    if (p.dead) continue;
    p.x = at % S.W; p.y = (at / S.W) | 0; G.nudge(p);
    const k = Math.min(1, car.hunger / 72);
    p.food = Math.min(p.food != null ? p.food : 0.6, 0.75 - 0.6 * k); p.rest = Math.min(p.rest != null ? p.rest : 0.7, 0.65); p.job = null; p.path = null; p.thinkAt = 0;
    if (p.fac !== 'col' && G.KINDS[p.kind].humanoid) { p.fac = 'col'; if (G.recruit) G.recruit(p); }
    if (car.hunger > 24) G.addHed(p, 'starve', Math.min(0.5, car.hunger / 400));
    S.pawns.push(p);
    if (!quiet && G.KINDS[p.kind].humanoid) G.addMem(p, 'car_home');
  }
  const items = Object.entries(car.items).filter(([, n]) => n > 0);
  for (const [k, n] of items) { let left = n; while (left > 0) { const c = Math.min(left, G.ITEM[k].stack || 75); G.dropItem(G.nearSpot(at, 2), k, c); left -= c; } }
  if (!quiet) G.letter({ title: '원정대 귀환', kind: 'good', at, text: `${car.name}이(가) 돌아왔습니다.\n가져온 것: ${items.map(([k, n]) => `${G.ITEM[k].name} ${n}`).join(', ') || '없음'}\n\n${car.log.slice(-6).join('\n')}` });
}
function endCar(car) {
  const S = G.S; S.cars = S.cars.filter(c => c !== car);
  for (const p of car.pawns) if (!p.dead && p.fac === 'col') { p.dead = true; S.stats.dead++; S.fallen.push({ name: p.name, day: G.day(), why: '원정 중 실종' }); }
  G.letter({ title: '원정대를 잃음', kind: 'bad', text: `${car.name}은(는) 돌아오지 못했습니다.` });
}
G.carHome = car => G.carSend(car, { k: 'home' });

/* 모두 원정을 떠나 마을이 비어도 게임은 끝나지 않는다 */
const carPeople = () => (G.S.cars || []).reduce((s, c) => s + G.carHumans(c).length, 0);
const _letter = G.letter;
G.letter = function (o) {
  if (o && o.end && o.title === '마을의 끝' && G.S && carPeople() > 0) { G.S.over = null; return; }
  return _letter.apply(this, arguments);
};
// 지도 위 무언가가 폰 목록에서 원정대원을 찾을 때(관계·사제·천거 등)를 위해
G.carPawn = id => { for (const c of (G.S.cars || [])) { const p = c.pawns.find(q => q.id === id); if (p) return p; } return null; };

/* 생각(기분) */
Object.assign(G.THOUGHT, {
  car_won: { name: '원정에서 이김', v: 6, dur: 4 },
  car_lost: { name: '원정에서 짐', v: -7, dur: 4 },
  car_home: { name: '무사히 돌아옴', v: 5, dur: 2 },
  razed: { name: '적의 거점을 무너뜨림', v: 8, dur: 6 },
  pilgrimage: { name: '성소 순례', v: 7, dur: 5 },
});

/* 사건: 새 임무 지역 */
G.EV.newsite = function () {
  if (!G.planetOn()) return; const S = st(); if (S.sites.length >= 5) return;
  const k = G.wpick([['camp', 3], ['ruin', 2], ['den', 2], ['cache', 2], ['rescue', 1], ['shrine', 1]], x => x[1])[0];
  const s = G.addSite(k); if (!s) return;
  const T = G.SITE_T[k], d = G.etaFromHome(s.t);
  G.letter({ title: `${T.icon} ${T.name} 소문`, kind: 'info', text: `떠돌이 상인이 소문을 전했습니다 — 걸어서 약 ${d.toFixed(1)}일 거리에 ${T.name}이(가) 있다고 합니다.\n${T.desc}${T.foe ? `\n위험도: 약 ${s.pts}점` : ''}\n${Math.round((s.until - S.tick) / G.DAY)}일 뒤면 사라집니다. ♞ 원정 창에서 원정대를 꾸려 보내세요.` });
};
if (G.MINOR) G.MINOR.push({ k: 'newsite', w: 0.7, cd: 5, day: 5 });

/* 저장 호환 */
const _mig = G.migrate;
G.migrate = function () { const r = _mig.apply(this, arguments); st(); return r; };
const _ng = G.newGame;
G.newGame = function () { const r = _ng.apply(this, arguments); st(); return r; };
})();
