'use strict';
/* 한강의 기적 — 실제 역사: 재벌 그룹 총수 승계·이름 변경·계열 분리·부도·인수, 역대 정부와 정책, 세계 사건
   연도·인물·사건은 실제를 따르고(일부 월은 근사), 효과 수치는 게임용이다.
   그룹 성장과 순위는 게임 안에서 정해지므로 실제와 다를 수 있다. 플레이어 그룹의 자산은 이 대본이 건드리지 않는다. */

/* ── 공통 ─────────────────────────────── */
const REAL_TRAITS = ['engineer', 'merchant', 'networker', 'global', 'visionary', 'bulldozer', 'prudent', 'frugal', 'laborite', 'gentle'];
function realPerson(name, born, seed) { // 실존 인물: 특성은 중립적인 것 가운데 이름으로 고정해 고른다
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const a = REAL_TRAITS[Math.abs(h) % REAL_TRAITS.length], b = REAL_TRAITS[Math.abs(h >> 5) % REAL_TRAITS.length];
  return {n: name, born: born || null, f: false, tr: a === b ? [a] : [a, b], ab: 3 + (Math.abs(h >> 9) % 3), real: true};
}
function coLive(S, id) { const C = S.cos[id]; return C && C.alive && !C.dormant ? C : null; }
function hNewCo(S, d) { // 계열 분리·민영화로 새로 생기는 그룹
  if (S.cos[d.id]) { const C = S.cos[d.id]; if (!C.alive) { C.alive = true; C.dormant = false; C.dead = null; } return C; }
  const C = newCompany(S, {id: d.id, n: d.n, color: d.color, ai: true, hq: d.hq || 'k11020', agg: d.agg || 0.8, plan: d.plan || [], cash: d.cash || 500});
  C.ceo = d.ceo ? realPerson(d.ceo[0], d.ceo[1]) : realPerson('전문 경영인', null);
  C.real = true; C.script = true; C.heirs = []; C.gov = 55; C.prosper = 60; C.infl = 60;
  TECHS.forEach(T => { if (yearF(S) >= T.ai) C.techs[T.id] = S.t; });
  S.cos[d.id] = C;
  return C;
}
// from 그룹의 types 업종 공장을 to로 넘긴다(frac: 넘기는 비율). to가 'gov'면 채권단·정부 관리, 'foreign'이면 외국 기업에 팔려 사라진다
function hMove(S, from, to, types, frac, tag) {
  const F = S.cos[from]; if (!F || from === 'p') return 0;
  let moved = 0;
  S.bld.filter(b => b.o === from && types.includes(b.t) && (b.lv > 0 || b.q.length)).forEach(b => {
    let n = b.lv;
    if (frac != null && frac < 1) n = Math.max(1, Math.round(b.lv * frac));
    if (n <= 0) return;
    if (to === 'foreign') { b.lv -= n; b.book = (b.book || 0) * (b.lv / Math.max(1, b.lv + n)); if (b.lv <= 0 && !b.q.length) S.bld.splice(S.bld.indexOf(b), 1); moved += n; return; }
    const T = S.cos[to]; if (!T) return;
    if (!T.ch.includes(b.t)) T.ch.push(b.t);
    if (n >= b.lv) { b.o = to; b.q = []; b.qc = 0; b.acc = 0; if (tag) b.ex = tag; b.loss = 0; }
    else {
      const per = (b.book || 0) / Math.max(1, b.lv);
      b.lv -= n; b.book = per * b.lv;
      const nb = addBuilding(S, to, b.t, b.r, n, false); nb.book = (nb.book || 0) + per * n; nb.pm = Math.max(nb.pm || 0, b.pm); if (tag) nb.ex = tag;
    }
    moved += n;
  });
  if (frac == null || frac >= 1) { F.ch = F.ch.filter(t => !types.includes(t)); F.mono = F.mono.filter(t => !types.includes(t)); }
  return moved;
}
function hMoveTag(S, tag, to) { // 채권단이 맡아 둔 공장(tag)을 새 주인에게
  let n = 0; const T = S.cos[to]; if (!T) return 0;
  S.bld.filter(b => b.o === 'gov' && b.ex === tag).forEach(b => { b.o = to; if (!T.ch.includes(b.t)) T.ch.push(b.t); n += b.lv; });
  return n;
}
function hDebt(S, from, to, share) { const F = S.cos[from], T = S.cos[to]; if (!F || !T) return; const d = F.bank * share; F.bank -= d; T.bank += d; }
// 그룹 해체: fate = {업종: 'gov'|'foreign'|그룹id}, 나머지는 경매(플레이어 입찰 가능)·다른 그룹 인수
function hDissolve(S, id, why, fate, tagp) {
  const C = coLive(S, id); if (!C) return false;
  fate = fate || {};
  for (const t in fate) hMove(S, id, fate[t], [t], 1, (tagp || id) + ':' + t);
  C.bank = 0; C.policy = 0; C.curb = 0; C.usd = 0; C.bonds = [];
  collapse(S, C, why);
  return true;
}
function hLog(S, m) { logMsg(S, 'hist', m); }
// 대본상 무너지지 않는 실제 그룹이 게임 속에서 빚에 몰리면 해체 대신 채권단 주도 구조 조정(워크아웃)을 한다
function hRestructure(S, C) {
  const list = S.bld.filter(b => b.o === C.id && b.lv > 0).sort((a, b) => (a.margin || 0) - (b.margin || 0));
  let target = bookOf(S, C) * 0.2, got = 0;
  for (const b of list) { if (target <= 0) break; const per = levelBook(S, b), n = Math.min(b.lv, Math.max(1, Math.ceil(target / Math.max(1, per)))); got += sellLevels(S, b, n, per * n * 0.5); target -= per * n; }
  repay(S, C, Math.max(0, got));
  const conv = C.bank * 0.5; C.bank -= conv; C.policyR = (C.policyR * C.policy + Math.max(2, S.nat.rate - 3) * conv) / Math.max(1e-9, C.policy + conv); C.policy += conv;
  if (C.cash < 0) { C.policy += -C.cash; C.cash = 0; }
  C.distress = 0; C.prosper = Math.max(10, C.prosper - 15); C.gov -= 5;
  logMsg(S, 'hist', `${C.n}그룹이 유동성 위기로 채권단 공동 관리(워크아웃)에 들어갔습니다. 계열사 일부를 팔고 빚을 출자 전환합니다.`);
}

// 공장이 하나도 없는 실제 그룹(분리 직후 등): 계획 업종에서 작은 공장을 새로 짓는다
function hSeed(S, C) {
  const ts = C.ch.filter(t => typeAvail(S, C, t)).concat((C.plan || []).map(p => p[1]).filter(t => yearF(S) >= 0 && typeAvail(S, C, t)));
  const t = ts[0]; if (!t) return;
  if (!C.ch.includes(t)) C.ch.push(t);
  const r = bestRegion(S, C, t, true); if (!r) return;
  addBuilding(S, C.id, t, r, 2, true);
  C.cash = Math.max(C.cash, 200);
}
// 실제보다 지나치게 커진 그룹은 계열사 일부를 실제보다 작은 그룹에 판다(역사적 인수·합병의 흐름)
function hDrift(S) {
  if (S.t % 3 !== 1) return;
  const big = Object.values(S.cos).filter(C => C.ai && C.real && C.alive && !C.dormant && (C.hm || 1) <= 0.45);
  big.forEach(C => {
    const bs = S.bld.filter(b => b.o === C.id && b.lv >= 3 && !isOv(b.r)).sort((a, b) => (a.margin || 0) - (b.margin || 0));
    for (const b of bs) {
      const buyers = Object.values(S.cos).filter(X => X.ai && X.real && X.alive && !X.dormant && X.id !== C.id && (X.hm || 1) >= 1.25 && (X.ch.includes(b.t) || (X.plan || []).some(p => p[1] === b.t)));
      if (!buyers.length) continue;
      buyers.sort((a, c) => (c.hm || 1) - (a.hm || 1));
      const X = buyers[0], n = Math.max(1, Math.round(b.lv * 0.25)), per = levelBook(S, b), price = per * n * 0.85;
      if (X.cash + Math.max(0, creditLimit(S, X) - debtOf(X)) * 0.5 < price) continue;
      if (X.cash < price) borrow(S, X, price - X.cash);
      X.cash -= price; C.cash += price;
      if (!X.ch.includes(b.t)) X.ch.push(b.t);
      b.lv -= n; b.book = per * b.lv;
      const nb = addBuilding(S, X.id, b.t, b.r, n, false); nb.book = (nb.book || 0) + price; nb.pm = Math.max(nb.pm || 0, b.pm);
      logMsg(S, 'ai', `${X.n}그룹이 ${C.n}그룹의 ${regionName(b.r)} ${BT[b.t].n} ${n}단계를 ${fmtMoney(price)}에 인수했습니다.`, 1);
      break;
    }
  });
}

