// 조선 가문기 헤드리스 시험: node tools/joseon_sim.js [seed] [policy]
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'joseon', 'js');
const ctx = {console, Math, JSON, Date, Object, Array, String, Number, Set, Map};
vm.createContext(ctx);
for (const f of ['mapdata.js', 'data.js', 'sim.js', 'events.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^(const|let) /gm, 'var '), ctx, {filename: f});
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
while (!S.over && n < 12 * 700) {
  monthTick(S); n++; auto();
  // 간단한 플레이어 행동: 벼슬 구하기, 혼인, 땅 사기
  if (monthOf(S.t) === 3) {
    famChars(S).filter(c => c.sex === 'm' && ageOf(S, c) >= 18).forEach(c => { if (!c.off) seekOffice(S, c, 0); if (!c.sp && ageOf(S, c) >= 17) { const m = matchList(S, c)[Math.floor(rnd(S)*5)+5]; if (m) marry(S, c, m.id); } });
    if (S.est.rice > 1500) { const r = Object.keys(S.est.land)[0]; if (r) buyLand(S, r, 20); }
  }
  const y = yearOf(S.t);
  if (y % 50 === 0 && y !== lastY) { lastY = y; const Hh = head(S); console.log(y, 'gen', S.ach.gens||1, 'head', fullName(S,Hh), ageOf(S,Hh), rankName(Hh.rank), Hh.off||'-', 'fac', S.fam.fac, 'pres', S.fam.pres.toFixed(1), 'rice', Math.round(S.est.rice), 'land', totalLand(S), 'fam', famChars(S).length, 'wealth', fmtWealth(S, wealth(S))); }
}
console.log('END', dateStr(S.t), S.over, 'events', evN, 'exams', examN, 'log', S.log.length, 'chars', Object.keys(S.chars).length);
console.log('gw', Object.values(S.chars).filter(c=>c.fam==='p').map(c=>c.gw.join('/')).filter(x=>x).length, 'offices ever', S.log.filter(l=>l.k==='off').length);
console.log(S.log.slice(-8).map(l=>dateStr(l.t)+' '+l.m).join('\\n'));
`, ctx);
