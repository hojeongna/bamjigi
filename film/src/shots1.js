// Act 1 — the bedroom: the old dog keeps watch, and something comes to the window.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, easeIO, easeOut, easeIn, pulse, noise1, setLight, Poses, G, hash } from './world.js';
import { mix, followThrough, OLD_STRIDE } from './dog.js';

export const DOG_BED = { pos: V(-0.43, 0, -1.04), yaw: Math.atan2(-1, -0.02), scale: 0.8 };

export function roomBase(w, s, light = 'night') {
  setLight(light);
  w.room.group.visible = true;
}

export function placeDog(w, pos, yaw, scale = DOG_BED.scale) {
  const d = w.dog;
  d.group.visible = true;
  d.group.position.copy(pos); d.group.rotation.set(0, yaw, 0); d.group.scale.setScalar(scale);
}

const ROOM_SHADOW = { center: V(-0.5, 0.3, -1.1), radius: 2.1 };

// ---- the old dog's evening: a slow limping walk to his place, then down in two stages
const WALK = { from: 0.7, to: 3.3, cycles: 2.5 };
const walkU = (t) => { const u = clamp((t - WALK.from) / (WALK.to - WALK.from)); return u * 0.55 + 0.45 * u * u * (3 - 2 * u); };
function eveningPose(t) {
  const u = walkU(t), ph = u * WALK.cycles;
  const stand = Poses.oldStand({ neck: 0.52, head: -0.3 });
  if (t < WALK.to) return mix(stand, Poses.oldWalk(ph), smooth(WALK.from, WALK.from + 0.3, t));
  const arrive = mix(Poses.oldWalk(WALK.cycles), stand, easeOut((t - WALK.to) / 0.3));
  const dip = mix(arrive, Poses.oldStand({ neck: 0.82, head: -0.2, y: -0.02 }), smooth(3.4, 3.72, t) * (1 - smooth(3.75, 4.1, t)));   // looks down first
  if (t < 3.75) return dip;
  if (t < 4.5) return mix(dip, Poses.oldBow(), easeIO((t - 3.75) / 0.75));
  const down = Poses.lie(0.5);
  if (t < 4.88) {
    const k = easeIn((t - 4.5) / 0.38);
    return mix(Poses.oldBow(), down, k);                                  // the hips simply drop
  }
  const settle = Math.sin(clamp((t - 4.88) / 0.45) * Math.PI);
  const rest = mix(down, Poses.lie(0), easeIO((t - 5.1) / 0.65));
  return { ...rest, y: rest.y - 0.022 * settle, neck: rest.neck + 0.16 * settle, spine: rest.spine + 0.07 * settle };
}
function eveningDog(w, tq) {
  const d = DOG_BED.yaw, dist = WALK.cycles * OLD_STRIDE * DOG_BED.scale * (1 - walkU(tq));
  placeDog(w, DOG_BED.pos.clone().add(V(-Math.sin(d) * dist, 0, -Math.cos(d) * dist)), d);
}

export function drawing(w, s) {
  const { t } = s;
  roomBase(w, s);
  w.room.update(t, 0);
  const tq = Math.floor(t * 12) / 12;
  eveningDog(w, tq);
  w.dog.pose(followThrough(eveningPose, tq));
  const blink = pulse(tq, 2.4, 0.2, 0.25);
  w.dog.face({ open: 0.78 - blink * 0.75, smile: 0.1, mood: tq > 5.2 ? 1 : 0 });
  w.childInBed(w.room.bed, true);
  w.child.face({ mood: 1, smile: 0.5, blush: 0.5 });
  const k = easeIO((t - 0.75) / 3.4);
  const p = V(-0.86, 1.34, -1.33).lerp(V(-0.12, 1.42, 1.34), k);
  p.x += Math.sin(k * Math.PI) * 0.1;
  p.z += Math.sin(k * Math.PI) * 0.75;                       // swing wide so the walking dog never fills the lens
  p.y += Math.sin(k * Math.PI) * 0.12;
  const tg = V(-0.86, 1.36, -2.19).lerp(V(-0.42, 0.28, -1.16), easeIO((t - 0.65) / 2.4));
  w.look(p, tg, lerp(30, 34, k) - smooth(0, 1.2, t) * 0.8);
  w.motes(t, V(0.2, 1.3, -1.5), [1.6, 1.8, 1.2], 90, { size: 0.007, color: '#b8ccff', alpha: 0.7, rise: 0.03 });
  w.fx.glow.add(w.room.lampPos.clone().add(V(-0.12, -0.1, -0.2)), 0.5, '#ff9a40', 0.28, 0);
  w.titles.line('내가 태어난 날부터,', smooth(1.5, 2.1, t) * (1 - smooth(4.3, 4.8, t)));
  return { shadow: ROOM_SHADOW, paint: lerp(1.6, 4.5, k), uFade: 1 - smooth(0.0, 0.9, t), uBloom: 0.5, uVignette: 0.42, inkWidth: 1.15 };
}

