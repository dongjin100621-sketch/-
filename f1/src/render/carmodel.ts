import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Team } from '../sim/people';
import type { Compound } from '../sim/tuning';

/** 코드로 빚는 저폴리 F1 차. 앞쪽이 +X, 위가 +Y, 왼쪽이 -Z. 원점은 무게중심 아래 바닥. */
export const AXLE = { f: 1.962, r: -1.638, trackF: 0.8, trackR: 0.76, radius: 0.36 };
export const TYRE_COLOR: Record<Compound, string> = { S: '#ff2b2b', M: '#ffd400', H: '#f4f4f4' };
type Ring = [x: number, w: number, yb: number, yt: number, e?: number, z?: number];

/** 단면(초타원)을 이어 붙인다. uv 는 [u0..u1] 앞뒤, [v0..v1] 둘레(아래→왼쪽→위→오른쪽) */
function loft(rings: Ring[], seg: number, uv: [number, number, number, number], mirror = false, sub = 4) {
  const R: number[][] = [];
  const get = (i: number, k: number) => (rings[Math.max(0, Math.min(rings.length - 1, i))][k] as number) ?? (k === 4 ? 2.6 : 0);
  for (let i = 0; i < rings.length - 1; i++) for (let q = 0; q < sub; q++) {
    const t = q / sub; R.push([0, 1, 2, 3, 4, 5].map((k) => {
      const a = get(i - 1, k), b = get(i, k), c = get(i + 1, k), d = get(i + 2, k);
      return k === 0 ? b + (c - b) * t : 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    }));
  }
  R.push([0, 1, 2, 3, 4, 5].map((k) => get(rings.length - 1, k)));
  const p: number[] = [], t: number[] = [], idx: number[] = [], x0 = R[0][0], x1 = R[R.length - 1][0];
  for (const [x, w, yb, yt, e, z] of R) for (let j = 0; j <= seg; j++) {
    const a = (j / seg) * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a), f = (q: number) => Math.sign(q) * Math.abs(q) ** (2 / e);
    p.push(x, (yb + yt) / 2 + (f(c) * (yt - yb)) / 2, (mirror ? 1 : -1) * (z + f(s) * w));
    t.push(uv[0] + ((x - x0) / (x1 - x0)) * (uv[1] - uv[0]), uv[2] + (j / seg) * (uv[3] - uv[2]));
  }
  const n = seg + 1;
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * n + j, b = a + n; if (mirror) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  for (const [r, flip] of [[0, false], [R.length - 1, true]] as const) { // 양 끝 막기
    const base = p.length / 3, q = R[r]; p.push(q[0], (q[2] + q[3]) / 2, (mirror ? 1 : -1) * q[5]); t.push(uv[r ? 1 : 0], (uv[2] + uv[3]) / 2);
    for (let j = 0; j < seg; j++) { const a = r * n + j; if (flip !== mirror) idx.push(base, a + 1, a); else idx.push(base, a, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const flat = (g: THREE.BufferGeometry, u: number, v: number) => { const a = g.attributes.uv ?? new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2); for (let i = 0; i < a.count; i++) a.setXY(i, u, v); g.setAttribute('uv', a); return g; };
const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rz = 0, ry = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return g; };
const rod = (a: [number, number, number], b: [number, number, number], r: number, flatK = 1) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.scale(1, 1, flatK); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...A.add(B).multiplyScalar(0.5).toArray()); return g;
};
/** 날개 한 장: 폭 방향으로 휘고 끝에서 올라가는 얇은 판 */
function blade(span: number, x: number, y: number, chord: number, tilt: number, sweep: number, lift: number, dip = 0) {
  const p: number[] = [], idx: number[] = [], N = 16, th = 0.014;
  for (let i = 0; i <= N; i++) {
    const q = (i / N) * 2 - 1, z = q * span, a = Math.abs(q), xx = x - sweep * a * a, yy = y + lift * a ** 3 - dip * Math.max(0, 1 - (a * 3) ** 2), c = Math.cos(tilt), s = Math.sin(tilt);
    for (const [u, v] of [[0, 0], [chord, 0], [chord, th], [0, th]]) p.push(xx - u * c - v * s, yy + u * s + v * c, z);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, a + 4, b, b, a + 4, b + 4); }
  for (const [o, f] of [[0, 1], [N * 4, 0]]) idx.push(...(f ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); const h = g.toNonIndexed(); h.computeVertexNormals();
  h.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(h.attributes.position.count * 2), 2)); return h;
}

