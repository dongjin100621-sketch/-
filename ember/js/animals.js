/* 변경의 불씨 — 동물·죄수
   1. 자료: 새 동물·환수, 건초, 환수 조련 연구, 생각
   2. 길들인 동물: 배고픔·풀 뜯기·먹이, 성장, 산물(젖·털·알·허물), 경비·주인 따라가기·구조·운반·부비기
   3. 훈련(복종·경비·구조·운반)과 감퇴, 유대
   4. 번식: 암수·임신·출산·새끼
   5. 사육 일감: 훈련·젖 짜기/털 깎기·동물 치료
   6. 죄수: 처형·탈옥·몸값·설득의 영감
   7. 사건: 스스로 찾아온 짐승·가축 무리·환수 목격
   8. 새 게임·불러오기 */
(function () {
'use strict';
const G = globalThis.G, J = G.JOBS;
const add = (o, m) => { for (const k in m) o[k] = m[k]; };
const first = s => String(s || '').split(' ')[0];

/* ───────────── 1. 자료 ───────────── */
// trn: 훈련 가능 단계(0 불가·1 복종·2 복종/경비/구조·3 전부), gest: 임신 일수, litter: 한배 새끼 수, grow: 다 자라는 일수, how: 산물 거두는 방식
add(G.KINDS, {
  hound: { name: '사냥개', hp: 60, speed: 1.45, animal: true, size: 0.7, natural: { name: '이빨', dmg: 8, cd: 40 }, meat: 20, leather: 8, aggro: 0.3, col: '#8a6a48', tame: 0.25, eats: 'meat', trn: 3, gest: 4, litter: [2, 4], grow: 6 },
  horse: { name: '야생마', hp: 120, speed: 1.7, animal: true, size: 1.25, natural: { name: '발굽', dmg: 10, cd: 55 }, meat: 95, leather: 30, aggro: 0.15, col: '#6a4a30', tame: 0.5, eats: 'veg', trn: 3, gest: 8, grow: 12, carry: 120 },
  aurochs: { name: '오록스', hp: 140, speed: 0.85, animal: true, size: 1.35, natural: { name: '뿔', dmg: 13, cd: 60 }, meat: 130, leather: 35, aggro: 0.4, col: '#4a3a30', tame: 0.55, eats: 'veg', trn: 1, gest: 8, grow: 12, prod: { t: 'milk', n: 14, days: 1, how: 'milk' } },
  direwolf: { name: '다이어울프', hp: 110, speed: 1.5, animal: true, size: 1.1, natural: { name: '이빨', dmg: 16, cd: 45 }, meat: 45, leather: 22, aggro: 1, col: '#4a4a54', tame: 0.85, guard: true, eats: 'meat', trn: 3, gest: 6, litter: [1, 3], grow: 9, pts: 55 },
  griffin: { name: '그리핀', hp: 160, speed: 1.6, animal: true, size: 1.3, natural: { name: '부리와 발톱', dmg: 20, cd: 55 }, meat: 60, leather: 25, aggro: 0.8, col: '#c8a060', tame: 0.97, guard: true, eats: 'meat', trn: 3, gest: 12, grow: 16, req: 'beastlore', prod: { t: 'gfeather', n: 3, days: 8, how: 'shed' }, myth: true },
  unicorn: { name: '일각수', hp: 100, speed: 1.6, animal: true, size: 1.1, natural: { name: '뿔', dmg: 18, cd: 50 }, meat: 60, leather: 20, aggro: 0.6, col: '#f2eee8', tame: 0.97, eats: 'veg', trn: 2, gest: 12, grow: 16, req: 'beastlore', prod: { t: 'mana', n: 2, days: 4, how: 'shed' }, myth: true },
});
const TRN = { wolf: 3, bear: 2, boar: 1, deer: 1, rabbit: 0, reindeer: 2, grouse: 0, wildsheep: 1, goat: 1, camel: 2, fennec: 1, spider: 2 };
for (const k in TRN) if (G.KINDS[k]) G.KINDS[k].trn = TRN[k];
const HOW = { reindeer: 'milk', goat: 'milk', camel: 'milk', wildsheep: 'shear', grouse: 'lay' };
for (const k in HOW) if (G.KINDS[k] && G.KINDS[k].prod) G.KINDS[k].prod.how = HOW[k];
add(G.KINDS.grouse, { litter: [2, 4], gest: 3, grow: 4 });
add(G.KINDS.rabbit, { litter: [2, 5], gest: 3, grow: 4 });
add(G.KINDS.wildsheep, { gest: 6 }); add(G.KINDS.goat, { gest: 6 });
// 생물군계에 새 짐승을 섞는다
const BIO = { temperate: [['horse', 1], ['aurochs', 1], ['hound', 0.5], ['direwolf', 0.2], ['griffin', 0.12], ['unicorn', 0.1]], boreal: [['direwolf', 0.5], ['horse', 0.6], ['griffin', 0.12], ['unicorn', 0.06]], tundra: [['direwolf', 0.5], ['griffin', 0.08]], arid: [['horse', 1.5], ['hound', 0.5], ['griffin', 0.15]], jungle: [['unicorn', 0.06]], swamp: [['aurochs', 0.6]] };
for (const b in BIO) if (G.BIOMES[b]) G.BIOMES[b].animals.push(...BIO[b]);

add(G.ITEM, {
  hay: { name: '건초', cat: 'food', stack: 150, val: 0.5, anut: 0.05, raw: true, veg: true, rot: 90, desc: '짐승 먹이. 사람은 먹지 않는다.' },
  gfeather: { name: '그리핀 깃털', cat: 'mat', stack: 30, val: 30, desc: '귀한 교역품' },
});
G.FOOD_VEG.push('hay');
G.PLANT.push({ k: 'haygrass', name: '꼴풀', crop: true, grow: 6, yield: { hay: 24 }, work: 60, col: '#a8b860', desc: '짐승 먹이(건초). 빨리 자람' });
G.PLANT.forEach((p, i) => { if (p) G.PL[p.k] = i; });
G.CROPS = G.PLANT.filter(p => p && p.crop).map(p => p.k);
G.RESEARCH.beastlore = { name: '환수 조련', cost: 1800, req: ['husbandry'], desc: '그리핀·일각수 같은 환수를 길들일 수 있다' };
if (G.RESEARCH.husbandry) G.RESEARCH.husbandry.desc = '길들이기·훈련 성공률 상승, 동물 산물 +30%';

add(G.THOUGHT, {
  pet_bond: { name: '짐승과의 유대', v: 6, dur: 4 },
  bond_died: { name: '유대를 맺은 짐승의 죽음', v: -12, dur: 8 },
  nuzzled: { name: '짐승이 몸을 비볐다', v: 4, dur: 1, stack: 2 },
  executed: { name: '처형을 지켜봄', v: -4, dur: 4 },
  executioner: { name: '처형을 집행함', v: -7, dur: 5 },
  unicorn_seen: { name: '일각수의 기운', v: 4, dur: 1 },
  unicorn_slain: { name: '일각수를 죽였다', v: -8, dur: 6 },
  newborn: { name: '새 생명', v: 3, dur: 2 },
});

G.TRAIN = [
  { k: 'obed', name: '복종', lv: 1, steps: 3, desc: '주인이 소집되면 따라다닌다' },
  { k: 'guard', name: '경비', lv: 2, steps: 5, desc: '주인 곁이나 마을에서 적과 싸운다' },
  { k: 'rescue', name: '구조', lv: 2, steps: 5, desc: '쓰러진 정착민을 침대로 끌고 간다' },
  { k: 'haul', name: '운반', lv: 3, steps: 6, desc: '흩어진 물건을 비축소로 옮긴다' },
];
const TR = {}; for (const t of G.TRAIN) TR[t.k] = t;
G.canTrain = (K, k) => (K.trn || 0) >= TR[k].lv;
G.trained = (p, k) => !!(p.tr && (p.tr[k] || 0) >= TR[k].steps);
const PNAMES = ['바람', '보리', '구름', '밤톨', '얼룩이', '번개', '솔', '단풍', '모래', '꼬마', '그림자', '호박', '도토리', '눈송이', '깜이', '누렁이', '방울', '들풀', '서리', '머루', '달래', '부엉', '쑥', '은별'];
G.petName = () => { const used = new Set(G.S ? G.S.pawns.filter(p => p.pname && !p.dead).map(p => p.pname) : []); const free = PNAMES.filter(n => !used.has(n)); return free.length ? G.pick(free) : G.pick(PNAMES) + ' ' + G.ri(2, 9); };
G.petLabel = p => (p.pname ? p.pname + ' (' + G.KINDS[p.kind].name + ')' : G.KINDS[p.kind].name);
const adult = p => p.grow == null;
G.isAdult = adult;

/* ───────────── 2. 길들인 동물 ───────────── */
const MAX_PETS = 40;
const hungerPerTick = p => 1 / (2 * G.DAY) * (G.KINDS[p.kind].myth ? 0.7 : 1);
// 짐승이 먹을 수 있는 물건과 영양
function anut(K, t) {
  const d = G.ITEM[t]; if (!d) return 0;
  if (K.eats === 'meat') return t === 'carcass' ? 1 : G.FOOD_PROT.includes(t) || d.meal ? (d.nut || 0) : 0;
  if (d.anut) return d.anut;
  return G.FOOD_VEG.includes(t) || d.meal ? (d.nut || 0) : 0;
}
G.animalNut = anut;
const grazer = K => K.eats !== 'meat';
function canGraze(i) {
  const S = G.S;
  return S.plant[i] === G.PL.grass && S.growth[i] > 0.35 && G.season() !== 3 && G.tileTemp(i) > 0;
}
function areaOk(p, i) { return !p.area || G.inArea(p, i); }
function findGraze(p) {
  const S = G.S, W = S.W, x0 = Math.round(p.x), y0 = Math.round(p.y), from = G.ptile(p);
  let best = null, bd = 1e9;
  for (let k = 0; k < 40; k++) {
    const x = x0 + G.ri(-10, 10), y = y0 + G.ri(-10, 10); if (!G.inb(x, y)) continue;
    const i = x + y * W; if (!canGraze(i) || !G.standable(i) || !areaOk(p, i) || G.isRes('graze:' + i, p)) continue;
    const d = Math.abs(x - x0) + Math.abs(y - y0); if (d < bd && G.reachable(from, i)) { bd = d; best = i; }
  }
  return best;
}
J.graze = function (p, j) {
  const S = G.S;
  if (!canGraze(j.i)) return false;
  const r = G.goTo(p, j.i); if (r === -1) return false; if (r !== 1) return;
  j.w = (j.w || 0) + 1; if (j.w < 70) return;
  S.growth[j.i] = Math.max(0.02, S.growth[j.i] - 0.55); G.tileChanged && G.tileChanged(j.i, false);
  p.food = Math.min(1, p.food + 0.32); return true;
};
J.aeat = function (p, j) {
  const S = G.S, K = G.KINDS[p.kind], it = S.items.get(j.i);
  if (!it || !anut(K, it.t)) return false;
  const r = G.goTo(p, j.i); if (r === -1) return false; if (r !== 1) return;
  j.w = (j.w || 0) + 1; if (j.w < 50) return;
  if (it.t === 'carcass') { G.takeItem(j.i, 1); p.food = 1; return true; }
  const n = anut(K, it.t), need = Math.max(1, Math.ceil((1 - p.food) / n * (K.size || 1) * 0.5));
  const got = G.takeItem(j.i, Math.min(need, it.n)); if (!got) return false;
  p.food = Math.min(1, p.food + got.n * n / ((K.size || 1) * 0.5)); return true;
};
// 육식 짐승은 먹을 것이 없으면 작은 들짐승을 사냥한다
J.phunt = function (p, j) {
  const o = G.pawn(j.pid); if (!o || o.dead || o.fac !== 'wild') return true;
  if (o.down) { G.kill(o, p, '사냥'); return true; }
  if (G.inRange(p, o)) { G.tryAttack(p, o); return; }
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false;
  if ((j.t = (j.t || 0) + 1) > G.TPH * 3) return false;
};
// 수컷이 암컷을 찾아가 짝짓기한다
J.mate = function (p, j) {
  const o = G.pawn(j.pid); if (!o || o.dead || o.down || o.preg || o.fac !== 'pet') return true;
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
  j.w = (j.w || 0) + 1; if (j.w < 40) return;
  p.mateAt = G.S.tick + G.DAY * 0.5; if (G.bubble) G.bubble(p, '♥');
  if (G.chance(0.5)) G.impregnate(o, p);
  return true;
};
J.follow = function (p, j) {
  const m = G.pawn(j.pid); if (!m || m.dead || !m.drafted) return true;
  if (G.cheb(G.ptile(m), G.ptile(p)) <= 2) { j.idle = (j.idle || 0) + 1; return j.idle > 30 ? true : undefined; }
  const r = G.goTo(p, G.ptile(m), { adj: true, lazy: true }); if (r === -1) return false;
};
J.nuzzle = function (p, j) {
  const o = G.pawn(j.pid); if (!o || o.dead || o.down || o.drafted) return true;
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
  j.w = (j.w || 0) + 1; if (j.w < 40) return;
  G.addMem(o, 'nuzzled'); if (G.bubble) G.bubble(p, '♥');
  return true;
};
function petJob(p) {
  const S = G.S, K = G.KINDS[p.kind], from = G.ptile(p);
  // 주인이 소집되면 따라간다
  const m = p.master && G.pawn(p.master);
  if (m && !m.dead && m.drafted && G.trained(p, 'obed') && p.follow !== false) return { type: 'follow', pid: m.id };
  // 배고픔
  if (p.food < 0.45) {
    if (grazer(K)) { const i = findGraze(p); if (i != null) return { type: 'graze', i, res: ['graze:' + i] }; }
    const i = G.findItem(p, (it, ii) => anut(K, it.t) > 0 && areaOk(p, ii), 60);
    if (i != null) return { type: 'aeat', i, res: ['item:' + i] };
    if (K.eats === 'meat' && p.food < 0.2 && adult(p)) {
      let best = null, bd = 18;
      for (const o of S.pawns) { if (o.fac !== 'wild' || o.dead || G.KINDS[o.kind].hp > (K.hp || 60) * 0.8 || (G.KINDS[o.kind].aggro || 0) > 0.6) continue; const d = Math.abs(o.x - p.x) + Math.abs(o.y - p.y); if (d < bd) { bd = d; best = o; } }
      if (best) return { type: 'phunt', pid: best.id };
    }
  }
  // 짝짓기
  if (p.asex === 'm' && adult(p) && !p.noBreed && K.gest && S.tick >= (p.mateAt || 0) && G.chance(0.003) && S.pawns.filter(o => o.fac === 'pet' && !o.dead).length < MAX_PETS) {
    const f = S.pawns.find(o => o.fac === 'pet' && !o.dead && !o.down && o.kind === p.kind && o.asex === 'f' && adult(o) && !o.preg && !o.noBreed && o.food >= 0.3 && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) < 40);
    if (f) return { type: 'mate', pid: f.id };
  }
  // 구조
  if (G.trained(p, 'rescue') && (S.tick + p.id) % 30 === 0) {
    for (const o of G.colonists()) {
      if (!o.down || o.inBed || o.carriedBy || G.isRes('pat:' + o.id, p) || G.tdist(from, G.ptile(o)) > 45) continue;
      if (!G.reachable(from, G.ptile(o), true)) continue;
      const b = G.findBed(o, p);
      return { type: 'rescue', pid: o.id, b: b ? b.id : null, res: ['pat:' + o.id] };
    }
  }
  // 운반
  if (G.trained(p, 'haul') && adult(p) && (S.tick + p.id) % 90 === 0) {
    const W = S.W, cands = [];
    for (const [i, it] of S.items) {
      if (it.forb || it.t === 'corpse' || G.stockAccepts(i, it) || G.isRes('item:' + i, p)) continue;
      const d = Math.hypot(i % W - p.x, ((i / W) | 0) - p.y); if (d > 22 || !areaOk(p, i)) continue;
      cands.push([i, it, d]);
    }
    cands.sort((a, b) => a[2] - b[2]);
    for (const [i, it] of cands.slice(0, 5)) {
      if (!G.reachable(from, i)) continue;
      const to = G.findStore(p, it, i); if (to == null || G.isRes('cell:' + to, p)) continue;
      return { type: 'haul', from: i, to, t: it.t, res: ['item:' + i, 'cell:' + to] };
    }
  }
  // 부비기: 순한 짐승이 가끔 정착민에게 다가간다
  if ((K.tame || 0.5) < 0.65 && G.chance(0.0004)) {
    const cs = G.colonists().filter(o => !o.down && !o.drafted && G.tdist(from, G.ptile(o)) < 16);
    if (cs.length) return { type: 'nuzzle', pid: G.pick(cs).id };
  }
  // 어슬렁: 허용 구역이 있으면 그 안에서, 아니면 마을 근처
  if (G.chance(0.006)) {
    const W = S.W, c = p.area ? from : G.colonyCenter(), R = p.area ? 8 : 10;
    for (let k = 0; k < 8; k++) {
      const x = c % W + G.ri(-R, R), y = ((c / W) | 0) + G.ri(-R, R), i = x + y * W;
      if (G.inb(x, y) && G.standable(i) && areaOk(p, i) && G.reachable(from, i)) return { type: 'wander', to: i, s: 0 };
    }
  }
  return null;
}
function endPetJob(p) { p.job = null; G.unreserve(p); if (p.carry) G.dropCarry ? G.dropCarry(p) : (p.carry = null); if (p.carryPawn) { const o = G.pawn(p.carryPawn); if (o) o.carriedBy = null; p.carryPawn = null; } }
G.tickPet = function (p) {
  const S = G.S, K = G.KINDS[p.kind];
  if (p.down) { p.food = Math.max(0, p.food - hungerPerTick(p) * 0.5); if (p.job) endPetJob(p); return; }
  if (p.cd > 0) p.cd--;
  p.food = Math.max(0, (p.food == null ? 0.8 : p.food) - hungerPerTick(p));
  // 성장
  if (p.grow != null) { p.grow += 1 / ((K.grow || 8) * G.DAY); if (p.grow >= 1) { delete p.grow; G.msg(`${G.petLabel(p)}이(가) 다 자랐습니다.`, 'info', G.ptile(p)); } }
  // 산물: 젖·털은 사람이 거두고, 알·허물은 저절로 떨어진다
  if (K.prod && adult(p) && (K.prod.how !== 'milk' || p.asex === 'f')) {
    p.full = Math.min(1, (p.full || 0) + 1 / (K.prod.days * G.DAY) * (p.food > 0.1 ? 1 : 0.25));
    if (p.full >= 1 && (K.prod.how === 'lay' || K.prod.how === 'shed' || !K.prod.how)) {
      p.full = 0; G.dropItem(G.ptile(p), K.prod.t, Math.round(K.prod.n * (S.research.done.husbandry ? 1.3 : 1)));
    }
  }
  // 경비
  const guard = (K.guard || G.trained(p, 'guard')) && adult(p);
  if (guard && (S.tick + p.id) % 20 === 0) {
    const m = p.master && G.pawn(p.master), near = m && m.drafted && G.trained(p, 'obed') ? m : p;
    const o = G.nearestHostile(near, near === p ? 9 : 7, true); p.gtgt = o ? o.id : null;
  }
  // 경비 짐승이 아니면 적을 보고 달아난다
  if (!guard && (S.tick + p.id) % 20 === 0 && !(p.job && p.job.flee)) {
    const o = G.nearestHostile(p, 7, true);
    if (o) {
      const W = S.W, dx = Math.sign(p.x - o.x) || 1, dy = Math.sign(p.y - o.y) || 1;
      for (let k = 0; k < 6; k++) {
        const x = G.clamp(Math.round(p.x + dx * G.ri(8, 14)), 1, W - 2), y = G.clamp(Math.round(p.y + dy * G.ri(8, 14)), 1, S.H - 2), i = x + y * W;
        if (G.standable(i)) { endPetJob(p); p.job = { type: 'wander', to: i, s: 0, flee: true }; break; }
      }
    }
  }
  const t = p.gtgt && G.pawn(p.gtgt);
  if (t && !t.down && !t.dead) {
    if (p.job && p.job.type !== 'follow') endPetJob(p);
    if (G.inRange(p, t)) { G.tryAttack(p, t); return; }
    const r = G.goTo(p, G.ptile(t), { adj: true, lazy: true }); if (r === -1) p.gtgt = null; return;
  }
  if (p.hitBy && S.tick - p.hitT < 60) { const a = G.pawn(p.hitBy); if (a && G.hostile(p, a) && G.inRange(p, a)) { G.tryAttack(p, a); return; } }
  if (!p.job) {
    const j = petJob(p); if (!j) return;
    if (j.res) { let ok = true; for (const k of j.res) if (!G.reserve(p, k)) { ok = false; break; } if (!ok) { G.unreserve(p); return; } }
    j.s = j.s || 0; p.job = j;
  }
  const f = J[p.job.type]; if (!f) { endPetJob(p); return; }
  const r = f(p, p.job);
  if (r !== undefined) endPetJob(p);
};
// 어린 짐승은 몸집·체력이 작다
const _maxHP = G.maxHP;
G.maxHP = function (p) { const h = _maxHP(p); return p.grow != null ? h * (0.35 + 0.65 * p.grow) : h; };

/* ───────────── 3. 훈련과 유대 ───────────── */
G.trainWanted = function (p) {
  const K = G.KINDS[p.kind]; if (!p.trW || !adult(p)) return null;
  for (const t of G.TRAIN) {
    if (!p.trW[t.k] || !G.canTrain(K, t.k)) continue;
    if (t.k !== 'obed' && !G.trained(p, 'obed')) return G.canTrain(K, 'obed') ? 'obed' : null;
    if ((p.tr[t.k] || 0) < t.steps) return t.k;
  }
  return null;
};
function bondWith(p, c) {
  if (p.bond) return;
  p.bond = c.id; if (!p.master) p.master = c.id;
  G.addMem(c, 'pet_bond');
  G.letter({ title: '유대', kind: 'good', at: G.ptile(p), text: `${c.name}과(와) ${G.petLabel(p)} 사이에 깊은 유대가 생겼습니다.\n이 짐승은 ${first(c.name)}을(를) 주인으로 따르고, 훈련한 기술을 잘 잊지 않습니다. 짐승이 죽으면 ${first(c.name)}은(는) 크게 슬퍼합니다.` });
}
G.bondWith = bondWith;
J.train = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || o.fac !== 'pet' || o.down) return true;
  const K = G.KINDS[o.kind], food = K.eats === 'meat' ? G.FOOD_PROT : G.FOOD_VEG.filter(t => t !== 'hay').concat(['hay']);
  if (j.s === 0) {
    const src = G.findItem(p, it => food.includes(it.t)); if (src == null) return false;
    const r = G.goTo(p, src); if (r === -1) return false; if (r !== 1) return;
    p.carry = G.takeItem(src, 2); j.s = 1; return;
  }
  if (!p.carry) return false;
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = G.ptile(o); j.w = (j.w || 0) + G.workSpeed(p, 'animals'); if (j.w < 110) return;
  p.carry = null; o.trAt = S.tick + G.DAY * 0.12; o.trLast = S.tick;
  G.learn(p, 'animals', 70);
  const ch = G.clamp(0.22 + G.lv(p, 'animals') * 0.045 - (K.tame || 0.5) * 0.25, 0.05, 0.95) * (S.research.done.husbandry ? 1.2 : 1);
  if (G.chance(ch)) {
    o.tr[j.k] = (o.tr[j.k] || 0) + 1;
    if (G.fxText) G.fxText(o.x, o.y - 0.7, TR[j.k].name + ' ' + o.tr[j.k] + '/' + TR[j.k].steps, '#a8f0a8');
    if (o.tr[j.k] === TR[j.k].steps) G.msg(`${G.petLabel(o)}이(가) ${TR[j.k].name} 훈련을 마쳤습니다.`, 'good', G.ptile(o));
    if (!o.bond && G.chance(0.04 + G.lv(p, 'animals') * 0.003)) bondWith(o, p);
  } else if (G.fxText) G.fxText(o.x, o.y - 0.7, '훈련 실패', '#ffc0a0');
  return true;
};
// 하루에 한 번: 오래 훈련하지 않으면 잊는다(유대가 있으면 덜 잊는다)
function dayDecay(p) {
  const S = G.S, K = G.KINDS[p.kind]; if (!p.tr) return;
  if (S.tick - (p.trLast || 0) < G.DAY * 4) return;
  for (const t of G.TRAIN) {
    if (!(p.tr[t.k] > 0)) continue;
    if (G.chance((K.tame || 0.5) * 0.45 * (p.bond ? 0.4 : 1))) {
      const was = G.trained(p, t.k); p.tr[t.k]--;
      if (was) G.msg(`${G.petLabel(p)}이(가) ${t.name} 훈련을 조금 잊었습니다. 다시 훈련하면 됩니다.`, 'warn', G.ptile(p));
      break;
    }
  }
}