export function nuzzle(w, s) {
  const { t, lt, ev } = s;
  roomBase(w, s);
  w.room.update(t, 0);
  const tq = Math.floor(t * 12) / 12;
  const lick = ev.lick / 24;
  const nzAt = (x) => smooth(lick - 0.5, lick, x) * (1 - smooth(8.7, 9.2, x));
  const poseAt = (x) => {
    const up = easeIO((x - 5.95) / 1.35) - 0.45 * easeIO((x - 8.9) / 0.9);   // slow: it is an effort to lift the head
    const breath = Math.sin(x * 2.2) * (1 - up);
    const nz = nzAt(x);
    const pose = x < 5.8 ? eveningPose(x) : Poses.lie(up, breath);
    pose.head += -0.16 * nz + 0.06 * Math.sin((x - lick) * 6) * nz + 0.025 * Math.sin(x * 21) * smooth(6.1, 6.5, x) * (1 - smooth(6.9, 7.3, x));
    pose.neckY = 0.05 * Math.sin((x - lick) * 3.2) * nz;
    pose.headZ += 0.2 * nz;
    pose.wag += 0.35 * Math.sin(x * 6.5) * nz;           // a slow, heavy tail
    return pose;
  };
  eveningDog(w, tq);
  w.dog.pose(followThrough(poseAt, tq));
  const nz = nzAt(tq);
  const slowBlink = pulse(tq, 6.9, 0.25, 0.35);
  w.dog.face(tq < 6.1 ? { mood: 1, smile: 0.3 } : (nz > 0.6 && tq < 8.8 ? { mood: 2, smile: 0.8 } : { smile: 0.35, open: (tq > 9.2 ? 0.45 : 0.8) - slowBlink * 0.75 }));
  const stroke = Math.sin((t - lick) * 5.5) * smooth(lick - 0.1, lick + 0.3, t) * (1 - smooth(9.0, 9.5, t));
  w.childInBed(w.room.bed, true, { hand: V(-0.43 + stroke * 0.022, 0.40 + stroke * 0.012, 0.53) });
  w.child.face({ mood: 1, smile: 0.5 + 0.5 * nz, blush: 0.6 });
  const k = easeIO(lt / 5);
  w.look(V(-1.3, 1.12, 0.78).lerp(V(-1.38, 0.98, 0.42), k), V(-0.66, 0.24, -1.14), 31);
  w.motes(t, V(-0.4, 0.9, -0.9), [1.4, 1.2, 0.8], 40, { size: 0.006, color: '#c0d0ff', alpha: 0.6, rise: 0.03 });
  // a tiny warm spark where nose meets hand
  const age = t - lick;
  if (age > 0 && age < 1.3) w.burst(V(-0.9, 0.46, -1.06), age, { n: 10, life: 1.1, speed: 0.22, size: 0.022, gravity: -0.15, color: '#ffd98a' });
  w.titles.line('보리는 밤마다 내 곁을 지켰다.', smooth(5.7, 6.3, t) * (1 - smooth(9.2, 9.7, t)));
  return { shadow: { center: V(-0.7, 0.3, -1.1), radius: 1.1 }, paint: 4.5, uBloom: 0.45, uVignette: 0.45 };
}

