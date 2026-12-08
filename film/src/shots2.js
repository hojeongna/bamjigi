// Act 2 — the dream: the old dog becomes the night keeper and fights the nightmare.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, easeIO, easeOut, easeIn, pulse, noise1, setLight, Poses, G, hash, V3L } from './world.js';
import { mix } from './dog.js';
import { bezier } from './monster.js';

const M4 = new THREE.Matrix4();
const UP = V(0, 1, 0);

// put the spirit dog with its body centre at c, facing fwd
export function spirit(w, c, fwd, up, scale, pose, face = {}) {
  const d = w.spirit;
  d.group.visible = true;
  const f = fwd.clone().normalize();
  const u = up.clone().addScaledVector(f, -up.dot(f)).normalize();
  const x = u.clone().cross(f);
  d.group.quaternion.setFromRotationMatrix(M4.makeBasis(x, u, f));
  d.group.scale.setScalar(scale);
  d.group.position.copy(c).addScaledVector(u, -0.58 * scale);
  d.pose(pose);
  d.face(face);
  d.group.updateMatrixWorld(true);
}

export function dreamSky(w, t, mood, light, o = {}) {
  setLight(light);
  w.dream.group.visible = true;
  w.dream.mood(mood, o.mood2, o.k ?? 0);
  w.dream.bedGroup.visible = !!o.bed;
  w.dream.sky.uniforms.uMoonDir.value.set(...(o.moon ?? [-0.35, 0.3, -1])).normalize();
  w.dream.sky.uniforms.uMoonSize.value = o.moonSize ?? 0.12;
  w.dream.update(t, w.cam, o);
}

const SPD = 22;
const runFreq = 2.7;
// squash (k < 0) or stretch (k > 0) along the way he is heading, keeping his volume
export function stretch(w, k) {
  const g = w.spirit.group, s = g.scale.x, a = 1 + k, b = 1 / Math.sqrt(a);
  g.scale.set(s * b, s * b, s * a);
  g.updateMatrixWorld(true);
}

function shockwave(w, centre, age, size, color = '#ffe6b0') {
  if (age < 0 || age > 0.9) return;
  w.fx.glow.add(centre, size * easeOut(age / 0.9), color, (1 - age / 0.9) ** 1.4, 5, 0, 3);
}
const waveAt = (w, p, age, strength = 1) => {
  if (age < 0 || age > 0.8) return undefined;
  const s = w.screen(p);
  return new THREE.Vector4(s.x, s.y, easeOut(age / 0.8) * 0.9, strength * (1 - age / 0.8));
};

// ------------------------------------------------------------------ transformation: her drawing becomes his armour
// where each doodle sits on the 4 x 3 drawing, and where on him it lands (bone, rest point, which blow)
const DOODLES = [
  ['heart', [-0.35, 0.37], 'chest', [0, 0.575, 0.34], 0, 1.25], ['heart', [-0.35, 0.37], 'chest', [0.19, 0.59, 0.165], 0, 0.7], ['heart', [-0.35, 0.37], 'chest', [-0.19, 0.59, 0.165], 0, 0.7],
  ['star', [0.8, 1.1], 'pelvis', [0.17, 0.6, -0.222], 1, 0.9], ['star', [-0.35, 1.15], 'pelvis', [-0.17, 0.6, -0.222], 1, 0.9], ['star', [1.65, 0.5], 'fl_lower', [0.12, 0.18, 0.17], 1, 0.55],
  ['star', [-1.55, 1.05], 'fr_lower', [-0.12, 0.18, 0.17], 1, 0.55], ['star', [0.25, 0.8], 'hl_foot', [0.12, 0.14, -0.3], 1, 0.55], ['star', [0.8, 1.1], 'hr_foot', [-0.12, 0.14, -0.3], 1, 0.55],
  ['moon', [1.3, 0.95], 'head', [0, 1.03, 0.53], 2, 0.95],
];

