/* 변경의 불씨 — 마법: 마력 회로(1~6단계), 주문 12종, 마력 집중·과부하, 명상(일과 「명상」), 마력 샘 수련, 주문서, 소생, 적 주술사
   p.mag = { lv, focus, heat, known:[주문], att(수련 진행), train(수련 켜짐) } */
(function () {
'use strict';
const G = globalThis.G, S_ = () => G.S, J = G.JOBS;
const first = n => String(n || '').split(' ')[0];

/* ───────────── 데이터 ───────────── */
Object.assign(G.RESEARCH, {
  awaken: { name: '마력 각성', cost: 3000, req: ['arcane1'], arc: true, desc: '명상 방석·마력 샘 — 마력 회로를 깨우고 넓히는 수련' },
  spellcraft: { name: '주문서 제본', cost: 4200, req: ['awaken'], arc: true, desc: '주문서(읽으면 새 주문을 배운다)' },
});
Object.assign(G.BLD, {
  medmat: { name: '명상 방석', cat: 'magic', cost: { fiber: 20 }, work: 160, hp: 40, beauty: 1, med: 1.25, req: 'awaken', desc: '앉아서 명상하는 자리. 마력 집중이 조금 더 빨리 찬다.' },
  manawell: { name: '마력 샘', cat: 'magic', cost: { stone: 60, mana: 20 }, work: 1600, hp: 300, light: 3, beauty: 3, med: 1.7, well: true, block: true, req: 'awaken', desc: '땅속 마력이 솟는 우물. 곁에서 명상하면 마력 회로를 깨우고 넓힐 수 있다(단계마다 마력 결정 공물).' },
});
Object.assign(G.ITEM, {
  tome: { name: '주문서', cat: 'mat', stack: 5, val: 320 },
});
G.RECIPE.tome = { name: '주문서', ing: [{ any: ['leather'], n: 12 }, { any: ['mana'], n: 8 }, { any: ['gold'], n: 10 }], out: { tome: 1 }, work: 2200, skill: 'arcane', wt: 'arcane', req: 'spellcraft' };
if (G.BLD.arcane && G.BLD.arcane.recipes && !G.BLD.arcane.recipes.includes('tome')) G.BLD.arcane.recipes.push('tome');
Object.assign(G.THOUGHT, {
  meditated: { name: '깊은 명상', v: 4, dur: 0.6 },
  awakened: { name: '마력이 깨어남', v: 10, dur: 6 },
  overload: { name: '마력 과부하의 두통', v: -6, dur: 0.5 },
  reborn: { name: '죽음 너머를 보고 돌아옴', v: -4, dur: 8 },
  friend_reborn: { name: '동료가 죽음에서 돌아옴', v: 8, dur: 6 },
  calmed: { name: '마음이 가라앉음', v: 3, dur: 0.5 },
  blessed_fields: { name: '들판에 내린 축복', v: 3, dur: 2 },
});

// tgt: pawn(아무나) · foe(적) · ally(아군) · tile(땅) · self · corpse
G.SPELLS = {
  stun:    { name: '마비의 손짓', lv: 1, focus: 0.01, heat: 8, range: 24, tgt: 'pawn', icon: '✋', desc: '대상을 잠깐 꼼짝 못 하게 한다.' },
  haste:   { name: '바람걸음', lv: 1, focus: 0.02, heat: 10, range: 20, tgt: 'ally', icon: '💨', desc: '아군의 걸음이 30초 동안 빨라진다.' },
  heal:    { name: '치유의 손길', lv: 2, focus: 0.04, heat: 14, range: 3, tgt: 'ally', icon: '✚', desc: '손을 얹어 피를 멎게 하고 상처를 돌본다.' },
  calm:    { name: '마음 달래기', lv: 2, focus: 0.03, heat: 10, range: 20, tgt: 'ally', icon: '☮', desc: '정신 붕괴를 멈추거나 성난 짐승을 달랜다.' },
  fireball:{ name: '화염구', lv: 3, focus: 0.05, heat: 22, range: 22, tgt: 'tile', r: 1.6, icon: '🔥', desc: '불덩이가 터져 주변을 태운다. 아군도 다친다.' },
  ward:    { name: '수호 결계', lv: 3, focus: 0.04, heat: 16, range: 20, tgt: 'ally', icon: '🛡', desc: '1분 동안 피해를 대신 받아 내는 빛의 막.' },
  blink:   { name: '순간 이동', lv: 4, focus: 0.06, heat: 18, range: 24, tgt: 'tile', icon: '✦', desc: '시전자가 보이는 곳으로 단숨에 옮겨 간다.' },
  frenzy:  { name: '광란의 저주', lv: 4, focus: 0.08, heat: 26, range: 24, tgt: 'foe', icon: '😡', desc: '적이 미쳐 날뛰며 가까운 누구든 공격한다.' },
  storm:   { name: '하늘의 벼락', lv: 5, focus: 0.10, heat: 34, range: 28, tgt: 'tile', r: 2.5, icon: '⚡', desc: '벼락 세 줄기가 떨어진다.' },
  bless:   { name: '풍요의 축복', lv: 5, focus: 0.18, heat: 12, range: 20, tgt: 'tile', r: 5, icon: '🌾', desc: '둘레 5칸의 작물이 훌쩍 자란다.' },
  rebirth: { name: '소생', lv: 6, focus: 0.45, heat: 45, range: 3, tgt: 'corpse', icon: '✨', desc: '썩지 않은 동료의 시신을 되살린다. 한동안 쇠약하다.' },
  sanct:   { name: '성역', lv: 6, focus: 0.20, heat: 30, range: 20, tgt: 'tile', r: 6, icon: '🌟', desc: '둘레 6칸의 아군 모두에게 수호 결계.' },
};
G.MAG_LV = ['', '희미한 회로', '깨어난 회로', '이어진 회로', '넓은 회로', '타오르는 회로', '대마법사의 회로'];

/* ───────────── 기본 계산 ───────────── */
G.magOf = function (p) {
  if (!p.mag) p.mag = { lv: 0, focus: 0.5, heat: 0, known: [], att: 0, train: false };
  return p.mag;
};
const arc = p => (p.sk && p.sk.arcane ? p.sk.arcane.lv : 0);
G.magMaxLv = p => Math.min(6, 1 + Math.floor(arc(p) / 3));
G.heatMax = p => 20 + 6 * ((p.mag && p.mag.lv) || 1) + arc(p) * 0.5;
G.spellPow = p => { const K = G.KINDS[p.kind]; if (K.caster) return K.caster.pw || 1; return (0.65 + 0.035 * arc(p)) * G.traitVal(p, 'arcane', 1); };
G.isMage = p => !!(p && p.mag && p.mag.lv > 0);
const over = p => { const m = p.mag; if (!m) return 0; const mx = G.heatMax(p); return Math.max(0, m.heat - mx) / mx; };
G.magOver = over;

G.learnSpell = function (p, maxLv, minLv) {
  const m = G.magOf(p);
  const opts = Object.keys(G.SPELLS).filter(k => !m.known.includes(k) && G.SPELLS[k].lv <= maxLv && G.SPELLS[k].lv >= (minLv || 1));
  if (!opts.length) return null;
  const k = G.pick(opts); m.known.push(k); return k;
};
G.canLearnMore = p => { const m = p.mag; return !!(m && m.lv > 0 && Object.keys(G.SPELLS).some(k => !m.known.includes(k) && G.SPELLS[k].lv <= m.lv)); };

/* 시전 가능 여부: 문자열이면 이유, null 이면 가능 */
G.castBlock = function (p, k) {
  const sp = G.SPELLS[k], m = p.mag; if (!sp || !m) return '주문 없음';
  if (p.dead || p.down) return '쓰러져 있음';
  if (p.stunT > G.S.tick) return '마비됨';
  if (p.mental) return '정신 붕괴 중';
  if (!m.known.includes(k)) return '모르는 주문';
  if (m.lv < sp.lv) return `회로 ${sp.lv}단계 필요`;
  if (m.focus < sp.focus) return '마력 집중 부족';
  if (m.heat + sp.heat > G.heatMax(p) * 1.6) return '과부하 위험';
  if ((p.castCd || 0) > G.S.tick) return '숨 고르는 중';
  return null;
};
const pawnsNear = (i, r) => { const W = G.S.W, x = i % W + 0.5, y = ((i / W) | 0) + 0.5; return G.S.pawns.filter(q => !q.dead && !q.carriedBy && Math.hypot(q.x + 0.5 - x, q.y + 0.5 - y) <= r); };
const pawnAt = i => G.S.pawns.find(q => !q.dead && !q.carriedBy && G.ptile(q) === i) || pawnsNear(i, 0.9)[0] || null;
G.pawnAtTile = pawnAt;
const friendly = (a, b) => a === b || (!G.hostile(a, b) && b.fac !== 'enemy' && b.fac !== 'wild') || (a.fac === b.fac);
function corpseAt(i) {
  const S = G.S; const it = S.items.get(i);
  if (it && it.t === 'corpse' && it.pid && S.souls && S.souls[it.pid]) return i;
  for (const n of G.nbrs(i, true)) { const o = S.items.get(n); if (o && o.t === 'corpse' && o.pid && S.souls && S.souls[o.pid]) return n; }
  return null;
}
/* 대상이 맞는지(시전자 기준): 오류 문구 또는 null */
G.spellTargetErr = function (p, k, i) {
  const S = G.S, sp = G.SPELLS[k], from = G.ptile(p); if (i == null || i < 0) return '대상 없음';
  const W = S.W, d = Math.hypot(i % W - p.x, ((i / W) | 0) - p.y);
  if (d > sp.range + 0.5) return '너무 멂';
  if (sp.tgt !== 'self' && d > 1.5 && !G.los(from, i)) return '보이지 않음';
  if (sp.tgt === 'tile') { if (k === 'blink' && !G.standable(i)) return '설 수 없는 곳'; return null; }
  if (sp.tgt === 'corpse') { const c = corpseAt(i); if (c == null) return '되살릴 시신 없음'; if ((S.items.get(c).rot || 0) > 0.5) return '너무 썩음'; return null; }
  const t = pawnAt(i); if (!t) return '대상 없음';
  if (sp.tgt === 'foe' && !(t.fac === 'enemy' || G.hostile(p, t))) return '적이 아님';
  if (sp.tgt === 'foe' && G.KINDS[t.kind].static) return '움직이지 않는 적';
  if (sp.tgt === 'ally' && !friendly(p, t)) return '아군이 아님';
  if (k === 'calm' && !t.mental && !t.angry) return '진정할 일이 없음';
  return null;
};

/* ───────────── 시전 ───────────── */
const FX = { stun: '#d8e0ff', haste: '#bff0ff', heal: '#8aff9a', calm: '#ffd8f0', fireball: '#ff8a3a', ward: '#9ad8ff', blink: '#c8a8ff', frenzy: '#ff4a4a', storm: '#f0e870', bless: '#d8f070', rebirth: '#fff0a0', sanct: '#fff0a0' };
G.castSpell = function (p, k, i) {
  const S = G.S, sp = G.SPELLS[k], m = G.magOf(p);
  const why = G.castBlock(p, k) || G.spellTargetErr(p, k, i); if (why) return why;
  const W = S.W, tx = i % W, ty = (i / W) | 0, pw = G.spellPow(p), col = FX[k] || '#fff';
  m.focus = Math.max(0, m.focus - sp.focus);
  m.heat += sp.heat * (G.trait(p, 'mageborn') ? 0.8 : 1);
  p.castCd = S.tick + 45; p.cd = Math.max(p.cd || 0, 40); p.swing = 12;
  G.learn(p, 'arcane', 60 + sp.lv * 30);
  if (p.fac === 'col') S.stats.spells = (S.stats.spells || 0) + 1;
  G.fxBolt(p.x + 0.5, p.y + 0.2, tx + 0.5, ty + 0.5, col);
  G.fxText(p.x, p.y - 0.9, sp.name, col);
  const t = sp.tgt === 'tile' || sp.tgt === 'corpse' ? null : pawnAt(i);
  switch (k) {
    case 'stun': t.stunT = S.tick + Math.round(80 * pw); if (t.job && t.fac === 'col') G.endJob(t); t.path = null; G.fxBurst(t.x + 0.5, t.y + 0.5, col); break;
    case 'haste': t.hasteT = S.tick + 900; G.fxBurst(t.x + 0.5, t.y + 0.5, col); break;
    case 'heal': {
      for (const j of t.inj) { if (j.perm) continue; j.bl = 0; j.tq = Math.max(j.tq || 0, Math.min(0.95, 0.45 + 0.25 * pw)); j.d = Math.max(0.5, j.d * (1 - 0.3 * pw)); }
      t.blood = Math.min(1, (t.blood == null ? 1 : t.blood) + 0.15 * pw);
      const inf = G.hed(t, 'infect'); if (inf) inf.sev = Math.max(0, inf.sev - 0.15 * pw);
      G.fxBurst(t.x + 0.5, t.y + 0.5, col); break;
    }
    case 'calm':
      if (t.mental && t.mental.k !== 'leave') { t.mental = null; if (t.fac === 'col') G.addMem(t, 'calmed'); }
      if (t.angry) t.angry = false;
      break;
    case 'fireball':
      for (const q of pawnsNear(i, sp.r)) G.hurt(q, 16 * pw * (1 - 0.3 * Math.hypot(q.x - tx, q.y - ty) / sp.r), p, { dtype: 'burn' });
      for (const n of [i, ...G.nbrs(i, true)]) if (G.chance(n === i ? 0.8 : 0.25)) G.ignite(n, 0.4);
      for (let a = 0; a < 6; a++) G.fxBurst(tx + 0.5 + G.rf(-1, 1), ty + 0.5 + G.rf(-1, 1), col);
      break;
    case 'ward': t.ward = Math.round(40 * pw); t.wardT = S.tick + 1800; G.fxBurst(t.x + 0.5, t.y + 0.5, col); break;
    case 'blink': if (p.job && p.fac === 'col') G.endJob(p); G.fxBurst(p.x + 0.5, p.y + 0.5, col); p.x = tx; p.y = ty; p.path = null; if (p.order && p.order.type === 'move') p.order = null; G.fxBurst(tx + 0.5, ty + 0.5, col); break;
    case 'frenzy':
      if (t.fac === 'col') { if (G.startMental) { G.startMental(t, 'berserk'); if (t.mental) t.mental.until = S.tick + Math.round(500 * pw); } }
      else { t.frenzyT = S.tick + Math.round(600 * pw); t.path = null; }
      G.fxText(t.x, t.y - 0.6, '광란!', col); break;
    case 'storm':
      for (let b = 0; b < 3; b++) {
        const bx = tx + G.rf(-sp.r, sp.r), by = ty + G.rf(-sp.r, sp.r), bi = G.clamp(Math.round(bx), 0, W - 1) + G.clamp(Math.round(by), 0, S.H - 1) * W;
        G.fxBolt(bx + 0.5, by - 6, bx + 0.5, by + 0.5, col);
        for (const q of pawnsNear(bi, 1.1)) G.hurt(q, 24 * pw, p, { dtype: 'burn' });
        if (G.chance(0.35)) G.ignite(bi, 0.4);
      }
      break;
    case 'bless': {
      let n = 0;
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
        if (dx * dx + dy * dy > 25 || !G.inb(tx + dx, ty + dy)) continue; const j = tx + dx + (ty + dy) * W, pl = G.PLANT[S.plant[j]];
        if (pl && pl.crop && S.growth[j] < 1) { S.growth[j] = Math.min(1, S.growth[j] + 0.3 * pw); n++; }
      }
      if (n) for (const c of G.colonists()) G.addMem(c, 'blessed_fields');
      G.fxBurst(tx + 0.5, ty + 0.5, col); break;
    }
    case 'rebirth': G.rebirth(corpseAt(i), p); break;
    case 'sanct':
      for (const q of pawnsNear(i, sp.r)) if (friendly(p, q) && !G.KINDS[q.kind].static) { q.ward = Math.max(q.ward || 0, Math.round(30 * pw)); q.wardT = S.tick + 1800; G.fxBurst(q.x + 0.5, q.y + 0.5, col); }
      break;
  }
  // 과부하
  const mx = G.heatMax(p);
  if (m.heat > mx) {
    if (p.fac === 'col') { G.addMem(p, 'overload'); G.msg(`${first(p.name)}의 마력 회로가 과부하되었습니다! 열기가 식을 때까지 정신이 흐려집니다.`, 'warn', G.ptile(p)); }
    if (m.heat > mx * 1.45 && G.chance(0.25) && G.bodyOf(p).head) {
      p.inj.push({ d: 2, bl: 0, tq: 1, part: 'head', dt: 'burn', perm: 1 });
      if (p.fac === 'col') G.msg(`${first(p.name)}의 머릿속에 마력 화상이 남았습니다.`, 'bad', G.ptile(p));
    }
    G.checkHealth(p);
  }
  return null;
};

/* ───────────── 효과: 마비·가속·결계·광란·과부하 ───────────── */
const _ms = G.moveSpeed;
G.moveSpeed = function (p) { let s = _ms(p); if (p.hasteT > G.S.tick) s *= 1.6; return s; };
const _hurt = G.hurt;
G.hurt = function (p, dmg, src, opts) {
  if (p.ward > 0 && p.wardT > G.S.tick && dmg > 0) {
    const a = Math.min(p.ward, dmg); p.ward -= a; dmg -= a;
    if (G.fxText && a >= 3) G.fxText(p.x, p.y - 0.7, '막음', '#9ad8ff');
    if (dmg <= 0.01) return;
  }
  return _hurt.call(this, p, dmg, src, opts);
};
const _caps = G.caps;
G.caps = function (p) {
  const c = _caps(p), o = over(p);
  if (o > 0) c.con = Math.max(0, c.con - o * 1.6);
  if (p.rebornT > G.S.tick) { c.con *= 0.8; c.move *= 0.8; }
  return c;
};
const _pain = G.pain;
G.pain = function (p) { const v = _pain(p), o = over(p); return o > 0 ? Math.min(1.5, v + o) : v; };
const _ws = G.workSpeed;
G.workSpeed = function (p) { const v = _ws.apply(this, arguments); return p && p.rebornT > G.S.tick ? v * 0.6 : v; };
const _host = G.hostile;
G.hostile = function (a, b) {
  if (a && b && a !== b && !a.dead && !b.dead) { const t = G.S.tick; if (a.frenzyT > t || b.frenzyT > t) return true; }
  return _host(a, b);
};
// 광란한 적: 가장 가까운 누구든 공격
const _th = G.tickHostile;
G.tickHostile = function (p) {
  const S = G.S;
  if (p.frenzyT > S.tick && !p.down) {
    if (!p.frenzyTgt || S.tick % 45 === 0) {
      let best = null, bd = 22;
      for (const q of S.pawns) { if (q === p || q.dead || q.down || q.carriedBy || G.KINDS[q.kind].static) continue; const d = Math.hypot(q.x - p.x, q.y - p.y) - (q.fac === p.fac ? 3 : 0); if (d < bd) { bd = d; best = q; } }
      p.frenzyTgt = best ? best.id : null;
    }
    const t = p.frenzyTgt && G.pawn(p.frenzyTgt);
    if (t && !t.down) {
      if (G.inRange(p, t)) G.tryAttack(p, t);
      else { const w = G.weaponOf(p); G.goTo(p, G.ptile(t), w.melee ? { adj: true, lazy: true } : { range: w.range * 0.9, los: true, lazy: true }); }
      if (p.swing > 0) p.swing--;
      return;
    }
  } else if (p.frenzyTgt) p.frenzyTgt = null;
  return _th(p);
};
// 열기 식힘·집중 감쇠
G.TICK_HOOKS.push(function () {
  const S = G.S;
  for (const p of S.pawns) {
    const m = p.mag; if (!m || p.dead) continue;
    if (m.heat > 0) {
      const wasOver = m.heat > G.heatMax(p);
      m.heat = Math.max(0, m.heat - (0.025 + 0.004 * m.lv) * (p.job && p.job.type === 'meditate' ? 1.5 : 1));
      if (wasOver && m.heat <= G.heatMax(p) && p.down && !p.dead && S.tick % 30 === 0) G.checkHealth(p);
    }
    if (p.ward && p.wardT <= S.tick) p.ward = 0;
  }
});
G.HOUR_HOOKS.push(function () {
  for (const p of G.S.pawns) { const m = p.mag; if (!m || p.dead || !m.lv) continue; if (m.focus > 0.75) m.focus = Math.max(0.75, m.focus - 0.004); }
});

/* ───────────── 명상과 수련 ───────────── */
G.SLOT.m = '명상';
const medRate = b => b ? (G.BLD[b.t].med || 1) : 1;
function nearWell(i) { for (const b of G.S.blds.values()) if (!b.bp && G.BLD[b.t].well && G.cheb(b.i, i) <= 3) return b; return null; }
G.nearWell = nearWell;
const wantsAttune = p => { const m = p.mag; return !!(m && m.train && m.lv < 6 && G.S.research.done.awaken); };
function medSpot(p) {
  const S = G.S, from = G.ptile(p), attune = wantsAttune(p);
  let best = null, bs = -1e9;
  for (const b of S.blds.values()) {
    const d = G.BLD[b.t]; if (b.bp || !d.med) continue;
    if (d.well && !attune && !G.isMage(p)) continue;
    const spots = d.well ? G.nbrs(b.i, true).filter(n => G.standable(n) && !G.bldAt(n)) : [b.i];
    for (const n of spots) {
      if (G.isRes('med:' + n, p)) continue;
      const dist = G.cheb(n, from); if (dist > 60) continue;
      const sc = (d.well ? (attune ? 100 : 6) : 0) + d.med * 10 - dist * 0.15;
      if (sc > bs && G.reachable(from, n)) { bs = sc; best = { i: n, b: b.id }; }
    }
  }
  if (best) return best;
  if (attune) return null; // 수련은 마력 샘 곁에서만
  return { i: from, b: null };
}
function jobMeditate(p) {
  if (!p.mag || (!p.mag.lv && !wantsAttune(p))) return null;
  if (p.food < 0.25 || p.rest < 0.2) return null;
  const m = p.mag; if (m.lv && m.focus > 0.97 && !wantsAttune(p)) return null;
  const s = medSpot(p); if (!s) return null;
  return { type: 'meditate', to: s.i, b: s.b, res: ['med:' + s.i], label: wantsAttune(p) && s.b && nearWell(s.i) ? (m.lv ? '마력 샘 수련' : '마력 각성 수련') : '명상' };
}
G.jobMeditate = jobMeditate;
J.meditate = function (p, j) {
  const S = G.S, m = G.magOf(p);
  if (!j.s) { const r = G.goTo(p, j.to); if (r === -1) return false; if (r !== 1) return; j.s = 1; }
  if (p.food < 0.15 || p.rest < 0.12) return true;
  const b = j.b && S.blds.get(j.b), well = nearWell(G.ptile(p));
  p.working = G.ptile(p);
  j.t = (j.t || 0) + 1;
  const rate = Math.max(medRate(b), well ? G.BLD[well.t].med : 1) * (G.trait(p, 'mageborn') ? 1.2 : 1);
  if (m.lv) m.focus = Math.min(1, m.focus + rate / (G.TPH * 12));
  p.joy = Math.min(1, p.joy + 0.35 / (1.5 * G.TPH));
  if (j.t % 30 === 0) G.learn(p, 'arcane', 6);
  // 마력 샘 수련
  if (well && wantsAttune(p)) {
    const need = G.DAY * 0.4 * (m.lv + 1);
    if (m.lv >= G.magMaxLv(p)) { if (!j.capMsg) { j.capMsg = 1; if (!m.capT || S.tick - m.capT > G.DAY * 2) { m.capT = S.tick; G.msg(`${first(p.name)}: 비전 기술이 더 높아야 회로를 넓힐 수 있습니다(비전 ${m.lv * 3}).`, 'info', G.ptile(p)); } } }
    else {
      m.att = (m.att || 0) + 1 / need;
      if (m.att >= 1) {
        const cost = m.lv * 6;
        if (cost && G.countItem('mana') < cost) { m.att = 1; if (!j.manaMsg) { j.manaMsg = 1; G.msg(`${first(p.name)}의 회로를 넓히려면 마력 결정 ${cost}개를 공물로 바쳐야 합니다.`, 'warn', G.ptile(p)); } }
        else { if (cost) payMana(cost); levelUp(p); m.att = 0; }
      }
    }
  }
  const done = m.lv ? (m.focus >= 0.99 && !wantsAttune(p)) : false;
  const slotM = G.slotOf && G.slotOf(p) === 'm';
  if (done || (!slotM && j.t > G.TPH * 2.5) || j.t > G.TPH * 6) { if (j.t > G.TPH) G.addMem(p, 'meditated'); return true; }
};
function payMana(n) {
  const S = G.S;
  for (const [i, it] of [...S.items]) { if (n <= 0) break; if (it.t !== 'mana' || it.forb) continue; const k = Math.min(n, it.n); G.takeItem(i, k); n -= k; }
}
function levelUp(p) {
  const m = G.magOf(p); m.lv++;
  const k = G.learnSpell(p, m.lv, m.lv) || G.learnSpell(p, m.lv);
  if (m.lv === 1) { m.focus = Math.max(m.focus, 0.5); G.addMem(p, 'awakened'); }
  if (p.fac === 'col') G.letter({ title: m.lv === 1 ? '마력 각성' : '마력 회로 확장', kind: 'good', at: G.ptile(p), text: `${p.name}의 마력 회로가 ${m.lv}단계(${G.MAG_LV[m.lv]})에 이르렀습니다.${k ? `\n새 주문 「${G.SPELLS[k].name}」을(를) 깨우쳤습니다 — ${G.SPELLS[k].desc}` : ''}\n\n인물 창의 「마법」 탭에서 주문을 쓸 수 있습니다. 마력 집중은 명상으로 채웁니다.` });
}
G.magLevelUp = levelUp;
G.THINK_MOD.push(function (p, tries, F) {
  if (p.fac !== 'col' || !p.mag) return;
  const s = G.slotOf ? G.slotOf(p) : 'a', m = p.mag;
  const w = tries.indexOf(F.work);
  if (s === 'm' && (m.lv || wantsAttune(p))) { const k = tries.findIndex(f => f === F.joy || f === G.jobJoy2 || f === F.work); tries.splice(k < 0 ? tries.length - 1 : k, 0, jobMeditate); }
  else if (m.lv && m.focus < 0.25 && s !== 's' && w >= 0) tries.splice(w, 0, jobMeditate);
  else if (wantsAttune(p) && s === 'j') tries.splice(0, 0, jobMeditate);
  if (G.canLearnMore(p) && G.countItem('tome') > 0 && w >= 0) tries.splice(tries.indexOf(F.work), 0, jobTome);
});
// 정착민이 일과표 「명상」이면 일을 내려놓는다
G.TICK_HOOKS.push(function () {
  const S = G.S; if (S.tick % 60) return;
  for (const p of G.colonists()) if (p.mag && (p.mag.lv || wantsAttune(p)) && p.job && p.job.work && !p.carry && !p.mental && G.slotOf && G.slotOf(p) === 'm') G.endJob(p);
});

/* 주문서 읽기 */
function jobTome(p) {
  const i = G.findItem(p, (it, ii) => it.t === 'tome' && !G.isRes('item:' + ii, p), 80); if (i == null) return null;
  return { type: 'readtome', i, res: ['item:' + i], label: '주문서 읽기' };
}
J.readtome = function (p, j) {
  const S = G.S;
  if (!j.s) { const it = S.items.get(j.i); if (!it || it.t !== 'tome') return false; const r = G.goTo(p, j.i); if (r === -1) return false; if (r !== 1) return; j.s = 1; }
  j.t = (j.t || 0) + 1; p.working = G.ptile(p);
  if (j.t < G.TPH * 0.8) return;
  const it = S.items.get(j.i); if (!it || it.t !== 'tome') return false;
  G.takeItem(j.i, 1);
  const k = G.learnSpell(p, p.mag.lv);
  if (k) G.letter({ title: '주문을 배움', kind: 'good', at: G.ptile(p), text: `${p.name}이(가) 주문서를 읽고 「${G.SPELLS[k].name}」을(를) 익혔습니다.\n${G.SPELLS[k].desc}` });
  G.learn(p, 'arcane', 400);
  return true;
};

/* ───────────── 소생 ───────────── */
const _kill = G.kill;
G.kill = function (p, src) {
  const S = G.S, keep = p && !p.dead && p.fac === 'col' && G.KINDS[p.kind].humanoid;
  let snap = null;
  if (keep) { try { snap = JSON.parse(JSON.stringify(p)); } catch (e) { snap = null; } }
  const at = keep ? G.ptile(p) : -1;
  const r = _kill.apply(this, arguments);
  if (snap && p.dead) {
    S.souls = S.souls || {};
    const nm = first(p.name);
    let best = null, bd = 1e9; const W = S.W;
    for (const [i, it] of S.items) if (it.t === 'corpse' && it.fac === 'col' && it.name === nm && !it.pid) { const d = Math.hypot(i % W - at % W, ((i / W) | 0) - ((at / W) | 0)); if (d < bd) { bd = d; best = it; } }
    if (best && bd < 14) { best.pid = p.id; S.souls[p.id] = snap; }
    // 오래된 기록 정리
    const live = new Set(); for (const it of S.items.values()) if (it.t === 'corpse' && it.pid) live.add(it.pid);
    for (const id in S.souls) if (!live.has(+id)) delete S.souls[id];
  }
  return r;
};
G.rebirth = function (ci, caster) {
  const S = G.S, it = ci != null && S.items.get(ci); if (!it || !it.pid || !S.souls || !S.souls[it.pid]) return false;
  const q = S.souls[it.pid]; delete S.souls[it.pid];
  S.items.delete(ci); G.tileChanged(ci, false);
  const W = S.W;
  Object.assign(q, { dead: false, down: false, gone: false, job: null, path: null, order: null, drafted: false, mental: null, carry: null, carriedBy: null, carryPawn: null, inBed: null, working: null, thinkAt: 0, blood: 1, hed: [], stunT: 0, frenzyT: 0, ward: 0, x: ci % W, y: (ci / W) | 0, rebornT: S.tick + G.DAY * 3, food: Math.max(q.food || 0, 0.3), rest: Math.max(q.rest || 0, 0.3) });
  q.inj = (q.inj || []).filter(j => j.perm);
  if (q.miss) for (const k in q.miss) if (k === 'head' || k === 'torso') delete q.miss[k];
  S.pawns.push(q);
  G.addMem(q, 'reborn');
  for (const c of G.colonists()) if (c !== q) G.addMem(c, 'friend_reborn');
  G.fxBurst(q.x + 0.5, q.y + 0.5, '#fff0a0');
  G.letter({ title: '소생', kind: 'good', at: ci, text: `${caster ? first(caster.name) + '의 ' : ''}주문에 응답하듯, ${q.name}이(가) 숨을 몰아쉬며 눈을 떴습니다.\n사흘쯤은 몸과 정신이 쇠약합니다.` });
  return true;
};

/* ───────────── 적 주술사 ───────────── */
Object.assign(G.KINDS, {
  shaman: { name: '부족 주술사', hp: 90, speed: 0.95, humanoid: true, skin: '#6a7a4a', sk: [3, 6], gear: [['firestaff', 1], ['froststaff', 1]], armor: [['robe', 2], ['tunic', 1]], pts: 95, caster: { lv: 3, pw: 1, spells: ['stun', 'heal', 'fireball', 'ward'] } },
  warlock: { name: '흑마법사', hp: 110, speed: 1, humanoid: true, sk: [5, 9], gear: [['stormstaff', 1]], armor: [['robe', 1]], pts: 160, caster: { lv: 5, pw: 1.2, spells: ['stun', 'frenzy', 'storm', 'ward', 'heal'] } },
});
const _spawn = G.spawnKind;
G.spawnKind = function (kind, fac) {
  const p = _spawn.apply(this, arguments), K = G.KINDS[kind];
  if (p && K && K.caster) { const m = G.magOf(p); m.lv = K.caster.lv; m.known = K.caster.spells.slice(); m.focus = 1; }
  return p;
};
function casterAI(p) {
  const S = G.S, K = G.KINDS[p.kind], m = p.mag; if (!m || p.down || (p.castCd || 0) > S.tick || S.tick % 15) return false;
  if (m.heat > G.heatMax(p) * 0.85) return false;
  m.focus = 1; // 적은 집중이 줄지 않는다
  const can = k => m.known.includes(k) && !G.castBlock(p, k);
  const from = G.ptile(p), me = p;
  // 1) 다친 동료 치유
  if (can('heal')) for (const q of S.pawns) if (q !== me && q.fac === 'enemy' && !q.dead && G.dmgSum(q) > G.maxHP(q) * 0.3 && G.cheb(G.ptile(q), from) <= 3) { if (!G.castSpell(p, 'heal', G.ptile(q))) return true; }
  // 2) 공격받으면 스스로 결계
  if (can('ward') && p.hitT && S.tick - p.hitT < 60 && !(p.ward > 0)) { if (!G.castSpell(p, 'ward', from)) return true; }
  const foes = S.pawns.filter(q => !q.dead && !q.down && (q.fac === 'col' || q.fac === 'pet' || q.fac === 'ally') && Math.hypot(q.x - p.x, q.y - p.y) < 22 && G.los(from, G.ptile(q)));
  if (!foes.length) return false;
  if (S.tick < (p.nextSpell || 0)) return false;
  p.nextSpell = S.tick + G.ri(150, 260);
  // 3) 모여 있으면 범위 주문
  for (const k of ['storm', 'fireball']) if (can(k)) {
    for (const f of foes) { const n = foes.filter(o => Math.hypot(o.x - f.x, o.y - f.y) < G.SPELLS[k].r).length; if (n >= 2 || (k === 'fireball' && G.chance(0.4))) { if (!G.castSpell(p, k, G.ptile(f))) return true; } }
  }
  const f = foes[0];
  const col = foes.find(o => o.fac === 'col' && !o.mental);
  if (can('frenzy') && col && G.chance(0.35)) { if (!G.castSpell(p, 'frenzy', G.ptile(col))) return true; }
  if (can('stun')) { if (!G.castSpell(p, 'stun', G.ptile(f))) return true; }
  return false;
}
const _th2 = G.tickHostile;
G.tickHostile = function (p) {
  if (G.KINDS[p.kind].caster && !(p.stunT > G.S.tick) && !(p.frenzyT > G.S.tick) && casterAI(p)) return;
  return _th2(p);
};
// 습격에 주술사가 섞인다
const _raid = G.evRaid;
G.evRaid = function (k, pts, quiet, f, siege) {
  const day = G.day();
  const sham = (k === 'orc' || k === 'goblin' || k === 'bandit') && day >= 14 && pts >= 220 && G.chance(0.55);
  const lock = sham && day >= 30 && pts >= 420 && G.chance(0.4);
  const kind = lock ? 'warlock' : 'shaman', cost = sham ? G.KINDS[kind].pts : 0;
  const L = _raid.call(this, k, pts - cost, quiet, f, siege);
  if (sham && L) {
    const p = G.spawnKind(kind, 'enemy', G.nearSpot(L.at, 3), { lord: L.id, fid: L.fid }); L.members.push(p.id); L.n0++;
    if (!quiet) G.msg(`${L.name}에 ${G.KINDS[kind].name}이(가) 섞여 있습니다. 주문을 쓰니 먼저 쓰러뜨리세요.`, 'danger', L.at);
  }
  return L;
};

/* ───────────── 교역·시작 ───────────── */
const _stock = G.traderStock;
G.traderStock = function (type) {
  const st = _stock.apply(this, arguments);
  if ((type === 'elf' && G.chance(0.6)) || G.chance(0.12)) st.tome = (st.tome || 0) + 1;
  return st;
};
function initMages() {
  for (const p of G.colonists()) {
    const m = G.magOf(p);
    if (!m.lv && (G.trait(p, 'mageborn') || arc(p) >= 8)) { m.lv = 1; G.learnSpell(p, 1); m.focus = 0.6; m.train = true; }
  }
}
const _ng = G.newGame;
G.newGame = function () { const r = _ng.apply(this, arguments); initMages(); return r; };
const _mig = G.migrate;
G.migrate = function () { const r = _mig.apply(this, arguments); const S = G.S; if (S && S.pawns) { for (const p of S.pawns) if (p.mag && !p.mag.known) p.mag.known = []; if (!S.souls) S.souls = {}; } return r; };
const _rec = G.recruit;
G.recruit = function (p) { const r = _rec.apply(this, arguments); if (p && p.fac === 'col' && p.mag && G.KINDS[p.kind].caster) { p.mag.lv = Math.min(p.mag.lv, 2); p.mag.known = p.mag.known.filter(k => G.SPELLS[k].lv <= p.mag.lv); p.mag.train = true; } return r; };

/* 마비: 모든 틱 감싸기의 가장 바깥 */
for (const fn of ['tickColonist', 'tickHostile', 'tickWild', 'tickPet', 'tickVisitor', 'tickPrisoner']) {
  const _f = G[fn]; if (!_f) continue;
  G[fn] = function (p) { if (p.stunT && p.stunT > G.S.tick) { p.path = null; return; } return _f.apply(this, arguments); };
}

/* 작은 사건: 떠도는 마법사의 주문서 */
G.EV.wizgift = function () {
  const i = G.randomLand(8); if (i == null) return;
  G.dropItem(i, 'tome', 1);
  G.letter({ title: '떠도는 마법사의 선물', kind: 'good', at: i, text: '회색 망토의 노마법사가 하룻밤 묵어 가며 주문서 한 권을 두고 떠났습니다.\n마력 회로가 깨어난 정착민이 읽으면 새 주문을 배웁니다.' });
};
if (G.MINOR) G.MINOR.push({ k: 'wizgift', w: 0.25, cd: 25, day: 12 });
})();
