# WingRush Step 6A — Premium Realistic 2D Visual Audit and Redesign Plan

**Audit scope:** Existing repository and visual implementation only
**Project direction:** Premium realistic 2D indie game
**Audit date:** 2026-12-12
**Repository state at audit:** `main`, clean worktree, `252371cbee63c31f2a09702aa386755133b45d8b` (`feat: strengthen cross-device compatibility`)
**Implementation status:** No source code or assets were changed. This report is the only requested deliverable.

## Executive summary

WingRush is a dependency-free browser game whose world and player character are drawn procedurally on a fixed 450×800 canvas. Its current visual language is intentionally cyberpunk: a cyan/pink jet-like protagonist, laser gates, synthwave sun, geometric terrain, glowing particles, scanlines, and neon UI. Menus and HUD are HTML/CSS overlays; audio is synthesized in the Web Audio API. The repository contains no image or sound asset files.

The selected premium realistic 2D direction is a substantial art transformation, not a gameplay rewrite. The recommended approach is to replace the current stylized render content with a cohesive set of original layered 2D art assets and restrained canvas lighting, while retaining the existing simulation, collision shapes, screen flow, stored data, controls, logical canvas dimensions, and responsive container.

**Approval is needed before asset creation or code changes**, especially for the specific bird species/design, environment/biome and time of day, obstacle material/theme, and whether the visual plan should include a new audio palette. No assets are generated or replaced in this audit.

## 1. Existing visual architecture

- **Canvas and simulation:** [game.js](./game.js) defines `V_WIDTH = 450`, `V_HEIGHT = 800`, and `GROUND_HEIGHT = 90` near the top. `GameEngine` owns the canvas, world state, interactions, and draw loop. `loop`, `update`, `render`, and `renderGround` are around lines 1239–1550. The game loop uses `requestAnimationFrame`; elapsed time is capped at four nominal frames. The renderer redraws the world each frame.
- **Responsive display:** [style.css](./style.css) sizes `#game-container` to a 9:16 frame, capped at 480 CSS pixels wide, and keeps the canvas CSS-sized to its container. The latest compatibility work configures the backing canvas at up to 2× device pixel ratio and responds to window, orientation, and visual viewport resize events in [game.js](./game.js:678) around lines 678–724. CSS has safe-area padding and `svh`/`dvh` fallbacks near the start of [style.css](./style.css).
- **Layering:** The canvas is the game world. [index.html](./index.html) places the scanline layer and canvas beneath HTML overlays for the HUD, start, pause, settings, game-over, pilot registry, and flight logs. The elements are contained in `#game-container`.
- **Rendering style:** JavaScript paths, gradients, strokes, alpha, and canvas shadows create the world. CSS gradients, drop-shadows, blur, animations, and inline SVG create the interface. There is no separate renderer, scene library, or asset loader.
- **Data/gameplay boundary:** Pilot profiles, scores, local storage, and flight history are managed in `GameEngine`; they are not tied to a visual asset format. These and the existing game state transitions should remain intact.

## 2. Current assets and rendering techniques

### Asset inventory

The repository root contains six tracked files: [game.js](./game.js), [audio.js](./audio.js), [index.html](./index.html), [style.css](./style.css), [server.js](./server.js), and [README.md](./README.md). There are no local images, sprite sheets, texture atlases, or sound files.

- **External fonts:** [index.html](./index.html) imports Outfit and Orbitron from Google Fonts (around lines 10–16). CSS uses Orbitron for the arcade headings and numeric scores, and Outfit for supporting text. Rendering falls back to generic sans-serif if the remote fonts fail to load.
- **Inline SVG:** UI icons (play, settings, pause, sound, pilot, logs, restart) are embedded in [index.html](./index.html).
- **Generated gameplay artwork:** Bird, background layers, obstacles, ground, particles, score popups, collision debris, and gate-cleared glows are drawn directly in [game.js](./game.js).
- **Procedural audio:** [audio.js](./audio.js) creates oscillator/gain/filter nodes and a generated noise buffer for sounds; it does not load recorded audio assets.

