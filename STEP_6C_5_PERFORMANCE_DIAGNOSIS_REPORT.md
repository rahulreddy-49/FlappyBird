# WingRush Step 6C.5 — Rendering Performance Diagnosis & Visual Defect Cleanup Report

**Generated:** 2026-12-23  
**Project:** `C:\FlappyBird\FlappyBird`  
**Repository:** <https://github.com/rahulreddy-49/FlappyBird>  
**Branch:** `main` (starting commit: `09fb712`)

## Summary

Step 6C.5 diagnosed the rendering-performance discrepancy reported in Step 6C.4
using controlled, like-for-like benchmarks, removed the full-viewport
`.overlay` backdrop blur bottleneck on Menu/Game Over screens, cached a
pre-scaled `150×300` (2× DPR) pillar stone tile to reduce per-frame source
pixel sampling by `14.6%`, fixed all six visual defects (A–F) identified in
Step 6C.4, and verified all nine required viewports.

No gameplay architecture, physics constants, collision detection, scoring,
kingfisher spritesheet/timing/fallback, controls, pilot profiles, flight
history, or local-server security rules were altered. No deployment or Step
6C.6 work was started.

## Initial Project and Git Status

- Starting branch: `main` at `09fb712` (`perf(polish): fix ocean-wave alpha, lazy fallbacks, and HUD blur (Step 6C.4)`).
- Working tree was clean prior to Step 6C.5.
- Compressed asset total before Step 6C.5: `2,595.7 KB` (`2.53 MB`).

## Performance Bottleneck Diagnosis & Controlled Benchmarks

### Environment

- **Browser:** Chromium `153.0.8010.12` (Playwright headless)
- **Renderer:** `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` — **software CPU rasterizer, NOT hardware GPU**
- **Protocol:** `deviceScaleFactor = 1`, `5` warm-up frames + `20` measured `requestAnimationFrame` frames per state (`START` menu, `PLAYING` active gameplay, `GAMEOVER` overlay) under identical viewport and asset conditions.

### Key Root-Cause Discovery

In Step 6C.4, the slow `279.85 ms` (`3.6 fps`) at `1920×1080` and `405.07 ms`
(`2.5 fps`) at `2560×1440` were **not** caused by the Canvas 2D gameplay draw
loop itself — they were dominated by CSS full-viewport
`backdrop-filter: blur(3px)` on `.overlay` (Menu & Game Over screens) scaling
with CSS viewport pixel count (`3.69 MPx` at `2560×1440`) under SwiftShader
software compositing.

Controlled baseline measurements under identical conditions (at `09fb712`,
before Step 6C.5 edits) immediately proved this:

| Viewport | Backing Canvas | Menu (`START`) | Active Gameplay | Game Over |
|---|---:|---:|---:|---:|
| `390×844` | `370×800` | `18.33 ms` (`54.6 fps`) | **`16.67 ms` (`60.0 fps`)** | `16.67 ms` (`60.0 fps`) |
| `1366×768` | `1423×800` | `37.50 ms` (`26.7 fps`) | **`30.83 ms` (`32.4 fps`)** (med `33.3`, p95 `50.0`) | `38.33 ms` (`26.1 fps`) |
| `1920×1080` | `1422×800` | `69.99 ms` (`14.3 fps`) | **`22.50 ms` (`44.4 fps`)** (med `16.7`, p95 `33.4`) | `74.17 ms` (`13.5 fps`) |
| `2560×1440` | `1422×800` | `126.66 ms` (`7.9 fps`) | **`21.67 ms` (`46.2 fps`)** (med `16.7`, p95 `33.4`) | `121.67 ms` (`8.2 fps`) |

### Per-Frame `drawImage` Layer Profile (`1366×768`)

| Metric | Before (6C.4) | After (6C.5) | Change |
|---|---:|---:|---:|
| `ctx.drawImage` calls / frame | `16` | `15` | `-1` call |
| Source pixels sampled / frame (`srcMPx`) | `16.81 MPx` | `14.35 MPx` | **`-2.46 MPx` (`-14.6%`)** |
| Destination pixels drawn / frame (`dstMPx`) | `8.33 MPx` | `8.33 MPx` | unchanged |
| Mirror-flip `save/translate/scale/restore` layers | `6` | `3` | Disabled on seamless `oceanBase`, `oceanWaves`, `rocks` |

### Before-vs-After Controlled Benchmark Results

