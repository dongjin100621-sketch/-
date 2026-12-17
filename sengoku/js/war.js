'use strict';
/* 전국 가문기 — 군사(전쟁) 체계.
   - 병력: 군역 동원(농병, 석고에 비례)·게닌·가신의 종자·상비 아시가루. 무구 등급·훈련·철포(1549~)·군마(목장의 말).
   - 성: 본거지의 성을 저택 → 해자·토루 → 산성 → 이시가키 성 → 천수가 있는 성으로 쌓는다. 농성·약탈 방어에 쓴다.
   - 출진: 주군(섬기는 다이묘)의 싸움에 군역으로 불려 간다. 실제 합전(WAR_BATTLES)과 영지 변천(TERR)에서 나온 침공.
     싸움의 승패는 역사대로, 우리 집안의 공훈·사상자·은상(쌀·지행 가증)·감장은 병력과 대장의 재주로 정한다.
   - 약탈(난도리)·이웃 국인과의 사전(私戰, 1587 총무사령 전까지)·내통·개역(改易)·인질.
   - 가신: 낭인을 녹봉으로 등용해 역할(가로·간조 부교·사무라이 대장·철포 대장·군다이)을 맡긴다.
   수치(동원율·값·확률)는 게임용 근사다. 동원율은 '100석에 3명 남짓'으로 잡았다(에도 시대 군역 규정보다 조금 많다). */

const wpct = v => Math.round(v * 100) + '%';
const MIL_ARM = [
  {n: '낡은 무구', c: 0, d: '집에 있던 갑옷·창을 그대로 쓴다'},
  {n: '도마루·창 정비', c: 0.6, d: '허리에 두르는 도마루와 창을 고루 갖춘다'},
  {n: '하라마키·장창', c: 1.5, d: '3간 넘는 긴 창으로 창부대를 짠다', y0: 1550},
  {n: '당세구족(當世具足)', c: 3, d: '철포를 막는 철판 갑옷. 값이 비싸다', y0: 1570}
];
const CASTLE_LV = [
  {n: '저택(야카타)', d: '울타리와 얕은 도랑뿐인 무가 저택', def: 1},
  {n: '해자·토루', c: 80, mo: 3, d: '해자를 파고 흙담(토루)을 쌓는다', def: 1.4},
  {n: '산성(山城)', c: 220, mo: 6, d: '뒷산에 구루와·호리키리를 낸 산성. 농성에 강하다', def: 2},
  {n: '이시가키 성', c: 600, mo: 12, d: '돌담과 망루(야구라)를 갖춘 평산성', def: 2.8, y0: 1576, koku: 800},
  {n: '천수가 있는 성', c: 1500, mo: 18, d: '천수각을 올린 성. 성하정의 중심이 된다', def: 3.6, y0: 1580, koku: 2000}
];
const KASHIN_ROLE = {
  none: {n: '역할 없음', d: '종자를 거느리고 출진만 한다'},
  karo: {n: '가로(家老)', d: '집안 살림을 맡는다. 정사만큼 민심이 오르고 먼 땅의 새는 몫이 준다'},
  kanjo: {n: '간조 부교', d: '장부를 맡는다. 정사만큼 영지 수입이 는다'},
  bushou: {n: '사무라이 대장', d: '병사를 단련한다. 무예만큼 훈련이 덜 떨어지고 싸움에서 힘을 보탠다'},
  teppo: {n: '철포 대장', d: '철포대를 맡는다. 무예만큼 철포의 힘이 는다', y0: 1549},
  gundai: {n: '군다이(郡代)', d: '치안을 맡는다. 지략만큼 치안이 오르고 약탈이 준다'}
};
const KASHIN_SUR = ['사카이', '이시카와', '혼다', '사카키바라', '바바', '나이토', '고사카', '아마카스', '이타가키', '가키자키', '시마', '와타나베', '가토', '고토', '야마나카', '오타니', '다치바나', '무라카미', '아카시', '시바타', '니와', '다키가와', '사쿠마', '이나바', '안도', '우지이에', '호리', '나카무라', '모리', '스가누마'];

/* ── 실제 합전 ── y·m: 주군이 군역을 부르는 달(싸움 한두 달 전), mo: 싸움이 끝나기까지 개월, a/d: 공격·수비 세력('*' = 수비 쪽 말고 모두),
   w: 'A' 공격 쪽 승 · 'D' 수비 쪽 승 · '=' 승부 없음, p: 싸움터(지역 이름), az/dz: 그 쪽에서 불려 가는 권역(없으면 모두).
   세키가하라·조선 출병은 events.js의 사건 선택지가 참전을 다루므로 여기서는 뺀다 */
