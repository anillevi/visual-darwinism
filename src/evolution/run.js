/**
 * Visual Darwinism — End-to-End Multi-Generation Evolution Runner
 *
 * Evolves a population of 18 SDF genomes across 9 generations (Gen 00 .. Gen 08),
 * evaluating every candidate in headless Chrome WebGL2, persisting all artifacts,
 * updating lineage.json and EVOLUTION_LOG.md, committing & pushing each generation
 * milestone to GitHub, and curating top diverse champions with 640x360 thumbnails.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng, measureTree, roundNum } from '../genome/schema.js';
import { createRandomGenome } from '../genome/operators.js';
import { createChromeEvaluator } from '../evaluator/chrome-eval.js';
import {
  applyNoveltyAndSpeciation,
  produceNextGeneration,
  persistGeneration,
  writeEvolutionLog,
  selectDiverseChampions,
  gitCommitAndPush,
} from './engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');

const POP_SIZE = Number(process.env.VD_POP || 18);
const TOTAL_GENS = Number(process.env.VD_GENS || 9); // Gen 00 .. Gen 08 (9 generations, 8 evolutionary transitions)
const MASTER_SEED = Number(process.env.VD_SEED || 20261228);
const PUSH_MILESTONES = process.env.VD_NO_PUSH !== '1';

function pad2(n) {
  return String(n).padStart(2, '0');
}

async function main() {
  const rng = createRng(MASTER_SEED);
  const evaluator = await createChromeEvaluator();
  console.log(`\n=== VISUAL DARWINISM — EVOLUTION RUN ===`);
  console.log(`Renderer: ${evaluator.rendererInfo}`);
  console.log(`Config: pop=${POP_SIZE}, gens=${TOTAL_GENS} (Gen 00..Gen ${pad2(TOTAL_GENS - 1)}), minFps=${evaluator.config.minFps}`);

  const lineage = {
    meta: {
      startedAt: new Date().toISOString(),
      renderer: evaluator.rendererInfo,
      populationSize: POP_SIZE,
      totalGenerations: TOTAL_GENS,
      minFps: evaluator.config.minFps,
      masterSeed: MASTER_SEED,
    },
    generations: [],
    nodes: [],
    edges: [],
    breakthroughs: [],
  };

  const archiveDescriptors = [];
  const allEvaluatedById = new Map();

  let currentGenomes = [];
  for (let i = 0; i < POP_SIZE; i++) {
    const seed = Math.floor(rng() * 0x7fffffff);
    const id = `g00-${pad2(i)}`;
    currentGenomes.push(createRandomGenome(seed, id, 0, i));
  }

  try {
    for (let gen = 0; gen < TOTAL_GENS; gen++) {
      const tGenStart = Date.now();
      console.log(`\n--- Generation ${pad2(gen)} (${currentGenomes.length} genomes) ---`);

      const records = [];
      for (const genome of currentGenomes) {
        const res = await evaluator.evaluateGenome(genome);
        records.push({
          genome,
          compiled: res.compiled,
          disqualified: res.disqualified,
          disqualifyReason: res.disqualifyReason,
          fps: res.fps,
          avgMs: res.avgMs,
          visualFitness: res.visualFitness,
          metrics: res.metrics,
          descriptor: res.descriptor,
          heroPng: res.heroPng,
          fragmentSrc: res.fragmentSrc,
        });
        const tag = res.disqualified
          ? `DISQ (${res.disqualifyReason})`
          : `fit=${res.visualFitness.toFixed(4)} fps=${res.fps}`;
        console.log(`  [${genome.id}] ${genome.biome.padEnd(24)} | ${genome.mutationOp.padEnd(17)} | ${tag}`);
      }

      // Compute novelty search & speciation clone penalties
      applyNoveltyAndSpeciation(records, archiveDescriptors);

      // Persist generation files
      const fitnessOut = persistGeneration(REPO_ROOT, gen, records);

      // Update novelty archive with top 4 most novel/fit representatives of this generation
      const valid = records.filter((r) => !r.disqualified);
      for (const r of valid.slice(0, 4)) {
        archiveDescriptors.push(r.descriptor);
      }

      // Track lineage graph nodes, edges & parent->child breakthroughs
      const notableJumps = [];
      for (const r of records) {
        allEvaluatedById.set(r.genome.id, {
          genome: r.genome,
          visualFitness: r.visualFitness,
          noveltyScore: r.noveltyScore,
          selectionScore: r.selectionScore,
          fps: r.fps,
          metrics: r.metrics,
          descriptor: r.descriptor,
          disqualified: r.disqualified,
          heroThumbExists: Boolean(r.heroPng),
          treeStats: measureTree(r.genome.tree),
        });

        lineage.nodes.push({
          id: r.genome.id,
          generation: gen,
          name: r.genome.name,
          biome: r.genome.biome,
          parents: r.genome.parents,
          mutationOp: r.genome.mutationOp,
          mutationSummary: r.genome.mutationSummary,
          disqualified: r.disqualified,
          disqualifyReason: r.disqualifyReason,
          visualFitness: r.visualFitness,
          noveltyScore: r.noveltyScore,
          selectionScore: r.selectionScore,
          fps: r.fps,
          thumbPath: r.heroPng ? `evolution/gen-${pad2(gen)}/thumbs/${r.genome.id}.png` : null,
        });

        for (const pid of r.genome.parents) {
          lineage.edges.push({
            from: pid,
            to: r.genome.id,
            op: r.genome.mutationOp,
          });
        }

        // Detect positive fitness breakthroughs from genuine mutations (not elite_carry)
        if (!r.disqualified && r.genome.parents.length > 0 && r.genome.mutationOp !== 'elite_carry') {
          const parentFits = r.genome.parents
            .map((pid) => allEvaluatedById.get(pid)?.visualFitness ?? 0)
            .filter((x) => x > 0);
          const refParentFit = parentFits.length ? Math.max(...parentFits) : 0;
          const delta = roundNum(r.visualFitness - refParentFit, 4);
          if (delta > 0.015) {
            const jump = {
              generation: gen,
              childId: r.genome.id,
              childName: r.genome.name,
              biome: r.genome.biome,
              parents: r.genome.parents,
              mutationOp: r.genome.mutationOp,
              mutationSummary: r.genome.mutationSummary,
              parentFitness: roundNum(refParentFit, 4),
              childFitness: r.visualFitness,
              delta,
            };
            notableJumps.push(jump);
            lineage.breakthroughs.push(jump);
          }
        }
      }

      notableJumps.sort((a, b) => b.delta - a.delta);
      const champion = [...valid].sort((a, b) => b.visualFitness - a.visualFitness)[0] || records[0];

      lineage.generations.push({
        generation: gen,
        populationSize: records.length,
        validCount: valid.length,
        disqualifiedCount: records.length - valid.length,
        elapsedSec: roundNum((Date.now() - tGenStart) / 1000, 1),
        stats: fitnessOut.stats,
        champion: {
          id: champion.genome.id,
          name: champion.genome.name,
          biome: champion.genome.biome,
          visualFitness: champion.visualFitness,
          noveltyScore: champion.noveltyScore,
          selectionScore: champion.selectionScore,
          fps: champion.fps,
          mutationOp: champion.genome.mutationOp,
          mutationSummary: champion.genome.mutationSummary,
        },
        disqualified: records
          .filter((r) => r.disqualified)
          .map((r) => ({ id: r.genome.id, reason: r.disqualifyReason })),
        notableJumps,
      });

      // Persist updated lineage.json & EVOLUTION_LOG.md
      fs.writeFileSync(
        path.join(REPO_ROOT, 'evolution', 'lineage.json'),
        JSON.stringify(lineage, null, 2)
      );
      writeEvolutionLog(REPO_ROOT, lineage);

      const elapsed = ((Date.now() - tGenStart) / 1000).toFixed(1);
      console.log(
        `  => Gen ${pad2(gen)} done in ${elapsed}s | valid=${valid.length}/${records.length} | best=${fitnessOut.stats.bestVisualFitness.toFixed(4)} | mean=${fitnessOut.stats.meanVisualFitness.toFixed(4)} | biomes=${fitnessOut.stats.distinctBiomes} | champ=${champion.genome.id} (${champion.genome.biome})`
      );

      // Commit & push milestone to GitHub
      if (PUSH_MILESTONES) {
        const msg = `evolve(gen-${pad2(gen)}): best=${fitnessOut.stats.bestVisualFitness.toFixed(4)} mean=${fitnessOut.stats.meanVisualFitness.toFixed(4)} biomes=${fitnessOut.stats.distinctBiomes} (${champion.genome.id} ${champion.genome.biome})`;
        gitCommitAndPush(
          REPO_ROOT,
          [
            `evolution/gen-${pad2(gen)}`,
            'evolution/lineage.json',
            'EVOLUTION_LOG.md',
            ...(gen === 0 ? ['src/evolution'] : []),
          ],
          msg
        );
        console.log(`  => Committed & pushed milestone gen-${pad2(gen)} to origin/main`);
      }

      // Breed next generation
      if (gen < TOTAL_GENS - 1) {
        currentGenomes = produceNextGeneration(records, gen + 1, POP_SIZE, rng);
      }
    }

    // Curate top 14 distinct high-fitness worlds across structural families
    console.log('\n--- Curating Diverse Top Champions & Rendering 640x360 High-Res Thumbnails ---');
    const champions = selectDiverseChampions(allEvaluatedById, 14);
    const docsThumbsDir = path.join(REPO_ROOT, 'docs', 'thumbs');
    fs.mkdirSync(docsThumbsDir, { recursive: true });

    const championsExport = [];
    for (let i = 0; i < champions.length; i++) {
      const c = champions[i];
      const hiResPng = await evaluator.renderHighResThumbnail(c.genome, 640, 360, 0.2, 0.0);
      const compactThumbPath = path.join(
        REPO_ROOT,
        'evolution',
        `gen-${pad2(c.genome.generation)}`,
        'thumbs',
        `${c.genome.id}.png`
      );
      const compactBuf = fs.existsSync(compactThumbPath) ? fs.readFileSync(compactThumbPath) : hiResPng;
      const thumbRel = `thumbs/${c.genome.id}.png`;
      if (hiResPng) {
        fs.writeFileSync(path.join(docsThumbsDir, `${c.genome.id}.png`), hiResPng);
      }
      championsExport.push({
        rank: i + 1,
        id: c.genome.id,
        generation: c.genome.generation,
        name: c.genome.name,
        biome: c.genome.biome,
        visualFitness: c.visualFitness,
        noveltyScore: c.noveltyScore,
        selectionScore: c.selectionScore,
        fps: c.fps,
        metrics: c.metrics,
        treeStats: c.treeStats,
        thumb: thumbRel,
        thumbBase64: compactBuf ? `data:image/png;base64,${compactBuf.toString('base64')}` : null,
        genome: c.genome,
      });
      console.log(
        `  #${String(i + 1).padStart(2)} [${c.genome.id}] ${c.genome.name.padEnd(22)} | ${c.genome.biome.padEnd(24)} | fit=${c.visualFitness.toFixed(4)} | fps=${c.fps}`
      );
    }

    lineage.meta.completedAt = new Date().toISOString();
    lineage.meta.championCount = championsExport.length;
    lineage.meta.championBiomes = [...new Set(championsExport.map((c) => c.biome))];

    fs.writeFileSync(
      path.join(REPO_ROOT, 'evolution', 'lineage.json'),
      JSON.stringify(lineage, null, 2)
    );
    fs.writeFileSync(
      path.join(REPO_ROOT, 'evolution', 'champions.json'),
      JSON.stringify(championsExport, null, 2)
    );
    writeEvolutionLog(REPO_ROOT, lineage);

    if (PUSH_MILESTONES) {
      gitCommitAndPush(
        REPO_ROOT,
        ['evolution/champions.json', 'evolution/lineage.json', 'EVOLUTION_LOG.md', 'docs/thumbs'],
        `evolve(champions): curated ${championsExport.length} distinct worlds across ${lineage.meta.championBiomes.length} biomes`
      );
      console.log('  => Committed & pushed curated champions + high-res thumbnails to origin/main');
    }

    console.log('\n=== EVOLUTION RUN COMPLETE ===');
  } finally {
    await evaluator.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
