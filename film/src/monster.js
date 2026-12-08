// The nightmare: an ink-black serpent with a crown of horns, many eyes and lashing arms.
import * as THREE from 'three';
import { NOISE, WORLD_VERT, G } from './common.js';
import { OUT } from './materials.js';
import { hash } from './fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (c) => ({ value: new THREE.Color(c) });

export function inkMaterial(o = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 }, uRim: C(o.rim ?? '#b04cff'), uRim2: C('#ff2e7a'), uDeep: C('#0a0518'), uMid: C('#23103f'),
      uVein: { value: o.vein ?? 1 }, uDissolve: { value: 0 }, uFlash: { value: 0 }, uId: { value: o.id ?? 50 }, uScale: { value: o.scale ?? 0.35 },
      uFogColor: G.uFogColor, uFogDensity: G.uFogDensity,
    },
    vertexShader: WORLD_VERT,
    fragmentShader: /* glsl */ `
      ${OUT}
      ${NOISE}
      uniform float uTime, uVein, uDissolve, uFlash, uId, uScale, uFogDensity;
      uniform vec3 uRim, uRim2, uDeep, uMid, uFogColor;
      varying vec3 vW, vN, vVN; varying vec2 vUv; varying float vDepth;
      void main(){
        vec3 q = vW * uScale;
        vec3 warp = vec3(fbm3(q + vec3(0.0, -uTime * 0.7, 0.0)), fbm3(q + 4.0), fbm3(q + 9.0 + uTime * 0.2));
        float n = fbm3(q * 1.7 + warp * 2.2);
        float edge = 0.0;
        if(uDissolve > 0.0){
          float d = vnoise3(vW * 0.55) * 0.7 + vnoise3(vW * 1.9) * 0.3;
          if(d < uDissolve) discard;
          edge = smoothstep(uDissolve + 0.07, uDissolve, d);
        }
        vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
        vec3 Vd = normalize(cameraPosition - vW);
        vec3 col = mix(uDeep, uMid, smoothstep(0.48, 0.53, n));
        col = mix(col, uMid * 1.8, smoothstep(0.62, 0.64, n) * smoothstep(0.0, 0.6, N.y + 0.2));
        float fr = 1.0 - abs(dot(N, Vd));
        float rim = smoothstep(0.68, 0.74, fr + (n - 0.5) * 0.35);
        col += mix(uRim2, uRim, smoothstep(-0.4, 0.5, N.y + N.x * 0.4)) * rim * 0.95;
        float vein = smoothstep(0.012, 0.0, abs(fbm3(q * 1.3 + warp * 1.4 + 2.0) - 0.5)) * smoothstep(0.4, 0.6, vnoise3(q * 0.7 - uTime * 0.9));
        col += uRim2 * vein * uVein * 1.8;
        col += uFlash * vec3(1.6, 1.2, 0.8) * (0.35 + rim);
        col += edge * vec3(3.0, 1.8, 0.7);
        float fog = 1.0 - exp(-uFogDensity * max(vDepth - 2.0, 0.0));
        col = mix(col, uFogColor, fog * 0.75);
        oColor = vec4(col, 0.0);
        oData = vec4(normalize(vVN).xy * 0.5 + 0.5, vDepth, uId);
      }`,
  });
}

