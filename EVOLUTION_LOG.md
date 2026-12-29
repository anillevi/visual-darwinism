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
| Gen 01 | 17/18 | **0.6811** | 0.6070 | 0.6246 | 0.461 | 138.4 | 8 | `g01-00` Xeno Cenotaph IV (Ribbed Orbital Reliquary) |
| Gen 02 | 17/18 | **0.6811** | 0.6093 | 0.6033 | 0.414 | 140.5 | 6 | `g02-00` Xeno Cenotaph IV (Ribbed Orbital Reliquary) |

## Major Evolutionary Breakthroughs (Biggest Parent -> Child Jumps)

| Gen | Offspring | Biome | Operator | Parent(s) | Fitness Jump | Mutation Details |
|---:|---|---|---|---|---:|---|
| Gen 02 | `g02-16` Vesper Cairn VI | Sculpted Monolith | `fold_inject` | `g01-11` | **+0.0555** (0.618 → 0.674) | inject smoothUnion(+torus) |
| Gen 01 | `g01-09` Echelon Sanctum VII | Menger Monolith | `subtree_crossover` | `g00-10` × `g00-08` | **+0.0192** (0.607 → 0.626) | graft groovedUnion from g00-08 into torus |
| Gen 02 | `g02-07` Nacre Labyrinth III | Ribbed Orbital Reliquary | `point_mutate` | `g01-04` | **+0.0183** (0.615 → 0.633) | tune twist, tune capsule |

## Per-Generation Lab Notes

### Generation 00
- **Top Specimen:** `g00-12` **Xeno Cenotaph IV** (*Ribbed Orbital Reliquary*) — Visual Fitness **0.6811**, Novelty **0.598**, **141.4 FPS** (`seed`: Founder archetype #4)
- **Active Speciated Biomes (8):** Ribbed Orbital Reliquary (4), Menger Monolith (2), Kaleidoscopic Citadel (2), Icosahedral Sanctuary (2), Apollonian Coral (2), Gyroid Bio-Lattice (2), Organic Hyper-Cavern (1), Tessellated Expanse (1)
- **Degenerates Pruned (2):** `g00-05`: chaotic_flicker (delta=0.2219, flip=0.2277); `g00-14`: blank_or_solid (lumaStd=0.0707, colors=34)

### Generation 01
- **Top Specimen:** `g01-00` **Xeno Cenotaph IV** (*Ribbed Orbital Reliquary*) — Visual Fitness **0.6811**, Novelty **0.268**, **144.6 FPS** (`elite_carry`: Elite survivor from g00-12 (Ribbed Orbital Reliquary, fit=0.681))
- **Active Speciated Biomes (8):** Menger Monolith (5), Kaleidoscopic Citadel (3), Ribbed Orbital Reliquary (2), Sculpted Monolith (2), Organic Hyper-Cavern (2), Icosahedral Sanctuary (1), Brutalist Megastructure (1), Symmetry Cathedral (1)
- **Degenerates Pruned (1):** `g01-17`: blank_or_solid (lumaStd=0.1291, colors=80)
- **Notable Mutations:**
  - `g01-09` (Menger Monolith) via `subtree_crossover`: **+0.0192** (0.607 → 0.626) — _graft groovedUnion from g00-08 into torus_

### Generation 02
- **Top Specimen:** `g02-00` **Xeno Cenotaph IV** (*Ribbed Orbital Reliquary*) — Visual Fitness **0.6811**, Novelty **0.344**, **121.1 FPS** (`elite_carry`: Elite survivor from g01-00 (Ribbed Orbital Reliquary, fit=0.681))
- **Active Speciated Biomes (6):** Brutalist Megastructure (4), Sculpted Monolith (4), Ribbed Orbital Reliquary (3), Icosahedral Sanctuary (3), Menger Monolith (2), Tessellated Expanse (1)
- **Degenerates Pruned (1):** `g02-13`: low_fps (22.9 < 45)
- **Notable Mutations:**
  - `g02-16` (Sculpted Monolith) via `fold_inject`: **+0.0555** (0.618 → 0.674) — _inject smoothUnion(+torus)_
  - `g02-07` (Ribbed Orbital Reliquary) via `point_mutate`: **+0.0183** (0.615 → 0.633) — _tune twist, tune capsule_
