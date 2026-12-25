import { T, rng, clamp, type Compound, type Difficulty } from './tuning';
import { Car, collide, idle, type Controls, type Env, type GearMode } from './car';
import { Driver } from './driver';
import { Track, speedProfile, PIT_HALF, BOX_OFFSET } from './track';

export type Mode = 'race' | 'time';
export type Phase = 'grid' | 'lights' | 'race';
export type PitState = 'none' | 'lane' | 'box' | 'exit';
export type Mark = 'purple' | 'green' | 'yellow';
export interface Assists { line: boolean; steer: number; brake: boolean; tc: boolean; abs: boolean; gear: GearMode; pit: boolean }
export interface RaceOptions { mode: Mode; laps: number; difficulty: Difficulty; gridPos: number; compound: Compound; team: number; seed: number; assists: Assists }
export interface Person { code: string; name: string; team: number; num: number }

export interface Entry {
  id: number; who: Person; player: boolean; car: Car; ai: Driver; env: Env;
  slot: number; lap: number; prog: number; prevS: number;
  pit: PitState; pitCall: Compound | null; pitTimer: number; served: boolean; stops: number; used: Compound[]; plan: { lap: number; to: Compound }[];
  penalty: number; warnings: number; jumped: boolean; pitSped: boolean;
  lapStart: number; lapValid: boolean; last: number; best: number; sector: number; secStart: number;
  secs: (number | null)[]; marks: (Mark | null)[]; bestSecs: number[]; lapMark: Mark | null;
  drsOk: boolean; drsNext: boolean; gapAhead: number; gapLeader: number; follow: number; react: number; moved: number;
  finish: number; done: number; pos: number; offTrack: boolean; laps: { t: number; valid: boolean; tyre: Compound }[];
}
export type RaceEvent =
  | { type: 'light'; n: number } | { type: 'go' } | { type: 'stuck' } | { type: 'contact'; who: Entry; other: Entry; speed: number } | { type: 'jump'; who: Entry } | { type: 'react'; t: number }
  | { type: 'lap'; who: Entry; t: number; valid: boolean; mark: Mark; best: boolean } | { type: 'sector'; who: Entry; i: number; t: number; mark: Mark; diff: number }
  | { type: 'limits'; who: Entry; count: number } | { type: 'penalty'; who: Entry; sec: number; why: string }
  | { type: 'drs'; on: boolean } | { type: 'pit'; who: Entry; what: 'in' | 'box' | 'go' | 'out'; t?: number }
  | { type: 'finish'; who: Entry } | { type: 'final' } | { type: 'fastest'; who: Entry; t: number };

const CP = 25; // 간격 계산용 기록 지점(미터)

/** 규칙 전체: 출발, 랩·섹터, 트랙 리밋, DRS, 피트, 순위. 화면과 소리는 events 만 보고 반응한다. */
export class Race {
  phase: Phase = 'grid'; time = 0; clock = 0; lights = 0; private hold = 0; private rand: () => number;
  entries: Entry[] = []; order: Entry[] = []; player: Entry; events: RaceEvent[] = [];
  bestLap = Infinity; bestSecs = [Infinity, Infinity, Infinity]; fastest: Entry | null = null;
  finished = false; readonly wearPerMeter: Record<Compound, number>;
  private cp: Float64Array[] = []; private timeProfile: Float64Array;

