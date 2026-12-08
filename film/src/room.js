// The bedroom. Units match the characters (the child is about 1.1 tall).
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { paintMaterial, flatMaterial } from './materials.js';
import { skyMaterial } from './sky.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}

function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// a child's crayon drawing of the two of them
export function crayonDrawing() {
  return canvasTexture(800, 600, (g, w, h) => {
    const R = rnd(7);
    g.fillStyle = '#f6efdc'; g.fillRect(0, 0, w, h);
    const stroke = (pts, color, width = 9, passes = 3) => {
      g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let p = 0; p < passes; p++) {
        g.globalAlpha = 0.62; g.lineWidth = width * (0.6 + R() * 0.55);
        g.beginPath();
        pts.forEach(([x, y], i) => { const jx = x + (R() - 0.5) * 7, jy = y + (R() - 0.5) * 7; if (i) g.lineTo(jx, jy); else g.moveTo(jx, jy); });
        g.stroke();
      }
      g.globalAlpha = 1;
    };
    const circle = (cx, cy, rx, ry, color, wid) => stroke(Array.from({ length: 33 }, (_, i) => [cx + Math.cos(i / 32 * 6.4) * rx, cy + Math.sin(i / 32 * 6.4) * ry]), color, wid);
    const scribble = (cx, cy, rx, ry, color) => { for (let y = -ry; y < ry; y += 9) { const s = Math.sqrt(1 - (y / ry) ** 2) * rx; stroke([[cx - s, cy + y], [cx + s, cy + y + 6]], color, 10, 1); } };
    // grass
    for (let x = 20; x < w - 20; x += 17) stroke([[x, 540 + R() * 14], [x + 8, 505 + R() * 18], [x + 16, 540 + R() * 14]], '#4f9d4a', 7, 2);
    // moon and stars
    scribble(660, 110, 52, 52, '#f7cc3d'); circle(660, 110, 55, 55, '#e8a91f', 8);
    for (const [x, y, r] of [[560, 80, 20], [730, 200, 16], [90, 90, 22], [330, 70, 15], [450, 140, 12]]) {
      const pts = []; for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.8; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
      stroke(pts, '#e8a91f', 6, 2);
    }
    // the child
    scribble(235, 262, 66, 44, '#6b4030');
    scribble(235, 282, 47, 40, '#ffd9bd');
    circle(235, 280, 56, 54, '#6b4030', 9);
    circle(216, 276, 4, 5, '#3a241c', 8); circle(256, 276, 4, 5, '#3a241c', 8);
    stroke([[214, 297], [224, 309], [236, 312], [250, 308], [258, 297]], '#d2503e', 7);
    for (let i = 0; i < 12; i++) stroke([[235 - 12 - i * 4.4, 348 + i * 10.5], [235 + 12 + i * 4.4, 348 + i * 10.5]], '#4f78d0', 12, 1);
    stroke([[235, 335], [180, 465], [292, 465], [235, 335]], '#3359b5', 9);
    stroke([[212, 465], [208, 525], [190, 528]], '#3a241c', 8); stroke([[258, 465], [262, 525], [282, 528]], '#3a241c', 8);
    stroke([[208, 368], [150, 405]], '#c98a62', 9); stroke([[262, 368], [345, 400]], '#c98a62', 9);
    // the dog: one ear up, one ear folded, red kerchief
    scribble(510, 440, 105, 55, '#e9a64c'); circle(510, 440, 108, 58, '#b8752c', 8);
    scribble(420, 360, 52, 46, '#e9a64c'); circle(420, 360, 55, 50, '#b8752c', 8);
    stroke([[442, 318], [472, 262], [470, 335]], '#b8752c', 10);
    stroke([[390, 322], [362, 292], [336, 318], [350, 344]], '#b8752c', 10);
    circle(402, 352, 4, 5, '#3a241c', 8); circle(438, 352, 4, 5, '#3a241c', 8); scribble(412, 377, 12, 9, '#3a241c');
    stroke([[398, 393], [412, 401], [430, 394]], '#d2503e', 6);
    for (let i = 0; i < 6; i++) stroke([[385 + i * 7, 408 + i * 7], [468 - i * 6, 408 + i * 7]], '#dc3a30', 10, 2);
    for (const x of [440, 478, 552, 590]) stroke([[x, 485], [x + 2, 535], [x - 14, 536]], '#b8752c', 11);
    stroke([[610, 420], [660, 385], [668, 345], [640, 340]], '#b8752c', 13);
    // heart between them
    stroke([[330, 220], [310, 192], [288, 205], [292, 228], [330, 262], [368, 228], [372, 205], [350, 192], [330, 220]], '#e0455c', 9);
    g.font = "bold 74px 'Nanum Pen Script', 'Apple SD Gothic Neo'";
    g.fillStyle = '#3d3a8c'; g.textBaseline = 'middle';
    let x = 52;
    for (const ch of '보리랑 나') { g.save(); g.translate(x, 170 + (R() - 0.5) * 10); g.rotate((R() - 0.5) * 0.16); g.fillText(ch, 0, 0); g.restore(); x += ch === ' ' ? 18 : 50; }
    // paper grain
    for (let i = 0; i < 9000; i++) { g.fillStyle = R() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,90,60,0.10)'; g.fillRect(R() * w, R() * h, 2, 2); }
  });
}