const WAR_BATTLES = [
  {y: 1467, m: 4, id: 'onin', n: '오닌의 난(교토 시가전)', a: ['hosokawa', 'kyogoku', 'akamatsu', 'bakufu', 'takeda', 'imagawa'], d: ['yamana', 'ouchi', 'shiba', 'hatakeyama', 'rokkaku', 'toki'], w: '=', p: '교토', mo: 3, big: 1},
  {y: 1488, m: 5, id: 'kaga', n: '가가 잇코 잇키(다카오 성)', a: ['ikko'], d: ['misc'], dz: ['hk'], w: 'A', p: '오야마고보', mo: 2},
  {y: 1542, m: 5, id: 'gassan1', n: '제1차 갓산토다 성 공방', a: ['ouchi'], d: ['amago'], w: 'D', p: '갓산토다', mo: 4},
  {y: 1546, m: 3, id: 'kawagoe', n: '가와고에 야전', a: ['uesugi_k', 'koga'], d: ['hojo'], w: 'D', p: '히가시마쓰야마', mo: 1},
  {y: 1553, m: 7, id: 'kawanaka1', n: '가와나카지마 전투(제1차)', a: ['takeda'], d: ['uesugi'], w: '=', p: '가와나카지마', mo: 2},
  {y: 1555, m: 9, id: 'itsuku', n: '이쓰쿠시마 전투', a: ['mori'], d: ['ouchi'], w: 'A', p: '하쓰카이치', mo: 1},
  {y: 1560, m: 4, id: 'okeha', n: '오케하자마 전투', a: ['imagawa'], d: ['oda'], w: 'D', p: '나고야', mo: 1, big: 1},
  {y: 1561, m: 8, id: 'kawanaka4', n: '가와나카지마 전투(제4차, 하치만바라)', a: ['uesugi'], d: ['takeda'], w: '=', p: '가와나카지마', mo: 1, big: 1},
  {y: 1565, m: 10, id: 'gassan2', n: '갓산토다 성 함락', a: ['mori'], d: ['amago'], w: 'A', p: '갓산토다', mo: 12},
  {y: 1567, m: 7, id: 'inaba', n: '이나바야마 성 공격', a: ['oda'], d: ['saito'], w: 'A', p: '이나바야마', mo: 1},
  {y: 1570, m: 5, id: 'anegawa', n: '아네가와 전투', a: ['oda', 'tokugawa'], d: ['asai', 'asakura'], w: 'A', p: '오다니', mo: 1, big: 1},
  {y: 1572, m: 11, id: 'mikata', n: '미카타가하라 전투', a: ['takeda'], d: ['tokugawa', 'oda'], w: 'A', p: '하마마쓰', mo: 1, big: 1},
  {y: 1573, m: 7, id: 'ichijo', n: '이치조다니·오다니 성 함락', a: ['oda'], d: ['asakura', 'asai'], w: 'A', p: '기타노쇼', mo: 1},
  {y: 1575, m: 4, id: 'nagashino', n: '나가시노 전투', a: ['takeda'], d: ['oda', 'tokugawa'], w: 'D', p: '신시로', mo: 1, big: 1},
  {y: 1577, m: 8, id: 'tedori', n: '데도리가와 전투', a: ['uesugi'], d: ['oda'], w: 'A', p: '하쿠산', mo: 1},
  {y: 1578, m: 10, id: 'mimi', n: '미미카와 전투', a: ['otomo'], d: ['shimazu', 'ito'], w: 'D', p: '기조', mo: 1, big: 1},
  {y: 1582, m: 2, id: 'koshu', n: '고슈 정벌(다케다 멸망)', a: ['oda', 'tokugawa'], d: ['takeda'], w: 'A', p: '야마나시', mo: 1},
  {y: 1582, m: 6, id: 'yamazaki', n: '야마자키 전투', a: ['oda', 'toyotomi'], d: ['misc'], dz: ['ki'], w: 'A', p: '교토', mo: 1},
  {y: 1583, m: 3, id: 'shizu', n: '시즈가타케 전투', a: ['toyotomi'], d: ['oda'], dz: ['hk'], w: 'A', p: '오다니', mo: 1},
  {y: 1584, m: 3, id: 'komaki', n: '고마키·나가쿠테 전투', a: ['toyotomi'], d: ['tokugawa', 'oda'], w: '=', p: '나고야', mo: 6, big: 1},
  {y: 1585, m: 6, id: 'shikoku', n: '시코쿠 정벌', a: ['toyotomi', 'mori', 'kobayakawa'], d: ['chosokabe'], w: 'A', p: '쇼즈이', mo: 2},
  {y: 1586, m: 11, id: 'hetsugi', n: '헤쓰기가와 전투', a: ['shimazu'], d: ['toyotomi', 'otomo', 'chosokabe'], dz: ['sk', 'nk'], w: 'A', p: '후나이', mo: 1},
  {y: 1587, m: 3, id: 'kyushu', n: '규슈 정벌(네지로자카)', a: ['toyotomi', 'mori', 'kobayakawa', 'otomo', 'kuroda'], d: ['shimazu'], w: 'A', p: '기조', mo: 2, big: 1},
  {y: 1589, m: 5, id: 'suriage', n: '스리아게하라 전투', a: ['date'], d: ['ashina'], w: 'A', p: '이나와시로', mo: 1},
  {y: 1590, m: 3, id: 'odawara', n: '오다와라 정벌', a: ['toyotomi', 'tokugawa', 'maeda', 'uesugi', 'date', 'mori', 'kobayakawa', 'ukita'], d: ['hojo'], w: 'A', p: '오다와라', mo: 4, big: 1},
  {y: 1600, m: 9, id: 'dewa', n: '게이초 데와 합전(하세도 성)', a: ['uesugi'], d: ['mogami', 'date'], w: 'D', p: '야마가타', mo: 1},
  {y: 1614, m: 10, id: 'osakaW', n: '오사카 겨울 전투', a: '*', d: ['toyotomi'], w: '=', p: '오사카', mo: 2, big: 1},
  {y: 1615, m: 4, id: 'osakaS', n: '오사카 여름 전투', a: '*', d: ['toyotomi'], w: 'A', p: '오사카', mo: 1, big: 1}
];
const regionsOfUnit = u => RIDS.filter(r => DG[r].u === u);
const unitN = u => MAP.units[u] ? MAP.units[u].n : u;
// 영지 변천(TERR)에서 침공을 뽑는다: 한 기준 연도에 세력 a의 구니가 b에게 넘어가면, 그 한 해 전에 b가 a를 친 것으로 본다
const WAR_CAMPS = (function () {
  const out = WAR_BATTLES.map(B => Object.assign({t: (B.y - START_YEAR) * 12 + B.m - 1, src: 'b'}, B));
  const h = s => { let v = 0; for (let i = 0; i < s.length; i++) v = (v * 31 + s.charCodeAt(i)) | 0; return Math.abs(v); };
  for (let i = 1; i < TERR.length; i++) {
    const P = TERR[i - 1].own, N = TERR[i].own, Y = TERR[i].y, G = {};
    for (const u in N) { const a = P[u] || 'misc', b = N[u]; if (a === b || a === 'misc' || b === 'misc') continue; (G[b + '>' + a] = G[b + '>' + a] || []).push(u); }
    for (const k in G) {
      const [b, a] = k.split('>');
      const dup = WAR_BATTLES.some(B => Math.abs(B.y - Y) <= 1 && (B.a === '*' || B.a.includes(b)) && B.d.includes(a));
      if (dup) continue;
      const us = G[k], rs = regionsOfUnit(us[0]).sort((x, y) => (DG[y].a || 0) - (DG[x].a || 0));
      if (!rs.length) continue;
      const m = 3 + h(k + Y) % 7, y = Y - 1;
      out.push({t: (y - START_YEAR) * 12 + m - 1, y, m, id: `c${Y}_${b}_${a}`, n: `${FACTIONS[b] ? FACTIONS[b].n : b}의 ${us.map(unitN).slice(0, 2).join('·')} 침공`, a: [b], d: [a], w: 'A', p: DG[rs[0]].n, units: us, mo: 2, src: 't'});
    }
  }
  return out.sort((x, y) => x.t - y.t);
})();
const WAR_CAMP_ID = {}; WAR_CAMPS.forEach(C => { WAR_CAMP_ID[C.id] = C; });

