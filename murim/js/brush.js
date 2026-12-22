/* 화면 요소의 붓 모양과 그림 기호. 그림 파일 없이 켤 때 한 번 그려서 CSS 변수로 넘긴다 */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(0, 1, x - i), v = sm(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), I = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) I.data[(y * w + x) * 4 + 3] = 255 * Math.min(1, Math.max(0, f(x / w, y / h))); g.putImageData(I, 0, 0); return `url(${c.toDataURL()})`; };
export function brushes() {
  const S = document.documentElement.style;
  /* 붓 획: 왼쪽에서 눌러 긋고 오른쪽 끝에서 먹이 마른다 */
  S.setProperty('--stroke', paint(420, 40, (x, y) => { const v = Math.abs(y * 2 - 1), e = .74 + noise(x * 7, y > .5 ? 3 : 9) * .24, head = sm(0, .014 + .02 * v * v, x - noise(1, y * 9) * .012), dry = sm(.68, 1.02, x + (noise(4, y * 13) - .5) * .16), hair = noise(x * 5, y * 21); return sm(e + .07, e - .07, v) * head * sm(dry - .14, dry + .1, hair * .9 + .1) * (1 - sm(.985, 1, x)); }));
  /* 먹물 번짐: 글자 뒤에 깐다. 가운데가 진하고 가장자리가 스민다 */
  S.setProperty('--wash', paint(300, 100, (x, y) => { const n = noise(x * 9, y * 4) * .6 + noise(x * 24, y * 10) * .4, dx = Math.min(x, 1 - x) / .16, dy = Math.min(y, 1 - y) / .26; return sm(.12, .95, Math.min(dx, dy, 1) - (1 - Math.min(dx, dy, 1)) * n * 1.1); }));
  /* 낙관: 모서리가 닳은 도장 */
  S.setProperty('--seal', paint(120, 120, (x, y) => { const n = noise(x * 14, y * 14), r = Math.max(Math.abs(x - .5), Math.abs(y - .5)) * 2, c = Math.hypot(Math.max(0, Math.abs(x - .5) - .38), Math.max(0, Math.abs(y - .5) - .38)) * 9; return sm(1, .93, r + n * .05) * sm(1.1, .8, c + n * .25) * (noise(x * 34, y * 34) > .93 ? .55 : 1); }));
}
const P = {
  wave: '<path fill="currentColor" d="M15 2.5a9.7 9.7 0 1 0 6.3 15A9 9 0 0 1 15 2.5z"/>',
  whirl: '<path d="M12 12.5a1.8 1.8 0 1 1 2-2c0 3-3.2 4.8-6 3.7S4 8.5 6.7 6s8.8-2.4 11.3 1.2 1 10.4-4.5 13.3"/>',
  flash: '<path fill="currentColor" d="M14 1.8 4.5 13.5h6L8.3 22.2 19.5 9.5h-7z"/>',
  ult: '<path d="M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4"/>',
  potion: '<path d="M10 2.5h4M12 2.5v3M12 5.5a3 3 0 0 1 2.2 5 5.6 5.6 0 1 1-4.4 0 3 3 0 0 1 2.2-5z"/>',
  light: '<path d="M20.5 3.5 9 15M6 12l6 6M8.5 15.5l-5 5"/>',
  heavy: '<path fill="currentColor" d="M21 2.5 11 7 8 13.5l2.5 2.5L17 13z"/><path d="M6 12.5l5.5 5.5M8 16l-5 5"/>',
  block: '<path d="M12 2.8 4.8 5.5v5.7c0 4.8 3 8 7.2 10 4.2-2 7.2-5.2 7.2-10V5.5z"/>',
  dodge: '<path d="M2.5 7.5h8M2.5 12h14M2.5 16.5h8M14.5 6l6 6-6 6"/>',
  jump: '<path d="M12 17V4M6 10l6-6 6 6M5 21c4.5-1.5 9.5-1.5 14 0"/>',
  lock: '<circle cx="12" cy="12" r="5.5"/><path d="M12 2v4.5M12 17.5V22M2 12h4.5M17.5 12H22"/>',
  map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h10"/>',
};
export const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
