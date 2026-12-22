/* 붓자국 검로, 먹 튐, 검기, 먹선 후처리 */
import { THREE, clamp, rand } from './util.js';
import { paperTex } from './world.js';

const arcG = (() => { const p = [], uv = [], idx = [], N = 40; for (let i = 0; i <= N; i++) { const a = (i / N - .5) * 3.9; for (const r of [0, 1]) { const R = .55 + r * .45; p.push(Math.sin(a) * R, 0, Math.cos(a) * R); uv.push(i / N, r); } if (i < N) { const n = i * 2; idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; })();
const arcMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, k: { value: 0 }, s: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u;uniform vec3 c,c2;uniform float k,s;float h(float p){return fract(sin(p*127.1+s)*43758.5);}float n(float p){float i=floor(p),f=fract(p);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
  void main(){float head=k*1.9;float t=(head-(1.-u.x))/1.05;float x=1.-u.x;float beh=head-x;if(beh<0.)discard;float body=smoothstep(0.,.05,beh);float tail=clamp(beh/1.0,0.,1.);
  float br=n(u.y*17.+n(x*5.)*1.5)*.65+n(u.y*43.)*.35;float shape=smoothstep(0.,.25,u.y+.08*n(x*9.))*smoothstep(1.02,.93,u.y);float taper=smoothstep(0.,.16,x)*smoothstep(1.,.8,x);
  float a=smoothstep(tail*1.05-.05,tail*1.05+.18,br*.9+.22)*shape*taper*body*(1.-smoothstep(.75,1.,k));gl_FragColor=vec4(mix(c,c2,smoothstep(.72,.95,u.y)*(1.-tail)),a*.95);}` });

export class Fx {
  constructor(scene) {
    this.scene = scene; this.arcs = [];
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(arcG, arcMat()); m.visible = false; m.renderOrder = 6; m.frustumCulled = false; const h = new THREE.Group(); h.add(m); scene.add(h); this.arcs.push({ m, h, t: 0, d: 0 }); }
    const N = this.N = 700; this.P = new Float32Array(N * 3); this.C = new Float32Array(N * 4); this.S = new Float32Array(N); this.V = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, l: 0, m: 1, g: 0, s: 0, gr: 0, a: 1, dr: 0 })); this.i = 0;
    const g = this.pg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.C, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.S, 1));
    this.pu = { px: { value: 1 } };
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.pu, vertexShader: 'attribute vec4 col;attribute float sz;uniform float px;varying vec4 c;varying float r;void main(){c=col;r=sz*37.;vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=min(sz*px*620./max(-v.z,.5),260.);gl_Position=projectionMatrix*v;}',
      fragmentShader: 'varying vec4 c;varying float r;void main(){vec2 p=gl_PointCoord-.5;float a=atan(p.y,p.x);float d=length(p)*(1.+.13*sin(a*3.+r)+.09*sin(a*7.+r*2.));float k=smoothstep(.45,.33,d);if(k*c.a<.01)discard;gl_FragColor=vec4(c.rgb,k*c.a);}' }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 7; scene.add(this.pts); this.waves = []; this.glints = [];
    const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.translate(32, 32); q.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { q.rotate(Math.PI / 2); q.beginPath(); q.moveTo(0, -31); q.quadraticCurveTo(3, -3, 6, 0); q.lineTo(-6, 0); q.quadraticCurveTo(-3, -3, 0, -31); q.fill(); } const tx = new THREE.CanvasTexture(c);
    for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, depthWrite: false, transparent: true, fog: false })); s.visible = false; s.renderOrder = 9; scene.add(s); this.glints.push({ s, t: 0 }); }
    this.rings = []; for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); r.visible = false; r.renderOrder = 6; scene.add(r); this.rings.push({ r, t: 0, d: 1, s: 1 }); }
  }
  /* 붓자국: tilt 는 기울기, flip 은 좌우 */
  arc(pos, yaw, y, tilt, flip, size, color, color2, d = .3) {
    const a = this.arcs.reduce((p, q) => (q.t < p.t ? q : p)); a.t = d; a.d = d; a.h.position.set(pos.x, pos.y + y, pos.z); a.h.rotation.set(0, yaw, 0); a.m.rotation.set(.16, 0, tilt); a.m.scale.set(size * -flip, size, size);
    const u = a.m.material.uniforms; u.c.value.set(color); u.c2.value.set(color2); u.k.value = 0; u.s.value = Math.random() * 50; a.m.visible = true;
  }
  p(x, y, z, vx, vy, vz, life, size, color, alpha = 1, grav = 0, grow = 0, drag = 0) {
    const i = this.i = (this.i + 1) % this.N, v = this.V[i]; this.P.set([x, y, z], i * 3); _c.set(color); this.C.set([_c.r, _c.g, _c.b, alpha], i * 4); v.x = vx; v.y = vy; v.z = vz; v.l = v.m = life; v.g = grav; v.s = size; v.gr = grow; v.a = alpha; v.dr = drag;
  }
  ink(p, n = 10, c = '#17161a', sp = 4, sz = .09) { for (let i = 0; i < n; i++) { const a = rand(6.28), s = rand(.3, 1) * sp; this.p(p.x, p.y, p.z, Math.cos(a) * s, rand(.2, 1) * sp * .8, Math.sin(a) * s, rand(.3, .7), rand(.3, 1.2) * sz, c, .9, 11); } }
  spark(p, n = 12, c = '#ffd88a') { for (let i = 0; i < n; i++) { const a = rand(6.28), s = rand(2, 7); this.p(p.x, p.y, p.z, Math.cos(a) * s, rand(-1, 5), Math.sin(a) * s, rand(.15, .4), rand(.02, .05), c, 1, 14); } }
  dust(p, n = 5, c = '#cdbfa5', sp = 1.4) { for (let i = 0; i < n; i++) { const a = rand(6.28); this.p(p.x, p.y + .1, p.z, Math.cos(a) * sp * rand(.4, 1), rand(.2, .8), Math.sin(a) * sp * rand(.4, 1), rand(.35, .8), rand(.12, .25), c, .42, 0, .5, 2); } }
  glint(p, red, sc = 1) { const g = this.glints.reduce((a, b) => (b.t < a.t ? b : a)); g.t = red ? .5 : .32; g.m = g.t; g.sc = (red ? 2.3 : 1.3) * sc; g.s.position.copy(p); g.s.material.color.set(red ? '#ff2a1a' : '#ffffff'); g.s.visible = true; return g; }
  ring(p, size, color, d = .4, y = .15) { const r = this.rings.reduce((a, b) => (b.t < a.t ? b : a)); r.t = r.d = d; r.s = size; r.r.position.set(p.x, p.y + y, p.z); r.r.material.color.set(color); r.r.visible = true; }
  update(dt) {
    for (const a of this.arcs) if (a.t > 0) { a.t -= dt; a.m.material.uniforms.k.value = 1 - a.t / a.d; if (a.t <= 0) { a.m.visible = false; a.t = 0; } }
    for (const g of this.glints) if (g.t > 0) { g.t -= dt; const k = g.t / g.m; g.s.scale.setScalar(g.sc * Math.sin(clamp(k * 1.1) * Math.PI) + .01); g.s.material.rotation += dt * 3; if (g.t <= 0) { g.s.visible = false; g.t = 0; } }
    for (const r of this.rings) if (r.t > 0) { r.t -= dt; const k = 1 - r.t / r.d; r.r.scale.setScalar(.2 + r.s * (1 - (1 - k) ** 3)); r.r.material.opacity = (1 - k) * .8; if (r.t <= 0) { r.r.visible = false; r.t = 0; } }
    for (let i = 0; i < this.N; i++) { const v = this.V[i]; if (v.l <= 0) { if (this.S[i]) { this.S[i] = 0; this.C[i * 4 + 3] = 0; } continue; } v.l -= dt; const k = Math.max(0, v.l / v.m), j = i * 3; v.y -= v.g * dt; if (v.dr) { const q = Math.exp(-v.dr * dt); v.x *= q; v.y *= q; v.z *= q; } this.P[j] += v.x * dt; this.P[j + 1] += v.y * dt; this.P[j + 2] += v.z * dt; this.S[i] = v.s * (1 + (1 - k) * v.gr * 3) * (v.gr ? 1 : .4 + k * .6); this.C[i * 4 + 3] = v.a * Math.min(1, k * 2); }
    for (const n of ['position', 'col', 'sz']) this.pg.attributes[n].needsUpdate = true;
  }
}
const _c = new THREE.Color();
/* 날아가는 검기 */
export function waveMesh(c1, c2) { const m = new THREE.Mesh(arcG, arcMat()); m.material.uniforms.c.value.set(c1); m.material.uniforms.c2.value.set(c2); m.material.uniforms.k.value = .52; m.frustumCulled = false; m.renderOrder = 6; const g = new THREE.Group(); g.add(m); m.rotation.z = -1.25; m.scale.setScalar(1.7); m.position.z = -1.2; return g; }

/* 먹선 + 종이 후처리 */
export class Post {
  constructor(r, q) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.u = { tC: { value: null }, tD: { value: null }, tP: { value: paperTex() }, res: { value: new THREE.Vector2() }, px: { value: 1 }, n: { value: .15 }, f: { value: 1400 }, t: { value: 0 }, hurt: { value: 0 }, gray: { value: 0 }, line: { value: 1 }, fog: { value: .01 }, ink: { value: 0 } };
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D tC,tD,tP;uniform vec2 res;uniform float px,n,f,t,hurt,gray,line,fog,ink;
      float D(vec2 p){float z=texture2D(tD,p).x*2.-1.;return 2.*n*f/(f+n-z*(f-n));}
      void main(){vec3 pp=texture2D(tP,gl_FragCoord.xy/(256.*px)).rgb;vec2 w=(texture2D(tP,gl_FragCoord.xy/(900.*px)).rg-.86)*2.5;vec2 q=u;vec2 e=px*1.05/res;vec2 j=w*e*1.2;
      vec3 c=texture2D(tC,q).rgb;float d=D(q+j);float a=D(q+j+vec2(e.x,0.)),b=D(q+j-vec2(e.x,0.)),g=D(q+j+vec2(0.,e.y)),h=D(q+j-vec2(0.,e.y));
      float mn=min(d,min(min(a,b),min(g,h)));float lap=abs(a+b-2.*d)+abs(g+h-2.*d);float ed=smoothstep(.018,.07,lap/mn);ed*=exp(-mn*fog*1.7)*smoothstep(190.,60.,mn);
      c=mix(c,c*vec3(.13,.12,.14),ed*line*.88);
      float L=dot(c,vec3(.3,.59,.11));c=mix(vec3(L),c,.8*(1.-gray));c=mix(c,c*c*(3.-2.*c),.35);
      c=pow(max(c,0.),vec3(1./2.2));c*=mix(vec3(1.),pp*1.13,.62);vec2 v=u-.5;float vg=dot(v,v);c*=1.-vg*.42;c=mix(c,vec3(.55,.06,.05),smoothstep(.1,.5,vg)*hurt);
      float m=texture2D(tP,u*vec2(1.3,.8)).r+texture2D(tP,u*3.7).g*.5;c=mix(c,vec3(.07,.065,.075),smoothstep(m-.2,m+.1,ink*1.75));gl_FragColor=vec4(c,1.);}` })));
    this.size(q);
  }
  size(q) {
    if (this.rt) this.rt.dispose(); const s = this.r.getDrawingBufferSize(new THREE.Vector2()); const d = new THREE.DepthTexture(s.x, s.y); d.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: q.msaa, depthTexture: d }); this.u.tC.value = this.rt.texture; this.u.tD.value = d; this.u.res.value.copy(s); this.u.px.value = Math.max(.8, s.y / 900);
  }
  render(scene, cam) { this.u.n.value = cam.near; this.u.f.value = cam.far; this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.r.setRenderTarget(null); this.r.render(this.scene, this.cam); }
}
