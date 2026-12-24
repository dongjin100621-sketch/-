#!/usr/bin/env node
/* 송나라 자료 검사와 변환.
   node tools/ilpil_song.mjs                 게임에 든 자료를 검사한다
   node tools/ilpil_song.mjs 자료.json       성별 자료 파일(객체 하나나 배열)을 검사한다
   node tools/ilpil_song.mjs --out 결과.json 좌표와 치수를 붙인 정규화 자료를 내보낸다
   node tools/ilpil_song.mjs --test          잘못된 자료를 정말 잡아내는지 스스로 시험한다
   오류가 하나라도 있으면 1로 끝난다 */
import { readFileSync, writeFileSync } from 'node:fs';
import { load } from '../ilpil/js/song.js';
const A = process.argv.slice(2), show = (D) => { for (const i of D.issues) console.log(`${i.level === 'error' ? '오류' : '주의'} ${i.code} ${i.id}: ${i.msg}`); const e = D.issues.filter((i) => i.level === 'error').length; console.log(`성 ${Object.keys(D.provinces).length}, 도시 ${D.cities.length}, 유적 ${D.landmarks.length}, 오류 ${e}, 주의 ${D.issues.length - e}`); return e; };
if (A.includes('--test')) {
  const { PROVINCES, GAZ, CITIES } = await import('../ilpil/js/songdata.js'), good = load(), base = () => structuredClone({ provinces: PROVINCES, gaz: GAZ, cities: CITIES }), H = (r) => r.provinces.find((p) => p.province === 'Henan'), T = 'kaifeng_iron_pagoda';
  const cases = [['좌표 없음', 'COORD_MISSING', (r) => { delete r.gaz[T].lat; }], ['위도 경도 뒤바뀜', 'COORD_SWAPPED', (r) => { [r.gaz[T].lat, r.gaz[T].lon] = [r.gaz[T].lon, r.gaz[T].lat]; }], ['중국 밖', 'COORD_OUTSIDE', (r) => { r.gaz[T].lat = 48.8; r.gaz[T].lon = 2.3; }], ['다른 성의 좌표', 'COORD_PROVINCE', (r) => { r.gaz[T].lat = 30.25; r.gaz[T].lon = 120.15; }], ['없는 등급', 'TIER_UNKNOWN', (r) => { H(r).tier = 'metropolis'; }], ['없는 시대', 'ERA_UNKNOWN', (r) => { H(r).era_tag = 'ming'; }], ['없는 꼴', 'TYPE_UNKNOWN', (r) => { H(r).landmarks[0].type = 'castle'; }], ['같은 id', 'ID_DUPLICATE', (r) => { H(r).landmarks.push({ ...H(r).landmarks[0] }); }], ['층수 벗어남', 'STORIES_RANGE', (r) => { H(r).landmarks.find((l) => l.id === T).stories = 99; }]];
  let bad = 0; for (const [name, code, f] of cases) { const r = base(); f(r); let D; try { D = load(r); } catch (e) { console.log(`실패 ${name}: 멈춤 ${e.message}`); bad++; continue; } const hit = D.issues.some((i) => i.code === code), alive = D.landmarks.length >= good.landmarks.length - 6 && Object.keys(D.provinces).length >= 30; if (!hit || !alive) bad++; console.log(`${hit && alive ? '통과' : '실패'} ${name} → ${code}${hit ? '' : ' 못 잡음: ' + [...new Set(D.issues.filter((i) => i.level === 'error').map((i) => i.code))]}, 남은 유적 ${D.landmarks.length}`); }
  if (good.issues.some((i) => i.level === 'error')) { bad++; console.log('실패 본디 자료에 오류'); } process.exit(bad ? 1 : 0);
}
const o = A.indexOf('--out'), out = o >= 0 ? A[o + 1] : null, file = A.find((a, i) => !a.startsWith('--') && i !== o + 1 || (o < 0 && !a.startsWith('--'))), raw = file ? JSON.parse(readFileSync(file, 'utf8')) : null;
let D; if (raw) { const { GAZ, CITIES } = await import('../ilpil/js/songdata.js'); D = load(Array.isArray(raw) || raw.province ? { provinces: [raw].flat(), gaz: GAZ, cities: CITIES } : raw); } else D = load();
const e = show(D); if (out) { writeFileSync(out, JSON.stringify({ provinces: D.provinces, cities: D.cities, landmarks: D.landmarks }, null, 1)); console.log('내보냄 ' + out); } process.exit(e ? 1 : 0);
