import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { Track, speedProfile, lapTime, type TrackData } from '../src/sim/track';
import { Car, collide, idle, type Env } from '../src/sim/car';
import { Race, type Assists, type RaceOptions, type RaceEvent } from '../src/sim/race';
import { PEOPLE } from '../src/sim/people';
import { T } from '../src/sim/tuning';

const load = (id: string) => new Track(JSON.parse(readFileSync(new URL(`../public/tracks/${id}.json`, import.meta.url), 'utf8')) as TrackData);
const ids = ['monza', 'silverstone', 'spa', 'monaco'];
const tracks = Object.fromEntries(ids.map((i) => [i, load(i)]));
const assists: Assists = { line: true, steer: 0, brake: false, tc: true, abs: true, gear: 'auto', pit: true };
const opt = (o: Partial<RaceOptions> = {}): RaceOptions => ({ mode: 'race', laps: 3, difficulty: 'normal', gridPos: 10, compound: 'M', team: 0, seed: 7, assists, ...o });
const env: Env = { grip: 1, dragMul: 1, liftMul: 1, tc: true, abs: true, gear: 'auto' };
const DT = 1 / 120;
/** 플레이어 자리도 자동 주행으로 채워 돌린다 */
function run(r: Race, sec: number, stop?: (r: Race) => boolean, input = idle()) {
  const ev: (RaceEvent & { at: number })[] = [];
  for (let t = 0; t < sec; t += DT) { r.update(DT, input); for (const e of r.events) ev.push({ ...e, at: r.time }); r.events.length = 0; if (stop?.(r)) break; }
  return ev;
}
const auto = (r: Race) => { const p = r.player; (r as any).entries.forEach((e: any) => (e.player = false)); return p; };

describe('서킷', () => {
  it.each(ids)('%s: (s,d) 변환이 되돌아온다', (id) => {
    const t = tracks[id];
    for (let s = 3; s < t.L; s += 97) for (const d of [-4, 0, 3.5]) {
      const p = t.pos(s, d), q = t.locate(p.x, p.y);
      expect(Math.abs(t.delta(s, q.s))).toBeLessThan(1.2); expect(Math.abs(q.d - d)).toBeLessThan(0.35);
    }
  });
  it.each(ids)('%s: 이상 랩타임이 실제 F1 부근이다', (id) => {
    const t = lapTime(tracks[id], speedProfile(tracks[id])); console.log(id, t.toFixed(1));
    const real: Record<string, number> = { monza: 80, silverstone: 86, spa: 105, monaco: 71 };
    expect(t / real[id]).toBeGreaterThan(0.9); expect(t / real[id]).toBeLessThan(1.15);
  });
});

describe('차량', () => {
  const t = tracks.monza;
  it('가속·최고 속도·제동 거리가 F1 수준이다', () => {
    const c = new Car(); c.place(t, t.L * 0.92, 0);
    const u = { ...idle(), throttle: 1 }; let t100 = 0, t200 = 0, time = 0, max = 0;
    const flat = Object.create(t) as Track; Object.defineProperty(flat, 'slope', { value: new Float64Array(t.n) }); Object.defineProperty(flat, 'vk', { value: new Float64Array(t.n) });
    while (time < 40) { c.step(flat, u, env, DT, 0); time += DT; if (!t100 && c.kmh > 100) t100 = time; if (!t200 && c.kmh > 200) t200 = time; max = Math.max(max, c.kmh); c.spot = { i: 5, s: 20, d: 0 }; }
    console.log('0-100', t100.toFixed(2), '0-200', t200.toFixed(2), 'vmax', max.toFixed(0));
    expect(t100).toBeGreaterThan(1.8); expect(t100).toBeLessThan(3.2); expect(t200).toBeLessThan(6.5); expect(max).toBeGreaterThan(300); expect(max).toBeLessThan(345);
    c.vx = 300 / 3.6; const x0 = Math.hypot(c.x, c.y); void x0; let dist = 0; u.throttle = 0; u.brake = 1;
    while (c.vx > 1) { dist += c.vx * DT; c.step(flat, u, env, DT, 0); c.spot = { i: 5, s: 20, d: 0 }; }
    console.log('300-0 제동', dist.toFixed(0), 'm'); expect(dist).toBeGreaterThan(70); expect(dist).toBeLessThan(150);
  });
  it('다운포스: 빠를수록 횡가속 한계가 커진다', () => {
    const lat = (kmh: number) => { const c = new Car(); c.place(t, 50, 0); c.vx = kmh / 3.6; let m = 0; for (let q = 0; q < 1; q += DT) { c.step(t, { ...idle(), steer: 1, throttle: 0.4 }, env, DT, 0); c.spot = { i: 5, s: 20, d: 0 }; m = Math.max(m, Math.abs(c.ay) / 9.81); } return m; };
    const a = lat(90), b = lat(180), d = lat(270); console.log('횡G', a.toFixed(2), b.toFixed(2), d.toFixed(2));
    expect(b).toBeGreaterThan(a * 1.15); expect(d).toBeGreaterThan(b * 1.15);
  });
  it('ERS 는 쓰면 줄고 제동하면 찬다', () => {
    const c = new Car(); c.place(t, 50, 0); c.vx = 60; const u = { ...idle(), throttle: 1, ers: true };
    for (let i = 0; i < 120; i++) c.step(t, u, env, DT, 0);
    const b = c.battery; expect(b).toBeLessThan(T.ers.store - 100000);
    for (let i = 0; i < 60; i++) c.step(t, { ...idle(), brake: 1 }, env, DT, 0);
    expect(c.battery).toBeGreaterThan(b);
  });
});

