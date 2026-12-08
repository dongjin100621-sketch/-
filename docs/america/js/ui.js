'use strict';
/* 자본의 대륙 — 화면(탭·창·차트). 시뮬레이션 상태 S는 Game.S에 있다. */
const UI = {tab: 'group', region: null, unit: null, zone: null, good: null, mode: 'mine', bt: null, logF: 'all', sortR: 'mine', dirty: true, charts: {}};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const money = v => fmtMoney(v);
const pct = (v, d) => (v * 100).toFixed(d == null ? 0 : d) + '%';
const sgn = v => (v >= 0 ? '+' : '') ;
const cls = v => v > 0 ? 'good' : v < 0 ? 'bad' : '';
const stars = n => `<span class="meter5" title="${n}/5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
function bar(v, max, color, label) {
  const w = Math.max(0, Math.min(100, v / max * 100));
  return `<div class="bar"><i style="width:${w}%;background:${color || 'var(--acc)'}"></i>${label != null ? `<span>${label}</span>` : ''}</div>`;
}
function chip(t, title, c) { return `<span class="chip ${c || ''}"${title ? ` title="${esc(title)}"` : ''}>${t}</span>`; }
function affName(C, t) { return C.n + ' ' + BT[t].aff; }
function coName(C) { return C.state ? '공기업' : C.n; }
function coDot(C) { return `<i class="dot" style="background:${C.color}"></i>`; }

const TABS = [
  ['me', '개인'], ['stock', '증권'], ['group', '회사'], ['region', '지역'], ['biz', '사업'], ['market', '시장'], ['finance', '재무'],
  ['gov', '정부'], ['trade', '무역'], ['world', '세계'], ['pop', '인구'], ['deal', '수주'], ['tech', '연구'], ['rank', '순위'], ['log', '기록']
];
const MODES = [['mine', '우리 공장'], ['owner', '기업 판도'], ['invest', '투자 지도'], ['pop', '밀도'], ['unemp', '실업'], ['wage', '임금'], ['infra', '기반 시설'], ['cx', '산업 단지'], ['land', '땅값'], ['res', '자원']];

/* ── 상단 막대 ─────────────────────────── */
function renderTop() {
  const S = Game.S, P = S.cos.p;
  const F = P.f || {};
  const dr = debtOf(P) / Math.max(1, equityOf(S, P));
  const pTop = typeof personTopHTML === 'function' ? personTopHTML(S) : '';
  const coTop = P.unfounded ? `<span title="회사를 세우면 회사 지표가 나옵니다">${ico('company')}<em>회사</em><b class="dim">없음</b></span>` : `
      <span title="회사 현금">${ico('cash')}<em>${S.me ? '회사 현금' : '현금'}</em><b class="${P.cash < 0 ? 'bad' : ''}">${money(P.cash)}</b></span>
      <span title="한 달 순이익">${ico('net')}<em>순익/월</em><b class="${cls(F.net || 0)}">${money(F.net || 0)}</b></span>
      <span title="부채(부채 비율)">${ico('debt')}<em>부채</em><b class="${dr > 4 ? 'bad' : dr > 2.5 ? 'warn' : ''}">${money(debtOf(P))}</b></span>
      <span title="영향력 — 사업 인가·독점·브랜드에 쓴다">${ico('infl')}<em>영향력</em><b class="violet">${Math.floor(P.infl)}</b></span>
      <span title="번영도(회사가 잘나갈수록 오른다)">${ico('prosper')}<em>번영도</em><b class="${P.prosper >= 70 ? 'gold' : P.prosper < 20 ? 'bad' : ''}">${Math.round(P.prosper)}</b></span>
      <span title="기업 순위(자산 총액)">${ico('rank')}<em>순위</em><b>${P.rank || '-'}위</b></span>`;
  const flag = P.unfounded ? `<div class="t-flag none" title="아직 회사가 없습니다">${ico('me')}</div>`
    : `<div class="t-flag" style="--co:${P.color}" title="${esc(P.n)}"><b>${esc((P.n || '?').slice(0, 1))}</b></div>`;
  $('#top').innerHTML = `${flag}
    <div class="t-stats">${pTop}${coTop}
    </div>
    <div class="t-clock">
      <div class="t-date"><b>${START_YEAR + Math.floor(S.t / 12)}</b>년 <b>${S.t % 12 + 1}</b>월 <b class="t-day">${S.d || 1}</b>일</div>
      <div class="t-speed" role="group" aria-label="속도">
        ${['정지', '1', '2', '3', '4'].map((s, i) => `<button data-a="speed" data-v="${i}" class="${Game.speed === i ? 'on' : ''}" title="${i ? ['', '하루 0.2초', '하루 0.1초', '하루 0.04초', '하루 0.008초'][i] : '멈춤'} (${i === 0 ? 'Space' : i})" aria-label="${i ? '속도 ' + i : '멈춤'}">${i ? '<i class="pip"></i>'.repeat(i) : ico('pause')}</button>`).join('')}
      </div>
    </div>
    <button class="t-menu" data-a="menu" aria-label="메뉴" title="메뉴">${ico('menu')}</button>`;
}

/* ── 지도 ───────────────────────────────── */
function lerpColor(a, b, k) { // a,b: [r,g,b]
  k = Math.max(0, Math.min(1, k));
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`;
}
const LAND = [52, 102, 166], LAND_D = [30, 62, 104], LAND_L = [128, 176, 232]; // 지도 기본색(남한 파랑)
function regionLevels(S) {
  const by = {};
  S.bld.forEach(b => { if (isOv(b.r) || b.lv <= 0) return; const x = by[b.r] || (by[b.r] = {tot: 0, o: {}}); x.tot += b.lv; x.o[b.o] = (x.o[b.o] || 0) + b.lv; });
  return by;
}
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function paintMap() {
  const S = Game.S, P = S.cos.p, yf = yearF(S);
  const lv = regionLevels(S);
  let maxMine = 1, maxTot = 1, maxDen = 1;
  for (const r in lv) { maxMine = Math.max(maxMine, lv[r].o.p || 0); maxTot = Math.max(maxTot, lv[r].tot); }
  const den = {}; RIDS.forEach(r => { den[r] = Math.log10(1 + unitPop(r, yf) * 1e4 / DG[r].a); maxDen = Math.max(maxDen, den[r]); });
  let inv = {};
  if (UI.mode === 'invest' && UI.bt) { // 구역 3,481곳 계산은 달마다 한 번만
    const key = UI.bt + '|' + S.t;
    if (UI.invKey !== key) { UI.invKey = key; UI.inv = {}; if (typeAvail(S, P, UI.bt)) RIDS.forEach(r => { if (regionOk(S, UI.bt, r)) UI.inv[r] = estLevel(S, P, UI.bt, r, bestPM(S, P, UI.bt, r), true).roi; }); }
    inv = UI.inv;
  }
  const colorOf = r => {
    const L = lv[r] || {tot: 0, o: {}};
    switch (UI.mode) {
      case 'mine': return {fill: (L.o.p ? lerpColor([176, 140, 62], [246, 200, 90], Math.sqrt((L.o.p) / maxMine)) : lerpColor(LAND, [96, 146, 206], Math.sqrt(L.tot / maxTot)))};
      case 'owner': {
        let best = null, bv = 0; for (const o in L.o) if (L.o[o] > bv) { bv = L.o[o]; best = o; }
        if (!best) return {fill: lerpColor(LAND, LAND, 0)};
        return {fill: lerpColor(LAND, hexRgb(S.cos[best].color), 0.35 + 0.65 * Math.sqrt(L.tot / maxTot))};
      }
      case 'pop': return {fill: lerpColor(LAND_D, LAND_L, (den[r] - 1) / Math.max(0.5, maxDen - 1))};
      case 'unemp': { const R = S.reg[DG[r].z], un = S.nat.unemp || 0.04; return {fill: R.unemp == null ? 'rgb(42,49,56)' : R.unemp >= un ? lerpColor(LAND, [222, 92, 84], (R.unemp / un - 1) / 0.8) : lerpColor(LAND, [86, 196, 172], (1 - R.unemp / un) / 0.5)}; }
      case 'wage': return {fill: lerpColor(LAND_D, [236, 150, 82], (S.reg[DG[r].z].wm - 0.85) / 0.8)};
      case 'infra': return {fill: lerpColor(LAND_D, [112, 214, 192], infraOf(r, yf) / 100)};
      case 'cx': {
        const now = complexesOf(r, yf).length, later = CX_ALL.some(c => (c.r === r || c.r === DG[r].u) && c.y > yf);
        return {fill: now ? lerpColor([112, 96, 196], [184, 152, 255], Math.min(1, now / 2)) : lerpColor(LAND, LAND, 0), hatch: !now && later};
      }
      case 'res': return resColor(r, yf);
      case 'land': { if (!S.me) break; const v = landColor(S, r); return {fill: lerpColor(LAND_D, [246, 204, 100], (v + 1.6) / 1.6)}; }
      case 'invest': {
        if (!UI.bt) return {fill: lerpColor(LAND, LAND, 0)};
        if (inv[r] == null) return {fill: 'rgb(26,44,70)', hatch: true};
        return {fill: inv[r] >= 0.1 ? lerpColor([60, 110, 70], [95, 230, 140], (inv[r] - 0.1) / 0.3) : inv[r] >= 0 ? lerpColor([120, 100, 50], [200, 170, 60], inv[r] / 0.1) : lerpColor([110, 50, 50], [200, 70, 70], -inv[r] / 0.2)};
      }
    }
    return {fill: lerpColor(LAND, LAND, 0)};
  };
  const marks = [];
  const myq = {}; S.bld.forEach(b => { if (b.o === 'p' && b.q.length && !isOv(b.r)) myq[b.r] = 1; });
  RIDS.forEach(r => { const n = (lv[r] && lv[r].o.p) || 0, q = !!myq[r]; if (n || r === P.hq || q) marks.push({r, lv: n, q, n: n ? n + (q ? '+' : '') : (q ? '공사' : ''), star: r === P.hq}); });
  const colorOf2 = r => zoneOpen(DG[r].z, yf) ? colorOf(r) : {fill: 'rgb(30,36,44)'}; // 아직 미국 영토가 아닌 곳
  MapView.paint(colorOf2, UI.region, marks, (r, level) => regionTip(r, lv, inv, level));
  const leg = $('#mapLegend');
  if (leg) { const h = legendHTML(); if (leg._h !== h) { leg._h = h; leg.innerHTML = h; } const kp = UI.mode === 'res' || UI.mode === 'invest'; leg.classList.toggle('keep', kp); $('#game').classList.toggle('lgkeep', kp); }
}
function regionTip(r, lv, inv, level) {
  const S = Game.S, yf = yearF(S), D = DG[r], R = S.reg[D.z], L = lv[r] || {tot: 0, o: {}};
  let top = null, tv = 0; for (const o in L.o) if (L.o[o] > tv) { tv = L.o[o]; top = o; }
  if (!zoneOpen(D.z, yf)) return `<b>${esc(D.n)}</b><br><span class="warn">${Math.floor(REGIONS[D.z].from)}년에 미국 영토(주·준주)가 됩니다</span>`;
  let s = `<b>${esc(D.n)}</b> <span class="dim">${esc(zoneName(D.z))}주</span><br>카운티 인구 ${fmtPop(unitPop(r, yf))} · 기반 시설 ${Math.round(infraOf(r, yf))} · 임금 ×${R.wm.toFixed(2)}${R.unemp != null ? ' · 실업 ' + pct(R.unemp, 1) : ''}${portOf(r, yf) ? ' · 항만 ' + portOf(r, yf) + '급' : ''}`;
  s += resTipLine(r, yf);
  s += `<br>우리 공장 ${L.o.p || 0}단계 / 전체 ${L.tot}단계`;
  if (top) s += `<br>최대: ${esc(coName(S.cos[top]))} ${tv}단계`;
  const cx = complexesOf(r, yearF(S)); if (cx.length) s += `<br><span class="violet">${cx.map(c => esc(c.n)).join(', ')}</span>`;
  if (UI.mode === 'invest' && UI.bt) s += `<br>${esc(BT[UI.bt].n)} 예상 수익률: ${inv[r] == null ? '지을 수 없음' : `<b class="${cls(inv[r])}">${pct(inv[r])}</b>/년`}`;
  return s;
}
function legendHTML() {
  const L = {mine: '금색이 짙을수록 우리 공장이 많음 · 본사 표식', owner: '가장 많은 공장을 가진 기업의 색', invest: UI.bt ? `${BT[UI.bt].n} 1단계 예상 연 수익률(초록 ≥10%)` : '지역 탭에서 업종의 "투자 지도"를 누르세요', pop: '인구 밀도', unemp: '주 실업률(빨강 = 전국보다 높음, 초록 = 낮음)', wage: '임금 수준(일손이 모자라면 오름)', infra: '기반 시설(도로·항만·철도)', cx: '보라 = 지정된 산업 단지, 빗금 = 나중에 지정', land: '상업용 건물 값(도시권별, 밝을수록 비쌈) — 지역 탭에서 부동산을 사고팝니다'};
  if (UI.mode === 'res') return resLegendHTML();
  if (UI.mode === 'invest') return `<span>${L.invest}</span> <button class="lg-b" data-a="invPick">업종 고르기</button>`;
  return `<span>${L[UI.mode]}</span>`;
}

/* ── 공통 차트 ─────────────────────────── */
function drawLine(cv, series, opt) {
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  cv.width = w * dpr; cv.height = h * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const css = getComputedStyle(document.body);
  let lo = Infinity, hi = -Infinity, n = 0;
  series.forEach(s => s.d.forEach(v => { if (v == null) return; lo = Math.min(lo, v); hi = Math.max(hi, v); }), series.forEach(s => { n = Math.max(n, s.d.length); }));
  if (!isFinite(lo)) return;
  if (opt && opt.zero) lo = Math.min(0, lo);
  if (hi === lo) hi = lo + 1;
  const pad = 4, L = 4, R = w - 4, T = 6, B = h - 14;
  g.strokeStyle = css.getPropertyValue('--line'); g.lineWidth = 1;
  if (lo < 0 && hi > 0) { const y0 = B - (0 - lo) / (hi - lo) * (B - T); g.beginPath(); g.moveTo(L, y0); g.lineTo(R, y0); g.stroke(); }
  series.forEach(s => {
    g.strokeStyle = s.c; g.lineWidth = s.w || 1.6; g.beginPath();
    let first = true;
    s.d.forEach((v, i) => { if (v == null) return; const x = L + i / Math.max(1, n - 1) * (R - L), y = B - (v - lo) / (hi - lo) * (B - T); if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); });
    g.stroke();
  });
  g.fillStyle = css.getPropertyValue('--dim'); g.font = '10px "IBM Plex Sans KR", sans-serif';
  const fmt = (opt && opt.fmt) || (v => money(v));
  g.textAlign = 'left'; g.fillText(fmt(hi), L + 2, T + 8); g.fillText(fmt(lo), L + 2, B - 2);
  if (opt && opt.x0) { g.fillText(opt.x0, L, h - 2); g.textAlign = 'right'; g.fillText(opt.x1, R, h - 2); }
  void pad;
}
function chartAfter() {
  document.querySelectorAll('canvas[data-ch]').forEach(cv => { const f = UI.charts[cv.dataset.ch]; if (f) f(cv); });
}

