import { T, clamp } from './tuning';
import { idle, type Controls } from './car';
import type { Race, Entry } from './race';

const G = 9.81;
/** 인공지능 운전자이자, 플레이어의 조향·제동 보조와 피트 자동 주행도 맡는다. */
export class Driver {
  off = 0; private want = 0; private hold = 0; private stuck = 0; private reverse = 0; private lostT = 0;
  /** 마지막으로 계산한 목표 속도. 레코드 라인 색과 제동 보조에 쓴다. */
  target = 0; private jam = false;
  constructor(readonly profile: Float64Array, readonly pace: number) {}

  drive(race: Race, me: Entry, dt: number): Controls {
    const u = idle(), tr = race.track, c = me.car, s = c.spot.s, v = Math.max(0, c.vx), n = tr.n;
    const c0 = T.car, k = 0.5 * c0.airDensity * c0.liftArea * tr.data.aero;
    const base = (q: number) => tr.at(tr.data.line, q);

    // ── 피트로 가는 길 ──
    const p = tr.pitPos(s), toPit = tr.wrap(tr.pitStart - s);
    const pitting = me.pit !== 'none' || (me.pitCall && (toPit < 200 || (p >= 0 && p < 25)));
    let cap = Infinity, path: (q: number) => number;
    if (pitting) {
      const box = tr.boxS(me.slot), toBox = tr.delta(s, box), lim = (T.rules.pitLimitKmh - 1) / 3.6;
      const side = tr.data.pitSide;
      path = (q) => {
        const e = tr.pitPos(q);
        if (e < 0) return tr.delta(q, tr.pitStart) > 0 ? tr.pitPath(q) + (base(q) - tr.pitPath(q)) * clamp((tr.delta(q, tr.pitStart) - 60) / 140, 0, 1) : tr.pitPath(q);
        const near = me.pit !== 'exit' && !me.served ? clamp(1 - (Math.abs(tr.delta(q, box)) - 4) / 14, 0, 1) : 0;
        return tr.pitPath(q) + side * 4.2 * near;
      };
      const line = p >= 0 ? 0 : toPit;
      if (p < 0 && me.pit !== 'exit') cap = Math.sqrt(lim * lim + 2 * 22 * Math.max(0, line - 4));
      else if (me.pit !== 'none') cap = lim;
      if (me.pit === 'lane' && !me.served && toBox > -3) cap = Math.min(cap, Math.sqrt(2 * 7 * Math.max(0, toBox - 0.2)));
      if (me.pit === 'box') { u.brake = 1; return u; }
      this.off = 0; me.follow = Infinity;
      if (me.pit !== 'none') for (const o of race.entries) if (o !== me && (o.pit === 'lane' || o.pit === 'exit')) { // 레인 안에서는 앞차를 따라간다
        const g = tr.delta(s, o.car.spot.s); if (g > 0.5 && g < 25 && Math.abs(o.car.spot.d - c.spot.d) < 2.2) me.follow = Math.min(me.follow, Math.max(0, o.car.vx + (g - 8) * 0.9));
      }
    } else {
      if (me.player && !me.finish) me.follow = race.opt.assists.brake ? this.gapLimit(race, me) : Infinity; else this.race(race, me, dt);
      path = (q) => {
        const i = Math.floor(tr.wrap(q) / tr.ds) % n, m = 1.25;
        return clamp(base(q) + this.off, -tr.data.wr[i] + m, tr.data.wl[i] - m);
      };
    }

    // ── 속도 ──
    const grip = c.tyreGrip() / 0.982 * me.env.grip, ahead = s + v * 0.07 + 1;
    let vt = tr.at(this.profile, ahead);
    if (vt < 88) vt *= Math.sqrt(grip) * (1 - Math.min(0.05, Math.abs(this.off) * 0.012));
    if (c.grass > 0) vt = Math.min(vt, 32);
    vt = Math.min(vt, cap, me.follow);
    this.target = vt;
    const e = vt - v;
    if (e > 0) u.throttle = clamp(e * 0.7 + 0.25, 0, 1); else if (e < -0.4) u.brake = clamp(-e * 0.22, 0, 1);
    if (vt < 0.5 && v < 1) { u.throttle = 0; u.brake = 1; }

    // ── 조향: 진행 방향 기준 목표점 추적 ──
    const Ld = clamp(4 + v * 0.24, 6, 26), q = s + Ld, P = tr.pos(q, path(q));
    const dx = P.x - c.x, dy = P.y - c.y, D = Math.hypot(dx, dy), course = c.yaw + (v > 6 ? Math.atan2(c.vy, c.vx) : 0);
    let th = Math.atan2(dy, dx) - course; th = Math.atan2(Math.sin(th), Math.cos(th));
    const kap = (2 * Math.sin(clamp(th, -1.4, 1.4))) / Math.max(D, 3);
    const max = T.tyre.mu * c.tyreGrip() * (1 - c.grass * 0.5) * (G + (k * v * v) / c0.mass), x = clamp((kap * v * v) / max, -0.98, 0.98);
    const slow = clamp((kap * c0.wheelbase) / 0.33, -1, 1), fast = Math.tan(Math.asin(x) / T.tyre.shape) / Math.tan(Math.PI / 2 / T.tyre.shape);
    const m = clamp((v - 5) / 6, 0, 1);
    u.steer = clamp(slow * (1 - m) + fast * m, -1, 1);
    if (Math.abs(th) > 0.5 && v > 12 && u.throttle > 0) u.throttle *= 0.3;

    // ── 벽에 박혀 멈췄으면 후진 ──
    if (race.phase === 'race' && me.pit === 'none') {
      this.stuck = v < 1.5 && (me.follow > 5 || this.jam) ? this.stuck + dt : 0;
      if (this.stuck > 1.6) { this.reverse = 1.8; this.stuck = 0; }
      this.lostT = v < 6 && (me.follow > 8 || this.jam) && !me.player ? this.lostT + dt : Math.max(0, this.lostT - dt * 2);
      if (this.lostT > 9) { this.lostT = this.reverse = 0; race.reset(me); }
      if (this.reverse > 0) { this.reverse -= dt; u.throttle = 0; u.brake = 1; u.steer = -u.steer; }
    }

    // ── DRS·ERS ──
    u.drs = me.drsOk;
    const straight = Math.abs(tr.at(tr.lk, s)) < 0.004 && Math.abs(tr.at(tr.lk, s + v * 1.4)) < 0.006;
    u.ers = straight && u.throttle > 0.95 && v > 35 && c.battery > (me.gapAhead < 1.5 ? 0.12 : 0.35) * T.ers.store;
    return u;
  }

