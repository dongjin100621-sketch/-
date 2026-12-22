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
  const cloud = new Float32Array(N * N); { let amp = .5; for (const f of [4, 8, 16, 32, 64]) { const G = Array.from({ length: f * f }, () => R()); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * f, Y = y / N * f, i = X | 0, j = Y | 0, a = X - i, b = Y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (p, r) => G[(r % f) * f + p % f]; cloud[y * N + x] += amp * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v); } amp *= .5; } }
  const fib = sheet((g) => { g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); for (let i = 0; i < 2600; i++) { const x = R() * N, y = R() * N, l = 6 + R() * 34, a = R() * Math.PI; g.strokeStyle = R() < .5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)'; g.lineWidth = .5 + R() * .8; wrap(x, y, 40, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * l * .5 + (R() - .5) * 8, Y + Math.sin(a) * l * .5, X + Math.cos(a) * l, Y + Math.sin(a) * l); g.stroke(); }); } });
  const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { d[i * 4] = cun[i * 4]; d[i * 4 + 1] = dab[i * 4]; d[i * 4 + 2] = Math.min(255, cloud[i] * 262); d[i * 4 + 3] = fib[i * 4]; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/* 함께 쓰는 값 */
export const U = {
  uInk: { value: null }, uTime: { value: 0 }, uOff: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector3(.5, .7, .4).normalize() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
  uPaper: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uFog: { value: 1 / 26000 }, uBank: { value: new THREE.Vector3(0, 60, 0) }, uNight: { value: 0 }, uHero: { value: new THREE.Vector3() }, uTer: { value: new THREE.Vector3() },
};
/* 산수화의 안개: 멀수록 종이로 돌아가고, 골짜기에는 흰 띠가 깔린다. uBank = (골짜기 바닥 높이, 두께, 짙기) */
export const MIST = `
uniform sampler2D uInk; uniform float uTime, uFog, uNight; uniform vec2 uOff; uniform vec3 uSun, uSunC, uAmb, uPaper, uHaze, uBank;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
vec3 mist(vec3 c, vec3 p, float d) {
  float far = 1. - exp(-d * uFog);
  float n = texture2D(uInk, (p.xz + uOff) / 8192. + vec2(uTime * .0012, 0.)).b + .5 * texture2D(uInk, (p.xz + uOff) / 2048. - vec2(uTime * .002, 0.)).b;
  float low = exp(-max(p.y - uBank.x, 0.) / (uBank.y * (.35 + n * 1.1)));
  float bank = (1. - exp(-max(d - 350., 0.) * uFog * 9. * low)) * uBank.z;
  float g = dot(c, vec3(.3, .55, .15)); c = mix(c, uHaze * (.35 + .9 * g), ss(1500., 30000., d) * .8);
  return mix(c, uPaper, clamp(1. - (1. - far) * (1. - bank), 0., 1.));
}`;
export const shared = (o) => ({ uInk: U.uInk, uTime: U.uTime, uOff: U.uOff, uSun: U.uSun, uSunC: U.uSunC, uAmb: U.uAmb, uPaper: U.uPaper, uHaze: U.uHaze, uFog: U.uFog, uBank: U.uBank, uNight: U.uNight, uHero: U.uHero, uTer: U.uTer, ...o });
