// Signed-distance primitives and a surface-nets mesher. Characters are modelled as smooth unions
// of primitives in rest pose, meshed once at load time, then skinned on the CPU.

const len = Math.hypot;

export function ellipsoid(c, r) {
  const [cx, cy, cz] = c, [rx, ry, rz] = r;
  const f = (x, y, z) => {
    const px = x - cx, py = y - cy, pz = z - cz;
    const k0 = len(px / rx, py / ry, pz / rz);
    const k1 = len(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
  f.bc = c; f.br = Math.max(rx, ry, rz);
  return f;
}

export function roundCone(a, b, r1, r2) {
  const [ax, ay, az] = a;
  const bax = b[0] - ax, bay = b[1] - ay, baz = b[2] - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const f = (x, y, z) => {
    const pax = x - ax, pay = y - ay, paz = z - az;
    const yy = pax * bax + pay * bay + paz * baz;
    const zz = yy - l2;
    const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
  f.bc = [ax + bax / 2, ay + bay / 2, az + baz / 2];
  f.br = Math.sqrt(l2) / 2 + Math.max(r1, r2);
  return f;
}

// squash a primitive along a direction (used for ears, cloth, hair locks)
export function flatten(prim, centre, normal, k) {
  const l = len(...normal), n = normal.map((v) => v / l);
  const f = (x, y, z) => {
    const d = (x - centre[0]) * n[0] + (y - centre[1]) * n[1] + (z - centre[2]) * n[2];
    const s = d * (1 / k - 1);
    return prim(x + n[0] * s, y + n[1] * s, z + n[2] * s) * Math.sqrt(k);
  };
  f.bc = prim.bc; f.br = prim.br;
  return f;
}

export function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

// parts: [{ f, bone, k, sub }]  — sub: true carves instead of adding
export function field(parts) {
  return (x, y, z) => {
    let d = 1e3;
    for (const p of parts) {
      const f = p.f, k = p.k ?? 0.03;
      const bx = x - f.bc[0], by = y - f.bc[1], bz = z - f.bc[2];
      if (!p.sub) {
        const lb = Math.sqrt(bx * bx + by * by + bz * bz) - f.br;
        if (lb > d + k) continue;
        d = smin(d, f(x, y, z), k);
      } else d = -smin(-d, f(x, y, z), k);
    }
    return d;
  };
}

export function bounds(parts, pad = 0.05) {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const p of parts) {
    if (p.sub) continue;
    for (let i = 0; i < 3; i++) {
      mn[i] = Math.min(mn[i], p.f.bc[i] - p.f.br - pad);
      mx[i] = Math.max(mx[i], p.f.bc[i] + p.f.br + pad);
    }
  }
  return [mn, mx];
}

// Naive surface nets. Returns { pos: Float32Array, nrm: Float32Array, idx: Uint32Array }.
export function surfaceNets(fn, mn, mx, h) {
  const nx = Math.ceil((mx[0] - mn[0]) / h) + 1, ny = Math.ceil((mx[1] - mn[1]) / h) + 1, nz = Math.ceil((mx[2] - mn[2]) / h) + 1;
  const val = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  // coarse skip: evaluate blocks, fill far blocks with their centre value
  const B = 4;
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const c = fn(mn[0] + (bi + 1.5) * h, mn[1] + (bj + 1.5) * h, mn[2] + (bk + 1.5) * h);
    const far = Math.abs(c) > h * 6;
    for (let k = bk; k < Math.min(bk + B, nz); k++) for (let j = bj; j < Math.min(bj + B, ny); j++) for (let i = bi; i < Math.min(bi + B, nx); i++)
      val[at(i, j, k)] = far ? c : fn(mn[0] + i * h, mn[1] + j * h, mn[2] + k * h);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const verts = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const [a, b, d] = corner[c]; cv[c] = val[at(i + a, j + b, k + d)]; if (cv[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((cv[a] < 0) === (cv[b] < 0)) continue;
      const t = cv[a] / (cv[a] - cv[b]);
      sx += corner[a][0] + t * (corner[b][0] - corner[a][0]);
      sy += corner[a][1] + t * (corner[b][1] - corner[a][1]);
      sz += corner[a][2] + t * (corner[b][2] - corner[a][2]);
      n++;
    }
    vid[at(i, j, k)] = verts.length / 3;
    verts.push(mn[0] + (i + sx / n) * h, mn[1] + (j + sy / n) * h, mn[2] + (k + sz / n) * h);
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[at(i, j, k)] < 0;
    if (s !== (val[at(i + 1, j, k)] < 0)) quad(vid[at(i, j - 1, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j - 1, k)], vid[at(i, j, k)], !s);
    if (s !== (val[at(i, j + 1, k)] < 0)) quad(vid[at(i - 1, j, k - 1)], vid[at(i - 1, j, k)], vid[at(i, j, k - 1)], vid[at(i, j, k)], !s);
    if (s !== (val[at(i, j, k + 1)] < 0)) quad(vid[at(i - 1, j - 1, k)], vid[at(i, j - 1, k)], vid[at(i - 1, j, k)], vid[at(i, j, k)], !s);
  }
  const pos = new Float32Array(verts);
  const nrm = new Float32Array(pos.length);
  const e = h * 0.5;
  for (let v = 0; v < pos.length; v += 3) {
    let x = pos[v], y = pos[v + 1], z = pos[v + 2];
    let gx = fn(x + e, y, z) - fn(x - e, y, z), gy = fn(x, y + e, z) - fn(x, y - e, z), gz = fn(x, y, z + e) - fn(x, y, z - e);
    let l = len(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    const d = Math.max(-h, Math.min(h, fn(x, y, z)));
    pos[v] = x - gx * d; pos[v + 1] = y - gy * d; pos[v + 2] = z - gz * d;
    nrm[v] = gx; nrm[v + 1] = gy; nrm[v + 2] = gz;
  }
  return { pos, nrm, idx: new Uint32Array(idx) };
}

// find the surface along a ray (from outside toward 'from + dir*maxd' reversed): march from inside point outward
export function surfacePoint(fn, from, dir, maxd = 1) {
  const l = len(...dir), d = dir.map((v) => v / l);
  let t = maxd;
  for (let i = 0; i < 400; i++) {
    const p = [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t];
    const s = fn(...p);
    if (s < 0.0004) break;
    t -= Math.max(s * 0.6, 0.0004);
    if (t < 0) break;
  }
  const p = [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t];
  const e = 0.003;
  const n = [fn(p[0] + e, p[1], p[2]) - fn(p[0] - e, p[1], p[2]), fn(p[0], p[1] + e, p[2]) - fn(p[0], p[1] - e, p[2]), fn(p[0], p[1], p[2] + e) - fn(p[0], p[1], p[2] - e)];
  const ln = len(...n) || 1;
  return { p, n: n.map((v) => v / ln) };
}
