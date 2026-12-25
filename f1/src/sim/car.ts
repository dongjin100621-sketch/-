import { T, clamp, type Compound } from './tuning';
import type { Track, Spot } from './track';

/** 운전 입력. steer 는 앞바퀴 접지력을 얼마나 쓸지(-1 오른쪽 ~ +1 왼쪽)로 해석한다. */
export interface Controls { throttle: number; brake: number; steer: number; drs: boolean; ers: boolean; gearUp: boolean; gearDown: boolean }
export const idle = (): Controls => ({ throttle: 0, brake: 0, steer: 0, drs: false, ers: false, gearUp: false, gearDown: false });

/** auto: 전부 자동. semi: 직접 바꾸되 한계 회전수나 너무 낮은 회전수에서는 차가 대신 바꾼다. manual: 전부 직접 */
export type GearMode = 'auto' | 'semi' | 'manual';
export interface Env { grip: number; dragMul: number; liftMul: number; tc: boolean; abs: boolean; gear: GearMode }

/** 차 한 대의 물리 상태. 렌더링·규칙과 무관하다. */
export class Car {
  x = 0; y = 0; yaw = 0; vx = 0; vy = 0; r = 0;
  spot: Spot = { i: 0, s: 0, d: 0 };
  gear = 1; rpm = T.car.rpmIdle; shifting = 0;
  /** 예약된 변속(+ 올림, - 내림)과 남은 유효 시간. 지금 바꾸기에 이르면 기다렸다가 바꾼다 */
  ask = 0; askT = 0;
  /** 충돌 뒤 자세를 잡아 주는 정도(0~1)와 다른 차를 통과하는 상태(복귀 직후) */
  steady = 0; ghost = false;
  steerAngle = 0; ax = 0; ay = 0;
  compound: Compound = 'M'; wear = 0;
  battery = T.ers.store; deployed = 0; ersOn = false; drsOpen = false;
  /** 흰 선 밖에 있는 바퀴 수, 연석·잔디에 닿은 비율 */
  wheelsOut = 0; kerb = 0; grass = 0; slip = 0; lock = 0; hit = 0; wheelspin = 0;
  dist = 0;
  get v() { return Math.hypot(this.vx, this.vy); }
  get kmh() { return this.vx * 3.6; }

  place(tr: Track, s: number, d: number) {
    const p = tr.pos(s, d);
    this.x = p.x; this.y = p.y; this.yaw = p.yaw; this.vx = this.vy = this.r = 0;
    this.spot = tr.locate(p.x, p.y);
    this.gear = 1; this.rpm = T.car.rpmIdle; this.ask = 0;
  }
  rpmAt(g: number) { return (Math.abs(this.kmh) / T.car.gearTopKmh[g - 1]) * T.car.rpmMax; }
  /** 지금 권하는 변속: 1 올림, -1 내림, 0 그대로 */
  get advice() { const c = T.car, g = this.gear; return g < 8 && this.rpmAt(g) > c.rpmShift ? 1 : g > 1 && this.rpmAt(g - 1) < c.rpmShift * 0.86 ? -1 : 0; }
  tyreGrip() {
    const t = T.tyre;
    return t.compounds[this.compound].grip * (1 - t.wornLoss * Math.min(this.wear, 1) - Math.max(0, Math.min(this.wear, 1.3) - t.cliffStart) * t.cliffLoss);
  }
  setTyre(c: Compound) { this.compound = c; this.wear = 0; }

