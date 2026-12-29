# Visual Darwinism — Autonomous Evolution Lab Log

> Automated multi-generation WebGL2 SDF raymarching evolution evaluated against real headless Chrome renders.

## Experiment Configuration
- **Renderer:** `WebGL 2.0 (OpenGL ES 3.0 Chromium) | WebKit WebGL`
- **Population per Generation:** 18
- **Target Generations:** Gen 00 – Gen 08 (9 generations)
- **Performance Gate:** `>= 45 FPS` (synchronous WebGL2 benchmark in headless Chrome)
- **Selection:** Niche-preserving elitism (top 4) + tournament selection (k=3) + 24-dim perceptual novelty search (visual clone penalty & biome niche sharing)

## Fitness Trajectory Across Generations

| Gen | Valid / Pop | Best Fitness | Mean Fitness | Median | Mean Novelty | Mean FPS | Distinct Biomes | Champion |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Gen 00 | 16/18 | **0.6811** | 0.5766 | 0.5700 | 0.643 | 101.2 | 8 | `g00-12` Xeno Cenotaph IV (Ribbed Orbital Reliquary) |

## Major Evolutionary Breakthroughs (Biggest Parent -> Child Jumps)

_Founder generation complete — evolutionary mutations begin in Gen 01._

## Per-Generation Lab Notes

### Generation 00
- **Top Specimen:** `g00-12` **Xeno Cenotaph IV** (*Ribbed Orbital Reliquary*) — Visual Fitness **0.6811**, Novelty **0.598**, **141.4 FPS** (`seed`: Founder archetype #4)
- **Active Speciated Biomes (8):** Ribbed Orbital Reliquary (4), Menger Monolith (2), Kaleidoscopic Citadel (2), Icosahedral Sanctuary (2), Apollonian Coral (2), Gyroid Bio-Lattice (2), Organic Hyper-Cavern (1), Tessellated Expanse (1)
- **Degenerates Pruned (2):** `g00-05`: chaotic_flicker (delta=0.2219, flip=0.2277); `g00-14`: blank_or_solid (lumaStd=0.0707, colors=34)
