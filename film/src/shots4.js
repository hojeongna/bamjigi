// Act 3 — the farewell, the morning, and every night after.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, easeOut, easeIn, easeIO, pulse, setLight, Poses, G, hash } from './world.js';
import { mix } from './dog.js';
import { spirit, dreamSky, stretch } from './shots2.js';
import { placeDog } from './shots1.js';

const UP = V(0, 1, 0);
const fwdOf = (yaw) => V(Math.sin(yaw), 0, Math.cos(yaw));

// where the old dog lies in the morning, in front of the bed so there is room behind him
const REST = { pos: V(-0.34, 0, -0.56), yaw: Math.atan2(-1, 0.22), scale: 0.8 };

// ------------------------------------------------------------------ forehead to forehead
export function farewell(w, s) {
  const { t, ev } = s;
  const touch = ev.touch / 24;
  const tq = Math.floor(t * 12) / 12;
  const bg = w.dream.bedGroup;
  bg.position.set(-0.7, -1.2, 0); bg.rotation.set(0, 0, 0); bg.scale.setScalar(1);
  const bed = bg.children[0];
  bed.userData.setSitting(true);
  bg.updateMatrixWorld(true);
  const bow = easeIO((tq - 59.7) / (touch - 59.7));
  const c = w.child;
  c.group.visible = true;
  c.group.position.copy(bed.localToWorld(V(0.34, 0.39, 0.1)));
  const cyaw = Math.PI / 2 - 0.72;
  c.group.rotation.set(0, cyaw, 0);
  const childPose = (k, lh, rh) => c.pose({
    lleg: [0, 0.03, 0.02], rleg: [0, 0.03, 0.02], head: [lerp(-0.3, 0.22, k), 0, lerp(0.02, 0.07, k)], neck: [lerp(-0.12, 0.08, k), 0, 0], spine: [lerp(-0.04, 0.1, k), 0, 0],
    lh: lh ?? [0.09, 0.6, 0.15], rh: rh ?? [-0.09, 0.6, 0.15], lp: [1, -0.9, -0.1], rp: [-1, -0.9, -0.1],
  });
  childPose(1);
  const forehead = c.world('head', [0, 0.955, 0.135], V());
  childPose(bow);
  const dyaw = -Math.PI / 2 + 0.34;
  const f = fwdOf(dyaw);
  // he stands and brings his head down to hers
  const low = Poses.stand({ neck: 0.62, head: 0.34, earBack: -0.35, earL: -0.12, earR: 0.12, tail: -0.45, wag: 0.12 * Math.sin(t * 2.2) });
  const high = Poses.stand({ neck: 0.08, head: 0.12, tail: -0.2, wag: 0.3 * Math.sin(t * 5) });
  const brow = () => w.spirit.world('head', w.spirit.HD(0, 0.918, 0.488), V());
  spirit(w, V(), f, UP, 2.3, low, { mood: 2 });
  const shift = forehead.clone().addScaledVector(f, -0.065).sub(brow());
  spirit(w, shift, f, UP, 2.3, mix(high, low, bow), bow > 0.8 ? { mood: 2, smile: 0.9 } : { open: 0.95, tilt: -0.35, smile: 0.5 });
  const touched = smooth(touch - 0.15, touch + 0.2, t);
  // her hands come up to cup his muzzle
  const reach = smooth(touch - 1.0, touch - 0.2, tq);
  const side = [-1, 1].map((sx) => c.group.worldToLocal(w.spirit.world('head', w.spirit.MZ(sx * 0.066, 0.806, 0.52), V()))).sort((p, q) => q.x - p.x);
  const hand = (p, sx) => V(sx * 0.09, 0.6, 0.15).lerp(p, reach).toArray();
  childPose(bow, hand(side[0], 1), hand(side[1], -1));
  c.face(bow > 0.82 ? { mood: 1, smile: 0.9, blush: 0.9, tear: 0.8, brow: -0.4 } : { open: 1, smile: 0.35, mouth: 0.1 * (1 - bow), blush: 0.6, tear: 0.4, look: [0, 0.5] });
  const wide = t < 61.35;
  const mid = V().copy(forehead);
  if (wide) {
    const k = clamp((t - 59.17) / 2.2);
    w.look(V(-0.1 + k * 0.25, mid.y - 0.55 + k * 0.2, 6.2 - k * 0.7), mid.clone().add(V(0.65, -0.1, 0)), 38);
  } else {
    const k = easeIO((t - 61.35) / 2.9);
    w.look(mid.clone().add(V(-0.1 + k * 0.1, 0.06, 3.1 - k * 0.7)), mid.clone().add(V(0.18, 0.0, 0)), 31, -0.03 + k * 0.03);
  }
  dreamSky(w, t, 'dawn', 'dawn', { bed: true, moon: [-0.2, 0.2, -1], moonSize: 0.07, toys: wide, toyCentre: V(0, 0, -18), spread: [40, 22, 12], toyScale: 0.7 });
  G.uKeyDir.value.set(-0.25, 0.5, 0.8).normalize();
  w.mane(t * 0.45, V(0.35, 1, -0.2), 0.45, 0.6);
  w.aura(t * 0.5, 0.65, '#ffd070', 0.016);
  w.streamScarf(t * 0.4, V(0.9, 0.35, -0.5), 2.4, { amp: 0.1, speed: 5 });
  w.motes(t, mid, [6, 4, 3], 150, { size: 0.022, color: '#ffe0a0', rise: 0.22, alpha: 0.95 });
  // the thread, and the heart from her drawing rising between them
  w.thread(c.world('l_ha', [0.27, 0.46, 0.01], V()), w.spirit.world('chest', [0.19, 0.59, 0.17], V()), t, 0.75, 0.01, 0.14);
  const rise = easeOut((t - touch - 0.2) / 1.5);
  if (rise > 0) {
    const hp = forehead.clone().add(V(-0.17, 0.2 + rise * 0.34, 0.2));
    w.doodle('heart', hp, 0.08 + 0.2 * rise, Math.sin(t * 1.3) * 0.12, Math.sin(t * 0.9) * 0.3);
    w.fx.glow.add(hp, 0.5 * rise, '#ff9ab0', 0.22 * rise, 0);
    for (let i = 0; i < 9; i++) {
      const age = (t - touch - 0.2) * 0.7 - hash(i * 3) * 0.7;
      if (age > 0 && age < 1) w.doodle('star', hp.clone().add(V(Math.cos(i * 2.4) * (0.12 + age * 0.35), Math.sin(i * 2.4) * (0.1 + age * 0.25) + age * 0.15, -0.05)), 0.07 * Math.sin(Math.PI * age), age * 3 + i);
    }
  }
  // a quiet bloom of light where they meet
  for (let j = 0; j < 2; j++) {
    const age = t - touch - j * 0.45;
    if (age > 0 && age < 1.6) w.fx.glow.add(forehead, 2.2 * easeOut(age / 1.6), '#fff0c0', (1 - age / 1.6) * 0.28, 5, 0, j);
  }
  w.fx.glow.add(forehead.clone().add(V(0, 0, 0.12)), 0.36, '#ffe8b0', touched * 0.22, 0);
  return { shadow: { center: mid, radius: 3 }, paint: 4.5, inkWidth: 1.4, uBloom: 0.3, uVignette: 0.5, uSat: 1.08, uGain: '#fff2e2', uLift: '#120a1c', uExposure: 0.8, threshold: 0.99,
    uRays: wide ? 0.07 : 0.03, rayPos: w.screen(w.cam.position.clone().add(V(-0.2, 0.2, -1).multiplyScalar(30))),
    uFlash: 1 - smooth(59.17, 59.9, t), uFlashColor: '#fff6e4', uFade: smooth(63.75, 64.17, t), uFadeColor: '#fff2dc' };
}