// a tube whose centre line and radius can change every frame
export class Tube {
  constructor(mat, seg = 60, rad = 16) {
    this.seg = seg; this.rad = rad;
    const g = new THREE.BufferGeometry();
    const n = (seg + 1) * (rad + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const idx = [];
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
      const a = i * (rad + 1) + j, b = a + 1, c = a + rad + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.pts = Array.from({ length: seg + 1 }, () => V());
  }
  set(path, radius) {
    const P = this.mesh.geometry.attributes.position.array, N = this.mesh.geometry.attributes.normal.array;
    const { seg, rad, pts } = this;
    for (let i = 0; i <= seg; i++) path(i / seg, pts[i]);
    const t = V(), nrm = V(0, 0, 1), bin = V(), prevT = V(), q = new THREE.Quaternion();
    for (let i = 0; i <= seg; i++) {
      t.copy(pts[Math.min(seg, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
      if (i === 0) { nrm.set(0, 0, 1); if (Math.abs(t.z) > 0.9) nrm.set(1, 0, 0); }
      else nrm.applyQuaternion(q.setFromUnitVectors(prevT, t));
      nrm.addScaledVector(t, -nrm.dot(t)).normalize();
      bin.crossVectors(t, nrm);
      prevT.copy(t);
      const r = radius(i / seg);
      for (let j = 0; j <= rad; j++) {
        const a = (j / rad) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const k = (i * (rad + 1) + j) * 3;
        const nx = nrm.x * c + bin.x * s, ny = nrm.y * c + bin.y * s, nz = nrm.z * c + bin.z * s;
        P[k] = pts[i].x + nx * r; P[k + 1] = pts[i].y + ny * r; P[k + 2] = pts[i].z + nz * r;
        N[k] = nx; N[k + 1] = ny; N[k + 2] = nz;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}

export function bezier(p0, p1, p2, p3, s, out) {
  const u = 1 - s;
  const a = u * u * u, b = 3 * u * u * s, c = 3 * u * s * s, d = s * s * s;
  return out.set(a * p0.x + b * p1.x + c * p2.x + d * p3.x, a * p0.y + b * p1.y + c * p2.y + d * p3.y, a * p0.z + b * p1.z + c * p2.z + d * p3.z);
}

export class Monster {
  constructor() {
    this.group = new THREE.Group();
    this.mat = inkMaterial({ scale: 0.22 });
    this.matArm = inkMaterial({ scale: 0.4, id: 51, vein: 0.8 });
    this.neck = new Tube(this.mat, 80, 36);
    this.group.add(this.neck.mesh);
    this.arms = [];
    for (let i = 0; i < 11; i++) { const t = new Tube(this.matArm, 56, 12); this.arms.push(t); this.group.add(t.mesh); }

    // head: displaced sphere with brow ridge and horns, facing +z
    const head = this.head = new THREE.Group();
    this.group.add(head);
    const skull = new THREE.IcosahedronGeometry(1, 40);
    const p = skull.attributes.position;
    const v = V();
    const nz = (x, y, z) => Math.sin(x * 5.1 + 1.3) * Math.sin(y * 4.3 + 0.7) * Math.sin(z * 4.7 + 2.1);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let r = 1 + 0.07 * nz(v.x, v.y, v.z) + 0.035 * nz(v.x * 2.6, v.y * 2.6, v.z * 2.6);
      // a deep gape across the lower front
      const mx = v.x / 0.78, my = (v.y + 0.36 - 0.24 * mx * mx) / 0.27;
      const gape = v.z > 0 ? Math.max(0, 1 - mx * mx - my * my) : 0;
      r -= 0.34 * Math.sqrt(gape);
      r += 0.17 * Math.exp(-((v.y - 0.34 - 0.16 * Math.abs(v.x)) ** 2) / 0.006) * Math.max(0, v.z) * Math.min(1, Math.abs(v.x) * 3 + 0.35);
      p.setXYZ(i, v.x * r * 1.08, v.y * r * 0.98, v.z * r * 0.96);
    }
    skull.computeVertexNormals();
    head.add(new THREE.Mesh(skull, this.mat));
    // mouth glow and teeth
    const mouthMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uOpen: { value: 0.3 } },
      vertexShader: WORLD_VERT,
      fragmentShader: /* glsl */ `
        ${OUT} ${NOISE}
        uniform float uTime, uOpen; varying vec3 vW, vN, vVN; varying vec2 vUv; varying float vDepth;
        void main(){
          vec2 q = vUv * 2.0 - 1.0;
          float r = length(q);
          float n = fbm2(vec2(atan(q.y, q.x) * 3.0, r * 3.0 - uTime * 2.2));
          vec3 col = mix(vec3(2.6, 0.5, 1.2), vec3(0.16, 0.0, 0.14), smoothstep(0.05, 0.8, r + (n - 0.5) * 0.7));
          col *= 0.5 + uOpen;
          oColor = vec4(col, 0.0);
          oData = vec4(0.5, 0.5, vDepth, 52.0);
        }`,
    });
    this.mouthMat = mouthMat;
    const maw = new THREE.Mesh(new THREE.SphereGeometry(0.62, 40, 20), mouthMat);
    maw.scale.set(1.12, 0.44, 0.5); maw.position.set(0, -0.28, 0.38);
    head.add(maw);
    const tooth = inkMaterial({ rim: '#e8d8ff', id: 53, vein: 0 });
    tooth.uniforms.uDeep.value.set('#cfc4e8'); tooth.uniforms.uMid.value.set('#f4ecff');
    this.toothMat = tooth;
    this.teeth = [new THREE.Group(), new THREE.Group()];
    head.add(...this.teeth);
    for (let i = 0; i < 2; i++) {
      for (let k = 0; k < 11; k++) {
        const x = -0.66 + k * 0.132;
        const mx = x / 0.8;
        const yc = -0.35 + 0.24 * mx * mx, half = 0.24 * Math.sqrt(Math.max(0, 1 - mx * mx));
        const len = (0.1 + 0.12 * hash(k * 3 + i * 17)) * (0.5 + 0.6 * (1 - Math.abs(mx)));
        const t = new THREE.Mesh(new THREE.ConeGeometry(0.042, len, 6), tooth);
        const y = i === 0 ? yc + half - len * 0.3 : yc - half + len * 0.3;
        t.position.set(x, y, Math.sqrt(Math.max(0.05, 1 - x * x - y * y)) * 0.9 - 0.07);
        t.rotation.z = (i === 0 ? Math.PI : 0) + (hash(k + i * 5) - 0.5) * 0.4;
        this.teeth[i].add(t);
      }
    }
    // eyes
    this.eyeMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uOpen: { value: 1 }, uInt: { value: 1 }, uTime: { value: 0 } },
      vertexShader: WORLD_VERT,
      fragmentShader: /* glsl */ `
        ${OUT}
        uniform float uOpen, uInt; varying vec3 vW, vN, vVN; varying vec2 vUv; varying float vDepth;
        void main(){
          vec2 q = vUv * 2.0 - 1.0;
          float h = uOpen * (1.0 - q.x * q.x) * (0.9 + 0.1 * q.x);
          if(abs(q.y) > h) discard;
          float slit = smoothstep(0.075, 0.05, abs(q.x) + q.y * q.y * 0.1);
          vec3 col = mix(vec3(2.4, 2.0, 2.6), vec3(2.2, 0.35, 1.4), smoothstep(0.1, 0.9, length(q)));
          col = mix(col, vec3(0.12, 0.0, 0.1), slit);
          oColor = vec4(col * uInt, 0.0);
          oData = vec4(0.5, 0.5, vDepth, 54.0);
        }`,
    });
    this.eyes = [];
    for (const [x, y, w, h, rz] of [[-0.43, 0.15, 0.36, 0.17, -0.38], [0.43, 0.15, 0.36, 0.17, 0.38], [-0.2, 0.52, 0.16, 0.08, -0.2], [0.22, 0.56, 0.13, 0.07, 0.3], [0.0, 0.34, 0.1, 0.055, 0], [-0.7, 0.36, 0.14, 0.065, -0.7], [0.68, 0.4, 0.12, 0.06, 0.6]]) {
      const e = new THREE.Mesh(new THREE.PlaneGeometry(w, h * 1.6), this.eyeMat);
      const dir = V(x, y, Math.sqrt(Math.max(0.08, 1 - x * x - y * y))).normalize();
      e.position.copy(dir).multiplyScalar(1.15);
      e.lookAt(dir.clone().multiplyScalar(3));
      e.rotateZ(rz);
      head.add(e);
      this.eyes.push(e);
    }
    // horns
    this.horns = [];
    const hornMat = this.mat;
    for (const [dx, dy, dz, len, r] of [[-0.75, 0.62, 0.0, 1.7, 0.2], [0.75, 0.62, 0.0, 1.7, 0.2], [-0.4, 0.9, -0.15, 1.15, 0.15], [0.4, 0.9, -0.15, 1.15, 0.15], [0, 0.95, -0.35, 1.5, 0.17], [-0.95, 0.15, -0.2, 1.0, 0.14], [0.95, 0.15, -0.2, 1.0, 0.14], [-0.85, -0.4, 0.05, 0.7, 0.1], [0.85, -0.4, 0.05, 0.7, 0.1]]) {
      const t = new Tube(hornMat, 18, 8);
      const base = V(dx, dy, dz).normalize().multiplyScalar(0.88);
      const out = V(dx, dy, dz).normalize();
      const p1 = base.clone().addScaledVector(out, len * 0.45);
      const p2 = base.clone().addScaledVector(out, len * 0.8).add(V(0, len * 0.16, -len * 0.28));
      const p3 = base.clone().addScaledVector(out, len * 0.88).add(V(-dx * len * 0.2, len * 0.34, -len * 0.55));
      t.set((s, o) => bezier(base, p1, p2, p3, s, o), (s) => r * (1 - s) ** 1.1 + 0.004);
      head.add(t.mesh);
    }
    // spikes along the neck
    this.spikes = [];
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1, 7).translate(0, 0.5, 0), this.mat);
      this.group.add(m); this.spikes.push(m);
    }
    this.p = [V(), V(), V(), V()];
    this.headPos = V(); this.headR = 5;
  }

  // o: { base, head, face (look target), headR, neckR, mouth, eyes, back (neck bow), arms:[{tip, from, r, curl}] }
  update(t, o) {
    const base = this.p[0].copy(o.base), head = this.headPos.copy(o.head);
    const R = this.headR = o.headR ?? 5;
    const nr = o.neckR ?? R * 0.62;
    const look = o.face ?? V(0, head.y, head.z + 100);
    const fwd = V().copy(look).sub(head).normalize();
    this.head.position.copy(head);
    this.head.scale.setScalar(R);
    this.head.lookAt(look);
    const back = o.back ?? 8;
    const end = this.p[3].copy(head).addScaledVector(fwd, -R * 0.55);
    this.p[1].set(base.x + Math.sin(t * 0.9) * R * 0.45 + R * 1.9, base.y + (head.y - base.y) * 0.55, base.z - back);
    this.p[2].copy(end).addScaledVector(fwd, -R * 1.4).add(V(Math.sin(t * 1.3 + 2) * R * 0.3 - R * 1.5, -R * 0.45, 0));
    this.neckRadius = (s) => nr * (1.55 - 0.75 * s) * (1 + 0.05 * Math.sin(s * 40 - t * 5));
    this.neck.set((s, out) => bezier(this.p[0], this.p[1], this.p[2], this.p[3], s, out), this.neckRadius);
    const tmp = V(), tg = V(), up = V(0, 1, 0);
    this.spikes.forEach((m, i) => {
      const s = 0.18 + (i / this.spikes.length) * 0.76;
      this.neckPoint(s, tmp, tg);
      const side = V().crossVectors(tg, V(1, 0, 0)).normalize();
      if (side.z > 0) side.negate();
      const dir = side.addScaledVector(V((i % 3) - 1, 0.1, 0), 0.65).addScaledVector(tg, -0.5).normalize();
      m.position.copy(tmp).addScaledVector(dir, this.neckRadius(s) * 0.85);
      m.quaternion.setFromUnitVectors(up, dir);
      m.scale.set(R * 0.22, R * (0.4 + 0.35 * hash(i)), R * 0.22);
    });
    const mouth = o.mouth ?? 0.3;
    this.mouthMat.uniforms.uTime.value = t; this.mouthMat.uniforms.uOpen.value = mouth;
    this.teeth[0].position.y = mouth * 0.05; this.teeth[1].position.y = -mouth * 0.06;
    this.eyeMat.uniforms.uOpen.value = o.eyes ?? 1;
    for (const m of [this.mat, this.matArm, this.toothMat]) m.uniforms.uTime.value = t;
    this.arms.forEach((a, i) => {
      const spec = o.arms?.[i];
      a.mesh.visible = spec !== null;
      if (spec === null) return;
      const side = i % 2 ? 1 : -1;
      const from = spec?.from ?? this.neckPoint(0.2 + 0.55 * hash(i * 7.3), V(), V());
      const tip = spec?.tip ?? V(from.x + side * (R * (1.8 + 1.6 * hash(i))) + Math.sin(t * (0.9 + hash(i * 2)) + i) * R * 0.5,
        from.y + R * (hash(i * 5) * 2.2 - 0.7) + Math.cos(t * 1.1 + i * 2) * R * 0.5, from.z + R * (hash(i * 9) * 1.6 - 0.4));
      const bend = spec?.bend ?? 1;                       // 0 = nearly straight between its ends
      const c1 = V().copy(from).lerp(tip, (1 - bend) * 0.33).add(V(side * R * 1.1 * bend, R * (hash(i * 11) - 0.3) * 1.6 * bend, R * 0.2 * bend));
      const c2 = V().copy(tip).lerp(from, 0.3).add(V(side * R * 0.4 * Math.sin(t * 1.7 + i) * bend, R * 0.9 * Math.cos(t * 1.4 + i * 3) * bend, 0));
      const r0 = spec?.r ?? R * 0.17;
      const wig = spec?.wig ?? R * 0.14;
      a.set((s, out) => {
        bezier(from, c1, c2, tip, s, out);
        const w = Math.sin(s * 11 - t * 6 + i) * wig * s * (1 - s) * 2.4;
        out.y += w; out.x += Math.cos(s * 9 - t * 5 + i * 2) * wig * s * (1 - s) * 1.8;
        return out;
      }, (s) => r0 * (1 - s) ** 0.85 + 0.03);
    });
  }
  neckPoint(s, out, tangent) {
    bezier(this.p[0], this.p[1], this.p[2], this.p[3], s, out);
    if (tangent) { bezier(this.p[0], this.p[1], this.p[2], this.p[3], Math.min(1, s + 0.01), tangent); tangent.sub(out).normalize(); }
    return out;
  }
  setDissolve(k, flash = 0) {
    for (const m of [this.mat, this.matArm, this.toothMat]) { m.uniforms.uDissolve.value = k; m.uniforms.uFlash.value = flash; }
    const alive = k < 0.35;
    for (const e of this.eyes) e.visible = alive;
    this.head.children.forEach((c) => { if (c.material === this.mouthMat) c.visible = alive; });
  }
}
