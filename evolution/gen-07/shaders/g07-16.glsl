#version 300 es
precision highp float;

// Visual Darwinism — Compiled SDF World Shader
// Specimen: g07-16 | Biome: Apollonian Coral

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uCamTarget;
uniform float uCamRoll;
uniform float uCamOverride;
uniform float uCamAngleOffset;

// Real-time morph uniforms
uniform float uMorphWarp;
uniform float uMorphFold;
uniform float uMorphSmooth;
uniform float uMorphScale;
uniform float uPaletteShift;
uniform float uFogDensity;
uniform float uGlowBoost;
uniform float uTimeScale;

out vec4 fragColor;

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

// Inigo Quilez cosine palette
vec3 iqPalette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return clamp(a + b * cos(6.2831853 * (c * t + d)), 0.0, 1.0);
}

// Signed Distance Primitives
float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  float m = p.x + p.y + p.z - s;
  vec3 q;
  if (3.0 * p.x < m) q = p.xyz;
  else if (3.0 * p.y < m) q = p.yzx;
  else if (3.0 * p.z < m) q = p.zxy;
  else return m * 0.57735027;
  float k = clamp(0.5 * (q.z - q.y + s), 0.0, s);
  return length(vec3(q.x, q.y - s + k, q.z - k));
}

float sdCapsule(vec3 p, float h, float r) {
  p.y -= clamp(p.y, -h, h);
  return length(p) - r;
}

