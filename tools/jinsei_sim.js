'use strict';
/* 어느 인생 — 자동으로 여러 번 살아 보며 규칙을 점검한다.
   node tools/jinsei_sim.js [몇 번=1000] [bot] [집]   bot: random | work | love | self   집: any | plain | zaibatsu | politic
   멈추는 오류, 넘치는 칸, 채워지지 않은 글({..}, undefined)을 찾고 통계를 낸다. */
const SIM = require('../jinsei/js/sim.js'), R = require('../jinsei/js/rules.js');
const N = +process.argv[2] || 1000, only = process.argv[3], HOUSE = process.argv[4];
const PREF = {
  random: {}, work: { study: 6, juku: 3, over: 6, skill: 4, arbeit: 2 },
  love: { partner: 6, kid: 6, family: 4, friend: 4, love: 5, grand: 5, study: 2 }, self: { hobby: 7, move: 4, rest: 4, friend: 2, study: 2 }
};
function live(seed, bot) {
  const S = SIM.newLife(seed, HOUSE && HOUSE !== 'any' ? { origin: HOUSE } : {}); let q = seed * 7 + 1; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const texts = SIM.birthText(S).lines.slice(); let turns = 0, forks = 0, months = 0;
  while (!S.dead) {
    if (++turns > 1800) throw new Error('끝나지 않는 인생 ' + seed);
    let f; while ((f = SIM.fork(S))) {
      const o = f.options.filter(x => !x.off); if (!o.length) throw new Error('고를 것이 없다: ' + f.id);
      texts.push(f.title, f.text, f.img, ...f.options.flatMap(x => [x.label, x.desc]));
      const res = SIM.choose(S, (o[Math.floor(r() * o.length)]).id); if (res.text) texts.push(res.text, res.img); if (++forks > 900) throw new Error('갈림길이 끝없이 돈다 ' + f.id);
    }
    const most = SIM.stageOf(S).glide || R.runMax, sl = SIM.slots(S), acts = SIM.acts(S), al = {}, pl = []; let free = sl.free;
    for (const p of SIM.plans(S)) {
      const want = { date: 0.15, confess: 0.25, propose: 0.5, baby: 0.8, house: 0.04, job: S.job ? 0.01 : 0.8, trip: 0.1, divorce: 0.001, ending: 0.1, silver: 0.05, sellhouse: 0.001, move: 0.003 }[p.id.split(':')[0]];
      if (p.slots <= free && r() < want) { pl.push(p.id); free -= p.slots; }
    }
    for (let i = 0; free > 0 && i < 60; i++) {
      const w = acts.map(a => (PREF[bot][a.id.split(':')[0]] || 1)), t = w.reduce((a, b) => a + b, 0); let x = r() * t, k = 0; while ((x -= w[k]) > 0 && k < w.length - 1) k++;
      const a = acts[k]; if ((al[a.id] || 0) < a.max) { al[a.id] = (al[a.id] || 0) + 1; free--; }
    }
    if (S.indep && r() < 0.05) { // 재산도 이리저리 만져 본다
      const E = SIM.estate(S), k = E.kinds[Math.floor(r() * E.kinds.length)], u = r();
      if (u < 0.3) SIM.setAuto(S, k.id, Math.floor(r() * 8)); else if (u < 0.6) SIM.trade(S, k.id, S.money * r() * 0.6); else if (u < 0.75) SIM.trade(S, k.id, -k.v * r());
      else if (u < 0.9) { const o = E.shop.filter(x => x.ok); if (o.length) SIM.buyRoom(S, o[Math.floor(r() * o.length)].id); } else if (S.rooms.length) SIM.sellRoom(S, 0);
    }
    texts.push(SIM.scene(S), ...acts.flatMap(a => [a.name, a.desc]));
    const rep = SIM.run(S, al, pl, R.runMax); if (rep.to <= rep.from || rep.to - rep.from > most) throw new Error('달 계산이 틀렸다 ' + seed); months += rep.to - rep.from; rep.blocks.forEach(b => texts.push(b.text, b.img || ''));
    for (const k of ['health', 'mind', 'money', 'study', 'perf', 'wageSum']) if (!Number.isFinite(S[k])) throw new Error(k + ' 값이 깨졌다 ' + seed);
    if (!Number.isFinite(SIM.wealth(S)) || Object.values(S.assets).some(a => a.v < -0.01 || a.b < -0.01)) throw new Error('재산이 깨졌다 ' + seed);
    JSON.parse(JSON.stringify(S));
  }
  const M = SIM.memorial(S); texts.push(...M.obit, ...M.words.map(w => w.text), ...M.things.flat(), ...M.route);
  for (const t of texts) if (t === undefined || t === null || /undefined|NaN|null|\{|\}|\|/.test(t)) throw new Error('덜 채운 글: ' + t + ' seed ' + seed);
  if (months !== S.age) throw new Error('나이와 지난 달이 다르다 ' + seed);
  return { S, M, turns, forks, texts };
}
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], pct = (a, f) => (100 * a.filter(f).length / a.length).toFixed(0) + '%';
if (require.main === module) for (const bot of only ? [only] : Object.keys(PREF)) {
  const L = []; for (let i = 1; i <= N; i++) L.push(live(i, bot));
  const g = (k, f) => L.filter(x => x.S.gender === k).map(x => x.S.dead.age / 12);
  console.log(`\n[${bot}] ${N}번`);
  console.log(' 수명 중앙값 남', med(g('m')).toFixed(1), '여', med(g('f')).toFixed(1), '| 65세 생존 남', pct(g('m'), a => a >= 65), '여', pct(g('f'), a => a >= 65), '| 90세 생존 남', pct(g('m'), a => a >= 90), '여', pct(g('f'), a => a >= 90));
  console.log(' 산 달', med(L.map(x => x.S.age)), '멈춘 횟수', med(L.map(x => x.turns)), '갈림길', med(L.map(x => x.forks)), '| 결혼', pct(L, x => x.M.wed > 0), '아이 있음', pct(L, x => x.M.kids > 0), '평균 아이', (L.reduce((n, x) => n + x.M.kids, 0) / N).toFixed(2), '이혼', pct(L, x => x.S.people.some(p => p.role === 'ex' && p.wasWed)), '집', pct(L, x => x.S.home));
  console.log(' 대졸', pct(L, x => x.S.edu === 'uni'), '| 남긴 돈 중앙값', med(L.map(x => Math.round(SIM.wealth(x.S)))), '만 엔, 복지과', pct(L, x => x.S.flags.welfare), '번아웃', pct(L, x => x.S.flags.burn), '| 마지막 마음', med(L.map(x => Math.round(x.S.mind))), '몸', med(L.map(x => Math.round(x.S.health))), '| 남은 사람 말', med(L.map(x => x.M.words.length)));
}
module.exports = { live };
