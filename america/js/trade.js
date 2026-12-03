'use strict';
/* 자본의 대륙 — 무역: 수출 시장 권역, 통상 협정·통상 장벽, 무역 수지, 해외 영업망
   - 수출 수요(상품별 키프레임)를 9개 시장으로 나눈다. 시장 비중은 미국 상무부·센서스국 역사 통계의 지역별 수출 비중 흐름(근사).
   - 통상 협정(호혜 조약·GATT·WTO·FTA)이 발효되면 그 시장 수요가 3년에 걸쳐 늘고(관세 인하), 수입도 늘어 국내 가격 경쟁이 세진다.
   - 통상 장벽(전쟁 봉쇄·보복 관세·금수·비관세 장벽)은 그 시장·상품 수요를 깎는다.
   - 플레이어는 시장마다 해외 영업망(지사 1~3단계)을 열어 그 시장으로 가는 우리 수출품 값을 올린다. */
const MKTS = {
  uk: {n: '영국', sh: [[1836, 0.45], [1860, 0.5], [1880, 0.52], [1900, 0.38], [1913, 0.24], [1920, 0.2], [1938, 0.17], [1950, 0.05], [1960, 0.05], [1980, 0.06], [2000, 0.05], [2020, 0.04], [2026, 0.04]], open: 1836},
  eu: {n: '유럽 대륙', sh: [[1836, 0.3], [1860, 0.27], [1880, 0.3], [1900, 0.36], [1913, 0.36], [1920, 0.32], [1938, 0.24], [1950, 0.2], [1960, 0.2], [1980, 0.2], [2000, 0.17], [2020, 0.16], [2026, 0.16]], open: 1836},
  ca: {n: '캐나다', sh: [[1836, 0.05], [1860, 0.07], [1880, 0.04], [1900, 0.07], [1913, 0.15], [1920, 0.12], [1938, 0.15], [1950, 0.2], [1960, 0.18], [1980, 0.16], [2000, 0.23], [2020, 0.17], [2026, 0.17]], open: 1836},
  mx: {n: '멕시코', sh: [[1836, 0.03], [1880, 0.01], [1900, 0.02], [1920, 0.03], [1950, 0.05], [1960, 0.04], [1980, 0.07], [1995, 0.08], [2000, 0.14], [2020, 0.16], [2026, 0.16]], open: 1836},
  latam: {n: '중남미·카리브', sh: [[1836, 0.12], [1860, 0.08], [1880, 0.07], [1900, 0.07], [1913, 0.1], [1920, 0.15], [1938, 0.14], [1950, 0.2], [1960, 0.15], [1980, 0.11], [2000, 0.07], [2020, 0.08], [2026, 0.08]], open: 1836},
  jp: {n: '일본', sh: [[1836, 0], [1858, 0], [1880, 0.005], [1900, 0.02], [1913, 0.02], [1920, 0.05], [1938, 0.08], [1941, 0.01], [1950, 0.04], [1960, 0.07], [1980, 0.09], [1990, 0.12], [2000, 0.08], [2020, 0.04], [2026, 0.04]], open: 1859.5, closed: [[1941.9, 1947.6]], why: '1854년 가나가와 조약·1858년 통상 조약 뒤'},
  cn: {n: '중국·홍콩', sh: [[1836, 0.02], [1900, 0.01], [1920, 0.02], [1938, 0.01], [1950, 0.003], [1972, 0.002], [1980, 0.03], [1990, 0.02], [2000, 0.04], [2010, 0.09], [2018, 0.08], [2020, 0.09], [2024, 0.06], [2026, 0.05]], open: 1844.5, closed: [[1950.9, 1971.5]], why: '1844년 왕샤 조약 뒤'},
  asia: {n: '기타 아시아·오세아니아', sh: [[1836, 0.03], [1900, 0.03], [1920, 0.06], [1938, 0.08], [1950, 0.1], [1960, 0.1], [1980, 0.12], [2000, 0.14], [2020, 0.16], [2026, 0.18]], open: 1836},
  me: {n: '중동·아프리카', sh: [[1836, 0.01], [1900, 0.02], [1950, 0.05], [1975, 0.08], [1980, 0.09], [1990, 0.05], [2000, 0.04], [2020, 0.04], [2026, 0.04]], open: 1836}
};
const MKT_IDS = Object.keys(MKTS);
// 통상 협정(발효일, 시장(하나 또는 여럿), 그 시장 안에서 차지하는 비중, end 끝난 해)
const FTAS = [
  {n: '미·영령 북아메리카 호혜 조약', eff: 1855.2, end: 1866.2, m: 'ca', w: 0.8},
  {n: '호혜 통상 협정법(양자 관세 인하)', eff: 1934.5, m: ['uk', 'eu', 'ca', 'latam'], w: 0.3},
  {n: 'GATT(관세와 무역에 관한 일반 협정)', eff: 1948.0, m: ['uk', 'eu', 'ca', 'latam', 'asia'], w: 0.5},
  {n: '미·캐나다 자동차 협정', eff: 1965.05, m: 'ca', w: 0.3},
  {n: '미·이스라엘 FTA', eff: 1985.67, m: 'me', w: 0.1},
  {n: '미·캐나다 FTA', eff: 1989.0, m: 'ca', w: 1},
  {n: '북미 자유 무역 협정(NAFTA)', eff: 1994.0, m: 'mx', w: 1},
  {n: '세계 무역 기구(WTO) 출범', eff: 1995.0, m: ['uk', 'eu', 'jp', 'asia', 'latam', 'me'], w: 0.3},
  {n: '미·요르단 FTA', eff: 2001.96, m: 'me', w: 0.02},
  {n: '중국 WTO 가입', eff: 2001.95, m: 'cn', w: 0.5},
  {n: '미·칠레 FTA', eff: 2004.0, m: 'latam', w: 0.08}, {n: '미·싱가포르 FTA', eff: 2004.0, m: 'asia', w: 0.1},
  {n: '미·호주 FTA', eff: 2005.0, m: 'asia', w: 0.12}, {n: '미·모로코 FTA', eff: 2006.0, m: 'me', w: 0.02},
  {n: '도미니카·중미 FTA(CAFTA-DR)', eff: 2006.17, m: 'latam', w: 0.12}, {n: '미·바레인 FTA', eff: 2006.58, m: 'me', w: 0.01},
  {n: '미·오만 FTA', eff: 2009.0, m: 'me', w: 0.01}, {n: '미·페루 FTA', eff: 2009.08, m: 'latam', w: 0.04},
  {n: '한·미 FTA', eff: 2012.2, m: 'asia', w: 0.15}, {n: '미·콜롬비아 FTA', eff: 2012.37, m: 'latam', w: 0.06}, {n: '미·파나마 FTA', eff: 2012.83, m: 'latam', w: 0.03},
  {n: '미·일 무역 협정', eff: 2020.0, m: 'jp', w: 0.3}
];
const ftaMk = F => Array.isArray(F.m) ? F.m : [F.m];
// 통상 장벽: 시장·상품별 수출 수요 변화(음수 = 감소)
const BARRIERS = [
  {n: '남북 전쟁 해상 봉쇄', from: 1861.3, to: 1865.4, m: ['uk', 'eu'], g: {cotton: -0.8, grain: 0.1}, d: '북군의 남부 항구 봉쇄로 목화 수출이 끊겼다(유럽은 이집트·인도 목화로 돌아섰다).'},
  {n: '독일 보호 관세', from: 1879.5, to: 1914, m: ['eu'], g: {grain: -0.12, '*': -0.02}, d: '독일이 미국산 곡물·고기에 관세를 매겼다(1879).'},
  {n: '프랑스 멜린 관세', from: 1892, to: 1914, m: ['eu'], g: {grain: -0.08}, d: '프랑스가 농산물 관세를 올렸다(1892).'},
  {n: '대공황 보복 관세', from: 1930.5, to: 1936, m: ['ca', 'eu', 'uk', 'latam'], g: {'*': -0.08}, d: '스무트·홀리 관세에 맞서 캐나다·유럽 나라들이 미국 상품에 관세를 매겼다.'},
  {n: '영연방 특혜 관세', from: 1932.6, to: 1948, m: ['uk', 'ca'], g: {'*': -0.05}, d: '오타와 회의(1932)에서 영연방끼리 관세를 낮추고 미국 상품에는 그대로 두었다.'},
  {n: '대중국 금수', from: 1950.95, to: 1971.5, m: ['cn'], g: {'*': -1}, d: '한국 전쟁 뒤 중국과의 무역을 전면 금지했다(1971년 해제).'},
  {n: '치킨 전쟁', from: 1962.6, to: 1972, m: ['eu'], g: {food: -0.08}, d: '유럽 경제 공동체가 미국산 닭고기에 관세를 매기고, 미국은 경트럭 관세로 맞섰다.'},
  {n: '쿠바 금수', from: 1962.1, to: 2027, m: ['latam'], g: {'*': -0.06}, d: '1958년 수출의 3% 남짓을 차지하던 쿠바 시장이 닫혔다.'},
  {n: '일본 시장 비관세 장벽', from: 1970, to: 1996, m: ['jp'], g: {'*': -0.06, cars: -0.1, chips: -0.1}, d: '유통 구조·표준·정부 조달이 외국 상품을 막는다는 마찰(미·일 반도체 협정 1986).'},
  {n: '대소 곡물 금수', from: 1980.0, to: 1981.3, m: ['eu'], g: {grain: -0.15}, d: '소련의 아프가니스탄 침공에 맞서 곡물 수출을 막았다.'},
  {n: '유럽 호르몬 소고기 금지', from: 1989.0, to: 2027, m: ['eu'], g: {food: -0.04}, d: '유럽 연합이 성장 호르몬을 쓴 소고기 수입을 금지했다.'},
  {n: '미·중 무역 전쟁 보복 관세', from: 2018.5, to: 2020.1, m: ['cn'], g: {'*': -0.2, grain: -0.35}, d: '미국의 301조 관세에 중국이 대두·자동차 등 미국산에 보복 관세를 매겼다.'},
  {n: '미·중 1단계 합의 뒤 잔존 관세', from: 2020.1, to: 2025.2, m: ['cn'], g: {'*': -0.1}, d: '1단계 무역 합의(2020.1) 뒤에도 보복 관세 상당 부분이 남았다.'},
  {n: '철강 관세 보복', from: 2018.5, to: 2019.4, m: ['ca', 'mx'], g: {'*': -0.03, food: -0.05}, d: '232조 철강·알루미늄 관세에 캐나다·멕시코가 보복 관세로 맞섰다(2019년 5월 해제).'},
  {n: '유럽 연합 보복 관세', from: 2018.5, to: 2021.9, m: ['eu'], g: {'*': -0.02, food: -0.05}, d: '유럽 연합이 위스키·청바지·오토바이 등에 보복 관세를 매겼다.'},
  {n: '항공기 보조금 분쟁 관세', from: 2020.87, to: 2021.2, m: ['eu'], g: {planes: -0.1}, d: '항공기 보조금 분쟁으로 유럽 연합이 미국산 항공기에 관세를 매겼다(2021년 유예).'},
  {n: '2025년 관세 보복', from: 2025.2, to: 2027, m: ['cn'], g: {'*': -0.2, grain: -0.3}, d: '미국의 고율 관세에 중국이 보복 관세와 희토류 수출 통제로 맞섰다.'},
  {n: '캐나다 보복 관세', from: 2025.2, to: 2025.7, m: ['ca'], g: {'*': -0.06}, d: '캐나다가 미국산 상품에 보복 관세를 매겼다가 상당 부분을 거둬들였다.'}
];
function mktClosed(m, yf) { return (MKTS[m].closed || []).some(([a, b]) => yf >= a && yf < b); }
function mktShares(yf) { // 정규화한 시장 비중
  const o = {}; let s = 0; MKT_IDS.forEach(m => { o[m] = kf(MKTS[m].sh, yf); s += o[m]; }); MKT_IDS.forEach(m => { o[m] /= s; }); return o;
}
function ftaPhase(F, yf) { return clamp((yf - F.eff) / 3, 0, 1); } // 3년에 걸쳐 관세 철폐
function ftaBonus(m, yf) { let b = 0; FTAS.forEach(F => { if (ftaMk(F).includes(m) && yf >= F.eff && yf < (F.end || 9999)) b += 0.07 * F.w * ftaPhase(F, yf); }); return b; }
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
function netOpen(S, m) { const yf = yearF(S); return yf >= MKTS[m].open && !mktClosed(m, yf); }
function netCost(S, P, m) { const lv = (P.net || {})[m] || 0; return Math.max(30, ((P.f && P.f.rev) || 0) * 0.6) * (lv + 1); }
function netBlock(S, P, m) {
  if (!netOpen(S, m)) return mktClosed(m, yearF(S)) ? '전쟁·금수로 닫혀 있습니다' : `${Math.floor(MKTS[m].open)}년부터(${MKTS[m].why || '진출 가능 시기'})`;
  if (((P.net || {})[m] || 0) >= NET_MAX) return '최고 단계';
  if (P.cash < netCost(S, P, m)) return '현금이 모자랍니다';
  return null;
}
function openNet(S, P, m) { if (netBlock(S, P, m)) return false; P.cash -= netCost(S, P, m); P.net = P.net || {}; P.net[m] = (P.net[m] || 0) + 1; logMsg(S, 'biz', `${MKTS[m].n} 영업망 ${P.net[m]}단계를 열었습니다.`, 1); return true; }
// 우리 수출품 가격 보너스: Σ 시장 비중 × 4% × 단계
function netPriceBonus(S, C) { if (!C.net) return 0; const sh = S._msh || mktShares(yearF(S)); let v = 0; for (const m in C.net) v += (sh[m] || 0) * 0.04 * C.net[m]; return v; }
function netUpkeep(C) { let n = 0; for (const m in (C.net || {})) n += C.net[m]; return n * 0.002; } // 매출 대비

