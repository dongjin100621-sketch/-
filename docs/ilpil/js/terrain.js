/* 땅: 가까울수록 잘게 나뉘는 조각들. 조각 하나가 지도 조각 한 칸(z/x/y)이다 */
import * as THREE from './three.module.min.js';
import { O, C, hAt, fine, FZ, GZ, SEG, toXZ, climate, uLon, vLat, sweep } from './geo.js';
import { vtile, vsweep } from './mvt.js';
import { shared, MIST } from './ink.js';
import { clamp } from './util.js';
const VS = `attribute vec3 aN; attribute vec3 aB; uniform vec4 uM; varying vec3 vP, vN, vB; varying vec2 vM; varying float vD, vH;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vH = position.y; vP = w.xyz; vN = aN; vB = aB; vM = uM.xy + position.xz * uM.z; vD = distance(w.xyz, cameraPosition); vec2 q = w.xz - cameraPosition.xz; w.y -= dot(q, q) / 12742000.; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `precision highp float; uniform sampler2D uMask; uniform float uHas; uniform vec3 uHero, uTer; varying vec3 vP, vN, vB; varying vec2 vM; varying float vD, vH;
${MIST}
float cun(vec3 n, float p) { vec2 a = abs(n.xz); a = pow(a, vec2(3.)); a /= a.x + a.y + 1e-4; vec2 g = vP.xz + uOff; float y = vH; return texture2D(uInk, vec2(g.y, -y) / p).r * a.x + texture2D(uInk, vec2(g.x, -y) / p).r * a.y; }
void main() {
  vec3 n = normalize(vN); float s = 1. - n.y, wet = vB.x, red = vB.z; vec2 g = vP.xz + uOff;
  vec3 m = uHas > .5 ? texture2D(uMask, vM).rgb : vec3(0.);
  float big = texture2D(uInk, g / 1024.).b, mid = texture2D(uInk, g / 128.).b, nea = texture2D(uInk, g / 16.).b, near = 1. - ss(60., 420., vD);
  float T = vB.y - vH * .0065, veg = ss(.12, .6, wet + (big - .5) * .35) * ss(-9., -1., T);
  /* 바탕 물감: 석록, 석청, 황토, 붉은 흙 */
  vec3 flat_ = mix(mix(vec3(.87, .73, .50), vec3(.80, .69, .47), big), mix(vec3(.72, .74, .50), vec3(.60, .69, .47), mid), veg);
  flat_ = mix(flat_, mix(vec3(.72, .70, .60), vec3(.62, .63, .55), big), ss(.3, .75, wet) * ss(2., -5., T) * .9);
  vec3 steep = mix(mix(vec3(.72, .58, .42), vec3(.63, .55, .47), big), mix(vec3(.40, .57, .49), vec3(.33, .52, .57), ss(.3, .75, big + s * .4)), veg);
  vec3 c = mix(flat_, steep, ss(.04, .3, s));
  float band = fract(vH / 23. + big * 1.3); vec3 rd = mix(vec3(.72, .37, .25), mix(vec3(.90, .70, .45), vec3(.80, .50, .33), step(.62, band)), step(.3, band));
  c = mix(c, rd, ss(.45, .85, red) * ss(.03, .2, s) * (1. - veg * .7)); c = mix(c, vec3(.70, .47, .34), red * .35 * (1. - s));
  c *= .93 + .16 * mix(big, nea, near);
  /* 숲은 태점으로, 논밭은 줄로 */
  float dp = exp2(floor(log2(clamp(vD * .22, 6., 8192.)))), dab = texture2D(uInk, g / dp).g; float wood = ss(.55, .9, m.g) * ss(-9., -3., T);
  c = mix(c, mix(vec3(.34, .47, .34), vec3(.20, .33, .29), dab), wood * (.55 + .3 * dab) * ss(20., 160., vD + 40.));
  float scrub = veg * (1. - wood) * ss(.62, .8, dab * .6 + big * .5) * (1. - m.r); c = mix(c, vec3(.35, .46, .33), scrub * .5);
  float farm = ss(.3, .4, m.b) * (1. - ss(.5, .6, m.b)); if (farm > .01) for (int i = 0; i < 4; i++) { float q = texture2D(uMask, vM + vec2(i < 2 ? -.004 : .004, i == 0 || i == 2 ? -.004 : .004)).b; farm *= ss(.3, .4, q) * (1. - ss(.5, .6, q)); } // 길의 가장자리를 논밭으로 잘못 칠하지 않도록 if (farm > .01) { float st = 2.4, l = abs(fract(vH / st) - .5) * 2., ter = ss(.03, .1, s) , aa = ss(260., 40., vD); vec2 f = abs(fract(g / vec2(34., 22.) + floor(g.yx / 90.) * .37) - .5) * 2.; float grid = ss(.93, .99, max(f.x, f.y)) * aa; vec3 crop = mix(vec3(.80, .79, .52), vec3(.63, .73, .45), step(.5, fract(sin(dot(floor(g / 90.), vec2(12.9, 78.2))) * 437.))); crop = mix(crop, mix(vec3(.73, .81, .76), crop, .45), wet * step(.8, wet)); c = mix(c, crop, farm * .75); c = mix(c, vec3(.33, .36, .26), farm * (ter * ss(.72, .95, l) * ss(1500., 200., vD) + (1. - ter) * grid) * .6); }
  /* 계단논 고장: 같은 높이를 따라 논둑의 먹선과 물 댄 논을 층층이 */
  float tr = uTer.z > 0. ? ss(uTer.z, uTer.z * .75, length(vP.xz - uTer.xy)) * ss(.02, .06, s) * (1. - ss(.42, .6, s)) * ss(.38, .5, big * .5 + mid * .3 + .22) * (1. - m.r) : 0.;
  if (tr > .01) { float st = mix(9., 3., ss(900., 250., vD)), y = vH / st + (mid - .5) * .8, id = floor(y), l = fract(y), wtr = step(.35, fract(sin(id * 12.99 + floor(big * 9.)) * 437.5)); vec3 pd = mix(vec3(.58, .72, .42), vec3(.80, .88, .86), wtr * (.6 + .4 * ss(.9, .2, l))); c = mix(c, pd, tr * .9); c = mix(c, vec3(.24, .32, .22), tr * ss(.72, .95, l) * .8 * ss(5000., 900., vD)); }
  float snow = ss(1.5, -1.5, T + 10.5 + (1. - wet) * 4. + s * 9. + (mid - .5) * 5.); c = mix(c, vec3(.97, .965, .95), snow);
  /* 붓질: 화면에서 늘 비슷한 크기로 보이게 거리마다 결의 크기를 바꾼다 */
  float lv = log2(clamp(vD * .5, 8., 16384.)), k = floor(lv), ln = mix(cun(n, exp2(k)), cun(n, exp2(k + 1.)), lv - k); float rock = ss(.07, .42, s) * (1. - snow * .55);
  float lit = clamp(dot(n, uSun) * .62 + .42, 0., 1.); lit = mix(lit, ss(.28, .62, lit), .55);
  c = mix(c, vec3(.13, .14, .16), ln * rock * (.72 - lit * .34));
  c = mix(c * vec3(.55, .60, .68), c * 1.05, lit);
  float rd2 = ss(.72, .92, m.b); c = mix(c, vec3(.90, .83, .68) * (.94 + .1 * nea), rd2 * .85 * ss(6000., 1500., vD));
  /* 물: 흰 종이에 옅은 쪽물, 가는 물결, 물가의 먹선 */
  float bk = mix(.08, .02, near); float w = ss(.5 - bk, .5 + bk, m.r + (nea - .5) * .12 * near); if (m.r > .02) {
    float dist2 = max(vD, 8.), wp = exp2(floor(log2(clamp(dist2 * .16, 3., 2048.)))); vec2 q = g / wp; float wl = sin((q.y + texture2D(uInk, q * .06 + uTime * .003).b * 5. + uTime * .05) * 6.283) ; wl = ss(.93, 1., wl) * ss(.42, .6, texture2D(uInk, q * vec2(.05, .3) + vec2(uTime * .004, 0.)).b);
    vec3 v = normalize(cameraPosition - vP); float fr = pow(1. - clamp(v.y, 0., 1.), 3.); vec3 wc = mix(vec3(.40, .66, .69), uPaper * 1.0, .10 + fr * .62); wc = mix(wc, vec3(.23, .34, .40), wl * .42); wc = mix(wc, vec3(.93, .95, .96), ss(-6., -14., T) * .8);
    w *= 1. - rd2; c = mix(c, wc, w); c = mix(c, vec3(.16, .18, .20), (1. - rd2) * ss(mix(.12, .38, near), .5, m.r) * (1. - ss(.5, mix(.8, .56, near), m.r)) * .5 * ss(3000., 300., vD)); }
  c *= uAmb + uSunC * mix(.35 + .65 * lit, .9, w);
  float sh = ss(.7, .1, length(vP.xz - uHero.xz)) * ss(9., 0., abs(vP.y - uHero.y)) * .45; c *= 1. - sh;
  gl_FragColor = vec4(mist(c, vP, vD), mix(1., .25, max(w, ss(6000., 30000., vD) * .5)));
}`;
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
const geoIx = new Map();
function index(n) { let a = geoIx.get(n); if (a) return a; const w = n + 1, ix = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * w + i; ix.push(p, p + w + 1, p + 1, p, p + w, p + w + 1); }
  const b = w * w, side = (f, base, flip) => { for (let i = 0; i < n; i++) { const p = f(i), q = f(i + 1), r = base + i, s = base + i + 1; flip ? ix.push(p, q, r, q, s, r) : ix.push(p, r, q, q, r, s); } };
  side((i) => i, b, true); side((i) => n * w + i, b + w, false); side((i) => i * w, b + 2 * w, false); side((i) => i * w + n, b + 3 * w, true); a = new THREE.BufferAttribute(new Uint16Array(ix), 1); geoIx.set(n, a); return a; }
const vz = (z) => (z >= 14 ? 14 : z >= 12 ? 12 : z >= 10 ? 10 : 8);

export class Terrain {
  constructor(scene, q) { this.g = new THREE.Group(); scene.add(this.g); this.n = q === 'low' ? 32 : SEG; this.K = q === 'high' ? 1.7 : q === 'low' ? 1.1 : 1.4; this.far = q === 'low' ? 60000 : 110000; this.m = new Map(); this.t = 0; this.minH = 0; this.todo = []; }
  key(z, x, y) { return z + '/' + x + '/' + y; }
  build(z, x, y) {
    const n = this.n, w = n + 1, s = 1 / 2 ** z, u0 = x * s, v0 = y * s, dz = Math.min(FZ, Math.max(0, z - 2)), f = z >= 15 ? fine : (u, v) => hAt(dz, u, v), H = new Float32Array((w + 2) * (w + 2)); let bad = false, lo = 1e9, hi = -1e9;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (Number.isNaN(f(u0 + s * a, v0 + s * b))) bad = true; if (bad) return null;
    for (let j = 0; j < w + 2; j++) for (let i = 0; i < w + 2; i++) { const h = f(u0 + (i - 1) / n * s, v0 + (j - 1) / n * s); if (h !== h) bad = true; H[j * (w + 2) + i] = h; } if (bad) return null;
    const P = new Float32Array((w * w + 4 * w) * 3), Nn = new Float32Array(P.length), B = new Float32Array(P.length), step = O.S * s / n, sk = Math.max(6, O.S * s * .05);
    const cl = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => climate(vLat(v0 + s * b), uLon(u0 + s * a)));
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 3, q = (j + 1) * (w + 2) + i + 1, h = H[q], nx = (H[q - 1] - H[q + 1]) / (2 * step), nz = (H[q - w - 2] - H[q + w + 2]) / (2 * step), l = 1 / Math.hypot(nx, 1, nz), a = i / n, b = j / n; P[o] = a; P[o + 1] = h; P[o + 2] = b; Nn[o] = nx * l; Nn[o + 1] = l; Nn[o + 2] = nz * l; if (h < lo) lo = h; if (h > hi) hi = h;
      for (let k = 0; k < 3; k++) B[o + k] = (cl[0][k] * (1 - a) + cl[1][k] * a) * (1 - b) + (cl[2][k] * (1 - a) + cl[3][k] * a) * b;
    }
    let o = w * w * 3; for (const f2 of [(i) => i, (i) => n * w + i, (i) => i * w, (i) => i * w + n]) for (let i = 0; i < w; i++) { const p = f2(i) * 3; for (let k = 0; k < 3; k++) { P[o + k] = P[p + k]; Nn[o + k] = Nn[p + k]; B[o + k] = B[p + k]; } P[o + 1] -= sk; o += 3; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('aN', new THREE.BufferAttribute(Nn, 3)); G.setAttribute('aB', new THREE.BufferAttribute(B, 3)); G.setIndex(index(n)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, (lo + hi) / 2, .5), 1);
    const mz = vz(z), d = z - mz, k = 1 / 2 ** d, mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: shared({ uMask: { value: blank }, uHas: { value: 0 }, uM: { value: new THREE.Vector4((x % 2 ** d) * k, (y % 2 ** d) * k, k, 0) } }) });
    const me = new THREE.Mesh(G, mat); me.frustumCulled = false; me.visible = false; this.g.add(me); return { me, z, x, y, lo: lo - sk, hi, mv: [mz, x >> d, y >> d], tex: false, seen: this.t };
  }
  place(c) { const s = 1 / 2 ** c.z, [x, z] = toXZ(c.x * s, c.y * s), l = O.S * s; c.me.position.set(x, 0, z); c.me.scale.set(l, 1, l); c.bx = x; c.bz = z; c.l = l; }
  rebase() { for (const c of this.m.values()) if (c?.me) this.place(c); }
  mask(c) { if (c.tex) return; const t = vtile(...c.mv, O.S); if (!t) return; if (!t.tex) { t.tex = new THREE.CanvasTexture(t.cv); t.tex.flipY = false; t.tex.colorSpace = THREE.NoColorSpace; t.tex.anisotropy = 4; } c.me.material.uniforms.uMask.value = t.tex; c.me.material.uniforms.uHas.value = 1; c.tex = true; }
  /* 볼 조각을 고른다. 네 아이가 모두 준비돼야 나뉜다 */
  update(p, budget = 5) {
    this.t++; const want = [], show = new Set(), D = (z, x, y) => { const s = 1 / 2 ** z, [a, b] = toXZ(x * s, y * s), l = O.S * s, dx = Math.max(a - p.x, 0, p.x - a - l), dz = Math.max(b - p.z, 0, p.z - b - l), c = this.m.get(this.key(z, x, y)), dy = c ? Math.max(0, p.y - c.hi) : 0; return Math.hypot(dx, dz, dy); };
    const have = (z, x, y, d) => { const k = this.key(z, x, y), c = this.m.get(k); if (c) { c.seen = this.t; return c; } want.push([d - z * 1e-3 + (z < 11 ? -1e5 + z * 1e3 : 0), z, x, y]); return null; };
    const visit = (z, x, y) => { const d = D(z, x, y), l = O.S / 2 ** z, c = have(z, x, y, d); if (z < GZ && d < l * this.K) { let all = true; const ch = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => [z + 1, x * 2 + a, y * 2 + b]); for (const q of ch) if (!have(...q, D(...q))) all = false; if (all) { ch.forEach((q) => visit(...q)); return; } } if (c) show.add(c); };
    const r = 8, l = O.S / 2 ** r, X = O.u * 2 ** r + p.x / l, Y = O.v * 2 ** r + p.z / l, m = Math.ceil(this.far / l); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const x = Math.floor(X) + i, y = Math.floor(Y) + j; if (D(r, x, y) < this.far) visit(r, x, y); }
    want.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); let miss = 0; for (const [, z, x, y] of want) { const c = this.build(z, x, y); if (c) { this.place(c); this.m.set(this.key(z, x, y), c); } else if (++miss > 60) break; if (performance.now() - t0 > budget) break; }
    for (const [k, c] of this.m) { c.me.visible = show.has(c); if (c.me.visible) this.mask(c); else if (c.seen < this.t - 40) { this.g.remove(c.me); c.me.geometry.dispose(); c.me.material.dispose(); this.m.delete(k); } }
    this.want = want.length; this.shown = show; if (this.t % 20 === 0) { sweep(); vsweep(); }
  }
  cull(cam) { const f = this.f || (this.f = new THREE.Frustum()), M = this.M || (this.M = new THREE.Matrix4()), b = this.b || (this.b = new THREE.Box3()); f.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let n = 0; for (const c of this.shown || []) { const dd = c.l > 9000 ? 900 : 0; b.min.set(c.bx, c.lo - dd, c.bz); b.max.set(c.bx + c.l, c.hi, c.bz + c.l); c.me.visible = f.intersectsBox(b); if (c.me.visible) n++; } this.drawn = n; }
  clear() { for (const c of this.m.values()) { this.g.remove(c.me); c.me.geometry.dispose(); c.me.material.dispose(); } this.m.clear(); }
}
