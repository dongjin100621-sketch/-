'use strict';
/* 한강의 기적 — 확장 콘텐츠
   ① 수주 입찰(국내 공공 공사·해외 건설·선박·플랜트·납품)  ② 산업 단지 조성(시군구에 우리 단지)
   ③ 수출의 탑(해마다 수출 실적 시상)  ④ 업적  ⑤ 다른 그룹 공장 인수 제안  ⑥ 역사·무작위 사건 추가
   역사 공사 이름은 실제 사업을 본뜬 것이며, 수주 경쟁사·결과는 게임 안의 가상 그룹 사이에서 정해진다. */

/* ── ① 수주 입찰 ───────────────────────── */
// 역사 수주: y 공고 연도, t 필요한 업종, size 규모, months 공사 기간, ov 해외
const TENDERS = [
  {y: 1965, n: '태국 고속도로 공사', t: 'construction', size: 0.8, months: 30, ov: 1, d: '한국 건설사의 첫 해외 공사.'},
  {y: 1966, n: '베트남 군사 시설·항만 공사', t: 'construction', size: 1.2, months: 36, ov: 1},
  {y: 1967, n: '소양강 다목적 댐', t: 'construction', size: 1.4, months: 72},
  {y: 1968, n: '경부 고속도로 구간 공사', t: 'construction', size: 2, months: 28},
  {y: 1971, n: '서울 지하철 1호선', t: 'construction', size: 1.5, months: 40},
  {y: 1971, n: '초대형 유조선 2척(해외 선주)', t: 'shipyard', size: 1.2, months: 30, ov: 1, d: '도크도 다 짓기 전에 따낸 첫 대형 선박 수주.'},
  {y: 1976, n: '중동 산업항 건설', t: 'construction', size: 5, months: 40, ov: 1, d: '오일 머니로 발주된 초대형 항만 공사.'},
  {y: 1976, n: '고유 모델 승용차 남미 수출', t: 'auto', size: 0.8, months: 24, ov: 1},
  {y: 1977, n: '미국 유통사 컬러 TV OEM 납품', t: 'electronics', size: 1.2, months: 24, ov: 1},
  {y: 1978, n: '원자력 발전소 주 설비', t: 'machinery', size: 2.5, months: 60},
  {y: 1983, n: '북아프리카 대수로 1단계', t: 'construction', size: 6, months: 60, ov: 1},
  {y: 1984, n: '서울 올림픽 경기장·선수촌', t: 'construction', size: 2.5, months: 40},
  {y: 1989, n: '분당·일산 신도시 아파트', t: 'construction', size: 4, months: 36},
  {y: 1992, n: '경부 고속 철도 노반 공사', t: 'construction', size: 4, months: 96},
  {y: 1994, n: '인천 국제공항 여객 터미널', t: 'construction', size: 3, months: 72},
  {y: 1995, n: '해군 구축함 건조', t: 'shipyard', size: 2, months: 48},
  {y: 1998, n: 'CDMA 이동 통신 장비 수출', t: 'phone', size: 1.5, months: 24, ov: 1},
  {y: 2004, n: 'LNG 운반선 연속 수주', t: 'shipyard', size: 4, months: 36, ov: 1},
  {y: 2004, n: '중동 초고층 빌딩', t: 'construction', size: 2, months: 60, ov: 1},
  {y: 2009, n: '중동 원자력 발전소', t: 'construction', size: 8, months: 96, ov: 1},
  {y: 2011, n: '해양 플랜트(FPSO)', t: 'shipyard', size: 5, months: 40, ov: 1},
  {y: 2018, n: '글로벌 제약사 바이오 위탁 생산', t: 'pharma', size: 3, months: 60, ov: 1},
  {y: 2019, n: '글로벌 OTT 드라마 제작', t: 'content', size: 1, months: 18, ov: 1},
  {y: 2021, n: '미국 완성차 회사 배터리 장기 공급', t: 'battery', size: 5, months: 60, ov: 1},
  {y: 2022, n: '자주포·전차 해외 수출', t: 'machinery', size: 5, months: 48, ov: 1},
  {y: 2022, n: '중동 신도시 터널 공사', t: 'construction', size: 4, months: 48, ov: 1},
  {y: 2023, n: 'AI 가속기용 HBM 장기 공급', t: 'fab', size: 6, months: 36, ov: 1}
];
// 해마다 새로 나오는 일반 수주
const GENERIC_T = [
  {n: '공공 청사·도로 공사', t: 'construction', from: 1962, to: 2027, size: [0.5, 1.5], months: [18, 36]},
  {n: '항만·산업 단지 조성 공사', t: 'construction', from: 1966, to: 2027, size: [0.8, 2], months: [24, 48]},
  {n: '해외 플랜트 공사', t: 'construction', from: 1975, to: 2027, size: [1, 3], months: [24, 48], ov: 1},
  {n: '벌크선·컨테이너선 수주', t: 'shipyard', from: 1974, to: 2027, size: [0.8, 2.5], months: [18, 36], ov: 1},
  {n: '발전·산업 설비 납품', t: 'machinery', from: 1978, to: 2027, size: [0.6, 1.8], months: [18, 36]},
  {n: '해외 가전 OEM 납품', t: 'electronics', from: 1972, to: 2006, size: [0.5, 1.5], months: [12, 24], ov: 1},
  {n: '통신망 구축', t: 'telecom', from: 1995, to: 2027, size: [0.6, 1.5], months: [18, 36]},
  {n: '공공 전산·클라우드 구축', t: 'internet', from: 2005, to: 2027, size: [0.4, 1.2], months: [12, 30]},
  {n: '해외 철강 장기 공급', t: 'steel', from: 1985, to: 2027, size: [0.8, 2], months: [24, 48], ov: 1}
];
function tLevelRev(S, t) { // 그 시절 표준 생산 방식 1단계의 한 달 매출
  const yf = yearF(S);
  let pm = BT[t].pm[0];
  BT[t].pm.forEach(p => { if (p.y <= yf) pm = p; });
  return pm.out * baseRef(BT[t].g, yf);
}
function makeTender(S, o, sz, mo) {
  const size = sz != null ? sz : o.size, months = mo != null ? mo : o.months;
  const value = size * tLevelRev(S, o.t) * months * 0.5;
  S.nextT = (S.nextT || 1) + 1;
  return {id: 'T' + S.nextT, n: o.n, t: o.t, ov: o.ov || 0, d: o.d || '', value, months, minLv: Math.max(1, Math.round(size * 2)), due: S.t + 3, bid: null};
}
function tenderBlock(S, P, T) {
  if (!P.ch.includes(T.t)) return `${BT[T.t].n} 사업 인가가 필요합니다`;
  const lv = levelsOf(S, 'p', T.t);
  if (lv < T.minLv) return `${BT[T.t].n} ${T.minLv}단계 이상이 필요합니다(지금 ${lv}단계)`;
  return null;
}
function resolveTender(S, T) {
  const P = S.cos.p;
  const bids = [];
  const score = (C, m) => (1 - m) + 0.012 * Math.min(6, C.track || 0) + 0.0008 * C.gov + (T.ov ? 0.0008 * C.prosper : 0) + rng(S) * 0.1;
  if (T.bid != null && P.alive && !tenderBlock(S, P, T)) bids.push({C: P, m: T.bid, s: score(P, T.bid)});
  Object.values(S.cos).forEach(C => {
    if (!C.ai || !C.alive || C.state || levelsOf(S, C.id, T.t) < T.minLv) return;
    const m = 0.1 + rng(S) * 0.12;
    bids.push({C, m, s: score(C, m)});
  });
  // 게임에 나오지 않는 국내·외국 업체 두 곳도 입찰한다
  const OTHER = {id: 'other', n: T.ov ? '외국 업체' : '다른 업체', track: 3, gov: 50, prosper: 60};
  for (let i = 0; i < 2; i++) { const m = 0.07 + rng(S) * 0.12; bids.push({C: OTHER, m, s: score(OTHER, m)}); }
  if (!bids.some(x => x.C.id !== 'other')) return;
  if (!bids.length) { if (T.bid != null) logMsg(S, 'biz', `수주 유찰: ${T.n}`, 1); return; }
  bids.sort((a, b) => b.s - a.s);
  const W = bids[0];
  if (W.C.id === 'other') { if (T.bid != null) logMsg(S, 'warn', `${T.n}: ${W.C.n}가 이익률 ${(W.m * 100).toFixed(0)}%로 따냈습니다. 우리 입찰은 떨어졌습니다.`); return; }
  let m = W.m;
  if (T.ov && rng(S) < 0.08) { m -= 0.14; if (W.C.id === 'p') logMsg(S, 'warn', `${T.n}: 현지 사정으로 공사비가 불어 이익률이 ${(m * 100).toFixed(0)}%로 떨어졌습니다.`); }
  W.C.track = (W.C.track || 0) + 1;
  S.contracts = S.contracts || [];
  S.contracts.push({o: W.C.id, n: T.n, t: T.t, value: T.value, months: T.months, left: T.months, m, ov: T.ov});
  if (W.C.id === 'p') logMsg(S, 'biz', `수주 성공: ${T.n} — ${fmtMoney(T.value)}, 이익률 ${(m * 100).toFixed(0)}%, ${T.months}개월`);
  else if (T.bid != null) logMsg(S, 'warn', `${W.C.n}그룹이 ${T.n}을(를) 따냈습니다(${fmtMoney(T.value)}, 이익률 ${(W.m * 100).toFixed(0)}%). 우리 입찰은 떨어졌습니다.`);
  else if (T.value > tLevelRev(S, T.t) * T.months * 1.5) logMsg(S, 'ai', `${W.C.n}그룹이 대형 수주: ${T.n}(${fmtMoney(T.value)}).`, 1);
  S.won = S.won || []; S.won.push({t: S.t, n: T.n, o: W.C.id, v: T.value}); if (S.won.length > 40) S.won.shift();
}

