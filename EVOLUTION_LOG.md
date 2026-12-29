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
| Gen 01 | 17/18 | **0.8222** | 0.7402 | 0.7758 | 0.352 | 83.1 | 6 | `g01-14` Gilded Atoll IV (Kaleidoscopic Citadel) |
| Gen 02 | 17/18 | **0.8222** | 0.6876 | 0.7189 | 0.474 | 93.0 | 6 | `g02-00` Gilded Atoll IV (Kaleidoscopic Citadel) |
| Gen 03 | 17/18 | **0.8361** | 0.7052 | 0.7428 | 0.424 | 79.6 | 6 | `g03-11` Kaelic Sanctum V (Kaleidoscopic Citadel) |
| Gen 04 | 17/18 | **0.8361** | 0.7348 | 0.7442 | 0.387 | 79.2 | 5 | `g04-00` Kaelic Sanctum V (Kaleidoscopic Citadel) |
| Gen 05 | 15/18 | **0.8361** | 0.7064 | 0.7460 | 0.472 | 83.1 | 5 | `g05-00` Kaelic Sanctum V (Kaleidoscopic Citadel) |
| Gen 06 | 16/18 | **0.8361** | 0.7050 | 0.7341 | 0.460 | 69.0 | 4 | `g06-00` Kaelic Sanctum V (Kaleidoscopic Citadel) |
| Gen 07 | 14/18 | **0.8385** | 0.6968 | 0.7373 | 0.440 | 71.6 | 4 | `g07-07` Cryo Orrery VIII (Kaleidoscopic Reef) |
| Gen 08 | 18/18 | **0.8368** | 0.7409 | 0.7406 | 0.255 | 63.7 | 7 | `g08-00` Cryo Orrery VIII (Kaleidoscopic Reef) |

## Major Evolutionary Breakthroughs (Biggest Parent -> Child Jumps)

| Gen | Offspring | Biome | Operator | Parent(s) | Fitness Jump | Mutation Details |
|---:|---|---|---|---|---:|---|
| Gen 06 | `g06-07` Vesper Skein II | Kaleidoscopic Citadel | `palette_mutate` | `g05-04` | **+0.2399** (0.486 → 0.726) | phase-shift IQ palette, re-tint volumetric sky |
| Gen 07 | `g07-08` Xeno Filament III | Organic Hyper-Cavern | `subtree_crossover` | `g06-03` × `g06-07` | **+0.0741** (0.732 → 0.806) | graft groovedUnion from g06-07 into coneRing |
| Gen 03 | `g03-17` Pelagic Cenotaph II | Kaleidoscopic Reef | `subtree_crossover` | `g02-08` × `g02-03` | **+0.0489** (0.760 → 0.809) | graft chamferUnion from g02-03 into roundBox |
| Gen 01 | `g01-11` Cryo Conduit X | Apollonian Coral | `palette_mutate` | `g00-03` | **+0.0418** (0.742 → 0.784) | phase-shift IQ palette, re-tint volumetric sky |
| Gen 08 | `g08-14` Cinder Terrace IX | Gyroid Bio-Lattice | `complexity_prune` | `g07-05` | **+0.0341** (0.699 → 0.733) | prune mod twist, optimize steps->80 |
| Gen 04 | `g04-13` Thalass Orrery VII | Organic Hyper-Cavern | `fold_inject` | `g03-07` | **+0.0308** (0.718 → 0.749) | inject twist at depth 1 |
| Gen 06 | `g06-11` Orphic Grotto VI | Kaleidoscopic Reef | `point_mutate` | `g05-02` | **+0.0291** (0.805 → 0.834) | tune apollonian, tune coneRing, shift lighting |
| Gen 01 | `g01-12` Vesper Crucible I | Apollonian Coral | `point_mutate` | `g00-11` | **+0.0247** (0.780 → 0.805) | tune apollonian, shift lighting |
| Gen 06 | `g06-06` Xeno Monolith II | Kaleidoscopic Citadel | `point_mutate` | `g05-04` | **+0.0201** (0.486 → 0.506) | swap prim torus->octahedron, tune kifs, adjust camera, shift lighting |
| Gen 01 | `g01-09` Cinder Terrace IV | Organic Hyper-Cavern | `palette_mutate` | `g00-09` | **+0.0199** (0.756 → 0.776) | re-harmonize cosine palette, re-tint volumetric sky |
| Gen 04 | `g04-09` Aether Filament IX | Apollonian Coral | `palette_mutate` | `g03-15` | **+0.0162** (0.743 → 0.759) | phase-shift IQ palette, re-tint volumetric sky |
| Gen 02 | `g02-14` Aether Cairn V | Organic Hyper-Cavern | `fold_inject` | `g01-09` | **+0.0159** (0.776 → 0.792) | inject chamferUnion(+torus) |

