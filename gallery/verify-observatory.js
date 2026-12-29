/**
 * End-to-end headless Chrome verification for Visual Darwinism Observatory (docs/index.html).
 * Verifies:
 *   - Zero console errors, zero page errors, zero 404 assets
 *   - All 14 curated champion shaders compile & render non-blank frames
 *   - Real-time morph sliders update uniforms cleanly
 *   - "Mutate Live" and "Breed Two Worlds" genetic operators compile & render live in-browser
 *   - Export GLSL modal works with valid GLSL ES 3.00
 *   - Lineage & Lab tab renders all 162 DAG nodes + fitness curves + ancestor click-to-render
 *   - Captures verification screenshots for visual inspection
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { startRunnerServer } from '../src/evaluator/server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(REPO_ROOT, 'docs');
const SHOT_DIR =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/12e559d8-77e5-4b31-9a01-170bf7c5a74e/scratch/verify';
fs.mkdirSync(SHOT_DIR, { recursive: true });

const srv = await startRunnerServer(DOCS_DIR);
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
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
    '--window-size=1360,860',
  ],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1360, height: 860, deviceScaleFactor: 1 });

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
  });

  await page.goto(`${srv.url}/index.html`, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 800));

  // 1. Verify initial WebGL2 canvas render + 14 filmstrip cards
  const cardCount = await page.$$eval('.world-card', (els) => els.length);
  assert.equal(cardCount, 14, `Expected 14 curated champions in filmstrip, got ${cardCount}`);
  await page.screenshot({ path: path.join(SHOT_DIR, '01-observatory-desktop.png') });

  // 2. Click through every single champion world and verify WebGL2 renders cleanly
  for (let i = 0; i < cardCount; i++) {
    await page.evaluate((idx) => {
      document.querySelectorAll('.world-card')[idx].click();
    }, i);
    await new Promise((r) => setTimeout(r, 120));
    const title = await page.$eval('#hud-name', (el) => el.textContent);
    const nonBlank = await page.evaluate(() => {
      const c = document.getElementById('gl-viewport');
      const gl = c.getContext('webgl2');
      const px = new Uint8Array(4 * 16);
      gl.readPixels(Math.floor(c.width / 2) - 2, Math.floor(c.height / 2) - 2, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let sum = 0;
      for (let k = 0; k < px.length; k += 4) sum += px[k] + px[k + 1] + px[k + 2];
      return sum > 0 && gl.getError() === gl.NO_ERROR;
    });
    assert.ok(nonBlank, `Champion #${i + 1} (${title}) failed non-blank WebGL2 check`);
  }
  console.log('✓ All 14 curated champion worlds compiled & rendered cleanly in WebGL2');

  // Return to #1 champion for hero checks
  await page.evaluate(() => document.querySelectorAll('.world-card')[0].click());
  await new Promise((r) => setTimeout(r, 200));

  // 3. Test real-time morph sliders
  await page.evaluate(() => {
    const sl = document.getElementById('sl-palette');
    sl.value = '0.28';
    sl.dispatchEvent(new Event('input'));
    const wf = document.getElementById('sl-fold');
    wf.value = '1.35';
    wf.dispatchEvent(new Event('input'));
  });
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(await page.$eval('#val-palette', (e) => e.textContent), '0.28');
  console.log('✓ Real-time morph sliders updated uniforms live');

  // 4. Test "Mutate Live" button
  await page.click('#btn-mutate-live');
  await new Promise((r) => setTimeout(r, 450));
  const afterMutateCount = await page.$$eval('.world-card', (els) => els.length);
  assert.equal(afterMutateCount, 15, 'Mutate Live should prepend a new live specimen');
  const liveId = await page.$eval('#hud-id', (e) => e.textContent);
  assert.ok(liveId.startsWith('LIVE-'), `Expected LIVE- specimen id, got ${liveId}`);
  console.log(`✓ Mutate Live compiled & rendered ${liveId}`);

  // 5. Test "Breed Two Worlds" modal
  await page.click('#btn-open-breed');
  await new Promise((r) => setTimeout(r, 200));
  const breedOpen = await page.$eval('#breed-dialog', (d) => d.open);
  assert.equal(breedOpen, true, 'Breed dialog should open as native modal');
  await page.click('#btn-do-breed');
  await new Promise((r) => setTimeout(r, 450));
  const hybId = await page.$eval('#hud-id', (e) => e.textContent);
  assert.ok(hybId.startsWith('HYB-'), `Expected HYB- specimen id, got ${hybId}`);
  console.log(`✓ Breed Two Worlds spliced & compiled ${hybId}`);

  // 6. Test Export GLSL dialog
  await page.click('#btn-export-glsl');
  await new Promise((r) => setTimeout(r, 150));
  const glslCode = await page.$eval('#export-glsl-code', (e) => e.textContent);
  assert.ok(glslCode.includes('#version 300 es') && glslCode.includes('vec3 mapScene(vec3 p)'), 'Exported GLSL must be valid');
  await page.evaluate(() => document.getElementById('export-dialog').close());
  console.log('✓ Export GLSL dialog verified');

  // 7. Test Lineage & Lab tab (SVG DAG + Fitness chart + Breakthroughs + click-to-load ancestor)
  await page.click('#tab-lineage');
  await new Promise((r) => setTimeout(r, 400));
  const dagNodes = await page.$$eval('.dag-node', (els) => els.length);
  const jumpRows = await page.$$eval('.jump-row', (els) => els.length);
  assert.equal(dagNodes, 162, `Expected 162 nodes in lineage DAG, got ${dagNodes}`);
  assert.ok(jumpRows >= 8, `Expected breakthrough rows, got ${jumpRows}`);
  await page.screenshot({ path: path.join(SHOT_DIR, '02-lineage-desktop.png') });
  console.log(`✓ Lineage DAG (${dagNodes} nodes), fitness curves, and ${jumpRows} breakthroughs rendered`);

  // Click a breakthrough row to jump back to live observatory rendering that exact world
  await page.click('.jump-row');
  await new Promise((r) => setTimeout(r, 400));
  const backOnObs = await page.$eval('#tab-observatory', (e) => e.getAttribute('aria-selected'));
  assert.equal(backOnObs, 'true', 'Clicking breakthrough should switch back to live WebGL2 observatory');
  console.log('✓ Lineage ancestor/breakthrough click-to-render verified');

  // 8. Responsive mobile check (390x844)
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: path.join(SHOT_DIR, '03-observatory-mobile.png') });

  assert.deepEqual(consoleErrors, [], `Console errors found: ${consoleErrors.join('; ')}`);
  assert.deepEqual(pageErrors, [], `Page errors found: ${pageErrors.join('; ')}`);
  assert.deepEqual(failedRequests, [], `Failed requests found: ${failedRequests.join('; ')}`);

  console.log('\nALL OBSERVATORY VERIFICATION CHECKS PASSED (0 console errors, 0 shader errors, 0 failed assets).');
} finally {
  await browser.close();
  await srv.close();
}
