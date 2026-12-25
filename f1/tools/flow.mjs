// 화면 흐름 확인: node tools/flow.mjs <출력 폴더> <race|time|touch>   (먼저 npx vite preview --port 4173)
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire('/')('playwright');
const [out, kind = 'race'] = process.argv.slice(2), touch = kind === 'touch';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext(touch ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(), log = (...a) => console.log(`[${kind}]`, ...a);
p.on('console', (m) => m.type() === 'error' && log('콘솔', m.text())); p.on('pageerror', (e) => log('오류', e.message));
const setup = { track: kind === 'time' ? 'monaco' : 'silverstone', mode: kind === 'time' ? 'time' : 'race', laps: 3, quality: 'low' };
await p.addInitScript((s) => { if (!localStorage.getItem('f1-setup')) localStorage.setItem('f1-setup', JSON.stringify(s)); }, setup);
await p.goto('http://localhost:4173/'); await p.waitForFunction(() => document.body.dataset.screen === 'menu', null, { timeout: 60000 }); await p.waitForTimeout(800);
const shot = (n) => p.screenshot({ path: `${out}/flow-${kind}-${n}.png` });
// 사건 처리가 main.ts 를 거치도록, 빨리 감을 때도 한 랩 분량씩 나눠 화면 루프에 넘긴다
const skip = (sec, u = {}) => p.evaluate(([sec, u]) => { const r = window.__f1.race, A = r.opt.assists; r.opt.assists = { ...A, steer: 1, brake: true }; const c = { throttle: 1, brake: 0, steer: 0, drs: true, ers: false, gearUp: false, gearDown: false, ...u }, t = r.time + sec; while (r.time < t && !r.player.finish) r.update(1 / 120, { ...c, throttle: r.phase === 'race' ? c.throttle : 0 }); r.opt.assists = A; }, [sec, u]);
const state = () => p.evaluate(() => { const r = window.__f1.race, q = r.player; return { phase: r.phase, t: +r.time.toFixed(1), kmh: Math.round(q.car.kmh), steer: +q.car.steerAngle.toFixed(3), lap: q.lap, pit: q.pit, call: q.pitCall, tyre: q.car.compound, stops: q.stops, pen: q.penalty, finish: +q.finish.toFixed(1) }; });
await shot('menu'); if (touch) { await p.locator('#go').scrollIntoViewIfNeeded(); await p.locator('#go').tap(); } else await p.click('#go');
await p.waitForFunction(() => document.body.dataset.screen === 'race', null, { timeout: 60000 });
if (kind === 'race') {
  await p.waitForFunction(() => window.__f1.race.phase === 'race', null, { timeout: 90000 }); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(4000); log('↑ 4초', JSON.stringify(await state())); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(500); log('← 0.5초', JSON.stringify(await state())); await p.keyboard.up('ArrowLeft'); await p.keyboard.up('ArrowUp');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); const t0 = (await state()).t; await shot('pause'); await p.waitForTimeout(700); log('일시정지 중 시간 멈춤', (await state()).t === t0); await p.click('#mResume');
  await skip(80); await p.keyboard.press('Digit3'); await p.waitForTimeout(400); log('피트 요청', JSON.stringify(await state())); await shot('call');
  for (let i = 0; i < 60 && (await state()).pit !== 'box'; i++) await skip(1); await p.waitForTimeout(500); log('박스', JSON.stringify(await state())); await shot('box'); await skip(12); log('피트 뒤', JSON.stringify(await state()));
  await skip(400); await p.waitForSelector('#rRows tr', { timeout: 60000 }); await p.waitForTimeout(800); log('끝', JSON.stringify(await state())); await shot('result'); await p.click('#mMenu'); await p.waitForTimeout(600); log('메뉴로', await p.evaluate(() => document.body.dataset.screen));
} else if (kind === 'time') {
  // 고스트 테이프는 화면 루프에서 기록되므로 짧게 나눠 돌린다
  await p.waitForFunction(() => window.__f1.race.phase === 'race'); const lapNow = async () => (await state()).lap;
  await skip(20); await p.waitForTimeout(300); for (let i = 0; i < 1100 && (await lapNow()) < 2; i++) await skip(0.09).then(() => p.evaluate(() => new Promise(requestAnimationFrame))); await skip(6); await p.waitForTimeout(700); log(JSON.stringify(await state()));
  log('저장된 기록', await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).map(([k, v]) => [k, v.length > 160 ? v.slice(0, 90) + `…(${v.length})` : v]))))); await shot('ghost');
} else {
  await p.waitForFunction(() => window.__f1.race.phase === 'race', null, { timeout: 90000 }); const box = await p.locator('[data-t=thr]').boundingBox(), cdp = await ctx.newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 20, y: box.y + 20 }] }); await p.waitForTimeout(3000); log('가속 버튼 3초', JSON.stringify(await state())); await shot('play'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(800); await shot('portrait'); await p.locator('[data-q=pause]').tap(); await p.waitForTimeout(300); await shot('pause'); await p.locator('#mMenu').tap(); await p.waitForTimeout(700); await shot('portrait-menu');
}
await b.close();