/* ── 탭: 회사 ─────────────────────────── */
function tabGroup() {
  const S = Game.S, P = S.cos.p, F = P.f || {}, ct = CT[P.ct];
  const fx = coFx(S, P);
  const ceo = P.ceo, a = age(S, ceo);
  const status = P.prosper >= 70 ? '<b class="gold">번영</b> — 창업 보너스 적용 중' : P.prosper < 20 ? '<b class="bad">부진</b> — 처리량 −5%' : '보통';
  const eq = equityOf(S, P), dr = debtOf(P) / Math.max(1, eq);
  const types = ownedTypes(S, P);
  let h = alertsCard() + `<div class="card co-card">
    <div class="co-head"><div class="logo" style="background:${P.color}">${esc(P.n[0])}</div>
      <div><h2>${esc(P.n)}</h2><div class="dim">${esc(ct.n)} 창업 · 본사 ${esc(regionName(P.hq))} · ${P.gen}대 경영 · 기업 순위 ${P.rank || '-'}위</div></div></div>
    <div class="kpis">
      <div><em>자산 총액</em><b>${money(P.assets || bookOf(S, P))}</b></div>
      <div><em>매출/월</em><b>${money(F.rev || 0)}</b></div>
      <div><em>영업이익/월</em><b class="${cls(F.op || 0)}">${money(F.op || 0)}</b></div>
      <div><em>${P.listed ? '시가 총액' : '기업 가치'}</em><b>${money(marketCap(S, P))}</b></div>
      <div><em>부채 비율</em><b class="${dr > 4 ? 'bad' : dr > 2.5 ? 'warn' : ''}">${eq > 0 ? pct(dr) : '자본 잠식'}</b></div>
      <div><em>창업 가문 지분</em><b>${P.family.toFixed(1)}%</b></div>
    </div>
  </div>
  <div class="card"><h3>번영도 <span class="dim small">총자산 이익률(ROA ${pct(P.roa || 0, 1)}/년)에 따라 오르내린다</span></h3>
    <div class="pros">${bar(P.prosper, 100, P.prosper >= 70 ? 'var(--gold)' : P.prosper < 20 ? 'var(--bad)' : 'var(--info)', Math.round(P.prosper))}<i class="mk20"></i><i class="mk70"></i></div>
    <p class="small">${status}. 창업 보너스(번영 70 이상): ${esc(ct.bonus)}. 번영도가 높을수록 모든 공장 처리량 +${pct(0.04 + P.prosper * 0.0011, 1)}, 영향력이 빨리 쌓인다.</p>
  </div>
  <div class="card"><h3>대표(CEO)</h3>
    <div class="ceo"><b>${esc(ceo.n)}</b> 회장 · ${a == null ? '나이 미상' : a + '세'} · 경영 능력 <span class="gold">${stars(ceo.ab)}</span></div>
    <div>${ceo.tr.map(k => chip(TRAITS[k].n, TRAITS[k].d)).join(' ')}</div>
    <h4>후계 후보</h4>
    <div class="heirs">${P.heirs.map(x => `<div>${esc(x.n)} <span class="dim">${age(S, x) < 0 ? -age(S, x) + '년 뒤 출생' : age(S, x) + '세'}</span> <span class="gold small">${stars(x.ab)}</span> ${x.tr.map(k => chip(TRAITS[k].n, TRAITS[k].d, 'sm')).join(' ')}</div>`).join('')}</div>
    ${a >= 58 ? `<button data-a="retire" class="btn">경영권 넘기기</button>` : ''}
  </div>
  <div class="card"><h3>추이</h3><canvas class="chart" data-ch="g1"></canvas><div class="legend"><span><i class="sw" style="background:var(--gold)"></i>자산</span> <span><i class="sw" style="background:var(--info)"></i>매출/월×12</span></div></div>
  <div class="card"><h3>계열사 <span class="dim small">업종마다 한 회사(빅토리아 3의 회사가 거느리는 건물 종류)</span></h3>
    ${types.length ? `<table class="tbl"><tr><th>계열사</th><th class="r">단계</th><th class="r">매출/월</th><th class="r">이익률</th></tr>
    ${types.map(t => { const bs = S.bld.filter(b => b.o === 'p' && b.t === t); const lv = bs.reduce((x, b) => x + b.lv, 0), q = bs.reduce((x, b) => x + b.q.length, 0); const rev = bs.reduce((x, b) => x + b.rev, 0), pr = bs.reduce((x, b) => x + b.pr, 0);
      return `<tr data-a="biz" data-v="${t}" class="click"><td>${esc(affName(P, t))} <span class="dim small">${esc(BT[t].n)}</span></td><td class="r">${lv}${q ? `<span class="dim">+${q}</span>` : ''}</td><td class="r">${money(rev)}</td><td class="r ${cls(pr)}">${rev ? pct(pr / rev) : '-'}</td></tr>`; }).join('')}</table>` : '<p class="dim">아직 공장이 없습니다.</p>'}
    <p class="small dim">사업 인가: ${P.ch.map(t => esc(BT[t].n)).join(', ')}${P.mono.length ? ` · 독점: ${P.mono.map(t => esc(BT[t].n)).join(', ')}` : ''}${Object.keys(P.brands).length ? ` · 브랜드: ${Object.values(P.brands).map(b => '“' + esc(b.n) + '”').join(', ')}` : ''}</p>
  </div>
  ${modsCard()}`;
  UI.charts.g1 = cv => drawLine(cv, [{d: P.hist.map(x => x.assets), c: getVar('--gold')}, {d: P.hist.map(x => x.rev * 12), c: getVar('--info')}], {zero: true, x0: P.hist.length ? START_YEAR + Math.floor(P.hist[0].t / 12) : '', x1: START_YEAR + Math.floor(S.t / 12)});
  return h;
}
function alertsCard() { // 놓치기 쉬운 문제를 모아 보여 준다
  const S = Game.S, P = S.cos.p, out = [];
  S.bld.filter(b => b.o === 'p' && b.lv > 0).forEach(b => {
    const next = BT[b.t].pm.map((pm, i) => i).filter(i => i > b.pm && pmAvail(S, P, b.t, i, b.r)).pop();
    if (next != null && (b.margin || 0) < 0.08) out.push(`<li class="click" data-a="biz" data-v="${b.t}"><b class="warn">생산 방식 낡음</b> ${esc(regionName(b.r))} ${esc(BT[b.t].n)}(이익률 ${pct(b.margin || 0)}) → "${esc(BT[b.t].pm[next].n)}"로 바꿀 수 있습니다</li>`);
    else if ((b.margin || 0) < -0.05 && b.loss > 6) out.push(`<li class="click" data-a="biz" data-v="${b.t}"><b class="bad">계속 적자</b> ${esc(regionName(b.r))} ${esc(BT[b.t].n)} — 매각이나 새 기술을 검토하세요</li>`);
  });
  const ts = [...new Set(S.bld.filter(b => b.o === 'p' && b.lv > 0).map(b => b.t))];
  const up = ts.filter(t => SPM_KEYS.some(k => SPM[k].cats.includes(GD[BT[t].g].c) && spmBest(S, P, k, t) > spmSel(S, P, t)[k]));
  if (up.length) out.push(`<li class="click" data-a="biz" data-v="${up[0]}"><b class="info">보조 생산 방식</b> ${up.slice(0, 3).map(t => esc(affName(P, t))).join(', ')}에 더 나은 동력·물류·자동화 방식이 있습니다</li>`);
  if (P.cash < 0) out.push('<li><b class="bad">현금 부족</b> 넉 달 넘게 이어지면 부도 위기입니다</li>');
  if (debtOf(P) > creditLimit(S, P)) out.push('<li><b class="bad">대출 한도 초과</b> 은행이 상환을 요구합니다</li>');
  if (!P.rnd.tgt && P.rnd.pct > 0) out.push('<li class="click" data-a="tab" data-v="tech"><b class="info">연구 대상 없음</b> 기술을 고르면 연구비가 쓰입니다</li>');
  const tn = (S.tenders || []).filter(T => T.bid == null && !tenderBlock(S, P, T)).length;
  if (tn) out.push(`<li class="click" data-a="tab" data-v="deal"><b class="gold">수주 공고 ${tn}건</b> 입찰할 수 있는 공사가 있습니다</li>`);
  if (P.infl >= 120) out.push('<li class="click" data-a="tab" data-v="gov"><b class="violet">영향력 여유</b> 새 사업 인가를 받을 수 있습니다</li>');
  if (!out.length) return '';
  return `<div class="card hl"><h3>알림</h3><ul class="mods small">${out.slice(0, 6).join('')}</ul></div>`;
}
function getVar(n) { return getComputedStyle(document.body).getPropertyValue(n).trim(); }
function modsCard() {
  const S = Game.S;
  const ms = S.mods.filter(m => !m.co || m.co === 'p');
  if (!ms.length) return '';
  return `<div class="card"><h3>지금 걸린 효과</h3><ul class="mods">${ms.map(m => `<li><b>${esc(m.n || m.id)}</b> <span class="dim small">${Math.max(0, m.until - S.t)}개월 남음</span> ${modDesc(m)}</li>`).join('')}</ul></div>`;
}
function modDesc(m) {
  const o = [];
  const f = (obj, lab) => { for (const k in obj) { const name = k === '*' ? '전체' : GD[k] ? GD[k].n : BT[k] ? BT[k].n : k.startsWith('ov:') ? OV[k.slice(3)].n : k; o.push(`${name} ${lab} ${obj[k] >= 0 ? '+' : ''}${Math.round(obj[k] * 100)}%`); } };
  if (m.dem) f(m.dem, '국내 수요'); if (m.exp) f(m.exp, '수출 수요'); if (m.tp) f(m.tp, '처리량'); if (m.price) f(m.price, '판매 가격'); if (m.ovP) f(m.ovP, '판매 가격'); if (m.capex) f(m.capex, '건설비'); if (m.wp) f(m.wp, '세계 가격');
  if (m.rate) o.push(`금리 +${m.rate}%p`); if (m.strike) o.push(`${BT[m.strike].n} 파업`);
  if (m.cfx) for (const k in m.cfx) o.push({exportP: '수출 가격', energyCost: '에너지 비용', overseasCost: '해외 건설비', mfgTp: '제조업 처리량'}[k] + ' ' + (m.cfx[k] >= 0 ? '+' : '') + Math.round(m.cfx[k] * 100) + '%');
  return `<span class="small">${o.join(' · ')}</span>`;
}

