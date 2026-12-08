'use strict';
/* 자본의 대륙 — 개인·증권·부동산 화면 */

const GOALS = {
  rich: {n: '최고 부호', d: '2026년 12월에 부호 순위 1위(개인 순자산)'},
  corp: {n: '최대 기업', d: '2026년 12월에 내 회사가 기업 순위(자산) 1위'},
  free: {n: '자유 경영', d: '정해진 목표 없이 끝까지 경영'}
};
const SAL_LV = ['무급', '소박하게', '보통', '넉넉하게'];

/* ── 상단 막대(개인) ── */
function personTopHTML(S) {
  const me = S.me; if (!me) return '';
  const nw = netWorth(S);
  return `<span title="개인 현금(대출 ${money(me.debt)})">${ico('purse')}<em>개인 현금</em><b class="${me.cash < 0 ? 'bad' : ''}">${money(me.cash)}</b></span>
    <span title="개인 순자산 = 현금 + 주식 + 부동산 + 내 회사 지분 − 개인 빚">${ico('worth')}<em>순자산</em><b class="gold">${money(nw)}</b></span>
    <span title="부호 순위(개인 순자산)">${ico('rank')}<em>부호</em><b>${richRank(S)}위</b></span>`;
}

/* ── 창업 카드(회사가 없을 때 회사 탭 등에 나온다) ── */
function foundCardHTML(S) {
  const me = S.me, ui = UI.found || (UI.found = {ct: 'trade', hq: 'ny-manhattan', cap: 0.6, n: ''});
  const cap = Math.max(0, me.cash * ui.cap), blk = foundBlock(S, cap), ct = CT[ui.ct];
  const yf = yearF(S);
  return `<div class="card"><h2>회사 세우기</h2>
    <p class="small">지금은 회사가 없는 개인 투자자입니다. 개인 돈을 자본금으로 넣어 회사를 세우면 공장 짓기·인가·연구·수주 같은 경영 기능이 열립니다.
    공장은 주지 않습니다. 이미 널리 퍼진 기술(인공지능 기업이 쓴 지 5년 넘은 기술)은 갖고 시작합니다. 회사가 무너져도 유한 책임이라 개인 재산은 남습니다.</p>
    <label class="small">회사 이름 <input id="fName" maxlength="12" value="${esc(ui.n || '')}" placeholder="애틀랜틱" autocomplete="off"></label>
    <h4>업종</h4><div class="seg">${CTYPES.map(c => `<button class="btn sm ${ui.ct === c.id ? 'on' : 'ghost'}" data-a="fSet" data-k="ct" data-v="${c.id}" title="${esc(c.desc)}">${esc(c.n)}</button>`).join('')}</div>
    <p class="small dim">${esc(ct.desc)} · 처음 인가: ${ct.types.map(t => esc(BT[t].n)).join('·')} · <span class="gold">${esc(ct.bonus)}</span></p>
    <h4>본사</h4><div class="seg">${HQ_CHOICES.filter(u => zoneOpen(U[u].z, yf)).map(u => `<button class="btn sm ${ui.hq === u ? 'on' : 'ghost'}" data-a="fSet" data-k="hq" data-v="${u}">${esc(U[u].n)}</button>`).join('')}</div>
    <h4>자본금</h4><div class="seg">${[0.25, 0.5, 0.6, 0.8, 1].map(k => `<button class="btn sm ${ui.cap === k ? 'on' : 'ghost'}" data-a="fSet" data-k="cap" data-v="${k}">개인 현금 ${Math.round(k * 100)}%</button>`).join('')}</div>
    <p>자본금 <b>${money(cap)}</b> ${blk ? `<span class="bad small">${esc(blk)}</span>` : ''}</p>
    <button class="btn" data-a="found" ${blk ? 'disabled' : ''}>창업하기</button></div>`;
}

