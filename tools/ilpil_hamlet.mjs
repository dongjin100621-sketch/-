// 마을터(hamlet.js) 검사: 그림을 지어내 마을을 찾게 하고, 집 줄이 칸의 경계에서 이어지는지 본다.  node tools/ilpil_hamlet.mjs
import { towns, rows, roadAt, G } from '../ilpil/js/hamlet.js';
let bad = 0; const ok = (n, c, m = '') => { console.log((c ? '통과 ' : '실패 ') + n + ' ' + m); if (!c) bad++; };
const N = 256, fr = (x) => x - Math.floor(x), rnd = (x, y) => fr(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453);
const paint = (f) => { const d = new Uint8ClampedArray(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = f(x, y), o = (y * N + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; } return d; };
const field = (x, y) => [50, 95 + rnd(x >> 4, y >> 3) * 30, 40], roof = (x, y) => { const v = 60 + rnd(x, y) * 150; return [v, v * .97, v * .95]; };
const inV = (x, y) => x > 70 && x < 170 && y > 90 && y < 200, V = towns(paint((x, y) => inV(x, y) ? roof(x, y) : field(x, y))), L = V.L.filter(Boolean);
ok('들 한가운데 마을 하나를 찾는다', L.length === 1, L.length + '곳'); ok('가운데가 맞는다', L[0] && Math.abs(L[0].u - 120 / 256) < .03 && Math.abs(L[0].v - 145 / 256) < .03);
ok('넓이가 맞는다', L[0] && Math.abs(L[0].n - 100 * 110 / 16) < 140, L[0]?.n + '칸'); ok('푸른 칸의 비율', V.leaf > .6 && V.leaf < .95, V.leaf.toFixed(2));
ok('풀밭에는 마을이 없다', !towns(paint(field)).L.filter(Boolean).length); const S = towns(paint((x, y) => { const v = 170 + Math.sin(x / 9 + y / 23) * 14; return [v * 1.1, v * .93, v * .7]; })); ok('모래벌에는 마을이 없다', !S.L.filter(Boolean).length && S.leaf < .05);
ok('갈아 둔 맨 밭은 마을이 아니다', !towns(paint((x, y) => x > 60 && x < 180 && y > 60 && y < 180 ? [150, 128, 100] : field(x, y))).L.filter(Boolean).length);
const yard = towns(paint((x, y) => x > 105 && x < 135 && y > 125 && y < 160 ? [190, 180, 178] : inV(x, y) ? roof(x, y) : field(x, y))); ok('마을 안의 매끈한 큰 지붕도 마을이다', yard.id[(142 >> 2) * G + (120 >> 2)] > 0);
/* 통째로 지은 것과 네 칸으로 나눠 지은 것이 같아야 한다 */
const M = 1900, T = L[0], cell = (x, z) => V.id[Math.min(G - 1, (z / M * G) | 0) * G + Math.min(G - 1, (x / M * G) | 0)] > 0, key = (h) => h.map((q) => q.toFixed(3)).join(), all = [...rows(T, 1, .4, M, [0, 0, M, M], cell)], cut = []; for (const j of [0, 1, 2, 3]) for (const i of [0, 1, 2, 3]) cut.push(...rows(T, 1, .4, M, [i * M / 4, j * M / 4, (i + 1) * M / 4, (j + 1) * M / 4], cell));
ok('칸을 나눠 지어도 같은 마을이다', all.length > 150 && all.map(key).sort().join('|') === cut.map(key).sort().join('|'), all.length + '채'); ok('집은 모두 마을 안에 선다', all.every((h) => cell(h[0], h[1])));
let near = 1e9; for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) near = Math.min(near, Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1])); ok('집끼리 겹쳐 서지 않는다', near > 8, near.toFixed(1) + '미터');
const turn = all.map((h) => Math.abs(Math.atan2(Math.sin(2 * (h[4] + .4)), Math.cos(2 * (h[4] + .4))) / 2)); ok('집은 길의 쪽을 따르되 똑같지는 않다', Math.max(...turn) < .5 && new Set(turn.map((t) => t.toFixed(2))).size > 12, '가장 틀어진 각 ' + Math.max(...turn).toFixed(2));
const R = roadAt({ L: { transportation: [{ type: 2, p: { class: 'minor' }, rings: [[0, .5, 1, .5]] }, { type: 2, p: { class: 'rail' }, rings: [[0, .41, 1, .41]] }] } }, .3, .4, 1000); ok('가까운 길의 거리와 쪽(철길은 뺀다)', Math.abs(R[0] - 100) < .01 && Math.abs(R[1]) < 1e-6);
process.exit(bad ? 1 : 0);
