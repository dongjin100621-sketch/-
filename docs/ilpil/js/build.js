/* 전각·탑·장성 같은 건물. 색을 입힌 도형을 하나로 합치고, 딛고 막히는 자리(solids)를 함께 낸다 */
import * as THREE from './three.module.min.js';
import { shared, MIST, SHADE, ROCK } from './ink.js';
import { buddhaMesh, crag, pillar } from './sculpt.js';
import { rng } from './util.js';
/* aK: 재료(0 민짜, 1 기와, 2 돌·벽돌, 3 나무, 4 회벽, 5 바위) */
const PICK0 = 'float kd = floor(instanceColor.r); if (kd > 1.5) { pp = p2; nn = n2; } else if (kd > .5) { pp = p1; nn = n1; } pp.y += floor(instanceColor.g) * .1 * aL;';
const VS = `#ifdef TAGGED
flat varying vec2 vTag;
#endif
#ifdef ROOFS
attribute vec3 p1, p2, n1, n2; attribute float aL;
#endif
attribute vec3 color; attribute float aK, aW; varying vec3 vC, vN, vP, vL; varying float vD, vW; flat varying float vK;
void main() { mat4 M = modelMatrix; vec3 sc = vec3(1.);
#ifdef USE_INSTANCING
M = modelMatrix * instanceMatrix; sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
#endif
vec3 c = color, pp = position, nn = normal;
#ifdef ROOFS
{ ${PICK0} }
#endif
#ifdef USE_INSTANCING_COLOR

#ifdef TAGGED
c *= fract(instanceColor); vTag = floor(instanceColor.rg);
#else
c *= instanceColor;
#endif
#endif
vec4 w = M * vec4(pp, 1.); vC = c; vP = w.xyz; vL = pp * sc; vK = aK;
#ifdef ROOFS
if (vTag.x > .5 && aK > .5 && abs(nn.y) < .03) { vK = 0.; vC = vec3(.40, .34, .26); }
#endif
 vW = aW > 0. ? aW : 9.; vN = mat3(M) * (nn / (sc * sc)); vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `precision highp float; varying vec3 vC, vN, vP, vL; varying float vD, vW; flat varying float vK; ${MIST}
