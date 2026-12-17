'use strict';
/* 전국 가문기 — 인물·가문 시뮬레이션(1467~1615). 한 달 단위로 흐른다.
   가주(플레이어 인물)가 죽으면 맏아들(적자) → 맏손자 → 다른 아들 → 양자(養子) 순으로 잇는다. */

/* ── 난수(저장 가능한 씨앗) ── */
function rnd(S) { let t = (S.rs = (S.rs + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ri = (S, a, b) => a + Math.floor(rnd(S) * (b - a + 1));
function lerpKeys(arr, x) {
  if (x <= arr[0][0]) return arr[0][1];
  for (let i = 1; i < arr.length; i++) if (x <= arr[i][0]) { const [x0, y0] = arr[i - 1], [x1, y1] = arr[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  return arr[arr.length - 1][1];
}

/* ── 지도 자료 정리 ── */
const U = MAP.units, UIDS = MAP.uids;
const DG = {};
MAP.dongs.forEach(d => { const u = UIDS[d[2]]; DG['d' + d[0]] = {n: d[1], u, z: U[u].z, lx: d[4], ly: d[5], a: Math.max(20, d[6]), sk: d[7]}; });
const RIDS = Object.keys(DG);
const ridByName = n => RIDS.find(r => DG[r].n === n) || RIDS.find(r => DG[r].n.startsWith(n));
const regionName = r => DG[r] ? DG[r].n : U[r] ? U[r].n : MAP.zones[r] ? MAP.zones[r].n : r;
const doOf = r => DG[r] ? DG[r].z : r;
const CAPITAL = ridByName('교토');
// 세력의 본거지(근사). 없으면 플레이어 본거지
const FAC_SEAT = {bakufu: '교토', hosokawa: '교토', yamana: '도요오카', ouchi: '야마구치', oda: '기요스', imagawa: '슨푸', takeda: '쓰쓰지가사키', hojo: '오다와라', uesugi: '가스가야마', mori: '요시다코리야마', amago: '갓산토다', asakura: '기타노쇼', saito: '이나바야마', asai: '오다니', miyoshi: '아쿠타가와', otomo: '후나이', shimazu: '가고시마', date: '요네자와', tokugawa: '오카자키', toyotomi: '오사카', chosokabe: '오코', ikko: '오야마고보', rokkaku: '사카모토', maeda: '오야마고보', ukita: '오카야마', mogami: '야마가타'};
const facSeat = (S, k) => (FAC_SEAT[k] && ridByName(FAC_SEAT[k])) || S.fam.seat;
const unitOf = r => DG[r] ? DG[r].u : r;
const lordOfRegion = (r, y) => ownerAt(unitOf(r), y);

/* ── 인물 ── */
const ageOf = (S, c) => Math.floor((S.t - c.b) / 12);
const isAlive = c => c && c.dt == null;
function statOf(S, c, k) {
  let v = c.st[k] || 0;
  c.tr.forEach(t => { if (TRAITS[t] && TRAITS[t].st[k]) v += TRAITS[t].st[k]; });
  if (c.edu && c.edu.lvl && c.edu.k === k) v += c.edu.lvl * 2;
  const a = ageOf(S, c);
  if (a < 16) v = Math.round(v * clamp(a / 16, 0.2, 1));
  if (a >= 60) v -= Math.floor((a - 55) / 6);
  if (c.ex && S.t < c.ex) v -= 1; // 귀양 중
  return Math.max(0, v);
}
function fullName(S, c) {
  if (c.gi) return c.cheop ? `소실 ${c.n}` : c.n; // 기생은 기명으로 부른다
  if (c.sex === 'f') return `${c.n}(${c.sur || '?'})`;
  return (c.sur ? c.sur + ' ' : '') + c.n;
}
function genName(S, sex) {
  if (sex === 'f') return pick(S, NAME_F);
  let a = pick(S, NAME_M1), b = pick(S, NAME_M2); while (b === a) b = pick(S, NAME_M2);
  return a + b;
}
function newChar(S, o) {
  const id = 'c' + (S.nid++);
  const c = Object.assign({id, n: genName(S, o.sex || 'm'), sex: 'm', b: S.t - 12 * 20, dt: null, fa: null, mo: null, sp: null, kids: [], st: {}, tr: [], pres: 0, rank: 0, off: null, offT: 0, merit: 0, gw: [], fam: 'p', sur: S.fam ? S.fam.s : ''}, o);
  STAT_K.forEach(k => { if (c.st[k] == null) c.st[k] = ri(S, 3, 9); });
  if (!o.tr) {
    const t1 = pick(S, PERSONALITY); let t2 = pick(S, PERSONALITY);
    while (t2 === t1 || TRAITS[t1].opp === t2) t2 = pick(S, PERSONALITY);
    c.tr = [t1, t2];
    const r = rnd(S); if (r < 0.06) c.tr.push('chong'); else if (r < 0.10) c.tr.push('u');
    const h = rnd(S); if (h < 0.08) c.tr.push('ganggeon'); else if (h < 0.15) c.tr.push('heoyak');
  }
  if (typeof genesInit === 'function') genesInit(S, c, true); // 유전 바탕(social.js)
  S.chars[id] = c;
  return c;
}
// 부모에게서 태어난 아이: 능력치는 부모 평균 언저리(교육으로 더 자란다)
function bornChild(S, mo, fa) {
  const sex = rnd(S) < 0.51 ? 'm' : 'f';
  const st = {}; STAT_K.forEach(k => { st[k] = clamp(Math.round(((fa ? fa.st[k] : 6) + (mo ? mo.st[k] : 6)) / 2 * 0.6 + ri(S, 0, 4)), 1, 14); });
  const tr = [];
  const born = (t, p) => { if ((fa && fa.tr.includes(t)) || (mo && mo.tr.includes(t))) { if (rnd(S) < p) tr.push(t); } };
  born('chong', 0.25); if (!tr.includes('chong')) born('u', 0.25); born('ganggeon', 0.3); if (!tr.includes('ganggeon')) born('heoyak', 0.3);
  if (!tr.length) { const r = rnd(S); if (r < 0.05) tr.push('chong'); else if (r < 0.08) tr.push('u'); }
  const c = newChar(S, {sex, b: S.t, fa: fa ? fa.id : null, mo: mo.id, st, tr, fam: 'p', sur: S.fam.s, kid: 1});
  if (typeof inheritGenes === 'function') inheritGenes(S, c, mo, fa); // 지력·체격·용모·단일 특성 유전
  mo.kids.push(c.id); if (fa) fa.kids.push(c.id);
  return c;
}
// 성인이 될 때(16세) 성격 특성 두 개를 얻는다
function growUp(S, c) {
  if (c.tr.some(t => PERSONALITY.includes(t))) return;
  const t1 = typeof famTraitPick === 'function' ? famTraitPick(S, c) : pick(S, PERSONALITY); let t2 = pick(S, PERSONALITY);
  while (t2 === t1 || TRAITS[t1].opp === t2) t2 = pick(S, PERSONALITY);
  c.tr.push(t1, t2);
  if (c.edu) { // 교육 등급: 집중 분야 능력치와 스승 수준
    const k = c.edu.k || 'hak', v = (c.edu.xp || 0) + c.st[k] * 6 + (c.tr.includes('chong') ? 12 : 0);
    c.edu.lvl = v >= 130 ? 4 : v >= 95 ? 3 : v >= 65 ? 2 : 1;
  }
}

/* ── 가문 ── */
const famChars = S => Object.values(S.chars).filter(c => c.fam === 'p' && isAlive(c));
const head = S => S.chars[S.fam.head];
const famMen = S => famChars(S).filter(c => c.sex === 'm');
function heirOf(S) {
  const H = head(S); if (!H) return null;
  const kidsM = c => c.kids.map(i => S.chars[i]).filter(k => k && k.sex === 'm' && k.fam === 'p').sort((a, b) => a.b - b.b);
  for (const s of kidsM(H)) { if (isAlive(s)) return s; const g = kidsM(s).find(isAlive); if (g) return g; }
  if (H.adopt && isAlive(S.chars[H.adopt])) return S.chars[H.adopt];
  // 형제·조카
  const bro = famMen(S).filter(c => c.id !== H.id && c.fa === H.fa && H.fa).sort((a, b) => a.b - b.b)[0];
  return bro || null;
}

/* ── 새 게임 ── */
function newGame(o) {
  const S = {t: 0, rs: (o.seed || Date.now()) | 0, nid: 1, chars: {}, log: [], queue: [], flags: {}, war: null, famine: {}, hist: [], ach: {}, over: null, stage: 'ck', sched: {}};
  const pc = PLAYER_CLANS[o.clan || 0];
  S.fam = {s: pc.s, bon: pc.bon, n: `${pc.s} 가문`, seat: ridByName(pc.seat) || CAPITAL, pres: 20, fac: 'misc', head: null, rel: {}};
  S.fam.fac = lordOfRegion(S.fam.seat, START_YEAR);
  S.clans = {}; CLANS.forEach(C => { S.clans[C.id] = {pw: C.pw, rel: 0}; });
  const preset = {scholar: {hak: 12, jeong: 7, mu: 4, cheo: 7, mo: 5}, steward: {hak: 7, jeong: 12, mu: 5, cheo: 7, mo: 5}, warrior: {hak: 5, jeong: 6, mu: 12, cheo: 6, mo: 6}, courtier: {hak: 7, jeong: 6, mu: 4, cheo: 11, mo: 9}}[o.bg || 'scholar'];
  const H = newChar(S, {n: o.name || genName(S, 'm'), b: -12 * 24 - 3, st: preset, tr: o.tr || ['geun', 'hyo'], loc: S.fam.seat});
  const W = newChar(S, {sex: 'f', b: -12 * 21, sur: pick(S, ['스즈키', '사토', '다나카', '와타나베', '야마모토', '고바야시']), fam: 'p', loc: S.fam.seat});
  H.sp = W.id; W.sp = H.id;
  const s1 = newChar(S, {b: -12 * 3 - 5, fa: H.id, mo: W.id, kid: 1, tr: [], loc: S.fam.seat}); s1.st = {hak: 6, jeong: 5, mu: 5, cheo: 5, mo: 4};
  const d1 = newChar(S, {sex: 'f', b: -12 * 1, fa: H.id, mo: W.id, kid: 1, tr: [], loc: S.fam.seat});
  H.kids.push(s1.id, d1.id); W.kids.push(s1.id, d1.id);
  const M = newChar(S, {sex: 'f', b: -12 * 47, sur: '나카무라', loc: S.fam.seat}); H.mo = M.id; M.kids.push(H.id);
  const B = newChar(S, {b: -12 * 19, mo: M.id, loc: S.fam.seat}); M.kids.push(B.id);
  S.fam.head = H.id; S.fam.heads = [H.id];
  // 영지: 본거지에 300단, 이웃 지역에 조금
  const seat = S.fam.seat;
  S.est = {land: {[seat]: 300}, nobi: 40, rice: 600, rate: 0.5, mood: 60, pond: {}, reclaim: [], biz: [], sadang: false, seowon: null, jokbo: -999, jesa: 1, ledger: []};
  const nb = RIDS.filter(r => r !== seat && DG[r].z === DG[seat].z).sort((a, b) => Math.hypot(DG[a].lx - DG[seat].lx, DG[a].ly - DG[seat].ly) - Math.hypot(DG[b].lx - DG[seat].lx, DG[b].ly - DG[seat].ly))[0];
  if (nb) S.est.land[nb] = 80;
  H.edu = {k: o.bg === 'warrior' ? 'mu' : o.bg === 'steward' ? 'jeong' : o.bg === 'courtier' ? 'cheo' : 'hak', lvl: 2};
  H.focus = H.edu.k;
  s1.edu = {k: 'hak', t: 1, xp: 0};
  logMsg(S, 'hist', `${S.fam.n} ${jo(fullName(S, H), '이', '가')} 가주가 되다. 오닌의 난이 터진 해(${nengo(1467)}, ${ganji(1467)}년). 주군: ${FACTIONS[S.fam.fac].n}.`);
  examSchedule(S);
  S.d = 1;
  if (typeof farmInit === 'function') farmInit(S);
  if (typeof socInit === 'function') socInit(S);
  return S;
}

function jo(w, a, b) { w = String(w); const c = w.charCodeAt(w.length - 1); if (!(c >= 0xAC00 && c <= 0xD7A3)) return w + a + '(' + b + ')'; const bat = (c - 0xAC00) % 28; return w + (a === '으로' ? (bat && bat !== 8 ? '으로' : '로') : bat ? a : b); }
function logMsg(S, k, m) { S.log.push({t: S.t, k, m}); if (S.log.length > 1500) S.log.splice(0, 300); if (typeof UI !== 'undefined') UI.newLog = true; }

/* ── 시세·환경 ── */
function landPrice(S, r) {
  const y = yearF(S), D = DO_INFO[doOf(r)];
  let p = D.land * lerpKeys([[1467, 0.85], [1550, 1], [1590, 1.15], [1616, 1.25]], y);
  if (S.war && S.war.dos.includes(doOf(r))) p *= 0.55;
  if (S.famine[doOf(r)]) p *= 0.8;
  if (r === CAPITAL) p *= 1.6;
  return Math.round(p * 10) / 10;
}
function yieldMul(S, r) {
  const z = doOf(r); let m = 1;
  if (S.war && S.war.dos.includes(z)) m *= 1 - S.war.sev;
  if (S.famine[z]) m *= 1 - S.famine[z];
  if (S.est.pond[r]) m *= 1 + 0.12 * S.est.pond[r];
  m *= lerpKeys([[1467, 1], [1550, 1.04], [1600, 1.08], [1616, 1.1]], yearF(S)); // 이모작·관개 보급
  return m;
}
const totalLand = S => Object.values(S.est.land).reduce((a, b) => a + b, 0);
function landValue(S) { let v = 0; for (const r in S.est.land) v += S.est.land[r] * landPrice(S, r); return v; }
function bizValue(S) { return S.est.biz.reduce((a, b) => a + b.amt, 0); }
function wealth(S) { return S.est.rice + landValue(S) + bizValue(S) + S.est.nobi * (S.flags.nobiFree ? 0 : 8) + (typeof bldValue === 'function' && S.est.bld ? bldValue(S) : 0); }
// 1910년부터 원 환산
const wonPer = y => lerpKeys(WON_PER_SEOK, y);
function fmtRice(S, v) {
  const s = Math.abs(v) >= 10000 ? (v / 10000).toFixed(1) + '만 석' : Math.round(v).toLocaleString() + '석';
  return s;
}
function fmtWealth(S, v) {
  const y = yearF(S);
  if (y >= 1910) { const w = v * wonPer(y); return (Math.abs(w) >= 1e8 ? (w / 1e8).toFixed(1) + '억' : Math.abs(w) >= 1e4 ? Math.round(w / 1e4).toLocaleString() + '만' : Math.round(w).toLocaleString()) + (y >= 1953 ? '환' : '원'); }
  return fmtRice(S, v);
}

/* ── 다이묘 세력 ── 플레이어 가문은 본거지를 다스리는 세력(주군)을 섬긴다 */
function facPow(S, k) {
  facPwTable();
  const F = FACTIONS[k]; if (!F || !F.pw.length) return 0;
  return clamp(lerpKeys(F.pw, yearF(S)) + (S.facAdj && S.facAdj[k] || 0), 0, 100);
}
function facShare(S, k) { const y = yearF(S), act = activeFactions(y); const tot = act.reduce((a, f) => a + facPow(S, f), 0) || 1; return act.includes(k) ? facPow(S, k) / tot : 0; }
function playerFacOk(S) { return activeFactions(yearF(S)).includes(S.fam.fac); }
// 본거지의 주인이 바뀌면: 옛 주군이 망했으면 새 주인을 섬기고, 살아 있으면 귀순할지 고른다(events.js 'lord')
function facCheck(S) {
  const y = yearF(S), own = lordOfRegion(S.fam.seat, y), cur = S.fam.fac;
  if (own === cur) { S.fam.lordAsk = null; return; }
  const F = FACTIONS[cur];
  if (!activeFactions(y).includes(cur)) { logMsg(S, 'fac', `${jo(F ? F.n : '옛 주군', '이', '가')} 몰락해 ${FACTIONS[own].n} 쪽에 귀순하다.`); S.fam.fac = own; famOff(S).forEach(c => { if (rnd(S) < 0.5) dismiss(S, c, '주군이 바뀜'); }); return; }
  if (S.fam.lordAsk === own) return; // 이미 물었다(옛 주군을 따르기로 했다)
  S.fam.lordAsk = own; S.queue.push({k: 'lord', from: cur, to: own});
}

/* ── 등용·수학 ── 과거 제도는 없다. 주군의 가중 등용(2년마다 봄)에 문·무 재주를 보이고, 젊은이는 절·아시카가 학교에서 배운다(내부 키 so/mun/mu) */
function examSchedule(S) {
  const y = yearOf(S.t);
  for (let yy = y; yy < y + 3; yy++) if (yy % 2 === 1) { S.sched.exam = {t: (yy - START_YEAR) * 12 + 2, k: '가중 등용'}; if (S.sched.exam.t > S.t) return; }
  S.sched.exam = null;
}
function examEligible(S, c, kind) {
  const a = ageOf(S, c);
  if (c.sex !== 'm' || a < 15 || a > 65 || !isAlive(c) || (c.ex && S.t < c.ex)) return false;
  if (S.flags.seoeol && c.seoeol) return false;
  if (kind === 'so') return !c.gw.includes('saeng') && !c.gw.includes('jin') && !c.gw.includes('mun');
  if (kind === 'mun') return !c.gw.includes('mun') && !c.gw.includes('mu');
  if (kind === 'mu') return !c.gw.includes('mu') && !c.gw.includes('mun');
  return false;
}
function examChance(S, c, kind) {
  const hak = statOf(S, c, 'hak'), mu = statOf(S, c, 'mu');
  const king = rulerAt(yearF(S)).t;
  let p;
  if (kind === 'so') p = 0.02 + (hak - 8) * 0.045;
  else if (kind === 'mun') p = (c.gw.includes('saeng') || c.gw.includes('jin') ? 0.03 : 0) + (hak - 11) * 0.04;
  else p = 0.03 + (mu - 8) * 0.045 + statOf(S, c, 'hak') * 0.004;
  if (king === '천하포무') p *= 1.15; // 출신보다 재능
  if ((king === '난세' || king === '미요시') && kind === 'mu') p *= 1.2;
  if (king === '막부' && kind === 'mu') p *= 0.85; // 태평이 오면 무공의 길이 좁다
  return clamp(p, 0.01, 0.8);
}
// 과거 결과: 등급과 첫 품계
function sitExam(S, c, kind) {
  const p = examChance(S, c, kind), ok = rnd(S) < p;
  c.examN = (c.examN || 0) + 1;
  if (!ok) return {ok: false, p};
  if (kind === 'so') { const g = rnd(S) < 0.5 ? 'saeng' : 'jin'; c.gw.push(g); c.pres += 3; S.fam.pres += 2; return {ok: true, p, g: g === 'saeng' ? '아시카가 학교 수학' : '고잔(五山) 수학'}; }
  const r = rnd(S) * (1 + (statOf(S, c, kind === 'mu' ? 'mu' : 'hak') - 12) * 0.08);
  const grade = r > 0.92 ? '상등' : r > 0.7 ? '중등' : '하등';
  const rank = kind === 'mun' ? (grade === '상등' ? 7 : grade === '중등' ? 4 : 2) : (grade === '상등' ? 5 : grade === '중등' ? 3 : 1);
  c.gw.push(kind); c.rank = Math.max(c.rank, rank); c.pres += kind === 'mun' ? 8 : 5; S.fam.pres += kind === 'mun' ? 6 : 3;
  return {ok: true, p, g: (kind === 'mun' ? '문관 등용 ' : '무사 등용 ') + grade, rank};
}

/* ── 관직 ── */
function offName(S, o) { return o.n; }
function officeOpen(S) { return !S.flags.ronin; }
function officeQual(S, c) {
  // 행정직: 문관 등용, 무장직: 무사 등용, 하급직·영지 관리: 수학 이력이나 세습(아버지·할아버지가 종3위 이상의 중신)
  const q = [];
  if (c.gw.includes('mun')) q.push('mun', 'ji');
  if (c.gw.includes('mu')) q.push('mu');
  const fa = S.chars[c.fa], gf = fa && S.chars[fa.fa];
  const eum = (fa && fa.rank >= 16) || (gf && gf.rank >= 16);
  if (c.gw.includes('saeng') || c.gw.includes('jin') || eum) q.push('eum');
  return q;
}
function officeChoices(S, c) {
  const q = officeQual(S, c), y = yearF(S);
  return OFFICES.filter(o => (!o.from || y >= o.from) && (q.includes(o.type) || (o.eum && q.includes('eum')) || (o.type === 'ji' && q.includes('eum') && o.r1 <= 9))
    && c.rank + 1 >= o.r0 && (c.rank <= o.r1 || (o.r0 === o.r1 && c.rank === o.r0)));
}
function seekChance(S, c) {
  if (!officeOpen(S)) return 0;
  const fs = playerFacOk(S) ? facPow(S, S.fam.fac) / 100 : 0.2; // 주군 세력이 클수록 자리가 많다
  let p = 0.2 + (statOf(S, c, 'cheo') - 8) * 0.025 + clamp((S.fam.pres - 25) * 0.003, -0.05, 0.15) + (fs - 0.4) * 0.3 + (c.gw.includes('mun') ? 0.08 : 0) + (c.merit || 0) * 0.002 + (c.fav || 0) * 0.002;
  const king = rulerAt(yearF(S)).t;
  if (king === '천하포무' || king === '통일') p += (statOf(S, c, 'jeong') - 10) * 0.015;
  if (king === '막부') p += (S.fam.rel.kuge || 0) * 0.002 - 0.03;
  if (c.tr.includes('oman')) p -= 0.05;
  if (c.ex && S.t < c.ex) p = 0;
  return clamp(p, 0, 0.85);
}
function appoint(S, c, o) {
  c.off = o.id; c.offT = S.t; c.merit = 0;
  if (c.rank < o.r0) c.rank = o.r0;
  // 영지 관리·무장은 주군의 영지 안으로, 가중 직책은 주군의 본거지로. 본거지·우리 땅이 있는 곳은 피한다
  const ok = r => typeof sangpiOk !== 'function' || o.type !== 'ji' || sangpiOk(S, r);
  const y = yearF(S), mine = RIDS.filter(r => lordOfRegion(r, y) === S.fam.fac);
  if (o.type === 'ji' || o.type === 'mu') c.post = pick(S, mine.filter(ok).length ? mine.filter(ok) : mine.length ? mine : RIDS);
  else c.post = facSeat(S, S.fam.fac);
  c.m0 = 0; c.pp = []; c.take = 0; if (c.pol) c.pol = null;
  if (typeof offInit === 'function') offInit(S, c);
  logMsg(S, 'off', `${jo(fullName(S, c), '이', '가')} ${offName(S, o)}(${rankName(c.rank)})에 제수되다${c.post !== CAPITAL ? ' — ' + regionName(c.post) : ''}.`);
}
function dismiss(S, c, why, exile) {
  if (!c.off) return;
  const o = OFF[c.off];
  c.off = null; c.merit = 0;
  if (exile) { c.ex = S.t + exile; if (!c.tr.includes('yubae')) c.tr.push('yubae'); c.post = pick(S, RIDS.filter(r => ['sado', 'oki', 'iki', 'mutsu_n'].includes(DG[r].u))); }
  logMsg(S, 'warn', `${fullName(S, c)} — ${offName(S, o)}에서 물러나다(${why})${exile ? ` · ${jo(regionName(c.post), "으로", "로")} 추방 ${Math.round(exile / 12)}년` : ''}.`);
}
// 고과(근무 평정): 해마다 한 번
function review(S, c) {
  const o = OFF[c.off]; if (!o) return;
  const key = {court: 'cheo', personnel: 'cheo', finance: 'jeong', military: 'mu', rites: 'hak', justice: 'jeong', censor: 'hak', admin: 'jeong', secretary: 'hak', scholar: 'hak', province: 'jeong', local: 'jeong', border: 'mu', navy: 'mu', guard: 'mu'}[o.duty];
  c.merit += (statOf(S, c, key) - 9) * 1.5 + (c.tr.includes('geun') ? 3 : 0) - (c.tr.includes('na') ? 3 : 0) + ri(S, -3, 3);
  const months = S.t - c.offT;
  if (months >= 12 && c.merit >= 6) {
    // 중신(종3위)의 문턱은 처세와 주군의 세력이 있어야 넘는다
    const gate = c.rank === 14 ? (statOf(S, c, 'cheo') + facPow(S, S.fam.fac) / 10 >= 16) : true;
    const nr = c.rank + 1;
    const next = gate && OFFICES.filter(x => x.type === o.type && nr >= x.r0 && nr <= x.r1 && (!x.from || yearF(S) >= x.from));
    if (next && next.length && nr <= 18) {
      c.rank = nr;
      const no = next.find(x => !x.top) || next[0];
      if (no.top && rnd(S) > 0.35 + (facPow(S, S.fam.fac) - 50) / 100) return; // 가로 자리는 쉽게 나지 않는다
      appoint(S, c, no); c.merit = 0; S.fam.pres += 1;
    }
  }
}

/* ── 사망·출산·성장 ── */
function mortality(S, c) {
  const a = ageOf(S, c);
  let p = a < 1 ? 0.18 : a < 5 ? 0.06 : a < 15 ? 0.01 : a < 40 ? 0.012 : a < 55 ? 0.025 : a < 65 ? 0.05 : a < 75 ? 0.1 : 0.2;
  if (c.tr.includes('ganggeon')) p *= 0.65;
  if (c.tr.includes('heoyak')) p *= 1.5;
  if (c.tr.includes('byeong')) p *= 2.2;
  if (S.epidemic && S.epidemic > S.t) p *= 1.8;
  return p / 12;
}
function kill(S, c, why) {
  if (!isAlive(c)) return;
  c.dt = S.t; c.why = why;
  const isHead = c.id === S.fam.head;
  if (c.off) c.off = null;
  if (c.fam === 'p' && (ageOf(S, c) >= 5 || isHead)) logMsg(S, isHead ? 'hist' : 'fam', `${fullName(S, c)} 별세(${ageOf(S, c)}세${why ? ', ' + why : ''}).`);
  if (isHead) succession(S);
}
function succession(S) {
  const old = head(S);
  let h = heirOf(S);
  if (!h) { // 양자: 먼 일가에서 들인다
    h = newChar(S, {b: S.t - 12 * ri(S, 14, 30), st: {hak: ri(S, 5, 10), jeong: ri(S, 5, 10), mu: ri(S, 4, 9), cheo: ri(S, 4, 9), mo: ri(S, 4, 9)}, loc: S.fam.seat, adopted: 1});
    growUp(S, h);
    S.fam.pres = Math.max(0, S.fam.pres - 5);
    logMsg(S, 'warn', `대를 이을 아들이 없어 일가에서 ${jo(fullName(S, h), '을', '를')} 양자로 들였다.`);
  }
  S.fam.head = h.id; (S.fam.heads = S.fam.heads || []).push(h.id);
  S.ach.gens = (S.ach.gens || 1) + 1;
  S.queue.push({k: 'succ', old: old ? old.id : null, nw: h.id});
  logMsg(S, 'hist', `${jo(fullName(S, h), '이', '가')} ${S.ach.gens}대 가주가 되다(${ageOf(S, h)}세).`);
  // 가독(家督) 상속: 주군에게 인정을 받아야 한다
  if (S.fam.fac && FACTIONS[S.fam.fac]) logMsg(S, 'fac', `${FACTIONS[S.fam.fac].n} 쪽에서 ${fullName(S, h)}의 가독 상속을 인정하다.`);
  if (h.tr.includes('hyo')) S.fam.pres += 2;
}
function birthMonth(S) {
  famChars(S).filter(c => c.sex === 'f' && c.sp && isAlive(S.chars[c.sp]) && S.chars[c.sp].fam === 'p').forEach(w => {
    const a = ageOf(S, w); if (a < 16 || a > 44) return;
    const h = S.chars[w.sp];
    // 가주와 후계 계열만 자식을 따로 기른다(방계는 분가)
    if (h.id !== S.fam.head && h.fa !== S.fam.head && !(heirOf(S) && heirOf(S).id === h.id)) return;
    const n = w.kids.filter(i => isAlive(S.chars[i])).length;
    const p = (a < 35 ? 0.3 : 0.15) * (n >= 6 ? 0.4 : 1) / 12 * (typeof fertMul === 'function' ? fertMul(w, h) : 1);
    if (rnd(S) < p) {
      const k = bornChild(S, w, h);
      k.loc = h.loc || S.fam.seat;
      if (k.sex === 'm') k.edu = {k: 'hak', t: 0, xp: 0};
      logMsg(S, 'fam', `${jo(fullName(S, h), '과', '와')} ${fullName(S, w)} 사이에 ${k.sex === 'm' ? '아들' : '딸'} ${jo(k.n, '이', '가')} 태어나다.`);
      if (rnd(S) < 0.02) kill(S, w, '산후병');
    }
  });
}
// 교육(5~15세) 과 성인의 수양(집중 능력치)
const TUTOR = [{n: '집안 교육', c: 0, xp: 0.6}, {n: '절의 승려(데라코)', c: 4, xp: 1}, {n: '이름난 학승·병법가', c: 14, xp: 1.6}, {n: '명사 문하(교토 유학)', c: 40, xp: 2.4}];
function eduMonth(S) {
  famChars(S).forEach(c => {
    const a = ageOf(S, c);
    if (a >= 5 && a < 16 && c.edu) {
      const T = TUTOR[c.edu.t || 0];
      c.edu.xp = (c.edu.xp || 0) + T.xp * (typeof learnMul === 'function' ? learnMul(c) : (c.tr.includes('chong') ? 1.3 : 1) * (c.tr.includes('u') ? 0.7 : 1));
      if (S.t % 12 === 0) { const k = c.edu.k || 'hak'; if (rnd(S) < 0.25 + T.xp * 0.15) c.st[k] = Math.min(20, c.st[k] + 1); }
    }
    if (a === 16 && (S.t - c.b) % 12 === 0) growUp(S, c);
    if (a >= 16 && a < 60 && c.focus && S.t % 6 === 0) { // 수양: 반년마다
      const k = c.focus, cap = 14 + (c.edu && c.edu.k === k ? c.edu.lvl * 2 : 0) + (c.tr.includes('hakgu') && k === 'hak' ? 2 : 0);
      if (c.st[k] < cap && rnd(S) < 0.22 + (c.tr.includes('hakgu') && k === 'hak' ? 0.15 : 0)) c.st[k]++;
    }
    if (c.tr.includes('byeong') && rnd(S) < 0.06) c.tr = c.tr.filter(t => t !== 'byeong');
    if (c.tr.includes('bu') && rnd(S) < 0.03) c.tr = c.tr.filter(t => t !== 'bu');
    if (a >= 35 && !c.tr.includes('byeong') && rnd(S) < 0.002 * (a / 30)) { c.tr.push('byeong'); if (c.id === S.fam.head) logMsg(S, 'warn', `${jo(fullName(S, c), '이', '가')} 병석에 눕다.`); }
  });
}

/* ── 사유지 ── 수확(10월), 결산(12월) */
function harvest(S) {
  const E = S.est, y = yearF(S);
  let gross = 0;
  for (const r in E.land) gross += E.land[r] * DO_INFO[doOf(r)].yld * yieldMul(S, r);
  // 날씨: 해마다 ±
  const w = 1 + (rnd(S) - 0.5) * 0.3;
  gross *= w;
  const H = head(S);
  const stew = H ? statOf(S, H, 'jeong') : 8;
  const mgmt = 0.85 + stew * 0.015;
  const nobiWork = S.flags.nobiFree ? 0 : Math.min(E.nobi * 6, totalLand(S) * 0.3); // 노비가 직접 짓는 땅(소작료 대신 전부)
  const share = totalLand(S) ? nobiWork / totalLand(S) : 0;
  const inc = gross * mgmt * (share * 0.9 + (1 - share) * E.rate);
  E.rice += inc;
  // 민심: 소작료율·특성·흉년
  let dm = (0.5 - E.rate) * 30 + (H && H.tr.includes('on') ? 3 : 0) - (H && H.tr.includes('naeng') ? 3 : 0) - (Object.keys(S.famine).length ? 4 : 0) + (60 - E.mood) * 0.1;
  E.mood = clamp(E.mood + dm, 0, 100);
  E.lastInc = inc; E.lastGross = gross;
  logMsg(S, 'est', `가을걷이: ${fmtRice(S, inc)} 거둠(총 수확 ${fmtRice(S, gross)}, 연공 ${Math.round(E.rate * 100)}%)${w < 0.9 ? ' — 작황 부진' : w > 1.1 ? ' — 풍년' : ''}.`);
  // 쓰치잇키(농민 봉기)
  if (E.mood < 25 && rnd(S) < 0.4) S.queue.push({k: 'riot'});
}
function yearEnd(S) {
  const E = S.est, y = yearF(S), fam = famChars(S);
  const upkeep = fam.length * 8 + (S.flags.nobiFree ? 0 : E.nobi * 1.2) + (E.jesa === 2 ? 30 : E.jesa === 1 ? 12 : 4);
  let tax = 0;
  if (typeof taxCalc === 'function') { const T = taxCalc(S); tax = T.total; E.taxLog = T; }
  else {
    for (const r in E.land) tax += E.land[r] * (daedong(S, r) ? 0.12 : 0.05);
    if (!anyDaedong(S)) tax += 25; // 공납(호별 현물 부담)
    if (y >= 1910) tax += totalLand(S) * 0.1; // 지세
  }
  let edu = 0; fam.forEach(c => { const a = ageOf(S, c); if (c.edu && a >= 5 && a < 16) edu += TUTOR[c.edu.t || 0].c; });
  // 녹봉
  let sal = 0, salPaid = typeof salaryQuarter === 'function';
  if (salPaid) { sal = E.salYr || 0; E.salYr = 0; } else fam.forEach(c => { if (c.off) sal += OFF[c.off].sal; });
  // 상업·근대 사업
  let bz = 0; E.biz.forEach(b => { const K = BIZ[b.k]; const rr = K.r + (rnd(S) - 0.5) * K.v + (S.war ? -0.1 : 0); const g = b.amt * rr; b.amt = Math.max(0, b.amt + g * 0.3); bz += g * 0.7; if (rr < -0.15 && rnd(S) < 0.3) logMsg(S, 'warn', `${K.n} 사업이 큰 손해를 보다.`); });
  E.rice += (salPaid ? 0 : sal) + bz - upkeep - tax - edu;
  if (E.jesa) S.fam.pres += E.jesa === 2 ? 0.8 : 0.3;
  if (E.sadang) S.fam.pres += 0.3;
  if (E.seowon) { S.fam.pres += 1; S.facAdj = S.facAdj || {}; }
  // 명망 자연 감소(높을수록 유지가 어렵다)
  S.fam.pres = Math.max(0, S.fam.pres - Math.max(0, (S.fam.pres - 20) * 0.07));
  const spoil = typeof riceSpoil === 'function' ? riceSpoil(S) : Math.max(0, E.rice - 3000) * 0.04 * (typeof bldSpoil === 'function' ? bldSpoil(S) : 1); E.rice -= spoil; // 묵은 곡식·관리 비용
  E.ledger.push({y: yearOf(S.t), inc: E.lastInc || 0, sal, bz, upkeep, tax, edu, lab: E.lastLab || 0, liv: E.lastLiv || 0});
  if (E.ledger.length > 60) E.ledger.shift();
  if (E.rice < 0) { // 빚: 땅을 판다
    const r = Object.keys(E.land).sort((a, b) => E.land[a] - E.land[b])[0];
    if (r) { const n = Math.min(E.land[r], Math.ceil(-E.rice / landPrice(S, r) * 1.2)); sellLand(S, r, n, true); logMsg(S, 'warn', `빚을 갚으려 ${regionName(r)} 땅 ${n}단을 헐값에 넘기다.`); }
  }
  // 개간 완료
  if (typeof dayTick !== 'function') E.reclaim = E.reclaim.filter(x => { if (S.t >= x.done) { E.land[x.r] = (E.land[x.r] || 0) + x.n; logMsg(S, 'est', `${regionName(x.r)} 개간 ${x.n}단 완료.`); return false; } return true; });
  S.hist.push({t: S.t, w: wealth(S), pres: S.fam.pres, land: totalLand(S)});
}

/* ── 조선의 대동법 자리(일본에는 없다) — 쓰지 않는다 ── */
const DAEDONG = {};
const daedong = (S, r) => false;
const anyDaedong = S => Object.keys(S.est.land).some(r => daedong(S, r));

/* ── 상업·근대 사업 ── r: 연 수익률 기대값, v: 변동 폭 */
const BIZ = {
  pobu: {n: '쌀·잡곡 거래', y0: 1467, y1: 1700, r: 0.05, v: 0.12, d: '이치(시장)와 도이마루(問丸)를 통한 쌀·콩·삼베 거래'},
  za: {n: '좌(座) 출자', y0: 1467, y1: 1585, r: 0.07, v: 0.12, d: '절·공가가 보호하는 상인 동업 조합. 라쿠이치·라쿠자로 힘을 잃는다'},
  doso: {n: '사카야·도소(술집과 고리대)', y0: 1467, y1: 1700, r: 0.09, v: 0.22, d: '교토의 술도가 겸 전당포. 잇키(덕정 요구) 때 털릴 수 있다'},
  kaisen: {n: '회선·도매(사카이·하카타)', y0: 1467, y1: 1700, r: 0.1, v: 0.24, d: '세토 내해·동해 항로의 해운과 도매'},
  ginzan: {n: '은광 출자(이와미)', y0: 1533, y1: 1700, r: 0.12, v: 0.3, d: '회취법(灰吹法, 1533) 도입 뒤 은 생산이 크게 늘었다'},
  teppo: {n: '철포 대장간(구니토모·사카이)', y0: 1550, y1: 1700, r: 0.13, v: 0.25, d: '다네가시마 전래(1543) 뒤 철포 제작'},
  nanban: {n: '남만 무역 출자', y0: 1550, y1: 1640, r: 0.14, v: 0.35, d: '포르투갈 상선(나가사키·히라도)의 생사·초석·납 거래'},
  rakuichi: {n: '조카마치 상점', y0: 1567, y1: 1700, r: 0.08, v: 0.14, d: '성 아래 상인 마을. 라쿠이치·라쿠자로 누구나 장사한다'},
  shuin: {n: '슈인센 무역', y0: 1604, y1: 1700, r: 0.15, v: 0.35, d: '막부의 주인장(朱印状)을 받은 동남아 무역선'}
};
function bizAvail(S, k) { const y = yearF(S), K = BIZ[k]; return y >= K.y0 && y < K.y1; }
function invest(S, k, amt) {
  if (!bizAvail(S, k)) return '지금은 할 수 없는 사업입니다';
  if (amt > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= amt;
  const b = S.est.biz.find(x => x.k === k); if (b) b.amt += amt; else S.est.biz.push({k, amt, t: S.t});
  logMsg(S, 'est', `${BIZ[k].n}에 ${fmtWealth(S, amt)}를 넣다.`);
  return '';
}
function divest(S, k) {
  const i = S.est.biz.findIndex(x => x.k === k); if (i < 0) return;
  const b = S.est.biz[i]; S.est.rice += b.amt * 0.9; S.est.biz.splice(i, 1);
  logMsg(S, 'est', `${BIZ[k].n}에서 손을 떼다(${fmtWealth(S, b.amt * 0.9)} 회수).`);
}

/* ── 사유지 행동 ── */
function buyLand(S, r, n) {
  if (!DG[r]) return '지역을 고르세요';
  const c = n * landPrice(S, r) * 1.05; if (c > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= c; S.est.land[r] = (S.est.land[r] || 0) + n;
  logMsg(S, 'est', `${regionName(r)} 논밭 ${n}단을 ${fmtRice(S, c)}에 사들이다.`);
  return '';
}
function sellLand(S, r, n, quiet) {
  const have = S.est.land[r] || 0; n = Math.min(n, have); if (n <= 0) return '팔 땅이 없습니다';
  S.est.rice += n * landPrice(S, r) * (quiet ? 0.7 : 0.95); S.est.land[r] = have - n; if (!S.est.land[r]) delete S.est.land[r];
  if (!quiet) logMsg(S, 'est', `${regionName(r)} 논밭 ${n}단을 팔다.`);
  return '';
}
function reclaimLand(S, r, n) {
  const c = n * 4; if (c > S.est.rice) return '곳간이 모자랍니다';
  if (S.est.reclaim.length >= 3) return '이미 개간 중인 곳이 많습니다';
  S.est.rice -= c; S.est.reclaim.push({r, n, done: S.t + 36});
  logMsg(S, 'est', `${regionName(r)}에서 ${n}단 개간을 시작하다(3년).`);
  return '';
}
function buildPond(S, r) {
  const lv = S.est.pond[r] || 0; if (lv >= 2) return '이미 보와 저수지가 있습니다';
  if (!S.est.land[r]) return '그 지역에 땅이 없습니다';
  const c = 120 * (lv + 1); if (c > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= c; S.est.pond[r] = lv + 1; S.est.mood = Math.min(100, S.est.mood + 4);
  logMsg(S, 'est', `${regionName(r)}에 ${lv ? '저수지' : '보'}를 쌓다(수확 +12%).`);
  return '';
}

/* ── 문중 행동 ── */
function doJokbo(S) {
  if (S.t - S.est.jokbo < 12 * 30) return '계보는 30년에 한 번 고쳐 엮습니다';
  if (S.est.rice < 200) return '곳간이 모자랍니다(200석)';
  S.est.rice -= 200; S.est.jokbo = S.t; S.fam.pres += 8; logMsg(S, 'clan', `${S.fam.n} 계보(系図)를 엮다.`); return '';
}
function doSadang(S) {
  if (S.est.sadang) return '이미 보리사가 있습니다';
  if (S.est.rice < 150) return '곳간이 모자랍니다(150석)';
  S.est.rice -= 150; S.est.sadang = true; S.fam.pres += 5; logMsg(S, 'clan', '집안의 보리사(菩提寺)를 세우다.'); return '';
}
function seowonBlock(S) {
  if (S.est.seowon) return '이미 학문소가 있습니다';
  if (S.fam.pres < 40) return '가문 명망 40 이상이 있어야 합니다';
  if (!Object.values(S.chars).some(c => c.fam === 'p' && (c.gw.includes('mun') || c.st.hak >= 16))) return '이끌 만한 사람(문관 등용자나 교양 16 이상)이 집안에 있어야 합니다';
  if (S.est.rice < 600) return '곳간이 모자랍니다(600석)';
  return '';
}
function doSeowon(S) { const b = seowonBlock(S); if (b) return b; S.est.rice -= 600; S.est.seowon = {r: S.fam.seat, t: S.t}; S.fam.pres += 10; logMsg(S, 'clan', `${regionName(S.fam.seat)}에 학문소(절 안의 학당)를 세우다.`); return ''; }
function relief(S, amt) {
  if (amt > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= amt; const k = Object.keys(S.famine).length || S.war ? 1.5 : 0.6;
  S.fam.pres += Math.min(10, amt / 40 * k); S.est.mood = Math.min(100, S.est.mood + amt / 15 * k);
  logMsg(S, 'clan', `곳간을 열어 ${fmtRice(S, amt)}로 굶주린 영민을 구휼하다.`); return '';
}

/* ── 혼인 ── 상대 가문 후보 */
function matchList(S, c) {
  const y = yearF(S), out = [];
  CLANS.forEach(C => {
    if (C.royal && rnd(S) < 0.7) return;
    const pw = S.clans[C.id].pw, fac = clanFacAt(C, y);
    const want = pw * 0.6 + 10; // 상대가 바라는 우리 쪽 위세
    const ours = S.fam.pres + c.rank * 1.5 + (c.gw.includes('mun') ? 12 : 0) + statOf(S, c, 'cheo') * 0.8;
    const p = clamp(0.5 + (ours - want) / 40, 0.03, 0.95);
    out.push({id: C.id, n: C.n, fac, pw, p, cost: Math.round(30 + pw * 1.2)});
  });
  out.sort((a, b) => b.pw - a.pw);
  return out;
}
function marry(S, c, clanId, force) {
  const C = CLANS.find(x => x.id === clanId), m = matchList(S, c).find(x => x.id === clanId);
  if (!C || !m) return '상대가 없습니다';
  if (c.sp && isAlive(S.chars[c.sp])) return '이미 혼인했습니다';
  if (ageOf(S, c) < 14) return '아직 어립니다';
  if (S.est.rice < m.cost) return `혼수가 모자랍니다(${m.cost}석)`;
  S.est.rice -= m.cost;
  if (!force && rnd(S) > m.p) { S.fam.pres = Math.max(0, S.fam.pres - 1); return `${C.n} 쪽에서 혼담을 거절했습니다(가능성 ${Math.round(m.p * 100)}%)`; }
  const sp = newChar(S, {sex: c.sex === 'm' ? 'f' : 'm', b: c.b + (c.sex === 'm' ? 12 * ri(S, 1, 4) : -12 * ri(S, 1, 5)), sur: C.s, fam: c.sex === 'm' ? 'p' : clanId, clan: clanId, loc: c.loc});
  sp.st = {hak: ri(S, 4, 11), jeong: ri(S, 4, 11), mu: ri(S, 2, 8), cheo: ri(S, 4, 11), mo: ri(S, 3, 10)};
  c.sp = sp.id; sp.sp = c.id;
  if (c.sex === 'f') { c.fam = clanId; c.marriedOut = 1; } // 딸은 시집간다
  S.fam.rel[clanId] = (S.fam.rel[clanId] || 0) + 10;
  S.fam.pres += m.pw / 25;
  logMsg(S, 'fam', `${jo(fullName(S, c), '이', '가')} ${C.n} 집안과 혼인하다(${FACTIONS[m.fac] ? FACTIONS[m.fac].n : ''}).`);
  return '';
}

/* ── 관직 행동 ── */
function seekOffice(S, c, bribe, target) {
  if (c.off) return '이미 직책에 있습니다';
  if (!officeOpen(S)) return '주군을 잃은 낭인 신세라 직책에 나갈 수 없습니다';
  const ch = officeChoices(S, c); if (!ch.length) return '자격(등용·세습)이 없거나 맞는 자리가 없습니다';
  if (S.cool && S.cool[c.id] > S.t) return '얼마 전에 청했습니다(6개월 뒤 다시)';
  if (bribe > 0 && bribe > S.est.rice) return '곳간이 모자랍니다';
  S.est.rice -= bribe;
  (S.cool = S.cool || {})[c.id] = S.t + 6;
  const tg = target && ch.find(x => x.id === target);
  // 측근·감찰직은 바라는 사람이 많아 어렵고, 영지 관리는 쉽다
  const tm = !tg ? 1 : tg.key || tg.duty === 'censor' || tg.duty === 'scholar' ? 0.55 : tg.type === 'ji' ? 1.2 : tg.top ? 0.2 : 0.9;
  const p = clamp((seekChance(S, c) + bribe / 400 * (rulerAt(yearF(S)).t === '관령' ? 1.4 : 1)) * tm, 0, 0.92);
  if (bribe > 0 && rnd(S) < 0.12 && !c.tr.includes('tam')) { S.fam.pres -= 3; logMsg(S, 'warn', '뒷돈을 쓴 사실이 알려져 체면을 구기다.'); }
  if (rnd(S) < p) {
    const o = tg || ch.filter(x => !x.top).sort((a, b) => b.r0 - a.r0)[0] || ch[0];
    appoint(S, c, o); return '';
  }
  return `이번에는 자리가 나지 않았습니다(가능성 ${Math.round(p * 100)}%)`;
}
function resign(S, c) { if (!c.off) return '직책이 없습니다'; dismiss(S, c, '스스로 물러남(은거)'); S.fam.pres += 1; return ''; }
function petition(S, c) {
  if (!c.off) return '직책에 있어야 간언합니다';
  if (S.cool && S.cool['pet' + c.id] > S.t) return '간언은 1년에 한 번';
  (S.cool = S.cool || {})['pet' + c.id] = S.t + 12;
  const fp = facPow(S, S.fam.fac), king = rulerAt(yearF(S)).t;
  let p = 0.45 + (statOf(S, c, 'hak') - 10) * 0.03 + (fp - 50) / 120 + (c.tr.includes('gang') ? 0.08 : 0) - (king === '천하포무' ? 0.2 : 0);
  if (rnd(S) < p) { c.merit += 8; c.pres += 3; S.fam.pres += 2; logMsg(S, 'off', `${fullName(S, c)}의 간언이 받아들여지다.`); return ''; }
  if (rnd(S) < 0.4 + (king === '천하포무' ? 0.25 : 0) - statOf(S, c, 'mo') * 0.02) { dismiss(S, c, '간언이 노여움을 삼', king === '천하포무' ? 36 : 12); return '간언이 주군의 노여움을 샀습니다'; }
  return '간언이 묵살되었습니다';
}
// 지방관·군직의 달마다 위험·기회는 직무 사건(events.js)

/* ── 달마다 ── */
function monthTick(S) {
  S.t++;
  const y = yearF(S), m = monthOf(S.t);
  // 주군 확인(영지 변천)
  facCheck(S);
  // 사망
  famChars(S).forEach(c => { if (rnd(S) < mortality(S, c)) kill(S, c, c.tr.includes('byeong') ? '병환' : ageOf(S, c) >= 60 ? '노환' : ''); });
  birthMonth(S);
  eduMonth(S);
  // 직책: 평정(해마다)·처벌·직무 사건
  famChars(S).forEach(c => {
    if (!c.off) return;
    if (!officeOpen(S)) { dismiss(S, c, '주군을 잃음'); return; }
    if (typeof officeMonth === 'function') { officeMonth(S, c); return; }
    if ((S.t - c.offT) % 12 === 11) review(S, c);
    let imp = 0.003 + (c.tr.includes('tam') ? 0.005 : 0) - (c.tr.includes('cheong') ? 0.002 : 0) + (facPow(S, S.fam.fac) < 30 ? 0.008 : 0) - statOf(S, c, 'mo') * 0.0002;
    if (rnd(S) < Math.max(0.0005, imp)) dismiss(S, c, '참언으로 처벌', rnd(S) < 0.25 ? 24 : 0);
    else if (rnd(S) < 1 / 16 && typeof dutyEvent === 'function') dutyEvent(S, c);
  });
  if (m % 3 === 1 && typeof salaryQuarter === 'function') salaryQuarter(S);
  // 추방 끝
  famChars(S).forEach(c => { if (c.ex && S.t === c.ex) logMsg(S, 'fam', `${jo(fullName(S, c), '이', '가')} 추방에서 풀려나 돌아오다.`); });
  // 등용
  if (S.sched.exam && S.t === S.sched.exam.t) { S.queue.push({k: 'exam', n: S.sched.exam.k}); examSchedule(S); }
  if (!S.sched.exam) examSchedule(S);
  if (m === 7 && rnd(S) < 0.2) S.queue.push({k: 'exam', n: pick(S, ['임시 등용', '무예 겨루기', '전후 논공 등용'])});
  // 흉년: 해마다 봄에 권역별로
  if (m === 4 && typeof farmHarvest !== 'function') { S.famine = {}; Object.keys(DO_INFO).forEach(z => { if (rnd(S) < 0.05) S.famine[z] = 0.2 + rnd(S) * 0.3; }); }
  if (m === 10) { if (typeof farmHarvest === 'function') farmHarvest(S); else harvest(S); }
  if (m === 12) yearEnd(S);
  // 전란
  if (S.war) {
    if (S.t >= S.war.end) { logMsg(S, 'hist', `${jo(S.war.n, '이', '가')} 끝나다.`); S.war = null; }
    else famChars(S).forEach(c => { if (S.war.dos.includes(doOf(c.loc || S.fam.seat)) && rnd(S) < S.war.risk / 12 * (c.sex === 'm' && ageOf(S, c) >= 16 ? 1.3 : 1) * (c.tr.includes('yong') ? 1.1 : 1) / (1 + statOf(S, c, 'mu') * 0.04)) kill(S, c, S.war.n + ' 중'); });
  }
  // 무가 세력: 섬기는 다이묘의 세력 쪽으로
  if (m === 1) CLANS.forEach(C => { const K = S.clans[C.id], f = clanFacAt(C, y); const target = (C.pw * 0.5 + facPow(S, f) * 0.5) * (f === 'misc' ? 0.7 : 1); K.pw += (target - K.pw) * 0.15 + (rnd(S) - 0.5) * 2; });
  // 역사 사건
  if (typeof histMonth === 'function') histMonth(S);
  // 무작위 집안 사건
  if (typeof randMonth === 'function') randMonth(S);
  // 가문 관계·조정·교유·유곽(social.js)
  if (typeof socialMonth === 'function') socialMonth(S);
  // 출진(war.js)
  if (typeof warMonth === 'function') warMonth(S);
  // 끝: 1615년 12월(겐나 원년, 오사카 전투 뒤의 '겐나 엔부')
  if (S.t >= (1615 - START_YEAR) * 12 + 11 && !S.over) { S.over = {why: 'end'}; S.queue.push({k: 'end'}); }
  if (!head(S)) succession(S);
}
// 가문 순위(무가 세력과 비교)
function clanRank(S) {
  const ours = S.fam.pres + wealth(S) / 800;
  const list = CLANS.filter(C => !C.royal).map(C => ({id: C.id, n: C.n, v: S.clans[C.id].pw})).concat([{id: 'p', n: S.fam.n, v: ours}]);
  list.sort((a, b) => b.v - a.v);
  return {rank: list.findIndex(x => x.id === 'p') + 1, list};
}

/* ── 저장 ── */
const SAVE_KEY = 'sengoku-save-v1';
const saveStr = S => JSON.stringify(S);
function loadStr(s) { const S = JSON.parse(s); if (!(S && S.chars && S.fam)) return null; if (typeof farmInit === 'function') farmInit(S); if (typeof socInit === 'function') socInit(S); return S; }