export function transform(w, s) {
  const { t, lt, ev } = s;
  const burstT = ev.burst / 24, howlT = ev.howl / 24;
  const H = ev.armor.map((f) => f / 24);
  const [hHeart, hStar, hMoon] = H;
  const tq = Math.floor(t * 12) / 12;

  // the old dog turns from her to face the dark
  const turn = easeIO((t - 19.1) / 0.5);
  const howlK = easeOut((t - (howlT - 0.12)) / 0.3);
  const centre = V(lerp(3.0, 0, turn), 0.12 * Math.sin(t * 1.7) + howlK * 0.35, lerp(0.4, 0, turn));
  const yaw = lerp(-1.2, 0.62, turn);
  const scale = lerp(2.7, 3.25, easeOut((t - hHeart) / 0.45));
  const fwd = V(Math.sin(yaw), 0, Math.cos(yaw));
  const dirAt = (a, h = 0) => V(Math.sin(a), h, Math.cos(a));

  // ---- his acting
  const gaze = smooth(18.65, 19.05, tq);
  const oldPose = mix(Poses.oldStand({ neck: lerp(0.62, 0.2, gaze), head: lerp(-0.2, -0.3, gaze), wag: 0.12 * Math.sin(tq * 5) * gaze }), Poses.oldWalk(tq * 1.5), Math.sin(Math.PI * turn) * 0.8);
  const proud = Poses.stand({ neck: -0.04, head: 0.04, spine: -0.04, tail: -0.15, curl: 0.06, hl: [0.03, 0, -0.04], hr: [0.03, 0, -0.01], fl: [0.02, 0, 0.04], fr: [0.02, 0, 0.0] });
  // a crouch before each blow, a jolt on it
  const crouch = pulse(t, hHeart - 0.02, 0.16, 0.02);
  const jolt = pulse(t, hHeart + 0.13, 0.02, 0.22) + pulse(t, hStar + 0.04, 0.02, 0.22) * 0.8;
  let pose = t < hHeart + 0.05 ? { ...oldPose, neck: oldPose.neck + 0.25 * crouch, y: oldPose.y - 0.03 * crouch } : mix(oldPose, proud, easeOut((t - hHeart - 0.05) / 0.3));
  pose = { ...pose, y: pose.y + 0.025 * jolt, spine: pose.spine - 0.14 * jolt, neck: pose.neck - 0.2 * jolt + 0.3 * pulse(t, hMoon, 0.12, 0.05), head: pose.head - 0.1 * jolt };
  const wind = pulse(t, howlT - 0.14, 0.14, 0.1);
  const howl = Poses.stand({ pitch: -0.3, y: 0.05, neck: -0.34, head: -0.68, jaw: 0.55 + 0.03 * Math.sin(tq * 38), spine: -0.1, fl: [0.02, 0.2, 0.22], fr: [0.02, 0.12, 0.14],
    hl: [0.04, 0.05, -0.27], hr: [0.04, 0.02, -0.17], hock: 0.55, hpawPitch: 0.8, fpawPitch: 0.45, earBack: -0.45, tail: -0.6, curl: 0.14, headZ: 0.03 * Math.sin(tq * 6) });
  pose = mix(pose, Poses.stand({ neck: 0.75, head: -0.2, y: -0.07, pitch: 0.08 }), wind);
  const alive = smooth(howlT, howlT + 0.4, t);
  const w1 = Math.sin(t * 6.4) * alive, w2 = Math.sin(t * 6.4 - 1.3) * alive;
  const add3 = (v, y, z) => [v[0], v[1] + y, v[2] + z];
  pose = { ...pose, head: pose.head + 0.09 * w1, neck: pose.neck + 0.07 * w2, spine: pose.spine + 0.06 * w2,
    fl: add3(pose.fl, 0.06 * w1, 0.07 * w2), fr: add3(pose.fr, -0.05 * w1, -0.06 * w2), hl: add3(pose.hl, 0.04 * w2, -0.07 * w1), hr: add3(pose.hr, -0.04 * w2, 0.06 * w1),
    tail: pose.tail + 0.3 * w2, wag: pose.wag + 0.45 * w1, earL: pose.earL + 0.14 * w2, earR: pose.earR - 0.14 * w2 };
  pose = mix(pose, howl, howlK);

  // ---- who is where (the young body is posed first so the doodles know where to land)
  spirit(w, centre.clone().add(V(0, alive * (t - howlT) * 0.14 + 0.13 * w2, 0)), fwd, UP, scale, pose, { glow: t > hMoon && howlK < 0.4 ? 1 : 0, mood: howlK > 0.55 ? 1 : 0, open: 1.05, tilt: 0.45 });
  const sp = w.spirit;
  const target = (i) => sp.world(DOODLES[i][2], DOODLES[i][3], V());
  const heartP = target(0), headP = sp.headWorld(V());

  // ---- camera: wide on her gift, then a cut for each piece, then the hero
  const camAt = (a, d, h) => centre.clone().add(dirAt(a).multiplyScalar(d)).add(V(0, h, 0));
  let camPos, camT, fov = 36, roll = 0;
  if (t < 19.1) {
    const k = clamp((t - burstT) / 0.77);
    camPos = V(0.1, 0.45, 9.6 - k * 0.7); camT = V(0.1, 0.05, 0);
  } else if (t < hStar - 0.04) {
    const k = easeIO((t - 19.1) / 0.6);
    camPos = V(0.1, 0.45, 8.9).lerp(camAt(0.28, 6.4 - clamp((t - hHeart) / 0.4) * 0.5, 0.3), k);
    camT = V(0.1, 0.05, 0).lerp(centre.clone().add(V(0.2, 0.05, 0)), k);
  } else if (t < hMoon - 0.06) {
    camPos = camAt(yaw - 1.5, 7.0 - (t - hStar) * 0.8, -0.2); camT = centre.clone().add(V(0, -0.1, 0)); roll = -0.08;
  } else if (t < howlT - 0.12) {
    camPos = headP.clone().add(dirAt(yaw - 0.3).multiplyScalar(3.3 - (t - hMoon) * 1.0)).add(V(0, 0.05, 0));
    camT = headP.clone().add(V(0, 0.02, 0)); fov = 33; roll = 0.07;
  } else {
    const k = easeIO((t - howlT + 0.12) / 2.5);
    camPos = camAt(lerp(yaw - 0.8, yaw - 1.45, k), lerp(7.6, 10.4, k), lerp(-0.8, -1.5, k));
    camT = centre.clone().add(V(0, 0.55, 0.0)); roll = 0.07 * Math.sin((t - howlT) * 0.9);
  }
  const shake = pulse(t, hHeart + 0.13, 0.02, 0.4) * 0.04 + pulse(t, hStar, 0.02, 0.3) * 0.03 + pulse(t, hMoon, 0.02, 0.25) * 0.02 + pulse(t, howlT, 0.05, 1.0) * 0.04;
  w.look(camPos, camT, fov, roll, shake, t);
  const inA = t < hStar - 0.04;
  const bed = w.dream.bedGroup;
  bed.position.set(-3.2, -2.35, 0.1); bed.rotation.set(0, 0.34, 0); bed.scale.setScalar(2.3);
  dreamSky(w, t, 'night', 'dream', { bed: inA, moon: [0.45, 0.42, -1], moonSize: 0.07, sea: true, seaY: -4, spread: [44, 28, 24], toyCentre: V(0, 1, -26), toyScale: 0.6 });

  // ---- her, asleep, sending it
  let hand = V(-3.6, -1.6, 0.6);
  if (inA) {
    w.childInBed(bed.children[0], true, { hand: V(-0.3, 0.78, 0.6), head: [0.0, 0.2, 0.08] });
    w.child.face({ mood: 1, smile: 0.9, blush: 0.9 });
    hand = w.child.world('l_ha', [0.282, 0.43, 0.01], V());
    w.fx.glow.add(hand, 0.8, '#ffb060', 0.5, 0);
    w.fx.glow.add(hand, 0.5, '#fff0c8', 0.6 + 0.3 * Math.sin(t * 9), 1);
  }

  // ---- the drawing lifts out of her hand and opens
  const open = easeOut((t - burstT - 0.05) / 0.4);
  const gone = easeIn((t - 19.2) / 0.35);
  const paperAt = hand.clone().lerp(V(-0.8, 0.75, -0.2), open).add(V(-gone * 1.5, gone * 1.4 + 0.05 * Math.sin(t * 2.4), -gone * 3));
  const ps = 0.98 * open * (1 - gone);
  if (inA && ps > 0.01) {
    w.paper.visible = true;
    w.paper.position.copy(paperAt);
    w.paper.quaternion.copy(w.cam.quaternion);
    w.paper.rotateY(0.9 * (1 - open) + 0.1 * Math.sin(t * 1.9)); w.paper.rotateZ(0.045 * Math.sin(t * 2.6));
    w.paper.scale.set(ps * Math.max(0.12, open), ps, 1);
    w.fx.glow.add(paperAt.clone().add(V(0, 0, -0.5)), 3.6 * ps, '#ffe8a8', 0.34, 0);
  }
  w.paper.updateMatrixWorld(true);

  // ---- its doodles come off the page, circle him, and strike
  const lift = 19.08;
  DOODLES.forEach(([kind, uv, , , blow, size], i) => {
    const hitT = H[blow] + (blow === 1 ? (i - 3) * 0.012 : 0);
    if (t < lift || t >= hitT) return;
    const from = V(uv[0] * 0.98, uv[1] * 0.98, 0.05).applyQuaternion(w.cam.quaternion).add(V(-0.8, 0.75, -0.2));
    const a = (i / DOODLES.length) * Math.PI * 2 + (t - lift) * 4.2;
    const draw = pulse(t, hitT - 0.16, 0.14, 0.1);                     // pulls back before it dives
    const ring = centre.clone().add(V(Math.cos(a) * (2.3 + draw * 0.8), 0.35 + Math.sin(a * 1.7 + i) * 0.9, Math.sin(a) * (2.0 + draw * 0.7)));
    const out = easeIO((t - lift - (i % 4) * 0.025) / 0.34);
    const dive = easeIn((t - (hitT - 0.13)) / 0.13);
    const p = from.lerp(ring, out).lerp(target(i), dive);
    const sz = lerp(0.42, size * 0.85, out) * (1 + dive * 0.5) * (1 + 0.12 * Math.sin(t * 17 + i));
    w.doodle(kind, p, sz, Math.sin(t * 5 + i) * 0.3 * (1 - dive), Math.sin(t * 7 + i * 2) * 0.5 * (1 - dive));
    w.fx.glow.add(p, sz * 1.1, kind === 'heart' ? '#ff6a80' : '#ffd860', 0.4 * out, 0);
    const trail = Array.from({ length: 8 }, (_, j) => from.clone().lerp(p, 1 - j * 0.045));
    if (dive > 0) w.fx.line(trail, (u) => sz * 0.16 * (1 - u), kind === 'heart' ? '#ff8a90' : '#ffe080', (u) => (1 - u) * 0.8, 1);
  });

  // ---- old out, young in: the change runs outward from the heart on his chest
  const wipe = easeIn((t - hHeart - 0.1) / 0.5) * 0.35 + easeOut((t - hHeart - 0.1) / 0.5) * 0.65;
  const frozen = t >= hHeart && t < hHeart + 0.125;
  const oldHere = wipe < 1 && !frozen;
  sp.group.visible = wipe > 0 || frozen;
  if (oldHere) {
    const d = w.dog;
    d.group.visible = true;
    d.group.position.copy(centre).add(V(0, -0.52 * scale, 0));
    d.group.rotation.set(0, yaw, 0);
    d.group.scale.setScalar(scale);
    d.pose(pose);
    d.face(t < 18.9 ? { open: 0.6, smile: 0.1 } : { open: 0.95, tilt: -0.5, smile: 0.35, tear: 0.4 });
    for (const m of d.meshes) {
      const u = m.mesh.material.uniforms;
      if (wipe > 0) { u.uWipe.value.set(heartP.x, heartP.y, heartP.z, wipe * scale * 1.35); u.uWipeSide.value = 1; }
    }
    if (wipe > 0) for (const m of sp.meshes) { const u = m.mesh.material.uniforms; u.uWipe.value.set(heartP.x, heartP.y, heartP.z, wipe * scale * 1.35); u.uWipeSide.value = -1; }
    // his own red neckerchief answers first
    w.dog.redMat.uniforms.uEmit.value.setRGB(1.0, 0.25, 0.15).multiplyScalar(smooth(18.7, 19.2, t) * 0.5);
  }
  const worn = { heart: (t - hHeart) / 0.12, stars: (t - hStar) / 0.14, moon: (t - hMoon) / 0.08 };
  if (sp.group.visible) {
    sp.armor(frozen ? { heart: 1, stars: 0, moon: 0 } : worn);
    const k = smooth(hHeart + 0.3, hStar + 0.3, t);
    if (!frozen && k > 0) {
      w.mane(t, V(0, 0.75, -0.65), k * 0.3, 1.0);
      w.aura(t, k * 0.6, '#ff9a28', 0.013);
      w.streamScarf(t, V(-0.85, 0.2, -0.5), 3.4 * easeOut((t - hStar) / 1.1) + 0.01, { amp: 0.11, speed: 7 });
    }
  }

  // ---- the thread between them
  const neck = oldHere ? w.dog.neckWorld(V()) : heartP;
  if (inA) {
    const reach = smooth(burstT + 0.2, 18.95, t);
    w.thread(hand, V3L(hand, neck, reach), t, 1, 0.04, 0.12);
  } else w.thread(heartP, heartP.clone().add(V(-6.5, -4.5, 0)), t, smooth(hStar, hStar + 0.4, t) * 0.45, 0.03, 0.1);

  // ---- the blows
  const blows = [[hHeart + 0.125, heartP, 5], [hStar, target(3).lerp(target(4), 0.5), 4], [hMoon, target(9), 0.8]];
  blows.forEach(([at, p, size], i) => {
    const age = t - at;
    if (age < 0) return;
    if (i === 2) {
      // the moon is seen close up: just a glint beside it, so the crest itself reads
      w.fx.glow.add(p.clone().add(V(0.14, 0.2, 0.2)), 0.45, '#ffffff', pulse(t, at + 0.1, 0.06, 0.2) * 0.9, 1);
      return;
    }
    shockwave(w, p, age, size, ['#ff9aa8', '#ffe08a'][i]);
    w.confetti(p, age, { n: [20, 18][i], life: 0.7, speed: [9, 8][i], size: [0.55, 0.45][i], seed: 11 + i * 7 });
    w.burst(p, age, { n: [36, 26, 16][i], life: 0.5, speed: [9, 7, 2.4][i], size: [0.12, 0.1, 0.035][i], streak: true, color: '#fff0c0', gravity: 0, seed: i * 13 });
    w.fx.glow.add(p, size * 0.2, '#fff2d0', pulse(t, at, 0.01, 0.22) * 0.55, 0);
    w.fx.glow.add(p, size * 0.2, '#ffffff', pulse(t, at, 0.01, 0.26) * 0.8, 1);
  });
  if (frozen) {
    const behind = heartP.clone().addScaledVector(heartP.clone().sub(camPos).normalize(), 2.6);
    for (const m of sp.meshes) if (!m.mesh.userData.armor) m.mesh.material.uniforms.uTintMul.value.setRGB(0.04, 0.02, 0.05);
    w.fx.glow.add(behind, 5.0, '#ffffff', 1, 0);
    w.fx.glow.add(behind, 3.4, '#ffffff', 1, 0);
    w.doodle('heart', heartP.clone().addScaledVector(camPos.clone().sub(heartP).normalize(), 0.7), 1.9, 0, 0);
  }

  // ---- the howl: wings of crayon light, and the whole drawing wheeling round him
  const mouth = sp.world('head', sp.MZ(0, 0.84, 0.6), V());
  w.wings(t, easeOut((t - howlT) / 0.45) * (1 - 0.25 * smooth(22.6, 23.2, t)), 1.15);
  for (let k = 0; k < 3; k++) shockwave(w, mouth, t - howlT - k * 0.24, 13 + k * 4, k === 1 ? '#ff9ab0' : '#ffd890');
  w.burst(mouth, t - howlT, { n: 90, life: 1.3, speed: 11, size: 0.26, gravity: -0.4 });
  w.confetti(centre, t - howlT, { n: 36, life: 1.5, speed: 16, size: 0.8, seed: 51, gravity: 0.5 });
  const ringK = easeOut((t - howlT - 0.1) / 0.8) * (1 - smooth(22.9, 23.3, t));
  if (ringK > 0) for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (t - howlT) * 1.5;
    const p = centre.clone().add(V(Math.cos(a) * 4.4, Math.sin(a * 3 + t * 2) * 0.35 - 0.4 + Math.sin(a) * 1.0, Math.sin(a) * 4.4));
    w.doodle(i % 3 ? 'star' : 'heart', p, (0.34 + (i % 2) * 0.1) * ringK, a, Math.sin(t * 4 + i) * 0.8);
  }
  w.motes(t, V(0, 0, 0), [22, 14, 18], 120, { size: 0.045, color: '#ffd27a', rise: 1.1 });

  const alt = Math.floor((t - hHeart) * 24) % 2;
  return {
    shadow: { center: centre, radius: 5 }, paint: 4, inkWidth: 1.5,
    uImpact: frozen ? 1 : 0, uImpactA: alt ? '#fff1c8' : '#3a0428', uImpactB: alt ? '#d8305a' : '#ffd878', uImpactT: 0.8,
    uFlash: (1 - smooth(burstT, burstT + 0.25, t)) + pulse(t, hHeart + 0.14, 0.02, 0.16) * 0.28 + pulse(t, howlT - 0.1, 0.06, 0.18) * 0.25, uFlashColor: '#ffeab8',
    uBloom: 0.45, uRays: pulse(t, howlT, 0.1, 1.2) * 0.2, rayPos: w.screen(centre), center: w.screen(heartP),
    uZoom: pulse(t, howlT, 0.08, 0.7) * 0.5 + pulse(t, hHeart + 0.12, 0.04, 0.35) * 0.6, wave: waveAt(w, mouth, t - howlT, 1), uCA: 0.45, uVignette: 0.32,
    uLines: pulse(t, howlT, 0.05, 0.8) * 0.45, uLinesColor: '#fff2cc',
  };
}

