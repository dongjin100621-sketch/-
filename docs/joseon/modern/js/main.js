'use strict';
/* 한강의 기적 — 시작 화면·진행·입력·저장 */
const SAVE_KEY = 'joseon-modern-save-v1';
// 조선 가문기에서 넘어온 가문(1953): 재산 → 창업 자본(게임 환산), 가주 → 창업주
const HANDOFF = (() => { try { return JSON.parse(localStorage.getItem('joseon-handoff') || 'null'); } catch (e) { return null; } })();
function handoffCash(h) { return Math.round(Math.max(150, Math.min(2500, 100 + h.wealthSeok / 250))); }
function handoffAb(h) { return Math.max(1, Math.min(5, Math.round(((h.st.jeong || 8) + (h.st.cheo || 8)) / 6))); }
const Game = {S: null, speed: 0, prevSpeed: 1, timer: 0, last: 0, acc: 0, lastSave: 0, lastRender: 0, lastTop: 0};
const SPEED_MS = [0, 200, 100, 40, 8]; // 하루에 걸리는 시간(ms): 기본 0.2초 = 1일
const HQ_CHOICES = ['k11020', 'k11190', 'k21010', 'k22010', 'k23010', 'k24010', 'k25030', 'k26020', 'k31011'];

/* ── 시작 화면 ─────────────────────────── */
function titleScreen() {
  const has = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } })();
  const st = {ct: 'trade', hq: 'k11020', diff: 'normal'};
  const html = () => `<div class="title">
    <div class="title-art" aria-hidden="true"></div>
    <h1>조선 가문기 — 근대</h1><p class="sub">1953 – 2026 · 가문에서 기업으로</p>
    ${HANDOFF ? `<div class="card hl"><b>${esc(HANDOFF.fam)} ${HANDOFF.gens}대 가주 ${esc(HANDOFF.name)}(${HANDOFF.age}세)</b><p class="small">가문 재산 쌀 ${HANDOFF.wealthSeok.toLocaleString()}석 상당 → 창업 자본 <b>${handoffCash(HANDOFF).toLocaleString()}억 원</b>(게임 환산) · 정사 ${HANDOFF.st.jeong}·처세 ${HANDOFF.st.cheo} → 경영 능력 ${handoffAb(HANDOFF)}</p></div>` : '<p class="small dim">조선 가문기에서 넘어오지 않았다면 기본 자본으로 시작합니다. <a href="../index.html">조선 단계부터 하기</a></p>'}
    <p class="lead">1953년, 전쟁이 멈춘 폐허에서 가문의 재산으로 회사를 세웁니다. 사업 인가를 받아 업종을 늘리고, 정책 금융을 끌어다 공장을 짓고,
    석유 파동과 외환 위기를 넘어 2026년 재계 1위를 노리세요. <span class="dim">(빅토리아 3의 회사 체계에서 착안한 창작물입니다. 삼성·현대·LG·SK 등 실존 재벌과 총수, 역대 정부와 정책, 세계 사건을 실제 연도대로 다루지만, 그룹의 성장과 순위는 게임 속 결과이며 실제와 다를 수 있습니다.)</span></p>
    ${has ? `<button class="btn big" data-t="continue">이어 하기</button>` : ''}
    <div class="setup">
      <label>그룹 이름<input id="tName" maxlength="6" value="${HANDOFF ? esc(HANDOFF.bon) : '한강'}" autocomplete="off"></label>
      <label>창업주<input id="tFounder" maxlength="5" placeholder="비우면 무작위" value="${HANDOFF ? esc(HANDOFF.name) : ''}" autocomplete="off"></label>
      <h3>창업 업종</h3>
      <div class="cts">${CTYPES.map(c => `<button class="ct ${st.ct === c.id ? 'on' : ''}" data-t="ct" data-v="${c.id}"><b>${c.n}</b><span>${c.desc}</span><span class="small gold">${c.bonus}</span><span class="small dim">처음 업종: ${c.types.map(t => BT[t].n).join('·')}</span></button>`).join('')}</div>
      <h3>본사</h3>
      <div class="seg">${HQ_CHOICES.map(r => `<button class="btn sm ${st.hq === r ? 'on' : 'ghost'}" data-t="hq" data-v="${r}">${MAP.units[r].n}</button>`).join('')}</div>
      <h3>난이도</h3>
      <div class="seg">${[['easy', '쉬움(자본 1,500억)'], ['normal', '보통(700억)'], ['hard', '어려움(300억)']].map(([k, n]) => `<button class="btn sm ${st.diff === k ? 'on' : 'ghost'}" data-t="diff" data-v="${k}">${n}</button>`).join('')}</div>
      <button class="btn big" data-t="start">창업하기</button>
      <button class="btn ghost sm" data-t="import">저장 문자열 불러오기</button>
    </div>
    <p class="small dim credit">지도: 통계청 2013 시군구 경계(southkorea-maps)를 지역 40곳으로 묶음. 경제 지표·수출 규모는 게임용 근사치(금액은 2020년 가치).</p>
  </div>`;
  const box = $('#titleBox');
  box.hidden = false; box.innerHTML = html();
  box.onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const t = b.dataset.t;
    if (t === 'ct' || t === 'hq' || t === 'diff') {
      const keep = [$('#tName').value, $('#tFounder').value];
      st[t] = b.dataset.v; box.innerHTML = html(); $('#tName').value = keep[0]; $('#tFounder').value = keep[1];
      if (t === 'ct') st.hq = CT[st.ct].hq;
    } else if (t === 'start') {
      const name = ($('#tName').value || '한강').trim().replace(/그룹$/, '') || '한강';
      const founder = ($('#tFounder').value || '').trim();
      Game.S = newGame(Object.assign({name, founder: founder || undefined, ct: st.ct, hq: st.hq, diff: st.diff}, HANDOFF ? {cash: handoffCash(HANDOFF), ab: handoffAb(HANDOFF), born: 1953 - HANDOFF.age} : {}));
      startGame(true);
    } else if (t === 'continue') {
      try { Game.S = loadStr(localStorage.getItem(SAVE_KEY)); startGame(false); } catch (err) { toast('저장을 불러오지 못했습니다: ' + err.message); }
    } else if (t === 'import') importDialog();
  };
}
function startGame(fresh) {
  $('#titleBox').hidden = true; $('#game').hidden = false;
  if (!Game.mapReady) { MapView.init($('#map'), (r, level) => { const D = DG[r]; if (!D) return; UI.tab = 'region'; $('#panel').scrollTop = 0; if (level === 0) { UI.zone = D.z; UI.unit = null; UI.region = null; MapView.focus(D.z); } else if (level === 1) { UI.zone = D.z; UI.unit = D.u; UI.region = null; MapView.focus(D.u, 90); } else { UI.zone = D.z; UI.unit = D.u; UI.region = r; } UI.dirty = true; renderAll(); }); Game.mapReady = true; }
  UI.region = null; UI.tab = 'group'; UI.mode = 'mine';
  Game.speed = 0;
  renderAll();
  setTimeout(() => MapView.reset(), 30);
  if (fresh) helpDialog(true);
}

