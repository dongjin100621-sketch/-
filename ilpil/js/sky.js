/* 하늘과 대기: 입체 구름, 골짜기에 고이는 안개와 구름 바다, 빛 내림, 번짐, 마지막 색 다듬기 */
import * as THREE from './three.module.min.js';
import { U, shared, MIST } from './ink.js';
import { rng, clamp, smooth } from './util.js';
const VQ = `varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
/* 이어 붙는 3차원 잡음. R = 뭉게구름의 덩이, G = 가장자리를 갉아 낼 잔 덩이 */
function noise3() {
  const N = 48, R = rng(41), d = new Uint8Array(N * N * N * 2);
  const perlin = (f) => { const G = Array.from({ length: f * f * f }, () => { const z = R() * 2 - 1, a = R() * 6.2832, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; }), q = (t) => t * t * t * (t * (t * 6 - 15) + 10); return (x, y, z) => { x *= f; y *= f; z *= f; const i = x | 0, j = y | 0, k = z | 0, a = x - i, b = y - j, c = z - k, u = q(a), v = q(b), w = q(c); let s = 0; for (let n = 0; n < 8; n++) { const X = n & 1, Y = (n >> 1) & 1, Z = n >> 2, g = G[((k + Z) % f * f + (j + Y) % f) * f + (i + X) % f]; s += (g[0] * (a - X) + g[1] * (b - Y) + g[2] * (c - Z)) * (X ? u : 1 - u) * (Y ? v : 1 - v) * (Z ? w : 1 - w); } return s; }; };
  const worley = (f) => { const G = Array.from({ length: f * f * f }, () => [R(), R(), R()]); return (x, y, z) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const g = G[((k + c + f) % f * f + (j + b + f) % f) * f + (i + a + f) % f], X = i + a + g[0] - x, Y = j + b + g[1] - y, Z = k + c + g[2] - z, q = X * X + Y * Y + Z * Z; if (q < m) m = q; } return 1 - Math.min(1, Math.sqrt(m)); }; };
  const p1 = perlin(3), p2 = perlin(6), p3 = perlin(12), w1 = worley(4), w2 = worley(8), w3 = worley(14);
  for (let k = 0, o = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, o += 2) { const x = i / N, y = j / N, z = k / N, p = .5 + (p1(x, y, z) + p2(x, y, z) * .5 + p3(x, y, z) * .25) * .72, a = w1(x, y, z), b = w2(x, y, z), c = w3(x, y, z); d[o] = 255 * clamp(p * .55 + (a * .65 + b * .35) * .62 - .06); d[o + 1] = 255 * clamp(b * .6 + c * .5); }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
/* 구름은 온 하늘을 둘러 그린 두루마리(가로 = 방위, 세로 = 높이각의 제곱근)에 조금씩 그려 두고, 화면에서는 그 그림을 읽기만 한다
   R = 받은 햇빛, G = 하늘빛, B = 거리로 옅어지고 남은 몫, A = 짙기 */
const BAKE = `precision highp float; precision highp sampler3D; varying vec2 vU; uniform sampler3D uN3; uniform vec3 uSun, uAt; uniform float uCov, uTime, uN;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
const float R0 = 6371000.;
float den(vec3 p, float h, bool fine) { vec3 w = vec3(uTime * 9., 0., uTime * 4.); float cv = texture(uN3, vec3((p.xz + w.xz) / 52000., .37)).r; float c = uCov + (cv - .55) * 1.0; float top = mix(.26, 1., ss(.46, .74, cv)); float pr = ss(0., .10, h) * ss(top, top * .45, h);
  vec3 wp = (texture(uN3, p / 5200.).rgr - .5) * vec3(1900., 700., 1900.); float b = texture(uN3, (p + w + wp) / vec3(7400., 6400., 7400.)).r; float d = b * pr - (1. - c); if (d <= 0.) return 0.; if (fine) { float e = texture(uN3, (p + w * 1.4 + wp * .4) / vec3(2300., 1700., 2300.)).g * .6 + texture(uN3, (p + w * 1.8) / 800.).g * .4; d -= (1. - e) * .36 * ss(.45, .0, d); } return clamp(d * 5., 0., 1.); }
