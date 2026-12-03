/* 변경의 불씨 — 심리·사회
   성별·끌림, 편안함·바깥 공기 욕구, 여가 종류와 내성, 기대치(마을 재산), 방 역할과 인상,
   정신 붕괴 3단계(가벼움·심각·극단), 영감, 술·파이프잎·광전사의 물약과 중독,
   의견·대화·모욕·주먹다짐·연애·청혼·결혼식·이별, 가족과 죽음의 슬픔 */
(function () {
'use strict';
const G = globalThis.G, C = G.C;
const first = n => String(n || '').split(' ')[0];
const T = G.THOUGHT;

/* ───────────── 1. 성별·끌림 ───────────── */
const FEM = new Set(['이졸데', '마렌', '엘가', '리세트', '아델', '카이라', '미라벨', '군힐드', '릴리안', '에스메', '시그리드', '네리사', '윌로', '플로라', '디어드리', '아스트리드', '로위나', '세렌', '마틸다', '이본', '베아트릭스', '그웬', '엘로웬']);
const MAS = new Set(['에드릭', '브란', '토르빈', '오스윈', '하랄', '고드윈', '롤란', '오도', '바르톨', '레오릭', '알드레드', '코르빈', '태멀린', '기욤', '울프릭', '케드릭', '라그나', '단테르', '휴버트']);
G.SEX = { m: '남자', f: '여자' };
G.ORIENT = { str: '이성에게 끌림', bi: '누구에게나 끌림', gay: '동성에게 끌림', ace: '연애에 관심 없음' };
G.rollSex = function (p, rng) {
  rng = rng || G.rnd; const nm = first(p.name);
  if (!p.sex) p.sex = FEM.has(nm) ? 'f' : MAS.has(nm) ? 'm' : (rng() < 0.5 ? 'f' : 'm');
  if (!p.orient) { const r = rng(); p.orient = r < 0.8 ? 'str' : r < 0.9 ? 'bi' : r < 0.97 ? 'gay' : 'ace'; }
};
function initSoc(p) {
  if (p.cmf == null) p.cmf = 0.5;
  if (p.outd == null) p.outd = 0.8;
  if (!p.tol) p.tol = {};
  if (!p.rel) p.rel = {};
  if (!p.opm) p.opm = [];
  if (!p.addict) p.addict = {};
  if (!p.drug) p.drug = {};
}
G.initSoc = initSoc;
const humanoid = p => p.kind === 'human' || !!(G.KINDS[p.kind] || {}).humanoid;
const _roll = G.rollColonist;
G.rollColonist = function (rng, ex) { const c = _roll(rng, ex); G.rollSex(c, rng); return c; };
const _base = G.basePawn;
G.basePawn = function (o) { const p = _base(o); if (humanoid(p)) { G.rollSex(p); initSoc(p); } return p; };
const _recruit = G.recruit;
G.recruit = function (p) { _recruit(p); p.sex = null; p.orient = null; G.rollSex(p); p.rel = {}; p.opm = []; initSoc(p); };

/* ───────────── 2. 생각(기분) 항목 ───────────── */
Object.assign(T, {
  uncomfy: { name: '불편함', v: -3 }, comfy: { name: '편안함', v: 3 }, vcomfy: { name: '아주 편안함', v: 5 },
  cabin1: { name: '바깥 공기가 그리움', v: -3 }, cabin2: { name: '갇혀 지내 답답함', v: -7 },
  admired: { name: '예술품을 감상함', v: 3, dur: 1 }, admired_great: { name: '걸작을 감상함', v: 6, dur: 1.5 },
  smoked: { name: '파이프잎 한 대', v: 6, dur: 0.5 },
  drunk: { name: '얼큰하게 취함', v: 4 },
  rage_high: { name: '광전사의 분노', v: 0 },
  insulted: { name: '모욕을 들음', v: -5, dur: 1, stack: 3 },
  deep_talk: { name: '마음이 통하는 대화', v: 3, dur: 1, stack: 2 },
  rebuffed: { name: '고백을 거절당함', v: -6, dur: 4 },
  new_lover: { name: '사랑에 빠짐', v: 10, dur: 6 },
  engaged: { name: '약혼', v: 10, dur: 6 },
  proposal_no: { name: '청혼을 거절당함', v: -12, dur: 8 },
  newlywed: { name: '신혼', v: 14, dur: 12 },
  wedding: { name: '마을 결혼식에 참석함', v: 5, dur: 2 },
  dumped: { name: '버림받음', v: -12, dur: 10 }, broke_up: { name: '헤어짐', v: -4, dur: 5 },
  partner_room: { name: '사랑하는 사람과 같은 방에서 지냄', v: 5 },
  partner_died: { name: '사랑하는 사람을 잃음', v: -22, dur: 30 },
  kin_died: { name: '혈육을 잃음', v: -14, dur: 15 },
  friend_died: { name: '친구를 잃음', v: -8, dur: 10, stack: 3 },
  rival_died: { name: '미운 사람이 죽음', v: 4, dur: 5, stack: 3 },
  col_left: { name: '동료가 마을을 떠남', v: -5, dur: 5 },
  fought: { name: '주먹다짐을 벌임', v: -4, dur: 2 },
  inspired: { name: '영감이 떠오름', v: 5 },
});

/* ───────────── 3. 편안함·바깥 공기 ───────────── */
function needTick(p) {
  if (p.cmf == null) initSoc(p);
  const S = G.S, i = G.ptile(p), lying = !!((p.job && p.job.lying) || (p.down && p.inBed));
  let c = 0;
  if (lying && p.inBed) { const b = S.blds.get(p.inBed); if (b && G.seatComfort) c = G.seatComfort(b.i); }
  else if (!p.path && p.job && G.seatComfort) c = G.seatComfort(i);
  if (c > p.cmf) p.cmf = Math.min(c, p.cmf + 0.05); else p.cmf = Math.max(0, p.cmf - 0.005);
  const roofed = S.roof ? !!S.roof[i] : G.indoors(i);
  if (roofed) p.outd = Math.max(0, p.outd - (lying ? 0.0006 : 0.0025)); else p.outd = Math.min(1, p.outd + 0.03);
}

/* ───────────── 4. 기대치: 마을이 부유해질수록 바라는 것도 많아진다 ───────────── */
const EXP = [[7000, 12, '아주 낮은 기대'], [20000, 8, '낮은 기대'], [50000, 4, '보통의 기대'], [110000, 0, '높은 기대'], [220000, -5, '아주 높은 기대'], [Infinity, -10, '하늘을 찌르는 기대']];
EXP.forEach((e, k) => { T['exp' + k] = { name: e[2], v: e[1] }; });
G.expectLevel = function () { const w = C.wealthC != null ? C.wealthC : (C.wealthC = G.wealth()); let k = 0; while (w >= EXP[k][0]) k++; return k; };

/* ───────────── 5. 여가 종류와 내성 ───────────── */
G.JOYK = { physical: '운동', cerebral: '두뇌', spiritual: '영적', social: '사교', drink: '음주', smoke: '흡연', walk: '산책', art: '감상', music: '음악', read: '독서', cosmic: '별 보기' };
Object.assign(G.BLD, {
  dice: { name: '주사위 탁자', cat: 'joy', cost: { wood: 40 }, work: 180, hp: 80, joy: '주사위 놀이', joyRate: 1.1, jk: 'social', desc: '여럿이 둘러앉아 주사위를 굴린다. 여가(사교).' },
  harp: { name: '하프', cat: 'joy', cost: { wood: 60, silver: 5 }, work: 500, hp: 80, joy: '하프 연주', joyRate: 1.4, jk: 'music', beauty: 2, desc: '은줄을 맨 하프. 여가(음악), 아름다움 +2.' },
  bookshelf: { name: '책장', cat: 'joy', cost: { wood: 50 }, work: 260, hp: 90, joy: '독서', joyRate: 1.2, jk: 'read', req: 'stonework', desc: '연대기와 기사 이야기가 꽂힌 책장. 여가(독서).' },
  starglass: { name: '별 관측경', cat: 'joy', cost: { wood: 30, iron: 25, silver: 10 }, work: 600, hp: 90, joy: '별 관측', joyRate: 1.5, jk: 'cosmic', req: 'arcane1', desc: '마법탑에서 쓰던 놋쇠 관측경. 여가(별 보기).' },
});
const JK0 = { horseshoe: 'physical', boardgame: 'cerebral', shrine: 'spiritual' };
for (const k in JK0) if (G.BLD[k]) G.BLD[k].jk = JK0[k];
G.joyKindOf = function (j) {
  if (j.jk) return j.jk; if (j.walk) return 'walk'; if (j.ale != null) return 'drink';
  const b = j.b && G.S.blds.get(j.b); return b ? (G.BLD[b.t].jk || 'physical') : 'walk';
};
function applyTol(p, k, j0, g) {
  if (!(g > 0)) return; const t = p.tol || (p.tol = {});
  p.joy = Math.min(1, j0 + g * (1 - (t[k] || 0)));
  t[k] = Math.min(0.9, (t[k] || 0) + g * 0.35);
}
const tolW = (p, k) => { const t = (p.tol || {})[k] || 0; return (1 - t) * (1 - t); };
const awake = p => !p.down && !p.mental && !p.drafted && !(p.job && p.job.lying) && !p.dead;
function chatMate(p) {
  const S = G.S, from = G.ptile(p); let best = null, bd = 1e9;
  for (const o of G.colonists()) {
    if (o === p || !awake(o) || (o.job && o.job.work) || G.cheb(G.ptile(o), from) > 25) continue;
    const d = G.cheb(G.ptile(o), from) - G.opinion(p, o) * 0.1;
    if (d < bd && G.reachable(from, G.ptile(o), true)) { bd = d; best = o; }
  }
  return best;
}
function jobJoy2(p) {
  const S = G.S, from = G.ptile(p), opts = [];
  for (const b of S.blds.values()) {
    const d = G.BLD[b.t]; if (b.bp || !d.joy) continue;
    if (d.fuel && G.fuelOk && !G.fuelOk(b)) continue;
    if (G.isRes('joy:' + b.id, p) || G.cheb(b.i, from) > 45 || !G.reachable(from, b.i, true)) continue;
    const k = d.jk || 'physical';
    opts.push({ w: d.joyRate * 2 * tolW(p, k) * (G.qMul ? G.qMul('comfort', b.q) : 1), j: { type: 'joy', b: b.id, jk: k, res: ['joy:' + b.id] } });
  }
  let art = null, ad = 1e9;
  for (const b of S.blds.values()) { const d = G.BLD[b.t]; if (b.bp || !d.art) continue; const dd = G.cheb(b.i, from); if (dd < ad && dd < 40 && !G.isRes('admire:' + b.id, p) && G.reachable(from, b.i, true)) { ad = dd; art = b; } }
  if (art) opts.push({ w: 1.6 * tolW(p, 'art'), j: { type: 'admire', b: art.id, res: ['admire:' + art.id], label: '예술품 감상' } });
  if (p.joy < 0.6) for (const k of ['ale', 'wine', 'pipeweed']) {
    if (!G.drugOk(p, k, 'joy')) continue;
    const i = G.findItem(p, (it, ii) => it.t === k && !G.isRes('item:' + ii, p), 50);
    if (i != null) opts.push({ w: 2 * tolW(p, G.DRUG[k].jk), j: { type: 'drug', i, t: k, res: ['item:' + i], label: G.DRUG[k].verb } });
  }
  const mate = chatMate(p);
  if (mate) opts.push({ w: 1.7 * tolW(p, 'social'), j: { type: 'socchat', pid: mate.id, label: '수다: ' + first(mate.name) } });
  opts.push({ w: tolW(p, 'walk') + 0.08, j: { type: 'joy', walk: true, jk: 'walk' } });
  return G.wpick(opts, o => o.w).j;
}
const J = G.JOBS;
const _joy = J.joy;
J.joy = function (p, j) {
  const j0 = p.joy, r = _joy(p, j), g = p.joy - j0;
  if (g > 0) applyTol(p, G.joyKindOf(j), j0, g);
  if (r === true && j.b) roomMem(p, G.S.blds.get(j.b), 'rec');
  return r;
};
J.admire = function (p, j) {
  const b = G.S.blds.get(j.b); if (!b || b.bp) return false;
  if (!j.s) { const r = G.goTo(p, b.i, { adj: true, adjOnly: true }); if (r === -1) return false; if (r !== 1) return; j.s = 1; }
  j.t = (j.t || 0) + 1; const j0 = p.joy;
  p.joy = Math.min(1, p.joy + (1 + (b.q || 0) * 0.15) / (1.6 * G.TPH)); applyTol(p, 'art', j0, p.joy - j0);
  if (p.joy >= 0.98 || j.t > 1.5 * G.TPH) { G.addMem(p, (b.q || 0) >= 4 ? 'admired_great' : 'admired'); return true; }
};
J.socchat = function (p, j) {
  const o = G.pawn(j.pid); if (!o || !awake(o)) return false;
  if (!j.s) {
    const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false;
    if (r !== 1) { j.w = (j.w || 0) + 1; return j.w > 500 ? false : undefined; }
    j.s = 1;
  }
  if (G.cheb(G.ptile(p), G.ptile(o)) > 2) { j.s = 0; return; }
  j.t = (j.t || 0) + 1; const j0 = p.joy;
  p.joy = Math.min(1, p.joy + 1.2 / (1.5 * G.TPH)); applyTol(p, 'social', j0, p.joy - j0);
  if (j.t % 100 === 1) G.interact(p, o, G.chance(0.25) ? 'deep' : 'chat');
  if (p.joy >= 0.98 || j.t > 1.2 * G.TPH) return true;
};
G.jobJoy2 = jobJoy2;
G.THINK_MOD.push(function (p, tries, F) { for (let k = 0; k < tries.length; k++) if (tries[k] === F.joy) tries[k] = jobJoy2; });

/* ───────────── 6. 방 역할과 인상 ───────────── */
G.ROLE = { bedroom: '침실', barracks: '막사', dining: '식당', rec: '휴게실', diningrec: '식당 겸 휴게실', hospital: '병실', kitchen: '부엌', workshop: '작업장', lab: '서재', temple: '신전', prison: '감옥', throne: '왕좌의 방', store: '창고', room: '방' };
const TIER = [[-1e9, '끔찍한'], [0, '초라한'], [20, '수수한'], [30, '평범한'], [40, '괜찮은'], [50, '꽤 근사한'], [65, '근사한'], [85, '아주 근사한'], [120, '훌륭한'], [170, '눈부신'], [240, '경이로운']];
G.impTier = v => { let t = 0; for (let k = 0; k < TIER.length; k++) if (v >= TIER[k][0]) t = k; return t; };
G.impName = v => TIER[G.impTier(v)][1];
const ROOM_V = {
  bedroom: [-5, -3, -1, 0, 1, 2, 3, 4, 5, 6, 8], barracks: [-6, -5, -4, -3, -3, -2, -1, 0, 1, 2, 3],
  dining: [-4, -2, 0, 0, 1, 2, 3, 4, 5, 6, 7], rec: [-3, -1, 0, 0, 1, 2, 3, 4, 5, 6, 7], hospital: [-3, -1, 0, 0, 1, 1, 2, 2, 3, 3, 4],
};
const ROOM_DUR = { dining: 0.5, rec: 0.5 };
for (const role in ROOM_V) ROOM_V[role].forEach((v, t) => { T['rm_' + role + '_' + t] = { name: `${TIER[t][1]} ${role === 'rec' ? '휴게 공간' : G.ROLE[role]}`, v, dur: ROOM_DUR[role] }; });
function bldWorth(b) { const d = G.BLD[b.t]; let v = 0; for (const k in d.cost || {}) v += d.cost[k] * ((G.ITEM[k] && G.ITEM[k].val) || 1); return v * (G.qMul ? G.qMul('val', b.q) : 1); }
const sf = x => x < 0 ? x : x <= 1 ? x : 1 + Math.log(x) * 0.6;
function computeImp(r) {
  const S = G.S; let wealth = 0, beauty = 0, filth = 0;
  for (const b of r.blds || []) wealth += bldWorth(b);
  for (const i of r.cells) { if (G.tileBeauty) beauty += G.tileBeauty(i); if (S.filth) filth += S.filth[i]; if (S.floor[i]) wealth += 2; }
  const f = [sf(wealth / 450), sf(beauty / r.size / 2.2), sf(r.size / 90), sf(1 - filth / r.size / 1.5)];
  const avg = (f[0] + f[1] + f[2] + f[3]) / 4, mn = Math.min(...f);
  return Math.round((avg + (mn - avg) * 0.35) * 100);
}
G.impress = r => !r ? 0 : (r.imp != null ? r.imp : (r.imp = computeImp(r)));
G.roomRole = r => (r && r.role) || 'room';
const _roomStats = G.roomStats;
G.roomStats = function () {
  _roomStats();
  if (!C.rooms) return;
  const S = G.S, own = new Map();
  for (const p of S.pawns) if (!p.dead && p.fac === 'col' && p.bed) own.set(p.bed, p);
  for (const r of C.rooms) if (r) r.blds = [];
  for (const b of S.blds.values()) { if (b.bp) continue; const r = G.roomAt(b.i); if (r) r.blds.push(b); }
  for (const r of C.rooms) if (r) {
    const c = { bed: 0, pbed: 0, med: 0, table: 0, joy: 0, cook: 0, lab: 0, bench: 0, shrine: 0, throne: 0, owners: [] };
    for (const b of r.blds) {
      const d = G.BLD[b.t];
      if (d.bed) { if (b.prison) c.pbed++; else { c.bed++; if (d.med) c.med++; const o = own.get(b.id); if (o) c.owners.push(o); } }
      if (d.table) c.table++; if (d.joy) c.joy++; if (d.throne) c.throne++;
      if (b.t === 'shrine' || d.altar) c.shrine++;
      if (d.bench) { if (d.research) c.lab++; else if ((d.recipes || []).some(k => ['meal', 'feast', 'lavish'].includes(k))) c.cook++; else c.bench++; }
    }
    let stock = 0; for (const i of r.cells) { const z = S.zone[i] && S.zones.get(S.zone[i]); if (z && z.type === 'stock') stock++; }
    const couple = c.bed === 2 && c.owners.length === 2 && G.isPartner(c.owners[0], c.owners[1]);
    r.role = c.pbed ? 'prison' : c.throne ? 'throne' : c.bed ? (c.med && c.med >= c.bed ? 'hospital' : c.bed === 1 || couple ? 'bedroom' : 'barracks')
      : c.shrine ? 'temple' : c.table && c.joy ? 'diningrec' : c.table ? 'dining' : c.joy ? 'rec' : c.cook ? 'kitchen' : c.lab ? 'lab' : c.bench ? 'workshop' : stock > r.size * 0.4 ? 'store' : 'room';
    r.imp = computeImp(r);
  }
};
function roomMem(p, b, kind) {
  if (!b || G.trait(p, 'ascetic')) return; const r = G.roomAt(b.i); if (!r) return;
  const role = G.roomRole(r);
  if (kind === 'rec' && role !== 'rec' && role !== 'diningrec') return;
  if (kind === 'dining' && role !== 'dining' && role !== 'diningrec') return;
  const k = 'rm_' + kind + '_' + G.impTier(G.impress(r)); if (T[k].v) G.addMem(p, k);
}
G.ON_EAT.push(function (p, it, j) { if (j && j.seat != null && !p.mental) { const r = G.roomAt(j.seat); if (r) roomMem(p, { i: j.seat }, 'dining'); } });

/* ───────────── 7. 정신 붕괴 3단계 ───────────── */
Object.assign(G.MENTAL.daze, { tier: 1, icon: '💫' });
Object.assign(G.MENTAL.binge, { tier: 1, icon: '🍖' });
Object.assign(G.MENTAL.hide, { tier: 1, icon: '😞' });
Object.assign(G.MENTAL.tantrum, { tier: 2, icon: '💢' });
Object.assign(G.MENTAL, {
  insult: { name: '독설', desc: '만나는 사람마다 모욕을 퍼붓는다', tier: 1, icon: '🗯' },
  drink: { name: '폭음', desc: '술독에 빠져 정신없이 마신다', tier: 2, icon: '🍺' },
  fire: { name: '방화 충동', desc: '불을 지르고 다닌다', tier: 2, icon: '🔥', w: 0.3 },
  berserk: { name: '광란', desc: '눈에 띄는 사람을 모두 공격한다', tier: 3, icon: '👹' },
  murder: { name: '살의', desc: '가장 미워하는 사람을 죽이려 든다', tier: 3, icon: '🗡', w: 0.7 },
  leave: { name: '마을을 버림', desc: '모든 것을 버리고 변경을 떠난다', tier: 3, icon: '🚶', w: 0.5 },
  catatonic: { name: '넋을 잃음', desc: '주저앉아 아무 반응도 하지 않는다', tier: 3, icon: '😶' },
  fight: { name: '주먹다짐', desc: '시비가 붙어 맨주먹으로 싸운다', tier: 0, icon: '👊' },
});
const TIERN = ['', '가벼운', '심각한', '극단적인'];
G.breakAt = p => { const m = G.traitVal(p, 'breakMod', 0); return [35 + m, 20 + m, 5 + m]; };
function hated(p) { let best = null, bv = -20; for (const o of G.colonists()) { if (o === p || o.down) continue; const v = G.opinion(p, o); if (v < bv) { bv = v; best = o; } } return best; }
function breakOk(p, k) {
  const S = G.S, from = G.ptile(p);
  if (k === 'binge') return G.findItem(p, it => !!G.ITEM[it.t].nut, 60) != null;
  if (k === 'drink') return G.findItem(p, it => G.DRUG[it.t] && G.DRUG[it.t].chem === 'alc', 80) != null;
  if (k === 'insult') return G.colonists().some(o => o !== p && awake(o) && G.reachable(from, G.ptile(o), true));
  if (k === 'fire') return [...S.blds.values()].some(b => !b.bp && G.bldFlam && G.bldFlam(b) > 0.3 && G.cheb(b.i, from) < 30);
  if (k === 'murder') return !!hated(p);
  if (k === 'leave') return G.colonists().length > 2;
  return k !== 'fight';
}
G.startMental = function (p, k, extra) {
  const S = G.S, M = G.MENTAL[k];
  if (p.job) G.endJob(p);
  const dur = k === 'catatonic' ? G.ri(16, 30) : k === 'berserk' ? G.ri(3, 6) : k === 'leave' ? 48 : k === 'fight' ? 1 : M.tier >= 2 ? G.ri(6, 14) : G.ri(4, 10);
  p.mental = Object.assign({ k, until: S.tick + G.TPH * dur }, extra || {});
  if (k === 'murder') { const t = hated(p); p.mental.tgt = t && t.id; }
  if (k === 'fight') return;
  const tg = p.mental.tgt && G.pawn(p.mental.tgt);
  G.letter({ title: `${TIERN[M.tier]} 정신 붕괴: ${M.name}`, kind: M.tier >= 3 ? 'bad' : 'warn', at: G.ptile(p),
    text: `${p.name}이(가) 버티지 못하고 무너졌습니다 — ${M.desc}${tg ? ` (${first(tg.name)})` : ''}.\n기분을 끌어올릴 것(좋은 방·음식·여가·편안한 의자)을 마련하세요.${M.tier >= 3 ? '\n징집해 붙잡거나, 쓰러뜨려 진정시킬 수도 있습니다.' : ''}` });
};
G.tryBreak = function (p) {
  if (p.mental || p.down || p.drafted || p.fac !== 'col') return;
  const [mi, ma, ex] = G.breakAt(p); let tier = 0;
  if (p.mood < ex && G.chance(1 / (0.7 * 24))) tier = 3;
  else if (p.mood < ma && G.chance(1 / (3 * 24))) tier = 2;
  else if (p.mood < mi && G.chance(1 / (10 * 24))) tier = 1;
  if (!tier) return;
  let ks = Object.keys(G.MENTAL).filter(k => G.MENTAL[k].tier === tier && breakOk(p, k));
  if (!ks.length) ks = ['daze'];
  G.startMental(p, G.wpick(ks, k => G.MENTAL[k].w || 1));
};
function endMental(p, quiet) {
  const m = p.mental; p.mental = null; G.endJob(p);
  if (m.k === 'fight') { const o = G.pawn(m.tgt); if (o) { G.addOp(p, o, 'fought'); G.addMem(p, 'fought'); } return; }
  if (!quiet) { G.addMem(p, 'catharsis'); G.msg(`${first(p.name)}이(가) 정신을 차렸습니다.`, 'good'); }
}
function wander(p, r) {
  const S = G.S, W = S.W;
  for (let k = 0; k < 10; k++) { const x = Math.round(p.x) + G.ri(-r, r), y = Math.round(p.y) + G.ri(-r, r); if (G.inb(x, y) && G.standable(x + y * W) && G.reachable(G.ptile(p), x + y * W)) return G.setJob(p, { type: 'wander', to: x + y * W }); }
  return G.setJob(p, { type: 'wait', until: S.tick + 60 });
}
function nearestFoe(p) {
  let best = null, bd = 30;
  for (const o of G.S.pawns) { if (o.dead || o.down || o === p || !G.hostile(p, o)) continue; const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; best = o; } }
  return best;
}
function attackH(p, m) {
  let t = m.tgt ? G.pawn(m.tgt) : null;
  if (m.k === 'fight' && (!t || t.down || !t.mental || t.mental.k !== 'fight' || t.mental.tgt !== p.id)) return endMental(p);
  if (m.k === 'murder' && (!t || t.down)) return endMental(p);
  if (m.k === 'berserk' && (!t || t.down || G.S.tick % 60 === 0)) { t = nearestFoe(p); m.tgt = t ? t.id : null; }
  if (!t) { if (!p.job) wander(p, 8); if (p.job) G.runJob(p); return; }
  const w = G.weaponOf(p), rng = w.melee ? 1.5 : (w.range || 8), d = Math.hypot(t.x - p.x, t.y - p.y);
  if (d <= rng && (w.melee || G.los(G.ptile(p), G.ptile(t)))) { if (p.job) G.endJob(p); G.tryAttack(p, t); return; }
  if (!p.job || p.job.type !== 'chase' || p.job.pid !== t.id) G.setJob(p, { type: 'chase', pid: t.id });
  G.runJob(p);
}
J.chase = function (p, j) { const t = G.pawn(j.pid); if (!t) return false; const r = G.goTo(p, G.ptile(t), { adj: true, lazy: true }); if (r === -1) return false; if (r === 1) return true; };
const MH = {
  berserk: attackH, murder: attackH, fight: attackH,
  catatonic(p, m) { if (!p.job || p.job.type !== 'wait') G.setJob(p, { type: 'wait', until: m.until, lying: true }); G.runJob(p); },
  insult(p, m) {
    if (!p.job) {
      const S = G.S, from = G.ptile(p);
      const cs = G.colonists().filter(o => o !== p && awake(o) && G.cheb(G.ptile(o), from) < 40 && G.reachable(from, G.ptile(o), true));
      if (S.tick < (m.wait || 0) || !cs.length) wander(p, 6); else G.setJob(p, { type: 'insultgo', pid: G.pick(cs).id });
    }
    if (p.job) G.runJob(p);
  },
  drink(p, m) {
    if (!p.job) { const i = G.findItem(p, (it, ii) => G.DRUG[it.t] && G.DRUG[it.t].chem === 'alc' && !G.isRes('item:' + ii, p), 80); if (i != null) G.setJob(p, { type: 'drug', i, t: G.S.items.get(i).t, res: ['item:' + i] }); else wander(p, 8); }
    if (p.job) G.runJob(p);
  },
  fire(p, m) {
    if (!p.job) {
      const S = G.S, from = G.ptile(p);
      const bs = (m.n || 0) < 3 ? [...S.blds.values()].filter(b => !b.bp && G.bldFlam && G.bldFlam(b) > 0.3 && G.cheb(b.i, from) < 30 && G.reachable(from, b.i, true)) : [];
      if (bs.length) G.setJob(p, { type: 'arson', b: G.pick(bs).id }); else wander(p, 10);
    }
    if (p.job) G.runJob(p);
  },
  leave(p, m) {
    if (!p.job || p.job.type !== 'leave') { const to = G.edgeSpawn(true); G.setJob(p, { type: 'leave', to }); }
    G.runJob(p);
  },
};
J.insultgo = function (p, j) {
  const o = G.pawn(j.pid); if (!o || o.down) return false;
  const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) { j.w = (j.w || 0) + 1; return j.w > 600 ? false : undefined; }
  G.interact(p, o, 'insult'); if (p.mental) p.mental.wait = G.S.tick + 150; return true;
};
J.arson = function (p, j) {
  const b = G.S.blds.get(j.b); if (!b || b.bp) return false;
  const r = G.goTo(p, b.i, { adj: true, adjOnly: true }); if (r === -1) return false; if (r !== 1) return;
  p.working = b.i; j.t = (j.t || 0) + 1; if (j.t < 60) return;
  if (G.ignite) G.ignite(b.i, 0.6); if (p.mental) p.mental.n = (p.mental.n || 0) + 1;
  G.msg(`${first(p.name)}이(가) ${G.BLD[b.t].name}에 불을 질렀습니다!`, 'danger', b.i); return true;
};
J.leave = function (p, j) {
  const r = G.goTo(p, j.to); if (r === -1) { j.to = G.edgeSpawn(true); return; } if (r !== 1) return;
  const S = G.S; G.unreserve(p); G.dropCarry(p);
  p.dead = true; p.left = true; S.stats.left = (S.stats.left || 0) + 1;
  for (const o of G.colonists()) if (o !== p) G.addMem(o, 'col_left');
  G.letter({ title: '마을을 떠난 사람', kind: 'bad', text: `${p.name}이(가) 끝내 모든 것을 내려놓고 변경 너머로 떠나 버렸습니다.\n다시는 돌아오지 않을 것입니다.` });
  return true;
};
const _tickMental = G.tickMental;
G.tickMental = function (p) {
  const m = p.mental, h = MH[m.k];
  if (!h) return _tickMental(p);
  if (G.S.tick >= m.until && m.k !== 'leave') return endMental(p);
  h(p, m);
};
/* 적대 관계: 광란·살의·주먹다짐 */
const _host = G.hostile;
const PEOPLE = new Set(['col', 'pet', 'prisoner', 'visitor', 'trader', 'ally']);
function mHost(m, self, o) { if (!m) return false; if ((m.k === 'fight' || m.k === 'murder') && m.tgt === o.id) return true; return m.k === 'berserk' && PEOPLE.has(o.fac); }
G.hostile = function (a, b) {
  if (!a || !b || a === b || a.dead || b.dead) return false;
  if (mHost(a.mental, a, b) || mHost(b.mental, b, a)) return true;
  return _host(a, b);
};
const _weaponOf = G.weaponOf;
G.weaponOf = function (p) { if (p.mental && p.mental.k === 'fight' && G.WEAPON.fists) return G.WEAPON.fists; return _weaponOf(p); };
G.startFight = function (a, b) {
  if (a.mental || b.mental || a.down || b.down || a.drafted || b.drafted) return false;
  G.startMental(a, 'fight', { tgt: b.id }); G.startMental(b, 'fight', { tgt: a.id });
  G.msg(`${first(a.name)}와(과) ${first(b.name)} 사이에 주먹다짐이 벌어졌습니다!`, 'danger', G.ptile(a));
  return true;
};

