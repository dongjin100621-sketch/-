import { T, clamp, lerp } from './tuning';

export interface DrsZone { detect: number; start: number; end: number }
export interface TrackData {
  id: string; name: string; en: string; country: string; length: number; aero: number; theme: string;
  pitSide: number; pit: [number, number]; sectors: [number, number]; drs: DrsZone[]; origin: [number, number];
  x: number[]; y: number[]; h: number[]; wl: number[]; wr: number[]; rl: number[]; rr: number[]; line: number[];
}
export interface Spot { i: number; s: number; d: number }

const RAMP = 70;          // 피트 진입로·출구 길이
const PIT_GAP = 9.5;      // 흰 선에서 피트 레인 중심까지
export const PIT_HALF = 3.4;
export const BOX_OFFSET = 4.6;

/**
 * 서킷. 모든 위치는 (s, d) = (중심선을 따라 간 거리, 왼쪽이 +인 횡방향 거리)로 다룬다.
 * 좌표계: x 동쪽, y 북쪽, h 위쪽 (미터).
 */
export class Track {
  readonly n: number; readonly ds: number; readonly L: number;
  readonly tx: Float64Array; readonly ty: Float64Array;
  /** 중심선 곡률, 레코드 라인 곡률, 경사, 세로 곡률 */
  readonly k: Float64Array; readonly lk: Float64Array; readonly slope: Float64Array; readonly vk: Float64Array;
  readonly pitStart: number; readonly pitEnd: number; readonly pitLen: number;

  constructor(readonly data: TrackData) {
    const { x, y, h } = data; const n = (this.n = x.length);
    this.L = data.length; this.ds = data.length / n;
    this.tx = new Float64Array(n); this.ty = new Float64Array(n);
    this.k = new Float64Array(n); this.lk = new Float64Array(n); this.slope = new Float64Array(n); this.vk = new Float64Array(n);
    const w = (i: number) => (i + n) % n;
    for (let i = 0; i < n; i++) {
      const dx = x[w(i + 1)] - x[w(i - 1)], dy = y[w(i + 1)] - y[w(i - 1)], q = Math.hypot(dx, dy);
      this.tx[i] = dx / q; this.ty[i] = dy / q;
      this.slope[i] = (h[w(i + 1)] - h[w(i - 1)]) / (2 * this.ds);
    }
    const curv = (X: number[], Y: number[], out: Float64Array) => {
      const raw = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const a = w(i - 1), b = w(i + 1);
        const ax = X[i] - X[a], ay = Y[i] - Y[a], bx = X[b] - X[i], by = Y[b] - Y[i], cx = X[b] - X[a], cy = Y[b] - Y[a];
        raw[i] = (2 * (ax * by - ay * bx)) / (Math.hypot(ax, ay) * Math.hypot(bx, by) * Math.hypot(cx, cy) + 1e-9);
      }
      for (let i = 0; i < n; i++) out[i] = (raw[w(i - 2)] + 2 * raw[w(i - 1)] + 3 * raw[i] + 2 * raw[w(i + 1)] + raw[w(i + 2)]) / 9;
    };
    curv(x, y, this.k);
    curv(x.map((v, i) => v - this.ty[i] * data.line[i]), y.map((v, i) => v + this.tx[i] * data.line[i]), this.lk);
    for (let i = 0; i < n; i++) {
      let q = 0;
      for (let j = -3; j <= 3; j++) q += (this.slope[w(i + j + 1)] - this.slope[w(i + j - 1)]) / (2 * this.ds);
      this.vk[i] = clamp(q / 7, -0.004, 0.006);
    }
    this.pitStart = this.wrap(data.pit[0]); this.pitEnd = this.wrap(data.pit[1]); this.pitLen = data.pit[1] - data.pit[0];
  }

  wrap(s: number) { s %= this.L; return s < 0 ? s + this.L : s; }
  /** a 에서 b 까지의 부호 있는 최단 거리 */
  delta(a: number, b: number) { let q = (b - a) % this.L; if (q > this.L / 2) q -= this.L; if (q < -this.L / 2) q += this.L; return q; }
  at(arr: ArrayLike<number>, s: number) {
    const u = this.wrap(s) / this.ds, i = Math.floor(u) % this.n;
    return lerp(arr[i], arr[(i + 1) % this.n], u - Math.floor(u));
  }
  /** (s, d) → 세계 좌표와 진행 방향 */
  pos(s: number, d: number) {
    const tx = this.at(this.tx, s), ty = this.at(this.ty, s);
    return { x: this.at(this.data.x, s) - ty * d, y: this.at(this.data.y, s) + tx * d, h: this.at(this.data.h, s), yaw: Math.atan2(ty, tx) };
  }
  /** 세계 좌표 → (s, d). hint 근처부터 찾는다. */
  locate(x: number, y: number, hint = -1): Spot {
    const X = this.data.x, Y = this.data.y, n = this.n;
    let best = -1, bd = Infinity;
    const probe = (i: number) => { const q = (X[i] - x) ** 2 + (Y[i] - y) ** 2; if (q < bd) { bd = q; best = i; } };
    if (hint >= 0) for (let j = -8; j <= 10; j++) probe((hint + j + n) % n);
    if (bd > 70 * 70) for (let i = 0; i < n; i++) probe(i);
    const ex = x - X[best], ey = y - Y[best];
    const d0 = -ex * this.ty[best] + ey * this.tx[best];
    const t = clamp((ex * this.tx[best] + ey * this.ty[best]) / Math.max(0.3, 1 - this.k[best] * d0) / this.ds, -1, 1);
    const s = this.wrap((best + t) * this.ds);
    const tx = this.at(this.tx, s), ty = this.at(this.ty, s), q = Math.hypot(tx, ty);
    return { i: best, s, d: (-(x - this.at(X, s)) * ty + (y - this.at(Y, s)) * tx) / q };
  }
  inRange(s: number, a: number, b: number) { return a <= b ? s >= a && s <= b : s >= a || s <= b; }
  frac(f: number) { return f * this.L; }

  // ── 피트 ──────────────────────────────────────────────
  /** 피트 시작점부터의 거리. 피트 구간이 아니면 -1 */
  pitPos(s: number) { const q = this.wrap(s - this.pitStart); return q <= this.pitLen ? q : -1; }
  /** 피트 레인 중심선의 d */
  pitPath(s: number) {
    const p = this.pitPos(s), side = this.data.pitSide;
    const w = this.at(side > 0 ? this.data.wl : this.data.wr, s);
    if (p < 0) return side * (w - 1.6);
    const e = Math.min(p, this.pitLen - p) / RAMP, q = clamp(e, 0, 1), m = q * q * (3 - 2 * q);
    return side * lerp(w - 1.6, w + PIT_GAP, m);
  }
  /** 피트 벽이 서 있는(진입로·출구가 아닌) 구간인지 */
  pitWalled(s: number) { const p = this.pitPos(s); return p > RAMP && p < this.pitLen - RAMP; }
  boxS(slot: number) { const a = RAMP + 12, len = this.pitLen - 2 * RAMP - 24; return this.wrap(this.pitStart + a + (len * (slot + 0.5)) / T.rules.raceSize); }
  /** 트랙 위 차가 부딪치는 벽까지의 거리. side: +1 왼쪽, -1 오른쪽 */
  wall(s: number, side: number) {
    const w = this.at(side > 0 ? this.data.wl : this.data.wr, s);
    if (side === this.data.pitSide) {
      if (this.pitWalled(s)) return w + 3;
      if (this.pitPos(s) >= 0) return w + PIT_GAP + 3;
    }
    return w + this.at(side > 0 ? this.data.rl : this.data.rr, s);
  }
}