/* ── 탭: 지역 ─────────────────────────── */
function tabRegion() {
  const S = Game.S, P = S.cos.p, yf = yearF(S);
  const r = UI.region;
  if (!r) return regionList();
  const ov = isOv(r);
  const R = ov ? null : S.reg[DG[r].z];
  let h = `<div class="card"><div class="row-between"><h2>${esc(ov ? regionName(r) : DG[r].dn)}</h2><button class="btn sm ghost" data-a="${ov ? 'wsel' : 'unit'}" data-v="${ov ? '' : DG[r].u}">${ov ? '나라 목록' : '도시권으로'}</button></div>`;
  if (ov) {
    const o = OV[r.slice(3)];
    h += ovDetail(S, o, r);
  } else {
    const D = DG[r], u = D.u, z = D.z;
    const cx = complexesOf(r, yf).concat(CX_ALL.filter(c => (c.r === r || c.r === u) && c.y > yf));
    const inf = infraOf(r, yf), port = portOf(r, yf), res = UNIT_RES[u] || [];
    h += `<p class="dim"><span class="click info" data-a="zone" data-v="${z}">${esc(zoneName(z))}주</span> › <span class="click info" data-a="unit" data-v="${u}">${esc(U[u].n)}</span> › ${esc(D.dn)} <span class="small">(${{동: '도시', 읍: '소도시', 면: '농촌'}[D.k]})</span></p>
      <div class="kpis">
        <div><em>구역 인구</em><b>${fmtPop(unitPop(r, yf))}</b><span class="small dim">${Math.round(unitPop(r, yf) * 1e4 / D.a).toLocaleString('ko-KR')}명/km² · ${D.a}km²</span></div>
        <div><em>주 공업 일손</em><b>${Math.round(R.emp / 1000)}/${Math.round(R.lab / 1000)}천 명</b></div>
        <div><em>임금 수준</em><b class="${R.wm > 1.2 ? 'warn' : ''}">×${R.wm.toFixed(2)}</b></div>
        <div><em>기반 시설</em><b>${Math.round(inf)}</b></div>
        <div><em>항만</em><b>${port ? port + '급' : '없음'}</b></div>
        <div><em>땅값(건설비)</em><b>×${regionCostMul(r, yf).toFixed(2)}</b><span class="small dim">${{m: '대도시', c: '도시', r: '농어촌'}[urbanOf(r, yf)]}</span></div>
      </div>
      <div class="small">${res.map(x => chip(x === 'coal' ? '탄전' : '석회석', '', 'res')).join(' ')} ${D.c ? chip('해안(조선·정유 가능)') : ''} ${R.fill ? OIDS.filter(k => R.fill[k] < 0.97).map(k => chip('주 ' + OCC.find(o => o.id === k).n + ' 부족: 충원 ' + pct(R.fill[k]), '', 'bad')).join(' ') : ''}</div>
      ${typeof regionTraits === 'function' && regionTraits(u, yf).length ? `<h4>지역 특성</h4><table class="tbl small">${regionTraits(u, yf).map(T => `<tr><td><b>${esc(T.n)}</b><br><span class="dim">${esc(T.d)}</span></td><td class="r">${esc(traitDesc(T))}</td></tr>`).join('')}</table>` : ''}
      ${cx.length ? `<h4>산업 단지</h4><ul class="small">${cx.map(c => `<li class="${yf >= c.y ? '' : 'dim'}"><b>${esc(c.n)}</b> (${Math.round(c.y)}년${yf >= c.y ? '' : ' 지정 예정'}) — ${c.t.map(t => esc(BT[t].n)).join('·')} 처리량 +20%, 건설비 −10%</li>`).join('')}</ul>` : ''}
      ${typeof zonePopHTML === 'function' ? zonePopHTML(S, z) : ''}`;
    if (P.hq !== r) h += `<button class="btn sm ghost" data-a="hq" data-v="${r}" title="현금 ${money(Math.max(50, bookOf(S, P) * 0.005))}, 영향력 20">본사를 이곳으로</button>`;
    else h += chip('우리 본사', '', 'gold');
  }
  h += `</div>`;
  // 이 지역의 공장
  const here = S.bld.filter(b => b.r === r && (b.lv > 0 || b.q.length)).sort((a, b) => (b.o === 'p') - (a.o === 'p') || b.lv - a.lv);
  h += `<div class="card"><h3>이 지역의 공장</h3>${here.length ? `<table class="tbl"><tr><th>기업</th><th>업종</th><th class="r">단계</th><th>생산 방식</th><th class="r">이익률</th></tr>
    ${here.map(b => { const C = S.cos[b.o]; const bb = b.o !== 'p' && !C.state ? buyBlock(S, P, b) : 'x';
      return `<tr class="${b.o === 'p' ? 'mine' : ''}"><td>${coDot(C)}${esc(C.state ? '공기업' : C.n)}</td><td>${esc(BT[b.t].n)}</td><td class="r">${b.lv}${b.q.length ? `<span class="dim">+${b.q.length}</span>` : ''}</td><td class="small">${esc(BT[b.t].pm[b.pm].n)}</td><td class="r ${cls(b.pr)}">${b.rev ? pct(b.margin) : '-'}</td></tr>
      ${b.o !== 'p' && !C.state && b.lv > 0 ? `<tr><td colspan="5" class="r small"><button class="btn xs ghost" data-a="buyf" data-b="${b.id}" ${bb ? `disabled title="${esc(bb)}"` : ''}>인수 제안 ${money(buyAsk(S, b))} · 영향력 15</button>${bb && bb !== '현금이 모자랍니다' ? ` <span class="dim">${esc(bb)}</span>` : ''}</td></tr>` : ''}`; }).join('')}</table>` : '<p class="dim">아직 공장이 없습니다.</p>'}</div>`;
  // 산업 단지 조성
  if (!ov) {
    const mineT = [...new Set(S.bld.filter(b => b.o === 'p' && b.r === r && b.lv > 0).map(b => b.t))];
    if (mineT.length) h += `<div class="card"><h3>산업 단지 조성 <span class="dim small">이 구역에 우리 이름의 단지를 만든다 — 그 업종 처리량 +20%, 건설비 −10%(다른 기업도 혜택)</span></h3>
      ${mineT.map(t => { const blk = cxBlock(S, P, r, t), c = cxCost(S, P, r, t); return `<div class="bl"><div><b>${esc(P.n)} ${esc(BT[t].aff)} 단지</b> <span class="small dim">${esc(BT[t].n)}</span><br><span class="small">현금 ${money(c)} · 영향력 40${blk ? ` · <span class="dim">${esc(blk)}</span>` : ''}</span></div>
        <button class="btn sm" data-a="cx" data-v="${t}" ${blk || P.cash < c || P.infl < 40 ? 'disabled' : ''}>조성</button></div>`; }).join('')}</div>`;
  }
  if (!ov && typeof reCardHTML === 'function') h += reCardHTML(S, r);
  if (P.unfounded) return h + `<div class="card"><p class="dim">회사를 세우면 이곳에 공장을 지을 수 있습니다(개인 탭).</p></div>`;
  // 짓기
  h += `<div class="card"><h3>투자 <span class="dim small">1단계 예상(공사 중인 물량까지 반영한 가격)</span></h3>
    <p class="small dim">동시 공사 ${queuedLevels(S, 'p')}/${buildCap(S, 'p')}단계</p><div class="build-list">`;
  const rows = [];
  BTYPES.forEach(B => {
    const t = B.id;
    if (!regionOk(S, t, r)) return;
    const mine = P.ch.includes(t);
    if (!mine) {
      const blk = charterBlock(S, P, t);
      if (blk && /년부터|기술/.test(blk) && !typeAvail(S, P, t)) return;
      rows.push({t, html: `<div class="bl locked"><div><b>${esc(B.n)}</b> <span class="dim small">${esc(GD[B.g].n)}</span><br><span class="small dim">${blk ? esc(blk) : '사업 인가가 필요합니다'}</span></div>
        <button class="btn sm" data-a="charter" data-v="${t}" ${blk || P.infl < charterCost(S, P, t) ? 'disabled' : ''}>인가 받기 <span class="violet">${charterCost(S, P, t)}</span></button></div>`, k: 2});
      return;
    }
    if (!typeAvail(S, P, t)) { rows.push({t, k: 3, html: `<div class="bl locked"><div><b>${esc(B.n)}</b><br><span class="small dim">기술 "${esc(TK[B.pm[0].tech].n)}"이(가) 필요합니다</span></div></div>`}); return; }
    const pmI = bestPM(S, P, t, r);
    const e = estLevel(S, P, t, r, pmI, true);
    const c = canBuild(S, P, t, r);
    const pol = policyFor(S, P, t);
    const badges = [inComplex(r, t, yf) ? chip('산업 단지', '처리량 +20%, 건설비 −10%', 'violet sm') : '', pol ? chip(pol.n, `공사비의 ${pct(pol.share)}를 연 ${pol.rate}% 정책 대출로`, 'good sm') : '', !ov && S.reg[DG[r].z].staff < 1 ? chip('일손 부족', '', 'bad sm') : ''].join(' ');
    rows.push({t, k: e.roi > 0.1 ? 0 : 1, roi: e.roi, html: `<div class="bl">
      <div class="bl-main"><b>${esc(B.n)}</b> <span class="dim small">${esc(B.pm[pmI].n)}</span> ${badges}
        <div class="small">건설비 <b>${money(e.capex)}</b> · ${e.months}개월 · 월 매출 ${money(e.rev)} · 월 이익 <b class="${cls(e.profit)}">${money(e.profit)}</b> · 수익률 <b class="${e.roi >= 0.1 ? 'good' : e.roi >= 0 ? 'warn' : 'bad'}">${pct(e.roi)}</b>/년 · 일손 ${Math.round(e.workers).toLocaleString('ko-KR')}명</div></div>
      <div class="bl-btns">
        <button class="btn sm ghost" data-a="invmap" data-v="${t}" title="이 업종을 어디에 지으면 좋은지 지도에 표시">지도</button>
        <button class="btn sm" data-a="build" data-v="${t}" data-n="1" ${c.ok ? '' : `disabled title="${esc(c.why)}"`}>+1</button>
        <button class="btn sm" data-a="build" data-v="${t}" data-n="3" ${c.ok ? '' : `disabled title="${esc(c.why)}"`}>+3</button>
      </div></div>`});
  });
  rows.sort((a, b) => a.k - b.k || (b.roi || 0) - (a.roi || 0));
  h += rows.map(x => x.html).join('') || '<p class="dim">이 지역에 지을 수 있는 업종이 없습니다.</p>';
  h += `</div></div>`;
  return h;
}
function regionList() {
  const S = Game.S, P = S.cos.p, yf = yearF(S);
  const lv = regionLevels(S);
  const k = UI.sortR;
  const head = (cols, first) => `<tr><th>${first}</th>${cols.map(([key, n]) => `<th class="r click ${k === key ? 'on' : ''}" data-a="sortR" data-v="${key}">${n}</th>`).join('')}</tr>`;
  let h = '';
  if (UI.unit) { // 도시권 → 카운티 목록
    const u = UI.unit, z = U[u].z, R = S.reg[z];
    const list = (UD[u] || []).map(r => ({r, mine: (lv[r] && lv[r].o.p) || 0, tot: (lv[r] && lv[r].tot) || 0, pop: unitPop(r, yf), inf: infraOf(r, yf), wm: regionCostMul(r, yf), cx: complexesOf(r, yf).length}));
    list.sort((a, b) => (b[k] - a[k]) || (b.pop - a.pop));
    const upop = unitPop(u, yf);
    h += `<div class="card"><div class="row-between"><h3>${esc(U[u].n)} <span class="dim small">카운티 ${list.length}곳</span></h3><button class="btn sm ghost" data-a="zone" data-v="${z}">${esc(zoneName(z))}주</button></div>
      <p class="small dim">인구 ${fmtPop(upop)} · 면적 ${U[u].a.toLocaleString('ko-KR')}km² · 기반 시설 ${Math.round(infraOf(u, yf))}${UNIT_PORT[u] ? ' · 항만 ' + UNIT_PORT[u] + '급' : ''}${(UNIT_RES[u] || []).length ? ' · ' + UNIT_RES[u].map(x => x === 'coal' ? '탄전' : '석회석').join('·') : ''} · 산업 단지 ${CX_ALL.filter(c => c.r === u).map(c => esc(c.n)).join(', ') || '없음'}</p>
      <table class="tbl">${head([['mine', '우리'], ['tot', '전체'], ['pop', '인구'], ['inf', '기반'], ['wm', '땅값']], '카운티')}
      ${list.map(x => `<tr class="click ${x.mine ? 'mine' : ''}" data-a="region" data-v="${x.r}"><td>${esc(DG[x.r].dn)}${x.cx ? ' <span class="tag violet">단지</span>' : ''}${x.r === P.hq ? ' <span class="tag gold">본사</span>' : ''}${DG[x.r].c ? ' <span class="tag info">해안</span>' : ''}</td><td class="r">${x.mine || ''}</td><td class="r">${x.tot}</td><td class="r">${fmtPop(x.pop)}</td><td class="r">${Math.round(x.inf)}</td><td class="r">×${x.wm.toFixed(2)}</td></tr>`).join('')}</table></div>`;
  } else if (UI.zone) { // 주 → 도시권 목록
    const z = UI.zone, R = S.reg[z];
    const us = UIDS.filter(u => U[u].z === z).map(u => ({u, mine: 0, tot: 0, pop: unitPop(u, yf), inf: infraOf(u, yf), wm: 0, cx: CX_ALL.filter(c => c.r === u && c.y <= yf).length, n: (UD[u] || []).length}));
    const byU = {}; us.forEach(o => { byU[o.u] = o; });
    RIDS.forEach(r => { const o = byU[DG[r].u]; if (!o) return; o.mine += (lv[r] && lv[r].o.p) || 0; o.tot += (lv[r] && lv[r].tot) || 0; });
    us.sort((a, b) => (b[k] - a[k]) || (b.pop - a.pop));
    h += `<div class="card"><div class="row-between"><h3>${esc(zoneName(z))}주 <span class="dim small">도시권 ${us.length}곳</span></h3><button class="btn sm ghost" data-a="zone" data-v="">전체 주</button></div>
      <p class="small dim">${esc(REGIONS[z].desc)} · 인구 ${fmtPop(R.pop)} · 공업 일손 ${Math.round(R.emp / 1000)}/${Math.round(R.lab / 1000)}천 명 · 임금 ×${R.wm.toFixed(2)}</p>
      ${typeof zonePopHTML === 'function' ? zonePopHTML(S, z) : ''}
      <table class="tbl">${head([['mine', '우리'], ['tot', '전체'], ['pop', '인구'], ['inf', '기반']], '도시권')}
      ${us.map(x => `<tr class="click ${x.mine ? 'mine' : ''}" data-a="unit" data-v="${x.u}"><td>${esc(U[x.u].n)} <span class="dim small">${x.n}</span>${x.cx ? ' <span class="tag violet">단지</span>' : ''}${DG[P.hq] && DG[P.hq].u === x.u ? ' <span class="tag gold">본사</span>' : ''}${UNIT_PORT[x.u] ? ' <span class="tag info">항만</span>' : ''}</td><td class="r">${x.mine || ''}</td><td class="r">${x.tot}</td><td class="r">${fmtPop(x.pop)}</td><td class="r">${Math.round(x.inf)}</td></tr>`).join('')}</table></div>`;
  } else {
    const zs = {};
    ZIDS.forEach(z => { zs[z] = {z, mine: 0, tot: 0, pop: S.reg[z].pop, inf: S.reg[z].inf, wm: S.reg[z].wm, cx: 0, n: 0, un: (S.reg[z].unemp || 0)}; });
    UIDS.forEach(u => { zs[U[u].z].n++; zs[U[u].z].cx += CX_ALL.filter(c => c.r === u && c.y <= yf).length; });
    RIDS.forEach(r => { const o = zs[DG[r].z]; o.mine += (lv[r] && lv[r].o.p) || 0; o.tot += (lv[r] && lv[r].tot) || 0; });
    const list = Object.values(zs).sort((a, b) => (b[k] - a[k]) || (b.tot - a.tot));
    h += `<div class="card"><h3>주 ${ZIDS.length} · 도시권 ${UIDS.length} · 카운티 ${RIDS.length.toLocaleString()} <span class="dim small">주를 고르거나 지도를 확대해 카운티를 누르세요. 일손·임금·실업은 주 단위이며, 아직 연방에 들지 않은 주·준주에는 지을 수 없습니다</span></h3>
      <table class="tbl">${head([['mine', '우리'], ['tot', '전체'], ['pop', '인구'], ['un', '실업률'], ['wm', '임금']], '주')}
      ${list.map(x => `<tr class="click ${x.mine ? 'mine' : ''}" data-a="zone" data-v="${x.z}"><td>${esc(zoneName(x.z))} <span class="dim small">${x.n}</span>${x.cx ? ' <span class="tag violet">단지</span>' : ''}${DG[P.hq] && DG[P.hq].z === x.z ? ' <span class="tag gold">본사</span>' : ''}</td><td class="r">${x.mine || ''}</td><td class="r">${x.tot}</td><td class="r">${fmtPop(x.pop)}</td><td class="r ${x.un > 0.06 ? 'bad' : ''}">${pct(x.un, 1)}</td><td class="r">×${x.wm.toFixed(2)}</td></tr>`).join('')}</table></div>`;
  }
  h += typeof ovListHTML === 'function' ? ovListHTML(S) : '';
  return h;
}
function r2(r) { return esc(regionName(r)); }
function ovDetail(S, o, r) {
  const yf = yearF(S);
  const mods = S.mods.filter(m => m.ovP && m.ovP[r] != null);
  const mine = S.bld.filter(b => b.o === 'p' && b.r === r && b.lv > 0), pr = mine.reduce((a, b) => a + b.pr, 0);
  return `<p class="dim">${esc(o.desc)}</p><div class="kpis"><div><em>진출 가능</em><b>${Math.floor(o.from)}년 ${Math.round((o.from % 1) * 12) + 1}월</b><span class="small dim">${esc(o.treaty || '')}</span></div><div><em>인건비(관리비 포함)</em><b>국내의 ${pct(ovWage(r, yf))}</b></div><div><em>건설비</em><b>×${o.cost}</b></div>
    <div><em>현지 법인세</em><b>${pct(ovTax(r, yf))}</b><span class="small dim">국내 ${pct(S.nat.tax)}</span></div><div><em>위험</em><b class="${o.risk > 1.1 ? 'warn' : ''}">${o.risk < 0.7 ? '낮음' : o.risk <= 1 ? '보통' : '높음'}</b><span class="small dim">노사·통화·규제·정정</span></div><div><em>시장 크기</em><b>×${o.mkt}</b></div></div>
    ${mods.length ? `<p class="small">${mods.map(m => chip(esc(m.n) + ' ' + (m.ovP[r] > 0 ? '+' : '') + pct(m.ovP[r]), '', m.ovP[r] > 0 ? 'good' : 'bad')).join(' ')}</p>` : ''}
    ${mine.length ? `<p class="small">우리 공장 ${mine.reduce((a, b) => a + b.lv, 0)}단계 · 월 이익 <b class="${cls(pr)}">${money(pr)}</b></p>` : ''}
    <p class="small dim">해외 공장은 국내 시장에 물건을 내놓지 않고 현지·제3국에 판다. 원자재·부품은 국내에서 사 간다. 이익은 현지 법인세를 낸다. 진출 업종: ${o.types.map(t => esc(BT[t].n)).join('·')}.</p>`;
}
function ovListHTML(S) {
  const yf = yearF(S);
  const ovs = OVERSEAS.filter(o => yf >= o.from - 5);
  return `<div class="card"><div class="row-between"><h3>해외 거점</h3><button class="btn sm" data-a="tab" data-v="world">세계 지도</button></div><div class="ov-list">${ovs.map(o => { const n = S.bld.filter(b => b.o === 'p' && b.r === 'ov:' + o.id).reduce((a, b) => a + b.lv, 0); return `<button class="ov ${ovOpen(o, yf) ? '' : 'dim'}" data-a="wsel" data-v="${o.id}" ${ovOpen(o, yf) ? '' : 'disabled'}><b>${esc(o.n)}</b><span class="small">${ovOpen(o, yf) ? `인건비 ${pct(ovWage('ov:' + o.id, yf))} · 세율 ${pct(ovTax('ov:' + o.id, yf))} · 우리 ${n}단계` : (yf >= o.from ? '닫힘(전쟁·혁명·제재)' : Math.floor(o.from) + '년부터')}</span></button>`; }).join('') || '<p class="dim small">해외 거점이 없습니다.</p>'}</div></div>`;
}
function fmtPop(v) { return v >= 10 ? Math.round(v) + '만' : v >= 1 ? v.toFixed(1) + '만' : Math.round(v * 1e4).toLocaleString('ko-KR') + '명'; }

