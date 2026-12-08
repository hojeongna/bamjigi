// The child: bob hair with a cowlick, blue pyjamas with little stars.
import * as THREE from 'three';
import { Rig, buildSkin } from './rig.js';
import { ellipsoid, roundCone, flatten, surfacePoint, field } from './sdf.js';
import { celMaterial } from './materials.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Child {
  constructor() {
    this.group = new THREE.Group();
    const bones = [
      ['root', null, [0, 0.42, 0]], ['spine', 'root', [0, 0.50, 0]], ['chest', 'spine', [0, 0.61, 0]],
      ['neck', 'chest', [0, 0.73, 0]], ['head', 'neck', [0, 0.795, 0.005]],
    ];
    for (const [s, x] of [['l', 1], ['r', -1]]) {
      bones.push([s + '_sh', 'chest', [x * 0.095, 0.69, 0]], [s + '_el', s + '_sh', [x * 0.192, 0.575, -0.004]], [s + '_ha', s + '_el', [x * 0.268, 0.465, 0.006]]);
      bones.push([s + '_hip', 'root', [x * 0.062, 0.42, 0]], [s + '_kn', s + '_hip', [x * 0.072, 0.235, 0.004]], [s + '_ft', s + '_kn', [x * 0.078, 0.05, 0]]);
    }
    const rig = this.rig = new Rig(bones);
    this.meshes = [];
    const add = (sm) => { this.group.add(sm.mesh); this.meshes.push(sm); return sm; };

    // ---- body in pyjamas
    const parts = [];
    const P = (f, bone, k) => parts.push({ f, bone, k });
    P(roundCone([0, 0.435, 0], [0, 0.55, 0], 0.095, 0.086), 'root', 0.05);
    P(roundCone([0, 0.55, 0], [0, 0.66, -0.004], 0.086, 0.092), 'chest', 0.05);
    P(ellipsoid([0, 0.675, 0], [0.115, 0.058, 0.07]), 'chest', 0.035);
    P(roundCone([0, 0.70, 0], [0, 0.805, 0.006], 0.044, 0.04), 'neck', 0.016);
    const hands = [], fingers = [];
    for (const [s, x] of [['l', 1], ['r', -1]]) {
      P(roundCone([x * 0.09, 0.69, 0], [x * 0.192, 0.575, -0.004], 0.044, 0.034), s + '_sh', 0.022);
      P(roundCone([x * 0.192, 0.575, -0.004], [x * 0.258, 0.48, 0.004], 0.034, 0.03), s + '_el', 0.012);
      const H2 = (f, k) => fingers.push({ f, bone: s + '_ha', k });
      H2(roundCone([x * 0.258, 0.482, 0.004], [x * 0.276, 0.452, 0.007], 0.022, 0.019), 0.008);
      H2(ellipsoid([x * 0.28, 0.445, 0.008], [0.025, 0.029, 0.015]), 0.01);
      for (let i = 0; i < 3; i++) H2(roundCone([x * (0.268 + 0.014 * i), 0.428 + 0.004 * i, 0.009], [x * (0.274 + 0.019 * i), 0.392 + 0.009 * i, 0.013], 0.0082, 0.0064), 0.004);
      H2(roundCone([x * 0.266, 0.452, 0.016], [x * 0.254, 0.424, 0.033], 0.0098, 0.0068), 0.006);
      P(roundCone([x * 0.058, 0.43, 0], [x * 0.072, 0.235, 0.004], 0.058, 0.042), s + '_hip', 0.025);
      P(roundCone([x * 0.072, 0.235, 0.004], [x * 0.078, 0.07, 0], 0.042, 0.036), s + '_kn', 0.014);
      const foot = ellipsoid([x * 0.079, 0.035, 0.03], [0.036, 0.03, 0.058]);
      P(foot, s + '_ft', 0.012);
      hands.push(ellipsoid([x * 0.079, 0.03, 0.03], [0.05, 0.045, 0.075]));
    }
    const skinF = field([...hands.map((f) => ({ f, k: 0 })), { f: ellipsoid([0, 0.778, 0.005], [0.058, 0.042, 0.062]), k: 0 }]);
    const trim = (x, y, z) => Math.min(
      Math.abs(y - 0.727) - 0.012 + (Math.hypot(x, z) > 0.07 ? 1 : 0),
      Math.abs(Math.abs(x) - 0.249 - (0.49 - y) * 0.6) - 0.01 + (y > 0.53 || y < 0.40 ? 1 : 0),
      Math.hypot(x, y - 0.66, z - 0.095) - 0.012, Math.hypot(x, y - 0.60, z - 0.095) - 0.012);
    this.bodyMat = celMaterial({ base: '#6f8fd6', c1: '#ffd5bd', c2: '#f4f1ea', id: 11, stars: 1 });
    add(buildSkin(rig, parts, { h: 0.0078, sigma: 0.014, material: this.bodyMat, regions: [skinF, trim] }));
    const handMat = celMaterial({ base: '#ffd8c1', id: 14 });
    add(buildSkin(rig, fingers, { h: 0.0038, sigma: 0.01, material: handMat }));
    // a little white collar, which also shortens the neck
    const collar = [1, -1].map((x) => ({ f: flatten(roundCone([x * 0.012, 0.714, 0.081], [x * 0.064, 0.7, 0.07], 0.011, 0.021), [x * 0.038, 0.708, 0.077], [0, 0.5, 1], 0.24), bone: 'chest', k: 0 }));
    add(buildSkin(rig, collar, { h: 0.0036, material: celMaterial({ base: '#f6f2ea', id: 15, side: THREE.DoubleSide }) }));

    // ---- head
    const hp = [
      { f: ellipsoid([0, 0.912, -0.004], [0.132, 0.126, 0.128]), k: 0.03 },
      { f: ellipsoid([0, 0.872, 0.03], [0.108, 0.07, 0.092]), k: 0.045 },
      { f: ellipsoid([0, 0.84, 0.046], [0.05, 0.032, 0.054]), k: 0.045 },
      { f: ellipsoid([0.058, 0.862, 0.068], [0.042, 0.036, 0.04]), k: 0.035 },
      { f: ellipsoid([-0.058, 0.862, 0.068], [0.042, 0.036, 0.04]), k: 0.035 },
      { f: ellipsoid([0, 0.868, 0.123], [0.011, 0.009, 0.01]), k: 0.012 },
      { f: ellipsoid([0.128, 0.886, -0.006], [0.018, 0.028, 0.019]), k: 0.01 },
      { f: ellipsoid([-0.128, 0.886, -0.006], [0.018, 0.028, 0.019]), k: 0.01 },
    ].map((p) => ({ ...p, bone: 'head' }));
    const hm = this.headMat = celMaterial({ base: '#ffd8c1', id: 12, faceKind: 2 });
    const head = this.head = add(buildSkin(rig, hp, { h: 0.0055, material: hm, faceBone: 'head' }));
    const u = hm.uniforms;
    for (let i = 0; i < 2; i++) {
      const sx = i === 0 ? 1 : -1;
      const s = surfacePoint(head.fn, [0, 0.888, 0], [sx * 0.37, -0.012, 0.93], 0.3);
      const n = V(...s.n).lerp(V(sx * 0.28, 0, 0.96), 0.55).normalize();
      const r = V(0, 1, 0).cross(n).normalize();
      const up = n.clone().cross(r).normalize();
      u.uEyeP.value[i].set(...s.p); u.uEyeN.value[i].copy(n); u.uEyeR.value[i].copy(r); u.uEyeU.value[i].copy(up);
    }
    u.uEyeSize.value.set(0.0188, 0.0218);
    // keep the skin warm in the blue and violet night light
    for (const mm of [hm, handMat]) { mm.uniforms.uShadeMix.value = 0.55; mm.uniforms.uShadeOwn.value.set('#c4879a'); }
    const mp = surfacePoint(head.fn, [0, 0.842, 0], [0, 0, 1], 0.3);
    u.uMouthP.value.set(...mp.p);
    u.uIris.value.set('#2a1a16'); u.uIris2.value.set('#6c4232'); u.uLidColor.value.set('#4a2a24');

    // ---- hair
    const H = (f, k) => ({ f, bone: 'head', k });
    const hair = [H(ellipsoid([0, 0.93, -0.016], [0.142, 0.131, 0.142]), 0.02), H(ellipsoid([0, 0.872, -0.06], [0.12, 0.086, 0.082]), 0.04)];
    const lock = (a, b, r0, r1, nrm, flat, k) => hair.push(H(flatten(roundCone(a, b, r0, r1), a.map((v, i) => (v + b[i]) / 2), nrm, flat), k));
    for (const x of [1, -1]) {
      lock([x * 0.106, 0.955, -0.004], [x * 0.139, 0.866, 0.012], 0.052, 0.036, [1, 0, 0], 0.6, 0.02);
      lock([x * 0.139, 0.868, 0.012], [x * 0.112, 0.804, 0.046], 0.033, 0.004, [1, 0, 0.25], 0.55, 0.01);
      lock([x * 0.132, 0.89, -0.036], [x * 0.158, 0.822, -0.022], 0.026, 0.003, [1, 0, 0], 0.6, 0.008);
      hair.push(H(roundCone([x * 0.09, 0.9, -0.07], [x * 0.118, 0.822, -0.062], 0.05, 0.022), 0.02));
    }
    for (const bx of [-0.072, -0.026, 0.024, 0.07]) hair.push(H(roundCone([bx * 0.8, 0.885, -0.102], [bx * 1.2, 0.8, -0.098], 0.037, 0.004), 0.012));
    hair.push({ f: ellipsoid([0, 0.858, 0.132], [0.117, 0.12, 0.11]), bone: 'head', k: 0.01, sub: true });
    // fringe swept from a parting on her left
    for (const [a, b, r] of [
      [[0.046, 1.036, 0.052], [-0.108, 0.926, 0.092], 0.034], [[0.042, 1.04, 0.07], [-0.074, 0.944, 0.119], 0.031], [[0.04, 1.036, 0.08], [-0.026, 0.95, 0.133], 0.028],
      [[0.05, 1.036, 0.075], [0.07, 0.95, 0.12], 0.027], [[0.056, 1.03, 0.058], [0.112, 0.922, 0.088], 0.029],
    ]) lock(a, b, r, 0.005, [0, 0.45, 0.9], 0.42, 0.012);
    // cowlick: one thin springy strand
    hair.push(H(roundCone([0.0, 1.052, -0.014], [0.018, 1.074, -0.004], 0.0072, 0.0046), 0.01), H(roundCone([0.018, 1.074, -0.004], [0.044, 1.072, 0.01], 0.0046, 0.0016), 0.004));
    const ring = (x, y, z) => Math.abs(y - (1.004 - 1.3 * x * x)) - 0.0042 * (1 - Math.min(1, Math.abs(x) / 0.085)) + (z < 0.0 || Math.abs(x) > 0.085 ? 1 : 0) + (Math.abs(x - 0.022) < 0.007 ? 1 : 0);
    this.hairMat = celMaterial({ base: '#4b2f2c', c1: '#8a5a4c', id: 13 });
    this.hairMat.uniforms.uHair.value = 1;
    add(buildSkin(rig, hair, { h: 0.0044, material: this.hairMat, regions: [ring] }));

    this.pose({});
    this.face({});
  }

  face(o = {}) {
    const u = this.headMat.uniforms;
    u.uOpen.value = o.open ?? 1;
    u.uMood.value = o.mood ?? 0;
    u.uSmile.value = o.smile ?? 0.3;
    u.uMouthOpen.value = o.mouth ?? 0;
    u.uBrow.value = o.brow ?? 0.001;
    u.uBlush.value = o.blush ?? 0.5;
    u.uTear.value = o.tear ?? 0;
    u.uTilt.value = o.tilt ?? 0;
    u.uLook.value.set(...(o.look ?? [0, 0]));
  }

  // o: { t:[x,y,z] root offset, root:[rx,ry,rz], spine:[], chest:[], neck:[], head:[], lh:[x,y,z] hand target (model space), rh, lp/rp elbow pole,
  //      lleg:[hipX, kneeX, spread], rleg }
  pose(o) {
    const r = this.rig;
    r.reset();
    r.move('root', ...(o.t ?? [0, 0, 0]));
    r.rot('root', ...(o.root ?? [0, 0, 0]));
    for (const b of ['spine', 'chest', 'neck', 'head']) r.rot(b, ...(o[b] ?? [0, 0, 0]));
    r.move('head', 0, -0.017, 0);                 // head sits down onto the shoulders
    for (const [s, x] of [['l', 1], ['r', -1]]) {
      const leg = o[s + 'leg'] ?? [0, 0, 0];
      r.rot(s + '_hip', leg[0], 0, leg[2] * x);
      r.rot(s + '_kn', leg[1], 0, 0);
      r.rot(s + '_ft', leg[3] ?? 0, 0, 0);
    }
    r.update();
    for (const [s, x] of [['l', 1], ['r', -1]]) {
      const tgt = o[s + 'h'];
      if (tgt) {
        const pole = o[s + 'p'] ?? [x * 0.6, -0.6, -0.5];
        r.ik(s + '_sh', s + '_el', s + '_ha', V(...tgt), V(...pole).normalize());
        r.rot(s + '_ha', ...(o[s + 'w'] ?? [0, 0, 0]));
      } else {
        r.rot(s + '_sh', 0, 0, -x * 0.55);
        r.rot(s + '_el', -0.15, 0, -x * 0.1);
      }
    }
    r.update();
    for (const m of this.meshes) m.update();
  }

  world(bone, rest, out = V()) {
    this.rig.point(bone, rest, out);
    this.group.updateMatrixWorld();
    return out.applyMatrix4(this.group.matrixWorld);
  }
  headWorld(out) { return this.world('head', [0, 0.9, 0.05], out); }
}
