/* 산업의 세기 밸런스 시뮬레이션(화면 없이).
     node tools/century_sim.js            (아무것도 안 하는 나라와 간단한 봇이 하는 나라를 비교)
     node tools/century_sim.js 80 bot     (80년, 봇만)
   봇: 부족한(비싼) 상품을 만드는 건물과 행정·대학·건설을 짓고, 싼 기술부터 연구하고, 가끔 법을 바꾼다. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'century', 'js');
const ctx = { console, Math, Date, module: undefined };
vm.createContext(ctx);
for (const f of ['data.js', 'regions.js', 'sim.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8') + '\n;this.__x=1;', ctx);
const X = vm.runInContext('({TERRAINS,REGION_TRAITS,COMPANY_TYPES,SIM,BUILDINGS,GOODS,TECHS,LAWS,TECH_TREES,IGS,NATIONS,TREATIES})', ctx);
const { SIM, BUILDINGS, GOODS, TECHS, LAWS } = X;
const years = +process.argv[2] || 60;
const only = process.argv[3];
const f = SIM.fmt;
const TERR = X.TERRAINS, TR = X.REGION_TRAITS;

function bot(S) {
  const st = S.stats;
  // 연구: 가장 싼 가능 기술
  if (!S.research) {
    const av = Object.keys(TECHS).filter(t => SIM.techAvailable(S, t)).sort((a, b) => SIM.techCost(S, a) - SIM.techCost(S, b));
    if (av.length) SIM.A.setResearch(S, av[0]);
  }
  // 최신 생산 방식으로
  for (const id in BUILDINGS) BUILDINGS[id].groups.forEach((g, gi) => {
    let best = S.b[id].pm[gi];
    g.pms.forEach((pm, pi) => { if (SIM.known(S, pm.unlock) && pi > best && !(g.name === '기계화' && st.unemployed / st.W > 0.03)) best = pi; });
    if (g.pms[best].id === 'none' && g.pms.length > 1 && SIM.known(S, g.pms[1].unlock)) best = 1;
    S.b[id].pm[gi] = best;
  });
  if (S.queue.length < 3 && S.treasury > -SIM.creditLimit(S) * 0.5) {
    // 행정 부족
    if (st.bureauSup < st.bureauDem) return SIM.A.build(S, 'admin');
    if (st.constrUsed >= st.constrCap * 0.95 && S.b.construction.levels < 4 + S.week / 52) return SIM.A.build(S, 'construction');
    if (S.b.university.levels < 1 + S.week / 120) return SIM.A.build(S, 'university');
    if ((S._eduR || 0) < 0.8 && S.treasury > 0 && S.week % 8 === 0) return SIM.A.build(S, 'school');
    if ((S._healthR || 0) < 0.8 && S.treasury > 0 && S.week % 8 === 4) return SIM.A.build(S, 'hospital');
    if (SIM.buildingOk(S, 'finance') && S.b.finance.levels < S.week / 260) return SIM.A.build(S, 'finance');
    if (S.b.railway && SIM.buildingOk(S, 'railway') && st.infraSup < st.infraDem) return SIM.A.build(S, 'railway');
    // 가장 비싼 상품 생산 건물
    let best = null, bs = 1.05;
    for (const id in BUILDINGS) {
      if (SIM.isState(id) || !SIM.canBuild(S, id).ok || (S.b[id].levels && S.b[id].activity < 0.9)) continue;
      const sp = SIM.spec(S, id);
      for (const g in sp.out) { const r = S.prices[g] / GOODS[g].base; if (r > bs) { bs = r; best = id; } }
    }
    if (best) SIM.A.build(S, best);
  }
  // 법: 몇 가지 개혁
  // 기업: 세울 수 있으면 세우고 특권을 준다
  if (S.week % 26 === 13) {
    const { COMPANY_TYPES } = X;
    for (const t in COMPANY_TYPES) { if (SIM.canFound(S, t, false).ok) { SIM.A.found(S, t, false); break; } if (SIM.canFound(S, t, true).ok && S.treasury > 200000) { SIM.A.found(S, t, true); break; } }
    for (const c of S.companies) if (c.charter === 'none' && !c.charterCd) SIM.A.setCharter(S, c.id, c.id % 2 ? 'research' : 'monopoly');
  }
  // 자원이 꽉 차면 개발
  if (S.week % 13 === 0 && S.treasury > 80000) for (const r of ['arable', 'coal', 'iron', 'plantation']) if (SIM.resUsed(S, r) >= S.res[r] && SIM.canDevelop(S, r).ok) { SIM.A.develop(S, r); break; }
  // 적자면 세금을 올리고, 흑자가 크면 내린다
  if (S.week % 13 === 0) {
    if (st.budget.net < 0 && S.treasury < 0 && S.taxLevel < 3) SIM.A.setTax(S, S.taxLevel + 1);
    else if (st.budget.net > 0 && S.treasury > 0 && S.taxLevel > 2) SIM.A.setTax(S, S.taxLevel - 1);
  }
  if (!S.enacting && S.week % 26 === 0) {
    const wish = [['education', 'public'], ['economy', 'laissez_faire'], ['trade', 'protectionism'], ['bureaucracy', 'meritocratic'], ['health', 'charity'], ['health', 'public'], ['tax', 'proportional'], ['child', 'restricted'], ['labor', 'regulatory'], ['migration', 'open']];
    for (const [g, o] of wish) if (S.laws[g] !== o && SIM.lawOk(S, g, o) && SIM.lawChance(S, g, o) > 0.4) { SIM.A.enact(S, g, o); break; }
  }
  if (S.pending) SIM.A.resolve(S, 0);
}

function run(useBot) {
  const S = SIM.create('시험국');
  console.log(`\n=== ${useBot ? '봇' : '방치'} === 시작 GDP £${f(S.startGdp)} 인구 ${f(S.pop)}`);
  console.log('년도  GDP      인구    국고      임금  SoL(하/중/상)    고용%  실업%  문해  혁신  건설  안정 정당  순위 투자금   기술');
  for (let y = 0; y < years; y++) {
    for (let w = 0; w < 52; w++) { if (useBot) bot(S); else if (S.pending) SIM.A.resolve(S, 1); SIM.tick(S); }
    if (y % 5 === 4 || y === 0) {
      const st = S.stats;
      console.log(`${SIM.year(S)}  ${f(st.gdp).padEnd(8)} ${f(S.pop).padEnd(7)} ${f(S.treasury).padEnd(9)} ${S.wageIdx.toFixed(2)}  ${st.sol.lower.toFixed(1)}/${st.sol.middle.toFixed(1)}/${st.sol.upper.toFixed(1)}`.padEnd(64) +
        `${(st.employed / st.W * 100).toFixed(0).padStart(4)}  ${(st.unemployed / st.W * 100).toFixed(1).padStart(5)}  ${(S.literacy * 100).toFixed(0).padStart(3)}  ${st.innovation.toFixed(0).padStart(4)}  ${st.constrCap.toFixed(0).padStart(4)}  ${S.stability.toFixed(0).padStart(3)}  ${String(S.legitimacy).padStart(3)}  ${String(S.rank).padStart(3)}  ${f(S.pool).padEnd(7)} ${Object.keys(S.techs).length}`);
    }
  }
  const st = S.stats;
  const lv = Object.entries(S.b).filter(([, b]) => b.levels).map(([id, b]) => `${BUILDINGS[id].name}${b.levels}${b.activity < 0.95 ? '(' + (b.activity * 100).toFixed(0) + '%)' : ''}`).join(' ');
  console.log('건물:', lv);
  console.log('가격:', Object.keys(GOODS).filter(g => SIM.goodOk(S, g)).map(g => `${GOODS[g].name}${(S.prices[g] / GOODS[g].base * 100).toFixed(0)}`).join(' '));
  console.log('예산 수입:', Object.entries(st.budget.inc).map(([k, v]) => k + ' ' + f(v)).join(', '));
  console.log('예산 지출:', Object.entries(st.budget.exp).map(([k, v]) => k + ' ' + f(v)).join(', '));
  console.log('영향력:', Object.entries(S.clout).map(([k, v]) => X.IGS[k].name + ' ' + (v * 100).toFixed(0) + '%(' + S.approval[k] + ')').join(', '));
  console.log('법:', Object.entries(S.laws).map(([g, o]) => LAWS[g].opts[o].name).join(', '));
  const gc = {};
  for (const id in S.b) { const l = S.b[id].last; if (l && SIM.isState(id)) gc[BUILDINGS[id].name] = f(l.inCost + l.wages); }
  console.log('정부 시설 비용:', JSON.stringify(gc), '세율 단계', S.taxLevel, '경기', S.cycLabel, '주가', f(S.stockIdx), '보건', (S._healthR||0).toFixed(2), '교육', (S._eduR||0).toFixed(2), '자원', JSON.stringify(S.res), '부채 한도', f(st.credit), '행정', f(st.bureauSup), '/', f(st.bureauDem), '인프라', f(st.infraSup), '/', f(st.infraDem));
  console.log('기업:', S.companies.map(c => `${c.name}[${c.charter}] 번영${c.prosperity.toFixed(0)} 자본${f(c.cash)} 가치${f(c.last ? c.last.value : 0)} Lv${c.last ? c.last.levels : 0}`).join(' | '));
  console.log('지역 격차', (S.disparity || 0).toFixed(2), '생활 수준 격차', (S.solGap || 0).toFixed(1), '문해율 격차', ((S.litGap || 0) * 100).toFixed(0) + '%p');
  for (const g of S.regions) console.log(`  ${g.name.padEnd(9)} ${TERR[g.terrain].name.padEnd(6)} [${g.traits.map(t => TR[t].name).join(',')}] 인구 ${f(g.pop)} 1인당GDP ${(g.st.gdpPc).toFixed(2)} SoL ${g.st.sol.toFixed(1)} 문해 ${(g.lit * 100).toFixed(0)}% 실업 ${(g.st.unemp / g.st.W * 100).toFixed(1)}% 인프라 ${f(g.st.infraS)}/${f(g.st.infraD)} 임금x${g.st.wp.toFixed(2)} 이주 ${(g.migW / g.pop * 100).toFixed(2)}% 건물 ${Object.keys(S.b).reduce((a, id) => a + (S.b[id].rl[g.id] || 0), 0)} 거점 ${g.focus ? 'O' : ''}`);
  console.log('로그 끝:', S.log.slice(-6).map(l => l.t).join(' | '));
}
if (only !== 'bot') run(false);
run(true);
