'use strict';
/* 자본의 대륙 — 지도 편의 기능
   ① 자원 지도(지도 보기 "자원"): 도시권별 매장 자원과 발견 연도, 자원별 거르기
   ② 경보 막대: 지도 위 가운데에 놓치기 쉬운 문제를 문양 단추로(누르면 해당 화면으로)
   ③ 개요(아웃라이너): 지도 오른쪽에 공사 중 공장·연구·계열사·보유 부동산 요약과 지역 검색
   대전략 게임의 지도 렌즈·경보·아웃라이너 방식에서 착안한 창작 구현이다. */

const RES_KEYS = ['coal', 'ore', 'oil', 'gas', 'metals', 'timber', 'limestone'];
const RES_COLOR = {coal: [150, 152, 160], ore: [206, 98, 72], oil: [222, 172, 62], gas: [104, 198, 228], metals: [184, 140, 232], timber: [92, 182, 104], limestone: [232, 224, 196]};
// 자원을 쓰는 업종(자원 지도 범례·툴팁에 쓴다)
function resTypes(k) { return Object.keys(BT).filter(t => BT[t].res === k && !BT[t].ovOnly); }

/* ── ① 자원 지도 ─────────────────────────── */
// 지도 칸 색: 거른 자원이 있으면 그 자원만, 없으면 발견된 자원 중 첫째(여럿이면 조금 밝게)
function resColor(r, yf) {
  const u = DG[r].u, ry = UNIT_RES_Y[u];
  const base = [34, 42, 54];
  if (!ry) return {fill: lerpColor(base, base, 0)};
  const f = UI.resF;
  const keys = f ? (ry[f] != null ? [f] : []) : RES_KEYS.filter(k => ry[k] != null);
  if (!keys.length) return {fill: lerpColor(base, base, 0)};
  const now = keys.filter(k => ry[k] <= yf);
  if (!now.length) return {fill: lerpColor(base, RES_COLOR[keys[0]], 0.22), hatch: true}; // 아직 발견 전
  const c = RES_COLOR[now[0]];
  return {fill: lerpColor(c, [255, 255, 255], now.length > 1 ? 0.12 : 0)};
}
function resTipLine(r, yf) {
  const ry = UNIT_RES_Y[DG[r].u];
  if (!ry) return '';
  return '<br>자원: ' + RES_KEYS.filter(k => ry[k] != null).map(k => ry[k] <= yf ? `<b>${esc(resName(k))}</b>` : `<span class="dim">${esc(resName(k))}(${ry[k]}년 발견)</span>`).join(', ');
}
function resLegendHTML() {
  const yf = yearF(Game.S);
  const cnt = k => Object.keys(UNIT_RES_Y).filter(u => UNIT_RES_Y[u][k] != null && UNIT_RES_Y[u][k] <= yf).length;
  return `<div class="lg-res"><button class="lg-b ${!UI.resF ? 'on' : ''}" data-a="resF" data-v="">전체</button>${RES_KEYS.map(k => `<button class="lg-b ${UI.resF === k ? 'on' : ''}" data-a="resF" data-v="${k}" title="${esc(resTypes(k).map(t => BT[t].n).join(', '))} — 발견된 도시권 ${cnt(k)}곳"><i class="sw" style="background:rgb(${RES_COLOR[k].join(',')})"></i>${esc(resName(k))}</button>`).join('')}</div>
    <span class="dim">흐린 색·점선 테두리 = 아직 발견 전(마우스를 올리면 발견 연도). ${UI.resF ? `${esc(resName(UI.resF))}을(를) 쓰는 업종: ${esc(resTypes(UI.resF).map(t => BT[t].n).join(', '))}` : '자원을 누르면 그 자원만 보입니다'}</span>`;
}

/* ── 투자 지도 업종 고르기 ────────────────── */
function invPickDialog() {
  const S = Game.S, P = S.cos.p;
  const ts = Object.keys(BT).filter(t => !BT[t].ovOnly && typeAvail(S, P, t));
  showModal(`<h2>투자 지도 — 업종 고르기</h2><p class="small dim">고른 업종을 1단계 지을 때의 예상 연 수익률을 지도에 칠합니다(인가가 없어도 볼 수 있습니다).</p>
    <div class="pick">${ts.map(t => `<button class="btn sm ${UI.bt === t ? 'on' : ''}" data-a="invmap" data-v="${t}">${esc(BT[t].n)}${P.ch.includes(t) ? '' : ' <span class="dim small">미인가</span>'}</button>`).join('')}</div>
    <div class="btns"><button class="btn ghost" data-a="close">닫기</button></div>`);
}

