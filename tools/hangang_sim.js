/* 한강의 기적 — 화면 없는 시험. 플레이어 회사도 인공지능처럼 운영해 1960~2026년을 돌린다.
   node tools/hangang_sim.js [씨앗] [창업 업종 trade|food|textile|build|mining] [연도 간격] */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'hangang', 'js');
const files = ['mapdata.js', 'data.js', 'data2.js', 'sim.js', 'fin.js', 'trade.js', 'pop.js', 'events.js', 'biz.js', 'mgmt.js', 'content.js', 'history.js', 'regions.js', 'national.js'].filter(f => fs.existsSync(path.join(dir, f)));
const src = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n') + '\n;this.__save = saveStr; this.__api = {newGame, step, rankAll, aiMonth, fmtMoney, debtOf, equityOf, yearF, GD, BT, CT, AI_GROUPS, GOODS, regionName, estLevel, bestPM, bestRegion, resolveEvent: typeof resolveEvent === "function" ? resolveEvent : null, evView: typeof evView === "function" ? evView : null};';
const ctx = {console, Math, JSON, Date};
vm.createContext(ctx);
vm.runInContext(src, ctx, {filename: 'hangang'});
const A = ctx.__api;
const seed = +(process.argv[2] || 7), ct = process.argv[3] || 'trade', every = +(process.argv[4] || 5);
const S = A.newGame({seed, ct, name: '시험'});
const P = S.cos.p; P.ai = true; P.agg = +(process.env.AGG || 1.0);
// 플레이어 대역 봇: PLAN=1이면 시대별 유망 업종 계획을 따른다
P.plan = process.env.PLAN ? [[1962, 'cement'], [1966, 'electronics'], [1970, 'construction'], [1973, 'shipyard'], [1974, 'machinery'], [1976, 'auto'], [1983, 'fab'], [1990, 'phone'], [1995, 'display'], [2000, 'battery'], [2005, 'internet']] : [];
const t0 = Date.now();
let lastY = 0;
while (!S.over) {
  A.step(S);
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
    console.log(`\n== ${y}  GDP×${S.nat.gdp.toFixed(1)} 1인당×${S.nat.gdppc.toFixed(1)} 임금 ${(S.nat.wage * 1e4).toFixed(0)}만 금리 ${S.nat.rate.toFixed(1)} 물가 ${S.nat.infl.toFixed(1)}`);
    ranks.slice(0, 9).forEach(c => {
      const lv = S.bld.filter(b => b.o === c.id).reduce((a, b) => a + b.lv, 0);
      const types = [...new Set(S.bld.filter(b => b.o === c.id && b.lv > 0).map(b => A.BT[b.t].aff))].join(',');
      console.log(`${String(c.rank).padStart(2)} ${c.n.padEnd(6)} 자산 ${A.fmtMoney(c.assets).padStart(7)} 매출/월 ${A.fmtMoney(c.f.rev).padStart(7)} 순익/월 ${A.fmtMoney(c.f.net).padStart(7)} 현금 ${A.fmtMoney(c.cash).padStart(7)} 부채 ${A.fmtMoney(A.debtOf(c)).padStart(7)} 번영 ${c.prosper.toFixed(0).padStart(3)} 단계 ${lv} [${types}]`);
    });
    const gs = A.GOODS.filter(g => !g.importOnly && !g.util).map(g => { const M = S.mkt[g.id]; return `${g.n.slice(0, 4)} ${(M.p / M.ref).toFixed(2)}(${M.s.toFixed(0)}/${(M.d + M.X).toFixed(0)})`; });
    console.log(gs.join(' | '));
  }
}
console.log('\n끝', S.over, (Date.now() - t0) + 'ms', '저장 크기', ctx.__save(S).length);
if (process.env.DIAG) {
  const rows = A.GOODS.map(g => { const M = S.mkt[g.id]; return [g.n, M.s * M.p, M.s, M.p / M.ref, M.fin, M.int, M.X || 0, M.bg, M.m]; }).sort((a, b) => b[1] - a[1]);
  let tot = 0; rows.forEach(r => { tot += r[1]; });
  console.log('모형 생산액 합계/월', A.fmtMoney(tot), 'GDP 대비 배', (tot * 12 / (S.nat.gdp * 33e4)).toFixed(2));
  rows.forEach(r => console.log(r[0].padEnd(8), A.fmtMoney(r[1]).padStart(7), '공급', r[2].toFixed(0).padStart(6), '가격', r[3].toFixed(2), '최종', r[4].toFixed(0).padStart(6), '중간', r[5].toFixed(0).padStart(6), '수출', r[6].toFixed(0).padStart(6), '기타', r[7].toFixed(0).padStart(6), '수입', r[8].toFixed(0).padStart(6)));
}
if (process.env.LOG) S.log.filter(l => /부도|해체|분리|민영화|인수/.test(l.m)).forEach(l => console.log(Math.floor(1960 + l.t / 12) + '.' + (l.t % 12 + 1), l.m));
if (process.env.LOG2) { const c = {}; S.log.forEach(l => { const k = l.m.split(/[:—(]/)[0].slice(0, 14); c[k] = (c[k] || 0) + 1; }); console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 25).map(x => x.join(' ')).join(' | ')); console.log('tenders', (S.tenders||[]).length, 'contracts', (S.contracts||[]).length, 'ach', Object.keys(S.ach||{}).join(',')); }
