// Builds every set and character once; shots only pose, place and light them.
import * as THREE from 'three';
import { G } from './common.js';
import { Dog, Poses } from './dog.js';
import { Child } from './child.js';
import { Room } from './room.js';
import { Dream } from './dream.js';
import { Monster } from './monster.js';
import { FX, Scarf, auraShell, hash } from './fx.js';
import { Titles } from './text.js';
import { paintMaterial, celMaterial, flatMaterial } from './materials.js';
import { crayonDrawing, crayonSymbol } from './room.js';
import { skyMaterial } from './sky.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
export const easeIn = (t) => clamp(t) ** 3;
export const easeIO = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
export const pulse = (x, at, up, down) => (x < at - up || x > at + down) ? 0 : (x < at ? (x - (at - up)) / up : 1 - (x - at) / down);
export const noise1 = (x) => { const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };
export const V3L = (a, b, t) => V().copy(a).lerp(b, t);

const LIGHTS = {
  night: { key: [0.45, 0.72, 0.4], kc: '#c3ccff', shade: '#665a9c', rim: '#8ab6ff', ra: 0.9, sky: '#333b7a', gnd: '#1d1636', lamp: '#b8662a', range: 2.8, win: 1, winc: '#5a78d8', moon: [0.22, 0.62, -0.75] },
  eclipse: { key: [0.1, 0.55, -0.7], kc: '#d890ff', shade: '#3e2462', rim: '#ff4aa8', ra: 1.2, sky: '#2a1648', gnd: '#12081f', lamp: '#4a2814', range: 2.2, win: 0.8, winc: '#8a34b0', moon: [0.22, 0.62, -0.75] },
  morning: { key: [0.5, 0.62, 0.38], kc: '#fff1d6', shade: '#c294b4', rim: '#ffe2a8', ra: 0.8, sky: '#a49ac4', gnd: '#8a6670', lamp: '#000000', range: 1, win: 1, winc: '#ffb862', moon: [0.3, 0.5, -0.78] },
  dream: { key: [0.45, 0.62, 0.55], kc: '#eee2ff', shade: '#7260b4', rim: '#5ee4ff', ra: 1.1, sky: '#5a58a8', gnd: '#33205c', lamp: '#000000', range: 1, win: 0, winc: '#000000', moon: [0, 1, 0] },
  storm: { key: [0.4, 0.5, 0.6], kc: '#e8d0ff', shade: '#583680', rim: '#ff4fb4', ra: 1.3, sky: '#443068', gnd: '#1e0c38', lamp: '#000000', range: 1, win: 0, winc: '#000000', moon: [0, 1, 0] },
  dawn: { key: [0.35, 0.45, 0.65], kc: '#fff2dc', shade: '#d092ac', rim: '#ffe8a8', ra: 1.1, sky: '#c4b4e0', gnd: '#c8909c', lamp: '#000000', range: 1, win: 0, winc: '#000000', moon: [0, 1, 0] },
  memory: { key: [0.4, 0.7, 0.5], kc: '#fff4d8', shade: '#cc9488', rim: '#fff0c0', ra: 0.9, sky: '#c8b8b0', gnd: '#a07868', lamp: '#000000', range: 1, win: 0, winc: '#000000', moon: [0, 1, 0] },
};

export function setLight(name, mix2, k = 0) {
  const a = LIGHTS[name], b = mix2 ? LIGHTS[mix2] : a;
  const col = (u, key) => u.value.set(a[key]).lerp(new THREE.Color(b[key]), k);
  G.uKeyDir.value.set(...a.key).lerp(V(...b.key), k).normalize();
  col(G.uKeyColor, 'kc'); col(G.uShadeTint, 'shade'); col(G.uRimColor, 'rim'); col(G.uAmbSky, 'sky'); col(G.uAmbGround, 'gnd');
  col(G.uLampColor, 'lamp'); col(G.uWinColor, 'winc');
  G.uRimAmt.value = lerp(a.ra, b.ra, k);
  G.uLampRange.value = lerp(a.range, b.range, k);
  G.uWinOn.value = lerp(a.win, b.win, k);
  G.uMoonDir.value.set(...a.moon).normalize();
  G.uRimDir.value.set(-0.6, 0.35, -0.7).normalize();
  G.uFogDensity.value = 0;
}

