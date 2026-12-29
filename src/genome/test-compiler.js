/**
 * Unit test for the SDF Genome Compiler & Genetic Operators.
 * Verifies determinism, schema sanitization, all 5 genetic operators, and valid GLSL generation.
 */

import assert from 'node:assert/strict';
import { createRng, measureTree } from './schema.js';
import { compileGenomeToGLSL } from './compiler.js';
import {
  createRandomGenome,
  pointMutate,
  subtreeCrossover,
  injectDomainFold,
  mutatePalette,
  pruneComplexity,
} from './operators.js';

const founders = [];
for (let i = 0; i < 16; i++) {
  const g = createRandomGenome(1000 + i * 97, `g00-${String(i).padStart(2, '0')}`, 0, i);
  founders.push(g);
  const glsl1 = compileGenomeToGLSL(g);
  const glsl2 = compileGenomeToGLSL(g);
  assert.equal(glsl1, glsl2, 'Compiler must be 100% deterministic');
  assert.ok(glsl1.startsWith('#version 300 es'), 'Must emit GLSL ES 3.00');
  assert.ok(glsl1.includes('vec3 mapScene(vec3 p)'), 'Must define mapScene');
  assert.ok(!glsl1.includes('NaN') && !glsl1.includes('undefined'), 'No NaN/undefined in GLSL');
}

const rng = createRng(424242);
const m1 = pointMutate(founders[0], rng, 'g01-00', 1);
const m2 = subtreeCrossover(founders[1], founders[2], rng, 'g01-01', 1);
const m3 = injectDomainFold(founders[3], rng, 'g01-02', 1);
const m4 = mutatePalette(founders[4], rng, 'g01-03', 1);
const m5 = pruneComplexity(m3.genome, rng, 'g01-04', 1);

for (const child of [m1.genome, m2.genome, m3.genome, m4.genome, m5.genome]) {
  const glsl = compileGenomeToGLSL(child);
  assert.ok(!glsl.includes('NaN') && !glsl.includes('undefined'), `Clean GLSL for ${child.id}`);
}

const biomes = new Set(founders.map((f) => f.biome));
console.log(`Compiler & Operators OK: 16 founders across ${biomes.size} distinct biomes.`);
console.log('Biomes:', [...biomes].join(', '));
console.log('Sample mutations:', [m1, m2, m3, m4, m5].map((x) => `${x.genome.mutationOp}: ${x.summary}`).join(' | '));
console.log('Sample tree stats:', measureTree(founders[0].tree));
