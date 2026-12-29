# Visual Darwinism

**An autonomous evolutionary WebGL2 Signed Distance Field (SDF) raymarching world compiler, headless Chrome visual fitness harness, and interactive 3D observatory.**

Visual Darwinism treats 3D procedural worlds as **typed JSON genome ASTs** that compile deterministically into GLSL ES 3.00 fragment shaders. Across **9 generations (Gen 00 – Gen 08, 162 candidate worlds)**, every individual was compiled and rendered in a live headless Chrome WebGL2 context at multiple camera angles and timestamps, scored on multi-objective computer-vision metrics computed from captured PNG frames, subjected to a hard `>= 45 FPS` performance gate and degenerate pruning, and evolved via tournament selection, niche-preserving elitism, and 24-dimensional perceptual novelty search.

---

## What Is This? (In Plain English)

**Visual Darwinism is a digital terrarium where 3D alien worlds evolve on their own**—like biological evolution, except instead of plants and animals competing to survive, computer-generated 3D landscapes mutate, crossbreed, and get judged by how visually interesting they look.

Normally, a 3D artist sculpts a virtual world by hand. Here, each world starts as a tiny piece of **digital "DNA"**—a recipe describing its shapes, origami-like folds, lighting, and color palette:

- **The "DNA" (Genomes):** Like a recipe card—*"take a crystal, fold it like origami, twist it, blend it with a ring, and paint it dusk-blue and gold."*
- **Natural Selection (The Automated Art Critic):** The system starts with 18 random worlds, takes real snapshots of each one from multiple camera angles, and grades them: *Is it empty or glitchy? Does it have real depth, crisp structure, and harmonious colors? Does it run smoothly?* Broken, flickering, slow, or blank worlds are eliminated.
- **Evolution & Preventing Clones:** The best and most unique worlds survive, mutate, and "breed" together to produce the next generation. If two worlds look too similar, the system nudges them apart so distinct visual "species" emerge (crystalline reefs, floating geometric citadels, glowing bio-caverns, brutalist megastructures) instead of everything converging to copies of one world.
- **When Evolution Tried to Cheat:** During an early run, the system discovered a classic evolutionary shortcut—deleting all complex geometry to turn into a giant smooth glowing cube scored high points because it had zero visual noise and ran super fast. Inspecting the real renders caught this reward hacking; updating the critic to require multi-scale interior detail immediately sparked genuine alien cathedrals and coral fractals instead.

### Try It in 15 Seconds
Open [`docs/index.html`](docs/index.html) in any browser:
1. **Drag the canvas** to orbit around a live 3D world (or switch to **Free Fly** and use `WASD` to fly inside).
2. **Move the Real-Time Morph sliders** (like *Domain Fold* or *Cosine Palette Phase*) to bend and repaint the world live.
3. **Click "Mutate Live" or "Breed Two Worlds"** to combine the DNA of two worlds into a brand-new world on the spot.
4. **Open the "Lineage & Lab" tab** to explore the full 162-world family tree—red crossed-out dots are worlds that didn't survive, and clicking any surviving ancestor lets you visit it live.

---

## Featured Evolved Worlds

All 14 curated champions spanning **13 distinct structural biomes** are interactive in real time inside [`docs/index.html`](docs/index.html) (GitHub Pages-ready, zero build step).

| #1 `g07-07` **Cryo Orrery VIII** | #2 `g03-11` **Kaelic Sanctum V** | #3 `g08-07` **Strata Filament V** |
| :---: | :---: | :---: |
| ![Cryo Orrery VIII](docs/thumbs/g07-07.png) | ![Kaelic Sanctum V](docs/thumbs/g03-11.png) | ![Strata Filament V](docs/thumbs/g08-07.png) |
| *Kaleidoscopic Reef* · Fitness **0.8385** · 54.6 FPS | *Kaleidoscopic Citadel* · Fitness **0.8361** · 81.0 FPS | *Brutalist Megastructure* · Fitness **0.8248** · 92.1 FPS |

| #4 `g08-03` **Xeno Filament III** | #5 `g04-15` **Pelagic Skein II** | #6 `g01-05` **Vesper Obelisk VIII** |
| :---: | :---: | :---: |
| ![Xeno Filament III](docs/thumbs/g08-03.png) | ![Pelagic Skein II](docs/thumbs/g04-15.png) | ![Vesper Obelisk VIII](docs/thumbs/g01-05.png) |
| *Organic Hyper-Cavern* · Fitness **0.8062** · 57.6 FPS | *Kaleidoscopic Citadel* · Fitness **0.8050** · 100.4 FPS | *Apollonian Coral* · Fitness **0.7921** · 57.1 FPS |