// ------------------------------------------------------------------ morning
function morningRoom(w, t) {
  setLight('morning');
  w.room.group.visible = true;
  w.room.update(t * 0.5, 0.06);
  const sk = w.room.sky.uniforms;
  sk.uTop.value.set('#6f9ede'); sk.uMid.value.set('#b4ccf0'); sk.uHor.value.set('#ffd6a4'); sk.uBot.value.set('#f4c0a4');
  sk.uStars.value = 0; sk.uSun.value = 1; sk.uMoonDir.value.set(0.16, 0.04, -1).normalize(); sk.uMoonSize.value = 0.075; sk.uMoonGlow.value.set('#ffd9a0');
  sk.uClouds.value = 0.4; sk.uCloudLit.value.set('#fff2e0'); sk.uCloudShade.value.set('#d8a4c0');
  w.room.townMat.uniforms.uColor.value.set('#8a6c8c');
  w.room.lampMat.uniforms.uInt.value = 0.25;
}
const dust = (w, t, n = 90) => w.motes(t * 0.5, V(0.1, 0.9, -0.9), [2.4, 1.6, 1.6], n, { size: 0.008, color: '#ffe8b8', alpha: 0.75, rise: 0.05 });
const morningPost = (extra = {}) => ({ paint: 5, inkWidth: 1.2, uBloom: 0.34, uVignette: 0.52, uSat: 1.0, uExposure: 0.87, threshold: 0.95, uGain: '#fff4e2', uLift: '#180e18', ...extra });

function restingBori(w) {
  placeDog(w, REST.pos, REST.yaw, REST.scale);
  w.dog.pose(Poses.sleep(0));         // curled up, not breathing
  w.dog.face({ mood: 1, smile: 0.45 });
}

// the child, sitting up at the edge of the bed and looking down
function childOnEdge(w, o = {}) {
  w.room.bed.userData.setSitting(true);
  const c = w.child;
  c.group.visible = true;
  c.group.position.set(-0.66, 0.4, -1.17);
  c.group.rotation.set(0, o.yaw ?? 0.22, 0);
  c.pose({ t: [0, -0.34, 0], lleg: [-1.45, 1.45, 0.1], rleg: [-1.5, 1.57, 0.1], spine: [o.lean ?? 0.3, 0, 0], chest: [0.1, 0, 0],
    head: o.head ?? [0.3, 0.1, -0.1], lh: [0.17, 0.2, 0.3], rh: o.rh ?? [-0.17, 0.2, 0.3], lp: [1, -0.2, -0.5], rp: o.rh ? [-1, -0.6, 0] : [-1, -0.2, -0.5] });
}

