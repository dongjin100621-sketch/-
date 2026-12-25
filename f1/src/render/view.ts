import * as THREE from 'three';
import type { Race, Entry } from '../sim/race';
import { Track } from '../sim/track';
import { TEAMS } from '../sim/people';
import { clamp, T } from '../sim/tuning';
import { World } from './world';
import { CarModel } from './carmodel';
import { smoke } from './textures';

export type CamMode = 'chase' | 'far' | 'tcam' | 'cockpit' | 'tv';
export const CAMS: { id: CamMode; name: string }[] = [{ id: 'chase', name: '추격' }, { id: 'far', name: '먼 추격' }, { id: 'tcam', name: '머리 위' }, { id: 'cockpit', name: '운전석' }, { id: 'tv', name: '중계' }];

/** 연기·먼지·불꽃 */
class Puffs {
  private n = 260; private pos = new Float32Array(this.n * 3); private col = new Float32Array(this.n * 4); private size = new Float32Array(this.n); private vel = new Float32Array(this.n * 3); private life = new Float32Array(this.n); private max = new Float32Array(this.n); private at = 0; private grow = new Float32Array(this.n);
  readonly points: THREE.Points;
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: smoke() }, h: { value: 800 } }, vertexShader: 'attribute vec4 tint;attribute float size;varying vec4 c;uniform float h;void main(){c=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*h/max(-p.z,.5),420.);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D map;varying vec4 c;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(c.rgb,c.a*t.a);\n#include <colorspace_fragment>\n}' });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5;
  }
  add(p: THREE.Vector3, v: [number, number, number], size: number, life: number, c: [number, number, number, number], grow = 2) { const i = this.at++ % this.n; p.toArray(this.pos, i * 3); this.vel.set(v, i * 3); this.size[i] = size; this.life[i] = this.max[i] = life; this.col.set(c, i * 4); this.grow[i] = grow; this.points.userData[i] = c[3]; }
  update(dt: number, h: number) {
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.col[i * 4 + 3] = 0; continue; } this.life[i] -= dt; for (let k = 0; k < 3; k++) this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt; if (this.grow[i] < 0) this.vel[i * 3 + 1] -= 9 * dt; else this.size[i] += this.grow[i] * dt; this.col[i * 4 + 3] = (this.points.userData[i] as number) * clamp(this.life[i] / this.max[i], 0, 1); }
    const a = this.points.geometry.attributes; a.position.needsUpdate = a.tint.needsUpdate = a.size.needsUpdate = true; (this.points.material as THREE.ShaderMaterial).uniforms.h.value = h;
  }
}
/** 타이어 자국 */
class Skids {
  private n = 900; private p = new Float32Array(this.n * 12); private a = new Float32Array(this.n * 4); private at = 0; readonly mesh: THREE.Mesh; private last = new Map<string, THREE.Vector3[]>();
  constructor() { const g = new THREE.BufferGeometry(), idx: number[] = []; for (let i = 0; i < this.n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('al', new THREE.BufferAttribute(this.a, 1)); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, vertexShader: 'attribute float al;varying float v;void main(){v=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(.03,.03,.035,v);}' })); this.mesh.frustumCulled = false; }
  mark(key: string, c: THREE.Vector3, side: THREE.Vector3, w: number, alpha: number) { const L = c.clone().addScaledVector(side, w / 2), R = c.clone().addScaledVector(side, -w / 2), o = this.last.get(key); if (o && o[0].distanceToSquared(L) < 36) { if (o[0].distanceToSquared(L) < 0.16) return; const i = this.at++ % this.n; [o[0], o[1], L, R].forEach((q, k) => q.toArray(this.p, i * 12 + k * 3)); this.a.fill(alpha, i * 4, i * 4 + 4); this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.al.needsUpdate = true; } this.last.set(key, [L, R]); }
  lift(key: string) { this.last.delete(key); }
}
/** 복귀 직후 다른 차를 통과하는 동안 깜빡인다 */
const clockBlink = () => performance.now() % 240 > 90;

