/* 변경의 불씨 — 신체(3판): 부위별 상처, 피해 유형과 방어(날·둔기·열), 능력치(의식·이동·조작·시력),
   잃은 부위·절단면, 흉터, 감염, 식중독, 의수족과 수술.
   기존 p.inj 항목({d, bl, tq})에 part·dt·perm 등을 덧붙이므로 예전 저장 파일도 그대로 읽힌다. */
(function () {
'use strict';
const G = globalThis.G;

/* ───────────── 몸 ───────────── */
// hp: 종족 체력 대비 비율, w: 맞을 확률 가중치, vital: 부서지면 죽음, sub: 함께 잃는 부위, cap: 기여하는 능력치
G.BODY = {
  humanoid: {
    head: { name: '머리', hp: 0.32, w: 9, vital: true, cap: 'con' },
    leye: { name: '왼눈', hp: 0.1, w: 1.5, cap: 'sight', in: 'head' },
    reye: { name: '오른눈', hp: 0.1, w: 1.5, cap: 'sight', in: 'head' },
    torso: { name: '몸통', hp: 0.8, w: 40, vital: true, cap: 'con' },
    larm: { name: '왼팔', hp: 0.3, w: 9, sub: ['lhand'], cap: 'manip' },
    rarm: { name: '오른팔', hp: 0.3, w: 9, sub: ['rhand'], cap: 'manip' },
    lhand: { name: '왼손', hp: 0.15, w: 3.5, cap: 'manip', of: 'larm' },
    rhand: { name: '오른손', hp: 0.15, w: 3.5, cap: 'manip', of: 'rarm' },
    lleg: { name: '왼다리', hp: 0.34, w: 11, cap: 'move' },
    rleg: { name: '오른다리', hp: 0.34, w: 11, cap: 'move' },
  },
  beast: {
    head: { name: '머리', hp: 0.3, w: 14, vital: true, cap: 'con' },
    torso: { name: '몸통', hp: 0.8, w: 50, vital: true, cap: 'con' },
    lleg: { name: '앞다리', hp: 0.3, w: 18, cap: 'move' },
    rleg: { name: '뒷다리', hp: 0.3, w: 18, cap: 'move' },
  },
};
G.bodyOf = p => G.KINDS[p.kind].humanoid ? G.BODY.humanoid : G.BODY.beast;
G.partHP = (p, k) => Math.max(4, G.maxHP(p) * G.bodyOf(p)[k].hp);
G.DT = { cut: '베인 상처', stab: '찔린 상처', blunt: '타박상', burn: '화상', frost: '동상', bite: '물린 상처' };
G.HEDIFF.infect = { name: '상처 감염', tend: true };
G.HEDIFF.foodpois = { name: '식중독' };

/* ───────────── 의수족 ───────────── */
// slot: 끼울 수 있는 부위, eff: 원래 부위 대비 능력, arm: 팔 전체(손 포함)를 대신함
G.PROST = {
  pegleg: { name: '나무 의족', slot: ['lleg', 'rleg'], eff: 0.6, val: 40 },
  hookhand: { name: '갈고리 손', slot: ['lhand', 'rhand'], eff: 0.55, melee: 2, val: 45 },
  silverleg: { name: '은룬 의족', slot: ['lleg', 'rleg'], eff: 1.15, val: 520 },
  silverarm: { name: '은룬 의수', slot: ['larm', 'rarm'], eff: 1.2, arm: true, melee: 3, val: 560 },
  runeeye: { name: '룬 의안', slot: ['leye', 'reye'], eff: 1.1, dark: true, val: 480 },
};
for (const k in G.PROST) G.ITEM[k] = { name: G.PROST[k].name, cat: 'med', stack: 1, val: G.PROST[k].val, prost: true };
Object.assign(G.RECIPE, {
  pegleg: { name: '나무 의족', ing: [{ any: ['wood'], n: 20 }], out: { pegleg: 1 }, work: 450, skill: 'craft', wt: 'craft', req: 'prosthetics' },
  hookhand: { name: '갈고리 손', ing: [{ any: ['iron'], n: 12 }, { any: ['leather'], n: 4 }], out: { hookhand: 1 }, work: 500, skill: 'craft', wt: 'craft', req: 'prosthetics' },
  silverleg: { name: '은룬 의족', ing: [{ any: ['silver'], n: 20 }, { any: ['mana'], n: 6 }], out: { silverleg: 1 }, work: 1400, skill: 'craft', wt: 'craft', req: 'runelimb' },
  silverarm: { name: '은룬 의수', ing: [{ any: ['silver'], n: 25 }, { any: ['mana'], n: 8 }], out: { silverarm: 1 }, work: 1600, skill: 'craft', wt: 'craft', req: 'runelimb' },
  runeeye: { name: '룬 의안', ing: [{ any: ['mana'], n: 10 }, { any: ['gold'], n: 20 }], out: { runeeye: 1 }, work: 1300, skill: 'arcane', wt: 'arcane', req: 'runelimb' },
});
Object.assign(G.RESEARCH, {
  prosthetics: { name: '의수족 공예', cost: 1000, req: ['herbal'], desc: '나무 의족·갈고리 손(작업대·대장간), 수술 성공률 +5%' },
  runelimb: { name: '은룬 의체', cost: 3200, req: ['silverwork', 'arcane1'], desc: '은룬 의족·의수(대장간), 룬 의안(비전 탁자) — 원래 몸보다 낫다' },
});
G.BLD.workbench.recipes.push('pegleg');
G.BLD.smithy.recipes.push('hookhand', 'silverleg', 'silverarm');
G.BLD.arcane.recipes.push('runeeye');
Object.assign(G.THOUGHT, {
  lost_limb: { name: '몸의 일부를 잃었다', v: -10, dur: 12 },
  lost_eye: { name: '눈을 잃었다', v: -8, dur: 10 },
  new_limb: { name: '새 의체를 얻었다', v: 5, dur: 6 },
  food_poisoned: { name: '식중독', v: -8, dur: 1 },
  surgery_fail: { name: '수술이 잘못됐다', v: -6, dur: 4 },
});

/* ───────────── 피해 유형·관통 ───────────── */
const BLUNT_W = { club: 1, fists: 1, mace: 1 }, STAB_W = { dagger: 1, spear: 1, rapier: 1 };
G.dtOf = function (w, p) {
  if (!w) return 'blunt';
  if (w.dt) return w.dt;
  if (w.magic) return w.frost ? 'frost' : 'burn';
  if (!w.melee) return p && p.weapon === 'sling' ? 'blunt' : 'stab';
  const K = p && G.KINDS[p.kind];
  if (K && K.natural) { const n = K.natural.name; return /주먹|머리|발굽|꼬리/.test(n) ? 'blunt' : /발톱/.test(n) ? 'cut' : 'bite'; }
  const k = p && p.weapon; if (!k || BLUNT_W[k]) return 'blunt'; if (STAB_W[k]) return 'stab';
  return 'cut';
};
const PEN = { mace: 0.3, halberd: 0.32, rapier: 0.3, sling: 0.08, froststaff: 0.3, stormstaff: 0.35, fists: 0, club: 0.1, dagger: 0.25, spear: 0.3, sword: 0.2, axe: 0.28, silversword: 0.25, shortbow: 0.12, longbow: 0.25, crossbow: 0.45, firestaff: 0.4 };
G.penOf = w => w ? (w.pen != null ? w.pen : PEN[Object.keys(G.WEAPON).find(k => G.WEAPON[k] === w)] || (w.dmg >= 20 ? 0.25 : 0.12)) : 0;

/* 방어구의 세 방어값(날·둔기·열). 데이터에 ar 이 없으면 armor·insul 에서 만든다 */
const BM = { gambeson: 0.85, scalemail: 0.55, plate: 0.6, chain: 0.45, larmor: 0.6, fur: 0.7, tunic: 0.5, robe: 0.5, rags: 0.5, ironhelm: 0.6, greathelm: 0.62, lhat: 0.6, furhat: 0.6, wizhat: 0.5, hood: 0.5 };
G.armorVals = function (d, k) {
  if (!d) return null;
  if (d.ar) return d.ar;
  const s = d.armor * 1.4;
  return { sharp: s, blunt: s * (BM[k] || 0.55), heat: Math.min(0.6, (d.insul || 0) * 0.012 + d.armor * 0.35) };
};
const COVER_BODY = { torso: 1, larm: 1, rarm: 1, lleg: 1, rleg: 1 }, COVER_HEAD = { head: 1, leye: 1, reye: 1 };
function layers(p, part) {
  const out = [];
  const qs = (a, slot) => { const m = G.qMul ? G.qMul('armor', p.q && p.q[slot]) : 1; return m === 1 || !a ? a : { sharp: a.sharp * m, blunt: a.blunt * m, heat: a.heat * m }; };
  if (p.helm && COVER_HEAD[part]) out.push(qs(G.armorVals(G.HELM[p.helm], p.helm), 'helm'));
  if (p.armor && (COVER_BODY[part] || ((p.armor === 'plate' || p.armor === 'scalemail') && (part === 'lhand' || part === 'rhand')))) out.push(qs(G.armorVals(G.APPAREL[p.armor], p.armor), 'armor'));
  if (G.armorExtra) { const e = G.armorExtra(p, part); if (e) out.push(e); }
  return out;
}
/* 방어 판정: (방어 - 관통) 의 절반 확률로 튕겨내고, 나머지 절반 확률로 반감(날은 둔기로 바뀜) */
function applyArmor(p, part, dmg, dt, pen) {
  let cat = dt === 'burn' || dt === 'frost' ? 'heat' : dt === 'blunt' ? 'blunt' : 'sharp';
  for (const a of layers(p, part)) {
    if (!a) continue;
    const ap = Math.max(0, a[cat] - pen), r = G.rnd();
    if (r < ap / 2) return { dmg: 0, dt };
    if (r < ap) { dmg /= 2; if (cat === 'sharp') { cat = 'blunt'; dt = 'blunt'; } }
  }
  return { dmg, dt };
}

/* ───────────── 부위 상태 ───────────── */
G.hasPart = (p, k) => !(p.miss && p.miss[k]) || !!(p.prost && p.prost[k]);
G.partDmg = function (p, k) { let s = 0; for (const j of p.inj) if (j.part === k) s += j.d; return s; };
G.partEff = function (p, k) {
  const B = G.bodyOf(p), d = B[k]; if (!d) return 1;
  if (d.of && p.prost && p.prost[d.of] && G.PROST[p.prost[d.of]].arm) return 1; // 의수 전체가 팔 능력에 들어 있다
  if (d.of && p.miss && p.miss[d.of] && !(p.prost && p.prost[d.of])) return 0;
  const pr = p.prost && p.prost[k];
  if (p.miss && p.miss[k] && !pr) return 0;
  const base = pr ? G.PROST[pr].eff : 1;
  return Math.max(0, base * (1 - G.partDmg(p, k) / G.partHP(p, k)));
};
function hedCon(p) { let c = 0; for (const h of p.hed) c += h.k === 'infect' ? h.sev * 0.3 : h.k === 'foodpois' ? 0.2 : h.k === 'plague' ? h.sev * 0.25 : 0; return c; }
G.caps = function (p) {
  const B = G.bodyOf(p), K = G.KINDS[p.kind];
  const head = B.head ? G.partDmg(p, 'head') / G.partHP(p, 'head') : 0;
  const con = K.noPain ? 1 : G.clamp(1 - head * 0.5 - Math.max(0, 0.7 - p.blood) * 0.9 - hedCon(p) - G.pain(p) * 0.15, 0, 1);
  const move = (G.partEff(p, 'lleg') + G.partEff(p, 'rleg')) / 2;
  let manip = 1, sight = 1;
  if (B.larm) {
    manip = (G.partEff(p, 'larm') * G.partEff(p, 'lhand') + G.partEff(p, 'rarm') * G.partEff(p, 'rhand')) / 2;
    sight = (G.partEff(p, 'leye') + G.partEff(p, 'reye')) / 2;
  }
  return { con, move, manip, sight };
};
G.CAPN = { con: '의식', move: '이동', manip: '조작', sight: '시력' };

/* ───────────── 피해 ───────────── */
function pickPart(p, opts) {
  const B = G.bodyOf(p);
  if (opts.part && B[opts.part] && G.hasPart(p, opts.part)) return opts.part;
  let tot = 0; const c = [];
  for (const k in B) {
    if (!G.hasPart(p, k)) continue;
    const of = B[k].of; if (of && !G.hasPart(p, of)) continue;
    if (B[k].in && !G.hasPart(p, B[k].in)) continue;
    let w = B[k].w; if (opts.legs && B[k].cap === 'move') w *= 6;
    c.push([k, w]); tot += w;
  }
  let r = G.rnd() * tot; for (const [k, w] of c) { r -= w; if (r <= 0) return k; }
  return 'torso';
}
const BLEED = { cut: 0.9, stab: 1, bite: 1, blunt: 0.3, burn: 0, frost: 0 };
G.hurt = function (p, dmg, src, opts) {
  if (p.dead) return;
  const K = G.KINDS[p.kind], S = G.S;
  opts = opts || {};
  let dt = opts.dtype || (src && src.kind && G.KINDS[src.kind] && src.id > 0 ? G.dtOf(G.weaponOf(src), src) : 'blunt');
  const part = pickPart(p, opts);
  if (!opts.noArmor) {
    const r = applyArmor(p, part, dmg, dt, opts.pen != null ? Math.max(opts.pen, opts.pierce || 0) : (opts.pierce || 0));
    if (r.dmg <= 0) { if (G.fxText) G.fxText(p.x, p.y - 0.6, '막음', '#c8d8f0'); if (src) { p.hitBy = src.id; p.hitT = S.tick; } return; }
    dmg = r.dmg; dt = r.dt;
  }
  dmg *= G.traitVal(p, 'dmgTaken', 1);
  if (S.diff === 'peace' && p.fac === 'col') dmg *= 0.6;
  dmg = Math.max(1, Math.round(dmg));
  const B = G.bodyOf(p), hpP = G.partHP(p, part);
  const blm = K.noBleed ? 0 : (BLEED[dt] != null ? BLEED[dt] : 1) * (part === 'torso' || part === 'head' ? 1.1 : part.endsWith('hand') ? 0.6 : 1);
  // 같은 부위·같은 유형 상처는 합친다(목록이 끝없이 늘지 않게)
  let j = p.inj.find(q => q.part === part && q.dt === dt && !q.perm && !q.tq);
  if (!j && p.inj.length >= 14) j = p.inj.find(q => !q.perm);
  if (j) { j.d += dmg; j.bl += dmg * 1.7e-6 * blm; j.tq = 0; if (dmg >= hpP * 0.4) j.big = 1; }
  else p.inj.push({ d: dmg, bl: dmg * 1.7e-6 * blm, tq: 0, part, dt, t0: S.tick, big: dmg >= hpP * (dt === 'burn' ? 0.25 : 0.4) ? 1 : 0 });
  if (src) { p.hitBy = src.id; p.hitT = S.tick; }
  if (G.fxText) G.fxText(p.x, p.y - 0.6, '-' + dmg, p.fac === 'col' ? '#ff8a7a' : '#ffe08a');
  if (G.partDmg(p, part) >= hpP) destroyPart(p, part, src, dt);
  if (!p.dead) G.checkHealth(p, src);
};
function destroyPart(p, part, src, dt) {
  const B = G.bodyOf(p), d = B[part], S = G.S;
  if (d.vital) { G.kill(p, src, `${d.name}이(가) 부서짐`); return; }
  p.miss = p.miss || {};
  const pr = p.prost && p.prost[part];
  const gone = [part].concat(d.sub || []);
  p.inj = p.inj.filter(j => !gone.includes(j.part));
  for (const h of p.hed) if (h.k === 'infect' && gone.includes(h.part)) h.done = true;
  p.hed = p.hed.filter(h => !h.done);
  for (const k of gone) { p.miss[k] = 1; if (p.prost) delete p.prost[k]; }
  if (!pr && !G.KINDS[p.kind].noBleed) p.inj.push({ d: Math.min(12, G.partHP(p, part) * 0.4), bl: dt === 'burn' ? 1.2e-5 : 4.5e-5, tq: 0, part: d.of || (B.torso ? 'torso' : part), dt: 'cut', stump: part, t0: S.tick });
  if (p.fac === 'col') {
    G.msg(`${p.name.split(' ')[0]}의 ${pr ? G.PROST[pr].name : d.name}이(가) ${pr ? '부서졌습니다' : dt === 'burn' ? '타 버렸습니다' : '잘려 나갔습니다'}!`, 'danger', G.ptile(p));
    if (!pr) G.addMem(p, d.cap === 'sight' ? 'lost_eye' : 'lost_limb');
  }
  if (G.fxText) G.fxText(p.x, p.y - 0.9, pr ? '의체 파손' : d.name + ' 잃음', '#ff5a4a');
}

/* 능력치에 따른 쓰러짐(걸을 수 없음·의식 흐림) */
const _check = G.checkHealth;
G.checkHealth = function (p, src) {
  _check(p, src);
  if (p.dead || p.down) return;
  const c = G.caps(p), K = G.KINDS[p.kind];
  if (!K.undead && !K.noPain && (c.move < 0.16 || c.con < 0.3)) {
    p.down = true; G.dropCarry(p); if (p.job) G.endJob(p); p.drafted = false; p.mental = null;
    if (p.fac === 'col') G.msg(`${p.name.split(' ')[0]}이(가) ${c.move < 0.16 ? '걸을 수 없게 되었습니다' : '정신을 잃었습니다'}!`, 'danger', G.ptile(p));
  }
};

/* ───────────── 회복·흉터·감염 ───────────── */
const _hour = G.tickHealthHour;
G.tickHealthHour = function (p) {
  if (p.dead) return;
  const S = G.S, K = G.KINDS[p.kind];
  // 흉터는 낫지 않는다: 잠시 빼 두었다가 되돌린다
  const perm = p.inj.filter(j => j.perm), before = p.inj.filter(j => !j.perm);
  p.inj = before.slice();
  _hour(p);
  if (p.dead) return;
  const healed = before.filter(j => !p.inj.includes(j));
  for (const j of healed) {
    if (!j.big || !j.part || K.undead || K.regen) continue;
    const ch = (j.dt === 'burn' ? 0.5 : 0.32) * (1 - (j.tq || 0) * 0.5);
    if (G.chance(ch)) {
      perm.push({ d: Math.round((1.5 + G.rnd() * 2.5) * 10) / 10, bl: 0, tq: 1, part: j.part, dt: j.dt, perm: 1 });
      if (p.fac === 'col') G.msg(`${p.name.split(' ')[0]}의 ${G.bodyOf(p)[j.part].name}에 흉터가 남았습니다.`, 'info');
    }
  }
  p.inj.push(...perm);
  // 감염: 상처가 생기고 몇 시간 뒤 한 번 판정
  if (p.fac === 'col' || p.fac === 'prisoner' || p.fac === 'pet') {
    for (const j of p.inj) {
      if (j.perm || j.ic || !j.part || S.tick - (j.t0 || 0) < G.TPH * 4) continue;
      j.ic = 1;
      if (K.undead || K.noBleed || G.hed(p, 'infect')) continue;
      let ch = { burn: 0.14, cut: 0.07, stab: 0.08, bite: 0.11, blunt: 0.02, frost: 0.03 }[j.dt] || 0.06;
      ch *= j.tq ? (1 - j.tq) * 1.3 : 1.2;
      ch *= Math.min(2, 0.6 + j.d / 15);
      if (S.envReady) { let f = 0; for (const n of G.nbrs(G.ptile(p), true)) f += S.filth[n] || 0; ch *= 1 + Math.min(1, f / 8); }
      if (G.chance(ch)) {
        const h = G.addHed(p, 'infect', 0.08); h.part = j.part; h.tt = -1e9;
        if (p.fac === 'col') G.msg(`${p.name.split(' ')[0]}의 ${G.bodyOf(p)[j.part].name} 상처가 곪기 시작했습니다. 치료가 필요합니다.`, 'warn', G.ptile(p));
      }
    }
  }
  for (const h of p.hed) {
    if (h.k === 'infect') {
      if (h.part && p.miss && p.miss[h.part]) { h.done = true; continue; }
      const tended = S.tick - h.tt < G.DAY * 0.6;
      // 치료하지 않으면 약 3일 만에 치명적, 침대에서 쉬면 면역이 약 2.7일에 이긴다(아슬아슬), 잘 치료하면 확실히 이긴다
      h.sev = Math.max(0, h.sev + 0.012 - (tended ? h.tq * 0.016 : 0));
      h.imm += 0.0125 * (p.inBed ? 1.25 : p.down ? 1.1 : 1) * (p.food > 0.25 ? 1 : 0.6);
      if (h.imm >= 1 || h.sev <= 0) { h.done = true; if (p.fac === 'col') G.msg(`${p.name.split(' ')[0]}이(가) 상처 감염을 이겨냈습니다.`, 'good'); }
    } else if (h.k === 'foodpois') {
      h.sev -= 0.04; if (h.sev <= 0) h.done = true;
      else if (G.chance(0.35) && G.addFilth && G.S.envReady) { G.addFilth(G.ptile(p), G.FL.vomit, 1); if (p.fac === 'col' && G.fxText) G.fxText(p.x, p.y - 0.7, '구토', '#c8c870'); }
    }
  }
  p.hed = p.hed.filter(h => !h.done);
  // 의식·이동이 돌아오지 않으면 계속 누워 있다
  if (!p.down) { const c = G.caps(p); if (!K.undead && !K.noPain && (c.move < 0.16 || c.con < 0.3)) p.down = true; }
  else { const c = G.caps(p); if (c.move < 0.2 || c.con < 0.35) p.down = true; }
  G.checkHealth(p);
};
const _needsTend = G.needsTend;
G.needsTend = function (p) {
  if (_needsTend(p)) return true;
  const h = !p.dead && G.hed(p, 'infect'); return !!(h && G.S.tick - h.tt > G.DAY * 0.5);
};
const _tend = G.tend;
G.tend = function (p, doc, medK) {
  const q = _tend(p, doc, medK);
  const h = G.hed(p, 'infect'); if (h) { h.tq = q; h.tt = G.S.tick; }
  for (const j of p.inj) if (j.tq && !j.perm && !j.ic && j.tq >= 0.7 && G.chance(0.5)) j.ic = 1; // 잘 치료하면 감염 판정 면제 기회
  return q;
};
const _bedRest = G.needsBedRest;
G.needsBedRest = p => _bedRest(p) || !!(p.ops && p.ops.length && surgeon(p)) || !!(G.hed(p, 'infect') && G.hed(p, 'infect').sev > 0.25);

/* 식중독 */
G.foodPoison = function (p) {
  if (!G.KINDS[p.kind].humanoid) return;
  G.addHed(p, 'foodpois', 0.7); G.addMem(p, 'food_poisoned');
  if (p.fac === 'col') G.msg(`${p.name.split(' ')[0]}이(가) 식중독에 걸렸습니다.`, 'warn', G.ptile(p));
};
G.ON_EAT.push(function (p, it) { if (it && it.pois && G.chance(it.pois)) G.foodPoison(p); });

/* ───────────── 능력치 → 작업·이동·전투 ───────────── */
const MANUAL = { build: 1, plant: 1, mine: 1, craft: 1, cook: 1, med: 1, arcane: 0.5 };
const _ws = G.workSpeed;
G.workSpeed = function (p, sk) {
  let s = _ws(p, sk);
  if (!p.inj.length && !p.miss && !p.hed.length) return s;
  const c = G.caps(p);
  s *= 0.3 + 0.7 * c.con;
  if (sk && MANUAL[sk]) s *= 1 - MANUAL[sk] * (1 - Math.min(1.25, c.manip)) * 0.8;
  if (c.sight < 1) s *= 0.75 + 0.25 * c.sight;
  return s;
};
const _ms = G.moveSpeed;
G.moveSpeed = function (p) {
  const s = _ms(p);
  if (!p.miss && !p.inj.length && !p.hed.length) return s;
  const c = G.caps(p);
  return s * G.clamp(c.move, 0.15, 1.2) * (0.5 + 0.5 * c.con);
};
G.accMul = function (p, w) {
  if (!p.miss && !p.inj.length) return 1;
  const c = G.caps(p); return (0.35 + 0.65 * Math.min(1.1, c.sight)) * (0.6 + 0.4 * Math.min(1, c.manip));
};
G.meleeMul = function (p) {
  let m = 1;
  if (p.prost) for (const k in p.prost) m += (G.PROST[p.prost[k]].melee || 0) * 0.06;
  if (!p.miss && !p.inj.length) return m;
  return m * (0.4 + 0.6 * Math.min(1.2, G.caps(p).manip));
};
/* 룬 의안: 어둠 속에서도 잘 본다 */
if (G.situational) {
  const _sit = G.situational;
  G.situational = function (p) {
    const out = _sit(p);
    if (p.prost && (p.prost.leye === 'runeeye' || p.prost.reye === 'runeeye')) { const k = out.findIndex(t => t.k === 'in_dark'); if (k >= 0) out.splice(k, 1); }
    return out;
  };
}

/* ───────────── 수술 ───────────── */
// p.ops = [{ id, op: 'install'|'amputate', part, item }]
G.OPS = { install: '이식', amputate: '절단' };
/* 수술이 예약된 정착민은 의사가 있으면 일하기 전에 침대에 눕는다 */
/* 감염된 사람은 아프지 않아도 치료받으러 눕는다 */
G.THINK_MOD.push(function (p, tries, F) {
  if (p.fac !== 'col' || p.food < 0.2 || tries.includes(F.bedrest)) return;
  const h = G.hed(p, 'infect'); if (!h || !(G.needsTend(p) || h.sev > 0.35)) return;
  const k = tries.indexOf(F.work); if (k >= 0) tries.splice(k, 0, F.bedrest);
});
G.THINK_MOD.push(function (p, tries, F) {
  if (p.fac !== 'col' || !p.ops || !p.ops.length || p.food < 0.2 || !surgeon(p)) return;
  const op = p.ops[0]; if (op.op === 'install' && !G.countItem(op.item)) return;
  const k = tries.indexOf(F.work); if (k >= 0 && !tries.includes(F.bedrest)) tries.splice(k, 0, F.bedrest);
});
function surgeon(p) { return G.colonists().some(o => o !== p && !o.down && !o.mental && o.prio.doctor > 0 && !o.drafted); }
G.addOp = function (p, op, part, item) {
  p.ops = p.ops || [];
  if (p.ops.some(o => o.part === part)) return false;
  p.ops.push({ id: G.S.nextId++, op, part, item: item || null });
  return true;
};
G.opOptions = function (p, part) {
  const out = [], B = G.bodyOf(p);
  if (!B[part] || !G.KINDS[p.kind].humanoid) return out;
  const of = B[part].of; if (of && (!G.hasPart(p, of) || (p.prost && p.prost[of] && G.PROST[p.prost[of]].arm))) return out; // 팔이 없거나 의수면 손은 따로 못 단다
  for (const k in G.PROST) if (G.PROST[k].slot.includes(part) && !(p.prost && p.prost[part] === k)) out.push({ op: 'install', item: k });
  if (!B[part].vital && !B[part].in && G.hasPart(p, part) && !(p.miss && p.miss[part] && !(p.prost && p.prost[part]))) out.push({ op: 'amputate' });
  return out;
};
G.surgeryChance = function (doc, pat) {
  const S = G.S, bedB = pat.inBed && S.blds.get(pat.inBed);
  let c = 0.55 + G.lv(doc, 'med') * 0.03 + (bedB && G.BLD[bedB.t].med ? 0.1 : 0) + (S.research.done.prosthetics ? 0.05 : 0) + (S.research.done.medicine2 ? 0.05 : 0);
  if (S.envReady) { if (G.lightAt(G.ptile(pat)) < 0.3) c -= 0.1; let f = 0; for (const n of G.nbrs(G.ptile(pat), true)) f += S.filth[n] || 0; c -= Math.min(0.15, f * 0.02); }
  c *= 0.5 + 0.5 * G.caps(doc).manip;
  return G.clamp(c, 0.05, 0.98);
};
const _docGiver = G.GIVERS.doctor;
G.GIVERS.doctor = function (p) {
  const j = _docGiver(p); if (j) return j;
  for (const o of G.S.pawns) {
    if (o.dead || o === p || !o.ops || !o.ops.length || (o.fac !== 'col' && o.fac !== 'prisoner')) continue;
    if (!(o.down || o.inBed || o.fac === 'prisoner' || (o.job && o.job.type === 'bedrest' && o.job.lying))) continue;
    if (G.isRes('surg:' + o.id, p) || !G.reachable(G.ptile(p), G.ptile(o), true)) continue;
    const op = o.ops[0];
    if (op.op === 'install' && G.findItem(p, it => it.t === op.item, 200) == null) continue;
    return { type: 'surgery', pid: o.id, op: op.id, key: 'surg:' + o.id };
  }
  return null;
};
G.JOBS.surgery = function (p, j) {
  const S = G.S, o = G.pawn(j.pid);
  const op = o && o.ops && o.ops.find(x => x.id === j.op);
  if (!op) return true;
  if (!j.s) {
    j.s = 2;
    if (op.op === 'install') {
      const src = G.findItem(p, it => it.t === op.item, 200);
      if (src == null || !G.reserve(p, 'item:' + src)) return false;
      j.src = src; j.s = 1;
    }
  }
  if (j.s === 1) {
    if (!S.items.get(j.src)) return false;
    const r = G.goTo(p, j.src); if (r === -1) return false; if (r !== 1) return;
    p.carry = G.takeItem(j.src, 1); G.unres1(p, 'item:' + j.src); j.s = 2; return;
  }
  if (j.s === 2) { const r = G.goTo(p, G.ptile(o), { adj: true, lazy: true }); if (r === -1) return false; if (r !== 1) return; j.s = 3; }
  if (G.cheb(G.ptile(o), G.ptile(p)) > 1) { j.s = 2; return; }
  if (!(o.down || o.inBed || o.fac === 'prisoner' || (o.job && o.job.lying))) return false;
  p.working = G.ptile(o);
  j.w = (j.w || 0) + G.workSpeed(p, 'med');
  if (j.w < 360) return;
  o.ops = o.ops.filter(x => x !== op);
  G.learn(p, 'med', 160);
  const ok = G.chance(G.surgeryChance(p, o));
  const B = G.bodyOf(o), d = B[op.part], nm = o.name.split(' ')[0];
  if (!ok) {
    const bad = G.chance(0.18);
    G.hurt(o, bad ? 26 : 9, null, { noArmor: true, dtype: 'cut', part: d.of || (bad ? 'torso' : op.part) });
    if (o.fac === 'col') G.addMem(o, 'surgery_fail');
    G.letter({ title: '수술 실패', kind: 'bad', at: G.ptile(o), text: `${p.name.split(' ')[0]}의 ${nm} ${d.name} ${G.OPS[op.op]} 수술이 ${bad ? '크게 ' : ''}잘못되었습니다.${op.op === 'install' ? '\n의체는 쓸 수 없게 되었습니다.' : ''}` });
    p.carry = null; return true;
  }
  o.miss = o.miss || {}; o.prost = o.prost || {};
  const gone = [op.part].concat(d.sub || []);
  o.inj = o.inj.filter(q => !gone.includes(q.part));
  for (const h of o.hed) if (h.k === 'infect' && gone.includes(h.part)) h.done = true;
  o.hed = o.hed.filter(h => !h.done);
  if (op.op === 'amputate') {
    for (const k of gone) { o.miss[k] = 1; delete o.prost[k]; }
    o.inj.push({ d: 4, bl: 0, tq: 0.8, part: d.of || 'torso', dt: 'cut', stump: op.part, t0: S.tick, ic: 1 });
    G.msg(`${nm}의 ${d.name}을(를) 잘라 냈습니다.`, 'info', G.ptile(o));
  } else {
    const pr = G.PROST[op.item];
    for (const k of gone) { o.miss[k] = 1; delete o.prost[k]; }
    o.prost[op.part] = op.item;
    if (pr.arm) for (const k of d.sub || []) delete o.miss[k];
    o.inj.push({ d: 3, bl: 0, tq: 0.8, part: d.of || (B.torso ? 'torso' : op.part), dt: 'cut', t0: S.tick, ic: 1 });
    if (o.fac === 'col') G.addMem(o, 'new_limb');
    G.msg(`${nm}에게 ${pr.name}을(를) 달았습니다.`, 'good', G.ptile(o));
    p.carry = null;
  }
  if (G.fxText) G.fxText(o.x, o.y - 0.7, '수술 성공', '#9fe8b0');
  G.checkHealth(o);
  return true;
};

/* 몸값·가치: 잃은 부위는 값을 깎고, 의체는 더한다 */
G.bodyValMul = function (p) {
  let m = 1; if (p.miss) for (const k in p.miss) if (!(p.prost && p.prost[k])) m -= 0.12;
  if (p.prost) for (const k in p.prost) m += G.PROST[p.prost[k]].eff > 1 ? 0.1 : 0;
  return Math.max(0.3, m);
};
})();