  constructor(readonly track: Track, readonly opt: RaceOptions, people: Person[]) {
    this.rand = rng(opt.seed);
    const life = Math.max(opt.laps, T.tyre.minRaceLapsForWear) * track.L;
    const w = (c: Compound) => (opt.mode === 'time' ? 0.15 : 1) / (T.tyre.compounds[c].lifeFraction * life);
    this.wearPerMeter = { S: w('S'), M: w('M'), H: w('H') };
    this.timeProfile = speedProfile(track, 1);
    const count = opt.mode === 'time' ? 1 : T.rules.raceSize, me = people[opt.team * 2];
    const rest = people.filter((p) => p !== me).map((p, i) => ({ p, k: Math.floor(i / 2) * 0.7 + this.rand() * 5 })).sort((a, b) => a.k - b.k).map((q) => q.p);
    const grid = clamp(opt.gridPos, 1, count);
    const line = rest.slice(0, count - 1); line.splice(grid - 1, 0, me);
    const top = T.difficulty[opt.difficulty];
    line.forEach((who, i) => {
      const player = who === me, pace = player ? T.assistPace : top * (1.012 - 0.05 * (i / count) + (this.rand() - 0.5) * 0.012);
      const car = new Car();
      const e: Entry = {
        id: i, who, player, car, ai: new Driver(speedProfile(track, pace * pace), pace),
        env: { grip: 1, dragMul: 1, liftMul: 1, tc: true, abs: true, gear: 'auto' },
        slot: who.team * 2 + (people.indexOf(who) % 2), lap: 0, prog: 0, prevS: 0, pit: 'none', pitCall: null, pitTimer: 0, served: false, stops: 0, used: [], plan: [],
        penalty: 0, warnings: 0, jumped: false, pitSped: false, lapStart: 0, lapValid: true, last: 0, best: Infinity, sector: 0, secStart: 0,
        secs: [null, null, null], marks: [null, null, null], bestSecs: [Infinity, Infinity, Infinity], lapMark: null,
        drsOk: false, drsNext: false, gapAhead: 99, gapLeader: 0, follow: Infinity, react: 0.18 + this.rand() * 0.2, moved: 0, finish: 0, done: 0, pos: i + 1, offTrack: false, laps: [],
      };
      if (opt.mode === 'race') {
        const s = track.L - 10 - i * T.rules.gridGap, w2 = Math.min(track.at(track.data.wl, s), track.at(track.data.wr, s)) * 0.5;
        car.place(track, s, (i % 2 ? 1 : -1) * w2);
        this.strategy(e);
      } else {
        const s = track.L * 0.94; car.place(track, s, track.at(track.data.line, s)); car.vx = track.at(e.ai.profile, s) * 0.9; car.gear = 7;
      }
      if (player) { car.setTyre(opt.compound); Object.assign(e.env, { tc: opt.assists.tc, abs: opt.assists.abs, gear: opt.assists.gear }); e.plan = []; }
      car.steady = player ? opt.assists.steer : 0.8;
      e.used = [car.compound]; e.prevS = car.spot.s; e.prog = car.spot.s; e.moved = car.spot.s;
      this.entries.push(e); this.cp.push(new Float64Array(Math.ceil(((opt.mode === 'time' ? 400 : opt.laps + 3) * track.L) / CP)).fill(-1));
    });
    this.player = this.entries.find((e) => e.player)!;
    this.order = [...this.entries];
    if (opt.mode === 'time') this.phase = 'race';
  }

  private strategy(e: Entry) {
    const N = this.opt.laps, r = this.rand();
    if (N < T.tyre.minRaceLapsForWear) { e.car.setTyre(r < 0.6 ? 'S' : 'M'); return; }
    const at = (f: number) => clamp(Math.round(N * f + (this.rand() - 0.5) * N * 0.12), 1, N - 1);
    if (r < 0.42) { e.car.setTyre('S'); e.plan = [{ lap: at(0.42), to: 'M' }]; }
    else if (r < 0.82) { e.car.setTyre('M'); e.plan = [{ lap: at(0.58), to: 'S' }]; }
    else { e.car.setTyre('H'); e.plan = [{ lap: at(0.7), to: 'S' }]; }
  }

  startLights() { if (this.phase === 'grid') { this.phase = 'lights'; this.clock = 0; this.lights = 0; const r = T.rules; this.hold = r.holdMin + this.rand() * (r.holdMax - r.holdMin); } }
  /** 플레이어의 피트 요청. 같은 타이어를 다시 고르면 취소 */
  callPit(c: Compound | null) { const p = this.player; if (p.pit === 'none') p.pitCall = p.pitCall === c ? null : c; }

