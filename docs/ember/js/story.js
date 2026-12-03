/* 변경의 불씨 — 이야기꾼: 새 게임, 시뮬레이션 한 틱, 매시간 처리, 날씨, 사건(습격·상단·이주민·재해), 무리(lord), 교역, 대봉화탑 승리 */
(function () {
'use strict';
const G = globalThis.G;
const C = G.C;

/* ───────────── 새 게임 ───────────── */
G.defaultFactions = function () {
  let id = 1; return Object.keys(G.FTYPES).map(t => ({ id: id++, type: t, name: G.FTYPES[t].names[0], gw: G.FTYPES[t].base, col: G.FTYPES[t].col }));
};
G.newGame = function (opt) {
  const size = opt.size || 100, N = size * size, seed = (opt.seed >>> 0) || 1;
  const diff = opt.diff || 'normal';
  let pl = null, site = opt.site, biome = 'temperate', hill = null, river = null, clim = { t: 10, a: 15 }, rainF = 1, facs, setl = [];
  if (opt.planet) {
    pl = G.genPlanet(opt.planet.seed, opt.planet.n, opt.planet);
    if (site == null) { for (let i = 0; i < pl.n; i++) if (G.tileBiome(pl, i) === 'temperate' && pl.hill[i] === 1) { site = i; break; } }
    biome = G.tileBiome(pl, site); hill = pl.hill[site]; river = pl.river[site];
    clim = { t: pl.temp[site], a: pl.amp[site] }; rainF = G.clamp(pl.rain[site], 0.15, 2);
    ({ facs, setl } = G.genFactions(opt.planet.seed, pl, site));
  } else facs = G.defaultFactions();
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
    biome, hill, river, clim, rainF, planet: opt.planet ? { seed: opt.planet.seed, n: opt.planet.n, temp: opt.planet.temp || 0, ocean: opt.planet.ocean || 0.4, site } : null,
    facs, setl, capSet: {}, tameSet: {}, quests: [], aidAt: 0,
  };
  G.genMap(S);
  G.rebuildCaches();
  G.genRuins();
  const W = S.W, sx = S.start % W, sy = (S.start / W) | 0;
  const cold = ['tundra', 'icesheet'].includes(biome);
  opt.colonists.forEach((c, k) => {
    const p = G.spawnPawn(JSON.parse(JSON.stringify(c)), (sx - 1 + k) + sy * W);
    p.armor = cold ? 'fur' : 'tunic'; if (cold || biome === 'boreal') p.helm = 'furhat';
  });
  const drop = (k, n, dx, dy) => G.dropItem((sx + dx) + (sy + dy) * W, k, n);
  drop('ration', 30, 0, 2); drop('wood', 180, 2, 2); drop('medicine', 8, -2, 2); drop('gold', 260, 1, 3);
  drop('iron', 45, -1, 3); drop('berries', 30, 0, 3); drop('shortbow', 1, 2, 3); drop('shortbow', 1, 3, 3); drop('spear', 1, -2, 3);
  if (cold) { drop('ration', 40, 1, 2); drop('wood', 120, 3, 2); }
  // 야생동물: 생물군계에 따라
  const B = G.BIOMES[biome] || G.BIOMES.temperate, sc = size / 100;
  for (const [k, w] of B.animals || []) { const n = Math.round(w * sc * G.rf(0.6, 1.2)); for (let a = 0; a < n; a++) { const i = G.randomLand(18); if (i != null) G.spawnKind(k, 'wild', i); } }
  G.updateTemps(true); G.updateOutHeat(); C.corpses = 0;
  S.stats.maxCol = G.colonists().length;
  G.msg(`${S.name}의 개척이 시작되었습니다.`, 'good');
  G.letter({
    title: '변경에 도착', kind: 'info',
    text: `${B.name}${S.hill ? '(' + G.HILLS[S.hill] + ')' : ''} — 연평균 ${Math.round(clim.t)}°C.\n제국의 끝, 지도에도 없는 변경 땅에 ${G.colonists().map(p => p.name.split(' ')[0]).join(', ')}이(가) 수레 한 대를 끌고 도착했습니다.\n\n` +
      `먼저 할 일:\n• 구역 → 비축소를 만들어 물자를 모으세요.\n• 건축 → 모닥불(요리), 나무 침대, 벽과 문으로 잠잘 곳을 지으세요.\n• 명령 → 벌목으로 목재를, 구역 → 경작지로 감자를 심으세요.\n• 서재를 지어 연구를 시작하세요.\n\n` +
      `겨울은 혹독하고, 숲에는 고블린이 삽니다. 대봉화탑을 세워 10일을 버티면 제국이 이 땅을 영지로 인정합니다.`,
  });
  return S;
};
G.migrate = function (S) {
  if (!S.facs) { S.facs = G.defaultFactions(); S.setl = []; }
  S.capSet = S.capSet || {}; S.tameSet = S.tameSet || {}; S.quests = S.quests || []; S.aidAt = S.aidAt || 0;
  S.clim = S.clim || { t: 10, a: 15 }; S.rainF = S.rainF || 1; S.biome = S.biome || 'temperate';
  for (const p of S.pawns) if (p.fac === 'col') {
    if (!p.sk.animals) p.sk.animals = { lv: 1, xp: 0, pas: 0 };
    for (const w of G.WORKS) if (p.prio[w.k] == null) p.prio[w.k] = G.canDo(p, w.k) ? 3 : 0;
  }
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
    else if (p.fac === 'pet') G.tickPet(p);
    else if (p.fac === 'prisoner') G.tickPrisoner(p);
    else G.tickVisitor(p);
    if (p.swing > 0) p.swing--;
  }
  G.tickProjectiles();
  G.tickTurrets();
  for (const f of G.TICK_HOOKS) f();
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
  for (const f of G.HOUR_HOOKS) f();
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
  clear: { name: '맑음' }, rain: { name: '비' }, storm: { name: '폭풍우' }, fog: { name: '안개' }, snow: { name: '눈' }, drystorm: { name: '마른 뇌우' },
};
const rfOf = S => S.rainF || 1;
G.tickWeather = function () {
  const S = G.S, w = S.weather, out = G.outTemp();
  if (S.tick >= w.until) {
    const s = G.season();
    const tbl = [[['clear', 5], ['rain', 3], ['fog', 1], ['storm', 1]], [['clear', 6], ['rain', 2], ['storm', 1.5], ['fog', 0.5]],
      [['clear', 4], ['rain', 3.5], ['fog', 1.5], ['storm', 1]], [['clear', 4.5], ['snow', 4.5], ['fog', 1]]][s].slice();
    if (s === 1) tbl.push(['drystorm', 0.7 / rfOf(S)]);
    const rf = S.rainF || 1;
    let k = G.wpick(tbl, x => x[0] === 'clear' ? x[1] / Math.sqrt(rf) : x[0] === 'fog' || x[0] === 'drystorm' ? x[1] : x[1] * rf)[0];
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
const THREATS = G.THREATS = [
  { k: 'raid', w: 6, day: 0 }, { k: 'siege', w: 0.8, day: 20, pts: 260 },
  { k: 'undead', w: 1.1, day: 14 }, { k: 'wolves', w: 1, day: 6 }, { k: 'troll', w: 0.7, day: 16, pts: 170 },
  { k: 'wyrm', w: 0.5, day: 30, pts: 650 }, { k: 'plague', w: 0.5, day: 8 },
];
G.fireThreat = function (force) {
  const S = G.S, day = G.day(), pts = G.threatPoints();
  const cand = THREATS.filter(t => day >= t.day && pts >= (t.pts || 0) && !(t.k === 'wyrm' && S.story.last.wyrm && S.tick - S.story.last.wyrm < G.DAY * 40));
  const t = force ? THREATS.find(x => x.k === force) : G.wpick(cand, x => x.w);
  if (!t) return;
  S.story.threats++; S.story.last[t.k] = S.tick;
  if (G.THREAT_FN && G.THREAT_FN[t.k]) return G.THREAT_FN[t.k](pts);
  if (t.k === 'plague') return G.evPlague();
  if (t.k === 'undead') return G.evEclipse(pts);
  if (t.k === 'wolves') return G.evPack(pts);
  if (t.k === 'troll') return G.evBeast('troll', pts);
  if (t.k === 'wyrm') return G.evBeast('wyrm', pts);
  if (t.k === 'siege') return G.factionRaid(pts * 1.4, true);
  return G.factionRaid(pts);
};
/* 적대 세력 가운데 하나가 쳐들어온다(가까운 정착지가 많을수록 자주) */
G.factionRaid = function (pts, siege) {
  const S = G.S, day = G.day(), pl = S.planet ? G.genPlanet(S.planet.seed, S.planet.n, S.planet) : null;
  const near = f => { if (!pl || S.planet.site == null) return 1; let n = 0; for (const st of S.setl) if (st.f === f.id && G.angDist(pl, st.t, S.planet.site) < 0.6) n++; return 1 + n; };
  const hostile = S.facs.filter(f => G.facRel(f) === 'hostile' && G.FTYPES[f.type].raid && day >= (G.FTYPES[f.type].minDay || 0));
  if (!hostile.length) return G.evRaid('goblin', pts);
  const f = G.wpick(hostile, f => (-f.gw + 10) * near(f));
  return G.evRaid(G.FTYPES[f.type].raid, pts, false, f, siege);
};
const RAID_POOL = {
  goblin: { name: '고블린 약탈대', kinds: [['goblin', 1]], text: '숲에서 고블린 무리가 나타났습니다. 마을의 식량과 쇠붙이를 노립니다.' },
  bandit: { name: '산적 떼', kinds: [['bandit', 3], ['goblin', 1]], text: '제국에서 쫓겨난 산적들이 변경으로 흘러들었습니다. 무장한 그들은 자비가 없습니다.' },
  orc: { name: '오크 전투대', kinds: [['orc', 3], ['goblin', 2]], text: '북쪽 고원의 오크 전투대가 북을 울리며 다가옵니다. 도끼와 쇠뇌로 무장했습니다.' },
  dwarf: { name: '난쟁이 전사단', kinds: [['dwarf', 1]], text: '원한을 품은 난쟁이 씨족이 도끼와 석궁을 들고 내려왔습니다. 단단한 갑옷을 입었습니다.' },
  elf: { name: '엘프 궁수대', kinds: [['elf', 1]], text: '숲엘프 궁수들이 소리 없이 다가옵니다. 멀리서 정확하게 쏩니다.' },
};
G.evRaid = function (k, pts, quiet, f, siege) {
  const S = G.S, R = RAID_POOL[k], at = G.edgeSpawn(true);
  const L = { id: S.nextId++, type: 'raid', name: f ? f.name + (siege ? ' 공성군' : ' 습격대') : R.name, stage: 'stage', at, goAt: S.tick + Math.round(siege ? G.DAY * 0.7 : G.TPH * G.rf(0.6, 2)), members: [], n0: 0, fid: f ? f.id : null };
  let left = pts;
  while (left > 0 && L.members.length < 40) {
    const kk = G.wpick(R.kinds, x => (G.KINDS[x[0]].pts <= left + 12 ? x[1] : 0));
    if (!kk) break;
    const kind = kk[0]; left -= G.KINDS[kind].pts;
    const p = G.spawnKind(kind, 'enemy', G.nearSpot(at, 3), { lord: L.id, fid: L.fid });
    L.members.push(p.id);
  }
  if (!L.members.length) { const p = G.spawnKind(R.kinds[0][0], 'enemy', at, { lord: L.id }); L.members.push(p.id); }
  L.n0 = L.members.length; S.lords.push(L); S.stats.raids++;
  if (!quiet) G.letter({ title: (siege ? '공성: ' : '습격: ') + L.name, kind: 'danger', danger: true, at, text: `${R.text}${siege ? '\n이번엔 진지를 치고 반나절 넘게 병력을 모은 뒤 한꺼번에 덮칩니다. 그 사이에 방어를 굳히세요.' : ''}\n\n${L.n0}명이 지도 가장자리에 모이고 있습니다. 곧 쳐들어옵니다.\n정착민을 선택해 징집(R)하고, 문과 벽 뒤에서 맞서세요.` });
  return L;
};
G.evPack = function (pts) {
  const S = G.S, at = G.edgeSpawn(true), sp = ['jungle', 'swamp'].includes(S.biome) ? 'spider' : 'wolf';
  const n = G.clamp(Math.round(pts / (sp === 'spider' ? 50 : 42)), 2, 12), nm = sp === 'spider' ? '거대 거미 떼' : '굶주린 늑대 떼';
  const L = { id: S.nextId++, type: 'manhunt', name: nm, stage: 'assault', at, members: [], n0: n, until: S.tick + G.DAY * 1.5 };
  for (let k = 0; k < n; k++) { const p = G.spawnKind(sp, 'enemy', G.nearSpot(at, 3), { lord: L.id }); L.members.push(p.id); }
  S.lords.push(L);
  G.letter({ title: nm, kind: 'danger', danger: true, at, text: `${nm.replace(' 떼', '')} ${n}마리가 몰려왔습니다. 눈에 보이는 사람은 모두 노립니다.\n문을 닫고 안에서 버티거나, 활로 맞서세요. 하루 반쯤 지나면 흩어집니다.` });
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

const MINOR = G.MINOR = [
  { k: 'trader', w: 2.2, cd: 4 }, { k: 'wanderer', w: 0.8, cd: 6 }, { k: 'refugee', w: 0.5, day: 5, cd: 8 },
  { k: 'coldsnap', w: 1, seasons: [2, 3], cd: 8 }, { k: 'heatwave', w: 1, seasons: [1], cd: 8 }, { k: 'blight', w: 0.6, cd: 8 },
  { k: 'manastorm', w: 0.5, cd: 6 }, { k: 'starfall', w: 0.5, cd: 6 }, { k: 'herd', w: 0.6, cd: 4 }, { k: 'bard', w: 0.5, cd: 6 },
  { k: 'berries', w: 0.5, seasons: [0, 1], cd: 10 }, { k: 'supply', w: 0.45, cd: 8 },
  { k: 'request', w: 1.1, cd: 5, day: 3 }, { k: 'aurora', w: 0.5, cd: 10, seasons: [2, 3] }, { k: 'volcanic', w: 0.15, cd: 40, day: 15 },
  { k: 'flu', w: 0.5, cd: 10, day: 6 }, { k: 'animalpanic', w: 0.4, cd: 12, day: 8 }, { k: 'peace', w: 0.6, cd: 10 }, { k: 'allygift', w: 0.5, cd: 8 },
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
  request() {
    const S = G.S, fs = S.facs.filter(f => G.facRel(f) !== 'hostile' && !G.FTYPES[f.type].perm); if (!fs.length || S.quests.length >= 3) return;
    const f = G.pick(fs), wants = [['wood', 150, 300], ['stone', 100, 220], ['ration', 8, 20], ['medicine', 6, 12], ['iron', 50, 120], ['leather', 40, 90], ['ale', 10, 20], ['bread', 12, 30], ['fiber', 60, 140], ['meal', 10, 20], ['silver', 20, 50]];
    const [k, a, b] = G.pick(wants), n = G.ri(a, b);
    const q = { id: S.nextId++, f: f.id, k, n, gold: Math.round(G.ITEM[k].val * n * G.rf(1.5, 2.1) / 5) * 5, gw: G.ri(8, 15), until: S.tick + G.DAY * G.ri(5, 8) };
    S.quests.push(q);
    G.letter({ title: '도움 요청: ' + f.name, kind: 'info', text: `${f.name}에서 사자가 왔습니다. ${G.ITEM[k].name} ${n}개를 보내 주면 금화 ${q.gold}과 깊은 감사(호의 +${q.gw})로 보답하겠다고 합니다.\n${Math.round((q.until - S.tick) / G.DAY)}일 안에 "외교" 창에서 보낼 수 있습니다.` });
  },
  aurora() { for (const p of G.colonists()) G.addMem(p, 'aurora'); G.letter({ title: '오로라', kind: 'good', text: '밤하늘에 초록빛 커튼이 넘실거렸습니다. 모두 넋을 잃고 바라보았습니다.' }); },
  volcanic() {
    const S = G.S, d = G.DAY * G.rf(6, 10); S.ashSky = S.tick + d; S.tempMod = { v: -7, until: S.tick + d };
    G.letter({ title: '잿빛 하늘', kind: 'bad', text: '먼 화산이 터져 하늘이 재로 뒤덮였습니다. 며칠 동안 해가 흐리고 날이 춥습니다. 작물이 자라기 어렵습니다.' });
  },
  flu() {
    const cs = G.colonists().filter(p => !p.down); if (!cs.length) return;
    const vic = G.shuffle(cs.slice()).slice(0, Math.max(1, Math.round(cs.length * G.rf(0.3, 0.7))));
    for (const p of vic) G.addHed(p, 'flu', 0.1);
    G.letter({ title: '독감', kind: 'warn', text: `${vic.map(p => p.name.split(' ')[0]).join(', ')}이(가) 독감에 걸렸습니다. 역병보다 순하지만 치료받고 쉬면 더 빨리 낫습니다.` });
  },
  animalpanic() {
    const S = G.S, wild = S.pawns.filter(p => p.fac === 'wild' && !p.dead && !p.down && G.KINDS[p.kind].natural && G.KINDS[p.kind].hp >= 40);
    if (wild.length < 2) return;
    const kind = G.pick(wild).kind, grp = wild.filter(p => p.kind === kind).slice(0, 10);
    const L = { id: S.nextId++, type: 'manhunt', name: '광란한 ' + G.KINDS[kind].name, stage: 'assault', at: G.ptile(grp[0]), members: grp.map(p => p.id), n0: grp.length, until: S.tick + G.DAY };
    for (const p of grp) { p.fac = 'enemy'; p.lord = L.id; p.job = null; delete S.huntSet[p.id]; }
    S.lords.push(L);
    G.letter({ title: '광란한 ' + G.KINDS[kind].name, kind: 'danger', danger: true, at: L.at, text: `이상한 기운에 홀린 ${G.KINDS[kind].name} ${grp.length}마리가 사람을 공격하기 시작했습니다. 하루쯤 지나면 진정됩니다.` });
  },
  peace() {
    const S = G.S, fs = S.facs.filter(f => G.facRel(f) === 'hostile' && !G.FTYPES[f.type].perm); if (!fs.length) return;
    const f = G.pick(fs), cost = G.ri(150, 350);
    S.pendingPeace = { f: f.id, cost };
    G.letter({ title: '화친 제의: ' + f.name, kind: 'info', text: `${f.name}에서 사절이 왔습니다. 금화 ${cost}을 바치면 적대를 거두겠다고 합니다.`, choices: [{ label: `금화 ${cost}을 준다`, act: 'peace' }, { label: '거절한다', act: 'nop' }], auto: 1 });
  },
  allygift() {
    const S = G.S, fs = S.facs.filter(f => f.gw >= 60); if (!fs.length) return;
    const f = G.pick(fs), i = G.nearSpot(G.colonyCenter(), 5);
    const g = G.pick([['ration', 20], ['medicine', 10], ['iron', 80], ['silver', 40], ['chain', 1], ['longbow', 1], ['ironhelm', 2]]);
    G.dropItem(i, g[0], g[1]);
    G.letter({ title: '동맹의 선물', kind: 'good', at: i, text: `${f.name}에서 우정의 표시로 ${G.ITEM[g[0]].name} ${g[1]}을(를) 보내왔습니다.` });
  },
  trader() {
    const S = G.S, at = G.edgeSpawn(true), gather = G.nearSpot(G.colonyCenter(), 4);
    const fs = S.facs.filter(f => G.FTYPES[f.type].trader && G.facRel(f) !== 'hostile');
    const f = fs.length && G.chance(0.8) ? G.wpick(fs, f => f.gw + 60) : null;
    const L = { id: S.nextId++, type: 'trader', name: f ? f.name + ' 상단' : G.pick(['소금길 행상단', '은빛 마차 상단', '떠돌이 약초상 무리', '북부 모피 상단']), stage: 'stay', at: gather, members: [], n0: 0, until: S.tick + G.DAY * 1.4, fid: f ? f.id : null, ttype: f ? G.FTYPES[f.type].trader : 'wander' };
    const n = G.ri(2, 4);
    for (let k = 0; k < n; k++) { const kind = L.ttype === 'dwarf' ? 'dwarf' : L.ttype === 'elf' ? 'elf' : 'human'; const c = G.rollColonist(); const p = G.spawnPawn(Object.assign(c, { kind, fac: 'trader', lord: L.id }), G.nearSpot(at, 2)); if (kind !== 'human') p.look.skin = G.KINDS[kind].skin || p.look.skin; p.weapon = G.pick(kind === 'elf' ? ['longbow'] : ['spear', 'shortbow', 'sword']); p.armor = G.pick(['larmor', 'tunic', 'gambeson']); L.members.push(p.id); }
    L.n0 = n; L.stock = G.traderStock(L.ttype); L.gold = G.ri(400, 900);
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
G.ACTS.peace = function () {
  const S = G.S, pp = S.pendingPeace; if (!pp) return; S.pendingPeace = null;
  if (G.countItem('gold') < pp.cost) { G.msg('금화가 모자라 화친이 무산되었습니다.', 'bad'); return; }
  G.removeItems('gold', pp.cost); const f = G.fac(pp.f); if (f) { f.gw = Math.max(f.gw, 0); G.msg(`${f.name}과(와) 화친했습니다.`, 'good'); }
};
/* ───────────── 세력·호의 ───────────── */
G.fac = id => G.S.facs.find(f => f.id === id) || null;
G.facRel = f => f.gw <= -20 ? 'hostile' : f.gw >= 60 ? 'ally' : 'neutral';
G.REL = { hostile: '적대', neutral: '중립', ally: '동맹' };
G.goodwill = function (fid, d, why) {
  const f = G.fac(fid); if (!f || !d) return;
  const T = G.FTYPES[f.type], before = G.facRel(f);
  f.gw = G.clamp(f.gw + d, -100, T.perm ? -40 : 100); if (T.never) f.gw = Math.max(f.gw, -10);
  const after = G.facRel(f);
  if (why) G.msg(`${f.name} 호의 ${d > 0 ? '+' : ''}${d} (${why})`, d > 0 ? 'good' : 'warn');
  if (before !== after) G.letter({ title: `${f.name}: ${G.REL[after]}`, kind: after === 'hostile' ? 'bad' : 'good', text: after === 'hostile' ? `${f.name}이(가) 우리를 적으로 여기게 되었습니다. 습격해 올 수 있습니다.` : after === 'ally' ? `${f.name}이(가) 우리를 동맹으로 받아들였습니다. 외교 창에서 지원군을 부를 수 있습니다.` : `${f.name}과(와)의 관계가 중립이 되었습니다.` });
};
G.gift = function (fid, n) {
  const f = G.fac(fid); if (!f) return '세력이 없습니다';
  if (G.countItem('gold') < n) return '금화가 모자랍니다';
  if (G.FTYPES[f.type].perm) return '이 세력은 선물을 받지 않습니다';
  G.removeItems('gold', n); G.goodwill(fid, Math.min(15, Math.round(n / 25)), '금화 선물'); return '';
};
G.fulfillQuest = function (qid) {
  const S = G.S, q = S.quests.find(x => x.id === qid); if (!q) return '의뢰가 없습니다';
  if ((G.colonyStock()[q.k] || 0) < q.n) return G.ITEM[q.k].name + '이(가) 모자랍니다';
  G.removeItems(q.k, q.n); G.dropItem(G.nearSpot(G.colonyCenter(), 4), 'gold', q.gold);
  G.goodwill(q.f, q.gw, '의뢰 완수'); S.quests = S.quests.filter(x => x !== q);
  G.msg(`의뢰를 완수했습니다. 금화 ${q.gold}을 받았습니다.`, 'good'); return '';
};
G.callAid = function (fid) {
  const S = G.S, f = G.fac(fid); if (!f || f.gw < 60) return '동맹 세력만 지원군을 보냅니다';
  if (S.tick < S.aidAt) return `다음 지원까지 ${G.durText(S.aidAt - S.tick)}`;
  const at = G.edgeSpawn(true), kind = f.type === 'dwarves' ? 'dwarf' : f.type === 'elves' ? 'elf' : 'human';
  const L = { id: S.nextId++, type: 'aid', name: f.name + ' 지원군', stage: 'stay', at: G.nearSpot(G.colonyCenter(), 5), members: [], n0: 0, until: S.tick + G.DAY * 1.5, fid };
  const n = G.ri(3, 5);
  for (let k = 0; k < n; k++) {
    const c = G.rollColonist(); const p = G.spawnPawn(Object.assign(c, { kind, fac: 'ally', lord: L.id }), G.nearSpot(at, 2));
    p.weapon = kind === 'elf' ? 'longbow' : kind === 'dwarf' ? G.pick(['axe', 'crossbow']) : G.pick(['sword', 'longbow', 'halberd']);
    p.armor = 'chain'; p.helm = kind === 'elf' ? null : 'ironhelm'; p.sk.melee.lv = Math.max(p.sk.melee.lv, 7); p.sk.shoot.lv = Math.max(p.sk.shoot.lv, 7);
    L.members.push(p.id);
  }
  L.n0 = n; S.lords.push(L); S.aidAt = S.tick + G.DAY * 6; f.gw -= 20;
  G.letter({ title: '지원군 도착', kind: 'good', at, text: `${f.name}에서 병사 ${n}명을 보냈습니다. 하루 반 동안 마을을 지킵니다.` });
  return '';
};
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
  C.ruinSleep = !!(S.ruins && S.lords.some(l => l.type === 'guardian' && l.stage === 'sleep'));
  if (S.pendingEclipse && S.tick >= S.pendingEclipse.at) G.startEclipse();
  const ableCol = G.colonists().filter(p => !p.down).length;
  for (const L of S.lords) {
    const mem = L.members.map(id => S.pawns.find(p => p.id === id)).filter(p => p && !p.dead && (p.fac === 'enemy' || ['trader', 'aid', 'migrate'].includes(L.type)));
    if (L.type === 'guardian' && L.stage === 'sleep') { if (!mem.length) L.done = true; continue; }
    const able = mem.filter(p => !p.down);
    if (!able.length) {
      L.done = true;
      if (['raid', 'manhunt', 'beast', 'undead', 'guardian'].includes(L.type) && L.stage !== 'flee') {
        for (const p of G.colonists()) G.addMem(p, 'victory');
        G.msg(`${L.name}을(를) 물리쳤습니다!`, 'good');
      }
      if (L.type === 'trader' && S.trader === L.id) S.trader = null;
      if (L.type === 'guardian') { for (const it of S.items.values()) if (it.ruin) it.forb = false; G.msg('유적의 보물을 이제 가져올 수 있습니다.', 'good'); }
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
    } else if (L.type === 'aid') {
      if (S.tick >= L.until && L.stage !== 'leave') { L.stage = 'leave'; G.msg(`${L.name}이(가) 돌아갑니다.`, 'info'); }
    } else if (L.type === 'trader') {
      if (S.tick >= L.until && L.stage !== 'leave') { L.stage = 'leave'; if (S.trader === L.id) S.trader = null; G.msg(`${L.name}이(가) 떠납니다.`, 'info'); }
    }
  }
  S.lords = S.lords.filter(L => !L.done);
  for (const q of S.quests) if (S.tick > q.until) { q.gone = true; G.goodwill(q.f, -3, '의뢰 기한 넘김'); }
  S.quests = S.quests.filter(q => !q.gone);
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
G.traderStock = function (type) {
  const st = {};
  const add = (k, a, b) => { if (G.ITEM[k]) st[k] = (st[k] || 0) + G.ri(a, b); };
  add('ration', 6, 16); add('grain', 30, 80); add('wood', 60, 160); add('stone', 30, 80); add('iron', 30, 110);
  add('silver', 10, 40); add('leather', 20, 60); add('fiber', 20, 60); add('medicine', 4, 12); add('herbs', 10, 30);
  if (G.chance(0.7)) add('mana', 3, 10); if (G.chance(0.5)) add('potion', 1, 3); if (G.chance(0.6)) add('ale', 6, 16); if (G.chance(0.4)) add('wool', 20, 50);
  const ws = Object.keys(G.WEAPON).filter(k => k !== 'fists'), as = Object.keys(G.APPAREL).filter(k => k !== 'rags' && k !== 'scalemail'), hs = Object.keys(G.HELM).filter(k => k !== 'hood');
  for (let k = 0; k < G.ri(2, 4); k++) add(G.pick(ws), 1, 1);
  for (let k = 0; k < G.ri(1, 3); k++) add(G.pick(as), 1, 1);
  add(G.pick(hs), 1, 1);
  if (type === 'dwarf') { add('iron', 60, 140); add('stone', 50, 120); add(G.pick(['sword', 'axe', 'mace', 'crossbow']), 1, 2); add(G.pick(['chain', 'ironhelm', 'greathelm']), 1, 1); }
  if (type === 'elf') { add('medicine', 8, 16); add('herbs', 30, 60); add('potion', 1, 4); add('longbow', 1, 2); add('mana', 5, 12); add(G.pick(['rapier', 'robe', 'wizhat']), 1, 1); }
  if (type === 'kingdom') { add('ration', 10, 30); add('bread', 10, 20); add(G.pick(['chain', 'plate', 'greathelm']), 1, 1); add('silver', 20, 50); add('wine', 4, 10); }
  if (type === 'wander') { add('leather', 40, 80); add('fur', 1, 2); add('furhat', 1, 2); }
  return st;
};
G.bestTrader = function () { const cs = G.colonists().filter(p => !p.down); return cs.sort((a, b) => G.lv(b, 'social') - G.lv(a, 'social'))[0] || null; };
G.price = function (k, buy) {
  const p = G.bestTrader(), s = p ? G.lv(p, 'social') : 0, v = G.ITEM[k].val || 1;
  return buy ? v * (1.45 - s * 0.014) : v * (0.55 + s * 0.012);
};
G.colonyStock = function () {
  const st = {}; for (const it of G.S.items.values()) { if (it.t === 'corpse' || it.t === 'carcass' || it.forb) continue; st[it.t] = (st[it.t] || 0) + it.n; }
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
  if (L.fid) { let v = 0; for (const k in deal) v += Math.abs(deal[k]) * (G.ITEM[k].val || 1); const g = Math.floor(v / 250); if (g > 0) G.goodwill(L.fid, Math.min(5, g), '교역'); }
  return '';
};

/* ───────────── 대봉화탑 ───────────── */
G.lightBeacon = function (b) {
  const S = G.S; if (S.beacon && S.beacon.lit) return;
  S.beacon = { lit: true, b: b.id, start: S.tick, end: S.tick + G.DAY * 10, wave: 0, next: S.tick + G.DAY * 1.2 };
  G.letter({ title: '대봉화가 타오른다', kind: 'warn', danger: true, text: '봉화가 하늘을 찌릅니다. 제국의 기사단이 열흘 뒤 도착할 것입니다.\n하지만 불빛은 변경의 모든 적도 불러들입니다. 탑이 무너지면 실패합니다. 버티세요!' });
};
G.beaconLost = function () {
  const S = G.S; S.beacon = null;
  G.letter({ title: '봉화가 꺼졌다', kind: 'bad', text: '대봉화탑이 무너졌습니다. 제국의 기사단은 오지 않습니다. 다시 세워 불을 붙여야 합니다.' });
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
    G.letter({ title: '제국의 깃발', kind: 'good', end: true, text: `열흘 밤낮을 버텨 낸 끝에, 제국 기사단의 깃발이 언덕 너머로 나타났습니다.\n\n${S.name}은(는) 이제 제국이 인정한 영지입니다. ${cs.map(p => p.name.split(' ')[0]).join(', ')} — 변경의 불씨를 지켜 낸 이름들입니다.\n\n개척 ${G.day()}일, 물리친 적 ${S.stats.kills}, 잃은 동료 ${S.stats.dead}.\n(계속 마을을 가꿀 수 있습니다.)` });
  }
};
})();