/* ── 그룹 이름·총수(AI_GROUPS의 names·ceos) ─────────────── */
function histNames(S) {
  const yf = yearF(S);
  AI_GROUPS.forEach(a => {
    const C = S.cos[a.id]; if (!C || !C.alive) return;
    if (a.names) { let nm = a.n; a.names.forEach(([y, n]) => { if (yf >= y) nm = n; }); if (C.n !== nm && !C.renamed) { if (C.n && S.t > 0) hLog(S, `${C.n}그룹이 이름을 ${nm}(으)로 바꿨습니다.`); C.n = nm; } }
    if (a.ceos) {
      let cur = null; a.ceos.forEach(c => { if (yf >= c[0]) cur = c; });
      if (cur && (!C.ceo || C.ceo.n !== cur[1])) {
        const old = C.ceo && C.ceo.n;
        C.ceo = realPerson(cur[1], cur[2]); C.heirs = [];
        if (old && S.t > 0) { C.gen = (C.gen || 1) + 1; hLog(S, `${C.n}그룹: ${old}에서 ${cur[1]} 체제로(${C.gen}대).`); }
      }
    }
  });
}

// 옛 저장(가상 그룹 시절): 같은 id의 그룹을 실제 그룹으로 바꾸고, 없는 실제 그룹을 더한다
function histMigrate(S) {
  const yf = yearF(S);
  AI_GROUPS.forEach(a => {
    let C = S.cos[a.id];
    if (!C) {
      C = newCompany(S, {id: a.id, n: a.n, color: a.color, ai: true, hq: a.hq, agg: a.agg, plan: a.plan, from: a.from, cash: a.cash || 600});
      C.ceo = realPerson(a.ceos[0][1], a.ceos[0][2]);
      S.cos[a.id] = C;
      if (a.from && a.from > yf) { C.alive = false; C.dormant = true; }
      else { (a.start || []).forEach(([t]) => { if (!C.ch.includes(t)) C.ch.push(t); }); hSeed(S, C); }
    }
    if (!C.real) { C.n = a.names ? a.names.filter(x => yf >= x[0]).pop()[1] : a.n; C.color = a.color; C.plan = a.plan; C.heirs = []; }
    C.real = true; C.script = !!a.ceos;
  });
  S.flags.hist = S.flags.hist || {};
  CORP_SCRIPT.forEach(e => { if (yf >= e.y) S.flags.hist[e.id] = S.flags.hist[e.id] || S.t; });
  HIST_BUILDS.forEach((h, i) => { if (yf >= h[0]) S.flags.hist['hb' + i] = S.flags.hist['hb' + i] || S.t; });
}

/* ── 기업사 대본 ─────────────────────────────
   y: 연도(소수 = 월), id: 한 번만 실행, fn: 실행, t: 기록 문구(없으면 fn이 남긴다), pop: 사건 창으로 알릴지 */
