/* 풀밭: 풀잎 하나하나가 입체다. 풀잎 수백 개를 한 장(4m)으로 묶고, 보이는 장을 거리별로 세 번에 나눠 한꺼번에 그린다.
   도사 둘레의 땅을 위에서 찍어 둔 두 장(빛깔과 자라는 자리, 높이와 기울기)을 읽어 뿌리는 땅과 같은 빛으로 시작하고 벼랑·물·길에는 나지 않는다 */
import * as THREE from './three.module.min.js';
import { U, shared, MIST, SHADE, TURF } from './ink.js';
import { ground } from './geo.js';
import { rng, hash } from './util.js';
const S = 4, LV = [[1, 4], [.40, 2], [.14, 1]]; /* 장의 너비, 거리마다 남기는 몫과 풀잎의 마디 수 */
const VS = `attribute vec3 aI; attribute vec4 aB; attribute vec2 aE; varying vec3 vC; ${MIST}
${SHADE}
${TURF}
uniform sampler2D uGC, uGH; uniform vec4 uGB; uniform float uGR, uD0, uPix; uniform vec3 uHero; uniform vec3 uTr[6];
float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  gl_Position = vec4(2., 2., 2., 1.); vC = vec3(0.); float s = position.x, t = position.y, kind = position.z, rank = aB.z, rnd = aB.w;
  /* 같은 장이 되풀이되어 보이지 않게 여덟 가지로 뒤집어 깐다 */
  vec2 b = aB.xy; float v = aI.z; if (mod(v, 2.) > .5) b.x = ${S}. - b.x; if (mod(floor(v / 2.), 2.) > .5) b.y = ${S}. - b.y; if (v > 3.5) b = b.yx;
  vec2 q = aI.xy + b, uv = vec2(q.x - uGB.x, uGB.y - q.y) / uGB.z + .5; if (min(min(uv.x, uv.y), min(1. - uv.x, 1. - uv.y)) < .004) return;
  vec4 G = texture2D(uGC, uv); vec2 wo = q + uOff; float r2 = h1(floor(mod(wo, 512.) * 16.) + 3.1), farm = clamp(G.a - 1., 0., 1.);
  /* 논밭에서는 이랑을 따라 줄지어 선다. 밭마다 키와 빛깔이 다르다 */
  float crop = 0., fh = 0.; if (farm > .5) { float pe, pt; vec2 id = floor(plot(wo, pe, pt) / vec2(96., 64.)); fh = fract(sin(dot(id, vec2(12.9, 78.2))) * 437.); float a = step(.5, fh) * 1.5708 + pt, ph = (wo.x * cos(a) + wo.y * sin(a)) * 4.6 + texture2D(uInk, wo / 128.).b * 6.; q -= vec2(cos(a), sin(a)) * (mod(ph, 6.2832) - 3.1416) / 4.6 * .38; uv = vec2(q.x - uGB.x, uGB.y - q.y) / uGB.z + .5; crop = 1.; }
  vec4 H = texture2D(uGH, uv); if (H.a < .9) return;
  float d = distance(cameraPosition, vec3(q.x, H.x + uGB.w, q.y)), keep = min(1., pow(uD0 / max(d, .1), 1.5)), edge = ss(uGR, uGR * .60, d);
  float grow = ss(.10, .85, G.a); /* 길가와 맨땅 쪽으로 갈수록 키부터 낮아진다 */
  float live = ss(rank - .02, rank + .10, keep * 1.08) * ss(.05 + r2 * .22, .20 + r2 * .30, G.a) * ss(.48, .66, sqrt(max(0., 1. - H.y * H.y - H.z * H.z))) * edge * ss(.5, 1.4, d);
  if (live < .04 || (kind > .5 && crop > .5)) return;
  vec2 tf = turf(wo); vec3 n = vec3(H.y, sqrt(max(.05, 1. - H.y * H.y - H.z * H.z)), H.z); float m2 = texture2D(uInk, wo / 41. + .3).b, m3 = texture2D(uInk, wo / 9.).b;
  /* 포기: 풀잎을 가까운 포기 쪽으로 모으고, 포기 한가운데에서 바깥으로 휘어 나가게 한다 */
  vec2 cq = wo + (vec2(m2, m3) - .485) * 1.9, ci = floor(cq / .62), cj = vec2(h1(mod(ci, 512.) + 7.7), h1(mod(ci, 512.) + 2.9)), cd = (ci + .22 + cj * .56) * .62 - cq; float cr = h1(mod(ci, 512.) + 5.1), pull = (1. - crop) * mix(.04, .20, tf.x) * (.4 + 1.2 * cr); q += cd * pull; vec2 out_ = -cd / max(length(cd), .04);
  /* 군락: 우거진 데는 무릎 위까지, 성긴 데는 발목 아래로 깔린다. 포기마다도 키가 다르다 */
  float h = mix(mix(.20, .56, tf.x * tf.x * .6 + tf.x * .4) * (.78 + .44 * cr) * (.50 + .85 * rnd) * mix(.30, 1., grow), .36 + .40 * fract(fh * 7.3) + .26 * rnd * r2 + .08 * r2, crop) * mix(.4, 1., live);
  /* 섞여 나는 종류: 포기의 일부는 가늘고 긴 마른 풀, 일부는 납작하게 퍼지는 넓은 잡초 */
  float sp = h1(mod(ci, 512.) + 9.4), old = step(sp, .15) * (1. - crop) * step(rnd, .8), wide = step(.76, sp) * (1. - crop), tiny = step(.15, sp) * step(sp, .50) * (1. - crop); h *= mix(1., 1.22, old) * mix(1., .50, wide) * mix(1., .58, tiny);
  if (kind > .5) { if (m2 < .50 + r2 * .10 && rnd > .16) return; h = h * .85 + .15; }
  float an = rnd * 6.2832 + (m3 - .485) * 9., weed = (1. - grow) * (1. - crop), wd = WK * mix(.0270, .0235, crop) * (.75 + .6 * r2) * (1. + weed * .7) * mix(1.10, 1., tf.x) * mix(1., .55, old) * mix(1., 1.75, wide) / sqrt(max(keep, .10)); vec2 dir = normalize(vec2(cos(an), sin(an)) * .75 + out_ * .45 * (1. - crop) + 1e-4), dc = normalize(cameraPosition.xz - q), sd = normalize(vec2(-dir.y, dir.x) + vec2(dc.y, -dc.x) * .8 * sign(dot(vec2(-dir.y, dir.x), vec2(dc.y, -dc.x)) + 1e-4));
  /* 바람: 들판을 훑고 가는 물결 + 풀잎마다의 떨림 */
  vec2 wn = vec2(.90, .42); float gust = ss(.36, .66, texture2D(uInk, (wo + (cj - .5) * 5.) / 74. - uTime * wn * .052).b) * mix(.50, 1.20, cr), fl = sin(uTime * (2.1 + rnd * 1.7) + rnd * 40. + wo.x * .5) * .5; vec2 bend = dir * (.42 + .62 * r2 + weed * .7 + wide * .8) * (1. - crop * .55) + wn * (.10 + .60 * gust + fl * (.07 + .13 * gust));
  /* 밟고 지나간 자리: 바깥으로 눕고 천천히 일어선다 */
  float base = H.x + uGB.w, flat_ = 0.; for (int i = 0; i < 6; i++) { vec2 e = q - uTr[i].xy; float l = length(e), k = uTr[i].z * ss(1.05, .15, l); bend += e / max(l, .05) * k * 1.5; flat_ = max(flat_, k); } h *= 1. - flat_ * .45;
  /* 휘어도 길이는 그대로: 눕는 만큼 낮아진다 */
  float bl = length(bend), low = 1. / sqrt(1. + bl * bl * .9); vec3 p = vec3(q.x, base - .04, q.y); p.xz += bend * h * low * t * sqrt(t); p.y += h * t * mix(1., low, t);
  float w = max(wd * h * 1.7 + wd * .4, d * uPix * .62) * (kind > .5 ? .45 : 1.) * mix(.50, 1.06, ss(0., .38, t)) * (1. - ss(.30, 1.04, t)); p.xz += sd * s * w; if (kind > .5) p += vec3(aE.x, abs(aE.x) + abs(aE.y) > 0. ? .010 : 0., aE.y) * (1. + r2 * .7);
  /* 빛: 풀잎의 옆면이 아니라 하늘 쪽을 보는 법선으로 받는다. 땅과 같은 두 단의 명암이라 풀만 하얗게 뜨지 않는다 */
  vec3 nn = normalize(n + vec3(0., .55, 0.) + vec3(cos(an), 0., sin(an)) * .16); float sh = shade(vec3(q.x, base + .1, q.y), n), lit = clamp(dot(nn, uSun) * .80 + .30, 0., 1.); lit = mix(lit, ss(.22, .62, lit), .5) * mix(.30, 1., sh);
  /* 빛깔: 뿌리는 땅 그대로, 끝은 구역마다 짙은 초록·연두·밀짚. 끝의 밝기는 땅의 밝기를 따라간다 */
  vec3 g = G.rgb; float gn = ss(-.02, .07, g.g - max(g.r * .96, g.b)), z = clamp(tf.y * .72 + .02 + (cr - .5) * .30 + (r2 - .5) * .34, 0., 1.);
  vec3 pal = z < .5 ? mix(vec3(.27, .45, .28), vec3(.46, .60, .27), z * 2.) : mix(vec3(.46, .60, .27), vec3(.63, .65, .34), ss(.5, 1., z)), dry = mix(vec3(.38, .50, .26), vec3(.66, .61, .34), ss(.30, .95, z)); if (crop > .5) dry = pal = mix(vec3(.44, .60, .30), vec3(.80, .69, .36), ss(.62, .80, fract(fh * 3.7)));
  const vec3 LM = vec3(.3, .55, .15); vec3 tip = mix(dry, pal, gn); float gl = dot(g, LM), tl = dot(tip, LM); { tip = mix(tip, vec3(.76, .66, .42), old * .75); tip = mix(tip, vec3(.30, .47, .24), wide * .55); tl = dot(tip, LM); } tip *= clamp(gl * mix(1.34, 1.90, tf.x) / tl, .78, 1.12) * (.90 + .20 * rnd); tip = mix(tip, g * 1.30, .18); tip = mix(g * 1.28, tip, mix(.35, 1., edge));
  vec3 c = mix(g * mix(1., mix(.80, .56, tf.x), edge * live * ss(44., 10., d)), tip, ss(.06, .92, t)); c = mix(c, c * vec3(1.26, 1.22, .98), gust * t * t * .85 * (1. - uNight)); c *= mix(vec3(1.), vec3(.66, .72, .84), uNight * t);
  if (kind > 1.5) { float f = fract(m2 * 23. + r2 * .5); c = f < .55 ? vec3(.97, .95, .90) : vec3(.96, .80, .30); if (abs(aE.x) + abs(aE.y) < 1e-4) c *= vec3(1., .82, .45); }
  c = mix(c * mix(vec3(.43, .47, .66), vec3(.56, .63, .72), t), c * vec3(1.10, 1.06, .98), lit) * (uAmb + uSunC * (.35 + .65 * lit));
  /* 역광: 해를 마주 보면 풀잎 윗부분이 연노랑으로 비친다 */
  vec3 V = normalize(p - cameraPosition); float bk = max(dot(V, uSun), 0.); c += tip * vec3(1.15, 1.12, .52) * uGlow * (pow(bk, 3.) * .34 + pow(bk, 12.) * .60) * t * t * mix(.04, 1., sh) * mix(.4, 1., gn) * (1. - uNight);
  vC = mist(c, p, d); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const FS = `varying vec3 vC; void main() { gl_FragColor = vec4(vC, .05); }`;
/* 한 장에 심는 풀잎. 차례가 앞선 것일수록 멀리까지 남아서, 거리에 따라 줄여도 자리가 튀지 않는다 */
function sheet(n, seg, fl, seed) {
  const R = rng(seed), P = [], B = [], E = [], I = [], add = (x, t, k, b, e) => { P.push(x, t, k); B.push(...b); E.push(...(e || [0, 0])); return P.length / 3 - 1; };
  const stalk = (b, k) => { let a = add(-1, 0, k, b), c = add(1, 0, k, b); for (let i = 1; i < seg; i++) { const t = seg > 3 ? [0, .38, .70, .91][i] : .62, x = add(-1, t, k, b), y = add(1, t, k, b); I.push(a, c, y, a, y, x); a = x; c = y; } I.push(a, c, add(0, 1, k, b)); };
  const m = Math.ceil(Math.sqrt(n)), cell = []; for (let i = 0; i < m * m; i++) cell.push([i, R()]); cell.sort((a, b) => a[1] - b[1]);
  return { cut(k) { for (let i = 0; i < Math.floor(n * k); i++) { const c = cell[i][0]; stalk([((c % m) + R()) / m * S, (Math.floor(c / m) + R()) / m * S, i / n, R()], 0); }
    for (let i = 0; i < fl; i++) { const b = [R() * S, R() * S, i / fl * .36, R()]; stalk(b, 1); const o = add(0, 1, 2, b); for (let j = 0; j < 5; j++) { const a = j * 1.2566 + b[3] * 6, r = .030; I.push(o, add(0, 1, 2, b, [Math.cos(a - .5) * r, Math.sin(a - .5) * r]), add(0, 1, 2, b, [Math.cos(a + .5) * r, Math.sin(a + .5) * r])); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2)); g.setIndex(I); return g; } };
}
export class Meadow {
  constructor(scene, view, land, life, q, soil) {
    Object.assign(this, { view, land, life, soil }); this.R = q === 'low' ? 46 : q === 'high' ? 92 : 70; this.D0 = q === 'low' ? 10 : q === 'high' ? 17 : 13; const N = Math.round((q === 'low' ? 40 : q === 'high' ? 66 : 54) * S * S), T = view.rt.texture.type;
    this.W = this.R * 2 + 28; const px = q === 'low' ? 320 : 512, rt = () => new THREE.WebGLRenderTarget(px, px, { type: T, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); this.col = rt(); this.hgt = rt(); this.ok = T === THREE.HalfFloatType;
    this.tr = Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, 0)); this.uB = new THREE.Vector4(0, 0, this.W, 0); this.px = { value: 0 };
    this.mat = new THREE.ShaderMaterial({ defines: { WK: q === 'low' ? '1.12' : '.92' }, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: shared({ uGC: { value: this.col.texture }, uGH: { value: this.hgt.texture }, uGB: { value: this.uB }, uGR: { value: this.R }, uD0: { value: this.D0 }, uPix: this.px, uTr: { value: this.tr } }) });
    this.g = new THREE.Group(); scene.add(this.g); const max = Math.ceil((this.R * 2 / S + 3) ** 2);
    this.lv = LV.map(([k, seg], i) => { const g = sheet(N, seg, i === 0 ? 22 : i === 1 ? 14 : 0, 5).cut(k), a = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a); g.instanceCount = 0; const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.g.add(m); return { m, g, a, n: 0 }; });
    this.near = LV.map((_, i) => (i < 2 ? this.D0 * LV[i + 1][0] ** (-2 / 3) * 1.06 : 1e9));
    this.cam = new THREE.OrthographicCamera(-this.W / 2, this.W / 2, this.W / 2, -this.W / 2, 1, 3000); this.cam.up.set(0, 0, -1); this.hy = new Map(); this.at = null; this.f = new THREE.Frustum(); this.M = new THREE.Matrix4(); this.b = new THREE.Sphere(new THREE.Vector3(), 4.6);
    this.hm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uY: { value: 0 } }, vertexShader: 'attribute vec3 aN; varying vec3 vN; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.); vN = aN; vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'precision highp float; uniform float uY; varying vec3 vN; varying float vY; void main() { vec3 n = normalize(vN); gl_FragColor = vec4(vY - uY, n.x, n.z, 1.); }' });
    /* 집과 바위가 앉은 자리는 빛깔은 두고 자라는 몫만 지운다 */
    this.bx = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor, vertexShader: 'void main() { gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.); }' }), 256); this.bx.frustumCulled = false;
  }
  /* 위에서 땅을 찍는다. 걸음을 옮겼거나 땅의 그림이 새로 왔을 때만 */
  bake(p) {
    const { land, life, cam } = this, r = this.view.r, W = this.W, h = W / 2, keep = [], old = r.getRenderTarget(), ca = r.getClearAlpha(); this.uB.set(p.x, p.z, W, p.y); cam.position.set(p.x, p.y + 1500, p.z); cam.lookAt(p.x, p.y, p.z); cam.updateMatrixWorld(); r.setClearAlpha(0);
    for (const c of land.m.values()) { keep.push([c.me, c.me.visible, c.me.material]); c.me.visible = land.shown.has(c) && c.bx < p.x + h && c.bx + c.l > p.x - h && c.bz < p.z + h && c.bz + c.l > p.z - h; }
    U.uBake.value = 1; r.setRenderTarget(this.col); r.render(land.g, cam); U.uBake.value = 0;
    let n = 0; const m = this.M; for (const c of life.solids) { const a = p.x - c.ox, b = p.z - c.oz; if (Math.abs(a) > c.r + h || Math.abs(b) > c.r + h) continue; for (const s of c.solids) { if (n > 255 || Math.hypot(a - s.x, b - s.z) > h * 1.4 + s.hw + s.hl) continue; const x = s.hw + .15, l = s.hl + .15; m.set(-s.fz * x, 0, s.fx * l, s.x + c.ox, 0, 1, 0, p.y, s.fx * x, 0, s.fz * l, s.z + c.oz, 0, 0, 0, 1); this.bx.setMatrixAt(n++, m); } }
    if (n) { this.bx.count = n; this.bx.instanceMatrix.needsUpdate = true; const ac = r.autoClear; r.autoClear = false; r.render(this.bx, cam); r.autoClear = ac; }
    this.hm.uniforms.uY.value = p.y; for (const [o] of keep) o.material = this.hm; r.setRenderTarget(this.hgt); r.render(land.g, cam);
    for (const [o, v, mt] of keep) { o.visible = v; o.material = mt; } r.setClearAlpha(ca); r.setRenderTarget(old); this.at = [p.x, p.z];
  }
  update(dt, p, cam, high) {
    this.g.visible = this.ok && !high && !!this.land.shown?.size; if (!this.g.visible) { this.at = null; return; }
    const { land, life, tr, R } = this; this.wait = (this.wait || 0) - dt; let sig = land.stamp + life.stamp * 1009 + this.soil.stamp * 77; for (const c of land.shown) sig += (c.tex ? 7 : 0) + (c.sat ?? 0) * 13 + 1; const far = !this.at || Math.hypot(p.x - this.at[0], p.z - this.at[1]) > 9; if (far || (sig !== this.sig && this.wait < 0)) { if (sig !== this.sig) this.hy.clear(); this.sig = sig; this.wait = .5; this.bake(p); }
    /* 발자국: 맨 앞은 늘 도사, 나머지는 지나온 자리 */
    const on = p.air === 0 && Math.abs(p.y - ground(p.x, p.z)) < .7 ? 1 : 0; tr[0].set(p.x, p.z, on); for (let i = 1; i < 6; i++) tr[i].z = Math.max(0, tr[i].z - dt * .55); this.last ||= [1e9, 0, 1]; if (on && Math.hypot(p.x - this.last[0], p.z - this.last[1]) > .7) { tr[this.last[2]].set(p.x, p.z, .9); this.last = [p.x, p.z, this.last[2] % 5 + 1]; }
    const C = cam.position, X = U.uOff.value.x, Z = U.uOff.value.y, i0 = Math.floor((C.x + X) / S), j0 = Math.floor((C.z + Z) / S), m = Math.ceil(R / S); this.f.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const l of this.lv) l.n = 0; if (this.hy.size > 6000) this.hy.clear(); this.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / this.view.rt.height;
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
      const a = i0 + i, b = j0 + j, x = a * S - X, z = b * S - Z, dx = x + S / 2 - C.x, dz = z + S / 2 - C.z, d = Math.hypot(dx, dz); if (d > R + 2) continue; const k = a * 32768 + b; let y = this.hy.get(k); if (y === undefined) { y = ground(x + S / 2, z + S / 2); if (y !== y) continue; this.hy.set(k, y); }
      this.b.center.set(x + S / 2, y, z + S / 2); if (!this.f.intersectsSphere(this.b)) continue; const e = Math.max(0, Math.hypot(d, y - C.y) - 4.2), l = this.lv[e < this.near[0] ? 0 : e < this.near[1] ? 1 : 2]; l.a.setXYZ(l.n++, x, z, Math.floor(hash(a, b) * 8));
    }
    for (const l of this.lv) { l.g.instanceCount = l.n; l.m.visible = l.n > 0; l.a.needsUpdate = true; }
  }
  rebase(dx, dz) { for (const t of this.tr) { t.x -= dx; t.y -= dz; } if (this.last) { this.last[0] -= dx; this.last[1] -= dz; } this.at = null; this.hy.clear(); }
}