/* ── ② 산업 단지 조성 ─────────────────────── */
function cxCost(S, P, r, t) { return Math.max(200, buildCost(S, P, t, r).cost * 2.5); }
function cxBlock(S, P, r, t) {
  if (yearF(S) < 1962) return '1962년부터 할 수 있습니다';
  if (isOv(r)) return '해외에는 조성할 수 없습니다';
  if (inComplex(r, t, yearF(S))) return '이미 이 업종의 산업 단지입니다';
  if (P.gov < 40) return '정부 관계 40 이상이어야 합니다';
  if (levelsOf2(S, 'p', t, r) < 3) return '이 시군구에 이 업종 공장이 3단계 이상 있어야 합니다';
  if ((S.cx || []).filter(c => c.own === 'p').length >= 4) return '우리 그룹 산업 단지는 4곳까지입니다';
  return null;
}
function levelsOf2(S, o, t, r) { let n = 0; S.bld.forEach(b => { if (b.o === o && b.t === t && b.r === r) n += b.lv; }); return n; }
function foundComplex(S, P, r, t) {
  if (cxBlock(S, P, r, t)) return false;
  const c = cxCost(S, P, r, t);
  if (P.cash < c || P.infl < 40) return false;
  P.cash -= c; P.infl -= 40; P.opinion += 2;
  S.cx = S.cx || [];
  const yf = yearF(S);
  S.cx.push({r, y: yf - 0.001, n: `${P.n} ${BT[t].aff} 단지`, t: [t], own: 'p'});
  setDynCx(S);
  logMsg(S, 'biz', `산업 단지 조성: ${regionName(r)}에 ${P.n} ${BT[t].aff} 단지(${BT[t].n} 처리량 +20%, 건설비 −10%).`);
  return true;
}

