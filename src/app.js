/**
 * PHOTO-with-NAME — Main Application & Interaction Controller
 * Coordinates local image loading & memory cleanup, cached analysis,
 * live typography settings, 3-point eye calibration, themes, and PNG export.
 */
(function (global) {
  "use strict";

  const { ImageProcessing, Engine, Eyes, Cursor, Animation } = global.PhotoWithName;

  const MAX_FILE_BYTES = 25 * 1024 * 1024;
  const DEFAULT_SETTINGS = {
    text: "TEXT",
    fontFamily: "'Courier New', ui-monospace, Menlo, monospace",
    fontSize: 7.5,
    letterSpacing: 0.04,
    wordSpacing: 1.0,
    textDensity: 1.05,
    portraitScale: 1.0,
    brightness: 0,
    contrast: 1.05,
    textOpacity: 1.0,
    colorMode: "photo",
    textColor: "#ededeb",
    bgColor: "#050506"
  };

  const reduceMotion = global.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.getElementById("portrait");
  const ctx = canvas.getContext("2d");
  const welcome = document.getElementById("welcome");
  const toast = document.getElementById("toast");
  const controls = document.getElementById("controls");
  const picker = document.getElementById("picker");
  const welcomeName = document.getElementById("welcome-name");
  const namePopover = document.getElementById("name-popover");
  const liveNameInput = document.getElementById("live-name-input");
  const nameDoneBtn = document.getElementById("name-done");
  const settingsPanel = document.getElementById("settings-panel");
  const settingsResetBtn = document.getElementById("settings-reset");
  const settingsCloseBtn = document.getElementById("settings-close");

  const settingEls = {
    text: document.getElementById("set-text"),
    fontFamily: document.getElementById("set-font"),
    fontSize: document.getElementById("set-font-size"),
    textDensity: document.getElementById("set-density"),
    letterSpacing: document.getElementById("set-letter-spacing"),
    wordSpacing: document.getElementById("set-word-spacing"),
    portraitScale: document.getElementById("set-scale"),
    textOpacity: document.getElementById("set-opacity"),
    brightness: document.getElementById("set-brightness"),
    contrast: document.getElementById("set-contrast"),
    textColor: document.getElementById("set-text-color"),
    bgColor: document.getElementById("set-bg-color")
  };

  const valueEls = {
    fontSize: document.getElementById("val-font-size"),
    textDensity: document.getElementById("val-density"),
    letterSpacing: document.getElementById("val-letter-spacing"),
    wordSpacing: document.getElementById("val-word-spacing"),
    portraitScale: document.getElementById("val-scale"),
    textOpacity: document.getElementById("val-opacity"),
    brightness: document.getElementById("val-brightness"),
    contrast: document.getElementById("val-contrast")
  };

  const eyeSystem = Eyes.createEyeSystem();
  const cursorSystem = Cursor.createCursorSystem();
  const renderer = Animation.createRenderer(canvas, ctx, eyeSystem, cursorSystem);

  let theme = localStorage.getItem("photo-with-name-theme") || "dark";
  let settings = {
    ...DEFAULT_SETTINGS,
    textColor: theme === "paper" ? "#141413" : "#ededeb",
    bgColor: theme === "paper" ? "#f2f2f2" : "#050506"
  };

  let currentImage = null;
  let activeObjectUrl = null;
  let cachedAnalysis = null;
  let portrait = null;
  let customCalib = null;
  let calib = null;
  let debug = false;
  let settingsOpen = false;
  let nameOpen = false;

  let viewW = 0;
  let viewH = 0;
  let totalTime = 0;
  let revealTime = 0;
  let motionEnvelope = 1;
  let lastNow = performance.now();
  let toastTimer = null;
  let rebuildRaf = 0;

  function showToast(html, autoHideMs = 0) {
    clearTimeout(toastTimer);
    if (!toast) return;
    toast.innerHTML = html;
    toast.hidden = !html;
    if (html && autoHideMs > 0) {
      toastTimer = setTimeout(() => {
        if (!calib || calib.done) showToast("");
      }, autoHideMs);
    }
  }

  function syncControlStates() {
    if (!controls) return;
    const dbgBtn = controls.querySelector('[data-action="debug"]');
    const calBtn = controls.querySelector('[data-action="calibrate"]');
    const setBtn = controls.querySelector('[data-action="settings"]');
    const nameBtn = controls.querySelector('[data-action="name"]');
    if (dbgBtn) dbgBtn.setAttribute("aria-pressed", String(debug));
    if (calBtn) calBtn.setAttribute("aria-pressed", String(Boolean(calib && !calib.done)));
    if (setBtn) setBtn.setAttribute("aria-pressed", String(settingsOpen));
    if (nameBtn) nameBtn.setAttribute("aria-pressed", String(nameOpen));
  }

  function syncSettingsUI() {
    if (welcomeName && document.activeElement !== welcomeName) welcomeName.value = settings.text;
    if (settingEls.text) settingEls.text.value = settings.text;
    if (liveNameInput && document.activeElement !== liveNameInput) liveNameInput.value = settings.text;
    if (settingEls.fontFamily) settingEls.fontFamily.value = settings.fontFamily;
    if (settingEls.fontSize) settingEls.fontSize.value = String(settings.fontSize);
    if (settingEls.textDensity) settingEls.textDensity.value = String(settings.textDensity);
    if (settingEls.letterSpacing) settingEls.letterSpacing.value = String(settings.letterSpacing);
    if (settingEls.wordSpacing) settingEls.wordSpacing.value = String(settings.wordSpacing);
    if (settingEls.portraitScale) settingEls.portraitScale.value = String(settings.portraitScale);
    if (settingEls.textOpacity) settingEls.textOpacity.value = String(settings.textOpacity);
    if (settingEls.brightness) settingEls.brightness.value = String(settings.brightness);
    if (settingEls.contrast) settingEls.contrast.value = String(settings.contrast);
    if (settingEls.textColor) settingEls.textColor.value = settings.textColor;
    if (settingEls.bgColor) settingEls.bgColor.value = settings.bgColor;

    if (valueEls.fontSize) valueEls.fontSize.textContent = `${Number(settings.fontSize).toFixed(1)}px`;
    if (valueEls.textDensity) valueEls.textDensity.textContent = `${Number(settings.textDensity).toFixed(2)}x`;
    if (valueEls.letterSpacing) valueEls.letterSpacing.textContent = `${Number(settings.letterSpacing).toFixed(2)}em`;
    if (valueEls.wordSpacing) valueEls.wordSpacing.textContent = `${Number(settings.wordSpacing).toFixed(2)}x`;
    if (valueEls.portraitScale) valueEls.portraitScale.textContent = `${Number(settings.portraitScale).toFixed(2)}x`;
    if (valueEls.textOpacity) valueEls.textOpacity.textContent = Number(settings.textOpacity).toFixed(2);
    if (valueEls.brightness) {
      const b = Number(settings.brightness);
      valueEls.brightness.textContent = `${b > 0 ? "+" : ""}${b.toFixed(2)}`;
    }
    if (valueEls.contrast) valueEls.contrast.textContent = Number(settings.contrast).toFixed(2);

    const modeBtns = document.querySelectorAll("[data-color-mode]");
    modeBtns.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.colorMode === settings.colorMode));
    });
  }

  function applyThemeVisuals() {
    const bgIsLight = Engine.getColorLuminance(settings.bgColor) > 0.52;
    document.body.dataset.theme = bgIsLight || theme === "paper" ? "paper" : "dark";
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.content = settings.bgColor;
    renderer.buildGrain(ctx);
  }

  function resizeCanvas() {
    viewW = global.innerWidth;
    viewH = global.innerHeight;
    if (viewW <= 0 || viewH <= 0) return;
    const dpr = Math.min(global.devicePixelRatio || 1, viewW < 640 ? 1.5 : 2);

    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = viewW + "px";
    canvas.style.height = viewH + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function rebuildPortrait(needsImageAnalysis) {
    resizeCanvas();
    if (!currentImage || viewW <= 0 || viewH <= 0) return;
    if (needsImageAnalysis || !cachedAnalysis) {
      cachedAnalysis = ImageProcessing.analyzeImage(currentImage, viewW, viewH, settings, customCalib);
    }
    portrait = Engine.buildPortrait(cachedAnalysis, settings, theme);
  }

  function scheduleRebuild(needsImageAnalysis) {
    if (rebuildRaf) cancelAnimationFrame(rebuildRaf);
    rebuildRaf = requestAnimationFrame(() => {
      rebuildRaf = 0;
      rebuildPortrait(needsImageAnalysis);
    });
  }

  function revokeActiveUrl() {
    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
    }
  }

  function releasePreviousImage() {
    revokeActiveUrl();
    if (currentImage) {
      currentImage.onload = null;
      currentImage.onerror = null;
      currentImage.src = "";
      currentImage = null;
    }
    cachedAnalysis = null;
    portrait = null;
  }

  function loadFile(file) {
    if (!file) return;
    const isImageType = file.type ? file.type.startsWith("image/") : /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name || "");
    if (!isImageType) {
      showToast("Please choose a valid image file (JPG, PNG, WebP, or GIF).", 5000);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      showToast("Image exceeds 25 MB limit. Please choose a smaller photograph.", 6000);
      return;
    }

    if (welcomeName && welcome && !welcome.hidden) {
      const entered = Engine.sanitizePhrase(welcomeName.value || settings.text);
      settings.text = entered;
      syncSettingsUI();
    }

    revokeActiveUrl();
    const url = URL.createObjectURL(file);
    activeObjectUrl = url;

    const img = new Image();
    img.onload = () => {
      revokeActiveUrl();
      releasePreviousImage();
      currentImage = img;
      customCalib = null;
      calib = null;
      revealTime = 0;
      if (welcome) welcome.hidden = true;
      if (controls) controls.hidden = false;
      syncControlStates();
      rebuildPortrait(true);
      showToast("Portrait ready. Press <b>N</b> to change text, <b>G</b> for settings, or <b>C</b> to calibrate eyes.", 7000);
    };
    img.onerror = () => {
      revokeActiveUrl();
      showToast("Could not decode that image. Try a JPG, PNG, or WebP photograph.", 5000);
    };
    img.src = url;
  }

  const CALIB_STEPS = [
    "the centre of the eye on the <b>left</b> of the screen",
    "the centre of the eye on the <b>right</b> of the screen",
    "the <b>bottom of the chin</b>"
  ];

  function startCalib() {
    if (!portrait) return;
    setSettingsOpen(false);
    setNameOpen(false);
    calib = { pts: [] };
    revealTime = Engine.REVEAL_SECONDS + 10;
    syncControlStates();
    showToast(`Calibration 1/3: click ${CALIB_STEPS[0]}. <i>(Esc to cancel)</i>`);
  }

  function calibClick(x, y) {
    if (!calib || !portrait) return;
    calib.pts.push([
      (x - portrait.offsetX) / (portrait.cols * portrait.cellW),
      (y - portrait.offsetY) / (portrait.rows * portrait.cellH)
    ]);
    const n = calib.pts.length;
    if (n < 3) {
      showToast(`Calibration ${n + 1}/3: click ${CALIB_STEPS[n]}.`);
      return;
    }

    const [[lx, ly], [rx, ry], [, chinY]] = calib.pts;
    const dx = Math.max(Math.abs(rx - lx), 0.04);
    const eyeY = (ly + ry) * 0.5;
    const chinSpan = Math.max(chinY - eyeY, 0.06);
    const aspect = (currentImage.naturalWidth || currentImage.width || 1) / (currentImage.naturalHeight || currentImage.height || 1);
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const ew = r3(dx * 0.46);
    const eh = r3(Math.max(dx * 0.46 * aspect * 0.42, 0.028));

    customCalib = {
      eyes: [
        { x: r3(lx), y: r3(ly), w: ew, h: eh },
        { x: r3(rx), y: r3(ry), w: ew, h: eh }
      ],
      face: {
        x: r3((lx + rx) * 0.5),
        y: r3(eyeY + chinSpan * 0.25),
        w: r3(dx),
        h: r3(chinSpan * 0.83)
      }
    };

    calib = { done: true };
    rebuildPortrait(true);
    syncControlStates();
    showToast("Calibrated! Eye tracking and blinking updated. <i>Press D to inspect overlay, or click canvas to dismiss.</i>", 6500);
  }

  function toggleTheme() {
    theme = theme === "dark" ? "paper" : "dark";
    localStorage.setItem("photo-with-name-theme", theme);
    settings.bgColor = theme === "paper" ? "#f2f2f2" : "#050506";
    if (settings.textColor === "#ededeb" || settings.textColor === "#141413") {
      settings.textColor = theme === "paper" ? "#141413" : "#ededeb";
    }
    applyThemeVisuals();
    syncSettingsUI();
    rebuildPortrait(false);
  }

  function setSettingsOpen(open) {
    settingsOpen = open;
    if (settingsPanel) settingsPanel.hidden = !open;
    if (open) setNameOpen(false);
    syncControlStates();
  }

  function setNameOpen(open) {
    nameOpen = open;
    if (namePopover) namePopover.hidden = !open;
    if (open) {
      setSettingsOpen(false);
      if (liveNameInput) {
        liveNameInput.value = settings.text;
        liveNameInput.focus();
        liveNameInput.select();
      }
    }
    syncControlStates();
  }

  function toggleDebug() {
    debug = !debug;
    syncControlStates();
  }

  function saveFrame() {
    if (!portrait) return;
    const dataUrl = renderer.exportHighResPNG(portrait, currentImage, viewW, viewH, settings);
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.download = "photo-with-name.png";
    a.href = dataUrl;
    a.click();
    showToast("Saved high-resolution portrait as <b>photo-with-name.png</b>.", 3500);
  }

  function resetSettings() {
    const keepText = settings.text;
    settings = {
      ...DEFAULT_SETTINGS,
      text: keepText || DEFAULT_SETTINGS.text,
      textColor: theme === "paper" ? "#141413" : "#ededeb",
      bgColor: theme === "paper" ? "#f2f2f2" : "#050506"
    };
    applyThemeVisuals();
    syncSettingsUI();
    scheduleRebuild(true);
  }

  function updateTextValue(rawVal) {
    settings.text = rawVal;
    if (welcomeName && document.activeElement !== welcomeName) welcomeName.value = rawVal;
    if (settingEls.text && document.activeElement !== settingEls.text) settingEls.text.value = rawVal;
    if (liveNameInput && document.activeElement !== liveNameInput) liveNameInput.value = rawVal;
    if (currentImage) scheduleRebuild(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const rawDt = (now - lastNow) / 1000;
    lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    if (viewW <= 0 || viewH <= 0) return;

    const targetMotion = calib && !calib.done ? 0 : reduceMotion ? 0.2 : 1;
    motionEnvelope += (targetMotion - motionEnvelope) * (1 - Math.exp(-5 * dt));
    const motion = motionEnvelope;
    totalTime += dt;
    revealTime += dt;

    cursorSystem.update(dt, revealTime, viewH, motion);
    renderer.renderScene(ctx, canvas, {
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
      forExport: false
    });
  }

  // Drag & drop + picker
  global.addEventListener("dragover", (e) => e.preventDefault());
  global.addEventListener("drop", (e) => {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });
  if (picker) {
    picker.addEventListener("change", () => {
      if (picker.files[0]) loadFile(picker.files[0]);
      picker.value = "";
    });
  }

  // Name inputs
  if (welcomeName) {
    welcomeName.addEventListener("input", () => updateTextValue(welcomeName.value));
  }
  if (liveNameInput) {
    liveNameInput.addEventListener("input", () => updateTextValue(liveNameInput.value));
    liveNameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        setNameOpen(false);
      }
    });
  }
  if (nameDoneBtn) {
    nameDoneBtn.addEventListener("click", () => setNameOpen(false));
  }
  if (settingEls.text) {
    settingEls.text.addEventListener("input", () => updateTextValue(settingEls.text.value));
  }

  // Settings listeners
  const geometrySettings = [
    ["fontFamily", false],
    ["fontSize", true],
    ["textDensity", true],
    ["letterSpacing", true],
    ["wordSpacing", false],
    ["portraitScale", true],
    ["textOpacity", false],
    ["brightness", false],
    ["contrast", false]
  ];

  geometrySettings.forEach(([key, needsAnalysis]) => {
    const el = settingEls[key];
    if (!el) return;
    el.addEventListener("input", () => {
      settings[key] = el.type === "range" ? parseFloat(el.value) : el.value;
      syncSettingsUI();
      scheduleRebuild(needsAnalysis || key === "fontFamily");
    });
  });

  if (settingEls.textColor) {
    settingEls.textColor.addEventListener("input", () => {
      settings.textColor = settingEls.textColor.value;
      if (settings.colorMode === "photo") {
        settings.colorMode = "tint";
      }
      syncSettingsUI();
      scheduleRebuild(false);
    });
  }

  if (settingEls.bgColor) {
    settingEls.bgColor.addEventListener("input", () => {
      settings.bgColor = settingEls.bgColor.value;
      applyThemeVisuals();
      syncSettingsUI();
      scheduleRebuild(false);
    });
  }

  document.querySelectorAll("[data-color-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      settings.colorMode = btn.dataset.colorMode;
      syncSettingsUI();
      scheduleRebuild(false);
    });
  });

  if (settingsResetBtn) settingsResetBtn.addEventListener("click", resetSettings);
  if (settingsCloseBtn) settingsCloseBtn.addEventListener("click", () => setSettingsOpen(false));

  // Main toolbar
  if (controls) {
    controls.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === "open" && picker) picker.click();
      else if (action === "name") setNameOpen(!nameOpen);
      else if (action === "calibrate") startCalib();
      else if (action === "theme") toggleTheme();
      else if (action === "replay") revealTime = 0;
      else if (action === "debug") toggleDebug();
      else if (action === "settings") setSettingsOpen(!settingsOpen);
      else if (action === "save") saveFrame();
    });
  }

  // Pointer & keyboard interactions
  global.addEventListener("pointermove", (e) => cursorSystem.onMove(e.clientX, e.clientY));
  document.addEventListener("pointerleave", () => cursorSystem.onLeave());
  global.addEventListener("blur", () => cursorSystem.onLeave());
  global.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest("#welcome, #toast, #controls, #settings-panel, #name-popover")) return;
    if (calib && calib.done) {
      calib = null;
      showToast("");
      syncControlStates();
      return;
    }
    if (calib) {
      calibClick(e.clientX, e.clientY);
      return;
    }
    cursorSystem.onMove(e.clientX, e.clientY);
    cursorSystem.addRipple(e.clientX, e.clientY, revealTime);
  });

  global.addEventListener("keydown", (e) => {
    if (e.target && e.target.matches && e.target.matches("input, textarea, select")) {
      if (e.key === "Escape") {
        setNameOpen(false);
        setSettingsOpen(false);
      }
      return;
    }
    if (!portrait) return;

    const k = e.key.toLowerCase();
    if (k === "o" && picker) picker.click();
    else if (k === "n") {
      e.preventDefault();
      setNameOpen(!nameOpen);
    } else if (k === "c") startCalib();
    else if (k === "t") toggleTheme();
    else if (k === "r") revealTime = 0;
    else if (k === "d") toggleDebug();
    else if (k === "g") setSettingsOpen(!settingsOpen);
    else if (k === "s") saveFrame();
    else if (k === "escape") {
      if (calib) {
        calib = null;
        showToast("");
        syncControlStates();
      }
      setNameOpen(false);
      setSettingsOpen(false);
    }
  });

  let resizeTimer;
  global.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => rebuildPortrait(true), 150);
  });

  applyThemeVisuals();
  syncSettingsUI();
  resizeCanvas();
  if (welcome) welcome.hidden = false;
  requestAnimationFrame(frame);
})(window);
