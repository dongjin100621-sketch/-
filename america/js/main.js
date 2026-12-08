'use strict';
/* 자본의 대륙 — 시작 화면·진행·입력·저장 */
const SAVE_KEY = 'america-save-v1';
const Game = {S: null, speed: 0, prevSpeed: 1, timer: 0, last: 0, acc: 0, lastSave: 0, lastRender: 0, lastTop: 0};
const SPEED_MS = [0, 200, 100, 40, 8]; // 하루에 걸리는 시간(ms): 기본 0.2초 = 1일
const HQ_CHOICES = ['ny-manhattan', 'ma-boston', 'pa-philadelphia', 'md-baltimore', 'ma-lowell', 'pa-pittsburgh', 'oh-cincinnati', 'la-neworleans', 'pa-pottsville'];

/* ── 시작 화면 ─────────────────────────── */
function titleScreen() {
  const has = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } })();
  const st = {ct: 'trade', hq: 'ny-manhattan', diff: 'normal', mode: 'person', goal: 'rich'};
  const html = () => `<div class="title">
    <div class="title-art" aria-hidden="true"></div>
    <h1>자본의 대륙</h1><p class="sub">1836 – 2026 · 미국 기업 경영 시뮬레이션</p>
    <p class="lead">1836년, 운하와 첫 철도가 놓이던 젊은 공화국. 한 사람의 투자자로 시작해 주식과 땅을 사고, 회사를 세우거나 사들이고, 팔고 합치며
    남북 전쟁과 대공황, 석유 파동과 금융 위기를 넘어 2026년 미국 최고 부호 또는 최대 기업을 노리세요. <span class="dim">(빅토리아 3의 회사 체계와 경영 시뮬레이션 장르의 개인 투자·증권 체계에서 착안한 창작물입니다. 밴더빌트·카네기·스탠더드 오일·포드·GM·IBM·애플 등 실존 기업과 경영인, 역대 행정부와 정책, 세계 사건을 실제 연도대로 다루지만(근사), 기업의 성장과 순위는 게임 속 결과이며 실제와 다를 수 있습니다.)</span></p>
    ${has ? `<button class="btn big" data-t="continue">이어 하기</button>` : ''}
    <div class="setup">
      <h3>시작 방식</h3>
      <div class="seg">${[['person', '개인으로 시작(회사 없이 개인 재산만)'], ['company', '회사로 시작(창업 업종 공장 포함)']].map(([k, n]) => `<button class="btn sm ${st.mode === k ? 'on' : 'ghost'}" data-t="mode" data-v="${k}">${n}</button>`).join('')}</div>
      <h3>목표</h3>
      <div class="seg">${Object.entries(GOALS).map(([k, g]) => `<button class="btn sm ${st.goal === k ? 'on' : 'ghost'}" data-t="goal" data-v="${k}" title="${g.d}">${g.n}</button>`).join('')}</div>
      <label>${st.mode === 'person' ? '나중에 세울 회사 이름' : '회사 이름'}<input id="tName" maxlength="10" value="애틀랜틱" autocomplete="off"></label>
      <label>${st.mode === 'person' ? '이름' : '창업자'}<input id="tFounder" maxlength="16" placeholder="비우면 무작위" autocomplete="off"></label>
      <h3>${st.mode === 'person' ? '관심 업종(창업할 때 기본값)' : '창업 업종'}</h3>
      <div class="cts">${CTYPES.map(c => `<button class="ct ${st.ct === c.id ? 'on' : ''}" data-t="ct" data-v="${c.id}"><b>${c.n}</b><span>${c.desc}</span><span class="small gold">${c.bonus}</span><span class="small dim">처음 업종: ${c.types.map(t => BT[t].n).join('·')}</span></button>`).join('')}</div>
      <h3>본사</h3>
      <div class="seg">${HQ_CHOICES.map(r => `<button class="btn sm ${st.hq === r ? 'on' : 'ghost'}" data-t="hq" data-v="${r}">${MAP.units[r].n}</button>`).join('')}</div>
      <h3>난이도</h3>
      <div class="seg">${(st.mode === 'person' ? [['easy', '쉬움(개인 재산 3억 달러)'], ['normal', '보통(1.5억 달러)'], ['hard', '어려움(6,000만 달러)']] : [['easy', '쉬움(자본 1.5억 달러)'], ['normal', '보통(7,000만 달러)'], ['hard', '어려움(3,000만 달러)']]).map(([k, n]) => `<button class="btn sm ${st.diff === k ? 'on' : 'ghost'}" data-t="diff" data-v="${k}">${n}</button>`).join('')}</div>
      <button class="btn big" data-t="start">${st.mode === 'person' ? '시작하기' : '창업하기'}</button>
      <button class="btn ghost sm" data-t="import">저장 문자열 불러오기</button>
    </div>
    <p class="small dim credit">지도: 미국 인구 조사국 카운티 경계(us-atlas, 2020년 인구)를 도시권과 주로 묶음. 경제 지표·수출 규모는 게임용 근사치(금액은 2020년 달러 가치).</p>
  </div>`;
  const box = $('#titleBox');
  box.hidden = false; box.innerHTML = html();
  box.onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const t = b.dataset.t;
    if (t === 'ct' || t === 'hq' || t === 'diff' || t === 'mode' || t === 'goal') {
      const keep = [$('#tName').value, $('#tFounder').value];
      st[t] = b.dataset.v; box.innerHTML = html(); $('#tName').value = keep[0]; $('#tFounder').value = keep[1];
      if (t === 'ct') st.hq = CT[st.ct].hq;
      if (t === 'mode') { st.goal = st.mode === 'person' ? 'rich' : 'corp'; box.innerHTML = html(); $('#tName').value = keep[0]; $('#tFounder').value = keep[1]; }
    } else if (t === 'start') {
      const name = ($('#tName').value || '애틀랜틱').trim() || '애틀랜틱';
      const founder = ($('#tFounder').value || '').trim();
      Game.S = newGame({name, founder: founder || undefined, ct: st.ct, hq: st.hq, diff: st.diff, mode: st.mode, goal: st.goal});
      if (st.mode === 'person') UI.found = {ct: st.ct, hq: st.hq, cap: 0.6, n: name};
      startGame(true);
    } else if (t === 'continue') {
      try { Game.S = loadStr(localStorage.getItem(SAVE_KEY)); startGame(false); } catch (err) { toast('저장을 불러오지 못했습니다: ' + err.message); }
    } else if (t === 'import') importDialog();
  };
}
function startGame(fresh) {
  $('#titleBox').hidden = true; $('#game').hidden = false;
  if (!Game.mapReady) { MapView.init($('#map'), (r, level) => { const D = DG[r]; if (!D) return; UI.tab = 'region'; $('#panel').scrollTop = 0; if (level === 0) { UI.zone = D.z; UI.unit = null; UI.region = null; MapView.focus(D.z); } else if (level === 1) { UI.zone = D.z; UI.unit = D.u; UI.region = null; MapView.focus(D.u, 90); } else { UI.zone = D.z; UI.unit = D.u; UI.region = r; } UI.dirty = true; renderAll(); }); Game.mapReady = true; }
  UI.region = null; UI.tab = Game.S.cos.p.unfounded ? 'me' : 'group'; UI.mode = 'mine';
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
  if (typeof personAct === 'function') { const r = personAct(a, d, el); if (r === 'modal') return; if (r) { UI.dirty = true; renderAll(); return; } }
  if (P && P.unfounded && typeof PERSON_FREE !== 'undefined' && !PERSON_FREE.has(a)) { toast('먼저 회사를 세우세요(개인 탭)'); return; }
  switch (a) {
    case 'speed': setSpeed(+d.v); break;
    case 'tabClose': UI.tab = null; break;
    case 'resF': UI.resF = d.v || null; break;
    case 'olTog': UI.olOpen = !UI.olOpen; break;
    case 'olSec': (UI.olShut || (UI.olShut = {}))[d.v] = !(UI.olShut || {})[d.v]; break;
    case 'evOpen': renderEvent(); return;
    case 'invPick': invPickDialog(); return;
    case 'tab': UI.tab = UI.tab === d.v ? null : d.v; if (d.v === 'log') UI.newLog = false; $('#panel').scrollTop = 0; break;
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
    case 'invmap': closeModal(); UI.bt = d.v; UI.mode = 'invest'; MapView.reset(); toast(`투자 지도: ${BT[d.v].n}`); break;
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
    case 'usd': { const got = borrowUSD(S, P, Math.max(0, Math.min(creditLimit(S, P) - debtOf(P), Math.max(0, equityOf(S, P)) * 0.8 + 20 - usdW(P))) * +d.v); if (got) toast(`런던에서 ${money(got)}을(를) 빌렸습니다`); break; }
    case 'usdRepay': { const got = repayUSD(S, P, Math.max(0, P.cash)); toast(`파운드 빚 ${money(got)}을(를) 갚았습니다`); break; }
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
    case 'techClick': { // 기술 나무: 열린 기술은 바로 연구, 잠긴 기술은 경로를 대기열로
      const id = d.v; if (P.techs[id] != null) break;
      const path = techPath(P, id), blk = techBlock(S, P, path[0]);
      if (blk) { toast(blk); break; }
      if (P.rnd.tgt && P.rnd.tgt !== path[0] && !path.includes(P.rnd.tgt)) P.rnd.q = [P.rnd.tgt].concat((P.rnd.q || []).filter(x => x !== P.rnd.tgt)); // 하던 연구는 대기열 맨 앞으로
      P.rnd.tgt = path[0];
      P.rnd.q = path.slice(1).concat((P.rnd.q || []).filter(x => !path.includes(x)));
      if (path.length > 1) toast(`경로 연구: ${path.map(x => TK[x].n).join(' → ')}`); else toast(`연구: ${TK[id].n}`);
      if (P.rnd.pct <= 0) { P.rnd.pct = 2; toast('연구 개발비를 매출의 2%로 정했습니다'); }
      break;
    }
    case 'techUnq': P.rnd.q = (P.rnd.q || []).filter(x => x !== d.v); break;
    case 'techClr': P.rnd.q = []; break;
    case 'techWide': UI.techWide = !UI.techWide; break;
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
  else if (e.key === '/') { e.preventDefault(); if (!UI.olOpen) { UI.olOpen = true; renderMapUI(); } const i = $('#olSearch'); if (i) i.focus(); }
  else if (e.key === 'o' || e.key === 'O') { UI.olOpen = !UI.olOpen; renderMapUI(); }
  else if (e.key === 'r' || e.key === 'R') { UI.mode = UI.mode === 'res' ? 'mine' : 'res'; UI.dirty = true; renderAll(); }
  else if (e.key === 'Escape') { if (UI.region) UI.region = null; else if (!UI.unit && !UI.zone && UI.tab) UI.tab = null; else if (UI.unit) UI.unit = null; else UI.zone = null; UI.dirty = true; renderAll(); }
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
  const me = Game.S && Game.S.me, pm = me && me.mode === 'person';
  showModal(`<h2>${first ? (pm ? '1836년 1월, 뉴욕' : '창업을 축하합니다') : '도움말'}</h2><div class="help">
    <p><b>목표</b> — ${me ? esc(GOALS[me.goal].d) : '2026년 12월에 기업 순위(자산 총액) 1위'}. ${pm ? '개인 파산(갚을 재산이 없는 빚)이면 끝납니다. 회사가 무너져도 개인 재산은 남습니다(유한 책임).' : '부도가 나면 끝입니다.'}</p>
    <p><b>화면</b> — 지도가 화면 전체를 씁니다. 왼쪽 세로 막대의 문양 단추로 패널을 지도 위에 열고, 같은 단추나 닫기(Esc)로 닫습니다. 오른쪽 위는 날짜·속도(Space 멈춤, 1~4), 오른쪽 아래는 지도 보기 막대입니다. 휴대폰에서는 패널 단추가 화면 아래에 있습니다.</p>
    <p><b>지도 편의</b> — 지도 보기 "자원"(R)은 도시권별 탄전·철광석·유전·가스전·금속·삼림·석회석과 발견 연도를 보여 주고, 범례에서 자원 하나만 거를 수 있습니다. 지도 위 가운데 둥근 경보 단추는 적자 공장·낡은 생산 방식·현금 부족·수주 공고 같은 일을 알려 주며 누르면 해당 화면으로 갑니다. 오른쪽 개요(O)에는 공사 중 공장·연구·계열사·부동산이 모여 있고, 맨 위 찾기 칸(/)에 주·도시권·카운티·자원 이름을 넣으면 지도가 그곳으로 갑니다. 투자 지도는 범례의 "업종 고르기"로 바로 업종을 바꿉니다.</p>
    <p><b>개인</b> — 개인 탭에서 순자산·소득·세금·부호 순위를 봅니다. 개인 현금으로 회사를 세우고(자본금), 출자하고, 대표 급여를 받고, 임원(생산·기술·마케팅·재무)을 영입하고, 회사를 통째로 팔 수 있습니다. 주식·부동산을 담보로 개인 대출을 받을 수 있으나 한도를 넘으면 마진 콜로 담보 주식이 팔립니다. 12월에 소득세·양도세를 냅니다(1913년 전에는 남북 전쟁 시기를 빼면 없음).</p>
    <p><b>증권</b> — 상장 기업 주식을 사고팝니다. 주가는 기업 가치에 시장 심리를 곱한 값이고 1837·1873·1893·1907·1929·1987·2000·2008·2020년 같은 폭락이 실제 연도에 맞춰 일어납니다. 지분 51%를 공개 매수하면 경영권을 얻어 배당·투자 방침을 정하고, 우리 회사에 합병할 수 있습니다(1914년 클레이턴법 뒤에는 점유율 40% 초과 합병 금지). 우리 회사가 상장하면 우리 주식을 사고팔거나 자사주를 매입해 지분율을 바꿉니다.</p>
    <p><b>부동산</b> — 지역 탭에서 도시권마다 농지·임대 주택·상업용 건물·고층 빌딩(1885년~)을 사고 임대료를 받습니다. 지도 보기 "땅값"으로 비싼 곳을 봅니다. 1837년 토지 투기 붕괴, 대공황, 2007년 주택 거품 붕괴 때 값이 떨어집니다.</p>
    <p><b>사업 인가</b> — 공장은 인가받은 업종만 지을 수 있습니다(빅토리아 3의 회사가 거느리는 건물 종류·산업 특허장). 영향력으로 인가를 받으세요. 항공(1926년~)·인터넷(1991년~)처럼 시대가 와야 열리는 업종도 있습니다.</p>
    <p><b>공장 짓기</b> — 지도에서 지역을 누르고 "투자"에서 +1. 예상 수익률은 공사 중인 다른 기업 물량까지 반영한 가격으로 계산합니다. "지도" 버튼은 그 업종의 지역별 수익률을 색으로 보여 줍니다. 산업 단지(◆)는 처리량 +20%.</p>
    <p><b>지도</b> — 공장은 카운티에 짓습니다. 땅값·기반 시설·항만·자원·산업 단지는 카운티·도시권마다 다르고, 일손과 임금은 주(굵은 경계) 단위로 정해집니다. 서부의 주·준주는 실제로 미국 영토가 된 해부터 지을 수 있습니다(어두운 곳은 아직 아님). 멀리서는 주, 가까이 확대하면 도시권·카운티 이름이 보입니다.</p>
    <p><b>수주·인수·단지</b> — 수주 탭에서 대륙 횡단 철도·전시 군수·주간 고속도로·우주 계획·반도체 공장 같은 사업에 이익률을 써 내 입찰합니다. 지역 탭에서 다른 기업 공장을 인수하거나, 우리 공장이 3단계 이상인 카운티에 우리 이름의 산업 단지를 조성할 수 있습니다. 1961년부터 12월마다 수출 실적으로 대통령 수출상을 받고, 기록 탭에서 업적을 모읍니다.</p>
    <p><b>시장</b> — 모든 상품 값은 수요와 공급으로 정해집니다(기준가 ±75%). 다들 같은 업종에 몰리면 값이 떨어집니다. 수출 여력은 시대마다 다릅니다(1840년대 목화, 1880년대 밀·석유, 1950년대 기계·항공기, 2000년대 반도체·소프트웨어…).</p>
    <p><b>생산 방식</b> — 실질 임금은 190년 동안 수십 배 오릅니다. 사업 탭에서 새 생산 방식으로 바꾸지 않으면 공장이 적자가 됩니다. 일부 생산 방식은 자체 기술(연구 탭)이 있어야 합니다.</p>
    <p><b>기술 나무</b> — 연구 탭에서 9개 분야의 나무를 시대(I~V) 열로 봅니다. 모든 기술에는 선행 기술(다른 분야 포함)이 있고, 잠긴 기술을 누르면 빠진 선행 기술부터 대기열에 넣어 차례로 연구합니다. 연구 가능 연도보다 최대 10년 일찍 연구할 수 있으나 1년마다 비용 +12%이고, 일찍 얻은 기술의 생산 방식도 그만큼 일찍 씁니다. "넓게 보기"로 나무를 크게 봅니다.</p>
    <p><b>번영도</b> — 총자산 이익률이 높으면 오릅니다. 70 이상이면 창업 업종 보너스, 높을수록 모든 공장 처리량이 오릅니다.</p>
    <p><b>돈</b> — 금액은 2020년 가치입니다. 실질 금리(명목 금리 − 물가)만큼 이자를 냅니다. 물가가 떨어지던 19세기 말과 대공황에는 실질 금리가 높아 빚이 무거워지고, 1940년대·1970년대에는 빚이 저절로 줄어듭니다. 공황(1837·1857·1873·1893·1907·1929)과 2008년 금융 위기에는 대출 한도가 줄어드니 대비하세요.</p>
    <p><b>승계</b> — 창업자와 대표는 늙고 죽습니다. 후계자(가문 또는 전문 경영인)를 고르고 1916년부터는 연방 상속세를 내야 하며, 밀려난 야심가는 계열사를 들고 나갈 수 있습니다.</p>
    <p><b>무역·세계·국가 사업</b> — 무역 탭에서 시장별 영업망을 열고 통상 협정·통상 장벽을 확인합니다. 세계 탭의 지도에서 미국 자본이 들어갈 수 있는 나라를 골라 해외 공장·자원 개발에 투자합니다(혁명·국유화로 잃을 수 있음). 정부 탭에서 지금 행정부의 정책과 국가 사업 진행을 보고, 출연하거나 공장을 지어 기여하면 보상을 받습니다. 사업 탭에서 계열사마다 동력·물류·자동화 방식을 고릅니다.</p>
    <p class="dim small">시간은 하루 단위로 흐릅니다(기본 속도 0.2초 = 1일). 공사는 날마다 나아가고, 생산·시장·결산·인구는 매달 1일에 정산됩니다. 조작: Space 멈춤/재개, 1~4 속도(하루 0.2·0.1·0.04·0.008초), 휠·두 손가락으로 지도 확대, Esc 지역 선택 해제. 진행은 15초마다 이 브라우저에 저장됩니다.</p></div>
    <div class="btns"><button class="btn" data-a="close">${first ? '시작하기' : '닫기'}</button></div>`);
}
function gameOver() {
  const S = Game.S, P = S.cos.p;
  const ranks = rankAll(S);
  const end = S.over.why === 'end';
  const rank = P.alive ? P.rank : null;
  if (!end) P.assets = 0;
  const me = S.me, goal = me ? me.goal : 'corp', rr = me ? richRank(S) : null;
  let grade = !P.alive ? 'F' : rank === 1 ? 'S' : rank <= 2 ? 'A' : rank <= 4 ? 'B' : 'C';
  if (me && goal !== 'corp') grade = S.over.why === 'personal' ? 'F' : rr === 1 ? 'S' : rr <= 3 ? 'A' : rr <= 10 ? 'B' : 'C';
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ }
  const hl = S.log.filter(l => l.k === 'biz' && /인가|브랜드|민영화|인수|취임|연구 완료/.test(l.m)).slice(-12);
  showModal(`<div class="over"><span class="grade g-${grade}">${grade}</span>
    <h2>${end ? '2026년 12월 — 결산' : S.over.why === 'personal' ? '개인 파산' : '부도 — 회사 청산'}</h2>
    ${me ? `<p>${esc(mePerson(S).n)}(${me.gen}대)의 개인 순자산 <b>${money(netWorth(S))}</b>, 부호 순위 <b>${rr}위</b>. 목표: ${esc(GOALS[goal].n)}. 낸 개인 세금 ${money(me.taxPaid)}.</p>` : ''}
    <p>${P.unfounded ? '끝날 때 회사는 없었습니다.' : end ? `${esc(P.n)}은(는) 기업 순위 <b>${rank}위</b>로 ${END_YEAR - START_YEAR + 1}년을 마쳤습니다.` : `${esc(P.n)}이(가) ${dateStr(S.t)}에 무너졌습니다.`}</p>
    <div class="kpis"><div><em>자산 총액</em><b>${money(P.assets || 0)}</b></div><div><em>매출/월</em><b>${money((P.f && P.f.rev) || 0)}</b></div><div><em>${P.listed ? '시가 총액' : '기업 가치'}</em><b>${money(marketCap(S, P))}</b></div>
      <div><em>계열사</em><b>${ownedTypes(S, P).length}곳</b></div><div><em>브랜드</em><b>${Object.keys(P.brands).length}개</b></div><div><em>경영 세대</em><b>${P.gen}대</b></div></div>
    <h3>기업 순위</h3><ol class="small">${ranks.filter(c => c.alive).slice(0, 8).map(c => `<li class="${c.id === 'p' ? 'gold' : ''}">${esc(c.n)} — ${money(c.assets)}</li>`).join('')}</ol>
    ${achCard()}
    <h3>회사의 발자취</h3><ul class="small">${hl.map(l => `<li>${START_YEAR + Math.floor(l.t / 12)}년 ${esc(l.m)}</li>`).join('')}</ul>
    <div class="btns"><button class="btn" id="oNew">새 게임</button><button class="btn ghost" data-a="close">지도 보기</button></div></div>`);
  $('#oNew').onclick = () => { closeModal(); $('#game').hidden = true; titleScreen(); };
}

/* ── 시작 ───────────────────────────────── */
window.addEventListener('load', () => {
  titleScreen();
  requestAnimationFrame(loop);
});
