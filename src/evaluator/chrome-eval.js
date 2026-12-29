/**
 * Visual Darwinism — Headless Chrome WebGL2 Fitness Harness
 *
 * Launches a single persistent headless Chrome instance via puppeteer-core,
 * compiles each candidate genome's GLSL ES 3.00 shader in a live WebGL2 context,
 * measures real FPS, captures DevTools PNG screenshots across multiple camera angles
 * and timestamps, and scores multi-objective visual fitness.
 */

import puppeteer from 'puppeteer-core';
import { startRunnerServer } from './server.js';
import { evaluateCapturedFrames } from './metrics.js';
import { compileGenomeToGLSL, VERTEX_SHADER_GLSL } from '../genome/compiler.js';

export const DEFAULT_EVAL_CONFIG = {
  chromePath: '/usr/bin/google-chrome',
  benchWidth: 144,
  benchHeight: 81,
  benchFrames: 8,
  captureWidth: 384,
  captureHeight: 216,
  minFps: 45,
  views: [
    { label: 'hero', time: 0.2, angle: 0.0 },
    { label: 'temporal', time: 0.65, angle: 0.0 },
    { label: 'angle120', time: 1.8, angle: 2.0944 },
    { label: 'angle240', time: 3.4, angle: 4.1888 },
  ],
};

export async function createChromeEvaluator(userConfig = {}) {
  const cfg = { ...DEFAULT_EVAL_CONFIG, ...userConfig };
  const srv = await startRunnerServer();

  const browser = await puppeteer.launch({
    executablePath: cfg.chromePath,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu-sandbox',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--window-size=640,480',
    ],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 640, height: 480, deviceScaleFactor: 1 });

  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });

  await page.goto(`${srv.url}/runner.html`, { waitUntil: 'domcontentloaded' });
  const ready = await page.evaluate(() => window.__vdRunner && window.__vdRunner.isReady());
  if (!ready) {
    await browser.close();
    await srv.close();
    throw new Error('Headless Chrome failed to initialize WebGL2 context');
  }

  const rendererInfo = await page.evaluate(() => window.__vdRunner.getRendererInfo());
  const canvasEl = await page.$('#glcanvas');

  async function evaluateGenome(genome) {
    consoleErrors.length = 0;
    const fragmentSrc = compileGenomeToGLSL(genome);

    // Step 1: Compile shader in WebGL2 & run FPS benchmark
    const bench = await page.evaluate(
      (vs, fs, bw, bh, bf) => window.__vdRunner.compileAndBenchmark(vs, fs, bw, bh, bf),
      VERTEX_SHADER_GLSL,
      fragmentSrc,
      cfg.benchWidth,
      cfg.benchHeight,
      cfg.benchFrames
    );

    if (!bench.ok) {
      return {
        genomeId: genome.id,
        compiled: false,
        disqualified: true,
        disqualifyReason: `${bench.reason}: ${String(bench.log || '').slice(0, 140)}`,
        fps: 0,
        avgMs: 0,
        visualFitness: 0,
        metrics: null,
        descriptor: new Array(24).fill(0),
        heroPng: null,
        fragmentSrc,
        consoleErrors: [...consoleErrors],
      };
    }

    // Fail-fast on FPS < minFps before expensive multi-angle captures?
    // Still capture 1 hero thumbnail for auditability, or skip full 4-view if too slow!
    if (bench.fps < cfg.minFps) {
      return {
        genomeId: genome.id,
        compiled: true,
        disqualified: true,
        disqualifyReason: `low_fps (${bench.fps} < ${cfg.minFps})`,
        fps: bench.fps,
        avgMs: bench.avgMs,
        visualFitness: 0,
        metrics: {
          spatialEntropy: 0,
          edgeStructureRatio: 0,
          depthContrast: 0,
          colorHarmony: 0,
          symmetryBreaking: 0,
          temporalCoherence: 0,
          fps: bench.fps,
        },
        descriptor: new Array(24).fill(0),
        heroPng: null,
        fragmentSrc,
        consoleErrors: [...consoleErrors],
      };
    }

    // Step 2: Capture real PNG screenshots from headless Chrome across angles & timestamps
    const pngBuffers = [];
    for (const view of cfg.views) {
      const r = await page.evaluate(
        (w, h, t, a) => window.__vdRunner.renderView(w, h, t, a),
        cfg.captureWidth,
        cfg.captureHeight,
        view.time,
        view.angle
      );
      if (!r.ok) {
        return {
          genomeId: genome.id,
          compiled: true,
          disqualified: true,
          disqualifyReason: `render_error: ${r.reason}`,
          fps: bench.fps,
          avgMs: bench.avgMs,
          visualFitness: 0,
          metrics: null,
          descriptor: new Array(24).fill(0),
          heroPng: null,
          fragmentSrc,
          consoleErrors: [...consoleErrors],
        };
      }
      const buf = await canvasEl.screenshot({ type: 'png' });
      pngBuffers.push(buf);
    }

    // Step 3: Compute multi-objective PNG visual fitness & perceptual descriptor
    const evalRes = evaluateCapturedFrames(pngBuffers, bench.fps, cfg.minFps);

    return {
      genomeId: genome.id,
      compiled: true,
      disqualified: evalRes.disqualified || consoleErrors.length > 0,
      disqualifyReason:
        evalRes.disqualifyReason || (consoleErrors.length > 0 ? `console_error: ${consoleErrors[0]}` : null),
      fps: bench.fps,
      avgMs: bench.avgMs,
      visualFitness: consoleErrors.length > 0 ? 0 : evalRes.visualFitness,
      metrics: evalRes.metrics,
      descriptor: evalRes.descriptor,
      heroPng: pngBuffers[0],
      fragmentSrc,
      consoleErrors: [...consoleErrors],
    };
  }

  async function renderHighResThumbnail(genome, width = 640, height = 360, time = 0.25, angle = 0.0) {
    const fragmentSrc = compileGenomeToGLSL(genome);
    const bench = await page.evaluate(
      (vs, fs) => window.__vdRunner.compileAndBenchmark(vs, fs, 96, 54, 1),
      VERTEX_SHADER_GLSL,
      fragmentSrc
    );
    if (!bench.ok) return null;
    await page.setViewport({ width: Math.max(640, width), height: Math.max(480, height), deviceScaleFactor: 1 });
    await page.evaluate(
      (w, h, t, a) => window.__vdRunner.renderView(w, h, t, a),
      width,
      height,
      time,
      angle
    );
    const buf = await canvasEl.screenshot({ type: 'png' });
    await page.setViewport({ width: 640, height: 480, deviceScaleFactor: 1 });
    return buf;
  }

  async function close() {
    await browser.close();
    await srv.close();
  }

  return {
    rendererInfo,
    config: cfg,
    evaluateGenome,
    renderHighResThumbnail,
    close,
  };
}