void main() { float el = vU.y * vU.y * 1.5708, az = vU.x * 6.28318; vec3 d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)); const float B = 1500., TH = 3900.; float se = R0 * d.y; float t0 = -se + sqrt(se * se + 2. * R0 * B), t1 = -se + sqrt(se * se + 2. * R0 * (B + TH)); if (t0 > 130000.) { gl_FragColor = vec4(0.); return; }
  t1 = min(t1, t0 + 15000.); float N = uN, dt = (t1 - t0) / N, j = .5 + .7 * (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5), T = 1.; vec4 o = vec4(0.);
  for (float i = 0.; i < 96.; i++) { if (i >= N || T < .02) break; float t = t0 + (i + j) * dt; vec3 q = d * t; float y = q.y + dot(q.xz, q.xz) / (2. * R0), h = (y - B) / TH; vec3 p = vec3(q.x + uAt.x, y, q.z + uAt.z); if (den(p, h, false) <= 0.) continue; float de = den(p, h, true); if (de <= 0.) continue;
    float tau = 0., s = 90.; vec3 l = p; for (int k = 0; k < 5; k++) { l += uSun * s; tau += den(l, (l.y - B) / TH, k < 2) * s; s *= 1.75; }
    float li = exp(-tau * .0042) * .75 + exp(-tau * .0011) * .25; li *= 1. - .55 * exp(-de * 5.); float a = 1. - exp(-de * dt * .0052); o += T * a * vec4(li, .35 + .65 * h, exp(-t / 42000.), 1.); T *= 1. - a; }
  gl_FragColor = o; }`;
const SKY = `precision highp float; varying vec3 vV; uniform vec3 uTop, uMoonD; uniform sampler2D uCa, uCb; uniform float uCm, uWet; ${MIST}
void main() { vec3 d = normalize(vV); float h = max(d.y, 0.), day = 1. - uNight; vec3 ai = air(d); vec3 c = mix(ai, uTop, 1. - pow(1. - ss(.0, .75, h), 2.4)); float s = dot(d, uSun), sp = max(s, 0.);
/* 해 둘레의 빛무리 */
c += uGlow * (pow(sp, 6.) * .24 + pow(sp, 40.) * .60 + pow(sp, 300.) * 1.8) * day;
/* 높은 새털구름: 바람결을 따라 길게 */
vec2 q = d.xz / (h + .10); mat2 rt = mat2(.86, .5, -.5, .86); vec2 r = rt * q; float w1 = texture2D(uInk, r * vec2(.035, .13) + uTime * .0004).b, w2 = texture2D(uInk, r * vec2(.11, .52) + w1 * .22 - uTime * .0005).b, wa = texture2D(uInk, q * .021 + .3).b; float ci = ss(.40, .66, w1 * .55 + w2 * .5) * ss(.42, .60, wa) * ss(.05, .24, h) * .62; c = mix(c, mix(uTop, mix(uPaper, uGlow, .35 + .5 * sp * sp), .82) * (1. + pow(sp, 6.) * .7 * day), ci);
/* 별과 달 */
float m = dot(d, uMoonD); vec2 g = floor(d.xz / (d.y + .35) * 210.); float st = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5), tw = .6 + .4 * sin(uTime * 2. + st * 900.); c += step(.9972, st) * uNight * ss(.06, .3, h) * (.3 + .6 * fract(st * 913.)) * tw * (1. - ci); c += vec3(.55, .60, .72) * (pow(max(m, 0.), 40.) * .22 + pow(max(m, 0.), 400.) * .35) * uNight; c = mix(c, vec3(1.25, 1.22, 1.10) * (.88 + .2 * texture2D(uInk, d.xy * 6.).b), ss(.99945, .9996, m) * uNight);
c += mix(vec3(3.2, 1.25, .55), vec3(6., 5.2, 4.), ss(.08, .4, uSun.y)) * ss(.99955, .99985, s) * day;
/* 뭉게구름: 두루마리 그림에 물감을 입힌다. 해 쪽은 가장자리가 하얗게 타고, 밑은 푸른 그늘 */
if (d.y > 0.) { float az = atan(d.z, d.x) / 6.28318; vec2 k = vec2(az < 0. ? az + 1. : az, sqrt(asin(clamp(d.y, 0., 1.)) / 1.5708)); vec2 px = 1.25 / vec2(textureSize(uCa, 0)); vec4 t = mix(texture2D(uCa, k + px) + texture2D(uCa, k - px) + texture2D(uCa, k + px * vec2(1., -1.)) + texture2D(uCa, k - px * vec2(1., -1.)), texture2D(uCb, k + px) + texture2D(uCb, k - px) + texture2D(uCb, k + px * vec2(1., -1.)) + texture2D(uCb, k - px * vec2(1., -1.)), uCm) * .25; if (t.a > .003) { vec3 z = t.rgb / t.a; float dt = texture2D(uInk, k * vec2(26., 11.)).b, al = clamp(t.a + (dt - .485) * .9 * t.a * (1. - t.a) * 2., 0., 1.);
  float ph = .74 + 1.5 * pow(sp, 5.) + 2.6 * pow(sp, 40.) * (1. - al * .6); vec3 sh = mix(uTop * .62, uPaper * .86, z.g * .75 + .1); vec3 cc = sh * (.80 + .3 * z.g) + mix(uGlow, uGlow * vec3(1., .88, .70), pow(sp, 2.) * .8) * z.r * ph * mix(1.05, .10, uNight); cc = mix(cc, vec3(.10, .12, .17) + uTop * .8 + vec3(.3, .33, .4) * z.r * (.4 + pow(max(m, 0.), 6.)), uNight * .8); /* 해를 등진 구름의 테두리는 금빛으로 탄다 */ float ed = al * (1. - al) * 4.; cc += uGlow * vec3(1.25, 1.02, .66) * ed * (pow(sp, 4.) * .42 + pow(sp, 24.) * .9) * day; cc = mix(ai * (1. + .25 * pow(sp, 6.)), cc, clamp(z.b * 1.12, 0., 1.)); al *= ss(0., .02, d.y); c = mix(c, cc, al); } }
