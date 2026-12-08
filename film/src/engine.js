// Render pipeline: shadow -> main MRT (colour + normal/depth/id) -> paint -> ink -> FX -> bloom -> final grade.
// The pass structure and render-target setup, the Kuwahara paint filter, the ink-edge pass and the base
// grade chain are adapted from sunshower by 0xCodez (MIT License, Copyright (c) 2026 Beyond Dev) — full notice in CREDITS.md.
import * as THREE from 'three';
import { G, NOISE } from './common.js';

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// generalised anisotropic Kuwahara, adapted from sunshower (MIT)
const PAINT_FS = /* glsl */ `
uniform sampler2D tColor, tData;
uniform vec2 uRes;
uniform float uRadius, uS;
varying vec2 vUv;
out vec4 o;
${NOISE}
void main(){
  vec4 c0 = texture(tColor, vUv);
  if(c0.a < 0.5 || uRadius < 0.05){ o = vec4(c0.rgb, 0.0); return; }
  vec2 px = 1.0 / uRes;
  vec2 fc = gl_FragCoord.xy / uS;
  float ang = (fbm2(fc / 140.0) - 0.5) * 3.2 + 0.4;
  vec2 dA = vec2(cos(ang), sin(ang)), dB = vec2(-dA.y, dA.x);
  float depth = texture(tData, vUv).b;
  float rad = uRadius * mix(1.0, 0.55, smoothstep(6.0, 60.0, depth)) * uS;
  vec3 m[8]; vec3 s[8]; float n[8];
  for(int k = 0; k < 8; k++){ m[k] = c0.rgb; s[k] = c0.rgb * c0.rgb; n[k] = 1.0; }
  for(int r = 1; r <= 3; r++){
    float rr = rad * float(r) / 3.0;
    for(int k = 0; k < 16; k++){
      float a = float(k) * 0.39269908 + (r == 2 ? 0.19634954 : 0.0);
      vec2 off = (dA * cos(a) * 1.45 + dB * sin(a) * 0.8) * rr;
      vec4 t = texture(tColor, vUv + off * px);
      vec3 tc = t.rgb * t.a, tq = t.rgb * t.rgb * t.a;
      if(k / 2 * 2 == k){
        int i0 = k / 2;
        m[i0] += tc; s[i0] += tq; n[i0] += t.a;
      } else {
        int i0 = (k - 1) / 2, i1 = ((k + 1) / 2) % 8;
        m[i0] += tc * 0.5; s[i0] += tq * 0.5; n[i0] += t.a * 0.5;
        m[i1] += tc * 0.5; s[i1] += tq * 0.5; n[i1] += t.a * 0.5;
      }
    }
  }
  vec3 acc = vec3(0.0); float wsum = 0.0;
  for(int k = 0; k < 8; k++){
    vec3 mu = m[k] / n[k];
    vec3 v = abs(s[k] / n[k] - mu * mu);
    float sd = sqrt(v.r + v.g + v.b);
    float w = 1.0 / (1.0 + pow(sd * 22.0, 8.0));
    acc += mu * w; wsum += w;
  }
  vec3 col = wsum > 1e-5 ? acc / wsum : c0.rgb;
  mat2 R = mat2(dA.x, dA.y, dB.x, dB.y);
  vec2 sp = R * fc;
  float bristle = vnoise(vec2(sp.x / 26.0, sp.y / 2.2));
  float paper = vnoise(fc / 2.5) * 0.5 + vnoise(fc / 9.0) * 0.5;
  col *= 0.97 + 0.06 * bristle;
  col *= 0.985 + 0.03 * paper;
  o = vec4(col, 1.0);
}
`;