${SHADE}
${ROCK}
void main() { float gw = 0.; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 gn = n, gx = dFdx(vP), gy = dFdy(vP); vec2 g = vP.xz + uOff; float K = floor(vK + .5), nr = ss(260., 40., vD), up = abs(n.y); vec3 t = normalize(vec3(n.z, 0., -n.x) + 1e-5); float u = dot(vec3(vP.xz, 0.), vec3(t.xz, 0.)), y = vP.y; if (K > 5.5) u = g.x + g.y; vec3 c = vC;
float p = texture2D(uInk, vec2(g.x + g.y, -y) / 9.).b, f = texture2D(uInk, vec2(u, -y) / 3.).b, drip = texture2D(uInk, vec2(u / 5., -y / 40.)).b;
c *= .84 + .32 * p; c *= 1. + (f - .5) * .3 * nr; c *= mix(1., .80, ss(.52, .72, drip) * (1. - up));
if (K == 1.) { /* 기와골 */ float r = abs(fract(u / .62) - .5) * 2., q = abs(fract(length(vec2(dot(vP.xz, n.xz) / max(length(n.xz), .05), y)) / .8) - .5) * 2.; c *= mix(1., .58 + .62 * ss(.1, .8, r), ss(420., 90., vD)); c *= mix(1., .86 + .14 * ss(.0, .3, q), nr); n = normalize(n + t * (fract(u / .62) - .5) * .9 * nr); c = mix(c, vec3(.42, .44, .30), ss(.55, .75, p) * .3); }
else if (K == 2.) { float h = .55, row = floor(y / h), b = max(ss(.90, .97, abs(fract(y / h) - .5) * 2.), ss(.94, .98, abs(fract((up > .6 ? g.x : u) / 1.3 + mod(row, 2.) * .5) - .5) * 2.)); if (up > .6) b = max(ss(.95, .98, abs(fract(g.x / 1.1) - .5) * 2.), ss(.95, .98, abs(fract(g.y / 1.1) - .5) * 2.)); c *= 1. - b * .38 * nr; c *= 1. + (fract(sin(row * 12.9 + floor((up > .6 ? g.x : u) / 1.3 + mod(row, 2.) * .5) * 78.2) * 437.) - .5) * .18 * nr; }
else if (K == 3.) { float l = texture2D(uInk, vec2(u / .9, y / 9.)).b; c *= .82 + .36 * l; }
else if (K == 5.) { /* 바위: 벼랑과 같은 묶음 그림을 한 단만 */ vec2 sd = sides(gn); float ut = ss(.55, .85, gn.y); vec3 fl = vec3(foot(gx.zy, gy.zy), foot(gx.xz, gy.xz), foot(gx.xy, gy.xy)); float kf = floor(log2(clamp(vD * .6, 5., 2048.)) * .5) * 2.; vec4 pk = tri(vec3(sd.x * (1. - ut), ut, sd.y * (1. - ut)), g, y, kf, fl); n = normalize(n + vec3(pk.r - .485, 0., pk.b - .485) * .9); float grn = ss(.0, .06, c.g - max(c.r, c.b)); c *= mix(1., .45, ss(.22, .80, pk.g) * (1. - grn) * .9); c *= (.90 + .20 * pk.r) * mix(1., .6 + .45 * pk.a, .8); }
#if defined(HOME) || defined(NEAR)
/* 비바람의 자국: 땅에 가까운 쪽은 흙물이 튀어 누렇고, 처마 밑은 그을리고, 군데군데 회가 떨어져 벽돌이 비친다 */
#define WEATHER(yb, yt) { float bn = yb + (p - .485) * 2.4 + (f - .485) * .7, sp = ss(1.15, .05, bn); c = mix(c, c * vec3(.68, .58, .44), sp * .72); c = mix(c, c * vec3(.62, .70, .48), ss(.40, .0, bn) * .5); c *= 1. - .40 * ss(1.0, .0, yt); float pt = ss(.590, .607, p + (f - .485) * .22 - yb * .012) * nr; vec2 bk = vec2(u / .30 + mod(floor(y / .10), 2.) * .5, y / .10); float jo = max(ss(.84, .94, abs(fract(bk.x) - .5) * 2.), ss(.72, .90, abs(fract(bk.y) - .5) * 2.)); c = mix(c, mix(vec3(.36, .30, .25), vec3(.50, .47, .42), jo) * (.85 + .3 * f), pt * .85); }
#endif
#ifdef NEAR
if (K == 4.) WEATHER(vL.y, vW)
else if (K == 7.) { float q = fract(length(vec2(dot(vP.xz, n.xz) / max(length(n.xz), .05), y)) / .34); c *= 1. - .34 * ss(.80, 1., q) * nr; c = mix(c, vec3(.36, .38, .24), ss(.53, .66, p) * .38); }
else if (K == 8.) gw = 1.;
#endif
#ifdef HOME
/* 먼 집: 기둥과 들보, 창살, 문을 집의 실제 치수로 그린다. 칸 나누기는 house.js와 같다 */
if (up < .4) { bool sd = abs(normal2.x) > .5; float red = vTag.x, upr = vTag.y; vec2 q = vec2(sd ? vL.z : vL.x, vL.y); float H = size2.y, fl = H / max(1., floor(H / 3.1 + .5)), W = sd ? size2.z : size2.x, nb = max(1., floor(W / 2.7)); if (!sd && mod(nb, 2.) < .5) nb -= 1.; float bw = W / nb, x = (q.x / W + .5) * nb, yy = q.y / fl, i = floor(x), j = floor(yy); vec2 e = vec2(fract(x) - .5, fract(yy)); float front = step(.5, normal2.z), door = front * step(abs(i - floor(nb * .5)), .1) * step(abs(j), .1) * (1. - upr), far = ss(700., 200., vD);
if (upr < .5) WEATHER(max(q.y, 0.), H - q.y)
float hx = mix(bw * mix(.27, .37, red), min(.95, bw * .36), door), y0 = mix(mix(.30, .20, red), 0., door), y1 = mix(.76, min(2.4 / fl, .78), door), ax = abs(e.x) * bw, in_ = step(ax, hx) * step(y0, e.y) * step(e.y, y1) * step(0., q.y), op = max(door, max(front, step(.45, fract(i * .723 + j * .37 + size2.x * .53))));
vec3 wd = mix(vec3(.145, .072, .040), vec3(.30, .062, .036), red) * (.85 + .4 * f), gl = vec3(.62, .50, .31); gl *= mix(1., .62, ss(y1 - .22, y1, e.y)); float bar = max(step(.84, abs(fract(e.x * bw / hx * 2.) - .5) * 2.), step(.84, abs(fract((e.y - y0) / (y1 - y0) * 6.) - .5) * 2.)), fm = step(ax, hx + .11) * step(y0 - .11 / fl, e.y) * step(e.y, y1 + .11 / fl) * step(0., q.y);
c = mix(c, wd, fm * op * far); c = mix(c, mix(gl, wd, bar * mix(.55, 1., nr)), in_ * op * far); if (door > .5) c = mix(c, wd * .8, in_ * step(e.y, .34) * far);
{ float cl = step((.5 - abs(e.x)) * bw, .12) * step(0., q.y), bm = max(step(q.y, .17) * step(0., q.y), max(step(H - .50, q.y) * step(q.y, H - .20), step(.5, j) * step(abs(e.y), .11 / fl))); c = mix(c, wd * 1.1, max(cl, bm) * far); /* 공포: 처마 밑에 줄지은 받침 */ float dg = red * step(H - .62, q.y) * step(q.y, H - .12) * step(abs(fract(q.x / W * nb * 2.) - .5), .30 - .16 * step(q.y, H - .38)); c = mix(c, vec3(.36, .15, .07), dg * far); }
gw = in_ * op * step(.45, fract(i * .618 + j * .41 + size2.x * .37)) * mix(1., .30, bar) * step(.34, e.y + 1. - door); }
#endif
float raw = dot(n, uSun), l = clamp(raw * .72 + .36, 0., 1.); l = mix(l, ss(.28, .62, l), .55) * mix(.34, 1., shade(vP, gn));
c = mix(c * vec3(.48, .52, .62), c * vec3(1.08, 1.04, .97), l); c *= uAmb + uSunC * (.35 + .65 * l); c += vC * vec3(1., .62, .25) * uNight * step(.985, vC.r) * .9;
/* 창호지에 비친 등불: 빛이라 그늘 셈이 끝난 뒤에 더한다. 멀리서도 한 점으로 남는다 */
c += vec3(1., .56, .20) * uNight * gw * (.62 + .30 * f) * mix(.75, 1., ss(900., 200., vD)); gl_FragColor = vec4(mist(c, vP, vD), 1.); }`;
const HOMEV = '#define TAGGED\n' + VS.replace('varying float vD, vW;', 'varying float vD, vW; varying vec3 normal2, size2;').replace('vK = aK;', 'vK = aK; normal2 = normal; size2 = sc;'), HOMEF = '#define HOME\nflat varying vec2 vTag;\n' + FS.replace('varying float vD, vW;', 'varying float vD, vW; varying vec3 normal2, size2;');
export const paintMat = (o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: shared({}), side: THREE.DoubleSide, ...o });
export const homeMat = () => paintMat({ vertexShader: HOMEV, fragmentShader: HOMEF });
export const roofMat = () => paintMat({ vertexShader: '#define TAGGED\n#define ROOFS\n' + VS });
export const nearMat = () => paintMat({ fragmentShader: '#define NEAR\n' + FS });
/* 그림자 지도에 그릴 때 */
export const DEPTH = new THREE.ShaderMaterial({ vertexShader: `void main() { mat4 M = modelMatrix;
#ifdef USE_INSTANCING
M = modelMatrix * instanceMatrix;
#endif
gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.); }`, fragmentShader: `void main() { gl_FragColor = vec4(1.); }`, side: THREE.DoubleSide });
export const ROOFD = new THREE.ShaderMaterial({ vertexShader: `attribute vec3 p1, p2; attribute float aL; void main() { vec3 pp = position; float kd = floor(instanceColor.r); if (kd > 1.5) pp = p2; else if (kd > .5) pp = p1; pp.y += floor(instanceColor.g) * .1 * aL; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(pp, 1.); }`, fragmentShader: `void main() { gl_FragColor = vec4(1.); }`, side: THREE.DoubleSide });
export const MAT = paintMat();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.K = []; this.solids = []; this.tops = []; this.s = [new THREE.Matrix4()]; this.ry = 0; }
  at(x, y, z, ry = 0) { this.s.push(this.s.at(-1).clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z))); return this; }
  up() { this.s.pop(); return this; }
  add(geo, col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) { const g = (geo.index ? geo.toNonIndexed() : geo.clone()), m = _m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)).premultiply(this.s.at(-1)); g.applyMatrix4(m); _c.set(col); const p = g.attributes.position.array, n = g.attributes.normal.array, sh = geo.userData.sh, kd = KIND[col] || 0; for (let i = 0; i < p.length; i++) { this.P.push(p[i]); this.N.push(n[i]); } for (let i = 0; i < p.length / 3; i++) { const q = sh ? sh[i] : 1; this.C.push(_c.r * q, _c.g * q, _c.b * q); this.K.push(sh ? (q === 1 ? 1 : 0) : kd); } return this; }
  /* 깎아 만든 덩어리 {P,N,C}. o 의 tops 는 나무가 설 자리 */
  mass(o, kind = 5, x = 0, y = 0, z = 0) { const M = this.s.at(-1), v = new THREE.Vector3(); for (let i = 0; i < o.P.length; i += 3) { v.set(o.P[i] + x, o.P[i + 1] + y, o.P[i + 2] + z).applyMatrix4(M); this.P.push(v.x, v.y, v.z); v.set(o.N[i], o.N[i + 1], o.N[i + 2]).transformDirection(M); this.N.push(v.x, v.y, v.z); this.C.push(o.C[i], o.C[i + 1], o.C[i + 2]); this.K.push(kind); } for (const t of o.tops || []) { v.set(t[0] + x, t[1] + y, t[2] + z).applyMatrix4(M); this.tops.push([v.x, v.y, v.z, t[3]]); } return this; }
  box(col, x, y, z, w, h, d, ry = 0) { return this.add(BOX, col, x, y + h / 2, z, w, h, d, 0, ry); }
  /* 딛는 자리: 가운데, 방향, 반너비, 반길이, 바닥, 앞뒤 윗면 높이 */
  solid(x, z, ry, hw, hl, y0, a, b = a) { const v = new THREE.Vector3(x, 0, z).applyMatrix4(this.s.at(-1)), f = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)).transformDirection(this.s.at(-1)); this.solids.push({ x: v.x, z: v.z, fx: f.x, fz: f.z, hw, hl, y0: y0 + v.y, a: a + v.y, b: b + v.y }); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(this.K, 1)); g.computeBoundingSphere(); return g; }
}
const KIND = { '#4a4f52': 1, '#c98f36': 1, '#b9b1a0': 2, '#a39a88': 2, '#e9e2d0': 2, '#a89f8b': 2, '#968d7a': 2, '#9c937f': 2, '#c4a678': 2, '#b79a6c': 2, '#b9b2a2': 2, '#6e4a34': 3, '#a5402f': 3, '#6b4a30': 3, '#8a6340': 3, '#5a3c28': 3, '#c6a77c': 2 };
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 10), CONE = new THREE.ConeGeometry(1, 1, 12), SPH = new THREE.SphereGeometry(1, 14, 10);
/* 처마가 들린 지붕. 한 변 2(±1), 높이 1. roofGeo 는 한 점으로 모이는 모임지붕(정자·탑), ridgeGeo 는 용마루가 놓이는 우진각 지붕 */
const roofOf = (X, { lift = .34, n = 8, T0 = [0, .15, .35, .6, .85, 1], lite = 0 } = {}) => { const P = [], ring = (t) => { const r = 1 - t, y = Math.pow(t, 1.45), o = []; for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) { const a = i / n * 2 - 1, up = (1 - t) ** 3 * Math.abs(a) ** 4 * lift, v = [[a, 1], [1, -a], [-a, -1], [-1, a]][s]; o.push([v[0] * (r * .62 + .38 * (r)) + 0, y + up, v[1] * r]); } return o; }; const R = T0.map(ring); R.forEach((r, k) => { const t = T0[k]; r.forEach((p, i) => { const s = (i / n) | 0, a = (i % n) / n * 2 - 1, v = [a, 1, -a, -1][s]; p[0] = v * X(t); }); }); for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < 4 * n; i++) { const j = (i + 1) % (4 * n), a = R[k][i], b = R[k][j], c = R[k + 1][i], d = R[k + 1][j]; P.push(...a, ...b, ...d, ...a, ...d, ...c); } const sh = new Array(P.length / 3).fill(1), tri = (q, a, b, c) => { P.push(...a, ...b, ...c); sh.push(q, q, q); }, bar = (a, b, w, h, q) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, X = -dz / l * w, Z = dx / l * w, A = [[a[0] - X, a[1] - .02, a[2] - Z], [a[0] + X, a[1] - .02, a[2] + Z], [a[0] + X * .7, a[1] + h, a[2] + Z * .7], [a[0] - X * .7, a[1] + h, a[2] - Z * .7]], B = A.map((p) => [p[0] + dx, p[1] + b[1] - a[1], p[2] + dz]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(q, A[i], A[j], B[j]); tri(q, A[i], B[j], B[i]); } tri(q, A[0], A[2], A[1]); tri(q, A[0], A[3], A[2]); tri(q, B[0], B[1], B[2]); tri(q, B[0], B[2], B[3]); };
  /* 추녀마루와 용마루, 치켜든 끝, 처마 끝 띠와 서까래 그늘 */
  if (!lite) for (let s = 0; s < 4; s++) for (let k = 0; k < R.length - 1; k++) bar(R[k][s * n], R[k + 1][s * n], .026, .055, .72); const T = R.at(-1), tx = Math.max(...T.map((p) => p[0])); bar([-tx - .03, 1, 0], [tx + .03, 1, 0], .035, .11, .68); if (!lite) for (const s of [-1, 1]) { bar([s * (tx + .05), 1.03, 0], [s * (tx - .03), 1.03, 0], .04, .2, .6); } if (!lite) for (let s = 0; s < 4; s++) { const a = R[0][s * n], b = R[1][s * n]; bar([a[0] * 1.03, a[1] + .06, a[2] * 1.03], a, .03, .06, .62); }
  for (let i = 0; i < 4 * n; i++) { const a = R[0][i], b = R[0][(i + 1) % (4 * n)], a2 = [a[0] * .985, a[1] - .07, a[2] * .985], b2 = [b[0] * .985, b[1] - .07, b[2] * .985], a3 = [a[0] * .72, -.1, a[2] * .72], b3 = [b[0] * .72, -.1, b[2] * .72]; tri(.6, a, a2, b2); tri(.6, a, b2, b); tri(i % 2 ? .42 : .34, a2, a3, b3); tri(i % 2 ? .42 : .34, a2, b3, b2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.userData.sh = sh; return g; };
export const roofGeo = roofOf((t) => (t < 1 ? 1 - .62 * t : 0)), ridgeGeo = roofOf((t) => 1 - .62 * t);
/* 마을 지붕: 우진각, 팔작, 맞배를 한 도형에 담고 집마다 고른다(꼭짓점의 차례가 같다). 그래서 지붕 종류가 늘어도 그리기 횟수는 그대로다. lite 는 멀리서 쓰는 홑겹 */
export const GAB = { t: .35, e: .24 };
const townRoof = (o) => { const X = [(t) => 1 - .62 * t, (t) => 1 - GAB.e * Math.min(1, t / GAB.t), () => 1], [g, a, b] = X.map((f) => roofOf(f, { ...o, lift: 0 })), up = roofOf(X[0], { ...o, lift: 1 }), h = g.userData.sh, y0 = g.attributes.position.array, y1 = up.attributes.position.array, set = (n, v, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(v), s));
  set('color', h.flatMap((q) => [q, q, q]), 3); set('aK', h.map((q) => (q === 1 ? 1 : 0)), 1); set('aL', h.map((q, i) => y1[i * 3 + 1] - y0[i * 3 + 1]), 1); g.setAttribute('p1', a.attributes.position); g.setAttribute('n1', a.attributes.normal); g.setAttribute('p2', b.attributes.position); g.setAttribute('n2', b.attributes.normal); g.computeBoundingSphere(); g.boundingSphere.radius += .8; return g; };
export const TOWN = townRoof({ n: 6, T0: [0, .15, .35, .65, 1] }), TOWNFAR = townRoof({ n: 2, T0: [0, .35, 1], lite: 1 });
const TILE = '#4a4f52', RED = '#a5402f', WHITE = '#e9e2d0', STONE = '#b9b1a0', BRICK = '#a39a88', WOOD = '#6e4a34', GOLD = '#d29a3a', LAMP = '#ffd98a';
const house = (k, w, d, h, roof, wall, rh = Math.min(w, d) * .32) => { k.box(wall, 0, 0, 0, w, h, d); k.add(ridgeGeo, roof, 0, h, 0, w * .62, rh, d * .66); k.box(roof, 0, h + rh, 0, w * .5, .35, .5); };
const colon = (k, w, d, h, n, c = RED, r = .22) => { for (let i = 0; i <= n; i++) for (const s of [-1, 1]) k.add(CYL, c, (i / n - .5) * w, h / 2, s * d / 2, r, h, r); };
const hall = (k, w, d, h, roof = TILE, tiers = 1) => { let y = 0; for (let i = 0; i < 3; i++) { k.box(WHITE, 0, y, 0, w + 14 - i * 4, 1.3, d + 14 - i * 4); k.solid(0, 0, 0, w / 2 + 7 - i * 2, d / 2 + 7 - i * 2, y - 4, y + 1.3); y += 1.3; } k.at(0, y, 0); colon(k, w, d, h, Math.round(w / 5), RED, .4); k.box(RED, 0, 0, 0, w - 4, h, d - 4); for (let i = 0; i < Math.round(w / 6); i++) k.box(LAMP, (i + .5) / Math.round(w / 6) * (w - 6) - (w - 6) / 2, 1, d / 2 - 1.9, 2.6, h * .6, .2); k.solid(0, 0, 0, w / 2 - 2, d / 2 - 2, 0, h + 3); k.box('#3f6b62', 0, h - 1, 0, w + .6, 1, d + .6); for (let i = 0; i <= Math.round(w / 2.4); i++) for (const s of [-1, 1]) { const x = (i / Math.round(w / 2.4) - .5) * w; k.box('#4d7f78', x, h - .1, s * (d / 2 + .5), .9, .7, 1.5); k.box('#c9a04a', x, h + .15, s * (d / 2 + 1.1), .5, .35, .4); } for (let i = 0; i < Math.round(w / 2); i++) for (const s of [-1, 1]) { k.box('#e9e2d0', (i / Math.round(w / 2) - .5) * (w + 10), 0, s * (d / 2 + 4.6), .28, 1.2, .28); } for (const s of [-1, 1]) for (const sg of [-1, 1]) k.box('#e9e2d0', sg * (w / 4 + 4), .7, s * (d / 2 + 4.6), w / 2 - 2, .3, .16); for (let j = 0; j < 3; j++) k.box('#c9c1ae', 0, -1.3 * (j + 1), d / 2 + 6 + j * 2, w * .3, .65, 3); k.add(ridgeGeo, roof, 0, h, 0, w * .64, d * .3, d * .72); if (tiers > 1) { k.box(RED, 0, h + d * .14, 0, w * .72, h * .6, d * .5); k.add(ridgeGeo, roof, 0, h * 1.6 + d * .14, 0, w * .5, d * .32, d * .46); } k.up(); };
const tower = (k, lv, w, h, roof, wall) => { k.box(STONE, 0, -3, 0, w * 2, 4, w * 2); k.solid(0, 0, 0, w, w, -4, 1); let y = 1; for (let i = 0; i < lv; i++) { const s = w * (1 - i / (lv + 2.2)); k.add(CYL, wall, 0, y + h / 2, 0, s * .62, h, s * .62); for (let a = 0; a < 6; a++) k.box(LAMP, Math.sin(a * 1.047) * s * .6, y + h * .25, Math.cos(a * 1.047) * s * .6, .9, h * .4, .3, a * 1.047); k.add(roofGeo, roof, 0, y + h, 0, s, h * .5, s); y += h * 1.22; } k.add(CONE, GOLD, 0, y + 1.6, 0, .35, 4, .35); k.solid(0, 0, 0, w * .55, w * .55, 0, y); };
export const BUILD = {
  pavilion(k) { k.box(STONE, 0, -3, 0, 9, 3.6, 9); k.solid(0, 0, 0, 4.5, 4.5, -4, .6); k.box(STONE, 0, -3, 5.4, 3, 3.3, 2); k.solid(0, 5.4, 0, 1.5, 1, -4, .3); for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(CYL, RED, a * 3, 2.4, b * 3, .2, 3.8, .2); for (const a of [-1, 1]) k.box(WOOD, a * 3, 1, 0, .35, .18, 5.6); k.box('#3f6b62', 0, 4, 0, 6.6, .4, 6.6); k.add(roofGeo, TILE, 0, 4.3, 0, 5.4, 2.9, 5.4); k.add(SPH, GOLD, 0, 7.4, 0, .35, .5, .35); k.box(LAMP, 0, 3.2, 0, .5, .7, .5); k.box(WOOD, 0, .6, 0, 1.8, .8, 1); k.box('#24262b', .3, 1.4, 0, .7, .12, .5); },
  hall(k) { hall(k, 58, 32, 13, '#c98f36', 2); for (const s of [-1, 1]) { k.at(s * 62, 0, 38, 0); hall(k, 26, 16, 7, '#c98f36'); k.up(); } },
  /* 요나라 때의 낮은 전각: 흙 기단, 깊은 처마, 회색 기와 */
  taihe(k) { k.box(STONE, 0, -3, 0, 19, 3.9, 13); k.solid(0, 0, 0, 9.5, 6.5, -4, .9); k.box(STONE, 0, -3, 7.2, 4, 3.45, 1.4); k.solid(0, 7.2, 0, 2, .7, -4, .45); k.at(0, .9, 0); colon(k, 15.4, 9.4, 3.9, 5, WOOD, .22); k.box('#d8cbb0', 0, 0, 0, 12.6, 3.9, 6.8); k.box('#6b4a34', 0, 0, 3.45, 4.4, 3, .15); k.solid(0, 0, 0, 6.3, 3.4, -1, 4); k.add(roofGeo, TILE, 0, 3.9, 0, 10.6, 3.9, 7.4); k.up(); },
  pagoda(k) { tower(k, 7, 9, 5, TILE, WHITE); k.at(26, 0, 12, .3); house(k, 14, 9, 4.6, TILE, WHITE); k.solid(0, 0, 0, 7, 4.5, -3, 6); k.up(); },
  arch(k) { const n = 18, L = 44, H = 6; for (let i = 0; i < n; i++) { const a = (i / n - .5) * 2, b = ((i + 1) / n - .5) * 2, y = (t) => 1 + H * (1 - t * t), za = a * L / 2, zb = b * L / 2, m = (za + zb) / 2, ym = (y(a) + y(b)) / 2, an = Math.atan2(y(b) - y(a), zb - za), l = Math.hypot(zb - za, y(b) - y(a)) + .1; k.add(BOX, STONE, 0, ym - .5, m, 6, 1, l, -an); for (const s of [-1, 1]) { k.add(BOX, WHITE, s * 2.8, ym + .5, m, .3, 1, l, -an); k.box(STONE, s * 2.6, ym - 1 - (Math.abs(m) > L * .3 ? 7 : 1.6), m, .8, Math.abs(m) > L * .3 ? 7 : 1.6, l); } k.solid(0, m, 0, 2.7, (zb - za) / 2 + .02, ym - 1.4, y(a), y(b)); } k.at(13, 0, 26, .2); BUILD.pavilion(k); k.up(); },
  gate(k) { k.box('#c4a678', 0, -4, 0, 70, 15, 34); k.solid(0, 0, 0, 35, 17, -5, 11); k.box('#3a2f28', 0, 0, 17.1, 7, 7, .4); k.box('#3a2f28', 0, 0, -17.1, 7, 7, .4); for (let i = -11; i <= 11; i++) for (const s of [-1, 1]) k.box('#b79a6c', i * 3.1, 11, s * 16.4, 1.8, 1.8, 1); for (let i = 0; i < 12; i++) { k.box('#b79a6c', 38 + i * 2.2, -4, 10, 2.3, 4 + (12 - i), 6); k.solid(38 + i * 2.2, 10, 0, 1.15, 3, -5, 12 - i); } k.at(0, 11, 0); for (let i = 0; i < 3; i++) { const w = 30 - i * 5, d = 15 - i * 2.4; k.box(RED, 0, i * 5.2, 0, w - 4, 4.4, d - 3); k.add(roofGeo, TILE, 0, i * 5.2 + 4, 0, w * .62, 2.6, d * .66); colon(k, w - 2, d - 1, 4, 6, RED); k.up(); k.at(0, 11, 0); } k.solid(0, 0, 0, 13, 6, 0, 16); k.up(); for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { k.box('#c4a678', s * (39 + i * 8), -6, -12, 8.2, 13, 5); if (s < 0 || i > 3) k.solid(s * (39 + i * 8), -12, 0, 4.1, 2.5, -7, 7); } },
  potala(k) { const L = [['#efe8d8', 118, 40, 24, 0], ['#efe8d8', 96, 34, 20, 18], ['#8c2f28', 52, 28, 24, 36]]; for (const [c, w, d, h, y] of L) { k.add(BOX, c, 0, y + h / 2 - 8, -y * .35, w, h + 16, d); k.box('#5a2a24', 0, y + h - 1.6, -y * .35, w + .8, 1.6, d + .8); for (let r = 0; r < Math.floor(h / 5); r++) for (let i = 0; i < w / 6 - 1; i++) k.box(c === '#8c2f28' ? '#e7c27a' : '#3a3230', -w / 2 + 6 + i * 6, y + 2 + r * 5, d / 2 - y * .35 + .1, 1.7, 2.5, .3); k.solid(0, -y * .35, 0, w / 2, d / 2, -8, y + h); } for (let i = -1; i <= 1; i++) k.add(roofGeo, GOLD, i * 15, 60, -13, 7, 4, 7); for (let i = 0; i < 24; i++) for (const s of [-1, 1]) { k.box('#efe8d8', s * (8 + i * 2.1), -10, 26 + 0, 2.3, 10 + i * .95, 9); k.solid(s * (8 + i * 2.1), 26, 0, 1.15, 4.5, -11, i * .95); } },
  stupa(k) { k.box(WHITE, 0, -3, 0, 8, 5, 8); k.solid(0, 0, 0, 4, 4, -4, 2); k.box(WHITE, 0, 2, 0, 6, 1.4, 6); k.add(SPH, WHITE, 0, 5, 0, 2.7, 3, 2.7); k.add(CONE, GOLD, 0, 10, 0, .9, 5, .9); const F = ['#3c6fa0', '#efe8d8', '#a5402f', '#5a8a5a', '#d2a53a']; for (let q = 0; q < 5; q++) { const a = q * 1.2566 + .3; for (let i = 0; i < 26; i++) { const t = i / 26, r = 1 + t * 24; k.box(F[i % 5], Math.sin(a) * r, 11 * (1 - t) ** 1.5 + 1.2, Math.cos(a) * r, .1, .7, .75, a); } } for (let i = 0; i < 14; i++) k.add(SPH, STONE, 9 + (i % 4) * .8, .2 + Math.floor(i / 4) * .45, 7 + (i * 7 % 3) * .6, .7 - i * .03, .4, .6); },
  buddha(k) { k.at(0, -8, 0); k.mass(buddhaMesh(), 6); k.solid(0, 8, 0, 12, 6, -4, 31); k.solid(0, -8, 0, 15, 10, -4, 52); k.solid(0, 15, 0, 11, 5, -4, 3.4); k.box('#8d7763', 0, -4, 8, 34, 4.2, 30); k.solid(0, 8, 0, 17, 15, -6, .2);
    /* 붉은 사암 벼랑을 파고 앉았다 */
    const red = ['#a98672', '#8c6d5d', '#5d534a', '#6b7a4a'], h = (t) => 80 - 5 * Math.sin(t * 9) - (Math.abs(t - .5) > .42 ? 14 : 0); k.mass(crag([[-96, 6], [-60, 14], [-27, 17], [-23, -2], [-17, -21], [17, -21], [23, -2], [27, 17], [60, 14], [96, 6]], h, { seed: 4, cols: red, amp: 4, deep: 30, step: 2 })); k.solid(0, -34, 0, 30, 12, -4, 80); for (const s of [-1, 1]) k.solid(s * 60, -6, 0, 32, 17, -4, 74);
    /* 벼랑에 새긴 잔도 */
    for (let i = 0; i < 54; i++) { const y = 2 + i * 1.32, x = 31 + Math.abs(((i / 13) % 2) - 1) * 17; k.box('#a08a72', x, y, 19.6, 1.9, .4, 3); k.box(WOOD, x, y + .4, 21, .14, 1.1, .14); } k.up(); },
  hang(k) { k.mass(crag([[-62, -26], [-40, -12], [-12, -8.6], [14, -8.4], [40, -12], [62, -26]], (t) => 78 - 60 * Math.abs(t - .5) ** 2 + 5 * Math.sin(t * 13), { seed: 9, cols: ['#a59a87', '#857b6c', '#5a544c', '#7a8055'], amp: 3.4, deep: 26 })); k.solid(0, -16, 0, 40, 8, -8, 54); for (let i = 0; i < 6; i++) { const x = -26 + i * 10.4, y = 14 + [0, 3, 6, 4, 8, 5][i]; k.box(WOOD, x, y - .5, -4, 10, .5, 7); k.solid(x, -4, 0, 5.2, 3.5, y - .6, y); for (const s of [-3, 3]) k.add(CYL, WOOD, x + s, y / 2 - 3, -1.4, .16, y + 6, .16); k.at(x, y, -5.4); house(k, 7.4, 4, 3.4, TILE, RED); k.box(LAMP, 0, .8, 2.05, 1.6, 1.7, .1); k.up(); } for (let i = 0; i < 18; i++) { k.box(WOOD, -34 - i * .9, 13 - i * .8, -4, 1, .3, 3); k.solid(-34 - i * .9, -4, 0, .5, 1.5, 12 - i * .8, 13.3 - i * .8); } },
  army(k) { k.box('#c6a77c', 0, -3, 0, 70, 3.2, 46); k.solid(0, 0, 0, 35, 23, -4, .2); for (let r = 0; r < 9; r++) { if (r % 3 === 2) { k.box('#b7976b', 0, 0, r * 4.6 - 19, 66, 1.9, 2); k.solid(0, r * 4.6 - 19, 0, 33, 1, 0, 1.9); continue; } for (let i = 0; i < 26; i++) { const x = i * 2.4 - 30, z = r * 4.6 - 19 + (i % 2) * .5, c = ['#a98866', '#9c7b5c', '#b39270'][(i * 7 + r) % 3]; k.add(CYL, c, x, .85, z, .32, 1.5, .26); k.add(CONE, c, x, 1.2, z, .42, 1.3, .36); k.add(SPH, c, x, 1.98, z, .17, .21, .18); k.box(c, x + .08, 2.12, z, .14, .2, .14); } } for (const s of [-1, 1]) k.box('#d8c6a4', s * 36, -1, 0, 1, 5, 48); },
  tulou(k) { const ring = (r, h, d, n, c) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, w = 2 * r * Math.tan(Math.PI / n) + .3; if (i === 0) { k.box('#3a2f28', 0, h * .55, r, w, h * .45, d); } else { k.box(c, Math.sin(a) * r, -2, Math.cos(a) * r, w, h + 2, d, a); k.solid(Math.sin(a) * r, Math.cos(a) * r, a, w / 2, d / 2, -3, h + 1); } k.at(Math.sin(a) * r, h, Math.cos(a) * r, a); k.add(BOX, TILE, 0, .5, d * .33, w + .4, .4, d * .95, .42); k.add(BOX, TILE, 0, .5, -d * .33, w + .4, .4, d * .95, -.42); if (h > 9 && i) for (const y of [h - 3, h - 6]) k.box(LAMP, 0, y - h, d / 2 + .05, .8, 1, .1); k.up(); } }; ring(31, 12, 6, 28, '#c9a878'); ring(18, 5, 3, 20, '#cbb592'); k.at(0, 0, 0); house(k, 11, 8, 4.4, TILE, WHITE); k.solid(0, 0, 0, 5.5, 4, -3, 6); k.up(); },
  yurt(k) { for (const [x, z, r] of [[0, 0, 4.4], [13, 7, 3.4], [-12, 9, 3.6], [6, -14, 3.2]]) { k.add(CYL, '#eee7d8', x, 1, z, r, 3.4, r); k.add(CONE, '#e2d9c4', x, 3.6, z, r * 1.06, 1.9, r * 1.06); k.add(CYL, '#8a5a3a', x, 2.3, z, r * 1.01, .25, r * 1.01); k.box('#b0342a', x, 0, z + r - .1, 1.3, 2, .3); k.solid(x, z, 0, r * .85, r * .85, -2, 3.8); } for (let i = 0; i < 3; i++) k.add(CYL, WOOD, 22, 2, -4 + i * 3, .09, 6, .09); },
  caves(k) { k.mass(crag([[-74, -16], [-58, -5.6], [0, -5.6], [58, -5.6], [74, -16]], (t) => 34 + 3 * Math.sin(t * 11), { seed: 6, cols: ['#d0ad7a', '#b8925f', '#93754f', '#c9b183'], amp: 1.1, deep: 22 })); k.solid(0, -14, 0, 60, 9, -8, 34); const r = rng(3); for (let y = 0; y < 5; y++) for (let i = 0; i < 20; i++) if (r() < .8) k.box('#3b2d24', -55 + i * 5.6 + r() * 1.5, 1 + y * 6, -4.95, 2 + r(), 2.6 + r(), 1.6); k.at(0, 0, -3); for (let i = 0; i < 7; i++) { const w = 20 - i * 1.6; k.box(RED, 0, i * 4.6, 0, w - 4, 3.8, 5); k.add(roofGeo, TILE, 0, i * 4.6 + 3.4, 0, w * .56, 1.8, 5); } k.solid(0, 0, 0, 8, 2.5, -3, 34); k.up(); },
  wall() {}, pillars() {}, stones() {},
};
export { crag, pillar };
