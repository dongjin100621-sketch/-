// 변경의 불씨 — 체계 시험(화면 없이). 재능·검술 경지·서클·스킬트리·대제국·저장/옛 저장 이전을 확인한다.
// 사용법: node tools/ember_test.js [씨앗]   → 실패한 확인이 있으면 종료 코드 1
const G = require('./ember_load.js')();
G.headless = true;
const seed = +(process.argv[2] || 8);
let fails = 0, errs = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('  실패:', msg); } else console.log('  통과:', msg); };
const run = n => { for (let t = 0; t < n; t++) { try { G.simTick(); } catch (e) { if (errs++ < 5) console.log('ERR', e.stack.split('\n').slice(0, 4).join(' | ')); } } };

console.log('[재능]');
const rng = G.mkRng(seed), cols = [0, 1, 2, 3].map(() => G.rollColonist(rng));
ok(cols.every(c => c.tal && c.tal.sw >= 1 && c.tal.sw <= 10 && c.tal.mg >= 1 && c.tal.mg <= 10), '정착민 후보마다 재능 1~10');
ok(Math.abs(G.talMul(6) / G.talMul(5) - 1.42) < 1e-9, '재능 한 단계 = 성장 ×1.42');

const pl = G.genPlanet(seed, 9000, {}); let site = null;
for (let i = 0; i < pl.n; i++) if (G.tileBiome(pl, i) === 'temperate' && pl.hill[i] <= 2 && !G.canSettle(pl, i)) { site = i; break; }
G.newGame({ seed, size: 100, diff: 'normal', colonists: cols, planet: { seed, n: 9000 }, site });
const S = G.S, W = S.W, s0 = S.start;
G.tickStory = () => {};

console.log('[검술 경지]');
const c = G.colonists()[0];
c.tal.sw = 9; c.weapon = 'sword';
G.swGain(c, 1000);
ok(G.swOf(c).st === 3 && G.swOf(c).wall, '오러의 벽 앞에서 멈춤 (소드 유저 · 상급)');
for (let k = 0; k < 2000 && G.swOf(c).wall; k++) G.swWallTry(c, 1);
ok(G.swOf(c).st === 4, '벽을 깨면 소드 엑스퍼트');
G.swGain(c, 3000); for (let k = 0; k < 4000 && G.swOf(c).wall; k++) G.swWallTry(c, 1); G.swGain(c, 6000);
ok(G.swOf(c).st === 9, '재능 9는 소드 마스터 · 상급까지');
const low = G.colonists()[1]; low.tal.sw = 3; G.swGain(low, 20000);
ok(G.swOf(low).st <= G.TAL_SWCAP[3] && G.swOf(low).v < G.SW_TH[G.TAL_SWCAP[3] + 1], '재능 3은 상한 경지에서 멈춤');

console.log('[스킬트리]');
const before = G.swOf(c).pts;
G.autoTree(c, 'sw');
ok(before > 0 && G.swOf(c).pts < before && Object.keys(G.swOf(c).tree).length > 10, '점수 자동 배분으로 노드를 익힘');
ok(Object.keys(G.ART_TREE.sw.nodes).length === 51 && Object.keys(G.ART_TREE.mg.nodes).length === 51, '검법·마법 트리 각 51노드');
const fx = G.swFx(c);
ok(fx.dmgMul > 2, '소드 마스터의 근접 피해 배율 > 2 (' + fx.dmgMul.toFixed(2) + ')');

console.log('[마법·서클]');
ok(Object.keys(G.SPELLS).length === 18, '주문 18종');
const mg = G.colonists()[2]; mg.tal.mg = 9; mg.sk.arcane.lv = 18; const m = G.magOf(mg);
ok(G.magMaxLv(mg) === 9, '재능 9·비전 18 → 9서클 가능');
mg.tal.mg = 3; ok(G.magMaxLv(mg) <= G.TAL_MGCAP[3], '재능 3은 서클 상한이 낮음'); mg.tal.mg = 9;
m.lv = 8; m.mana = 7400; G.manaGain(mg, 200);
ok(m.mana >= 7500, '마나 수치가 오름');
m.focus = 1; m.heat = 0; mg.castCd = 0; m.lv = 9; if (!m.known.includes('meteor')) m.known.push('meteor');
const e = G.spawnKind('orc', 'enemy', s0 + 12 + 2 * W);
const r = G.castSpell(mg, 'meteor', G.ptile(e));
ok(!r, '9서클 주문(운석) 시전' + (r ? ' — ' + r : ''));

console.log('[대제국]');
const H = S.empire && S.empire.houses || [];
const n = k => H.filter(h => h.rank === k).length;
ok(n('emperor') === 1 && n('duke') === 2 && n('marquis') === 3 && n('count') >= 5, `가문 위계 황제 1·공작 2·후작 3·백작 ${n('count')}`);
ok(!!G.liege(), '우리 마을의 주군 가문이 있음');
ok(G.TITLES.length === 7 && G.TITLES.some(t => t.name === '후작'), '작위 7단계(후작 포함)');
for (const k of ['feud', 'tourney', 'levy', 'banquet']) { G.dropItem(s0 + 3, 'gold', 500); G.colonists()[0].title = 4; G.EV[k](); }

console.log('[진행·저장]');
run(G.DAY * 2);
const str = G.serialize(); G.deserialize(str);
ok(G.S.pawns.filter(p => p.sw).length > 0 && G.S.empire.houses.length === H.length, '저장·불러오기 뒤 검술·가문 유지');
const o = JSON.parse(str); delete o.empire; o.realm.tv = 0; for (const p of o.pawns) if (p.fac === 'col') p.title = 5;
G.deserialize(JSON.stringify(o));
ok(G.S.empire.houses.length > 0 && G.colonists().every(p => p.title === 6), '옛 저장: 제국 생성, 옛 공작(5) → 공작(6)');
run(G.TPH * 6);
ok(errs === 0, '실행 오류 0');
console.log(fails ? `실패 ${fails}` : '모두 통과');
process.exit(fails ? 1 : 0);
