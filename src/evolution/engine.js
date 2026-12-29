/**
 * Visual Darwinism — Evolutionary Engine
 *
 * Implements:
 *   - Multi-objective visual fitness + perceptual novelty search (k-NN in 24-dim PNG descriptor space)
 *   - Explicit visual clone penalty & biome niche crowding to drive ecological speciation
 *   - Niche-preserving elitism + tournament selection (k=3)
 *   - All 5 genetic operators: point_mutate, subtree_crossover, fold_inject, palette_mutate, complexity_prune
 *   - Per-generation persistence (genomes, GLSL, fitness breakdowns, PNG thumbs, lineage.json, EVOLUTION_LOG.md)
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  createRng,
  cloneGenome,
  measureTree,
  roundNum,
} from '../genome/schema.js';
import {
  createRandomGenome,
  pointMutate,
  subtreeCrossover,
  injectDomainFold,
  mutatePalette,
  pruneComplexity,
} from '../genome/operators.js';
import { descriptorDistance } from '../evaluator/metrics.js';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Compute novelty score, clone penalty, and niche crowding for an evaluated generation.
 */
export function applyNoveltyAndSpeciation(evaluatedRecords, archiveDescriptors) {
  const valid = evaluatedRecords.filter((r) => !r.disqualified);
  const biomeCounts = {};
  for (const r of valid) {
    biomeCounts[r.genome.biome] = (biomeCounts[r.genome.biome] || 0) + 1;
  }

  for (const rec of evaluatedRecords) {
    if (rec.disqualified) {
      rec.noveltyScore = 0;
      rec.clonePenalty = 0;
      rec.nichePenalty = 0;
      rec.selectionScore = 0;
      rec.nearestVisualDist = 0;
      continue;
    }

    // Compare against all other valid peers in this generation + historical archive
    const peerDists = [];
    for (const other of valid) {
      if (other.genome.id === rec.genome.id) continue;
      peerDists.push(descriptorDistance(rec.descriptor, other.descriptor));
    }
    const allDists = [...peerDists];
    for (const archDesc of archiveDescriptors) {
      allDists.push(descriptorDistance(rec.descriptor, archDesc));
    }

    peerDists.sort((a, b) => a - b);
    allDists.sort((a, b) => a - b);

    const k = Math.min(5, allDists.length);
    const knnMean = k > 0 ? mean(allDists.slice(0, k)) : 0.35;
    // Normalize k-NN distance into 0..1 novelty score
    const noveltyScore = Math.min(1, knnMean / 0.28);

    // Explicit visual clone penalty against close peers in the same generation
    const nearestPeer = peerDists.length > 0 ? peerDists[0] : 0.3;
    const cloneThreshold = 0.095;
    const clonePenalty =
      nearestPeer < cloneThreshold ? 0.26 * (1 - nearestPeer / cloneThreshold) : 0;

    // Gentle biome crowding penalty so no single structural family crowds out others
    const bCount = biomeCounts[rec.genome.biome] || 1;
    const nichePenalty = bCount > 3 ? Math.min(0.12, (bCount - 3) * 0.032) : 0;

    const selectionScore = Math.max(
      0,
      0.78 * rec.visualFitness + 0.22 * noveltyScore - clonePenalty - nichePenalty
    );

    rec.noveltyScore = roundNum(noveltyScore, 4);
    rec.clonePenalty = roundNum(clonePenalty, 4);
    rec.nichePenalty = roundNum(nichePenalty, 4);
    rec.nearestVisualDist = roundNum(nearestPeer, 4);
    rec.selectionScore = roundNum(selectionScore, 4);
  }

  // Sort generation by selectionScore descending
  evaluatedRecords.sort((a, b) => {
    if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1;
    return b.selectionScore - a.selectionScore;
  });
}

/**
 * Tournament selection (k=3) from valid records
 */
