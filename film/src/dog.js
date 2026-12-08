// Bori: a yellow village dog — one ear up, one ear folded, red neckerchief.
// kinds: 'old' (grey muzzle, tired eyes), 'spirit' (young, luminous), 'puppy'.
import * as THREE from 'three';
import { Rig, SkinMesh, buildSkin, weightsFor } from './rig.js';
import { ellipsoid, roundCone, flatten, surfacePoint, surfaceNets, field } from './sdf.js';
import { celMaterial } from './materials.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// 2D outlines of the shapes in the child's drawing (after Inigo Quilez's distance functions)
function sdHeart(x, y, tipY, h) {           // tip at (0, tipY), total height h
  const s = h / 1.104;
  const px = Math.abs(x) / s, py = (y - tipY) / s;
  if (py + px > 1) return (Math.hypot(px - 0.25, py - 0.75) - Math.SQRT2 / 4) * s;
  const m = 0.5 * Math.max(px + py, 0);
  return Math.sqrt(Math.min(px * px + (py - 1) * (py - 1), (px - m) ** 2 + (py - m) ** 2)) * Math.sign(px - py) * s;
}
function sdStar(x, y, r, rf = 0.5) {
  const kx = 0.809016994, ky = -0.587785252;
  let px = Math.abs(x), py = y;
  let m = 2 * Math.max(kx * px + ky * py, 0); px -= m * kx; py -= m * ky;
  m = 2 * Math.max(-kx * px + ky * py, 0); px += m * kx; py -= m * ky;
  px = Math.abs(px); py -= r;
  const bx = rf * -ky, by = rf * kx - 1;
  const h = Math.min(r, Math.max(0, (px * bx + py * by) / (bx * bx + by * by)));
  return Math.hypot(px - bx * h, py - by * h) * Math.sign(py * bx - px * by);
}

const KINDS = {
  old: { head: 1.03, leg: 1.0, body: 1.0, muzzle: 1.05, fluff: 0.9, ear: 1.08, h: 0.0085, eye: [0.0175, 0.017], tailFat: 1.0 },
  spirit: { head: 1.0, leg: 1.1, body: 1.06, muzzle: 1.12, fluff: 1.28, ear: 1.18, h: 0.0095, eye: [0.022, 0.0225], tailFat: 1.15 },
  puppy: { head: 1.42, leg: 0.64, body: 0.74, muzzle: 0.55, fluff: 1.1, ear: 0.82, h: 0.0095, eye: [0.028, 0.034], tailFat: 0.85 },
};

const PAL = {
  old: { base: '#ad8a6c', cream: '#d9cfc0', dark: '#8d7060', grey: '#e9e7e6', ear: '#8f6f5c', inner: '#c4a093', nose: '#4a3f43' },
  spirit: { base: '#f5a83c', cream: '#fbe6b8', dark: '#e0802a', grey: '#fbe6b8', ear: '#e27420', inner: '#f8c898', nose: '#3a1c20' },
  puppy: { base: '#e8ad66', cream: '#fff0d4', dark: '#d18e4c', grey: '#fff0d4', ear: '#c9813f', inner: '#f5c3a8', nose: '#2a2024' },
};

export class Dog {
  constructor(kind = 'old') {
    const P = this.P = KINDS[kind];
    this.kind = kind;
    const pal = this.pal = PAL[kind];
    this.group = new THREE.Group();

    const ys = 0.52 * (P.leg - 1);
    const T = (x, y, z) => [x, y + ys, z * P.body];
    const L = (x, y, z) => [x, y * P.leg, z * P.body];
    const H0 = [0, 0.80, 0.34];
    const H = T(...H0);
    const hs = P.head;
    const HD = (x, y, z) => [H[0] + (x - H0[0]) * hs, H[1] + (y - H0[1]) * hs, H[2] + (z - H0[2]) * hs];
    const MZ = (x, y, z) => HD(x, y, 0.45 + (z - 0.45) * P.muzzle);
    this.HD = HD; this.MZ = MZ; this.T = T;

    const old = kind === 'old';
    const e = P.ear;
    // ear spine: base, middle, tip.  Young: left stands, right folds.  Old: the left sags half way, the right hangs by the cheek.
    const earPts = old ? {
      l: [HD(0.062, 0.915, 0.378), HD(0.128, 0.945, 0.37), HD(0.178, 0.878, 0.392)],
      r: [HD(-0.062, 0.91, 0.378), HD(-0.128, 0.898, 0.386), HD(-0.142, 0.795, 0.41)],
    } : {
      l: [HD(0.062, 0.915, 0.378), HD(0.098, 0.915 + 0.08 * e, 0.368), HD(0.118, 0.915 + 0.15 * e, 0.36)],
      r: [HD(-0.062, 0.915, 0.378), HD(-0.064 - 0.052 * e, 0.915 + 0.072 * e, 0.376), HD(-0.07 - 0.098 * e, 0.915 + 0.02 * e, 0.43)],
    };
    // tail spine: the old tail hangs, the young one curls up
    const tp = old
      ? [T(0, 0.575, -0.30), T(0, 0.50, -0.40), T(0, 0.395, -0.44), T(0, 0.29, -0.438), T(0, 0.205, -0.395)]
      : [T(0, 0.585, -0.31), T(0, 0.70, -0.45), T(0, 0.82, -0.47), T(0, 0.90, -0.39), T(0, 0.895, -0.30)];
    const bones = [
      ['root', null, T(0, 0.53, -0.04)],
      ['pelvis', 'root', T(0, 0.54, -0.18)],
      ['chest', 'root', T(0, 0.54, 0.06)],
      ['neck', 'chest', T(0, 0.62, 0.22)],
      ['head', 'neck', H],
      ['jaw', 'head', HD(0, 0.80, 0.42)],
      ['earL', 'head', earPts.l[0]],
      ['earL2', 'earL', earPts.l[1]],
      ['earR', 'head', earPts.r[0]],
      ['earR2', 'earR', earPts.r[1]],
      ['tail0', 'pelvis', tp[0]],
      ['tail1', 'tail0', tp[1]],
      ['tail2', 'tail1', tp[2]],
      ['tail3', 'tail2', tp[3]],
      // loose cloth of the neckerchief, so it can lag behind the body
      ['kc', 'chest', T(0, 0.575, 0.29)],
      ['kt', 'neck', T(0.085, 0.665, 0.22)],
    ];
    for (const [s, sx] of [['l', 1], ['r', -1]]) {
      bones.push(
        ['f' + s + '_upper', 'chest', L(sx * 0.098, 0.50, 0.17)],
        ['f' + s + '_lower', 'f' + s + '_upper', L(sx * 0.112, 0.285, 0.135)],
        ['f' + s + '_paw', 'f' + s + '_lower', L(sx * 0.114, 0.062, 0.185)],
        ['h' + s + '_upper', 'pelvis', L(sx * 0.092, 0.51, -0.22)],
        ['h' + s + '_lower', 'h' + s + '_upper', L(sx * 0.118, 0.33, -0.12)],
        ['h' + s + '_foot', 'h' + s + '_lower', L(sx * 0.12, 0.18, -0.31)],
        ['h' + s + '_paw', 'h' + s + '_foot', L(sx * 0.12, 0.055, -0.28)],
      );
    }
    const rig = this.rig = new Rig(bones);

    // ---- body
    const parts = [];
    const add = (f, bone, k) => parts.push({ f, bone, k });
    const fl = P.fluff;
    if (old) {
      // thin and sway-backed: bony shoulders and hips with a dip between them, slack skin at the throat
      add(ellipsoid(T(0, 0.51, 0.10), [0.128, 0.163, 0.172]), 'chest', 0.075);
      add(ellipsoid(T(0, 0.50, 0.188), [0.1, 0.128, 0.09]), 'chest', 0.055);
      add(roundCone(T(0, 0.535, 0.07), T(0, 0.497, -0.065), 0.115, 0.104), 'root', 0.075);
      add(roundCone(T(0, 0.497, -0.065), T(0, 0.54, -0.17), 0.104, 0.108), 'root', 0.075);
      add(ellipsoid(T(0, 0.53, -0.21), [0.116, 0.122, 0.13]), 'pelvis', 0.065);
      for (const sx of [1, -1]) {
        add(ellipsoid(T(sx * 0.046, 0.632, 0.08), [0.042, 0.044, 0.07]), 'chest', 0.05);
        add(ellipsoid(T(sx * 0.052, 0.617, -0.205), [0.034, 0.03, 0.056]), 'pelvis', 0.05);
      }
      add(roundCone(T(0, 0.585, 0.19), HD(0, 0.815, 0.36), 0.108, 0.082), 'neck', 0.06);
      add(ellipsoid(T(0, 0.63, 0.235), [0.092, 0.1, 0.09]), 'neck', 0.05);
      add(ellipsoid(T(0, 0.578, 0.268), [0.056, 0.082, 0.056]), 'neck', 0.045);
    } else {
      add(ellipsoid(T(0, 0.525, 0.10), [0.138, 0.165, 0.18]), 'chest', 0.08);
      add(ellipsoid(T(0, 0.515, 0.19), [0.102 * fl, 0.135 * fl, 0.09 * fl]), 'chest', 0.06);
      add(roundCone(T(0, 0.545, 0.06), T(0, 0.55, -0.16), 0.128, 0.112), 'root', 0.08);
      add(ellipsoid(T(0, 0.545, -0.21), [0.125, 0.14, 0.145]), 'pelvis', 0.07);
      add(roundCone(T(0, 0.60, 0.19), HD(0, 0.815, 0.36), 0.108 * fl, 0.082), 'neck', 0.06);
      add(ellipsoid(T(0, 0.655, 0.235), [0.112 * fl, 0.11 * fl, 0.105 * fl]), 'neck', 0.05);
    }
    // head
    add(ellipsoid(HD(0, 0.862, 0.39), [0.117 * hs, 0.108 * hs, 0.11 * hs]), 'head', 0.035);
    for (const sx of [1, -1]) {
      add(ellipsoid(HD(sx * 0.062, 0.822, 0.415), [0.062 * hs, 0.054 * hs, 0.06 * hs]), 'head', 0.03);
      add(ellipsoid(HD(sx * 0.047, 0.893, 0.463), [0.034 * hs, 0.02 * hs, 0.024 * hs]), 'head', 0.028);
      if (old) add(ellipsoid(HD(sx * 0.043, 0.792, 0.462), [0.032, 0.04, 0.046]), 'head', 0.022);   // jowls
    }
    add(roundCone(HD(0, 0.833, 0.455), MZ(0, 0.822, 0.565), 0.062 * hs, 0.04 * hs), 'head', 0.026);
    // legs
    const R = old ? { fu: [0.065, 0.036], fl: [0.035, 0.028], hu: [0.084, 0.044], hl: [0.043, 0.026], paw: 0.032 }
      : { fu: [0.074, 0.042], fl: [0.042, 0.031], hu: [0.096, 0.052], hl: [0.052, 0.029], paw: 0.038 * Math.max(P.leg, 0.9) };
    for (const [s, sx] of [['l', 1], ['r', -1]]) {
      add(roundCone(L(sx * 0.088, 0.50, 0.16), L(sx * 0.112, 0.29, 0.14), R.fu[0], R.fu[1]), 'f' + s + '_upper', 0.04);
      add(roundCone(L(sx * 0.112, 0.29, 0.14), L(sx * 0.114, 0.07, 0.183), R.fl[0], R.fl[1]), 'f' + s + '_lower', 0.018);
      add(ellipsoid(L(sx * 0.114, 0.038, 0.208), [0.044, R.paw, 0.062]), 'f' + s + '_paw', 0.018);
      add(roundCone(L(sx * 0.075, 0.52, -0.215), L(sx * 0.116, 0.35, -0.14), R.hu[0], R.hu[1]), 'h' + s + '_upper', 0.04);
      add(roundCone(L(sx * 0.118, 0.34, -0.13), L(sx * 0.12, 0.185, -0.31), R.hl[0], R.hl[1]), 'h' + s + '_lower', 0.02);
      add(roundCone(L(sx * 0.12, 0.185, -0.31), L(sx * 0.12, 0.062, -0.285), R.hl[1], R.hl[1]), 'h' + s + '_foot', 0.014);
      add(ellipsoid(L(sx * 0.12, 0.037, -0.258), [0.043, R.paw, 0.057]), 'h' + s + '_paw', 0.018);
      if (old) {
        add(ellipsoid(L(sx * 0.113, 0.288, 0.126), [0.038, 0.04, 0.038]), 'f' + s + '_lower', 0.018);
        add(ellipsoid(L(sx * 0.12, 0.19, -0.318), [0.03, 0.033, 0.033]), 'h' + s + '_foot', 0.014);
      }
    }
    const creamParts = [
      { f: ellipsoid(MZ(0, 0.794, 0.54), [0.075 * hs, 0.05 * hs, 0.1 * hs * Math.max(P.muzzle, 0.8)]) },
      { f: ellipsoid(HD(0, 0.775, 0.43), [0.09 * hs, 0.055 * hs, 0.075 * hs]) },
      { f: ellipsoid(HD(0, 0.875, 0.50), [0.017 * hs, 0.065 * hs, 0.05 * hs]) },
      { f: ellipsoid(T(0, 0.55, 0.285), [0.1, 0.19, 0.1]) },
      { f: ellipsoid(T(0, 0.40, 0.0), [0.1, 0.075, 0.30]) },
      { f: ellipsoid(HD(0.05, 0.911, 0.485), [0.016 * hs, 0.011 * hs, 0.03 * hs]) },
      { f: ellipsoid(HD(-0.05, 0.911, 0.485), [0.016 * hs, 0.011 * hs, 0.03 * hs]) },
    ];
    const cream = field(creamParts.map((p) => ({ ...p, k: 0.0 })));
    const paws = (x, y, z) => y - (old ? 0.058 : 0.095 * Math.max(P.leg, 0.85));
    const creamR = (x, y, z) => Math.min(cream(x, y, z), paws(x, y, z));
    const saddle = ellipsoid(T(0, 0.70, -0.08), [0.16, 0.075, 0.30]);
    const greyParts = [
      ellipsoid(MZ(0, 0.825, 0.553), [0.078, 0.072, 0.105]),               // muzzle
      ellipsoid(HD(0, 0.772, 0.45), [0.082, 0.045, 0.085]),                 // chin
      ellipsoid(HD(0, 0.885, 0.49), [0.017, 0.062, 0.05]),                  // thin blaze
      ...[1, -1].map((sx) => ellipsoid(HD(sx * 0.052, 0.87, 0.482), [0.034, 0.036, 0.04])),    // rings round the eyes
      ...[1, -1].map((sx) => ellipsoid(HD(sx * 0.052, 0.912, 0.464), [0.038, 0.022, 0.046])),  // white brows
    ];
    const grey = (x, y, z) => Math.min(...greyParts.map((f) => f(x, y, z)));
    const mat = this.mat = celMaterial({ base: pal.base, c1: pal.dark, c2: pal.cream, c3: pal.grey, c4: pal.base, id: 2, faceKind: 1 });
    if (old) { mat.uniforms.uGrizzle.value = 1; mat.uniforms.uAge.value = 1; }
    const body = this.body = buildSkin(rig, parts, {
      h: P.h, sigma: 0.016, faceBone: 'head', material: mat,
      regions: [saddle, creamR, kind === 'old' ? grey : null, null],
    });
    this.group.add(body.mesh);
    this.meshes = [body];

    // ---- face placement
    const centre = HD(0, 0.862, 0.40);
    const u = mat.uniforms;
    for (let i = 0; i < 2; i++) {
      const sx = i === 0 ? 1 : -1;
      const s = surfacePoint(body.fn, centre, [sx * 0.47, 0.07, 0.86], 0.3);
      const n = V(...s.n).lerp(V(sx * 0.4, 0.05, 0.92), 0.5).normalize();
      const r = V(0, 1, 0).cross(n).normalize();
      const up = n.clone().cross(r).normalize();
      u.uEyeP.value[i].set(...s.p); u.uEyeN.value[i].copy(n); u.uEyeR.value[i].copy(r); u.uEyeU.value[i].copy(up);
    }
    u.uEyeSize.value.set(P.eye[0] * 1.0, P.eye[1]);
    u.uMouthP.value.set(...MZ(0, 0.808, 0.605));
    u.uLidColor.value.set(pal.dark);
    if (kind === 'spirit') { u.uIris.value.set('#8a3a10'); u.uIris2.value.set('#ffb52e'); }
    if (old) { u.uIris.value.set('#35271f'); u.uIris2.value.set('#80675a'); u.uLidColor.value.set('#6e564a'); }

    const makePart = (list, matl, h, opts = {}) => {
      const sm = buildSkin(rig, list, { h, sigma: opts.sigma ?? 0.02, material: matl, regions: opts.regions });
      this.group.add(sm.mesh); this.meshes.push(sm);
      return sm;
    };
    // nose
    const noseMat = celMaterial({ base: pal.nose, id: 3, spec: 0.35 });
    makePart([{ f: ellipsoid(MZ(0, 0.838, 0.598), [0.029 * hs, 0.021 * hs, 0.022 * hs]), bone: 'head' },
      { f: ellipsoid(MZ(0, 0.826, 0.604), [0.014 * hs, 0.016 * hs, 0.016 * hs]), bone: 'head', k: 0.008 }], noseMat, 0.0035);
    // lower jaw + tongue
    const jawMat = this.jawMat = celMaterial({ base: kind === 'old' ? pal.grey : pal.cream, id: 4 });
    makePart([{ f: roundCone(HD(0, 0.805, 0.425), MZ(0, 0.802, 0.532), 0.031 * hs, 0.017 * hs), bone: 'jaw' }], jawMat, 0.005);
    this.mouthMat = celMaterial({ base: '#8e2f3a', id: 4 });
    this.tongue = makePart([{ f: flatten(roundCone(HD(0, 0.810, 0.43), MZ(0, 0.808, 0.54), 0.02 * hs, 0.017 * hs), HD(0, 0.808, 0.5), [0, 1, 0], 0.4), bone: 'jaw' }], this.mouthMat, 0.004);
    // fangs
    const fangMat = celMaterial({ base: '#fff8ec', id: 5, flat: 0.5 });
    this.fangs = makePart([1, -1].map((sx) => ({ f: roundCone(MZ(sx * 0.022, 0.80, 0.553), MZ(sx * 0.023, 0.774, 0.558), 0.0065, 0.001), bone: 'head', k: 0 })), fangMat, 0.0028);

    // ears
    const earMatL = this.earMat = celMaterial({ base: pal.ear, c1: pal.inner, c2: pal.grey, id: 6 });
    if (old) earMatL.uniforms.uGrizzle.value = 0.5;
    const [bl, ml, tl] = earPts.l, [br, mr, tr] = earPts.r;
    const earL = [
      { f: flatten(roundCone(bl, ml, 0.052 * e * hs, (old ? 0.038 : 0.034) * e * hs), ml, [-0.2, 0.05, 1], 0.4), bone: 'earL', k: 0.02 },
      { f: flatten(roundCone(ml, tl, (old ? 0.038 : 0.034) * e * hs, old ? 0.012 : 0.007), ml, [-0.2, 0.05, 1], 0.4), bone: 'earL2', k: 0.02 },
    ];
    const innerL = flatten(roundCone([bl[0] + 0.006, bl[1] + 0.025, bl[2] + 0.024], [tl[0] - 0.006, tl[1] - 0.025, tl[2] + 0.022], 0.027 * e * hs, 0.005), ml, [-0.2, 0.05, 1], 0.7);
    makePart(earL, earMatL, 0.0055, { regions: [old ? null : innerL] });
    const earR = old ? [
      { f: flatten(roundCone(br, mr, 0.05, 0.042), mr, [0.45, 0.1, 1], 0.4), bone: 'earR', k: 0.015 },
      { f: flatten(roundCone(mr, tr, 0.042, 0.017), mr, [1, 0.1, 0.45], 0.42), bone: 'earR2', k: 0.016 },
    ] : [
      { f: flatten(roundCone(br, mr, 0.052 * e * hs, 0.038 * e * hs), mr, [0.2, 0.1, 1], 0.4), bone: 'earR', k: 0.015 },
      { f: flatten(roundCone([mr[0], mr[1] + 0.004, mr[2] + 0.004], tr, 0.038 * e * hs, 0.01), mr, [-0.35, 0.65, 0.65], 0.42), bone: 'earR2', k: 0.012 },
    ];
    makePart(earR, earMatL, 0.0055, {});

    // tail plume
    const tf = P.tailFat;
    const tailMat = this.tailMat = celMaterial({ base: pal.base, c1: pal.cream, c3: pal.grey, id: 7 });
    if (old) tailMat.uniforms.uGrizzle.value = 0.6;
    const [p0, p1, p2, p3, p4] = tp;
    const tr2 = old ? [0.042, 0.036, 0.036, 0.03, 0.01] : [0.044, 0.056 * tf, 0.06 * tf, 0.045 * tf, 0.012];
    const tailParts = [p0, p1, p2, p3].map((a, i) => ({ f: roundCone(a, tp[i + 1], tr2[i], tr2[i + 1]), bone: 'tail' + i, k: i === 3 ? 0.025 : 0.03 }));
    const tailCream = old ? ellipsoid(p4, [0.05, 0.08, 0.055]) : ellipsoid(T(0, 0.91, -0.31), [0.09 * tf, 0.065 * tf, 0.09 * tf]);
    makePart(tailParts, tailMat, old ? 0.007 : 0.009, { regions: [tailCream], sigma: 0.03 });

    this.buildNeckerchief(parts, T, HD);
    if (kind === 'spirit') this.buildArmor(parts, L);
    this.pose(Poses.stand());
    this.face({});
  }

  buildNeckerchief(parts, T, HD) {
    const fn = this.body.fn, old = this.kind === 'old';
    const red = this.redMat = celMaterial({ base: this.kind === 'spirit' ? '#ff3524' : (old ? '#b4564c' : '#d6382f'), c1: old ? '#84403e' : '#a3222a', id: 8, side: THREE.DoubleSide });
    const A = V(...T(0, 0.60, 0.21)), B = V(...HD(0, 0.815, 0.36));
    const ax = B.clone().sub(A).normalize();
    const e1 = V(1, 0, 0);
    const e2 = e1.clone().cross(ax).normalize(); // forward-down
    if (e2.z < 0) e2.negate();
    const mid = A.clone().lerp(B, old ? 0.36 : 0.43);
    const surf = (c, dir, off) => {
      const s = surfacePoint(fn, [c.x, c.y, c.z], [dir.x, dir.y, dir.z], 0.4);
      return V(...s.p).addScaledVector(V(...s.n), off);
    };
    // hang: share of each vertex that follows the cloth bone instead of the body
    const strip = (rows, cols, f, bone) => {
      const pos = [], idx = [], reg = [], hang = [];
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
        const r = f(i / cols, j / rows);
        pos.push(r.p.x, r.p.y, r.p.z); reg.push(r.r ?? 1, 1, 1, 1); hang.push(r.h ?? 0);
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      const geo = { pos: new Float32Array(pos), nrm: new Float32Array(g.attributes.normal.array), idx: new Uint32Array(idx) };
      const [ji, jw] = weightsFor(this.rig, parts, geo.pos, 0.018);
      if (bone) {
        const bi = this.rig.map[bone].i;
        hang.forEach((h, v) => {
          if (h <= 0) return;
          let low = 3;
          for (let k = 0; k < 4; k++) if (jw[v * 4 + k] < jw[v * 4 + low]) low = k;
          jw[v * 4 + low] = 0;
          let sum = 0;
          for (let k = 0; k < 4; k++) sum += jw[v * 4 + k];
          for (let k = 0; k < 4; k++) jw[v * 4 + k] *= (1 - h) / sum;
          ji[v * 4 + low] = bi; jw[v * 4 + low] = h;
        });
      }
      const sm = new SkinMesh(this.rig, geo, ji, jw, { reg: new Float32Array(reg) }, red);
      this.group.add(sm.mesh); this.meshes.push(sm);
      return sm;
    };
    // the rolled part round the neck: uneven, with creases
    const tilt = (a) => -0.026 * Math.max(0, Math.sin(a));
    strip(5, 96, (u, v) => {
      const a = u * Math.PI * 2;
      const dir = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a));
      const c = mid.clone().addScaledVector(ax, (v - 0.5) * (0.056 + 0.012 * Math.sin(a * 3 + 1)) + tilt(a) + 0.006 * Math.sin(a * 5 + 1.7));
      const crease = Math.sin(a * 9 + v * 4);
      return { p: surf(c, dir, 0.006 + 0.0055 * Math.sin(Math.PI * v) + 0.002 * crease), r: (v < 0.05 || v > 0.95 || (crease < -0.9 && v > 0.3)) ? -1 : 1 };
    });
    // front triangle of cloth lying on the chest, with soft hanging folds
    const tip = V(...T(0, old ? 0.39 : 0.43, 0.33));
    const drape = (p, off) => {
      const e = 0.004;
      for (let i = 0; i < 40; i++) {
        const d = fn(p.x, p.y, p.z) - off;
        if (Math.abs(d) < 0.0006) break;
        const n = V(fn(p.x + e, p.y, p.z) - fn(p.x - e, p.y, p.z), fn(p.x, p.y + e, p.z) - fn(p.x, p.y - e, p.z), fn(p.x, p.y, p.z + e) - fn(p.x, p.y, p.z - e)).normalize();
        p.addScaledVector(n, -d * 0.7);
      }
      return p;
    };
    this.bib = strip(18, 36, (u, v) => {
      const a = Math.PI / 2 + (u - 0.5) * 3.5;
      const dir = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a));
      const top = surf(mid.clone().addScaledVector(ax, -0.006 + tilt(a)), dir, 0.012);
      const fold = Math.sin(u * Math.PI * 7 + v * 1.5) * Math.min(1, v * 2.5);
      const p = drape(top.lerp(tip, Math.pow(v, 1.15) * (1 - 0.12 * Math.abs(u - 0.5))), 0.012 + 0.008 * Math.sin(v * 3.14) + 0.006 * fold + 0.006 * v);
      return { p, r: (v > 0.94 || u < 0.03 || u > 0.97 || (fold < -0.86 && v > 0.3)) ? -1 : 1, h: Math.min(0.85, Math.max(0, v - 0.2) * 1.3) };
    }, 'kc');
    // a small knot on the side with two soft tails
    const kdir = e1.clone().multiplyScalar(0.85).addScaledVector(e2, -0.52).normalize();
    const k = surf(mid, kdir, 0.012);
    const kp = [k.x, k.y, k.z];
    for (const [dx, dy, dz, wd] of [[0.026, -0.07, -0.006, 0.032], [0.02, -0.048, -0.05, 0.026]]) {
      const along = V(dx, dy, dz), across = along.clone().cross(V(1, 0.1, 0)).normalize();
      strip(8, 4, (u, v) => {
        const p = k.clone().addScaledVector(along, v).addScaledVector(across, (u - 0.5) * wd * (0.35 + v * 0.65));
        p.x += 0.012 * Math.sin(v * 3.14) + 0.004 * Math.sin(u * 6.3) * v;
        return { p, r: (v > 0.92 || u < 0.1 || u > 0.9) ? -1 : 1, h: v * 0.9 };
      }, 'kt');
    }
    const sm = buildSkin(this.rig, [{ f: ellipsoid(kp, [0.019, 0.017, 0.019]), bone: 'neck', k: 0.004 }], { h: 0.0045, material: red });
    this.group.add(sm.mesh); this.meshes.push(sm);
    this.knotRest = kp;
  }

  // the armour of the bond: hearts, stars and a moon out of her drawing, on plates the blue of her pyjamas
  buildArmor(parts, L) {
    const body = this.body.fn, rig = this.rig;
    const groups = this.armorGroups = { heart: [], stars: [], moon: [] };
    const mat = (o) => {
      const m = celMaterial({ side: THREE.DoubleSide, spec: 0.4, ...o });
      const u = m.uniforms;
      u.uSelf.value = o.self ?? 0.1; u.uCrayon.value = o.crayon ?? 0;
      u.uShadeMix.value = 0.6; u.uShadeOwn.value.set(o.shade ?? '#8472d8'); u.uRimMix.value = 0.75;
      return m;
    };
    const blue = () => mat({ base: '#2c46b4', c1: '#ffd45e', c2: '#9db4ff', id: 51, stars: 2, self: 0.14 });
    const heartMat = mat({ base: '#ff2e55', c1: '#ffdc6c', c2: '#fff2ea', id: 52, crayon: 0.85, self: 0.36, shade: '#d63a6a' });
    const starMat = mat({ base: '#ffb400', c1: '#fff1a8', c2: '#f26a14', id: 53, crayon: 0.65, self: 0.16, shade: '#d8702c' });
    const moonMat = mat({ base: '#ffc812', c1: '#fff7c0', c2: '#ff8a14', id: 54, crayon: 0.5, self: 0.32, shade: '#e8902c' });
    // a plate is the shell just above 'surf', cut out along a 2D outline
    const plate = (group, matl, outline, o) => {
      const surf = o.surf ?? body;
      const f = o.solid ?? ((x, y, z) => {
        const dd = surf(x, y, z);
        return Math.max(dd - o.thick, -dd - 0.005, outline(x, y, z), o.side ? o.side(x, y, z) : -1);
      });
      const geo = surfaceNets(f, o.c.map((v) => v - o.r), o.c.map((v) => v + o.r), o.h ?? 0.0044);
      const n = geo.pos.length / 3;
      let ji, jw;
      if (o.bone) {
        ji = new Uint16Array(n * 4); jw = new Float32Array(n * 4);
        for (let v = 0; v < n; v++) { ji[v * 4] = rig.map[o.bone].i; jw[v * 4] = 1; }
      } else [ji, jw] = weightsFor(rig, parts, geo.pos, 0.018);
      const reg = new Float32Array(n * 4).fill(1);
      const rim = o.rim ?? 0.011;
      for (let v = 0; v < n; v++) {
        const x = geo.pos[v * 3], y = geo.pos[v * 3 + 1], z = geo.pos[v * 3 + 2];
        const e = outline(x, y, z);
        reg[v * 4] = -(e + rim) + (o.seam ? Math.min(0, o.seam(x, y, z)) : 0);
        reg[v * 4 + 1] = Math.abs(e + rim * 2.1) - rim * 0.34;
      }
      const sm = new SkinMesh(rig, geo, ji, jw, { reg }, matl);
      sm.mesh.userData.armor = true;
      this.group.add(sm.mesh); this.meshes.push(sm); groups[group].push(sm);
    };

    // ---- hearts: chest and both shoulders
    const heartPlate = blue();
    plate('heart', heartPlate, (x, y) => Math.max(Math.hypot(x, y - 0.575) - 0.118, y - 0.668), { thick: 0.017, side: (x, y, z) => 0.19 - z, c: [0, 0.57, 0.29], r: 0.16, bone: 'chest' });
    plate('heart', heartMat, (x, y) => sdHeart(x, y, 0.488, 0.165), { thick: 0.036, side: (x, y, z) => 0.2 - z, c: [0, 0.58, 0.31], r: 0.14, bone: 'chest' });
    for (const sx of [1, -1]) {
      const side = (x) => 0.07 - sx * x;
      plate('heart', heartPlate, (x, y, z) => Math.hypot(z - 0.165, y - 0.59) - 0.1, { thick: 0.022, side, c: [sx * 0.13, 0.59, 0.165], r: 0.13, bone: 'chest' });
      plate('heart', heartMat, (x, y, z) => sdHeart(z - 0.165, y, 0.512, 0.148), { thick: 0.039, side, c: [sx * 0.13, 0.59, 0.165], r: 0.12, bone: 'chest' });
    }

    // ---- stars: hips, with a saddle of three plates and four greaves
    const starPlate = blue();
    for (const sx of [1, -1]) {
      const side = (x) => 0.055 - sx * x;
      plate('stars', starPlate, (x, y, z) => Math.hypot(z + 0.222, y - 0.598) - 0.086, { thick: 0.021, side, c: [sx * 0.12, 0.6, -0.222], r: 0.12, bone: 'pelvis' });
      plate('stars', starMat, (x, y, z) => sdStar(z + 0.222, y - 0.598, 0.1, 0.52), { thick: 0.037, side, c: [sx * 0.13, 0.6, -0.222], r: 0.13, bone: 'pelvis' });
    }
    plate('stars', starPlate, (x, y, z) => Math.max(Math.abs(z + 0.032) - 0.128, 0.656 - y + 1.1 * (z + 0.032) ** 2),
      { thick: 0.019, c: [0, 0.7, -0.032], r: 0.19, seam: (x, y, z) => Math.abs(Math.abs(z + 0.032) - 0.044) - 0.006 });
    for (const [s, sx] of [['l', 1], ['r', -1]]) {
      for (const [bone, a, b, r0, r1, y0, y1] of [
        ['f' + s + '_lower', L(sx * 0.112, 0.29, 0.14), L(sx * 0.114, 0.07, 0.183), 0.042, 0.031, 0.105, 0.262],
        ['h' + s + '_foot', L(sx * 0.12, 0.185, -0.31), L(sx * 0.12, 0.062, -0.285), 0.029, 0.029, 0.092, 0.2],
      ]) {
        plate('stars', starPlate, (x, y) => Math.max(y - y1, y0 - y), { surf: roundCone(a, b, r0, r1), thick: 0.013, c: [(a[0] + b[0]) / 2, (y0 + y1) / 2, (a[2] + b[2]) / 2], r: 0.12, bone, h: 0.004, rim: 0.014 });
      }
    }

    // ---- moon: a standing crest on the forehead
    const crescent = (x, y) => Math.max(Math.hypot(x, y - 1.024) - 0.082, -(Math.hypot(x, y - 1.064) - 0.071));
    plate('moon', moonMat, crescent, { solid: (x, y, z) => Math.max(crescent(x, y), Math.abs(z - (0.516 - (y - 0.97) * 0.42)) - 0.011), c: [0, 1.03, 0.5], r: 0.11, bone: 'head', h: 0.0036, rim: 0.006 });
  }

  // 0 = gone, 1 = worn; in between the piece is condensing out of light
  armor(o = {}) {
    if (!this.armorGroups) return;
    for (const k of ['heart', 'stars', 'moon']) {
      const v = Math.min(1, Math.max(0, o[k] ?? 1));
      for (const sm of this.armorGroups[k]) {
        sm.mesh.visible = v > 0.001;
        const u = sm.mesh.material.uniforms;
        u.uDissolve.value = v >= 1 ? 0 : (1 - v) * 0.85;
        if (v < 1) u.uEmit.value.setRGB(0.95, 0.68, 0.3).multiplyScalar(1 - v);
      }
    }
    this.bib.mesh.visible = !((o.heart ?? 1) > 0.001);      // the breastplate takes the place of the cloth bib
  }

  face(o = {}) {
    const u = this.mat.uniforms;
    const old = this.kind === 'old';
    // the old eyes never open all the way, and the outer corners always droop a little
    u.uOpen.value = old ? (o.open ?? 0.82) * 0.71 : (o.open ?? 1);
    u.uMood.value = o.mood ?? 0;
    u.uTilt.value = old ? Math.min(o.tilt ?? -0.6, 0.6) - (o.tilt > 0 ? 0.25 : 0) : (o.tilt ?? 0);
    u.uEyeGlow.value = o.glow ?? 0;
    u.uSmile.value = o.smile ?? (old ? 0.08 : 0.25);
    u.uTear.value = o.tear ?? 0;
    u.uOneEye.value = o.oneEye ? 1 : 0;
  }

  // apply a pose (see Poses) and re-skin
  pose(p) {
    const r = this.rig, P = this.P;
    r.reset();
    const L = P.leg;
    r.move('root', 0, p.y * L, p.z);
    r.rot('root', p.pitch, p.yaw, p.roll);
    r.rot('chest', p.spine, p.spineY, 0);
    r.rot('pelvis', p.hips, -p.spineY * 0.7, 0);
    r.rot('neck', p.neck, p.neckY, 0);
    r.rot('head', p.head, p.headY, p.headZ);
    r.rot('jaw', p.jaw);
    r.rot('earL', p.earBack, 0, p.earL);
    r.rot('earL2', p.earBack * 0.5, 0, p.earL * 0.5);
    r.rot('earR', p.earBack, 0, p.earR);
    r.rot('earR2', p.earBack * 0.3, 0, p.earR * 0.5);
    if (this.kind === 'old') {
      // hanging tail: the same pose values lift it back instead of swinging a curl
      const lift = Math.max(-0.35, Math.min(0.5, -p.tail * 0.3));
      r.rot('tail0', lift, p.wag * 0.6, 0);
      r.rot('tail1', -lift * 0.1 - p.curl * 0.2, p.wag * 0.5, 0);
      r.rot('tail2', -lift * 0.15 - p.curl * 0.2, p.wag * 0.5, 0);
      r.rot('tail3', -lift * 0.1 - p.curl * 0.2, p.wag * 0.5, 0);
    } else {
      r.rot('tail0', p.tail, p.wag * 0.5, 0);
      r.rot('tail1', p.curl, p.wag * 0.6, 0);
      r.rot('tail2', p.curl, p.wag * 0.7, 0);
      r.rot('tail3', p.curl, p.wag * 0.8, 0);
    }
    r.rot('kc', p.kc, 0, p.kcz);
    r.rot('kt', p.kc * 0.8, 0, p.kcz * 1.3);
    r.update();
    const bq = r.map.root.wq;
    for (const [s, sx] of [['l', 1], ['r', -1]]) {
      // front
      const fp = r.map['f' + s + '_paw'];
      const ft = p['f' + s];
      const tf = V(fp.rest.x + ft[0] * sx, fp.rest.y + ft[1] * L, fp.rest.z + ft[2]);
      r.ik('f' + s + '_upper', 'f' + s + '_lower', 'f' + s + '_paw', tf, V(sx * p.elbowOut, p.elbowUp, -1).normalize().applyQuaternion(bq));
      r.orient('f' + s + '_paw', new THREE.Quaternion().setFromEuler(new THREE.Euler(p.fpawPitch, p.yaw, 0, 'YXZ')));
      // hind
      const hp = r.map['h' + s + '_paw'], hf = r.map['h' + s + '_foot'];
      const ht = p['h' + s];
      const th = V(hp.rest.x + ht[0] * sx, hp.rest.y + ht[1] * L, hp.rest.z + ht[2]);
      const hock = hp.rest.clone().sub(hf.rest).applyEuler(new THREE.Euler(p.hock, p.yaw, 0, 'YXZ'));
      r.ik('h' + s + '_upper', 'h' + s + '_lower', 'h' + s + '_foot', th.clone().sub(hock), V(sx * p.kneeOut, 0, 1).normalize().applyQuaternion(bq));      // lying: knees splay flat, not up
      r.aim('h' + s + '_foot', 'h' + s + '_paw', th.clone().sub(r.map['h' + s + '_foot'].wp));
      r.update();
      r.orient('h' + s + '_paw', new THREE.Quaternion().setFromEuler(new THREE.Euler(p.hpawPitch, p.yaw, 0, 'YXZ')));
    }
    r.update();
    for (const m of this.meshes) m.update();
    const open = p.jaw > 0.08;
    this.fangs.mesh.visible = open; this.tongue.mesh.visible = open;
  }

  // world-space position of a rest-space point carried by a bone
  world(bone, rest, out = V()) {
    this.rig.point(bone, rest, out);
    this.group.updateMatrixWorld();
    return out.applyMatrix4(this.group.matrixWorld);
  }
  headWorld(out) { return this.world('head', this.HD(0, 0.865, 0.44), out); }
  neckWorld(out) { return this.world('neck', this.T(0, 0.74, 0.18), out); }
}

