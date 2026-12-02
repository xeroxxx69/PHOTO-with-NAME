/**
 * PHOTO-with-NAME — Name Portrait Rendering Engine
 * Maps analyzed photograph luminance, local contrast, and edge structure
 * into repeating, readable instances of the user's name or custom phrase.
 */
(function (global) {
  "use strict";

  const { clamp, smooth, hash } = global.PhotoWithName.ImageProcessing;

  const REVEAL_SECONDS = 3.4;

  function parseHex(hex) {
    if (typeof hex !== "string") return [240, 238, 232];
    const clean = hex.trim().replace("#", "");
    const full = clean.length === 3
      ? clean.split("").map((ch) => ch + ch).join("")
      : clean.padEnd(6, "0").slice(0, 6);
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return [240, 238, 232];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function getColorLuminance(hex) {
    const [r, g, b] = parseHex(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  function sanitizePhrase(rawText) {
    const cleaned = String(rawText || "")
      .replace(/[\r\n\t]+/g, " ")
      .replace(/ {2,}/g, " ")
      .trim();
    return cleaned.length > 0 ? cleaned.slice(0, 120) : "ANKAN";
  }

  /**
   * Generates a deterministic row token stream from the user's phrase.
   * Continuous word repetitions keep every word cleanly readable up close
   * while staggered row phases prevent distracting vertical column stripes.
   */
  function buildRowChars(phrase, cols, cellW, wordSpacing, rowIdx) {
    const wordChars = Array.from(phrase);
    const len = wordChars.length;
    const gapUnits = clamp(wordSpacing, 0.4, 4.0);
    const step = 1;

    // Build repeating units: each character has advance 1, trailing space has advance gapUnits
    const totalWordUnits = len + gapUnits;
    const rowPhaseUnits = ((rowIdx * Math.max(1.75, Math.min(3.25, len * 0.42))) % totalWordUnits);

    const placements = [];
    let cursor = -rowPhaseUnits;
    let charIdx = 0;

    while (cursor < cols - 0.15) {
      const ch = wordChars[charIdx];
      if (ch !== " " && cursor >= -0.25 && cursor < cols - 0.15) {
        placements.push({
          colFloat: clamp(cursor, 0, cols - 1),
          ch
        });
      }
      if (charIdx === len - 1) {
        cursor += 1 + gapUnits;
        charIdx = 0;
      } else {
        cursor += step;
        charIdx++;
      }
    }

    return placements;
  }

  function computeCellAppearance(baseR, baseG, baseB, baseLum, detail, edge, fade, settings, lumLo, lumHi, bgIsLight) {
    const stretched = clamp((baseLum + detail * 0.52 - lumLo) / (lumHi - lumLo || 1), 0, 1);
    const adjusted = clamp((stretched - 0.5) * settings.contrast + 0.5 + settings.brightness, 0, 1);
    const lum = clamp(adjusted + detail * 0.42, 0, 1);

    const baseTone = bgIsLight ? clamp(1 - lum, 0, 1) : clamp(lum, 0, 1);
    const edgeBoost = edge * (bgIsLight ? 0.34 : 0.22);
    const n = clamp(baseTone + edgeBoost * (0.4 + 0.6 * (1 - baseTone)), 0, 1);
    const opacityScale = clamp(settings.textOpacity, 0.15, 1);

    let alpha;
    if (bgIsLight) {
      // On light backgrounds: shadow & facial contour areas are darker & denser, bright areas lighter & sparser
      const highlightFade = lum > 0.94 && edge < 0.12 ? smooth(0.99, 0.91, lum) : 1;
      alpha = (0.16 + 0.84 * Math.pow(n, 0.78)) * (0.42 + 0.58 * fade) * highlightFade * opacityScale;
    } else {
      // On dark backgrounds: lit facial details shine, shadow contours stay legible
      alpha = (0.34 + 0.66 * Math.pow(n, 0.68)) * (0.44 + 0.56 * fade) * opacityScale;
    }

    const bold = bgIsLight
      ? n > 0.38 || edge > 0.22
      : n > 0.52 || edge > 0.22;

    const glowBase = !bgIsLight && n > 0.56 ? ((n - 0.56) / 0.44) * 0.44 * fade * opacityScale : 0;

    // Color synthesis
    const [tr, tg, tb] = parseHex(settings.textColor);
    const grey = (baseR + baseG + baseB) / 3;
    const sat = 1.22;
    let pr = clamp(grey + (baseR - grey) * sat, 0, 255);
    let pg = clamp(grey + (baseG - grey) * sat, 0, 255);
    let pb = clamp(grey + (baseB - grey) * sat, 0, 255);

    if (!bgIsLight) {
      const lift = Math.pow(n, 0.65);
      const warmMix = 0.18 * lift;
      const shadowFloor = 24 + edge * 30;
      const lR = Math.max(shadowFloor, pr * (0.64 + 0.76 * lift) + 42 * lift);
      const lG = Math.max(shadowFloor - 2, pg * (0.6 + 0.7 * lift) + 32 * lift);
      const lB = Math.max(shadowFloor - 4, pb * (0.54 + 0.6 * lift) + 18 * lift);
      pr = clamp(lR * (1 - warmMix) + 250 * warmMix, 0, 248);
      pg = clamp(lG * (1 - warmMix) + 206 * warmMix, 0, 236);
      pb = clamp(lB * (1 - warmMix) + 142 * warmMix, 0, 214);
    } else {
      const m = Math.max(pr, pg, pb, 1);
      const value = 120 - n * 110;
      pr = clamp((pr / m) * value, 0, 255);
      pg = clamp((pg / m) * value, 0, 255);
      pb = clamp((pb / m) * value, 0, 255);
    }

    let r;
    let g;
    let b;
    const mode = settings.colorMode || "photo";

    if (mode === "ink") {
      if (!bgIsLight) {
        const shade = 0.34 + 0.66 * Math.pow(n, 0.72);
        r = clamp(tr * shade, 0, 255) | 0;
        g = clamp(tg * shade, 0, 255) | 0;
        b = clamp(tb * shade, 0, 255) | 0;
      } else {
        const shade = 0.25 + 0.75 * (1 - n);
        r = clamp(tr * (1 - shade * 0.45) + 215 * (shade * 0.45), 0, 255) | 0;
        g = clamp(tg * (1 - shade * 0.45) + 215 * (shade * 0.45), 0, 255) | 0;
        b = clamp(tb * (1 - shade * 0.45) + 215 * (shade * 0.45), 0, 255) | 0;
      }
    } else if (mode === "tint") {
      const tintR = !bgIsLight ? tr * (0.38 + 0.62 * Math.pow(n, 0.72)) : tr;
      const tintG = !bgIsLight ? tg * (0.38 + 0.62 * Math.pow(n, 0.72)) : tg;
      const tintB = !bgIsLight ? tb * (0.38 + 0.62 * Math.pow(n, 0.72)) : tb;
      const mix = 0.62;
      r = clamp(pr * (1 - mix) + tintR * mix, 0, 255) | 0;
      g = clamp(pg * (1 - mix) + tintG * mix, 0, 255) | 0;
      b = clamp(pb * (1 - mix) + tintB * mix, 0, 255) | 0;
    } else {
      r = pr | 0;
      g = pg | 0;
      b = pb | 0;
    }

    return {
      lum,
      alpha,
      bold,
      glowBase,
      color: `rgb(${r},${g},${b})`
    };
  }

  function buildEyeRegions(grid, cols, rows, eyeDefs) {
    return (eyeDefs || []).map((e, idx) => {
      const cx = e.x * cols;
      const cy = e.y * rows;
      const rx = Math.max(e.w * cols * 0.5, 2.2);
      const ry = Math.max(e.h * rows * 0.5, 1.5);
      const list = [];

      for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
        for (let c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
          const cell = grid[r] && grid[r][c];
          if (!cell) continue;
          const u = (c - cx) / rx;
          const v = (r - cy) / ry;
          if (u * u + v * v <= 1) {
            cell.eye = { u, v, regionIdx: idx };
            list.push(cell);
          }
        }
      }

      const lidRow = Math.round(cy - ry - 1.5);
      const lidCol = Math.round(cx);
      const lid = (grid[lidRow] && grid[lidRow][lidCol]) || list[0] || null;
      return { cx, cy, rx, ry, lid, cells: list };
    });
  }

  function buildPortrait(analysis, settings, theme) {
    if (!analysis) return null;

    const {
      layout,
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
      bg
    } = analysis;

    const { cellW, cellH, drawFontSize, offsetX, offsetY } = layout;
    const phrase = sanitizePhrase(settings.text);
    const phraseChars = Array.from(phrase).filter((c) => c !== " ");
    const scramblePool = phraseChars.length ? phraseChars : ["A", "N", "K", "A", "N"];
    const bgHex = settings.bgColor || (theme === "paper" ? "#f2f2f2" : "#050506");
    const bgIsLight = getColorLuminance(bgHex) > 0.52;

    const face = geometry.face;
    const fcx = face.x * cols;
    const fcy = face.y * rows;

    const cells = [];
    const normalCells = [];
    const boldCells = [];
    const grid = Array.from({ length: rows }, () => new Array(cols).fill(null));

    for (let r = 0; r < rows; r++) {
      const placements = buildRowChars(phrase, cols, cellW, settings.wordSpacing, r);
      for (let pIdx = 0; pIdx < placements.length; pIdx++) {
        const { colFloat, ch } = placements[pIdx];
        const c = clamp(Math.round(colFloat), 0, cols - 1);
        const idx = r * cols + c;
        if (bgMask[idx]) continue;

        const j = idx * 4;
        const fade = fadeArr[idx];
        if (fade <= 0.02) continue;

        const app = computeCellAppearance(
          px[j],
          px[j + 1],
          px[j + 2],
          rawLum[idx],
          detailArr[idx],
          edgeArr[idx],
          fade,
          settings,
          lumLo,
          lumHi,
          bgIsLight
        );

        const fd = Math.hypot((colFloat - fcx) / (face.w * cols), (r - fcy) / (face.h * rows));
        const delay = 0.35 + clamp(fd / 3.2, 0, 1) * (REVEAL_SECONDS - 1.15) + hash(c, r) * 0.55;

        let hair = 0;
        let sPhase = 0;
        let sSpeed = 0;
        let strand = 0;
        let sAmp = 0;
        if (fd > 1 && app.lum < 0.45) {
          hair = clamp((fd - 1) * 1.4, 0, 1) * smooth(fcy - face.h * rows, rows * 0.72, r);
          if (hair > 0) {
            strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
            sPhase = hash(strand, 1) * 6.283;
            sSpeed = 0.6 + hash(strand, 2) * 0.8;
            const windSide = smooth(face.x - 0.05, face.x + 0.3, c / cols);
            const loose = fade < 0.9;
            const active = hash(strand, 4) > 0.72 || (loose && hash(strand, 5) > 0.35);
            sAmp = active ? (0.6 + hash(strand, 3) * 0.9) * (0.3 + 0.7 * windSide) : 0.1;
          }
        }

        const scatterAngle = hash(c, r, 11) * Math.PI * 2;
        const scatterDist = (16 + hash(c, r, 19) * 38) * (0.6 + 0.4 * fd);

        const cell = {
          c,
          r,
          colFloat,
          ch,
          scrambleCh: scramblePool[Math.floor(hash(c, r, 23) * scramblePool.length)],
          color: app.color,
          ink: app.alpha,
          bold: app.bold,
          glowBase: app.glowBase,
          lum: app.lum,
          fade,
          body: r / rows,
          delay,
          seed: hash(r, c, 7),
          scatterX: Math.cos(scatterAngle) * scatterDist,
          scatterY: Math.sin(scatterAngle) * scatterDist,
          hair,
          strand,
          sPhase,
          sSpeed,
          sAmp,
          eye: null,
          isFlyaway: false
        };

        cells.push(cell);
        if (!grid[r][c]) grid[r][c] = cell;
        if (cell.bold) boldCells.push(cell);
        else normalCells.push(cell);
      }
    }

    // Add subpixel flyaway hair wisps rendered using tiny characters from the user's name
    for (let i = 0; i < flyaways.length; i++) {
      const fw = flyaways[i];
      const app = computeCellAppearance(
        fw.R,
        fw.G,
        fw.B,
        fw.lum,
        0,
        0.2,
        fw.fade,
        settings,
        lumLo,
        lumHi,
        bgIsLight
      );
      const ch = scramblePool[i % scramblePool.length];
      const scatterAngle = hash(fw.c, fw.r, 31) * Math.PI * 2;
      const cell = {
        c: fw.c,
        r: fw.r,
        colFloat: fw.c,
        ch,
        scrambleCh: scramblePool[(i + 2) % scramblePool.length],
        color: app.color,
        ink: app.alpha * 0.82,
        bold: false,
        glowBase: 0,
        lum: app.lum,
        fade: fw.fade,
        body: fw.body,
        delay: 0.4 + (REVEAL_SECONDS - 1.2) + hash(fw.c, fw.r) * 0.6,
        seed: fw.seed,
        scatterX: Math.cos(scatterAngle) * 24,
        scatterY: Math.sin(scatterAngle) * 24,
        hair: fw.hair,
        strand: fw.strand,
        sPhase: fw.sPhase,
        sSpeed: fw.sSpeed,
        sAmp: fw.sAmp,
        eye: null,
        isFlyaway: true
      };
      cells.push(cell);
      normalCells.push(cell);
    }

    const eyes = buildEyeRegions(grid, cols, rows, geometry.eyes);

    return {
      cols,
      rows,
      cellW,
      cellH,
      drawFontSize,
      offsetX,
      offsetY,
      phrase,
      scramblePool,
      bgHex,
      bgIsLight,
      cells,
      normalCells,
      boldCells,
      grid,
      face,
      eyes,
      geometry,
      bg
    };
  }

  global.PhotoWithName = global.PhotoWithName || {};
  global.PhotoWithName.Engine = {
    REVEAL_SECONDS,
    sanitizePhrase,
    getColorLuminance,
    buildPortrait
  };
})(window);
