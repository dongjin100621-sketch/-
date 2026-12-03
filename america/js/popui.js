/* 자본의 대륙 — 인구 팝 화면(인구 탭, 주 인구 계층 카드, 실업률 지도) */
// 월급(1 = 10만 달러) → 달러
function fmtWage(v) { const d = v * 1e5; return d >= 1e4 ? (d / 1e4).toFixed(1).replace(/\.0$/, '') + '만 달러' : Math.round(d).toLocaleString('ko-KR') + '달러'; }
function popNum(v) { return v >= 1e8 ? (v / 1e8).toFixed(2) + '억' : v >= 1e4 ? Math.round(v / 1e4).toLocaleString('ko-KR') + '만' : Math.round(v).toLocaleString('ko-KR'); }
function strataBar(st) {
  let tot = 0; STRATA.forEach(s => { tot += st[s[0]] || 0; });
  if (tot <= 0) return '';
  const seg = STRATA.map(([k, n, c]) => { const v = st[k] || 0; return v > 0 ? `<i style="width:${(v / tot * 100).toFixed(2)}%;background:${c}" title="${esc(n)} ${popNum(v)}명 (${pct(v / tot, 1)})"></i>` : ''; }).join('');
  const leg = STRATA.map(([k, n, c]) => `<span><b style="background:${c}"></b>${esc(n)} <em>${popNum(st[k] || 0)}</em> <span class="dim">${pct((st[k] || 0) / tot, 1)}</span></span>`).join('');
  return `<div class="strata">${seg}</div><div class="strata-leg small">${leg}</div>`;
}
function occTable(R) {
  if (!R.pool) return '';
  const yf = yearF(Game.S);
  return `<table class="tbl"><tr><th>직종</th><th class="r">일손</th><th class="r">기업 수요</th><th class="r">충원</th><th class="r">월급</th><th class="r" title="수요가 많으면 인력이 길러지고 모여든다">양성</th></tr>
    ${OCC.map(o => { const f = R.fill[o.id], t = R.tight[o.id]; return `<tr><td><span class="dot" style="background:${o.c}"></span>${esc(o.n)}</td><td class="r">${popNum(R.pool[o.id])}</td><td class="r">${popNum(R.dem[o.id])}</td>
      <td class="r ${f < 0.9 ? 'bad' : f < 1 ? 'warn' : ''}">${pct(f)}</td><td class="r ${t > 1.15 ? 'warn' : ''}">${fmtWage(R.wage[o.id])}</td><td class="r dim">×${R.sk[o.id].toFixed(2)}</td></tr>`; }).join('')}</table>
    <p class="small dim">일손 = 주 인구 × 기업 부문 비중(${pct(kf(MACRO.indShare, yf))}) × 직종 구성 × 양성 배율. 충원율이 100%보다 낮으면 그 직종을 많이 쓰는 업종의 가동 인원이 줄고, 수요가 일손의 75%를 넘으면 임금이 오릅니다.</p>`;
}
function zonePopHTML(S, z) {
  const R = S.reg[z]; if (!R || !R.st) return '';
  const u = R.unemp, un = S.nat.unemp, mig = (S.pmul && S.pmul[z]) || 1;
  const L = R.st.unemp + R.st.farm + R.st.self + R.st.smb + R.st.lab + R.st.mach + R.st.cler + R.st.eng;
  return `<div class="card sub"><h4>${esc(zoneName(z))} 주 인구 계층 <span class="dim small">주 단위 · 근사</span></h4>
    <div class="kpis">
      <div><em>실업률</em><b class="${u > un * 1.25 ? 'bad' : u < un * 0.8 ? 'good' : ''}">${pct(u, 1)}</b><span class="small dim">전국 ${pct(un, 1)}</span></div>
      <div><em>경제활동 인구</em><b>${popNum(L)}</b><span class="small dim">참가율 ${pct(kf(POPS.lfpr, yearF(S)))}</span></div>
      <div><em>인구 이동</em><b class="${mig > 1.02 ? 'good' : mig < 0.98 ? 'bad' : ''}">${mig >= 1 ? '+' : ''}${((mig - 1) * 100).toFixed(1)}%</b><span class="small dim">역사적 추이 대비</span></div>
    </div>
    ${strataBar(R.st)}
    ${occTable(R)}</div>`;
}
function tabPop() {
  const S = Game.S, N = S.nat, st = N.st, yf = yearF(S), P = S.cos.p;
  if (!st) return '<div class="card">인구 자료를 계산하는 중입니다.</div>';
  const E = st.farm + st.self + st.smb + st.lab + st.mach + st.cler + st.eng, LF = E + st.unemp, AD = LF + st.inact, T = AD + st.kid;
  const corp = st.lab + st.mach + st.cler + st.eng;
  // 전국 직종 임금(일손 가중 평균)
  const wg = {}, ws = {}; OIDS.forEach(k => { wg[k] = 0; ws[k] = 0; });
  let pool = {}, dem = {}; OIDS.forEach(k => { pool[k] = 0; dem[k] = 0; });
  ZIDS.forEach(z => { const R = S.reg[z]; if (!R.pool) return; OIDS.forEach(k => { wg[k] += R.wage[k] * R.pool[k]; ws[k] += R.pool[k]; pool[k] += R.pool[k]; dem[k] += R.dem[k]; }); });
  const po = playerOcc(S); let pt = 0; OIDS.forEach(k => { pt += po[k]; });
  const zs = ZIDS.map(z => ({z, u: S.reg[z].unemp, m: (S.pmul || {})[z] || 1, f: Math.min(...OIDS.map(k => S.reg[z].fill ? S.reg[z].fill[k] : 1)), fk: OIDS.reduce((a, k) => (S.reg[z].fill && S.reg[z].fill[k] < S.reg[z].fill[a] ? k : a), 'lab')}));
  const hiU = zs.slice().sort((a, b) => b.u - a.u).slice(0, 6), short = zs.filter(x => x.f < 0.97).sort((a, b) => a.f - b.f).slice(0, 8);
  const occN = k => OCC.find(o => o.id === k).n;
  let h = `<div class="card"><h3>인구와 일자리 <span class="dim small">${dateStr(S.t)} · 전국</span></h3>
    <div class="kpis">
      <div><em>총인구</em><b>${popNum(T)}</b><span class="small dim">15세 이상 ${popNum(AD)}</span></div>
      <div><em>취업자</em><b>${popNum(E)}</b><span class="small dim">참가율 ${pct(LF / Math.max(1, AD), 1)}</span></div>
      <div><em>실업률</em><b class="${N.unemp > 0.05 ? 'bad' : N.unemp < 0.03 ? 'good' : ''}">${pct(N.unemp, 1)}</b><span class="small dim">실업자 ${popNum(st.unemp)}</span></div>
      <div><em>농림어업</em><b>${pct(st.farm / Math.max(1, E))}</b><span class="small dim">취업자 중</span></div>
      <div><em>이 게임의 기업</em><b>${popNum(corp)}</b><span class="small dim">취업자의 ${pct(corp / Math.max(1, E), 1)}</span></div>
      <div><em>소비재 내수</em><b class="${N.dMul < 0.99 ? 'bad' : ''}">×${(N.dMul || 1).toFixed(3)}</b><span class="small dim">실업에 따라</span></div>
    </div>
    ${strataBar(st)}
    <h4>실업률 추이</h4><canvas class="chart" data-ch="pu"></canvas>
    <p class="small dim">전국 실업률은 실제 추이(1894년 약 15% → 1933년 24.9% → 1944년 1.2% → 1982년 9.7% → 2009년 10% → 2023년 3.6%, 근사)를 바탕으로 주 고용 사정과 감원 충격을 더한 값입니다. 실업이 낮을수록 노사 분규가 잦아지고(지금 ×${strikeMul(S).toFixed(2)}), 높으면 소비재 내수가 줄어듭니다.</p></div>
  <div class="card"><h3>기업 부문 직종별 노동 시장</h3>
    <table class="tbl"><tr><th>직종</th><th class="r">일손</th><th class="r">기업 수요</th><th class="r">수요/일손</th><th class="r">평균 월급</th></tr>
    ${OCC.map(o => `<tr><td><span class="dot" style="background:${o.c}"></span>${esc(o.n)}</td><td class="r">${popNum(pool[o.id])}</td><td class="r">${popNum(dem[o.id])}</td><td class="r">${pct(dem[o.id] / Math.max(1, pool[o.id]))}</td><td class="r">${fmtWage(wg[o.id] / Math.max(1, ws[o.id]))}</td></tr>`).join('')}</table>
    <p class="small dim">업종 성격마다 직종 구성이 다릅니다 — 경공업은 단순 노무 72%, 중화학은 숙련 기능 32%, 첨단 산업은 전문·기술 30%, 서비스는 사무·판매 55%(근사). 대도시 주엔 전문·기술과 사무 인력이, 농촌 주엔 단순 노무 인력이 많습니다.</p></div>
  <div class="card"><h3>우리 회사 고용 <span class="dim small">${popNum(pt)}명</span></h3>
    ${pt > 0 ? `<div class="strata">${OCC.map(o => `<i style="width:${(po[o.id] / pt * 100).toFixed(2)}%;background:${o.c}" title="${esc(o.n)} ${popNum(po[o.id])}"></i>`).join('')}</div>
    <div class="strata-leg small">${OCC.map(o => `<span><b style="background:${o.c}"></b>${esc(o.n)} <em>${popNum(po[o.id])}</em></span>`).join('')}</div>` : '<p class="dim">아직 고용한 사람이 없습니다.</p>'}
    <p class="small dim">한 달 새 고용이 8% 넘게(1,500명 이상) 줄면 감원으로 보아 여론과 노사 관계가 떨어집니다. 실업률이 전국의 1.3배를 넘는 주에서 크게 채용하면 정부 관계가 좋아집니다.</p></div>
  <div class="card"><h3>주 살펴보기</h3>
    <div class="cols2"><div><h4>실업률 높은 주</h4><table class="tbl">${hiU.map(x => `<tr class="click" data-a="zone" data-v="${x.z}"><td>${esc(zoneName(x.z))}</td><td class="r bad">${pct(x.u, 1)}</td><td class="r small ${x.m < 1 ? 'bad' : 'good'}">${x.m >= 1 ? '+' : ''}${((x.m - 1) * 100).toFixed(1)}%</td></tr>`).join('')}</table></div>
    <div><h4>일손 모자란 주</h4>${short.length ? `<table class="tbl">${short.map(x => `<tr class="click" data-a="zone" data-v="${x.z}"><td>${esc(zoneName(x.z))}</td><td class="small">${esc(occN(x.fk))}</td><td class="r warn">${pct(x.f)}</td></tr>`).join('')}</table>` : '<p class="dim small">없음</p>'}</div></div>
    <p class="small dim">지도의 "실업" 보기로 주별 실업률을 볼 수 있습니다. 주을 누르면 직종별 일손과 임금이 나옵니다.</p></div>`;
  const H = S.popH || [];
  UI.charts.pu = cv => drawLine(cv, [{d: H.map(x => x.u * 100), c: getVar('--bad')}], {zero: true, fmt: v => v.toFixed(1) + '%', x0: H.length ? START_YEAR + Math.floor(H[0].t / 12) : '', x1: START_YEAR + Math.floor(S.t / 12)});
  return h;
}