// ink lines on cel pixels (id > 0), adapted from sunshower (MIT)
const INK_FS = /* glsl */ `
uniform sampler2D tColor, tData;
uniform vec2 uRes;
uniform float uS, uWidth, uSeed;
uniform vec3 uInk;
varying vec2 vUv;
out vec4 o;
${NOISE}
bool inked(float id){ return id > 0.5 && id < 99.5; }
vec3 nrm(vec4 d){ vec2 xy = d.rg * 2.0 - 1.0; return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy)))); }
float edgeAt(vec2 uv, vec4 dC, vec3 nC, float w){
  vec2 px = w / uRes;
  float e = 0.0;
  for(int k = 0; k < 8; k++){
    float a = float(k) * 0.78539816;
    vec4 dN = texture(tData, uv + vec2(cos(a), sin(a)) * px);
    bool cC = inked(dC.a), cN = inked(dN.a);
    if(!cC && !cN) continue;
    float ee = 0.0;
    if(abs(dN.a - dC.a) > 0.5){
      if(cC && cN) ee = (abs(dN.a - dC.a) > 0.5) ? 1.0 : 0.0;
      else if(cC) ee = (dC.b < dN.b + 0.5) ? 1.0 : 0.0;
      else ee = (dN.b < dC.b + 0.5) ? 1.0 : 0.0;
    } else {
      float rel = abs(dN.b - dC.b) / max(min(dN.b, dC.b), 0.01);
      ee = smoothstep(0.018, 0.045, rel);
      float nd = dot(nC, nrm(dN));
      ee = max(ee, smoothstep(0.55, 0.3, nd) * 0.7);
    }
    e = max(e, ee);
  }
  return e;
}
void main(){
  vec4 col = texture(tColor, vUv);
  vec4 dC = texture(tData, vUv);
  vec3 nC = nrm(dC);
  vec2 fc = gl_FragCoord.xy / uS;
  float press = 0.72 + 0.56 * vnoise(fc / 34.0 + uSeed * 7.0);
  float w = uWidth * uS * press;
  float e = 0.5 * edgeAt(vUv, dC, nC, w) + 0.5 * edgeAt(vUv, dC, nC, w * 0.55);
  float alpha = e * (0.84 + 0.16 * vnoise(fc / 7.0 + uSeed));
  vec3 ink = mix(uInk, col.rgb * 0.28, 0.35);
  o = vec4(mix(col.rgb, ink, clamp(alpha, 0.0, 1.0)), 1.0);
}
`;

