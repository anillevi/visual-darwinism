/**
 * Visual Darwinism — Multi-Objective PNG Visual Fitness Evaluator
 *
 * Evaluates captured RGBA PNG frames from headless Chrome renders across:
 *   1. Multi-scale spatial entropy (1x, 2x, 4x pyramid + tile variance)
 *   2. Edge structure vs. high-frequency noise ratio (Sobel multi-scale coherence + Laplacian spike penalty)
 *   3. Depth / luminance contrast, dynamic range & compositional framing
 *   4. Color harmony, split-complementary energy & saturation balance
 *   5. Symmetry-breaking compositional balance (structured asymmetry)
 *   6. Temporal coherence & multi-angle 3D richness
 *
 * Also outputs a 24-dim perceptual feature descriptor for novelty search speciation.
 */

import { PNG } from 'pngjs';

function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function round4(v) {
  return Math.round((Number.isFinite(v) ? v : 0) * 10000) / 10000;
}

function bell(x, center, sigma) {
  const z = (x - center) / sigma;
  return Math.exp(-0.5 * z * z);
}

function band(x, lo, hi, softness = 0.12) {
  if (x >= lo && x <= hi) return 1.0;
  const dist = x < lo ? lo - x : x - hi;
  return Math.exp(-0.5 * (dist / softness) ** 2);
}

function decodePng(buffer) {
  const png = PNG.sync.read(buffer);
  const { width, height, data } = png;
  const n = width * height;
  const luma = new Float32Array(n);
  const rArr = new Float32Array(n);
  const gArr = new Float32Array(n);
  const bArr = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const r = data[p] / 255;
    const g = data[p + 1] / 255;
    const b = data[p + 2] / 255;
    rArr[i] = r;
    gArr[i] = g;
    bArr[i] = b;
    luma[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return { width, height, n, data, luma, rArr, gArr, bArr };
}

function downsample2x(arr, w, h) {
  const nw = Math.floor(w / 2);
  const nh = Math.floor(h / 2);
  const out = new Float32Array(nw * nh);
  for (let y = 0; y < nh; y++) {
    const sy = y * 2;
    for (let x = 0; x < nw; x++) {
      const sx = x * 2;
      out[y * nw + x] =
        0.25 * (arr[sy * w + sx] + arr[sy * w + sx + 1] + arr[(sy + 1) * w + sx] + arr[(sy + 1) * w + sx + 1]);
    }
  }
  return { data: out, width: nw, height: nh };
}

function shannonEntropy(arr, bins = 32) {
  const hist = new Uint32Array(bins);
  const n = arr.length;
  for (let i = 0; i < n; i++) {
    const b = Math.min(bins - 1, Math.max(0, Math.floor(arr[i] * bins)));
    hist[b]++;
  }
  let H = 0;
  for (let i = 0; i < bins; i++) {
    if (hist[i] > 0) {
      const p = hist[i] / n;
      H -= p * Math.log2(p);
    }
  }
  return H / Math.log2(bins);
}

function edgeAndNoiseStats(luma, w, h) {
  let sumMag = 0;
  let strongCount = 0;
  let lapSpikes = 0;
  let activeTiles = 0;
  let total = 0;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const c = luma[idx];
      const tl = luma[idx - w - 1];
      const tc = luma[idx - w];
      const tr = luma[idx - w + 1];
      const ml = luma[idx - 1];
      const mr = luma[idx + 1];
      const bl = luma[idx + w - 1];
      const bc = luma[idx + w];
      const br = luma[idx + w + 1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.hypot(gx, gy) * 0.25;
      sumMag += mag;
      if (mag > 0.08) strongCount++;

      // High-frequency pixel-checkerboard/slicing detector (Laplacian vs local gradient)
      const lap = Math.abs(4 * c - tc - bc - ml - mr);
      if (lap > 0.22 && lap > mag * 1.45) lapSpikes++;
      total++;
    }
  }

  // Count 8x6 grid cells that contain meaningful structural gradients (framing coverage)
  const cw = Math.floor(w / 8);
  const ch = Math.floor(h / 6);
  for (let gy = 0; gy < 6; gy++) {
    for (let gx = 0; gx < 8; gx++) {
      let cellMin = 1;
      let cellMax = 0;
      for (let y = gy * ch; y < (gy + 1) * ch; y += 2) {
        for (let x = gx * cw; x < (gx + 1) * cw; x += 2) {
          const v = luma[y * w + x];
          if (v < cellMin) cellMin = v;
          if (v > cellMax) cellMax = v;
        }
      }
      if (cellMax - cellMin > 0.09) activeTiles++;
    }
  }

  return {
    meanMag: sumMag / Math.max(1, total),
    strongFrac: strongCount / Math.max(1, total),
    noiseSpikeFrac: lapSpikes / Math.max(1, total),
    framingCoverage: activeTiles / 48,
  };
}

