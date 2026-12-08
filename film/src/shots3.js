// Act 2, second half — the fall, three memories, and the last charge.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, easeIO, easeOut, easeIn, pulse, noise1, setLight, Poses, G, hash, V3L } from './world.js';
import { mix } from './dog.js';
import { spirit, dreamSky, stretch } from './shots2.js';
import { placeDog, creepers } from './shots1.js';

// a widening ring of light
function shockwave(w, centre, age, size, color = '#ffe6b0') {
  if (age < 0 || age > 0.9) return;
  w.fx.glow.add(centre, size * easeOut(age / 0.9), color, (1 - age / 0.9) ** 1.4, 5, 0, 3);
}

const UP = V(0, 1, 0);

// a young Bori for the memories: the same body without the glow or the armour
function youngBori(w) {
  w.spirit.armor({ heart: 0, stars: 0, moon: 0 });
  for (const m of w.spirit.meshes) {
    const u = m.mesh.material.uniforms;
    u.uGlowAmt.value = 0; u.uShadeMix.value = 0.25; u.uRimMix.value = 0;
    u.uTintMul.value.setRGB(0.96, 0.9, 0.86);
  }
}

// the old dog in free flight: body centre at c, facing fwd
function oldAt(w, c, fwd, up, scale, pose, face) {
  const d = w.dog;
  d.group.visible = true;
  const f = fwd.clone().normalize();
  const u = up.clone().addScaledVector(f, -up.dot(f)).normalize();
  d.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u.clone().cross(f), u, f));
  d.group.scale.setScalar(scale);
  d.group.position.copy(c).addScaledVector(u, -0.52 * scale);
  d.pose(pose);
  d.face(face);
  d.group.updateMatrixWorld(true);
}
const memoryPost = (t, a, b, extra = {}) => ({
  paint: 5.5, inkWidth: 1.2, uBloom: 0.45, uVignette: 0.9, uSat: 0.9, uGain: '#fff2dc', uLift: '#241512', uExposure: 0.88, threshold: 0.94,
  uFlash: (1 - smooth(a, a + 0.28, t)) + smooth(b - 0.14, b, t), uFlashColor: '#fff4dc', uCA: 0.9, uGrain: 0.05, ...extra,
});

function memoryPuppy(w, s, a, b) {
  const { t } = s;
  setLight('memory');
  w.room.group.visible = true;
  w.room.update(t * 0.4, 0);
  const sk = w.room.sky.uniforms;
  sk.uTop.value.set('#6aa8e8'); sk.uMid.value.set('#a8d0f4'); sk.uHor.value.set('#ffeccc'); sk.uBot.value.set('#e8d8a8'); sk.uStars.value = 0; sk.uMoon.value = 0;
  w.room.townMat.uniforms.uColor.value.set('#8fae7a');
  G.uWinColor.value.set('#ffc060'); G.uWinOn.value = 0.4; G.uMoonDir.value.set(0.3, 0.55, -0.78).normalize();
  const tq = Math.floor(t * 12) / 12;
  const k = clamp((t - a) / (b - a));
  // a baby and a puppy on the rug
  const c = w.child;
  c.group.visible = true;
  c.group.position.set(-0.24, -0.2, -0.42); c.group.scale.setScalar(0.64); c.group.rotation.set(0, 0.75, 0);
  const wave = Math.sin(tq * 9);
  c.pose({ lleg: [-1.5, 0.15, 0.4], rleg: [-1.45, 0.3, 0.4], lh: [0.17, 0.66 + wave * 0.02, 0.17], rh: [-0.15, 0.56 - wave * 0.03, 0.2], head: [0.02, 0.1, -0.18 + wave * 0.04], spine: [-0.06, 0, 0] });
  c.face({ mood: 2, smile: 1, mouth: 0.75, blush: 0.9 });
  const d = w.puppy;
  d.group.visible = true;
  d.group.position.set(0.08, 0, -0.3); d.group.scale.setScalar(0.38); d.group.rotation.set(0, -1.45, 0);
  const hop = Math.max(0, Math.sin(tq * 8.5)) * 0.06;
  d.pose(Poses.sit({ y: -0.19 + hop, neck: 0.12, head: -0.1 + wave * 0.08, headZ: 0.22, jaw: 0.18, wag: Math.sin(tq * 17) * 0.9, fl: [0, 0.14 + wave * 0.05, 0.1] }));
  d.face({ mood: 2, smile: 1 });
  w.look(V(0.22, 0.46, 0.8).lerp(V(0.12, 0.42, 0.68), k), V(-0.08, 0.28, -0.4), 36, -0.06);
  w.motes(t, V(0, 0.6, -0.4), [1.8, 1.4, 1], 90, { size: 0.016, color: '#ffe2a0', rise: 0.07, alpha: 0.9 });
  for (let i = 0; i < 3; i++) {
    const age = ((t * 0.9 + i * 0.33) % 1);
    w.fx.glow.add(V(0.0 + Math.sin(age * 6 + i) * 0.05 + (i - 1) * 0.1, 0.56 + age * 0.3, -0.38), 0.022 * Math.sin(Math.PI * age), '#ff8aa8', 0.9, 1);
  }
  return memoryPost(t, a, b, { shadow: { center: V(0, 0.2, -0.4), radius: 1 } });
}