// single crayon doodles that can lift off the paper: 'heart' | 'star' | 'moon'
export function crayonSymbol(kind) {
  return canvasTexture(256, 256, (g) => {
    const R = rnd(kind.length * 977 + 13);
    let pts = [];
    if (kind === 'heart') {
      for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; pts.push([128 + 16 * Math.sin(a) ** 3 * 6.8, 118 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 6.8]); }
    } else if (kind === 'star') {
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 54 : 116; pts.push([128 + Math.cos(a) * r, 136 + Math.sin(a) * r]); }
    } else {
      // a true crescent: the long arc of one circle, closed by the arc of a second circle biting into it
      const C = [124, 128], r0 = 108, D = [178, 98], r1 = 98;
      const d = Math.hypot(D[0] - C[0], D[1] - C[1]), base = Math.atan2(D[1] - C[1], D[0] - C[0]);
      const al = Math.acos((d * d + r0 * r0 - r1 * r1) / (2 * d * r0)), be = Math.acos((d * d + r1 * r1 - r0 * r0) / (2 * d * r1));
      for (let i = 0; i <= 60; i++) { const a = base + al + (Math.PI * 2 - 2 * al) * i / 60; pts.push([C[0] + Math.cos(a) * r0, C[1] + Math.sin(a) * r0]); }
      for (let i = 1; i < 40; i++) { const a = base + Math.PI + be - 2 * be * i / 40; pts.push([D[0] + Math.cos(a) * r1, D[1] + Math.sin(a) * r1]); }
    }
    const [fill, hatch, line] = { heart: ['#ff4e70', '#ffb0bc', '#c0163c'], star: ['#ffcc22', '#fff09a', '#d8780a'], moon: ['#ffd83a', '#fff6b4', '#d88a0c'] }[kind];
    const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    path(); g.fillStyle = fill; g.fill();
    g.save(); path(); g.clip(); g.lineCap = 'round';
    for (let y = -250; y < 260; y += 12) {
      g.strokeStyle = R() > 0.35 || kind === 'moon' ? hatch : line;     // red-orange streaks made the moon read as fruit g.globalAlpha = 0.35 + R() * 0.4; g.lineWidth = 4 + R() * 6;
      g.beginPath(); g.moveTo(-10 + R() * 30, y + 240 * R() * 0.1 + 230); g.lineTo(240 + R() * 30, y + R() * 24); g.stroke();
    }
    g.restore();
    g.globalAlpha = 1; g.lineJoin = 'round'; g.lineCap = 'round';
    for (let pass = 0; pass < 3; pass++) {
      g.strokeStyle = pass ? line : '#fffaf0'; g.lineWidth = pass ? 6 + R() * 4 : 20;
      g.beginPath();
      pts.forEach(([x, y], i) => { const jx = x + (R() - 0.5) * 6, jy = y + (R() - 0.5) * 6; if (i) g.lineTo(jx, jy); else g.moveTo(jx, jy); });
      g.closePath(); g.stroke();
    }
  });
}