/* ── 진행 ───────────────────────────────── */
function setSpeed(v) { if (v > 0) Game.prevSpeed = v; Game.speed = v; renderTop(); }
function loop(ts) {
  requestAnimationFrame(loop);
  const S = Game.S; if (!S || $('#game').hidden) { Game.last = ts; return; }
  const dt = Math.min(1000, ts - (Game.last || ts)); Game.last = ts;
  if (S.queue.length && !$('#modal').classList.contains('open')) { Game.speedBeforeEv = Game.speed || Game.speedBeforeEv; Game.speed = 0; renderEvent(); renderTop(); }
  if (Game.speed > 0 && !S.over && !S.queue.length) {
    Game.acc += dt;
    const ms = SPEED_MS[Game.speed];
    let n = 0;
    const t0 = S.t, l0 = S.logN;
    while (Game.acc >= ms && n < 12 && !S.queue.length && !S.over) { Game.acc -= ms; dayTick(S); n++; if (S.t !== t0) break; } // 결산이 있는 날은 그 프레임에서 멈춘다
    if (Game.acc > ms * 12) Game.acc = ms * 12;
    if (n) {
      // 날짜만 바뀐 날은 윗줄만, 달이 바뀌거나 준공·사건이 있으면 전체를 다시 그린다
      if (S.t !== t0 || S.logN !== l0) UI.dirty = true; else UI.dayDirty = true;
      const last = S.log[S.log.length - 1]; if (last && last.t === S.t && !last.minor && S.logN !== l0) UI.newLog = true;
    }
    if (S.queue.length) { Game.speedBeforeEv = Game.speed; Game.speed = 0; renderEvent(); }
    if (S.over) gameOver();
  } else Game.acc = 0;
  if (UI.dirty && ts - Game.lastRender > 180) { Game.lastRender = ts; UI.dirty = false; UI.dayDirty = false; renderAll(); }
  else if (UI.dayDirty && ts - Game.lastTop > 60) { Game.lastTop = ts; UI.dayDirty = false; renderTop(); }
  if (ts - Game.lastSave > 15000) { Game.lastSave = ts; save(); }
}
function save() { try { if (Game.S && !Game.S.over) localStorage.setItem(SAVE_KEY, saveStr(Game.S)); } catch (e) { /* 저장 공간 없음 */ } }
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