/* ── 탭: 사업 ─────────────────────────── */
function tabBiz() {
  const S = Game.S, P = S.cos.p, yf = yearF(S);
  const types = [...new Set(S.bld.filter(b => b.o === 'p').map(b => b.t))];
  if (!types.length) return `<div class="card"><p>아직 공장이 없습니다. 지도에서 지역을 골라 투자하세요.</p></div>`;
  if (UI.bizT && !types.includes(UI.bizT)) UI.bizT = null;
  let h = '';
  types.sort((a, b) => (a === UI.bizT ? -1 : b === UI.bizT ? 1 : 0));
  types.forEach(t => {
    const B = BT[t]; const bs = S.bld.filter(b => b.o === 'p' && b.t === t);
    const lv = bs.reduce((x, b) => x + b.lv, 0), rev = bs.reduce((x, b) => x + b.rev, 0), pr = bs.reduce((x, b) => x + b.pr, 0);
    const share = shareOf(S, 'p', B.g);
    h += `<div class="card ${t === UI.bizT ? 'hl' : ''}"><div class="row-between"><h3>${esc(affName(P, t))} <span class="dim small">${esc(B.n)} → ${esc(GD[B.g].n)}</span></h3><span class="small">국내 점유율 <b>${pct(share)}</b></span></div>
      <div class="small">${lv}단계 · 월 매출 ${money(rev)} · 월 이익 <b class="${cls(pr)}">${money(pr)}</b>${P.brands[B.g] ? ' · ' + chip('브랜드 “' + esc(P.brands[B.g].n) + '”', '판매 가격 +15%', 'gold sm') : ''}${P.mono.includes(t) ? ' · ' + chip('독점', '', 'violet sm') : ''}</div>
      <table class="tbl"><tr><th>지역</th><th class="r">단계</th><th>생산 방식</th><th class="r">가동</th><th class="r">이익/월</th><th></th></tr>
      ${bs.map(b => {
        const opts = B.pm.map((pm, i) => ({i, pm, ok: pmAvail(S, P, t, i, b.r)})).filter(o => o.ok || o.i === b.pm);
        const next = B.pm.map((pm, i) => i).filter(i => i > b.pm && pmAvail(S, P, t, i, b.r)).pop();
        const nextLocked = B.pm.find((pm, i) => i > b.pm && !pmAvail(S, P, t, i, b.r));
        return `<tr><td>${esc(regionName(b.r))}</td><td class="r">${b.lv}${b.q.length ? `<span class="dim">+${b.q.length}(${qLeft(b.q[0])})</span>` : ''}</td>
          <td class="small">${esc(B.pm[b.pm].n)}${b.retool ? ' <span class="warn">(설비 교체 중)</span>' : ''}
            ${next != null ? `<br><button class="btn xs" data-a="pm" data-b="${b.id}" data-v="${next}" ${P.cash < upgradeCost(S, P, b, next) ? 'disabled' : ''}>→ ${esc(B.pm[next].n)} ${money(upgradeCost(S, P, b, next))}</button>` : nextLocked ? `<br><span class="dim">다음: ${esc(nextLocked.n)}(${nextLocked.tech && !P.techs[nextLocked.tech] ? '기술 "' + esc(TK[nextLocked.tech].n) + '"' : nextLocked.pv && yf < nextLocked.pv ? nextLocked.pv + '년' : nextLocked.y + '년'})</span>` : ''}</td>
          <td class="r">${b.lv ? pct(b.u * (b.staff || 1)) : '-'}</td><td class="r ${cls(b.pr)}">${b.lv ? money(b.pr) : '-'}</td>
          <td class="r nowrap">${b.q.length ? `<button class="btn xs ghost" data-a="cancel" data-b="${b.id}" title="마지막 공사 취소(들인 돈은 잃음)">취소</button>` : ''}
            ${canBuild(S, P, t, b.r).ok ? `<button class="btn xs" data-a="build" data-v="${t}" data-r="${b.r}" data-n="1" title="1단계 증설 ${money(buildCost(S, P, t, b.r).cost)}">+1</button>` : ''}
            ${b.lv ? `<button class="btn xs ghost" data-a="sell" data-b="${b.id}" title="1단계 매각(장부가의 35%: ${money(levelBook(S, b) * 0.35)})">−1</button>` : ''}</td></tr>`;
      }).join('')}</table>
      ${spmRow(S, P, t)}
      ${mgRow(S, P, t)}
      ${(() => { const bb = brandBlock(S, P, B.g); return P.brands[B.g] ? '' : `<button class="btn sm ghost" data-a="brand" data-v="${B.g}" ${bb || P.infl < brandCost(S, P) ? `disabled title="${esc(bb || '영향력이 모자랍니다')}"` : ''}>브랜드 출시 <span class="violet">${brandCost(S, P)}</span></button>`; })()}
    </div>`;
  });
  return h;
}

function spmRow(S, P, t) { // 보조 생산 방식(동력·물류·자동화)
  const sel = spmSel(S, P, t), cat = GD[BT[t].g].c, cost = spmCost(S, P, t);
  return `<div class="spm">${SPM_KEYS.filter(k => SPM[k].cats.includes(cat)).map(k => {
    const G = SPM[k], cur = G.opts[sel[k]], best = spmBest(S, P, k, t);
    return `<div class="spm-g"><span class="spm-n">${G.n}</span><div class="spm-o">${G.opts.map((o, i) => {
      const ok = spmAvail(S, P, k, i, t), on = sel[k] === i;
      if (!ok && o.y > yearF(S) + 6) return '';
      const inp = Object.keys(o.inp).map(g => GD[g].n + ' ' + pct(o.inp[g], 1)).join(', ');
      const why = !ok ? (o.y > yearF(S) ? o.y + '년부터' : '기술 "' + TK[o.tech].n + '" 필요') : '';
      return `<button class="btn xs ${on ? 'on' : 'ghost'}" data-a="spm" data-t="${t}" data-k="${k}" data-v="${i}" ${!ok || on ? 'disabled' : ''} title="${esc(o.d + (inp ? ' · 소비: ' + inp + '(매출 대비)' : '') + (why ? ' · ' + why : on ? '' : ' · 바꾸는 비용 ' + money(cost)))}">${esc(o.n)}</button>`;
    }).join('')}</div>${best > sel[k] ? '<span class="tag info">더 나은 방식 있음</span>' : ''}</div>`;
  }).join('')}<p class="small dim">보조 생산 방식은 이 계열사 모든 공장에 적용됩니다. 소비하는 상품은 시장에서 사며(값이 오르면 비용 증가), 바꿀 때 공장 장부가의 4%를 씁니다.</p></div>`;
}
function mgRow(S, P, t) { // 계열사 경영 방침(mgmt.js)
  const yf = yearF(S), p = mgPol(P, t) || {mk: 0, auto: 0, irr: 0}, am = autoLvMax(yf), sub = P.sub && P.sub[t], ib = subIpoBlock(S, P, t);
  const seg = (k, label, opts, note) => `<div class="seg"><span>${label}</span>${opts.map(([v, n, dis]) => `<button class="btn xs ${p[k] === v ? 'on' : 'ghost'}" data-a="pol" data-t="${t}" data-k="${k}" data-v="${v}" ${dis ? `disabled title="${esc(dis)}"` : ''}>${n}</button>`).join('')}<span class="small dim">${note}</span></div>`;
  const open = UI.mgOpen && UI.mgOpen[t];
  const sum = `<button class="btn xs ghost mg-t" data-a="mgOpen" data-v="${t}"><span class="chev ${open ? 'open' : ''}"></span>경영 방침 · 마케팅 ${p.mk}%${p.irr ? ' · 비정규직' : ''}${sub ? ' · 상장(소수 주주 30%)' : ''}</button>`;
  if (!open) return `<div class="mg">${sum}</div>`;
  return `<div class="mg">${sum}
    ${seg('mk', '마케팅', MKT_STEPS.map(v => [v, v + '%']), `매출의 %를 광고에 — ${GD[BT[t].g].cons ? '소비재라 가격 효과가 큼' : '소비재가 아니라 효과가 작음'}(지금 가격 ×${mgPrice(P, t).toFixed(3)})`)}
    ${yf >= 1980 ? seg('irr', '고용 형태', [[0, '직접 고용'], [1, '임시직·하청 확대']], '인건비 −12%, 노사 관계·여론이 달마다 떨어짐') : ''}
    <div class="btns">${sub ? `<span class="small dim">${dateStr(sub.t0)} 상장 · 이익의 ${pct(sub.f)}는 소수 주주 몫</span>` : `<button class="btn xs ghost" data-a="subipo" data-v="${t}" ${ib ? `disabled title="${esc(ib)}"` : ''}>계열사 상장(지분 30%) ≈ ${money(subValue(S, P, t) * 0.3 * 0.92)}</button>`}</div></div>`;
}

