/* 파일 없이 소리와 음악을 만든다 (Web Audio) */
let A = null, out, mus, sfx, nb, verb;
export const Snd = { on: true, mood: 'calm', music: .55, fx: .8 };
export function initSound() {
  if (A) { if (A.state === 'suspended') A.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); out = A.createDynamicsCompressor(); out.connect(A.destination);
  mus = A.createGain(); sfx = A.createGain(); mus.connect(out); sfx.connect(out);
  nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ib = A.createBuffer(2, A.sampleRate * 2.2, A.sampleRate); for (let c = 0; c < 2; c++) { const x = ib.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3); }
  verb = A.createConvolver(); verb.buffer = ib; const vg = A.createGain(); vg.gain.value = .35; verb.connect(vg); vg.connect(mus);
  const w = A.createBufferSource(); w.buffer = nb; w.loop = true; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .5; const g = A.createGain(); g.gain.value = .022; const l = A.createOscillator(), lg = A.createGain(); l.frequency.value = .09; lg.gain.value = .014; l.connect(lg); lg.connect(g.gain); l.start(); w.connect(f); f.connect(g); g.connect(sfx); w.start();
  volume(); setInterval(tick, 60);
}
export function volume() { if (!A) return; mus.gain.value = Snd.on ? Snd.music : 0; sfx.gain.value = Snd.on ? Snd.fx : 0; }
export function hush(v) { if (!A) return; if (v) A.suspend(); else A.resume(); }
const noise = (t, d, f0, f1, g, q = 1.2, type = 'bandpass') => { const s = A.createBufferSource(); s.buffer = nb; const f = A.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); const v = A.createGain(); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + d * .25); v.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f); f.connect(v); v.connect(sfx); s.start(t, Math.random()); s.stop(t + d + .02); };
const tone = (t, d, f0, f1, g, type = 'sine', to = sfx) => { const o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); const v = A.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v); v.connect(to); o.start(t); o.stop(t + d + .02); };
const S = {
  flow: (t) => { tone(t, .5, 880, 890, .1, 'triangle'); tone(t + .05, .5, 1320, 1330, .07, 'triangle'); }, full: (t) => [660, 880, 1320].forEach((f, i) => tone(t + i * .06, .8, f, f * 1.004, .1, 'triangle')), stance: (t) => { noise(t, .22, 700, 2200, .16, 2); tone(t, .3, 440, 660, .07, 'triangle'); },
  ult: (t) => { tone(t, 1.2, 82, 40, .7); tone(t, 1.4, 392, 390, .12, 'triangle'); noise(t, .6, 300, 4000, .35, 1.5); }, bolt: (t) => { noise(t, .5, 5200, 200, .7, .5); tone(t, .5, 110, 32, .6); },
  swing: (t) => noise(t, .17, 900, 2600, .22, 1.4), heavy: (t) => { noise(t, .3, 400, 1700, .34, 1); }, hit: (t) => { noise(t, .1, 1500, 300, .5, .7); tone(t, .14, 170, 60, .4); }, big: (t) => { noise(t, .28, 900, 120, .7, .6); tone(t, .35, 130, 38, .7); },
  clang: (t) => { for (const [f, g, d] of [[1870, .13, .5], [2790, .1, .42], [4130, .07, .3], [5230, .05, .2]]) tone(t, d, f * (1 + Math.random() * .02), f * .995, g, 'triangle'); noise(t, .05, 5000, 3000, .3, .8); }, block: (t) => { tone(t, .12, 620, 380, .16, 'square'); noise(t, .08, 2300, 900, .3, 1); },
  warn: (t) => { tone(t, .28, 1480, 1500, .1, 'triangle'); tone(t, .3, 2220, 2230, .06, 'triangle'); }, danger: (t) => { tone(t, .4, 330, 300, .17, 'sawtooth'); tone(t, .4, 349, 318, .14, 'sawtooth'); }, dodge: (t) => noise(t, .2, 500, 1500, .2, .8), jump: (t) => noise(t, .24, 350, 1300, .2, 1), land: (t) => { tone(t, .1, 110, 55, .28); noise(t, .08, 500, 200, .14); }, step: (t) => noise(t, .05, 420 + Math.random() * 200, 220, .05, .8), splash: (t) => noise(t, .15, 1800, 700, .13, .7),
  break: (t) => { S.clang(t); tone(t, .7, 90, 34, .8); noise(t, .5, 2400, 160, .5, .5); }, wave: (t) => { noise(t, .5, 600, 3400, .4, 2); tone(t, .4, 700, 240, .1, 'triangle'); }, heal: (t) => [523, 659, 784].forEach((f, i) => tone(t + i * .09, .5, f, f, .09, 'triangle')), ui: (t) => pluck(t, 660, .12, sfx), page: (t) => noise(t, .09, 2600, 1500, .07, .6), learn: (t) => [392, 440, 587, 659, 880].forEach((f, i) => pluck(t + i * .11, f, .28, sfx)), bow: (t) => { tone(t, .13, 300, 120, .2, 'triangle'); noise(t, .2, 1700, 3200, .14, 2); }, die: (t) => { tone(t, 1.6, 140, 40, .5); pluck(t + .1, 147, .4, sfx); }, gong: (t) => { for (const [f, g] of [[98, .3], [147, .2], [211, .13], [283, .09], [391, .05]]) tone(t, 3, f, f * .985, g); noise(t, 1.2, 900, 300, .14, .4); },
};
export function play(n) { if (A && Snd.on && S[n]) S[n](A.currentTime + .002); }
/* 가야금 비슷한 뜯는 소리 */
const PB = new Map();
function pluck(t, f, g, to = mus) {
  const k = Math.round(f); let b = PB.get(k);
  if (!b) { const sr = A.sampleRate, n = Math.floor(sr * 2.2), p = Math.round(sr / f); b = A.createBuffer(1, n, sr); const d = b.getChannelData(0); let lp = 0; for (let i = 0; i < p; i++) { lp += ((Math.random() * 2 - 1) - lp) * .55; d[i] = lp; } for (let i = p; i < n; i++) d[i] = (d[i - p] * .5 + d[i - p + 1 < i ? i - p + 1 : i - p] * .5) * .9965; PB.set(k, b); }
  const s = A.createBufferSource(); s.buffer = b; s.detune.setValueAtTime(-25, t); s.detune.linearRampToValueAtTime(0, t + .07); const v = A.createGain(); v.gain.value = g; s.connect(v); v.connect(to); if (to === mus) v.connect(verb); s.start(t);
}
const flute = (t, f, d, g) => { const o = A.createOscillator(), v = A.createGain(), l = A.createOscillator(), lg = A.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f * .97, t); o.frequency.linearRampToValueAtTime(f, t + .12); l.frequency.value = 5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .012, t + d * .6); l.connect(lg); lg.connect(o.frequency); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + .18); v.gain.linearRampToValueAtTime(.0001, t + d); o.connect(v); v.connect(mus); v.connect(verb); o.start(t); l.start(t); o.stop(t + d); l.stop(t + d); };
const drum = (t, lo, g) => { tone(t, .3, lo ? 105 : 190, lo ? 44 : 90, g, 'sine', mus); };
const SC = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392, 440, 523.3, 587.3]; let nt = 0, st = 0, deg = 5;
function tick() {
  if (!A || !Snd.on || A.state !== 'running') return; const f = Snd.mood === 'fight', B = Snd.mood === 'boss', s = f ? .235 : B ? .2 : .42; if (nt < A.currentTime) nt = A.currentTime + .05;
  while (nt < A.currentTime + .25) {
    const q = st % 16, bar = (st >> 4) % 4;
    if (f || B) {
      if ([0, 3, 6, 10, 12].includes(q)) drum(nt, true, B ? .5 : .36); if ([4, 7, 14, 15].includes(q)) drum(nt, false, .2);
      if (q % 2 === 0 || Math.random() < .3) { deg = Math.max(0, Math.min(8, deg + [-2, -1, 1, 2, 1, -1][(Math.random() * 6) | 0])); pluck(nt, SC[deg], .16); } if (q === 0) { pluck(nt, SC[[0, 3, 1, 2][bar]] / 2, .4); if (B && bar % 2 === 0) flute(nt, SC[[7, 0, 8, 0][bar]], 2.4, .06); }
    } else {
      if (q === 0) pluck(nt, SC[[0, 2, 3, 1][bar]] / (bar % 2 ? 1 : 2), .26); if ([2, 3, 6, 8, 11, 12].includes(q) && Math.random() < .55) { deg = Math.max(2, Math.min(10, deg + [-2, -1, -1, 1, 1, 2][(Math.random() * 6) | 0])); pluck(nt, SC[deg], .13 + Math.random() * .08); if (Math.random() < .2) pluck(nt + .09, SC[Math.min(10, deg + 1)], .09); }
      if (q === 4 && Math.random() < .5) flute(nt, SC[[5, 7, 8, 4][bar]], 2.6, .045);
    }
    st++; nt += s;
  }
}