/* ── 탭: 개인 ── */
function tabMe() {
  const S = Game.S, me = S.me, P = S.cos.p, yf = yearF(S);
  const p = mePerson(S), nw = netWorth(S), lim = loanLimit(S);
  let h = `<div class="card"><div class="row-between"><h2>${esc(p.n)} <span class="dim small">${age(S, p)}세 · ${me.gen}대 · 능력 ${p.ab}/5</span></h2>${chip(GOALS[me.goal].n, GOALS[me.goal].d, 'gold')}</div>
    <p class="small">${p.tr.map(k => chip(TRAITS[k].n, TRAITS[k].d || '')).join(' ')}</p>
    <div class="kpis">
      <div><em>순자산</em><b class="gold">${money(nw)}</b><span class="small dim">부호 ${richRank(S)}위</span></div>
      <div><em>개인 현금</em><b class="${me.cash < 0 ? 'bad' : ''}">${money(me.cash)}</b></div>
      <div><em>주식</em><b>${money(stockValue(S))}</b><span class="small dim">${Object.keys(me.stk).length}종목</span></div>
      <div><em>부동산</em><b>${money(reValue(S))}</b><span class="small dim">${me.re.reduce((a, x) => a + x.n, 0)}채</span></div>
      <div><em>내 회사 지분</em><b>${money(companyStakeValue(S))}</b><span class="small dim">${founded(S) ? `${esc(P.n)} ${P.family.toFixed(1)}%` : '회사 없음'}</span></div>
      <div><em>개인 빚</em><b class="${me.debt > lim ? 'bad' : ''}">${money(me.debt)}</b><span class="small dim">한도 ${money(lim)} · 연 ${loanRate(S).toFixed(1)}%</span></div>
    </div>
    <canvas class="chart" data-ch="nw" height="120"></canvas>
    <div class="btns">
      <button class="btn sm" data-a="meBorrow" data-v="0.5" ${lim - me.debt <= 1 ? 'disabled' : ''}>대출(남은 한도 절반)</button>
      <button class="btn sm ghost" data-a="meRepay" ${me.debt <= 0 || me.cash <= 0 ? 'disabled' : ''}>빚 갚기</button>
    </div>
    <p class="small dim">담보 대출 한도: 주식 ${Math.round(stepK(MARGIN_LTV, yf) * 100)}% (1934년 증권거래법 뒤 연준 증거금 규정) · 부동산 ${Math.round(stepK(MORT_LTV, yf) * 100)}% (1934년 연방 주택청 뒤 장기 대출). 한도를 넘으면 담보 주식을 강제로 팝니다(마진 콜).</p></div>`;
  UI.charts.nw = cv => drawLine(cv, [{d: me.hist.map(x => x.nw), c: getVar('--gold')}, {d: me.hist.map(x => x.co), c: getVar('--violet') || '#a08cff', w: 1}], {x0: me.hist.length ? START_YEAR + Math.floor(me.hist[0].t / 12) : '', x1: START_YEAR + Math.floor(S.t / 12)});
  // 소득·세금
  const Y = me.incY;
  h += `<div class="card"><h3>소득과 세금 <span class="dim small">연방 소득세 최고 ${Math.round(stepK(TAX_TOP, yf) * 100)}% · 장기 양도세 ${Math.round((yf >= 1922 ? stepK(TAX_CG, yf) : stepK(TAX_TOP, yf)) * 100)}% (근사)</span></h3>
    <table class="tbl small"><tr><th></th><th class="r">올해(진행 중)</th><th class="r">${Y ? Y.y + '년' : '지난해'}</th></tr>
    ${[['배당', 'div'], ['임대료(순)', 'rent'], ['대표 급여', 'sal'], ['이자', 'int'], ['양도 손익', 'cg']].map(([n, k]) => `<tr><td>${n}</td><td class="r ${cls(me.inc[k])}">${money(me.inc[k])}</td><td class="r">${Y ? money(Y[k]) : '-'}</td></tr>`).join('')}
    <tr><td>세금</td><td class="r dim">12월에 냄</td><td class="r bad">${Y ? money(Y.tax) : '-'}</td></tr></table>
    <p class="small dim">세율은 소득 구간을 단순화해 최고 세율의 75%를 일반 소득에 매깁니다. 1913년 수정 헌법 16조 전에는 남북 전쟁 소득세(1862~1872)를 빼면 소득세가 없습니다. 생활비로 달마다 ${money(S.nat.wage * 6)}을(를) 씁니다.</p></div>`;
  // 회사
  if (!founded(S)) h += foundCardHTML(S);
  else {
    const sb = sellCoBlock(S), v = coVal(S, P);
    h += `<div class="card"><h3>내 회사 — ${esc(P.n)} <span class="dim small">${P.listed ? '상장' : '비상장'} · 기업 가치 ${money(v)} · 내 지분 ${P.family.toFixed(1)}%</span></h3>
      <p class="small">대표 급여 ${SAL_LV.map((n, i) => `<button class="btn xs ${me.salLv === i ? 'on' : 'ghost'}" data-a="salLv" data-v="${i}">${n}</button>`).join(' ')} <span class="dim">월 ${money(salaryOf(S))} (회사 비용, 개인 소득)</span></p>
      <div class="btns">
        <button class="btn sm" data-a="inject" data-v="0.1" ${me.cash <= 0 ? 'disabled' : ''}>출자: 개인 현금 10%</button>
        <button class="btn sm" data-a="inject" data-v="0.25" ${me.cash <= 0 ? 'disabled' : ''}>출자 25%</button>
        ${P.listed ? `<button class="btn sm ghost" data-a="ownBuy" data-v="0.1" ${me.cash <= 0 || P.family >= 99.9 ? 'disabled' : ''}>우리 주식 매수(현금 10%)</button>
        <button class="btn sm ghost" data-a="ownSell" data-v="0.1" ${P.family <= 0 ? 'disabled' : ''}>우리 주식 10% 매도</button>
        <button class="btn sm ghost" data-a="buyback" data-v="0.05" ${P.cash < v * 0.05 * 1.05 ? 'disabled' : ''} title="회사 현금 ${money(v * 0.0525)}">자사주 매입 5%</button>` : ''}
        <button class="btn sm ghost" data-a="sellCo" ${sb ? `disabled title="${esc(sb)}"` : ''}>회사 매각</button>
      </div>
      <p class="small dim">출자: 상장 회사면 시가로 새 주식을 받아 지분이 오릅니다. 자사주 매입: 회사 돈으로 주식을 사서 없애 내 지분율을 높입니다. 매각: 가장 큰 경쟁 기업이 기업 가치의 110%에 사들이고, 내 지분만큼 개인 현금으로 받습니다(양도세).</p></div>`;
    h += execCardHTML(S, P);
  }
  // 상속인
  h += `<div class="card"><h3>가족·상속인</h3>${me.heirs.length ? `<ul class="small">${me.heirs.map(x => `<li>${esc(x.n)} (${age(S, x)}세, 능력 ${x.ab}/5) ${x.tr.map(k => esc(TRAITS[k].n)).join('·')}</li>`).join('')}</ul>` : '<p class="small dim">상속인이 없습니다. 세상을 떠나면 먼 친척이 재산을 물려받습니다.</p>'}
    <p class="small dim">사람은 늙고 죽습니다. 1916년부터는 회사 밖 개인 재산에도 연방 상속세(공제·신탁을 감안한 실효 세율 근사)가 붙습니다.</p></div>`;
  // 부호 순위
  const RL = richList(S).slice(0, 12);
  h += `<div class="card"><h3>부호 순위 <span class="dim small">창업 가문 지분 × 기업 가치(근사)</span></h3><table class="tbl small"><tr><th>#</th><th>이름</th><th>기업</th><th class="r">순자산</th></tr>
    ${RL.map((x, i) => `<tr class="${x.me ? 'mine' : ''}"><td>${i + 1}</td><td>${esc(x.n)}</td><td>${esc(x.co)}</td><td class="r">${money(x.w)}</td></tr>`).join('')}</table>
    ${richRank(S) > 12 ? `<p class="small">나: ${richRank(S)}위 — ${money(nw)}</p>` : ''}
    <p class="small dim">게임 속 결과이며 실제 인물의 재산과 다를 수 있습니다.</p></div>`;
  return h;
}
function execCardHTML(S, P) {
  const ex = P.ex || {};
  return `<div class="card"><h3>임원진 <span class="dim small">단계마다 월 ${money(exPay(S, 1))} — 회사 본사 비용</span></h3>
    <table class="tbl small">${EXECS.map(E => { const l = ex[E.k] || 0; return `<tr><td><b>${esc(E.n)}</b><br><span class="dim">${esc(E.d)}</span></td>
      <td class="r">${[0, 1, 2, 3].map(i => `<button class="btn xs ${l === i ? 'on' : 'ghost'}" data-a="exec" data-k="${E.k}" data-v="${i}">${i ? i + '급' : '없음'}</button>`).join(' ')}</td></tr>`; }).join('')}</table></div>`;
}

