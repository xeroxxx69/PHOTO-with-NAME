/**
 * PHOTO-with-NAME — Cinematic Animation, Backdrop, Bloom, Lens & Export Renderer
 * Drives the close-up scattered-text reveal, organic breathing/hair motion,
 * animated name-glyph backdrop, dust motes, bloom, vignette, film grain,
 * diagnostic calibration overlay, and clean high-resolution PNG export.
 */
(function (global) {
  "use strict";

  const { clamp, smooth, hash } = global.PhotoWithName.ImageProcessing;
  const { REVEAL_SECONDS } = global.PhotoWithName.Engine;

  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

  function createRenderer(canvas, ctx, eyeSystem, cursorSystem) {
    let grainPattern = null;
    const bloomCanvas = document.createElement("canvas");
    const bloomCtx = bloomCanvas.getContext("2d");

    const dust = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.2 + Math.random() * 0.8,
      p: Math.random() * 6.283
    }));

    function buildGrain(targetCtx) {
      const gc = document.createElement("canvas");
      gc.width = gc.height = 160;
      const g = gc.getContext("2d");
      const img = g.createImageData(160, 160);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      grainPattern = (targetCtx || ctx).createPattern(gc, "repeat");
    }

    function drawBackdrop(targetCtx, portrait, viewW, viewH, t, motion, fontFamily, forExport) {
      if (!portrait || !portrait.bg) return;
      const bg = portrait.bg;
      const bgIsLight = portrait.bgIsLight;
      const pool = portrait.scramblePool;
      const poolLen = pool.length || 1;

      targetCtx.font = `400 ${bg.h * 0.56}px ${fontFamily}`;
      targetCtx.textBaseline = "top";
      targetCtx.textAlign = "left";
      targetCtx.fillStyle = !bgIsLight ? "rgb(200,200,200)" : "rgb(90,90,90)";

      const tm = t * motion;
      const fade = forExport ? 1 : smooth(0, 1.5, t);

      for (let r = 0; r < bg.rows; r++) {
        for (let c = 0; c < bg.cols; c++) {
          if (bg.skip[r * bg.cols + c]) continue;
          const n =
            Math.sin(c * 0.09 + tm * 0.35) +
            Math.sin(r * 0.15 - tm * 0.25 + c * 0.03) +
            Math.sin((c + r) * 0.05 + tm * 0.2);
          const v = (n + 3) / 6;
          const u = c / bg.cols;
          const w = r / bg.rows;
          const beam = Math.exp(-Math.pow((u - 0.15 - w * 0.55) * 4.2, 2)) * (1 - w * 0.5);
          const level = v * (0.35 + beam * 0.9);
          if (level < 0.28) continue;

          targetCtx.globalAlpha = fade * clamp((level - 0.28) * (!bgIsLight ? 0.55 : 0.38), 0, 0.28);
          const ch = pool[(c + r * 3) % poolLen];
          targetCtx.fillText(ch, c * bg.w, r * bg.h);
        }
      }

      targetCtx.globalAlpha = 1;
      targetCtx.fillStyle = !bgIsLight ? "rgba(255,255,255,0.32)" : "rgba(0,0,0,0.16)";
      for (let i = 0; i < dust.length; i++) {
        const d = dust[i];
        const x = ((d.x + t * 0.004 * d.s) % 1) * viewW;
        const y = ((d.y - t * 0.006 * d.s + 1) % 1) * viewH + Math.sin(t * 0.5 + d.p) * 8;
        targetCtx.fillRect(x, y, d.s * 1.8, d.s * 1.8);
      }
    }

    function drawBloom(targetCtx, sourceCanvas, viewW, viewH) {
      const bw = Math.max(1, Math.ceil(viewW / 3));
      const bh = Math.max(1, Math.ceil(viewH / 3));
      if (bloomCanvas.width !== bw || bloomCanvas.height !== bh) {
        bloomCanvas.width = bw;
        bloomCanvas.height = bh;
      }
      bloomCtx.clearRect(0, 0, bw, bh);
      bloomCtx.drawImage(sourceCanvas, 0, 0, bw, bh);
      targetCtx.save();
      targetCtx.globalCompositeOperation = "lighter";
      targetCtx.globalAlpha = 0.42;
      targetCtx.filter = "blur(5px)";
      targetCtx.drawImage(bloomCanvas, 0, 0, viewW, viewH);
      targetCtx.restore();
    }

    function drawLens(targetCtx, viewW, viewH, t, bgIsLight, forExport) {
      const cx = viewW * 0.5;
      const cy = viewH * 0.5;
      const vig = targetCtx.createRadialGradient(cx, cy, viewH * 0.45, cx, cy, viewW * 0.68);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, !bgIsLight ? "rgba(0,0,0,0.58)" : "rgba(0,0,0,0.2)");
      targetCtx.fillStyle = vig;
      targetCtx.fillRect(0, 0, viewW, viewH);

      if (grainPattern) {
        targetCtx.save();
        targetCtx.globalAlpha = !bgIsLight ? 0.045 : 0.05;
        targetCtx.globalCompositeOperation = "overlay";
        targetCtx.translate(Math.random() * 160, Math.random() * 160);
        targetCtx.fillStyle = grainPattern;
        targetCtx.fillRect(-160, -160, viewW + 160, viewH + 160);
        targetCtx.restore();
      }

      if (!forExport) {
        const fadeIn = 1 - smooth(0, 0.55, t);
        if (fadeIn > 0) {
          targetCtx.fillStyle = `rgba(0,0,0,${fadeIn})`;
          targetCtx.fillRect(0, 0, viewW, viewH);
        }
      }
    }

    function drawCellsPass(targetCtx, list, fontStr, portrait, stateParams) {
      if (!list.length) return;
      const {
        revealTime,
        totalTime,
        motion,
        breathe,
        chestX,
        mx,
        my,
        R,
        pres,
        rippleWorld,
        glowing,
        forExport
      } = stateParams;

      targetCtx.font = fontStr;
      targetCtx.textBaseline = "middle";
      targetCtx.textAlign = "center";

      let lastColor = "";
      let lastAlpha = -1;
      const bgIsLight = portrait.bgIsLight;

      for (let i = 0; i < list.length; i++) {
        const cell = list[i];
        const p = forExport ? 1 : (revealTime - cell.delay) / 0.78;
        if (p <= 0) continue;

        let ch = cell.ch;
        let color = cell.color;
        let alpha = cell.ink;
        let glow = !bgIsLight && p >= 1 ? cell.glowBase : 0;

        let x = portrait.offsetX + (cell.colFloat + 0.5) * portrait.cellW;
        let y = portrait.offsetY + (cell.r + 0.5) * portrait.cellH;

        if (p < 1) {
          const settle = easeOut(p);
          const inv = 1 - settle;
          x += cell.scatterX * inv;
          y += cell.scatterY * inv;
          const pulse = 0.65 + 0.35 * Math.sin(revealTime * 15 + cell.seed * 12);
          alpha *= settle * pulse;
          if (p < 0.78) {
            const idx = Math.floor(revealTime * 11 + cell.seed * 20) % portrait.scramblePool.length;
            ch = portrait.scramblePool[idx];
          }
        }
        if (alpha < 0.025) continue;

        const lower = smooth(0.45, 1, cell.body);
        y -= breathe * 2.8 * lower;
        x += (x - chestX) * 0.005 * breathe * lower + Math.sin(totalTime * 0.55) * 1.2 * lower * motion;

        if (cell.hair) {
          const w = cell.hair * motion * cell.sAmp;
          const sp = cell.sSpeed;
          const ph = cell.sPhase;
          const gust = Math.pow(0.5 + 0.5 * Math.sin(totalTime * sp + ph - cell.r * 0.09), 2);
          const flutter = Math.sin(totalTime * sp * 3.1 + cell.r * 0.35 + ph * 2) * 0.25;
          x += (gust * 2.0 + flutter) * w * portrait.cellW;
          y += -0.18 * gust * 2.0 * w * portrait.cellH * 0.6;
        }

        if (cell.eye && p >= 1 && !forExport) {
          const sampled = eyeSystem.sampleEyeCell(cell, portrait);
          if (sampled) {
            ch = sampled.ch;
            color = sampled.color;
            alpha = sampled.ink;
            glow = !bgIsLight ? sampled.glowBase : 0;
          }
        }

        if (pres > 0.01 && !forExport) {
          const dx = x - mx;
          const dy = y - my;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const d = Math.sqrt(d2) || 1;
            const f = Math.pow(1 - d2 / (R * R), 2) * pres;
            const wave = Math.sin(d * 0.09 - totalTime * 6);
            const push = wave * f * 3.8 * motion;
            x += (dx / d) * push;
            y += (dy / d) * push;
            glow = Math.max(glow, Math.max(0, wave) * f * 0.5);
          }
        }

        if (!forExport) {
          for (let rIdx = 0; rIdx < rippleWorld.length; rIdx++) {
            const rp = rippleWorld[rIdx];
            const radius = rp.age * 420;
            const rdx = x - rp.x;
            const rdy = y - rp.y;
            const rd = Math.hypot(rdx, rdy);
            const band = 1 - Math.abs(rd - radius) / 50;
            if (band > 0) {
              const k = band * band * (1 - rp.age / 2.5);
              x += (rdx / (rd || 1)) * k * 8.5;
              y += (rdy / (rd || 1)) * k * 8.5;
              glow = Math.max(glow, k);
            }
          }
        }

        if (p >= 1 && !forExport && hash(cell.c, cell.r, Math.floor(totalTime * 4)) > 0.996) {
          glow = Math.max(glow, 0.5);
        }

        const qAlpha = Math.round(alpha * 25) / 25;
        if (color !== lastColor) {
          targetCtx.fillStyle = color;
          lastColor = color;
        }
        if (qAlpha !== lastAlpha) {
          targetCtx.globalAlpha = qAlpha;
          lastAlpha = qAlpha;
        }
        targetCtx.fillText(ch, x, y);

        if (glow > 0.04) {
          glowing.push(ch, x, y, glow * cell.fade);
        }
      }
    }

    function renderScene(targetCtx, sourceCanvas, opts) {
      const {
        portrait,
        currentImage,
        viewW,
        viewH,
        dt,
        totalTime,
        revealTime,
        motion,
        settings,
        debug,
        forExport
      } = opts;

      const bgHex = (portrait && portrait.bgHex) || settings.bgColor || "#050506";
      const bgIsLight = portrait ? portrait.bgIsLight : false;

      targetCtx.fillStyle = bgHex;
      targetCtx.fillRect(0, 0, viewW, viewH);
      if (!portrait) return;

      const fontFamily = settings.fontFamily || "'Courier New', ui-monospace, Menlo, monospace";
      drawBackdrop(targetCtx, portrait, viewW, viewH, revealTime, motion, fontFamily, forExport);

      const face = portrait.face;
      const eyeY = portrait.eyes.length ? portrait.eyes[0].cy / portrait.rows : face.y;
      const intro = forExport ? 1 : easeOut(revealTime / (REVEAL_SECONDS + 1.6));
      const fx = portrait.offsetX + face.x * portrait.cols * portrait.cellW;
      const fy = portrait.offsetY + (eyeY + (face.y - eyeY) * intro) * portrait.rows * portrait.cellH;
      const zoom = forExport
        ? 1
        : (1 + (1 - intro) * 0.9 * motion) *
          (1 +
            motion *
              0.045 *
              smooth(REVEAL_SECONDS, REVEAL_SECONDS + 5, revealTime) *
              (0.5 - 0.5 * Math.cos(totalTime * 0.14)));
      const driftX = forExport ? 0 : Math.sin(totalTime * 0.21) * 7.5 * motion;
      const driftY = forExport ? 0 : Math.cos(totalTime * 0.17) * 4.5 * motion;
      const breathe = forExport ? 0 : Math.sin(totalTime * 1.25) * motion;

      targetCtx.save();
      targetCtx.translate(fx + driftX, fy + driftY);
      targetCtx.scale(zoom, zoom);
      targetCtx.translate(-fx, -fy);

      const toWorld = (sx, sy) => [(sx - fx - driftX) / zoom + fx, (sy - fy - driftY) / zoom + fy];
      const [mx, my] = toWorld(cursorSystem.state.sx, cursorSystem.state.sy);
      const R = cursorSystem.state.radius / zoom;
      const pres = forExport ? 0 : cursorSystem.state.presence;

      if (!forExport) {
        cursorSystem.drawSpotlightAndTrail(targetCtx, toWorld, zoom, bgIsLight, motion);
        eyeSystem.update(dt || 0.016, totalTime, portrait, mx, my, pres, motion);
      }

      const chestX = portrait.offsetX + portrait.cols * portrait.cellW * 0.5;
      const rippleWorld = forExport
        ? []
        : cursorSystem.ripples.map((rp) => {
            const [x, y] = toWorld(rp.x, rp.y);
            return { x, y, age: revealTime - rp.t };
          });

      const glowing = [];
      const passState = {
        revealTime,
        totalTime,
        motion,
        breathe,
        chestX,
        mx,
        my,
        R,
        pres,
        rippleWorld,
        glowing,
        forExport
      };

      const fs = portrait.drawFontSize;
      drawCellsPass(targetCtx, portrait.normalCells, `400 ${fs}px ${fontFamily}`, portrait, passState);
      drawCellsPass(targetCtx, portrait.boldCells, `700 ${fs}px ${fontFamily}`, portrait, passState);

      if (glowing.length) {
        targetCtx.font = `600 ${fs}px ${fontFamily}`;
        targetCtx.textBaseline = "middle";
        targetCtx.textAlign = "center";
        targetCtx.fillStyle = !bgIsLight ? "#fff3d6" : "#000000";
        for (let i = 0; i < glowing.length; i += 4) {
          targetCtx.globalAlpha = Math.min(1, glowing[i + 3] * 0.72);
          targetCtx.fillText(glowing[i], glowing[i + 1], glowing[i + 2]);
        }
        targetCtx.globalAlpha = 1;
      }

      if (debug && !forExport && currentImage) {
        targetCtx.globalAlpha = 0.36;
        targetCtx.drawImage(
          currentImage,
          portrait.offsetX,
          portrait.offsetY,
          portrait.cols * portrait.cellW,
          portrait.rows * portrait.cellH
        );
        targetCtx.globalAlpha = 1;
        targetCtx.strokeStyle = "#d8ff55";
        targetCtx.lineWidth = 1.25;
        targetCtx.beginPath();
        targetCtx.ellipse(
          portrait.offsetX + face.x * portrait.cols * portrait.cellW,
          portrait.offsetY + face.y * portrait.rows * portrait.cellH,
          face.w * portrait.cols * portrait.cellW,
          face.h * portrait.rows * portrait.cellH,
          0,
          0,
          Math.PI * 2
        );
        for (let i = 0; i < portrait.eyes.length; i++) {
          const e = portrait.eyes[i];
          targetCtx.moveTo(portrait.offsetX + (e.cx + e.rx) * portrait.cellW, portrait.offsetY + e.cy * portrait.cellH);
          targetCtx.ellipse(
            portrait.offsetX + e.cx * portrait.cellW,
            portrait.offsetY + e.cy * portrait.cellH,
            e.rx * portrait.cellW,
            e.ry * portrait.cellH,
            0,
            0,
            Math.PI * 2
          );
        }
        targetCtx.stroke();
      }

      targetCtx.restore();

      if (!bgIsLight) {
        drawBloom(targetCtx, sourceCanvas, viewW, viewH);
      }
      drawLens(targetCtx, viewW, viewH, revealTime, bgIsLight, forExport);
    }

    function exportHighResPNG(portrait, currentImage, viewW, viewH, settings) {
      if (!portrait || viewW <= 0 || viewH <= 0) return null;
      const targetMax = 2800;
      const scale = clamp(targetMax / Math.max(viewW, viewH), 1.5, 3);
      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = Math.round(viewW * scale);
      exportCanvas.height = Math.round(viewH * scale);
      const ectx = exportCanvas.getContext("2d");
      ectx.setTransform(scale, 0, 0, scale, 0, 0);

      renderScene(ectx, exportCanvas, {
        portrait,
        currentImage,
        viewW,
        viewH,
        totalTime: 10,
        revealTime: REVEAL_SECONDS + 10,
        motion: 0,
        settings,
        debug: false,
        forExport: true
      });

      return exportCanvas.toDataURL("image/png");
    }

    return {
      buildGrain,
      renderScene,
      exportHighResPNG
    };
  }

  global.PhotoWithName = global.PhotoWithName || {};
  global.PhotoWithName.Animation = { createRenderer };
})(window);
