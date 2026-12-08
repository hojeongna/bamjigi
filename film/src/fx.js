// Effects drawn after the ink pass: instanced sprites, camera-facing ribbons, glow shells.
// Everything is rebuilt from scratch each frame, so a frame depends only on its time.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { FXU } from './engine.js';
import { celMaterial } from './materials.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const DEPTH = /* glsl */ `
uniform sampler2D tSceneData; uniform vec2 uResFx;
float depthFade(float d, float soft){
  float sd = texture(tSceneData, gl_FragCoord.xy / uResFx).b;
  return clamp((sd - d) / soft + 0.5, 0.0, 1.0);
}
`;

const blendProps = (mode) => mode === 'add'
  ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }
  : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// shapes: 0 soft glow, 1 four-point sparkle, 2 ink blob, 3 petal, 4 streak, 5 ring, 6 smoke puff, 7 hard dot
export class Sprites {
  constructor(max, mode = 'add') {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const attr = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('iPos', attr(3)); g.setAttribute('iCol', attr(4)); g.setAttribute('iPar', attr(4)); g.setAttribute('iVel', attr(3));
    this.max = max; this.n = 0; this.geo = g;
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, ...blendProps(mode),
      uniforms: { ...FXU, uAdd: { value: mode === 'add' ? 1 : 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 iPos, iVel; attribute vec4 iCol, iPar;
        varying vec2 vP; varying vec4 vC; varying float vShape, vD, vSeed, vSize;
        void main(){
          vec4 mv = viewMatrix * vec4(iPos, 1.0);
          float size = iPar.x, rot = iPar.y;
          vec2 p = position.xy;
          vec3 vv = mat3(viewMatrix) * iVel;
          float vl = length(vv.xy);
          vec2 off;
          if(vl > 1e-4){
            vec2 d = vv.xy / vl;
            off = d * p.x * (size + vl) + vec2(-d.y, d.x) * p.y * size;
          } else {
            float c = cos(rot), s = sin(rot);
            off = mat2(c, s, -s, c) * p * size;
          }
          mv.xy += off;
          vP = p; vC = iCol; vShape = iPar.z; vSeed = iPar.w; vD = -mv.z; vSize = size;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        ${DEPTH} ${NOISE}
        uniform float uAdd;
        varying vec2 vP; varying vec4 vC; varying float vShape, vD, vSeed, vSize;
        out vec4 o;
        void main(){
          int s = int(vShape + 0.5);
          float r = length(vP);
          float a = 0.0;
          if(s == 0){ a = exp(-r * r * 5.0) - 0.0067; }
          else if(s == 1){ vec2 q = abs(vP); a = max(0.0, 1.0 - (pow(q.x, 0.45) + pow(q.y, 0.45))) * 2.2 + exp(-r * r * 22.0) * 0.8; }
          else if(s == 2){ float n = vnoise(vP * 2.6 + vSeed * 31.0); a = smoothstep(0.05, -0.02, r - 0.55 - 0.45 * n); }
          else if(s == 3){ vec2 q = vP * vec2(1.0, 1.9); float d = length(q - vec2(0.0, 0.0)) - 0.9 + 0.25 * abs(vP.x) ; a = smoothstep(0.06, -0.02, d) * (0.75 + 0.25 * step(0.0, vP.y)); }
          else if(s == 4){ a = exp(-vP.y * vP.y * 7.0) * smoothstep(1.0, 0.2, abs(vP.x)); }
          else if(s == 5){ float w = 0.045 + 0.04 * vnoise(vec2(atan(vP.y, vP.x) * 9.0, vSeed)); a = exp(-pow((r - 0.86) / w, 2.0)) + 0.18 * smoothstep(0.2, 0.86, r) * step(r, 0.86); }
          else if(s == 6){ float n = fbm2(vP * 2.2 + vSeed * 17.0); a = smoothstep(1.0, 0.1, r + (n - 0.5) * 1.3) * (0.55 + 0.45 * n); }
          else { a = smoothstep(1.0, 0.75, r); }
          a = max(a, 0.0) * vC.a * depthFade(vD, max(0.05, vSize * 0.7));
          if(a < 0.003) discard;
          o = vec4(vC.rgb * a, uAdd > 0.5 ? 0.0 : min(a, 1.0));
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = mode === 'add' ? 3 : 1;
    this.col = new THREE.Color();
  }
  reset() { this.n = 0; this.geo.instanceCount = 0; }
  add(p, size, color, alpha = 1, shape = 0, rot = 0, seed = 0, vel = null) {
    if (this.n >= this.max || alpha <= 0 || size <= 0) return;
    const i = this.n++, a = this.geo.attributes;
    a.iPos.array.set([p.x, p.y, p.z], i * 3);
    const c = typeof color === 'string' ? this.col.set(color) : color;
    a.iCol.array.set([c.r, c.g, c.b, alpha], i * 4);
    a.iPar.array.set([size, rot, shape, seed], i * 4);
    a.iVel.array.set(vel ? [vel.x, vel.y, vel.z] : [0, 0, 0], i * 3);
  }
  commit() {
    this.geo.instanceCount = this.n;
    for (const k of ['iPos', 'iCol', 'iPar', 'iVel']) this.geo.attributes[k].needsUpdate = true;
  }
}

export class Ribbons {
  constructor(maxVerts = 60000, mode = 'add') {
    const g = new THREE.BufferGeometry();
    const attr = (n) => { const a = new THREE.BufferAttribute(new Float32Array(maxVerts * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('position', attr(3)); g.setAttribute('aCol', attr(4)); g.setAttribute('aUv', attr(3));
    const idx = new THREE.BufferAttribute(new Uint32Array(maxVerts * 6), 1); idx.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(idx);
    this.geo = g; this.max = maxVerts; this.nv = 0; this.ni = 0;
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...blendProps(mode),
      uniforms: { ...FXU, uAdd: { value: mode === 'add' ? 1 : 0 } },
      vertexShader: /* glsl */ `
        attribute vec4 aCol; attribute vec3 aUv;
        varying vec4 vC; varying vec3 vU; varying float vD;
        void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); vC = aCol; vU = aUv; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `
        ${DEPTH} ${NOISE}
        uniform float uAdd;
        varying vec4 vC; varying vec3 vU; varying float vD;
        out vec4 o;
        void main(){
          float y = abs(vU.y);
          float a;
          if(vU.z < 0.5) a = exp(-y * y * 4.0) * smoothstep(1.0, 0.7, y);              // soft glow
          else if(vU.z < 1.5) a = smoothstep(1.0, 0.82, y);                             // hard edged
          else a = smoothstep(1.0, 0.8, y + 0.7 * (fbm2(vec2(vU.x * 9.0, vU.y * 2.0)) - 0.45));  // brushy
          a *= vC.a * depthFade(vD, 0.25);
          vec3 c = vC.rgb;
          if(vU.z > 0.5 && vU.z < 1.5) c = mix(c, vec3(1.6), smoothstep(0.45, 0.0, y) * uAdd);
          if(a < 0.003) discard;
          o = vec4(c * a, uAdd > 0.5 ? 0.0 : min(a, 1.0));
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = mode === 'add' ? 4 : 2;
    this.col = new THREE.Color();
  }
  reset() { this.nv = 0; this.ni = 0; this.geo.setDrawRange(0, 0); }
  // pts: Vector3[], width: (s)=>half width, alpha: (s)=>alpha, color: string | (s)=>THREE.Color
  add(cam, pts, width, color, alpha = () => 1, style = 0) {
    const n = pts.length;
    if (n < 2 || this.nv + n * 2 > this.max) return;
    const P = this.geo.attributes.position.array, C = this.geo.attributes.aCol.array, U = this.geo.attributes.aUv.array, I = this.geo.index.array;
    const base = this.nv;
    const t = V(), side = V(), view = V();
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      t.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]);
      view.copy(cam.position).sub(pts[i]);
      side.crossVectors(t, view).normalize().multiplyScalar(typeof width === 'function' ? width(s) : width);
      const c = typeof color === 'function' ? color(s) : this.col.set(color);
      const a = alpha(s);
      for (let k = 0; k < 2; k++) {
        const v = base + i * 2 + k, sg = k ? -1 : 1;
        P[v * 3] = pts[i].x + side.x * sg; P[v * 3 + 1] = pts[i].y + side.y * sg; P[v * 3 + 2] = pts[i].z + side.z * sg;
        C[v * 4] = c.r; C[v * 4 + 1] = c.g; C[v * 4 + 2] = c.b; C[v * 4 + 3] = a;
        U[v * 3] = s; U[v * 3 + 1] = sg; U[v * 3 + 2] = style;
      }
      if (i < n - 1) {
        const a0 = base + i * 2;
        I.set([a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2], this.ni);
        this.ni += 6;
      }
    }
    this.nv += n * 2;
  }
  commit() {
    this.geo.setDrawRange(0, this.ni);
    for (const k of ['position', 'aCol', 'aUv']) this.geo.attributes[k].needsUpdate = true;
    this.geo.index.needsUpdate = true;
  }
}

export class FX {
  constructor() {
    this.scene = new THREE.Scene();
    this.dark = new Sprites(4000, 'alpha');
    this.darkR = new Ribbons(20000, 'alpha');
    this.glow = new Sprites(16000, 'add');
    this.lines = new Ribbons(90000, 'add');
    this.scene.add(this.dark.mesh, this.darkR.mesh, this.glow.mesh, this.lines.mesh);
    this.shells = [];
    this.cam = null;
  }
  reset(cam) {
    this.cam = cam;
    this.dark.reset(); this.glow.reset(); this.lines.reset(); this.darkR.reset();
    for (const s of this.shells) s.visible = false;
  }
  commit() { this.dark.commit(); this.glow.commit(); this.lines.commit(); this.darkR.commit(); }
  line(pts, width, color, alpha, style) { this.lines.add(this.cam, pts, width, color, alpha, style); }
}

// additive fresnel shell around a skinned character (spirit aura)
export function auraShell(skinMesh) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, ...blendProps('add'),
    uniforms: { ...FXU, uColor: { value: new THREE.Color('#ffb347') }, uInflate: { value: 0.02 }, uAmt: { value: 1 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aRest; uniform float uInflate, uTime; varying vec3 vN, vW, vR; varying float vD;
      void main(){
        vec3 n = normalize(normal);
        float f = sin(aRest.x * 41.0 + uTime * 9.0) * sin(aRest.y * 33.0 - uTime * 13.0) * sin(aRest.z * 29.0 + uTime * 7.0);
        vec3 p = position + n * uInflate * (1.0 + 0.9 * f) + vec3(0.0, uInflate * 0.8 * max(0.0, f), 0.0);
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); vR = aRest;
        vec4 mv = viewMatrix * w; vD = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${DEPTH} ${NOISE}
      uniform vec3 uColor; uniform float uAmt, uTime; varying vec3 vN, vW, vR; varying float vD;
      out vec4 o;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float fr = 1.0 - abs(dot(normalize(vN), V));
        float n = fbm3(vR * 14.0 + vec3(0.0, -uTime * 3.0, 0.0));
        float a = smoothstep(0.35, 0.95, fr) * smoothstep(0.3, 0.65, n) * uAmt;
        // only outside / at the rim of the body
        float sd = texture(tSceneData, gl_FragCoord.xy / uResFx).b;
        a *= (vD < sd + 0.25) ? 1.0 : 0.0;
        o = vec4(uColor * a, 0.0);
      }`,
  });
  const mesh = new THREE.Mesh(skinMesh.geometry, m);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 2.5;
  mesh.userData.source = skinMesh.mesh;
  return mesh;
}