// 실제 상품 수입 ÷ 수출 비율(근사, 센서스국 역사 통계) — 게임에 없는 소비재·기계·식량 수입을 추정하는 데 쓴다
const IMP_RATIO = [[1836, 1.6], [1840, 0.8], [1850, 1.2], [1857, 1.1], [1860, 1.05], [1865, 1.4], [1870, 1.1], [1876, 0.85], [1880, 0.8], [1890, 0.9], [1900, 0.6], [1913, 0.73],
  [1916, 0.45], [1920, 0.65], [1929, 0.85], [1933, 0.88], [1938, 0.6], [1944, 0.27], [1947, 0.35], [1950, 0.9], [1960, 0.75], [1970, 0.93], [1975, 0.92], [1980, 1.1],
  [1984, 1.47], [1987, 1.6], [1990, 1.27], [1995, 1.27], [2000, 1.57], [2006, 1.8], [2009, 1.47], [2015, 1.48], [2020, 1.65], [2022, 1.6], [2024, 1.6], [2026, 1.6]];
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
  let h = `<div class="card"><h3>무역 <span class="dim small">${dateStr(S.t)} · 금액은 2020년 달러 실질</span></h3>
    <div class="kpis">
      <div><em>수출/월</em><b>${money(N.exp || 0)}</b><span class="small dim">연 ${money((N.exp || 0) * 12)}</span></div>
      <div><em>수입/월</em><b>${money(N.imp || 0)}</b><span class="small dim">원자재·부족분 ${money(N.impM || 0)}</span></div>
      <div><em>무역 수지/월</em><b class="${bal >= 0 ? 'good' : 'bad'}">${bal >= 0 ? '+' : ''}${money(bal)}</b><span class="small dim">${bal >= 0 ? '흑자' : '적자'}</span></div>
      <div><em>우리 회사 수출/월</em><b>${money(ours)}</b><span class="small dim">전체의 ${pct(ours / Math.max(1, N.exp || 1), 1)}</span></div>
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
  <div class="card"><h3>통상 협정 <span class="dim small">발효일 기준(근사)</span></h3><table class="tbl small">
    ${FTAS.map(F => `<tr class="${yf >= F.eff && yf < (F.end || 9999) ? '' : 'dead'}"><td>${esc(F.n)}</td><td>${ftaMk(F).map(m => MKTS[m].n).join('·')}</td><td class="r">${Math.floor(F.eff)}.${String(Math.round((F.eff % 1) * 12) + 1).padStart(2, '0')}</td><td class="r">${F.end && yf >= F.end ? Math.floor(F.end) + '년 종료' : yf >= F.eff ? (ftaPhase(F, yf) < 1 ? '관세 인하 ' + pct(ftaPhase(F, yf)) : '발효') : '예정'}</td></tr>`).join('')}</table>
    <p class="small dim">통상 협정이 발효되면 3년에 걸쳐 그 시장 수요가 최대 7%(협정이 다루는 나라 비중만큼) 늘고, 수입품도 늘어 국내 가격 경쟁이 세집니다.</p></div>
  <div class="card"><h3>통상 장벽</h3><table class="tbl small">${BARRIERS.filter(B => yf >= B.from - 1).map(B => `<tr class="${yf >= B.from && yf < B.to ? '' : 'dead'}"><td><b>${esc(B.n)}</b><br><span class="dim">${esc(B.d)}</span></td><td class="nowrap">${B.m.map(m => MKTS[m].n).join('·')}</td><td class="small">${Object.keys(B.g).map(g => (g === '*' ? '전 품목' : GD[g].n) + ' ' + pct(B.g[g])).join(', ')}</td><td class="r nowrap">${Math.floor(B.from)}~${B.to > 2026 ? '' : Math.floor(B.to)}</td></tr>`).join('') || '<tr><td class="dim">아직 없음</td></tr>'}</table></div>`;
  const H = S.tradeH || [];
  UI.charts.tr = cv => drawLine(cv, [{d: H.map(x => x.x), c: getVar('--info')}, {d: H.map(x => x.m), c: getVar('--warn')}], {zero: true, x0: H.length ? START_YEAR + Math.floor(H[0].t / 12) : '', x1: START_YEAR + Math.floor(S.t / 12)});
  return h;
}
