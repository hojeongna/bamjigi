// Cel material for characters, painted material for sets, and small unlit helpers.
// Every material writes the MRT pair: colour (alpha = paint mask) and data (view normal.xy, depth, line id).
import * as THREE from 'three';
import { G, NOISE, LIGHT_GLSL, WORLD_VERT } from './common.js';

const C = (c) => ({ value: new THREE.Color(c) });
const V3 = () => ({ value: new THREE.Vector3() });
const lights = () => {
  const o = {};
  for (const k of ['uKeyDir', 'uKeyColor', 'uShadeTint', 'uRimDir', 'uRimColor', 'uRimAmt', 'uAmbSky', 'uAmbGround', 'uLampPos', 'uLampColor', 'uLampRange',
    'uShadowMap', 'uShadowMatrix', 'uShadowOn', 'uFogColor', 'uFogDensity', 'uTime', 'uWinOn', 'uWinColor', 'uWinRect', 'uWinZ', 'uMoonDir']) o[k] = G[k];
  return o;
};

const OUT = /* glsl */ `
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oData;
`;

// ---------------------------------------------------------------- cel (characters)
const CEL_VERT = /* glsl */ `
attribute vec3 aRest;
attribute vec4 aReg;
attribute float aFace;
varying vec3 vW, vN, vVN, vRest;
varying vec4 vReg;
varying float vDepth, vFace;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vVN = normalize(mat3(viewMatrix) * vN);
  vRest = aRest; vReg = aReg; vFace = aFace;
  vec4 mv = viewMatrix * w;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const CEL_FRAG = /* glsl */ `
${OUT}
${NOISE}
${LIGHT_GLSL}
uniform vec3 uBase, uC1, uC2, uC3, uC4, uEmit, uTintMul;
uniform float uId, uSpec, uFlat, uGlowAmt, uFaceKind, uStars, uDissolve, uShadeMix, uRimMix;
uniform vec3 uShadeOwn, uRimOwn;
// face
uniform vec3 uEyeP[2], uEyeR[2], uEyeU[2], uEyeN[2];
uniform vec2 uEyeSize;
uniform float uOpen, uMood, uTilt, uEyeGlow, uMouthOpen, uSmile, uBrow, uBlush, uTear;
uniform float uGrizzle, uAge, uHair, uWipeSide, uOneEye, uCrayon, uSelf, uMotif;
uniform vec2 uLook;
uniform vec4 uWipe;
uniform vec3 uIris, uIris2, uMouthP, uLidColor;
varying vec3 vW, vN, vVN, vRest;
varying vec4 vReg;
varying float vDepth, vFace;

float aa(float d){ float w = fwidth(d) * 0.8 + 1e-6; return 1.0 - smoothstep(-w, w, d); }
// face features: the footprint is capped, because derivatives are garbage where a pixel quad straddles an early return
float gFoot;
float aaF(float d){ float w = min(fwidth(d) * 0.8, gFoot) + 1e-6; return 1.0 - smoothstep(-w, w, d); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }

// the wet track under her eye, open or shut
void tearTrack(float side, float x, float y, float rx, float ry, float top, inout vec3 base, inout float unlit){
  if(uFaceKind > 1.5 && uTear > 0.0){
    vec2 a0 = vec2(side * rx * 0.25, -ry * top), a1 = vec2(side * rx * 0.55, -ry * (top + 0.05 + 2.1 * uTear));
    float d = seg(vec2(x, y), a0, a1) - rx * 0.07;
    float drop = length((vec2(x, y) - a1) * vec2(1.25, 1.0)) - rx * 0.16;
    float sm = aaF(min(d, drop));
    base = mix(base, vec3(0.62, 0.8, 1.0), sm * 0.62); unlit = max(unlit, sm * 0.25);
    float spark = aaF(length(vec2(x, y) - a1 - vec2(-rx * 0.05, rx * 0.05)) - rx * 0.04);
    base = mix(base, vec3(1.0), spark); unlit = max(unlit, spark * 0.6);
  }
}

