/* 구름을 타고 빨리 날 때의 길잡이. 어디를 먼저 받을지(look), 땅을 어디까지 잘게 나눌지(cap), 발밑의 잔것을 심을지(low), 화면을 얼마나 흐릴지(rush)를 한곳에서 정한다.
   땅의 세 단: L0 늘 남는 넓은 조각(z8~11)과 안개 / L1 빠를 때의 산줄기·강·집의 윤곽(z12~16) / L2 낮고 느릴 때의 잔결, 풀, 소품(z17~18) */
import { clamp, damp, smooth } from './util.js';
export const TUNE = { ahead: 2.6, mid: 60, high: 240, low: 95, ms: 8, up: 2 };
export class Flight {
  constructor() { this.look = { x: 0, y: 0, z: 0 }; this.rush = 0; this.cap = 18; this.low = true; this.fast = 0; this.alt = 0; this.on = false; }
  /* g 발밑 땅의 높이 */
  update(p, g, dt) {
    const up = p.state === 'cloud' || p.state === 'air' || p.state === 'glide', alt = this.alt = g === g ? Math.max(0, p.y - g) : this.alt; this.on = up && (alt > 25 || p.v > 30);
    this.fast = this.on ? smooth(26, 80, p.v) : 0; this.rush = damp(this.rush, this.fast * smooth(20, 70, alt), 1.1, dt);
    /* 내려가기 시작하면 닿을 높이와 자리를 미리 셈해, 착지할 둘레의 잔결과 풀을 앞당겨 부른다 */
    const vy = Math.min(0, p.vy || 0), soon = Math.max(0, alt + vy * TUNE.ahead), t = vy < -2 ? Math.min(TUNE.ahead * 1.6, alt / -vy) : TUNE.ahead, k = this.on ? t : 0;
    this.look.x = p.x + Math.sin(p.yaw) * p.v * k; this.look.z = p.z + Math.cos(p.yaw) * p.v * k; this.look.y = p.y + vy * k;
    /* 문턱에서 오락가락하지 않게 내려갈 때와 올라갈 때의 금을 달리한다 */
    const h = (a, was) => soon > a * (was ? .82 : 1.08); this.cap = !this.on ? 18 : h(TUNE.high, this.cap < 17) ? 16 : h(TUNE.mid, this.cap < 18) && p.v > 20 ? 17 : 18; this.low = !(this.on && h(TUNE.low, !this.low));
    this.head = this.fast > .05 ? [Math.sin(p.yaw), Math.cos(p.yaw)] : null; return this;
  }
  /* 한 장면에 이어 짓기에 쓸 시간(ms). 앞 장면이 늦었으면 아낀다 */
  budget(dt) { return this.on ? clamp(TUNE.ms - Math.max(0, dt * 1000 - 24) * .15, 3, TUNE.ms) : 5; }
}
