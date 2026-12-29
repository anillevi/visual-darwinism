/**
 * Visual Darwinism — Interactive Observatory Runtime
 * Expects globals injected by gallery/build.js:
 *   window.__VD_DATA = { champions, lineage, allGenomes, standaloneMode }
 *   window.__VD_ENGINE = { compileGenomeToGLSL, VERTEX_SHADER_GLSL, measureTree, createRng,
 *                          pointMutate, subtreeCrossover, injectDomainFold, mutatePalette,
 *                          pruneComplexity, mutateGenome }
 */

(function () {
  'use strict';

  const DATA = window.__VD_DATA;
  const ENG = window.__VD_ENGINE;

  const BIOME_COLORS = {
    'Kaleidoscopic Reef': '#57c7d8',
    'Kaleidoscopic Citadel': '#e5a94c',
    'Brutalist Megastructure': '#e47163',
    'Organic Hyper-Cavern': '#52c994',
    'Apollonian Coral': '#6fb2f2',
    'Gyroid Bio-Lattice': '#a4d65e',
    'Menger Monolith': '#d98c5f',
    'Tessellated Expanse': '#60b8a8',
    'Symmetry Cathedral': '#e0c068',
    'Ribbed Orbital Reliquary': '#7da6c9',
    'Warped Alien Terrain': '#c9886b',
    'Sculpted Monolith': '#95a5b8',
    'Icosahedral Sanctuary': '#78c9c0',
    'Radial Fractal Temple': '#d49a6a',
  };

  const OP_COLORS = {
    subtree_crossover: '#e5a94c',
    fold_inject: '#57c7d8',
    palette_mutate: '#52c994',
    point_mutate: '#7fa8d4',
    complexity_prune: '#e47163',
    elite_carry: 'rgba(154, 166, 184, 0.28)',
    seed: '#68758a',
  };

  // Application State
  const state = {
    worlds: DATA.champions.map((c) => ({ ...c, isLive: false })),
    activeWorld: null,
    activeGenome: null,
    activeGlsl: '',
    liveCounter: 1,
    camMode: 'cinematic', // 'cinematic' | 'orbit' | 'fly'
    renderScale: 0.75,
    paused: false,
    simTime: 0.25,
    morph: {
      warp: 1.0,
      fold: 1.0,
      smooth: 1.0,
      scale: 1.0,
      paletteShift: 0.0,
      fogDensity: 1.0,
      glowBoost: 1.0,
      timeScale: 1.0,
    },
    // Orbit camera spherical coordinates
    orbit: { yaw: 0.35, pitch: 0.24, dist: 5.4, target: [0, 0, 0] },
    // Free-fly camera coordinates
    fly: { pos: [0, 1.2, 5.4], yaw: -Math.PI * 0.5, pitch: -0.18 },
    keys: new Set(),
    pointer: { down: false, x: 0, y: 0 },
    fpsSmooth: 60,
  };

  // DOM References
  const canvas = document.getElementById('gl-viewport');
  const canvasWrap = document.getElementById('canvas-wrap');
  const workspaceEl = document.getElementById('workspace');
  const lineageViewEl = document.getElementById('lineage-view');
  const filmstripEl = document.getElementById('filmstrip');
  const inspectorEl = document.getElementById('inspector');
  const toastEl = document.getElementById('hud-toast');
  const tooltipEl = document.getElementById('node-tooltip');

  // WebGL2 Context
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    stencil: false,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });

  let program = null;
  let locs = {};
  const vao = gl ? gl.createVertexArray() : null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('visible');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toastEl.classList.remove('visible'), 3600);
  }

  function compileProgram(fragmentSrc) {
    if (!gl) {
      showToast('WebGL2 unavailable in this browser.');
      return false;
    }
    const mk = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const err = gl.getShaderInfoLog(sh) || 'Shader compile error';
        gl.deleteShader(sh);
        throw new Error(err);
      }
      return sh;
    };

    const vs = mk(gl.VERTEX_SHADER, ENG.VERTEX_SHADER_GLSL);
    const fs = mk(gl.FRAGMENT_SHADER, fragmentSrc);
    const nextProg = gl.createProgram();
    gl.attachShader(nextProg, vs);
    gl.attachShader(nextProg, fs);
    gl.linkProgram(nextProg);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(nextProg, gl.LINK_STATUS)) {
      const err = gl.getProgramInfoLog(nextProg) || 'Link error';
      gl.deleteProgram(nextProg);
      throw new Error(err);
    }

    if (program) gl.deleteProgram(program);
    program = nextProg;

    const uNames = [
      'uResolution', 'uTime', 'uCamPos', 'uCamTarget', 'uCamRoll',
      'uCamOverride', 'uCamAngleOffset', 'uMorphWarp', 'uMorphFold',
      'uMorphSmooth', 'uMorphScale', 'uPaletteShift', 'uFogDensity',
      'uGlowBoost', 'uTimeScale',
    ];
    locs = {};
    for (const u of uNames) {
      locs[u] = gl.getUniformLocation(program, u);
    }
    return true;
  }

  function formatAstTree(node, indent = '') {
    if (!node) return '';
    if (node.kind === 'prim') {
      const details = [];
      if (node.r !== undefined) details.push(`r=${node.r}`);
      if (node.s !== undefined) details.push(`s=${node.s}`);
      if (node.scale !== undefined) details.push(`sc=${node.scale}`);
      if (node.iters !== undefined) details.push(`it=${node.iters}`);
      if (node.R !== undefined) details.push(`R=${node.R}`);
      return `${indent}◆ ${node.type}(${details.join(', ')})`;
    }
    if (node.kind === 'mod') {
      const tag = node.foldType
        ? `${node.foldType}, it=${node.iters}, sc=${node.scale}`
        : node.count
        ? `n=${node.count}, r=${node.radius}`
        : node.amount !== undefined
        ? `amt=${node.amount}`
        : node.thick !== undefined
        ? `th=${node.thick}`
        : node.freq !== undefined
        ? `f=${node.freq}, a=${node.amp}`
        : '';
      return `${indent}↻ ${node.type}${tag ? `(${tag})` : ''}\n${formatAstTree(node.child, indent + '  ')}`;
    }
    if (node.kind === 'op') {
      const param = node.k !== undefined ? `k=${node.k}` : node.r !== undefined ? `r=${node.r}` : '';
      return `${indent}⊕ ${node.type}${param ? `(${param})` : ''}\n${formatAstTree(node.left, indent + '  ')}\n${formatAstTree(node.right, indent + '  ')}`;
    }
    return '';
  }

  function resizeCanvas() {
    const rect = canvasWrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(160, Math.round(rect.width * dpr * state.renderScale));
    const h = Math.max(100, Math.round(rect.height * dpr * state.renderScale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      const resChip = document.getElementById('hud-res');
      if (resChip) resChip.textContent = `${w}×${h}`;
    }
  }

  function loadWorld(worldEntry, resetMorph = false) {
    const genome = worldEntry.genome;
    const glsl = ENG.compileGenomeToGLSL(genome);
    try {
      compileProgram(glsl);
    } catch (err) {
      console.error('Shader compile error:', err);
      showToast(`Shader error: ${err.message.slice(0, 80)}`);
      return;
    }

    state.activeWorld = worldEntry;
    state.activeGenome = genome;
    state.activeGlsl = glsl;

    // Initialize orbit & fly cameras from genome's evolved camera radius/height
    const cam = genome.camera || { radius: 5.4, height: 1.2 };
    state.orbit.dist = cam.radius;
    state.orbit.pitch = Math.atan2(cam.height, cam.radius);
    state.fly.pos = [Math.cos(0.35) * cam.radius, cam.height, Math.sin(0.35) * cam.radius];
    state.fly.yaw = Math.atan2(-state.fly.pos[2], -state.fly.pos[0]);
    state.fly.pitch = Math.atan2(-state.fly.pos[1], Math.hypot(state.fly.pos[0], state.fly.pos[2]));

    if (resetMorph) resetMorphSliders();

    // Update HUD & Inspector
    document.getElementById('hud-id').textContent = genome.id.toUpperCase();
    document.getElementById('hud-biome').textContent = genome.biome;
    document.getElementById('hud-name').textContent = genome.name;

    const fitStr = worldEntry.visualFitness ? `Fitness ${worldEntry.visualFitness.toFixed(4)}` : 'Live Session Specimen';
    const fpsStr = worldEntry.fps ? ` · Bench ${worldEntry.fps} FPS` : '';
    const genStr = `Gen ${String(genome.generation).padStart(2, '0')}`;
    const opStr = genome.mutationOp ? ` · ${genome.mutationOp}` : '';
    document.getElementById('hud-meta').textContent = `${genStr} · ${fitStr}${fpsStr}${opStr}`;

    document.getElementById('ast-summary').textContent =
      `// ${genome.mutationSummary || 'Evolved genome'}\n` + formatAstTree(genome.tree);

    updateFitnessPanel(worldEntry);
    renderFilmstrip();
  }

  function updateFitnessPanel(worldEntry) {
    const m = worldEntry.metrics;
    const container = document.getElementById('metrics-panel');
    if (!m) {
      container.innerHTML = `<div style="font-size:12px;color:var(--text-muted)">Live-mutated genome — real-time WebGL2 render active (${ENG.measureTree(worldEntry.genome.tree).nodes} AST nodes).</div>`;
      return;
    }
    const rows = [
      ['Spatial Entropy', m.spatialEntropy],
      ['Edge Structure', m.edgeStructureRatio],
      ['Depth Contrast', m.depthContrast],
      ['Color Harmony', m.colorHarmony],
      ['Symmetry Break', m.symmetryBreaking],
      ['Temporal Flow', m.temporalCoherence],
    ];
    container.innerHTML = rows
      .map(
        ([label, val]) => `
        <div class="metric-row">
          <span class="metric-name">${label}</span>
          <div class="metric-track"><div class="metric-fill" style="width:${Math.round((val || 0) * 100)}%"></div></div>
          <span class="metric-num">${(val || 0).toFixed(3)}</span>
        </div>`
      )
      .join('');
  }

  function getThumbSrc(w) {
    if (w.thumbDataUrl) return w.thumbDataUrl;
    if (DATA.standaloneMode && w.thumbBase64) return w.thumbBase64;
    if (w.thumb) return w.thumb;
    if (w.thumbBase64) return w.thumbBase64;
    return '';
  }

  function renderFilmstrip() {
    filmstripEl.innerHTML = '';
    for (const w of state.worlds) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'world-card' + (state.activeWorld && state.activeWorld.id === w.id ? ' selected' : '');
      const badgeText = w.visualFitness ? w.visualFitness.toFixed(3) : w.id.toUpperCase();
      const thumbSrc = getThumbSrc(w);
      btn.innerHTML = `
        <div class="world-card-thumb">
          ${thumbSrc ? `<img src="${thumbSrc}" alt="${w.name}">` : ''}
          <span class="world-card-badge">${badgeText}</span>
          ${w.isLive ? '<span class="world-card-live-badge">LIVE</span>' : ''}
        </div>
        <div class="world-card-body">
          <div class="world-card-name">${w.name}</div>
          <div class="world-card-biome">${w.biome}</div>
        </div>`;
      btn.addEventListener('click', () => loadWorld(w, false));
      filmstripEl.appendChild(btn);
    }
  }

  // Morph Sliders Binding
  const SLIDERS = [
    ['sl-warp', 'val-warp', 'warp', 2],
    ['sl-fold', 'val-fold', 'fold', 2],
    ['sl-smooth', 'val-smooth', 'smooth', 2],
    ['sl-scale', 'val-scale', 'scale', 2],
    ['sl-palette', 'val-palette', 'paletteShift', 2],
    ['sl-fog', 'val-fog', 'fogDensity', 2],
    ['sl-glow', 'val-glow', 'glowBoost', 2],
    ['sl-speed', 'val-speed', 'timeScale', 2],
  ];

  const supportsAccentColor = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('accent-color', 'auto');

  function syncSliderFallbackProgress(input) {
    if (supportsAccentColor) return;
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const val = parseFloat(input.value);
    const pct = ((val - min) / Math.max(1e-5, max - min)) * 100;
    input.style.setProperty('--progress', `${pct}%`);
  }

  function resetMorphSliders() {
    state.morph = {
      warp: 1.0,
      fold: 1.0,
      smooth: 1.0,
      scale: 1.0,
      paletteShift: 0.0,
      fogDensity: 1.0,
      glowBoost: 1.0,
      timeScale: 1.0,
    };
    for (const [slId, valId, key, dec] of SLIDERS) {
      const el = document.getElementById(slId);
      const vEl = document.getElementById(valId);
      if (el) {
        el.value = String(state.morph[key]);
        syncSliderFallbackProgress(el);
      }
      if (vEl) vEl.textContent = state.morph[key].toFixed(dec);
    }
  }

  for (const [slId, valId, key, dec] of SLIDERS) {
    const el = document.getElementById(slId);
    const vEl = document.getElementById(valId);
    if (!el) continue;
    syncSliderFallbackProgress(el);
    el.addEventListener('input', () => {
      const v = parseFloat(el.value);
      state.morph[key] = v;
      if (vEl) vEl.textContent = v.toFixed(dec);
      syncSliderFallbackProgress(el);
    });
  }

  document.getElementById('btn-reset-morph').addEventListener('click', () => {
    resetMorphSliders();
    showToast('Morph uniforms reset to evolved defaults.');
  });

  // Camera Mode Switching & Interactive Orbit/Fly Controls
  function setCamMode(mode) {
    state.camMode = mode;
    for (const id of ['cam-cinematic', 'cam-orbit', 'cam-fly']) {
      const b = document.getElementById(id);
      if (b) b.classList.toggle('active', id === `cam-${mode}`);
    }
    const hint = document.getElementById('hud-controls-hint');
    if (mode === 'cinematic') {
      hint.textContent = 'Drag to orbit · Scroll to zoom · WASD in Fly mode · Space to pause';
    } else if (mode === 'orbit') {
      hint.textContent = 'Orbit Mode: Drag to rotate · Scroll to zoom · Double-click to resume Cinematic';
    } else {
      hint.textContent = 'Fly Mode: Drag to look · W/A/S/D move · Q/E down/up · Shift boost';
    }
  }

  document.getElementById('cam-cinematic').addEventListener('click', () => setCamMode('cinematic'));
  document.getElementById('cam-orbit').addEventListener('click', () => setCamMode('orbit'));
  document.getElementById('cam-fly').addEventListener('click', () => setCamMode('fly'));

  document.getElementById('btn-pause').addEventListener('click', (e) => {
    state.paused = !state.paused;
    e.currentTarget.textContent = state.paused ? 'Resume' : 'Pause';
  });

  document.getElementById('quality-select').addEventListener('change', (e) => {
    state.renderScale = parseFloat(e.target.value);
    resizeCanvas();
  });

  canvasWrap.addEventListener('pointerdown', (e) => {
    state.pointer.down = true;
    state.pointer.x = e.clientX;
    state.pointer.y = e.clientY;
    canvasWrap.setPointerCapture(e.pointerId);
    if (state.camMode === 'cinematic') setCamMode('orbit');
  });

  canvasWrap.addEventListener('pointermove', (e) => {
    if (!state.pointer.down) return;
    const dx = e.clientX - state.pointer.x;
    const dy = e.clientY - state.pointer.y;
    state.pointer.x = e.clientX;
    state.pointer.y = e.clientY;

    if (state.camMode === 'orbit') {
      state.orbit.yaw -= dx * 0.007;
      state.orbit.pitch = Math.max(-1.35, Math.min(1.35, state.orbit.pitch + dy * 0.006));
    } else if (state.camMode === 'fly') {
      state.fly.yaw += dx * 0.0055;
      state.fly.pitch = Math.max(-1.3, Math.min(1.3, state.fly.pitch - dy * 0.0055));
    }
  });

  const endPointer = () => {
    state.pointer.down = false;
  };
  canvasWrap.addEventListener('pointerup', endPointer);
  canvasWrap.addEventListener('pointercancel', endPointer);

  canvasWrap.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (state.camMode === 'cinematic') setCamMode('orbit');
      if (state.camMode === 'orbit') {
        state.orbit.dist = Math.max(2.0, Math.min(14.0, state.orbit.dist * (1 + e.deltaY * 0.001)));
      } else if (state.camMode === 'fly') {
        const step = -Math.sign(e.deltaY) * 0.4;
        const fwd = [
          Math.cos(state.fly.pitch) * Math.cos(state.fly.yaw),
          Math.sin(state.fly.pitch),
          Math.cos(state.fly.pitch) * Math.sin(state.fly.yaw),
        ];
        state.fly.pos[0] += fwd[0] * step;
        state.fly.pos[1] += fwd[1] * step;
        state.fly.pos[2] += fwd[2] * step;
      }
    },
    { passive: false }
  );

  canvasWrap.addEventListener('dblclick', () => setCamMode('cinematic'));

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === ' ') {
      e.preventDefault();
      state.paused = !state.paused;
      document.getElementById('btn-pause').textContent = state.paused ? 'Resume' : 'Pause';
      return;
    }
    if (['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
      state.keys.add(k);
      if (state.camMode !== 'fly' && ['w', 'a', 's', 'd'].includes(k)) {
        setCamMode('fly');
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    state.keys.delete(e.key.toLowerCase());
  });

  function updateFlyCamera(dt) {
    if (state.camMode !== 'fly' || state.keys.size === 0) return;
    const spd = (state.keys.has('shift') ? 4.8 : 2.3) * dt;
    const cy = Math.cos(state.fly.yaw);
    const sy = Math.sin(state.fly.yaw);
    const cp = Math.cos(state.fly.pitch);
    const sp = Math.sin(state.fly.pitch);
    const fwd = [cp * cy, sp, cp * sy];
    const right = [-sy, 0, cy];

    if (state.keys.has('w') || state.keys.has('arrowup')) {
      state.fly.pos[0] += fwd[0] * spd;
      state.fly.pos[1] += fwd[1] * spd;
      state.fly.pos[2] += fwd[2] * spd;
    }
    if (state.keys.has('s') || state.keys.has('arrowdown')) {
      state.fly.pos[0] -= fwd[0] * spd;
      state.fly.pos[1] -= fwd[1] * spd;
      state.fly.pos[2] -= fwd[2] * spd;
    }
    if (state.keys.has('d') || state.keys.has('arrowright')) {
      state.fly.pos[0] += right[0] * spd;
      state.fly.pos[2] += right[2] * spd;
    }
    if (state.keys.has('a') || state.keys.has('arrowleft')) {
      state.fly.pos[0] -= right[0] * spd;
      state.fly.pos[2] -= right[2] * spd;
    }
    if (state.keys.has('e')) state.fly.pos[1] += spd;
    if (state.keys.has('q')) state.fly.pos[1] -= spd;
  }

  // Render Loop
  function drawCurrentFrame() {
    if (!gl || !program) return;
    resizeCanvas();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.bindVertexArray(vao);

    gl.uniform2f(locs.uResolution, canvas.width, canvas.height);
    gl.uniform1f(locs.uTime, state.simTime);
    gl.uniform1f(locs.uCamAngleOffset, 0.0);

    if (state.camMode === 'cinematic') {
      gl.uniform1f(locs.uCamOverride, 0.0);
    } else if (state.camMode === 'orbit') {
      const cp = Math.cos(state.orbit.pitch);
      const roX = state.orbit.target[0] + Math.cos(state.orbit.yaw) * cp * state.orbit.dist;
      const roY = state.orbit.target[1] + Math.sin(state.orbit.pitch) * state.orbit.dist;
      const roZ = state.orbit.target[2] + Math.sin(state.orbit.yaw) * cp * state.orbit.dist;
      gl.uniform3f(locs.uCamPos, roX, roY, roZ);
      gl.uniform3f(locs.uCamTarget, state.orbit.target[0], state.orbit.target[1], state.orbit.target[2]);
      gl.uniform1f(locs.uCamRoll, 0.0);
      gl.uniform1f(locs.uCamOverride, 1.0);
    } else {
      const cp = Math.cos(state.fly.pitch);
      const tx = state.fly.pos[0] + cp * Math.cos(state.fly.yaw);
      const ty = state.fly.pos[1] + Math.sin(state.fly.pitch);
      const tz = state.fly.pos[2] + cp * Math.sin(state.fly.yaw);
      gl.uniform3f(locs.uCamPos, state.fly.pos[0], state.fly.pos[1], state.fly.pos[2]);
      gl.uniform3f(locs.uCamTarget, tx, ty, tz);
      gl.uniform1f(locs.uCamRoll, 0.0);
      gl.uniform1f(locs.uCamOverride, 1.0);
    }

    gl.uniform1f(locs.uMorphWarp, state.morph.warp);
    gl.uniform1f(locs.uMorphFold, state.morph.fold);
    gl.uniform1f(locs.uMorphSmooth, state.morph.smooth);
    gl.uniform1f(locs.uMorphScale, state.morph.scale);
    gl.uniform1f(locs.uPaletteShift, state.morph.paletteShift);
    gl.uniform1f(locs.uFogDensity, state.morph.fogDensity);
    gl.uniform1f(locs.uGlowBoost, state.morph.glowBoost);
    gl.uniform1f(locs.uTimeScale, state.morph.timeScale);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let lastTs = performance.now();
  let fpsFrameAcc = 0;
  let fpsTimeAcc = 0;
  const fpsReadout = document.getElementById('hud-fps');

  function loop(now) {
    const dt = Math.min(0.1, (now - lastTs) / 1000);
    lastTs = now;

    if (!lineageViewEl.classList.contains('active')) {
      if (!state.paused) state.simTime += dt;
      updateFlyCamera(dt);
      drawCurrentFrame();

      fpsFrameAcc++;
      fpsTimeAcc += dt;
      if (fpsTimeAcc >= 0.45) {
        const fps = fpsFrameAcc / fpsTimeAcc;
        state.fpsSmooth = state.fpsSmooth * 0.5 + fps * 0.5;
        if (fpsReadout) fpsReadout.textContent = `${Math.round(state.fpsSmooth)} FPS`;
        fpsFrameAcc = 0;
        fpsTimeAcc = 0;
      }
    }
    requestAnimationFrame(loop);
  }

  // Capture compact thumbnail from live canvas for session-evolved worlds
  function captureLiveThumb() {
    drawCurrentFrame();
    const tmp = document.createElement('canvas');
    tmp.width = 240;
    tmp.height = 135;
    const ctx = tmp.getContext('2d');
    ctx.drawImage(canvas, 0, 0, tmp.width, tmp.height);
    return tmp.toDataURL('image/jpeg', 0.82);
  }

  // Live Browser Genetic Operator: Mutate Live
  document.getElementById('btn-mutate-live').addEventListener('click', () => {
    if (!state.activeGenome) return;
    const opMode = document.getElementById('mutate-op-select').value;
    const rng = ENG.createRng((Date.now() ^ (state.liveCounter * 2654435761)) >>> 0);
    const id = `live-${String(state.liveCounter++).padStart(2, '0')}`;
    const gen = (state.activeGenome.generation || 0) + 1;

    let res;
    if (opMode === 'point_mutate') res = ENG.pointMutate(state.activeGenome, rng, id, gen);
    else if (opMode === 'fold_inject') res = ENG.injectDomainFold(state.activeGenome, rng, id, gen);
    else if (opMode === 'palette_mutate') res = ENG.mutatePalette(state.activeGenome, rng, id, gen);
    else if (opMode === 'complexity_prune') res = ENG.pruneComplexity(state.activeGenome, rng, id, gen);
    else res = ENG.mutateGenome(state.activeGenome, rng, id, gen);

    const entry = {
      id: res.genome.id,
      generation: res.genome.generation,
      name: res.genome.name,
      biome: res.genome.biome,
      visualFitness: null,
      fps: null,
      metrics: null,
      genome: res.genome,
      isLive: true,
      thumbDataUrl: null,
    };

    state.worlds.unshift(entry);
    loadWorld(entry, false);
    entry.thumbDataUrl = captureLiveThumb();
    renderFilmstrip();
    showToast(`Mutated (${res.genome.mutationOp}): ${res.summary}`);
  });

  // Native <dialog> fallback for Safari closedby="any" (Modern Web Guidance)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  // Breed Two Worlds Modal
  const breedDialog = document.getElementById('breed-dialog');
  const selParentA = document.getElementById('breed-parent-a');
  const selParentB = document.getElementById('breed-parent-b');

  function populateBreedSelectors() {
    const opts = state.worlds
      .map((w) => `<option value="${w.id}">[${w.id}] ${w.name} — ${w.biome}${w.visualFitness ? ` (${w.visualFitness.toFixed(3)})` : ' (Live)'}</option>`)
      .join('');
    selParentA.innerHTML = opts;
    selParentB.innerHTML = opts;
    if (state.activeWorld) selParentA.value = state.activeWorld.id;
    const alt = state.worlds.find((w) => w.id !== selParentA.value && w.biome !== (state.activeWorld && state.activeWorld.biome)) || state.worlds[1] || state.worlds[0];
    if (alt) selParentB.value = alt.id;
    updateBreedPreviews();
  }

  function updateBreedPreviews() {
    const a = state.worlds.find((w) => w.id === selParentA.value);
    const b = state.worlds.find((w) => w.id === selParentB.value);
    if (a) {
      document.getElementById('breed-preview-a').innerHTML =
        `<strong>${a.name}</strong><br><span style="color:var(--accent-cyan)">${a.biome}</span> · ${ENG.measureTree(a.genome.tree).nodes} AST nodes`;
    }
    if (b) {
      document.getElementById('breed-preview-b').innerHTML =
        `<strong>${b.name}</strong><br><span style="color:var(--accent-cyan)">${b.biome}</span> · ${ENG.measureTree(b.genome.tree).nodes} AST nodes`;
    }
  }

  selParentA.addEventListener('change', updateBreedPreviews);
  selParentB.addEventListener('change', updateBreedPreviews);

  document.getElementById('btn-open-breed').addEventListener('click', () => {
    populateBreedSelectors();
    breedDialog.showModal();
  });

  document.getElementById('btn-do-breed').addEventListener('click', () => {
    const pA = state.worlds.find((w) => w.id === selParentA.value);
    const pB = state.worlds.find((w) => w.id === selParentB.value);
    if (!pA || !pB) return;

    const rng = ENG.createRng((Date.now() ^ (state.liveCounter * 2246822519)) >>> 0);
    const id = `hyb-${String(state.liveCounter++).padStart(2, '0')}`;
    const gen = Math.max(pA.genome.generation || 0, pB.genome.generation || 0) + 1;
    const res = ENG.subtreeCrossover(pA.genome, pB.genome, rng, id, gen);

    const entry = {
      id: res.genome.id,
      generation: res.genome.generation,
      name: res.genome.name,
      biome: res.genome.biome,
      visualFitness: null,
      fps: null,
      metrics: null,
      genome: res.genome,
      isLive: true,
      thumbDataUrl: null,
    };

    breedDialog.close();
    state.worlds.unshift(entry);
    loadWorld(entry, false);
    entry.thumbDataUrl = captureLiveThumb();
    renderFilmstrip();
    showToast(`Bred hybrid ${entry.name}: ${res.summary}`);
  });

  // Export GLSL & Standalone HTML
  const exportDialog = document.getElementById('export-dialog');
  const exportCodeEl = document.getElementById('export-glsl-code');

  function getBakedGlsl() {
    return (
      `// Exported from Visual Darwinism Observatory\n` +
      `// Specimen: ${state.activeGenome.id} — ${state.activeGenome.name} (${state.activeGenome.biome})\n` +
      `// Live Morph Settings: warp=${state.morph.warp.toFixed(2)}, fold=${state.morph.fold.toFixed(2)}, smooth=${state.morph.smooth.toFixed(2)}, scale=${state.morph.scale.toFixed(2)}, paletteShift=${state.morph.paletteShift.toFixed(2)}, fog=${state.morph.fogDensity.toFixed(2)}, glow=${state.morph.glowBoost.toFixed(2)}\n\n` +
      state.activeGlsl
    );
  }

  function triggerDownload(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildStandaloneWorldHtml() {
    const g = state.activeGenome;
    const m = state.morph;
    const safeFrag = JSON.stringify(state.activeGlsl);
    const safeVert = JSON.stringify(ENG.VERTEX_SHADER_GLSL);
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<title>${g.name} (${g.id}) — Visual Darwinism</title>
<style>
  html,body{margin:0;height:100%;background:#05070a;color:#edf1f7;font-family:system-ui,sans-serif;overflow:hidden}
  canvas{display:block;width:100vw;height:100vh;cursor:grab}
  .badge{position:fixed;left:16px;bottom:14px;background:rgba(7,9,12,.72);padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.12);font-size:12px;pointer-events:none}
  .badge strong{color:#e5a94c}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="badge"><strong>${g.name}</strong> · ${g.biome} (${g.id}) · Drag to orbit · Scroll to zoom · Double-click for auto-camera</div>
<script>
const c=document.getElementById('c'),gl=c.getContext('webgl2',{antialias:false,powerPreference:'high-performance'});
const vsSrc=${safeVert}, fsSrc=${safeFrag};
function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o;}
const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vsSrc));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fsSrc));gl.linkProgram(p);
const vao=gl.createVertexArray();
const u=n=>gl.getUniformLocation(p,n);
let yaw=0.35,pitch=0.24,dist=${g.camera.radius},override=0,down=false,lx=0,ly=0;
c.onpointerdown=e=>{down=true;lx=e.clientX;ly=e.clientY;override=1;};
c.onpointermove=e=>{if(!down)return;yaw-=(e.clientX-lx)*0.007;pitch=Math.max(-1.3,Math.min(1.3,pitch+(e.clientY-ly)*0.006));lx=e.clientX;ly=e.clientY;};
window.onpointerup=()=>{down=false;};
c.onwheel=e=>{e.preventDefault();override=1;dist=Math.max(2,Math.min(14,dist*(1+e.deltaY*0.001)));};
c.ondblclick=()=>{override=0;};
function draw(t){
  const dpr=Math.min(devicePixelRatio||1,1.5),w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr);
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  gl.viewport(0,0,w,h);gl.useProgram(p);gl.bindVertexArray(vao);
  gl.uniform2f(u('uResolution'),w,h);gl.uniform1f(u('uTime'),t*0.001);
  gl.uniform1f(u('uCamOverride'),override);gl.uniform1f(u('uCamAngleOffset'),0);
  gl.uniform3f(u('uCamPos'),Math.cos(yaw)*Math.cos(pitch)*dist,Math.sin(pitch)*dist,Math.sin(yaw)*Math.cos(pitch)*dist);
  gl.uniform3f(u('uCamTarget'),0,0,0);gl.uniform1f(u('uCamRoll'),0);
  gl.uniform1f(u('uMorphWarp'),${m.warp});gl.uniform1f(u('uMorphFold'),${m.fold});
  gl.uniform1f(u('uMorphSmooth'),${m.smooth});gl.uniform1f(u('uMorphScale'),${m.scale});
  gl.uniform1f(u('uPaletteShift'),${m.paletteShift});gl.uniform1f(u('uFogDensity'),${m.fogDensity});
  gl.uniform1f(u('uGlowBoost'),${m.glowBoost});gl.uniform1f(u('uTimeScale'),${m.timeScale});
  gl.drawArrays(gl.TRIANGLES,0,3);requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
