/* 주인공, 적, 판정 */
import { THREE, clamp, lerp, damp, dampAng, angDiff, rand, pick } from './util.js';
import { Actor, MOVES } from './actor.js';
import { waveMesh } from './fx.js';
import { WATER } from './world.js';
import { CFG, COMBO, HEAVY, PLUNGE, FOE, GROUPS, SKILL, ARTS } from './data.js';
import { rankOf, forkOf, deep, ultReady, train, flow, setSchool, tune, bolt, skillPow, cur } from './arts.js';
import { play, Snd } from './sound.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _v = V(), _u = V();
export const G = { enemies: [], shots: [], npcs: [], mode: 'title', slow: 0, slowK: 1, stop: 0, shake: 0, time: 0, S: null };
export const newState = () => ({ flags: {}, xp: 0, lvl: 0, pts: 0, st: { body: 0, blade: 0, qi: 0, step: 0 }, sk: { wave: 1 }, school: 'moon', art: { moon: 0, wind: 0, thun: 0 }, way: { moon: 0, wind: 0, thun: 0 }, pot: CFG.potion, potMax: CFG.potion, herbs: 0, chests: {}, honor: 0, altar: 'village', done: {}, play: 0, hp: 1 });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const faceTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const later = (t, f) => G.timers.push({ t, f }); G.timers = [];

