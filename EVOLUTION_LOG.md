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
| Gen 03 | 15/18 | **0.7081** | 0.6038 | 0.5873 | 0.511 | 120.5 | 7 | `g03-16` Cinder Hive II (Symmetry Cathedral) |
| Gen 04 | 17/18 | **0.7112** | 0.6359 | 0.6412 | 0.364 | 144.9 | 7 | `g04-08` Cryo Crown IV (Symmetry Cathedral) |
| Gen 05 | 15/18 | **0.7116** | 0.6509 | 0.6414 | 0.389 | 109.4 | 6 | `g05-13` Orphic Citadel IV (Symmetry Cathedral) |
| Gen 06 | 18/18 | **0.7169** | 0.6340 | 0.6443 | 0.453 | 141.4 | 4 | `g06-08` Vesper Dome IX (Ribbed Orbital Reliquary) |
| Gen 07 | 18/18 | **0.7169** | 0.6192 | 0.6231 | 0.426 | 116.1 | 5 | `g07-00` Vesper Dome IX (Ribbed Orbital Reliquary) |
| Gen 08 | 17/18 | **0.7231** | 0.5739 | 0.6056 | 0.527 | 123.9 | 5 | `g08-04` Orphic Chasm IV (Symmetry Cathedral) |

## Major Evolutionary Breakthroughs (Biggest Parent -> Child Jumps)

| Gen | Offspring | Biome | Operator | Parent(s) | Fitness Jump | Mutation Details |
|---:|---|---|---|---|---:|---|
| Gen 03 | `g03-15` Caldera Cairn VII | Symmetry Cathedral | `complexity_prune` | `g02-04` | **+0.1114** (0.580 → 0.691) | prune mod repeat, optimize steps->76 |
| Gen 08 | `g08-16` Orphic Vault II | Ribbed Orbital Reliquary | `palette_mutate` | `g07-08` | **+0.0878** (0.518 → 0.606) | phase-shift IQ palette, re-tint volumetric sky |
| Gen 03 | `g03-16` Cinder Hive II | Symmetry Cathedral | `subtree_crossover` | `g02-07` × `g02-04` | **+0.0752** (0.633 → 0.708) | graft capsule from g02-04 into shell |
| Gen 06 | `g06-16` Nacre Nautilus VI | Ribbed Orbital Reliquary | `point_mutate` | `g05-08` | **+0.0598** (0.641 → 0.701) | tune polarRepeat, adjust camera |
| Gen 02 | `g02-16` Vesper Cairn VI | Sculpted Monolith | `fold_inject` | `g01-11` | **+0.0555** (0.618 → 0.674) | inject smoothUnion(+torus) |
| Gen 05 | `g05-06` Lumen Dome VIII | Kaleidoscopic Citadel | `point_mutate` | `g04-12` | **+0.0493** (0.569 → 0.618) | tune twist, adjust camera |
| Gen 05 | `g05-12` Nacre Acropolis I | Menger Monolith | `complexity_prune` | `g04-13` | **+0.0484** (0.575 → 0.623) | reduce kifs iters->3, prune mod kifs, optimize steps->66 |
| Gen 05 | `g05-16` Strata Cenotaph IV | Menger Monolith | `complexity_prune` | `g04-13` | **+0.0484** (0.575 → 0.623) | reduce kifs iters->3, prune mod kifs, optimize steps->62 |
| Gen 03 | `g03-10` Echelon Atoll VI | Warped Alien Terrain | `complexity_prune` | `g02-07` | **+0.0406** (0.633 → 0.673) | prune mod polarRepeat, optimize steps->66 |
| Gen 07 | `g07-07` Gilded Lattice III | Warped Alien Terrain | `complexity_prune` | `g06-14` | **+0.0403** (0.581 → 0.621) | prune mod polarRepeat, optimize steps->58 |
| Gen 08 | `g08-04` Orphic Chasm IV | Symmetry Cathedral | `point_mutate` | `g07-13` | **+0.0315** (0.692 → 0.723) | tune roundBox, adjust camera |
| Gen 08 | `g08-06` Vesper Cairn VII | Symmetry Cathedral | `palette_mutate` | `g07-15` | **+0.0303** (0.661 → 0.691) | phase-shift IQ palette, re-tint volumetric sky |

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

