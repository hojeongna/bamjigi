// Shared uniforms and GLSL chunks.
// hash12 / vnoise helpers follow the sunshower project (MIT, (c) 2026 Beyond Dev) — see CREDITS.md.
import * as THREE from 'three';

const v3 = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) });
const col = (c) => ({ value: new THREE.Color(c) });

export const G = {
  uTime: { value: 0 },
  uKeyDir: v3(0.4, 0.8, 0.45),
  uKeyColor: col('#ffffff'),
  uShadeTint: col('#8a7fb8'),
  uRimDir: v3(-0.6, 0.4, -0.7),
  uRimColor: col('#9fc4ff'),
  uRimAmt: { value: 0.8 },
  uAmbSky: col('#4a5288'),
  uAmbGround: col('#2a2440'),
  uLampPos: v3(0, 1, 0),
  uLampColor: col('#000000'),
  uLampRange: { value: 3 },
  uShadowMap: { value: null },
  uShadowMatrix: { value: new THREE.Matrix4() },
  uShadowOn: { value: 0 },
  uFogColor: col('#1a1a3a'),
  uFogDensity: { value: 0 },
  // moonlight patch through the bedroom window
  uMoonDir: v3(0.22, 0.62, -0.75),
  uWinOn: { value: 0 },
  uWinColor: col('#6f8fd8'),
  uWinRect: { value: new THREE.Vector4(-0.1, 1.5, 0.95, 2.35) }, // x0,x1,y0,y1 on the wall plane
  uWinZ: { value: -1.9 },
};

export const NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); vec3 u = f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), u.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), u.x), u.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), u.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), u.x), u.y), u.z); }
float fbm2(vec2 p){ float s = 0., a = .5; for(int i = 0; i < 4; i++){ s += a*vnoise(p); p = p*2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
float fbm3(vec3 p){ float s = 0., a = .5; for(int i = 0; i < 4; i++){ s += a*vnoise3(p); p = p*2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s; }
`;

export const LIGHT_GLSL = /* glsl */ `
uniform vec3 uKeyDir, uKeyColor, uShadeTint, uRimDir, uRimColor, uAmbSky, uAmbGround, uLampPos, uLampColor, uFogColor;
uniform float uRimAmt, uLampRange, uShadowOn, uFogDensity, uTime;
uniform sampler2D uShadowMap;
uniform mat4 uShadowMatrix;
float shadowAt(vec3 w, vec3 n){
  if(uShadowOn < 0.5) return 1.0;
  vec4 p = uShadowMatrix * vec4(w + n * 0.012, 1.0);
  vec3 q = p.xyz / p.w * 0.5 + 0.5;
  if(q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0 || q.z >= 1.0) return 1.0;
  float s = 0.0;
  vec2 t = 1.0 / vec2(textureSize(uShadowMap, 0));
  for(int i = -1; i <= 1; i++) for(int j = -1; j <= 1; j++)
    s += (texture(uShadowMap, q.xy + vec2(i, j) * t * 1.3).r > q.z - 0.0025) ? 1.0 : 0.0;
  return smoothstep(0.25, 0.75, s / 9.0);
}
`;

export const WORLD_VERT = /* glsl */ `
varying vec3 vW, vN, vVN;
varying vec2 vUv;
varying float vDepth;
void main(){
  vUv = uv;
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  vec4 w = m * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(m) * normal);
  vVN = normalize(mat3(viewMatrix) * vN);
  vec4 mv = viewMatrix * w;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;
