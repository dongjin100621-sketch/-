'use strict';
/* 전국 가문기 — 유전·특성, 가문 관계, 주군가와의 관계, 와카·렌가 교유, 유곽, 본가 이전.
   특성 분류(성격·선천·생활·명성·건강)와 단계형 선천 특성은 인물 중심 대전략 장르의 특성 체계에서 착안했다.
   이름·수치·효과는 이 게임을 위해 새로 만든 것이다(원본 게임의 수치를 옮긴 것이 아니다). */

/* ── 특성 추가 ── cat: gene(타고남·유전) pers(성격) life(생활) fame(명성) health(건강) */
Object.assign(TRAITS, {
  // 지력(단계형, 유전) — chong(총명)·u(우둔)는 기존 2단계
  mongmae: {n: '몽매', d: '타고난 지력 −3단계. 배움이 아주 더디다', st: {hak: -5, jeong: -2, mu: -1, cheo: -2, mo: -2}, born: 1, cat: 'gene'},
  dun: {n: '둔함', d: '타고난 지력 −1단계', st: {hak: -1, mo: -1}, born: 1, cat: 'gene'},
  yeongmin: {n: '영민', d: '타고난 지력 +1단계', st: {hak: 1, mo: 1}, born: 1, cat: 'gene'},
  cheonjae: {n: '신동', d: '타고난 지력 +3단계. 배움이 아주 빠르다', st: {hak: 5, jeong: 2, mu: 1, cheo: 2, mo: 2}, born: 1, cat: 'gene'},
  // 체격(단계형, 유전) — ganggeon(강건)·heoyak(허약)은 기존 2단계
  byeonggol: {n: '병골', d: '타고난 체격 −3단계. 일찍 죽기 쉽다', st: {mu: -3, jeong: -1}, born: 1, cat: 'gene'},
  yeonyak: {n: '연약', d: '타고난 체격 −1단계', st: {mu: -1}, born: 1, cat: 'gene'},
  geonjang: {n: '건장', d: '타고난 체격 +1단계', st: {mu: 1}, born: 1, cat: 'gene'},
  jangsa: {n: '장사', d: '타고난 체격 +3단계. 힘이 세고 오래 산다', st: {mu: 3}, born: 1, cat: 'gene'},
  // 용모(단계형, 유전) — 처세·혼인·유곽·주군가 혼담에 쓴다
  hyungmo: {n: '흉한 용모', d: '용모 −3단계', st: {cheo: -3}, born: 1, cat: 'gene'},
  chumo: {n: '추한 용모', d: '용모 −2단계', st: {cheo: -2}, born: 1, cat: 'gene'},
  baksaek: {n: '박색', d: '용모 −1단계', st: {cheo: -1}, born: 1, cat: 'gene'},
  dana: {n: '단아', d: '용모 +1단계', st: {cheo: 1}, born: 1, cat: 'gene'},
  suryeo: {n: '수려', d: '용모 +2단계. 혼담·유곽에서 유리', st: {cheo: 2}, born: 1, cat: 'gene'},
  jeolsaek: {n: '옥골선풍', nf: '절세가인', d: '용모 +3단계. 혼담·유곽·주군가 혼담에서 크게 유리', st: {cheo: 3}, born: 1, cat: 'gene'},
  // 단일 유전 특성
  dasan: {n: '다산', d: '자식을 잘 본다(유전)', st: {}, born: 1, cat: 'gene', opp: 'buim'},
  buim: {n: '불임', d: '자식을 보지 못한다(유전)', st: {}, born: 1, cat: 'gene', opp: 'dasan'},
  malteo: {n: '말더듬', d: '처세 −2(유전)', st: {cheo: -2}, born: 1, cat: 'gene'},
  // 성격(추가)
  yasim: {n: '야심', d: '출세 욕심이 크다. 천거 +3%p', st: {cheo: 1, mo: 1}, opp: 'anbun', cat: 'pers'},
  anbun: {n: '안분', d: '분수를 지킨다. 천거 −2%p, 문책을 덜 산다', st: {hak: 1}, opp: 'yasim', cat: 'pers'},
  hosaek: {n: '호색', d: '유곽에서 정이 빨리 들고 자식을 잘 본다', st: {cheo: 1}, opp: 'jeolje', cat: 'pers'},
  jeolje: {n: '절제', d: '유곽에 마음을 두지 않는다. 명망에 이롭다', st: {hak: 1}, opp: 'hosaek', cat: 'pers'},
  sagyo: {n: '사교', d: '와카를 주고받으면 정이 더 깊어진다', st: {cheo: 2}, opp: 'naeseong', cat: 'pers'},
  naeseong: {n: '내성', d: '사람 사귀기를 꺼린다', st: {hak: 1, cheo: -1}, opp: 'sagyo', cat: 'pers'},
  uisim: {n: '의심', d: '남을 잘 믿지 않는다. 모함을 잘 피한다', st: {mo: 2, cheo: -1}, opp: 'sinui', cat: 'pers'},
  sinui: {n: '신의', d: '벗과의 의리가 두텁다', st: {cheo: 1}, opp: 'uisim', cat: 'pers'},
  // 생활·명성(얻는 것)
  siin: {n: '시인', d: '와카·렌가 솜씨가 있다(시재 +3)', st: {hak: 1, cheo: 1}, cat: 'life'},
  munjang: {n: '문장가', d: '노래와 글로 이름이 났다(시재 +6, 해마다 명망)', st: {hak: 2, cheo: 1}, cat: 'fame'},
  pungnyu: {n: '풍류객', d: '노래와 가무, 차를 아는 풍류객(유곽에서 정이 잘 든다)', st: {cheo: 1}, cat: 'life'},
  nanbong: {n: '난봉', d: '유곽 출입이 잦다는 소문. 명망·혼담 손해, 직책이 있으면 문책 위험', st: {cheo: -1}, cat: 'fame'},
  seo: {n: '서자', d: '측실 소생. 적자가 있으면 대를 잇지 못하고 혼담에서 불리하다', st: {}, cat: 'fame'},
  buma: {n: '주군의 사위', d: '주군의 딸(또는 양녀)을 아내로 맞아 일문 대우를 받는다', st: {}, cat: 'fame'},
  sangsa: {n: '상사병', d: '정인을 잃은 상심(시간이 지나면 낫는다)', st: {hak: -1, jeong: -1}, temp: 1, cat: 'health'}
});
['chong', 'u', 'ganggeon', 'heoyak'].forEach(k => { TRAITS[k].cat = 'gene'; });
TRAITS.chong.d = '타고난 지력 +2단계'; TRAITS.u.d = '타고난 지력 −2단계';
TRAITS.ganggeon.d = '타고난 체격 +2단계. 오래 산다'; TRAITS.ganggeon.st = {mu: 2};
TRAITS.heoyak.d = '타고난 체격 −2단계. 병에 약하다';
PERSONALITY.push('yasim', 'anbun', 'hosaek', 'jeolje', 'sagyo', 'naeseong', 'uisim', 'sinui');
const trName = (c, k) => TRAITS[k] ? (c && c.sex === 'f' && TRAITS[k].nf) || TRAITS[k].n : k;

/* ── 유전 ── 지력·체격·용모는 숨은 값 gn(−3~+3)이 단계 특성으로 드러난다.
   자식의 값 = 부모 평균 × 0.85 + 무작위(표준편차 약 0.75). 단일 특성은 부모 한쪽 20%, 양쪽 45%, 없으면 드물게 */