/* ── 입력 ───────────────────────────────── */
function act(a, d, el) {
  const S = Game.S, P = S && S.cos.p;
  switch (a) {
    case 'speed': setSpeed(+d.v); break;
    case 'tab': UI.tab = d.v; if (d.v === 'log') UI.newLog = false; $('#panel').scrollTop = 0; break;
    case 'mode': UI.mode = d.v; break;
    case 'region': UI.region = d.v || null; if (d.v && DG[d.v]) { UI.zone = DG[d.v].z; UI.unit = DG[d.v].u; } UI.tab = 'region'; $('#panel').scrollTop = 0; if (d.v && DG[d.v]) MapView.focus(d.v); break;
    case 'unit': UI.unit = d.v || null; UI.region = null; if (d.v) UI.zone = U[d.v].z; UI.tab = 'region'; $('#panel').scrollTop = 0; if (d.v) MapView.focus(d.v, 90); break;
    case 'zone': UI.zone = d.v || null; UI.unit = null; UI.region = null; UI.tab = 'region'; $('#panel').scrollTop = 0; if (d.v) MapView.focus(d.v); else MapView.reset(); break;
    case 'sortR': UI.sortR = d.v; break;
    case 'good': UI.good = d.v || null; if (d.v) $('#panel').scrollTop = 0; break;
    case 'biz': UI.tab = 'biz'; UI.bizT = d.v; $('#panel').scrollTop = 0; break;
    case 'logF': UI.logF = d.v; break;
    case 'build': {
      const r = d.r || UI.region; const n = build(S, 'p', d.v, r, +d.n || 1);
      if (n) toast(`${regionName(r)} ${BT[d.v].n} ${n}단계 착공`); else toast(canBuild(S, P, d.v, r).why || '지을 수 없습니다');
      break;
    }
    case 'invmap': UI.bt = d.v; UI.mode = 'invest'; MapView.reset(); toast(`투자 지도: ${BT[d.v].n}`); break;
    case 'charter': if (buyCharter(S, P, d.v)) toast(`사업 인가: ${BT[d.v].n}`); else toast(charterBlock(S, P, d.v) || '영향력이 모자랍니다'); break;
    case 'mono': if (buyMono(S, P, d.v)) toast(`독점 인가: ${BT[d.v].n}`); else toast(monoBlock(S, P, d.v) || '영향력이 모자랍니다'); break;
    case 'brand': brandDialog(d.v); return;
    case 'pm': { const b = S.bld.find(x => x.id === +d.b); if (b && upgradePM(S, b, +d.v)) toast(`생산 방식 변경: ${BT[b.t].pm[b.pm].n} (석 달 동안 설비 교체)`); else toast('현금이 모자랍니다'); break; }
    case 'cancel': { const b = S.bld.find(x => x.id === +d.b); if (b) cancelBuild(S, b); break; }
    case 'sell': { const b = S.bld.find(x => x.id === +d.b); if (b && b.lv > 0) { const got = sellLevels(S, b, 1); toast(`1단계 매각: ${money(got)}`); } break; }
    case 'bid': { const T = (S.tenders || []).find(x => x.id === d.v); if (T) { T.bid = d.m === '' ? null : +d.m; toast(T.bid == null ? '입찰 취소' : `${T.n}: 이익률 ${Math.round(T.bid * 100)}%로 입찰`); } break; }
    case 'buyf': { const b = S.bld.find(x => x.id === +d.b); if (b && buyFactory(S, P, b)) toast('공장을 인수했습니다'); else if (b) toast(buyBlock(S, P, b) || '인수하지 못했습니다'); break; }
    case 'cx': { if (foundComplex(S, P, UI.region, d.v)) toast('산업 단지를 조성했습니다'); else toast(cxBlock(S, P, UI.region, d.v) || '현금이나 영향력이 모자랍니다'); break; }
    case 'hq': if (relocateHQ(S, P, d.v)) toast('본사를 옮겼습니다'); else toast('현금이나 영향력(20)이 모자랍니다'); break;
    case 'borrow': { const got = borrow(S, P, (creditLimit(S, P) - debtOf(P)) * +d.v); toast(`은행에서 ${money(got)}을(를) 빌렸습니다`); break; }
    case 'repay': { const amt = +d.v >= 1 ? Math.max(0, P.cash) : Math.max(0, P.cash) * +d.v; const got = repay(S, P, amt); toast(`${money(got)}을(를) 갚았습니다`); break; }
    case 'bond': { const got = issueBond(S, P, (creditLimit(S, P) * 1.25 - debtOf(P)) * +d.v); if (got) toast(`회사채 ${money(got)} 발행(${P.bonds[P.bonds.length - 1].r.toFixed(1)}%, 3년)`); break; }
    case 'usd': { const got = borrowUSD(S, P, Math.max(0, Math.min(creditLimit(S, P) - debtOf(P), Math.max(0, equityOf(S, P)) * 0.8 + 20 - usdW(P))) * +d.v); if (got) toast(`외화 ${money(got)}을(를) 빌렸습니다`); break; }
    case 'usdRepay': { const got = repayUSD(S, P, Math.max(0, P.cash)); toast(`외화 빚 ${money(got)}을(를) 갚았습니다`); break; }
    case 'pol': setPol(P, d.t, d.k, +d.v); break;
    case 'spm': { const c = spmCost(S, P, d.t); if (P.cash < c) { toast('현금이 모자랍니다'); break; } P.cash -= c; spmSel(S, P, d.t)[d.k] = +d.v; toast(`${affName(P, d.t)}: ${SPM[d.k].n} → ${SPM[d.k].opts[+d.v].n}`); break; }
    case 'techF': UI.techF = d.v; break;
    case 'npFund': { const got = npFund(S, P, d.v, +d.k); if (got) toast(`${NPK[d.v].n}에 ${money(got)}을(를) 출연했습니다`); break; }
    case 'wsel': UI.wsel = d.v || null; UI.tab = 'world'; $('#panel').scrollTop = 0; break;
    case 'net': if (openNet(S, P, d.v)) toast(`${MKTS[d.v].n} 영업망을 열었습니다`); break;
    case 'mgOpen': UI.mgOpen = UI.mgOpen || {}; UI.mgOpen[d.v] = !UI.mgOpen[d.v]; break;
    case 'subipo': { const got = subIpo(S, P, d.v); if (got) toast(`계열사 상장: ${money(got)}`); break; }
    case 'holding': if (toHolding(S, P)) toast('지주회사 체제로 전환했습니다'); break;
    case 'usePolicy': P.usePolicy = el.checked ? 1 : 0; break;
    case 'wage': P.wagePol = +d.v; break;
    case 'payout': P.payout = +d.v; break;
    case 'ipo': { const got = ipo(S, P); if (got) toast(`상장: ${money(got)}`); break; }
    case 'rights': { const got = rightsIssue(S, P); if (got) toast(`유상 증자: ${money(got)}`); break; }
    case 'research': P.rnd.tgt = d.v; if (P.rnd.pct <= 0) { P.rnd.pct = 2; toast('연구 개발비를 매출의 2%로 정했습니다'); } break;
    case 'retire': S.queue.push({id: 'succession', why: 'retire'}); break;
    case 'choose': { resolveEvent(S, +d.v); closeModal(); if (!renderEvent() && Game.speedBeforeEv) { Game.speed = Game.speedBeforeEv; Game.speedBeforeEv = 0; } if (S.over) gameOver(); break; }
    case 'menu': menuDialog(); return;
    case 'close': closeModal(); return;
    default: return;
  }
  UI.dirty = true; renderAll();
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled || !Game.S) return;
  if (el.type === 'checkbox' || el.type === 'range') return;
  act(el.dataset.a, el.dataset, el);
});
document.addEventListener('change', e => {
  const el = e.target; if (!Game.S || !el.dataset) return;
  const P = Game.S.cos.p;
  if (el.dataset.a === 'usePolicy') act('usePolicy', el.dataset, el);
  if (el.dataset.a === 'set') {
    const v = +el.value, k = el.dataset.k;
    if (k === 'rnd') P.rnd.pct = v; else P[k] = v;
    UI.dirty = true; renderPanel(); renderTop();
  }
});
document.addEventListener('input', e => {
  const el = e.target; if (el.dataset && el.dataset.a === 'set') { const lab = el.parentElement.querySelector('b'); if (lab) lab.textContent = (+el.value).toFixed(+el.step < 1 ? 1 : 0); }
});
document.addEventListener('keydown', e => {
  if (!Game.S || $('#game').hidden || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if ($('#modal').classList.contains('open')) { if (e.key === 'Escape' && !Game.S.queue.length) closeModal(); return; }
  if (e.code === 'Space') { e.preventDefault(); setSpeed(Game.speed ? 0 : Game.prevSpeed || 1); }
  else if (/^[1-4]$/.test(e.key)) setSpeed(+e.key);
  else if (e.key === 'Escape') { if (UI.region) UI.region = null; else if (UI.unit) UI.unit = null; else UI.zone = null; UI.dirty = true; renderAll(); }
});

/* ── 창 ───────────────────────────────── */
function brandDialog(g) {
  const S = Game.S, P = S.cos.p;
  showModal(`<h2>브랜드 출시 — ${esc(GD[g].n)}</h2><p class="small">브랜드 상품은 국내외에서 15% 비싸게 팔립니다. 영향력 ${brandCost(S, P)}.</p>
    <label class="field">브랜드 이름<input id="bName" maxlength="12" value="${esc(P.n)} ${esc(GD[g].n.split('(')[0])}"></label>
    <div class="btns"><button class="btn" id="bOk">출시</button><button class="btn ghost" data-a="close">취소</button></div>`);
  $('#bOk').onclick = () => { if (launchBrand(S, P, g, ($('#bName').value || '').trim())) toast('브랜드 출시'); else toast(brandBlock(S, P, g) || '영향력이 모자랍니다'); closeModal(); UI.dirty = true; renderAll(); };
}
function menuDialog() {
  const prev = Game.speed; setSpeed(0);
  showModal(`<h2>메뉴</h2><div class="menu">
    <button class="btn" id="mHelp">도움말</button>
    <button class="btn" id="mSave">지금 저장</button>
    <button class="btn" id="mExport">저장 문자열 내보내기</button>
    <button class="btn" id="mImport">저장 문자열 불러오기</button>
    <button class="btn ghost" id="mNew">새 게임(지금 판은 사라짐)</button>
    <button class="btn ghost" data-a="close">닫기</button></div>`);
  $('#mHelp').onclick = () => helpDialog(false);
  $('#mSave').onclick = () => { save(); toast('저장했습니다'); closeModal(); setSpeed(prev); };
  $('#mExport').onclick = () => { showModal(`<h2>내보내기</h2><p class="small">아래 문자열을 복사해 두면 다른 기기에서 불러올 수 있습니다.</p><textarea class="ta" readonly>${esc(btoa(unescape(encodeURIComponent(saveStr(Game.S)))))}</textarea><div class="btns"><button class="btn" id="cp">복사</button><button class="btn ghost" data-a="close">닫기</button></div>`); $('#cp').onclick = () => { const t = document.querySelector('.ta'); t.select(); try { navigator.clipboard.writeText(t.value); toast('복사했습니다'); } catch (e) { document.execCommand('copy'); } }; };
  $('#mImport').onclick = importDialog;
  $('#mNew').onclick = () => { if (confirm('지금 게임을 버리고 새로 시작할까요?')) { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ } closeModal(); $('#game').hidden = true; titleScreen(); } };
}
function importDialog() {
  showModal(`<h2>불러오기</h2><textarea class="ta" id="imp" placeholder="저장 문자열을 붙여 넣으세요"></textarea><div class="btns"><button class="btn" id="impOk">불러오기</button><button class="btn ghost" data-a="close">취소</button></div>`);
  $('#impOk').onclick = () => {
    try { const raw = $('#imp').value.trim(); const str = raw.startsWith('{') ? raw : decodeURIComponent(escape(atob(raw))); Game.S = loadStr(str); closeModal(); startGame(false); toast('불러왔습니다'); }
    catch (e) { toast('불러오지 못했습니다: ' + e.message); }
  };
}
function helpDialog(first) {
  showModal(`<h2>${first ? '창업을 축하합니다' : '도움말'}</h2><div class="help">
    <p><b>목표</b> — 2026년 12월에 재계 순위(자산 총액) 1위. 부도가 나면 끝입니다.</p>
    <p><b>사업 인가</b> — 공장은 인가받은 업종만 지을 수 있습니다(빅토리아 3의 회사가 거느리는 건물 종류·산업 특허장). 영향력으로 인가를 받으세요. 1973~1979년 중화학 업종은 반값입니다.</p>
    <p><b>공장 짓기</b> — 지도에서 지역을 누르고 "투자"에서 +1. 예상 수익률은 공사 중인 다른 그룹 물량까지 반영한 가격으로 계산합니다. "지도" 버튼은 그 업종의 지역별 수익률을 색으로 보여 줍니다. 산업 단지(◆)는 처리량 +20%.</p>
    <p><b>지도</b> — 공장은 시군구 251곳에 짓습니다. 땅값·기반 시설·항만·자원·산업 단지는 시군구마다 다르고, 일손과 임금은 권역 40곳(굵은 경계) 단위로 정해집니다. 멀리서는 권역, 가까이 확대하면 시군구 이름이 보입니다.</p>
    <p><b>수주·인수·단지</b> — 수주 탭에서 고속도로·중동 플랜트·선박·HBM 공급 같은 공사에 이익률을 써 내 입찰합니다. 지역 탭에서 다른 그룹 공장을 인수하거나, 우리 공장이 3단계 이상인 시군구에 우리 이름의 산업 단지를 조성할 수 있습니다. 12월마다 수출 실적으로 수출의 탑을 받고, 기록 탭에서 업적을 모읍니다.</p>
    <p><b>시장</b> — 모든 상품 값은 수요와 공급으로 정해집니다(기준가 ±75%). 다들 같은 업종에 몰리면 값이 떨어집니다. 수출 여력은 시대마다 다릅니다(1960년대 가발·합판, 1970년대 섬유·선박, 1990년대 반도체…).</p>
    <p><b>생산 방식</b> — 임금은 경제 성장과 함께 30배 넘게 오릅니다. 사업 탭에서 새 생산 방식으로 바꾸지 않으면 공장이 적자가 됩니다. 일부 생산 방식은 자체 기술(연구 탭)이 있어야 합니다.</p>
    <p><b>번영도</b> — 총자산 이익률이 높으면 오릅니다. 70 이상이면 창업 업종 보너스, 높을수록 모든 공장 처리량이 오릅니다.</p>
    <p><b>돈</b> — 금액은 2020년 가치입니다. 실질 금리(명목 금리 − 물가)만큼 이자를 냅니다. 1970년대 정책 금융은 실질 금리가 마이너스라 빚이 저절로 줄어듭니다. 1998년부터 대출 한도가 자기 자본의 2배로 줄어드니 외환 위기에 대비하세요.</p>
    <p><b>승계</b> — 총수는 늙고 죽습니다. 후계자를 고르고 상속세를 내야 하며, 밀려난 야심가 형제는 계열사를 들고 나갈 수 있습니다.</p>
    <p><b>무역·세계·국가 사업</b> — 무역 탭에서 시장별 영업망을 열고 FTA·통상 장벽을 확인합니다. 세계 탭의 지도에서 투자 협정을 맺은 나라를 골라 해외 공장·자원 개발에 투자합니다. 정부 탭에서 지금 정권의 정책과 국가 사업 진행을 보고, 출연하거나 공장을 지어 기여하면 보상을 받습니다. 사업 탭에서 계열사마다 동력·물류·자동화 방식을 고릅니다.</p>
    <p class="dim small">시간은 하루 단위로 흐릅니다(기본 속도 0.2초 = 1일). 공사는 날마다 나아가고, 생산·시장·결산·인구는 매달 1일에 정산됩니다. 조작: Space 멈춤/재개, 1~4 속도(하루 0.2·0.1·0.04·0.008초), 휠·두 손가락으로 지도 확대, Esc 지역 선택 해제. 진행은 15초마다 이 브라우저에 저장됩니다.</p></div>
    <div class="btns"><button class="btn" data-a="close">${first ? '시작하기' : '닫기'}</button></div>`);
}
function gameOver() {
  const S = Game.S, P = S.cos.p;
  const ranks = rankAll(S);
  const end = S.over.why === 'end';
  const rank = P.alive ? P.rank : null;
  if (!end) P.assets = 0;
  const grade = !P.alive ? 'F' : rank === 1 ? 'S' : rank <= 2 ? 'A' : rank <= 4 ? 'B' : 'C';
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ }
  const hl = S.log.filter(l => l.k === 'biz' && /인가|브랜드|민영화|인수|취임|연구 완료/.test(l.m)).slice(-12);
  showModal(`<div class="over"><span class="grade g-${grade}">${grade}</span>
    <h2>${end ? '2026년 12월 — 결산' : '부도 — 그룹 해체'}</h2>
    <p>${end ? `${esc(P.n)}그룹은 재계 <b>${rank}위</b>로 66년을 마쳤습니다.` : `${esc(P.n)}그룹이 ${dateStr(S.t)}에 무너졌습니다.`}</p>
    <div class="kpis"><div><em>자산 총액</em><b>${money(P.assets || 0)}</b></div><div><em>매출/월</em><b>${money((P.f && P.f.rev) || 0)}</b></div><div><em>${P.listed ? '시가 총액' : '기업 가치'}</em><b>${money(marketCap(S, P))}</b></div>
      <div><em>계열사</em><b>${ownedTypes(S, P).length}곳</b></div><div><em>브랜드</em><b>${Object.keys(P.brands).length}개</b></div><div><em>경영 세대</em><b>${P.gen}세</b></div></div>
    <h3>재계 순위</h3><ol class="small">${ranks.filter(c => c.alive).slice(0, 8).map(c => `<li class="${c.id === 'p' ? 'gold' : ''}">${esc(c.n)} — ${money(c.assets)}</li>`).join('')}</ol>
    ${achCard()}
    <h3>그룹의 발자취</h3><ul class="small">${hl.map(l => `<li>${START_YEAR + Math.floor(l.t / 12)}년 ${esc(l.m)}</li>`).join('')}</ul>
    <div class="btns"><button class="btn" id="oNew">새 게임</button><button class="btn ghost" data-a="close">지도 보기</button></div></div>`);
  $('#oNew').onclick = () => { closeModal(); $('#game').hidden = true; titleScreen(); };
}

/* ── 시작 ───────────────────────────────── */
window.addEventListener('load', () => {
  titleScreen();
  requestAnimationFrame(loop);
});