/* ───────────── 8. 영감 ───────────── */
G.INSP = {
  create: { name: '창작 영감', desc: '다음 작품·제작품의 품질이 두 단계 오른다', days: 4, ok: p => G.lv(p, 'craft') >= 4 || G.lv(p, 'art') >= 4 },
  work: { name: '일에 대한 열정', desc: '모든 작업 속도 +60%', days: 1.5, ok: () => true },
  fight: { name: '전투의 열기', desc: '근접 명중 +25%, 근접 피해 +25%', days: 2, ok: p => G.isViolent(p) },
  shoot: { name: '매의 눈', desc: '원거리 명중 +40%', days: 2, ok: p => G.isViolent(p) },
  heal: { name: '치유의 손길', desc: '수술 성공률 +30%', days: 3, ok: p => G.lv(p, 'med') >= 4 },
};
const insp = (p, k) => p.inspire && p.inspire.k === k && (!p.inspire.until || p.inspire.until > G.S.tick);
G.insp = insp;
function hourInspire(p) {
  const S = G.S;
  if (p.inspire) { if (p.inspire.until && p.inspire.until <= S.tick) { G.msg(`${first(p.name)}의 ${G.INSP[p.inspire.k].name}이(가) 사라졌습니다.`, 'info'); p.inspire = null; } return; }
  if (p.mood < 75 || p.mental || p.down || !G.chance(1 / (8 * 24))) return;
  const ks = Object.keys(G.INSP).filter(k => G.INSP[k].ok(p)); if (!ks.length) return;
  const k = G.pick(ks), d = G.INSP[k];
  p.inspire = { k, until: S.tick + d.days * G.DAY };
  G.letter({ title: '영감: ' + d.name, kind: 'good', at: G.ptile(p), text: `${p.name}에게 영감이 떠올랐습니다 — ${d.desc}.\n${d.days}일 안에 쓰지 않으면 사라집니다.` });
}
const _ws = G.workSpeed; G.workSpeed = function (p, sk) { const s = _ws(p, sk); return insp(p, 'work') ? s * 1.6 : s; };
const _mha = G.meleeHitAdd; G.meleeHitAdd = function (p) { return (_mha ? _mha(p) : 0) + (insp(p, 'fight') ? 0.25 : 0) + (p.drug && p.drug.rage > 0 ? 0.12 : 0); };
const _mm = G.meleeMul; G.meleeMul = function (p) { return (_mm ? _mm(p) : 1) * (insp(p, 'fight') ? 1.25 : 1) * (p.drug && p.drug.rage > 0 ? 1.2 : 1); };
const _am = G.accMul; G.accMul = function (p, w) { return (_am ? _am(p, w) : 1) * (insp(p, 'shoot') ? 1.4 : 1) * (p.drug && p.drug.drunk > 0.3 ? 0.8 : 1); };
const _sc = G.surgeryChance; if (_sc) G.surgeryChance = function (doc, pat) { const c = _sc(doc, pat); return insp(doc, 'heal') ? Math.min(0.98, c + 0.3) : c; };