export const ME = { robe: '#eeebe2', trim: '#3f5f78', pants: '#4b5561', weapon: 'sword', ribbon: '#b23b30', pin: '#c9a552', skirt: .7 };
/* ── 주인공 ── */
export class Player {
  constructor(scene) {
    this.a = new Actor(scene, ME);
    this.pos = this.a.pos; this.vel = V(); this.kb = V(); this.reset();
  }
  get S() { return G.S; }
  /* 회상에서는 다른 사람의 몸으로 움직인다 */
  wear(look) { const o = this.a, a = new Actor(G.scene, look); a.pos.copy(o.pos); a.yaw = o.yaw; this.a = a; this.pos = a.pos; o.dispose(); }
  get hpM() { return CFG.hp + this.S.st.body * 18; } get mpM() { return CFG.mp + this.S.st.qi * 15; }
  get atkM() { return (1 + this.S.st.blade * .1) * (1 + this.flow * .06); } get busy() { return !['move', 'block'].includes(this.state); }
  reset() { this.state = 'move'; this.st = 0; this.ground = true; this.jumps = 0; this.dashes = 0; this.combo = 0; this.comboT = 0; this.inv = 0; this.post = 0; this.postT = 0; this.blockT = 9; this.buf = null; this.atk = null; this.sprint = false; this.lock = null; this.combat = 0; this.flow = 0; this.hits = 0; this.hitsT = 0; this.counterT = 0; this.linkT = 0; this.last = ''; this.freeT = 0; this.ult = null; this.vel?.set(0, 0, 0); this.kb?.set(0, 0, 0); this.safe = V(); this.stepT = 0; this.a?.stop(); if (this.a) { this.a.base = 'idle'; this.a.air = 0; } }
  full() { this.hp = this.hpM; this.mp = Math.max(this.mp || 0, this.mpM * .6); this.S.pot = this.S.potMax; this.post = 0; }
  place(x, z, yaw = Math.PI) { this.pos.set(x, G.world.floor(x, z, 999), z); this.a.yaw = yaw; this.vel.set(0, 0, 0); this.safe.copy(this.pos); }
  press(b) { this.buf = b; this.bufT = .28; }
  target(range = 6) { // 바라보거나 밀고 있는 쪽의 가까운 적
    if (this.lock && !this.lock.dead && dist(this.lock.pos, this.pos) < range + 4) return this.lock;
    const w = G.input.dir(), y = w.l > .3 ? w.yaw : this.a.yaw; let best = null, bs = 1e9;
    for (const e of G.enemies) { if (e.dead || e.pass || Math.abs(e.pos.y - this.pos.y) > 3) continue; const d = dist(e.pos, this.pos); if (d > range) continue; const s = d + Math.abs(angDiff(y, faceTo(this.pos, e.pos))) * 1.8; if (s < bs) { bs = s; best = e; } } return best;
  }
  set(s, t = 0) { this.state = s; this.st = t; this.t0 = t; }
  use(b) {
    const S = this.S, air = !this.ground;
    if (b === 'jump') { if (this.jumps >= 2 || this.swim) return true; this.vel.y = CFG.jump * (this.jumps ? .95 : 1); this.jumps++; this.ground = false; this.set('move'); this.a.stop(); play('jump'); G.fx.dust(this.pos, 7); if (this.jumps > 1) G.fx.ring(this.pos, 1.3, '#ffffff', .35, .05); return true; }
    if (b === 'dodge') { if (air && this.dashes) return true; if (air) { this.dashes = 1; this.vel.y = 2.4; } const w = G.input.dir(); this.dy = w.l > .2 ? w.yaw : this.a.yaw + (this.lock ? Math.PI : 0); this.set('dodge', CFG.dodge); this.inv = CFG.iframe + S.st.step * .02; this.perfect = false; this.a.stop(); this.a.hold('dodge'); if (!(w.l <= .2 && this.lock)) this.a.yaw = this.dy; play('dodge'); G.fx.dust(this.pos, 5); return true; }
    if (b === 'light' || b === 'heavy') {
      const t = this.target(b === 'heavy' ? 7.5 : 5.5);
      if (t && t.state === 'broken' && dist(t.pos, this.pos) < 4.2) return this.execute(t);
      if (air) { if (this.pos.y - G.world.floor(this.pos.x, this.pos.z, this.pos.y) > 1.1) { this.set('plunge', 3); this.a.play('plunge', 3, .1, .3); this.vel.y = -17; play('heavy'); return true; } }
      const A = b === 'heavy' ? HEAVY : COMBO[this.comboT > 0 ? this.combo % 4 : 0]; if (b === 'light') this.combo = (this.comboT > 0 ? this.combo % 4 : 0) + 1; this.start(tune(A, b === 'heavy'), t); return true;
    }
    if (b === 'ult') return this.unleash();
    if (SKILL[b]) {
      const K = SKILL[b], again = b === 'flash' && this.freeT > 0; setSchool(K.art); if (!S.sk[b]) { G.ui.toast(`${ARTS[K.art].name}. 초식은 아직 모른다`); return true; }
      const link = !again && this.linkT > 0 && this.last !== b, cost = again ? 0 : K.mp * (link ? .5 : 1), fk = forkOf(K.art); if (this.mp < cost) { G.ui.toast('내력이 모자라다'); play('block'); return true; }
      this.mp -= cost; this.linkT = 3; this.last = b; this.freeT = b === 'flash' && fk === 0 && !again ? 1.2 : 0; const pw = this.pw = skillPow(b) * (link ? 1.25 : 1); if (link) G.ui.brush('연환', this.a.chest(V()), ARTS[K.art].col2); const t = this.target(b === 'wave' ? 22 : 11); if (t) this.a.yaw = faceTo(this.pos, t.pos);
      if (b === 'wave') { this.start({ m: 'slashL', wind: .2, act: .1, rec: .32, dmg: 14, post: 14, range: 2.7, arc: 1.2, big: true, skill: true, col: '#25506e', col2: '#a8e2ff' }, null); this.atk.fn = () => { const y = this.a.yaw; const c = V(this.pos.x, this.pos.y + 1.1, this.pos.z), sl = t ? (t.pos.y - this.pos.y) / Math.max(3, dist(t.pos, this.pos)) : 0, m = this.atkM * pw; if (fk === 0) for (const s of [-.13, .13]) shoot('wave', this, c, y + s, sl, 20 * m, 17 * pw); else if (fk === 1) shoot('wave', this, c, y, sl, 40 * m, 50 * pw, { scale: 1.7, speed: 13, eat: true }); else shoot('wave', this, c, y, sl, 30 * m, 26 * pw); play('wave'); }; }
      if (b === 'whirl') { this.set('whirl', .8); this.inv = fk === 1 ? .85 : .3; this.fk = fk; this.a.play('spin', .06, .5, .3); this.wn = 0; play('heavy'); }
      if (b === 'flash') { this.set('flash', .46); this.inv = .5; this.dy = this.a.yaw; this.cut = new Set(); this.fk = fk; this.a.play('thrust', .1, .3, .3); play('wave'); G.slowmo(.12, .25); }
      return true;
    }
    if (b === 'potion') { if (S.pot <= 0 || this.hp >= this.hpM || air) { G.ui.toast(S.pot <= 0 ? '금창약이 없다. 향로에서 쉬면 채워진다' : '지금은 쓸 필요가 없다'); return true; } S.pot--; this.set('heal', .75); this.a.stop(); this.a.hold('fold'); later(.45, () => { if (this.state === 'heal') { this.hp = Math.min(this.hpM, this.hp + this.hpM * CFG.potionHeal); play('heal'); for (let i = 0; i < 12; i++) G.fx.p(this.pos.x + rand(-.5, .5), this.pos.y + rand(1.4), this.pos.z + rand(-.5, .5), 0, rand(.6, 1.6), 0, .8, .07, '#7fc08a', .8); } }); return true; }
    return true;
  }
  /* 절초: 기세 셋을 모두 쏟는다. 쓰는 동안은 맞지 않는다 */
  unleash() {
    const S = this.S, k = S.school, T = ARTS[k]; if (!ultReady()) { G.ui.toast(rankOf(k) < 3 ? `${T.name}이 3성이 되면 쓸 수 있다` : '기세가 모자라다'); return true; }
    this.flow = rankOf(k) >= 5 ? 1 : 0; const d = { moon: 1.25, wind: 1.6, thun: 1.2 }[k]; this.set('ult', d); this.inv = d + .3; this.ult = { k, t: 0, n: 0 }; const t = this.target(12); if (t) this.a.yaw = faceTo(this.pos, t.pos); this.a.stop(); this.a.hold('guardIdle'); if (k === 'wind') this.a.play('spin', .1, 1.2, .3); G.slowmo(.45, .2); G.shake = .4; play('ult'); G.fx.ring(this.pos, 5, T.col2, .6, .1); G.ui.ult(T.ult[0], T.col2); return true;
  }
  ultStep(dt, w) {
    const U = this.ult, p = this.pos, T = ARTS[U.k], m = this.atkM; U.t += dt;
    if (U.k === 'moon' && U.n < 3 && U.t > .22 + U.n * .3) { const t = this.target(22); if (t) this.a.yaw = faceTo(p, t.pos); this.a.play(['slashR', 'slashL', 'over'][U.n], .01, .1, .25); for (let i = -2; i <= 2; i++) shoot('wave', this, V(p.x, p.y + 1.1, p.z), this.a.yaw + i * .24, t ? (t.pos.y - p.y) / Math.max(3, dist(t.pos, p)) : 0, 12 * m, 9, { eat: true }); play('wave'); G.shake = .25; U.n++; }
    if (U.k === 'wind') { if (U.n < 7 && U.t > .15 + U.n * .18) { U.n++; this.gale(6.5, 7); this.strike({ m: 'spin', dmg: 19, post: 13, range: 4.8, arc: 3.2, big: U.n === 7, skill: true, col: T.col, col2: T.col2 }); G.fx.ring(p, 5.2, T.col2, .4, .3 + U.n * .2); G.fx.dust(p, 6, '#d6e6da', 5); } return [Math.sin(w.yaw) * w.l * 5, Math.cos(w.yaw) * w.l * 5]; }
    if (U.k === 'thun' && U.n < 5 && U.t > .2 + U.n * .17) {
      const L = G.enemies.filter((e) => !e.dead && !e.pass && dist(e.pos, p) < 13 && Math.abs(e.pos.y - p.y) < 3).sort((a, b) => (a === U.e) - (b === U.e) || dist(a.pos, p) - dist(b.pos, p)), e = L[0]; U.n++;
      if (e) { U.e = e; const y = L.length > 1 ? faceTo(p, e.pos) : faceTo(p, e.pos) + 2.3; for (let i = 0; i < 8; i++) G.fx.p(lerp(p.x, e.pos.x, i / 8), p.y + rand(.6, 1.5), lerp(p.z, e.pos.z, i / 8), 0, 0, 0, .35, .22, '#ffe9a8', .8); const x = e.pos.x - Math.sin(y) * 1.6, z = e.pos.z - Math.cos(y) * 1.6; if (G.world.out(x, z) < 1.5 && Math.abs(G.world.floor(x, z, e.pos.y + 1) - e.pos.y) < 1) { p.set(x, G.world.floor(x, z, e.pos.y + 1), z); G.world.collide(p); } this.a.yaw = faceTo(p, e.pos); this.a.play(U.n % 2 ? 'slashR' : 'slashL', .01, .08, .2); G.fx.arc(e.pos, this.a.yaw, 1.1, rand(-.8, .8), U.n % 2 ? 1 : -1, 3.4, T.col, '#ffffff', .4); bolt(e.pos); play('bolt'); hurt(e, 30 * m, 26, { big: 1, skill: 1, yaw: this.a.yaw }); G.stop = .05; G.shake = .35; }
    }
    return [0, 0];
  }
  /* 둘레의 적을 끌어당긴다. 두목은 버틴다 */
  gale(r, v) { for (const e of G.enemies) { const d = dist(e.pos, this.pos); if (e.dead || e.pass || e.boss || d > r || d < 1.6) continue; const y = faceTo(e.pos, this.pos); e.kb.set(Math.sin(y) * v, 0, Math.cos(y) * v); } }
  around(r, dmg, post, not) { for (const e of [...G.enemies]) if (e !== not && !e.dead && !e.pass && dist(e.pos, this.pos) < r && Math.abs(e.pos.y - this.pos.y) < 2.2) hurt(e, dmg * this.atkM, post, { skill: 1, yaw: faceTo(this.pos, e.pos) }); }
  struck(n) { if (!n) return; const a = this.hits; this.hits += n; this.hitsT = 2.6; if (this.S.school === 'wind' && Math.floor(this.hits / 8) > Math.floor(a / 8)) flow('질풍'); }
  start(A, t) {
    this.atk = { ...A, t: 0, hit: false, tgt: t }; this.set('attack', A.wind + A.act + A.rec); this.a.hold('guardIdle'); this.a.play(A.m, A.wind, A.act, A.rec); if (t) this.a.yaw = faceTo(this.pos, t.pos); else { const w = G.input.dir(); if (w.l > .3) this.a.yaw = w.yaw; }
  }
  execute(t) {
    this.set('exec', .95); this.inv = 1.2; this.a.yaw = faceTo(this.pos, t.pos); this.a.hold('guardIdle'); this.a.play('thrust', .3, .12, .5); t.hold = 1.1; const d = V(Math.sin(this.a.yaw), 0, Math.cos(this.a.yaw)); this.pos.x = t.pos.x - d.x * 1.5; this.pos.z = t.pos.z - d.z * 1.5; G.world.collide(this.pos); G.zoom = 1;
    later(.32, () => { if (t.dead) return; const c = t.a.chest(V()); G.slowmo(.3, .12); G.shake = .5; play('break'); play('big'); G.fx.ink(c, 40, '#15131a', 8, .16); G.fx.ink(c, 14, '#a32620', 6, .12); G.fx.arc(this.pos, this.a.yaw, 1.2, .5, 1, 3.6, '#121015', '#ffffff', .5); G.ui.brush('파훼', t.a.chest(V())); t.state = 'chase'; t.post = 0; t.cd = .8; hurt(t, t.boss ? t.hpM * .12 + 20 : 999, 0, { exec: 1 }); const k = this.S.school; this.hp = Math.min(this.hpM, this.hp + this.hpM * (k === 'wind' ? .18 : .1)); this.mp = Math.min(this.mpM, this.mp + (k === 'moon' ? 40 : 20)); if (k === 'thun') { bolt(t.pos); play('bolt'); this.around(4.5, 14, 34, t); } flow(''); });
    return true;
  }
  strike(A) {
    const c = this.a.yaw, T = cur(), F = MOVES[A.m].fx, sz = (A.big ? 1.25 : 1) * (A.range * .92); G.fx.arc(this.pos, c, A.m === 'over' ? 1.25 : 1.15, F[0], F[1], sz, A.col || T.col, A.col2 || T.col2, A.big ? .36 : .28); play(A.big ? 'heavy' : 'swing'); let n = 0;
    for (const e of G.enemies) { if (e.dead || e.pass) continue; const d = dist(e.pos, this.pos); if (d > A.range + (e.a.look.scale - 1) * .8 || Math.abs(e.pos.y - this.pos.y) > 2.2) continue; if (d > .9 && Math.abs(angDiff(c, faceTo(this.pos, e.pos))) > A.arc) continue; if (hurt(e, A.dmg * this.atkM, A.post * this.atkM, { big: A.big, heavy: A.heavy, skill: A.skill, brk: A === PLUNGE, yaw: c })) n++; }
    this.struck(n); if (n && A.counter) flow(''); if (n && A.heavy && deep('thun')) { G.fx.ring(this.pos, 3.6, T.col2, .35, .2); this.around(3.6, 9, 14); }
    if (n) { this.mp = Math.min(this.mpM, this.mp + CFG.mpHit); G.stop = A.big ? .085 : .045; G.shake = Math.max(G.shake, A.big ? .28 : .12); } return n;
  }
  update(dt) {
    const S = this.S, W = G.world, a = this.a, p = this.pos, I = G.input, free = G.mode === 'play'; const w = free ? I.dir() : { l: 0, yaw: a.yaw };
    this.inv -= dt; this.counterT -= dt; this.linkT -= dt; this.freeT -= dt; if (this.hits && (this.hitsT -= dt) < 0) this.hits = 0; this.comboT -= dt; this.blockT += dt; this.combat -= dt; this.postT -= dt; this.bufT -= dt; if (this.bufT < 0) this.buf = null; if (this.postT < 0) this.post = Math.max(0, this.post - dt * (this.state === 'block' ? 14 : 28));
    this.mp = Math.min(this.mpM, this.mp + dt * CFG.mpRegen * (1 + S.st.qi * .2) * (this.combat > 0 ? .45 : 2.2)); if (this.lock && (this.lock.dead || dist(this.lock.pos, p) > 26)) this.lock = null;
    if (this.state === 'dead') { this.move(dt, 0, 0); a.speed = 0; a.update(dt); return; }
    this.st -= dt; if (free && this.buf) { const A = this.atk, can = this.state === 'move' || this.state === 'block' || (this.state === 'attack' && A.t > A.wind + A.act + (this.buf === 'light' ? .07 : .0)) || (this.state === 'attack' && A.t < A.wind * .6 && this.buf === 'dodge') || (this.state === 'dodge' && this.st < .1) || (this.state === 'flash' && this.st < .1); if (can && !(this.swim && this.buf !== 'jump')) { const b = this.buf; this.buf = null; this.use(b); } }
    let sp = 0, mx = 0, mz = 0; const base = CFG.walk * (1 + S.st.step * .04);
    if (this.state === 'move' || this.state === 'block') {
      if (free && I.block && this.ground && !this.swim) { if (this.state !== 'block') { this.set('block'); this.blockT = 0; } } else if (this.state === 'block') this.set('move');
      this.sprint = this.state === 'move' && (I.sprint || I.run) && w.l > .5; const fight = this.combat > 0 || this.lock; sp = w.l * (this.state === 'block' ? 2.2 : this.swim ? 2.3 : this.sprint ? CFG.sprint * (1 + S.st.step * .04) : base); if (w.l < .12) sp = 0;
      mx = Math.sin(w.yaw) * sp; mz = Math.cos(w.yaw) * sp; const tg = this.lock || (this.state === 'block' && this.target(8)); a.strafe = 0;
      if (tg && !this.sprint) { a.yaw = dampAng(a.yaw, faceTo(p, tg.pos), 14, dt); a.strafe = 1; } else if (sp > .2) a.yaw = dampAng(a.yaw, w.yaw, 13, dt);
      a.base = this.state === 'block' ? 'block' : !this.ground ? (this.vel.y > 0 ? 'jump' : 'fall') : fight && !this.sprint ? 'guardIdle' : 'idle';
    } else if (this.state === 'attack') {
      const A = this.atk; A.t += dt; const t = A.tgt; if (t && !t.dead && A.t < A.wind + .04) a.yaw = dampAng(a.yaw, faceTo(p, t.pos), 20, dt);
      if (A.t < A.wind + A.act && A.t > A.wind * .3) { const d = t && !t.dead ? dist(t.pos, p) - 1.55 * t.a.look.scale : 1; const v = t ? clamp(d / .1, 0, A.lunge || 13) : (A.lunge ? 7 : 2.6); mx = Math.sin(a.yaw) * v; mz = Math.cos(a.yaw) * v; }
      if (!A.hit && A.t >= A.wind) { A.hit = true; this.comboT = .75; this.strike(A); A.fn?.(); } if (this.st <= 0) this.set('move');
    } else if (this.state === 'dodge') { const k = clamp(this.st / CFG.dodge); const v = 4 + 11.5 * k; mx = Math.sin(this.dy) * v; mz = Math.cos(this.dy) * v; if (this.st <= 0) { this.set('move'); a.base = 'idle'; } if (Math.random() < .5) G.fx.p(p.x, p.y + rand(.3, 1.3), p.z, 0, 0, 0, .3, .2, '#efece4', .35, 0, .4); }
    else if (this.state === 'plunge') { mx = Math.sin(a.yaw) * 5; mz = Math.cos(a.yaw) * 5; if (this.ground) { a.play('plunge', .01, .1, .3); this.set('land', .32); this.strike(PLUNGE); G.fx.ring(p, 3.2, '#2a2730', .4); G.fx.dust(p, 14, '#cdbfa5', 3.5); G.shake = Math.max(.3, G.shake); play('big'); } }
    else if (this.state === 'whirl') { mx = Math.sin(w.yaw) * w.l * 3; mz = Math.cos(w.yaw) * w.l * 3; const k = .8 - this.st; if (this.fk === 0 && this.wn < 3) this.gale(7, 6); if (this.wn < 3 && k > .08 + this.wn * .17) { this.wn++; const n = this.strike({ m: 'spin', dmg: 15 * this.pw, post: 15 * this.pw, range: 4.0, arc: 3.2, big: this.wn === 3, skill: true, col: '#1f4a3f', col2: '#c2f0d8' }); if (n && this.fk === 1) this.hp = Math.min(this.hpM, this.hp + this.hpM * .015 * n); G.fx.ring(p, 4, '#d8efe4', .4, .8); } if (this.st <= 0) this.set('move'); }
    else if (this.state === 'flash') { if (this.st < .36 && this.st > .12) { mx = Math.sin(this.dy) * 40; mz = Math.cos(this.dy) * 40; for (let i = 0; i < 3; i++) G.fx.p(p.x + rand(-.2, .2), p.y + rand(.3, 1.6), p.z + rand(-.2, .2), 0, 0, 0, .45, .28, '#1a1820', .5, 0, .3); for (const e of G.enemies) if (!e.dead && !e.pass && !this.cut.has(e) && dist(e.pos, p) < 2.1 && Math.abs(e.pos.y - p.y) < 2.5) { this.cut.add(e); later(.16, () => { if (hurt(e, 46 * this.atkM * this.pw, 42 * this.atkM * this.pw, { big: 1, skill: 1, yaw: this.dy })) this.struck(1); G.fx.arc(e.pos, this.dy, 1.1, rand(-.6, .6), 1, 3.4, '#5a3a12', '#ffffff', .4); G.shake = .4; G.stop = .07; play('big'); }); } } if (this.st <= 0) { this.set('move'); if (this.fk === 1) { bolt(p); play('bolt'); G.shake = .4; this.around(4.2, 16 * this.pw, 36 * this.pw); } } }
    else if (this.state === 'ult') { [mx, mz] = this.ultStep(dt, w); if (this.st <= 0) { this.set('move'); this.ult = null; } }
    else if (['hit', 'broken', 'heal', 'exec', 'land', 'act'].includes(this.state)) { if (this.st <= 0) { this.set('move'); a.base = 'idle'; } }
    this.move(dt, mx, mz); a.air = this.ground || this.swim ? 0 : 1; a.speed = ['move', 'block'].includes(this.state) ? Math.hypot(this.rx || 0, this.rz || 0) : 0; a.update(dt);
    if (this.ground && a.speed > 1) { this.stepT -= dt * a.speed; if (this.stepT < 0) { this.stepT = 2.3; if (this.onWater) { play('splash'); W.ripple(p.x, p.z); } else { play('step'); if (this.sprint) G.fx.dust(p, 2); } } }
  }
  move(dt, mx, mz) {
    const p = this.pos, W = G.world, v = this.vel, k = this.ground ? 16 : 5; this.rx = damp(this.rx || 0, mx, this.state === 'move' ? k : 40, dt); this.rz = damp(this.rz || 0, mz, this.state === 'move' ? k : 40, dt);
    const n = Math.max(1, Math.ceil(Math.hypot(this.rx, this.rz) * dt / .3)), sx = (this.rx + this.kb.x) * dt / n, sz = (this.rz + this.kb.z) * dt / n;
    for (let i = 0; i < n; i++) {
      const ox = p.x, oz = p.z; p.x += sx; p.z += sz; W.collide(p); const o = W.out(p.x, p.z);
      if ((o > 12 && o > W.out(ox, oz)) || (this.ground && W.h(p.x, p.z) - W.h(ox, oz) > Math.hypot(p.x - ox, p.z - oz) * 1.35 + .02 && W.h(p.x, p.z) > p.y + .02)) { p.x = ox; p.z = oz; }
      if (G.arena) { const d = Math.hypot(p.x - G.arena.x, p.z - G.arena.z); if (d > G.arena.r) { p.x = G.arena.x + (p.x - G.arena.x) / d * G.arena.r; p.z = G.arena.z + (p.z - G.arena.z) / d * G.arena.r; } }
    }
    this.kb.multiplyScalar(Math.exp(-7 * dt)); let f = W.floor(p.x, p.z, p.y); this.onWater = false; this.swim = false;
    if (f < WATER - .3 && W.inLake(p.x, p.z)) { if ((this.sprint || this.state === 'dodge') && this.mp > 1 && p.y > WATER - .3) { f = WATER; if (p.y < WATER + .1) { this.onWater = true; this.mp -= CFG.waterCost * dt; } } else { f = Math.max(f, WATER - 1.05); if (p.y < WATER - .5) this.swim = true; } }
    if (!this.ground || p.y > f + .5) { if (this.ground) { this.ground = false; this.jumps = Math.max(this.jumps, 1); } v.y -= CFG.gravity * dt; if (G.input.glide && v.y < CFG.glide && this.state === 'move') v.y = CFG.glide; p.y += v.y * dt; if (p.y <= f && v.y <= 0) { if (v.y < -5) { play(this.swim ? 'splash' : 'land'); G.fx.dust(p, 6); } p.y = f; v.y = 0; this.ground = true; this.jumps = this.dashes = 0; } }
    else { p.y = p.y < f ? Math.min(f, damp(p.y, f, 22, dt) + .02) : damp(p.y, f, 22, dt); v.y = 0; }
    if (this.ground && !this.swim && !this.onWater && W.out(p.x, p.z) < 1.5) this.safe.copy(p);
    if (p.z < -125 && W.out(p.x, p.z) > 6 && p.y < W.h(this.safe.x, this.safe.z) - 9) { p.copy(this.safe); p.y += .1; v.set(0, 0, 0); this.kb.set(0, 0, 0); this.hp = Math.max(1, this.hp - 12); G.ui.toast('구름을 딛고 간신히 돌아왔다'); }
  }
  hurt(e, A) { // 적의 공격이 닿은 순간. 회피 → 흘리기 → 막기 → 피해 순으로 본다
    if (this.state === 'dead' || this.state === 'exec' || G.mode !== 'play') return 'none'; this.combat = 5; const from = e.pos, S = this.S, c = this.a.chest(V());
    if (this.inv > 0) { if (this.state === 'dodge' && !this.perfect) { this.perfect = true; this.mp = Math.min(this.mpM, this.mp + CFG.mpDodge); G.slowmo(.4, .3); G.ui.brush('잔영', c, '#dfe9ee'); if (S.school === 'wind') { flow(''); if (deep('wind')) { G.fx.ring(this.pos, 3.4, '#c2f0d8', .4, .6); play('wave'); this.around(3.4, 16, 14); } } } return 'dodge'; }
    const front = Math.abs(angDiff(this.a.yaw, faceTo(this.pos, from))) < 1.9; const mid = V((from.x + this.pos.x) / 2, this.pos.y + 1.25, (from.z + this.pos.z) / 2);
    if (this.state === 'block' && front && !A.red) {
      if (this.blockT < CFG.parry + S.st.step * .02 + (S.school === 'moon' ? .04 : 0)) { this.mp = Math.min(this.mpM, this.mp + CFG.mpParry); this.blockT = 0; this.a.play('up', .001, .05, .16); G.stop = .07; G.shake = Math.max(G.shake, .16); play('clang'); G.fx.spark(mid, 22); G.fx.glint(mid, false, 1.3); G.ui.brush('흘리기', c, '#f4e3b4'); if (S.school === 'moon') { flow(''); this.counterT = 1.6; } this.post = Math.max(0, this.post - 12); if (e.a) { posture(e, 32 * this.atkM); if (!e.boss && e.state !== 'broken') flinch(e, .5); } return 'parry'; }
      this.post += A.dmg * (deep('moon') ? .8 : 1.6); this.postT = 1; play('block'); G.fx.spark(mid, 7); this.kb.set(Math.sin(faceTo(from, this.pos)) * 3.5, 0, Math.cos(faceTo(from, this.pos)) * 3.5); if (this.post >= CFG.posture) { this.post = 0; this.set('broken', 1.3); this.a.stop(); this.a.hold('broken'); play('break'); G.ui.toast('자세가 무너졌다!'); } return 'block';
    }
    const d = A.dmg * CFG.foeDmg * (1 - S.st.body * .04) * (this.state === 'broken' ? 1.3 : 1) * (this.state === 'attack' && this.atk.armor ? .7 : 1); this.hp -= d; this.hits = 0; if (A.red || A.dmg >= 15) this.flow = Math.max(0, this.flow - 1); G.hurtK = 1; G.shake = Math.max(G.shake, .35); play('hit'); G.fx.ink(c, 12, '#8f201b', 4); this.a.hitFlash(0x661111, .12); const y = faceTo(from, this.pos), kk = A.red || A.dmg > 18 ? 11 : 5.5; this.kb.set(Math.sin(y) * kk, 0, Math.cos(y) * kk);
    if (this.hp <= 0) { this.hp = 0; if (e.spar) { this.hp = 1; G.onSpar?.(false); return 'hit'; } this.set('dead', 9); this.a.stop(); this.a.hold('down'); G.slowmo(1.2, .3); play('die'); G.onDeath(); return 'hit'; }
    if (!['flash', 'whirl', 'ult'].includes(this.state) && !(this.state === 'attack' && this.atk.armor)) { this.set('hit', A.red ? .5 : .32); this.a.stop(); this.a.hold('hit'); } this.inv = .45; return 'hit';
  }
}