| #7 `g03-13` **Lumen Citadel II** | #8 `g00-10` **Cryo Citadel VI** | #10 `g02-09` **Kaelic Dome VIII** |
| :---: | :---: | :---: |
| ![Lumen Citadel II](docs/thumbs/g03-13.png) | ![Cryo Citadel VI](docs/thumbs/g00-10.png) | ![Kaelic Dome VIII](docs/thumbs/g02-09.png) |
| *Gyroid Bio-Lattice* · Fitness **0.7552** · 59.5 FPS | *Menger Monolith* · Fitness **0.6411** · 189.2 FPS | *Symmetry Cathedral* · Fitness **0.6206** · 118.4 FPS |

---

## Evolutionary Run Summary (`Gen 00 → Gen 08`)

Full generation-by-generation telemetry, pruned degenerates, and parent → child breakthrough mutations are recorded in [`EVOLUTION_LOG.md`](EVOLUTION_LOG.md) and [`evolution/lineage.json`](evolution/lineage.json).

- **Total Evaluated Genomes:** `162` (`18` per generation × `9` generations)
- **Peak Visual Fitness:** `0.8065` (Gen 00) → **`0.8385`** (Gen 07 `g07-07` Cryo Orrery VIII)
- **Population Mean Fitness:** `0.6624` (Gen 00) → **`0.7409`** (Gen 08, `+0.0785`, 18/18 valid worlds)
- **Degenerates Pruned:** `17` caught and disqualified (`low_fps < 45`, `chaotic_flicker`, `blank_or_solid`)
- **Curated Gallery Champions:** `14` visually distinct worlds across `13` speciated biomes
- **Closed-Loop Calibration Discovery:** An early visual audit caught classic evolutionary reward hacking where aggressive complexity pruning converged on smooth rounded boxes (`edgeDensity ≈ 0.033`). Patching [`src/evaluator/metrics.js`](src/evaluator/metrics.js) to require multi-scale interior edge articulation and separate coherent architectural ridges from pixel aliasing eliminated smooth-blob reward hacking and drove genuine fractal, gyroid, and megastructure speciation.

---

## System Architecture

```text
visual-darwinism/
├── src/
│   ├── genome/
│   │   ├── schema.js        # Typed SDF AST spec, bounds sanitizer, biome taxonomy classifier
│   │   ├── compiler.js      # Deterministic AST -> GLSL ES 3.00 fragment shader compiler
│   │   ├── operators.js     # Point mutate, subtree crossover, domain-fold inject, palette mutate, prune
│   │   ├── names.js         # Deterministic naturalist specimen taxonomy naming
│   │   └── test-compiler.js # Determinism & operator unit tests
│   ├── evaluator/
│   │   ├── runner.html      # Minimal WebGL2 harness page with synchronous GPU timing flush
│   │   ├── server.js        # Zero-dependency local HTTP runner server
│   │   ├── chrome-eval.js   # Headless Chrome (puppeteer-core) multi-angle renderer & PNG capturer
│   │   ├── metrics.js       # 6-objective PNG visual fitness & 24-dim perceptual novelty descriptor
│   │   └── test-eval.js     # Smoke & disqualification calibration suite
│   └── evolution/
│       ├── engine.js        # Tournament selection, niche elitism, novelty search, clone penalty, lab log
│       └── run.js           # Autonomous multi-generation evolution CLI + GitHub milestone commits
├── evolution/
│   ├── lineage.json         # Complete 162-node evolutionary DAG & per-generation statistics
│   ├── champions.json       # Curated top 14 diverse high-fitness worlds
│   └── gen-00/ .. gen-08/   # Per-generation genomes.json, fitness.json, shaders/*.glsl, thumbs/*.png
├── gallery/
│   ├── observatory.css      # Dark optical-instrument UI stylesheet
│   ├── observatory.js       # 60fps WebGL2 stage, orbit/fly/cinematic camera, live genetics, SVG DAG
│   ├── build.js             # Zero-dependency static packager -> docs/index.html
│   └── verify-observatory.js# End-to-end headless Chrome verification (0 errors, 14/14 shaders)
├── docs/
│   ├── index.html           # Zero-build static GitHub Pages interactive observatory
│   └── thumbs/              # 640×360 HD renders of all 14 curated champions
└── EVOLUTION_LOG.md         # Autonomous lab notebook & breakthrough mutation log
```