/* ───────────── 9. 술·파이프잎·광전사의 물약, 중독 ───────────── */
G.CHEM = {
  alc: { name: '술', add: '술 중독', wd: '금단 증상: 술' },
  pipe: { name: '파이프잎', add: '파이프잎 중독', wd: '금단 증상: 파이프잎' },
  rage: { name: '광전사의 물약', add: '광전사의 물약 중독', wd: '금단 증상: 광전사의 물약' },
};
for (const c in G.CHEM) T['wd_' + c] = { name: G.CHEM[c].wd, v: c === 'rage' ? -25 : -18 };
G.DRUG = {
  ale: { chem: 'alc', jk: 'drink', joy: 0.4, addict: 0.01, drunk: 0.22, thought: 'ale', verb: '에일 마시기' },
  wine: { chem: 'alc', jk: 'drink', joy: 0.5, addict: 0.012, drunk: 0.28, thought: 'wine', verb: '포도주 마시기' },
  pipeweed: { chem: 'pipe', jk: 'smoke', joy: 0.45, addict: 0.015, smoke: 1, thought: 'smoked', verb: '파이프 피우기' },
  ragedraught: { chem: 'rage', joy: 0, addict: 0.05, rage: 1, verb: '광전사의 물약 마시기' },
};
Object.assign(G.ITEM, {
  pipeleaf: { name: '파이프잎', cat: 'mat', stack: 50, val: 3, rot: 40 },
  pipeweed: { name: '파이프잎 담배', cat: 'joy', stack: 25, val: 14 },
  ragedraught: { name: '광전사의 물약', cat: 'joy', stack: 10, val: 45 },
});
G.PLANT.push({ k: 'pipeleaf', name: '파이프잎', crop: true, grow: 11, yield: { pipeleaf: 6 }, work: 90, col: '#8a9a44', req: 'pipecraft', desc: '말려 파이프에 채운다' });
G.PL.pipeleaf = G.PLANT.length - 1; G.CROPS.push('pipeleaf');
G.RESEARCH.pipecraft = { name: '파이프잎 재배', cost: 900, req: ['herbal'], desc: '파이프잎 작물, 약제대에서 파이프잎 담배' };
Object.assign(G.RECIPE, {
  pipeweed: { name: '파이프잎 담배', ing: [{ any: ['pipeleaf'], n: 4 }], out: { pipeweed: 2 }, work: 160, skill: 'plant', wt: 'craft', req: 'pipecraft' },
  ragedraught: { name: '광전사의 물약', ing: [{ any: ['herbs'], n: 3 }, { any: ['mana'], n: 1 }, { any: ['meat'], n: 5 }], out: { ragedraught: 1 }, work: 380, skill: 'arcane', wt: 'arcane', req: 'alchemy' },
});
if (G.BLD.apothecary) G.BLD.apothecary.recipes.push('pipeweed', 'ragedraught');
/* 약물 정책(관리 모듈이 덮어쓴다): 기본은 술·파이프잎만 여가로, 중독자는 자기 약 */
G.drugOk = function (p, k, why) { if (G.drugPolicy) return G.drugPolicy(p, k, why); return why === 'addict' || (G.DRUG[k] && !G.DRUG[k].rage); };
J.drug = function (p, j) {
  const S = G.S;
  if (!j.s) { const it = S.items.get(j.i); if (!it || it.t !== j.t) return false; const r = G.goTo(p, j.i); if (r === -1) return false; if (r !== 1) return; p.carry = G.takeItem(j.i, 1); j.s = 1; }
  if (!p.carry) return false; j.t = (j.t || 0) + 1; p.working = G.ptile(p); if (j.t < 70) return;
  const k = p.carry.t; p.carry = null; G.useDrug(p, k); return true;
};
G.useDrug = function (p, k) {
  const d = G.DRUG[k]; if (!d) return; initSoc(p); const S = G.S;
  if (d.joy) { const j0 = p.joy; p.joy = Math.min(1, p.joy + d.joy); applyTol(p, d.jk, j0, p.joy - j0); }
  if (d.thought && T[d.thought]) G.addMem(p, d.thought);
  if (d.drunk) p.drug.drunk = Math.min(1, (p.drug.drunk || 0) + d.drunk);
  if (d.smoke) p.drug.smoke = 1;
  if (d.rage) p.drug.rage = 1;
  const a = p.addict, c = d.chem;
  if (a[c]) { a[c].need = 1; a[c].t = S.tick; }
  else if (G.chance(d.addict)) { a[c] = { need: 1, t: S.tick }; G.letter({ title: '중독', kind: 'warn', at: G.ptile(p), text: `${p.name}이(가) ${G.CHEM[c].name}에 중독되었습니다.\n사흘 남짓마다 찾지 못하면 금단 증상으로 기분과 정신이 크게 흔들립니다. 30일을 끊고 버티면 벗어납니다.` }); }
};
function hourDrugs(p) {
  const S = G.S, dr = p.drug || (p.drug = {});
  if (dr.drunk) dr.drunk = Math.max(0, dr.drunk - 0.12);
  if (dr.smoke) dr.smoke = Math.max(0, dr.smoke - 0.25);
  if (dr.rage) dr.rage = Math.max(0, dr.rage - 0.15);
  for (const c in p.addict || {}) {
    const a = p.addict[c]; a.need = Math.max(0, a.need - 1 / (3.2 * 24));
    if (S.tick - a.t > 30 * G.DAY) { delete p.addict[c]; G.letter({ title: '중독에서 벗어남', kind: 'good', at: G.ptile(p), text: `${p.name}이(가) ${G.CHEM[c].name} 중독을 끊어 냈습니다.` }); }
  }
}
G.THINK_MOD.push(function (p, tries) {
  for (const c in p.addict || {}) {
    if (p.addict[c].need > 0.35) continue;
    tries.unshift(pp => { const i = G.findItem(pp, (it, ii) => !G.isRes('item:' + ii, pp) && G.DRUG[it.t] && G.DRUG[it.t].chem === c && G.drugOk(pp, it.t, 'addict'), 90); return i != null ? { type: 'drug', i, t: G.S.items.get(i).t, res: ['item:' + i], label: '금단을 달래러' } : null; });
  }
});
const _caps = G.caps;
G.caps = function (p) {
  const c = _caps(p), d = p.drug; if (!d && !p.addict) return c;
  if (d && d.drunk > 0) { c.con *= 1 - d.drunk * 0.3; c.manip *= 1 - d.drunk * 0.25; }
  for (const k in p.addict || {}) if (p.addict[k].need < 0.15) c.con *= 0.85;
  return c;
};
const _pain = G.pain; G.pain = function (p) { const v = _pain(p); return p.drug && p.drug.rage > 0 ? v * 0.25 : v; };
// 술·약 효과가 있으면 능력치 계산을 건너뛰지 않도록(health.js는 상처·질병이 없으면 바로 1을 돌려준다)
const _ms = G.moveSpeed; G.moveSpeed = function (p) { const s = _ms(p); const d = p.drug; if (!d || !(d.drunk > 0 || d.rage > 0)) return s; return s * (d.drunk > 0 ? 1 - d.drunk * 0.15 : 1) * (d.rage > 0 ? 1.1 : 1); };

