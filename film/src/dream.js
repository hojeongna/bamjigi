// The dream: a night sky full of painted cloud, the child's toys drifting at giant size, and the floating bed.
import * as THREE from 'three';
import { NOISE, WORLD_VERT, G } from './common.js';
import { OUT, paintMaterial } from './materials.js';
import { skyMaterial } from './sky.js';
import { canvasTexture, toyBlock, makeBed } from './room.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { hash } from './fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (c) => ({ value: new THREE.Color(c) });

// cumulus painted with circles: red channel = light, alpha = coverage
function cloudTexture(seed) {
  return canvasTexture(768, 384, (g, w, h) => {
    let n = seed * 100;
    const R = () => hash(n++);
    const puffs = [];
    const humps = 3 + (R() * 3 | 0);
    for (let k = 0; k < humps; k++) {
      const cx = w * (0.18 + 0.64 * (k + R() * 0.6) / humps), top = h * (0.28 + R() * 0.34) + Math.abs(k - (humps - 1) / 2) * 26;
      for (let i = 0; i < 26; i++) {
        const t = R();
        puffs.push([cx + (R() - 0.5) * w * 0.17 * (0.5 + t), top + t * (h * 0.84 - top), 22 + R() * 42 * (0.45 + t * 0.7)]);
      }
    }
    for (let i = 0; i < 40; i++) puffs.push([w * (0.12 + 0.76 * R()), h * (0.75 + 0.1 * R()), 26 + R() * 24]);
    puffs.sort((a, b) => a[1] - b[1]);
    const clipped = puffs.map(([x, y, r0]) => [x, y, Math.min(r0, x - 4, w - x - 4, y - 4, h - y - 4)]).filter((p) => p[2] >= 6);
    // silhouette, shaded from the top down
    const body = g.createLinearGradient(0, h * 0.2, 0, h * 0.9);
    body.addColorStop(0, 'rgb(190,0,0)'); body.addColorStop(0.55, 'rgb(120,0,0)'); body.addColorStop(1, 'rgb(60,0,0)');
    g.fillStyle = body;
    for (const [x, y, r] of clipped) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    // soft highlights on the upper side of the larger puffs
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < clipped.length; i += 2) {
      const [x, y, r] = clipped[i];
      if (r < 24 || y > h * 0.66) continue;
      const gr = g.createRadialGradient(x - r * 0.1, y - r * 0.42, r * 0.05, x - r * 0.1, y - r * 0.28, r * 0.82);
      gr.addColorStop(0, 'rgba(255,0,0,0.95)'); gr.addColorStop(0.7, 'rgba(235,0,0,0.5)'); gr.addColorStop(1, 'rgba(200,0,0,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x - r * 0.1, y - r * 0.28, r * 0.82, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  });
}

export function cloudMaterial(tex) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: WORLD_VERT, side: THREE.DoubleSide,
    uniforms: { tMap: { value: tex }, uLit: C('#b9a7e8'), uShade: C('#4a3d8c'), uHaze: C('#6a519e'), uHazeD: { value: 0.0085 }, uTime: { value: 0 }, uEmber: C('#000000') },
    fragmentShader: /* glsl */ `
      ${OUT} ${NOISE}
      uniform sampler2D tMap; uniform vec3 uLit, uShade, uHaze, uEmber; uniform float uHazeD, uTime;
      varying vec3 vW, vN, vVN; varying vec2 vUv; varying float vDepth;
      void main(){
        vec2 wob = (vec2(vnoise(vUv * 14.0 + uTime * 0.2), vnoise(vUv * 14.0 + 7.0 - uTime * 0.17)) - 0.5) * 0.016;
        vec4 t = texture(tMap, vUv + wob);
        if(t.a < 0.5) discard;
        vec3 col = mix(uShade, uLit, smoothstep(0.25, 1.0, t.r));
        col += uEmber * smoothstep(0.55, 0.0, vUv.y);
        col = mix(col, uHaze * 0.8, smoothstep(0.42, 0.12, vUv.y) * 0.75);
        col = mix(col, uHaze, 1.0 - exp(-uHazeD * max(vDepth - 25.0, 0.0)));
        oColor = vec4(col, 1.0);
        oData = vec4(0.5, 0.5, vDepth, 0.0);
      }`,
  });
}