// ------------------------------------------------------------------ poses
const BASE = {
  y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, spine: 0, spineY: 0, hips: 0, neck: 0, neckY: 0, head: 0, headY: 0, headZ: 0, jaw: 0,
  earL: 0, earR: 0, earBack: 0, tail: 0, curl: 0, wag: 0, kc: 0, kcz: 0,
  fl: [0, 0, 0], fr: [0, 0, 0], hl: [0, 0, 0], hr: [0, 0, 0], hock: 0, fpawPitch: 0, hpawPitch: 0, elbowOut: 0, elbowUp: 0, kneeOut: 0,
};
const mk = (o) => ({ ...BASE, ...o });

// follow-through: ears, tail and cloth answer to what the head and body did a few frames ago
export function followThrough(poseAt, t) {
  const a = poseAt(t), b = poseAt(t - 0.125), c = poseAt(t - 0.25);
  const head = (p) => p.neck + p.head;
  const swing = (head(b) - head(c)) * 0.6 - (head(a) - head(b)) * 0.25;   // trails, then overshoots back
  const bounce = (b.y - c.y) * 4 - (a.y - b.y) * 2;
  return { ...a, earBack: a.earBack - swing * 0.7, earL: a.earL + bounce * 1.4, earR: a.earR - bounce * 1.4,
    kc: a.kc + swing + bounce * 1.5, kcz: a.kcz + (b.roll - a.roll) * 3, tail: a.tail + bounce * 1.3, wag: a.wag + (b.spineY - a.spineY) * 2.5 };
}