function memoryMeadow(w, s, a, b) {
  const { t } = s;
  setLight('memory');
  G.uKeyDir.value.set(-0.45, 0.65, 0.55).normalize();
  w.meadow.visible = true;
  w.memorySky.uniforms.uTime.value = t * 3;
  const k = clamp((t - a) / (b - a));
  const tq = Math.floor(t * 12) / 12;
  const x = lerp(-0.7, 0.7, k);
  youngBori(w);
  const ph = tq * 2.4;
  spirit(w, V(x - 0.52, 0.5 + 0.06 * Math.sin(ph * 6.28), 0.2), V(0.9, 0, 0.44), UP, 0.82, Poses.run(ph, { head: -0.15, jaw: 0.28, tail: -0.05 + 0.15 * Math.sin(ph * 6.28 - 1.2), curl: 0.12, wag: 0.25 * Math.sin(ph * 6.28) }), { mood: 2, smile: 1 });
  stretch(w, 0.08 * Math.sin(ph * 6.28 + 0.6));
  const c = w.child;
  c.group.visible = true;
  const sw = Math.sin(tq * 11.5);
  c.group.position.set(x + 0.18, -0.02 + Math.abs(Math.cos(tq * 11.5)) * 0.06, -0.05); c.group.rotation.set(0.14, 0.7, 0); c.group.scale.setScalar(0.92);
  c.pose({ lleg: [-0.75 * sw - 0.1, 0.35 + 0.7 * Math.max(0, sw), 0], rleg: [0.75 * sw - 0.1, 0.35 + 0.7 * Math.max(0, -sw), 0],
    lh: [0.24, 0.62 - sw * 0.06, 0.06 + sw * 0.14], rh: [-0.24, 0.62 + sw * 0.06, 0.06 - sw * 0.14], head: [-0.12, -0.1, 0.08] });
  c.face({ mood: 2, smile: 1, mouth: 0.8, blush: 0.8 });
  w.look(V(x + 0.85, 0.62, 2.3), V(x - 0.12, 0.54, 0), 34, 0.07);
  for (let i = 0; i < 70; i++) {
    const age = (t * 0.35 + hash(i)) % 1;
    const p = V(x - 2.5 + hash(i * 3) * 4.5 + age * 0.8, 0.1 + hash(i * 5) * 1.5 + Math.sin(age * 9 + i) * 0.08, -1 + hash(i * 7) * 2.2);
    w.fx.glow.add(p, 0.022, i % 2 ? '#ffd0dc' : '#fff4c8', 0.9, 3, age * 9 + i, i);
  }
  w.fx.glow.add(V(x + 1.7, 1.7, -2), 1.6, '#fff0c0', 0.25, 0);
  return memoryPost(t, a, b, { shadow: { center: V(x, 0.2, 0), radius: 1.6 }, uExposure: 0.84, uSat: 1.18, uGain: '#fffaf2', uLift: '#161018' });
}

function memoryStorm(w, s, a, b) {
  const { t } = s;
  const flash = pulse(t, a + 0.22, 0.03, 0.2) + pulse(t, a + 0.55, 0.02, 0.15) * 0.6;
  setLight('night');
  G.uKeyDir.value.set(0.35, 0.65, 0.5).normalize();
  G.uKeyColor.value.set('#8e92d8').lerp(new THREE.Color('#eef4ff'), flash);
  G.uShadeTint.value.set('#4e3f7c');
  G.uLampColor.value.set('#a85e28'); G.uLampPos.value.set(-1.0, 0.7, 0.1); G.uLampRange.value = 1.9;
  w.room.group.visible = true;
  w.room.update(t, 0.4);
  w.room.sky.uniforms.uClouds.value = 1;
  w.room.sky.uniforms.uStars.value = 0;
  w.room.sky.uniforms.uTop.value.set('#8a9ac8').multiplyScalar(0.2 + flash * 1.4);
  w.room.sky.uniforms.uMid.value.copy(w.room.sky.uniforms.uTop.value);
  const tq = Math.floor(t * 12) / 12;
  const tremble = Math.sin(tq * 37) * 0.006;
  const c = w.child;
  c.group.visible = true;
  c.group.position.set(-0.2 + tremble, -0.28, -0.52); c.group.scale.setScalar(0.86); c.group.rotation.set(0, 0.3, 0);
  c.pose({ lleg: [-1.55, 0.5, 0.2], rleg: [-1.55, 0.4, 0.2], spine: [0.2, 0, -0.08], head: [0.14, -0.12, -0.42], lh: [-0.04, 0.5, 0.25], rh: [-0.27, 0.52, 0.17], lp: [1, -0.5, 0], rp: [-1, -0.4, 0] });
  c.face({ mood: 1, smile: -0.3, brow: -1, blush: 0.7 });
  // he was young then: he sits pressed to her side and lays his head over her
  youngBori(w);
  const d = w.spirit;
  d.group.visible = true;
  d.group.position.set(-0.5, 0, -0.38); d.group.rotation.set(0, 1.12, 0); d.group.scale.setScalar(0.68);
  d.pose(Poses.sit({ neck: 0.62, head: 0.12, headZ: 0.3, headY: -0.2, neckY: -0.22, wag: 0.2 + 0.08 * Math.sin(tq * 3), earBack: -0.35, tail: -1.35 }));
  d.face({ mood: 1, smile: 0.6 });
  w.look(V(0.1, 0.62, 1.25).lerp(V(0.02, 0.58, 1.08), clamp((t - a) / (b - a))), V(-0.27, 0.4, -0.42), 34, 0.05);
  if (flash > 0.2) w.bolt(V(0.9, 2.4, -3.4), V(0.5, 1.0, -3.4), Math.floor(t * 12), 0.02, '#e8f0ff', flash, 0.2);
  return memoryPost(t, a, b, { shadow: { center: V(-0.3, 0.2, -0.4), radius: 1 }, uExposure: 0.94 + flash * 0.35, uSat: 0.9, uGain: '#e8e6ff', uLift: '#0c0820' });
}