export function morning(w, s) {
  const { t, ev } = s;
  const wake = ev.wakeUp / 24, call = ev.call / 24;
  const tq = Math.floor(t * 12) / 12;
  morningRoom(w, t);
  restingBori(w);
  const bed = w.room.bed;
  if (t < 66.0) {
    w.childInBed(bed, false);
    w.child.face({ mood: 1, smile: 0.6, blush: 0.6 });
    const k = easeIO((t - 64.17) / 1.9);
    w.look(V(1.25 - k * 0.3, 1.5 - k * 0.16, 1.95 - k * 0.35), V(-0.3, 0.68, -1.4), 40);
    dust(w, t, 130);
    return morningPost({ shadow: { center: V(-0.3, 0.3, -1.1), radius: 2 }, uRays: 0.1, rayPos: w.screen(V(0.75, 1.7, -2.3)), uFade: 1 - smooth(64.17, 64.9, t), uFadeColor: '#fff2dc' });
  }
  if (t < 68.0) {
    // sitting up, a big stretch
    bed.userData.setSitting(true);
    const up = easeIO((tq - 66.0) / 0.5);
    const yawn = smooth(66.25, 66.7, tq) * (1 - smooth(67.05, 67.45, tq));
    const seek = smooth(67.4, 67.75, tq);      // then she looks down for him
    const c = w.child;
    c.group.visible = true;
    c.group.position.set(-0.82, 0.4, -1.55);
    c.group.rotation.set(0, 0.4, 0);
    const tilt = lerp(-0.7, 0, up);
    c.pose({ t: [0, -0.34, lerp(-0.1, 0, up)], lleg: [-1.5 - tilt, 0.1, 0.1], rleg: [-1.5 - tilt, 0.1, 0.1], root: [tilt, 0, 0], spine: [-0.12 * yawn + 0.16 * seek, 0, 0],
      head: [-0.25 * yawn + 0.32 * seek, 0.06 * seek, 0.12 * yawn - 0.1 * seek],
      lh: [lerp(0.17, 0.27, yawn), lerp(0.19, 1.16, yawn), lerp(0.28, 0.0, yawn)], rh: [lerp(-0.17, -0.25, yawn), lerp(0.19, 1.12, yawn), lerp(0.28, 0.02, yawn)],
      lp: [1, lerp(-0.6, 0.2, yawn), -0.2], rp: [-1, lerp(-0.6, 0.2, yawn), -0.2] });
    c.face(yawn > 0.5 ? { mood: 1, mouth: 0.9, smile: 0.2 } : (seek > 0.3 ? { open: 1, smile: 0.85, blush: 0.7, look: [0.1, -0.7] } : { mood: 1, smile: 0.4 }));
    const k = clamp((t - 66) / 2);
    w.look(V(-0.15 - k * 0.08, 1.04, 0.42 - k * 0.14), V(-0.82, 0.82, -1.52), 33);
    dust(w, t, 110);
    return morningPost({ shadow: { center: V(-0.7, 0.4, -1.4), radius: 1.2 }, uRays: 0.1, rayPos: w.screen(V(0.75, 1.7, -2.3)) });
  }
  // "Bori, it's morning."
  childOnEdge(w);
  const talk = Math.max(0, Math.sin((t - call) * 13)) * smooth(call, call + 0.1, t) * (1 - smooth(call + 1.25, call + 1.4, t));
  const blink = t > 69.96 && t < 70.08;
  w.child.face(blink ? { mood: 1, smile: 0.9, blush: 0.9, mouth: talk * 0.55 } : { open: 1, smile: 0.9, mouth: talk * 0.55, blush: 0.9, look: [0.1, -0.7] });
  const k = easeIO((t - 68) / 2.85);
  w.look(V(0.28 - k * 0.07, 0.9, 1.14 - k * 0.14), V(-0.52, 0.265, -0.98), 44);
  dust(w, t);
  w.titles.line('“보리야, 아침이야.”', smooth(call, call + 0.3, t) * (1 - smooth(70.4, 70.75, t)), { size: 56 });
  return morningPost({ shadow: { center: V(-0.5, 0.3, -1.0), radius: 1.2 } });
}

