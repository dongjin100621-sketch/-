/* 하늘과 빛, 그리고 마지막에 화면 전체를 비단 위의 그림으로 바꾸는 단계 */
import * as THREE from './three.module.min.js';
import { U, shared, MIST } from './ink.js';
import { lerp, smooth, damp } from './util.js';
const C = (h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);
/* 시각마다의 물감: [시, 종이(안개), 하늘 위, 먼 산, 햇빛, 그늘빛] */
const DAY = [[0, '#3b4657', '#1d2633', '#33404f', '#3c4a63', '#414c61'], [4.6, '#4c5566', '#273243', '#3d4a5c', '#3f4a5e', '#475264'], [6, '#f0d3bd', '#a9b8c2', '#8d98a6', '#c08a68', '#7d7c86'], [7.6, '#f3e8d3', '#c0cfce', '#8fa5ab', '#8c7a5e', '#8c9296'], [12, '#f1ead9', '#b9ccca', '#8ba4a8', '#7b755f', '#93989a'], [16.4, '#f3e6cb', '#bccac4', '#90a3a3', '#8d7651', '#8d9091'], [18.3, '#efbf95', '#9fa9ad', '#9a8a8c', '#c9794a', '#7c7680'], [19.6, '#6f6a78', '#3b475a', '#4c5364', '#4d4b5c', '#545768'], [24, '#3b4657', '#1d2633', '#33404f', '#3c4a63', '#414c61']].map((r) => [r[0], ...r.slice(1).map(C)]);
const VQ = `varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const POST = `precision highp float; varying vec2 vU; uniform sampler2D tC, tD, uInk; uniform vec2 uPx; uniform float uNear, uFar, uDraw, uTime, uLine, uWash, uAsp;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float W(vec2 u) { float z = texture2D(tD, u).x * 2. - 1.; return (uFar + uNear - z * (uFar - uNear)) / (2. * uNear * uFar); }
void main() { vec2 p = uPx * uLine; vec4 c0 = texture2D(tC, vU); vec3 c = c0.rgb; float w = W(vU), a = W(vU + vec2(p.x, 0.)), b = W(vU - vec2(p.x, 0.)), d = W(vU + vec2(0., p.y)), e = W(vU - vec2(0., p.y));
vec3 cl = texture2D(tC, vU + vec2(p.x, 0.)).rgb, cr = texture2D(tC, vU - vec2(p.x, 0.)).rgb, cu = texture2D(tC, vU + vec2(0., p.y)).rgb, cd = texture2D(tC, vU - vec2(0., p.y)).rgb; vec3 av = (cl + cr + cu + cd) * .25; c = mix(c, av, .28);
float L = max(abs(a + b - 2. * w), abs(d + e - 2. * w)) / max(w, 2e-6); float dist = 1. / max(w, 1e-7); vec2 q = vU * vec2(uAsp, 1.); float n = texture2D(uInk, q * 1.7).b;
float ed = ss(.10, .42, L) * c0.a * (.55 + .8 * n); float lum = dot(c, vec3(.3, .55, .15)); vec3 ink = c * mix(vec3(.18, .19, .22), vec3(.62, .65, .70), ss(1500., 40000., dist)); c = mix(c, ink, clamp(ed, 0., 1.) * .85);
float f = texture2D(uInk, q * 2.3).a, bl = texture2D(uInk, q * .55).b; c *= .955 + .09 * f; c *= .975 + .05 * bl;
/* 비단에 스미듯 물감을 살짝 가라앉힌다 */
lum = dot(c, vec3(.3, .55, .15)); c = mix(vec3(lum), c, 1.08);
if (uDraw > .001) { vec3 pp = vec3(.94, .90, .82) * (.95 + .1 * f); float g = ss(.12, .95, lum); vec3 sk = mix(vec3(.20, .21, .24), pp, g); c = mix(c, mix(sk, c, .32), uDraw * .8); }
vec2 v = vU - .5; float vg = ss(.45, .92, length(v * vec2(1.05, 1.15)) + (n - .5) * .12); c = mix(c, c * .78, vg * .55);
if (uWash > 0.) { float m = texture2D(uInk, q * .5).b * .75 + texture2D(uInk, q * 2.).b * .25; c = mix(c, vec3(.935, .90, .82) * (.955 + .09 * f), ss(m + .12, m - .12, 1. - uWash * 1.25 + .0)); }
gl_FragColor = vec4(c, 1.); }`;
const SKY = `precision highp float; varying vec3 vV; uniform vec3 uTop, uMoonD; ${MIST}
void main() { vec3 d = normalize(vV); float h = max(d.y, 0.); vec3 c = mix(uPaper, uTop, ss(.0, .46, h)); vec2 q = d.xz / (h + .16); float n = texture2D(uInk, q * .06 + uTime * .0006).b * .65 + texture2D(uInk, q * .19 - uTime * .0009).b * .35; float cl = ss(.5, .72, n) * ss(.03, .2, h); c = mix(c, mix(uPaper * 1.03, uTop * .86, ss(.6, .8, n)), cl * .8);
float s = dot(d, uSun); float disc = ss(.99945, .9996, s); vec3 sc = mix(vec3(.80, .26, .17), vec3(.97, .90, .74), ss(.12, .5, uSun.y)); c = mix(c, sc, disc * (1. - uNight) * .92); c += (sc - .3) * pow(max(s, 0.), 60.) * .16 * (1. - uNight);
float m = dot(d, uMoonD); c = mix(c, vec3(.95, .92, .80), ss(.9992, .9994, m) * uNight); c += vec3(.5, .48, .4) * pow(max(m, 0.), 90.) * .25 * uNight; vec2 g = floor(d.xz / (d.y + .35) * 90.); float st = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5); c += step(.996, st) * uNight * ss(.06, .3, h) * .55 * (1. - cl);
gl_FragColor = vec4(c, 1.); }`;
export class View {
  constructor(cv, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); THREE.ColorManagement.enabled = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = true;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(56, 1, .4, 220000); this.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.uTop = { value: new THREE.Color() }; this.uMoon = { value: new THREE.Vector3() }; const sky = this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: shared({ uTop: this.uTop, uMoonD: this.uMoon }), vertexShader: `varying vec3 vV; void main() { vV = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p; }`, fragmentShader: SKY })); sky.frustumCulled = false; sky.renderOrder = -10; this.scene.add(sky);
    this.pu = { tC: { value: this.rt.texture }, tD: { value: this.rt.depthTexture }, uInk: U.uInk, uPx: { value: new THREE.Vector2() }, uNear: { value: .4 }, uFar: { value: 220000 }, uDraw: { value: 0 }, uTime: U.uTime, uLine: { value: 1 }, uWash: { value: 1 }, uAsp: { value: 1 } };
    this.ps = new THREE.Scene(); this.ps.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VQ, fragmentShader: POST, uniforms: this.pu, depthTest: false, depthWrite: false }))); this.pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scale = 1; this.shN = 0; this.size();
  }
  size() { const w = innerWidth, h = innerHeight, m = { low: 1, mid: 1.35, high: 2 }[this.q], p = Math.min(devicePixelRatio || 1, m) * this.scale; this.r.setPixelRatio(p); this.r.setSize(w, h, false); const W = Math.round(w * p), H = Math.round(h * p); this.rt.setSize(W, H); this.pu.uPx.value.set(1 / W, 1 / H); this.pu.uLine.value = Math.max(.75, H / 900); this.pu.uAsp.value = w / h; this.cam.aspect = w / h; this.cam.fov = w < h ? 68 : 56; this.cam.updateProjectionMatrix(); }
  light(hour) {
    let i = 0; while (DAY[i + 1][0] <= hour && i < DAY.length - 2) i++; const a = DAY[i], b = DAY[i + 1], t = smooth(0, 1, (hour - a[0]) / (b[0] - a[0])), L = (o, k) => o.value.copy(a[k]).lerp(b[k], t); L(U.uPaper, 1); L(this.uTop, 2); L(U.uHaze, 3); L(U.uSunC, 4); L(U.uAmb, 5);
    const n = U.uNight.value = Math.max(smooth(19, 20.2, hour), 1 - smooth(4.4, 5.6, hour)), s = (hour - 6) / 12.6 * Math.PI, e = Math.sin(s); if (n < .5) U.uSun.value.set(Math.cos(s) * .85, Math.max(.05, e) * .72, .5).normalize(); else U.uSun.value.set(-.4, .72, .5).normalize(); this.uMoon.value.set(-.52, .34, -.78).normalize();
  }
  /* 해 쪽에서 본 깊이를 두 장 그려 둔다. 땅은 멈춰 있으니 해나 자리가 달라졌을 때만 다시 그린다 */
  shadow(p, land, life, force) {
    if (this.q === 'low') return; const S = this.sh || (this.sh = [[230, 0], [8500, 0]].map(([R], i) => { const t = new THREE.WebGLRenderTarget(2048, 2048, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; const c = new THREE.OrthographicCamera(-R, R, R, -R, 10, R * 7); c.matrixAutoUpdate = true; return { R, t, c, at: new THREE.Vector3(1e9), sun: new THREE.Vector3(), n: -1, i }; })), sun = U.uSun.value, X = this.sx || (this.sx = new THREE.Vector3()), Y = this.sy || (this.sy = new THREE.Vector3());
    for (const s of S) {
      const n = s.i ? land.stamp : land.stamp * 1e4 + life.stamp; if (!force && s.at.distanceTo(p) < s.R * .16 && s.sun.dot(sun) > (s.i ? .99996 : .99985) && s.n === n) continue; if (!force && s.i && this.shN++ % 3) continue;
      s.at.copy(p); s.sun.copy(sun); s.n = n; const c = s.c; c.up.set(0, 1, 0); c.position.copy(p).addScaledVector(sun, s.R * 3.5); c.lookAt(p.x, p.y, p.z); c.updateMatrixWorld(); /* 그림자 지도의 칸에 맞춰 움직여 가장자리가 떨리지 않게 */
      X.setFromMatrixColumn(c.matrixWorld, 0); Y.setFromMatrixColumn(c.matrixWorld, 1); const px = s.R * 2 / 2048, a = c.position.dot(X), b = c.position.dot(Y); c.position.addScaledVector(X, Math.round(a / px) * px - a).addScaledVector(Y, Math.round(b / px) * px - b); c.updateMatrixWorld();
      const back = [], on = (o, m) => { back.push([o, o.material, o.visible]); o.material = m; o.visible = true; }, hide = (o) => { back.push([o, o.material, o.visible]); o.visible = false; };
      for (const m of land.m.values()) { const near = land.shown?.has(m) && Math.abs(m.bx + m.l / 2 - p.x) < s.R * 1.6 + m.l && Math.abs(m.bz + m.l / 2 - p.z) < s.R * 1.6 + m.l; near ? on(m.me, land.dm) : hide(m.me); }
      for (const k of this.scene.children) if (k !== land.g && (s.i || k !== life.g)) hide(k); if (!s.i) life.g.traverse((o) => { if (o.isMesh) o.userData.dm ? on(o, o.userData.dm) : hide(o); });
      this.r.setRenderTarget(s.t); this.r.clear(); this.r.render(this.scene, c); for (const [o, m, v] of back.reverse()) { o.material = m; o.visible = v; }
      const M = (s.i ? U.uM1 : U.uM0).value; M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); (s.i ? U.uS1 : U.uS0).value = s.t.depthTexture; if (!force) break;
    }
    U.uSh.value = 1;
  }
  render() { const r = this.r; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); this.calls = r.info.render.calls; this.tris = r.info.render.triangles; r.setRenderTarget(null); r.render(this.ps, this.pc); }
}