// ------------------------------------------------------------------ title
export function title(w, s) {
  const { t, lt } = s;
  w.look(V(0, 0.4, 15), V(0, 1.3, 0), 40, -0.03);
  dreamSky(w, t, 'night', 'dream', { moon: [0.18, 0.2, -1], moonSize: 0.2, scroll: V(lt * 3, 0, 0), toyCentre: V(0, 0, -16), spread: [60, 28, 20], seaY: 4 });
  const path = (x) => bezier(V(-17, -6.5, -8), V(-5, 0.5, -3), V(0.5, 4.6, -1.5), V(13.5, 5.5, -2), x, V());
  const k = clamp(lt / 3.33);
  const kk = k * 0.55 + 0.45 * (k * k * (3 - 2 * k));
  const slow = lerp(kk, 0.55, 0.45 * Math.sin(Math.PI * k));
  const c = path(slow);
  const fwd = path(slow + 0.02).sub(path(slow - 0.02)).normalize();
  const fw2 = fwd.clone().add(V(0, 0, 0.55)).normalize();
  const tq = Math.floor(t * 12) / 12;
  const bound = Math.sin(lt * 5.6);                              // gather, spring, gather
  const k2 = clamp(0.55 + 0.6 * bound);
  spirit(w, c.clone().add(V(0, bound * 0.22, 0)), fw2, V(-0.15, 1, 0.1), 3.5, Poses.leap(k2, { wag: Math.sin(tq * 5) * 0.3 }), { open: 1, tilt: 0.35, smile: 0.6 });
  stretch(w, 0.12 * (k2 - 0.5) + 0.04);
  w.mane(t, fwd.clone().negate(), 0.55, 1.5);
  w.aura(t, 0.8);
  w.wings(t, 0.9, 0.95);
  w.streamScarf(t, fwd.clone().negate().add(V(0, -0.1, -0.2)), 4.6, { amp: 0.1, speed: 7, width: 0.075 });
  // golden wake along the path
  for (let r = 0; r < 5; r++) {
    const pts = [];
    for (let j = 0; j <= 50; j++) {
      const u = clamp(slow - (j / 50) * 0.55);
      const p = path(u);
      p.y += Math.sin(u * 26 + r * 1.7 - lt * 3) * 0.28 - 0.6 + r * 0.3; p.z -= 0.4;
      pts.push(p);
    }
    w.fx.line(pts, (u) => (0.11 - r * 0.012) * (1 - u), r % 2 ? '#ffe0a0' : '#ff8a30', (u) => (1 - u) * 0.75, 2);
  }
  for (let i = 0; i < 260; i++) {
    const u = clamp(slow - hash(i) * 0.6);
    const p = path(u).add(V((hash(i * 2) - 0.5) * 2.4, (hash(i * 3) - 0.5) * 2.4 - (slow - u) * 3, (hash(i * 4) - 0.5) * 2));
    const age = (slow - u) / 0.6;
    if (u > 0.001) w.fx.glow.add(p, 0.16 * (1 - age) * hash(i * 6) + 0.02, '#ffd070', (1 - age), i % 3 ? 0 : 1);
  }
  // hearts and stars left in his wake
  for (let i = 0; i < 22; i++) {
    const u = clamp(slow - 0.04 - hash(i * 1.9) * 0.45);
    if (u <= 0.002) continue;
    const age = (slow - u) / 0.5;
    w.doodle(i % 3 ? 'star' : 'heart', path(u).add(V((hash(i * 2.3) - 0.5) * 2.2, (hash(i * 3.7) - 0.5) * 2.6 - 0.4, 0.3)), (0.3 + hash(i * 5.1) * 0.35) * (1 - age), i + lt * 3, Math.sin(lt * 5 + i) * 0.8);
  }
  const st = s.ev.strokes / 24;
  w.titles.title(clamp((t - st) / 1.55), 1 - smooth(26.42, 26.64, t), { cy: 0.7, size: 300 });
  return { paint: 4.5, inkWidth: 1.5, uBloom: 0.65, uVignette: 0.35, uFlash: 1 - smooth(23.33, 23.6, t), uFlashColor: '#ffe8c0', uStreak: 0.5,
    uLines: 0.25 * (1 - smooth(23.6, 24.4, t)), uExposure: 1 - 0.14 * smooth(st, st + 0.6, t) };
}