function blockTexture(letter, bg) {
  return canvasTexture(128, 128, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#fbf0d8'; g.fillRect(14, 14, 100, 100);
    g.fillStyle = bg; g.font = "bold 78px 'Apple SD Gothic Neo'"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(letter, 64, 68);
  });
}

export function toyBlock(letter, color, size) {
  const m = paintMaterial({ color: '#ffffff', map: blockTexture(letter, color), id: 30 });
  return new THREE.Mesh(new RoundedBoxGeometry(size, size, size, 2, size * 0.08), m);
}

export function makeBed() {
  const g = new THREE.Group();
  const wood = paintMaterial({ color: '#a8683f', color2: '#8c5232', pattern: 4, id: 21 });
  const box = (w, h, d, x, y, z, mat, r = 0.025) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(x, y, z); g.add(m); return m; };
  // local frame: head toward -x, mattress top at y = 0.38, centred on z = 0
  box(1.72, 0.14, 0.86, 0, 0.2, 0, wood);
  box(0.09, 0.82, 0.92, -0.89, 0.41, 0, wood, 0.04);
  box(0.09, 0.52, 0.92, 0.89, 0.26, 0, wood, 0.04);
  for (const x of [-0.89, 0.89]) for (const z of [-0.44, 0.44]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 14), wood);
    knob.position.set(x, x < 0 ? 0.85 : 0.55, z); g.add(knob);
  }
  box(1.7, 0.12, 0.82, 0, 0.32, 0, paintMaterial({ color: '#e9e4f2', id: 22 }), 0.05);
  const pillow = box(0.36, 0.12, 0.58, -0.64, 0.405, -0.02, paintMaterial({ color: '#fbf6ee', id: 23 }), 0.058);
  pillow.rotation.z = -0.1;
  // quilt: a draped height field with the shape of a body under it
  const quiltAt = (x0, shape) => {
  const set = new THREE.Group();
  const nu = 70, nv = 70, x1 = 0.86;
  const geo = new THREE.PlaneGeometry(1, 1, nu, nv);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const zBack = -0.42, zFront = 0.44, drop = 0.27;
  const total = (zFront - zBack) + drop;
  const quiltMat = paintMaterial({ color: '#c8577a', color2: '#f0c36a', color3: '#5d6fc4', pattern: 3, id: 24, side: THREE.DoubleSide });
  const bump = (x, z) => {
    const t = Math.min(1, Math.max(0, (x - x0) / 0.7));
    const r = 0.262 - t * 0.075;
    const dz = (z - 0.24) / (0.34 - t * 0.12);
    const body = dz * dz < 1 ? Math.pow(1 - dz * dz, 0.38) * r : 0;
    const feet = Math.exp(-((x - 0.5) ** 2) / 0.012 - ((z - 0.08) ** 2) / 0.02) * 0.05;
    const shoulder = 0.68 + 0.32 * Math.min(1, Math.max(0, (x - x0) / 0.2));   // tucked in at the top
    return (body * shoulder * (x < 0.55 ? 1 : Math.max(0, 1 - (x - 0.55) / 0.2)) + feet) * shape;
  };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const k = j * (nu + 1) + i;
    const u = i / nu, v = j / nv;
    const x = x0 + (x1 - x0) * u;
    const s = v * total;
    let z, y;
    const flat = zFront - zBack;
    if (s <= flat) { z = zBack + s; y = 0.392 + bump(x, z) + 0.006 * Math.sin(x * 23 + z * 7) * Math.sin(z * 19); }
    else {
      const d = s - flat;
      z = zFront + 0.016 + 0.018 * Math.sin(x * 17) * (d / drop) + 0.012;
      y = 0.392 + bump(x, zFront) - d;
    }
    pos.setXYZ(k, x, y, z);
    uv.setXY(k, u, v);
  }
  geo.computeVertexNormals();
  const quilt = new THREE.Mesh(geo, quiltMat);
  set.add(quilt);
  // folded sheet at the top of the quilt
  const fold = new THREE.PlaneGeometry(1, 1, 4, nv);
  const fp = fold.attributes.position;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= 4; i++) {
    const k = j * 5 + i;
    const x = x0 - 0.02 + i * 0.03;
    const s = (j / nv) * total;
    const flat = zFront - zBack;
    let z, y;
    if (s <= flat) { z = zBack + s; y = 0.404 + bump(Math.max(x, x0), z); } else { z = zFront + 0.04; y = 0.404 + bump(Math.max(x, x0), zFront) - (s - flat) * 0.9; }
    fp.setXYZ(k, x, y, z);
  }
  fold.computeVertexNormals();
  set.add(new THREE.Mesh(fold, paintMaterial({ color: '#f8f2ea', id: 25, side: THREE.DoubleSide })));
  g.add(set);
  return set;
  };
  const lying = quiltAt(-0.4, 1), sitting = quiltAt(0.02, 0.3);
  sitting.visible = false;
  g.userData.setSitting = (v) => { lying.visible = !v; sitting.visible = v; };
  return g;
}

