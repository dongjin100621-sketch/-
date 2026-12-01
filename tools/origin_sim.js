/* 기원 — 은하 단계 밸런스 시험 (화면 없이)
   사용법: node tools/origin_sim.js [년수=120] [크기=medium] [AI수=5] [시드]
   플레이어 제국도 AI가 대신 굴린다(S.autoPlayer). 10년마다 제국별 성계·행성·인구·함대·기술·수지를 찍는다. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'origin', 'js');
const noop = () => {};
const el = { addEventListener: noop, classList: { add: noop, remove: noop, toggle: noop }, querySelector: () => null, appendChild: noop, children: [], innerHTML: '' };
const ctx = { console, Math, JSON, Date, setTimeout, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop,
  document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], createElement: () => el, body: { dataset: {} } },
  window: {}, addEventListener: noop, localStorage: { getItem: () => null, setItem: noop }, matchMedia: () => ({ matches: false }), devicePixelRatio: 1, performance: { now: () => Date.now() },
  btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary') };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ['core.js', 'evo.js', 'space-data.js', 'space-gen.js', 'space-sim.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8') + '\n;this.O=typeof O!=="undefined"?O:this.O;this.SD=typeof SD!=="undefined"?SD:this.SD;this.SG=typeof SG!=="undefined"?SG:this.SG;this.SS=typeof SS!=="undefined"?SS:this.SS;', ctx, { filename: f });
const { SD, SG, SS, O } = ctx;
const years = +(process.argv[2] || 120), size = process.argv[3] || 'medium', ai = +(process.argv[4] || 5), seed = process.argv[5] ? +process.argv[5] : 12345;
const lin = O.newLineage('시험', 200);
lin.diet = 'omni'; lin.cellParts = { flag: 2, eye: 1, jaw: 1, filter: 1 }; lin.evo = ['spine', 'lungs', 'limbs', 'brain', 'cortex', 'family', 'coop']; lin.biome = 'continental'; lin.ethos = ['inquiry', 'martial']; lin.unify = 'inquiry';
const t0 = Date.now();
const S = SG.generate(lin, { size, ai, crisisYear: +(process.env.CRISIS || 80), seed, diff: 1 });
S.autoPlayer = true;
const row = e => {
  const sys = S.sys.filter(s => s.owner === e.id).length, col = SS.colonies(S, e), pops = col.reduce((s, p) => s + p.pops, 0);
  const n = e.net || {};
  return `${(e.ai ? '  ' : '★ ') + e.name.padEnd(16)} ${e.alive ? '' : '[멸망]'} 성계${String(sys).padStart(3)} 행성${String(col.length).padStart(3)} 인구${String(pops).padStart(4)} 함대${String(Math.round(e.fleetPow)).padStart(6)} 해군${e.naval ? e.naval.used + '/' + e.naval.cap : '-'} 기술${String(Object.keys(e.tech).length).padStart(3)} 연구${String(Math.round((e.rsch.phys || 0) + (e.rsch.soc || 0) + (e.rsch.eng || 0))).padStart(5)} ⚡${Math.round(n.energy || 0)} ◆${Math.round(n.minerals || 0)} ❀${Math.round(n.food || 0)} ⬢${Math.round(n.alloys || 0)} ✦${Math.round(n.authority || 0)} 피로${Math.round(e.exh * 100)}% ${e.lord >= 0 ? '종속' : ''} 크기${e.size}/${e.admin}`;
};
let notes = 0;
for (let d = 1; d <= years * 360; d++) {
  SS.tick(S);
  if (S.lost) { console.log(`\n플레이어 제국이 ${SS.year(S)}년에 멸망했습니다.`); break; }
  if (S.notes) { notes += S.notes.length; S.notes = []; }
  if (d % 3600 === 0) {
    console.log(`\n── ${SS.year(S)}년  전쟁 ${S.wars.length}  위기 ${S.crisis.state}${S.crisis.state === 'active' ? ' 관문' + S.crisis.gates.length + ' ' + S.crisis.wave + '차' : ''}  위기함대 ${S.fleets.filter(f => f.o === -3).reduce((s, f) => s + f.ships.length, 0)}척  괴물 ${S.fleets.filter(f => f.o === -2).length}`);
    for (const e of S.emp) console.log(row(e));
  }
}
const surveyed = S.sys.filter(s => s.surv & 1).length;
console.log(`\n완료: ${years}년, ${((Date.now() - t0) / 1000).toFixed(1)}초, 플레이어 탐사 ${surveyed}/${S.sys.length}, 지배율 ${((S.domin || 0) * 100).toFixed(1)}%, 승리 ${S.won || '-'}, 알림 ${notes}, 저장 크기 ${(JSON.stringify(S).length / 1024).toFixed(0)}KB`);
console.log('최근 기록:'); for (const l of S.log.slice(0, 12)) console.log('  ', l.m.replace(/<[^>]+>/g, ''));
