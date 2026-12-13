# WingRush Step 6C.3 — Production Coastal Asset Integration Report

**Generated:** 2026-12-13
**Project:** `C:\FlappyBird\FlappyBird`
**Branch:** `main`

## Summary

Thirteen orientation-aware coastal and stone WebP assets are integrated into
the existing canvas renderer. The game caches image loads, checks expected
dimensions, keeps procedural fallbacks, and serves each asset through an exact
localhost-server allowlist entry. The kingfisher PNG and gameplay simulation
settings remain unchanged.

The browser, image-integrity, server-route, and source-syntax checks below
passed. Remaining limitations are listed at the end; in particular, decoded
memory was not profiled and the wave overlay does not use a per-highlight alpha
mask.

## Files and assets

This step changed:

- `game.js` — coastal image registry, orientation-pack loading and release,
  cached image state handling, parallax rendering, separate lighthouse
  rendering, and stone pillar surface/cap rendering. The sky painter has an
  opaque gradient underlay so its horizon haze blends with separately drawn
  sea layers.
- `server.js` — exact `/assets/coastal/<filename>.webp` mappings with
  `image/webp`; existing traversal protection, allowlist behavior, and
  `127.0.0.1` binding remain.
- `README.md` — coastal assets, security routes, and verified results.
- `assets/coastal/` — the following 13 decoded WebP assets:

| Asset | Dimensions | Alpha / use |
|---|---:|---|
| `sky-landscape.webp` | 2560×1024 | Opaque; landscape sky fading visually into horizon haze |
| `sky-portrait.webp` | 1024×1365 | Opaque; portrait sky fading visually into horizon haze |
| `clouds.webp` | 2560×1024 | Alpha, maximum alpha 76 |
| `cliffs-landscape.webp` | 2560×1024 | Alpha |
| `cliffs-portrait.webp` | 1024×1365 | Alpha |
| `lighthouse.webp` | 512×768 | Alpha |
| `ocean-base.webp` | 2560×640 | Alpha with a transparent upper fade |
| `ocean-waves.webp` | 2560×640 | Translucent overlay, alpha 58 |
| `rocks-landscape.webp` | 2560×512 | Alpha |
| `rocks-portrait.webp` | 1024×683 | Alpha |
| `vegetation.webp` | 2048×512 | Alpha |
| `pillar-stone-surface.webp` | 512×1024 | Opaque stone texture |
| `pillar-caps.webp` | 1024×288 | Alpha; two 512×144 cap cells |

The source PNG at `assets/wingrush_kingfisher_spritesheet.png` was verified as
1536×768 RGBA. Its SHA-256 remains
`78e0730b00e744cd6a8338456cc6d4c3d18840827ca1b1edfea6dd6b249cbcb2`.

## Integration behavior

- Landscape viewports load the landscape sky, cliffs, and rocks; portrait
  viewports load their portrait counterparts. Shared clouds, lighthouse,
  ocean, waves, vegetation, and pillar images are cached and reused.
- Images transition through `idle`, `loading`, `ready`, and `failed` states.
  Unexpected dimensions or load failures use existing procedural rendering
  fallbacks and emit a warning rather than preventing play.
- Static imagery remains behind the game objects. The lighthouse is drawn
  independently near the horizon. Pillar imagery changes only appearance; it
  does not supply collision geometry.
- No dependencies were added. `index.html`, `style.css`, and `audio.js` were
  not modified during this step. They remain dirty from earlier work.

## Gameplay invariants checked

Source inspection confirmed the existing values and code paths:

- Bird radius: `18`; gravity: `0.44`; jump force: `-7.6`; terminal velocity: `11`.
- Obstacle width: `75`; initial spacing: `280`.
- Obstacle collision and scoring remain in the existing update path.
- Kingfisher frame size, eight-frame order, 120 ms duration, draw rectangle,
  and procedural fallback remain unchanged.

