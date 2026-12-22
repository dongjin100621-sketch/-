/* 묵검행 무공 규칙 검사: 심법, 기세, 막기 깨기, 끊기, 갈래, 연환, 절초, 옛 저장 파일을 하나씩 확인한다.
   node tools/murim_arts.js [화면을 저장할 폴더]   (playwright 가 필요하다) */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' }, root = path.join(__dirname, '..'), out = process.argv[2];
(async () => {
  const s = http.createServer((r, w) => { let p = path.join(root, r.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { w.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(p)] || 'text/plain' }); w.end(d); }); }); await new Promise((r) => s.listen(0, r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage({ viewport: { width: 1180, height: 640 } }), errs = []; pg.on('pageerror', (e) => errs.push(e.stack));
  await pg.goto(`http://localhost:${s.address().port}/murim/?q=${out ? 'mid' : 'low'}&debug&fast&nolock`); await pg.waitForFunction(() => document.body.dataset.mode === 'title');
  /* 새 심법 칸이 없는 옛 저장을 이어 하기로 연다 */
  await pg.evaluate(async () => { __M.manual = true; document.querySelector('#bNew').click(); while (__M.mode !== 'play') await new Promise((r) => setTimeout(r, 20)); const S = JSON.parse(JSON.stringify(__M.S)); delete S.school; delete S.art; delete S.way; S.sk = { wave: 1, flash: 1, whirl: 1 }; localStorage.setItem('murim.save.v1', JSON.stringify(S)); localStorage.setItem('murim.keys.v1', JSON.stringify({ heavy: ['KeyG'] })); });
  await pg.reload(); await pg.waitForFunction(() => document.body.dataset.mode === 'title'); await pg.click('#bCont');
  const R = await pg.evaluate(async () => {
    const G = __M, P = G.player, g = await import('./js/game.js'), A = await import('./js/arts.js'), K = await import('./js/keys.js'), { SKILL, CFG } = await import('./js/data.js'), R = []; G.manual = true; G.Story.triggers;
    const ok = (n, v, x = '') => R.push([!!v, n, x]), run = (t) => { for (let i = 0; i < t * 60; i++) G.step(1 / 60); }, S = () => G.S;
    const set = (k, n = 1, L = [['bandit', 0, 2.2]], w = 0) => { g.clearFoes(); G.boss = null; G.timers.length = 0; G.slow = G.stop = 0; P.reset(); S().school = k; S().art[k] = CFG.art[n - 1]; S().way[k] = w; P.place(-6, 13, 0); P.hp = P.hpM; P.mp = P.mpM; return L.map(([t, x, z]) => { const e = g.spawn(t, x - 6, 13 + z, { yaw: Math.PI }); e.state = 'chase'; e.cd = 99; e.T = { ...e.T, guard: 0 }; return e; }); };
    const swing = (e, red) => { e.state = 'attack'; e.atk = { s: [{ m: 'slashR', wind: .6, act: .1, rec: .4, dmg: 10, range: 3, arc: 2, lunge: 0, red }], i: 0, t: 0 }; e.atk.a = e.atk.s[0]; };
    ok('옛 저장을 이어도 심법이 생긴다', S().school === 'moon' && S().art.wind === 0 && S().sk.whirl);
    ok('바꿔 둔 키(G)를 절초가 빼앗지 않는다', K.actOf('KeyG') === 'heavy' && K.actOf('KeyP') === 'ult', K.actOf('KeyG'));
    let [e] = set('moon'); swing(e); run(.52); G.input.block = true; run(.2); G.input.block = false; ok('월영: 흘리면 기세 +1', P.flow === 1, P.flow);
    let h = e.hp; e.state = 'chase'; e.cd = 9; run(.05); P.press('light'); run(.35); const c1 = h - e.hp, f0 = P.flow; [e] = set('moon'); h = e.hp; P.press('light'); run(.35); ok('월영: 반격이 맞으면 기세가 또 오른다', f0 === 2, f0); ok('월영: 반격이 보통보다 세다', c1 > (h - e.hp) * 1.6, `${c1.toFixed(1)} / ${(h - e.hp).toFixed(1)}`);
    [e] = set('wind'); swing(e, 1); run(.5); P.press('dodge'); run(.35); ok('유풍: 잔영을 남기면 기세 +1', P.flow === 1, P.flow);
    [e] = set('moon'); swing(e, 1); run(.5); P.press('dodge'); run(.35); ok('월영일 때 잔영은 기세를 주지 않는다', P.flow === 0, P.flow);
    [e] = set('thun', 1, [['brute', 0, 2.4]]); swing(e, 1); run(.1); P.press('heavy'); run(.6); ok('뇌정: 치려는 적을 강공으로 끊는다', P.flow === 1 && e.state !== 'attack', P.flow + e.state);
    [e] = set('moon', 1, [['brute', 0, 2.4]]); swing(e, 1); run(.1); P.press('heavy'); run(.45); ok('월영 강공은 붉은 공격을 끊지 못한다', P.flow === 0);
    [e] = set('moon'); e.state = 'guard'; e.st = 3; e.blk = 0; h = e.hp; P.press('light'); run(.3); ok('막는 적에게 가벼운 검은 통하지 않는다', e.hp === h); P.press('light'); run(.4); ok('두 번 튕기면 되받아치려 한다', e.state !== 'guard', e.state);
    [e] = set('moon'); e.state = 'guard'; e.st = 3; e.blk = 0; h = e.hp; P.press('heavy'); run(.55); ok('강공은 막기를 깨고 기세를 준다', e.hp < h && P.flow === 1 && e.state !== 'guard', e.state);
    set('wind', 1, []); P.flow = 2; const hit = (d) => { P.inv = 0; P.hurt({ pos: { x: 0, y: P.pos.y, z: P.pos.z + 1 } }, { dmg: d }); }; hit(9); ok('작게 맞으면 기세를 지킨다', P.flow === 2); hit(18); ok('크게 맞으면 하나 잃는다', P.flow === 1);
    set('moon', 1, []); const a = P.mp; P.press('wave'); run(.05); const m1 = a - P.mp; run(.8); const mm = P.mp; P.press('whirl'); run(.05); ok('연환: 다른 무공을 이으면 내력이 절반', mm - P.mp < SKILL.whirl.mp * .6 && S().school === 'wind', (mm - P.mp).toFixed(1));
    set('moon', 1, []); P.press('wave'); run(.25); ok('1성 월광참은 검기 하나', G.shots.length === 1, G.shots.length); set('moon', 2, []); P.press('wave'); run(.25); ok('쌍월은 둘', G.shots.length === 2); set('moon', 2, [], 1); P.press('wave'); run(.25); ok('만월은 큰 하나', G.shots.length === 1 && G.shots[0].sz > 1);
    [e] = set('wind', 2, [['bandit', 0, 5.2]]); P.press('whirl'); run(.7); ok('용권이 적을 끌어당긴다', Math.hypot(e.pos.x + 6, e.pos.z - 13) < 3.9, Math.hypot(e.pos.x + 6, e.pos.z - 13).toFixed(1));
    set('thun', 2, []); P.press('flash'); run(.6); const f1 = P.mp; P.press('flash'); run(.2); ok('연섬: 두 번째는 내력이 들지 않는다', P.mp >= f1 && P.state === 'flash'); run(.6); const f2 = P.mp; P.press('flash'); run(.1); ok('세 번째는 내력이 든다', P.mp < f2 - 30);
    set('moon', 2, []); P.flow = 3; P.press('ult'); run(.1); ok('2성이면 절초가 나가지 않는다', P.state !== 'ult' && P.flow === 3);
    S().sk.whirl = 0; set('wind', 3, []); P.flow = 3; P.press('ult'); run(.1); ok('초식을 몰라도 3성이면 절초가 나간다', P.state === 'ult'); S().sk.whirl = 1;
    const near = [['brute', 0, 3], ['brute', 2.5, 1], ['brute', -2.5, 1]], res = {};
    for (const k of ['moon', 'wind', 'thun']) { const L = set(k, 3, near); P.flow = 3; P.press('ult'); run(.1); const st = P.state; run(2.6); res[k] = L.map((q) => Math.round(125 - Math.max(0, q.hp))); ok('절초가 나간다: ' + k, st === 'ult' && P.flow < 3 && res[k].some((v) => v > 40) && !['ult'].includes(P.state) && Math.hypot(P.pos.x + 6, P.pos.z - 13) < 14, res[k].join(',')); }
    ok('검사 자리가 평평하다', Math.abs(G.world.floor(-6, 13, 999) - G.world.floor(-6, 15.6, 999)) < 1, [G.world.floor(-6, 13, 999), G.world.floor(-6, 15.6, 999)].map((v) => v.toFixed(1)).join('/'));
    for (const k of ['moon', 'wind', 'thun']) { const [q] = set(k, 3, [['seo', 0, 2.6]]); q.go = 1; const h0 = q.hp; P.flow = 3; P.press('ult'); run(2.4); R.push([true, `두목에게 주는 절초 피해 ${k}`, Math.round(h0 - q.hp) + ' / ' + q.hpM]); }
    set('moon', 5, []); P.flow = 3; P.press('ult'); run(.1); ok('5성은 절초 뒤 기세가 하나 남는다', P.flow === 1);
    return R;
  });
  let bad = 0; for (const [v, n, x] of R) { if (!v) bad++; console.log(v ? 'O' : 'X', n, x); }
  if (out) {
    const shot = async (n, f, a) => { await pg.evaluate(f, a); await pg.screenshot({ path: path.join(out, n + '.png') }); };
    const scene = async ([k, t]) => { const g = await import('./js/game.js'), G = __M, P = G.player; g.clearFoes(); G.timers.length = 0; P.reset(); G.S.school = k; G.S.art = { moon: 100, wind: 230, thun: 40 }; G.S.art[k] = Math.max(100, G.S.art[k]); P.place(-6, 13, 0); P.hp = P.hpM; P.mp = P.mpM; for (const [q, x, z] of [['bandit', 1.2, 3], ['duel', -2, 3.6], ['brute', 3, 5], ['spear', -3.6, 1.4]]) { const e = g.spawn(q, x - 6, 13 + z, { yaw: Math.PI }); e.state = 'chase'; e.cd = 9; } G.C.yaw = .5; G.C.d = 6.5; G.opt.follow = 'off'; for (let i = 0; i < 70; i++) G.step(1 / 60); P.flow = 3; P.hits = 11; P.hitsT = 3; if (t) P.press('ult'); for (let i = 0; i < (t || .1) * 60; i++) G.step(1 / 60); G.draw(.016); };
    await shot('fight', scene, ['moon', 0]); for (const [k, t] of [['moon', 1.35], ['wind', 1.2], ['thun', 1.1]]) await pg.evaluate(scene, [k, t]), await pg.screenshot({ path: path.join(out, 'ult_' + k + '.png') });
    await shot('arts', () => { __M.player.combat = 0; __M.toggleMenu('arts'); }); await shot('keys', () => __M.ui.menu('keys'));
    await pg.evaluate(() => __M.toggleMenu()); await pg.setViewportSize({ width: 844, height: 390 }); await pg.evaluate(() => { __M.touch = true; document.body.classList.add('touch'); }); await pg.waitForTimeout(400); await pg.evaluate(scene, ['wind', 0]); await pg.screenshot({ path: path.join(out, 'touch.png') });
    await shot('touch_arts', () => __M.toggleMenu('arts'));
  }
  console.log(bad ? `실패 ${bad}` : '모두 통과', '오류', errs); await b.close(); s.close(); process.exit(bad || errs.length ? 1 : 0);
})();