// 13-tap downsample / tent upsample bloom
const DOWN_FS = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 uTexel;
uniform float uThreshold, uFirst;
varying vec2 vUv;
out vec4 o;
vec3 s(float x, float y){ return texture(tColor, vUv + uTexel * vec2(x, y)).rgb; }
void main(){
  vec3 c = s(0.,0.) * 0.125
    + (s(-1.,1.) + s(1.,1.) + s(-1.,-1.) + s(1.,-1.)) * 0.125
    + (s(-2.,2.) + s(2.,2.) + s(-2.,-2.) + s(2.,-2.)) * 0.03125
    + (s(0.,2.) + s(-2.,0.) + s(2.,0.) + s(0.,-2.)) * 0.0625;
  if(uFirst > 0.5){
    c = min(max(c, 0.0), vec3(12.0));
    float l = max(c.r, max(c.g, c.b));
    c *= smoothstep(uThreshold, uThreshold + 0.5, l);
  }
  o = vec4(c, 1.0);
}
`;
const UP_FS = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 uTexel;
uniform float uMix;
varying vec2 vUv;
out vec4 o;
vec3 s(float x, float y){ return texture(tColor, vUv + uTexel * vec2(x, y)).rgb; }
void main(){
  vec3 c = s(0.,0.) * 4.0 + (s(-1.,0.) + s(1.,0.) + s(0.,-1.) + s(0.,1.)) * 2.0 + s(-1.,-1.) + s(1.,-1.) + s(-1.,1.) + s(1.,1.);
  o = vec4(c / 16.0 * uMix, 1.0);
}
`;
const STREAK_FS = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 uTexel;
varying vec2 vUv;
out vec4 o;
void main(){
  vec3 c = vec3(0.0); float ws = 0.0;
  for(int i = -24; i <= 24; i++){
    float w = exp(-abs(float(i)) / 9.0);
    vec3 s = texture(tColor, vUv + vec2(float(i) * uTexel.x * 2.5, 0.0)).rgb;
    c += max(s - 0.7, 0.0) * w; ws += w;
  }
  o = vec4(c / ws, 1.0);
}
`;

const FINAL_FS = /* glsl */ `
uniform sampler2D tColor, tBloom, tStreak, tText;
uniform vec2 uRes;
uniform float uS, uFrame, uBloom, uStreak, uVignette, uGrain, uFade, uFlash, uCA, uZoom, uLines, uImpact, uTextOn, uRays, uBars;
uniform vec3 uLift, uGain, uFadeColor, uFlashColor, uLinesColor, uImpactA, uImpactB;
uniform float uSat, uExposure, uGamma, uContrast, uImpactT;
uniform vec2 uCenter, uRayPos;
uniform vec4 uWave;   // centre.xy, radius, strength
varying vec2 vUv;
out vec4 o;
${NOISE}
vec3 samp(vec2 uv){
  vec2 px = 1.0 / uRes;
  return (texture(tColor, uv + px * vec2(-0.35, -0.35)).rgb + texture(tColor, uv + px * vec2(0.35, -0.35)).rgb +
          texture(tColor, uv + px * vec2(-0.35, 0.35)).rgb + texture(tColor, uv + px * vec2(0.35, 0.35)).rgb) * 0.25;
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / uRes.y;
  if(uWave.w > 0.0){
    vec2 d = (uv - uWave.xy) * vec2(asp, 1.0);
    float r = length(d);
    float band = exp(-pow((r - uWave.z) / 0.045, 2.0));
    uv -= normalize(d + 1e-5) / vec2(asp, 1.0) * band * uWave.w * 0.05;
  }
  vec2 dc = uv - uCenter;
  vec3 c;
  float ca = uCA * 0.006;
  if(uZoom > 0.001){
    c = vec3(0.0);
    float j = hash12(gl_FragCoord.xy + uFrame);
    float k = smoothstep(0.05, 0.5, length(dc * vec2(asp, 1.0)));
    for(int i = 0; i < 12; i++){
      float t = (float(i) + j) / 12.0;
      vec2 u2 = uCenter + dc * (1.0 - t * uZoom * 0.14 * k);
      c += vec3(texture(tColor, u2 + dc * ca).r, texture(tColor, u2).g, texture(tColor, u2 - dc * ca).b);
    }
    c /= 12.0;
  } else {
    c = samp(uv);
    if(ca > 0.0){ c.r = mix(c.r, texture(tColor, uv + dc * ca).r, 0.8); c.b = mix(c.b, texture(tColor, uv - dc * ca).b, 0.8); }
  }
  vec3 bl = texture(tBloom, uv).rgb;
  c += bl * uBloom;
  c += texture(tStreak, uv).rgb * vec3(0.55, 0.7, 1.0) * uStreak;
  if(uRays > 0.001){
    vec2 d = (uRayPos - uv) / 40.0;
    vec2 p = uv + d * hash12(gl_FragCoord.xy * 1.7 + uFrame);
    vec3 acc = vec3(0.0); float w = 1.0;
    for(int i = 0; i < 40; i++){ p += d; acc += texture(tBloom, p).rgb * w; w *= 0.96; }
    c += acc * (uRays / 18.0);
  }
  c *= uExposure;
  c = c / (1.0 + max(c - 0.9, 0.0) * 0.55);
  c = pow(max(c, 0.0), vec3(uGamma));
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uContrast + 0.5;
  c = uLift + max(c, 0.0) * (uGain - uLift);
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * smoothstep(0.08, 0.6, dot(q, q));
  // impact frame: two-colour posterise
  if(uImpact > 0.001){
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    vec2 p = (vUv - uCenter) * vec2(asp, 1.0);
    float ang = atan(p.y, p.x);
    float spikes = step(0.62, vnoise(vec2(ang * 38.0, floor(uFrame * 0.5) * 7.3))) * smoothstep(0.18, 0.55, length(p));
    float m = smoothstep(uImpactT - 0.04, uImpactT + 0.04, lum + spikes * 0.4);
    c = mix(c, mix(uImpactA, uImpactB, m), uImpact);
  }
  if(uLines > 0.001){
    vec2 p = (vUv - uCenter) * vec2(asp, 1.0);
    float ang = atan(p.y, p.x);
    float r = length(p);
    float t = floor(uFrame / 2.0);
    float n = vnoise(vec2(ang * 70.0, t * 13.7)) * vnoise(vec2(ang * 23.0, t * 5.1 + 4.0));
    float ln = smoothstep(0.34, 0.55, n) * smoothstep(0.28, 0.85, r + vnoise(vec2(ang * 15.0, t)) * 0.2 - 0.1);
    c = mix(c, uLinesColor, ln * uLines);
  }
  float g = hash12(gl_FragCoord.xy + uFrame * 17.31) - 0.5;
  c += g * uGrain;
  c = mix(c, uFlashColor, clamp(uFlash, 0.0, 1.0));
  c = mix(c, uFadeColor, uFade);
  if(uBars > 0.0){ if(vUv.y < uBars || vUv.y > 1.0 - uBars) c = vec3(0.0); }
  if(uTextOn > 0.5){
    vec4 tx = texture(tText, vUv);
    c = c * (1.0 - tx.a) + tx.rgb;
  }
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

function fsMat(fs, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: fs, uniforms,
    depthTest: false, depthWrite: false, ...extra,
  });
}

