'use strict';
/* 한강의 기적 — 무역: 수출 시장 권역, FTA·통상 장벽, 무역 수지, 해외 영업망
   - 수출 수요(상품별 키프레임)를 7개 시장으로 나눈다. 시장 비중은 한국무역협회 지역별 수출 비중의 대략적인 흐름(근사).
   - FTA가 발효되면 그 시장 수요가 3년에 걸쳐 늘고(관세 철폐), 수입도 늘어 국내 가격 경쟁이 세진다.
     날짜는 tools/hangang_treaties.tsv(UNCTAD)의 발효일.
   - 통상 장벽(섬유 쿼터·반덤핑·수입 규제·관세)은 그 시장·상품 수요를 깎는다.
   - 플레이어는 시장마다 해외 영업망(지사 1~3단계)을 열어 그 시장으로 가는 우리 수출품 값을 올린다. */
const MKTS = {
  us: {n: '미국', sh: [[1960, 0.35], [1970, 0.47], [1980, 0.26], [1990, 0.3], [2000, 0.22], [2010, 0.11], [2020, 0.15], [2024, 0.19], [2026, 0.18]], open: 1962},
  jp: {n: '일본', sh: [[1960, 0.26], [1970, 0.28], [1980, 0.17], [1990, 0.19], [2000, 0.12], [2010, 0.06], [2020, 0.05], [2026, 0.045]], open: 1965.5},
  cn: {n: '중국·홍콩', sh: [[1960, 0.03], [1980, 0.05], [1990, 0.06], [1992, 0.08], [2000, 0.17], [2010, 0.3], [2018, 0.34], [2020, 0.31], [2024, 0.24], [2026, 0.23]], open: 1992.6},
  eu: {n: '유럽', sh: [[1960, 0.1], [1970, 0.08], [1980, 0.16], [1990, 0.14], [2000, 0.14], [2010, 0.11], [2020, 0.1], [2026, 0.1]], open: 1964},
  asean: {n: '동남아', sh: [[1960, 0.1], [1970, 0.06], [1980, 0.08], [1990, 0.08], [2000, 0.11], [2010, 0.11], [2020, 0.17], [2026, 0.17]], open: 1968},
  me: {n: '중동', sh: [[1960, 0.02], [1970, 0.02], [1975, 0.08], [1980, 0.12], [1990, 0.04], [2000, 0.04], [2010, 0.05], [2020, 0.03], [2026, 0.04]], open: 1974},
  etc: {n: '중남미·기타', sh: [[1960, 0.14], [1970, 0.09], [1980, 0.16], [1990, 0.19], [2000, 0.2], [2010, 0.26], [2020, 0.19], [2026, 0.23]], open: 1975}
};
const MKT_IDS = Object.keys(MKTS);
// FTA(발효일, 시장, 그 시장 안에서 차지하는 비중 — 시장 일부 나라만 맺은 경우)
const FTAS = [
  {n: '한·칠레 FTA', eff: 2004.25, m: 'etc', w: 0.08}, {n: '한·싱가포르 FTA', eff: 2006.17, m: 'asean', w: 0.2}, {n: '한·EFTA FTA', eff: 2006.67, m: 'eu', w: 0.06},
  {n: '한·아세안 FTA', eff: 2007.42, m: 'asean', w: 0.8}, {n: '한·인도 CEPA', eff: 2010.0, m: 'etc', w: 0.15}, {n: '한·EU FTA', eff: 2011.5, m: 'eu', w: 0.85},
  {n: '한·페루 FTA', eff: 2011.58, m: 'etc', w: 0.03}, {n: '한·미 FTA', eff: 2012.2, m: 'us', w: 1}, {n: '한·튀르키예 FTA', eff: 2013.42, m: 'etc', w: 0.05},
  {n: '한·호주 FTA', eff: 2014.95, m: 'etc', w: 0.08}, {n: '한·캐나다 FTA', eff: 2015.0, m: 'etc', w: 0.07}, {n: '한·중 FTA', eff: 2015.97, m: 'cn', w: 0.85},
  {n: '한·베트남 FTA', eff: 2015.97, m: 'asean', w: 0.3}, {n: '한·뉴질랜드 FTA', eff: 2015.97, m: 'etc', w: 0.02}, {n: '한·콜롬비아 FTA', eff: 2016.55, m: 'etc', w: 0.02},
  {n: '한·중미 FTA', eff: 2019.75, m: 'etc', w: 0.03}, {n: '한·영 FTA', eff: 2021.0, m: 'eu', w: 0.12}, {n: 'RCEP(일본 포함)', eff: 2022.0, m: 'jp', w: 1},
  {n: '한·이스라엘 FTA', eff: 2022.92, m: 'me', w: 0.1}, {n: '한·캄보디아 FTA', eff: 2022.92, m: 'asean', w: 0.05}, {n: '한·인도네시아 CEPA', eff: 2023.0, m: 'asean', w: 0.15},
  {n: '한·UAE CEPA', eff: 2026.33, m: 'me', w: 0.3}
];
// 통상 장벽: 시장·상품별 수출 수요 변화(음수 = 감소)
const BARRIERS = [
  {n: '다자간 섬유 협정(MFA) 쿼터', from: 1974, to: 2005, m: ['us', 'eu'], g: {apparel: -0.15, fiber: -0.1}, d: '미국·유럽이 섬유·의류 수입량을 나라별로 묶었다(2005년 폐지).'},
  {n: '미국 컬러 TV 반덤핑', from: 1984, to: 1991, m: ['us'], g: {electronics: -0.12}, d: '미국이 한국산 컬러 TV에 반덤핑 관세를 매겼다.'},
  {n: '미국 슈퍼 301조', from: 1989, to: 1992, m: ['us'], g: {'*': -0.04}, d: '미국이 불공정 무역국 지정을 압박하며 시장 개방을 요구했다.'},
  {n: '미국 D램 반덤핑', from: 1993, to: 2000, m: ['us'], g: {chips: -0.06}, d: '미국이 한국산 D램에 반덤핑 관세를 매겼다.'},
  {n: '중국 마늘 분쟁 보복', from: 2000.5, to: 2001, m: ['cn'], g: {petrochem: -0.1, phones: -0.1}, d: '한국의 중국산 마늘 관세에 중국이 휴대폰·폴리에틸렌 수입을 막았다.'},
  {n: '미국 철강 232조 쿼터', from: 2018.25, to: 2027, m: ['us'], g: {steel: -0.3}, d: '한국산 철강의 대미 수출이 2015~17년 평균의 70%로 묶였다.'},
  {n: '미국 세이프가드(세탁기·태양광)', from: 2018.1, to: 2023.1, m: ['us'], g: {electronics: -0.1}, d: '미국이 수입 세탁기에 긴급 관세를 매겼다.'},
  {n: '일본 수출 규제', from: 2019.5, to: 2023.3, m: ['jp'], g: {'*': -0.03}, d: '일본이 반도체 소재 수출을 규제하고 화이트리스트에서 한국을 뺐다.'},
  {n: '중국 한한령', from: 2017.17, to: 2021, m: ['cn'], g: {content: -0.4, tourism: -0.3, food: -0.08, retail: -0.15}, d: '사드 배치 보복으로 한국 콘텐츠·관광·유통을 막았다.'},
  {n: '미국 상호 관세', from: 2025.3, to: 2027, m: ['us'], g: {'*': -0.06, cars: -0.08, steel: -0.15}, d: '미국이 수입품 전반에 관세를 매겼다(2025년 7월 협상으로 15%).'}
];
function mktShares(yf) { // 정규화한 시장 비중
  const o = {}; let s = 0; MKT_IDS.forEach(m => { o[m] = kf(MKTS[m].sh, yf); s += o[m]; }); MKT_IDS.forEach(m => { o[m] /= s; }); return o;
}
function ftaPhase(F, yf) { return clamp((yf - F.eff) / 3, 0, 1); } // 3년에 걸쳐 관세 철폐
function ftaBonus(m, yf) { let b = 0; FTAS.forEach(F => { if (F.m === m && yf >= F.eff) b += 0.07 * F.w * ftaPhase(F, yf); }); return b; }
function barrierOf(m, g, yf) { let b = 0; BARRIERS.forEach(B => { if (yf >= B.from && yf < B.to && B.m.includes(m)) b += (B.g[g] != null ? B.g[g] : 0) + (B.g['*'] || 0); }); return b; }
// 상품 g의 수출 수요 배율: 시장 비중 × (1 + FTA + 장벽)
function tradeMul(S, g) {
  const yf = yearF(S), sh = S._msh || (S._msh = mktShares(yf));
  let v = 0; MKT_IDS.forEach(m => { v += sh[m] * Math.max(0.2, 1 + ftaBonus(m, yf) + barrierOf(m, g, yf)); });
  return v;
}
// FTA가 늘린 수입(국내 가격 경쟁)
function importOpen(S) { const yf = yearF(S), sh = S._msh || mktShares(yf); let v = 0; MKT_IDS.forEach(m => { v += sh[m] * ftaBonus(m, yf); }); return v * 0.8; }