/* ───────────── 4. 번식 ───────────── */
G.impregnate = function (p, m) {
  const K = G.KINDS[p.kind]; if (p.preg || !K.gest) return;
  p.preg = { due: G.S.tick + K.gest * G.DAY, by: m.id };
  G.msg(`${G.petLabel(p)}이(가) 새끼를 뱄습니다. ${K.gest}일 뒤에 태어납니다.`, 'info', G.ptile(p));
};
function hourBreed(S, pets) {
  if (pets.length >= MAX_PETS) return;
  for (const p of pets) {
    if (p.asex !== 'f' || !adult(p) || p.preg || p.noBreed || p.down || p.food < 0.3) continue;
    const K = G.KINDS[p.kind]; if (!K.gest) continue;
    const m = pets.find(o => o.kind === p.kind && o.asex === 'm' && adult(o) && !o.noBreed && !o.down && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) < 10);
    if (!m || !G.chance(1 / (24 * 3))) continue;
    G.impregnate(p, m);
  }
  for (const p of pets) {
    if (!p.preg || S.tick < p.preg.due) continue;
    const K = G.KINDS[p.kind], [a, b] = K.litter || [1, 1], n = G.ri(a, b);
    p.preg = null;
    const names = [];
    for (let k = 0; k < n; k++) {
      const c = G.spawnKind(p.kind, 'pet', G.nearSpot(G.ptile(p), 2), { grow: 0, pname: G.petName(), food: 0.8, born: S.tick, mother: p.id, master: p.master || null, tr: {}, trW: {} });
      c.asex = G.chance(0.5) ? 'f' : 'm'; names.push(c.pname);
    }
    const verb = K.bird ? '알에서 새끼가 깨어났습니다' : '새끼를 낳았습니다';
    G.letter({ title: '새 생명', kind: 'good', at: G.ptile(p), text: `${G.petLabel(p)}이(가) ${verb}: ${names.join(', ')}.\n새끼는 ${K.grow || 8}일쯤 지나면 다 자랍니다. 그동안은 훈련·산물·번식이 되지 않습니다.` });
    for (const o of G.colonists()) G.addMem(o, 'newborn');
  }
}