/* ── 세계 지도·세계 탭 ─────────────────── */
function worldToggle() {
  const on = UI.tab === 'world', w = $('#world');
  if (!w) return;
  if (w.hidden === on) {
    w.hidden = !on; $('#map').style.visibility = on ? 'hidden' : ''; $('#modes').hidden = on; $('#mapLegend').hidden = on;
    document.querySelector('.map-zoom').hidden = on;
    if (on && !WorldView.ready) { WorldView.init($('#worldMap'), id => act('wsel', {v: id || ''})); }
  }
}
function ovLevels(S, o) { const by = {}; S.bld.forEach(b => { if (isOv(b.r) && b.lv > 0) { const k = b.r.slice(3); (by[k] = by[k] || {tot: 0, p: 0}); by[k].tot += b.lv; if (b.o === o) by[k].p += b.lv; } }); return by; }
function paintWorld() {
  const S = Game.S, yf = yearF(S), by = ovLevels(S, 'p');
  let maxP = 1; for (const k in by) maxP = Math.max(maxP, by[k].p);
  WorldView.paint((id, iso) => {
    if (iso === '840') return '#4a8ae0';
    if (iso === '408') return '#3a3036';
    if (!id) return '#2b3e55';
    const o = OV[id], L = by[id];
    if (L && L.p) return lerpColor([150, 120, 52], [246, 200, 90], Math.sqrt(L.p / maxP));
    if (ovOpen(o, yf)) return L && L.tot ? '#3f8f86' : '#2c6f6a';
    if (yf >= o.from) return '#5a3b46';
    return yf >= o.from - 8 ? '#3b5273' : '#33475f';
  }, UI.wsel, (id, iso) => {
    if (iso === '840') return '<b>미국</b>';
    if (!id) return '';
    const o = OV[id], L = by[id] || {tot: 0, p: 0};
    return `<b>${esc(o.n)}</b> <span class="dim">${o.tier === 'H' ? '선진국' : o.tier === 'L' ? '저소득국' : '중진국'}</span><br>${esc(o.treaty)}<br>${ovOpen(o, yf) ? '<span class="good">진출 가능</span>' : yf >= o.from ? '<span class="bad">미국 자본에 닫힘</span>' : `<span class="warn">${Math.floor(o.from)}년부터 진출</span>`} · 인건비 국내의 ${pct(ovWage('ov:' + id, yf))} · 세율 ${pct(ovTax('ov:' + id, yf))}<br>우리 ${L.p}단계 / 미국 기업 전체 ${L.tot}단계${(o.res || []).length ? '<br>자원: ' + o.res.map(t => BT[t].n).join(', ') : ''}`;
  });
}
function tabWorld() {
  const S = Game.S, P = S.cos.p, yf = yearF(S);
  if (UI.wsel && OV[UI.wsel]) { const keep = UI.region; UI.region = 'ov:' + UI.wsel; const h = tabRegion(); UI.region = keep; return h; }
  const by = ovLevels(S, 'p'), open = OVERSEAS.filter(o => ovOpen(o, yf)), mine = Object.keys(by).filter(k => by[k].p);
  const rows = OVERSEAS.slice().sort((a, b) => ovOpen(b, yf) - ovOpen(a, yf) || a.from - b.from).map(o => { const L = by[o.id] || {tot: 0, p: 0}, ok = ovOpen(o, yf);
    return `<tr class="click ${L.p ? 'mine' : ''} ${ok ? '' : 'dead'}" data-a="wsel" data-v="${o.id}"><td>${esc(o.n)}${(o.res || []).length ? ' <span class="tag violet">자원</span>' : ''}</td><td class="r">${ok ? '' : '<span class="warn">'}${Math.floor(o.from)}${ok ? '' : '</span>'}</td><td class="r">${pct(ovWage('ov:' + o.id, yf))}</td><td class="r">${pct(ovTax('ov:' + o.id, yf))}</td><td class="r ${o.risk > 1.2 ? 'bad' : ''}">${o.risk < 0.7 ? '낮음' : o.risk <= 1.1 ? '보통' : '높음'}</td><td class="r">${L.p || ''}</td><td class="r dim">${L.tot || ''}</td></tr>`; }).join('');
  return `<div class="card"><h3>해외 투자 <span class="dim small">${dateStr(S.t)}</span></h3>
    <div class="kpis"><div><em>진출 가능 국가</em><b>${open.length}/${OVERSEAS.length}</b><span class="small dim">지금 열려 있는 나라</span></div>
      <div><em>우리 해외 거점</em><b>${mine.length}개국</b><span class="small dim">${Object.values(by).reduce((a, x) => a + x.p, 0)}단계</span></div>
      <div><em>닫힌 나라</em><b>${OVERSEAS.filter(o => yf >= o.from && !ovOpen(o, yf)).length}개국</b><span class="small dim">전쟁·혁명·제재</span></div></div>
    <div class="legend"><span><i class="sw" style="background:#2c6f6a"></i>진출 가능</span><span><i class="sw" style="background:#3b5273"></i>8년 안에 열림</span><span><i class="sw" style="background:#5a3b46"></i>닫힘</span><span><i class="sw" style="background:#f6c85a"></i>우리 공장</span><span><i class="sw" style="background:#4a8ae0"></i>미국</span></div>
    <p class="small dim">해외 공장·자원 개발은 미국 자본이 들어갈 수 있게 된 뒤(통상 조약·개항·독립 등, 연도는 근사)에만 지을 수 있습니다. 전쟁·혁명·국유화·제재로 나라가 닫히면 공장이 멈추고, 5년 넘게 닫히면 국유화로 잃습니다(예: 1917년 러시아, 1959년 쿠바, 1979년 이란). 지도에서 나라를 누르세요.</p></div>
  <div class="card"><h3>나라별 투자 환경</h3><table class="tbl"><tr><th>나라</th><th class="r">진출</th><th class="r">인건비</th><th class="r">세율</th><th class="r">위험</th><th class="r">우리</th><th class="r">전체</th></tr>${rows}</table></div>`;
}

/* ── 탭: 시장 ─────────────────────────── */
function rawCard(S) { // 자원·원자재: 국내 소비량, 세계 가격, 수입액
  const yf = yearF(S), P = S.cos.p;
  const raws = GOODS.filter(G => G.importOnly || G.util || G.id === 'grain' || G.id === 'coal');
  let tot = 0;
  const rows = raws.map(G => { const M = S.mkt[G.id], imp = G.importOnly ? (M.int || 0) * M.p : (M.m || 0) * M.p; tot += imp;
    let mine = 0; S.bld.forEach(b => { if (b.o === 'p' && b.lv > 0) { const pm = BT[b.t].pm[b.pm]; mine += (pm.inpU[G.id] || 0) * (b.k || 0) + ((b.spq || {})[G.id] || 0) + (G.id === 'power' ? pm.pwU * (b.k || 0) : 0); } });
    return `<tr><td>${esc(G.n)}</td><td class="r ${M.p / G.p0 > 2 ? 'bad' : ''}">${(M.p / G.p0).toFixed(2)}</td><td class="r">${fmtU(M.int || M.d || 0)}</td><td class="r">${mine ? fmtU(mine) : '-'}</td><td class="r">${imp > 0 ? money(imp) : '-'}</td></tr>`; }).join('');
  return `<div class="card"><h3>자원·원자재 <span class="dim small">국내 생산·수입 · 세계 가격(시작 연도 = 1, 실질)</span></h3><table class="tbl"><tr><th>자원</th><th class="r">가격</th><th class="r">국내 소비</th><th class="r">우리 소비</th><th class="r">수입액/월</th></tr>${rows}</table>
    <p class="small dim">원유·철광석·원면·원목·LNG·비철 금속은 국내에서 캐거나 수입합니다(달러 약세면 수입품이 비쌈). 공장의 주 생산 방식과 보조 생산 방식(동력·물류·자동화)이 이 자원을 소비합니다. 자원 수입액 합계 ${money(tot)}/월.</p></div>`;
}
function tabMarket() {
  const S = Game.S, P = S.cos.p;
  const g = UI.good;
  let h = '';
  if (g) h += goodDetail(g);
  h += rawCard(S);
  h += `<div class="card"><h3>상품 시장 <span class="dim small">가격은 기준 대비. 수요가 공급보다 많으면 최대 +75%, 적으면 최대 −75%</span></h3>
    <table class="tbl mkt"><tr><th>상품</th><th class="r">가격</th><th class="r" title="국내 공장 생산량(단위/월)">생산</th><th class="r" title="국내 최종 수요 + 공장 투입 수요">수요</th><th class="r" title="해외가 사 갈 수 있는 양">수출</th><th class="r" title="국내 생산 중 우리 몫">우리</th><th>추이</th></tr>
    ${GOODS.filter(G => !G.importOnly && !G.util && (S.mkt[G.id].d + (S.mkt[G.id].X || 0) > 0.01 || S.mkt[G.id].s > 0)).map(G => {
      const M = S.mkt[G.id]; const r = M.p / M.ref;
      return `<tr class="click ${g === G.id ? 'on' : ''}" data-a="good" data-v="${G.id}"><td>${esc(G.n)}</td>
        <td class="r ${r > 1.15 ? 'good' : r < 0.85 ? 'bad' : ''}">${pct(r)}</td><td class="r">${fmtU(M.s)}</td><td class="r">${fmtU(M.d)}</td><td class="r">${fmtU(M.X || 0)}</td><td class="r">${M.s ? pct(shareOf(S, 'p', G.id)) : '-'}</td>
        <td><canvas class="spark" data-ch="sp_${G.id}"></canvas></td></tr>`;
    }).join('')}</table>
    <p class="small dim">원자재: ${GOODS.filter(G => G.importOnly || G.util).map(G => `${esc(G.n)} ${pct(S.mkt[G.id].p / G.p0)}`).join(' · ')} (시작 연도 = 100%)</p></div>`;
  GOODS.forEach(G => { UI.charts['sp_' + G.id] = cv => drawLine(cv, [{d: S.mkt[G.id].h.slice(-80), c: getVar('--info'), w: 1.2}], {fmt: () => ''}); });
  return h;
}
function fmtU(v) { return v >= 100 ? Math.round(v).toLocaleString('ko-KR') : v >= 1 ? v.toFixed(1) : v > 0 ? v.toFixed(2) : '0'; }
function goodDetail(g) {
  const S = Game.S, G = GD[g], M = S.mkt[g];
  const prod = {};
  S.bld.forEach(b => { if (BT[b.t].g === g && !isOv(b.r) && b.out > 0) prod[b.o] = (prod[b.o] || 0) + b.out; });
  const tot = M.s + M.bg + M.m;
  const parts = Object.entries(prod).sort((a, b) => b[1] - a[1]).map(([o, v]) => ({n: coName(S.cos[o]), c: S.cos[o].color, v}));
  parts.push({n: '중소·외국계 등', c: '#56606a', v: M.bg}); if (M.m > 0.01) parts.push({n: '수입', c: '#8b6f53', v: M.m});
  const users = BTYPES.filter(B => B.pm.some(pm => pm.inp[g])).map(B => B.n);
  const makers = BTYPES.filter(B => B.g === g).map(B => B.n);
  UI.charts.gd = cv => drawLine(cv, [{d: M.h, c: getVar('--gold')}], {fmt: v => pct(v), x0: '', x1: ''});
  return `<div class="card hl"><div class="row-between"><h3>${esc(G.n)}</h3><button class="btn sm ghost" data-a="good" data-v="">닫기</button></div>
    <div class="kpis"><div><em>가격</em><b>${money(M.p)}/단위</b></div><div><em>기준 대비</em><b>${pct(M.p / M.ref)}</b></div><div><em>세계 가격 변동</em><b>${pct(M.ref / G.p0)}</b></div>
      <div><em>국내 최종 수요</em><b>${fmtU(M.fin)}</b></div><div><em>공장 투입 수요</em><b>${fmtU(M.int)}</b></div><div><em>수출 여력</em><b>${fmtU(M.X || 0)}</b></div>
      <div><em>공사 중 증설</em><b>${fmtU(M.q || 0)}</b></div><div><em>해외 공장 생산</em><b>${fmtU(M.ov || 0)}</b></div><div><em>예상 가격(증설 뒤)</em><b>${pct((M.pp || M.p) / M.ref)}</b></div></div>
    <h4>공급 몫</h4><div class="stack">${parts.map(p => `<i style="flex:${Math.max(0.001, p.v)};background:${p.c}" title="${esc(p.n)} ${pct(p.v / Math.max(1e-9, tot))}"></i>`).join('')}</div>
    <div class="small">${parts.slice(0, 7).map(p => `<span class="nowrap"><i class="dot" style="background:${p.c}"></i>${esc(p.n)} ${pct(p.v / Math.max(1e-9, tot))}</span>`).join(' ')}</div>
    <h4>가격 추이(기준 대비)</h4><canvas class="chart" data-ch="gd"></canvas>
    <p class="small dim">만드는 곳: ${makers.join(', ') || '수입·기타'} · 쓰는 곳: ${users.join(', ') || '소비자'}</p></div>`;
}

