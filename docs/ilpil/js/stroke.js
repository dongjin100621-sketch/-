/* 붓: 화면에 그은 선을 세상에 세운다.
   첫 점과 끝 점이 땅에 닿으면 그 사이를 잇는 다리가 되고, 끝이 하늘이면 첫 점과 같은 거리에서 허공으로 뻗는다 */
import * as THREE from './three.module.min.js';
import { shared, MIST } from './ink.js';
import { clamp, lerp, smooth, rng } from './util.js';
const VS = `attribute vec2 aU; attribute float aT; varying vec2 vU; varying float vT, vD; varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vU = aU; vT = aT; vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `precision highp float; uniform float uGrow, uFade, uSeed; varying vec2 vU; varying float vT, vD; varying vec3 vP; ${MIST}
void main() { float e = abs(vU.x), h = texture2D(uInk, vec2(vU.x * .16 + uSeed, vU.y * .0035)).r, h2 = texture2D(uInk, vec2(vU.x * .5 + uSeed, vU.y * .02)).b; float dry = ss(.55, 1., vT); if (vT > uGrow) discard; float edge = 1. - ss(.80 + (h2 - .5) * .35, .98, e); float a = edge * (1. - dry * ss(.35, .75, h + (h2 - .5) * .5)); a *= ss(0., .012, vT); if (a < .3 + uFade * (.4 + h2)) discard; vec3 c = mix(vec3(.085, .09, .11), vec3(.21, .23, .26), h * .6 + dry * .35 + (h2 - .5) * .3); c = mix(c, vec3(.93, .88, .74), uNight * .5 * ss(.75, .9, e)); c *= .55 + .45 * (uAmb + uSunC * .5); gl_FragColor = vec4(mist(c, vP, vD), .55); }`;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _s = new THREE.Vector3(), _r = new THREE.Raycaster();
export class Brush {
  constructor(scene, api) { this.g = new THREE.Group(); scene.add(this.g); this.api = api; this.L = []; this.id = 0; this.W = 1.35; }
  ray(cam, x, y) { _r.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, cam); return _r.ray; }
  /* 광선이 땅이나 건물에 처음 닿는 거리 */
  hit(cam, x, y, far = 900) {
    const { origin: o, direction: d } = this.ray(cam, x, y), A = this.api; let t = 1.5, p = t; const under = (q) => { const X = o.x + d.x * q, Y = o.y + d.y * q, Z = o.z + d.z * q; if (Y < A.ground(X, Z)) return true; const [f, h] = A.life.floor(X, Y - 1e-3, Z, 0); return h || (f > Y - .35 && f <= Y); };
    while (t < far) { if (under(t)) { for (let i = 0; i < 9; i++) { const m = (p + t) / 2; under(m) ? t = m : p = m; } return t; } p = t; t += Math.max(.6, t * .022); } return 0;
  }
  /* 화면의 점들을 세상의 점들로. 길이가 max 를 넘으면 거기서 먹이 마른다 */
  project(S, cam, hero, max, quick) {
    if (S.length < 2) return null; const f = cam.getWorldDirection(new THREE.Vector3()), a = S[0], b = S.at(-1), dep = (x, y, t) => this.ray(cam, x, y).direction.dot(f) * t;
    const hp = _w.set(hero.x, hero.y + .2, hero.z).clone(), hs = hp.clone().project(cam), hx = (hs.x + 1) / 2 * innerWidth, hy = (1 - hs.y) / 2 * innerHeight, hd = hp.clone().sub(cam.position).dot(f);
    let ta = this.hit(cam, ...a), tb = this.hit(cam, ...b), da = ta ? dep(...a, ta) : 0, db = tb ? dep(...b, tb) : 0; const feet = !this.first && Math.hypot(a[0] - hx, a[1] - hy) < Math.min(innerWidth, innerHeight) * .2; if (feet) da = hd;
    /* 1인칭: 발은 화면 밖에 있다. 첫 점이 벼랑 너머 허공이면 발 높이의 허공에서 시작해 발밑까지 이어 준다 */
    let lead = false; if (this.first) { const r = this.ray(cam, ...a), t = r.direction.y < -.02 ? (r.origin.y - hp.y) / -r.direction.y : 1e9; if (t < 14 && (!ta || ta > t + 2.5)) { da = dep(...a, t); lead = true; } }
    if (!da) da = db || (this.first ? 6 : hd); const sky = !db || db - da > max * 1.3; if (sky) db = da;
    const c = [0]; for (let i = 1; i < S.length; i++) c.push(c[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1])); const T = c.at(-1); if (T < 12) return null;
    /* 끝이 하늘이거나 한 획으로 닿지 않을 만큼 멀면 화면에 그은 길이만큼 앞으로 뻗게, 끝점의 거리를 맞춘다 */
    if (sky) { const goal = clamp(T / (Math.min(innerWidth, innerHeight) * .7), .06, 1) * max * .98, R = [], m = 12; let k = 0; for (let i = 0; i <= m; i++) { const q = i / m * T; while (k < S.length - 2 && c[k + 1] < q) k++; const u = clamp((q - c[k]) / Math.max(1e-6, c[k + 1] - c[k])), r = this.ray(cam, lerp(S[k][0], S[k + 1][0], u), lerp(S[k][1], S[k + 1][1], u)).direction; R.push(r.clone().divideScalar(r.dot(f))); } const size = (e) => { let l = 0; for (let i = 0; i <= m; i++) { _s.copy(R[i]).multiplyScalar(1 / lerp(1 / da, 1 / e, i / m)); if (i) l += _s.distanceTo(_v); _v.copy(_s); } return l; }; let lo = da, hi = da + max * 1.5; for (let i = 0; i < 14; i++) { const e = (lo + hi) / 2; size(e) < goal ? lo = e : hi = e; } db = lo; }
    const P = [], ox = feet ? hx - a[0] : 0, oy = feet ? hy - a[1] : 0, n = quick ? 28 : 90; let k = 0, len = 0, dry = false; if (lead) P.push(hp.clone());
    for (let i = 0; i <= n; i++) { const q = i / n * T; while (k < S.length - 2 && c[k + 1] < q) k++; const u = clamp((q - c[k]) / Math.max(1e-6, c[k + 1] - c[k])), w = Math.max(0, 1 - i / n * 3), x = lerp(S[k][0], S[k + 1][0], u) + ox * w, y = lerp(S[k][1], S[k + 1][1], u) + oy * w, D = 1 / lerp(1 / da, 1 / db, i / n), r = this.ray(cam, x, y), t = D / r.direction.dot(f); const p = new THREE.Vector3().copy(r.origin).addScaledVector(r.direction, t); const g = this.api.ground(p.x, p.z); if (g === g && p.y < g + .12) p.y = g + .12; if (P.length) { const d = p.distanceTo(P.at(-1)); if (len + d > max) { P.push(P.at(-1).clone().lerp(p, (max - len) / d)); len = max; dry = true; break; } len += d; } P.push(p); }
    /* 1인칭으로 벼랑에 코를 대고 위로 그으면 두 점이 다 코앞이라 획이 점이 된다. 그럴 때는 화면에 그은 길이만큼 벼랑 면을 타고 오르게 세운다 */
    if (this.first && len < 1.5 && a[1] - b[1] > T * .3) {
      const goal = clamp(T / (Math.min(innerWidth, innerHeight) * .7), .06, 1) * max * .98, l = Math.hypot(f.x, f.z) || 1, X = f.x / l, Z = f.z / l; P.length = 0; len = 0; dry = false; let s = 0; k = 0;
      for (let i = 0; i <= n; i++) { const q = i / n * T; while (k < S.length - 2 && c[k + 1] < q) k++; const u = clamp((q - c[k]) / Math.max(1e-6, c[k + 1] - c[k])), rt = (lerp(S[k][0], S[k + 1][0], u) - a[0]) / T * goal, y = hp.y + Math.max(0, a[1] - lerp(S[k][1], S[k + 1][1], u)) / T * goal, x0 = hp.x - Z * rt, z0 = hp.z + X * rt; while (s < 60 && this.api.ground(x0 + X * (s + .15), z0 + Z * (s + .15)) + .12 < y) s += .15; const p = new THREE.Vector3(x0 + X * s, y, z0 + Z * s), g = this.api.ground(p.x, p.z); if (g === g && p.y < g + .12) p.y = g + .12; if (P.length) { const d = p.distanceTo(P.at(-1)); if (len + d > max) { P.push(P.at(-1).clone().lerp(p, (max - len) / d)); len = max; dry = true; break; } len += d; } P.push(p); }
    }
    return { P, len, dry, frac: P.length / (n + 1), loop: this.loop(S, T) };
  }
  loop(S, T) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9, ar = 0; S.forEach(([x, y], i) => { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); const q = S[(i + 1) % S.length]; ar += x * q[1] - q[0] * y; }); const w = b - a, h = d - c, m = Math.max(w, h); return m > 50 && Math.min(w, h) > m * .4 && Math.hypot(S[0][0] - S.at(-1)[0], S[0][1] - S.at(-1)[1]) < m * .33 && Math.abs(ar / 2) > w * h * .45 && T < m * 5.5; }
  make(pr, cam) {
    const cu = new THREE.CatmullRomCurve3(pr.P, false, 'centripetal'), n = clamp(Math.round(pr.len / .8), 8, 260), P = cu.getSpacedPoints(n), V = [], Uv = [], Tt = [], Ix = [], right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).setY(0).normalize(), side = right.clone(), sd = []; let l = 0;
    for (let i = 0; i <= n; i++) { _v.subVectors(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)]); const flat = Math.hypot(_v.x, _v.z), st = flat / (_v.length() + 1e-6); if (st > .25) { _s.set(-_v.z, 0, _v.x).normalize(); if (i && _s.dot(side) < 0) _s.negate(); side.lerp(_s, i ? .35 : 1).normalize(); } sd.push(side.clone()); if (i) l += P[i].distanceTo(P[i - 1]); const t = i / n, W = this.W * (1.12 - .3 * smooth(.6, 1, t) + .07 * Math.sin(l * .33 + this.id)) * smooth(-.03, .03, t); for (const s of [-1, 0, 1]) { V.push(P[i].x + side.x * W * s, P[i].y + (s ? .02 : .1), P[i].z + side.z * W * s); Uv.push(s, l); Tt.push(t); } if (i) for (const s of [0, 1]) { const o = i * 3 + s; Ix.push(o - 3, o - 2, o, o - 2, o + 1, o); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); G.setAttribute('aU', new THREE.Float32BufferAttribute(Uv, 2)); G.setAttribute('aT', new THREE.Float32BufferAttribute(Tt, 1)); G.setIndex(Ix);
    const m = new THREE.Mesh(G, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: shared({ uGrow: { value: 0 }, uFade: { value: 0 }, uSeed: { value: rng(++this.id)() } }) })); m.frustumCulled = false; this.g.add(m);
    const s = { m, P, len: l, step: l / n, age: 0, dead: 0, off: new THREE.Vector3() }; this.L.push(s); while (this.alive().length > 12) this.alive()[0].dead = .01; return s;
  }
  alive() { return this.L.filter((s) => !s.dead); }
  wash() { for (const s of this.L) if (!s.dead) s.dead = .01; }
  update(dt) { for (const s of [...this.L]) { s.age += dt; s.m.material.uniforms.uGrow.value = Math.min(1.01, s.age / clamp(s.len / 90, .25, .8)); if (s.dead) { s.dead += dt; s.m.material.uniforms.uFade.value = s.dead / 1.2; if (s.dead > 1.2) { this.g.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); this.L.splice(this.L.indexOf(s), 1); } } } }
  rebase(dx, dz) { for (const s of this.L) { s.m.position.x -= dx; s.m.position.z -= dz; for (const p of s.P) { p.x -= dx; p.z -= dz; } } }
  /* 발밑의 획. 완만하면 바닥(y), 가파르면 타고 오를 자리(climb)를 준다 */
  under(x, y, z, step) {
    let top = -1e9, st = null, mid = null, climb = null, cd = 1.7; for (const s of this.L) { if (s.dead) continue; const P = s.P; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (Math.abs(a.x - x) > 4 || Math.abs(a.z - z) > 4) continue; const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, l2 = dx * dx + dz * dz, t = l2 > 1e-6 ? clamp(((x - a.x) * dx + (z - a.z) * dz) / l2) : .5, d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z), h = a.y + dy * t; if (Math.abs(dy) < Math.sqrt(l2) * 1.35) { if (d < this.W + .15 && h <= y + step && h > top) { top = h; st = s; const l = Math.sqrt(l2) || 1; mid = [a.x + dx * t - x, a.z + dz * t - z, dx / l, dz / l]; } } else if (d < cd && h > y - 1.6 && h < y + 2.2) { cd = d; climb = { s, i: i + t }; } } } return { top, s: st, climb, mid };
  }
}