// ------------------------------------------------------------------ the nightmare rises
export function reveal(w, s) {
  const { t, lt, ev } = s;
  const roar = ev.roar1 / 24;
  const up = easeOut(lt / 2.0);
  const c = easeIO(lt / 2.6);
  const shake = pulse(t, roar, 0.1, 1.3) * 0.035 + 0.006 * (1 - up);
  w.look(V(1.6, 0.9, 13.2).lerp(V(0.6, -0.1, 15.2), c), V(-0.6, 0.8, 0).lerp(V(0.6, 7.2, -22), c), 50, -0.04 * (1 - c), shake, t);
  const b = w.dream.bedGroup;
  b.position.set(-5.1, -1.9 + Math.sin(t * 1.1) * 0.12, 3.6); b.rotation.set(0, 0.42, 0); b.scale.setScalar(2.0);
  dreamSky(w, t, 'storm', 'storm', { bed: true, moon: [0.34, 0.5, -1], moonSize: 0.1, toyCentre: V(0, 4, -14), spread: [58, 28, 34], seaY: 17 });
  w.childInBed(b.children[0], false);
  w.child.face({ mood: 1, smile: -0.4, brow: -0.8 });
  const head = V(2.6, lerp(-17, 12.5, up) + Math.sin(t * 1.5) * 0.5, -30);
  const mouth = 0.2 + easeOut((t - roar + 0.15) / 0.3) * (1 - smooth(roar + 0.9, roar + 1.4, t)) * 1.1;
  w.monster.group.visible = true;
  w.monster.update(t, { base: V(4, -34, -42), head, face: V(-2, 0, 8), headR: 5.4, back: 12, mouth });
  const tq = Math.floor(t * 12) / 12;
  const brace = Poses.growl(tq);
  // braced side-on, so legs, armour and raised head all show against the sky
  const reared = easeIO((t - 27.5) / 0.8);
  const blown = pulse(t, roar + 0.2, 0.2, 0.9);
  const tread = mix(brace, Poses.run(tq * 1.25), 0.16);
  spirit(w, V(-0.2 - blown * 0.8, -0.35 + Math.sin(t * 3.1) * 0.17, 4.4), V(0.93, 0.07 + 0.1 * reared - 0.08 * blown, -0.36), UP, 3.0,
    { ...tread, neck: brace.neck - 0.3 * reared + 0.35 * blown, head: brace.head - 0.1 * reared - 0.12 * blown, jaw: brace.jaw + 0.18 * smooth(29.2, 29.6, t), earBack: -0.5 - 0.4 * blown, tail: -0.1 + 0.22 * Math.sin(t * 5.2), curl: 0.1 + 0.06 * Math.sin(t * 5.2 - 1) }, { open: 1, tilt: 0.5 });
  stretch(w, -0.08 * blown);
  w.mane(t, V(-1, 0.5, 0.2), 0.5, 0.9);
  w.aura(t, 0.8);
  w.streamScarf(t, V(-1, 0.4, 0.25), 2.4, { amp: 0.1 });
  const heart = w.spirit.world('chest', [0.19, 0.59, 0.17], V());
  w.thread(w.child.world('l_ha', [0.282, 0.43, 0.01], V()), heart, t, 0.8, 0.035, 0.22);
  const mp = head.clone().add(V(-0.5, -1.8, 5.2));
  for (let k = 0; k < 3; k++) shockwave(w, mp, t - roar - k * 0.22, 26 + k * 8, '#ff5cc0');
  for (let i = 0; i < 3; i++) if (Math.floor(t * 6) % 5 === i) w.bolt(V(-34 + i * 30, 30, -75), V(-28 + i * 27, -4, -68), Math.floor(t * 6) + i * 9, 0.34, '#b070e8', 0.75, 0.07);
  w.motes(t, V(0, 2, -4), [34, 20, 26], 220, { size: 0.07, color: '#e060ff', alpha: 0.65, rise: 1.4 });
  // guard glow around the bed
  w.fx.glow.add(b.position.clone().add(V(0, 1, 0)), 4.0, '#ffb050', 0.14, 0);
  return { shadow: { center: V(-1.5, -0.5, 2), radius: 7 }, paint: 4.5, inkWidth: 1.4, uBloom: 0.7, uVignette: 0.38, uCA: 0.4 + pulse(t, roar, 0.1, 1) * 1.2,
    wave: waveAt(w, mp, t - roar, 1.2), uZoom: pulse(t, roar + 0.1, 0.1, 0.8) * 0.5, center: w.screen(head), uFlash: pulse(t, 26.7, 0.04, 0.2) * 0.5 };
}

// ------------------------------------------------------------------ gallop
export function run(w, s) {
  const { t, lt, ev } = s;
  const ph = t * runFreq;
  const k = easeIO(lt / 3.33);
  const camPos = V(lerp(7.5, -1.5, k), lerp(0.4, 1.4, k), lerp(9.0, 11.6, k));
  const dogC = V(0.4 + Math.sin(lt * 1.7) * 0.7, 0.2 + 0.35 * Math.sin(lt * 2.6), 0);
  let shake = 0.008;
  const strikes = ev.strikes.map((f) => f / 24);
  for (const st of strikes) shake += pulse(t, st, 0.03, 0.35) * 0.03;
  w.look(camPos, dogC.clone().add(V(lerp(0.2, 1.2, k), 0.25, 0)), 37, lerp(0.09, -0.04, k), shake, t);
  dreamSky(w, t, 'storm', 'storm', { scroll: V(SPD * t, 0, 0), toyCentre: V(0, 1, -10), spread: [64, 22, 22], moon: [-0.1, 0.34, -1], seaY: 14, toyScale: 1.1 });
  const fwd = V(1, 0.03 * Math.cos(lt * 2.6), 0);
  const surge = Math.sin(ph * Math.PI * 2 + 0.6);
  spirit(w, dogC, fwd, UP, 3.0, Poses.run(ph), { open: 1, tilt: 0.45, smile: 0.2 });
  stretch(w, 0.09 * surge);
  w.mane(t, V(-1, 0.12, 0), 0.65, 1.3);
  w.aura(t, 0.85);
  w.streamScarf(t, V(-1, 0.12, -0.06), 4.2, { amp: 0.075, speed: 14 });
  // the nightmare keeps pace behind
  const head = V(-19 + Math.sin(lt * 2) * 1.5, 7 + Math.sin(lt * 3) * 0.8, -30);
  w.monster.group.visible = true;
  const arms = [];
  for (let i = 0; i < 11; i++) {
    if (i >= strikes.length) { arms.push(i < 8 ? { from: V(-24, -2 + i, -30), tip: V(-9 - (i - 4) * 4 + Math.sin(t * 3 + i) * 3, -8 + (i % 3) * 9, -14 - i), r: 0.8 } : null); continue; }
    const st = strikes[i];
    const age = t - st;
    const hx = dogC.x - 3.0 - (i % 2) * 0.8 - Math.max(0, age) * SPD * 0.5;
    const down = age < 0 ? easeIn(1 + age / 0.22) : 1;
    const tip = V(hx + (1 - down) * 3, lerp(13, -2.6, down), (i % 2 ? 1.2 : -1.6));
    arms.push(age < -0.7 || age > 0.8 ? null : { from: V(-22, 12 + i * 2, -26), tip, r: 1.25, wig: 0.35 });
  }
  w.monster.update(t, { base: V(-28, -30, -38), head, face: dogC, headR: 4.6, back: 6, mouth: 0.6, arms });
  for (let i = 0; i < strikes.length; i++) {
    const age = t - strikes[i];
    if (age < 0) continue;
    const p = V(dogC.x - 3.0 - (i % 2) * 0.8 - age * SPD * 0.5, -2.2, i % 2 ? 1.2 : -1.6);
    w.burst(p, age, { n: 46, life: 0.7, speed: 12, size: 0.8, ink: true, seed: i * 31, gravity: 5 });
    w.burst(p, age, { n: 40, life: 0.5, speed: 17, size: 0.5, streak: true, color: '#ff80d0', seed: i * 57, gravity: 0 });
    // a flash, not a ring: rings at this height read as hoops trailing his paws
    if (age < 0.3) w.fx.glow.add(p, 2.6 * (1 - age), '#ff9ade', (1 - age / 0.3) ** 1.5, 1);
  }
  // wind streaks
  for (let i = 0; i < 90; i++) {
    const x = ((hash(i) * 50 - t * (SPD * 1.7 + hash(i * 3) * 14)) % 50 + 50) % 50 - 25;
    const p = V(x, (hash(i * 7) - 0.4) * 13, (hash(i * 5) - 0.45) * 12);
    w.fx.glow.add(p, 0.03, i % 3 ? '#b8d8ff' : '#ffd890', 0.65, 4, 0, 0, V(0.7 + hash(i * 9), 0, 0));
  }
  const hit = Math.max(...strikes.map((st) => pulse(t, st, 0.001, 0.13)));
  return { shadow: { center: dogC, radius: 5 }, paint: 4.5, inkWidth: 1.5, uBloom: 0.6, uLines: 0.42, uLinesColor: '#e8e0ff', center: new THREE.Vector2(0.72, 0.52),
    uCA: 0.5 + hit, uFlash: hit * 0.28, uFlashColor: '#ff9adf', uVignette: 0.32, uFlashCut: 0 };
}

