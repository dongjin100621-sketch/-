/* 변경의 불씨 — 행성: 피보나치 구면 위의 칸들에 3차원 잡음으로 고도·강수를 주고, 위도·고도로 기온과 생물군계를 정한다.
   씨앗과 칸 수만 저장하고(같은 씨앗이면 같은 행성), 세력과 정착지는 저장한다. 지구본 그리기·고르기도 여기서. */
(function () {
'use strict';
const G = globalThis.G;
G.BIOME_KEYS = Object.keys(G.BIOMES);
G.PLANET_SIZES = [{ k: 30, name: '작은 행성 (30%)', n: 9000 }, { k: 50, name: '중간 행성 (50%)', n: 16000 }, { k: 100, name: '거대 행성 (100%)', n: 32000 }];

/* 3차원 값 잡음 */
function mkNoise(seed) {
  const P = new Uint8Array(512), R = new Float32Array(256), rng = G.mkRng(seed);
  for (let i = 0; i < 256; i++) { P[i] = i; R[i] = rng(); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let i = 0; i < 256; i++) P[256 + i] = P[i];
  const h = (x, y, z) => R[P[P[P[x & 255] + (y & 255)] + (z & 255)]];
  const sm = t => t * t * (3 - 2 * t);
  return function (x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), xf), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), yf),
      l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), yf), zf);
  };
}
function fbm(nz, x, y, z, oct, f) {
  let s = 0, a = 1, t = 0;
  for (let o = 0; o < oct; o++) { s += nz(x * f, y * f, z * f) * a; t += a; a *= 0.5; f *= 2.03; }
  return s / t;
}