void eye(int i, inout vec3 base, inout vec3 emit, inout float unlit){
  vec3 q = vRest - uEyeP[i];
  float rx = uEyeSize.x, ry = uEyeSize.y;
  float x = dot(q, uEyeR[i]), y = dot(q, uEyeU[i]), z = dot(q, uEyeN[i]);
  if(abs(z) > rx * 1.3 || length(vec2(x, y)) > ry * 3.2) return;
  float side = (i == 0) ? 1.0 : -1.0;       // +x is the character's left
  float inner = -x * side / rx;              // positive toward the nose
  vec3 line = vec3(0.11, 0.07, 0.09);
  // eyebrow stroke (child / expressions)
  if(uBrow != 0.0){
    float by = ry * 1.75 - uBrow * 0.35 * ry * inner + abs(uBrow) * ry * 0.05 - x * x / (rx * 5.0);
    float db = seg(vec2(x, y), vec2(-rx * 0.8, by), vec2(rx * 0.8, by)) - ry * 0.085;
    db = abs(y - by) - ry * 0.09; db = max(db, abs(x) - rx * 0.85);
    float m = aaF(db); base = mix(base, uLidColor * 0.55, m); unlit = max(unlit, m * 0.5);
  }
  if(uAge > 0.0){
    // bag under the eye and the fold above it
    float xx = x / rx;
    float bag = max(abs(y - (-ry * 1.62 + ry * 0.42 * xx * xx)) - ry * 0.1 * (1.0 - 0.5 * xx * xx), abs(x) - rx * 1.05);
    float fold = max(abs(y - (ry * 1.62 - ry * 0.38 * xx * xx + ry * 0.16 * inner)) - ry * 0.1 * (1.0 - 0.5 * xx * xx), abs(x) - rx * 1.12);
    float m = max(aaF(bag), aaF(fold)) * 0.62; base = mix(base, line, m); unlit = max(unlit, m * 0.6);
  }
  if(uMood > 0.5 && uMood < 3.5){
    // closed eyes: 1 = sleeping (U curve), 2 = happy (arch), 3 = squeezed shut, crying
    float k = (uMood < 1.5) ? 1.0 : -1.0;
    float xx = x / rx;
    float cy = k * (xx * xx - 0.55) * ry * 0.48;
    if(uMood > 2.5) cy = (xx * xx - 0.5) * ry * 0.2 + inner * ry * 0.46;
    float d = abs(y - cy) - ry * 0.14 * (1.0 - 0.45 * xx * xx);
    d = max(d, abs(x) - rx * 1.08);
    float m = aaF(d); base = mix(base, line, m); unlit = max(unlit, m);
    // lash flick
    float f = seg(vec2(x, y), vec2(-side * rx * -0.95, k * 0.22 * ry), vec2(side * rx * 1.28, k * 0.22 * ry - k * ry * 0.18)) - ry * 0.06;
    float fm = aaF(f); base = mix(base, line, fm); unlit = max(unlit, fm);
    tearTrack(side, x, y, rx, ry, 0.3, base, unlit);
    return;
  }
  float e = (length(vec2(x / rx, y / ry)) - 1.0) * min(rx, ry);
  float lidY = mix(-ry * 1.05, ry * 1.12, uOpen) - uTilt * inner * ry * 0.62 - (x * x / (rx * rx)) * ry * 0.18;
  float inside = max(e, y - lidY);
  if(uAge > 0.0){
    float lm2 = aaF(max(e - ry * 0.1, lidY - y));        // the slack lid that hides the top of the eye
    base = mix(base, base * vec3(0.76, 0.7, 0.7), lm2);
  }
  // socket line / upper lash
  float lash = max(abs(y - lidY) - ry * 0.13, e - ry * 0.16);
  float ring = max(abs(e) - ry * 0.07, y - lidY);
  if(aaF(inside) > 0.0){
    vec2 ip = vec2(x / rx, y / ry) - vec2(uLook.x * side, uLook.y) * 0.3 * vec2(side, 1.0);
    vec3 col = mix(uIris, uIris2, smoothstep(0.35, -0.85, ip.y));
    float pup = length(ip * vec2(1.35, 1.1) - vec2(0.0, 0.05)) - 0.52;
    col = mix(col, line * 0.6, aaF(pup * rx) * (1.0 - uEyeGlow * 0.15));
    col *= 1.0 - 0.45 * smoothstep(0.1, 0.9, ip.y + (lidY < ry ? 0.45 : 0.0));
    // catch lights
    col = mix(col, vec3(0.5, 0.56, 0.66), uAge * 0.24 * max(0.0, 1.0 - length(ip)));   // a little clouded
    float soft = uFaceKind > 1.5 ? 0.06 : 0.0;
    float h1 = length((ip - vec2(0.3, 0.34)) * vec2(1.0, 1.15)) - 0.25 + uAge * 0.15 + soft;
    float h2 = length(ip - vec2(-0.34, -0.38)) - 0.12 + uAge * 0.05 + soft;
    float hl = max(aaF(h1 * rx), aaF(h2 * rx));
    if(uTear > 0.0){
      float h3 = length(ip - vec2(0.05, -0.62 + 0.05 * sin(uTime * 9.0))) - 0.2 * uTear;
      hl = max(hl, aaF(h3 * rx) * 0.85);
    }
    col = mix(col, vec3(1.06), hl);
    float m = aaF(inside);
    base = mix(base, col, m); unlit = max(unlit, m);
    emit += uIris2 * uEyeGlow * 0.75 * m * (1.0 - 0.92 * aaF(pup * rx)) * (1.0 - hl);
  }
  float lm = max(aaF(lash), aaF(ring) * (uFaceKind > 1.5 ? 0.28 : 0.75));
  if(uOpen > 0.02){ base = mix(base, line, lm); unlit = max(unlit, lm); }
  // outer lash tip
  float tip = seg(vec2(x, y), vec2(side * rx * 0.82, lidY - ry * 0.12), vec2(side * rx * 1.3, lidY - ry * 0.02)) - ry * 0.065;
  float tm = aaF(tip); base = mix(base, line, tm); unlit = max(unlit, tm);
  tearTrack(side, x, y, rx, ry, 0.95, base, unlit);
}