// ------------------------------------------------------------------ through the barrage
export function barrage(w, s) {
  const { t, lt, ev } = s;
  const D = ev.dodges.map((f) => f / 24);
  const keys = [[33.33, 0, 0], [D[0], 3.2, -0.4], [D[1], -3.4, 0.6], [D[2], 2.6, 1.9], [D[3], -1.2, -0.7], [36.67, 0.2, 0.3]];
  const posAt = (tt) => {
    let i = 0;
    while (i < keys.length - 2 && tt > keys[i + 1][0]) i++;
    const [t0, x0, y0] = keys[i], [t1, x1, y1] = keys[i + 1];
    const u = easeIO((tt - t0) / (t1 - t0));
    return V(lerp(x0, x1, u), lerp(y0, y1, u), 0);
  };
  const p = posAt(t), vel = posAt(t + 0.06).sub(posAt(t - 0.06)).multiplyScalar(1 / 0.12);
  const lag = posAt(t - 0.16);
  const rollSpin = easeIO((t - (D[3] - 0.35)) / 0.7) * Math.PI * 2;
  w.look(V(lag.x * 0.7 + 8.4, lag.y * 0.55 + 1.7, 3.4), V(lag.x * 0.8 - 0.3, lag.y * 0.75 + 0.15, -1.2), 44, clamp(-vel.x * 0.02, -0.22, 0.22), 0.012, t);
  dreamSky(w, t, 'storm', 'storm', { scroll: V(0, 0, -38 * t), toyCentre: V(0, 0, -24), spread: [46, 26, 56], moon: [0.05, 0.22, -1], moonSize: 0.16, seaY: 8 });
  const fwd = V(vel.x * 0.05, vel.y * 0.045, -1).normalize();
  const up = V(Math.sin(rollSpin) - vel.x * 0.05, Math.cos(rollSpin), 0);
  const ph = t * 3.0;
  const swerve = Math.max(...D.map((d) => pulse(t, d, 0.16, 0.22)));     // flat out through each gap
  spirit(w, p, fwd, up, 2.7, mix(Poses.run(ph), Poses.leap(1), swerve), { open: 1, tilt: 0.55 });
  stretch(w, 0.2 * swerve + 0.05 * Math.sin(ph * Math.PI * 2));
  w.mane(t, V(-vel.x * 0.03, 0.15, 1), 0.45, 0.8);
  w.aura(t, 0.85);
  w.streamScarf(t, V(-vel.x * 0.08, -vel.y * 0.06 + 0.35, 1), 2.4, { amp: 0.09, speed: 15 });
  const arms = [];
  const hitsX = [[0.2, -0.2], [3.4, -0.3], [-3.5, 0.7], [2.4, 1.9]];
  for (let i = 0; i < 11; i++) {
    if (i < 4) {
      const at = D[i];
      const z = (t - at) * 62;
      const [x, y] = hitsX[i];
      const tip = V(x + Math.sin(t * 8 + i) * 0.2, y, z + 1);
      arms.push(z < -52 || z > 26 ? null : { from: V(x * 4 + (i % 2 ? 16 : -16), y + (i % 3 - 1) * 12, z - 40), tip, r: 1.15, wig: 0.5 });
    } else {
      const a = i * 1.7 + 0.4, R = 11 + (i % 3) * 3;
      arms.push({ from: V(Math.cos(a) * 8, 4 + Math.sin(a) * 8, -52), tip: V(Math.cos(a + t * 0.5) * R, Math.sin(a + t * 0.5) * R * 0.8, -8 + Math.sin(t * 2 + i) * 6), r: 0.9, wig: 1.3 });
    }
  }
  w.monster.group.visible = true;
  w.monster.update(t, { base: V(0, -36, -80), head: V(Math.sin(lt) * 3, 6, -56), face: V(0, 2, 10), headR: 7, back: 8, mouth: 0.5, arms });
  for (let i = 0; i < 150; i++) {
    const z = ((hash(i) * 60 + t * (40 + hash(i * 3) * 30)) % 60) - 48;
    const a = hash(i * 7) * 6.28, r = 3 + hash(i * 5) * 12;
    w.fx.glow.add(V(Math.cos(a) * r + lag.x * 0.3, Math.sin(a) * r * 0.7 + 1, z), 0.035, i % 4 ? '#c8b0ff' : '#ffc870', 0.75, 4, 0, 0, V(0, 0, 1.5));
  }
  for (let i = 0; i < 4; i++) {
    const age = t - D[i];
    w.burst(V(hitsX[i][0], hitsX[i][1], 1), age, { n: 24, life: 0.45, speed: 8, size: 0.28, streak: true, color: '#ffd890', seed: i * 13, gravity: 0 });
    w.confetti(V(hitsX[i][0], hitsX[i][1], 0.5), age, { n: 7, life: 0.6, speed: 6, size: 0.34, seed: i * 29 });
  }
  const near = Math.max(...D.map((d) => pulse(t, d, 0.12, 0.18)));
  return { paint: 4.5, inkWidth: 1.5, uBloom: 0.65, uZoom: 0.14 + near * 0.2, uLines: 0.3 + near * 0.35, uLinesColor: '#f0e8ff', uCA: 0.55, center: w.screen(p), uVignette: 0.35 };
}

