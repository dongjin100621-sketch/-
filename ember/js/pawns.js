/* 변경의 불씨 — 인물·생물: 생성, 욕구, 건강(부상·출혈·질병·체온), 기분과 생각, 기술 성장, 죽음, 이동 */
(function () {
'use strict';
const G = globalThis.G;

const SKIN = ['#f1d2b6', '#e8bf9a', '#d9a77e', '#c08a63', '#9a6a48', '#7a4f34'];
const HAIR = ['#2b211b', '#4a3222', '#6b4a2a', '#9a6a36', '#c9a060', '#e0d0a0', '#8a2e1e', '#b8b0a8', '#1c1c24'];
const CLOTH = ['#7a6a4a', '#5a6a7a', '#6a4a5a', '#4a6a4a', '#7a5a3a', '#5a5a6a'];

G.HEDIFF = {
  plague: { name: '역병', tend: true },
  flu: { name: '독감', tend: true },
  hypo: { name: '저체온증' },
  heat: { name: '열사병' },
  starve: { name: '영양실조' },
};

G.pawn = id => G.S.pawns.find(p => p.id === id && !p.dead) || null;
G.colonists = () => G.S.pawns.filter(p => p.fac === 'col' && !p.dead);
G.kind = p => G.KINDS[p.kind];
G.lv = (p, k) => (p.sk && p.sk[k]) ? p.sk[k].lv : (G.KINDS[p.kind].animal || G.KINDS[p.kind].beast ? 6 : 0);
G.trait = (p, k) => !!(p.traits && p.traits.includes(k));
G.traitVal = function (p, key, def) {
  let v = def; if (!p.traits) return v;
  for (const t of p.traits) { const d = G.TRAITS[t]; if (d && typeof d[key] === 'number') v = def === 1 ? v * d[key] : v + d[key]; }
  return v;
};
G.canDo = (p, wk) => !(p.no && p.no.includes(wk)) && !(G.WORKS.find(w => w.k === wk).violent && G.trait(p, 'pacifist'));
G.isViolent = p => !G.trait(p, 'pacifist');

/* ───────────── 생성 ───────────── */
G.rollColonist = function (rng, exclude) {
  rng = rng || G.rnd;
  const S = G.S;
  const used = new Set((S && !exclude ? S.pawns.map(p => p.name.split(' ')[0]) : []).concat((exclude || []).map(n => n.split(' ')[0])));
  let name; for (let k = 0; k < 30; k++) { name = G.pick(G.NAMES, rng); if (!used.has(name)) break; }
  const ep = G.pick(G.EPITHET, rng); if (ep) name = name + ' ' + ep;
  const child = G.pick(G.STORIES.child, rng), adult = G.pick(G.STORIES.adult, rng);
  const sk = {};
  for (const s of G.SKILLS) {
    let lv = Math.floor(rng() * 4) + (child.sk[s.k] || 0) + (adult.sk[s.k] || 0) + (rng() < 0.3 ? Math.floor(rng() * 3) : 0);
    lv = G.clamp(lv, 0, 15);
    let pas = 0; const r = rng();
    if (lv >= 4 && r < 0.38) pas = r < 0.12 ? 2 : 1; else if (r < 0.08) pas = 1;
    sk[s.k] = { lv, xp: 0, pas };
  }
  const traits = []; const keys = Object.keys(G.TRAITS);
  const nt = rng() < 0.35 ? 1 : 2;
  while (traits.length < nt) {
    const t = G.pick(keys, rng); if (traits.includes(t)) continue;
    if (traits.some(o => G.TRAITS[o].x === t || G.TRAITS[t].x === o)) continue;
    traits.push(t);
  }
  const no = [...new Set([...(child.no || []), ...(adult.no || [])])];
  if (traits.includes('pacifist')) no.push('hunt');
  return {
    kind: 'human', fac: 'col', name, age: 18 + Math.floor(rng() * 42), sk, traits, no,
    story: { c: child.name, a: adult.name },
    look: { skin: G.pick(SKIN, rng), hair: G.pick(HAIR, rng), hs: Math.floor(rng() * 4), cloth: G.pick(CLOTH, rng), beard: rng() < 0.3 },
  };
};
G.basePawn = function (o) {
  const S = G.S;
  const p = Object.assign({
    id: S.nextId++, x: 0, y: 0, dir: 1, inj: [], hed: [], blood: 1, down: false, dead: false,
    food: 0.85, rest: 0.9, joy: 0.75, mood: 60, mem: [], job: null, carry: null, drafted: false, mental: null, cd: 0, bed: null,
    weapon: null, armor: null,
  }, o);
  if (p.fac === 'col') {
    p.prio = {};
    for (const w of G.WORKS) p.prio[w.k] = G.canDo(p, w.k) ? 3 : 0;
    const best = G.WORKS.filter(w => w.skill && G.canDo(p, w.k)).sort((a, b) => G.lv(p, b.skill) - G.lv(p, a.skill));
    for (const w of best.slice(0, 3)) if (G.lv(p, w.skill) >= 4) p.prio[w.k] = 2;
    if (G.canDo(p, 'doctor')) p.prio.doctor = Math.min(p.prio.doctor, G.lv(p, 'med') >= 3 ? 1 : 2);
    if (G.canDo(p, 'arcane') && G.lv(p, 'arcane') < 3) p.prio.arcane = 0;
  }
  return p;
};
G.spawnPawn = function (o, i) {
  const S = G.S; const p = G.basePawn(o);
  const x = i % S.W, y = (i / S.W) | 0; p.x = x; p.y = y;
  if (!G.standable(i)) G.nudge(p);
  S.pawns.push(p); return p;
};
/* 적·동물 */
G.spawnKind = function (kind, fac, i, extra) {
  const K = G.KINDS[kind];
  const o = Object.assign({ kind, fac, name: K.name }, extra || {});
  if (K.humanoid) {
    const [a, b] = K.sk || [2, 5];
    o.sk = { melee: { lv: G.ri(a, b) }, shoot: { lv: G.ri(a, b) }, arcane: { lv: 0 } };
    if (K.gear) { const g = G.wpick(K.gear, x => x[1]); o.weapon = g && g[0]; }
    if (K.armor) { const g = G.wpick(K.armor, x => x[1]); o.armor = g && g[0]; }
    if (K.helm) { const g = G.wpick(K.helm, x => x[1]); o.helm = g && g[0]; }
    o.look = { skin: K.skin || G.pick(SKIN), hair: G.pick(HAIR), hs: G.ri(0, 3), cloth: kind === 'bandit' ? '#7a2a2a' : '#5a4a3a', beard: G.chance(0.4) };
  }
  if (fac !== 'col') { o.food = 1; o.rest = 1; o.joy = 1; }
  return G.spawnPawn(o, i);
};

/* 죄수를 식구로: 사람형이면 이름·기술·특성을 새로 지어 붙인다 */
G.recruit = function (p) {
  const S = G.S, c = G.rollColonist();
  const K = G.KINDS[p.kind];
  const keepSk = p.sk || {};
  c.sk.melee.lv = Math.max(c.sk.melee.lv, (keepSk.melee || {}).lv || 0);
  c.sk.shoot.lv = Math.max(c.sk.shoot.lv, (keepSk.shoot || {}).lv || 0);
  Object.assign(p, { fac: 'col', name: c.name, sk: c.sk, traits: c.traits, no: c.no, age: c.age, story: { c: c.story.c, a: '전직 ' + K.name }, food: Math.max(p.food, 0.4), rest: 0.8, joy: 0.5, mood: 50, mem: [], lord: null, fid: null, resist: 0 });
  if (!p.look) p.look = c.look;
  p.prio = {}; for (const w of G.WORKS) p.prio[w.k] = G.canDo(p, w.k) ? 3 : 0;
  S.stats.joined++;
  for (const o of G.colonists()) if (o !== p) G.addMem(o, 'prisoner_joined');
  G.letter({ title: '죄수가 마을에 합류', kind: 'good', at: G.ptile(p), text: `${K.name} 출신 죄수가 마음을 열고 마을 사람이 되었습니다. 이제 ${p.name}(이)라 불립니다.\n잘하는 일: ${G.topSkills(p)}` });
};

/* ───────────── 기술 ───────────── */
G.skillF = (p, k) => 0.35 + G.lv(p, k) * 0.065;
G.learn = function (p, k, amt) {
  if (p.fac !== 'col' || !p.sk || !p.sk[k]) return;
  const s = p.sk[k]; if (s.lv >= 20) return;
  s.xp += amt * (s.pas === 2 ? 1.5 : s.pas === 1 ? 1 : 0.35);
  const need = 900 + s.lv * 180;
  if (s.xp >= need) { s.xp -= need; s.lv++; G.msg(`${p.name.split(' ')[0]}의 ${G.SK[k].name} 기술이 ${s.lv}이 되었습니다.`, 'good'); }
};
G.healthF = function (p) { return G.clamp(1 - G.pain(p) * 0.55, 0.2, 1); };
G.workSpeed = function (p, sk) {
  let s = (sk ? G.skillF(p, sk) : 1) * G.traitVal(p, 'work', 1) * G.healthF(p);
  if (sk === 'plant') s *= G.traitVal(p, 'plant', 1);
  if (sk === 'arcane') { s *= G.traitVal(p, 'arcane', 1); if (p.armor && G.APPAREL[p.armor].arcane) s *= G.APPAREL[p.armor].arcane; if (p.helm && G.HELM[p.helm].arcane) s *= G.HELM[p.helm].arcane; }
  if (p.mood < 20) s *= 0.85;
  return s;
};
G.moveSpeed = function (p) {
  const K = G.KINDS[p.kind];
  let s = 0.085 * (K.speed || 1) * G.traitVal(p, 'speed', 1);
  if (p.armor && G.APPAREL[p.armor].speed) s *= G.APPAREL[p.armor].speed;
  if (p.helm && G.HELM[p.helm].speed) s *= G.HELM[p.helm].speed;
  if (p.slowUntil > G.S.tick) s *= 0.5;
  if (!K.noPain) s *= G.clamp(1 - G.pain(p) * 0.45, 0.35, 1);
  if (p.carryPawn) s *= 0.7;
  if (G.S.weather.k === 'snow') s *= 0.9;
  return s;
};

/* ───────────── 건강 ───────────── */
G.maxHP = p => G.KINDS[p.kind].hp;
G.dmgSum = p => { let s = 0; for (const j of p.inj) s += j.d; return s; };
G.pain = function (p) {
  const K = G.KINDS[p.kind]; if (K.noPain) return 0;
  return G.clamp(G.dmgSum(p) / G.maxHP(p) * 1.25 * G.traitVal(p, 'painMul', 1), 0, 1.5);
};
G.hed = (p, k) => p.hed.find(h => h.k === k);
G.addHed = function (p, k, sev) {
  let h = G.hed(p, k); if (!h) { h = { k, sev: 0, imm: 0, tq: 0, tt: -1e9 }; p.hed.push(h); }
  h.sev = G.clamp(h.sev + sev, 0, 1); return h;
};
G.armorOf = p => 1 - (1 - (p.armor ? G.APPAREL[p.armor].armor : 0)) * (1 - (p.helm ? G.HELM[p.helm].armor : 0));
G.hurt = function (p, dmg, src, opts) {
  if (p.dead) return;
  const K = G.KINDS[p.kind];
  opts = opts || {};
  if (!opts.noArmor) dmg *= (1 - G.armorOf(p) * 0.8 * (1 - (opts.pierce || 0)));
  dmg *= G.traitVal(p, 'dmgTaken', 1);
  if (G.S.diff === 'peace' && p.fac === 'col') dmg *= 0.6;
  dmg = Math.max(1, Math.round(dmg));
  const last = p.inj[p.inj.length - 1];
  if (p.inj.length >= 10 && last) { last.d += dmg; last.tq = 0; last.bl += K.noBleed ? 0 : dmg * 1.7e-6; }
  else p.inj.push({ d: dmg, bl: K.noBleed ? 0 : dmg * 1.7e-6, tq: 0 });
  if (src) { p.hitBy = src.id; p.hitT = G.S.tick; }
  if (G.fxText) G.fxText(p.x, p.y - 0.6, '-' + dmg, p.fac === 'col' ? '#ff8a7a' : '#ffe08a');
  G.checkHealth(p, src);
};
G.checkHealth = function (p, src) {
  if (p.dead) return;
  const K = G.KINDS[p.kind], max = G.maxHP(p), dmg = G.dmgSum(p);
  let death = dmg >= max || p.blood <= 0.05, why = dmg >= max ? '상처' : p.blood <= 0.05 ? '과다 출혈' : '';
  for (const h of p.hed) if (h.sev >= 1) { death = true; why = G.HEDIFF[h.k].name; }
  if (death) { G.kill(p, src, why); return; }
  const wasDown = p.down;
  let down = !K.undead && (dmg >= max * 0.6 || G.pain(p) >= 0.85 || p.blood < 0.38);
  for (const h of p.hed) if (h.sev >= 0.62) down = true;
  if (K.undead && dmg >= max * 0.95) { G.kill(p, src); return; }
  p.down = down;
  if (down && !wasDown) {
    G.dropCarry(p);
    if (p.job) G.endJob(p);
    p.drafted = false; p.mental = null;
    if (p.fac === 'col') G.msg(`${p.name.split(' ')[0]}이(가) 쓰러졌습니다!`, 'danger', G.ptile(p));
    else if (p.fac === 'enemy' && !(G.S.capSet && G.S.capSet[p.id]) && G.chance(K.animal || K.beast ? 0.7 : 0.3)) { G.kill(p, src); return; }
    else if (p.fac === 'wild' && G.chance(0.6)) { G.kill(p, src); return; }
  }
};
G.kill = function (p, src, why) {
  if (p.dead) return;
  const S = G.S, K = G.KINDS[p.kind], i = G.ptile(p);
  p.dead = true; p.down = false;
  if (p.job) G.endJob(p);
  G.dropCarry(p);
  if (p.carriedBy) { const c = G.pawn(p.carriedBy); if (c) c.carryPawn = null; p.carriedBy = null; }
  if (p.carryPawn) { const c = G.pawn(p.carryPawn); if (c) c.carriedBy = null; p.carryPawn = null; }
  const qx = s => p.q && p.q[s] != null ? { q: p.q[s] } : undefined;
  if (p.weapon) G.dropItem(i, p.weapon, 1, qx('weapon'));
  if (p.armor && p.armor !== 'rags') G.dropItem(i, p.armor, 1, qx('armor'));
  if (p.helm && p.helm !== 'hood') G.dropItem(i, p.helm, 1, qx('helm'));
  if (!K.noCorpse) {
    if (K.humanoid) G.dropItem(i, 'corpse', 1, { name: p.name.split(' ')[0], kind: p.kind, fac: p.fac, rot: 0 });
    else if (K.meat) G.dropItem(i, 'carcass', 1, { kind: p.kind, rot: 0 });
  }
  if (K.scale) G.dropItem(i, 'scale', K.scale);
  if (K.undead && G.fxBurst) G.fxBurst(p.x, p.y, '#e8e2cf');
  G.unreserve(p);
  if (p.fac === 'col') {
    S.stats.dead++;
    const cause = src && src.name ? src.name : (why || '');
    S.fallen.push({ name: p.name, day: G.day(), why: cause });
    G.letter({ title: '죽음', text: `${p.name}이(가) 죽었습니다.${cause ? ' (' + cause + ')' : ''}\n변경의 땅이 또 한 사람을 삼켰습니다.`, kind: 'bad', at: i });
    for (const o of G.colonists()) G.addMem(o, 'col_died');
  } else if (p.fac === 'enemy') { S.stats.kills++; if (src && src.fac === 'col') G.learn(src, 'melee', 0); if (p.fid) G.goodwill(p.fid, -1, null); }
  else if (p.fac === 'pet') { G.msg(`길들인 ${K.name}${p.pname ? ' ' + p.pname : ''}이(가) 죽었습니다.`, 'bad', i); for (const o of G.colonists()) G.addMem(o, 'pet_died'); }
  else if (p.fac === 'prisoner') G.msg(`죄수 ${p.name}이(가) 죽었습니다.`, 'bad', i);
  if (S.capSet) delete S.capSet[p.id]; if (S.tameSet) delete S.tameSet[p.id];
  for (const o of S.pawns) if (o.hunt === p.id) o.hunt = null;
  if (S.huntSet) delete S.huntSet[p.id];
};
G.needsTend = function (p) {
  if (p.dead) return false;
  if (p.inj.some(j => !j.tq)) return true;
  for (const k of ['plague', 'flu']) { const pl = G.hed(p, k); if (pl && G.S.tick - pl.tt > G.DAY * 0.5) return true; }
  return false;
};
G.needsBedRest = p => G.needsTend(p) || G.pain(p) > 0.3 || !!G.hed(p, 'plague') || !!(G.hed(p, 'flu') && G.hed(p, 'flu').sev > 0.3) || p.blood < 0.6;
G.tend = function (p, doc, medK) {
  const med = medK ? (G.ITEM[medK].med || (medK === 'herbs' ? 0.25 : 0)) : 0;
  const self = doc && doc.id === p.id ? 0.7 : 1;
  const bedB = p.inBed && G.S.blds.get(p.inBed), medB = (bedB && G.BLD[bedB.t].med ? 0.12 : 0) + (G.S.research.done.medicine2 ? 0.15 : 0);
  const q = G.clamp((0.2 + medB + (doc ? G.lv(doc, 'med') : 0) * 0.035 + med * 0.55) * self * G.rf(0.85, 1.15), 0.1, 1);
  for (const j of p.inj) if (!j.tq) { j.tq = q; j.bl = 0; }
  for (const k of ['plague', 'flu']) { const pl = G.hed(p, k); if (pl) { pl.tq = q; pl.tt = G.S.tick; } }
  if (medK === 'potion') { for (const j of p.inj) j.d *= 0.6; p.blood = Math.min(1, p.blood + 0.25); }
  return q;
};
/* 매 틱: 출혈 */
G.tickBleed = function (p) {
  if (p.dead) return;
  let bl = 0; for (const j of p.inj) { if (j.bl) { bl += j.bl; j.bl *= 0.99985; if (j.bl < 1e-8) j.bl = 0; } }
  if (bl > 0) { p.blood -= bl; if (p.blood < 0.38 || p.blood <= 0.05) G.checkHealth(p); }
};
/* 매시간: 회복·질병·체온 */
G.tickHealthHour = function (p) {
  if (p.dead) return;
  const K = G.KINDS[p.kind], S = G.S;
  const bedB = p.inBed && S.blds.get(p.inBed), bed = p.inBed ? (bedB && G.BLD[bedB.t].med ? 2.2 : 1.5) : 1;
  for (const j of p.inj) j.d -= (j.tq ? 0.35 + j.tq * 0.75 : 0.1) * bed * (K.regen ? 6 : 1);
  p.inj = p.inj.filter(j => j.d > 0.05);
  if (!p.inj.some(j => j.bl > 0)) p.blood = Math.min(1, p.blood + 0.015 * bed);
  for (const h of p.hed) {
    if (h.k === 'flu') {
      const tended = S.tick - h.tt < G.DAY * 0.6;
      h.sev += 0.006 - (tended ? h.tq * 0.005 : 0);
      h.imm += 0.013 * (p.inBed ? 1.25 : 1);
      if (h.imm >= 1) { h.sev = 0; h.done = true; }
    }
    if (h.k === 'plague') {
      const tended = S.tick - h.tt < G.DAY * 0.6;
      h.sev += 0.012 - (tended ? h.tq * 0.009 : 0);
      h.imm += 0.0095 * (p.inBed ? 1.25 : 1) * (p.food > 0.25 ? 1 : 0.6);
      if (h.imm >= 1) { h.sev = 0; h.done = true; if (p.fac === 'col') G.msg(`${p.name.split(' ')[0]}이(가) 역병을 이겨냈습니다.`, 'good'); }
    }
  }
  if (p.fac === 'col' || p.fac === 'trader' || p.fac === 'visitor') {
    const t = G.tileTemp(G.ptile(p)), [mn, mx] = G.comfort(p);
    if (t < mn - 8) G.addHed(p, 'hypo', (mn - 8 - t) * 0.0025);
    else { const h = G.hed(p, 'hypo'); if (h) { h.sev -= t >= mn - 2 ? 0.12 : 0.05; if (h.sev <= 0) h.done = true; } }
    if (t > mx + 8) G.addHed(p, 'heat', (t - mx - 8) * 0.0025);
    else { const h = G.hed(p, 'heat'); if (h) { h.sev -= t <= mx ? 0.12 : 0.05; if (h.sev <= 0) h.done = true; } }
    if (p.food <= 0.001) G.addHed(p, 'starve', 1 / 110);
    else { const h = G.hed(p, 'starve'); if (h) { h.sev -= 0.02; if (h.sev <= 0) h.done = true; } }
  }
  p.hed = p.hed.filter(h => !h.done);
  if (p.down && !p.dead) {
    // 다시 일어서려면 쓰러지는 기준보다 넉넉히 나아야 한다(오르내림 방지)
    const max = G.maxHP(p); const down = G.dmgSum(p) >= max * 0.5 || G.pain(p) >= 0.72 || p.blood < 0.46 || p.hed.some(h => h.sev >= 0.55);
    if (!down) { p.down = false; if (p.fac === 'col') G.msg(`${p.name.split(' ')[0]}이(가) 다시 일어났습니다.`, 'good'); }
  }
  G.checkHealth(p);
};
G.comfort = function (p) {
  const ins = (p.armor ? G.APPAREL[p.armor].insul : 0) + (p.helm ? G.HELM[p.helm].insul : 0);
  return [12 - ins, 30 + (ins < 6 ? 2 : 0)];
};

/* ───────────── 기분 ───────────── */
G.addMem = function (p, k, mul) {
  const d = G.THOUGHT[k]; if (!d || p.fac !== 'col') return;
  const same = p.mem.filter(m => m.k === k);
  if (same.length >= (d.stack || 1)) { same[0].until = G.S.tick + d.dur * G.DAY; return; }
  p.mem.push({ k, until: G.S.tick + (d.dur || 1) * G.DAY, v: Math.round(d.v * (mul || 1)) });
};
G.situational = function (p) {
  const S = G.S, out = [];
  const add = k => out.push({ k, v: G.THOUGHT[k].v });
  if (p.food < 0.001) add('starving'); else if (p.food < 0.25) add('hungry');
  if (p.rest < 0.05) add('exhausted'); else if (p.rest < 0.2) add('tired');
  if (p.joy < 0.05) add('joyless'); else if (p.joy < 0.2) add('bored');
  const pn = G.pain(p); if (pn > 0.5) add('painbad'); else if (pn > 0.12) add('pain');
  const i = G.ptile(p), t = G.tileTemp(i), [mn, mx] = G.comfort(p);
  if (t < mn) add('cold'); else if (t > mx) add('hot');
  if ((S.weather.k === 'rain' || S.weather.k === 'storm') && !G.indoors(i)) add('soaked');
  if (S.eclipse && S.eclipse > S.tick) add('eclipse');
  if (S.beacon && S.beacon.lit) add('beacon');
  if (G.C.corpses > 0 && !G.trait(p, 'ascetic')) add('corpses');
  if (G.trait(p, 'brawler') && p.weapon && !G.WEAPON[p.weapon].melee) add('brawlerbow');
  if (p.bed) { const b = G.S.blds.get(p.bed); const r = b && G.roomAt(b.i); if (r && r.beds <= 1) { const im = G.impress(r); if (im >= 45) add('grand_room'); else if (im >= 22) add('nice_room'); } else if (r && r.beds > 4 && G.impress(r) < 10) add('ugly_room'); }
  if (G.S.ashSky > G.S.tick) add('ash_sky');
  return out;
};
G.thoughts = function (p) {
  const out = G.situational(p);
  for (const m of p.mem) out.push({ k: m.k, v: m.v, mem: true, until: m.until });
  return out;
};
G.moodTarget = function (p) {
  let v = 54 + (G.S.diff === 'peace' ? 10 : G.S.diff === 'harsh' ? -6 : 0);
  for (const t of G.thoughts(p)) v += t.v;
  v += G.traitVal(p, 'mood', 0);
  return G.clamp(v, 0, 100);
};
G.breakAt = p => [25 + G.traitVal(p, 'breakMod', 0), 10 + G.traitVal(p, 'breakMod', 0)];
G.tickMood = function (p) { // 60틱마다
  const S = G.S;
  p.mem = p.mem.filter(m => m.until > S.tick);
  const tg = G.moodTarget(p); p.moodT = tg;
  p.mood += (tg - p.mood) * 0.08;
};
G.tryBreak = function (p) { // 매시간
  if (p.mental || p.down || p.drafted) return;
  const [minor, major] = G.breakAt(p);
  let k = null;
  if (p.mood < major && G.chance(0.16)) k = G.pick(['tantrum', 'binge', 'daze']);
  else if (p.mood < minor && G.chance(0.05)) k = G.pick(['daze', 'binge', 'hide']);
  if (!k) return;
  if (p.job) G.endJob(p);
  p.mental = { k, until: G.S.tick + G.TPH * G.ri(5, 12) };
  G.letter({ title: '정신 붕괴: ' + G.MENTAL[k].name, text: `${p.name}이(가) 버티지 못하고 무너졌습니다 — ${G.MENTAL[k].desc}.\n기분을 끌어올릴 방법(식탁·침대·여가·좋은 음식)을 마련하세요.`, kind: 'warn', at: G.ptile(p) });
};

/* 매 틱 욕구 */
G.tickNeeds = function (p) {
  const sleeping = p.job && (p.job.type === 'sleep' || p.job.type === 'bedrest') && p.job.lying;
  p.food = Math.max(0, p.food - (1 / (1.6 * G.DAY)) * G.traitVal(p, 'hunger', 1) * (sleeping ? 0.5 : 1));
  if (!sleeping) p.rest = Math.max(0, p.rest - 1 / (19 * G.TPH));
  if (!(p.job && p.job.type === 'joy')) p.joy = Math.max(0, p.joy - 1 / (2.4 * G.DAY) * (sleeping ? 0.2 : 1));
};
G.sleepWindow = function (p) {
  const h = G.hour();
  if (G.trait(p, 'nightowl')) return h >= 10 && h < 18;
  return h >= 22 || h < 6;
};

/* ───────────── 이동 ───────────── */
/* 경로를 따라 한 틱 이동. 1 도착, 0 이동 중, -1 막힘, {bash:b} 부술 건물 */
G.stepMove = function (p, o) {
  const S = G.S, W = S.W;
  let spd = G.moveSpeed(p);
  const path = p.path;
  let tx, ty;
  if (!path || p.pi >= path.length) { tx = Math.round(p.x); ty = Math.round(p.y); }
  else {
    const ni = path[p.pi];
    tx = ni % W; ty = (ni / W) | 0;
    const c = G.moveCost(ni, o);
    if (!c) {
      const b = G.bldAt(ni);
      if (b && !b.bp && p.fac !== 'col' && !o.fly) return { bash: b };
      p.path = null; return -1;
    }
    if (o.bash && p.fac !== 'col' && !o.fly) { const b = G.bldAt(ni); if (b && !b.bp && (G.BLD[b.t].wall || G.BLD[b.t].block || G.BLD[b.t].door)) return { bash: b }; }
    spd /= Math.min(4, c);
  }
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (dx > 0.01) p.dir = 1; else if (dx < -0.01) p.dir = -1;
  if (d <= spd) {
    p.x = tx; p.y = ty;
    if (path && p.pi < path.length) {
      p.pi++;
      if (G.onEnter) G.onEnter(p, tx + ty * W);
      return p.pi >= path.length ? 1 : 0;
    }
    return 1;
  }
  p.x += dx / d * spd; p.y += dy / d * spd;
  return 0;
};
G.atGoal = function (p, to, o) {
  const i = G.ptile(p);
  const centered = Math.abs(p.x - Math.round(p.x)) < 0.02 && Math.abs(p.y - Math.round(p.y)) < 0.02;
  if (o.range) { const W = G.S.W; return Math.hypot(p.x - to % W, p.y - ((to / W) | 0)) <= o.range && (!o.los || G.los(i, to)); }
  if (!centered) return false;
  if (o.adj) { const d = G.cheb(i, to); return d === 1 || (d === 0 && !o.adjOnly); }
  return i === to;
};
/* to 로 간다. 1 도착, 0 이동 중, -1 실패 */
G.goTo = function (p, to, o) {
  o = o || {};
  const S = G.S;
  if (G.atGoal(p, to, o)) { p.path = null; return 1; }
  const key = (o.adj ? 'a' : '') + (o.adjOnly ? 'o' : '') + (o.range || '');
  const stale = !p.path || p.pathTo !== to || p.pathKey !== key;
  if (stale && !(p.path && o.lazy && S.tick < (p.repathAt || 0) && p.pi < p.path.length)) {
    const from = G.ptile(p);
    const mode = { adj: o.adj, adjOnly: o.adjOnly, range: o.range, los: o.los, bash: o.bash, fly: o.fly, fac: p.fac };
    if (p.fac === 'col' && !o.range && !G.reachable(from, to, o.adj)) return -1;
    const path = G.findPath(from, to, mode);
    if (!path) return -1;
    p.path = path; p.pi = 0; p.pathTo = to; p.pathKey = key; p.repathAt = S.tick + 40; p.pathMode = mode;
  }
  const r = G.stepMove(p, p.pathMode || { fac: p.fac });
  if (r === -1) { p.path = null; p.blockN = (p.blockN || 0) + 1; if (p.blockN > 6) { p.blockN = 0; return -1; } return 0; }
  if (r && r.bash) return r;
  if (r === 1 && G.atGoal(p, to, o)) { p.path = null; return 1; }
  if (r === 1) p.path = null;
  return 0;
};
G.dropCarry = function (p) {
  if (!p.carry) return;
  G.dropItem(G.ptile(p), p.carry.t, p.carry.n, p.carry);
  p.carry = null;
};
})();