describe('규칙', () => {
  it('신호 다섯 개가 1초 간격으로 켜진 뒤 무작위로 꺼진다', () => {
    const go = (seed: number) => { const r = new Race(tracks.monza, opt({ seed }), PEOPLE); r.startLights(); const ev: number[] = []; let n = 0; for (let t = 0; t < 9 && r.phase === 'lights'; t += DT) { r.update(DT, idle()); for (const e of r.events) if (e.type === 'light') { n++; ev.push(r.clock); } r.events.length = 0; if ((r.phase as string) === 'race') return { n, ev, t }; } return { n, ev, t: 0 }; };
    const a = go(1), b = go(2); expect(a.n).toBe(5); a.ev.forEach((q, i) => expect(q).toBeCloseTo(i + 1, 1)); expect(a.t).toBeGreaterThan(5.3); expect(a.t).not.toBeCloseTo(b.t, 2);
  });
  it('조기 출발은 +5초', () => {
    const r = new Race(tracks.monza, opt(), PEOPLE); r.startLights(); const ev = run(r, 3, undefined, { ...idle(), throttle: 1 });
    expect(ev.filter((e) => e.type === 'jump').length).toBe(1); expect(r.player.penalty).toBe(5);
  });
  it('가만히 있으면 조기 출발이 아니다 (경사로 포함)', () => {
    for (const id of ids) { const r = new Race(tracks[id], opt(), PEOPLE); r.startLights(); const ev = run(r, 8.5, (q) => q.phase === 'race'); expect(ev.some((e) => e.type === 'jump')).toBe(false); }
  });
  it('네 바퀴가 나가면 랩이 무효가 된다', () => {
    const r = new Race(tracks.monza, opt({ mode: 'time' }), PEOPLE), p = r.player; p.lap = 1;
    const q = tracks.monza.pos(1500, tracks.monza.at(tracks.monza.data.wl, 1500) + 2.5); Object.assign(p.car, { x: q.x, y: q.y, yaw: q.yaw, vx: 20 }); p.car.spot = tracks.monza.locate(q.x, q.y); p.prevS = 1500;
    r.update(DT, idle()); expect(p.car.wheelsOut).toBe(4); expect(p.lapValid).toBe(false);
  });
  it('DRS 는 구역 안에서만 열리고 브레이크를 밟으면 닫힌다', () => {
    const t = tracks.monza, r = new Race(t, opt({ mode: 'time' }), PEOPLE), p = r.player; p.drsNext = true;
    const put = (s: number) => { p.car.place(t, s, 0); p.car.vx = 70; p.prevS = s; };
    put(t.L * 0.3); r.update(DT, { ...idle(), throttle: 1, drs: true }); expect(p.car.drsOpen).toBe(false);
    put(t.L * 0.52); r.update(DT, { ...idle(), throttle: 1, drs: true }); expect(p.car.drsOpen).toBe(true);
    r.update(DT, { ...idle(), throttle: 1 }); expect(p.car.drsOpen).toBe(true);
    r.update(DT, { ...idle(), brake: 1 }); expect(p.car.drsOpen).toBe(false);
  });
});