export const FXU = { tSceneData: { value: null }, uResFx: { value: new THREE.Vector2(1, 1) } };

export class Engine {
  constructor(canvas, W, H, S) {
    this.W = W; this.H = H; this.S = S;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    r.autoClear = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    THREE.ColorManagement.enabled = false;
    const IW = this.IW = Math.round(W * S), IH = this.IH = Math.round(H * S);
    const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rtMain = new THREE.WebGLRenderTarget(IW, IH, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rtMain.textures[0].minFilter = this.rtMain.textures[0].magFilter = THREE.LinearFilter;
    this.rtA = new THREE.WebGLRenderTarget(IW, IH, half);
    this.rtB = new THREE.WebGLRenderTarget(IW, IH, half);
    this.rtShadow = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.FloatType) });
    this.mips = [];
    let w = Math.round(IW / 2), h = Math.round(IH / 2);
    for (let i = 0; i < 6; i++) { this.mips.push(new THREE.WebGLRenderTarget(w, h, half)); w = Math.max(2, Math.round(w / 2)); h = Math.max(2, Math.round(h / 2)); }
    this.rtStreak = new THREE.WebGLRenderTarget(this.mips[1].width, this.mips[1].height, half);

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const res = new THREE.Vector2(IW, IH);
    this.mPaint = fsMat(PAINT_FS, { tColor: { value: null }, tData: { value: null }, uRes: { value: res }, uRadius: { value: 4 }, uS: { value: S } });
    this.mInk = fsMat(INK_FS, { tColor: { value: null }, tData: { value: null }, uRes: { value: res }, uS: { value: S }, uWidth: { value: 1.2 }, uSeed: { value: 0 }, uInk: { value: new THREE.Color('#1f1730') } });
    this.mDown = fsMat(DOWN_FS, { tColor: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0.9 }, uFirst: { value: 0 } });
    this.mUp = fsMat(UP_FS, { tColor: { value: null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mStreak = fsMat(STREAK_FS, { tColor: { value: null }, uTexel: { value: new THREE.Vector2() } });
    const C = (c) => ({ value: new THREE.Color(c) });
    this.mFinal = fsMat(FINAL_FS, {
      tColor: { value: null }, tBloom: { value: null }, tStreak: { value: null }, tText: { value: null }, uRes: { value: res }, uS: { value: S },
      uFrame: { value: 0 }, uBloom: { value: 0.6 }, uStreak: { value: 0.25 }, uVignette: { value: 0.35 }, uGrain: { value: 0.028 }, uFade: { value: 0 },
      uFlash: { value: 0 }, uCA: { value: 0 }, uZoom: { value: 0 }, uLines: { value: 0 }, uImpact: { value: 0 }, uTextOn: { value: 0 }, uRays: { value: 0 }, uBars: { value: 0 },
      uExposure: { value: 1 }, uGamma: { value: 1 }, uSat: { value: 1.05 }, uContrast: { value: 1.02 }, uImpactT: { value: 0.55 },
      uLift: C('#06040c'), uGain: C('#fffaf4'), uFadeColor: C('#000000'), uFlashColor: C('#ffffff'), uLinesColor: C('#ffffff'),
      uImpactA: C('#0a0614'), uImpactB: C('#fff6e0'),
      uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uRayPos: { value: new THREE.Vector2(0.5, 0.8) }, uWave: { value: new THREE.Vector4() },
    });
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    this.shadowCam = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 60);
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  // The shadow pass uses its own depth-only material, so the shadow map is never sampled while it is being written.
  shadowPass(scene, center, radius) {
    const r = this.renderer, sc = this.shadowCam;
    sc.left = -radius; sc.right = radius; sc.top = radius; sc.bottom = -radius;
    sc.near = 0.1; sc.far = radius * 8;
    sc.position.copy(center).addScaledVector(G.uKeyDir.value, radius * 4);
    sc.lookAt(center);
    sc.updateProjectionMatrix(); sc.updateMatrixWorld();
    G.uShadowMatrix.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
    const hidden = [];
    scene.traverse((o) => { if (o.visible && (o.userData.noShadow || o.isPoints)) { hidden.push(o); o.visible = false; } });
    G.uShadowMap.value = null;
    scene.overrideMaterial = this.depthMat;
    r.setRenderTarget(this.rtShadow);
    r.clear(true, true, false);
    r.render(scene, sc);
    scene.overrideMaterial = null;
    for (const o of hidden) o.visible = true;
    G.uShadowMap.value = this.rtShadow.depthTexture;
  }

  render(scene, fxScene, cam, p) {
    const r = this.renderer;
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    G.uShadowOn.value = 0;
    if (p.shadow) { this.shadowPass(scene, p.shadow.center, p.shadow.radius); G.uShadowOn.value = 1; }

    r.setRenderTarget(this.rtMain);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    // background clear: depth 1e4 in the data buffer
    const gl = r.getContext();
    gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 10000, 0]);
    r.render(scene, cam);

    this.mPaint.uniforms.tColor.value = this.rtMain.textures[0];
    this.mPaint.uniforms.tData.value = this.rtMain.textures[1];
    this.mPaint.uniforms.uRadius.value = p.paint ?? 4;
    this.pass(this.mPaint, this.rtA);

    const ink = this.mInk.uniforms;
    ink.tColor.value = this.rtA.texture; ink.tData.value = this.rtMain.textures[1];
    ink.uSeed.value = p.inkSeed ?? 0; ink.uWidth.value = p.inkWidth ?? 1.25;
    ink.uInk.value.set(p.ink ?? '#1f1730');
    this.pass(this.mInk, this.rtB);

    if (fxScene) {
      FXU.tSceneData.value = this.rtMain.textures[1];
      FXU.uResFx.value.set(this.IW, this.IH);
      r.setRenderTarget(this.rtB);
      r.render(fxScene, cam);
    }

    const d = this.mDown.uniforms;
    let src = this.rtB;
    for (let i = 0; i < this.mips.length; i++) {
      d.tColor.value = src.texture; d.uTexel.value.set(1 / src.width, 1 / src.height);
      d.uFirst.value = i === 0 ? 1 : 0; d.uThreshold.value = p.threshold ?? 0.97;
      this.pass(this.mDown, this.mips[i]);
      src = this.mips[i];
    }
    this.mStreak.uniforms.tColor.value = this.mips[1].texture;
    this.mStreak.uniforms.uTexel.value.set(1 / this.mips[1].width, 1 / this.mips[1].height);
    this.pass(this.mStreak, this.rtStreak);
    const u = this.mUp.uniforms;
    for (let i = this.mips.length - 1; i > 0; i--) {
      u.tColor.value = this.mips[i].texture; u.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      u.uMix.value = 0.85;
      this.pass(this.mUp, this.mips[i - 1]);
    }

    const f = this.mFinal.uniforms;
    f.tColor.value = this.rtB.texture; f.tBloom.value = this.mips[0].texture; f.tStreak.value = this.rtStreak.texture;
    f.uFrame.value = p.frame ?? 0;
    const set = (k, def) => { f[k].value = p[k] ?? def; };
    set('uBloom', 0.45); set('uStreak', 0.2); set('uVignette', 0.35); set('uGrain', 0.028); set('uFade', 0); set('uFlash', 0);
    set('uCA', 0.25); set('uZoom', 0); set('uLines', 0); set('uImpact', 0); set('uRays', 0); set('uBars', 0);
    set('uExposure', 1); set('uGamma', 1); set('uSat', 1.06); set('uContrast', 1.03); set('uImpactT', 0.6);
    const setC = (k, def) => f[k].value.set(p[k] ?? def);
    setC('uLift', '#06040c'); setC('uGain', '#fffaf4'); setC('uFadeColor', '#000000'); setC('uFlashColor', '#fff6e4');
    setC('uLinesColor', '#ffffff'); setC('uImpactA', '#0a0614'); setC('uImpactB', '#fff6e0');
    f.uCenter.value.copy(p.center ?? new THREE.Vector2(0.5, 0.5));
    f.uRayPos.value.copy(p.rayPos ?? new THREE.Vector2(0.5, 0.8));
    f.uWave.value.copy(p.wave ?? new THREE.Vector4());
    f.tText.value = p.text ?? null; f.uTextOn.value = p.text ? 1 : 0;
    r.setRenderTarget(null);
    this.quad.material = this.mFinal;
    r.render(this.quadScene, this.quadCam);
  }
}