/* 해외 영업망 */
const NET_MAX = 3;
function netOpen(S, m) { return yearF(S) >= MKTS[m].open; }
function netCost(S, P, m) { const lv = (P.net || {})[m] || 0; return Math.max(30, ((P.f && P.f.rev) || 0) * 0.6) * (lv + 1); }
function netBlock(S, P, m) {
  if (!netOpen(S, m)) return `${Math.floor(MKTS[m].open)}년부터(${m === 'cn' ? '1992년 한중 수교' : m === 'jp' ? '1965년 한일 국교 정상화' : '진출 가능 시기'})`;
  if (((P.net || {})[m] || 0) >= NET_MAX) return '최고 단계';
  if (P.cash < netCost(S, P, m)) return '현금이 모자랍니다';
  return null;
}
function openNet(S, P, m) { if (netBlock(S, P, m)) return false; P.cash -= netCost(S, P, m); P.net = P.net || {}; P.net[m] = (P.net[m] || 0) + 1; logMsg(S, 'biz', `${MKTS[m].n} 영업망 ${P.net[m]}단계를 열었습니다.`, 1); return true; }
// 우리 수출품 가격 보너스: Σ 시장 비중 × 4% × 단계
function netPriceBonus(S, C) { if (!C.net) return 0; const sh = S._msh || mktShares(yearF(S)); let v = 0; for (const m in C.net) v += (sh[m] || 0) * 0.04 * C.net[m]; return v; }
function netUpkeep(C) { let n = 0; for (const m in (C.net || {})) n += C.net[m]; return n * 0.002; } // 매출 대비