### Element-by-element implementation

1. **Bird character and animation — [game.js](./game.js), `Bird` around lines 181–370.** The player is currently a small angular cyber aircraft, not an organic bird. Its body, visor, joints, two thruster flames, and two wing segments are canvas paths and gradients. `wingAngle` oscillates between limits; rotation and velocity are updated with the current physics. Flap and idle thrust produce cyan/orange glow. There are no feathers, textured surfaces, sprite frames, or skeletal rig.
2. **Background and environment — [GameEngine.initBackground()](./game.js:727) around lines 727–834.** Three `ParallaxLayer` callbacks construct a dark sky with a sliced orange/pink synthwave sun, grid, static stars, distant geometric “pyramids,” and nearer purple silhouettes with neon nodes. The layers move at different speeds; each is drawn as a repeated 450-pixel tile.
3. **Obstacles and ground — `Obstacle` around lines 372–518 and [renderGround()](./game.js:1512) around lines 1512–1550.** Obstacles are rectangular dark pillars with animated cyan/pink strokes, cap rims, thin internal scanner lines, and a fading laser grid/indicator inside the gap. Ground is a dark runway with a pink neon boundary and moving diagonal hazard stripes. The visible barrier effect is decorative; collision remains against the pillar geometry.
4. **Lighting, shadows, and effects — `Particle` around lines 124–155, `update()` around lines 1253–1414, and `render()` around lines 1416–1510 in [game.js](./game.js).** Canvas `shadowBlur`/`shadowColor`, gradients, alpha fades, floating text, star particles, gate-clear flashes, 40 collision-debris particles, and screen shake provide effects. The effects are bright and stylized rather than physically motivated.
5. **Menus and HUD — [index.html](./index.html), [style.css](./style.css).** HTML overlays provide text and controls; styles apply dark translucent glass panels, bright gradient buttons, rounded cards, neon focus color, and Orbitron/Outfit typography. The HUD has pilot, score, best score, pause, and sound controls. The pause screen is a compact dialog. The game-over card shows pilot and score statistics, record feedback, retry, and pilot access.
6. **Settings, pilot selection, and flight logs — [index.html](./index.html) and [game.js](./game.js:1590) around lines 1590–1810, styled in [style.css](./style.css:700) around lines 700–1140.** These are functional HTML forms, buttons, selectable pilot rows, filters, and scrollable lists, not canvas-drawn menus. Pilot selection and stored flight records must be preserved while restyling.
7. **Audio feedback — [audio.js](./audio.js).** Web Audio API synthesis creates flap, scoring, start, collision, click, and record sounds (`playFlap`, `playScore`, `playStart`, `playCollision`, `playClick`, and `playHighScore`, around lines 55–180). There is no ambient or environmental audio bed, and no audio assets.
8. **Responsive CSS — [style.css](./style.css:1) around lines 1–64 and 1153–1461.** Existing rules preserve the game’s aspect ratio, handle short and narrow viewports, allow overlay scrolling, use safe-area and dynamic viewport sizing, add 44-pixel controls in key cases, and disable selected decorative motion under `prefers-reduced-motion`. This is a compatibility foundation, not a separate visual theme.

## 3. Visual weaknesses relative to the selected direction