/* ── 탭: 증권 ── */
function tabStock() {
  const S = Game.S, me = S.me, yf = yearF(S);
  const L = listedCos(S).filter(C => C.id !== 'p').sort((a, b) => coVal(S, b) - coVal(S, a));
  let h = `<div class="card"><div class="row-between"><h2>뉴욕 증권 거래소</h2><span class="small dim">수수료 ${(commissionAt(yf) * 100).toFixed(2)}% · 시장 심리 ×${me.sent.toFixed(2)}</span></div>
    <div class="kpis"><div><em>주가 지수</em><b>${me.idx >= 1e4 ? Math.round(me.idx).toLocaleString('ko-KR') : me.idx.toFixed(1)}</b><span class="small dim">상장 기업 시가 총액 연쇄 지수</span></div>
      <div><em>상장 기업</em><b>${L.length}곳</b></div><div><em>내 주식</em><b>${money(stockValue(S))}</b></div><div><em>개인 현금</em><b>${money(me.cash)}</b></div></div>
    <canvas class="chart" data-ch="idx" height="100"></canvas>
    <p class="small dim">주가는 기업의 장부·이익 가치(천천히 따라감)에 시장 심리와 종목별 흐름을 곱해 정합니다. 1837·1873·1893·1907·1929·1987·2000·2008·2020년 같은 폭락은 실제 연도에 맞춰 일어납니다(폭은 근사). 상장 연도는 알려진 기업은 실제(근사), 나머지는 창립 3년 뒤로 정한 게임 규칙입니다.</p></div>`;
  UI.charts.idx = cv => drawLine(cv, [{d: me.idxH.map(v => Math.log10(Math.max(1, v))), c: getVar('--gold')}], {fmt: v => Math.round(Math.pow(10, v)).toLocaleString('ko-KR')});
  // 경영권을 가진 회사
  const ctl = controlledCos(S);
  if (ctl.length) h += `<div class="card"><h3>경영권을 가진 회사</h3>${ctl.map(C => { const mb = mergeBlock(S, C); return `<div class="bl"><div class="bl-main">${coDot(C)}<b>${esc(C.n)}</b> <span class="small">지분 ${pct(me.stk[C.id], 1)} · 가치 ${money(coVal(S, C))}</span>
      <div class="small">배당 성향 ${[[0.2, '낮게'], [0.5, '보통'], [0.8, '높게']].map(([v, n]) => `<button class="btn xs ${(C.ctlPay ?? 0.3) === v ? 'on' : 'ghost'}" data-a="ctlPay" data-c="${C.id}" data-v="${v}">${n}</button>`).join(' ')}
      · 투자 ${[[0.7, '보수'], [1, '보통'], [1.4, '공격']].map(([v, n]) => `<button class="btn xs ${(C.ctlAgg || 1) === v ? 'on' : 'ghost'}" data-a="ctlAgg" data-c="${C.id}" data-v="${v}">${n}</button>`).join(' ')}</div></div>
      <div class="bl-btns"><button class="btn sm" data-a="merge" data-c="${C.id}" ${mb ? `disabled title="${esc(mb)}"` : ''}>우리 회사에 합병</button></div></div>${mb ? `<p class="small dim">${esc(mb)}</p>` : ''}`; }).join('')}</div>`;
  // 종목
  const amt = UI.stkAmt || 0.1;
  h += `<div class="card"><h3>종목 <span class="dim small">한 번에 살 돈: ${[0.05, 0.1, 0.25, 0.5].map(k => `<button class="btn xs ${amt === k ? 'on' : 'ghost'}" data-a="stkAmt" data-v="${k}">현금 ${Math.round(k * 100)}%</button>`).join(' ')}</span></h3>
    <table class="tbl small"><tr><th>기업</th><th class="r">주가</th><th class="r">시가 총액</th><th class="r">대주주</th><th class="r">내 지분</th><th></th></tr>
    ${L.map(C => {
      const mine = me.stk[C.id] || 0, ph = C.ph || [], chg = ph.length > 4 ? ph[ph.length - 1] / ph[ph.length - 5] - 1 : 0;
      const bb = buyBlockS(S, C, 0.01);
      return `<tr class="${mine ? 'mine' : ''}"><td>${coDot(C)}${esc(C.n)}${controls(S, C) ? ' ' + chip('경영권', '', 'gold sm') : ''}</td><td class="r">$${sharePx(C).toFixed(2)} <span class="${cls(chg)}">${chg ? (chg > 0 ? '+' : '') + Math.round(chg * 100) + '%' : ''}</span></td>
        <td class="r">${money(C.mk)}</td><td class="r">${C.family.toFixed(0)}%</td><td class="r">${mine ? pct(mine, 2) : '-'}</td>
        <td class="r"><button class="btn xs" data-a="stkBuy" data-c="${C.id}" ${bb || me.cash <= 0 ? `disabled title="${esc(bb || '현금 없음')}"` : ''}>사기</button>
          <button class="btn xs ghost" data-a="stkSell" data-c="${C.id}" data-v="0.5" ${mine ? '' : 'disabled'}>절반 팔기</button>
          <button class="btn xs ghost" data-a="stkSell" data-c="${C.id}" data-v="1" ${mine ? '' : 'disabled'}>모두</button>
          <button class="btn xs ghost" data-a="tender" data-c="${C.id}" ${controls(S, C) ? 'disabled' : ''}>공개 매수</button></td></tr>`; }).join('')}</table>
    ${L.length ? '' : '<p class="dim">아직 상장한 기업이 없습니다(펜실베이니아 철도 1847년 등).</p>'}</div>`;
  return h;
}
function tenderDialog(id) {
  const S = Game.S, C = S.cos[id];
  showModal(`<h2>${esc(C.n)} 공개 매수</h2>
    <p>지분 51%를 시가보다 웃돈을 얹어 사들여 경영권을 얻습니다. 유통 주주는 웃돈이 클수록 많이 응하고, 모자란 몫은 대주주(창업 가문 ${C.family.toFixed(0)}%)가 넘겨야 합니다. 대주주는 웃돈 30% 이상, 회사가 어렵거나 번영도가 낮을 때 잘 응합니다. 실패하면 자문 수수료 0.5%만 냅니다. 모자란 돈은 개인 대출로 채웁니다.</p>
    <table class="tbl small"><tr><th>웃돈</th><th class="r">필요한 돈</th><th class="r">유통 주식에서</th><th class="r">대주주에게서</th><th></th></tr>
    ${[0.2, 0.35, 0.5].map(p => { const pl = tenderPlan(S, C, p), b = tenderBlock(S, C, p); return `<tr><td>${Math.round(p * 100)}%</td><td class="r">${money(pl.cost)}</td><td class="r">${pct(pl.fromFloat, 1)}</td><td class="r">${pct(pl.fromFam, 1)}</td>
      <td class="r"><button class="btn xs" data-a="tenderGo" data-c="${id}" data-v="${p}" ${b ? `disabled title="${esc(b)}"` : ''}>제안</button></td></tr>`; }).join('')}</table>
    <div class="btns"><button class="btn ghost" data-a="close">닫기</button></div>`);
}

