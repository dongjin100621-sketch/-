/* 변경의 불씨 — 제국 작위: 명예, 작위 7단계(평민·종자·기사·남작·백작·후작·공작), 특권(기사단 소환·황실 상단·봉록·칙허장 청원), 요구 조건(침실·왕좌의 방·예복·음식·천한 일), 왕좌·정무, 황실 의뢰(공물·귀빈·괴수)
   p.honor, p.title(0~6), S.realm = { cand, quest, aidT, caravanT, charter, lastSeason } */
(function () {
'use strict';
const G = globalThis.G, J = G.JOBS;
const first = n => String(n || '').split(' ')[0];

G.TITLES = [
  { name: '평민', honor: 0 },
  { name: '종자', honor: 6, stipend: 0, bed: 0 },
  { name: '기사', honor: 14, stipend: 0, bed: 30, priv: '황실 기사단 소환(10일마다)' },
  { name: '남작', honor: 26, stipend: 60, bed: 40, throne: 30, garb: true, food: 'cooked', noble: true, priv: '봉록·황실 상단 부르기' },
  { name: '백작', honor: 42, stipend: 120, bed: 50, throne: 50, garb: true, food: 'fine', noble: true, priv: '칙허장 청원' },
  { name: '후작', honor: 64, stipend: 190, bed: 58, throne: 58, garb: true, food: 'fine', noble: true, priv: '더 큰 기사단(6명)·더 많은 봉록' },
  { name: '공작', honor: 92, stipend: 300, bed: 70, throne: 72, garb: true, food: 'fine', noble: true, priv: '가장 큰 기사단(8명)·가장 많은 봉록 — 제국의 기둥' },
];
G.kingdom = () => { const S = G.S; return (S.facs || []).find(f => f.type === 'kingdom') || null; };
G.realm = () => G.S.realm || (G.S.realm = { cand: null, quest: null, aidT: 0, caravanT: 0, charter: false, lastSeason: -1 });
const tOf = p => p.title || 0;
G.titleOf = p => G.TITLES[tOf(p)];

Object.assign(G.RESEARCH, {
  heraldry: { name: '문장학', cost: 1600, req: [], desc: '왕좌·귀족 예복 — 제국의 작위를 받을 준비' },
});
Object.assign(G.BLD, {
  throne: { name: '왕좌', cat: 'joy', cost: { wood: 60, gold: 40, silver: 15 }, work: 1400, hp: 200, throne: true, beauty: 6, req: 'heraldry', desc: '작위를 받은 정착민이 앉아 정무를 본다. 이 의자가 놓인 방이 「왕좌의 방」 — 남작부터는 근사한 왕좌의 방을 바란다.' },
  banner: { name: '제국 깃발', cat: 'joy', cost: { wood: 15, fiber: 20 }, work: 200, hp: 50, beauty: 3, req: 'heraldry', desc: '제국의 문장이 수놓인 깃발. 아름다움 +3.' },
});
Object.assign(G.APPAREL, { regalia: { name: '귀족 예복', insul: 8, armor: 0.1, val: 520, col: '#7a2a4a' } });
G.RECIPE.regalia = { name: '귀족 예복', ing: [{ any: ['fiber', 'wool'], n: 40 }, { any: ['gold'], n: 30 }, { any: ['silver'], n: 10 }], out: { regalia: 1 }, work: 1500, skill: 'craft', wt: 'craft', req: 'heraldry' };
if (G.BLD.tailor && G.BLD.tailor.recipes && !G.BLD.tailor.recipes.includes('regalia')) G.BLD.tailor.recipes.push('regalia');
if (G.ITEM && !G.ITEM.regalia) G.ITEM.regalia = { name: '귀족 예복', cat: 'apparel', stack: 1, val: 520 };
Object.assign(G.THOUGHT, {
  knighted: { name: '작위를 받음', v: 10, dur: 8 },
  title_pride: { name: '작위의 긍지', v: 2 },
  noble_life: { name: '귀족다운 삶', v: 4 },
  req_bed: { name: '귀족답지 않은 침실', v: -5 },
  req_throne: { name: '왕좌의 방이 없거나 초라함', v: -6 },
  req_garb: { name: '귀족다운 옷이 아님', v: -4 },
  ate_beneath: { name: '신분에 맞지 않는 음식', v: -4, dur: 0.6 },
  reigned: { name: '왕좌에서 정무를 봄', v: 4, dur: 1 },
  royal_guest_pleased: { name: '귀빈이 흡족해함', v: 3, dur: 3 },
});

/* ───────────── 명예와 작위 ───────────── */
G.addHonor = function (p, n, why) {
  if (!p || p.fac !== 'col') return;
  p.honor = (p.honor || 0) + n;
  if (G.fxText) G.fxText(p.x, p.y - 0.9, `명예 +${n}`, '#e8c860');
  let t = tOf(p);
  while (t < G.TITLES.length - 1 && p.honor >= G.TITLES[t + 1].honor) t++;
  if (t > tOf(p)) {
    p.title = t; G.addMem(p, 'knighted');
    const K = G.kingdom(), T = G.TITLES[t];
    G.letter({ title: '서임: ' + T.name, kind: 'good', at: G.ptile(p), text: `${K ? K.name + '의 황제가' : '황제가'} ${p.name}에게 「${T.name}」의 작위를 내렸습니다${why ? ` (${why})` : ''}.\n${T.priv ? '특권: ' + T.priv + '\n' : ''}${T.noble ? `\n귀족은 바라는 것이 많습니다 — 인상 ${T.bed} 이상의 침실, ${T.throne ? `인상 ${T.throne} 이상의 왕좌의 방, ` : ''}귀족 예복이나 판금 갑옷, ${T.food === 'fine' ? '푸짐한 식사 이상' : '요리한 음식'}. 운반·청소 같은 천한 일은 하지 않습니다.` : T.bed ? `\n이제 인상 ${T.bed} 이상의 자기 침실을 바랍니다.` : ''}` });
  }
};
G.candidate = function () {
  const R = G.realm(); const c = R.cand && G.pawn(R.cand);
  if (c && c.fac === 'col') return c;
  const cs = G.colonists(); if (!cs.length) return null;
  return cs.slice().sort((a, b) => (b.honor || 0) - (a.honor || 0) || b.sk.social.lv - a.sk.social.lv)[0];
};

/* 요구 조건 */
function ownBedroom(p) {
  const S = G.S; if (!p.bed) return null; const b = S.blds.get(p.bed); if (!b) return null;
  const r = G.roomAt(b.i); return r && G.roomRole(r) === 'bedroom' ? r : null;
}
function bestThrone() {
  const C = G.C; let best = null, bi = -1;
  for (const r of C.rooms || []) if (r && G.roomRole(r) === 'throne') { const v = G.impress(r); if (v > bi) { bi = v; best = r; } }
  return best ? { r: best, imp: bi } : null;
}
G.titleReqs = function (p) {
  const T = G.titleOf(p), out = [];
  if (!tOf(p)) return out;
  if (T.bed) { const r = ownBedroom(p), v = r ? G.impress(r) : -1; out.push({ k: 'bed', name: `자기 침실 (인상 ${T.bed}+)`, ok: v >= T.bed, cur: r ? `인상 ${Math.round(v)}` : '자기 침실 없음' }); }
  if (T.throne) { const t = bestThrone(); out.push({ k: 'throne', name: `왕좌의 방 (인상 ${T.throne}+)`, ok: !!t && t.imp >= T.throne, cur: t ? `인상 ${Math.round(t.imp)}` : '없음' }); }
  if (T.garb) out.push({ k: 'garb', name: '귀족 예복 또는 판금 갑옷', ok: p.armor === 'regalia' || p.armor === 'plate', cur: p.armor ? G.APPAREL[p.armor].name : '없음' });
  if (T.food) out.push({ k: 'food', name: T.food === 'fine' ? '푸짐한 식사 이상만 먹음' : '요리한 음식만 먹음', ok: true, cur: '먹을 때 판정' });
  if (T.noble) out.push({ k: 'work', name: '운반·청소를 하지 않음', ok: true, cur: '자동' });
  return out;
};
const _sit = G.situational;
G.situational = function (p) {
  const out = _sit(p); if (p.fac !== 'col' || !tOf(p)) return out;
  const add = k => out.push({ k, v: G.THOUGHT[k].v });
  const reqs = G.titleReqs(p), bad = reqs.filter(r => !r.ok);
  out.push({ k: 'title_pride', v: tOf(p), name: `작위의 긍지 (${G.titleOf(p).name})` });
  for (const r of bad) if (G.THOUGHT['req_' + r.k]) out.push({ k: 'req_' + r.k, v: Math.round(G.THOUGHT['req_' + r.k].v * (0.6 + tOf(p) * 0.2)) });
  if (reqs.length >= 2 && !bad.length) add('noble_life');
  return out;
};
G.ON_EAT.push(function (p, it) {
  const T = p && G.titleOf(p); if (!T || !T.food || !it) return;
  const d = G.ITEM[it.t]; if (!d) return;
  const ok = T.food === 'fine' ? (it.t === 'feast' || it.t === 'lavish') : !!d.meal;
  if (!ok) G.addMem(p, 'ate_beneath');
});
const _canDo = G.canDo;
G.canDo = function (p, wk) { if (p && (wk === 'haul' || wk === 'clean') && G.titleOf(p).noble) return false; return _canDo(p, wk); };

/* 왕좌: 정무 보기 */
function jobReign(p) {
  if (!tOf(p) || p.joy > 0.75) return null;
  const S = G.S, from = G.ptile(p);
  for (const b of S.blds.values()) {
    if (b.bp || !G.BLD[b.t].throne || G.isRes('throne:' + b.id, p) || !G.reachable(from, b.i, true)) continue;
    return { type: 'reign', b: b.id, res: ['throne:' + b.id], label: '왕좌에서 정무' };
  }
  return null;
}
J.reign = function (p, j) {
  const S = G.S, b = S.blds.get(j.b); if (!b || b.bp) return false;
  if (!j.s) { const r = G.goTo(p, b.i, { adj: true }); if (r === -1) return false; if (r !== 1) return; j.s = 1; }
  p.working = b.i; j.t = (j.t || 0) + 1;
  p.joy = Math.min(1, p.joy + 1.5 / (1.5 * G.TPH));
  if (j.t % 30 === 0) G.learn(p, 'social', 6);
  if (p.joy >= 0.98 || j.t > G.TPH * 1.5) { G.addMem(p, 'reigned'); return true; }
};
G.THINK_MOD.push(function (p, tries, F) {
  if (p.fac !== 'col' || !tOf(p)) return;
  // 여가가 고프면(기쁨 0.55 밑) 일보다 먼저, 아니면 오락 앞에서 왕좌를 찾는다
  const kj = tries.findIndex(f => f === F.joy || f === G.jobJoy2), kw = p.joy < 0.55 ? tries.indexOf(F.work) : -1;
  const k = kj < 0 ? kw : kw < 0 ? kj : Math.min(kj, kw);
  if (k >= 0) tries.splice(k, 0, jobReign);
});

/* ───────────── 특권 ───────────── */
G.realmBlock = function (k) {
  const S = G.S, R = G.realm(), K = G.kingdom(), top = Math.max(0, ...G.colonists().map(tOf));
  if (!K) return '제국이 없습니다';
  if (G.facRel(K) === 'hostile') return '제국이 우리를 적으로 여깁니다';
  if (k === 'aid') { if (top < 2) return '기사 이상의 작위 필요'; if (S.tick < R.aidT) return `${G.durText(R.aidT - S.tick)} 뒤에 다시`; }
  if (k === 'caravan') { if (top < 3) return '남작 이상의 작위 필요'; if (S.trader) return '이미 상단이 와 있음'; if (S.tick < R.caravanT) return `${G.durText(R.caravanT - S.tick)} 뒤에 다시`; }
  if (k === 'charter') { if (top < 4) return '백작 이상의 작위 필요'; if (S.research.done.charter) return '이미 칙허장이 있음'; const req = G.RESEARCH.charter.req.filter(r => !S.research.done[r]); if (req.length) return '먼저 연구: ' + req.map(r => G.RESEARCH[r].name).join(', '); }
  return null;
};
G.usePrivilege = function (k) {
  const why = G.realmBlock(k); if (why) return why;
  const S = G.S, R = G.realm(), K = G.kingdom(), top = Math.max(...G.colonists().map(tOf));
  if (k === 'aid') {
    const at = G.edgeSpawn(true);
    const L = { id: S.nextId++, type: 'aid', name: K.name + ' 기사단', stage: 'stay', at: G.nearSpot(G.colonyCenter(), 5), members: [], n0: 0, until: S.tick + G.DAY * 1.5, fid: K.id };
    const n = top >= 6 ? 8 : top >= 5 ? 6 : top >= 4 ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const c = G.rollColonist(); const p = G.spawnPawn(Object.assign(c, { kind: 'human', fac: 'ally', lord: L.id }), G.nearSpot(at, 2));
      p.weapon = G.pick(['sword', 'halberd', 'sword', 'crossbow']); p.armor = 'plate'; p.helm = 'greathelm'; p.sk.melee.lv = Math.max(p.sk.melee.lv, 9); p.sk.shoot.lv = Math.max(p.sk.shoot.lv, 7);
      L.members.push(p.id);
    }
    L.n0 = n; S.lords.push(L); R.aidT = S.tick + G.DAY * 10;
    G.letter({ title: '황실 기사단', kind: 'good', at, text: `${K.name}의 판금 기사 ${n}명이 깃발을 앞세우고 왔습니다. 하루 반 동안 마을을 지킵니다.` });
  } else if (k === 'caravan') {
    G.EV.trader(); R.caravanT = S.tick + G.DAY * 7;
  } else if (k === 'charter') {
    S.research.done.charter = true; R.charter = true;
    G.letter({ title: '칙허장 하사', kind: 'good', text: `${K.name}의 황제가 백작의 청원을 받아들여 변경 개척 칙허장을 내렸습니다.\n이제 대봉화탑을 지을 수 있습니다.` });
  }
  return null;
};
G.tribute = function (gold) {
  const K = G.kingdom(); if (!K) return '제국이 없습니다';
  if (G.facRel(K) === 'hostile') return '제국이 우리를 적으로 여깁니다';
  if ((G.colonyStock().gold || 0) < gold) return '금화가 모자랍니다';
  const p = G.candidate(); if (!p) return '천거할 사람이 없습니다';
  G.removeItems('gold', gold); G.addHonor(p, Math.floor(gold / 25), '공물'); G.goodwill(K.id, Math.round(gold / 50), '공물');
  return null;
};
// 계절마다 봉록
G.HOUR_HOOKS.push(function () {
  const S = G.S, R = G.realm(), se = G.day() / 15 | 0;
  if (R.lastSeason === se) return; const first0 = R.lastSeason < 0; R.lastSeason = se; if (first0) return;
  const K = G.kingdom(); if (!K || G.facRel(K) === 'hostile') return;
  let total = 0; const who = [];
  for (const p of G.colonists()) { const s = G.titleOf(p).stipend || 0; if (s) { total += s; who.push(`${first(p.name)}(${G.titleOf(p).name}) ${s}`); } }
  if (total) { G.dropItem(G.nearSpot(G.colonyCenter(), 4), 'gold', total); G.letter({ title: '봉록', kind: 'good', text: `황실 전령이 계절 봉록 금화 ${total}을 가져왔습니다.\n${who.join(', ')}` }); }
});

/* ───────────── 황실 의뢰 ───────────── */
const WANT = [['wood', 200, 400], ['stone', 150, 300], ['iron', 60, 140], ['medicine', 6, 14], ['ale', 12, 24], ['leather', 50, 100], ['bread', 20, 40], ['silver', 25, 60]];
G.EV.royalquest = function () {
  const S = G.S, R = G.realm(), K = G.kingdom(); if (!K || G.facRel(K) === 'hostile' || R.quest) return;
  const c = G.candidate(); if (!c) return;
  const kind = G.wpick([['deliver', 3], ['guest', 2], ['beast', G.day() > 12 ? 2 : 0]], x => x[1])[0];
  const q = { id: S.nextId++, k: kind, until: S.tick + G.DAY * (kind === 'deliver' ? 6 : 4), honor: kind === 'deliver' ? G.ri(3, 5) : kind === 'guest' ? G.ri(5, 7) : G.ri(5, 8), started: false };
  let text;
  if (kind === 'deliver') { const [k, a, b] = G.pick(WANT); q.item = k; q.n = G.ri(a, b); text = `황실 창고에 ${G.ITEM[k].name} ${q.n}개를 바치라는 칙명입니다. ${Math.round((q.until - S.tick) / G.DAY)}일 안에 ♛ 제국 창에서 바칠 수 있습니다.`; }
  else if (kind === 'guest') text = '황제의 조카인 젊은 귀족이 변경을 둘러보고 싶어 합니다. 사흘 동안 머물며 무사히 지내면 크게 치하하겠답니다.';
  else text = '황실 사냥터를 휩쓴 괴수가 변경으로 달아났습니다. 나흘 안에 처치하면 영예를 내리겠답니다.';
  R.offer = q;
  G.letter({ title: '황실 의뢰: ' + K.name, kind: 'info', text: `${text}\n보상: ${first(c.name)}(천거된 사람)에게 명예 +${q.honor}, 제국 호의.`, choices: [{ label: '받아들인다', act: 'rq_accept', args: { id: q.id } }, { label: '사양한다', act: 'nop' }], auto: 0 });
};
G.ACTS.rq_accept = function (a) {
  const S = G.S, R = G.realm(), q = R.offer; if (!q || q.id !== a.id) return; R.offer = null; R.quest = q; q.started = true;
  if (q.k === 'guest') {
    const at = G.edgeSpawn(true), L = { id: S.nextId++, type: 'aid', name: '황실 귀빈 일행', stage: 'stay', at: G.nearSpot(G.colonyCenter(), 4), members: [], n0: 0, until: S.tick + G.DAY * 3 };
    const c = G.rollColonist(); const p = G.spawnPawn(Object.assign(c, { kind: 'human', fac: 'visitor', lord: L.id }), G.nearSpot(at, 2)); p.armor = 'regalia'; p.weapon = 'rapier'; p.noble = true;
    L.members.push(p.id); L.n0 = 1; S.lords.push(L); q.pid = p.id; q.until = S.tick + G.DAY * 3;
    G.msg(`귀빈 ${first(p.name)}이(가) 도착합니다. 사흘 동안 지켜 주세요.`, 'info', at);
  } else if (q.k === 'beast') {
    const at = G.edgeSpawn(true), kind = G.KINDS.direwolf ? 'direwolf' : 'bear';
    const L = { id: S.nextId++, type: 'manhunt', name: '황실 사냥터의 괴수', stage: 'assault', at, members: [], n0: 1, until: S.tick + G.DAY * 4 };
    const p = G.spawnKind(kind, 'enemy', at, { lord: L.id }); p.pname = '피송곳니'; L.members.push(p.id); S.lords.push(L); q.pid = p.id;
    G.letter({ title: '괴수 출현', kind: 'danger', danger: true, at, text: `황실 사냥터에서 달아난 ${G.KINDS[kind].name} 「피송곳니」가 나타났습니다. 처치하세요!` });
  }
};
G.deliverQuest = function () {
  const R = G.realm(), q = R.quest; if (!q || q.k !== 'deliver') return '바칠 의뢰가 없습니다';
  if ((G.colonyStock()[q.item] || 0) < q.n) return G.ITEM[q.item].name + '이(가) 모자랍니다';
  G.removeItems(q.item, q.n); questDone(q); return null;
};
function questDone(q) {
  const R = G.realm(), K = G.kingdom(), c = G.candidate();
  R.quest = null; if (K) G.goodwill(K.id, 8, '황실 의뢰');
  if (c) G.addHonor(c, q.honor, '황실 의뢰');
  G.msg(`황실 의뢰를 마쳤습니다. ${c ? first(c.name) + ' 명예 +' + q.honor : ''}`, 'good');
}
function questFail(q, why) {
  const R = G.realm(), K = G.kingdom(); R.quest = null; if (K) G.goodwill(K.id, q.k === 'guest' ? -25 : -6, '황실 의뢰 실패');
  G.letter({ title: '황실 의뢰 실패', kind: 'bad', text: why });
}
G.HOUR_HOOKS.push(function () {
  const S = G.S, R = G.realm(), q = R.quest; if (!q) return;
  if (q.k === 'guest') {
    const p = S.pawns.find(x => x.id === q.pid);
    if (!p || p.dead) return questFail(q, '귀빈이 마을에서 목숨을 잃었습니다. 황실이 몹시 노했습니다.');
    if (S.tick >= q.until) { for (const c of G.colonists()) G.addMem(c, 'royal_guest_pleased'); questDone(q); }
  } else if (q.k === 'beast') {
    const p = S.pawns.find(x => x.id === q.pid);
    if (!p || p.dead) questDone(q); else if (S.tick >= q.until) questFail(q, '괴수가 달아났습니다.');
  } else if (S.tick >= q.until) questFail(q, '정해진 날까지 공물을 바치지 못했습니다.');
});
if (G.MINOR) G.MINOR.push({ k: 'royalquest', w: 0.5, cd: 7, day: 4 });

/* 무공: 작위가 있는 정착민이 습격자를 쓰러뜨리면 작은 명예 */
const _kill = G.kill;
G.kill = function (p, src) {
  const was = p && !p.dead && p.fac === 'enemy' && p.lord;
  const r = _kill.apply(this, arguments);
  if (was && p.dead && src && src.fac === 'col' && tOf(src) >= 1 && G.chance(0.25)) G.addHonor(src, 1, '무공');
  return r;
};

/* 불러오기 */
const _mig = G.migrate;
G.migrate = function () {
  const r = _mig.apply(this, arguments); const S = G.S; if (S && !S.realm) G.realm();
  // 옛 저장: 작위가 6단계(공작=5)였다 — 후작이 끼어들었으므로 공작은 6으로
  if (S && S.realm && !S.realm.tv) { S.realm.tv = 2; for (const p of S.pawns) if (p.title === 5) p.title = 6; }
  return r;
};
const _ng = G.newGame;
G.newGame = function () { const r = _ng.apply(this, arguments); G.S.realm = null; G.realm().tv = 2; return r; };
})();