  step(tr: Track, u: Controls, env: Env, dt: number, wearPerMeter: number) {
    const c = T.car, ty = T.tyre, e = T.ers;
    // ── 기어 ──
    const kmh = Math.abs(this.kmh);
    if (this.shifting > 0) this.shifting -= dt;
    const rpmAt = (g: number) => this.rpmAt(g);
    if (env.gear === 'auto') this.ask = 0;
    else {
      const press = (u.gearUp ? 1 : 0) - (u.gearDown ? 1 : 0);
      if (press) { this.ask = Math.sign(this.ask) === -press ? press : clamp(this.ask + press, -3, 3); this.askT = c.shiftBuffer; }
      else if ((this.askT -= dt) <= 0) this.ask = 0;
    }
    if (this.shifting <= 0) {
      let g = this.gear;
      if (env.gear === 'auto') g += this.advice;
      else {
        const semi = env.gear === 'semi', low = c.rpmLow; // 반자동은 힘이 안 나는 높은 단으로 올리는 것을 미룬다
        if (this.ask > 0) { if (g >= 8) this.ask = 0; else if (!semi || rpmAt(g + 1) > low * 1.05) { g++; this.ask--; } }
        else if (this.ask < 0) { if (g <= 1) this.ask = 0; else if (rpmAt(g - 1) < c.rpmMax * 1.02) { g--; this.ask++; } }
        if (semi && g === this.gear) { if (g < 8 && rpmAt(g) > c.rpmMax * 0.99) g++; else if (g > 1 && rpmAt(g) < low) g--; }
      }
      if (g !== this.gear) { this.gear = g; this.shifting = c.shiftTime; }
    }
    const spin = this.gear === 1 && kmh < 60 ? u.throttle * 6500 * (1 - kmh / 60) : 0;
    const want = clamp(Math.max(rpmAt(this.gear), c.rpmIdle + spin), c.rpmIdle, c.rpmMax);
    this.rpm += (want - this.rpm) * Math.min(1, dt * 22);

    // ── 노면 ──
    const sp = this.spot, i = sp.i, tyaw = Math.atan2(tr.ty[i], tr.tx[i]);
    let rel = this.yaw - tyaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const wl = tr.data.wl[i], wr = tr.data.wr[i], cr = Math.cos(rel), sr = Math.sin(rel), pit = tr.pitPos(sp.s) >= 0;
    let out = 0, kerb = 0, grass = 0;
    const a = c.wheelbase * (1 - c.frontWeight), b = c.wheelbase * c.frontWeight;
    for (const lon of [a, -b]) for (const lat of [c.halfTrack, -c.halfTrack]) {
      const d = sp.d + lon * sr + lat * cr, over = d > 0 ? d - wl : -d - wr;
      if (over > 0.15) out++;
      if (over > 0 && over <= 1.3) kerb++;
      else if (over > 1.3 && !(pit && Math.sign(d) === tr.data.pitSide)) grass++;
    }
    this.wheelsOut = out; this.kerb = kerb / 4; this.grass = grass / 4;

    // ── ERS·동력·저항 ──
    const v = this.v, fwd = this.vx;
    const canDeploy = u.ers && this.battery > 0 && this.deployed < e.deployPerLap && u.throttle > 0.5 && fwd > 15;
    this.ersOn = canDeploy;
    let power = this.shifting > 0 || rpmAt(this.gear) > c.rpmMax * 1.02 ? 0 : /* 한계 회전수를 넘으면 힘이 끊긴다 */ c.icePower * (0.72 + 0.28 * Math.sin((Math.PI / 2) * clamp((this.rpm - 4000) / 6800, 0, 1)));
    if (canDeploy) { power += e.power; this.battery -= e.power * dt; this.deployed += e.power * dt; }
    else if (u.brake > 0.05 && fwd > 12) this.battery += e.harvestBrake * Math.min(1, u.brake * 1.5) * dt;
    else if (u.throttle < 0.2 && fwd > 12) this.battery += e.harvestCoast * dt;
    else if (fwd > 12) this.battery += e.harvestTurbo * dt;
    this.battery = clamp(this.battery, 0, e.store);
    const rho = 0.5 * c.airDensity, lift = c.liftArea * tr.data.aero;
    const down = rho * lift * v * v * env.liftMul * (this.drsOpen ? c.drsLift : 1);
    const drag = rho * (c.dragBase + c.dragPerLift * lift) * v * v * env.dragMul * (this.drsOpen ? c.drsDrag : 1);

    // ── 하중 ──
    const g = 9.81, W = c.mass * Math.max(2, g + tr.vk[i] * v * v);
    const transfer = clamp((c.mass * this.ax * c.cgHeight) / c.wheelbase, -4000, 4000);
    const zf = Math.max(400, W * c.frontWeight + down * c.aeroFront - transfer), zr = Math.max(400, W * (1 - c.frontWeight) + down * (1 - c.aeroFront) + transfer);
    const surf = (1 - this.kerb * (1 - ty.kerbGrip)) * (1 - this.grass * (1 - ty.grassGrip));
    const mu = ty.mu * this.tyreGrip() * surf * env.grip;
    const muf = mu * (1 - ty.loadSensitivity * (zf / 3700 - 1)), mur = mu * (1 - ty.loadSensitivity * (zr / 4400 - 1));
    const cap = { f: muf * zf, r: mur * zr };

    const B = Math.tan(Math.PI / 2 / ty.shape) / ty.peakSlip;
    const lateral = (alpha: number) => Math.sin(ty.shape * Math.atan(B * alpha));
    const sub = v < 8 ? 6 : v < 25 ? 3 : 1, h = dt / sub;
    let lastAx = 0, lastAy = 0, slip = 0;
    for (let q = 0; q < sub; q++) {
      const ux = Math.max(Math.abs(this.vx), 4), sg = this.vx < -0.5 ? -1 : 1;
      const front = Math.atan2(this.vy + a * this.r, ux);
      // 조향: 앞바퀴를 (진행 방향 + 원하는 슬립 각)으로 돌린다 → 손을 떼면 저절로 풀린다
      const delta = clamp(front * sg + u.steer * ty.peakSlip * 1.05, -c.steerLock, c.steerLock);
      this.steerAngle += (delta - this.steerAngle) * Math.min(1, h * 30);
      const af = delta - front, ar = -Math.atan2(this.vy - b * this.r, ux);
      let yf = cap.f * lateral(af), yr = cap.r * lateral(ar);
      slip = Math.max(Math.abs(af), Math.abs(ar));
      // 종방향: 구동은 뒷바퀴, 제동은 앞뒤로
      const thr = this.grass > 0.4 ? Math.min(u.throttle, 0.6) : u.throttle;
      let xr = (thr * power) / Math.max(this.vx, 9) - (u.throttle < 0.05 && this.vx > 5 ? c.engineBrake : 0), xf = 0;
      if (u.brake > 0) {
        if (this.vx > 0.3) { xf -= u.brake * c.brakeForce * c.brakeBias * Math.min(1, this.vx / 2); xr -= u.brake * c.brakeForce * (1 - c.brakeBias) * Math.min(1, this.vx / 2); }
        else if (u.brake > 0.5 && u.throttle < 0.1 && this.vx > -5) xr = -6500; // 멈춘 뒤 계속 밟으면 후진
      }
      this.lock = 0; this.wheelspin = 0;
      const ell = (x: number, y: number, m: number, helped: boolean): [number, number, number] => {
        const free = Math.sqrt(Math.max((0.12 * m) ** 2, m * m - y * y));
        if (Math.abs(x) <= free) return [x, y, 0];
        if (helped) return [Math.sign(x) * free * 0.985, y, 0];
        const over = clamp(Math.abs(x) / free - 1, 0, 1.5); // 보조 없음: 옆 접지력을 잃는다
        return [Math.sign(x) * free * (1 - 0.12 * Math.min(1, over)), y * (1 - 0.45 * Math.min(1, over)), over];
      };
      let o1 = 0, o2 = 0;
      [xf, yf, o1] = ell(xf, yf, cap.f, env.abs);
      [xr, yr, o2] = ell(xr, yr, cap.r, xr < 0 ? env.abs : env.tc);
      if (xr > 0) this.wheelspin = o2; this.lock = Math.max(o1, xr < 0 ? o2 : 0);
      const res = drag * (this.vx / Math.max(v, 1)) + Math.sign(this.vx) * Math.min(1, Math.abs(this.vx) / 4) * (c.rollingForce + this.grass * c.mass * ty.grassDrag);
      const cd = Math.cos(delta), sd = Math.sin(delta);
      const ax = (xr + xf * cd - yf * sd - res) / c.mass - g * tr.slope[i] * cr;
      const ay = (yr + yf * cd + xf * sd) / c.mass + g * tr.slope[i] * sr;
      const rd = (a * (yf * cd + xf * sd) - b * yr) / c.inertia - this.r * 1.1;
      this.vx += (ax + this.vy * this.r) * h; this.vy += (ay - this.vx * this.r) * h; this.r += rd * h;
      // 아주 느릴 때는 자전거 기구학으로
      const kin = clamp((5 - Math.abs(this.vx)) / 3, 0, 1);
      if (kin > 0) { const rk = (this.vx * Math.tan(clamp(u.steer * 0.33, -c.steerLock, c.steerLock))) / c.wheelbase; this.r += (rk - this.r) * kin; this.vy += (b * rk - this.vy) * kin; }
      if (u.throttle < 0.02 && Math.abs(this.vx) < 0.15 && u.brake > 0) this.vx = this.vy = this.r = 0;
      this.yaw += this.r * h;
      const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
      this.x += (this.vx * cy - this.vy * sy) * h; this.y += (this.vx * sy + this.vy * cy) * h;
      lastAx += ax / sub; lastAy += ay / sub;
    }
    const f = Math.min(1, dt * 14);
    this.ax += (lastAx - this.ax) * f; this.ay += (lastAy - this.ay) * f; this.slip = slip;
    this.dist += v * dt;
    this.wear += v * dt * wearPerMeter * (0.72 + 0.5 * Math.min(2, (slip / ty.peakSlip) ** 2) * Math.min(1, v / 20) + this.lock * 2 + this.wheelspin);
    this.spot = tr.locate(this.x, this.y, i);
    this.hit = Math.max(0, this.hit - dt * 3);
  }

