#version 300 es
precision highp float;

// Visual Darwinism — Compiled SDF World Shader
// Specimen: g02-13 | Biome: Icosahedral Sanctuary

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
  vec3 mp_0 = p;
  float tw_0 = 0.3845 * uMorphWarp * (0.8 + 0.35 * sin(uTime * uTimeScale * 0.5));
  mp_0.yz *= rot2(tw_0 * mp_0.x);
  vec3 mp_1 = mp_0;
  float pa_1 = atan(mp_1.xy.y, mp_1.xy.x);
  float pr_1 = length(mp_1.xy);
  float psec_1 = 6.2831853 / 9.0000;
  float pcell_1 = floor((pa_1 + 0.5 * psec_1) / psec_1);
  pa_1 = mod(pa_1 + 0.5 * psec_1, psec_1) - 0.5 * psec_1;
  mp_1.xy = vec2(cos(pa_1), sin(pa_1)) * pr_1 - vec2(1.0214, 0.0);
  vec3 mp_2 = mp_1;
  vec3 mp_4 = mp_2;
  float ks_4 = 1.0;
  float kt_4 = 1e4;
  float ka1_4 = 0.0505 * uMorphFold;
  float ka2_4 = 0.2311 * uMorphFold + sin(uTime * uTimeScale * 0.25) * 0.08;
  vec3 koff_4 = vec3(0.9496, 0.8970, 1.2192) * (0.75 + 0.25 * uMorphFold);
  for (int i_4 = 0; i_4 < 3; i_4++) {
      if (mp_4.x + mp_4.y < 0.0) mp_4.xy = -mp_4.yx;
      if (mp_4.x + mp_4.z < 0.0) mp_4.xz = -mp_4.zx;
      if (mp_4.y + mp_4.z < 0.0) mp_4.yz = -mp_4.zy;
      mp_4.xz *= rot2(ka1_4);
      mp_4.xy *= rot2(ka2_4);
      mp_4 = mp_4 * 1.9565 - koff_4 * (1.9565 - 1.0);
      ks_4 *= 1.9565;
      kt_4 = min(kt_4, dot(mp_4, mp_4));
  }
  vec3 mp_5 = mp_4;
  float tw_5 = 0.3084 * uMorphWarp;
  mp_5.xz *= rot2(tw_5 * mp_5.y);
  vec3 mp_6 = mp_5;
  float ks_6 = 1.0;
  float kt_6 = 1e4;
  float ka1_6 = 0.4619 * uMorphFold;
  float ka2_6 = 0.2462 * uMorphFold + sin(uTime * uTimeScale * 0.25) * 0.08;
  vec3 koff_6 = vec3(0.9154, 0.5593, 1.0346) * (0.75 + 0.25 * uMorphFold);
  for (int i_6 = 0; i_6 < 3; i_6++) {
      mp_6 = abs(mp_6);
      vec3 n_6 = normalize(vec3(0.57735, 0.35682, 0.73642));
      mp_6 -= 2.0 * min(0.0, dot(mp_6, n_6)) * n_6;
      if (mp_6.x < mp_6.y) mp_6.xy = mp_6.yx;
      mp_6.xz *= rot2(ka1_6);
      mp_6.xy *= rot2(ka2_6);
      mp_6 = mp_6 * 1.5793 - koff_6 * (1.5793 - 1.0);
      ks_6 *= 1.5793;
      kt_6 = min(kt_6, dot(mp_6, mp_6));
  }
  vec3 p_8 = mp_6 - vec3(-0.4523, -0.3516, 0.0464);
  float d_8 = sdHexPrism(p_8, vec2(0.6231 * uMorphScale, 0.6436));
  float t_8 = clamp(length(p_8.xz) * 0.6, 0.0, 1.0);
  vec3 lo_7 = vec3(d_8, 0.5157, t_8);
  vec3 p_9 = mp_6 - vec3(0.6221, 0.2371, 0.1823);
  float d_9 = sdCapsule(p_9.xzy, 0.7806 * uMorphScale, 0.2548);
  float t_9 = clamp(abs(p_9.xzy.y) / 0.7806, 0.0, 1.0);
  vec3 ro_7 = vec3(d_9, 0.5803, t_9);
  vec3 co_6 = opGroovedUnion(lo_7, ro_7, 0.2878 * uMorphSmooth);
  vec3 co_5 = vec3(co_6.x / ks_6, co_6.y, mix(co_6.z, clamp(exp(-kt_6 * 0.45), 0.0, 1.0), 0.55));
  vec3 co_4 = vec3(co_5.x / 1.48, co_5.y, co_5.z);
  vec3 lo_3 = vec3(co_4.x / ks_4, co_4.y, mix(co_4.z, clamp(exp(-kt_4 * 0.45), 0.0, 1.0), 0.55));
  vec3 p_10 = mp_2 - vec3(0.4215, 0.1722, -0.6250);
  float d_10 = sdCapsule(p_10.yxz, 1.1335 * uMorphScale, 0.3104);
  float t_10 = clamp(abs(p_10.yxz.y) / 1.1335, 0.0, 1.0);
  vec3 ro_3 = vec3(d_10, 0.2064, t_10);
  vec3 co_2 = opSmoothSubtract(lo_3, ro_3, 0.2703 * uMorphSmooth);
  float sh_2 = abs(co_2.x) - 0.1197;
  vec3 co_1 = vec3(sh_2, co_2.y, mix(co_2.z, 0.85, 0.25));
  vec3 co_0 = vec3(co_1.x / 1.42, co_1.y, mix(co_1.z, clamp(abs(sin(pcell_1 * 1.37)) * 0.75 + 0.15, 0.0, 1.0), 0.55));
  vec3 res = vec3(co_0.x / 1.48, co_0.y, co_0.z);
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
  return clamp(1.0 - 2.4 * occ * 0.9176, 0.08, 1.0);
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
    
  float ca = uTime * uTimeScale * 0.2282 + uCamAngleOffset;
  float rOsc = 5.1574 * (0.86 + 0.18 * sin(ca * 0.7));
  ro = vec3(cos(ca) * rOsc, 1.5060 + sin(ca * 1.3) * 0.4904, sin(ca) * rOsc);
  ta = vec3(sin(ca * 0.4) * 0.4, 0.1572 + cos(ca * 0.6) * 0.25, cos(ca * 0.4) * 0.4);
  roll = sin(ca * 0.8) * 0.0729;
  }

  vec3 cw = normalize(ta - ro);
  vec3 cp = vec3(sin(roll), cos(roll), 0.0);
  vec3 cu = normalize(cross(cw, cp));
  vec3 cv = cross(cu, cw);
  vec3 rd = normalize(uv.x * cu + uv.y * cv + 1.4582 * cw);

  const vec3 palA = vec3(0.4721, 0.3833, 0.4178);
  const vec3 palB = vec3(0.3743, 0.3415, 0.3476);
  const vec3 palC = vec3(1.0325, 0.9240, 0.8258);
  const vec3 palD = vec3(0.0184, 0.2439, 0.6334);
  const vec3 sunDir = vec3(-0.0285, 0.9855, 0.1671);
  const vec3 sunCol = vec3(1.0458, 0.9769, 0.9710);
  const vec3 skyTop = vec3(0.1084, 0.1015, 0.1251);
  const vec3 skyHor = vec3(0.1488, 0.1171, 0.1263);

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
  float tMax = 38.0034;
  bool hit = false;
  vec3 hitData = vec3(0.0);
  float glowAccum = 0.0;

  for (int i = 0; i < 77; i++) {
    vec3 p = ro + rd * t;
    vec3 h = mapScene(p);
    // Gentle camera clearance so automated orbital cameras never clip inside solid walls
    float camClear = length(p - ro) - 0.55;
    float d = max(h.x, -camClear);

    float nearGlow = exp(-abs(d) * 3.8162) * 0.038;
    glowAccum += nearGlow * (0.35 + 0.65 * h.z);

    if (d < 0.0014 * (1.0 + t * 0.1)) {
      hit = true;
      hitData = h;
      break;
    }
    t += max(d * 0.8131, 0.008);
    if (t > tMax) break;
  }

  vec3 glowTint = iqPalette(0.55 + 0.3108 + uPaletteShift, palA, palB, palC, palD);
  vec3 col = bgCol;

  if (hit) {
    vec3 pos = ro + rd * t;
    vec3 nor = calcNormal(pos);
    float ao = pow(calcAO(pos, nor), 1.35);
    float sha = calcSoftShadow(pos + nor * 0.014, sunDir, 0.04, 14.0, 14.5383);

    // Subtle procedural contour micro-strata for alien mineral/metallic richness
    float strata = 0.5 + 0.5 * sin(pos.y * 9.0 + pos.x * 4.0 + hitData.z * 8.0);
    float palT = mix(hitData.y, hitData.z, 0.7068) + 0.14 * nor.y + 0.05 * strata + uPaletteShift;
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
    float specExp = mix(18.0, 128.0, 1.0 - 0.2919);
    float spec = pow(clamp(dot(nor, halfV), 0.0, 1.0), specExp) * (0.45 + 0.85 * 0.4848);
    float fresnel = pow(clamp(1.0 - max(dot(nor, -rd), 0.0), 0.0, 1.0), 3.4);

    vec3 lin = vec3(0.0);
    lin += dif * sha * sunCol * 1.95;
    lin += backDif * glowTint * ao * 0.42;
    lin += skyFill * (richHorizon * 2.2 + vec3(0.06, 0.08, 0.12)) * ao * 0.65;
    lin += vec3(0.03, 0.035, 0.05) * ao;

    col = albedo * lin;
    col += sunCol * spec * (0.2 + 0.8 * sha) * mix(vec3(1.0), albedo, 0.4848);
    col += glowTint * fresnel * 0.7719 * (0.35 + 0.65 * ao);

    // Bioluminescent / plasma emissive veins along structural fold ridges
    float vein = smoothstep(0.72, 0.98, hitData.z) * (0.5 + 0.5 * strata);
    col += glowTint * vein * 0.4510 * uGlowBoost;

    // Volumetric exponential distance fog
    float fogFac = 1.0 - exp(-t * t * 0.0036 * uFogDensity - t * 0.0473 * uFogDensity);
    vec3 fogCol = mix(bgCol, mix(richHorizon * 1.6, glowTint * 0.45, 0.32), 0.5345);
    col = mix(col, fogCol, clamp(fogFac, 0.0, 0.94));
  }

  // Volumetric scatter glow accumulated along ray
  col += glowTint * glowAccum * 0.2375 * uGlowBoost * (0.65 + 0.35 * uFogDensity);

  // Subtle edge vignette + ACES filmic tone mapping + sRGB gamma
  float vig = 1.0 - 0.24 * dot(uv, uv);
  col *= vig;
  col = acesToneMap(col * 1.15);
  col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));

  fragColor = vec4(col, 1.0);
}