const ACC = [0.02, 0.985] as const, BASE = [0.5, 0.985] as const; // 텍스처 아래쪽 단색 칸
interface Parts { paint: THREE.BufferGeometry; carbon: THREE.BufferGeometry; flap: THREE.BufferGeometry; wheelF: THREE.BufferGeometry; wheelR: THREE.BufferGeometry; ringF: THREE.BufferGeometry; ringR: THREE.BufferGeometry; helmet: THREE.BufferGeometry; visor: THREE.BufferGeometry; light: THREE.BufferGeometry }
let cache: Parts | null = null;

function parts(): Parts {
  if (cache) return cache;
  const paint: THREE.BufferGeometry[] = [], carbon: THREE.BufferGeometry[] = [];
  // 노즈와 서바이벌 셀 → 콕핏 뒤까지
  paint.push(loft([[3.02, 0.09, 0.2, 0.27, 2.2], [2.86, 0.135, 0.17, 0.32, 2.4], [2.4, 0.165, 0.19, 0.42, 2.6], [1.95, 0.2, 0.2, 0.52, 3], [1.4, 0.24, 0.19, 0.6, 3.2], [0.85, 0.33, 0.15, 0.655, 3.4], [0.45, 0.38, 0.13, 0.66, 3.6], [0, 0.38, 0.12, 0.66, 3.6], [-0.4, 0.33, 0.12, 0.66, 3.2]], 28, [0, 1, 0, 0.31]));
  // 에어박스와 엔진 커버
  paint.push(loft([[-0.13, 0.13, 0.62, 0.985, 2.6], [-0.3, 0.17, 0.5, 1.0, 2.5], [-0.7, 0.24, 0.35, 0.93, 2.2], [-1.2, 0.25, 0.25, 0.79, 2], [-1.7, 0.17, 0.24, 0.62, 2], [-2.12, 0.085, 0.27, 0.46, 2]], 24, [0, 1, 0.33, 0.64]));
  // 샤크 핀
  { const s = new THREE.Shape([[-0.75, 0.88], [-1.95, 0.5], [-2.02, 0.74], [-1.5, 0.86]].map(([x, y]) => new THREE.Vector2(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }); g.translate(0, 0, -0.006); paint.push(flat(g.index ? g.toNonIndexed() : g, ...BASE)); }
  // 사이드포드 (아래가 파인 모양)
  for (const m of [false, true]) paint.push(loft([[0.62, 0.2, 0.36, 0.6, 4, 0.53], [0.45, 0.25, 0.31, 0.625, 3.6, 0.54], [0.05, 0.27, 0.25, 0.62, 3, 0.53], [-0.5, 0.25, 0.17, 0.55, 2.7, 0.48], [-1.1, 0.19, 0.12, 0.4, 2.4, 0.37], [-1.6, 0.1, 0.11, 0.26, 2.2, 0.27]], 20, m ? [0, 1, 0.97, 0.67] : [0, 1, 0.67, 0.97], m));
  // 흡기구·콕핏 구멍 (검정)
  for (const z of [-0.53, 0.53]) carbon.push(box(0.618, 0.49, z, 0.012, 0.17, 0.33));
  carbon.push(box(-0.126, 0.86, 0, 0.012, 0.17, 0.17));
  { const g = new THREE.CylinderGeometry(0.255, 0.2, 0.05, 20); g.scale(1.75, 1, 1); g.translate(0.17, 0.645, 0); carbon.push(g); }
  // 헤드레스트 둘레
  for (const z of [-0.2, 0.2]) carbon.push(box(-0.1, 0.69, z, 0.34, 0.09, 0.09, 0, z > 0 ? -0.1 : 0.1));
  // 바닥판·디퓨저
  { const o = [[1.05, 0.3], [0.78, 0.62], [0.5, 0.79], [-0.9, 0.79], [-1.15, 0.7], [-1.3, 0.5], [-2.0, 0.5]]; const s = new THREE.Shape([...o.map(([x, z]) => new THREE.Vector2(x, z)), ...o.reverse().map(([x, z]) => new THREE.Vector2(x, -z))]); const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, 0.045, 0); carbon.push(g); }
  carbon.push(box(-1.98, 0.17, 0, 0.42, 0.02, 0.98, -0.5)); for (const z of [-0.49, -0.25, 0, 0.25, 0.49]) carbon.push(box(-1.98, 0.13, z, 0.42, 0.18, 0.012));
  for (const z of [-0.79, 0.79]) carbon.push(box(-0.2, 0.09, z, 1.4, 0.07, 0.012)); // 바닥 옆날
  for (const m of [-1, 1]) for (let i = 0; i < 3; i++) carbon.push(box(0.92 - i * 0.05, 0.13, m * (0.34 + i * 0.13), 0.4, 0.15, 0.01, 0, m * -0.25));
  // 앞날개 네 장
  const fw = (n: number) => blade(0.95, 3.12 - n * 0.115, 0.075 + n * 0.035, 0.135, 0.12 + n * 0.13, 0.16, 0.03 + n * 0.02, n < 2 ? 0 : 0.05);
  carbon.push(fw(0)); for (const n of [1, 2]) paint.push(flat(fw(n), ...BASE)); paint.push(flat(fw(3), ...ACC));
  for (const m of [-1, 1]) { const s = new THREE.Shape([[3.02, 0.05], [2.42, 0.05], [2.46, 0.24], [2.62, 0.3], [2.9, 0.2]].map(([x, y]) => new THREE.Vector2(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false }); g.translate(0, 0, m * 0.95 - 0.007); paint.push(flat(g.index ? g.toNonIndexed() : g, ...ACC)); }
  for (const z of [-0.09, 0.09]) carbon.push(box(2.86, 0.15, z, 0.16, 0.1, 0.012));
  // 뒷날개
  paint.push(flat(blade(0.5, -2.02, 0.79, 0.26, 0.16, -0.03, 0.05), ...BASE));
  for (const m of [-1, 1]) {
    const s = new THREE.Shape(); s.moveTo(-1.98, 0.42); s.lineTo(-2.3, 0.4); s.quadraticCurveTo(-2.42, 0.55, -2.44, 0.98); s.lineTo(-2.06, 0.94); s.quadraticCurveTo(-1.94, 0.86, -1.96, 0.7); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false, curveSegments: 5 }); g.translate(0, 0, m * 0.5 - 0.007); paint.push(flat(g.index ? g.toNonIndexed() : g, ...BASE));
    paint.push(flat(box(-2.25, 0.93, m * 0.509, 0.3, 0.035, 0.006), ...ACC));
  }
  carbon.push(blade(0.49, -1.98, 0.42, 0.13, 0.25, 0, 0), blade(0.49, -2.08, 0.48, 0.12, 0.5, 0, 0)); for (const z of [-0.06, 0.06]) carbon.push(box(-2.1, 0.62, z, 0.05, 0.42, 0.012, 0.15));
  // 헤일로
  { const c = (pts: number[][]) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...(q as [number, number, number])))), 22, 0.026, 7); carbon.push(c([[-0.28, 0.76, -0.27], [-0.05, 0.86, -0.28], [0.28, 0.885, -0.22], [0.46, 0.885, 0], [0.28, 0.885, 0.22], [-0.05, 0.86, 0.28], [-0.28, 0.76, 0.27]]), c([[0.46, 0.885, 0], [0.56, 0.8, 0], [0.68, 0.64, 0]])); }
  // 거울, 카메라, 서스펜션
  for (const m of [-1, 1]) {
    paint.push(flat(box(0.62, 0.715, m * 0.52, 0.07, 0.065, 0.19, 0, m * 0.2).toNonIndexed(), ...ACC)); carbon.push(rod([0.62, 0.69, m * 0.46], [0.62, 0.62, m * 0.33], 0.008));
    for (const [x, x2, y, y2] of [[2.12, 1.96, 0.46, 0.5], [1.72, 1.96, 0.44, 0.5], [2.16, 1.96, 0.25, 0.22], [1.68, 1.96, 0.24, 0.22], [1.9, 1.96, 0.24, 0.48]]) carbon.push(rod([x, y, m * 0.19], [x2, y2, m * 0.68], 0.014, 2.2));
    for (const [x, x2, y, y2] of [[-1.3, -1.64, 0.44, 0.5], [-1.9, -1.64, 0.42, 0.5], [-1.25, -1.64, 0.22, 0.2], [-1.92, -1.64, 0.22, 0.2], [-1.64, -1.64, 0.36, 0.36]]) carbon.push(rod([x, y, m * 0.14], [x2, y2, m * 0.6], 0.016, 2));
  }
  carbon.push(box(-0.34, 1.035, 0, 0.12, 0.05, 0.2));
  // DRS 플랩: 뒤쪽 끝을 축으로 연다 (로컬 원점이 경첩)
  const flap = flat(blade(0.49, 0.2, -0.1, 0.24, 0.52, -0.02, 0.0), ...ACC);

  const wheel = (w: number) => {
    const r = AXLE.radius, h = w / 2, prof = [[0.235, -h * 0.9], [0.3, -h], [r - 0.03, -h * 0.97], [r - 0.006, -h * 0.82], [r, -h * 0.55], [r, h * 0.55], [r - 0.006, h * 0.82], [r - 0.03, h * 0.97], [0.3, h], [0.235, h * 0.9]].map(([a, b]) => new THREE.Vector2(a, b));
    const t = new THREE.LatheGeometry(prof, 28); t.rotateX(Math.PI / 2);
    const paintC = (g: THREE.BufferGeometry, c: number) => { const k = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) k.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
    const list = [paintC(t, 0x151517)];
    for (const m of [-1, 1]) {
      const d = new THREE.CircleGeometry(0.24, 24); if (m < 0) d.rotateY(Math.PI); d.translate(0, 0, m * h * 0.86); list.push(paintC(d, 0x2b2c31));
      for (let i = 0; i < 9; i++) { const b = new THREE.BoxGeometry(0.17, 0.02, 0.012); b.translate(0.14, 0, m * h * 0.88); b.rotateZ((i / 9) * Math.PI * 2); list.push(paintC(b, 0x55575e)); }
      const hub = new THREE.CylinderGeometry(0.04, 0.045, 0.03, 10); hub.rotateX(Math.PI / 2); hub.translate(0, 0, m * h * 0.9); list.push(paintC(hub, 0xb8bcc4));
    }
    const g = mergeGeometries(list)!;
    const ring = (m: number) => { const q = new THREE.RingGeometry(0.29, 0.318, 32, 1, 0.25, Math.PI * 0.8), q2 = new THREE.RingGeometry(0.29, 0.318, 32, 1, Math.PI + 0.25, Math.PI * 0.8), R = mergeGeometries([q, q2])!; if (m < 0) R.rotateY(Math.PI); R.translate(0, 0, m * (h + 0.003)); return R; };
    return { g, ring: mergeGeometries([ring(-1), ring(1)])! };
  };
  const f = wheel(0.31), r = wheel(0.4);
  const helmet = new THREE.SphereGeometry(0.135, 20, 14); helmet.scale(1.12, 1.05, 0.95); helmet.translate(0.06, 0.755, 0);
  const visor = new THREE.SphereGeometry(0.138, 16, 6, Math.PI * 0.62, Math.PI * 0.76, Math.PI * 0.36, Math.PI * 0.2); visor.scale(1.12, 1.05, 0.95); visor.translate(0.062, 0.755, 0);
  const norm = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); if (!q.attributes.uv) flat(q, 0, 0); return q; }))!;
  cache = { paint: norm(paint), carbon: norm(carbon), flap, wheelF: f.g, wheelR: r.g, ringF: f.ring, ringR: r.ring, helmet, visor, light: box(-2.13, 0.3, 0, 0.02, 0.1, 0.07) };
  return cache;
}

