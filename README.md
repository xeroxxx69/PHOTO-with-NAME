# PHOTO-with-NAME

**YOUR PHOTO. YOUR NAME. ONE LIVING PORTRAIT.**

**PHOTO-with-NAME** is a browser-based interactive portrait application that reconstructs any photograph entirely from repeating instances of your own name or custom phrase. Instead of placing flat text on top of a picture, the rendering engine analyzes pixel luminance, local contrast, and edge structure so the words themselves form the face, hair, shadows, and highlights—looking like the original photograph from a distance while remaining readable word by word up close.

- **Live Website:** https://xeroxxx69.github.io/PHOTO-with-NAME/
- **GitHub Repository:** https://github.com/xeroxxx69/PHOTO-with-NAME

### Overview

- Built with vanilla HTML5, CSS3, and Canvas 2D—no frameworks, external fonts, or build steps required.
- Generates portraits from any name, nickname, or phrase (up to 120 characters, including spaces and punctuation).
- Preserves original photograph aspect ratio and facial details through local-contrast and Sobel edge mapping.
- Includes a close-up scattered-text reveal, subtle breathing and hair motion, cursor spotlight and ripples, automatic and manually calibrated eye tracking with natural blinking, dark and paper themes, and clean high-resolution PNG export.
- Processes photographs 100% locally in your browser without uploading or storing image files.

---

## Table of Contents