const GENE = {
  ji: {n: '지력', ids: {'-3': 'mongmae', '-2': 'u', '-1': 'dun', 1: 'yeongmin', 2: 'chong', 3: 'cheonjae'}},
  che: {n: '체격', ids: {'-3': 'byeonggol', '-2': 'heoyak', '-1': 'yeonyak', 1: 'geonjang', 2: 'ganggeon', 3: 'jangsa'}},
  yong: {n: '용모', ids: {'-3': 'hyungmo', '-2': 'chumo', '-1': 'baksaek', 1: 'dana', 2: 'suryeo', 3: 'jeolsaek'}}
};
const GENE_K = Object.keys(GENE);
const GENE_ONE = {dasan: 0.04, buim: 0.015, malteo: 0.02};
const gnRand = S => (rnd(S) + rnd(S) + rnd(S) - 1.5) * 1.6;
const tierOf = g => { const a = Math.abs(g || 0), t = a >= 2.5 ? 3 : a >= 1.8 ? 2 : a >= 1.0 ? 1 : 0; return g < 0 ? -t : t; };
const gTier = (c, k) => c && c.gn ? tierOf(c.gn[k]) : 0;
function syncGenes(c) {
  GENE_K.forEach(k => { const ids = Object.values(GENE[k].ids); c.tr = c.tr.filter(t => !ids.includes(t)); const t = tierOf(c.gn[k]); if (t) c.tr.push(GENE[k].ids[t]); });
}
function genesInit(S, c, fresh) {
  if (c.gn) return;
  c.gn = {};
  GENE_K.forEach(k => {
    const ent = Object.entries(GENE[k].ids).find(([, id]) => c.tr.includes(id));
    c.gn[k] = ent ? Math.sign(+ent[0]) * [0, 1.4, 2.1, 2.7][Math.abs(+ent[0])] : gnRand(S);
  });
  if (fresh) Object.entries(GENE_ONE).forEach(([k, p]) => { if (!c.tr.includes(k) && !c.tr.includes(TRAITS[k].opp) && rnd(S) < p) c.tr.push(k); });
  syncGenes(c);
}
function inheritGenes(S, c, mo, fa) {
  GENE_K.forEach(k => {
    const a = mo && mo.gn ? mo.gn[k] : gnRand(S), b = fa && fa.gn ? fa.gn[k] : gnRand(S);
    c.gn[k] = clamp((a + b) / 2 * 0.85 + (rnd(S) + rnd(S) + rnd(S) - 1.5) * 1.5, -3.2, 3.2);
  });
  c.tr = c.tr.filter(t => !GENE_ONE[t]);
  Object.entries(GENE_ONE).forEach(([k, p0]) => {
    const n = (mo && mo.tr.includes(k) ? 1 : 0) + (fa && fa.tr.includes(k) ? 1 : 0);
    const p = n === 2 ? 0.45 : n === 1 ? 0.2 : p0 * 0.5;
    if (!c.tr.includes(TRAITS[k].opp) && rnd(S) < p) c.tr.push(k);
  });
  syncGenes(c);
}
const LEARN = {'-3': 0.5, '-2': 0.7, '-1': 0.85, 0: 1, 1: 1.15, 2: 1.3, 3: 1.5};
const learnMul = c => LEARN[gTier(c, 'ji')] || 1;
function fertMul(w, h) {
  if (w.tr.includes('buim') || (h && h.tr.includes('buim'))) return 0;
  let m = 1;
  if (w.tr.includes('dasan')) m *= 1.4; if (h && h.tr.includes('dasan')) m *= 1.25;
  if (h && h.tr.includes('hosaek')) m *= 1.1;
  if (gTier(w, 'che') <= -2) m *= 0.8;
  return m;
}
// 성격은 유전되지 않지만 가풍(家風)으로 부모를 닮기도 한다: 첫 성격의 40%는 부모의 성격에서
function famTraitPick(S, c) {
  const pool = [S.chars[c.fa], S.chars[c.mo]].filter(Boolean).reduce((a, p) => a.concat(p.tr.filter(t => PERSONALITY.includes(t))), []);
  return pool.length && rnd(S) < 0.4 ? pick(S, pool) : pick(S, PERSONALITY);
}
const _mortality0 = mortality;
mortality = function (S, c) {
  let p = _mortality0(S, c);
  const t = gTier(c, 'che');
  if (t === 1) p *= 0.85; else if (t === 3) p *= 0.55 / 0.65; else if (t === -1) p *= 1.2; else if (t === -3) p *= 2 / 1.5;
  if (c.tr.includes('sangsa')) p *= 1.25;
  return p;
};
function geneLine(c) { return GENE_K.map(k => { const t = gTier(c, k); return `${GENE[k].n} ${t > 0 ? '+' + t : t}`; }).join(' · '); }

/* ── 서자·주군 사위 규정 ── 일본 무가에는 조선의 서얼 금고 같은 법이 없었다. 서자는 대를 잇는 순서에서만 밀린다 */
const _examEligible0 = examEligible;
examEligible = function (S, c, kind) {
  return _examEligible0(S, c, kind);
};
const seoCap = (S, c) => false;
const _officeChoices0 = officeChoices;
officeChoices = function (S, c) { const L = _officeChoices0(S, c); return seoCap(S, c) ? L.filter(o => o.r0 <= 14) : L; };
const _seekOffice0 = seekOffice;
seekOffice = function (S, c, bribe, target) { return _seekOffice0(S, c, bribe, target); };
if (typeof promote === 'function') {
  const _promote0 = promote;
  promote = function (S, c) { if (seoCap(S, c) && c.rank >= 14) { logMsg(S, 'off', `${fullName(S, c)} — 서자라 중신에 오르지 못했다.`); return; } return _promote0(S, c); };
}
// 후계: 적자(적장자) → 적손 → 양자 → 형제 → 서자 순
heirOf = function (S) {
  const H0 = head(S); if (!H0) return null;
  const sons = (c, seo) => c.kids.map(i => S.chars[i]).filter(k => k && k.sex === 'm' && k.fam === 'p' && !!k.seoeol === seo).sort((a, b) => a.b - b.b);
  for (const s of sons(H0, false)) { if (isAlive(s)) return s; const g = sons(s, false).find(isAlive); if (g) return g; }
  if (H0.adopt && isAlive(S.chars[H0.adopt])) return S.chars[H0.adopt];
  const bro = famMen(S).filter(c => c.id !== H0.id && c.fa === H0.fa && H0.fa && !c.seoeol).sort((a, b) => a.b - b.b)[0];
  if (bro) return bro;
  return sons(H0, true).find(isAlive) || null;
};
const _succession0 = succession;
succession = function (S) {
  _succession0(S);
  const h = head(S);
  if (h && h.seoeol) { S.fam.pres = Math.max(0, S.fam.pres - 4); logMsg(S, 'warn', `서자 ${jo(fullName(S, h), '이', '가')} 대를 이어 일족 사이에 말이 많다(명망 −4).`); }
};

/* ── 사회 상태 ── */
const GIBANG = ['교토', '사카이', '하카타', '야마구치', '나라', '구와나', '오다와라', '오노미치'];
const GI_NAMES = ['하나오기', '유기리', '다카오', '우스구모', '가즈라키', '시라기쿠', '고무라사키', '사쿠라', '우키후네', '가오루', '오보로', '미요시노', '하쓰네', '도코나쓰', '아오이', '기리쓰보', '유가오', '와카무라사키', '가게로', '시노부', '지토세', '이즈미', '고이토', '다마카즈라', '우타가와', '아사기리', '가스미', '쓰유'];
const relN = v => v >= 75 ? '지기' : v >= 40 ? '벗' : v >= 15 ? '가까움' : v > -15 ? '보통' : v > -40 ? '소원' : '원수';
const clanRelN = v => v >= 50 ? '굳은 동맹' : v >= 25 ? '우호' : v > -15 ? '보통' : v > -40 ? '불화' : '세혐(원수)';
const isNpc = c => c && c.np;
function socInit(S) {
  S.soc = S.soc || {};
  S.soc.cool = S.soc.cool || {}; S.soc.gi = S.soc.gi || {}; S.soc.cand = S.soc.cand || {};
  if (S.fam.roy == null) S.fam.roy = 10;
  S.fam.ties = S.fam.ties || {};
  if (!S.fam.bonSeat) S.fam.bonSeat = S.fam.seat;
  if (!S.soc.king) S.soc.king = rulerAt(yearF(S)).n;
  Object.values(S.chars).forEach(c => { if (!c.gn) genesInit(S, c, true); });
  ensureNpcs(S);
}
const coolOk = (S, k) => !(S.soc.cool[k] > S.t);
const setCool = (S, k, m) => { S.soc.cool[k] = S.t + m; };
const relOf = (a, n) => (a.rl && a.rl[n.id]) || 0;
function relAdd(a, n, d) { a.rl = a.rl || {}; a.rl[n.id] = clamp((a.rl[n.id] || 0) + d, -100, 100); return a.rl[n.id]; }
const clanAdd = (S, id, d) => { S.fam.rel[id] = clamp((S.fam.rel[id] || 0) + d, -100, 100); };
function compat(a, b) {
  let v = 0;
  a.tr.forEach(t => { if (!PERSONALITY.includes(t)) return; if (b.tr.includes(t)) v += 6; if (TRAITS[t].opp && b.tr.includes(TRAITS[t].opp)) v -= 6; });
  return v;
}

