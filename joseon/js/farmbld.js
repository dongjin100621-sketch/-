'use strict';
/* 조선 가문기 — 농지 시설(건설·증축), 가축(목축), 농서·농법
   제도·작물·농서의 연도는 실제를 따랐고, 값·효과·확률은 게임용 근사다. */

/* ── 시설 ── cost·days: 단계별(1·2·3단계), up: 해마다 유지비(단계당), dos: 지을 수 있는 도 */
const BLD = {
  gotgan: {n: '곳간', m: '창고', d: '곡식을 쌓아 둔다. 단계마다 해마다 묵는 곡식(3,000석 넘는 몫의 4%)이 4%씩 준다(최대 4분의 1)', cost: [60, 140, 300], days: [45, 75, 120], up: 2},
  banga: {n: '방앗간', n2: '정미소', y2: 1900, d: '연자방아·물레방아로 벼를 찧어 쌀로 낸다. 단계마다 이 고을 우리 몫 +4%', cost: [50, 120, 260], days: [40, 70, 110], up: 3},
  haeng: {n: '행랑채', d: '소작인·머슴이 머무는 집. 단계마다 고을 민심 +3/년, 직영 일손 20마지기 몫', cost: [40, 90, 180], days: [30, 50, 80], up: 2},
  oeyang: {n: '외양간', d: '소를 기른다. 단계마다 소 6마리. 소는 쟁기질로 소출을 늘리고 두엄을 낸다', cost: [30, 70, 150], days: [20, 40, 60], up: 1},
  uri: {n: '우리(돼지·닭)', d: '단계마다 돼지 10·닭 40마리. 새끼·달걀을 장에 판다', cost: [20, 50, 110], days: [15, 30, 45], up: 1},
  mokjang: {n: '목장', d: '말을 기른다. 단계마다 말 8마리. 제주·함경·평안에서 말이 잘 자란다', cost: [120, 260, 500], days: [90, 150, 240], up: 6, min: 80},
  jamsil: {n: '잠실·뽕밭', d: '뽕나무를 심고 누에를 쳐 명주를 짠다. 단계마다 명주 수입, 일손이 든다', cost: [50, 120, 250], days: [120, 150, 180], up: 3, dos: ['gg', 'cc', 'jl', 'gs', 'hh']},
  gwasu: {n: '과수원', d: '감·배·밤나무를 심는다. 심은 뒤 3년부터 열매(단계마다 수입)', cost: [60, 140, 280], days: [60, 90, 120], up: 2, grow: 36},
  yeom: {n: '염전', d: '바닷가에서 소금을 굽는다(자염). 1907년 이후 천일염. 단계마다 소금 수입', cost: [100, 220, 450], days: [90, 120, 180], up: 5, dos: ['jl', 'cc', 'gg', 'hh', 'pa', 'gs', 'gw', 'hg']},
  dang: {n: '농막·정자', d: '들일을 살피고 손님을 맞는다. 가주가 자주 들르면 관리가 좋아진다(본가에서 먼 땅의 새는 몫 −)', cost: [30, 80, 160], days: [30, 45, 60], up: 1}
};
const BLD_K = Object.keys(BLD);
const bldName = (S, k) => BLD[k].n2 && yearF(S) >= BLD[k].y2 ? BLD[k].n2 : BLD[k].n;