const CORP_SCRIPT = [
  {y: 1980.95, id: 'c_yugong', t: '정부가 국영 석유 회사(유공)를 선경에 넘겼습니다.', fn: S => { if (!S.flags.privWon_refinery && coLive(S, 'hwarang')) hMove(S, 'gov', 'hwarang', ['refinery'], 1); }},
  {y: 1985.15, id: 'c_kukje', pop: 1, title: '국제그룹 해체', t: '정부 주도로 재계 7위 국제그룹이 해체되었습니다. 계열사는 다른 그룹에 넘어갑니다.', fn: S => hDissolve(S, 'kukje', '정부 주도 해체(1985)')},
  {y: 1991.9, id: 'c_shinsegae', t: '신세계가 삼성에서 분리되기 시작했습니다(1997년 완료).', fn: S => { if (coLive(S, 'baekdu')) { hNewCo(S, {id: 'shinsegae', n: '신세계', color: '#c9a25a', hq: 'k11020', ceo: ['이명희', 1943], plan: [[1993, 'retail'], [2010, 'hotel']]}); hMove(S, 'baekdu', 'shinsegae', ['retail'], 1); hDebt(S, 'baekdu', 'shinsegae', 0.04); } }},
  {y: 1993.45, id: 'c_cj', t: '제일제당이 삼성에서 독립했습니다(CJ, 1996년 계열 분리 완료).', fn: S => { if (coLive(S, 'baekdu')) { hNewCo(S, {id: 'cj', n: 'CJ', color: '#e2624a', hq: 'k11020', ceo: ['이재현', 1960], plan: [[1995, 'content'], [1999, 'retail'], [2011, 'shipping'], [2010, 'pharma']]}); hMove(S, 'baekdu', 'cj', ['food'], 1); hDebt(S, 'baekdu', 'cj', 0.06); } }},
  {y: 1994.05, id: 'c_sktel', t: '선경이 한국이동통신을 인수했습니다.', fn: S => { const C = coLive(S, 'hwarang'); if (C) { if (!C.ch.includes('telecom')) C.ch.push('telecom'); hMove(S, 'gov', 'hwarang', ['telecom'], 0.4); } }},
  {y: 1997.07, id: 'c_hanbo', pop: 1, title: '한보철강 부도', t: '당진 제철소에 5조 원 넘게 빌려 쓴 한보그룹이 부도났습니다. 정경 유착 의혹으로 정국이 흔들립니다.', fn: S => hDissolve(S, 'hanbo', '당진 제철소 과잉 투자(1997년 1월)', {steel: 'gov'})},
  {y: 1997.55, id: 'c_kia', pop: 1, title: '기아 부도 유예', t: '재계 8위 기아그룹이 부도 유예 협약에 들어갔습니다(10월 법정 관리). 대기업 연쇄 부도가 외환 위기로 번집니다.', fn: S => hDissolve(S, 'kia', '부도 유예(1997년 7월)', {auto: 'gov', machinery: 'gov'})},
  {y: 1998.0, id: 'c_obbeer', t: '두산이 OB맥주를 외국 맥주 회사에 팔았습니다.', fn: S => { if (coLive(S, 'doosan')) hMove(S, 'doosan', 'foreign', ['food'], 0.7); }},
  {y: 1998.95, id: 'c_kia2', t: '현대가 기아자동차를 인수했습니다.', fn: S => { if (coLive(S, 'cheonghae')) hMoveTag(S, 'kia:auto', 'cheonghae'); }},
  {y: 1999.05, id: 'c_lgsemi', pop: 1, title: '빅딜: LG반도체 → 현대전자', t: '정부 주도 사업 맞교환으로 LG반도체가 현대전자에 넘어갔습니다.', fn: S => { if (coLive(S, 'nuri') && coLive(S, 'cheonghae')) hMove(S, 'nuri', 'cheonghae', ['fab'], 1); }},
  {y: 1999.65, id: 'c_daewoo', pop: 1, title: '대우그룹 해체', t: '재계 2위 대우그룹이 빚 89조 원을 감당하지 못하고 워크아웃에 들어갔습니다. 계열사는 채권단 관리로 넘어갑니다.',
    fn: S => hDissolve(S, 'daewoo', '워크아웃(1999년 8월)', {auto: 'foreign', shipyard: 'gov', construction: 'gov', machinery: 'gov', garment: 'gov', electronics: 'gov', finance: 'gov', defense: 'gov'})},
  {y: 2000.45, id: 'c_samsungcar', t: '삼성자동차가 프랑스 자동차 회사에 팔렸습니다.', fn: S => { if (coLive(S, 'baekdu')) hMove(S, 'baekdu', 'foreign', ['auto'], 1); }},
  {y: 2000.7, id: 'c_hyundai_split', pop: 1, title: '현대 계열 분리', t: '"왕자의 난" 끝에 현대자동차가 현대그룹에서 떨어져 나갔습니다. 현대그룹(건설·상선·전자)은 정몽헌, 현대자동차그룹은 정몽구가 이끕니다.',
    fn: S => { const C = coLive(S, 'cheonghae'); if (!C) return; hNewCo(S, {id: 'hyundaigrp', n: '현대', color: '#55b89e', hq: 'k11010', ceo: ['정몽헌', 1948], plan: []}); hMove(S, 'cheonghae', 'hyundaigrp', ['construction', 'shipping', 'fab', 'finance'], 1); hDebt(S, 'cheonghae', 'hyundaigrp', 0.3); C.n = '현대자동차'; C.renamed = true; }},
  {y: 2000.8, id: 'c_posco', t: '국영 제철소가 완전히 민영화되어 포스코가 독립 기업이 되었습니다.', fn: S => { if (S.flags.privWon_steel) return; const C = hNewCo(S, {id: 'posco', n: '포스코', color: '#5e7da6', hq: 'k37011', ceo: ['유상부', 1942], agg: 0.8, plan: [[2010, 'garment'], [2010, 'battery']]}); hMove(S, 'gov', 'posco', ['steel'], 1); C.ch = C.ch.filter((t, i, a) => a.indexOf(t) === i); }},
  {y: 2001.35, id: 'c_hdec', t: '현대건설이 채권단 관리에 들어갔습니다.', fn: S => { if (coLive(S, 'hyundaigrp')) hMove(S, 'hyundaigrp', 'gov', ['construction'], 1, 'hdec'); }},
  {y: 2001.6, id: 'c_hynix', t: '현대전자(하이닉스)가 현대그룹에서 떨어져 채권단 관리로 넘어갔습니다.', fn: S => { if (coLive(S, 'hyundaigrp')) hMove(S, 'hyundaigrp', 'gov', ['fab'], 1, 'hynix'); }},
  {y: 2001.8, id: 'c_hanjung', t: '두산이 한국중공업(발전 설비)을 인수했습니다.', fn: S => { const C = coLive(S, 'doosan'); if (!C) return; if (!C.ch.includes('machinery')) C.ch.push('machinery'); addBuilding(S, 'doosan', 'machinery', mainSite('k38112', 'machinery'), 6, true); C.cash -= 3000; }},
  {y: 2002.15, id: 'c_hhi', t: '현대중공업이 현대에서 계열 분리했습니다(최대 주주 정몽준).', fn: S => { if (!coLive(S, 'cheonghae')) return; hNewCo(S, {id: 'hhi', n: '현대중공업', color: '#2b8a7a', hq: 'k26030', ceo: ['정몽준', 1951], plan: [[2010, 'petrochem']]}); hMove(S, 'cheonghae', 'hhi', ['shipyard', 'machinery'], 1); hDebt(S, 'cheonghae', 'hhi', 0.2); }},
  {y: 2002.4, id: 'c_kt', t: '국영 통신 회사가 완전히 민영화되어 KT가 되었습니다.', fn: S => { if (S.flags.privWon_telecom) return; hNewCo(S, {id: 'kt', n: 'KT', color: '#e84c4c', hq: 'k31023', ceo: ['이용경', 1943], agg: 0.7, plan: [[2005, 'internet'], [2010, 'finance']]}); hMove(S, 'gov', 'kt', ['telecom'], 1); }},
  {y: 2003.3, id: 'c_hyundaigrp_ceo', t: '현대그룹 정몽헌 회장이 세상을 떠나 현정은 회장이 그룹을 맡았습니다.', fn: S => { const C = coLive(S, 'hyundaigrp'); if (C) C.ceo = realPerson('현정은', 1955); }},
  {y: 2003.85, id: 'c_ls', t: 'LG에서 전선·산전 계열이 떨어져 LS그룹이 되었습니다.', fn: S => { const L = coLive(S, 'nuri'); if (!L) return; const C = hNewCo(S, {id: 'ls', n: 'LS', color: '#5a7fd0', hq: 'k31023', ceo: ['구자홍', 1946], plan: []}); C.ch.push('machinery'); addBuilding(S, 'ls', 'machinery', mainSite('k31210', 'machinery'), 3, true); L.cash -= 1500; }},
  {y: 2004.8, id: 'c_hsteel', t: '현대자동차그룹이 한보철강(당진)을 인수했습니다.', fn: S => { if (coLive(S, 'cheonghae')) { const n = hMoveTag(S, 'hanbo:steel', 'cheonghae'); if (n) hLog(S, '당진 제철소가 현대제철이 됩니다.'); } }},
  {y: 2005.0, id: 'c_gs', pop: 1, title: 'GS 계열 분리', t: '57년 동안 함께하던 구씨·허씨 동업이 끝나 정유·유통·건설이 GS그룹으로 독립했습니다.', fn: S => { if (!coLive(S, 'nuri')) return; hNewCo(S, {id: 'gs', n: 'GS', color: '#4bb3a0', hq: 'k11140', ceo: ['허창수', 1948], plan: [[2010, 'hotel']]}); hMove(S, 'nuri', 'gs', ['refinery', 'retail', 'construction'], 1); hDebt(S, 'nuri', 'gs', 0.3); }},
  {y: 2005.3, id: 'c_dhi', t: '두산이 대우종합기계를 인수했습니다.', fn: S => { if (coLive(S, 'doosan')) hMoveTag(S, 'daewoo:machinery', 'doosan'); }},
  {y: 2005.5, id: 'c_hanjin_split', t: '한진그룹이 한진중공업·한진해운·메리츠(금융)로 나뉘었습니다.', fn: S => { if (!coLive(S, 'taebaek')) return;
    hNewCo(S, {id: 'hanjinhi', n: '한진중공업', color: '#7aa3d0', hq: 'k21030', ceo: ['조남호', 1951], plan: []}); hMove(S, 'taebaek', 'hanjinhi', ['shipyard', 'construction'], 1);
    hNewCo(S, {id: 'hanjinship', n: '한진해운', color: '#3f6fa6', hq: 'k11190', ceo: ['조수호', 1954], plan: []}); hMove(S, 'taebaek', 'hanjinship', ['shipping'], 0.7);
    hMove(S, 'taebaek', 'foreign', ['finance'], 1); }},
  {y: 2006.9, id: 'c_dwec', t: '금호아시아나가 대우건설을 인수했습니다.', fn: S => { if (coLive(S, 'kumho')) { hMoveTag(S, 'daewoo:construction', 'kumho'); S.cos.kumho.cash -= 4000; } }},
  {y: 2006.85, id: 'c_hanjinship_ceo', t: '한진해운: 조수호 회장 별세로 최은영 회장 체제.', fn: S => { const C = coLive(S, 'hanjinship'); if (C) C.ceo = realPerson('최은영', 1962); }},
  {y: 2009.95, id: 'c_kumho', pop: 1, title: '금호아시아나 워크아웃', t: '대우건설·대한통운 인수 때 진 빚에 금호아시아나그룹이 워크아웃에 들어갑니다. 대우건설은 산업은행으로 넘어갑니다.',
    fn: S => { const C = coLive(S, 'kumho'); if (!C) return; hMove(S, 'kumho', 'gov', ['construction'], 1, 'dwec2'); C.distress = 2; C.bank *= 0.7; }},
  {y: 2010.2, id: 'c_kumhopc', t: '금호석유화학이 금호아시아나에서 떨어져 나갔습니다(박찬구).', fn: S => { if (!coLive(S, 'kumho')) return; hNewCo(S, {id: 'kumhopc', n: '금호석유화학', color: '#a5c95a', hq: 'k11010', ceo: ['박찬구', 1948], plan: []}); hMove(S, 'kumho', 'kumhopc', ['petrochem'], 1); }},
  {y: 2010.7, id: 'c_dwint', t: '포스코가 대우인터내셔널(종합 상사)을 인수했습니다.', fn: S => { if (coLive(S, 'posco')) hMoveTag(S, 'daewoo:garment', 'posco'); }},
  {y: 2011.3, id: 'c_hdec2', t: '현대자동차그룹이 현대건설을 인수했습니다.', fn: S => { if (coLive(S, 'cheonghae')) hMoveTag(S, 'hdec', 'cheonghae'); }},
  {y: 2012.1, id: 'c_hynix2', pop: 1, title: 'SK, 하이닉스 인수', t: 'SK텔레콤이 채권단으로부터 하이닉스반도체를 인수했습니다. SK하이닉스가 됩니다.', fn: S => { if (coLive(S, 'hwarang')) { hMoveTag(S, 'hynix', 'hwarang'); S.cos.hwarang.cash -= 6000; } }},
  {y: 2014.9, id: 'c_hanjinship2', t: '대한항공이 경영난에 빠진 한진해운을 다시 맡았습니다.', fn: S => { const C = coLive(S, 'hanjinship'); if (C) C.ceo = realPerson('조양호', 1949); }},
  {y: 2015.45, id: 'c_samsunghanwha', pop: 1, title: '삼성·한화 빅딜', t: '삼성이 방산(테크윈·탈레스)과 석유화학(종합화학·토탈)을 한화에 넘겼습니다.', fn: S => { if (coLive(S, 'baekdu') && coLive(S, 'hanwha')) { hMove(S, 'baekdu', 'hanwha', ['defense', 'petrochem'], 1); S.cos.hanwha.cash -= 5000; } }},
  {y: 2017.1, id: 'c_hanjinship3', pop: 1, title: '한진해운 파산', t: '국내 1위·세계 7위 해운사였던 한진해운이 법원에서 파산 선고를 받았습니다. 배와 노선이 흩어집니다.', fn: S => hDissolve(S, 'hanjinship', '파산(2017년 2월)')},
  {y: 2023.4, id: 'c_dsme', pop: 1, title: '한화, 대우조선해양 인수', t: '산업은행 관리 아래 있던 대우조선해양이 한화에 팔려 한화오션이 되었습니다.', fn: S => { if (coLive(S, 'hanwha')) { hMoveTag(S, 'daewoo:shipyard', 'hanwha'); S.cos.hanwha.cash -= 2000; } }},
  {y: 2022.2, id: 'c_hdhyundai', t: '현대중공업그룹이 HD현대로 이름을 바꿨습니다.', fn: S => { const C = coLive(S, 'hhi'); if (C) C.n = 'HD현대'; }},
  {y: 2024.95, id: 'c_asiana', pop: 1, title: '대한항공, 아시아나항공 인수 완료', t: '4년에 걸친 기업 결합 심사 끝에 대한항공이 아시아나항공을 자회사로 편입했습니다.', fn: S => { if (coLive(S, 'kumho') && coLive(S, 'taebaek')) hMove(S, 'kumho', 'taebaek', ['airline'], 1); }}
];
// 해마다 바뀌는 KT·포스코 대표(전문 경영인)
const PRO_CEOS = {
  posco: [[2000.8, '유상부', 1942], [2003.2, '이구택', 1946], [2009.1, '정준양', 1948], [2014.2, '권오준', 1950], [2018.6, '최정우', 1957], [2024.2, '장인화', 1955]],
  kt: [[2002.4, '이용경', 1943], [2005.7, '남중수', 1955], [2009.0, '이석채', 1945], [2014.0, '황창규', 1953], [2020.2, '구현모', 1964], [2023.7, '김영섭', 1959]],
  hhi: [[2002.15, '정몽준', 1951]],
  gs: [[2005.0, '허창수', 1948], [2019.95, '허태수', 1957]],
  ls: [[2003.85, '구자홍', 1946], [2013.0, '구자열', 1953], [2022.0, '구자은', 1964]],
  cj: [[1993.45, '이재현', 1960]],
  shinsegae: [[1991.9, '이명희', 1943]],
  kumhopc: [[2010.2, '박찬구', 1948]]
};
function histMonth(S) {
  const yf = yearF(S);
  S.flags.hist = S.flags.hist || {};
  CORP_SCRIPT.forEach(e => {
    if (yf < e.y || S.flags.hist[e.id]) return;
    S.flags.hist[e.id] = S.t;
    try { e.fn(S); } catch (err) { /* 대본 실패는 무시 */ }
    if (e.t) hLog(S, e.t);
    if (e.pop && S.cos.p && S.cos.p.alive) S.queue.push({id: 'hist_corp', title: e.title || '재계 소식', text: e.t});
  });
  for (const id in PRO_CEOS) {
    const C = coLive(S, id); if (!C) continue;
    let cur = null; PRO_CEOS[id].forEach(c => { if (yf >= c[0]) cur = c; });
    if (cur && C.ceo.n !== cur[1]) C.ceo = realPerson(cur[1], cur[2]);
  }
  histNames(S);
  histBuilds(S);
  histCalibrate(S);
  hDrift(S);
}