  /** 벽: 허용 구간 [lo, hi] 밖으로 나가면 밀어내고 속도를 깎는다. 충격 속도를 돌려준다. */
  confine(tr: Track, lo: number, hi: number) {
    const m = 0.95, sp = this.spot; let over = 0;
    if (sp.d > hi - m) over = sp.d - (hi - m); else if (sp.d < lo + m) over = sp.d - (lo + m);
    if (!over) return 0;
    const tx = tr.at(tr.tx, sp.s), ty = tr.at(tr.ty, sp.s), nx = -ty, ny = tx;
    this.x -= nx * over; this.y -= ny * over;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    let wx = this.vx * c - this.vy * s, wy = this.vx * s + this.vy * c;
    const vn = wx * nx + wy * ny, sg = Math.sign(over);
    if (vn * sg > 0) {
      let vt = wx * tx + wy * ty; vt -= Math.sign(vt) * Math.min(Math.abs(vt) * 0.9, Math.abs(vn) * 0.55 + 0.02 * Math.abs(vt));
      wx = tx * vt - nx * vn * 0.25; wy = ty * vt - ny * vn * 0.25;
      this.vx = wx * c + wy * s; this.vy = -wx * s + wy * c;
      // 차 머리를 벽과 나란히 돌려 준다
      let rel = this.yaw - Math.atan2(ty, tx); rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      if (Math.abs(rel) < 1.4) { this.yaw -= rel * 0.12; this.r *= 0.6; }
      this.hit = Math.max(this.hit, Math.min(1, Math.abs(vn) / 12));
    }
    this.spot = tr.locate(this.x, this.y, sp.i);
    return Math.abs(vn);
  }
}

