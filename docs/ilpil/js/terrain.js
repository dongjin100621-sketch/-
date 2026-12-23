/* 땅: 가까울수록 잘게 나뉘는 조각들. 조각 하나가 지도 조각 한 칸(z/x/y)이다 */
import * as THREE from './three.module.min.js';
import { O, C, hAt, fine, tile, FZ, GZ, SEG, toXZ, climate, uLon, vLat, sweep } from './geo.js';
import { vtile, vsweep } from './mvt.js';
import { satFor, satTex, ssweep, touch } from './sat.js';
import { shared, AN, MIST, SHADE, ROCK, TURF } from './ink.js';
import { clamp } from './util.js';
const VS = `attribute vec3 aN; attribute vec3 aB; uniform vec4 uM, uSt, uNt; uniform float uBake; varying vec3 vP, vN, vB; varying vec2 vM, vS, vNm; varying float vD, vH; flat varying float vF;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vH = position.y; vP = w.xyz; vN = aN; vB = aB; vM = uM.xy + position.xz * uM.z; vS = uSt.xy + position.xz * uSt.z; vNm = uNt.xy + position.xz * uNt.z; vF = fract(sin(dot(position.xz, vec2(127.1, 311.7))) * 43758.5); vD = uBake > .5 ? 14. : distance(w.xyz, cameraPosition); vec2 q = w.xz - cameraPosition.xz; w.y -= dot(q, q) / 12742000.; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `precision highp float; uniform sampler2D uMask, uSat, uNm; uniform float uHas, uHasS, uHasN, uBake; uniform vec3 uHero, uTer; uniform vec2 uTR; uniform sampler2D uGd; uniform vec4 uGdB; varying vec3 vP, vN, vB; varying vec2 vM, vS, vNm; varying float vD, vH; flat varying float vF;
${MIST}
${SHADE}
${ROCK}
float cun(vec3 n, float p) { vec2 a = abs(n.xz); a = pow(a, vec2(3.)); a /= a.x + a.y + 1e-4; vec2 g = vP.xz + uOff; float y = vH; return texture2D(uInk, vec2(g.y, -y) / p).r * a.x + texture2D(uInk, vec2(g.x, -y) / p).r * a.y; }
/* 붙어 있는 두 크기의 결을 거리에 따라 이어 붙인다: 가까이 가도 멀어져도 화면에서 늘 비슷한 촘촘함 */
vec3 grain(vec2 g, float lv) { float k = floor(lv); return mix(texture2D(uInk, g / exp2(k)).rgb, texture2D(uInk, g / exp2(k + 1.)).rgb, lv - k); }
${TURF}
void main() {
  vec2 g = vP.xz + uOff; float lvl = log2(clamp(vD * .30, 1.6, 16384.)), near = 1. - ss(60., 420., vD);
  vec3 n0 = normalize(vN); float ridge = 0., hollow = 0.;
  if (uHasN > .5) { vec4 t = texture2D(uNm, vNm); vec2 q = (t.rg - .498) * 2.008; q *= abs(q); n0 = normalize(vec3(q.x, sqrt(max(.02, 1. - dot(q, q))), q.y)); ridge = (t.b - .498) * 2.; hollow = (t.a - .498) * 2.; }
  float s0 = 1. - n0.y;
  /* 각진 면: 가까운 비탈은 삼각형 하나하나가 도끼로 찍은 바위 면처럼 보인다 */
  vec3 fn = normalize(cross(dFdx(vP), dFdy(vP))); fn *= sign(fn.y + 1e-5); float face = ss(900., 120., vD) * ss(.015, .12, s0); vec3 n = normalize(mix(n0, fn, face * .75));
  /* 더 잔 굴곡은 결 그림에서 */
  vec3 gr = grain(g, lvl + 2.), gf = grain(g.yx * vec2(1., -1.) + 31., lvl); float e = exp2(floor(lvl)) * .012; float b0 = grain(g, lvl + 1.6).b; vec2 db = vec2(grain(g + vec2(e, 0.), lvl + 1.6).b, grain(g + vec2(0., e), lvl + 1.6).b) - b0;
  n = normalize(n - vec3(db.x, 0., db.y) * (2.2 + 9. * ss(.02, .3, s0)));
  float s = 1. - n.y, wet = vB.x, red = vB.z, T = vB.y - vH * .0065; vec3 m = uHas > .5 ? texture2D(uMask, vM).rgb : vec3(0.);
  float big = texture2D(uInk, g / 1024.).b, mid = texture2D(uInk, g / 128.).b, nea = texture2D(uInk, g / 16.).b;
  /* 땅의 빛깔은 위성사진에서 얻어 물감으로 옮긴다: 어두운 데를 종이 쪽으로 밝히고, 푸른 데는 석록으로 */
  vec3 c; float green, bare, snow, dark; float rough = 0.;
  if (uHasS > .5) {
    vec3 k = texture2D(uSat, vS).rgb; float L = dot(k, vec3(.3, .59, .11)); float cr = max(k.r - L, (k.b - L) * 1.6) / max(L, .05); k = mix(vec3(L), k, min(1., .26 / max(cr, .001))); vec3 lo = texture2D(uSat, vS, 3.).rgb; float Lo = dot(lo, vec3(.3, .59, .11)); rough = (L - Lo) / (Lo + .06);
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
  float steep = ss(.14, .33, s0 + (gr.b - .5) * .20 + (mid - .485) * .22) * (1. - snow * .6), wood = max(ss(.55, .9, m.g), dark * green * ss(.03, .12, s0 + hollow * .02)) * ss(-6., -2., T);
  float lime = ss(.28, .08, (c.r - c.b) / max(c.g, .05)) * .5 + .5 * ss(.25, .6, wet); lime *= 1. - ss(.3, .7, red); vec3 rk = mix(vec3(.60, .56, .49), vec3(.47, .47, .46), big); rk = mix(rk, c * .92, uHasS > .5 ? .55 : .3); rk = mix(rk, mix(vec3(.90, .89, .86), vec3(.72, .73, .74), ss(.4, .62, gr.b)) * mix(1., .55, ss(.35, .75, cun(n0, exp2(floor(clamp(lvl + 3., 3., 11.))))) * ss(.35, .55, mid + .1)), lime * .78); float sf = ss(2600., 500., vD), st = vH / 7. + mid * 2.2 + big * 5., s2 = vH / 52. + big * 3. + mid; rk *= mix(1., .86 + .24 * ss(.25, .55, abs(fract(st) - .5) * 2.) + (fract(sin(floor(st) * 91.7) * 437.) - .5) * .16, sf) * mix(1., .88 + .2 * ss(.2, .7, abs(fract(s2) - .5) * 2.), ss(300., 1500., vD) * ss(14000., 6000., vD)); c = mix(c, c * vec3(.80, .93, .72), green * ss(.16, .03, s0) * (1. - snow) * .45);
  /* 원화의 대비: 벼랑은 상앗빛 흰 바위, 윗면은 짙은 청록과 올리브로 눌러 준다. 붉은 땅과 메마른 땅은 제 빛깔을 지킨다 */
  float iv = (1. - ss(.3, .7, red)) * mix(.25, 1., ss(.12, .5, wet)) * (.45 + .55 * ss(.30, .10, (c.r - c.b) / max(c.g, .05))); rk = mix(rk, vec3(.957, .965, .973) * clamp(.40 + .92 * dot(rk, vec3(.3, .55, .15)), .55, 1.06), iv * .84);
  c = mix(c, c * mix(vec3(.46, .64, .62), vec3(.80, .80, .52), ss(.38, .60, mid * .5 + big * .5)), green * (1. - snow) * mix(.30, .82, ss(.004, .07, s0)));
  /* 절벽: 틈마다 그늘이 지고, 턱과 등성이 위로는 풀과 덩굴이 덮여 흘러내린다 */
  vec3 gx = dFdx(vP), gy = dFdy(vP), cl = vec3(0.); float crk = 0.; if (steep > .01) { cl = cleft(n0, g, vH, vD, gx, gy); float ny = mix(n0.y, fn.y, face * .25), gv = max(green, ss(.3, .7, wet) * .75) * ss(-5., 2., T) * (1. - snow); float veg = ss(-.09, .13, ny - .73 + (gf.b - .485) * .5 + (cl.z - .485) * 1.5 + hollow * .07) * gv; crk = cl.x * (1. - veg); rk *= mix(1., mix(.40, .60, iv), crk) * (.92 + .12 * ss(.1, .9, sin(cl.z * 40.) * .5 + .5)); rk = mix(rk, rk * vec3(.62, .66, .58), ss(.02, .30, veg) * ss(.75, .35, veg)); steep *= 1. - veg * .93; c = mix(c, c * vec3(.70, .84, .56), veg * ss(.10, .25, s0) * gv); }
  /* 바위 노출: 풀밭 사이로 드러난 너럭바위 */
  float pl = texture2D(uInk, g / 61.).b * .7 + nea * .3, crop_ = ss(.588, .604, pl + (gf.b - .485) * .10) * ss(700., 300., vD) * (1. - ss(.3, .4, m.b)) * (1. - ss(.1, .3, m.r)) * ss(.025, .11, s0) * (1. - snow); steep = max(steep, crop_ * .85);
  c = mix(c, rk, steep * mix(.97, .86, wood)); if (crop_ > .01) { float k1 = texture2D(uInk, g / 5.3).b; c = mix(c, c * mix(vec3(.60, .64, .56), vec3(.92, .92, .90), ss(.36, .60, k1)), crop_ * ss(400., 120., vD)); } n = emboss(n, vP, cl.y * steep, .46 * ss(16000., 2500., vD));
  if (uHasS < .5 || red > .5) { float band = fract(vH / 23. + big * 1.3); vec3 rd = mix(vec3(.72, .37, .25), mix(vec3(.90, .70, .45), vec3(.80, .50, .33), step(.62, band)), step(.3, band)); c = mix(c, rd, ss(.45, .85, red) * ss(.03, .2, s0) * bare * .5); }
  /* 숲: 우듬지가 하나하나 태점으로 */
  float dp = clamp(vD * .22, 14., 8192.), dl = floor(log2(dp)), dab = mix(texture2D(uInk, g / exp2(dl)).g, texture2D(uInk, g / exp2(dl + 1.)).g, fract(log2(dp))); float wf = wood * (1. - steep * .6) * (1. - snow);
  c = mix(c, c * mix(vec3(.60, .66, .66), vec3(1.16, 1.18, 1.04), dab), wf * ss(20., 160., vD + 40.) * .9);
  vec3 cs = c; /* 잔 얼룩을 얹기 전의 땅 빛깔: 풀뿌리와 풀밭 바닥이 함께 쓴다 */
  /* 풀과 자갈: 발밑의 결 */
  if (vD < 260.) { float nr = ss(260., 40., vD) * (1. - steep * .92); float tuft = texture2D(uInk, g / 9.).g * .6 + texture2D(uInk, g.yx / 3.1).g * .5, peb = texture2D(uInk, g / 5.).b * texture2D(uInk, g / 1.3 + .4).b; c = mix(c, c * mix(vec3(.72, .80, .66), vec3(1.14, 1.12, .92), tuft), green * nr * .75 * (1. - steep)); c = mix(c, c * (.70 + .95 * ss(.12, .42, peb)), bare * nr * .35 * (1. - snow)); float sk = texture2D(uInk, g / 4.2).r * ss(.35, .6, texture2D(uInk, g / 11.).b), dt = texture2D(uInk, g.yx / 1.9).g; c = mix(c, c * .62, sk * nr * .7); c *= 1. + (dt - .45) * .30 * ss(60., 8., vD) * (1. - snow) * (1. - steep); c = mix(c, c * mix(vec3(.86, .80, .70), vec3(1.05), ss(.35, .6, nea)), nr * .7 * (1. - snow)); }
  /* 논밭: 실제 밭의 모양은 사진에 있고, 여기서는 가까운 이랑과 비탈밭의 둑을 더한다 */
  float farm = ss(.3, .4, m.b) * (1. - ss(.5, .6, m.b));
  if (farm > .01) for (int i = 0; i < 4; i++) { float q = texture2D(uMask, vM + vec2(i < 2 ? -.004 : .004, i == 0 || i == 2 ? -.004 : .004)).b; farm *= ss(.3, .4, q) * (1. - ss(.5, .6, q)); } /* 길의 가장자리를 논밭으로 잘못 칠하지 않도록 */
  farm = max(farm, uHasS * ss(.012, .004, s0) * ss(.2, .5, green + dark * .3) * ss(.25, .5, wet) * ss(.5, 3., T) * .8) * (1. - wood) * (1. - snow);
  float open = (1. - wood) * (1. - steep) * (1. - snow) * (1. - m.r); vec2 gw2 = plot(g);
  /* 풀잎이 닿지 않는 들판: 위성사진은 한 점이 9m라 늘리면 뭉개진다. 풀밭(turf)과 같은 군락의 빛깔, 언덕만 한 얼룩, 덤불만 한 얼룩을 겹쳐 빈 바닥이 한 빛깔로 눕지 않게 한다 */
  float mz = open * ss(45., 200., vD) * ss(9000., 3000., vD); if (mz > .01) { float m1 = texture2D(uInk, g / 330. + .21).b - .485, m2 = texture2D(uInk, g.yx / 90. + .43).b - .485, m3 = texture2D(uInk, g / 26. + .7).b - .485; vec2 tf = turf(g); float lg = dot(c, vec3(.3, .55, .15));
    c = mix(c, lg * mix(vec3(.74, 1.12, .74), vec3(1.22, 1.06, .58), clamp(tf.y * .6 + .1 + m1, 0., 1.)), .26 * mz * green); c *= 1. + mz * (m1 * .75 + m2 * .55 + m3 * .60 * ss(2600., 700., vD) - (tf.x - .5) * .10 * green); c *= 1. - mz * green * (1. - farm) * .16 * ss(.42, .68, dab); }
  if (farm > .01) { /* 밭마다 결의 쪽이 다르고, 한 밭은 여러 뙈기로 나뉘어 익은 빛이 다르다 */
    vec2 bq = gw2 / vec2(96., 64.), bi = floor(bq), bf = fract(bq); float bh = fract(sin(dot(bi, vec2(12.9, 78.2))) * 437.), sn = floor(3. + bh * 3.), sq = (bh > .5 ? bf.x : bf.y) * sn, sh2 = fract(sin(dot(bi * 7. + floor(sq), vec2(39.3, 11.7))) * 937.), gap = ss(.86, .97, abs(fract(sq) - .5) * 2.), fz = farm * ss(3200., 1100., vD);
    c *= mix(vec3(1.), mix(mix(vec3(.78, .90, .78), vec3(1.08, 1.10, .90), sh2), vec3(1.16, 1.04, .78), step(.82, sh2)), fz * .9); c = mix(c, c * vec3(.62, .68, .56), gap * fz * ss(1500., 500., vD) * .7); }
  if (farm > .01) { vec2 id = floor(gw2 / vec2(96., 64.)); float rn = fract(sin(dot(id, vec2(12.9, 78.2))) * 437.), a = step(.5, rn) * 1.5708 + .12; float rw = sin((g.x * cos(a) + g.y * sin(a)) * 4.6 + mid * 6.); vec2 f = abs(fract(gw2 / vec2(96., 64.)) - .5) * 2.; float edge = ss(.965, .99, max(f.x, f.y)) * ss(500., 60., vD); c = mix(c, c * (1. + (rn - .5) * .16 * ss(900., 200., vD)) * (1. + rw * .16 * ss(80., 15., vD)), farm); c = mix(c, vec3(.40, .42, .30), edge * farm * .5); float l = abs(fract(vH / 2.4) - .5) * 2.; c = mix(c, vec3(.33, .36, .26), farm * ss(.01, .05, s0) * ss(.78, .96, l) * ss(1200., 200., vD) * .5); }
  /* 먼 나무: 심어 둔 나무(life.js)가 물러나는 거리에서 우듬지와 그림자를 땅에 그려 이어받는다. 한 칸에 한 그루, 무리 지어 선다 */
  float td = ss(uTR.x, uTR.y, length(vP.xz - uHero.xz)) * (1. - uBake) * (1. - steep) * (1. - snow) * (1. - m.r) * ss(3800., 1800., vD) * ss(.34, .22, s0) * max(wood, ss(-1., 3., T) * ss(.12, .5, wet)); if (td > .01) { vec2 q = g / 15., ci = floor(q), cf = fract(q); vec3 hh = fract(sin(vec3(dot(ci, vec2(127.1, 311.7)), dot(ci, vec2(269.5, 183.3)), dot(ci, vec2(419.2, 371.9)))) * 43758.5453); float cl2 = ss(.45, .55, texture2D(uInk, (ci * 15.) / 230. + .17).b), on = step(hh.z, mix(mix(.04, mix(.70, .30, farm), cl2), mix(.55, .85, cl2), wood)) * step(m.b, .62); if (on > .5) { float r = .13 + .14 * hh.x * hh.y + .06 * hh.x; vec2 o = cf - (.36 + .28 * hh.xy), sd = -normalize(uSun.xz + 1e-4) * r * .75; float px = vD * .0016 / 15., can = ss(r + px, r - px, length(o) + (gf.b - .485) * .10), shd = ss(r * 1.15 + px, r * .8 - px, length(o - sd)); c = mix(c, c * .52, shd * td * (1. - can)); c = mix(c, mix(vec3(.20, .33, .22), vec3(.38, .47, .25), hh.y) * (.72 + .55 * ss(r, -r, dot(o, normalize(-uSun.xz + 1e-4)))), can * td * .92); } }
  /* 계단논 고장: 같은 높이를 따라 논둑의 먹선과 물 댄 논을 층층이 */
  float tr = uTer.z > 0. ? ss(uTer.z, uTer.z * .75, length(vP.xz - uTer.xy)) * ss(.02, .06, s0) * (1. - ss(.42, .6, s0)) * ss(.38, .5, big * .5 + mid * .3 + .22) * (1. - m.r) : 0.;
  if (tr > .01) { float st = mix(9., 3., ss(900., 250., vD)), y = vH / st + (mid - .5) * .8, id = floor(y), l = fract(y), wtr = step(.35, fract(sin(id * 12.99 + floor(big * 9.)) * 437.5)); vec3 pd = mix(vec3(.58, .72, .42), vec3(.80, .88, .86), wtr * (.6 + .4 * ss(.9, .2, l))); c = mix(c, pd, tr * .9); c = mix(c, vec3(.24, .32, .22), tr * ss(.72, .95, l) * .8 * ss(5000., 900., vD)); }
  /* 흙길과 자갈: 넓은 잡음의 등고선을 따라 구불구불 이어지는 오솔길, 그리고 soil.js가 그려 둔 집 앞 길과 밑동 둘레의 맨흙 */
  float ph = 0., dirt = 0., gao = 0.; if (uGdB.w > 0.) { vec2 q = vec2(vP.x - uGdB.x, uGdB.y - vP.z) / uGdB.z + .5; float e = max(abs(q.x - .5), abs(q.y - .5)); if (e < .5) { vec4 t = texture2D(uGd, q) * ss(.5, .43, e); ph = t.r; dirt = t.g * .85; gao = max(t.b * .80, t.a * .42); } }
  if (vD < 620. && m.b < .72) { vec2 w = g + (vec2(texture2D(uInk, g / 71.).b, texture2D(uInk, g.yx / 71. + .37).b) - .485) * 26.; const float E = 3.; float a0 = texture2D(uInk, w / 830.).b, ax = texture2D(uInk, (w + vec2(E, 0.)) / 830.).b - a0, az = texture2D(uInk, (w + vec2(0., E)) / 830.).b - a0, dl2 = abs(a0 - .485) / max(length(vec2(ax, az)) / E, 4e-4);
    ph = max(ph, ss(1.55, .55, dl2 + (nea - .485) * 2.6) * ss(.40, .47, texture2D(uInk, g / 1900. + .2).b) * ss(620., 380., vD) * (1. - ss(.10, .24, s0)) * (1. - ss(.2, .35, m.b)) * (1. - ss(.08, .3, m.r)) * (1. - farm)); }
  { float fl = (1. - ss(.16, .34, s0)); ph *= (1. - snow) * fl; dirt *= (1. - snow * .7) * fl; } float grv = 0.; if (ph + dirt > .01) { float n1 = texture2D(uInk, g / 2.3).b, st1 = texture2D(uInk, g / 1.7).g, st2 = texture2D(uInk, g.yx / .83 + .4).g; vec3 so = mix(vec3(.62, .52, .39), vec3(.47, .38, .29), ss(.35, .62, n1 * .6 + nea * .4)); so = mix(so, c * vec3(1.20, 1.0, .78), .30); so = mix(so, vec3(.70, .47, .34), red * .4);
    /* 자갈이 모인 데는 자갈빛으로, 길 한가운데는 밟혀 환하게 */
    float ga = max(ss(.47, .56, texture2D(uInk, g / 27. + .6).b), ss(.05, .25, ph) * ss(.75, .45, ph) * .8); grv = ss(.50, .74, max(st1, st2 * .9)) * mix(.30, 1., ga) * ss(70., 14., vD); so = mix(so, mix(vec3(.62, .61, .57), vec3(.80, .78, .72), st2), grv * .8); so *= 1. - .32 * ss(.30, .48, max(st1, st2)) * (1. - ss(.50, .62, max(st1, st2))) * ss(50., 10., vD) * (.4 + .6 * ga);
    c = mix(c, so * mix(1., 1.10, ph), max(ph * .92, 0.)); c = mix(c, so * vec3(.74, .70, .66), dirt * (1. - ph) * .85); /* 맨흙과 풀의 사이에는 이끼가 얼룩진다 */ float mo = ss(.10, .30, dirt + ph) * ss(.72, .42, dirt + ph) * ss(.47, .54, texture2D(uInk, g / 2.1 + .3).b) * ss(.08, .3, green) * ss(60., 20., vD); c = mix(c, vec3(.25, .32, .15) * (.8 + .5 * nea), mo * .62); }
  c = mix(c, mix(vec3(.97, .965, .95), vec3(.80, .86, .92), ss(.4, .7, gr.b) * .35), snow * (1. - steep * .5));
  /* 풀밭(meadow.js)에 넘길 그림: 볕을 받기 전의 땅 빛깔과 풀이 자라는 몫. 논밭은 1을 넘는다 */
  float gw = 0.; if (vD < 80.) { gw = max(green, ss(.18, .42, wet) * .85) * (1. - ss(.10, .45, steep)) * (1. - ss(.15, .5, snow)) * ss(.42, .16, m.r) * ss(.92, .74, m.b) * (1. - ss(.08, .62, ph)) * (1. - .9 * dirt);
    /* 풀이 덮는 바닥은 얼룩을 지우고 풀뿌리 빛(어두운 올리브와 황토)으로 가라앉힌다. 우거진 데일수록 짙다 */
    vec2 tf = turf(g); float gl = dot(cs, vec3(.3, .55, .15)); vec3 rt = mix(cs, gl * mix(vec3(.86, 1.12, .62), vec3(1.10, 1.03, .62), tf.y), .55) * mix(.86, .66, tf.x); float bl = texture2D(uInk, g / 1.6).g * .55 + texture2D(uInk, g.yx / .9 + .27).g * .45; rt *= mix(1., mix(.82, 1.10, ss(.22, .72, bl)), ss(34., 6., vD) * mix(1., .55, tf.x)); c = mix(c, rt * (.94 + .12 * nea), ss(.10, .55, gw) * ss(66., 26., vD) * mix(.90, .55, farm)); }
  if (uBake > .5) { gl_FragColor = vec4(c * (1. - gao * .7), gw + step(.5, gw) * ss(.35, .6, farm)); return; }
  /* 붓질: 화면에서 늘 비슷한 크기로 보이게 거리마다 결의 크기를 바꾼다 */
  float lv = log2(clamp(vD * .5, 8., 16384.)), k = floor(lv), ln = mix(cun(n0, exp2(k)), cun(n0, exp2(k + 1.)), lv - k); float rock = ss(.05, .36, s0) * (1. - snow * .5) * (1. - wf * .45);
  float sd = shade(vP, n0), raw = dot(n, uSun), lit = clamp(raw * .80 + .30, 0., 1.); lit = mix(lit, ss(.22, .62, lit), .5) * mix(.32, 1., sd);
  /* 멀수록 잔결 대신 골과 등성이의 큰 음영이 산의 생김새를 말해 준다 */
  float fr = ss(500., 4000., vD), ao = clamp(1. + (hollow * .55 + ridge * .28) * (1. + .7 * fr), .42, 1.26);
  c = mix(c, vec3(.13, .14, .16), ln * rock * (.62 - lit * .34) * (1. - .55 * steep * iv)); c = mix(c * mix(vec3(.43, .47, .66), mix(vec3(.68, .68, .79), vec3(.54, .56, .70), fr), steep * iv), c * vec3(1.10, 1.06, .98), lit) * ao; c = mix(c, vec3(.96, .90, .76), ss(.25, .8, ridge) * lit * .16 * ss(400., 3000., vD));
  /* 길: 큰길은 다져진 밝은 흙, 농로와 오솔길은 둘레 땅빛에 물든 흙길이다. 가장자리는 풀에 먹히고, 멀어지면 가는 길부터 땅에 스며 흰 실처럼 남지 않는다 */
  float wide = ss(.90, .98, m.b), wn = (nea - .485) * .5 + (mid - .485) * .5, rd2 = ss(.54, .70, m.b + wn * .18 * (1. - wide)); vec3 rs = mix(vec3(.56, .47, .35), vec3(.70, .60, .45), nea), rw2 = mix(vec3(.70, .63, .50), vec3(.82, .75, .61), nea); vec3 rc = mix(mix(c, rs * mix(.50, 1.12, lit), .80), rw2 * mix(.52, 1., lit), wide);
  c = mix(c, rc, rd2 * mix(mix(.80, .58, ss(150., 900., vD)) * ss(3400., 1100., vD) * (1. - .45 * ss(.50, .60, mid) * ss(120., 400., vD)), mix(.85, .50, ss(300., 2000., vD)) * ss(6000., 2000., vD), wide)); if (rd2 > .01 && vD < 60.) { float a = texture2D(uInk, g / 1.7).g, b = texture2D(uInk, g / 2.3).b; c *= 1. + rd2 * ss(60., 12., vD) * ((ss(.50, .72, a) - .35) * .22 + (b - .485) * .9); }
  /* 물: 종이에 옅은 쪽물, 가는 물결, 물가의 먹선. 얕은 물가로 갈수록 바닥이 비친다 */
  float bk = mix(.08, .02, near); float w = ss(.5 - bk, .5 + bk, m.r + (nea - .5) * .12 * near); if (m.r > .02) {
    float dist2 = max(vD, 8.), wp = exp2(floor(log2(clamp(dist2 * .16, 3., 2048.)))); vec2 q = g / wp; float wl = sin((q.y + texture2D(uInk, q * .06 + uTime * .003).b * 5. + uTime * .05) * 6.283) ; wl = ss(.93, 1., wl) * ss(.42, .6, texture2D(uInk, q * vec2(.05, .3) + vec2(uTime * .004, 0.)).b);
    vec3 v = normalize(cameraPosition - vP); float fr = pow(1. - clamp(v.y, 0., 1.), 3.); vec3 wb = uHasS > .5 ? clamp(texture2D(uSat, vS, 1.).rgb * .55 + vec3(.24, .40, .43), 0., .8) : vec3(.40, .66, .69); vec3 wc = mix(wb, uPaper, .10 + fr * .62); wc = mix(wc, vec3(.23, .34, .40), wl * .42); wc = mix(wc, vec3(.93, .95, .96), ss(-6., -14., T) * .8) * mix(.82, 1., sd);
    wc = mix(wc, c, ss(.95, .5, m.r) * .35 * near); w *= 1. - rd2; c = mix(c, wc, w); c = mix(c, vec3(.16, .18, .20), (1. - rd2) * ss(mix(.12, .38, near), .5, m.r) * (1. - ss(.5, mix(.8, .56, near), m.r)) * .5 * ss(3000., 300., vD)); }
  c = mix(c, c * vec3(.46, .45, .52), gao);
  c *= uAmb + uSunC * mix(.35 + .65 * lit, .9, w);
  float sh = ss(.7, .1, length(vP.xz - uHero.xz)) * ss(9., 0., abs(vP.y - uHero.y)) * .45; c *= 1. - sh;
  gl_FragColor = vec4(mist(c, vP, vD), mix(1., .25, max(w, ss(6000., 30000., vD) * .5)));
}`;
const DV = `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, DF = `void main() { gl_FragColor = vec4(1.); }`;
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
const geoIx = new Map();
function index(n) { let a = geoIx.get(n); if (a) return a; const w = n + 1, ix = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * w + i; ix.push(p, p + w + 1, p + 1, p, p + w, p + w + 1); }
  const b = w * w, side = (f, base, flip) => { for (let i = 0; i < n; i++) { const p = f(i), q = f(i + 1), r = base + i, s = base + i + 1; flip ? ix.push(p, q, r, q, s, r) : ix.push(p, r, q, q, r, s); } };
  side((i) => i, b, true); side((i) => n * w + i, b + w, false); side((i) => i * w, b + 2 * w, false); side((i) => i * w + n, b + 3 * w, true); a = new THREE.BufferAttribute(new Uint16Array(ix), 1); geoIx.set(n, a); return a; }
