// Minimal skeleton: bones are axis aligned in rest pose; a pose is a local rotation (and offset) per bone.
import * as THREE from 'three';
import { surfaceNets, field, bounds } from './sdf.js';

const Q = () => new THREE.Quaternion();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _e = new THREE.Euler();

export class Rig {
  constructor(list) {             // [name, parent, [x,y,z]]
    this.bones = []; this.map = {};
    for (const [name, parent, p] of list) {
      const b = { name, i: this.bones.length, parent: parent ? this.map[parent] : null, rest: V(...p), q: Q(), t: V(), wq: Q(), wp: V(), s: new Float32Array(12) };
      this.bones.push(b); this.map[name] = b;
    }
    this.reset(); this.update();
  }
  reset() { for (const b of this.bones) { b.q.identity(); b.t.set(0, 0, 0); } }
  rot(name, x = 0, y = 0, z = 0) { this.map[name].q.setFromEuler(_e.set(x, y, z, 'YXZ')); }
  move(name, x, y, z) { this.map[name].t.set(x, y, z); }
  update() {
    const tmp = V(), m = new THREE.Matrix4();
    for (const b of this.bones) {
      if (b.parent) {
        const p = b.parent;
        b.wq.multiplyQuaternions(p.wq, b.q);
        b.wp.copy(b.rest).sub(p.rest).add(b.t).applyQuaternion(p.wq).add(p.wp);
      } else {
        b.wq.copy(b.q);
        b.wp.copy(b.rest).add(b.t);
      }
      // skin matrix: v' = R (v - rest) + wp
      m.makeRotationFromQuaternion(b.wq);
      const e = m.elements, s = b.s;
      tmp.copy(b.rest).applyQuaternion(b.wq);
      s[0] = e[0]; s[1] = e[4]; s[2] = e[8]; s[3] = b.wp.x - tmp.x;
      s[4] = e[1]; s[5] = e[5]; s[6] = e[9]; s[7] = b.wp.y - tmp.y;
      s[8] = e[2]; s[9] = e[6]; s[10] = e[10]; s[11] = b.wp.z - tmp.z;
    }
  }
  // transform a rest-space point as if rigidly attached to a bone
  point(name, p, out = V()) {
    const b = this.map[name];
    return out.set(p[0], p[1], p[2]).sub(b.rest).applyQuaternion(b.wq).add(b.wp);
  }
  dir(name, d, out = V()) { return out.set(d[0], d[1], d[2]).applyQuaternion(this.map[name].wq); }

  // two-bone IK in model space. upper/lower/end are bone names; pole picks the bend side.
  ik(upper, lower, end, target, pole) {
    const u = this.map[upper], l = this.map[lower], e = this.map[end];
    this.update();
    const root = u.wp.clone();
    const a = l.rest.distanceTo(u.rest), b = e.rest.distanceTo(l.rest);
    const to = V().copy(target).sub(root);
    let d = to.length();
    d = Math.max(Math.abs(a - b) + 1e-4, Math.min(a + b - 1e-4, d));
    to.normalize();
    const cosA = (a * a + d * d - b * b) / (2 * a * d);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const side = V().copy(pole).addScaledVector(to, -pole.dot(to)).normalize();
    const mid = V().copy(root).addScaledVector(to, a * cosA).addScaledVector(side, a * sinA);
    const endP = V().copy(root).addScaledVector(to, d);
    this.aim(upper, lower, V().copy(mid).sub(root));
    this.update();
    this.aim(lower, end, V().copy(endP).sub(l.wp));
    this.update();
  }
  // rotate 'bone' so that the segment bone->child points along dir (model space)
  aim(bone, child, dir) {
    const b = this.map[bone], c = this.map[child];
    const rest = V().copy(c.rest).sub(b.rest).normalize();
    const world = Q().setFromUnitVectors(rest, V().copy(dir).normalize());
    const pq = b.parent ? b.parent.wq : Q();
    b.q.copy(pq).invert().multiply(world);
  }
  // set a bone's world orientation
  orient(bone, worldQ) {
    const b = this.map[bone];
    const pq = b.parent ? b.parent.wq : Q();
    b.q.copy(pq).invert().multiply(worldQ);
  }
}