/** 팀 색으로 칠한 도장 텍스처. 세로 0~.31 노즈, .33~.64 엔진 커버, .67~.97 사이드포드, .97~1 단색 칸 */
function livery(t: Team, num: number, hi: boolean) {
  const S = hi ? 1024 : 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!; g.scale(S, S);
  // 캔버스 위쪽이 v=1 이므로 뒤집어서 그린다
  g.translate(0, 1); g.scale(1, -1);
  g.fillStyle = t.base; g.fillRect(0, 0, 1, 1);
  const poly = (col: string, p: number[]) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  // 노즈: 위쪽 중심 v=.155
  poly(t.accent, [0, 0, 0.13, 0, 0.09, 0.155, 0.13, 0.31, 0, 0.31]); poly(t.dark, [0, 0, 1, 0, 1, 0.035, 0.45, 0.028, 0.2, 0.01]); poly(t.dark, [0, 0.31, 1, 0.31, 1, 0.275, 0.45, 0.282, 0.2, 0.3]);
  for (const m of [-1, 1]) { const v = (q: number) => 0.155 + m * q; poly(t.accent, [0.4, v(0.105), 0.95, v(0.075), 0.95, v(0.09), 0.45, v(0.12)]); }
  // 엔진 커버: v=.33~.64, 위쪽 .485
  for (const m of [-1, 1]) { const v = (q: number) => 0.485 + m * q; poly(t.dark, [0.0, v(0.155), 1, v(0.155), 1, v(0.02), 0.62, v(0.06), 0.35, v(0.115)]); poly(t.accent, [0.35, v(0.115), 0.62, v(0.06), 1, v(0.02), 1, v(0.0), 0.6, v(0.045), 0.33, v(0.105)]); }
  poly(t.accent, [0, 0.45, 0.07, 0.45, 0.07, 0.52, 0, 0.52]);
  // 사이드포드: v=.67~.97, 바깥 옆면 ≈ .745, 위 .82
  poly(t.dark, [0, 0.67, 1, 0.67, 1, 0.76, 0.5, 0.715, 0, 0.7]); poly(t.accent, [0, 0.7, 0.5, 0.715, 1, 0.76, 1, 0.785, 0.5, 0.728, 0, 0.71]);
  g.fillStyle = t.accent; g.fillRect(0, 0.972, 0.25, 0.03); g.fillStyle = t.base; g.fillRect(0.25, 0.972, 0.75, 0.03);
  const text = (s: string, u: number, v: number, h: number, rot: number, fl: boolean, sx: number, col: string) => { g.save(); g.translate(u, v); g.rotate(rot); g.scale(sx, fl ? 1 : -1); g.font = `italic 700 ${h}px "Titillium Web", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); };
  const lum = parseInt(t.base.slice(1, 3), 16) * 0.3 + parseInt(t.base.slice(3, 5), 16) * 0.59 + parseInt(t.base.slice(5, 7), 16) * 0.11, ink = lum > 140 ? t.dark : '#ffffff';
  // u 는 앞→뒤. 왼쪽 옆면은 앞이 왼쪽이므로 정방향, 오른쪽 옆면은 좌우를 뒤집는다
  text(String(num), 0.3, 0.485 - 0.075, 0.075, 0, false, 0.55, ink); text(String(num), 0.3, 0.485 + 0.075, 0.075, 0, true, -0.55, ink);
  text(String(num), 0.3, 0.155, 0.055, Math.PI / 2, false, 1.3, ink);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}

const carbonMat = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.55, metalness: 0.25 });
const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });
const blurMat = new THREE.MeshStandardMaterial({ color: 0x33353b, roughness: 0.5, metalness: 0.3, transparent: true, opacity: 0 });
const visorMat = new THREE.MeshStandardMaterial({ color: 0x0a0b0e, roughness: 0.12, metalness: 0.8 });
void blurMat;

export class CarModel {
  readonly root = new THREE.Group(); readonly body = new THREE.Group();
  private flap: THREE.Mesh; private wheels: { hub: THREE.Group; spin: THREE.Group; front: boolean }[] = [];
  private ring = new THREE.MeshBasicMaterial({ color: '#fff' }); private light = new THREE.MeshBasicMaterial({ color: 0x300505 });
  private spin = 0; private flapA = 0; private tex: THREE.Texture; private mats: THREE.Material[] = [];
  readonly helmet: THREE.Mesh; readonly visor: THREE.Mesh;
  constructor(team: Team, num: number, hero: boolean, second = false) {
    const p = parts(); this.tex = livery(team, num, hero);
    const paint = hero ? new THREE.MeshPhysicalMaterial({ map: this.tex, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 }) : new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.3, metalness: 0.2 });
    const hm = new THREE.MeshStandardMaterial({ color: second ? team.accent : '#f5f5f5', roughness: 0.25 });
    this.mats.push(paint, hm, this.ring, this.light);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = this.body, cast = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = hero; to.add(q); return q; };
    add(p.paint, paint); add(p.carbon, carbonMat); this.helmet = add(p.helmet, hm); this.visor = add(p.visor, visorMat, this.body, false); add(p.light, this.light, this.body, false);
    this.flap = add(p.flap, paint); this.flap.position.set(-2.4, 0.965, 0);
    for (const [x, z, front] of [[AXLE.f, -AXLE.trackF, true], [AXLE.f, AXLE.trackF, true], [AXLE.r, -AXLE.trackR, false], [AXLE.r, AXLE.trackR, false]] as [number, number, boolean][]) {
      const hub = new THREE.Group(), spin = new THREE.Group(); hub.position.set(x, AXLE.radius, z); hub.add(spin); add(front ? p.wheelF : p.wheelR, wheelMat, spin); add(front ? p.ringF : p.ringR, this.ring, spin, false); this.root.add(hub); this.wheels.push({ hub, spin, front });
    }
    this.root.add(this.body); if (hero) this.addWheel();
  }
  /** 운전석 시점용 운전대. 플레이어 차에만 단다 */
  private wheelHub: THREE.Group | null = null; private dash: { g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; last: string } | null = null;
  private addWheel() {
    const w = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.6 }), c = document.createElement('canvas'); c.width = 128; c.height = 72; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const put = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(g, m); w.add(q); };
    const grip = (z: number) => { const g = new THREE.CapsuleGeometry(0.017, 0.085, 4, 8); g.translate(-0.012, -0.005, z); return g; };
    put(new THREE.BoxGeometry(0.022, 0.1, 0.2), dark); put(grip(0.122), dark); put(grip(-0.122), dark);
    const s = new THREE.PlaneGeometry(0.1, 0.056); s.rotateY(-Math.PI / 2); s.translate(-0.0125, 0.014, 0); put(s, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    [0xff3b30, 0x2fe06b, 0xffd400, 0x33a7ff].forEach((k, i) => { const b = new THREE.SphereGeometry(0.0065, 8, 6); b.translate(-0.012, i < 2 ? 0.03 : -0.03, i % 2 ? 0.078 : -0.078); put(b, new THREE.MeshBasicMaterial({ color: k })); });
    w.position.set(0.52, 0.7, 0); w.rotation.order = 'ZXY'; w.rotation.z = -0.25; this.body.add(w); this.wheelHub = w; this.dash = { g: c.getContext('2d')!, tex, last: '' }; this.mats.push(dark);
  }
  /** 운전대 화면: 기어와 속도 */
  readout(gear: string, kmh: number, lit: number) {
    const d = this.dash; if (!d) return; const key = `${gear}|${kmh}|${Math.round(lit * 10)}`; if (key === d.last) return; d.last = key; const g = d.g;
    g.fillStyle = '#05060a'; g.fillRect(0, 0, 128, 72); for (let i = 0; i < 10; i++) { g.fillStyle = i < lit * 10 ? (i < 4 ? '#2fe06b' : i < 7 ? '#ff2b2b' : '#33a7ff') : '#20232b'; g.fillRect(4 + i * 12, 4, 10, 8); }
    g.fillStyle = '#ffd400'; g.font = '700 50px "Titillium Web", sans-serif'; g.textAlign = 'center'; g.fillText(gear, 34, 62); g.fillStyle = '#fff'; g.font = '700 28px "Titillium Web", sans-serif'; g.fillText(String(kmh), 90, 52); d.tex.needsUpdate = true;
  }
  /** 내보낼 때 엔진에서 찾기 쉽도록 노드 이름을 붙인다 */
  name() { this.body.name = 'Body'; this.flap.name = 'DrsFlap'; ['FL', 'FR', 'RL', 'RR'].forEach((n, i) => { this.wheels[i].hub.name = `Hub_${n}`; this.wheels[i].spin.name = `Wheel_${n}`; }); }
  setTyre(c: Compound) { this.ring.color.set(TYRE_COLOR[c]); }
  update(dt: number, o: { vx: number; steer: number; drs: boolean; harvest: boolean; ax: number; ay: number; time: number; lock: number }) {
    this.spin -= (o.vx / AXLE.radius) * dt * (o.lock > 0.3 ? 0.1 : 1);
    for (const w of this.wheels) { w.spin.rotation.z = this.spin; if (w.front) w.hub.rotation.y = o.steer; }
    if (this.wheelHub) this.wheelHub.rotation.x = -o.steer * 5;
    this.flapA += ((o.drs ? 1 : 0) - this.flapA) * Math.min(1, dt * 12); this.flap.rotation.z = this.flapA * 0.55;
    this.light.color.setHex(o.harvest && Math.floor(o.time * 8) % 2 ? 0xff1a1a : 0x3a0505);
    // 차체 기울기: 제동하면 앞으로, 코너에서 바깥으로 아주 조금
    this.body.rotation.z += (o.ax * 0.0009 - this.body.rotation.z) * Math.min(1, dt * 10); this.body.rotation.x += (-o.ay * 0.0011 - this.body.rotation.x) * Math.min(1, dt * 10);
  }
  dispose() { this.tex.dispose(); this.dash?.tex.dispose(); this.mats.forEach((m) => m.dispose()); this.root.removeFromParent(); }
}
