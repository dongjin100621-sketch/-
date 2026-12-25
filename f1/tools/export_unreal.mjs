// 언리얼로 넘길 파일 만들기: node tools/export_unreal.mjs   → f1/unreal/
//   car.glb           팀 0 도장의 차량. 바퀴 네 개와 DRS 플랩이 따로 움직이는 노드
//   track_<id>.csv    DataTable 용 스플라인 점 (cm, 언리얼 좌표: X=동쪽, Y=남쪽, Z=위)
//   tyres.csv, tuning.csv   튜닝 값
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire('/')('playwright'), root = new URL('..', import.meta.url).pathname, out = root + 'unreal/'; mkdirSync(out, { recursive: true });
const T = JSON.parse(readFileSync(root + 'src/sim/tuning.json', 'utf8')), cm = (v) => (v * 100).toFixed(1);
for (const id of ['monza', 'silverstone', 'spa', 'monaco']) {
  const t = JSON.parse(readFileSync(`${root}public/tracks/${id}.json`, 'utf8')), n = t.x.length;
  writeFileSync(`${out}track_${id}.csv`, ['Name,X,Y,Z,WidthLeft,WidthRight,RunoffLeft,RunoffRight,RaceLineOffset', ...t.x.map((_, i) => [i, cm(t.x[i]), cm(-t.y[i]), cm(t.h[i]), ...['wl', 'wr', 'rl', 'rr', 'line'].map((k) => cm(t[k][i]))].join(','))].join('\n') + '\n'); console.log(id, n, '점');
}
const { compounds, ...tyre } = T.tyre, flat = (o, p) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? flat(v, `${p}${k}.`) : (Array.isArray(v) ? v : [v]).map((q, i) => [`${p}${k}${Array.isArray(v) ? `.${i}` : ''}`, q])));
writeFileSync(out + 'tyres.csv', ['Name,Grip,LifeFraction', ...Object.entries(compounds).map(([k, c]) => [k, c.grip, c.lifeFraction].join(','))].join('\n') + '\n');
writeFileSync(out + 'tuning.csv', ['Name,Value', ...flat({ ...T, tyre }, '').map((r) => r.join(','))].join('\n') + '\n');
const s = await createServer({ root, server: { port: 5199 }, logLevel: 'error' }); await s.listen();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('오류', e.message)); await p.goto('http://localhost:5199/'); await p.waitForFunction(() => window.__f1?.view.world, null, { timeout: 60000 });
const data = await p.evaluate(async () => {
  const { exportCar } = await import('/tools/export_car.ts'); return exportCar();
});
writeFileSync(out + 'car.glb', Buffer.from(data, 'base64')); console.log('car.glb', Math.round((data.length * 0.75) / 1024), 'kB'); await b.close(); await s.close();
