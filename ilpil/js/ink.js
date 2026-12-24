/* 먹 그림의 재료: 붓질 결(준법), 태점, 구름 결, 종이 올. 모두 켤 때 그린다. 그리고 모든 것이 함께 쓰는 빛과 안개 */
import * as THREE from './three.module.min.js';
import { rng } from './util.js';
THREE.ColorManagement.enabled = false; // 물감 값을 그대로 화면에 쓴다
const N = 512;
const sheet = (f) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); f(g); return g.getImageData(0, 0, N, N).data; };
const wrap = (x, y, r, f) => { for (const a of [0, x < r ? N : x > N - r ? -N : null]) if (a !== null) for (const b of [0, y < r ? N : y > N - r ? -N : null]) if (b !== null) f(x + a, y + b); };
export function inkTex() {
  const R = rng(7);
  const cun = sheet((g) => { g.lineCap = 'round'; for (let i = 0; i < 620; i++) { const x = R() * N, y = R() * N, l = 26 + R() * 90, t = (R() - .5) * .75, w = .7 + R() * R() * 5, a = .25 + R() * .75, c = (R() - .5) * 18; wrap(x, y, 120, (X, Y) => { for (let k = 0; k < 9; k++) { const q = k / 9, e = (k + 1.25) / 9, W = w * Math.sin(Math.PI * (.12 + q * .88)) + .35; g.strokeStyle = `rgba(255,255,255,${a * (1 - q * .55)})`; g.lineWidth = W; g.beginPath(); g.moveTo(X + t * l * q + c * Math.sin(q * 3), Y + l * q); g.lineTo(X + t * l * e + c * Math.sin(e * 3), Y + l * e); g.stroke(); } }); } });
  const dab = sheet((g) => { for (let i = 0; i < 900; i++) { const x = R() * N, y = R() * N, r = 4 + R() * 10, a = .2 + R() * .6; wrap(x, y, 20, (X, Y) => { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.ellipse(X, Y, r * 1.25, r * .62, (R() - .5) * .5, 0, 7); g.fill(); }); } });
  /* 구름결: 격자 자국이 남지 않는 기울기 잡음을 여러 겹. 밝기의 평균과 퍼짐을 맞춰 둔다 */
  const cloud = new Float32Array(N * N); { let amp = .5; for (const f of [4, 8, 16, 32, 64]) { const G = Array.from({ length: f * f }, () => { const a = R() * 6.2832; return [Math.cos(a), Math.sin(a)]; }); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0, a = X - i, b = Y - j, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), q = (p, r) => { const g = G[((j + r) % f) * f + (i + p) % f]; return g[0] * (a - p) + g[1] * (b - r); }; cloud[y * N + x] += amp * ((q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v); } amp *= .55; }
    let m = 0, s = 0; for (const c of cloud) m += c; m /= N * N; for (const c of cloud) s += (c - m) ** 2; s = Math.sqrt(s / N / N); for (let i = 0; i < N * N; i++) cloud[i] = Math.min(1, Math.max(0, .485 + (cloud[i] - m) / s * .115)); }
  const fib = sheet((g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); for (let i = 0; i < 2600; i++) { const x = R() * N, y = R() * N, l = 6 + R() * 34, a = R() * Math.PI; g.strokeStyle = R() < .5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)'; g.lineWidth = .5 + R() * .8; wrap(x, y, 40, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * l * .5 + (R() - .5) * 8, Y + Math.sin(a) * l * .5, X + Math.cos(a) * l, Y + Math.sin(a) * l); g.stroke(); }); } });
  const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { d[i * 4] = cun[i * 4]; d[i * 4 + 1] = dab[i * 4]; d[i * 4 + 2] = Math.min(255, cloud[i] * 255); d[i * 4 + 3] = fib[i * 4]; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = AN.ink; t.needsUpdate = true; return t;
}
/* 함께 쓰는 값 */
export const U = {
  uInk: { value: null }, uTime: { value: 0 }, uOff: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector3(.5, .7, .4).normalize() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
  uPaper: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uFog: { value: 1 / 26000 }, uBank: { value: new THREE.Vector3(0, 60, 0) }, uNight: { value: 0 }, uMoist: { value: 0 }, uHero: { value: new THREE.Vector3() }, uTer: { value: new THREE.Vector3() }, uTR: { value: new THREE.Vector2(300, 570) }, uLv: { value: null }, uLvB: { value: new THREE.Vector3(0, 0, 0) },
  uS0: { value: null }, uS1: { value: null }, uM0: { value: new THREE.Matrix4() }, uM1: { value: new THREE.Matrix4() }, uSh: { value: 0 }, uBake: { value: 0 }, uGd: { value: null }, uGdB: { value: new THREE.Vector4() },
  uTop: { value: new THREE.Color() }, uCa: { value: null }, uCb: { value: null }, uCm: { value: 0 }, uRim: { value: 0 }, uSoil: { value: new THREE.Vector4() }, uGrassT: { value: new THREE.Vector4() }, uRockT: { value: new THREE.Vector4() }, uLandK: { value: new THREE.Vector3() }, uWN: { value: null }, uRock: { value: null },
};
/* 물의 손잡이. 놀이를 켠 채 개발자 도구에서 __G.water.uWave.value.y = .5 처럼 바꾸면 바로 보인다 */
export const WATER = {
  uShal: { value: new THREE.Color().setRGB(.38, .64, .56) },   // 얕은 물빛: 옥색
  uDeep: { value: new THREE.Color().setRGB(.075, .215, .265) },  // 깊은 물빛: 짙은 청록~남색
  uAbs: { value: new THREE.Vector3(.62, .27, .33) },           // 1m마다 물이 삼키는 빛(빨강, 초록, 파랑). 작을수록 맑아 바닥이 깊이까지 보인다
  uBed: { value: new THREE.Vector2(7, 9) },                 // 강바닥: x 가장 깊은 데(m), y 물가에서 이만큼(m) 나가면 그 3분의 2까지 깊어진다
  uWave: { value: new THREE.Vector3(.075, 1, 1) },             // 잔물결: x 세기(0이면 거울), y 흐르는 빠르기, z 무늬 크기
  uRefl: { value: new THREE.Vector3(.86, 5, 1) },              // 반사: x 가장 셀 때, y 프레넬 지수(클수록 눕혀 볼 때만 비친다), z 햇빛 반짝임의 밝기
  uFoam: { value: new THREE.Vector3(.80, .06, .42) },          // 거품: x 짙기(0이면 끔), y~z 거품이 이는 물 깊이(m)
};
/* 잔물결의 기울기(RG)와 높이(B). 이어 붙는 물결 마흔 겹을 켤 때 한 번 굽는다 */
export function waveTex() {
  const n = 256, R = rng(23), W = Array.from({ length: 40 }, () => { const f = 2 + R() * R() * 22, t = R() * Math.PI * 2, i = Math.round(Math.cos(t) * f), j = Math.round(Math.sin(t) * f); return [i, j, R() * 6.283, 1 / (3 + Math.hypot(i, j))]; }), sn = Float32Array.from({ length: n }, (_, i) => Math.sin(i / n * Math.PI * 2)), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0, b = 0, h = 0; for (const [i, j, p, k] of W) { const t = ((i * x + j * y + Math.round(p / 6.283 * n)) % n + n) % n, c = sn[(t + n / 4) % n]; a += c * i * k; b += c * j * k; h += sn[t] * k; } const o = (y * n + x) * 4, q = (v) => Math.max(0, Math.min(255, 127.5 + v)); d[o] = q(a * 20); d[o + 1] = q(b * 20); d[o + 2] = q(h * 90); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = AN.ink; t.needsUpdate = true; return t;
}
/* 비스듬히 누운 먼 땅의 그림이 뭉개지지 않게 하는 이방성 필터의 세기. view.js가 기기에 맞춰 정한다 */
export const AN = { ink: 4, map: 8 };
/* 먼 산을 하늘빛으로 돌려보내는 공기(거리의 제곱으로 짙어진다). 골짜기에 고이는 안개는 sky.js가 따로 쌓는다. uBank = (골짜기 바닥 높이, 두께, 짙기) */
export const MIST = `
uniform sampler2D uInk; uniform float uTime, uFog, uNight, uMoist; uniform vec2 uOff; uniform vec3 uSun, uSunC, uAmb, uPaper, uHaze, uGlow, uBank;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
/* 지평선의 공기 빛: 해 쪽은 금빛으로 밝고 등진 쪽은 푸르다 */
vec3 air(vec3 d) { float s = max(dot(d, uSun), 0.); return mix(uPaper, uGlow, (pow(s, 3.) * .48 + pow(s, 12.) * .56) * (1. - uNight)); }
vec3 mist(vec3 c, vec3 p, float d) {
  /* 가까운 벼랑과 강에는 아무것도 덮지 않는다: 빛깔과 푸른 기운은 1.5km, 하늘빛은 6km 밖에서야 시작한다 */
  vec3 v = (p - cameraPosition) / max(d, .01); v.y = max(v.y, 0.); float a = mix(1500., 160., uMoist), x = max(d - mix(6000., 700., uMoist), 0.) * uFog * (1. + uMoist * uMoist * 14.), far = 1. - exp(-x * x), g = dot(c, vec3(.3, .55, .15));
  c = mix(c, mix(vec3(g), uHaze * g * 1.15, .55), (1. - exp(-max(d - a, 0.) / mix(5000., 1700., uMoist))) * .34);
  c = mix(c, uHaze * (.35 + .9 * g), (1. - exp(-max(d - a, 0.) * uFog * (3.4 + 9. * uMoist))) * .74);
  return mix(c, air(v), far);
}`;
/* 해 그림자: 가까운 곳(나무·집까지)과 먼 산, 두 장의 그림자 지도에서 찾는다 */
/* 풀의 군락. x 키와 빽빽함(0 낮게 깔림 ~ 1 우거짐), y 빛깔(0 짙은 초록 ~ 1 밀짚). 땅(terrain.js)과 풀잎(meadow.js)이 같은 값을 읽는다 */
export const TURF = `
/* 바탕 무늬의 좌표. 그림을 축에 맞춰 그대로 깔면 위에서 볼 때 바둑판처럼 되풀이되고, 가로세로를 맞바꾸면(yx) 대각선 거울상이 생긴다.
   그래서 낮은 잡음으로 자리를 먼저 비틀고(warp) 겹마다 17, 43, 89도 돌려 읽는다. 돌림은 뒤집지 않는다 */
const mat2 R17 = mat2(.9563, .2924, -.2924, .9563), R43 = mat2(.7314, .6820, -.6820, .7314), R89 = mat2(.0175, .9998, -.9998, .0175);
vec2 warp(vec2 w) { return w + (vec2(textureLod(uInk, R43 * w / 4610., 5.5).b, textureLod(uInk, R17 * w / 3870. + .37, 5.5).b) - .485) * 420.; } /* 흐린 단(5.5)만 읽는다. 잔결까지 비틀면 무늬가 머리카락처럼 늘어진다 */
/* 밭의 자리: 두렁이 바둑판처럼 곧지 않게 완만히 굽힌다. 땅의 뙈기와 풀잎의 이랑이 같은 밭을 읽는다.
   들은 크기와 방향이 저마다 다른 마당으로 나뉘고, 마당마다 번호로 씨를 삼아 뙈기의 쪽과 크기를 정한다. e 마당 가장자리까지 미터, t 이랑의 쪽 */
vec2 plot(vec2 w, out float e, out float t) {
  w += (vec2(textureLod(uInk, R17 * w / 900., 5.).b, textureLod(uInk, R43 * w / 900. + .37, 5.).b) - .485) * 230.; const vec2 S = vec2(760., 430.); vec2 q = R17 * w / S; q.x += fract(sin(floor(q.y) * 91.7) * 437.5); vec2 i = floor(q), f = fract(q);
  float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453), b = (a - .5) * 1.5, c = cos(b), s = sin(b); vec2 l = min(f, 1. - f) * S; e = min(l.x, l.y); t = -b - .2967; l = (f - .5) * S; return vec2(c * l.x - s * l.y, s * l.x + c * l.y) * mix(.75, 1.45, fract(a * 7.31)) + floor(a * 997.) * vec2(96., 64.); }
vec2 turf(vec2 w, vec2 ww) { float a = texture2D(uInk, w / 47. + .13).b, b = texture2D(uInk, R43 * w / 15. + .61).b, c = texture2D(uInk, R17 * ww / 170.).b, d = texture2D(uInk, R89 * w / 41. + .3).b; return vec2(ss(.37, .62, a * .55 + b * .45), clamp((c - .485) * 2.6 + (d - .485) * 1.5 + .46, 0., 1.)); }
vec2 turf(vec2 w) { return turf(w, warp(w)); }`;
export const SHADE = `
uniform sampler2D uS0, uS1; uniform mat4 uM0, uM1; uniform float uSh;
float tapS(sampler2D t, vec3 q, float r) { vec2 x = q.xy * 2048. / r - .5, f = fract(x), b = (floor(x) + .5) * r / 2048.; float e = r / 2048.; f = f * f * (3. - 2. * f); return mix(mix(step(q.z, texture2D(t, b).r), step(q.z, texture2D(t, b + vec2(e, 0.)).r), f.x), mix(step(q.z, texture2D(t, b + vec2(0., e)).r), step(q.z, texture2D(t, b + e).r), f.x), f.y); }
/* 흘러가는 구름의 그림자: 킬로미터 크기의 낮은 잡음 둘을 다른 쪽으로 돌려 겹친다. 땅, 나무, 집이 같은 그늘에 든다 */
float cloudSh(vec2 w) { w += uTime * vec2(9., 4.); vec2 a = vec2(.9563 * w.x - .2924 * w.y, .2924 * w.x + .9563 * w.y) / 9700., b = vec2(.7314 * w.x - .6820 * w.y, .6820 * w.x + .7314 * w.y) / 4300.; float n = textureLod(uInk, a, 1.).b * .62 + textureLod(uInk, b + .23, 1.).b * .38; return 1. - .52 * ss(.485, .555, n) * (1. - uNight); }
float shade(vec3 p, vec3 n) {
  float cs = cloudSh(p.xz + uOff); if (uSh < .5) return cs; vec3 a = (uM0 * vec4(p + n * .55, 1.)).xyz, b = (uM1 * vec4(p + n * 22., 1.)).xyz; a.z -= .00012; b.z -= .00035; vec2 ea = abs(a.xy - .5), eb = abs(b.xy - .5); float wa = 1. - smoothstep(.42, .49, max(ea.x, ea.y)), wb = 1. - smoothstep(.42, .49, max(eb.x, eb.y));
  float s = wb > 0. ? mix(1., tapS(uS1, b, 1.5), wb) : 1.; if (wa > 0.) s = min(mix(1., tapS(uS0, a, 1.6), wa), mix(s, 1., wa * .75)); return s * cs;
}`;
export const shared = (o) => ({ uInk: U.uInk, uRock: U.uRock, uTime: U.uTime, uOff: U.uOff, uSun: U.uSun, uSunC: U.uSunC, uAmb: U.uAmb, uPaper: U.uPaper, uHaze: U.uHaze, uGlow: U.uGlow, uFog: U.uFog, uBank: U.uBank, uNight: U.uNight, uMoist: U.uMoist, uHero: U.uHero, uTer: U.uTer, uTR: U.uTR, uS0: U.uS0, uS1: U.uS1, uM0: U.uM0, uM1: U.uM1, uSh: U.uSh, uBake: U.uBake, uGd: U.uGd, uGdB: U.uGdB, ...o });

/* 바위와 흙의 결: 묶음 그림(rocktex.js: R 결, G 틈, B 이끼와 먼지, A 오목한 그늘)을 세상 자리에서 세 방향으로 비춘다.
   크기가 네 배 다른 두 장(가까운 결, 먼 결)만 읽고, 멀어지는 만큼 큰 쪽으로 넘긴다. 늘어짐도 되풀이도 없다. 보통 한 방향 두 번, 모서리에서만 네 번 읽는다 */
export const ROCK = `
uniform sampler2D uRock;
/* 갈래 안에서 읽어도 어긋나지 않게 흐림 단계(mip)를 자리의 변화량에서 미리 셈한다. 512칸이라 9를 더한다 */
float foot(vec2 a, vec2 b) { return log2(max(sqrt(abs(a.x * b.y - a.y * b.x)), max(length(a), length(b)) * .30) + 1e-6) + 9.; }
/* 벽이 바라보는 두 방향(동서, 남북)의 몫. 모서리에서만 섞인다 */
vec2 sides(vec3 n) { vec2 m = n.xz * n.xz; m *= m; m *= m; m /= m.x + m.y + 1e-6; return clamp((m - .05) / .90, 0., 1.); }
/* w 세 방향의 몫(동서, 위, 남북), L 방향마다의 흐림 단계, k 한 장의 크기(2의 k제곱 미터) */
vec2 gTop = vec2(0.);
vec4 tri(vec3 w, vec2 g, float y, float k, vec3 L) { vec4 r = vec4(0.); float s = exp2(-k); if (w.x > .01) r += textureLod(uRock, vec2(g.y, -y) * s, L.x - k) * w.x; if (w.z > .01) r += textureLod(uRock, vec2(g.x, -y) * s + .37, L.z - k) * w.z; if (w.y > .01) { /* 위에서 보는 결은 단마다 다르게 돌린다 */ float a = .3 + k * .37, c = cos(a), t = sin(a); vec2 q = g + gTop; r += textureLod(uRock, vec2(c * q.x - t * q.y, t * q.x + c * q.y) * s + .71, L.y - k) * w.y; } return r; }
/* 돋을새김: 높이의 변화를 화면에서 재어 면의 방향을 기울인다 */
vec3 emboss(vec3 n, vec3 p, float h, float k) { k *= ss(.22, .62, abs(dot(n, normalize(cameraPosition - p)))); if (k < .01) return n; vec3 x = dFdx(p), y = dFdy(p), a = cross(y, n), b = cross(n, x); float t = dot(x, a); vec3 g = sign(t) * (dFdx(h) * a + dFdy(h) * b); g *= min(1., .42 * abs(t) / max(length(g) * k, 1e-9)); return normalize(abs(t) * n - g * k); }`;