- The jet-shaped player, laser pylons, scanning grids, neon sun, and cyber runway conflict with the new naturalistic target.
- The environment has silhouettes but little atmospheric depth: no layered cloud forms, aerial perspective, natural sky variation, or coherent directional sunlight.
- The protagonist is built from simple angular polygons and two animated wing shapes; there is no feather detail, natural body volume, or material texture.
- Obstacle surfaces rely on flat dark fills, repeated lines, and a glowing outline. The material and light source do not read as part of a realistic environment.
- Canvas glow and shadow treatments make most interactive objects emissive. This competes with the target’s more restrained highlights and natural lighting.
- Many gradients, paths, shadows, and repeated detail lines are rebuilt during rendering. Richer art should not simply add more per-frame canvas work.
- The UI’s intense cyan/pink/orange gradients, glass blur, scanlines, animated labels, and Orbitron-heavy typography are continuous with the existing arcade style, but do not yet read as a restrained premium indie interface.
- External Google Fonts require network access; if reliable offline rendering is required, use properly licensed self-hosted font files or preserve a documented fallback.
- No local art assets, asset-loading/fallback path, or asset inventory currently exists. The local development server only serves four explicitly listed web files, so new assets must be added to its allowlist if they are to load locally.
- No package manifest, build pipeline, test suite, or Vercel configuration is present in the repository. The existing static HTML/CSS/JS structure should remain unless deployment constraints are separately clarified.

## 4. Proposed new visual direction

Create an original, hand-painted/illustrated 2D world with realistic light, color, and material cues, not photorealistic noise. Use a warm natural daylight palette with a clear focal subject, subtle atmosphere, readable silhouettes, and restrained edge highlights. Keep the existing 9:16 playfield composition and make the bird and gaps readable at the smallest supported view.

Suggested cohesive art treatment:

- A natural sky gradient and soft, low-contrast cloud layers at different parallax depths.
- A distant horizon with aerial perspective and a few clear environmental landmarks; keep the bird and obstacles visually dominant.
- An original small bird with a readable silhouette, feather layering, soft ambient occlusion, and a short, controlled wing cycle.
- Obstacles made from an approved environment material (for example, weathered timber, stone, or painted metal) with a consistent sun-facing highlight and soft cast shadow. Their visual envelope should match the existing collision rectangles.
- A ground/foreground plane with matching material and lighting, no bright runway stripe.
- Limited dust, feather, and impact particles with short lifetimes and color drawn from the environment. Avoid continuous bloom and full-screen shake except where the existing feedback requires it.
- A restrained interface system: readable score hierarchy, a small number of accent colors, consistent panels/buttons, and typography suited to both arcade numbers and premium supporting copy.

This direction should use original artwork or assets with documented redistribution rights. Do not copy a recognizable commercial game character, proprietary assets, or a specific studio’s distinctive art.

## 5. Screen-by-screen redesign plan

| Screen / element | Proposed visual treatment | Existing files / behavior to preserve |
|---|---|---|
| **Gameplay environment** | Replace synthwave sky, geometric pyramids, and neon layers with sky, cloud, atmospheric horizon, and foreground scenery. Preserve clear obstacle and bird contrast. | [game.js](./game.js) `initBackground`, `ParallaxLayer`, `render`, `renderGround`; keep 450×800 logical coordinates and parallax update mechanism. |
| **Bird and flight** | Replace angular jet drawing with a detailed original bird sprite or layered 2D rig. Use several wing poses and directional light/shadow; reserve a small visual hitbox margin. | `Bird` physics, flap input, position, rotation, radius, and collision checks in [game.js](./game.js); only drawing and optional visual-animation state are candidates for change. |
| **Obstacles** | Replace laser pillars/grid with the approved natural/material obstacle design. Keep a strong, readable gap and edge contrast. | `Obstacle` movement, width, gap, scoring, and `collidesWith()` in [game.js](./game.js); preserve hitbox dimensions and difficulty. |
| **Ground and effects** | Use a matching textured/painted foreground; replace emissive streaks with subtle dust, feather drift, and a concise impact response. | `renderGround`, particle lifecycle, gate scoring, and existing game-over feedback. Do not change score or collision triggers. |
| **Start menu** | Refine panel hierarchy and type; use a calm art vignette or a small scene crop while keeping Play, active pilot, bests, settings, and controls immediately legible. | Start-screen markup, play flow, settings and registry actions in [index.html](./index.html)/[game.js](./game.js). |
| **HUD** | Simplify panel treatment and use clear score/best/pilot hierarchy over an unobtrusive contrast backing. Keep controls thumb-accessible. | HUD IDs, live score, pilot name, pause and mute actions, accessibility labels, and CSS touch targets. |
| **Pause** | Use a compact, consistent panel and non-distracting dim of the paused scene. | Existing `isPaused` state, `P`, pause/resume buttons, and focus management. |
| **Game over** | Use clear score presentation, personal/global records, retry action, and a concise contextual illustration or lighting treatment. Avoid obscuring the gameplay scene or shrinking controls. | Game-over statistics, retry timing/input, pilot navigation, stored history, and responsive card behavior. |
| **Settings** | Apply the same type, spacing, and panel language; maintain the audio toggle and control guide. | `settings-screen` controls and `AudioSystem` mute state. |
| **Pilot registry and flight logs** | Restyle cards, list rows, filters, and record markers with consistent materials and restrained color. Retain scrolling and clear selection/delete affordances. | Pilot creation/selection/deletion, filtering, local storage, per-pilot stats, and history rendering in [game.js](./game.js). |