/* ── 상태 ── */
function milInit(S) {
  S.mil = Object.assign({ashi: 0, teppo: 0, arm: 0, drill: 30, train: 0, fav: 50, merit: 0, absent: 0, kanjo: 0, castle: 0, cq: null, camp: null, ci: 0, lastCall: -99, lastPriv: -99,
    kashin: [], ronin: [], kid: 1, spentY: 0, hist: [], hostage: null, tp0: 0}, S.mil || {});
  const M = S.mil;
  if (S.flags.teppo && !M.tp0) { M.tp0 = 1; M.teppo += 6; }
  // 이미 지나간 출진 계획은 건너뛴다(불러온 저장)
  while (M.ci < WAR_CAMPS.length && WAR_CAMPS[M.ci].t < S.t) M.ci++;
  return M;
}
const milOf = S => S.mil || milInit(S);
function kokuOf(S) { return typeof taxCalc === 'function' ? taxCalc(S).gyeol : totalLand(S) * 0.9; }
const horseN = S => { let h = 0; const Hd = S.est.herd || {}; for (const r in Hd) h += Hd[r].horse || 0; return h; };
const heinoMul = S => yearF(S) >= 1588 ? 0.55 : 1; // 도수령(1588) 뒤 병농 분리: 농병 동원이 준다
function troopsOf(S) {
  const M = milOf(S), E = S.est;
  const levy = Math.round(kokuOf(S) * 0.03 * (0.55 + clamp(E.mood, 0, 100) / 220) * heinoMul(S) * (typeof ruleLevyMul === 'function' ? ruleLevyMul(S) : 1));
  const genin = S.flags.nobiFree ? 0 : Math.round(E.nobi * 0.25 * heinoMul(S));
  const kas = M.kashin.reduce((a, k) => a + 3 + Math.round(k.sal / 40), 0);
  const fam = adultMen(S).filter(c => ageOf(S, c) < 60 && !c.ex).length;
  return {levy, genin, kas, ashi: M.ashi, fam, tot: levy + genin + kas + M.ashi + fam};
}
const gunEra = S => clamp((yearF(S) - 1549) / 30, 0, 1);
function cmdSkill(S, cmd) {
  if (!cmd) return 6;
  if (cmd.t === 'k') { const k = milOf(S).kashin.find(x => x.id === cmd.id); return k ? k.mu * 0.65 + k.mo * 0.35 : 6; }
  const c = S.chars[cmd.id]; return c ? statOf(S, c, 'mu') * 0.65 + statOf(S, c, 'mo') * 0.35 : 6;
}
function milPower(S, frac, cmd) {
  const M = milOf(S), T = troopsOf(S), n = Math.max(1, Math.round(T.tot * frac));
  const tp = Math.min(M.teppo, n) / n, hr = Math.min(horseN(S), n * 0.3) / n;
  const tpBoss = M.kashin.find(k => k.role === 'teppo'), bushou = M.kashin.filter(k => k.role === 'bushou');
  const tpMul = 1.5 * (0.4 + 0.6 * gunEra(S)) * (tpBoss ? 1 + tpBoss.mu * 0.03 : 1);
  const p = n * (1 + 0.15 * M.arm) * (0.6 + M.drill / 250) * (1 + tp * tpMul) * (1 + 0.8 * hr) * (1 + (cmdSkill(S, cmd) - 8) * 0.04) * (1 + 0.04 * bushou.length);
  return {n, p, tp, hr};
}
const expectPow = S => kokuOf(S) * 0.03 + 15;

/* ── 지휘관 후보 ── 집안의 성인 남자(무예순)와 가신 */
function cmdList(S) {
  const fam = adultMen(S).filter(c => ageOf(S, c) < 62 && !c.ex && !c.hostage).sort((a, b) => statOf(S, b, 'mu') + statOf(S, b, 'mo') * 0.5 - statOf(S, a, 'mu') - statOf(S, a, 'mo') * 0.5).slice(0, 2).map(c => ({t: 'c', id: c.id, n: fullName(S, c), sk: statOf(S, c, 'mu')}));
  const kas = milOf(S).kashin.slice().sort((a, b) => b.mu - a.mu).slice(0, 1).map(k => ({t: 'k', id: k.id, n: `가신 ${k.n}`, sk: k.mu}));
  return fam.concat(kas);
}
const cmdName = (S, cmd) => cmd ? (cmd.t === 'k' ? (milOf(S).kashin.find(k => k.id === cmd.id) || {n: '가신'}).n : S.chars[cmd.id] ? fullName(S, S.chars[cmd.id]) : '대장') : '대장';

/* ── 싸움 한 판 ── res: 'W' 우리 쪽 승 · '=' 승부 없음 · 'L' 패 · 'X' 이길 수 없는 원정(조선 출병)
   o: {n, res, frac, cmd, att(공격), unit(싸움터 구니), betray, siege(농성), priv(사전)} → 결과 글 */