/* ── 이름난 가문의 인물(당주·자제) ── 가문마다 두 사람: 당주(가문의 어른)과 자제(젊은 무사). 종손이 죽으면 자제가 잇는다 */
function npcRankT(S, C) { return clamp(Math.round(5 + S.clans[C.id].pw / 6), 1, 18); }
function npcMake(S, C, role, fa) {
  const age = role === 'h' ? ri(S, 38, 58) : ri(S, 17, 28);
  const boost = Math.round(S.clans[C.id].pw / 25);
  const c = newChar(S, {sex: 'm', b: S.t - 12 * age - ri(S, 0, 11), sur: C.s, fam: C.id, clan: C.id, np: role, fa: fa ? fa.id : null, loc: ridByName(C.seat) || CAPITAL,
    st: {hak: ri(S, 5, 12) + boost, jeong: ri(S, 4, 11), mu: ri(S, 3, 9), cheo: ri(S, 4, 11) + boost, mo: ri(S, 3, 10)}});
  if (fa) { inheritGenes(S, c, null, fa); fa.kids.push(c.id); }
  c.rank = role === 'h' ? clamp(npcRankT(S, C) + ri(S, -3, 2), 1, 18) : ri(S, 0, 5);
  if (c.rank >= 2 || rnd(S) < 0.4) c.gw.push(rnd(S) < 0.85 ? 'mun' : 'mu');
  if (rnd(S) < 0.2) c.tr.push('siin');
  return c;
}
function ensureNpcs(S) {
  if (yearF(S) >= 1953) return;
  CLANS.forEach(C => {
    const K = S.clans[C.id];
    let hd = S.chars[K.hd], yg = S.chars[K.yg];
    if (!isAlive(hd)) { hd = null; K.hd = null; }
    if (!isAlive(yg)) { yg = null; K.yg = null; }
    if (!hd && yg) { hd = yg; hd.np = 'h'; K.hd = hd.id; yg = null; K.yg = null; }
    if (!hd) { hd = npcMake(S, C, 'h'); K.hd = hd.id; }
    if (!yg) { yg = npcMake(S, C, 'y', ageOf(S, hd) >= 34 ? hd : null); K.yg = yg.id; }
  });
}
const npcList = S => CLANS.map(C => [S.chars[S.clans[C.id].hd], S.chars[S.clans[C.id].yg]]).flat().filter(isAlive);
const clanOf = c => CLANS.find(C => C.id === c.clan);
// 죽은 비플레이어 인물 정리(우리 집안과 이어진 것은 남긴다)
function dropChar(S, c) {
  famChars(S).forEach(a => { if (a.rl) delete a.rl[c.id]; });
  const linked = c.kids.some(i => S.chars[i] && S.chars[i].fam === 'p') || c.sp && S.chars[c.sp] && S.chars[c.sp].fam === 'p';
  if (!linked) delete S.chars[c.id];
}
function npcYear(S) {
  npcList(S).forEach(n => {
    if (rnd(S) < mortality(S, n) * 12) {
      n.dt = S.t;
      const fr = famChars(S).filter(a => relOf(a, n) >= 40);
      if (fr.length) logMsg(S, 'clan', `${fr.map(a => fullName(S, a)).join('·')}의 벗 ${fullName(S, n)}(${clanOf(n).n}) 별세.`);
      dropChar(S, n);
      return;
    }
    const C = clanOf(n), tg = n.np === 'h' ? npcRankT(S, C) : Math.min(npcRankT(S, C) - 4, 2 + Math.floor((ageOf(S, n) - 18) / 3));
    if (n.rank < tg && rnd(S) < 0.35) n.rank++; else if (n.rank > tg + 2 && rnd(S) < 0.2) n.rank--;
  });
  ensureNpcs(S);
}

/* ── 가문 관계 ── −100~100. 같은 주군·혼맥·벗이면 좋아지고, 적대하는 다이묘 밑이면 나빠진다. 선물·화해로 움직인다 */
function clanTarget(S, C) {
  const y = yearF(S), f = clanFacAt(C, y), ours = S.fam.fac;
  let t = 0;
  if (y < 1905) { if (f === ours) t += 12; else if (activeFactions(y).includes(f) && activeFactions(y).length > 1) t -= 10; }
  t += Math.min(3, S.fam.ties[C.id] || 0) * 8;
  const K = S.clans[C.id];
  [K.hd, K.yg].forEach(id => { const n = S.chars[id]; if (n) famChars(S).forEach(a => { const r = relOf(a, n); if (r >= 40) t += 6; else if (r <= -40) t -= 6; }); });
  if (C.royal) t += (S.fam.roy - 10) / 4;
  return clamp(t, -60, 60);
}
function clanMonth(S) { CLANS.forEach(C => { const r = S.fam.rel[C.id] || 0; S.fam.rel[C.id] = r + (clanTarget(S, C) - r) * 0.02; }); }
function clanGiftCost(S, id) { return Math.round(25 + S.clans[id].pw * 0.6); }
function clanGift(S, id) {
  const C = CLANS.find(x => x.id === id); if (!C) return '가문을 고르세요';
  if (!coolOk(S, 'g' + id)) return '얼마 전에 예물을 보냈습니다(6개월)';
  const cost = clanGiftCost(S, id); if (S.est.rice < cost) return `곳간이 모자랍니다(${cost}석)`;
  S.est.rice -= cost; setCool(S, 'g' + id, 6);
  const r = S.fam.rel[id] || 0, d = Math.round(10 * (1 - Math.max(0, r) / 120) * 10) / 10;
  clanAdd(S, id, d); logMsg(S, 'clan', `${C.n}에 예물을 보내다(관계 +${d}).`);
  return `${C.n}에 예물을 보냈다(관계 +${d}).`;
}
function clanMend(S, id) {
  const C = CLANS.find(x => x.id === id); if (!C) return '';
  if ((S.fam.rel[id] || 0) > -15) return '화해할 만큼 사이가 나쁘지 않습니다';
  if (!coolOk(S, 'm' + id)) return '화해는 1년에 한 번';
  if (S.est.rice < 80) return '곳간이 모자랍니다(80석)';
  S.est.rice -= 80; setCool(S, 'm' + id, 12);
  if (roll(S, head(S), 'cheo', 12)) { clanAdd(S, id, 30); logMsg(S, 'clan', `${C.n}과 화해하다.`); return `${C.n}과 화해했다(관계 +30).`; }
  clanAdd(S, id, -5); S.fam.pres = Math.max(0, S.fam.pres - 1); return `${C.n}이 화해를 받아들이지 않았다.`;
}

/* ── 주군가 ── 주군가 호감(0~100). 와카 헌상·특산물 헌상·혼담(인척)으로 오르고, 정권이 바뀌면 많이 잊힌다.
   (조선판의 왕실 호감 S.fam.roy를 그대로 쓴다) */