/* ───────────── 5. 사육 일감 ───────────── */
J.gather = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || o.fac !== 'pet' || o.down || !(o.full >= 0.99)) return true;
  const K = G.KINDS[o.kind];
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = G.ptile(o); j.w = (j.w || 0) + G.workSpeed(p, 'animals'); if (j.w < 90 * (K.size || 1)) return;
  const n = Math.round(K.prod.n * (S.research.done.husbandry ? 1.3 : 1) * (0.85 + G.lv(p, 'animals') * 0.015));
  o.full = 0; G.dropItem(G.ptile(o), K.prod.t, n); G.learn(p, 'animals', 40);
  if (G.fxText) G.fxText(o.x, o.y - 0.7, G.ITEM[K.prod.t].name + ' +' + n, '#f0e0a0');
  return true;
};
const _animals = G.GIVERS.animals;
G.GIVERS.animals = function (p) {
  const S = G.S;
  // 환수는 연구 없이 길들이지 못한다
  if (S.tameSet) for (const id in S.tameSet) { const o = G.pawn(+id), K = o && G.KINDS[o.kind]; if (K && K.req && !S.research.done[K.req]) delete S.tameSet[id]; }
  const r = _animals(p); if (r) return r;
  const from = G.ptile(p), cands = [];
  for (const o of S.pawns) {
    if (o.fac !== 'pet' || o.dead || o.down) continue;
    const K = G.KINDS[o.kind], i = G.ptile(o);
    if (K.prod && (K.prod.how === 'milk' || K.prod.how === 'shear') && o.full >= 0.99) { cands.push({ i, o, t: 'gather', key: 'gat:' + o.id }); continue; }
    const k = S.tick >= (o.trAt || 0) && G.trainWanted(o);
    if (k) cands.push({ i, o, t: 'train', k, key: 'trn:' + o.id });
  }
  for (const o of S.pawns) if (o.fac === 'pet' && !o.dead && G.needsTend(o)) cands.push({ i: G.ptile(o), o, t: 'tend', key: 'tend:' + o.id });
  cands.sort((a, b) => G.tdist(from, a.i) - G.tdist(from, b.i));
  for (const c of cands) {
    if (G.isRes(c.key, p) || !G.reachable(from, c.i, true)) continue;
    if (c.t === 'train') { const K = G.KINDS[c.o.kind], food = K.eats === 'meat' ? G.FOOD_PROT : G.FOOD_VEG; if (G.findItem(p, it => food.includes(it.t)) == null) continue; }
    return { type: c.t, pid: c.o.id, k: c.k, key: c.key };
  }
  return null;
};
const _tame = J.tame;
J.tame = function (p, j) {
  const S = G.S, o = G.pawn(j.pid), K = o && G.KINDS[o.kind];
  if (K && K.req && !S.research.done[K.req]) { if (S.tameSet) delete S.tameSet[o.id]; return true; }
  const r = _tame(p, j);
  if (o && o.fac === 'pet' && !o.tr) { o.tr = {}; o.trW = { obed: G.canTrain(K, 'obed') }; o.food = Math.max(o.food, 0.6); if (G.chance(0.15)) bondWith(o, p); }
  return r;
};
// 길들인 짐승이 죽으면 유대를 맺은 사람이 슬퍼한다. 일각수를 죽이면 모두 꺼림칙하다.
const _kill = G.kill;
G.kill = function (p, src, why) {
  const was = !p.dead, pet = p.fac === 'pet', bond = p.bond, kind = p.kind;
  _kill(p, src, why);
  if (!was || !p.dead) return;
  if (pet && bond) { const c = G.pawn(bond); if (c && !c.dead) G.addMem(c, 'bond_died'); }
  if (kind === 'unicorn' && src && src.fac === 'col') for (const o of G.colonists()) G.addMem(o, 'unicorn_slain');
  for (const o of G.S.pawns) if (o.fac === 'pet' && o.master === p.id) o.master = null;
};
// 들짐승도 암수가 있다
const _spawnKind = G.spawnKind;
G.spawnKind = function (kind, fac, i, extra) {
  const p = _spawnKind(kind, fac, i, extra);
  if (G.KINDS[kind].animal && !p.asex) p.asex = G.chance(0.5) ? 'f' : 'm';
  return p;
};