const vz = (z) => (z >= 14 ? 14 : z >= 12 ? 12 : z >= 10 ? 10 : 8);

export class Terrain {
  constructor(scene, q) { this.g = new THREE.Group(); scene.add(this.g); this.n = q === 'low' ? 32 : SEG; this.K = q === 'high' ? 2 : q === 'low' ? 1.1 : 1.6; this.stamp = 0; this.dm = new THREE.ShaderMaterial({ vertexShader: DV, fragmentShader: DF, side: THREE.DoubleSide }); this.far = q === 'low' ? 60000 : 110000; this.m = new Map(); this.t = 0; this.minH = 0; this.todo = []; }
  key(z, x, y) { return z + '/' + x + '/' + y; }
  build(z, x, y) {
    const n = this.n, w = n + 1, s = 1 / 2 ** z, u0 = x * s, v0 = y * s, dz = Math.min(FZ, Math.max(0, z - 2)), f = z >= 15 ? fine : (u, v) => hAt(dz, u, v), H = new Float32Array((w + 2) * (w + 2)); let bad = false, lo = 1e9, hi = -1e9;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (Number.isNaN(f(u0 + s * a, v0 + s * b))) bad = true; if (bad) return null;
    for (let j = 0; j < w + 2; j++) for (let i = 0; i < w + 2; i++) { const h = f(u0 + (i - 1) / n * s, v0 + (j - 1) / n * s); if (h !== h) bad = true; H[j * (w + 2) + i] = h; } if (bad) return null;
    const P = new Float32Array((w * w + 4 * w) * 3), Nn = new Float32Array(P.length), B = new Float32Array(P.length), step = O.S * s / n, sk = Math.max(6, O.S * s * .05);
    const cl = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => climate(vLat(v0 + s * b), uLon(u0 + s * a)));
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 3, q = (j + 1) * (w + 2) + i + 1, h = H[q], nx = (H[q - 1] - H[q + 1]) / (2 * step), nz = (H[q - w - 2] - H[q + w + 2]) / (2 * step), l = 1 / Math.hypot(nx, 1, nz), a = i / n, b = j / n; P[o] = a; P[o + 1] = h; P[o + 2] = b; Nn[o] = nx * l; Nn[o + 1] = l; Nn[o + 2] = nz * l; if (h < lo) lo = h; if (h > hi) hi = h;
      for (let k = 0; k < 3; k++) B[o + k] = (cl[0][k] * (1 - a) + cl[1][k] * a) * (1 - b) + (cl[2][k] * (1 - a) + cl[3][k] * a) * b;
    }
    let o = w * w * 3; for (const f2 of [(i) => i, (i) => n * w + i, (i) => i * w, (i) => i * w + n]) for (let i = 0; i < w; i++) { const p = f2(i) * 3; for (let k = 0; k < 3; k++) { P[o + k] = P[p + k]; Nn[o + k] = Nn[p + k]; B[o + k] = B[p + k]; } P[o + 1] -= sk; o += 3; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('aN', new THREE.BufferAttribute(Nn, 3)); G.setAttribute('aB', new THREE.BufferAttribute(B, 3)); G.setIndex(index(n)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, (lo + hi) / 2, .5), 1);
    const mz = vz(z), d = z - mz, k = 1 / 2 ** d, mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: shared({ uMask: { value: blank }, uHas: { value: 0 }, uM: { value: new THREE.Vector4((x % 2 ** d) * k, (y % 2 ** d) * k, k, 0) }, uSat: { value: blank }, uHasS: { value: 0 }, uSt: { value: new THREE.Vector4() }, uNm: { value: blank }, uHasN: { value: 0 }, uNt: { value: new THREE.Vector4() } }) });
    const me = new THREE.Mesh(G, mat); me.frustumCulled = false; me.visible = false; this.g.add(me); return { me, z, x, y, lo: lo - sk, hi, mv: [mz, x >> d, y >> d], tex: false, seen: this.t };
  }
  place(c) { const s = 1 / 2 ** c.z, [x, z] = toXZ(c.x * s, c.y * s), l = O.S * s; c.me.position.set(x, 0, z); c.me.scale.set(l, 1, l); c.bx = x; c.bz = z; c.l = l; }
  rebase() { for (const c of this.m.values()) if (c?.me) this.place(c); }
  mask(c) {
    const u = c.me.material.uniforms; if (!c.sat) { const q = satFor(c.z, c.x, c.y); if (q) { u.uSat.value = satTex(q.t); u.uHasS.value = 1; u.uSt.value.set(...q.o, 0); c.sat = q.last; c.st = q.t; } } else touch(c.st);
    if (!c.nm && c.z < 15) { const z = Math.min(FZ, c.z - 1), d = c.z - z, t = tile(z, c.x >> d, c.y >> d, z - 1.2); if (t?.nm) { if (!t.nt) { t.nt = new THREE.DataTexture(t.nm, 256, 256, THREE.RGBAFormat); t.nt.minFilter = THREE.LinearMipmapLinearFilter; t.nt.magFilter = THREE.LinearFilter; t.nt.generateMipmaps = true; t.nt.anisotropy = AN.map; t.nt.needsUpdate = true; } const k = 1 / 2 ** d; u.uNm.value = t.nt; u.uNt.value.set((c.x % 2 ** d) * k, (c.y % 2 ** d) * k, k, 0); u.uHasN.value = 1; c.nm = [z, c.x >> d, c.y >> d]; } } else if (c.nm) tile(...c.nm);
    if (c.tex) return; const t = vtile(...c.mv, O.S); if (!t) return; if (!t.tex) { t.tex = new THREE.CanvasTexture(t.cv); t.tex.flipY = false; t.tex.colorSpace = THREE.NoColorSpace; t.tex.anisotropy = AN.map; } c.me.material.uniforms.uMask.value = t.tex; c.me.material.uniforms.uHas.value = 1; c.tex = true; }
  /* 볼 조각을 고른다. 네 아이가 모두 준비돼야 나뉜다 */
  update(p, budget = 5) {
    this.t++; const want = [], show = new Set(), D = (z, x, y) => { const s = 1 / 2 ** z, [a, b] = toXZ(x * s, y * s), l = O.S * s, dx = Math.max(a - p.x, 0, p.x - a - l), dz = Math.max(b - p.z, 0, p.z - b - l), c = this.m.get(this.key(z, x, y)), dy = c ? Math.max(0, p.y - c.hi) : 0; return Math.hypot(dx, dz, dy); };
    const have = (z, x, y, d) => { const k = this.key(z, x, y), c = this.m.get(k); if (c) { c.seen = this.t; return c; } want.push([d - z * 1e-3 + (z < 11 ? -1e5 + z * 1e3 : 0), z, x, y]); return null; };
    const visit = (z, x, y) => { const d = D(z, x, y), l = O.S / 2 ** z, c = have(z, x, y, d); if (z < GZ && d < l * this.K) { let all = true; const ch = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => [z + 1, x * 2 + a, y * 2 + b]); for (const q of ch) if (!have(...q, D(...q))) all = false; if (all) { ch.forEach((q) => visit(...q)); return; } } if (c) show.add(c); };
    const r = 8, l = O.S / 2 ** r, X = O.u * 2 ** r + p.x / l, Y = O.v * 2 ** r + p.z / l, m = Math.ceil(this.far / l); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const x = Math.floor(X) + i, y = Math.floor(Y) + j; if (D(r, x, y) < this.far) visit(r, x, y); }
    want.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); let miss = 0; for (const [, z, x, y] of want) { const c = this.build(z, x, y); if (c) { this.place(c); this.m.set(this.key(z, x, y), c); } else if (++miss > 60) break; if (performance.now() - t0 > budget) break; }
    for (const [k, c] of this.m) { c.me.visible = show.has(c); if (c.me.visible) this.mask(c); else if (c.seen < this.t - 40) { this.g.remove(c.me); c.me.geometry.dispose(); c.me.material.dispose(); this.m.delete(k); } }
    if (!this.shown || this.shown.size !== show.size || [...show].some((c) => !this.shown.has(c))) this.stamp++; this.want = want.length; this.shown = show; if (this.t % 20 === 0) { sweep(); vsweep(); ssweep(); }
  }
  cull(cam) { const f = this.f || (this.f = new THREE.Frustum()), M = this.M || (this.M = new THREE.Matrix4()), b = this.b || (this.b = new THREE.Box3()); f.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let n = 0; for (const c of this.shown || []) { const dd = c.l > 9000 ? 900 : 0; b.min.set(c.bx, c.lo - dd, c.bz); b.max.set(c.bx + c.l, c.hi, c.bz + c.l); c.me.visible = f.intersectsBox(b); if (c.me.visible) n++; } this.drawn = n; }
  clear() { for (const c of this.m.values()) { this.g.remove(c.me); c.me.geometry.dispose(); c.me.material.dispose(); } this.m.clear(); }
}
