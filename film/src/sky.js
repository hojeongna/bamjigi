// Painted sky used both outside the bedroom window and in the dream.
import * as THREE from 'three';
import { NOISE, WORLD_VERT } from './common.js';
import { OUT } from './materials.js';

const C = (c) => ({ value: new THREE.Color(c) });

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: WORLD_VERT, side: THREE.DoubleSide, depthWrite: false,
    uniforms: {
      uTop: C('#0b1038'), uMid: C('#27307a'), uHor: C('#7a5aa8'), uBot: C('#20164a'),
      uMoonDir: { value: new THREE.Vector3(0.2, 0.3, -1).normalize() }, uMoonSize: { value: 0.07 }, uMoonColor: C('#fff3d8'), uMoonGlow: C('#8f9fe8'), uMoon: { value: 1 },
      uStars: { value: 1 }, uClouds: { value: 0.5 }, uCloudLit: C('#8e8fd0'), uCloudShade: C('#2a2766'), uTime: { value: 0 }, uSun: { value: 0 },
      uSunColor: C('#ffd9a0'), uEclipse: { value: 0 }, uAurora: { value: 0 }, uHorizonY: { value: 0 }, uScroll: { value: new THREE.Vector2() },
    },
    fragmentShader: /* glsl */ `
      ${OUT}
      ${NOISE}
      uniform vec3 uTop, uMid, uHor, uBot, uMoonDir, uMoonColor, uMoonGlow, uCloudLit, uCloudShade, uSunColor;
      uniform float uMoonSize, uMoon, uStars, uClouds, uTime, uSun, uEclipse, uAurora, uHorizonY;
      uniform vec2 uScroll;
      varying vec3 vW, vN, vVN; varying vec2 vUv; varying float vDepth;
      float cloudD(vec2 p){
        vec2 w = vec2(fbm2(p * 0.9 + 3.1), fbm2(p * 0.9 + 7.7));
        return fbm2(p + w * 1.4) * 0.72 + fbm2(p * 3.3 + w) * 0.28;
      }
      void main(){
        vec3 d = normalize(vW - cameraPosition);
        float y = d.y - uHorizonY;
        vec3 col = y > 0.0 ? mix(uHor, uMid, smoothstep(0.0, 0.28, y)) : mix(uHor, uBot, smoothstep(0.0, -0.4, y));
        col = mix(col, uTop, smoothstep(0.22, 0.85, y));
        // stars
        float paintA = 1.0;
        if(uStars > 0.0){
          vec2 sph = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));
          for(int L = 0; L < 2; L++){
            float sc = L == 0 ? 46.0 : 105.0;
            vec2 g = sph * sc; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
            float h = hash12(id + float(L) * 17.0);
            if(h > (L == 0 ? 0.9 : 0.86)){
              vec2 o = (hash22(id) - 0.5) * 0.6;
              float r = length(f - o);
              float tw = 0.65 + 0.35 * sin(uTime * (1.5 + h * 3.0) + h * 40.0);
              float s = smoothstep(L == 0 ? 0.09 : 0.1, 0.02, r) * tw;
              if(L == 0 && h > 0.975){ vec2 q = abs(f - o); s += (smoothstep(0.015, 0.0, q.x) * smoothstep(0.34, 0.0, q.y) + smoothstep(0.015, 0.0, q.y) * smoothstep(0.34, 0.0, q.x)) * tw; }
              col += vec3(0.85, 0.9, 1.0) * s * uStars * smoothstep(-0.05, 0.15, y) * (L == 0 ? 1.5 : 0.7);
              if(s > 0.15) paintA = 0.0;
            }
          }
        }
        // aurora ribbons
        if(uAurora > 0.0 && y > 0.02){
          float a = atan(d.x, -d.z);
          for(int i = 0; i < 2; i++){
            float base = 0.2 + float(i) * 0.17 + 0.09 * sin(a * 2.3 + uTime * 0.25 + float(i) * 2.0) + 0.1 * (fbm2(vec2(a * 3.0, uTime * 0.12 + float(i))) - 0.5);
            float k = y - base;
            float band = exp(-max(k, 0.0) * 9.0) * smoothstep(-0.015, 0.01, k);
            float ray = 0.45 + 0.55 * vnoise(vec2(a * 38.0 + float(i) * 11.0, uTime * 0.7));
            col += mix(vec3(0.1, 0.9, 0.75), vec3(0.65, 0.3, 1.0), clamp(k * 7.0, 0.0, 1.0)) * band * ray * uAurora * 0.55;
          }
        }
        // moon (or sun when uSun)
        float md = acos(clamp(dot(d, uMoonDir), -1.0, 1.0));
        if(uMoon > 0.0){
          float disc = 1.0 - smoothstep(uMoonSize * 0.97, uMoonSize, md);
          col += uMoonGlow * (exp(-md / (uMoonSize * 2.2)) * 0.55 + exp(-md / (uMoonSize * 7.0)) * 0.2) * uMoon;
          if(disc > 0.0){
            vec3 r = normalize(cross(vec3(0,1,0), uMoonDir)); vec3 u = cross(uMoonDir, r);
            vec2 q = vec2(dot(d, r), dot(d, u)) / uMoonSize;
            vec3 m = uMoonColor * 1.18;
            float cr = fbm2(q * 2.6 + 4.0);
            m *= 1.0 - 0.17 * smoothstep(0.48, 0.56, cr) - 0.08 * smoothstep(0.6, 0.66, fbm2(q * 6.0));
            m *= 0.92 + 0.08 * (1.0 - length(q));
            if(uSun > 0.0) m = mix(m, uSunColor * 1.7, uSun);
            col = mix(col, m, disc * uMoon);
          }
          if(uEclipse > 0.0){
            vec3 r = normalize(cross(vec3(0,1,0), uMoonDir));
            vec3 ec = normalize(uMoonDir + r * uMoonSize * (2.4 - 2.6 * uEclipse));
            float e = acos(clamp(dot(d, ec), -1.0, 1.0)) - uMoonSize * 1.06 - 0.35 * uMoonSize * (fbm2(d.xy * 38.0 + uTime) - 0.5);
            col = mix(col, vec3(0.025, 0.008, 0.05), smoothstep(0.004, -0.004, e));
            col += vec3(0.75, 0.12, 0.55) * exp(-abs(e) / (uMoonSize * 0.22)) * 0.65 * uEclipse;
          }
        }
        // painted clouds
        if(uClouds > 0.0){
          vec2 p = vec2(atan(d.x, -d.z) * 2.3, y * 6.5) + uScroll + vec2(uTime * 0.012, 0.0);
          float dens = cloudD(p * vec2(0.8, 1.0));
          float band = smoothstep(0.62, 0.05, abs(y - 0.06)) + 0.35 * smoothstep(-0.05, -0.35, y);
          float cov = smoothstep(0.64 - uClouds * 0.2, 0.68 - uClouds * 0.2, dens * (0.55 + 0.55 * band));
          if(cov > 0.0){
            float above = cloudD((p + vec2(0.0, 0.14)) * vec2(0.8, 1.0));
            float lit = smoothstep(0.0, 0.05, dens - above);
            vec3 cc = mix(uCloudShade, uCloudLit, lit * 0.85 + 0.15 * smoothstep(0.55, 0.75, dens));
            cc += uMoonGlow * exp(-md * 3.0) * 0.45 * uMoon;
            col = mix(col, cc, cov * 0.93);
            paintA = 1.0;
          }
        }
        oColor = vec4(col, paintA);
        oData = vec4(0.5, 0.5, 500.0, 0.0);
      }`,
  });
}