const royBase = S => 10 + (S.fam.oecheok && S.t - S.fam.oecheok < 12 * 40 ? 25 : 0) + famChars(S).filter(c => c.off).length * 2;
const monarchy = S => !S.flags.ronin;
function royalMonth(S) {
  const R = rulerAt(yearF(S));
  if (S.soc.king !== R.n) {
    const old = S.soc.king; S.soc.king = R.n;
    if (monarchy(S)) {
      const b = royBase(S); S.fam.roy = b + (S.fam.roy - b) * 0.4;
      if (S.fam.oecheok && S.t - S.fam.oecheok < 12 * 40 && rnd(S) < 0.2) {
        const c = famChars(S).filter(x => x.off)[0];
        if (c) { dismiss(S, c, '새 정권의 인척 견제', 24); logMsg(S, 'warn', `${R.n} 정권이 옛 인척을 견제해 우리 집안도 밀려났다.`); }
      }
      if (old && rnd(S) < 0.35) S.soc.gantaekT = S.t + ri(S, 2, 8); // 정권이 바뀐 뒤 주군가 혼담
    }
  }
  if (monarchy(S)) S.fam.roy = clamp(S.fam.roy + (royBase(S) - S.fam.roy) * 0.012, 0, 100);
}
const KING_POEM = {'관령': 0.08, '미요시': 0.05, '상락': 0.05, '난세': 0, '천하포무': -0.05, '통일': 0.08, '대로': 0.03, '막부': 0.04};
function poemQ(S, c, noRand) {
  return statOf(S, c, 'hak') * 0.6 + statOf(S, c, 'cheo') * 0.25 + (c.tr.includes('siin') ? 3 : 0) + (c.tr.includes('munjang') ? 6 : 0) + (c.tr.includes('pungnyu') ? 1 : 0) + (noRand ? 4 : ri(S, 0, 8));
}
function heonsiP(S, a) {
  const kt = rulerAt(yearF(S)).t;
  return clamp(0.12 + (poemQ(S, a, true) - 14) * 0.06 + S.fam.roy / 400 + (KING_POEM[kt] || 0), 0.03, 0.9);
}
function actorBlock(S, a, gi) {
  if (!a || !isAlive(a) || a.fam !== 'p' || a.sex !== 'm' || ageOf(S, a) < 16) return '성인 남자 식구를 고르세요';
  if (gi && a.mourn && S.t < a.mourn) return '상중에는 유곽에 갈 수 없습니다';
  if (gi && a.ex && S.t < a.ex) return '추방 중입니다';
  return '';
}
function heonsi(S, a) {
  const b = actorBlock(S, a); if (b) return b;
  if (!monarchy(S)) return '섬길 주군이 없습니다(낭인)';
  if (a.ex && S.t < a.ex) return '추방 중에는 와카를 올릴 수 없습니다';
  if (!a.off && !a.rank && !a.gw.length) return '직책·위계가 있거나 등용 이력이 있어야 와카를 올릴 수 있습니다';
  if (!coolOk(S, 'k' + a.id)) return '주군께 와카를 올리는 것은 1년에 한 번';
  setCool(S, 'k' + a.id, 12);
  const p = heonsiP(S, a), q = poemQ(S, a), kt = rulerAt(yearF(S)).t;
  a.px = (a.px || 0) + 2;
  if (rnd(S) < p + (q - poemQ(S, a, true)) * 0.03) {
    const g = Math.round(6 + Math.max(0, q - 14) * 1.2);
    a.fav = Math.min(100, (a.fav || 0) + g); S.fam.roy = Math.min(100, S.fam.roy + 3 + g / 4); a.pres += 2; S.fam.pres += 1;
    let extra = '';
    if (q >= 20 && rnd(S) < 0.4) { S.fam.roy = Math.min(100, S.fam.roy + 3); if (a.off) a.merit += 6; extra = ' 주군이 친히 답가를 내렸다.'; }
    if (!a.off && officeOpen(S) && rnd(S) < 0.12 + q / 120) {
      const ch = officeChoices(S, a).filter(o => !o.top).sort((x, y) => y.r0 - x.r0);
      if (ch.length) { appoint(S, a, ch[0]); extra += ` 그 자리에서 ${offName(S, ch[0])}에 특별히 제수되었다.`; }
    }
    logMsg(S, 'off', `${fullName(S, a)}의 와카가 주군의 마음을 움직이다(총애 +${g}).${extra}`);
    poetCheck(S, a);
    return `와카가 주군의 마음을 움직였다(총애 +${g}).${extra}`;
  }
  if (kt === '천하포무' && rnd(S) < 0.35) {
    if (a.off) dismiss(S, a, '와카가 주군의 비위를 거스름', 12); else { a.ex = S.t + 12; if (!a.tr.includes('yubae')) a.tr.push('yubae'); }
    return '와카의 한 구절이 주군의 노여움을 샀다.';
  }
  a.fav = Math.max(0, (a.fav || 0) - 2);
  poetCheck(S, a);
  return `와카가 주군의 눈에 들지 못했다(가능성 ${Math.round(p * 100)}%).`;
}
function jinsang(S) {
  if (!monarchy(S)) return '섬길 주군이 없습니다(낭인)';
  if (!coolOk(S, 'jin')) return '헌상은 1년에 한 번';
  if (S.est.rice < 80) return '곳간이 모자랍니다(80석)';
  S.est.rice -= 80; setCool(S, 'jin', 12);
  const d = Math.round(6 * (1 - S.fam.roy / 110) * 10) / 10;
  S.fam.roy = Math.min(100, S.fam.roy + d);
  logMsg(S, 'clan', `지역 특산물을 주군께 헌상하다(주군가 호감 +${d}).`);
  return `헌상했다(주군가 호감 +${d}).`;
}

/* ── 와카·렌가 ── 시재 = 교양·처세·시인 특성. 주고받을수록 정이 쌓여 벗(40)·지기(75)가 된다 */
function poetCheck(S, a) {
  if (!a.tr.includes('siin') && (a.px || 0) >= 8) { a.tr.push('siin'); logMsg(S, 'fam', `${jo(fullName(S, a), '이', '가')} 가인(歌人)으로 이름을 얻다.`); }
  if (!a.tr.includes('munjang') && (a.px || 0) >= 25 && statOf(S, a, 'hak') >= 14) { a.tr.push('munjang'); S.fam.pres += 3; logMsg(S, 'fam', `${jo(fullName(S, a), '이', '가')} 당대의 이름난 가인·렌가시로 꼽히다(명망 +3).`); }
}
function poemNpc(S, a, nid) {
  const b = actorBlock(S, a); if (b) return b;
  const n = S.chars[nid]; if (!isNpc(n) || !isAlive(n)) return '상대가 없습니다';
  if (!coolOk(S, 'p' + a.id + n.id)) return '석 달 안에 이미 와카를 주고받았습니다';
  setCool(S, 'p' + a.id + n.id, 3);
  const q = poemQ(S, a), tq = statOf(S, n, 'hak') * 0.6 + ri(S, 4, 8);
  let d;
  if (q < tq - 5) d = -ri(S, 2, 5);
  else d = 3 + (q - tq) * 0.8 + compat(a, n) * 0.5 + (a.tr.includes('sagyo') ? 3 : 0) + (a.tr.includes('naeseong') ? -1 : 0) + (a.tr.includes('sinui') ? 1 : 0) + ri(S, -2, 2);
  d = Math.round(d * 10) / 10;
  const before = relOf(a, n), v = relAdd(a, n, d);
  clanAdd(S, n.clan, d * 0.3);
  a.px = (a.px || 0) + 1 + (q >= 16 ? 1 : 0);
  poetCheck(S, a);
  const C = clanOf(n);
  let msg = d < 0 ? `${fullName(S, n)}(${C.n})이 노래가 졸렬하다며 웃었다(정 ${d}).` : `${fullName(S, n)}(${C.n})과 와카를 주고받았다(정 +${d} → ${Math.round(v)}).`;
  if (before < 40 && v >= 40) { msg += ' 벗이 되었다.'; logMsg(S, 'clan', `${jo(fullName(S, a), '이', '가')} ${C.n} ${fullName(S, n)}과 와카로 벗을 맺다.`); }
  else if (before < 75 && v >= 75) { msg += ' 지기(知己)가 되었다.'; logMsg(S, 'clan', `${jo(fullName(S, a), '과', '와')} ${fullName(S, n)}이 서로를 알아주는 지기가 되다.`); }
  return msg;
}
function sihoe(S, a) {
  const b = actorBlock(S, a); if (b) return b;
  if (!coolOk(S, 'sh' + a.id)) return '렌가회는 반년에 한 번';
  if (S.est.rice < 40) return '곳간이 모자랍니다(40석)';
  S.est.rice -= 40; setCool(S, 'sh' + a.id, 6);
  const q = poemQ(S, a);
  const guests = npcList(S).filter(n => (S.fam.rel[n.clan] || 0) > -20).sort((x, y) => relOf(a, y) - relOf(a, x) + (y.rank - x.rank) * 0.5).slice(0, 5);
  guests.forEach(n => { relAdd(a, n, 3 + q / 5 + compat(a, n) * 0.3); clanAdd(S, n.clan, 2); });
  S.fam.pres += 1; a.px = (a.px || 0) + 2; poetCheck(S, a);
  logMsg(S, 'clan', `${jo(fullName(S, a), '이', '가')} 렌가회를 열다 — ${guests.map(n => fullName(S, n)).join(', ')}.`);
  return `렌가회를 열었다: ${guests.map(n => fullName(S, n)).join(', ')} (명망 +1)`;
}

