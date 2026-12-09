'use strict';
/* 한강의 기적 — 국가 사업 기여와 보상
   실제 국가 사업 기간 동안 정해진 방식으로 기여하면 끝날 때 보상을 받는다(달성 100% 전부, 50% 이상 절반).
   kind: levels(기간 안에 그 업종·지역 공장을 N단계 새로 지음) · fund(출연금) · export(기간 평균 수출 점유율) · spm(보조 생산 방식 채택 비율)
   사업 이름·기간은 실제를 따르고, 목표와 보상 수치는 게임용이다. */
const NATPROJ = [
  {id: 'np_ulsan', n: '울산 공업 센터 입주', y0: 1962.1, y1: 1966, kind: 'levels', types: ['cement', 'fertilizer', 'refinery', 'petrochem', 'machinery'], units: ['k26010', 'k26020', 'k26030', 'k26040', 'k26310'], need: 2,
    d: '특정 공업 지구로 지정된 울산에 공장을 세운다.', rw: {gov: 12, infl: 30, cash: 1}},
  {id: 'np_export', n: '수출 진흥 확대 회의', y0: 1965, y1: 1971, kind: 'export', share: 0.02,
    d: '대통령이 매달 주재하는 수출 회의. 기간 평균 국가 수출의 2% 이상을 우리가 맡는다.', rw: {gov: 12, infl: 20, cfx: {exportP: 0.03}, months: 60}},
  {id: 'np_hwy', n: '경부 고속도로 건설 지원', y0: 1968.1, y1: 1970.6, kind: 'fund', mult: 2,
    d: '428km 고속도로를 2년 5개월 만에 놓는다. 공사비 일부를 출연한다.', rw: {gov: 10, infl: 20, cfx: {buildCost: -0.05}, months: 36}},
  {id: 'np_saemaul', n: '새마을 운동 지원', y0: 1971, y1: 1975, kind: 'fund', mult: 1,
    d: '마을마다 시멘트·철근을 나눠 주는 농촌 근대화 운동에 출연한다.', rw: {gov: 8, opinion: 10}},
  {id: 'np_hci', n: '중화학 공업 육성', y0: 1973.1, y1: 1979.9, kind: 'levels', types: ['steel', 'shipyard', 'machinery', 'petrochem', 'electronics', 'auto', 'defense', 'refinery', 'fertilizer'], need: 8,
    d: '철강·조선·기계·석유화학·전자·자동차를 키운다(중화학 공업화 선언).', rw: {gov: 20, infl: 60, cfx: {heavyTp: 0.05}, months: 600}},
  {id: 'np_exp100', n: '수출 100억 달러 달성', y0: 1975, y1: 1977.95, kind: 'export', share: 0.03,
    d: '1977년 수출 100억 달러 목표. 기간 평균 국가 수출의 3% 이상.', rw: {gov: 10, opinion: 5, cash: 1}},
  {id: 'np_semi', n: '반도체 국산화', y0: 1983.1, y1: 1988.9, kind: 'levels', types: ['fab'], need: 3,
    d: '메모리 반도체를 우리 손으로 만든다.', rw: {gov: 15, cfx: {rnd: 0.15}, months: 120}},
  {id: 'np_olym', n: '서울 올림픽 성공 개최', y0: 1982, y1: 1988.7, kind: 'fund', mult: 2,
    d: '경기장·선수촌·도시 정비 비용을 출연한다.', rw: {opinion: 12, infl: 40, gov: 6}},
  {id: 'np_house', n: '주택 200만 호 건설', y0: 1989, y1: 1993, kind: 'levels', types: ['construction', 'cement'], need: 4,
    d: '분당·일산 등 1기 신도시와 주택 200만 호를 짓는다.', rw: {gov: 10, cash: 1}},
  {id: 'np_net', n: '초고속 정보 통신망', y0: 1995, y1: 2002, kind: 'levels', types: ['telecom', 'internet', 'phone'], need: 4,
    d: '전국을 초고속 인터넷으로 잇는다(정보화 촉진).', rw: {gov: 12, infl: 40, cfx: {exportP: 0.02}, months: 120}},
  {id: 'np_imf', n: '수출로 외환 위기 극복', y0: 1998, y1: 2000, kind: 'export', share: 0.04,
    d: '달러를 벌어 IMF 빚을 갚는다. 기간 평균 국가 수출의 4% 이상.', rw: {gov: 15, cfx: {rateAdj: -1}, months: 36}},
  {id: 'np_balance', n: '국가 균형 발전', y0: 2004, y1: 2012, kind: 'levels', types: ['*'], nonCapital: 1, need: 6,
    d: '수도권 밖에 공장·사업장을 새로 세운다(행정 수도·혁신 도시).', rw: {gov: 12, cfx: {buildCost: -0.05}, months: 60}},
  {id: 'np_green', n: '녹색 성장', y0: 2009, y1: 2013, kind: 'levels', types: ['battery', 'construction'], need: 3,
    d: '2차 전지와 친환경 사회 간접 자본에 투자한다.', rw: {gov: 8, opinion: 5}},
  {id: 'np_uae', n: 'UAE 원전 수출 지원', y0: 2009.95, y1: 2016, kind: 'levels', types: ['machinery', 'construction'], need: 4,
    d: '한국형 원전 첫 수출(바라카) 공사와 기자재를 지원한다.', rw: {infl: 50, gov: 10, cfx: {exportP: 0.01}, months: 120}},
  {id: 'np_pc', n: '평창 동계 올림픽 지원', y0: 2011.5, y1: 2018.1, kind: 'fund', mult: 1.5,
    d: '강원도 경기장·숙박·교통에 출연한다.', rw: {opinion: 10, gov: 6}},
  {id: 'np_sobu', n: '소재·부품·장비 자립', y0: 2019.6, y1: 2022.9, kind: 'levels', types: ['petrochem', 'fab', 'machinery'], need: 6,
    d: '일본 수출 규제에 맞서 핵심 소재·부품·장비를 국산화한다.', rw: {gov: 15, cfx: {tp_fab: 0.05, tp_petrochem: 0.05}, months: 600}},
  {id: 'np_vaccine', n: 'K-방역·백신 생산', y0: 2020.2, y1: 2022, kind: 'levels', types: ['pharma'], need: 2,
    d: '진단 키트·백신 위탁 생산을 늘린다.', rw: {opinion: 10, gov: 8}},
  {id: 'np_carbon', n: '2050 탄소 중립', y0: 2021, y1: 2026.9, kind: 'spm', key: 'en', opt: 'renew', frac: 0.5,
    d: '계열사 절반 이상이 재생 에너지(RE100) 동력을 쓴다.', rw: {opinion: 8, cfx: {exportP: 0.02}, months: 600}},
  {id: 'np_mega', n: '반도체 메가 클러스터', y0: 2023.2, y1: 2026.9, kind: 'levels', types: ['fab'], units: ['k31191', 'k31192', 'k31240', 'k31070', 'k31210'], need: 4,
    d: '용인·화성·평택·이천에 반도체 공장을 짓는다.', rw: {gov: 15, cash: 2}},
  {id: 'np_ai', n: 'AI 고속도로', y0: 2025.4, y1: 2026.95, kind: 'levels', types: ['internet', 'telecom', 'fab'], need: 4,
    d: 'AI 데이터 센터·반도체·통신망에 투자한다.', rw: {gov: 10, infl: 40}}
];
const NPK = {}; NATPROJ.forEach(p => { NPK[p.id] = p; });
function npLevels(S, p) {
  let n = 0;
  S.bld.forEach(b => {
    if (b.o !== 'p' || isOv(b.r) || !DG[b.r]) return;
    if (!(p.types.includes('*') || p.types.includes(b.t))) return;
    const u = DG[b.r].u;
    if (p.units && !p.units.includes(u)) return;
    if (p.nonCapital && /^k(11|23|31)/.test(u)) return;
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
  if (p.kind === 'levels') return `${p.types.includes('*') ? '모든 업종' : p.types.map(t => BT[t].n).join('·')} 공장 ${p.need}단계를 새로 짓기${p.units ? '(' + p.units.map(u => U[u].n).join(', ') + ')' : ''}${p.nonCapital ? '(수도권 밖)' : ''}`;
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
