/* 화면의 촘촘함을 기기의 힘에 맞춘다. 느리면 낮추고, 힘이 남으면 다시 올린다.
   올렸다가 느려졌으면 곧바로 되돌리고 다음 시도를 갑절로 늦춘다. 두 번 낮춰도 빨라지지 않으면(전지 절약으로 30장에 묶인 기기 따위) 되돌리고 세 분 동안 그대로 둔다 */
export class Pace {
  constructor(k = 1, min = .55, max = 1) { Object.assign(this, { k, min, max, fr: 0, slow: 0, fast: 0, wait: 3, old: 0, was: 0, t: 0, stuck: 0, miss: 0, from: k, base: 0 }); }
  set(k, how) { this.old = this.k; this.was = this.fr; this.how = how; this.k = k; this.t = this.slow = this.fast = 0; return true; }
  /* 촘촘함이 바뀌었으면 true */
  tick(dt, fast = 0) {
    this.fr = this.fr ? this.fr + (dt - this.fr) * .05 : dt; this.t += dt; this.stuck = Math.max(0, this.stuck - dt);
    if (this.how && this.t > 2.5) { const h = this.how; this.how = null;
      if (h === 'up' && this.fr > Math.max(.0225, this.was * 1.2)) { this.wait = Math.min(120, this.wait * 2); return this.set(this.old, null); }
      if (h === 'down') { if (this.fr < this.base * .94) this.miss = 0; else if (++this.miss > 1) { this.miss = 0; this.stuck = 180; return this.set(this.from, null); } } }
    if (this.how) return false;
    if (this.fr > .034) { this.fast = 0; if (!this.stuck && this.k > this.min + .001 && (this.slow += dt) > 5 - 3.4 * fast) { if (!this.miss) { this.from = this.k; this.base = this.fr; } return this.set(Math.max(this.min, this.k * .85), 'down'); } }
    else { this.slow = 0; if (this.fr < .0205 && this.k < this.max - .001) { if ((this.fast += dt) > this.wait) return this.set(Math.min(this.max, this.k * 1.18), 'up'); } else this.fast = 0; }
    return false;
  }
}