### Composable SDF Genome Engine
- **10 Primitives:** `sphere`, `roundBox`, `torus`, `octahedron`, `capsule`, `hexPrism`, `gyroid`, `menger`, `apollonian`, `coneRing`
- **9 Domain Modifiers:** `kifs` (`tetra`, `octa`, `box`, `icosa`), `repeat`, `polarRepeat`, `twist`, `bend`, `warp`, `mirrorFold`, `shell`, `transform` (all with Lipschitz-safe distance scaling)
- **6 Smooth CSG Operators:** `smoothUnion`, `smoothSubtract`, `smoothIntersect`, `chamferUnion`, `groovedUnion`, `morph`
- **Shading & Atmosphere:** Inigo Quilez cosine palettes driven by orbit-trap ridges, soft shadows, 5-tap ambient occlusion, Fresnel rim lighting, volumetric raymarch scatter, exponential fog, ACES filmic tone mapping, and 4 orbital camera modes (`orbital`, `helix`, `pendulum`, `flythrough`)

### Multi-Objective Headless Chrome Fitness Evaluator
Each candidate shader compiles in real headless Chrome WebGL2, runs a synchronous `gl.readPixels` FPS benchmark (`>= 45 FPS` required), and renders 4 DevTools PNG frames across 3 camera angles (`0°`, `120°`, `240°`) and timestamps (`t=0.2s`, `0.65s`, `1.8s`, `3.4s`):
1. **Multi-scale Spatial Entropy** (1×, 2×, 4× luminance pyramid + macro tile variance)
2. **Edge Structure vs. Noise Ratio** (Sobel multi-scale coherence + structural articulation gate + aliasing rejection)
3. **Depth & Luminance Contrast** (dynamic range, deep shadow anchoring, center focus)
4. **Color Harmony** (hue cluster entropy, split-complementary energy, saturation balance)
5. **Symmetry-Breaking** (structured asymmetry balancing order and organic perspective)
6. **Temporal Coherence & 3D Parallax** (smooth motion, zero chaotic flicker, multi-angle richness)

Plus a **24-dimensional perceptual descriptor** used for k-NN novelty search and explicit visual clone penalties so biomes speciate rather than converging to a single world.

---

## Interactive Observatory (`docs/index.html`)

Open [`docs/index.html`](docs/index.html) directly or serve via GitHub Pages (`Settings → Pages → Branch: main /docs`):

- **Live 60fps WebGL2 Viewport** with **Cinematic Auto-Orbit**, **Mouse Orbit** (drag/scroll), and **Free Fly** (`WASD`/`QE` + drag)
- **8 Real-Time Genome Morph Sliders** (`Space Warp`, `Domain Fold`, `CSG Blend`, `Primitive Scale`, `Cosine Palette Phase`, `Volumetric Fog`, `Emissive Glow`, `Time Flow`)
- **In-Browser Live Genetics:** **Mutate Live** (with selectable AST operator) and **Breed Two Worlds** (live subtree crossover modal) compiling brand-new GLSL worlds in milliseconds
- **Interactive Lineage & Lab View:** 162-node evolutionary family tree SVG DAG (hover to trace ancestry/descendants; click *any* valid ancestor to render it live in WebGL2!), fitness trajectory chart, and clickable breakthrough mutations
- **One-Click Export:** Download compiled `.glsl` fragment shader or a zero-dependency standalone `.html` 3D world viewer

---

## Quick Start

```bash
npm install

# 1. Verify deterministic SDF genome compiler & all 5 genetic operators
npm run test:compiler

# 2. Run headless Chrome WebGL2 fitness harness calibration test
npm run test:eval

# 3. Execute a full multi-generation evolutionary run (set VD_NO_PUSH=1 for local-only)
VD_NO_PUSH=1 npm run evolve

# 4. Rebuild static observatory (docs/index.html)
npm run build:gallery

# 5. Run end-to-end headless Chrome observatory verification
node gallery/verify-observatory.js
```
