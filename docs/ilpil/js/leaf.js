/* 나무와 풀: 붓으로 찍은 잎 그림, 저마다 다른 초록, 잎을 뚫고 나오는 빛, 바람 */
import * as THREE from './three.module.min.js';
import { MIST, SHADE } from './ink.js';
import { rng, lerp, clamp } from './util.js';
/* 붓으로 그린 풀과 나무 스무 가지. 네 칸씩 다섯 줄. 잎은 어두운 속잎부터 밝은 겉잎까지 겹쳐 찍고 가장자리는 흩어 놓는다 */
export function atlas(q) {
  const S = 256, K = q === 'low' ? 1.5 : 2, c = document.createElement('canvas'); c.width = S * 4 * K; c.height = S * 5 * K; const g = c.getContext('2d'), R = rng(11), r = (a, b) => a + R() * (b - a); g.scale(K, K);
  const cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * S + 1, (i >> 2) * S + 1, S - 2, S - 2); g.clip(); g.translate((i % 4) * S + S / 2, (i >> 2) * S + S - 3); g.lineCap = 'round'; f(); g.restore(); };
  const line = (P, w0, w1, col) => { g.strokeStyle = col; for (let i = 0; i < P.length - 1; i++) { g.lineWidth = lerp(w0, w1, i / (P.length - 1)); g.beginPath(); g.moveTo(...P[i]); g.lineTo(...P[i + 1]); g.stroke(); } };
  const trunk = (h, w, bend, col) => { const P = []; for (let i = 0; i <= 10; i++) P.push([Math.sin(i * .55) * bend * i / 10, -h * i / 10]); line(P, w, w * .3, col); line(P.map(([x, y]) => [x - w * .18, y]), w * .35, w * .1, 'rgba(190,175,150,.35)'); return P; };
  const leaf = (x, y, l, w, a, col) => { const u = Math.cos(a), v = Math.sin(a); g.fillStyle = col; g.beginPath(); g.moveTo(x - u * l, y - v * l); g.quadraticCurveTo(x - v * w, y + u * w, x + u * l, y + v * l); g.quadraticCurveTo(x + v * w, y - u * w, x - u * l, y - v * l); g.fill(); };
  const pick = (cols, t) => cols[clamp(Math.floor(t * cols.length), 0, cols.length - 1)];
  const clump = (x, y, w, h, cols, n, s) => { for (let i = 0; i < n; i++) { const t = i / n, a = r(0, 6.283), q = Math.sqrt(R()) * (R() < .12 ? 1.22 : 1), dx = Math.cos(a) * q, dy = Math.sin(a) * q; leaf(x + dx * w, y + dy * h, s * r(.7, 1.35), s * r(.45, .8), a + r(-1, 1) + (dy > 0 ? .5 : 0), pick(cols, t * .5 + .30 - dy * .42 - Math.abs(dx) * .06 + r(-.14, .14))); } };
  /* 우듬지: 크고 작은 덩이를 위에서 아래로 겹친다 */
  const crown = (x, y, w, h, cols, m, n, s) => { const L = []; for (let i = 0; i < m; i++) { const a = i * 2.4 + r(-.3, .3), q = Math.sqrt((i + .3) / m) * .74; L.push([x + Math.cos(a) * q * w, y + Math.sin(a) * q * h, r(.30, .46)]); } L.sort((a, b) => a[1] - b[1]); for (const [X, Y, k] of L) clump(X, Y, w * k, h * k * .82, cols, n, s); };
  const limbs = (x, y, L, col) => { for (const [a, b, w] of L) line([[x, y], [x + a * .45, y + b * .6], [x + a, y + b]], w, w * .3, col); };
  const fan = (x, y, w, cols) => { for (let k = 0; k < 5; k++) { const X0 = x + (k - 2) * w * .4 + r(-4, 4), Y0 = y - (2 - Math.abs(k - 2)) * w * .09 + r(-2, 3); for (let i = 0; i < w * 1.5; i++) { const a = -Math.PI / 2 + r(-1.5, 1.5), l = r(6, 13) * (1 - Math.abs(a + 1.57) * .2); g.strokeStyle = pick(cols, i / (w * 1.5) * .7 + r(0, .35)); g.lineWidth = r(.7, 1.5); const X = X0 + r(-w * .2, w * .2); g.beginPath(); g.moveTo(X, Y0 + r(-1, 3)); g.lineTo(X + Math.cos(a) * l, Y0 + Math.sin(a) * l * .8); g.stroke(); } } };
  const ink = '#4b4036', pn = ['#223b30', '#335343', '#4c7255', '#769365'], gr = ['#263d2b', '#3b5a37', '#567a45', '#7f9f58', '#adc276'], hem = ['#1b322b', '#274638', '#3b6149', '#5d8259', '#8aa66c'];
  cell(0, () => { const P = trunk(190, 13, 26, ink); for (const [i, s, l, w] of [[5, -1, 62, 38], [6, 1, 66, 40], [8, -1, 48, 34], [9, 1, 36, 30]]) { const [x, y] = P[i]; line([[x, y], [x + s * l * .5, y - 6], [x + s * l, y - 3]], 5, 2, ink); fan(x + s * l, y - 2, w, pn); fan(x + s * l * .55, y - 7, w * .6, pn); } fan(P[10][0], P[10][1] - 4, 42, pn); fan(P[10][0] - 8, P[10][1] + 20, 36, pn); });
  cell(1, () => { const P = trunk(130, 12, 8, ink); limbs(...P[5], [[-58, -46, 6], [54, -52, 6], [-20, -90, 5], [26, -96, 5]], ink); crown(0, -148, 84, 78, gr, 17, 150, 4.2); });
  cell(2, () => { for (let k = 0; k < 9; k++) { const x = r(-52, 52), h = r(170, 245), b = r(-34, 34), P = []; for (let i = 0; i <= 10; i++) P.push([x + b * (i / 10) ** 2, -h * i / 10]); line(P, 4, 1.4, k % 2 ? '#6f8a4c' : '#566f40'); for (let i = 4; i <= 10; i++) for (let j = 0; j < 12; j++) { const a = r(-.2, 1.2), s = R() < .5 ? 1 : -1, l = r(6, 11), u = r(4, 20), X = P[i][0] + s * u, Y = P[i][1] + u * .25 + r(-8, 8); leaf(X, Y, l, 2, s > 0 ? a : Math.PI - a, pick(gr, r(.2, 1))); } } });
  const spruce = (w0, n, rows, slope) => { trunk(244, 8, 2, ink); for (let i = 0; i < rows; i++) { const t = i / rows, y = -20 - i * 222 / rows, w = w0 * (1 - t) ** .85 * r(.78, 1.08) + 3; for (const s of [-1, 1]) for (let j = 0; j < n; j++) { const q = Math.sqrt(R()), X = s * w * q, Y = y + q * q * slope + r(-4, 3), l = 10 * (1 - t * .5); g.strokeStyle = pick(hem, j / n * .45 + q * .35 + r(0, .22)); g.lineWidth = r(.9, 1.9); g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + s * l * .5, Y + 2, X + s * l * .85, Y + l * r(.3, .95)); g.stroke(); } } };
  cell(3, () => spruce(70, 46, 30, 17));
  cell(4, () => { const P = trunk(150, 13, 14, ink); limbs(...P[7], [[-50, -46, 5], [48, -44, 5], [4, -70, 5]], ink); for (let i = 0; i < 260; i++) { const x = r(-82, 82), y = -165 - Math.sqrt(1 - (x / 84) ** 2) * 60 * r(.5, 1), l = r(60, 150), e = Math.min(-8, y + l), col = pick(gr, i / 260 * .6 + r(.05, .4)); g.strokeStyle = col; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x * 1.12, y + l * .5, x * 1.14, e); g.stroke(); for (let j = 0; j < 9; j++) { const t = r(.1, 1); leaf(x * (1 + .13 * t) + r(-2, 2), lerp(y, e, t), 3.6, 1.5, 1.57 + r(-.5, .5), col); } } });
  cell(5, () => { for (const x of [-20, 14]) { const P = []; for (let i = 0; i <= 8; i++) P.push([x + i * 1.4 * Math.sign(x), -i * 26]); line(P, 7, 2.5, '#d9d3c4'); for (let i = 1; i < 8; i++) line([[P[i][0] - 3, P[i][1]], [P[i][0] + 2, P[i][1] - 2]], 2, 1.5, ink); } crown(0, -160, 62, 78, ['#83602c', '#a97f35', '#cda246', '#e3c266', '#f0dc92'], 15, 120, 3.6); });
  cell(6, () => { trunk(240, 8, 3, '#5a4d3c'); for (let i = 0; i < 15; i++) clump(r(-7, 7), -236 + i * 14, 9 + Math.sin(Math.min(1, i / 9) * 1.6) * 15, 17, gr, 90, 3.6); });
  cell(7, () => crown(4, -34, 72, 34, gr, 11, 110, 3.8));
  /* 풀: 밑은 짙고 끝은 볕을 머금은 연둣빛 */
  const blade = (x, l, b, w, [c0, c1, c2]) => { const G = g.createLinearGradient(0, 0, 0, -l); G.addColorStop(0, c0); G.addColorStop(.5, c1); G.addColorStop(1, c2); g.fillStyle = G; g.beginPath(); g.moveTo(x - w, 0); g.quadraticCurveTo(x + b * .25 - w * .6, -l * .6, x + b, -l); g.quadraticCurveTo(x + b * .25 + w * .8, -l * .55, x + w, 0); g.fill(); };
  const G1 = [['#2c4326', '#567539', '#a5b962'], ['#34502f', '#6d8b45', '#c3cc7d'], ['#25402c', '#47693c', '#87a659']], DRY = [['#6d5c36', '#a08e55', '#d5c68c'], ['#5e5434', '#8c7d4b', '#c2b077']];
  const tuft = (sets, n, h, w = 86) => { for (let i = 0; i < n; i++) { const x = r(-1, 1) * w, l = h * r(.4, 1) * (1 - (x / w) ** 2 * .45); blade(x, l, r(-32, 32) + x * .25, r(1.3, 2.8), sets[(R() * sets.length) | 0]); } };
  cell(8, () => tuft(G1, 150, 112));
  const rock = (w, h, a, b) => { const P = []; for (let i = 0; i <= 9; i++) P.push([(i / 9 - .5) * 2 * w, -(Math.sin(i / 9 * Math.PI) ** .7) * h * r(.72, 1)]); g.fillStyle = a; g.beginPath(); g.moveTo(-w, 0); P.forEach((p) => g.lineTo(...p)); g.lineTo(w, 0); g.fill(); for (let i = 0; i < 26; i++) { const x = r(-w * .8, w * .8), y = -r(0, .7) * h * Math.sqrt(1 - (x / w) ** 2); line([[x, y], [x + r(-8, 8), y + r(12, 34)]], r(1, 5), 1, b); } };
  cell(9, () => rock(88, 92, '#aaa595', 'rgba(50,50,54,.55)'));
  cell(10, () => { const P = trunk(190, 11, 16, '#7a6248'), [x, y] = P[10]; for (let i = 0; i < 15; i++) { const a = -Math.PI * (i / 14) + r(-.08, .08), X = Math.cos(a) * 82, Y = Math.sin(a) * 40 + 12; for (let j = 0; j < 24; j++) { const t = j / 24, px = x + X * t, py = y + Y * 1.6 * t + 46 * t * t; for (const s of [-1, 1]) leaf(px + s * 3, py + 7, 9 * (1 - t * .4), 1.7, 1.57 + s * .5 + r(-.2, .2), pick(gr, i / 15 * .5 + r(.1, .5))); } } });
  cell(11, () => { tuft(DRY, 70, 168, 74); for (let i = 0; i < 18; i++) { const x = r(-66, 66), y = -r(120, 180); for (let j = 0; j < 16; j++) leaf(x + r(-3, 3), y + j * 1.8 - 12, 5, 1.6, 1.3 + r(-.4, .4), pick(['#a8936a', '#c9b68a', '#e6dab4'], r(0, 1))); } });
  cell(12, () => { tuft(G1, 80, 78); for (let i = 0; i < 26; i++) { const x = r(-72, 72), y = -r(38, 92), col = ['#d2694e', '#e6b64f', '#f4efe2', '#b78bb0'][(R() * 4) | 0]; for (let j = 0; j < 6; j++) leaf(x + Math.cos(j * 1.05) * 3, y + Math.sin(j * 1.05) * 2.4, 3.2, 2, j * 1.05, col); g.fillStyle = '#d9a63c'; g.beginPath(); g.arc(x, y, 1.4, 0, 7); g.fill(); } });
  cell(13, () => { for (let i = 0; i < 60; i++) { const a = -Math.PI * r(.12, .88), l = r(40, 96); line([[r(-16, 16), 0], [Math.cos(a) * l * .6, Math.sin(a) * l * .5], [Math.cos(a) * l + r(-6, 6), Math.sin(a) * l * .8]], 2.4, .8, ['#7f7048', '#9a8a62', '#bcaa7a'][i % 3]); } });
  cell(14, () => { const P = trunk(120, 11, 16, ink); limbs(...P[7], [[-60, -70, 5], [58, -76, 5], [0, -96, 5], [-28, -90, 4], [30, -92, 4]], ink); crown(0, -152, 80, 62, ['#b9777f', '#d99aa0', '#edbfc0', '#f8dfdc', '#fff2ee'], 15, 110, 3.4); });
  cell(15, () => rock(64, 190, '#a39b88', 'rgba(45,45,50,.6)'));
  /* 측백·향나무: 불꽃처럼 뾰족한 기둥 */
  cell(16, () => { trunk(60, 8, 1, ink); for (let i = 0; i < 1900; i++) { const t = R() ** .8, w = 27 * Math.sin(Math.PI * Math.min(.98, .13 + (1 - t) * .62)) ** 1.1 * (1 - t * .55), q = r(-1, 1), x = q * w, y = -8 - t * 226, l = r(6, 13); g.strokeStyle = pick(hem, i / 1900 * .5 + (1 - Math.abs(q)) * .12 + t * .16 + r(0, .3)); g.lineWidth = r(1, 2.2); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + q * 3, y - l * .5, x + q * 1.5 + r(-1, 1), y - l); g.stroke(); } });
  /* 느티·녹나무: 옆으로 퍼진 큰 우듬지 */
  cell(17, () => { const P = trunk(112, 14, -8, ink); limbs(...P[6], [[-76, -40, 7], [74, -52, 7], [-34, -84, 6], [38, -92, 6], [0, -100, 5]], ink); crown(-52, -120, 54, 44, gr, 8, 120, 4); crown(50, -132, 56, 46, gr, 8, 120, 4); crown(-6, -176, 66, 50, gr, 11, 120, 4); });
  cell(18, () => spruce(44, 40, 36, 24));
  cell(19, () => { tuft(G1, 90, 90, 70); for (let i = 0; i < 13; i++) { const x = r(-58, 58), h = r(120, 225), b = r(-10, 10); line([[x, 0], [x + b, -h]], 2, 1, '#54703f'); for (let j = 0; j < 60; j++) { const t = R(), y = -h * (.42 + t * .58), w = 7 * (1 - t * .85); leaf(x + b * (.42 + t * .58) + r(-w, w), y, 3.4, 2, r(0, 3), pick(['#5b4a86', '#7a66ab', '#9c86c9', '#c4b2e2'], j / 60 * .5 + r(0, .5))); } } });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return t;
}
/* aI = 자리와 종류, aS = 너비·높이·밝기·흔들림, aQ = 몇 번째 겹. 0번 겹은 늘 눈을 보고, 가까이에서는 땅에 박힌 두 겹이 엇갈려 서서 돌아볼 때 속이 찬다 */
export const TVS = `attribute vec4 aI, aS; attribute float aQ; varying vec2 vU; varying vec3 vP, vT, vN, vL; varying float vD, vS, vE, vH; ${MIST}
${SHADE}
uniform vec3 uHero; uniform float uGR, uT3; uniform vec2 uTR;
float h1(vec2 p) { return fract(sin(dot(floor(p * 4.), vec2(12.9898, 78.233))) * 43758.5453); }
void main() { vec3 o = (modelMatrix * vec4(aI.xyz, 1.)).xyz;
#ifndef GRASS
#ifndef DEPTH
/* 가까운 나무는 입체 모형(trees.js)이 맡는다 */
{ float k3 = floor(aI.w + 1e-4); if ((k3 < 7.5 || k3 == 10. || k3 == 14. || (k3 > 15.5 && k3 < 18.5)) && distance(o.xz, uHero.xz) <= uT3) { gl_Position = vec4(2., 2., 2., 1.); return; } }
#endif
#endif
vec2 id = aI.xz, wo = o.xz + uOff; float rnd = h1(id), r2 = h1(id + 17.3), h = position.y, s = floor(aI.w + 1e-4), lk = floor(fract(aI.w + 1e-4) * 1024.); vec2 ln = lk < 1. ? vec2(0.) : (vec2(floor(lk / 32.), mod(lk, 32.)) - 16.) / 10.; vec2 dc = cameraPosition.xz - o.xz; float dd = length(dc); dc /= max(dd, 1e-3); vec2 r = vec2(dc.y, -dc.x); vE = 0.; float keep = 1.;
#ifdef GRASS
if (aQ > .5) { float a = rnd * 6.283; o.xz += vec2(cos(a), sin(a)) * (.22 + r2 * .2); o.y -= .03; }
#else
if (aQ > .5) { float a = rnd * 3.14159 + aQ * 1.25; r = vec2(cos(a), sin(a)); float fc = abs(dot(vec2(-r.y, r.x), dc)); vE = max(.01, 1. - ss(.30, .62, fc) * (1. - ss(60., 95., dd))); 
#ifdef DEPTH
keep = 0.;
#endif
}
#endif
float fl = step(.5, r2) * 2. - 1.;
/* 바람: 들판을 훑고 가는 돌풍 + 잔 흔들림. 위로 갈수록 크게 */
float gust = texture2D(uInk, wo / 190. + uTime * vec2(-.017, .006)).b - .40, ph = rnd * 6.283, wv = sin(uTime * (1.2 + rnd * .5) + ph + wo.x * .06) * .5 + sin(uTime * 2.9 + ph * 3. + h * 2.) * .18; float sway = (gust * 1.5 + wv * (.35 + gust)) * .11 * h * h * aS.w;
#ifdef GRASS
sway *= 2.4;
#endif
float x = position.x * fl; vec3 w = o + vec3(r.x, 0., r.y) * x * aS.x + vec3(.9, -.12, .42) * sway * aS.y;
#ifndef GRASS
w += vec3(cos(rnd * 57.), 0., sin(rnd * 57.)) * h1(id + 9.1) * .11 * h * aS.y * (s == 3. || s == 16. || s == 18. || s == 0. ? .35 : 1.);
#endif
#ifdef GRASS
float gk = 1. - ss(uGR * .62, uGR, distance(o.xz, uHero.xz)); w = mix(o, w, gk); w.y += (h * aS.y - .04 * aS.y) * gk;
#else
w.y += h * aS.y - .04 * aS.y;
#endif
#ifndef GRASS
/* 멀어지면 한 그루씩 땅으로 가라앉고, 그 자리를 terrain.js가 그린 먼 나무가 이어받는다. 돌기둥 위의 나무(흔들림 .6 이하)는 이어받을 땅이 없어 그대로 둔다 */
if (aS.w > .65) { float q = distance(o.xz, uHero.xz) - mix(uTR.x, uTR.y, .25 + r2 * .6); if (q > 0.) keep *= 1. - ss(0., 60., q); }
#endif
w = mix(o, w, keep); vH = h; vU = vec2((mod(s, 4.) + position.x * .984 + .5), 4. - floor(s / 4.) + h * .984 + .008) / vec2(4., 5.); vP = w; vT = aS.z > 2. ? vec3(1.20, 1.04, .74) * (aS.z - 2.) : vec3(aS.z);
/* 저마다 다른 초록: 짙은 청록, 올리브, 볕 든 연두 사이를 숲의 무늬와 그루마다의 운으로 고른다 */
float k = clamp((texture2D(uInk, wo / 420.).b - .485) * 2.6 + .42 + (rnd - .5) * .55, 0., 1.); if (s == 3. || s == 16. || s == 18. || s == 0.) k *= .52;
#ifdef GRASS
k = clamp((texture2D(uInk, wo / 46.).b - .485) * 1.8 + .58 + (rnd - .5) * .34, 0., 1.);
#endif
vL = k < .55 ? mix(vec3(.21, .37, .36), vec3(.33, .45, .29), k / .55) : mix(vec3(.33, .45, .29), vec3(.54, .58, .31), (k - .55) / .45);
#ifdef GRASS
vL = k < .45 ? mix(vec3(.30, .46, .38), vec3(.43, .52, .31), k / .45) : mix(vec3(.43, .52, .31), vec3(.66, .70, .36), (k - .45) / .55);
#endif
/* 둥근 우듬지인 양 부푼 방향 */
vec3 rt = vec3(r.x, 0., r.y), fw = vec3(dc.x, 0., dc.y); vN = rt * x * 1.9 + vec3(0., (h - .42) * 1.7, 0.) + fw * .55;
#ifdef GRASS
vN = vec3(0., 1., 0.) + rt * x * .8;
#endif
vS = 1.;
#ifndef DEPTH
vS = shade(o + vec3(0., h * aS.y, 0.) + uSun * aS.x * .75, vec3(0., 1., 0.)); { float sl = ss(-.10, .32, dot(normalize(vec3(-ln.x, 1., -ln.y)), uSun)); vS = min(vS, mix(sl, 1., clamp(h * aS.y / 14., 0., .8))); }
#endif
vD = distance(w, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
export const TFS = `precision highp float; uniform sampler2D uMap; varying vec2 vU; varying vec3 vP, vT, vN, vL; varying float vD, vS, vE, vH; ${MIST}
void main() { vec2 u = vU; float nr = ss(90., 20., vD), fd = 1.;
/* 잎이 바르르 떨고, 가장자리는 붓 끝처럼 흩어진다 */
if (nr > .0) { float j = texture2D(uInk, vU * 7. + uTime * vec2(.031, .023)).b - .485; u += vec2(j, -j) * .0055 * nr * vH; } vec4 t = texture2D(uMap, u); if (t.a < .2) discard; float th = texture2D(uMap, vU, 3.2).a, fr = 0.; if (nr > .0) fr = (texture2D(uInk, vU * 21.).b - .485) * nr; if (t.a < max(.25, .40 + vE * .7 + fr * 1.5 * ss(.75, .35, th))) discard;
#ifndef GRASS
/* 눈앞의 갈대와 덤불은 가장자리부터 가늘어지며 사라진다. 테두리 선도 함께 옅어진다 */
fd = ss(.8, 3.2, vD); if (t.a < mix(1.01, .3, fd)) discard;
#endif
vec3 c = t.rgb / max(t.a, .01); float lf = ss(.02, .10, c.g - max(c.r * .96, c.b)); if (vE > .0 && lf < .3 && c.r < .45) discard; float lm = dot(c, vec3(.3, .55, .15)); c = mix(c, vL * lm * 1.80, lf * .78) * vT; { float g = dot(c, vec3(.3, .55, .15)); c = mix(c, vec3(g) * vec3(.98, 1.02, .96), .22 * lf); }
vec3 V = normalize(vP - cameraPosition), n = normalize(vN); float d = dot(n, uSun), l = clamp(.42 + d * .52, 0., 1.); l *= mix(.30, 1., vS); l *= .72 + .28 * ss(.0, .45, vH);
c = mix(c * mix(vec3(.48, .52, .74), vec3(.68, .82, .86), lf), c * mix(vec3(1.14, 1.09, .93), vec3(1.42, 1.46, 1.16), lf), l); vec3 o = c * (uAmb + uSunC * (.42 + .58 * l));
/* 역광: 얇은 잎과 우듬지의 가장자리로 햇빛이 비쳐 나온다 */
float s = max(dot(V, uSun), 0.), thin = 1. - ss(.35, .98, th), bk = pow(s, 3.) * .55 + pow(s, 14.) * .8, soft = mix(.12, 1., lf);
#ifdef GRASS
thin = .25 + .75 * vH;
#endif
o += c * vec3(1.30, 1.20, .68) * uGlow * bk * (.22 + 1.5 * thin) * mix(.25, 1., vS) * soft * (1. - uNight);
gl_FragColor = vec4(mist(o, vP, vD), .10 * fd); }`;
export const TDF = `uniform sampler2D uMap; varying vec2 vU; void main() { if (texture2D(uMap, vU).a < .5) discard; gl_FragColor = vec4(1.); }`;
/* 겹친 네모들. 바람에 휘도록 위아래로 몇 마디를 둔다 */
export function cards(n, seg) { const P = [], Q = [], I = []; for (let q = 0; q < n; q++) for (let j = 0; j <= seg; j++) for (const x of [-.5, .5]) { P.push(x, j / seg, 0); Q.push(q); if (x > 0 && j < seg) { const a = P.length / 3 - 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 1)); g.setIndex(I); return g; }