</script>
</body>
</html>`;
  }

  document.getElementById('btn-export-glsl').addEventListener('click', () => {
    exportCodeEl.textContent = getBakedGlsl();
    document.getElementById('export-dialog-title').textContent = `Compiled GLSL ES 3.00 — ${state.activeGenome.name} (${state.activeGenome.id})`;
    exportDialog.showModal();
  });

  document.getElementById('btn-copy-glsl').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(getBakedGlsl());
      showToast('Copied GLSL ES 3.00 shader to clipboard.');
    } catch {
      showToast('Clipboard blocked — use Download .glsl instead.');
    }
  });

  document.getElementById('btn-download-glsl').addEventListener('click', () => {
    const slug = state.activeGenome.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`${state.activeGenome.id}-${slug}.glsl`, getBakedGlsl(), 'text/plain;charset=utf-8');
    showToast(`Downloaded ${state.activeGenome.id}-${slug}.glsl`);
  });

  document.getElementById('btn-export-html').addEventListener('click', () => {
    const slug = state.activeGenome.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`${state.activeGenome.id}-${slug}.html`, buildStandaloneWorldHtml(), 'text/html;charset=utf-8');
    showToast(`Exported standalone 3D world HTML (${state.activeGenome.id}-${slug}.html)`);
  });

  // Tabs (Observatory vs Lineage & Evolution Lab)
  const tabObs = document.getElementById('tab-observatory');
  const tabLin = document.getElementById('tab-lineage');
  let lineageRendered = false;

  function switchTab(tab) {
    const isLineage = tab === 'lineage';
    tabObs.setAttribute('aria-selected', String(!isLineage));
    tabLin.setAttribute('aria-selected', String(isLineage));
    workspaceEl.classList.toggle('lineage-mode', isLineage);
    lineageViewEl.classList.toggle('active', isLineage);
    if (isLineage && !lineageRendered) {
      renderLineageDashboard();
      lineageRendered = true;
    }
    if (!isLineage) resizeCanvas();
  }

  tabObs.addEventListener('click', () => switchTab('observatory'));
  tabLin.addEventListener('click', () => switchTab('lineage'));

  // Mobile Inspector Toggle
  const mobileBtn = document.getElementById('btn-mobile-inspector');
  if (mobileBtn) {
    mobileBtn.addEventListener('click', () => {
      inspectorEl.classList.toggle('drawer-open');
    });
  }

  // Open any specimen by ID from Lineage DAG directly in the live WebGL2 Observatory!
  function openLineageSpecimen(nodeId) {
    const existing = state.worlds.find((w) => w.id === nodeId);
    if (existing) {
      switchTab('observatory');
      loadWorld(existing, false);
      showToast(`Loaded ${existing.name} (${existing.id}) into live WebGL2 stage.`);
      return;
    }
    const genome = DATA.allGenomes[nodeId];
    const nodeMeta = DATA.lineage.nodes.find((n) => n.id === nodeId);
    if (!genome) {
      showToast(`Genome ${nodeId} not bundled.`);
      return;
    }
    const entry = {
      id: genome.id,
      generation: genome.generation,
      name: genome.name,
      biome: genome.biome,
      visualFitness: nodeMeta ? nodeMeta.visualFitness : null,
      fps: nodeMeta ? nodeMeta.fps : null,
      metrics: null,
      genome,
      isLive: false,
      thumbDataUrl: null,
    };
    state.worlds.push(entry);
    switchTab('observatory');
    loadWorld(entry, false);
    entry.thumbDataUrl = captureLiveThumb();
    renderFilmstrip();
    showToast(`Loaded ancestor ${genome.name} (${genome.id}) live!`);
  }

  // Render Interactive Lineage DAG + Fitness Curves + Breakthroughs
  function renderLineageDashboard() {
    const lin = DATA.lineage;
    const gens = lin.generations;
    const totalEval = lin.nodes.length;
    const totalDisq = lin.nodes.filter((n) => n.disqualified).length;
    const peakFit = Math.max(...gens.map((g) => g.stats.bestVisualFitness));
    const meanGain = gens[gens.length - 1].stats.meanVisualFitness - gens[0].stats.meanVisualFitness;

    document.getElementById('kpi-strip').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Evaluated Worlds</div>
        <div class="kpi-value">${totalEval}</div>
        <div class="kpi-sub">${gens.length} generations × ${lin.meta.populationSize}/gen</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Peak Visual Fitness</div>
        <div class="kpi-value" style="color:var(--accent-amber)">${peakFit.toFixed(4)}</div>
        <div class="kpi-sub">Gen 07 Cryo Orrery VIII</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Mean Fitness Gain</div>
        <div class="kpi-value" style="color:var(--accent-emerald)">+${meanGain.toFixed(4)}</div>
        <div class="kpi-sub">${gens[0].stats.meanVisualFitness.toFixed(3)} → ${gens[gens.length - 1].stats.meanVisualFitness.toFixed(3)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Speciated Biomes</div>
        <div class="kpi-value" style="color:var(--accent-cyan)">${lin.meta.championBiomes.length}</div>
        <div class="kpi-sub">${DATA.champions.length} curated champion worlds</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Degenerates Pruned</div>
        <div class="kpi-value" style="color:var(--accent-coral)">${totalDisq}</div>
        <div class="kpi-sub">FPS &lt; 45, flicker, blank/solid</div>
      </div>
    `;

    renderFitnessCurvesSvg(gens);
    renderLineageDagSvg(lin);
    renderBreakthroughsList(lin.breakthroughs);
  }

  function renderFitnessCurvesSvg(gens) {
    const W = 640;
    const H = 260;
    const pad = { l: 48, r: 24, t: 22, b: 36 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const xOf = (i) => pad.l + (i / Math.max(1, gens.length - 1)) * pw;
    const yMin = 0.55;
    const yMax = 0.88;
    const yOf = (v) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    const pathOf = (arr) => arr.map((v, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
    const bestPts = gens.map((g) => g.stats.bestVisualFitness);
    const meanPts = gens.map((g) => g.stats.meanVisualFitness);
    const medPts = gens.map((g) => g.stats.medianVisualFitness);

    let gridLines = '';
    for (const tick of [0.6, 0.65, 0.7, 0.75, 0.8, 0.85]) {
      const y = yOf(tick);
      gridLines += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="rgba(255,255,255,0.07)" stroke-dasharray="3,4"/>`;
      gridLines += `<text x="${pad.l - 8}" y="${y + 4}" text-anchor="end" fill="#68758a" font-size="11" font-family="var(--font-mono)">${tick.toFixed(2)}</text>`;
    }

    let xLabels = '';
    gens.forEach((g, i) => {
      const x = xOf(i);
      xLabels += `<text x="${x}" y="${H - 12}" text-anchor="middle" fill="#9aa6b8" font-size="11" font-family="var(--font-mono)">G${String(g.generation).padStart(2, '0')}</text>`;
    });

    const dots = (arr, color) =>
      arr
        .map(
          (v, i) =>
            `<circle cx="${xOf(i).toFixed(1)}" cy="${yOf(v).toFixed(1)}" r="3.6" fill="${color}" stroke="#0e1116" stroke-width="1.5"/>`
        )
        .join('');

    document.getElementById('fitness-chart-svg').innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;height:auto;display:block">
        ${gridLines}
        ${xLabels}
        <path d="${pathOf(medPts)}" fill="none" stroke="#68758a" stroke-width="1.7" stroke-dasharray="4,3"/>
        <path d="${pathOf(meanPts)}" fill="none" stroke="#57c7d8" stroke-width="2.2"/>
        <path d="${pathOf(bestPts)}" fill="none" stroke="#e5a94c" stroke-width="2.6"/>
        ${dots(meanPts, '#57c7d8')}
        ${dots(bestPts, '#e5a94c')}
      </svg>
    `;
  }

  function renderLineageDagSvg(lin) {
    const numGens = lin.generations.length;
    const popSize = lin.meta.populationSize;
    const W = 1220;
    const H = 560;
    const padX = 64;
    const padY = 44;
    const colGap = (W - padX * 2) / Math.max(1, numGens - 1);
    const rowGap = (H - padY * 2) / Math.max(1, popSize - 1);

    const posById = new Map();
    const nodeById = new Map();
    const parentsMap = new Map();
    const childrenMap = new Map();

    for (let g = 0; g < numGens; g++) {
      const genNodes = lin.nodes
        .filter((n) => n.generation === g)
        .sort((a, b) => {
          if (a.disqualified !== b.disqualified) return a.disqualified ? 1 : -1;
          return b.visualFitness - a.visualFitness;
        });
      genNodes.forEach((n, idx) => {
        posById.set(n.id, { x: padX + g * colGap, y: padY + idx * rowGap });
        nodeById.set(n.id, n);
        parentsMap.set(n.id, n.parents || []);
        for (const p of n.parents || []) {
          if (!childrenMap.has(p)) childrenMap.set(p, []);
          childrenMap.get(p).push(n.id);
        }
      });
    }

    const championIds = new Set(DATA.champions.map((c) => c.id));

    // Legend
    const usedBiomes = [...new Set(lin.nodes.filter((n) => !n.disqualified).map((n) => n.biome))].slice(0, 10);
    document.getElementById('dag-legend').innerHTML = usedBiomes
      .map(
        (b) =>
          `<span class="legend-item"><span class="legend-swatch" style="background:${BIOME_COLORS[b] || '#9aa6b8'}"></span>${b}</span>`
      )
      .join('') + `<span class="legend-item"><span class="legend-swatch" style="background:transparent;border:2px solid #e47163"></span>Pruned Degenerate</span>`;

    let colHeaders = '';
    for (let g = 0; g < numGens; g++) {
      const x = padX + g * colGap;
      colHeaders += `<line x1="${x}" y1="26" x2="${x}" y2="${H - 20}" stroke="rgba(255,255,255,0.04)"/>`;
      colHeaders += `<text x="${x}" y="18" text-anchor="middle" fill="#9aa6b8" font-size="11.5" font-family="var(--font-mono)">GEN ${String(g).padStart(2, '0')}</text>`;
    }

    let edgeSvg = '';
    for (const e of lin.edges) {
      const p1 = posById.get(e.from);
      const p2 = posById.get(e.to);
      if (!p1 || !p2) continue;
      const mx = (p1.x + p2.x) * 0.5;
      const col = OP_COLORS[e.op] || 'rgba(154,166,184,0.25)';
      const w = e.op === 'elite_carry' ? 1.1 : 1.5;
      edgeSvg += `<path class="dag-edge" data-from="${e.from}" data-to="${e.to}" d="M${p1.x},${p1.y} C${mx},${p1.y} ${mx},${p2.y} ${p2.x},${p2.y}" fill="none" stroke="${col}" stroke-width="${w}" opacity="0.48"/>`;
    }

    let nodeSvg = '';
    for (const [id, n] of nodeById.entries()) {
      const { x, y } = posById.get(id);
      const isChamp = championIds.has(id);
      if (n.disqualified) {
        nodeSvg += `<g class="dag-node" data-id="${id}" transform="translate(${x},${y})" style="cursor:default">
          <circle r="4.5" fill="#07090c" stroke="#e47163" stroke-width="1.4" opacity="0.72"/>
          <line x1="-2.5" y1="-2.5" x2="2.5" y2="2.5" stroke="#e47163" stroke-width="1.1"/>
        </g>`;
      } else {
        const r = 4.2 + Math.max(0, (n.visualFitness - 0.45) * 11.5);
        const fill = BIOME_COLORS[n.biome] || '#9aa6b8';
        nodeSvg += `<g class="dag-node" data-id="${id}" transform="translate(${x},${y})" style="cursor:pointer">
          ${isChamp ? `<circle r="${(r + 3.2).toFixed(1)}" fill="none" stroke="#e5a94c" stroke-width="1.4" opacity="0.9"/>` : ''}
          <circle r="${r.toFixed(1)}" fill="${fill}" stroke="#07090c" stroke-width="1.4"/>
        </g>`;
      }
    }

    const dagContainer = document.getElementById('lineage-dag-svg');
    dagContainer.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block">${colHeaders}<g>${edgeSvg}</g><g>${nodeSvg}</g></svg>`;

    const collectLineageSet = (startId) => {
      const set = new Set([startId]);
      const up = [startId];
      while (up.length) {
        const cur = up.pop();
        for (const p of parentsMap.get(cur) || []) {
          if (!set.has(p)) {
            set.add(p);
            up.push(p);
          }
        }
      }
      const down = [startId];
      while (down.length) {
        const cur = down.pop();
        for (const c of childrenMap.get(cur) || []) {
          if (!set.has(c)) {
            set.add(c);
            down.push(c);
          }
        }
      }
      return set;
    };

    const allEdges = dagContainer.querySelectorAll('.dag-edge');
    const allNodes = dagContainer.querySelectorAll('.dag-node');

    allNodes.forEach((el) => {
      const id = el.getAttribute('data-id');
      const n = nodeById.get(id);

      el.addEventListener('mouseenter', (ev) => {
        const family = collectLineageSet(id);
        allEdges.forEach((ed) => {
          const active = family.has(ed.getAttribute('data-from')) && family.has(ed.getAttribute('data-to'));
          ed.setAttribute('opacity', active ? '0.96' : '0.07');
          ed.setAttribute('stroke-width', active ? '2.4' : '1.0');
        });
        allNodes.forEach((nd) => {
          nd.setAttribute('opacity', family.has(nd.getAttribute('data-id')) ? '1' : '0.2');
        });

        tooltipEl.innerHTML = `
          <div style="font-weight:650;color:#edf1f7">${n.name} <span style="color:var(--accent-amber);font-family:var(--font-mono)">${n.id}</span></div>
          <div style="color:var(--accent-cyan);font-size:11.5px;margin-bottom:4px">${n.biome}</div>
          ${
            n.disqualified
              ? `<div style="color:var(--accent-coral);font-family:var(--font-mono);font-size:11px">PRUNED: ${n.disqualifyReason}</div>`
              : `<div style="font-family:var(--font-mono);font-size:11px">Fitness: <strong>${n.visualFitness.toFixed(4)}</strong> · ${n.fps} FPS</div>
                 <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-secondary)">${n.mutationOp}: ${n.mutationSummary}</div>
                 <div style="font-size:11px;color:var(--accent-amber);margin-top:4px">Click to render live in WebGL2 →</div>`
          }`;
        tooltipEl.style.display = 'block';
        tooltipEl.style.left = `${Math.min(window.innerWidth - 295, ev.clientX + 14)}px`;
        tooltipEl.style.top = `${Math.min(window.innerHeight - 130, ev.clientY + 14)}px`;
      });

      el.addEventListener('mousemove', (ev) => {
        tooltipEl.style.left = `${Math.min(window.innerWidth - 295, ev.clientX + 14)}px`;
        tooltipEl.style.top = `${Math.min(window.innerHeight - 130, ev.clientY + 14)}px`;
      });

      el.addEventListener('mouseleave', () => {
        allEdges.forEach((ed) => {
          ed.setAttribute('opacity', '0.48');
          ed.setAttribute('stroke-width', '1.4');
        });
        allNodes.forEach((nd) => nd.setAttribute('opacity', '1'));
        tooltipEl.style.display = 'none';
      });

      if (!n.disqualified) {
        el.addEventListener('click', () => {
          tooltipEl.style.display = 'none';
          openLineageSpecimen(id);
        });
      }
    });
  }

  function renderBreakthroughsList(breakthroughs) {
    const sorted = [...breakthroughs].sort((a, b) => b.delta - a.delta).slice(0, 12);
    const listEl = document.getElementById('breakthrough-list');
    listEl.innerHTML = sorted
      .map(
        (j) => `
        <button type="button" class="jump-row" data-id="${j.childId}">
          <div style="min-width:0">
            <div class="jump-title">${j.childName} <span style="color:var(--accent-cyan);font-weight:500;font-size:11.5px">(${j.biome})</span></div>
            <div class="jump-detail">Gen ${String(j.generation).padStart(2, '0')} · ${j.mutationOp} · ${j.parents.join(' × ')} → ${j.childId} · ${j.mutationSummary}</div>
          </div>
          <span class="jump-delta">+${j.delta.toFixed(4)}</span>
        </button>`
      )
      .join('');
    listEl.querySelectorAll('.jump-row').forEach((btn) => {
      btn.addEventListener('click', () => openLineageSpecimen(btn.getAttribute('data-id')));
    });
  }

  // Boot Observatory
  window.addEventListener('resize', resizeCanvas);
  if (state.worlds.length > 0) {
    loadWorld(state.worlds[0], true);
  }
  requestAnimationFrame(loop);
})();
