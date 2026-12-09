'use strict';
/* 조선 가문기 — 관직 수행
   포폄(6·12월 근무 평정 상·중·하), 임기(과만)·체직, 상피제, 녹봉(분기), 직무 방침, 왕의 총애, 암행어사, 직무별 행동.
   제도의 뼈대는 사실에 기대고, 수치·확률은 게임용 근사다. */

// 직무 갈래: duty → 방침 묶음
const DUTY_GRP = {local: 'su', province: 'su', censor: 'dae', personnel: 'ijo', finance: 'hojo', military: 'mu', border: 'mu', navy: 'mu', guard: 'mu', scholar: 'geun', secretary: 'geun', court: 'jo', admin: 'jo', rites: 'jo', justice: 'jo'};
const GRP_N = {su: '수령(지방관)', dae: '대간(삼사)', ijo: '이조(인사)', hojo: '호조(재정)', mu: '무관', geun: '근시(승정원·홍문관)', jo: '조정 관료'};
const GRP_STAT = {su: 'jeong', dae: 'hak', ijo: 'cheo', hojo: 'jeong', mu: 'mu', geun: 'hak', jo: 'jeong'};
/* 방침: m 평정 가산(달마다), r 녹봉 밖 수입(석/달), risk 탄핵 위험(달마다 가산), fav 총애(달마다), mood 임지 민심, fac 당파 세력 */
const POLICY = {
  su: {
    cheong: {n: '청렴', d: '관례적 수수료도 받지 않는다. 평정 +, 민심 +, 탄핵 위험 −', m: 0.3, r: 0, risk: -0.0015, mood: 1},
    bo: {n: '관례대로', d: '아전이 걷는 관례적 잡비 일부를 받는다(녹봉 밖 수입 조금)', m: 0, r: 2, risk: 0},
    ga: {n: '가렴주구', d: '세금·환곡에 덧붙여 거둔다. 수입이 크지만 민심이 무너지고 암행어사·탄핵 위험이 크다', m: -0.4, r: 9, risk: 0.006, mood: -2}
  },
  dae: {
    jik: {n: '직언', d: '권신·왕의 잘못도 거침없이 논한다. 평정·명망 +, 폭정기에 위험', m: 0.4, r: 0, risk: 0.003},
    on: {n: '온건', d: '무리하지 않는다', m: 0, r: 0, risk: -0.001},
    dang: {n: '당론', d: '우리 당파의 뜻대로 논박한다. 당파 세력 +, 반대파가 집권하면 위험', m: 0.1, r: 0, risk: 0.002, fac: 0.02}
  },
  ijo: {
    gong: {n: '공정 인사', d: '평정 +, 명망 +', m: 0.3, r: 0, risk: 0},
    dang: {n: '당파 등용', d: '우리 당파 사람을 심는다. 당파 세력 +', m: 0, r: 0, risk: 0.002, fac: 0.04},
    mae: {n: '매관매직', d: '자리를 팔아 큰돈을 번다. 탄핵 위험 큼', m: -0.3, r: 12, risk: 0.008}
  },
  hojo: {
    jeol: {n: '절용', d: '씀씀이를 줄여 국고를 지킨다. 정사로 평정', m: 0.2, r: 0, risk: 0},
    yang: {n: '양전 추진', d: '토지를 다시 재어 은결을 찾는다. 평정 크게 +, 해마다 양전이 실시되어 우리 집 숨긴 땅도 드러날 수 있다', m: 0.5, r: 0, risk: 0.001},
    jeung: {n: '세입 확대', d: '세금을 더 걷는다. 왕의 신임 +, 백성 원망(명망 −)', m: 0.2, r: 0, risk: 0.002, fav: 0.4}
  },
  mu: {
    hun: {n: '군사 조련', d: '무예로 평정. 전란 때 공이 크다', m: 0.3, r: 0, risk: 0},
    dun: {n: '둔전 경영', d: '군량 둔전을 일군다. 녹봉 밖 곡식 조금', m: 0, r: 3, risk: 0.001},
    bang: {n: '성곽·봉수 정비', d: '방비를 다진다. 전란·왜구 때 큰 공, 평시 평정은 보통', m: 0.1, r: 0, risk: -0.001}
  },
  geun: {
    gyeong: {n: '경연·학문', d: '학문으로 왕을 보좌한다. 평정 +, 총애 +', m: 0.3, r: 0, risk: 0, fav: 0.4},
    cheo: {n: '임금 곁 처세', d: '왕의 뜻을 살핀다. 총애가 빨리 오른다(처세로)', m: 0, r: 0, risk: 0.001, fav: 1},
    an: {n: '무난히', d: '', m: 0, r: 0, risk: -0.001}
  },
  jo: {
    geun: {n: '직무에 힘씀', d: '평정 +', m: 0.3, r: 0, risk: 0},
    cheo: {n: '대신과 교유', d: '총애·당파 세력 조금', m: 0, r: 0, risk: 0.001, fav: 0.4, fac: 0.01},
    an: {n: '무난히', d: '', m: 0, r: 0, risk: -0.001}
  }
};
// 수령칠사(守令七事): 수령 평정의 일곱 기준. 무엇에 힘쓸지 고른다
const CHILSA = {
  nong: {n: '농상성(農桑盛)', d: '농사·누에치기를 권한다. 임지 고을의 우리 땅 작황 +', st: 'jeong'},
  hogu: {n: '호구증(戶口增)', d: '백성을 늘린다. 평정 +', st: 'jeong'},
  hak: {n: '학교흥(學校興)', d: '향교를 일으킨다. 명망 +', st: 'hak'},
  gun: {n: '군정수(軍政修)', d: '군정을 닦는다. 무예로 평정', st: 'mu'},
  buyeok: {n: '부역균(賦役均)', d: '부역을 고르게 한다. 민심 +', st: 'jeong'},
  sasong: {n: '사송간(詞訟簡)', d: '송사를 빨리 끝낸다. 처세로 평정', st: 'cheo'},
  ganhwal: {n: '간활식(奸猾息)', d: '아전의 농간을 막는다. 탄핵·암행어사 위험 −', st: 'mo'}
};
const PP_N = ['하', '중', '상'];
const isDangsang = c => c.rank >= 15;
const termOf = (S, c) => { const o = OFF[c.off]; if (!o) return 0; if (o.type === 'ji') return isDangsang(c) ? 30 : 60; if (o.type === 'mu' && o.duty !== 'guard') return 30; return 0; };
const grpOf = c => c.off ? DUTY_GRP[OFF[c.off].duty] || 'jo' : null;