/* ───────────── 10. 의견·관계·대화 ───────────── */
G.RELN = { lover: '연인', fiance: '약혼자', spouse: '배우자', ex: '옛 연인', kin: '혈육' };
const RELV = { lover: 30, fiance: 35, spouse: 40, ex: -15, kin: 15 };
const PARTNER = new Set(['lover', 'fiance', 'spouse']);
G.OPK = {
  chat: { name: '즐거운 잡담', v: 1.5, dur: 8, stack: 8 }, deep: { name: '깊은 대화', v: 6, dur: 12, stack: 4 },
  insult: { name: '나를 모욕했다', v: -12, dur: 10, stack: 4 }, rebuff: { name: '고백을 거절했다', v: -10, dur: 12 },
  dumped: { name: '나를 버렸다', v: -30, dur: 40 }, fought: { name: '주먹다짐을 했다', v: -10, dur: 8, stack: 3 },
  rescued: { name: '날 구해 줬다', v: 12, dur: 20 }, tended: { name: '날 치료해 줬다', v: 2, dur: 6, stack: 3 },
  wed: { name: '결혼식 날의 기억', v: 10, dur: 60 },
};
function hash(a, b) { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); }
G.compat = (a, b) => { const lo = Math.min(a.id, b.id), hi = Math.max(a.id, b.id); return hash(lo, hi) + hash(hi + 7, lo + 3) - 1; };
G.relOf = (a, b) => { const r = a.rel && a.rel[b.id]; return r ? r.k : null; };
G.isPartner = (a, b) => PARTNER.has(G.relOf(a, b));
G.partnerOf = p => { for (const id in p.rel || {}) if (PARTNER.has(p.rel[id].k)) { const o = G.pawn(+id); if (o) return o; } return null; };
G.opinion = function (a, b) {
  if (!a.opm) return 0;
  let v = G.compat(a, b) * 16; const r = G.relOf(a, b); if (r) v += RELV[r];
  for (const m of a.opm) if (m.o === b.id) v += m.v;
  return Math.round(G.clamp(v, -100, 100));
};
G.opParts = function (a, b) {
  const out = [['성격 궁합', Math.round(G.compat(a, b) * 16)]]; const r = G.relOf(a, b); if (r) out.push([G.RELN[r], RELV[r]]);
  const sum = {}; for (const m of a.opm || []) if (m.o === b.id) sum[m.k] = (sum[m.k] || 0) + m.v;
  for (const k in sum) out.push([G.OPK[k].name, Math.round(sum[k])]);
  return out;
};
G.addOp = function (a, b, k, mul) {
  const d = G.OPK[k]; if (!d || !a.opm || !b) return;
  const same = a.opm.filter(m => m.o === b.id && m.k === k);
  if (same.length >= (d.stack || 1)) { same[0].until = G.S.tick + d.dur * G.DAY; return; }
  a.opm.push({ o: b.id, k, v: Math.round(d.v * (mul || 1) * 10) / 10, until: G.S.tick + d.dur * G.DAY });
};
G.setRel = function (a, b, k) {
  const S = G.S; initSoc(a); initSoc(b);
  if (k) { a.rel[b.id] = { k, t: S.tick }; b.rel[a.id] = { k, t: S.tick }; } else { delete a.rel[b.id]; delete b.rel[a.id]; }
  C.roomDirty = true;
};
const attracted = (a, b) => a.orient === 'bi' ? true : a.orient === 'str' ? a.sex !== b.sex : a.orient === 'gay' ? a.sex === b.sex : false;
G.attracted = attracted;
function canRomance(a, b) {
  const r = G.relOf(a, b);
  return (!r || r === 'ex') && attracted(a, b) && !G.partnerOf(a) && !G.partnerOf(b) && Math.abs(a.age - b.age) <= 18 && G.opinion(a, b) > 15;
}
function bubble(p, icon) { if (G.headless) return; (C.bubbles || (C.bubbles = [])).push({ pid: p.id, icon, t: G.S.tick }); }
function slog(a, b, k, txt) { const S = G.S; (S.social || (S.social = [])).push({ t: S.tick, a: a.id, b: b.id, k, txt }); if (S.social.length > 120) S.social.splice(0, S.social.length - 120); }
G.interact = function (a, b, force) {
  const S = G.S; initSoc(a); initSoc(b);
  let k = force;
  if (!k) {
    const oab = G.opinion(a, b), oba = G.opinion(b, a), r = G.relOf(a, b), rt = r && a.rel[b.id].t;
    const w = [['chat', 1], ['deep', 0.12 + Math.max(0, G.compat(a, b)) * 0.15]];
    w.push(['insult', Math.max(0.006, 0.015 + (oab < -10 ? 0.06 : 0) + (oab < -40 ? 0.1 : 0) + (G.trait(a, 'volatile') ? 0.03 : 0) - (a.mood > 60 ? 0.008 : 0))]);
    if (canRomance(a, b)) w.push(['romance', 0.03 + Math.max(0, oab - 25) / 350]);
    if (r === 'lover' && S.tick - rt > 8 * G.DAY && oab > 45 && oba > 30) w.push(['propose', 0.06]);
    if (PARTNER.has(r) && oab < 0) w.push(['breakup', 0.1]);
    k = G.wpick(w, x => x[1])[0];
  }
  const A = first(a.name), B = first(b.name);
  if (k === 'chat') { G.addOp(a, b, 'chat'); G.addOp(b, a, 'chat'); G.learn(a, 'social', 6); bubble(a, '💬'); slog(a, b, k, `${A}와(과) ${B}의 잡담`); }
  else if (k === 'deep') { G.addOp(a, b, 'deep'); G.addOp(b, a, 'deep'); G.addMem(a, 'deep_talk'); G.addMem(b, 'deep_talk'); G.learn(a, 'social', 14); bubble(a, '💭'); slog(a, b, k, `${A}와(과) ${B}가 속 깊은 이야기를 나눔`); }
  else if (k === 'insult') {
    G.addOp(b, a, 'insult'); G.addMem(b, 'insulted'); bubble(a, '🗯'); slog(a, b, k, `${A}이(가) ${B}에게 모욕을 줌`);
    const ch = 0.06 + (G.opinion(b, a) < -20 ? 0.12 : 0) + (G.trait(b, 'brawler') ? 0.15 : 0) + (G.trait(b, 'volatile') ? 0.08 : 0) - (G.trait(b, 'steady') ? 0.05 : 0);
    if (G.isViolent(b) && G.isViolent(a) && G.chance(ch) && G.startFight(b, a)) slog(b, a, 'fight', `${B}이(가) 참지 못하고 ${A}에게 주먹을 날림`);
  }
  else if (k === 'romance') {
    bubble(a, '💗');
    const ok = attracted(b, a) && !G.partnerOf(b) && G.chance(G.clamp(0.2 + G.opinion(b, a) / 100 * 0.8, 0.02, 0.9));
    if (ok) {
      G.setRel(a, b, 'lover'); G.addMem(a, 'new_lover'); G.addMem(b, 'new_lover'); slog(a, b, k, `${A}와(과) ${B}가 연인이 됨`);
      G.letter({ title: '사랑', kind: 'good', at: G.ptile(a), text: `${a.name}와(과) ${b.name}이(가) 서로에게 마음을 열고 연인이 되었습니다.\n같은 방에서 지내면 둘 다 기분이 좋아집니다.` });
    } else { G.addMem(a, 'rebuffed'); G.addOp(a, b, 'rebuff'); slog(a, b, k, `${A}의 고백을 ${B}이(가) 거절함`); }
  }
  else if (k === 'propose') {
    bubble(a, '💍');
    if (G.chance(G.opinion(b, a) > 40 ? 0.85 : 0.3)) {
      G.setRel(a, b, 'fiance'); G.addMem(a, 'engaged'); G.addMem(b, 'engaged');
      (S.weddings || (S.weddings = [])).push({ a: a.id, b: b.id, at: S.tick + G.ri(2, 4) * G.DAY });
      slog(a, b, k, `${A}이(가) ${B}에게 청혼함 — 승낙`);
      G.letter({ title: '약혼', kind: 'good', at: G.ptile(a), text: `${a.name}이(가) ${b.name}에게 청혼했고, 승낙을 받았습니다!\n며칠 뒤 마을에서 결혼식이 열립니다.` });
    } else {
      G.addMem(a, 'proposal_no'); slog(a, b, k, `${A}이(가) ${B}에게 청혼함 — 거절`);
      if (G.chance(0.4)) { G.setRel(a, b, 'ex'); G.addMem(a, 'broke_up'); G.addMem(b, 'broke_up'); }
    }
  }
  else if (k === 'breakup') {
    G.setRel(a, b, 'ex'); G.addOp(b, a, 'dumped'); G.addMem(b, 'dumped'); G.addMem(a, 'broke_up'); bubble(a, '💔');
    slog(a, b, k, `${A}이(가) ${B}에게 이별을 고함`);
    G.letter({ title: '이별', kind: 'warn', at: G.ptile(a), text: `${a.name}이(가) ${b.name}에게 이별을 고했습니다.` });
  }
};
function socialTick() {
  const cs = G.colonists().filter(awake);
  for (const a of cs) {
    if (!G.chance(0.16)) continue;
    const near = cs.filter(b => b !== a && G.cheb(G.ptile(a), G.ptile(b)) <= 6); if (!near.length) continue;
    G.interact(a, G.pick(near));
  }
}
function hourWeddings() {
  const S = G.S; if (!S.weddings || !S.weddings.length) return;
  S.weddings = S.weddings.filter(w => {
    if (S.tick < w.at) return true;
    const a = G.pawn(w.a), b = G.pawn(w.b);
    if (!a || !b || G.relOf(a, b) !== 'fiance') return false;
    if (a.down || b.down || a.mental || b.mental) { w.at = S.tick + G.TPH * 6; return true; }
    G.setRel(a, b, 'spouse'); G.addMem(a, 'newlywed'); G.addMem(b, 'newlywed'); G.addOp(a, b, 'wed'); G.addOp(b, a, 'wed');
    for (const o of G.colonists()) if (o !== a && o !== b) G.addMem(o, 'wedding');
    slog(a, b, 'wed', `${first(a.name)}와(과) ${first(b.name)}의 결혼식`);
    G.letter({ title: '결혼식', kind: 'good', at: G.ptile(a), text: `${a.name}와(과) ${b.name}이(가) 마을 사람들 앞에서 혼인 서약을 맺었습니다.\n모두가 함께 기뻐합니다.` });
    for (const f of G.WED_HOOKS) f(a, b);
    return false;
  });
}
G.WED_HOOKS = [];
/* 죽음과 이별의 슬픔 */
const _kill = G.kill;
G.kill = function (p, src, why) {
  const was = !p.dead && humanoid(p) && p.fac !== 'enemy';
  const mourners = was ? G.colonists().filter(o => o !== p && o.opm) : [];
  const ops = mourners.map(o => [o, G.relOf(o, p), G.opinion(o, p)]);
  _kill(p, src, why);
  if (!p.dead) return;
  for (const [o, r, op] of ops) {
    if (o.dead) continue;
    if (PARTNER.has(r)) G.addMem(o, 'partner_died'); else if (r === 'kin') G.addMem(o, 'kin_died');
    else if (op >= 40) G.addMem(o, 'friend_died'); else if (op <= -40) G.addMem(o, 'rival_died');
  }
};
/* 구조·치료는 고마움으로 남는다 */
for (const [jk, ok] of [['rescue', 'rescued'], ['tend', 'tended']]) {
  const f = J[jk]; if (!f) continue;
  J[jk] = function (p, j) { const r = f(p, j); if (r === true && j.pid && j.pid !== p.id) { const o = G.pawn(j.pid); if (o && o.fac === 'col') G.addOp(o, p, ok); } return r; };
}

