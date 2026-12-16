'use strict';
/* 조선 가문기 — 입체 지도(three.js, js/vendor/three.module.min.js 를 열 때 불러온다).
   고도(img/terrain/height.png)로 땅을 올리고, 지형 그림(relief)에 군현 색·경계를 셰이더로 덧칠한다.
   바다 물결, 읍성·기와집·초가·포구·배·소나무를 인스턴스로 그리고, 이름·표식은 화면 위 글자로 띄운다.
   군현 고르기는 군현 번호 그림(regionid.png, 실제 해안선 기준)으로 한다. 평면 지도(MapView)가 부르고 되돌린다. */
const Map3D = (function () {
  let THREE = null, ready = null, on = false;
  let host, wrap, canvas, renderer, scene, camera, labLayer, mkLayer, tip, mat, matW, boats = [], boatMesh = [], treeMesh = null;
  let cb = null; // {pick, box, group}
  const T = typeof TERRAIN === 'object' ? TERRAIN : null;
  const EX = 5.5 / 1113; // 고도 과장: 1m → 지도 단위(1단위 ≈ 1.113km)의 5.5배
  const FOV = 38;
  const cam = {x: 277, z: 520, d: 1100, yaw: 0};
  let lastDraw = 0, anim = null, dirty = true, lastPaint = null, hovId = 0, selId = 0, t0 = 0;
  let H = null, HW = 0, HH = 0; // 고도 격자(m)
  let LAND = null;               // 육지(0/1), 고도 격자와 같은 크기
  let RID = null, RW = 0, RH = 0; // 군현 번호(0 바다·나라 밖, k+1 = MAP.dongs[k])
  let palTex = null, palData = null, palKey = '';
  const DIDS = MAP.dongs.map(d => 'd' + d[0]);
  const IDX = {}; DIDS.forEach((id, k) => { IDX[id] = k + 1; });
  const ZK = Object.keys(MAP.zones), UK = Object.keys(MAP.units);
  const labels = {z: [], u: [], d: []};

  const supported = () => { try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl'); } catch (e) { return false; } };
  const small = () => Math.min(screen.width, screen.height) < 600;

  function loadImg(src) { return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error(src + ' 를 불러오지 못했습니다')); im.src = src; }); }
  function pixels(im, w, h, nearest) {
    const c = document.createElement('canvas'); c.width = w || im.width; c.height = h || im.height;
    const g = c.getContext('2d', {willReadFrequently: true}); g.imageSmoothingEnabled = !nearest;
    g.drawImage(im, 0, 0, c.width, c.height);
    return g.getImageData(0, 0, c.width, c.height).data;
  }

  /* ── 자료 ── */
  async function loadData() {
    const mod = await import(new URL('js/vendor/three.module.min.js', document.baseURI).href);
    THREE = mod;
    const [hi, ri] = await Promise.all([loadImg('img/terrain/height.png'), loadImg('img/terrain/regionid.png')]);
    HW = hi.width; HH = hi.height;
    const hp = pixels(hi, 0, 0, true);
    H = new Float32Array(HW * HH); LAND = new Uint8Array(HW * HH);
    for (let i = 0; i < HW * HH; i++) { H[i] = (hp[i * 4] * 256 + hp[i * 4 + 1]) / 4 - 1000; LAND[i] = hp[i * 4 + 2] > 127 ? 1 : 0; }
    RW = 1024; RH = Math.round(ri.height * 1024 / ri.width);
    const rp = pixels(ri, RW, RH, true);
    RID = new Uint16Array(RW * RH);
    for (let i = 0; i < RW * RH; i++) RID[i] = rp[i * 4] + rp[i * 4 + 1] * 256;
    return ri;
  }
  // 지도 좌표 → 고도(m), 쌍선형
  function elev(x, y) {
    const fx = (x - T.x0) / (T.x1 - T.x0) * (HW - 1), fy = (y - T.y0) / (T.y1 - T.y0) * (HH - 1);
    if (fx < 0 || fy < 0 || fx > HW - 1 || fy > HH - 1) return -50;
    const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, i1 = Math.min(HW - 1, i + 1), j1 = Math.min(HH - 1, j + 1);
    return (H[j * HW + i] * (1 - a) + H[j * HW + i1] * a) * (1 - b) + (H[j1 * HW + i] * (1 - a) + H[j1 * HW + i1] * a) * b;
  }
  function landAt(x, y) {
    const i = Math.round((x - T.x0) / (T.x1 - T.x0) * (HW - 1)), j = Math.round((y - T.y0) / (T.y1 - T.y0) * (HH - 1));
    return i >= 0 && j >= 0 && i < HW && j < HH && LAND[j * HW + i] === 1;
  }
  function ridAt(x, y) {
    const i = Math.floor((x - T.x0) / (T.x1 - T.x0) * RW), j = Math.floor((y - T.y0) / (T.y1 - T.y0) * RH);
    return i >= 0 && j >= 0 && i < RW && j < RH ? RID[j * RW + i] : 0;
  }
  // 화면에 그리는 높이(지도 단위). 바다는 0, 땅은 조금 띄운다. 그림 가장자리에서는 0으로 줄인다.
  function edgeFade(x, y) {
    const m = 30, a = Math.min(x - T.x0, T.x1 - x, y - T.y0, T.y1 - y) / m;
    return a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a);
  }
  function hAt(x, y) { const e = elev(x, y); return e <= 0 ? 0 : (0.06 + e * EX) * edgeFade(x, y); }

  /* ── 셰이더 ── */
  const VS = `
    varying vec3 vW; varying vec3 vN;
    void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FS = `
    precision highp float;
    uniform sampler2D tRel, tWide, tId, tPal, tLand, tHi, tNoise;
    uniform vec4 ext, wext, hext; uniform float hiOn; uniform vec2 idSz; uniform float palW, tint, sel, hov, time, detail, fogN, fogF;
    uniform vec3 haze, sun;
    varying vec3 vW; varying vec3 vN;
    float idAt(vec2 uv){ if (uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) return 0.0; vec4 c = texture2D(tId, uv); return floor(c.r*255.0+0.5) + floor(c.g*255.0+0.5)*256.0; }
    vec4 pal(float id, float row){ return texture2D(tPal, vec2((id+0.5)/palW, row)); }
    // 물결 높이: 서로 다른 방향의 사인파 몇 개
    float wave(vec2 p, float t){
      return sin(dot(p, vec2(0.83, 0.55)) * 1.0 + t * 1.1) * 0.45 + sin(dot(p, vec2(-0.42, 0.91)) * 1.37 - t * 0.9) * 0.3
           + sin(dot(p, vec2(0.97, -0.24)) * 2.3 + t * 1.7) * 0.17 + sin(dot(p, vec2(-0.7, -0.71)) * 3.1 - t * 2.3) * 0.08;
    }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // 가까이 볼 때만 더하는 잔무늬: 논밭 필지·숲 그늘·바위 결·잔 굴곡(지형 그림의 해상도보다 잘게)
    vec3 microDetail(vec3 base, vec3 N, float nd, float low, inout vec3 Nd){
      vec4 n1 = texture2D(tNoise, vW.xz * 0.045), n2 = texture2D(tNoise, vW.xz * 0.37 + 0.37), n3 = texture2D(tNoise, vW.xz * 1.9 + 0.71);
      float lum = dot(base, vec3(0.3, 0.5, 0.2));
      float green = base.g - max(base.r, base.b);
      float forest = smoothstep(0.015, 0.07, green) * (1.0 - smoothstep(0.24, 0.42, lum));
      float flt = smoothstep(0.955, 0.99, N.y), steep = 1.0 - smoothstep(0.8, 0.93, N.y);
      vec3 c = base * (0.9 + 0.2 * n2.b);
      // 논밭: 큰 칸마다 방향이 다른 필지 격자, 필지마다 빛깔이 조금 다르고 둑(어두운 선)이 있다
      float farm = flt * low * (1.0 - forest) * smoothstep(0.35, 0.55, n1.g);
      if (farm > 0.01) {
        vec2 big = floor(vW.xz / 7.0); float a = hash(big) * 3.1416;
        mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
        vec2 sz = vec2(0.75 + hash(big + 3.1) * 0.5, 0.45 + hash(big + 7.7) * 0.3);
        vec2 p = R * vW.xz / sz, id = floor(p), f = fract(p);
        float h = hash(id + big * 13.0);
        vec3 tintF = h < 0.3 ? vec3(1.08, 1.04, 0.78) : h < 0.55 ? vec3(0.9, 1.06, 0.82) : h < 0.8 ? vec3(1.0, 0.95, 0.85) : vec3(1.12, 1.0, 0.72);
        vec2 e = min(f, 1.0 - f) * sz; float ew = fwidth(p.x) * sz.x * 1.2;
        float bund = 1.0 - smoothstep(0.02, 0.02 + ew + 0.02, min(e.x, e.y));
        vec3 fc = c * tintF * (0.94 + 0.12 * n3.r);
        fc = mix(fc, c * 0.68, bund * 0.7);
        c = mix(c, fc, farm * nd);
      }
      // 숲: 나무 갓 그늘 얼룩
      c = mix(c, c * (0.62 + 0.62 * n3.g) * (0.85 + 0.3 * n2.r), forest * nd * 0.85);
      // 비탈: 바위 결
      c = mix(c, c * (0.78 + 0.4 * n3.b), steep * nd * 0.6);
      Nd = normalize(N + vec3(n2.r - 0.5, 0.0, n2.g - 0.5) * 0.45 * nd + vec3(n3.r - 0.5, 0.0, n3.b - 0.5) * 0.25 * nd);
      return mix(base, c, nd);
    }
    void main(){
      vec2 uv = (vW.xz - ext.xy) / (ext.zw - ext.xy);
      vec2 wuv = (vW.xz - wext.xy) / (wext.zw - wext.xy);
      vec3 w = texture2D(tWide, wuv).rgb;
      vec4 r = detail > 0.5 ? texture2D(tRel, uv) : vec4(0.0);
      // 가까이 보는 곳은 고해상 조각(4096 그림을 1024로 나눈 것)
      vec2 huv = (vW.xz - hext.xy) / (hext.zw - hext.xy);
      if (hiOn > 0.5 && huv.x >= 0.0 && huv.y >= 0.0 && huv.x <= 1.0 && huv.y <= 1.0) r = texture2D(tHi, huv);
      vec3 base = mix(w, r.rgb, r.a);
      float seaW = smoothstep(0.02, 0.12, w.b - w.r);
      float seaD = detail > 0.5 ? 1.0 - texture2D(tLand, uv).r : 0.0;
      float sea = mix(seaW, seaD, r.a);
      float land = 1.0 - smoothstep(0.35, 0.65, sea);
      vec3 N = normalize(vN);
      float dist = length(cameraPosition - vW);
      float nd = detail > 0.5 ? (1.0 - smoothstep(35.0, 240.0, dist)) * (1.0 - smoothstep(0.3, 0.6, sea)) : 0.0;
      vec3 Nd = N;
      if (nd > 0.01) base = microDetail(base, N, nd, 1.0 - smoothstep(0.5, 2.2, vW.y), Nd);
      float lam = max(dot(Nd, sun), 0.0);
      vec3 col = base * mix(0.62 + 0.55 * lam, 1.0, sea);
      if (sea > 0.01) {
        float near = 1.0 - smoothstep(60.0, 420.0, dist), nearF = 1.0 - smoothstep(20.0, 120.0, dist);
        vec2 p = vW.xz * 0.45; float e = 0.04;
        float h0 = wave(p, time), hx = wave(p + vec2(e, 0.0), time), hz = wave(p + vec2(0.0, e), time);
        vec2 q = vW.xz * 2.1 + vec2(13.0, 7.0);
        float g0 = wave(q, time * 1.5), gx = wave(q + vec2(e, 0.0), time * 1.5), gz = wave(q + vec2(0.0, e), time * 1.5);
        vec2 sl = vec2(hx - h0, hz - h0) / e * 0.05 * near + vec2(gx - g0, gz - g0) / e * 0.02 * nearF;
        vec3 Nw = normalize(vec3(-sl.x, 1.0, -sl.y));
        vec3 V = normalize(cameraPosition - vW);
        float spec = pow(max(dot(reflect(-sun, Nw), V), 0.0), 120.0) * near;
        float fres = pow(1.0 - max(dot(Nw, V), 0.0), 4.0);
        vec3 wc = base * (0.95 + 0.1 * (h0 + g0 * 0.4) * near) + vec3(0.5, 0.6, 0.62) * fres * 0.25 + vec3(1.0, 0.95, 0.85) * spec * 0.4;
        col = mix(col, wc, sea);
      }
      if (detail > 0.5) {
        // 군현 색: 이웃 네 화소의 색을 섞어 계단을 없앤다
        vec2 st = uv * idSz - 0.5, f = fract(st), b0 = (floor(st) + 0.5) / idSz, dd = 1.0 / idSz;
        float i00 = idAt(b0), i10 = idAt(b0 + vec2(dd.x, 0.0)), i01 = idAt(b0 + vec2(0.0, dd.y)), i11 = idAt(b0 + dd);
        vec4 c00 = pal(i00, 0.25) * step(0.5, i00), c10 = pal(i10, 0.25) * step(0.5, i10), c01 = pal(i01, 0.25) * step(0.5, i01), c11 = pal(i11, 0.25) * step(0.5, i11);
        vec4 c = mix(mix(c00, c10, f.x), mix(c01, c11, f.x), f.y);
        float hatch = mix(mix(pal(i00, 0.75).b, pal(i10, 0.75).b, f.x), mix(pal(i01, 0.75).b, pal(i11, 0.75).b, f.x), f.y);
        float wsel = mix(mix(float(abs(i00 - sel) < 0.5), float(abs(i10 - sel) < 0.5), f.x), mix(float(abs(i01 - sel) < 0.5), float(abs(i11 - sel) < 0.5), f.x), f.y);
        float whov = mix(mix(float(abs(i00 - hov) < 0.5), float(abs(i10 - hov) < 0.5), f.x), mix(float(abs(i01 - hov) < 0.5), float(abs(i11 - hov) < 0.5), f.x), f.y);
        float a = c.a * land;
        if (a > 0.001) {
          col = mix(col, c.rgb / max(c.a, 0.001) * (0.6 + 0.55 * lam), tint * a);
          if (hatch > 0.5 && fract((vW.x + vW.z) * 0.6) < 0.32) col = mix(col, col * 0.72, a);
          col = mix(col, vec3(1.0, 0.86, 0.52), wsel * land * (0.24 + 0.08 * sin(time * 3.0)));
          col += vec3(0.07, 0.065, 0.05) * whov * land;
        }
      }
      // 먼 바탕의 가장자리는 안개 빛으로
      float ef = detail > 0.5 ? 1.0 : smoothstep(0.0, 0.12, min(min(wuv.x, 1.0 - wuv.x), min(wuv.y, 1.0 - wuv.y)));
      col = mix(haze, col, ef);
      col = mix(col, haze, smoothstep(fogN, fogF, dist) * 0.85);
      gl_FragColor = vec4(col, 1.0);
    }`;

  /* ── 경계선: 땅을 따라 깐 선. 화면 픽셀 굵기를 지키고, 바다 위는 지운다 ── */
  const LVS = `
    attribute vec3 a; attribute vec3 b; attribute vec2 q; // q.x: 0 시작·1 끝, q.y: -1/1 옆
    uniform vec2 res; uniform float wpx; varying vec2 vXZ;
    void main(){
      // 땅 격자에 묻히지 않도록 사진기 쪽으로 조금 당긴다
      vec3 A = a + normalize(cameraPosition - a) * (0.35 + length(cameraPosition - a) * 0.004);
      vec3 B = b + normalize(cameraPosition - b) * (0.35 + length(cameraPosition - b) * 0.004);
      vec4 ca = projectionMatrix * viewMatrix * vec4(A, 1.0), cb = projectionMatrix * viewMatrix * vec4(B, 1.0);
      vec4 c = q.x < 0.5 ? ca : cb;
      vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * res; float L = length(d);
      vec2 n = L > 1e-5 ? vec2(-d.y, d.x) / L : vec2(0.0);
      c.xy += n * q.y * wpx / res * c.w;
      vXZ = (q.x < 0.5 ? a : b).xz; gl_Position = c;
    }`;
  const LFS = `
    precision highp float;
    uniform sampler2D tLand; uniform vec4 ext; uniform vec3 col; uniform float alpha; varying vec2 vXZ;
    void main(){
      float l = texture2D(tLand, (vXZ - ext.xy) / (ext.zw - ext.xy)).r;
      if (l < 0.45) discard;
      gl_FragColor = vec4(col, alpha * smoothstep(0.45, 0.7, l));
    }`;
  let lines = null;
  function buildLines(landTex) {
    // 지도 자료의 경계선(MAP.zb 도, MAP.ub 권역)과 군현 고리(MAP.dongs). 단순화된 해안을 따라가는 토막은
    // 한쪽이 바다이므로(실제 고도 자료 기준) 긋지 않는다.
    const zb = new Set(MAP.zb), ub = new Set(MAP.ub.filter(a => !zb.has(a)));
    const db = new Set(); MAP.dongs.forEach(d => d[3].forEach(poly => poly.forEach(r => (Array.isArray(r) ? r : [r]).forEach(i => { const a = i >= 0 ? i : ~i; if (!zb.has(a) && !ub.has(a)) db.add(a); }))));
    const arcs = MAP.arcs.map(a => { const out = []; let x = a[0], y = a[1]; out.push([x / 10, y / 10]); for (let i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; out.push([x / 10, y / 10]); } return out; });
    // 둘레 2.4단위 안에 바다(나라 밖 포함)가 있으면 해안 토막으로 본다
    const nearSea = (x, y) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); if (!ridAt(x + c * 1.2, y + s * 1.2) || !ridAt(x + c * 2.4, y + s * 2.4)) return true; } return false; };
    const make = (ids, wpx, col, alpha, lift) => {
      const A = [], B = [];
      ids.forEach(k => {
        const P = arcs[k];
        let run = [], len = 0;
        // 이어진 토막이 4단위보다 짧으면(섬 사이에 남은 조각) 버린다
        const flush = () => { if (len >= 4) run.forEach(q => { A.push(q[0], hAt(q[0], q[1]) + lift, q[1]); B.push(q[2], hAt(q[2], q[3]) + lift, q[3]); }); run = []; len = 0; };
        for (let i = 1; i < P.length; i++) {
          const [x0, y0] = P[i - 1], [x1, y1] = P[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.45));
          for (let s = 0; s < n; s++) {
            const xa = x0 + (x1 - x0) * s / n, ya = y0 + (y1 - y0) * s / n, xb = x0 + (x1 - x0) * (s + 1) / n, yb = y0 + (y1 - y0) * (s + 1) / n;
            if (nearSea((xa + xb) / 2, (ya + yb) / 2)) { flush(); continue; }
            run.push([xa, ya, xb, yb]); len += Math.hypot(xb - xa, yb - ya);
          }
        }
        flush();
      });
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      g.setAttribute('q', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), 2));
      g.setIndex([0, 2, 1, 1, 2, 3]);
      g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(A), 3));
      g.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(B), 3));
      g.instanceCount = A.length / 3;
      const m = new THREE.ShaderMaterial({vertexShader: LVS, fragmentShader: LFS, transparent: true, depthWrite: false,
        uniforms: {res: lineRes, wpx: {value: wpx}, tLand: {value: landTex}, ext: {value: new THREE.Vector4(T.x0, T.y0, T.x1, T.y1)}, col: {value: new THREE.Color(col[0], col[1], col[2])}, alpha: {value: alpha}}});
      const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 2;
      return me;
    };
    lines = {d: make([...db], 0.9, [0.12, 0.1, 0.07], 0.32, 0.1), u: make([...ub], 1.4, [0.1, 0.08, 0.05], 0.6, 0.12), z: make([...zb], 2.6, [0.06, 0.045, 0.03], 0.88, 0.14)};
    return [lines.d, lines.u, lines.z];
  }
  const lineRes = {value: null};

  /* ── 장면 ── */
  function buildTerrain() {
    const step = small() ? 2 : 1;
    const nx = Math.floor((HW - 1) / step) + 1, ny = Math.floor((HH - 1) / step) + 1;
    const pos = new Float32Array(nx * ny * 3), idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = T.x0 + (i * step) / (HW - 1) * (T.x1 - T.x0), y = T.y0 + (j * step) / (HH - 1) * (T.y1 - T.y0);
      const k = (j * nx + i) * 3; pos[k] = x; pos[k + 1] = hAt(x, y); pos[k + 2] = y;
    }
    let q = 0;
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    const nrm = g.getAttribute('normal').array;
    // 고해상 조각(hi/i_j)마다 땅을 나눈다. 법선은 전체에서 구해 이음매가 없다.
    const grp = new THREE.Group();
    const tw = T.tile / T.w * (T.x1 - T.x0), th = T.tile / T.h * (T.y1 - T.y0);
    const gx = x => Math.round((x - T.x0) / (T.x1 - T.x0) * (HW - 1) / step), gy = y => Math.round((y - T.y0) / (T.y1 - T.y0) * (HH - 1) / step);
    for (let j = 0; j < T.ny; j++) for (let i = 0; i < T.nx; i++) {
      const x0 = T.x0 + i * tw, y0 = T.y0 + j * th, x1 = Math.min(T.x1, x0 + tw), y1 = Math.min(T.y1, y0 + th);
      const i0 = Math.max(0, gx(x0)), i1 = Math.min(nx - 1, gx(x1)), j0 = Math.max(0, gy(y0)), j1 = Math.min(ny - 1, gy(y1));
      const cw = i1 - i0 + 1, chh = j1 - j0 + 1;
      if (cw < 2 || chh < 2) continue;
      const P = new Float32Array(cw * chh * 3), Nn = new Float32Array(cw * chh * 3), I = new Uint32Array((cw - 1) * (chh - 1) * 6);
      for (let b = 0; b < chh; b++) for (let a = 0; a < cw; a++) { const src = ((j0 + b) * nx + i0 + a) * 3, dst = (b * cw + a) * 3; for (let c = 0; c < 3; c++) { P[dst + c] = pos[src + c]; Nn[dst + c] = nrm[src + c]; } }
      let qq = 0;
      for (let b = 0; b < chh - 1; b++) for (let a = 0; a < cw - 1; a++) { const A = b * cw + a, B = A + 1, C = A + cw, D = C + 1; I[qq++] = A; I[qq++] = C; I[qq++] = B; I[qq++] = B; I[qq++] = C; I[qq++] = D; }
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.BufferAttribute(P, 3)); cg.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); cg.setIndex(new THREE.BufferAttribute(I, 1));
      cg.computeBoundingSphere();
      // 조각 셰이더 값: 공유 값(시간·선택 등)은 같은 객체를 쓰고 조각 그림만 따로
      const m = new THREE.ShaderMaterial({uniforms: Object.assign({}, mat.uniforms, {tHi: {value: null}, hiOn: {value: 0}, hext: {value: new THREE.Vector4(x0, y0, x1, y1)}}),
        vertexShader: VS, fragmentShader: FS, extensions: {derivatives: true}});
      const me = new THREE.Mesh(cg, m);
      grp.add(me);
      chunks.push({i, j, x0, y0, x1, y1, m, tex: null, loading: false, used: 0});
    }
    g.dispose();
    return grp;
  }
  // 가까이 보는 곳의 고해상 조각을 불러 붙이고, 멀어지면 내려놓는다(GPU 기억 절약)
  const chunks = [];
  const HI_MAX = small() ? 6 : 12;
  function hiUpdate(now) {
    if (!chunks.length) return;
    const near = cam.d < 330, R = cam.d * 1.9 + 60;
    chunks.forEach(c => {
      const cx = Math.max(c.x0, Math.min(c.x1, cam.x)), cz = Math.max(c.y0, Math.min(c.y1, cam.z));
      c.want = near && Math.hypot(cx - cam.x, cz - cam.z) < R;
      if (c.want) c.used = now;
      if (c.want && !c.tex && !c.loading) {
        c.loading = true;
        new THREE.TextureLoader().load(`img/terrain/hi/${c.i}_${c.j}.webp`, t => {
          t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
          c.tex = t; c.loading = false; c.m.uniforms.tHi.value = t; c.m.uniforms.hiOn.value = 1; dirty = true;
        }, undefined, () => { c.loading = false; c.failed = true; });
      }
    });
    const loaded = chunks.filter(c => c.tex);
    if (loaded.length > HI_MAX || !near) loaded.filter(c => !c.want).sort((a, b) => a.used - b.used).slice(0, near ? loaded.length - HI_MAX : loaded.length).forEach(c => {
      c.m.uniforms.hiOn.value = 0; c.m.uniforms.tHi.value = null; c.tex.dispose(); c.tex = null;
    });
  }
  // 잔무늬용 이어지는 잡음 그림(256², 네 채널이 서로 다른 잡음)
  function noiseTex() {
    const N = 256, d = new Uint8Array(N * N * 4);
    for (let ch = 0; ch < 4; ch++) {
      const oct = [[8, 0.5], [16, 0.25], [32, 0.15], [64, 0.1]];
      const lat = oct.map(([f]) => { const a = new Float32Array(f * f); for (let k = 0; k < a.length; k++) a[k] = rnd(); return a; });
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let v = 0;
        oct.forEach(([f, w], o) => {
          const fx = x / N * f, fy = y / N * f, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, sa = a * a * (3 - 2 * a), sb = b * b * (3 - 2 * b);
          const L = lat[o], at = (p, q) => L[(q % f) * f + (p % f)];
          v += w * ((at(i, j) * (1 - sa) + at(i + 1, j) * sa) * (1 - sb) + (at(i, j + 1) * (1 - sa) + at(i + 1, j + 1) * sa) * sb);
        });
        d[(y * N + x) * 4 + ch] = Math.max(0, Math.min(255, Math.round((v - 0.5) * 1.6 * 255 + 128)));
      }
    }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  }
  const texWait = [];
  function tex(src, nearest) {
    let done; texWait.push(new Promise((ok, no) => { done = [ok, no]; }));
    const t = new THREE.TextureLoader().load(src, () => { dirty = true; done[0](); }, undefined, () => done[1](new Error(src + ' 를 불러오지 못했습니다')));
    t.flipY = false; t.colorSpace = THREE.NoColorSpace;
    if (nearest) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
    else { t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }
  function buildPalette() {
    const n = DIDS.length + 1;
    palData = new Uint8Array(n * 2 * 4);
    DIDS.forEach((id, k) => {
      const D = DG[id], o = (n + k + 1) * 4;
      palData[o] = ZK.indexOf(D.z) * 20 + 10; palData[o + 1] = UK.indexOf(D.u) + 1;
    });
    palTex = new THREE.DataTexture(palData, n, 2, THREE.RGBAFormat);
    palTex.magFilter = palTex.minFilter = THREE.NearestFilter; palTex.needsUpdate = true;
    return n;
  }
  // 집·성곽·배·나무
  const rnd = (s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(9137);
  function makeInst(geo, color, list, opt) {
    const m = new THREE.MeshLambertMaterial({color: 0xffffff, side: (opt && opt.side) || THREE.FrontSide});
    const im = new THREE.InstancedMesh(geo, m, list.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.r || 0, 0); o.scale.set(p.sx || p.s, p.sy || p.s, p.sz || p.s); o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      const v = p.v || 0; c.setRGB(color[0] * (1 + v), color[1] * (1 + v), color[2] * (1 + v)); im.setColorAt(i, c);
    });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    return im;
  }
  const BIG = ['한성', '개성', '평양', '공주', '전주', '대구', '원주', '해주', '함흥', '경주', '상주', '진주', '나주', '충주', '청주', '강릉', '안동', '의주', '수원', '동래', '광주', '영흥', '경성', '길주', '안주', '황주'];
  function buildSettlements() {
    const bodies = [], giwa = [], choga = [], walls = [], piers = [], hulls = [], sails = [], halls = [], hallRoofs = [];
    const cap = DG[CAPITAL];
    const flat = (x, y) => { const e = elev(x, y); return e > 0 && e < 900 && Math.abs(elev(x + 0.6, y) - e) + Math.abs(elev(x, y + 0.6) - e) < 60; };
    const towns = [];
    DIDS.forEach(id => {
      const D = DG[id];
      const big = BIG.includes(D.n), isCap = id === CAPITAL;
      const n = isCap ? 70 : big ? 22 : 7 + Math.min(6, Math.round(D.a / 140));
      const R = isCap ? 4.2 : big ? 2.3 : 1.3;
      const ang = rnd() * Math.PI;
      let placed = 0;
      for (let t = 0; t < n * 6 && placed < n; t++) {
        const a = rnd() * Math.PI * 2, rr = R * Math.sqrt(rnd());
        const x = D.lx + Math.cos(a) * rr, y = D.ly + Math.sin(a) * rr;
        if (!flat(x, y) || ridAt(x, y) !== IDX[id]) continue;
        if (isCap && Math.hypot(x - D.lx, y - D.ly) < 1.1) continue;
        const h = hAt(x, y), s = (isCap ? 0.34 : 0.32) * (0.8 + rnd() * 0.4);
        const rich = isCap ? rnd() < 0.75 : big ? rnd() < 0.45 : rnd() < 0.22;
        const r = ang + (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.25;
        bodies.push({x, y: h, z: y, r, sx: s * 1.6, sy: s * 0.75, sz: s, v: (rnd() - 0.5) * 0.1});
        if (rich) giwa.push({x, y: h + s * 0.75, z: y, r, sx: s * 1.6 * 1.3, sy: s * 0.85, sz: s * 1.45, v: (rnd() - 0.5) * 0.15});
        else choga.push({x, y: h + s * 0.7, z: y, r, sx: s * 1.45, sy: s * 0.7, sz: s * 1.0, v: (rnd() - 0.5) * 0.2});
        placed++;
      }
      if (big || isCap) walls.push({x: D.lx, y: hAt(D.lx, D.ly) - 0.15, z: D.ly, sx: R + 0.35, sy: isCap ? 0.42 : 0.32, sz: R + 0.35, r: 0});
      if (isCap || big) towns.push({x: D.lx, y: D.ly, s: isCap ? 1.6 : 0.95});
      // 포구: 고을 가까이에 바다가 있으면 배를 띄운다
      let best = null;
      for (let k = 0; k < 40 && !isCap; k++) {
        const a = k / 40 * Math.PI * 2, rr0 = 2.2;
        for (let rr = rr0; rr < 7; rr += 0.7) {
          const x = D.lx + Math.cos(a) * rr, y = D.ly + Math.sin(a) * rr;
          if (elev(x, y) < -4 && !landAt(x, y)) { if (!best || rr < best.d) best = {x, y, d: rr, a}; break; }
        }
      }
      if (best) {
        const nb = big ? 4 : 1 + Math.floor(rnd() * 2.5);
        piers.push({x: best.x - Math.cos(best.a) * 0.4, y: 0.02, z: best.y - Math.sin(best.a) * 0.4, r: -best.a, sx: 1.1, sy: 0.08, sz: 0.16});
        for (let b = 0; b < nb; b++) {
          const x = best.x + Math.cos(best.a) * (0.4 + rnd() * 1.6) + (rnd() - 0.5) * 1.6, y = best.y + Math.sin(best.a) * (0.4 + rnd() * 1.6) + (rnd() - 0.5) * 1.6;
          if (landAt(x, y)) continue;
          boats.push({x, z: y, r: rnd() * Math.PI * 2, ph: rnd() * 6.3, s: 0.6 + rnd() * 0.25, drift: (rnd() - 0.5) * 0.15});
        }
      }
    });
    // 궁궐(도성 한가운데)
    const ch = hAt(cap.lx, cap.ly);
    halls.push({x: cap.lx, y: ch, z: cap.ly - 0.3, r: 0, sx: 1.4, sy: 0.55, sz: 0.7});
    hallRoofs.push({x: cap.lx, y: ch + 0.55, z: cap.ly - 0.3, r: 0, sx: 1.9, sy: 0.6, sz: 1.05});
    hallRoofs.push({x: cap.lx, y: ch + 0.98, z: cap.ly - 0.3, r: 0, sx: 1.4, sy: 0.45, sz: 0.75});
    halls.push({x: cap.lx, y: ch, z: cap.ly + 0.75, r: 0, sx: 0.7, sy: 0.4, sz: 0.4});
    hallRoofs.push({x: cap.lx, y: ch + 0.4, z: cap.ly + 0.75, r: 0, sx: 0.95, sy: 0.38, sz: 0.6});

    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const hip = new THREE.ConeGeometry(0.72, 1, 4, 1); hip.rotateY(Math.PI / 4); hip.translate(0, 0.5, 0); hip.scale(1, 1, 0.72);
    const dome = new THREE.SphereGeometry(0.62, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    const ring = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); ring.translate(0, 0.5, 0);
    const g = new THREE.Group();
    g.add(makeInst(box, [0.84, 0.78, 0.66], bodies));
    g.add(makeInst(hip, [0.34, 0.37, 0.42], giwa));
    g.add(makeInst(dome, [0.8, 0.68, 0.44], choga));
    g.add(makeInst(ring, [0.78, 0.74, 0.66], walls));
    g.add(makeInst(box, [0.42, 0.3, 0.2], piers));
    g.add(makeInst(box, [0.72, 0.2, 0.16], halls));
    g.add(makeInst(hip, [0.2, 0.24, 0.26], hallRoofs));
    // 배: 매 장면 흔들리므로 행렬을 따로 고친다
    const hull = new THREE.BoxGeometry(1, 0.22, 0.34); hull.translate(0, 0.08, 0);
    const sail = new THREE.BufferGeometry(); sail.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0.18, 0, 0, 0.95, 0, 0.42, 0.22, 0]), 3)); sail.computeVertexNormals();
    boatMesh = [makeInst(hull, [0.42, 0.3, 0.2], boats.map(b => ({x: b.x, y: 0, z: b.z, s: b.s}))), makeInst(sail, [0.92, 0.88, 0.78], boats.map(b => ({x: b.x, y: 0, z: b.z, s: b.s})), {side: THREE.DoubleSide})];
    boatMesh.forEach(m => g.add(m));
    return {g, towns};
  }
  // 숲 무리를 만드는 부드러운 잡음(0~1)
  function vnoise(x, y) {
    const h = (i, j) => { let n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, sa = a * a * (3 - 2 * a), sb = b * b * (3 - 2 * b);
    return (h(i, j) * (1 - sa) + h(i + 1, j) * sa) * (1 - sb) + (h(i, j + 1) * (1 - sa) + h(i + 1, j + 1) * sa) * sb;
  }
  function buildTrees(towns) {
    const N = small() ? 14000 : 42000, list = [];
    for (let t = 0; t < N * 3 && list.length < N; t++) {
      const x = 0 + rnd() * 560, y = 0 + rnd() * 1010;
      if (!ridAt(x, y)) continue;
      const e = elev(x, y); if (e < 90 || e > 2100) continue;
      const sl = Math.abs(elev(x + 0.8, y) - e) + Math.abs(elev(x, y + 0.8) - e);
      const fo = vnoise(x / 9, y / 9) * 0.65 + vnoise(x / 3, y / 3) * 0.35;
      if (rnd() > Math.min(1, (0.1 + e / 1000 + sl / 140) * Math.max(0, fo - 0.32) * 3.2)) continue;
      if (towns.some(q => Math.abs(q.x - x) < 3 * q.s && Math.abs(q.y - y) < 3 * q.s)) continue;
      // 한 자리에 몇 그루씩 모여 숲을 이룬다
      const nn = 2 + Math.floor(rnd() * 5);
      for (let k = 0; k < nn; k++) {
        const tx = x + (rnd() - 0.5) * 1.4, ty = y + (rnd() - 0.5) * 1.4;
        if (!ridAt(tx, ty) || elev(tx, ty) < 60) continue;
        const s = 0.75 + rnd() * 0.6;
        list.push({x: tx, y: hAt(tx, ty) - 0.05, z: ty, s, sy: s * (1 + rnd() * 0.5), r: rnd() * 6, v: (rnd() - 0.5) * 0.4 - (e > 1200 ? 0.2 : 0)});
      }
    }
    const cone = new THREE.ConeGeometry(0.2, 0.75, 5); cone.translate(0, 0.42, 0);
    treeMesh = makeInst(cone, [0.3, 0.46, 0.24], list);
    return treeMesh;
  }

  async function init() {
    if (!T) throw new Error('지형 자료가 없습니다');
    const ri = await loadData();
    renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
    THREE.ColorManagement.enabled = false;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 2));
    canvas = renderer.domElement; canvas.className = 'm3-canvas';
    scene = new THREE.Scene();
    const haze = new THREE.Color(0x3a4d5c);
    scene.background = haze.clone();
    camera = new THREE.PerspectiveCamera(FOV, 1, 1, 6000);
    const palW = buildPalette();
    const U = {
      tRel: {value: tex(small() ? 'img/terrain/relief_s.webp' : 'img/terrain/relief.webp')}, tWide: {value: tex('img/terrain/wide.webp')},
      tId: {value: tex('img/terrain/regionid.png', true)}, tPal: {value: palTex}, tLand: {value: tex('img/terrain/landmask.png')},
      ext: {value: new THREE.Vector4(T.x0, T.y0, T.x1, T.y1)}, wext: {value: new THREE.Vector4(T.wide[0], T.wide[1], T.wide[2], T.wide[3])},
      idSz: {value: new THREE.Vector2(ri.width, ri.height)}, palW: {value: palW}, tint: {value: 0.4}, sel: {value: 0}, hov: {value: 0}, time: {value: 0}, detail: {value: 1},
      tHi: {value: null}, hiOn: {value: 0}, hext: {value: new THREE.Vector4(0, 0, 1, 1)}, tNoise: {value: noiseTex()},
      fogN: {value: 800}, fogF: {value: 3000}, haze: {value: haze}, sun: {value: new THREE.Vector3(-0.55, 0.72, -0.42).normalize()}
    };
    mat = new THREE.ShaderMaterial({uniforms: U, vertexShader: VS, fragmentShader: FS, extensions: {derivatives: true}});
    matW = new THREE.ShaderMaterial({uniforms: Object.assign({}, U, {detail: {value: 0}}), vertexShader: VS, fragmentShader: FS, depthWrite: false, extensions: {derivatives: true}});
    // 먼 바탕(평평): 자세한 지형보다 먼저, 깊이를 쓰지 않고 그린다
    const wg = new THREE.PlaneGeometry(T.wide[2] - T.wide[0], T.wide[3] - T.wide[1], 1, 1); wg.rotateX(-Math.PI / 2);
    wg.translate((T.wide[0] + T.wide[2]) / 2, -0.02, (T.wide[1] + T.wide[3]) / 2);
    const wide = new THREE.Mesh(wg, matW); wide.renderOrder = -1;
    scene.add(wide);
    scene.add(buildTerrain());
    lineRes.value = new THREE.Vector2(1, 1);
    buildLines(U.tLand.value).forEach(m => scene.add(m));
    const {g, towns} = buildSettlements();
    scene.add(g);
    scene.add(buildTrees(towns));
    // r155 이후 빛 세기는 물리 단위라 예전 값의 π배쯤 준다
    scene.add(new THREE.HemisphereLight(0xdde6ee, 0x5a5040, 2.3));
    const dl = new THREE.DirectionalLight(0xfff1dc, 2.6); dl.position.set(-0.55, 0.72, -0.42); scene.add(dl);
    buildLabels();
    await Promise.all(texWait); // 그림이 다 와야 색·경계가 바르게 보인다
  }

  /* ── 화면 위 글자·표식 ── */
  function buildLabels() {
    labLayer = document.createElement('div'); labLayer.className = 'm3-labs';
    mkLayer = document.createElement('div'); mkLayer.className = 'm3-mks';
    const mk = (list, x, y, nm, cls, a, b, id) => { const e = document.createElement('span'); e.className = 'm3-lab ' + cls; e.textContent = nm; e.style.display = 'none'; labLayer.appendChild(e); list.push({e, x, y, len: nm.length, a, b, id, h: hAt(x, y)}); };
    MAP.dongs.forEach(d => { const id = 'd' + d[0], b = cb.box(id); mk(labels.d, d[4], d[5], d[1], 'dl', d[6], b, id); });
    for (const id in MAP.units) { const R = MAP.units[id], p = R.n.split(' '); mk(labels.u, R.lx, R.ly, p.length > 1 ? p[p.length - 1] : R.n.replace(/\(.*\)/, ''), 'ul', R.a, R.b, id); }
    for (const id in MAP.zones) { const Z = MAP.zones[id]; mk(labels.z, Z.lx, Z.ly, Z.n.length > 7 ? Z.n.split('·')[0] : Z.n, 'zl', (Z.b[2] - Z.b[0]) * (Z.b[3] - Z.b[1]), Z.b, id); }
  }
  const v3 = () => new THREE.Vector3();
  let _v = null;
  function proj(x, y, z) {
    _v = _v || v3(); _v.set(x, y, z).project(camera);
    if (_v.z > 1 || _v.z < -1) return null;
    return [(_v.x + 1) / 2 * canvas.clientWidth, (1 - _v.y) / 2 * canvas.clientHeight];
  }
  function upp() { return 2 * cam.d * Math.tan(FOV / 2 * Math.PI / 180) / Math.max(1, canvas.clientHeight); } // 화면 1px당 지도 단위(초점 부근)
  function level() { const u = upp(); return u < 0.12 ? 2 : u < 0.42 ? 1 : 0; }
  function placeLabels() {
    const lv = level(), u = upp(), W = canvas.clientWidth, Hh = canvas.clientHeight, placed = [];
    const run = (list, show, minW) => list.slice().sort((A, B) => B.a - A.a).forEach(L => {
      let ok = show && (L.b[2] - L.b[0]) / u > L.len * minW, p = null;
      if (ok) { p = proj(L.x, L.h + 0.8, L.y); ok = !!p; }
      if (ok) {
        const w = L.len * 12 + 6, h = 16, x = p[0] - w / 2, y = p[1] - h / 2;
        ok = x + w > 0 && x < W && y + h > 0 && y < Hh && !placed.some(q => x < q[0] + q[2] && q[0] < x + w && y < q[1] + q[3] && q[1] < y + h);
        if (ok) { placed.push([x, y, w, h]); L.e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`; }
      }
      if (L._d !== ok) { L.e.style.display = ok ? '' : 'none'; L._d = ok; }
    });
    run(labels.z, lv === 0, 4); run(labels.u, lv === 1, 4); run(labels.d, lv === 2, 3.2);
  }
  function placeMarks() {
    mkLayer.textContent = '';
    if (!lastPaint) return;
    const groups = cb.group(lastPaint[2], level());
    groups.forEach(G => {
      const p = proj(G.x, hAt(G.x, G.y) + 1.2, G.y); if (!p) return;
      const d = document.createElement('div'); d.className = 'm3-mk';
      d.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`;
      d.innerHTML = G.L.map(m => `<span class="m3-mi ${m.cls}" title="${(m.t || '').replace(/"/g, '&quot;')}"><svg viewBox="0 0 24 24">${ICON_PATHS[m.ic] || ''}</svg>${m.n > 1 ? `<b>${m.n}</b>` : ''}</span>`).join('');
      mkLayer.appendChild(d);
    });
  }

  /* ── 사진기 ── */
  const D_MIN = 20, D_MAX = 1350;
  function pitch() { const t = Math.max(0, Math.min(1, Math.log(cam.d / D_MIN) / Math.log(D_MAX / D_MIN))); return (36 + t * 26) * Math.PI / 180; }
  function applyCam() {
    cam.d = Math.max(D_MIN, Math.min(D_MAX, cam.d));
    cam.x = Math.max(-40, Math.min(MAP.w + 40, cam.x)); cam.z = Math.max(-40, Math.min(MAP.h + 40, cam.z));
    const p = pitch(), ty = Math.max(0, hAt(cam.x, cam.z)) * 0.8;
    camera.position.set(cam.x + Math.sin(cam.yaw) * Math.cos(p) * cam.d, ty + Math.sin(p) * cam.d, cam.z + Math.cos(cam.yaw) * Math.cos(p) * cam.d);
    camera.near = Math.max(0.3, cam.d * 0.02); camera.far = cam.d * 6 + 2500;
    camera.lookAt(cam.x, ty, cam.z); camera.updateProjectionMatrix();
    mat.uniforms.fogN.value = matW.uniforms.fogN.value = cam.d * 1.6 + 200;
    mat.uniforms.fogF.value = matW.uniforms.fogF.value = cam.d * 4.5 + 900;
    if (treeMesh) treeMesh.visible = cam.d < 320;
    if (lines) { const far = Math.min(1, cam.d / 900); lines.u.material.uniforms.alpha.value = 0.62 - far * 0.25; lines.d.visible = cam.d < 140; }
    dirty = true;
  }
  function resize() {
    if (!renderer) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (w < 2 || h < 2) return; // 패널에 가려 지도가 숨었을 때
    renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h);
    lineRes.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); applyCam();
  }
  // 화면 점 → 땅 위 지도 좌표(고도 격자를 따라 광선을 걷는다)
  const _r = {o: null, d: null};
  function groundAt(cx, cy) {
    const rc = canvas.getBoundingClientRect();
    const nx = (cx - rc.left) / rc.width * 2 - 1, ny = -((cy - rc.top) / rc.height * 2 - 1);
    const o = camera.position.clone(), d = new THREE.Vector3(nx, ny, 0.5).unproject(camera).sub(o).normalize();
    if (d.y >= -0.001) return null;
    const tMax = (o.y + 1) / -d.y;
    let step = Math.max(0.25, cam.d / 300), prev = 0;
    for (let t = 0; t < tMax + step; t += step) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y <= hAt(x, z)) { // 이분법으로 다듬는다
        let a = prev, b = t;
        for (let k = 0; k < 10; k++) { const m = (a + b) / 2, yy = o.y + d.y * m; if (yy <= hAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
        return [o.x + d.x * b, o.z + d.z * b];
      }
      prev = t;
    }
    const t = o.y / -d.y; return [o.x + d.x * t, o.z + d.z * t];
  }
  function planeAt(cx, cy, y0) {
    const rc = canvas.getBoundingClientRect();
    const nx = (cx - rc.left) / rc.width * 2 - 1, ny = -((cy - rc.top) / rc.height * 2 - 1);
    const o = camera.position, d = new THREE.Vector3(nx, ny, 0.5).unproject(camera).sub(o).normalize();
    if (d.y >= -0.01) return null;
    const t = (o.y - y0) / -d.y; return [o.x + d.x * t, o.z + d.z * t];
  }
  function tween(to, ms) {
    const from = {x: cam.x, z: cam.z, d: cam.d}, s = performance.now();
    anim = now => {
      const k = Math.min(1, (now - s) / (ms || 500)), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      cam.x = from.x + (to.x - from.x) * e; cam.z = from.z + (to.z - from.z) * e;
      cam.d = Math.exp(Math.log(from.d) + (Math.log(to.d) - Math.log(from.d)) * e);
      applyCam(); if (k >= 1) anim = null;
    };
  }
  function distFor(w) { return w / (2 * Math.tan(FOV / 2 * Math.PI / 180) * Math.max(0.4, camera.aspect)); }
  function focus(id, k) {
    const b = cb.box(id); if (!b) return;
    const [x0, y0, x1, y1] = b, w = Math.max((x1 - x0) * 2.6, k || (DG[id] ? 60 : 240));
    tween({x: (x0 + x1) / 2, z: (y0 + y1) / 2, d: distFor(w)});
  }
  function reset() {
    const p = 62 * Math.PI / 180, need = MAP.h * 0.98 * Math.sin(p) / (2 * Math.tan(FOV / 2 * Math.PI / 180));
    tween({x: MAP.w / 2, z: MAP.h / 2 + 20, d: Math.max(need, distFor(MAP.w * 1.05))}, 600);
  }
  function zoomBy(f) { tween({x: cam.x, z: cam.z, d: cam.d * f}, 260); }

  function bindInput() {
    const pts = new Map();
    let drag = null, moved = 0, pinch0 = null;
    canvas.addEventListener('wheel', e => {
      e.preventDefault(); anim = null;
      const f = e.deltaY > 0 ? 1.15 : 1 / 1.15, g = planeAt(e.clientX, e.clientY, Math.max(0, hAt(cam.x, cam.z)) * 0.8);
      const d1 = Math.max(D_MIN, Math.min(D_MAX, cam.d * f)), k = 1 - d1 / cam.d;
      if (g) { cam.x += (g[0] - cam.x) * k; cam.z += (g[1] - cam.z) * k; }
      cam.d = d1; applyCam();
    }, {passive: false});
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId); anim = null;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) { drag = {x: e.clientX, y: e.clientY, cx: cam.x, cz: cam.z, yaw: cam.yaw, rot: e.button === 2 || e.ctrlKey, y0: Math.max(0, hAt(cam.x, cam.z)) * 0.8}; drag.g = planeAt(e.clientX, e.clientY, drag.y0); moved = 0; }
      if (pts.size === 2) { const a = [...pts.values()]; pinch0 = {d: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), cd: cam.d}; drag = null; }
    });
    canvas.addEventListener('pointermove', e => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && pinch0) {
        const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
        cam.d = pinch0.cd * pinch0.d / Math.max(10, d); applyCam(); moved = 99; return;
      }
      if (drag) {
        moved = Math.max(moved, Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y));
        if (moved <= 4) return;
        if (drag.rot) { cam.yaw = drag.yaw - (e.clientX - drag.x) * 0.006; applyCam(); return; }
        if (!drag.g) return;
        // 처음 잡은 땅이 손가락 밑에 계속 있도록
        const save = [cam.x, cam.z]; cam.x = drag.cx; cam.z = drag.cz; applyCam();
        const g = planeAt(e.clientX, e.clientY, drag.y0);
        if (g) { cam.x = drag.cx + drag.g[0] - g[0]; cam.z = drag.cz + drag.g[1] - g[1]; } else { cam.x = save[0]; cam.z = save[1]; }
        applyCam();
      } else if (e.pointerType === 'mouse') hover(e);
    });
    const end = e => {
      const wasTap = drag && moved <= 4 && pts.size === 1;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch0 = null;
      if (wasTap) { const g = groundAt(e.clientX, e.clientY); const k = g ? ridAt(g[0], g[1]) : 0; if (k && cb.pick) cb.pick(DIDS[k - 1], level()); }
      if (!pts.size) drag = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', e => { pts.delete(e.pointerId); drag = null; pinch0 = null; });
    canvas.addEventListener('pointerleave', () => { tip.hidden = true; setHov(0); });
    window.addEventListener('resize', () => { if (on) resize(); });
  }
  function setHov(k) { if (hovId !== k) { hovId = k; mat.uniforms.hov.value = k; dirty = true; } }
  function hover(e) {
    const g = groundAt(e.clientX, e.clientY), k = g ? ridAt(g[0], g[1]) : 0;
    setHov(k);
    const tipFn = lastPaint && lastPaint[3];
    if (!k || !tipFn) { tip.hidden = true; return; }
    tip.innerHTML = tipFn(DIDS[k - 1], level()); tip.hidden = false;
    const r = host.getBoundingClientRect();
    let x = e.clientX - r.left + 14, y = e.clientY - r.top + 12;
    if (x + 240 > r.width) x = e.clientX - r.left - 250;
    if (y + 130 > r.height) y = e.clientY - r.top - 130;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }

  /* ── 색칠 ── */
  let _cx = null;
  function toRGB(s) {
    if (!_cx) _cx = document.createElement('canvas').getContext('2d');
    _cx.fillStyle = '#000'; _cx.fillStyle = s; const v = _cx.fillStyle;
    if (v[0] === '#') return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
    const m = v.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2]] : [128, 128, 128];
  }
  function paint(colorOf, selected, marks, tipf) {
    lastPaint = [colorOf, selected, marks, tipf];
    if (!renderer) return;
    const cache = {}; let key = '';
    DIDS.forEach((id, k) => {
      const c = colorOf(id), o = (k + 1) * 4, f = cache[c.fill] || (cache[c.fill] = toRGB(c.fill));
      palData[o] = f[0]; palData[o + 1] = f[1]; palData[o + 2] = f[2]; palData[o + 3] = 255;
      palData[(DIDS.length + 1 + k + 1) * 4 + 2] = c.hatch ? 255 : 0;
      key += c.fill + (c.hatch ? 'h' : '');
    });
    if (key !== palKey) { palKey = key; palTex.needsUpdate = true; }
    selId = IDX[selected] || 0; mat.uniforms.sel.value = selId;
    placeMarks(); dirty = true;
  }

  /* ── 열고 닫기 ── */
  function frame(now) {
    if (!on) return;
    requestAnimationFrame(frame);
    if (document.hidden || canvas.clientWidth < 2) return;
    if (anim) anim(now);
    if (dirty || anim) hiUpdate(now);
    // 움직임이 없으면 물결만 초당 30장 정도로 그린다
    if (!dirty && !anim && now - lastDraw < 32) return;
    lastDraw = now;
    const t = (now - t0) / 1000;
    mat.uniforms.time.value = matW.uniforms.time.value = t;
    // 배가 물결에 흔들린다(가까이 볼 때만 고친다)
    if (cam.d < 400 && boats.length) {
      const o = new THREE.Object3D();
      boats.forEach((b, i) => {
        o.position.set(b.x + Math.sin(t * 0.05 + b.ph) * b.drift * 4, Math.sin(t * 1.6 + b.ph) * 0.03, b.z + Math.cos(t * 0.05 + b.ph) * b.drift * 4);
        o.rotation.set(Math.sin(t * 1.3 + b.ph) * 0.08, b.r, Math.sin(t * 1.1 + b.ph * 1.7) * 0.06); o.scale.setScalar(b.s); o.updateMatrix();
        boatMesh[0].setMatrixAt(i, o.matrix); boatMesh[1].setMatrixAt(i, o.matrix);
      });
      boatMesh[0].instanceMatrix.needsUpdate = boatMesh[1].instanceMatrix.needsUpdate = true;
    }
    renderer.render(scene, camera);
    if (dirty) { placeLabels(); placeMarks(); dirty = false; }
  }
  async function open(h, callbacks) {
    host = h; cb = callbacks;
    if (!T) throw new Error('지형 자료가 없습니다');
    if (!supported()) throw new Error('이 기기에서는 WebGL을 쓸 수 없어 입체 지도를 열 수 없습니다');
    if (!wrap) {
      wrap = document.createElement('div'); wrap.className = 'm3';
      const wait = document.createElement('div'); wait.className = 'm3-wait'; wait.textContent = '입체 지도를 그리는 중…';
      wrap.appendChild(wait); host.appendChild(wrap);
      ready = ready || init();
      try { await ready; } catch (err) { wrap.remove(); wrap = null; ready = null; throw err; }
      wait.remove();
      wrap.appendChild(canvas); wrap.appendChild(labLayer); wrap.appendChild(mkLayer);
      const vig = document.createElement('div'); vig.className = 'm3-vig'; wrap.appendChild(vig);
      tip = document.createElement('div'); tip.className = 'map-tip'; tip.hidden = true; wrap.appendChild(tip);
      bindInput();
      cam.d = D_MAX;
    }
    wrap.hidden = false; on = true; t0 = t0 || performance.now();
    resize();
    // 평면 지도에서 보던 곳을 이어서 본다(전체를 보고 있었다면 처음 모습으로)
    const v = cb.view && cb.view();
    if (v && v.w < MAP.w * 0.9) lookAt(v.x, v.y, v.w); else reset();
    if (lastPaint) paint.apply(null, lastPaint);
    requestAnimationFrame(frame);
  }
  function close() { on = false; if (wrap) wrap.hidden = true; if (tip) tip.hidden = true; }
  // 평면 지도에서 보던 곳을 이어서 본다
  function lookAt(x, y, w) { anim = null; cam.x = x; cam.z = y; cam.d = distFor(w); if (camera) applyCam(); }
  function view() { return {x: cam.x, y: cam.z, w: cam.d * 2 * Math.tan(FOV / 2 * Math.PI / 180) * (camera ? camera.aspect : 1)}; }
  return {open, close, paint, focus, reset, zoomBy, level, lookAt, view, isOn: () => on, supported, _cam: cam};
})();