describe.each(ids)('AI 경주: %s', (id) => {
  it('20대가 피트를 거쳐 완주한다', { timeout: 120000 }, () => {
    const r = new Race(tracks[id], opt({ laps: 5 }), PEOPLE), me = auto(r); me.plan = [{ lap: 2, to: 'S' }];
    r.startLights(); const ev = run(r, 900, (q) => q.entries.every((e) => e.finish));
    const done = r.entries.filter((e) => e.finish).length, laps = ev.filter((e) => e.type === 'lap') as any[];
    const best = Math.min(...laps.map((e) => e.t)), pits = ev.filter((e) => e.type === 'pit' && e.what === 'go').length;
    const passes = r.order.reduce((q, e) => q + Math.abs(e.pos - 1 - e.id), 0);
    console.log(id, '완주', done, '최고랩', best.toFixed(2), '우승', r.order[0].finish.toFixed(0), '꼴찌', '+' + r.order[19].gapLeader.toFixed(0), '피트', pits, '순위변동', passes, '벌점', r.entries.reduce((q, e) => q + e.penalty, 0), '무효랩', laps.filter((l) => !l.valid).length, '/', laps.length);
    expect(done).toBe(20); expect(pits).toBeGreaterThanOrEqual(19);
    expect(r.entries.filter((e) => e.penalty).length).toBeLessThanOrEqual(1);
  });
});

/** 입문자처럼 가속만 누르고 있는 플레이어 */
function hold(id: string, stop: number) {
  const r = new Race(tracks[id], opt({ laps: 5, compound: 'S', gridPos: 10, assists: { line: true, steer: 0.75, brake: true, tc: true, abs: true, gear: 'auto', pit: true } }), PEOPLE); r.startLights(); let called = false;
  while (r.time < 900 && !r.player.finish) { if (stop && !called && r.player.lap === stop) { r.callPit('M'); called = true; } r.update(DT, { ...idle(), throttle: r.phase === 'race' ? 1 : 0, drs: true }); r.events.length = 0; }
  return r.player;
}
describe.each(ids)('조작 보조 많이: %s', (id) => {
  it('가속만 눌러도 완주하고, 피트 한 번이 전략으로 통한다', { timeout: 120000 }, () => {
    const a = hold(id, 0), b = hold(id, 2); console.log(id, '무정지', a.finish.toFixed(1), '1스톱', b.finish.toFixed(1));
    expect(a.finish).toBeGreaterThan(0); expect(b.finish).toBeGreaterThan(0); expect(b.stops).toBe(1);
    // 몬자는 코너가 적어 닳은 타이어로도 덜 느려진다. 의무 피트 규칙이 없는 지금은 무정지가 빠르다
    if (id !== 'monza') expect(b.finish).toBeLessThan(a.finish);
  });
});

describe('변속', () => {
  const tr = tracks.monza, go = (gear: Env['gear'], kmh: number, g: number, sec: number, press: (t: number) => { up?: boolean; down?: boolean }, thr = 1, brake = 0) => {
    const c = new Car(); c.place(tr, 100, 0); c.vx = kmh / 3.6; c.gear = g; const seen = [g];
    for (let i = 0; i < sec / DT; i++) { const p = press(i); c.step(tr, { ...idle(), throttle: thr, brake, gearUp: !!p.up, gearDown: !!p.down }, { ...env, gear }, DT, 0); if (c.gear !== seen[seen.length - 1]) seen.push(c.gear); }
    return { c, seen };
  };
  it('변속하는 사이에 이어서 눌러도 버려지지 않는다', () => { expect(go('manual', 250, 5, 0.5, (i) => ({ up: i === 0 || i === 2 }), 0.3).c.gear).toBe(7); });
  it('너무 일찍 누른 내림은 기다렸다가 들어간다', () => {
    const { c, seen } = go('manual', 150, 3, 0.8, (i) => ({ down: i === 0 }), 0, 1); expect(seen).toEqual([3, 2]); expect(c.kmh).toBeLessThan(150);
  });
  it('반자동은 놓쳐도 차가 대신 바꾸고, 수동은 한계 회전수에서 힘이 끊긴다', () => {
    const semi = go('semi', 60, 1, 8, () => ({})), man = go('manual', 60, 1, 8, () => ({})); expect(semi.c.gear).toBeGreaterThan(5); expect(man.c.gear).toBe(1); expect(man.c.kmh).toBeLessThan(105);
    expect(go('semi', 250, 7, 3, () => ({}), 0, 1).c.gear).toBeLessThan(4);
  });
  it('반자동을 하나도 안 눌러도 자동과 크게 차이 나지 않는다', () => { const a = go('auto', 60, 1, 8, () => ({})).c.kmh, s = go('semi', 60, 1, 8, () => ({})).c.kmh; console.log('8초 가속 자동', a.toFixed(0), '반자동 방치', s.toFixed(0)); expect(s).toBeGreaterThan(a * 0.95); });
});