function rgbToHsv(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const s = max > 1e-4 ? d / max : 0;
  let h = 0;
  if (d > 1e-4) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h, s, max];
}

function analyzeSingleFrame(img) {
  const { width, height, n, luma, rArr, gArr, bArr } = img;

  let sum = 0;
  let nearBlack = 0;
  let nearWhite = 0;
  const quantizedColors = new Set();

  for (let i = 0; i < n; i++) {
    const l = luma[i];
    sum += l;
    if (l < 0.025) nearBlack++;
    if (l > 0.975) nearWhite++;
    if ((i & 3) === 0) {
      const key =
        (Math.floor(rArr[i] * 15) << 8) |
        (Math.floor(gArr[i] * 15) << 4) |
        Math.floor(bArr[i] * 15);
      quantizedColors.add(key);
    }
  }
  const meanLuma = sum / n;
  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const d = luma[i] - meanLuma;
    varSum += d * d;
  }
  const lumaStd = Math.sqrt(varSum / n);
  const blackFrac = nearBlack / n;
  const whiteFrac = nearWhite / n;
  const uniqueColors = quantizedColors.size;

  const isBlankOrSolid =
    lumaStd < 0.055 || uniqueColors < 18 || blackFrac > 0.90 || whiteFrac > 0.90;

  // 1. Multi-scale spatial entropy (1x, 2x, 4x) + macro spatial richness
  const d2 = downsample2x(luma, width, height);
  const d4 = downsample2x(d2.data, d2.width, d2.height);
  const e1 = shannonEntropy(luma, 32);
  const e2 = shannonEntropy(d2.data, 24);
  const e4 = shannonEntropy(d4.data, 16);

  const tileMeans = [];
  const tw = Math.floor(width / 6);
  const th = Math.floor(height / 4);
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 6; tx++) {
      let ts = 0;
      let tc = 0;
      for (let y = ty * th; y < (ty + 1) * th; y++) {
        for (let x = tx * tw; x < (tx + 1) * tw; x++) {
          ts += luma[y * width + x];
          tc++;
        }
      }
      tileMeans.push(ts / Math.max(1, tc));
    }
  }
  const tileAvg = tileMeans.reduce((a, b) => a + b, 0) / tileMeans.length;
  const tileStd = Math.sqrt(tileMeans.reduce((s, v) => s + (v - tileAvg) ** 2, 0) / tileMeans.length);

  // Tighter bell curves so evolution has real gradient to climb
  const spatialEntropy = clamp(
    0.28 * bell(e1, 0.86, 0.14) +
      0.26 * bell(e2, 0.84, 0.15) +
      0.22 * bell(e4, 0.80, 0.16) +
      0.24 * bell(tileStd, 0.22, 0.085)
  );

  // 2. Edge structure vs. high-frequency noise ratio
  const s1 = edgeAndNoiseStats(luma, width, height);
  const s2 = edgeAndNoiseStats(d2.data, d2.width, d2.height);
  const isEmptyScene = s1.strongFrac < 0.025 || s1.framingCoverage < 0.16;
  const coherenceRatio = s2.meanMag / Math.max(1e-4, s1.meanMag);

  // Structural articulation: simple smooth spheres/boxes have strongFrac ~0.02-0.05;
  // genuinely structured alien worlds (gyroids, fractals, ribbed cathedrals) sit in 0.10-0.42.
  const articulationRamp = clamp((s1.strongFrac - 0.045) / 0.095, 0.0, 1.0);
  const edgeDensityScore = articulationRamp * band(s1.strongFrac, 0.11, 0.42, 0.14);

  // Real multi-scale architecture preserves gradient energy on 2x downsample (coherenceRatio ~0.68..1.25);
  // static/aliasing noise collapses on 2x blur.
  const coherenceScore = band(coherenceRatio, 0.66, 1.25, 0.24);
  const excessNoise = Math.max(0, s1.noiseSpikeFrac - 0.15);
  const cleanSignalScore = clamp(1.0 - excessNoise * 4.5, 0.15, 1.0);
  const framingScore = band(s1.framingCoverage, 0.42, 0.88, 0.2);

  // Multiplicative gating ensures smooth blobs (low articulation) cannot reward-hack high scores
  const edgeStructureRatio = clamp(
    (0.46 * edgeDensityScore + 0.30 * coherenceScore + 0.24 * framingScore) *
      (0.18 + 0.82 * articulationRamp) *
      (0.35 + 0.65 * cleanSignalScore)
  );

  // 3. Depth & luminance contrast
  const sortedLuma = Float32Array.from(luma).sort();
  const p05 = sortedLuma[Math.floor(n * 0.05)];
  const p50 = sortedLuma[Math.floor(n * 0.5)];
  const p95 = sortedLuma[Math.floor(n * 0.95)];
  const dynRange = p95 - p05;

  let centerSum = 0;
  let centerCnt = 0;
  let edgeSum = 0;
  let edgeCnt = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inCenter = x > width * 0.22 && x < width * 0.78 && y > height * 0.18 && y < height * 0.82;
      if (inCenter) {
        centerSum += luma[y * width + x];
        centerCnt++;
      } else {
        edgeSum += luma[y * width + x];
        edgeCnt++;
      }
    }
  }
  const centerContrast = Math.abs(centerSum / centerCnt - edgeSum / edgeCnt);
  const rangeScore = bell(dynRange, 0.82, 0.18);
  const stdScore = bell(lumaStd, 0.25, 0.08);
  const shadowAnchor = bell(p05, 0.08, 0.09); // rewards deep rich atmospheric shadows
  const exposureScore = bell(p50, 0.36, 0.16);
  const focusScore = clamp(centerContrast * 3.8, 0, 1);
  const depthContrast = clamp(
    0.30 * rangeScore + 0.25 * stdScore + 0.20 * shadowAnchor + 0.13 * exposureScore + 0.12 * focusScore
  );

  // 4. Color harmony & saturation balance
  const hueBins = new Float32Array(12);
  let satSum = 0;
  let vividCount = 0;
  let clippedSat = 0;
  for (let i = 0; i < n; i += 2) {
    const [h, s, v] = rgbToHsv(rArr[i], gArr[i], bArr[i]);
    satSum += s;
    if (s > 0.22 && v > 0.12) {
      const hb = Math.min(11, Math.floor(h * 12));
      hueBins[hb] += s * v;
      vividCount++;
    }
    if (s > 0.94) clippedSat++;
  }
  const sampleCount = Math.ceil(n / 2);
  const meanSat = satSum / sampleCount;
  const vividFrac = vividCount / sampleCount;
  const clippedFrac = clippedSat / sampleCount;

  const hueTotal = hueBins.reduce((a, b) => a + b, 0) || 1;
  const hueNorm = Array.from(hueBins, (v) => v / hueTotal);
  let hueH = 0;
  for (const p of hueNorm) {
    if (p > 1e-6) hueH -= p * Math.log2(p);
  }
  const hueEntropy = hueH / Math.log2(12);

  let harmonyPair = 0;
  for (let i = 0; i < 12; i++) {
    const opp = hueNorm[(i + 6) % 12] + 0.75 * (hueNorm[(i + 5) % 12] + hueNorm[(i + 7) % 12]);
    harmonyPair = Math.max(harmonyPair, Math.sqrt(hueNorm[i] * opp));
  }

  const satScore = bell(meanSat, 0.46, 0.16);
  const hueScore = bell(hueEntropy, 0.48, 0.18);
  const vividScore = bell(vividFrac, 0.62, 0.22);
  const harmonyBonus = clamp(harmonyPair * 2.5, 0, 1);
  const clipPenalty = clamp(1.0 - Math.max(0, clippedFrac - 0.14) * 2.8, 0.25, 1.0);
  const colorHarmony = clamp(
    (0.30 * satScore + 0.28 * hueScore + 0.20 * vividScore + 0.22 * harmonyBonus) * clipPenalty
  );

  // 5. Symmetry-breaking (structured asymmetry: recognizable order + dramatic asymmetry)
  let lrDiff = 0;
  let symCnt = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < Math.floor(width / 2); x += 2) {
      lrDiff += Math.abs(luma[y * width + x] - luma[y * width + (width - 1 - x)]);
      symCnt++;
    }
  }
  const lrSym = 1.0 - clamp((lrDiff / Math.max(1, symCnt)) * 2.2, 0, 1);

  let tbDiff = 0;
  let tbCnt = 0;
  for (let y = 0; y < Math.floor(height / 2); y += 2) {
    for (let x = 0; x < width; x += 2) {
      tbDiff += Math.abs(luma[y * width + x] - luma[(height - 1 - y) * width + x]);
      tbCnt++;
    }
  }
  const tbSym = 1.0 - clamp((tbDiff / Math.max(1, tbCnt)) * 2.2, 0, 1);
  // Ideal: semi-symmetric order (0.62) broken by dynamic lighting/camera/twist — penalize rigid 0.92+ mirror blobs!
  const symmetryBreaking = clamp(0.62 * bell(lrSym, 0.62, 0.16) + 0.38 * bell(tbSym, 0.56, 0.18));

  // Coarse 4x3 luminance descriptor (12 dims) + 6-bin coarse hue descriptor
  const grid12 = [];
  const gw = Math.floor(width / 4);
  const gh = Math.floor(height / 3);
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      let gs = 0;
      let gc = 0;
      for (let y = gy * gh; y < (gy + 1) * gh; y += 2) {
        for (let x = gx * gw; x < (gx + 1) * gw; x += 2) {
          gs += luma[y * width + x];
          gc++;
        }
      }
      grid12.push(round4(gs / Math.max(1, gc)));
    }
  }
  const hue6 = [];
  for (let i = 0; i < 6; i++) {
    hue6.push(round4(hueNorm[i * 2] + hueNorm[i * 2 + 1]));
  }

  return {
    isBlankOrSolid: isBlankOrSolid || isEmptyScene,
    isEmptyScene,
    meanLuma: round4(meanLuma),
    lumaStd: round4(lumaStd),
    uniqueColors,
    spatialEntropy: round4(spatialEntropy),
    edgeStructureRatio: round4(edgeStructureRatio),
    depthContrast: round4(depthContrast),
    colorHarmony: round4(colorHarmony),
    symmetryBreaking: round4(symmetryBreaking),
    edgeDensity: round4(s1.strongFrac),
    coherenceRatio: round4(coherenceRatio),
    noiseSpikeFrac: round4(s1.noiseSpikeFrac),
    framingCoverage: round4(s1.framingCoverage),
    lrSym: round4(lrSym),
    grid12,
    hue6,
  };
}

