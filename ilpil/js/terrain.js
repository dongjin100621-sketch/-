/* 땅: 가까울수록 잘게 나뉘는 조각들. 조각 하나가 지도 조각 한 칸(z/x/y)이다 */
import * as THREE from './three.module.min.js';
import { O, tile, FZ, GZ, SEG, toXZ, sweep } from './geo.js';
import { crew } from './crew.js';
import { mesh, known } from './mesh.js';
import { vtile, vsweep } from './mvt.js';
import { satFor, satTex, ssweep, touch } from './sat.js';
import { shared, U, WATER, AN, MIST, SHADE, ROCK, TURF } from './ink.js';
import { clamp } from './util.js';
const VS = `attribute vec3 aN; attribute vec3 aB; uniform vec4 uM, uSt, uNt; uniform float uBake; varying vec3 vP, vN, vB; varying vec2 vM, vS, vNm; varying float vD, vH; flat varying float vF;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vH = position.y; vP = w.xyz; vN = aN; vB = aB; vM = uM.xy + position.xz * uM.z; vS = uSt.xy + position.xz * uSt.z; vNm = uNt.xy + position.xz * uNt.z; vF = fract(sin(dot(position.xz, vec2(127.1, 311.7))) * 43758.5); vD = uBake > .5 ? 14. : distance(w.xyz, cameraPosition); vec2 q = w.xz - cameraPosition.xz; w.y -= dot(q, q) / 12742000.; gl_Position = projectionMatrix * viewMatrix * w; }`;
/* 물: 수면은 땅을 고르게 편 자리에 칠하고(물결로 꼭짓점을 움직이지 않는다), 깊이는 물가까지의 거리에서 얻는다.
   고도 자료에는 강바닥이 아니라 수면의 높이가 적혀 있어, 깊이 그림이나 높이의 차로는 물의 깊이를 알 수 없다 */
const SEA = `
uniform sampler2D uWN, uCa, uCb; uniform float uCm, uRim; uniform vec3 uTop, uShal, uDeep, uAbs, uWave, uRefl, uFoam; uniform vec2 uBed;
/* 물에 비친 하늘: 하늘빛, 구름 두루마리, 둘레 산의 어두운 그림자 */
vec3 skyIn(vec3 d) { float h = max(d.y, .0), sp = max(dot(d, uSun), 0.), day = 1. - uNight; vec3 c = mix(air(d), uTop, 1. - pow(1. - ss(0., .75, h), 2.4)); float az = atan(d.z, d.x) / 6.28318; az = az < 0. ? az + 1. : az; vec2 k = vec2(az, sqrt(asin(clamp(h, 0., 1.)) / 1.5708)); vec4 t = mix(textureLod(uCa, k, 0.), textureLod(uCb, k, 0.), uCm);
  if (t.a > .01) { vec3 z = t.rgb / t.a; c = mix(c, mix(uTop * .62, uPaper * .86, z.g * .75 + .1) + uGlow * z.r * mix(.72, .08, uNight), t.a * clamp(z.b * 1.12, 0., 1.) * ss(0., .04, h)); }
  float rim = uRim * (.55 + 1.1 * textureLod(uInk, vec2(az * 3., .37), 1.).b); return mix(c, mix(uHaze, uAmb * vec3(.62, .80, .70), .6) * mix(.52, .78, ss(0., rim, h)), ss(rim, rim * .72, h) * .80 * step(.001, uRim)); }
/* 두 방향으로 흐르는 잔물결. 멀어지면 무늬를 키워 화면에서 늘 비슷한 굵기로 보인다 */
vec3 ripple(vec2 g, float d) { float l = log2(clamp(d * .055, 1., 256.)), f = fract(l), s = 7. * uWave.z * exp2(floor(l)), t = uTime * uWave.y; vec3 r = vec3(0.); for (int i = 0; i < 2; i++) { float k = (i == 0 ? 1. - f : f), v = t / sqrt(s) * .10; r += k * (texture2D(uWN, g / s + vec2(v, v * .36)).rgb + texture2D(uWN, mat2(.80, .60, -.60, .80) * g / (s * 1.73) - vec2(v * .42, v * .78)).rgb - 1.); s *= 2.; } return r; }
/* c 물이 없을 때의 땅, dw 물가까지의 거리(m), li 받는 빛, sd 해가 드는 정도 */
vec3 water(vec3 c, vec2 g, vec3 p, float d, float dw, float sd, float silt, float ice) {
  vec3 v = normalize(cameraPosition - p); v.y = max(v.y, .012); vec3 r = ripple(g, d); vec3 n = normalize(vec3(r.x, 1. / max(uWave.x * mix(1., .55, ss(200., 3000., d)) * (1. - ice) * 2., .001), r.y));
  float big = (texture2D(uInk, g / 210.).b - .485) * mix(1., .22, ss(120., 700., d)), dep = uBed.x * (1. - exp(-max(dw, 0.) / uBed.y)) * (1. + big * 1.6); vec3 li = uAmb + uSunC * .9 * mix(.35, 1., sd);
  /* 꺾여 들어간 눈길이 바닥에 닿는 자리. 깊은 물일수록 빛을 많이 삼켜 바닥이 사라진다 */
  float ct = sqrt(1. - (1. - v.y * v.y) / 1.777), path = dep / ct; vec3 tr = exp(-path * uAbs * (1. + silt * 5.)); vec2 b = g - normalize(v.xz + 1e-4) * dep * sqrt(1. - ct * ct) / ct + r.xy * dep * .10;
  vec3 bed = mix(vec3(.46, .44, .34), vec3(.78, .74, .60), .5); if (d < 220. && tr.g > .03) { float k = ss(90., 14., d), s1 = texture2D(uInk, b / 2.7).g, s2 = texture2D(uInk, (R89 * b) / 7.3).b; bed = mix(bed, mix(vec3(.43, .43, .36), vec3(.80, .77, .64), ss(.0, .85, s1 * .55 + (s2 - .3) * .9)), k * ss(3.2, .3, dep));
    /* 바닥에 어른거리는 빛그물 */ if (d < 70.) { float q = min(abs(texture2D(uWN, b / 3.1 + uTime * uWave.y * .021).b - .5), abs(texture2D(uWN, (R89 * b) / 4.3 - uTime * uWave.y * .017).b - .5)); bed *= 1. + ss(.05, 0., q) * .55 * sd * ss(70., 25., d) * ss(.05, .5, dep) * (1. - uNight); } }
  vec3 sh = mix(uShal, vec3(.62, .52, .36), silt), dp = mix(uDeep, vec3(.34, .27, .17), silt), body = mix(sh, dp, 1. - exp(-dep * .40)); vec3 u = mix(body, mix(c / max(li, .2), bed, ss(.0, .25, dep)), tr) * li;
  /* 프레넬: 내려다보면 비치지 않고, 눕혀 볼수록 하늘이 비친다. 햇빛은 작고 또렷하게 */
  float f = .02 + .98 * pow(1. - clamp(dot(n, v), 0., 1.), uRefl.y); vec3 R = reflect(-v, n); R.y = abs(R.y); float sp = max(dot(R, uSun), 0.); vec3 o = mix(u, skyIn(normalize(R)), min(f, 1.) * uRefl.x);
  o += uGlow * (pow(sp, 2600.) * 9. + pow(sp, 220.) * .16) * uRefl.z * sd * mix(1., .16, uNight) * (1. - ice * .7);
  /* 물가의 얇은 거품: 얕은 데에만, 흩어지며 */
  if (d < 260. && dep < uFoam.z * 1.8) { float a = texture2D(uInk, g / 6.1 + uTime * uWave.y * vec2(.010, .006)).b, e = texture2D(uInk, (R89 * g) / 1.7 - uTime * uWave.y * vec2(.013, .019)).b, q = dep + (a - .485) * .42; o = mix(o, vec3(.97, .985, .98) * li, uFoam.x * ss(0., uFoam.y, q) * ss(uFoam.z, uFoam.z * .35, q) * ss(.47, .60, e * .65 + a * .35) * ss(260., 90., d) * (1. - ice)); }
  return mix(o, vec3(.86, .92, .95) * li * (.9 + big * .5), ice); }`;