function offInit(S, c) {
  const g = grpOf(c); if (!g) return;
  c.pol = c.pol && POLICY[g][c.pol.s] ? c.pol : {s: g === 'su' ? 'bo' : Object.keys(POLICY[g])[0], f: 'nong'};
  if (!c.pp) c.pp = [];
  if (c.m0 == null) c.m0 = c.merit || 0;
  if (c.fav == null) c.fav = 0;
  c.favK = c.favK || rulerAt(yearF(S)).n;
}
function setPolicy(S, c, k, v) {
  const g = grpOf(c); if (!g) return '관직이 없습니다';
  if (k === 's') { if (!POLICY[g][v]) return ''; if (v === 'ga' && c.tr.includes('cheong')) return '청렴한 성품이라 할 수 없습니다'; if (v === 'mae' && c.tr.includes('cheong')) return '청렴한 성품이라 할 수 없습니다'; c.pol.s = v; }
  if (k === 'f' && CHILSA[v]) c.pol.f = v;
  return '';
}

// 달마다: 평정 쌓기, 방침의 수입·위험, 총애, 탄핵
function officeMonth(S, c) {
  offInit(S, c);
  const g = grpOf(c), o = OFF[c.off], P = POLICY[g][c.pol.s] || {}, y = yearF(S), king = rulerAt(y);
  // 왕이 바뀌면 총애는 처음부터
  if (c.favK !== king.n) { c.favK = king.n; c.fav = Math.round(c.fav * 0.2); }
  let m = (statOf(S, c, GRP_STAT[g]) - 8) * 0.22 + (P.m || 0) + (c.tr.includes('geun') ? 0.35 : 0) - (c.tr.includes('na') ? 0.35 : 0) + (rnd(S) - 0.5) * 1.2;
  if (g === 'su') { const F = CHILSA[c.pol.f]; m += (statOf(S, c, F.st) - 10) * 0.08 + (c.pol.f === 'hogu' ? 0.15 : 0); }
  if (g === 'mu' && S.war) m += c.pol.s === 'bang' ? 0.8 : c.pol.s === 'hun' ? 0.5 : 0;
  if (g === 'dae' && c.pol.s === 'jik' && king.t === '폭정') m -= 0.6;
  c.merit += m;
  // 녹봉 밖 수입
  if (P.r) { const take = P.r * (o.r0 >= 13 ? 1.6 : 1) * (c.tr.includes('tam') ? 1.3 : 1); S.est.rice += take; S.est.salYr = (S.est.salYr || 0) + take; c.take = (c.take || 0) + take; }
  // 총애
  c.fav = clamp(c.fav + (P.fav || 0) * (statOf(S, c, 'cheo') / 10) + (g === 'geun' ? 0.3 : 0) - c.fav * 0.015, 0, 100);
  if (P.fac && playerFacOk(S)) facAdj(S, S.fam.fac, P.fac);
  // 임지 민심(우리 땅이 그 고을에 있으면)
  if (g === 'su' && c.post && S.est.land[c.post] && typeof fmOf === 'function') {
    const f = fmOf(S, c.post); f.mood = clamp(f.mood + (P.mood || 0) * 0.5 + (c.pol.f === 'buyeok' ? 0.4 : 0), 0, 100);
    if (c.pol.f === 'nong' && S.crop && monthOf(S.t) >= 4 && monthOf(S.t) <= 8) S.crop[doOf(c.post)].cond = Math.min(1.1, S.crop[doOf(c.post)].cond + 0.004);
  }
  if (g === 'su' && c.pol.f === 'hak' && rnd(S) < 0.08) S.fam.pres += 0.5;
  // 탄핵
  let imp = 0.002 + (P.risk || 0) + (c.tr.includes('tam') ? 0.004 : 0) - (c.tr.includes('cheong') ? 0.0015 : 0) + (facPow(S, S.fam.fac) < 30 ? 0.006 : 0) - statOf(S, c, 'mo') * 0.0002 - c.fav * 0.00004;
  if (g === 'su' && c.pol.f === 'ganhwal') imp -= 0.0015;
  if (g === 'dae' && c.pol.s === 'dang' && !playerFacOk(S)) imp += 0.006;
  if (king.t === '폭정' && (c.tr.includes('gang') || (g === 'dae' && c.pol.s === 'jik'))) imp += 0.006;
  if (rnd(S) < Math.max(0.0005, imp)) { dismiss(S, c, '탄핵', rnd(S) < 0.25 + (c.pol.s === 'ga' || c.pol.s === 'mae' ? 0.3 : 0) ? 24 : 0); return; }
  // 암행어사: 중종 무렵부터, 수령에게
  if (g === 'su' && y >= 1509 && y < 1894 && rnd(S) < (c.pol.s === 'ga' ? 1 / 30 : 1 / 120) && !S.queue.some(q => q.k === 'amhaeng')) S.queue.push({k: 'amhaeng', c: c.id});
  // 직무 사건
  if (rnd(S) < 1 / 16 && typeof dutyEvent === 'function') dutyEvent(S, c);
  // 호조 양전 추진: 해마다 한 번 실제 양전
  if (g === 'hojo' && c.pol.s === 'yang' && monthOf(S.t) === 9 && typeof yangjeon === 'function') logMsg(S, 'warn', yangjeon(S, null, '호조가 주도한 양전'));
  if (g === 'hojo' && c.pol.s === 'jeung' && monthOf(S.t) === 12) S.fam.pres = Math.max(0, S.fam.pres - 1);
  // 포폄: 6월·12월
  const mo = monthOf(S.t);
  if ((mo === 6 || mo === 12) && S.t - c.offT >= 3) pokpyeom(S, c);
  // 임기 만료(과만)
  const term = termOf(S, c);
  if (c.off && term && S.t - c.offT >= term) gwaman(S, c);
  else if (c.off && !term && S.t - c.offT >= 36 && !OFF[c.off].top && rnd(S) < 1 / 6) cheJik(S, c, '순환 체직');
}

