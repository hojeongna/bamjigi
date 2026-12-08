// Subtitles and a hand-brushed title, drawn with the 2D canvas and composited in the final pass.
import * as THREE from 'three';
import { hash } from './fx.js';

// strokes of the three syllables in a 100 x 100 box; the flag marks strokes that end in a taper
const GLYPHS = [
  [ // 밤
    [[[11, 6], [10, 28], [10, 50]]], [[[43, 4], [43, 26], [43, 50]]], [[[12, 27], [27, 26], [41, 26]]], [[[11, 48], [27, 47], [44, 46]]],
    [[[68, -2], [69, 30], [67, 60]]], [[[70, 28], [82, 27], [95, 26]], 1],
    [[[22, 63], [23, 80], [23, 97]]], [[[24, 66], [50, 64], [72, 62], [72, 80], [71, 95]]], [[[25, 93], [48, 92], [75, 91]]],
  ],
  [ // 지
    [[[7, 23], [30, 21], [55, 17]]], [[[36, 22], [30, 50], [18, 70], [3, 84]], 1], [[[29, 49], [42, 62], [60, 78]]],
    [[[80, 2], [81, 50], [79, 100]], 1],
  ],
  [ // 기
    [[[7, 21], [30, 19], [51, 16], [52, 28], [43, 55], [28, 73], [10, 86]], 1],
    [[[80, 2], [81, 50], [79, 100]], 1],
  ],
];

function catmull(p, n = 26) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

export class Titles {
  constructor(W, H) {
    this.W = W; this.H = H;
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.ink = document.createElement('canvas'); this.ink.width = W; this.ink.height = H;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.premultiplyAlpha = true; this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
    this.items = [];
  }
  begin() { this.items.length = 0; }
  line(text, alpha, o = {}) { if (alpha > 0.003) this.items.push({ kind: 'line', text, alpha, ...o }); }
  title(progress, alpha, o = {}) { if (alpha > 0.003 && progress > 0) this.items.push({ kind: 'title', progress, alpha, ...o }); }
  end() {
    if (!this.items.length) return null;
    const { g, W, H } = this;
    const s = H / 1080;
    g.clearRect(0, 0, W, H);
    for (const it of this.items) {
      if (it.kind === 'line') {
        g.save();
        g.globalAlpha = it.alpha;
        g.font = `700 ${(it.size ?? 46) * s}px 'Nanum Myeongjo', 'AppleMyungjo'`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if ('letterSpacing' in g) g.letterSpacing = `${2 * s}px`;
        const x = W / 2, y = (it.y ?? 968) * s - (1 - it.alpha) * 6 * s;
        g.shadowColor = 'rgba(8,4,24,0.95)'; g.shadowBlur = 16 * s;
        g.lineWidth = 6 * s; g.strokeStyle = 'rgba(14,8,34,0.55)';
        g.strokeText(it.text, x, y);
        g.fillStyle = it.color ?? '#fff8ec';
        g.fillText(it.text, x, y); g.fillText(it.text, x, y);
        g.restore();
      } else this.brush(it);
    }
    this.tex.needsUpdate = true;
    return this.tex;
  }
  brush(it) {
    const { g, W, H } = this;
    const s = H / 1080;
    const size = (it.size ?? 300) * s;
    const gap = size * 0.1;
    const total = size * 3 + gap * 2;
    const x0 = W * (it.cx ?? 0.5) - total / 2, y0 = H * (it.cy ?? 0.5) - size / 2;
    const k = this.ink.getContext('2d');
    k.clearRect(0, 0, W, H);
    const strokes = [];
    GLYPHS.forEach((glyph, gi) => glyph.forEach((st) => strokes.push({ pts: catmull(st[0]).map(([x, y]) => [x0 + gi * (size + gap) + x / 100 * size, y0 + y / 100 * size]), taper: st[1] })));
    const n = strokes.length;
    strokes.forEach((st, si) => {
      const p = Math.min(1, Math.max(0, it.progress * (n + 1.5) - si) / 1.5);
      if (p <= 0) return;
      const pts = st.pts, m = Math.floor((pts.length - 1) * p);
      const w = size * 0.062;
      for (let i = 0; i <= m; i++) {
        const u = i / (pts.length - 1);
        let r = w * (1.12 - 0.34 * Math.sin(Math.PI * u) + 0.1 * Math.sin(u * 11 + si));
        if (st.taper) r *= 1 - 0.74 * Math.max(0, (u - 0.45) / 0.55) ** 1.4;
        const jx = (hash(si * 91 + i * 0.37) - 0.5) * w * 0.12;
        k.fillStyle = '#fff';
        k.beginPath(); k.arc(pts[i][0] + jx, pts[i][1] + jx * 0.6, r, 0, 7); k.fill();
      }
      // dry-brush bristles trailing off the end
      if (m > 3) {
        const a = pts[m - 3], b = pts[m];
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        const endR = st.taper ? w * 0.32 : w * 0.95;
        k.strokeStyle = '#fff';
        for (let h = 0; h < 7; h++) {
          const o = (h / 6 - 0.5) * 1.8 * endR, len = w * (0.4 + 1.3 * hash(si * 7 + h));
          k.lineWidth = w * 0.09;
          k.beginPath(); k.moveTo(b[0] - dy / l * o, b[1] + dx / l * o); k.lineTo(b[0] - dy / l * o + dx / l * len, b[1] + dx / l * o + dy / l * len); k.stroke();
        }
      }
    });
    // colour the ink with a warm gradient
    k.save();
    k.globalCompositeOperation = 'source-in';
    const gr = k.createLinearGradient(0, y0, 0, y0 + size);
    gr.addColorStop(0, '#fffdf4'); gr.addColorStop(0.55, '#fff0c4'); gr.addColorStop(1, '#ffc766');
    k.fillStyle = gr; k.fillRect(0, 0, W, H);
    k.restore();
    g.save();
    g.globalAlpha = it.alpha;
    g.shadowColor = 'rgba(120,10,30,0.9)'; g.shadowBlur = 0; g.shadowOffsetX = 7 * s * (size / 300 / s); g.shadowOffsetY = g.shadowOffsetX;
    g.drawImage(this.ink, 0, 0);
    g.shadowOffsetX = 0; g.shadowOffsetY = 0; g.shadowColor = 'rgba(255,170,60,0.85)'; g.shadowBlur = 34 * s;
    g.drawImage(this.ink, 0, 0);
    g.restore();
  }
}
