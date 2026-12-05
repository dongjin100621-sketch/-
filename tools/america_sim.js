/* 자본의 대륙 — 화면 없는 시험. 플레이어 회사도 인공지능처럼 운영해 1836~2026년을 돌린다.
   node tools/america_sim.js [씨앗] [창업 업종 trade|textile|iron|food|rail|build|mining] [연도 간격]
   PERSON=1: 개인으로 시작해 투자·창업·공개 매수·합병·부동산을 굴리는 봇 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'america', 'js');
const files = ['mapdata.js', 'data.js', 'data2.js', 'techtree.js', 'sim.js', 'fin.js', 'trade.js', 'pop.js', 'events.js', 'biz.js', 'mgmt.js', 'content.js', 'history.js', 'regions.js', 'national.js', 'person.js'].filter(f => fs.existsSync(path.join(dir, f)));
const src = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n') + '\n;this.__save = saveStr; this.__api = {newGame, step, rankAll, aiMonth, fmtMoney, debtOf, equityOf, yearF, GD, BT, CT, AI_GROUPS, GOODS, regionName, estLevel, bestPM, bestRegion, resolveEvent: typeof resolveEvent === "function" ? resolveEvent : null, evView: typeof evView === "function" ? evView : null, foundCompany, buyStock, sellStock, tenderOffer, tenderBlock, controlledCos, mergeInto, mergeBlock, reBuy, reAvail, netWorth, richRank, listedCos, coVal, sellCompany, meBorrow, meRepay, UIDS, RE_KEYS, buyback, injectCap};';
const ctx = {console, Math, JSON, Date};
vm.createContext(ctx);
vm.runInContext(src, ctx, {filename: 'america'});
const A = ctx.__api;
const seed = +(process.argv[2] || 7), ct = process.argv[3] || 'trade', every = +(process.argv[4] || 5);
const PERSON = !!process.env.PERSON;
const S = A.newGame({seed, ct, name: '시험', mode: PERSON ? 'person' : 'company'});
let P = S.cos.p; P.ai = true; P.agg = +(process.env.AGG || 1.0);
function personBot() {
  const me = S.me, yf = A.yearF(S);
  P = S.cos.p;
  if (P.unfounded && yf >= 1838 && me.cash > 200) { if (A.foundCompany(S, {n: '시험', ct, cap: me.cash * 0.6})) { P = S.cos.p; P.ai = true; P.agg = 1; P.plan = []; P.ex = {coo: 1, cto: 0, cmo: 1, cfo: 1}; me.salLv = 1; } }
  if (S.t % 12 !== 6) return;
  if (me.debt > 0 && me.cash > me.debt * 1.2) A.meRepay ? A.meRepay(S, me.debt) : 0;
  const L = A.listedCos(S).filter(C => C.id !== 'p').sort((a, b) => A.coVal(S, b) - A.coVal(S, a));
  if (me.cash > 100 && L.length) { const spend = me.cash * 0.3; L.slice(0, 3).forEach(C => A.buyStock(S, C, spend / 3)); }
  if (me.cash > 50) { const u = A.UIDS[(S.t * 7) % A.UIDS.length]; const k = A.RE_KEYS[S.t % 3 + 1 > 2 ? 1 : S.t % 3]; if (A.reAvail(S, u, k)) A.reBuy(S, u, k, 1); }
  if (S.t % 60 === 6 && L.length) { const C = L[L.length - 1]; if (!A.tenderBlock(S, C, 0.35)) { const r = A.tenderOffer(S, C, 0.35); if (r.ok) console.log('  공개 매수 성공', C.n, yf.toFixed(1)); } }
  A.controlledCos(S).forEach(C => { if (!A.mergeBlock(S, C)) { A.mergeInto(S, C); console.log('  합병', C.n, yf.toFixed(1)); } });
  if (process.env.SELL && yf > 1900 && yf < 1901 && !P.unfounded) console.log('  매각', A.fmtMoney(A.sellCompany(S)));
}
// 플레이어 대역 봇: PLAN=1이면 시대별 유망 업종 계획을 따른다
P.plan = process.env.PLAN ? [[1845, 'railroad'], [1865, 'steel'], [1870, 'refinery'], [1880, 'telecom'], [1890, 'machinery'], [1908, 'auto'], [1930, 'aircraft'], [1950, 'electronics'], [1970, 'fab'], [1990, 'internet'], [2007, 'phone']] : [];
const t0 = Date.now();
let lastY = 0;
while (!S.over) {
  A.step(S);
  if (PERSON) personBot();
  // 사건은 첫 번째 선택지로
  let guard = 0;
  while (S.queue.length && guard++ < 50) {
    const q = S.queue[0];
    if (!A.resolveEvent) { S.queue.shift(); continue; }
    const v = A.evView(S, q);
    if (!v) { S.queue.shift(); continue; }
    let i = v.choices.findIndex(c => !c.dis);
    if (q.id === 'auction' || q.id === 'privatize') i = v.choices.length - 1;
    if (i < 0) i = v.choices.length - 1;
    A.resolveEvent(S, i);
    if (guard > 40) S.queue.shift();
  }
  const y = Math.floor(A.yearF(S));
  if (S.t % 12 === 0 && (y % every === 0 || y === 2026) && y !== lastY) {
    lastY = y;
    const ranks = A.rankAll(S);
    console.log(`\n== ${y}  GDP×${S.nat.gdp.toFixed(1)} 1인당×${S.nat.gdppc.toFixed(1)} 임금 ${Math.round(S.nat.wage * 1e5).toLocaleString()}달러/월 금리 ${S.nat.rate.toFixed(1)} 물가 ${S.nat.infl.toFixed(1)}`);
    ranks.slice(0, 9).forEach(c => {
      const lv = S.bld.filter(b => b.o === c.id).reduce((a, b) => a + b.lv, 0);
      const types = [...new Set(S.bld.filter(b => b.o === c.id && b.lv > 0).map(b => A.BT[b.t].aff))].join(',');
      console.log(`${String(c.rank).padStart(2)} ${c.n.slice(0, 10).padEnd(10)} 자산 ${A.fmtMoney(c.assets).padStart(7)} 매출/월 ${A.fmtMoney(c.f.rev).padStart(7)} 순익/월 ${A.fmtMoney(c.f.net).padStart(7)} 현금 ${A.fmtMoney(c.cash).padStart(7)} 부채 ${A.fmtMoney(A.debtOf(c)).padStart(7)} 번영 ${c.prosper.toFixed(0).padStart(3)} 단계 ${lv} [${types}]`);
    });
    const gs = A.GOODS.filter(g => !g.importOnly && !g.util).map(g => { const M = S.mkt[g.id]; return `${g.n.slice(0, 4)} ${(M.p / M.ref).toFixed(2)}(${M.s.toFixed(0)}/${(M.d + M.X).toFixed(0)})`; });
    console.log(gs.join(' | '));
    if (S.me) { const me = S.me; let bad = []; for (const k of ['cash', 'debt']) if (!isFinite(me[k])) bad.push(k); console.log(`개인 ${me.person.n} 순자산 ${A.fmtMoney(A.netWorth(S))} 현금 ${A.fmtMoney(me.cash)} 빚 ${A.fmtMoney(me.debt)} 주식 ${Object.keys(me.stk).length}종 부동산 ${me.re.length} 부호 ${A.richRank(S)}위 지수 ${me.idx.toFixed(0)} 회사 ${S.cos.p.unfounded ? '없음' : S.cos.p.n + ' 지분 ' + S.cos.p.family.toFixed(0) + '%'} ${bad.length ? 'NaN:' + bad : ''}`); }
  }
}
console.log('\n끝', S.over, (Date.now() - t0) + 'ms', '저장 크기', ctx.__save(S).length);
if (process.env.DIAG) {
  const rows = A.GOODS.map(g => { const M = S.mkt[g.id]; return [g.n, M.s * M.p, M.s, M.p / M.ref, M.fin, M.int, M.X || 0, M.bg, M.m]; }).sort((a, b) => b[1] - a[1]);
  let tot = 0; rows.forEach(r => { tot += r[1]; });
  console.log('모형 생산액 합계/월', A.fmtMoney(tot), 'GDP 대비 배', (tot * 12 / (S.nat.gdp * 33e4)).toFixed(2));
  rows.forEach(r => console.log(r[0].padEnd(8), A.fmtMoney(r[1]).padStart(7), '공급', r[2].toFixed(0).padStart(6), '가격', r[3].toFixed(2), '최종', r[4].toFixed(0).padStart(6), '중간', r[5].toFixed(0).padStart(6), '수출', r[6].toFixed(0).padStart(6), '기타', r[7].toFixed(0).padStart(6), '수입', r[8].toFixed(0).padStart(6)));
}
if (process.env.LOG) S.log.filter(l => /부도|해체|분리|민영화|인수/.test(l.m)).forEach(l => console.log(Math.floor(1836 + l.t / 12) + '.' + (l.t % 12 + 1), l.m));
if (process.env.LOG2) { const c = {}; S.log.forEach(l => { const k = l.m.split(/[:—(]/)[0].slice(0, 14); c[k] = (c[k] || 0) + 1; }); console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 25).map(x => x.join(' ')).join(' | ')); console.log('tenders', (S.tenders||[]).length, 'contracts', (S.contracts||[]).length, 'ach', Object.keys(S.ach||{}).join(',')); }
