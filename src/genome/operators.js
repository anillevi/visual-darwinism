/**
 * Visual Darwinism — Genetic Operators & Procedural Founder Generator
 * Pure ESM (browser + Node compatible).
 *
 * Operators:
 *  - pointMutate: perturb numeric genes / swap leaf or combinator types
 *  - subtreeCrossover: graft AST subtree from parent B into parent A + blend phenotype genes
 *  - injectDomainFold: wrap a subtree with a spatial domain-fold / warp / shell modifier
 *  - mutatePalette: evolve Inigo Quilez cosine palette & volumetric atmosphere
 *  - pruneComplexity: collapse redundant nodes, trim heavy loop iterations & raymarch steps
 */

import {
  PRIMITIVE_TYPES,
  MODIFIER_TYPES,
  OPERATOR_TYPES,
  ORBIT_MODES,
  KIFS_FOLD_TYPES,
  CURATED_PALETTES,
  createRng,
  randRange,
  randInt,
  pick,
  clamp,
  roundNum,
  cloneGenome,
  measureTree,
  sanitizeGenome,
} from './schema.js';
import { generateSpecimenName } from './names.js';

export function randomPrimitive(rng, allowedTypes = PRIMITIVE_TYPES) {
  const type = pick(rng, allowedTypes);
  const offset = [
    roundNum(randRange(rng, -0.7, 0.7)),
    roundNum(randRange(rng, -0.5, 0.5)),
    roundNum(randRange(rng, -0.7, 0.7)),
  ];
  const matId = roundNum(randRange(rng, 0.08, 0.92));

  switch (type) {
    case 'sphere':
      return { kind: 'prim', type, r: roundNum(randRange(rng, 0.65, 1.35)), offset, matId };
    case 'roundBox':
      return {
        kind: 'prim',
        type,
        size: [
          roundNum(randRange(rng, 0.45, 1.25)),
          roundNum(randRange(rng, 0.45, 1.35)),
          roundNum(randRange(rng, 0.45, 1.25)),
        ],
        round: roundNum(randRange(rng, 0.04, 0.18)),
        offset,
        matId,
      };
    case 'torus':
      return {
        kind: 'prim',
        type,
        R: roundNum(randRange(rng, 0.75, 1.45)),
        r: roundNum(randRange(rng, 0.16, 0.36)),
        axis: randInt(rng, 0, 2),
        offset,
        matId,
      };
    case 'octahedron':
      return { kind: 'prim', type, s: roundNum(randRange(rng, 0.75, 1.55)), offset, matId };
    case 'capsule':
      return {
        kind: 'prim',
        type,
        r: roundNum(randRange(rng, 0.16, 0.38)),
        h: roundNum(randRange(rng, 0.55, 1.3)),
        axis: randInt(rng, 0, 2),
        offset,
        matId,
      };
    case 'hexPrism':
      return {
        kind: 'prim',
        type,
        h1: roundNum(randRange(rng, 0.45, 1.05)),
        h2: roundNum(randRange(rng, 0.45, 1.25)),
        offset,
        matId,
      };
    case 'gyroid':
      return {
        kind: 'prim',
        type,
        scale: roundNum(randRange(rng, 2.0, 3.8)),
        thick: roundNum(randRange(rng, 0.06, 0.14)),
        bound: roundNum(randRange(rng, 1.7, 2.6)),
        offset: [0, 0, 0],
        matId,
      };
    case 'menger':
      return {
        kind: 'prim',
        type,
        iters: randInt(rng, 2, 3),
        scale: roundNum(randRange(rng, 1.2, 1.85)),
        offset: [0, 0, 0],
        matId,
      };
    case 'apollonian':
      return {
        kind: 'prim',
        type,
        iters: randInt(rng, 3, 4),
        scale: roundNum(randRange(rng, 1.2, 1.46)),
        c: roundNum(randRange(rng, 0.95, 1.22)),
        offset: [0, 0, 0],
        matId,
      };
    case 'coneRing':
      return {
        kind: 'prim',
        type,
        r: roundNum(randRange(rng, 0.75, 1.35)),
        h: roundNum(randRange(rng, 0.55, 1.2)),
        t: roundNum(randRange(rng, 0.1, 0.24)),
        offset,
        matId,
      };
    default:
      return { kind: 'prim', type: 'octahedron', s: 1.1, offset: [0, 0, 0], matId };
  }
}

