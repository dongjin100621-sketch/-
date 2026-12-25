import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Track, speedProfile, BOX_OFFSET, PIT_HALF } from '../sim/track';
import { T, rng, clamp } from '../sim/tuning';
import { TEAMS } from '../sim/people';
import * as X from './textures';

const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
interface Look { sky: [string, string]; sun: [number, number, number]; sunColor: string; sunPower: number; hemi: [string, string, number]; fog: number; grass: string; trees: number; conifer: number; hill: number }
const LOOK: Record<string, Look> = {
  park: { sky: ['#2f74c8', '#c9dcea'], sun: [-0.55, 0.62, 0.45], sunColor: '#fff0d6', sunPower: 3.6, hemi: ['#bcd6f5', '#6f7a4a', 1.0], fog: 0.00034, grass: '#ffffff', trees: 3600, conifer: 0.12, hill: 5 },
  airfield: { sky: ['#4b86c4', '#d5dfe5'], sun: [0.5, 0.5, 0.6], sunColor: '#fff6e6', sunPower: 3.1, hemi: ['#cbdcee', '#76804f', 1.15], fog: 0.0004, grass: '#f1ffd8', trees: 900, conifer: 0.1, hill: 3 },
  forest: { sky: ['#5c87b0', '#cfd8dc'], sun: [-0.4, 0.55, -0.6], sunColor: '#fff2df', sunPower: 2.9, hemi: ['#c4d5e4', '#56683c', 1.2], fog: 0.0006, grass: '#cfe6b4', trees: 5200, conifer: 0.75, hill: 46 },
  city: { sky: ['#1f6fd0', '#d8e8f2'], sun: [0.55, 0.6, -0.35], sunColor: '#fff0d2', sunPower: 3.9, hemi: ['#c2dcfa', '#b7a98c', 1.1], fog: 0.0003, grass: '#e8e0b8', trees: 420, conifer: 0.35, hill: 0 },
};

export class World {
  readonly group = new THREE.Group(); readonly sunDir: THREE.Vector3; readonly look: Look; readonly sun: THREE.DirectionalLight;
  readonly lights: THREE.MeshBasicMaterial[] = []; readonly sky: THREE.Mesh;
  private tr: Track; private disposables: { dispose(): void }[] = [];
  /** 지형 높이 격자 */
  private gx = 0; private gy = 0; private gn = 0; private gm = 0; private cell = 22; private hgt!: Float32Array; private near!: Float32Array; private nearI!: Int32Array;