function tournamentPick(validRecords, rng, k = 3, excludeId = null) {
  const pool = excludeId ? validRecords.filter((r) => r.genome.id !== excludeId) : validRecords;
  const src = pool.length ? pool : validRecords;
  let best = src[Math.floor(rng() * src.length)];
  for (let i = 1; i < k; i++) {
    const cand = src[Math.floor(rng() * src.length)];
    if (cand.selectionScore > best.selectionScore) best = cand;
  }
  return best;
}

/**
 * Breed the next generation via niche elitism + tournament selection + 5 genetic operators
 */
export function produceNextGeneration(prevRecords, nextGenIdx, popSize, rng) {
  const valid = prevRecords.filter((r) => !r.disqualified);
  const nextGenomes = [];
  const nextId = (slot) => `g${pad2(nextGenIdx)}-${pad2(slot)}`;

  if (valid.length < 3) {
    // Catastrophic recovery fallback
    for (let i = 0; i < popSize; i++) {
      nextGenomes.push(
        createRandomGenome(Math.floor(rng() * 0x7fffffff), nextId(i), nextGenIdx, i)
      );
    }
    return nextGenomes;
  }

  // 1. Niche-preserving Elitism (top 4: #1 overall + up to 3 top distinct biomes)
  const elites = [];
  const usedBiomes = new Set();
  const usedIds = new Set();

  // Always preserve overall visual champion
  const bestVisual = [...valid].sort((a, b) => b.visualFitness - a.visualFitness)[0];
  elites.push(bestVisual);
  usedBiomes.add(bestVisual.genome.biome);
  usedIds.add(bestVisual.genome.id);

  // Preserve top specimens from distinct biomes (speciation protection)
  for (const rec of valid) {
    if (elites.length >= 4) break;
    if (usedIds.has(rec.genome.id)) continue;
    if (!usedBiomes.has(rec.genome.biome)) {
      elites.push(rec);
      usedBiomes.add(rec.genome.biome);
      usedIds.add(rec.genome.id);
    }
  }
  // Fill remaining elite slots if < 4 biomes existed
  for (const rec of valid) {
    if (elites.length >= 4) break;
    if (!usedIds.has(rec.genome.id)) {
      elites.push(rec);
      usedIds.add(rec.genome.id);
    }
  }

  for (const elite of elites) {
    const g = cloneGenome(elite.genome);
    const id = nextId(nextGenomes.length);
    g.id = id;
    g.generation = nextGenIdx;
    g.parents = [elite.genome.id];
    g.mutationOp = 'elite_carry';
    g.mutationSummary = `Elite survivor from ${elite.genome.id} (${elite.genome.biome}, fit=${elite.visualFitness.toFixed(3)})`;
    nextGenomes.push(g);
  }

  // 2. Optional 1 biodiversity immigrant in early/mid generations to spark fresh biomes
  if (nextGenIdx <= 5 && nextGenomes.length < popSize) {
    const immigrant = createRandomGenome(
      Math.floor(rng() * 0x7fffffff),
      nextId(nextGenomes.length),
      nextGenIdx,
      nextGenIdx + 3
    );
    immigrant.mutationOp = 'seed';
    immigrant.mutationSummary = `Biodiversity immigrant (${immigrant.biome})`;
    nextGenomes.push(immigrant);
  }

  // 3. Fill remaining slots with tournament-selected offspring across all 5 genetic operators
  while (nextGenomes.length < popSize) {
    const id = nextId(nextGenomes.length);
    const parentA = tournamentPick(valid, rng, 3);
    const treeStats = measureTree(parentA.genome.tree);
    const r = rng();

    let child;
    if (r < 0.30) {
      // Subtree crossover (prefer cross-biome partner 60% of the time for speciation)
      let parentB = tournamentPick(valid, rng, 3, parentA.genome.id);
      if (rng() < 0.6) {
        const diffBiome = valid.filter((v) => v.genome.biome !== parentA.genome.biome);
        if (diffBiome.length) {
          parentB = tournamentPick(diffBiome, rng, Math.min(3, diffBiome.length));
        }
      }
      child = subtreeCrossover(parentA.genome, parentB.genome, rng, id, nextGenIdx).genome;
    } else if (r < 0.56) {
      child = pointMutate(parentA.genome, rng, id, nextGenIdx).genome;
    } else if (r < 0.76 && treeStats.heavyCost < 13 && parentA.fps > 58) {
      child = injectDomainFold(parentA.genome, rng, id, nextGenIdx).genome;
    } else if (r < 0.90) {
      child = mutatePalette(parentA.genome, rng, id, nextGenIdx).genome;
    } else {
      child = pruneComplexity(parentA.genome, rng, id, nextGenIdx).genome;
    }

    nextGenomes.push(child);
  }

  return nextGenomes;
}