// ink fingers creeping over the wall and floor
export function windowCreepers(w, t, k) {
  const cx = 0.55, cy = 1.56, hw = 0.8, hh = 0.68;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + hash(i * 3.3) * 0.2;
    const c = Math.cos(a), s = Math.sin(a);
    const q = Math.min(hw / Math.max(Math.abs(c), 1e-3), hh / Math.max(Math.abs(s), 1e-3));
    const o = V(cx + c * q, cy + s * q, -2.06);
    const len = (0.35 + hash(i * 7.1) * 0.8) * clamp(k * 1.5 - hash(i * 2.2) * 0.5);
    if (len < 0.05) continue;
    const pts = [];
    for (let j = 0; j <= 22; j++) {
      const u = j / 22;
      const wob = Math.sin(u * 9 + i * 2 - t * 2.2) * 0.07 * u + noise1(i * 5 + u * 6) * 0.12 * u;
      pts.push(V(o.x + c * u * len - s * wob, o.y + s * u * len + c * wob, o.z + hash(i) * 0.012));
    }
    w.fx.darkR.add(w.cam, pts, (u) => 0.06 * (1 - u) ** 0.8 + 0.004, '#0c0418', () => 0.94, 2);
    w.fx.lines.add(w.cam, pts, (u) => 0.012 * (1 - u), '#a02ec0', () => 0.6 * k, 0);
  }
}

export function creepers(w, t, origin, k, n, o = {}) {
  if (k <= 0) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash(i * 3.3) * 0.6;
    const len = (o.len ?? 1.5) * (0.5 + hash(i * 7.1) * 0.8) * clamp(k * 1.5 - hash(i * 2.2) * 0.5);
    if (len < 0.05) continue;
    const pts = [];
    for (let j = 0; j <= 26; j++) {
      const u = j / 26;
      const wob = Math.sin(u * 9 + i * 2 - t * 2.2) * 0.09 * u + noise1(i * 5 + u * 6) * 0.14 * u;
      const r = u * len;
      pts.push(V(origin.x + Math.cos(a) * r * 1.25 - Math.sin(a) * wob, origin.y + Math.sin(a) * r * 0.9 + Math.cos(a) * wob, origin.z + hash(i) * 0.012));
    }
    w.fx.darkR.add(w.cam, pts, (u) => (o.width ?? 0.075) * (1 - u) ** 0.8 + 0.004, '#0c0418', () => 0.94, 2);
    w.fx.lines.add(w.cam, pts, (u) => (o.width ?? 0.075) * (o.rim ?? 0.18) * (1 - u), o.rimColor ?? '#8a2ab0', () => (o.rimAlpha ?? 0.5) * k, 0);
  }
}

function windowNightmare(w, t, k, eyes) {
  const m = w.monster;
  m.group.visible = true;
  const head = V(0.62 + Math.sin(t * 0.8) * 0.05, lerp(0.2, 1.6, easeOut(k)), -4.4);
  m.update(t, { base: V(1.6, -5, -6.5), head, face: V(-0.2, 0.9, 0), headR: 0.78, neckR: 0.42, back: 1.2, mouth: 0.15 + 0.2 * eyes, eyes,
    arms: Array.from({ length: 11 }, (_, i) => {
      if (i > 3) return null;
      const sd = i % 2 ? 1 : -1, hi = i > 1;
      return { from: head.clone().add(V(sd * 0.6, -1.0, -0.4)), tip: V(0.55 + sd * (hi ? 0.62 : 0.8), hi ? 2.05 : 0.95, -2.7 + smooth(0.5, 1, k) * 0.75), r: 0.085, wig: 0.09 };
    }) });
  for (const e of m.eyes) e.visible = eyes > 0.02;
}