// ------------------------------------------------------------------ three strikes
// anticipation (coiled, paw drawn back) then the swing
function blow(t, hit, swing) {
  const coil = Poses.leap(0.05, { fr: [0.14, 0.32, -0.04], fl: [0.02, 0.2, 0.06], pitch: -0.06, spine: 0.32, neck: 0.46, head: -0.34, jaw: 0.2, spineY: -0.3, tail: -0.8 });
  // stretched flat out through the air, one fore paw reaching far ahead
  const up = Poses.leap(1, { fr: [0.16, 0.42, 0.22], pitch: -0.06, neck: 0.4, head: -0.3, jaw: 0.42, spineY: -0.2, headY: 0.1 });
  const dn = Poses.leap(1, { fr: [-0.06, 0.12, 0.42], pitch: 0.14, neck: 0.5, head: -0.28, jaw: 0.3, spineY: 0.24, headY: -0.1 });
  return mix(coil, mix(up, dn, swing), easeIO((t - (hit - 0.2)) / 0.12));
}
export function slash(w, s) {
  const { t, ev } = s;
  const S = ev.slashes.map((f) => f / 24);
  const cuts = [36.67, 37.83, 38.92, 40.0];
  const i = t < cuts[1] ? 0 : (t < cuts[2] ? 1 : 2);
  const hit = S[i];
  const age = t - hit;
  const swing = easeIn((t - (hit - 0.14)) / 0.18);
  // time almost stops right after contact
  const tt = age < 0 ? t : hit + Math.min(age, 0.1) * 0.15 + Math.max(0, age - 0.1);
  const frozen = age >= 0 && age < 0.125;
  const sh = pulse(t, hit + 0.14, 0.01, 0.35) * 0.05;
  const lt = t - cuts[i];
  const post = { paint: 4.5, inkWidth: 1.6, uBloom: 0.65, uVignette: 0.35, uCA: 0.5 };
  if (i === 0) {
    const c = V(lerp(-3.2, 0.2, easeOut((t - cuts[0]) / 0.75)) + Math.max(0, tt - hit) * 2.0, 0.1 + Math.max(0, tt - hit) * 0.6, 0);
    w.look(V(2.6 - lt * 1.1, -0.2, 9.4), V(0.4, 0.5, 0), 40, 0.12, sh, t);
    dreamSky(w, t, 'storm', 'storm', { scroll: V(8 * t, 0, 0), moon: [-0.5, 0.35, -1], toyCentre: V(0, 2, -16), spread: [50, 26, 20] });
    spirit(w, c, V(0.94, 0.02, 0.34), V(-0.12, 1, 0), 3.2, blow(t, hit, swing), { open: 1, tilt: 0.65 });
  } else if (i === 1) {
    const c = V(lerp(7, -0.6, easeOut((t - cuts[1]) / 0.8)) - Math.max(0, tt - hit) * 2.2, 0.4, 0);
    w.look(V(0, 0, 13.5), V(0, 0.5, 0), 36, -0.08, sh, t);
    dreamSky(w, t, 'storm', 'storm', { moon: [0.0, 0.04, -1], moonSize: 0.24, toys: false, sea: true, seaY: -9 });
    w.dream.sky.uniforms.uClouds.value = 0;
    spirit(w, c, V(-1, 0.14, 0.12), V(0.16, 1, 0), 3.3, blow(t, hit, swing), { open: 1, tilt: 0.65, glow: 1 });
    // silhouette against the moon
    // her hearts and stars keep burning on the silhouette
    for (const m of w.spirit.meshes) m.mesh.material.uniforms.uTintMul.value.setRGB(0.1, 0.05, 0.16);
    for (const k of ['heart', 'stars', 'moon']) for (const sm of w.spirit.armorGroups[k]) sm.mesh.material.uniforms.uTintMul.value.setRGB(0.75, 0.62, 0.8);
    w.scarf.mat.uniforms.uTintMul.value.setRGB(1, 1, 1);
  } else {
    const c = V(0, lerp(-4, 0.6, easeOut((t - cuts[2]) / 0.7)) + Math.max(0, tt - hit) * 1.6, 0);
    w.look(V(0.4, -3.2 + lt, 9.6), V(0.2, 0.9, 0), 44, 0.24 - lt * 0.3, sh, t);
    dreamSky(w, t, 'storm', 'storm', { scroll: V(0, 9 * t, 0), moon: [-0.2, 0.75, -1], toyCentre: V(0, 4, -12), spread: [40, 30, 20], sea: false });
    spirit(w, c, V(0.86, 0.5, 0.12), V(-0.5, 0.86, 0), 3.2, blow(t, hit, swing), { open: 1, tilt: 0.7, glow: 0.6 });
  }
  stretch(w, pulse(t, hit + 0.02, 0.1, 0.18) * 0.2 - pulse(t, hit - 0.2, 0.14, 0.08) * 0.12);
  const fwd = V(0, 0, 1).applyQuaternion(w.spirit.group.quaternion);
  w.mane(t, fwd.clone().negate().add(V(0, 0.2, 0)), 0.55, 1.2);
  w.aura(t, i === 1 ? 0.7 : 0.85);
  w.streamScarf(t, fwd.clone().negate().add(V(0, 0.25, -0.2)), 3.0, { amp: 0.15, speed: 12 });

  // the arm that gets cut, split where the claw lands
  const paw = w.spirit.world('fr_paw', w.spirit.rig.map.fr_paw.rest.toArray(), V());
  const cutP = i === 0 ? V(3.5, 1.2, 0.2) : (i === 1 ? V(-4.3, 0.9, 0.2) : V(0.3, 2.9, 1.2));
  const dirA = [V(0.35, 1, -0.1), V(0.2, 1, 0), V(1, 0.15, 0)][i].normalize();
  const gap = Math.max(0, tt - hit - 0.02);
  const a0 = cutP.clone().addScaledVector(dirA, 17), a1 = cutP.clone().addScaledVector(dirA, -17);
  const armA = { from: a0, tip: cutP.clone().addScaledVector(dirA, 0.15 + gap * 4).add(V(0, gap * 0.8, 0)), r: 1.35, wig: 1.1 };
  const armB = { from: cutP.clone().addScaledVector(dirA, -0.15 - gap * 4).add(V(gap * 0.5, -gap * gap * 6, 0)), tip: a1.clone().add(V(0, -gap * gap * 8, 0)), r: 0.85, wig: 0.5 };
  // one whole tentacle until the claw lands, two pieces after
  const arms = age < 0 ? [{ from: a0, tip: a1, r: 1.25, wig: 1.5, bend: 0.5 }, null] : [{ ...armA, bend: 0.36 }, { ...armB, bend: 0.36 }];
  for (let k = 2; k < 11; k++) arms.push(k < 6 && i !== 1 ? { from: V((k - 4) * 14, -20, -36), tip: V((k - 3.5) * 9 + Math.sin(t * 2 + k) * 2, 6 + (k % 3) * 4, -24), r: 1.0 } : null);
  w.monster.group.visible = true;
  // the head stays out of the moon for the silhouette strike
  w.monster.update(t, { base: V(i === 1 ? -60 : -20, -45, -70), head: V(i === 1 ? -52 : -22, i === 2 ? 20 : (i === 1 ? -12 : 6), -58), face: V(0, 0, 0), headR: 5.5, back: 6, mouth: 0.8, arms });

  if (age >= -0.04) {
    const ang = [[2.3, -0.9], [0.7, 4.1], [2.5, -0.65]][i];
    const toCam = w.cam.position.clone().sub(cutP).normalize().multiplyScalar(2.2);
    w.slashArc(cutP.clone().add(toCam), 3.9, ang[0], ang[1], age + 0.04, { width: 0.2 });
    if (i === 2) w.slashArc(cutP.clone().add(toCam), 3.9, 0.65, 3.9, age - 0.09, { width: 0.2 });
    w.burst(cutP, tt - hit, { n: 40, life: 0.7, speed: 13, size: 0.42, ink: true, seed: i * 71 + 5 });
    w.burst(cutP, tt - hit, { n: 70, life: 0.6, speed: 18, size: 0.55, streak: true, color: '#fff0c0', seed: i * 91 + 3, gravity: 0 });
    w.confetti(cutP.clone().add(toCam), tt - hit, { n: 16, life: 0.8, speed: 11, size: 0.6, seed: i * 53 + 2 });
    shockwave(w, cutP, tt - hit, 5.5);
  }
  w.fx.glow.add(paw, 0.9, '#ffd070', 0.55, 0);
  w.motes(t, V(0, 0, -2), [24, 16, 14], 110, { size: 0.06, color: '#ffb870', alpha: 0.7, rise: 1.4 });
  post.center = w.screen(cutP);
  if (frozen) {
    post.uImpact = 1;     // one look per blow: no frame-to-frame strobing
    post.uImpactA = ['#12041c', '#fff6e0', '#3a0418'][i];
    post.uImpactB = ['#fff6e0', '#8a0a38', '#ffd060'][i];
  }
  post.uFlash = pulse(t, hit + 0.14, 0.02, 0.14) * (i === 2 ? 0.35 : 0.2) + (i === 2 ? smooth(39.84, 40.0, t) : 0);
  post.uZoom = pulse(t, hit + 0.15, 0.03, 0.4) * 0.5;
  post.uLines = i === 1 ? 0 : 0.3 * (1 - smooth(hit, hit + 0.4, t));
  post.wave = waveAt(w, cutP, tt - hit - 0.05, 0.7);
  return post;
}