## 6. Required new image assets and specifications

No assets should be produced before the art-direction choices in §12 are approved. Prefer an original illustrated asset pack with predictable sizing, transparent edges where required, and compressed delivery. Use no runtime image-generation service or new framework.

| Proposed asset | Suggested specification | Purpose / integration point |
|---|---|---|
| **Bird flight sprite sheet** | Original RGBA sprite sheet; 6–8 wing poses, consistent center/pivot and lighting, at least 192×192 pixels per frame (3× a proposed ~64 CSS/logical-pixel render size); transparent background. PNG for lossless authoring/master; optimized alpha WebP for delivery if validated in supported browsers, with PNG fallback if required. | Replaces the `Bird.draw()` paths in [game.js](./game.js); map frames to existing flight/idle/flap state without changing the existing physics or hitbox. |
| **Sky plate** | Seamless or tileable 2:1 landscape strip, authored at 2× or 3× the logical width; e.g. 1350×600 or larger; WebP/JPEG depending on transparency. | Base sky/horizon background, loaded once and drawn at fixed logical coordinates. |
| **Cloud layers** | Two or three separate transparent seamless strips/atlases at 2× logical resolution; sparse and low contrast, with no baked-in rapid motion. | Parallax layers in `initBackground()`; each layer uses existing slow parallax positioning and remains static per frame. |
| **Distant scenery and foreground** | One distant tileable horizon layer plus one transparent foreground strip, 2× logical resolution; WebP for opaque strips, alpha WebP/PNG for transparent art. | Replaces geometric mountain layers and runway; preserve repeatability at 450-logical-pixel boundaries. |
| **Obstacle material atlas** | Small tileable albedo/detail textures (e.g. 256×256 at 2× intended sampling) and optional low-resolution normal/light masks; avoid unique large textures per obstacle. | Used by an approved obstacle renderer while preserving existing rectangular collision bounds and gap. |
| **Optional UI illustration** | One small, cropped transparent scene vignette or bird portrait; optimized under a modest file-size budget (target ≤150 KB compressed). | Start or game-over embellishment only if it does not compete with actions or score. Not required for the first visual pass. |

**Asset delivery rules:** retain editable source files outside the runtime bundle if the art workflow provides them; ship only optimized files. Record source/licence and dimensions. Prefer assets that can be preloaded before the first run; define a non-blank procedural fallback on load failure. The project’s static server `PUBLIC_ASSETS` allowlist in [server.js](./server.js) must be updated for any new local asset paths. Confirm how the selected Vercel/static deployment serves the assets before choosing final path conventions.

## 7. Animation plan