export function randomModifier(rng, child, allowedTypes = MODIFIER_TYPES) {
  const type = pick(rng, allowedTypes);
  switch (type) {
    case 'kifs':
      return {
        kind: 'mod',
        type,
        iters: randInt(rng, 3, 4),
        scale: roundNum(randRange(rng, 1.55, 2.02)),
        offset: [
          roundNum(randRange(rng, 0.65, 1.35)),
          roundNum(randRange(rng, 0.55, 1.25)),
          roundNum(randRange(rng, 0.65, 1.35)),
        ],
        rot1: roundNum(randRange(rng, -0.95, 0.95)),
        rot2: roundNum(randRange(rng, -0.85, 0.85)),
        foldType: pick(rng, KIFS_FOLD_TYPES),
        child,
      };
    case 'repeat':
      return {
        kind: 'mod',
        type,
        cell: [
          roundNum(randRange(rng, 3.6, 5.8)),
          roundNum(randRange(rng, 3.8, 6.2)),
          roundNum(randRange(rng, 3.6, 5.8)),
        ],
        limit: [randInt(rng, 1, 2), randInt(rng, 0, 1), randInt(rng, 1, 2)],
        child,
      };
    case 'polarRepeat':
      return {
        kind: 'mod',
        type,
        count: randInt(rng, 5, 10),
        radius: roundNum(randRange(rng, 1.0, 2.1)),
        axis: pick(rng, [0, 0, 2]),
        child,
      };
    case 'twist':
      return {
        kind: 'mod',
        type,
        amount: roundNum(randRange(rng, -0.75, 0.75)),
        axis: randInt(rng, 0, 1),
        animated: rng() > 0.45,
        child,
      };
    case 'bend':
      return {
        kind: 'mod',
        type,
        amount: roundNum(randRange(rng, -0.4, 0.4)),
        axis: randInt(rng, 0, 1),
        child,
      };
    case 'warp':
      return {
        kind: 'mod',
        type,
        freq: roundNum(randRange(rng, 1.1, 2.4)),
        amp: roundNum(randRange(rng, 0.08, 0.22)),
        speed: roundNum(randRange(rng, 0.25, 0.7)),
        child,
      };
    case 'mirrorFold':
      return {
        kind: 'mod',
        type,
        planes: randInt(rng, 2, 3),
        offset: [
          roundNum(randRange(rng, 0.35, 1.05)),
          roundNum(randRange(rng, 0.25, 0.85)),
          roundNum(randRange(rng, 0.35, 1.05)),
        ],
        rot: roundNum(randRange(rng, -0.65, 0.65)),
        child,
      };
    case 'shell':
      return {
        kind: 'mod',
        type,
        thick: roundNum(randRange(rng, 0.05, 0.13)),
        layers: rng() > 0.65 ? 2 : 1,
        child,
      };
    case 'transform':
      return {
        kind: 'mod',
        type,
        pos: [
          roundNum(randRange(rng, -0.5, 0.5)),
          roundNum(randRange(rng, -0.4, 0.4)),
          roundNum(randRange(rng, -0.5, 0.5)),
        ],
        rot: [
          roundNum(randRange(rng, -0.9, 0.9)),
          roundNum(randRange(rng, -1.5, 1.5)),
          roundNum(randRange(rng, -0.9, 0.9)),
        ],
        scale: roundNum(randRange(rng, 0.8, 1.25)),
        spinSpeed: roundNum(randRange(rng, -0.22, 0.22)),
        child,
      };
    default:
      return { kind: 'mod', type: 'twist', amount: 0.35, axis: 0, animated: true, child };
  }
}

export function randomOperator(rng, left, right, allowedTypes = OPERATOR_TYPES) {
  const type = pick(rng, allowedTypes);
  switch (type) {
    case 'smoothUnion':
      return { kind: 'op', type, k: roundNum(randRange(rng, 0.14, 0.48)), left, right };
    case 'smoothSubtract':
      return { kind: 'op', type, k: roundNum(randRange(rng, 0.08, 0.28)), left, right };
    case 'smoothIntersect':
      return { kind: 'op', type, k: roundNum(randRange(rng, 0.08, 0.28)), left, right };
    case 'chamferUnion':
      return { kind: 'op', type, r: roundNum(randRange(rng, 0.08, 0.25)), left, right };
    case 'groovedUnion':
      return { kind: 'op', type, k: roundNum(randRange(rng, 0.14, 0.34)), left, right };
    case 'morph':
      return {
        kind: 'op',
        type,
        mixBase: roundNum(randRange(rng, 0.35, 0.65)),
        mixAmp: roundNum(randRange(rng, 0.06, 0.18)),
        speed: roundNum(randRange(rng, 0.25, 0.6)),
        left,
        right,
      };
    default:
      return { kind: 'op', type: 'smoothUnion', k: 0.25, left, right };
  }
}

