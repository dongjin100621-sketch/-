import { clamp } from './sim/tuning';
import { idle, type Controls } from './sim/car';
export type Action = 'cam' | 'pause' | 'reset' | 'pitS' | 'pitM' | 'pitH' | 'mute' | 'tower' | 'gear';
const KEYS: Record<string, Action> = { KeyC: 'cam', Escape: 'pause', KeyR: 'reset', Digit1: 'pitS', Digit2: 'pitM', Digit3: 'pitH', KeyM: 'mute', Tab: 'tower', KeyT: 'gear' };

/** 키보드(부드럽게 꺾임)·게임패드·터치를 하나의 Controls 로 합친다. */
export class Input {
  private down = new Set<string>(); private steer = 0; private thr = 0; private brk = 0; private padPrev: boolean[] = [];
  on: (a: Action) => void = () => {}; active = false; look = false; source: 'key' | 'pad' | 'touch' = 'key';
  touch = { steer: 0, thr: 0, brk: 0, drs: false, ers: false };
  private gearUp = false; private gearDown = false;
  constructor() {
    addEventListener('keydown', (e) => {
      if (!this.active && e.code !== 'Escape') return; const t = e.target as HTMLElement; if (t.tagName === 'INPUT') return;
      if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return; this.down.add(e.code); this.source = 'key';
      if (e.code === 'KeyE' || e.code === 'PageUp') this.gearUp = true; if (e.code === 'KeyQ' || e.code === 'PageDown') this.gearDown = true; if (KEYS[e.code]) this.on(KEYS[e.code]);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => this.down.clear());
  }
  clear() { this.down.clear(); this.gearUp = this.gearDown = false; this.steer = this.thr = this.brk = 0; this.touch = { steer: 0, thr: 0, brk: 0, drs: false, ers: false }; }
  read(dt: number, v: number): Controls {
    const u = idle(), k = (...c: string[]) => c.some((q) => this.down.has(q)), ramp = (a: number, b: number, up: number, dn: number) => a + clamp(b - a, -(Math.abs(b) < Math.abs(a) || a * b < 0 ? dn : up) * dt, (Math.abs(b) < Math.abs(a) || a * b < 0 ? dn : up) * dt);
    const want = (k('ArrowLeft', 'KeyA') ? 1 : 0) - (k('ArrowRight', 'KeyD') ? 1 : 0);
    // 디지털 입력 램핑: 빠를수록 천천히 꺾고, 놓으면 빨리 돌아온다
    this.steer = ramp(this.steer, want, 4.2 - Math.min(2.2, v * 0.032), 7); this.thr = ramp(this.thr, k('ArrowUp', 'KeyW') ? 1 : 0, 5, 9); this.brk = ramp(this.brk, k('ArrowDown', 'KeyS') ? 1 : 0, 6, 10);
    u.steer = this.steer; u.throttle = this.thr; u.brake = this.brk; u.drs = k('Space'); u.ers = k('ShiftLeft', 'ShiftRight'); this.look = k('KeyB');
    const pad = navigator.getGamepads?.()?.find((p) => p?.connected && p.buttons.length > 7);
    if (pad) {
      const dz = (x: number) => { const a = Math.max(0, Math.abs(x) - 0.08) / 0.92; return Math.sign(x) * a ** 1.5; }, b = pad.buttons, s = -dz(pad.axes[0]), hit = (i: number) => b[i]?.pressed && !this.padPrev[i];
      if (Math.abs(s) > 0.02 || b[7].value > 0.05 || b[6].value > 0.05) this.source = 'pad';
      if (this.source === 'pad') { u.steer = s; u.throttle = b[7].value; u.brake = b[6].value; }
      u.ers ||= b[0].pressed; u.drs ||= b[2].pressed; this.look ||= b[1].pressed; if (hit(5)) this.gearUp = true; if (hit(4)) this.gearDown = true; if (hit(10)) this.on('gear'); if (hit(3)) this.on('cam'); if (hit(9)) this.on('pause'); if (hit(8)) this.on('reset'); if (hit(14)) this.on('pitS'); if (hit(12)) this.on('pitM'); if (hit(15)) this.on('pitH');
      this.padPrev = b.map((q) => q.pressed);
    }
    if (this.source === 'touch') { u.steer = this.touch.steer; u.throttle = this.touch.brk ? 0 : this.touch.thr; u.brake = this.touch.brk; u.drs = this.touch.drs; u.ers = this.touch.ers; }
    u.gearUp = this.gearUp; u.gearDown = this.gearDown; this.gearUp = this.gearDown = false; return u;
  }
  /** 터치 조작 패널 연결 */
  bindTouch(root: HTMLElement) {
    root.querySelectorAll<HTMLElement>('[data-g]').forEach((b) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.source = 'touch'; if (b.dataset.g === 'up') this.gearUp = true; else this.gearDown = true; b.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('on')); b.addEventListener('contextmenu', (e) => e.preventDefault()); });
    const pad = root.querySelector<HTMLElement>('#tSteer')!, knob = pad.querySelector<HTMLElement>('i')!; let id = -1, x0 = 0;
    pad.addEventListener('pointerdown', (e) => { id = e.pointerId; x0 = e.clientX; pad.setPointerCapture(id); this.source = 'touch'; });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const d = clamp((e.clientX - x0) / 75, -1, 1); this.touch.steer = -Math.sign(d) * Math.abs(d) ** 1.3; knob.style.transform = `translateX(${d * 60}px)`; });
    const end = () => { id = -1; this.touch.steer = 0; knob.style.transform = ''; }; pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    root.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => { const k = b.dataset.t as 'thr' | 'brk' | 'drs' | 'ers', set = (v: boolean) => { this.source = 'touch'; b.classList.toggle('on', v); if (k === 'thr' || k === 'brk') this.touch[k] = v ? 1 : 0; else this.touch[k] = v; }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); }); b.addEventListener('pointerup', () => set(false)); b.addEventListener('pointercancel', () => set(false)); b.addEventListener('contextmenu', (e) => e.preventDefault()); });
  }
}