/* ── 적 ── */
export function spawn(type, x, z, o = {}) {
  const T = FOE[type], a = new Actor(G.scene, pick(T.look)); const e = { type, T, a, pos: a.pos, home: V(x, 0, z), hp: T.hp, hpM: T.hp, post: 0, postM: T.post, boss: T.boss, spar: T.spar, state: 'idle', cd: rand(.6, 1.6), side: Math.random() < .5 ? 1 : -1, kb: V(), vy: 0, fl: 0, arm: 0, hold: 0, phase: 1, ...o };
  a.pos.set(x, G.world.floor(x, z, 999), z); a.yaw = o.yaw ?? rand(6.28); a.hold(T.boss ? 'guardIdle' : 'idle'); G.enemies.push(e); return e;
}
export function spawnGroup(id) { if (G.S.done[id]) return; for (const [t, x, z] of GROUPS[id]) spawn(t, x, z, { group: id }); }
export function clearFoes() { for (const e of G.enemies) e.a.dispose(); G.enemies = []; for (const s of G.shots) G.scene.remove(s.m); G.shots = []; }
export function resetFoes() { clearFoes(); Object.keys(GROUPS).forEach(spawnGroup); }
function flinch(e, t) { e.st = e.state === 'flinch' ? Math.max(e.st, t) : t; e.state = 'flinch'; e.atk = null; e.a.stop(); e.a.hold('hit'); e.a.root.updateMatrixWorld(); }
function posture(e, v) { if (e.state === 'broken' || e.dead) return; e.post += v; e.postT = 1.6; if (e.post >= e.postM) { e.post = 0; e.state = 'broken'; e.st = e.boss ? 3 : 2.6; e.atk = null; e.a.stop(); e.a.hold('broken'); play('break'); G.slowmo(.35, .3); G.fx.ring(e.pos, 2.6, '#ffd98a', .5, 1); G.fx.spark(e.a.chest(V()), 24); G.ui.hint(G.touch ? '빈틈이다! 공격으로 파훼하자' : '빈틈이다! 왼쪽 버튼으로 파훼하자', 'break'); } }
export function hurt(e, dmg, post, o = {}) {
  if (e.dead || e.inv > 0) return false; const P = G.player, c = e.a.chest(V()); P.combat = 6; alert(e);
  const brk = o.heavy || o.skill || o.brk, idle = ['chase', 'idle', 'rest'].includes(e.state), thun = o.heavy && G.S.school === 'thun';
  /* 막는 적: 가벼운 검은 튕기고, 두 번 튕기면 되받아친다. 강공과 무공은 막기를 깬다 */
  if (e.state === 'guard' && !o.exec) {
    if (!brk) { play('clang'); G.fx.spark(c, 12); e.a.play('up', .001, .08, .2); G.stop = .03; posture(e, post * .35); if (e.state === 'guard' && ++e.blk >= 2) { e.state = 'chase'; e.cd = 0; } return false; }
    play('break'); G.fx.spark(c, 22); G.ui.brush('깨기', c, '#ffd98a'); post += 24; dmg *= 1.2; e.state = 'chase'; if (!e.boss) flinch(e, .8); if (o.heavy) flow('');
  }
  /* 끊기: 적이 치려는 순간을 뇌정의 강공으로 먼저 친다 */
  else if (thun && e.state === 'attack' && !e.atk.hit && !(e.cutT > G.time)) { e.cutT = G.time + (e.boss ? 6 : 0); G.ui.brush('끊기', c, '#ffe08a'); play('bolt'); bolt(e.pos, 4); G.slowmo(.2, .3); post += 20; if (e.boss) { e.state = 'chase'; e.atk = null; e.cd = .9; e.a.stop(); e.a.hold('guardIdle'); } else flinch(e, .9); flow(''); }
  if (!o.exec && idle && e.T.guard && Math.random() < e.T.guard && !brk) { e.state = 'guard'; e.st = rand(.9, 1.5); e.blk = 1; G.ui.tip('guard'); play('clang'); G.fx.spark(c, 12); e.a.hold('block'); e.a.play('up', .001, .08, .2); posture(e, post * .5); return false; }
  if (e.state === 'broken' && !o.exec) dmg *= 1.35; e.hp -= dmg; train(o.skill ? 2 : 1); play(o.big ? 'big' : 'hit'); G.fx.ink(c, o.big ? 20 : 9, '#17151a', o.big ? 6 : 4, .1); G.fx.ink(c, 4, e.T.look[0].wood ? '#b08a5a' : '#8f201b', 4, .07); e.a.hitFlash(0x665544, .08);
  if (o.yaw !== undefined && !e.boss) { const k = (o.big ? 7 : 3.2) / e.a.look.scale; e.kb.set(Math.sin(o.yaw) * k, 0, Math.cos(o.yaw) * k); }
  if (e.hp <= 0) { if (e.boss) { e.hp = 1; if (e.spar) return G.onSpar?.(true), true; e.dead = true; e.state = 'down'; e.a.stop(); e.a.hold('broken'); G.slowmo(1.4, .2); G.shake = .6; play('gong'); G.onBoss(e); return true; } die(e); return true; }
  if (e.boss && e.T.two && e.phase === 1 && e.hp < e.hpM * .5) { G.onPhase(e); return true; }
  posture(e, post * (e.boss ? CFG.bossPost : 1)); if (e.state === 'broken') return true;
  if (!e.T.armor && !e.boss) { e.fl++; e.flT = 1.2; if (e.fl <= 4 && !(e.atk && e.atk.lit && !o.big)) flinch(e, o.big ? .5 : .3); else if (e.fl > 4) { e.fl = 0; e.state = 'chase'; e.cd = 0; } } else if (o.big && e.atk && !e.atk.lit && !e.boss) flinch(e, .3);
  return true;
}
function die(e) { train(4); e.dead = true; e.state = 'dead'; e.st = 2.2; e.a.stop(); e.a.hold('down'); if (e.kb.lengthSq() < 9) e.kb.set(-Math.sin(e.a.yaw) * 5, 0, -Math.cos(e.a.yaw) * 5); gain(e.T.xp); if (G.player.lock === e) G.player.lock = null; if (e.group && !G.enemies.some((q) => q.group === e.group && !q.dead)) G.onGroup?.(e.group); }
export function gain(x) { const S = G.S; S.xp += x; while (S.lvl < CFG.xp.length && S.xp >= CFG.xp[S.lvl]) { S.lvl++; S.pts += CFG.points; G.player.hp = G.player.hpM; G.ui.level(S.lvl); play('learn'); } }
function alert(e) { if (e.state === 'idle') { e.state = 'chase'; e.cd = rand(.5, 1.1); } if (e.group) for (const q of G.enemies) if (q.group === e.group && q.state === 'idle') { q.state = 'chase'; q.cd = rand(.5, 1.5); } }