float sdHexPrism(vec3 p, vec2 h) {
  const vec3 k = vec3(-0.8660254, 0.5, 0.57735);
  p = abs(p);
  p.xy -= 2.0 * min(dot(k.xy, p.xy), 0.0) * k.xy;
  vec2 d = vec2(
    length(p.xy - vec2(clamp(p.x, -k.z * h.x, k.z * h.x), h.x)) * sign(p.y - h.x),
    p.z - h.y
  );
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float sdConeRing(vec3 p, float r, float h, float t) {
  float radial = abs(length(p.xz) - (r - abs(p.y) * 0.35)) - t;
  float vert = abs(p.y) - h;
  return max(radial, vert);
}

vec2 sdGyroid(vec3 p, float sc, float thick, float bound) {
  vec3 sp = p * sc;
  float g = dot(sin(sp), cos(sp.zxy));
  float d = (abs(g) - thick) / max(sc, 0.5) * 0.72;
  float env = length(p) - bound;
  float outD = max(d, env);
  float trap = clamp(0.5 + 0.5 * g, 0.0, 1.0);
  return vec2(outD, trap);
}

vec2 sdMenger(vec3 p, int iters, float sc) {
  vec3 q = p / sc;
  float d = sdRoundBox(q, vec3(1.0), 0.03);
  float s = 1.0;
  float trap = 1.0;
  for (int m = 0; m < 3; m++) {
    if (m >= iters) break;
    vec3 a = mod(q * s, 2.0) - 1.0;
    s *= 3.0;
    vec3 r = abs(1.0 - 3.0 * abs(a));
    float da = max(r.x, r.y);
    float db = max(r.y, r.z);
    float dc = max(r.z, r.x);
    float c = (min(da, min(db, dc)) - 1.0) / s;
    if (c > d) {
      d = c;
      trap = min(trap, length(r) * 0.42);
    }
  }
  return vec2(d * sc, clamp(trap, 0.0, 1.0));
}

vec2 sdApollonian(vec3 p, int iters, float sc, float c) {
  vec3 q = p;
  float scale = 1.0;
  float trap = 1e4;
  for (int i = 0; i < 5; i++) {
    if (i >= iters) break;
    q = -1.0 + 2.0 * fract(0.5 * q + 0.5);
    float r2 = max(dot(q, q), 0.08);
    float k = sc / r2;
    q *= k;
    scale *= k;
    trap = min(trap, r2);
  }
  float d = (0.25 * abs(q.y) + 0.12 * length(q.xz) - 0.18) / max(scale, 0.25);
  float env = length(p) - (2.2 * c);
  return vec2(max(d, env) * 0.78, clamp(trap * 1.15, 0.0, 1.0));
}

// Smooth CSG Combinators (vec3 = dist, matId, trap)
vec3 opSmoothUnion(vec3 a, vec3 b, float k) {
  float kk = max(k, 0.001);
  float h = clamp(0.5 + 0.5 * (b.x - a.x) / kk, 0.0, 1.0);
  float d = mix(b.x, a.x, h) - kk * h * (1.0 - h);
  float m = mix(b.y, a.y, h);
  float t = mix(b.z, a.z, h);
  return vec3(d, m, t);
}

vec3 opSmoothSubtract(vec3 a, vec3 b, float k) {
  float kk = max(k, 0.001);
  float h = clamp(0.5 - 0.5 * (a.x + b.x) / kk, 0.0, 1.0);
  float d = mix(a.x, -b.x, h) + kk * h * (1.0 - h);
  float m = mix(a.y, b.y, h * 0.5);
  float t = mix(a.z, 1.0 - b.z, h * 0.6);
  return vec3(d, m, t);
}

vec3 opSmoothIntersect(vec3 a, vec3 b, float k) {
  float kk = max(k, 0.001);
  float h = clamp(0.5 - 0.5 * (b.x - a.x) / kk, 0.0, 1.0);
  float d = mix(b.x, a.x, h) + kk * h * (1.0 - h);
  float m = mix(b.y, a.y, h);
  float t = mix(b.z, a.z, h);
  return vec3(d, m, t);
}

vec3 opChamferUnion(vec3 a, vec3 b, float r) {
  float rr = max(r, 0.001);
  float d = min(min(a.x, b.x), (a.x - rr + b.x) * 0.70710678);
  float h = smoothstep(-rr, rr, b.x - a.x);
  return vec3(d, mix(b.y, a.y, h), mix(b.z, a.z, h));
}

vec3 opGroovedUnion(vec3 a, vec3 b, float k) {
  float kk = max(k, 0.001);
  float h = clamp(0.5 + 0.5 * (b.x - a.x) / kk, 0.0, 1.0);
  float seam = 4.0 * h * (1.0 - h);
  float d = mix(b.x, a.x, h) - kk * 0.25 * seam + kk * 0.14 * sin(seam * 3.14159);
  float t = clamp(mix(b.z, a.z, h) + seam * 0.45, 0.0, 1.0);
  return vec3(d, mix(b.y, a.y, h), t);
}

// Compiled Genome Scene Distance Field
vec3 mapScene(vec3 p) {
  vec3 p_2 = p;
  vec2 a_2 = sdApollonian(p_2, 4, 1.3938, 1.0464 * uMorphScale);
  float d_2 = a_2.x;
  float t_2 = a_2.y;
  vec3 lo_1 = vec3(d_2, 0.5547, t_2);
  vec3 p_3 = p - vec3(-0.6702, 0.4787, 0.1882);
  float d_3 = sdTorus(p_3.yxz, vec2(1.2315 * uMorphScale, 0.2700));
  float t_3 = clamp(abs(p_3.yxz.y) * 0.9 + 0.25, 0.0, 1.0);
  vec3 ro_1 = vec3(d_3, 0.8591, t_3);
  vec3 lo_0 = opSmoothUnion(lo_1, ro_1, 0.4466 * uMorphSmooth);
  vec3 mp_4 = p;
  mp_4 -= vec3(-0.1236, -0.3289, -0.4590);
  mp_4.xz *= rot2(0.1095 + uTime * uTimeScale * 0.1879);
  mp_4.xy *= rot2(0.8588);
  mp_4.yz *= rot2(0.5623);
  mp_4 /= 0.9015;
  vec3 mp_5 = mp_4;
  float tw_5 = -0.2079 * uMorphWarp * (0.8 + 0.35 * sin(uTime * uTimeScale * 0.5));
  mp_5.yz *= rot2(tw_5 * mp_5.x);
  vec3 p_7 = mp_5;
  vec2 g_7 = sdGyroid(p_7, 2.8845 / max(0.55, uMorphScale), 0.1297, 2.2968 * uMorphScale);
  float d_7 = g_7.x;
  float t_7 = g_7.y;
  vec3 lo_6 = vec3(d_7, 0.5671, t_7);
  vec3 p_9 = mp_5 - vec3(-0.3899, -0.3524, 0.4867);
  float d_9 = sdConeRing(p_9, 0.9571 * uMorphScale, 1.0664, 0.1505);
  float t_9 = clamp(abs(p_9.y) * 0.7 + 0.15, 0.0, 1.0);
  vec3 lo_8 = vec3(d_9, 0.8149, t_9);
  vec3 p_10 = mp_5 - vec3(-0.3304, 0.0871, -0.6403);
  float d_10 = sdCapsule(p_10.yxz, 1.1310 * uMorphScale, 0.3247);
  float t_10 = clamp(abs(p_10.yxz.y) / 1.1310, 0.0, 1.0);
  vec3 ro_8 = vec3(d_10, 0.2992, t_10);
  vec3 ro_6 = opSmoothUnion(lo_8, ro_8, 0.3613 * uMorphSmooth);
  vec3 co_5 = opGroovedUnion(lo_6, ro_6, 0.3238 * uMorphSmooth);
  vec3 co_4 = vec3(co_5.x / 1.48, co_5.y, co_5.z);
  vec3 ro_0 = vec3(co_4.x / (1.0 / 0.9015), co_4.y, co_4.z);
  vec3 res = opGroovedUnion(lo_0, ro_0, 0.2867 * uMorphSmooth);
  return res;
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.0018, -0.0018);
  return normalize(
    e.xyy * mapScene(p + e.xyy).x +
    e.yyx * mapScene(p + e.yyx).x +
    e.yxy * mapScene(p + e.yxy).x +
    e.xxx * mapScene(p + e.xxx).x
  );
}

float calcSoftShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
  float res = 1.0;
  float t = mint;
  for (int i = 0; i < 18; i++) {
    float h = mapScene(ro + rd * t).x;
    if (h < 0.001) return 0.0;
    res = min(res, k * h / t);
    t += clamp(h, 0.05, 0.65);
    if (t > maxt) break;
  }
  return clamp(res, 0.0, 1.0);
}

float calcAO(vec3 pos, vec3 nor) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 0; i < 5; i++) {
    float h = 0.03 + 0.14 * float(i);
    float d = mapScene(pos + h * nor).x;
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 2.4 * occ * 0.9316, 0.08, 1.0);
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / max(uResolution.y, 1.0);

  vec3 ro, ta;
  float roll;
  if (uCamOverride > 0.5) {
    ro = uCamPos;
    ta = uCamTarget;
    roll = uCamRoll;
  } else {
    
  float ca = uTime * uTimeScale * 0.2149 + uCamAngleOffset;
  float rOsc = 4.0997 * (0.86 + 0.18 * sin(ca * 0.7));
  ro = vec3(cos(ca) * rOsc, 1.3743 + sin(ca * 1.3) * 0.4625, sin(ca) * rOsc);
  ta = vec3(sin(ca * 0.4) * 0.4, -0.2121 + cos(ca * 0.6) * 0.25, cos(ca * 0.4) * 0.4);
  roll = sin(ca * 0.8) * 0.0924;
  }

  vec3 cw = normalize(ta - ro);
  vec3 cp = vec3(sin(roll), cos(roll), 0.0);
  vec3 cu = normalize(cross(cw, cp));
  vec3 cv = cross(cu, cw);
  vec3 rd = normalize(uv.x * cu + uv.y * cv + 1.4986 * cw);

  const vec3 palA = vec3(0.4322, 0.4039, 0.4173);
  const vec3 palB = vec3(0.4479, 0.3248, 0.3868);
  const vec3 palC = vec3(0.8400, 0.7376, 0.7043);
  const vec3 palD = vec3(0.4193, 0.4977, 0.7216);
  const vec3 sunDir = vec3(-0.3850, 0.7336, 0.5599);
  const vec3 sunCol = vec3(1.0792, 0.9769, 0.8651);
  const vec3 skyTop = vec3(0.0892, 0.0846, 0.1318);
  const vec3 skyHor = vec3(0.1721, 0.1482, 0.1587);

  // Deep dramatic atmospheric backdrop + horizon aurora band + solar halo
  float skyGrad = clamp(0.5 + 0.5 * rd.y, 0.0, 1.0);
  vec3 deepZenith = skyTop * skyTop * 1.4;
  vec3 richHorizon = skyHor * skyHor * 1.65;
  vec3 bgCol = mix(richHorizon, deepZenith, pow(skyGrad, 0.55));
  float horizonBand = exp(-abs(rd.y + 0.04) * 5.2);
  vec3 bandTint = iqPalette(0.18 + uPaletteShift, palA, palB, palC, palD);
  bgCol += bandTint * horizonBand * 0.24;
  float sunAmt = max(dot(rd, sunDir), 0.0);
  bgCol += sunCol * pow(sunAmt, 24.0) * 0.85;
  bgCol += bandTint * pow(sunAmt, 5.0) * 0.22;

  // Raymarch with volumetric proximity glow accumulation
  float t = 0.06;
  float tMax = 34.7190;
  bool hit = false;
  vec3 hitData = vec3(0.0);
  float glowAccum = 0.0;

  for (int i = 0; i < 86; i++) {
    vec3 p = ro + rd * t;
    vec3 h = mapScene(p);
    // Gentle camera clearance so automated orbital cameras never clip inside solid walls
    float camClear = length(p - ro) - 0.55;
    float d = max(h.x, -camClear);

    float nearGlow = exp(-abs(d) * 3.9830) * 0.038;
    glowAccum += nearGlow * (0.35 + 0.65 * h.z);

    if (d < 0.0014 * (1.0 + t * 0.1)) {
      hit = true;
      hitData = h;
      break;
    }
    t += max(d * 0.8391, 0.008);
    if (t > tMax) break;
  }

  vec3 glowTint = iqPalette(0.55 + 0.4022 + uPaletteShift, palA, palB, palC, palD);
  vec3 col = bgCol;

  if (hit) {
    vec3 pos = ro + rd * t;
    vec3 nor = calcNormal(pos);
    float ao = pow(calcAO(pos, nor), 1.35);
    float sha = calcSoftShadow(pos + nor * 0.014, sunDir, 0.04, 14.0, 7.7745);

    // Subtle procedural contour micro-strata for alien mineral/metallic richness
    float strata = 0.5 + 0.5 * sin(pos.y * 9.0 + pos.x * 4.0 + hitData.z * 8.0);
    float palT = mix(hitData.y, hitData.z, 0.4573) + 0.14 * nor.y + 0.05 * strata + uPaletteShift;
    vec3 albedo = iqPalette(palT, palA, palB, palC, palD);
    // Boost chromatic richness (lift away from flat gray)
    float lumaAlb = dot(albedo, vec3(0.299, 0.587, 0.114));
    albedo = clamp(mix(vec3(lumaAlb), albedo, 1.28), 0.03, 0.98);

    // Key sun diffuse + warm/cool fill + deep cavity AO
    float dif = clamp(dot(nor, sunDir), 0.0, 1.0);
    float backDif = clamp(dot(nor, normalize(vec3(-sunDir.x, 0.25, -sunDir.z))), 0.0, 1.0);
    float skyFill = clamp(0.5 + 0.5 * nor.y, 0.0, 1.0);

    // Crisp specular highlight + Fresnel rim
    vec3 halfV = normalize(sunDir - rd);
    float specExp = mix(18.0, 128.0, 1.0 - 0.4243);
    float spec = pow(clamp(dot(nor, halfV), 0.0, 1.0), specExp) * (0.45 + 0.85 * 0.0800);
    float fresnel = pow(clamp(1.0 - max(dot(nor, -rd), 0.0), 0.0, 1.0), 3.4);

    vec3 lin = vec3(0.0);
    lin += dif * sha * sunCol * 1.95;
    lin += backDif * glowTint * ao * 0.42;
    lin += skyFill * (richHorizon * 2.2 + vec3(0.06, 0.08, 0.12)) * ao * 0.65;
    lin += vec3(0.03, 0.035, 0.05) * ao;

    col = albedo * lin;
    col += sunCol * spec * (0.2 + 0.8 * sha) * mix(vec3(1.0), albedo, 0.0800);
    col += glowTint * fresnel * 0.5390 * (0.35 + 0.65 * ao);

    // Bioluminescent / plasma emissive veins along structural fold ridges
    float vein = smoothstep(0.72, 0.98, hitData.z) * (0.5 + 0.5 * strata);
    col += glowTint * vein * 0.5257 * uGlowBoost;

    // Volumetric exponential distance fog
    float fogFac = 1.0 - exp(-t * t * 0.0043 * uFogDensity - t * 0.0557 * uFogDensity);
    vec3 fogCol = mix(bgCol, mix(richHorizon * 1.6, glowTint * 0.45, 0.32), 0.8201);
    col = mix(col, fogCol, clamp(fogFac, 0.0, 0.94));
  }

  // Volumetric scatter glow accumulated along ray
  col += glowTint * glowAccum * 0.2707 * uGlowBoost * (0.65 + 0.35 * uFogDensity);

  // Subtle edge vignette + ACES filmic tone mapping + sRGB gamma
  float vig = 1.0 - 0.24 * dot(uv, uv);
  col *= vig;
  col = acesToneMap(col * 1.15);
  col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));

  fragColor = vec4(col, 1.0);
}
