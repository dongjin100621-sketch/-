'use strict';
/* 위성 지구본 (WebGL)
   Sentinel-2 cloudless 영상 타일(웹 메르카토르, 256px, 최대 z14 ≈ 10m/화소)을
   정사영 지구본 위에 입혀 그린다. 타일마다 작은 격자 메시를 만들어 CPU에서 투영하고
   (배정밀도 → 깊게 확대해도 흔들림 없음), 색 보정은 조각 셰이더에서 한다.
   - 화면 해상도에 맞는 확대 단계만 받아 오고, 받는 중에는 이미 받은 상위 타일로 먼저 채운다.
   - 색 보정: 'winter'(참고 사진: 적갈색 산지·청록 물) / 'natural'(원본) */
const Globe = (() => {
  const TILE_URL = (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/${z}/${y}/${x}.jpg`;
  const MAX_Z = 14;            // 원본 해상도 한계(이보다 깊은 단계는 같은 영상을 늘린 것)
  const S = 600;               // 조각 좌표계 한 변
  const MAX_TEX = 420;         // GPU에 들고 있을 타일 수
  const MAX_LOADS = 10;        // 동시에 받는 타일 수
  const D2R = Math.PI / 180;

  let gl, canvas, prog, loc, buf, ibuf, extAniso;
  let grade = 1;               // 1 = 겨울 톤 보정, 0 = 원본
  const tiles = new Map();     // key → {tex, z, x, y, used, state}
  let queue = [], loading = 0, frame = 0, needDraw = false, lastView = null, onLoadCb = null;

  const VS = `
    attribute vec2 aPos; attribute vec2 aUV; attribute float aCos;
    varying vec2 vUV; varying float vCos;
    void main() { vUV = aUV; vCos = aCos; gl_Position = vec4(aPos, 0.0, 1.0); }`;
  // 색 보정: 식생(초록)은 밝기 결을 살린 채 적갈색으로, 물(파랑 비율이 높고 어두움)은 청록으로
  const FS = `
    precision mediump float;
    varying vec2 vUV; varying float vCos;
    uniform sampler2D uTex; uniform float uGrade; uniform vec3 uSolid; uniform float uUseSolid;
    void main() {
      if (vCos < 0.0) discard;
      vec3 c = uUseSolid > 0.5 ? uSolid : texture2D(uTex, vUV).rgb;
      if (uGrade > 0.5 && uUseSolid < 0.5) {
        float lum = dot(c, vec3(0.3, 0.59, 0.11));
        vec3 base = pow(c, vec3(0.66));
        float q = (c.b - 0.6 * c.g) / (c.g + 0.03);
        float water = smoothstep(0.0, 0.16, q) * smoothstep(0.28, 0.12, lum) * step(c.r, c.g);   // 붉은 그늘(협곡)은 물이 아님
        float veg = smoothstep(0.005, 0.07, c.g - max(c.r, c.b)) * (1.0 - water);
        float lb = pow(lum, 0.6) * 1.08;
        vec3 vegc = vec3(1.16, 0.86, 0.72) * lb;
        vec3 o = mix(base, vegc, 0.85 * veg);
        vec3 teal = vec3(0.19, 0.43, 0.45) + (lum - 0.12) * vec3(1.3, 1.25, 1.0);
        o = mix(o, teal, 0.9 * water);
        c = clamp((o - 0.5) * 1.05 + 0.5, 0.0, 1.0);
      }
      float shade = 0.72 + 0.28 * sqrt(max(vCos, 0.0));   // 지구 가장자리를 살짝 어둡게
      gl_FragColor = vec4(c * shade, 1.0);
    }`;

  function compile(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function init(cv, opts = {}) {
    canvas = cv;
    gl = cv.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return false;
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    loc = {
      aPos: gl.getAttribLocation(prog, 'aPos'), aUV: gl.getAttribLocation(prog, 'aUV'), aCos: gl.getAttribLocation(prog, 'aCos'),
      uTex: gl.getUniformLocation(prog, 'uTex'), uGrade: gl.getUniformLocation(prog, 'uGrade'),
      uSolid: gl.getUniformLocation(prog, 'uSolid'), uUseSolid: gl.getUniformLocation(prog, 'uUseSolid')
    };
    buf = gl.createBuffer(); ibuf = gl.createBuffer();
    extAniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    onLoadCb = opts.onTile || null;
    resize();
    if (window.ResizeObserver) new ResizeObserver(() => { resize(); request(); }).observe(cv);
    // 가장 낮은 단계(전 세계 16장)는 미리 받아 둔다: 언제나 바탕으로 쓸 수 있게
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) want(2, x, y, -1);
    pump();
    return true;
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round((r.width || 600) * dpr));
    if (canvas.width !== w) { canvas.width = w; canvas.height = w; }
  }

  /* ---------- 타일 받기 ---------- */
  const key = (z, x, y) => z + '/' + x + '/' + y;
  function want(z, x, y, pri) {
    const k = key(z, x, y);
    let t = tiles.get(k);
    if (t) { t.used = frame; if (t.state === 'queued') t.pri = Math.min(t.pri, pri); return t; }
    t = { z, x, y, state: 'queued', used: frame, pri, tex: null };
    tiles.set(k, t); queue.push(t);
    return t;
  }
  function pump() {
    queue = queue.filter(t => t.state === 'queued');
    queue.sort((a, b) => a.pri - b.pri);
    while (loading < MAX_LOADS && queue.length) {
      const t = queue.shift();
      // 화면에서 벗어난 지 오래된 요청은 버린다
      if (t.pri >= 0 && frame - t.used > 2) { tiles.delete(key(t.z, t.x, t.y)); continue; }
      t.state = 'loading'; loading++;
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => {
        loading--;
        t.tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        t.state = 'ready';
        evict();
        request();
        if (onLoadCb) onLoadCb();
        pump();
      };
      im.onerror = () => { loading--; t.state = 'failed'; pump(); };
      im.src = TILE_URL(t.z, t.x, t.y);
    }
  }
  function evict() {
    const ready = [...tiles.values()].filter(t => t.state === 'ready' && t.z > 2);
    if (ready.length <= MAX_TEX) return;
    ready.sort((a, b) => a.used - b.used);
    for (let i = 0; i < ready.length - MAX_TEX; i++) {
      gl.deleteTexture(ready[i].tex);
      tiles.delete(key(ready[i].z, ready[i].x, ready[i].y));
    }
  }
  const ready = (z, x, y) => { const t = tiles.get(key(z, x, y)); return t && t.state === 'ready' ? t : null; };

  /* ---------- 투영 ---------- */
  // 정사영: 경위도(도) → 조각 좌표(0~600)와 cos c(앞면이면 양수)
  function makeProj(v) {
    const l0 = v.c[0] * D2R, p0 = v.c[1] * D2R, sp0 = Math.sin(p0), cp0 = Math.cos(p0), s = v.s;
    return (lon, lat, out) => {
      const l = lon * D2R - l0, p = lat * D2R;
      const cp = Math.cos(p), sp = Math.sin(p), cl = Math.cos(l);
      out[0] = S / 2 + s * cp * Math.sin(l);
      out[1] = S / 2 - s * (cp0 * sp - sp0 * cp * cl);
      out[2] = sp0 * sp + cp0 * cp * cl;
      return out;
    };
  }
  function makeInv(v) {
    const p0 = v.c[1] * D2R, sp = Math.sin(p0), cp = Math.cos(p0), s = v.s;
    return (px, py) => {
      const X = (px - S / 2) / s, Y = (S / 2 - py) / s, rr = X * X + Y * Y;
      if (rr > 1) return null;
      const cc = Math.sqrt(1 - rr);
      const lat = Math.asin(Math.max(-1, Math.min(1, cc * sp + Y * cp))) / D2R;
      let lon = v.c[0] + Math.atan2(X, cc * cp - Y * sp) / D2R;
      lon = ((lon + 540) % 360) - 180;
      return [lon, lat];
    };
  }
  const tileX = (lon, z) => Math.floor((lon + 180) / 360 * (1 << z));
  const tileY = (lat, z) => {
    const n = 1 << z, la = Math.max(-85.0511, Math.min(85.0511, lat)) * D2R;
    return Math.max(0, Math.min(n - 1, Math.floor((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n)));
  };
  const tileLat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / (1 << z)))) / D2R;

  /* ---------- 그리기 ---------- */
  function zoomFor(v) {
    // 화면 화소당 영상 화소가 1 정도가 되는 단계
    const px = v.s * canvas.width / S;                 // 캔버스 화소 / 라디안
    const cl = Math.max(0.05, Math.cos(v.c[1] * D2R));
    const z = Math.log2(px * 2 * Math.PI * cl / 256) - 0.2;
    return Math.max(2, Math.min(MAX_Z, Math.ceil(z)));
  }
  function visibleTiles(v, z) {
    const inv = makeInv(v), set = new Map(), n = 1 << z;
    if (z <= 3) { for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) set.set(key(z, x, y), [z, x, y]); return set; }
    const step = 24;
    for (let py = 0; py <= S; py += step) for (let px = 0; px <= S; px += step) {
      const g = inv(px, py); if (!g) continue;
      const tx = tileX(g[0], z), ty = tileY(g[1], z);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const x = (tx + dx + n) % n, y = ty + dy;
        if (y >= 0 && y < n) set.set(key(z, x, y), [z, x, y]);
      }
    }
    return set;
  }

  // 한 장의 타일(또는 상위 타일의 일부)을 격자 메시로 투영해 그린다
  const tmp = [0, 0, 0];
  function drawQuad(P, tex, lon0, lon1, latTop, latBot, mercTop, mercBot, u0, u1, v0, v1, segs, solid) {
    const N = segs + 1, verts = new Float32Array(N * N * 5);
    let i = 0, anyFront = false;
    for (let r = 0; r < N; r++) {
      const fy = r / segs;
      const my = mercTop + (mercBot - mercTop) * fy;                  // 메르카토르 y(0~1)는 선형 → 텍스처 v와 일치
      const lat = solid ? latTop + (latBot - latTop) * fy : Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) / D2R;
      for (let c = 0; c < N; c++) {
        const fx = c / segs, lon = lon0 + (lon1 - lon0) * fx;
        P(lon, lat, tmp);
        if (tmp[2] > 0) anyFront = true;
        verts[i++] = tmp[0] / S * 2 - 1; verts[i++] = 1 - tmp[1] / S * 2;
        verts[i++] = u0 + (u1 - u0) * fx; verts[i++] = v0 + (v1 - v0) * fy;
        verts[i++] = tmp[2];
      }
    }
    if (!anyFront) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STREAM_DRAW);
    gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 20, 8);
    gl.vertexAttribPointer(loc.aCos, 1, gl.FLOAT, false, 20, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexFor(segs));
    if (solid) { gl.uniform1f(loc.uUseSolid, 1); gl.uniform3fv(loc.uSolid, solid); }
    else { gl.uniform1f(loc.uUseSolid, 0); gl.bindTexture(gl.TEXTURE_2D, tex); }
    gl.drawElements(gl.TRIANGLES, segs * segs * 6, gl.UNSIGNED_SHORT, 0);
  }
  const idxCache = {};
  function indexFor(segs) {
    if (idxCache[segs]) return idxCache[segs];
    const N = segs + 1, a = new Uint16Array(segs * segs * 6); let i = 0;
    for (let r = 0; r < segs; r++) for (let c = 0; c < segs; c++) {
      const p = r * N + c;
      a[i++] = p; a[i++] = p + 1; a[i++] = p + N; a[i++] = p + 1; a[i++] = p + N + 1; a[i++] = p + N;
    }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW);
    return (idxCache[segs] = b);
  }
  const segsFor = z => Math.max(4, 32 >> Math.max(0, z - 1));

  function drawTile(P, t, sub) {
    // sub: 상위 타일 t 안에서 그릴 하위 영역 [z, x, y] (없으면 타일 전체)
    const n = 1 << t.z;
    let u0 = 0, u1 = 1, v0 = 0, v1 = 1, x0 = t.x, x1 = t.x + 1, y0 = t.y, y1 = t.y + 1, nz = n, segs = segsFor(t.z);
    if (sub) {
      const k = 1 << (sub[0] - t.z);
      u0 = (sub[1] - t.x * k) / k; u1 = u0 + 1 / k; v0 = (sub[2] - t.y * k) / k; v1 = v0 + 1 / k;
      nz = 1 << sub[0]; x0 = sub[1]; x1 = sub[1] + 1; y0 = sub[2]; y1 = sub[2] + 1; segs = segsFor(sub[0]);
    }
    drawQuad(P, t.tex, x0 / nz * 360 - 180, x1 / nz * 360 - 180, 0, 0, y0 / nz, y1 / nz, u0, u1, v0, v1, segs, null);
  }

  function draw(v) {
    if (!gl) return;
    lastView = { c: v.c.slice(), s: v.s };
    frame++;
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(11 / 255, 18 / 255, 22 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.enableVertexAttribArray(loc.aPos); gl.enableVertexAttribArray(loc.aUV); gl.enableVertexAttribArray(loc.aCos);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(loc.uTex, 0); gl.uniform1f(loc.uGrade, grade);
    const P = makeProj(v);
    // 극지방(메르카토르 밖): 얼음색으로 채운 원판
    const ice = [0.90, 0.92, 0.93];
    drawQuad(P, null, -180, 180, 90, 85.05, 0, 0, 0, 0, 0, 0, 16, ice);
    drawQuad(P, null, -180, 180, -85.05, -90, 0, 0, 0, 0, 0, 0, 16, ice);

    const z = zoomFor(v);
    const need = visibleTiles(v, z);
    const cx = tileX(v.c[0], z), cy = tileY(v.c[1], z);
    const back = new Map(), front = [];
    for (const [k, [tz, tx, ty]] of need) {
      const t = want(tz, tx, ty, Math.hypot(tx - cx, ty - cy));
      if (t.state === 'ready') { front.push([t, null]); continue; }
      // 아직 없으면 가장 가까운 상위 타일의 해당 부분으로 채운다
      for (let pz = tz - 1; pz >= 2; pz--) {
        const s = tz - pz, a = ready(pz, tx >> s, ty >> s);
        if (a) { a.used = frame; back.set(k, [a, [tz, tx, ty]]); break; }
      }
    }
    for (const [, [a, sub]] of back) drawTile(P, a, sub);
    for (const [t] of front) drawTile(P, t, null);
    pump();
    needDraw = false;
  }

  function request() {
    if (needDraw || !lastView) return;
    needDraw = true;
    requestAnimationFrame(() => { if (needDraw) draw(lastView); });
  }
  function setGrade(on) { grade = on ? 1 : 0; request(); }
  function pending() { return loading + queue.filter(t => t.state === 'queued').length; }

  return { init, draw, request, setGrade, pending, MAX_Z };
})();