// 실제 수입 ÷ 수출 비율(근사, 통관 기준) — 게임에 없는 소비재·기계·식량 수입을 추정하는 데 쓴다
const IMP_RATIO = [[1960, 7], [1962, 7.2], [1965, 2.6], [1970, 2], [1975, 1.4], [1980, 1.27], [1985, 1], [1987, 0.88], [1990, 1.07], [1996, 1.13], [1998, 0.7],
  [2000, 0.93], [2005, 0.92], [2008, 1.03], [2010, 0.91], [2015, 0.83], [2020, 0.92], [2022, 1.07], [2023, 1.02], [2024, 0.93], [2026, 0.92]];
/* 달마다: 무역 수지 기록 */
function tradeMonth(S) {
  S._msh = mktShares(yearF(S));
  let x = 0, mm = 0;
  GOODS.forEach(G => { const M = S.mkt[G.id]; if (!M) return; x += (M.x || 0) * M.p; mm += (G.importOnly ? (M.int || 0) : (M.m || 0)) * M.p; });
  S.nat.exp = x; S.nat.impM = mm;
  const tot = x * kf(IMP_RATIO, yearF(S));
  S.nat.impO = Math.max(0, tot - mm); S.nat.imp = Math.max(tot, mm);
  if (S.t % 3 === 0) { (S.tradeH = S.tradeH || []).push({t: S.t, x: Math.round(x), m: Math.round(S.nat.imp)}); if (S.tradeH.length > 300) S.tradeH.shift(); }
}