G.genPlanet = function (seed, n, opt) {
  opt = opt || {};
  const key = seed + ':' + n + ':' + (opt.temp || 0) + ':' + (opt.ocean || 0.4);
  if (G.C.planet && G.C.planet.key === key) return G.C.planet;
  const nE = mkNoise(seed ^ 0x1234), nR = mkNoise(seed ^ 0x5678), nH = mkNoise(seed ^ 0x9abc);
  const pl = { key, seed, n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), lat: new Float32Array(n), lon: new Float32Array(n),
    elev: new Float32Array(n), temp: new Float32Array(n), amp: new Float32Array(n), rain: new Float32Array(n), biome: new Uint8Array(n), hill: new Uint8Array(n), river: new Uint8Array(n) };
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), ph = i * golden;
    const x = Math.cos(ph) * r, z = Math.sin(ph) * r;
    pl.x[i] = x; pl.y[i] = y; pl.z[i] = z; pl.lat[i] = Math.asin(y); pl.lon[i] = Math.atan2(z, x);
    const warp = fbm(nH, x + 7, y + 7, z + 7, 3, 1.3) - 0.5;
    pl.elev[i] = fbm(nE, x + warp * 0.6, y + warp * 0.6, z, 6, 1.35);
  }
  const sorted = Array.from(pl.elev).sort((a, b) => a - b);
  const sea = sorted[Math.floor(n * (opt.ocean || 0.4))], top = sorted[n - 1];
  const tShift = opt.temp || 0;
  for (let i = 0; i < n; i++) {
    const e = pl.elev[i], la = Math.abs(pl.lat[i]), sl = Math.abs(pl.y[i]);
    const land = e > sea, h = land ? (e - sea) / (top - sea) : 0;
    const rough = fbm(nH, pl.x[i] * 3, pl.y[i] * 3, pl.z[i] * 3, 3, 2);
    const hs = h * 0.85 + (rough - 0.5) * 0.5;
    pl.hill[i] = !land ? 0 : hs > 0.62 ? 3 : hs > 0.4 ? 2 : hs > 0.2 ? 1 : 0;
    let t = 30 - 52 * Math.pow(sl, 1.8) - (land ? h * 18 : 0) + tShift;
    pl.temp[i] = t; pl.amp[i] = 3 + 17 * sl;
    const deg = la * 180 / Math.PI;
    let rain = fbm(nR, pl.x[i] * 2, pl.y[i] * 2, pl.z[i] * 2, 4, 1.6) * 1.4;
    rain += deg < 12 ? 0.55 : deg < 33 ? -0.45 + (deg - 12) * 0 : deg < 60 ? 0.1 : -0.25;
    rain = Math.max(0, rain);
    pl.rain[i] = rain;
    let b = 'ocean';
    if (land) {
      if (t < -17) b = 'icesheet';
      else if (t < -6) b = 'tundra';
      else if (t < 4) b = 'boreal';
      else if (t > 20 && rain > 1.15) b = 'jungle';
      else if (rain < 0.28 && t > 8) b = 'desert';
      else if (rain < 0.55 && t > 10) b = 'arid';
      else if (rain > 1.05 && h < 0.18 && t > 5) b = 'swamp';
      else b = 'temperate';
    }
    pl.biome[i] = G.BIOME_KEYS.indexOf(b);
    pl.river[i] = land && rain > 0.75 && rough > 0.55 && pl.hill[i] < 3 ? 1 : 0;
  }
  pl.spacing = Math.sqrt(4 * Math.PI / n);
  pl.col = new Array(n);
  for (let i = 0; i < n; i++) {
    const B = G.BIOMES[G.BIOME_KEYS[pl.biome[i]]];
    let f = B.ocean ? (pl.elev[i] - sea) * 2.2 : pl.hill[i] * 0.07;
    if (B.ocean && pl.elev[i] > sea - 0.03) f = 0.15;
    pl.col[i] = G.R && G.R.shade ? G.R.shade(B.col, G.clamp(f, -0.45, 0.35)) : B.col;
  }
  G.C.planet = pl;
  return pl;
};
G.tileBiome = (pl, i) => G.BIOME_KEYS[pl.biome[i]];
G.angDist = (pl, a, b) => Math.acos(G.clamp(pl.x[a] * pl.x[b] + pl.y[a] * pl.y[b] + pl.z[a] * pl.z[b], -1, 1));
G.canSettle = function (pl, i, setl) {
  const B = G.BIOMES[G.tileBiome(pl, i)];
  if (B.ocean) return '바다에는 정착할 수 없습니다';
  if (setl && setl.some(s => s.t === i)) return '이미 다른 세력의 정착지입니다';
  return '';
};
/* 칸의 기후 요약 */
G.tileClimate = function (pl, i) {
  const t = pl.temp[i], a = pl.amp[i];
  let grow = 0; for (let d = 0; d < 48; d++) { const yp = d / 48; if (t + a * Math.cos(2 * Math.PI * (yp - 0.375)) > 4) grow++; }
  return { mean: t, min: t - a - 5, max: t + a + 5, grow, rain: pl.rain[i] };
};