/* ── 지역 탭: 부동산 ── */
function reCardHTML(S, r) {
  if (!S.me || !DG[r]) return '';
  const u = DG[r].u, yf = yearF(S), me = S.me;
  const rows = RE_KEYS.filter(k => yf >= RE_T[k].y0).map(k => {
    const ok = reAvail(S, u, k), p = rePrice(S, u, k), net = reNetMonthly(S, u, k), h = me.re.find(x => x.u === u && x.k === k);
    return `<tr><td><b>${esc(RE_T[k].n)}</b><br><span class="dim">${esc(RE_T[k].d)}</span></td><td class="r">${ok || h ? money(p) : '-'}</td><td class="r ${cls(net)}">${ok || h ? pct(net * 12 / p, 1) : '-'}</td><td class="r">${h ? h.n + '채' : ''}</td>
      <td class="r"><button class="btn xs" data-a="reBuy" data-u="${u}" data-k="${k}" ${ok && me.cash >= p * 1.03 ? '' : 'disabled'}>사기</button> <button class="btn xs ghost" data-a="reSell" data-u="${u}" data-k="${k}" ${h ? '' : 'disabled'}>팔기</button></td></tr>`;
  }).join('');
  return `<div class="card"><h3>부동산 — ${esc(U[u].n)} <span class="dim small">개인 투자 · 시장 심리 ×${me.reSent.toFixed(2)}</span></h3>
    <table class="tbl small"><tr><th>종류</th><th class="r">한 채 값</th><th class="r">순수익률/년</th><th class="r">보유</th><th></th></tr>${rows}</table>
    <p class="small dim">값은 1인당 소득·도시권 인구·도시화 정도로 정합니다(근사). 순수익률은 임대료(실업률이 높으면 공실)에서 관리비·세금 연 2%를 뺀 값. 살 때 비용 3%, 팔 때 6%를 뗍니다.</p></div>`;
}
function landColor(S, r) { // 땅값 지도: 상업용 건물 값(로그)
  const u = DG[r].u, p = rePrice(S, u, 'com');
  return Math.log10(Math.max(1e-3, p / Math.max(1e-6, rePrice(S, HQ_CHOICES[0], 'com')))) ;
}