// ------------------------------------------------------------------ he does not wake
function hug(w, t, o = {}) {
  w.dog.pose(Poses.sleep(0, { earL: -1.15, earR: 0.12, earBack: -0.2 }));     // her cheek presses his ears flat
  const neck = w.dog.neckWorld(V());
  const crown = w.dog.world('head', w.dog.HD(0.0, 0.93, 0.40), V());
  const c = w.child;
  c.group.visible = true;
  c.group.rotation.set(0, 0.16, 0);
  const up = o.up ?? -0.2, sob = o.sob ?? 0, roll = o.roll ?? 1;
  const pose = (bend, lh, rh) => c.pose({
    lleg: [-0.15, 2.2, 0.08], rleg: [-0.15, 2.2, 0.08], root: [0.3 * bend, 0, 0], spine: [0.48 * bend + 0.06 + sob, 0, -0.06], chest: [0.3 * bend, 0, 0],
    neck: [lerp(-0.2, -0.08, bend), -0.12 * roll, 0.1 * roll], head: [lerp(-0.2, -0.56, bend) + up, o.turn ?? -0.34, 0.6 * roll], lh, rh, lp: [1, 0.4, -0.3], rp: [-1, -0.15, 0.7], rw: [0.5, 0, 0.9],
  });
  // find where to kneel so that her cheek comes to rest on top of his head
  c.group.position.set(0, 0, 0);
  pose(1, [0.1, 0.5, 0.2], [-0.1, 0.5, 0.2]);
  const cheek = c.world('head', [-0.085, 0.87, 0.08], V());
  c.group.position.set(crown.x - cheek.x, clamp(crown.y + 0.105 - cheek.y, -0.34, -0.1), crown.z - cheek.z);
  c.group.updateMatrixWorld(true);
  const local = (p) => c.group.worldToLocal(p).toArray();
  pose(o.bend ?? 1, local(neck.clone().add(V(0.17, 0.0, 0.1))), local(neck.clone().add(V(0.05, -0.085, 0.19))));
  return neck;
}

// drops that run down her cheek and fall onto his head
function tears(w, t, from) {
  for (let i = 0; i < 6; i++) {
    const age = t - from - 0.15 - i * 0.34;
    if (age < 0 || age > 0.62) continue;
    const eye = w.child.world('head', [i % 3 === 2 ? 0.052 : -0.052, 0.866, 0.128], V());
    eye.y -= age * age * 0.33 + age * 0.02; eye.z += 0.015;
    w.fx.glow.add(eye, 0.007, '#8cc2ff', Math.min(1, age * 9) * (1 - clamp((age - 0.45) / 0.17)) * 0.75, 7);
  }
}

export function still(w, s) {
  const { t, ev } = s;
  const realise = ev.realise / 24, hugT = ev.hug / 24;
  const tq = Math.floor(t * 12) / 12;
  morningRoom(w, t);
  restingBori(w);
  if (t < 72.35) {
    // waiting for him to wake: the smile fades, worry, then the lip goes
    const k = smooth(realise - 0.2, realise + 0.5, t);
    const clutch = smooth(realise, realise + 0.55, t);       // a hand goes to her chest
    childOnEdge(w, { head: [0.14 + k * 0.1, 0.1, -0.1 * (1 - k) + 0.07 * clutch], lean: 0.24 + k * 0.08, rh: clutch > 0.01 ? [lerp(-0.17, -0.025, clutch), lerp(0.2, 0.265, clutch), lerp(0.3, 0.17, clutch)] : undefined });
    const cry = smooth(71.85, 72.2, t);
    const tremble = cry * (0.5 + 0.5 * Math.sin(t * 40));
    const blink = t > 71.22 && t < 71.34;
    w.child.face(blink ? { mood: 1, smile: 0.1, brow: -0.5, blush: 0.7 }
      : t > 72.02 ? { mood: 3, smile: -1, brow: -2.4, blush: 1, tear: 1, mouth: 0.42 + tremble * 0.2 }
      : { open: 1 - 0.16 * k, tilt: -0.95 * k, smile: lerp(0.45, -1, k), mouth: k * 0.16 + tremble * 0.18, brow: lerp(-0.15, -2.4, k), blush: 0.7 + 0.2 * cry, tear: smooth(71.55, 72.05, t), look: [0.1, -0.75] });
    const h = w.child.headWorld(V());
    const z = clamp((t - 70.83) / 1.5);
    const tear = w.child.world('head', [0.056, 0.852, 0.135], V());
    w.fx.glow.add(tear, 0.014, '#dcefff', pulse(t, 72.05, 0.12, 0.2) * 0.35, 1);     // one glint as it wells over
    w.look(h.clone().add(V(0.24 - z * 0.04, -0.01, 1.14 - z * 0.2)), h.clone().add(V(0.01, -0.035, 0)), 28);
    G.uKeyDir.value.set(0.35, 0.45, 0.82).normalize();      // soft light on her face
    dust(w, t, 60);
    return morningPost({ shadow: { center: h, radius: 0.9 }, uSat: lerp(0.96, 0.8, k), uGain: '#f6f0ea' });
  }
  if (t < 73.45) {
    const h = w.dog.headWorld(V());
    const f = fwdOf(REST.yaw);
    const z = clamp((t - 72.35) / 1.1);
    w.look(h.clone().addScaledVector(f, 0.42).add(V(0.1, 0.22, 0.72 - z * 0.08)), h.clone().add(V(0.03, -0.01, 0)), 30);
    dust(w, t * 0.35, 40);
    return morningPost({ shadow: { center: h, radius: 0.8 }, uSat: 0.8, uGain: '#f6f0ea' });
  }
  const k = easeIO((t - 73.45) / 2.4);
  const closed = smooth(hugT - 0.1, hugT + 0.4, tq);
  const sob = Math.max(0, Math.sin((t - hugT) * 8.5)) * 0.03 * smooth(hugT + 0.3, hugT + 0.6, t);
  const neck = hug(w, t, { sob, bend: lerp(0.45, 1, closed), roll: closed });
  w.child.face({ mood: 3, smile: -1, brow: -2.3, tear: 1, blush: 1, mouth: 0.3 * closed + sob * 5, tilt: -0.5 });
  tears(w, t, hugT);
  w.look(V(-1.2, 0.72, 0.45).lerp(V(-1.2, 0.98, 0.98), k), neck.clone().add(V(0.04, 0.025, 0.03)), 33);
  dust(w, t, 60);
  return morningPost({ shadow: { center: neck, radius: 1.0 }, uSat: 0.86, uVignette: 0.62 });
}