/** 두 차의 충돌: 차를 길쭉한 알약(중심선 + 반지름)으로 보고 겹친 만큼 밀어내며 충격을 주고받는다. 부딪친 속도(m/s)를 돌려준다. */
export function collide(p: Car, q: Car) {
  const C = T.contact, R = T.car.width / 2, H = T.car.length / 2 - R;
  const ends = (c: Car) => { const x = Math.cos(c.yaw) * H, y = Math.sin(c.yaw) * H; return [[c.x + x, c.y + y], [c.x - x, c.y - y]]; };
  const P = ends(p), Q = ends(q), near = (a: number[], s: number[][]) => {
    const ux = s[1][0] - s[0][0], uy = s[1][1] - s[0][1], t = clamp(((a[0] - s[0][0]) * ux + (a[1] - s[0][1]) * uy) / (ux * ux + uy * uy), 0, 1); return [s[0][0] + ux * t, s[0][1] + uy * t];
  };
  // 중심선끼리 가장 가까운 곳. 나란히 스칠 때는 비슷하게 가까운 점들을 평균 내 한쪽만 튀지 않게 한다
  const pairs = [...P.map((a) => [a, near(a, Q)]), ...Q.map((b) => [near(b, P), b])].map(([a, b]) => ({ a, b, d: Math.hypot(b[0] - a[0], b[1] - a[1]) }));
  const D = Math.min(...pairs.map((k) => k.d)); if (D >= 2 * R) return 0;
  let w = 0, ax = 0, ay = 0, bx = 0, by = 0; for (const k of pairs) { const m = Math.max(0, 0.2 - (k.d - D)); w += m; ax += k.a[0] * m; ay += k.a[1] * m; bx += k.b[0] * m; by += k.b[1] * m; }
  ax /= w; ay /= w; bx /= w; by /= w;
  let nx = bx - ax, ny = by - ay, n = Math.hypot(nx, ny);
  if (n < 0.05) { nx = q.x - p.x; ny = q.y - p.y; n = Math.hypot(nx, ny) || 1; if (n === 1 && !nx) nx = 1; }
  nx /= n; ny /= n;
  const pen = (2 * R - D) / 2; p.x -= nx * pen; p.y -= ny * pen; q.x += nx * pen; q.y += ny * pen;
  // 접점에서의 속도(회전 포함)
  const cx = (ax + bx) / 2, cy = (ay + by) / 2, M = T.car.mass, I = T.car.inertia / C.spin;
  const vel = (c: Car) => { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); return [c.vx * cs - c.vy * sn - c.r * (cy - c.y), c.vx * sn + c.vy * cs + c.r * (cx - c.x)]; };
  const vp = vel(p), vq = vel(q), rx = vq[0] - vp[0], ry = vq[1] - vp[1], vn = rx * nx + ry * ny; if (vn >= 0) return 0;
  const arm = (c: Car, x: number, y: number) => (cx - c.x) * y - (cy - c.y) * x, k = 2 / M + (arm(p, nx, ny) ** 2 + arm(q, nx, ny) ** 2) / I, J = (-vn * (1 + C.bounce)) / k;
  const tx = -ny, ty = nx, F = clamp((-(rx * tx + ry * ty) * M) / 2, -J * C.friction, J * C.friction), X = nx * J + tx * F, Y = ny * J + ty * F;
  for (const [c, s] of [[p, -1], [q, 1]] as const) {
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), fx = (s * X) / M, fy = (s * Y) / M;
    c.vx += fx * cs + fy * sn; c.vy += -fx * sn + fy * cs;
    c.r += clamp((s * arm(c, X, Y)) / I, -C.maxSpin, C.maxSpin) * (1 - C.steady * c.steady); c.hit = Math.max(c.hit, Math.min(1, -vn / 8));
  }
  return -vn;
}
