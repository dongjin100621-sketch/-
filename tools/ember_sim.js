/* 변경의 불씨 — 화면 없이 시뮬레이션 시험
   사용법: node tools/ember_sim.js [일수=20] [시드=7] [난이도=normal] [생물군계=temperate] [지도 크기=100]
   간단한 봇이 비축소·경작지·모닥불·침대·서재·벽을 세우고 연구를 고른다. 하루마다 정착민 상태와 마을 지표를 찍는다. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'ember', 'js');
const ctx = { console, Math, JSON, Date, Map, Set, Object, Array, Uint8Array, Uint16Array, Int32Array, Float32Array,
  btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary') };
ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['core.js', 'data.js', 'data2.js', 'planet.js', 'world.js', 'pawns.js', 'jobs.js', 'combat.js', 'story.js'])
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const G = ctx.G; G.headless = true;
const _letter = null;
const days = +(process.argv[2] || 20), seed = +(process.argv[3] || 7), diff = process.argv[4] || 'normal', biome = process.argv[5] || 'temperate', msize = +(process.argv[6] || 100);
const rng = G.mkRng(seed);
const cols = [0, 1, 2].map(() => G.rollColonist(rng));
const t0 = Date.now();
const pl = G.genPlanet(seed, 9000, {});
let site = null; for (let i = 0; i < pl.n; i++) if (G.tileBiome(pl, i) === biome && pl.hill[i] <= 1 && !G.canSettle(pl, i)) { site = i; break; }
G.newGame({ seed, size: msize, diff, colonists: cols, planet: { seed, n: 9000 }, site });
console.log('착륙지', G.S.biome, G.HILLS[G.S.hill], '연평균', Math.round(G.S.clim.t), '진폭', Math.round(G.S.clim.a), '세력', G.S.facs.map(f => f.name + f.gw).join(' '), '유적', !!G.S.ruins);
const S = G.S, W = S.W, sx = S.start % W, sy = (S.start / W) | 0;

function rect(x0, y0, w, h, fn) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (G.inb(x, y)) fn(x + y * W, x, y); }
function zone(type, x0, y0, w, h) { const z = G.newZone(type); rect(x0, y0, w, h, i => { if (G.zoneOk(type, i) && !S.zone[i]) G.setZone(i, z.id); }); return z; }
function bp(k, x, y) { const i = x + y * W; if (G.inb(x, y) && !G.canPlace(k, i)) return G.placeBp(k, i); return null; }
function bill(b, r, mode, n) { if (b) b.bills.push({ id: S.nextId++, r, mode, n, left: n }); }

// 봇: 첫날 배치
zone('stock', sx - 3, sy + 2, 7, 5);
const gz = zone('grow', sx + 6, sy - 6, 7, 7); gz.crop = 'potato';
const gz2 = zone('grow', sx - 13, sy - 6, 6, 6); gz2.crop = 'wheat';
const camp = bp('campfire', sx, sy - 2); bill(camp, 'meal', 'until', 15);
bp('table', sx + 2, sy - 2);
// 오두막: 7x5 나무 벽, 침대 3
const hx = sx - 4, hy = sy - 9;
rect(hx, hy, 8, 6, (i, x, y) => { const edge = x === hx || y === hy || x === hx + 7 || y === hy + 5; if (edge) { if (x === hx + 3 && y === hy + 5) bp('door_wood', x, y); else bp('wall_wood', x, y); } });
for (let k = 0; k < 3; k++) bp('bed', hx + 1 + k * 2, hy + 1);
const study = bp('study', sx + 4, sy + 4);
const bench = bp('butcher', sx - 5, sy + 4); bill(bench, 'butcher', 'forever');
const wb = bp('workbench', sx + 6, sy + 4); bill(wb, 'shortbow', 'n', 2);
const tl = bp('tailor', sx + 8, sy + 4);
bp('grave', sx + 12, sy + 8); bp('grave', sx + 13, sy + 8); bp('grave', sx + 14, sy + 8);
bp('horseshoe', sx + 3, sy - 4);
for (let k = -2; k <= 2; k++) bp('torch', sx + k * 4, sy + 1);
S.research.cur = 'stonework';
// 나무 베기·사냥 지정
let chop = 0; for (let i = 0; i < S.plant.length && chop < 40; i++) if (S.plant[i] && G.PLANT[S.plant[i]].tree && G.tdist(i, S.start) < 18) { S.desig[i] |= 1; chop++; }
for (const p of S.pawns) if (p.fac === 'wild' && (p.kind === 'deer' || p.kind === 'rabbit')) S.huntSet[p.id] = true;

/* 봇 전투: 적이 마을 25칸 안에 오면 모두 징집, 근접 무기는 가장 가까운 적에게 돌격 */
function botFight() {
  const c = G.colonyCenter(), cx = c % W, cy = (c / W) | 0;
  const foes = S.pawns.filter(p => !p.dead && !p.down && p.fac === 'enemy' && !p.dormant && Math.hypot(p.x - cx, p.y - cy) < 25);
  for (const p of G.colonists()) {
    if (p.down || p.mental) continue;
    if (foes.length && !p.drafted && G.isViolent(p)) { G.setDraft(p, true); p.order = { type: 'move', to: c }; }
    if (!foes.length && p.drafted) G.setDraft(p, false);
    if (p.drafted && foes.length && G.weaponOf(p).melee && (!p.order || p.order.type !== 'attack')) {
      const t = foes.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (Math.hypot(t.x - p.x, t.y - p.y) < 10) p.order = { type: 'attack', id: t.id };
    }
  }
}
const order = ['stonework', 'cookery', 'herbal', 'furwork', 'smithing', 'longbow', 'traps', 'devotion', 'brewing', 'chain', 'arcane1', 'fortify', 'silverwork', 'plate', 'wards', 'charter'];
let errors = 0, letters = 0;
G.onLetter = o => { letters++; if (process.env.V) console.log('   ✉', G.dateText(), o.title); };
const ord = S.letters.length;
for (let d = 1; d <= days; d++) {
  for (let t = 0; t < G.DAY; t++) {
    try { G.simTick(); } catch (e) { errors++; if (errors < 5) console.error('오류', S.tick, e.stack); }
    if (t % 30 === 0) botFight();
    if (S.over === 'lost') break;
  }
  if (!S.research.cur) S.research.cur = order.find(k => !S.research.done[k] && G.RESEARCH[k].req.every(r => S.research.done[r]) && !G.RESEARCH[k].arc) || null;
  // 둘째 날: 석공술 이후 화덕
  if (S.research.done.cookery && !S.bot1) { S.bot1 = 1; const h = bp('hearth', sx + 1, sy - 4); bill(h, 'feast', 'until', 6); bill(h, 'meal', 'until', 20); }
  if (S.research.done.stonework && !S.bot2) { S.bot2 = 1; bp('fireplace', hx + 6, hy + 4); }
  if (S.research.done.herbal && !S.bot3) { S.bot3 = 1; const a = bp('apothecary', sx + 10, sy + 4); bill(a, 'medicine', 'until', 10); const z = zone('grow', sx + 6, sy + 10, 5, 4); z.crop = 'herb'; }
  if (S.research.done.furwork && !S.bot4) { S.bot4 = 1; bill(tl, 'fur', 'n', 3); }
  // 겨울 대비 추가 침대
  const cs = G.colonists();
  const beds = [...S.blds.values()].filter(b => G.BLD[b.t].bed).length;
  if (cs.length > beds) bp('bed', hx + 1 + (beds % 3) * 2, hy + 3);
  if (S.over === 'lost') { console.log(`\n${d}일째 전멸`); break; }
  const food = G.countCat('food'), meals = G.countItem('meal') + G.countItem('feast');
  const lords = S.lords.map(l => `${l.name}(${l.stage})`).join(',');
  console.log(`D${String(G.day()).padStart(3)} ${G.dateText().padEnd(12)} ${Math.round(G.outTemp())}°C ${S.weather.k.padEnd(5)} 정착민 ${cs.length} 음식 ${food}(식사 ${meals}) 목재 ${G.countItem('wood')} 재산 ${Math.round(G.wealth())} 연구 ${Object.keys(S.research.done).length}${S.research.cur ? '(' + S.research.cur + ' ' + Math.round(S.research.prog[S.research.cur] || 0) + ')' : ''} 건물 ${[...S.blds.values()].filter(b => !b.bp).length}/${S.blds.size} 처치 ${S.stats.kills} 사망 ${S.stats.dead} ${lords}`);
  for (const p of cs) console.log(`     ${p.name.padEnd(12)} 기분 ${Math.round(p.mood)} 식 ${p.food.toFixed(2)} 휴 ${p.rest.toFixed(2)} 여 ${p.joy.toFixed(2)} 피 ${p.blood.toFixed(2)} 상처 ${Math.round(G.dmgSum(p))} ${p.down ? '쓰러짐 ' : ''}${p.mental ? p.mental.k + ' ' : ''}${p.job ? p.job.type : '-'} ${p.weapon || ''} ${p.armor || ''} ${p.hed.map(h => h.k + h.sev.toFixed(2)).join(' ')}`);
}
const save = G.serialize();
G.deserialize(save);
console.log(`\n완료 ${((Date.now() - t0) / 1000).toFixed(1)}초, 오류 ${errors}, 편지 ${S.letters.length}, 저장 크기 ${(save.length / 1024).toFixed(0)}KB, 다시 불러온 정착민 ${G.colonists().length}`);
console.log("사망:", JSON.stringify(S.fallen)); for (const l of S.letters.filter(l => l.title === "죽음")) console.log("  ", l.text.split("\n")[0]);
console.log("최근 기록:"); for (const l of S.log.slice(-15)) console.log('   ', l.text);