export function shadow(w, s) {
  const { t, lt, ev } = s;
  const k = smooth(10.2, 11.9, t);
  setLight('night', 'eclipse', k);
  w.room.group.visible = true;
  w.room.update(t, smooth(10.6, 11.7, t));
  w.room.sky.uniforms.uEclipse.value = smooth(10.05, 11.5, t);
  w.room.sky.uniforms.uMoonDir.value.set(0.16, 0.17, -1).normalize();
  w.room.sky.uniforms.uTop.value.lerp(new THREE.Color('#12041f'), k);
  w.room.sky.uniforms.uMid.value.lerp(new THREE.Color('#2c0a42'), k);
  w.room.sky.uniforms.uHor.value.lerp(new THREE.Color('#6a1650'), k);
  const flick = t < 11.0 ? 1 : (t < 12.0 ? (noise1(t * 23) > -0.1 ? 0.8 : 0.1) : 0.03);
  w.room.lampMat.uniforms.uInt.value = 1.35 * flick;
  G.uLampColor.value.multiplyScalar(flick);
  const tq = Math.floor(t * 12) / 12;
  placeDog(w, DOG_BED.pos, DOG_BED.yaw);
  w.dog.pose(Poses.lie(0.1 * smooth(12.5, 13, tq), Math.sin(tq * 2.4)));
  w.dog.face({ mood: 1, smile: 0.1 });
  const eyes = smooth(ev.eyesOpen / 24, ev.eyesOpen / 24 + 0.25, t);
  if (lt < 2.0) {
    w.childInBed(w.room.bed, true);
    w.child.face({ mood: 1, smile: -0.2, brow: -0.8 });
    const c = easeIO(lt / 2.2);
    w.look(V(-0.45, 0.82, 0.75).lerp(V(-0.18, 0.88, 0.3), c), V(0.38, 1.32, -2.2), 40, -0.025 * k);
    windowNightmare(w, t, smooth(10.7, 12.2, t), eyes);
    windowCreepers(w, t, smooth(10.9, 12.4, t));
    w.motes(t, V(0.4, 1.4, -1.6), [2.2, 1.8, 1.2], 70, { size: 0.01, color: '#c060ff', alpha: 0.7, rise: -0.12 });
    return { shadow: ROOM_SHADOW, paint: 4.5, uBloom: 0.75, uVignette: 0.55, uSat: 1.08, uCA: 0.4 };
  }
  // close on the child: a bad dream
  const head = [0.04, 0, 0.06 + Math.sin(tq * 11) * 0.05];
  w.childInBed(w.room.bed, false, { head });
  w.child.face({ mood: 1, smile: -1, brow: -1.2, mouth: 0.16 + 0.08 * Math.sin(tq * 7), blush: 0.25, tilt: -0.5 });
  const h = w.child.headWorld(V());
  const c = easeIO((lt - 2) / 1.4);
  G.uKeyDir.value.set(-0.8, 0.45, 0.32).normalize(); G.uKeyColor.value.set('#e4d4ff'); G.uShadeTint.value.set('#6a4c9c');
  w.look(h.clone().add(V(0.14, 0.22, 0.86 - c * 0.14)), h.clone().add(V(0.02, -0.01, 0)), 27, -1.12, 0.006, t);
  creepers(w, t, V(h.x - 0.46, h.y + 0.25, h.z - 0.12), smooth(11.9, 13.0, t), 13, { len: 0.34, width: 0.036 });
  w.motes(t, h, [0.8, 0.7, 0.4], 40, { size: 0.006, color: '#c060ff', alpha: 0.9, rise: -0.1 });
  return { shadow: { center: h, radius: 0.7 }, paint: 4, uBloom: 0.7, uVignette: 0.65, uCA: 0.7 };
}

const riseStand = { pos: V(0.1, 0, -0.42), yaw: Math.atan2(0.34, -1) };

