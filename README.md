# WingRush (FlappyBird)

WingRush is a browser-based arcade game. It uses plain HTML, CSS, and JavaScript.

## Run locally

1. Install Node.js if it is not already available.
2. From the project root, run:

   ```sh
   node server.js
   ```

3. Open <http://127.0.0.1:8080/> in your browser.

The local development server listens only on `127.0.0.1` and is not exposed to
other devices on the network.

## Local server security

- Only `index.html`, `style.css`, `game.js`, `audio.js`, and the explicitly
  allowlisted kingfisher PNG and named coastal WebP assets are served.
- Files outside this public asset allowlist, including hidden files, `.git`
  metadata, and configuration files, are not available over HTTP.
- Request paths are percent-decoded and checked for traversal segments,
  backslashes, and filesystem paths outside the project root.
- Query strings are ignored when resolving an asset path.
- Only `GET` and `HEAD` requests are accepted. Error responses do not disclose
  filesystem paths or internal error details.

## Game reliability

- Game-over retries work from the overlay by mouse or touch; `SPACE` remains a
  keyboard retry. The `P` pause key ignores repeated keydown events while held.
- Pilot and flight-history data are validated on load. Invalid entries are
  discarded or repaired individually so other valid records can be retained.
- Flight logs keep the newest 500 records. Pilot totals and best scores are
  stored separately, so trimming older logs does not lower a pilot's record.
- If browser storage is full, the game attempts to retain fewer recent logs.
  If storage remains unavailable, gameplay continues for the current session
  and the issue is reported in the browser console.

## Responsive design and accessibility

- The game fills the available viewport. Its canvas keeps an 800-unit vertical
  simulation span and adapts its horizontal world width to the viewport; it is
  not a fixed 9:16 canvas. The visible world width is approximately
  `viewportWidth × 800 / viewportHeight`, accounting for the visual viewport.
  CSS sizes the canvas edge-to-edge; the aspect-matched world coordinates map
  to it without distorting the simulation or changing its vertical span.
  Desktop/laptop is edge-to-edge landscape; mobile is
  edge-to-edge portrait with compact HUD/touch controls; tablets use the same
  full-screen camera adapted to their current orientation and dimensions. Menus,
  settings, pilot registry, flight logs, pause, and game-over screens overlay
  the game rather than adding sidebars or a portrait dashboard. Overlays can
  scroll on short screens.
- The game stage accounts for mobile safe areas and visual viewport changes,
  including browser chrome and virtual-keyboard resizing. Browser zoom remains
  available.
- The canvas backing resolution scales up to 2× device pixel ratio. The
  original 450-unit width remains the baseline for gameplay placement and
  obstacle spacing. Pointer input supports touch, mouse, and touchpad clicks
  without handling compatibility events twice.
- The canvas has an accessible description and fallback text; icon controls
  have accessible names, the pilot field has a label, and pilot selection works
  with keyboard controls.
- Interactive elements show a visible keyboard focus indicator. Decorative
  motion is reduced when the operating system requests reduced motion.
- Browser-emulated layout checks covered 320×568, 390×844, 430×932, 768×1024,
  1024×768, 1366×768, 1920×1080, 2560×1440, and 844×390. They verified a
  canvas rectangle at `(0, 0)` with viewport-matching CSS dimensions (within
  0.4 CSS px of fractional viewport rounding) and no document overflow:

  | Viewport | Canvas CSS bounds (x, y, width, height) |
  | --- | --- |
  | 320×568 | 0, 0, 320, 568 |
  | 390×844 | 0, 0, 390.4, 844 |
  | 430×932 | 0, 0, 430.4, 932 |
  | 768×1024 | 0, 0, 768, 1024 |
  | 1024×768 | 0, 0, 1024, 768 |
  | 1366×768 | 0, 0, 1366.4, 768 |
  | 1920×1080 | 0, 0, 1920, 1080 |
  | 2560×1440 | 0, 0, 2560, 1440 |
  | 844×390 | 0, 0, 844, 390.4 |

  Rotation and pointer input were emulated; real Android/iOS devices, physical
  touch hardware, notches, and virtual keyboards have not been verified.

## Kingfisher sprite asset

- The packaged source image is `assets/wingrush_kingfisher_spritesheet.png`.
- It is a 1536×768 RGBA PNG with transparent background and an exact 4-column
  × 2-row grid of eight 384×384 frames. The eight poses face right.
- The game loads the image once and animates the fixed 90×90 logical-pixel
  frames at 120 ms per frame. The existing procedural bird remains the fallback
  if the image cannot be loaded.
