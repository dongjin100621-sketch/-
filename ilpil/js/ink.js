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
  uPaper: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uFog: { value: 1 / 26000 }, uBank: { value: new THREE.Vector3(0, 60, 0) }, uNight: { value: 0 }, uHero: { value: new THREE.Vector3() }, uTer: { value: new THREE.Vector3() }, uTR: { value: new THREE.Vector2(300, 570) },
  uS0: { value: null }, uS1: { value: null }, uM0: { value: new THREE.Matrix4() }, uM1: { value: new THREE.Matrix4() }, uSh: { value: 0 }, uBake: { value: 0 }, uGd: { value: null }, uGdB: { value: new THREE.Vector4() },
  uTop: { value: new THREE.Color() }, uCa: { value: null }, uCb: { value: null }, uCm: { value: 0 }, uRim: { value: 0 }, uWN: { value: null },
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
uniform sampler2D uInk; uniform float uTime, uFog, uNight; uniform vec2 uOff; uniform vec3 uSun, uSunC, uAmb, uPaper, uHaze, uGlow, uBank;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
/* 지평선의 공기 빛: 해 쪽은 금빛으로 밝고 등진 쪽은 푸르다 */
vec3 air(vec3 d) { float s = max(dot(d, uSun), 0.); return mix(uPaper, uGlow, (pow(s, 3.) * .48 + pow(s, 12.) * .56) * (1. - uNight)); }
vec3 mist(vec3 c, vec3 p, float d) {
  /* 가까운 벼랑과 강에는 아무것도 덮지 않는다: 빛깔과 푸른 기운은 1.5km, 하늘빛은 6km 밖에서야 시작한다 */
  vec3 v = (p - cameraPosition) / max(d, .01); v.y = max(v.y, 0.); float x = max(d - 6000., 0.) * uFog, far = 1. - exp(-x * x), g = dot(c, vec3(.3, .55, .15));
  c = mix(c, mix(vec3(g), uHaze * g * 1.15, .55), (1. - exp(-max(d - 1500., 0.) / 5000.)) * .34);
  c = mix(c, uHaze * (.35 + .9 * g), (1. - exp(-max(d - 1500., 0.) * uFog * 3.4)) * .74);
  return mix(c, air(v), far);
}`;
/* 해 그림자: 가까운 곳(나무·집까지)과 먼 산, 두 장의 그림자 지도에서 찾는다 */
/* 풀의 군락. x 키와 빽빽함(0 낮게 깔림 ~ 1 우거짐), y 빛깔(0 짙은 초록 ~ 1 밀짚). 땅(terrain.js)과 풀잎(meadow.js)이 같은 값을 읽는다 */
export const TURF = `
/* 밭의 자리: 두렁이 바둑판처럼 곧지 않게 완만히 굽힌다. 땅의 뙈기와 풀잎의 이랑이 같은 밭을 읽는다 */
vec2 plot(vec2 w) { return w + (vec2(textureLod(uInk, w / 900., 5.).b, textureLod(uInk, w.yx / 900. + .37, 5.).b) - .485) * 170.; }
vec2 turf(vec2 w) { float a = texture2D(uInk, w / 47. + .13).b, b = texture2D(uInk, w.yx / 15. + .61).b, c = texture2D(uInk, w / 170.).b, d = texture2D(uInk, w / 41. + .3).b; return vec2(ss(.37, .62, a * .55 + b * .45), clamp((c - .485) * 2.6 + (d - .485) * 1.5 + .46, 0., 1.)); }`;
export const SHADE = `
uniform sampler2D uS0, uS1; uniform mat4 uM0, uM1; uniform float uSh;
float tapS(sampler2D t, vec3 q, float r) { vec2 x = q.xy * 2048. / r - .5, f = fract(x), b = (floor(x) + .5) * r / 2048.; float e = r / 2048.; f = f * f * (3. - 2. * f); return mix(mix(step(q.z, texture2D(t, b).r), step(q.z, texture2D(t, b + vec2(e, 0.)).r), f.x), mix(step(q.z, texture2D(t, b + vec2(0., e)).r), step(q.z, texture2D(t, b + e).r), f.x), f.y); }
float shade(vec3 p, vec3 n) {
  if (uSh < .5) return 1.; vec3 a = (uM0 * vec4(p + n * .55, 1.)).xyz, b = (uM1 * vec4(p + n * 22., 1.)).xyz; a.z -= .00012; b.z -= .00035; vec2 ea = abs(a.xy - .5), eb = abs(b.xy - .5); float wa = 1. - smoothstep(.42, .49, max(ea.x, ea.y)), wb = 1. - smoothstep(.42, .49, max(eb.x, eb.y));
  float s = wb > 0. ? mix(1., tapS(uS1, b, 1.5), wb) : 1.; if (wa > 0.) s = min(mix(1., tapS(uS0, a, 1.6), wa), mix(s, 1., wa * .75)); return s;
}`;
export const shared = (o) => ({ uInk: U.uInk, uTime: U.uTime, uOff: U.uOff, uSun: U.uSun, uSunC: U.uSunC, uAmb: U.uAmb, uPaper: U.uPaper, uHaze: U.uHaze, uGlow: U.uGlow, uFog: U.uFog, uBank: U.uBank, uNight: U.uNight, uHero: U.uHero, uTer: U.uTer, uTR: U.uTR, uS0: U.uS0, uS1: U.uS1, uM0: U.uM0, uM1: U.uM1, uSh: U.uSh, uBake: U.uBake, uGd: U.uGd, uGdB: U.uGdB, ...o });

/* 바위 벽: 세로로 갈라진 절리와 가로로 쌓인 층리. x = 틈의 그늘, y = 튀어나온 만큼(m), z = 늘어진 덩굴의 무늬. 거리에 따라 두 크기를 이어 붙인다 */
export const ROCK = `
/* 벽에 비춘 그림을 읽는 법. 갈래 안에서 읽어도 어긋나지 않게 흐림 단계(mip)를 자리의 변화량(gx, gy)에서 미리 셈해 둔다. textureGrad 보다 훨씬 가볍다 */
float foot(vec2 a, vec2 b) { return log2(max(sqrt(abs(a.x * b.y - a.y * b.x)), max(length(a), length(b)) * .30) + 1e-6) + 9.; }
vec2 feet(vec3 gx, vec3 gy) { return vec2(foot(gx.zy, gy.zy), foot(gx.xy, gy.xy)); }
/* 벽이 향한 쪽의 그림 한 장만 읽고, 모서리에서만 둘을 섞는다 */
float wall(vec2 a, vec2 g, float y, vec2 s, vec2 L) { float r = 0., q = .5 * log2(s.x * s.y); if (a.x > .02) r += textureLod(uInk, vec2(g.y, -y) / s, L.x - q).b * a.x; if (a.y > .02) r += textureLod(uInk, vec2(g.x, -y) / s, L.y - q).b * a.y; return r; }
vec3 cleft(vec3 n, vec2 g, float y, float d, vec3 gx, vec3 gy) { vec2 L = feet(gx, gy), m = n.xz * n.xz; m *= m; m *= m; m /= m.x + m.y + 1e-6; m = clamp((m - .02) / .96, 0., 1.); float l = log2(clamp(d * .022, .5, 48.)), f = ss(.38, .62, fract(l)), q = exp2(floor(l)); vec2 r = vec2(0.); for (int i = 0; i < 2; i++) { float w = i == 0 ? 1. - f : f; if (w > .01) { float a = wall(m, g, y, vec2(27., 176.) * q, L), b = wall(m, g + 37., y + g.x * .13 + g.y * .09, vec2(150., 25.) * q, L); r += w * vec2(max(ss(.022, .003, abs(a - .485)) * ss(.40, .50, b), ss(.020, .003, abs(b - .47)) * .70 * ss(.44, .54, a)), (clamp(abs(a - .485) * 7., 0., 1.) * .8 + (b - .485) * 1.1) * min(q, 12.)); } q *= 2.; } return vec3(r, wall(m, g, y, vec2(22., 74.) * exp2(floor(max(l - 1., 0.))), L)); }
/* 벽에 붙인 결: 위에서 내려다본 자리표로는 벼랑에서 무늬가 위아래로 늘어진다. 벽이 바라보는 두 방향(동서, 남북)에서 비춘 그림을 섞어 쓴다. 크기는 2의 k제곱 미터 */
vec2 sides(vec3 n) { vec2 m = n.xz * n.xz; m *= m; m *= m; m /= m.x + m.y + 1e-6; return clamp((m - .05) / .90, 0., 1.); }
vec3 side(vec2 a, vec2 g, float y, float k, vec2 L) { vec3 r = vec3(0.); float s = exp2(k); if (a.x > .01) r += textureLod(uInk, vec2(g.y, -y) / s, L.x - k).rgb * a.x; if (a.y > .01) r += textureLod(uInk, vec2(g.x, -y) / s + .37, L.y - k).rgb * a.y; return r; }
/* 돋을새김: 높이의 변화를 화면에서 재어 면의 방향을 기울인다 */
vec3 emboss(vec3 n, vec3 p, float h, float k) { k *= ss(.22, .62, abs(dot(n, normalize(cameraPosition - p)))); if (k < .01) return n; vec3 x = dFdx(p), y = dFdy(p), a = cross(y, n), b = cross(n, x); float t = dot(x, a); vec3 g = sign(t) * (dFdx(h) * a + dFdy(h) * b); g *= min(1., .42 * abs(t) / max(length(g) * k, 1e-9)); return normalize(abs(t) * n - g * k); }`;