/* ── ② 경보 ─────────────────────────────── */
// {k 종류, ic 문양, c 색 등급, t 제목, d 설명, a/v 누르면 할 일}
function alertsList() {
  const S = Game.S, P = S.cos.p, out = [];
  const me = S.me;
  if (me && me.cash < 0) out.push({k: 'mecash', ic: 'purse', c: 'bad', t: '개인 현금 부족', d: '모자란 만큼 개인 빚이 늘어납니다', a: 'tab', v: 'me'});
  if (S.queue && S.queue.length) out.push({k: 'ev', ic: 'log', c: 'gold', t: '결정할 사건', d: S.queue.length + '건', a: 'evOpen', v: ''});
  if (P.unfounded) return out;
  const mine = S.bld.filter(b => b.o === 'p' && b.lv > 0);
  const old = [], loss = [];
  mine.forEach(b => {
    const next = BT[b.t].pm.map((pm, i) => i).filter(i => i > b.pm && pmAvail(S, P, b.t, i, b.r)).pop();
    if (next != null && (b.margin || 0) < 0.08) old.push(b);
    else if ((b.margin || 0) < -0.05 && b.loss > 6) loss.push(b);
  });
  if (P.cash < 0) out.push({k: 'cash', ic: 'cash', c: 'bad', t: '회사 현금 부족', d: '넉 달 넘게 이어지면 부도 위기입니다', a: 'tab', v: 'finance'});
  if (debtOf(P) > creditLimit(S, P)) out.push({k: 'debt', ic: 'debt', c: 'bad', t: '대출 한도 초과', d: '은행이 상환을 요구합니다', a: 'tab', v: 'finance'});
  if (loss.length) out.push({k: 'loss', ic: 'net', c: 'bad', t: '계속 적자인 공장 ' + loss.length + '곳', d: loss.slice(0, 3).map(b => regionName(b.r) + ' ' + BT[b.t].n).join(', '), a: 'biz', v: loss[0].t});
  if (old.length) out.push({k: 'pm', ic: 'biz', c: 'warn', t: '낡은 생산 방식 ' + old.length + '곳', d: old.slice(0, 3).map(b => regionName(b.r) + ' ' + BT[b.t].n).join(', ') + ' — 더 나은 방식으로 바꿀 수 있습니다', a: 'biz', v: old[0].t});
  if (!P.rnd.tgt && P.rnd.pct > 0) out.push({k: 'rnd', ic: 'tech', c: 'info', t: '연구 대상 없음', d: '기술을 고르면 연구비가 쓰입니다', a: 'tab', v: 'tech'});
  const tn = (S.tenders || []).filter(T => T.bid == null && !tenderBlock(S, P, T)).length;
  if (tn) out.push({k: 'tender', ic: 'deal', c: 'gold', t: '수주 공고 ' + tn + '건', d: '입찰할 수 있는 공사가 있습니다', a: 'tab', v: 'deal'});
  if (P.infl >= 120) out.push({k: 'infl', ic: 'infl', c: 'violet', t: '영향력 여유', d: '새 사업 인가나 브랜드에 쓸 수 있습니다', a: 'tab', v: 'gov'});
  if (!mine.length && !S.bld.some(b => b.o === 'p' && b.q.length)) out.push({k: 'nobld', ic: 'mine', c: 'info', t: '공장이 없음', d: '지역 탭에서 공장을 지으세요', a: 'tab', v: 'region'});
  return out;
}
function renderAlerts() {
  const box = $('#alerts'); if (!box) return;
  const l = alertsList();
  const key = l.map(x => x.k + x.t).join('|');
  if (box._k === key) return; // 바뀐 것이 없으면 다시 그리지 않는다(누르는 중 깜박임 방지)
  box._k = key;
  box.innerHTML = l.slice(0, 9).map(x => `<button class="al al-${x.c}" data-a="${x.a}" data-v="${esc(x.v)}" title="${esc(x.t)} — ${esc(x.d)}" aria-label="${esc(x.t)}">${ico(x.ic)}</button>`).join('');
}

