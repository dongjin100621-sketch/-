/* 변경의 불씨 — 무예와 마도(1): 타고난 재능 · 검술 경지 · 마나 수치와 서클 · 따로 하는 수련
   - 재능: p.tal = { sw: 무재(武才), mg: 마력 재능 } 1~10, 평생 바뀌지 않는다. 1 차이마다 성장 속도 ×1.42, 오를 수 있는 경지 상한 +1.
   - 검술: p.sw = { v: 검술 수치, st: 경지(0~9), pts: 검법 점수, got, tree, train, wall }
       소드 유저(하·중·상) → [오러의 벽] → 소드 엑스퍼트(하·중·상) → [마스터의 벽] → 소드 마스터(하·중·상)
   - 마법: p.mag.mana(마나 수치), p.mag.lv(서클 1~9), p.mag.mpts(마법 점수), p.mag.mgot, p.mag.tree
   - 수련: 검술 수련(일과 「검술 수련」, 훈련 허수아비·수련 기둥)과 마법 수련(일과 「마법 수련」, 명상·마력 샘 돌파)은 따로 한다.
   - 7~9서클 주문, 적 검사(경지를 가진 적)·흑기사 */
(function () {
'use strict';
const G = globalThis.G, J = G.JOBS;
const first = n => String(n || '').split(' ')[0];
const S_ = () => G.S;

/* ───────────── 재능 ───────────── */
G.TAL_NAME = ['', '무재(無才)', '둔재', '범재(하)', '범재', '범재(상)', '수재', '준재', '영재', '천재', '절대 재능'];
G.talMul = t => Math.pow(1.42, t - 5);
G.TAL_SWCAP = [0, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9];  // 오를 수 있는 최고 검술 경지(0~9)
G.TAL_MGCAP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9];  // 오를 수 있는 최고 서클
const TAL_W = [0, 5, 9, 15, 19, 18, 14, 10, 6, 3, 1];
G.rollTal = function (rng) {
  rng = rng || G.rnd; let tot = 0; for (const w of TAL_W) tot += w;
  let r = rng() * tot; for (let t = 1; t <= 10; t++) { r -= TAL_W[t]; if (r <= 0) return t; } return 5;
};
function nudgeTal(c, tal) {
  const tr = c.traits || [], st = c.story || {};
  if (tr.includes('mageborn')) tal.mg += 2;
  if (tr.includes('brawler')) tal.sw += 1;
  if (tr.includes('pacifist')) tal.sw -= 1;
  if (/마법|마탑|비전/.test((st.c || '') + (st.a || ''))) tal.mg += 1;
  if (/기사|용병|검|병사|투사|경비/.test((st.c || '') + (st.a || ''))) tal.sw += 1;
  tal.sw = G.clamp(tal.sw, 1, 10); tal.mg = G.clamp(tal.mg, 1, 10);
  return tal;
}
G.talOf = function (p, k) {
  if (!p) return 5;
  if (!p.tal) {
    if (p.fac !== 'col' && p.fac !== 'prisoner') return 5;
    const rng = G.mkRng(((p.id || 7) * 2654435761) >>> 0);
    p.tal = nudgeTal(p, { sw: G.rollTal(rng), mg: G.rollTal(rng) });
  }
  return p.tal[k] || 5;
};
const _roll = G.rollColonist;
G.rollColonist = function (rng, ex) {
  const c = _roll.apply(this, arguments), r = rng || G.rnd;
  c.tal = nudgeTal(c, { sw: G.rollTal(r), mg: G.rollTal(r) });
  return c;
};

/* ───────────── 검술 경지 ───────────── */
G.SW_ST = ['검을 모름', '소드 유저 · 하급', '소드 유저 · 중급', '소드 유저 · 상급', '소드 엑스퍼트 · 하급', '소드 엑스퍼트 · 중급', '소드 엑스퍼트 · 상급', '소드 마스터 · 하급', '소드 마스터 · 중급', '소드 마스터 · 상급'];
G.SW_TIER = ['', '소드 유저', '소드 엑스퍼트', '소드 마스터'];
G.swTier = st => st >= 7 ? 3 : st >= 4 ? 2 : st >= 1 ? 1 : 0;
G.SW_TH = [0, 100, 250, 500, 900, 1500, 2400, 3800, 5600, 8000];
G.SW_WALL = { 4: '오러의 벽 — 몸 안의 기를 검에 싣는 깨달음', 7: '마스터의 벽 — 오러를 칼날로 굳히는 깨달음' };
G.SW_MAXV = 12000;
G.SWORDS = { sword: 1, silversword: 1, rapier: 1, longsword: 1, greatsword: 1 };
G.swWeaponF = p => { const w = p.weapon; if (!w) return 0.5; if (G.SWORDS[w]) return 1; const d = G.WEAPON[w]; return d && d.melee ? 0.75 : 0.4; };
G.swCap = p => G.TAL_SWCAP[G.talOf(p, 'sw')];
G.swOf = function (p) {
  if (p.sw) return p.sw;
  const s = p.sw = { v: 0, st: 0, pts: 0, got: 0, tree: {}, train: G.isViolent ? G.isViolent(p) : true };
  // 처음 만들 때: 근접전 실력만큼 이미 쌓인 수치(벽은 넘지 않음)
  if (p.fac === 'col' && p.sk && p.sk.melee) {
    const cap = G.swCap(p);
    s.v = Math.round(Math.min(G.SW_TH[4] - 1, p.sk.melee.lv * 22 * Math.sqrt(G.talMul(G.talOf(p, 'sw')))));
    while (s.st < Math.min(3, cap) && s.v >= G.SW_TH[s.st + 1]) s.st++;
    if (s.st >= cap && cap < 9) s.v = Math.min(s.v, G.SW_TH[cap + 1] - 1);
    s.got = Math.floor(s.v / 100); s.pts = s.got + s.st * 2;
  }
  return s;
};
G.swStage = p => (p && p.sw ? p.sw.st : 0);
/* 수치가 오를 수 있는 끝: 다음 벽(그 문턱까지) 또는 재능의 한계(그 직전까지) */
G.swLimit = function (p) {
  const s = G.swOf(p), cap = G.swCap(p);
  for (let n = s.st + 1; n <= 9; n++) { if (n > cap) return G.SW_TH[n] - 1; if (G.SW_WALL[n]) return G.SW_TH[n]; }
  return G.SW_MAXV;
};
G.swStagePts = p => 2 + Math.max(0, G.talOf(p, 'sw') - 6);
function stageUp(p, st) {
  const s = G.swOf(p), old = s.st; s.st = st; s.wall = false;
  if (p.fac !== 'col') return;
  s.pts += G.swStagePts(p);
  G.addMem(p, 'sw_stage');
  const tierUp = G.swTier(st) > G.swTier(old);
  const fx = st === 4 ? '\n칼날에 푸른 오러가 맺힙니다 — 갑옷을 꿰뚫고 피해가 커집니다. 「검기 방출」 같은 오러 기술을 익힐 수 있습니다.' : st === 7 ? '\n오러가 칼날의 형태로 굳었습니다(오러 블레이드). 무엇이든 가르고, 날아오는 화살을 쳐냅니다.' : '';
  if (tierUp || st >= 4) G.letter({ title: tierUp ? `${G.SW_TIER[G.swTier(st)]} 등극` : '검술 경지 상승', kind: 'good', at: G.ptile(p), text: `${p.name}이(가) 「${G.SW_ST[st]}」의 경지에 올랐습니다.${fx}\n검법 점수 +${G.swStagePts(p)} — 인물 창 「검술」 탭에서 검법을 익히세요.` });
  else G.msg(`${first(p.name)}: 검술 경지 「${G.SW_ST[st]}」 (검법 점수 +${G.swStagePts(p)})`, 'good', G.ptile(p));
  if (G.fxText) G.fxText(p.x, p.y - 1, G.SW_ST[st], '#9ad8ff');
}
G.swStageUp = stageUp;
G.swGain = function (p, amt) {
  if (!p || amt <= 0) return;
  const s = G.swOf(p), cap = G.swCap(p);
  s.v = Math.max(s.v, Math.min(G.swLimit(p), s.v + amt));
  const got = Math.floor(s.v / 100); if (got > s.got) { if (p.fac === 'col') s.pts += got - s.got; s.got = got; }
  while (s.st < cap && s.st < 9 && s.v >= G.SW_TH[s.st + 1] && !G.SW_WALL[s.st + 1]) stageUp(p, s.st + 1);
  s.wall = s.st < cap && s.st < 9 && s.v >= G.SW_TH[s.st + 1] && !!G.SW_WALL[s.st + 1];
};
/* 벽 앞에서의 깨달음: 수련 한 시간마다(실전은 더 크게) */
G.swWallTry = function (p, mul) {
  const s = G.swOf(p); if (!s.wall) return false;
  const ch = G.clamp(0.035 * G.talMul(G.talOf(p, 'sw')) * (mul || 1) * (1 + (G.artVal ? G.artVal(p, 'insight') : 0)), 0.005, 0.7);
  if (!G.chance(ch)) return false;
  stageUp(p, s.st + 1); return true;
};

/* ───────────── 마나 수치와 서클 ───────────── */
G.CIRCLE_MANA = [0, 50, 150, 350, 700, 1200, 2000, 3200, 5000, 7500];
G.MANA_MAX = 10000;
const arc = p => (p.sk && p.sk.arcane ? p.sk.arcane.lv : 0);
G.magMaxLv = p => Math.min(9, G.TAL_MGCAP[G.talOf(p, 'mg')], 1 + Math.floor(arc(p) / 2));
G.magCapWhy = function (p) {
  const m = G.magOf(p), n = m.lv + 1; if (n > 9) return '마도의 끝';
  if (G.TAL_MGCAP[G.talOf(p, 'mg')] < n) return `마력 재능(${G.TAL_NAME[G.talOf(p, 'mg')]})의 한계`;
  if (1 + Math.floor(arc(p) / 2) < n) return `비전 기술 ${2 * (n - 1)} 이상 필요`;
  return null;
};
G.manaLimit = function (p) { const m = G.magOf(p); if (m.lv >= 9) return G.MANA_MAX; const need = G.CIRCLE_MANA[m.lv + 1]; return m.lv >= G.TAL_MGCAP[G.talOf(p, 'mg')] ? need - 1 : need; };
G.mgCirclePts = p => 2 + Math.max(0, G.talOf(p, 'mg') - 6);
G.manaGain = function (p, amt) {
  const m = G.magOf(p); if (amt <= 0) return;
  if (m.mana == null) m.mana = 0;
  m.mana = Math.min(G.manaLimit(p), m.mana + amt);
  const got = Math.floor(m.mana / 60); m.mgot = m.mgot || 0;
  if (got > m.mgot) { if (p.fac === 'col') m.mpts = (m.mpts || 0) + got - m.mgot; m.mgot = got; }
};
G.onCircleUp = function (p) {
  const m = G.magOf(p); if (p.fac !== 'col') return;
  m.mpts = (m.mpts || 0) + G.mgCirclePts(p); if (m.mana == null) m.mana = 0;
};
/* 명상 중 매 틱(magic.js J.meditate에서 부름) */
G.magTrainTick = function (p, j, well, rate) {
  const S = S_(), m = G.magOf(p), t = G.talOf(p, 'mg');
  if (!(m.lv || G.wantsAttune(p))) return;
  if (!S.research.done.awaken && !m.lv) return;
  const per = 6 / G.TPH * G.talMul(t) * rate * (well ? 1 : 0.7) * (1 + (G.artVal ? G.artVal(p, 'manaG') : 0));
  G.manaGain(p, per);
  if (!well || !m.train || m.lv >= 9) return;
  const need = G.CIRCLE_MANA[m.lv + 1];
  if ((m.mana || 0) < need) return;
  const why = m.lv >= G.magMaxLv(p) ? G.magCapWhy(p) : null;
  if (why) { if (!j.capMsg) { j.capMsg = 1; if (!m.capT || S.tick - m.capT > G.DAY * 3) { m.capT = S.tick; G.msg(`${first(p.name)}: 다음 서클로 나아갈 수 없습니다 — ${why}.`, 'info', G.ptile(p)); } } return; }
  m.att = (m.att || 0) + 1 / (G.TPH * (2 + m.lv));
  if (m.att < 1) return;
  const cost = m.lv * 5;
  if (cost && G.countItem('mana') < cost) { m.att = 1; if (!j.manaMsg) { j.manaMsg = 1; G.msg(`${first(p.name)}이(가) ${m.lv + 1}서클에 도전하려면 마력 결정 ${cost}개를 공물로 바쳐야 합니다.`, 'warn', G.ptile(p)); } return; }
  if (cost) G.payMana(cost);
  m.att = 0;
  const ch = G.clamp(0.45 * G.talMul(t) * (1 - 0.05 * m.lv) * (1 + (G.artVal ? G.artVal(p, 'insight') : 0)), 0.06, 0.97);
  if (G.chance(ch)) { G.magLevelUp(p); return; }
  m.mana = Math.max(G.CIRCLE_MANA[m.lv] || 0, m.mana - need * 0.12);
  m.heat += G.heatMax(p) * 0.5; G.addMem(p, 'circle_fail');
  if (p.fac === 'col') G.msg(`${first(p.name)}의 ${m.lv + 1}서클 돌파가 실패했습니다. 마나가 흩어지고 회로가 달아올랐습니다(성공 확률 ${Math.round(ch * 100)}%).`, 'warn', G.ptile(p));
};

/* ───────────── 수련 시설과 일과 ───────────── */
G.BCATS.train = '수련';
Object.assign(G.RESEARCH, {
  swordcraft: { name: '검술 교범', cost: 1400, req: [], desc: '수련 기둥 — 검술 수련이 1.35배 빨라진다' },
  auramethod: { name: '오러 수련법', cost: 3200, req: ['swordcraft'], desc: '오러 결정 — 검사의 깨달음(벽을 넘을 확률)을 돕는 명상 자리' },
});
Object.assign(G.BLD, {
  dummy: { name: '훈련 허수아비', cat: 'train', cost: { wood: 30, fiber: 10 }, work: 300, hp: 80, block: true, train: 1, beauty: -1, desc: '짚을 채운 허수아비. 곁에서 검술 수련을 한다(검술 수치 ×1).' },
  pell: { name: '수련 기둥', cat: 'train', cost: { wood: 40, iron: 15, stone: 20 }, work: 700, hp: 180, block: true, train: 1.35, req: 'swordcraft', desc: '철판을 덧댄 단단한 기둥. 검술 수련 ×1.35.' },
  aurastone: { name: '오러 결정', cat: 'train', cost: { stone: 40, mana: 10, silver: 10 }, work: 1200, hp: 200, block: true, train: 1.2, wallAid: 1, light: 2, beauty: 3, req: 'auramethod', desc: '오러를 머금은 결정석. 곁에서 수련하면 ×1.2, 벽 앞에서 깨달을 확률 ×2.' },
});
G.SLOT.k = '검술 수련';
Object.assign(G.THOUGHT, {
  sw_trained: { name: '땀 흘린 검술 수련', v: 2, dur: 0.5 },
  sw_stage: { name: '검의 경지가 올랐다', v: 8, dur: 5 },
  circle_fail: { name: '서클 돌파 실패', v: -5, dur: 1 },
});
const trainable = p => p.fac === 'col' && !p.down && G.isViolent(p) && G.swOf(p).train !== false;
function trainSpot(p) {
  const S = S_(), from = G.ptile(p); let best = null, bs = -1e9;
  for (const b of S.blds.values()) {
    const d = G.BLD[b.t]; if (b.bp || !d.train || G.isRes('trn:' + b.id, p)) continue;
    const dist = G.cheb(b.i, from); if (dist > 80) continue;
    const sc = d.train * 20 + (d.wallAid && G.swOf(p).wall ? 30 : 0) - dist * 0.2;
    if (sc > bs && G.reachable(from, b.i, true)) { bs = sc; best = b; }
  }
  return best;
}
function jobSwordTrain(p) {
  if (!trainable(p) || p.food < 0.3 || p.rest < 0.3) return null;
  const s = G.swOf(p); if (s.v >= G.swLimit(p) && !s.wall) return null;
  const b = trainSpot(p);
  return { type: 'swtrain', b: b ? b.id : null, res: b ? ['trn:' + b.id] : [], label: b ? '검술 수련' : '허공 베기 수련' };
}
G.jobSwordTrain = jobSwordTrain;
J.swtrain = function (p, j) {
  const S = S_(), b = j.b && S.blds.get(j.b);
  if (j.b && (!b || b.bp)) return false;
  if (!j.s) { if (b) { const r = G.goTo(p, b.i, { adj: true }); if (r === -1) return false; if (r !== 1) return; } j.s = 1; }
  if (p.food < 0.15 || p.rest < 0.15) return true;
  j.t = (j.t || 0) + 1; p.working = b ? b.i : G.ptile(p);
  if (b) { const bx = b.i % S.W; if (bx > p.x + 0.1) p.dir = 1; else if (bx < p.x - 0.1) p.dir = -1; }
  if (j.t % 36 === 0) p.swing = 10;
  p.rest = Math.max(0, p.rest - 0.5 / (G.TPH * 24));
  if (j.t % 60 === 1) j.spar = G.colonists().some(o => o !== p && o.job && o.job.type === 'swtrain' && G.cheb(G.ptile(o), G.ptile(p)) <= 4);
  const d = b ? G.BLD[b.t] : null, t = G.talOf(p, 'sw');
  const amt = 8 / G.TPH * G.talMul(t) * G.swWeaponF(p) * (d ? d.train : 0.5) * (j.spar ? 1.25 : 1) * (0.8 + 0.02 * G.lv(p, 'melee')) * G.healthF(p) * (1 + (G.artVal ? G.artVal(p, 'trainS') : 0));
  G.swGain(p, amt);
  if (j.t % 30 === 0) G.learn(p, 'melee', 8 * Math.sqrt(G.talMul(t)));
  if (j.t % G.TPH === 0 && G.swOf(p).wall) G.swWallTry(p, d && d.wallAid ? 2 : 1);
  const slotK = G.slotOf && G.slotOf(p) === 'k';
  if ((!slotK && j.t > G.TPH * 2) || j.t > G.TPH * 5 || (G.swOf(p).v >= G.swLimit(p) && !G.swOf(p).wall)) { if (j.t > G.TPH * 0.5) G.addMem(p, 'sw_trained'); return true; }
};
/* 일과: 「검술 수련」 시간에는 수련이 먼저, 그 밖에는 할 일이 없고 기분이 좋을 때 스스로 수련 */
G.THINK_MOD.push(function (p, tries, F) {
  if (p.fac !== 'col') return;
  const s = G.slotOf ? G.slotOf(p) : 'a';
  if (s === 'k') { const k = tries.findIndex(f => f === F.joy || f === G.jobJoy2 || f === F.work); tries.splice(k < 0 ? tries.length - 1 : k, 0, jobSwordTrain); return; }
  if (s === 'a' || s === 'w') {
    const idle = tries.indexOf(F.idle);
    const m = p.mag, wantMag = m && m.train && (m.lv || G.wantsAttune(p)) && G.jobMeditate;
    const sw = G.swOf(p), wantSw = sw.train !== false && G.talOf(p, 'sw') >= 3;
    const order = G.talOf(p, 'mg') > G.talOf(p, 'sw') ? [wantMag && G.jobMeditate, wantSw && jobSwordTrain] : [wantSw && jobSwordTrain, wantMag && G.jobMeditate];
    const add = order.filter(Boolean);
    if (add.length && p.joy >= 0.45) tries.splice(idle < 0 ? tries.length : idle, 0, ...add);
  }
});
G.TICK_HOOKS.push(function () {
  const S = S_(); if (S.tick % 60) return;
  for (const p of G.colonists()) if (p.job && p.job.work && !p.carry && !p.mental && G.slotOf && G.slotOf(p) === 'k' && trainable(p)) G.endJob(p);
});

/* ───────────── 7~9서클 주문 ───────────── */
Object.assign(G.SPELLS, {
  meteor: { name: '유성 낙하', lv: 7, focus: 0.22, heat: 46, range: 30, tgt: 'tile', r: 3, icon: '☄', desc: '불타는 바위가 떨어져 둘레 3칸을 휩쓴다. 아군도 다친다.' },
  massheal: { name: '대치유', lv: 7, focus: 0.24, heat: 30, range: 22, tgt: 'tile', r: 5, icon: '✚', desc: '둘레 5칸 아군의 피를 멎게 하고 상처를 한꺼번에 돌본다.' },
  azero: { name: '절대 영도', lv: 8, focus: 0.28, heat: 50, range: 26, tgt: 'tile', r: 3.5, icon: '❄', desc: '둘레의 적만 얼려 오래 묶고 냉기 피해를 준다.' },
  chain: { name: '연쇄 뇌격', lv: 8, focus: 0.2, heat: 40, range: 26, tgt: 'foe', icon: 'ϟ', desc: '번개가 적에서 적으로 여섯 번 튄다.' },
  judgment: { name: '천벌의 빛', lv: 9, focus: 0.4, heat: 62, range: 32, tgt: 'tile', r: 5, icon: '☼', desc: '둘레 5칸의 적만 골라 하늘의 빛이 태운다. 언데드에게 더 아프다.' },
  timestop: { name: '시간 정지', lv: 9, focus: 0.5, heat: 68, range: 0, tgt: 'self', icon: '⌛', desc: '시전자 둘레 30칸의 적이 한동안 멈춘다.' },
});
const NEWSP = { meteor: '#ff6a2a', massheal: '#8aff9a', azero: '#bfe8ff', chain: '#f8f0a0', judgment: '#fff6c0', timestop: '#d8c8ff' };
const near = (i, r) => { const W = S_().W, x = i % W + 0.5, y = ((i / W) | 0) + 0.5; return S_().pawns.filter(q => !q.dead && !q.carriedBy && Math.hypot(q.x + 0.5 - x, q.y + 0.5 - y) <= r); };
G.foeOf = (p, q) => q !== p && !q.dead && (G.hostile(p, q) || ((p.fac === 'col' || p.fac === 'ally' || p.fac === 'pet') && q.fac === 'enemy') || (p.fac === 'enemy' && (q.fac === 'col' || q.fac === 'ally' || q.fac === 'pet')));
const ally = (p, q) => !G.foeOf(p, q) && q.fac !== 'wild' && q.fac !== 'prisoner' && (q.fac === p.fac || (p.fac === 'col' && (q.fac === 'pet' || q.fac === 'ally' || q.fac === 'visitor')));
function healPawn(t, pw) {
  for (const j of t.inj) { if (j.perm) continue; j.bl = 0; j.tq = Math.max(j.tq || 0, Math.min(0.95, 0.45 + 0.25 * pw)); j.d = Math.max(0.5, j.d * (1 - 0.3 * pw)); }
  t.blood = Math.min(1, (t.blood == null ? 1 : t.blood) + 0.15 * pw);
}
const _target = G.spellTargetErr;
G.spellTargetErr = function (p, k, i) {
  if (k === 'timestop') return null;
  return _target.apply(this, arguments);
};
const _cast = G.castSpell;
G.castSpell = function (p, k, i) {
  if (!NEWSP[k]) return _cast.apply(this, arguments);
  const S = S_(), sp = G.SPELLS[k], m = G.magOf(p);
  if (k === 'timestop') i = G.ptile(p);
  const why = G.castBlock(p, k) || G.spellTargetErr(p, k, i); if (why) return why;
  const W = S.W, tx = i % W, ty = (i / W) | 0, pw = G.spellPow(p), col = NEWSP[k], tick = S.tick;
  m.focus = Math.max(0, m.focus - sp.focus);
  m.heat += sp.heat * (G.trait(p, 'mageborn') ? 0.8 : 1);
  p.castCd = tick + 45; p.cd = Math.max(p.cd || 0, 40); p.swing = 12;
  G.learn(p, 'arcane', 60 + sp.lv * 30);
  if (p.fac === 'col') S.stats.spells = (S.stats.spells || 0) + 1;
  if (G.fxText) G.fxText(p.x, p.y - 0.9, sp.name, col);
  switch (k) {
    case 'meteor':
      for (let a = 0; a < 3; a++) G.fxBolt(tx + 0.5 - 4 + a, ty - 9, tx + 0.5, ty + 0.5, col);
      for (const q of near(i, sp.r)) G.hurt(q, 55 * pw * (1 - 0.35 * Math.hypot(q.x - tx, q.y - ty) / sp.r), p, { dtype: 'burn', pen: 0.4 });
      for (const n of [i, ...G.nbrs(i, true)]) if (G.chance(n === i ? 0.9 : 0.4)) G.ignite(n, 0.5);
      for (let a = 0; a < 10; a++) G.fxBurst(tx + 0.5 + G.rf(-2.5, 2.5), ty + 0.5 + G.rf(-2.5, 2.5), col);
      break;
    case 'massheal':
      for (const q of near(i, sp.r)) if (ally(p, q) && !G.KINDS[q.kind].static) { healPawn(q, pw); G.fxBurst(q.x + 0.5, q.y + 0.5, col); }
      break;
    case 'azero':
      for (const q of near(i, sp.r)) if (G.foeOf(p, q)) { G.hurt(q, 22 * pw, p, { dtype: 'frost', pen: 0.3 }); if (!q.dead) { q.stunT = Math.max(q.stunT || 0, tick + Math.round(240 * pw)); q.slowUntil = tick + G.TPH * 3; q.path = null; } G.fxBurst(q.x + 0.5, q.y + 0.5, col); }
      for (let a = 0; a < 8; a++) G.fxBurst(tx + 0.5 + G.rf(-3, 3), ty + 0.5 + G.rf(-3, 3), col);
      break;
    case 'chain': {
      let last = G.pawnAtTile(i); const hit = new Set(); let dmg = 34 * pw;
      for (let c = 0; c < 7 && last; c++) {
        G.hurt(last, dmg, p, { dtype: 'burn', pen: 0.35 }); hit.add(last.id); dmg *= 0.85;
        let nb = null, bd = 4.5;
        for (const o of S.pawns) { if (o.dead || o.down || hit.has(o.id) || !G.foeOf(p, o)) continue; const d = Math.hypot(o.x - last.x, o.y - last.y); if (d < bd) { bd = d; nb = o; } }
        if (nb) G.fxBolt(last.x + 0.5, last.y + 0.2, nb.x + 0.5, nb.y + 0.2, col);
        last = nb;
      }
      break;
    }
    case 'judgment':
      for (const q of near(i, sp.r)) if (G.foeOf(p, q)) { G.fxBolt(q.x + 0.5, q.y - 8, q.x + 0.5, q.y + 0.5, col); G.hurt(q, 70 * pw * (G.KINDS[q.kind].undead ? 1.5 : 1), p, { dtype: 'burn', pen: 0.6 }); }
      break;
    case 'timestop':
      for (const q of S.pawns) if (G.foeOf(p, q) && Math.hypot(q.x - p.x, q.y - p.y) <= 30) { q.stunT = Math.max(q.stunT || 0, tick + Math.round(420 * Math.min(1.6, pw))); q.path = null; G.fxBurst(q.x + 0.5, q.y + 0.5, col); }
      G.msg(`${first(p.name)}이(가) 시간을 멈췄습니다!`, 'good', G.ptile(p));
      break;
  }
  G.magAfterCast(p);
  return null;
};
// 실전 시전도 마나 수치를 조금 늘린다
const _cast2 = G.castSpell;
G.castSpell = function (p, k, i) {
  const r = _cast2.apply(this, arguments);
  if (!r && p.fac === 'col' && G.SPELLS[k]) G.manaGain(p, G.SPELLS[k].lv * 0.8 * Math.sqrt(G.talMul(G.talOf(p, 'mg'))));
  return r;
};
// 적 흑마법사는 새 주문을 조금 쓴다
if (G.KINDS.warlock && G.KINDS.warlock.caster) G.KINDS.warlock.caster.spells.push('chain');

/* ───────────── 재능의 직접 효과: 배움 속도 ───────────── */
const _learn = G.learn;
G.learn = function (p, k, amt) {
  if (p && p.fac === 'col' && (k === 'melee' || k === 'arcane')) amt *= Math.sqrt(G.talMul(G.talOf(p, k === 'melee' ? 'sw' : 'mg')));
  return _learn.call(this, p, k, amt);
};

/* ───────────── 적·아군 검사 ───────────── */
G.KINDS.blackknight = { name: '흑기사', hp: 140, speed: 1, humanoid: true, sk: [9, 13], gear: [['sword', 2], ['halberd', 1]], armor: [['plate', 1]], helm: G.HELM && G.HELM.greathelm ? [['greathelm', 1]] : undefined, pts: 320, swSt: [5, 7] };
G.npcStage = function (p, st) {
  if (!st) return;
  const s = G.swOf(p); s.st = st; s.v = G.SW_TH[st] + G.ri(0, 80); s.pts = st * 4; s.got = 0;
  if (G.autoTree) G.autoTree(p, 'sw', s.pts);
};
const _spawn = G.spawnKind;
G.spawnKind = function (kind, fac) {
  const p = _spawn.apply(this, arguments), K = G.KINDS[kind];
  if (p && K && K.humanoid && fac === 'enemy') {
    const d = G.day(); let st = 0;
    if (K.swSt) st = G.ri(K.swSt[0], K.swSt[1]);
    else if (G.WEAPON[p.weapon || 'fists'] && G.WEAPON[p.weapon || 'fists'].melee) {
      if (d >= 6 && G.chance(Math.min(0.45, (d - 6) / 55))) st = G.ri(1, 3);
      if (d >= 30 && G.chance(Math.min(0.12, (d - 30) / 220))) st = G.ri(4, 5);
    }
    G.npcStage(p, st);
  }
  return p;
};
const _raid = G.evRaid;
G.evRaid = function (k, pts, quiet, f, siege) {
  const bk = (k === 'bandit' || k === 'orc') && G.day() >= 40 && pts >= 650 && G.chance(0.35);
  const L = _raid.call(this, k, bk ? pts - G.KINDS.blackknight.pts : pts, quiet, f, siege);
  if (bk && L) {
    const p = G.spawnKind('blackknight', 'enemy', G.nearSpot(L.at, 3), { lord: L.id, fid: L.fid }); L.members.push(p.id); L.n0++;
    if (!quiet) G.msg(`${L.name}을(를) 흑기사(${G.SW_ST[G.swStage(p)]})가 이끕니다. 오러를 두른 검은 갑옷도 벱니다.`, 'danger', L.at);
  }
  return L;
};

/* ───────────── 새 게임·불러오기·영입 ───────────── */
function initArts() {
  for (const p of G.colonists()) {
    G.talOf(p, 'sw'); G.swOf(p);
    const m = p.mag; if (m && m.lv && m.mana == null) { m.mana = G.CIRCLE_MANA[m.lv] + 10 + arc(p) * 4; m.mgot = Math.floor(m.mana / 60); m.mpts = (m.mpts || 0) + m.mgot + m.lv * 2; }
  }
}
G.initArts = initArts;
const _ng = G.newGame;
G.newGame = function () { const r = _ng.apply(this, arguments); initArts(); return r; };
const _mig = G.migrate;
G.migrate = function () { const r = _mig.apply(this, arguments); if (G.S && G.S.pawns) initArts(); return r; };
const _rec = G.recruit;
G.recruit = function (p) { const r = _rec.apply(this, arguments); if (p && p.fac === 'col') { delete p.tal; if (p.sw) p.sw.train = G.isViolent(p); initArts(); } return r; };
// 합류하는 사람(방랑자·구출 등)도 무예를 갖춘다
G.HOUR_HOOKS.push(function () { for (const p of G.colonists()) if (!p.sw) initArts(); });
})();