/**
 * Write a generation's full artifacts to evolution/gen-XX/
 */
export function persistGeneration(repoRoot, genIdx, records) {
  const genDir = path.join(repoRoot, 'evolution', `gen-${pad2(genIdx)}`);
  const shaderDir = path.join(genDir, 'shaders');
  const thumbDir = path.join(genDir, 'thumbs');
  fs.mkdirSync(shaderDir, { recursive: true });
  fs.mkdirSync(thumbDir, { recursive: true });

  const genomesOut = records.map((r) => r.genome);
  const valid = records.filter((r) => !r.disqualified);
  const disq = records.filter((r) => r.disqualified);

  const biomeDistribution = {};
  for (const r of valid) {
    biomeDistribution[r.genome.biome] = (biomeDistribution[r.genome.biome] || 0) + 1;
  }

  const fitnessOut = {
    generation: genIdx,
    populationSize: records.length,
    validCount: valid.length,
    disqualifiedCount: disq.length,
    stats: {
      bestVisualFitness: valid.length ? Math.max(...valid.map((r) => r.visualFitness)) : 0,
      meanVisualFitness: roundNum(mean(valid.map((r) => r.visualFitness)), 4),
      medianVisualFitness: roundNum(median(valid.map((r) => r.visualFitness)), 4),
      bestSelectionScore: valid.length ? valid[0].selectionScore : 0,
      meanNovelty: roundNum(mean(valid.map((r) => r.noveltyScore)), 4),
      meanFps: roundNum(mean(valid.map((r) => r.fps)), 1),
      distinctBiomes: Object.keys(biomeDistribution).length,
      biomeDistribution,
    },
    individuals: records.map((r) => ({
      id: r.genome.id,
      name: r.genome.name,
      biome: r.genome.biome,
      parents: r.genome.parents,
      mutationOp: r.genome.mutationOp,
      mutationSummary: r.genome.mutationSummary,
      compiled: r.compiled,
      disqualified: r.disqualified,
      disqualifyReason: r.disqualifyReason,
      fps: r.fps,
      avgMs: r.avgMs,
      visualFitness: r.visualFitness,
      noveltyScore: r.noveltyScore,
      clonePenalty: r.clonePenalty,
      nichePenalty: r.nichePenalty,
      nearestVisualDist: r.nearestVisualDist,
      selectionScore: r.selectionScore,
      metrics: r.metrics,
      treeStats: measureTree(r.genome.tree),
      descriptor: r.descriptor,
      thumbPath: r.heroPng ? `evolution/gen-${pad2(genIdx)}/thumbs/${r.genome.id}.png` : null,
      shaderPath: `evolution/gen-${pad2(genIdx)}/shaders/${r.genome.id}.glsl`,
    })),
  };

  fs.writeFileSync(path.join(genDir, 'genomes.json'), JSON.stringify(genomesOut, null, 2));
  fs.writeFileSync(path.join(genDir, 'fitness.json'), JSON.stringify(fitnessOut, null, 2));

  for (const r of records) {
    fs.writeFileSync(path.join(shaderDir, `${r.genome.id}.glsl`), r.fragmentSrc);
    if (r.heroPng) {
      fs.writeFileSync(path.join(thumbDir, `${r.genome.id}.png`), r.heroPng);
    }
  }

  return fitnessOut;
}