// ------------------------------------------------------------------ he runs on ahead
const WINDOW = V(0.5, 1.55, -2.25);
// golden light lifting off the old dog and drifting out of the window
function departing(w, t, from, start) {
  for (let i = 0; i < 560; i++) {
    const born = start + hash(i * 1.7) * 1.6;
    const age = (t - born) / (1.4 + hash(i * 3.1) * 0.7);
    if (age < 0 || age > 1) continue;
    const a = V(from.x + (hash(i * 5) - 0.35) * 0.6, 0.1 + hash(i * 7) * 0.22, from.z + (hash(i * 9) - 0.5) * 0.24);
    const m = V((a.x + WINDOW.x) / 2 + Math.sin(i) * 0.35, 1.15 + hash(i * 11) * 0.7, (a.z + WINDOW.z) / 2 + 0.35);
    const e = WINDOW.clone().add(V((hash(i * 13) - 0.5) * 0.8, (hash(i * 15) - 0.5) * 0.7, -0.3));
    const u = easeIO(age);
    const p = a.multiplyScalar((1 - u) * (1 - u)).addScaledVector(m, 2 * u * (1 - u)).addScaledVector(e, u * u);
    p.x += Math.sin(age * 9 + i) * 0.04; p.y += Math.cos(age * 7 + i * 2) * 0.03;
    const al = Math.sin(Math.PI * age);
    w.fx.glow.add(p, 0.009 + hash(i * 17) * 0.018, i % 4 ? '#ffb030' : '#ffe8b0', al * 0.8, i % 6 ? 0 : 1, t + i, i);
  }
}