  update(dt: number, input: Controls) {
    const tr = this.track, R = T.rules;
    this.clock += dt;
    if (this.phase === 'lights') {
      const n = Math.min(5, Math.floor(this.clock / R.lightInterval));
      if (n > this.lights) { this.lights = n; this.events.push({ type: 'light', n }); }
      if (this.lights === 5 && this.clock > 5 * R.lightInterval + this.hold) { this.phase = 'race'; this.lights = 0; this.clock = 0; this.time = 0; this.events.push({ type: 'go' }); }
    }
    if (this.phase === 'race') this.time += dt;
    this.slip();
    for (const e of this.entries) {
      const u = this.controls(e, input, dt);
      if (this.phase === 'grid') { e.car.rpm += (T.car.rpmIdle + u.throttle * 6500 - e.car.rpm) * 0.1; continue; }
      this.drs(e, u);
      const free = e.car.compound;
      e.car.step(tr, u, e.env, dt, this.phase === 'race' ? this.wearPerMeter[free] : 0);
      this.walls(e);
    }
    for (let i = 0; i < this.entries.length; i++) for (let j = i + 1; j < this.entries.length; j++) {
      const a = this.entries[i], b = this.entries[j];
      if (a.pit === 'box' || b.pit === 'box' || a.car.ghost || b.car.ghost) continue;
      if ((a.car.x - b.car.x) ** 2 + (a.car.y - b.car.y) ** 2 > 36) continue;
      const v = collide(a.car, b.car);
      if (v > T.contact.report && (a.player || b.player) && this.clock > this.contactT) { this.contactT = this.clock + 1.5; this.events.push({ type: 'contact', who: a.player ? a : b, other: a.player ? b : a, speed: v }); }
    }
    for (const e of this.entries) if (e.car.ghost && !this.entries.some((o) => o !== e && (o.car.x - e.car.x) ** 2 + (o.car.y - e.car.y) ** 2 < 49)) e.car.ghost = false; // 겹친 차가 없어지면 다시 단단해진다
    if (this.phase === 'lights') this.jumpStart();
    if (this.phase === 'race') { for (const e of this.entries) this.progress(e, dt); this.rank(); }
  }

  private controls(e: Entry, input: Controls, dt: number): Controls {
    if (this.phase !== 'race') {
      if (e.player) return input.throttle > 0.05 ? input : { ...input, brake: 1 }; // 출발 전에는 브레이크를 잡아 준다
      return { ...idle(), throttle: this.phase === 'lights' && this.lights > 2 ? 0.0 : 0, brake: 1 };
    }
    if (e.player && !e.finish) { // 조향 보조가 지금 달리는 차선을 존중하게 한다
      const at = this.track.at(this.track.data.line, e.car.spot.s), off = e.car.spot.d - at;
      if (Math.abs(input.steer) > 0.1) e.ai.off = off; else e.ai.off -= clamp(e.ai.off, -0.7 * dt, 0.7 * dt);
    }
    const a = e.ai.drive(this, e, dt);
    if (e.player) e.env.gear = this.opt.assists.gear;
    if (!e.player) { if (this.time < e.react) { a.throttle = 0; a.brake = 1; } return a; }
    if (e.finish) { e.env.gear = 'auto'; return a; } // 자동 주행 중에는 변속도 맡는다
    if (e.react > 0 && this.opt.mode === 'race' && input.throttle > 0.2) { e.react = 0; if (!e.jumped) this.events.push({ type: 'react', t: this.time }); }
    const as = this.opt.assists;
    // 벽이나 다른 차에 걸려 못 나가면 알려 주고, 조향 보조가 강하면 트랙으로 되돌린다
    const tr = this.track, si = e.car.spot.i, back = Math.cos(e.car.yaw) * tr.tx[si] + Math.sin(e.car.yaw) * tr.ty[si] < -0.3; // 부딪쳐 거꾸로 섰을 때도
    const stuck = (Math.abs(e.car.vx) < 2 || back) && input.throttle > 0.3 && e.pit === 'none' && this.time > 4;
    this.stuckT = stuck ? this.stuckT + dt : 0;
    if (stuck && this.stuckT >= 1.8 && this.stuckT - dt < 1.8) this.events.push({ type: 'stuck' });
    if (this.stuckT > 3.5 && as.steer >= 0.7) { this.stuckT = 0; this.reset(e); }
    // 피트 보조: 진입로부터 출구까지 자동으로 달리고 멈춘다
    if (as.pit && (e.pit !== 'none' || (e.pitCall && this.track.wrap(this.track.pitStart - e.car.spot.s) < 110))) { e.env.gear = 'auto'; return a; }
    const u = { ...input };
    if (as.steer > 0) u.steer = clamp(input.steer + a.steer * as.steer * (1 - 0.75 * Math.abs(input.steer)), -1, 1);
    if (as.brake && e.car.vx > e.ai.target + 1.5) { u.brake = Math.max(u.brake, clamp((e.car.vx - e.ai.target) * 0.2, 0, 1)); if (u.brake > 0.15) u.throttle = 0; }
    return u;
  }

