'use strict';
/* 자본의 대륙 — 확장 콘텐츠
   ① 수주 입찰(연방·주 공공 공사, 군수, 해외 건설, 선박, 납품)  ② 산업 단지 조성(카운티에 우리 단지)
   ③ 대통령 수출상(1961년~ 해마다 수출 실적 시상)  ④ 업적  ⑤ 다른 기업 공장 인수 제안  ⑥ 역사·무작위 사건 추가
   역사 공사 이름은 실제 사업을 본뜬 것이며(연도는 근사), 수주 경쟁 결과는 게임 안에서 정해진다. */

/* ── ① 수주 입찰 ───────────────────────── */
// 역사 수주: y 공고 연도, t 필요한 업종, size 규모, months 공사 기간, ov 해외
const TENDERS = [
  {y: 1850, n: '파나마 지협 철도', t: 'construction', size: 0.8, months: 60, ov: 1, d: '골드러시 뒤 대서양과 태평양을 잇는 지협 철도(1855년 개통).'},
  {y: 1861, n: '북군 소총·탄약 납품', t: 'defense', size: 1.5, months: 36},
  {y: 1862, n: '철갑함 건조', t: 'shipyard', size: 0.8, months: 12, d: '남북 전쟁 중 해군이 철갑함을 서둘러 발주했다.'},
  {y: 1863, n: '대륙 횡단 철도 구간 공사', t: 'construction', size: 3, months: 72, d: '연방 정부가 땅과 채권으로 지원한 첫 대륙 횡단 철도(1869년 연결).'},
  {y: 1869, n: '이스트강 현수교', t: 'construction', size: 1.5, months: 150, d: '맨해튼과 브루클린을 잇는 강철 케이블 현수교(1883년 개통).'},
  {y: 1883, n: '강철 순양함 건조(신해군)', t: 'shipyard', size: 1, months: 36, d: '나무 군함을 강철 군함으로 바꾸는 해군 재건.'},
  {y: 1887, n: '해군 장갑판 공급', t: 'steel', size: 1.2, months: 48},
  {y: 1900, n: '뉴욕 첫 지하철 노선', t: 'construction', size: 1.5, months: 50},
  {y: 1904, n: '파나마 운하 장비·자재', t: 'machinery', size: 4, months: 120, ov: 1, d: '연방 정부가 직접 판 운하(1914년 개통). 굴착기·기관차·갑문 설비가 대량으로 필요했다.'},
  {y: 1917, n: '전시 상선 긴급 건조', t: 'shipyard', size: 3, months: 24},
  {y: 1917, n: '군용기·항공 엔진 생산', t: 'aircraft', size: 1.5, months: 24},
  {y: 1931, n: '볼더 협곡 댐', t: 'construction', size: 3, months: 60, d: '콜로라도강의 거대 콘크리트 댐(1936년 완공).'},
  {y: 1933, n: '테네시강 유역 댐 공사', t: 'construction', size: 3, months: 72},
  {y: 1933, n: '금문 해협 현수교', t: 'construction', size: 1.2, months: 52},
  {y: 1941, n: '표준 화물선 대량 건조', t: 'shipyard', size: 5, months: 48, d: '전시 해사 위원회가 표준 설계 화물선을 수천 척 발주했다.'},
  {y: 1941, n: '전시 폭격기 생산', t: 'aircraft', size: 5, months: 48},
  {y: 1942, n: '원자 폭탄 계획 시설', t: 'construction', size: 4, months: 36, d: '오크리지·핸퍼드·로스앨러모스 비밀 시설 공사.'},
  {y: 1948, n: '유럽 부흥 원조 물자', t: 'machinery', size: 2, months: 36, ov: 1},
  {y: 1956, n: '주간 고속도로 구간 공사', t: 'construction', size: 3, months: 48},
  {y: 1958, n: '대륙 간 탄도 미사일', t: 'defense', size: 3, months: 48},
  {y: 1961, n: '달 착륙 계획 발사체·우주선', t: 'aircraft', size: 6, months: 96},
  {y: 1966, n: '대형 제트 여객기 발주', t: 'aircraft', size: 2.5, months: 48},
  {y: 1974, n: '알래스카 횡단 송유관', t: 'construction', size: 4, months: 40},
  {y: 1975, n: '중동 산업 도시 건설', t: 'construction', size: 5, months: 60, ov: 1, d: '오일 머니로 발주된 사막 위 산업 도시.'},
  {y: 1983, n: '전략 방위 구상 연구', t: 'defense', size: 3, months: 60},
  {y: 1991, n: '보스턴 중앙 간선 지하화', t: 'construction', size: 5, months: 150},
  {y: 1991, n: '쿠웨이트 유정 복구', t: 'construction', size: 2, months: 18, ov: 1},
  {y: 2001, n: '차세대 통합 전투기 개발', t: 'aircraft', size: 6, months: 120},
  {y: 2003, n: '이라크 재건 공사', t: 'construction', size: 4, months: 36, ov: 1},
  {y: 2008, n: '우주 정거장 상업 화물 수송', t: 'aircraft', size: 1.5, months: 60},
  {y: 2009, n: '경기 부양 인프라 공사', t: 'construction', size: 3, months: 30},
  {y: 2013, n: '정보 기관 클라우드 구축', t: 'internet', size: 1, months: 60},
  {y: 2019, n: '국방부 통합 클라우드', t: 'internet', size: 3, months: 60},
  {y: 2020, n: '백신 대량 생산 사전 구매', t: 'pharma', size: 4, months: 18},
  {y: 2022, n: '반도체 공장 보조 사업', t: 'fab', size: 5, months: 48},
  {y: 2022, n: '전기차 배터리 장기 공급', t: 'battery', size: 4, months: 60},
  {y: 2022, n: '동맹국 지원 탄약 증산', t: 'defense', size: 3, months: 36},
  {y: 2024, n: 'AI 데이터 센터 건설', t: 'construction', size: 5, months: 24}
];
// 해마다 새로 나오는 일반 수주
const GENERIC_T = [
  {n: '연방·주 공공 건물·도로 공사', t: 'construction', from: 1836, to: 2027, size: [0.5, 1.5], months: [18, 36]},
  {n: '운하·항만·제방 공사', t: 'construction', from: 1836, to: 2027, size: [0.8, 2], months: [24, 48]},
  {n: '해외 플랜트 공사', t: 'construction', from: 1950, to: 2027, size: [1, 3], months: [24, 48], ov: 1},
  {n: '군함·상선 수주', t: 'shipyard', from: 1840, to: 2027, size: [0.8, 2.5], months: [18, 36]},
  {n: '기관차·산업 설비 납품', t: 'machinery', from: 1840, to: 2027, size: [0.6, 1.8], months: [18, 36]},
  {n: '군수품 납품', t: 'defense', from: 1836, to: 2027, size: [0.6, 2], months: [12, 36]},
  {n: '항공기 발주', t: 'aircraft', from: 1925, to: 2027, size: [0.8, 2.5], months: [24, 48]},
  {n: '해외 가전 납품', t: 'electronics', from: 1925, to: 1985, size: [0.5, 1.5], months: [12, 24], ov: 1},
  {n: '전신·전화·통신망 구축', t: 'telecom', from: 1850, to: 2027, size: [0.6, 1.5], months: [18, 36]},
  {n: '정부 전산·클라우드 구축', t: 'internet', from: 1995, to: 2027, size: [0.4, 1.2], months: [12, 30]},
  {n: '해외 철도 레일 공급', t: 'steel', from: 1875, to: 1960, size: [0.8, 2], months: [24, 48], ov: 1}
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
  else if (T.bid != null) logMsg(S, 'warn', `${W.C.n}이(가) ${T.n}을(를) 따냈습니다(${fmtMoney(T.value)}, 이익률 ${(W.m * 100).toFixed(0)}%). 우리 입찰은 떨어졌습니다.`);
  else if (T.value > tLevelRev(S, T.t) * T.months * 1.5) logMsg(S, 'ai', `${W.C.n}이(가) 대형 수주: ${T.n}(${fmtMoney(T.value)}).`, 1);
  S.won = S.won || []; S.won.push({t: S.t, n: T.n, o: W.C.id, v: T.value}); if (S.won.length > 40) S.won.shift();
}

