'use strict';
/* 은빛 유랑기 — 지역 풍경 배너: 지역마다 실루엣, 시간대마다 하늘색이 바뀌는 SVG */

const Art = {
  SKY: [ // 새벽 아침 낮 저녁 밤 : [위, 아래, 해·달 색, 별 여부]
    ['#3C3B5E', '#D9A7A0', '#F7E6DD', true],
    ['#EFD3A8', '#FBF1DF', '#F4B66B', false],
    ['#BCD6E4', '#F1F2EA', '#FFF4D6', false],
    ['#B8573A', '#F0B37E', '#FCE2B8', false],
    ['#17182B', '#3A3A58', '#E9E4D4', true]
  ],

  hex(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); },
  mix(a, b, t) {
    const A = Art.hex(a), B = Art.hex(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  },
  rand(seed) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; },

  /* 능선: baseY 기준, amp 높이, freq 굽이, jag 뾰족함 */
  ridge(seed, baseY, amp, freq, jag = 0) {
    const r = Art.rand(seed), ph = r() * 6, ph2 = r() * 6;
    let d = `M0 100 L0 ${baseY}`;
    for (let x = 0; x <= 400; x += 5) {
      let y = Math.sin(x / 400 * Math.PI * freq + ph) * 0.6 + Math.sin(x / 400 * Math.PI * freq * 2.3 + ph2) * 0.4;
      if (jag) y = y * (1 - jag) + (1 - Math.abs(Math.sin(x / 400 * Math.PI * freq * 1.7 + ph))) * 2 * jag - jag;
      d += ` L${x} ${(baseY - y * amp).toFixed(1)}`;
    }
    return d + ' L400 100 Z';
  },
  yAt(seed, baseY, amp, freq, jag, x) {
    const r = Art.rand(seed), ph = r() * 6, ph2 = r() * 6;
    let y = Math.sin(x / 400 * Math.PI * freq + ph) * 0.6 + Math.sin(x / 400 * Math.PI * freq * 2.3 + ph2) * 0.4;
    if (jag) y = y * (1 - jag) + (1 - Math.abs(Math.sin(x / 400 * Math.PI * freq * 1.7 + ph))) * 2 * jag - jag;
    return baseY - y * amp;
  },
  trees(seed, baseY, amp, freq, n, h, fill) {
    const r = Art.rand(seed + 7); let s = '';
    for (let i = 0; i < n; i++) {
      const x = r() * 400, y = Art.yAt(seed, baseY, amp, freq, 0, x) + 2, th = h * (0.7 + r() * 0.6);
      s += `<path d="M${x} ${y - th} L${x - th * 0.32} ${y} L${x + th * 0.32} ${y} Z" fill="${fill}"/>`;
    }
    return s;
  },

  svg(region, phase) {
    const R = REGIONS[region], [top, bot, orb, stars] = Art.SKY[phase] || Art.SKY[2];
    const c = R.color, ink = '#1F1E1D';
    const night = phase === 0 || phase === 4, dusk = phase === 3;
    const dk = night ? 0.4 : dusk ? 0.15 : 0;
    const far = Art.mix(Art.mix(c, bot, 0.62), ink, dk), mid = Art.mix(Art.mix(c, ink, 0.18), ink, dk), near = Art.mix(Art.mix(c, ink, 0.5), ink, dk * 0.6);
    const gid = `sky-${region}-${phase}`;
    let sky = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs>
      <rect y="28" width="400" height="72" fill="url(#${gid})"/>`;
    if (stars || region === 'sky') {
      const r = Art.rand(region.length * 31 + phase);
      for (let i = 0; i < 40; i++) sky += `<circle cx="${(r() * 400).toFixed(1)}" cy="${(28 + r() * 34).toFixed(1)}" r="${(0.3 + r() * 0.8).toFixed(2)}" fill="#FFF8E7" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
    }
    const ox = [60, 330, 345, 340, 90][phase] || 300, oy = [64, 48, 42, 60, 44][phase] || 44;
    sky += night
      ? `<circle cx="${ox}" cy="${oy}" r="9" fill="${orb}"/><circle cx="${ox + 4}" cy="${oy - 3}" r="8" fill="${top}" opacity=".9"/>`
      : `<circle cx="${ox}" cy="${oy}" r="${region === 'south' ? 16 : 11}" fill="${orb}" opacity=".95"/>`;
    let land = '';
    const P = (d, f, o = 1) => `<path d="${d}" fill="${f}" opacity="${o}"/>`;
    switch (region) {
      case 'central':
        land = P(Art.ridge(3, 70, 8, 2), far) + P(Art.ridge(5, 80, 7, 3), mid)
          + `<g fill="${near}"><rect x="292" y="58" width="36" height="30"/><rect x="286" y="48" width="10" height="40"/><rect x="324" y="48" width="10" height="40"/><rect x="304" y="40" width="12" height="48"/><path d="M304 40 L310 30 L316 40Z M286 48 L291 40 L296 48Z M324 48 L329 40 L334 48Z"/></g>`
          + P(Art.ridge(9, 90, 5, 2.5), near);
        break;
      case 'west':
        land = P(Art.ridge(11, 66, 10, 2), far) + Art.trees(13, 74, 6, 3, 34, 20, mid) + P(Art.ridge(13, 78, 6, 3), mid)
          + Art.trees(17, 88, 5, 2, 26, 26, near) + P(Art.ridge(17, 90, 5, 2), near);
        break;
      case 'south':
        land = P(Art.ridge(21, 72, 9, 1.4), far) + P(Art.ridge(23, 82, 10, 1.8), mid) + P(Art.ridge(29, 92, 6, 1.2), near)
          + `<path d="M70 88 l3 -14 l3 14 M64 80 q9 -6 18 0" stroke="${near}" stroke-width="2" fill="none"/>`;
        break;
      case 'east':
        land = P(Art.ridge(31, 58, 22, 3, 0.7), far) + P(Art.ridge(37, 74, 16, 4, 0.6), mid)
          + `<g fill="${near}"><rect x="96" y="62" width="14" height="14"/><path d="M90 64 L103 54 L116 64Z M93 56 L103 47 L113 56Z"/></g>`
          + P(Art.ridge(41, 90, 6, 2), near);
        break;
      case 'north': {
        land = P(Art.ridge(43, 56, 24, 3, 0.8), far) + P(Art.ridge(43, 56, 24, 3, 0.8), '#FFFFFF', 0.35)
          + P(Art.ridge(47, 74, 16, 3.5, 0.7), mid) + P(Art.ridge(53, 90, 5, 2), Art.mix('#FFFFFF', c, 0.35));
        if (night) land = `<path d="M0 44 C80 30 160 56 240 38 S360 44 400 34" stroke="#8FE3C8" stroke-width="7" fill="none" opacity=".35"/>` + land;
        break;
      }
      case 'archi':
        land = P(Art.ridge(61, 78, 3, 2), far) + `<g fill="${mid}"><ellipse cx="120" cy="80" rx="40" ry="10"/><ellipse cx="300" cy="82" rx="28" ry="7"/></g>`
          + `<g fill="${near}"><rect x="294" y="58" width="7" height="22"/><path d="M291 58 L297.5 50 L304 58Z"/></g><circle cx="297.5" cy="54" r="3" fill="${orb}"/>`
          + `<path d="M118 78 q-2 -14 4 -20 M122 58 q8 -2 12 4 M122 58 q-8 -3 -12 3" stroke="${near}" stroke-width="2" fill="none"/>`
          + P(Art.ridge(67, 90, 2, 8), Art.mix(c, '#FFFFFF', 0.25)) + P(Art.ridge(71, 95, 2, 10), near);
        break;
      case 'waste':
        land = P(Art.ridge(73, 74, 8, 2), far)
          + `<path d="M150 88 L205 36 L225 36 L285 88Z" fill="${mid}"/><path d="M205 36 L215 46 L225 36Z" fill="#E07A5F" opacity=".8"/>`
          + `<g fill="${Art.mix(c, '#888888', 0.5)}" opacity=".55"><circle cx="214" cy="32" r="6"/><circle cx="224" cy="25" r="8"/><circle cx="240" cy="20" r="10"/></g>`
          + P(Art.ridge(79, 90, 6, 3, 0.4), near);
        break;
      case 'sky':
        land = `<g fill="${Art.mix(c, '#FFFFFF', 0.5)}" opacity=".7"><ellipse cx="80" cy="90" rx="60" ry="8"/><ellipse cx="320" cy="94" rx="80" ry="9"/><ellipse cx="200" cy="98" rx="90" ry="6"/></g>`
          + `<g fill="${mid}"><path d="M60 66 h80 l-25 20 h-30Z"/><path d="M250 58 h110 l-30 26 h-46Z"/></g>`
          + `<g fill="${near}"><rect x="296" y="44" width="16" height="14"/><path d="M290 44 L304 35 L318 44Z"/><rect x="92" y="56" width="8" height="10"/></g>`;
        break;
    }
    return `<svg viewBox="0 28 400 72" preserveAspectRatio="xMidYMax slice" class="${night ? 'night' : ''}">${sky}${land}</svg>`;
  }
};