/* ───────────── 6. 죄수 ───────────── */
const _warden = G.GIVERS.warden;
G.GIVERS.warden = function (p) {
  const S = G.S, from = G.ptile(p);
  if (G.isViolent(p)) for (const o of S.pawns) {
    if (o.dead || o.fac !== 'prisoner' || o.pmode !== 'execute') continue;
    if (G.isRes('exe:' + o.id, p) || !G.reachable(from, G.ptile(o), true)) continue;
    return { type: 'execute', pid: o.id, key: 'exe:' + o.id };
  }
  return _warden(p);
};
J.execute = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  if (!o || o.fac !== 'prisoner' || o.pmode !== 'execute') return true;
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = G.ptile(o); j.w = (j.w || 0) + 1; if (j.w < 70) return;
  const fid = o.fid, nm = o.name;
  G.kill(o, p, '처형');
  for (const c of G.colonists()) G.addMem(c, c === p ? 'executioner' : 'executed');
  if (fid) G.goodwill(fid, -15, '죄수 처형');
  G.letter({ title: '처형', kind: 'bad', at: G.ptile(p), text: `${first(p.name)}이(가) 죄수 ${nm}을(를) 처형했습니다.${fid ? '\n그가 속했던 세력이 이 일을 잊지 않을 것입니다.' : ''}` });
  return true;
};
// 처형 대상에게는 설득하러 가지 않는다. 설득의 영감이 있으면 반드시 영입한다.
const _chat = J.chat;
J.chat = function (p, j) {
  const o = G.pawn(j.pid); if (o && o.pmode === 'execute') return true;
  const r = _chat(p, j);
  if (r === true && o && o.fac === 'prisoner' && o.pmode === 'recruit' && G.KINDS[o.kind].humanoid && G.insp && G.insp(p, 'talk') && j.w >= 120) {
    o.resist = 0; p.inspire = null; G.recruit(o);
    G.msg(`${first(p.name)}의 설득의 영감 — ${o.name}이(가) 마음을 열고 합류했습니다!`, 'good', G.ptile(o));
  }
  return r;
};
if (G.INSP) G.INSP.talk = { name: '설득의 영감', desc: '다음 죄수 설득이 반드시 영입으로 이어진다', days: 4, ok: p => G.lv(p, 'social') >= 3 && G.S.pawns.some(o => o.fac === 'prisoner' && !o.dead) };
// 탈옥: 기분이 나쁘고 저항이 남은 죄수일수록 자주 시도한다. 같은 방 근처의 죄수가 함께 달아난다.
function hourPrisoners(S) {
  const pr = S.pawns.filter(o => o.fac === 'prisoner' && !o.dead);
  for (const o of pr) {
    if (o.down || o.carriedBy) continue;
    const per = 1 / (40 * 24) * (o.mood < 35 ? 2 : 1) * (o.resist > 0 ? 1 : 0.4) * (G.KINDS[o.kind].humanoid ? 1 : 0.5);
    if (!(S.tick > (o.capT || 0) + G.DAY * 2) || !G.chance(per)) continue;
    const grp = pr.filter(q => !q.down && !q.carriedBy && Math.abs(q.x - o.x) + Math.abs(q.y - o.y) < 9);
    for (const q of grp) {
      q.fac = 'enemy'; q.escapee = true; q.lord = null; q.job = null; q.inBed = null; q.bed = null; q.pmode = null; q.path = null;
      G.unreserve(q);
    }
    G.letter({ title: '탈옥!', kind: 'danger', danger: true, at: G.ptile(o), text: `${grp.map(q => q.name).join(', ')}이(가) 감옥을 부수고 달아납니다!\n붙잡으려면 쓰러뜨린 뒤 다시 포획해야 합니다.` });
    break;
  }
  // 몸값 제안
  for (const o of pr) {
    if (!o.fid || !G.KINDS[o.kind].humanoid || !G.fac(o.fid)) continue;
    if (o.ransomAt == null) { o.ransomAt = S.tick + G.DAY * G.rf(2, 5); continue; }
    if (S.tick < o.ransomAt) continue;
    o.ransomAt = S.tick + G.DAY * G.rf(6, 10);
    const f = G.fac(o.fid), gold = G.ransomOf(o);
    G.letter({ title: '몸값 제안: ' + f.name, kind: 'info', at: G.ptile(o), text: `${f.name}에서 전령이 왔습니다. 죄수 ${o.name}을(를) 돌려주면 금화 ${gold}을 내겠다고 합니다.\n받아들이면 죄수는 떠나고 호의가 조금 오릅니다.`, choices: [{ label: `금화 ${gold}에 넘긴다`, act: 'ransom', args: { pid: o.id, gold } }, { label: '거절한다', act: 'nop' }], auto: 1 });
  }
}
G.ransomOf = function (o) {
  let s = 0; if (o.sk) for (const k in o.sk) s += o.sk[k].lv || 0;
  return Math.round((80 + s * 7 + (G.KINDS[o.kind].pts || 30)) / 5) * 5;
};
G.ACTS.ransom = function (a) {
  const S = G.S, o = G.pawn(a.pid);
  if (!o || o.dead || o.fac !== 'prisoner') { G.msg('몸값 거래가 무산되었습니다 — 죄수가 더는 없습니다.', 'bad'); return; }
  G.dropItem(G.nearSpot(G.colonyCenter(), 5), 'gold', a.gold);
  o.fac = 'visitor'; o.lord = null; o.inBed = null; o.bed = null; o.flee = true; o.job = null;
  if (o.fid) G.goodwill(o.fid, 6, '몸값을 받고 죄수를 돌려줌');
  G.msg(`${o.name}을(를) 금화 ${a.gold}에 돌려보냈습니다.`, 'good', G.ptile(o));
};
const _tickHostile = G.tickHostile;
G.tickHostile = function (p) {
  if (!p.escapee) return _tickHostile(p);
  if (p.down || p.carriedBy) return;
  if (p.cd > 0) p.cd--;
  if (p.hitBy && G.S.tick - p.hitT < 90) { const a = G.pawn(p.hitBy); if (a && !a.down && G.inRange(p, a)) { G.tryAttack(p, a); return; } }
  G.leaveMap(p);
};
const _makePrisoner = G.makePrisoner;
G.makePrisoner = function (o, b) { o.escapee = false; _makePrisoner(o, b); o.capT = G.S.tick; o.ransomAt = null; };

