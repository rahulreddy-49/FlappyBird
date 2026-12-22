# WingRush Step 6C.4 — Performance & Visual Polish Report

**Generated:** 2026-12-22  
**Project:** `C:\FlappyBird\FlappyBird`  
**Repository:** <https://github.com/rahulreddy-49/FlappyBird>  
**Branch:** `main` (starting commit: `9bdfdb0`)

## Summary

Step 6C.4 fixed the uniform-opacity ocean-wave overlay texture, eliminated
eager procedural fallback canvas allocation (~11.05 MiB saved during normal
play), removed the accidental `#hud` backdrop-blur strip across active
gameplay, fixed `"PLAY AGAIN"` button wrapping on the Game Over overlay,
applied targeted Canvas 2D draw optimizations, and captured active-gameplay
screenshots across all eight target viewports.

All existing gameplay architecture, physics constants, collision detection,
kingfisher spritesheet/timing/fallback, controls, pilot registry, flight
history, and local-server allowlist security remain intact.

## Files Modified and Added

- `assets/coastal/ocean-waves.webp` — rebuilt at exact `2560×640` RGBA
  dimensions with a genuine highlight/foam alpha mask (`81.40%` pixels at
  `alpha = 0`), removing the corrupted uniform `alpha = 58` overlay, top black
  strip, solid bottom brown bar, and rectangular RGB compression artifacts.
- `game.js`:
  - Converted `createCoastalAssets()` to lazy per-asset generation with caching
    so the 5 procedural fallback canvases (~11.05 MiB) are built only if an
    image fails to load (and cached once created, never rebuilt per frame).
  - Updated `drawEnvironmentLayer()` and `Obstacle._drawPillar()` to use the
    lazy fallback getter when `asset.state === 'failed'`.
  - Removed per-particle `shadowBlur = 3` / `shadowColor` in `Particle.draw()`.
  - Replaced per-pillar `shadowBlur = 11` in `Obstacle._drawPillar()` with a
    lightweight offset translucent drop-shadow rectangle (`rgba(28,32,29,0.28)`).
  - Skipped unnecessary `ctx.save()` / `ctx.restore()` calls on unmirrored
    tiles in `ParallaxLayer.draw()`.
  - Moved `ctx.save()` / `ctx.restore()` outside the `foregroundDust` loop
    (1 save/restore pair instead of 24 per frame).
- `style.css`:
  - Overrode `.overlay`'s `background` and `backdrop-filter: blur(3px)` on
    `#hud` (`background: transparent; backdrop-filter: none;`) to remove the
    blurry strip across the top of the sky and upper pillars and eliminate an
    unnecessary full-width blur pass every gameplay frame.
  - Widened `.menu-buttons-row` to `max-width: 340px` and added
    `white-space: nowrap` and tighter horizontal padding on action buttons
    inside it so `"PLAY AGAIN"` renders cleanly on a single line.
- `reports/step-6c-4/*.png` — visual evidence screenshots for all 8 target
  viewports, Game Over checks (`390×844`, `1366×768`), and blocked-asset
  fallback check (`1366×768`).
- `STEP_6C_4_PERFORMANCE_VISUAL_POLISH_REPORT.md` — this report.

`index.html`, `audio.js`, `server.js`, and
`assets/wingrush_kingfisher_spritesheet.png` were not modified.

## Ocean-Wave Transparency Verification

### Root Cause Found

Inspecting the pre-existing `assets/coastal/ocean-waves.webp` revealed:

- Every pixel had uniform partial opacity (`alpha = 58`, `uniq = 1`, `0.00%`
  transparent pixels).
- Compressed file size was `692.7 KB` — the largest asset in the repository.
- Its RGB channel contained severe corruption/artifacts: a black strip at
  `y = 0..27`, a solid brown bar at `y = 545..639` with a tan stripe above it,
  and blocky red, blue, teal, and orange rectangular compression artifacts.
  These created a visible horizontal overlay line across the horizon in wide
  viewports (visible in baseline captures at `2560×1440` and `1366×768`).

### Fix Applied