/* ── 탭: 재무 ─────────────────────────── */
function tabFinance() {
  const S = Game.S, P = S.cos.p, F = P.f || {}, N = S.nat;
  const lim = creditLimit(S, P), eq = equityOf(S, P), room = Math.max(0, lim - debtOf(P));
  const br = bankRate(S, P);
  const row = (n, v, c) => `<tr><td>${n}</td><td class="r ${c || ''}">${money(v)}</td></tr>`;
  const pol = POLICY.filter(p => N.yf >= p.from && N.yf < p.to);
  let h = `<div class="card"><h3>재무 상태 <span class="dim small">금액은 2020년 가치(실질)</span></h3>
    <div class="kpis"><div><em>현금</em><b>${money(P.cash)}</b></div><div><em>장부 자산</em><b>${money(bookOf(S, P))}</b></div><div><em>자기 자본</em><b class="${eq < 0 ? 'bad' : ''}">${money(eq)}</b></div>
      <div><em>대출 한도</em><b>${money(lim)}</b><span class="small dim">자본×${N.lev.toFixed(1)}</span></div><div><em>더 빌릴 수 있음</em><b>${money(room)}</b></div><div><em>${P.listed ? '시가 총액' : '기업 가치'}</em><b>${money(marketCap(S, P))}</b></div></div>
    <table class="tbl"><tr><th>빚</th><th class="r">금액</th><th class="r">명목 금리</th><th class="r">실질 금리</th></tr>
      <tr><td>은행 대출</td><td class="r">${money(P.bank)}</td><td class="r">${br.toFixed(1)}%</td><td class="r ${cls(-(br - N.infl))}">${(br - N.infl).toFixed(1)}%</td></tr>
      <tr><td>정책 금융</td><td class="r">${money(P.policy)}</td><td class="r">${P.policyR.toFixed(1)}%</td><td class="r ${cls(-(P.policyR - N.infl))}">${(P.policyR - N.infl).toFixed(1)}%</td></tr>
      ${P.curb > 0 ? `<tr><td>고리 단기 차입</td><td class="r">${money(P.curb)}</td><td class="r">${P.curbR.toFixed(0)}%</td><td class="r bad">${(P.curbR - N.infl).toFixed(1)}%</td></tr>` : ''}
      ${P.usd > 0 ? `<tr><td>파운드 차입 <span class="dim small">빌린 때 환율 기준 원금 ${money(P.usd)}</span></td><td class="r">${money(usdW(P))}</td><td class="r">${(P.usdR || 0).toFixed(1)}%</td><td class="r">${((P.usdR || 0) - N.usInfl).toFixed(1)}%</td></tr>` : ''}
      ${(P.bonds || []).map(b => `<tr><td>회사채 <span class="dim small">${dateStr(b.t0)} 발행 · 만기 ${dateStr(b.due)}</span></td><td class="r">${money(b.a)}</td><td class="r">${b.r.toFixed(1)}% 고정</td><td class="r ${cls(-(b.r - N.infl))}">${(b.r - N.infl).toFixed(1)}%</td></tr>`).join('')}</table>
    <p class="small dim">기업 대출 기준 금리 ${N.rate.toFixed(1)}% + 신용 등급 ${rating(P)} 가산 ${R_SPREAD[rating(P)].toFixed(1)}%p · 물가 상승률 ${N.infl.toFixed(1)}%. 실질 금리가 마이너스면 빚의 실질 가치가 줄어든다(1940년대 전시 저금리, 1970년대 고물가). 빚이 한도를 넘으면 은행이 상환을 요구한다.</p>
    <div class="btns">
      <button class="btn" data-a="borrow" data-v="0.1" ${room <= 1 ? 'disabled' : ''}>빌리기 ${money(room * 0.1)}</button>
      <button class="btn" data-a="borrow" data-v="0.3" ${room <= 1 ? 'disabled' : ''}>빌리기 ${money(room * 0.3)}</button>
      <button class="btn ghost" data-a="repay" data-v="0.25" ${P.cash <= 0 || debtOf(P) <= 0 ? 'disabled' : ''}>갚기 ${money(Math.min(debtOf(P), Math.max(0, P.cash) * 0.25))}</button>
      <button class="btn ghost" data-a="repay" data-v="1" ${P.cash <= 0 || debtOf(P) <= 0 ? 'disabled' : ''}>최대한 갚기</button>
    </div>
    <label class="tog"><input type="checkbox" data-a="usePolicy" ${P.usePolicy ? 'checked' : ''}> 정책 금융 쓰기 <span class="small dim">${pol.length ? pol.map(p => `${p.n}(연 ${p.rate}%, 공사비의 ${pct(p.share)}): ${p.types.map(t => BT[t].n).join('·')}`).join(' / ') : '지금은 정책 금융 창구가 없습니다'}${pol.length && P.gov < 35 ? ' — 정부 관계 35 이상 필요' : ''}</span></label>
    ${finCards(S, P)}
  </div>
  <div class="card"><h3>지난달 손익</h3><table class="tbl">
    ${row('매출', F.rev || 0)}${row('투입재', -(F.inp || 0))}${row('수입 원료·기타', -(F.raw || 0))}${row('인건비', -(F.wage || 0))}${row('유지·보수', -(F.maint || 0))}
    <tr class="sum"><td>영업이익</td><td class="r ${cls(F.op || 0)}">${money(F.op || 0)}</td></tr>
    ${F.mkt ? row('마케팅', -F.mkt) : ''}${row('이자(실질)', -(F.interest || 0))}${row('예금 이자(실질)', F.cashInt || 0)}${row('본사 비용', -(F.overhead || 0))}${row('연구 개발', -(F.rnd || 0))}${F.donate ? row('사회 공헌', -F.donate) : ''}${F.polf ? row('정치 자금', -F.polf) : ''}${F.minority ? row('소수 주주 몫(상장 계열사)', -F.minority) : ''}${row('법인세' + (F.ovTax ? ' (해외 ' + money(F.ovTax) + ' 포함)' : ''), -(F.tax || 0))}${F.contract ? row('수주 공사 이익', F.contract) : ''}
    <tr class="sum"><td>순이익</td><td class="r ${cls(F.net || 0)}">${money(F.net || 0)}</td></tr>
    ${F.capex ? row('공사비 지출(현금+정책 대출)', -F.capex) : ''}</table></div>
  <div class="card"><h3>경영 방침</h3>
    ${slider('rnd', '연구 개발비', P.rnd.pct, 0, 15, 0.5, '% of 매출')}
    ${slider('donate', '사회 공헌', P.donate, 0, 3, 0.1, '% — 여론이 오른다')}
    ${slider('polf', '정치 자금', P.polf, 0, 2, 0.1, `% — 정부 관계가 오른다${N.yf >= 1907 ? ' (1907년 틸먼법 뒤 기업 정치 자금은 불법 — 수사 위험)' : ''}`)}
    <div class="seg"><span>임금 수준</span>${['업계 평균', '+10%', '+20%'].map((n, i) => `<button class="btn xs ${P.wagePol === i ? 'on' : 'ghost'}" data-a="wage" data-v="${i}">${n}</button>`).join('')}<span class="small dim">높을수록 노사 관계가 좋아진다(파업은 1877년 철도 대파업 무렵부터 잦아진다)</span></div>
    <div class="seg"><span>배당 성향</span>${[0, 20, 40].map(v => `<button class="btn xs ${P.payout === v ? 'on' : 'ghost'}" data-a="payout" data-v="${v}">${v}%</button>`).join('')}<span class="small dim">배당하면 번영도가 조금 오른다</span></div>
  </div>
  <div class="card"><h3>주식</h3>
    <p class="small">${P.listed ? `상장 기업 · 창업 가문 지분 ${P.family.toFixed(1)}%${P.family < 20 && N.yf >= 1980 ? ' <span class="warn">— 적대적 인수 합병에 노출</span>' : ''}` : '비상장'} · 주가 수익 비율(PER) ${N.per.toFixed(0)}배</p>
    <div class="btns"><button class="btn" data-a="ipo" ${ipoBlock(S, P) ? `disabled title="${esc(ipoBlock(S, P))}"` : ''}>기업 공개(지분 30%) ≈ ${money(marketCap(S, P) * 0.27)}</button>
      <button class="btn ghost" data-a="rights" ${!P.listed || (P.lastRights != null && S.t - P.lastRights < 24) ? 'disabled title="상장 뒤 2년에 한 번"' : ''}>유상 증자(10%) ≈ ${money(marketCap(S, P) * 0.085)}</button>
      ${P.holding ? chip('지주회사 체제(' + dateStr(P.holding) + ')', '본사 비용 −15%', 'gold') : `<button class="btn ghost" data-a="holding" ${holdingBlock(S, P) ? `disabled title="${esc(holdingBlock(S, P))}"` : ''}>지주회사 전환 ${money(holdingCost(S, P))}</button>`}</div>
    ${P.sub && Object.keys(P.sub).length ? `<p class="small">상장 계열사: ${Object.keys(P.sub).map(t => esc(affName(P, t))).join(', ')} · 지난달 소수 주주 몫 ${money((P.f || {}).minority || 0)}</p>` : ''}
  </div>
  <div class="card"><h3>현금·부채 추이</h3><canvas class="chart" data-ch="f1"></canvas><div class="legend"><span><i class="sw" style="background:var(--good)"></i>현금</span> <span><i class="sw" style="background:var(--bad)"></i>부채</span> <span><i class="sw" style="background:var(--info)"></i>순이익×12</span></div></div>`;
  const FH = S.finH || [];
  UI.charts.f2 = cv => drawLine(cv, [{d: FH.map(x => x.r), c: getVar('--bad')}, {d: FH.map(x => x.b), c: getVar('--gold')}, {d: FH.map(x => x.us), c: getVar('--info')}, {d: FH.map(x => x.rx * 10), c: getVar('--good')}], {zero: true, fmt: v => v.toFixed(1), x0: FH.length ? START_YEAR + Math.floor(FH[0].t / 12) : '', x1: START_YEAR + Math.floor(S.t / 12)});
  UI.charts.f1 = cv => drawLine(cv, [{d: P.hist.map(x => x.cash), c: getVar('--good')}, {d: P.hist.map(x => x.debt), c: getVar('--bad')}, {d: P.hist.map(x => x.net * 12), c: getVar('--info')}], {zero: true});
  return h;
}
function finCards(S, P) {
  const N = S.nat, cs = creditScore(S, P), room = Math.max(0, creditLimit(S, P) - debtOf(P));
  const bWhy = bondOK(S, P), uWhy = usdOK(S, P), bRoom = Math.max(0, creditLimit(S, P) * 1.25 - debtOf(P));
  const uRoom = Math.max(0, Math.min(room, Math.max(0, equityOf(S, P)) * 0.8 + 20 - usdW(P)));
  return `<h4>신용 등급 <b class="rating r${RATINGS.indexOf(rating(P))}">${rating(P)}</b> <span class="dim small">점수 ${(P.csc || 0).toFixed(1)} (AAA ≥ 9 · AA ≥ 7 · A ≥ 5 · BBB ≥ 3 · BB ≥ 1 · B ≥ −1)</span></h4>
    <table class="tbl small">${cs.parts.map(([n, v, p]) => `<tr><td>${n}</td><td class="r">${v}</td><td class="r ${p > 0 ? 'good' : p < 0 ? 'bad' : 'dim'}">${p > 0 ? '+' : ''}${p}</td></tr>`).join('')}</table>
    <p class="small dim">등급은 점수의 이동 평균으로 몇 달에 걸쳐 바뀝니다. 가산 금리: ${RATINGS.map(r => `${r} ${R_SPREAD[r]}`).join(' · ')}%p.</p>
    <h4>회사채 <span class="dim small">3년 만기 · 고정 금리 ${bondRate(S, P).toFixed(1)}% · 은행 한도의 125%까지</span></h4>
    <div class="btns"><button class="btn" data-a="bond" data-v="0.1" ${bWhy || bRoom <= 1 ? `disabled title="${esc(bWhy || '발행 여력이 없습니다')}"` : ''}>발행 ${money(bRoom * 0.1)}</button>
      <button class="btn" data-a="bond" data-v="0.3" ${bWhy || bRoom <= 1 ? `disabled title="${esc(bWhy || '발행 여력이 없습니다')}"` : ''}>발행 ${money(bRoom * 0.3)}</button>${bWhy ? `<span class="small dim">${esc(bWhy)}</span>` : ''}</div>
    <h4>파운드 차입(런던) <span class="dim small">영국 금리 ${N.us.toFixed(1)}% + 미국 위험 ${N.ctry.toFixed(1)}%p + 등급 가산 → ${usdRate(S, P).toFixed(1)}% 변동</span></h4>
    <div class="btns"><button class="btn" data-a="usd" data-v="0.3" ${uWhy || uRoom <= 1 ? `disabled title="${esc(uWhy || '여력이 없습니다')}"` : ''}>빌리기 ${money(uRoom * 0.3)}</button>
      <button class="btn ghost" data-a="usdRepay" ${!(P.usd > 0) || P.cash <= 0 ? 'disabled' : ''}>파운드 빚 갚기 ${money(Math.min(usdW(P), Math.max(0, P.cash)))}</button>${uWhy ? `<span class="small dim">${esc(uWhy)}</span>` : ''}</div>
    <p class="small dim">파운드 빚은 달러 가치가 떨어지면 달러 기준으로 불어납니다 — 남북 전쟁 그린백 시기(1862~1878), 1934년 달러 평가 절하에 조심하세요. 런던 시장은 1914~1925년, 1931~1958년에 닫힙니다.</p>
  </div>
  <div class="card"><h3>금리·환율 <span class="dim small">근사</span></h3>
    <div class="kpis">
      <div><em>기업 대출 금리</em><b>${N.rate.toFixed(1)}%</b><span class="small dim">실질 ${(N.rate - N.infl).toFixed(1)}%</span></div>
      <div><em>기준 금리</em><b>${N.base != null ? N.base.toFixed(2) + '%' : '—'}</b><span class="small dim">${N.base != null ? '연준' : '1914년 연준 설립 전'}</span></div>
      <div><em>회사채(${rating(P)})</em><b>${bondRate(S, P).toFixed(1)}%</b><span class="small dim">3년 고정</span></div>
      <div><em>달러/파운드</em><b>$${N.fxNom.toFixed(2)}</b><span class="small dim">명목</span></div>
      <div><em>실질 환율 지수</em><b class="${N.rx > 1.1 ? 'warn' : ''}">${N.rx.toFixed(2)}</b><span class="small dim">높을수록 달러 약세</span></div>
      <div><em>런던 금리</em><b>${N.us.toFixed(1)}%</b><span class="small dim">영국 물가 ${N.usInfl.toFixed(1)}%</span></div>
    </div>
    <p class="small dim">달러가 약하면 수출 수요(×${Math.pow(N.rx, 0.5).toFixed(2)})가 늘지만, 수입 원유 값(×${Math.pow(N.rx, 0.7).toFixed(2)})과 수입 원료비(×${Math.pow(N.rx, 0.4).toFixed(2)}), 파운드 빚이 함께 오릅니다.</p>
    <canvas class="chart" data-ch="f2"></canvas><div class="legend"><span><i class="sw" style="background:var(--bad)"></i>대출 금리</span> <span><i class="sw" style="background:var(--gold)"></i>기준 금리</span> <span><i class="sw" style="background:var(--info)"></i>런던 금리</span> <span><i class="sw" style="background:var(--good)"></i>실질 환율×10</span></div>`;
}
function slider(key, label, v, min, max, step, note) {
  return `<label class="sl"><span>${label} <b>${v.toFixed(step < 1 ? 1 : 0)}</b></span><input type="range" data-a="set" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${v}"><span class="small dim">${note}</span></label>`;
}

/* ── 행정부 카드(history.js) ─────────────── */
function govCard(S) {
  const yf = yearF(S), i = govIdx(yf), G = GOVS[i], end = govEnd(i);
  const meter = (v, lo, hi) => `<span class="gbar"><i style="left:${((v - lo) / (hi - lo) * 100).toFixed(0)}%"></i></span>`;
  const fmtY = y => `${Math.floor(y)}.${String(Math.floor((y % 1) * 12 + 1e-6) + 1).padStart(2, '0')}`;
  const pol = G.policies.map(p => `<tr class="${policyActive(p, yf) ? '' : 'dead'}"><td>${esc(p.n)}${p.y0 && yf < p.y0 ? ` <span class="tag">${Math.floor(p.y0)}년부터</span>` : ''}${p.y1 && yf >= p.y1 ? ' <span class="tag">종료</span>' : ''}</td><td class="small">${esc(p.d)}</td></tr>`).join('');
  const tl = GOVS.filter(g => g.from >= START_YEAR || g === GOVS[0]).map((g, k) => { const gi = GOVS.indexOf(g); return `<span class="gtl ${gi === i ? 'on' : gi > i ? 'fut' : ''}" title="${esc(g.n)} · ${esc(g.party)}">${gi > i ? '' : esc(g.pres.split('(')[0].split('·')[0])}<em>${Math.floor(Math.max(START_YEAR, g.from))}</em></span>`; }).join('');
  return `<div class="card"><h3>행정부 <span class="dim small">${fmtY(Math.max(START_YEAR, G.from))} ~ ${end > END_YEAR ? '' : fmtY(end)}</span></h3>
    <div class="gov-head"><b>${esc(G.n)}</b><span class="dim">${esc(G.pres)} · ${esc(G.party)}</span></div>
    <p class="small">${esc(G.desc)}</p>
    <div class="gstance"><div><em>기업 정책 기조</em>${meter(G.stance.biz, -1, 1)}<span class="small dim">${G.stance.biz >= 0.5 ? '친기업' : G.stance.biz <= -0.2 ? '통제' : '중립'}</span></div>
      <div><em>독점 규제</em>${meter(G.stance.reform, 0, 1)}<span class="small dim">${G.stance.reform >= 0.6 ? '강함(상위 5대 기업 견제)' : G.stance.reform >= 0.3 ? '보통' : '약함'}</span></div>
      <div><em>노동 정책</em>${meter(G.stance.labor, -1, 1)}<span class="small dim">${G.stance.labor >= 0.5 ? '노동 친화' : G.stance.labor <= -0.5 ? '노동 통제' : '중립'}</span></div></div>
    ${pol ? `<h4>주요 정책과 효과</h4><table class="tbl">${pol}</table>` : '<p class="small dim">뚜렷한 경제 정책이 없는 과도기입니다.</p>'}
    <h4>역대 정부</h4><div class="gtimeline">${tl}</div>
    <p class="small dim">행정부가 바뀌면 모든 기업의 정부 관계가 50 쪽으로 30% 되돌아갑니다. 정책 효과는 실제 정책을 바탕으로 한 게임용 근사입니다.</p></div>`;
}