/* ── 가축 ── price·feed: 석/마리(해마다), prod: 해마다 수입(석/마리), cap: 시설 단계당 마릿수 */
const LIV = {
  ox: {n: '소', b: 'oeyang', cap: 6, price: 9, feed: 0.7, prod: 0, born: 0.22, d: '쟁기질: 소 한 마리가 15마지기를 갈아 그 땅 소출 +10%, 두엄으로 지력 회복'},
  pig: {n: '돼지', b: 'uri', cap: 10, price: 1.4, feed: 0.35, prod: 0.55, born: 0, d: '새끼를 쳐 판다'},
  chick: {n: '닭', b: 'uri', cap: 40, price: 0.12, feed: 0.03, prod: 0.05, born: 0, d: '달걀·병아리를 판다'},
  horse: {n: '말', b: 'mokjang', cap: 8, price: 16, feed: 1.2, prod: 2.4, born: 0, d: '망아지를 길러 판다. 전란 때 군마로 징발될 수 있다'}
};
/* ── 농서·농법 ── 한 번 익히면 집안 전체에 적용 */
const NONGBEOP = {
  jikseol: {n: '농사직설', y0: 1429, cost: 40, hak: 6, d: '세종 때(1429) 펴낸 우리 풍토의 농서. 논밭 소출 +5%'},
  sibi: {n: '시비법 개량', y0: 1500, cost: 60, hak: 7, d: '두엄·재·인분 거름을 제대로 쓴다. 지력 회복 두 배'},
  gyeonjong: {n: '견종법', y0: 1650, cost: 80, hak: 8, d: '밭이랑 골에 씨를 뿌린다(17세기 후반 이후 보급). 밭 소출 +12%'},
  sallim: {n: '산림경제', y0: 1715, cost: 80, hak: 8, d: '홍만선이 엮은 생활·농업 백과(18세기 초). 가축 수입 +20%, 과수원·잠실 +15%'},
  goguma: {n: '구황 작물(고구마·감자)', y0: 1765, cost: 60, hak: 6, d: '고구마는 1763년 조엄이 쓰시마에서 들여왔고, 감자는 19세기 초에 들어왔다. 흉년 피해 −30%'},
  imwon: {n: '임원경제지', y0: 1830, cost: 120, hak: 10, d: '서유구가 엮은 농업·생활 백과(19세기 전반). 모든 시설 효과 +10%'},
  sinsik: {n: '신식 농법', y0: 1906, cost: 200, hak: 8, d: '권업모범장(1906) 이후의 개량 품종·농법. 논밭 소출 +10%'},
  bihwa: {n: '화학 비료', y0: 1925, cost: 300, hak: 6, d: '금비(화학 비료)를 산다. 소출 +15%, 해마다 비룟값(마지기당 0.08석)'}
};
const hasTech = (S, k) => !!(S.est.tech && S.est.tech[k]);