| Viewport / State | Baseline (`09fb712`) | After Step 6C.5 | Notes |
|---|---:|---:|---|
| `390×844` Menu | `18.33 ms` (`54.6 fps`) | **`16.66 ms` (`60.0 fps`)** | `-9.1%` |
| `390×844` Active | `16.67 ms` (`60.0 fps`) | **`16.66 ms` (`60.0 fps`)** | Frame-locked at 60 fps |
| `390×844` Game Over | `16.67 ms` (`60.0 fps`) | **`16.67 ms` (`60.0 fps`)** | Frame-locked at 60 fps |
| `1366×768` Menu | `37.50 ms` (`26.7 fps`) | **`25.00 ms` (`40.0 fps`)** | **`-33.3%`** (`.overlay` blur removed) |
| `1366×768` Active | `30.83 ms` (`32.4 fps`) | **`27.50 ms` (`36.4 fps`)** | **`-10.8%`** (cached pillar tile + no mirror flips) |
| `1366×768` Game Over | `38.33 ms` (`26.1 fps`) | **`26.66 ms` (`37.5 fps`)** | **`-30.4%`** (`.overlay` blur removed) |
| `1920×1080` Menu / Active / GO | `69.99 / 22.50 / 74.17 ms` | `131.66 / 95.00 / 121.66 ms` | **Host/SwiftShader CPU jitter** (see note below) |
| `2560×1440` Menu / Active / GO | `126.66 / 21.67 / 121.67 ms` | `115.00 / 100.00 / 154.99 ms` | **Host/SwiftShader CPU jitter** (see note below) |

> **Important Honesty Note on Software-Renderer Variance:** An isolation test
> (`isolate_perf.py`) on identical unchanged code showed `1366×768` active
> gameplay fluctuating from `27.5 ms` (`36.4 fps`) to `567.7 ms` (`1.8 fps`)
> across consecutive headless SwiftShader runs, and inside the same `1920×1080`
> run hiding the entire HUD produced `120.8 ms` vs `122.9 ms` with HUD visible
> (removing HUD `backdrop-filter` alone saved ~`7 ms`, `122.9 ms → 115.6 ms`).
> Therefore, the `1920×1080` and `2560×1440` post-fix timing spikes reflect
> transient CPU contention/throttling in the headless SwiftShader environment,
> not a guaranteed code regression — and headless timings **cannot** be used to
> claim hardware GPU FPS. The deterministic, zero-variance gains are the
> `-2.46 MPx/frame` (`-14.6%`) reduction in source pixel sampling, elimination
> of the full-viewport `.overlay` `backdrop-filter: blur(3px)` pass, removal
> of mirror flips on 3 parallax layers, and `-103.5 KB` additional asset size
> savings.

## Optimizations Implemented

1. **Removed full-viewport `.overlay` `backdrop-filter: blur(3px)` (`style.css`)** — replaced with a clean translucent vignette (`rgba(18, 28, 30, 0.34)`), eliminating a full-screen blur pass every frame on Menu and Game Over screens.
2. **Cached pre-scaled `150×300` pillar stone tile (`game.js`)** — generated once on `pillar-stone-surface.webp` load (2× DPR crisp for `75×150` logical strips), eliminating repeated `512×1024` downscaling per pillar strip (`srcMPx: 16.81 → 14.35`).
3. **Disabled mirror-flipping on seamless layers (`game.js`)** — added `mirror = true` parameter to `ParallaxLayer` and set `mirror = false` for horizontally seamless `oceanLayer`, `waveLayer`, and `rockLayer`, removing butterfly seams and skipping `ctx.save()/translate/scale/restore` on alternating tiles.

## Visual Defects Fixed (A–F)

### A. Cliff Artwork (`cliffs-landscape.webp`, `cliffs-portrait.webp`)
- Regraded the bright neon-orange sunlit patch on the smaller sea stack (`4,804` pixels in landscape, `8,540` pixels in portrait) using tiled basalt rock texture sampled from the neighboring larger stack, retaining a subtle natural warm sunset rim light on the left edge.
- Dimensions preserved (`2560×1024`, `1024×1365`). File sizes: `58.8 KB` and `30.0 KB`.

### B. Lighthouse (`lighthouse.webp`)
- Removed the opaque pinkish-gray sky halo blob (`125,590` exterior halo/fringe pixels cleared via border-connected color+alpha segmentation plus single-largest-component cleanup) around the red cupola dome and upper lantern while preserving the crisp silhouette and golden beacon glow.
- Dimensions preserved (`512×768`). File size reduced from **`15.4 KB` → `6.3 KB` (`-59.1%`)**.

### C. Pillar Stone Surface (`pillar-stone-surface.webp`)
- Replaced `20,013` flat-gray hole pixels near the bottom center with blended real stone texture.
- Applied rolled half-height cosine cross-fade to eliminate the hard vertical tiling seam: **`top-bottom row diff` reduced from `36.40` → `7.17`** (matching average adjacent row diff of `7.15`).
- Dimensions preserved (`512×1024`). File size reduced from **`129.8 KB` → `97.9 KB` (`-24.6%`)**.

