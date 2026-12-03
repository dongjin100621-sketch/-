'use strict';
/* 자본의 대륙 — 국가 사업 기여와 보상
   실제 국가 사업 기간 동안 정해진 방식으로 기여하면 끝날 때 보상을 받는다(달성 100% 전부, 50% 이상 절반).
   kind: levels(기간 안에 그 업종·지역 공장을 N단계 새로 지음) · fund(출연금·국채 매입) · export(기간 평균 수출 점유율) · spm(보조 생산 방식 채택 비율)
   사업 이름·기간은 실제를 따르고(근사), 목표와 보상 수치는 게임용이다. */
const NATPROJ = [
  {id: 'np_internal', n: '내륙 개발(운하·철도)', y0: 1836, y1: 1842, kind: 'levels', types: ['construction', 'railroad'], need: 2,
    d: '주 정부들이 채권을 찍어 운하와 초기 철도를 놓는다.', rw: {gov: 8, infl: 20, cash: 1}},
  {id: 'np_warbond', n: '남북 전쟁 국채 매입', y0: 1861.5, y1: 1865.3, kind: 'fund', mult: 2,
    d: '연방 정부가 전쟁 비용을 대려 국채를 대중에게 판다. 국채를 사서 전비를 보탠다.', rw: {gov: 15, infl: 30, opinion: 6}},
  {id: 'np_pacific', n: '태평양 철도', y0: 1862.5, y1: 1869.35, kind: 'levels', types: ['railroad', 'steel', 'construction', 'machinery'], need: 4,
    d: '태평양 철도법에 따라 대륙 횡단 철도를 놓는다(1869년 연결).', rw: {gov: 12, infl: 40, cfx: {buildCost: -0.05}, months: 60}},
  {id: 'np_navy', n: '신해군 건설', y0: 1883.2, y1: 1898, kind: 'levels', types: ['shipyard', 'steel', 'defense'], need: 3,
    d: '강철 군함과 장갑판, 함포를 미국에서 만든다.', rw: {gov: 12, cfx: {heavyTp: 0.03}, months: 120}},
  {id: 'np_panama', n: '파나마 운하 건설 지원', y0: 1904.3, y1: 1914.6, kind: 'fund', mult: 1.5,
    d: '연방 정부가 직접 파는 운하에 장비와 자금을 댄다.', rw: {gov: 10, infl: 30, cfx: {exportP: 0.02}, months: 120}},
  {id: 'np_ww1', n: '전시 산업 동원', y0: 1917.3, y1: 1918.9, kind: 'levels', types: ['defense', 'shipyard', 'steel', 'aircraft', 'auto', 'machinery'], need: 4,
    d: '전시 산업 위원회가 공장을 군수 생산으로 돌린다.', rw: {gov: 15, infl: 40}},
  {id: 'np_liberty', n: '자유 국채', y0: 1917.3, y1: 1919.4, kind: 'fund', mult: 2,
    d: '1차 대전 전비를 대는 국채 판매 운동에 참여한다.', rw: {gov: 10, opinion: 8}},
  {id: 'np_nra', n: '국가 산업 부흥', y0: 1933.5, y1: 1935.4, kind: 'fund', mult: 1,
    d: '공정 경쟁 규약에 서명하고(푸른 독수리 휘장) 공공사업에 출연한다.', rw: {gov: 10, opinion: 8}},
  {id: 'np_arsenal', n: '전시 생산(민주주의의 병기고)', y0: 1940.5, y1: 1945.6, kind: 'levels', types: ['defense', 'aircraft', 'shipyard', 'auto', 'steel', 'machinery', 'electronics'], need: 10,
    d: '전시 생산국이 자동차 공장을 폭격기·전차 공장으로 바꾼다.', rw: {gov: 20, infl: 60, cfx: {heavyTp: 0.05}, months: 600}},
  {id: 'np_warbond2', n: '전시 국채', y0: 1941.95, y1: 1945.95, kind: 'fund', mult: 2,
    d: '2차 대전 전비를 대는 국채를 사고 직원들에게 급여 공제로 권한다.', rw: {gov: 12, opinion: 10}},
  {id: 'np_marshall', n: '유럽 부흥 계획 수출', y0: 1948.3, y1: 1952, kind: 'export', share: 0.02,
    d: '원조 자금으로 유럽이 사 가는 기계·식량·연료를 공급한다. 기간 평균 국가 수출의 2% 이상.', rw: {gov: 10, infl: 30, cfx: {exportP: 0.03}, months: 60}},
  {id: 'np_hwy', n: '주간 고속도로 건설', y0: 1956.5, y1: 1970, kind: 'levels', types: ['construction', 'cement', 'steel', 'auto'], need: 5,
    d: '연방 지원 고속도로법으로 전국 고속도로망(약 6.6만 km 계획)을 놓는다.', rw: {gov: 10, infl: 30, cfx: {buildCost: -0.05}, months: 120}},
  {id: 'np_space', n: '달 착륙 계획', y0: 1961.4, y1: 1969.55, kind: 'levels', types: ['aircraft', 'electronics', 'fab', 'machinery'], need: 5,
    d: '1960년대 안에 사람을 달에 보낸다.', rw: {gov: 15, opinion: 6, cfx: {rnd: 0.15}, months: 120}},
  {id: 'np_energy', n: '에너지 자립', y0: 1973.85, y1: 1980, kind: 'levels', types: ['oilgas', 'gasfield', 'coalmine', 'refinery'], need: 4,
    d: '석유 파동 뒤 국내 석유·가스·석탄 생산을 늘린다.', rw: {gov: 10, infl: 30}},
  {id: 'np_sematech', n: '반도체 제조 기술 컨소시엄', y0: 1987.2, y1: 1996, kind: 'levels', types: ['fab'], need: 3,
    d: '일본에 밀리는 반도체 제조 기술을 정부와 업계가 함께 되살린다.', rw: {gov: 12, cfx: {rnd: 0.15}, months: 120}},
  {id: 'np_nii', n: '국가 정보 기반(정보 고속도로)', y0: 1993.7, y1: 2000, kind: 'levels', types: ['telecom', 'internet', 'phone'], need: 4,
    d: '전국을 초고속 통신망으로 잇는다.', rw: {gov: 12, infl: 40, cfx: {exportP: 0.02}, months: 120}},
  {id: 'np_arra', n: '경기 회복·재투자', y0: 2009.15, y1: 2011.9, kind: 'levels', types: ['construction', 'battery', 'telecom'], need: 3,
    d: '금융 위기 뒤 도로·전력망·배터리·광대역에 투자한다.', rw: {gov: 8, opinion: 5}},
  {id: 'np_nei', n: '국가 수출 구상', y0: 2010.2, y1: 2014.95, kind: 'export', share: 0.03,
    d: '5년 안에 수출을 두 배로 늘린다는 목표. 기간 평균 국가 수출의 3% 이상.', rw: {gov: 10, cfx: {exportP: 0.02}, months: 60}},
  {id: 'np_warp', n: '백신 초고속 개발·생산', y0: 2020.35, y1: 2021.5, kind: 'levels', types: ['pharma'], need: 2,
    d: '백신 개발과 생산 설비를 동시에 밀어붙인다.', rw: {opinion: 10, gov: 8}},
  {id: 'np_carbon', n: '탄소 중립', y0: 2021.1, y1: 2026.9, kind: 'spm', key: 'en', opt: 'renew', frac: 0.5,
    d: '계열사 절반 이상이 재생 에너지 동력을 쓴다.', rw: {opinion: 8, cfx: {exportP: 0.02}, months: 600}},
  {id: 'np_chips', n: '반도체 공장 리쇼어링', y0: 2022.6, y1: 2026.9, kind: 'levels', types: ['fab'], units: ['az-phoenix', 'oh-columbus', 'tx-austin', 'ny-syracuse', 'ny-albany'], need: 4,
    d: '반도체 지원법 보조금으로 애리조나·오하이오·텍사스·뉴욕에 반도체 공장을 짓는다.', rw: {gov: 15, cash: 2}},
  {id: 'np_ira', n: '청정 에너지 제조', y0: 2022.6, y1: 2026.9, kind: 'levels', types: ['battery', 'auto'], need: 4,
    d: '전기차·배터리 공장을 미국 안에 짓는다(인플레이션 감축법 세액 공제).', rw: {gov: 10, cfx: {buildCost: -0.05}, months: 60}},
  {id: 'np_ai', n: 'AI 인프라 확충', y0: 2025.05, y1: 2026.95, kind: 'levels', types: ['internet', 'telecom', 'fab', 'construction'], need: 4,
    d: 'AI 데이터 센터·반도체·전력망에 투자한다.', rw: {gov: 10, infl: 40}}
];
const NPK = {}; NATPROJ.forEach(p => { NPK[p.id] = p; });
function npLevels(S, p) {
  let n = 0;
  S.bld.forEach(b => {
    if (b.o !== 'p' || isOv(b.r) || !DG[b.r]) return;
    if (!(p.types.includes('*') || p.types.includes(b.t))) return;
    const u = DG[b.r].u;
    if (p.units && !p.units.includes(u)) return;
    if (p.nonCapital && ['dc', 'md', 'va'].includes(DG[b.r].z)) return;
    n += b.lv + b.q.length * 0.5;
  });
  return n;
}
function npProgress(S, p) {
  const st = (S.np || {})[p.id]; if (!st) return 0;
  if (p.kind === 'levels') return clamp((npLevels(S, p) - st.base) / p.need, 0, 1.5);
  if (p.kind === 'fund') return clamp(st.paid / Math.max(1, st.target), 0, 1.5);
  if (p.kind === 'export') return clamp((st.ox / Math.max(1, st.nx)) / p.share, 0, 1.5);
  if (p.kind === 'spm') {
    const ts = [...new Set(S.bld.filter(b => b.o === 'p' && b.lv > 0).map(b => b.t))].filter(t => SPM[p.key].cats.includes(GD[BT[t].g].c));
    if (!ts.length) return 0;
    const k = SPM[p.key].opts.findIndex(o => o.id === p.opt);
    return clamp(ts.filter(t => spmSel(S, S.cos.p, t)[p.key] >= k).length / ts.length / p.frac, 0, 1.5);
  }
  return 0;
}
function npRewardText(p, k) {
  const r = p.rw, out = [], f = k == null ? 1 : k;
  if (r.gov) out.push(`정부 관계 +${Math.round(r.gov * f)}`);
  if (r.infl) out.push(`영향력 +${Math.round(r.infl * f)}`);
  if (r.opinion) out.push(`여론 +${Math.round(r.opinion * f)}`);
  if (r.cash) out.push(`지원금 매출 ${r.cash * f}달 치`);
  if (r.cfx) out.push(Object.keys(r.cfx).map(k2 => ({exportP: '수출 가격', buildCost: '건설비', heavyTp: '중화학 처리량', rnd: '연구 효율', rateAdj: '대출 금리', tp_fab: '반도체 처리량', tp_petrochem: '석유화학 처리량'})[k2] + ' ' + (r.cfx[k2] > 0 && k2 !== 'rateAdj' ? '+' : '') + (k2 === 'rateAdj' ? r.cfx[k2] + '%p' : Math.round(r.cfx[k2] * 100 * (f === 1 ? 1 : 0.5)) + '%')).join(', ') + (r.months >= 600 ? '(영구)' : ` (${Math.round(r.months / 12)}년)`));
  return out.join(', ');
}
function npMonth(S) {
  const yf = yearF(S), P = S.cos.p; if (!P) return;
  S.np = S.np || {};
  NATPROJ.forEach(p => {
    let st = S.np[p.id];
    if (!st && yf >= p.y0 && yf < p.y1) {
      st = S.np[p.id] = {t0: S.t, base: p.kind === 'levels' ? npLevels(S, p) : 0, paid: 0, target: p.kind === 'fund' ? Math.max(50, ((P.f && P.f.rev) || 0) * p.mult) : 0, ox: 0, nx: 0};
      if (P.alive) { logMsg(S, 'biz', `국가 사업 공고: ${p.n} — ${p.d}`); S.queue.push({id: 'np_start', p: p.id}); }
    }
    if (!st || st.done) return;
    if (p.kind === 'export') { st.ox += typeof ourExports === 'function' ? ourExports(S, P) : 0; st.nx += S.nat.exp || 0; }
    if (yf >= p.y1) {
      const a = npProgress(S, p), k = a >= 1 ? 1 : a >= 0.5 ? 0.5 : 0;
      st.done = S.t; st.ach = a; st.k = k;
      if (k > 0 && P.alive) {
        const r = p.rw;
        P.gov += (r.gov || 0) * k; P.infl += (r.infl || 0) * k; P.opinion += (r.opinion || 0) * k;
        if (r.cash) P.cash += ((P.f && P.f.rev) || 0) * r.cash * k;
        if (r.cfx) { const fx = {}; for (const x in r.cfx) fx[x] = r.cfx[x] * (k === 1 ? 1 : 0.5); addMod(S, {id: 'np_' + p.id, n: p.n + ' 공로', co: 'p', months: r.months || 60, cfx: fx}); }
        P.gov = clamp(P.gov, 0, 100); P.opinion = clamp(P.opinion, 0, 100);
        S.npMedals = (S.npMedals || 0) + (k === 1 ? 1 : 0);
      }
      if (P.alive) { logMsg(S, 'biz', `국가 사업 종료: ${p.n} — 달성 ${Math.round(a * 100)}%${k ? ', 보상: ' + npRewardText(p, k) : ''}`); S.queue.push({id: 'np_end', p: p.id}); }
    }
  });
}
function npFund(S, P, id, frac) {
  const p = NPK[id], st = (S.np || {})[id]; if (!p || !st || st.done || p.kind !== 'fund') return 0;
  const amt = Math.min(Math.max(0, P.cash), Math.max(0, st.target - st.paid) * frac);
  if (amt <= 0) return 0;
  P.cash -= amt; st.paid += amt; P.opinion += amt / Math.max(1, st.target) * 2;
  return amt;
}
const SPECIAL_NP = {
  np_start: {title: (S, q) => '국가 사업: ' + NPK[q.p].n, text: (S, q) => { const p = NPK[q.p], st = S.np[q.p]; return `${p.d} 기간 ${Math.floor(p.y0)}~${Math.floor(p.y1)}년. 목표: ${npGoalText(S, p, st)}. 보상: ${npRewardText(p)}(50% 이상 달성 시 절반).`; },
    choices: () => [{t: '확인', d: '정부 탭 "국가 사업"에서 진행을 볼 수 있습니다'}]},
  np_end: {title: (S, q) => '국가 사업 종료: ' + NPK[q.p].n, text: (S, q) => { const p = NPK[q.p], st = S.np[q.p]; return `달성 ${Math.round(st.ach * 100)}%. ${st.k ? '보상: ' + npRewardText(p, st.k) + '.' : '보상을 받지 못했습니다.'}`; },
    choices: () => [{t: '확인', d: ''}]}
};
Object.assign(SPECIAL, SPECIAL_NP);
function npGoalText(S, p, st) {
  if (p.kind === 'levels') return `${p.types.includes('*') ? '모든 업종' : p.types.map(t => BT[t].n).join('·')} 공장 ${p.need}단계를 새로 짓기${p.units ? '(' + p.units.map(u => U[u].n).join(', ') + ')' : ''}${p.nonCapital ? '(연방 수도권 밖)' : ''}`;
  if (p.kind === 'fund') return `출연금 ${fmtMoney(st ? st.target : 0)}`;
  if (p.kind === 'export') return `기간 평균 국가 수출의 ${Math.round(p.share * 100)}% 이상`;
  if (p.kind === 'spm') return `계열사 ${Math.round(p.frac * 100)}% 이상이 ${SPM[p.key].opts.find(o => o.id === p.opt).n} 사용`;
  return '';
}
function npCard(S) {
  const yf = yearF(S), P = S.cos.p;
  const act = NATPROJ.filter(p => S.np && S.np[p.id] && !S.np[p.id].done), past = NATPROJ.filter(p => S.np && S.np[p.id] && S.np[p.id].done), next = NATPROJ.filter(p => !(S.np && S.np[p.id]) && p.y0 > yf).slice(0, 2);
  const row = p => { const st = S.np[p.id], a = npProgress(S, p);
    return `<div class="np"><div class="row-between"><b>${esc(p.n)}</b><span class="small dim">~${Math.floor(p.y1)}년 ${Math.round((p.y1 % 1) * 12) + 1}월</span></div>
      <div class="small">${esc(p.d)}</div><div class="small dim">목표: ${esc(npGoalText(S, p, st))}</div>
      ${bar(Math.min(1, a), 1, a >= 1 ? 'var(--good)' : a >= 0.5 ? 'var(--info)' : 'var(--warn)', Math.round(a * 100) + '%')}
      <div class="small">보상: ${esc(npRewardText(p))}</div>
      ${p.kind === 'fund' ? `<div class="btns"><button class="btn xs" data-a="npFund" data-v="${p.id}" data-k="0.25" ${P.cash <= 0 || st.paid >= st.target ? 'disabled' : ''}>출연 ${money(Math.max(0, st.target - st.paid) * 0.25)}</button><button class="btn xs ghost" data-a="npFund" data-v="${p.id}" data-k="1" ${P.cash <= 0 || st.paid >= st.target ? 'disabled' : ''}>남은 출연 모두 ${money(Math.max(0, st.target - st.paid))}</button></div>` : ''}</div>`; };
  return `<div class="card"><h3>국가 사업 <span class="dim small">기여하면 끝날 때 보상(100% 전부, 50% 이상 절반)</span></h3>
    ${act.length ? act.map(row).join('') : '<p class="small dim">지금 진행 중인 국가 사업이 없습니다.</p>'}
    ${next.length ? `<h4>다가오는 사업</h4><ul class="small">${next.map(p => `<li>${Math.floor(p.y0)}년 ${esc(p.n)} — ${esc(p.d)}</li>`).join('')}</ul>` : ''}
    ${past.length ? `<h4>지난 사업</h4><table class="tbl small">${past.map(p => `<tr><td>${esc(p.n)}</td><td class="r">${Math.round(S.np[p.id].ach * 100)}%</td><td class="r ${S.np[p.id].k === 1 ? 'good' : S.np[p.id].k ? 'info' : 'dim'}">${S.np[p.id].k === 1 ? '완수' : S.np[p.id].k ? '절반 보상' : '미달'}</td></tr>`).join('')}</table>` : ''}</div>`;
}
