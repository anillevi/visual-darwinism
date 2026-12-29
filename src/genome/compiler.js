/**
 * Visual Darwinism — Deterministic SDF Genome AST -> GLSL ES 3.00 Compiler
 * Pure ESM (browser + Node compatible).
 */

import { sanitizeGenome, cloneGenome } from './schema.js';

function f(n) {
  const v = Number.isFinite(n) ? n : 0;
  const s = v.toFixed(4);
  return s.includes('.') ? s : `${s}.0`;
}

function v3(arr) {
  return `vec3(${f(arr[0])}, ${f(arr[1])}, ${f(arr[2])})`;
}

/**
 * Compile an AST node into GLSL statements writing into `outVar` (vec3: dist, matId, trap).
 */
function compileNode(node, pVar, outVar, ctx) {
  const id = ctx.counter++;
  const lines = [];

  if (node.kind === 'prim') {
    const lp = `p_${id}`;
    const off = node.offset || [0, 0, 0];
    const hasOff = Math.abs(off[0]) + Math.abs(off[1]) + Math.abs(off[2]) > 0.0001;
    if (hasOff) {
      lines.push(`vec3 ${lp} = ${pVar} - ${v3(off)};`);
    } else {
      lines.push(`vec3 ${lp} = ${pVar};`);
    }
    const mat = f(node.matId ?? 0.35);
    const dVar = `d_${id}`;
    const tVar = `t_${id}`;

    switch (node.type) {
      case 'sphere':
        lines.push(`float ${dVar} = length(${lp}) - (${f(node.r)} * uMorphScale);`);
        lines.push(`float ${tVar} = clamp(length(${lp}) * 0.45, 0.0, 1.0);`);
        break;
      case 'roundBox':
        lines.push(`float ${dVar} = sdRoundBox(${lp}, ${v3(node.size)} * uMorphScale, ${f(node.round)});`);
        lines.push(`float ${tVar} = clamp(dot(abs(${lp}), vec3(0.35)), 0.0, 1.0);`);
        break;
      case 'torus': {
        const swiz = node.axis === 1 ? `${lp}.yxz` : node.axis === 2 ? `${lp}.xzy` : lp;
        lines.push(`float ${dVar} = sdTorus(${swiz}, vec2(${f(node.R)} * uMorphScale, ${f(node.r)}));`);
        lines.push(`float ${tVar} = clamp(abs(${swiz}.y) * 0.9 + 0.25, 0.0, 1.0);`);
        break;
      }
      case 'octahedron':
        lines.push(`float ${dVar} = sdOctahedron(${lp}, ${f(node.s)} * uMorphScale);`);
        lines.push(`float ${tVar} = clamp((abs(${lp}.x) + abs(${lp}.y) + abs(${lp}.z)) * 0.35, 0.0, 1.0);`);
        break;
      case 'capsule': {
        const swiz = node.axis === 1 ? `${lp}.yxz` : node.axis === 2 ? `${lp}.xzy` : lp;
        lines.push(`float ${dVar} = sdCapsule(${swiz}, ${f(node.h)} * uMorphScale, ${f(node.r)});`);
        lines.push(`float ${tVar} = clamp(abs(${swiz}.y) / ${f(Math.max(0.2, node.h))}, 0.0, 1.0);`);
        break;
      }
      case 'hexPrism':
        lines.push(`float ${dVar} = sdHexPrism(${lp}, vec2(${f(node.h1)} * uMorphScale, ${f(node.h2)}));`);
        lines.push(`float ${tVar} = clamp(length(${lp}.xz) * 0.6, 0.0, 1.0);`);
        break;
      case 'gyroid':
        lines.push(`vec2 g_${id} = sdGyroid(${lp}, ${f(node.scale)} / max(0.55, uMorphScale), ${f(node.thick)}, ${f(node.bound)} * uMorphScale);`);
        lines.push(`float ${dVar} = g_${id}.x;`);
        lines.push(`float ${tVar} = g_${id}.y;`);
        break;
      case 'menger':
        lines.push(`vec2 m_${id} = sdMenger(${lp}, ${node.iters}, ${f(node.scale)} * uMorphScale);`);
        lines.push(`float ${dVar} = m_${id}.x;`);
        lines.push(`float ${tVar} = m_${id}.y;`);
        break;
      case 'apollonian':
        lines.push(`vec2 a_${id} = sdApollonian(${lp}, ${node.iters}, ${f(node.scale)}, ${f(node.c)} * uMorphScale);`);
        lines.push(`float ${dVar} = a_${id}.x;`);
        lines.push(`float ${tVar} = a_${id}.y;`);
        break;
      case 'coneRing':
        lines.push(`float ${dVar} = sdConeRing(${lp}, ${f(node.r)} * uMorphScale, ${f(node.h)}, ${f(node.t)});`);
        lines.push(`float ${tVar} = clamp(abs(${lp}.y) * 0.7 + 0.15, 0.0, 1.0);`);
        break;
      default:
        lines.push(`float ${dVar} = length(${lp}) - 1.0;`);
        lines.push(`float ${tVar} = 0.5;`);
    }

    lines.push(`vec3 ${outVar} = vec3(${dVar}, ${mat}, ${tVar});`);
    return lines.join('\n  ');
  }

  if (node.kind === 'mod') {
    const mp = `mp_${id}`;
    const childOut = `co_${id}`;
    lines.push(`vec3 ${mp} = ${pVar};`);
    let distScaleExpr = '1.0';
    let trapExpr = null;

    switch (node.type) {
      case 'kifs': {
        const fold = node.foldType || 'octa';
        const sc = f(node.scale);
        const iters = node.iters;
        lines.push(`float ks_${id} = 1.0;`);
        lines.push(`float kt_${id} = 1e4;`);
        lines.push(`float ka1_${id} = ${f(node.rot1)} * uMorphFold;`);
        lines.push(`float ka2_${id} = ${f(node.rot2)} * uMorphFold + sin(uTime * uTimeScale * 0.25) * 0.08;`);
        lines.push(`vec3 koff_${id} = ${v3(node.offset)} * (0.75 + 0.25 * uMorphFold);`);
        lines.push(`for (int i_${id} = 0; i_${id} < ${iters}; i_${id}++) {`);
        if (fold === 'tetra') {
          lines.push(`    if (${mp}.x + ${mp}.y < 0.0) ${mp}.xy = -${mp}.yx;`);
          lines.push(`    if (${mp}.x + ${mp}.z < 0.0) ${mp}.xz = -${mp}.zx;`);
          lines.push(`    if (${mp}.y + ${mp}.z < 0.0) ${mp}.yz = -${mp}.zy;`);
        } else if (fold === 'octa') {
          lines.push(`    ${mp} = abs(${mp});`);
          lines.push(`    if (${mp}.x < ${mp}.y) ${mp}.xy = ${mp}.yx;`);
          lines.push(`    if (${mp}.x < ${mp}.z) ${mp}.xz = ${mp}.zx;`);
          lines.push(`    if (${mp}.y < ${mp}.z) ${mp}.yz = ${mp}.zy;`);
        } else if (fold === 'box') {
          lines.push(`    ${mp} = abs(${mp}) - koff_${id} * 0.45;`);
          lines.push(`    if (${mp}.x < ${mp}.z) ${mp}.xz = ${mp}.zx;`);
        } else {
          // icosa-inspired mirror fold
          lines.push(`    ${mp} = abs(${mp});`);
          lines.push(`    vec3 n_${id} = normalize(vec3(0.57735, 0.35682, 0.73642));`);
          lines.push(`    ${mp} -= 2.0 * min(0.0, dot(${mp}, n_${id})) * n_${id};`);
          lines.push(`    if (${mp}.x < ${mp}.y) ${mp}.xy = ${mp}.yx;`);
        }
        lines.push(`    ${mp}.xz *= rot2(ka1_${id});`);
        lines.push(`    ${mp}.xy *= rot2(ka2_${id});`);
        lines.push(`    ${mp} = ${mp} * ${sc} - koff_${id} * (${sc} - 1.0);`);
        lines.push(`    ks_${id} *= ${sc};`);
        lines.push(`    kt_${id} = min(kt_${id}, dot(${mp}, ${mp}));`);
        lines.push(`}`);
        distScaleExpr = `ks_${id}`;
        trapExpr = `clamp(exp(-kt_${id} * 0.45), 0.0, 1.0)`;
        break;
      }
      case 'repeat': {
        const c = v3(node.cell);
        const l = v3(node.limit);
        lines.push(`vec3 rc_${id} = ${c};`);
        lines.push(`vec3 rid_${id} = clamp(round(${mp} / rc_${id}), -${l}, ${l});`);
        lines.push(`${mp} = ${mp} - rc_${id} * rid_${id};`);
        trapExpr = `clamp(length(rid_${id}) * 0.25, 0.0, 1.0)`;
        break;
      }
      case 'polarRepeat': {
        const count = f(node.count);
        const rad = f(node.radius);
        const ax = node.axis === 1 ? 'yz' : node.axis === 2 ? 'xy' : 'xz';
        lines.push(`float pa_${id} = atan(${mp}.${ax}.y, ${mp}.${ax}.x);`);
        lines.push(`float pr_${id} = length(${mp}.${ax});`);
        lines.push(`float psec_${id} = 6.2831853 / ${count};`);
        lines.push(`float pcell_${id} = floor((pa_${id} + 0.5 * psec_${id}) / psec_${id});`);
        lines.push(`pa_${id} = mod(pa_${id} + 0.5 * psec_${id}, psec_${id}) - 0.5 * psec_${id};`);
        lines.push(`${mp}.${ax} = vec2(cos(pa_${id}), sin(pa_${id})) * pr_${id} - vec2(${rad}, 0.0);`);
        distScaleExpr = `1.42`;
        trapExpr = `clamp(abs(sin(pcell_${id} * 1.37)) * 0.75 + 0.15, 0.0, 1.0)`;
        break;
      }
      case 'twist': {
        const amt = f(node.amount);
        const anim = node.animated ? ` * (0.8 + 0.35 * sin(uTime * uTimeScale * 0.5))` : '';
        lines.push(`float tw_${id} = ${amt} * uMorphWarp${anim};`);
        if (node.axis === 1) {
          lines.push(`${mp}.yz *= rot2(tw_${id} * ${mp}.x);`);
        } else {
          lines.push(`${mp}.xz *= rot2(tw_${id} * ${mp}.y);`);
        }
        distScaleExpr = `1.48`;
        break;
      }
      case 'bend': {
        const amt = f(node.amount);
        lines.push(`float bd_${id} = ${amt} * uMorphWarp;`);
        if (node.axis === 1) {
          lines.push(`${mp}.yz *= rot2(bd_${id} * clamp(${mp}.y, -3.5, 3.5));`);
        } else {
          lines.push(`${mp}.xy *= rot2(bd_${id} * clamp(${mp}.x, -3.5, 3.5));`);
        }
        distScaleExpr = `1.38`;
        break;
      }
      case 'warp': {
        const fq = f(node.freq);
        const am = f(node.amp);
        const sp = f(node.speed);
        lines.push(`float wt_${id} = uTime * uTimeScale * ${sp};`);
        lines.push(`vec3 wd_${id} = vec3(sin(${mp}.y * ${fq} + wt_${id}), sin(${mp}.z * ${fq} - wt_${id} * 0.8), cos(${mp}.x * ${fq} + wt_${id} * 0.6));`);
        lines.push(`${mp} += wd_${id} * (${am} * uMorphWarp);`);
        distScaleExpr = `1.45`;
        trapExpr = `clamp(length(wd_${id}) * 0.55, 0.0, 1.0)`;
        break;
      }
      case 'mirrorFold': {
        const pl = node.planes || 2;
        lines.push(`${mp}.xz *= rot2(${f(node.rot)} * uMorphFold);`);
        if (pl >= 1) lines.push(`${mp}.x = abs(${mp}.x) - ${f(node.offset[0])};`);
        if (pl >= 2) lines.push(`${mp}.z = abs(${mp}.z) - ${f(node.offset[2])};`);
        if (pl >= 3) lines.push(`${mp}.y = abs(${mp}.y) - ${f(node.offset[1])};`);
        distScaleExpr = `1.18`;
        break;
      }
      case 'shell': {
        // Applied to child's distance after evaluating child
        break;
      }
      case 'transform': {
        const pos = v3(node.pos);
        const rot = node.rot;
        const sc = f(node.scale);
        const spin = f(node.spinSpeed);
        lines.push(`${mp} -= ${pos};`);
        lines.push(`${mp}.xz *= rot2(${f(rot[1])} + uTime * uTimeScale * ${spin});`);
        lines.push(`${mp}.xy *= rot2(${f(rot[2])});`);
        lines.push(`${mp}.yz *= rot2(${f(rot[0])});`);
        lines.push(`${mp} /= ${sc};`);
        distScaleExpr = `(1.0 / ${sc})`;
        break;
      }
    }

    lines.push(compileNode(node.child, mp, childOut, ctx));

    if (node.type === 'shell') {
      const th = f(node.thick);
      if (node.layers === 2) {
        lines.push(`float sh_${id} = abs(abs(${childOut}.x) - ${th} * 1.4) - ${th} * 0.55;`);
      } else {
        lines.push(`float sh_${id} = abs(${childOut}.x) - ${th};`);
      }
      lines.push(`vec3 ${outVar} = vec3(sh_${id}, ${childOut}.y, mix(${childOut}.z, 0.85, 0.25));`);
    } else {
      const finalDist = `${childOut}.x / ${distScaleExpr}`;
      const finalTrap = trapExpr ? `mix(${childOut}.z, ${trapExpr}, 0.55)` : `${childOut}.z`;
      lines.push(`vec3 ${outVar} = vec3(${finalDist}, ${childOut}.y, ${finalTrap});`);
    }
    return lines.join('\n  ');
  }

  if (node.kind === 'op') {
    const lOut = `lo_${id}`;
    const rOut = `ro_${id}`;
    lines.push(compileNode(node.left, pVar, lOut, ctx));
    lines.push(compileNode(node.right, pVar, rOut, ctx));

    switch (node.type) {
      case 'smoothUnion':
        lines.push(`vec3 ${outVar} = opSmoothUnion(${lOut}, ${rOut}, ${f(node.k)} * uMorphSmooth);`);
        break;
      case 'smoothSubtract':
        lines.push(`vec3 ${outVar} = opSmoothSubtract(${lOut}, ${rOut}, ${f(node.k)} * uMorphSmooth);`);
        break;
      case 'smoothIntersect':
        lines.push(`vec3 ${outVar} = opSmoothIntersect(${lOut}, ${rOut}, ${f(node.k)} * uMorphSmooth);`);
        break;
      case 'chamferUnion':
        lines.push(`vec3 ${outVar} = opChamferUnion(${lOut}, ${rOut}, ${f(node.r)} * uMorphSmooth);`);
        break;
      case 'groovedUnion':
        lines.push(`vec3 ${outVar} = opGroovedUnion(${lOut}, ${rOut}, ${f(node.k)} * uMorphSmooth);`);
        break;
      case 'morph':
        lines.push(`float mf_${id} = clamp(${f(node.mixBase)} + ${f(node.mixAmp)} * sin(uTime * uTimeScale * ${f(node.speed)}), 0.05, 0.95);`);
        lines.push(`vec3 ${outVar} = mix(${lOut}, ${rOut}, mf_${id});`);
        break;
      default:
        lines.push(`vec3 ${outVar} = opSmoothUnion(${lOut}, ${rOut}, 0.25 * uMorphSmooth);`);
    }
    return lines.join('\n  ');
  }

  lines.push(`vec3 ${outVar} = vec3(length(${pVar}) - 1.0, 0.5, 0.5);`);
  return lines.join('\n  ');
}