  private slip() {
    const tr = this.track, S = T.slipstream;
    for (const e of this.entries) {
      let near = Infinity;
      for (const o of this.entries) if (o !== e) { const g = tr.delta(e.car.spot.s, o.car.spot.s); if (g > 4 && g < near && Math.abs(o.car.spot.d - e.car.spot.d) < 2.2) near = g; }
      const f = near < S.range ? 1 - near / S.range : 0;
      e.env.dragMul = 1 - S.drag * f; e.env.liftMul = 1 - S.dirtyAir * f;
    }
  }

  private drs(e: Entry, u: Controls) {
    const tr = this.track, s = e.car.spot.s, z = tr.data.drs.find((q) => tr.inRange(s, tr.frac(q.start), tr.frac(q.end)));
    const ok = !!z && e.drsNext && e.pit === 'none' && this.phase === 'race';
    if (ok !== e.drsOk) { e.drsOk = ok; if (e.player) this.events.push({ type: 'drs', on: ok }); }
    if (!ok || u.brake > 0.05) e.car.drsOpen = false; else if (u.drs) e.car.drsOpen = true;
  }

  private walls(e: Entry) {
    const tr = this.track, c = e.car, s = c.spot.s, side = tr.data.pitSide;
    if (e.pit !== 'none') {
      const m = tr.pitPath(s), walled = tr.pitWalled(s), into = m + side * (BOX_OFFSET + 2.4), back = m - side * PIT_HALF;
      const open = side > 0 ? -tr.wall(s, -1) : tr.wall(s, 1);
      const lo = side > 0 ? (walled ? back : open) : into, hi = side > 0 ? into : walled ? back : open;
      c.confine(tr, lo, hi);
    } else {
      // 벽 끝(출구 쪽)에서 피트로 거꾸로 들어가는 것은 신경 쓰지 않는다
      c.confine(tr, -tr.wall(s, -1), tr.wall(s, 1));
    }
  }

  private stuckT = 0; private contactT = 0;
  private jumpStart() {
    for (const e of this.entries) if (e.player && !e.jumped && Math.abs(this.track.delta(e.moved, e.car.spot.s)) > T.rules.jumpStartMove) {
      e.jumped = true; this.events.push({ type: 'jump', who: e }); this.penalize(e, T.rules.jumpStartPenalty, '조기 출발');
    }
  }
  penalize(e: Entry, sec: number, why: string) { e.penalty += sec; this.events.push({ type: 'penalty', who: e, sec, why }); }