- Bird wing motion should use a short authored sprite cycle or a small, bounded 2D rig; flap input may briefly accelerate the cycle, while descent/idle uses slower poses. Keep animation state separate from velocity, gravity, and collision.
- Use slow, low-amplitude cloud/horizon parallax; avoid independent high-frequency motion that makes the playfield noisy.
- Use subtle sunlight variation and optional drifting dust only where it improves depth. Keep reduced-motion behavior: stop/degrade decorative motion while leaving essential game state and collision feedback understandable.
- Replace the current 40-particle neon explosion with a bounded burst of a few dust/feather/impact sprites; keep the existing game-over transition and reward text unchanged.
- UI transitions should be brief, consistent, and not move controls during keyboard focus or touch.
- Define animation frame timing in seconds or controlled simulation steps and make it robust to the existing `dt` cap. Do not alter movement, obstacle cadence, or scoring to achieve a visual effect.

## 8. Lighting and rendering strategy

1. Establish one clear scene light direction and a small shared palette. Bake most detailed lighting and texture into art assets; use real-time canvas effects only for inexpensive, local highlights.
2. Render layers in a stable order: base sky, distant clouds, horizon, gameplay obstacles, bird, foreground effects, ground. Keep overlays in HTML/CSS for text, accessibility, and responsive reflow.
3. Preload and cache images once. Draw assets at logical 450×800 coordinates; canvas DPR scaling should remain a display-resolution concern, not a change to simulation geometry.
4. Use a small number of gradients and avoid broad, repeated `shadowBlur` on every sprite/particle. Prefer baked soft shadows, one cached light overlay, or a low-resolution offscreen buffer where needed.
5. Keep `ctx.save()`/`restore()` balanced and explicitly configure global alpha, composite operation, and transforms so resize/DPR changes cannot leak drawing state.
6. Keep art edges distinct from collision geometry. Rendering should be clipped/positioned visually, while `Bird.radius` and obstacle bounds remain unchanged until separately approved.

## 9. Performance optimization strategy

### Current cost centers

- Per-frame `shadowBlur` and multiple `save()`/`restore()` calls for particles, bird parts, obstacles, and effects.
- Dynamic gradients and paths rebuilt during repeated drawing; background draw callbacks redraw grid lines, stars, geometry, and details every frame.
- At 2× DPR, a 900×1600 backing store contains about 1.44 million pixels before browser compositing and CSS overlays.
- CSS `backdrop-filter` blur on glass panels and animated scanlines add work outside canvas rendering.
- The canvas is rendered every animation frame even when pause/game-over screens are displayed; paused physics returns early, but world drawing continues.
- Collision audio generates a temporary noise buffer in [audio.js](./audio.js) on collision.

### Recommended safeguards

- Set explicit download and decoded-memory budgets for all assets. Prefer a few atlases/strips over many independent high-resolution textures.
- Pre-render static sky, cloud texture tiles, and fixed environmental detail to cached offscreen canvases; reuse them rather than rebuilding paths each frame.
- Cull scenery and particles outside the visible 450×800 scene; cap particle counts and object lifetimes; reuse particle instances only if profiling proves allocation pressure.
- Keep the DPR cap at 2 unless real-device profiling justifies another policy. Verify decoded memory and frame times on representative low-end mobile devices.
- Prefer baked shading and low-cost alpha overlays to numerous blur/shadow operations. Provide a simpler fallback for reduced motion or constrained devices if measurements show a need.
- Profile before changing the render cadence or paused-state loop. Any optimization must preserve the existing update cadence, controls, pause semantics, and visual feedback unless separately approved.
- Measure asset load time, first interactive frame, steady frame time, memory, and resize behavior; do not infer smoothness from desktop viewport emulation.

## 10. Responsive compatibility and accessibility considerations