Rebuilt `assets/coastal/ocean-waves.webp` (`2560×640` RGBA) from the clean,
matching `assets/coastal/ocean-base.webp` artwork using smooth multi-scale
high-pass luminance contrast, saturation filtering for sea-foam crests, warm
specular ripple extraction, smooth right-cliff exclusion, horizon/bottom fades,
and soft left/right edge fades for seamless alternating mirror-tiling. RGB
values of fully transparent (`alpha = 0`) pixels were zeroed to prevent halos
during bilinear scaling and improve WebP compression.

### Programmatic Alpha Verification

| Metric | Before | After |
|---|---:|---:|
| Dimensions | `2560×640` | `2560×640` (preserved) |
| Format / Mode | WebP RGBA | WebP RGBA |
| Compressed file size | `692.7 KB` | `251.0 KB` (`-63.8%`) |
| Alpha min / max | `58` / `58` | `0` / `195` |
| Alpha mean | `58.0` | `11.75` |
| Unique alpha values | `1` | `128` |
| Fully transparent (`alpha == 0`) | `0.00%` | `81.40%` |
| Virtually transparent (`alpha <= 10`) | `0.00%` | `86.40%` |
| Strong foam/highlight (`alpha >= 128`) | `0.00%` | `3.54%` |
| Opaque crest core (`alpha >= 180`) | `0.00%` | `1.34%` |

Vertical profile after rebuild (8 strips):
- `y = 0..80`: `a_mean = 0.0`, `a_max = 0` (completely transparent horizon band)
- `y = 80..160`: `a_mean = 13.4`, `a_max = 195`
- `y = 160..240`: `a_mean = 22.7`, `a_max = 195`
- `y = 240..320`: `a_mean = 26.4`, `a_max = 195`
- `y = 320..400`: `a_mean = 8.3`, `a_max = 195`
- `y = 400..480`: `a_mean = 7.7`, `a_max = 195`
- `y = 480..560`: `a_mean = 12.2`, `a_max = 195`
- `y = 560..640`: `a_mean = 3.2`, `a_max = 194`

Visual inspection over both dark checkerboard and `ocean-base.webp` (with
parallax offset and active in-game rendering across all 8 viewports) confirmed
only wave crests, white sea foam, and sunlit ripples remain visible, the deep
teal ocean base shines through cleanly, and no rectangular texture overlay,
horizon seam, or brown bar remains.

## Image Memory Audit (Decoded RGBA Estimates)

Decoded memory is estimated at `width × height × 4` bytes (RGBA/BGRA backing
surface, which browsers also use for RGB WebP assets once decoded). Values use
binary MiB (`1 MiB = 1,048,576 bytes`).

| Asset | Group | Dimensions | Disk Size | Decoded RGBA |
|---|---|---:|---:|---:|
| `sky-landscape.webp` | Landscape only | `2560×1024` | `154.8 KB` | `10.000 MiB` |
| `cliffs-landscape.webp` | Landscape only | `2560×1024` | `59.5 KB` | `10.000 MiB` |
| `rocks-landscape.webp` | Landscape only | `2560×512` | `231.0 KB` | `5.000 MiB` |
| `sky-portrait.webp` | Portrait only | `1024×1365` | `85.4 KB` | `5.332 MiB` |
| `cliffs-portrait.webp` | Portrait only | `1024×1365` | `29.8 KB` | `5.332 MiB` |
| `rocks-portrait.webp` | Portrait only | `1024×683` | `146.2 KB` | `2.668 MiB` |
| `clouds.webp` | Shared | `2560×1024` | `356.1 KB` | `10.000 MiB` |
| `lighthouse.webp` | Shared | `512×768` | `15.4 KB` | `1.500 MiB` |
| `ocean-base.webp` | Shared | `2560×640` | `305.3 KB` | `6.250 MiB` |
| `ocean-waves.webp` | Shared | `2560×640` | `251.0 KB` | `6.250 MiB` |
| `vegetation.webp` | Shared | `2048×512` | `67.8 KB` | `4.000 MiB` |
| `pillar-stone-surface.webp` | Shared | `512×1024` | `129.8 KB` | `2.000 MiB` |
| `pillar-caps.webp` | Shared | `1024×288` | `116.4 KB` | `1.125 MiB` |
| `wingrush_kingfisher_spritesheet.png` | Shared | `1536×768` | `647.4 KB` | `4.500 MiB` |