/* ── 유곽 ── 유녀에게 노래·선물을 주고 정(0~100)을 쌓는다. 정 50이면 정인, 60 이상이면 몸값을 치러 측실로 들일 수 있다.
   유곽(유녀 거리)은 1589년 교토 니조 야나기마치에 처음 공인되었다고 전한다. 그 전은 항구·역참의 유녀옥 */
const giTowns = () => GIBANG.map(ridByName).filter(Boolean);
const gibangN = S => yearF(S) >= 1589 ? '유곽' : '유녀옥';
function newGisaeng(S, r) {
  const g = newChar(S, {sex: 'f', b: S.t - 12 * ri(S, 15, 22) - ri(S, 0, 11), sur: '', n: pick(S, GI_NAMES), fam: 'gi', gi: 1, loc: r});
  g.gn.yong = clamp(g.gn.yong + 0.9, -3.2, 3.2); syncGenes(g);
  g.si = ri(S, 5, 16); g.ga = ri(S, 5, 16); g.af = {};
  return g;
}
function giRoster(S, r) {
  let L = (S.soc.gi[r] || []).map(i => S.chars[i]).filter(g => g && isAlive(g) && g.fam === 'gi');
  L.filter(g => ageOf(S, g) > 30).forEach(g => { g.fam = 'gix'; if (!Object.values(g.af || {}).some(v => v >= 50) && !g.kids.length) delete S.chars[g.id]; });
  L = L.filter(g => ageOf(S, g) <= 30);
  while (L.length < 3) L.push(newGisaeng(S, r));
  S.soc.gi[r] = L.map(g => g.id);
  return L;
}
const affOf = (g, a) => (g.af && g.af[a.id]) || 0;
function giAff(g, a, d) { g.af = g.af || {}; g.af[a.id] = clamp((g.af[a.id] || 0) + d, 0, 100); return g.af[a.id]; }
const giDist = (S, a, g) => { const r0 = a.post && a.off ? a.post : a.loc || S.fam.seat; return DG[r0] && DG[g.loc] ? Math.hypot(DG[r0].lx - DG[g.loc].lx, DG[r0].ly - DG[g.loc].ly) : 0; };
const giVisitCost = (S, a, g) => Math.round(6 + Math.max(0, gTier(g, 'yong')) * 3 + g.ga / 3 + Math.min(25, giDist(S, a, g) / 40));
const giGiftCost = g => 20 + Math.max(0, gTier(g, 'yong')) * 10;
const giTakeCost = g => 150 + Math.max(0, gTier(g, 'yong')) * 60 + g.si * 4;
function giMul(a) { return (a.tr.includes('hosaek') ? 1.3 : 1) * (a.tr.includes('jeolje') ? 0.5 : 1) * (a.tr.includes('pungnyu') ? 1.15 : 1); }
function giCheck(S, a, g, before) {
  const v = affOf(g, a);
  if (before < 50 && v >= 50) { logMsg(S, 'fam', `${jo(fullName(S, a), '과', '와')} ${regionName(g.loc)} 유녀 ${jo(g.n, '이', '가')} 정을 나누는 사이가 되다.`); return ' 정인이 되었다.'; }
  return '';
}
function rakeCheck(S, a) {
  if (!a.tr.includes('pungnyu') && (a.gv || 0) >= 8 && (a.gp || 0) >= 4) { a.tr.push('pungnyu'); logMsg(S, 'fam', `${jo(fullName(S, a), '이', '가')} 풍류객으로 알려지다.`); }
  if (!a.tr.includes('nanbong') && (a.gv || 0) >= (a.tr.includes('hosaek') ? 10 : 14)) { a.tr.push('nanbong'); S.fam.pres = Math.max(0, S.fam.pres - 2); logMsg(S, 'warn', `${fullName(S, a)}의 잦은 유곽 출입이 소문나다(난봉, 명망 −2).`); }
}
function giFind(S, id) { const g = S.chars[id]; return g && g.gi && g.fam === 'gi' && isAlive(g) ? g : null; }
function giVisit(S, a, id) {
  const b = actorBlock(S, a, 1); if (b) return b;
  const g = giFind(S, id); if (!g) return '유녀가 없습니다';
  const cost = giVisitCost(S, a, g); if (S.est.rice < cost) return `곳간이 모자랍니다(${cost}석)`;
  S.est.rice -= cost;
  const before = affOf(g, a);
  giAff(g, a, (3 + gTier(a, 'yong') * 1.5 + statOf(S, a, 'cheo') / 5 + (g.ga >= 12 ? 1 : 0)) * giMul(a));
  g.lv = g.lv || {}; g.lv[a.id] = S.t;
  a.gv = (a.gv || 0) + 1; rakeCheck(S, a);
  return `${gibangN(S)}에서 ${g.n}의 노래와 춤을 즐겼다(정 ${Math.round(affOf(g, a))}).` + giCheck(S, a, g, before);
}
function giPoem(S, a, id) {
  const b = actorBlock(S, a, 1); if (b) return b;
  const g = giFind(S, id); if (!g) return '유녀가 없습니다';
  if (!coolOk(S, 'gp' + a.id + g.id)) return '이달에 이미 노래를 지어 주었습니다';
  setCool(S, 'gp' + a.id + g.id, 1);
  const q = poemQ(S, a), before = affOf(g, a);
  const d = (4 + (q - g.si * 0.8 - 4) * 0.8) * giMul(a);
  giAff(g, a, d); g.lv = g.lv || {}; g.lv[a.id] = S.t;
  a.gp = (a.gp || 0) + 1; a.px = (a.px || 0) + 1; poetCheck(S, a); rakeCheck(S, a);
  if (q >= 18 && g.si >= 13 && rnd(S) < 0.3) { a.pres += 1; logMsg(S, 'fam', `${fullName(S, a)}이 ${g.n}에게 지어 준 노래가 세간에 퍼지다.`); }
  return (d < 0 ? `${jo(g.n, '이', '가')} 노래를 시큰둥하게 받았다` : `${jo(g.n, '이', '가')} 노래를 받고 기뻐했다`) + `(정 ${Math.round(affOf(g, a))}).` + giCheck(S, a, g, before);
}
function giGift(S, a, id) {
  const b = actorBlock(S, a, 1); if (b) return b;
  const g = giFind(S, id); if (!g) return '유녀가 없습니다';
  const cost = giGiftCost(g); if (S.est.rice < cost) return `곳간이 모자랍니다(${cost}석)`;
  S.est.rice -= cost;
  const before = affOf(g, a);
  giAff(g, a, (8 + (g.tr.includes('tam') ? 5 : 0) - (g.tr.includes('cheong') ? 4 : 0)) * (a.tr.includes('jeolje') ? 0.7 : 1));
  g.lv = g.lv || {}; g.lv[a.id] = S.t;
  return `${g.n}에게 비단 고소데와 머리 장식을 보냈다(정 ${Math.round(affOf(g, a))}).` + giCheck(S, a, g, before);
}
function giTake(S, a, id) {
  const b = actorBlock(S, a, 1); if (b) return b;
  const g = giFind(S, id); if (!g) return '유녀가 없습니다';
  if (affOf(g, a) < 60) return '정이 60 이상이어야 따라옵니다';
  if ((a.cheops || []).filter(i => isAlive(S.chars[i])).length >= 2) return '이미 측실이 둘입니다';
  const cost = giTakeCost(g); if (S.est.rice < cost) return `몸값이 모자랍니다(${cost}석)`;
  S.est.rice -= cost;
  S.soc.gi[g.loc] = (S.soc.gi[g.loc] || []).filter(i => i !== g.id);
  g.fam = 'p'; g.cheop = a.id; g.loc = a.loc || S.fam.seat; (a.cheops = a.cheops || []).push(g.id);
  S.fam.pres = Math.max(0, S.fam.pres - 1);
  logMsg(S, 'fam', `${jo(fullName(S, a), '이', '가')} 유녀 ${jo(g.n, '을', '를')} 몸값을 치러 측실로 들이다(${fmtRice(S, cost)}).`);
  return `${g.n}의 몸값을 치러 측실로 들였다.`;
}
function addSeoeol(S, mo, fa) {
  const k = bornChild(S, mo, fa);
  k.seoeol = 1; k.tr.push('seo'); k.loc = fa.loc || S.fam.seat;
  if (k.sex === 'm') k.edu = {k: 'hak', t: 0, xp: 0};
  return k;
}
function giMonth(S) {
  const m = monthOf(S.t);
  Object.keys(S.soc.gi).forEach(r => {
    (S.soc.gi[r] || []).forEach(id => {
      const g = S.chars[id]; if (!g || !g.af) return;
      Object.keys(g.af).forEach(aid => {
        const a = S.chars[aid];
        if (!isAlive(a) || a.fam !== 'p') { delete g.af[aid]; return; }
        const last = g.lv && g.lv[aid] || -99;
        if (S.t - last > 3) g.af[aid] = Math.max(0, g.af[aid] - 0.8);
        if (g.af[aid] >= 50 && S.t - last <= 4 && !g.preg && rnd(S) < 0.012 * fertMul(g, a)) { g.preg = 1; S.queue.push({k: 'soc', e: 'giKid', g: g.id, a: a.id}); }
      });
      // 다른 사내가 몸값을 치러 데려가기도 한다
      if (m === 6 && Object.values(g.af).some(v => v >= 40) && rnd(S) < 0.08) {
        Object.entries(g.af).forEach(([aid, v]) => { const a = S.chars[aid]; if (a && v >= 60 && !a.tr.includes('sangsa')) { a.tr.push('sangsa'); logMsg(S, 'fam', `${fullName(S, a)}의 정인 ${jo(g.n, '이', '가')} 다른 이에게 몸값이 치러져 떠났다. 상사병을 얻다.`); } });
        g.fam = 'gix'; S.soc.gi[r] = S.soc.gi[r].filter(i => i !== g.id);
        if (!g.kids.length) delete S.chars[g.id];
      }
    });
  });
  // 측실의 출산(서자·서녀)
  famChars(S).filter(c => c.cheop).forEach(w => {
    const h = S.chars[w.cheop]; if (!isAlive(h) || ageOf(S, w) > 40) return;
    if (rnd(S) < 0.2 / 12 * fertMul(w, h)) { const k = addSeoeol(S, w, h); logMsg(S, 'fam', `측실 ${jo(w.n, '이', '가')} ${fullName(S, h)}의 ${k.sex === 'm' ? '서자' : '서녀'} ${jo(k.n, '을', '를')} 낳다.`); }
  });
}