// ------------------------------------------------------------------ up the serpent
export function climb(w, s) {
  const { t, lt, ev } = s;
  const roar = ev.roar2 / 24;
  const head = V(1 + Math.sin(t * 0.9), 19, -26);
  const m = w.monster;
  m.group.visible = true;
  const roarK = easeOut((t - roar + 0.2) / 0.3);
  const armsFar = (i) => ({ from: V((i % 2 ? 1 : -1) * 3, -8 + i * 2.2, -20), tip: V((i % 2 ? 1 : -1) * (13 + (i % 4) * 4) + Math.sin(t * 3 + i) * 3, -6 + (i * 5) % 26 + Math.cos(t * 2.4 + i) * 3, -12 + Math.sin(t * 2 + i * 2) * 8), r: 0.9, wig: 1.2 });
  m.update(t, { base: V(-6, -34, -4), head, face: V(8 - roarK * 4, 9, 14 - roarK * 6), headR: 5.4, back: 24, mouth: 0.25 + roarK * 1.0, arms: Array.from({ length: 11 }, (_, i) => (i < 8 ? armsFar(i) : null)) });
  const sAt = (tt) => lerp(0.2, 0.74, easeIO((tt - 40.0) / 3.6) * 0.5 + clamp((tt - 40) / 3.4) * 0.5);
  // the last cut holds him lower on the neck so the head has room above
  const sp = t < 42.083 ? sAt(t) : lerp(0.5, 0.62, easeIO((t - 42.083) / 1.25));
  const pos = V(), tg = V(), out = V(), dogC = V(), side = V();
  const R = m.neckRadius(sp);
  const locate = () => {
    m.neckPoint(sp, pos, tg);
    out.set(0.45, 0.35, 1).addScaledVector(tg, -V(0.45, 0.35, 1).dot(tg)).normalize();
    dogC.copy(pos).addScaledVector(out, R + 1.45);
    side.crossVectors(tg, out).normalize();
  };
  locate();
  // wide side view, then head-on, then looking up past him as the head roars
  const cut = t < 41.25 ? 0 : (t < 42.083 ? 1 : 2);
  if (cut === 1) {
    m.update(t, { base: V(-6, -34, -4), head, face: V(8 - roarK * 4, 9, 14 - roarK * 6), headR: 5.4, back: 24, mouth: 0.25 + roarK * 1.0,
      arms: Array.from({ length: 11 }, (_, i) => { if (i >= 8) return null; const a = armsFar(i); a.from.z -= 12; a.tip.z -= 22; return a; }) });
    locate();
  }
  if (cut === 2) {
    // the head swings round to face him (this bends the neck, so find him again)
    m.update(t, { base: V(-6, -34, -4), head, face: dogC.clone().addScaledVector(out, 3.4).addScaledVector(side, 3.6).addScaledVector(tg, -5), headR: 5.4, back: 24, mouth: 0.25 + roarK * 1.0,
      arms: Array.from({ length: 11 }, (_, i) => { if (i >= 8) return null; const a = armsFar(i); a.from.z -= 10; a.tip.z -= 24; return a; }) });
    locate();
  }
  let camPos, camT, fov, roll;
  if (cut === 0) {
    const k = clamp((t - 40.0) / 1.25);
    camPos = dogC.clone().addScaledVector(side, 15 - k * 2).addScaledVector(out, 5).addScaledVector(tg, -3);
    camT = dogC.clone().addScaledVector(tg, 4.2); fov = 48; roll = -0.16 + k * 0.1;
  } else if (cut === 1) {
    const k = clamp((t - 41.25) / 0.83);
    camPos = dogC.clone().addScaledVector(tg, 0.9 - k * 1.2).addScaledVector(out, 1.3).addScaledVector(side, 8.6 - k);
    camT = dogC.clone().addScaledVector(tg, 0.4); fov = 40; roll = 0;
  } else {
    const k = easeOut((t - 42.083) / 1.2);
    camPos = dogC.clone().addScaledVector(tg, -5.6 + k).addScaledVector(out, 3.2).addScaledVector(side, 8.6 - k * 1.4);
    camT = dogC.clone().lerp(head, 0.38 + 0.08 * k); fov = 58; roll = -0.55;
  }
  const shake = 0.01 + pulse(t, roar, 0.1, 1.0) * 0.04;
  w.look(camPos, camT, fov, roll, shake, t);
  if (cut < 2) {
    const a = cut === 0 ? 0.62 : 0.46;
    w.cam.up.copy(tg).multiplyScalar(Math.sin(a)).addScaledVector(out, Math.cos(a));
    w.cam.lookAt(camT); w.cam.updateMatrixWorld();
  }
  dreamSky(w, t, 'storm', 'storm', { moon: [-0.55, 0.55, -0.7], moonSize: 0.09, toyCentre: pos.clone().add(V(-6, 0, -14)), spread: [48, 40, 26], seaY: 0, sea: true, toyScale: 0.8 });
  const ph = t * 2.9;
  spirit(w, dogC, tg, out, 2.8, Poses.run(ph), { open: 1, tilt: 0.55 });
  stretch(w, 0.1 * Math.sin(ph * Math.PI * 2 + 0.6));
  w.mane(t, tg.clone().negate().addScaledVector(out, 0.25), 0.5, 0.95);
  w.aura(t, 0.85);
  w.streamScarf(t, tg.clone().negate().addScaledVector(out, 0.35), 3.6, { amp: 0.1, speed: 14, up: out });
  // trail of light along the neck already covered
  for (let r = -1; r <= 1; r++) {
    const pts = [];
    for (let j = 0; j <= 50; j++) {
      const u = sAt(t - j * 0.022);
      const p = V(), q = V();
      m.neckPoint(u, p, q);
      const o = V(0.45 + r * 0.25, 0.35, 1).addScaledVector(q, -V(0.45, 0.35, 1).dot(q)).normalize();
      pts.push(p.addScaledVector(o, m.neckRadius(u) + 0.25));
    }
    w.fx.line(pts, (u) => (r ? 0.16 : 0.42) * (1 - u), r ? '#ff9a30' : '#ffcf70', (u) => (1 - u) * smooth(0.04, 0.2, u), r ? 2 : 0);
  }
  for (let i = 0; i < 6; i++) {
    const at = 40.35 + i * 0.45;
    const p = V(), q = V();
    m.neckPoint(clamp(sAt(at) - 0.015), p, q);
    p.addScaledVector(out, R);
    w.burst(p, t - at, { n: 30, life: 0.6, speed: 9, size: 0.6, ink: true, seed: i * 17 });
    w.burst(p, t - at, { n: 20, life: 0.4, speed: 11, size: 0.36, streak: true, color: '#ff70c8', seed: i * 19, gravity: 0 });
  }
  const mp = head.clone().add(dogC.clone().sub(head).normalize().multiplyScalar(5.6));
  for (let j = 0; j < 3; j++) shockwave(w, mp, t - roar - j * 0.18, 16 + j * 6, '#ff5cc0');
  w.motes(t, dogC, [30, 24, 24], 180, { size: 0.07, color: '#e070ff', alpha: 0.7, rise: -3 });
  return { shadow: { center: dogC, radius: 4.5 }, paint: 4.5, inkWidth: 1.4, uBloom: 0.6, uLines: cut === 1 ? 0.45 : 0.22, uLinesColor: '#ecdcff', center: w.screen(cut === 2 ? head : dogC), uZoom: pulse(t, roar, 0.1, 0.5) * 0.45,
    uCA: 0.5 + pulse(t, roar, 0.1, 0.9), wave: waveAt(w, mp, t - roar, 1.2), uFlash: (1 - smooth(40.0, 40.25, t)) * 0.9, uVignette: 0.35 };
}