describe('차끼리 충돌', () => {
  const tr = tracks.monza, pair = (ds: number, dd: number, va: number, vb: number, yaw = 0) => { const a = new Car(), b = new Car(); a.place(tr, 100, 0); b.place(tr, 100 + ds, dd); a.vx = va; b.vx = vb; a.yaw += yaw; return [a, b]; };
  const E = (c: Car) => 0.5 * T.car.mass * (c.vx ** 2 + c.vy ** 2) + 0.5 * T.car.inertia * c.r ** 2;
  it('나란히 겹치면 차 폭만큼 떨어지고, 닿지 않으면 그대로다', () => {
    const [a, b] = pair(0, 1.2, 50, 50); collide(a, b); expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1.95); const [c, d] = pair(0, 2.2, 50, 50); expect(collide(c, d)).toBe(0);
  });
  it('추돌하면 운동량이 보존되고 에너지가 늘지 않으며 돌지 않는다', () => {
    const [a, b] = pair(5.3, 0, 60, 45), e0 = E(a) + E(b); expect(collide(a, b)).toBeCloseTo(15, 0); expect(a.vx + b.vx).toBeCloseTo(105, 0); expect(b.vx).toBeGreaterThan(a.vx); expect(E(a) + E(b)).toBeLessThanOrEqual(e0); expect(Math.abs(a.r)).toBeLessThan(0.05);
  });
  it('어떤 각도로 부딪쳐도 값이 튀지 않는다', () => {
    for (let k = 0; k < 400; k++) { const [a, b] = pair(Math.sin(k) * 5, Math.cos(k * 1.7) * 2, 30 + (k % 50), 20 + (k % 37), k * 0.37), e0 = E(a) + E(b); collide(a, b); for (const v of [a.x, a.y, a.vx, a.vy, a.r, b.x, b.vx, b.r]) expect(Number.isFinite(v)).toBe(true); expect(E(a) + E(b)).toBeLessThan(e0 * 1.02); expect(Math.abs(a.r)).toBeLessThanOrEqual(T.contact.maxSpin); }
  });
  it('복귀한 차는 겹친 차가 비켜날 때까지 부딪치지 않는다', () => {
    const r = new Race(tr, opt(), PEOPLE); r.startLights(); run(r, 12, undefined, { ...idle(), throttle: 0 }); const p = r.player, o = r.entries.find((e) => e !== p)!; o.car.place(tr, p.car.spot.s, tr.at(tr.data.line, p.car.spot.s)); o.car.vx = 12; r.reset(p); expect(p.car.ghost).toBe(true); r.update(DT, idle()); expect(p.car.hit).toBeLessThan(0.05); expect(p.car.ghost).toBe(true);
    run(r, 20, () => !p.car.ghost, { ...idle(), brake: 0.4 }); expect(p.car.ghost).toBe(false);
  });
  it.each(ids)('%s: 첫 랩에서 차가 서로 파고들지 않는다', { timeout: 60000 }, (id) => {
    const r = new Race(tracks[id], opt({ seed: 21 }), PEOPLE); auto(r); r.startLights(); let deep = 0;
    run(r, 100, () => { const L = r.entries; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.pit === 'none' && b.pit === 'none' && !a.car.ghost && !b.car.ghost && Math.hypot(a.car.x - b.car.x, a.car.y - b.car.y) < 1.7) deep++; } return false; });
    expect(deep * DT).toBeLessThan(0.5);
  });
});