/**
 * Rebuild EVOLUTION_LOG.md cleanly from full lineage state
 */
export function writeEvolutionLog(repoRoot, lineage) {
  const lines = [];
  lines.push('# Visual Darwinism — Autonomous Evolution Lab Log');
  lines.push('');
  lines.push('> Automated multi-generation WebGL2 SDF raymarching evolution evaluated against real headless Chrome renders.');
  lines.push('');
  lines.push('## Experiment Configuration');
  lines.push(`- **Renderer:** \`${lineage.meta.renderer}\``);
  lines.push(`- **Population per Generation:** ${lineage.meta.populationSize}`);
  lines.push(`- **Target Generations:** Gen 00 – Gen ${pad2(lineage.meta.totalGenerations - 1)} (${lineage.meta.totalGenerations} generations)`);
  lines.push(`- **Performance Gate:** \`>= ${lineage.meta.minFps} FPS\` (synchronous WebGL2 benchmark in headless Chrome)`);
  lines.push(`- **Selection:** Niche-preserving elitism (top 4) + tournament selection (k=3) + 24-dim perceptual novelty search (visual clone penalty & biome niche sharing)`);
  lines.push('');

  lines.push('## Fitness Trajectory Across Generations');
  lines.push('');
  lines.push('| Gen | Valid / Pop | Best Fitness | Mean Fitness | Median | Mean Novelty | Mean FPS | Distinct Biomes | Champion |');
  lines.push('|---:|---:|---:|---:|---:|---:|---:|---:|---|');
  for (const g of lineage.generations) {
    lines.push(
      `| Gen ${pad2(g.generation)} | ${g.validCount}/${g.populationSize} | **${g.stats.bestVisualFitness.toFixed(4)}** | ${g.stats.meanVisualFitness.toFixed(4)} | ${g.stats.medianVisualFitness.toFixed(4)} | ${g.stats.meanNovelty.toFixed(3)} | ${g.stats.meanFps.toFixed(1)} | ${g.stats.distinctBiomes} | \`${g.champion.id}\` ${g.champion.name} (${g.champion.biome}) |`
    );
  }
  lines.push('');

  lines.push('## Major Evolutionary Breakthroughs (Biggest Parent -> Child Jumps)');
  lines.push('');
  const jumps = [...lineage.breakthroughs].sort((a, b) => b.delta - a.delta).slice(0, 12);
  if (jumps.length === 0) {
    lines.push('_Founder generation complete — evolutionary mutations begin in Gen 01._');
  } else {
    lines.push('| Gen | Offspring | Biome | Operator | Parent(s) | Fitness Jump | Mutation Details |');
    lines.push('|---:|---|---|---|---|---:|---|');
    for (const j of jumps) {
      lines.push(
        `| Gen ${pad2(j.generation)} | \`${j.childId}\` ${j.childName} | ${j.biome} | \`${j.mutationOp}\` | ${j.parents.map((p) => `\`${p}\``).join(' × ')} | **+${j.delta.toFixed(4)}** (${j.parentFitness.toFixed(3)} → ${j.childFitness.toFixed(3)}) | ${j.mutationSummary} |`
      );
    }
  }
  lines.push('');

  lines.push('## Per-Generation Lab Notes');
  lines.push('');
  for (const g of lineage.generations) {
    lines.push(`### Generation ${pad2(g.generation)}`);
    lines.push(
      `- **Top Specimen:** \`${g.champion.id}\` **${g.champion.name}** (*${g.champion.biome}*) — Visual Fitness **${g.champion.visualFitness.toFixed(4)}**, Novelty **${g.champion.noveltyScore.toFixed(3)}**, **${g.champion.fps} FPS** (\`${g.champion.mutationOp}\`: ${g.champion.mutationSummary})`
    );
    const biomeStr = Object.entries(g.stats.biomeDistribution)
      .sort((a, b) => b[1] - a[1])
      .map(([b, c]) => `${b} (${c})`)
      .join(', ');
    lines.push(`- **Active Speciated Biomes (${g.stats.distinctBiomes}):** ${biomeStr || 'None'}`);
    if (g.disqualified.length > 0) {
      const reasons = g.disqualified.map((d) => `\`${d.id}\`: ${d.reason}`).join('; ');
      lines.push(`- **Degenerates Pruned (${g.disqualified.length}):** ${reasons}`);
    } else {
      lines.push(`- **Degenerates Pruned:** 0 (100% passed compilation, visual structure, coherence & >=45 FPS gates)`);
    }
    if (g.notableJumps.length > 0) {
      lines.push('- **Notable Mutations:**');
      for (const j of g.notableJumps.slice(0, 3)) {
        lines.push(
          `  - \`${j.childId}\` (${j.biome}) via \`${j.mutationOp}\`: **+${j.delta.toFixed(4)}** (${j.parentFitness.toFixed(3)} → ${j.childFitness.toFixed(3)}) — _${j.mutationSummary}_`
        );
      }
    }
    lines.push('');
  }

  fs.writeFileSync(path.join(repoRoot, 'EVOLUTION_LOG.md'), lines.join('\n'));
}