### Group Totals

| Category | Files | Disk Size | Decoded RGBA |
|---|---:|---:|---:|
| Landscape-only pack | 3 | `445.3 KB` | `25.000 MiB` |
| Portrait-only pack | 3 | `261.4 KB` | `13.332 MiB` |
| Shared coastal assets | 7 | `1,241.6 KB` | `31.125 MiB` |
| Kingfisher spritesheet | 1 | `647.4 KB` | `4.500 MiB` |
| **Active landscape total** | **11** | **`2,334.3 KB`** | **`60.625 MiB`** |
| **Active portrait total** | **11** | **`2,150.4 KB`** | **`48.957 MiB`** |
| All 14 files combined (never co-loaded) | 14 | `2,595.7 KB` | `73.957 MiB` |

### Procedural Fallback Canvases (Saved in Step 6C.4)

Previously, `createCoastalAssets()` eagerly allocated and rendered 5 offscreen
canvases on startup even when all WebP assets loaded successfully:

- 4 × `900×800×4` (`clouds`, `ocean`, `distantCliffs`, `foregroundCliffs`): `10.986 MiB`
- 1 × `96×160×4` (`stone`): `0.059 MiB`
- **Total saved during normal gameplay:** **`11.045 MiB`** (now generated
  lazily only when an image transitions to `failed`, and cached thereafter).

### Canvas Backing Buffer (`MAX_CANVAS_DPR = 2`)

- Verified programmatically with `deviceScaleFactor = 3` at `1920×1080`:
  canvas backing buffer capped at `2844×1600` (`17.358 MiB` RGBA), not
  `4266×2400`.
- At `390×844` with DPR=2: `739×1600` (`4.510 MiB` RGBA).
- Combined estimated active pixel memory (decoded images + backing canvas @ DPR=2):
  - Landscape 16:9: **`77.98 MiB`** (down from `89.03 MiB`, saving `11.05 MiB`)
  - Portrait `390×844`: **`53.47 MiB`** (down from `64.51 MiB`, saving `11.05 MiB`)

### Loading and Caching Verification

- Confirmed via Playwright network monitoring across all 8 viewports that only
  **11 asset files** load per viewport (3 orientation-specific + 7 shared
  coastal + 1 kingfisher PNG); `0` wrong-orientation assets were requested.
- Confirmed via dynamic resize test (`1280×720` → `390×844`) that switching to
  portrait fetched only the 3 portrait assets (`cliffs-portrait.webp`,
  `rocks-portrait.webp`, `sky-portrait.webp`) while reusing cached shared
  assets. Inactive orientation images are released in
  `updateCoastalAssetOrientation()`.
- No `Image` or `<canvas>` objects are created per frame.
- `image.decoding = 'async'` remains enabled on coastal assets.
- Kingfisher SHA-256 verified unchanged:
  `78e0730b00e744cd6a8338456cc6d4c3d18840827ca1b1edfea6dd6b249cbcb2`.

*Note: Memory figures above are calculated RGBA buffer estimates from verified
image dimensions, not OS/GPU driver profiler readings.*

## Performance Findings

All frame-time timings below were measured in **headless Chromium software
rendering** (not GPU-accelerated hardware browsers):

| Scenario | Avg Frame Time | Est. FPS (Software) | Notes |
|---|---:|---:|---|
| Baseline `1366×768` (Game Over overlay visible) | `168.64 ms` | `5.9` | Before Step 6C.4 changes |
| Post-fix `1366×768` (active gameplay, `#hud` blur removed) | `115.27 ms` | `8.7` | **-31.6%** avg frame time |
| Baseline `1920×1080` (Game Over overlay visible) | `291.51 ms` | `3.4` | Before `#hud` & draw optimizations |
| Post-fix `1920×1080` (active gameplay, `#hud` blur removed) | `279.85 ms` | `3.6` | `maxMs` reduced from `600 ms` to `333.4 ms` |
| Post-fix `320×568` (active gameplay) | `46.52 ms` | `21.5` | Smallest backing buffer (`451×800`) |
| Post-fix `768×1024` (active gameplay) | `147.21 ms` | `6.8` | Software CPU rasterization |
| Post-fix `844×390` (active gameplay) | `163.88 ms` | `6.1` | Wide world (`1731×800` buffer) |
| Post-fix `1024×768` (active gameplay) | `134.02 ms` | `7.5` | `1067×800` buffer |