/* ── 탭: 정부 ─────────────────────────── */
function tabGov() {
  const S = Game.S, P = S.cos.p, yf = yearF(S);
  let h = typeof govCard === 'function' ? govCard(S) : '';
  if (typeof npCard === 'function') h += npCard(S);
  h += `<div class="card"><h3>정부와 사회</h3>
    <div class="meters">
      <div><span>정부 관계</span>${bar(P.gov, 100, 'var(--info)', Math.round(P.gov))}<span class="small dim">정책 금융(35+), 제한 업종 인가(45+), 독점(60+), 구제 금융</span></div>
      <div><span>여론</span>${bar(P.opinion, 100, 'var(--good)', Math.round(P.opinion))}<span class="small dim">소비재 판매 가격 ±${pct(Math.abs(P.opinion - 50) / 600, 1)}, 낮으면 비판 기사</span></div>
      <div><span>노사 관계</span>${bar(P.labor, 100, 'var(--warn)', Math.round(P.labor))}<span class="small dim">낮을수록 파업이 잦다(1877년 무렵부터)</span></div>
      <div><span>영향력</span>${bar(Math.min(P.infl, 300), 300, 'var(--violet)', Math.floor(P.infl))}<span class="small dim">달마다 +${(0.35 + P.prosper / 140 + Math.log10(Math.max(10, bookOf(S, P) + Math.max(0, P.cash))) / 6 + (coFx(S, P).infl || 0)).toFixed(1)}</span></div>
    </div></div>`;
  h += `<div class="card"><h3>사업 인가 <span class="dim small">빅토리아 3의 "산업 특허장": 인가받은 업종만 공장을 지을 수 있다</span></h3><table class="tbl">
    <tr><th>업종</th><th>상품</th><th>상태</th><th></th></tr>
    ${BTYPES.map(B => { const t = B.id; const own = P.ch.includes(t); const blk = own ? null : charterBlock(S, P, t); const mb = own ? monoBlock(S, P, t) : 'x';
      return `<tr class="${own ? 'mine' : ''}"><td>${esc(B.n)}${B.coast ? ' <span class="dim small">해안</span>' : ''}${B.res ? ` <span class="dim small">${B.res === 'coal' ? '탄전' : '석회석'}</span>` : ''}</td><td class="small">${esc(GD[B.g].n)}</td>
        <td class="small">${own ? (P.mono.includes(t) ? '<b class="violet">독점</b>' : '<b class="good">인가</b>') : blk ? `<span class="dim">${esc(blk)}</span>` : `영향력 ${charterCost(S, P, t)}`}</td>
        <td class="r nowrap">${!own && !blk ? `<button class="btn xs" data-a="charter" data-v="${t}" ${P.infl < charterCost(S, P, t) ? 'disabled' : ''}>인가</button>` : ''}
          ${own && !P.mono.includes(t) && yf < 1890.5 ? `<button class="btn xs ghost" data-a="mono" data-v="${t}" ${mb || P.infl < monoCost(S, P, t) ? `disabled title="${esc(mb || '영향력 ' + monoCost(S, P, t) + ' 필요')}"` : `title="영향력 ${monoCost(S, P, t)}"`}>독점</button>` : ''}</td></tr>`; }).join('')}</table>
    <p class="small dim">${yf < 1890.5 ? '독점(트러스트): 다른 기업이 그 업종에 새로 투자하지 못한다(국내 점유율 30%·정부 관계 60 이상). 1890년 셔먼 반독점법 뒤로는 새로 만들 수 없고, 1911년 스탠더드 오일 해체 판결 무렵 모두 풀린다.' : '1890년 셔먼 반독점법 이후 새 독점은 없다(남은 트러스트는 1911년 무렵 해체).'} 항공(1926년~)·인터넷(1991년~) 등은 그 시기가 되어야 인가가 열린다.</p></div>`;
  h += `<div class="card"><h3>브랜드 <span class="dim small">빅토리아 3의 "명품": 브랜드 상품은 15% 비싸게 팔린다</span></h3>
    <p class="small">칸 ${Object.keys(P.brands).length}/${brandSlots(S, P)} · 조건: 기술 "수출 마케팅", 번영도 60, 그 상품 국내 생산 점유율 20% 이상 · 영향력 ${brandCost(S, P)}</p>
    ${Object.entries(P.brands).map(([g, b]) => `<div>${chip('“' + esc(b.n) + '”', '', 'gold')} ${esc(GD[g].n)} · ${START_YEAR + Math.floor(b.since / 12)}년 출시</div>`).join('') || '<p class="dim small">아직 브랜드가 없습니다. 사업 탭에서 출시합니다.</p>'}</div>`;
  const pol = POLICY.filter(p => yf >= p.from - 1 && yf < p.to + 1);
  h += `<div class="card"><h3>정부 정책</h3><ul class="small">${POLICY.map(p => `<li class="${yf >= p.from && yf < p.to ? '' : 'dim'}"><b>${p.n}</b> ${p.from}~${p.to - 1}년 — 연 ${p.rate}%, 공사비의 ${pct(p.share)} · ${p.types.map(t => esc(BT[t].n)).join('·')}</li>`).join('')}</ul>
    <p class="small dim">대출 한도: 자기 자본의 ${S.nat.lev.toFixed(1)}배(대공황·2008년 금융 위기 뒤 줄어든다). 법인세 ${pct(S.nat.tax)}.</p></div>`;
  void pol;
  return h;
}

/* ── 탭: 연구(기술 나무) ─────────────────── */
const TT = {w: 176, h: 78, gx: 34, gy: 10, top: 30}; // 나무 칸 크기
function techState(S, P, X) {
  if (P.techs[X.id] != null) return 'done';
  if (P.rnd.tgt === X.id) return 'cur';
  const miss = techMissing(P, X.id);
  if (yearF(S) < X.y - TECH_AHEAD) return 'future';
  return miss.length ? 'lock' : 'open';
}
function techLayout(list) { // 시대 열마다 연도순으로 쌓는다
  const col = TECH_ERAS.map(() => []);
  list.slice().sort((a, b) => a.y - b.y || a.n.localeCompare(b.n)).forEach(X => col[X.era].push(X));
  const pos = {}; let rows = 1;
  col.forEach((c, ci) => { c.forEach((X, ri) => { pos[X.id] = {x: ci * (TT.w + TT.gx), y: TT.top + ri * (TT.h + TT.gy)}; }); rows = Math.max(rows, c.length); });
  return {pos, W: TECH_ERAS.length * (TT.w + TT.gx) - TT.gx, H: TT.top + rows * (TT.h + TT.gy)};
}
function tabTech() {
  const S = Game.S, P = S.cos.p, yf = yearF(S);
  const T = P.rnd.tgt ? TK[P.rnd.tgt] : null, q = P.rnd.q || [];
  const f = UI.techF && (TECH_FIELDS[UI.techF] || UI.techF === 'open') ? UI.techF : 'proc';
  const have = TECHS.filter(X => P.techs[X.id] != null).length;
  let h = `<div class="card"><h3>연구 개발 <span class="dim small">기술 ${have}/${TECHS.length}</span></h3>
    ${T ? `<p>연구 중: <b>${esc(T.n)}</b> <span class="dim small">${esc(TECH_FIELDS[T.f])} · ${techEra(T).n}시대</span> — ${esc(T.d)}</p>${bar(P.rnd.prog, techCost(S, P, T.id), 'var(--info)', `${money(P.rnd.prog)} / ${money(techCost(S, P, T.id))}`)}
      <p class="small dim">달마다 ${money((P.f && P.f.rnd) || 0)} 투입${P.rnd.pct <= 0 ? ' — <b class="warn">연구 개발비를 정하세요</b>' : ''}${T.y > yf ? ` · <span class="warn">시대를 ${Math.ceil(T.y - yf)}년 앞선 연구(비용 +${Math.round(TECH_AHEAD_COST * (T.y - yf) * 100)}%)</span>` : ''}</p>` : '<p class="dim">기술 나무에서 연구할 기술을 누르세요. 잠긴 기술을 누르면 빠진 선행 기술부터 차례로 대기열에 넣습니다.</p>'}
    ${q.length ? `<div class="tq"><span class="small dim">대기열</span> ${q.map((id, i) => `<span class="chip sm">${i + 1}. ${esc(TK[id].n)} <button class="x" data-a="techUnq" data-v="${id}" aria-label="빼기">×</button></span>`).join(' ')} <button class="btn xs ghost" data-a="techClr">비우기</button></div>` : ''}
    ${slider('rnd', '연구 개발비', P.rnd.pct, 0, 15, 0.5, '% of 매출')}
    <p class="small dim">기술마다 선행 기술이 있습니다(다른 분야 선행 포함). 연구 가능 연도보다 최대 ${TECH_AHEAD}년 앞서 연구할 수 있으나 1년마다 비용 +${Math.round(TECH_AHEAD_COST * 100)}%이고, 일찍 얻은 기술의 생산 방식도 그만큼 일찍 쓸 수 있습니다. 경쟁 기업이 이미 가진 기술은 절반, 5년이 더 지나면 4분의 1 값입니다(기술 확산). 남은 진척은 기술을 바꿔도 이어집니다.</p></div>`;
  h += `<div class="card"><div class="row-between"><h3>기술 나무</h3><button class="btn xs ghost" data-a="techWide">${UI.techWide ? '좁게 보기' : '넓게 보기'}</button></div><div class="seg tf">${Object.keys(TECH_FIELDS).concat(['open']).map(k => { const all = k === 'open' ? null : TECHS.filter(X => X.f === k); return `<button class="btn xs ${f === k ? 'on' : 'ghost'}" data-a="techF" data-v="${k}">${k === 'open' ? '지금 연구 가능' : TECH_FIELDS[k]}${all ? ` <span class="dim">${all.filter(X => P.techs[X.id] != null).length}/${all.length}</span>` : ''}</button>`; }).join('')}</div>`;
  if (f === 'open') {
    const open = TECHS.filter(X => techState(S, P, X) === 'open').sort((a, b) => techCost(S, P, a.id) - techCost(S, P, b.id));
    h += `<div class="techs">${open.map(X => techRow(S, P, X)).join('') || '<p class="dim">지금 연구할 수 있는 기술이 없습니다.</p>'}</div></div>`;
    return h;
  }
  const list = TECHS.filter(X => X.f === f), L = techLayout(list);
  let svg = '';
  list.forEach(X => X.reqs.forEach(r => {
    const a = L.pos[r], b = L.pos[X.id]; if (!a) return;
    const done = P.techs[r] != null, cls2 = done ? (P.techs[X.id] != null ? 'e-done' : 'e-ready') : 'e-lock';
    let d;
    if (a.x === b.x) { const x = a.x + 6; d = `M${x} ${a.y + TT.h / 2} C${x - 14} ${a.y + TT.h / 2} ${x - 14} ${b.y + TT.h / 2} ${x} ${b.y + TT.h / 2}`; }
    else { const x1 = a.x + TT.w, y1 = a.y + TT.h / 2, x2 = b.x, y2 = b.y + TT.h / 2, m = (x1 + x2) / 2; d = `M${x1} ${y1} C${m} ${y1} ${m} ${y2} ${x2} ${y2}`; }
    svg += `<path class="${cls2}" d="${d}"/>`;
  }));
  h += `<div class="ttree-wrap"><div class="ttree" style="width:${L.W}px;height:${L.H}px">
    ${TECH_ERAS.map((E, i) => `<div class="tera ${yf >= E.y0 ? (yf < E.y1 ? 'now' : 'past') : ''}" style="left:${i * (TT.w + TT.gx)}px;width:${TT.w}px"><b>${E.n}</b> ${esc(E.d)} <span class="dim">${E.y0}~${Math.min(E.y1, END_YEAR + 1) - 1}</span></div>`).join('')}
    <svg class="tedges" width="${L.W}" height="${L.H}" aria-hidden="true">${svg}</svg>
    ${list.map(X => techNode(S, P, X, L.pos[X.id])).join('')}</div></div>
    <p class="small dim">초록 = 확보 · 파랑 = 연구 중 · 밝은 테두리 = 지금 연구 가능 · 흐림 = 선행 기술이 필요 · 어두움 = 아직 이른 시대. 다른 분야의 선행 기술은 칸 아래에 적었습니다.</p></div>`;
  return h;
}
function techNode(S, P, X, p) {
  const st = techState(S, P, X), qi = (P.rnd.q || []).indexOf(X.id);
  const other = X.reqs.filter(r => TK[r].f !== X.f);
  const tip = `${X.n} (${X.y}년~, 경쟁사 확보 무렵 ${X.ai}년)\n${X.d}${X.reqs.length ? '\n선행: ' + X.reqs.map(r => TK[r].n + (P.techs[r] != null ? '(확보)' : '')).join(', ') : ''}${st !== 'done' ? '\n비용 ' + fmtMoney(techCost(S, P, X.id)) : ''}`;
  return `<button class="tnode t-${st}" style="left:${p.x}px;top:${p.y}px;width:${TT.w}px;height:${TT.h}px" data-a="techClick" data-v="${X.id}" title="${esc(tip)}">
    <b>${esc(X.n)}</b>${qi >= 0 ? `<i class="tqn">${qi + 1}</i>` : ''}
    <span class="tmeta">${X.y}년 · ${st === 'done' ? `${START_YEAR + Math.floor(P.techs[X.id] / 12)}년 확보` : money(techCost(S, P, X.id))}</span>
    <span class="td">${esc(X.d)}</span>
    ${other.length ? `<span class="tx">${other.map(r => `<em class="${P.techs[r] != null ? 'good' : ''}">${esc(TK[r].n)}</em>`).join(' ')}</span>` : ''}</button>`;
}
function techRow(S, P, X) {
  return `<div class="tech ${P.rnd.tgt === X.id ? 'on' : ''}"><div><b>${esc(X.n)}</b> <span class="tag">${TECH_FIELDS[X.f] || ''}</span> <span class="dim small">${X.y}년~ · ${techEra(X).n}시대</span><br><span class="small">${esc(X.d)}</span>
    <br><span class="small dim">비용 ${money(techCost(S, P, X.id))} · 경쟁사 확보 무렵 ${X.ai}년${X.y > yearF(S) ? ' · 시대를 앞섬' : ''}</span></div>
    <button class="btn sm ${P.rnd.tgt === X.id ? 'on' : ''}" data-a="techClick" data-v="${X.id}">${P.rnd.tgt === X.id ? '연구 중' : '연구'}</button></div>`;
}