void mouthDog(inout vec3 base, inout float unlit){
  vec3 q = vRest - uMouthP;                 // point just under the nose
  if(q.z < -0.085 || abs(q.x) > 0.07 || abs(q.y) > 0.06) return;
  vec3 line = vec3(0.16, 0.09, 0.09);
  float d = 1e3;
  if(q.z > -0.04){
    d = seg(q.xy, vec2(0.0, 0.004), vec2(0.0, -0.012)) - 0.0022;
    float ax = abs(q.x);
    float cy = -0.012 - 0.0075 * sin(clamp(ax / 0.034, 0.0, 1.0) * 3.14159) + uSmile * 0.012 * smoothstep(0.012, 0.036, ax);
    d = min(d, max(abs(q.y - cy) - 0.0021, ax - 0.036));
  }
  // whisker dots
  for(int i = 0; i < 3; i++){
    vec2 c = vec2(0.022 + 0.007 * float(i), 0.006 + 0.006 * float(i == 1 ? 1 : 0) - 0.002 * float(i));
    d = min(d, length(vec2(abs(q.x), q.y) - c) - 0.0021 * step(-0.045, q.z));
  }
  float m = aaF(d); base = mix(base, line, m); unlit = max(unlit, m * 0.8);
}

void mouthChild(inout vec3 base, inout float unlit){
  vec3 q = vRest - uMouthP;
  if(abs(q.z) > 0.05 || abs(q.x) > 0.07 || abs(q.y) > 0.05) return;
  vec3 line = vec3(0.34, 0.13, 0.14);
  vec2 np = q.xy - vec2(0.002, 0.0195);
  base *= 1.0 - vec3(0.1, 0.2, 0.2) * aaF((length(np * vec2(1.0, 2.1)) - 0.0068));
  float xx = q.x / 0.022;
  float cy = uSmile * (xx * xx - 0.5) * 0.009;
  float d;
  if(uMouthOpen > 0.02){
    float top = cy + 0.003, bot = cy - uMouthOpen * 0.026 * max(0.0, 1.0 - xx * xx * 0.8);
    d = max(max(q.y - top, bot - q.y), abs(q.x) - 0.02);
    float m = aaF(d); base = mix(base, vec3(0.42, 0.12, 0.16), m); unlit = max(unlit, m);
    float t = max(d, -(q.y - bot - uMouthOpen * 0.009)); float tm = aaF(t); base = mix(base, vec3(0.92, 0.45, 0.46), tm);
    d = abs(d) - 0.0014;
  } else d = max(abs(q.y - cy) - 0.0019 * (1.0 - 0.4 * xx * xx), abs(q.x) - 0.022);
  float m = aaF(d); base = mix(base, line, m); unlit = max(unlit, m);
}