/**
 * Curate top N distinct high-fitness worlds across different structural families (biomes)
 * for the interactive observatory.
 */
export function selectDiverseChampions(allRecordsMap, count = 14) {
  const valid = [...allRecordsMap.values()]
    .filter((r) => !r.disqualified && r.visualFitness > 0.5 && r.heroThumbExists)
    .sort((a, b) => b.visualFitness - a.visualFitness);

  const selected = [];
  const usedBiomes = new Map();

  // Pass 1: Best champion from EVERY distinct biome (maximizes structural diversity)
  for (const r of valid) {
    if (selected.length >= count) break;
    if (!usedBiomes.has(r.genome.biome)) {
      const tooClose = selected.some((s) => descriptorDistance(s.descriptor, r.descriptor) < 0.085);
      if (!tooClose) {
        selected.push(r);
        usedBiomes.set(r.genome.biome, 1);
      }
    }
  }

  // Pass 2: Add next highest-fitness visually distinct specimens (cap 3 per biome)
  for (const r of valid) {
    if (selected.length >= count) break;
    if (selected.some((s) => s.genome.id === r.genome.id)) continue;
    const bCnt = usedBiomes.get(r.genome.biome) || 0;
    if (bCnt >= 3) continue;
    // Avoid picking near-identical parent/child elite clones
    const tooClose = selected.some((s) => descriptorDistance(s.descriptor, r.descriptor) < 0.105);
    if (tooClose) continue;
    selected.push(r);
    usedBiomes.set(r.genome.biome, bCnt + 1);
  }

  // Pass 3: Relax slightly if we still need to reach `count`
  for (const r of valid) {
    if (selected.length >= count) break;
    if (selected.some((s) => s.genome.id === r.genome.id)) continue;
    const tooClose = selected.some((s) => descriptorDistance(s.descriptor, r.descriptor) < 0.07);
    if (tooClose) continue;
    selected.push(r);
  }

  selected.sort((a, b) => b.visualFitness - a.visualFitness);
  return selected;
}

/**
 * Commit and push a milestone cleanly to GitHub
 */
export function gitCommitAndPush(repoRoot, pathsToAdd, message) {
  execFileSync('git', ['add', ...pathsToAdd], { cwd: repoRoot, stdio: 'pipe' });
  const status = execFileSync('git', ['status', '--porcelain'], { cwd: repoRoot, encoding: 'utf8' });
  if (!status.trim()) return false;
  execFileSync('git', ['commit', '-m', message], { cwd: repoRoot, stdio: 'pipe' });
  execFileSync('git', ['push', 'origin', 'main'], { cwd: repoRoot, stdio: 'pipe' });
  return true;
}
