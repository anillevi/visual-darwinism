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
| Gen 00 | 14/18 | **0.8065** | 0.6624 | 0.6614 | 0.681 | 92.0 | 8 | `g00-16` Xeno Conduit VIII (Kaleidoscopic Citadel) |

## Major Evolutionary Breakthroughs (Biggest Parent -> Child Jumps)

_Founder generation complete — evolutionary mutations begin in Gen 01._

## Per-Generation Lab Notes

### Generation 00
- **Top Specimen:** `g00-16` **Xeno Conduit VIII** (*Kaleidoscopic Citadel*) — Visual Fitness **0.8065**, Novelty **0.547**, **101.3 FPS** (`seed`: Founder archetype #0)
- **Active Speciated Biomes (8):** Kaleidoscopic Citadel (3), Ribbed Orbital Reliquary (3), Apollonian Coral (2), Organic Hyper-Cavern (2), Gyroid Bio-Lattice (1), Menger Monolith (1), Tessellated Expanse (1), Icosahedral Sanctuary (1)
- **Degenerates Pruned (4):** `g00-02`: chaotic_flicker (delta=0.2027, flip=0.2409); `g00-06`: blank_or_solid (lumaStd=0.0468, colors=47); `g00-13`: blank_or_solid (lumaStd=0.1159, colors=280); `g00-15`: blank_or_solid (lumaStd=0.1032, colors=146)