// ------------------------------------------------------------------ falling, remembering
export function fall(w, s) {
  const { t, ev } = s;
  const m1 = ev.memory1 / 24, m2 = ev.memory2 / 24, m3 = ev.memory3 / 24, wh = ev.whisper / 24, wake = ev.wake / 24;
  if (t >= m1 && t < m2) return memoryPuppy(w, s, m1, m2);
  if (t >= m2 && t < m3) return memoryMeadow(w, s, m2, m3);
  if (t >= m3 && t < wh) return memoryStorm(w, s, m3, wh);
  const tq = Math.floor(t * 12) / 12;
  if (t < m1) {
    const k = clamp((t - 45.83) / (m1 - 45.83));
    w.look(V(0.5 - k * 0.3, 1.5 - k * 0.4, 6.4 - k * 1.2), V(0, -0.1, 0), 36, 0.2 - k * 0.1);
    dreamSky(w, t, 'night', 'dream', { moon: [0.2, -0.05, -1], moonSize: 0.07, scroll: V(0, -(t - 45.8) * 2.2, 0), toyCentre: V(0, 0, -24), spread: [36, 26, 12], toyScale: 0.7, sea: false });
    const sway = Math.sin(tq * 1.7);
    oldAt(w, V(0, 0.15 - k * 0.55, 0), V(0.92, -0.1 - k * 0.12, 0.34), V(-0.25 + sway * 0.05, 0.95, -0.1), 2.7,
      Poses.fall(tq), { mood: 1, smile: -0.4 });
    for (const m of w.dog.meshes) m.mesh.material.uniforms.uTintMul.value.setRGB(0.86, 0.8, 1.04);
    // her doodles drift up and away, and only the thread still holds him
    const neck = w.dog.neckWorld(V());
    w.thread(neck, V(-2.6, 3.4, -1.0), t, 0.45 + 0.35 * Math.sin(t * 11) * Math.sin(t * 7), 0.016, 0.06);
    for (let i = 0; i < 14; i++) {
      const age = (t - 45.9) * (0.35 + hash(i) * 0.4) + hash(i * 3) * 0.5;
      const p = V((hash(i * 5) - 0.5) * 3.0 + Math.sin(age * 3 + i) * 0.2, -0.7 + age * 2.4, (hash(i * 7) - 0.5) * 1.2);
      if (age < 1.5) w.doodle(i % 3 ? 'star' : 'heart', p, 0.2 * (1 - age / 1.5), i + t, Math.sin(t * 3 + i));
    }
    for (let i = 0; i < 90; i++) {
      const age = (t * 0.28 * (0.5 + hash(i)) + hash(i * 3)) % 1;
      const p = V((hash(i * 5) - 0.5) * 3.6 + Math.sin(age * 5 + i) * 0.15, -1 + age * 5, (hash(i * 7) - 0.5) * 2.4);
      w.fx.glow.add(p, 0.03 * (1 - age) + 0.006, '#ffc468', (1 - age) * 0.75, i % 5 ? 0 : 1);
    }
    return { paint: 5, inkWidth: 1.3, uBloom: 0.65, uVignette: 0.6, uSat: 0.82, uFade: 1 - smooth(45.83, 46.3, t), uFadeColor: '#05030f', uCA: 0.3, uFlash: smooth(m1 - 0.16, m1, t), uFlashColor: '#fff4dc' };
  }
  if (t < wake) {
    // back at the floating bed: ink closes around the child
    const k = clamp((t - wh) / (wake - wh));
    w.look(V(0, 0, 4), V(0, 0, 0), 30);
    dreamSky(w, t, 'storm', 'storm', { bed: true, moon: [0.4, 0.45, -1], moonSize: 0.09, toys: false, sea: true });
    const b = w.dream.bedGroup;
    b.position.set(0, -0.8, 0); b.rotation.set(0, 0.0, 0); b.scale.setScalar(1.5);
    w.childInBed(b.children[0], true, { hand: V(-0.34, 0.62, 0.62), head: [0.0, 0.1, 0.1] });
    const talk = Math.max(0, Math.sin((t - wh - 0.12) * 11)) * smooth(wh + 0.1, wh + 0.2, t) * (1 - smooth(wh + 0.8, wh + 0.9, t));
    w.child.face({ mood: 1, smile: -0.7, brow: -1, mouth: talk * 0.4, tilt: -0.4 });
    const h = w.child.headWorld(V());
    w.look(h.clone().add(V(0.42 - k * 0.1, 0.3, 1.35 - k * 0.2)), h.clone().add(V(0.06, -0.02, 0)), 28, -0.62, 0.004, t);
    dreamSky(w, t, 'storm', 'storm', { bed: true, moon: [0.4, 0.45, -1], moonSize: 0.09, toys: false, sea: true });
    G.uKeyDir.value.set(-0.78, 0.5, 0.34).normalize(); G.uKeyColor.value.set('#eadcff'); G.uShadeTint.value.set('#6a4c9c');
    creepers(w, t, V(h.x - 0.66, h.y + 0.34, h.z + 0.02), 0.45 + k * 0.55, 13, { len: 0.48, width: 0.085, rim: 0.32, rimColor: '#e050e0', rimAlpha: 0.9 });
    creepers(w, t + 3, V(h.x + 0.52, h.y - 0.27, h.z + 0.1), 0.35 + k * 0.55, 11, { len: 0.46, width: 0.08, rim: 0.32, rimColor: '#e050e0', rimAlpha: 0.9 });
    // a tear that catches the light
    const tear = w.child.world('head', [0.062, 0.862, 0.12], V());
    const run = easeIn((t - wh - 0.5) / 0.7);
    tear.x -= 0.015 * run; tear.y -= 0.045 * run; tear.z += 0.004;
    w.fx.glow.add(tear, 0.012, '#cfe8ff', smooth(wh + 0.35, wh + 0.6, t), 7);
    w.fx.glow.add(tear, 0.04, '#cfe8ff', pulse(t, wh + 0.85, 0.25, 0.3), 1);
    w.titles.line('“보리야…”', smooth(wh + 0.08, wh + 0.28, t) * (1 - smooth(wake - 0.12, wake, t)), { size: 60 });
    return { paint: 4, inkWidth: 1.3, uBloom: 0.65, uVignette: 0.7, uCA: 0.5, uSat: 0.92,
      uFlash: 1 - smooth(wh, wh + 0.22, t), uFlashColor: '#fff4dc', uFade: smooth(wake - 0.1, wake, t), uFadeColor: '#05030f' };
  }
  // eyes open: an old dog's eyes, until her heart reaches him
  const k = easeOut((t - wake) / 0.6);
  const open = easeOut((t - wake - 0.07) / 0.13);
  const touchT = wake + 0.3;
  const wipe = easeOut((t - touchT) / 0.24);
  const c = V(0, 0, 0);
  const fwd = V(0.42, 0, 0.9).normalize();
  w.look(V(0, 0, 5), c, 30);
  dreamSky(w, t, 'night', 'dream', { moon: [0.7, 0.1, -1], toys: false, sea: false });
  const lift = smooth(wake + 0.1, wake + 0.5, t);
  const pose = Poses.stand({ neck: lerp(0.62, 0.12, lift), head: lerp(-0.18, -0.1, lift), earBack: -0.3 });
  spirit(w, c, fwd, UP, 2.6, pose, { open: 1.05, tilt: 0.65, glow: 1, smile: -0.3 });
  w.spirit.armor({ heart: (t - touchT) / 0.12, stars: 0, moon: 0 });
  const chest = w.spirit.world('chest', [0, 0.575, 0.34], V());
  const h = w.spirit.headWorld(V());
  w.look(h.clone().addScaledVector(fwd, lerp(3.1, 2.7, k)).add(V(0.25, -0.35, 0)), h.clone().add(V(0, -0.3, 0)), 33, 0.05, pulse(t, touchT, 0.02, 0.3) * 0.03, t);
  dreamSky(w, t, 'night', 'dream', { moon: [0.7, 0.1, -1], toys: false, sea: false });
  w.spirit.group.visible = wipe > 0;
  if (wipe < 1) {
    oldAt(w, c.clone(), fwd, UP, 2.6, pose, open < 0.1 ? { mood: 1 } : { open: open, tilt: wipe > 0 ? 0.5 : -0.4, tear: 0.5, smile: 0.1 });
    for (const m of w.dog.meshes) {
      const u = m.mesh.material.uniforms;
      u.uTintMul.value.setRGB(lerp(0.55, 1, open), lerp(0.5, 1, open), lerp(0.75, 1, open));
      if (wipe > 0) { u.uWipe.value.set(chest.x, chest.y, chest.z, wipe * 3.6); u.uWipeSide.value = 1; }
    }
    if (wipe > 0) for (const m of w.spirit.meshes) { const u = m.mesh.material.uniforms; u.uWipe.value.set(chest.x, chest.y, chest.z, wipe * 3.6); u.uWipeSide.value = -1; }
  }
  // her heart flies up the thread
  const below = chest.clone().add(V(-2.4, -1.9, 0.6));
  const fly = easeIn((t - wake - 0.06) / (touchT - wake - 0.06));
  w.thread(below, wipe < 1 && w.dog.group.visible ? w.dog.neckWorld(V()) : chest, t, smooth(wake, wake + 0.15, t), 0.02, 0.08);
  if (t < touchT) {
    const p = below.clone().lerp(chest.clone().addScaledVector(fwd, 0.25), fly);
    w.doodle('heart', p, 0.55 + fly * 0.25, Math.sin(t * 9) * 0.2, Math.sin(t * 13) * 0.4);
    w.fx.glow.add(p, 0.9, '#ff7a90', 0.5, 0);
  } else {
    shockwave(w, chest, t - touchT, 4);
    w.confetti(chest, t - touchT, { n: 14, life: 0.6, speed: 5, size: 0.26, seed: 3 });
  }
  w.mane(t, V(0, 1, -0.5), wipe * 0.5, 0.8);
  w.aura(t, wipe * 0.8);
  w.motes(t, h, [4, 3, 2], 70, { size: 0.025, color: '#ffc060', rise: 0.9, alpha: open });
  return { shadow: { center: h, radius: 2 }, paint: 4, inkWidth: 1.7, uBloom: 0.4 + wipe * 0.2, uVignette: 0.55, uCA: 0.4, uFade: 1 - smooth(wake, wake + 0.12, t), uFadeColor: '#05030f',
    uStreak: 0.2 + pulse(t, touchT, 0.05, 0.25), uZoom: smooth(52.34, 52.5, t) * 0.7, uFlash: smooth(52.4, 52.5, t) * 0.8, uFlashColor: '#ffe9b0' };
}