export function updateFoes(dt) {
  const P = G.player, W = G.world; let busy = 0; for (const e of G.enemies) if (e.state === 'attack' && !e.boss) busy++;
  for (const e of [...G.enemies]) {
    const a = e.a, d = dist(e.pos, P.pos); if (d > 75 && !e.boss) { a.visible(false); continue; } if (!a.root.visible) a.visible(true);
    e.inv -= dt; e.flT -= dt; if (e.flT < 0) e.fl = 0; e.postT -= dt; if (e.postT < 0 && e.state !== 'broken') e.post = Math.max(0, e.post - dt * 14); if (e.hold > 0) { e.hold -= dt; a.speed = 0; a.update(dt); continue; }
    let mx = 0, mz = 0; const y = faceTo(e.pos, P.pos), T = e.T, live = G.mode === 'play' && P.state !== 'dead';
    if (e.state === 'idle') { if (live && !e.pass && d < (T.ranged ? 19 : 14) && Math.abs(P.pos.y - e.pos.y) < 6 && !(e.boss && !e.go)) alert(e); if (e.boss && e.go) e.state = 'chase'; }
    else if (e.state === 'chase') {
      if (!live) { a.speed = 0; } else {
        P.combat = Math.max(P.combat, 2.5); e.cd -= dt * (e.phase > 1 ? 1.35 : 1); a.yaw = dampAng(a.yaw, y, 9, dt); const pref = T.pref || 2.7;
        if (!e.boss && dist(e.home, e.pos) > 42) { e.state = 'back'; }
        else if (d > pref + 1.2) { const s = T.sp * (d > 7 ? 1.35 : 1); mx = Math.sin(y) * s; mz = Math.cos(y) * s; } else if (T.ranged && d < 7) { mx = -Math.sin(y) * 2.6; mz = -Math.cos(y) * 2.6; }
        else { e.sw = (e.sw || 0) - dt; if (e.sw < 0) { e.sw = rand(1, 2.4); e.side *= -1; } const s = 1.5 * e.side; mx = Math.cos(y) * s; mz = -Math.sin(y) * s; }
        if (e.cd <= 0 && (e.boss || busy < CFG.tokens)) { const L = T.atk.filter((q) => (!q.p2 || e.phase > 1) && (d < 4.6 ? !(q.s[0].shoot && !T.ranged && Math.random() < .7) : d < q.s[0].range + 1.6 || (q.far && d < 16))); if (L.length && (Math.abs(P.pos.y - e.pos.y) < 4)) { let r = rand(L.reduce((s, q) => s + q.w, 0)), q = L[0]; for (const x of L) { r -= x.w; if (r <= 0) { q = x; break; } } if (!e.boss) busy++; begin(e, q.s, 0); } }
      }
    } else if (e.state === 'attack') {
      const A = e.atk; A.t += dt; const Q = A.a, sp = e.phase > 1 ? .9 : 1, wd = Q.wind * sp; if (A.t < wd - .1) a.yaw = dampAng(a.yaw, y, 10, dt); const gl = Q.red ? Math.min(wd * .9, .62) : .34;
      if (!A.lit && A.t > wd - gl) { A.lit = true; G.fx.glint(a.tip(V()), Q.red, a.look.scale); play(Q.red ? 'danger' : 'warn'); if (Q.leap) { e.vy = 7.5; } }
      if (Q.leap && A.t > wd - .55 && A.t < wd) { const v = clamp(d - 1.8, 0, 9) / .5; mx = Math.sin(a.yaw) * v; mz = Math.cos(a.yaw) * v; }
      else if (!Q.leap && A.t > wd - .13 && A.t < wd + Q.act) { const v = clamp((d - 1.5) / .08, 0, Q.lunge); mx = Math.sin(a.yaw) * v; mz = Math.cos(a.yaw) * v; if (Q.dash) { for (let i = 0; i < 2; i++) G.fx.p(e.pos.x, e.pos.y + rand(.3, 1.6), e.pos.z, 0, 0, 0, .4, .3, '#3a0f12', .6, 0, .3); } }
      if (!A.hit && A.t >= wd) { A.hit = true; const F = MOVES[Q.m].fx; if (Q.shoot) { const sp0 = V(e.pos.x, e.pos.y + 1.2, e.pos.z); shoot(Q.shoot, e, sp0, a.yaw, (P.pos.y - e.pos.y) / Math.max(3, d), Q.dmg, 0); play(Q.shoot === 'arrow' ? 'bow' : 'wave'); } if (Q.shoot !== 'arrow') { G.fx.arc(e.pos, a.yaw, 1.15 * a.look.scale, F[0], F[1], Q.range * .95, Q.red ? '#8c1712' : '#4b4148', Q.red ? '#ff8a6a' : '#e8e2d6', .3); play('swing'); } if (Q.quake) { G.fx.ring(e.pos, Q.range + .6, '#7a2018', .45); G.fx.dust(e.pos, 16, '#bfae92', 4); G.shake = Math.max(G.shake, .4); play('big'); } if (!Q.shoot) A.on = .1 + (Q.dash ? .1 : 0); }
      if (A.on > 0) { A.on -= dt; const hd = dist(e.pos, P.pos); if (hd < Q.range + .1 && Math.abs(P.pos.y - e.pos.y) < (Q.m === 'sweep' ? .8 : 1.9) && (hd < 1 || Math.abs(angDiff(a.yaw, faceTo(e.pos, P.pos))) < Q.arc)) { A.on = 0; const r = P.hurt(e, Q); if (r === 'parry' && e.state !== 'attack') { step(e, dt, 0, 0); a.update(dt); continue; } } }
      if (A.t > wd + Q.act + Q.rec) { if (A.i + 1 < A.s.length && live) begin(e, A.s, A.i + 1); else { e.state = 'chase'; e.atk = null; e.cd = e.boss ? rand(.3, .9) : rand(1.2, 2.6); } }
    } else if (e.state === 'flinch') { e.st -= dt; if (e.st <= 0) { e.state = 'chase'; e.cd = Math.min(e.cd, rand(.3, .9)); a.hold('guardIdle'); } }
    else if (e.state === 'guard') { e.st -= dt; a.base = 'block'; a.yaw = dampAng(a.yaw, y, 8, dt); if (e.st <= 0 || !live) { e.state = 'chase'; e.cd = e.boss ? .15 : rand(.2, .6); a.hold('guardIdle'); } }
    else if (e.state === 'broken') { e.st -= dt; if (e.st <= 0) { e.state = 'chase'; e.cd = .5; a.hold('guardIdle'); } }
    else if (e.state === 'back') { const h = faceTo(e.pos, e.home); a.yaw = dampAng(a.yaw, h, 8, dt); mx = Math.sin(h) * 4.5; mz = Math.cos(h) * 4.5; e.hp = Math.min(e.hpM, e.hp + dt * 30); if (dist(e.pos, e.home) < 2) e.state = 'idle'; }
    else if (e.state === 'dead') { e.st -= dt; if (e.st < 1 && !e.puff) { e.puff = 1; const c = V().copy(e.pos); c.y += .3; for (let i = 0; i < 26; i++) G.fx.p(c.x + rand(-.8, .8), c.y + rand(-.2, .3), c.z + rand(-.8, .8), rand(-.4, .4), rand(.3, 1.6), rand(-.4, .4), rand(.6, 1.3), rand(.12, .3), '#1b191e', .7, 0, .5, 1); a.visible(false); } if (e.st <= 0) { a.dispose(); G.enemies.splice(G.enemies.indexOf(e), 1); continue; } if (e.puff) continue; }
    if (['chase', 'back'].includes(e.state)) a.base = 'guardIdle'; else if (e.state === 'idle') a.base = e.pose || (e.boss ? 'guardIdle' : 'idle');
    step(e, dt, mx, mz); a.speed = e.state === 'attack' ? 0 : Math.hypot(mx, mz); a.strafe = a.speed < 2 ? 1 : 0; a.update(dt);
  }
}
function begin(e, s, i) { const Q = s[i], k = e.phase > 1 ? .9 : 1; e.state = 'attack'; e.atk = { s, i, a: Q, t: 0, hit: false, lit: false, on: 0 }; e.a.hold('guardIdle'); e.a.play(Q.m, Q.wind * k, Q.act, Q.rec); }
function step(e, dt, mx, mz) {
  const p = e.pos, W = G.world, ox = p.x, oz = p.z; p.x += (mx + e.kb.x) * dt; p.z += (mz + e.kb.z) * dt; e.kb.multiplyScalar(Math.exp(-7 * dt)); W.collide(p); if (W.out(p.x, p.z) > 5 && W.out(p.x, p.z) > W.out(ox, oz) || W.h(p.x, p.z) < WATER) { p.x = ox; p.z = oz; }
  if (!e.dead) { for (const q of G.enemies) if (q !== e && !q.dead) sep(p, q.pos, .95); if (G.player.state !== 'dodge' && !['flash', 'ult'].includes(G.player.state)) sep(p, G.player.pos, .95 * e.a.look.scale); }
  if (G.arena && e.boss) { const d = Math.hypot(p.x - G.arena.x, p.z - G.arena.z); if (d > G.arena.r) { p.x = G.arena.x + (p.x - G.arena.x) / d * G.arena.r; p.z = G.arena.z + (p.z - G.arena.z) / d * G.arena.r; } }
  const f = W.floor(p.x, p.z, p.y); if (e.vy || p.y > f + .5) { e.vy -= 20 * dt; p.y += e.vy * dt; if (p.y <= f) { p.y = f; e.vy = 0; } } else p.y = damp(p.y, f, 18, dt); e.a.air = 0;
}
function sep(p, q, r) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { const k = (r - d) / d * .5; p.x += dx * k; p.z += dz * k; } }