/* ───────────── 7. 사건 ───────────── */
const TAMEABLE = () => Object.keys(G.KINDS).filter(k => { const K = G.KINDS[k]; return K.animal && K.tame != null && !K.req && k !== 'spider'; });
G.EV.selftame = function () {
  const S = G.S, kind = G.pick(TAMEABLE()), i = G.edgeSpawn(false);
  const p = G.spawnKind(kind, 'pet', i, { pname: G.petName(), food: 0.6, tr: {}, trW: { obed: G.canTrain(G.KINDS[kind], 'obed') } });
  G.letter({ title: '스스로 찾아온 짐승', kind: 'good', at: i, text: `${G.KINDS[kind].name} 한 마리가 마을에 스스로 찾아와 머물기로 했습니다. 이름은 ${p.pname}.` });
};
G.EV.farmanimals = function () {
  const kind = G.pick(['aurochs', 'goat', 'wildsheep', 'grouse', 'reindeer']), i = G.edgeSpawn(false), n = G.ri(2, 4), names = [];
  for (let k = 0; k < n; k++) { const p = G.spawnKind(kind, 'pet', G.nearSpot(i, 2), { pname: G.petName(), food: 0.7, tr: {}, trW: {} }); names.push(p.pname); }
  G.letter({ title: '떠돌이 가축', kind: 'good', at: i, text: `주인을 잃은 ${G.KINDS[kind].name} ${n}마리가 마을로 들어왔습니다: ${names.join(', ')}.\n먹이를 챙겨 주세요. 풀이 없는 겨울에는 건초나 곡물이 필요합니다.` });
};
G.EV.beastsight = function () {
  const kind = G.chance(0.5) ? 'unicorn' : 'griffin', i = G.edgeSpawn(false);
  G.spawnKind(kind, 'wild', i);
  const lore = G.S.research.done.beastlore;
  G.letter({ title: (kind === 'unicorn' ? '일각수' : '그리핀') + ' 목격', kind: 'info', at: i, text: kind === 'unicorn'
    ? `순백의 일각수가 숲 가장자리에 나타났습니다. 곁에 있는 사람의 마음이 맑아집니다.${lore ? '\n환수 조련을 익혔으니 길들여 볼 수 있습니다.' : '\n길들이려면 「환수 조련」 연구가 필요합니다.'}\n함부로 사냥하면 모두가 꺼림칙해합니다.`
    : `거대한 그리핀이 하늘에서 내려와 쉬고 있습니다. 성나면 몹시 위험합니다.${lore ? '\n환수 조련을 익혔으니 길들여 볼 수 있습니다.' : '\n길들이려면 「환수 조련」 연구가 필요합니다.'}` });
};
if (G.MINOR) G.MINOR.push({ k: 'selftame', w: 0.35, cd: 10, day: 4 }, { k: 'farmanimals', w: 0.3, cd: 14, day: 6 }, { k: 'beastsight', w: 0.22, cd: 20, day: 10 });

