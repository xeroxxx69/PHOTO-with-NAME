/**
 * PHOTO-with-NAME — Image Analysis & Feature Sampling Module
 * Reads uploaded image pixel data locally via an offscreen canvas,
 * preserves aspect ratio, computes luminance, local contrast, Sobel edges,
 * feathered background mask, face/eye geometry, and subpixel hair flyaways.
 */
(function (global) {
  "use strict";

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a || 1), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const hash = (a, b, c = 0) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };

  const measureCanvas = document.createElement("canvas");
  const measureCtx = measureCanvas.getContext("2d");

  function measureFontMetrics(fontFamily, fontSize) {
    measureCtx.font = `600 ${fontSize}px ${fontFamily}`;
    const sample = "TEXTHMW";
    const width = measureCtx.measureText(sample).width || fontSize * 0.6 * sample.length;
    return {
      charRatio: clamp(width / (sample.length * fontSize), 0.45, 0.85)
    };
  }

  /**
   * Estimates left & right eye centers using horizontal iris contrast
   * (dark pupil flanked horizontally by lighter sclera/skin) in the upper-mid band.
   */
  function estimateFaceAndEyes(lumGrid, cols, rows) {
    const yStart = Math.floor(rows * 0.22);
    const yEnd = Math.floor(rows * 0.5);
    const xLeftMin = Math.floor(cols * 0.26);
    const xLeftMax = Math.floor(cols * 0.47);
    const xRightMin = Math.floor(cols * 0.53);
    const xRightMax = Math.floor(cols * 0.74);

    const scoreEyeCandidate = (c, r) => {
      const idx = r * cols + c;
      const lum = lumGrid[idx];
      if (lum < 0) return -Infinity;
      const dx = Math.max(2, Math.round(cols * 0.036));
      const dy = Math.max(2, Math.round(rows * 0.026));
      const getL = (x, y) => {
        const cx = clamp(x, 0, cols - 1);
        const cy = clamp(y, 0, rows - 1);
        const v = lumGrid[cy * cols + cx];
        return v < 0 ? lum : v;
      };
      const l = getL(c - dx, r);
      const rgt = getL(c + dx, r);
      const up = getL(c, r - dy);
      const dn = getL(c, r + dy);
      const horizContrast = (l + rgt) * 0.5 - lum;
      const vertContrast = (up + dn) * 0.5 - lum;
      const centerBias = 1 - Math.abs(r / rows - 0.36) * 2.1;
      return horizContrast * 1.4 + vertContrast * 0.7 + (1 - lum) * 0.35 + centerBias * 0.25;
    };

    let bestLeft = { x: 0.41, y: 0.36, score: -Infinity };
    let bestRight = { x: 0.59, y: 0.36, score: -Infinity };

    for (let r = yStart; r <= yEnd; r++) {
      for (let c = xLeftMin; c <= xLeftMax; c++) {
        const s = scoreEyeCandidate(c, r);
        if (s > bestLeft.score) bestLeft = { x: c / cols, y: r / rows, score: s };
      }
      for (let c = xRightMin; c <= xRightMax; c++) {
        const s = scoreEyeCandidate(c, r);
        if (s > bestRight.score) bestRight = { x: c / cols, y: r / rows, score: s };
      }
    }

    const eyeY = (bestLeft.y + bestRight.y) * 0.5;
    const eyeSpan = clamp(Math.abs(bestRight.x - bestLeft.x), 0.12, 0.34);
    const ew = clamp(eyeSpan * 0.46, 0.06, 0.12);
    const eh = clamp(ew * 0.56, 0.035, 0.072);

    return {
      eyes: [
        { x: bestLeft.x, y: eyeY, w: ew, h: eh },
        { x: bestRight.x, y: eyeY, w: ew, h: eh }
      ],
      face: {
        x: (bestLeft.x + bestRight.x) * 0.5,
        y: clamp(eyeY + eyeSpan * 0.35, 0.32, 0.62),
        w: clamp(eyeSpan * 1.08, 0.15, 0.34),
        h: clamp(eyeSpan * 1.48, 0.22, 0.44)
      }
    };
  }

  function sampleFlyaways(image, cols, rows, bgMask, face) {
    const SUB = 4;
    const w = cols * SUB;
    const h = rows * SUB;
    const hi = document.createElement("canvas");
    hi.width = w;
    hi.height = h;
    const hctx = hi.getContext("2d", { willReadFrequently: true });
    hctx.drawImage(image, 0, 0, w, h);
    const d = hctx.getImageData(0, 0, w, h).data;
    const dark = new Uint8Array(w * h);

    for (let i = 0; i < w * h; i++) {
      const j = i * 4;
      if (d[j + 3] < 128) continue;
      if ((0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) / 255 < 0.78) dark[i] = 1;
    }

    const activeAt = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && bgMask[r * cols + c] === 0;
    const flyaways = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (activeAt(c, r)) continue;
        let touching = false;
        for (let y = r - 1; y <= r + 1 && !touching; y++) {
          for (let x = c - 1; x <= c + 1; x++) {
            if (activeAt(x, y)) {
              touching = true;
              break;
            }
          }
        }
        if (touching) continue;

        let n = 0;
        let R = 0;
        let G = 0;
        let B = 0;
        for (let y = r * SUB; y < (r + 1) * SUB; y++) {
          for (let x = c * SUB; x < (c + 1) * SUB; x++) {
            const i = y * w + x;
            if (dark[i]) {
              n++;
              R += d[i * 4];
              G += d[i * 4 + 1];
              B += d[i * 4 + 2];
            }
          }
        }
        const cover = n / (SUB * SUB);
        if (cover < 0.08 || cover > 0.55) continue;

        const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
        flyaways.push({
          c,
          r,
          R: R / n,
          G: G / n,
          B: B / n,
          lum: 0.3,
          fade: clamp(cover * 2.1, 0.25, 0.82),
          hair: 1,
          strand,
          body: r / rows,
          sPhase: hash(strand, 1) * 6.283,
          sSpeed: 0.6 + hash(strand, 2) * 0.8,
          sAmp: (0.7 + hash(strand, 3) * 0.8) * (0.4 + 0.6 * smooth(face.x - 0.05, face.x + 0.3, c / cols)),
          seed: hash(r, c, 7)
        });
      }
    }

    return flyaways;
  }

  function computeLayout(image, viewW, viewH, settings) {
    const imgAspect = (image.naturalWidth || image.width || 1) / (image.naturalHeight || image.height || 1);
    const scale = clamp(settings.portraitScale || 1, 0.55, 1.45);

    let portraitW;
    let portraitH;
    if (viewW >= viewH) {
      const targetH = viewH * (imgAspect > 1 ? 0.94 : 0.98) * scale;
      const maxW = viewW * 0.95 * scale;
      portraitH = Math.min(targetH, maxW / imgAspect);
      portraitW = portraitH * imgAspect;
    } else {
      const maxW = viewW * 0.94 * scale;
      const maxH = viewH * 0.88 * scale;
      portraitW = Math.min(maxW, maxH * imgAspect);
      portraitH = portraitW / imgAspect;
    }

    const density = clamp(settings.textDensity || 1, 0.5, 2.0);
    const baseFont = clamp(settings.fontSize || 8.0, 5, 28);
    const mobilePenalty = viewW < 640 ? 0.9 : 1;
    const effectiveFont = clamp((baseFont * mobilePenalty) / (0.68 + 0.32 * density), 4.2, 28);

    const { charRatio } = measureFontMetrics(settings.fontFamily || "'Courier New', ui-monospace, Menlo, monospace", effectiveFont);
    const letterSpacing = clamp(settings.letterSpacing || 0, -0.06, 0.5);
    const charAdvance = Math.max(effectiveFont * 0.5, effectiveFont * (charRatio + letterSpacing));
    const lineHeight = Math.max(effectiveFont * 0.88, effectiveFont * clamp(1.06 - (density - 1) * 0.14, 0.88, 1.42));

    const maxCols = viewW < 640 ? 220 : 300;
    const maxRows = viewW < 640 ? 200 : 270;
    const cols = clamp(Math.round(portraitW / charAdvance), 24, maxCols);
    const rows = clamp(Math.round(portraitH / lineHeight), 24, maxRows);

    const cellW = portraitW / cols;
    const cellH = portraitH / rows;
    const drawFontSize = clamp(
      Math.min(effectiveFont, cellH * 0.96, cellW / Math.max(0.46, charRatio + Math.max(0, letterSpacing))),
      4,
      28
    );

    const offsetX = (viewW - portraitW) * 0.5;
    const offsetY = viewW >= viewH ? Math.max(12, (viewH - portraitH) * 0.48) : (viewH - portraitH) * 0.48;

    return {
      imgAspect,
      portraitW,
      portraitH,
      cols,
      rows,
      cellW,
      cellH,
      drawFontSize,
      offsetX,
      offsetY
    };
  }

  function floodBackdrop(px, cols, rows, allowLumaBg) {
    const bgMask = new Uint8Array(cols * rows);
    const stack = [];

    const isBackdrop = (c, r) => {
      const j = (r * cols + c) * 4;
      if (px[j + 3] < 200) return true;
      if (!allowLumaBg) return false;
      const lum = (0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]) / 255;
      const sat = Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]);
      return lum > 0.82 && sat < 32;
    };

    for (let c = 0; c < cols; c++) stack.push(c, 0, c, rows - 1);
    for (let r = 0; r < rows; r++) stack.push(0, r, cols - 1, r);

    let bgCount = 0;
    while (stack.length) {
      const r = stack.pop();
      const c = stack.pop();
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const idx = r * cols + c;
      if (bgMask[idx] || !isBackdrop(c, r)) continue;
      bgMask[idx] = 1;
      bgCount++;
      stack.push(c + 1, r, c - 1, r, c, r + 1, c, r - 1);
    }

    return { bgMask, ratio: bgCount / (cols * rows) };
  }

  function analyzeImage(image, viewW, viewH, settings, customCalib) {
    if (!image || viewW <= 0 || viewH <= 0) return null;

    const layout = computeLayout(image, viewW, viewH, settings);
    const { cols, rows, cellH } = layout;

    const off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(image, 0, 0, cols, rows);
    const px = octx.getImageData(0, 0, cols, rows).data;

    let { bgMask, ratio } = floodBackdrop(px, cols, rows, true);
    if (ratio > 0.84) {
      ({ bgMask } = floodBackdrop(px, cols, rows, false));
    }

    const rawLum = new Float32Array(cols * rows);
    const lumGrid = new Float32Array(cols * rows).fill(-1);
    for (let i = 0; i < cols * rows; i++) {
      const j = i * 4;
      const l = (0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]) / 255;
      rawLum[i] = l;
      if (!bgMask[i]) lumGrid[i] = l;
    }

    const lumAt = (c, r) => rawLum[clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)];

    const detailArr = new Float32Array(cols * rows);
    const edgeArr = new Float32Array(cols * rows);
    const activeLums = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        let sum = 0;
        let count = 0;
        for (let y = r - 2; y <= r + 2; y++) {
          for (let x = c - 3; x <= c + 3; x++) {
            sum += lumAt(x, y);
            count++;
          }
        }
        const mean = sum / count;
        const center = rawLum[idx];
        detailArr[idx] = center - mean;

        const gx =
          -lumAt(c - 1, r - 1) + lumAt(c + 1, r - 1) -
          2 * lumAt(c - 1, r) + 2 * lumAt(c + 1, r) -
          lumAt(c - 1, r + 1) + lumAt(c + 1, r + 1);
        const gy =
          -lumAt(c - 1, r - 1) - 2 * lumAt(c, r - 1) - lumAt(c + 1, r - 1) +
          lumAt(c - 1, r + 1) + 2 * lumAt(c, r + 1) + lumAt(c + 1, r + 1);
        edgeArr[idx] = clamp(Math.hypot(gx, gy) * 0.45, 0, 1);

        if (!bgMask[idx]) {
          activeLums.push(clamp(center + detailArr[idx] * 0.45, 0, 1));
        }
      }
    }

    activeLums.sort((a, b) => a - b);
    const lumLo = activeLums.length ? activeLums[Math.floor(activeLums.length * 0.03)] : 0;
    const lumHi = activeLums.length ? activeLums[Math.floor(activeLums.length * 0.97)] : 1;

    const FEATHER = Math.max(2, Math.round(42 / cellH));
    const dist = new Float32Array(cols * rows).fill(FEATHER);
    const queue = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (bgMask[i]) {
          dist[i] = 0;
          queue.push(i);
        } else {
          const edge = Math.min(c + 1, cols - c, r + 1, rows - r);
          if (edge < FEATHER) {
            dist[i] = edge;
            queue.push(i);
          }
        }
      }
    }

    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      const c = i % cols;
      const r = (i / cols) | 0;
      const d = dist[i] + 1;
      if (d >= FEATHER) continue;
      const neighbors = [
        c > 0 ? i - 1 : -1,
        c < cols - 1 ? i + 1 : -1,
        r > 0 ? i - cols : -1,
        r < rows - 1 ? i + cols : -1
      ];
      for (let n = 0; n < 4; n++) {
        const j = neighbors[n];
        if (j >= 0 && dist[j] > d) {
          dist[j] = d;
          queue.push(j);
        }
      }
    }

    const fadeArr = new Float32Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      fadeArr[i] = bgMask[i] ? 0 : smooth(0, FEATHER, dist[i]);
    }

    const geometry = customCalib || estimateFaceAndEyes(lumGrid, cols, rows);
    const flyaways = sampleFlyaways(image, cols, rows, bgMask, geometry.face);

    // Precompute background skip mask at ~2x cell size
    const bgH = Math.max(12, cellH * 2);
    const bgW = bgH * 0.72;
    const bgCols = Math.ceil(viewW / bgW);
    const bgRows = Math.ceil(viewH / bgH);
    const bgSkip = new Uint8Array(bgCols * bgRows);
    for (let r = 0; r < bgRows; r++) {
      for (let c = 0; c < bgCols; c++) {
        const gc = Math.floor(((c + 0.5) * bgW - layout.offsetX) / layout.cellW);
        const gr = Math.floor(((r + 0.5) * bgH - layout.offsetY) / layout.cellH);
        if (gc >= 0 && gr >= 0 && gc < cols && gr < rows && !bgMask[gr * cols + gc]) {
          bgSkip[r * bgCols + c] = 1;
        }
      }
    }

    return {
      layout,
      viewW,
      viewH,
      cols,
      rows,
      px,
      rawLum,
      detailArr,
      edgeArr,
      bgMask,
      fadeArr,
      lumLo,
      lumHi,
      geometry,
      flyaways,
      bg: { cols: bgCols, rows: bgRows, w: bgW, h: bgH, skip: bgSkip }
    };
  }

  global.PhotoWithName = global.PhotoWithName || {};
  global.PhotoWithName.ImageProcessing = {
    clamp,
    smooth,
    hash,
    measureFontMetrics,
    analyzeImage,
    estimateFaceAndEyes
  };
})(window);