  /** 앞차까지 room 미터 남았을 때 내도 되는 속도. 멀면 비례로 좁히고, 앞차가 훨씬 느리면 멈출 수 있는 거리로 제한한다 */
  private behind(v: number, room: number, k: number) { v = Math.max(0, v); return room < 0 ? v + room * k : Math.min(v + room * k, Math.sqrt(v * v + 2 * 20 * room)); }
  /** 제동 보조: 바로 앞차를 들이받지 않을 속도 */
  private gapLimit(race: Race, me: Entry) {
    let f = Infinity;
    for (const o of race.entries) if (o !== me) { const g = race.track.delta(me.car.spot.s, o.car.spot.s); if (g > 0 && g < 40 + Math.max(0, me.car.vx - o.car.vx) * 1.6 && !o.car.ghost && Math.abs(o.car.spot.d - me.car.spot.d) < 1.8) f = Math.min(f, Math.max(4, this.behind(o.car.vx, g - 6.5, 1.6))); }
    return f;
  }
  /** 추월과 방어: 레코드 라인에서 얼마나 비켜 달릴지 정한다. */
  private race(race: Race, me: Entry, dt: number) {
    const tr = race.track, c = me.car, s = c.spot.s, i = c.spot.i, wl = tr.data.wl[i], wr = tr.data.wr[i];
    me.follow = Infinity; this.hold -= dt; this.jam = false;
    let push = 0, blocked: Entry | null = null, gap = 1e9;
    for (const o of race.entries) {
      if (o === me || o.pit !== 'none' && Math.abs(o.car.spot.d) > (o.car.spot.d > 0 ? wl : wr)) continue;
      const g = tr.delta(s, o.car.spot.s), dd = o.car.spot.d - c.spot.d;
      if (Math.abs(g) < 6.2) { if (Math.abs(dd) < 3) push += (dd > 0 ? -1 : 1) * (3 - Math.abs(dd)); }
      else if (g > 0 && g < gap && g < 60 + Math.max(0, c.vx - o.car.vx - 10) * 1.6) { gap = g; blocked = o; }
    }
    if (blocked) {
      const o = blocked.car, close = c.vx - o.vx, dd = o.spot.d - c.spot.d, reach = 9 + Math.max(0, close) * 1.5;
      const curve = Math.abs(tr.at(tr.lk, s + 15));
      if (gap < reach + 6 && Math.abs(dd) < 2.5) {
        if (this.hold <= 0 && race.phase === 'race' && (curve < 0.02 || close > 15)) {
          // 더 넓은 쪽으로, 다음 코너의 안쪽을 조금 더 좋아한다
          let k = 0; for (let q = 40; q <= 160; q += 40) k += tr.at(tr.lk, s + q);
          const L = wl - o.spot.d + (k > 0 ? 1.5 : 0), R = wr + o.spot.d + (k < 0 ? 1.5 : 0), side = L > R ? 1 : -1;
          if (Math.max(L, R) > 3.4 && (close > 0.3 || gap < 14)) { this.want = o.spot.d + side * 2.7 - tr.at(tr.data.line, s); this.hold = 1.6; }
        }
        if (gap < 12 && Math.abs(o.vx) < 1.5) this.jam = true; // 멈춘 차 뒤에 갇혔다: 후진해서 비켜 간다
        if (Math.abs(dd) < 2.05) me.follow = Math.max(0, this.behind(o.vx, gap - 7.5, 0.9));
      }
    }
    if (this.hold <= 0) this.want = 0;
    const lineAt = tr.at(tr.data.line, s), goal = this.want + push * 2.4;
    const lim = clamp(lineAt + goal, -wr + 1.3, wl - 1.3) - lineAt;
    const rate = (push ? 3.2 : this.want ? 2.6 : 1.1) * dt * clamp(c.vx / 20, 0.1, 1);
    this.off += clamp(lim - this.off, -rate, rate);
  }
}