/** 레코드 라인 위에서 낼 수 있는 속도(m/s)를 앞뒤로 훑어 구한다. */
export function speedProfile(tr: Track, grip = 1): Float64Array {
  const c = T.car, ty = T.tyre, n = tr.n, g = 9.81;
  const kl = 0.5 * c.airDensity * c.liftArea * tr.data.aero, kd = 0.5 * c.airDensity * (c.dragBase + c.dragPerLift * c.liftArea * tr.data.aero);
  const mu = ty.mu * grip * 0.955, v = new Float64Array(n), step = new Float64Array(n);
  const nf = (i: number, u: number) => g + (kl * u * u) / c.mass + tr.vk[i] * u * u;
  for (let i = 0; i < n; i++) {
    const den = Math.abs(tr.lk[i]) - mu * (kl / c.mass + tr.vk[i]);
    v[i] = den > 1e-5 ? Math.min(100, Math.sqrt((mu * g) / den)) : 100;
    const j = (i + 1) % n, dl = tr.data.line[j] - tr.data.line[i];
    step[i] = Math.hypot(tr.ds * (1 - tr.k[i] * tr.data.line[i]), dl);
  }
  const rest = (i: number, u: number) => { const a = mu * nf(i, u), lat = u * u * Math.abs(tr.lk[i]); return Math.sqrt(Math.max(0, a * a - lat * lat)); };
  for (let q = 2 * n - 1; q >= 0; q--) {
    const i = q % n, j = (i + 1) % n, u = v[j];
    const dec = Math.min(rest(j, u) * 0.9, c.brakeForce / c.mass) + (kd * u * u) / c.mass + g * tr.slope[i];
    v[i] = Math.min(v[i], Math.sqrt(u * u + 2 * dec * step[i]));
  }
  for (let q = 0; q < 2 * n; q++) {
    const i = q % n, j = (i + 1) % n, u = Math.max(5, v[i]);
    const acc = Math.min(rest(i, u) * 0.58, (c.icePower + T.ers.power * 0.6) / u / c.mass) - (kd * u * u) / c.mass - g * tr.slope[i];
    v[j] = Math.min(v[j], Math.sqrt(Math.max(9, u * u + 2 * acc * step[i])));
  }
  return v;
}
export function lapTime(tr: Track, v: Float64Array) {
  let t = 0;
  for (let i = 0; i < tr.n; i++) t += (tr.ds * (1 - tr.k[i] * tr.data.line[i])) / v[i];
  return t;
}