function fight(S, o) {
  const M = milOf(S), E = S.est, P = milPower(S, o.frac, o.cmd), out = [];
  const rel = P.p / expectPow(S);
  const luck = 0.5 + rnd(S);
  const perf = rel * luck * (o.res === 'W' ? 1.2 : o.res === '=' ? 0.85 : 0.55);
  const kubi = Math.max(0, Math.round(perf * 2.5 + (rnd(S) - 0.5) * 2 - (o.betray ? 2 : 0)));
  // 사상자
  let cr = {W: 0.05, '=': 0.1, L: 0.2, X: 0.24}[o.res] * (0.5 + rnd(S)) / (1 + 0.15 * M.arm) * (o.siege ? 1 / CASTLE_LV[M.castle].def : 1) * (o.betray ? 0.3 : 1);
  const lost = Math.min(P.n, Math.round(P.n * cr));
  if (lost) {
    const T = troopsOf(S), tot = Math.max(1, T.tot);
    const la = Math.min(M.ashi, Math.round(lost * M.ashi / tot)), lg = Math.min(E.nobi, Math.round(lost * T.genin / tot)), ll = lost - la - lg;
    M.ashi -= la; E.nobi -= lg;
    if (ll > 0) E.mood = clamp(E.mood - ll / Math.max(4, T.levy) * 12, 0, 100);
    if (P.tp > 0) M.teppo = Math.max(0, M.teppo - Math.round(M.teppo * cr * 0.5));
    out.push(`우리 병사 ${P.n}명 가운데 ${lost}명이 죽거나 다쳤다${lg ? `(게닌 ${lg})` : ''}.`);
  } else out.push(`우리 병사 ${P.n}명이 무사히 돌아왔다.`);
  // 대장
  const dieP = clamp({W: 0.015, '=': 0.035, L: 0.08, X: 0.06}[o.res] * (1.35 - cmdSkill(S, o.cmd) * 0.03) * (o.betray ? 0.3 : 1) * (o.siege ? 0.6 : 1), 0.004, 0.25);
  const nm = cmdName(S, o.cmd);
  if (rnd(S) < dieP) {
    if (o.cmd && o.cmd.t === 'k') { M.kashin = M.kashin.filter(k => k.id !== o.cmd.id); out.push(`대장 ${jo(nm, '이', '가')} 싸움터에서 죽었다.`); logMsg(S, 'war', `가신 ${jo(nm, '이', '가')} ${o.n}에서 전사하다.`); }
    else if (o.cmd && S.chars[o.cmd.id]) { kill(S, S.chars[o.cmd.id], o.n + '에서 전사'); out.push(`대장 ${jo(nm, '이', '가')} 싸움터에서 목숨을 잃었다.`); }
  } else if (o.cmd && o.cmd.t === 'c' && S.chars[o.cmd.id] && rnd(S) < 0.08 + (o.res === 'L' ? 0.1 : 0)) {
    const c = S.chars[o.cmd.id]; c.st.mu = Math.max(1, c.st.mu - 1); out.push(`${jo(nm, '이', '가')} 깊은 상처를 입었다(무예 −1).`);
  }
  // 가신
  M.kashin.slice().forEach(k => { if (o.cmd && o.cmd.t === 'k' && o.cmd.id === k.id) return; if (rnd(S) < dieP * 0.5 * o.frac) { M.kashin = M.kashin.filter(x => x !== k); out.push(`가신 ${jo(k.n, '이', '가')} 전사했다.`); } else if (o.res === 'W') k.loy = Math.min(100, k.loy + 3); else if (o.res === 'L') k.loy -= 3; });
  // 공훈과 은상
  if (o.betray) return out.join('\n');
  if (kubi) out.push(`벤 적의 머리 ${kubi}급(首級).`);
  M.merit += kubi;
  famOff(S).forEach(c => { if (OFF[c.off] && OFF[c.off].type === 'mu') c.merit += kubi + (o.res === 'W' ? 2 : 0); });
  if (o.cmd && o.cmd.t === 'c' && S.chars[o.cmd.id] && S.chars[o.cmd.id].off) S.chars[o.cmd.id].merit += kubi;
  if (o.res === 'W' || o.res === '=') {
    const half = o.res === 'W' ? 1 : 0.5;
    const gift = Math.round((kubi * 6 + P.n * 0.3) * half);
    if (gift && !o.priv) { E.rice += gift; out.push(`주군의 은상 ${fmtRice(S, gift)}.`); }
    if (!o.priv) M.fav = clamp(M.fav + (3 + kubi) * half, 0, 100);
    if (kubi >= 3 && !o.priv) { M.kanjo++; addPres(S, 2); out.push('주군이 감장(感狀)을 내려 공을 치하했다(명망 +2).'); }
    if (o.att && o.res === 'W') { const loot = Math.round(P.n * (0.3 + rnd(S) * 0.6)); E.rice += loot; out.push(`난도리(약탈)로 ${fmtRice(S, loot)}을 거두었다.`); }
    const grantP = o.priv ? 0 : clamp(0.06 + kubi * 0.06 + (M.fav - 50) / 200, 0, 0.7) * half * (o.res === 'W' ? 1 : 0.5);
    if (rnd(S) < grantP) { const g = grantLand(S, o.unit, Math.round(15 + kubi * 8 + kokuOf(S) * 0.04)); if (g) out.push(g); }
  } else if (o.res === 'L' || o.res === 'X') {
    if (!o.priv && kubi >= 2) M.fav = clamp(M.fav + 2, 0, 100);
    if (o.res === 'L') addPres(S, -1);
    if (o.res === 'X') { const pay = loseRice(S, 0.06); out.push(`바다 건너 원정의 군량·배 값으로 곳간 ${fmtRice(S, pay)}이 더 들었다.`); }
  }
  M.hist.push({t: S.t, n: o.n, res: o.res, n0: P.n, lost, kubi});
  if (M.hist.length > 30) M.hist.shift();
  return out.join('\n');
}
// 지행 가증: 싸움터 구니(없으면 주군의 땅)에서 빈 땅을 받는다
function grantLand(S, unit, n) {
  const y = yearF(S), fac = S.fam.fac;
  let rs = unit ? regionsOfUnit(unit) : [];
  rs = rs.filter(r => lordOfRegion(r, y + 1) === fac || !unit);
  if (!rs.length) rs = RIDS.filter(r => lordOfRegion(r, y) === fac).sort((a, b) => distSeat(S, a) - distSeat(S, b)).slice(0, 12);
  rs = rs.filter(r => (typeof capLeft === 'function' ? capLeft(S, r) : 999) >= 10);
  if (!rs.length) return '';
  const r = rs[Math.floor(rnd(S) * rs.length)], k = Math.min(n, typeof capLeft === 'function' ? capLeft(S, r) : n);
  S.est.land[r] = (S.est.land[r] || 0) + k; fmOf(S, r);
  logMsg(S, 'war', `공을 인정받아 ${regionName(r)}에 지행 ${k}단을 더 받다(지행 가증).`);
  return `지행 가증: ${regionName(r)} 땅 ${k}단을 새로 받았다.`;
}
// 땅을 잃는다(몰수·점령): 지정한 구니(없으면 모든 땅)에서 몫 f만큼
function loseLand(S, f, unit) {
  let lost = 0;
  for (const r in S.est.land) {
    if (unit && DG[r].u !== unit) continue;
    if (r === S.fam.seat && f < 0.9) continue;
    const k = Math.floor(S.est.land[r] * f); if (!k) continue;
    S.est.land[r] -= k; lost += k; if (S.est.land[r] <= 0) delete S.est.land[r];
  }
  return lost;
}

