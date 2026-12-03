/* 자본의 대륙 — 계열사 경영 방침 · 해외 법인 · 계열사 상장 · 지주회사
   계열사(업종)마다 방침을 정한다(플레이어만).
   - 마케팅: 매출의 0~4%를 광고·판촉에 쓴다. 소비재는 판매 가격이 많이, 나머지는 조금 오른다(체감).
   - 자동화: 1단계(1975년~ 공정 자동화) 인원 −15%·유지비 +35%, 2단계(1995년~ 공장 자동화·2015년~ 스마트 공장) 인원 −30%·유지비 +80%.
     임금이 쌀 땐 손해, 임금이 오를수록 이득. 인원을 줄이면 감원으로 잡혀 여론이 떨어질 수 있다(인구 팝).
   - 임시직·하청(1980년~): 인건비 −12%, 그 계열사의 노사 관계·여론이 달마다 조금씩 깎인다.
   - 계열사 상장: 계열사 지분 30%를 증시에 팔아 현금을 얻고, 그 뒤 계열사 이익의 30%는 소수 주주 몫이 된다.
   - 지주회사 전환(1889년 뉴저지 지주회사법~): 부채 비율 200% 이하. 여론·정부 관계가 오르고 본사 비용이 줄어든다.
   - 해외 법인: 현지 법인세로 세금을 내고, 나라마다 정정·노사·환율 위험이 있다.
     전쟁·혁명·제재로 나라가 닫히면 공장이 멈추고, 오래 닫히면(5년 넘게) 국유화된다. */
const MKT_STEPS = [0, 1, 2, 4];
function mgPol(C, t) { return (C.pol && C.pol[t]) || null; }
function autoLvMax(yf) { return yf >= 1995 ? 2 : yf >= 1975 ? 1 : 0; }
function mgPrice(C, t) { const p = mgPol(C, t); if (!p || !p.mk) return 1; return 1 + (GD[BT[t].g].cons ? 0.04 : 0.015) * Math.sqrt(p.mk); }
// 자동화는 보조 생산 방식(data2.js SPM.au)으로 옮겼다
function mgWork(C, t) { return 1; }
function mgMaint(C, t) { return 1; }
function mgWage(C, t) { const p = mgPol(C, t); return p && p.irr ? 0.88 : 1; }
function mgMkt(C, t) { const p = mgPol(C, t); return p && p.mk ? p.mk / 100 : 0; }
function setPol(C, t, k, v) { C.pol = C.pol || {}; const p = C.pol[t] || (C.pol[t] = {mk: 0, auto: 0, irr: 0}); p[k] = v; }
function ovTax(r, yf) { const o = OV[r.slice(3)]; return (o.tax ? kf(o.tax, yf) : 25) / 100; }

/* 계열사 상장 */
function subValue(S, C, t) {
  let pr = 0, book = 0;
  S.bld.forEach(b => { if (b.o === C.id && b.t === t) { pr += b.pr || 0; book += b.book || 0; } });
  return Math.max(book * 0.6, pr * 12 * (1 - S.nat.tax) * S.nat.per) * (0.8 + C.prosper / 250);
}
function subIpoBlock(S, C, t) {
  if (C.sub && C.sub[t]) return '이미 상장한 계열사입니다';
  let pr = 0, lv = 0; S.bld.forEach(b => { if (b.o === C.id && b.t === t) { pr += b.pr || 0; lv += b.lv; } });
  if (lv < 3) return '3단계 이상인 계열사만 상장할 수 있습니다';
  if (pr <= 0) return '흑자 계열사만 상장할 수 있습니다';
  return null;
}
function subIpo(S, C, t) {
  if (subIpoBlock(S, C, t)) return 0;
  const v = subValue(S, C, t) * 0.3 * 0.92;
  (C.sub = C.sub || {})[t] = {f: 0.3, t0: S.t};
  C.cash += v;
  logMsg(S, 'biz', `${C.n + ' ' + BT[t].aff} 상장: 지분 30%를 팔아 ${fmtMoney(v)}을(를) 마련했습니다. 앞으로 이익의 30%는 소수 주주 몫입니다.`);
  return v;
}
/* 지주회사 */
function holdingBlock(S, C) {
  if (C.holding) return '이미 지주회사 체제입니다';
  if (yearF(S) < 1889) return '1889년 뉴저지주 지주회사법 뒤 지주회사를 세울 수 있습니다';
  const dr = debtOf(C) / Math.max(1, equityOf(S, C));
  if (dr > 2) return `부채 비율이 200% 이하여야 합니다(지금 ${pct(dr)})`;
  return null;
}
function holdingCost(S, C) { return Math.max(100, bookOf(S, C) * 0.01); }
function toHolding(S, C) {
  if (holdingBlock(S, C)) return false;
  C.cash -= holdingCost(S, C); C.holding = S.t;
  C.opinion += 6; C.gov += 4;
  logMsg(S, 'biz', `지주회사 체제로 전환했습니다 — 지배 구조가 투명해져 여론·정부 관계가 오르고 본사 비용이 줄어듭니다.`);
  return true;
}