// up in stages: head, front legs, a failed heave of the hips, a breath, and at last on four shaking legs
function risingPose(t) {
  const lie = Poses.lie(1), sit = Poses.oldSit(), heave = Poses.oldHeave();
  const slump = mix(sit, lie, 0.3);
  const stand = Poses.oldStand({ neck: 0.56, head: -0.3, hl: [0.045, 0, 0.05], hr: [0.055, 0, 0.02], fl: [0.035, 0, 0.02], fr: [0.035, 0, -0.01] });
  let p;
  if (t < 14.15) p = mix(Poses.lie(0), lie, easeIO((t - 13.5) / 0.62));
  else if (t < 14.6) p = mix(lie, sit, easeIO((t - 14.15) / 0.45));
  else if (t < 14.95) p = mix(sit, heave, easeIO((t - 14.6) / 0.35) * 0.75);
  else if (t < 15.1) p = mix(mix(sit, heave, 0.75), slump, easeIn((t - 14.95) / 0.15));
  else if (t < 15.42) p = mix(slump, Poses.oldSit({ neck: 1.12, head: -0.2, y: -0.235 }), easeIO((t - 15.1) / 0.3));   // head down for the swing
  else if (t < 15.78) p = mix(Poses.oldSit({ neck: 1.12, head: -0.2, y: -0.235 }), heave, easeIO((t - 15.42) / 0.36));
  else p = mix(heave, stand, easeOut((t - 15.78) / 0.42));
  const strain = smooth(14.55, 14.7, t) * (1 - smooth(14.95, 15.02, t)) + smooth(15.45, 15.6, t) * (1 - smooth(16.0, 16.3, t));
  const thud = pulse(t, 15.14, 0.05, 0.22);
  return { ...p, y: p.y + noise1(t * 29) * 0.014 * strain - 0.02 * thud, roll: p.roll + noise1(t * 23) * 0.045 * strain, spine: p.spine + 0.08 * thud, neck: p.neck + 0.12 * thud };
}

export function rise(w, s) {
  const { t, lt, ev } = s;
  setLight('eclipse');
  G.uKeyDir.value.set(0.25, 0.6, 0.55).normalize();
  G.uKeyColor.value.set('#e0b8ff'); G.uShadeTint.value.set('#6a50a0');
  w.room.group.visible = true;
  w.room.update(t, 1);
  const sk = w.room.sky.uniforms;
  sk.uEclipse.value = 1; sk.uMoonDir.value.set(0.16, 0.17, -1).normalize();
  sk.uTop.value.set('#12041f'); sk.uMid.value.set('#2c0a42'); sk.uHor.value.set('#6a1650');
  w.room.lampMat.uniforms.uInt.value = 0.08;
  G.uLampColor.value.set('#000000');
  const tq = Math.floor(t * 12) / 12;
  w.childInBed(w.room.bed, false);
  w.child.face({ mood: 1, smile: -0.8, brow: -1 });
  windowNightmare(w, t, 1, 1);

  const front = t >= 16.2;
  const awake = tq >= ev.dogEyes / 24;
  if (!front) {
    placeDog(w, DOG_BED.pos, DOG_BED.yaw);
    w.dog.pose(followThrough(risingPose, tq));
    const wince = pulse(tq, 15.05, 0.1, 0.25);
    w.dog.face(!awake ? { mood: 1 } : (wince > 0.3 ? { mood: 1, smile: -0.6 } : { open: tq < 14.2 ? 0.85 : 1, tilt: tq > 15.4 ? 0.4 : -0.4, smile: -0.3 }));
  } else {
    // two stiff steps to put himself between her and the window
    const u = easeOut((t - 16.2) / 0.47);
    const dist = 0.7 * OLD_STRIDE * DOG_BED.scale * (1 - u);
    placeDog(w, riseStand.pos.clone().add(V(-Math.sin(riseStand.yaw) * dist, 0, -Math.cos(riseStand.yaw) * dist)), riseStand.yaw);
    w.dog.pose(mix(Poses.oldWalk(Math.floor(u * 8.4) / 12), Poses.growl(tq), easeIO((t - 16.4) / 0.27)));
    w.dog.face({ open: 1, tilt: 0.45, smile: -0.4 });
  }

  if (lt < 0.8) {
    const h = w.dog.headWorld(V());
    const fwd = V(Math.sin(DOG_BED.yaw), 0, Math.cos(DOG_BED.yaw));
    const sideV = V(0, 1, 0).cross(fwd);
    const c = easeOut(lt / 0.8);
    const cp = h.clone().addScaledVector(fwd, 0.55 - c * 0.06).addScaledVector(sideV, 0.66 - c * 0.05).add(V(0, 0.07, 0));
    w.look(cp, h.clone().add(V(0, -0.015, 0)), 27);
    return { shadow: { center: h, radius: 0.6 }, paint: 3.5, uBloom: 0.55, uVignette: 0.6, uCA: 0.35 };
  }
  if (!front) {
    // side on, so every stage of getting up reads
    const c = easeIO((t - 14.13) / 2.0);
    w.look(V(-1.2, 1.02, 0.84 - c * 0.2), V(-0.48, 0.3, -1.04), 31);
    windowCreepers(w, t, 1);
    w.motes(t, V(0, 0.9, -1.2), [2, 1.5, 1.5], 60, { size: 0.008, color: '#c860ff', rise: -0.15 });
    return { shadow: { center: V(-0.45, 0.2, -1.0), radius: 0.9 }, paint: 3.5, uBloom: 0.6, uVignette: 0.55, uCA: 0.3 };
  }
  const h = w.dog.headWorld(V());
  const fwd = V(Math.sin(riseStand.yaw), 0, Math.cos(riseStand.yaw));
  const sideV = V(0, 1, 0).cross(fwd);
  const c = easeOut((t - 16.2) / 0.5);
  w.look(h.clone().addScaledVector(fwd, 0.66 - c * 0.08).addScaledVector(sideV, -0.78).add(V(0, -0.02, 0)), h.clone().add(V(0, -0.1, 0)), 33, -0.05, 0.012, t);
  for (let i = 0; i < 30; i++) {
    const a = (t * 1.4 + hash(i)) % 1;
    w.fx.glow.add(V(-0.5 + hash(i * 2) * 0.9, a * 0.7, -1.0 + hash(i * 3) * 0.7), 0.008, '#ffb050', (1 - a) * 0.8, 0);
  }
  return { shadow: { center: h, radius: 0.8 }, paint: 4, uBloom: 0.65, uVignette: 0.55, uCA: 0.5, uLines: 0.22 * smooth(16.3, 16.6, t), uLinesColor: '#10061c' };
}