/* ── ⑤ 공장 인수 제안 ─────────────────────── */
function buyAsk(S, b) { // 다른 그룹이 받아들일 값
  const C = S.cos[b.o];
  const cover = (C.f && C.f.interest) ? (C.f.op || 0) / Math.max(1, C.f.interest) : 9;
  let k = 1.15 + Math.max(0, b.margin || 0) * 2.5;
  if (C.distress > 0 || cover < 1.5) k *= 0.75;
  return b.lv * levelBook(S, b) * k;
}
function buyBlock(S, P, b) {
  const C = S.cos[b.o];
  if (!C || C.id === 'p' || C.state || !C.alive) return '살 수 없는 공장입니다';
  if (b.q.length) return '공사 중인 공장은 살 수 없습니다';
  if (P.infl < 15) return '영향력 15가 필요합니다';
  if (P.cash < buyAsk(S, b)) return '현금이 모자랍니다';
  if (yearF(S) >= 1981) {
    const g = BT[b.t].g; let mine = 0, all = 0;
    S.bld.forEach(x => { if (BT[x.t].g === g && !isOv(x.r)) { all += x.out; if (x.o === 'p' || x === b) mine += x.out; } });
    if (all > 0 && mine / all > 0.5) return '공정거래위원회가 막습니다(국내 점유율 50% 초과)';
  }
  return null;
}
function buyFactory(S, P, b) {
  if (buyBlock(S, P, b)) return false;
  const price = buyAsk(S, b), C = S.cos[b.o];
  C.cash += price; P.infl -= 15;
  acquire(S, P, b, price);
  S.ach = S.ach || {}; S.flags.mna = 1;
  logMsg(S, 'biz', `인수: ${C.n}그룹의 ${regionName(b.r)} ${BT[b.t].n} ${b.lv}단계를 ${fmtMoney(price)}에 샀습니다.`);
  return true;
}