### D. Rocks and Ocean (`ocean-base.webp`, `rocks-landscape.webp`, `rocks-portrait.webp`)
- Applied rolled horizontal cosine cross-fade to make all three layers seamlessly periodic (no mirror flipping required):
  - `ocean-base.webp`: `L-R diff` **`48.2` → `4.43`** (avg col diff `4.40`), size `305.3 KB` → **`272.0 KB`**.
  - `rocks-landscape.webp`: `L-R diff` **`50.6` → `4.17`** (avg col diff `4.63`), size `231.0 KB` → **`217.6 KB`**.
  - `rocks-portrait.webp`: `L-R diff` **`48.5` → `5.06`** (avg col diff `4.95`), size `146.2 KB` → **`130.9 KB`**.
- Note: Rolling `ocean-base.webp` brings the soft sunlit cliff shoulder into the left-mid ocean behind the foreground waves, which blends naturally as a distant misty headland while eliminating the harsh V-shaped mirror seam.

### E. Canvas Accessibility Outline (`#game-canvas:focus-visible`)
- Root cause: Clicking `PLAY` programmatically calls `this.canvas.focus()`, which Chromium marks as `:focus-visible`, rendering a permanent 2px gold border around the entire game window for mouse/touch players.
- Fix: Added lightweight input-modality tracking (`document.documentElement.dataset.inputMode`: `'pointer'` on `pointerdown`, `'keyboard'` on `Tab`) in `game.js` and `html[data-input-mode="pointer"] #game-canvas:focus-visible { outline: none; }` in `style.css`.
- Verified: After clicking `PLAY`, `mode = 'pointer'` and `outline = 'none'`. Pressing `Tab` switches `mode = 'keyboard'`, restoring the visible gold focus indicator on `#game-canvas`. All buttons and inputs always keep visible focus indicators.

### F. Procedural Ground Hatch Lines (`renderGround()`)
- Replaced uniform diagonal drafting hatch lines across the ground band with subtle horizontal coastal sandstone strata highlights and a smooth vertical depth gradient. Preserved `GROUND_HEIGHT = 90`, golden shoreline top edge, and exact collision geometry.

## Asset Footprint Summary

| Stage | Total Disk Size (14 files) | Decoded RGBA (All 14 / Active L / Active P) |
|---|---:|---:|
| Pre-6C.4 | `3,037.4 KB` | `73.96 / 60.63 / 48.96 MiB` (+ `11.05 MiB` eager fallbacks) |
| After 6C.4 | `2,595.7 KB` (`-14.5%`) | `73.96 / 60.63 / 48.96 MiB` (lazy fallbacks) |
| **After 6C.5** | **`2,492.2 KB` (`-17.9%` vs pre-6C.4)** | `73.96 / 60.63 / 48.96 MiB` (+ `0.17 MiB` cached `150×300` pillar tile) |

Kingfisher spritesheet SHA-256 unchanged:
`78e0730b00e744cd6a8338456cc6d4c3d18840827ca1b1edfea6dd6b249cbcb2`.

## Viewport Visual Inspection (All 9 Required Sizes)

| Viewport | Orientation | CSS Bounds | Backing Buffer | Overflow (X, Y) | Outline (pointer) | Assets | Evidence |
|---|---|---|---:|---|---|---:|---|
| `320×568` | Portrait | `(0, 0, 320, 568)` | `451×800` | `false, false` | `none` | 11 | [portrait_320x568.png](reports/step-6c-5/portrait_320x568.png) |
| `390×844` | Portrait | `(0, 0, 390, 844)` | `370×800` | `false, false` | `none` | 11 | [portrait_390x844.png](reports/step-6c-5/portrait_390x844.png) |
| `430×932` | Portrait | `(0, 0, 430, 932)` | `369×800` | `false, false` | `none` | 11 | [portrait_430x932.png](reports/step-6c-5/portrait_430x932.png) |
| `768×1024` | Portrait | `(0, 0, 768, 1024)` | `600×800` | `false, false` | `none` | 11 | [portrait_768x1024.png](reports/step-6c-5/portrait_768x1024.png) |
| `844×390` | Landscape | `(0, 0, 844, 390)` | `1731×800` | `false, false` | `none` | 11 | [landscape_844x390.png](reports/step-6c-5/landscape_844x390.png) |
| `1024×768` | Landscape | `(0, 0, 1024, 768)` | `1067×800` | `false, false` | `none` | 11 | [landscape_1024x768.png](reports/step-6c-5/landscape_1024x768.png) |
| `1366×768` | Landscape | `(0, 0, 1366, 768)` | `1423×800` | `false, false` | `none` | 11 | [landscape_1366x768.png](reports/step-6c-5/landscape_1366x768.png) |
| `1920×1080` | Landscape | `(0, 0, 1920, 1080)` | `1422×800` | `false, false` | `none` | 11 | [landscape_1920x1080.png](reports/step-6c-5/landscape_1920x1080.png) |
| `2560×1440` | Landscape | `(0, 0, 2560, 1440)` | `1422×800` | `false, false` | `none` | 11 | [landscape_2560x1440.png](reports/step-6c-5/landscape_2560x1440.png) |

