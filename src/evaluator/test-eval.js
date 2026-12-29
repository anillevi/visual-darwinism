/**
 * Smoke & calibration test for the Headless Chrome WebGL2 Fitness Evaluator.
 * Saves sample hero thumbnails to scratch so we can visually inspect real renders,
 * verifies true synchronous SwiftShader FPS timing, and checks disqualification gates.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRandomGenome } from '../genome/operators.js';
import { createChromeEvaluator } from './chrome-eval.js';

const outDir = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/12e559d8-77e5-4b31-9a01-170bf7c5a74e/scratch/smoke';
fs.mkdirSync(outDir, { recursive: true });

const evaluator = await createChromeEvaluator();
console.log('Headless Chrome WebGL2:', evaluator.rendererInfo);

try {
  let passed = 0;
  let totalFps = 0;

  for (let i = 0; i < 8; i++) {
    const g = createRandomGenome(2026 + i * 131, `smoke-${i}`, 0, i);
    const res = await evaluator.evaluateGenome(g);
    if (res.heroPng) {
      fs.writeFileSync(path.join(outDir, `${g.id}.png`), res.heroPng);
    }
    console.log(
      `[${g.id}] ${g.biome.padEnd(24)} | fps=${String(res.fps).padStart(6)} (${String(res.avgMs).padStart(5)}ms) | fit=${res.visualFitness.toFixed(4)} | ${
        res.disqualified ? 'DISQ: ' + res.disqualifyReason : 'PASS'
      }`,
      res.metrics
        ? `ent=${res.metrics.spatialEntropy} edge=${res.metrics.edgeStructureRatio} con=${res.metrics.depthContrast} col=${res.metrics.colorHarmony} sym=${res.metrics.symmetryBreaking} tmp=${res.metrics.temporalCoherence}`
        : ''
    );
    assert.equal(res.compiled, true, `Archetype ${i} must compile cleanly`);
    assert.equal(res.consoleErrors.length, 0, 'Must have zero console errors');
    if (!res.disqualified) {
      passed++;
      totalFps += res.fps;
    }
  }

  // Test degenerate solid-color / empty world disqualification
  const emptyGenome = createRandomGenome(9999, 'degen-empty', 0, 0);
  emptyGenome.tree = { kind: 'prim', type: 'sphere', r: 0.35, offset: [0, 0, 0], matId: 0.5 };
  emptyGenome.camera.radius = 8.2;
  emptyGenome.atmosphere.skyTop = [0.02, 0.02, 0.02];
  emptyGenome.atmosphere.skyHorizon = [0.05, 0.05, 0.05];
  const degenRes = await evaluator.evaluateGenome(emptyGenome);
  console.log(
    `[degen-empty] fps=${degenRes.fps} | fit=${degenRes.visualFitness.toFixed(4)} | disq=${degenRes.disqualified} (${degenRes.disqualifyReason || 'low score'})`
  );
  assert.equal(degenRes.disqualified, true, 'Empty/solid degenerate genome must be disqualified');

  console.log(`\nSmoke test complete: ${passed}/8 passed >=45 FPS gate (avg passing FPS: ${(totalFps / Math.max(1, passed)).toFixed(1)}).`);
} finally {
  await evaluator.close();
}