// 포폄: 반년의 평정
function pokpyeom(S, c) {
  const sc = c.merit - (c.m0 || 0);
  const g = sc >= 4 ? 2 : sc < -1 ? 0 : 1;
  c.pp.push(g); if (c.pp.length > 12) c.pp.shift();
  c.m0 = c.merit;
  const o = OFF[c.off];
  const last = c.pp.slice(-2);
  if (g === 0 && last.length === 2 && last[0] === 0) { dismiss(S, c, '포폄에서 두 번 하(下)를 받음', 0); c.pp = []; return; }
  if (c.id === S.fam.head || g !== 1) logMsg(S, 'off', `${fullName(S, c)} ${offName(S, o)} — ${dateStr(S.t).replace(/ .*/, '')} 포폄 ${PP_N[g]}${g === 0 ? '(다음에도 하면 파직)' : ''}.`);
  // 승진: 상을 받고 1년 이상 근무, 또는 상 두 번 연속
  const months = S.t - c.offT;
  if (g === 2 && (months >= 12 || (last.length === 2 && last[0] === 2))) promote(S, c);
  if (g === 2) S.fam.pres += 0.5;
}
function promote(S, c) {
  const o = OFF[c.off];
  const gate = c.rank === 14 ? (statOf(S, c, 'cheo') + facPow(S, S.fam.fac) / 10 + c.fav / 12 >= 16) : true;
  if (!gate) { logMsg(S, 'off', `${fullName(S, c)} — 당상관 문턱을 넘지 못했다(처세·당파 세력·총애가 더 있어야 한다).`); return; }
  const nr = c.rank + 1; if (nr > 18) return;
  const next = OFFICES.filter(x => (x.type === o.type || (o.type === 'ji' && x.type === 'mun' && c.gw.includes('mun'))) && nr >= x.r0 && nr <= x.r1 && (!x.from || yearF(S) >= x.from));
  if (!next.length) { if (nr <= o.r1) { c.rank = nr; logMsg(S, 'off', `${fullName(S, c)} — 품계가 ${jo(rankName(nr), '으로', '로')} 오르다.`); } return; }
  const no = next.filter(x => !x.top)[Math.floor(rnd(S) * next.filter(x => !x.top).length)] || next[0];
  if (no.top && rnd(S) > 0.35 + (facPow(S, S.fam.fac) - 50) / 100 + c.fav / 300) return; // 정승 자리는 쉽게 나지 않는다
  c.rank = nr; appoint(S, c, no); S.fam.pres += 1;
}
// 임기 만료: 평정이 좋으면 영전, 아니면 체직
function gwaman(S, c) {
  const good = c.pp.slice(-4).filter(x => x === 2).length, bad = c.pp.slice(-4).filter(x => x === 0).length;
  if (good >= 2 && !bad) { logMsg(S, 'off', `${fullName(S, c)} — 임기를 채우고(과만) 치적이 좋아 영전하다.`); promote(S, c); if (S.t - c.offT >= termOf(S, c)) cheJik(S, c, '과만'); }
  else cheJik(S, c, '과만');
}
// 체직: 같은 품계의 다른 자리로. 자리가 없으면 물러난다
function cheJik(S, c, why) {
  const o = OFF[c.off];
  const alt = officeChoices(S, c).filter(x => x.id !== o.id && !x.top && x.r0 <= c.rank && x.r1 >= c.rank - 1);
  if (alt.length && rnd(S) < 0.6 + c.fav / 250) { const no = alt[Math.floor(rnd(S) * alt.length)]; logMsg(S, 'off', `${fullName(S, c)} — ${why}로 ${offName(S, o)}에서 자리를 옮기다.`); appoint(S, c, no); }
  else { dismiss(S, c, why + ' — 다음 자리를 기다림'); (S.cool = S.cool || {})[c.id] = S.t + 3; }
}