/* ── 본가 이전 ── 본가를 다른 지역으로 옮긴다. 본관(가문이 일어난 곳)은 그대로다 */
function seatMoveCost(S, r) { return Math.round(200 + (typeof distSeat === 'function' ? distSeat(S, r) : 0) * 1.5 + landPrice(S, r) * 25 + (r === CAPITAL ? 500 : 0) + (S.est.sadang ? 80 : 0)); }
function seatMoveBlock(S, r) {
  if (!DG[r]) return '지역을 고르세요';
  if (r === S.fam.seat) return '이미 본가가 있는 지역입니다';
  if (S.fam.moveT && S.t - S.fam.moveT < 12 * 15) return `본가는 15년에 한 번 옮길 수 있습니다(${yearOf(S.fam.moveT) + 15}년부터)`;
  const c = seatMoveCost(S, r); if (S.est.rice < c) return `곳간이 모자랍니다(${fmtRice(S, c)})`;
  return '';
}
function moveSeat(S, r) {
  const b = seatMoveBlock(S, r); if (b) return b;
  const old = S.fam.seat, c = seatMoveCost(S, r);
  S.est.rice -= c; S.fam.seat = r; S.fam.moveT = S.t;
  famChars(S).forEach(x => { if (!x.loc || x.loc === old) x.loc = r; });
  let d = 0;
  if (r === CAPITAL) d += 2;
  if (old === S.fam.bonSeat) d -= 3; // 대대로 살던 본향을 떠남
  if (r === S.fam.bonSeat) d += 2;
  S.fam.pres = Math.max(0, S.fam.pres + d);
  logMsg(S, 'clan', `본가를 ${regionName(old)}에서 ${jo(regionName(r), '으로', '로')} 옮기다(${fmtRice(S, c)}${d ? `, 명망 ${d > 0 ? '+' : ''}${d}` : ''})${S.est.sadang ? ' — 위패도 함께 모셔 갔다' : ''}.`);
  return '';
}
function seatFx(S, r) {
  const z = doOf(r), y = yearF(S), o = [];
  const L = lordOfRegion(r, y);
  if (r === CAPITAL) o.push(['교토', '공가·문화의 중심. 명망 +2, 살림비 식구당 4석/년 더']);
  if (playerFacOk(S) && r === facSeat(S, S.fam.fac)) o.push(['주군의 성하', '천거 +5%p']);
  else if (playerFacOk(S) && L === S.fam.fac) o.push(['주군 영지 안', '천거 +2.5%p']);
  else if (playerFacOk(S)) o.push(['주군 영지 밖', '천거 −3%p']);
  if (z === 'ki') o.push(['기나이', '상업·문화가 앞선 땅']);
  return o;
}

/* ── 출사 보정 ── 주군가 호감·본가 위치·벗·동맹 가문·특성 */
function socSeekBonus(S, c) {
  let p = 0;
  if (monarchy(S)) p += S.fam.roy * 0.0012;
  const z = doOf(S.fam.seat);
  if (playerFacOk(S)) { const L = lordOfRegion(S.fam.seat, yearF(S)); if (S.fam.seat === facSeat(S, S.fam.fac)) p += 0.05; else if (L === S.fam.fac) p += 0.025; else p -= 0.03; }
  let fr = 0; npcList(S).forEach(n => { if (relOf(c, n) >= 40 && n.rank >= 14) fr += n.rank >= 16 ? 0.035 : 0.02; });
  p += Math.min(0.08, fr);
  let al = 0; CLANS.forEach(C => { if ((S.fam.rel[C.id] || 0) >= 30 && facPow(S, clanFacAt(C, yearF(S))) >= 60) al += S.clans[C.id].pw / 100 * 0.03; });
  p += Math.min(0.06, al);
  if (c.tr.includes('yasim')) p += 0.03; if (c.tr.includes('anbun')) p -= 0.02;
  if (c.tr.includes('nanbong')) p -= 0.04; if (c.tr.includes('munjang')) p += 0.03;
  return p;
}
const _seekChance0 = seekChance;
seekChance = function (S, c) { const p = _seekChance0(S, c); return p <= 0 ? p : clamp(p + socSeekBonus(S, c), 0, 0.85); };

/* ── 혼처: 상대 인물(특성·용모·지력)이 보인다 ── */
function candOf(S, c, id) {
  const key = c.id + ':' + id, K = S.soc.cand[key];
  if (K && S.t - K.t < 12) return K;
  const sex = c.sex === 'm' ? 'f' : 'm';
  const tmp = {tr: [], gn: null, sex};
  genesInit(S, tmp, true);
  const t1 = pick(S, PERSONALITY); let t2 = pick(S, PERSONALITY); while (t2 === t1 || TRAITS[t1].opp === t2) t2 = pick(S, PERSONALITY);
  const pw = S.clans[id] ? S.clans[id].pw : 30, bo = Math.round(pw / 30);
  const st = {hak: ri(S, 4, 11) + bo, jeong: ri(S, 4, 11), mu: ri(S, 2, 8), cheo: ri(S, 4, 11) + bo, mo: ri(S, 3, 10)};
  return (S.soc.cand[key] = {t: S.t, sex, n: genName(S, sex), gn: tmp.gn, tr: tmp.tr.concat([t1, t2]), st});
}
function candLine(S, m) {
  const K = m.cand; if (!K) return '';
  const g = GENE_K.map(k => { const t = tierOf(K.gn[k]); return t ? trName({sex: K.sex}, GENE[k].ids[t]) : ''; }).filter(Boolean);
  const sum = STAT_K.reduce((a, k) => a + K.st[k], 0);
  return `${K.n} · 능력 합 ${sum} · ${K.tr.filter(t => !GENE_K.some(k => Object.values(GENE[k].ids).includes(t))).map(t => TRAITS[t] ? TRAITS[t].n : t).concat(g).join('·')}`;
}
const _matchList0 = matchList;
matchList = function (S, c) {
  const L = _matchList0(S, c);
  L.forEach(m => {
    m.cand = candOf(S, c, m.id);
    m.p = clamp(m.p + (S.fam.rel[m.id] || 0) / 250 + gTier(c, 'yong') * 0.03 - (c.tr.includes('nanbong') ? 0.1 : 0) - (c.seoeol ? 0.2 : 0), 0.02, 0.97);
    m.rel = S.fam.rel[m.id] || 0;
  });
  return L;
};
const _marry0 = marry;
marry = function (S, c, clanId, force) {
  const K = S.soc.cand[c.id + ':' + clanId];
  const e = _marry0(S, c, clanId, force);
  if (!e) {
    const sp = S.chars[c.sp];
    if (sp && K) { sp.gn = Object.assign({}, K.gn); sp.st = Object.assign({}, K.st); sp.tr = K.tr.slice(); sp.n = K.n; syncGenes(sp); }
    delete S.soc.cand[c.id + ':' + clanId];
    S.fam.ties[clanId] = (S.fam.ties[clanId] || 0) + 1;
  }
  return e;
};

