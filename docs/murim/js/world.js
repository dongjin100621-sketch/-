/* 땅, 집, 숲, 하늘, 물, 날씨와 충돌 */
import { THREE, Builder, toon, windy, dabs, rimU, NOISE, windU, clamp, lerp, smooth, damp, rng, fbm, noise } from './util.js';

const SEG = [ // [x1,z1,h1, x2,z2,h2, 반지름]
  [-22, 68, 2, 20, 68, 2, 27], [0, 95, 2, 0, 128, 3.2, 7], [62, 72, 1.6, 62, 72, 1.6, 37],
  [0, 42, 2, -5, 8, 4, 6], [-5, 8, 4, -8, -30, 6, 19], [-8, -30, 6, -8, -50, 7, 11],
  [-8, -50, 7, -46, -62, 9, 6], [-76, -66, 10, -66, -66, 10, 21],
  [-8, -50, 7, 22, -80, 13, 5], [22, -80, 13, 42, -110, 24, 5], [44, -112, 24, 42, -110, 24, 11], [42, -110, 24, 14, -138, 34, 5],
  [14, -138, 34, -12, -160, 43, 5], [-12, -160, 43, -14, -162, 43, 11], [-12, -160, 43, 0, -188, 52, 5], [0, -208, 52, 0, -208, 52, 23],
  [50, -116, 24.5, 72, -130, 28, 5], [86, -138, 29, 86, -138, 29, 19], // 16, 17: 청송문
];
export const WATER = .75, LAKE = [62, 72], HALL = [86, -138];
const X0 = -132, Z0 = -262, NX = 132, NZ = 206, CS = 2;
function field(x, z) {
  let dm = 1e9, sw = 0, sh = 0;
  for (const s of SEG) {
    const dx = s[3] - s[0], dz = s[4] - s[1], l = dx * dx + dz * dz;
    const t = l ? clamp(((x - s[0]) * dx + (z - s[1]) * dz) / l) : 0;
    const d = Math.max(0, Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) - s[6]); if (d < dm) dm = d;
    const w = 1 / Math.pow(d + .6, 3); sw += w; sh += w * (s[2] + (s[5] - s[2]) * t);
  }
  return [dm, sh / sw];
}
function rawH(x, z) {
  const [d, h] = field(x, z), cliff = smooth(-122, -165, z);
  const k = smooth(0, 24, d), n = fbm(x * .028, z * .028, 4), n2 = fbm(x * .09 + 40, z * .09, 3);
  let y = lerp(h + k * (13 + n * 34 + n2 * 6), h - k * (46 - n * 22), cliff);
  y += (n2 - .5) * .5 * smooth(0, 3, d) + (noise(x * .25, z * .25) - .5) * .14;
  const l = Math.hypot(x - LAKE[0], z - LAKE[1]);
  y -= smooth(33, 23, l) * 5; y += smooth(8.5, 4, l) * 6.2;
  return y;
}
const paperTex = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = 214 + Math.random() * 26 + (Math.random() < .03 ? -26 : 0); d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0); g.globalAlpha = .1; for (let i = 0; i < 260; i++) { g.strokeStyle = i % 2 ? '#fff' : '#777'; g.beginPath(); const x = Math.random() * 256, y = Math.random() * 256; g.moveTo(x, y); g.lineTo(x + Math.random() * 30 - 15, y + Math.random() * 10 - 5); g.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export { paperTex };

/* 장소마다 하늘·안개·빛의 색 */
const MOOD = {
  village: { top: '#a9bcc0', hor: '#f4e6cf', fog: '#eadfcb', d: .0085, sun: '#ffe9c4', si: 3.1, amb: '#cfd9dd', ai: 1.55, w: 0 },
  bamboo: { top: '#9fb5aa', hor: '#dfe8d4', fog: '#cad8c6', d: .0165, sun: '#f3f6d2', si: 2.5, amb: '#c2d6c6', ai: 1.7, w: 1 },
  camp: { top: '#7e7682', hor: '#efb183', fog: '#cf9f82', d: .012, sun: '#ffb676', si: 3.1, amb: '#b9a5b2', ai: 1.35, w: 2 },
  mount: { top: '#8fa3b3', hor: '#e4e9ea', fog: '#cdd6db', d: .0095, sun: '#fff2dc', si: 2.8, amb: '#c3d0dc', ai: 1.6, w: 3 },
  summit: { top: '#5b5f7c', hor: '#f0a887', fog: '#d6a79c', d: .0055, sun: '#ffc08c', si: 3.0, amb: '#a9a6c0', ai: 1.45, w: 3 },
  hall: { top: '#7f93a8', hor: '#f7dcae', fog: '#e3cda6', d: .0085, sun: '#ffdf9e', si: 3.2, amb: '#c6c8d2', ai: 1.45, w: 5 },
  night: { top: '#0d1526', hor: '#33455f', fog: '#26344a', d: .012, sun: '#a9c4ea', si: 1.9, amb: '#6f86ad', ai: 1.35, w: 6, night: 1 },
  morn: { top: '#9fc0d4', hor: '#ffe3c4', fog: '#efdcc6', d: .0105, sun: '#ffe6bc', si: 3.2, amb: '#d2dbe6', ai: 1.6, w: 0 },
  blood: { top: '#1a1422', hor: '#a8362f', fog: '#59262b', d: .0075, sun: '#ff9a7a', si: 2.7, amb: '#7a6078', ai: 1.5, w: 4 },
  dawn: { top: '#8db0c9', hor: '#ffe9c9', fog: '#eddcc8', d: .005, sun: '#fff0d0', si: 3.3, amb: '#ccd6e2', ai: 1.6, w: 0 },
};
const WX = [ // 날씨 입자: 색, 크기, 떨어지는 속도, 옆바람, 진하기
  ['#e59aa0', 5, .9, 1.3, .75], ['#7f9a5e', 6, 1.1, .9, .7], ['#ff9a4a', 4, -1.0, .8, .9], ['#ffffff', 5, 1.2, 1.6, .85], ['#ff5a48', 5, -.7, 2.0, .9], ['#d0582f', 7, 1.0, 1.0, .85], ['#e8f0ff', 3, .25, .35, .5]];

export class World {
  constructor(scene, q) {
    this.near = [];
    this.scene = scene; this.q = q; this.circles = []; this.boxes = []; this.roofs = []; this.t = 0; this.grid = new Map(); this.lamps = [];
    this.terrain(); this.sky(); this.water(); this.build(); this.nature(); this.life(); this.weather();
    this.mood = null; this.moodName = ''; this.override = null;
    this.cur = { top: new THREE.Color(), hor: new THREE.Color(), fog: new THREE.Color(), sun: new THREE.Color(), amb: new THREE.Color(), d: .01, si: 3, ai: 1.5 };
    scene.fog = new THREE.FogExp2(0xffffff, .01);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = q.shadow > 0; this.sun.shadow.mapSize.setScalar(q.shadow || 512);
    const c = this.sun.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 110; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .04;
    scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a8070, 1.5); scene.add(this.hemi);
  }
  /* ── 땅 ── */
  terrain() {
    const H = this.H = new Float32Array((NX + 1) * (NZ + 1)), D = this.D = new Float32Array(H.length);
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = X0 + i * CS, z = Z0 + j * CS; H[j * (NX + 1) + i] = rawH(x, z); D[j * (NX + 1) + i] = field(x, z)[0]; }
    const g = new THREE.BufferGeometry(), pos = new Float32Array(H.length * 3), col = new Float32Array(H.length * 3), idx = [], c = new THREE.Color();
    const path = new THREE.Color('#c4b69c'), grass = new THREE.Color('#939e80'), moss = new THREE.Color('#6f8465'), rock = new THREE.Color('#8b8a86'), rock2 = new THREE.Color('#6a6c6e'), sand = new THREE.Color('#c4b594'), snow = new THREE.Color('#e6e6e2');
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const n = j * (NX + 1) + i, x = X0 + i * CS, z = Z0 + j * CS, y = H[n]; pos.set([x, y, z], n * 3);
      const hx = H[n + (i < NX ? 1 : 0)] - H[n - (i > 0 ? 1 : 0)], hz = H[n + (j < NZ ? NX + 1 : 0)] - H[n - (j > 0 ? NX + 1 : 0)], sl = Math.hypot(hx, hz) / (CS * 2);
      const v = fbm(x * .06, z * .06, 3);
      c.copy(grass).lerp(moss, smooth(.35, .7, v)); const pd = this.pathDist(x, z);
      c.lerp(path, smooth(3.6, 1.6, pd + (v - .5) * 3)); if (z > 44 && Math.hypot(x, (z - 66) * 1.2) < 17) c.lerp(path, .75);
      if (z < -56 && x < -50) c.lerp(path, .55);
      if (Math.hypot(x - LAKE[0], z - LAKE[1]) < 35) c.lerp(sand, smooth(2.6, 1.4, y));
      if (z < -165) c.lerp(new THREE.Color('#b5b3a8'), .6); c.lerp(new THREE.Color('#b3aa97'), smooth(15.5, 13, Math.hypot(x - HALL[0], z - HALL[1]) + (v - .5) * 3) * .85);
      c.lerp(v > .5 ? rock : rock2, smooth(.62, 1.15, sl)); c.lerp(snow, smooth(-125, -200, z) * smooth(.9, .3, sl) * smooth(.4, .6, fbm(x * .11, z * .11, 2)) * .85);
      col.set([c.r, c.g, c.b], n * 3);
      if (i < NX && j < NZ) { const a = n, b = n + 1, e = n + NX + 1, f = e + 1; idx.push(a, e, b, b, e, f); }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = this.ground = new THREE.Mesh(g, this.dab(toon(), 'ground')); m.receiveShadow = true; this.scene.add(m);
  }
  pathDist(x, z) {
    let m = 1e9; for (const s of [SEG[1], SEG[3], SEG[4], SEG[5], SEG[6], SEG[8], SEG[9], SEG[11], SEG[12], SEG[14], SEG[16], [0, 95, 0, 0, 42, 0]]) { const dx = s[3] - s[0], dz = s[4] - s[1], t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz)); m = Math.min(m, Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t)); } return m;
  }
  samp(A, x, z) {
    const u = clamp((x - X0) / CS, 0, NX - .001), v = clamp((z - Z0) / CS, 0, NZ - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, n = j * (NX + 1) + i;
    const h00 = A[n], h10 = A[n + 1], h01 = A[n + NX + 1], h11 = A[n + NX + 2];
    return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  }
  h(x, z) { return this.samp(this.H, x, z); }
  out(x, z) { return this.samp(this.D, x, z); }
  /* 발밑 높이: 지붕·돌·마루 위에도 설 수 있다 */
  floor(x, z, y) {
    let f = this.h(x, z);
    for (const r of this.roofs) {
      const dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > r.R) continue;
      const c = Math.cos(r.ry), s = Math.sin(r.ry), u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) < r.w && Math.abs(v) < r.d) { const h = r.f ? r.f(u, v) : r.y; if (h <= y + .55 && h > f) f = h; }
    }
    return f;
  }
  solid(x, y, z) {
    for (const b of this.boxes) { if (b.off || y > b.top || y < b.bot) continue; const dx = x - b.x, dz = z - b.z, c = Math.cos(b.ry), s = Math.sin(b.ry); if (Math.abs(dx * c - dz * s) < b.w && Math.abs(dx * s + dz * c) < b.d) return true; }
    return false;
  }
  post(x, y, z) { const L = this.cell(x, z); if (L) for (const c of L) if (c.r > .2 && y < c.y && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + .3) ** 2) return true; return false; }
  cell(x, z) { return this.grid.get(((x + 200) >> 3) * 1000 + ((z + 300) >> 3)); }
  addCircle(x, z, r, h = 3) { const o = { x, z, r, y: this.h(x, z) + h }; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = ((x + 200 + i * 8) >> 3) * 1000 + ((z + 300 + j * 8) >> 3); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(o); } return o; }
  collide(p, r = .35) {
    const L = this.cell(p.x, p.z);
    if (L) for (const c of L) { if (p.y > c.y) continue; const dx = p.x - c.x, dz = p.z - c.z, R = c.r + r, d = dx * dx + dz * dz; if (d < R * R && d > 1e-6) { const l = Math.sqrt(d); p.x = c.x + dx / l * R; p.z = c.z + dz / l * R; } }
    for (const b of this.boxes) {
      if (b.off || p.y > b.top - .25 || p.y + 1.6 < b.bot) continue; const dx = p.x - b.x, dz = p.z - b.z; if (dx * dx + dz * dz > b.R) continue;
      const c = Math.cos(b.ry), s = Math.sin(b.ry); let u = dx * c - dz * s, v = dx * s + dz * c; const W = b.w + r, D = b.d + r;
      if (Math.abs(u) < W && Math.abs(v) < D) { if (W - Math.abs(u) < D - Math.abs(v)) u = Math.sign(u) * W; else v = Math.sign(v) * D; p.x = b.x + u * c + v * s; p.z = b.z - u * s + v * c; }
    }
  }
  box(x, z, w, d, bot, top, ry = 0) { const o = { x, z, w: w / 2, d: d / 2, bot, top, ry, R: (w * w + d * d) / 4 + 9 }; this.boxes.push(o); return o; }
  roof(x, z, w, d, y, ry = 0, f = null) { const o = { x, z, w: w / 2, d: d / 2, y, ry, f, R: (w * w + d * d) / 4 + 1 }; this.roofs.push(o); return o; }
  /* ── 하늘과 먼 산 ── */
  sky() {
    this.skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(-.55, .28, -.8).normalize() }, t: windU, moon: { value: 0 }, night: { value: 0 } };
    const s = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 18), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,sunD;uniform float t,moon,night;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3)*.15+n(p*9.)*.08;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.7));
      vec2 q=v.xz/(y+.22)*1.3+t*.006;float cb=fb(q*vec2(1.,2.2));float cl=smoothstep(.46,.74,cb);float cs=smoothstep(.46,.74,fb(q*vec2(1.,2.2)+vec2(.22,-.16)));c=mix(c,mix(mix(hor,vec3(1.),.45*(1.-night)),mix(hor,top,.55),clamp(cs*.9-(1.-cl)*.3,0.,1.)),cl*.72*smoothstep(.02,.25,y)*(1.-night*.6));
      float a=dot(v,sunD);vec3 disc=mix(mix(vec3(.86,.22,.15),vec3(.95,.12,.1),moon),vec3(1.25,1.28,1.2)*(.82+.18*n(v.xy*60.)),night);float sz=max(moon*.004,night*.0012);c=mix(c,disc,smoothstep(.9972-sz,.9976-sz,a)*.94);c+=sunC*(pow(max(a,0.),24.)*.2+pow(max(a,0.),220.)*.35);vec2 sp=vec2(atan(v.x,v.z)*70.,v.y*90.);vec2 si=floor(sp);float sr=h(si);c+=night*step(.965,sr)*smoothstep(.38,.0,length(fract(sp)-.5))*smoothstep(.05,.3,y)*(.6+.4*sin(t*2.+sr*400.))*vec3(.8,.9,1.);gl_FragColor=vec4(c,1.);}` }));
    s.frustumCulled = false; s.renderOrder = -10; this.dome = new THREE.Group(); this.dome.add(s); this.scene.add(this.dome);
    this.far = [];
    for (let k = 0; k < 3; k++) {
      const c = document.createElement('canvas'); c.width = 4096; c.height = 512; const g = c.getContext('2d');
      const ridge = (u) => { const a = u * Math.PI * 2, x = Math.cos(a) * (2.4 + k) + 20 + k * 9, y = Math.sin(a) * (2.4 + k) + 9; const f = fbm(x * 1.6, y * 1.6, 5); const pk = Math.pow(fbm(x * 3.1 + 4, y * 3.1, 3), 2.2); return clamp(.1 + f * .55 + pk * .75 - .1, .06, .97); };
      for (let i = 0; i < 4096; i++) { const h = ridge(i / 4096) * 512; const gr = g.createLinearGradient(0, 512 - h, 0, Math.min(512, 512 - h + 340)); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.12, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(i, 512 - h, 1, h); }
      const tx = new THREE.CanvasTexture(c); tx.wrapS = THREE.RepeatWrapping; const R = 640 - k * 90, h = 210 - k * 35;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h, 48, 1, true), new THREE.MeshBasicMaterial({ map: tx, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
      m.position.y = h / 2 - 45 - k * 6; m.renderOrder = -9 + k; m.rotation.y = k * 1.7; m.frustumCulled = false; this.dome.add(m); this.far.push(m);
    }
    /* 운해 */
    this.cloudU = { t: windU, c: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, a: { value: 0 } }; this.clouds = [];
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...this.cloudU, k: { value: k } },
        vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
        fragmentShader: `varying vec3 w;uniform float t,k,a;uniform vec3 c,c2;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){vec2 p=w.xz*.017+vec2(t*.03,k*7.);float f=n(p)*.5+n(p*2.2+t*.02)*.3+n(p*5.)*.2;float r=length(w.xz-vec2(0.,-190.));float q=smoothstep(.36-k*.02,.66,f)*(1.-smoothstep(300.,440.,r));gl_FragColor=vec4(mix(c2,c,smoothstep(.4,.7,f)),q*a*.85);}` }));
      m.position.set(0, 33 + k * 3.2, -190); m.renderOrder = 3; m.frustumCulled = false; this.scene.add(m); this.clouds.push(m);
    }
  }
  water() {
    this.waterU = { t: windU, fogC: { value: new THREE.Color() }, fogD: { value: .01 }, top: this.skyU.top, hor: this.skyU.hor, sunC: this.skyU.sunC, rip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) } }; this.ripI = 0;
    const g = new THREE.RingGeometry(.01, 39, 72, 26).rotateX(-Math.PI / 2), P = g.attributes.position, dp = new Float32Array(P.count); for (let i = 0; i < P.count; i++) dp[i] = WATER - this.h(P.getX(i) + LAKE[0], P.getZ(i) + LAKE[1]); g.setAttribute('dp', new THREE.BufferAttribute(dp, 1));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: this.waterU,
      vertexShader: 'attribute float dp;varying vec3 w;varying float z,dd;void main(){dd=dp;w=(modelMatrix*vec4(position,1.)).xyz;vec4 v=viewMatrix*vec4(w,1.);z=-v.z;gl_Position=projectionMatrix*v;}',
      fragmentShader: `varying vec3 w;varying float z,dd;uniform float t,fogD;uniform vec3 fogC,top,hor,sunC;uniform vec4 rip[6];${NOISE}
      float wv(vec2 p){return n2(p*vec2(.5,1.2)+t*.3)+n2(p*vec2(1.1,2.6)-t*.45)*.5+n2(p*vec2(3.,6.)+t*.7)*.2;}
      void main(){vec3 v=normalize(cameraPosition-w);float a=wv(w.xz),k=exp(-z*.035);vec3 n=normalize(vec3((a-wv(w.xz+vec2(.25,0.)))*.5*k,1.,(a-wv(w.xz+vec2(0.,.25)))*.5*k));
      float f=pow(1.-max(dot(v,n),0.),3.5);vec3 r=reflect(-v,n);float hill=n2(vec2(atan(r.x,r.z)*3.,1.))*.5+n2(vec2(atan(r.x,r.z)*9.,4.))*.18;vec3 sky=mix(hor,top,smoothstep(0.,.7,r.y));sky=mix(sky*vec3(.4,.5,.5),sky,smoothstep(hill*.62-.05,hill*.62+.06,r.y));
      vec3 deep=mix(vec3(.2,.36,.33),vec3(.05,.14,.17),smoothstep(0.,2.6,dd));vec3 c=mix(deep,sky,.16+.74*f);c+=sunC*pow(max(dot(r,normalize(vec3(-.55,.28,-.8))),0.),160.)*1.6;c=mix(c,vec3(.93,.96,.94),smoothstep(1.19,1.27,a)*.22*k);
      float sh=dd+sin(t*1.1+n2(w.xz*.6)*6.)*.07;float foam=smoothstep(.3,.08,sh)*smoothstep(.35,.6,n2(w.xz*3.+t*.2)+.18)+smoothstep(.05,0.,abs(sh-.46))*.45*step(.5,n2(w.xz*1.3));c=mix(c,vec3(.95,.97,.94),clamp(foam,0.,1.)*.8);
      for(int i=0;i<6;i++){float g=t-rip[i].z;float d=distance(w.xz,rip[i].xy);float q=smoothstep(.22,0.,abs(d-g*2.2))*max(0.,1.-g/1.1);c=mix(c,vec3(1.),q*.75);}
      c=mix(c,fogC,1.-exp(-fogD*fogD*z*z));gl_FragColor=vec4(c,mix(.5,.95,smoothstep(0.,1.1,dd)));}` }));
    m.position.set(LAKE[0], WATER, LAKE[1]); this.scene.add(m);
    /* 폭포: 호수 뒤 벼랑을 타고 내려온다. 땅의 높이를 따라 붙인 띠다 */
    const n = 40, wp = [], uv = [], ix = []; let sy = 0; for (let i = 0; i <= n; i++) { const x = 92 + i * .8, zc = 60 + Math.sin(i * .16) * 1.6, hw = 2.7 - i * .035; const y = Math.max(...[-1, 0, 1].map((q) => this.h(x, zc + q * hw * .8))) + .22; if (i) sy += Math.hypot(.8, y - wp[wp.length - 2]); for (const q of [-1, 0, 1]) { wp.push(x, y + (q ? 0 : .25), zc + q * hw); uv.push(q * .5 + .5, sy); } if (i) for (const q of [0, 1]) { const a = (i - 1) * 3 + q; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setIndex(ix);
    const fall = new THREE.Mesh(fg, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: this.waterU, vertexShader: 'varying vec2 u;varying float z;void main(){u=uv;vec4 v=modelViewMatrix*vec4(position,1.);z=-v.z;gl_Position=projectionMatrix*v;}',
      fragmentShader: `varying vec2 u;varying float z;uniform float t,fogD;uniform vec3 fogC;${NOISE}void main(){float e=smoothstep(0.,.16,u.x)*smoothstep(1.,.84,u.x);float s=n2(vec2(u.x*9.,u.y*.35+t*3.2))*.6+n2(vec2(u.x*24.,u.y*.8+t*5.))*.4;vec3 c=mix(vec3(.5,.66,.7),vec3(1.),smoothstep(.3,.62,s));float a=e*(.62+.38*smoothstep(.35,.6,s));c=mix(c,fogC,1.-exp(-fogD*fogD*z*z*.7));gl_FragColor=vec4(c,a);}` })); fall.renderOrder = 1; this.scene.add(fall); this.fallAt = [92, WATER, 60];
  }
  ripple(x, z) { this.waterU.rip.value[this.ripI++ % 6].set(x, z, windU.value, 0); }
  inLake(x, z) { return Math.hypot(x - LAKE[0], z - LAKE[1]) < 34; }

  /* ── 집과 구조물 ── */
  sign(text, w, h, bg, fg, px = 64, vert = false) {
    const c = document.createElement('canvas'); c.width = Math.round(w * 128); c.height = Math.round(h * 128); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = fg; g.globalAlpha = .5; g.lineWidth = 5; g.strokeRect(6, 6, c.width - 12, c.height - 12); g.globalAlpha = 1; g.fillStyle = fg; g.font = `${px}px "Brush", serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (vert) [...text].forEach((t, i, a) => g.fillText(t, c.width / 2, c.height * (i + .5) / a.length)); else g.fillText(text, c.width / 2, c.height / 2 + px * .05);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
  }
  /* 기와지붕: 처마 끝이 들린 곡면 */
  roofGeo(w, d, rise, lift, color, color2) {
    const nx = Math.max(12, Math.round(w * 2.6)), nz = 14, p = [], c = [], idx = [], a = new THREE.Color(color), b = new THREE.Color(color2);
    const f = (u, v) => { const e = Math.abs(v); return rise * Math.pow(1 - e, 1.45) + lift * Math.pow(Math.abs(u), 3) * (.35 + .65 * e); };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / nz * 2 - 1; p.push(u * w / 2 * (1 - .04 * (1 - Math.abs(v))), f(u, v) + (i % 2) * .05, v * d / 2); const k = i % 2 ? a : b; c.push(k.r, k.g, k.b); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const n = j * (nx + 1) + i; idx.push(n, n + nx + 1, n + 1, n + 1, n + nx + 1, n + nx + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return [g, f];
  }
  putRoof(b, x, y, z, ry, w, d, rise, lift, c1 = '#4a4f55', c2 = '#34383d') {
    const [g, f] = this.roofGeo(w, d, rise, lift, c1, c2); b.push(x, y, z, ry); b.add(g, null);
    b.add(g, '#5a4636', 0, -.12, 0); b.box('#2b2d30', 0, rise + .1, 0, w * .9, .24, .26); for (const s of [-1, 1]) { b.box('#2b2d30', s * w * .455, rise + .28, 0, .22, .6, .3, 0, 0, s * -.3); }
    b.pop(); this.roof(x, z, w, d, y, ry, (u, v) => y + f(clamp(u / (w / 2), -1, 1), clamp(v / (d / 2), -1, 1)) + .05);
  }
  house(b, x, z, ry, w, d, o = {}) {
    const y = Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, c]) => this.h(x + a * w / 2, z + c * d / 2))), H = o.h || 2.9, base = y + .45, wood = o.wood || '#5b4030', wall = o.wall || '#ddd2bb';
    b.push(x, y, z, ry); b.box('#8d8a82', 0, .15, 0, w + .9, .7, d + .9); b.box('#77746d', 0, .02, d / 2 + .8, 1.8, .35, .7);
    b.box(wall, 0, .45 + H / 2, 0, w - .2, H, d - .2);
    const n = Math.round(w / 2);
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.box(wood, -w / 2 + w * i / n, .45 + H / 2, s * d / 2, .2, H, .2);
    for (const s of [-1, 1]) { b.box(wood, 0, .45 + H - .1, s * d / 2, w + .2, .2, .22); b.box(wood, s * w / 2, .45 + H - .1, 0, .22, .2, d); b.box(wood, 0, .55, s * d / 2, w, .2, .16); b.box(wood, s * w / 2, .45 + H / 2, 0, .2, H, .2); }
    for (let i = 0; i < n; i++) { const cx = -w / 2 + w * (i + .5) / n, door = i === (n >> 1); for (const s of [-1, 1]) { if (s < 0 && door) continue; const ph = door ? H - .5 : 1.2, py = door ? .45 + ph / 2 + .05 : 1.9; b.box(o.lit ? '#ffe2a0' : '#efe6cf', cx, py, s * (d / 2 - .08), w / n - .5, ph, .06); const m = 4; for (let k = 0; k <= m; k++) b.box(wood, cx + (k / m - .5) * (w / n - .5), py, s * (d / 2 - .03), .05, ph, .05); for (let k = 0; k <= (door ? 5 : 3); k++) b.box(wood, cx, py + (k / (door ? 5 : 3) - .5) * ph, s * (d / 2 - .03), w / n - .5, .05, .05); } }
    b.pop(); this.putRoof(b, x, base + H - .15, z, ry, w + 2.2, d + 2.6, o.rise || d * .3, o.lift ?? .6, o.r1, o.r2);
    this.box(x, z, w, d, y - 1, base + H, ry); this.roof(x, z, w + .9, d + .9, y + .5, ry); return y;
  }
  lantern(b, x, y, z, s = 1) { b.cyl('#c8402f', x, y, z, .17 * s, .17 * s, .3 * s, 9); b.ball('#dd5038', x, y, z, .22 * s, .85); b.cyl('#3a2820', x, y + .2 * s, z, .1 * s, .1 * s, .06, 8); b.cyl('#3a2820', x, y - .2 * s, z, .1 * s, .1 * s, .06, 8); b.cyl('#d8a84a', x, y - .34 * s, z, .015, .03, .22 * s, 5); this.lamps.push([x, y, z, s]); }
  build() {
    const b = new Builder(), H = (x, z) => this.h(x, z), S = this.scene;
    /* 청석촌 */
    const iy = this.house(b, -14, 55, 0, 13, 8, { h: 3.1, lit: true, rise: 1.5 });
    { const y2 = iy + 4.4; b.push(-14, y2, 55); b.box('#ddd2bb', 0, 1.2, 0, 8, 2.4, 4.6); for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) b.box('#5b4030', -4 + i * 2, 1.2, s * 2.3, .18, 2.4, .18); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { b.box('#ffe2a0', -3 + i * 2, 1.35, s * 2.32, 1.3, 1.1, .06); for (let k = 0; k < 4; k++) b.box('#5b4030', -3.55 + i * 2 + k * .37, 1.35, s * 2.36, .05, 1.1, .05); } b.pop(); this.box(-14, 55, 8, 4.6, y2, y2 + 2.4); this.putRoof(b, -14, y2 + 2.25, 55, 0, 10.4, 7.4, 1.9, .7); }
    this.house(b, -36, 60, .5, 8, 6, { r1: '#6b5b45', r2: '#5a4b38' }); this.house(b, -33, 80, -.35, 8, 6); this.house(b, 14, 53, 0, 9, 6, { r1: '#6b5b45', r2: '#5a4b38' }); this.house(b, -16, 86, Math.PI, 9, 6); this.house(b, 14, 86, Math.PI + .2, 8, 6, { r1: '#5d6268', r2: '#474b50' });
    for (const [x, z] of [[-18.6, 60.4], [-9.4, 60.4], [10.5, 57.4], [17.5, 57.4], [-19, 81.6], [-13, 81.6]]) this.lantern(b, x, H(x, z) + 3.0, z);
    const pl = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; S.add(m); return m; };
    pl(this.sign('청 석 객 잔', 3.6, .95, '#3a241a', '#e9c877', 74), -14, iy + 3.05, 59.35); 
    pl(this.sign('약', .8, .9, '#e8dcc0', '#7a2c22', 92), 11, H(11, 57) + 2.5, 56.25);
    /* 술상과 걸상 */
    for (const [x, z] of [[-19.5, 63.5], [-9, 64], [-22, 67]]) { const y = H(x, z); b.box('#6d4b34', x, y + .72, z, 1.5, .09, 1.0); for (const s of [-1, 1]) for (const t of [-1, 1]) b.box('#4f3625', x + s * .6, y + .36, z + t * .36, .09, .72, .09); for (const s of [-1, 1]) { b.box('#6d4b34', x, y + .42, z + s * .95, 1.4, .08, .32); b.box('#4f3625', x - .5, y + .2, z + s * .95, .08, .4, .26); b.box('#4f3625', x + .5, y + .2, z + s * .95, .08, .4, .26); } b.cyl('#a65f3c', x + .2, y + .9, z, .1, .13, .26, 9); b.cyl('#e9e4d6', x - .3, y + .8, z + .1, .07, .045, .07, 8); this.box(x, z, 1.5, 1.1, y - 1, y + .8); this.roof(x, z, 1.5, 1, y + .77); }
    /* 우물 */
    { const x = 2, z = 70, y = H(x, z); b.add(new THREE.CylinderGeometry(1.1, 1.2, .9, 14, 1, true), '#8d8a82', x, y + .45, z); b.add(new THREE.TorusGeometry(1.1, .13, 6, 16), '#77746d', x, y + .9, z, Math.PI / 2); b.cyl('#1b2a2c', x, y + .5, z, 1.02, 1.02, .05, 14); for (const s of [-1, 1]) b.box('#5b4030', x + s * 1.2, y + 1.3, z, .16, 2.6, .16); b.box('#5b4030', x, y + 2.5, z, 2.8, .14, .14); this.putRoof(b, x, y + 2.6, z, 0, 3.4, 2.4, .7, .25, '#6b5b45', '#5a4b38'); this.addCircle(x, z, 1.2, .9); }
    /* 좌판 */
    for (const [x, z, c, ry] of [[8, 64, '#b9543f', -.5], [12.5, 68, '#4f7480', -.9], [-26, 73, '#c89a48', .9]]) { const y = H(x, z); b.push(x, y, z, ry); b.box('#7a5a3e', 0, .45, 0, 2.4, .9, 1.1); for (const s of [-1, 1]) for (const t of [-1, 1]) b.box('#5b4030', s * 1.15, 1.15, t * .6, .09, 2.3, .09); for (let i = 0; i < 6; i++) b.box(i % 2 ? c : '#e8dfc9', -1.12 + i * .45, 2.35, 0, .45, .05, 1.9, 0, .2); for (let i = 0; i < 9; i++) b.ball(['#c8643a', '#8fa35a', '#d8b45a'][i % 3], -.9 + (i % 5) * .42, 1.0, -.2 + (i > 4 ? .4 : 0), .15); b.pop(); this.box(x, z, 2.4, 1.2, y - 1, y + 1, ry); }
    for (const [x, z] of [[-7.5, 60], [-6.6, 60.6], [-7, 59.2], [18.6, 61], [19.4, 60.3], [-29, 66]]) { const y = H(x, z); b.cyl('#7a5238', x, y + .45, z, .36, .36, .9, 10); b.cyl('#3e3a36', x, y + .22, z, .385, .385, .07, 10); b.cyl('#3e3a36', x, y + .68, z, .385, .385, .07, 10); this.addCircle(x, z, .4, .9); }
    /* 문루 */
    const gate = (x, z, ry, txt, c = '#8c3a2c', w = 6) => { const y = H(x, z); b.push(x, y, z, ry); for (const s of [-1, 1]) { b.cyl(c, s * w / 2, 2.2, 0, .24, .27, 4.6, 10); b.box('#8d8a82', s * w / 2, .3, 0, .9, .8, .9); } b.box(c, 0, 4.1, 0, w + 1.8, .32, .34); b.box(c, 0, 3.3, 0, w, .22, .24); b.pop(); this.putRoof(b, x, y + 4.4, z, ry, w + 3, 2.6, .9, .6); for (const s of [-1, 1]) this.addCircle(x + Math.cos(ry) * s * w / 2, z - Math.sin(ry) * s * w / 2, .4, 4); const m = this.sign(txt, 2.4, .72, '#2c2622', '#e9c877', 56); m.position.set(x + Math.sin(ry) * .2, y + 3.72, z + Math.cos(ry) * .2); m.rotation.y = ry; S.add(m); const m2 = m.clone(); m2.position.set(x - Math.sin(ry) * .2, y + 3.72, z - Math.cos(ry) * .2); m2.rotation.y = ry + Math.PI; S.add(m2); };
    gate(0, 100, 0, '청 석 촌'); gate(-1, 34, .15, '대 숲 길', '#4a5a4a'); gate(-3, -186, .35, '운 해 대', '#3c3f46');
    /* 담장 */
    const wall = (x1, z1, x2, z2, h = 1.7) => { const l = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(l / 3)), ry = Math.atan2(-(z2 - z1), x2 - x1); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(x1, x2, t), z = lerp(z1, z2, t), y = H(x, z); b.push(x, y, z, ry); b.box('#cfc4ab', 0, h / 2 - .3, 0, l / n + .05, h + .6, .35); b.box('#8d8a82', 0, .05, 0, l / n + .05, .6, .45); b.box('#3a3e43', 0, h + .08, 0, l / n + .1, .16, .75); b.box('#2e3135', 0, h + .2, 0, l / n + .1, .14, .3); b.pop(); this.box(x, z, l / n + .1, .4, y - 2, y + h + .1, ry); this.roof(x, z, l / n + .1, .7, y + h + .27, ry); } };
    wall(-4, 100, -22, 97); wall(4, 100, 22, 97); wall(-22, 97, -40, 89); wall(-6, 42.5, -26, 44); wall(5, 42.5, 26, 46);
    /* 나루 */
    { const y = 1.5; for (let i = 0; i < 12; i++) b.box(i % 2 ? '#7d6248' : '#8a6d50', 29.5 + i * .82, y, 72, .76, .1, 2.2); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.cyl('#5b4632', 30.5 + i * 2.7, .4, 72 + s * 1.05, .11, .11, 3.4, 7); this.roof(34, 72, 10, 2.2, y + .06); b.push(36.5, .82, 76, .5); b.add(new THREE.CylinderGeometry(.9, .55, .5, 10, 1, true), '#6b4b34', 0, .1, 0, 0, 0, 0, .75, 1, 2.6); b.box('#54402f', 0, .0, 0, .9, .08, 3.6); b.pop(); }
    /* 섬: 옛 비석 */
    { const [x, z] = LAKE, y = H(x, z); b.box('#8d8a82', x, y + .15, z - 1.5, 2.2, .5, 1.4); b.box('#74777a', x, y + 1.4, z - 1.5, 1.3, 2.2, .35); b.box('#5e6164', x, y + 2.6, z - 1.5, 1.6, .3, .55); this.box(x, z - 1.5, 2, 1.2, y - 1, y + 2.6); pl(this.sign('회풍', .9, 1.8, '#74777a', '#26282a', 88, true), x, y + 1.4, z - 1.31); }
    /* 산적 산채 */
    const spike = (x, z) => { const y = H(x, z), h = 2.6 + Math.random() * .5; b.cyl('#6a4c35', x, y + h / 2 - .3, z, .17, .19, h, 6); b.add(new THREE.ConeGeometry(.17, .5, 6), '#8a6a4c', x, y + h - .05, z); };
    for (let a = 0; a < 80; a++) { const t = a / 80 * Math.PI * 2, x = -71 + Math.cos(t) * 25, z = -66 + Math.sin(t) * 19; if (x > -50 && Math.abs(z + 63) < 4) continue; spike(x, z); if (a % 2 === 0) this.addCircle(x, z, 1, 3.2); }
    gate(-47, -62.5, Math.PI / 2 - .2, '흑 풍 채', '#33291f', 6);
    for (const [x, z, r] of [[-80, -76, 2.8], [-66, -78, 2.4], [-84, -60, 2.5], [-62, -54, 2.2]]) { const y = H(x, z); b.add(new THREE.ConeGeometry(r, r * 1.35, 9, 1, true), '#a99876', x, y + r * .67, z); b.add(new THREE.ConeGeometry(r * 1.01, r * .5, 9, 1, true), '#8a3b2e', x, y + r * 1.12, z, 0, 0, 0, .39, .8, .39); b.box('#2b221c', x + r * .5, y + .7, z + r * .55, .9, 1.4, .1, .8); this.addCircle(x, z, r * .85, r); }
    this.fires = []; for (const [x, z] of [[-72, -64], [-58, -70], [-46.5, -57.5], [-47.5, -68.5]]) { const y = H(x, z); for (let i = 0; i < 6; i++) b.cyl('#3c2a1e', x, y + .16, z, .07, .08, 1.1, 5, 1.2, 0, i); for (let i = 0; i < 9; i++) b.ball('#6f6c67', x + Math.cos(i * .7) * .75, y + .08, z + Math.sin(i * .7) * .75, .18, .8); this.fires.push([x, y + .3, z]); this.addCircle(x, z, .7, .8); }
    { const x = -84, z = -67, y = H(x, z); b.box('#5a4230', x, y + .3, z, 4, .6, 5); b.box('#6b2f26', x - 1, y + 1.3, z, .5, 2.4, 1.9); b.box('#6b2f26', x - .3, y + .95, z, 1.3, .5, 1.9); for (const s of [-1, 1]) b.cyl('#d5ccb8', x - 1, y + 2.6, z + s * .7, .02, .1, .8, 6, 0, s * .4); this.roof(x, z, 4, 5, y + .62); this.box(x - 1, z, .8, 2, y - 1, y + 2.4); }
    /* 깃발 */
    this.flags = []; const flag = (x, z, c, h = 5, t = '') => { const y = H(x, z); b.cyl('#4b3524', x, y + h / 2, z, .05, .07, h, 6); const g = new THREE.PlaneGeometry(1.1, 2.6, 6, 10); g.translate(.6, 0, 0); let mt = { color: c }; if (t) { const s = this.sign(t, 1.1, 2.6, c, '#e8dcc0', 96, true); mt = { map: s.material.map }; } const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ ...mt, side: THREE.DoubleSide })); m.position.set(x, y + h - 1.4, z); m.castShadow = true; S.add(m); this.flags.push(m); m.userData.base = g.attributes.position.array.slice(); };
    flag(-51, -56, '#2b2624', 6, '흑풍'); flag(-52, -70, '#2b2624', 6, '흑풍'); flag(-82, -72, '#7a2c22', 6); flag(-82, -62, '#7a2c22', 6); flag(-7, 62.5, '#a3392c', 4.6, '술'); flag(-9, -181, '#e4e0d4', 5); flag(5, -185, '#e4e0d4', 5);
    const leaves = (x, y, z, ry) => { const d = new Builder(); for (let i = 0; i < 12; i++) d.box(i % 2 ? '#5f4634' : '#6d523d', -3.2 + i * .58, 1.6, 0, .54, 3.2, .18); d.box('#33261c', 0, 2.4, .12, 6.8, .3, .1); d.box('#33261c', 0, .9, .12, 6.8, .3, .1); for (let i = 0; i < 12; i++) for (const h of [.9, 2.4]) d.ball('#a88a4c', -3.2 + i * .58, h, .18, .05); d.box('#b3924b', 0, 1.65, .16, .5, .5, .1); const m = pl(new THREE.Mesh(d.geo(), toon()), x, y, z, ry); m.castShadow = true; return m; };
    /* 산문(관문): 산채 두목의 열쇠로 연다 */
    { const x = 1, z = -59, ry = -Math.PI / 4 + .02, y = H(x, z); gate(x, z, ry, '청 송 산 문', '#40372e', 7); this.gate = leaves(x, y, z, ry); this.gateBox = this.box(x, z, 40, 1, y - 5, y + 14, ry); this.gatePos = [x, z]; }
    { const x = 37, z = -115, ry = Math.PI / 4, y = H(x, z); gate(x, z, ry, '하 늘 문', '#3c3f46', 7); this.gate2 = leaves(x, y, z, ry); this.gate2Box = this.box(x, z, 44, 1, y - 8, y + 16, ry); this.gate2Pos = [x, z]; }
    this.hall(b, gate, wall, flag);
    /* 산길 돌계단 */
    const steps = (s) => { const l = Math.hypot(s[3] - s[0], s[4] - s[1]), n = Math.round(l / .95), ry = Math.atan2(s[3] - s[0], s[4] - s[1]); for (let i = 0; i < n; i++) { const t = i / n, x = lerp(s[0], s[3], t), z = lerp(s[1], s[4], t); if (noise(i * .35, s[0]) < .22) continue; b.box(i % 3 ? '#a19e95' : '#8f8c84', x + (noise(i, 3) - .5) * .3, H(x, z) + .02, z, 2.6, .22, .62, ry + (noise(i, 9) - .5) * .12); } };
    [SEG[8], SEG[9], SEG[11], SEG[12], SEG[14], SEG[16]].forEach(steps);
    /* 향로(쉼터) */
    this.altars = [['village', -5, 76, '청석촌'], ['fork', -3, -44, '대숲 갈림길'], ['ridge', 47, -114, '중턱 너럭바위'], ['hall', 77.5, -127.8, '청송문 앞뜰'], ['cloud', -17, -163, '구름 아래 터']].map(([id, x, z, n]) => { const y = H(x, z); b.cyl('#8d8a82', x, y + .12, z, .95, 1.05, .35, 8); b.cyl('#6f5a35', x, y + .85, z, .5, .34, .55, 10); b.add(new THREE.TorusGeometry(.5, .06, 6, 14), '#8c7444', x, y + 1.12, z, Math.PI / 2); for (let i = 0; i < 3; i++) b.cyl('#6f5a35', x + Math.cos(i * 2.1) * .3, y + .42, z + Math.sin(i * 2.1) * .3, .05, .07, .45, 6); for (let i = 0; i < 3; i++) b.cyl('#a33e30', x - .12 + i * .12, y + 1.35, z, .012, .012, .55, 4); this.addCircle(x, z, .8, 1.3); return { id, x, y, z, name: n }; });
    /* 운해대: 정자, 외솔, 무덤 */
    { const x = 0, z = -222, y = H(x, z); b.box('#9a978e', x, y + .1, z, 9, .7, 7); for (const s of [-1, 1]) for (const t of [-1, 1]) { b.cyl('#6e2f27', x + s * 3.4, y + 2.2, z + t * 2.4, .17, .19, 3.8, 9); this.addCircle(x + s * 3.4, z + t * 2.4, .25, 4); } b.box('#4a362a', x, y + 3.95, z, 7.6, .25, .25); this.putRoof(b, x, y + 4, z, 0, 10, 7.6, 2.4, 1.0); this.roof(x, z, 9, 7, y + .47); b.box('#6d4b34', x, y + .85, z, 1.6, .1, 1); b.box('#4f3625', x, y + .6, z, 1.2, .5, .7); }
    { const x = 13, z = -214, y = H(x, z); b.ball('#8a8a78', x, y - .1, z, 1.7, .6); b.box('#74777a', x - 1.7, y + .8, z + .6, .25, 1.6, .9, .3); this.grave = [x - 1.7, z + .6]; this.addCircle(x, z, 1.5, 1.2); }
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2 + .1, x = Math.cos(a) * 22, z = -208 + Math.sin(a) * 22; if (z > -190 && Math.abs(x) < 8) continue; const y = H(x, z); b.box('#a19e95', x, y + .4, z, .3, 1.1, .3, -a); b.box('#a19e95', x, y + .75, z, .14, .14, 4.6, -a); }
    const m = new THREE.Mesh(b.geo(), toon({ side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; S.add(m);
    /* 등불·모닥불 빛 */
    const gl = document.createElement('canvas'); gl.width = gl.height = 64; const g = gl.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,230,170,1)'); r.addColorStop(.3, 'rgba(255,170,90,.45)'); r.addColorStop(1, 'rgba(255,120,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); this.glowTex = new THREE.CanvasTexture(gl);
    const lp = new Float32Array(this.lamps.length * 3); this.lamps.forEach((l, i) => lp.set([l[0], l[1], l[2]], i * 3)); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    S.add(this.lampP = new THREE.Points(lg, new THREE.PointsMaterial({ map: this.glowTex, size: 2.3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55 })));
    this.fireM = this.fires.map(([x, y, z]) => { const s = new THREE.Group(); s.position.set(x, y, z); for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.42 - i * .11, 1.3 - i * .3, 7), new THREE.MeshBasicMaterial({ color: ['#e8622c', '#f9a33c', '#ffe59a'][i], transparent: true, opacity: .9 })); c.position.y = .5 - i * .08; s.add(c); } const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .7 })); gs.scale.setScalar(5); gs.position.y = .6; s.add(gs); S.add(s); return s; });
  }
  /* 청송문 본산: 연무장을 가운데 두고 본당, 살림채, 종루가 둘러선다 */
  hall(b, gate, wall, flag) {
    const H = (x, z) => this.h(x, z), [cx, cz] = HALL, q = { r1: '#3f4c4f', r2: '#2c3639' }; this.spots = {};
    gate(71.6, -129.8, -1.0, '청 송 문', '#4a3a30', 6.5);
    const hy = this.house(b, 95, -149, -.73, 13, 7.5, { h: 3.5, lit: true, rise: 2.6, lift: .95, wall: '#d8cdb6', wood: '#6b2f27', ...q });
    { const m = this.sign('청 송 본 당', 3.8, 1, '#1f1a18', '#e9c877', 76); m.position.set(95 + Math.sin(-.73) * 4.25, hy + 3.45, -149 + Math.cos(-.73) * 4.25); m.rotation.y = -.73; this.scene.add(m); }
    this.house(b, 100.5, -131, -Math.PI / 2, 8.5, 5, { lit: true, ...q }); this.house(b, 87.5, -122.5, Math.PI + .1, 7, 4.4, { r1: '#6b5b45', r2: '#5a4b38' });
    this.spots.door = [97, -131]; this.spots.post = [89.2, -126.2];
    /* 창고 앞 장작더미: 지붕으로 오르는 디딤이 된다 */
    { const x = 84.4, z = -127.2, y = H(x, z); for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r > 2); i++) { const u = (i - 2.5 + (r % 2 ? .25 : 0)) * .3; b.cyl(['#8a6444', '#7a573a', '#96704e'][(i + r) % 3], x + u, y + .15 + r * .27, z, .145, .145, 1.5, 7, Math.PI / 2); for (const s of [-1, 1]) b.cyl('#d2ac78', x + u, y + .15 + r * .27, z + s * .755, .115, .115, .02, 7, Math.PI / 2); } this.box(x, z, 1.9, 1.6, y - 1, y + 1.1); this.roof(x, z, 1.9, 1.6, y + 1.1); this.spots.pile = [x, z]; }
    /* 종루 */
    { const x = 77, z = -150, y = H(x, z); b.box('#8d8a82', x, y + .15, z, 4.2, .7, 4.2, .4); b.push(x, y, z, .4); for (const s of [-1, 1]) for (const t of [-1, 1]) b.cyl('#6b2f27', s * 1.5, 2.1, t * 1.5, .15, .17, 3.6, 9); b.box('#4a362a', 0, 3.7, 0, 3.6, .22, .22); b.cyl('#4c5a4c', 0, 2.3, 0, .5, .68, 1.35, 14); b.ball('#4c5a4c', 0, 2.97, 0, .5, .5); b.cyl('#8c7444', 0, 1.95, 0, .665, .69, .1, 14); b.cyl('#8c7444', 0, 2.65, 0, .55, .57, .07, 14); b.cyl('#3a2820', 0, 3.4, 0, .04, .04, .6, 6); b.cyl('#6d4b34', 1.35, 2.1, 0, .1, .1, 1.3, 8, 0, Math.PI / 2); b.pop(); this.putRoof(b, x, y + 3.85, z, .4, 5.8, 5.8, 1.7, .8, q.r1, q.r2); this.addCircle(x, z, 1.9, 3); this.spots.bell = [77.9, -147.5]; }
    /* 연무장: 박석 원과 목인장, 부러진 검 */
    for (let r = 1; r < 5; r++) for (let i = 0; i < r * 6; i++) { const a = i / (r * 6) * 6.283 + r * .3, x = cx - 1 + Math.cos(a) * r * 2, z = cz + Math.sin(a) * r * 2; b.cyl(['#a8a396', '#9a958a', '#b2ac9d'][(i + r) % 3], x, H(x, z) + .02, z, .78, .8, .1, 7, 0, 0, i); }
    for (const [x, z] of [[73.5, -141], [74.2, -144], [79, -124.5]]) { const y = H(x, z); b.cyl('#8a6a48', x, y + .9, z, .15, .17, 1.9, 9); for (const [h, a] of [[1.35, .3], [1.05, 2.2], [.65, 4]]) b.cyl('#6d4b34', x + Math.cos(a) * .3, y + h, z + Math.sin(a) * .3, .035, .045, .6, 6, 0, Math.PI / 2, -a); b.cyl('#c9b98e', x, y + 1.55, z, .175, .175, .2, 9); this.addCircle(x, z, .35, 2); }
    { const x = 103.2, z = -139.5, y = H(x, z); b.box('#5b4030', x, y + .75, z, .12, 1.5, 2.4); for (let i = 0; i < 5; i++) b.box(i === 2 ? '#7c5a3a' : '#9a7348', x - .14, y + (i === 2 ? .55 : .85), z - .9 + i * .45, .05, i === 2 ? .7 : 1.35, .06, 0, 0, .12); this.box(x, z, .4, 2.4, y - 1, y + 1.6); this.spots.wood = [102, -139.5]; }
    /* 석등 */
    for (const [x, z] of [[78.5, -133.5], [83.5, -129], [88.5, -147], [94.5, -141.5]]) { const y = H(x, z); b.cyl('#8d8a82', x, y + .1, z, .4, .46, .25, 8); b.cyl('#9a978e', x, y + .65, z, .13, .16, .95, 8); b.box('#8d8a82', x, y + 1.2, z, .6, .14, .6); b.box('#ffe0a0', x, y + 1.45, z, .32, .36, .32); for (const s of [-1, 1]) for (const t of [-1, 1]) b.box('#8d8a82', x + s * .2, y + 1.45, z + t * .2, .09, .38, .09); b.add(new THREE.ConeGeometry(.55, .4, 4), '#77746d', x, y + 1.83, z, 0, Math.PI / 4); this.addCircle(x, z, .4, 2); this.lamps.push([x, y + 1.45, z, 1]); }
    for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, x = cx + Math.cos(a) * 19.5, z = cz + Math.sin(a) * 18.5; if (Math.hypot(x - 71.6, z + 129.8) < 5.5) continue; const a2 = a + 6.283 / 34; wall(x, z, cx + Math.cos(a2) * 19.5, cz + Math.sin(a2) * 18.5, 1.6); }
    flag(74.5, -134.5, '#33505a', 5.4, '청송'); flag(76.5, -126.5, '#33505a', 5.4, '청송');
  }
  /* 살아 있는 것들: 두루미 떼, 나비, 폭포의 물안개 */
  life() {
    const wing = (c, w, l) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, l, w, 0, 0, 0, 0, -l, 0, 0, l, 0, 0, -l, -w, 0, 0], 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); };
    this.birds = Array.from({ length: 9 }, (_, i) => { const g = new THREE.Group(), m = wing('#f3efe6', 1.5, .3), b = new THREE.Mesh(new THREE.ConeGeometry(.12, 1.7, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e9e4d8' })), t = new THREE.Mesh(new THREE.ConeGeometry(.07, .8, 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a2628' })); t.position.z = -1; g.add(m, b, t); g.userData = { m, k: i % 3, i }; this.scene.add(g); return g; });
    this.flies = Array.from({ length: 12 }, (_, i) => { const m = wing(['#f0e2a8', '#e9b7c0', '#c9d8ee'][i % 3], .1, .07); m.userData = { i, x: 0, z: 0, s: Math.random() * 9 }; this.scene.add(m); return m; });
    this.mist = Array.from({ length: 6 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff(), transparent: true, depthWrite: false, opacity: .4 })); s.position.set(this.fallAt[0] - 1 + (i % 3) * .8, this.fallAt[1] + .8, this.fallAt[2] - 2.5 + i); s.userData.i = i; s.renderOrder = 2; this.scene.add(s); return s; });
  }
  puff() { if (this.puffT) return this.puffT; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.5, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return this.puffT = new THREE.CanvasTexture(c); }
  live(dt, t, p, cam) {
    for (const { im, far } of this.near) im.visible = im.boundingSphere.center.distanceTo(cam.position) < far; // 작은 풀은 가까운 것만
    const night = this.skyU.night.value > .5;
    for (const g of this.birds) { const { m, k, i } = g.userData, a = t * .045 + k * .16 + (i / 3 | 0) * 2.1, R = 58 + (i / 3 | 0) * 16; g.visible = !night; g.position.set((p.x || 0) * .6 + Math.cos(a) * R, Math.max(30, (p.y || 0) + 24) + k * 1.4 + Math.sin(t * .4 + i) * 1.5, (p.z || 0) * .8 - 30 + Math.sin(a) * R); g.rotation.y = -a; const f = Math.sin(t * 5 + i * 1.3) * .5 * (Math.sin(t * .5 + i) > -.2 ? 1 : .15), q = m.geometry.attributes.position; q.setY(1, f); q.setY(5, f); q.needsUpdate = true; }
    const show = !night && p.y < 12 && p.x > -45; for (const m of this.flies) { const u = m.userData; m.visible = show; if (!show) continue; if (Math.hypot(u.x - p.x, u.z - p.z) > 17) { const a = Math.random() * 6.28, r = 6 + Math.random() * 9; u.x = p.x + Math.cos(a) * r; u.z = p.z + Math.sin(a) * r; } u.x += Math.sin(t * .7 + u.s * 3) * dt * .9; u.z += Math.cos(t * .6 + u.s * 5) * dt * .9; m.position.set(u.x, Math.max(WATER, this.h(u.x, u.z)) + .8 + Math.sin(t * 2.2 + u.s) * .35, u.z); m.rotation.y = t * .7 + u.s; const f = Math.abs(Math.sin(t * 14 + u.s)) * .1, q = m.geometry.attributes.position; q.setY(1, f); q.setY(5, f); q.needsUpdate = true; }
    for (const s of this.mist) { const k = (t * .35 + s.userData.i * .37) % 1; s.scale.setScalar(1.6 + k * 3); s.position.y = this.fallAt[1] + .3 + k * 1.6; s.material.opacity = .42 * Math.sin(k * Math.PI); }
    this.lampP.material.opacity = (night ? 1 : .55) * (.92 + Math.sin(t * 7) * .05); this.lampP.material.size = night ? 4.2 : 2.3;
  }
  openGate2() { this.gate2Box.off = true; this.gate2.visible = false; }
  openGate() { this.gateBox.off = true; this.gate.visible = false; }
  /* ── 숲 ── */
  dab(m, k) { return this.q.msaa ? dabs(m, k) : m; } // 화질 '낮음'은 붓질을 뺀다
  inst(geo, mat, list, shadow = true, far = 0, size = 45) { // 구역별로 나눠 안 보이는 쪽은 그리지 않는다
    const cells = new Map(); for (const m of list) { const k = Math.floor(m.elements[12] / size) * 100 + Math.floor(m.elements[14] / size); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(m); }
    for (const L of cells.values()) { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = shadow; im.receiveShadow = false; im.computeBoundingSphere(); im.boundingSphere.radius += 2; if (far) this.near.push({ im, far: far + im.boundingSphere.radius }); this.scene.add(im); }
  }
  nature() {
    const R = rng(77), H = (x, z) => this.h(x, z), M = (x, y, z, s, ry, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - .5) * .08, ry, (R() - .5) * .08)), new THREE.Vector3(s, sy, s));
    const free = (x, z, r = 1) => { for (const b of this.boxes) if (b !== this.gateBox && b !== this.gate2Box && Math.hypot(x - b.x, z - b.z) < Math.hypot(b.w, b.d) + r) return false; for (const a of this.altars) if (Math.hypot(x - a.x, z - a.z) < 3 + r) return false; return true; };
    const slope = (x, z) => Math.hypot(H(x + 1, z) - H(x - 1, z), H(x, z + 1) - H(x, z - 1)) / 2, d = this.q.dense;
    /* 대나무 */
    let b = new Builder(); for (let i = 0; i < 7; i++) { b.cyl(i % 2 ? '#7d9a5c' : '#8aa668', 0, .85 + i * 1.7, 0, .06 - i * .005, .07 - i * .005, 1.68, 6); b.cyl('#c3cf9c', 0, 1.7 + i * 1.7, 0, .074 - i * .005, .074 - i * .005, .05, 6); }
    const lf = new THREE.BufferGeometry(); lf.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .1, .05, .45, 0, -.18, 1.05, 0, 0, 0, 0, -.18, 1.05, -.1, .05, .45], 3)); lf.computeVertexNormals();
    for (let i = 0; i < 34; i++) { const y = 5 + R() * 7.4, a = R() * 6.28; b.add(lf, ['#5f8048', '#78985a', '#4d6c40'][i % 3], Math.cos(a) * .15, y, Math.sin(a) * .15, (R() - .3) * .9, a, 0, 1.1 + R() * .7); }
    let L = []; for (let i = 0; i < 1500 * d && L.length < 620 * d; i++) { const x = -8 + (R() - .5) * 84, z = 30 - R() * 86, o = this.out(x, z), p = this.pathDist(x, z); if (p < 4.2 || o > 15 || (R() < .5 && p < 8) || !free(x, z, 2) || fbm(x * .1, z * .1, 2) < .38) continue; if (Math.hypot(x + 6, z + 14) < 7.5 || Math.hypot(x + 20, z + 34) < 6 || Math.hypot(x - 1, z + 59) < 9) continue; const s = .8 + R() * .5; L.push(M(x, H(x, z) - .1, z, s, R() * 6.28, s * (.8 + R() * .4))); this.addCircle(x, z, .1, 12); }
    this.inst(b.geo(), windy(toon({ side: THREE.DoubleSide }), .35, 9), L);
    /* 소나무: 층층이 뜬 구름 모양 솔잎 */
    b = new Builder(); b.cyl('#5c463a', .1, 1.3, 0, .2, .32, 2.8, 7, 0, .08); b.cyl('#5c463a', .05, 3.5, .05, .13, .2, 2.2, 7, .05, -.16); b.cyl('#5c463a', -.6, 2.7, 0, .06, .1, 1.7, 5, 0, 1.1); b.cyl('#5c463a', .85, 3.3, .2, .05, .09, 1.5, 5, 0, -1.1);
    for (const [x, y, z, r, c] of [[-1.35, 3.1, 0, 1.05, '#4c6250'], [1.5, 3.7, .3, 1.0, '#54705a'], [.2, 4.6, -.2, 1.35, '#4c6250'], [.5, 5.4, .2, .85, '#5e7a62'], [-.3, 3.9, .9, .8, '#435848']]) { b.ball(c, x, y, z, r, .3, 1, 1, 1.2); b.ball('#6d8a6e', x + .1, y + .14, z, r * .78, .28, 1, 1, 1.15); }
    const pine = b.geo(); L = [];
    for (let i = 0; i < 2600 * d && L.length < 420 * d; i++) { const x = -100 + R() * 220, z = 135 - R() * 330, o = this.out(x, z); if (o < 3 || o > 34 || slope(x, z) > 1.0 || this.inLake(x, z) || !free(x, z, 3) || (z < 30 && z > -56 && x > -40 && x < 26 && R() < .8)) continue; const s = .8 + R() * .9; L.push(M(x, H(x, z) - .25, z, s, R() * 6.28)); if (o < 16) this.addCircle(x, z, .32 * s, 5); }
    for (const [x, z, s] of [[-9, -224, 1.6], [16, -199, 1.3], [37, -104, 1.1], [50, -108, 1.2], [-20, -157, 1.2], [LAKE[0] + 3.5, LAKE[1] + 1, .9], [22, 76, 1.2], [-42, 70, 1.2], [84, -153.5, 1.5], [104.5, -124, 1.3], [66, -124, 1.2]]) { L.push(M(x, H(x, z) - .2, z, s, R() * 6)); this.addCircle(x, z, .3 * s, 5); }
    this.inst(pine, this.dab(windy(toon({ side: THREE.DoubleSide }), .05, 5), 'leaf'), L);
    /* 매화·단풍 */
    const tree = (c1, c2, c3) => { const t = new Builder(); t.cyl('#4a3a34', 0, 1, 0, .13, .24, 2.2, 7, .05, .08); for (const [rx, rz, x, z] of [[.6, .5, -.4, .3], [-.5, -.6, .45, -.3], [.1, -.8, .6, .1], [-.7, .4, -.3, -.4]]) t.cyl('#4a3a34', x, 2.5, z, .05, .1, 1.6, 5, rx, rz); const q = rng(5); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = .5 + (i % 5) * .28; t.ball([c1, c2, c3][i % 3], Math.cos(a) * r, 2.9 + q() * 1.3, Math.sin(a) * r, .42 + q() * .32, .75, 1, 1); } return t.geo(); };
    const put = (g, list) => { const l = list.map(([x, z, s]) => { this.addCircle(x, z, .25 * s, 3); return M(x, H(x, z) - .1, z, s, R() * 6); }); this.inst(g, this.dab(windy(toon({ side: THREE.DoubleSide }), .06, 4), 'leaf'), l); };
    put(tree('#e8a6ac', '#f2c6c6', '#d98790'), [[-4, 60, 1.3], [6, 78, 1.4], [-24, 78, 1.1], [24, 66, 1.3], [-30, 68, 1.2], [9, 92, 1.2], [-8, 94, 1.1], [22, 88, 1.3], [-42, 82, 1.2], [LAKE[0] - 3.5, LAKE[1] + 1.5, 1.1], [30, 60, 1.2]]);
    put(tree('#b8432f', '#cf6a38', '#94332b'), [[-12, -58, 1.3], [-34, -52, 1.2], [-40, -70, 1.3], [16, -82, 1.2], [28, -76, 1.1], [34, -116, 1.3], [51, -119, 1.3], [8, -146, 1.1], [-4, -166, 1.3], [-22, -166, 1.2], [15, -221, 1.4], [104, -146, 1.5], [68, -136, 1.3], [92.5, -119.5, 1.2], [70, -148, 1.4], [60, -118, 1.2], [-15, -214, 1.5], [-17, -200, 1.2]]);
    /* 바위 */
    const rk = new THREE.IcosahedronGeometry(1, 1); { const p = rk.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = .72 + noise(x * 1.7 + 9, z * 1.7 + y * 2.3 + 9) * .55; p.setXYZ(i, x * n, y * n * .8, z * n); } rk.computeVertexNormals(); }
    b = new Builder(); b.add(rk, '#8f8e89'); L = []; for (let i = 0; i < 900 && L.length < 200; i++) { const x = -100 + R() * 210, z = 125 - R() * 350, o = this.out(x, z), p = this.pathDist(x, z); if (p < 3.4 || (this.paved(x, z) && z < -100) || o > 26 || !free(x, z, 1.5) || (z > 40 && z < 100 && o < 1 && !this.inLake(x, z)) || (z < -188) || (x < -48 && z < -48 && o < 1)) continue; const s = .35 + Math.pow(R(), 3) * 2.3; L.push(M(x, H(x, z) + s * .1, z, s, R() * 6)); if (s > .6 && o < 8) { this.addCircle(x, z, s * .75, s * .75); this.roof(x, z, s * 1.2, s * 1.2, H(x, z) + s * .78); } }
    this.inst(b.geo(), this.dab(toon(), 'rock'), L);
    /* 풀: 휜 잎 여덟이 한 포기. 땅빛에서 시작해 끝이 밝다 */
    const tuft = (c0, c1, n, hh, w) => { const p = [], c = [], q = [], A = new THREE.Color(c0), B = new THREE.Color(c1), mid = A.clone().lerp(B, .45); for (let i = 0; i < n; i++) { const a = i * 2.4, r = .04 + i * .034, x = Math.cos(a) * r, z = Math.sin(a) * r, h = hh * (.7 + (i % 3) * .28), l = h * .5, px = -Math.sin(a) * w, pz = Math.cos(a) * w, mx = x + Math.cos(a) * l * .3, mz = z + Math.sin(a) * l * .3; const v = [[x - px, 0, z - pz, A], [x + px, 0, z + pz, A], [mx + px * .8, h * .6, mz + pz * .8, mid], [mx - px * .8, h * .6, mz - pz * .8, mid], [x + Math.cos(a) * l, h, z + Math.sin(a) * l, B]]; for (const k of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { p.push(...v[k].slice(0, 3)); c.push(v[k][3].r, v[k][3].g, v[k][3].b); q.push(0, 1, 0); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); return g; };
    const grow = (tries, seed, lim, ok) => { const l = []; for (let i = 0; i < tries * d; i++) { const x = -96 + R() * 204, z = 128 - R() * 350, o = this.out(x, z); if (o > 9 || this.pathDist(x, z) < lim || H(x, z) < 1.2 || slope(x, z) > .8 || this.paved(x, z) || !ok(fbm(x * .12 + seed, z * .12, 2), o)) continue; const s = .8 + R() * .9; l.push(M(x, H(x, z) - .03, z, s, R() * 6)); } return l; };
    const gm = windy(toon({ side: THREE.DoubleSide }), .11, .4);
    this.inst(tuft('#75866a', '#c3cf97', 8, .3, .026), gm, grow(30000, 0, 2.3, (v) => v > .4), false, 34, 24);
    this.inst(tuft('#7a8258', '#e2d6a0', 7, .58, .02), gm, grow(9000, 30, 3.2, (v, o) => v > .56 && o > .5), false, 46, 24);
    for (const [c, seed] of [['#f2ede0', 50], ['#d98a94', 70], ['#8f86c4', 90]]) { const f = new Builder(); for (let i = 0; i < 4; i++) { const a = i * 1.9, x = Math.cos(a) * (.08 + i * .06), z = Math.sin(a) * (.08 + i * .06), h = .2 + (i % 3) * .07; f.cyl('#74865e', x, h / 2, z, .006, .008, h, 3); f.ball(c, x, h, z, .036, .55, 1, 0); f.ball('#e8c465', x, h + .016, z, .014, .8, 1, 0); } this.inst(f.geo(), windy(toon(), .07, .4), grow(3600, seed, 2.4, (v) => v > .63), false, 30, 24); }
  }
  /* 사람이 다져 놓아 풀이 나지 않는 곳 */
  paved(x, z) { return (z > 48 && z < 84 && Math.hypot(x, z - 66) < 17) || Math.hypot(x - HALL[0], z - HALL[1]) < 13.5 || (z < -188 && Math.hypot(x, z + 208) < 15); }
  weather() {
    const n = 420, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([Math.random() * 40, Math.random() * 18, Math.random() * 40], i * 3); s[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
    this.wxU = { off: { value: new THREE.Vector3() }, cam: { value: new THREE.Vector3() }, t: windU, c: { value: new THREE.Color(WX[0][0]) }, size: { value: 5 }, a: { value: .7 }, px: { value: 1 } }; this.wxI = 0;
    this.wx = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.wxU,
      vertexShader: `attribute float s;uniform vec3 off,cam;uniform float t,size,px;varying float f,r;void main(){vec3 b=vec3(40.,18.,40.);vec3 q=position+off*(.7+s*.6);q.x+=sin(t*1.3+s*40.)*.7;q.z+=cos(t*1.1+s*30.)*.7;q=mod(q-cam+b*.5,b)-b*.5+cam;vec4 v=viewMatrix*vec4(q,1.);r=t*(1.+s*2.)+s*20.;f=smoothstep(20.,12.,-v.z)*smoothstep(1.,2.5,-v.z);gl_PointSize=size*px*(.6+s*.8)*14./max(-v.z,1.);gl_Position=projectionMatrix*v;}`,
      fragmentShader: `uniform vec3 c;uniform float a;varying float f,r;void main(){vec2 p=gl_PointCoord-.5;p=mat2(cos(r),-sin(r),sin(r),cos(r))*p;p.y*=1.9;float d=length(p);if(d>.45)discard;gl_FragColor=vec4(c,a*f*smoothstep(.45,.3,d));}` }));
    this.wx.frustumCulled = false; this.wx.renderOrder = 5; this.scene.add(this.wx);
  }
  zone(x, z) { if (x > 61 && z < -112 && z > -172) return 'hall'; if (z < -178) return 'summit'; if (z < -62 && x > -30 || z < -100) return 'mount'; if (x < -40 && z < -40) return 'camp'; if (z < 33) return 'bamboo'; return 'village'; }
  update(dt, t, p, cam) {
    windU.value = t; const name = this.override || this.zone(p.x, p.z), m = MOOD[name], c = this.cur, k = this.mood ? 1.1 : 999, f = 1 - Math.exp(-k * dt); this.mood = m;
    for (const q of ['top', 'hor', 'fog', 'sun', 'amb']) { _c.set(m[q]); c[q].lerp(_c, f); } c.d = lerp(c.d, m.d, f); c.si = lerp(c.si, m.si, f); c.ai = lerp(c.ai, m.ai, f);
    this.scene.fog.color.copy(c.fog); this.scene.fog.density = c.d; this.skyU.top.value.copy(c.top); this.skyU.hor.value.copy(c.hor); this.skyU.sunC.value.copy(c.sun); this.skyU.moon.value = lerp(this.skyU.moon.value, name === 'blood' ? 1 : 0, f); this.skyU.night.value = lerp(this.skyU.night.value, m.night || 0, f); rimU.value.copy(c.hor).lerp(c.sun, .5); this.live(dt, t, p, cam);
    this.waterU.fogC.value.copy(c.fog); this.waterU.fogD.value = c.d; this.cloudU.c.value.copy(c.hor).lerp(_c.set('#ffffff'), .45); this.cloudU.c2.value.copy(c.fog); this.cloudU.a.value = smooth(24, 38, p.y); this.clouds.forEach((q) => { q.visible = p.y > 24; });
    this.far.forEach((q, i) => q.material.color.copy(c.top).multiplyScalar(.82 - i * .13).lerp(c.fog, .62 - i * .2));
    this.dome.position.set(cam.position.x, Math.max(0, cam.position.y - 12), cam.position.z);
    this.sun.color.copy(c.sun); this.sun.intensity = c.si; this.hemi.color.copy(c.amb); this.hemi.intensity = c.ai; const S = 46 / (this.q.shadow || 1024) * 2;
    const sx = Math.round(p.x / S) * S, sz = Math.round(p.z / S) * S; this.sun.target.position.set(sx, p.y, sz); this.sun.position.set(sx - 24, p.y + 40, sz + 22);
    const w = WX[m.w]; if (this.wxI !== m.w) { this.wxU.a.value -= dt * .8; if (this.wxU.a.value <= 0) this.wxI = m.w; } else { this.wxU.c.value.set(w[0]); this.wxU.size.value = w[1]; this.wxU.a.value = damp(this.wxU.a.value, w[4], 1, dt); }
    const o = this.wxU.off.value, W = WX[this.wxI]; o.y -= W[2] * dt; o.x += W[3] * dt; o.z += W[3] * .4 * dt; this.wxU.cam.value.copy(cam.position);
    this.fireM.forEach((s, i) => { s.children.forEach((q, j) => { if (j < 3) { q.scale.set(1 + Math.sin(t * 9 + i + j * 2) * .12, 1 + Math.sin(t * 13 + j * 1.7 + i) * .2, 1 + Math.cos(t * 10 + j) * .12); } else q.material.opacity = .6 + Math.sin(t * 11 + i) * .12; }); });
    for (const fl of this.flags) { if (Math.abs(fl.position.z - p.z) > 60) continue; const a = fl.geometry.attributes.position, B = fl.userData.base; for (let i = 0; i < a.count; i++) { const x = B[i * 3]; a.setZ(i, Math.sin(t * 4 - x * 3 + B[i * 3 + 1]) * .16 * x); } a.needsUpdate = true; }
  }
}
const _c = new THREE.Color();