  private progress(e: Entry, dt: number) {
    const tr = this.track, c = e.car, s = c.spot.s, L = tr.L, R = T.rules, race = this.opt.mode === 'race';
    // ── 피트 상태 ──
    const p = tr.pitPos(s), side = tr.data.pitSide, w = tr.at(side > 0 ? tr.data.wl : tr.data.wr, s), outside = c.spot.d * side - w;
    if (e.pit === 'none') {
      if (p > 8 && p < 80 && outside > 0.3 && (e.pitCall || p > 45)) { e.pit = 'lane'; e.served = false; e.pitSped = false; this.events.push({ type: 'pit', who: e, what: 'in' }); }
    } else {
      if (e.pit === 'lane' || e.pit === 'exit') {
        const on = p > 70 && p < tr.pitLen - 70;
        if (on && c.kmh > R.pitLimitKmh + R.pitSpeedTolerance && !e.pitSped) { e.pitSped = true; if (race) this.penalize(e, R.pitSpeedPenalty, '피트 과속'); }
        const dBox = tr.delta(s, tr.boxS(e.slot));
        if (e.pit === 'lane' && !e.served && Math.abs(dBox) < 3.2 && Math.abs(c.vx) < 0.6) {
          e.pit = 'box'; e.pitTimer = R.pitStopMin + this.rand() * (R.pitStopMax - R.pitStopMin); c.vx = c.vy = c.r = 0; this.events.push({ type: 'pit', who: e, what: 'box', t: e.pitTimer });
        } else if (e.pit === 'lane' && dBox < -12) e.pit = 'exit';
      } else if (e.pit === 'box') {
        c.vx = c.vy = c.r = 0; e.pitTimer -= dt;
        if (e.pitTimer <= 0 && (this.laneClear(e) || e.pitTimer < -8)) { // 레인이 비어야 내보낸다(불안전 출발 방지)
          const to = e.pitCall ?? 'M'; c.setTyre(to); e.used.push(to); e.stops++; e.pitCall = null; e.served = true; e.pit = 'exit'; this.events.push({ type: 'pit', who: e, what: 'go' });
        }
      }
      if (p < 0 || (p > tr.pitLen - 60 && outside < -0.8)) { e.pit = 'none'; e.pitCall = null; this.events.push({ type: 'pit', who: e, what: 'out' }); }
    }

    // ── 트랙 리밋 ──
    const off = c.wheelsOut === 4 && e.pit === 'none' && !(p >= 0 && outside > -1.5);
    if (off && !e.offTrack && !e.finish) {
      if (e.lap > 0) e.lapValid = false;
      if (e.player) {
        e.warnings++; this.events.push({ type: 'limits', who: e, count: e.warnings });
        if (race && e.warnings > R.trackLimitWarnings) { this.penalize(e, R.trackLimitPenalty, '트랙 리밋'); e.warnings = 0; }
      }
    }
    e.offTrack = off;

    // ── 랩·섹터 ──
    const ds = tr.delta(e.prevS, s), a = e.prevS;
    const crossed = (f: number) => { const q = tr.delta(a, tr.frac(f)); return ds > 0 && q > 0 && q <= ds; };
    if (ds > 0 && s < a) this.line(e); else if (ds < 0 && s > a) e.lap--;
    if (e.lap > 0) for (let i = 0; i < 2; i++) if (crossed(tr.data.sectors[i]) && e.sector === i) this.sector(e, i);
    for (const z of tr.data.drs) if (crossed(z.detect)) e.drsNext = this.opt.mode === 'time' || (e.lap >= R.drsFromLap && this.gapTo(e) < R.drsGap);
    e.prevS = s; e.prog = e.lap * L + s;
    const k = Math.floor(e.prog / CP), arr = this.cp[e.id];
    if (k >= 0 && k < arr.length && arr[k] < 0) { arr[k] = this.time; if (k > 0 && arr[k - 1] < 0) arr[k - 1] = this.time; }

    // ── AI 피트 결정 ──
    if (!e.player && race && !e.pitCall && e.pit === 'none' && !e.finish && this.opt.laps - e.lap >= 1) {
      const next = e.plan[0];
      if (next && (e.lap >= next.lap || c.wear > 0.95) && p < 0) { e.pitCall = next.to; e.plan.shift(); }
    }
    if (this.opt.laps === e.lap && !e.player && race && e.pit === 'none') e.pitCall = null;
  }

  /** 박스에서 나가도 되나: 뒤에서 오거나 옆에 있는 차가 없어야 한다 */
  private laneClear(e: Entry) {
    return !this.entries.some((o) => { if (o === e || (o.pit !== 'lane' && o.pit !== 'exit')) return false; const g = this.track.delta(e.car.spot.s, o.car.spot.s); return g < 7 && g > -26 && !(o.pit === 'lane' && !o.served && this.track.delta(o.car.spot.s, this.track.boxS(o.slot)) < -g - 7); });
  }
  /** 트랙에서 바로 앞에 있는 차(랩 차이 무관)와의 시간 간격 */
  private gapTo(e: Entry) {
    let best = Infinity;
    for (const o of this.entries) if (o !== e && o.pit === 'none') { const g = this.track.delta(e.car.spot.s, o.car.spot.s); if (g > 0 && g < best) best = g; }
    return best / Math.max(8, e.car.vx);
  }