// the long red scarf of the spirit form: a lit cloth ribbon with ink lines
export class Scarf {
  constructor(seg = 80) {
    this.seg = seg;
    const g = new THREE.BufferGeometry();
    const n = (seg + 1) * 5;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const rest = new Float32Array(n * 3);
    for (let i = 0; i <= seg; i++) for (let j = 0; j < 5; j++) { rest[(i * 5 + j) * 3] = i / seg; rest[(i * 5 + j) * 3 + 1] = (j - 2) / 2; }
    g.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
    const reg = new Float32Array(n * 4).fill(1);
    for (let i = 0; i <= seg; i++) for (let j = 0; j < 5; j++) {
      const s = i / seg;
      if ((j === 0 || j === 4) || (s > 0.84 && s < 0.88)) reg[(i * 5 + j) * 4] = -1;
    }
    g.setAttribute('aReg', new THREE.BufferAttribute(reg, 4));
    g.setAttribute('aFace', new THREE.BufferAttribute(new Float32Array(n), 1));
    const idx = [];
    for (let i = 0; i < seg; i++) for (let j = 0; j < 4; j++) {
      const a = i * 5 + j, b = a + 1, c = a + 5, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    g.setIndex(idx);
    this.geo = g;
    this.mat = celMaterial({ base: '#f0302a', c1: '#ffcf6a', id: 9, side: THREE.DoubleSide });
    this.mat.uniforms.uMotif.value = 1; this.mat.uniforms.uSelf.value = 0.1;
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
  // anchor, stream direction, up vector, length, half width, time, wave amplitude
  set(anchor, dir, up, len, wid, t, amp = 0.12, speed = 9, droop = 0) {
    const P = this.geo.attributes.position.array;
    const d = V().copy(dir).normalize();
    const side = V().crossVectors(d, up).normalize();
    const u = V().crossVectors(side, d).normalize();
    const pts = [];
    for (let i = 0; i <= this.seg; i++) {
      const s = i / this.seg;
      const grow = Math.min(1, s * 3);
      const w1 = Math.sin(s * 9.0 - t * speed) * amp * len * grow * (0.4 + s * 0.8);
      const w2 = Math.sin(s * 5.3 - t * speed * 0.73 + 1.7) * amp * 0.7 * len * grow * s;
      pts.push(V().copy(anchor).addScaledVector(d, s * len).addScaledVector(u, w1 - droop * s * s * len).addScaledVector(side, w2));
    }
    const tg = V(), across = V();
    for (let i = 0; i <= this.seg; i++) {
      const s = i / this.seg;
      tg.copy(pts[Math.min(this.seg, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
      const tw = Math.sin(s * 6.5 - t * speed * 0.6) * 0.9;
      across.copy(side).multiplyScalar(Math.cos(tw)).addScaledVector(u, Math.sin(tw));
      across.addScaledVector(tg, -across.dot(tg)).normalize();
      const w = wid * (0.55 + 0.75 * Math.sin(Math.min(1, s * 1.5) * 1.57)) * (s > 0.93 ? 1 - (s - 0.93) * 4 : 1);
      for (let j = 0; j < 5; j++) {
        const k = (i * 5 + j) * 3, f = (j - 2) / 2;
        const notch = s > 0.92 ? (1 - Math.abs(f)) * (s - 0.92) * len * 0.9 : 0;
        P[k] = pts[i].x + across.x * w * f - tg.x * notch;
        P[k + 1] = pts[i].y + across.y * w * f - tg.y * notch;
        P[k + 2] = pts[i].z + across.z * w * f - tg.z * notch;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
