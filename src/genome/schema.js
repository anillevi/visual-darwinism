/**
 * Visual Darwinism — Typed SDF Genome Schema & Validation
 * Pure ESM (browser + Node compatible, zero external dependencies).
 */

export const GENOME_VERSION = 1;

export const PRIMITIVE_TYPES = [
  'sphere',
  'roundBox',
  'torus',
  'octahedron',
  'capsule',
  'hexPrism',
  'gyroid',
  'menger',
  'apollonian',
  'coneRing',
];

export const MODIFIER_TYPES = [
  'kifs',
  'repeat',
  'polarRepeat',
  'twist',
  'bend',
  'warp',
  'mirrorFold',
  'shell',
  'transform',
];

export const OPERATOR_TYPES = [
  'smoothUnion',
  'smoothSubtract',
  'smoothIntersect',
  'chamferUnion',
  'groovedUnion',
  'morph',
];

export const ORBIT_MODES = ['orbital', 'helix', 'pendulum', 'flythrough'];
export const KIFS_FOLD_TYPES = ['tetra', 'octa', 'box', 'icosa'];

/**
 * Seeded deterministic PRNG (Mulberry32)
 */
export function createRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, min, max) {
  return min + (max - min) * rng();
}

export function randInt(rng, min, max) {
  return Math.floor(randRange(rng, min, max + 1));
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function roundNum(v, decimals = 4) {
  const f = 10 ** decimals;
  return Math.round(v * f) / f;
}

export function cloneGenome(g) {
  return JSON.parse(JSON.stringify(g));
}

/**
 * Count total AST nodes and max depth
 */
export function measureTree(node, depth = 0) {
  if (!node) return { nodes: 0, maxDepth: depth, prims: 0, mods: 0, ops: 0, heavyCost: 0 };
  if (node.kind === 'prim') {
    let heavyCost = 1;
    if (node.type === 'gyroid') heavyCost = 2.5;
    if (node.type === 'menger') heavyCost = 3.5 + (node.iters || 2) * 1.2;
    if (node.type === 'apollonian') heavyCost = 3.5 + (node.iters || 3) * 1.0;
    return { nodes: 1, maxDepth: depth, prims: 1, mods: 0, ops: 0, heavyCost };
  }
  if (node.kind === 'mod') {
    const c = measureTree(node.child, depth + 1);
    let modCost = 0.8;
    if (node.type === 'kifs') modCost = 2.0 + (node.iters || 3) * 1.1;
    if (node.type === 'warp') modCost = 1.4;
    return {
      nodes: 1 + c.nodes,
      maxDepth: c.maxDepth,
      prims: c.prims,
      mods: 1 + c.mods,
      ops: c.ops,
      heavyCost: modCost + c.heavyCost,
    };
  }
  if (node.kind === 'op') {
    const l = measureTree(node.left, depth + 1);
    const r = measureTree(node.right, depth + 1);
    return {
      nodes: 1 + l.nodes + r.nodes,
      maxDepth: Math.max(l.maxDepth, r.maxDepth),
      prims: l.prims + r.prims,
      mods: l.mods + r.mods,
      ops: 1 + l.ops + r.ops,
      heavyCost: 0.7 + l.heavyCost + r.heavyCost,
    };
  }
  return { nodes: 0, maxDepth: depth, prims: 0, mods: 0, ops: 0, heavyCost: 0 };
}

/**
 * Classify structural biome family from AST composition so novelty & gallery
 * can track distinct ecological niches (speciation).
 */
export function classifyBiome(genome) {
  const types = new Set();
  const foldTypes = new Set();
  const walk = (n) => {
    if (!n) return;
    types.add(`${n.kind}:${n.type}`);
    if (n.type === 'kifs' && n.foldType) foldTypes.add(n.foldType);
    if (n.child) walk(n.child);
    if (n.left) walk(n.left);
    if (n.right) walk(n.right);
  };
  walk(genome.tree);

  const hasKifs = types.has('mod:kifs');
  const hasGyroid = types.has('prim:gyroid');
  const hasMenger = types.has('prim:menger');
  const hasApollo = types.has('prim:apollonian');
  const hasRepeat = types.has('mod:repeat');
  const hasPolar = types.has('mod:polarRepeat');
  const hasTwist = types.has('mod:twist');
  const hasShell = types.has('mod:shell');
  const hasWarp = types.has('mod:warp');

  if (hasApollo && hasKifs) return 'Kaleidoscopic Reef';
  if (hasApollo) return 'Apollonian Coral';
  if (hasMenger && (hasRepeat || hasKifs)) return 'Brutalist Megastructure';
  if (hasMenger) return 'Menger Monolith';
  if (hasGyroid && (hasTwist || hasWarp)) return 'Organic Hyper-Cavern';
  if (hasGyroid) return 'Gyroid Bio-Lattice';
  if (hasKifs && foldTypes.has('icosa')) return 'Icosahedral Sanctuary';
  if (hasKifs && hasPolar) return 'Radial Fractal Temple';
  if (hasKifs) return 'Kaleidoscopic Citadel';
  if (hasPolar && hasShell) return 'Ribbed Orbital Reliquary';
  if (hasRepeat && hasTwist) return 'Helical Infinite Spire';
  if (hasRepeat) return 'Tessellated Expanse';
  if (hasPolar) return 'Symmetry Cathedral';
  if (hasTwist || hasWarp) return 'Warped Alien Terrain';
  return 'Sculpted Monolith';
}

/**
 * Extract structural signature vector for genome-level diversity inspection
 */
export function structuralSignature(genome) {
  const counts = {};
  const walk = (n) => {
    if (!n) return;
    const key = `${n.kind}:${n.type}`;
    counts[key] = (counts[key] || 0) + 1;
    if (n.child) walk(n.child);
    if (n.left) walk(n.left);
    if (n.right) walk(n.right);
  };
  walk(genome.tree);
  return counts;
}

/**
 * Curated Inigo Quilez cosine palette presets (starting seeds for evolution)
 */
export const CURATED_PALETTES = [
  // Deep bioluminescent abyss (teal / gold / obsidian)
  { a: [0.38, 0.42, 0.48], b: [0.42, 0.38, 0.36], c: [1.0, 0.9, 0.75], d: [0.05, 0.28, 0.52] },
  // Solar copper & turquoise patina
  { a: [0.48, 0.44, 0.42], b: [0.46, 0.35, 0.38], c: [0.85, 1.0, 0.9], d: [0.0, 0.18, 0.46] },
  // Volcanic ember & basalt
  { a: [0.45, 0.32, 0.28], b: [0.5, 0.36, 0.25], c: [1.0, 0.75, 0.5], d: [0.02, 0.16, 0.32] },
  // Arctic glacier & aurora emerald
  { a: [0.42, 0.52, 0.58], b: [0.35, 0.42, 0.38], c: [0.7, 1.0, 1.1], d: [0.45, 0.22, 0.12] },
  // Desert sandstone & cobalt zenith
  { a: [0.55, 0.46, 0.38], b: [0.38, 0.34, 0.42], c: [1.0, 0.85, 0.7], d: [0.1, 0.25, 0.58] },
  // Jade coral & warm ivory
  { a: [0.44, 0.52, 0.46], b: [0.4, 0.36, 0.32], c: [0.9, 1.05, 0.85], d: [0.32, 0.12, 0.48] },
  // Oxidized brass & deep ultramarine
  { a: [0.4, 0.42, 0.5], b: [0.48, 0.4, 0.38], c: [1.1, 0.95, 0.8], d: [0.15, 0.38, 0.65] },
  // Crimson canyon & pale sulfur mist
  { a: [0.52, 0.38, 0.35], b: [0.44, 0.38, 0.3], c: [0.95, 0.8, 0.65], d: [0.0, 0.22, 0.42] },
];

/**
 * Validate and sanitize a genome in place so parameters stay finite and safe
 */
export function sanitizeGenome(genome) {
  const cleanVec3 = (v, min, max, fallback = [0, 0, 0]) => {
    if (!Array.isArray(v) || v.length !== 3) return [...fallback];
    return v.map((x, i) => roundNum(clamp(Number.isFinite(x) ? x : fallback[i], min, max)));
  };

  const cleanNode = (node, depth = 0) => {
    if (!node || typeof node !== 'object') {
      return { kind: 'prim', type: 'sphere', r: 1.0, offset: [0, 0, 0], matId: 0.2 };
    }
    if (depth > 8 && node.kind !== 'prim') {
      return { kind: 'prim', type: 'octahedron', s: 1.0, offset: [0, 0, 0], matId: 0.5 };
    }
    if (node.kind === 'prim') {
      node.offset = cleanVec3(node.offset, -1.8, 1.8, [0, 0, 0]);
      node.matId = roundNum(clamp(node.matId ?? 0.3, 0, 1));
      switch (node.type) {
        case 'sphere':
          node.r = roundNum(clamp(node.r ?? 1.0, 0.35, 1.8));
          break;
        case 'roundBox':
          node.size = cleanVec3(node.size, 0.25, 1.6, [0.8, 0.8, 0.8]);
          node.round = roundNum(clamp(node.round ?? 0.08, 0.02, 0.25));
          break;
        case 'torus':
          node.R = roundNum(clamp(node.R ?? 1.0, 0.55, 1.8));
          node.r = roundNum(clamp(node.r ?? 0.25, 0.1, 0.48));
          node.axis = clamp(Math.round(node.axis ?? 0), 0, 2);
          break;
        case 'octahedron':
          node.s = roundNum(clamp(node.s ?? 1.1, 0.45, 1.9));
          break;
        case 'capsule':
          node.r = roundNum(clamp(node.r ?? 0.25, 0.1, 0.5));
          node.h = roundNum(clamp(node.h ?? 0.9, 0.35, 1.6));
          node.axis = clamp(Math.round(node.axis ?? 0), 0, 2);
          break;
        case 'hexPrism':
          node.h1 = roundNum(clamp(node.h1 ?? 0.7, 0.28, 1.3));
          node.h2 = roundNum(clamp(node.h2 ?? 0.9, 0.28, 1.6));
          break;
        case 'gyroid':
          node.scale = roundNum(clamp(node.scale ?? 2.6, 1.4, 4.4));
          node.thick = roundNum(clamp(node.thick ?? 0.08, 0.035, 0.18));
          node.bound = roundNum(clamp(node.bound ?? 2.2, 1.2, 3.2));
          break;
        case 'menger':
          node.iters = clamp(Math.round(node.iters ?? 2), 2, 3);
          node.scale = roundNum(clamp(node.scale ?? 1.5, 1.0, 2.2));
          break;
        case 'apollonian':
          node.iters = clamp(Math.round(node.iters ?? 4), 3, 5);
          node.scale = roundNum(clamp(node.scale ?? 1.3, 1.12, 1.55));
          node.c = roundNum(clamp(node.c ?? 1.05, 0.85, 1.35));
          break;
        case 'coneRing':
          node.r = roundNum(clamp(node.r ?? 1.0, 0.55, 1.6));
          node.h = roundNum(clamp(node.h ?? 0.8, 0.35, 1.5));
          node.t = roundNum(clamp(node.t ?? 0.16, 0.07, 0.3));
          break;
        default:
          node.type = 'sphere';
          node.r = 1.0;
      }
      return node;
    }

    if (node.kind === 'mod') {
      node.child = cleanNode(node.child, depth + 1);
      switch (node.type) {
        case 'kifs':
          node.iters = clamp(Math.round(node.iters ?? 3), 2, 5);
          node.scale = roundNum(clamp(node.scale ?? 1.75, 1.35, 2.2));
          node.offset = cleanVec3(node.offset, 0.35, 1.85, [0.9, 0.8, 0.7]);
          node.rot1 = roundNum(clamp(node.rot1 ?? 0.45, -1.4, 1.4));
          node.rot2 = roundNum(clamp(node.rot2 ?? -0.35, -1.4, 1.4));
          if (!KIFS_FOLD_TYPES.includes(node.foldType)) node.foldType = 'octa';
          break;
        case 'repeat':
          node.cell = cleanVec3(node.cell, 2.6, 7.5, [4.2, 4.2, 4.2]);
          node.limit = [
            clamp(Math.round(node.limit?.[0] ?? 2), 1, 4),
            clamp(Math.round(node.limit?.[1] ?? 1), 0, 3),
            clamp(Math.round(node.limit?.[2] ?? 2), 1, 4),
          ];
          break;
        case 'polarRepeat':
          node.count = clamp(Math.round(node.count ?? 6), 3, 12);
          node.radius = roundNum(clamp(node.radius ?? 1.4, 0.65, 2.6));
          node.axis = clamp(Math.round(node.axis ?? 0), 0, 2);
          break;
        case 'twist':
          node.amount = roundNum(clamp(node.amount ?? 0.4, -1.1, 1.1));
          node.axis = clamp(Math.round(node.axis ?? 0), 0, 1);
          node.animated = Boolean(node.animated);
          break;
        case 'bend':
          node.amount = roundNum(clamp(node.amount ?? 0.25, -0.55, 0.55));
          node.axis = clamp(Math.round(node.axis ?? 0), 0, 1);
          break;
        case 'warp':
          node.freq = roundNum(clamp(node.freq ?? 1.6, 0.7, 3.0));
          node.amp = roundNum(clamp(node.amp ?? 0.16, 0.05, 0.32));
          node.speed = roundNum(clamp(node.speed ?? 0.45, 0.15, 0.9));
          break;
        case 'mirrorFold':
          node.planes = clamp(Math.round(node.planes ?? 2), 1, 3);
          node.offset = cleanVec3(node.offset, 0.15, 1.4, [0.6, 0.4, 0.5]);
          node.rot = roundNum(clamp(node.rot ?? 0.3, -0.9, 0.9));
          break;
        case 'shell':
          node.thick = roundNum(clamp(node.thick ?? 0.08, 0.035, 0.18));
          node.layers = clamp(Math.round(node.layers ?? 1), 1, 2);
          break;
        case 'transform':
          node.pos = cleanVec3(node.pos, -1.6, 1.6, [0, 0, 0]);
          node.rot = cleanVec3(node.rot, -3.14, 3.14, [0, 0, 0]);
          node.scale = roundNum(clamp(node.scale ?? 1.0, 0.6, 1.5));
          node.spinSpeed = roundNum(clamp(node.spinSpeed ?? 0.12, -0.35, 0.35));
          break;
        default:
          return node.child;
      }
      return node;
    }

    if (node.kind === 'op') {
      node.left = cleanNode(node.left, depth + 1);
      node.right = cleanNode(node.right, depth + 1);
      switch (node.type) {
        case 'smoothUnion':
          node.k = roundNum(clamp(node.k ?? 0.28, 0.06, 0.65));
          break;
        case 'smoothSubtract':
        case 'smoothIntersect':
          node.k = roundNum(clamp(node.k ?? 0.18, 0.05, 0.45));
          break;
        case 'chamferUnion':
          node.r = roundNum(clamp(node.r ?? 0.16, 0.05, 0.35));
          break;
        case 'groovedUnion':
          node.k = roundNum(clamp(node.k ?? 0.22, 0.08, 0.42));
          break;
        case 'morph':
          node.mixBase = roundNum(clamp(node.mixBase ?? 0.5, 0.2, 0.8));
          node.mixAmp = roundNum(clamp(node.mixAmp ?? 0.15, 0.0, 0.25));
          node.speed = roundNum(clamp(node.speed ?? 0.4, 0.15, 0.85));
          break;
        default:
          node.type = 'smoothUnion';
          node.k = 0.25;
      }
      return node;
    }
    return node;
  };

  genome.version = GENOME_VERSION;
  genome.tree = cleanNode(genome.tree, 0);

  // Palette
  genome.palette = genome.palette || {};
  genome.palette.a = cleanVec3(genome.palette.a, 0.18, 0.72, [0.45, 0.45, 0.48]);
  genome.palette.b = cleanVec3(genome.palette.b, 0.15, 0.55, [0.42, 0.38, 0.35]);
  genome.palette.c = cleanVec3(genome.palette.c, 0.45, 1.45, [1.0, 0.9, 0.8]);
  genome.palette.d = cleanVec3(genome.palette.d, 0.0, 1.0, [0.05, 0.25, 0.55]);
  genome.palette.glowShift = roundNum(clamp(genome.palette.glowShift ?? 0.32, 0.0, 1.0));
  genome.palette.glowStrength = roundNum(clamp(genome.palette.glowStrength ?? 0.55, 0.1, 1.3));
  genome.palette.glowFalloff = roundNum(clamp(genome.palette.glowFalloff ?? 1.8, 0.9, 3.4));
  genome.palette.metallic = roundNum(clamp(genome.palette.metallic ?? 0.35, 0.05, 0.85));
  genome.palette.roughness = roundNum(clamp(genome.palette.roughness ?? 0.38, 0.12, 0.85));
  genome.palette.trapColorWeight = roundNum(clamp(genome.palette.trapColorWeight ?? 0.7, 0.15, 1.0));

  // Atmosphere
  genome.atmosphere = genome.atmosphere || {};
  genome.atmosphere.skyTop = cleanVec3(genome.atmosphere.skyTop, 0.01, 0.35, [0.03, 0.06, 0.12]);
  genome.atmosphere.skyHorizon = cleanVec3(genome.atmosphere.skyHorizon, 0.05, 0.65, [0.16, 0.24, 0.36]);
  genome.atmosphere.fogDensity = roundNum(clamp(genome.atmosphere.fogDensity ?? 0.045, 0.012, 0.11));
  genome.atmosphere.fogColorMix = roundNum(clamp(genome.atmosphere.fogColorMix ?? 0.65, 0.2, 0.95));
  genome.atmosphere.volumetricScatter = roundNum(clamp(genome.atmosphere.volumetricScatter ?? 0.28, 0.05, 0.7));
  genome.atmosphere.sunDir = cleanVec3(genome.atmosphere.sunDir, -1.0, 1.0, [0.6, 0.72, -0.45]);
  if (Math.hypot(...genome.atmosphere.sunDir) < 0.2) genome.atmosphere.sunDir = [0.6, 0.75, -0.4];
  genome.atmosphere.sunColor = cleanVec3(genome.atmosphere.sunColor, 0.45, 1.2, [1.0, 0.92, 0.82]);
  genome.atmosphere.aoStrength = roundNum(clamp(genome.atmosphere.aoStrength ?? 0.82, 0.35, 1.0));
  genome.atmosphere.shadowSoftness = roundNum(clamp(genome.atmosphere.shadowSoftness ?? 10.0, 4.0, 22.0));
  genome.atmosphere.rimStrength = roundNum(clamp(genome.atmosphere.rimStrength ?? 0.55, 0.1, 1.1));

  // Camera
  genome.camera = genome.camera || {};
  genome.camera.radius = roundNum(clamp(genome.camera.radius ?? 5.4, 3.6, 8.2));
  genome.camera.height = roundNum(clamp(genome.camera.height ?? 1.2, -1.5, 3.0));
  genome.camera.heightAmp = roundNum(clamp(genome.camera.heightAmp ?? 0.65, 0.1, 1.6));
  genome.camera.speed = roundNum(clamp(genome.camera.speed ?? 0.22, 0.12, 0.42));
  genome.camera.fov = roundNum(clamp(genome.camera.fov ?? 1.35, 1.05, 1.85));
  genome.camera.lookHeight = roundNum(clamp(genome.camera.lookHeight ?? 0.0, -0.8, 0.8));
  genome.camera.rollAmp = roundNum(clamp(genome.camera.rollAmp ?? 0.06, 0.0, 0.18));
  if (!ORBIT_MODES.includes(genome.camera.orbitMode)) genome.camera.orbitMode = 'orbital';

  // Render settings
  genome.render = genome.render || {};
  genome.render.maxSteps = clamp(Math.round(genome.render.maxSteps ?? 78), 52, 108);
  genome.render.maxDist = roundNum(clamp(genome.render.maxDist ?? 38.0, 24.0, 56.0));
  genome.render.stepScale = roundNum(clamp(genome.render.stepScale ?? 0.82, 0.62, 0.96));

  genome.biome = classifyBiome(genome);
  return genome;
}