/* ── 실제 대형 투자(공장 터) ─────────────────────────────
   [연도, 그룹, 업종, 시군구 이름, 단계, 설명] — 그 그룹이 살아 있고 업종 인가가 있으면 그 자리에 공장이 선다(비용은 그룹이 낸다) */
const HIST_BUILDS = [
  [1964.5, 'cheonghae', 'cement', '단양군', 3, '현대건설 단양 시멘트 공장'],
  [1968.9, 'cheonghae', 'auto', '울산 북구', 3, '현대자동차 울산 공장'],
  [1969.9, 'baekdu', 'electronics', '수원 영통구', 3, '삼성전자 수원 공장'],
  [1974.5, 'cheonghae', 'shipyard', '울산 동구', 5, '현대조선 울산 조선소(1974년 6월 준공)'],
  [1975.5, 'nuri', 'electronics', '구미시', 3, '금성사 구미 공장'],
  [1976.5, 'kia', 'auto', '광명시', 3, '기아 소하리 공장(브리사)'],
  [1977.5, 'nuri', 'petrochem', '여수시', 3, '럭키 여천 석유화학'],
  [1979.0, 'baekdu', 'shipyard', '거제시', 3, '삼성조선 거제 조선소'],
  [1979.3, 'lotte', 'hotel', '서울 중구', 2, '롯데호텔 서울'],
  [1979.6, 'baekdu', 'hotel', '서울 중구', 1, '신라호텔'],
  [1981.0, 'daewoo', 'shipyard', '거제시', 4, '대우조선 옥포 조선소'],
  [1983.9, 'baekdu', 'fab', '용인 기흥구', 3, '삼성 기흥 반도체(64K D램)'],
  [1985.5, 'cheonghae', 'fab', '이천시', 2, '현대전자 이천 공장'],
  [1992.5, 'baekdu', 'fab', '용인 기흥구', 4, '삼성 기흥 D램 증설(세계 1위)'],
  [1995.5, 'nuri', 'display', '구미시', 2, 'LG LCD 구미'],
  [1996.0, 'hanbo', 'steel', '당진시', 6, '한보철강 당진 제철소'],
  [1998.0, 'baekdu', 'auto', '부산 강서구', 2, '삼성자동차 부산 신호 공장'],
  [2004.5, 'baekdu', 'display', '아산시', 5, '삼성 탕정 LCD 단지'],
  [2006.5, 'nuri', 'display', '파주시', 4, 'LG필립스 LCD 파주'],
  [2010.0, 'hangyeol', 'pharma', '인천 연수구', 3, '셀트리온 송도 공장'],
  [2010.5, 'cheonghae', 'steel', '당진시', 6, '현대제철 당진 고로'],
  [2011.5, 'nuri', 'battery', '청원군', 3, 'LG화학 오창 배터리'],
  [2015.5, 'hwarang', 'fab', '이천시', 4, 'SK하이닉스 이천 M14'],
  [2017.0, 'lotte', 'hotel', '서울 송파구', 3, '롯데월드타워'],
  [2017.5, 'baekdu', 'fab', '평택시', 6, '삼성 평택 반도체 1라인'],
  [2018.5, 'baekdu', 'pharma', '인천 연수구', 4, '삼성바이오로직스 송도'],
  [2018.8, 'hwarang', 'fab', '청주 흥덕구', 3, 'SK하이닉스 청주 M15'],
  [2019.5, 'baekdu', 'fab', '화성시', 4, '삼성 화성 EUV 라인'],
  [2023.5, 'baekdu', 'fab', '평택시', 5, '삼성 평택 3라인'],
  [2025.2, 'hwarang', 'fab', '용인 처인구', 3, 'SK하이닉스 용인 클러스터 1기']
];
const UNIT_BY_NAME = {}; for (const id in MAP.units) UNIT_BY_NAME[MAP.units[id].n] = id;
function histBuilds(S) {
  const yf = yearF(S);
  HIST_BUILDS.forEach((h, i) => {
    const key = 'hb' + i;
    if (yf < h[0] || S.flags.hist[key]) return;
    S.flags.hist[key] = S.t;
    const C = coLive(S, h[1]), u = UNIT_BY_NAME[h[3]]; if (!C || !u) return;
    if (!C.ch.includes(h[2])) C.ch.push(h[2]);
    if (!typeAvail(S, C, h[2])) { TECHS.forEach(T => { if (yf >= T.ai) C.techs[T.id] = S.t; }); if (!typeAvail(S, C, h[2])) return; }
    const r = mainSite(u, h[2]); if (!r || !regionOk(S, h[2], r)) return;
    const b = addBuilding(S, C.id, h[2], r, h[4], true);
    const cost = (b.book || 0) * h[4] / Math.max(1, b.lv) * 0.6;
    if (C.cash < cost) borrow(S, C, cost - C.cash);
    C.cash -= cost;
    logMsg(S, 'ai', `${h[5]}: ${C.n}그룹이 ${regionName(r)}에 ${BT[h[2]].n} ${h[4]}단계를 세웠습니다.`, 1);
  });
}

