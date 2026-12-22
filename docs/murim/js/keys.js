/* 키보드: 어떤 키가 무슨 일을 하는지. 차림표의 「조작」에서 바꿀 수 있고 브라우저에 저장된다 */
const KEY = 'murim.keys.v1';
export const ACT = { // 이름, 기본 키
  up: ['앞으로', ['KeyW', 'ArrowUp']], down: ['뒤로', ['KeyS', 'ArrowDown']], left: ['왼쪽', ['KeyA', 'ArrowLeft']], right: ['오른쪽', ['KeyD', 'ArrowRight']],
  jump: ['뛰기', ['Space', 'KeyB']], dodge: ['회피, 누르면 달리기', ['ShiftLeft', 'KeyI', 'ShiftRight']], run: ['계속 달리기', ['KeyT']],
  light: ['공격', ['KeyJ', 'KeyZ']], heavy: ['강공', ['KeyK', 'KeyX', 'KeyE']], block: ['막기, 흘리기', ['KeyL', 'KeyC']], lock: ['겨누기', ['KeyQ', 'Slash']],
  wave: ['월광참', ['Digit1', 'Numpad1']], whirl: ['회풍검', ['Digit2', 'Numpad2']], flash: ['일섬', ['Digit3', 'Numpad3']], potion: ['금창약', ['KeyR', 'Digit4']],
  ult: ['절초', ['KeyG', 'KeyP']], school: ['심법 바꾸기', ['Backquote', 'KeyN']],
  act: ['말 걸기, 줍기', ['KeyF', 'Enter']], camL: ['시점 왼쪽', ['KeyU', 'BracketLeft']], camR: ['시점 오른쪽', ['KeyO', 'BracketRight']], camU: ['시점 위', ['PageUp']], camD: ['시점 아래', ['PageDown']], camB: ['시점을 등 뒤로', ['KeyV']],
  arts: ['무공', ['KeyY']], map: ['지도', ['KeyM']], menu: ['차림표', ['Tab']], help: ['조작 보기', ['KeyH']],
};
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const bind = {}; let of = {};
const index = () => { of = {}; for (const a in bind) for (const c of bind[a]) of[c] = a; };
const load = (s) => { const ok = (a) => Array.isArray(s[a]) && s[a].length, used = new Set(Object.keys(ACT).filter(ok).flatMap((a) => s[a])); /* 새로 생긴 일의 기본 키가 이미 바꿔 둔 키를 빼앗지 않게 한다 */
  for (const a in ACT) { const free = ACT[a][1].filter((c) => !used.has(c)); bind[a] = ok(a) ? s[a].map(String) : free.length ? free : [...ACT[a][1]]; } index(); };
load(read());
export const actOf = (code) => of[code];
export const resetKeys = () => { try { localStorage.removeItem(KEY); } catch { /* 저장 공간이 막힌 브라우저 */ } load({}); };
/* 첫 번째 키를 바꾼다. 다른 일에 쓰던 키면 서로 맞바꿔서 키를 잃는 일이 없게 한다 */
export function setKey(a, code) {
  if (/^(Escape|F\d+|Meta|Control|Alt|ContextMenu|OS|Lang|Hangul)/.test(code) || !code) return false;
  const old = bind[a][0], b = of[code]; if (old === code) return true;
  if (b === a) bind[a] = [code, ...bind[a].filter((c) => c !== code)]; else { if (b) bind[b][bind[b].indexOf(code)] = old; bind[a][0] = code; }
  index(); try { localStorage.setItem(KEY, JSON.stringify(bind)); } catch { /* 저장 공간이 막힌 브라우저 */ } return true;
}
const N = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: '오른쪽 Shift', Slash: '/', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`' };
export const label = (c) => N[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, '숫자판 ');
export const keyOf = (a) => label(bind[a][0]);
/* 글 속의 {light} 같은 자리를 지금 키 이름으로 바꾼다 */
export const fill = (t) => t.replace(/\{(\w+)\}/g, (_, a) => keyOf(a));