/**
 * Generate a rich, diverse founder genome using an architectural archetype hint
 * so initial population spans genuinely distinct structural families.
 */
export function createRandomGenome(seed, id = 'g00-00', generation = 0, archetypeIndex = -1) {
  const rng = createRng(seed);
  const arch = archetypeIndex >= 0 ? archetypeIndex % 8 : randInt(rng, 0, 7);

  const simplePrims = ['sphere', 'roundBox', 'torus', 'octahedron', 'capsule', 'hexPrism', 'coneRing'];
  let tree;

  switch (arch) {
    case 0: {
      // Kaleidoscopic Citadel (KIFS + CSG core)
      const core = randomOperator(
        rng,
        randomPrimitive(rng, ['roundBox', 'octahedron', 'hexPrism']),
        randomPrimitive(rng, ['torus', 'coneRing', 'capsule']),
        ['smoothUnion', 'groovedUnion', 'chamferUnion']
      );
      tree = randomModifier(rng, core, ['kifs']);
      if (rng() > 0.45) tree = randomModifier(rng, tree, ['twist', 'transform']);
      break;
    }
    case 1: {
      // Gyroid Bio-Lattice + sculpted pillars or shell
      const gyr = randomPrimitive(rng, ['gyroid']);
      const accent = randomModifier(rng, randomPrimitive(rng, ['torus', 'capsule', 'coneRing']), ['polarRepeat']);
      tree = randomOperator(rng, gyr, accent, ['smoothUnion', 'groovedUnion']);
      if (rng() > 0.4) tree = randomModifier(rng, tree, ['twist', 'warp']);
      break;
    }
    case 2: {
      // Menger Brutalist Monolith + carved cavities / polar columns
      const mng = randomPrimitive(rng, ['menger']);
      const sub = randomPrimitive(rng, ['octahedron', 'torus', 'sphere']);
      let base = randomOperator(rng, mng, sub, ['smoothSubtract', 'groovedUnion', 'chamferUnion']);
      if (rng() > 0.35) base = randomModifier(rng, base, ['mirrorFold', 'twist', 'repeat']);
      tree = base;
      break;
    }
    case 3: {
      // Apollonian Coral Reef
      const apo = randomPrimitive(rng, ['apollonian']);
      const ring = randomModifier(rng, randomPrimitive(rng, ['torus', 'coneRing', 'hexPrism']), ['transform']);
      tree = randomOperator(rng, apo, ring, ['smoothUnion', 'groovedUnion']);
      if (rng() > 0.5) tree = randomModifier(rng, tree, ['warp', 'bend']);
      break;
    }
    case 4: {
      // Ribbed Orbital Reliquary (Polar + Shell + CSG)
      const p1 = randomPrimitive(rng, ['torus', 'coneRing', 'hexPrism', 'roundBox']);
      const p2 = randomPrimitive(rng, ['capsule', 'octahedron', 'sphere']);
      const comb = randomOperator(rng, p1, p2, ['smoothUnion', 'smoothSubtract', 'chamferUnion']);
      const shelled = randomModifier(rng, comb, ['shell']);
      tree = randomModifier(rng, shelled, ['polarRepeat']);
      if (rng() > 0.4) tree = randomModifier(rng, tree, ['twist']);
      break;
    }
    case 5: {
      // Tessellated Expanse (Bounded repeat of folded architecture)
      const p1 = randomPrimitive(rng, simplePrims);
      const p2 = randomPrimitive(rng, simplePrims);
      const comb = randomOperator(rng, p1, p2, ['groovedUnion', 'smoothUnion', 'chamferUnion']);
      const folded = randomModifier(rng, comb, ['mirrorFold', 'polarRepeat']);
      tree = randomModifier(rng, folded, ['repeat']);
      break;
    }
    case 6: {
      // Icosahedral Sanctuary (Icosa KIFS + morphing core)
      const left = randomPrimitive(rng, ['roundBox', 'hexPrism', 'coneRing']);
      const right = randomPrimitive(rng, ['octahedron', 'torus']);
      const morphed = randomOperator(rng, left, right, ['morph', 'groovedUnion']);
      const kifs = randomModifier(rng, morphed, ['kifs']);
      kifs.foldType = 'icosa';
      tree = kifs;
      break;
    }
    default: {
      // Warped Alien Spire (Twist + Warp + Layered CSG)
      const a = randomModifier(rng, randomPrimitive(rng, ['hexPrism', 'capsule', 'roundBox']), ['polarRepeat']);
      const b = randomModifier(rng, randomPrimitive(rng, ['torus', 'coneRing']), ['shell']);
      const c = randomOperator(rng, a, b, ['smoothUnion', 'groovedUnion', 'smoothSubtract']);
      tree = randomModifier(rng, randomModifier(rng, c, ['twist', 'bend']), ['warp']);
      break;
    }
  }

  // Palette seeded from curated harmonic palettes + gentle random variation
  const basePal = CURATED_PALETTES[randInt(rng, 0, CURATED_PALETTES.length - 1)];
  const jitterVec = (arr, amt, lo, hi) =>
    arr.map((v) => roundNum(clamp(v + randRange(rng, -amt, amt), lo, hi)));

  const palette = {
    a: jitterVec(basePal.a, 0.08, 0.22, 0.68),
    b: jitterVec(basePal.b, 0.08, 0.2, 0.52),
    c: jitterVec(basePal.c, 0.14, 0.55, 1.35),
    d: jitterVec(basePal.d, 0.15, 0.0, 1.0),
    glowShift: roundNum(randRange(rng, 0.15, 0.85)),
    glowStrength: roundNum(randRange(rng, 0.35, 0.95)),
    glowFalloff: roundNum(randRange(rng, 1.3, 2.6)),
    metallic: roundNum(randRange(rng, 0.2, 0.72)),
    roughness: roundNum(randRange(rng, 0.22, 0.62)),
    trapColorWeight: roundNum(randRange(rng, 0.45, 0.92)),
  };

  // Coherent atmosphere derived partly from palette
  const darkBase = randRange(rng, 0.02, 0.08);
  const horizonBoost = randRange(rng, 0.14, 0.32);
  const atmosphere = {
    skyTop: [
      roundNum(clamp(darkBase + palette.a[0] * 0.14, 0.01, 0.24)),
      roundNum(clamp(darkBase + palette.a[1] * 0.16, 0.02, 0.26)),
      roundNum(clamp(darkBase + palette.a[2] * 0.22, 0.03, 0.3)),
    ],
    skyHorizon: [
      roundNum(clamp(horizonBoost * palette.a[0] * 1.4, 0.06, 0.48)),
      roundNum(clamp(horizonBoost * palette.a[1] * 1.4, 0.08, 0.5)),
      roundNum(clamp(horizonBoost * palette.a[2] * 1.5, 0.1, 0.55)),
    ],
    fogDensity: roundNum(randRange(rng, 0.022, 0.065)),
    fogColorMix: roundNum(randRange(rng, 0.45, 0.85)),
    volumetricScatter: roundNum(randRange(rng, 0.18, 0.48)),
    sunDir: [
      roundNum(randRange(rng, -0.9, 0.9)),
      roundNum(randRange(rng, 0.35, 0.95)),
      roundNum(randRange(rng, -0.9, 0.9)),
    ],
    sunColor: [
      roundNum(randRange(rng, 0.85, 1.08)),
      roundNum(randRange(rng, 0.82, 1.02)),
      roundNum(randRange(rng, 0.72, 1.0)),
    ],
    aoStrength: roundNum(randRange(rng, 0.68, 0.95)),
    shadowSoftness: roundNum(randRange(rng, 6.0, 16.0)),
    rimStrength: roundNum(randRange(rng, 0.35, 0.85)),
  };

  const camera = {
    radius: roundNum(randRange(rng, 4.4, 6.6)),
    height: roundNum(randRange(rng, 0.3, 2.0)),
    heightAmp: roundNum(randRange(rng, 0.35, 1.05)),
    speed: roundNum(randRange(rng, 0.18, 0.32)),
    fov: roundNum(randRange(rng, 1.2, 1.55)),
    lookHeight: roundNum(randRange(rng, -0.25, 0.25)),
    rollAmp: roundNum(randRange(rng, 0.02, 0.1)),
    orbitMode: pick(rng, ORBIT_MODES),
  };

  const render = {
    maxSteps: randInt(rng, 68, 88),
    maxDist: roundNum(randRange(rng, 32.0, 44.0)),
    stepScale: roundNum(randRange(rng, 0.76, 0.9)),
  };

  const genome = sanitizeGenome({
    id,
    generation,
    name: '',
    biome: '',
    parents: [],
    mutationOp: 'seed',
    mutationSummary: `Founder archetype #${arch}`,
    seed,
    tree,
    palette,
    atmosphere,
    camera,
    render,
  });
  genome.name = generateSpecimenName(seed, genome.biome);
  return genome;
}