// ------------------------------------------------------------------ struck down
export function hit(w, s) {
  const { t, lt, ev } = s;
  const blast = ev.blast / 24, struck = ev.struck / 24;
  const m = w.monster;
  m.group.visible = true;
  const head = V(0, 6, -22);
  const charge = easeIO((t - ev.charge_orb / 24) / 1.0);
  if (t < blast) {
    w.look(V(2.6 - lt * 1.4, 2.4, lerp(0.5, -2.6, easeIO(lt / 1.1))), V(0, 5.0, -22), 40, -0.1 + lt * 0.08, 0.006 + charge * 0.016, t);
    dreamSky(w, t, 'storm', 'storm', { moon: [0.3, 0.6, -1], toyCentre: V(0, 6, -34), spread: [50, 30, 20] });
    m.update(t, { base: V(0, -30, -36), head, face: V(0.5, 3, 6), headR: 6, back: 10, mouth: 0.4 + charge * 1.0,
      arms: Array.from({ length: 11 }, (_, i) => (i < 8 ? { tip: V((i % 2 ? 1 : -1) * (10 + i), -2 + (i * 7) % 20, -16), from: V((i % 2 ? 1 : -1) * 4, i - 2, -30), r: 0.8, wig: 1 } : null)) });
    const orb = V(0.12, 3.9, -14.6);
    w.fx.dark.add(orb, 1.9 * charge, '#14001e', 0.96, 2, t * 3, 4);
    w.fx.glow.add(orb, 4.6 * charge, '#ff3aa8', 0.55, 0);
    w.fx.glow.add(orb, 2.3 * charge, '#ffd0f0', 0.8, 5, 0, t);
    for (let i = 0; i < 10; i++) {
      const a = hash(i + Math.floor(t * 12)) * 6.28, r = 5 + hash(i * 3 + Math.floor(t * 12)) * 4;
      w.bolt(orb.clone().add(V(Math.cos(a) * r, Math.sin(a) * r, 1)), orb, Math.floor(t * 12) + i * 7, 0.06, '#ff90e0', charge, 0.14);
    }
    for (let i = 0; i < 200; i++) {
      const k = (t * (1.2 + hash(i)) + hash(i * 3)) % 1;
      const a = hash(i * 7) * 6.28, b = hash(i * 9) * 3.14 - 1.57, r = (1 - k) * 10;
      const d = V(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
      w.fx.glow.add(orb.clone().addScaledVector(d, r), 0.05, '#ff70d0', k * charge, 4, 0, 0, d.multiplyScalar(0.6));
    }
    return { paint: 4.5, inkWidth: 1.4, uBloom: 0.75, uCA: 0.5 + charge, uZoom: charge * 0.35, center: w.screen(orb), uVignette: 0.45 };
  }
  // the beam, and Bori leaping into its path
  const after = t - struck;
  const back = after > 0 ? easeOut(after / 1.0) : 0;
  const dogC = V(-1.2 + (1 - easeOut((t - blast) / 0.2)) * -3, 1.4, 0).add(V(-back * 5.2, -back * back * 3.6, back * 4));
  if (after > 0.28) w.look(dogC.clone().add(V(3.3, 0.9, 6.8)), dogC.clone().add(V(-0.3, 0.25, 0)), 42, 0.16 + back * 0.2, pulse(t, struck, 0.02, 0.8) * 0.06, t);
  else w.look(V(8.8, 1.8, 11.5), V(-1.2 - back * 2.6, 1.2 - back * back * 1.6, -2 + back * 3), 44, 0.12 + back * 0.25, pulse(t, struck, 0.02, 0.8) * 0.08, t);
  dreamSky(w, t, 'storm', 'storm', { moon: [-0.7, 0.35, -0.8], toyCentre: V(0, 0, -16), spread: [44, 26, 24], seaY: 8 });
  m.update(t, { base: V(2, -32, -40), head: V(1, 6, -27), face: V(-1, 1.4, 0), headR: 5.4, back: 8, mouth: 1.3, arms: Array.from({ length: 11 }, (_, i) => (i < 6 ? { tip: V((i % 2 ? 1 : -1) * (9 + i), -4 + (i * 7) % 18, -18), from: V((i % 2 ? 1 : -1) * 4, i - 2, -34), r: 0.8, wig: 1 } : null)) });
  const spin = back * 5.5;
  const frozen = after >= 0 && after < 0.17;
  const fwd = after < 0 ? V(0.15, 0.1, -1) : V(Math.sin(spin) * 0.8, Math.sin(spin * 0.8), -Math.cos(spin));
  spirit(w, dogC, fwd, V(Math.sin(spin * 0.9) * 0.9, Math.cos(spin * 0.9), 0.2), 2.8, after < 0 ? Poses.leap(1) : Poses.fall(t), after < 0 ? { open: 1, tilt: 0.7 } : { mood: 1, smile: -0.8 });
  const dim = smooth(struck + 0.2, struck + 1.1, t);
  for (const mm of w.spirit.meshes) mm.mesh.material.uniforms.uTintMul.value.setRGB(1 - dim * 0.45, 1 - dim * 0.52, 1 - dim * 0.38);
  // the blow breaks it off him piece by piece
  w.spirit.armor({ moon: 1 - (after - 0.3) / 0.12, stars: 1 - (after - 0.5) / 0.15, heart: 1 - (after - 0.8) / 0.2 });
  if (after > 0.17) {
    w.confetti(dogC, after - 0.3, { n: 8, life: 0.9, speed: 8, size: 0.5, seed: 5, gravity: -2 });
    w.confetti(dogC, after - 0.5, { n: 16, life: 0.9, speed: 9, size: 0.55, seed: 9, gravity: -2 });
    w.confetti(dogC, after - 0.8, { n: 12, life: 0.9, speed: 7, size: 0.6, seed: 17, gravity: -2 });
    // crest, stars and heart tear off one by one
    [['moon', 0.3, V(0.7, 1, 0.2)], ['star', 0.5, V(-1, 0.6, 0.3)], ['heart', 0.8, V(0.35, 1, 0.5)]].forEach(([kind, at, dir], i) => {
      const a = after - at;
      if (a > 0 && a < 0.75) w.doodle(kind, dogC.clone().addScaledVector(dir.normalize(), 0.9 + a * 3.2), 1.25 * (1 - a / 0.9), a * (i - 1) * 2.5, Math.sin(a * 8) * 0.7);
    });
  }
  if (!frozen) {
    w.mane(t, V(0.2, 0.2, 1), 1 - dim * 0.8, 1.1);
    w.aura(t, 1 - dim);
    w.streamScarf(t, after < 0 ? V(0, 0, 1) : V(0.5, 0.45, -0.75), after < 0 ? 3 : 3 - dim, { amp: 0.18, speed: 11 });
  } else {
    // the blow, seen in profile: thrown back, paws in the air
    const right = V().setFromMatrixColumn(w.cam.matrixWorld, 0);
    const f2 = right.clone().add(V(0, 0.5, 0)).normalize();
    spirit(w, dogC, f2, V(0, 1, 0), 3.7, Poses.leap(0.9, { head: 0.35, neck: -0.25, jaw: 0.5, spine: -0.3 }), { mood: 1, smile: -1 });
    stretch(w, -0.14);
    for (const mm of w.spirit.meshes) mm.mesh.material.uniforms.uTintMul.value.setRGB(0.03, 0.01, 0.04);
    w.scarf.mat.uniforms.uTintMul.value.setRGB(0.03, 0.01, 0.04); w.scarf.mat.uniforms.uShadeMix.value = 0;
    w.streamScarf(t, f2.clone().negate().add(V(0, 0.5, 0)), 2.6, { amp: 0.18 });
    const behind = dogC.clone().addScaledVector(dogC.clone().sub(w.cam.position).normalize(), 3);
    w.fx.glow.add(behind, 6.2, '#ffffff', 1, 0);
    w.fx.glow.add(behind, 4.2, '#ffffff', 1, 0);
  }
  const from = V(1, 4.4, -21.5), to = after < 0 ? from.clone().lerp(V(-1.2, 1.4, -1.5), easeIn((t - blast) / (struck - blast))) : V(-1.2, 1.4, -0.5);
  const fade = 1 - smooth(struck + 0.35, struck + 0.7, t);
  if (fade > 0 && !frozen) {
    const pts = Array.from({ length: 30 }, (_, i) => V3L(from, to, i / 29).add(V(noise1(i * 2.1 + t * 30) * 0.2, noise1(i * 1.7 + t * 27) * 0.2, 0)));
    w.fx.darkR.add(w.cam, pts, (u) => 0.75 * fade, '#120018', () => 0.9, 2);
    w.fx.line(pts, (u) => 2.1 * fade * (0.8 + 0.2 * Math.sin(u * 20 - t * 40)), '#ff2e98', () => 0.65, 0);
    for (let k = 0; k < 3; k++) w.fx.line(pts.map((p, i) => p.clone().add(V(Math.sin(i * 0.6 + k * 2.1 - t * 30) * 0.9, Math.cos(i * 0.6 + k * 2.1 - t * 30) * 0.9, 0))), 0.1 * fade, '#ffb0ee', () => 0.9, 1);
    w.fx.glow.add(to, 5 * fade, '#ff70c8', 0.8, 0);
  }
  const imp = V(-1.2, 1.4, -0.4);
  const late = after - 0.17;      // debris flies once the held impact frames are over
  w.burst(imp, late, { n: 130, life: 1.0, speed: 18, size: 0.65, streak: true, color: '#ff9ade', gravity: 0, seed: 7 });
  w.burst(imp, late, { n: 80, life: 1.2, speed: 10, size: 0.9, ink: true, seed: 11 });
  w.burst(imp, late, { n: 60, life: 1.4, speed: 9, size: 0.35, color: '#ffc860', seed: 23, gravity: 2 });
  shockwave(w, imp, late, 18, '#ffc0f0');
  const alt = Math.floor(after * 12) % 2;
  return { paint: 4.5, inkWidth: 1.5, uBloom: 0.7, uImpact: frozen ? 1 : 0, uImpactA: alt ? '#fff0fa' : '#1a0016', uImpactB: alt ? '#2a0024' : '#ff9ad8', center: w.screen(after > 0.28 ? dogC : imp),
    uFlash: pulse(t, struck + 0.2, 0.03, 0.22) * 0.6, uFlashColor: '#ffd0f0', uZoom: pulse(t, struck + 0.2, 0.03, 0.18) * 0.8, uCA: 0.5 + pulse(t, struck, 0.05, 0.4) * 1.5,
    uFade: smooth(45.35, 45.83, t), uFadeColor: '#05030f', uSat: 1 - dim * 0.3, wave: waveAt(w, imp, after - 0.1, 1.5), uVignette: 0.4 };
}