/* ── 입력 ── */
function personAct(a, d) {
  const S = Game.S, me = S.me, P = S.cos.p;
  switch (a) {
    case 'fSet': { const f = UI.found; const n = $('#fName'); if (n) f.n = n.value; f[d.k] = d.k === 'cap' ? +d.v : d.v; if (d.k === 'ct') f.hq = zoneOpen(U[CT[d.v].hq].z, yearF(S)) ? CT[d.v].hq : f.hq; return true; }
    case 'found': { const f = UI.found; const n = $('#fName'); const name = ((n && n.value) || f.n || '애틀랜틱').trim() || '애틀랜틱';
      if (foundCompany(S, {n: name, ct: f.ct, hq: f.hq, cap: me.cash * f.cap})) { toast(`${name}을(를) 세웠습니다`); UI.tab = 'region'; UI.region = S.cos.p.hq; }
      else toast(foundBlock(S, me.cash * f.cap) || '세우지 못했습니다'); return true; }
    case 'meBorrow': { const got = meBorrow(S, (loanLimit(S) - me.debt) * +d.v); toast(`개인 대출 ${money(got)}`); return true; }
    case 'meRepay': { const got = meRepay(S, me.debt); toast(`개인 빚 ${money(got)}을(를) 갚았습니다`); return true; }
    case 'salLv': me.salLv = +d.v; return true;
    case 'inject': { const got = injectCap(S, me.cash * +d.v); toast(`출자 ${money(got)}`); return true; }
    case 'ownBuy': { const got = buyOwn(S, me.cash * +d.v); toast(got ? `우리 주식 매수 ${money(got)}` : '살 수 없습니다'); return true; }
    case 'ownSell': { const got = sellOwn(S, +d.v); toast(got ? `우리 주식 매도 ${money(got)}` : '팔 수 없습니다'); return true; }
    case 'buyback': { const got = buyback(S, +d.v); toast(got ? `자사주 매입 ${money(got)}` : '회사 현금이 모자랍니다'); return true; }
    case 'sellCo': {
      const v = coVal(S, P) * 1.1;
      showModal(`<h2>${esc(P.n)} 매각</h2><p>회사 전체를 ${money(v)}에 팝니다. 내 몫은 지분 ${P.family.toFixed(1)}%인 <b>${money(v * P.family / 100)}</b>이고 양도세가 붙습니다. 공장·빚은 사는 기업에 넘어가고, 다시 개인 투자자가 됩니다.</p>
        <div class="btns"><button class="btn" data-a="sellCoGo">매각한다</button><button class="btn ghost" data-a="close">그만둔다</button></div>`);
      return 'modal';
    }
    case 'sellCoGo': { const got = sellCompany(S); closeModal(); toast(got ? `매각 대금 ${money(got)}` : (sellCoBlock(S) || '살 기업이 없습니다')); return true; }
    case 'exec': { P.ex = P.ex || {}; P.ex[d.k] = +d.v; return true; }
    case 'stkAmt': UI.stkAmt = +d.v; return true;
    case 'stkBuy': { const C = S.cos[d.c]; const got = buyStock(S, C, me.cash * (UI.stkAmt || 0.1)); toast(got ? `${C.n} 매수 ${money(got)}` : (buyBlockS(S, C, 0.01) || '살 수 없습니다')); return true; }
    case 'stkSell': { const C = S.cos[d.c]; const got = sellStock(S, C, +d.v); toast(`${C.n} 매도 ${money(got)}`); return true; }
    case 'tender': tenderDialog(d.c); return 'modal';
    case 'tenderGo': { const C = S.cos[d.c]; const r = tenderOffer(S, C, +d.v); closeModal(); toast(r.ok ? `${C.n} 경영권 확보` : `공개 매수 실패: ${r.why}`); return true; }
    case 'ctlPay': S.cos[d.c].ctlPay = +d.v; return true;
    case 'ctlAgg': S.cos[d.c].ctlAgg = +d.v; return true;
    case 'merge': { const C = S.cos[d.c]; if (mergeInto(S, C)) toast(`${C.n} 합병`); else toast(mergeBlock(S, C) || '합병하지 못했습니다'); return true; }
    case 'reBuy': { const got = reBuy(S, d.u, d.k, 1); toast(got ? `${RE_T[d.k].n} 매입 ${money(got)}` : '살 수 없습니다'); return true; }
    case 'reSell': { const got = reSell(S, d.u, d.k, 1); toast(`${RE_T[d.k].n} 매각 ${money(got)}`); return true; }
  }
  return false;
}
// 회사가 없을 때도 쓸 수 있는 동작
const PERSON_FREE = new Set(['speed', 'tab', 'tabClose', 'mode', 'resF', 'olTog', 'olSec', 'evOpen', 'invPick', 'region', 'unit', 'zone', 'sortR', 'good', 'logF', 'techF', 'wsel', 'mgOpen', 'choose', 'menu', 'close', 'invmap']);