/**
 * Collect references to all nodes in an AST along with parent pointers & replacement setters
 */
function collectNodeSlots(root) {
  const slots = [];
  const walk = (node, depth, setFn) => {
    if (!node) return;
    slots.push({ node, depth, replace: setFn });
    if (node.kind === 'mod') {
      walk(node.child, depth + 1, (n) => {
        node.child = n;
      });
    } else if (node.kind === 'op') {
      walk(node.left, depth + 1, (n) => {
        node.left = n;
      });
      walk(node.right, depth + 1, (n) => {
        node.right = n;
      });
    }
  };
  walk(root, 0, () => {});
  return slots;
}

/**
 * Genetic Operator 1: Point Mutation
 * Perturbs numeric parameters in AST nodes, camera, or atmosphere, with small chance
 * to swap a primitive or CSG combinator type.
 */
export function pointMutate(parent, rng, newId, generation) {
  const g = cloneGenome(parent);
  const seed = Math.floor(rng() * 0x7fffffff);
  const slots = collectNodeSlots(g.tree);
  const changes = [];

  const perturb = (val, scale = 0.22) => roundNum(val + randRange(rng, -scale, scale));

  // Mutate 1-2 AST nodes
  const count = randInt(rng, 1, Math.min(2, slots.length));
  for (let i = 0; i < count; i++) {
    const slot = pick(rng, slots);
    const n = slot.node;

    if (n.kind === 'prim' && rng() < 0.28) {
      const replacement = randomPrimitive(rng);
      replacement.matId = n.matId;
      if (slot.depth === 0) g.tree = replacement;
      else slot.replace(replacement);
      changes.push(`swap prim ${n.type}->${replacement.type}`);
      continue;
    }

    if (n.kind === 'op' && rng() < 0.3) {
      const oldType = n.type;
      const newOp = randomOperator(rng, n.left, n.right);
      if (slot.depth === 0) g.tree = newOp;
      else slot.replace(newOp);
      changes.push(`swap op ${oldType}->${newOp.type}`);
      continue;
    }

    // Numeric parameter jitter on this node
    let touched = false;
    for (const key of Object.keys(n)) {
      if (['kind', 'type', 'child', 'left', 'right'].includes(key)) continue;
      if (rng() > 0.55) continue;
      const val = n[key];
      if (typeof val === 'number') {
        if (['iters', 'count', 'axis', 'planes', 'layers'].includes(key)) {
          n[key] = val + (rng() > 0.5 ? 1 : -1);
        } else {
          n[key] = perturb(val, Math.max(0.08, Math.abs(val) * 0.28));
        }
        touched = true;
      } else if (Array.isArray(val) && val.every((x) => typeof x === 'number')) {
        if (key === 'limit') {
          n[key] = val.map((x) => x + (rng() > 0.5 ? 1 : -1));
        } else {
          n[key] = val.map((x) => perturb(x, 0.22));
        }
        touched = true;
      } else if (key === 'foldType') {
        n[key] = pick(rng, KIFS_FOLD_TYPES);
        touched = true;
      }
    }
    if (touched) changes.push(`tune ${n.type}`);
  }

  // Slight camera or atmosphere tweak
  if (rng() < 0.5) {
    g.camera.radius = perturb(g.camera.radius, 0.55);
    g.camera.height = perturb(g.camera.height, 0.4);
    g.camera.fov = perturb(g.camera.fov, 0.12);
    if (rng() < 0.2) g.camera.orbitMode = pick(rng, ORBIT_MODES);
    changes.push('adjust camera');
  }
  if (rng() < 0.45) {
    g.atmosphere.fogDensity = perturb(g.atmosphere.fogDensity, 0.015);
    g.atmosphere.volumetricScatter = perturb(g.atmosphere.volumetricScatter, 0.1);
    g.atmosphere.sunDir = g.atmosphere.sunDir.map((x) => perturb(x, 0.25));
    changes.push('shift lighting');
  }

  g.id = newId;
  g.generation = generation;
  g.parents = [parent.id];
  g.mutationOp = 'point_mutate';
  g.mutationSummary = changes.length ? changes.join(', ') : 'micro parameter drift';
  g.seed = seed;
  sanitizeGenome(g);
  g.name = generateSpecimenName(seed, g.biome);
  return { genome: g, summary: g.mutationSummary };
}