// ------------------------------------------------------------------ the last charge
function cometPath(u, out = V()) {
  const a = u * 5.2 - 2.4;
  const r = 9.5 - u * 3.5;
  return out.set(Math.sin(a) * r, -13 + u * 29, -24 + Math.cos(a) * r);
}
function trails(w, pathFn, head, len, width, t) {
  for (let r = 0; r < 7; r++) {
    const pts = [];
    for (let j = 0; j <= 60; j++) {
      const k = j / 60;
      const p = pathFn(head - k * len);
      const a = r * 0.9 + k * 7 - t * 9;
      const sp = r === 0 ? 0 : width * (0.7 + r * 0.22) * Math.min(1, k * 4);
      p.x += Math.cos(a) * sp; p.y += Math.sin(a) * sp * 0.8;
      pts.push(p);
    }
    const col = ['#fff4c8', '#ffb030', '#ff6a20', '#ffe090', '#ff3a50', '#ffc050', '#ff8a30'][r];
    w.fx.line(pts, (u) => (r === 0 ? width * 1.5 : width * 0.34) * (1 - u) ** 0.8, col, (u) => (r === 0 ? 0.8 : 0.85) * (1 - u) * smooth(0.0, 0.07, u), r === 0 ? 0 : 2);
  }
}

export function charge(w, s) {
  const { t, ev } = s;
  const ig = ev.ignite2 / 24;
  const P = ev.passes.map((f) => f / 24);
  const tq = Math.floor(t * 12) / 12;
  const m = w.monster;
  if (t < P[0]) {
    // ignition
    const k = easeOut((t - ig) / 1.0);
    const c = V(0, 0, 0);
    w.look(V(-3.6 + k * 1.2, -2.2, 8.5 - k * 1.5), V(0, 0.35, 0), 40, -0.14, 0.01 + pulse(t, ig + 0.1, 0.05, 0.7) * 0.05, t);
    dreamSky(w, t, 'night', 'dream', { mood2: 'storm', k: 0.3, moon: [0.2, 0.5, -1], toyCentre: V(0, 0, -14), scroll: V(0, t * 5, 0), spread: [40, 28, 22], seaY: 2 });
    const spring = easeOut((tq - ig - 0.22) / 0.22);
    const coil = Poses.leap(0, { pitch: 0.12, spine: 0.34, hips: -0.4, neck: 0.5, head: -0.3, fl: [0.02, 0.22, -0.02], fr: [0.02, 0.2, -0.04], hl: [0.04, 0.16, 0.14], hr: [0.04, 0.14, 0.12], tail: -0.9, jaw: 0.1 });
    spirit(w, c.clone().add(V(0, -0.45 * (1 - spring) + (t - ig) * 0.5, 0)), V(0.82, 0.4 + k * 0.1, 0.4), V(-0.36, 0.92, -0.1), 3.0, mix(coil, Poses.leap(1), spring), { open: 1, tilt: 0.7, glow: 1 - smooth(53.2, 53.5, t) });
    stretch(w, -0.16 * (1 - spring) * smooth(ig - 0.08, ig + 0.05, t) + 0.22 * pulse(t, ig + 0.36, 0.1, 0.4));
    w.spirit.armor({ heart: 1, stars: (t - ig - 0.08) / 0.12, moon: (t - ig - 0.3) / 0.12 });
    w.wings(t, easeOut((t - ig - 0.26) / 0.35), 1.15);
    w.confetti(c, t - ig - 0.1, { n: 36, life: 0.9, speed: 14, size: 0.75, seed: 71 });
    w.thread(w.spirit.world('chest', [0.19, 0.59, 0.17], V()), V(-5, -6, 1), t, 0.9, 0.05, 0.06);
    const f = w.spirit.rig.dir('root', [0, 0, 1], V()).applyQuaternion(w.spirit.group.quaternion);
    w.mane(t, f.clone().negate(), 0.45, 1.4);
    w.aura(t, 0.8, '#ffb030', 0.024);
    w.streamScarf(t, f.clone().negate().add(V(0.1, -0.35, 0)), 1.5 + 3 * k, { amp: 0.13, speed: 14 });
    for (let j = 0; j < 3; j++) {
      const age = t - ig - j * 0.2;
      if (age > 0 && age < 0.8) w.fx.glow.add(c, 14 * easeOut(age / 0.8), '#ffd890', (1 - age / 0.8) * 0.6, 5, 0, j);
    }
    w.burst(c, t - ig, { n: 140, life: 1.2, speed: 18, size: 0.3, streak: true, gravity: 0 });
    // pillar of light
    const pts = Array.from({ length: 24 }, (_, i) => V(0, -14 + i * 1.3, -0.8));
    w.fx.line(pts, () => 1.6 * smooth(ig, ig + 0.2, t) * (1 - smooth(ig + 0.3, ig + 0.9, t)) + 0.01, '#ffb848', () => 0.32, 0);
    w.motes(t, c, [16, 12, 10], 200, { size: 0.06, color: '#ffd070', rise: 5 });
    return { shadow: { center: c, radius: 4 }, paint: 4, inkWidth: 1.7, uBloom: 0.45, uRays: 0.08, rayPos: w.screen(c), center: w.screen(c), uZoom: pulse(t, ig + 0.1, 0.1, 0.5) * 0.8,
      uFlash: 1 - smooth(ig, ig + 0.25, t), uFlashColor: '#ffe9b0', uLines: 0.3, uLinesColor: '#ffe8b8', uStreak: 0.5, uCA: 0.5 };
  }
  if (t < P[1]) {
    // a comet corkscrewing up the nightmare
    const k = (t - P[0]) / (P[1] - P[0]);
    const u = 0.12 + k * 0.8;
    const cp = cometPath(u);
    w.look(cp.clone().add(V(4 - k * 7, -3, 13.5)), cp.clone().lerp(V(0, cp.y + 2, -24), 0.35), 54, 0.2 - k * 0.3, 0.015, t);
    dreamSky(w, t, 'storm', 'storm', { moon: [-0.3, 0.45, -1], toyCentre: V(0, 4, -30), spread: [54, 38, 20] });
    m.group.visible = true;
    m.update(t, { base: V(-2, -36, -26), head: V(0, 17, -27), face: V(2, 2, 6), headR: 5.4, back: 2, mouth: 0.7,
      arms: Array.from({ length: 11 }, (_, i) => ({ from: V((i % 2 ? 1 : -1) * 3, -12 + i * 2.6, -26), tip: V((i % 2 ? 1 : -1) * (10 + (i % 3) * 3), -12 + i * 3 + Math.sin(t * 4 + i) * 2, -18 - (i % 4) * 4), r: 0.9, wig: 1 })) });
    const c = cometPath(u);
    const f = cometPath(u + 0.01).sub(cometPath(u - 0.01)).normalize();
    spirit(w, c, f, UP, 2.5, Poses.leap(1), { open: 1, tilt: 0.7, glow: 0.8 });
    stretch(w, 0.22);
    w.wings(t, 1, 1.1);
    trails(w, (v) => cometPath(v), u, 0.5, 0.62, t);
    for (let i = 0; i < 26; i++) {
      const v = u - 0.02 - hash(i * 1.7) * 0.42;
      const age = (u - v) / 0.46;
      w.doodle(i % 3 ? 'star' : 'heart', cometPath(v).add(V((hash(i * 3) - 0.5) * 2.6, (hash(i * 5) - 0.5) * 2.6, 0.6)), (0.35 + hash(i * 7) * 0.45) * (1 - age), i + t * 4, Math.sin(t * 6 + i));
    }
    w.aura(t, 1.5, '#ffb030', 0.03);
    w.streamScarf(t, f.clone().negate().add(V(0, 0.15, 0)), 3.5, { amp: 0.1, speed: 18 });
    w.fx.glow.add(c, 3.6, '#ffb040', 0.28, 0);
    for (let i = 0; i < 7; i++) {
      const uu = 0.2 + i * 0.095;
      const age = (u - uu) / 0.8 * (P[1] - P[0]);
      const p = cometPath(uu);
      w.burst(p, age, { n: 36, life: 0.6, speed: 12, size: 0.85, ink: true, seed: i * 41 });
      w.burst(p, age, { n: 36, life: 0.55, speed: 15, size: 0.55, streak: true, color: '#fff0b0', seed: i * 43, gravity: 0 });
      if (age > 0 && age < 0.4) w.slashArc(p, 4, 2.4 - i, -0.8 - i, age);
    }
    return { paint: 4.5, inkWidth: 1.4, uBloom: 0.75, uCA: 0.6, uVignette: 0.35, uFlash: pulse(t, P[0], 0.02, 0.15) * 0.7, uStreak: 0.5 };
  }
  if (t < P[2]) {
    // straight at us, tearing through the arms
    const k = (t - P[1]) / (P[2] - P[1]);
    const c = V(lerp(-3.4, 1.0, k), lerp(-0.5, 0.2, k), lerp(0.4, 4.2, easeIn(k) * 0.4 + k * 0.6));
    w.look(V(0, 0.2, 10), V(0, 0.3, -10), 44, -0.2 + k * 0.4, 0.02 + k * 0.03, t);
    dreamSky(w, t, 'storm', 'storm', { moon: [0.25, 0.3, -1], moonSize: 0.18, toyCentre: V(0, 0, -30), spread: [50, 30, 24], scroll: V(0, 0, -t * 30) });
    const g = 0.5 + 0.5 * Math.sin(tq * 19);        // bounding: gather, then fully out
    const reach = Poses.leap(1, { hl: [0.02, 0.09, -0.37], hr: [0.02, 0.04, -0.31], hock: 0.85, pitch: -0.14 });
    spirit(w, c, V(0.9, 0.12, 0.42), V(0, 1, 0), 2.9, mix(Poses.leap(0.15), reach, g), { open: 1.05, tilt: 0.75, glow: 0.7 });
    stretch(w, -0.04 + 0.24 * g);
    trails(w, (v) => V(lerp(-3.4, 1.0, v) - 1.8, lerp(-0.5, 0.2, v) - 0.4, lerp(0.4, 4.2, v) - 1.8), k, 1.1, 0.28, t);
    w.mane(t, V(0, 0.2, -1), 0.6, 1.3);
    w.aura(t, 1.1, '#ffb030', 0.025);
    w.streamScarf(t, V(-1, 0.3, -0.7), 4.0, { amp: 0.14, speed: 17 });
    m.group.visible = false;
    for (let i = 0; i < 6; i++) {
      const z = 0.5 + i * 0.74;
      const kk = (z - 0.4) / 3.8;
      const age = (k - kk) * (P[2] - P[1]);
      const side = i % 2 ? 1 : -1;
      const base = V(lerp(-3.4, 1.0, kk) - 0.6, lerp(-0.5, 0.2, kk), z - 1.4);
      const gap = Math.max(0, age + 0.34);   // they part just before he gets there
      const tipDir = V(side, 0.5 - (i % 3) * 0.5, 0).normalize();
      const pts = (sgn) => Array.from({ length: 20 }, (_, j) => {
        const v = j / 19;
        return base.clone().addScaledVector(tipDir, sgn * (2.3 + gap * 15 + v * 13)).add(V(Math.sin(v * 7 + i) * v * 1.2, Math.cos(v * 6 + i * 2) * v * 1.2 - gap * gap * 12, 0));
      });
      for (const sg of [1, -1]) {
        const p = pts(sg);
        w.fx.darkR.add(w.cam, p, (u) => 0.42 * (1 - u * 0.6), '#140626', () => 0.97, 1);
        w.fx.line(p.map((q) => q.clone().add(V(0, 0.3, 0.1))), (u) => 0.08 * (1 - u), '#e040c0', () => 0.85, 0);
      }
      w.burst(base.clone().add(V(side * 1.6, 0.2, -1.6)), age + 0.2, { n: 22, life: 0.4, speed: 11, size: 0.26, streak: true, color: '#fff0b0', seed: i * 29, gravity: 0 });
      w.burst(base.clone().add(V(side * 1.2, 0, -1.2)), age + 0.2, { n: 14, life: 0.5, speed: 8, size: 0.45, ink: true, seed: i * 31 });
    }
    return { paint: 4.5, inkWidth: 1.5, uBloom: 0.75, uZoom: 0.55, center: w.screen(c), uLines: 0.45, uLinesColor: '#fff0cc', uCA: 0.9, uStreak: 0.6, uFlash: pulse(t, P[1], 0.02, 0.15) * 0.6 };
  }
  // from behind, into the maw
  const k = (t - P[2]) / (1340 / 24 - P[2]);
  const c = V(0, lerp(-1.2, 0.9, k), lerp(1, -13.5, easeIn(k) * 0.6 + k * 0.4));
  w.look(V(7.6 - k * 1.6, 1.2, c.z + 6.4), V(0, c.y + 0.3, c.z - 4.5), 52, 0.2 - k * 0.15, 0.02 + k * 0.02, t);
  dreamSky(w, t, 'storm', 'storm', { moon: [0.5, 0.55, -1], toyCentre: V(0, 0, -30), spread: [50, 30, 20] });
  m.group.visible = true;
  m.update(t, { base: V(0, -36, -40), head: V(0, 1.2, -23), face: V(0, 0, 10), headR: 6.2, back: 8, mouth: 0.9 + k * 0.5,
    arms: Array.from({ length: 11 }, (_, i) => ({ from: V((i % 2 ? 1 : -1) * 5, -6 + i, -28), tip: V((i % 2 ? 1 : -1) * (8 + (i % 3) * 3) + Math.sin(t * 6 + i) * 2, -8 + i * 1.8, -8), r: 1.0, wig: 1.2 })) });
  spirit(w, c, V(0, 0.15, -1), UP, 2.7, Poses.leap(1), { open: 1, tilt: 0.7 });
  stretch(w, 0.1 + 0.2 * k);
  w.wings(t, 1, 1.0);
  trails(w, (v) => V(0, lerp(-1.2, 0.9, v) - 0.5, lerp(1, -13.5, v) + 1.7), k, 0.8, 0.34, t);
  w.mane(t, V(0, 0.2, 1), 0.6, 1.6);
  w.aura(t, 1.1, '#ffb030', 0.024);
  w.streamScarf(t, V(-0.5, 0.35, 1), 3.2, { amp: 0.14, speed: 17 });
  return { paint: 4.5, inkWidth: 1.5, uBloom: 0.8, uZoom: 0.4 + k * 0.6, center: w.screen(V(0, 1, -17)), uLines: 0.5, uLinesColor: '#fff0cc', uCA: 0.9, uStreak: 0.7,
    uFlash: smooth(55.75, 55.83, t), uFlashColor: '#fff6dc' };
}