const FS = `precision highp float; uniform sampler2D uMask, uSat, uNm; uniform float uHas, uHasS, uHasN, uBake; uniform vec3 uHero, uTer; uniform vec2 uTR; uniform sampler2D uGd; uniform vec4 uGdB; varying vec3 vP, vN, vB; varying vec2 vM, vS, vNm; varying float vD, vH; flat varying float vF;
${MIST}
${SHADE}
${ROCK}
uniform vec4 uSoil, uGrassT, uRockT; uniform vec3 uLandK, uLvB; uniform sampler2D uLv;
vec3 dull(vec3 w) { float l = dot(w, vec3(.3, .55, .15)); return mix(w, vec3(.93, 1.01, 1.03) * mix(l, .5, .12), uLandK.z); }
${TURF}
${SEA}
/* 흙탕물의 정도: 황허처럼 실제로 누런 강은 위성사진의 빛깔에서 알아본다 */
float siltAt() { if (uHasS < .5) return 0.; vec3 k = texture2D(uSat, vS, 2.).rgb; return ss(.10, .34, (k.r - k.b) / max(k.g, .06)) * .85; }
void main() {
  vec2 g = vP.xz + uOff; float lvl = log2(clamp(vD * .30, 1.6, 16384.)), near = 1. - ss(60., 420., vD);
  vec3 n0 = normalize(vN); float ridge = 0., hollow = 0.;
  if (uHasN > .5) { vec4 t = texture2D(uNm, vNm); vec2 q = (t.rg - .498) * 2.008; q *= abs(q); n0 = normalize(vec3(q.x, sqrt(max(.02, 1. - dot(q, q))), q.y)); ridge = (t.b - .498) * 2.; hollow = (t.a - .498) * 2.; }
  float s0 = 1. - n0.y;
  vec4 m4 = uHas > .5 ? texture2D(uMask, vM) : vec4(0.); vec3 m = m4.rgb; float dw = m4.a * 48. - 12., T = vB.y - vH * .0065, nea = texture2D(uInk, g / 16.).b;
  /* 물 한가운데: 땅의 빛깔을 하나도 셈하지 않고 물만 칠한다 */
  if (uBake < .5 && m.r > .985 && m.b < .3 && dw > 5. && s0 < .09) { float sd = shade(vP, n0), sh = ss(.7, .1, length(vP.xz - uHero.xz)) * ss(9., 0., abs(vP.y - uHero.y)) * .45; gl_FragColor = vec4(mist(dull(water(vec3(.4), g, vP, vD, dw + (nea - .5) * .6 * near, sd, siltAt(), ss(-6., -14., T))) * (1. - sh), vP, vD), .25); return; }
  /* 각진 면: 가까운 비탈은 삼각형 하나하나가 도끼로 찍은 바위 면처럼 보인다 */
  vec2 wg = warp(g); gTop = (wg - g) * .35;
  vec3 fn = normalize(cross(dFdx(vP), dFdy(vP))); fn *= sign(fn.y + 1e-5); float face = ss(900., 120., vD) * ss(.015, .12, s0); vec3 n = normalize(mix(n0, fn, face * .75));
  /* 결: 완만한 데는 위에서, 가파른 데는 옆에서 비춘 그림. 가까운 결 A와 네 배 큰 결 B 두 장을 거리에 따라 넘긴다 */
  vec3 gx = dFdx(vP), gy = dFdy(vP); float up3 = ss(.15, .28, s0); vec2 sw = s0 > .02 ? sides(n0) : vec2(0.); vec3 tw = vec3(sw.x * up3, 1. - up3, sw.y * up3), fl3 = vec3(foot(gx.zy, gy.zy), foot(gx.xz, gy.xz), foot(gx.xy, gy.xy));
  float lk = log2(clamp(vD * .60, 5., 32768.)) * .5, kf = floor(lk), kt = ss(.12, .88, lk - kf); vec4 A = vec4(.485, 0., .485, .8), B = A; if (kt < .99) A = tri(tw, g, vH, kf * 2., fl3); if (kt > .01) B = tri(tw, g + 31., vH, kf * 2. + 2., fl3);
  vec4 pk = mix(A, B, kt); vec2 pw = sqrt(vec2(1. - kt, kt)); float rg = .485 + dot(vec2(A.r, B.r) - .485, pw), ms = .485 + dot(vec2(A.b, B.b) - .485, pw), crv = max(A.g * (1. - kt), B.g * kt); /* rg 바위 결, ms 이끼와 먼지, crv 틈 */
  float gh = exp2(kf * 2.) * dot((mix(vec2(A.b, B.b) * .5, vec2(A.r, B.r), up3) - .3) * vec2(1., 4.), vec2(1. - kt, kt)) * mix(.022, .040, up3); vec3 gr = vec3(.28 + crv * .5 * up3, .35, mix(ms, rg, up3)), gf = vec3(0., .35 + (ms - .485) * up3, mix(A.b * (1. - kt) + B.b * kt, .485 + (rg - .485) * .8, up3)), wm = vec3(.485 + (ms - .485) * .9);
  n = emboss(n, vP, gh, mix(.55, .0, up3) * ss(5000., 800., vD));
  float s = 1. - n.y, wet = vB.x, red = vB.z;
  float big = .485 + (texture2D(uInk, R17 * wg / 1024.).b + texture2D(uInk, R43 * wg / 1733. + .19).b - .97) * .71, mid = mix(texture2D(uInk, R43 * wg / 137.).b, wm.b, up3);
  /* 땅의 빛깔은 위성사진에서 얻어 물감으로 옮긴다: 어두운 데를 종이 쪽으로 밝히고, 푸른 데는 석록으로 */
  vec3 c; float green, bare, snow, dark; float rough = 0.;
  if (uHasS > .5) {
    vec3 lo = texture2D(uSat, vS, 3.).rgb, k = mix(texture2D(uSat, vS).rgb, lo, up3 * .9); /* 사진의 한 점은 9m: 벼랑에서는 세로줄로 늘어지니 뭉근한 빛깔만 빌린다 */ float L = dot(k, vec3(.3, .59, .11)); float cr = max(k.r - L, (k.b - L) * 1.6) / max(L, .05); k = mix(vec3(L), k, min(1., .26 / max(cr, .001))); float Lo = dot(lo, vec3(.3, .59, .11)); rough = (L - Lo) / (Lo + .06);
    green = ss(.0, .22, (k.g - max(k.r, k.b * .92)) / max(L, .05)); snow = ss(.72, .9, L) * ss(.28, .12, max(k.r, max(k.g, k.b)) - min(k.r, min(k.g, k.b))); snow = max(snow * ss(12., 4., T), ss(-14., -20., T) * ss(.5, .7, L)); dark = ss(.26, .1, L);
    float tn = .27 + .70 * pow(clamp(L, 0., 1.), .62); vec3 hue = clamp(k / max(L, .035), .3, 1.9); vec3 h2 = mix(vec3(1.), hue, mix(.62, .5, green)); c = h2 * tn / max(dot(h2, vec3(.3, .59, .11)), .5);
    vec3 mineral = mix(vec3(.45, .55, .40), vec3(.72, .77, .53), ss(.05, .42, L)); mineral = mix(mineral, vec3(.36, .49, .45), dark * ss(.05, .3, s0) * .6); c = mix(c, mineral, green * .52); c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, .86); c *= 1. + clamp(rough, -.6, .9) * .50; bare = 1. - green;
  } else {
    float veg = ss(.12, .6, wet + (big - .5) * .35) * ss(-9., -1., T); green = veg; bare = 1. - veg; dark = .4 * veg; snow = ss(1.5, -1.5, T + 10.5 + (1. - wet) * 4. + s * 9. + (mid - .5) * 5.);
    c = mix(mix(vec3(.84, .72, .52), vec3(.76, .66, .47), big), mix(vec3(.62, .68, .46), vec3(.50, .60, .42), mid), veg); c = mix(c, vec3(.70, .47, .34), red * .35);
  }
  /* 잔 빛깔: 면마다 조금씩, 결마다 조금씩 다르게 */
  float amp = 1. - .55 * snow; float far1 = ss(20., 160., vD); c *= 1. + ((vF - .5) * .20 * face + (gr.b - .5) * mix(.16, .30, far1) + (gf.b - .5) * mix(.12, .26, far1)) * amp; c = mix(c, c * vec3(1.10, 1.01, .86), (big - .35) * .5 * amp); c = mix(c, c * vec3(.90, 1.02, 1.06), ss(.5, .75, gf.b) * .5 * green);
  /* 바위: 가파른 곳은 흙이 벗겨져 회갈색 바위가 드러나고, 지층이 띠를 이룬다 */
  float steep = ss(.17, .27, s0 + (gr.b - .5) * .24 + (mid - .485) * .20 + (gf.g - .35) * .05) * (1. - snow * .6), wood = max(ss(.55, .9, m.g), dark * green * ss(.03, .12, s0 + hollow * .02)) * ss(-6., -2., T);
  float lime = ss(.28, .08, (c.r - c.b) / max(c.g, .05)) * .5 + .5 * ss(.25, .6, wet); lime *= 1. - ss(.3, .7, red); vec3 rk = mix(vec3(.60, .56, .49), vec3(.47, .47, .46), big); rk = mix(rk, c * .92, uHasS > .5 ? .55 : .3); rk = mix(rk, mix(vec3(.90, .89, .86), vec3(.72, .73, .74), ss(.4, .62, gr.b)) * mix(1., .60, ss(.30, .85, crv) * up3), lime * .78); float brk = ss(.47, .60, wm.b), sf = ss(2600., 500., vD) * mix(1., brk * .7, up3); rk *= mix(1., .84 + .27 * ss(.24, .74, rg), max(sf, up3 * .7)); c = mix(c, c * vec3(.80, .93, .72), green * ss(.16, .03, s0) * (1. - snow) * .45);
  /* 원화의 대비: 벼랑은 상앗빛 흰 바위, 윗면은 짙은 청록과 올리브로 눌러 준다. 붉은 땅과 메마른 땅은 제 빛깔을 지킨다 */
  float iv = (1. - ss(.3, .7, red)) * mix(.25, 1., ss(.12, .5, wet)) * (.45 + .55 * ss(.30, .10, (c.r - c.b) / max(c.g, .05))); rk = mix(rk, vec3(.957, .965, .973) * clamp(.40 + .92 * dot(rk, vec3(.3, .55, .15)), .55, 1.06), iv * .84);
  c = mix(c, c * mix(vec3(.46, .64, .62), vec3(.80, .80, .52), ss(.38, .60, mid * .5 + big * .5)), green * (1. - snow) * mix(.30, .82, ss(.004, .07, s0)));
  /* 고장의 빛깔: 밝기는 그대로 두고 색만 고장의 흙, 풀, 바위 쪽으로 당긴다 (region.js) */
  { float l1 = dot(c, vec3(.3, .55, .15)), l2 = dot(rk, vec3(.3, .55, .15)); vec4 t = mix(uSoil, uGrassT, green); c = mix(c, t.rgb * l1 / dot(t.rgb + 1e-4, vec3(.3, .55, .15)), t.a * (1. - snow) * (1. - m.r)); rk = mix(rk, uRockT.rgb * l2 / dot(uRockT.rgb + 1e-4, vec3(.3, .55, .15)), uRockT.a * (1. - snow)); }
  /* 절벽: 틈마다 그늘이 지고, 턱과 등성이 위로는 풀과 덩굴이 덮여 흘러내린다 */
  vec3 cl = vec3(0.); float crk = 0.; if (steep > .01) { cl = vec3(ss(.22, .80, crv) * .9, gh * 1.6, ms); float ny = mix(n0.y, fn.y, face * .25), gv = max(green, ss(.3, .7, wet) * .75) * ss(-5., 2., T) * (1. - snow); /* 경계는 붓끝이 스치고 지나간 자국으로 갈린다 */ float veg = ss(-.03, .05, ny - .74 + (gf.b - .485) * .55 + (cl.z - .485) * 1.15 + (rg - .485) * .55 + (gr.r - .28) * .10 + (gf.g - .35) * .09 + hollow * .07) * gv; crk = cl.x * (1. - veg); rk *= mix(1., mix(.40, .60, iv), crk) * (.42 + .68 * pk.a); rk = mix(rk, vec3(.42, .50, .26) * (.75 + .5 * gf.b), ss(.02, .35, veg) * ss(.95, .45, veg) * .75); steep *= 1. - veg * .93; c = mix(c, c * vec3(.70, .84, .56), veg * ss(.10, .25, s0) * gv); }
  /* 바위 노출: 풀밭 사이로 드러난 너럭바위 */
  float pl = texture2D(uInk, g / 61.).b * .7 + nea * .3, crop_ = ss(.588, .604, pl + (gf.b - .485) * .10) * ss(700., 300., vD) * (1. - ss(.3, .4, m.b)) * (1. - ss(.1, .3, m.r)) * ss(.025, .11, s0) * (1. - snow); steep = max(steep, crop_ * .85);
  c = mix(c, rk, steep * mix(.97, .86, wood)); if (crop_ > .01) { float k1 = texture2D(uInk, g / 5.3).b; c = mix(c, c * mix(vec3(.60, .64, .56), vec3(.92, .92, .90), ss(.36, .60, k1)), crop_ * ss(400., 120., vD)); } n = emboss(n, vP, cl.y * steep, .46 * ss(16000., 2500., vD));
  if (uHasS < .5 || red > .5) { float band = fract(vH / 23. + big * 1.3 + (ms - .485) * 1.2); vec3 rd = mix(vec3(.72, .37, .25), mix(vec3(.90, .70, .45), vec3(.80, .50, .33), step(.62, band)), step(.3, band)); c = mix(c, rd, ss(.45, .85, red) * ss(.03, .2, s0) * bare * .5); }
  /* 숲: 우듬지가 하나하나 태점으로 */
  float dp = clamp(vD * .22, 14., 8192.), dl = exp2(floor(log2(dp))), dab = steep > .97 ? .45 : mix(texture2D(uInk, R17 * wg / dl).g, texture2D(uInk, R17 * wg / (dl * 2.)).g, fract(log2(dp))); float wf = wood * (1. - steep * .6) * (1. - snow);
  c = mix(c, c * mix(vec3(.60, .66, .66), vec3(1.16, 1.18, 1.04), dab), wf * ss(20., 160., vD + 40.) * .9);
  vec3 cs = c; /* 잔 얼룩을 얹기 전의 땅 빛깔: 풀뿌리와 풀밭 바닥이 함께 쓴다 */
  /* 풀과 자갈: 발밑의 결 */
  if (vD < 260. && steep < .97) { float nr = ss(260., 40., vD) * (1. - steep * .92); float tuft = texture2D(uInk, g / 9.).g * .6 + texture2D(uInk, (R89 * g) / 3.1).g * .5, peb = texture2D(uInk, g / 5.).b * texture2D(uInk, g / 1.3 + .4).b; c = mix(c, c * mix(vec3(.72, .80, .66), vec3(1.14, 1.12, .92), tuft), green * nr * .75 * (1. - steep)); c = mix(c, c * (.70 + .95 * ss(.12, .42, peb)), bare * nr * .35 * (1. - snow)); float sk = texture2D(uInk, g / 4.2).r * ss(.35, .6, texture2D(uInk, g / 11.).b), dt = texture2D(uInk, (R89 * g) / 1.9).g; c = mix(c, c * .62, sk * nr * .7); c *= 1. + (dt - .45) * .30 * ss(60., 8., vD) * (1. - snow) * (1. - steep); c = mix(c, c * mix(vec3(.86, .80, .70), vec3(1.05), ss(.35, .6, nea)), nr * .7 * (1. - snow)); }
  /* 논밭: 실제 밭의 모양은 사진에 있고, 여기서는 가까운 이랑과 비탈밭의 둑을 더한다 */
  float farm = ss(.3, .4, m.b) * (1. - ss(.5, .6, m.b));
  if (farm > .01) for (int i = 0; i < 4; i++) { float q = texture2D(uMask, vM + vec2(i < 2 ? -.004 : .004, i == 0 || i == 2 ? -.004 : .004)).b; farm *= ss(.3, .4, q) * (1. - ss(.5, .6, q)); } /* 길의 가장자리를 논밭으로 잘못 칠하지 않도록 */
  farm = max(farm, uHasS * ss(.012, .004, s0) * ss(.2, .5, green + dark * .3) * ss(.25, .5, wet) * ss(.5, 3., T) * .8) * (1. - wood) * (1. - snow);
  float open = (1. - wood) * (1. - steep) * (1. - snow) * (1. - m.r); float pe = 99., pt = 0.; vec2 gw2 = g; if (farm > .01) gw2 = plot(g, pe, pt);
  /* 풀잎이 닿지 않는 들판: 위성사진은 한 점이 9m라 늘리면 뭉개진다. 풀밭(turf)과 같은 군락의 빛깔, 언덕만 한 얼룩, 덤불만 한 얼룩을 겹쳐 빈 바닥이 한 빛깔로 눕지 않게 한다 */
  float mz = open * ss(45., 200., vD) * ss(9000., 3000., vD); if (mz > .01) { float m1 = texture2D(uInk, R17 * wg / 330. + .21).b - .485, m2 = texture2D(uInk, R89 * wg / 90. + .43).b - .485, m3 = texture2D(uInk, R43 * wg / 26. + .7).b - .485; vec2 tf = turf(g, wg); float lg = dot(c, vec3(.3, .55, .15));
    c = mix(c, lg * mix(vec3(.74, 1.12, .74), vec3(1.22, 1.06, .58), clamp(tf.y * .6 + .1 + m1, 0., 1.)), .26 * mz * green); c *= 1. + mz * (m1 * .75 + m2 * .55 + m3 * .60 * ss(2600., 700., vD) - (tf.x - .5) * .10 * green); c *= 1. - mz * green * (1. - farm) * .16 * ss(.42, .68, dab); }
  if (farm > .01) { /* 밭마다 결의 쪽이 다르고, 한 밭은 여러 뙈기로 나뉘어 익은 빛이 다르다 */
    vec2 bq = gw2 / vec2(96., 64.), bi = floor(bq), bf = fract(bq); float bh = fract(sin(dot(bi, vec2(12.9, 78.2))) * 437.), sn = floor(3. + bh * 3.), sq = (bh > .5 ? bf.x : bf.y) * sn, sh2 = fract(sin(dot(bi * 7. + floor(sq), vec2(39.3, 11.7))) * 937.), gap = ss(.86, .97, abs(fract(sq) - .5) * 2.), fz = farm * ss(3200., 1100., vD);
    c *= mix(vec3(1.), mix(mix(vec3(.78, .90, .78), vec3(1.08, 1.10, .90), sh2), vec3(1.16, 1.04, .78), step(.82, sh2)), fz * .9); c = mix(c, c * vec3(.62, .68, .56), gap * fz * ss(1500., 500., vD) * .7); }
  if (farm > .01) { vec2 id = floor(gw2 / vec2(96., 64.)); float rn = fract(sin(dot(id, vec2(12.9, 78.2))) * 437.), a = step(.5, rn) * 1.5708 + pt; float rw = sin((g.x * cos(a) + g.y * sin(a)) * 4.6 + mid * 6.); vec2 f = abs(fract(gw2 / vec2(96., 64.)) - .5) * 2.; float edge = ss(.965, .99, max(f.x, f.y)) * ss(500., 60., vD); c = mix(c, c * (1. + (rn - .5) * .16 * ss(900., 200., vD)) * (1. + rw * .16 * ss(80., 15., vD)), farm); c = mix(c, vec3(.40, .42, .30), edge * farm * .5); float l = abs(fract(vH / 2.4) - .5) * 2.; c = mix(c, vec3(.33, .36, .26), farm * ss(.01, .05, s0) * ss(.78, .96, l) * ss(1200., 200., vD) * .5); }
  /* 들의 뼈대: 마당과 마당 사이로 굽은 농로가 나고, 한쪽에 덤불 두둑이 끊어졌다 이어진다 */
  if (farm > .01 && vD < 5200. && pe < 11. + vD * .0011) { float pw = vD * .0011, q = pe + (nea - .485) * 2.2, ln2 = farm * ss(2.6 + pw, 1.3, q) * ss(5200., 1500., vD), hb = farm * ss(2.4, 3.4, q) * ss(8. + pw, 5., q) * ss(.47, .53, texture2D(uInk, R43 * wg / 210.).b) * ss(4200., 1200., vD); c = mix(c, c * vec3(.52, .62, .50), hb * .8); c = mix(c, vec3(.66, .57, .42), ln2 * .62); }
  /* 먼 나무: 심어 둔 나무(life.js)가 물러나는 거리에서 우듬지와 그림자를 땅에 그려 이어받는다. 한 칸에 한 그루, 무리 지어 선다 */
  float td = ss(uTR.x, uTR.y, length(vP.xz - uHero.xz)) * (1. - uBake) * (1. - steep) * (1. - snow) * (1. - m.r) * ss(3800., 1800., vD) * ss(.34, .22, s0) * max(wood, ss(-1., 3., T) * ss(.12, .5, wet)); if (td > .01) { vec2 q = R43 * g / 15.; q.x += fract(sin(floor(q.y) * 12.99) * 437.5); vec2 ci = floor(q), cf = fract(q); vec3 hh = fract(sin(vec3(dot(ci, vec2(127.1, 311.7)), dot(ci, vec2(269.5, 183.3)), dot(ci, vec2(419.2, 371.9)))) * 43758.5453); float cl2 = ss(.45, .55, texture2D(uInk, (ci * 15.) / 230. + .17).b), on = step(hh.z, mix(mix(.04, mix(.70, .30, farm), cl2), mix(.55, .85, cl2), wood) * mix(.3, 1., max(green, wood))) * step(m.b, .62); if (on > .5) { float r = .13 + .14 * hh.x * hh.y + .06 * hh.x; vec2 o = cf - (.36 + .28 * hh.xy), sd = -(R43 * normalize(uSun.xz + 1e-4)) * r * .75; float px = vD * .0016 / 15., can = ss(r + px, r - px, length(o) + (gf.b - .485) * .10), shd = ss(r * 1.15 + px, r * .8 - px, length(o - sd)); c = mix(c, c * .52, shd * td * (1. - can)); c = mix(c, mix(vec3(.20, .33, .22), vec3(.38, .47, .25), hh.y) * (.72 + .55 * ss(r, -r, dot(o, normalize(-uSun.xz + 1e-4)))), can * td * .92); } }
  /* 먼 마을: 집을 세우지 않는 거리에서는 위성사진의 거친 맨땅에 지붕과 그림자를 줄지어 그려 이어받는다 */
  if (uHasS > .5 && farm < .9 && bare > .3 && vD < 6500. && s0 < .05 && m.r < .3 && m.b < .75) {
    /* 집을 다 세운 칸에는 그리지 않는다 */ vec2 lq = (vP.xz - uLvB.xy) / max(uLvB.z, 1.) / 16.; float fa = ss(6500., 3600., vD) * (uLvB.z > 0. && lq.x > 0. && lq.x < 1. && lq.y > 0. && lq.y < 1. ? 1. - step(.5, textureLod(uLv, lq, 0.).r) : 1.); if (fa > .01 && uBake < .5) { vec3 v0 = textureLod(uSat, vS, 3.).rgb, v1 = textureLod(uSat, vS, 7.).rgb; /* 모래벌과 돌산은 넓게 보아 -0.17 아래, 마을이 있는 들은 -0.08 위다 */ float l0 = dot(v0, vec3(.3, .59, .11)); fa *= ss(.14, .06, (v0.g - max(v0.r, v0.b * .92)) / max(l0, .05)) * ss(-.15, -.09, (v1.g - max(v1.r, v1.b * .92)) / max(dot(v1, vec3(.3, .59, .11)), .05)); /* 푸른 밭과 모래벌은 여기서 끝낸다 */ if (fa > .02) { vec4 w = vec4(dot(textureLod(uSat, vS + vec2(.011, .004), 0.).rgb, vec3(.3, .59, .11)), dot(textureLod(uSat, vS - vec2(.005, .013), 0.).rgb, vec3(.3, .59, .11)), dot(textureLod(uSat, vS + vec2(-.012, .007), 0.).rgb, vec3(.3, .59, .11)), dot(textureLod(uSat, vS, 0.).rgb, vec3(.3, .59, .11))); float va = dot(abs(w - l0), vec4(.25)) / max(l0, .05); /* 큰 지붕처럼 매끈한 자리는 백 미터쯤 둘레의 거칠기를 따른다 */ if (va < .15) { w = vec4(dot(textureLod(uSat, vS + vec2(.055, .02), 1.).rgb, vec3(.3, .59, .11)), dot(textureLod(uSat, vS - vec2(.025, .06), 1.).rgb, vec3(.3, .59, .11)), dot(textureLod(uSat, vS + vec2(-.06, .03), 1.).rgb, vec3(.3, .59, .11)), dot(textureLod(uSat, vS + vec2(.02, .065), 1.).rgb, vec3(.3, .59, .11))); va = max(va, dot(abs(w - l0), vec4(.25)) / max(l0, .05) * .85); }
      float vil = fa * ss(.10, .15, va);
      if (vil > .02) { vec2 q = R17 * (g + (wg - g) * .12) / vec2(20., 18.5); float rw = floor(q.y); q.x += fract(sin(rw * 31.7) * 437.5); vec2 ci = floor(q), h = fract(sin(vec2(dot(ci, vec2(127.1, 311.7)), dot(ci, vec2(269.5, 183.3)))) * 43758.5453), f = (fract(q) - .5 - (h - .5) * vec2(.2, .12)) * vec2(20., 18.5), hs = vec2(5.2 + h.x * 2.4, 3.3 + h.y * 1.1); float px = vD * .0013, on = vil * step(h.y, .80); vec2 e = abs(f) - hs, sd2 = -(R17 * normalize(uSun.xz + 1e-4)) * 3.2, es = abs(f - sd2) - hs; float rf = ss(px, -px, max(e.x, e.y)), sh3 = ss(px, -px, max(es.x, es.y)); vec3 rc3 = mix(vec3(.36, .38, .38), vec3(.60, .52, .36), step(.72, h.x)) * (f.y * uSun.z > 0. ? 1.12 : .82); c = mix(c, c * .55, sh3 * on * .8); c = mix(c, rc3, rf * on * .92); } } } }
  /* 계단논 고장: 같은 높이를 따라 논둑의 먹선과 물 댄 논을 층층이 */
  float tr = uTer.z > 0. ? ss(uTer.z, uTer.z * .75, length(vP.xz - uTer.xy)) * ss(.02, .06, s0) * (1. - ss(.42, .6, s0)) * ss(.38, .5, big * .5 + mid * .3 + .22) * (1. - m.r) : 0.;
  if (tr > .01) { float st = mix(9., 3., ss(900., 250., vD)), y = vH / st + (mid - .5) * .8, id = floor(y), l = fract(y), wtr = step(.35, fract(sin(id * 12.99 + floor(big * 9.)) * 437.5)); vec3 pd = mix(vec3(.58, .72, .42), vec3(.80, .88, .86), wtr * (.6 + .4 * ss(.9, .2, l))); c = mix(c, pd, tr * .9); c = mix(c, vec3(.24, .32, .22), tr * ss(.72, .95, l) * .8 * ss(5000., 900., vD)); }
  /* 마른 계단밭: 완만한 비탈의 군데군데에만. 층마다 흙빛이 다르고 돌로 쌓은 둑이 그늘진다 */
  float dt2 = uLandK.y > .01 ? uLandK.y * ss(.007, .016, s0) * (1. - ss(.13, .20, s0)) * ss(.462, .482, texture2D(uInk, g / 1500. + .3).b * .75 + mid * .25) * (1. - wood * .8) * (1. - m.r) * (1. - steep) * ss(4200., 1500., vD) : 0.;
  if (dt2 > .01) { float y = vH / 3.2 + (mid - .5) * .6, id = floor(y), l = fract(y), r = fract(sin(id * 12.99 + floor(big * 11.)) * 437.5), w = clamp(fwidth(y) * 1.2, .02, .5), bk = ss(.80 - w, .84 + w, l); vec3 pd = mix(vec3(.66, .55, .36), mix(vec3(.60, .60, .32), vec3(.74, .66, .40), step(.6, r)), step(.3, r)) * (.92 + .16 * nea); c = mix(c, pd, dt2 * .68); c = mix(c, vec3(.42, .37, .30) * (.8 + .5 * texture2D(uInk, g / 2.7).b), bk * dt2 * .92 * (1. - w)); }
  /* 흙길과 자갈: 넓은 잡음의 등고선을 따라 구불구불 이어지는 오솔길, 그리고 soil.js가 그려 둔 집 앞 길과 밑동 둘레의 맨흙 */
  float ph = 0., dirt = 0., gao = 0.; if (uGdB.w > 0.) { vec2 q = vec2(vP.x - uGdB.x, uGdB.y - vP.z) / uGdB.z + .5; float e = max(abs(q.x - .5), abs(q.y - .5)); if (e < .5) { vec4 t = texture2D(uGd, q) * ss(.5, .43, e); ph = t.r; dirt = t.g * .85; gao = max(t.b * .80, t.a * .42); } }
  if (vD < 620. && m.b < .72 && s0 < .24) { vec2 w = g + (vec2(texture2D(uInk, g / 71.).b, texture2D(uInk, (R89 * g) / 71. + .37).b) - .485) * 26.; const float E = 3.; float a0 = texture2D(uInk, w / 830.).b, ax = texture2D(uInk, (w + vec2(E, 0.)) / 830.).b - a0, az = texture2D(uInk, (w + vec2(0., E)) / 830.).b - a0, dl2 = abs(a0 - .485) / max(length(vec2(ax, az)) / E, 4e-4);
    ph = max(ph, ss(1.55, .55, dl2 + (nea - .485) * 2.6) * ss(.40, .47, texture2D(uInk, g / 1900. + .2).b) * ss(620., 380., vD) * (1. - ss(.10, .24, s0)) * (1. - ss(.2, .35, m.b)) * (1. - ss(.08, .3, m.r)) * (1. - farm)); }
  { float fl = (1. - ss(.16, .34, s0)); ph *= (1. - snow) * fl; dirt *= (1. - snow * .7) * fl; } float grv = 0.; if (ph + dirt > .01) { float n1 = texture2D(uInk, g / 2.3).b, st1 = texture2D(uInk, g / 1.7).g, st2 = texture2D(uInk, (R89 * g) / .83 + .4).g; vec3 so = mix(vec3(.62, .52, .39), vec3(.47, .38, .29), ss(.35, .62, n1 * .6 + nea * .4)); so = mix(so, c * vec3(1.20, 1.0, .78), .30); so = mix(so, vec3(.70, .47, .34), red * .4);
    /* 자갈이 모인 데는 자갈빛으로, 길 한가운데는 밟혀 환하게 */
    float ga = max(ss(.47, .56, texture2D(uInk, g / 27. + .6).b), ss(.05, .25, ph) * ss(.75, .45, ph) * .8); grv = ss(.50, .74, max(st1, st2 * .9)) * mix(.30, 1., ga) * ss(70., 14., vD); so = mix(so, mix(vec3(.62, .61, .57), vec3(.80, .78, .72), st2), grv * .8); so *= 1. - .32 * ss(.30, .48, max(st1, st2)) * (1. - ss(.50, .62, max(st1, st2))) * ss(50., 10., vD) * (.4 + .6 * ga);
    c = mix(c, so * mix(1., 1.10, ph), max(ph * .92, 0.)); c = mix(c, so * vec3(.74, .70, .66), dirt * (1. - ph) * .85); /* 맨흙과 풀의 사이에는 이끼가 얼룩진다 */ float mo = ss(.10, .30, dirt + ph) * ss(.72, .42, dirt + ph) * ss(.47, .54, texture2D(uInk, g / 2.1 + .3).b) * ss(.08, .3, green) * ss(60., 20., vD); c = mix(c, vec3(.25, .32, .15) * (.8 + .5 * nea), mo * .62); }
  c = mix(c, mix(vec3(.97, .965, .95), vec3(.80, .86, .92), ss(.4, .7, gr.b) * .35), snow * (1. - steep * .5));
  /* 풀밭(meadow.js)에 넘길 그림: 볕을 받기 전의 땅 빛깔과 풀이 자라는 몫. 논밭은 1을 넘는다 */
  float gw = 0.; if (vD < 80.) { gw = max(green, ss(.18, .42, wet) * .85) * (1. - ss(.10, .45, steep)) * (1. - ss(.15, .5, snow)) * ss(.42, .16, m.r) * ss(.92, .74, m.b) * (1. - ss(.08, .62, ph)) * (1. - .9 * dirt);
    /* 풀이 덮는 바닥은 얼룩을 지우고 풀뿌리 빛(어두운 올리브와 황토)으로 가라앉힌다. 우거진 데일수록 짙다 */
    vec2 tf = turf(g, wg); float gl = dot(cs, vec3(.3, .55, .15)); vec3 rt = mix(cs, gl * mix(vec3(.86, 1.12, .62), vec3(1.10, 1.03, .62), tf.y), .55) * mix(.86, .66, tf.x); float bl = texture2D(uInk, g / 1.6).g * .55 + texture2D(uInk, (R89 * g) / .9 + .27).g * .45; rt *= mix(1., mix(.82, 1.10, ss(.22, .72, bl)), ss(34., 6., vD) * mix(1., .55, tf.x)); c = mix(c, rt * (.94 + .12 * nea), ss(.10, .55, gw) * ss(66., 26., vD) * mix(.90, .55, farm)); }
  if (uBake > .5) { gl_FragColor = vec4(c * (1. - gao * .7), gw + step(.5, gw) * ss(.35, .6, farm)); return; }
  /* 붓질: 화면에서 늘 비슷한 크기로 보이게 거리마다 결의 크기를 바꾼다 */
  float rock = ss(.05, .36, s0) * (1. - snow * .5) * (1. - wf * .45), ln = ss(.16, .75, crv) * up3 + (1. - pk.a) * .55 * up3;
  float sd = shade(vP, n0), raw = dot(n, uSun), lit = clamp(raw * .80 + .30, 0., 1.); lit = mix(lit, ss(.22, .62, lit), .5);
  /* 바위는 도끼로 쪼갠 면처럼: 큰 무늬로 빛의 경계를 흔들고 세 단으로 끊는다 */
  float fc = steep * iv * (1. - snow * .6) * .62; if (fc > .02) { float l0 = clamp(dot(n0, uSun) * .80 + .30, 0., 1.), q = clamp(l0 + (wm.b - .485) * 1.5 + (gr.b - .485) * .5, 0., 1.) * 3., qi = floor(q); lit = mix(lit, min(1., (qi + ss(.36, .64, q - qi)) / 3.), fc); }
  lit *= mix(.32, 1., sd);
  /* 멀수록 잔결 대신 골과 등성이의 큰 음영이 산의 생김새를 말해 준다 */
  float fr = ss(500., 4000., vD), ao = clamp(1. + (hollow * .55 + ridge * .28) * (1. + .7 * fr), .42, 1.26);
  c = mix(c, vec3(.13, .14, .16), ln * rock * (.62 - lit * .34) * (1. - .55 * steep * iv)); c = mix(c * mix(vec3(.43, .47, .66), mix(vec3(.68, .68, .79), vec3(.54, .56, .70), fr), steep * iv), c * vec3(1.10, 1.06, .98), lit) * ao; c = mix(c, vec3(.96, .90, .76), ss(.25, .8, ridge) * lit * .16 * ss(400., 3000., vD));
  /* 길: 큰길은 다져진 밝은 흙, 농로와 오솔길은 둘레 땅빛에 물든 흙길이다. 가장자리는 풀에 먹히고, 멀어지면 가는 길부터 땅에 스며 흰 실처럼 남지 않는다 */
  float wide = ss(.90, .98, m.b), wn = (nea - .485) * .5 + (mid - .485) * .5, rd2 = ss(.54, .70, m.b + wn * .18 * (1. - wide)) * ss(.44, .30, s0); vec3 rs = mix(vec3(.56, .47, .35), vec3(.70, .60, .45), nea), rw2 = mix(vec3(.70, .63, .50), vec3(.82, .75, .61), nea); vec3 rc = mix(mix(c, rs * mix(.50, 1.12, lit), .80), rw2 * mix(.52, 1., lit), wide);
  c = mix(c, rc, rd2 * mix(mix(.80, .58, ss(150., 900., vD)) * ss(3400., 1100., vD) * (1. - .45 * ss(.50, .60, mid) * ss(120., 400., vD)), mix(.85, .50, ss(300., 2000., vD)) * ss(6000., 2000., vD), wide)); if (rd2 > .01 && vD < 60.) { float a = texture2D(uInk, g / 1.7).g, b = texture2D(uInk, g / 2.3).b; c *= 1. + rd2 * ss(60., 12., vD) * ((ss(.50, .72, a) - .35) * .22 + (b - .485) * .9); }
  /* 성읍의 큰길: 흙에 반쯤 묻힌 얇은 석판. 남북으로 반듯한 줄 */
  float sb = uLandK.x * wide * rd2 * ss(110., 45., vD); if (sb > .01) { vec2 q = g / vec2(1.5, .95); float r0 = floor(q.y); q.x += fract(sin(r0 * 91.7) * 43.7); vec2 f = abs(fract(q) - .5) * 2.; float id = fract(sin(dot(vec2(floor(q.x), r0), vec2(12.9, 78.2))) * 437.5), jo = max(f.x + .02, f.y - .03), pv = ss(.42, .56, texture2D(uInk, g / 19.).b + (id - .5) * .22) * sb; c = mix(c, vec3(.63, .63, .60) * (.86 + .24 * id) * mix(.6, 1., lit), pv * .8 * ss(.97, .90, jo)); c *= 1. - pv * .38 * ss(.90, .96, jo) * ss(.03, .0, max(f.x, f.y) - 1.); }
  /* 물가: 젖은 모래와 돌은 한 뼘 짙다. 넓은 물이 벼랑에 걸리면(지도와 고도 자료가 어긋난 자리) 물 대신 바위를 드러낸다 */
  float bk = mix(.08, .02, near), wob = (nea - .5) * .12 * near, w = ss(.5 - bk, .5 + bk, m.r + wob) * (1. - rd2) * mix(1., ss(.20, .09, s0), ss(2., 6., dw)); dw += wob * 5.;
  c *= 1. - .34 * ss(-2.2, -.1, dw) * (1. - w) * (1. - rd2) * ss(.02, .2, m.r + ss(-3., 0., dw)) * near;
  c = mix(c, c * vec3(.46, .45, .52), gao);
  c *= uAmb + uSunC * (.35 + .65 * lit);
  float sh = ss(.7, .1, length(vP.xz - uHero.xz)) * ss(9., 0., abs(vP.y - uHero.y)) * .45; c *= 1. - sh;
  if (w > .01) { c = mix(c, dull(water(c, g, vP, vD, max(dw, ss(.5, 1., m.r) * 1.2), sd, siltAt(), ss(-6., -14., T))), w); }
  gl_FragColor = vec4(mist(c, vP, vD), mix(1., .25, max(w, ss(6000., 30000., vD) * .5)));
}`;
const DV = `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, DF = `void main() { gl_FragColor = vec4(1.); }`;
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
const _v = new THREE.Vector3(), geoIx = new Map();
function index(n) { let a = geoIx.get(n); if (a) return a; const w = n + 1, ix = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * w + i; ix.push(p, p + w + 1, p + 1, p, p + w, p + w + 1); }
  const b = w * w, side = (f, base, flip) => { for (let i = 0; i < n; i++) { const p = f(i), q = f(i + 1), r = base + i, s = base + i + 1; flip ? ix.push(p, q, r, q, s, r) : ix.push(p, r, q, q, r, s); } };
  side((i) => i, b, true); side((i) => n * w + i, b + w, false); side((i) => i * w, b + 2 * w, false); side((i) => i * w + n, b + 3 * w, true); a = new THREE.BufferAttribute(new Uint16Array(ix), 1); geoIx.set(n, a); return a; }
const vz = (z) => (z >= 14 ? 14 : z >= 12 ? 12 : z >= 10 ? 10 : 8);

export class Terrain {
  constructor(scene, q) { this.g = new THREE.Group(); scene.add(this.g); this.n = q === 'low' ? 32 : SEG; this.K = q === 'high' ? 2 : q === 'low' ? 1.1 : 1.6; this.stamp = 0; this.dm = new THREE.ShaderMaterial({ vertexShader: DV, fragmentShader: DF, side: THREE.DoubleSide }); this.far = q === 'low' ? 60000 : 110000; this.m = new Map(); this.t = 0; this.todo = []; this.out = new Map(); this.got = []; this.spare = []; this.cap = GZ; this.ep = 0; this.nt = 0; this.want = 0; }
  key(z, x, y) { return (x * 262144 + y) * 32 + z; }
  /* 다 된 꼭짓점을 화면에 올린다. 거둔 조각의 도형과 재질을 돌려써서 새로 만들지 않는다 */
  attach(z, x, y, r) {
    const n = this.n, mz = vz(z), d = z - mz, k = 1 / 2 ** d; let me = this.spare.pop();
    if (me) { const A = me.geometry.attributes; for (const [q, a] of [[A.position, r.P], [A.aN, r.Nn], [A.aB, r.B]]) { q.array = a; q.needsUpdate = true; } const u = me.material.uniforms; u.uMask.value = u.uSat.value = u.uNm.value = blank; u.uHas.value = u.uHasS.value = u.uHasN.value = 0; }
    else { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(r.P, 3)); G.setAttribute('aN', new THREE.BufferAttribute(r.Nn, 3)); G.setAttribute('aB', new THREE.BufferAttribute(r.B, 3)); G.setIndex(index(n)); G.boundingSphere = new THREE.Sphere();
      me = new THREE.Mesh(G, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: shared({ uMask: { value: blank }, uHas: { value: 0 }, uM: { value: new THREE.Vector4() }, uSat: { value: blank }, uHasS: { value: 0 }, uSt: { value: new THREE.Vector4() }, uNm: { value: blank }, uHasN: { value: 0 }, uNt: { value: new THREE.Vector4() }, uTop: U.uTop, uCa: U.uCa, uCb: U.uCb, uCm: U.uCm, uRim: U.uRim, uWN: U.uWN, uLv: U.uLv, uLvB: U.uLvB, uSoil: U.uSoil, uGrassT: U.uGrassT, uRockT: U.uRockT, uLandK: U.uLandK, ...WATER }) })); me.frustumCulled = false; this.g.add(me); }
    me.visible = false; me.material.uniforms.uM.value.set((x % 2 ** d) * k, (y % 2 ** d) * k, k, 0); me.geometry.boundingSphere.set(_v.set(.5, (r.lo + r.hi) / 2, .5), 1);
    const c = { me, z, x, y, lo: r.lo - r.sk, hi: r.hi, mv: [mz, x >> d, y >> d], tex: false, seen: this.t }; this.place(c); this.m.set(this.key(z, x, y), c); return c;
  }
  /* 거두기: 몇 개는 남겨 다음 조각이 쓴다 */
  free(k, c) { this.m.delete(k); c.me.visible = false; if (this.spare.length < 48) this.spare.push(c.me); else { this.g.remove(c.me); c.me.geometry.dispose(); c.me.material.dispose(); } }
  place(c) { const s = 1 / 2 ** c.z, [x, z] = toXZ(c.x * s, c.y * s), l = O.S * s; c.me.position.set(x, 0, z); c.me.scale.set(l, 1, l); c.bx = x; c.bz = z; c.l = l; }
  rebase() { for (const c of this.m.values()) if (c?.me) this.place(c); }
  /* 그림을 새로 올리는 일은 한 장면에 몇 장만(nt). 다 붙었으면 true */
  mask(c) {
    const u = c.me.material.uniforms, may = (t, k) => t[k] || this.nt-- > 0;
    if (c.st?.gone) { c.st = null; c.sat = false; u.uSat.value = blank; u.uHasS.value = 0; }
    if (!c.sat) { const q = satFor(c.z, c.x, c.y); if (q && may(q.t, 'tex')) { u.uSat.value = satTex(q.t); u.uHasS.value = 1; u.uSt.value.set(...q.o, 0); c.sat = q.last; c.st = q.t; } } else touch(c.st);
    if (!c.nm && c.z < 15) { const z = Math.min(FZ, c.z - 1), d = c.z - z, t = tile(z, c.x >> d, c.y >> d, z - 1.2); if (t?.nm && may(t, 'nt')) { if (!t.nt) { t.nt = new THREE.DataTexture(t.nm, 256, 256, THREE.RGBAFormat); t.nt.minFilter = THREE.LinearMipmapLinearFilter; t.nt.magFilter = THREE.LinearFilter; t.nt.generateMipmaps = true; t.nt.anisotropy = AN.map; t.nt.needsUpdate = true; } const k = 1 / 2 ** d; u.uNm.value = t.nt; u.uNt.value.set((c.x % 2 ** d) * k, (c.y % 2 ** d) * k, k, 0); u.uHasN.value = 1; c.nm = [z, c.x >> d, c.y >> d]; } } else if (c.nm) tile(...c.nm);
    const t = vtile(...c.mv, O.S); if (!c.tex && t && may(t, 'tex')) { if (!t.tex) { t.tex = new THREE.DataTexture(t.d, t.n, t.n, THREE.RGBAFormat); t.tex.minFilter = THREE.LinearMipmapLinearFilter; t.tex.magFilter = THREE.LinearFilter; t.tex.generateMipmaps = true; t.tex.needsUpdate = true; t.tex.anisotropy = AN.map; } u.uMask.value = t.tex; u.uHas.value = 1; c.tex = true; }
    return !!(c.tex && c.sat && (c.nm || c.z > 14)); }
  /* 조각까지의 거리. 높이 날수록 발밑도 멀다 */
  span(P, z, x, y) { const s = 1 / 2 ** z, l = O.S * s, a = (x * s - O.u) * O.S, b = (y * s - O.v) * O.S, dx = a > P.x ? a - P.x : P.x - a - l > 0 ? P.x - a - l : 0, dz = b > P.z ? b - P.z : P.z - b - l > 0 ? P.z - b - l : 0, c = this.m.get(this.key(z, x, y)), dy = c && P.y > c.hi ? P.y - c.hi : 0; return Math.sqrt(dx * dx + dz * dz + dy * dy); }
  update(p, budget = 5, F = null) { this.plan(p, F); this.work(budget, 1e3); }
  /* 볼 조각을 고른다. 네 아이가 모두 준비돼야 나뉜다. 날고 있으면 곧 닿을 자리(F.look)의 조각도 함께 불러 둔다 */
  plan(p, F = null) {
    this.t++; const want = new Map(), show = new Set(), cap = this.cap = F ? F.cap : GZ, head = F?.head, K = this.K;
    const visit = (P, z, x, y, on) => {
      const c = this.m.get(this.key(z, x, y)), d = this.span(P, z, x, y), l = O.S / 2 ** z; if (!c) return ask(P, z, x, y, d); c.seen = this.t; if (c.st) touch(c.st); /* 나뉘어 숨은 넓은 조각의 사진도 지킨다. 다시 보일 때 비지 않게 */
      if (z < cap && d < l * K) { let all = true; for (let i = 0; i < 4; i++) { const X = x * 2 + (i & 1), Y = y * 2 + (i >> 1), q = this.m.get(this.key(z + 1, X, Y)); if (q) q.seen = this.t; else { ask(P, z + 1, X, Y, this.span(P, z + 1, X, Y)); all = false; } } if (all) { for (let i = 0; i < 4; i++) visit(P, z + 1, x * 2 + (i & 1), y * 2 + (i >> 1), on); return; } }
      if (on) { c.d = d; show.add(c); } };
    /* 급한 차례: 넓은 바탕(z<11)이 먼저, 그다음 가까운 것. 등 뒤로 지나간 조각은 뒤로 미룬다 */
    const ask = (P, z, x, y, d) => { const k = this.key(z, x, y); let s = d - z * 1e-3 + (z < 11 ? -1e5 + z * 1e3 : 0); if (head && z >= 11) { const e = 1 / 2 ** z, a = ((x + .5) * e - O.u) * O.S - p.x, b = ((y + .5) * e - O.v) * O.S - p.z; if (a * head[0] + b * head[1] < -O.S * e * .5) s = s * 3 + 400; } const o = want.get(k); if (!o || s < o[0]) want.set(k, [s, z, x, y, k]); };
    const roots = (P, far, on) => { const r = 8, l = O.S / 2 ** r, X = O.u * 2 ** r + P.x / l, Y = O.v * 2 ** r + P.z / l, m = Math.ceil(far / l); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const x = Math.floor(X) + i, y = Math.floor(Y) + j; if (this.span(P, r, x, y) < far) visit(P, r, x, y, on); } };
    roots(p, this.far, true); if (F && F.fast > .05) roots(F.look, 6000, false);
    this.todo = [...want.values()].sort((a, b) => a[0] - b[0]); this.want = this.todo.length;
    this.nt = F?.on ? 0 : 1e3; this.bare = []; for (const [k, c] of this.m) { c.me.visible = show.has(c); if (c.me.visible) { if (!this.mask(c)) this.bare.push(c); } else if (c.seen < this.t - 40) this.free(k, c); } this.bare.sort((a, b) => a.d - b.d);
    if (!this.shown || this.shown.size !== show.size || [...show].some((c) => !this.shown.has(c))) this.stamp++; this.shown = show; if (this.t % 20 === 0) { sweep(); vsweep(); ssweep(); }
  }
  /* 한 장면의 몫: 다 된 조각을 max 개까지 올리고, 다음 조각을 일꾼에게 맡긴다 */
  work(ms, max = 2) {
    const t0 = performance.now(), late = () => performance.now() - t0 > ms; let n = 0;
    if (this.got.length > 1) this.got.sort((a, b) => a[0] - b[0]); while (this.got.length && n < max && !(n && late())) { const [, z, x, y, k, r] = this.got.shift(); this.out.delete(k); if (!this.m.has(k)) { this.attach(z, x, y, r); n++; } }
    if (this.bare?.length && max < 1e3) { this.nt = max; const L = this.bare; this.bare = L.filter((c) => this.nt > 0 && c.me.visible ? !this.mask(c) : c.me.visible); }
    let miss = 0; for (const q of this.todo) { const [s, z, x, y, k] = q; if (this.m.has(k) || this.out.has(k) || q.no) continue;
      if (crew.on) { if (this.out.size >= 8) break; if (!known(z, x, y)) { q.no = true; if (++miss > 60) break; if (late()) break; continue; } const ep = this.ep, bad = () => { if (ep === this.ep) this.out.delete(k); }; this.out.set(k, 1); crew.land.ask({ t: 'mesh', z, x, y, n: this.n }).then((r) => { if (ep !== this.ep) return; r ? this.got.push([s, z, x, y, k, r]) : setTimeout(bad, 250); }, bad); }
      else { const r = mesh(z, x, y, this.n); if (r) { this.attach(z, x, y, r); if (++n >= max) break; } else { q.no = true; if (++miss > 60) break; } if (late()) break; } }
    return performance.now() - t0;
  }
  cull(cam) { const f = this.f || (this.f = new THREE.Frustum()), M = this.M || (this.M = new THREE.Matrix4()), b = this.b || (this.b = new THREE.Box3()); f.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let n = 0; for (const c of this.shown || []) { const dd = c.l > 9000 ? 900 : 0; b.min.set(c.bx, c.lo - dd, c.bz); b.max.set(c.bx + c.l, c.hi, c.bz + c.l); c.me.visible = f.intersectsBox(b); if (c.me.visible) { n++; /* 가까운 조각부터 그려 앞산에 가린 뒷산은 칠하지 않는다. 나무와 집(0)은 그보다 먼저 */ c.me.renderOrder = 1 + b.distanceToPoint(cam.position); } } this.drawn = n; }
  clear() { this.ep++; this.out.clear(); this.got = []; this.todo = []; this.bare = []; for (const [k, c] of this.m) this.free(k, c); this.shown = null; }
}