- Preserve the current logical canvas dimensions and CSS 9:16 stage. Keep all focal art inside the logical frame and maintain visual legibility at 320×568 and landscape-height constraints.
- New illustrations must be composed for portrait gameplay and safely crop/scale only within their own layers; do not stretch source art to fill a mismatched aspect ratio.
- Keep safe-area, `visualViewport`, `svh`/`dvh`, orientation-resize, DPR scaling, and pointer input behavior. New asset sizing must not change the click/touch target map or block browser zoom.
- Keep menus as semantic HTML, not text baked into images. Preserve button labels, focus indicators, dialog headings, pilot form labels, score announcement, and reduced-motion support.
- Check new textures for contrast behind HUD text, color-independent status/score distinction, and legibility under font fallback.
- The documented eight sizes (320×568, 390×844, 430×932, 768×1024, 1024×768, 1366×768, 1920×1080, 2560×1440) and the additional 844×390 landscape check were browser-emulated. They are not real-device verification. Android/iOS safe areas, browser chrome, virtual keyboard, and physical input remain unverified and must be tested on devices before claiming universal mobile compatibility.

## 11. File-by-file implementation plan

| File / new path | Planned responsibility | Preserve / change boundary |
|---|---|---|
| [game.js](./game.js) | Add a minimal asset-preload/cache path; replace `Bird.draw`, `Obstacle.draw`/pillar visuals, `initBackground`, particles/effects drawing, and `renderGround` art. Optionally add a narrowly scoped animation-frame selector for the bird. | Preserve `V_WIDTH`, `V_HEIGHT`, physics values, collision calculations, obstacle spacing/difficulty, score events, input bindings, pilot/history data, and screen transitions. Avoid reworking `GameEngine` architecture. |
| [style.css](./style.css) | Update palette, typography hierarchy, panels, buttons, HUD, pause/game-over, pilot registry, settings, and history visuals. Retain viewport and safe-area rules, touch targets, focus, and reduced-motion behavior. | Presentation-only; keep existing element IDs/classes needed by JavaScript unless all call sites are deliberately updated. Do not use rasterized text for UI. |
| [index.html](./index.html) | Only if necessary: preload critical local images with `fetchpriority`/`decoding`-appropriate markup, add descriptive alt/semantic treatment for any new standalone images, and retain existing overlay structure. | Preserve controls, roles, labels, score/HUD elements, input semantics, and script order. Avoid unnecessary markup churn. |
| [audio.js](./audio.js) | Optional small sound-timbre refinement to complement the approved natural environment; only if approved and tested. Keep Web Audio synthesis and mute handling otherwise. | Preserve all existing sound trigger points and mute behavior. No audio redesign is required for the visual milestone. |
| [server.js](./server.js) | Extend the explicit public asset allowlist for new local image files and correct MIME types; do not broaden it to arbitrary filesystem paths. | Preserve localhost-only binding and existing traversal/private-file protections. |
| [README.md](./README.md) | Document the new visual direction, asset provenance/format, local run instructions for assets, and device-test limits after implementation. | Keep current server security, reliability, accessibility, and responsive documentation accurate. |
| `assets/...` (new, approval required) | Store optimized original bird, sky, clouds, horizon/foreground, and obstacle art using predictable versioned paths. | No assets are generated or replaced during Step 6A. |
| Deployment config (none currently present) | Review the actual hosting workflow and verify that static assets are included and served from the intended paths. Add configuration only if deployment requires it and after deployment requirements are confirmed. | No deployment config exists in this repository; do not assume a Vercel build/output configuration. |

## 12. Risks, regression prevention, and approval items

### Risks and controls

- **Gameplay drift:** New render geometry can make obstacles seem larger/smaller than hitboxes. Keep existing collision methods and numeric values; validate apparent edges against those bounds.
- **Asset loading failures:** Missing or slow images could produce blank screens. Add explicit load/error handling and preserve a visible fallback before switching fully away from procedural art.
- **Performance/memory:** Large transparent sprite sheets and high DPR can consume significant decoded memory. Budget, compress, preload only essential art, cache static layers, and profile real mobile devices.
- **Responsive clipping:** Detailed art can be cropped at narrow portrait/landscape sizes. Compose at the logical stage ratio and repeat existing viewport/orientation checks after each asset integration.
- **Visual mismatch:** Bird, obstacle, ground, interface, and lighting may look like separate packs. Approve a single art bible/palette/light direction and one representative gameplay mockup before producing the full asset set.
- **Deployment/local-server mismatch:** New files will not be served by the current local server until explicitly allowlisted. Verify production static hosting independently; [server.js](./server.js) is the localhost development server.
- **Licensing:** Record ownership/licence for every external font/image if any are used. Prefer commissioned/original art; do not redistribute unlicensed assets.
- **Input/accessibility regressions:** Keep HTML controls and semantics; test keyboard focus, touch targets, reduced motion, and zoom after styling.