export class Room {
  constructor() {
    const g = this.group = new THREE.Group();
    const add = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
    const box = (w, h, d, x, y, z, mat, r = 0.015, parent = g) => add(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z, parent);
    const WZ = -2.2;
    const floor = add(new THREE.PlaneGeometry(9, 7), paintMaterial({ color: '#8a5a48', color2: '#a56c50', color3: '#4a2c2c', pattern: 1 }), 0, 0, 0.6);
    floor.rotation.x = -Math.PI / 2;
    // back wall with a window hole
    const wallMat = paintMaterial({ color: '#7d8ab8', color2: '#6c78a8', color3: '#d9d2b0', pattern: 2 });
    const wx0 = -0.2, wx1 = 1.3, wy0 = 0.92, wy1 = 2.2;
    const wall = (x0, x1, y0, y1) => add(new THREE.PlaneGeometry(x1 - x0, y1 - y0), wallMat, (x0 + x1) / 2, (y0 + y1) / 2, WZ);
    wall(-3.4, wx0, 0, 3.4); wall(wx1, 3.8, 0, 3.4); wall(wx0, wx1, 0, wy0); wall(wx0, wx1, wy1, 3.4);
    const side = add(new THREE.PlaneGeometry(6, 3.4), wallMat, -2.35, 1.7, 0.8); side.rotation.y = Math.PI / 2;
    const side2 = add(new THREE.PlaneGeometry(6, 3.4), wallMat, 2.75, 1.7, 0.8); side2.rotation.y = -Math.PI / 2;
    const front = add(new THREE.PlaneGeometry(9, 3.4), wallMat, 0.2, 1.7, 3.3); front.rotation.y = Math.PI;
    const doorMat = paintMaterial({ color: '#c8a06a', color2: '#b48a58', pattern: 4, id: 48 });
    box(0.95, 2.05, 0.05, 0.9, 1.02, 3.27, doorMat);
    add(new THREE.SphereGeometry(0.035, 12, 10), paintMaterial({ color: '#f0d890', id: 49 }), 0.55, 1.0, 3.23);
    // window frame, sill, mullions
    const frame = paintMaterial({ color: '#e8dfc8', id: 26 });
    box(wx1 - wx0 + 0.14, 0.07, 0.13, (wx0 + wx1) / 2, wy1 + 0.02, WZ + 0.02, frame);
    box(wx1 - wx0 + 0.22, 0.07, 0.2, (wx0 + wx1) / 2, wy0 - 0.02, WZ + 0.05, frame);
    box(0.07, wy1 - wy0, 0.11, wx0 - 0.01, (wy0 + wy1) / 2, WZ + 0.02, frame);
    box(0.07, wy1 - wy0, 0.11, wx1 + 0.01, (wy0 + wy1) / 2, WZ + 0.02, frame);
    box(0.035, wy1 - wy0, 0.05, (wx0 + wx1) / 2, (wy0 + wy1) / 2, WZ - 0.02, frame);
    box(wx1 - wx0, 0.035, 0.05, (wx0 + wx1) / 2, (wy0 + wy1) / 2, WZ - 0.02, frame);
    // outside: sky and a line of dark roofs and trees
    this.sky = skyMaterial();
    const skyPlane = add(new THREE.PlaneGeometry(26, 16), this.sky, 0.5, 2.2, WZ - 5);
    skyPlane.userData.noShadow = true;
    const town = canvasTexture(1024, 256, (c) => {
      const R = rnd(11);
      let x = 0;
      while (x < 1024) {
        const w = 50 + R() * 90, h = 50 + R() * 70;
        c.fillStyle = '#ffffff';
        if (R() < 0.4) { for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x + R() * w, 256 - h * 0.7 + R() * 30, 20 + R() * 20, 0, 7); c.fill(); } c.fillRect(x, 256 - h * 0.6, w, h); }
        else { c.fillRect(x, 256 - h, w, h); c.beginPath(); c.moveTo(x - 8, 256 - h); c.lineTo(x + w / 2, 256 - h - 34); c.lineTo(x + w + 8, 256 - h); c.fill();
          c.fillStyle = '#ffe2a0'; if (R() < 0.45) c.fillRect(x + w * 0.3, 256 - h * 0.65, 11, 14); }
        x += w * 0.9;
      }
    });
    this.townMat = flatMaterial({ color: '#231f4e', map: town, paint: 1 });
    const t = add(new THREE.PlaneGeometry(7.5, 1.9), this.townMat, 0.6, 0.55, WZ - 2.2);
    t.userData.noShadow = true;
    // curtains
    const curtain = paintMaterial({ color: '#d98a5a', id: 27, side: THREE.DoubleSide });
    this.curtains = [];
    for (const [cx, s] of [[wx0 - 0.1, 1], [wx1 + 0.1, -1]]) {
      const geo = new THREE.PlaneGeometry(0.36, 1.62, 30, 20);
      const m = add(geo, curtain, cx, 1.48, WZ + 0.13);
      m.userData.base = geo.attributes.position.array.slice();
      m.userData.side = s;
      this.curtains.push(m);
    }
    const rod = add(new THREE.CylinderGeometry(0.018, 0.018, 2.05, 10), paintMaterial({ color: '#6a4030', id: 28 }), (wx0 + wx1) / 2, 2.32, WZ + 0.13);
    rod.rotation.z = Math.PI / 2;
    this.setCurtains(0, 0);

    // bed (head toward -x)
    this.bed = makeBed();
    this.bed.position.set(-0.55, 0, -1.7);
    g.add(this.bed);
    // crayon drawing taped to the wall
    this.drawing = new THREE.Group();
    this.drawing.position.set(-0.86, 1.36, WZ + 0.008);
    this.drawing.rotation.z = 0.035;
    g.add(this.drawing);
    add(new THREE.PlaneGeometry(0.66, 0.495), paintMaterial({ color: '#ffffff', map: crayonDrawing(), paint: 0, id: 29 }), 0, 0, 0, this.drawing);
    const tape = paintMaterial({ color: '#efd98a', id: 0 });
    for (const [x, y, r] of [[-0.31, 0.23, 0.75], [0.31, 0.23, -0.75], [-0.31, -0.23, -0.75], [0.31, -0.23, 0.75]]) {
      const tp = add(new THREE.PlaneGeometry(0.11, 0.035), tape, x, y, 0.004, this.drawing); tp.rotation.z = r;
    }
    // night stand with a little moon lamp
    const wood = paintMaterial({ color: '#9a5f3c', color2: '#7f4a30', pattern: 4, id: 21 });
    box(0.46, 0.5, 0.42, -1.8, 0.25, -1.93, wood);
    for (const y of [0.17, 0.36]) { box(0.38, 0.15, 0.02, -1.8, y, -1.715, wood); add(new THREE.SphereGeometry(0.022, 12, 8), frame, -1.8, y, -1.695); }
    this.lampMat = flatMaterial({ color: '#ffcf7a', intensity: 1.35, id: 31 });
    add(new THREE.SphereGeometry(0.11, 24, 18), this.lampMat, -1.8, 0.65, -1.92);
    add(new THREE.CylinderGeometry(0.075, 0.09, 0.04, 18), wood, -1.8, 0.52, -1.92);
    this.lampPos = V(-1.68, 0.75, -1.7);
    // shelf with books and a toy rocket
    const shelfX = 1.98;
    box(0.9, 1.45, 0.3, shelfX, 0.73, -2.05, wood, 0.02);
    const R = rnd(31);
    const bookCols = ['#c4524e', '#4f78b8', '#e0a94a', '#5d9a6c', '#8c62a8', '#e8d6b8'];
    for (let row = 0; row < 3; row++) {
      box(0.82, 0.38, 0.04, shelfX, 0.3 + row * 0.44, -1.9, paintMaterial({ color: '#3d2430' }));
      let x = shelfX - 0.38;
      while (x < shelfX + 0.34) {
        const w = 0.035 + R() * 0.045, hh = 0.24 + R() * 0.11;
        const b = box(w, hh, 0.12, x + w / 2, 0.115 + row * 0.44 + hh / 2, -1.86, paintMaterial({ color: bookCols[(R() * bookCols.length) | 0], id: 32 + ((x * 100) | 0) % 3 }), 0.006);
        if (R() < 0.12) b.rotation.z = 0.2;
        x += w + 0.004;
      }
    }
    const rocket = new THREE.Group(); rocket.position.set(shelfX + 0.18, 1.46, -1.98); g.add(rocket);
    add(new THREE.CylinderGeometry(0.06, 0.07, 0.2, 18), paintMaterial({ color: '#e8e4ee', id: 33 }), 0, 0.12, 0, rocket);
    add(new THREE.ConeGeometry(0.062, 0.12, 18), paintMaterial({ color: '#d8483c', id: 34 }), 0, 0.28, 0, rocket);
    for (let i = 0; i < 3; i++) { const f = add(new THREE.BoxGeometry(0.015, 0.1, 0.07), paintMaterial({ color: '#d8483c', id: 35 }), Math.sin(i * 2.1) * 0.08, 0.05, Math.cos(i * 2.1) * 0.08, rocket); f.rotation.y = i * 2.1; }
    // rug
    const rug = add(new THREE.CircleGeometry(0.86, 64), paintMaterial({ color: '#4e77a0', color2: '#dcc9a0', color3: '#b45a64', pattern: 5 }), -0.45, 0.006, -0.72);
    rug.rotation.x = -Math.PI / 2; rug.scale.set(1.1, 0.72, 1);
    // toy blocks and a ball
    for (const [l, c, s, x, y, z, ry] of [['ㅂ', '#d8574a', 0.15, 0.72, 0.075, -1.02, 0.4], ['ㄹ', '#4f86c0', 0.15, 0.9, 0.075, -0.92, -0.2], ['ㅁ', '#5fa070', 0.13, 0.8, 0.215, -0.98, 0.15], ['ㄱ', '#e0a030', 0.12, 1.25, 0.06, -0.55, 0.9]]) {
      const b = toyBlock(l, c, s); b.position.set(x, y, z); b.rotation.y = ry; g.add(b);
    }
    add(new THREE.SphereGeometry(0.11, 32, 24), paintMaterial({ color: '#d8574a', id: 36 }), 1.5, 0.11, -1.2);
    // clock
    const clock = new THREE.Group(); clock.position.set(1.98, 1.98, WZ + 0.03); g.add(clock);
    add(new THREE.CircleGeometry(0.17, 40), paintMaterial({ color: '#f4ecd8', id: 37 }), 0, 0, 0, clock);
    add(new THREE.TorusGeometry(0.17, 0.022, 10, 48), paintMaterial({ color: '#c4524e', id: 38 }), 0, 0, 0, clock);
    this.hands = [add(new THREE.BoxGeometry(0.012, 0.09, 0.004).translate(0, 0.04, 0), flatMaterial({ color: '#2a2030' }), 0, 0, 0.01, clock), add(new THREE.BoxGeometry(0.008, 0.13, 0.004).translate(0, 0.055, 0), flatMaterial({ color: '#2a2030' }), 0, 0, 0.012, clock)];
    this.hands[0].rotation.z = -1.05; this.hands[1].rotation.z = -3.1;
    // paper star mobile over the bed
    this.mobile = new THREE.Group(); this.mobile.position.set(-1.25, 2.12, -1.65); g.add(this.mobile);
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.032 : 0.072; if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r); else star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const sg = new THREE.ShapeGeometry(star);
    const starMat = paintMaterial({ color: '#f4d27a', id: 39, side: THREE.DoubleSide });
    this.stars = [];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const h = new THREE.Group(); h.position.set(Math.cos(a) * 0.24, -0.16 - (i % 3) * 0.09, Math.sin(a) * 0.24);
      add(sg, starMat, 0, 0, 0, h);
      add(new THREE.CylinderGeometry(0.0022, 0.0022, -h.position.y, 5), frame, 0, -h.position.y / 2, 0, h);
      this.mobile.add(h); this.stars.push(h);
    }
    add(new THREE.TorusGeometry(0.24, 0.006, 6, 40), wood, 0, 0, 0, this.mobile).rotation.x = Math.PI / 2;
  }
  setCurtains(t, wind) {
    for (const m of this.curtains) {
      const p = m.geometry.attributes.position, b = m.userData.base, s = m.userData.side;
      for (let i = 0; i < p.count; i++) {
        const x = b[i * 3], y = b[i * 3 + 1];
        const down = (0.81 - y) / 1.62;
        const pinch = 1 - 0.42 * Math.exp(-((y + 0.18) ** 2) / 0.05) * (1 - wind);
        const nx = x * pinch - s * 0.06 * Math.exp(-((y + 0.18) ** 2) / 0.1) * (1 - wind)
          + s * wind * down * down * (0.24 + 0.12 * Math.sin(t * 5.2 + y * 4 + s));
        const z = 0.04 * Math.sin(x * 55) + wind * down * down * (0.16 + 0.09 * Math.sin(t * 6.3 + x * 11 + y * 5));
        p.setXYZ(i, nx, y, z);
      }
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }
  }
  update(t, wind = 0) {
    this.setCurtains(t, wind);
    this.mobile.rotation.y = t * 0.22 + wind * Math.sin(t * 3) * 1.4;
    this.stars.forEach((s, i) => { s.rotation.y = t * (0.5 + i * 0.1); s.rotation.z = wind * 0.5 * Math.sin(t * 4 + i); });
    this.sky.uniforms.uTime.value = t;
  }
}