export function eye(w, s) {
  const { t, lt, ev } = s;
  setLight('eclipse');
  G.uKeyDir.value.set(0.5, 0.55, -0.15).normalize();
  G.uKeyColor.value.set('#e0b8ff'); G.uShadeTint.value.set('#533a86');
  G.uLampColor.value.set('#000000');
  w.room.group.visible = true;
  w.room.update(t, 1);
  const ig = smooth(ev.ignite / 24, ev.ignite / 24 + 0.2, t);
  placeDog(w, riseStand.pos, riseStand.yaw);
  w.dog.pose(Poses.growl(Math.floor(t * 12) / 12));
  const lift = smooth(ev.ignite / 24 - 0.5, ev.ignite / 24 - 0.1, t);      // the heavy lid is hauled up just before the light
  w.dog.face({ open: lerp(0.8, 1.32, lift), tilt: lerp(0.5, 0.7, lift), glow: ig, smile: -0.4, oneEye: true });
  const u = w.dog.mat.uniforms;
  const i = 0;
  const e = w.dog.world('head', u.uEyeP.value[i].toArray(), V());
  const n = w.dog.rig.dir('head', u.uEyeN.value[i].toArray(), V()).applyQuaternion(w.dog.group.quaternion).normalize();
  const c = easeOut(lt / 1.7);
  const mid = e.clone().add(V(0, 0.004, 0));
  w.look(mid.clone().addScaledVector(n, lerp(0.42, 0.25, c)), mid, 21, 0.06);
  if (ig > 0) {
    w.fx.glow.add(e.clone().addScaledVector(n, 0.012), 0.016 + 0.022 * ig, '#ffa030', ig * 0.3, 0);
    w.fx.glow.add(e.clone().addScaledVector(n, 0.02), 0.04 * ig, '#fff0c0', ig * pulse(t, ev.ignite / 24 + 0.15, 0.15, 0.4), 1);
    w.burst(e.clone().addScaledVector(n, 0.02), t - ev.ignite / 24, { n: 22, life: 0.6, speed: 0.22, size: 0.005, gravity: -0.1, color: '#ffc050' });
  }
  return { shadow: { center: e, radius: 0.4 }, paint: 3, inkWidth: 1.6, uBloom: 0.6 + ig * 0.3, uVignette: 0.6, uCA: 0.4 + ig, uZoom: smooth(18.0, 18.33, t) * 0.8,
    uFlash: smooth(18.1, 18.33, t), uFlashColor: '#fff2c8', uStreak: 0.2 + ig * 0.9 };
}
