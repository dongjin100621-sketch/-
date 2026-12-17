'use strict';
/* 전국 가문기 — 군사·다스림 화면(war.js·rule.js). ui.js의 도움 함수(esc·chip·pct·n1)를 쓴다. */

ICON_PATHS.rule = ICON_PATHS.gov;

function tabWar() {
  const S = Game.S, M = milOf(S), T = troopsOf(S), y = yearF(S);
  const P = milPower(S, 1, cmdList(S)[0]), idx = P.p / expectPow(S);
  const foreign = Object.keys(S.est.land).filter(r => { const L = lordOfRegion(r, y); return L !== S.fam.fac && L !== 'misc' && S.fam.fac !== 'misc'; });
  const raidY = 1 - Math.pow(1 - raidChance(S), 12);
  let h = `<div class="card hl"><h3>군사 <span class="dim small">주군 ${esc(facN(S.fam.fac))} · 석고 ${n1(kokuOf(S))}석</span></h3><div class="kpis">
    <div><em>병력</em><b>${T.tot}명</b></div><div><em>철포</em><b>${M.teppo}정</b></div><div><em>군마</em><b>${Math.min(horseN(S), Math.round(T.tot * 0.3))}필</b></div>
    <div><em>무구</em><b>${esc(MIL_ARM[M.arm].n)}</b></div><div><em>훈련</em><b>${Math.round(M.drill)}</b></div><div><em>성</em><b>${esc(CASTLE_LV[M.castle].n)}</b></div>
    <div><em>주군의 신임</em><b class="${M.fav < 25 ? 'bad' : M.fav >= 70 ? 'good' : ''}">${Math.round(M.fav)}</b></div><div><em>공훈 · 감장</em><b>${M.merit}급 · ${M.kanjo}장</b></div>
    <div><em>전력 지수</em><b class="${idx < 0.8 ? 'bad' : idx > 1.4 ? 'good' : ''}" title="석고에 걸맞은 병력을 1로 본 값">${n1(idx)}</b></div><div><em>약탈 위험</em><b class="${raidY > 0.08 ? 'bad' : ''}">해마다 ${pct(raidY)}</b></div></div>
    ${M.camp ? `<p class="small"><span class="bad">출진 중</span>: ${esc(M.camp.n)} — ${esc(jo(cmdName(S, M.camp.cmd), '이', '가'))} 이끈다. ${Math.max(0, M.camp.end - S.t)}개월 뒤 귀환.</p>` : ''}
    <table class="tbl small"><tr><th>병력</th><th class="r">명</th><th></th></tr>
      <tr><td>군역 동원(농병)</td><td class="r">${T.levy}</td><td class="dim">석고 100석에 3명 남짓 · 민심에 따라${y >= 1588 ? ' · 도수령(1588) 뒤 병농 분리로 줄었다' : ''}</td></tr>
      <tr><td>게닌</td><td class="r">${T.genin}</td><td class="dim">게닌의 4분의 1</td></tr>
      <tr><td>가신의 종자</td><td class="r">${T.kas}</td><td class="dim">가신마다 녹봉에 따라</td></tr>
      <tr><td>상비 아시가루</td><td class="r">${T.ashi}</td><td class="dim">고용(해마다 한 명에 2석)</td></tr>
      <tr><td>일족 무사</td><td class="r">${T.fam}</td><td class="dim">16~59세 남자</td></tr></table>
    <p class="small dim">주군이 싸움에 나서면 군역으로 불려 간다. 승패는 역사대로 흐르지만, 우리 집안의 공훈·사상자·은상(쌀·지행 가증)은 병력·무구·훈련·철포·군마와 대장의 무예·지략으로 정해진다. 군역을 거듭 피하면 개역(땅 몰수)을 당할 수 있다.</p></div>`;
  // 병력·무구
  const nextA = MIL_ARM[M.arm + 1], tpp = teppoPrice(S), trainC = T.tot * 0.03;
  h += `<div class="card"><h3>병력·무구</h3>
    <div class="bl"><div class="bl-main"><b>상비 아시가루 ${M.ashi}명</b><span class="small dim">한 명에 들일 때 2석, 해마다 2석. 농사철에도 빠지지 않는 병사</span></div><div class="bl-btns"><button class="btn xs" data-a="ashi" data-v="10">+10(20석)</button><button class="btn xs ghost" data-a="ashi" data-v="-10" ${M.ashi < 10 ? 'disabled' : ''}>−10</button></div></div>
    <div class="bl"><div class="bl-main"><b>철포 ${M.teppo}정</b><span class="small dim">${y < 1549 ? '1549년 무렵부터 사카이·구니토모·네고로에서 산다' : `한 정 ${n1(tpp)}석 · 해마다 화약·납 0.25석. 많을수록, 철포 대장이 있을수록 강하다`}</span></div><div class="bl-btns"><button class="btn xs" data-a="teppo" data-v="5" ${y < 1549 ? 'disabled' : ''}>+5(${n1(tpp * 5)}석)</button><button class="btn xs ghost" data-a="teppo" data-v="20" ${y < 1549 ? 'disabled' : ''}>+20</button></div></div>
    <div class="bl"><div class="bl-main"><b>무구: ${esc(MIL_ARM[M.arm].n)}</b><span class="small dim">${esc(MIL_ARM[M.arm].d)}${nextA ? ` → 다음: ${esc(nextA.n)}${nextA.y0 && y < nextA.y0 ? `(${nextA.y0}년~)` : ''} — ${esc(nextA.d)}` : ''}</span></div><div class="bl-btns">${nextA ? `<button class="btn xs" data-a="arm" ${nextA.y0 && y < nextA.y0 ? 'disabled' : ''}>갖추기(${n1(armCost(S, M.arm + 1))}석)</button>` : ''}</div></div>
    <div class="bl"><div class="bl-main"><b>훈련 ${Math.round(M.drill)} ${M.train ? '<span class="good">조련 중</span>' : ''}</b><span class="small dim">조련하면 달마다 +4(달마다 ${n1(trainC)}석). 쉬면 30까지 떨어진다${kashinRole(S, 'bushou') ? ' — 사무라이 대장이 덜 떨어지게 한다' : ''}</span></div><div class="bl-btns"><button class="btn xs ${M.train ? 'on' : 'ghost'}" data-a="train" data-v="${M.train ? 0 : 1}">${M.train ? '그만둔다' : '조련한다'}</button></div></div>
    <p class="small dim">군마는 영지의 목장에서 기른 말을 쓴다(병력의 30%까지). 지난해 군사비는 장부의 '군사' 칸에 있다.</p></div>`;
  // 성
  const nxt = CASTLE_LV[M.castle + 1], cb = castleBlock(S);
  h += `<div class="card"><h3>성 <span class="dim small">${esc(regionName(S.fam.seat))}</span></h3>
    <p class="small">${CASTLE_LV.map((L, i) => `<span class="chip sm ${i <= M.castle ? 'gold' : ''}" title="${esc(L.d)} · 방어 ×${L.def}">${esc(L.n)}</span>`).join(' ')}</p>
    <p class="small">지금: <b>${esc(CASTLE_LV[M.castle].n)}</b> — ${esc(CASTLE_LV[M.castle].d)} (농성·피난 방어 ×${CASTLE_LV[M.castle].def})</p>
    ${M.cq ? `<div class="facrow"><span>${esc(CASTLE_LV[M.cq.lv].n)} 공사</span><span class="bar"><i style="width:${(1 - M.cq.left / CASTLE_LV[M.cq.lv].mo) * 100}%"></i></span><b>${M.cq.left}개월 남음</b></div>` : nxt ? `<div class="bl"><div class="bl-main"><b>${esc(nxt.n)}</b><span class="small dim">${esc(nxt.d)} · ${nxt.c}석(40% 먼저, 나머지는 ${nxt.mo}개월에 나눠) · 방어 ×${nxt.def}${nxt.koku ? ` · 석고 ${nxt.koku}석 이상` : ''}</span>${cb ? `<span class="small bad">${esc(cb)}</span>` : ''}</div><div class="bl-btns"><button class="btn xs" data-a="castle" ${cb ? 'disabled' : ''}>쌓기</button></div></div>` : ''}
    <p class="small dim">성은 본거지를 지킨다. 적이 우리 땅으로 쳐들어올 때 농성할 수 있고, 약탈 때 마을 사람을 피난시키면 피해가 준다. 성하정은 성의 단계만큼 키울 수 있다(다스림). 1615년 일국일성령으로 다이묘의 거성 말고는 헐린다.</p></div>`;
  // 가신
  const RL = Object.entries(KASHIN_ROLE).filter(([k, R]) => !R.y0 || y >= R.y0);
  const ron = roninPool(S);
  h += `<div class="card"><h3>가신 <span class="dim small">${M.kashin.length}/${kashinCap(S)}명 · 석고 300석마다 한 명</span></h3>
    ${M.kashin.length ? M.kashin.map(k => `<div class="bl"><div class="bl-main"><b>${esc(k.n)} <span class="dim small">${Math.floor((S.t - k.b) / 12)}세</span></b><span class="small">무예 ${k.mu} · 정사 ${k.jeong} · 지략 ${k.mo} · 녹봉 ${k.sal}석/년 · 충성 <b class="${k.loy < 30 ? 'bad' : k.loy >= 70 ? 'good' : ''}">${Math.round(k.loy)}</b></span>
      <div class="seg">${RL.map(([rk, R]) => `<button class="btn xs ${k.role === rk ? 'on' : 'ghost'}" data-a="krole" data-v="${k.id}" data-k="${rk}" title="${esc(R.d)}">${esc(R.n)}</button>`).join('')}</div></div>
      <div class="bl-btns"><button class="btn xs ghost" data-a="kgift" data-v="${k.id}" title="충성 +12">예물(30석)</button><button class="btn xs ghost" data-a="kfire" data-v="${k.id}">내보냄</button></div></div>`).join('') : '<p class="small dim">아직 가신이 없다.</p>'}
    <p class="small dim">${Object.values(KASHIN_ROLE).map(R => `${R.n}: ${R.d}`).join(' · ')}. 녹봉을 못 주거나 충성이 바닥이면 집안을 떠난다(출분).</p>
    <h4>떠도는 낭인 <span class="dim small">해마다 바뀐다</span></h4>
    ${ron.length ? ron.map(k => `<div class="bl"><div class="bl-main"><b>${esc(k.n)} <span class="dim small">${Math.floor((S.t - k.b) / 12)}세</span></b><span class="small">무예 ${k.mu} · 정사 ${k.jeong} · 지략 ${k.mo} · 바라는 녹봉 ${k.sal}석/년</span></div><div class="bl-btns"><button class="btn xs" data-a="khire" data-v="${k.id}" ${M.kashin.length >= kashinCap(S) ? 'disabled' : ''}>등용(${Math.round(k.sal / 2)}석)</button></div></div>`).join('') : '<p class="small dim">올해는 찾아온 낭인이 없다.</p>'}</div>`;
  // 사전
  const tg = privTargets(S);
  h += `<div class="card"><h3>이웃 국인 치기 <span class="dim small">사전(私戰)</span></h3>
    ${y >= 1587 ? '<p class="small">1587년 총무사령(惣無事令) 뒤로 사사로운 싸움은 금지되었다.</p>' : `<table class="tbl small"><tr><th>지역</th><th>영주</th><th class="r">적 병력(어림)</th><th></th></tr>${tg.map(r => { const b = privBlock(S, r); return `<tr><td class="click" data-a="region" data-v="${r}">${esc(regionName(r))}</td><td>${esc(facN(lordOfRegion(r, y)))}</td><td class="r">${privFoe(S, r)}명</td><td class="r"><button class="btn xs ${b ? 'ghost' : ''}" data-a="priv" data-v="${r}" ${b ? `disabled title="${esc(b)}"` : ''}>친다</button></td></tr>`; }).join('')}</table>
    <p class="small dim">이기면 그 지역 땅을 빼앗는다(새 땅 민심 35). 같은 주군 아래 국인을 치면 주군의 신임 −10. 한 해에 한 번, 군량은 병사 한 명에 0.08석.</p>`}</div>`;
  // 싸움 기록
  const HI = M.hist.slice(-10).reverse();
  const RT = {W: '승', '=': '무승부', L: '패', X: '퇴각'};
  h += `<div class="card"><h3>싸움 기록</h3>${HI.length ? `<table class="tbl small"><tr><th>때</th><th>싸움</th><th>결과</th><th class="r">병력</th><th class="r">사상</th><th class="r">수급</th></tr>${HI.map(x => `<tr><td>${yearOf(x.t)}.${monthOf(x.t)}</td><td>${esc(x.n)}</td><td class="${x.res === 'W' ? 'good' : x.res === 'L' || x.res === 'X' ? 'bad' : ''}">${RT[x.res]}</td><td class="r">${x.n0}</td><td class="r">${x.lost}</td><td class="r">${x.kubi}</td></tr>`).join('')}</table>` : '<p class="small dim">아직 싸움에 나간 적이 없다.</p>'}
    ${foreign.length ? `<p class="small">다른 다이묘가 다스리는 구니의 땅 ${foreign.reduce((a, r) => a + S.est.land[r], 0)}단(${foreign.length}곳) — 그 다이묘가 반제(半濟)로 수입의 4분의 1을 가져간다.</p>` : ''}</div>`;
  return h;
}