Because headless Chromium uses CPU rasterization, absolute FPS values are much
lower than on real desktop/mobile GPUs. The relative improvement reflects
eliminating the per-frame `#hud` backdrop blur, per-particle/per-pillar
`shadowBlur`, and redundant `ctx.save()`/`ctx.restore()` calls.

## Viewport Inspection Results (All 8 Required Sizes)

Automated checks confirmed canvas CSS bounds at `(0, 0)` matching the exact
viewport dimensions, zero horizontal or vertical document overflow, exactly 11
loaded assets matching the active orientation, zero JS page errors, and zero
console warnings. Visual inspection was performed on every captured screenshot:

| Viewport | Orientation | CSS Canvas Bounds | Backing Buffer | Overflow (X, Y) | Assets | Evidence |
|---|---|---|---:|---|---:|---|
| `320×568` | Portrait | `(0, 0, 320, 568)` | `451×800` | `false, false` | 11 | [portrait_320x568.png](reports/step-6c-4/portrait_320x568.png) |
| `390×844` | Portrait | `(0, 0, 390, 844)` | `370×800` | `false, false` | 11 | [portrait_390x844.png](reports/step-6c-4/portrait_390x844.png) |
| `768×1024` | Portrait | `(0, 0, 768, 1024)` | `600×800` | `false, false` | 11 | [portrait_768x1024.png](reports/step-6c-4/portrait_768x1024.png) |
| `844×390` | Landscape | `(0, 0, 844, 390)` | `1731×800` | `false, false` | 11 | [landscape_844x390.png](reports/step-6c-4/landscape_844x390.png) |
| `1024×768` | Landscape | `(0, 0, 1024, 768)` | `1067×800` | `false, false` | 11 | [landscape_1024x768.png](reports/step-6c-4/landscape_1024x768.png) |
| `1366×768` | Landscape | `(0, 0, 1366, 768)` | `1423×800` | `false, false` | 11 | [landscape_1366x768.png](reports/step-6c-4/landscape_1366x768.png) |
| `1920×1080` | Landscape | `(0, 0, 1920, 1080)` | `1422×800` | `false, false` | 11 | [landscape_1920x1080.png](reports/step-6c-4/landscape_1920x1080.png) |
| `2560×1440` | Landscape | `(0, 0, 2560, 1440)` | `1422×800` | `false, false` | 11 | [landscape_2560x1440.png](reports/step-6c-4/landscape_2560x1440.png) |

Additional UI & fallback evidence:
- Game Over single-line `"PLAY AGAIN"` verification:
  [portrait_390x844_gameover.png](reports/step-6c-4/portrait_390x844_gameover.png),
  [landscape_1366x768_gameover.png](reports/step-6c-4/landscape_1366x768_gameover.png)
  (`229.5 × 44.2 px` button bounds at `1366×768`).
- Blocked-asset lazy fallback test (`sky-landscape.webp`, `ocean-base.webp`,
  and `pillar-stone-surface.webp` aborted):
  [fallback_test_1366x768.png](reports/step-6c-4/fallback_test_1366x768.png).

### Visual Review Checklist (Manual Inspection of Captured Screenshots)

- **Sky and clouds:** Crisp edge-to-edge sunset sky after removing `#hud`'s
  backdrop blur; no clipping or stretching.
- **Lighthouse placement:** Properly scaled near the right horizon behind the
  foreground layers in both portrait and landscape.
- **Cliff and ocean layering:** Clean depth separation between sky, ocean,
  distant cliffs, lighthouse, rocks, and pillars.
- **Wave transparency:** Ocean base clearly visible; only crisp foam crests
  and sunlit highlights appear above it with zero rectangular haze or bottom
  brown bar.
- **Stone pillar textures:** Mossy stone texture, bevels, caps, and shadow
  render cleanly across all viewports.