/* ───────────── 시간마다 ───────────── */
G.HOUR_HOOKS.push(function () {
  const S = G.S, pets = S.pawns.filter(p => p.fac === 'pet' && !p.dead);
  for (const p of pets) {
    if (!p.tr) p.tr = {}; if (!p.trW) p.trW = {};
    if (p.food <= 0.001) G.addHed(p, 'starve', 1 / 110);
    else { const h = G.hed(p, 'starve'); if (h) { h.sev -= 0.02; if (h.sev <= 0) h.done = true; } }
    if (p.master) { const m = G.pawn(p.master); if (!m || m.dead || m.fac !== 'col') p.master = null; }
  }
  if (Math.floor(G.hour()) === 6) for (const p of pets) dayDecay(p);
  hourBreed(S, pets);
  hourPrisoners(S);
  // 일각수 곁에 있으면 마음이 맑아진다
  const uni = S.pawns.filter(p => p.kind === 'unicorn' && !p.dead && !p.down && p.fac !== 'enemy');
  if (uni.length) for (const c of G.colonists()) if (uni.some(u => Math.abs(u.x - c.x) + Math.abs(u.y - c.y) < 8)) G.addMem(c, 'unicorn_seen');
});

/* ───────────── 8. 새 게임·불러오기 ───────────── */
function initAnimals(S) {
  for (const p of S.pawns) {
    if (p.dead) continue;
    const K = G.KINDS[p.kind];
    if (K.animal && !p.asex) p.asex = G.chance(0.5) ? 'f' : 'm';
    if (p.fac === 'pet') { if (!p.tr) p.tr = {}; if (!p.trW) p.trW = { obed: G.canTrain(K, 'obed') }; if (p.food == null) p.food = 0.8; if (p.full == null) p.full = Math.min(1, (p.prodT || 0) / ((K.prod ? K.prod.days : 1) * G.DAY)); }
  }
}
const _newGame = G.newGame;
G.newGame = function (o) {
  _newGame(o); const S = G.S; initAnimals(S);
  // 충직한 사냥개 한 마리와 함께 시작한다
  const c = G.colonists()[0];
  if (c) {
    const d = G.spawnKind('hound', 'pet', G.nearSpot(G.ptile(c), 2), { pname: G.pick(['누렁이', '방울', '바둑이', '번개']), food: 0.9, tr: { obed: 3 }, trW: { obed: true, guard: true }, master: c.id });
    d.asex = G.chance(0.5) ? 'f' : 'm';
  }
};
const _migrate = G.migrate;
G.migrate = function (S) { _migrate(S); G.S = S; initAnimals(S); };
})();
