# PHOTO-with-NAME

**YOUR PHOTO. YOUR NAME. ONE LIVING PORTRAIT.**

An interactive typographic portrait engine that reconstructs any photograph entirely from repeating instances of your own name or custom phrase. From a distance, the portrait preserves facial structure, shadows, highlights, and depth; up close, every detail is spelled out by your words.

- **Repository:** https://github.com/xeroxxx69/PHOTO-with-NAME
- **GitHub Pages:** https://xeroxxx69.github.io/PHOTO-with-NAME/

## Features

- **Name-Driven Portrait Engine:** Maps offscreen image luminance, local contrast, and Sobel edge detail into repeating words (`ANKAN ANKAN ANKAN`) while maintaining exact photo aspect ratio and clean word legibility.
- **Full Typographic & Visual Customization:** Adjust name/phrase, font family, font size, letter spacing, word spacing, text density, portrait scale, brightness, contrast, text opacity, color mode (`PHOTO` / `TINT` / `SOLID INK`), text color, and background color in real time.
- **Cinematic Reveal:** Opens on a close-up zoom as scattered glyphs converge and settle into the portrait before smoothly zooming out.
- **Organic Living Motion:** Subtle breathing, macro camera drift, coherent hair strand gusts, and 4× subpixel flyaway wisps made from the user's text.
- **Eye Tracking & Natural Blinking:** Automatic eye-region estimation plus 3-point manual calibration (`C`), bounded binocular cursor tracking, and randomized asymmetric blinking (with double blinks) that keeps the underlying name pattern intact.
- **Interactive Cursor & Atmosphere:** Exponential cursor spotlight, trailing glow, sinusoidal cursor ripples, expanding click ripples, name-glyph animated backdrop with diagonal light beam, 90 floating dust motes, dark-mode bloom, vignette, and film grain.
- **High-Resolution Export:** Exports a clean, UI-free high-DPI portrait (`photo-with-name.png`).
- **100% Local Privacy:** All image decoding and pixel analysis happen entirely in the browser via `URL.createObjectURL` (revoked immediately after decode) with zero uploads or analytics.

## Controls

| Input | Action |
|---|---|
| Welcome screen / **PHOTO** (`O`) / drag & drop | Load a local photograph |
| **NAME** (`N`) | Edit the portrait name or phrase live |
| **CALIBRATE** (`C`) | 3-point eye & chin calibration (`Esc` to cancel) |
| **THEME** (`T`) | Toggle dark / paper theme |
| **REPLAY** (`R`) | Replay the cinematic close-up reveal |
| **DEBUG** (`D`) | Toggle diagnostic face & eye calibration overlay |
| **SETTINGS** (`G`) | Open typography, tone, and color controls |
| **SAVE** (`S`) | Export the generated name portrait as `photo-with-name.png` |

## Run Locally

1. Clone the repository:
   ```bash
   git clone https://github.com/xeroxxx69/PHOTO-with-NAME.git
   ```
2. Open `index.html` in a modern browser or serve the directory with any static HTTP server.

## Credits & Attribution

**PHOTO-with-NAME** builds upon the architectural foundation and visual experience of [PHOTO-IN-CODE](https://github.com/xeroxxx69/Photo-In-Code) (MIT License), which is itself an independent adaptation inspired by [Animated ASCII Portrait](https://github.com/pranjal-samaiya/animated-ascii-portrait).

All code in this repository is distributed under the MIT License; see [LICENSE](./LICENSE) and [THIRD-PARTY-LICENSES.md](./THIRD-PARTY-LICENSES.md).