/**
 * Genetic Operator 2: Subtree Crossover
 * Grafts a subtree from parent B into parent A and blends material/atmosphere genes.
 */
export function subtreeCrossover(parentA, parentB, rng, newId, generation) {
  const g = cloneGenome(parentA);
  const donor = cloneGenome(parentB);
  const seed = Math.floor(rng() * 0x7fffffff);

  const targetSlots = collectNodeSlots(g.tree).filter((s) => s.depth >= 1);
  const donorSlots = collectNodeSlots(donor.tree);

  let summary = `hybridize ${parentA.biome} x ${parentB.biome}`;
  if (targetSlots.length > 0 && donorSlots.length > 0) {
    const target = pick(rng, targetSlots);
    // Prefer donor subtrees that keep total complexity reasonable
    const moderateDonors = donorSlots.filter((s) => measureTree(s.node).nodes <= 6);
    const chosenDonor = pick(rng, moderateDonors.length ? moderateDonors : donorSlots);
    target.replace(cloneGenome(chosenDonor.node));
    summary = `graft ${chosenDonor.node.type} from ${parentB.id} into ${target.node.type}`;
  } else {
    // Combine roots with a smooth CSG operator
    g.tree = randomOperator(rng, g.tree, donor.tree, ['smoothUnion', 'groovedUnion', 'chamferUnion']);
    summary = `fuse roots via ${g.tree.type}`;
  }

  // Blend palette & atmosphere smoothly
  const mix = randRange(rng, 0.25, 0.75);
  const lerpArr = (a, b, m) => a.map((v, i) => roundNum(v * (1 - m) + b[i] * m));
  if (rng() < 0.65) {
    g.palette.a = lerpArr(g.palette.a, donor.palette.a, mix);
    g.palette.b = lerpArr(g.palette.b, donor.palette.b, mix);
    g.palette.c = lerpArr(g.palette.c, donor.palette.c, mix);
    g.palette.d = lerpArr(g.palette.d, donor.palette.d, mix);
    g.palette.glowStrength = roundNum(g.palette.glowStrength * (1 - mix) + donor.palette.glowStrength * mix);
  }
  if (rng() < 0.5) {
    g.atmosphere.skyTop = lerpArr(g.atmosphere.skyTop, donor.atmosphere.skyTop, mix);
    g.atmosphere.skyHorizon = lerpArr(g.atmosphere.skyHorizon, donor.atmosphere.skyHorizon, mix);
    g.atmosphere.fogDensity = roundNum(g.atmosphere.fogDensity * (1 - mix) + donor.atmosphere.fogDensity * mix);
  }

  // Auto-prune if crossover created an excessively heavy tree
  const stats = measureTree(g.tree);
  if (stats.nodes > 13 || stats.heavyCost > 18) {
    if (g.tree.kind === 'op') {
      g.tree = rng() > 0.5 ? g.tree.left : g.tree.right;
      summary += ' (trimmed)';
    }
  }

  g.id = newId;
  g.generation = generation;
  g.parents = [parentA.id, parentB.id];
  g.mutationOp = 'subtree_crossover';
  g.mutationSummary = summary;
  g.seed = seed;
  sanitizeGenome(g);
  g.name = generateSpecimenName(seed, g.biome);
  return { genome: g, summary };
}

