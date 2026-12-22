/* 관절 인형: 부위마다 도형을 합쳐 만들고, 자세(각도 묶음) 사이를 이어 움직인다. 앞은 +Z, 오른손은 -X. */
import { THREE, Builder, toon, rim, clamp, lerp, damp, dampAng } from './util.js';

const KEYS = ['hy', 'hx', 'hr', 'tx', 'ty', 'tz', 'nx', 'ny', 'rax', 'ray', 'raz', 're', 'rw', 'lax', 'lay', 'laz', 'le', 'rlx', 'rlz', 'rk', 'llx', 'llz', 'lk'];
const P = (o) => o;
export const POSE = {
  idle: P({ raz: -.18, re: -.25, rw: .95, laz: .18, le: -.3, rlz: -.08, llz: .08, ny: 0 }),
  guardIdle: P({ hr: -.45, tx: .06, ty: .2, ny: .25, rax: -.75, ray: .2, raz: -.15, re: -.75, rw: .45, lax: -.5, lay: -.3, laz: .3, le: -1.1, rlx: .32, rlz: -.12, rk: .35, llx: -.45, llz: .1, lk: .45 }),
  block: P({ hr: -.25, tx: .1, ty: .15, rax: -1.15, ray: .75, re: -1.15, rw: .1, lax: -1.2, lay: -.45, le: -1.0, rlx: .35, rlz: -.15, rk: .3, llx: -.55, llz: .12, lk: .6 }),
  deflect: P({ hr: .1, tx: -.05, ty: .5, rax: -1.7, ray: -.3, re: -.35, rw: .7, lax: -.6, laz: .7, le: -.7, rlx: .4, rk: .25, llx: -.6, lk: .6 }),
  jump: P({ tx: .1, rax: .35, raz: -.7, re: -.4, rw: 1.1, lax: -.6, laz: .8, le: -.4, rlx: .35, rk: .9, llx: -.9, lk: 1.3 }),
  fall: P({ tx: .15, rax: .2, raz: -1.1, re: -.3, rw: 1.1, lax: .1, laz: 1.2, le: -.3, rlx: .3, rk: .6, llx: -.4, lk: .7 }),
  dodge: P({ hy: -.12, tx: .55, nx: -.3, rax: .9, raz: -.35, re: -.2, rw: 1.3, lax: .8, laz: .4, le: -.3, rlx: .7, rk: .5, llx: -1.0, lk: 1.1 }),
  hit: P({ hx: -.12, tx: -.35, tz: .15, nx: .35, rax: .2, raz: -.6, re: -.6, rw: 1.2, lax: -.5, laz: .6, le: -.9, rlx: .2, rk: .5, llx: -.35, lk: .3 }),
  broken: P({ hy: 0, tx: .55, nx: .5, rax: -.2, raz: -.35, re: -.2, rw: 1.4, lax: -.3, laz: .3, le: -.4, rlx: .55, rk: 1.75, llx: -1.15, lk: 1.35 }),
  sit: P({ tx: .02, nx: .12, rax: -.45, raz: -.25, re: -1.1, rw: 1.4, lax: -.45, laz: .25, le: -1.1, rlx: -1.45, rlz: -.75, rk: 2.4, llx: -1.45, llz: .75, lk: 2.4 }),
  down: P({ hx: -1.5, tx: -.05, nx: .1, rax: -.1, raz: -1.0, re: -.3, rw: 1.3, lax: -.1, laz: 1.0, le: -.4, rlx: -.05, rlz: -.2, rk: .15, llx: -.2, llz: .2, lk: .5 }),
  wave: P({ raz: -.15, re: -.2, rw: 1, lax: -2.5, laz: .3, le: -.5 }),
  fold: P({ nx: .1, rax: -.55, ray: .5, re: -1.35, rw: 1.2, lax: -.55, lay: -.5, le: -1.35 }),
  back: P({ tx: -.06, rax: .45, raz: -.1, re: -.5, rw: 1.3, lax: .45, laz: .1, le: -.5 }),
  lean: P({ tx: .2, nx: .1, rax: -1.0, ray: .2, re: -.7, rw: .9, lax: -.2, le: -.4 }),
  bow: P({ tx: .5, nx: .35, rax: -1.1, ray: .55, re: -1.2, rw: .9, lax: -1.1, lay: -.55, le: -1.2 }),
  bowWind: P({ hr: -1.1, ny: 1.05, lax: -1.55, lay: 1.1, le: 0, rax: -1.5, ray: .2, re: -2.1, rw: 1.5, rlx: .25, llx: -.3, lk: .2 }),
  bowHit: P({ hr: -1.1, ny: 1.05, lax: -1.55, lay: 1.1, le: 0, rax: -1.4, ray: -1.1, re: -1.0, rw: 1.5, rlx: .25, llx: -.3, lk: .2 }),
};
const lungeR = { rlx: -.85, rk: .85, llx: .7, lk: .25 }, lungeL = { llx: -.85, lk: .85, rlx: .7, rk: .25 };
/* 초식: w 는 준비 자세, h 는 뻗은 자세. fx 는 붓자국 방향 [z 기울기, 좌우 뒤집기] */
export const MOVES = {
  slashR: { w: { ...lungeL, hr: -.5, ty: -.8, ny: .9, rax: -1.35, ray: -1.35, re: -.7, rw: .7, lax: -.7, lay: -.3, le: -.8 }, h: { ...lungeR, hr: .4, tx: .15, ty: .8, ny: -.6, rax: -1.35, ray: 1.0, re: -.1, rw: 1.25, lax: .5, laz: .8, le: -.3 }, fx: [.6, 1] },
  slashL: { w: { ...lungeR, hr: .45, ty: .9, ny: -.8, rax: -1.4, ray: 1.35, re: -1.2, rw: .8, lax: -.4, laz: .5, le: -.6 }, h: { ...lungeL, hr: -.35, tx: .1, ty: -.75, ny: .6, rax: -1.5, ray: -1.05, re: -.05, rw: 1.3, lax: -.2, laz: 1.0, le: -.3 }, fx: [.62, -1] },
  up: { w: { ...lungeL, hr: -.4, tx: .4, ty: -.6, ny: .6, rax: .3, ray: -.4, re: -.3, rw: 1.4, lax: -.8, le: -.8 }, h: { hr: .3, tx: -.2, ty: .4, rax: -2.7, ray: .4, re: -.1, rw: 1.2, lax: .3, laz: .8, le: -.3, rlx: -.5, rk: .6, llx: .35, lk: .1 }, fx: [1.15, -1] },
  over: { w: { ...lungeL, tx: -.35, nx: .2, rax: -3.0, ray: .1, re: -.8, rw: .4, lax: -2.7, lay: -.2, le: -1.1 }, h: { ...lungeR, hy: -.08, tx: .6, nx: -.35, rax: -.95, ray: .15, re: -.05, rw: 1.3, lax: -.8, lay: -.4, le: -.5 }, fx: [-1.5, 1] },
  thrust: { w: { hr: -.8, ty: -.5, ny: 1.2, rax: -.6, ray: -.5, re: -1.9, rw: 1.9, lax: -1.4, lay: .4, le: -.1, rlx: .5, rk: .8, llx: -.5, lk: .9 }, h: { ...lungeR, hr: .3, tx: .25, ty: .5, ny: -.5, rax: -1.5, ray: .1, re: 0, rw: 1.57, lax: .9, laz: .6, le: -.1 }, fx: [0, 0] },
  plunge: { w: { tx: -.3, rax: -3.0, re: -.5, rw: .6, lax: -2.4, le: -.6, rlx: .4, rk: 1.4, llx: -.5, lk: 1.5 }, h: { hy: -.15, tx: .7, rax: -.9, re: 0, rw: 1.4, lax: .4, laz: .9, rlx: .5, rk: 1.3, llx: -1.2, lk: 1.3 }, fx: [-1.5, 1] },
  spin: { w: { ...lungeL, hr: -.9, ty: -.7, rax: -1.4, ray: -1.2, re: -.4, rw: 1.1, lax: -.9, le: -.6 }, h: { tx: .1, rax: -1.45, ray: -.7, re: 0, rw: 1.4, lax: -1.3, lay: .9, le: -.1, rlx: .3, rlz: -.3, rk: .4, llx: -.4, llz: .3, lk: .5 }, fx: [0, 1], spin: 2 },
  sweep: { w: { hy: -.05, hr: -.7, tx: .4, ty: -.7, ny: .8, rax: -.7, ray: -1.3, re: -.3, rw: 1.1, lax: -.8, le: -.6, rlx: .8, rk: 1.2, llx: -1.0, lk: 1.3 }, h: { hy: -.05, hr: .6, tx: .5, ty: .7, ny: -.6, rax: -.7, ray: 1.0, re: 0, rw: 1.4, lax: .4, laz: .8, rlx: -1.0, rk: 1.3, llx: .8, lk: 1.2 }, fx: [0, 1], low: true },
};
MOVES.shoot = { w: POSE.bowWind, h: POSE.bowHit, fx: [0, 0] };