  private grade(t: number, own: number, all: number): Mark { return t < all ? 'purple' : t < own ? 'green' : 'yellow'; }
  private sector(e: Entry, i: number) {
    const t = this.time - e.secStart, mark = this.grade(t, e.bestSecs[i], this.bestSecs[i]);
    if (i === 0) { e.secs = [null, null, null]; e.marks = [null, null, null]; }
    const diff = t - this.bestSecs[i];
    e.secs[i] = t; e.marks[i] = mark; e.secStart = this.time; e.sector = i + 1;
    if (e.lapValid) { e.bestSecs[i] = Math.min(e.bestSecs[i], t); this.bestSecs[i] = Math.min(this.bestSecs[i], t); }
    this.events.push({ type: 'sector', who: e, i, t, mark, diff });
  }
  private line(e: Entry) {
    if (e.lap > 0 && e.sector === 2) {
      this.sector(e, 2);
      const t = this.time - e.lapStart, mark = this.grade(t, e.best, this.bestLap), valid = e.lapValid;
      e.last = t; e.lapMark = valid ? mark : null; e.laps.push({ t, valid, tyre: e.car.compound });
      const best = valid && t < e.best;
      if (best) e.best = t;
      this.events.push({ type: 'lap', who: e, t, valid, mark, best });
      if (valid && t < this.bestLap) { this.bestLap = t; this.fastest = e; this.events.push({ type: 'fastest', who: e, t }); }
    }
    e.lap++; e.lapStart = e.secStart = this.time; e.lapValid = true; e.sector = 0; e.car.deployed = 0;
    if (this.opt.mode === 'race' && !e.finish && (e.lap > this.opt.laps || (this.finished && e.lap > 1))) {
      e.finish = this.time; e.done = e.lap - 1; this.finished = true; this.events.push({ type: 'finish', who: e });
      if (this.entries.every((q) => q.finish)) this.events.push({ type: 'final' });
    }
  }

  private rank() {
    const total = (e: Entry) => e.finish + e.penalty;
    this.order.sort((a, b) => {
      if (a.finish && b.finish) return b.done - a.done || total(a) - total(b); // 완주한 랩 수가 먼저
      if (a.finish || b.finish) return a.finish ? -1 : 1;
      return b.prog - a.prog;
    });
    const lead = this.order[0];
    this.order.forEach((e, i) => {
      e.pos = i + 1;
      if (e.finish && lead.finish) { e.gapLeader = total(e) - total(lead); e.gapAhead = i ? total(e) - total(this.order[i - 1]) : 0; return; }
      e.gapLeader = i ? this.gap(lead, e) : 0; e.gapAhead = i ? this.gap(this.order[i - 1], e) : 99;
    });
  }
  /** a 가 b 의 현재 위치를 지난 뒤 흐른 시간 */
  private gap(a: Entry, b: Entry) {
    const u = b.prog / CP, k = Math.floor(u), A = this.cp[a.id];
    if (k < 0 || A[k] < 0) return Math.max(0, (a.prog - b.prog) / Math.max(15, b.car.vx));
    const n = A[k + 1] >= 0 ? A[k + 1] : this.time;
    return Math.max(0, this.time - (A[k] + (n - A[k]) * (u - k)));
  }

  /** 지금 자리에서 랩 전체 목표 속도(레코드 라인 표시용) */
  lineSpeed(s: number) { return this.track.at(this.timeProfile, s); }

  /** 트랙 위로 되돌린다 */
  reset(e: Entry) {
    if (e.pit !== 'none' || this.phase !== 'race') return;
    const s = e.car.spot.s, p = this.track.pos(s, this.track.at(this.track.data.line, s)), c = e.car;
    c.x = p.x; c.y = p.y; c.yaw = p.yaw; c.vx = 12; c.vy = c.r = 0; c.gear = 1; c.ask = 0; c.ghost = true; /* 지나가는 차와 겹쳐도 부딪치지 않는다 */ c.spot = this.track.locate(p.x, p.y, c.spot.i); e.lapValid = false;
  }
}