/**
 * Genetic Operator 3: Domain-Fold Injection
 * Wraps an AST slot with a spatial fold / symmetry / warp / shell modifier, or combines
 * a new primitive via smooth CSG to break symmetry.
 */
export function injectDomainFold(parent, rng, newId, generation) {
  const g = cloneGenome(parent);
  const seed = Math.floor(rng() * 0x7fffffff);
  const slots = collectNodeSlots(g.tree);
  const stats = measureTree(g.tree);

  const slot = pick(rng, slots);
  // Avoid stacking multiple KIFS loops which tank FPS
  const allowedMods =
    stats.heavyCost > 10
      ? ['polarRepeat', 'mirrorFold', 'twist', 'bend', 'shell', 'transform']
      : ['kifs', 'polarRepeat', 'mirrorFold', 'twist', 'bend', 'warp', 'shell', 'repeat'];

  let summary;
  if (rng() < 0.25 && stats.nodes < 9) {
    // Inject a binary CSG sculpting node
    const extraPrim = randomPrimitive(rng, ['torus', 'octahedron', 'hexPrism', 'coneRing', 'roundBox', 'capsule']);
    const wrapped = randomOperator(rng, cloneGenome(slot.node), extraPrim);
    if (slot.depth === 0) g.tree = wrapped;
    else slot.replace(wrapped);
    summary = `inject ${wrapped.type}(+${extraPrim.type})`;
  } else {
    const wrapped = randomModifier(rng, cloneGenome(slot.node), allowedMods);
    if (slot.depth === 0) g.tree = wrapped;
    else slot.replace(wrapped);
    summary = `inject ${wrapped.type}${wrapped.foldType ? `:${wrapped.foldType}` : ''} at depth ${slot.depth}`;
  }

  g.id = newId;
  g.generation = generation;
  g.parents = [parent.id];
  g.mutationOp = 'fold_inject';
  g.mutationSummary = summary;
  g.seed = seed;
  sanitizeGenome(g);
  g.name = generateSpecimenName(seed, g.biome);
  return { genome: g, summary };
}