- [How to Use the Application](#how-to-use-the-application)
- [Feature Documentation](#feature-documentation)
  - [Controls & Keyboard Shortcuts](#controls--keyboard-shortcuts)
  - [Detailed Feature Guide](#detailed-feature-guide)
- [Privacy & Local Processing](#privacy--local-processing)
- [Run Locally](#run-locally)
- [Technology & Project Structure](#technology--project-structure)
- [Troubleshooting](#troubleshooting)
- [Screenshots & Demonstration](#screenshots--demonstration)
- [Credits & License](#credits--license)

---

## How to Use the Application

1. **Open the PHOTO-with-NAME website**  
   Visit [https://xeroxxx69.github.io/PHOTO-with-NAME/](https://xeroxxx69.github.io/PHOTO-with-NAME/). You will see the dark welcome screen displaying the **NAME OR CUSTOM TEXT** input and the **SELECT A PHOTOGRAPH** button.

2. **Upload a photograph from your device**  
   Click **SELECT A PHOTOGRAPH** to browse your device, or drag and drop any JPG, PNG, WebP, GIF, BMP, or AVIF image (up to 25 MB) anywhere onto the screen.

3. **Enter a name, nickname, or custom phrase**  
   The **NAME OR CUSTOM TEXT** field defaults to `TEXT`. Leave `TEXT` as-is to generate an initial portrait with `TEXT`, or replace it with your own name, nickname, or custom phrase (for example, `ALEX` or `HELLO WORLD`). You can also edit the text live at any time using the **NAME** button (`N`).

4. **Generate the text portrait**  
   As soon as the photograph loads, the welcome overlay closes and the canvas opens in a close-up cinematic zoom. Scattered letters from your text fly into alignment, revealing the portrait built from repeating rows of your name.

5. **Adjust font size, spacing, density, brightness, and contrast**  
   Click **SETTINGS** (or press `G`) to open the **TYPOGRAPHY & RENDER** panel. Fine-tune **Font Size**, **Text Density**, **Letter Spacing**, **Word Spacing**, **Portrait Scale**, **Text Opacity**, **Brightness**, and **Contrast**—every slider updates the portrait in real time.

6. **Customize text and background colors**  
   In **SETTINGS**, choose a **Color Mode** (`PHOTO`, `TINT`, or `SOLID INK`) and adjust the **Text Color** and **Background** color pickers. Selecting a new text color while in `PHOTO` mode automatically switches to `TINT` so your chosen color is immediately visible.

7. **Explore the cinematic animation**  
   Watch the subtle breathing motion in the shoulders and chest, gentle macro camera drift, wind-driven hair strand movement, floating dust motes, and the faint diagonal name-glyph backdrop behind the portrait.

8. **Move the cursor to interact with the portrait and test eye tracking**  
   Move your mouse or pointer across the canvas to cast a soft spotlight with a trailing glow, create sinusoidal character waves near the cursor, and watch the portrait's eyes smoothly follow the pointer while blinking naturally. Click or tap anywhere on the portrait to emit an expanding circular ripple.

9. **Use CALIBRATE if eye positioning needs adjustment**  
   If automatic eye detection does not line up cleanly with your photograph (for example on tilted or off-center faces), click **CALIBRATE** (or press `C`) and click three points when prompted: the center of the left eye, the center of the right eye, and the bottom of the chin.

10. **Change the theme or replay the animation**  
    Click **THEME** (`T`) to switch between the dark obsidian theme and the light paper theme, or click **REPLAY** (`R`) to watch the close-up scattered-text reveal again.

11. **Export the final portrait as a PNG image**  
    Click **SAVE** (or press `S`) to render and download a clean, high-resolution `photo-with-name.png` image without any toolbar or overlay UI.

---

## Feature Documentation

### Controls & Keyboard Shortcuts

| Control | Shortcut | Action |
|---|---|---|
| **PHOTO** | `O` | Open the file picker to load a new photograph (drag & drop is also supported) |
| **NAME** | `N` | Open the compact inline text editor to change the portrait text live (`Enter` / `Esc` to close) |
| **CALIBRATE** | `C` | Start 3-point manual eye and chin calibration (`Esc` to cancel) |
| **THEME** | `T` | Toggle between Dark (`#050506`) and Paper (`#f2f2f2`) themes |
| **REPLAY** | `R` | Replay the cinematic close-up zoom and scattered-text reveal |
| **DEBUG** | `D` | Toggle the diagnostic overlay showing the translucent photo and lime face/eye ellipses |
| **SETTINGS** | `G` | Open or close the **TYPOGRAPHY & RENDER** customization panel |
| **SAVE** | `S` | Export the current portrait as a clean high-resolution `photo-with-name.png` file |

> **Note:** Single-key shortcuts are automatically paused while typing inside any text input or dropdown control.

### Detailed Feature Guide

- **Photograph Upload:** Accepts local image files via the file picker or drag-and-drop anywhere in the window. Validates file type and enforces a 25 MB limit, releasing previous image references and revoking temporary object URLs immediately after decoding.
- **Name & Custom Text Input:** Supports names, nicknames, spaces, punctuation, and symbols up to 120 characters. Editable from the welcome screen, the **NAME** (`N`) popover, or inside **SETTINGS** (`G`).
- **Text-Based Portrait Generation:** Resamples the uploaded photograph onto an offscreen grid sized to preserve the original image aspect ratio without stretching. Each row lays out staggered repetitions of your phrase so vertical stripes are minimized and words remain readable up close.
- **Brightness & Contrast Mapping:** Uses 3%–97% percentile luminance normalization, 5×7 local-mean contrast enhancement, and a Sobel edge detector to keep eyelashes, pupils, nose contours, lips, and hair crisp. User **Brightness** (`-0.40` to `+0.40`), **Contrast** (`0.60` to `1.80`), and **Text Opacity** (`0.20` to `1.00`) adjust tonal balance live.
- **Text Size & Spacing Controls:** Includes **Font Family** (5 monospace, serif, and sans-serif presets), **Font Size** (`5px`–`22px`), **Text Density** (`0.60x`–`1.60x`), **Letter Spacing** (`-0.04em`–`0.40em`), **Word Spacing** (`0.50x`–`4.00x`), and **Portrait Scale** (`0.65x`–`1.35x`). Minimum advance and line-height bounds prevent unreadable character overlap.
- **Color Customization:** Supports three color modes—**PHOTO** (natural photo colors lifted for dark mode or darkened for light backgrounds), **TINT** (photo tones blended with your chosen text color), and **SOLID INK** (monochrome custom text color shaded by luminance)—alongside custom **Text Color** and **Background** color pickers and a **RESET** button.
- **Cinematic Reveal:** Starts zoomed in near the eyes (`1.9x` zoom) with glyphs scattered outward and cycling through letters of your phrase before settling into place as the camera smoothly zooms out.
- **Breathing & Flowing Animation:** Applies sinusoidal breathing to the lower portrait, slow camera drift, coherent wind gusts across outer hair strands, and 4× subpixel flyaway hair wisps rendered with characters from your text. Respects `prefers-reduced-motion: reduce`.
- **Eye Tracking & Blinking:** Estimates left and right eye regions automatically (or uses manual calibration) and shifts sampled iris/pupil brightness and color toward the cursor within bounded sockets while keeping each cell's underlying name character unbroken. Independent randomized blinking includes occasional double blinks.
- **Manual Calibration:** Three-click guided setup (left eye center, right eye center, bottom of chin) for portraits where automatic detection needs refinement.
- **Cursor Spotlight & Ripple Effects:** Exponentially smoothed cursor tracking renders a radial spotlight, 12-step trailing glow, sinusoidal wave distortion around the pointer, and expanding click/tap ripples.
- **Dark & Paper Themes:** Dark theme renders luminous characters with subtle offscreen bloom against `#050506`; Paper theme renders ink-weighted dark typography against `#f2f2f2`. Theme preference is saved in `localStorage`.
- **Debug Mode:** Displays the semi-transparent reference photograph behind the typography alongside lime-colored face and eye region ellipses for verifying alignment and calibration.
- **PNG Export:** Renders a dedicated offscreen frame up to 2800 px on the longest side (scaled 1.5×–3×), omitting all UI panels, toasts, and debug overlays, and downloads it as `photo-with-name.png`.
- **Mobile Responsiveness:** Adapts grid limits, device pixel ratio (`<= 1.5` on narrow screens, `<= 2` on desktop), touch/pointer events, and control bar layout cleanly down to mobile viewports (`390px` wide) without horizontal overflow.

---

## Privacy & Local Processing

- **100% Client-Side Processing:** All image decoding, offscreen pixel sampling, edge detection, animation, and PNG export run entirely inside your web browser.
- **No Uploads or Transmission:** Photographs are read via `URL.createObjectURL(file)` and immediately revoked once decoded (`URL.revokeObjectURL`). No image data or entered text is sent to any server, and the application includes no analytics or tracking scripts.
- **Minimal Local Preference:** Only the active UI theme (`"dark"` or `"paper"`) is stored in `localStorage` under the key `photo-with-name-theme`. Uploaded photographs are never persisted across reloads.

---

## Run Locally

Because **PHOTO-with-NAME** uses plain static HTML, CSS, and JavaScript with no build step or package manager dependencies, you can run it immediately:

1. **Clone the repository:**
   ```bash
   git clone https://github.com/xeroxxx69/PHOTO-with-NAME.git
   cd PHOTO-with-NAME
   ```

2. **Open or serve the folder:**
   - **Option A — Static HTTP server (recommended):**
     ```bash
     # Using Python 3
     python -m http.server 8080
     ```
     Then open `http://localhost:8080/` in your browser.
   - **Option B — Direct file open:**  
     Open [index.html](index.html) directly in a modern desktop or mobile browser.

---

## Technology & Project Structure

**PHOTO-with-NAME** is built solely with standard browser APIs and system fonts—there are **no** third-party JavaScript libraries, CSS frameworks, bundlers, or external asset CDNs.

| File | Role |
|---|---|
| [index.html](index.html) | Application markup, welcome screen, inline name editor, settings drawer, and toolbar controls |
| [styles.css](styles.css) | Dark/paper monospace styling, glass panels, range/color inputs, and responsive mobile rules |
| [src/image-processing.js](src/image-processing.js) | Offscreen Canvas resampling, luminance/local-mean/Sobel edge analysis, backdrop flood-fill, feathering, face/eye estimation, and flyaway sampling |
| [src/name-engine.js](src/name-engine.js) | Row-by-row name placement, spacing/overlap guards, tone/color mapping, and normal/bold draw batching |
| [src/eye-blink.js](src/eye-blink.js) | Bounded binocular gaze smoothing and natural randomized blinking/double-blinking without breaking the word pattern |
| [src/cursor-fx.js](src/cursor-fx.js) | Cursor spotlight, 12-point trailing glow, and expanding click ripple state |
| [src/animation.js](src/animation.js) | `CanvasRenderingContext2D` scene renderer (reveal, breathing, hair gusts, name backdrop, bloom, vignette, grain, debug overlay, high-res PNG export) |
| [src/app.js](src/app.js) | Event lifecycle, file validation, object URL cleanup, `requestAnimationFrame` loop, live settings updates, and keyboard shortcuts |
| [.github/workflows/pages.yml](.github/workflows/pages.yml) | GitHub Actions workflow deploying the static files to GitHub Pages on pushes to `main` |

---

## Troubleshooting

- **Image not uploading**
  - Confirm the file is a supported image format (`JPG`, `PNG`, `WebP`, `GIF`, `BMP`, or `AVIF`) and smaller than **25 MB**.
  - Try selecting the file with **SELECT A PHOTOGRAPH** / **PHOTO** (`O`) if drag-and-drop is blocked by an OS or browser permission setting.

- **Portrait not rendering clearly**
  - Close-up or well-lit head-and-shoulders photographs produce the sharpest results.
  - Open **SETTINGS** (`G`) and slightly increase **Contrast** (e.g., `1.15`–`1.40`), adjust **Brightness**, or lower **Font Size** (`6.0px`–`7.5px`) and increase **Text Density** (`1.15x`–`1.40x`) to capture finer facial details.

- **Text appearing too large or too small**
  - Open **SETTINGS** (`G`) and adjust **Font Size** (`5px`–`22px`), **Text Density**, or **Portrait Scale**. Reset all visual sliders anytime with **RESET**.

- **Eye tracking not aligning**
  - Automatic estimation assumes an upright, roughly centered face. Click **CALIBRATE** (`C`) and click the left eye center, right eye center, and bottom of the chin. Press **DEBUG** (`D`) to visually verify the lime eye ellipses over your photo.

- **Slow animation on low-performance devices**
  - Increase **Font Size** (for example `9px`–`11px`) or slightly reduce **Text Density** (`0.80x`–`0.95x`) to reduce the total number of drawn glyphs per frame.
  - Enabling your operating system's **Reduce motion** preference (`prefers-reduced-motion: reduce`) automatically lowers animation intensity.

- **PNG export not working**
  - Make sure a portrait has finished loading before pressing **SAVE** (`S`).
  - Check whether your browser blocked automatic file downloads or popped up a download permission prompt for the site.

---

## Screenshots & Demonstration

*Screenshots and a live demo GIF will be added here after capturing final showcase media.*

| Welcome Screen | Living Name Portrait (Dark Theme) | Paper Theme & Settings |
|---|---|---|
| *(Screenshot placeholder)* | *(Screenshot placeholder)* | *(Screenshot placeholder)* |

- **Demo GIF:** *(Demo GIF placeholder — to be added)*

---

## Credits & License

- **Author:** [xeroxxx69](https://github.com/xeroxxx69)
- **Architectural Foundation:** Builds upon the canvas architecture and interactive portrait experience of [PHOTO-IN-CODE](https://github.com/xeroxxx69/Photo-In-Code) (MIT License), which was independently adapted from [Animated ASCII Portrait](https://github.com/pranjal-samaiya/animated-ascii-portrait) (MIT License).
- **License:** Distributed under the [MIT License](LICENSE). See [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md) for the dependency audit (zero third-party runtime dependencies).