/* ── 출진 요청 ── 섬기는 다이묘가 싸움에 나서면 군역을 부른다 */
function sideOf(S, C) {
  const f = S.fam.fac, z = doOf(S.fam.seat);
  const inA = C.a === '*' ? !C.d.includes(f) && f !== 'misc' : C.a.includes(f);
  if (inA && (!C.az || C.az.includes(z))) return 'A';
  if (C.d.includes(f) && (!C.dz || C.dz.includes(z))) return 'D';
  return '';
}
function campCheck(S) {
  const M = milOf(S);
  while (M.ci < WAR_CAMPS.length && WAR_CAMPS[M.ci].t <= S.t) {
    const C = WAR_CAMPS[M.ci++];
    if (C.t < S.t - 1) continue;
    const side = sideOf(S, C);
    if (!side || !activeFactions(yearF(S)).includes(S.fam.fac)) continue;
    if (M.camp || (S.t - M.lastCall < 6 && !C.big)) continue;
    if (S.flags.ronin) continue;
    M.lastCall = S.t;
    const res = C.w === '=' ? '=' : C.w === side ? 'W' : 'L';
    // 척후의 보고: 70%는 맞다
    const hint = rnd(S) < 0.7 ? res : pick(S, ['W', '=', 'L'].filter(x => x !== res));
    S.queue.push({k: 'camp', id: C.id, side, res, hint});
  }
}
function campView(S, q) {
  const C = WAR_CAMP_ID[q.id]; if (!C) return null;
  const M = milOf(S), T = troopsOf(S), our = q.side === 'A' ? C.a : C.d, foe = q.side === 'A' ? C.d : C.a;
  const nm = list => list === '*' ? '여러 다이묘' : list.map(facN).join('·');
  const pl = ridByName(C.p), unit = C.units ? C.units[0] : pl ? DG[pl].u : null;
  const ours = Object.keys(S.est.land).filter(r => DG[r].u === unit).reduce((a, r) => a + S.est.land[r], 0);
  const homeDef = q.side === 'D' && ours > 0;
  const hintT = {W: '우리 쪽 기세가 높다', '=': '양쪽이 팽팽하다', L: '적의 세가 크다. 불리해 보인다'}[q.hint];
  const prov = Math.round(T.tot * 0.06 * (C.mo || 1) * 10) / 10;
  const text = `${facN(S.fam.fac)} 쪽에서 군역을 부른다: ${C.n}(${C.p} 근처). ${q.side === 'A' ? '우리 쪽이 친다' : '우리 쪽이 막는다'}. 우리 편 ${nm(our)} · 적 ${nm(foe)}.\n\n`
    + `우리 집안이 낼 수 있는 병력 ${T.tot}명(농병 ${T.levy}·게닌 ${T.genin}·가신 종자 ${T.kas}·아시가루 ${T.ashi}·일족 ${T.fam}), 철포 ${M.teppo}정, 군마 ${Math.min(horseN(S), Math.round(T.tot * 0.3))}필, 무구 '${MIL_ARM[M.arm].n}', 훈련 ${Math.round(M.drill)}. 군량은 스스로 댄다(전력 출진 ${fmtRice(S, prov)}).\n`
    + `척후의 보고: ${hintT}.${homeDef ? `\n적이 우리 땅(${unitN(unit)} ${ours}단)으로 들어온다. 지면 그 땅 일부를 빼앗긴다.` : ''}\n주군의 신임 ${Math.round(M.fav)}${M.absent ? ` · 최근 불참 ${M.absent}번` : ''}.`;
  const go = (cmd, frac) => () => {
    const cost = Math.round(T.tot * frac * 0.06 * (C.mo || 1) * 10) / 10; S.est.rice -= cost;
    M.camp = {id: C.id, n: C.n, end: S.t + Math.max(1, C.mo || 1), res: q.res, side: q.side, frac, cmd, unit, homeDef, att: q.side === 'A'};
    M.absent = Math.max(0, M.absent - 1);
    logMsg(S, 'war', `${C.n}: ${jo(cmdName(S, cmd), '이', '가')} 병사 ${Math.round(T.tot * frac)}명을 이끌고 출진하다.`);
    return `${jo(cmdName(S, cmd), '이', '가')} 병사 ${Math.round(T.tot * frac)}명을 이끌고 떠났다. 싸움이 끝나면 결과가 온다(약 ${Math.max(1, C.mo || 1)}개월).`;
  };
  const cmds = cmdList(S);
  const ch = cmds.map(cm => ({t: `${jo(cm.n, '이', '가')} 이끌고 전력으로 나간다`, d: `무예 ${cm.sk} · 군량 ${fmtRice(S, prov)} · 공이 크면 은상·지행 가증, 대장이 죽을 수도 있다`, fn: go(cm, 1)}));
  if (cmds.length) ch.push({t: `${cmds[0].n}에게 절반만 맡긴다`, d: '피해는 줄지만 공도 준다. 주군의 신임 −3', fn: () => { M.fav = clamp(M.fav - 3, 0, 100); return go(cmds[0], 0.5)(); }});
  if (homeDef && M.castle >= 1) ch.push({t: `성(${CASTLE_LV[M.castle].n})에 들어가 농성한다`, d: `성이 튼튼할수록 피해가 준다(방어 ×${CASTLE_LV[M.castle].def})`, fn: () => { const res = q.res === 'L' && rnd(S) < 0.25 * CASTLE_LV[M.castle].def ? '=' : q.res; let r = fight(S, {n: C.n, res, frac: 1, cmd: cmds[0], unit, siege: 1}); if (res === 'L') { const k = loseLand(S, 0.15 / CASTLE_LV[M.castle].def, unit); if (k) r += `\n성 밖 ${unitN(unit)}의 우리 땅 ${k}단을 적에게 빼앗겼다.`; } else if (q.res === 'L') r += '\n성이 버텨 적이 포위를 풀고 물러갔다.'; logMsg(S, 'war', `${C.n}: 성에 들어가 농성하다.`); return `성문을 닫고 버텼다.\n${r}`; }});
  if (cmds.length && (statOf(S, head(S), 'mo') >= 9 || M.kashin.some(k => k.mo >= 10))) ch.push({t: '몰래 적과 내통한다', d: '적이 이기면 땅과 새 주군을 얻는다. 우리 쪽이 이기면 들통날 수 있다', fn: () => { M.camp = {id: C.id, n: C.n, end: S.t + Math.max(1, C.mo || 1), res: q.res, side: q.side, frac: 0.5, cmd: cmds[0], unit, homeDef, att: q.side === 'A', betray: 1, foe: foe === '*' ? null : foe.find(f => activeFactions(yearF(S)).includes(f))}; logMsg(S, 'war', `${C.n}: 적진에 몰래 사자를 보내다.`); return '적진에 몰래 사자를 보냈다. 싸움터에서는 움직이지 않을 것이다.'; }});
  ch.push({t: '핑계를 대고 빠진다', d: `병을 핑계로 군역을 피한다. 주군의 신임 −${C.big ? 20 : 12}, 명망 −1. 거듭하면 개역(땅 몰수)의 위험`, fn: () => {
    M.fav = clamp(M.fav - (C.big ? 20 : 12), 0, 100); M.absent++; addPres(S, -1);
    const pay = Math.round(kokuOf(S) * 0.05); S.est.rice -= pay;
    logMsg(S, 'war', `${C.n}: 병을 핑계로 출진하지 않다.`);
    if (homeDef && q.res === 'L') { const k = loseLand(S, 0.3, unit); if (k) return `대신 군역 쌀 ${fmtRice(S, pay)}을 바쳤다. 싸움에 진 뒤 ${unitN(unit)}의 우리 땅 ${k}단이 적에게 넘어갔다.`; }
    if (M.fav < 15) S.queue.push({k: 'kaieki'});
    return `대신 군역 쌀 ${fmtRice(S, pay)}을 바쳤다.`;
  }});
  return {title: C.n, text, hist: !!C.big, year: yearOf(S.t), choices: ch};
}
function campResolve(S) {
  const M = milOf(S), K = M.camp; if (!K || S.t < K.end) return;
  M.camp = null;
  const resT = {W: '이겼다', '=': '승부를 내지 못하고 물러났다', L: '졌다', X: '얻은 것 없이 물러났다'}[K.res];
  let txt;
  if (K.betray) {
    const r = fight(S, Object.assign({}, K, {res: K.res === 'W' ? '=' : 'W', betray: 1}));
    if (K.res === 'L' && K.foe) {
      const old = S.fam.fac; S.fam.fac = K.foe; S.fam.lordAsk = null; M.fav = 55; addPres(S, -3);
      const g = grantLand(S, K.unit, Math.round(40 + kokuOf(S) * 0.1));
      logMsg(S, 'fac', `${jo(S.fam.n, '이', '가')} ${C_n(old)}을 버리고 ${C_n(K.foe)} 쪽으로 돌아서다.`);
      txt = `싸움터에서 창끝을 돌렸다. ${C_n(K.foe)} 쪽이 이겼고 우리 집안은 새 주군을 얻었다(명망 −3, 배신의 오명).\n${g || ''}\n${r}`;
    } else if (rnd(S) < 0.45) {
      M.fav = 8; const k = loseLand(S, 0.35); addPres(S, -6);
      let t = `내통이 들통났다. 땅 ${k}단을 몰수당했다.`;
      if (rnd(S) < 0.25 && head(S)) { const H0 = head(S); kill(S, H0, '내통이 드러나 할복'); t += ` 가주 ${fullName(S, H0)}에게 할복이 명해졌다.`; }
      logMsg(S, 'war', `${K.n}: 적과 내통한 일이 드러나다.`);
      txt = t + '\n' + r;
    } else txt = `싸움은 ${resT}. 내통은 드러나지 않았고, 얻은 것도 없다.\n${r}`;
  } else {
    const r = fight(S, K);
    txt = `우리 쪽이 ${resT}.\n${r}`;
    if (K.homeDef && K.res === 'L') { const k = loseLand(S, 0.25, K.unit); if (k) txt += `\n${unitN(K.unit)}의 우리 땅 ${k}단이 적의 손에 넘어갔다.`; }
  }
  logMsg(S, 'war', `${K.n} 귀환: ${resT}.`);
  S.queue.push({k: 'msg', title: `${K.n} — 귀환`, text: txt});
}
const C_n = k => FACTIONS[k] ? FACTIONS[k].n : k;