export function runs(w, s) {
  const { t, ev } = s;
  const turn = ev.turn / 24, bark = ev.bark / 24, go = ev.run / 24;
  const tq = Math.floor(t * 12) / 12;
  if (t < 77.65) {
    morningRoom(w, t);
    restingBori(w);
    const look = easeIO((tq - 76.55) / 0.7);
    const neck = hug(w, t, { bend: 1 - 0.75 * look, roll: 1 - look, up: lerp(-0.2, -0.28, look), turn: -0.34 + 0.8 * look });
    w.child.face(look < 0.4 ? { mood: 3, smile: -0.9, brow: -1.2, tear: 1, mouth: 0.22 } : { open: 0.86, tilt: -0.6, smile: lerp(-0.6, 0.35, smooth(77.15, 77.6, t)), mouth: 0.1, brow: -1.6, tear: 1, blush: 0.9 });
    departing(w, t, V(-0.34, 0, -0.56), ev.motes / 24 - 0.1);
    const k = easeIO((t - 75.83) / 1.8);
    w.look(V(-1.2, 0.98, 0.98).lerp(V(-0.75, 0.74, 1.25), k), neck.clone().add(V(0.04, 0.025, 0.03)).lerp(V(0.02, 0.66, -1.35), k), 33 + k * 6);
    dust(w, t, 50);
    return morningPost({ shadow: { center: neck, radius: 1.2 }, uSat: 0.95 + k * 0.1, uBloom: 0.36 + k * 0.18, threshold: 0.94, uRays: k * 0.12, rayPos: w.screen(WINDOW),
      uFade: smooth(77.4, 77.65, t), uFadeColor: '#fff0cc' });
  }
  // out over the morning clouds
  const sunDir = V(0.0, 0.1, -1).normalize();
  const turned = easeIO((tq - turn + 0.35) / 0.6);
  const gone = Math.max(0, t - go);
  const away = easeIO((tq - go + 0.12) / 0.4);
  const yaw = lerp(lerp(Math.PI - 0.12, Math.PI / 2 - 0.22, turned), Math.PI + 1.08, away);
  const f = fwdOf(yaw);
  const heading = fwdOf(Math.PI + 0.88);
  const dist = gone * gone * 7 + gone * 2.4;
  const barkK = pulse(t, bark, 0.07, 0.2) + pulse(t, bark + 0.36, 0.06, 0.16);
  const hop = [bark, bark + 0.36].reduce((v, h) => v + Math.sin(Math.PI * clamp((t - h + 0.1) / 0.28)), 0);
  const bowK = smooth(78.62, 78.84, tq) * (1 - smooth(79.12, 79.28, tq));
  const crouch = pulse(t, go - 0.1, 0.1, 0.1);
  const pos = V(0.2 - turned * 0.2, -0.1, 0).addScaledVector(heading, dist);
  pos.y += hop * 0.3 + dist * 0.065;
  const toUs = { neckY: -0.55 * turned, headY: -0.7 * turned };
  const greet = Poses.stand({ ...toUs, headZ: 0.14 * turned * (1 - barkK), neck: -0.05 - barkK * 0.22, head: 0.05 - barkK * 0.25, jaw: 0.08 + barkK * 0.5,
    wag: Math.sin(tq * 15) * 0.8 * turned, tail: 0.0, curl: 0.2, fl: [0, hop * 0.13, 0.02 + hop * 0.1], fr: [0, hop * 0.08, hop * 0.06] });
  const playBow = Poses.stand({ ...toUs, y: -0.15, pitch: 0.34, spine: -0.1, neck: -0.18, head: -0.34, jaw: 0.3, wag: Math.sin(t * 21) * 0.95, tail: 0.3, curl: 0.3,
    fl: [0.04, 0, 0.25], fr: [0.04, 0, 0.19], elbowOut: 0.4, elbowUp: 0.15, earL: 0.1 * Math.sin(t * 21 - 1.2) });
  const coil = Poses.stand({ y: -0.13, pitch: -0.08, spine: 0.2, hips: -0.2, neck: 0.4, head: -0.35, tail: -0.5, earBack: -0.4, hock: -0.5 });
  const gallop = Poses.run(tq * 2.3, { head: -0.1, tail: -0.35 + 0.2 * Math.sin(tq * 14), curl: 0.2 });
  const pose = mix(mix(mix(greet, playBow, bowK), coil, crouch), gallop, away);
  spirit(w, pos, f, UP, 2.3, pose, barkK > 0.4 || bowK > 0.4 || away > 0.2 ? { mood: 2, smile: 1 } : (turned > 0.7 ? { open: 1, smile: 0.9, tear: 0.5 } : { mood: 2, smile: 1 }));
  stretch(w, -0.13 * crouch + 0.1 * Math.max(0, hop - 0.5) + 0.16 * pulse(t, go + 0.16, 0.14, 0.35));
  const k = easeIO((t - 77.65) / 2.6);
  w.look(V(0.5 - k * 0.4, 0.55 + gone * 0.1, 7.6 - k * 1.0), V(-gone * 1.7, 0.35 + gone * 0.6, -4), 38);
  dreamSky(w, t, 'dawn', 'dawn', { moon: sunDir.toArray(), moonSize: 0.05, toys: false, seaY: -1 });
  G.uKeyDir.value.set(-0.3, 0.45, 0.8).normalize();
  const back = f.clone().negate();
  w.mane(t * (0.5 + away), back.clone().add(V(0, 0.5 - away * 0.4, 0)), 0.4 + away * 0.45, 0.7 + away * 0.8);
  w.aura(t, 0.55, '#ffb040', 0.016);
  w.streamScarf(t * (0.5 + away * 0.8), V(-0.85, 0.25, 0.3).lerp(V(0.95, -0.05, 0.1), away), 2.4 - away * 0.5, { amp: 0.11, speed: 6 + away * 6 });
  w.wings(t, away, 0.85);
  // bark: a ring of light
  for (const b of [bark, bark + 0.36]) {
    const age = t - b;
    if (age > 0 && age < 0.7) w.fx.glow.add(w.spirit.headWorld(V()), 3.2 * easeOut(age / 0.7), '#fff4cc', (1 - age / 0.7) * 0.38, 5, 0, b);
  }
  // her hearts and stars stay behind him for a moment
  if (gone > 0) {
    for (let i = 0; i < 22; i++) {
      const tb = i * 0.06;
      if (tb > gone) break;
      const d = tb * tb * 7 + tb * 2.4, age = gone - tb;
      const p = V(0, 0.9, 0).addScaledVector(heading, d).add(V((hash(i * 3) - 0.5) * 1.6, d * 0.065 + (hash(i * 5) - 0.5) * 1.3 - age * 0.3, 0));
      w.doodle(i % 3 ? 'star' : 'heart', p, (0.2 + hash(i * 7) * 0.22) * clamp(1 - age / 1.3), i + t * 2, Math.sin(t * 5 + i));
    }
    w.burst(pos.clone().add(V(0, -1, 0)), gone, { n: 40, life: 1.0, speed: 4, size: 0.1, color: '#fff0b0', gravity: 0 });
  }
  w.motes(t, V(0, 0.6, -1), [10, 6, 8], 170, { size: 0.03, color: '#ffe4a0', rise: 0.35, alpha: 0.9 });
  const glint = smooth(81.0, 81.35, t) * (1 - smooth(81.4, 81.67, t));
  w.fx.glow.add(pos.clone().add(V(0, 0.3, 0)), 1 + glint * 7, '#fff6d8', glint, 1);
  return { shadow: { center: pos, radius: 3 }, paint: 4.5, inkWidth: 1.5, uBloom: 0.28, uExposure: 0.8, uSat: 1.14, uContrast: 1.08, uVignette: 0.55, uGain: '#ffeedc', uLift: '#120a1c', threshold: 0.99,
    uRays: 0.07, rayPos: w.screen(w.cam.position.clone().addScaledVector(sunDir, 30)),
    uFlash: 1 - smooth(77.65, 78.2, t), uFlashColor: '#fff0cc', uFade: smooth(81.25, 81.67, t), uFadeColor: '#0a0c28' };
}