### Generation 03
- **Top Specimen:** `g03-16` **Cinder Hive II** (*Symmetry Cathedral*) — Visual Fitness **0.7081**, Novelty **0.547**, **86.4 FPS** (`subtree_crossover`: graft capsule from g02-04 into shell)
- **Active Speciated Biomes (7):** Ribbed Orbital Reliquary (6), Symmetry Cathedral (2), Kaleidoscopic Citadel (2), Brutalist Megastructure (2), Warped Alien Terrain (1), Sculpted Monolith (1), Tessellated Expanse (1)
- **Degenerates Pruned (3):** `g03-04`: blank_or_solid (lumaStd=0.028, colors=12); `g03-07`: chaotic_flicker (delta=0.1923, flip=0.2236); `g03-12`: chaotic_flicker (delta=0.2622, flip=0.3662)
- **Notable Mutations:**
  - `g03-15` (Symmetry Cathedral) via `complexity_prune`: **+0.1114** (0.580 → 0.691) — _prune mod repeat, optimize steps->76_
  - `g03-16` (Symmetry Cathedral) via `subtree_crossover`: **+0.0752** (0.633 → 0.708) — _graft capsule from g02-04 into shell_
  - `g03-10` (Warped Alien Terrain) via `complexity_prune`: **+0.0406** (0.633 → 0.673) — _prune mod polarRepeat, optimize steps->66_

### Generation 04
- **Top Specimen:** `g04-08` **Cryo Crown IV** (*Symmetry Cathedral*) — Visual Fitness **0.7112**, Novelty **0.442**, **143.1 FPS** (`point_mutate`: tune capsule, tune octahedron, shift lighting)
- **Active Speciated Biomes (7):** Warped Alien Terrain (4), Symmetry Cathedral (4), Ribbed Orbital Reliquary (3), Sculpted Monolith (2), Tessellated Expanse (2), Brutalist Megastructure (1), Kaleidoscopic Citadel (1)
- **Degenerates Pruned (1):** `g04-07`: low_fps (42.5 < 45)
- **Notable Mutations:**
  - `g04-13` (Brutalist Megastructure) via `palette_mutate`: **+0.0270** (0.548 → 0.575) — _phase-shift IQ palette, re-tint volumetric sky_
  - `g04-08` (Symmetry Cathedral) via `point_mutate`: **+0.0201** (0.691 → 0.711) — _tune capsule, tune octahedron, shift lighting_
  - `g04-15` (Warped Alien Terrain) via `point_mutate`: **+0.0166** (0.673 → 0.690) — _tune hexPrism, tune capsule_

### Generation 05
- **Top Specimen:** `g05-13` **Orphic Citadel IV** (*Symmetry Cathedral*) — Visual Fitness **0.7116**, Novelty **0.203**, **119.7 FPS** (`fold_inject`: inject smoothSubtract(+octahedron))
- **Active Speciated Biomes (6):** Symmetry Cathedral (4), Ribbed Orbital Reliquary (4), Warped Alien Terrain (2), Brutalist Megastructure (2), Menger Monolith (2), Kaleidoscopic Citadel (1)
- **Degenerates Pruned (3):** `g05-04`: blank_or_solid (lumaStd=0.0481, colors=50); `g05-05`: chaotic_flicker (delta=0.1858, flip=0.2255); `g05-09`: blank_or_solid (lumaStd=0.0447, colors=28)
- **Notable Mutations:**
  - `g05-06` (Kaleidoscopic Citadel) via `point_mutate`: **+0.0493** (0.569 → 0.618) — _tune twist, adjust camera_
  - `g05-12` (Menger Monolith) via `complexity_prune`: **+0.0484** (0.575 → 0.623) — _reduce kifs iters->3, prune mod kifs, optimize steps->66_
  - `g05-16` (Menger Monolith) via `complexity_prune`: **+0.0484** (0.575 → 0.623) — _reduce kifs iters->3, prune mod kifs, optimize steps->62_

