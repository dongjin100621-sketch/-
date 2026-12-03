/* 변경의 불씨 — 신앙: 다섯 신, 계율, 신앙심, 신앙의 힘과 기적, 의식(축일·장례·결혼 축복), 사제, 제단·성유물함, 순례자·계시 사건
   S.faith = { god, pre:{corpse,exec,drink,tree}, pts, priest, rit, cd:{}, festT, buff }, p.dev(신앙심 0~1) */
(function () {
'use strict';
const G = globalThis.G, J = G.JOBS;
const first = n => String(n || '').split(' ')[0];

/* ───────────── 신과 계율 ───────────── */
G.GODS = {
  luna:   { name: '은빛 달의 여신 루나리아', short: '루나리아', icon: '☽', col: '#b8c8f0', desc: '자비와 치유, 밤길의 수호자.', bonus: '치료가 더 잘 듣고, 밤에 기분 +2.', miracles: ['moonheal', 'stillnight', 'silverrain'], pre: { corpse: 'bury', exec: 'abhor', drink: 'free', tree: 'none' } },
  sol:    { name: '정오의 태양왕 솔반', short: '솔반', icon: '☀', col: '#f0d070', desc: '정의와 전쟁, 맹세의 신.', bonus: '근접·사격 +5%, 낮의 작업 속도 +5%.', miracles: ['smite', 'noonbless', 'lightshield'], pre: { corpse: 'burn', exec: 'justice', drink: 'free', tree: 'none' } },
  verda:  { name: '대지의 어머니 베르다', short: '베르다', icon: '⚘', col: '#a8d070', desc: '풍요와 수확, 어머니의 품.', bonus: '작물이 10% 빨리 자란다.', miracles: ['harvest', 'gentlerain', 'beastbless'], pre: { corpse: 'bury', exec: 'abhor', drink: 'free', tree: 'none' } },
  morg:   { name: '저승 문지기 모르그', short: '모르그', icon: '☠', col: '#a89ab8', desc: '죽음과 망자의 질서를 지키는 자.', bonus: '죽음의 슬픔이 절반으로 줄어든다.', miracles: ['deathward', 'bonelegion', 'reaper'], pre: { corpse: 'bury', exec: 'justice', drink: 'free', tree: 'none' } },
  wild:   { name: '오래된 숲의 정령들', short: '숲의 정령', icon: '♣', col: '#6ab070', desc: '짐승과 나무에 깃든 옛 정령.', bonus: '바깥에 있으면 기분 +3.', miracles: ['wildcall', 'mistveil', 'gentlerain'], pre: { corpse: 'any', exec: 'abhor', drink: 'forbidden', tree: 'sacred' } },
};
G.PRECEPTS = {
  corpse: { name: '시신', opts: { bury: '땅에 묻어야 한다', burn: '불로 보내야 한다', any: '상관없다' } },
  exec:   { name: '처형', opts: { abhor: '끔찍한 죄다', justice: '정당한 심판이다' } },
  drink:  { name: '술', opts: { free: '즐겨도 된다', forbidden: '금한다' } },
  tree:   { name: '나무', opts: { none: '베어도 된다', sacred: '신성하다(베면 슬퍼함)' } },
};
G.faith = () => G.S.faith || (G.S.faith = newFaith('luna'));
function newFaith(god) { const g = G.GODS[god] || G.GODS.luna; return { god: G.GODS[god] ? god : 'luna', pre: Object.assign({}, g.pre), pts: 30, priest: null, rit: null, cd: {}, festT: -1e9, buff: null }; }
G.god = () => G.GODS[G.faith().god];
const pre = k => G.faith().pre[k];

Object.assign(G.RESEARCH, {
  liturgy: { name: '전례서', cost: 1800, req: ['devotion'], desc: '제단·성유물함 — 축일 의식과 장례' },
});
Object.assign(G.BLD, {
  altar: { name: '제단', cat: 'joy', cost: { stone: 60, gold: 20 }, work: 900, hp: 260, altar: true, joy: '기도', joyRate: 1.3, jk: 'spiritual', thought: 'prayed', beauty: 4, light: 2, req: 'liturgy', desc: '신께 기도하고 의식을 치르는 곳. 사제가 축일과 장례를 이끈다. 방이 근사할수록 의식이 잘 된다.' },
  reliquary: { name: '성유물함', cat: 'joy', cost: { gold: 60, silver: 20, wood: 20 }, work: 1100, hp: 120, beauty: 8, relic: true, req: 'liturgy', desc: '성인의 유품을 모신 함. 같은 방에서 기도하면 신앙심이 더 깊어진다.' },
});
if (G.BLD.shrine) Object.assign(G.BLD.shrine, { jk: 'spiritual' });
Object.assign(G.THOUGHT, {
  devout: { name: '굳은 믿음', v: 4 },
  faithless: { name: '믿음이 흔들림', v: -4 },
  rite_right: { name: '동료를 올바르게 보냄', v: 3, dur: 3 },
  rite_wrong: { name: '동료를 그릇되게 보냄', v: -5, dur: 4 },
  exec_just: { name: '정당한 심판', v: 3, dur: 3 },
  exec_duty: { name: '심판의 칼을 듦', v: 2, dur: 3 },
  sin_drink: { name: '금한 술을 마심', v: -6, dur: 2 },
  tree_felled: { name: '신성한 나무가 베임', v: -2, dur: 1, stack: 4 },
  feast_0: { name: '초라한 축일', v: 2, dur: 4 },
  feast_1: { name: '괜찮은 축일', v: 5, dur: 5 },
  feast_2: { name: '훌륭한 축일', v: 9, dur: 6 },
  feast_3: { name: '잊지 못할 축일', v: 14, dur: 8 },
  funeral_0: { name: '서툰 장례', v: 1, dur: 3 },
  funeral_1: { name: '정성스러운 장례', v: 4, dur: 4 },
  funeral_2: { name: '아름다운 장례', v: 7, dur: 5 },
  wed_blessed: { name: '신의 축복을 받은 혼인', v: 4, dur: 4 },
  miracle_seen: { name: '기적을 보았다', v: 6, dur: 2 },
  night_luna: { name: '달빛 아래', v: 2 },
  outdoors_wild: { name: '정령의 숨결', v: 3 },
  no_priest: { name: '이끌어 줄 사제가 없음', v: -2 },
});

/* ───────────── 신앙심 ───────────── */
const devOf = p => (p.dev == null ? (p.dev = G.clamp(0.35 + G.rnd() * 0.4, 0, 1)) : p.dev);
G.devOf = devOf;
const addDev = (p, v) => { p.dev = G.clamp(devOf(p) + v, 0, 1); };
// 기도(성소·제단에서의 여가): 신앙심과 신앙의 힘
const _joy = J.joy;
J.joy = function (p, j) {
  const r = _joy.apply(this, arguments);
  if (p.fac === 'col' && j.b) {
    const S = G.S, b = S.blds.get(j.b), d = b && G.BLD[b.t];
    if (d && (d.altar || b.t === 'shrine') && j.s === 1) {
      let mul = d.altar ? 1.3 : 1;
      const room = G.roomAt && G.roomAt(b.i); if (room && room.blds && room.blds.some(o => G.BLD[o.t].relic)) mul *= 1.5;
      addDev(p, mul / (G.TPH * 12));
      G.faith().pts += mul * (0.4 + devOf(p)) * 0.02;
      if (S.tick % 30 === 0) G.learn(p, 'social', 3);
    }
  }
  return r;
};
G.HOUR_HOOKS.push(function () {
  const S = G.S, F = G.faith(), pr = F.priest && G.pawn(F.priest);
  if (F.priest && !pr) F.priest = null;
  for (const p of G.colonists()) {
    devOf(p);
    p.dev = Math.max(0, p.dev - 0.002); // 하루 약 5%씩 옅어진다
    if (pr && p !== pr && !pr.down && G.cheb(G.ptile(pr), G.ptile(p)) <= 10) addDev(p, 0.004 * (0.6 + pr.sk.social.lv * 0.05));
    if (p === pr) p.dev = Math.max(p.dev, 0.6);
  }
  // 신앙의 힘: 믿음이 깊은 정착민이 많을수록 저절로 조금씩 쌓인다
  const cs = G.colonists(); if (cs.length) F.pts += cs.reduce((a, p) => a + p.dev, 0) * 0.15;
  F.pts = Math.min(F.pts, 999);
  if (F.buff && F.buff.until <= S.tick) F.buff = null;
});
const _sit = G.situational;
G.situational = function (p) {
  const out = _sit(p); if (p.fac !== 'col' || !G.S.faith) return out;
  const add = k => out.push({ k, v: G.THOUGHT[k].v });
  const d = devOf(p), F = G.faith();
  if (d >= 0.8) add('devout'); else if (d < 0.15) add('faithless');
  if (F.god === 'luna') { const h = G.hour(); if (h >= 20 || h < 5) add('night_luna'); }
  if (F.god === 'wild' && G.roofed && !G.roofed(G.ptile(p))) add('outdoors_wild');
  if (!F.priest && G.colonists().length >= 4 && d >= 0.5) add('no_priest');
  return out;
};

/* ───────────── 신의 은총(상시 효과) ───────────── */
const _tend = G.tend;
G.tend = function (p) { const q = _tend.apply(this, arguments); if (G.S.faith && G.faith().god === 'luna') for (const j of p.inj) if (j.tq && !j.perm) j.tq = Math.min(1, j.tq + 0.08); return q; };
const _acc = G.accMul;
G.accMul = function (p, w) { let v = _acc ? _acc(p, w) : 1; const F = G.S && G.S.faith; if (!F) return v; if (F.god === 'sol' && p.fac === 'col') v *= 1.05; if (F.buff && F.buff.k === 'mist' && p.fac === 'enemy') v *= 0.6; return v; };
const _mel = G.meleeMul;
G.meleeMul = function (p) { const v = _mel ? _mel.apply(this, arguments) : 1; return G.S && G.S.faith && G.S.faith.god === 'sol' && p.fac === 'col' ? v * 1.05 : v; };
const _ws = G.workSpeed;
G.workSpeed = function (p) {
  let v = _ws.apply(this, arguments); const F = G.S && G.S.faith; if (!F || !p || p.fac !== 'col') return v;
  if (F.god === 'sol') { const h = G.hour(); if (h >= 7 && h < 18) v *= 1.05; }
  if (F.buff && F.buff.k === 'work') v *= 1.25;
  return v;
};
const _gr = G.growthRate;
G.growthRate = function (i) { const v = _gr.apply(this, arguments); return G.S.faith && G.S.faith.god === 'verda' ? v * 1.1 : v; };

/* ───────────── 계율 ───────────── */
const GRIEF = new Set(['partner_died', 'kin_died', 'friend_died', 'col_died', 'bond_died']);
const _am = G.addMem;
G.addMem = function (p, k, mul) {
  const S = G.S; if (!S || !S.faith || p.fac !== 'col') return _am.apply(this, arguments);
  if (k === 'executed') { if (pre('exec') === 'justice') return _am.call(this, p, 'exec_just'); return _am.call(this, p, k, (mul || 1) * 1.5); }
  if (k === 'executioner' && pre('exec') === 'justice') return _am.call(this, p, 'exec_duty');
  if (GRIEF.has(k) && G.faith().god === 'morg') return _am.call(this, p, k, (mul || 1) * 0.5);
  return _am.apply(this, arguments);
};
const _drug = G.useDrug;
if (_drug) G.useDrug = function (p, k) {
  const r = _drug.apply(this, arguments);
  if (p.fac === 'col' && G.S.faith && pre('drink') === 'forbidden' && G.DRUG[k] && G.DRUG[k].chem === 'alc') { _am.call(G, p, 'sin_drink'); addDev(p, -0.08); }
  return r;
};
// 술을 금하면 약물 정책이 술을 고르지 않는다
const _dok = G.drugOk;
if (_dok) G.drugOk = function (p, k, why) { if (G.S.faith && pre('drink') === 'forbidden' && G.DRUG[k] && G.DRUG[k].chem === 'alc' && devOf(p) > 0.3) return false; return _dok.apply(this, arguments); };
const _bury = J.bury;
J.bury = function (p, j) {
  const S = G.S, carry = p.carry, b = S.blds.get(j.b);
  const r = _bury.apply(this, arguments);
  if (r === true && carry && carry.t === 'corpse' && carry.fac === 'col' && b && S.faith) {
    const kind = G.BLD[b.t].pyre ? 'burn' : 'bury', want = pre('corpse');
    if (want !== 'any') for (const c of G.colonists()) G.addMem(c, kind === want ? 'rite_right' : 'rite_wrong');
    if (kind === want || want === 'any') offerFuneral(b, carry.name);
  }
  return r;
};
const _cut = J.cut;
J.cut = function (p, j) {
  const S = G.S, i = j.i, pd = i != null && G.PLANT[S.plant[i]], wasTree = !!(pd && pd.tree);
  const r = _cut.apply(this, arguments);
  if (r === true && wasTree && !S.plant[i] && S.faith && pre('tree') === 'sacred' && p.fac === 'col') {
    for (const c of G.colonists()) if (G.cheb(G.ptile(c), i) < 30) G.addMem(c, 'tree_felled');
    addDev(p, -0.03);
  }
  return r;
};

/* ───────────── 기적 ───────────── */
const allCols = () => G.colonists().filter(p => !p.dead);
G.MIRACLES = {
  moonheal:   { name: '달빛 치유', cost: 140, icon: '☽', desc: '모든 정착민의 상처가 아물기 시작하고 피가 멎는다.' },
  stillnight: { name: '고요한 밤', cost: 110, icon: '✧', desc: '모든 정신 붕괴가 가라앉고 마음이 편해진다.' },
  silverrain: { name: '은빛 비', cost: 90, icon: '☂', desc: '불이 모두 꺼지고 반나절 비가 내린다.' },
  smite:      { name: '태양의 심판', cost: 220, icon: '☀', desc: '지도 위 모든 적에게 하늘의 불이 떨어진다.' },
  noonbless:  { name: '정오의 축복', cost: 150, icon: '☼', desc: '하루 동안 모두의 작업 속도 +25%.' },
  lightshield:{ name: '빛의 방패', cost: 160, icon: '⛨', desc: '모든 정착민에게 1분 동안 피해를 막는 빛의 막.' },
  harvest:    { name: '풍작', cost: 170, icon: '⚘', desc: '모든 작물이 훌쩍 자란다.' },
  gentlerain: { name: '단비', cost: 70, icon: '💧', desc: '하루 동안 비가 내린다(불을 끄고 땅을 적신다).' },
  beastbless: { name: '짐승의 축복', cost: 130, icon: '♉', desc: '길들인 짐승이 모두 낫고 배부르며, 훈련이 한 단계씩 오른다.' },
  deathward:  { name: '죽음 유예', cost: 150, icon: '⌛', desc: '쓰러진 정착민의 피가 멎고 피가 돌아온다.' },
  bonelegion: { name: '망자의 군대', cost: 240, icon: '☠', desc: '해골 전사 다섯이 무덤에서 일어나 하루 동안 마을을 지킨다.' },
  reaper:     { name: '저승사자의 낫', cost: 280, icon: '⚰', desc: '쓰러진 적이 모두 숨을 거두고, 남은 적은 겁에 질려 달아난다.' },
  wildcall:   { name: '야생의 부름', cost: 190, icon: '♘', desc: '늑대 무리가 숲에서 나와 하루 동안 함께 싸운다.' },
  mistveil:   { name: '안개 장막', cost: 120, icon: '≋', desc: '반나절 짙은 안개 — 적의 화살이 잘 맞지 않는다.' },
};
G.miracleBlock = function (k) {
  const S = G.S, F = G.faith(), M = G.MIRACLES[k]; if (!M) return '없는 기적';
  if (!G.god().miracles.includes(k)) return '다른 신의 기적';
  if (F.pts < M.cost) return `신앙의 힘 ${M.cost} 필요`;
  if ((F.cd[k] || 0) > S.tick) return `${G.durText(F.cd[k] - S.tick)} 뒤에 다시`;
  return null;
};
function aidLord(name, until) { const S = G.S; const L = { id: S.nextId++, type: 'aid', name, stage: 'stay', at: G.nearSpot(G.colonyCenter(), 5), members: [], n0: 0, until }; S.lords.push(L); return L; }
G.castMiracle = function (k) {
  const why = G.miracleBlock(k); if (why) return why;
  const S = G.S, F = G.faith(), M = G.MIRACLES[k], cs = allCols();
  F.pts -= M.cost; F.cd[k] = S.tick + G.DAY * 3;
  let text = M.desc;
  switch (k) {
    case 'moonheal': for (const p of cs) { for (const j of p.inj) if (!j.perm) { j.bl = 0; j.tq = Math.max(j.tq || 0, 0.8); } p.blood = Math.min(1, (p.blood || 1) + 0.2); const h = G.hed(p, 'infect'); if (h) h.sev = Math.max(0, h.sev - 0.3); } break;
    case 'stillnight': for (const p of cs) if (p.mental && p.mental.k !== 'leave') p.mental = null; break;
    case 'silverrain': if (S.fires) S.fires.clear(); S.weather = { k: 'rain', until: S.tick + G.DAY * 0.5 }; break;
    case 'gentlerain': if (S.fires) S.fires.clear(); S.weather = { k: 'rain', until: S.tick + G.DAY }; break;
    case 'smite': { let n = 0; for (const e of S.pawns) if (!e.dead && e.fac === 'enemy') { G.hurt(e, 18, null, { dtype: 'burn' }); n++; if (G.fxBolt) G.fxBolt(e.x + 0.5, e.y - 6, e.x + 0.5, e.y + 0.5, '#fff0a0'); } text += ` (${n}명)`; break; }
    case 'noonbless': F.buff = { k: 'work', until: S.tick + G.DAY }; break;
    case 'mistveil': F.buff = { k: 'mist', until: S.tick + G.DAY * 0.5 }; S.weather = { k: 'fog', until: S.tick + G.DAY * 0.5 }; break;
    case 'lightshield': for (const p of cs) { p.ward = 35; p.wardT = S.tick + 1800; } break;
    case 'harvest': for (let i = 0; i < S.plant.length; i++) { const pl = G.PLANT[S.plant[i]]; if (pl && pl.crop && S.growth[i] < 1) S.growth[i] = Math.min(1, S.growth[i] + 0.35); } break;
    case 'beastbless': for (const a of S.pawns) if (a.fac === 'pet' && !a.dead) { a.inj = a.inj.filter(j => j.perm); a.down = false; a.food = 1; if (a.tr && a.trW) for (const t of G.TRAIN || []) if (a.trW[t.k] && G.canTrain(G.KINDS[a.kind], t.k)) a.tr[t.k] = Math.min(t.steps, (a.tr[t.k] || 0) + 1); } break;
    case 'deathward': for (const p of cs) if (p.down) { for (const j of p.inj) j.bl = 0; p.blood = Math.max(p.blood || 0, 0.7); } break;
    case 'bonelegion': {
      const L = aidLord('망자의 군대', S.tick + G.DAY);
      for (let n = 0; n < 5; n++) { const p = G.spawnKind('skeleton', 'ally', G.nearSpot(L.at, 3), { lord: L.id }); p.weapon = G.pick(['sword', 'spear', 'axe']); L.members.push(p.id); }
      L.n0 = L.members.length; break;
    }
    case 'wildcall': {
      const L = aidLord('정령이 부른 늑대 무리', S.tick + G.DAY), at = G.edgeSpawn(true);
      for (let n = 0; n < 5; n++) { const p = G.spawnKind('wolf', 'ally', G.nearSpot(at, 3), { lord: L.id }); L.members.push(p.id); }
      L.n0 = L.members.length; break;
    }
    case 'reaper': {
      let n = 0; for (const e of S.pawns) if (!e.dead && e.fac === 'enemy' && e.down) { G.kill(e, null); n++; }
      for (const L of S.lords) if (L.type === 'raid' || L.type === 'siege' || L.type === 'manhunt') L.stage = 'flee';
      text += ` (${n}명)`; break;
    }
  }
  for (const p of cs) { G.addMem(p, 'miracle_seen'); addDev(p, 0.05); }
  G.letter({ title: '기적: ' + M.name, kind: 'good', text: `${G.god().name}께서 기도에 응답하셨습니다.\n${text}` });
  return null;
};
// 보통의 위협 중 신앙의 힘이 넉넉하면 저절로 기적을 청하지는 않는다(플레이어가 고른다)

/* ───────────── 의식 ───────────── */
G.altarOf = () => { const S = G.S; let best = null; for (const b of S.blds.values()) if (!b.bp && (G.BLD[b.t].altar || b.t === 'shrine')) { if (!best || G.BLD[b.t].altar) best = b; } return best; };
const RIT = {
  feast: { name: '축일', dur: 2.2, cd: 8 },
  funeral: { name: '장례', dur: 1.2, cd: 0 },
};
G.ritualBlock = function (k) {
  const S = G.S, F = G.faith();
  if (F.rit) return '이미 의식이 열리고 있음';
  const pr = F.priest && G.pawn(F.priest);
  if (!pr) return '사제를 정하세요';
  if (pr.down || pr.mental) return '사제가 움직일 수 없음';
  if (!G.altarOf()) return '제단이나 성소가 필요함';
  if (k === 'feast' && S.tick < F.festT) return `${G.durText(F.festT - S.tick)} 뒤에 다시`;
  if (S.lords.some(L => (L.type === 'raid' || L.type === 'siege') && L.stage !== 'flee' && L.stage !== 'leave')) return '적이 쳐들어와 있음';
  return null;
};
G.startRitual = function (k, at, extra) {
  const why = G.ritualBlock(k); if (why) return why;
  const S = G.S, F = G.faith(), R = RIT[k], alt = G.altarOf();
  F.rit = Object.assign({ k, at: at != null ? at : alt.i, alt: alt.id, start: S.tick, until: S.tick + Math.round(G.TPH * R.dur), att: [] }, extra || {});
  if (k === 'feast') F.festT = S.tick + G.DAY * R.cd;
  G.msg(`${R.name}이(가) 시작됩니다. 정착민들이 모여듭니다.`, 'good', F.rit.at);
  return null;
};
function offerFuneral(b, name) {
  const F = G.faith(); if (F.rit || !F.priest || !G.pawn(F.priest)) return;
  if (!G.altarOf()) return;
  G.letter({ title: '장례', kind: 'info', at: b.i, text: `${name}을(를) 보냈습니다. 사제가 장례를 이끌까요?\n함께 모여 기리면 슬픔이 조금 가십니다.`, choices: [{ label: '장례를 치른다', act: 'funeral', args: { at: b.i, name } }, { label: '그냥 둔다', act: 'nop' }], auto: 0 });
}
G.ACTS.funeral = function (a) { const why = G.startRitual('funeral', a.at, { name: a.name }); if (why) G.msg('장례를 치를 수 없습니다: ' + why, 'warn'); };
const busyForRitual = p => p.down || p.drafted || p.mental || p.carriedBy || (p.job && (['rescue', 'tend', 'bedrest', 'ritual', 'capture'].includes(p.job.type) || (p.job.type === 'eat' && p.food < 0.2) || (p.job.type === 'sleep' && p.rest < 0.15)));
function spotNear(at, k) {
  const S = G.S, W = S.W; const r = 2 + Math.floor(k / 8);
  for (let t = 0; t < 30; t++) { const x = at % W + G.ri(-r, r), y = ((at / W) | 0) + G.ri(-r, r); if (G.inb(x, y) && G.standable(x + y * W) && (x + y * W) !== at) return x + y * W; }
  return G.nearSpot(at, 3);
}
G.TICK_HOOKS.push(function () {
  const S = G.S; if (S.tick % 30) return; const F = S.faith; if (!F || !F.rit) return;
  const R = F.rit, pr = G.pawn(F.priest);
  if (!pr || pr.down) { G.msg('사제가 쓰러져 의식이 멈췄습니다.', 'warn'); for (const p of G.colonists()) if (p.job && p.job.type === 'ritual') G.endJob(p); F.rit = null; return; }
  if (S.tick >= R.until) return finishRitual();
  for (const p of G.colonists()) {
    if (busyForRitual(p)) continue;
    const to = p === pr ? (G.nbrs(R.at, false).find(n => G.standable(n)) || R.at) : spotNear(R.at, R.att.length);
    G.setJob(p, { type: 'ritual', to, lead: p === pr, label: (p === pr ? '의식 이끌기: ' : '의식 참여: ') + RIT[R.k].name });
  }
});
J.ritual = function (p, j) {
  const S = G.S, F = S.faith, R = F && F.rit; if (!R) return true;
  if (!j.s) { const r = G.goTo(p, j.to); if (r === -1) return false; if (r !== 1) return; j.s = 1; if (!R.att.includes(p.id)) R.att.push(p.id); }
  p.working = R.at; j.t = (j.t || 0) + 1;
  if (j.lead && j.t % 90 === 1 && G.fxText) G.fxText(p.x, p.y - 0.9, R.k === 'feast' ? '🕯 축복을!' : '🕯 안식을…', '#ffe8a0');
  if (j.lead && j.t % 20 === 0) G.learn(p, 'social', 8);
  if (!j.lead && R.k === 'feast') p.joy = Math.min(1, p.joy + 0.6 / G.TPH);
  addDev(p, 0.08 / G.TPH);
};
function finishRitual() {
  const S = G.S, F = S.faith, R = F.rit, pr = G.pawn(F.priest), cs = G.colonists();
  const att = R.att.map(id => G.pawn(id)).filter(Boolean);
  const alt = S.blds.get(R.alt), room = alt && G.roomAt ? G.roomAt(alt.i) : null, imp = room && G.impress ? G.impress(room) : 0;
  const share = cs.length ? att.length / cs.length : 0;
  let q = 0.15 + (pr ? pr.sk.social.lv * 0.025 : 0) + Math.min(0.3, imp / 300) + share * 0.25 + (G.BLD[alt ? alt.t : 'shrine'] || {}).altar * 0.05 + G.rf(-0.1, 0.1);
  if (room && room.blds && room.blds.some(o => G.BLD[o.t].relic)) q += 0.08;
  q = G.clamp(q, 0, 1);
  const tier = R.k === 'feast' ? (q < 0.3 ? 0 : q < 0.55 ? 1 : q < 0.8 ? 2 : 3) : (q < 0.35 ? 0 : q < 0.7 ? 1 : 2);
  const th = (R.k === 'feast' ? 'feast_' : 'funeral_') + tier;
  for (const p of att) { G.addMem(p, th); addDev(p, 0.05 + q * 0.15); }
  F.pts += (R.k === 'feast' ? 40 : 15) * q * Math.max(1, att.length);
  for (const p of cs) if (p.job && p.job.type === 'ritual') G.endJob(p);
  const names = ['초라한', '괜찮은', '훌륭한', '잊지 못할'];
  G.letter({ title: RIT[R.k].name + ' — ' + (R.k === 'feast' ? names[tier] : ['서툰', '정성스러운', '아름다운'][tier]), kind: 'good', at: R.at, text: `${pr ? first(pr.name) + '이(가) 이끈 ' : ''}${RIT[R.k].name}에 ${att.length}명이 함께했습니다${R.name ? ` (${R.name})` : ''}.\n의식의 질 ${Math.round(q * 100)}% — 사제의 사교 기술, 제단이 있는 방의 인상(${Math.round(imp)}), 참석한 사람 수가 좌우합니다.\n신앙의 힘이 ${Math.round((R.k === 'feast' ? 40 : 15) * q * Math.max(1, att.length))} 늘었습니다.` });
  F.rit = null;
}
// 결혼식: 사제와 제단이 있으면 신의 축복
G.WED_HOOKS.push(function (a, b) {
  const F = G.faith(); if (!F.priest || !G.altarOf()) return;
  for (const p of [a, b]) { G.addMem(p, 'wed_blessed'); addDev(p, 0.1); }
  F.pts += 20;
});

/* ───────────── 사건 ───────────── */
G.EV.pilgrims = function () {
  const S = G.S, F = G.faith(), g = G.god();
  const n = G.ri(2, 4), at = G.edgeSpawn(false);
  const L = { id: S.nextId++, type: 'aid', name: '순례자들', stage: 'stay', at: G.nearSpot(G.colonyCenter(), 6), members: [], n0: n, until: S.tick + G.DAY * 0.6 };
  for (let k = 0; k < n; k++) { const c = G.rollColonist(); const p = G.spawnPawn(Object.assign(c, { kind: 'human', fac: 'visitor', lord: L.id }), G.nearSpot(at, 2)); L.members.push(p.id); }
  S.lords.push(L);
  const gift = G.ri(20, 50); G.dropItem(G.nearSpot(G.colonyCenter(), 4), 'silver', gift); F.pts += 30;
  G.letter({ title: '순례자들', kind: 'good', at, text: `${g.short}을(를) 섬기는 순례자 ${n}명이 마을에 들러 기도하고 갑니다.\n은 ${gift}을(를) 헌금으로 남겼고, 신앙의 힘이 30 늘었습니다.` });
};
G.EV.omen = function () {
  const F = G.faith(), g = G.god(); F.pts += 50;
  for (const p of G.colonists()) addDev(p, 0.08);
  G.letter({ title: '계시', kind: 'good', text: `밤하늘에 ${g.icon} ${g.short}의 표식이 떠올랐습니다. 모두가 그 빛을 보았습니다.\n신앙심이 깊어지고 신앙의 힘이 50 늘었습니다.` });
};
G.EV.doubt = function () {
  const cs = G.colonists().filter(p => !p.dead); if (!cs.length) return;
  const p = G.pick(cs); addDev(p, -0.35);
  G.letter({ title: '믿음의 흔들림', kind: 'bad', at: G.ptile(p), text: `${p.name}이(가) 떠돌이 이단자의 말을 듣고 믿음이 흔들립니다.\n사제 곁에 두거나 기도하게 하면 다시 깊어집니다.` });
};
if (G.MINOR) G.MINOR.push({ k: 'pilgrims', w: 0.3, cd: 12, day: 6 }, { k: 'omen', w: 0.2, cd: 20, day: 10 }, { k: 'doubt', w: 0.2, cd: 14, day: 15 });

/* ───────────── 새 게임·불러오기 ───────────── */
G.SETUP_X = G.SETUP_X || [];
G.SETUP_X.push({
  html: st => `<label>섬기는 신 <select id="tgod">${Object.entries(G.GODS).map(([k, g]) => `<option value="${k}" ${((st.x || {}).god || 'luna') === k ? 'selected' : ''}>${g.icon} ${g.name}</option>`).join('')}</select></label>`,
  read: (st, $) => { const el = $('#tgod'); if (el) { st.x = st.x || {}; st.x.god = el.value; } },
});
const _ng = G.newGame;
G.newGame = function (opts) {
  const r = _ng.apply(this, arguments);
  const S = G.S; S.faith = newFaith((opts && opts.god) || 'luna');
  const cs = G.colonists(); for (const p of cs) devOf(p);
  const best = cs.slice().sort((a, b) => b.sk.social.lv - a.sk.social.lv)[0]; if (best && cs.length >= 3) S.faith.priest = best.id;
  return r;
};
const _mig = G.migrate;
G.migrate = function () { const r = _mig.apply(this, arguments); const S = G.S; if (S && !S.faith) S.faith = newFaith('luna'); if (S && S.faith && !S.faith.cd) S.faith.cd = {}; return r; };
})();