- **Kingfisher visibility and animation:** Clearly visible mid-flap against the
  sunset sky with crisp frame edges and particle trail.
- **HUD readability:** High contrast dark-glass pills for `PILOT`, `SCORE`,
  `BEST`, Pause, and Mute; unobstructed top sky strip.
- **No overflow or distortion:** All 8 viewports match exact aspect ratios with
  zero document overflow.

## Verification Results

### Automated Checks

- `node --check game.js` — passed (exit `0`)
- `node --check server.js` — passed (exit `0`)
- `node --check audio.js` — passed (exit `0`)
- `git diff --check` — passed (exit `0`)
- Asset integrity & alpha check (`analyze_assets.py`) — all 14 assets decoded
  with expected dimensions; kingfisher SHA-256 unchanged; `ocean-waves.webp`
  verified at `81.40%` fully transparent (`alpha = 0`).
- HTTP route & security checks — all 18 allowlisted routes returned `200` with
  expected `Content-Type`; `/.git/config`, `/.env`, `/README.md`, and unlisted
  WebP returned `404`; traversal paths returned `403`; malformed encoding
  returned `400`; `POST /` returned `405`.
- Gameplay invariants & collision regression test (Node) — 21/21 passed
  (`BASE_WORLD_WIDTH = 450`, `V_HEIGHT = 800`, `GROUND_HEIGHT = 90`,
  `MAX_CANVAS_DPR = 2`, bird radius/gravity/jump/terminal velocity, obstacle
  width/spacing, kingfisher frame constants, safe gap, top/bottom collision,
  before/past safe checks, and scoring edge condition).
- Playwright lifecycle & control checks:
  - Touch-emulated tap on `#game-canvas`: passed
  - `P` pause, repeated `P` ignored, `P` resume: passed
  - Pause/Resume UI buttons: passed
  - Ground collision → Game Over → `"PLAY AGAIN"` restart → HUD restored: passed
  - Flight history persisted in `localStorage` (`history_len = 1`): passed
  - Blocked-asset fallback (`3` aborted coastal assets → `3` fallback warnings,
    `0` JS errors): passed
  - `deviceScaleFactor = 3` capped at `2×` (`canvasH = 1600`): passed
  - Orientation switch (`1280×720` → `390×844`) loaded only the 3 portrait
    assets: passed

### Manual Visual Checks

- Visually inspected all 8 active-gameplay screenshots, 2 Game Over
  screenshots, the blocked-asset fallback screenshot, and the
  checkerboard/composite before-vs-after wave previews.

## Remaining Limitations (Unchanged Pre-Existing Assets / Scope)

- **Physical-device testing was NOT performed.** All mobile/tablet checks used
  Playwright headless Chromium viewport and touch emulation; real Android/iOS
  hardware, GPU frame pacing, notches, and virtual keyboards remain untested.
- **Decoded memory numbers are calculated RGBA estimates**, not OS/browser
  heap or GPU texture profiler captures.
- **Pre-existing coastal artwork quirks (intentionally left untouched per scope):**
  - `cliffs-landscape.webp` / `cliffs-portrait.webp` contain a bright orange
    sunlit triangle on the smaller left sea stack.
  - `lighthouse.webp` has a faint pale halo around the upper cupola alpha edge.
  - `pillar-stone-surface.webp` shows a visible horizontal tiling seam every
    150 logical units along tall pillars.
  - `rocks-landscape.webp` / `rocks-portrait.webp` and `ocean-base.webp` have
    slight mirror-symmetry seams on alternating tiles when visible.
  - The `#game-canvas:focus-visible` 2px gold outline remains visible after
    clicking `PLAY` (preserved from Step 6C.2 keyboard accessibility rules).
  - The procedural ground band retains its existing diagonal hatch lines.

## Git Review and Publication

- Starting branch: `main` at `9bdfdb0` (clean working tree).
- Only Step 6C.4 files (`assets/coastal/ocean-waves.webp`, `game.js`,
  `style.css`, `reports/step-6c-4/*.png`, and
  `STEP_6C_4_PERFORMANCE_VISUAL_POLISH_REPORT.md`) are staged and committed.
- Commit hash and remote push verification are reported in the final summary
  after committing and pushing to `origin/main`.