function tabRule() {
  const S = Game.S, R = ruleOf(S), y = yearF(S), cl = milOf(S).castle;
  const ti = townInc(S), si = sekiInc(S);
  let mi = 0; MINES.forEach(X => { const I = mineInfo(S, X); if (I.lv && I.own >= 30) mi += I.inc; });
  const L = S.est.ledger[S.est.ledger.length - 1];
  let h = `<div class="card hl"><h3>영지 다스림 <span class="dim small">${esc(regionName(S.fam.seat))} 본거지</span></h3><div class="kpis">
    <div><em>치안</em><b class="${R.peace < 40 ? 'bad' : R.peace >= 70 ? 'good' : ''}">${Math.round(R.peace)}</b></div><div><em>성하정</em><b>${esc(TOWN_LV[R.town])}</b></div>
    <div><em>상업 수입</em><b>${fmtRice(S, ti)}/년</b></div><div><em>관소 수입</em><b>${fmtRice(S, si)}/년</b></div><div><em>광산 수입</em><b>${fmtRice(S, mi)}/년</b></div>
    <div><em>검지 보정</em><b>×${n1(R.kmul)}</b></div><div><em>평균 민심</em><b class="${S.est.mood < 35 ? 'bad' : ''}">${Math.round(S.est.mood)}</b></div><div><em>지난해 수지</em><b>${L && L.rule != null ? fmtRice(S, L.rule) : '—'}</b></div></div>
    <p class="small dim">치안이 40 아래면 먼 땅의 새는 몫이 늘고 약탈이 잦아진다. 순찰·군다이·가법이 치안을 올리고, 영지가 전란에 휩싸이면 떨어진다.</p></div>`;
  // 성하정
  const tb = townBlock(S), nl = R.town + 1;
  h += `<div class="card"><h3>성하정(城下町)</h3>
    <p class="small">${TOWN_LV.slice(1).map((n, i) => `<span class="chip sm ${i + 1 <= R.town ? 'gold' : ''}">${esc(n)}</span>`).join(' ')}</p>
    <p class="small">상인·장인을 성 아래로 불러 모은다. 단계마다 상업 수입(석고에 비례)과 동원 병력 +4%, 명망 +1. 성의 단계만큼 키울 수 있다(지금 성: ${esc(CASTLE_LV[cl].n)}).</p>
    ${R.tq ? `<div class="facrow"><span>${esc(TOWN_LV[R.tq.lv])}</span><span class="bar"><i style="width:${(1 - R.tq.left / TOWN_MO[R.tq.lv]) * 100}%"></i></span><b>${R.tq.left}개월 남음</b></div>` : nl < TOWN_LV.length ? `<div class="bl"><div class="bl-main"><b>${esc(TOWN_LV[nl])}</b><span class="small dim">${TOWN_COST[nl]}석(절반 먼저) · ${TOWN_MO[nl]}개월</span>${tb ? `<span class="small bad">${esc(tb)}</span>` : ''}</div><div class="bl-btns"><button class="btn xs" data-a="town" ${tb ? 'disabled' : ''}>일구기</button></div></div>` : ''}
    <h4>시장 정책</h4><div class="seg">
      <button class="btn xs ${R.raku ? 'on' : 'ghost'}" data-a="rset" data-k="raku" data-v="${R.raku ? 0 : 1}" ${y < 1549 || !R.town ? 'disabled' : ''} title="자(座)의 독점과 시장세를 없앤다. 상업 수입 ×1.5">라쿠이치·라쿠자 ${R.raku ? '폄' : '안 폄'}</button>
      <button class="btn xs ${R.seki ? 'on' : 'ghost'}" data-a="rset" data-k="seki" data-v="${R.seki ? 0 : 1}" ${sekiBan(S) && !R.seki ? 'disabled' : ''} title="길목에 관소를 두고 통행세를 받는다. 상업 수입 ×0.85, 민심이 조금씩 준다">관소 ${R.seki ? '둠' : '없음'}</button></div>
    <p class="small dim">라쿠이치령은 1549년 롯카쿠 가문의 이시데라 신이치가 이른 예이고, 노부나가가 아즈치에서 넓혔다. 관소는 1568년 뒤 오다 쪽, 1590년 뒤 전국에서 없어진다.</p></div>`;
  // 정무
  const H0 = head(S), kj = kashinRole(S, 'kanjo'), karo = kashinRole(S, 'karo');
  const kb = yearOf(S.t) - R.kenchiY < 10 ? `다음 ${R.kenchiY + 10}년` : (statOf(S, H0, 'jeong') < 8 && !kj ? '정사 8 또는 간조 부교' : '');
  const lb = R.law ? '' : statOf(S, H0, 'jeong') < 9 && !(karo && karo.jeong >= 10) ? '정사 9 또는 정사 10 넘는 가로' : '';
  const row = (t, d, btn) => `<div class="bl"><div class="bl-main"><b>${t}</b><span class="small dim">${d}</span></div><div class="bl-btns">${btn}</div></div>`;
  h += `<div class="card"><h3>정무</h3>
    ${row(`가법(분국법) ${R.law ? '<span class="good">정함</span>' : ''}`, '연공·소송·싸움의 법도를 정한다. 민심 +5, 치안 +10, 새는 몫 −10%, 가신 다툼을 공평하게 다룬다', R.law ? '' : `<button class="btn xs" data-a="law" ${lb ? `disabled title="${esc(lb)}"` : ''}>정한다(60석)</button>${lb ? `<span class="small bad">${esc(lb)}</span>` : ''}`)}
    ${row(`길·다리: ${esc(ROAD_LV[R.roads])}`, '먼 땅의 새는 몫 −12%/단계, 상업 수입 +10%/단계', R.roads < 2 ? `<button class="btn xs" data-a="road">${esc(ROAD_LV[R.roads + 1])}(${ROAD_COST[R.roads + 1]}석)</button>` : '')}
    ${row(`자체 검지(사시다시) <span class="dim small">×${n1(R.kmul)}</span>`, '농민이 숨긴 논밭을 찾아 장부에 올린다. 연공 +4~8%(최대 ×1.2), 모든 땅 민심 −10. 10년에 한 번', `<button class="btn xs" data-a="skenchi" ${kb ? `disabled title="${esc(kb)}"` : ''}>잰다(${kenchiCost(S)}석)</button>${kb ? `<span class="small dim">${esc(kb)}</span>` : ''}`)}
    ${row('절·신사 기진', '민심 +4, 치안 +5, 명망 +1. 한 해에 한 번', `<button class="btn xs" data-a="kishin" ${S.t - R.kishinT < 12 ? 'disabled' : ''}>기진(50석)</button>`)}
    ${row(`순찰 ${R.patrol ? '<span class="good">도는 중</span>' : ''}`, `아시가루가 길목을 돈다. 치안 +3/월, 달마다 ${n1(patrolCost(S))}석`, `<button class="btn xs ${R.patrol ? 'on' : 'ghost'}" data-a="rset" data-k="patrol" data-v="${R.patrol ? 0 : 1}">${R.patrol ? '그만둔다' : '돈다'}</button>`)}
    ${R.funyu ? `<p class="small">절의 불입(不入) 특권 ${R.funyu}곳 — 영지 수입 −${R.funyu * 2}%.</p>` : ''}
    <p class="small dim">가신의 역할(군사 탭): 가로는 민심과 새는 몫, 간조 부교는 수입과 검지, 군다이는 치안을 맡는다.</p></div>`;
  // 광산
  h += `<div class="card"><h3>광산</h3><p class="small dim">그 지역에 우리 땅이 30단 넘게 있으면 채굴을 맡을 수 있다(영지 탭에서 땅을 산다). 1590년 뒤 도요토미·도쿠가와가 다스리는 곳은 직할이 되어 몫이 절반으로 준다.</p>
    ${MINES.map(X => { const I = mineInfo(S, X), lv = I.lv, nx = lv + 1; const b = !I.open ? `${X.y0}년~` : I.own < 30 ? `${X.r} 땅 ${I.own}/30단` : lv >= 3 ? '' : S.est.rice < MINE_COST[nx] ? '곳간 모자람' : ''; return `<div class="bl"><div class="bl-main"><b>${esc(X.n)} <span class="dim small">${esc(X.ore)} · ${lv ? `${'■'.repeat(lv)}${'□'.repeat(3 - lv)}` : '손대지 않음'}</span></b><span class="small dim">${esc(X.d)}${lv ? ` · 해마다 ${fmtRice(S, I.inc)}` : ''}${I.direct ? ' · 직할(절반)' : ''}</span></div><div class="bl-btns">${I.r ? `<button class="btn xs ghost" data-a="region" data-v="${I.r}">${esc(X.r)}</button>` : ''}${lv < 3 ? `<button class="btn xs" data-a="mine" data-v="${X.k}" ${b ? `disabled title="${esc(b)}"` : ''}>${lv ? '넓히기' : '캐기'}(${MINE_COST[nx]}석)</button>` : ''}${b && lv < 3 ? `<span class="small dim">${esc(b)}</span>` : ''}</div></div>`; }).join('')}</div>`;
  return h;
}

/* ── 입력 ── main.js의 act가 모르는 동작은 socAct로 넘어온다 */
const _socActW = typeof socAct === 'function' ? socAct : null;
socAct = function (S, a, d) {
  const M = S.mil;
  switch (a) {
    case 'ashi': return hireAshi(S, +d.v);
    case 'teppo': return buyTeppo(S, +d.v);
    case 'arm': return upArm(S);
    case 'train': M.train = +d.v; return '';
    case 'castle': return buildCastle(S);
    case 'krole': return setRole(S, d.v, d.k);
    case 'kgift': return giveKashin(S, d.v);
    case 'kfire': return fireKashin(S, d.v);
    case 'khire': return hireKashin(S, d.v);
    case 'priv': return privWar(S, d.v);
    case 'town': return buildTown(S);
    case 'rset': return setRule(S, d.k, +d.v);
    case 'law': return makeLaw(S);
    case 'road': return buildRoad(S);
    case 'skenchi': return selfKenchi(S);
    case 'kishin': return kishin(S);
    case 'mine': return mineUp(S, d.v);
  }
  return _socActW ? _socActW(S, a, d) : '';
};