/* ── 사건 ── */
function socMonthEvents(S) {
  if (S.queue.length) return;
  const y = yearF(S), r = rnd(S);
  // 어전 렌가: 주군의 성하에 있는 가신을 주군이 렌가 모임에 부른다
  if (r < 0.025 && monarchy(S)) {
    const c = famChars(S).filter(x => x.off && playerFacOk(S) && x.post === facSeat(S, S.fam.fac)).sort((a, b) => poemQ(S, b, true) - poemQ(S, a, true))[0];
    if (c) { S.queue.push({k: 'soc', e: 'eungje', c: c.id}); return; }
  }
  // 벗의 천거
  if (r >= 0.025 && r < 0.045 && officeOpen(S)) {
    for (const a of famChars(S).filter(x => x.sex === 'm' && ageOf(S, x) >= 18 && !x.off && !(x.ex && S.t < x.ex) && !(x.mourn && S.t < x.mourn) && officeChoices(S, x).length)) {
      const n = npcList(S).find(n => relOf(a, n) >= 40 && n.rank >= 14);
      if (n) { S.queue.push({k: 'soc', e: 'cheon', c: a.id, n: n.id}); return; }
    }
  }
  // 원수 가문의 공격
  if (r >= 0.045 && r < 0.065) {
    const C = CLANS.filter(C => (S.fam.rel[C.id] || 0) <= -35).sort((a, b) => S.fam.rel[a.id] - S.fam.rel[b.id])[0];
    if (C) { S.queue.push({k: 'soc', e: 'feud', id: C.id}); return; }
  }
  // 처첩 갈등
  if (r >= 0.065 && r < 0.072) {
    const h = famChars(S).find(x => (x.cheops || []).some(i => isAlive(S.chars[i]) && S.chars[i].fam === 'p') && x.sp && isAlive(S.chars[x.sp]));
    if (h) { S.queue.push({k: 'soc', e: 'cheop', c: h.id}); return; }
  }
  // 주군가 혼담: 정권이 바뀐 뒤, 또는 드물게
  if (monarchy(S) && ((S.soc.gantaekT && S.t >= S.soc.gantaekT) || r > 0.995) && (!S.fam.oecheok || S.t - S.fam.oecheok > 12 * 40)) {
    S.soc.gantaekT = 0;
    const d = famChars(S).find(x => x.sex === 'f' && !x.sp && !x.cheop && !x.seoeol && x.fa && ageOf(S, x) >= 10 && ageOf(S, x) <= 16);
    const s = famChars(S).find(x => x.sex === 'm' && !x.sp && !x.seoeol && x.id !== S.fam.head && ageOf(S, x) >= 10 && ageOf(S, x) <= 15 && !(heirOf(S) && heirOf(S).id === x.id));
    if (d && S.fam.pres >= 20) S.queue.push({k: 'soc', e: 'gantaek', c: d.id});
    else if (s && S.fam.pres >= 20) S.queue.push({k: 'soc', e: 'buma', c: s.id});
  }
}
function gantaekP(S, c) { return clamp(0.04 + S.fam.pres / 300 + S.fam.roy / 250 + gTier(c, 'yong') * 0.07 + (playerFacOk(S) && facPow(S, S.fam.fac) >= 60 ? 0.08 : 0), 0.02, 0.6); }
function socView(S, q) {
  const c = S.chars[q.c];
  if (q.e === 'giKid') {
    const g = S.chars[q.g], a = S.chars[q.a];
    if (g) g.preg = 0;
    if (!g || !isAlive(a) || a.fam !== 'p') return null;
    return {title: `${gibangN(S)}에서 온 기별`, text: `${regionName(g.loc)}의 유녀 ${jo(g.n, '이', '가')} ${fullName(S, a)}의 아이를 낳았다. 유녀의 아이는 대개 유곽에서 자라지만, 아비가 거두면 측실 소생으로 집안에서 기를 수 있다.`, choices: [
      {t: '거두어 집안에서 기른다', d: '서자·서녀로 기른다. 명망 −1', fn: () => { const k = addSeoeol(S, g, a); S.fam.pres = Math.max(0, S.fam.pres - 1); logMsg(S, 'fam', `${jo(fullName(S, a), '이', '가')} 유녀 ${g.n}이 낳은 ${k.sex === 'm' ? '아들' : '딸'} ${jo(k.n, '을', '를')} 거두다(서자녀).`); return `${k.sex === 'm' ? '서자' : '서녀'} ${jo(k.n, '을', '를')} 거두었다.`; }},
      {t: '모른 체한다', d: '정 −25', fn: () => { giAff(g, a, -25); return ''; }}]};
  }
  if (q.e === 'eungje') {
    if (!isAlive(c) || !c.off) return null;
    return {title: `어전 렌가 — ${fullName(S, c)}`, text: `주군이 가신들을 불러 렌가 모임을 열었다. ${fullName(S, c)}(${offName(S, OFF[c.off])})도 앞 구에 이어 구를 지어야 한다. 시재(교양·처세·시인)로 판가름 난다.`, choices: [
      {t: '정성껏 짓는다', d: `시재 약 ${Math.round(poemQ(S, c, true))} (15 넘으면 좋다)`, fn: () => { const qq = poemQ(S, c); c.px = (c.px || 0) + 2; poetCheck(S, c); if (qq >= 15) { const g = Math.round(5 + (qq - 15)); c.fav = Math.min(100, (c.fav || 0) + g); c.merit += 4; S.fam.roy = Math.min(100, S.fam.roy + 2); logMsg(S, 'off', `${fullName(S, c)}이 어전 렌가에서 빼어난 구를 이어 칭찬받다.`); return `빼어난 구로 칭찬받았다(총애 +${g}).`; } return '무난했다.'; }},
      {t: '병을 핑계로 사양한다', d: '', fn: () => { c.fav = Math.max(0, (c.fav || 0) - 1); return ''; }}]};
  }
  if (q.e === 'cheon') {
    const n = S.chars[q.n];
    if (!isAlive(c) || !isAlive(n) || c.off) return null;
    const ch = officeChoices(S, c).filter(o => !o.top).sort((x, y) => y.r0 - x.r0);
    if (!ch.length || !officeOpen(S)) return null;
    return {title: '벗의 천거', text: `${clanOf(n).n}의 ${fullName(S, n)}(${rankName(n.rank)})이 벗 ${jo(fullName(S, c), '을', '를')} 주군께 천거했다. ${offName(S, ch[0])} 자리를 맡으라는 기별이 왔다.`, choices: [
      {t: '천거를 받아들인다', d: offName(S, ch[0]) + ' 제수', fn: () => { appoint(S, c, ch[0]); relAdd(c, n, 5); return ''; }},
      {t: '사양한다', d: '명망 +1(겸양)', fn: () => { S.fam.pres += 1; return ''; }}]};
  }
  if (q.e === 'feud') {
    const C = CLANS.find(x => x.id === q.id); if (!C) return null;
    const off = famChars(S).filter(x => x.off);
    return {title: `원수 가문 — ${C.n}`, text: `오랫동안 사이가 나쁜 ${jo(C.n, '이', '가')} ${off.length ? '우리 집안 사람을 주군께 참소했다' : '산림·물길 경계를 두고 다툼을 걸어왔다'}. (관계 ${Math.round(S.fam.rel[C.id])})`, choices: [
      {t: '맞선다', d: '가주의 모략·처세로 판단', fn: () => { const H0 = head(S); if (roll(S, H0, 'mo', 12) || roll(S, H0, 'cheo', 13)) { clanAdd(S, C.id, -5); S.fam.pres += 2; return '모함을 물리쳤다(명망 +2).'; } S.fam.pres = Math.max(0, S.fam.pres - 3); if (off.length) { const v = pick(S, off); v.merit -= 8; if (rnd(S) < 0.25) dismiss(S, v, C.n + '의 참소'); } return '밀렸다(명망 −3).'; }},
      {t: '사과하고 예물을 보낸다(60석)', d: '관계 +20', dis: S.est.rice < 60 ? '곳간이 모자랍니다' : '', fn: () => { S.est.rice -= 60; clanAdd(S, C.id, 20); return ''; }}]};
  }
  if (q.e === 'cheop') {
    if (!isAlive(c)) return null;
    const w = S.chars[c.sp];
    return {title: '처첩의 다툼', text: `${fullName(S, c)}의 정실 ${fullName(S, w)}과 측실 사이에 다툼이 잦다. 집안 법도가 흔들린다는 말이 돈다.`, choices: [
      {t: '정실의 편에서 법도를 세운다', d: '처세로 판단', fn: () => { if (roll(S, c, 'cheo', 11)) return '집안이 조용해졌다.'; S.fam.pres = Math.max(0, S.fam.pres - 1); return '다툼이 이어졌다(명망 −1).'; }},
      {t: '측실을 별채로 내보낸다(30석)', d: '', dis: S.est.rice < 30 ? '곳간이 모자랍니다' : '', fn: () => { S.est.rice -= 30; return ''; }}]};
  }
  if (q.e === 'gantaek' || q.e === 'buma') {
    if (!isAlive(c) || c.sp) return null;
    const p = gantaekP(S, c), R = rulerAt(yearF(S));
    const isD = q.e === 'gantaek', LN = FACTIONS[S.fam.fac] ? FACTIONS[S.fam.fac].n.replace(/\(.*\)/, '') : '주군', role = isD ? `${LN} 가문 적자의 정실` : `${LN} 가문의 사위`;
    return {title: isD ? '주군가의 혼담' : '주군가 사위 간택', text: isD ? `${LN} 가문이 적자(또는 일문)의 정실감을 가신 집안에서 찾는다는 말이 돈다. ${fullName(S, c)}(${ageOf(S, c)}세, ${geneLine(c)})을 천거하겠는가? 뽑히면 주군의 인척이 되어 권세를 얻지만, 정권이 바뀌면 견제받는다.` : `${LN} 가문이 딸(또는 양녀)의 배필을 가신 집안에서 고른다. ${fullName(S, c)}(${ageOf(S, c)}세)이 뽑히면 주군의 사위로 일문 대우를 받는다.`, choices: [
      {t: '혼담에 응한다(' + (isD ? 60 : 40) + '석)', d: `뽑힐 가능성 ${Math.round(p * 100)}%(명망·주군가 호감·용모·주군 세력)`, dis: S.est.rice < (isD ? 60 : 40) ? '곳간이 모자랍니다' : '', fn: () => {
        S.est.rice -= isD ? 60 : 40;
        if (rnd(S) >= p) { S.fam.pres += 1; return '마지막까지 들지는 못했다. 그래도 후보에 오른 것만으로 체면이 섰다(명망 +1).'; }
        if (isD) {
          c.fam = 'royal'; c.marriedOut = 1; c.royal = role; S.fam.oecheok = S.t; S.fam.pres += 15; S.fam.roy = Math.min(100, S.fam.roy + 35);
          famChars(S).forEach(x => { if (x.off) x.fav = Math.min(100, (x.fav || 0) + 15); });
          logMsg(S, 'hist', `${jo(fullName(S, c), '이', '가')} ${jo(role, '으로', '로')} 혼인하다. ${jo(S.fam.n, '이', '가')} 주군의 인척이 되었다.`);
          return `혼담이 성사되었다! 명망 +15, 주군가 호감 +35. 이제 우리 집안은 주군의 인척이다.`;
        }
        const sp = newChar(S, {sex: 'f', b: c.b + ri(S, -12, 12), sur: LN.split(' ')[0], n: pick(S, NAME_F), fam: 'p', royal: 1, loc: c.loc});
        c.sp = sp.id; sp.sp = c.id; c.buma = 1; c.tr.push('buma'); S.fam.pres += 10; S.fam.roy = Math.min(100, S.fam.roy + 25); S.est.rice += 300;
        logMsg(S, 'hist', `${jo(fullName(S, c), '이', '가')} ${LN} 가문의 딸과 혼인해 사위가 되다(지참 영지 하사).`);
        return '주군의 사위가 되었다. 명망 +10, 주군가 호감 +25, 지참 영지의 소출 300석.';
      }},
      {t: isD ? '미리 혼처를 정해 둔다' : '사양한다', d: '', fn: () => ''}]};
  }
  return null;
}
const _evView1 = evView;
evView = function (S, q) { if (q.k === 'soc') return socView(S, q); return _evView1(S, q); };