/* ── 개역(改易) 위협 ── 주군의 신임이 바닥이면 */
function kaiekiView(S) {
  const M = milOf(S), sons = adultMen(S).concat(famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 6 && ageOf(S, c) < 16)).filter(c => c.id !== S.fam.head && !c.hostage);
  const ch = [
    {t: '땅 일부를 바쳐 용서를 빈다', d: '땅의 20%를 내놓는다. 신임 35', fn: () => { const k = loseLand(S, 0.2); M.fav = 35; M.absent = 0; logMsg(S, 'war', `주군에게 땅 ${k}단을 바쳐 용서를 빌다.`); return `땅 ${k}단을 바치고 용서를 받았다.`; }}
  ];
  if (sons.length) { const c = sons[0]; ch.push({t: `${jo(fullName(S, c), '을', '를')} 인질로 보낸다`, d: '5년 동안 주군의 성에 머문다. 신임 40', fn: () => { c.hostage = S.t + 60; c.loc = facSeat(S, S.fam.fac); M.hostage = c.id; M.fav = 40; M.absent = 0; logMsg(S, 'war', `${jo(fullName(S, c), '을', '를')} 주군의 성에 인질로 보내다.`); return `${jo(fullName(S, c), '이', '가')} 인질로 떠났다.`; }}); }
  ch.push({t: '버틴다', d: '아무것도 내주지 않는다. 땅의 절반을 잃을 수 있다', fn: () => { if (rnd(S) < 0.6) { const k = loseLand(S, 0.5); M.fav = 30; M.absent = 0; addPres(S, -4); logMsg(S, 'war', `개역: 땅 ${k}단을 몰수당하다.`); return `개역(改易) — 땅 ${k}단을 몰수당했다.`; } M.fav = 20; return '주군이 이번에는 넘어갔다.'; }});
  return {title: '개역의 위기', text: `거듭 군역을 피한 탓에 ${facN(S.fam.fac)} 쪽의 신임(${Math.round(M.fav)})이 바닥이다. 주군이 우리 땅을 거두어들이려 한다.`, choices: ch};
}

/* ── 약탈(난도리) ── 이웃 국인·노부시(산적)·해적이 우리 땅을 친다 */
function raidChance(S) {
  const y = yearF(S), M = milOf(S);
  const era = y < 1590 ? 1 : y < 1601 ? 0.3 : 0.12;
  const lands = Object.keys(S.est.land); if (!lands.length) return 0;
  const foreign = lands.filter(r => lordOfRegion(r, y) !== S.fam.fac).length / lands.length;
  const peace = S.rule ? S.rule.peace : 60;
  return era * (0.004 + 0.006 * foreign + (100 - peace) / 100 * 0.006) * (S.war ? 1.6 : 1) / (1 + M.kashin.filter(k => k.role === 'gundai').length * 0.3);
}
function raidMonth(S) {
  if (S.queue.length || rnd(S) >= raidChance(S)) return;
  const lands = Object.keys(S.est.land); const r = lands[Math.floor(rnd(S) * lands.length)];
  const z = doOf(r), T = troopsOf(S);
  const who = ['sy', 'nk', 'sk'].includes(z) && rnd(S) < 0.4 ? '해적(가이조쿠)' : rnd(S) < 0.5 ? '이웃 국인' : '노부시(들도적)';
  S.queue.push({k: 'raid', r, who, n: Math.round(T.tot * (0.4 + rnd(S))) + 5});
}
function raidView(S, q) {
  const M = milOf(S), r = q.r; if (!S.est.land[r]) return null;
  const seatNear = distSeat(S, r) < 40, cl = CASTLE_LV[M.castle];
  const buy = Math.round(q.n * 2.5 + 25);
  const dmg = (f, k) => { const p = fmOf(S, r); p.dmgY = yearOf(S.t); p.dmg = clamp((p.dmg && p.dmgY === yearOf(S.t) ? p.dmg : 0) + f, 0, 0.8); p.mood = clamp(p.mood - k, 0, 100); };
  return {title: `${q.who}의 약탈 — ${regionName(r)}`, text: `${q.who} ${q.n}명 남짓이 ${regionName(r)}의 우리 마을을 덮쳐 곡식과 사람을 노린다(난도리). 우리가 곧 모을 수 있는 병력은 ${troopsOf(S).tot}명이다.`, choices: [
    {t: '맞서 싸운다', d: '병력·무구·훈련으로 판단', fn: () => {
      const P = milPower(S, 1, cmdList(S)[0]), foe = q.n * (0.8 + rnd(S) * 0.5);
      const win = P.p * (0.7 + rnd(S) * 0.6) > foe;
      const t = fight(S, {n: `${regionName(r)} 약탈 막기`, res: win ? 'W' : 'L', frac: 1, cmd: cmdList(S)[0], priv: 1});
      if (win) { addPres(S, 1); M.fav = clamp(M.fav + 1, 0, 100); return `약탈자를 쫓아냈다.\n${t}`; }
      dmg(0.25, 10); const k = Math.min(S.est.nobi, Math.round(S.est.nobi * 0.05)); S.est.nobi -= k;
      return `막지 못했다. 올해 이 땅 소출의 4분의 1을 잃었고 게닌 ${k}명이 끌려갔다.\n${t}`;
    }},
    {t: seatNear && M.castle >= 1 ? `마을 사람을 ${cl.n}으로 피난시킨다` : '마을 사람을 산으로 피난시킨다', d: '싸우지 않는다. 곡식 피해는 성이 튼튼할수록 준다', fn: () => { const f = 0.3 / (seatNear ? cl.def : 1); dmg(f, 4); return `사람은 지켰지만 빈 마을이 털렸다(올해 이 땅 소출 −${wpct(f)}).`; }},
    {t: `금제(禁制)를 산다(${fmtRice(S, buy)})`, d: '약탈하지 않겠다는 문서를 돈으로 받는다', dis: S.est.rice < buy ? '곳간이 모자란다' : '', fn: () => { S.est.rice -= buy; return '금제 문서를 받아 마을 어귀에 걸었다. 약탈자가 물러갔다.'; }}
  ]};
}

