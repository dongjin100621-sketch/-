/* 무공 체계: 심법 셋, 기세, 성취, 갈래, 절초
   심법마다 기세를 얻는 길이 다르다. 월영은 흘리기, 유풍은 잔영과 연타, 뇌정은 끊기.
   그 심법으로 싸운 만큼 성취가 오르고, 성취가 갈래(2성)·절초(3성)·심화(4성)·극의(5성)를 연다. */
import { THREE, rand } from './util.js';
import { G } from './game.js';
import { CFG, ARTS, SKILL } from './data.js';
import { play } from './sound.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const cur = () => ARTS[G.S.school];
export const rankOf = (k, S = G.S) => CFG.art.filter((t) => S.art[k] >= t).length;
/* 고른 갈래. 아직 2성이 아니면 -1 */
export const forkOf = (k) => (rankOf(k) >= 2 ? G.S.way[k] : -1);
export const deep = (k) => G.S.school === k && rankOf(k) >= 4;
export const ultReady = () => { const S = G.S, k = S.school; return G.player.flow >= CFG.flow && rankOf(k) >= 3; };

export function train(v, k = G.S.school) {
  const S = G.S, a = rankOf(k); S.art[k] = Math.min(CFG.art.at(-1), S.art[k] + v); const b = rankOf(k); if (a === b) return;
  play('learn'); G.ui.banner(`${ARTS[k].name} ${b}성`, ['', '', '갈래가 열렸다', `절초 ${ARTS[k].ult[0]}`, '심법이 깊어졌다', '극의에 닿았다'][b]); if (b === 2) G.ui.tip('fork'); if (b === 3) G.ui.tip('ult');
}
export function flow(why, v = 1) {
  const P = G.player, was = P.flow; P.flow = Math.min(CFG.flow, P.flow + v); train(5); if (why) G.ui.brush(why, P.a.chest(V()), cur().col2);
  if (P.flow > was) { play(P.flow === CFG.flow ? 'full' : 'flow'); if (P.flow === CFG.flow && ultReady()) G.fx.ring(P.pos, 2.2, cur().col2, .5, .1); }
}
export function setSchool(k) {
  const S = G.S, P = G.player; if (S.school === k) return; S.school = k; P.counterT = 0; play('stance'); G.fx.ring(P.pos, 1.5, ARTS[k].col2, .35, .1); G.ui.school();
}
export const nextSchool = () => { const K = Object.keys(ARTS); setSchool(K[(K.indexOf(G.S.school) + 1) % K.length]); };
/* 심법에 따라 초식의 빠르기와 힘이 달라진다 */
export function tune(A, heavy) {
  const k = G.S.school, P = G.player, T = ARTS[k], B = { ...A, col: T.col, col2: T.col2, heavy };
  if (k === 'moon' && P.counterT > 0) { P.counterT = 0; B.wind *= .7; B.dmg *= 1.9; B.post *= 1.7; B.big = B.counter = true; G.ui.brush('반격', P.a.chest(V()), T.col2); }
  if (k === 'wind' && !heavy) { B.wind *= .8; B.rec *= .75; B.dmg *= .95; B.post *= .9; }
  if (k === 'thun' && heavy) { B.dmg *= 1.25; B.post *= 1.35; B.armor = true; }
  return B;
}
/* 갈지자로 떨어지는 번개: 꺾이는 점들 사이를 촘촘히 채운다 */
export function bolt(p, h = 7) {
  let a = V(p.x + rand(-1.4, 1.4), p.y + h, p.z + rand(-1.4, 1.4)); const n = 6; for (let i = 1; i <= n; i++) { const w = i === n ? 0 : .9, b = V(p.x + rand(-w, w), p.y + h * (1 - i / n), p.z + rand(-w, w)); for (let q = 0; q < 14; q++) { const k = q / 14; G.fx.p(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, 0, 0, 0, .3, q % 2 ? .3 : .15, q % 2 ? '#ffd56a' : '#fffdf0', q % 2 ? .75 : 1); } a = b; }
  G.fx.ring(p, 2.4, '#ffe08a', .35, .1); G.fx.spark(V(p.x, p.y + .3, p.z), 8);
}
export const skillPow = (b) => 1 + .08 * (rankOf(SKILL[b].art) - 1);