const THIGH = .44, SHIN = .46, HIP = .92;
const mk = (b, m, sh = true) => { const x = new THREE.Mesh(b.geo(), m); x.castShadow = sh; x.receiveShadow = false; return x; };
const G = (x, y, z, o) => { const g = new THREE.Group(); g.position.set(x, y, z); if (o) g.rotation.order = o; return g; };
const pleat = (rt, rb, h, a0, len, col) => { const N = 14, p = [], c = [], A = new THREE.Color(col), D = A.clone().multiplyScalar(.7), M2 = A.clone().multiplyScalar(.9), at = (i, k) => { const a = a0 + len * i / N, r = rt + (rb - rt) * k + (i % 2 ? 0 : -.016) * (.3 + k * 1.2); return [Math.sin(a) * r, -h * k, Math.cos(a) * r]; }, put = (v, q) => { p.push(...v); c.push(q.r, q.g, q.b); }; for (let i = 0; i < N; i++) for (const [k0, k1] of [[0, .5], [.5, 1]]) { const C = [i, i + 1].map((j) => (j % 2 ? A : k1 < 1 ? M2 : D)); put(at(i, k0), C[0]); put(at(i, k1), C[0]); put(at(i + 1, k0), C[1]); put(at(i + 1, k0), C[1]); put(at(i, k1), C[0]); put(at(i + 1, k1), C[1]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
const arcGeo = (rt, rb, h, a0, len, seg = 7) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, true, a0, len); g.translate(0, -h / 2, 0); return g; };

/* 끈·머리채: 몇 개의 점을 줄로 이어 관성으로 흩날리게 한다 */
class Ribbon {
  constructor(anchor, n, seg, w, color, taper = .5) {
    this.anchor = anchor; this.n = n; this.seg = seg; this.w = w; this.taper = taper;
    this.p = Array.from({ length: n }, () => new THREE.Vector3()); this.o = this.p.map((v) => v.clone()); this.ready = false;
    const g = new THREE.BufferGeometry(); this.arr = new Float32Array(n * 2 * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.arr, 3));
    const idx = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: true })); this.mesh.frustumCulled = false;
  }
  step(dt, t, yaw, back) {
    const a = _a.setFromMatrixPosition(this.anchor.matrixWorld);
    if (!this.ready || a.distanceToSquared(this.p[0]) > 16) { this.p.forEach((v, i) => { v.copy(a); v.y -= i * this.seg; this.o[i].copy(v); }); this.ready = true; }
    this.p[0].copy(a); this.o[0].copy(a);
    const fx = -Math.sin(yaw) * back, fz = -Math.cos(yaw) * back;
    for (let i = 1; i < this.n; i++) {
      const p = this.p[i], o = this.o[i]; _b.copy(p);
      p.x += (p.x - o.x) * .9 + (fx + Math.sin(t * 2.2 + i * .6) * .8) * dt * dt * 4;
      p.y += (p.y - o.y) * .9 - 9 * dt * dt * 1.0 + Math.sin(t * 3 + i) * dt * dt;
      p.z += (p.z - o.z) * .9 + (fz + Math.cos(t * 1.7 + i * .5) * .8) * dt * dt * 4;
      o.copy(_b);
    }
    for (let k = 0; k < 3; k++) for (let i = 1; i < this.n; i++) {
      _b.copy(this.p[i]).sub(this.p[i - 1]); const l = _b.length() || 1e-4; const d = (l - this.seg) / l;
      if (i === 1) this.p[i].addScaledVector(_b, -d); else { this.p[i].addScaledVector(_b, -d * .6); this.p[i - 1].addScaledVector(_b, d * .4); }
    }
    this.p[0].copy(a);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    for (let i = 0; i < this.n; i++) {
      const w = this.w * lerp(1, this.taper, i / (this.n - 1)) * .5, p = this.p[i], j = i * 6;
      this.arr[j] = p.x - rx * w; this.arr[j + 1] = p.y; this.arr[j + 2] = p.z - rz * w; this.arr[j + 3] = p.x + rx * w; this.arr[j + 4] = p.y; this.arr[j + 5] = p.z + rz * w;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class Actor {
  constructor(scene, look = {}) {
    const L = this.look = { robe: '#e9e6dc', trim: '#38434f', pants: '#3a3d42', skin: '#e2bd9b', hair: '#1c1a1c', scale: 1, weapon: 'sword', hat: null, ribbon: null, female: false, ...look };
    this.scene = scene; this.mat = rim(toon({ side: THREE.DoubleSide })); const M = this.mat;
    this.root = G(0, 0, 0); this.root.scale.setScalar(L.scale); scene.add(this.root);
    this.hips = G(0, HIP, 0, 'YXZ'); this.root.add(this.hips);
    const wood = !!L.wood;
    let b = new Builder();
    if (wood) b.cyl(L.robe, 0, .02, 0, .15, .17, .2, 8); else { b.cyl(L.robe, 0, .03, 0, .165, .19, .2, 10); b.cyl(L.trim, 0, .12, 0, .172, .172, .085, 10); }
    this.hips.add(mk(b, M));
    this.torso = G(0, .12, 0, 'YXZ'); this.hips.add(this.torso);
    b = new Builder(); const wd = L.female ? .88 : 1, bulk = L.bulk || 1;
    if (wood) { b.cyl(L.robe, 0, .26, 0, .2, .14, .46, 8); for (let i = 0; i < 3; i++) b.cyl(L.trim, 0, .14 + i * .14, 0, .165 + i * .018, .16 + i * .018, .03, 8); }
    else {
      b.add(new THREE.CylinderGeometry(.21 * wd, .165, .46, 10), L.robe, 0, .23, 0, 0, 0, 0, 1.05 * bulk, 1, .78 * bulk);
      b.ball(L.robe, 0, .44, 0, .2, .42, .72, 1, 1.12 * wd * bulk);
      b.box(L.trim, -.045, .3, .155 * bulk, .035, .36, .02, 0, -.1, .3); b.box(L.trim, .045, .3, .152 * bulk, .035, .36, .02, 0, -.1, -.3);
      if (L.armor) { b.add(new THREE.CylinderGeometry(.235, .2, .34, 8), L.armor, 0, .24, 0, 0, 0, 0, 1.05 * bulk, 1, .84 * bulk); b.ball(L.armor, -.25 * bulk, .43, 0, .11, .7); b.ball(L.armor, .25 * bulk, .43, 0, .11, .7); }
      if (L.pack) b.box(L.pack, 0, .25, -.24, .3, .36, .18);
    }
    this.torso.add(mk(b, M));
    /* 머리 */
    this.head = G(0, .53, 0, 'YXZ'); this.torso.add(this.head); b = new Builder();
    b.cyl(wood ? L.trim : L.skin, 0, .0, 0, .05, .06, .12, 8);
    if (wood) { b.cyl(L.robe, 0, .16, 0, .1, .085, .22, 8); b.box('#2a1c14', -.04, .17, .09, .035, .012, .02); b.box('#2a1c14', .04, .17, .09, .035, .012, .02); }
    else {
      b.ball(L.skin, 0, .155, .008, .112, 1.18, 1.0, 2, .92);
      b.ball(L.skin, 0, .125, .11, .017, 1.2, 1, 1);
      for (const s of [-1, 1]) {
        b.box('#1b1513', s * .042, .16, .104, .034, .021, .012, s * .25, 0, s * -.1); b.box(L.brow || L.hair, s * .044, .192, .102, .046, .011, .012, s * .25, 0, s * -(L.stern ? -.28 : .05));
        b.ball(L.skin, s * .103, .15, 0, .022, 1.4, .8);
      }
      b.box(L.female ? '#b0453f' : '#93604c', 0, .083, .102, .036, .009, .012);
      if (!L.bald) {
        b.ball(L.hair, 0, .19, -.022, .122, 1.0, .98, 2, .96); b.ball(L.hair, 0, .12, -.05, .1, 1.1, .8, 1, 1);
        if (!L.hat) { b.ball(L.hair, 0, .325, -.03, .05, .9); b.cyl(L.trim, 0, .3, -.03, .035, .042, .03, 8); if (L.pin) b.cyl(L.pin, 0, .32, -.03, .007, .007, .2, 5, 0, Math.PI / 2); }
        b.box(L.hair, -.1, .13, .035, .018, .15, .04); b.box(L.hair, .1, .13, .035, .018, .15, .04);
      }
      if (L.beard) { b.add(new THREE.ConeGeometry(.055, .22, 7), L.beard, 0, -.02, .075, Math.PI + .15, 0, 0, 1, 1, .5); b.box(L.beard, 0, .1, .108, .09, .014, .014); }
      if (L.mask) b.add(new THREE.CylinderGeometry(.118, .1, .1, 10, 1, true), L.mask, 0, .095, .008);
      if (L.band) b.add(new THREE.CylinderGeometry(.117, .12, .04, 12, 1, true), L.band, 0, .228, 0);
      if (L.hat) { b.add(new THREE.ConeGeometry(.36, .2, 16, 1, true), L.hat, 0, .32, 0); b.add(new THREE.ConeGeometry(.35, .19, 16, 1, true), '#5d4c33', 0, .312, 0); }
    }
    this.head.add(mk(b, M));
    /* 팔 */
    const arm = (s) => {
      const u = G(s * .225 * wd * bulk, .42, 0, 'YXZ'); this.torso.add(u); let a = new Builder();
      const sl = L.sleeve === 0 ? 0 : 1;
      a.add(new THREE.CylinderGeometry(.068 * bulk, .062 * bulk, .28, 8), wood ? L.robe : L.robe, 0, -.13, 0); if (wood) a.ball(L.trim, 0, 0, 0, .07); u.add(mk(a, M));
      const f = G(0, -.27, 0, 'XYZ'); u.add(f); a = new Builder();
      if (wood) { a.ball(L.trim, 0, 0, 0, .055); a.cyl(L.robe, 0, -.13, 0, .045, .04, .25, 7); }
      else if (sl) { a.add(new THREE.CylinderGeometry(.062, .105, .25, 9, 1, true), L.robe, 0, -.11, -.012); a.add(new THREE.CylinderGeometry(.1, .108, .035, 9, 1, true), L.trim, 0, -.225, -.012); a.cyl(L.skin, 0, -.17, 0, .032, .03, .2, 6); }
      else { a.cyl(L.robe, 0, -.1, 0, .06, .045, .22, 8); a.cyl(L.trim, 0, -.16, 0, .05, .045, .13, 8); }
      f.add(mk(a, M));
      const h = G(0, -.27, 0, 'XYZ'); f.add(h); a = new Builder(); a.ball(wood ? L.trim : L.skin, 0, -.02, 0, .04, 1.1, .9); h.add(mk(a, M));
      return [u, f, h];
    };
    [this.ra, this.rf, this.rh] = arm(-1); [this.la, this.lf, this.lh] = arm(1);
    /* 다리 */
    const leg = (s) => {
      const t = G(s * .09, -.02, 0, 'XYZ'); this.hips.add(t); let a = new Builder(); a.cyl(L.pants, 0, -THIGH / 2, 0, .085, .066, THIGH, 8); t.add(mk(a, M));
      const k = G(0, -THIGH, 0); t.add(k); a = new Builder(); a.cyl(L.pants, 0, -.14, 0, .066, .055, .3, 8); a.cyl(L.boot || '#23211f', 0, -.33, 0, .058, .055, .2, 8); a.box(L.boot || '#23211f', 0, -.43, .045, .095, .06, .24); k.add(mk(a, M));
      return [t, k];
    };
    [this.rl, this.rk] = leg(-1); [this.ll, this.lk] = leg(1);
    /* 옷자락 */
    this.skirt = [];
    if (!wood && L.skirt !== 0) {
      const len = L.skirt || .66, r = L.female ? 1.15 : 1;
      const panel = (a0, l, c) => { const p = G(0, .08, 0); const x = new Builder(); x.add(pleat(.178, .3 * r, len, a0, l, c), null); x.add(arcGeo(.298 * r, .305 * r, .05, a0, l).translate(0, -len + .03, 0), L.trim); p.add(mk(x, M)); this.hips.add(p); this.skirt.push(p); };
      panel(-1.05, 2.1, L.robe); panel(Math.PI - 1.25, 2.5, L.robe); panel(Math.PI / 2 - .75, 1.5, L.robe); panel(-Math.PI / 2 - .75, 1.5, L.robe);
    }
    /* 무기 */
    this.weapon = G(0, -.03, 0); this.rh.add(this.weapon); this.bladeLen = 1; this.setWeapon(L.weapon);
    /* 끈 */
    this.ribbons = [];
    if (!wood && L.ribbon) {
      const h = G(0, .3, -.08); this.head.add(h); this.ribbons.push(new Ribbon(h, 7, .09, .075, L.hair, .3));
      const h2 = G(.03, .3, -.08); this.head.add(h2); this.ribbons.push(new Ribbon(h2, 7, .1, .035, L.ribbon, .8));
      const s = G(.12, .1, -.15); this.hips.add(s); this.ribbons.push(new Ribbon(s, 8, .11, .07, L.ribbon, .8));
      this.ribbons.forEach((r) => scene.add(r.mesh));
    }
    this.cur = {}; KEYS.forEach((k) => { this.cur[k] = 0; });
    this.pos = this.root.position; this.yaw = 0; this.phase = Math.random() * 6; this.speed = 0; this.clip = null; this.base = 'idle'; this.air = 0; this.t = Math.random() * 10; this.spinA = 0; this.flash = 0; this.strafe = 0; this.fade = 0;
  }
  setWeapon(w) {
    const g = this.weapon; g.clear(); if (!w) return; const b = new Builder(); let len = 1; const e = Math.PI / 2;
    if (w === 'sword') { b.cyl('#2b2622', 0, 0, -.02, .016, .016, .2, 6, e); b.box('#b3924b', 0, 0, .09, .11, .03, .03); b.box('#dfe6ea', 0, 0, .54, .034, .012, .88); b.add(new THREE.ConeGeometry(.017, .1, 4), '#dfe6ea', 0, 0, 1.02, e); b.box('#b8483a', 0, -.05, -.13, .02, .13, .02); len = 1.05; }
    if (w === 'dao') { b.cyl('#4a2f22', 0, 0, -.02, .018, .018, .22, 6, e); b.box('#6b5a3a', 0, 0, .1, .04, .12, .03); b.box('#aeb4b6', 0, -.01, .42, .014, .07, .62, 0, .04); b.box('#aeb4b6', 0, .0, .76, .014, .1, .14, 0, -.2); len = .85; }
    if (w === 'bigdao') { b.cyl('#3a2a20', 0, 0, -.15, .024, .024, .6, 6, e); b.box('#8c6f38', 0, 0, .17, .05, .2, .05); b.box('#9aa2a6', 0, -.02, .72, .022, .17, 1.05, 0, .04); b.box('#9aa2a6', 0, .04, 1.27, .022, .24, .2, 0, -.3); for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(.03, .008, 4, 8), '#c9a552', 0, .08, .4 + i * .2, 0, e, 0); len = 1.4; }
    if (w === 'spear') { b.cyl('#5b3d27', 0, 0, .35, .017, .017, 2.0, 6, e); b.add(new THREE.ConeGeometry(.045, .3, 4), '#cfd6d8', 0, 0, 1.5, e); b.cyl('#a83a2e', 0, -.03, 1.3, .03, .07, .13, 7, e); len = 1.65; }
    if (w === 'maul') { b.cyl('#4b3524', 0, 0, .35, .025, .025, 1.2, 6, e); b.cyl('#5a5d60', 0, 0, .95, .15, .15, .42, 8); b.cyl('#3c3e40', 0, .19, .95, .165, .165, .05, 8); b.cyl('#3c3e40', 0, -.19, .95, .165, .165, .05, 8); len = 1.1; }
    if (w === 'staff') { b.cyl('#7a5c36', 0, 0, .3, .02, .024, 1.7, 7, e); b.ball('#7a5c36', 0, 0, 1.15, .045); len = 1.2; }
    if (w === 'stick') { b.cyl('#6d4a2c', 0, 0, .42, .022, .02, 1.0, 6, e); len = .95; }
    if (w === 'ladle') { b.cyl('#6d4a2c', 0, 0, .15, .012, .012, .4, 6, e); b.ball('#6d4a2c', 0, 0, .37, .05); len = .4; }
    if (w === 'rod') { b.cyl('#8a7446', 0, 0, .9, .006, .016, 2.3, 6, e); len = 2; }
    if (w === 'basket') { b.cyl('#a08552', 0, -.12, .02, .14, .1, .16, 9); b.add(new THREE.TorusGeometry(.12, .01, 4, 12, Math.PI), '#7d6539', 0, -.06, .02); b.ball('#6f8f5a', 0, -.04, .02, .1, .5); len = .2; }
    if (w === 'bow') { this.lh.children.slice(1).forEach((c) => this.lh.remove(c)); const c = new Builder(); c.add(new THREE.TorusGeometry(.55, .016, 5, 14, 2.4), '#5b3a24', 0, -.02, -.38, 0, -e, 1.2 + Math.PI * 1.12 - .0); const m = mk(c, this.mat); m.rotation.x = e; this.lh.add(m); len = .5; return; }
    this.bladeLen = len; g.add(mk(b, this.mat));
  }
  /* 준비 → 치기 → 마무리. 게임 쪽 판정 시각과 똑같이 맞춘다. */
  play(move, wind, act, rec) { const m = MOVES[move]; this.clip = { m, t: 0, wind, act, rec }; }
  hold(pose) { this.base = pose; this.clip = null; }
  stop() { this.clip = null; }
  update(dt, t) {
    this.t += dt; const c = this.cur; let tgt, k = 13, spin = 0;
    if (this.clip) {
      const q = this.clip; q.t += dt; const T = q.wind + q.act + q.rec;
      if (q.t < q.wind) { tgt = q.m.w; k = 3.2 / Math.max(.05, q.wind) + 6; }
      else if (q.t < q.wind + q.act + q.rec * .45) { tgt = q.m.h; k = 38; }
      else { tgt = POSE.guardIdle; k = 11; }
      if (q.m.spin && q.t > q.wind) spin = clamp((q.t - q.wind) / (q.act + q.rec * .3)) * Math.PI * 2 * q.m.spin;
      if (q.t >= T) this.clip = null;
    }
    if (!tgt) tgt = POSE[this.base] || POSE.idle;
    this.spinA = spin;
    const run = clamp(this.speed / 5.5), loco = !this.clip && ['idle', 'guardIdle', 'block'].includes(this.base) && !this.air;
    if (loco && this.speed > .3) this.phase += dt * lerp(5.5, 11.5, clamp(this.speed / 9));
    const s = Math.sin(this.phase), cs = Math.cos(this.phase), sp = clamp((this.speed - 6.2) / 3);
    for (const key of KEYS) {
      let v = tgt[key] || 0;
      if (loco && this.speed > .3) {
        const w = clamp(this.speed / 2.5), amp = lerp(.45, 1.0, run);
        const swing = this.strafe ? .6 : 1;
        if (key === 'rlx') v = lerp(v, s * amp * swing, w); else if (key === 'llx') v = lerp(v, -s * amp * swing, w);
        else if (key === 'rk') v = lerp(v, Math.max(0, cs) * 1.3 * amp + .12, w); else if (key === 'lk') v = lerp(v, Math.max(0, -cs) * 1.3 * amp + .12, w);
        else if (key === 'tx') v += run * .16 + sp * .3; else if (key === 'nx') v -= sp * .3;
        else if (this.base === 'idle') {
          if (key === 'lax') v = lerp(s * .7 * amp, 1.05, sp); else if (key === 'le') v = lerp(-.7, -.1, sp); else if (key === 'rax') v = lerp(-s * .35 * amp + .1, .95, sp); else if (key === 're') v = lerp(-.45, -.1, sp);
          else if (key === 'hr') v = cs * .1; else if (key === 'ty') v = -cs * .16;
        }
      } else if (!this.clip) { if (key === 'tx') v += Math.sin(this.t * 1.7) * .018; if (key === 'laz') v += Math.sin(this.t * 1.7) * .02; if (key === 'raz') v -= Math.sin(this.t * 1.7) * .02; }
      c[key] = damp(c[key], v, k, dt);
    }
    const R = this.root; R.rotation.y = this.yaw + spin;
    /* 발이 땅에 닿도록 엉덩이 높이를 다리 각도에서 구한다 */
    const ext = (a, kn) => THIGH * Math.cos(a) + SHIN * Math.cos(a + kn);
    let hy = Math.max(ext(c.rlx, c.rk), ext(c.llx, c.lk)) + .02 + c.hy; hy = lerp(hy, .16, clamp(-c.hx / 1.5)); if (this.base === 'sit') hy = Math.min(hy, damp(this.hips.position.y, .17, 9, dt));
    this.hips.position.y = hy;
    this.hips.rotation.set(c.hx, c.hr, 0); this.torso.rotation.set(c.tx, c.ty, c.tz); this.head.rotation.set(c.nx, c.ny, 0);
    this.ra.rotation.set(c.rax, c.ray, c.raz); this.rf.rotation.x = c.re; this.rh.rotation.x = c.rw;
    this.la.rotation.set(c.lax, c.lay, c.laz); this.lf.rotation.x = c.le;
    this.rl.rotation.set(c.rlx, 0, c.rlz); this.rk.rotation.x = c.rk; this.ll.rotation.set(c.llx, 0, c.llz); this.lk.rotation.x = c.lk;
    if (this.skirt.length) {
      const f = Math.min(c.rlx, c.llx), b2 = Math.max(c.rlx + c.rk * .5, c.llx + c.lk * .5), [a, b, l, r] = this.skirt; const back = clamp(this.speed * .07, 0, .6);
      a.rotation.x = damp(a.rotation.x, clamp(f * .85, -1.3, .1), 16, dt); b.rotation.x = damp(b.rotation.x, clamp(b2 * .55, 0, 1.0) + back, 10, dt);
      l.rotation.x = r.rotation.x = damp(l.rotation.x, back * .6 + (f + b2) * .15, 10, dt); l.rotation.z = damp(l.rotation.z, Math.max(0, c.llz) * .8 + (this.air ? .25 : 0), 10, dt); r.rotation.z = -l.rotation.z;
    }
    if (this.flash > 0) { this.flash -= dt; this.mat.emissive.setHex(this.flash > 0 ? this.flashC : 0); }
    if (this.ribbons.length && R.visible) { R.updateMatrixWorld(true); for (const r of this.ribbons) { r.mesh.visible = true; r.step(Math.min(dt, .033), this.t, this.yaw, 1 + this.speed * .8); } } else for (const r of this.ribbons) r.mesh.visible = false;
  }
  hitFlash(c = 0x552211, d = .09) { this.flash = d; this.flashC = c; }
  chest(v = new THREE.Vector3()) { return v.set(this.pos.x, this.pos.y + 1.15 * this.look.scale, this.pos.z); }
  tip(v = new THREE.Vector3()) { this.weapon.updateWorldMatrix(true, false); return v.set(0, 0, this.bladeLen).applyMatrix4(this.weapon.matrixWorld); }
  visible(v) { this.root.visible = v; for (const r of this.ribbons) { r.mesh.visible = v; if (!v) r.ready = false; } }
  dispose() {
    this.scene.remove(this.root); this.ribbons.forEach((r) => { this.scene.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose(); });
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.mat.dispose();
  }
}