// ------------------------------------------------------------------ every night after
// Bori in stars: [x, y, size]; one ear up, one folded, the red scarf flying
const STARS = {
  nose: [5.1, 2.9, 1.2], brow: [3.7, 3.8, 0.8], foldA: [3.5, 4.5, 0.6], fold: [4.0, 5.4, 0.9], tip: [4.7, 4.5, 0.7], earF: [2.8, 4.4, 0.6], up: [2.0, 6.6, 1.2], earB: [1.5, 4.2, 0.8],
  nape: [1.2, 2.9, 1.2], back: [-0.2, 0.7, 0.9], rump: [-1.4, -1.4, 1.0], hip: [-1.2, -2.9, 0.8], hind: [1.0, -3.0, 0.8], belly: [0.7, -1.8, 0.6], leg: [2.0, -1.0, 0.6],
  paw: [2.2, -3.0, 0.9], toe: [3.4, -3.0, 0.8], shin: [3.1, -0.6, 0.6], chest: [3.4, 0.8, 1.0], throat: [3.1, 1.9, 1.3], chin: [4.3, 2.1, 0.7],
  tail1: [-3.0, -2.0, 0.7], tail2: [-4.0, -0.5, 0.8], tail3: [-3.3, 0.9, 1.0], eye: [3.55, 3.1, 1.2],
  s1: [-0.5, 3.0, 0.8], s2: [-2.1, 4.1, 0.7], s3: [-3.9, 3.7, 0.9], s4: [-5.6, 4.7, 0.8],
  // the heart from her drawing, where his armour wore it
  h0: [1.85, 1.1, 0.5], h1: [1.35, 1.55, 0.55], h2: [0.8, 1.0, 0.55], h3: [1.85, -0.25, 0.7], h4: [2.9, 1.0, 0.55], h5: [2.35, 1.55, 0.55],
};
const HEART = [['h0', 'h1'], ['h1', 'h2'], ['h2', 'h3'], ['h3', 'h4'], ['h4', 'h5'], ['h5', 'h0']];
const CHAIN = [['nose', 'brow'], ['brow', 'foldA'], ['foldA', 'fold'], ['fold', 'tip'], ['foldA', 'earF'], ['earF', 'up'], ['up', 'earB'], ['earB', 'nape'], ['nape', 'back'], ['back', 'rump'],
  ['rump', 'tail1'], ['tail1', 'tail2'], ['tail2', 'tail3'], ['rump', 'hip'], ['hip', 'hind'], ['hind', 'belly'], ['belly', 'leg'], ['leg', 'paw'], ['paw', 'toe'], ['toe', 'shin'], ['shin', 'chest'],
  ['chest', 'throat'], ['throat', 'chin'], ['chin', 'nose']];
const SCARF = [['throat', 'nape'], ['nape', 's1'], ['s1', 's2'], ['s2', 's3'], ['s3', 's4']];

function constellation(w, t, start) {
  const at = (n) => V(STARS[n][0] * 1.62 + 0.4, STARS[n][1] * 1.62 + 11.6, -34);
  const when = {};
  const edges = [...CHAIN.map((e) => [...e, '#a8c4ff']), ...SCARF.map((e) => [...e, '#ff5a50']), ...HEART.map((e) => [...e, '#ff7a9c'])];
  edges.forEach(([a, b, col], i) => {
    const t0 = start + 0.1 + i * 0.048;
    when[a] ??= t0; when[b] ??= t0 + 0.1;
    const k = easeOut((t - t0) / 0.28);
    if (k <= 0) return;
    const A = at(a), B = at(b);
    const pts = Array.from({ length: 9 }, (_, j) => A.clone().lerp(B, 0.07 + (j / 8) * 0.86 * k));
    w.fx.line(pts, () => (col === '#ff5a50' ? 0.2 : (col === '#ff7a9c' ? 0.15 : 0.085)), col, () => 0.9, 0);
  });
  when.eye = start + 1.45;
  for (const n in STARS) {
    const t0 = when[n] ?? start;
    const born = easeOut((t - t0 + 0.05) / 0.25);
    const flare = pulse(t, t0 + 0.08, 0.08, 0.35);
    const tw = 0.85 + 0.15 * Math.sin(t * (2 + hash(STARS[n][0]) * 3) + STARS[n][1] * 5);
    const red = n === 'neck' || /^s\d/.test(n);
    const col = red ? '#ff6050' : (/^h\d/.test(n) ? '#ffa8bc' : '#fff4d8');
    const p = at(n), sz = STARS[n][2];
    // faint before it is joined, bright once found
    w.fx.glow.add(p, 0.17 * sz, col, 0.55 + 0.45 * born, 7);
    w.fx.glow.add(p, (0.5 + flare * 0.9) * sz * born * tw, col, born, 1);
    w.fx.glow.add(p, 0.8 * sz * born, red ? '#ff3a30' : '#8aa8ff', born * 0.25, 0);
  }
}