/* ── 탭: 순위 ─────────────────────────── */
function tabRank() {
  const S = Game.S;
  const list = Object.values(S.cos).filter(c => !c.state && (c.alive || c.dead != null) && !c.dormant).sort((a, b) => (b.alive - a.alive) || (b.assets || 0) - (a.assets || 0));
  let h = `<div class="card"><h3>기업 순위 <span class="dim small">자산 총액 기준 · 실존 기업은 역사대로 승계·분할·합병·파산하며 규모는 게임 결과</span></h3><table class="tbl">
    <tr><th>#</th><th>기업</th><th class="r">자산</th><th class="r">매출/월</th><th class="r">부채 비율</th><th class="r">번영</th><th class="r">단계</th></tr>
    ${list.map(c => { const lv = totalLevels(S, c.id), eq = equityOf(S, c); return `<tr class="${c.id === 'p' ? 'mine' : ''} ${c.alive ? '' : 'dead'}"><td>${c.alive ? c.rank : '<span class="tag">해체</span>'}</td><td>${coDot(c)}${esc(c.n)}<br><span class="small dim">${c.ceo ? esc(c.ceo.n) + ' · ' : ''}${c.gen}대${c.alive ? '' : ` · ${START_YEAR + Math.floor(c.dead / 12)}년 해체`}</span></td>
      <td class="r">${c.alive ? money(c.assets || 0) : '-'}</td><td class="r">${c.alive ? money((c.f && c.f.rev) || 0) : '-'}</td><td class="r">${c.alive ? (eq > 0 ? pct(debtOf(c) / eq) : '잠식') : '-'}</td><td class="r">${c.alive ? Math.round(c.prosper) : '-'}</td><td class="r">${c.alive ? lv : '-'}</td></tr>`; }).join('')}</table></div>
  <div class="card"><h3>자산 추이</h3><canvas class="chart tall" data-ch="rk"></canvas><div class="legend">${list.filter(c => c.alive).map(c => `<span><i class="sw" style="background:${c.color}"></i>${esc(c.n)}</span>`).join(' ')}</div></div>
  <div class="card"><h3>기업별 사업</h3>${list.filter(c => c.alive).map(c => `<p class="small">${coDot(c)}<b>${esc(c.n)}</b>: ${ownedTypes(S, c).map(t => esc(BT[t].aff)).join(', ') || '-'}${Object.keys(c.brands).length ? ' · 브랜드 ' + Object.values(c.brands).map(b => esc(b.n)).join(', ') : ''}</p>`).join('')}</div>`;
  UI.charts.rk = cv => {
    const P = S.cos.p; const n = P.hist.length;
    const series = list.filter(c => c.alive).map(c => {
      const d = c.id === 'p' ? P.hist.map(x => x.assets) : (() => { const m = {}; c.hist.forEach(x => { m[x.t] = x.assets; }); return P.hist.map(x => m[x.t] != null ? m[x.t] : null); })();
      return {d, c: c.color, w: c.id === 'p' ? 2.4 : 1.3};
    });
    drawLine(cv, series, {zero: true, x0: n ? START_YEAR + Math.floor(P.hist[0].t / 12) : '', x1: START_YEAR + Math.floor(S.t / 12)});
  };
  return h;
}

/* ── 탭: 기록 ─────────────────────────── */
function tabDeal() {
  const S = Game.S, P = S.cos.p;
  const ts = (S.tenders || []).slice().sort((a, b) => a.due - b.due);
  let h = `<div class="card"><h3>수주 입찰 <span class="dim small">공고 뒤 3개월 안에 이익률을 정해 입찰한다. 낮게 써낼수록 따낼 가능성이 높다</span></h3>
    <p class="small dim">수주 실적 ${P.track || 0}건(실적이 많을수록 조금 유리) · 정부 관계·번영도(해외)도 점수에 들어간다. 그 업종 공장을 가진 기업과 게임 밖 업체 두 곳(이익률 7~19%)이 경쟁한다. 해외 공사는 8% 확률로 손실이 난다.</p>
    ${ts.length ? ts.map(T => { const blk = tenderBlock(S, P, T);
      return `<div class="bl ${blk ? 'locked' : ''}"><div class="bl-main"><b>${esc(T.n)}</b>${T.ov ? ' ' + chip('해외', '', 'sm') : ''} <span class="dim small">${esc(BT[T.t].n)} ${T.minLv}단계 이상 · 마감 ${Math.max(0, T.due - S.t)}개월</span>
        <div class="small">공사비 <b>${money(T.value)}</b> · ${T.months}개월${T.d ? ' · ' + esc(T.d) : ''}${blk ? ` · <span class="bad">${esc(blk)}</span>` : ''}${T.bid != null ? ` · <b class="gold">이익률 ${Math.round(T.bid * 100)}%로 입찰함</b>` : ''}</div></div>
        <div class="bl-btns">${[0.08, 0.15, 0.25].map(m => `<button class="btn xs ${T.bid === m ? 'on' : ''}" data-a="bid" data-v="${T.id}" data-m="${m}" ${blk ? 'disabled' : ''} title="예상 이익 ${money(T.value * m)}">${Math.round(m * 100)}%</button>`).join('')}${T.bid != null ? `<button class="btn xs ghost" data-a="bid" data-v="${T.id}" data-m="">취소</button>` : ''}</div></div>`; }).join('') : '<p class="dim">지금 나온 공고가 없습니다. 1월과 7월에 새 공고가 나옵니다.</p>'}</div>`;
  const cs = (S.contracts || []).filter(c => c.o === 'p');
  h += `<div class="card"><h3>진행 중인 공사·납품</h3>${cs.length ? `<table class="tbl"><tr><th>사업</th><th class="r">공사비</th><th class="r">이익률</th><th class="r">월 이익</th><th class="r">남은 달</th></tr>
    ${cs.map(c => `<tr><td>${esc(c.n)}</td><td class="r">${money(c.value)}</td><td class="r ${cls(c.m)}">${Math.round(c.m * 100)}%</td><td class="r">${money(c.value * c.m / c.months)}</td><td class="r">${c.left}</td></tr>`).join('')}</table>` : '<p class="dim">없음</p>'}</div>`;
  const won = (S.won || []).slice(-12).reverse();
  if (won.length) h += `<div class="card"><h3>최근 낙찰</h3><ul class="small">${won.map(w => `<li>${START_YEAR + Math.floor(w.t / 12)}년 ${esc(w.n)} — ${coDot(S.cos[w.o])}${esc(S.cos[w.o].n)} ${money(w.v)}</li>`).join('')}</ul></div>`;
  const tw = P.tower != null ? EXPORT_TOWERS[P.tower][1] : null;
  h += `<div class="card"><h3>대통령 수출상 <span class="dim small">해마다 12월, 국내 공장 수출 실적으로 시상(1961년부터)</span></h3>
    <p>${tw ? `지금까지 최고: <b class="gold">연 수출 ${tw} 부문</b>` : '아직 받은 상이 없습니다.'}</p>
    <p class="small dim">단계: ${EXPORT_TOWERS.map(([, n], i) => `<span class="${P.tower != null && P.tower >= i ? 'gold' : ''}">${n}</span>`).join(' · ')} · 처음 받는 단계마다 여론 +3, 영향력 +10×단계</p></div>`;
  return h;
}
function achCard() {
  const S = Game.S, A = S.ach || {};
  const n = ACH.filter(a => A[a.id] != null).length;
  return `<div class="card"><h3>업적 ${n}/${ACH.length}</h3><div class="achs">${ACH.map(a => `<span class="chip ${A[a.id] != null ? 'gold' : ''}" title="${esc(a.d)}${A[a.id] != null ? ' — ' + (START_YEAR + Math.floor(A[a.id] / 12)) + '년' : ''}">${esc(a.n)}</span>`).join(' ')}</div></div>`;
}
function tabLog() {
  const S = Game.S;
  const F = [['all', '전체'], ['hist', '역사'], ['biz', '사업'], ['fin', '재무'], ['ai', '경쟁'], ['warn', '경고']];
  const list = S.log.filter(l => UI.logF === 'all' || l.k === UI.logF).slice(-300).reverse();
  return achCard() + `<div class="card"><div class="seg">${F.map(([k, n]) => `<button class="btn xs ${UI.logF === k ? 'on' : 'ghost'}" data-a="logF" data-v="${k}">${n}</button>`).join('')}</div>
    <ul class="log">${list.map(l => `<li class="lg-${l.k}"><span class="dim small">${START_YEAR + Math.floor(l.t / 12)}.${String(l.t % 12 + 1).padStart(2, '0')}</span> ${esc(l.m)}</li>`).join('')}</ul></div>`;
}

/* ── 그리기 ─────────────────────────── */
function renderTabs() {
  $('#tabs').innerHTML = TABS.map(([k, n]) => `<button data-a="tab" data-v="${k}" class="${UI.tab === k ? 'on' : ''}" role="tab" aria-selected="${UI.tab === k}" title="${n}">${ico(k)}<span>${n}</span>${k === 'log' && UI.newLog ? '<i class="nb"></i>' : ''}</button>`).join('');
  $('#modes').innerHTML = `<span class="lens-t">지도</span>` + MODES.map(([k, n]) => `<button data-a="mode" data-v="${k}" class="${UI.mode === k ? 'on' : ''}" title="${n}" aria-label="${n}">${ico(k)}<span>${n}</span></button>`).join('');
}
function renderPanel() {
  const S = Game.S, sd0 = $('#side');
  // 패널이 닫혀 있으면(빅토리아식: 같은 단추를 다시 누르거나 닫기) 지도만 보인다
  $('#game').classList.toggle('noside', !UI.tab);
  if (!UI.tab) { if (!sd0.hidden) { sd0.hidden = true; setTimeout(() => window.dispatchEvent(new Event('resize')), 0); } return; }
  if (sd0.hidden) { sd0.hidden = false; setTimeout(() => window.dispatchEvent(new Event('resize')), 0); }
  const tn = TABS.find(x => x[0] === UI.tab);
  $('#sideTitle').innerHTML = tn ? `${ico(tn[0])}<span>${tn[1]}</span>` : '';
  if (S.cos.p.unfounded && ['group', 'biz', 'finance', 'gov', 'trade', 'deal', 'tech'].includes(UI.tab)) {
    const view = $('#panel'); UI.charts = {}; view.innerHTML = `<div class="card"><p>아직 회사가 없습니다. 이 탭은 회사를 세운 뒤 쓸 수 있습니다.</p></div>` + foundCardHTML(S); return;
  }
  const fn = {me: tabMe, stock: tabStock, group: tabGroup, region: tabRegion, biz: tabBiz, market: tabMarket, finance: tabFinance, gov: tabGov, trade: tabTrade, world: tabWorld, pop: tabPop, deal: tabDeal, tech: tabTech, rank: tabRank, log: tabLog}[UI.tab];
  const wide = UI.tab === 'tech' && !!UI.techWide, sd = $('#side');
  if (sd && sd.classList.contains('wide') !== wide) { sd.classList.toggle('wide', wide); setTimeout(() => window.dispatchEvent(new Event('resize')), 0); }
  const view = $('#panel');
  const st = view.scrollTop;
  UI.charts = {};
  view.innerHTML = fn();
  view.scrollTop = st;
  chartAfter();
}
function renderTicker() {
  const S = Game.S;
  const l = S.log.filter(x => !x.minor).slice(-1)[0];
  $('#ticker').innerHTML = l ? `<span class="dim">${START_YEAR + Math.floor(l.t / 12)}.${l.t % 12 + 1}</span> ${esc(l.m)}` : '';
}
function renderAll() {
  renderTop(); renderTabs(); worldToggle(); if (UI.tab === 'world') paintWorld(); else paintMap(); renderTicker(); renderMapUI();
  const a = document.activeElement;
  if (!(a && a.type === 'range' && $('#panel').contains(a))) renderPanel();
}

/* ── 사건 창 ─────────────────────────── */
function renderEvent() {
  const S = Game.S;
  const q = S.queue[0];
  const box = $('#modal');
  if (!q) { box.innerHTML = ''; box.classList.remove('open'); return false; }
  const v = evView(S, q);
  if (!v) { S.queue.shift(); return renderEvent(); }
  box.classList.add('open');
  box.innerHTML = `<div class="dlg ev ${v.hist ? 'hist' : ''}" role="dialog" aria-modal="true" aria-labelledby="evT">
    <div class="ev-top">${v.hist ? `<span class="ev-year">${v.year}</span>` : '<span class="ev-year small">사건</span>'}<span class="dim small">${dateStr(S.t)}</span></div>
    <h2 id="evT">${esc(v.title)}</h2><p>${esc(v.text)}</p>
    <div class="ev-ch">${v.choices.map((c, i) => `<button class="ch" data-a="choose" data-v="${i}" ${c.dis ? 'disabled' : ''}><b>${esc(c.t)}</b>${c.d ? `<span>${esc(c.d)}</span>` : ''}${c.dis ? `<span class="bad">${esc(c.dis)}</span>` : ''}</button>`).join('')}</div></div>`;
  return true;
}
function showModal(html) {
  const box = $('#modal'); box.classList.add('open');
  box.innerHTML = `<div class="dlg" role="dialog" aria-modal="true">${html}</div>`;
}
function closeModal() { const box = $('#modal'); box.classList.remove('open'); box.innerHTML = ''; }
function toast(m) {
  const t = $('#toast'); const d = document.createElement('div'); d.textContent = m; t.appendChild(d);
  setTimeout(() => d.remove(), 2600);
}