export class Dream {
  constructor() {
    const g = this.group = new THREE.Group();
    this.sky = skyMaterial();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), this.sky);
    dome.userData.noShadow = true; dome.frustumCulled = false; dome.renderOrder = -10;
    this.dome = dome;
    g.add(dome);
    // cloud sea and distant towers
    const textures = [1, 2, 3, 4, 5].map(cloudTexture);
    this.cloudMats = textures.map(cloudMaterial);
    const plane = new THREE.PlaneGeometry(1, 0.5);
    this.clouds = [];
    const add = (i, x, y, z, w, kind) => {
      const m = new THREE.Mesh(plane, this.cloudMats[i % 5]);
      m.scale.set(w, w * (0.8 + hash(i * 3) * 0.4), 1);
      m.userData = { noShadow: true, x, y, z, kind, i };
      m.position.set(x, y, z);
      g.add(m); this.clouds.push(m);
    };
    let k = 0;
    // sea below
    for (let row = 0; row < 8; row++) for (let col = 0; col < 7; col++) {
      k++;
      add(k, (col - 3) * 60 + (hash(k) - 0.5) * 34 + (row % 2) * 28, -38 + (hash(k * 5) - 0.5) * 5 - row * 0.4, 20 - row * 36 + (hash(k * 9) - 0.5) * 18, 90 + hash(k * 7) * 44, 'sea');
    }
    // towers on the horizon, all around
    for (let i = 0; i < 46; i++) {
      k++;
      const a = (i / 46) * Math.PI * 2, r = 300 + hash(k) * 70;
      add(k, Math.sin(a) * r, -30 + hash(k * 3) * 34, -Math.cos(a) * r, 90 + hash(k * 7) * 110, 'tower');
    }
    this.towerStart = this.clouds.findIndex((m) => m.userData.kind === 'tower');

    // drifting toys
    this.toys = new THREE.Group(); g.add(this.toys);
    const items = [];
    const letters = ['ㄱ', 'ㄴ', 'ㄷ', 'ㅂ', 'ㄹ', 'ㅁ', 'ㅅ', 'ㅇ'];
    const cols = ['#d8574a', '#4f86c0', '#5fa070', '#e0a030', '#8c62a8'];
    for (let i = 0; i < 9; i++) items.push(toyBlock(letters[i % 8], cols[i % 5], 1));
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Group();
      const cover = paintMaterial({ color: cols[(i + 2) % 5], id: 40 });
      for (const y of [-0.12, 0.12]) { const c = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.07, 1.0, 2, 0.02), cover); c.position.y = y; b.add(c); }
      const pages = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.18, 0.93), paintMaterial({ color: '#f4ead2', id: 41 }));
      b.add(pages);
      const spine = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.31, 1.0, 2, 0.04), cover); spine.position.x = -0.68; b.add(spine);
      items.push(b);
    }
    for (let i = 0; i < 2; i++) items.push(new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), paintMaterial({ color: cols[i * 3], id: 42 })));
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.5, 14), paintMaterial({ color: cols[i], id: 43 }));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 14), paintMaterial({ color: cols[i], id: 44 })); tip.position.y = 0.92;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.176, 0.65, 14), paintMaterial({ color: '#f4ead2', id: 45 }));
      c.add(body, tip, band); items.push(c);
    }
    // paper planes
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1, -0.75, 0.06, -0.7, -0.06, 0.0, -0.7, 0, 0, 1, 0.06, 0, -0.7, 0.75, 0.06, -0.7, 0, 0, 1, -0.06, 0, -0.7, 0, -0.3, -0.65, 0, 0, 1, 0, -0.3, -0.65, 0.06, 0, -0.7], 3));
    pg.computeVertexNormals();
    for (let i = 0; i < 6; i++) items.push(new THREE.Mesh(pg, paintMaterial({ color: '#f2eefa', id: 46, side: THREE.DoubleSide })));
    this.items = items;
    items.forEach((m, i) => this.toys.add(m));

    // floating bed with a puff of cloud under it
    this.bedGroup = new THREE.Group();
    const bed = makeBed();
    this.bedGroup.add(bed);
    this.puffs = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(plane, this.cloudMats[i]);
      m.position.set((i - 2) * 0.55, -0.18 - (i % 2) * 0.1, (i % 2 ? -0.2 : 0.35));
      m.scale.set(1.5, 1.2, 1);
      m.userData.noShadow = true;
      this.bedGroup.add(m); this.puffs.push(m);
    }
    g.add(this.bedGroup);
  }

  // mood: 'night' | 'storm' | 'dawn'
  mood(name, other = null, k = 0) {
    const s = this.sky.uniforms;
    const M = {
      night: { top: '#070a2c', mid: '#232b78', hor: '#8a55a8', bot: '#1c1242', lit: '#a793dc', shade: '#33286c', haze: '#6e4a96', stars: 1, aurora: 0.9, clouds: 0.5, clit: '#7d6cc0', cshade: '#241c5a', moon: '#fff1d6', glow: '#8d8ee0' },
      storm: { top: '#05030f', mid: '#1a0c3a', hor: '#6a1f5e', bot: '#12061f', lit: '#7a4a8e', shade: '#1c0f36', haze: '#3c1648', stars: 0.35, aurora: 0.25, clouds: 0.85, clit: '#6a3a7e', cshade: '#170a30', moon: '#ffd9e8', glow: '#a0458a' },
      dawn: { top: '#4a6cc0', mid: '#a8a4e0', hor: '#ffc98f', bot: '#e8a0a8', lit: '#fff0d8', shade: '#c78ab4', haze: '#f4c0a8', stars: 0.12, aurora: 0, clouds: 0.55, clit: '#fff0dc', cshade: '#d898b8', moon: '#fff0c0', glow: '#ffd9a0' },
    };
    const a = M[name], b = other ? M[other] : a;
    const col = (u, key) => u.value.set(a[key]).lerp(new THREE.Color(b[key]), k);
    const num = (key) => a[key] + (b[key] - a[key]) * k;
    col(s.uTop, 'top'); col(s.uMid, 'mid'); col(s.uHor, 'hor'); col(s.uBot, 'bot');
    s.uStars.value = num('stars'); s.uAurora.value = num('aurora'); s.uClouds.value = num('clouds');
    col(s.uCloudLit, 'clit'); col(s.uCloudShade, 'cshade'); col(s.uMoonColor, 'moon'); col(s.uMoonGlow, 'glow');
    s.uSun.value = (name === 'dawn' ? 1 - k : 0) + (other === 'dawn' ? k : 0);
    for (const m of this.cloudMats) { col(m.uniforms.uLit, 'lit'); col(m.uniforms.uShade, 'shade'); col(m.uniforms.uHaze, 'haze'); m.uniforms.uEmber.value.set('#000000'); }
    col(G.uFogColor, 'haze');
  }

  // o: { scroll: Vector3 (world shift), toys: bool, spread, toyCentre, sea: bool, seaY }
  update(t, cam, o = {}) {
    this.sky.uniforms.uTime.value = t;
    this.dome.position.copy(cam.position);
    const sc = o.scroll ?? V();
    const wrap = (v, span) => ((v % span) + span * 1.5) % span - span / 2;
    for (const m of this.clouds) {
      const u = m.userData;
      if (u.kind === 'sea') {
        m.position.set(wrap(u.x - sc.x + t * 0.5, 420), u.y + (o.seaY ?? 0) * 0.6 - sc.y + Math.sin(t * 0.4 + u.i) * 0.3, wrap(u.z - sc.z + 130, 288) - 130);
        m.visible = o.sea !== false;
      }
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
    }
    for (const m of this.cloudMats) m.uniforms.uTime.value = t;
    const centre = o.toyCentre ?? V(0, 3, -6);
    const spread = o.spread ?? [46, 22, 40];
    this.toys.visible = o.toys !== false;
    this.items.forEach((m, i) => {
      const x = wrap((hash(i * 3.1) - 0.5) * spread[0] - sc.x, spread[0]);
      const y = wrap((hash(i * 5.7) - 0.5) * spread[1] - sc.y, spread[1]);
      const z = wrap((hash(i * 9.3) - 0.5) * spread[2] - sc.z, spread[2]);
      m.position.set(centre.x + x, centre.y + y + Math.sin(t * 0.8 + i) * 0.35, centre.z + z);
      m.rotation.set(hash(i) * 6 + t * (hash(i * 2) - 0.5) * 0.7, hash(i * 4) * 6 + t * (hash(i * 6) - 0.5) * 0.9, hash(i * 8) * 6);
      const near = Math.min(1, Math.max(0, (m.position.distanceTo(cam.position) - 9) / 8));   // never loom into the lens
      m.scale.setScalar((0.8 + hash(i * 13) * 0.9) * (o.toyScale ?? 1) * near * (m.geometry && !m.geometry.parameters ? 0.6 : 1));
    });
    for (const p of this.puffs) p.lookAt(cam.position.x, p.getWorldPosition(V()).y, cam.position.z);
  }
}
