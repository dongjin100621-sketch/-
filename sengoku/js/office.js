'use strict';
/* 전국 가문기 — 가중(家中) 직책 수행
   근무 평정(6·12월 상·중·하), 임기 만료·전임, 본거지 회피, 봉록(분기), 직무 방침, 주군의 총애, 메쓰케 감찰, 직무별 행동.
   조선판의 관직 틀(포폄·과만·체직)을 다이묘 가중에 맞춰 옮긴 게임용 모형이다.
   제도의 뼈대는 사실에 기대고, 수치·확률은 게임용 근사다. */

// 직무 갈래: duty → 방침 묶음
const DUTY_GRP = {local: 'su', province: 'su', censor: 'dae', personnel: 'ijo', finance: 'hojo', military: 'mu', border: 'mu', navy: 'mu', guard: 'mu', scholar: 'geun', secretary: 'geun', court: 'jo', admin: 'jo', rites: 'jo', justice: 'jo'};
const GRP_N = {su: '영지 관리(군다이·다이칸)', dae: '감찰(메쓰케)', ijo: '인사(요닌)', hojo: '재정(간조 부교)', mu: '무장', geun: '근시(고쇼·우필)', jo: '가중 관리'};
const GRP_STAT = {su: 'jeong', dae: 'hak', ijo: 'cheo', hojo: 'jeong', mu: 'mu', geun: 'hak', jo: 'jeong'};
/* 방침: m 평정 가산(달마다), r 봉록 밖 수입(석/달), risk 문책 위험(달마다 가산), fav 총애(달마다), mood 임지 민심, fac 주군 세력 */
const POLICY = {
  su: {
    cheong: {n: '청렴', d: '관례적 사례금도 받지 않는다. 평정 +, 민심 +, 문책 위험 −', m: 0.3, r: 0, risk: -0.0015, mood: 1},
    bo: {n: '관례대로', d: '마을이 바치는 관례적 사례·잡비 일부를 받는다(봉록 밖 수입 조금)', m: 0, r: 2, risk: 0},
    ga: {n: '가렴주구', d: '연공·부역에 덧붙여 거둔다. 수입이 크지만 민심이 무너지고 메쓰케 감찰·문책 위험이 크다', m: -0.4, r: 9, risk: 0.006, mood: -2}
  },
  dae: {
    jik: {n: '직언', d: '중신·주군의 잘못도 거침없이 아뢴다. 평정·명망 +, 주군이 거칠 때 위험', m: 0.4, r: 0, risk: 0.003},
    on: {n: '온건', d: '무리하지 않는다', m: 0, r: 0, risk: -0.001},
    dang: {n: '파벌 감찰', d: '우리 편에 유리하게 살핀다. 주군 세력 +, 주군이 바뀌면 위험', m: 0.1, r: 0, risk: 0.002, fac: 0.02}
  },
  ijo: {
    gong: {n: '공정 인사', d: '평정 +, 명망 +', m: 0.3, r: 0, risk: 0},
    dang: {n: '친족 등용', d: '우리 편 사람을 심는다. 주군 세력 +', m: 0, r: 0, risk: 0.002, fac: 0.04},
    mae: {n: '뒷돈 인사', d: '자리를 팔아 큰돈을 번다. 문책 위험 큼', m: -0.3, r: 12, risk: 0.008}
  },
  hojo: {
    jeol: {n: '절용', d: '씀씀이를 줄여 주군의 곳간을 지킨다. 내정으로 평정', m: 0.2, r: 0, risk: 0},
    yang: {n: '검지 추진', d: '토지를 다시 재어 숨긴 논밭을 찾는다. 평정 크게 +, 해마다 검지가 실시되어 우리 집 숨긴 땅도 드러날 수 있다', m: 0.5, r: 0, risk: 0.001},
    jeung: {n: '세입 확대', d: '연공·단전을 더 걷는다. 주군의 신임 +, 백성 원망(명망 −)', m: 0.2, r: 0, risk: 0.002, fav: 0.4}
  },
  mu: {
    hun: {n: '군사 조련', d: '무용으로 평정. 싸움 때 공이 크다', m: 0.3, r: 0, risk: 0},
    dun: {n: '병량 마련', d: '성 주변에 병량 논을 일군다. 봉록 밖 곡식 조금', m: 0, r: 3, risk: 0.001},
    bang: {n: '성·봉화 정비', d: '성채와 봉화대를 다진다. 싸움 때 큰 공, 평시 평정은 보통', m: 0.1, r: 0, risk: -0.001}
  },
  geun: {
    gyeong: {n: '학문·문서', d: '교양으로 주군을 보좌한다. 평정 +, 총애 +', m: 0.3, r: 0, risk: 0, fav: 0.4},
    cheo: {n: '주군 곁 처세', d: '주군의 뜻을 살핀다. 총애가 빨리 오른다(처세로)', m: 0, r: 0, risk: 0.001, fav: 1},
    an: {n: '무난히', d: '', m: 0, r: 0, risk: -0.001}
  },
  jo: {
    geun: {n: '직무에 힘씀', d: '평정 +', m: 0.3, r: 0, risk: 0},
    cheo: {n: '중신과 교유', d: '총애·주군 세력 조금', m: 0, r: 0, risk: 0.001, fav: 0.4, fac: 0.01},
    an: {n: '무난히', d: '', m: 0, r: 0, risk: -0.001}
  }
};
// 영지 관리의 일곱 일(게임용 분류): 무엇에 힘쓸지 고른다
const CHILSA = {
  nong: {n: '권농', d: '농사·누에치기를 권한다. 임지 지역의 우리 땅 작황 +', st: 'jeong'},
  hogu: {n: '백성 불러 모으기', d: '도망친 백성을 불러들이고 새 마을을 세운다. 평정 +', st: 'jeong'},
  hak: {n: '절·신사 보호', d: '사사(寺社)를 보호하고 절의 글방을 돕는다. 명망 +', st: 'hak'},
  gun: {n: '군역 정비', d: '병사·무구 장부를 닦는다. 무용으로 평정', st: 'mu'},
  buyeok: {n: '부역 고르게', d: '부역을 고르게 매긴다. 민심 +', st: 'jeong'},
  sasong: {n: '분쟁 재결', d: '물·경계 다툼을 빨리 가른다. 처세로 평정', st: 'cheo'},
  ganhwal: {n: '부하 단속', d: '대관·마을 관리의 농간을 막는다. 문책·감찰 위험 −', st: 'mo'}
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

// 달마다: 평정 쌓기, 방침의 수입·위험, 총애, 문책
function officeMonth(S, c) {
  offInit(S, c);
  const g = grpOf(c), o = OFF[c.off], P = POLICY[g][c.pol.s] || {}, y = yearF(S), king = rulerAt(y);
  // 주군(정권)이 바뀌면 총애는 처음부터
  if (c.favK !== king.n) { c.favK = king.n; c.fav = Math.round(c.fav * 0.2); }
  let m = (statOf(S, c, GRP_STAT[g]) - 8) * 0.22 + (P.m || 0) + (c.tr.includes('geun') ? 0.35 : 0) - (c.tr.includes('na') ? 0.35 : 0) + (rnd(S) - 0.5) * 1.2;
  if (g === 'su') { const F = CHILSA[c.pol.f]; m += (statOf(S, c, F.st) - 10) * 0.08 + (c.pol.f === 'hogu' ? 0.15 : 0); }
  if (g === 'mu' && S.war) m += c.pol.s === 'bang' ? 0.8 : c.pol.s === 'hun' ? 0.5 : 0;
  if (g === 'dae' && c.pol.s === 'jik' && king.t === '폭정') m -= 0.6;
  c.merit += m;
  // 봉록 밖 수입
  if (P.r) { const take = P.r * (o.r0 >= 13 ? 1.6 : 1) * (c.tr.includes('tam') ? 1.3 : 1); S.est.rice += take; S.est.salYr = (S.est.salYr || 0) + take; c.take = (c.take || 0) + take; }
  // 총애
  c.fav = clamp(c.fav + (P.fav || 0) * (statOf(S, c, 'cheo') / 10) + (g === 'geun' ? 0.3 : 0) - c.fav * 0.015, 0, 100);
  if (P.fac && playerFacOk(S)) facAdj(S, S.fam.fac, P.fac);
  // 임지 민심(우리 땅이 그 지역에 있으면)
  if (g === 'su' && c.post && S.est.land[c.post] && typeof fmOf === 'function') {
    const f = fmOf(S, c.post); f.mood = clamp(f.mood + (P.mood || 0) * 0.5 + (c.pol.f === 'buyeok' ? 0.4 : 0), 0, 100);
    if (c.pol.f === 'nong' && S.crop && monthOf(S.t) >= 4 && monthOf(S.t) <= 8) S.crop[doOf(c.post)].cond = Math.min(1.1, S.crop[doOf(c.post)].cond + 0.004);
  }
  if (g === 'su' && c.pol.f === 'hak' && rnd(S) < 0.08) S.fam.pres += 0.5;
  // 문책
  let imp = 0.002 + (P.risk || 0) + (c.tr.includes('tam') ? 0.004 : 0) - (c.tr.includes('cheong') ? 0.0015 : 0) + (facPow(S, S.fam.fac) < 30 ? 0.006 : 0) - statOf(S, c, 'mo') * 0.0002 - c.fav * 0.00004;
  if (g === 'su' && c.pol.f === 'ganhwal') imp -= 0.0015;
  if (g === 'dae' && c.pol.s === 'dang' && !playerFacOk(S)) imp += 0.006;
  if (king.t === '폭정' && (c.tr.includes('gang') || (g === 'dae' && c.pol.s === 'jik'))) imp += 0.006;
  if (rnd(S) < Math.max(0.0005, imp)) { dismiss(S, c, '문책', rnd(S) < 0.25 + (c.pol.s === 'ga' || c.pol.s === 'mae' ? 0.3 : 0) ? 24 : 0); return; }
  // 메쓰케 감찰: 영지 관리에게
  if (g === 'su' && rnd(S) < (c.pol.s === 'ga' ? 1 / 30 : 1 / 120) && !S.queue.some(q => q.k === 'amhaeng')) S.queue.push({k: 'amhaeng', c: c.id});
  // 직무 사건
  if (rnd(S) < 1 / 16 && typeof dutyEvent === 'function') dutyEvent(S, c);
  // 검지 추진: 해마다 한 번 실제 양전
  if (g === 'hojo' && c.pol.s === 'yang' && monthOf(S.t) === 9 && typeof yangjeon === 'function') logMsg(S, 'warn', yangjeon(S, null, '간조 부교가 주도한 검지'));
  if (g === 'hojo' && c.pol.s === 'jeung' && monthOf(S.t) === 12) S.fam.pres = Math.max(0, S.fam.pres - 1);
  // 근무 평정: 6월·12월
  const mo = monthOf(S.t);
  if ((mo === 6 || mo === 12) && S.t - c.offT >= 3) pokpyeom(S, c);
  // 임기 만료
  const term = termOf(S, c);
  if (c.off && term && S.t - c.offT >= term) gwaman(S, c);
  else if (c.off && !term && S.t - c.offT >= 36 && !OFF[c.off].top && rnd(S) < 1 / 6) cheJik(S, c, '순환 전임');
}

// 근무 평정: 반년마다
function pokpyeom(S, c) {
  const sc = c.merit - (c.m0 || 0);
  const g = sc >= 4 ? 2 : sc < -1 ? 0 : 1;
  c.pp.push(g); if (c.pp.length > 12) c.pp.shift();
  c.m0 = c.merit;
  const o = OFF[c.off];
  const last = c.pp.slice(-2);
  if (g === 0 && last.length === 2 && last[0] === 0) { dismiss(S, c, '평정에서 두 번 하(下)를 받음', 0); c.pp = []; return; }
  if (c.id === S.fam.head || g !== 1) logMsg(S, 'off', `${fullName(S, c)} ${offName(S, o)} — ${dateStr(S.t).replace(/ .*/, '')} 평정 ${PP_N[g]}${g === 0 ? '(다음에도 하면 파직)' : ''}.`);
  // 승진: 상을 받고 1년 이상 근무, 또는 상 두 번 연속
  const months = S.t - c.offT;
  if (g === 2 && (months >= 12 || (last.length === 2 && last[0] === 2))) promote(S, c);
  if (g === 2) S.fam.pres += 0.5;
}
function promote(S, c) {
  const o = OFF[c.off];
  const gate = c.rank === 14 ? (statOf(S, c, 'cheo') + facPow(S, S.fam.fac) / 10 + c.fav / 12 >= 16) : true;
  if (!gate) { logMsg(S, 'off', `${fullName(S, c)} — 중신(종3위) 문턱을 넘지 못했다(처세·주군 세력·총애가 더 있어야 한다).`); return; }
  const nr = c.rank + 1; if (nr > 18) return;
  const next = OFFICES.filter(x => (x.type === o.type || (o.type === 'ji' && x.type === 'mun' && c.gw.includes('mun'))) && nr >= x.r0 && nr <= x.r1 && (!x.from || yearF(S) >= x.from));
  if (!next.length) { if (nr <= o.r1) { c.rank = nr; logMsg(S, 'off', `${fullName(S, c)} — 위계가 ${jo(rankName(nr), '으로', '로')} 오르다.`); } return; }
  const no = next.filter(x => !x.top)[Math.floor(rnd(S) * next.filter(x => !x.top).length)] || next[0];
  if (no.top && rnd(S) > 0.35 + (facPow(S, S.fam.fac) - 50) / 100 + c.fav / 300) return; // 가로 자리는 쉽게 나지 않는다
  c.rank = nr; appoint(S, c, no); S.fam.pres += 1;
}
// 임기 만료: 평정이 좋으면 영전, 아니면 전임
function gwaman(S, c) {
  const good = c.pp.slice(-4).filter(x => x === 2).length, bad = c.pp.slice(-4).filter(x => x === 0).length;
  if (good >= 2 && !bad) { logMsg(S, 'off', `${fullName(S, c)} — 임기를 채우고 치적이 좋아 영전하다.`); promote(S, c); if (S.t - c.offT >= termOf(S, c)) cheJik(S, c, '임기 만료'); }
  else cheJik(S, c, '임기 만료');
}
// 전임: 같은 위계의 다른 자리로. 자리가 없으면 물러난다
function cheJik(S, c, why) {
  const o = OFF[c.off];
  const alt = officeChoices(S, c).filter(x => x.id !== o.id && !x.top && x.r0 <= c.rank && x.r1 >= c.rank - 1);
  if (alt.length && rnd(S) < 0.6 + c.fav / 250) { const no = alt[Math.floor(rnd(S) * alt.length)]; logMsg(S, 'off', `${fullName(S, c)} — ${why}로 ${offName(S, o)}에서 자리를 옮기다.`); appoint(S, c, no); }
  else { dismiss(S, c, why + ' — 다음 자리를 기다림'); (S.cool = S.cool || {})[c.id] = S.t + 3; }
}

// 봉록: 철마다(1·4·7·10월)
function salaryQuarter(S) {
  let s = 0; famChars(S).forEach(c => { if (c.off) s += OFF[c.off].sal / 4; });
  if (s) { S.est.rice += s; S.est.salYr = (S.est.salYr || 0) + s; }
}

// 본거지 회피: 본거지와 우리 땅이 있는 지역에는 영지 관리로 보내지 않는다
function sangpiOk(S, r) { return r !== S.fam.seat && !S.est.land[r]; }

/* ── 직무별 행동(1년에 한 번) ── */
const OFF_ACT = {
  su: {n: '진휼(구휼)', d: '곳간 50석을 풀어 임지 백성에게 죽을 쑤어 먹인다. 평정 +, 명망 +'},
  dae: {n: '정적 고발', d: '다른 편의 가장 센 가문의 비위를 주군께 고한다(교양·주군 세력으로 판단). 성공하면 그 가문 세력 −, 실패하면 밀려남'},
  ijo: {n: '집안 사람 천거', d: '직책 없는 집안 사람(자격 있는)을 자리에 앉힌다. 공정 인사를 하면 어렵고, 들키면 문책'},
  hojo: {n: '재정 개혁안', d: '내정으로 판단. 성공하면 평정 크게 +, 총애 +'},
  mu: {n: '열병', d: '병사를 사열하고 조련한다. 무용으로 판단'},
  geun: {n: '주군 앞 강론', d: '병법서·고전을 강론한다. 교양으로 판단. 성공하면 총애 크게 +'},
  jo: {n: '시무책 진언', d: '내정·교양으로 판단'}
};
function officeAct(S, c) {
  const g = grpOf(c); if (!g) return '관직이 없습니다';
  if (S.cool && S.cool['oa' + c.id] > S.t) return '직무 행동은 1년에 한 번';
  (S.cool = S.cool || {})['oa' + c.id] = S.t + 12;
  const r = (k, d) => statOf(S, c, k) + ri(S, 0, 8) >= d;
  if (g === 'su') { if (S.est.rice < 50) return '곳간이 모자랍니다'; S.est.rice -= 50; c.merit += 4; S.fam.pres += 1.5; if (S.est.land[c.post]) fmOf(S, c.post).mood += 8; logMsg(S, 'off', `${jo(fullName(S, c), '이', '가')} ${regionName(c.post)}에서 죽을 쑤어 백성을 구하다.`); return ''; }
  if (g === 'dae') {
    const tgt = CLANS.filter(C => !C.royal && clanFacAt(C, yearF(S)) !== S.fam.fac).sort((a, b) => S.clans[b.id].pw - S.clans[a.id].pw)[0];
    if (!tgt) return '고발할 상대가 없습니다';
    if (statOf(S, c, 'hak') + facPow(S, S.fam.fac) / 10 + ri(S, 0, 8) >= 17) { S.clans[tgt.id].pw *= 0.85; S.fam.rel[tgt.id] = (S.fam.rel[tgt.id] || 0) - 20; c.merit += 6; S.fam.pres += 2; if (playerFacOk(S)) facAdj(S, S.fam.fac, 2); logMsg(S, 'off', `${jo(fullName(S, c), '이', '가')} ${tgt.n} 집안 중신의 비위를 고해 물러나게 하다.`); return ''; }
    S.fam.rel[tgt.id] = (S.fam.rel[tgt.id] || 0) - 15; dismiss(S, c, `${tgt.n} 고발이 역풍을 맞음`, rnd(S) < 0.3 ? 12 : 0); return '고발이 받아들여지지 않고 도리어 밀려났다';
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
  if (g === 'geun') { if (r('hak', 15)) { c.fav += 15; c.merit += 4; logMsg(S, 'off', `${fullName(S, c)}의 강론에 주군이 크게 기뻐하다.`); return ''; } return '강의가 무난했습니다'; }
  if (r('jeong', 14) || r('hak', 15)) { c.merit += 6; S.fam.pres += 1; return ''; }
  return '진언이 묵살되었습니다';
}

/* ── 메쓰케 감찰 사건 ── */
function amhaengView(S, q) {
  const c = S.chars[q.c]; if (!c || !isAlive(c) || !c.off || grpOf(c) !== 'su') return null;
  offInit(S, c);
  const ga = c.pol.s === 'ga', gw = c.pol.f === 'ganhwal';
  const clean = () => { if (!ga && (gw || rnd(S) < 0.7 + statOf(S, c, 'jeong') * 0.01)) { c.merit += 5; S.fam.pres += 2; if (c.pol.s === 'cheong') { c.rank = Math.min(18, c.rank + 1); return '메쓰케가 치적을 높이 사 위계를 올려 주도록 아뢰었다(선정 포상).'; } return '메쓰케는 흠을 찾지 못했다.'; }
    const ex = ga ? 24 : 0; dismiss(S, c, ga ? '메쓰케 감찰로 파직·곳간 봉인' : '대관의 비리로 문책', ex); if (ga) S.est.rice -= Math.min(S.est.rice * 0.5, (c.take || 0) * 0.5); S.fam.pres = Math.max(0, S.fam.pres - (ga ? 6 : 2)); return ga ? '곳간이 봉인되고 파직되었다. 거둔 재물 일부를 토해 냈다.' : '대관의 농간이 드러나 책임을 졌다.'; };
  return {title: `메쓰케 감찰 — ${fullName(S, c)}(${offName(S, OFF[c.off])})`,
    text: `${regionName(c.post)}에 주군의 메쓰케(감찰)가 남몰래 들어와 마을을 살폈다는 소문이 돈다. 곧 장부를 보자고 할 것이다. 지금 방침은 '${POLICY.su[c.pol.s].n}', 일곱 일 중 '${CHILSA[c.pol.f].n}'에 힘쓰고 있다.`,
    choices: [
      {t: '장부를 그대로 보인다', d: ga ? '가렴주구가 드러난다' : '내정·방침으로 판단', fn: clean},
      {t: '메쓰케를 매수한다(150석)', d: '지략으로 판단. 실패하면 추방', dis: S.est.rice < 150 ? '곳간이 모자랍니다' : '', fn: () => { S.est.rice -= 150; if (statOf(S, c, 'mo') + ri(S, 0, 8) >= 15) return '메쓰케가 눈감아 주었다.'; dismiss(S, c, '메쓰케 매수 시도', 36); S.fam.pres = Math.max(0, S.fam.pres - 8); return '매수가 드러나 추방되었다.'; }},
      {t: '대관에게 죄를 떠넘긴다', d: '처세로 판단', fn: () => { if (statOf(S, c, 'cheo') + ri(S, 0, 8) >= 14) { c.merit -= 2; return '대관 몇이 벌을 받고 넘어갔다.'; } return clean(); }}
    ]};
}
// 가뭄 사건(농사)
function droughtView(S, q) {
  const z = q.z, D = DO_INFO[z];
  return {title: `가뭄 — ${D.n}`, text: `${D.n}에 스무 날째 비가 오지 않는다. 논이 갈라지고 모가 타들어 간다. 마을 오토나(장로)들이 절과 신사에서 비를 빌자고 하고, 일꾼들은 물길을 내자고 한다.`, choices: [
    {t: '비를 비는 기도를 올린다(20석)', d: '명망 +1. 비가 올지는 하늘에 달렸다', fn: () => { S.est.rice -= 20; S.fam.pres += 1; if (rnd(S) < 0.45) { S.crop[z].dry = 0; S.crop[z].cond = Math.min(1, S.crop[z].cond + 0.05); return '사흘 뒤 단비가 내렸다.'; } return '비는 오지 않았다.'; }},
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
    return {title: `농민 잇키 — ${regionName(q.r)}`, text: `${regionName(q.r)}의 백성들이 ${f.mode === 'doji' ? '흉년에도 그대로인 정액 연공' : `무거운 연공(${Math.round(f.rent * 100)}%)`}과 대관의 수탈에 항의해 마을 단위로 들고일어났다.`, choices: [
      {t: '연공을 낮춘다', d: '이 지역 연공 −10%p(정률) 또는 정률로 돌린다, 민심 +20', fn: () => { if (f.mode === 'doji') f.mode = 'byeong'; f.rent = Math.max(0.3, f.rent - 0.1); f.mood += 20; return ''; }},
      {t: '주군에게 진압을 청한다', d: '처세로 판단', fn: () => { if (roll(S, H(S), 'cheo', 11)) { f.mood -= 5; return '진압되었다.'; } loseRice(S, 0.15); f.mood -= 5; addPres(S, -2); return '곳간이 털렸다.'; }}]};
  }
  return _evView0(S, q);
};