  constructor(tr: Track) {
    this.tr = tr; this.look = LOOK[tr.data.theme]; const L = this.look;
    this.sunDir = new THREE.Vector3(...L.sun).normalize();
    this.sky = this.makeSky(); this.group.add(this.sky);
    this.sun = new THREE.DirectionalLight(L.sunColor, L.sunPower); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = c.bottom = -48; c.right = c.top = 48; c.near = 10; c.far = 420; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.group.add(this.sun, this.sun.target, new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]));
    this.heights(); this.carve(); this.ground(); this.road(); this.walls(); this.pit(); this.start(); this.boards(); this.stands(); this.trees(); if (tr.data.theme === 'city') this.city();
  }
  dispose() { this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const k = m.material as THREE.Material & { map?: THREE.Texture }; if (k?.dispose) { k.map?.dispose(); k.dispose(); } }); this.disposables.forEach((d) => d.dispose()); this.group.removeFromParent(); }

  private std(o: THREE.MeshStandardMaterialParameters) { return new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...o }); }
  private mesh(g: THREE.BufferGeometry, m: THREE.Material, cast = false, recv = true) { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = recv; q.matrixAutoUpdate = false; this.group.add(q); return q; }
  /** (s,d) → three 좌표 */
  p(s: number, d: number, up = 0) { const q = this.tr.pos(s, d); return new THREE.Vector3(q.x, q.h + up, -q.y); }

  private makeSky() {
    const L = this.look, m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(L.sky[0]) }, low: { value: new THREE.Color(L.sky[1]) }, sun: { value: this.sunDir } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,low,sun;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
        void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(low,top,pow(y,.55));
        float s=max(dot(v,sun),0.);c+=vec3(1.,.85,.6)*(pow(s,900.)*6.+pow(s,24.)*.16);
        if(v.y>.015){vec2 p=v.xz/(v.y+.12)*1.5;float k=fb(p);float a=smoothstep(.5,.78,k)*smoothstep(.015,.16,v.y);float sh=fb(p+sun.xz*.35);c=mix(c,mix(vec3(1.),vec3(.72,.77,.84),smoothstep(.35,.8,sh)),a*.85);}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` });
    const q = new THREE.Mesh(new THREE.SphereGeometry(4500, 32, 20), m); q.frustumCulled = false; q.renderOrder = -10; return q;
  }

  // ── 지형 ─────────────────────────────────────────────
  private heights() {
    const { x, y, h, wl } = this.tr.data, n = this.tr.n, M = 760, R = rng(5), city = this.tr.data.theme === 'city';
    const x0 = Math.min(...x) - M, y0 = Math.min(...y) - M; this.gx = x0; this.gy = y0; const c = this.cell;
    this.gn = Math.ceil((Math.max(...x) + M - x0) / c) + 1; this.gm = Math.ceil((Math.max(...y) + M - y0) / c) + 1;
    this.hgt = new Float32Array(this.gn * this.gm); this.near = new Float32Array(this.gn * this.gm); this.nearI = new Int32Array(this.gn * this.gm);
    const ph = Array.from({ length: 8 }, () => R() * 6.28);
    const hills = (a: number, b: number) => 0.5 + 0.25 * Math.sin(a / 190 + ph[0] + Math.sin(b / 260 + ph[1])) + 0.18 * Math.sin(b / 150 + ph[2]) + 0.1 * Math.sin((a + b) / 90 + ph[3]) + 0.06 * Math.sin((a - b * 1.3) / 47 + ph[4]);
    for (let j = 0; j < this.gm; j++) for (let i = 0; i < this.gn; i++) {
      const X0 = x0 + i * c, Y0 = y0 + j * c; let sw = 0, sh = 0, bd = 1e12, bi = 0;
      for (let k = 0; k < n; k += 3) { const q = (x[k] - X0) ** 2 + (y[k] - Y0) ** 2, w = 1 / (q + 40) ** 2; sw += w; sh += w * h[k]; if (q < bd) { bd = q; bi = k; } }
      const d = Math.sqrt(bd), o = j * this.gn + i, side = -(X0 - x[bi]) * this.tr.ty[bi] + (Y0 - y[bi]) * this.tr.tx[bi];
      let z = sh / sw - 0.55 * (1 - smooth(45, 90, d)) + smooth(50, 420, d) * hills(X0, Y0) * this.look.hill;
      if (city) {
        const f = bi / n, sea = f > 0.47 && f < 0.94;
        if (sea && side > wl[bi] + 9) z = -6; else if (!sea) z += smooth(30, 700, d) * 190 * (side > 0 ? 1 : 0.25);
        else if (side < 0) z += smooth(60, 700, d) * 60;
      }
      this.hgt[o] = z; this.near[o] = d; this.nearI[o] = bi;
    }
  }
  /** 격자가 도로보다 성겨서 비탈이 도로를 뚫고 올라오지 않도록, 벽 안쪽 둘레를 도로 높이 아래로 깎는다 */
  private carve() {
    const tr = this.tr, c = this.cell, D = tr.data;
    for (let k = 0; k < tr.n; k++) for (const sg of [1, -1]) {
      const s = k * tr.ds, W = tr.wall(s, sg) + (D.theme === 'city' ? 1.5 : 4);
      for (let q = 0; q <= W + c * 0.5; q += c * 0.5) {
        const P = tr.pos(s, sg * Math.min(q, W)), i = Math.floor((P.x - this.gx) / c), j = Math.floor((P.y - this.gy) / c);
        for (const o of [j * this.gn + i, j * this.gn + i + 1, (j + 1) * this.gn + i, (j + 1) * this.gn + i + 1]) this.hgt[o] = Math.min(this.hgt[o], D.h[k] - 0.5);
      }
    }
  }
  height(x: number, y: number) {
    const u = clamp((x - this.gx) / this.cell, 0, this.gn - 1.001), v = clamp((y - this.gy) / this.cell, 0, this.gm - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = this.hgt, o = j * this.gn + i;
    return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + this.gn] * (1 - a) + H[o + this.gn + 1] * a) * b;
  }
  /** 가장 가까운 트랙까지의 거리 */
  private clear(x: number, y: number) { const X0 = this.tr.data.x, Y0 = this.tr.data.y; let b = 1e12, i = 0; for (let k = 0; k < this.tr.n; k += 2) { const q = (X0[k] - x) ** 2 + (Y0[k] - y) ** 2; if (q < b) { b = q; i = k; } } return { d: Math.sqrt(b), i }; }

  private ground() {
    const p: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], n = this.gn, R = rng(9), city = this.tr.data.theme === 'city', c = new THREE.Color();
    for (let j = 0; j < this.gm; j++) for (let i = 0; i < n; i++) {
      const x = this.gx + i * this.cell, y = this.gy + j * this.cell, o = j * n + i; p.push(x, this.hgt[o], -y); uv.push(x / 14, y / 14);
      const far = smooth(60, 500, this.near[o]); c.set(this.look.grass).lerp(new THREE.Color(city ? '#a7b58a' : '#8aa678'), far * 0.6).multiplyScalar(0.86 + R() * 0.16); c.toArray(col, col.length);
    }
    for (let j = 0; j < this.gm - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.mesh(g, this.std({ map: X.grass(), vertexColors: true }));
    if (city) { const s = new THREE.PlaneGeometry(9000, 9000); s.rotateX(-Math.PI / 2); s.translate(0, -1.6, 0); this.mesh(s, this.std({ color: '#1c6f93', roughness: 0.16, metalness: 0.35 })); }
  }

  // ── 띠(ribbon) ───────────────────────────────────────
  /** d 가 커지는(왼쪽으로 가는) 순서로 열을 주면 앞면이 위를 본다 */
  private ribbon(cols: number, at: (i: number, c: number) => { d: number; up: number; u: number; v: number; col?: number } | null, from = 0, to = this.tr.n) {
    const tr = this.tr, p: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], ok: boolean[] = [];
    for (let i = from; i <= to; i++) {
      const s = i * tr.ds; let good = true;
      for (let c = 0; c < cols; c++) { const q = at(i, c); if (!q) { good = false; p.push(0, 0, 0); uv.push(0, 0); col.push(1, 1, 1); continue; } const P = this.p(s, q.d, q.up); p.push(P.x, P.y, P.z); uv.push(q.u, q.v); const k = q.col ?? 1; col.push(k, k, k); }
      ok.push(good);
    }
    for (let i = 0; i < to - from; i++) if (ok[i] && ok[i + 1]) for (let c = 0; c < cols - 1; c++) { const a = i * cols + c, b = a + cols; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  private road() {
    const tr = this.tr, D = tr.data, n = tr.n, at = (a: number[], i: number) => a[i % n], city = D.theme === 'city';
    // 도로: d 는 -wr → +wl. 레코드 라인 근처는 고무 때문에 어둡다
    const C = 15;
    this.mesh(this.ribbon(C, (i, c) => { const l = at(D.wl, i) + 0.1, r = at(D.wr, i) + 0.1, d = -r + ((l + r) * c) / (C - 1), s = i * tr.ds, q = Math.abs(d - at(D.line, i)); return { d, up: 0, u: d / 9, v: s / 9, col: 0.80 - 0.26 * Math.exp(-((q / 1.6) ** 2)) + 0.05 * Math.sin(s / 37) }; }), this.std({ map: X.asphalt(), vertexColors: true, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    const white = this.std({ color: '#f1f1ee', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), kerbM = this.std({ map: X.kerb(), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const shoulder = this.std({ map: X.grass(), color: city ? '#b9b6ab' : this.look.grass }); if (city) { shoulder.map = X.asphalt(); }
    for (const sg of [1, -1]) {
      const w = (i: number) => at(sg > 0 ? D.wl : D.wr, i), order = (c: number, m: number) => (sg > 0 ? c : m - 1 - c);
      this.mesh(this.ribbon(2, (i, c) => ({ d: sg * (w(i) - 0.16 + order(c, 2) * 0.2), up: 0.012, u: 0, v: 0 })), white);
      // 연석: 코너 안쪽과 출구 바깥쪽
      const on = (i: number) => { const s = i * tr.ds, k = tr.at(tr.lk, s), k2 = tr.at(tr.lk, s - 28); return k * sg > 0.0042 || k2 * sg < -0.0075; };
      this.mesh(this.ribbon(3, (i, c) => { if (!on(i) && !on(i + 1) && !on(i - 1)) return null; const q = order(c, 3); return { d: sg * (w(i) + 0.03 + q * 0.62), up: [0.015, 0.05, 0.02][q], u: (i * tr.ds) / 2.6, v: q / 2 }; }), kerbM);
      // 풀밭/갓길: 벽 너머까지
      this.mesh(this.ribbon(4, (i, c) => { const q = order(c, 4), s = i * tr.ds, wall = tr.wall(s, sg) - w(i), d = w(i) + [0, 1.4, wall, wall + 9][q]; return { d: sg * d, up: [-0.01, -0.03, -0.06, -1.6][q], u: (sg * d) / 8, v: s / 8 }; }), shoulder);
    }
  }
  private walls() {
    const tr = this.tr, city = tr.data.theme === 'city', adsM = this.std({ map: X.adWall(), side: THREE.DoubleSide, roughness: 0.7 }), arm = this.std({ map: X.armco(), side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 }), fen = new THREE.MeshBasicMaterial({ map: X.fence(), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: '#c9ced2' });
    for (const sg of [1, -1]) {
      const w = (i: number) => tr.wall(i * tr.ds, sg), jump = (i: number) => Math.abs(w(i) - w(i + 1)) > 2.5 || Math.abs(w(i) - w(i - 1)) > 2.5;
      const isAd = (i: number) => city || Math.floor(i / 30 + sg) % 3 === 0 || Math.abs(tr.k[(i + tr.n) % tr.n]) > 0.006;
      const strip = (h0: number, h1: number, len: number, filter: (i: number) => boolean) => this.ribbon(2, (i, c) => (jump(i) || !filter(i) ? null : { d: sg * (w(i) + 0.05), up: c ? h1 : h0, u: (i * tr.ds * sg) / len, v: c }));
      this.mesh(strip(-0.1, 1.05, 48, (i) => isAd(i) || isAd(i - 1)), adsM, true); this.mesh(strip(-0.1, 0.95, 6, (i) => !isAd(i) || !isAd(i + 1)), arm, true);
      const f = strip(1.0, 3.6, 3.2, (i) => city || Math.abs(tr.delta(0, i * tr.ds)) < 420 || Math.abs(tr.k[(i + tr.n) % tr.n]) > 0.008); this.mesh(f, fen, false, false).renderOrder = 2;
    }
  }
  private pit() {
    const tr = this.tr, side = tr.data.pitSide, i0 = Math.floor(tr.pitStart / tr.ds), i1 = i0 + Math.floor(tr.pitLen / tr.ds);
    const mat = this.std({ map: X.asphalt(), color: '#c4c6cc', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), w = (s: number) => tr.at(side > 0 ? tr.data.wl : tr.data.wr, s);
    this.mesh(this.ribbon(2, (i, c) => { const s = i * tr.ds, near = tr.pitWalled(s) ? w(s) + 3 : w(s), far = Math.abs(tr.pitPath(s)) + BOX_OFFSET + 3.2, q = (side > 0 ? c : 1 - c) ? Math.max(far, near) : near; return { d: side * q, up: 0.004, u: q / 9, v: s / 9 }; }, i0, i1), mat);
    const line = this.std({ color: '#f1f1ee', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    for (const off of [-PIT_HALF, PIT_HALF * 0.62]) this.mesh(this.ribbon(2, (i, c) => { const s = i * tr.ds; return tr.pitWalled(s) ? { d: tr.pitPath(s) + side * off + (c - 0.5) * 0.14, up: 0.014, u: 0, v: 0 } : null; }, i0, i1), line);
    // 피트 벽 바깥면
    this.mesh(this.ribbon(2, (i, c) => { const s = i * tr.ds; return tr.pitWalled(s) ? { d: side * (w(s) + 3.25), up: c ? 1.05 : 0, u: s / 6, v: c } : null; }, i0, i1), this.std({ color: '#d8dade', side: THREE.DoubleSide }), true);
    // 피트 건물: 박스마다 한 칸
    const conc: THREE.BufferGeometry[] = [], glass: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [], a = tr.boxS(0), b = tr.boxS(T.rules.raceSize - 1), step = tr.delta(a, b) / (T.rules.raceSize - 1);
    const put = (g: THREE.BufferGeometry, s: number, d: number, up: number) => { const q = tr.pos(s, d); g.rotateY(q.yaw); g.translate(q.x, q.h + up, -q.y); return g; };
    for (let k = 0; k < T.rules.raceSize; k++) {
      const s = tr.boxS(k), d0 = tr.pitPath(s) + side * (BOX_OFFSET + 3.2), team = TEAMS[k >> 1], L2 = step + 0.05;
      conc.push(put(new THREE.BoxGeometry(L2, 3.6, 0.5), s, d0 + side * 0.3, 5.4), put(new THREE.BoxGeometry(0.6, 3.6, 11), s - step / 2, d0 + side * 5.5, 1.8), put(new THREE.BoxGeometry(L2, 0.4, 14), s, d0 + side * 6, 7.4), put(new THREE.BoxGeometry(L2, 7.2, 0.4), s, d0 + side * 11, 3.6));
      glass.push(put(new THREE.BoxGeometry(L2 * 0.92, 1.7, 0.1), s, d0 + side * 0.0, 5.6)); dark.push(put(new THREE.BoxGeometry(L2, 0.1, 11), s, d0 + side * 5.5, 0.03), put(new THREE.BoxGeometry(L2, 3.5, 0.2), s, d0 + side * 10.6, 1.8));
      const sg = put(new THREE.BoxGeometry(L2 * 0.9, 0.62, 0.12), s, d0 + side * 0.0, 3.95); this.mesh(sg, this.std({ color: team.base, roughness: 0.5 }));
      const box = put(new THREE.BoxGeometry(6, 0.012, 2.7), s, tr.pitPath(s) + side * BOX_OFFSET, 0.02); this.mesh(box, this.std({ color: team.base, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
    }
    this.mesh(mergeGeometries(conc)!, this.std({ color: '#dfe2e6', roughness: 0.8 }), true); this.mesh(mergeGeometries(glass)!, this.std({ color: '#22384a', roughness: 0.12, metalness: 0.7 })); this.mesh(mergeGeometries(dark)!, this.std({ color: '#3a3d43' }));
  }
  private start() {
    const tr = this.tr, wl = tr.data.wl[0], wr = tr.data.wr[0], tex = X.checker(); tex.repeat.set(1, 1);
    const off = { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 };
    const put = (g: THREE.BufferGeometry, s: number, d: number, up: number) => { const q = tr.pos(s, d); g.rotateY(q.yaw); g.translate(q.x, q.h + up, -q.y); return g; };
    { const g = new THREE.PlaneGeometry(1.6, wl + wr); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, (uv.getY(i) * (wl + wr)) / 3.2); this.mesh(put(g, 0, (wl - wr) / 2, 0.02), this.std({ map: tex, ...off })); }
    // 그리드 칸
    const g: THREE.BufferGeometry[] = []; for (let i = 0; i < T.rules.raceSize; i++) { const s = tr.L - 10 - i * T.rules.gridGap, d = (i % 2 ? 1 : -1) * Math.min(tr.at(tr.data.wl, s), tr.at(tr.data.wr, s)) * 0.5; g.push(put(new THREE.BoxGeometry(0.16, 0.01, 2.6), s + 3.2, d, 0.02), put(new THREE.BoxGeometry(1.5, 0.01, 0.14), s + 2.45, d + 1.3, 0.02), put(new THREE.BoxGeometry(1.5, 0.01, 0.14), s + 2.45, d - 1.3, 0.02)); }
    this.mesh(mergeGeometries(g)!, this.std({ color: '#f4f4f0', ...off }));
    // 출발 신호 문
    const s = 9, H = 7.2, span = wl + wr + 7, mid = (wl - wr) / 2, st = [put(new THREE.BoxGeometry(0.5, H, 0.5), s, mid + span / 2, H / 2), put(new THREE.BoxGeometry(0.5, H, 0.5), s, mid - span / 2, H / 2), put(new THREE.BoxGeometry(0.9, 1.0, span), s, mid, H)];
    this.mesh(mergeGeometries(st)!, this.std({ color: '#24262b', roughness: 0.5, metalness: 0.4 }), true);
    const pan: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 5; k++) {
      const d = mid + (2 - k) * 1.35; pan.push(put(new THREE.BoxGeometry(0.3, 2.1, 1.05), s - 0.45, d, H - 1.4)); const m = new THREE.MeshBasicMaterial({ color: 0x2a0606 }); this.lights.push(m);
      const c = [0.45, -0.45].map((q) => { const o = new THREE.CircleGeometry(0.36, 20); o.rotateY(-Math.PI / 2); return put(o, s - 0.62, d, H - 1.4 + q); }); this.mesh(mergeGeometries(c)!, m, false, false);
    }
    this.mesh(mergeGeometries(pan)!, this.std({ color: '#0d0e11' }), true);
  }
  setLights(n: number) { this.lights.forEach((m, i) => m.color.setHex(i < n ? 0xff1616 : 0x2a0606)); }

  private boards() {
    const tr = this.tr, v = speedProfile(tr), n = tr.n, w = (s: number, sg: number) => tr.wall(s, sg) - 0.55;
    const post = (s: number, sg: number, tex: THREE.Texture, h = 1.1, size = 1.0) => { const d = sg * w(s, sg), q = tr.pos(s, d), g = new THREE.BoxGeometry(0.06, size, size * 0.9); g.rotateY(q.yaw); g.translate(q.x, q.h + h + size / 2, -q.y); const side = this.std({ color: '#222' }), face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }); const m = new THREE.Mesh(g, [side, face, side, side, side, side]); m.matrixAutoUpdate = false; this.group.add(m); const p = new THREE.CylinderGeometry(0.04, 0.04, h, 6); p.translate(q.x, q.h + h / 2, -q.y); this.mesh(p, side); };
    const num = Object.fromEntries([50, 100, 150].map((k) => [k, X.sign(String(k), '#f4f4f0', '#111')]));
    // 제동 표지: 시속 70 이상 줄이는 곳
    for (let i = 0; i < n; i++) if (v[i] > v[(i + 1) % n] && v[(i + n - 1) % n] <= v[i]) {
      let j = i; while (v[(j + 1) % n] < v[j % n] && j < i + n) j++; if (v[i] - v[j % n] < 70 / 3.6) continue;
      const turn = j * tr.ds, sg = tr.at(tr.lk, turn) > 0 ? -1 : 1; for (const k of [50, 100, 150]) if (k * 1.0 < (j - i) * tr.ds + 90) post(tr.wrap(turn - k), sg, num[k]);
    }
    const drs = X.sign('DRS', '#0a8f3c', '#fff'); for (const z of tr.data.drs) for (const sg of [1, -1]) post(tr.frac(z.start), sg, drs, 1.2, 1.3);
  }

  private stands() {
    const tr = this.tr, crowd = X.crowd(), seats: THREE.BufferGeometry[] = [], frame: THREE.BufferGeometry[] = [], city = tr.data.theme === 'city', v = speedProfile(tr), n = tr.n;
    const unit = (s: number, sg: number, rows: number) => {
      const base = tr.wall(s, sg) + (city ? 2.5 : 7), len = 18, q = tr.pos(s, sg * (base + rows * 0.45)), c = this.clear(q.x, q.y); const need = Math.abs(sg * (base + rows * 0.45)) - 3; if (c.d < need) return;
      const put = (g: THREE.BufferGeometry, d: number, up: number) => { const e = tr.pos(s, sg * (base + d)); g.rotateY(e.yaw + (sg > 0 ? 0 : Math.PI)); g.translate(e.x, tr.pos(s, 0).h + up, -e.y); return g; };
      // 비스듬한 관중석 한 장 + 지붕
      const dep = rows * 0.9, h = rows * 0.52, sl = new THREE.PlaneGeometry(len, Math.hypot(dep, h)); sl.rotateX(-Math.PI / 2 + Math.atan2(h, dep)); const uv = sl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.6 + (s % 7) / 7, (uv.getY(i) * rows) / 16);
      seats.push(put(sl, dep / 2, 1.4 + h / 2)); frame.push(put(new THREE.BoxGeometry(len, 1.4, 0.3), 0, 0.7), put(new THREE.BoxGeometry(len, h + 1.6, 0.3), dep + 0.1, (h + 1.6) / 2)); for (const x of [-len / 2, len / 2]) { const sh = new THREE.BoxGeometry(0.25, h + 1.2, dep); sh.translate(x, 0, 0); frame.push(put(sh, dep / 2, (h + 1.2) / 2 - 0.6)); }
      if (rows > 11) { const r = new THREE.BoxGeometry(len, 0.25, dep * 0.85); r.rotateX(0.08); frame.push(put(r, dep * 0.62, h + 5.2)); for (const x of [-len / 2.2, len / 2.2]) { const p = new THREE.BoxGeometry(0.25, 5, 0.25); p.translate(x, 0, 0); frame.push(put(p, dep, h + 2.8)); } }
    };
    const opp = -tr.data.pitSide; for (let s = -230; s < 230; s += 18.4) if (Math.abs(tr.at(tr.k, s)) < 0.006) unit(s, opp, city ? 9 : 16);
    for (let i = 0; i < n; i++) { let m = v[i] < 58; for (let j = -40; j <= 40 && m; j++) if (v[(i + j + n) % n] < v[i]) m = false; if (!m) continue; const s = i * tr.ds, sg = tr.lk[i] > 0 ? -1 : 1; for (const o of [-75, -56.6, -38.2, 46, 64.4]) if (Math.abs(tr.at(tr.k, s + o)) < 0.012 && tr.pitPos(tr.wrap(s + o)) < 0) unit(tr.wrap(s + o), sg, 10); }
    if (!seats.length) return;
    this.mesh(mergeGeometries(seats)!, this.std({ map: crowd, side: THREE.DoubleSide }), true); this.mesh(mergeGeometries(frame)!, this.std({ color: '#c9ced6', roughness: 0.7 }), true);
  }

  private trees() {
    const tr = this.tr, R = rng(21), look = this.look, blob = (y: number, r: number, x = 0, z = 0) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.28 * Math.abs(Math.sin(p.getX(i) * 5.1 + p.getY(i) * 7.7 + p.getZ(i) * 3.3)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.92, p.getZ(i) * k); } g.translate(x, y, z); return g; };
    const tint = (g: THREE.BufferGeometry, a: string, b: string) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), A = new THREE.Color(a), B = new THREE.Color(b), q = new THREE.Color(); g.computeBoundingBox(); const { min, max } = g.boundingBox!; for (let i = 0; i < p.count; i++) q.copy(A).lerp(B, (p.getY(i) - min.y) / (max.y - min.y)).toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
    const trunk = (h: number, r: number) => tint(new THREE.CylinderGeometry(r * 0.7, r, h, 5).translate(0, h / 2, 0), '#4a3a2b', '#5d4a37');
    const broad = mergeGeometries([trunk(3, 0.28), tint(mergeGeometries([blob(5.2, 2.6), blob(6.8, 2.0, 0.9, 0.5), blob(4.8, 1.9, -1.4, 0.8), blob(5.0, 1.8, 0.6, -1.6)])!, '#2f4a20', '#7c9c48')])!, cone = mergeGeometries([trunk(2, 0.25), ...[[2.6, 4.4, 3.2], [2.0, 3.8, 5.6], [1.35, 3.4, 8.0]].map(([r, h, y]) => tint(new THREE.ConeGeometry(r, h, 8).translate(0, y, 0), '#1c3524', '#4c6e47'))])!;
    broad.computeVertexNormals(); cone.computeVertexNormals();
    const spots: { m: THREE.Matrix4; c: boolean; k: number; x: number; y: number }[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), city = tr.data.theme === 'city'; let guard = 0;
    while (spots.length < look.trees && guard++ < look.trees * 9) {
      // 트랙 둘레에 몰아서 심는다
      const s = R() * tr.L, sg = R() < 0.5 ? 1 : -1, d = sg * (tr.wall(s, sg) + (city ? 5 : 9) + R() ** 2.2 * 330), P = tr.pos(s, d), c = this.clear(P.x, P.y), w = Math.max(tr.wall(c.i * tr.ds, 1), tr.wall(c.i * tr.ds, -1));
      if (c.d < w + 6 || Math.abs(tr.delta(0, s)) < 280 && Math.abs(d) < 60) continue; if (Math.sin(P.x / 70) + Math.sin(P.y / 83 + 1.7) < (tr.data.theme === 'forest' ? -1.2 : -0.35)) continue;
      const h = this.height(P.x, P.y); if (city && h < 0.5) continue; const k = 0.75 + R() * 0.75; q.setFromAxisAngle(up, R() * 6.28);
      spots.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(P.x, h - 0.2, -P.y), q, new THREE.Vector3(k, k * (0.85 + R() * 0.4), k)), c: R() < look.conifer, k: 0.8 + R() * 0.4, x: P.x, y: P.y });
    }
    // 타일로 나눠 화면 밖은 그리지 않는다
    const tile = new Map<string, typeof spots>(); for (const s of spots) { const k = `${s.c}|${Math.floor(s.x / 420)}|${Math.floor(s.y / 420)}`; (tile.get(k) ?? tile.set(k, []).get(k)!).push(s); }
    const mat = this.std({ vertexColors: true, roughness: 1 }), col = new THREE.Color();
    for (const l of tile.values()) { const m = new THREE.InstancedMesh(l[0].c ? cone : broad, mat, l.length); l.forEach((s, i) => { m.setMatrixAt(i, s.m); m.setColorAt(i, col.setRGB(s.k * 1.02, s.k, s.k * 0.94)); }); m.castShadow = true; m.computeBoundingSphere(); this.group.add(m); }
  }

  /** 모나코: 건물, 터널, 요트 */
  private city() {
    const tr = this.tr, R = rng(33), geo: THREE.BufferGeometry[] = [], roofs: THREE.BufferGeometry[] = [], pal = ['#f0dfc0', '#e9c9a4', '#f3e8d6', '#e3b79b', '#f6efe3', '#ddc3a8', '#edd6b8'].map((c) => new THREE.Color(c)), placed: { x: number; y: number; r: number }[] = [];
    const house = (x: number, y: number, yaw: number, w: number, d: number, h: number, y0: number) => {
      const r = Math.hypot(w, d) / 2; if (placed.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < ((p.r + r) * 0.72) ** 2)) return; placed.push({ x, y, r });
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), uv = g.attributes.uv, nrm = g.attributes.normal, c = pal[Math.floor(R() * pal.length)], col = new Float32Array(uv.count * 3);
      for (let i = 0; i < uv.count; i++) { const side = Math.abs(nrm.getY(i)) < 0.5, W = Math.abs(nrm.getX(i)) > 0.5 ? d : w; uv.setXY(i, side ? (uv.getX(i) * Math.round(W / 3.2)) / 4 : 0.01, side ? (uv.getY(i) * Math.round(h / 3.2)) / 4 : 0.01); c.toArray(col, i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.rotateY(yaw); g.translate(x, y0 + h / 2 - 2, -y); geo.push(g);
      const f = new THREE.BoxGeometry(w + 0.8, 0.7, d + 0.8); f.rotateY(yaw); f.translate(x, y0 + h - 1.8, -y); roofs.push(f);
    };
    const sea = (s: number) => { const f = s / tr.L; return f > 0.47 && f < 0.94; };
    for (const sg of [1, -1]) for (let s = 0; s < tr.L; s += 12) {
      if (sg > 0 && sea(s)) continue; if (sg === tr.data.pitSide && tr.pitPos(s) >= 0) continue; if (Math.abs(tr.delta(0, s)) < 250 && sg !== tr.data.pitSide && R() < 0.0) continue;
      const w = 13 + R() * 9, d = 11 + R() * 6, stand = Math.abs(tr.delta(0, s)) < 250 ? 14 : 0, off = tr.wall(s, sg) + 4.5 + stand + d / 2, P = tr.pos(s, sg * off), c = this.clear(P.x, P.y); if (c.d < 6.3 + 3.5 + d / 2) continue;
      house(P.x, P.y, P.yaw, w, d, 13 + R() * 22, P.h);
    }
    for (let i = 0; i < 900; i++) { // 언덕 위 집들
      const s = R() * tr.L, sg = R() < 0.6 ? 1 : -1, P = tr.pos(s, sg * (40 + R() ** 1.4 * 420)), c = this.clear(P.x, P.y), h = this.height(P.x, P.y); if (c.d < 30 || h < 1) continue; house(P.x, P.y, R() * 3, 12 + R() * 12, 11 + R() * 9, 12 + R() * (R() < 0.12 ? 60 : 20), h);
    }
    this.mesh(mergeGeometries(geo)!, this.std({ map: X.facade(), vertexColors: true, roughness: 0.85 }), true); this.mesh(mergeGeometries(roofs)!, this.std({ color: '#b5674a' }), true);
    // 터널
    const a = Math.floor(0.535 * tr.n), b = Math.floor(0.6 * tr.n), H = 5.6, W = (i: number, sg: number) => tr.wall(i * tr.ds, sg);
    const wall = this.std({ color: '#b9b4a8', side: THREE.DoubleSide, roughness: 0.8 });
    this.mesh(this.ribbon(2, (i, c) => ({ d: c ? W(i, 1) + 1 : -W(i, -1) - 0.4, up: H, u: 0, v: 0 }), a, b), wall, true); this.mesh(this.ribbon(2, (i, c) => ({ d: -W(i, -1) - 0.2, up: c ? H : 1, u: 0, v: 0 }), a, b), wall, true);
    this.mesh(this.ribbon(2, (i, c) => ({ d: c ? W(i, 1) + 1 : -W(i, -1) - 0.4, up: H + 1.2, u: 0, v: 0 }), a, b), this.std({ color: '#cfc7b4', side: THREE.DoubleSide }), true);
    const lamp = new THREE.MeshBasicMaterial({ color: '#ffe9bd', side: THREE.DoubleSide }); for (const d of [-2.6, 2.6]) this.mesh(this.ribbon(2, (i, c) => (i % 3 ? { d: d + (c - 0.5) * 0.5, up: H - 0.06, u: 0, v: 0 } : null), a, b), lamp, false, false);
    const pil: THREE.BufferGeometry[] = []; for (let i = a; i < b; i += 2) { const P = tr.pos(i * tr.ds, W(i, 1) + 0.7), g = new THREE.BoxGeometry(0.7, H, 0.7); g.rotateY(P.yaw); g.translate(P.x, P.h + H / 2, -P.y); pil.push(g); } this.mesh(mergeGeometries(pil)!, wall, true);
    // 요트
    const hull = new THREE.Shape([[-8, -2.2], [5, -2.2], [10, 0], [5, 2.2], [-8, 2.2]].map(([x, y]) => new THREE.Vector2(x, y))), hg = new THREE.ExtrudeGeometry(hull, { depth: 2.4, bevelEnabled: false }); hg.rotateX(-Math.PI / 2);
    const cab = [new THREE.BoxGeometry(9, 1.6, 3.4).translate(-1.5, 3.2, 0), new THREE.BoxGeometry(5, 1.4, 2.8).translate(-2.5, 4.7, 0)].map((g) => g.toNonIndexed()), yacht = mergeGeometries([hg.index ? hg.toNonIndexed() : hg, ...cab])!;
    const at: THREE.Matrix4[] = []; for (let i = 0; i < 400 && at.length < 70; i++) { const s = (0.5 + R() * 0.42) * tr.L, P = tr.pos(s, tr.at(tr.data.wl, s) + 26 + R() * 190); if (this.clear(P.x, P.y).d < 26 || this.height(P.x, P.y) > -3) continue; const k = 0.7 + R() * 1.3; at.push(new THREE.Matrix4().compose(new THREE.Vector3(P.x, -1.9, -P.y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), P.yaw + Math.PI / 2 + (R() - 0.5) * 0.3), new THREE.Vector3(k, k, k))); }
    if (at.length) { const m = new THREE.InstancedMesh(yacht, this.std({ color: '#f7f9fb', roughness: 0.35 }), at.length); at.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere(); this.group.add(m); }
  }
}
