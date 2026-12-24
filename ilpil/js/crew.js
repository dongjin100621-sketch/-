/* 땅 일꾼: 고도 자료 풀기, 벼랑과 강바닥 다듬기, 땅 조각의 꼭짓점 셈, 물길 그림을 다른 실(Web Worker)에 맡긴다.
   화면을 그리는 실은 다 된 배열을 넘겨받아(transferable) 붙이기만 한다. 일꾼을 못 쓰는 브라우저에서는 on 이 false 라 모두 제자리에서 한다 */
export const paper = (w, h) => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
class Hand {
  constructor(dead) { this.q = new Map(); this.id = 0; this.w = new Worker(new URL('./landworker.js', import.meta.url), { type: 'module' }); this.w.onmessage = ({ data: d }) => { const j = this.q.get(d.id); if (!j) return; this.q.delete(d.id); d.err ? j[1](new Error(d.err)) : j[0](d.r); }; this.w.onerror = this.w.onmessageerror = () => dead(); }
  ask(m) { return new Promise((ok, no) => { m.id = ++this.id; this.q.set(m.id, [ok, no]); this.w.postMessage(m); }); }
}
export const crew = {
  on: false, held: {},
  start() { if (typeof document === 'undefined' || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || new URLSearchParams(location.search).has('noworker')) return; try { const c = new OffscreenCanvas(1, 1).getContext('2d'); if (!c) return; const dead = () => this.stop(); this.land = new Hand(dead); this.map = new Hand(dead); this.on = true; this.set(this.held); } catch { this.on = false; } },
  /* 일꾼이 넘어지면 맡긴 일을 모두 되돌려받아 제자리에서 다시 한다 */
  stop() { if (!this.on) return; this.on = false; console.warn('땅 일꾼이 멈춰 제자리에서 셈한다'); for (const h of [this.land, this.map]) { h.w.terminate(); for (const [, no] of h.q.values()) no(new Error('crew')); h.q.clear(); } },
  /* 평평하게 고를 자리와 길이의 기준처럼 셈에 드는 값. 바뀔 때마다 알린다 */
  set(o) { Object.assign(this.held, o); if (this.on) for (const h of [this.land, this.map]) h.w.postMessage({ t: 'set', ...o }); },
};