/* ── 사전(私戰) ── 이웃 국인의 땅을 친다. 1587년 총무사령(惣無事令) 뒤에는 금지 */
function privTargets(S) {
  const seat = S.fam.seat; if (!DG[seat]) return [];
  return RIDS.filter(r => r !== seat && DG[r].z === DG[seat].z && distSeat(S, r) < 70).sort((a, b) => distSeat(S, a) - distSeat(S, b)).slice(0, 6);
}
function privFoe(S, r) { const s = (r.charCodeAt(r.length - 1) * 7 + yearOf(S.t)) % 10; return Math.round(regionFarm(r) * 0.012 * DO_INFO[doOf(r)].yld * 0.7 * 0.035 * (0.75 + s * 0.06)) + 6; }
function privBlock(S, r) {
  if (yearF(S) >= 1587) return '총무사령(1587) 뒤로 다이묘 사이·국인 사이의 사사로운 싸움은 금지되었다';
  if (S.t - milOf(S).lastPriv < 12) return '한 해에 한 번만 칠 수 있다';
  if (!cmdList(S).length) return '이끌 사람이 없다';
  if (typeof capLeft === 'function' && capLeft(S, r) < 10) return '그곳에서 더 가질 땅이 없다';
  return '';
}
function privWar(S, r) {
  const e = privBlock(S, r); if (e) return e;
  const M = milOf(S), foe = privFoe(S, r), cmd = cmdList(S)[0], P = milPower(S, 1, cmd);
  const cost = Math.round(P.n * 0.08 * 10) / 10; S.est.rice -= cost; M.lastPriv = S.t;
  const win = P.p * (0.7 + rnd(S) * 0.6) > foe * (1.1 + gunEra(S) * 0.2);
  const t = fight(S, {n: `${regionName(r)} 공격`, res: win ? 'W' : 'L', frac: 1, cmd, att: 1, priv: 1});
  const own = lordOfRegion(r, yearF(S)) === S.fam.fac;
  if (own) { M.fav = clamp(M.fav - 10, 0, 100); }
  let msg;
  if (win) { const k = Math.min(typeof capLeft === 'function' ? capLeft(S, r) : 60, Math.round(regionFarm(r) * 0.0011 + 15)); S.est.land[r] = (S.est.land[r] || 0) + k; fmOf(S, r).mood = 35; addPres(S, 2); msg = `${regionName(r)}의 국인을 쳐서 땅 ${k}단을 차지했다(그 땅 민심 35).${own ? ' 같은 주군 아래 사사로운 싸움이라 주군이 언짢아한다(신임 −10).' : ''}`; logMsg(S, 'war', `${regionName(r)}의 국인을 쳐 땅 ${k}단을 빼앗다.`); }
  else { addPres(S, -1); msg = `${regionName(r)} 공격이 실패했다.`; logMsg(S, 'war', `${regionName(r)} 공격에 실패하다.`); }
  S.queue.push({k: 'msg', title: `${regionName(r)} 공격`, text: `${msg}\n${t}`});
  return '';
}

/* ── 병력·무구·성 관리 ── */
const teppoPrice = S => lerpKeys([[1549, 9], [1560, 5], [1575, 3], [1600, 2.5]], yearF(S));
function hireAshi(S, n) { if (n < 0) { const M = milOf(S); M.ashi = Math.max(0, M.ashi + n); return ''; } const c = n * 2; if (S.est.rice < c) return '곳간이 모자랍니다'; S.est.rice -= c; milOf(S).ashi += n; logMsg(S, 'war', `아시가루 ${n}명을 새로 고용하다.`); return ''; }
function buyTeppo(S, n) {
  if (yearF(S) < 1549) return '철포는 1549년 무렵부터 사카이·구니토모에서 살 수 있다';
  const c = Math.round(n * teppoPrice(S) * 10) / 10; if (S.est.rice < c) return '곳간이 모자랍니다';
  S.est.rice -= c; milOf(S).teppo += n; return '';
}
function armCost(S, lv) { return Math.round(troopsOf(S).tot * (MIL_ARM[lv].c - (MIL_ARM[lv - 1] ? MIL_ARM[lv - 1].c : 0)) * 10) / 10; }
function upArm(S) {
  const M = milOf(S), lv = M.arm + 1, A = MIL_ARM[lv]; if (!A) return '이미 가장 좋은 무구다';
  if (A.y0 && yearF(S) < A.y0) return `${A.y0}년부터 갖출 수 있다`;
  const c = armCost(S, lv); if (S.est.rice < c) return '곳간이 모자랍니다';
  S.est.rice -= c; M.arm = lv; logMsg(S, 'war', `무구를 '${A.n}'으로 갖추다.`); return '';
}
function castleBlock(S) {
  const M = milOf(S), L = CASTLE_LV[M.castle + 1];
  if (!L) return '더 높일 수 없다';
  if (M.cq) return '공사 중이다';
  if (L.y0 && yearF(S) < L.y0) return `${L.y0}년부터 쌓을 수 있다`;
  if (L.koku && kokuOf(S) < L.koku) return `석고 ${L.koku}석 넘는 집안만 쌓을 수 있다`;
  if (yearF(S) >= 1615.5 && M.castle + 1 >= 2) return '일국일성령(1615) 뒤로 새 성은 쌓을 수 없다';
  if (S.est.rice < L.c * 0.4) return `곳간이 모자랍니다(먼저 ${Math.round(L.c * 0.4)}석)`;
  return '';
}
function buildCastle(S) {
  const e = castleBlock(S); if (e) return e;
  const M = milOf(S), L = CASTLE_LV[M.castle + 1];
  S.est.rice -= L.c * 0.4; M.cq = {lv: M.castle + 1, left: L.mo, pay: L.c * 0.6 / L.mo};
  logMsg(S, 'war', `${regionName(S.fam.seat)}에 ${L.n} 공사를 시작하다.`); return '';
}