/* ───────────── 11. 상황 생각: 위 모든 것 ───────────── */
const _sit = G.situational;
G.situational = function (p) {
  const out = _sit(p).filter(t => t.k !== 'nice_room' && t.k !== 'grand_room' && t.k !== 'ugly_room');
  if (p.cmf == null) initSoc(p);
  const add = (k, v, name) => out.push(name ? { k, v: v != null ? v : T[k].v, name } : { k, v: v != null ? v : T[k].v });
  const asc = G.trait(p, 'ascetic');
  if (!asc) { if (p.cmf < 0.1) add('uncomfy'); else if (p.cmf > 0.85) add('vcomfy'); else if (p.cmf > 0.6) add('comfy'); }
  if (p.outd < 0.05) add('cabin2'); else if (p.outd < 0.2) add('cabin1');
  const e = G.expectLevel(); add('exp' + e);
  if (p.bed && !asc) {
    const b = G.S.blds.get(p.bed), r = b && G.roomAt(b.i);
    if (r) { const role = G.roomRole(r), t = G.impTier(G.impress(r)); if (role === 'bedroom' || role === 'barracks') { const k = 'rm_' + role + '_' + t; if (T[k].v) add(k); } }
    const pt = G.partnerOf(p);
    if (r && pt && pt.bed) { const b2 = G.S.blds.get(pt.bed); if (b2 && G.roomAt(b2.i) === r) add('partner_room', null, `${G.RELN[G.relOf(p, pt)]} ${first(pt.name)}와(과) 같은 방에서 지냄`); }
  }
  if (p.inBed) { const b = G.S.blds.get(p.inBed), r = b && G.roomAt(b.i); if (r && G.roomRole(r) === 'hospital') { const k = 'rm_hospital_' + G.impTier(G.impress(r)); if (T[k].v) add(k); } }
  const d = p.drug || {};
  if (d.drunk > 0.15) add('drunk');
  for (const c in p.addict || {}) if (p.addict[c].need < 0.3) add('wd_' + c);
  if (p.inspire && (!p.inspire.until || p.inspire.until > G.S.tick)) add('inspired', null, '영감: ' + G.INSP[p.inspire.k].name);
  return out;
};
const _addMem = G.addMem;
G.addMem = function (p, k, mul) { if (k === 'nice_dining') return; return _addMem(p, k, mul); };

