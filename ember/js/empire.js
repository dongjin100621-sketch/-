/* 변경의 불씨 — 대제국: 행성에서 가장 큰 세력. 황제 아래 공작·후작·백작 가문이 영지를 나눠 다스린다.
   S.empire = { v, houses: [{ id, rank: emperor|duke|marquis|count, name, lord, seat, att, fallen }], liege }
   - 제국 정착지 14~18곳(다른 세력의 서너 배), 황도 1·공작령 2·후작령 3·나머지 백작령, 가문마다 영주와 태도(att)
   - 우리 마을은 가장 가까운 가문을 주군으로 섬긴다. 가문 태도는 교역 값·사건에 영향.
   - 사건: 봉신 분쟁(편들기), 마상 시합(검사 출전), 황제의 징세, 공작가의 연회(작위 정착민) */
(function () {
'use strict';
const G = globalThis.G;
const first = n => String(n || '').split(' ')[0];
const PL = () => G.genPlanet(G.S.planet.seed, G.S.planet.n, G.S.planet);

G.RANKS = {
  emperor: { name: '황제', seat: '황도', def: 1500, n: 0 },
  duke: { name: '공작', seat: '공작령', def: 1050, n: 1 },
  marquis: { name: '후작', seat: '후작령', def: 820, n: 2 },
  count: { name: '백작', seat: '백작령', def: 620, n: 3 },
};
const HOUSES = ['로웬', '발테르', '에스카르', '모르반', '시글린', '아델하르트', '케슬', '오렐', '하르덴', '라이너', '베르크', '그라우', '실바렌', '토르발', '이스펠', '노르딘', '카르셀', '벨모어', '도른', '아이젠'];
const GIVEN = ['알브레히트', '지크문트', '레오폴트', '이졸데', '마르그리트', '오토', '브룬힐트', '하인리히', '루트비히', '엘레오노르', '콘라트', '기젤라', '프리드리히', '아말리아', '디트마어', '헤드비히', '발두인', '로자문데'];
const CAPITAL = ['솔라리온', '아우렐', '세렌하임', '발하르트'];
const ORD = ['', '1세', '2세', '3세', '4세', '5세', '6세', '7세'];
G.empire = () => G.S.empire || null;
G.house = id => { const E = G.empire(); return E ? E.houses.find(h => h.id === id) || null : null; };
G.houseOf = s => s && s.house ? G.house(s.house) : null;
G.liege = () => { const E = G.empire(); return E && E.liege ? G.house(E.liege) : null; };
G.houseTitle = h => h.rank === 'emperor' ? `황제 ${h.lord}` : `${h.lord} ${G.RANKS[h.rank].name}`;
G.houseRel = h => h.att <= -25 ? '적의' : h.att < 10 ? '냉담' : h.att < 40 ? '우호' : '두터운 신뢰';

/* ───────────── 제국 세우기(새 게임·옛 저장) ───────────── */
G.buildEmpire = function (S) {
  const K = (S.facs || []).find(f => f.type === 'kingdom');
  if (!K || !S.planet || S.planet.site == null) { S.empire = { v: 1, houses: [], liege: null }; return; }
  const pl = PL(), rng = G.mkRng(((S.seed || 1) ^ 0x51ed27) >>> 0);
  const mine = S.setl.filter(s => s.f === K.id);
  if (!mine.length) { S.empire = { v: 1, houses: [], liege: null }; return; }
  const center = mine[0].t, want = 14 + Math.floor(rng() * 5);
  const land = []; for (let i = 0; i < pl.n; i++) { const b = G.tileBiome(pl, i); if (!G.BIOMES[b].ocean && b !== 'icesheet') land.push(i); }
  const used = S.setl.map(s => s.t).concat([S.planet.site]);
  for (let k = 0; k < 6000 && mine.length < want; k++) {
    const t = land[Math.floor(rng() * land.length)];
    const rad = 0.75 + mine.length * 0.04;
    if (G.angDist(pl, t, center) > rad) continue;
    if (G.angDist(pl, t, S.planet.site) < pl.spacing * 2.5) continue;
    if (used.some(u => u === t || G.angDist(pl, t, u) < pl.spacing * 1.6)) continue;
    used.push(t); const s = { t, f: K.id, name: '' }; S.setl.push(s); mine.push(s);
  }
  mine.sort((a, b) => G.angDist(pl, a.t, center) - G.angDist(pl, b.t, center));
  const hn = HOUSES.slice(); for (let i = hn.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [hn[i], hn[j]] = [hn[j], hn[i]]; }
  const houses = [];
  mine.forEach((s, k) => {
    const rank = k === 0 ? 'emperor' : k <= 2 ? 'duke' : k <= 5 ? 'marquis' : 'count';
    const fam = hn[k % hn.length], given = GIVEN[Math.floor(rng() * GIVEN.length)];
    const h = { id: 'h' + (k + 1), rank, fam, name: rank === 'emperor' ? `${fam} 황가` : `${fam} 가문`, lord: rank === 'emperor' ? `${given} ${ORD[1 + Math.floor(rng() * 6)]}` : `${given} 폰 ${fam}`, seat: s.t, att: Math.round(-5 + rng() * 30), fallen: false };
    houses.push(h); s.house = h.id;
    s.name = rank === 'emperor' ? `황도 ${CAPITAL[Math.floor(rng() * CAPITAL.length)]}` : `${fam} ${G.RANKS[rank].seat}`;
  });
  // 주군: 우리 마을에서 가장 가까운 봉신 가문(황가가 아닌)
  let liege = null, bd = 1e9;
  for (const h of houses) { if (h.rank === 'emperor') continue; const d = G.angDist(pl, h.seat, S.planet.site); if (d < bd) { bd = d; liege = h; } }
  if (liege) liege.att = Math.max(liege.att, 15);
  S.empire = { v: 1, houses, liege: liege ? liege.id : null, emperor: houses[0] ? houses[0].id : null };
  K.name = K.name.includes('제국') ? K.name : K.name.replace('왕국', '제국');
};
const _ng = G.newGame;
G.newGame = function (opt) {
  const S = _ng.apply(this, arguments);
  try { G.buildEmpire(G.S); } catch (e) { G.S.empire = { v: 1, houses: [], liege: null }; }
  const E = G.S.empire, L = G.liege(), K = G.kingdom();
  if (K && L) G.letter({ title: '제국의 변경', kind: 'info', text: `이 땅은 ${K.name}의 가장 먼 변경입니다. 황제 ${G.house(E.emperor).lord} 아래 공작 ${E.houses.filter(h => h.rank === 'duke').length}·후작 ${E.houses.filter(h => h.rank === 'marquis').length}·백작 ${E.houses.filter(h => h.rank === 'count').length} 가문이 영지를 나눠 다스립니다.\n가장 가까운 ${G.houseTitle(L)}(${G.RANKS[L.rank].name}령)이 이 마을의 주군입니다.\n\n♛ 제국 창에서 가문들의 태도와 작위를 볼 수 있습니다.` });
  return S;
};
const _mig = G.migrate;
G.migrate = function (S) {
  const r = _mig.apply(this, arguments);
  const T = G.S || S;
  if (T && T.facs && !T.empire) { try { G.buildEmpire(T); } catch (e) { T.empire = { v: 1, houses: [], liege: null }; } }
  return r;
};

/* ───────────── 정착지: 수비·교역 ───────────── */
const _si = G.setlInfo;
G.setlInfo = function (s) {
  const I = _si.apply(this, arguments), h = G.houseOf(s);
  if (h) I.def = Math.round(G.RANKS[h.rank].def * (1 + G.day() / 80) * (I.dmg ? 0.7 : 1));
  return I;
};
const _cp = G.carPrice;
G.carPrice = function (car, k, buy) {
  const v = _cp.apply(this, arguments), s = G.carHere(car), h = G.houseOf(s);
  if (!h) return v;
  const a = G.clamp(h.att, -40, 60) / 400;
  return buy ? v * (1 - a) : v * (1 + a);
};
const _att = G.carAttack;
G.carAttack = function (car) {
  const s = G.carHere(car), h = G.houseOf(s);
  const r = _att.apply(this, arguments);
  if (h && !G.S.setl.includes(s)) {
    h.fallen = true; h.att = -100;
    for (const o of G.empire().houses) if (o !== h && !o.fallen) o.att -= o.rank === 'emperor' ? 30 : 12;
    G.letter({ title: '가문의 몰락', kind: 'danger', danger: true, text: `${G.houseTitle(h)}의 ${G.RANKS[h.rank].seat}이(가) 무너졌습니다. ${h.rank === 'emperor' ? '황도가 불탔다는 소식에 온 제국이 들끓습니다.' : '제국의 가문들이 우리를 경계합니다.'}` });
  }
  return r;
};
G.houseAtt = function (id, d, why) {
  const h = G.house(id); if (!h || h.fallen) return;
  h.att = G.clamp(h.att + d, -100, 100);
  if (why && d) G.msg(`${G.houseTitle(h)}의 태도 ${d > 0 ? '+' : ''}${d} (${why})`, d > 0 ? 'good' : 'warn');
};

/* ───────────── 사건 ───────────── */
Object.assign(G.THOUGHT, {
  tourney_won: { name: '마상 시합 우승', v: 12, dur: 6 },
  tourney_lost: { name: '마상 시합에서 짐', v: -4, dur: 2 },
  banquet: { name: '공작가의 연회', v: 7, dur: 3 },
});
const live = (pred) => { const E = G.empire(); return E ? E.houses.filter(h => !h.fallen && (!pred || pred(h))) : []; };
const ok = () => { const K = G.kingdom(); return !!(K && G.facRel(K) !== 'hostile' && G.empire() && G.empire().houses.length); };
G.EV.feud = function () {
  if (!ok()) return;
  const hs = live(h => h.rank !== 'emperor'); if (hs.length < 2) return;
  const a = G.pick(hs); let b = G.pick(hs); for (let k = 0; k < 8 && b === a; k++) b = G.pick(hs); if (a === b) return;
  const why = G.pick(['국경의 숲을 두고', '혼약이 깨진 일로', '통행세를 두고', '사라진 성물을 두고', '상속권을 두고']);
  G.letter({ title: '봉신 분쟁', kind: 'info', text: `${G.houseTitle(a)}과(와) ${G.houseTitle(b)}이(가) ${why} 다투며, 양쪽 모두 우리 마을의 지지를 청합니다.\n편을 든 가문은 고마워하고, 다른 가문은 등을 돌립니다. 지지를 보내면 천거된 사람이 명예를 조금 얻습니다.`, choices: [{ label: `${a.fam} 가문 편`, act: 'emp_feud', args: { w: a.id, l: b.id } }, { label: `${b.fam} 가문 편`, act: 'emp_feud', args: { w: b.id, l: a.id } }, { label: '중립을 지킨다', act: 'emp_feud', args: { w: null, l: null, a: a.id, b: b.id } }], auto: 2 });
};
G.ACTS.emp_feud = function (o) {
  if (!o.w) { G.houseAtt(o.a, -3, '중립'); G.houseAtt(o.b, -3, '중립'); return; }
  G.houseAtt(o.w, 15, '분쟁에서 편듦'); G.houseAtt(o.l, -15, '분쟁에서 등 돌림');
  const c = G.candidate && G.candidate(); if (c && G.addHonor) G.addHonor(c, 2, '봉신 분쟁의 중재');
};
function champion() {
  const cs = G.colonists().filter(p => !p.down && G.isViolent(p) && !p.mental);
  return cs.sort((a, b) => score(b) - score(a))[0] || null;
}
function score(p) { const s = p.sw || { st: 0, v: 0 }; return s.st * 12 + s.v / 200 + G.lv(p, 'melee') * 2 + G.talOf(p, 'sw') * 2 + (G.swWeaponF(p) >= 1 ? 4 : 0); }
G.EV.tourney = function () {
  if (!ok()) return;
  const host = G.pick(live(h => h.rank !== 'count')); const c = champion(); if (!host || !c) return;
  const prize = G.ri(150, 400);
  G.letter({ title: '마상 시합', kind: 'info', text: `${G.houseTitle(host)}이(가) ${G.RANKS[host.rank].seat}에서 마상 시합을 엽니다. 제국 곳곳의 기사와 검사가 모입니다.\n우리 마을의 대표로 ${c.name}(${G.SW_ST[G.swStage(c)]})을(를) 내보낼까요? 우승 상금 금화 ${prize}, 명예와 가문의 호의. 지면 몸을 조금 다칩니다.`, choices: [{ label: `${first(c.name)} 출전`, act: 'emp_tourney', args: { pid: c.id, h: host.id, prize } }, { label: '사양한다', act: 'nop' }], auto: 1 });
};
G.ACTS.emp_tourney = function (o) {
  const p = G.pawn(o.pid); if (!p || p.dead || p.fac !== 'col') return;
  const me = score(p) + G.rf(0, 25), field = 28 + G.day() * 0.35 + G.rf(0, 25), h = G.house(o.h);
  if (me >= field) {
    G.dropItem(G.nearSpot(G.colonyCenter(), 4), 'gold', o.prize); G.addMem(p, 'tourney_won');
    if (G.addHonor) G.addHonor(p, G.ri(4, 7), '마상 시합 우승'); if (h) G.houseAtt(h.id, 10, null); if (p.sw) G.swGain(p, 80 * G.talMul(G.talOf(p, 'sw')));
    G.letter({ title: '마상 시합 우승', kind: 'good', at: G.ptile(p), text: `${p.name}이(가) ${h ? G.RANKS[h.rank].seat : '시합장'}의 결승에서 상대의 창을 꺾었습니다! 상금 금화 ${o.prize}을(를) 받았습니다.` });
  } else {
    G.hurt(p, G.ri(6, 14), null, { noArmor: true, dtype: 'blunt', part: 'torso' }); G.addMem(p, 'tourney_lost'); if (p.sw) G.swGain(p, 30 * G.talMul(G.talOf(p, 'sw')));
    G.letter({ title: '마상 시합', kind: 'bad', at: G.ptile(p), text: `${p.name}이(가) ${G.ri(2, 4)}회전에서 낙마했습니다. 멍든 몸으로 돌아왔지만, 실전의 경험은 남았습니다.` });
  }
};
G.EV.levy = function () {
  if (!ok()) return;
  const gold = G.colonyStock().gold || 0; if (gold < 60) return;
  const n = Math.round(G.clamp(gold * 0.2, 60, 600) / 10) * 10, L = G.liege(), E = G.empire();
  G.letter({ title: '황제의 징세', kind: 'warn', text: `${G.house(E.emperor) ? '황제 ' + G.house(E.emperor).lord : '황제'}가 북방 원정 비용을 모으며 변경에도 금화 ${n}을(를) 바치라 명했습니다.${L ? `\n주군인 ${G.houseTitle(L)}이(가) 거둬 갑니다.` : ''}\n거절하면 제국과 주군의 눈 밖에 나고, 작위를 받은 이들의 명예가 깎입니다.`, choices: [{ label: `금화 ${n} 바친다`, act: 'emp_levy', args: { n, pay: 1 } }, { label: '거절한다', act: 'emp_levy', args: { n, pay: 0 } }], auto: 0 });
};
G.ACTS.emp_levy = function (o) {
  const K = G.kingdom(), L = G.liege();
  if (o.pay && (G.colonyStock().gold || 0) >= o.n) { G.removeItems('gold', o.n); if (K) G.goodwill(K.id, 4, '징세 납부'); if (L) G.houseAtt(L.id, 6, '징세 납부'); return; }
  if (K) G.goodwill(K.id, -10, '징세 거절'); if (L) G.houseAtt(L.id, -12, '징세 거절');
  for (const p of G.colonists()) if (p.title) p.honor = Math.max(0, (p.honor || 0) - 2);
};
G.EV.banquet = function () {
  if (!ok()) return;
  const noble = G.colonists().filter(p => (p.title || 0) >= 3 && !p.down).sort((a, b) => b.title - a.title)[0]; if (!noble) return;
  const host = G.pick(live(h => h.rank === 'duke' || h.rank === 'emperor' || h.rank === 'marquis')); if (!host) return;
  G.letter({ title: '연회 초대', kind: 'info', text: `${G.houseTitle(host)}이(가) ${noble.name}(${G.titleOf(noble).name})을(를) 가문의 연회에 초대했습니다. 참석하면 명예와 가문의 호의를 얻습니다.`, choices: [{ label: '참석한다', act: 'emp_banquet', args: { pid: noble.id, h: host.id } }, { label: '정중히 사양한다', act: 'emp_banquet', args: { pid: noble.id, h: host.id, no: 1 } }], auto: 0 });
};
G.ACTS.emp_banquet = function (o) {
  const p = G.pawn(o.pid); if (o.no) { G.houseAtt(o.h, -4, '연회 사양'); return; }
  if (!p || p.dead) return; G.addMem(p, 'banquet'); if (G.addHonor) G.addHonor(p, 3, '가문의 연회'); G.houseAtt(o.h, 8, '연회 참석');
};
if (G.MINOR) G.MINOR.push({ k: 'feud', w: 0.35, cd: 9, day: 6 }, { k: 'tourney', w: 0.3, cd: 12, day: 8 }, { k: 'levy', w: 0.25, cd: 15, day: 10 }, { k: 'banquet', w: 0.3, cd: 10, day: 10 });
// 가문 태도는 천천히 0쪽으로(주군은 15 쪽으로) 돌아간다
G.HOUR_HOOKS.push(function () {
  const S = G.S, E = S.empire; if (!E || S.tick % (G.TPH * 24) >= G.TPH) return;
  for (const h of E.houses) { if (h.fallen) continue; const goal = h.id === E.liege ? 15 : 5; if (h.att > goal) h.att -= 1; else if (h.att < goal) h.att += 1; }
});
// 제국 기사단(작위 특권)은 소드 엑스퍼트 — 기사단 소환 뒤 아군 기사에게 경지를 준다
G.TICK_HOOKS.push(function () {
  const S = G.S; if (S.tick % 30) return;
  for (const p of S.pawns) if (p.fac === 'ally' && !p.sw && !p.dead && p.armor === 'plate' && G.KINDS[p.kind].humanoid) G.npcStage(p, G.ri(4, 6));
});
})();
