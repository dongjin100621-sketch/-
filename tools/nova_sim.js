/* 노바 — 밸런스 시험 (화면 없이, 플레이어 세력도 AI가 운영)
   사용법: node tools/nova_sim.js [턴=150] [크기=medium] [AI수=4] [시드] [세력=aurel] */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'nova', 'js');
const noop = () => {};
const ctx = { console, Math, JSON, Date, Promise, setTimeout, document: { querySelector: () => null, addEventListener: noop, createElement: () => ({}) }, window: {} };
vm.createContext(ctx);
for (const f of ['core.js', 'data.js', 'gen.js', 'sim.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8') + ';this.D=typeof D!=="undefined"?D:this.D;this.GEN=typeof GEN!=="undefined"?GEN:this.GEN;this.NOVA=typeof NOVA!=="undefined"?NOVA:this.NOVA;', ctx, { filename: f });
const { D, GEN, NOVA } = ctx;
const turns = +(process.argv[2] || 150), size = process.argv[3] || 'medium', ai = +(process.argv[4] || 4), seed = process.argv[5] ? +process.argv[5] : 42, fac = process.argv[6] || 'aurel';
(async () => {
  const t0 = Date.now();
  const S = GEN.generate({ size, ai, seed, fac, diff: 1 });
  S.autoPlayer = true;
  const row = e => { const sys = NOVA.mySys(S, e), n = e.net || {}; return `${(e.id ? '  ' : '★ ') + e.name.padEnd(10)}${e.alive ? '' : '[멸망]'} 성계${String(sys.length).padStart(3)} 인구${String(n.pops || 0).padStart(4)} 생산${String(Math.round(n.ind || 0)).padStart(4)} 과학${String(Math.round(n.sci || 0)).padStart(4)} ¤${String(Math.round(n.cred || 0)).padStart(4)}(${Math.round(e.res.cred)}) ✦${Math.round(n.inf || 0)} 기술${String(Object.keys(e.tech).length).padStart(3)} 전력${String(Math.round(NOVA.empPower(S, e))).padStart(5)} 만족${Math.round(e.approval)} 함선${S.fleets.filter(f => f.o === e.id).reduce((s, f) => s + f.ships.length, 0)} 티${e.strat.titan} 점수${e.score} 벌어들인¤${Math.round(e.credEarned)}`; };
  for (let t = 1; t <= turns; t++) {
    await NOVA.endTurn(S, null);
    S.notes = [];
    if (t % 25 === 0 || S.over) {
      const wars = []; for (const a of S.emp) for (const b of S.emp) if (a.id < b.id && a.rel[b.id].state === 'war') wars.push(a.id + '-' + b.id);
      console.log(`\n── ${S.turn - 1}턴  전쟁 [${wars.join(' ')}]  소수 문명 ${S.sys.filter(s => s.minor).length}`);
      for (const e of S.emp) console.log(row(e));
    }
    if (S.lost && !S.over) { console.log('\n결과:', S.turn - 1, '턴 플레이어 멸망'); break; }
    if (S.over) { console.log('\n결과:', S.turn - 1, '턴', JSON.stringify(S.won)); break; }
  }
  console.log(`\n${((Date.now() - t0) / 1000).toFixed(1)}초, 저장 ${(JSON.stringify(S).length / 1024).toFixed(0)}KB`);
  console.log(S.log.slice(0, 10).map(l => '  ' + l.m.replace(/<[^>]+>/g, '')).join('\n'));
})();