/* 화면: 무역 탭 */
function ourExports(S, C) { let v = 0; S.bld.forEach(b => { if (b.o === C.id && b.lv > 0 && !isOv(b.r)) v += (b.rev || 0) * exportShare(S, BT[b.t].g); }); return v; }
function tabTrade() {
  const S = Game.S, P = S.cos.p, N = S.nat, yf = yearF(S), sh = S._msh || mktShares(yf);
  const bal = (N.exp || 0) - (N.imp || 0), ours = ourExports(S, P);
  let h = `<div class="card"><h3>무역 <span class="dim small">${dateStr(S.t)} · 금액은 2020년 원화 실질</span></h3>
    <div class="kpis">
      <div><em>수출/월</em><b>${money(N.exp || 0)}</b><span class="small dim">연 ${money((N.exp || 0) * 12)}</span></div>
      <div><em>수입/월</em><b>${money(N.imp || 0)}</b><span class="small dim">원자재·부족분 ${money(N.impM || 0)}</span></div>
      <div><em>무역 수지/월</em><b class="${bal >= 0 ? 'good' : 'bad'}">${bal >= 0 ? '+' : ''}${money(bal)}</b><span class="small dim">${bal >= 0 ? '흑자' : '적자'}</span></div>
      <div><em>우리 그룹 수출/월</em><b>${money(ours)}</b><span class="small dim">전체의 ${pct(ours / Math.max(1, N.exp || 1), 1)}</span></div>
      <div><em>실질 환율 지수</em><b>${(N.rx || 1).toFixed(2)}</b><span class="small dim">높을수록 수출 유리</span></div>
      <div><em>영업망 가격 효과</em><b>+${pct(netPriceBonus(S, P), 1)}</b><span class="small dim">수출품에 적용</span></div>
    </div>
    <canvas class="chart" data-ch="tr"></canvas><div class="legend"><span><i class="sw" style="background:var(--info)"></i>수출</span><span><i class="sw" style="background:var(--warn)"></i>수입</span></div>
    <p class="small dim">수입에는 게임에 없는 소비재·기계·식량 수입을 실제 수입÷수출 비율로 추정해 더했습니다(근사).</p></div>
  <div class="card"><h3>수출 시장과 영업망</h3><table class="tbl"><tr><th>시장</th><th class="r">비중</th><th class="r">FTA</th><th class="r">장벽</th><th class="r">영업망</th><th></th></tr>
    ${MKT_IDS.map(m => { const lv = (P.net || {})[m] || 0, blk = netBlock(S, P, m), fb = ftaBonus(m, yf), br = barrierOf(m, '*', yf);
      return `<tr><td>${MKTS[m].n}</td><td class="r">${pct(sh[m])}</td><td class="r ${fb > 0 ? 'good' : 'dim'}">${fb > 0 ? '+' + pct(fb, 1) : '-'}</td><td class="r ${br < 0 ? 'bad' : 'dim'}">${br < 0 ? pct(br) : '-'}</td>
        <td class="r">${lv ? lv + '단계' : '-'}</td><td class="r"><button class="btn xs ${lv ? 'ghost' : ''}" data-a="net" data-v="${m}" ${blk ? `disabled title="${esc(blk)}"` : ''}>${lv >= NET_MAX ? '최고' : (lv ? '확장 ' : '개설 ') + money(netCost(S, P, m))}</button></td></tr>`; }).join('')}</table>
    <p class="small dim">영업망 1단계마다 그 시장 비중 × 4%만큼 우리 수출품 값이 오릅니다. 유지비는 단계마다 매출의 0.2%/월. 장벽 칸은 모든 상품에 걸린 것만 보입니다(상품별 장벽은 아래).</p></div>
  <div class="card"><h3>자유 무역 협정 <span class="dim small">발효일 기준(UNCTAD)</span></h3><table class="tbl small">
    ${FTAS.map(F => `<tr class="${yf >= F.eff ? '' : 'dead'}"><td>${esc(F.n)}</td><td>${MKTS[F.m].n}</td><td class="r">${Math.floor(F.eff)}.${String(Math.round((F.eff % 1) * 12) + 1).padStart(2, '0')}</td><td class="r">${yf >= F.eff ? (ftaPhase(F, yf) < 1 ? '관세 인하 ' + pct(ftaPhase(F, yf)) : '발효') : '예정'}</td></tr>`).join('')}</table>
    <p class="small dim">FTA가 발효되면 3년에 걸쳐 그 시장 수요가 최대 7%(협정이 다루는 나라 비중만큼) 늘고, 수입품도 늘어 국내 가격 경쟁이 세집니다.</p></div>
  <div class="card"><h3>통상 장벽</h3><table class="tbl small">${BARRIERS.filter(B => yf >= B.from - 1).map(B => `<tr class="${yf >= B.from && yf < B.to ? '' : 'dead'}"><td><b>${esc(B.n)}</b><br><span class="dim">${esc(B.d)}</span></td><td class="nowrap">${B.m.map(m => MKTS[m].n).join('·')}</td><td class="small">${Object.keys(B.g).map(g => (g === '*' ? '전 품목' : GD[g].n) + ' ' + pct(B.g[g])).join(', ')}</td><td class="r nowrap">${Math.floor(B.from)}~${B.to > 2026 ? '' : Math.floor(B.to)}</td></tr>`).join('') || '<tr><td class="dim">아직 없음</td></tr>'}</table></div>`;
  const H = S.tradeH || [];
  UI.charts.tr = cv => drawLine(cv, [{d: H.map(x => x.x), c: getVar('--info')}, {d: H.map(x => x.m), c: getVar('--warn')}], {zero: true, x0: H.length ? START_YEAR + Math.floor(H[0].t / 12) : '', x1: START_YEAR + Math.floor(S.t / 12)});
  return h;
}
