import { T, clamp } from '../sim/tuning';
import type { Race, Entry } from '../sim/race';

interface Voice { osc: OscillatorNode[]; filter: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode }
/** 모든 소리를 Web Audio 로 합성한다. V6 4행정 엔진은 한 바퀴에 세 번 폭발하므로 기본음 = rpm / 60 × 3. */
export class Sound {
  private ctx: AudioContext | null = null; private master!: GainNode; private me!: Voice; private others: Voice[] = []; private whine!: { o: OscillatorNode; g: GainNode }; private wind!: { f: BiquadFilterNode; g: GainNode }; private squeal!: { f: BiquadFilterNode; g: GainNode }; private kerb!: { o: OscillatorNode; g: GainNode }; private noise!: AudioBuffer;
  volume = 0.7; muted = false; private gear = 1; private hit = 0;
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext()); this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; this.master.connect(comp).connect(c.destination); this.master.gain.value = 0;
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 511.5 - 1) * 2.6; curve[i] = Math.tanh(x + 0.35 * x * x) * 0.8; }
    const voice = (full: boolean): Voice => {
      const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 0.9; const shape = c.createWaveShaper(); shape.curve = curve; const gain = c.createGain(); gain.gain.value = 0; const pan = c.createStereoPanner(); const osc: OscillatorNode[] = [];
      for (const [type, mul, lv] of (full ? [['sawtooth', 1, 0.34], ['square', 0.5, 0.2], ['sawtooth', 0.3333, 0.2], ['sawtooth', 2.01, 0.12], ['triangle', 0.1667, 0.16]] : [['sawtooth', 1, 0.4], ['square', 0.5, 0.25]]) as [OscillatorType, number, number][]) { const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.value = lv; o.detune.value = mul * 7; (o as OscillatorNode & { mul: number }).mul = mul; o.connect(g).connect(shape); o.start(); osc.push(o); }
      shape.connect(filter).connect(gain).connect(pan).connect(this.master); return { osc, filter, gain, pan };
    };
    this.me = voice(true); this.others = [voice(false), voice(false), voice(false)];
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; g.gain.value = 0; o.connect(g).connect(this.master); o.start(); this.whine = { o, g };
    const nz = (type: BiquadFilterType, f0: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = f0; f.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(this.master); s.start(); return { f, g }; };
    this.wind = nz('bandpass', 700, 0.5); this.squeal = nz('bandpass', 1150, 7);
    const k = c.createOscillator(), kg = c.createGain(), kf = c.createBiquadFilter(); k.type = 'square'; kf.type = 'lowpass'; kf.frequency.value = 260; kg.gain.value = 0; k.connect(kf).connect(kg).connect(this.master); k.start(); this.kerb = { o: k, g: kg };
  }
  private set(p: AudioParam, v: number, t = 0.03) { p.setTargetAtTime(v, this.ctx!.currentTime, t); }
  private tone(v: Voice, rpm: number, thr: number, level: number, dop = 1) { const f = (rpm / 60) * 3 * dop; for (const o of v.osc) this.set(o.frequency, f * (o as OscillatorNode & { mul: number }).mul, 0.018); this.set(v.filter.frequency, 600 + thr * 4200 + rpm * 0.16, 0.05); this.set(v.gain.gain, level, 0.04); }
  update(race: Race, e: Entry, thr: number, active: boolean) {
    if (!this.ctx) return; this.set(this.master.gain, active && !this.muted ? this.volume * 0.62 : 0, 0.08); if (!active) return;
    const c = e.car, v = c.v; this.tone(this.me, c.rpm, thr, c.shifting > 0 ? 0.05 : 0.13 + thr * 0.15); if (c.gear !== this.gear) { if (c.gear > this.gear) this.burst(90, 0.09, 0.35, 'lowpass'); else this.burst(420, 0.12, 0.22, 'bandpass'); this.gear = c.gear; }
    this.set(this.whine.o.frequency, c.ersOn ? 1900 + v * 26 : 900 + v * 20); this.set(this.whine.g.gain, c.ersOn ? 0.03 : c.ax < -8 ? 0.018 : 0.004);
    this.set(this.wind.g.gain, clamp((v / 95) ** 2 * (c.drsOpen ? 0.3 : 0.22), 0, 0.3)); this.set(this.wind.f.frequency, 380 + v * 13);
    const sl = clamp((c.slip / T.tyre.peakSlip - 0.95) * 1.1, 0, 1) * clamp(v / 15, 0, 1) + c.lock * 0.8; this.set(this.squeal.g.gain, c.grass ? 0 : Math.min(0.28, sl * 0.24)); this.set(this.squeal.f.frequency, 900 + v * 7);
    this.set(this.kerb.o.frequency, clamp(v / (c.grass ? 0.5 : 0.85), 8, 110)); this.set(this.kerb.g.gain, (c.kerb * 0.5 + c.grass * 0.35) * clamp(v / 12, 0, 1)); if (c.hit > 0.4 && c.hit > this.hit + 0.2) this.burst(160, 0.25, 0.7 * c.hit, 'lowpass'); this.hit = c.hit;
    const near = race.entries.filter((o) => o !== e).map((o) => ({ o, d: Math.hypot(o.car.x - c.x, o.car.y - c.y) })).sort((a, b) => a.d - b.d);
    this.others.forEach((V, i) => { const q = near[i]; if (!q || q.d > 130) { this.set(V.gain.gain, 0, 0.1); return; } const o = q.o.car, dx = o.x - c.x, dy = o.y - c.y, side = (-dx * Math.sin(c.yaw) + dy * Math.cos(c.yaw)) / Math.max(q.d, 4); const rel = ((o.vx * Math.cos(o.yaw) - c.vx * Math.cos(c.yaw)) * dx + (o.vx * Math.sin(o.yaw) - c.vx * Math.sin(c.yaw)) * dy) / Math.max(q.d, 3); this.tone(V, o.rpm, 0.7, 0.13 / (1 + q.d * 0.09), 343 / (343 + rel)); this.set(V.pan.pan, clamp(-side, -0.9, 0.9)); });
  }
  private burst(freq: number, len: number, level: number, type: BiquadFilterType) { const c = this.ctx!; const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = c.createGain(); g.gain.setValueAtTime(level, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + len); s.connect(f).connect(g).connect(this.master); s.start(0, Math.random()); s.stop(c.currentTime + len); }
  beep(freq: number, len = 0.12, level = 0.22) { const c = this.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = freq; g.gain.setValueAtTime(level, c.currentTime); g.gain.setValueAtTime(level, c.currentTime + len * 0.7); g.gain.linearRampToValueAtTime(0, c.currentTime + len); o.connect(g).connect(this.master); o.start(); o.stop(c.currentTime + len); }
  gun() { for (let i = 0; i < 4; i++) setTimeout(() => this.ctx && this.burst(1700, 0.32, 0.3, 'bandpass'), i * 90); }
}
