// 전국 가문기 헤드리스 시험: node tools/sengoku_sim.js [seed] [policy]
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'sengoku', 'js');
const ctx = {console, Math, JSON, Date, Object, Array, String, Number, Set, Map};
vm.createContext(ctx);
for (const f of ['mapdata.js', 'data.js', 'sim.js', 'events.js', 'farm.js', 'farmbld.js', 'office.js', 'social.js', 'balance.js', 'gibang.js', 'war.js', 'rule.js'].filter(f => fs.existsSync(path.join(dir, f)))) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^(const|let) /gm, 'var '), ctx, {filename: f});
const seed = +(process.argv[2] || 7), pol = process.argv[3] || 'first';
vm.runInContext(`
var S = newGame({seed: ${seed}, clan: ${seed % 20}, bg: 'scholar', name: '시험'});
var n = 0, errs = [], evN = 0, examN = 0;
function auto() {
  while (S.queue.length) {
    const q = S.queue[0]; const v = evView(S, q);
    if (!v) { S.queue.shift(); continue; }
    evN++; if (q.k === 'exam') examN++;
    const ok = v.choices.map((c, i) => [c, i]).filter(x => !x[0].dis);
    const i = '${pol}' === 'rand' ? ok[Math.floor(rnd(S) * ok.length)][1] : (ok[0] ? ok[0][1] : 0);
    resolveChoice(S, i);
  }
}
var lastY = 0;
var t0 = S.t;
while (!S.over && n < 30 * 12 * 700) {
  dayTick(S); n++; auto();
  if (S.d !== 1) continue;
  // 간단한 플레이어 행동: 벼슬 구하기, 혼인, 땅 사기
  if (monthOf(S.t) === 3) {
    famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 18).forEach(c => { if (!c.off) seekOffice(S, c, 0); if (!c.sp && ageOf(S, c) >= 17) { const m = matchList(S, c)[Math.floor(rnd(S)*5)+5]; if (m) marry(S, c, m.id); } });
    if (S.est.rice > 1500) { const r = Object.keys(S.est.land)[0]; if (r) buyLand(S, r, 20); }
    if ('${pol}' === 'greedy') { S.auto = {exam: 2, seek: 1, marry: 1, edu: 1, msg: 1, reserve: 1000}; RIDS.slice().sort((a, b) => DO_INFO[doOf(b)].yld / landPrice(S, b) - DO_INFO[doOf(a)].yld / landPrice(S, a)).forEach(r => { if (S.est.rice > 1500) buyMax(S, r); }); }
    // 농사·관직 행동도 시험한다
    const rs = Object.keys(S.est.land);
    rs.forEach((r, i) => { setFarm(S, r, 'ian', 1); setFarm(S, r, 'maeum', distSeat(S, r) > 40 ? 1 : 0); if (i === 1) setFarm(S, r, 'mode', yearF(S) >= 1650 ? 'doji' : 'jik'); if (i === 0) setFarm(S, r, 'crop', yearF(S) >= 1620 ? 'tobacco' : 'cotton'); if (i === 2) setFarm(S, r, 'hide', 0.1); });
    if (S.est.rice > 800 && S.est.reclaim.length < 2) startReclaim(S, rs[0], ['jinjeon', 'gaegan', 'hwajeon', 'ganchok'][Math.floor(rnd(S) * 4)], 50, 'norm');
    if (yearF(S) < 1894 && S.est.rice < 100) borrowHwan(S, 50);
    if (S.est.rice > 400) { const r0 = rs[Math.floor(rnd(S) * rs.length)]; if (r0) { startBuild(S, r0, BLD_K[Math.floor(rnd(S) * BLD_K.length)]); ['ox', 'pig', 'chick', 'horse'].forEach(a => buyLiv(S, r0, a, a === 'chick' ? 20 : 3)); } Object.keys(NONGBEOP).forEach(k => learnTech(S, k)); }
    // 군사·다스림
    if (typeof milOf === 'function') {
      const M = milOf(S);
      if (S.est.rice > 300 && M.ashi < 30) hireAshi(S, 10);
      if (S.est.rice > 500) { buyTeppo(S, 5); upArm(S); buildCastle(S); buildTown(S); buildRoad(S); }
      M.train = S.est.rice > 400 ? 1 : 0;
      const rp = roninPool(S); if (rp[0] && S.est.rice > 300) hireKashin(S, rp[0].id);
      M.kashin.forEach((k, i) => setRole(S, k.id, ['bushou', 'kanjo', 'karo', 'gundai', 'teppo'][i % 5]));
      if (S.est.rice > 600 && rnd(S) < 0.3) { const tg = privTargets(S); if (tg[0]) privWar(S, tg[0]); }
      setRule(S, 'raku', 1); setRule(S, 'patrol', S.est.rice > 300 ? 1 : 0); setRule(S, 'seki', rnd(S) < 0.3 ? 1 : 0);
      makeLaw(S); selfKenchi(S); kishin(S); MINES.forEach(X => mineUp(S, X.k));
    }
    // 교유·기방·왕실·가문 관계
    const men = S.est.rice > 500 ? famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 16) : [];
    const ns = npcList(S);
    men.forEach(a => { poemNpc(S, a, ns[Math.floor(rnd(S) * ns.length)].id); heonsi(S, a); });
    if (men[0]) { sihoe(S, men[0]); const tw = giTowns(); const L = giRoster(S, tw[Math.floor(rnd(S) * tw.length)]); const g = L[0]; giVisit(S, men[0], g.id); giPoem(S, men[0], g.id); giGift(S, men[0], g.id, ['s', 'm', 'l'][Math.floor(rnd(S) * 3)]); if (typeof giBanquet === 'function') { giBanquet(S, men[0], g.id); if (rnd(S) < 0.1) giYield(S, men[0], g.id); } if (S.est.rice > 900) giTake(S, men[0], g.id); }
    if (S.est.rice > 500) { jinsang(S); clanGift(S, CLANS[Math.floor(rnd(S) * CLANS.length)].id); CLANS.forEach(C => clanMend(S, C.id)); }
    if (S.est.rice > 3000 && rnd(S) < 0.05) { const r = RIDS[Math.floor(rnd(S) * RIDS.length)]; moveSeat(S, r); }
    famChars(S).filter(c => c.off).forEach(c => { const g = grpOf(c); setPolicy(S, c, 's', Object.keys(POLICY[g])[Math.floor(rnd(S) * 3)]); setPolicy(S, c, 'f', Object.keys(CHILSA)[Math.floor(rnd(S) * 7)]); officeAct(S, c); });
  }
  const y = yearOf(S.t);
  if (y % 20 === 0 && y !== lastY) { lastY = y; const Hh = head(S); console.log(y, 'gen', S.ach.gens||1, 'head', fullName(S,Hh), ageOf(S,Hh), rankName(Hh.rank), Hh.off||'-', 'fac', S.fam.fac, 'pres', S.fam.pres.toFixed(1), 'rice', Math.round(S.est.rice), 'land', totalLand(S), 'fam', famChars(S).length, 'wealth', fmtWealth(S, wealth(S)), 'inc', Math.round(S.est.lastInc||0), 'liv', Math.round(S.est.lastLiv||0), 'bld', Math.round(bldValue(S)), 'mg', Math.round(estateMgmt(S)), 'maxshare', Math.max(0, ...Object.keys(S.est.land).map(r => S.est.land[r] / landCap(S, r))).toFixed(2), 'nreg', Object.keys(S.est.land).length); }
}
if (typeof milOf === 'function') { const M = milOf(S); console.log('mil', JSON.stringify({ashi: M.ashi, teppo: M.teppo, arm: M.arm, castle: M.castle, fav: Math.round(M.fav), merit: M.merit, kanjo: M.kanjo, kashin: M.kashin.length, battles: M.hist.length, town: S.rule.town, peace: Math.round(S.rule.peace), mines: S.rule.mines, troops: troopsOf(S).tot})); const wk = {}; S.log.filter(l => l.k === 'war').forEach(l => { const m = l.m.match(/출진하다|귀환|지행 가증|빼앗다|실패하다|전사|가신으로|출분|완공|내통|농성|몰수|인질|핑계/); if (m) wk[m[0]] = (wk[m[0]] || 0) + 1; }); console.log('war', JSON.stringify(wk)); }
console.log('END', dateStr(S.t), 'days', n, S.over, 'events', evN, 'exams', examN, 'log', S.log.length, 'chars', Object.keys(S.chars).length);
console.log('gw', Object.values(S.chars).filter(c=>c.fam==='p').map(c=>c.gw.join('/')).filter(x=>x).length, 'offices ever', S.log.filter(l=>l.k==='off').length);
console.log(S.log.slice(-8).map(l=>dateStr(l.t)+' '+l.m).join('\\n'));
`, ctx);
vm.runInContext(`
const pp = Object.values(S.chars).filter(c => c.pp && c.pp.length);
console.log('pokpyeom people', pp.length, 'grades', JSON.stringify(pp.slice(0,5).map(c=>c.pp)));
const kinds = {}; S.log.forEach(l => { const m = l.m.match(/완공|우역|징발|목축|들이다|과만|체직|암행|파직|진휼|탄핵|가뭄|큰물|병충해|보리|환곡|개간|양전|영전|상피|은결|숨긴/); if (m) kinds[m[0]] = (kinds[m[0]]||0)+1; });
console.log('kinds', JSON.stringify(kinds));
console.log('ledger', JSON.stringify(S.est.ledger.slice(-3).map(l => [l.y, Math.round(l.inc), Math.round(l.sal), Math.round(l.tax), Math.round(l.lab||0)])));
console.log('tax', JSON.stringify(S.est.taxLog));
const sk = {}; S.log.forEach(l => { const m = l.m.match(/벗을 맺다|지기가|시인으로|문장가|헌시|응제시|시회|정을 나누는|소실로|서자|서녀|거두다|풍류객|난봉|간택|부마|외척|본가를|예물|화해|천거|진상|상사병|한품서용|서자 .*대를/); if (m) sk[m[0]] = (sk[m[0]]||0)+1; });
console.log('social', JSON.stringify(sk));
const gk = {}; S.log.forEach(l => { const m = l.m.match(/풍류 연회|화답|사람들 입에|속량해 데려갔다|시를 겨루어|수청|매질|의기|빼앗겼다/); if (m) gk[m[0]] = (gk[m[0]]||0)+1; });
console.log('gibang', JSON.stringify(gk), 'gi', Object.values(S.chars).filter(c => c.gi && c.fam === 'gi').length, 'fame>=75', Object.values(S.chars).filter(c => c.gi && c.fam === 'gi' && c.fame >= 75).length);
const allTr = {}; Object.values(S.chars).forEach(c => c.tr.forEach(t => { if (TRAITS[t] && TRAITS[t].cat === 'gene') allTr[t] = (allTr[t]||0)+1; }));
console.log('genes', JSON.stringify(allTr), 'roy', Math.round(S.fam.roy), 'npc', npcList(S).length, 'chars', Object.keys(S.chars).length, 'save KB', Math.round(JSON.stringify(S).length/1024));
const shr = Object.keys(S.est.land).map(r => [regionName(r), S.est.land[r], landCap(S, r)]).sort((a, b) => b[1] / b[2] - a[1] / a[2]);
console.log('landcap', 'regions', shr.length, 'top', JSON.stringify(shr.slice(0, 4)), 'mg', Math.round(estateMgmt(S)), 'ledger mg', JSON.stringify(S.est.ledger.slice(-2).map(l => Math.round(l.mg || 0))));
console.log('kyoto farm', regionFarm(ridByName('교토')), 'cap', landCap(S, ridByName('교토')), 'niigata', regionFarm(ridByName('니가타')), 'total farm', RIDS.reduce((a, r) => a + regionFarm(r), 0), 'total gyeol', Math.round(RIDS.reduce((a, r) => a + regionGyeol(r), 0)));
console.log('rel', JSON.stringify(Object.fromEntries(Object.entries(S.fam.rel).map(([k,v])=>[k,Math.round(v)]))));
`, ctx);
