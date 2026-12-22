/* 붓자국 검로, 먹 튐, 검기, 먹선 후처리 */
import { THREE, clamp, rand, NOISE } from './util.js';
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

/* 먹선 + 종이 후처리. 작은 화면에 밝은 곳만 뽑아 번지게 하고(빛 번짐, 빛줄기), 큰 화면에서 먹선·그늘·안개와 합친다 */
const quad = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r, q) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.hi = q.msaa > 2; this.glow = q.msaa > 0;
    this.u = { tC: { value: null }, tD: { value: null }, tB: { value: null }, tP: { value: paperTex() }, res: { value: new THREE.Vector2() }, px: { value: 1 }, n: { value: .15 }, f: { value: 1400 }, t: { value: 0 }, hurt: { value: 0 }, gray: { value: 0 }, line: { value: 1 }, fog: { value: .01 }, ink: { value: 0 }, iv: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, my: { value: 0 }, mist: { value: .5 }, fogC: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() } };
    const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: quad, fragmentShader });
    this.mainM = mat(`varying vec2 u;uniform sampler2D tC,tD,tP,tB;uniform vec2 res;uniform float px,n,f,t,hurt,gray,line,fog,ink,my,mist;uniform mat4 iv;uniform vec3 eye,fogC,sunC,sun;${NOISE}
      #define RN ${this.hi ? '14.' : '7.'}

      float D(vec2 p){float z=texture2D(tD,p).x*2.-1.;return 2.*n*f/(f+n-z*(f-n));}
      void main(){vec3 pp=texture2D(tP,gl_FragCoord.xy/(256.*px)).rgb;vec2 w=(texture2D(tP,gl_FragCoord.xy/(900.*px)).rg-.86)*2.5;vec2 q=u;vec2 e=px*1.05/res;vec2 j=w*e*1.2;
      vec3 c=texture2D(tC,q).rgb;float d=D(q+j);float a=D(q+j+vec2(e.x,0.)),b=D(q+j-vec2(e.x,0.)),g=D(q+j+vec2(0.,e.y)),h=D(q+j-vec2(0.,e.y));
      float mn=min(d,min(min(a,b),min(g,h)));float lap=abs(a+b-2.*d)+abs(g+h-2.*d);float ed=smoothstep(.018,.07,lap/mn);ed*=exp(-mn*fog*1.7)*smoothstep(190.,60.,mn);
      ${this.hi ? `if(d<60.){float oc=0.;float R=min(.5/d,.09);float an=h2(gl_FragCoord.xy)*6.28;for(int i=0;i<8;i++){float r=(float(i)+.5)/8.;an+=2.4;vec2 o=vec2(cos(an),sin(an)*res.x/res.y)*R*r;float v=d-D(q+o)-.03-d*.004;oc+=smoothstep(0.,.18,v)*smoothstep(1.4,.5,v);}c*=1.-min(oc/8.,.75)*.62*smoothstep(60.,25.,d)*vec3(1.,.95,.86);}` : ''}
      c=mix(c,c*vec3(.13,.12,.14),ed*line*.88);
      if(d<600.){vec4 W=iv*vec4(u*2.-1.,texture2D(tD,u).x*2.-1.,1.);vec3 p=W.xyz/W.w;float hz=smoothstep(3.4,-1.2,p.y-my)*(1.-exp(-d*.022))*smoothstep(3.,16.,d);float m=n2(p.xz*.055+vec2(t*.05,t*.02))*.65+n2(p.xz*.16-t*.06)*.35;c=mix(c,fogC*1.04,hz*smoothstep(.25,.75,m)*mist);}
      ${this.glow ? `vec4 bl=texture2D(tB,u);c+=bl.rgb*.6;float ray=0.;if(sun.z>0.){vec2 s=(sun.xy-u)/RN;vec2 k=u+s*h2(gl_FragCoord.xy+t)*.9;for(float i=0.;i<RN;i++){ray+=texture2D(tB,k).a*(1.-i/RN*.78);k+=s;}c+=sunC*ray/RN*sun.z*.34;}` : ''}
      c=max(c,0.)*1.16;c=mix(c,1.-exp(-(c-.6)/.4)*.4,step(.6,c));float L=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(L),c,1.14*(1.-gray)),0.);c=mix(c,c*c*(3.-2.*c),.34);c=mix(c*vec3(.93,.98,1.09),c*vec3(1.05,1.,.94),smoothstep(.05,.6,L));
      c=pow(max(c,0.),vec3(1./2.2));c*=mix(vec3(1.),pp*1.13,.62);vec2 v=u-.5;float vg=dot(v,v);c*=1.-vg*.42;c=mix(c,vec3(.55,.06,.05),smoothstep(.1,.5,vg)*hurt);
      float m=texture2D(tP,u*vec2(1.3,.8)).r+texture2D(tP,u*3.7).g*.5;c=mix(c,vec3(.07,.065,.075),smoothstep(m-.2,m+.1,ink*1.75));gl_FragColor=vec4(c,1.);}`, this.u);
    this.bu = { tS: { value: null }, tD: this.u.tD, d: { value: new THREE.Vector2() }, sun: this.u.sun, as: { value: 1 } };
    /* 밝은 곳은 색에, 해 둘레의 트인 하늘은 알파에 담는다 */
    this.brightM = mat(`varying vec2 u;uniform sampler2D tS,tD;uniform vec2 d;uniform vec3 sun;uniform float as;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=min(texture2D(tS,u+d*vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.)).rgb,vec3(3.));c*=.25;float l=max(c.r,max(c.g,c.b));vec2 s=(u-sun.xy)*vec2(as,1.);float sk=step(.9996,texture2D(tD,u).x)*smoothstep(.75,.0,length(s));gl_FragColor=vec4(c*smoothstep(.86,1.5,l),sk);}`, this.bu);
    this.blurM = mat('varying vec2 u;uniform sampler2D tS;uniform vec2 d;void main(){vec4 c=texture2D(tS,u)*.227;c+=(texture2D(tS,u+d*1.385)+texture2D(tS,u-d*1.385))*.316;c+=(texture2D(tS,u+d*3.231)+texture2D(tS,u-d*3.231))*.0703;gl_FragColor=c;}', this.bu);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mainM); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.size(q);
  }
  size(q) {
    if (this.rt) { this.rt.dispose(); this.sm?.forEach((x) => x.dispose()); } const s = this.r.getDrawingBufferSize(new THREE.Vector2()); const d = new THREE.DepthTexture(s.x, s.y); d.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: q.msaa, depthTexture: d }); this.u.tC.value = this.rt.texture; this.u.tD.value = d; this.u.res.value.copy(s); this.u.px.value = Math.max(.8, s.y / 900); this.bu.as.value = s.x / s.y;
    if (this.glow) { const w = Math.max(2, s.x >> 2), h = Math.max(2, s.y >> 2); this.sm = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })); this.u.tB.value = this.sm[0].texture; }
  }
  pass(m, src, dst, x, y) { this.mesh.material = m; this.bu.tS.value = src; this.bu.d.value.set(x, y); this.r.setRenderTarget(dst); this.r.render(this.scene, this.cam); }
  render(scene, cam, W, my) {
    const u = this.u; u.n.value = cam.near; u.f.value = cam.far; u.iv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); u.my.value = my; u.fogC.value.copy(W.cur.fog); u.sunC.value.copy(W.cur.sun); u.mist.value = W.cur.mist ?? .6;
    _s.copy(W.skyU.sunD.value).multiplyScalar(500).add(cam.position).project(cam); const e = Math.max(Math.abs(_s.x), Math.abs(_s.y)); u.sun.value.set(_s.x * .5 + .5, _s.y * .5 + .5, _s.z < 1 ? clamp((1.7 - e) / .7) : 0);
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam);
    if (this.glow) { const [a, b] = this.sm, w = a.width, h = a.height; this.pass(this.brightM, this.rt.texture, a, .25 / w, .25 / h); for (const k of [1, 2.2]) { this.pass(this.blurM, a.texture, b, k / w, 0); this.pass(this.blurM, b.texture, a, 0, k / h); } }
    this.mesh.material = this.mainM; this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
  }
}
const _s = new THREE.Vector3();