export function stars(w, s) {
  const { t, ev } = s;
  const start = ev.stars / 24, line = ev.line / 24, end = ev.endTitle / 24;
  const tq = Math.floor(t * 12) / 12;
  if (t < start) {
    setLight('night');
    G.uKeyDir.value.set(0.25, 0.6, -0.5).normalize();
    G.uKeyColor.value.set('#c8d4ff');
    w.room.group.visible = true;
    w.room.update(t, 0.12);
    const sk = w.room.sky.uniforms;
    sk.uMoonDir.value.set(-0.02, 0.2, -1).normalize(); sk.uMoonSize.value = 0.035; sk.uClouds.value = 0.2;
    const c = w.child;
    c.group.visible = true;
    c.group.position.set(0.62, 0, -1.68);
    c.group.rotation.set(0, Math.PI - 1.25, 0);
    const up = easeIO((tq - 82.2) / 0.7);
    c.pose({ head: [lerp(0.3, -0.24, up), lerp(-0.05, -0.34, up), 0], neck: [lerp(0.1, -0.08, up), -0.18 * up, 0],
      lh: [0.05, 0.62, 0.14], rh: [-0.05, 0.605, 0.14], lp: [1, -0.9, -0.2], rp: [-1, -0.9, -0.2] });
    c.face(up < 0.5 ? { mood: 1, smile: 0.3 } : { open: 1, smile: 0.8, blush: 0.7 });
    const held = c.group.localToWorld(V(0, 0.565, 0.158));
    w.cloth.visible = true;
    w.cloth.position.copy(held);
    w.cloth.rotation.set(0.0, 0.42, 0.03 * Math.sin(t * 2));
    w.cloth.scale.setScalar(1.45);
    w.cloth.material.uniforms.uSelf.value = 0.42;
    w.fx.glow.add(held.clone().add(V(0, -0.04, 0.06)), 0.3, '#ff8a70', 0.28, 0);
    const k = easeIO((t - 81.67) / 1.5);
    w.look(V(1.2 - k * 0.15, 0.92, 0.55 - k * 0.3), V(0.6, 0.86 + k * 0.1, -1.9), 38);
    w.doodle('heart', held.clone().add(V(0.012, -0.066, 0.07)), 0.05, 0.1);
    w.motes(t, V(0.55, 1.4, -2.6), [1.6, 1.2, 0.6], 30, { size: 0.012, color: '#ffe4a0', rise: 0.12, alpha: 0.8 });
    return { shadow: { center: V(0.6, 0.5, -1.7), radius: 1.2 }, paint: 5, inkWidth: 1.2, uBloom: 0.6, uVignette: 0.6, uExposure: 1.06,
      uFade: 1 - smooth(81.67, 82.25, t), uFadeColor: '#0a0c28', uFlash: smooth(start - 0.16, start, t) * 0.55, uFlashColor: '#8fa8ff' };
  }
  const k = easeIO((t - start) / 4.8);
  w.look(V(0, 0, 3 - k * 3), V(0, 12.0 - k * 0.4, -34), 44 - k * 4, 0.03 - k * 0.05);
  dreamSky(w, t, 'night', 'night', { moon: [-0.66, 0.6, -1], moonSize: 0.035, toys: false, seaY: -12 });
  const dsk = w.dream.sky.uniforms;
  dsk.uAurora.value = 0.28; dsk.uClouds.value = 0.2;
  constellation(w, t, start);
  // a shooting star as the words arrive
  const sh = (t - line - 0.5) / 0.7;
  if (sh > 0 && sh < 1) {
    const head = V(-16 + sh * 15, 19 - sh * 4.5, -34);
    w.fx.line(Array.from({ length: 20 }, (_, j) => head.clone().add(V(-j * 0.28, j * 0.084, 0))), (u) => 0.12 * (1 - u), '#e8f0ff', (u) => (1 - u) * Math.sin(Math.PI * sh), 0);
  }
  w.motes(t, V(0, 5, -20), [34, 20, 10], 120, { size: 0.045, color: '#cfe0ff', rise: 0.2, alpha: 0.65 });
  w.titles.line('보리는 지금도, 내 밤을 지킨다.', smooth(line, line + 0.55, t) * (1 - smooth(end - 0.35, end, t)), { size: 58, y: 975 });
  w.titles.title(clamp((t - end) / 0.7), smooth(end, end + 0.15, t), { size: 120, cy: 0.875 });
  return { paint: 3.5, inkWidth: 1.1, uBloom: 0.7, uVignette: 0.55, uStreak: 0.25, threshold: 0.85,
    uFlash: (1 - smooth(start, start + 0.35, t)) * 0.55, uFlashColor: '#8fa8ff', uFade: smooth(87.45, 87.97, t), uFadeColor: '#000000' };
}