## Per-Generation Lab Notes

### Generation 00
- **Top Specimen:** `g00-16` **Xeno Conduit VIII** (*Kaleidoscopic Citadel*) — Visual Fitness **0.8065**, Novelty **0.547**, **101.3 FPS** (`seed`: Founder archetype #0)
- **Active Speciated Biomes (8):** Kaleidoscopic Citadel (3), Ribbed Orbital Reliquary (3), Apollonian Coral (2), Organic Hyper-Cavern (2), Gyroid Bio-Lattice (1), Menger Monolith (1), Tessellated Expanse (1), Icosahedral Sanctuary (1)
- **Degenerates Pruned (4):** `g00-02`: chaotic_flicker (delta=0.2027, flip=0.2409); `g00-06`: blank_or_solid (lumaStd=0.0468, colors=47); `g00-13`: blank_or_solid (lumaStd=0.1159, colors=280); `g00-15`: blank_or_solid (lumaStd=0.1032, colors=146)

### Generation 01
- **Top Specimen:** `g01-14` **Gilded Atoll IV** (*Kaleidoscopic Citadel*) — Visual Fitness **0.8222**, Novelty **0.205**, **83.8 FPS** (`subtree_crossover`: graft torus from g00-01 into coneRing)
- **Active Speciated Biomes (6):** Apollonian Coral (8), Kaleidoscopic Citadel (3), Organic Hyper-Cavern (2), Gyroid Bio-Lattice (2), Sculpted Monolith (1), Ribbed Orbital Reliquary (1)
- **Degenerates Pruned (1):** `g01-06`: low_fps (44 < 45)
- **Notable Mutations:**
  - `g01-11` (Apollonian Coral) via `palette_mutate`: **+0.0418** (0.742 → 0.784) — _phase-shift IQ palette, re-tint volumetric sky_
  - `g01-12` (Apollonian Coral) via `point_mutate`: **+0.0247** (0.780 → 0.805) — _tune apollonian, shift lighting_
  - `g01-09` (Organic Hyper-Cavern) via `palette_mutate`: **+0.0199** (0.756 → 0.776) — _re-harmonize cosine palette, re-tint volumetric sky_

### Generation 02
- **Top Specimen:** `g02-00` **Gilded Atoll IV** (*Kaleidoscopic Citadel*) — Visual Fitness **0.8222**, Novelty **0.328**, **78.8 FPS** (`elite_carry`: Elite survivor from g01-14 (Kaleidoscopic Citadel, fit=0.822))
- **Active Speciated Biomes (6):** Organic Hyper-Cavern (5), Apollonian Coral (4), Kaleidoscopic Citadel (3), Gyroid Bio-Lattice (3), Symmetry Cathedral (1), Tessellated Expanse (1)
- **Degenerates Pruned (1):** `g02-16`: chaotic_flicker (delta=0.1896, flip=0.2309)
- **Notable Mutations:**
  - `g02-14` (Organic Hyper-Cavern) via `fold_inject`: **+0.0159** (0.776 → 0.792) — _inject chamferUnion(+torus)_

### Generation 03
- **Top Specimen:** `g03-11` **Kaelic Sanctum V** (*Kaleidoscopic Citadel*) — Visual Fitness **0.8361**, Novelty **0.176**, **81 FPS** (`fold_inject`: inject warp at depth 2)
- **Active Speciated Biomes (6):** Kaleidoscopic Citadel (5), Apollonian Coral (5), Gyroid Bio-Lattice (3), Organic Hyper-Cavern (2), Kaleidoscopic Reef (1), Icosahedral Sanctuary (1)
- **Degenerates Pruned (1):** `g03-10`: low_fps (42.8 < 45)
- **Notable Mutations:**
  - `g03-17` (Kaleidoscopic Reef) via `subtree_crossover`: **+0.0489** (0.760 → 0.809) — _graft chamferUnion from g02-03 into roundBox_

### Generation 04
- **Top Specimen:** `g04-00` **Kaelic Sanctum V** (*Kaleidoscopic Citadel*) — Visual Fitness **0.8361**, Novelty **0.304**, **71.7 FPS** (`elite_carry`: Elite survivor from g03-11 (Kaleidoscopic Citadel, fit=0.836))
- **Active Speciated Biomes (5):** Kaleidoscopic Citadel (5), Apollonian Coral (4), Organic Hyper-Cavern (4), Gyroid Bio-Lattice (3), Kaleidoscopic Reef (1)
- **Degenerates Pruned (1):** `g04-04`: blank_or_solid (lumaStd=0.0733, colors=44)
- **Notable Mutations:**
  - `g04-13` (Organic Hyper-Cavern) via `fold_inject`: **+0.0308** (0.718 → 0.749) — _inject twist at depth 1_
  - `g04-09` (Apollonian Coral) via `palette_mutate`: **+0.0162** (0.743 → 0.759) — _phase-shift IQ palette, re-tint volumetric sky_

### Generation 05
- **Top Specimen:** `g05-00` **Kaelic Sanctum V** (*Kaleidoscopic Citadel*) — Visual Fitness **0.8361**, Novelty **0.066**, **80.8 FPS** (`elite_carry`: Elite survivor from g04-00 (Kaleidoscopic Citadel, fit=0.836))
- **Active Speciated Biomes (5):** Apollonian Coral (5), Kaleidoscopic Citadel (5), Organic Hyper-Cavern (3), Kaleidoscopic Reef (1), Warped Alien Terrain (1)
- **Degenerates Pruned (3):** `g05-11`: blank_or_solid (lumaStd=0.0857, colors=108); `g05-14`: blank_or_solid (lumaStd=0.0647, colors=80); `g05-16`: low_fps (41 < 45)

### Generation 06
- **Top Specimen:** `g06-00` **Kaelic Sanctum V** (*Kaleidoscopic Citadel*) — Visual Fitness **0.8361**, Novelty **0.198**, **70.9 FPS** (`elite_carry`: Elite survivor from g05-00 (Kaleidoscopic Citadel, fit=0.836))
- **Active Speciated Biomes (4):** Organic Hyper-Cavern (6), Apollonian Coral (5), Kaleidoscopic Citadel (3), Kaleidoscopic Reef (2)
- **Degenerates Pruned (2):** `g06-09`: blank_or_solid (lumaStd=0.0548, colors=115); `g06-13`: low_fps (33.3 < 45)
- **Notable Mutations:**
  - `g06-07` (Kaleidoscopic Citadel) via `palette_mutate`: **+0.2399** (0.486 → 0.726) — _phase-shift IQ palette, re-tint volumetric sky_
  - `g06-11` (Kaleidoscopic Reef) via `point_mutate`: **+0.0291** (0.805 → 0.834) — _tune apollonian, tune coneRing, shift lighting_
  - `g06-06` (Kaleidoscopic Citadel) via `point_mutate`: **+0.0201** (0.486 → 0.506) — _swap prim torus->octahedron, tune kifs, adjust camera, shift lighting_

### Generation 07
- **Top Specimen:** `g07-07` **Cryo Orrery VIII** (*Kaleidoscopic Reef*) — Visual Fitness **0.8385**, Novelty **0.219**, **54.6 FPS** (`point_mutate`: tune chamferUnion, shift lighting)
- **Active Speciated Biomes (4):** Organic Hyper-Cavern (6), Kaleidoscopic Citadel (4), Apollonian Coral (2), Kaleidoscopic Reef (2)
- **Degenerates Pruned (4):** `g07-12`: blank_or_solid (lumaStd=0.1589, colors=115); `g07-13`: blank_or_solid (lumaStd=0.0512, colors=92); `g07-14`: blank_or_solid (lumaStd=0.1575, colors=124); `g07-16`: low_fps (42.8 < 45)
- **Notable Mutations:**
  - `g07-08` (Organic Hyper-Cavern) via `subtree_crossover`: **+0.0741** (0.732 → 0.806) — _graft groovedUnion from g06-07 into coneRing_

### Generation 08
- **Top Specimen:** `g08-00` **Cryo Orrery VIII** (*Kaleidoscopic Reef*) — Visual Fitness **0.8368**, Novelty **0.277**, **51.2 FPS** (`elite_carry`: Elite survivor from g07-07 (Kaleidoscopic Reef, fit=0.839))
- **Active Speciated Biomes (7):** Apollonian Coral (8), Organic Hyper-Cavern (3), Kaleidoscopic Citadel (2), Gyroid Bio-Lattice (2), Brutalist Megastructure (1), Kaleidoscopic Reef (1), Menger Monolith (1)
- **Degenerates Pruned:** 0 (100% passed compilation, visual structure, coherence & >=45 FPS gates)
- **Notable Mutations:**
  - `g08-14` (Gyroid Bio-Lattice) via `complexity_prune`: **+0.0341** (0.699 → 0.733) — _prune mod twist, optimize steps->80_