/* ── 그룹 규모 보정 ─────────────────────────────
   공정거래위원회 대기업 집단 자산 총액(조 원, 지정 연도 기준, 근사)을 바탕으로 한 실제 순서에 AI 그룹이 느슨하게 따라가도록
   투자 의욕(hm)을 조절한다. 플레이어가 시장을 차지하면 실제와 다른 결과가 나올 수 있다. */
const HIST_ASSETS = {
  1962: {baekdu: 1.0, nuri: 0.5, taebaek: 0.25, cheonghae: 0.3, hwarang: 0.15, hanwha: 0.25, doosan: 0.3, kukje: 0.25, kia: 0.15, kumho: 0.1},
  1975: {baekdu: 3, cheonghae: 3, nuri: 2.5, daewoo: 1.5, taebaek: 1.2, hwarang: 0.8, hanwha: 0.9, kukje: 0.8, doosan: 0.6, kia: 0.6, lotte: 0.7, kumho: 0.4, hanbo: 0.1},
  1987: {cheonghae: 8.0, daewoo: 7.9, baekdu: 5.6, nuri: 5.5, taebaek: 2.6, hwarang: 2.0, hanwha: 1.8, lotte: 1.6, kia: 1.3, doosan: 1.2, kumho: 1.0, hanbo: 0.5},
  1996: {cheonghae: 53, baekdu: 51, nuri: 38, daewoo: 35, hwarang: 23, taebaek: 14, kia: 14, hanwha: 11, lotte: 7.7, kumho: 7.5, doosan: 6.4, hanbo: 5, shinsegae: 2, cj: 3},
  2007: {baekdu: 129, cheonghae: 66, hwarang: 60, nuri: 52, lotte: 40, posco: 32, kt: 27, gs: 25, kumho: 22, taebaek: 22, hhi: 21, hanwha: 21, doosan: 17, shinsegae: 13, cj: 11, ls: 10, hyundaigrp: 10, hanjinship: 6, hanjinhi: 4, ieum: 2, hangyeol: 1},
  2017: {baekdu: 363, cheonghae: 218, hwarang: 170, nuri: 112, lotte: 110, posco: 79, gs: 62, hanwha: 58, hhi: 55, shinsegae: 33, kt: 31, doosan: 30, taebaek: 29, cj: 27, ls: 22, hyundaigrp: 12, kumho: 11.6, kakao: 10, ieum: 6.6, hangyeol: 8.6, kumhopc: 5, hanjinhi: 4},
  2024: {baekdu: 566, hwarang: 350, cheonghae: 281, nuri: 180, posco: 137, lotte: 130, hanwha: 112, hhi: 85, gs: 81, shinsegae: 61, kt: 47, cj: 41, taebaek: 37, kakao: 50, ls: 36, doosan: 26, ieum: 33, hangyeol: 30, hyundaigrp: 13, kumhopc: 13, kumho: 5, hanjinhi: 3}
};
const HA_Y = Object.keys(HIST_ASSETS).map(Number);
function histTarget(id, yf) {
  let a = null, b = null;
  HA_Y.forEach(y => { if (HIST_ASSETS[y][id] != null) { if (y <= yf) a = y; else if (b == null) b = y; } });
  if (a == null && b == null) return null;
  if (a == null) return HIST_ASSETS[b][id];
  if (b == null) return HIST_ASSETS[a][id];
  const k = (yf - a) / (b - a);
  return Math.exp(Math.log(HIST_ASSETS[a][id]) * (1 - k) + Math.log(HIST_ASSETS[b][id]) * k);
}
function histCalibrate(S) {
  const yf = yearF(S), list = [];
  for (const id in S.cos) {
    const C = S.cos[id]; if (!C.ai || C.state || !C.alive || C.dormant) continue;
    const tg = histTarget(id, yf); if (tg == null) { C.hm = 1; continue; }
    list.push({C, tg, a: Math.max(1, bookOf(S, C) + Math.max(0, C.cash))});
  }
  const st = list.reduce((x, o) => x + o.tg, 0), sa = list.reduce((x, o) => x + o.a, 0);
  list.forEach(o => {
    const r = (o.tg / st) / Math.max(1e-6, o.a / sa);
    o.C.hm = clamp(Math.pow(r, 0.6), 0.4, 2.2);
    // 크게 뒤처진 그룹: 모델에 없는 계열사 이익이 들어온다고 보고 목표와의 차이를 조금씩 메운다(현금이 이미 많으면 주지 않는다)
    if (r > 1.4) { const gap = (o.tg / st) * sa - o.a; if (gap > 0 && o.C.cash < Math.max(50, ((o.C.f || {}).rev || 0) * 4)) o.C.cash += gap * 0.006; }
  });
}

/* ── 역대 정부와 정책 ─────────────────────────────
   stance: biz(친기업 −1~1), reform(재벌 개혁 0~1), labor(노동 친화 0~1). policies: 그 정부 동안 걸리는 효과(y0~y1 생략 시 임기 내내) */