/* ── ③ 수출의 탑 ④ 업적 ─────────────────── */
const EXPORT_TOWERS = [[0.1, '1억 달러'], [1, '10억 달러'], [5, '50억 달러'], [10, '100억 달러'], [30, '300억 달러'], [100, '1,000억 달러']]; // 10억 달러 단위
const ACH = [
  {id: 'ch5', n: '문어발의 시작', d: '사업 인가 5개', f: (S, P) => P.ch.length >= 5},
  {id: 'ch12', n: '백화점식 경영', d: '사업 인가 12개', f: (S, P) => P.ch.length >= 12},
  {id: 'r10', n: '재계 10위권', d: '재계 순위 10위 안', f: (S, P) => P.rank && P.rank <= 10},
  {id: 'r3', n: '3대 재벌', d: '재계 순위 3위 안', f: (S, P) => P.rank && P.rank <= 3},
  {id: 'r1', n: '재계 1위', d: '재계 순위 1위', f: (S, P) => P.rank === 1},
  {id: 'ipo', n: '기업 공개', d: '주식 상장', f: (S, P) => P.listed},
  {id: 'brand', n: '첫 브랜드', d: '브랜드 1개', f: (S, P) => Object.keys(P.brands).length >= 1},
  {id: 'brand3', n: '세계적 브랜드 기업', d: '브랜드 3개', f: (S, P) => Object.keys(P.brands).length >= 3},
  {id: 'ov', n: '세계 경영', d: '해외 공장 보유', f: (S, P) => S.bld.some(b => b.o === 'p' && isOv(b.r) && b.lv > 0)},
  {id: 'rev1', n: '연 매출 1조', d: '한 달 매출 834억 이상', f: (S, P) => (P.f.rev || 0) * 12 >= 10000},
  {id: 'rev10', n: '연 매출 10조', d: '한 달 매출 8,334억 이상', f: (S, P) => (P.f.rev || 0) * 12 >= 1e5},
  {id: 'rev100', n: '연 매출 100조', d: '한 달 매출 8.3조 이상', f: (S, P) => (P.f.rev || 0) * 12 >= 1e6},
  {id: 'gen3', n: '3세 경영', d: '3대째 총수', f: (S, P) => P.gen >= 3},
  {id: 'imf', n: '외환 위기를 넘다', d: '2001년까지 살아남기', f: (S, P) => yearF(S) >= 2001 && P.alive},
  {id: 'chip', n: '반도체 강국', d: '반도체 공장 10단계', f: (S, P) => levelsOf(S, 'p', 'fab') >= 10},
  {id: 'ship', n: '조선 강국', d: '조선소 10단계', f: (S, P) => levelsOf(S, 'p', 'shipyard') >= 10},
  {id: 'priv', n: '공기업 인수', d: '민영화 입찰 승리', f: (S, P) => !!S.flags.privWon},
  {id: 'tow100', n: '100억 달러 수출의 탑', d: '연 수출 100억 달러', f: (S, P) => (P.tower || 0) >= 4},
  {id: 'cx', n: '우리 손으로 만든 단지', d: '산업 단지 조성', f: (S, P) => (S.cx || []).some(c => c.own === 'p')},
  {id: 'con5', n: '수주의 명가', d: '수주 5건 성공', f: (S, P) => (P.track || 0) >= 5},
  {id: 'mna', n: '인수 합병', d: '다른 그룹 공장 인수', f: (S, P) => !!S.flags.mna},
  {id: 'nation', n: '전국구 기업', d: '공장이 있는 시군구 25곳', f: (S, P) => new Set(S.bld.filter(b => b.o === 'p' && b.lv > 0 && !isOv(b.r)).map(b => b.r)).size >= 25},
  {id: 'tech10', n: '기술 입국', d: '자체 기술 10개', f: (S, P) => Object.keys(P.techs).length >= 10}
];

/* ── 달마다 ─────────────────────────────── */
function bizMonth(S) {
  const P = S.cos.p, yf = yearF(S), y = Math.floor(yf + 1e-9), m = S.t % 12;
  S.tenders = S.tenders || []; S.contracts = S.contracts || []; S.ach = S.ach || {};
  // 새 수주 공고(1월에 역사 수주, 1·7월에 일반 수주)
  if (m === 0) TENDERS.forEach(o => { if (o.y === y) { S.tenders.push(makeTender(S, o)); if (P.alive) logMsg(S, 'biz', `수주 공고: ${o.n}${o.ov ? '(해외)' : ''}`, 1); } });
  if (m === 0 || m === 6) {
    const pool = GENERIC_T.filter(o => yf >= o.from && yf < o.to);
    for (let i = 0; i < 2 && pool.length; i++) {
      const o = pick(S, pool);
      const sz = o.size[0] + rng(S) * (o.size[1] - o.size[0]), mo = Math.round(o.months[0] + rng(S) * (o.months[1] - o.months[0]));
      S.tenders.push(makeTender(S, o, sz, mo));
    }
  }
  S.tenders.filter(T => T.due <= S.t).forEach(T => resolveTender(S, T));
  S.tenders = S.tenders.filter(T => T.due > S.t);
  // 공사 대금(이익) 지급
  let mine = 0;
  S.contracts.forEach(c => {
    const C = S.cos[c.o]; if (!C || !C.alive) { c.left = 0; return; }
    const v = c.value * c.m / c.months;
    C.cash += v; c.left--;
    if (c.o === 'p') mine += v;
    if (c.left === 0 && c.o === 'p') { logMsg(S, 'biz', `준공·납품 완료: ${c.n}`, 1); P.opinion += c.ov ? 1 : 0.5; }
  });
  S.contracts = S.contracts.filter(c => c.left > 0);
  if (P.f) { P.f.contract = mine; P.f.net = (P.f.net || 0) + mine; }
  // 수출 실적(국내 공장 매출 중 수출 몫)
  if (P.alive) {
    let ex = 0;
    S.bld.forEach(b => { if (b.o === 'p' && b.lv > 0 && !isOv(b.r)) ex += b.rev * exportShare(S, BT[b.t].g); });
    P.expAcc = (P.expAcc || 0) + ex;
  }
  // 12월: 수출의 날(1973년부터 해마다 시상)
  if (m === 11 && P.alive) {
    const usd = (P.expAcc || 0) / (B2U * 12); // 한 해 수출액(억 원) → 10억 달러
    P.expAcc = 0;
    if (y >= 1973) {
      let tier = -1; EXPORT_TOWERS.forEach(([v], i) => { if (usd >= v) tier = i; });
      if (tier >= 0) {
        const nw = tier > (P.tower == null ? -1 : P.tower);
        if (nw) { P.tower = tier; P.opinion += 3; P.infl += 10 * (tier + 1); }
        logMsg(S, 'biz', `수출의 날: ${EXPORT_TOWERS[tier][1]} 수출의 탑${nw ? '(처음 받음 — 여론·영향력 상승)' : ''}. 올해 수출 약 ${(usd * 10).toFixed(usd < 1 ? 2 : 0)}억 달러.`, !nw);
      }
    }
  }
  // 업적
  if (P.alive && S.t % 3 === 0) ACH.forEach(a => { if (!S.ach[a.id] && a.f(S, P)) { S.ach[a.id] = S.t; logMsg(S, 'biz', `업적: ${a.n} — ${a.d}`); } });
}

