// 화면 확인용: node tools/shot.mjs <출력 폴더> <서킷> <경기 초,...> [시점,...]   (먼저 npx vite preview --port 4173)
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright');
const [out, id = 'monza', secs = '3', cams = 'chase'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('console', (m) => m.type() === 'error' && console.log('콘솔', m.text())); p.on('pageerror', (e) => console.log('오류', e.message));
await p.addInitScript((id) => localStorage.setItem('f1-setup', JSON.stringify({ track: id, quality: 'high' })), id);
await p.goto('http://localhost:4173/'); await p.waitForFunction(() => document.body.dataset.screen === 'menu', null, { timeout: 60000 }); await p.waitForTimeout(1500);
await p.screenshot({ path: `${out}/${id}-menu.png` });
await p.evaluate(() => window.__f1.start()); await p.waitForFunction(() => document.body.dataset.screen === 'race', null, { timeout: 60000 });
// 실시간을 기다리지 않고 시뮬레이션을 빨리 감는다. 플레이어 차도 자동 주행
await p.evaluate(() => { const r = window.__f1.race; r.startLights(); const u = { throttle: 0, brake: 1, steer: 0, drs: false, ers: false, gearUp: false, gearDown: false }; for (let i = 0; i < 120 * 4.2; i++) r.update(1 / 120, u); }); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${id}-grid.png` });
for (const [i, s] of secs.split(',').entries()) for (const c of (cams.split(',')[i] ?? cams.split(',')[0]).split('+')) {
  await p.evaluate(([s, c]) => { const f = window.__f1, r = f.race, u = { throttle: 0, brake: 0, steer: 0, drs: true, ers: false, gearUp: false, gearDown: false }; const A = r.opt.assists; r.opt.assists = { ...A, steer: 1, brake: true }; while (r.phase !== 'race' || r.time < s) { u.throttle = r.phase === 'race' ? 1 : 0; r.update(1 / 120, u); } f.view.cam = c; f.view.cut(); }, [Number(s), c]);
  await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${id}-${s}-${c}.png` });
}
console.log(id, await p.evaluate(() => { const i = window.__f1.view.renderer.info; return JSON.stringify({ calls: i.render.calls, tris: i.render.triangles }); })); await b.close();