const GOVS = [
  {from: 1948.6, n: '이승만 정부', pres: '이승만', party: '자유당', stance: {biz: 0, reform: 0, labor: 0}, desc: '원조 경제와 수입 대체. 부정 선거로 4·19 혁명이 일어난다.',
    policies: [{n: '원조 경제', d: '원면·밀가루·설탕 원조 물자 가공 산업 우대', mod: {tp: {food: 0.05, spinning: 0.05}}}]},
  {from: 1960.33, n: '허정 과도 정부', pres: '허정', party: '과도 정부', stance: {biz: 0, reform: 0.2, labor: 0.2}, desc: '4·19 뒤 석 달 동안의 과도 정부.', policies: []},
  {from: 1960.65, n: '장면 내각', pres: '윤보선(대통령)·장면(국무총리)', party: '민주당', stance: {biz: 0.1, reform: 0.4, labor: 0.3}, desc: '내각 책임제. 경제 개발 계획을 준비하지만 정국이 불안하다.',
    policies: [{n: '경제 제일주의', d: '건설 수요 +4%', mod: {dem: {construction: 0.04}}}]},
  {from: 1961.37, n: '군사 정부', pres: '박정희(국가재건최고회의 의장)', party: '군정', stance: {biz: 0.2, reform: 0.7, labor: -0.5}, desc: '5·16 군사 정변. 부정 축재 처리, 통화 개혁, 제1차 경제 개발 5개년 계획.',
    policies: [{n: '제1차 경제 개발 5개년 계획', d: '시멘트·비료·정유 처리량 +6%', mod: {tp: {cement: 0.06, fertilizer: 0.06, refinery: 0.06}}}]},
  {from: 1963.96, n: '박정희 정부(제3공화국)', pres: '박정희', party: '민주공화당', stance: {biz: 0.6, reform: 0.2, labor: -0.6}, desc: '수출 주도 공업화. 한일 국교 정상화와 베트남 파병으로 외자를 들여온다.',
    policies: [{n: '수출 드라이브', d: '수출 수요 +6%', mod: {exp: {'*': 0.06}}}, {n: '외자 도입·정책 금융', d: '금리 −1%p', mod: {rate: -1}}]},
  {from: 1972.8, n: '유신 체제(제4공화국)', pres: '박정희', party: '민주공화당', stance: {biz: 0.7, reform: 0.1, labor: -0.9}, desc: '10월 유신. 중화학 공업화와 강한 노동 통제, 8·3 사채 동결.',
    policies: [{n: '중화학 공업화', d: '제철·조선·기계·석유화학·전자 처리량 +6%', mod: {tp: {steel: 0.06, shipyard: 0.06, machinery: 0.06, petrochem: 0.06, electronics: 0.06}}, y0: 1973},
      {n: '수출 100억 달러 목표', d: '수출 수요 +5%', mod: {exp: {'*': 0.05}}, y1: 1978}]},
  {from: 1979.82, n: '최규하 과도 정부', pres: '최규하', party: '과도 정부', stance: {biz: 0, reform: 0.3, labor: 0}, desc: '10·26 뒤 과도 정부. 12·12 군사 반란으로 실권이 신군부로 넘어간다.', policies: []},
  {from: 1980.67, n: '전두환 정부(제5공화국)', pres: '전두환', party: '민주정의당', stance: {biz: 0.3, reform: 0.5, labor: -0.7}, desc: '물가 안정과 긴축, 중화학 투자 조정과 부실기업 정리. 정치 자금 요구가 많다.',
    policies: [{n: '안정화 정책', d: '물가 상승률 −2%p', mod: {infl: -2}, y1: 1984}, {n: '산업 합리화', d: '해운·건설 처리량 −5%(부실 정리)', mod: {tp: {shipping: -0.05, construction: -0.05}}, y0: 1984, y1: 1987},
      {n: '반도체·정보 산업 육성', d: '반도체·전자 처리량 +5%', mod: {tp: {fab: 0.05, electronics: 0.05}}, y0: 1983}]},
  {from: 1988.15, n: '노태우 정부(제6공화국)', pres: '노태우', party: '민주정의당·민주자유당', stance: {biz: 0.3, reform: 0.4, labor: 0.3}, desc: '민주화와 노동 운동, 북방 정책, 주택 200만 호 건설.',
    policies: [{n: '주택 200만 호', d: '건설·시멘트 수요 +12%', mod: {dem: {construction: 0.12, cement: 0.1}}, y0: 1989, y1: 1993}, {n: '토지 공개념', d: '건설비 +4%', mod: {capex: {'*': 0.04}}, y0: 1990},
      {n: '북방 정책', d: '수출 수요 +3%(소련·중국·동유럽)', mod: {exp: {'*': 0.03}}, y0: 1990}]},
  {from: 1993.15, n: '김영삼 정부(문민정부)', pres: '김영삼', party: '민주자유당·신한국당', stance: {biz: 0.4, reform: 0.4, labor: 0.1}, desc: '금융 실명제, 세계화와 OECD 가입, 금융 자유화. 임기 말 외환 위기.',
    policies: [{n: '세계화·금융 자유화', d: '외화 차입·해외 투자 쉬움(국가 위험 −0.5%p는 금융 계열에 반영)', mod: {exp: {'*': 0.03}}}, {n: '신경제 계획', d: '첨단 산업 처리량 +4%', mod: {tpCat: {high: 0.04}}}]},
  {from: 1998.15, n: '김대중 정부(국민의 정부)', pres: '김대중', party: '새정치국민회의·새천년민주당', stance: {biz: 0.1, reform: 0.9, labor: 0.4}, desc: 'IMF 구조 조정: 부채 비율 200%, 빅딜, 워크아웃. 벤처·정보 통신 육성, 햇볕 정책.',
    policies: [{n: '부채 비율 200% 지침', d: '부채 비율이 200%를 넘는 그룹은 정부 관계가 달마다 깎인다', mod: {}, debt200: 1}, {n: '벤처·정보화', d: '인터넷·콘텐츠·통신 처리량 +8%', mod: {tp: {internet: 0.08, content: 0.08, telecom: 0.05}}},
      {n: '신용 카드 활성화', d: '유통·금융 수요 +6%', mod: {dem: {retail: 0.06, finance: 0.06}}, y0: 1999, y1: 2003}]},
  {from: 2003.15, n: '노무현 정부(참여정부)', pres: '노무현', party: '새천년민주당·열린우리당', stance: {biz: 0.1, reform: 0.6, labor: 0.5}, desc: '국가 균형 발전(행정 수도·혁신 도시), 부동산 규제, 한미 FTA 추진.',
    policies: [{n: '국가 균형 발전', d: '수도권 밖 건설비 −8%, 수도권 +6%', mod: {}, balance: 1}, {n: '부동산 규제', d: '건설 수요 −5%', mod: {dem: {construction: -0.05}}, y0: 2005}]},
  {from: 2008.15, n: '이명박 정부', pres: '이명박', party: '한나라당·새누리당', stance: {biz: 0.9, reform: 0.1, labor: -0.2}, desc: '"비즈니스 프렌들리", 4대강 사업, 녹색 성장, 고환율 정책, 원전 수출.',
    policies: [{n: '비즈니스 프렌들리', d: '사업 인가 영향력 −15%', mod: {}, charter: -0.15}, {n: '4대강 사업', d: '건설·시멘트·철강 수요 +10%', mod: {dem: {construction: 0.1, cement: 0.1, steel: 0.04}}, y0: 2009, y1: 2012.9},
      {n: '고환율 정책', d: '실질 환율 지수 +0.04(수출 유리)', mod: {fx: 0.04}, y1: 2010}, {n: '녹색 성장', d: '배터리 처리량 +6%', mod: {tp: {battery: 0.06}}}]},
  {from: 2013.15, n: '박근혜 정부', pres: '박근혜', party: '새누리당', stance: {biz: 0.6, reform: 0.4, labor: 0}, desc: '창조 경제, 경제 민주화(일감 몰아주기 규제). 국정 농단으로 탄핵.',
    policies: [{n: '창조 경제', d: '인터넷·콘텐츠 처리량 +5%', mod: {tp: {internet: 0.05, content: 0.05}}}, {n: '일감 몰아주기 규제', d: '본사 비용 +5%(총수 일가 지분 30% 넘는 그룹)', mod: {}, insider: 1}]},
  {from: 2017.2, n: '황교안 권한대행', pres: '황교안(권한대행)', party: '권한대행', stance: {biz: 0.3, reform: 0.3, labor: 0}, desc: '탄핵 인용 뒤 두 달 동안의 권한대행 체제.', policies: []},
  {from: 2017.36, n: '문재인 정부', pres: '문재인', party: '더불어민주당', stance: {biz: 0, reform: 0.7, labor: 0.9}, desc: '소득 주도 성장(최저 임금 인상), 주 52시간, 탈원전, 소재·부품·장비 자립, 한국판 뉴딜.',
    policies: [{n: '소득 주도 성장', d: '소비재 수요 +3%, 임금 상승(경제 계열 반영)', mod: {dem: {food: 0.03, retail: 0.03, apparel: 0.03}}}, {n: '탈원전', d: '전력 가격 +4%', mod: {wp: {power: 0.04}}},
      {n: '소재·부품·장비 자립', d: '석유화학·반도체·기계 처리량 +5%', mod: {tp: {petrochem: 0.05, fab: 0.05, machinery: 0.05}}, y0: 2019.6}, {n: '한국판 뉴딜', d: '인터넷·배터리 처리량 +6%', mod: {tp: {internet: 0.06, battery: 0.06}}, y0: 2020.5}]},
  {from: 2022.36, n: '윤석열 정부', pres: '윤석열', party: '국민의힘', stance: {biz: 0.8, reform: 0.2, labor: -0.2}, desc: '규제 완화, 원전 복원, 방산 수출, 법인세 인하. 2024년 12월 비상계엄과 탄핵.',
    policies: [{n: '원전 복원', d: '전력 가격 −3%', mod: {wp: {power: -0.03}}}, {n: '방산 수출 지원', d: '방산 처리량 +8%', mod: {tp: {defense: 0.08}}}, {n: '규제 완화', d: '사업 인가 영향력 −10%', mod: {}, charter: -0.1}]},
  {from: 2024.95, n: '권한대행 체제', pres: '한덕수·최상목(권한대행)', party: '권한대행', stance: {biz: 0.3, reform: 0.2, labor: 0}, desc: '대통령 직무 정지와 파면(2025년 4월) 뒤 조기 대선까지의 권한대행 체제.',
    policies: [{n: '정치 불확실성', d: '실질 환율 지수 +0.04, 국내 수요 −2%', mod: {fx: 0.04, dem: {'*': -0.02}}}]},
  {from: 2025.43, n: '이재명 정부', pres: '이재명', party: '더불어민주당', stance: {biz: 0.4, reform: 0.5, labor: 0.6}, desc: '확장 재정, AI·반도체 투자, 상법 개정(주주 권리), 한미 관세 협상.',
    policies: [{n: 'AI·반도체 투자', d: '반도체·인터넷 처리량 +6%', mod: {tp: {fab: 0.06, internet: 0.06}}}, {n: '확장 재정', d: '국내 수요 +2%', mod: {dem: {'*': 0.02}}}, {n: '상법 개정', d: '상장 그룹 총수 일가 지분 가치 −(소수 주주 보호)', mod: {}, y0: 2025.55, shareholder: 1}]}
];
function govAt(yf) { let g = GOVS[0]; GOVS.forEach(x => { if (yf >= x.from) g = x; }); return g; }
function govIdx(yf) { let i = 0; GOVS.forEach((x, k) => { if (yf >= x.from) i = k; }); return i; }
function govEnd(i) { return GOVS[i + 1] ? GOVS[i + 1].from : END_YEAR + 1; }
function policyActive(p, yf) { return (p.y0 == null || yf >= p.y0) && (p.y1 == null || yf < p.y1); }
function govMonth(S) {
  const yf = yearF(S), i = govIdx(yf), G = GOVS[i];
  // 정책 효과를 다시 건다(임기 중 시작·끝나는 정책 포함)
  S.mods = S.mods.filter(m => !String(m.id).startsWith('gov_'));
  G.policies.forEach((p, k) => { if (policyActive(p, yf) && Object.keys(p.mod).length) S.mods.push(Object.assign({id: 'gov_' + k, n: p.n, until: S.t + 2, govp: 1}, p.mod)); });
  if (S.govI !== i) {
    const first = S.govI == null;
    S.govI = i;
    if (!first) {
      hLog(S, `정권 교체: ${G.n} 출범(${G.pres}, ${G.party}).`);
      if (S.cos.p && S.cos.p.alive) S.queue.push({id: 'gov_change', g: i});
      // 새 정부는 옛 정부와 가까웠던 그룹을 경계한다
      Object.values(S.cos).forEach(C => { if (C.alive && !C.state) C.gov += (50 - C.gov) * 0.3; });
    }
  }
  // 정부 관계: 친기업이면 오르고, 재벌 개혁 정부는 상위 그룹을 견제한다
  const st = G.stance;
  Object.values(S.cos).forEach(C => {
    if (!C.alive || C.state) return;
    let tgt = 50 + 12 * st.biz - (C.rank && C.rank <= 5 ? 14 * st.reform : 0);
    C.gov += (tgt - C.gov) * 0.006;
    if (G.policies.some(p => p.debt200 && policyActive(p, yf)) && debtOf(C) / Math.max(1, equityOf(S, C)) > 2) C.gov -= 0.6;
    if (G.policies.some(p => p.insider && policyActive(p, yf)) && C.family > 30 && C.rank && C.rank <= 10) C.gov -= 0.15;
    if (st.labor > 0.5) C.labor += (st.labor - 0.5) * 0.05;
    C.gov = clamp(C.gov, 0, 100);
  });
  S.nat.gov = {i, n: G.n, pres: G.pres};
}
// 다른 모듈에서 쓰는 정책 배율
function govCharterMul(S) { const yf = yearF(S), G = govAt(yf); let k = 1; G.policies.forEach(p => { if (p.charter && policyActive(p, yf)) k *= 1 + p.charter; }); return k; }
function govCapexMul(S, r) { // 균형 발전: 수도권(서울·인천·경기 시군구 코드 k11·k23·k31) 대 지방
  const yf = yearF(S), G = govAt(yf);
  if (!G.policies.some(p => p.balance && policyActive(p, yf)) || !DG[r]) return 1;
  return /^k(11|23|31)/.test(DG[r].u) ? 1.06 : 0.92;
}