// ------------------------------------------------------------------ impact
export function impact(w, s) {
  const { t, ev } = s;
  const hitT = ev.impact / 24, boom = ev.explode / 24;
  const m = w.monster;
  const head = V(0, 1.4, -18);
  const centre = V(0, 0.8, -12);
  const marms = (spread) => Array.from({ length: 11 }, (_, i) => ({ from: V((i % 2 ? 1 : -1) * 4, -8 + i * 1.5, -22), tip: V((i % 2 ? 1 : -1) * (9 + (i % 3) * 4) * spread, -10 + i * 2.5 * spread, -14), r: 1.0, wig: 1.4 }));
  if (t < boom) {
    // frozen moment: the keeper against the whole dark
    const alt = Math.floor((t - 55.83) * 24 / 3) % 4;
    const k = (t - 55.83) / (boom - 55.83);
    w.look(V(19 - k * 2.5, 0.2, -10.5), V(0, 1.2, -12.6), 40, [0.14, -0.1, 0.07, -0.16][alt], 0.012, t);
    // a dawn-bright backdrop so both fighters read as ink silhouettes
    dreamSky(w, t, 'dawn', 'storm', { moon: [0.9, 0.5, 0.3], toys: false, sea: false });
    m.group.visible = true;
    m.update(hitT, { base: V(0, -36, -36), head, face: V(0, 0.5, 10), headR: 6.0, back: 8, mouth: 1.4, arms: marms(1) });
    const c = V(1.5, 0.8, -7.6 - k * 0.9);
    spirit(w, c, V(0, 0.05, -1), UP, 3.2, Poses.slash(0.55), { open: 1, tilt: 0.7 });
    w.streamScarf(hitT, V(0.15, 0.2, 1), 5, { amp: 0.12 });
    for (const q of w.spirit.meshes) { const u = q.mesh.material.uniforms; u.uTintMul.value.setRGB(0.03, 0.02, 0.05); u.uGlowAmt.value = 0; u.uRimMix.value = 0; u.uShadeMix.value = 0; }
    w.spirit.redMat.uniforms.uGlowAmt.value = 0;
    for (const k2 of ['heart', 'stars', 'moon']) for (const sm of w.spirit.armorGroups[k2]) sm.mesh.material.uniforms.uTintMul.value.setRGB(0.9, 0.8, 0.9);
    w.scarf.mat.uniforms.uTintMul.value.setRGB(0.03, 0.02, 0.05); w.scarf.mat.uniforms.uShadeMix.value = 0;
    // the eye stays burning
    const eye = w.spirit.world('head', w.spirit.HD(0.09, 0.03, 0.1), V());
    w.fx.glow.add(eye.add(V(0.3, 0, 0)), 0.42, '#ffffff', 1, 1);
    const p = V(1.2, 1.0, -10.6);
    w.fx.glow.add(p, 1.4 + k * 1.2, '#fff4d0', 0.9, 1);
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * 6.28 + alt * 0.4;
      w.bolt(p, p.clone().add(V(hash(i) * 3 - 1.5, Math.sin(a) * 7, Math.cos(a) * 7)), alt * 7 + i, 0.09, '#fff0c0', 1, 0.12);
    }
    const looks = [['#0a0210', '#fff8e8'], ['#fff8e8', '#10021a'], ['#2a0220', '#ffcf50'], ['#12020e', '#ff4a7a']];
    return { paint: 3, inkWidth: 1.8, uImpact: t < boom - 0.08 ? 1 : 0, uImpactA: looks[alt][0], uImpactB: looks[alt][1], uImpactT: 0.42, center: w.screen(p), uZoom: 0.5,
      uFlash: smooth(boom - 0.12, boom, t) + (1 - smooth(55.83, 55.9, t)) };
  }
  // the nightmare comes apart into light
  const age = t - boom;
  const k = easeOut(age / 2.6);
  const dawn = smooth(boom + 0.6, boom + 2.6, t);
  w.look(V(2.5 - k * 2, -1 + k * 1.5, 8 + k * 7), V(0, 1.2, -14), 48, -0.1 * (1 - k), 0.04 * (1 - smooth(boom, boom + 1.4, t)), t);
  dreamSky(w, t, 'storm', 'storm', { mood2: 'dawn', k: dawn, moon: [0.04, 0.08, -1], moonSize: 0.06, toyCentre: V(0, 2, -34), spread: [60, 36, 24] });
  setLight('storm', 'dawn', dawn);
  m.group.visible = age < 2.4;
  m.update(t, { base: V(0, -36, -36), head: head.clone().add(V(0, age * 0.8, -age * 1.2)), face: V(0, 6, 10), headR: 6.0, back: 8, mouth: 1.4, arms: marms(1 + age * 0.35) });
  m.setDissolve(clamp(age / 2.2) * 1.02, (1 - smooth(0, 0.7, age)) * 0.8);
  // cracks of light
  for (let i = 0; i < 22; i++) {
    const d = V(hash(i) - 0.5, hash(i * 3) - 0.5, (hash(i * 5) - 0.3) * 0.8).normalize();
    const len = 6 + hash(i * 7) * 30 * easeOut(age / 0.5);
    const pts = Array.from({ length: 12 }, (_, j) => head.clone().addScaledVector(d, (j / 11) * len));
    w.fx.line(pts, (u) => (0.15 + u * (0.7 + hash(i * 9))) * (1 - smooth(0.9, 2.0, age)), i % 3 ? '#ffd880' : '#fff6dc', (u) => (1 - u) * 0.42, 0);
  }
  for (let j = 0; j < 4; j++) {
    const a2 = age - j * 0.3;
    if (a2 > 0 && a2 < 1.4) w.fx.glow.add(head, 55 * easeOut(a2 / 1.4), j % 2 ? '#8fe8ff' : '#ffe4a8', (1 - a2 / 1.4) * 0.8, 5, 0, j);
  }
  w.fx.glow.add(head, 9 + 16 * easeOut(age / 0.6), '#ffd890', 0.55 * (1 - smooth(0.3, 1.7, age)), 0);
  // petals of light
  for (let i = 0; i < 2600; i++) {
    const th = hash(i) * 6.28, ph = Math.acos(2 * hash(i * 3) - 1);
    const d = V(Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.cos(ph));
    const r0 = hash(i * 5) * 6;
    const sp = 5 + hash(i * 7) * 22;
    const dist = r0 + sp * (1 - Math.exp(-age * 1.9)) / 1.9;
    const p = head.clone().addScaledVector(d, dist);
    p.y += -age * age * 0.35 + Math.sin(age * 3 + i) * 0.2 * age;
    p.x += age * 0.8;
    const col = ['#ffd070', '#fff2c8', '#ff9aa8', '#ffc0e0', '#ffe8a0'][i % 5];
    w.fx.glow.add(p, 0.1 + hash(i * 11) * 0.17, col, (1 - smooth(1.8, 3.2, age)) * (0.55 + 0.45 * Math.sin(age * 9 + i)), i % 3 ? 3 : 1, age * (2 + hash(i) * 5) + i, i);
  }
  for (let i = 0; i < 70; i++) {
    const th = hash(i * 1.9) * 6.28, ph = Math.acos(2 * hash(i * 3.3) - 1);
    const d = V(Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.abs(Math.cos(ph)) * 0.8);
    const dist = 2 + (7 + hash(i * 5.7) * 16) * (1 - Math.exp(-age * 1.6)) / 1.6;
    const p = head.clone().addScaledVector(d, dist);
    p.y -= age * age * 0.3;
    w.doodle(i % 3 ? 'star' : 'heart', p, (0.7 + hash(i * 7.9)) * (1 - smooth(1.7, 3.0, age)), th + age * 2, Math.sin(age * 4 + i));
  }
  // Bori lopes out of the heart of it, slow and easy
  const out = easeOut((age - 0.7) / 1.8);
  if (age > 0.7) {
    const ph2 = Math.floor(t * 12) / 12 * 1.1;
    spirit(w, V(-0.6 * out, -0.5 + out * 0.3 + 0.16 * Math.sin(ph2 * 6.28), -12 + out * 17), V(0.86, 0, 0.5), V(0.1, 1, 0), 2.6, mix(Poses.run(ph2, { head: 0.02, neck: 0.1, jaw: 0.14, tail: -0.35 }), Poses.leap(0.55), 0.25), { mood: 2, smile: 1 });
    w.aura(t, 0.6 * out);
    w.wings(t, 0.8 * out, 0.85);
    w.mane(t, V(-0.6, 0.6, -0.4), out * 0.4, 1);
    w.streamScarf(t * 0.6, V(-1, 0.25, -0.3), 3.6, { amp: 0.1, speed: 6 });
  }
  return { paint: 4.5, inkWidth: 1.4, uBloom: 0.5 - 0.15 * dawn, uExposure: 1 - 0.08 * dawn, uRays: 0.18 * (1 - smooth(1.0, 2.4, age)), rayPos: w.screen(head), uFlash: 1 - smooth(boom, boom + 0.7, t), uFlashColor: '#fff6e0',
    wave: age < 0.9 ? new THREE.Vector4(w.screen(head).x, w.screen(head).y, easeOut(age / 0.9) * 1.1, 1.5 * (1 - age / 0.9)) : undefined, uCA: 0.5 * (1 - dawn), uZoom: 0.6 * (1 - smooth(boom, boom + 0.8, t)), center: w.screen(head) };
}