export class View {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(60, 1, 0.08, 6000);
  world: World | null = null; cam: CamMode = 'chase'; lookBack = false; showLine = true;
  private cars = new Map<number, CarModel>(); private puffs = new Puffs(); private skids = new Skids(); private line: THREE.Mesh; private lineCol!: Float32Array; private linePos!: Float32Array;
  private camPos = new THREE.Vector3(); private camLook = new THREE.Vector3(); private yawS = 0; private snap = true; private ghost: CarModel | null = null; private shake = 0; private tvAt = -1; private pmrem: THREE.PMREMGenerator; private env: THREE.WebGLRenderTarget | null = null;
  private slowT = 0; private scale = 1; quality: 'high' | 'low' = 'high';
  /** 물리 단계 사이를 부드럽게 잇기 위한 이전 자세 */
  prev = new Map<number, { x: number; y: number; yaw: number }>();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); const r = this.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.82; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; this.pmrem = new THREE.PMREMGenerator(r);
    const N = 70; this.linePos = new Float32Array(N * 12); this.lineCol = new Float32Array(N * 16); const g = new THREE.BufferGeometry(), idx: number[] = []; for (let i = 0; i < N; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(this.linePos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.lineCol, 4)); this.line = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -9 })); this.line.frustumCulled = false; this.line.renderOrder = 1;
    this.scene.add(this.puffs.points, this.skids.mesh, this.line); this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.quality === 'high' ? 2 : 1.25) * this.scale); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  setQuality(q: 'high' | 'low') { this.quality = q; this.scale = 1; this.renderer.shadowMap.enabled = q === 'high'; this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach((k) => (k.needsUpdate = true)); }); this.resize(); }

  setTrack(tr: Track) {
    if (this.world) { this.world.dispose(); this.env?.dispose(); } this.world = new World(tr); this.scene.add(this.world.group); this.scene.fog = new THREE.FogExp2(this.world.look.sky[1], this.world.look.fog);
    const s = new THREE.Scene(), sky = this.world.sky; s.add(sky); this.env = this.pmrem.fromScene(s, 0, 1, 6000); this.world.group.add(sky); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.55;
  }
  setCars(entries: Entry[]) {
    this.cars.forEach((c) => c.dispose()); this.cars.clear(); this.prev.clear(); this.snap = true;
    for (const e of entries) { const m = new CarModel(TEAMS[e.who.team], e.who.num, e.player, e.id % 2 === 1); m.setTyre(e.car.compound); this.cars.set(e.id, m); this.scene.add(m.root); }
  }
  setGhost(team: number | null) { this.ghost?.dispose(); this.ghost = null; if (team == null) return; this.ghost = new CarModel(TEAMS[team], 0, false); this.ghost.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.material = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.22, depthWrite: false }); } }); this.ghost.root.visible = false; this.scene.add(this.ghost.root); }
  ghostAt(g: { x: number; y: number; yaw: number } | null, tr: Track) { if (!this.ghost) return; this.ghost.root.visible = !!g; if (g) { const q = tr.locate(g.x, g.y); this.ghost.root.position.set(g.x, tr.at(tr.data.h, q.s), -g.y); this.ghost.root.rotation.y = g.yaw; } }
  setTyre(e: Entry) { this.cars.get(e.id)?.setTyre(e.car.compound); }
  carModel(id: number) { return this.cars.get(id); }

  private place(o: THREE.Object3D, tr: Track, x: number, y: number, yaw: number, s: number) {
    const slope = tr.at(tr.slope, s), ty = Math.atan2(tr.at(tr.ty, s), tr.at(tr.tx, s)), rel = yaw - ty; o.position.set(x, tr.at(tr.data.h, s), -y); o.rotation.set(0, 0, 0); o.rotation.order = 'YZX'; o.rotation.y = yaw; o.rotation.z = Math.atan(slope * Math.cos(rel)); o.rotation.x = Math.atan(slope * Math.sin(rel)) * -1;
  }

  frame(race: Race, dt: number, alpha: number, focus: Entry, paused: boolean) {
    const tr = race.track, w = this.world!; const t = race.time;
    for (const e of race.entries) {
      const m = this.cars.get(e.id)!, c = e.car, p = this.prev.get(e.id) ?? c; let dy = c.yaw - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const far = Math.hypot(c.x - p.x, c.y - p.y) > 5, a = far ? 1 : alpha, x = p.x + (c.x - p.x) * a, y = p.y + (c.y - p.y) * a, yaw = p.yaw + dy * a; m.root.visible = !c.ghost || clockBlink(); this.place(m.root, tr, x, y, yaw, c.spot.s);
      if (!paused) {
        m.update(dt, { vx: c.vx, steer: c.steerAngle, drs: c.drsOpen, harvest: !c.ersOn && c.ax < -8, ax: c.ax, ay: c.ay, time: t, lock: c.lock }); this.effects(e, m, dt); if (e === focus) m.readout(race.phase !== 'race' ? 'N' : c.vx < -0.5 ? 'R' : String(c.gear), Math.max(0, Math.round(c.kmh)), clamp((c.rpm - 6500) / (T.car.rpmShift - 6500), 0, 1));
      }
    }
    const f = this.cars.get(focus.id)!; this.updateCam(f, focus, dt, tr); w.setLights(race.lights);
    const hide = focus.player && this.cam === 'cockpit' && !this.lookBack; f.helmet.visible = f.visor.visible = !(hide || this.cam === 'tcam');
    this.drawLine(race, focus); const P = f.root.position; w.sun.target.position.copy(P); w.sun.position.copy(P).addScaledVector(w.sunDir, 200); w.sky.position.copy(this.camera.position); this.puffs.update(paused ? 0 : dt, this.renderer.domElement.height * 0.9);
    this.adapt(dt); this.renderer.render(this.scene, this.camera);
  }
  /** 프레임이 계속 떨어지면 해상도를 낮춘다. 크기를 바꾸면 캔버스가 지워지므로 그리기 전에 부른다 */
  private adapt(dt: number) { if (dt <= 0) return; if (dt > 1 / 42) this.slowT += dt; else this.slowT = Math.max(0, this.slowT - dt * 0.5); if (this.slowT > 2.5 && this.scale > 0.55) { this.scale -= 0.15; this.slowT = 0; this.resize(); } }

  private v1 = new THREE.Vector3(); private v2 = new THREE.Vector3();
  private effects(e: Entry, m: CarModel, dt: number) {
    const c = e.car, near = m.root.position.distanceToSquared(this.camera.position) < 14000; if (!near) return; const slide = c.slip > T.tyre.peakSlip * 1.5 && c.v > 12, lock = c.lock > 0.15 && c.v > 6, spin = c.wheelspin > 0.2, r = Math.random;
    const wheel = (x: number, z: number) => this.v1.set(x, 0.03, z).applyMatrix4(m.root.matrixWorld);
    for (const [i, x, z] of [[0, 1.96, -0.8], [1, 1.96, 0.8], [2, -1.64, -0.76], [3, -1.64, 0.76]]) {
      const on = slide || (lock && i < 2) || (spin && i > 1), key = `${e.id}.${i}`; if (on && c.grass === 0) { this.v2.set(0, 0, 1).applyQuaternion(m.root.quaternion); this.skids.mark(key, wheel(x, z), this.v2, i > 1 ? 0.36 : 0.28, 0.42); } else this.skids.lift(key);
      if (on && r() < dt * 40) this.puffs.add(wheel(x, z), [(r() - 0.5) * 2, 0.8 + r(), (r() - 0.5) * 2], 0.6, 0.9 + r() * 0.5, [0.86, 0.87, 0.9, 0.32], 2.4);
      if (c.grass > 0 && c.v > 8 && r() < dt * 30) this.puffs.add(wheel(x, z), [(r() - 0.5) * 3, 1.2 + r(), (r() - 0.5) * 3], 0.7, 1, [0.52, 0.47, 0.33, 0.4], 3);
    }
    const bump = c.vx > 62 && c.kerb === 0 ? 0.35 + Math.abs(c.ax) * 0.02 : 0; if (r() < dt * bump * 6) for (let i = 0; i < 5; i++) { const q = wheel(-1.2, (r() - 0.5) * 0.6), y = c.yaw + Math.PI + (r() - 0.5) * 0.4; this.puffs.add(q, [Math.cos(y) * 6 + Math.cos(c.yaw) * c.vx * 0.75, 1 + r() * 2, -Math.sin(y) * 6 - Math.sin(c.yaw) * c.vx * 0.75], 0.07 + r() * 0.05, 0.35 + r() * 0.3, [1, 0.72, 0.3, 1], -1); }
    if (c.hit > 0.3 && r() < dt * 60) this.puffs.add(wheel((r() - 0.5) * 4, r() < 0.5 ? -1 : 1), [(r() - 0.5) * 8, 2 + r() * 3, (r() - 0.5) * 8], 0.08, 0.5, [1, 0.75, 0.35, 1], -1);
  }

  private updateCam(m: CarModel, e: Entry, dt: number, tr: Track) {
    const c = e.car, cam = this.camera, v = c.v, root = m.root; root.updateMatrixWorld();
    const dir = c.yaw + (v > 8 ? Math.atan2(c.vy, c.vx) * 0.6 : 0); let d = dir - this.yawS; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yawS += this.snap ? d : d * Math.min(1, dt * 9); const back = this.lookBack ? -1 : 1, P = root.position;
    this.shake = Math.max(c.hit, c.kerb * Math.min(1, v / 40) * 0.55, c.grass * Math.min(1, v / 20) * 0.7); const amp = 0.02 * this.shake + 0.0035 * (v / 90) ** 2, sh = () => (Math.random() - 0.5) * 2 * amp;
    let fov = 60; const q = this.v1, look = this.v2;
    if (this.cam === 'chase' || this.cam === 'far') {
      const far = this.cam === 'far', D = (far ? 8.6 : 5.6) + v * 0.012, H = far ? 2.9 : 1.75; q.set(P.x - Math.cos(this.yawS) * D * back, P.y + H - tr.at(tr.slope, c.spot.s) * D * 0.55 * back, P.z + Math.sin(this.yawS) * D * back); look.set(P.x + Math.cos(this.yawS) * 7 * back, P.y + 0.75, P.z - Math.sin(this.yawS) * 7 * back); fov = 56 + v * 0.2;
      const g = tr.locate(q.x, -q.z, c.spot.i); q.y = Math.max(q.y, tr.at(tr.data.h, g.s) + 0.7);
      const L = tr.wall(g.s, 1) - 0.4, R = -tr.wall(g.s, -1) + 0.4; if (e.pit === 'none' && (g.d > L || g.d < R) && Math.abs(g.d - c.spot.d) < 12) { const k = tr.pos(g.s, clamp(g.d, R, L)); q.x = k.x; q.z = -k.y; }
    } else if (this.cam === 'tv') {
      const step = 170, k = Math.round(tr.wrap(c.spot.s + 45) / step); if (k !== this.tvAt || this.snap) { this.tvAt = k; const s = k * step, sg = tr.at(tr.lk, s) > 0 ? -1 : 1, a = tr.pos(s, sg * (tr.wall(s, sg) + (tr.data.theme === 'city' ? 0.6 : 3))); this.camPos.set(a.x, a.h + 4.6, -a.y); } q.copy(this.camPos); look.copy(P); look.y += 0.4; fov = clamp(1050 / Math.max(14, q.distanceTo(P)), 9, 62);
    } else {
      const cockpit = this.cam === 'cockpit'; q.set(cockpit ? 0.1 : -0.3, cockpit ? 0.8 : 1.24, 0).applyMatrix4(root.matrixWorld); const steer = this.lookBack ? 0 : clamp(c.steerAngle * 0.5, -0.2, 0.2); look.set(Math.cos(steer) * 10 * back, cockpit ? 0.35 : 0.1, -Math.sin(steer) * 10).applyMatrix4(root.matrixWorld); fov = cockpit ? 72 + v * 0.06 : 64 + v * 0.1;
    }
    cam.position.copy(q); cam.position.x += sh(); cam.position.y += sh(); cam.up.set(0, 1, 0); this.camLook.copy(look); this.camLook.y += sh() * 2; cam.lookAt(this.camLook); if (cam.aspect < 1) fov *= 1.25; cam.fov += (fov - cam.fov) * (this.snap || this.cam === 'tv' ? 1 : Math.min(1, dt * 6)); cam.updateProjectionMatrix(); this.snap = false;
  }
  cut() { this.snap = true; this.tvAt = -1; }

  private drawLine(race: Race, e: Entry) {
    const on = this.showLine && e.player && !e.finish && e.pit === 'none' && this.cam !== 'tv'; this.line.visible = on; if (!on) return;
    const tr = race.track, c = e.car, v = Math.max(8, c.vx), P = this.linePos, C = this.lineCol, N = P.length / 12, s0 = Math.floor(c.spot.s / 5) * 5, W = 0.22;
    for (let i = 0; i < N; i++) {
      const s = s0 + 8 + i * 5, dist = s - c.spot.s; for (let k = 0; k < 2; k++) { const q = s + k * 3.3, d = tr.at(tr.data.line, q); for (let m = 0; m < 2; m++) { const p = tr.pos(q, d + (m ? -W : W)); P.set([p.x, p.h + 0.03, -p.y], i * 12 + k * 6 + m * 3); } }
      const vt = race.lineSpeed(s) * 0.985, need = (v * v - vt * vt) / (2 * Math.max(dist, 4)), a = 0.8 * Math.min(1, dist / 14) * (1 - i / N), col = need > 26 ? [1, 0.13, 0.1] : need > 13 ? [1, 0.75, 0.05] : [0.1, 0.85, 0.4]; for (let k = 0; k < 4; k++) C.set([...col, a], i * 16 + k * 4);
    }
    const g = this.line.geometry.attributes; g.position.needsUpdate = g.color.needsUpdate = true;
  }

  /** 메뉴 배경: 출발선에 세운 차 둘레를 도는 카메라 */
  showroom(tr: Track, t: number, dt: number, offset: number) {
    this.adapt(dt); const w = this.world!, m = [...this.cars.values()][0]; if (!m) return; const s = 26, d = -1.2; const q = tr.pos(s, d); this.place(m.root, tr, q.x, q.y, q.yaw, s); m.update(dt, { vx: 0, steer: Math.sin(t * 0.4) * 0.18, drs: Math.sin(t * 0.25) > 0.6, harvest: false, ax: 0, ay: 0, time: t, lock: 0 });
    const a = q.yaw + Math.PI + 2.45 + Math.sin(t * 0.07) * 0.5, D = 6.2, P = m.root.position; this.camera.position.set(P.x + Math.cos(a) * D, P.y + 1.25 + Math.sin(t * 0.11) * 0.25, P.z - Math.sin(a) * D); this.camera.fov = this.camera.aspect < 1 ? 58 : 38;
    this.camera.lookAt(P.x, P.y + 0.45, P.z); this.camera.setViewOffset(innerWidth, innerHeight, this.camera.aspect < 1 ? 0 : -offset, this.camera.aspect < 1 ? innerHeight * 0.3 : 0, innerWidth, innerHeight); this.line.visible = false; w.setLights(5); w.sun.target.position.copy(P); w.sun.position.copy(P).addScaledVector(w.sunDir, 200); w.sky.position.copy(this.camera.position); this.puffs.update(dt, 800); this.renderer.render(this.scene, this.camera); this.camera.clearViewOffset();
  }
}