// 녹봉: 철마다(1·4·7·10월)
function salaryQuarter(S) {
  let s = 0; famChars(S).forEach(c => { if (c.off) s += OFF[c.off].sal / 4; });
  if (s) { S.est.rice += s; S.est.salYr = (S.est.salYr || 0) + s; }
}

// 상피제: 고향(본관)과 우리 땅이 있는 고을에는 수령으로 보내지 않는다
function sangpiOk(S, r) { return r !== S.fam.seat && !S.est.land[r]; }

/* ── 직무별 행동(1년에 한 번) ── */
const OFF_ACT = {
  su: {n: '진휼(구휼)', d: '곳간 50석을 풀어 임지 백성을 구한다. 평정 +, 명망 +'},
  dae: {n: '권신 탄핵', d: '반대 당파의 가장 센 가문을 탄핵한다(학문·당파 세력으로 판단). 성공하면 그 가문 세력 −, 실패하면 좌천'},
  ijo: {n: '집안 사람 천거', d: '관직 없는 집안 사람(자격 있는)을 자리에 앉힌다. 공정 인사를 하면 어렵고, 들키면 탄핵'},
  hojo: {n: '재정 개혁안', d: '정사로 판단. 성공하면 평정 크게 +, 총애 +'},
  mu: {n: '열무(사열)', d: '군사를 사열한다. 무예로 판단'},
  geun: {n: '진강(경연 강의)', d: '학문으로 판단. 성공하면 총애 크게 +'},
  jo: {n: '시무책 상소', d: '정사·학문으로 판단'}
};
function officeAct(S, c) {
  const g = grpOf(c); if (!g) return '관직이 없습니다';
  if (S.cool && S.cool['oa' + c.id] > S.t) return '직무 행동은 1년에 한 번';
  (S.cool = S.cool || {})['oa' + c.id] = S.t + 12;
  const r = (k, d) => statOf(S, c, k) + ri(S, 0, 8) >= d;
  if (g === 'su') { if (S.est.rice < 50) return '곳간이 모자랍니다'; S.est.rice -= 50; c.merit += 4; S.fam.pres += 1.5; if (S.est.land[c.post]) fmOf(S, c.post).mood += 8; logMsg(S, 'off', `${jo(fullName(S, c), '이', '가')} ${regionName(c.post)}에서 진휼을 베풀다.`); return ''; }
  if (g === 'dae') {
    const tgt = CLANS.filter(C => !C.royal && clanFacAt(C, yearF(S)) !== S.fam.fac).sort((a, b) => S.clans[b.id].pw - S.clans[a.id].pw)[0];
    if (!tgt) return '탄핵할 상대가 없습니다';
    if (statOf(S, c, 'hak') + facPow(S, S.fam.fac) / 10 + ri(S, 0, 8) >= 17) { S.clans[tgt.id].pw *= 0.85; S.fam.rel[tgt.id] = (S.fam.rel[tgt.id] || 0) - 20; c.merit += 6; S.fam.pres += 2; if (playerFacOk(S)) facAdj(S, S.fam.fac, 2); logMsg(S, 'off', `${jo(fullName(S, c), '이', '가')} ${tgt.n} 집안의 대신을 탄핵해 물러나게 하다.`); return ''; }
    S.fam.rel[tgt.id] = (S.fam.rel[tgt.id] || 0) - 15; dismiss(S, c, `${tgt.n} 탄핵이 역풍을 맞음`, rnd(S) < 0.3 ? 12 : 0); return '탄핵이 받아들여지지 않고 도리어 밀려났다';
  }
  if (g === 'ijo') {
    const cand = famChars(S).filter(x => x.id !== c.id && !x.off && x.sex === 'm' && ageOf(S, x) >= 18 && officeChoices(S, x).length && !(x.mourn && S.t < x.mourn));
    if (!cand.length) return '천거할 만한(자격 있는) 집안 사람이 없습니다';
    const x = cand.sort((a, b) => statOf(S, b, 'jeong') - statOf(S, a, 'jeong'))[0];
    const xo = officeChoices(S, x).filter(o => !o.top).sort((a, b) => a.r0 - b.r0)[0];
    if (!xo) return '맞는 빈자리가 없습니다';
    if (rnd(S) < (c.pol.s === 'gong' ? 0.45 : 0.8)) { appoint(S, x, xo); if (rnd(S) < 0.15) { c.merit -= 4; logMsg(S, 'warn', '친족 천거가 구설에 오르다.'); } return ''; }
    return '천거가 받아들여지지 않았습니다';
  }
  if (g === 'hojo') { if (r('jeong', 15)) { c.merit += 8; c.fav += 8; return ''; } return '개혁안이 채택되지 않았습니다'; }
  if (g === 'mu') { if (r('mu', 14)) { c.merit += 6; S.fam.pres += 1; return ''; } return '사열이 무난히 끝났습니다'; }
  if (g === 'geun') { if (r('hak', 15)) { c.fav += 15; c.merit += 4; logMsg(S, 'off', `${fullName(S, c)}의 진강에 임금이 크게 기뻐하다.`); return ''; } return '강의가 무난했습니다'; }
  if (r('jeong', 14) || r('hak', 15)) { c.merit += 6; S.fam.pres += 1; return ''; }
  return '상소가 묵살되었습니다';
}