/* ── ③ 개요(아웃라이너) ───────────────────── */
function olSec(k, title, n, body) {
  const open = !(UI.olShut || {})[k];
  return `<div class="ol-sec"><button class="ol-st" data-a="olSec" data-v="${k}"><i class="chev ${open ? 'open' : ''}"></i>${title}${n != null ? ` <span class="dim">${n}</span>` : ''}</button>${open ? `<div class="ol-b">${body}</div>` : ''}</div>`;
}
function renderOutliner() {
  const box = $('#outliner'); if (!box) return;
  box.classList.toggle('shut', !UI.olOpen);
  const tog = $('#olTog'); if (tog) tog.setAttribute('aria-expanded', !!UI.olOpen);
  if (!UI.olOpen) return;
  const S = Game.S, P = S.cos.p, me = S.me, out = [];
  const body = $('#olBody');
  if (!P.unfounded) {
    // 공사 중
    const q = S.bld.filter(b => b.o === 'p' && b.q.length);
    out.push(olSec('build', '공사 중', q.reduce((x, b) => x + b.q.length, 0), q.length ? q.slice(0, 12).map(b => `<div class="ol-i click" data-a="region" data-v="${b.r}" title="${esc(regionName(b.r))}"><span>${esc(BT[b.t].n)} <span class="dim">${esc(regionName(b.r))}</span></span><b>+${b.q.length} · ${Math.ceil(b.q[0])}개월</b></div>`).join('') + (q.length > 12 ? `<div class="dim small">외 ${q.length - 12}곳</div>` : '') : '<div class="dim small">없음</div>'));
    // 연구
    const T = P.rnd.tgt && TK[P.rnd.tgt];
    out.push(olSec('rnd', '연구', null, T ? `<div class="ol-i click" data-a="tab" data-v="tech"><span>${esc(T.n)}</span><b>${pct(Math.min(1, P.rnd.prog / techCost(S, P, T.id)))}</b></div>${bar(P.rnd.prog, techCost(S, P, T.id), 'var(--brass)')}${(P.rnd.q || []).length ? `<div class="dim small">대기열 ${P.rnd.q.length}개</div>` : ''}` : '<div class="ol-i click" data-a="tab" data-v="tech"><span class="warn">연구 대상 없음</span></div>'));
    // 계열사
    const by = {};
    S.bld.forEach(b => { if (b.o !== 'p' || b.lv <= 0) return; const x = by[b.t] || (by[b.t] = {lv: 0, rev: 0, pr: 0}); x.lv += b.lv; x.rev += b.rev || 0; x.pr += b.pr || 0; });
    const ts = Object.keys(by).sort((a, b) => by[b].rev - by[a].rev);
    out.push(olSec('aff', '계열사', ts.length, ts.length ? ts.map(t => `<div class="ol-i click" data-a="biz" data-v="${t}"><span>${esc(BT[t].n)} <span class="dim">${by[t].lv}단계</span></span><b class="${cls(by[t].pr)}">${by[t].rev ? pct(by[t].pr / by[t].rev) : '-'}</b></div>`).join('') : '<div class="dim small">없음</div>'));
  }
  if (me && (me.re || []).length) {
    const by = {}; me.re.forEach(h => { if (h.n > 0) by[h.u] = (by[h.u] || 0) + h.n; });
    const us = Object.keys(by);
    if (us.length) out.push(olSec('re', '부동산', us.length, us.slice(0, 10).map(u => `<div class="ol-i click" data-a="unit" data-v="${u}"><span>${esc(regionName(u))}</span><b>${by[u]}채</b></div>`).join('')));
  }
  const html = out.join('');
  if (body._h !== html) { body._h = html; body.innerHTML = html; }
}

/* ── 지역 검색 ───────────────────────────── */
function regionSearch(q) {
  q = q.trim().toLowerCase();
  if (!q) return [];
  const yf = yearF(Game.S), res = [];
  const hit = s => s && String(s).toLowerCase().includes(q);
  for (const z in MAP.zones) if (hit(MAP.zones[z].n) || hit(z)) res.push({k: 'zone', v: z, n: MAP.zones[z].n, d: '주'});
  for (const u of UIDS) if (hit(U[u].n) || hit(u)) res.push({k: 'unit', v: u, n: U[u].n, d: '도시권 · ' + zoneName(U[u].z)});
  if (res.length < 12) for (const r of RIDS) { if (hit(DG[r].n)) { res.push({k: 'region', v: r, n: DG[r].n, d: '카운티 · ' + zoneName(DG[r].z)}); if (res.length >= 30) break; } }
  // 자원 이름으로도 찾는다(그 자원이 있는 도시권)
  RES_KEYS.forEach(k => { if (hit(resName(k))) Object.keys(UNIT_RES_Y).forEach(u => { if (U[u] && UNIT_RES_Y[u][k] != null) res.push({k: 'unit', v: u, n: U[u].n, d: resName(k) + (UNIT_RES_Y[u][k] > yf ? ` · ${UNIT_RES_Y[u][k]}년 발견` : '')}); }); });
  return res.slice(0, 14);
}
function renderSearch() {
  const inp = $('#olSearch'), box = $('#olRes'); if (!inp || !box) return;
  const l = regionSearch(inp.value);
  box.innerHTML = inp.value.trim() ? (l.length ? l.map(x => `<button class="ol-i ol-r" data-a="${x.k}" data-v="${x.v}"><span>${esc(x.n)}</span><span class="dim small">${esc(x.d)}</span></button>`).join('') : '<div class="dim small ol-none">찾은 곳이 없습니다</div>') : '';
}
function initOutliner() {
  if (UI.olOpen == null) UI.olOpen = window.innerWidth > 820;
  const inp = $('#olSearch');
  if (inp && !inp._on) {
    inp._on = true;
    inp.addEventListener('input', renderSearch);
    inp.addEventListener('keydown', e => {
      if (e.key === 'Escape') { inp.value = ''; renderSearch(); inp.blur(); }
      else if (e.key === 'Enter') { const b = $('#olRes [data-a]'); if (b) b.click(); }
    });
  }
}
function renderMapUI() { initOutliner(); renderAlerts(); renderOutliner(); }