/* ── 세계 사건·정치 사건 ─────────────────────── */
const EVENTS4 = [
  {id: 'w1971_nixon', y: 1971, m: 8, title: '닉슨 쇼크', text: '미국이 달러의 금 태환을 멈추고 수입 과징금을 매겼습니다. 주한 미군 일부도 철수해 안보 불안이 커집니다.',
    on: S => addMod(S, {id: 'nixon', n: '닉슨 쇼크', months: 12, exp: {'*': -0.04}}), choices: [{t: '확인', d: '1년 동안 수출 수요 −4%'}]},
  {id: 'w1975_saigon', y: 1975, m: 4, title: '사이공 함락', text: '베트남 전쟁이 끝나 베트남 특수가 사라집니다. 건설 회사들은 중동으로 눈을 돌립니다.',
    on: S => addMod(S, {id: 'saigon', n: '베트남 특수 종료', months: 12, exp: {construction: -0.2, shipping: -0.05}}), choices: [{t: '확인', d: ''}]},
  {id: 'p1979_1212', y: 1979, m: 12, title: '12·12 군사 반란', text: '신군부가 군권을 장악했습니다. 정국이 다시 얼어붙습니다.', on: S => addMod(S, {id: 'k1212', n: '정국 불안', months: 6, dem: {'*': -0.02}}), choices: [{t: '확인', d: ''}]},
  {id: 'w1985_plaza', y: 1985, m: 9, title: '플라자 합의', text: '선진 5개국이 달러 약세에 합의했습니다. 엔화가 치솟아 일본과 경쟁하던 한국 상품이 값이 싸집니다.',
    on: S => addMod(S, {id: 'plaza', n: '엔고', months: 36, exp: {cars: 0.1, electronics: 0.1, ships: 0.08, steel: 0.06}}), choices: [{t: '확인', d: '자동차·가전·선박·철강 수출 수요 증가'}]},
  {id: 'p1987_june', y: 1987, m: 6, title: '6월 민주 항쟁', text: '대통령 직선제를 요구하는 시위 끝에 6·29 선언이 나왔습니다. 민주화와 함께 노동 운동이 폭발합니다.',
    on: S => Object.values(S.cos).forEach(C => { C.labor -= 4; }), choices: [{t: '노사 협의회를 만든다', d: '노사 관계 +8, 여론 +3', fx: (S, P) => { P.labor += 8; P.opinion += 3; }}, {t: '확인', d: '노사 관계 −4'}]},
  {id: 'w1987_black', y: 1987, m: 10, title: '블랙 먼데이', text: '뉴욕 증시가 하루 만에 22% 넘게 폭락했습니다.', on: S => addMod(S, {id: 'black87', n: '세계 증시 폭락', months: 6, exp: {'*': -0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'w1989_wall', y: 1989, m: 11, title: '베를린 장벽 붕괴', text: '동유럽 공산 정권이 무너집니다. 헝가리(1988)·폴란드(1989)와 투자 협정을 맺으며 새 시장이 열립니다.', on: S => addMod(S, {id: 'wall', n: '동구권 개방', months: 48, exp: {'*': 0.02}}), choices: [{t: '확인', d: ''}]},
  {id: 'w1990_gulf', y: 1990, m: 8, title: '걸프 전쟁', text: '이라크가 쿠웨이트를 침공해 원유값이 두 배로 뛰었습니다. 중동 건설 현장도 멈춥니다.',
    on: S => addMod(S, {id: 'gulf', n: '걸프 전쟁', months: 8, wp: {crude: 0.6}, exp: {construction: -0.25}}), choices: [{t: '확인', d: '8달 동안 원유값 +60%'}]},
  {id: 'w1991_ussr', y: 1991, m: 12, title: '소련 해체', text: '소련이 15개 나라로 해체되었습니다. 1990년 수교한 러시아와 중앙아시아가 새 시장이 됩니다.', on: S => addMod(S, {id: 'ussr', n: '북방 시장', months: 36, exp: {electronics: 0.04, cars: 0.04}}), choices: [{t: '확인', d: ''}]},
  {id: 'w1995_wto', y: 1995, m: 1, title: 'WTO 출범', text: '세계 무역 기구가 출범해 관세와 보조금 규칙이 엄해집니다. 쌀을 빼고 농산물 시장이 열립니다.', on: S => addMod(S, {id: 'wto', n: 'WTO 체제', months: 120, imp: {'*': 0.05}, exp: {'*': 0.03}}), choices: [{t: '확인', d: '수입 비중 +5%p, 수출 수요 +3%'}]},
  {id: 'w2001_911', y: 2001, m: 9, title: '9·11 테러', text: '미국 뉴욕 세계 무역 센터가 테러로 무너졌습니다. 항공과 관광이 얼어붙습니다.', on: S => addMod(S, {id: 'nine11', n: '9·11 테러', months: 9, exp: {air: -0.3, tourism: -0.2, '*': -0.03}}), choices: [{t: '확인', d: ''}]},
  {id: 'w2001_cnwto', y: 2001, m: 12, title: '중국 WTO 가입', text: '중국이 세계 무역 기구에 들어갔습니다. 거대한 시장이자 무서운 경쟁자가 열립니다.',
    on: S => addMod(S, {id: 'cnwto', n: '중국 WTO 가입', months: 180, exp: {petrochem: 0.12, steel: 0.06, machinery: 0.08, displays: 0.1, chips: 0.06, apparel: -0.15, sundries: -0.15, electronics: -0.05}}), choices: [{t: '확인', d: '중간재 수출 증가, 경공업 수출 감소'}]},
  {id: 'w2003_iraq', y: 2003, m: 3, title: '이라크 전쟁', text: '미국이 이라크를 침공했습니다. 원유값이 오르고 불확실성이 커집니다.', on: S => addMod(S, {id: 'iraq', n: '이라크 전쟁', months: 6, wp: {crude: 0.2}}), choices: [{t: '확인', d: ''}]},
  {id: 'p2004_impeach', y: 2004, m: 3, title: '대통령 탄핵 소추', text: '국회가 대통령 탄핵 소추안을 통과시켰습니다. 5월 헌법 재판소가 기각합니다.', on: S => addMod(S, {id: 'imp04', n: '정국 혼란', months: 2, dem: {'*': -0.01}}), choices: [{t: '확인', d: ''}]},
  {id: 'w2010_euro', y: 2010, m: 5, title: '유럽 재정 위기', text: '그리스에서 시작된 국가 부채 위기가 유럽으로 번집니다.', on: S => addMod(S, {id: 'euro10', n: '유럽 재정 위기', months: 24, exp: {'*': -0.04, ships: -0.1}}), choices: [{t: '확인', d: ''}]},
  {id: 'w2014_oil', y: 2014, m: 11, title: '국제 유가 급락', text: '셰일 오일로 공급이 넘쳐 원유값이 절반으로 떨어졌습니다. 정유·석유화학 재고 손실, 중동 플랜트 발주 급감.',
    on: S => addMod(S, {id: 'oil14', n: '저유가', months: 24, wp: {crude: -0.35}, exp: {construction: -0.15}}), choices: [{t: '확인', d: '원유값 −35%, 해외 건설 수요 감소'}]},
  {id: 'w2016_brexit', y: 2016, m: 6, title: '브렉시트 국민 투표', text: '영국이 유럽 연합 탈퇴를 결정했습니다. 환율과 증시가 출렁입니다.', on: S => addMod(S, {id: 'brexit', n: '브렉시트', months: 6, fx: 0.02}), choices: [{t: '확인', d: ''}]},
  {id: 'p2016_candle', y: 2016, m: 11, title: '촛불 집회', text: '광화문 광장에 수백만 명이 촛불을 들었습니다. 2017년 3월 헌법 재판소가 대통령 파면을 결정합니다.', on: S => Object.values(S.cos).forEach(C => { if (C.rank && C.rank <= 5) C.gov -= 5; }), choices: [{t: '확인', d: '상위 그룹 정부 관계 −5'}]},
  {id: 'w2018_tradewar', y: 2018, m: 7, title: '미중 무역 전쟁', text: '미국과 중국이 서로 수백억 달러어치 상품에 관세를 매깁니다. 중국에 중간재를 파는 한국이 샌드위치가 됩니다.',
    on: S => addMod(S, {id: 'tradewar', n: '미중 무역 전쟁', months: 36, exp: {chips: -0.06, petrochem: -0.06, displays: -0.05}, ovP: {'ov:china': -0.08}}), choices: [{t: '확인', d: ''}]},
  {id: 'w2023_gaza', y: 2023, m: 10, title: '중동 분쟁 확산', text: '중동 전쟁으로 홍해 항로가 막혀 운임이 뛰었습니다.', on: S => addMod(S, {id: 'redsea', n: '홍해 위기', months: 12, wp: {shipping: 0.15}}), choices: [{t: '확인', d: '해운 가격 상승'}]},
  {id: 'w2025_deal', y: 2025, m: 7, title: '한미 관세 협상 타결', text: '미국이 한국산 상품 관세를 15%로 정하는 대신, 한국이 대규모 대미 투자를 약속했습니다.',
    on: S => addMod(S, {id: 'deal25', n: '대미 투자 약속', months: 36, ovP: {'ov:usa': 0.08}}), choices: [{t: '미국 투자를 늘리겠다고 약속한다', d: '정부 관계 +6, 3년 동안 해외 건설비 −10%', fx: (S, P) => { P.gov += 6; addMod(S, {id: 'deal25p', n: '대미 투자', co: 'p', months: 36, cfx: {overseasCost: -0.1}}); }}, {t: '확인', d: ''}]}
];
const SPECIAL4 = {
  hist_corp: {title: (S, q) => q.title, text: (S, q) => q.text, choices: () => [{t: '확인', d: ''}]},
  gov_change: {title: (S, q) => '정권 교체: ' + GOVS[q.g].n,
    text: (S, q) => { const G = GOVS[q.g]; return `${G.pres} (${G.party}). ${G.desc} 주요 정책: ${G.policies.map(p => p.n + '(' + p.d + ')').join(', ') || '없음'}.`; },
    choices: (S, q) => [{t: '새 정부와 손잡는다', d: '정치 자금 0.3%로, 정부 관계 +8, 여론 −2', fx: (S, P) => { P.polf = Math.max(P.polf, 0.3); P.gov += 8; P.opinion -= 2; }},
      {t: '거리를 둔다', d: '여론 +2', fx: (S, P) => { P.opinion += 2; }}]}
};
EVENTS4.forEach(e => { EVENTS.push(e); EVK[e.id] = e; });
Object.assign(SPECIAL, SPECIAL4);