/**
 * Compile automated camera trajectory GLSL code for a genome.
 */
function compileCameraPath(cam) {
  const rad = f(cam.radius);
  const h = f(cam.height);
  const hAmp = f(cam.heightAmp);
  const spd = f(cam.speed);
  const lh = f(cam.lookHeight);
  const rollAmp = f(cam.rollAmp);

  switch (cam.orbitMode) {
    case 'helix':
      return `
  float ca = uTime * uTimeScale * ${spd} + uCamAngleOffset;
  float rOsc = ${rad} * (0.86 + 0.18 * sin(ca * 0.7));
  ro = vec3(cos(ca) * rOsc, ${h} + sin(ca * 1.3) * ${hAmp}, sin(ca) * rOsc);
  ta = vec3(sin(ca * 0.4) * 0.4, ${lh} + cos(ca * 0.6) * 0.25, cos(ca * 0.4) * 0.4);
  roll = sin(ca * 0.8) * ${rollAmp};`;
    case 'pendulum':
      return `
  float ca = sin(uTime * uTimeScale * ${spd} * 1.4) * 1.35 + uCamAngleOffset;
  ro = vec3(cos(ca) * ${rad}, ${h} + cos(ca * 1.8) * ${hAmp}, sin(ca) * ${rad});
  ta = vec3(0.0, ${lh}, 0.0);
  roll = sin(ca) * ${rollAmp};`;
    case 'flythrough':
      return `
  float ca = uTime * uTimeScale * ${spd} * 0.9 + uCamAngleOffset;
  float rOsc = ${rad} * (0.72 + 0.28 * cos(ca * 0.85));
  ro = vec3(cos(ca) * rOsc, ${h} * 0.75 + sin(ca * 1.6) * ${hAmp}, sin(ca) * rOsc);
  float caAhead = ca + 0.55;
  ta = vec3(cos(caAhead) * 0.8, ${lh} + sin(caAhead * 1.2) * 0.35, sin(caAhead) * 0.8);
  roll = cos(ca * 0.9) * ${rollAmp};`;
    case 'orbital':
    default:
      return `
  float ca = uTime * uTimeScale * ${spd} + uCamAngleOffset;
  ro = vec3(cos(ca) * ${rad}, ${h} + sin(ca * 0.85) * ${hAmp}, sin(ca) * ${rad});
  ta = vec3(0.0, ${lh}, 0.0);
  roll = sin(ca * 0.5) * ${rollAmp};`;
  }
}