/* ── 날아가는 것 ── */
const arrowG = new THREE.CylinderGeometry(.018, .018, .9, 5).rotateX(Math.PI / 2);
export function shoot(kind, from, p, yaw, slope, dmg, post, o = {}) {
  const mine = from === G.player, m = kind === 'arrow' ? new THREE.Mesh(arrowG, new THREE.MeshBasicMaterial({ color: '#2a211a' })) : mine ? waveMesh('#1d4663', '#d6f2ff') : waveMesh('#5a1a1c', '#ffd2c2'); m.position.copy(p); m.rotation.set(-Math.atan(slope), yaw, 0, 'YXZ'); G.scene.add(m);
  const v = kind === 'arrow' ? 25 : o.speed || (mine ? 24 : 17); if (o.scale) m.scale.setScalar(o.scale); G.shots.push({ kind, eat: o.eat, sz: o.scale || 1, from, mine, m, v: V(Math.sin(yaw) * v, slope * v, Math.cos(yaw) * v), dmg, post, life: 1.3, hit: new Set() });
}
export function updateShots(dt) {
  const P = G.player; for (const s of [...G.shots]) {
    s.life -= dt; const p = s.m.position; p.addScaledVector(s.v, dt); let end = s.life <= 0 || G.world.solid(p.x, p.y, p.z) || p.y < G.world.h(p.x, p.z) - .2;
    if (s.kind === 'wave' && Math.random() < .7) G.fx.p(p.x + rand(-.4, .4), p.y + rand(-.8, .8), p.z + rand(-.4, .4), 0, 0, 0, .3, .12, s.mine ? '#1d3f58' : '#5a1a1c', .6);
    if (s.mine && s.eat) for (const q of G.shots) if (!q.mine && q.m.position.distanceTo(p) < 1.6 * s.sz) { q.life = 0; G.fx.spark(q.m.position, 8); }
    if (s.mine) { for (const e of G.enemies) if (!e.dead && !e.pass && !s.hit.has(e) && dist(e.pos, p) < 1.35 * (s.sz || 1) && Math.abs(e.pos.y + 1.1 - p.y) < 1.8) { s.hit.add(e); if (hurt(e, s.dmg, s.post, { big: s.kind === 'wave', skill: s.kind === 'wave', yaw: Math.atan2(s.v.x, s.v.z) })) P.struck(1); G.stop = .04; if (s.kind === 'arrow') end = true; } }
    else if (dist(P.pos, p) < .75 && Math.abs(P.pos.y + 1.1 - p.y) < 1.2) { const r = P.hurt({ pos: V(p.x - s.v.x, p.y, p.z - s.v.z), spar: s.from.spar }, { dmg: s.dmg }); if (r === 'parry') { s.mine = true; s.v.multiplyScalar(-1.3); s.m.rotation.y += Math.PI; s.life = 1.2; s.dmg *= 2; s.post = 24; s.hit.clear(); end = false; } else if (r !== 'dodge') end = true; }
    if (end) { G.scene.remove(s.m); G.shots.splice(G.shots.indexOf(s), 1); }
  }
}
G.slowmo = (t, k) => { G.slow = Math.max(G.slow, t); G.slowK = k; };
