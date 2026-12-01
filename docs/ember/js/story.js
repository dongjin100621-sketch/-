/* 변경의 불씨 — 이야기꾼: 새 게임, 시뮬레이션 한 틱, 매시간 처리, 날씨, 사건(습격·상단·이주민·재해), 무리(lord), 교역, 대봉화탑 승리 */
(function () {
'use strict';
const G = globalThis.G;
const C = G.C;

/* ───────────── 새 게임 ───────────── */
G.newGame = function (opt) {
  const size = opt.size || 100, N = size * size, seed = (opt.seed >>> 0) || 1;
  const diff = opt.diff || 'normal';
  const S = G.S = {
    ver: 1, seed, rs: (seed ^ 0x9e3779b9) >>> 0, tick: Math.round(7.5 * G.TPH), W: size, H: size, diff,
    diffTemp: diff === 'harsh' ? -4 : diff === 'peace' ? 2 : 0, startDay: 4, mountain: opt.mountain || 0.2,
    terrain: new Uint8Array(N), rock: new Uint8Array(N), plant: new Uint8Array(N), growth: new Float32Array(N),
    floor: new Uint8Array(N), zone: new Uint16Array(N), desig: new Uint8Array(N),
    blds: new Map(), items: new Map(), zones: new Map(), pawns: [], nextId: 1,
    research: { done: {}, cur: null, prog: {} }, log: [], letters: [], resv: {},
    weather: { k: 'clear', until: G.DAY }, snow: 0, tempMod: null, lords: [], proj: [], huntSet: {},
    story: { next: G.DAY * 1.3, threatNext: G.DAY * (diff === 'peace' ? 6 : diff === 'harsh' ? 2.6 : 3.4), last: {}, threats: 0 },
    stats: { kills: 0, dead: 0, joined: 0, raids: 0, crafted: 0, buried: 0, harvest: 0, maxCol: 0 },
    fallen: [], beacon: null, over: null, eclipse: 0, name: opt.name || '잿불 마을',
  };
  G.genMap(S);
  G.rebuildCaches();
  const W = S.W, sx = S.start % W, sy = (S.start / W) | 0;
  opt.colonists.forEach((c, k) => {
    const p = G.spawnPawn(JSON.parse(JSON.stringify(c)), (sx - 1 + k) + sy * W);
    p.armor = 'tunic';
  });
  const drop = (k, n, dx, dy) => G.dropItem((sx + dx) + (sy + dy) * W, k, n);
  drop('ration', 30, 0, 2); drop('wood', 180, 2, 2); drop('medicine', 8, -2, 2); drop('gold', 260, 1, 3);
  drop('iron', 45, -1, 3); drop('berries', 30, 0, 3); drop('shortbow', 1, 2, 3); drop('shortbow', 1, 3, 3); drop('spear', 1, -2, 3);
  // 야생동물
  const animals = [['deer', G.ri(4, 6)], ['rabbit', G.ri(5, 8)], ['boar', G.ri(1, 3)], ['bear', G.chance(0.4) ? 1 : 0]];
  for (const [k, n] of animals) for (let a = 0; a < n; a++) { const i = G.randomLand(18); if (i != null) G.spawnKind(k, 'wild', i); }
  G.updateTemps(true); G.updateOutHeat(); C.corpses = 0;
  S.stats.maxCol = G.colonists().length;
  G.msg(`${S.name}의 개척이 시작되었습니다.`, 'good');
  G.letter({
    title: '변경에 도착', kind: 'info',
    text: `왕국의 끝, 지도에도 없는 변경 땅에 ${G.colonists().map(p => p.name.split(' ')[0]).join(', ')}이(가) 수레 한 대를 끌고 도착했습니다.\n\n` +
      `먼저 할 일:\n• 구역 → 비축소를 만들어 물자를 모으세요.\n• 건축 → 모닥불(요리), 나무 침대, 벽과 문으로 잠잘 곳을 지으세요.\n• 명령 → 벌목으로 목재를, 구역 → 경작지로 감자를 심으세요.\n• 서재를 지어 연구를 시작하세요.\n\n` +
      `겨울은 혹독하고, 숲에는 고블린이 삽니다. 대봉화탑을 세워 10일을 버티면 왕국이 이 땅을 영지로 인정합니다.`,
  });
  return S;
};
G.randomLand = function (minDist) {
  const S = G.S, N = S.W * S.H;
  for (let k = 0; k < 400; k++) {
    const i = Math.floor(G.rnd() * N);
    if (!G.standable(i) || G.TERRAIN[S.terrain[i]].water) continue;
    if (minDist && G.tdist(i, S.start) < minDist) continue;
    return i;
  }
  return null;
};
/* 지도 가장자리에서 정착지로 갈 수 있는 지점 */
G.edgeSpawn = function (reach = true) {
  const S = G.S, W = S.W, H = S.H, sc = G.compOf(S.start);
  const side = G.ri(0, 3);
  for (let k = 0; k < 300; k++) {
    const s = k < 150 ? side : G.ri(0, 3), t = G.ri(1, (s < 2 ? H : W) - 2);
    const x = s === 0 ? 0 : s === 1 ? W - 1 : t, y = s < 2 ? t : (s === 2 ? 0 : H - 1);
    const i = x + y * W;
    if (!G.standable(i)) continue;
    if (reach && sc && C.comp[i] !== sc) continue;
    return i;
  }
  for (let k = 0; k < 300; k++) { const x = G.ri(0, W - 1), y = G.chance(0.5) ? 0 : H - 1; if (G.standable(x + y * W)) return x + y * W; }
  return G.randomLand(25) || 0;
};
G.colonyCenter = function () {
  const cs = G.colonists(); if (!cs.length) return G.S.start;
  let x = 0, y = 0; for (const p of cs) { x += p.x; y += p.y; }
  return Math.round(x / cs.length) + Math.round(y / cs.length) * G.S.W;
};
G.nearSpot = function (i, r) {
  const W = G.S.W;
  for (let k = 0; k < 40; k++) { const x = i % W + G.ri(-r, r), y = ((i / W) | 0) + G.ri(-r, r); if (G.inb(x, y) && G.standable(x + y * W)) return x + y * W; }
  return i;
};

/* ───────────── 한 틱 ───────────── */
G.simTick = function () {
  const S = G.S;
  if (S.over === 'lost') return;
  S.tick++;
  for (let k = 0; k < S.pawns.length; k++) {
    const p = S.pawns[k]; if (p.dead) continue;
    G.tickBleed(p); if (p.dead) continue;
    if (p.fac === 'col') G.tickColonist(p);
    else if (p.fac === 'enemy') G.tickHostile(p);
    else if (p.fac === 'wild') G.tickWild(p);
    else G.tickVisitor(p);
    if (p.swing > 0) p.swing--;
  }
  G.tickProjectiles();
  G.tickTurrets();
  if (S.tick % 60 === 0) for (const p of S.pawns) if (p.fac === 'col' && !p.dead) G.tickMood(p);
  if (S.tick % G.TPH === 0) G.hourly();
  if (S.pawns.some(p => p.dead)) S.pawns = S.pawns.filter(p => !p.dead);
};

G.hourly = function () {
  const S = G.S;
  G.tickWeather();
  G.updateTemps(false); G.updateOutHeat();
  G.tickPlants(); G.tickRot();
  for (const p of S.pawns) if (!p.dead) G.tickHealthHour(p);
  for (const p of S.pawns) if (p.fac === 'col' && !p.dead) {
    G.tryBreak(p);
    if (p.bad) for (const k in p.bad) if (p.bad[k] < S.tick) delete p.bad[k];
  }
  let corpses = 0; for (const it of S.items.values()) if (it.t === 'corpse' && it.fac === 'col') corpses += 2; else if (it.t === 'corpse') corpses++;
  C.corpses = corpses;
  G.tickLords();
  G.tickStory();
  // 무리를 잃은 쓰러진 적은 숨을 거둔다
  for (const p of S.pawns) if (p.down && p.fac !== 'col' && !p.dead) {
    const L = p.lord && S.lords.find(l => l.id === p.lord);
    if ((!L || L.stage === 'flee') && G.chance(0.12)) G.kill(p, null);
  }
  if (S.beacon && S.beacon.lit) G.tickBeacon();
  // 결산
  const cs = G.colonists();
  S.stats.maxCol = Math.max(S.stats.maxCol, cs.length);
  if (!cs.length && S.over !== 'lost') {
    S.over = 'lost';
    G.letter({ title: '마을의 끝', kind: 'bad', text: `${S.name}에 살아남은 사람이 없습니다.\n${G.dateText()}, 개척 ${G.day()}일째. 변경의 불씨가 꺼졌습니다.`, end: true });
  }
  if (G.onHour) G.onHour();
};

/* ───────────── 날씨 ───────────── */
G.WEATHER = {
  clear: { name: '맑음' }, rain: { name: '비' }, storm: { name: '폭풍우' }, fog: { name: '안개' }, snow: { name: '눈' },
};
G.tickWeather = function () {
  const S = G.S, w = S.weather, out = G.outTemp();
  if (S.tick >= w.until) {
    const s = G.season();
    const tbl = [[['clear', 5], ['rain', 3], ['fog', 1], ['storm', 1]], [['clear', 6], ['rain', 2], ['storm', 1.5], ['fog', 0.5]],
      [['clear', 4], ['rain', 3.5], ['fog', 1.5], ['storm', 1]], [['clear', 4.5], ['snow', 4.5], ['fog', 1]]][s];
    let k = G.wpick(tbl, x => x[1])[0];
    if (k === 'snow' && out > 2) k = 'rain';
    if (k === 'rain' && out < -1) k = 'snow';
    w.k = k; w.until = S.tick + G.TPH * G.ri(4, 20);
  }
  if (w.k === 'snow' && out < 1) S.snow = Math.min(1, S.snow + 0.03);
  else if (out > 0) S.snow = Math.max(0, S.snow - 0.015 * Math.min(3, out / 3 + 0.3));
};

/* ───────────── 이야기꾼 ───────────── */
G.threatPoints = function () {
  const S = G.S, cs = G.colonists().length;
  const mul = S.diff === 'peace' ? 0.55 : S.diff === 'harsh' ? 1.4 : 1;
  let pts = (G.wealth() * 0.011 + cs * 12 + G.day() * 1.6) * mul;
  pts *= Math.min(1, 0.45 + G.day() / 30);
  if (S.story.threats === 0) pts = Math.min(pts, 46);
  return G.clamp(pts, 35, 2600);
};
G.tickStory = function () {
  const S = G.S, st = S.story;
  if (S.over === 'lost') return;
  if (S.tick >= st.threatNext) {
    G.fireThreat();
    const [a, b] = S.diff === 'peace' ? [7, 10] : S.diff === 'harsh' ? [2.6, 4.3] : [3.6, 5.8];
    st.threatNext = S.tick + G.DAY * G.rf(a, b);
  }
  if (S.tick >= st.next) {
    G.fireMinor();
    st.next = S.tick + G.DAY * G.rf(1.1, 2.4);
  }
  // 가을 6일 저녁: 수확 잔치
  if (G.season() === 2 && G.dayOfSeason() === 6 && Math.floor(G.hour()) === 18 && st.fest !== G.year()) {
    st.fest = G.year();
    const food = G.countCat('food');
    if (food > G.colonists().length * 30) { for (const p of G.colonists()) G.addMem(p, 'feast_day'); G.letter({ title: '수확 잔치', kind: 'good', text: '곳간이 넉넉합니다. 마을 사람들이 모닥불 앞에 모여 한 해의 수확을 기념했습니다.' }); }
  }
  // 겨울이 오기 전에 알림
  if (G.season() === 2 && G.dayOfSeason() === 9 && Math.floor(G.hour()) === 8 && st.winterWarn !== G.year()) {
    st.winterWarn = G.year();
    G.letter({ title: '겨울이 다가온다', kind: 'warn', text: '사흘 뒤면 겨울입니다. 작물은 서리에 죽고, 바깥은 영하로 떨어집니다.\n• 식량을 비축하세요(동굴 저장고는 음식이 덜 상합니다).\n• 벽난로가 있는 방, 모피 외투를 준비하세요.' });
  }
};
const THREATS = [
  { k: 'goblin', w: 3, day: 0 }, { k: 'bandit', w: 2.4, day: 6 }, { k: 'orc', w: 2, day: 14 },
  { k: 'undead', w: 1.1, day: 14 }, { k: 'wolves', w: 1, day: 6 }, { k: 'troll', w: 0.7, day: 16, pts: 170 },
  { k: 'wyrm', w: 0.5, day: 30, pts: 650 }, { k: 'plague', w: 0.5, day: 8 },
];
G.fireThreat = function (force) {
  const S = G.S, day = G.day(), pts = G.threatPoints();
  const cand = THREATS.filter(t => day >= t.day && pts >= (t.pts || 0) && !(t.k === 'wyrm' && S.story.last.wyrm && S.tick - S.story.last.wyrm < G.DAY * 40));
  const t = force ? THREATS.find(x => x.k === force) : G.wpick(cand, x => x.w);
  if (!t) return;
  S.story.threats++; S.story.last[t.k] = S.tick;
  if (t.k === 'plague') return G.evPlague();
  if (t.k === 'undead') return G.evEclipse(pts);
  if (t.k === 'wolves') return G.evPack(pts);
  if (t.k === 'troll') return G.evBeast('troll', pts);
  if (t.k === 'wyrm') return G.evBeast('wyrm', pts);
  return G.evRaid(t.k, pts);
};
const RAID_POOL = {
  goblin: { name: '고블린 약탈대', kinds: [['goblin', 1]], text: '숲에서 고블린 무리가 나타났습니다. 마을의 식량과 쇠붙이를 노립니다.' },
  bandit: { name: '산적 떼', kinds: [['bandit', 3], ['goblin', 1]], text: '왕국에서 쫓겨난 산적들이 변경으로 흘러들었습니다. 무장한 그들은 자비가 없습니다.' },
  orc: { name: '오크 전투대', kinds: [['orc', 3], ['goblin', 2]], text: '북쪽 고원의 오크 전투대가 북을 울리며 다가옵니다. 도끼와 쇠뇌로 무장했습니다.' },
};
G.evRaid = function (k, pts, quiet) {
  const S = G.S, R = RAID_POOL[k], at = G.edgeSpawn(true);
  const L = { id: S.nextId++, type: 'raid', name: R.name, stage: 'stage', at, goAt: S.tick + Math.round(G.TPH * G.rf(0.6, 2)), members: [], n0: 0 };
  let left = pts;
  while (left > 0 && L.members.length < 40) {
    const kk = G.wpick(R.kinds, x => (G.KINDS[x[0]].pts <= left + 12 ? x[1] : 0));
    if (!kk) break;
    const kind = kk[0]; left -= G.KINDS[kind].pts;
    const p = G.spawnKind(kind, 'enemy', G.nearSpot(at, 3), { lord: L.id });
    L.members.push(p.id);
  }
  if (!L.members.length) { const p = G.spawnKind(R.kinds[0][0], 'enemy', at, { lord: L.id }); L.members.push(p.id); }
  L.n0 = L.members.length; S.lords.push(L); S.stats.raids++;
  if (!quiet) G.letter({ title: '습격: ' + R.name, kind: 'danger', danger: true, at, text: `${R.text}\n\n${L.n0}명이 지도 가장자리에 모이고 있습니다. 곧 쳐들어옵니다.\n정착민을 선택해 징집(R)하고, 문과 벽 뒤에서 맞서세요.` });
  return L;
};
G.evPack = function (pts) {
  const S = G.S, at = G.edgeSpawn(true), n = G.clamp(Math.round(pts / 42), 2, 12);
  const L = { id: S.nextId++, type: 'manhunt', name: '굶주린 늑대 떼', stage: 'assault', at, members: [], n0: n, until: S.tick + G.DAY * 1.5 };
  for (let k = 0; k < n; k++) { const p = G.spawnKind('wolf', 'enemy', G.nearSpot(at, 3), { lord: L.id }); L.members.push(p.id); }
  S.lords.push(L);
  G.letter({ title: '굶주린 늑대 떼', kind: 'danger', danger: true, at, text: `겨울 숲에서 굶주린 늑대 ${n}마리가 내려왔습니다. 눈에 보이는 사람은 모두 노립니다.\n문을 닫고 안에서 버티거나, 활로 맞서세요. 하루 반쯤 지나면 흩어집니다.` });
};
G.evBeast = function (kind, pts) {
  const S = G.S, at = G.edgeSpawn(kind !== 'wyrm');
  const L = { id: S.nextId++, type: 'beast', name: G.KINDS[kind].name, stage: 'assault', at, members: [], n0: 1 };
  const n = kind === 'troll' ? G.clamp(Math.floor(pts / 170), 1, 4) : 1;
  for (let k = 0; k < n; k++) { const p = G.spawnKind(kind, 'enemy', G.nearSpot(at, 2), { lord: L.id }); L.members.push(p.id); }
  L.n0 = n; S.lords.push(L);
  if (kind === 'wyrm') G.letter({ title: '붉은 비룡', kind: 'danger', danger: true, at, text: '하늘이 붉게 물들고, 거대한 비룡이 마을 위로 날아듭니다.\n비룡은 벽을 넘어 날아다니며 불을 뿜습니다. 장궁·석궁·수호석을 총동원하세요.\n쓰러뜨리면 귀한 용 비늘을 얻습니다.' });
  else G.letter({ title: '숲 트롤', kind: 'danger', danger: true, at, text: `숲 트롤 ${n}마리가 마을로 다가옵니다. 상처가 빠르게 아무는 괴물입니다.\n한꺼번에 공격해 빨리 쓰러뜨리세요.` });
};
G.evEclipse = function (pts) {
  const S = G.S;
  const h = G.hour(); const toNight = ((20.5 - h) + 24) % 24;
  S.pendingEclipse = { at: S.tick + Math.round(toNight * G.TPH), pts };
  G.letter({ title: '검은 달의 징조', kind: 'warn', text: '점술에 밝은 자들이 수군댑니다. 오늘 밤 달이 검게 물들고, 죽은 자들이 걸어 나올 것이라고.\n해골 병사는 해가 뜨면 바스러집니다. 밤새 버티세요. 은검과 수호석이 특히 잘 듣습니다.' });
};
G.startEclipse = function () {
  const S = G.S, pe = S.pendingEclipse; S.pendingEclipse = null;
  const h = G.hour(); const toDawn = ((6.5 - h) + 24) % 24;
  S.eclipse = S.tick + Math.round(toDawn * G.TPH);
  const L = { id: S.nextId++, type: 'undead', name: '해골 군단', stage: 'assault', at: S.start, members: [], n0: 0 };
  const n = G.clamp(Math.round(pe.pts * 1.1 / G.KINDS.skeleton.pts), 2, 36);
  const spots = [G.edgeSpawn(true), G.edgeSpawn(true)];
  for (let k = 0; k < n; k++) { const p = G.spawnKind('skeleton', 'enemy', G.nearSpot(G.pick(spots), 3), { lord: L.id }); L.members.push(p.id); }
  L.n0 = n; S.lords.push(L);
  G.letter({ title: '검은 달', kind: 'danger', danger: true, at: spots[0], text: `달이 검게 물들었습니다. 해골 병사 ${n}구가 땅에서 기어 나와 마을로 향합니다.\n해가 뜨면 모두 바스러집니다.` });
};
G.evPlague = function () {
  const cs = G.colonists().filter(p => !p.down); if (!cs.length) return;
  const n = Math.max(1, Math.min(cs.length, Math.round(cs.length * G.rf(0.3, 0.6))));
  const vic = G.shuffle(cs.slice()).slice(0, n);
  for (const p of vic) G.addHed(p, 'plague', 0.08);
  G.letter({ title: '역병', kind: 'danger', text: `${vic.map(p => p.name.split(' ')[0]).join(', ')}이(가) 역병에 걸렸습니다.\n침대에서 쉬며 하루에 한 번씩 치료를 받아야 합니다. 면역이 생기기 전에 병이 깊어지면 죽습니다.` });
};

const MINOR = [
  { k: 'trader', w: 2.2, cd: 4 }, { k: 'wanderer', w: 0.8, cd: 6 }, { k: 'refugee', w: 0.5, day: 5, cd: 8 },
  { k: 'coldsnap', w: 1, seasons: [2, 3], cd: 8 }, { k: 'heatwave', w: 1, seasons: [1], cd: 8 }, { k: 'blight', w: 0.6, cd: 8 },
  { k: 'manastorm', w: 0.5, cd: 6 }, { k: 'starfall', w: 0.5, cd: 6 }, { k: 'herd', w: 0.6, cd: 4 }, { k: 'bard', w: 0.5, cd: 6 },
  { k: 'berries', w: 0.5, seasons: [0, 1], cd: 10 }, { k: 'supply', w: 0.45, cd: 8 },
];
G.fireMinor = function (force) {
  const S = G.S, st = S.story, day = G.day(), s = G.season();
  const cand = MINOR.filter(e => (!e.day || day >= e.day) && (!e.seasons || e.seasons.includes(s)) && !(st.last[e.k] && S.tick - st.last[e.k] < e.cd * G.DAY));
  const e = force ? MINOR.find(x => x.k === force) : G.wpick(cand, x => x.w);
  if (!e) return;
  st.last[e.k] = S.tick;
  EV[e.k]();
};
const EV = {
  trader() {
    const S = G.S, at = G.edgeSpawn(true), gather = G.nearSpot(G.colonyCenter(), 4);
    const L = { id: S.nextId++, type: 'trader', name: G.pick(['소금길 행상단', '은빛 마차 상단', '난쟁이 대장장이 행렬', '떠돌이 약초상 무리', '북부 모피 상단']), stage: 'stay', at: gather, members: [], n0: 0, until: S.tick + G.DAY * 1.4 };
    const n = G.ri(2, 4);
    for (let k = 0; k < n; k++) { const c = G.rollColonist(); const p = G.spawnPawn(Object.assign(c, { fac: 'trader', lord: L.id }), G.nearSpot(at, 2)); p.weapon = G.pick(['spear', 'shortbow', 'sword']); p.armor = G.pick(['larmor', 'tunic']); L.members.push(p.id); }
    L.n0 = n; L.stock = G.traderStock(L.name); L.gold = G.ri(400, 900);
    S.lords.push(L); S.trader = L.id;
    G.letter({ title: '상단 도착: ' + L.name, kind: 'good', at, text: `${L.name}이(가) 마을에 들렀습니다. 하루 반 동안 머뭅니다.\n아래 도구 막대의 "교역"에서 물건을 사고팔 수 있습니다(금화로 거래, 사교 기술이 높을수록 값이 좋아집니다).` });
  },
  wanderer() {
    const S = G.S; if (G.colonists().length >= 14) return;
    const c = G.rollColonist();
    S.pendingJoin = c;
    G.letter({ title: '떠돌이', kind: 'info', text: `${c.name}(${c.age}세, ${c.story.a})이(가) 마을 어귀에서 받아 달라고 청합니다.\n특성: ${c.traits.map(t => G.TRAITS[t].name).join(', ')}\n잘하는 일: ${topSkills(c)}`, choices: [{ label: '받아들인다', act: 'join' }, { label: '돌려보낸다', act: 'nop' }] });
  },
  refugee() {
    const S = G.S; const c = G.rollColonist(); S.pendingJoin = c;
    G.letter({ title: '쫓기는 사람', kind: 'warn', text: `${c.name}이(가) 피투성이로 달려와 숨겨 달라고 합니다. 산적들이 뒤쫓고 있습니다.\n받아들이면 곧 산적 떼가 쳐들어옵니다.\n잘하는 일: ${topSkills(c)}`, choices: [{ label: '숨겨 준다', act: 'join', args: { chased: true } }, { label: '거절한다', act: 'nop' }], auto: 1 });
  },
  coldsnap() { const S = G.S; S.tempMod = { v: -10, until: S.tick + G.DAY * G.rf(2, 4) }; G.letter({ title: '한파', kind: 'warn', text: '살을 에는 북풍이 붑니다. 며칠 동안 기온이 크게 떨어집니다.\n벽난로가 있는 방과 따뜻한 옷을 챙기세요.' }); },
  heatwave() { const S = G.S; S.tempMod = { v: 12, until: S.tick + G.DAY * G.rf(2, 3) }; G.letter({ title: '폭염', kind: 'warn', text: '뜨거운 남풍이 불어옵니다. 며칠 동안 무더위가 이어집니다. 그늘진 실내가 안전합니다.' }); },
  blight() {
    const S = G.S, byCrop = {};
    for (let i = 0; i < S.plant.length; i++) { const p = G.PLANT[S.plant[i]]; if (p && p.crop) (byCrop[p.k] = byCrop[p.k] || []).push(i); }
    const k = Object.keys(byCrop).sort((a, b) => byCrop[b].length - byCrop[a].length)[0];
    if (!k || byCrop[k].length < 12) return;
    let n = 0; for (const i of byCrop[k]) if (G.chance(0.55)) { S.plant[i] = 0; S.growth[i] = 0; n++; G.tileChanged(i, false); }
    G.letter({ title: '마름병', kind: 'bad', text: `${G.PLANT[G.PL[k]].name} 밭에 마름병이 돌아 ${n}포기가 말라 죽었습니다.` });
  },
  manastorm() {
    const S = G.S; let n = 0; const spots = [];
    for (let k = 0; k < G.ri(3, 6); k++) { const i = G.randomLand(6); if (i != null) { G.dropItem(i, 'mana', G.ri(2, 4)); n++; spots.push(i); } }
    if (n) G.letter({ title: '마력 폭풍', kind: 'good', at: spots[0], text: '하늘에 푸른 오로라가 일렁이더니 마력 결정이 우박처럼 떨어졌습니다. 주워 오세요.' });
  },
  starfall() {
    const i = G.randomLand(8); if (i == null) return;
    G.dropItem(i, 'iron', G.ri(40, 80)); if (G.chance(0.4)) G.dropItem(i, 'silver', G.ri(10, 25));
    if (G.fxBurst) G.fxBurst(i % G.S.W, (i / G.S.W) | 0, '#ffd080');
    G.letter({ title: '별똥별', kind: 'good', at: i, text: '밤하늘을 가르던 별똥별이 숲에 떨어졌습니다. 운철 덩어리를 캐 오세요.' });
  },
  herd() {
    const S = G.S, a = G.edgeSpawn(false), W = S.W, ax = a % W, ay = (a / W) | 0;
    const dest = (W - 1 - ax) + (S.H - 1 - ay) * W;
    const L = { id: S.nextId++, type: 'migrate', name: '사슴 떼', stage: 'go', at: a, dest: G.standable(dest) ? dest : G.edgeSpawn(false), members: [], n0: 0 };
    const n = G.ri(6, 11);
    for (let k = 0; k < n; k++) { const p = G.spawnKind('deer', 'wild', G.nearSpot(a, 3), { lord: L.id }); L.members.push(p.id); }
    L.n0 = n; S.lords.push(L);
    G.letter({ title: '사슴 떼', kind: 'info', at: a, text: `사슴 ${n}마리가 지도를 가로질러 이동합니다. 사냥할 좋은 기회입니다.` });
  },
  bard() { for (const p of G.colonists()) G.addMem(p, 'bard'); G.letter({ title: '음유시인', kind: 'good', text: '지나가던 음유시인이 하룻밤 머물며 옛 기사들의 노래를 불러 주었습니다. 모두 기분이 좋아졌습니다.' }); },
  berries() {
    const S = G.S; let n = 0;
    for (let i = 0; i < S.plant.length; i++) if (S.plant[i] === G.PL.berry) { S.growth[i] = 1; n++; G.tileChanged(i, false); }
    if (n) G.letter({ title: '산딸기 대풍', kind: 'good', text: `숲의 산딸기 덤불 ${n}곳에 열매가 주렁주렁 열렸습니다. 명령 → 수확으로 거둬들이세요.` });
  },
  supply() {
    const i = G.nearSpot(G.colonyCenter(), 6);
    const gold = G.ri(120, 260); G.dropItem(i, 'gold', gold);
    const extra = G.pick([['meal', 12], ['medicine', 6], ['iron', 50], ['leather', 40], ['fiber', 50]]); G.dropItem(i, extra[0], extra[1]);
    G.letter({ title: '영주의 보급 마차', kind: 'good', at: i, text: `멀리 있는 후원 영주가 보급 마차를 보내왔습니다. 금화 ${gold}과 ${G.ITEM[extra[0]].name} ${extra[1]}.` });
  },
};
G.EV = EV;
function topSkills(c) {
  return G.SKILLS.slice().sort((a, b) => c.sk[b.k].lv - c.sk[a.k].lv).slice(0, 3).map(s => `${s.name} ${c.sk[s.k].lv}${c.sk[s.k].pas ? '🔥'.repeat(c.sk[s.k].pas) : ''}`).join(', ');
}
G.topSkills = topSkills;
G.ACTS.nop = () => {};
G.ACTS.join = function (args) {
  const S = G.S, c = S.pendingJoin; if (!c) return; S.pendingJoin = null;
  const at = G.edgeSpawn(true);
  const p = G.spawnPawn(c, at); p.armor = G.pick(['tunic', 'larmor', 'rags']); p.food = 0.5;
  S.stats.joined++;
  G.addMem(p, 'rescued');
  G.msg(`${p.name}이(가) 마을에 합류했습니다.`, 'good', at);
  if (args.chased) { const L = G.evRaid('bandit', G.threatPoints() * 0.7, true); L.goAt = S.tick + G.TPH; G.letter({ title: '추격대', kind: 'danger', danger: true, at: L.at, text: `${p.name.split(' ')[0]}을(를) 쫓던 산적 ${L.n0}명이 도착했습니다!` }); }
};

/* ───────────── 무리 ───────────── */
G.tickLords = function () {
  const S = G.S;
  if (S.pendingEclipse && S.tick >= S.pendingEclipse.at) G.startEclipse();
  const ableCol = G.colonists().filter(p => !p.down).length;
  for (const L of S.lords) {
    const mem = L.members.map(id => S.pawns.find(p => p.id === id)).filter(p => p && !p.dead);
    const able = mem.filter(p => !p.down);
    if (!able.length) {
      L.done = true;
      if (['raid', 'manhunt', 'beast', 'undead'].includes(L.type) && L.stage !== 'flee') {
        for (const p of G.colonists()) G.addMem(p, 'victory');
        G.msg(`${L.name}을(를) 물리쳤습니다!`, 'good');
      }
      if (L.type === 'trader' && S.trader === L.id) S.trader = null;
      continue;
    }
    if (L.type === 'raid') {
      if (L.stage === 'stage' && S.tick >= L.goAt) { L.stage = 'assault'; G.msg(`${L.name}이(가) 공격을 시작했습니다!`, 'danger', G.ptile(able[0])); }
      if (L.stage === 'assault' && (able.length < L.n0 * 0.5 || !ableCol)) {
        L.stage = 'flee';
        G.msg(ableCol ? `${L.name}이(가) 겁을 먹고 달아납니다!` : `${L.name}이(가) 약탈을 마치고 물러갑니다.`, ableCol ? 'good' : 'bad');
        if (ableCol) for (const p of G.colonists()) G.addMem(p, 'victory');
        if (!ableCol) G.lootColony(able);
      }
    } else if (L.type === 'undead') {
      const h = G.hour();
      if (S.tick >= S.eclipse || (h >= 6.5 && h < 9)) {
        for (const p of mem) { G.fxBurst && G.fxBurst(p.x, p.y, '#e8e2cf'); p.gone = true; p.dead = true; }
        L.done = true; S.eclipse = 0;
        for (const p of G.colonists()) G.addMem(p, 'victory');
        G.msg('해가 떠오르자 해골 병사들이 먼지가 되어 흩어졌습니다.', 'good');
      }
    } else if (L.type === 'manhunt' || L.type === 'beast') {
      if (L.until && S.tick >= L.until && L.stage !== 'flee') { L.stage = 'flee'; G.msg(`${L.name}이(가) 흩어져 숲으로 돌아갑니다.`, 'good'); }
    } else if (L.type === 'trader') {
      if (S.tick >= L.until && L.stage !== 'leave') { L.stage = 'leave'; if (S.trader === L.id) S.trader = null; G.msg(`${L.name}이(가) 떠납니다.`, 'info'); }
    }
  }
  S.lords = S.lords.filter(L => !L.done);
};
G.lootColony = function (raiders) {
  const S = G.S; let stolen = 0;
  for (const [i, it] of [...S.items]) {
    if (stolen > 600) break;
    if (['gold', 'silver', 'iron', 'meal', 'ration', 'medicine', 'mana'].includes(it.t) && G.chance(0.5)) { stolen += G.itemVal(it); S.items.delete(i); G.tileChanged(i, false); }
  }
  if (stolen) G.msg(`습격자들이 값나가는 물건(약 ${Math.round(stolen)} 금화어치)을 털어 갔습니다.`, 'bad');
};

/* ───────────── 교역 ───────────── */
G.traderStock = function (name) {
  const st = {};
  const add = (k, a, b) => { st[k] = (st[k] || 0) + G.ri(a, b); };
  add('ration', 6, 16); add('grain', 30, 80); add('wood', 60, 160); add('stone', 30, 80); add('iron', 30, 110);
  add('silver', 10, 40); add('leather', 20, 60); add('fiber', 20, 60); add('medicine', 4, 12); add('herbs', 10, 30);
  if (G.chance(0.7)) add('mana', 3, 10); if (G.chance(0.5)) add('potion', 1, 3); if (G.chance(0.6)) add('ale', 6, 16);
  const ws = Object.keys(G.WEAPON).filter(k => k !== 'fists'), as = Object.keys(G.APPAREL).filter(k => k !== 'rags');
  for (let k = 0; k < G.ri(2, 4); k++) add(G.pick(ws), 1, 1);
  for (let k = 0; k < G.ri(1, 3); k++) add(G.pick(as), 1, 1);
  if (/난쟁이/.test(name)) { add('iron', 60, 120); add(G.pick(['sword', 'axe', 'chain', 'crossbow']), 1, 1); }
  if (/약초/.test(name)) { add('medicine', 8, 16); add('herbs', 30, 60); add('potion', 1, 3); }
  if (/모피/.test(name)) { add('leather', 40, 80); add('fur', 1, 2); }
  return st;
};
G.bestTrader = function () { const cs = G.colonists().filter(p => !p.down); return cs.sort((a, b) => G.lv(b, 'social') - G.lv(a, 'social'))[0] || null; };
G.price = function (k, buy) {
  const p = G.bestTrader(), s = p ? G.lv(p, 'social') : 0, v = G.ITEM[k].val || 1;
  return buy ? v * (1.45 - s * 0.014) : v * (0.55 + s * 0.012);
};
G.colonyStock = function () {
  const st = {}; for (const it of G.S.items.values()) { if (it.t === 'corpse' || it.t === 'carcass') continue; st[it.t] = (st[it.t] || 0) + it.n; }
  return st;
};
G.removeItems = function (k, n) {
  const S = G.S; const list = [...S.items.entries()].filter(([i, it]) => it.t === k).sort((a, b) => (G.stockAccepts(b[0], b[1]) ? 1 : 0) - (G.stockAccepts(a[0], a[1]) ? 1 : 0));
  for (const [i, it] of list) { if (n <= 0) break; const t = Math.min(n, it.n); G.takeItem(i, t); n -= t; }
  return n;
};
/* deal = { k: +n(산다) / -n(판다) } */
G.dealValue = function (deal) {
  let gold = 0;
  for (const k in deal) { const n = deal[k]; if (n > 0) gold -= Math.ceil(G.price(k, true) * n); else if (n < 0) gold += Math.floor(G.price(k, false) * -n); }
  return gold;
};
G.doTrade = function (deal) {
  const S = G.S, L = S.lords.find(l => l.id === S.trader); if (!L) return '상단이 없습니다';
  const net = G.dealValue(deal);
  if (net < 0 && G.countItem('gold') < -net) return '금화가 모자랍니다';
  if (net > 0 && L.gold < net) return '상단의 금화가 모자랍니다';
  const stock = G.colonyStock();
  for (const k in deal) { if (deal[k] < 0 && (stock[k] || 0) < -deal[k]) return G.ITEM[k].name + '이(가) 모자랍니다'; if (deal[k] > 0 && (L.stock[k] || 0) < deal[k]) return '상단에 ' + G.ITEM[k].name + '이(가) 모자랍니다'; }
  const lead = L.members.map(G.pawn).find(p => p) || null; const at = lead ? G.ptile(lead) : G.colonyCenter();
  for (const k in deal) {
    const n = deal[k];
    if (n > 0) { L.stock[k] -= n; if (!L.stock[k]) delete L.stock[k]; G.dropItem(at, k, n); }
    else if (n < 0) { G.removeItems(k, -n); L.stock[k] = (L.stock[k] || 0) - n; }
  }
  if (net < 0) { G.removeItems('gold', -net); L.gold += -net; }
  else if (net > 0) { G.dropItem(at, 'gold', net); L.gold -= net; }
  G.msg(`교역 완료 (${net >= 0 ? '+' : ''}${net} 금화). 산 물건은 상단 곁에 내려놓았습니다.`, 'good', at);
  return '';
};

/* ───────────── 대봉화탑 ───────────── */
G.lightBeacon = function (b) {
  const S = G.S; if (S.beacon && S.beacon.lit) return;
  S.beacon = { lit: true, b: b.id, start: S.tick, end: S.tick + G.DAY * 10, wave: 0, next: S.tick + G.DAY * 1.2 };
  G.letter({ title: '대봉화가 타오른다', kind: 'warn', danger: true, text: '봉화가 하늘을 찌릅니다. 왕국의 기사단이 열흘 뒤 도착할 것입니다.\n하지만 불빛은 변경의 모든 적도 불러들입니다. 탑이 무너지면 실패합니다. 버티세요!' });
};
G.beaconLost = function () {
  const S = G.S; S.beacon = null;
  G.letter({ title: '봉화가 꺼졌다', kind: 'bad', text: '대봉화탑이 무너졌습니다. 왕국의 기사단은 오지 않습니다. 다시 세워 불을 붙여야 합니다.' });
};
G.tickBeacon = function () {
  const S = G.S, B = S.beacon;
  if (!S.blds.get(B.b)) { G.beaconLost(); return; }
  if (S.tick >= B.next && S.tick < B.end - G.DAY * 0.5) {
    B.wave++; B.next = S.tick + G.DAY * G.rf(1.6, 2.2);
    const pts = G.threatPoints() * 1.2 + 120 * B.wave;
    G.evRaid(G.pick(B.wave > 2 ? ['orc', 'bandit', 'orc'] : ['goblin', 'bandit']), pts);
  }
  if (S.tick >= B.end && !S.over) {
    S.over = 'won'; B.lit = false;
    const cs = G.colonists();
    G.letter({ title: '왕국의 깃발', kind: 'good', end: true, text: `열흘 밤낮을 버텨 낸 끝에, 왕국 기사단의 깃발이 언덕 너머로 나타났습니다.\n\n${S.name}은(는) 이제 왕국이 인정한 영지입니다. ${cs.map(p => p.name.split(' ')[0]).join(', ')} — 변경의 불씨를 지켜 낸 이름들입니다.\n\n개척 ${G.day()}일, 물리친 적 ${S.stats.kills}, 잃은 동료 ${S.stats.dead}.\n(계속 마을을 가꿀 수 있습니다.)` });
  }
};
})();
