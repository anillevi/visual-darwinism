/**
 * Visual Darwinism — Static Observatory Packager
 *
 * Bundles the browser-compatible SDF genome engine (schema, names, compiler, operators),
 * all 14 curated champion worlds, full 9-generation lineage DAG & all 162 evolved genomes,
 * CSS, and interactive observatory runtime into:
 *   1. docs/index.html (zero-build static GitHub Pages build using docs/thumbs/*.png)
 *   2. gallery/observatory-standalone.html (100% self-contained single-file HTML with embedded thumbnails)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function stripEsmSyntax(src) {
  return src
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(?=(const|let|var|function)\b)/gm, '');
}

function buildEngineBundle() {
  const files = ['schema.js', 'names.js', 'compiler.js', 'operators.js'];
  const parts = files.map((f) => {
    const raw = fs.readFileSync(path.join(REPO_ROOT, 'src', 'genome', f), 'utf8');
    return `// --- ${f} ---\n${stripEsmSyntax(raw)}`;
  });

  return `(function(){
'use strict';
${parts.join('\n\n')}
window.__VD_ENGINE = {
  compileGenomeToGLSL,
  VERTEX_SHADER_GLSL,
  measureTree,
  createRng,
  pointMutate,
  subtreeCrossover,
  injectDomainFold,
  mutatePalette,
  pruneComplexity,
  mutateGenome,
};
})();`;
}

function loadAllGenomes() {
  const map = {};
  const evoDir = path.join(REPO_ROOT, 'evolution');
  const genDirs = fs
    .readdirSync(evoDir)
    .filter((d) => /^gen-\d+$/.test(d))
    .sort();
  for (const d of genDirs) {
    const p = path.join(evoDir, d, 'genomes.json');
    if (!fs.existsSync(p)) continue;
    const arr = JSON.parse(fs.readFileSync(p, 'utf8'));
    for (const g of arr) {
      map[g.id] = g;
    }
  }
  return map;
}

function escapeInlineScript(str) {
  return str.replace(/<\/script>/gi, '<\\/script>');
}

function buildHtml({ css, engineJs, appJs, dataObj }) {
  const safeData = escapeInlineScript(JSON.stringify(dataObj));
  const safeEngine = escapeInlineScript(engineJs);
  const safeApp = escapeInlineScript(appJs);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="description" content="Visual Darwinism: Autonomous evolutionary WebGL2 SDF raymarching world compiler, headless Chrome fitness evaluator, and interactive observatory.">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%230e1116'/%3E%3Ccircle cx='16' cy='16' r='9' fill='none' stroke='%23e5a94c' stroke-width='2.5'/%3E%3Ccircle cx='16' cy='16' r='3.5' fill='%2357c7d8'/%3E%3C/svg%3E">
  <title>Visual Darwinism — Evolutionary WebGL2 SDF Observatory</title>
  <style>${css}</style>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand">
        <h1>Visual Darwinism</h1>
        <span class="brand-sub">WebGL2 SDF Evolutionary Observatory · Gen 00–08</span>
      </div>

      <nav class="nav-tabs" aria-label="Observatory views">
        <button type="button" id="tab-observatory" class="tab-btn" aria-selected="true">Observatory</button>
        <button type="button" id="tab-lineage" class="tab-btn" aria-selected="false">Lineage &amp; Lab</button>
      </nav>

      <div class="topbar-actions">
        <div class="telemetry-chip" aria-live="polite">
          <strong id="hud-fps">60 FPS</strong>
          <span>·</span>
          <span id="hud-res">0×0</span>
        </div>
        <button type="button" id="btn-mobile-inspector" class="btn btn-sm mobile-toggle">Controls</button>
      </div>
    </header>

    <main id="workspace" class="workspace">
      <!-- Live WebGL2 Viewport & Filmstrip -->
      <section class="stage-col" aria-label="Live WebGL2 world viewport">
        <div id="canvas-wrap" class="canvas-wrap">
          <canvas id="gl-viewport" aria-label="Interactive WebGL2 raymarched SDF 3D world"></canvas>

          <div class="hud-top-left">
            <div class="specimen-title-row">
              <span id="hud-id" class="specimen-id">G07-07</span>
              <span id="hud-biome" class="specimen-biome">Kaleidoscopic Reef</span>
            </div>
            <div id="hud-name" class="specimen-name">Cryo Orrery VIII</div>
            <div id="hud-meta" class="specimen-meta">Gen 07 · Fitness 0.8385</div>
          </div>

          <div class="hud-top-right">
            <div class="cam-toolbar" role="group" aria-label="Camera controls">
              <button type="button" id="cam-cinematic" class="cam-btn active">Cinematic</button>
              <button type="button" id="cam-orbit" class="cam-btn">Orbit</button>
              <button type="button" id="cam-fly" class="cam-btn">Free Fly</button>
              <button type="button" id="btn-pause" class="cam-btn">Pause</button>
              <select id="quality-select" class="cam-btn" aria-label="Render scale" style="background:transparent">
                <option value="0.5" style="background:#0e1116">0.5× Scale</option>
                <option value="0.75" selected style="background:#0e1116">0.75× Scale</option>
                <option value="1" style="background:#0e1116">1.0× Native</option>
              </select>
            </div>
          </div>

          <div id="hud-controls-hint" class="hud-bottom-left">Drag to orbit · Scroll to zoom · WASD in Fly mode · Space to pause</div>
          <div id="hud-toast" class="hud-toast" role="status" aria-live="polite"></div>
        </div>

        <div id="filmstrip" class="filmstrip-bar scroller" aria-label="Curated evolved worlds"></div>
      </section>

      <!-- Inspector Sidebar -->
      <aside id="inspector" class="inspector scroller" aria-label="Genome laboratory controls">
        <section class="inspector-section">
          <div class="section-header">
            <h2 class="section-title">Live Genetics</h2>
          </div>
          <div class="genetics-actions">
            <button type="button" id="btn-mutate-live" class="btn btn-primary">Mutate Live</button>
            <button type="button" id="btn-open-breed" class="btn btn-secondary">Breed Two Worlds</button>
          </div>
          <div class="operator-row">
            <select id="mutate-op-select" class="operator-select" aria-label="Mutation operator">
              <option value="auto">Operator: Adaptive Random</option>
              <option value="point_mutate">Point Mutation (Tune Parameters)</option>
              <option value="fold_inject">Domain-Fold Injection</option>
              <option value="palette_mutate">Cosine Palette Mutation</option>
              <option value="complexity_prune">Complexity Pruning</option>
            </select>
          </div>
        </section>

        <section class="inspector-section">
          <div class="section-header">
            <h2 class="section-title">Real-Time Genome Morph</h2>
            <button type="button" id="btn-reset-morph" class="btn btn-sm">Reset</button>
          </div>
          <div class="slider-list">
            <div class="slider-item">
              <label for="sl-warp" class="slider-label">Space Warp / Twist</label>
              <span id="val-warp" class="slider-val">1.00</span>
              <input id="sl-warp" type="range" min="0" max="2.2" step="0.02" value="1">
            </div>
            <div class="slider-item">
              <label for="sl-fold" class="slider-label">Domain Fold Angle</label>
              <span id="val-fold" class="slider-val">1.00</span>
              <input id="sl-fold" type="range" min="0.2" max="2.0" step="0.02" value="1">
            </div>
            <div class="slider-item">
              <label for="sl-smooth" class="slider-label">CSG Smooth Blend</label>
              <span id="val-smooth" class="slider-val">1.00</span>
              <input id="sl-smooth" type="range" min="0.1" max="2.4" step="0.02" value="1">
            </div>
            <div class="slider-item">
              <label for="sl-scale" class="slider-label">Primitive Scale</label>
              <span id="val-scale" class="slider-val">1.00</span>
              <input id="sl-scale" type="range" min="0.6" max="1.5" step="0.01" value="1">
            </div>
            <div class="slider-item">
              <label for="sl-palette" class="slider-label">Cosine Palette Phase</label>
              <span id="val-palette" class="slider-val">0.00</span>
              <input id="sl-palette" type="range" min="-0.5" max="0.5" step="0.01" value="0">
            </div>
            <div class="slider-item">
              <label for="sl-fog" class="slider-label">Volumetric Fog</label>
              <span id="val-fog" class="slider-val">1.00</span>
              <input id="sl-fog" type="range" min="0.1" max="2.5" step="0.02" value="1">
            </div>
            <div class="slider-item">
              <label for="sl-glow" class="slider-label">Emissive Vein Glow</label>
              <span id="val-glow" class="slider-val">1.00</span>
              <input id="sl-glow" type="range" min="0" max="2.4" step="0.02" value="1">
            </div>
            <div class="slider-item">
              <label for="sl-speed" class="slider-label">Time Flow</label>
              <span id="val-speed" class="slider-val">1.00</span>
              <input id="sl-speed" type="range" min="0" max="2.5" step="0.05" value="1">
            </div>
          </div>
        </section>

        <section class="inspector-section">
          <div class="section-header">
            <h2 class="section-title">Multi-Objective Fitness</h2>
          </div>
          <div id="metrics-panel" class="metric-grid"></div>
        </section>

        <section class="inspector-section">
          <div class="section-header">
            <h2 class="section-title">Compiled SDF Genome AST</h2>
          </div>
          <div id="ast-summary" class="ast-box scroller"></div>
        </section>

        <section class="inspector-section">
          <div class="section-header">
            <h2 class="section-title">Export Specimen</h2>
          </div>
          <div class="export-row">
            <button type="button" id="btn-export-glsl" class="btn">Inspect / GLSL</button>
            <button type="button" id="btn-export-html" class="btn">Standalone HTML</button>
          </div>
        </section>
      </aside>

      <!-- Lineage & Evolution Lab View -->
      <section id="lineage-view" class="lineage-view scroller" aria-label="Evolutionary lineage and fitness curves">
        <div class="lineage-container">
          <div id="kpi-strip" class="kpi-strip"></div>

          <div class="panel-card">
            <h2>Evolutionary Family Tree (Gen 00 → Gen 08)</h2>
            <p class="panel-card-desc">Every node represents a real headless Chrome WebGL2 render. Gold rings mark curated gallery champions; crossed red rings mark pruned degenerates (&lt;45 FPS, flicker, or blank). Hover to trace full ancestry; click any valid node to render it live.</p>
            <div id="dag-legend" class="legend-row"></div>
            <div id="lineage-dag-svg" class="svg-scroll scroller"></div>
          </div>

          <div class="lineage-grid-2">
            <div class="panel-card">
              <h2>Fitness Trajectory Across Generations</h2>
              <p class="panel-card-desc">Amber: Best Visual Fitness · Cyan: Generation Mean · Dashed Slate: Median</p>
              <div id="fitness-chart-svg"></div>
            </div>

            <div class="panel-card">
              <h2>Major Breakthrough Mutations</h2>
              <p class="panel-card-desc">Largest parent → child visual fitness jumps across the run. Click any breakthrough to load it live.</p>
              <div id="breakthrough-list" class="breakthrough-list scroller"></div>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>

  <div id="node-tooltip" class="node-tooltip"></div>

  <!-- Native <dialog>: Breed Two Worlds -->
  <dialog id="breed-dialog" closedby="any" aria-labelledby="breed-dialog-title">
    <div class="dialog-head">
      <h1 id="breed-dialog-title">Breed Two Worlds (Subtree Crossover)</h1>
      <form method="dialog"><button class="btn btn-sm" value="cancel">Close</button></form>
    </div>
    <div class="dialog-body">
      <p style="margin:0;color:var(--text-secondary);font-size:13px">Select two evolved specimens to graft an SDF structural subtree from Parent B into Parent A and interpolate their Inigo Quilez cosine palettes and atmospheres live in WebGL2.</p>
      <div class="breed-grid">
        <div class="breed-col">
          <label for="breed-parent-a">Parent A (Host Structure)</label>
          <select id="breed-parent-a" class="breed-select"></select>
          <div id="breed-preview-a" class="breed-preview"></div>
        </div>
        <div class="breed-col">
          <label for="breed-parent-b">Parent B (Donor Subtree)</label>
          <select id="breed-parent-b" class="breed-select"></select>
          <div id="breed-preview-b" class="breed-preview"></div>
        </div>
      </div>
    </div>
    <div class="dialog-foot">
      <form method="dialog"><button class="btn" value="cancel">Cancel</button></form>
      <button type="button" id="btn-do-breed" class="btn btn-primary" autofocus>Splice &amp; Compile Hybrid</button>
    </div>
  </dialog>

  <!-- Native <dialog>: Compiled GLSL Export -->
  <dialog id="export-dialog" closedby="any" aria-labelledby="export-dialog-title">
    <div class="dialog-head">
      <h1 id="export-dialog-title">Compiled GLSL ES 3.00 Fragment Shader</h1>
      <form method="dialog"><button class="btn btn-sm" value="cancel">Close</button></form>
    </div>
    <div class="dialog-body">
      <pre id="export-glsl-code" class="code-block scroller"></pre>
    </div>
    <div class="dialog-foot">
      <button type="button" id="btn-copy-glsl" class="btn">Copy GLSL</button>
      <button type="button" id="btn-download-glsl" class="btn btn-primary" autofocus>Download .glsl</button>
    </div>
  </dialog>

  <script>window.__VD_DATA = ${safeData};</script>
  <script>${safeEngine}</script>
  <script>${safeApp}</script>
</body>
</html>`;
}

async function main() {
  const css = fs.readFileSync(path.join(__dirname, 'observatory.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(__dirname, 'observatory.js'), 'utf8');
  const engineJs = buildEngineBundle();

  const championsRaw = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'evolution', 'champions.json'), 'utf8')
  );
  const lineage = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'evolution', 'lineage.json'), 'utf8')
  );
  const allGenomes = loadAllGenomes();

  // 1. Build GitHub Pages docs/index.html (uses relative docs/thumbs/*.png for fast load)
  const pagesChampions = championsRaw.map(({ thumbBase64, ...rest }) => rest);
  const docsHtml = buildHtml({
    css,
    engineJs,
    appJs,
    dataObj: {
      champions: pagesChampions,
      lineage,
      allGenomes,
      standaloneMode: false,
    },
  });
  fs.writeFileSync(path.join(REPO_ROOT, 'docs', 'index.html'), docsHtml);

  // 2. Build 100% self-contained single-file HTML (embeds compact crisp JPEG thumbnails for artifact preview)
  let jpegMap = {};
  try {
    const { execFileSync } = await import('node:child_process');
    const pyCode = `
import base64, io, json, os, sys
from PIL import Image
out = {}
for p in sys.argv[1:]:
    gid = os.path.splitext(os.path.basename(p))[0]
    im = Image.open(p).convert('RGB').resize((280, 158), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format='JPEG', quality=78, optimize=True)
    out[gid] = 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode('ascii')
print(json.dumps(out))
`;
    const thumbFiles = championsRaw
      .map((c) => path.join(REPO_ROOT, 'docs', 'thumbs', `${c.id}.png`))
      .filter((p) => fs.existsSync(p));
    const rawJson = execFileSync('python3', ['-c', pyCode, ...thumbFiles], { encoding: 'utf8' });
    jpegMap = JSON.parse(rawJson);
  } catch {
    jpegMap = {};
  }

  const standaloneChampions = championsRaw.map((c) => ({
    ...c,
    thumbBase64: jpegMap[c.id] || c.thumbBase64,
  }));

  const standaloneHtml = buildHtml({
    css,
    engineJs,
    appJs,
    dataObj: {
      champions: standaloneChampions,
      lineage,
      allGenomes,
      standaloneMode: true,
    },
  });
  fs.writeFileSync(path.join(__dirname, 'observatory-standalone.html'), standaloneHtml);

  const docsKb = (Buffer.byteLength(docsHtml, 'utf8') / 1024).toFixed(1);
  const standaloneKb = (Buffer.byteLength(standaloneHtml, 'utf8') / 1024).toFixed(1);
  console.log(`Built docs/index.html (${docsKb} KB) and gallery/observatory-standalone.html (${standaloneKb} KB)`);
  console.log(`Bundled ${championsRaw.length} curated champions, ${Object.keys(allGenomes).length} total lineage genomes across ${lineage.generations.length} generations.`);
}

main();