/* ── ② 산업 단지 조성 ─────────────────────── */
function cxCost(S, P, r, t) { return Math.max(200, buildCost(S, P, t, r).cost * 2.5); }
function cxBlock(S, P, r, t) {
  if (yearF(S) < 1850) return '1850년부터 할 수 있습니다';
  if (isOv(r)) return '해외에는 조성할 수 없습니다';
  if (inComplex(r, t, yearF(S))) return '이미 이 업종의 산업 단지입니다';
  if (P.gov < 40) return '정부 관계 40 이상이어야 합니다';
  if (levelsOf2(S, 'p', t, r) < 3) return '이 카운티에 이 업종 공장이 3단계 이상 있어야 합니다';
  if ((S.cx || []).filter(c => c.own === 'p').length >= 4) return '우리 회사 산업 단지는 4곳까지입니다';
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
function buyAsk(S, b) { // 다른 기업이 받아들일 값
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
  if (yearF(S) >= 1914.8) { // 클레이턴법(1914) 뒤 경쟁 제한 인수 심사
    const g = BT[b.t].g; let mine = 0, all = 0;
    S.bld.forEach(x => { if (BT[x.t].g === g && !isOv(x.r)) { all += x.out; if (x.o === 'p' || x === b) mine += x.out; } });
    if (all > 0 && mine / all > 0.5) return '연방 거래 위원회·법무부가 막습니다(국내 점유율 50% 초과)';
  }
  return null;
}
function buyFactory(S, P, b) {
  if (buyBlock(S, P, b)) return false;
  const price = buyAsk(S, b), C = S.cos[b.o];
  C.cash += price; P.infl -= 15;
  acquire(S, P, b, price);
  S.ach = S.ach || {}; S.flags.mna = 1;
  logMsg(S, 'biz', `인수: ${C.n}의 ${regionName(b.r)} ${BT[b.t].n} ${b.lv}단계를 ${fmtMoney(price)}에 샀습니다.`);
  return true;
}

/* ── ③ 대통령 수출상 ④ 업적 ─────────────────── */
const EXPORT_TOWERS = [[0.1, '1억 달러'], [1, '10억 달러'], [5, '50억 달러'], [10, '100억 달러'], [30, '300억 달러'], [100, '1,000억 달러']]; // 10억 달러(2020년 가치) 단위
const ACH = [
  {id: 'ch5', n: '사업 다각화', d: '사업 인가 5개', f: (S, P) => P.ch.length >= 5},
  {id: 'ch12', n: '복합 기업', d: '사업 인가 12개', f: (S, P) => P.ch.length >= 12},
  {id: 'r10', n: '10대 기업', d: '기업 순위 10위 안', f: (S, P) => P.rank && P.rank <= 10},
  {id: 'r3', n: '3대 기업', d: '기업 순위 3위 안', f: (S, P) => P.rank && P.rank <= 3},
  {id: 'r1', n: '미국 최대 기업', d: '기업 순위 1위', f: (S, P) => P.rank === 1},
  {id: 'ipo', n: '증시 상장', d: '주식 상장', f: (S, P) => P.listed},
  {id: 'brand', n: '첫 브랜드', d: '브랜드 1개', f: (S, P) => Object.keys(P.brands).length >= 1},
  {id: 'brand3', n: '세계적 브랜드 기업', d: '브랜드 3개', f: (S, P) => Object.keys(P.brands).length >= 3},
  {id: 'ov', n: '다국적 기업', d: '해외 공장 보유', f: (S, P) => S.bld.some(b => b.o === 'p' && isOv(b.r) && b.lv > 0)},
  {id: 'rev1', n: '연 매출 10억 달러', d: '한 달 매출 약 8,300만 달러 이상', f: (S, P) => (P.f.rev || 0) * 12 >= 1e4},
  {id: 'rev10', n: '연 매출 100억 달러', d: '한 달 매출 약 8.3억 달러 이상', f: (S, P) => (P.f.rev || 0) * 12 >= 1e5},
  {id: 'rev100', n: '연 매출 1,000억 달러', d: '한 달 매출 약 83억 달러 이상', f: (S, P) => (P.f.rev || 0) * 12 >= 1e6},
  {id: 'gen3', n: '3대째 가문 경영', d: '3대째 창업 가문 대표', f: (S, P) => P.gen >= 3},
  {id: 'imf', n: '대공황을 넘다', d: '1940년까지 살아남기', f: (S, P) => yearF(S) >= 1940 && P.alive},
  {id: 'chip', n: '반도체 거인', d: '반도체 공장 10단계', f: (S, P) => levelsOf(S, 'p', 'fab') >= 10},
  {id: 'ship', n: '조선 거인', d: '조선소 10단계', f: (S, P) => levelsOf(S, 'p', 'shipyard') >= 10},
  {id: 'priv', n: '공공 자산 인수', d: '정부 자산 매각 입찰 승리', f: (S, P) => !!S.flags.privWon},
  {id: 'tow100', n: '수출 100억 달러', d: '연 수출 100억 달러', f: (S, P) => (P.tower || 0) >= 3},
  {id: 'cx', n: '우리 손으로 만든 단지', d: '산업 단지 조성', f: (S, P) => (S.cx || []).some(c => c.own === 'p')},
  {id: 'con5', n: '수주의 명가', d: '수주 5건 성공', f: (S, P) => (P.track || 0) >= 5},
  {id: 'mna', n: '인수 합병', d: '다른 기업 공장 인수', f: (S, P) => !!S.flags.mna},
  {id: 'nation', n: '전국 기업', d: '공장이 있는 카운티 25곳', f: (S, P) => new Set(S.bld.filter(b => b.o === 'p' && b.lv > 0 && !isOv(b.r)).map(b => b.r)).size >= 25},
  {id: 'coast', n: '대륙 횡단 기업', d: '대서양·태평양 연안 주 모두에 공장', f: (S, P) => { const zs = new Set(S.bld.filter(b => b.o === 'p' && b.lv > 0 && !isOv(b.r)).map(b => zoneOf(b.r))); return ['ca', 'or', 'wa'].some(z => zs.has(z)) && ['ny', 'ma', 'pa', 'nj', 'md', 'va'].some(z => zs.has(z)); }},
  {id: 'tech10', n: '기술 선도 기업', d: '자체 기술 10개', f: (S, P) => Object.keys(P.techs).length >= 10}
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
  // 12월: 대통령 수출상(1961년 제정, 해마다 시상)
  if (m === 11 && P.alive) {
    const usd = (P.expAcc || 0) / (B2U * 12); // 한 해 수출액(10만 달러) → 10억 달러
    P.expAcc = 0;
    if (y >= 1961) {
      let tier = -1; EXPORT_TOWERS.forEach(([v], i) => { if (usd >= v) tier = i; });
      if (tier >= 0) {
        const nw = tier > (P.tower == null ? -1 : P.tower);
        if (nw) { P.tower = tier; P.opinion += 3; P.infl += 10 * (tier + 1); }
        logMsg(S, 'biz', `대통령 수출상: 연 수출 ${EXPORT_TOWERS[tier][1]} 부문${nw ? '(처음 받음 — 여론·영향력 상승)' : ''}. 올해 수출 약 ${(usd * 10).toFixed(usd < 1 ? 2 : 0)}억 달러.`, !nw);
      }
    }
  }
  // 업적
  if (P.alive && S.t % 3 === 0) ACH.forEach(a => { if (!S.ach[a.id] && a.f(S, P)) { S.ach[a.id] = S.t; logMsg(S, 'biz', `업적: ${a.n} — ${a.d}`); } });
}

/* ── ⑥ 사건 추가 ───────────────────────── */
const EVENTS2 = [
  {id: 'e1845_texas', y: 1845, m: 12, title: '텍사스 병합', text: '텍사스 공화국이 미국의 28번째 주가 되었습니다. 목화 농장과 목축지가 넓어집니다.',
    on: S => addMod(S, {id: 'texas', n: '텍사스 병합', months: 60, dem: {cotton: 0.05, food: 0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1855_soo', y: 1855, m: 6, title: '수세인트마리 운하 개통', text: '슈피리어호와 휴런호 사이에 갑문이 열려 오대호 상류의 철광석·구리를 배로 실어 올 수 있게 되었습니다.',
    on: S => addMod(S, {id: 'soo', n: '수 운하', months: 360, wp: {ore: -0.06, metals: -0.03}}),
    choices: [{t: '오대호 연안에 부지를 확보한다', d: '현금 −(매출 0.5달 치), 6년 동안 클리블랜드·디트로이트·버펄로 건설비 −20%', need: (S, P) => revOf(P) * 0.5,
      fx: (S, P) => { cashHit(S, P, revOf(P) * 0.5, '부지 매입'); const cap = {}; ['oh-cleveland', 'mi-detroit', 'ny-buffalo'].forEach(u => (UD[u] || []).forEach(r => { cap[r] = -0.2; })); addMod(S, {id: 'sooland', n: '오대호 부지', co: 'p', months: 72, capexR: cap}); }}, {t: '확인', d: '철광석 국제 가격 −6%'}]},
  {id: 'e1866_cable', y: 1866, m: 7, title: '대서양 해저 전신 개통', text: '아일랜드와 뉴펀들랜드를 잇는 해저 케이블이 다시 놓여, 몇 주 걸리던 런던 소식이 몇 분 만에 옵니다.',
    on: S => addMod(S, {id: 'cable', n: '대서양 전신', months: 120, exp: {'*': 0.02}, dem: {finance: 0.05}}), choices: [{t: '확인', d: '수출 수요 +2%, 금융 수요 +5%'}]},
  {id: 'e1867_alaska', y: 1867, m: 3, title: '알래스카 매입', text: '미국이 러시아로부터 알래스카를 720만 달러에 샀습니다. "어리석은 짓"이라는 조롱도 나옵니다.', choices: [{t: '확인', d: ''}]},
  {id: 'e1883_zones', y: 1883, m: 11, title: '철도 표준 시간대', text: '철도 회사들이 도시마다 달랐던 시각을 네 개의 표준 시간대로 맞췄습니다. 열차 운행이 훨씬 정확해집니다.',
    on: S => addMod(S, {id: 'zones', n: '표준 시간대', months: 240, tp: {railroad: 0.03}}), choices: [{t: '확인', d: '철도 처리량 +3%'}]},
  {id: 'e1892_ellis', y: 1892, m: 1, title: '엘리스섬 이민국 개소', text: '뉴욕항 엘리스섬에 연방 이민국이 문을 열었습니다. 유럽에서 해마다 수십만 명이 건너와 공장 일손이 됩니다.',
    on: S => addMod(S, {id: 'ellis', n: '대이민', months: 240, dem: {'*': 0.02}}), choices: [{t: '확인', d: '내수 +2%'}]},
  {id: 'e1896_rfd', y: 1896, m: 10, title: '농촌 무료 우편 배달', text: '우체국이 농가까지 우편을 배달하기 시작했습니다. 우편 주문 상점의 카탈로그가 시골 구석까지 갑니다.',
    on: S => addMod(S, {id: 'rfd', n: '우편 주문 시대', months: 180, dem: {retail: 0.06, apparel: 0.03}}), choices: [{t: '확인', d: '유통 수요 +6%'}]},
  {id: 'e1906_food', y: 1906, m: 6, title: '순정 식품·의약품법', text: '정육 공장의 비위생을 고발한 소설이 큰 반향을 일으켜, 연방 정부가 식품·의약품을 검사하기 시작했습니다.',
    on: S => { addMod(S, {id: 'pfda', n: '식품 검사', months: 60, capex: {food: 0.05, pharma: 0.05}}); Object.values(S.cos).forEach(C => { if (owns(S, C, 'food')) C.opinion -= 3; }); },
    choices: [{t: '위생 설비를 고친다', d: '현금 −(매출 0.3달 치), 여론 +6', need: (S, P) => revOf(P) * 0.3, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.3, '위생 설비'); P.opinion += 6; }}, {t: '확인', d: '식품·제약 건설비 +5%'}]},
  {id: 'e1911_fire', y: 1911, m: 3, title: '뉴욕 셔츠 공장 화재', text: '문이 잠긴 의류 공장에 불이 나 노동자 146명이 숨졌습니다. 뉴욕주를 시작으로 공장 안전법이 잇따릅니다.',
    on: S => { addMod(S, {id: 'safety11', n: '공장 안전법', months: 60, capex: {garment: 0.06, spinning: 0.04}}); Object.values(S.cos).forEach(C => { if (owns(S, C, 'garment')) C.opinion -= 4; }); },
    choices: [{t: '전 공장 안전 점검', d: '현금 −(매출 0.3달 치), 여론 +6, 노사 관계 +5', need: (S, P) => revOf(P) * 0.3, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.3, '안전 점검'); P.opinion += 6; P.labor += 5; }}, {t: '확인', d: ''}]},
  {id: 'e1916_roads', y: 1916, m: 7, title: '연방 도로 지원법', text: '연방 정부가 주의 도로 포장 비용을 처음으로 나눠 내기 시작했습니다.',
    on: S => addMod(S, {id: 'roads16', n: '도로 포장', months: 120, dem: {cars: 0.05, construction: 0.05, cement: 0.04}}), choices: [{t: '확인', d: '자동차·건설 수요 +5%'}]},
  {id: 'e1927_flood', y: 1927, m: 4, title: '미시시피강 대홍수', text: '미시시피강 제방이 무너져 남부 7개 주가 물에 잠겼습니다. 연방 정부가 대규모 치수 사업에 나섭니다.',
    on: S => addMod(S, {id: 'flood27', n: '대홍수 복구', months: 36, dem: {construction: 0.05, cement: 0.05}, tp: {cottonfarm: -0.1}}), choices: [{t: '복구 성금을 낸다', d: '현금 −(매출 0.2달 치), 여론 +5', need: (S, P) => revOf(P) * 0.2, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.2, '수재 성금'); P.opinion += 5; }}, {t: '확인', d: ''}]},
  {id: 'e1927_flight', y: 1927, m: 5, title: '대서양 단독 무착륙 비행', text: '뉴욕에서 파리까지 혼자 비행기를 몬 조종사가 영웅이 되었습니다. 항공 투자 붐이 일어납니다.',
    on: S => addMod(S, {id: 'flight27', n: '항공 붐', months: 36, dem: {planes: 0.12, air: 0.08}}), choices: [{t: '확인', d: '항공기 수요 +12%'}]},
  {id: 'e1934_dust', y: 1934, m: 5, title: '더스트 볼', text: '가뭄과 모래 폭풍이 대평원을 덮쳐 농사를 망쳤습니다. 오클라호마·캔자스 농민들이 서부로 떠납니다.',
    on: S => addMod(S, {id: 'dust', n: '더스트 볼', months: 60, wp: {grain: 0.08}, tp: {food: -0.03}}), choices: [{t: '확인', d: '곡물 가격 +8%'}]},
  {id: 'e1936_dam', y: 1936, m: 10, title: '볼더 댐 발전 시작', text: '콜로라도강의 거대 댐에서 전기가 나와 로스앤젤레스·라스베이거스로 보내집니다.', on: S => addMod(S, {id: 'dam36', n: '수력 발전', months: 480, wp: {power: -0.04}}), choices: [{t: '확인', d: '전력 가격 −4%'}]},
  {id: 'e1938_flsa', y: 1938, m: 6, title: '공정 근로 기준법', text: '연방 최저 임금(시간당 25센트)과 주 44시간(1940년부터 40시간) 근무, 아동 노동 금지가 법으로 정해졌습니다.',
    on: S => { addMod(S, {id: 'flsa', n: '근로 기준법', months: 60, dem: {retail: 0.02}}); Object.values(S.cos).forEach(C => { C.labor += 2; }); }, choices: [{t: '확인', d: '노사 관계 +2'}]},
  {id: 'e1946_gi', y: 1946, m: 1, title: '제대 군인 주택 붐', text: '제대 군인 원호법의 주택 융자로 교외 주택이 폭발적으로 지어집니다.',
    on: S => addMod(S, {id: 'gi', n: '교외 주택 붐', months: 84, dem: {construction: 0.1, cars: 0.06, electronics: 0.05, retail: 0.04}}), choices: [{t: '확인', d: '건설 수요 +10%, 자동차·가전 수요 증가'}]},
  {id: 'e1947_taft', y: 1947, m: 6, title: '태프트·하틀리법', text: '의회가 대통령 거부권을 뒤집고 노조 활동을 제한하는 법을 통과시켰습니다. 주마다 노조 가입 강제를 금지할 수 있게 됩니다.',
    on: S => Object.values(S.cos).forEach(C => { C.labor -= 3; }), choices: [{t: '확인', d: '노사 관계 −3, 남부·서부 노동권법 주가 늘어남'}]},
  {id: 'e1952_tv', y: 1952, m: 4, title: '텔레비전 방송 허가 재개', text: '연방 통신 위원회가 4년 동안 묶어 둔 방송국 허가를 다시 내주기 시작했습니다. 전국에 TV 방송이 퍼집니다.',
    on: S => addMod(S, {id: 'tv52', n: 'TV 보급', months: 72, dem: {electronics: 0.12, content: 0.06}}), choices: [{t: '확인', d: '가전 수요 +12%'}]},
  {id: 'e1955_aflcio', y: 1955, m: 12, title: '양대 노총 통합', text: '미국 노동 총연맹과 산업별 조합 회의가 하나로 합쳤습니다. 조합원이 1,500만 명에 이릅니다.', on: S => Object.values(S.cos).forEach(C => { C.labor -= 3; }), choices: [{t: '확인', d: '노사 관계 −3'}]},
  {id: 'e1964_civil', y: 1964, m: 7, title: '민권법', text: '인종·피부색·종교·성별·출신국에 따른 고용 차별이 법으로 금지되었습니다.',
    choices: [{t: '채용·승진 제도를 고친다', d: '현금 −(매출 0.1달 치), 여론 +5', need: (S, P) => revOf(P) * 0.1, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.1, '인사 제도 개편'); P.opinion += 5; }}, {t: '확인', d: ''}]},
  {id: 'e1965_medicare', y: 1965, m: 7, title: '메디케어·메디케이드', text: '노인·저소득층 공공 의료 보험이 생겨 병원·약 수요가 크게 늡니다.', on: S => addMod(S, {id: 'medicare', n: '공공 의료 보험', months: 240, dem: {pharma: 0.08}}), choices: [{t: '확인', d: '제약 수요 +8%'}]},
  {id: 'e1978_air', y: 1978, m: 10, title: '항공 규제 완화법', text: '민간 항공 위원회가 정하던 항공 노선과 요금이 자유화됩니다. 싼 항공사가 생기고 오래된 항공사는 흔들립니다.',
    on: S => addMod(S, {id: 'airdereg', n: '항공 자유화', months: 120, dem: {air: 0.1}, tp: {airline: -0.03}}), choices: [{t: '확인', d: '항공 수요 +10%, 항공사 처리량 −3%'}]},
  {id: 'e1980_staggers', y: 1980, m: 10, title: '철도 규제 완화', text: '철도 운임 규제가 풀려 화물 철도가 다시 돈을 벌기 시작합니다.', on: S => addMod(S, {id: 'staggers', n: '철도 자유화', months: 240, tp: {railroad: 0.08}}), choices: [{t: '확인', d: '철도 처리량 +8%'}]},
  {id: 'e1986_tax', y: 1986, m: 10, title: '1986년 세제 개혁', text: '세율 구간이 줄고 부동산 절세 수단이 막혔습니다. 상업용 부동산 투자가 식습니다.', on: S => addMod(S, {id: 'tra86', n: '세제 개혁', months: 36, dem: {construction: -0.05}}), choices: [{t: '확인', d: '건설 수요 −5%'}]},
  {id: 'e1989_spill', y: 1989, m: 3, title: '알래스카 원유 유출 사고', text: '유조선이 좌초해 알래스카 바다에 원유가 쏟아졌습니다. 정유·석유 회사들을 보는 눈이 싸늘해집니다.',
    on: S => { addMod(S, {id: 'opa', n: '유조선 규제', months: 60, capex: {shipping: 0.04, refinery: 0.03}}); Object.values(S.cos).forEach(C => { if (['refinery', 'oilgas'].some(t => owns(S, C, t))) C.opinion -= 4; }); },
    choices: [{t: '환경 설비에 투자한다', d: '현금 −(매출 0.4달 치), 여론 +7', need: (S, P) => revOf(P) * 0.4, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.4, '환경 설비'); P.opinion += 7; }}, {t: '확인', d: '정유·석유 업종 여론 −4'}]},
  {id: 'e1996_telecom', y: 1996, m: 2, title: '1996년 통신법', text: '지역 전화·장거리·케이블 시장의 칸막이가 사라져 통신 회사들이 서로의 시장에 뛰어듭니다.', on: S => addMod(S, {id: 'tca96', n: '통신 자유화', months: 60, tp: {telecom: 0.05}, dem: {internet: 0.05}}), choices: [{t: '확인', d: ''}]},
  {id: 'e1999_y2k', y: 1999, m: 1, title: '2000년 문제 대비', text: '연도를 두 자리로 적은 옛 프로그램이 2000년에 멈출까 봐 기업들이 전산 시스템을 서둘러 고칩니다.', on: S => addMod(S, {id: 'y2k', n: 'Y2K 대비', months: 12, dem: {internet: 0.08, electronics: 0.04}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2002_sox', y: 2002, m: 7, title: '사베인스·옥슬리법', text: '대형 회계 부정이 잇따르자 상장 회사의 내부 통제와 회계 감사가 엄격해졌습니다.',
    choices: [{t: '내부 통제를 강화한다', d: '현금 −(매출 0.1달 치), 여론 +3, 번영도 +2', need: (S, P) => revOf(P) * 0.1, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.1, '내부 통제'); P.opinion += 3; P.prosper += 2; }}, {t: '확인', d: ''}]},
  {id: 'e2003_blackout', y: 2003, m: 8, title: '북동부 대정전', text: '오하이오에서 시작된 송전망 고장으로 5,000만 명이 하루 넘게 전기를 쓰지 못했습니다.', on: S => addMod(S, {id: 'blackout', n: '대정전', months: 1, tp: {'*': -0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'e2010_dodd', y: 2010, m: 7, title: '도드·프랭크법', text: '금융 위기 뒤 은행의 자기 자본·파생 상품 규제가 크게 강화되었습니다.', on: S => addMod(S, {id: 'dodd', n: '금융 규제 강화', months: 96, tp: {finance: -0.05}}), choices: [{t: '확인', d: '금융 처리량 −5%'}]},
  {id: 'e2012_sandy', y: 2012, m: 10, title: '허리케인 샌디', text: '허리케인이 뉴욕·뉴저지 해안을 덮쳐 지하철과 항구가 잠겼습니다.', on: S => { addMod(S, {id: 'sandy', n: '샌디 피해', months: 2, tp: {shipping: -0.1, finance: -0.03}}); addMod(S, {id: 'sandy2', n: '샌디 복구', months: 24, dem: {construction: 0.03}}); }, choices: [{t: '확인', d: ''}]},
  {id: 'e2022_ira', y: 2022, m: 8, title: '인플레이션 감축법', text: '전기차·배터리·태양광을 미국에서 만들면 세액 공제를 주는 법이 통과되었습니다.', on: S => addMod(S, {id: 'ira', n: '청정 에너지 세액 공제', months: 120, dem: {batteries: 0.15, cars: 0.03}, capex: {battery: -0.1}}), choices: [{t: '확인', d: '배터리 수요 +15%, 배터리 공장 건설비 −10%'}]},
  {id: 'e2023_svb', y: 2023, m: 3, title: '지역 은행 연쇄 파산', text: '실리콘밸리의 한 은행이 이틀 만에 예금이 빠져나가 무너지고, 지역 은행 몇 곳이 뒤따랐습니다.',
    on: S => { addMod(S, {id: 'svb', n: '은행 불안', months: 6, rate: 0.5, tp: {finance: -0.05}}); }, choices: [{t: '확인', d: '금리 +0.5%p'}]},
  {id: 'e2023_uaw', y: 2023, m: 9, title: '자동차 노조 동시 파업', text: '자동차 노조가 디트로이트 3사 공장에서 동시에 파업에 들어갔습니다.',
    on: S => Object.values(S.cos).forEach(C => { if (owns(S, C, 'auto')) { C.labor -= 6; if (C.id !== 'p') addMod(S, {id: 'uaw_' + C.id, n: '자동차 파업', co: C.id, strike: 'auto', months: 1}); } }),
    choices: [{t: '임금 25% 인상안을 받아들인다', d: '노사 관계 +10, 현금 −(매출 0.3달 치)', need: (S, P) => owns(S, P, 'auto') ? revOf(P) * 0.3 : 0, fx: (S, P) => { if (owns(S, P, 'auto')) { cashHit(S, P, revOf(P) * 0.3, '임금 인상'); P.labor += 10; } }},
      {t: '버틴다', d: '자동차 공장이 있으면 한 달 처리량 −35%', fx: (S, P) => { if (owns(S, P, 'auto')) addMod(S, {id: 'uaw_p', n: '자동차 파업', co: 'p', strike: 'auto', months: 1}); }}]}
];
const SPECIAL2 = {};
const RANDOM2 = [
  {id: 'r_local', p: 0.005, cond: (S, P) => totalLevels(S, 'p') >= 3, title: '주·카운티의 공장 유치 제안',
    setup: (S, q) => {
      const P = S.cos.p, yf = yearF(S);
      const cand = RIDS.filter(r => infraOf(r, yf) < 45 && urbanOf(r, yf) !== 'm');
      const ts = P.ch.filter(t => typeAvail(S, P, t));
      if (!cand.length || !ts.length) { q.skip = 1; return; }
      q.r = pick(S, cand); q.t = pick(S, ts.filter(t => regionOk(S, t, q.r)).concat([]));
      if (!q.t) { q.skip = 1; return; }
      q.text = `${regionName(q.r)}이(가) 재산세 감면과 부지 무상 제공을 내걸고 ${BT[q.t].n}을(를) 지어 달라고 합니다. 2년 안에 지으면 건설비가 30% 쌉니다.`;
    },
    choices: [{t: '제안을 받아들인다', d: '2년 동안 그 카운티 건설비 −30%, 정부 관계 +3', fx: (S, P, q) => { addMod(S, {id: 'local_' + S.t, n: regionName(q.r) + ' 유치 혜택', co: 'p', months: 24, capexR: {[q.r]: -0.3}}); P.gov += 3; }}, {t: '사양한다', d: ''}]},
  {id: 'r_accident', p: 0.003, cond: (S, P) => yearF(S) >= 1870 && totalLevels(S, 'p') >= 6, title: '산업 재해',
    setup: (S, q) => { const bs = S.bld.filter(b => b.o === 'p' && b.lv > 0 && !isOv(b.r)); if (!bs.length) { q.skip = 1; return; } const b = pick(S, bs); q.b = b.id; q.text = `${regionName(b.r)} ${BT[b.t].n}에서 큰 사고가 나 노동자들이 다쳤습니다.`; },
    choices: [{t: '보상하고 안전 설비를 고친다', d: '현금 −(매출 0.3달 치), 노사 관계 +6', need: (S, P) => revOf(P) * 0.3, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.3, '보상·안전 설비'); P.labor += 6; }},
      {t: '하청 탓으로 돌린다', d: '여론 −8, 노사 관계 −8', fx: (S, P) => { P.opinion -= 8; P.labor -= 8; }}]},
  {id: 'r_patent', p: 0.003, cond: (S, P) => ['fab', 'phone', 'display', 'battery', 'electronics', 'pharma'].some(t => owns(S, P, t)), title: '특허 소송',
    setup: (S, q) => { const ts = ['fab', 'phone', 'display', 'battery', 'electronics', 'pharma'].filter(t => owns(S, S.cos.p, t)); q.g = BT[pick(S, ts)].g; q.text = `경쟁 기업이 우리 ${GD[q.g].n}이(가) 특허를 침해했다며 연방 법원에 소송을 냈습니다.`; },
    choices: [{t: '로열티를 내고 합의한다', d: '현금 −(매출 0.3달 치)', need: (S, P) => revOf(P) * 0.3, fx: (S, P) => cashHit(S, P, revOf(P) * 0.3, '특허 합의금')},
      {t: '끝까지 싸운다', d: '절반 확률로 이기고 브랜드 가치 상승, 지면 1년 동안 그 상품 가격 −10%', fx: (S, P, q) => { if (rng(S) < 0.5) { P.prosper += 4; logMsg(S, 'biz', '특허 소송에서 이겼습니다.'); } else { addMod(S, {id: 'patent_' + S.t, n: '특허 패소', co: 'p', months: 12, price: {[q.g]: -0.1}}); logMsg(S, 'warn', '특허 소송에서 졌습니다.'); } }}]},
  {id: 'r_recall', p: 0.003, cond: (S, P) => yearF(S) >= 1966 && ['auto', 'phone', 'electronics'].some(t => owns(S, P, t)), title: '대규모 리콜',
    setup: (S, q) => { const ts = ['auto', 'phone', 'electronics'].filter(t => owns(S, S.cos.p, t)); q.g = BT[pick(S, ts)].g; q.text = `우리 ${GD[q.g].n}에서 결함이 발견되었습니다. 소비자 단체와 연방 안전 당국이 리콜을 요구합니다.`; },
    choices: [{t: '전량 리콜한다', d: '현금 −(매출 0.4달 치), 여론 +4', need: (S, P) => revOf(P) * 0.4, fx: (S, P) => { cashHit(S, P, revOf(P) * 0.4, '리콜'); P.opinion += 4; }},
      {t: '부분 수리로 버틴다', d: '1년 동안 그 상품 가격 −8%, 여론 −6', fx: (S, P, q) => { addMod(S, {id: 'recall_' + S.t, n: '리콜 논란', co: 'p', months: 12, price: {[q.g]: -0.08}}); P.opinion -= 6; }}]},
  {id: 'r_suit', p: 0.003, cond: (S, P) => yearF(S) >= 1960 && totalLevels(S, 'p') >= 8, title: '집단 소송',
    setup: (S, q) => { q.text = '소비자·투자자들이 우리 회사를 상대로 집단 소송을 냈습니다. 배심원 평결이 어떻게 나올지 알 수 없습니다.'; },
    choices: [{t: '합의한다', d: '현금 −(매출 0.3달 치)', need: (S, P) => revOf(P) * 0.3, fx: (S, P) => cashHit(S, P, revOf(P) * 0.3, '소송 합의금')},
      {t: '재판까지 간다', d: '60% 확률로 이김, 지면 현금 −(매출 1달 치)·여론 −6', fx: (S, P) => { if (rng(S) < 0.6) logMsg(S, 'biz', '집단 소송에서 이겼습니다.'); else { cashHit(S, P, revOf(P), '배심원 평결 배상금'); P.opinion -= 6; } }}]},
  {id: 'r_jv', p: 0.003, cond: (S, P) => yearF(S) >= 1860 && yearF(S) < 1940 && P.rnd.tgt, title: '유럽 기업의 기술 제휴 제안',
    setup: (S, q) => { q.text = `영국·독일 기업이 특허 사용권을 주는 대신 합작 회사 지분을 달라고 합니다. 지금 연구 중인 "${TK[S.cos.p.rnd.tgt].n}"에 도움이 됩니다.`; },
    choices: [{t: '제휴한다', d: '연구 진척 +35%, 창업 가문 지분 −3%p, 번영도 −3', fx: (S, P) => { P.rnd.prog += techCost(S, P, P.rnd.tgt) * 0.35; P.family = Math.max(5, P.family - 3); P.prosper -= 3; }}, {t: '독자 개발', d: '여론 +2', fx: (S, P) => { P.opinion += 2; }}]},
  {id: 'r_heir', p: 0.003, cond: (S, P) => yearF(S) >= 1900 && P.heirs.some(h => h.tr.includes('lavish')), title: '후계자 사생활 논란',
    setup: (S, q) => { const h = S.cos.p.heirs.find(x => x.tr.includes('lavish')); q.text = `후계 후보 ${h.n}의 사치와 추문이 신문 1면에 실렸습니다.`; },
    choices: [{t: '경영에서 물러나게 한다', d: '그 후보는 후계에서 빠짐, 여론 +3', fx: (S, P) => { P.heirs = P.heirs.filter(x => !x.tr.includes('lavish')); P.opinion += 3; }},
      {t: '감싼다', d: '여론 −10, 1년 동안 소비재 가격 −3%', fx: (S, P) => { P.opinion -= 10; addMod(S, {id: 'boycott_' + S.t, n: '불매 운동', co: 'p', months: 12, price: {food: -0.03, apparel: -0.03, retail: -0.03, electronics: -0.03}}); }}]}
];
EVENTS2.forEach(e => { EVENTS.push(e); EVK[e.id] = e; });
RANDOM2.forEach(e => { RANDOM.push(e); RNK[e.id] = e; });
Object.assign(SPECIAL, SPECIAL2);