/* ───────────── 12. 시간 흐름 ───────────── */
G.TICK_HOOKS.push(function socTick() {
  const S = G.S; if (S.tick % 30) return;
  for (const p of S.pawns) if (!p.dead && p.fac === 'col') needTick(p);
  if (S.tick % 120 === 0) socialTick();
});
G.HOUR_HOOKS.push(function socHour() {
  const S = G.S; C.wealthC = G.wealth();
  const alive = new Set(S.pawns.filter(p => !p.dead).map(p => p.id));
  for (const p of S.pawns) {
    if (p.dead || !humanoid(p)) continue; initSoc(p);
    for (const k in p.tol) p.tol[k] = Math.max(0, p.tol[k] - 0.012);
    p.opm = p.opm.filter(m => m.until > S.tick && alive.has(m.o));
    hourDrugs(p);
    if (p.fac === 'col') hourInspire(p);
  }
  hourWeddings();
});
/* 새 게임: 처음 온 사람 중 혈육·부부가 있을 수 있다 */
function seedFamilies(S) {
  const cs = G.colonists(); if (cs.length < 2) return;
  const rng = G.mkRng((S.seed || 1) * 31 + 5);
  if (rng() < 0.3) { const [a, b] = [cs[0], cs[1 + Math.floor(rng() * (cs.length - 1))]]; G.setRel(a, b, 'kin'); }
  if (rng() < 0.25) for (let k = 0; k < 8; k++) {
    const a = cs[Math.floor(rng() * cs.length)], b = cs[Math.floor(rng() * cs.length)];
    if (a !== b && !G.relOf(a, b) && attracted(a, b) && attracted(b, a) && Math.abs(a.age - b.age) < 15) { G.setRel(a, b, 'spouse'); break; }
  }
}
function initAll(S) {
  if (!S.social) S.social = []; if (!S.weddings) S.weddings = [];
  for (const p of S.pawns) if (!p.dead && humanoid(p)) { G.rollSex(p); initSoc(p); }
}
const _newGame = G.newGame;
G.newGame = function (o) { _newGame(o); initAll(G.S); seedFamilies(G.S); C.wealthC = null; };
const _migrate = G.migrate;
G.migrate = function (S) { _migrate(S); G.S = S; initAll(S); C.wealthC = null; };
})();