/* ───────────── 세력 ───────────── */
G.genFactions = function (seed, pl, site) {
  const rng = G.mkRng(seed ^ 0x77aa);
  const plan = [['kingdom', 1], ['dwarves', 1 + (rng() < 0.5 ? 1 : 0)], ['elves', 1], ['goblins', 1 + (rng() < 0.6 ? 1 : 0)], ['bandits', 1], ['orcs', 1]];
  const facs = [], setl = [];
  let id = 1;
  const per = Math.max(3, Math.round(pl.n / 2600));
  const land = []; for (let i = 0; i < pl.n; i++) if (!G.BIOMES[G.tileBiome(pl, i)].ocean && G.tileBiome(pl, i) !== 'icesheet') land.push(i);
  const used = new Set(site != null ? [site] : []);
  for (const [type, cnt] of plan) for (let c = 0; c < cnt; c++) {
    const T = G.FTYPES[type];
    const name = T.names[Math.floor(rng() * T.names.length)] + (facs.some(f => f.name.startsWith(T.names[0])) ? '' : '');
    const f = { id: id++, type, name: facs.some(o => o.name === name) ? name + ' 분파' : name, gw: T.base + Math.round((rng() - 0.5) * 20), col: T.col };
    facs.push(f);
    // 정착지: 한 덩어리 근처에 모인다
    let center = land[Math.floor(rng() * land.length)];
    for (let k = 0; k < 30; k++) {
      const c2 = land[Math.floor(rng() * land.length)];
      const ok = (type === 'dwarves' ? pl.hill[c2] >= 2 : type === 'elves' ? ['temperate', 'boreal', 'jungle'].includes(G.tileBiome(pl, c2)) : type === 'orcs' ? pl.hill[c2] >= 1 : true);
      if (ok) { center = c2; break; }
    }
    let made = 0;
    for (let k = 0; k < 600 && made < per; k++) {
      const t = land[Math.floor(rng() * land.length)];
      if (used.has(t) || G.angDist(pl, t, center) > 0.9) continue;
      if (site != null && G.angDist(pl, t, site) < pl.spacing * 2.5) continue;
      used.add(t); made++;
      setl.push({ t, f: f.id, name: f.name.split(' ')[0] + ' ' + ['요새', '마을', '본거지', '진지', '산채', '숲집'][Math.floor(rng() * 6)] + ' ' + (made) });
    }
  }
  return { facs, setl };
};

