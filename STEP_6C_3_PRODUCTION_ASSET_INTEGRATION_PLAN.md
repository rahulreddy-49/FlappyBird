# WingRush Step 6C.3 — Production Coastal Asset Integration Plan

**Status:** Planning only — no source code or image assets were changed.  
**Project branch:** `main`  
**Implementation approval:** Pending review.

## 1. Current architecture findings

- The game uses one `GameEngine`, one `#game-canvas`, and one 2D canvas renderer. The simulation remains 800 logical units tall; `V_WIDTH` is recalculated from the visual viewport, so the visible horizontal world expands or contracts with the viewport. `BASE_WORLD_WIDTH` remains 450 for gameplay placement and spacing references. See [game.js](./game.js#L9) and [game.js](./game.js#L857).
- `ParallaxLayer` scrolls and repeats a canvas image horizontally. At present, it treats the source image's pixel dimensions as logical dimensions and draws at native size. Production raster assets therefore need explicit logical tile dimensions and scaling rather than being passed directly to the current constructor. See [game.js](./game.js#L211).
- `createCoastalAssets()` creates 900×800 in-memory cloud, ocean, distant-cliff, foreground-cliff canvases, plus a 96×160 stone texture. These are reused, but the art is procedurally drawn rather than photographic or hand-painted. See [game.js](./game.js#L402).
- The current draw sequence paints the sky and parallax layers, obstacles, particles/text, the bird, ambient dust, and ground. Production background layers can replace the procedural background textures while leaving obstacle and bird simulation code intact. See [game.js](./game.js#L1465).
- Pillars are drawn by `Obstacle`; their current 75-unit width, collision methods, gap, and cap geometry are independent of their procedural stone fill and cap styling. The future asset integration should replace only the visual texture sources used by `_drawPillar()`. See [game.js](./game.js#L573).
- The kingfisher is already a cached 1536×768 RGBA PNG: eight 384×384 frames in a 4×2 grid. It has a procedural fallback and must remain unchanged. The only packaged image currently found is [wingrush_kingfisher_spritesheet.png](./assets/wingrush_kingfisher_spritesheet.png).
- [server.js](./server.js) serves exact paths from `PUBLIC_ASSETS`, including the kingfisher sheet, and binds to `127.0.0.1`. New assets must be added as individual allowlist entries; the assets directory must not be exposed as a directory or wildcard.
- [README.md](./README.md) and [STEP_6C_2_RESPONSIVE_LAYOUT_IMPLEMENTATION_REPORT.md](./STEP_6C_2_RESPONSIVE_LAYOUT_IMPLEMENTATION_REPORT.md) describe the full-screen adaptive canvas and the currently procedural coast. The Step 6B.3 integration and asset reports also document the kingfisher behavior and asset integrity.

## 2. Visual differences from the reference

The supplied gameplay and coastal images are art-direction references, not runtime assets. The full gameplay screenshot must not be installed as a single background: it would bake the bird, obstacles, HUD, and scene into one non-reusable image and conflict with gameplay rendering.

Compared with the reference:

- The current golden-hour sky and sun are gradients; the image lacks detailed, naturally lit clouds.
- The ocean uses a gradient and repeated short procedural strokes rather than textured waves, foam, and a coherent sun reflection.
- Cliffs are simple polygon silhouettes. There is no lighthouse.
- The foreground cliff and ground are coarse procedural shapes without the reference's detailed rock strata and vegetation.
- Pillar bodies and caps use a small generated texture and gradients rather than clearly weathered stone with natural surface detail.
- The kingfisher is already represented by the supplied animated sprite sheet and should not be replaced or baked into environmental art.

The separate coastal, wave, lighthouse, rock, and pillar references should guide new, separately authored assets. The pillar reference's visible neutral-gray surround is not evidence of transparency; any production pillar-cap art used as an overlay must have a verified alpha channel.

## 3. Exact production asset requirements

All paths below are proposed project-relative filenames. Use original artwork authored for WingRush; do not copy the full gameplay screenshot or use external runtime URLs. Use sRGB WebP, with alpha-capable WebP for transparent layers and opaque WebP for full-bleed backgrounds. Source pixel dimensions and logical dimensions are distinct: the game continues to draw in logical world units.

| Filename | Source size | Logical placement / tile | Format and transparency | Focal point and content |
|---|---:|---|---|---|
| `assets/coastal/sky-landscape.webp` | 2560×1024 | 2000×800, full-height landscape tile | Opaque WebP; no alpha | Golden-hour sky with restrained sun glow in the right-center, clear central play lane, low-contrast tile edges. At the widest tested landscape ratio, the 2000-unit tile covers the visible world without stretching. |
| `assets/coastal/sky-portrait.webp` | 1024×1365 | 600×800, full-height portrait tile | Opaque WebP; no alpha | Same time of day and color continuity; sun placed toward upper-right but within a portrait-safe crop. Keep the center play lane quiet. |
| `assets/coastal/clouds.webp` | 2560×1024 | 2000×800; repeatable horizontal tile | Alpha WebP; transparent sky between cloud forms | Sparse, softly lit cloud groups concentrated above the horizon; seamless left/right edges and low visual contrast behind the bird. Shared across orientations with center-safe composition. |
| `assets/coastal/cliffs-landscape.webp` | 2560×1024 | 2000×800 | Alpha WebP | Distant coastal ridge occupying approximately y=430–670 logical units; detailed but hazy, with open space around the bird and obstacle lane. Seamless horizontal edges. |
| `assets/coastal/cliffs-portrait.webp` | 1024×1365 | 600×800 | Alpha WebP | Portrait-specific cliff silhouette at approximately y=430–670; preserve a visible sea horizon and central flight lane without stretching the landscape art. |
| `assets/coastal/lighthouse.webp` | 512×768 | 160×240 maximum; position separately per orientation | Alpha WebP; transparent surround | Separate lighthouse silhouette/detail layer on a distant cliff, near the horizon and away from the bird's typical central path. Do not bake it into the sky or cliff tile. |
| `assets/coastal/ocean-base.webp` | 2560×640 | 2000×500, positioned from about y=300 to y=800 | Alpha WebP with transparent upper fade | Deep-to-warm sea color, horizon haze, and broad sun reflection. The fade must blend into the cliff/horizon layers without a hard rectangular edge. |
| `assets/coastal/ocean-waves.webp` | 2560×640 | 2000×500, same ocean placement | Alpha WebP; transparent between wave/foam highlights | Fine, realistic wave crests and sparse foam highlights. Low contrast near the flight lane; repeatable edges; no moving per-frame image slicing. |
| `assets/coastal/rocks-landscape.webp` | 2560×512 | 2000×400, lower scene around y=400–800 | Alpha WebP | Detailed rocky shoreline at the lower edge and corners; keep most of the central flight corridor transparent. Seamless edges if tiled. |
| `assets/coastal/rocks-portrait.webp` | 1024×683 | 600×400, lower scene around y=400–800 | Alpha WebP | Portrait-specific framing of lower-edge rock forms; preserve the central flight corridor. |
| `assets/coastal/vegetation.webp` | 2048×512 | 1600×400, lower scene around y=400–800 | Alpha WebP | Sparse grasses and coastal plants anchored to the bottom/corners. Use the same asset in both orientations only if its crop remains safe; otherwise provide a 1024×683 portrait variant at 600×400 logical units. |
| `assets/coastal/pillar-stone-surface.webp` | 512×1024 | Repeated vertically into the existing 75-unit-wide pillar body | Opaque, vertically seamless WebP | Weathered, naturally varied stone with readable detail at the narrow pillar width. Avoid obvious repeated seams or high-contrast markings that distract from collision boundaries. |
| `assets/coastal/pillar-caps.webp` | 1024×288 atlas | Two 512×144 cells, mapped to the existing cap dimensions | Alpha WebP; transparent outside stone silhouettes | Separate top and bottom weathered cap faces, including chipped edges and subtle light/shadow. Keep the existing 85×24 logical cap bounds unless separately approved. |

### Art and alpha acceptance

- Environment layers must align to the same golden-hour horizon and lighting direction.
- For alpha layers, verify transparent corners/background in the delivered file; do not infer transparency from a gray checkerboard or neutral-looking preview.
- Landscape and portrait assets must be composed for their own framing. Do not distort the kingfisher, cliffs, lighthouse, rocks, or pillars to force-fit a different aspect ratio.
- Keep the horizon and lighthouse within center-safe areas so viewport cropping does not remove them at 1024×768 or 844×390.
- A transparent asset's nominal canvas may include empty pixels, but the visible art must remain within its documented logical placement.

## 4. Desktop versus mobile asset strategy

- **Landscape viewports:** select `sky-landscape`, `cliffs-landscape`, and `rocks-landscape`; use shared clouds, lighthouse, ocean, waves, vegetation, and pillar textures. The landscape environment tile is 2000×800 logical units, which covers the widest tested landscape world width (approximately 1731 units at 844×390) without stretching.
- **Portrait viewports:** select `sky-portrait`, `cliffs-portrait`, and `rocks-portrait`; retain the shared layers only where their framing is safe. A 600×800 logical tile covers the widest current portrait test world (600 units at 768×1024). Narrower portrait views use a centered crop.
- **Tablet:** choose art by current orientation, not a device label. Re-evaluate the selected pack on visual-viewport resize and orientation changes already handled by the engine. Landscape tablets use landscape artwork; portrait tablets use portrait artwork.
- **Composition:** select the orientation pack based on `V_WIDTH / V_HEIGHT` (landscape when the viewport is landscape, portrait otherwise). Keep the simulation's 800-unit height and adaptive world width; the art must crop/cover within its designed tile, not modify camera or physics behavior.
- Load only the active orientation-specific variants where practical. Do not load both complete packs unnecessarily on a low-memory mobile device.

## 5. Rendering, parallax, and loading integration plan

### Layer order

1. Fill the canvas with the existing procedural sky fallback.
2. Draw the selected sky background.
3. Draw clouds at the slowest parallax.
4. Draw distant cliffs, then the separate lighthouse at the horizon.
5. Draw ocean base and wave/reflection overlays.
6. Draw lower rocks and vegetation behind gameplay objects, limited to the lower scene/edges so they do not obscure the flight lane.
7. Draw existing obstacles and their stone body/cap artwork without changing bounds or collision calculations.
8. Draw the existing particles, floating text, kingfisher, ambient dust, and ground/collision visuals in their existing roles.

Use the existing layer speeds as initial visual values: clouds about `0.025`, ocean about `0.035`, cliffs/lighthouse about `0.12`, and foreground about `0.32`. Calibrate only for visual depth; do not couple layer motion to bird physics, obstacle speed, spacing, scoring, or collision.

### Integration mechanics

- Extend the parallax layer representation to take explicit `logicalWidth`, `logicalHeight`, position, and parallax factor. Scale a loaded image into that logical rectangle and wrap it at the tile boundary; do not use `image.width` as a world-unit measurement.
- Keep the 450×800 reference baseline, viewport-derived `V_WIDTH`, 800-unit `V_HEIGHT`, `GROUND_HEIGHT`, obstacle width/gap, bird radius/physics, scoring, and update loop unchanged.
- Keep environmental image references in a small shared asset registry. Load each image once; represent pending/ready/failed state explicitly and do not decode, slice, or allocate canvases every frame.
- Until assets are ready, and if an image fails to load, retain the current procedural coast and pillar drawing as the visible fallback. A failed decorative layer must not block gameplay or blank the canvas.
- Preserve the current kingfisher loader, eight-frame order, 120 ms timing, draw rectangle, rotation, and procedural fallback.
- In `server.js`, add one explicit `PUBLIC_ASSETS` mapping per exact `/assets/coastal/<filename>` URL with `contentType: 'image/webp'`. Keep the existing kingfisher PNG entry, localhost binding, path checks, and GET/HEAD behavior. Do not add a directory route or a broad `/assets/*` rule.

## 6. Performance considerations

- Treat the listed dimensions as source/master targets, not permission to load every layer at once. Export optimized WebP, retain alpha only where needed, and measure decoded memory on a low-end mobile profile.
- Load only the current orientation's sky/cliff/rock variants. Share common layers only when their visual crop is acceptable. Decode asynchronously and leave procedural fallback visible during loading.
- Reuse decoded `Image` objects and existing rendering surfaces. No per-frame `new Image`, offscreen canvas creation, `getImageData`, or spritesheet slicing.
- Target a bounded active-pack decoded-memory budget (initial target: no more than 64 MiB including the kingfisher sheet); profile actual decoded dimensions and browser behavior before accepting this target.
- Avoid blur filters and large shadow effects on every frame. Prefer pre-rendered texture detail in static assets and use small numbers of `drawImage` calls per layer.
- Test large viewports with the existing DPR cap of 2. Check frame pacing, memory, and image decode behavior at 2560×1440 as well as mobile.

## 7. Testing strategy

No asset integration or runtime tests were performed as part of this planning-only step. During implementation, validate:

1. **Asset integrity:** file type, dimensions, alpha channel and alpha bounds, successful browser decode, visual orientation, tile seams, and documented focal points. Confirm the kingfisher file hash and dimensions remain unchanged.
2. **Secure serving:** each exact WebP URL returns `200` and `image/webp`; the existing kingfisher route still returns `200` and `image/png`; unknown, hidden, traversal, and private paths remain denied/not found. Confirm the server still listens only on `127.0.0.1`.
3. **Viewport coverage:** verify canvas bounds and correct landscape/portrait pack selection at all nine established viewports:

   | Viewport | Expected pack |
   |---|---|
   | 320×568 | Portrait |
   | 390×844 | Portrait |
   | 430×932 | Portrait |
   | 768×1024 | Portrait tablet |
   | 1024×768 | Landscape tablet |
   | 1366×768 | Landscape |
   | 1920×1080 | Landscape |
   | 2560×1440 | Landscape |
   | 844×390 | Landscape, wide-phone framing |

4. **Visual checks:** capture active-game screenshots at 1366×768, 1920×1080, 320×568, 768×1024, and 844×390. Confirm the coast, cliffs, lighthouse, ocean/waves, foreground, and pillars are visible, with the play lane readable and no full-reference screenshot baked into the canvas.
5. **Fallback and interaction:** block or invalidate one environmental asset and confirm the procedural fallback is shown without console errors or gameplay interruption. Exercise start, pause/resume, restart, game over, keyboard, mouse, and touch-emulated controls.
6. **Gameplay regression:** compare constants and behavior before/after; verify collision radius/geometry, obstacle spacing and movement, scoring, difficulty, audio, profiles, and flight history are unchanged. Asset loading and rendering must not alter update-loop results.
7. **Quality checks:** run `node --check game.js`, `node --check server.js`, and `git diff --check`; inspect screenshots, browser console, full diff, and final Git status.

## 8. Git status and files inspected

At inspection, the branch was `main`. Existing changes were preserved:

- Modified: `README.md`, `game.js`, `index.html`, `server.js`, `style.css`.
- Untracked: the Step 6B.1, 6B.2, 6B.3, 6C.1, and 6C.2 reports, plus `assets/`.
- The existing `assets/` directory contains only `wingrush_kingfisher_spritesheet.png` (662,912 bytes).
- The existing source diff summary was 5 modified files, 1,219 insertions and 445 deletions. No pre-existing changes were staged, committed, or discarded.
- The requested Step 6C.3 plan file did not exist before this plan was created.

Inspected [game.js](./game.js), [server.js](./server.js), [index.html](./index.html), [style.css](./style.css), [README.md](./README.md), [STEP_6B_2_ASSET_PACKAGING_REPORT.md](./STEP_6B_2_ASSET_PACKAGING_REPORT.md), [STEP_6C_2_RESPONSIVE_LAYOUT_IMPLEMENTATION_REPORT.md](./STEP_6C_2_RESPONSIVE_LAYOUT_IMPLEMENTATION_REPORT.md), and the existing kingfisher image. The attached images were treated as visual references only.

**No source files or existing assets were modified. No assets were created. No commit or push was performed.**