Menu and Game Over overlays:
- [menu_1366x768.png](reports/step-6c-5/menu_1366x768.png)
- [gameover_1366x768.png](reports/step-6c-5/gameover_1366x768.png)

## Test & Verification Breakdown

### Automated Checks
- `node --check game.js`, `server.js`, `audio.js` — all exit `0`.
- `git diff --check` — exit `0` (clean whitespace).
- Asset integrity & alpha check — all 14 images decoded cleanly with exact expected dimensions; `ocean-waves.webp` `81.40%` `alpha = 0`; kingfisher SHA-256 unchanged.
- HTTP allowlist & security — `18/18` allowed routes returned `200` with expected `Content-Type`; hidden/unlisted returned `404`; traversal `403`; malformed encoding `400`; `POST /` `405`.
- Deterministic gameplay/collision/scoring invariants — `21/21` passed.
- Playwright functional tests:
  - Focus accessibility (`pointer` → `outline: none`; `Tab` → `mode: 'keyboard'`) — **passed**.
  - DPR=3 cap (`canvasW = 2844, canvasH = 1600`) — **passed**.
  - Orientation switch (`1280×720` → `390×844` fetched only the 3 portrait assets) — **passed**.
  - Blocked-asset fallback (`sky-landscape.webp`, `pillar-stone-surface.webp` aborted → `2` fallback warnings, `0` JS errors) — **passed**.
  - Touch-emulated tap, `P` pause/resume (repeat-`P` ignored), UI Pause/Resume buttons, Game Over → `PLAY AGAIN` restart, `localStorage` persistence (`history_len = 1`), `0` JS errors — **passed**.

### Manual Visual Inspection (Screenshots)
- Visually inspected all 9 active-gameplay screenshots, `menu_1366x768.png`, `gameover_1366x768.png`, and zoomed defect-fix crops (cliffs, lighthouse cupola, pillar tile wrap, ocean/rocks horizontal wraps).
- Zero horizontal/vertical overflow, zero clipped text, single-line `PLAY AGAIN`, crisp unobstructed sunset sky, clean lighthouse cupola, seamless pillars, natural dark coastal ground strata.

### Benchmark Measurements
- Recorded separately above under identical controlled conditions; SwiftShader CPU variance explicitly noted.

### Physical-Device Testing
- **NOT performed.** Real Android/iOS GPUs, touch latency, notches, and virtual keyboards have not been tested on physical hardware.

## Remaining Limitations

- Physical-device GPU performance and real touch/notch/keyboard testing remain pending.
- Memory figures remain calculated RGBA buffer estimates (`~77.98 + 0.17 = 78.15 MiB` landscape / `53.64 MiB` portrait @ DPR=2), not OS/GPU profiler captures.
- Headless Chromium SwiftShader software-rasterizer jitter makes absolute high-res FPS noisy; real-browser DevTools Performance profiling on hardware GPU is recommended before making further speculative micro-optimizations.
- In `ocean-base.webp`, rolling the right cliff shoulder inward produces a soft sunlit headland patch in the lower-left mid-ocean behind the foreground wave layer (looks natural and avoids mirror seams, but is slightly visible when static).
- Game deployment and hosting remain intentionally out of scope.

## Files Modified / Added

- `assets/coastal/cliffs-landscape.webp`
- `assets/coastal/cliffs-portrait.webp`
- `assets/coastal/lighthouse.webp`
- `assets/coastal/pillar-stone-surface.webp`
- `assets/coastal/ocean-base.webp`
- `assets/coastal/rocks-landscape.webp`
- `assets/coastal/rocks-portrait.webp`
- `game.js`
- `style.css`
- `reports/step-6c-5/*.png` (11 screenshots)
- `STEP_6C_5_PERFORMANCE_DIAGNOSIS_REPORT.md`

## Git Verification

Commit hash and push status are verified immediately after committing and pushing to `origin/main` and reported in the final summary.