/* ── 암행어사 사건 ── */
function amhaengView(S, q) {
  const c = S.chars[q.c]; if (!c || !isAlive(c) || !c.off || grpOf(c) !== 'su') return null;
  offInit(S, c);
  const ga = c.pol.s === 'ga', gw = c.pol.f === 'ganhwal';
  const clean = () => { if (!ga && (gw || rnd(S) < 0.7 + statOf(S, c, 'jeong') * 0.01)) { c.merit += 5; S.fam.pres += 2; if (c.pol.s === 'cheong') { c.rank = Math.min(18, c.rank + 1); return '어사가 치적을 높이 사 품계를 올려 주도록 아뢰었다(선정 포상).'; } return '어사는 흠을 찾지 못했다.'; }
    const ex = ga ? 24 : 0; dismiss(S, c, ga ? '암행어사의 봉고파직' : '아전의 비리로 문책', ex); if (ga) S.est.rice -= Math.min(S.est.rice * 0.5, (c.take || 0) * 0.5); S.fam.pres = Math.max(0, S.fam.pres - (ga ? 6 : 2)); return ga ? '창고를 봉하고(봉고) 파직되었다. 거둔 재물 일부를 토해 냈다.' : '아전의 농간이 드러나 책임을 졌다.'; };
  return {title: `암행어사 출두 — ${fullName(S, c)}(${offName(S, OFF[c.off])})`,
    text: `${regionName(c.post)}에 어사가 남몰래 들어와 고을을 살폈다는 소문이 돈다. 마패를 든 어사가 곧 관아에 출두할 것이다. 지금 방침은 '${POLICY.su[c.pol.s].n}', 칠사 중 '${CHILSA[c.pol.f].n}'에 힘쓰고 있다.`,
    choices: [
      {t: '장부를 그대로 보인다', d: ga ? '가렴주구가 드러난다' : '정사·방침으로 판단', fn: clean},
      {t: '어사를 매수한다(150석)', d: '모략으로 판단. 실패하면 유배', dis: S.est.rice < 150 ? '곳간이 모자랍니다' : '', fn: () => { S.est.rice -= 150; if (statOf(S, c, 'mo') + ri(S, 0, 8) >= 15) return '어사가 눈감아 주었다.'; dismiss(S, c, '어사 매수 시도', 36); S.fam.pres = Math.max(0, S.fam.pres - 8); return '매수가 드러나 귀양을 갔다.'; }},
      {t: '아전에게 죄를 떠넘긴다', d: '처세로 판단', fn: () => { if (statOf(S, c, 'cheo') + ri(S, 0, 8) >= 14) { c.merit -= 2; return '아전 몇이 벌을 받고 넘어갔다.'; } return clean(); }}
    ]};
}
// 가뭄 사건(농사)
function droughtView(S, q) {
  const z = q.z, D = DO_INFO[z];
  return {title: `가뭄 — ${D.n}`, text: `${D.n}에 스무 날째 비가 오지 않는다. 논이 갈라지고 모가 타들어 간다. 고을 사족들이 기우제를 지내자고 하고, 일꾼들은 물길을 내자고 한다.`, choices: [
    {t: '기우제를 지낸다(20석)', d: '명망 +1. 비가 올지는 하늘에 달렸다', fn: () => { S.est.rice -= 20; S.fam.pres += 1; if (rnd(S) < 0.45) { S.crop[z].dry = 0; S.crop[z].cond = Math.min(1, S.crop[z].cond + 0.05); return '사흘 뒤 단비가 내렸다.'; } return '비는 오지 않았다.'; }},
    {t: '물길을 내고 물을 퍼 올린다(60석)', d: '작황 피해 줄임(수리 시설이 있으면 더)', dis: S.est.rice < 60 ? '곳간이 모자랍니다' : '', fn: () => { S.est.rice -= 60; S.crop[z].cond = Math.min(1, S.crop[z].cond + 0.08); return '논에 물을 댔다. 피해가 줄었다.'; }},
    {t: '하늘에 맡긴다', d: '', fn: () => ''}
  ]};
}
const _evView0 = evView;
evView = function (S, q) {
  if (q.k === 'amhaeng') return amhaengView(S, q);
  if (q.k === 'drought') return droughtView(S, q);
  if (q.k === 'riot' && q.r) {
    const f = fmOf(S, q.r);
    return {title: `소작 쟁의 — ${regionName(q.r)}`, text: `${regionName(q.r)}의 소작인들이 ${f.mode === 'doji' ? '흉년에도 그대로인 도지' : `무거운 소작료(${Math.round(f.rent * 100)}%)`}와 마름의 수탈에 항의해 들고일어났다.`, choices: [
      {t: '소작료를 낮춘다', d: '이 고을 소작료 −10%p(병작) 또는 병작으로 돌린다, 민심 +20', fn: () => { if (f.mode === 'doji') f.mode = 'byeong'; f.rent = Math.max(0.3, f.rent - 0.1); f.mood += 20; return ''; }},
      {t: '관아에 진압을 청한다', d: '처세로 판단', fn: () => { if (roll(S, H(S), 'cheo', 11)) { f.mood -= 5; return '진압되었다.'; } loseRice(S, 0.15); f.mood -= 5; addPres(S, -2); return '곳간이 털렸다.'; }}]};
  }
  return _evView0(S, q);
};
