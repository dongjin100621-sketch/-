/* 1인칭의 손: 붓대를 감아쥔 다섯 손가락, 흰 속소매와 완갑, 주름 잡힌 넓은 도포 소매.
   좁은 화각(40도)으로 따로 비춰 가장자리에서 찌그러지지 않고, 깊이는 눈앞으로 눌러 벽에 파묻히지 않는다. 먹선은 뒤집은 겉껍질로 그린다 */
import * as THREE from './three.module.min.js';
import { U, shared, MIST, SHADE } from './ink.js';
import { lerp, clamp, damp, smooth, angDiff } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), FOV = Math.tan(20 * Math.PI / 180);
const VS = `attribute vec3 color; varying vec3 vC, vN; varying vec2 vU; varying float vS; uniform vec3 uF; uniform float uLine; ${MIST}
${SHADE}
void main() { vC = color; vec3 n = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.); if (uLine > 0.) v.xyz += n * uLine * (-v.z / .55); vN = normalize((vec4(n, 0.) * viewMatrix).xyz); vU = position.xy * 9. + position.z * 5.; vS = shade(cameraPosition + vec3(0., -.2, 0.), vec3(0., 1., 0.));
float w = max(-v.z, .02), z = 3.05 / 2.95 - .3 / (2.95 * w); gl_Position = vec4(v.x / uF.x, v.y / uF.y, (-1. + (z + 1.) * .30) * w, w); }`;
const FS = `precision highp float; varying vec3 vC, vN; varying vec2 vU; varying float vS; uniform float uLine; ${MIST}
void main() { if (uLine > 0.) { gl_FragColor = vec4(vC * vec3(.16, .15, .19) * (uAmb + uSunC * .5), 0.); return; }
vec3 n = normalize(vN); float q = dot(n, uSun) * .62 + n.y * .46, l = ss(.10, .17, q) * mix(.35, 1., vS), t = texture2D(uInk, vU * .35).b - .485, skin = ss(.10, .22, vC.r - vC.b) * step(.6, vC.r);
/* 두 단 그늘: 볕 드는 위쪽은 환하고 아래쪽은 푸르게(살은 붉게) 가라앉는다 */
vec3 c = vC * (1. + t * .35 * (1. - skin)), sh = c * mix(vec3(.60, .64, .80), vec3(.88, .72, .72), skin); c = mix(sh, c * vec3(1.08, 1.05, .98), l); c = mix(c, c * 1.10 + .02, ss(.62, .70, q) * l);
gl_FragColor = vec4(c * (uAmb + uSunC * (.45 + .55 * l)), 0.); }`;
/* 여러 고리를 이은 겉면. 고리마다 가운데 c, 두 축 a, b(반너비), 네모진 정도 k, 주름 f(각도) */
class Skin {
  constructor() { this.P = []; this.C = []; this.I = []; this.c = new THREE.Color(); }
  pt(p) { this.P.push(p.x, p.y, p.z); this.C.push(this.c.r, this.c.g, this.c.b); return this.P.length / 3 - 1; }
  loft(col, R, m = 14, cap = 3) { this.c.set(col); let last = null; const ring = (r) => { const o = []; for (let j = 0; j < m; j++) { const t = j / m * 6.28318, e = 2 / (r.k || 2), x = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** e, y = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** e, f = r.f ? r.f(t) : 1, c0 = this.c.clone(); if (r.f) this.c.multiplyScalar(clamp(1 + (f - 1) * 2.6, .72, 1.05)); o.push(this.pt(r.c.clone().addScaledVector(r.a, x * f).addScaledVector(r.b, y * f))); this.c.copy(c0); } return o; };
    for (const r of R) { if (r.col) this.c.set(r.col); const o = ring(r); if (last) for (let j = 0; j < m; j++) { const q = (j + 1) % m; this.I.push(last[j], last[q], o[j], last[q], o[q], o[j]); } else if (cap & 1) { const z = this.pt(r.c); for (let j = 0; j < m; j++) this.I.push(z, o[(j + 1) % m], o[j]); } last = o; } if (cap & 2) { const z = this.pt(R.at(-1).c); for (let j = 0; j < m; j++) this.I.push(z, last[j], last[(j + 1) % m]); } return this; }
  /* 마디가 있는 손가락과 붓대: 점과 굵기를 부드럽게 잇고 두 끝을 둥글린다 */
  tube(col, P, W, m = 10, n = 5, flat = 1, up = V(0, 1, 0)) { const cu = new THREE.CatmullRomCurve3(P, false, 'centripetal'), N = (P.length - 1) * n, R = [], at = (s) => { const i = Math.min(P.length - 2, Math.floor(s)), f = s - i; return lerp(W[i], W[i + 1], f) * (1 - .10 * Math.sin(f * Math.PI)); }; const put = (p, d, r) => { const x = up.clone().cross(d).normalize(), y = d.clone().cross(x); R.push({ c: p, a: x.multiplyScalar(r * flat), b: y.multiplyScalar(r) }); };
    for (let i = 0; i <= N; i++) { const s = i / N, p = cu.getPoint(s), d = cu.getTangent(s), r = at(s * (P.length - 1)); if (!i) for (const a of [.12, .5, .85]) put(p.clone().addScaledVector(d, -r * Math.cos(a * 1.5708)), d, r * Math.sin(a * 1.5708)); put(p, d, r); if (i === N) for (const a of [.85, .5, .12]) put(p.clone().addScaledVector(d, r * Math.cos(a * 1.5708)), d, r * Math.sin(a * 1.5708)); } return this.loft(col, R, m); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setIndex(this.I); g.computeVertexNormals(); return g; }
}
const SKIN = '#ecc39d', NAIL = '#f6d9c0', TIP = .212;
/* 손의 좌표: 붓대가 y축(위가 붓끝), 손바닥은 +x 쪽, 팔은 +z 쪽 */
function hand() {
  const s = new Skin(), X = V(1, 0, 0), pol = (r, d, y) => { const a = d * Math.PI / 180; return V(r * Math.cos(a), y, -r * Math.sin(a)); };
  /* 손목에서 손등까지 한 덩어리로. 손목은 소매 안 깊숙이 들어간다 */
  const arm = V(.10, -.60, .79).normalize(), side = V(1, 0, -.12).normalize(), w0 = V(.020, -.020, .074), R = []; for (let i = 0; i <= 4; i++) { const p = w0.clone().addScaledVector(arm, .13 * (1 - i / 4)), b = side.clone().cross(arm).normalize(); R.push({ c: p, a: side.clone().multiplyScalar(lerp(.024, .0165, i / 4)), b: b.multiplyScalar(lerp(.029, .0235, i / 4)), k: 2.2 }); }
  for (const [x, y, z, h, w, k] of [[.021, -.011, .056, .0275, .0165, 2.3], [.024, -.006, .034, .0345, .0165, 2.5], [.027, -.003, .010, .0385, .0150, 2.7], [.028, -.002, -.010, .0385, .0125, 2.6], [.027, -.002, -.022, .0340, .0070, 2.4]]) R.push({ c: V(x, y, z), a: X.clone().multiplyScalar(w), b: V(0, -h, 0), k }); s.loft(SKIN, R, 18);
  /* 검지와 중지는 붓대를 바짝 감고, 약지와 새끼는 손바닥 쪽으로 더 말린다 */
  for (const [y, k, dr, c] of [[.0265, 1, .004, 0], [.0070, 1.05, 0, 4], [-.0125, 1, -.003, 14], [-.0305, .86, -.005, 22]]) s.tube(SKIN, [pol(.0315, 18, y), pol(.0385 * k, 58, y + dr * .4), pol(.0345 * k, 112 + c * .5, y + dr), pol(.0245, 172 + c, y + dr * .6 - .001), pol(.0200, 224 + c, y - .003)], [.0098, .0112 * k, .0102 * k, .0090 * k, .0078 * k], 11, 5);
  /* 엄지: 밑동의 두툼한 살에서 붓대 앞을 가로질러 검지 위를 누른다 */
  s.tube(SKIN, [V(.022, -.008, .052), V(.010, .010, .043), V(-.006, .026, .031), V(-.0195, .038, .012), V(-.0205, .0455, -.007)], [.0155, .0150, .0118, .0112, .0088], 12, 5); s.tube(NAIL, [V(-.0282, .0435, .0035), V(-.0288, .0470, -.0075)], [.0052, .0046], 8, 3, .45, V(0, 0, 1));
  /* 흰 속소매 두 겹 */
  const along = (d) => w0.clone().addScaledVector(arm, d), A = side, B = arm.clone().cross(side).normalize(), band = (col, L, m = 20, cap = 0) => s.loft(col, L.map(([d, a, b, f, dy = 0, cc]) => ({ c: along(d).add(V(0, dy, 0)), a: A.clone().multiplyScalar(a), b: B.clone().multiplyScalar(b), k: 2.1, f, col: cc })), m, cap), pl = (n, k, o) => (t) => 1 + k * Math.sin(t * n + o);
  band('#f4efe4', [[.018, .0215, .0285], [.012, .0245, .0315, pl(5, .03, 0)], [.017, .0265, .0335, pl(5, .03, 0)], [.050, .0275, .0345]]);
  /* 완갑: 검푸른 천에 놋쇠 테와 가죽 끈 */
  band('#2b3547', [[.034, .0265, .0335], [.030, .0290, .0360], [.034, .0305, .0378], [.078, .0325, .0405], [.110, .0340, .0420]], 22); for (const d of [.034, .074]) band('#c39a52', [[d, .0300, .0372], [d + .001, .0322, .0398], [d + .006, .0326, .0402], [d + .007, .0305, .0378]], 22);
  for (let i = 0; i < 3; i++) { const d = .046 + i * .0095, L = []; for (let j = 0; j <= 14; j++) { const t = j / 14 * 6.2832, e = d + .006 * Math.sin(t * 1); L.push(along(e).addScaledVector(A, Math.cos(t) * (.0318 + i * .0008)).addScaledVector(B, Math.sin(t) * (.0394 + i * .001))); } s.tube('#7b4b30', L, L.map(() => .0021), 5, 1); }
  /* 도포 소매: 아래로 늘어진 넓은 통, 굵은 주름 셋, 짙은 끝단과 안감 */
  const fold = (o, k) => (t) => 1 + k * (.55 * (1 - 2 * Math.abs(Math.sin(t * 1.5 + o)) ** .7) * -1 + .45 * Math.sin(t * 7 - o * 1.7)) , ROBE = '#dcd8cd', HEM = '#34435a';
  band('#8d93a0', [[.140, .030, .038], [.094, .052, .074, fold(.4, .07), -.022], [.0795, .0600, .0880, fold(.4, .09), -.031, '#6f7788']], 34);
  band(HEM, [[.0795, .0600, .0880, fold(.4, .09), -.031], [.0775, .0625, .0905, fold(.4, .09), -.0315], [.0800, .0640, .0920, fold(.4, .09), -.0315], [.0970, .0645, .0925, fold(.5, .10), -.0310]], 34);
  const RB = [[.0965, .0640, .0918, fold(.5, .10), -.0310], [.0985, .0655, .0932, fold(.5, .10), -.0310], [.112, .0650, .0925, fold(.62, .15), -.030], [.128, .0645, .0905, fold(.85, .17), -.028], [.146, .0665, .0890, fold(1.1, .15), -.026], [.166, .0645, .0870, fold(1.4, .17), -.023], [.200, .0680, .0850, fold(1.9, .13), -.020], [.25, .070, .083, fold(2.2, .08), -.014], [.34, .076, .086, fold(2.8, .06), -.008], [.46, .082, .092, () => 1, 0]]; band(ROBE, RB, 42);
  /* 주름 골을 붓으로 그은 선: 끝단에서 팔꿈치 쪽으로 가늘어지며 휜다 */
  const surf = (d, t) => { let i = 0; while (i < RB.length - 2 && d > RB[i + 1][0]) i++; const p = RB[i], q = RB[i + 1], f = (d - p[0]) / (q[0] - p[0]), k = lerp(p[3](t), q[3](t), f); return along(d).add(V(0, lerp(p[4], q[4], f), 0)).addScaledVector(A, Math.cos(t) * lerp(p[1], q[1], f) * k).addScaledVector(B, Math.sin(t) * lerp(p[2], q[2], f) * k); };
  for (let i = 0; i < 11; i++) { const t0 = i * .571 + .2, d0 = [.100, .118, .108][i % 3], l = [.085, .055, .11][i % 3], w = [-.30, .26, -.16][i % 3], L = [], W = []; for (let j = 0; j <= 7; j++) { const u = j / 7; L.push(surf(d0 + l * u, t0 + w * u * u)); W.push(.0004 + .0019 * Math.sin(Math.min(1, u * 1.15 + .12) * 3.1416) * (1 - u * .5)); } s.tube('#9a99a6', L, W, 6, 2); }
  return s.geo();
}
function pen() {
  const s = new Skin(), T = (col, a, b, r0, r1, m = 12) => s.loft(col, [0, 1].map((i) => ({ c: V(0, i ? b : a, 0), a: V(0, 0, i ? r1 : r0), b: V(i ? r1 : r0, 0, 0) })), m), lathe = (col, L) => s.loft(col, L.map(([y, r, cc]) => ({ c: V(0, y, 0), a: V(0, 0, r), b: V(r, 0, 0), col: cc })), 14);
  lathe('#8a5a34', [[-.128, .0060], [-.127, .0078], [-.078, .0082], [-.076, .0094], [-.073, .0094], [-.071, .0083], [.052, .0086], [.054, .0098], [.057, .0098], [.059, .0087], [.110, .0090]]); lathe('#c79a54', [[.108, .0100], [.110, .0116], [.126, .0122], [.128, .0108]]); lathe('#23232a', [[-.140, .0030], [-.138, .0052], [-.127, .0070]]);
  lathe('#f1ead9', [[.126, .0098], [.138, .0126], [.152, .0132], [.166, .0112], [.170, .0104, '#4a4850'], [.174, .0096, '#1a1a20'], [.190, .0056], [.203, .0022], [TIP, .0004]]);
  /* 붓꼬리의 붉은 매듭과 술 */
  s.tube('#b0342a', [V(0, -.139, 0), V(.004, -.150, .002), V(0, -.160, .003)], [.0016, .0016, .0016], 6, 3); s.tube('#c23c30', [V(0, -.160, .003), V(0, -.168, .003)], [.0045, .0045], 8, 2); s.loft('#b0342a', [[-.170, .0046], [-.190, .0058], [-.214, .0074]].map(([y, r]) => ({ c: V(.0005, y, .003), a: V(0, 0, r), b: V(r, 0, 0), f: (t) => 1 + .14 * Math.sin(t * 6) })), 18); void T; return s.geo();
}
export class Hand {
  constructor(scene) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); const h = this.h = new THREE.Group(); h.scale.setScalar(.90); this.g.add(h); this.uF = { value: new THREE.Vector3(1, 1, 1) }; const M = (l, side) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side, uniforms: shared({ uF: this.uF, uLine: { value: l } }) }), a = M(0, THREE.DoubleSide), b = M(.00135, THREE.BackSide); for (const g of [hand(), pen()]) for (const m of [a, b]) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; h.add(o); }
    /* 쉬는 자세: 붓은 왼쪽 앞으로 기울고, 팔은 오른쪽 아래에서 들어온다 */
    const pose = (y, z) => { const Y = V(...y).normalize(), Z = V(...z); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z)); };
    this.q0 = pose([-.36, .90, -.24], [.34, -.10, .93]); this.q1 = pose([-.42, .74, -.52], [.34, -.05, .93]); this.q = this.q0.clone(); this.p = V(.2, -.2, -.55); this.sw = { x: 0, y: 0, vx: 0, vy: 0 }; this.fl = { a: 0, v: 0 }; this.dip = 0; this.dv = 0; this.t = 0; this.v = V(0, 0, 0); this.e = new THREE.Euler(); this.k = new THREE.Quaternion(); this.dr = 0;
  }
  /* 획을 마치거나 그림을 담을 때 손목을 튕긴다 */
  flick(k = 1) { this.fl.v += 9 * k; }
  /* at = 긋고 있는 붓끝의 자리(-1~1) */
  update(cam, on, dt, p, at) {
    this.g.visible = on && !p.snap && p.state !== 'climb'; if (dt > .2) dt = .2; const yaw = Math.atan2(-cam.matrixWorld.elements[8], -cam.matrixWorld.elements[10]), pit = Math.asin(clamp(cam.matrixWorld.elements[9], -1, 1)); if (this.yw === undefined) { this.yw = yaw; this.pt = pit; } const dy = clamp(angDiff(this.yw, yaw), -.3, .3), dp = clamp(pit - this.pt, -.3, .3); this.yw = yaw; this.pt = pit; if (!on) return;
    /* 시선보다 조금 늦게 따라오는 용수철 */
    const S = this.sw, F = this.fl; S.x = clamp(S.x + dy * .55, -.16, .16); S.y = clamp(S.y + dp * .55, -.13, .13); for (let r = dt; r > 0; r -= 1 / 120) { const h = Math.min(r, 1 / 120); S.vx += (-120 * S.x - 15 * S.vx) * h; S.vy += (-120 * S.y - 15 * S.vy) * h; S.x += S.vx * h; S.y += S.vy * h; F.v += (-150 * F.a - 13 * F.v) * h; F.a += F.v * h; this.dv += (-170 * this.dip - 17 * this.dv) * h; this.dip += this.dv * h; }
    const ground = !p.air && p.state !== 'cloud' && p.state !== 'glide'; if (this.was === false && ground) this.dv -= .55; this.was = ground; const run = ground ? smooth(.4, 9, p.v) : 0, wk = ground ? smooth(.2, 2, p.v) : 0; this.t += dt * (1 + (p.v > 5 ? .5 : 0)); const ph = this.t * 6.5, br = Math.sin(this.t * 1.7);
    this.dr = damp(this.dr, at ? 1 : 0, at ? 14 : 7, dt); const w = FOV * cam.aspect, z = .60, v = this.v; this.uF.value.set(w, FOV, 1); this.k.copy(this.q0).slerp(this.q1, this.dr); let rx = 0, rz = 0;
    if (at) { const l = this.la || at, vx = clamp((at[0] - l[0]) / Math.max(dt, .008), -4, 4), vy = clamp((at[1] - l[1]) / Math.max(dt, .008), -4, 4); this.wx = damp(this.wx || 0, vx, 12, dt); this.wy = damp(this.wy || 0, vy, 12, dt); this.la = at; } else { this.la = null; this.wx = damp(this.wx || 0, 0, 7, dt); this.wy = damp(this.wy || 0, 0, 7, dt); } rz = -this.wx * .085; rx = this.wy * .07;
    this.e.set(S.y * 1.5 + rx - F.a * .55 + this.dip * .6 + br * .006 + run * .10, S.x * 1.6 + F.a * .35, S.x * .9 + rz + F.a * .5 + Math.sin(ph) * .018 * wk, 'YXZ'); this.q.setFromEuler(this.e).multiply(this.k);
    if (at) { v.set(0, TIP * .90, 0).applyQuaternion(this.q); const d = z + v.z * -1; v.set(at[0] * w * d - v.x, at[1] * FOV * d - v.y, -z); } else v.set(Math.min(.158, w * z * .46) + Math.sin(ph * .5) * .0055 * wk * (1 + run) + S.x * -.10, -.098 - Math.abs(Math.sin(ph * .5)) * .0075 * wk * (1 + run) + br * .0016 + S.y * -.08 + this.dip - run * .012, -z);
    this.p.lerp(v, 1 - Math.exp(-(at ? 30 : 13) * dt)); this.h.position.copy(this.p); this.h.quaternion.copy(this.q); this.g.position.copy(cam.position); this.g.quaternion.copy(cam.quaternion);
  }
}
