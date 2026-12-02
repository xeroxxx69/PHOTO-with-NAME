/**
 * PHOTO-with-NAME — Eye Tracking & Natural Blinking System
 * Smoothly tracks pointer position inside eye sockets and drives natural
 * randomized blinking (with occasional double blinks) while preserving
 * each cell's exact character from the user's name pattern.
 */
(function (global) {
  "use strict";

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function createEyeSystem() {
    const gaze = { x: 0, y: 0 };
    const blink = {
      enabled: true,
      progress: 0,
      nextBlinkIn: 2.0 + Math.random() * 2.5,
      active: false,
      elapsed: 0,
      duration: 0.2,
      pendingDouble: false
    };

    function scheduleNextBlink(allowDouble) {
      if (allowDouble && Math.random() < 0.22) {
        blink.pendingDouble = true;
        blink.nextBlinkIn = 0.16 + Math.random() * 0.12;
      } else {
        blink.pendingDouble = false;
        blink.nextBlinkIn = 2.4 + Math.random() * 3.8;
      }
    }

    function update(dt, time, portrait, worldMouseX, worldMouseY, presence, motionScale) {
      let targetX = 0;
      let targetY = 0;

      if (portrait && portrait.eyes.length) {
        const eyes = portrait.eyes;
        let sumX = 0;
        let sumY = 0;
        for (let i = 0; i < eyes.length; i++) {
          sumX += portrait.offsetX + eyes[i].cx * portrait.cellW;
          sumY += portrait.offsetY + eyes[i].cy * portrait.cellH;
        }
        const midX = sumX / eyes.length;
        const midY = sumY / eyes.length;

        const wanderX = Math.sin(time * 0.42) * 0.22 * motionScale;
        const wanderY = Math.cos(time * 0.31) * 0.12 * motionScale;

        if (presence > 0.01) {
          const dx = (worldMouseX - midX) / 240;
          const dy = (worldMouseY - midY) / 240;
          const trackedX = Math.tanh(dx * 1.25);
          const trackedY = Math.tanh(dy * 1.25) * 0.85;
          targetX = wanderX + (trackedX - wanderX) * presence;
          targetY = wanderY + (trackedY - wanderY) * presence;
        } else {
          targetX = wanderX;
          targetY = wanderY;
        }
      }

      const followRate = 1 - Math.exp(-8.5 * dt);
      gaze.x += (targetX - gaze.x) * followRate;
      gaze.y += (targetY - gaze.y) * followRate;

      if (!blink.enabled || motionScale <= 0.05) {
        blink.progress = 0;
        blink.active = false;
        return;
      }

      if (!blink.active) {
        blink.nextBlinkIn -= dt;
        if (blink.nextBlinkIn <= 0) {
          blink.active = true;
          blink.elapsed = 0;
          blink.duration = 0.16 + Math.random() * 0.09;
        }
        blink.progress = 0;
      } else {
        blink.elapsed += dt;
        const u = blink.elapsed / blink.duration;
        if (u >= 1) {
          blink.active = false;
          blink.progress = 0;
          scheduleNextBlink(!blink.pendingDouble);
        } else if (u < 0.38) {
          blink.progress = Math.sin((u / 0.38) * Math.PI * 0.5);
        } else {
          blink.progress = Math.cos(((u - 0.38) / 0.62) * Math.PI * 0.5);
        }
      }
    }

    function lookupNearestEyeCell(grid, sr, sc) {
      const row = grid[sr];
      if (!row) return null;
      if (row[sc]) return row[sc];
      return row[sc - 1] || row[sc + 1] || row[sc - 2] || row[sc + 2] || null;
    }

    /**
     * Samples the shifted iris/eyelid tone while preserving cell.ch
     * so the name pattern stays intact and readable during gaze & blink.
     */
    function sampleEyeCell(cell, portrait) {
      const eye = cell.eye;
      if (!eye) return null;

      const region = portrait.eyes[eye.regionIdx];
      let color = cell.color;
      let ink = cell.ink;
      let glowBase = cell.glowBase;

      if (region) {
        const shiftC = Math.round(gaze.x * Math.max(1.5, region.rx * 0.52));
        const shiftR = Math.round(gaze.y * Math.max(1.0, region.ry * 0.55));
        const sc = clamp(cell.c - shiftC, Math.ceil(region.cx - region.rx * 0.88), Math.floor(region.cx + region.rx * 0.88));
        const sr = clamp(cell.r - shiftR, Math.ceil(region.cy - region.ry * 0.88), Math.floor(region.cy + region.ry * 0.88));
        const src = lookupNearestEyeCell(portrait.grid, sr, sc);

        if (src && src.eye && Math.abs(eye.u) < 0.9 && Math.abs(eye.v) < 0.9) {
          color = src.color;
          ink = src.ink;
          glowBase = src.glowBase;
        }

        if (blink.progress > 0.04) {
          const lidLine = -1 + 2.2 * blink.progress;
          if (eye.v < lidLine - 0.32 && region.lid) {
            color = region.lid.color;
            ink = region.lid.ink;
            glowBase = 0;
          } else if (eye.v < lidLine + 0.32) {
            color = portrait.bgIsLight ? "#141413" : "#222220";
            ink = Math.max(ink, 0.72);
            glowBase = 0;
          }
        }
      }

      return { ch: cell.ch, color, ink, glowBase };
    }

    return {
      gaze,
      blink,
      update,
      sampleEyeCell
    };
  }

  global.PhotoWithName = global.PhotoWithName || {};
  global.PhotoWithName.Eyes = { createEyeSystem };
})(window);
