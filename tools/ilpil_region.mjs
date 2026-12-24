/* 일필만리 고장 자료 검사: node tools/ilpil_region.mjs */
import { REGIONS, NEUTRAL, flat, weights, blend, regionAt, Region } from '../ilpil/js/region.js';
import { rockData } from '../ilpil/js/rocktex.js';
import { PALETTES, REGIONS_HAMLET, provinceAt } from '../ilpil/js/song.js';
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const n = flat(NEUTRAL).length; ok(Object.values(REGIONS).every((r) => flat(r).length === n && flat(r).every((v) => typeof v === 'number' && v === v)), `고장 ${Object.keys(REGIONS).length}곳의 값이 모두 숫자 ${n}개`);
ok(regionAt(39.90, 116.40) === REGIONS.Beijing && regionAt(39.13, 117.20) === REGIONS.Tianjin && regionAt(39.43, 115.17) === REGIONS.Hebei && regionAt(30.25, 120.15) === NEUTRAL, '베이징, 톈진, 허베이, 그 밖을 가린다');
ok(Object.entries(REGIONS_HAMLET).every(([p, k]) => REGIONS[p] && PALETTES[k]), '작은 마을의 빛깔이 있다');
const s = (W) => Object.values(W).reduce((a, b) => a + b, 0); ok(Math.abs(s(weights(39.90, 116.40)) - 1) < 1e-6, '고장 한가운데서 몫의 합이 1');
let step = 0, prev = null, mix = 0; for (let i = 0; i <= 400; i++) { const t = i / 400, W = weights(39.90 + (39.13 - 39.90) * t, 116.40 + (117.20 - 116.40) * t), v = blend(W); if (Object.keys(W).length > 1) mix++; if (prev) step = Math.max(step, ...v.map((x, j) => Math.abs(x - prev[j]))); prev = v; } ok(mix > 10 && step < .12, `베이징에서 톈진까지 서서히 바뀐다 (섞이는 점 ${mix}, 한 걸음에 가장 큰 변화 ${step.toFixed(3)})`);
const r = new Region(); r.update(39.90, 116.40, 0, true); const a = [...r.v]; r.update(39.13, 117.20, .016); ok(Math.max(...r.v.map((v, i) => Math.abs(v - a[i]))) < .05, '갑자기 옮겨도 한 장면에 튀지 않는다');
const d = rockData(), N = 512, m = [0, 0, 0, 0]; let seam = 0, inn = 0; for (let i = 0; i < d.length; i++) m[i % 4] += d[i] / N / N / 255; for (let y = 0; y < N; y++) { seam += Math.abs(d[y * N * 4] - d[(y * N + N - 1) * 4]); inn += Math.abs(d[(y * N + 200) * 4] - d[(y * N + 201) * 4]); } ok(d.length === N * N * 4 && Math.abs(m[0] - .485) < .01 && Math.abs(m[2] - .485) < .01 && m[3] > .7, `바위 그림 규격 512×512 RGBA, 평균 ${m.map((v) => v.toFixed(3))}`); ok(seam < inn * 2.5, `바위 그림이 이어 붙는다 (이음매 ${(seam / N).toFixed(1)}, 안쪽 ${(inn / N).toFixed(1)})`);
console.log(bad ? `FAIL ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
