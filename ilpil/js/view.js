/* 카메라, 시각마다의 빛, 해 그림자. 하늘과 마지막 그림 단계는 sky.js */
import * as THREE from './three.module.min.js';
import { U, AN } from './ink.js';
import { Air } from './sky.js';
import { lerp, smooth, damp } from './util.js';
const C = (h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);
/* 시각마다의 물감: [시, 지평선, 하늘 위, 먼 산, 햇빛, 그늘빛, 해 둘레의 빛] */
const DAY = [[0, '#2b3850', '#121a2e', '#26344c', '#35435e', '#3c4860', '#55607c'], [4.6, '#46536e', '#1e2c48', '#38465e', '#3f4a5e', '#465268', '#8c7f8c'], [5.9, '#cfb4bc', '#6d87b0', '#858ab4', '#b98a6c', '#73748c', '#ffc995'], [7.4, '#bcc6de', '#4f7dbb', '#8790bd', '#b0946e', '#7c839c', '#ffdca6'], [12, '#bfcfe2', '#467cbf', '#8698c4', '#a0957d', '#848ca0', '#fff4de'], [16.2, '#c4cae0', '#5684bd', '#8a94bf', '#b08c66', '#7e849c', '#ffdfa8'], [18.2, '#cfa09c', '#5b6fa4', '#8c80a8', '#cf8450', '#6f6e8c', '#ffb573'], [19.6, '#5a5f7e', '#28375a', '#434e6a', '#4a4b60', '#4c546a', '#a87f86'], [24, '#2b3850', '#121a2e', '#26344c', '#35435e', '#3c4860', '#55607c']].map((r) => [r[0], ...r.slice(1).map(C)]);
export class View {
  constructor(cv, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); THREE.ColorManagement.enabled = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = true;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(56, 1, .25, 220000); const type = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType; this.rt = new THREE.WebGLRenderTarget(4, 4, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    const an = r.capabilities.getMaxAnisotropy(); AN.map = q === 'low' ? Math.min(an, 8) : an; AN.ink = q === 'high' ? Math.min(an, 8) : 4;
    const A = this.air = new Air(r, q, this.rt, type); this.uTop = A.uTop; this.uMoon = A.uMoon; this.uSea = A.uSea; this.pu = A.pu; this.sky = A.sky; this.scene.add(this.sky); this.min = .55; /* 처음에는 가볍게 시작하고, 기기에 힘이 남으면 Pace가 화면 배율까지 또렷하게 올린다 */ this.scale = Math.min(1, { low: 1, mid: 1.35, high: 2 }[q] / this.top()); this.min *= this.scale; this.shN = 0; this.size();
  }
  top() { return Math.min(devicePixelRatio || 1, this.q === 'low' ? 1.5 : 2); }
  size() { const w = innerWidth, h = innerHeight, p = this.top() * this.scale; this.r.setPixelRatio(p); this.r.setSize(w, h, false); const W = Math.round(w * p), H = Math.round(h * p); this.rt.setSize(W, H); this.air.size(W, H); this.pu.uPx.value.set(1 / W, 1 / H); this.pu.uLine.value = Math.max(.75, H / 900); this.pu.uAsp.value = w / h; this.cam.aspect = w / h; this.cam.fov = this.first ? (w < h ? 74 : 62) : w < h ? 68 : 56; this.fov0 = this.cam.fov; this.cam.updateProjectionMatrix(); }
  /* 빨라질수록 눈길을 조금 넓혀 준다 */
  hurry(k) { this.pu.uRush.value = k; const f = this.fov0 * (1 + k * .11); if (Math.abs(f - this.cam.fov) > .02) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } }
  light(hour) {
    let i = 0; while (DAY[i + 1][0] <= hour && i < DAY.length - 2) i++; const a = DAY[i], b = DAY[i + 1], t = smooth(0, 1, (hour - a[0]) / (b[0] - a[0])), L = (o, k) => o.value.copy(a[k]).lerp(b[k], t); L(U.uPaper, 1); L(this.uTop, 2); L(U.uHaze, 3); L(U.uSunC, 4); L(U.uAmb, 5); L(U.uGlow, 6);
    const n = U.uNight.value = Math.max(smooth(19, 20.2, hour), 1 - smooth(4.4, 5.6, hour)), s = (hour - 6) / 12.6 * Math.PI, e = Math.sin(s); if (n < .5) U.uSun.value.set(Math.cos(s) * .85, Math.max(.05, e) * .72, .5).normalize(); else U.uSun.value.set(-.4, .72, .5).normalize(); this.uMoon.value.set(-.52, .34, -.78).normalize();
  }
  /* 해 쪽에서 본 깊이를 두 장 그려 둔다. 땅은 멈춰 있으니 해나 자리가 달라졌을 때만 다시 그린다 */
  shadow(p, land, life, force, fast = 0) {
    if (this.q === 'low') return; const S = this.sh || (this.sh = [[230, 0], [8500, 0]].map(([R], i) => { const t = new THREE.WebGLRenderTarget(2048, 2048, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; const c = new THREE.OrthographicCamera(-R, R, R, -R, 10, R * 7); c.matrixAutoUpdate = true; return { R, t, c, at: new THREE.Vector3(1e9), sun: new THREE.Vector3(), n: -1, i }; })), sun = U.uSun.value, X = this.sx || (this.sx = new THREE.Vector3()), Y = this.sy || (this.sy = new THREE.Vector3());
    for (const s of S) {
      const n = s.i ? land.stamp : land.stamp * 1e4 + life.stamp; if (!force && s.at.distanceTo(p) < s.R * (s.i ? .16 : .16 + fast * .36) && s.sun.dot(sun) > (s.i ? .99996 : .99985) && (s.n === n || (fast > .3 && s.at.distanceTo(p) < s.R * .3))) continue; if (!force && s.i && this.shN++ % 3) continue;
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
  /* 아직 화면에 없던 재질까지 미리 옮겨 둔다. 첫 비행이나 첫 획에서 멈칫하지 않는다 */
  warm() { const r = this.r, o = []; this.scene.traverse((m) => { if (m.isMesh && !m.visible) o.push(m); }); const t = r.getRenderTarget(); r.setRenderTarget(this.rt); r.compile(this.scene, this.cam); r.setRenderTarget(t); return o.length; }
  render(fresh) { const r = this.r; this.air.clouds(this.cam, fresh); r.setRenderTarget(this.rt); r.render(this.scene, this.cam); this.calls = r.info.render.calls; this.tris = r.info.render.triangles; this.air.finish(this.cam); }
}