function frameDiff(imgA, imgB) {
  const n = Math.min(imgA.n, imgB.n);
  let sumAbs = 0;
  let hardFlip = 0;
  for (let i = 0; i < n; i += 2) {
    const dr = Math.abs(imgA.rArr[i] - imgB.rArr[i]);
    const dg = Math.abs(imgA.gArr[i] - imgB.gArr[i]);
    const db = Math.abs(imgA.bArr[i] - imgB.bArr[i]);
    const d = (dr + dg + db) / 3;
    sumAbs += d;
    if (d > 0.35) hardFlip++;
  }
  const cnt = Math.ceil(n / 2);
  return {
    meanDiff: sumAbs / cnt,
    hardFlipFrac: hardFlip / cnt,
  };
}

export function evaluateCapturedFrames(pngBuffers, fps, minFps = 45) {
  if (!Array.isArray(pngBuffers) || pngBuffers.length < 4) {
    return {
      disqualified: true,
      disqualifyReason: 'missing_frames',
      visualFitness: 0,
      metrics: null,
      descriptor: new Array(24).fill(0),
    };
  }

  if (!Number.isFinite(fps) || fps < minFps) {
    return {
      disqualified: true,
      disqualifyReason: `low_fps (${fps} < ${minFps})`,
      visualFitness: 0,
      metrics: null,
      descriptor: new Array(24).fill(0),
    };
  }

  const imgs = pngBuffers.map(decodePng);
  const perFrame = imgs.map(analyzeSingleFrame);

  const blankCount = perFrame.filter((f) => f.isBlankOrSolid).length;
  if (perFrame[0].isBlankOrSolid || blankCount >= 2) {
    return {
      disqualified: true,
      disqualifyReason: `blank_or_solid (lumaStd=${perFrame[0].lumaStd}, colors=${perFrame[0].uniqueColors})`,
      visualFitness: 0,
      metrics: {
        spatialEntropy: perFrame[0].spatialEntropy,
        edgeStructureRatio: perFrame[0].edgeStructureRatio,
        depthContrast: perFrame[0].depthContrast,
        colorHarmony: perFrame[0].colorHarmony,
        symmetryBreaking: perFrame[0].symmetryBreaking,
        temporalCoherence: 0,
        fps,
      },
      descriptor: new Array(24).fill(0),
    };
  }

  const shortDelta = frameDiff(imgs[0], imgs[1]);
  if (shortDelta.meanDiff > 0.24 || shortDelta.hardFlipFrac > 0.22) {
    return {
      disqualified: true,
      disqualifyReason: `chaotic_flicker (delta=${round4(shortDelta.meanDiff)}, flip=${round4(shortDelta.hardFlipFrac)})`,
      visualFitness: 0,
      metrics: {
        spatialEntropy: perFrame[0].spatialEntropy,
        edgeStructureRatio: perFrame[0].edgeStructureRatio,
        depthContrast: perFrame[0].depthContrast,
        colorHarmony: perFrame[0].colorHarmony,
        symmetryBreaking: perFrame[0].symmetryBreaking,
        temporalCoherence: 0,
        fps,
      },
      descriptor: new Array(24).fill(0),
    };
  }

  const viewDelta1 = frameDiff(imgs[0], imgs[2]).meanDiff;
  const viewDelta2 = frameDiff(imgs[0], imgs[3]).meanDiff;
  const viewDelta3 = frameDiff(imgs[2], imgs[3]).meanDiff;
  const multiAngleDelta = (viewDelta1 + viewDelta2 + viewDelta3) / 3;

  const smoothMotionScore = bell(shortDelta.meanDiff, 0.055, 0.045);
  const lowFlickerScore = clamp(1.0 - shortDelta.hardFlipFrac * 5.0, 0, 1);
  const parallaxScore = bell(multiAngleDelta, 0.19, 0.095);
  const temporalCoherence = clamp(
    0.38 * smoothMotionScore + 0.27 * lowFlickerScore + 0.35 * parallaxScore
  );

  const views = [perFrame[0], perFrame[2], perFrame[3]];
  const avg = (key) => views.reduce((s, f) => s + f[key], 0) / views.length;

  const spatialEntropy = avg('spatialEntropy');
  const edgeStructureRatio = avg('edgeStructureRatio');
  const depthContrast = avg('depthContrast');
  const colorHarmony = avg('colorHarmony');
  const symmetryBreaking = avg('symmetryBreaking');

  // Weighted multi-objective score with geometric-mean balance term so worlds must excel across objectives
  const arithmetic =
    0.19 * spatialEntropy +
    0.25 * edgeStructureRatio +
    0.18 * depthContrast +
    0.15 * colorHarmony +
    0.11 * symmetryBreaking +
    0.12 * temporalCoherence;
  const geo = Math.pow(
    Math.max(0.05, spatialEntropy) *
      Math.max(0.05, edgeStructureRatio) *
      Math.max(0.05, depthContrast) *
      Math.max(0.05, colorHarmony) *
      Math.max(0.05, symmetryBreaking) *
      Math.max(0.05, temporalCoherence),
    1 / 6
  );

  const fpsBonus = band(fps, 60, 300, 18) * 0.025;
  const visualFitness = round4(clamp(0.72 * arithmetic + 0.28 * geo + fpsBonus, 0, 1));

  const descriptor = [
    ...perFrame[0].grid12,
    ...perFrame[0].hue6,
    round4(perFrame[0].edgeDensity),
    round4(clamp(perFrame[0].coherenceRatio / 1.5, 0, 1)),
    round4(spatialEntropy),
    round4(depthContrast),
    round4(perFrame[0].lrSym),
    round4(clamp(multiAngleDelta * 2.5, 0, 1)),
  ];

  return {
    disqualified: false,
    disqualifyReason: null,
    visualFitness,
    metrics: {
      spatialEntropy: round4(spatialEntropy),
      edgeStructureRatio: round4(edgeStructureRatio),
      depthContrast: round4(depthContrast),
      colorHarmony: round4(colorHarmony),
      symmetryBreaking: round4(symmetryBreaking),
      temporalCoherence: round4(temporalCoherence),
      shortDelta: round4(shortDelta.meanDiff),
      multiAngleDelta: round4(multiAngleDelta),
      edgeDensity: round4(avg('edgeDensity')),
      framingCoverage: round4(avg('framingCoverage')),
      noiseSpikeFrac: round4(avg('noiseSpikeFrac')),
      fps,
    },
    descriptor,
  };
}

export function descriptorDistance(a, b) {
  if (!a || !b || a.length !== b.length) return 1.0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum / a.length);
}