### Approval required before implementation

1. Bird identity and silhouette (species, plumage colors, wing shape; all original artwork).
2. Environment location, time/weather, and atmosphere (for example, open coast at golden hour, mountain valley, or another user-selected setting).
3. Obstacle material and fiction (natural/environmental versus restrained engineered structures).
4. Whether audio remains the current synthesized arcade set or receives an independently scoped naturalistic sound treatment.
5. Asset workflow and provenance (commissioned artwork, user-supplied assets, or properly licensed assets) and whether self-hosting font files is desired.
6. What production hosting/build configuration actually deploys the current root-level static files; Vercel was identified historically, but no Vercel config is present in this repository.
7. Performance test devices/targets, including Android and iOS models, before asserting mobile compatibility.

## 13. Recommended implementation phases

1. **Approve art direction and constraints.** Agree on bird, environment, obstacle theme, palette, light direction, asset provenance, and target devices. Produce a single static gameplay mockup for review; do not alter gameplay.
2. **Create and review a small art proof.** Produce one bird pose, one sky/cloud/horizon composite, one obstacle, and one ground sample. Validate composition at 450×800 logical scale and at the narrowest viewport.
3. **Implement asset loading and world backdrop.** Add only the necessary preload/cache/fallback logic, static-server allowlist/MIME updates, and background layers. Verify local and production asset paths before proceeding.
4. **Replace player/obstacle/ground visuals.** Integrate bird animation and material treatment while leaving physics, collision, scoring, difficulty, and controls unchanged. Compare rendered silhouettes against existing hitboxes.
5. **Redesign effects and UI.** Tune particle counts, lighting, menus, HUD, pause/game-over, settings, pilot registry, and flight logs as one coherent theme. Preserve semantics and accessibility.
6. **Optimize and validate.** Profile DPR 1/2, image memory, animation frame time, and load behavior. Re-run the eight documented viewport tests, portrait/landscape rotation, reduced-motion and accessibility checks, plus actual Android/iOS testing. Confirm audio and stored pilot/history flows.
7. **Review separately before any delivery action.** Inspect the full diff and asset licences, run regression checks, and obtain user approval before committing or deploying. Step 6A itself authorizes neither implementation nor commit/push.

## Final status and distinctions

- **Existing functionality to preserve:** 450×800 logical playfield; bird movement and collision; obstacle generation, difficulty, and scoring; keyboard/mouse/touch controls; pause/resume/retry; sound mute and event feedback; pilot profiles, best scores, flight history, storage recovery; accessible semantic overlays; responsive sizing and DPR handling.
- **Visual changes proposed:** Replace the cyberpunk world, jet-like character, laser obstacle/ground treatment, high-glow effects, and neon-heavy UI with a coherent, original, premium realistic 2D illustration and interface system.
- **New assets required:** Bird sprite/poses, sky plate, cloud layers, distant scenery, foreground/ground, and obstacle material atlas; optional small UI vignette. None were generated or replaced in this audit.
- **Technical risks:** Rendering cost and decoded image memory; asset-load failure; apparent art/hitbox mismatch; responsive crops; local server allowlist and production asset-path mismatch; external font availability and licensing.
- **Items requiring approval:** The art-direction details, asset sourcing, audio scope, hosting configuration, and real-device performance targets listed in §12.
- **Files changed:** Only this requested audit/plan report. No source code, assets, dependencies, commits, or pushes were changed or created.
