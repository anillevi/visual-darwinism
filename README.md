# Visual Darwinism

An autonomous evolutionary WebGL2 Signed Distance Field (SDF) raymarching world compiler, headless Chrome visual fitness evaluator, and interactive observatory.

> *Work in progress — evolutionary run and interactive observatory coming online across milestone commits.*

## Architecture
- `src/genome/` — Composable SDF AST schema, deterministic GLSL ES 3.00 fragment shader compiler, and 5 genetic operators (point mutation, subtree crossover, domain-fold injection, palette mutation, complexity pruning).
- `src/evaluator/` — Headless Chrome WebGL2 renderer & multi-objective PNG visual fitness evaluator.
- `src/evolution/` — Multi-generation tournament selection, elitism, and perceptual novelty search engine.
- `evolution/` — Per-generation genomes, compiled GLSL shaders, fitness breakdowns, thumbnail renders, and lineage graph.
- `gallery/` & `docs/` — Interactive 60fps WebGL2 observatory with live morph sliders, real-time mutation & breeding, lineage explorer, and one-click GLSL/HTML export.