gl_FragColor = vec4(c, 1.); }`;
const DEP = `uniform sampler2D tD; uniform float uNear, uFar; float W(vec2 u) { float z = texture2D(tD, u).x * 2. - 1.; return (uFar + uNear - z * (uFar - uNear)) / (2. * uNear * uFar); }`;
/* 골짜기의 높이 안개와 구름 바다. 화면의 절반 크기로 눈길을 따라 걸으며 쌓고, 산 그림자를 읽어 그늘진 안개와 볕 든 안개를 가른다(빛줄기) */
const VOL = `precision highp float; precision highp sampler3D; varying vec2 vU; ${DEP} uniform sampler3D uN3; uniform sampler2D uS1; uniform mat4 uM1, uIV; uniform vec2 uTan; uniform float uSh, uSteps; uniform vec3 uTop, uSea; ${MIST}
void main() { vec2 e = (vU * 2. - 1.) * uTan; vec3 v = vec3(e, -1.); float len = length(v); vec3 d = normalize((uIV * vec4(v, 0.)).xyz), o = cameraPosition; float wd = W(vU), dist = min(len / max(wd, 1e-6), 42000.);
  float hs = uBank.y * 1.15, yT = max(uBank.x + hs * 4.5, uSea.y > .01 ? uSea.x + uSea.z * 1.5 : -1e5), a = 0., b = dist; if (o.y > yT) { if (d.y >= -.0004) { gl_FragColor = vec4(0., 0., 0., 1.); return; } a = (yT - o.y) / d.y; } else if (d.y > .0004) b = min(b, (yT - o.y) / d.y); if (a >= b) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
  float sp = max(dot(d, uSun), 0.), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), T = 1., day = 1. - uNight; vec3 I = vec3(0.), ai = air(d); float ph = .62 + 1.1 * pow(sp, 4.) + 1.6 * pow(sp, 24.); float pt = a;
  vec3 am = mix(uPaper, uTop, .28) * .80, su = uGlow * day; vec2 wn = vec2(uTime * 5., uTime * 2.);
  for (float i = 1.; i <= 28.; i++) { if (i > uSteps || T < .015) break; float f = (i - j) / uSteps, t = a + (b - a) * pow(f, 1.6), dt = (b - a) * (pow(i / uSteps, 1.6) - pow((i - 1.) / uSteps, 1.6)); vec3 p = o + d * t; vec2 q = d.xz * t; float y = p.y + dot(q, q) / 12742000.; vec2 g = p.xz + uOff;
    float n = texture(uN3, vec3(g + wn, y * 1.6) / 7000.).r, hz = exp(-max(y - uBank.x, 0.) / (hs * (.45 + n * .9))) * uBank.z * .0008 * ss(40., 900., t);
    float se = 0., lf = 1.; if (uSea.y > .01) { float cv = texture(uN3, vec3((g + wn * .6) / 15000., .21)).r, n2 = texture(uN3, vec3(g.x + wn.x, y * 2.2, g.y + wn.y) / 2600.).r, n3 = texture(uN3, vec3(g.x - wn.y, y * 2., g.y + wn.x) / 900.).g; float top = uSea.x + uSea.z * ((cv - .5) * 1.6 + (n2 - .5) * 1.9 + (n3 - .5) * .55), k = (top - y) / uSea.z - .55; se = ss(0., .42, k) * ss(.28, .52, cv + uSea.y * .32) * uSea.y * ss(160., 1100., t) * .010; if (se > 1e-6) { vec2 h = uSun.xz * 260.; float n4 = texture(uN3, vec3(g.x + wn.x + h.x, y * 2.2, g.y + wn.y + h.y) / 2600.).r; lf = exp(-max(k, 0.) * 1.1) * clamp(1. - (n4 - n2) * 5.5, .30, 1.7); } }
    float de = hz + se; if (de < 1e-7) continue; float vis = 1.; if (uSh > .5) { vec3 m = (uM1 * vec4(p, 1.)).xyz; vec2 z = abs(m.xy - .5); if (max(z.x, z.y) < .49) vis = step(m.z - .0004, texture2D(uS1, m.xy).r); }
    float sl = se / de; vec3 L = am * mix(1., .58 + .55 * lf, sl) + su * mix(.10, 1., vis) * mix(ph * .52, ph * .80 * (.22 + .9 * lf), sl); L = mix(L, ai, (1. - exp(-pow(t * uFog, 2.))) * .85); float x = exp(-de * dt); I += T * (1. - x) * L; T *= x; }
  gl_FragColor = vec4(I, T); }`;
/* 걸음 수가 적어 생긴 알갱이를 같은 깊이끼리만 문질러 없애고, 그 위에 구름 바다의 겉면 넉 장을 겹친다.
   장마다 높이와 흐르는 빠르기가 다른 여러 겹 잡음이고, 산과 닿는 자리는 깊이를 견주어 스르르 옅어진다 */
const SMO = `precision highp float; varying vec2 vU; uniform sampler2D tV; uniform mat4 uIV; uniform vec2 uTan, uVx; uniform vec3 uTop, uSea; uniform float uSteps; ${DEP} ${MIST}
float fbm(vec2 g, vec2 w, float fr) { vec2 q = g / 5600. + w; float a = texture2D(uInk, q).b; q = g / 2300. + w * 2.1 + a * .22; float b = texture2D(uInk, q).b; q = g.yx / 940. - w * 3.3 + b * .16; float c = texture2D(uInk, q).b, d = texture2D(uInk, g / 390. + w * 6. + c * .12).b; /* 몽글몽글: 골은 좁고 등은 둥글게 */ vec4 v = 1. - abs(vec4(a, b, c, d) - .485) * vec4(3.4, 3.6, 3.8, 4.); /* 먼 데서는 잔 덩이를 고른 값으로 눕혀 자글거리지 않게 */ v.z = mix(v.z, .72, ss(5000., 16000., fr)); v.w = mix(v.w, .70, ss(2500., 8000., fr)); return a * .55 + mix(b, .485, ss(12000., 34000., fr) * .6) * .30 + v.y * .10 + v.z * .13 + v.w * .06 + .02; }
void main() { float w = W(vU); vec4 s = vec4(0.); float n = 0.; for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) { vec2 u = vU + (vec2(float(i), float(j)) - .5) * uVx; float k = 1. / (.04 + abs(W(u) - w) / max(w, 1.2e-5)); s += texture2D(tV, u) * k; n += k; } s /= n;
  if (uSea.y > .02) { vec3 v = vec3((vU * 2. - 1.) * uTan, -1.); float len = length(v); vec3 d = normalize((uIV * vec4(v, 0.)).xyz), o = cameraPosition; if (d.y < -.002 && o.y > uSea.x) {
    float dist = min(len / max(w, 1e-6), 2e5), N = uSteps < 13. ? 2. : 4., T = 1., day = 1. - uNight, sp = max(dot(d, uSun), 0.), hl = max(dot(d.xz, d.xz), .01); vec3 I = vec3(0.), ai = air(d), sh = mix(uPaper, uTop, .42) * .74 + vec3(.02, .01, .0); vec2 sd = normalize(uSun.xz + 1e-4) * 150.;
    for (float i = 0.; i < 4.; i++) { if (i >= N || T < .02) break; float f = i / (N - 1.), y = uSea.x + uSea.z * mix(.62, -.75, f), t = (o.y - y) / -d.y; t = (o.y - y + t * t * hl / 12742000.) / -d.y; if (t < 0. || t > 45000. || t > dist) continue;
      vec2 g = o.xz + d.xz * t + uOff, fl = uTime * vec2(.0011, .0005) * (1. - f * .45) + f * .37; float c = fbm(g, fl, t), th = mix(.665, .545, f) - (uSea.y - .5) * .06, a = ss(th, th + .11, c); if (a < .004) continue; float c2 = fbm(g + sd, fl, t), lit = clamp(.62 - (c2 - c) * 4.2 + (c - th) * .9, 0., 1.);
      a *= ss(0., uSea.z * .75, (dist - t) * (.10 - d.y)) * ss(150., 900., t) * ss(.02, .3, uSea.y) * mix(.92, .97, f) * ss(45000., 25000., t);
      vec3 L = sh * (.72 + .34 * lit) + uGlow * day * lit * (.44 + .85 * pow(sp, 3.) + 1.9 * pow(sp, 14.) + .35 * a * (1. - a) * 4. * pow(sp, 2.)); L *= mix(1., .80, f); L = mix(L, ai, (1. - exp(-pow(t * uFog, 2.))) * .85); I += T * a * L; T *= 1. - a; }
    s = vec4(I + T * s.rgb, T * s.a); } }
  gl_FragColor = s; }`;
/* 밝은 곳만 추리고(rgb), 해를 가리지 않은 하늘(a)을 남긴다 */
const BRI = `precision highp float; varying vec2 vU; uniform sampler2D tC, tV; ${DEP}
void main() { vec4 v = texture2D(tV, vU); vec3 c = texture2D(tC, vU).rgb * v.a + v.rgb; float l = max(c.r, max(c.g, c.b)); float k = max(l - .90, 0.) / max(l, .001); gl_FragColor = vec4(min(c * k, vec3(3.)), smoothstep(.85, 1.9, l) * step(W(vU), 1.2e-5) * v.a); }`;
const BLUR = `precision highp float; varying vec2 vU; uniform sampler2D tC; uniform vec2 uD; void main() { vec4 c = texture2D(tC, vU) * .2; for (int i = 1; i < 5; i++) { float f = float(i), w = exp(-f * f / 9.) * .1465; c += (texture2D(tC, vU + uD * f) + texture2D(tC, vU - uD * f)) * w; } gl_FragColor = c; }`;
/* 빛 내림: 하늘에 남은 빛을 해에서 바깥으로 길게 끈다 */
const RAY = `precision highp float; varying vec2 vU; uniform sampler2D tC; uniform vec2 uSp; uniform float uLen; void main() { vec2 s = (uSp - vU) * uLen / 14.; float a = 0., w = 1., n = 0., j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); for (int i = 0; i < 14; i++) { a += texture2D(tC, clamp(vU + s * (float(i) + j), .002, .998)).a * w; n += w; w *= .93; } gl_FragColor = vec4(0., 0., 0., a / n); }`;
const POST = `precision highp float; varying vec2 vU; ${DEP} uniform sampler2D tC, tV, tB, tB2, tR, uInk; uniform vec2 uPx, uVx, uSp; uniform vec3 uGlow; uniform float uDraw, uTime, uLine, uWash, uAsp, uRay, uNight, uRush;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
vec4 vol(float w) { vec2 q = vU / uVx - .5, b = (floor(q) + .5), f = fract(q); vec4 s = vec4(0.); float n = 0.; for (int i = 0; i < 4; i++) { vec2 o = vec2(mod(float(i), 2.), floor(float(i) / 2.)), u = (b + o) * uVx; float k = (o.x > .5 ? f.x : 1. - f.x) * (o.y > .5 ? f.y : 1. - f.y) + .02; k /= .03 + abs(W(u) - w) / max(w, 1.2e-5); s += texture2D(tV, u) * k; n += k; } return s / n; }
vec3 aces(vec3 x) { return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
/* 먹선은 멀어질수록 가늘어지고 옅어진다 */
void main() { float w = W(vU), dist = 1. / max(w, 1e-7); vec2 p = uPx * mix(uLine, min(uLine, 1.), ss(200., 2000., dist)); vec4 c0 = texture2D(tC, vU); vec3 c = c0.rgb; float a = W(vU + vec2(p.x, 0.)), b = W(vU - vec2(p.x, 0.)), d = W(vU + vec2(0., p.y)), e = W(vU - vec2(0., p.y));
vec4 t0 = texture2D(tC, vU + vec2(p.x, 0.)), t1 = texture2D(tC, vU - vec2(p.x, 0.)), t2 = texture2D(tC, vU + vec2(0., p.y)), t3 = texture2D(tC, vU - vec2(0., p.y)); vec3 av = (t0.rgb + t1.rgb + t2.rgb + t3.rgb) * .25;
/* 풀잎(농도 .05)의 뒤로 비치는 땅에는 먹선을 긋지 않는다 */
vec4 ga = vec4(t0.a, t1.a, t2.a, t3.a); float gs = dot(step(vec4(.035), ga) * step(ga, vec4(.065)), vec4(1.)); c0.a *= 1. - .85 * min(gs, 1.);
float L = max(abs(a + b - 2. * w), abs(d + e - 2. * w)) / max(w, 2e-6); 
/* 계단처럼 깨지는 윤곽만 옆 점과 섞고, 면 안의 결은 섞지 않고 오히려 조금 세운다 */
float eg = ss(.015, .15, L), land = step(1.5e-6, w); c = mix(c, min(av, c + .4), .30 * max(eg, 1. - land)); c += clamp((c - av) * .38, -.07, .07) * (1. - eg) * land * ss(3., 30., dist); vec2 q = vU * vec2(uAsp, 1.); float n = texture2D(uInk, q * 1.7).b;
float fa = ss(200., 3500., dist), ed = ss(mix(.10, .22, fa), mix(.42, .80, fa), L) * c0.a * (.55 + .8 * n) * mix(1., .16, fa) * ss(9000., 2600., dist); vec3 ink = c * mix(vec3(.18, .19, .22), vec3(.62, .65, .70), ss(800., 12000., dist)); c = mix(c, ink, clamp(ed, 0., 1.) * .85);
/* 그 위로 안개, 빛 내림, 번짐 */
vec4 v = vol(w); c = c * v.a + v.rgb; float r = texture2D(tR, vU).a * uRay; c += uGlow * vec3(1., .93, .80) * r * mix(.72, .30, ss(0., 1.6, dot(c, vec3(.3, .55, .15)))); c += texture2D(tB, vU).rgb * .30 + texture2D(tB2, vU).rgb * .44;
/* 필름처럼: 밝은 데는 부드럽게 눕고, 그늘에는 푸른빛 */
vec3 so = 1. - exp(-max(c, 0.) * 1.5); c = pow(max(c, 0.), vec3(2.2)); c = mix(so, pow(aces(c * 1.1 + .003), vec3(.4545)), .5); float lum = dot(c, vec3(.3, .55, .15)); c = mix(vec3(lum), c, mix(1.04, .84, uNight)); c = mix(c, c * mix(vec3(.80, .88, 1.08), vec3(1.), ss(.25, .6, lum)), uNight * .6); c += mix(vec3(-.012, .002, .034), vec3(.012, .004, -.012), ss(.12, .72, lum)) * (1. - uNight * .5) * ss(0., .12, lum);
float f = texture2D(uInk, q * 2.3).a, bl = texture2D(uInk, q * .55).b; c *= .965 + .07 * f; c *= .985 + .03 * bl;
lum = dot(c, vec3(.3, .55, .15));
if (uDraw > .001) { vec3 pp = vec3(.94, .90, .82) * (.95 + .1 * f); float g = ss(.12, .95, lum); vec3 sk = mix(vec3(.20, .21, .24), pp, g); c = mix(c, mix(sk, c, .32), uDraw * .8); }
vec2 vv = vU - .5; float vg = ss(.45, .92, length(vv * vec2(1.05, 1.15)) + (n - .5) * .12); c = mix(c, c * .76, vg * .55);
/* 빨리 날 때 가장자리로 스치는 바람선과 옅은 먹 잔상. 가운데와 나아가는 쪽은 맑게 둔다 */
if (uRush > .01) { vec2 r = (vU - vec2(.5, .47)) * vec2(uAsp, 1.); float l = length(r), a = atan(r.y, r.x) / 6.28318, w1 = textureLod(uInk, vec2(l * .16 - uTime * .55, a * 3.), 0.).b, w2 = textureLod(uInk, vec2(a * 9., l * .11 - uTime * .42), 0.).r, e = ss(.46, 1.02, l) * uRush; c = mix(c, vec3(.955, .95, .93), ss(.56, .74, w1) * e * .34); c = mix(c, c * vec3(.62, .66, .72), ss(.42, .85, w2) * e * .42); }
if (uWash > 0.) { float m = texture2D(uInk, q * .5).b * .75 + texture2D(uInk, q * 2.).b * .25; c = mix(c, vec3(.935, .90, .82) * (.955 + .09 * f), ss(m + .12, m - .12, 1. - uWash * 1.25 + .0)); }
gl_FragColor = vec4(c, 1.); }`;
export class Air {
  constructor(r, q, rt, type) {
    this.r = r; this.q = q; this.rt = rt; this.type = type; const n3 = { value: noise3() }, low = q === 'low'; this.k = 0; this.S = low ? 60 : 110; this.at = new THREE.Vector3(); this.first = true; this.seed = [0, 0]; this.div = low ? 3 : 2;
    this.sc = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc.add(this.quad); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const T = (w, h, t = type, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: t, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o }), M = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VQ, fragmentShader, uniforms, depthTest: false, depthWrite: false }), val = (value) => ({ value });
    const [w, h] = low ? [1024, 288] : q === 'high' ? [3072, 768] : [2048, 576]; this.pan = [0, 1, 2].map(() => T(w, h, THREE.UnsignedByteType, { wrapS: THREE.RepeatWrapping }));
    this.uTop = U.uTop; this.uMoon = val(new THREE.Vector3()); this.uSea = val(new THREE.Vector3(0, 0, 100)); this.uCov = val(.5); const D = { tD: val(rt.depthTexture), uNear: val(.4), uFar: val(220000) };
    this.bake = M(BAKE, { uN3: n3, uSun: U.uSun, uAt: val(this.at), uCov: val(.5), uTime: val(0), uN: val(44) });
    this.skyU = shared({ uTop: this.uTop, uMoonD: this.uMoon, uCa: val(this.pan[0].texture), uCb: val(this.pan[1].texture), uCm: val(0), uWet: val(.5) });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.skyU, vertexShader: `varying vec3 vV; void main() { vV = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); }`, fragmentShader: SKY })); this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.tv = T(4, 4); this.tw = T(4, 4, type, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.b = [0, 1, 2, 3, 4].map(() => T(4, 4)); this.ry = [T(4, 4, THREE.UnsignedByteType), T(4, 4, THREE.UnsignedByteType)];
    this.vol = M(VOL, shared({ ...D, uN3: n3, uIV: val(new THREE.Matrix4()), uTan: val(new THREE.Vector2()), uSteps: val(low ? 12 : q === 'high' ? 28 : 20), uTop: this.uTop, uSea: this.uSea })); this.bri = M(BRI, { ...D, tC: val(rt.texture), tV: val(this.tv.texture) }); this.smo = M(SMO, shared({ ...D, tV: val(this.tw.texture), uVx: val(new THREE.Vector2()), uIV: this.vol.uniforms.uIV, uTan: this.vol.uniforms.uTan, uSteps: this.vol.uniforms.uSteps, uTop: this.uTop, uSea: this.uSea })); this.blur = M(BLUR, { tC: val(null), uD: val(new THREE.Vector2()) }); this.sp = val(new THREE.Vector2(.5, .5)); this.ray = M(RAY, { tC: val(null), uSp: this.sp, uLen: val(.6) });
    this.pu = { ...D, tC: val(rt.texture), tV: val(this.tv.texture), tB: val(this.b[2].texture), tB2: val(this.b[4].texture), tR: val(this.ry[1].texture), uInk: U.uInk, uPx: val(new THREE.Vector2()), uVx: val(new THREE.Vector2()), uSp: this.sp, uGlow: U.uGlow, uDraw: val(0), uTime: U.uTime, uLine: val(1), uWash: val(1), uAsp: val(1), uRay: val(0), uNight: U.uNight, uRush: val(0) }; this.post = M(POST, this.pu); this.v = new THREE.Vector3();
  }
  size(W, H) { const s = (t, k) => t.setSize(Math.max(2, Math.ceil(W / k)), Math.max(2, Math.ceil(H / k))); s(this.tv, this.div); s(this.tw, this.div); s(this.b[0], 4); s(this.b[1], 8); s(this.b[2], 8); s(this.b[3], 24); s(this.b[4], 24); s(this.ry[0], 4); s(this.ry[1], 4); this.pu.uVx.value.set(1 / this.tv.width, 1 / this.tv.height); }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.oc); }
  strip(t, i, n) { const a = Math.floor(t.width * i / n), b = Math.floor(t.width * (i + 1) / n); t.scissor.set(a, 0, b - a, t.height); t.scissorTest = true; this.pass(this.bake, t); t.scissorTest = false; }
  /* 구름 두루마리: 한 번에 한 폭씩 그리고(새 곳에 닿으면 성기게 한꺼번에), 다 그리면 앞 그림에서 새 그림으로 서서히 넘어간다 */
  clouds(cam, force) {
    const u = this.bake.uniforms, start = () => { this.at.set(cam.position.x + U.uOff.value.x + this.seed[0], 0, cam.position.z + U.uOff.value.y + this.seed[1]); u.uTime.value = U.uTime.value; u.uCov.value = this.uCov.value; };
    if (force || this.first) { this.first = false; start(); u.uN.value = 54; for (let i = 0; i < 8; i++) { this.strip(this.pan[1], i, 8); this.r.getContext().flush(); } this.k = 0; this.same = true; }
    else { if (!this.k) start(); u.uN.value = this.q === 'low' ? 60 : 96; this.strip(this.pan[2], this.k, this.S); if (++this.k >= this.S) { this.k = 0; this.same = false; this.pan.push(this.pan.shift()); } }
    this.skyU.uCa.value = this.pan[this.same ? 1 : 0].texture; this.skyU.uCb.value = this.pan[1].texture; U.uCm.value = this.skyU.uCm.value = this.k / this.S; U.uCa.value = this.skyU.uCa.value; U.uCb.value = this.skyU.uCb.value;
  }
  finish(cam) {
    const v = this.vol.uniforms, t = Math.tan(cam.fov * Math.PI / 360), B = this.b, bl = (src, dst, x, y) => { this.blur.uniforms.tC.value = src.texture; this.blur.uniforms.uD.value.set(x / src.width, y / src.height); this.pass(this.blur, dst); };
    v.uIV.value.copy(cam.matrixWorld); v.uTan.value.set(t * cam.aspect, t); this.eye(cam); this.pass(this.vol, this.tw); this.smo.uniforms.uVx.value.copy(this.pu.uVx.value); this.pass(this.smo, this.tv); this.pass(this.bri, B[0]); bl(B[0], B[1], 1.4, 0); bl(B[1], B[2], 0, 1.4); bl(B[2], B[3], 2.6, 0); bl(B[3], B[4], 0, 1.8);
    const s = this.v.copy(U.uSun.value).multiplyScalar(1000).add(cam.position), f = this.v.clone().sub(cam.position).normalize().dot(cam.getWorldDirection(new THREE.Vector3())); s.project(cam); const o = Math.max(Math.abs(s.x), Math.abs(s.y)), k = f > .05 ? smooth(2.3, 1, o) * (1 - U.uNight.value) : 0; this.pu.uRay.value = k;
    if (k > .001) { this.sp.value.set(s.x * .5 + .5, s.y * .5 + .5); this.ray.uniforms.tC.value = B[0].texture; this.ray.uniforms.uLen.value = .85; this.pass(this.ray, this.ry[0]); this.ray.uniforms.tC.value = this.ry[0].texture; this.ray.uniforms.uLen.value = .16; this.pass(this.ray, this.ry[1]); }
    this.pass(this.post, null);
  }
  /* 화면 가득한 네모를 그리는 카메라도 눈의 자리는 진짜 카메라와 같아야 안개 셈이 맞다 */
  eye(cam) { this.quad.position.copy(cam.position); this.oc.position.copy(cam.position); this.oc.updateMatrixWorld(); }
}