/**
 * Genetic Operator 4: Palette & Atmosphere Mutation
 * Evolves Inigo Quilez cosine palette, emissive glow veins, metallic/roughness, and sky/fog.
 */
export function mutatePalette(parent, rng, newId, generation) {
  const g = cloneGenome(parent);
  const seed = Math.floor(rng() * 0x7fffffff);
  const changes = [];

  if (rng() < 0.35) {
    // Shift toward a distinct curated harmonic palette
    const target = pick(rng, CURATED_PALETTES);
    const blend = randRange(rng, 0.45, 0.9);
    for (const k of ['a', 'b', 'c', 'd']) {
      g.palette[k] = g.palette[k].map((v, i) => roundNum(v * (1 - blend) + target[k][i] * blend));
    }
    changes.push('re-harmonize cosine palette');
  } else {
    // Phase rotation & contrast shift in cosine space
    const phaseShift = randRange(rng, -0.35, 0.35);
    g.palette.d = g.palette.d.map((v) => roundNum((v + phaseShift + randRange(rng, -0.1, 0.1) + 2) % 1));
    g.palette.b = g.palette.b.map((v) => roundNum(clamp(v + randRange(rng, -0.1, 0.12), 0.18, 0.54)));
    g.palette.c = g.palette.c.map((v) => roundNum(clamp(v + randRange(rng, -0.2, 0.2), 0.5, 1.4)));
    changes.push('phase-shift IQ palette');
  }

  g.palette.glowShift = roundNum((g.palette.glowShift + randRange(rng, -0.25, 0.25) + 1) % 1);
  g.palette.glowStrength = roundNum(clamp(g.palette.glowStrength + randRange(rng, -0.22, 0.28), 0.15, 1.2));
  g.palette.metallic = roundNum(clamp(g.palette.metallic + randRange(rng, -0.18, 0.18), 0.08, 0.82));
  g.palette.roughness = roundNum(clamp(g.palette.roughness + randRange(rng, -0.18, 0.18), 0.15, 0.78));

  // Harmonize sky & fog with new palette
  const hueScale = randRange(rng, 0.15, 0.32);
  g.atmosphere.skyTop = [
    roundNum(clamp(0.02 + g.palette.a[0] * 0.16, 0.01, 0.22)),
    roundNum(clamp(0.02 + g.palette.a[1] * 0.16, 0.01, 0.24)),
    roundNum(clamp(0.04 + g.palette.a[2] * 0.22, 0.02, 0.28)),
  ];
  g.atmosphere.skyHorizon = [
    roundNum(clamp(hueScale * (g.palette.a[0] + g.palette.b[0] * 0.5), 0.06, 0.5)),
    roundNum(clamp(hueScale * (g.palette.a[1] + g.palette.b[1] * 0.5), 0.07, 0.52)),
    roundNum(clamp(hueScale * (g.palette.a[2] + g.palette.b[2] * 0.5), 0.08, 0.56)),
  ];
  g.atmosphere.volumetricScatter = roundNum(clamp(g.atmosphere.volumetricScatter + randRange(rng, -0.12, 0.15), 0.08, 0.65));
  changes.push('re-tint volumetric sky');

  g.id = newId;
  g.generation = generation;
  g.parents = [parent.id];
  g.mutationOp = 'palette_mutate';
  g.mutationSummary = changes.join(', ');
  g.seed = seed;
  sanitizeGenome(g);
  g.name = generateSpecimenName(seed, g.biome);
  return { genome: g, summary: g.mutationSummary };
}