export class World {
  constructor(W, H) {
    this.scene = new THREE.Scene();
    this.fx = new FX();
    this.cam = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 1500);
    this.titles = new Titles(W, H);

    this.room = new Room();
    this.dream = new Dream();
    this.monster = new Monster();
    this.dog = new Dog('old');
    this.spirit = new Dog('spirit');
    this.puppy = new Dog('puppy');
    this.child = new Child();
    this.scarf = new Scarf(90);
    const sm = this.spirit.mat.uniforms;
    for (const m of this.spirit.meshes) {
      if (m.mesh.userData.armor) continue;
      const u = m.mesh.material.uniforms;
      u.uShadeMix.value = 0.82; u.uRimMix.value = 0.75; u.uGlowAmt.value = 0.1;
    }
    this.spirit.redMat.uniforms.uShadeOwn.value.set('#b8204a');
    this.spirit.redMat.uniforms.uGlowAmt.value = 0.12;
    this.scarf.mat.uniforms.uShadeOwn.value.set('#a81c52'); this.scarf.mat.uniforms.uShadeMix.value = 0.8;
    this.auras = this.spirit.meshes.slice(0, 9).map((m) => { const a = auraShell(m); this.fx.scene.add(a); return a; });
    this.fx.shells = this.auras;

    // meadow used by one of the memories
    const meadow = this.meadow = new THREE.Group();
    const hill = new THREE.Mesh(new THREE.SphereGeometry(40, 96, 48), paintMaterial({ color: '#8fbf55' }));
    hill.position.set(0, -40, 0); meadow.add(hill);
    const blade = new THREE.ConeGeometry(0.02, 0.095, 4).translate(0, 0.045, 0);
    const grass = new THREE.InstancedMesh(blade, paintMaterial({ color: '#7cad48' }), 5000);
    const flower = new THREE.SphereGeometry(0.028, 8, 6);
    const flowers = ['#fff4d0', '#ffd24a', '#ff9ab0'].map((c) => new THREE.InstancedMesh(flower, paintMaterial({ color: c, emit: '#303030' }), 240));
    const d = new THREE.Object3D();
    const onHill = (i, k) => {
      const r = Math.sqrt(hash(i * 1.7 + k)) * 11, a = hash(i * 3.1 + k) * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      return V(x, Math.sqrt(1600 - x * x - z * z) - 40, z);
    };
    for (let i = 0; i < 5000; i++) {
      d.position.copy(onHill(i, 0)); d.rotation.set((hash(i) - 0.5) * 0.6, hash(i * 2) * 6, (hash(i * 3) - 0.5) * 0.6); d.scale.setScalar(0.5 + hash(i * 5)); d.updateMatrix();
      grass.setMatrixAt(i, d.matrix);
    }
    flowers.forEach((f, k) => {
      for (let i = 0; i < 240; i++) { d.position.copy(onHill(i, 10 + k * 7)); d.position.y += 0.07; d.rotation.set(0, 0, 0); d.scale.set(1, 0.45, 1); d.updateMatrix(); f.setMatrixAt(i, d.matrix); }
    });
    grass.userData.noShadow = true; hill.userData.noShadow = true;
    meadow.add(grass, ...flowers);
    flowers.forEach((f) => { f.userData.noShadow = true; });
    const sky = this.memorySky = skyMaterial();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), sky);
    dome.userData.noShadow = true; dome.frustumCulled = false;
    meadow.add(dome);
    const su = sky.uniforms;
    su.uTop.value.set('#2f74d8'); su.uMid.value.set('#68aef4'); su.uHor.value.set('#ffe4c0'); su.uBot.value.set('#d8e8b0');
    su.uStars.value = 0; su.uMoon.value = 0; su.uClouds.value = 0.45; su.uCloudLit.value.set('#fffaf0'); su.uCloudShade.value.set('#b8ccf4');

    // the neckerchief held in small hands at the end
    // gathered between two hands, folds falling to a point
    const cloth = new THREE.PlaneGeometry(1, 1, 28, 20);
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i) + 0.5;           // u -0.5..0.5, v 0 (point) .. 1 (hands)
      const wide = 0.022 + 0.135 * Math.pow(v, 0.8);
      const fold = Math.sin(u * 21 + v * 2.0) * (0.017 - 0.008 * v) + Math.sin(u * 9 - v * 7) * 0.006;
      p.setXYZ(i, u * wide + 0.012 * Math.sin(v * 5), (v - 0.78) * 0.17 - 0.03 * Math.cos(u * Math.PI) * v + Math.abs(u) * 0.022 * (1 - v), fold);
    }
    cloth.computeVertexNormals();
    this.cloth = new THREE.Mesh(cloth, celMaterial({ base: '#d6382f', id: 61, side: THREE.DoubleSide }));
    const g = cloth.attributes.position.count;
    cloth.setAttribute('aRest', cloth.attributes.position);
    cloth.setAttribute('aReg', new THREE.BufferAttribute(new Float32Array(g * 4).fill(1), 4));
    cloth.setAttribute('aFace', new THREE.BufferAttribute(new Float32Array(g), 1));
    for (const [side, len] of [[0, 0], [1, 0.085], [-1, 0.068]]) {          // the knot he wore, and its two tails
      const geo = side ? new THREE.PlaneGeometry(0.03, len, 1, 4) : new THREE.SphereGeometry(0.02, 14, 10);
      if (side) {
        const q = geo.attributes.position;
        for (let i = 0; i < q.count; i++) { const s = 0.5 - q.getY(i) / len; q.setXY(i, q.getX(i) * (0.4 + 0.75 * s), q.getY(i) - len / 2); }
      }
      const n = geo.attributes.position.count;
      geo.setAttribute('aRest', geo.attributes.position);
      geo.setAttribute('aReg', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4));
      geo.setAttribute('aFace', new THREE.BufferAttribute(new Float32Array(n), 1));
      const part = new THREE.Mesh(geo, this.cloth.material);
      part.position.set(side * 0.008, 0.012, 0.016);
      part.rotation.z = side * 1.05;
      this.cloth.add(part);
    }

    // the child's drawing, and the doodles that come off it
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), flatMaterial({ map: crayonDrawing(), intensity: 0.86, id: 62, side: THREE.DoubleSide }));
    this.paper.userData.noShadow = true;
    const quad = new THREE.PlaneGeometry(1, 1);
    this.doodles = {};
    for (const [kind, n] of [['heart', 40], ['star', 60], ['moon', 4]]) {
      const mat = flatMaterial({ map: crayonSymbol(kind), intensity: 1.08, id: kind === 'heart' ? 63 : (kind === 'star' ? 64 : 65), side: THREE.DoubleSide });
      this.doodles[kind] = Array.from({ length: n }, () => { const m = new THREE.Mesh(quad, mat); m.userData.noShadow = true; m.frustumCulled = false; m.visible = false; return m; });
    }
    this.doodleUsed = { heart: 0, star: 0, moon: 0 };

    this.sets = [this.room.group, this.dream.group, this.monster.group, this.meadow];
    this.actors = [this.dog.group, this.spirit.group, this.puppy.group, this.child.group, this.scarf.mesh, this.cloth, this.paper, ...Object.values(this.doodles).flat()];
    this.scene.add(...this.sets, ...this.actors);
  }

  // hide everything and restore defaults before a shot builds its frame
  reset() {
    // three caches a geometry's bounding sphere from its first draw and sorts/culls with it; ours change every frame
    for (const sc of [this.scene, this.fx.scene]) sc.traverse((o) => { if (o.geometry) o.geometry.boundingSphere = null; });
    for (const o of [...this.sets, ...this.actors]) o.visible = false;
    for (const k in this.doodleUsed) this.doodleUsed[k] = 0;
    for (const d of [this.dog, this.spirit, this.puppy]) {
      d.group.position.set(0, 0, 0); d.group.rotation.set(0, 0, 0); d.group.scale.setScalar(1);
      for (const m of d.meshes) { const u = m.mesh.material.uniforms; u.uDissolve.value = 0; u.uTintMul.value.set(1, 1, 1); u.uEmit.value.set(0, 0, 0); u.uWipeSide.value = 0; }
    }
    for (const m of this.spirit.meshes) {
      const u = m.mesh.material.uniforms, armour = m.mesh.userData.armor;
      u.uShadeMix.value = armour ? 0.6 : 0.82; u.uRimMix.value = 0.75; u.uGlowAmt.value = armour ? 0 : 0.1;
    }
    this.spirit.armor({});
    this.spirit.redMat.uniforms.uGlowAmt.value = 0.12;
    this.scarf.mat.uniforms.uTintMul.value.set(1, 1, 1); this.scarf.mat.uniforms.uShadeMix.value = 0.8;
    this.child.group.position.set(0, 0, 0); this.child.group.rotation.set(0, 0, 0); this.child.group.scale.setScalar(1);
    for (const m of this.child.meshes) m.mesh.material.uniforms.uTintMul.value.set(1, 1, 1);
    this.scarf.mesh.visible = false;
    this.room.bed.userData.setSitting(false);
    this.dream.bedGroup.children[0].userData.setSitting(false);
    this.dream.bedGroup.position.set(0, 0, 0); this.dream.bedGroup.rotation.set(0, 0, 0); this.dream.bedGroup.scale.setScalar(1);
    this.room.lampMat.uniforms.uInt.value = 1.35;
    this.room.townMat.uniforms.uColor.value.set('#231f4e');
    const s = this.room.sky.uniforms;
    s.uTop.value.set('#0b1038'); s.uMid.value.set('#2a3684'); s.uHor.value.set('#7a68b8'); s.uBot.value.set('#20164a');
    s.uMoonDir.value.set(0.2, 0.2, -1).normalize(); s.uMoonSize.value = 0.05; s.uMoon.value = 1; s.uEclipse.value = 0; s.uStars.value = 1;
    s.uClouds.value = 0.3; s.uCloudLit.value.set('#7f82c8'); s.uCloudShade.value.set('#2a2766'); s.uSun.value = 0; s.uAurora.value = 0;
    s.uMoonColor.value.set('#fff3d8'); s.uMoonGlow.value.set('#8f9fe8');
    G.uLampPos.value.copy(this.room.lampPos);
    this.monster.setDissolve(0);
  }

  look(pos, target, fov = 35, roll = 0, shake = 0, t = 0) {
    const c = this.cam;
    c.fov = fov;
    c.position.copy(pos);
    const tg = V().copy(target);
    if (shake > 0) {
      const d = pos.distanceTo(target) * Math.tan((fov * Math.PI) / 360) * shake;
      tg.x += noise1(t * 17) * d; tg.y += noise1(t * 19 + 40) * d; tg.z += noise1(t * 13 + 80) * d * 0.4;
      roll += noise1(t * 15 + 7) * shake * 0.35;
    }
    c.up.set(Math.sin(roll), Math.cos(roll), 0);
    c.lookAt(tg);
    c.updateMatrixWorld();
    c.updateProjectionMatrix();   // screen() is used right after this, so the new fov must already be in the matrix
  }

  // screen position (0..1) of a world point
  screen(p) {
    const v = V().copy(p).project(this.cam);
    return new THREE.Vector2(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
  }

  // place the sleeping child on a bed group (room bed or dream bed)
  childInBed(bed, armOut = false, o = {}) {
    const c = this.child;
    c.group.visible = true;
    bed.updateWorldMatrix(true, true);   // the parent may have just moved
    const s = bed.getWorldScale(V()).x;
    const pos = bed.localToWorld(V(0.27, 0.47, 0.27));
    c.group.position.copy(pos);
    c.group.scale.setScalar(s);
    c.group.rotation.set(-0.16, 0, Math.PI / 2);
    c.group.updateMatrixWorld(true);
    const hand = bed.localToWorld(o.hand ? o.hand.clone() : V(-0.43, 0.40, 0.53));
    const lh = armOut ? c.group.worldToLocal(hand) : V(0.05, 0.56, 0.11);
    c.pose({
      head: o.head ?? [0.04, 0, 0.06], neck: [0.04, 0, 0],
      lh: lh.toArray(), lp: armOut ? [0.5, 0.2, -0.3] : [1, -0.3, 0],
      rh: [-0.02, 0.6, 0.1], rp: [-1, -0.5, 0], lleg: [0, 0.05, -0.04], rleg: [0, 0.05, -0.04],
    });
  }

  // a crayon doodle facing the camera (call after look()); spin tilts it, flip turns it like a coin
  doodle(kind, p, size, spin = 0, flip = 0) {
    const m = this.doodles[kind][this.doodleUsed[kind]];
    if (!m || size <= 0.001) return;
    this.doodleUsed[kind]++;
    m.visible = true;
    m.position.copy(p);
    m.quaternion.copy(this.cam.quaternion);
    m.rotateZ(spin); m.rotateY(flip);
    m.scale.setScalar(size);
  }

  // a shower of little hearts and stars from p
  confetti(p, age, o = {}) {
    const n = o.n ?? 14, life = o.life ?? 0.9, speed = o.speed ?? 6, seed = o.seed ?? 1;
    if (age < 0 || age > life) return;
    const u = age / life;
    for (let i = 0; i < n; i++) {
      const th = hash(seed + i * 1.37) * Math.PI * 2, ph = Math.acos(2 * hash(seed + i * 7.1) - 1);
      const dist = speed * (0.4 + hash(seed + i * 9.3) * 0.8) * (1 - Math.exp(-age * 3.4)) / 3.4 * 1.5;
      const q = V(Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.cos(ph) * 0.5).multiplyScalar(dist).add(p);
      q.y -= (o.gravity ?? 2) * age * age * 0.5;
      this.doodle(i % 3 ? 'star' : 'heart', q, (o.size ?? 0.5) * (0.55 + hash(seed + i * 4.1) * 0.7) * (1 - u * u), th + age * 5 * (i % 2 ? 1 : -1), Math.sin(age * 9 + i) * 0.7);
    }
  }

  // the red thread between her and him: light running along a loose curve from a to b
  thread(a, b, t, amt = 1, width = 0.05, sag = 0.18) {
    if (amt <= 0) return;
    const L = a.distanceTo(b);
    const pts = [];
    for (let j = 0; j <= 50; j++) {
      const u = j / 50, k = Math.sin(Math.PI * u);
      pts.push(V3L(a, b, u).add(V(Math.sin(u * 8 - t * 3) * 0.03 * L * k, -sag * L * k + Math.sin(u * 12 - t * 4) * 0.018 * L * k, 0)));
    }
    this.fx.line(pts, (u) => width * (0.7 + 0.3 * Math.sin(u * 30 - t * 14)), '#ff4a48', () => 0.85 * amt, 1);
    this.fx.line(pts, () => width * 3.4, '#ff9a40', () => 0.24 * amt, 0);
    for (let i = 0; i < 6; i++) {
      const u = (t * 0.7 + i / 6) % 1, j = Math.min(49, Math.floor(u * 50));
      this.fx.glow.add(V3L(pts[j], pts[j + 1], u * 50 - j), width * 3.2, '#ffe0a0', amt * Math.sin(Math.PI * u), 1);
    }
  }

  // crayon-stroke wings of light springing from the shoulder hearts
  wings(t, amt = 1, spread = 1) {
    if (amt <= 0) return;
    const d = this.spirit, s = d.group.scale.x;
    const q = d.rig.map.chest.wq.clone().premultiply(d.group.quaternion);
    const dir = (x, y, z) => V(x, y, z).applyQuaternion(q).normalize();
    const cols = ['#ffe86a', '#ff6a8a', '#7fd0ff', '#fff6dc', '#ffb030'];
    for (const sx of [1, -1]) {
      const root = d.world('chest', [sx * 0.15, 0.64, 0.12], V());
      for (let i = 0; i < 5; i++) {
        const L = s * (0.95 - i * 0.11) * amt * spread;
        const out = dir(sx * (0.55 + i * 0.05), 1.2 - i * 0.22, -0.3 - i * 0.16), back = dir(sx * 0.15, 0.25 - i * 0.1, -1);
        const pts = [];
        for (let j = 0; j <= 18; j++) {
          const u = j / 18;
          pts.push(root.clone().addScaledVector(out, L * u).addScaledVector(back, L * 0.7 * u * u).add(V(0, Math.sin(u * 5 - t * 7 + i) * 0.04 * s * u, 0)));
        }
        // painted strokes (so five colours stay five colours) with a thin thread of light down each
        const wid = (u) => s * 0.046 * Math.sin(Math.PI * Math.min(0.96, u * 0.82 + 0.14));
        this.fx.darkR.add(this.cam, pts, wid, cols[i], (u) => 0.92 * amt * (1 - u * u * u * 0.75) * Math.min(1, u * 4), 2);
        this.fx.line(pts, (u) => wid(u) * 0.34, cols[i], (u) => 0.5 * amt * (1 - u) * Math.min(1, u * 4), 0);
      }
    }
  }

  // golden fire on the back, neck and tail of the spirit dog; dir = direction the flames stream
  mane(t, dir, amt = 1, len = 1) {
    const d = this.spirit, s = d.group.scale.x;
    const anchors = [
      ['neck', d.T(0, 0.80, 0.22)], ['neck', d.T(0.07, 0.72, 0.18)], ['neck', d.T(-0.07, 0.72, 0.18)],
      ['chest', d.T(0, 0.70, 0.08)], ['chest', d.T(0.08, 0.64, 0.04)], ['chest', d.T(-0.08, 0.64, 0.04)],
      ['root', d.T(0, 0.67, -0.08)], ['pelvis', d.T(0.07, 0.62, -0.22)], ['pelvis', d.T(-0.07, 0.62, -0.22)],
      ['tail1', d.T(0, 0.74, -0.47)], ['tail2', d.T(0, 0.86, -0.45)], ['tail3', d.T(0, 0.92, -0.35)],
      ['fl_lower', [0.13, 0.2, 0.17]], ['fr_lower', [-0.13, 0.2, 0.17]], ['hl_foot', [0.13, 0.2, -0.3]], ['hr_foot', [-0.13, 0.2, -0.3]],
    ];
    const dv = V().copy(dir).normalize();
    const side = V().crossVectors(dv, V(0, 1, 0)).normalize();
    const up = V().crossVectors(side, dv).normalize();
    const tq = Math.floor(t * 12) / 12;
    anchors.forEach(([bone, rest], i) => {
      const a = d.world(bone, rest, V());
      const L = s * len * (0.32 + 0.3 * hash(i * 3.3)) * (i >= 12 ? 0.6 : 1);
      for (let k = 0; k < 2; k++) {
        const ph = hash(i * 7 + k) * 6.28;
        const pts = [];
        for (let j = 0; j <= 14; j++) {
          const u = j / 14;
          pts.push(a.clone().addScaledVector(dv, u * L * (1 + k * 0.4))
            .addScaledVector(up, Math.sin(u * 7 - tq * 14 + ph) * 0.09 * L * u + 0.1 * L * u * u)
            .addScaledVector(side, Math.cos(u * 6 - tq * 11 + ph) * 0.1 * L * u));
        }
        const w = s * (k ? 0.016 : 0.034);
        const c1 = new THREE.Color(k ? '#fff0b0' : '#ff9a2c'), c2 = new THREE.Color('#ff4a2a');
        this.fx.line(pts, (u) => w * 0.82 * Math.sin(Math.PI * Math.min(0.94, u * 0.85 + 0.12)), (u) => c1.clone().lerp(c2, u), (u) => amt * (k ? 0.5 : 0.32) * (1 - u) * Math.min(1, u * 4), 2);
      }
    });
    // embers
    for (let i = 0; i < 70; i++) {
      const age = (t * (0.7 + hash(i) * 0.8) + hash(i * 5)) % 1;
      const an = anchors[i % 12];
      const a = d.world(an[0], an[1], V());
      a.addScaledVector(dv, age * s * len * 1.2).add(V((hash(i * 2) - 0.5) * s * 0.4, (hash(i * 4) - 0.3) * s * 0.4 + age * s * 0.15, (hash(i * 6) - 0.5) * s * 0.4));
      this.fx.glow.add(a, s * 0.018 * (1 - age) + 0.002, '#ffc860', amt * (1 - age), 0);
    }
  }

  aura(t, amt = 1, color = '#ff9a30', size = 0.018) {
    this.spirit.group.updateMatrixWorld(true);
    for (const a of this.auras) {
      a.visible = amt > 0 && a.userData.source.visible;
      a.matrix.copy(this.spirit.group.matrixWorld); a.matrixWorld.copy(a.matrix);
      const u = a.material.uniforms;
      u.uTime.value = t; u.uAmt.value = amt * 0.5; u.uInflate.value = size; u.uColor.value.set(color);
    }
  }

  // the long scarf streaming from the knot
  streamScarf(t, dir, len, o = {}) {
    const d = this.spirit, s = d.group.scale.x;
    this.scarf.mesh.visible = true;
    const a = d.world('neck', d.knotRest, V());
    const up = o.up ?? V(0, 1, 0);
    this.scarf.set(a, dir, up, s * len, s * (o.width ?? 0.062), t, o.amp ?? 0.1, o.speed ?? 9, o.droop ?? 0);
  }

  // a ring of light where a paw strikes the air
  pawRing(p, age, size, color = '#ffd27a') {
    if (age < 0 || age > 1) return;
    this.fx.glow.add(p, size * (0.35 + easeOut(age) * 1.2), color, (1 - age) * 0.8, 5, 0, age);
  }

  // explosion of sparks / ink at p; age in seconds
  burst(p, age, o = {}) {
    const n = o.n ?? 60, life = o.life ?? 0.9, speed = o.speed ?? 8, seed = o.seed ?? 1;
    if (age < 0 || age > life * 1.4) return;
    const dir = V();
    for (let i = 0; i < n; i++) {
      const l = life * (0.5 + hash(seed + i * 3.1) * 0.9);
      const u = age / l;
      if (u >= 1) continue;
      const th = hash(seed + i * 1.3) * Math.PI * 2, ph = Math.acos(2 * hash(seed + i * 7.7) - 1);
      dir.set(Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.cos(ph) * (o.flat ?? 1));
      const sp = speed * (0.25 + hash(seed + i * 9.9) * 0.9);
      const dist = sp * (1 - Math.exp(-age * 3.2)) / 3.2 * 1.6;
      const q = V().copy(p).addScaledVector(dir, dist);
      q.y -= (o.gravity ?? 3) * age * age * 0.5;
      const size = (o.size ?? 0.2) * (0.4 + hash(seed + i * 4.4)) * (1 - u * 0.7);
      if (o.ink) this.fx.dark.add(q, size, o.color ?? '#150826', 1 - u * u, 2, th, i);
      else if (o.streak) this.fx.glow.add(q, size * 0.35, o.color ?? '#ffe0a0', 1 - u, 4, 0, 0, dir.clone().multiplyScalar(sp * Math.exp(-age * 3.2) * 0.09));
      else this.fx.glow.add(q, size, o.color ?? '#ffd58a', 1 - u, o.shape ?? 1, th + age * 3, i);
    }
  }

  // a crescent claw slash in the plane facing the camera
  slashArc(centre, radius, a0, a1, age, o = {}) {
    if (age < 0 || age > 0.7) return;
    const cam = this.cam;
    const right = V().setFromMatrixColumn(cam.matrixWorld, 0), up = V().setFromMatrixColumn(cam.matrixWorld, 1);
    const head = easeOut(age / 0.1);
    const tail = easeIO((age - 0.2) / 0.5);
    // dark keyline behind the blade of light so it reads on bright frames
    {
      const pts = [];
      for (let j = 0; j <= 40; j++) {
        const a = lerp(a0, a1, lerp(tail, head, j / 40));
        pts.push(V().copy(centre).addScaledVector(right, Math.cos(a) * radius * 0.97).addScaledVector(up, Math.sin(a) * radius * 0.97 * 0.78));
      }
      this.fx.darkR.add(cam, pts, (u) => radius * (o.width ?? 0.13) * 1.7 * Math.sin(Math.PI * Math.min(0.97, u * 0.92 + 0.03)) * u, '#3a0430', () => 0.85 * (1 - smooth(0.35, 0.65, age)), 1);
    }
    for (let k = 0; k < 3; k++) {
      const pts = [];
      const r = radius * (1 - k * 0.14);
      for (let j = 0; j <= 40; j++) {
        const u = lerp(tail, head, j / 40);
        const a = lerp(a0, a1, u);
        pts.push(V().copy(centre).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r * 0.78));
      }
      const w = radius * (o.width ?? 0.13) * (k ? 0.45 : 1);
      this.fx.line(pts, (u) => w * Math.sin(Math.PI * Math.min(0.97, u * 0.92 + 0.03)) * u, o.color ?? (k ? '#ffb030' : '#ffe9a8'), () => (1 - smooth(0.35, 0.65, age)) * (k ? 0.85 : 1.1), 1);
    }
  }

  bolt(a, b, seed, width, color, alpha = 1, jag = 0.12) {
    const pts = [a.clone()];
    const L = a.distanceTo(b);
    for (let i = 1; i < 18; i++) {
      const u = i / 18;
      const p = V3L(a, b, u);
      const k = Math.sin(Math.PI * u) * L * jag;
      p.x += noise1(seed + i * 1.9) * k; p.y += noise1(seed + i * 2.7 + 30) * k; p.z += noise1(seed + i * 3.3 + 60) * k * 0.5;
      pts.push(p);
    }
    pts.push(b.clone());
    this.fx.line(pts, (u) => width * (1 - u * 0.6), color, () => alpha, 1);
    this.fx.line(pts, (u) => width * 4 * (1 - u * 0.5), color, () => alpha * 0.25, 0);
  }

  // drifting motes
  motes(t, centre, spread, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const sp = (o.rise ?? 0.15) * (0.4 + hash(i * 2.2));
      const h = spread[1];
      const y = ((hash(i * 5.5) * h + t * sp) % h + h) % h - h / 2;
      const p = V(centre.x + (hash(i * 1.1) - 0.5) * spread[0] + Math.sin(t * 0.7 + i) * (o.sway ?? 0.1), centre.y + y, centre.z + (hash(i * 3.7) - 0.5) * spread[2]);
      const tw = 0.55 + 0.45 * Math.sin(t * (2 + hash(i) * 3) + i * 2);
      const edge = 1 - Math.abs(y) / (h / 2);
      this.fx.glow.add(p, (o.size ?? 0.02) * (0.5 + hash(i * 8.8)), o.color ?? '#ffdc90', (o.alpha ?? 0.8) * tw * clamp(edge * 3), o.shape ?? 0);
    }
  }
}
export { Poses, G, hash };