/**
 * Compile a full WebGL2 GLSL ES 3.00 fragment shader from a genome object.
 */
export function compileGenomeToGLSL(rawGenome) {
  const genome = sanitizeGenome(cloneGenome(rawGenome));
  const ctx = { counter: 0 };
  const mapBody = compileNode(genome.tree, 'p', 'res', ctx);
  const pal = genome.palette;
  const atm = genome.atmosphere;
  const cam = genome.camera;
  const ren = genome.render;

  // Normalize sun dir at compile time
  const sl = Math.hypot(atm.sunDir[0], atm.sunDir[1], atm.sunDir[2]) || 1;
  const sunNorm = [atm.sunDir[0] / sl, atm.sunDir[1] / sl, atm.sunDir[2] / sl];

  return `#version 300 es
precision highp float;

// Visual Darwinism — Compiled SDF World Shader
// Specimen: ${genome.id || 'live'} | Biome: ${genome.biome}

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
  ${mapBody}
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
  return clamp(1.0 - 2.4 * occ * ${f(atm.aoStrength)}, 0.08, 1.0);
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
    ${compileCameraPath(cam)}
  }

  vec3 cw = normalize(ta - ro);
  vec3 cp = vec3(sin(roll), cos(roll), 0.0);
  vec3 cu = normalize(cross(cw, cp));
  vec3 cv = cross(cu, cw);
  vec3 rd = normalize(uv.x * cu + uv.y * cv + ${f(cam.fov)} * cw);

  const vec3 palA = ${v3(pal.a)};
  const vec3 palB = ${v3(pal.b)};
  const vec3 palC = ${v3(pal.c)};
  const vec3 palD = ${v3(pal.d)};
  const vec3 sunDir = ${v3(sunNorm)};
  const vec3 sunCol = ${v3(atm.sunColor)};
  const vec3 skyTop = ${v3(atm.skyTop)};
  const vec3 skyHor = ${v3(atm.skyHorizon)};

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
  float tMax = ${f(ren.maxDist)};
  bool hit = false;
  vec3 hitData = vec3(0.0);
  float glowAccum = 0.0;

  for (int i = 0; i < ${ren.maxSteps}; i++) {
    vec3 p = ro + rd * t;
    vec3 h = mapScene(p);
    // Gentle camera clearance so automated orbital cameras never clip inside solid walls
    float camClear = length(p - ro) - 0.55;
    float d = max(h.x, -camClear);

    float nearGlow = exp(-abs(d) * ${f(pal.glowFalloff * 2.4)}) * 0.038;
    glowAccum += nearGlow * (0.35 + 0.65 * h.z);

    if (d < 0.0014 * (1.0 + t * 0.1)) {
      hit = true;
      hitData = h;
      break;
    }
    t += max(d * ${f(ren.stepScale)}, 0.008);
    if (t > tMax) break;
  }

  vec3 glowTint = iqPalette(0.55 + ${f(pal.glowShift)} + uPaletteShift, palA, palB, palC, palD);
  vec3 col = bgCol;

  if (hit) {
    vec3 pos = ro + rd * t;
    vec3 nor = calcNormal(pos);
    float ao = pow(calcAO(pos, nor), 1.35);
    float sha = calcSoftShadow(pos + nor * 0.014, sunDir, 0.04, 14.0, ${f(atm.shadowSoftness)});

    // Subtle procedural contour micro-strata for alien mineral/metallic richness
    float strata = 0.5 + 0.5 * sin(pos.y * 9.0 + pos.x * 4.0 + hitData.z * 8.0);
    float palT = mix(hitData.y, hitData.z, ${f(pal.trapColorWeight)}) + 0.14 * nor.y + 0.05 * strata + uPaletteShift;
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
    float specExp = mix(18.0, 128.0, 1.0 - ${f(pal.roughness)});
    float spec = pow(clamp(dot(nor, halfV), 0.0, 1.0), specExp) * (0.45 + 0.85 * ${f(pal.metallic)});
    float fresnel = pow(clamp(1.0 - max(dot(nor, -rd), 0.0), 0.0, 1.0), 3.4);

    vec3 lin = vec3(0.0);
    lin += dif * sha * sunCol * 1.95;
    lin += backDif * glowTint * ao * 0.42;
    lin += skyFill * (richHorizon * 2.2 + vec3(0.06, 0.08, 0.12)) * ao * 0.65;
    lin += vec3(0.03, 0.035, 0.05) * ao;

    col = albedo * lin;
    col += sunCol * spec * (0.2 + 0.8 * sha) * mix(vec3(1.0), albedo, ${f(pal.metallic)});
    col += glowTint * fresnel * ${f(atm.rimStrength * 1.15)} * (0.35 + 0.65 * ao);

    // Bioluminescent / plasma emissive veins along structural fold ridges
    float vein = smoothstep(0.72, 0.98, hitData.z) * (0.5 + 0.5 * strata);
    col += glowTint * vein * ${f(pal.glowStrength * 0.65)} * uGlowBoost;

    // Volumetric exponential distance fog
    float fogFac = 1.0 - exp(-t * t * ${f(atm.fogDensity * 0.065)} * uFogDensity - t * ${f(atm.fogDensity * 0.85)} * uFogDensity);
    vec3 fogCol = mix(bgCol, mix(richHorizon * 1.6, glowTint * 0.45, 0.32), ${f(atm.fogColorMix)});
    col = mix(col, fogCol, clamp(fogFac, 0.0, 0.94));
  }

  // Volumetric scatter glow accumulated along ray
  col += glowTint * glowAccum * ${f(atm.volumetricScatter * pal.glowStrength * 0.85)} * uGlowBoost * (0.65 + 0.35 * uFogDensity);

  // Subtle edge vignette + ACES filmic tone mapping + sRGB gamma
  float vig = 1.0 - 0.24 * dot(uv, uv);
  col *= vig;
  col = acesToneMap(col * 1.15);
  col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));

  fragColor = vec4(col, 1.0);
}
`;
}

export const VERTEX_SHADER_GLSL = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}
`;