/* ── 달마다 ── */
function socialMonth(S) {
  if (!S.soc) socInit(S);
  const m = monthOf(S.t);
  clanMonth(S); royalMonth(S); giMonth(S);
  famChars(S).forEach(c => {
    if (c.rl) for (const k in c.rl) { c.rl[k] *= 0.996; if (!S.chars[k]) delete c.rl[k]; }
    if (c.tr.includes('sangsa') && rnd(S) < 0.05) c.tr = c.tr.filter(t => t !== 'sangsa');
    if (c.off && c.tr.includes('nanbong') && rnd(S) < 0.002) dismiss(S, c, '풍기 문란으로 문책');
  });
  if (m === 1) npcYear(S);
  if (m === 12) {
    famChars(S).forEach(c => {
      if (c.tr.includes('nanbong')) { S.fam.pres = Math.max(0, S.fam.pres - 0.5); c.gv = (c.gv || 0) * 0.7; if (c.gv < 2 && rnd(S) < 0.3) c.tr = c.tr.filter(t => t !== 'nanbong'); }
      else c.gv = (c.gv || 0) * 0.85;
      if (c.tr.includes('munjang')) S.fam.pres += 0.4;
      if (c.tr.includes('jeolje') && ageOf(S, c) >= 30) S.fam.pres += 0.1;
    });
    if (S.fam.seat === CAPITAL) S.est.rice -= famChars(S).length * 4; // 도성 물가
    // 옛 후보 정리
    for (const k in S.soc.cand) if (S.t - S.soc.cand[k].t >= 12) delete S.soc.cand[k];
  }
  socMonthEvents(S);
}

/* ── 화면 행동 ── 모두 글을 돌려준다(오류든 결과든 알림으로 보여 준다) */
function socAct(S, a, d) {
  const A = S.chars[UI.sa] || head(S);
  switch (a) {
    case 'sa': UI.sa = d.v; return '';
    case 'gtown': UI.gtown = d.v; return '';
    case 'poemN': return poemNpc(S, A, d.v);
    case 'heonsi': return heonsi(S, A);
    case 'jinsang': return jinsang(S);
    case 'sihoe': return sihoe(S, A);
    case 'gVisit': return giVisit(S, A, d.v);
    case 'gPoem': return giPoem(S, A, d.v);
    case 'gGift': return giGift(S, A, d.v);
    case 'gTake': return giTake(S, A, d.v);
    case 'cGift': return clanGift(S, d.v);
    case 'cMend': return clanMend(S, d.v);
    case 'moveSeat': { const e = moveSeat(S, d.v || UI.region); return e || '본가를 옮겼다'; }
    case 'npcSort': UI.npcSort = d.v; return '';
  }
  return null;
}