void main(){
  gFoot = length(fwidth(vRest)) * 1.2;
  if(uDissolve > 0.0 && vnoise3(vRest * 22.0 + uTime * 0.3) < uDissolve) discard;
  float wipeEdge = 0.0;
  if(uWipeSide != 0.0){
    float s = (length(vW - uWipe.xyz) - uWipe.w) * uWipeSide + (vnoise3(vRest * 26.0) - 0.5) * 0.12;
    if(s < 0.0) discard;
    wipeEdge = 1.0 - smoothstep(0.0, 0.22, s);
  }
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  vec3 base = uBase;
  if(uCrayon > 0.0){
    // wax-crayon hatching, the way a child colours in
    vec3 q = vRest;
    float s1 = vnoise(vec2((q.x + q.y * 0.9 + q.z * 0.75) * 190.0, (q.y - q.x * 0.6 - q.z * 0.5) * 26.0));
    float s2 = vnoise(vec2((q.y - q.z + q.x) * 90.0, (q.z + q.y) * 40.0) + 17.0);
    base = mix(base, vec3(1.0, 0.94, 0.86), uCrayon * 0.55 * smoothstep(0.62, 0.82, s1));
    base *= 1.0 - uCrayon * 0.2 * smoothstep(0.58, 0.8, s2);
  }
  base = mix(base, uC1, aa(vReg.x));
  base = mix(base, uC2, aa(vReg.y));
  // thin strands lying along the coat (a skewed, stretched noise, so no square blotches up close)
  vec3 hs = vec3(vRest.x * 0.8 + vRest.y * 0.6, vRest.y * 0.8 - vRest.x * 0.6, vRest.z + vRest.y * 0.7);
  float hairs = uGrizzle > 0.0 ? 0.65 * vnoise3(hs * vec3(520.0, 520.0, 80.0)) + 0.35 * vnoise3(hs.yxz * vec3(290.0, 290.0, 55.0) + 4.0) : 0.0;
  base = mix(base, uC3, uGrizzle > 0.0 ? 1.0 - smoothstep(-0.008, 0.008, vReg.z + (hairs - 0.5) * 0.022) : aa(vReg.z));
  if(uGrizzle > 0.0){
    // white hairs creeping out from the muzzle, and salt through the coat
    float halo = 1.0 - smoothstep(0.0, 0.07, vReg.z);
    base = mix(base, uC3, uGrizzle * halo * 0.8 * smoothstep(0.34, 0.66, hairs));
    base = mix(base, uC3, uGrizzle * 0.26 * smoothstep(0.55, 0.74, vnoise3(hs * vec3(240.0, 240.0, 48.0) + 9.0)));
  }
  if(uHair > 0.0){
    // strands falling from the crown
    float n = vnoise(vec2(atan(vRest.x, vRest.z + 0.02) * 24.0, vRest.y * 11.0));
    float n2 = vnoise(vec2(atan(vRest.x, vRest.z + 0.02) * 53.0 + 11.0, vRest.y * 22.0));
    base *= 1.0 - 0.3 * smoothstep(0.56, 0.72, n) + 0.22 * smoothstep(0.66, 0.84, n2);
  }
  base = mix(base, uC4, aa(vReg.w));
  vec3 emit = uEmit;
  float unlit = 0.0;
  if(uStars > 0.5 && vReg.x > 0.002){
    // little stars on pyjamas
    float dense = step(1.5, uStars);               // 2: the same stars, closer together, on the armour
    vec3 g = vRest * mix(17.0, 23.0, dense);
    vec3 id = floor(g); vec3 f = fract(g) - 0.5;
    if(hash13(id) > mix(0.72, 0.45, dense)){
      vec2 p = (abs(N.y) > 0.65) ? f.xz : ((abs(N.z) > 0.5) ? f.xy : f.zy);
      float a = atan(p.y, p.x), r = length(p);
      float st = r - mix(0.17, 0.24, dense) * (0.65 + 0.35 * cos(a * 5.0 - 1.5708));
      base = mix(base, vec3(1.0, 0.88, 0.5), aa(st / 17.0));
    }
  }
  if(uMotif > 0.5){
    // hearts and stars drawn along the long scarf (vRest = length 0..1, across -1..1)
    float cell = vRest.x * 9.0;
    float k = floor(cell);
    vec2 p = vec2((fract(cell) - 0.5) * 2.4, vRest.y * 1.5);
    float d;
    if(mod(k, 2.0) < 0.5){
      vec2 h = vec2(p.y, -p.x) * 1.35; h.y += 0.1;
      float a = h.x * h.x + h.y * h.y - 0.55;
      d = (a * a * a - h.x * h.x * h.y * h.y * h.y) * 2.0;
    } else d = length(p) - 0.62 * (0.7 + 0.3 * cos(atan(p.y, p.x) * 5.0));
    if(k > 0.5) base = mix(base, vec3(1.0, 0.86, 0.42), aa(d));
  }
  if(uFaceKind > 0.5 && vFace > 0.5){
    if(uBlush > 0.0){
      for(int i = 0; i < 2; i++){
        vec3 c = uEyeP[i] - uEyeU[i] * uEyeSize.y * 1.55 + uEyeR[i] * (i == 0 ? 1.0 : -1.0) * uEyeSize.x * 0.45;
        vec3 q = vRest - c;
        float r = length(vec2(dot(q, uEyeR[i]) / (uEyeSize.x * 1.05), dot(q, uEyeU[i]) / (uEyeSize.y * 0.5)));
        base = mix(base, vec3(1.0, 0.52, 0.5), uBlush * smoothstep(1.15, 0.35, r) * step(abs(dot(q, uEyeN[i])), 0.05));
      }
    }
    // an eye seen edge-on must not poke out past the muzzle
    float seen = smoothstep(0.13, 0.34, dot(N, V));
    vec3 b0 = base, e0 = emit; float u0 = unlit;
    eye(0, base, emit, unlit);
    if(uOneEye < 0.5) eye(1, base, emit, unlit);
    base = mix(b0, base, seen); emit = mix(e0, emit, seen); unlit = mix(u0, unlit, seen);
    if(uFaceKind < 1.5) mouthDog(base, unlit); else mouthChild(base, unlit);
  }
  float ndl = dot(N, uKeyDir);
  float sh = shadowAt(vW, N);
  float lit = smoothstep(-0.02, 0.05, ndl - 0.06) * sh;
  vec3 shade = base * mix(uShadeTint, uShadeOwn, uShadeMix);
  vec3 bright = base * uKeyColor;
  vec3 col = mix(shade, bright, lit);
  // third tone: deepest core shadow
  col *= mix(0.86, 1.0, smoothstep(-0.55, -0.45, ndl));
  // lamp: warm second light with a hard edge
  vec3 ld = uLampPos - vW;
  float dist = length(ld);
  float att = clamp(1.0 - dist / uLampRange, 0.0, 1.0);
  float lamp = smoothstep(0.05, 0.16, dot(N, ld / max(dist, 1e-4))) * att;
  col += base * uLampColor * lamp;
  // rim light
  float fr = 1.0 - max(dot(N, V), 0.0);
  float rim = smoothstep(0.58, 0.66, fr) * smoothstep(-0.15, 0.35, dot(N, uRimDir));
  vec3 rimC = mix(uRimColor, uRimOwn, uRimMix);
  col += rimC * rim * uRimAmt;
  // glossy highlight
  if(uSpec > 0.0){
    vec3 H = normalize(uKeyDir + V);
    col += uSpec * smoothstep(0.965, 0.975, dot(N, H)) * sh;
  }
  col = mix(col, base, uFlat);
  col = mix(col, base * mix(vec3(1.0), uKeyColor, 0.35), unlit * 0.8);
  // inner glow (spirit form): brighten toward the silhouette
  col += uGlowAmt * (rimC * pow(fr, 2.2) * 1.3);
  col += base * uSelf;
  col = col * uTintMul + emit + vec3(1.5, 1.05, 0.45) * wipeEdge;
  float fog = 1.0 - exp(-uFogDensity * max(vDepth - 2.0, 0.0));
  col = mix(col, uFogColor, fog);
  oColor = vec4(col, 0.0);
  vec3 vn = normalize(vVN); if(!gl_FrontFacing) vn = -vn;
  oData = vec4(vn.xy * 0.5 + 0.5, vDepth, uId);
}
`;

export function celMaterial(o = {}) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: CEL_VERT,
    fragmentShader: CEL_FRAG,
    side: o.side ?? THREE.FrontSide,
    uniforms: {
      ...lights(),
      uBase: C(o.base ?? '#cccccc'), uC1: C(o.c1 ?? o.base ?? '#cccccc'), uC2: C(o.c2 ?? o.base ?? '#cccccc'),
      uC3: C(o.c3 ?? o.base ?? '#cccccc'), uC4: C(o.c4 ?? o.base ?? '#cccccc'),
      uEmit: C('#000000'), uTintMul: C('#ffffff'),
      uId: { value: o.id ?? 1 }, uSpec: { value: o.spec ?? 0 }, uFlat: { value: o.flat ?? 0 }, uGlowAmt: { value: 0 },
      uFaceKind: { value: o.faceKind ?? 0 }, uStars: { value: o.stars ?? 0 }, uDissolve: { value: 0 },
      uShadeMix: { value: 0 }, uRimMix: { value: 0 }, uShadeOwn: C('#e8765a'), uRimOwn: C('#fff2c8'),
      uEyeP: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uEyeR: { value: [new THREE.Vector3(), new THREE.Vector3()] },
      uEyeU: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uEyeN: { value: [new THREE.Vector3(), new THREE.Vector3()] },
      uEyeSize: { value: new THREE.Vector2(0.02, 0.025) },
      uOpen: { value: 1 }, uMood: { value: 0 }, uTilt: { value: 0 }, uEyeGlow: { value: 0 }, uMouthOpen: { value: 0 }, uSmile: { value: 0 },
      uBrow: { value: 0 }, uBlush: { value: 0 }, uTear: { value: 0 },
      uIris: C('#3a1f16'), uIris2: C('#9a5a24'), uMouthP: V3(), uLidColor: C('#5a3420'),
      uGrizzle: { value: 0 }, uOneEye: { value: 0 }, uCrayon: { value: 0 }, uSelf: { value: 0 }, uMotif: { value: 0 }, uAge: { value: 0 }, uHair: { value: 0 }, uLook: { value: new THREE.Vector2() }, uWipe: { value: new THREE.Vector4() }, uWipeSide: { value: 0 },
    },
  });
  return m;
}

// ---------------------------------------------------------------- painted sets
const PAINT_FRAG = /* glsl */ `
${OUT}
${NOISE}
${LIGHT_GLSL}
uniform vec3 uColor, uColor2, uColor3, uEmit;
uniform float uPattern, uScale, uId, uPaint, uWinOn, uWinZ, uAlphaTest, uUseMap, uVC;
uniform vec3 uWinColor, uMoonDir;
uniform vec4 uWinRect;
uniform sampler2D tMap;
varying vec3 vW, vN, vVN;
varying vec2 vUv;
varying float vDepth;
void main(){
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N = -N;
  vec3 base = uColor;
  vec3 p = vW * uScale;
  vec2 q = abs(N.y) > 0.6 ? p.xz : (abs(N.x) > 0.6 ? p.zy : p.xy);
  int pat = int(uPattern + 0.5);
  if(pat == 1){            // wooden floor boards
    float row = floor(q.x / 0.24);
    float len = q.y / 1.3 + hash12(vec2(row, 1.0)) * 3.0;
    float tone = hash12(vec2(row, floor(len)));
    base = mix(uColor, uColor2, tone);
    base *= 0.9 + 0.2 * vnoise(vec2(q.x * 60.0, q.y * 4.0 + row * 7.0));
    float gap = min(abs(fract(q.x / 0.24 + 0.5) - 0.5) * 0.24, abs(fract(len + 0.5) - 0.5) * 1.3);
    base = mix(uColor3, base, smoothstep(0.002, 0.008, gap));
  } else if(pat == 2){     // wallpaper: soft stripes and tiny stars, wainscot below
    float s = smoothstep(0.46, 0.5, abs(fract(q.x / 0.3) - 0.5) + 0.25);
    base = mix(uColor, uColor2, s * 0.6);
    vec2 g = q / vec2(0.3, 0.26); vec2 id = floor(g); vec2 f = fract(g) - vec2(0.5 + 0.0, 0.5);
    f.y += 0.18 * mod(id.x, 2.0);
    float a = atan(f.y, f.x), r = length(f * vec2(1.0, 0.87));
    base = mix(base, uColor3, 1.0 - smoothstep(0.085, 0.1, r / (0.65 + 0.35 * cos(a * 5.0 - 1.5708))));
    if(vW.y < 0.62){ base = uColor2 * (0.92 + 0.08 * step(0.012, abs(fract(q.x / 0.22) - 0.5) * 0.22)); }
    if(abs(vW.y - 0.635) < 0.02) base = uColor3 * 0.85;
  } else if(pat == 3){     // patchwork quilt
    vec2 g = vUv * vec2(6.0, 8.0);
    vec2 id = floor(g), f = fract(g);
    float h = hash12(id);
    base = h < 0.4 ? uColor : (h < 0.72 ? uColor2 : uColor3);
    if(h > 0.72) base *= 1.0 + 0.12 * step(0.5, fract(f.x * 4.0));
    if(h < 0.16) base *= 1.0 + 0.25 * (1.0 - smoothstep(0.1, 0.13, length(fract(f * 3.0) - 0.5)));
    float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    base *= 0.8 + 0.2 * smoothstep(0.0, 0.09, edge);
    float st = step(abs(edge - 0.07), 0.008) * step(0.45, fract((f.x + f.y) * 9.0));
    base = mix(base, vec3(0.95, 0.9, 0.8), st);
  } else if(pat == 4){     // wood grain
    base = mix(uColor, uColor2, smoothstep(0.3, 0.7, vnoise(vec2(q.x * 3.0, q.y * 38.0) + vnoise(q * 4.0) * 3.0)));
  } else if(pat == 5){     // rug rings
    float r = length(vUv - 0.5) * 2.0;
    base = r > 0.86 ? uColor2 : (r > 0.72 ? uColor3 : (r > 0.3 ? uColor : uColor2));
    base *= 0.92 + 0.16 * vnoise(q * 90.0);
  } else {
    base *= 0.94 + 0.12 * vnoise(q * 3.0) + 0.04 * vnoise(q * 23.0);
  }
  if(uVC > 0.5) base *= uColor2;
  float alpha = 1.0;
  if(uUseMap > 0.5){
    vec4 t = texture(tMap, vUv);
    if(t.a < uAlphaTest) discard;
    base = base * t.rgb;
  }
  float ndl = dot(N, uKeyDir);
  float sh = shadowAt(vW, N);
  float lit = smoothstep(-0.08, 0.28, ndl) * sh;
  vec3 amb = mix(uAmbGround, uAmbSky, N.y * 0.5 + 0.5);
  vec3 col = base * (amb + uKeyColor * lit * 0.75);
  vec3 ld = uLampPos - vW;
  float dist = length(ld);
  float att = pow(clamp(1.0 - dist / uLampRange, 0.0, 1.0), 1.6);
  col += base * uLampColor * att * (0.35 + 0.65 * clamp(dot(N, ld / max(dist, 1e-4)), 0.0, 1.0)) * 1.3;
  if(uWinOn > 0.0 && uMoonDir.z < -0.05){
    float t = (uWinZ - vW.z) / uMoonDir.z;
    if(t > 0.02){
      vec3 h = vW + uMoonDir * t;
      float wx = smoothstep(-0.02, 0.02, min(h.x - uWinRect.x, uWinRect.y - h.x));
      float wy = smoothstep(-0.02, 0.02, min(h.y - uWinRect.z, uWinRect.w - h.y));
      float mx = smoothstep(0.018, 0.03, abs(h.x - 0.5 * (uWinRect.x + uWinRect.y)));
      float my = smoothstep(0.018, 0.03, abs(h.y - 0.5 * (uWinRect.z + uWinRect.w)));
      col += uWinColor * (base * 0.8 + 0.12) * wx * wy * mx * my * uWinOn * smoothstep(-0.1, 0.2, dot(N, uMoonDir));
    }
  }
  col += uEmit * base;
  float fog = 1.0 - exp(-uFogDensity * max(vDepth - 2.0, 0.0));
  col = mix(col, uFogColor, fog);
  oColor = vec4(col, uPaint);
  vec3 vn = normalize(vVN); if(!gl_FrontFacing) vn = -vn;
  oData = vec4(vn.xy * 0.5 + 0.5, vDepth, uId);
}
`;

export function paintMaterial(o = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: WORLD_VERT, fragmentShader: PAINT_FRAG,
    side: o.side ?? THREE.FrontSide,
    uniforms: {
      ...lights(),
      uColor: C(o.color ?? '#888888'), uColor2: C(o.color2 ?? o.color ?? '#888888'), uColor3: C(o.color3 ?? o.color ?? '#888888'),
      uEmit: C(o.emit ?? '#000000'), uPattern: { value: o.pattern ?? 0 }, uScale: { value: o.scale ?? 1 }, uId: { value: o.id ?? 0 },
      uPaint: { value: o.paint ?? 1 }, uAlphaTest: { value: 0.5 }, uUseMap: { value: o.map ? 1 : 0 }, tMap: { value: o.map ?? null }, uVC: { value: 0 },
    },
  });
}

// ---------------------------------------------------------------- unlit (glows, eyes of monsters, props)
export function flatMaterial(o = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: WORLD_VERT, side: o.side ?? THREE.FrontSide,
    fragmentShader: /* glsl */ `
      ${OUT}
      uniform vec3 uColor; uniform float uInt, uId, uPaint, uUseMap; uniform sampler2D tMap;
      varying vec3 vW, vN, vVN; varying vec2 vUv; varying float vDepth;
      void main(){
        vec3 c = uColor;
        if(uUseMap > 0.5){ vec4 t = texture(tMap, vUv); if(t.a < 0.5) discard; c *= t.rgb; }
        oColor = vec4(c * uInt, uPaint);
        oData = vec4(normalize(vVN).xy * 0.5 + 0.5, vDepth, uId);
      }`,
    uniforms: { uColor: C(o.color ?? '#ffffff'), uInt: { value: o.intensity ?? 1 }, uId: { value: o.id ?? 0 }, uPaint: { value: o.paint ?? 0 }, uUseMap: { value: o.map ? 1 : 0 }, tMap: { value: o.map ?? null } },
  });
}
export { OUT };