A controlled browser check placed a test obstacle in a safe gap, exercised the
existing score path (score incremented to 1), and checked both a collision
outside the gap and a safe position within the gap. A separate active-game
render had one obstacle and reported the stone surface and caps as ready. A
pixel comparison with lighthouse drawing enabled versus disabled changed
10,573 pixels in its destination region, confirming it contributes to the
canvas. These controlled checks do not replace extended natural gameplay or
physical-device testing.

## Verification results

### Image integrity

- All 13 coastal files decoded as WebP and matched their expected source
  dimensions.
- Transparent layers reported alpha; opaque sky and pillar-surface assets
  reported fully opaque alpha.
- The kingfisher image remained PNG, 1536×768 RGBA, with the hash above.

### Server

- `GET /`, CSS, JavaScript with a query string, the kingfisher PNG, and all 13
  coastal routes returned `200` with the expected content type.
- `.git/config`, `.env`, `README.md`, and an unlisted WebP returned `404`.
- Encoded traversal requests returned `403`; malformed percent encoding
  returned `400`.
- The listener was observed at `127.0.0.1:8080`.

### Browser viewports

Browser-emulated checks confirmed the matching orientation pack, visible Play
control, and no document overflow at each requested viewport. Canvas CSS
bounds were within 1 CSS pixel of the viewport:

| Viewport | Canvas bounds `(x, y, width, height)` |
|---|---|
| 320×568 | `(0, 0, 320, 568)` |
| 390×844 | `(0, 0, 390.4, 844)` |
| 430×932 | `(0, 0, 430.4, 932)` |
| 768×1024 | `(0, 0, 768, 1024)` |
| 1024×768 | `(0, 0, 1024, 768)` |
| 1366×768 | `(0, 0, 1366.4, 768)` |
| 1920×1080 | `(0, 0, 1920, 1080)` |
| 2560×1440 | `(0, 0, 2560, 1440)` |
| 844×390 | `(0, 0, 844, 390.4)` |

The small fractional excesses are browser viewport rounding; no document
overflow was observed.

### Fallback and interaction

- A browser request for `sky-landscape.webp` was deliberately aborted. The
  renderer logged its expected procedural-fallback warning, the canvas
  continued drawing, and no JavaScript page error occurred. The browser also
  logged the expected failed-resource message for this deliberate abort.
- Start, Space input, mouse-driven UI actions, touch-emulated pointer input,
  pause, resume, and the Play Again restart button were exercised. No
  JavaScript page errors occurred.
- A browser screenshot was captured during active rendering at 1366×768. It
  was reviewed in the browser session and was not saved as a project file.

### Commands

- `node --check game.js` — passed (exit code 0).
- `node --check server.js` — passed (exit code 0).
- `git diff --check` — passed (exit code 0).

## Limitations and deviations

- The wave image is a low-opacity full-surface texture (`alpha=58`), not a
  transparent-between-highlights wave atlas as specified in the approved plan.
  A thresholded highlight-mask attempt introduced visible block artifacts, so
  it was not retained. Re-authoring a clean foam-only alpha layer remains a
  visual follow-up.
- The canvas was within 0.4 CSS pixels of the requested bounds at four
  fractional viewport cases; there was no page overflow.
- The active asset pack's decoded-memory use and frame pacing were not profiled.
  Real Android/iOS, physical touch, and notch behavior were not tested.
- Browser automation used a controlled obstacle state for score/collision
  checks; extended natural play and high-score/history persistence were not
  revalidated in this step.

## Git review and publication

The branch is `main`. The worktree was already dirty before this step: `README.md`,
`game.js`, `index.html`, `server.js`, and `style.css` had earlier changes, with
Step 6B/6C reports and the kingfisher asset untracked. This step also modifies
`README.md`, `game.js`, and `server.js`, so those files contain overlapping
earlier work.

No commit or push was made. Staging those overlapping files as whole files
would include earlier changes, and a safe per-step staging boundary was not
established. All earlier changes and reports were left in place for review.
