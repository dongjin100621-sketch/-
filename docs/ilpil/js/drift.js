/* 떠다니는 것들: 볕에 반짝이는 먼지와 멀리 가로지르는 흰 새 떼. 셈은 모두 셰이더가 한다 */
import * as THREE from './three.module.min.js';
import { shared, MIST } from './ink.js';
import { rng, damp } from './util.js';
const MV = `attribute vec3 position2; uniform float uPx; varying float vA; ${MIST}
void main() { const float B = 24.; vec3 s = position, q = s * B + vec3(.35, .05, .16) * uTime + vec3(sin(uTime * .5 + s.y * 40.), sin(uTime * .37 + s.x * 50.) * .7, cos(uTime * .43 + s.z * 60.)) * .8; vec3 p = mod(q - cameraPosition, B) - B * .5; float d = length(p); if (d > B * .5) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vA = 0.; return; } vec3 v = p / max(d, .01); float b = max(dot(v, uSun), 0.); vA = (.45 + 1.2 * pow(b, 3.)) * ss(.8, 2.5, d) * ss(B * .5, B * .42, d) * (.65 + .35 * sin(uTime * (.8 + s.x) + s.z * 30.)) * mix(1., .25, uNight); gl_Position = projectionMatrix * viewMatrix * vec4(p + cameraPosition, 1.); gl_PointSize = clamp(uPx * (.030 + .045 * s.x * s.z) / d, 2.6, 16.); }`.replace('attribute vec3 position2; ', '');
const MF = `precision highp float; varying float vA; ${MIST} void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(uGlow * vec3(1., .94, .78), vec3(.5, .6, .8), uNight) * max(vA, 0.) * ss(1., .15, r) * 1.6, 0.); }`;
const BV = `attribute vec4 aB; varying vec3 vP; varying float vD, vW; uniform vec3 uF; uniform vec2 uDir; ${MIST}
void main() { float a = abs(position.x), t = uTime * (5.2 + aB.w * 1.6) + aB.w * 40., gl = ss(-.2, .5, sin(uTime * .45 + aB.w * 9.)), f = sin(t) * mix(.18, .62, gl); vec3 q = position; q.y += a * f + max(a - .5, 0.) * sin(t - .9) * .5 * gl; q.x *= 1. - abs(f) * .18; q *= 2.3; vec2 r = vec2(uDir.y, -uDir.x); vec3 o = uF + vec3(r.x * aB.x + uDir.x * aB.z, aB.y + sin(uTime * .6 + aB.w * 12.) * 1.6, r.y * aB.x + uDir.y * aB.z); vec3 w = o + vec3(r.x, 0., r.y) * q.x + vec3(0., q.y, 0.) + vec3(uDir.x, 0., uDir.y) * q.z; vW = a; vP = w; vD = distance(w, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const BF = `precision highp float; varying vec3 vP; varying float vD, vW; ${MIST} void main() { vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), v = normalize(vP - cameraPosition); float l = abs(dot(n, uSun)), b = pow(max(dot(v, uSun), 0.), 6.); vec3 c = mix(vec3(.96, .95, .93), vec3(.50, .52, .58), ss(.86, 1., vW)); c *= uAmb + uSunC * (.45 + .55 * l); c += uGlow * b * .55 * (1. - uNight); gl_FragColor = vec4(mist(c, vP, vD), 0.); }`;
export class Drift {
  constructor(scene, q, ground) {
    this.ground = ground; const R = rng(77), n = q === 'low' ? 90 : q === 'high' ? 420 : 280, P = []; for (let i = 0; i < n * 3; i++) P.push(R()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); this.uPx = { value: 700 };
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: MV, fragmentShader: MF, uniforms: shared({ uPx: this.uPx }), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); this.dust.frustumCulled = false; this.dust.renderOrder = 9; scene.add(this.dust);
    const b = new THREE.InstancedBufferGeometry(), V = []; for (const s of [-1, 1]) V.push(0, 0, .34, s * .55, .05, .12, 0, 0, -.30, s * .55, .05, .16, s * 1, 0, -.20, s * .5, .02, -.12, 0, 0, -.2, s * .55, .05, .12, s * .5, .02, -.12); V.push(-.06, 0, -.2, .06, 0, -.2, 0, 0, -.5); b.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
    const m = q === 'low' ? 16 : 30, A = []; for (let i = 0; i < m; i++) { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2); A.push(s * k * 2.6 + (R() - .5) * 5, (R() - .5) * 7, -k * 2.1 + (R() - .5) * 6, R()); } b.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); b.instanceCount = m; this.F = new THREE.Vector3(1e9); this.D = new THREE.Vector2(1, 0);
    this.flock = new THREE.Mesh(b, new THREE.ShaderMaterial({ vertexShader: BV, fragmentShader: BF, side: THREE.DoubleSide, uniforms: shared({ uF: { value: this.F }, uDir: { value: this.D } }) })); this.flock.frustumCulled = false; scene.add(this.flock); this.n = 0;
  }
  /* 새 떼는 보는 쪽 앞을 비스듬히 가로질러 가고, 멀어지면 다른 떼가 온다 */
  update(dt, p, yaw, reset, night, px) {
    this.uPx.value = px; const F = this.F, D = this.D; if (reset) { F.x = 1e9; return; } if (Math.hypot(F.x - p.x, F.z - p.z) > 620) { const s = this.n++ % 2 ? 1 : -1, a = yaw + s * (1.35 + (this.n % 3) * .12); D.set(Math.sin(a), Math.cos(a)); const k = 120 + (this.n * 53) % 80; F.set(p.x + Math.sin(yaw) * k - D.x * 230, p.y + 24 + (this.n * 17) % 22, p.z + Math.cos(yaw) * k - D.y * 230); }
    F.x += D.x * 10 * dt; F.z += D.y * 10 * dt; const h = this.ground(F.x + D.x * 40, F.z + D.y * 40); if (h === h) F.y = damp(F.y, Math.max(p.y + 22, h + 24), .25, dt); this.flock.visible = night < .6;
  }
  rebase(dx, dz) { this.F.x -= dx; this.F.z -= dz; }
}
