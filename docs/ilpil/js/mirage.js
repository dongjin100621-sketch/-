/* 신기루(蜃樓): 해가 뜬 쪽 먼 하늘 끝에 어리는, 떠 있는 탑과 무너진 돌다리의 그림자. 실제 땅에는 없는 것이라 다가가면 그만큼 물러나고, 해가 옮겨 가면 스러졌다가 다시 어린다 */
import * as THREE from './three.module.min.js';
import { U, shared, MIST } from './ink.js';
import { rng, damp } from './util.js';
const VS = `attribute vec3 aN; varying vec3 vP, vN; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * aN; vY = position.y; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `precision highp float; varying vec3 vP, vN; varying float vY; uniform float uA, uK; ${MIST}
void main() { vec3 d = normalize(vP - cameraPosition), ai = air(d); float s = max(dot(d, uSun), 0.), up = ss(-200., 1500., vY), l = dot(normalize(vN), uSun);
/* 안개와 역광 속이라 살결은 없고, 위로 갈수록 짙은 보랏빛 그림자다 */
vec3 c = mix(uHaze * vec3(.66, .57, .74), ai, mix(.36, .02, up)); c *= .96 + .12 * l; c += uGlow * (pow(s, 24.) * .10 + pow(s, 200.) * .45);
float n = texture2D(uInk, vP.xy / 5200. + uTime * .0012).b; float a = ss(-260., 460., vY + (n - .485) * 1500.); /* 겹친 데가 비쳐 보이지 않게, 옅어짐은 공기 빛으로 먼저 물들이고 끝자락에서만 비운다 */ gl_FragColor = vec4(mix(ai, c, a * mix(1., uK, ss(-.02, .10, d.y) * .35 + .65) * mix(.62, 1., ss(.70, .97, s))), ss(0., .16, a) * uA); }`;
export class Mirage {
  constructor(scene) {
    const T = [], R = rng(23), V = (x, y, z) => new THREE.Vector3(x, y, z), tri = (a, b, c) => T.push([a, b, c]), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
    /* 모난 고리를 쌓아 만든 바위나 탑: L = [높이, 반지름, x로 비낌] */
    const stack = (x, z, L, n, j, tw = 0) => { const G = L.map(([y, r, dx = 0], i) => Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832 + tw * i, q = r * (1 + (R() - .5) * j); return V(x + dx + Math.sin(a) * q, y + (R() - .5) * j * r * .5, z + Math.cos(a) * q); })); for (let i = 0; i < G.length - 1; i++) for (let k = 0; k < n; k++) { const m = (k + 1) % n; quad(G[i][k], G[i][m], G[i + 1][m], G[i + 1][k]); } };
    const add = (g, x, y, z) => { const p = (g.index ? g.toNonIndexed() : g).attributes.position; for (let i = 0; i < p.count; i += 3) tri(...[0, 1, 2].map((k) => V(p.getX(i + k) + x, p.getY(i + k) + y, p.getZ(i + k) + z))); };
    /* 층층 탑: 층마다 몸과 넓은 처마. cut 층에서 부러진다 */
    const pagoda = (x, y, z, r, n, cut, lean) => { for (let i = 0; i < Math.min(n, cut); i++) { const k = 1 - i / n * .62, h = r * 1.02 * (1 - i / n * .3), dx = lean * (y); stack(x + dx, z, [[y, r * .72 * k], [y + h * .74, r * .68 * k]], 8, i === cut - 1 ? .16 : 0); stack(x + dx, z, [[y + h * .52, r * .68 * k], [y + h * .74, r * 1.50 * k], [y + h * .76, r * 1.16 * k], [y + h * .88, r * .82 * k], [y + h * 1.02, r * .60 * k]], 8, i === cut - 1 ? .2 : .015); y += h; } if (cut >= n) stack(x + lean * y, z, [[y, r * .22], [y + r * .5, r * .13], [y + r * .7, r * .2], [y + r * 2.3, 1]], 6, 0); return y; };
    /* 무지개다리 벽: 아치 구멍이 뚫리고 윗선이 허물어진 벽 */
    const wall = (x, y0, y1, z, w, n, gap, ruin) => { const s = new THREE.Shape(), a = w / n; s.moveTo(0, 0); for (let i = 0; i <= n * 3; i++) s.lineTo(i * w / n / 3, y1 - y0 - (R() < ruin ? R() * a * 1.5 : 0)); s.lineTo(w, 0); s.closePath(); for (let i = 0; i < n; i++) { const c = (i + .5) * a, r = a * gap / 2, top = y1 - y0 - a * .42 - r, h = new THREE.Path(); if (ruin > .4 && R() < .25) continue; h.moveTo(c - r, 8); h.lineTo(c - r, top); h.absarc(c, top, r, Math.PI, 0, true); h.lineTo(c + r, 8); h.closePath(); s.holes.push(h); } add(new THREE.ExtrudeGeometry(s, { depth: 130, bevelEnabled: false, curveSegments: 7 }), x, y0, z); };
    const rock = (x, z, y0, y1, r, n = 9) => { const L = []; for (let i = 0; i <= 7; i++) { const t = i / 7; L.push([y0 + (y1 - y0) * t, r * (1.45 - .55 * t ** .7 + (R() - .5) * .30), (R() - .5) * r * .12]); } L.push([y1 + r * .1, r * .45]); stack(x, z, L, n, .22); };
    /* 가운데: 거꾸로 선 바위에 얹혀 떠 있는 큰 탑 */
    stack(420, 0, [[-120, 6], [160, 70], [420, 150, 14], [640, 270, 6], [780, 330], [850, 300]], 11, .2, .1); pagoda(400, 830, 0, 330, 7, 7, .03);
    /* 왼쪽: 벼랑 위의 폐허 */
    rock(-1650, 260, -500, 880, 470, 13); rock(-2060, 200, -500, 790, 260, 10); rock(-1220, 120, -500, 850, 250, 10); rock(-900, 60, -500, 560, 190, 9); rock(-2430, 320, -500, 610, 190, 9); rock(-2680, 380, -500, 340, 150, 8); for (const [x, h, r] of [[-3050, 720, 90], [-3260, 480, 120], [-2860, 250, 110], [1880, 880, 80], [2060, 560, 120], [3050, 760, 85], [3230, 430, 130], [980, 260, 120], [-560, 330, 90]]) rock(x, -40, -500, h, r, 8); pagoda(-1820, 900, 200, 120, 7, 4, .01); pagoda(-1330, 880, 160, 84, 7, 7, -.02); for (let i = 0; i < 6; i++) stack(-2130 + i * 74, 80, [[820, 20], [960 + R() * 170, 17]], 6, .06); wall(-1560, 860, 1130, 60, 330, 3, .62, .3);
    /* 탑으로 건너가는 두 겹 돌다리와, 끊긴 저편 */
    wall(-820, -420, 500, 0, 900, 4, .66, 0); wall(-820, 500, 800, 10, 700, 6, .62, .22); wall(840, -420, 560, 40, 560, 2, .68, .5); wall(1500, -420, 420, 90, 900, 4, .66, .3); rock(1430, 60, -500, 700, 150, 9); for (const [x, h] of [[1390, 1010], [1500, 930]]) stack(x, 40, [[680, 44], [h, 36], [h + 24, 62], [h + 60, 58]], 8, .08); rock(2560, 200, -500, 600, 270, 11); rock(2790, 160, -500, 410, 170, 9); rock(2330, 160, -500, 330, 150, 9); pagoda(2540, 610, 180, 90, 7, 5, .02);
    for (const [x, y, r] of [[1020, 1180, 80], [1210, 1420, 46], [-420, 1330, 58], [830, 520, 40], [1700, 1240, 34]]) stack(x, -60, [[y - r * 2.6, 3], [y - r, r * .6], [y, r], [y + r * .35, r * .5], [y + r * .4, 1]], 7, .3);
    /* 늘 앞에서 보므로 뒤쪽 면부터 차례로 칠하면 깊이를 적지 않아도 된다 */
    const z = (t) => t[0].z + t[1].z + t[2].z; T.sort((a, b) => z(a) - z(b)); const P = [], N = [], a = V(), b = V(); for (const t of T) { a.subVectors(t[1], t[0]).cross(b.subVectors(t[2], t[0])).normalize(); if (a.z < 0) continue; for (const v of t) { P.push(v.x, v.y, v.z); N.push(a.x, a.y, a.z); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); this.uA = { value: 0 }; this.uK = { value: 1 };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: shared({ uA: this.uA, uK: this.uK }) })); this.m.frustumCulled = false; this.m.renderOrder = 2; this.m.visible = false; scene.add(this.m); this.a = null;
  }
  update(dt, cam, on, reset, wet) {
    this.uK.value = .5 + .5 * Math.min(1, wet / .6); /* 메마른 곳의 신기루는 더 옅다 */
    const s = U.uSun.value, z = Math.atan2(s.x, s.z), off = this.a === null ? 9 : Math.abs(Math.atan2(Math.sin(z - this.a), Math.cos(z - this.a))), up = on && !reset && U.uNight.value < .25 && off < .5; if (reset) { this.a = null; this.uA.value = 0; }
    this.uA.value = damp(this.uA.value, up ? 1 : 0, up ? .5 : .8, dt); if (this.uA.value < .02 && off >= .5 && !reset) this.a = z; this.m.visible = this.uA.value > .01 && this.a !== null; if (!this.m.visible) return;
    const D = 7600; this.m.position.set(cam.position.x + Math.sin(this.a) * D, cam.position.y - 330, cam.position.z + Math.cos(this.a) * D); this.m.rotation.y = this.a + Math.PI;
  }
}