- The local server serves it at `/assets/wingrush_kingfisher_spritesheet.png`
  through an exact allowlist entry.

## Full-screen coastal presentation

- The game fills the available viewport on desktop, tablet, and mobile instead
  of placing a narrow portrait card in a desktop shell. Mobile remains
  touch-first with compact HUD spacing and safe-area-aware controls.
- The canvas keeps an 800-unit vertical simulation span and adapts its
  horizontal world width to the viewport. It uses one `GameEngine`, one canvas,
  and the existing set of interactive DOM controls. The portrait world is not
  distorted into landscape; the visible horizontal world expands to fill it.
- With no safe-area inset, the world width is derived from viewport aspect
  ratio: `V_WIDTH = viewportWidth × V_HEIGHT / viewportHeight`, where
  `V_HEIGHT` remains 800 simulation units. The canvas CSS rectangle fills the
  viewport; the world width is the number of horizontal game units visible,
  not a fixed pixel size. `BASE_WORLD_WIDTH` (450) remains the reference for
  the original bird placement and obstacle distances/spacing.
- The coastal art uses cached, orientation-specific landscape and portrait sky,
  cliff, and foreground-rock images, plus shared cloud, lighthouse, ocean,
  wave, vegetation, and stone-pillar textures in `assets/coastal/`. The sky
  images blend into an opaque horizon haze so the separately rendered ocean
  and distant-cliff layers remain visible. Rendering retains procedural
  fallbacks if an image cannot load; static images are loaded once per active
  orientation and reused. The kingfisher spritesheet and its procedural
  fallback remain unchanged.
- The server exposes each coastal image through an exact `/assets/coastal/*.webp`
  allowlist entry with the `image/webp` content type. It remains bound only to
  `127.0.0.1`; it does not serve arbitrary files from the project.
- The physics constants, collision radius, obstacle collision checks, score
  progression, controls, pilot records, and flight history remain in their
  existing code paths. The expanded horizontal view changes the visible world
  width on wide screens; do not describe the game as a fixed 450×800 viewport.
- Browser-emulated checks confirmed full-viewport canvas bounds and no
  document overflow at 320×568, 390×844, 430×932, 768×1024, 1024×768,
  1366×768, 1920×1080, 2560×1440, and 844×390. Active-game screenshots at
  1366×768 and 1920×1080 show the kingfisher, coastal environment, stone
  pillars, and floating HUD. At 2560×1440, active rendering was also confirmed
  with canvas pixel probes for stone, ocean, and cliff colors.
- Start, pause, and resume were exercised; mouse and touch-emulated pointer
  input were dispatched. A controlled browser run with a fixed obstacle gap
  and synthetic Space events passed 12 obstacles; a 1366×768 active-game
  screenshot showed the coastal background, pillars, bird, and floating HUD.
  Less controlled repeated-flap attempts ended at score zero; natural play and
  physical-device input have not been validated.
  Browser emulation does not establish real Android/iOS, physical touch, notch,
  or virtual-keyboard compatibility.

## Step 6C.3 coastal asset verification

- The 13 runtime WebP assets are in `assets/coastal/`: landscape/portrait sky,
  cliffs, and rocks; shared clouds, lighthouse, ocean base and waves,
  vegetation, pillar stone surface, and pillar caps. Their source dimensions
  are validated by the cached image loader before use. The sky images are
  orientation-specific and transition into an opaque horizon haze; coastal
  layers are rendered separately with procedural fallbacks.
- The server returned `200 image/webp` for all 13 exact coastal routes and
  `200 image/png` for the unchanged kingfisher spritesheet. Hidden/private and
  unlisted paths returned `404`; encoded traversal paths returned `403`.
- Browser emulation checked the nine documented viewport sizes. The canvas
  covered each viewport with no document overflow and loaded the matching
  portrait or landscape asset pack. Fractional CSS bounds were up to 0.4 px
  larger than the requested viewport at 390×844, 430×932, 1366×768, and
  844×390; the browser reported no overflow.
- A deliberately blocked landscape-sky request produced the expected
  procedural-fallback warning, and the canvas continued rendering without a
  JavaScript page error. Start, Space, touch-emulated pointer input, pause, and
  resume were exercised; one obstacle rendered with the stone surface and cap
  assets loaded.
- The kingfisher remains a 1536×768 RGBA PNG with its previously recorded
  SHA-256 unchanged. Physical devices and decoded-memory profiling have not
  been tested.
