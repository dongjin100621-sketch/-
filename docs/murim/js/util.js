import * as THREE from './three.module.min.js';
export { THREE };
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (a) => a[(Math.random() * a.length) | 0];
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += noise(x, y) * a; n += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; } return s / n; };

/* 여러 도형을 색과 함께 하나로 합쳐 그리기 횟수를 줄인다 */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _v = new THREE.Vector3(), _n3 = new THREE.Matrix3();
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.stack = [new THREE.Matrix4()]; }
  push(x = 0, y = 0, z = 0, ry = 0) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m)); return this;
  }
  pop() { this.stack.pop(); return this; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    _m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    _m.premultiply(this.stack[this.stack.length - 1]); _n3.getNormalMatrix(_m);
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
    if (color) _c.set(color);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); this.n.push(_v.x, _v.y, _v.z);
      if (C && !color) this.c.push(C.getX(i), C.getY(i), C.getZ(i)); else this.c.push(_c.r, _c.g, _c.b);
    }
    return this;
  }
  box(c, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) { return this.add(BOX, c, x, y, z, rx, ry, rz, w, h, d); }
  cyl(c, x, y, z, rt, rb, h, seg = 8, rx = 0, rz = 0, ry = 0) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, ry, rz); }
  ball(c, x, y, z, r, sy = 1, sz = 1, det = 1, sx = 1) { return this.add(new THREE.IcosahedronGeometry(r, det), c, x, y, z, 0, 0, 0, sx, sy, sz); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const grad = new THREE.DataTexture(new Uint8Array([120, 176, 226, 255]), 4, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
export const toon = (o = {}) => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad, ...o });

/* 바람: 높이에 비례해 흔들리게 셰이더를 덧댄다 */
export const windU = { value: 0 };
export function windy(mat, amt, ref = 1) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = windU;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz;
    #else
      vec3 ip = vec3(0.);
    #endif
      float hh = max(position.y,0.)/${ref.toFixed(2)};
      float ww = sin(uT*1.3+ip.x*.21+ip.z*.17)+.5*sin(uT*2.9+ip.x*.7+position.x*2.);
      transformed.x += ww*hh*hh*${amt.toFixed(3)}; transformed.z += ww*.6*hh*hh*${amt.toFixed(3)};`);
  };
  mat.customProgramCacheKey = () => `w${amt}_${ref}`; // 재질마다 다른 셰이더로 만든다
  return mat;
}

/* 붓질: 물체의 자리에 맞춰 먹 자국을 덧그린다. 그림 파일 없이 바위 주름, 잎 뭉치, 흙과 풀의 결을 낸다 */
export const NOISE = 'float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13+p.y*3.71);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
const STROKE = `float crease(float a,float y){a+=n2(vec2(a*.13,y*.09))*7.;return n2(vec2(a*.6,y*.085))*.62+n2(vec2(a*1.9,y*.24))*.38;}
  vec3 rocky(vec3 c,vec3 w,vec3 n,float k,float far){float q=smoothstep(.35,.65,abs(n.x)/(abs(n.x)+abs(n.z)+.001));float s=mix(crease(w.x*k,w.y*k),crease(w.z*k,w.y*k),q);
  float dry=n2(vec2((w.x+w.z)*5.,w.y*1.3)*k);float ink=smoothstep(.55,.63,s+(dry-.5)*.12*far);float lit=smoothstep(.43,.33,s);c=mix(c,c*vec3(.42,.45,.52),ink*.72);return mix(c,c*1.2+.015,lit*.75);}`;
const DAB = {
  ground: `float far=smoothstep(70.,10.,length(vWp-cameraPosition));float st=smoothstep(.16,.42,1.-vWn.y);vec3 c=diffuseColor.rgb;float g=n2(vWp.xz*.55)*.55+n2(vWp.xz*2.3)*.45;float way=smoothstep(.0,.05,c.r-c.g);
    vec3 f=c*(.86+.28*g);f=mix(f,f*vec3(.72,.8,.7),smoothstep(.56,.64,n2(vWp.xz*vec2(1.7,2.9)))*.5*(1.-way)*far);f=mix(f,f*1.16,smoothstep(.74,.8,n2(vWp.xz*6.))*way*far*.8);f=mix(f,f*.8,smoothstep(.78,.84,n2(vWp.xz*4.3+9.))*way*far*.7);
    diffuseColor.rgb=mix(f,rocky(c,vWp,vWn,.55,far),st);`,
  rock: `diffuseColor.rgb=rocky(diffuseColor.rgb,vWp,vWn+.001,2.1,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.27,.16),smoothstep(.62,.95,vWn.y)*smoothstep(.42,.62,n2(vWp.xz*1.6))*.6);`,
  leaf: `if(vColor.g>vColor.r||vColor.r>.2){vec3 e=normalize(cameraPosition-vWp);float rim=abs(dot(normalize(vWn),e));vec2 p=vec2(dot(vWp.xz,vec2(.8,.6)),vWp.y)*7.;float d=n2(p)*.6+n2(p*2.1+4.)*.4;float far=smoothstep(60.,14.,length(vWp-cameraPosition));if(rim<.42*far&&d>.3+rim*1.15)discard;
    diffuseColor.rgb*=mix(1.,.66+.36*smoothstep(-.4,.8,vWn.y)+.42*smoothstep(.5,.66,d)-.3*smoothstep(.42,.32,d),.55+.45*far);}`,
};
export function dabs(mat, kind) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() || '';
  mat.onBeforeCompile = (s, r) => {
    prev?.call(mat, s, r);
    s.vertexShader = 'varying vec3 vWp,vWn;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 q=vec4(transformed,1.);vec3 nn=normal;
    #ifdef USE_INSTANCING
      q=instanceMatrix*q;nn=mat3(instanceMatrix)*nn;
    #endif
      vWp=(modelMatrix*q).xyz;vWn=normalize(mat3(modelMatrix)*nn); }`);
    s.fragmentShader = 'varying vec3 vWp,vWn;\n' + NOISE + STROKE + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{' + DAB[kind] + '}');
  };
  mat.customProgramCacheKey = () => key.slice(0, 40) + kind; return mat;
}
/* 사람의 가장자리에 도는 빛 */
export const rimU = { value: new THREE.Color('#fff') };
export function rim(mat) {
  mat.onBeforeCompile = (s) => { s.uniforms.uRim = rimU; s.fragmentShader = 'uniform vec3 uRim;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=uRim*pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.)*(.35+.65*diffuseColor.rgb)*.42;\n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => 'rim'; return mat;
}