/* ───────────── 지구본 그리기 ───────────── */
G.globe = {
  view: { yaw: 0.6, pitch: 0.35, zoom: 1 },
  stars: null,
  proj(pl, i, v) {
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
    const x = pl.x[i], y = pl.y[i], z = pl.z[i];
    const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    return [x1, y2, z2];
  },
  draw(cv, pl, o) {
    o = o || {};
    const x = cv.getContext('2d'), w = cv.width, h = cv.height, v = this.view;
    const R = Math.min(w, h) * 0.42 * v.zoom, cx = w / 2, cy = h / 2;
    x.fillStyle = '#05060b'; x.fillRect(0, 0, w, h);
    if (!this.stars || this.stars.w !== w) { const r = G.mkRng(9); this.stars = { w, list: Array.from({ length: 260 }, () => [r() * w, r() * h, r() * 1.4 + 0.3, r()]) }; }
    for (const [sx, sy, s, a] of this.stars.list) { x.globalAlpha = 0.3 + a * 0.6; x.fillStyle = '#fff'; x.fillRect(sx, sy, s, s); }
    x.globalAlpha = 1;
    const glow = x.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.12); glow.addColorStop(0, 'rgba(120,170,255,0.35)'); glow.addColorStop(1, 'rgba(120,170,255,0)');
    x.fillStyle = glow; x.beginPath(); x.arc(cx, cy, R * 1.12, 0, 7); x.fill();
    x.fillStyle = '#16304e'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
    const cyw = Math.cos(v.yaw), syw = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
    const s = Math.max(1.2, R * pl.spacing * 1.18);
    const P = this._p || (this._p = {});
    if (!P.sx || P.sx.length !== pl.n) { P.sx = new Float32Array(pl.n); P.sy = new Float32Array(pl.n); P.vis = new Uint8Array(pl.n); }
    for (let i = 0; i < pl.n; i++) {
      const X = pl.x[i], Y = pl.y[i], Z = pl.z[i];
      const x1 = X * cyw - Z * syw, z1 = X * syw + Z * cyw;
      const y2 = Y * cp - z1 * sp, z2 = Y * sp + z1 * cp;
      if (z2 <= 0) { P.vis[i] = 0; continue; }
      P.vis[i] = 1;
      const px = cx + x1 * R, py = cy - y2 * R; P.sx[i] = px; P.sy[i] = py;
      if (px < -s || py < -s || px > w + s || py > h + s) continue;
      const ss = s * (0.55 + 0.45 * z2) + 0.6;
      x.fillStyle = pl.col[i]; x.fillRect(px - ss / 2, py - ss / 2, ss, ss);
    }
    // 가장자리 어둡게
    const lim = x.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.2, cx, cy, R);
    lim.addColorStop(0, 'rgba(255,255,255,0.06)'); lim.addColorStop(0.7, 'rgba(0,0,0,0)'); lim.addColorStop(1, 'rgba(0,0,10,0.55)');
    x.fillStyle = lim; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
    // 정착지
    if (o.setl && o.facs) for (const st of o.setl) {
      if (!P.vis[st.t]) continue;
      const f = o.facs.find(q => q.id === st.f); const px = P.sx[st.t], py = P.sy[st.t], r = Math.max(3, s * 0.55);
      x.fillStyle = '#111'; x.beginPath(); x.arc(px, py, r + 1.5, 0, 7); x.fill();
      x.fillStyle = f ? f.col : '#999'; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
      if (f && f.gw <= -20) { x.strokeStyle = '#ff5a4a'; x.lineWidth = 1.5; x.beginPath(); x.arc(px, py, r + 3, 0, 7); x.stroke(); }
    }
    const mark = (i, col, big) => {
      if (i == null || !P.vis[i]) return;
      const px = P.sx[i], py = P.sy[i];
      x.strokeStyle = col; x.lineWidth = 2.5; x.beginPath(); x.arc(px, py, Math.max(6, s * (big ? 1.4 : 1)), 0, 7); x.stroke();
    };
    mark(o.hover, 'rgba(255,255,255,0.6)');
    mark(o.sel, '#ffd860', true);
    if (o.site != null && P.vis[o.site]) {
      const px = P.sx[o.site], py = P.sy[o.site];
      x.strokeStyle = '#111'; x.lineWidth = 3; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - 18); x.stroke();
      x.strokeStyle = '#f0e8d0'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - 18); x.stroke();
      x.fillStyle = '#e8b84c'; x.beginPath(); x.moveTo(px, py - 18); x.lineTo(px + 11, py - 14); x.lineTo(px, py - 10); x.fill();
    }
  },
  pick(pl, px, py) {
    const P = this._p; if (!P || !P.vis) return null;
    let best = null, bd = 1e9;
    for (let i = 0; i < pl.n; i++) { if (!P.vis[i]) continue; const d = (P.sx[i] - px) ** 2 + (P.sy[i] - py) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  },
  /* 캔버스에 끌어 돌리기·휠 확대를 붙인다. onPick(i), onHover(i), redraw() */
  attach(cv, pl, cb) {
    let drag = null, pinch = null; const pts = new Map();
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: this.view.zoom }; drag = null; } else drag = { p: pos(e), yaw: this.view.yaw, pitch: this.view.pitch, moved: false }; };
    cv.onpointermove = e => {
      const p = pos(e);
      if (pts.has(e.pointerId)) pts.set(e.pointerId, p);
      if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()]; this.view.zoom = G.clamp(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, 0.7, 6); cb.redraw(); return; }
      if (drag) {
        const dx = p[0] - drag.p[0], dy = p[1] - drag.p[1];
        if (Math.hypot(dx, dy) > 4) drag.moved = true;
        const k = 2.4 / (Math.min(cv.width, cv.height) * this.view.zoom);
        this.view.yaw = drag.yaw + dx * k; this.view.pitch = G.clamp(drag.pitch + dy * k, -1.45, 1.45); cb.redraw(); return;
      }
      if (cb.onHover) cb.onHover(this.pick(pl, p[0], p[1]));
    };
    cv.onpointerup = e => { pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) pinch = null; return; } if (drag && !drag.moved && cb.onPick) cb.onPick(this.pick(pl, ...pos(e))); drag = null; };
    cv.onwheel = e => { e.preventDefault(); this.view.zoom = G.clamp(this.view.zoom * Math.pow(1.0015, -e.deltaY), 0.7, 6); cb.redraw(); };
  },
  lookAt(pl, i) { this.view.yaw = -Math.atan2(pl.z[i], pl.x[i]) + Math.PI / 2; this.view.pitch = Math.asin(pl.y[i]); },
};
})();