export function mix(a, b, t) {
  const o = {};
  for (const k in BASE) o[k] = Array.isArray(BASE[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : a[k] + (b[k] - a[k]) * t;
  return o;
}

// 0..1 bump of width w centred on c, in a repeating cycle
const beat = (ph, c, w) => { const d = Math.abs((((ph - c + 0.5) % 1) + 1) % 1 - 0.5) / w; return d < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0; };

export const Poses = {
  stand(o = {}) { return mk(o); },
  // how an old dog stands: head carried low, hips tucked under, feet set a little wide
  oldStand(o = {}) {
    return mk({ y: -0.014, neck: 0.4, head: -0.24, hips: 0.07, spine: 0.03, hl: [0.014, 0, 0.04], hr: [0.018, 0, 0.022], fl: [0.014, 0, 0.012], fr: [0.016, 0, -0.012], hock: -0.1, earBack: -0.08, elbowOut: 0.12, ...o });
  },
  // slow four-beat shuffle with a sore right hind leg; one cycle covers OLD_STRIDE
  oldWalk(ph, o = {}) {
    const A = 0.085, duty = 0.7;
    const leg = (off, lift, out) => {
      const p = (((ph + off) % 1) + 1) % 1;
      if (p < duty) return [out, 0, A * (1 - 2 * p / duty)];
      const s = (p - duty) / (1 - duty);
      return [out, Math.sin(Math.PI * s) * lift, -A + 2 * A * s * s * (3 - 2 * s)];
    };
    const w = ph * Math.PI * 2, sore = beat(ph, 0.85, 0.2);
    return Poses.oldStand({
      y: -0.02 - 0.028 * sore + 0.006 * Math.sin(w * 2), roll: 0.03 * Math.sin(w) - 0.05 * sore, pitch: 0.025 * sore,
      neck: 0.5 + 0.07 * Math.sin(w * 2 + 0.7) + 0.12 * sore, head: -0.28 - 0.07 * Math.sin(w * 2 - 0.1), spineY: 0.05 * Math.sin(w),
      hl: leg(0.0, 0.055, 0.014), fl: leg(0.75, 0.065, 0.014), hr: leg(0.5, 0.022, 0.03), fr: leg(0.25, 0.065, 0.016),
      wag: 0.14 * Math.sin(w - 1.2), tail: -0.05 + 0.05 * Math.sin(w * 2 - 1.4),
      // loose parts trail the footfalls by a few frames
      earL: 0.09 * Math.sin(w * 2 - 1.3), earR: -0.09 * Math.sin(w * 2 - 1.7), kc: 0.16 * Math.sin(w * 2 - 1.5), kcz: 0.14 * Math.sin(w - 1.4), ...o,
    });
  },
  // front end down first, rear still up: the way a stiff dog lowers itself
  oldBow(o = {}) {
    return Poses.oldStand({ y: -0.16, pitch: 0.3, spine: -0.05, neck: 0.42, head: -0.5, fl: [0.03, -0.004, 0.2], fr: [0.03, -0.004, 0.17], elbowOut: 0.55, elbowUp: 0.15, hl: [0.02, 0, 0.06], hr: [0.025, 0, 0.04], hock: -0.35, tail: -0.35, ...o });
  },
  // hind legs half unfolded while the front already holds
  oldHeave(o = {}) {
    return Poses.oldStand({ y: -0.13, pitch: -0.2, hips: -0.16, spine: 0.04, neck: 0.78, head: -0.4, fl: [0.025, 0, 0.05], fr: [0.03, 0, 0.02], hl: [0.06, 0, 0.12], hr: [0.09, 0, 0.13], hock: -0.85, tail: -0.55, ...o });
  },
  // propped on the front legs, rear still on the floor
  oldSit(o = {}) { return Poses.sit({ y: -0.215, pitch: -0.46, neck: 0.78, head: -0.24, spine: 0.1, hl: [0.09, -0.005, 0.17], hr: [0.12, -0.005, 0.15], elbowOut: 0.15, ...o }); },
  // curled on one side with the chin down: sleeping, and in the morning not waking
  sleep(breath = 0, o = {}) {
    return mk({
      y: -0.372 + breath * 0.006, kneeOut: 3.2, roll: 0.13, spine: 0.05 + breath * 0.03, spineY: 0.16, neck: 1.16, neckY: 0.2, head: -0.86, headY: 0.2, headZ: 0.16,
      fl: [0.0, -0.012, 0.2], fr: [-0.07, -0.012, 0.19], elbowOut: 0.55, elbowUp: 0.15,
      hl: [0.045, -0.012, 0.33], hr: [-0.17, -0.012, 0.31], hock: -1.55, earL: -0.18, earR: 0.12, earBack: -0.1, tail: -1.5, curl: -0.35, wag: 1.25, ...o,
    });
  },
  // lying with the head on the paws; up: 0 = asleep, 1 = head raised
  lie(up = 0, breath = 0) {
    const asleep = mk({
      y: -0.366 + breath * 0.006, kneeOut: 3.2, pitch: 0, roll: 0.12, spine: 0.04 + breath * 0.025, spineY: 0.08, neck: 1.02, head: -0.72, headZ: 0.0,
      fl: [-0.01, -0.012, 0.21], fr: [-0.02, -0.012, 0.19], elbowOut: 0.55, elbowUp: 0.15,
      hl: [0.045, -0.012, 0.33], hr: [-0.15, -0.012, 0.31], hock: -1.55, hpawPitch: 0,
      earL: -0.12, earR: 0.1, earBack: -0.12, tail: -1.5, curl: -0.2, wag: 0.55,
    });
    const alert = mk({ ...asleep, neck: -0.02, head: 0.02, headZ: 0, earL: 0, earR: 0, earBack: 0 });
    return mix(asleep, alert, up);
  },
  sit(o = {}) {
    return mk({ y: -0.2, z: -0.03, pitch: -0.52, spine: -0.06, hips: -0.1, neck: 0.36, head: 0.18,
      fl: [-0.01, 0, -0.01], fr: [-0.01, 0, -0.01], hl: [0.055, -0.005, 0.17], hr: [0.055, -0.005, 0.17], hock: -1.35, tail: -1.25, curl: 0.05, ...o });
  },
  growl(t = 0) {
    const j = Math.sin(t * 47) * 0.004;
    return mk({ y: -0.075 + j, pitch: 0.1, spine: 0.06, neck: 0.42, head: -0.38, jaw: 0.2 + j * 6, earBack: -0.5, tail: -0.35,
      fl: [0.04, 0, 0.09], fr: [0.04, 0, 0.05], hl: [0.03, 0, -0.07], hr: [0.03, 0, -0.04] });
  },
  howl(k = 1, t = 0) {
    const q = Poses.sit({ neck: -0.28, head: -0.72, jaw: 0.5 + 0.03 * Math.sin(t * 38), earBack: -0.55, headZ: 0.03 * Math.sin(t * 5) });
    return mix(Poses.sit(), q, k);
  },
  // gallop cycle; ph in [0,1)
  run(ph, o = {}) {
    const leg = (off, front) => {
      const p = (((ph + off) % 1) + 1) % 1;
      const A = front ? 0.2 : 0.18;
      const bias = front ? 0.06 : -0.03;
      if (p < 0.34) { const s = p / 0.34; return [0, 0.0, bias + A * (1 - 2 * s)]; }
      const s = (p - 0.34) / 0.66;
      const e = s * s * (3 - 2 * s);
      const lift = Math.sin(Math.PI * s);
      return [0, lift * (front ? 0.19 : 0.2), bias - A + 2 * A * e + (front ? lift * 0.08 : -lift * 0.07)];
    };
    const w = ph * Math.PI * 2;
    return mk({
      y: -0.045 + 0.055 * Math.sin(w + 0.6), pitch: 0.13 * Math.sin(w + 1.9), spine: 0.2 * Math.sin(w + 3.6), hips: -0.22 * Math.sin(w + 3.4),
      neck: 0.34 - 0.12 * Math.sin(w + 1.9), head: -0.28, jaw: 0.16, earBack: -0.75 - 0.15 * Math.sin(w * 2), tail: -0.85 + 0.2 * Math.sin(w), curl: 0.12,
      hl: leg(0.0, false), hr: leg(0.12, false), fl: leg(0.52, true), fr: leg(0.62, true), hock: -0.25 - 0.45 * Math.sin(w + 0.5), ...o,
    });
  },
  // stretched in mid air; k: 0 gathered, 1 fully extended
  leap(k = 1, o = {}) {
    const gathered = mk({ pitch: -0.2, spine: 0.25, hips: -0.3, neck: 0.1, head: 0, fl: [0, 0.2, 0.02], fr: [0, 0.16, -0.02], hl: [0, 0.17, 0.08], hr: [0, 0.14, 0.06], hock: -0.7, earBack: -0.5, tail: -0.6 });
    const ext = mk({ pitch: -0.08, spine: -0.14, hips: 0.1, neck: 0.3, head: -0.3, jaw: 0.3, fl: [0.02, 0.28, 0.3], fr: [0.02, 0.2, 0.24], hl: [0.02, 0.2, -0.25], hr: [0.02, 0.13, -0.2], hock: 0.5, earBack: -0.9, tail: -1.0, curl: 0.15, fpawPitch: -0.35, hpawPitch: 0.7 });
    return { ...mix(gathered, ext, k), ...o };
  },
  // one fore paw swung through for a claw strike; s in [0,1]
  slash(s) {
    const up = Poses.leap(0.8, { fr: [0.14, 0.52, 0.12], fl: [0.02, 0.14, 0.14], pitch: -0.34, head: -0.06, neck: 0.2, jaw: 0.42, spineY: -0.2, headY: 0.1 });
    const dn = Poses.leap(0.85, { fr: [-0.09, 0.06, 0.34], fl: [0.03, 0.2, 0.02], pitch: 0.18, head: -0.2, neck: 0.4, jaw: 0.3, spineY: 0.26, headY: -0.1 });
    return mix(up, dn, s);
  },
  // limp, tumbling
  fall(t = 0) {
    const w = Math.sin(t * 2.1) * 0.03;
    return mk({ spine: -0.1, hips: -0.15, neck: 0.62 + w, head: -0.1, headZ: 0.3, fl: [0.03, 0.24 + w, 0.1], fr: [0.05, 0.18 - w, 0.04], hl: [0.04, 0.17 - w, -0.08], hr: [0.03, 0.12 + w, -0.02], hock: -0.2, earBack: 0.5, earL: -0.3, earR: 0.3, tail: -0.5 + w * 3, curl: 0.1, fpawPitch: 0.4, hpawPitch: 0.4 });
  },
};

// ground covered by one oldWalk cycle, in model units
export const OLD_STRIDE = 0.17 / 0.7;