/* ── 가신 ── */
function roninPool(S) {
  const M = milOf(S), y = yearOf(S.t);
  if (M.ronY === y) return M.ronin;
  M.ronY = y; M.ronin = [];
  const n = 2 + Math.floor(rnd(S) * 2);
  for (let i = 0; i < n; i++) {
    const mu = ri(S, 3, 14), jeong = ri(S, 3, 13), mo = ri(S, 2, 13);
    M.ronin.push({id: 'k' + (M.kid++), n: `${pick(S, KASHIN_SUR)} ${genName(S, 'm')}`, mu, jeong, mo, b: S.t - 12 * ri(S, 20, 48), sal: Math.round(14 + (mu + jeong + mo) * 1.6), loy: ri(S, 50, 70), role: 'none'});
  }
  return M.ronin;
}
const kashinCap = S => Math.min(8, 1 + Math.floor(kokuOf(S) / 300));
function hireKashin(S, id) {
  const M = milOf(S), k = M.ronin.find(x => x.id === id); if (!k) return '없는 사람입니다';
  if (M.kashin.length >= kashinCap(S)) return `가신은 석고 300석마다 한 명까지(지금 ${kashinCap(S)}명)`;
  if (S.est.rice < k.sal) return '첫해 녹봉이 모자랍니다';
  S.est.rice -= k.sal * 0.5; M.ronin = M.ronin.filter(x => x !== k); M.kashin.push(k);
  logMsg(S, 'war', `낭인 ${jo(k.n, '을', '를')} 가신으로 들이다(녹봉 ${k.sal}석).`); return '';
}
function fireKashin(S, id) { const M = milOf(S), k = M.kashin.find(x => x.id === id); if (!k) return ''; M.kashin = M.kashin.filter(x => x !== k); logMsg(S, 'war', `가신 ${jo(k.n, '을', '를')} 내보내다.`); return ''; }
function setRole(S, id, role) {
  const M = milOf(S), k = M.kashin.find(x => x.id === id); if (!k || !KASHIN_ROLE[role]) return '';
  const R = KASHIN_ROLE[role]; if (R.y0 && yearF(S) < R.y0) return `${R.y0}년부터`;
  if (role !== 'none') M.kashin.forEach(x => { if (x.role === role && x !== k) x.role = 'none'; });
  k.role = role; return '';
}
function giveKashin(S, id) { const M = milOf(S), k = M.kashin.find(x => x.id === id); if (!k) return ''; if (S.est.rice < 30) return '곳간이 모자랍니다(30석)'; S.est.rice -= 30; k.loy = Math.min(100, k.loy + 12); return ''; }

/* ── 달마다 ── */
function warMonth(S) {
  const M = milOf(S), E = S.est, y = yearF(S);
  let spend = M.ashi * 2 / 12 + M.teppo * 0.25 / 12;
  M.kashin.forEach(k => { spend += k.sal / 12; });
  if (M.train) { const c = troopsOf(S).tot * 0.03; spend += c; M.drill = Math.min(100, M.drill + 4); }
  const bushou = M.kashin.find(k => k.role === 'bushou');
  if (M.drill > 30) M.drill = Math.max(30, M.drill - (bushou ? Math.max(0.5, 2 - bushou.mu * 0.1) : 2));
  if (M.cq) { spend += M.cq.pay; if (--M.cq.left <= 0) { M.castle = M.cq.lv; M.cq = null; addPres(S, M.castle >= 3 ? 3 : 1); logMsg(S, 'war', `${regionName(S.fam.seat)}의 ${CASTLE_LV[M.castle].n}이 완공되다.`); } }
  E.rice -= spend; M.spentY += spend;
  // 녹봉을 못 주면 가신의 충성이 떨어진다
  M.kashin.slice().forEach(k => {
    k.loy += E.rice < 0 ? -3 : 0.15 + (M.fav - 50) * 0.004;
    k.loy = clamp(k.loy, 0, 100);
    const age = (S.t - k.b) / 12;
    if (rnd(S) < (age > 60 ? 0.012 : 0.002)) { M.kashin = M.kashin.filter(x => x !== k); logMsg(S, 'war', `가신 ${jo(k.n, '이', '가')} 세상을 떠나다.`); return; }
    if (k.loy < 22 && rnd(S) < 0.08) { M.kashin = M.kashin.filter(x => x !== k); const took = Math.min(M.ashi, Math.round(M.ashi * 0.15)); M.ashi -= took; logMsg(S, 'warn', `가신 ${jo(k.n, '이', '가')} 집안을 떠나다(출분)${took ? `. 아시가루 ${took}명이 따라갔다` : ''}.`); }
  });
  // 주군의 신임은 천천히 50 쪽으로
  M.fav += (50 - M.fav) * 0.01;
  // 인질이 돌아온다
  if (M.hostage) { const c = S.chars[M.hostage]; if (!c || !isAlive(c)) M.hostage = null; else if (S.t >= c.hostage) { c.hostage = 0; c.loc = S.fam.seat; M.hostage = null; logMsg(S, 'fam', `${jo(fullName(S, c), '이', '가')} 인질살이를 마치고 돌아오다.`); } }
  // 일국일성령(1615년 윤6월 근사: 7월)
  if (S.t === (1615 - START_YEAR) * 12 + 6 && M.castle >= 2) { M.castle = 1; M.cq = null; S.queue.push({k: 'msg', title: '일국일성령', text: '막부가 다이묘의 거성 하나만 남기고 나머지 성을 모두 헐라고 명했다. 우리 성도 허물어 해자와 흙담만 남았다.'}); logMsg(S, 'war', '일국일성령으로 성을 헐다.'); }
  campCheck(S);
  campResolve(S);
  raidMonth(S);
}

/* ── 다른 파일에 덧붙임 ── */
// 약탈 피해(올해)와 타국 땅의 반제(半濟): 주군이 아닌 다이묘가 다스리는 구니의 땅은 수입 일부를 그 다이묘가 가져간다
const _plotYearW = plotYear;
plotYear = function (S, r, cond) {
  const P = _plotYearW(S, r, cond), f = fmOf(S, r);
  let k = 1;
  if (f.dmg && f.dmgY === yearOf(S.t)) k *= 1 - f.dmg;
  const L = lordOfRegion(r, yearF(S));
  if (L !== S.fam.fac && L !== 'misc' && S.fam.fac !== 'misc') { k *= 0.75; P.foreign = 1; }
  if (k !== 1) { P.inc *= k; P.g *= k; P.ten *= k; }
  return P;
};
const _evViewW = evView;
evView = function (S, q) {
  if (q.k === 'camp') return campView(S, q);
  if (q.k === 'raid') return raidView(S, q);
  if (q.k === 'kaieki') return kaiekiView(S);
  return _evViewW(S, q);
};
const _yearEndW = yearEnd;
yearEnd = function (S) {
  _yearEndW(S);
  const M = milOf(S), L = S.est.ledger[S.est.ledger.length - 1];
  if (L) { L.mil = M.spentY; }
  M.spentY = 0;
  for (const r in S.est.fm) if (S.est.fm[r].dmgY !== yearOf(S.t)) S.est.fm[r].dmg = 0;
};
// 주군의 신임이 직책 얻기에 영향을 준다
if (typeof seekChance === 'function') { const _sc = seekChance; seekChance = function (S, c) { return _sc(S, c) * (0.7 + (S.mil ? S.mil.fav : 50) / 170); }; }
// 세키가하라·조선 출병: 사건 선택지에 우리 병력의 싸움을 덧붙인다
(function () {
  const wrap = (id, i, res, n) => { const E = HIST_ID[id]; if (!E || !E.ch || !E.ch[i]) return; const f0 = E.ch[i][2]; E.ch[i][2] = S => { const a = f0(S) || ''; const cmd = cmdList(S)[0]; if (!cmd) return a; return a + '\n\n' + fight(S, {n, res, frac: 1, cmd, att: 1}); }; };
  wrap('sekigahara', 0, 'W', '세키가하라 전투'); wrap('sekigahara', 1, 'L', '세키가하라 전투'); wrap('bunroku', 0, 'X', '조선 출병');
})();
const _farmInitW = farmInit;
farmInit = function (S) { _farmInitW(S); milInit(S); };
