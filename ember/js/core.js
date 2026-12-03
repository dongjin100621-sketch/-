/* 변경의 불씨 — 공용 뼈대
   전역 G(정의·함수)와 G.S(저장되는 게임 상태), G.C(다시 계산하는 캐시).
   시간: 1틱 = 게임 12초, 1시간 = 300틱, 1일 = 7200틱, 계절 12일, 1년 48일.
   화면이 없는 Node 시험(tools/ember_sim.js)에서도 돌도록 DOM을 쓰지 않는다. */
(function () {
'use strict';
const G = globalThis.G = globalThis.G || {};

G.TPH = 300;
G.DAY = G.TPH * 24;
G.SEASON_DAYS = 12;
G.YEAR_DAYS = G.SEASON_DAYS * 4;
G.SEASONS = ['봄', '여름', '가을', '겨울'];
G.C = { };
G.TICK_HOOKS = []; G.HOUR_HOOKS = []; G.ON_EAT = []; G.THINK_MOD = []; // 확장 모듈이 매 틱·매시간 일을 끼워 넣는다

/* ── 난수: mulberry32. 상태 정수(S.rs) 하나로 이어서 재현된다 ── */
G.mkRng = function (seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
};
G.rnd = function () {
  const S = G.S; S.rs = (S.rs + 0x6D2B79F5) >>> 0; let t = S.rs;
  t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
G.ri = (a, b) => a + Math.floor(G.rnd() * (b - a + 1));
G.rf = (a, b) => a + G.rnd() * (b - a);
G.chance = p => G.rnd() < p;
G.pick = (arr, r = G.rnd) => arr[Math.floor(r() * arr.length)];
G.wpick = function (items, wf, r = G.rnd) {
  let tot = 0; for (const it of items) tot += Math.max(0, wf(it));
  if (tot <= 0) return null;
  let x = r() * tot;
  for (const it of items) { x -= Math.max(0, wf(it)); if (x <= 0) return it; }
  return items[items.length - 1];
};
G.shuffle = function (a, r = G.rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
G.lerp = (a, b, t) => a + (b - a) * t;
G.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ── 타일 좌표 ── */
G.idx = (x, y) => x + y * G.S.W;
G.tx = i => i % G.S.W;
G.ty = i => (i / G.S.W) | 0;
G.inb = (x, y) => x >= 0 && y >= 0 && x < G.S.W && y < G.S.H;
G.ptile = p => Math.round(p.x) + Math.round(p.y) * G.S.W;
G.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
G.tdist = (a, b) => { const W = G.S.W; return Math.hypot(a % W - b % W, ((a / W) | 0) - ((b / W) | 0)); };
G.cheb = (a, b) => { const W = G.S.W; return Math.max(Math.abs(a % W - b % W), Math.abs(((a / W) | 0) - ((b / W) | 0))); };
G.adjacent = (a, b) => G.cheb(a, b) === 1;
G.N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
G.N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
G.nbrs = function (i, eight) {
  const W = G.S.W, x = i % W, y = (i / W) | 0, out = [];
  for (const [dx, dy] of (eight ? G.N8 : G.N4)) { const nx = x + dx, ny = y + dy; if (G.inb(nx, ny)) out.push(nx + ny * W); }
  return out;
};

/* ── 최소 힙(길찾기용) ── */
G.Heap = class {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (v[p] <= val) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v, top = k[0], lk = k.pop(), lv = v.pop(), n = k.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1; if (c >= n) break;
        if (c + 1 < n && v[c + 1] < v[c]) c++;
        if (v[c] >= lv) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = lk; v[i] = lv;
    }
    return top;
  }
};

/* ── 시간 ── */
G.day = () => Math.floor(G.S.tick / G.DAY) + 1;
G.hour = () => (G.S.tick % G.DAY) / G.TPH;
G.yearPos = () => (((G.S.tick / G.DAY) + (G.S.startDay || 0)) % G.YEAR_DAYS) / G.YEAR_DAYS;
G.season = () => Math.floor(G.yearPos() * 4) % 4;
G.year = () => Math.floor(((G.S.tick / G.DAY) + (G.S.startDay || 0)) / G.YEAR_DAYS) + 1;
G.dayOfSeason = () => Math.floor(((G.S.tick / G.DAY) + (G.S.startDay || 0)) % G.SEASON_DAYS) + 1;
G.isNight = () => { const h = G.hour(); return h < 5.5 || h >= 20; };
G.daylight = function () {
  const h = G.hour();
  if (h >= 7 && h < 18) return 1;
  if (h < 5 || h >= 20.5) return 0;
  if (h < 7) return (h - 5) / 2;
  return 1 - (h - 18) / 2.5;
};
G.clock = function () {
  const h = G.hour(); const hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10;
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
};
G.dateText = () => `${G.year()}년 ${G.SEASONS[G.season()]} ${G.dayOfSeason()}일`;
G.durText = function (ticks) {
  const h = ticks / G.TPH;
  if (h < 1) return Math.max(1, Math.round(h * 60)) + '분';
  if (h < 24) return Math.round(h) + '시간';
  return (h / 24).toFixed(1) + '일';
};

/* ── 기록·편지 ── */
G.msg = function (text, kind = 'info', at = null) {
  const S = G.S; if (!S) return;
  const m = { t: S.tick, text, kind, at };
  S.log.push(m); if (S.log.length > 250) S.log.splice(0, S.log.length - 250);
  if (G.onMsg) G.onMsg(m);
};
/* 편지: 큰 사건. choices = [{label, act, args}] 의 act 는 G.ACTS[act](args) 로 실행된다(저장 가능하게). */
G.letter = function (o) {
  const S = G.S;
  o.id = S.nextId++; o.t = S.tick;
  S.letters.push(o);
  if (S.letters.length > 40) S.letters.shift();
  if (G.headless) { if (G.onLetter) G.onLetter(o); if (o.choices && o.choices.length) G.choose(o.id, o.auto != null ? o.auto : 0); return; }
  if (G.onLetter) G.onLetter(o);
};
G.ACTS = {};
G.choose = function (id, ci) {
  const S = G.S, o = S.letters.find(l => l.id === id);
  if (!o || o.done) return;
  o.done = true;
  const c = o.choices && o.choices[ci];
  if (c && c.act && G.ACTS[c.act]) G.ACTS[c.act](c.args || {});
};

/* ── 형식 ── */
G.fmt = function (n) {
  if (n == null || !isFinite(n)) return '–';
  const a = Math.abs(n);
  if (a >= 10000) return (n / 10000).toFixed(1) + '만';
  if (a >= 1000) return Math.round(n).toLocaleString('ko-KR');
  return String(Math.round(n));
};
G.pct = x => Math.round(x * 100) + '%';

/* ── 형식화 배열 ↔ base64 ── */
G.enc = function (ta) {
  const u8 = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength);
  let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
};
G.dec = function (str, Type) {
  const b = atob(str), u8 = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
  return new Type(u8.buffer);
};

/* 한국어 조사: 받침 유무 */
G.josa = function (word, a, b) {
  const s = String(word); const c = s.charCodeAt(s.length - 1);
  if (c < 0xAC00 || c > 0xD7A3) return s + b;
  return s + (((c - 0xAC00) % 28) ? a : b);
};
})();