/**
 * Genetic Operator 5: Complexity Pruning
 * Removes redundant modifiers, lowers heavy fractal iteration counts, collapses an op branch,
 * or trims raymarching steps to keep framerate snappy (>45 FPS).
 */
export function pruneComplexity(parent, rng, newId, generation) {
  const g = cloneGenome(parent);
  const seed = Math.floor(rng() * 0x7fffffff);
  const slots = collectNodeSlots(g.tree);
  const changes = [];

  const modSlots = slots.filter((s) => s.node.kind === 'mod');
  const opSlots = slots.filter((s) => s.node.kind === 'op');
  const heavyNodes = slots.filter((s) => ['kifs', 'menger', 'apollonian'].includes(s.node.type));
  const hasFractalPrim = slots.some((s) => ['gyroid', 'menger', 'apollonian'].includes(s.node.type));

  if (heavyNodes.length > 0 && rng() < 0.55) {
    const hn = pick(rng, heavyNodes).node;
    if (hn.iters > 2) {
      hn.iters -= 1;
      changes.push(`reduce ${hn.type} iters->${hn.iters}`);
    }
  }

  // Only prune a modifier if another structural fold or fractal primitive remains
  if ((modSlots.length > 2 || (modSlots.length > 1 && hasFractalPrim)) && rng() < 0.6) {
    const nonCoreMods = modSlots.filter((s) => ['transform', 'bend', 'warp', 'twist', 'repeat'].includes(s.node.type));
    const target = pick(rng, nonCoreMods.length ? nonCoreMods : modSlots);
    const removedType = target.node.type;
    if (target.depth === 0) g.tree = target.node.child;
    else target.replace(target.node.child);
    changes.push(`prune mod ${removedType}`);
  } else if (opSlots.length > 2) {
    const target = pick(rng, opSlots);
    const keepLeft = rng() > 0.5;
    const kept = keepLeft ? target.node.left : target.node.right;
    if (target.depth === 0) g.tree = kept;
    else target.replace(kept);
    changes.push(`collapse ${target.node.type}`);
  }

  if (g.render.maxSteps > 62) {
    g.render.maxSteps = Math.max(58, g.render.maxSteps - randInt(rng, 4, 12));
    g.render.stepScale = roundNum(clamp(g.render.stepScale + 0.04, 0.72, 0.94));
    changes.push(`optimize steps->${g.render.maxSteps}`);
  }

  g.id = newId;
  g.generation = generation;
  g.parents = [parent.id];
  g.mutationOp = 'complexity_prune';
  g.mutationSummary = changes.length ? changes.join(', ') : 'tighten raymarch budget';
  g.seed = seed;
  sanitizeGenome(g);
  g.name = generateSpecimenName(seed, g.biome);
  return { genome: g, summary: g.mutationSummary };
}

/**
 * Convenience dispatcher for live UI and evolution engine
 */
export function mutateGenome(parent, rng, newId, generation) {
  const stats = measureTree(parent.tree);
  const r = rng();
  // Automatically bias toward pruning if tree is getting heavy
  if (stats.nodes >= 10 || stats.heavyCost >= 14) {
    if (r < 0.45) return pruneComplexity(parent, rng, newId, generation);
    if (r < 0.78) return pointMutate(parent, rng, newId, generation);
    return mutatePalette(parent, rng, newId, generation);
  }
  if (r < 0.36) return pointMutate(parent, rng, newId, generation);
  if (r < 0.62) return injectDomainFold(parent, rng, newId, generation);
  if (r < 0.84) return mutatePalette(parent, rng, newId, generation);
  return pruneComplexity(parent, rng, newId, generation);
}
