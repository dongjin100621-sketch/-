'use strict';
/* 작은 효과음(Web Audio 합성, 파일 없음) */
const SND = (() => {
  let ac = null, muted = localStorage.getItem('inn-mute') === '1';
  const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; };
  function tone(f, d, type = 'sine', v = 0.08, at = 0, slide = 0) {
    const a = ctx(); if (!a || muted) return;
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.02);
  }
  function thud(at = 0, v = 0.5) {
    const a = ctx(); if (!a || muted) return;
    const t = a.currentTime + at, n = a.sampleRate * 0.12, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = v;
    s.connect(f).connect(g).connect(a.destination); s.start(t);
    tone(90, 0.12, 'sine', v * 0.25, at, 0.6);
  }
  const fx = {
    blip: () => tone(660 + Math.random() * 60, 0.03, 'square', 0.012),
    pick: () => tone(520, 0.08, 'triangle', 0.05),
    coin: () => { tone(988, 0.08, 'square', 0.03); tone(1318, 0.12, 'square', 0.03, 0.06); },
    door: () => { tone(220, 0.25, 'sawtooth', 0.02, 0, 0.7); thud(0.05, 0.2); },
    chime: () => { [523, 659, 784].forEach((f, i) => tone(f, 0.6, 'sine', 0.05, i * 0.12)); },
    night: () => { [392, 330, 262].forEach((f, i) => tone(f, 0.8, 'sine', 0.04, i * 0.18)); },
    page: () => tone(1200, 0.05, 'triangle', 0.02, 0, 0.5),
    ghost: () => { tone(740, 1.4, 'sine', 0.03, 0, 0.98); tone(744, 1.4, 'sine', 0.03, 0.05, 1.01); },
    knock: (pat) => { (pat || [0, 0.35]).forEach((at) => thud(at, 0.6)); },
  };
  return {
    play(k, a) { if (fx[k]) fx[k](a); },
    get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('inn-mute', muted ? '1' : '0'); return muted; },
    unlock: ctx,
  };
})();