/* ── ⑥ 사건 추가 ───────────────────────── */
const EVENTS2 = [
  {id: 'e1962_ulsan', y: 1962, m: 2, title: '울산 공업 센터 기공식', text: '정부가 울산을 특정 공업 지구로 정하고 정유·비료 공장 터를 닦기 시작했습니다.',
    choices: [{t: '울산에 공장 부지를 확보한다', d: '현금 −(매출 0.5달 치), 6년 동안 울산 남구·북구·동구 건설비 −20%', need: (S, P) => revOf(P) * 0.5,
      fx: (S, P) => { cashHit(S, P, revOf(P) * 0.5, '부지 매입'); addMod(S, {id: 'ulsanland', n: '울산 부지', co: 'p', months: 72, capexR: {k26020: -0.2, k26040: -0.2, k26030: -0.2}}); }}, {t: '지켜본다', d: ''}]},
  {id: 'e1967_plan2', y: 1967, m: 1, title: '제2차 경제 개발 5개년 계획', text: '수출 주도 공업화가 본격화됩니다. 수출 기업에 대한 금융·세제 혜택이 늘어납니다.',
    on: S => addMod(S, {id: 'plan2', n: '제2차 5개년 계획', months: 60, exp: {'*': 0.05}}), choices: [{t: '확인', d: '수출 수요 +5%'}]},
  {id: 'e1970_saemaul', y: 1970, m: 4, title: '새마을 운동', text: '정부가 마을마다 시멘트를 나눠 주며 농촌 근대화 운동을 시작했습니다.',
    on: S => addMod(S, {id: 'saemaul', n: '새마을 운동', months: 72, dem: {cement: 0.15, fertilizer: 0.1, construction: 0.05}}),
    choices: [{t: '시멘트·자재를 기부한다', d: '현금 −(매출 0.3달 치), 여론 +6, 정부 관계 +6', need: (S, P) => revOf(P) * 0.3, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.3, '새마을 기부'); P.opinion += 6; P.gov += 6; }}, {t: '확인', d: ''}]},
  {id: 'e1976_carexp', y: 1976, m: 6, title: '국산 고유 모델 자동차 첫 수출', text: '처음으로 우리 손으로 설계한 승용차가 남미로 수출되었습니다.',
    on: S => addMod(S, {id: 'carexp', n: '자동차 수출 개척', months: 36, exp: {cars: 0.2}}), choices: [{t: '확인', d: '자동차 수출 수요 +20%'}]},
  {id: 'e1977_vat', y: 1977, m: 7, title: '부가가치세 도입', text: '새 세금이 도입되어 물가가 들썩이고 소비가 잠시 위축됩니다.', on: S => addMod(S, {id: 'vat', n: '부가세 도입', months: 6, dem: {'*': -0.02}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1978_npp', y: 1978, m: 4, title: '첫 원자력 발전소 가동', text: '부산 고리에서 첫 원자력 발전소가 상업 운전을 시작했습니다. 전기가 싸고 넉넉해집니다.', on: S => addMod(S, {id: 'npp', n: '원자력 발전', months: 480, wp: {power: -0.06}}), choices: [{t: '확인', d: '전력 가격 −6%'}]},
  {id: 'e1982_curb', y: 1982, m: 5, title: '대형 어음 사기 사건', text: '사채 시장의 큰손이 거액의 어음 사기를 벌인 사실이 드러났습니다. 사채를 쓰던 기업들이 연쇄 부도 위기에 몰립니다.',
    on: S => Object.values(S.cos).forEach(C => { if (C.curb > 0) { C.curbR += 10; if (!C.ai) logMsg(S, 'warn', '사채 금리가 10%p 뛰었습니다.'); } }),
    choices: [{t: '사채를 서둘러 갚는다', d: '현금으로 사채 상환', fx: (S, P) => { const x = Math.min(Math.max(0, P.cash), P.curb); P.curb -= x; P.cash -= x; }}, {t: '확인', d: ''}]},
  {id: 'e1986_ag', y: 1986, m: 9, title: '서울 아시안 게임', text: '아시안 게임이 서울에서 열렸습니다.', on: S => addMod(S, {id: 'ag86', n: '아시안 게임', months: 6, dem: {retail: 0.05, content: 0.08}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1989_travel', y: 1989, m: 1, title: '해외여행 자유화', text: '누구나 해외여행을 갈 수 있게 되었습니다. 항공·해운·유통이 붐빕니다.', on: S => addMod(S, {id: 'travel', n: '해외여행 자유화', months: 60, dem: {shipping: 0.1, retail: 0.05}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1991_phenol', y: 1991, m: 3, title: '낙동강 페놀 오염 사건', text: '구미의 공장에서 유출된 페놀이 낙동강으로 흘러 수돗물이 오염되었습니다. 환경 규제와 여론이 엄해집니다.',
    on: S => Object.values(S.cos).forEach(C => { if (['petrochem', 'electronics', 'fab'].some(t => owns(S, C, t))) C.opinion -= 3; }),
    choices: [{t: '환경 설비에 투자한다', d: '현금 −(매출 0.5달 치), 여론 +8', need: (S, P) => revOf(P) * 0.5, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.5, '환경 설비'); P.opinion += 8; }}, {t: '확인', d: '석유화학·전자 업종 여론 −3'}]},
  {id: 'e1995_collapse', y: 1995, m: 6, title: '부실 공사 참사', text: '1994년 성수대교에 이어 삼풍백화점이 무너져 많은 사람이 목숨을 잃었습니다. 부실 공사와 안전 불감증에 대한 분노가 커지고 건설 안전 규제가 강화됩니다.',
    on: S => { addMod(S, {id: 'safety', n: '건설 안전 규제', months: 60, capex: {construction: 0.05, retail: 0.05}}); Object.values(S.cos).forEach(C => { if (owns(S, C, 'construction') || owns(S, C, 'retail')) C.opinion -= 4; }); },
    choices: [{t: '전 사업장 안전 진단', d: '현금 −(매출 0.4달 치), 여론 +6, 노사 관계 +5', need: (S, P) => revOf(P) * 0.4, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.4, '안전 진단'); P.opinion += 6; P.labor += 5; }}, {t: '확인', d: ''}]},
  {id: 'e1997_strike', y: 1997, m: 1, title: '노동법 개정 총파업', text: '노동법 날치기 처리에 반발해 전국 총파업이 벌어졌습니다.', on: S => Object.values(S.cos).forEach(C => { C.labor -= 8; }), choices: [{t: '확인', d: '노사 관계 −8'}]},
  {id: 'e1998_gold', y: 1998, m: 1, title: '금 모으기 운동', text: '나라 빚을 갚자며 국민들이 장롱 속 금을 내놓습니다.',
    choices: [{t: '그룹 차원에서 동참한다', d: '현금 −(매출 0.2달 치), 여론 +8', need: (S, P) => revOf(P) * 0.2, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.2, '금 모으기'); P.opinion += 8; }}, {t: '확인', d: ''}]},
  {id: 'e2000_summit', y: 2000, m: 6, title: '남북 정상 회담', text: '분단 뒤 처음으로 남북 정상이 만났습니다. 남북 경제 협력에 대한 기대가 커집니다.', on: S => addMod(S, {id: 'summit00', n: '남북 화해', months: 12, dem: {construction: 0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2004_kaesong', y: 2004, m: 12, title: '개성 공단 첫 생산', text: '북한 개성에 남북 합작 공단이 문을 열었습니다. 인건비가 아주 싸지만 정치 위험이 큽니다.',
    choices: [{t: '개성 공단에 입주한다', d: '현금 −(매출 0.3달 치), 공단이 열려 있는 동안 의류·잡화 판매 가격 +10%', need: (S, P) => revOf(P) * 0.3, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.3, '개성 공단 입주'); S.flags.kaesong = 1; addMod(S, {id: 'kaesong', n: '개성 공단', co: 'p', months: 134, price: {apparel: 0.1, sundries: 0.1}}); }},
      {t: '들어가지 않는다', d: ''}]},
  {id: 'e2004_5day', y: 2004, m: 7, title: '주 5일 근무제', text: '주 5일 근무가 시행되어 여가 산업이 커집니다.', on: S => addMod(S, {id: 'five', n: '주 5일제', months: 60, dem: {content: 0.08, retail: 0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2012_mart', y: 2012, m: 4, title: '대형 마트 영업 규제', text: '골목 상권 보호를 위해 대형 마트 의무 휴업이 시작되었습니다.', on: S => addMod(S, {id: 'mart', n: '대형 마트 규제', months: 120, tp: {retail: -0.05}}), choices: [{t: '확인', d: '유통 처리량 −5%'}]},
  {id: 'e2015_mers', y: 2015, m: 6, title: '메르스 유행', text: '중동 호흡기 증후군이 번져 사람들이 바깥 나들이를 줄였습니다.', on: S => addMod(S, {id: 'mers', n: '메르스', months: 4, dem: {retail: -0.06, content: -0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2016_kaesong', y: 2016, m: 2, title: '개성 공단 전면 중단', text: '북한의 핵 실험과 미사일 발사로 정부가 개성 공단 가동을 전면 중단했습니다.',
    on: S => { const P = S.cos.p; S.mods = S.mods.filter(m => m.id !== 'kaesong'); if (S.flags.kaesong) { P.cash -= revOf(P) * 0.4; logMsg(S, 'warn', `개성 공단 중단으로 설비와 재고를 잃었습니다(−${fmtMoney(revOf(P) * 0.4)}).`); } }, choices: [{t: '확인', d: ''}]},
  {id: 'e2016_scandal', y: 2016, m: 10, title: '대통령 측근 국정 개입 사건', text: '대통령 측근이 대기업들에 재단 출연금을 요구한 의혹이 드러나 탄핵으로 이어집니다.',
    on: S => { const P = S.cos.p; S.queue.push({id: P.polf > 0 || P.slush > 3 ? 'scandal16_hit' : 'scandal16_clean'}); }},
  {id: 'e2018_summit', y: 2018, m: 4, title: '남북 정상 회담', text: '판문점에서 남북 정상이 다시 만났습니다.', on: S => addMod(S, {id: 'summit18', n: '남북 화해', months: 8, dem: {construction: 0.02}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2020_oscar', y: 2020, m: 2, title: '한국 영화 아카데미 작품상', text: '한국 영화가 미국 아카데미 작품상을 받았습니다. 한국 콘텐츠를 찾는 손님이 세계로 넓어집니다.', on: S => addMod(S, {id: 'oscar', n: 'K-콘텐츠 열풍', months: 36, exp: {content: 0.15}}), choices: [{t: '확인', d: '콘텐츠 수출 수요 +15%'}]},
  {id: 'e2021_kdrama', y: 2021, m: 10, title: 'K-드라마 세계 흥행', text: '한국 드라마가 세계 최대 OTT에서 1위를 차지했습니다. 한국 식품·패션도 덩달아 팔립니다.', on: S => addMod(S, {id: 'kdrama', n: 'K-드라마 흥행', months: 24, exp: {content: 0.1, food: 0.08, apparel: 0.05}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2022_pf', y: 2022, m: 10, title: '부동산 PF 위기', text: '지방 정부 보증 채권 부도를 계기로 단기 자금 시장이 얼어붙고 건설사들이 돈줄이 막혔습니다.',
    on: S => { addMod(S, {id: 'pf', n: 'PF 위기', months: 15, dem: {construction: -0.1}}); addMod(S, {id: 'pfrate', n: '자금 경색', months: 8, rate: 1}); }, choices: [{t: '확인', d: '건설 수요 −10%, 금리 +1%p'}]},
  {id: 'e2024_valueup', y: 2024, m: 2, title: '기업 밸류업 프로그램', text: '정부가 주주 환원과 기업 가치 제고를 독려합니다.',
    choices: [{t: '배당을 늘린다', d: '배당 성향 40%, 번영도 +3, 여론 +3', fx: (S, P) => { P.payout = 40; P.prosper += 3; P.opinion += 3; }}, {t: '확인', d: ''}]}
];
const SPECIAL2 = {
  scandal16_hit: {title: () => '국정 개입 수사', text: () => '우리 그룹이 낸 출연금과 정치 자금이 수사 대상이 되었습니다. 총수가 특검에 불려 갑니다.',
    choices: () => [{t: '사과하고 협조한다', d: '현금 −(매출 0.5달 치), 여론 −10, 정부 관계 −10', fx: (S, P) => { cashHit(S, P, revOf(P) * 0.5, '벌금'); P.opinion -= 10; P.gov -= 10; P.polf = 0; P.slush = 0; }}]},
  scandal16_clean: {title: () => '국정 개입 수사', text: () => '우리 그룹은 출연금 요구를 거절해 수사망에서 벗어났습니다.', choices: () => [{t: '확인', d: '여론 +6', fx: (S, P) => { P.opinion += 6; }}]}
};
const RANDOM2 = [
  {id: 'r_local', p: 0.005, cond: (S, P) => totalLevels(S, 'p') >= 3, title: '지방 자치 단체의 공장 유치 제안',
    setup: (S, q) => {
      const P = S.cos.p, yf = yearF(S);
      const cand = RIDS.filter(r => infraOf(r, yf) < 45 && urbanOf(r, yf) !== 'm');
      const ts = P.ch.filter(t => typeAvail(S, P, t));
      if (!cand.length || !ts.length) { q.skip = 1; return; }
      q.r = pick(S, cand); q.t = pick(S, ts.filter(t => regionOk(S, t, q.r)).concat([]));
      if (!q.t) { q.skip = 1; return; }
      q.text = `${regionName(q.r)}이(가) 땅값 감면과 세제 혜택을 내걸고 ${BT[q.t].n}을(를) 지어 달라고 합니다. 2년 안에 지으면 건설비가 30% 쌉니다.`;
    },
    choices: [{t: '제안을 받아들인다', d: '2년 동안 그 시군구 건설비 −30%, 정부 관계 +3', fx: (S, P, q) => { addMod(S, {id: 'local_' + S.t, n: regionName(q.r) + ' 유치 혜택', co: 'p', months: 24, capexR: {[q.r]: -0.3}}); P.gov += 3; }}, {t: '사양한다', d: ''}]},
  {id: 'r_accident', p: 0.003, cond: (S, P) => yearF(S) >= 1975 && totalLevels(S, 'p') >= 6, title: '산업 재해',
    setup: (S, q) => { const bs = S.bld.filter(b => b.o === 'p' && b.lv > 0 && !isOv(b.r)); if (!bs.length) { q.skip = 1; return; } const b = pick(S, bs); q.b = b.id; q.text = `${regionName(b.r)} ${BT[b.t].n}에서 큰 사고가 나 노동자들이 다쳤습니다.`; },
    choices: [{t: '보상하고 안전 설비를 고친다', d: '현금 −(매출 0.3달 치), 노사 관계 +6', need: (S, P) => revOf(P) * 0.3, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.3, '보상·안전 설비'); P.labor += 6; }},
      {t: '하청 탓으로 돌린다', d: '여론 −8, 노사 관계 −8', fx: (S, P) => { P.opinion -= 8; P.labor -= 8; }}]},
  {id: 'r_patent', p: 0.003, cond: (S, P) => yearF(S) >= 1990 && ['fab', 'phone', 'display', 'battery', 'electronics'].some(t => owns(S, P, t)), title: '해외 특허 소송',
    setup: (S, q) => { const ts = ['fab', 'phone', 'display', 'battery', 'electronics'].filter(t => owns(S, S.cos.p, t)); q.g = BT[pick(S, ts)].g; q.text = `외국 기업이 우리 ${GD[q.g].n}이(가) 특허를 침해했다며 소송을 냈습니다.`; },
    choices: [{t: '로열티를 내고 합의한다', d: '현금 −(매출 0.3달 치)', need: (S, P) => revOf(P) * 0.3, fx: (S, P) => cashHit(S, P, revOf(P) * 0.3, '특허 합의금')},
      {t: '끝까지 싸운다', d: '절반 확률로 이기고 브랜드 가치 상승, 지면 1년 동안 그 상품 가격 −10%', fx: (S, P, q) => { if (rng(S) < 0.5) { P.prosper += 4; logMsg(S, 'biz', '특허 소송에서 이겼습니다.'); } else { addMod(S, {id: 'patent_' + S.t, n: '특허 패소', co: 'p', months: 12, price: {[q.g]: -0.1}}); logMsg(S, 'warn', '특허 소송에서 졌습니다.'); } }}]},
  {id: 'r_recall', p: 0.003, cond: (S, P) => ['auto', 'phone', 'electronics'].some(t => owns(S, P, t)), title: '대규모 리콜',
    setup: (S, q) => { const ts = ['auto', 'phone', 'electronics'].filter(t => owns(S, S.cos.p, t)); q.g = BT[pick(S, ts)].g; q.text = `우리 ${GD[q.g].n}에서 결함이 발견되었습니다.`; },
    choices: [{t: '전량 리콜한다', d: '현금 −(매출 0.4달 치), 여론 +4', need: (S, P) => revOf(P) * 0.4, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.4, '리콜'); P.opinion += 4; }},
      {t: '부분 수리로 버틴다', d: '1년 동안 그 상품 가격 −8%, 여론 −6', fx: (S, P, q) => { addMod(S, {id: 'recall_' + S.t, n: '리콜 논란', co: 'p', months: 12, price: {[q.g]: -0.08}}); P.opinion -= 6; }}]},
  {id: 'r_jv', p: 0.003, cond: (S, P) => yearF(S) >= 1965 && yearF(S) < 1998 && P.rnd.tgt, title: '외국 기업의 합작 제안',
    setup: (S, q) => { q.text = `외국 기업이 기술을 주는 대신 합작 회사 지분을 달라고 합니다. 지금 연구 중인 "${TK[S.cos.p.rnd.tgt].n}"에 도움이 됩니다.`; },
    choices: [{t: '합작한다', d: '연구 진척 +35%, 총수 일가 지분 −3%p, 1년 동안 해당 업종 이익 일부 공유(번영도 −3)', fx: (S, P) => { P.rnd.prog += techCost(S, P, P.rnd.tgt) * 0.35; P.family = Math.max(5, P.family - 3); P.prosper -= 3; }}, {t: '독자 개발', d: '여론 +2', fx: (S, P) => { P.opinion += 2; }}]},
  {id: 'r_heir', p: 0.003, cond: (S, P) => yearF(S) >= 1995 && P.heirs.some(h => h.tr.includes('lavish')), title: '후계자 갑질 논란',
    setup: (S, q) => { const h = S.cos.p.heirs.find(x => x.tr.includes('lavish')); q.text = `후계 후보 ${h.n}의 막말과 갑질이 알려져 불매 운동 조짐이 보입니다.`; },
    choices: [{t: '경영에서 물러나게 한다', d: '그 후보는 후계에서 빠짐, 여론 +3', fx: (S, P) => { P.heirs = P.heirs.filter(x => !x.tr.includes('lavish')); P.opinion += 3; }},
      {t: '감싼다', d: '여론 −10, 1년 동안 소비재 가격 −3%', fx: (S, P) => { P.opinion -= 10; addMod(S, {id: 'boycott_' + S.t, n: '불매 운동', co: 'p', months: 12, price: {food: -0.03, apparel: -0.03, retail: -0.03, electronics: -0.03}}); }}]}
];
EVENTS2.forEach(e => { EVENTS.push(e); EVK[e.id] = e; });
RANDOM2.forEach(e => { RANDOM.push(e); RNK[e.id] = e; });
Object.assign(SPECIAL, SPECIAL2);