function bldInit(S) {
  const E = S.est;
  E.bld = E.bld || {}; E.herd = E.herd || {}; E.bq = E.bq || []; E.tech = E.tech || {};
  if (E.lastLiv == null) E.lastLiv = 0;
}
const bldOf = (S, r) => (S.est.bld[r] = S.est.bld[r] || {});
const herdOf = (S, r) => (S.est.herd[r] = S.est.herd[r] || {ox: 0, pig: 0, chick: 0, horse: 0});
const lvOf = (S, r, k) => (S.est.bld[r] && S.est.bld[r][k]) || 0;
const effMul = S => hasTech(S, 'imwon') ? 1.1 : 1;
function bldOk(S, r, k) {
  const B = BLD[k], lv = lvOf(S, r, k);
  if (!S.est.land[r]) return '그 고을에 땅이 있어야 짓습니다';
  if (lv >= 3) return '더 늘릴 수 없습니다(3단계)';
  if (B.dos && !B.dos.includes(doOf(r))) return `${B.n}은(는) ${B.dos.map(z => DO_INFO[z].n).join('·')}에서만`;
  if (B.min && (S.est.land[r] || 0) < B.min) return `땅이 ${B.min}마지기 이상인 고을에만`;
  if (S.est.bq.some(q => q.r === r && q.k === k)) return '이미 짓고 있습니다';
  if (S.est.bq.length >= 3) return '공사는 한 번에 세 곳까지';
  return '';
}
// 짓기·늘리기(증축): 비용의 40%는 먼저, 나머지는 공사 동안 날마다
function startBuild(S, r, k) {
  const e = bldOk(S, r, k); if (e) return e;
  const lv = lvOf(S, r, k), B = BLD[k], cost = B.cost[lv], first = cost * 0.4;
  if (first > S.est.rice) return `곳간이 모자랍니다(먼저 ${fmtRice(S, first)})`;
  S.est.rice -= first;
  S.est.bq.push({r, k, lv: lv + 1, days: B.days[lv], prog: 0, cost, rest: cost - first});
  logMsg(S, 'est', `${regionName(r)}에 ${bldName(S, k)} ${lv ? `${lv + 1}단계 증축` : '짓기'}를 시작하다(약 ${Math.round(B.days[lv] / 30) || 1}개월, ${fmtRice(S, cost)}).`);
  return '';
}
function bldDay(S) {
  const E = S.est, m = monthOf(S.t);
  E.bq = E.bq.filter(q => {
    const sp = (m === 12 || m <= 1 ? 0.5 : m === 7 ? 0.7 : 1) * (S.war && S.war.dos.includes(doOf(q.r)) ? 0.3 : 1);
    const pay = q.rest / q.days * sp; E.rice -= pay; q.rest -= pay;
    q.prog += sp;
    if (q.prog >= q.days) {
      if (!E.land[q.r]) { logMsg(S, 'warn', `${regionName(q.r)} 땅을 잃어 ${bldName(S, q.k)} 공사가 멈추다.`); return false; }
      bldOf(S, q.r)[q.k] = q.lv;
      if (q.k === 'gwasu' && q.lv === 1) bldOf(S, q.r).gwT = S.t;
      logMsg(S, 'est', `${regionName(q.r)} ${bldName(S, q.k)} ${q.lv}단계 완공.`);
      return false;
    }
    return true;
  });
}
function demolish(S, r, k) { const b = bldOf(S, r); if (!b[k]) return '시설이 없습니다'; b[k]--; logMsg(S, 'est', `${regionName(r)} ${bldName(S, k)}을(를) 한 단계 헐다.`); capHerd(S, r); return ''; }
function capOf(S, r, a) { return lvOf(S, r, LIV[a].b) * LIV[a].cap; }
function capHerd(S, r) { const H0 = herdOf(S, r); Object.keys(LIV).forEach(a => { const c = capOf(S, r, a); if (H0[a] > c) { S.est.rice += (H0[a] - c) * LIV[a].price * 0.6; H0[a] = c; } }); }
function buyLiv(S, r, a, n) {
  const L = LIV[a], H0 = herdOf(S, r), cap = capOf(S, r, a);
  if (!cap) return `${BLD[L.b].n}이(가) 있어야 ${L.n}를 기릅니다`;
  n = Math.min(n, cap - H0[a]); if (n <= 0) return `${BLD[L.b].n}이 가득 찼습니다(${cap}마리)`;
  const c = n * L.price * livPriceMul(S); if (c > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= c; H0[a] += n; logMsg(S, 'est', `${regionName(r)}에 ${L.n} ${n}마리를 들이다(${fmtRice(S, c)}).`); return '';
}
function sellLiv(S, r, a, n) {
  const L = LIV[a], H0 = herdOf(S, r); n = Math.min(n, H0[a]); if (n <= 0) return `팔 ${L.n}가 없습니다`;
  // 우금령: 조선은 소 도축을 자주 금했다 — 소는 산 채로 팔아 값을 덜 받는다
  const v = n * L.price * livPriceMul(S) * (a === 'ox' && yearF(S) < 1894 ? 0.7 : 0.85);
  S.est.rice += v; H0[a] -= n; logMsg(S, 'est', `${regionName(r)}의 ${L.n} ${n}마리를 팔다(${fmtRice(S, v)}).`); return '';
}
const livPriceMul = S => lerpKeys([[1394, 0.9], [1600, 1.3], [1700, 1], [1850, 1.1], [1920, 1.4], [1950, 1.6]], yearF(S));
function learnTech(S, k) {
  const T = NONGBEOP[k]; if (!T) return '';
  if (hasTech(S, k)) return '이미 익혔습니다';
  if (yearF(S) < T.y0) return `${T.y0}년 이후`;
  const H0 = head(S); if (H0 && statOf(S, H0, 'hak') < T.hak) return `가주의 학문이 ${T.hak} 이상이어야 농서를 읽고 쓸 수 있습니다`;
  if (T.cost > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= T.cost; S.est.tech[k] = S.t + 1; logMsg(S, 'est', `${T.n}을(를) 들여 농사에 쓰기 시작하다.`); return '';
}

/* ── farm.js에 더하는 효과 ── */
// 소출 배수(논·밭)
function bldYield(S, r) {
  const n = S.est.land[r] || 0, H0 = S.est.herd[r];
  let mul = 1, bat = 1;
  if (H0 && H0.ox && n) mul *= 1 + 0.1 * Math.min(1, H0.ox * 15 / n);
  if (hasTech(S, 'jikseol')) mul *= 1.05;
  if (hasTech(S, 'sinsik')) mul *= 1.1;
  if (hasTech(S, 'bihwa')) mul *= 1.15;
  if (hasTech(S, 'gyeonjong')) bat *= 1.12;
  // 뽕밭·과수원·염전이 차지한 땅만큼 곡식 소출은 준다
  const used = (lvOf(S, r, 'jamsil') + lvOf(S, r, 'gwasu')) * 4;
  mul *= n ? Math.max(0.5, 1 - used / n) : 1;
  return {mul, bat};
}
// 우리 몫 배수
const bldIncMul = (S, r) => 1 + 0.04 * lvOf(S, r, 'banga') * effMul(S);
const bldLeakMul = (S, r) => 1 - 0.25 * lvOf(S, r, 'dang') * effMul(S);
const bldLabor = S => { let w = 0; for (const r in S.est.bld) w += lvOf(S, r, 'haeng') * 20 / 6; return w; };
const bldSpoil = S => { let lv = 0; for (const r in S.est.bld) lv += lvOf(S, r, 'gotgan'); return Math.max(0.75, 1 - 0.04 * lv * effMul(S)); };
const bldFam = S => hasTech(S, 'goguma') ? 0.7 : 1;

// 해마다(11월): 가축 번식·사료·수입, 시설 수입·유지비, 우역
function bldYear(S) {
  const E = S.est, y = yearF(S);
  let liv = 0, side = 0, feed = 0, up = 0;
  const lm = livPriceMul(S) * (hasTech(S, 'sallim') ? 1.2 : 1);
  const plague = rnd(S) < 0.04; // 우역(소 돌림병)
  for (const r in E.herd) {
    const H0 = E.herd[r]; if (!E.land[r]) { delete E.herd[r]; continue; }
    Object.keys(LIV).forEach(a => {
      const L = LIV[a]; if (!H0[a]) return;
      feed += H0[a] * L.feed;
      liv += H0[a] * L.prod * lm * (a === 'horse' && /제주/.test(DG[r].n) ? 1.4 : a === 'horse' && ['hg', 'pa'].includes(doOf(r)) ? 1.15 : 1);
      if (L.born) { const nb = Math.floor(H0[a] * L.born + rnd(S)); H0[a] = Math.min(capOf(S, r, a) || H0[a], H0[a] + nb); }
    });
    if (plague && H0.ox) { const d = Math.ceil(H0.ox * (0.3 + rnd(S) * 0.3)); H0.ox -= d; logMsg(S, 'warn', `우역(소 돌림병)이 돌아 ${regionName(r)}의 소 ${d}마리가 죽었다.`); }
    if (S.war && S.war.dos.includes(doOf(r)) && H0.horse && rnd(S) < 0.5) { const d = Math.ceil(H0.horse * 0.4); H0.horse -= d; logMsg(S, 'warn', `${S.war.n}: ${regionName(r)}의 말 ${d}마리를 군마로 징발당했다.`); }
  }
  for (const r in E.bld) {
    const b = E.bld[r]; if (!E.land[r]) { delete E.bld[r]; continue; }
    BLD_K.forEach(k => { if (b[k]) up += b[k] * BLD[k].up; });
    const em = effMul(S) * (hasTech(S, 'sallim') ? 1.15 : 1);
    // 부업 시설은 들인 돈의 한 해 10~14%쯤을 번다(유지비 별도)
    const inv = k => BLD[k].cost.slice(0, b[k] || 0).reduce((a, v) => a + v, 0);
    if (b.jamsil) side += inv('jamsil') * 0.12 * em * (S.cpx && S.cpx.cotton ? 0.5 + S.cpx.cotton * 0.5 : 1);
    if (b.gwasu && S.t - (b.gwT || 0) >= BLD.gwasu.grow) side += inv('gwasu') * 0.13 * em;
    if (b.yeom) side += inv('yeom') * (y >= 1907 ? 0.14 : 0.11) * effMul(S) * (S.war && S.war.dos.includes(doOf(r)) ? 0.4 : 1);
    if (b.haeng) { const f = fmOf(S, r); f.mood = clamp(f.mood + b.haeng * 3, 0, 100); }
  }
  if (hasTech(S, 'bihwa')) up += totalLand(S) * 0.08;
  const net = liv + side - feed - up;
  E.rice += net;
  E.lastLiv = net; E.lastLivD = {liv, side, feed, up};
  if (liv + side + feed + up > 1) logMsg(S, 'est', `목축·부업 결산: 가축 ${fmtRice(S, liv)} · 명주·과일·소금 ${fmtRice(S, side)} · 사료 −${fmtRice(S, feed)} · 시설 유지 −${fmtRice(S, up)}.`);
}
// 소 두엄: 소가 많은 고을은 지력 회복이 빠르다(1월)
function bldFert(S) {
  for (const r in S.est.land) {
    const f = fmOf(S, r), H0 = S.est.herd[r], n = S.est.land[r];
    let g = H0 && H0.ox ? Math.min(0.03, H0.ox * 15 / n * 0.03) : 0;
    if (hasTech(S, 'sibi') && f.fert < 1.1) g += f.manure ? 0.03 : 0.01;
    f.fert = Math.min(1.2, f.fert + g);
  }
}

// 가축·시설 값(재산에 넣는다)
function bldValue(S) {
  let v = 0;
  for (const r in S.est.herd) Object.keys(LIV).forEach(a => { v += (S.est.herd[r][a] || 0) * LIV[a].price * livPriceMul(S) * 0.8; });
  for (const r in S.est.bld) BLD_K.forEach(k => { for (let i = 0; i < (S.est.bld[r][k] || 0); i++) v += BLD[k].cost[i] * 0.5; });
  return v;
}