export class SkinMesh {
  // geo: {pos, nrm, idx}; weights: per vertex 4 bone indices + 4 weights
  constructor(rig, geo, ji, jw, extra, material) {
    this.rig = rig; this.rest = geo.pos; this.restN = geo.nrm; this.ji = ji; this.jw = jw;
    const g = this.geometry = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(geo.pos), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(geo.nrm), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRest', new THREE.BufferAttribute(geo.pos, 3));
    const n = geo.pos.length / 3;
    g.setAttribute('aReg', new THREE.BufferAttribute(extra.reg ?? new Float32Array(n * 4).fill(1), 4));
    g.setAttribute('aFace', new THREE.BufferAttribute(extra.face ?? new Float32Array(n), 1));
    g.setIndex(new THREE.BufferAttribute(geo.idx, 1));
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
  }
  update() {
    const P = this.geometry.attributes.position.array, N = this.geometry.attributes.normal.array;
    const R = this.rest, RN = this.restN, ji = this.ji, jw = this.jw, bones = this.rig.bones;
    for (let v = 0, n = R.length / 3; v < n; v++) {
      const o = v * 3, x = R[o], y = R[o + 1], z = R[o + 2], a = RN[o], b = RN[o + 1], c = RN[o + 2];
      let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
      for (let k = 0; k < 4; k++) {
        const w = jw[v * 4 + k];
        if (w <= 0) continue;
        const s = bones[ji[v * 4 + k]].s;
        px += w * (s[0] * x + s[1] * y + s[2] * z + s[3]);
        py += w * (s[4] * x + s[5] * y + s[6] * z + s[7]);
        pz += w * (s[8] * x + s[9] * y + s[10] * z + s[11]);
        qx += w * (s[0] * a + s[1] * b + s[2] * c);
        qy += w * (s[4] * a + s[5] * b + s[6] * c);
        qz += w * (s[8] * a + s[9] * b + s[10] * c);
      }
      const l = Math.hypot(qx, qy, qz) || 1;
      P[o] = px; P[o + 1] = py; P[o + 2] = pz;
      N[o] = qx / l; N[o + 1] = qy / l; N[o + 2] = qz / l;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
  }
}

// Skin weights from the distance of each vertex to the primitives bound to each bone.
export function weightsFor(rig, parts, pos, sigma) {
  const n = pos.length / 3;
  const ji = new Uint16Array(n * 4), jw = new Float32Array(n * 4);
  const byBone = new Map();
  for (const p of parts) {
    if (p.sub) continue;
    const i = rig.map[p.bone].i;
    if (!byBone.has(i)) byBone.set(i, []);
    byBone.get(i).push(p.f);
  }
  const list = [...byBone.entries()];
  const d = new Float64Array(list.length);
  for (let v = 0; v < n; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    let mn = 1e9;
    for (let b = 0; b < list.length; b++) {
      let m = 1e9;
      for (const f of list[b][1]) m = Math.min(m, f(x, y, z));
      d[b] = m; mn = Math.min(mn, m);
    }
    const top = [];
    for (let b = 0; b < list.length; b++) {
      const w = Math.exp(-(d[b] - mn) / sigma);
      if (w > 0.004) top.push([w, list[b][0]]);
    }
    top.sort((a, b) => b[0] - a[0]);
    top.length = Math.min(4, top.length);
    const s = top.reduce((a, t) => a + t[0], 0);
    for (let k = 0; k < top.length; k++) { ji[v * 4 + k] = top[k][1]; jw[v * 4 + k] = top[k][0] / s; }
  }
  return [ji, jw];
}

// Build a skinned mesh from primitive parts.
//  opts: { h: voxel, sigma, regions: [fn x4] (negative = inside), faceBone, material }
export function buildSkin(rig, parts, opts) {
  const fn = field(parts);
  const [mn, mx] = bounds(parts, opts.h * 3);
  const geo = surfaceNets(fn, mn, mx, opts.h);
  const [ji, jw] = weightsFor(rig, parts, geo.pos, opts.sigma ?? 0.018);
  const n = geo.pos.length / 3;
  const reg = new Float32Array(n * 4).fill(1);
  const face = new Float32Array(n);
  const fi = opts.faceBone ? rig.map[opts.faceBone].i : -1;
  for (let v = 0; v < n; v++) {
    const x = geo.pos[v * 3], y = geo.pos[v * 3 + 1], z = geo.pos[v * 3 + 2];
    (opts.regions ?? []).forEach((r, k) => { if (r) reg[v * 4 + k] = r(x, y, z); });
    for (let k = 0; k < 4; k++) if (ji[v * 4 + k] === fi) face[v] += jw[v * 4 + k];
  }
  const sm = new SkinMesh(rig, geo, ji, jw, { reg, face }, opts.material);
  sm.fn = fn;
  return sm;
}