/* 달마다(회사 결산 뒤) */
const OV_RISK = [
  {n: '현지 노사 분규', d: '판매 가격 −12%(4달)', m: 4, p: -0.12},
  {n: '현지 통화 급락', d: '판매 가격 −10%(6달)', m: 6, p: -0.1},
  {n: '현지 규제 강화', d: '판매 가격 −8%(12달)', m: 12, p: -0.08},
  {n: '현지 정정 불안', d: '판매 가격 −15%(5달)', m: 5, p: -0.15}
];
function ovClosures(S) { // 나라가 닫히는 달: 공장이 멈추고, 오래 닫히면 국유화
  const yf = yearF(S);
  OVERSEAS.forEach(o => {
    const c = ovClosedNow(o, yf); if (!c) return;
    const key = 'cl_' + o.id + '_' + c[0]; if (S.flags[key]) return; S.flags[key] = 1;
    const r = 'ov:' + o.id, here = S.bld.filter(b => b.r === r && (b.lv > 0 || b.q.length));
    const long = c[1] - c[0] > 5;
    if (!here.length) { logMsg(S, 'hist', `${o.n}: ${long ? '미국 자본에 문이 닫혔습니다' : '전쟁·정변으로 투자가 막혔습니다'}.`, 1); return; }
    if (long) {
      here.forEach(b => { b.lv = 0; b.q = []; b.qc = 0; b.book = 0; });
      logMsg(S, 'hist', `${o.n}: 혁명·국유화·제재로 미국 기업의 현지 공장 ${here.length}곳을 잃었습니다.`);
    } else logMsg(S, 'hist', `${o.n}: 전쟁·정변으로 현지 공장 ${here.length}곳이 ${Math.floor(c[1])}년 무렵까지 멈춥니다.`);
  });
}
function mgMonth(S) {
  ovClosures(S);
  const P = S.cos.p; if (!P || !P.alive) return;
  // 비정규직: 노사 관계·여론이 조금씩
  const irr = Object.keys(P.pol || {}).filter(t => P.pol[t].irr && S.bld.some(b => b.o === 'p' && b.t === t && b.lv > 0)).length;
  if (irr) { P.labor -= 0.12 * irr; P.opinion -= 0.04 * irr; }
  // 해외 위험
  const here = {}; S.bld.forEach(b => { if (b.o === 'p' && b.lv > 0 && isOv(b.r)) here[b.r] = (here[b.r] || 0) + b.lv; });
  for (const r in here) {
    const o = OV[r.slice(3)];
    if (rng(S) < 0.006 * (o.risk || 1) && !S.mods.some(m => m.id === 'ovr_' + r)) {
      const e = OV_RISK[Math.floor(rng(S) * OV_RISK.length)];
      addMod(S, {id: 'ovr_' + r, n: o.n + ' ' + e.n, months: e.m, ovP: {[r]: e.p}});
      logMsg(S, 'warn', `${o.n}: ${e.n} — 우리 현지 공장 ${e.d}`);
    }
  }
}