### Generation 06
- **Top Specimen:** `g06-08` **Vesper Dome IX** (*Ribbed Orbital Reliquary*) — Visual Fitness **0.7169**, Novelty **0.484**, **102.5 FPS** (`subtree_crossover`: graft roundBox from g05-06 into smoothSubtract)
- **Active Speciated Biomes (4):** Warped Alien Terrain (7), Ribbed Orbital Reliquary (6), Symmetry Cathedral (4), Kaleidoscopic Citadel (1)
- **Degenerates Pruned:** 0 (100% passed compilation, visual structure, coherence & >=45 FPS gates)
- **Notable Mutations:**
  - `g06-16` (Ribbed Orbital Reliquary) via `point_mutate`: **+0.0598** (0.641 → 0.701) — _tune polarRepeat, adjust camera_
  - `g06-08` (Ribbed Orbital Reliquary) via `subtree_crossover`: **+0.0271** (0.690 → 0.717) — _graft roundBox from g05-06 into smoothSubtract_
  - `g06-17` (Symmetry Cathedral) via `subtree_crossover`: **+0.0161** (0.696 → 0.712) — _graft capsule from g05-07 into shell_

### Generation 07
- **Top Specimen:** `g07-00` **Vesper Dome IX** (*Ribbed Orbital Reliquary*) — Visual Fitness **0.7169**, Novelty **0.370**, **114.2 FPS** (`elite_carry`: Elite survivor from g06-08 (Ribbed Orbital Reliquary, fit=0.717))
- **Active Speciated Biomes (5):** Symmetry Cathedral (7), Ribbed Orbital Reliquary (4), Warped Alien Terrain (3), Kaleidoscopic Citadel (3), Sculpted Monolith (1)
- **Degenerates Pruned:** 0 (100% passed compilation, visual structure, coherence & >=45 FPS gates)
- **Notable Mutations:**
  - `g07-07` (Warped Alien Terrain) via `complexity_prune`: **+0.0403** (0.581 → 0.621) — _prune mod polarRepeat, optimize steps->58_
  - `g07-11` (Ribbed Orbital Reliquary) via `subtree_crossover`: **+0.0178** (0.646 → 0.664) — _graft roundBox from g06-03 into capsule_

### Generation 08
- **Top Specimen:** `g08-04` **Orphic Chasm IV** (*Symmetry Cathedral*) — Visual Fitness **0.7231**, Novelty **0.369**, **104.3 FPS** (`point_mutate`: tune roundBox, adjust camera)
- **Active Speciated Biomes (5):** Ribbed Orbital Reliquary (6), Symmetry Cathedral (5), Warped Alien Terrain (3), Sculpted Monolith (2), Organic Hyper-Cavern (1)
- **Degenerates Pruned (1):** `g08-14`: blank_or_solid (lumaStd=0.1998, colors=227)
- **Notable Mutations:**
  - `g08-16` (Ribbed Orbital Reliquary) via `palette_mutate`: **+0.0878** (0.518 → 0.606) — _phase-shift IQ palette, re-tint volumetric sky_
  - `g08-04` (Symmetry Cathedral) via `point_mutate`: **+0.0315** (0.692 → 0.723) — _tune roundBox, adjust camera_
  - `g08-06` (Symmetry Cathedral) via `palette_mutate`: **+0.0303** (0.661 → 0.691) — _phase-shift IQ palette, re-tint volumetric sky_
