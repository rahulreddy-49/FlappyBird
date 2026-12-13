# Step 6C.1 — Desktop and Mobile Layout Audit

**Project:** WingRush
**Audit date:** 2026-12-12
**Branch / HEAD:** `main` / `8a9abba docs: add Step 6A visual audit and redesign plan`
**Scope:** Read-only review of layout architecture, responsive CSS, canvas/game coupling, and the supplied coastal art-direction references.
**Implementation:** None. This report is the only file created for Step 6C.1.

## Executive summary

WingRush currently has one portrait-oriented game surface at every viewport. That is a deliberate result of both CSS and JavaScript sizing, not a desktop browser bug:

1. `#game-container` is forced to a 9:16 aspect ratio and capped at 480 CSS pixels wide.
2. `GameEngine.handleViewportChange()` caps `--game-max-width` at 480 pixels and also caps it to the width that can fit a 450×800 canvas in the available height.
3. Every screen, HUD, and control is nested inside that portrait container.
4. The canvas renderer, scenery tiles, obstacle spawn positions, and ground drawing all use the fixed 450×800 logical world.

Simply making the existing container wider would stretch or crop the art and could make the obstacle field inconsistent with the simulation. The lowest-risk Step 6C.2 approach is a **single adaptive application shell with one shared canvas and one shared set of controls**: keep the current 450×800 simulation and aspect-locked game viewport, but compose it intentionally inside a wide desktop/laptop shell with side regions and a desktop-specific HUD/menu treatment. Keep phones portrait-first and use a dimension-aware transitional layout for tablets.

This makes the *overall desktop experience* landscape and uses screen width without duplicating game logic. It does **not** make the actual playfield wider. If “landscape gameplay” means a truly wide obstacle playfield rather than a landscape shell around the existing portrait playfield, that is a separate gameplay-world/camera decision. It cannot be promised to preserve the same obstacle timing, spacing, and difficulty without a dedicated design and balancing phase. Resolve that product decision before Step 6C.2 implementation.

## 1. Current layout architecture

### Document and UI

- [index.html](./index.html) contains one `#game-container`. The canvas, scanline overlay, HUD, start menu, pause/settings/game-over dialogs, pilot registry, and flight logs are children of that container.
- There is one shared set of buttons and IDs. Event handlers in [game.js](./game.js) attach to those elements; there are no separate desktop/mobile menus or canvases.
- `.overlay` fills its containing block, and `.glass-panel` is centered within the overlay with `max-width: 380px`. Consequently menu cards, dialogs, and the HUD inherit the portrait container’s bounds.
- The HUD is an absolutely positioned overlay within the game container. Its pilot, score, best score, pause, and sound controls do not occupy separate desktop layout regions.
- Input is attached to the canvas for pointer/touch and to the window for keyboard. UI actions are separate DOM buttons and retain their current accessible labels and focus behavior.

### Responsive container and canvas

- [style.css](./style.css) sets `#game-container` to `aspect-ratio: 9 / 16`, `max-width: 480px`, `max-height: var(--app-height, 100vh)`, and a width based on the viewport height and `--game-max-width`.
- Rules for `svh`/`dvh`, safe-area padding, narrow widths, short heights, and reduced motion improve mobile fit, but none creates a landscape desktop layout.
- `#game-canvas` is CSS-sized to `width: 100%; height: 100%`. Its displayed ratio follows the parent’s 9:16 ratio.
- `GameEngine.setupCanvas()` in [game.js](./game.js) keeps the backing buffer at 450×800 times a device-pixel-ratio cap of 2. This changes raster resolution, not the logical world dimensions.
- `GameEngine.handleViewportChange()` uses the visual viewport and computes:

  ```text
  gameMaxWidth = min(480, safeWidth, safeHeight * 450 / 800)
  ```

  It writes that value to `--game-max-width` and updates the canvas backing resolution.

### Rendering and simulation

- The game uses `V_WIDTH = 450`, `V_HEIGHT = 800`, and `GROUND_HEIGHT = 90` in [game.js](./game.js).
- The bird starts at fixed logical x=120. Obstacles spawn at `V_WIDTH + 100`, have fixed logical width 75, use fixed logical gap calculations, and move using the existing game speed.
- `Obstacle.collidesWith()` uses the bird’s radius and obstacle coordinates. Score and difficulty are tied to the same obstacle movement/spacing logic.
- `GameEngine.initBackground()` draws 450-pixel-wide repeated procedural background tiles. `renderGround()` draws across `V_WIDTH`; other rendering functions use fixed logical coordinates.
- The kingfisher integration is a visual-only `drawImage` path in `Bird.draw()` with its existing fixed destination rectangle and procedural fallback. It does not provide an adaptive camera or desktop rendering mode.

## 2. Root cause of the laptop/mobile-style presentation

The presentation is portrait by construction. The combined sizing rules guarantee a maximum display width no greater than the smaller of 480 pixels, safe viewport width, or the width consistent with a 450:800 world at the available height. On a landscape viewport, the height constraint dominates: for example, at 844×390 the maximum game width is approximately 219 pixels. At 1366×768 the height-derived width is approximately 432 pixels. At 1920×1080 it remains capped at 480 pixels.

Additionally:

- The outer body centers this one narrow container in the available screen, leaving unused desktop width around it.
- The root element contains no desktop grid, sidebars, broad content region, or desktop navigation/control placement.
- Menus and overlays are centered inside the narrow container, and their cards remain capped at 380 pixels.
- CSS breakpoints are primarily small-screen and short-screen adaptations (`max-width: 480px`, `max-width: 360px`, `max-height: 500px`, and `max-height: 850px`). There are no desktop-first layout rules.
- The JavaScript width cap independently enforces the same mobile-like maximum, so a CSS-only width override would conflict with the inline CSS variable.

## 3. Recommended desktop/laptop layout

### Recommended low-risk Step 6C.2 target

Build a wide, landscape **desktop shell** around the existing, aspect-locked gameplay stage:

- Use the full viewport for a restrained coastal presentation: dark navy/charcoal surfaces, warm ivory text, and muted gold highlights. Keep the provided golden-hour coastline and sea references as art-direction cues, not as assets to copy or load without provenance/approval.
- Place the gameplay stage in a strong central region. Preserve the current canvas aspect ratio and fit the stage based on both available width and height; never stretch the 450×800 render to fill a 16:9 rectangle.
- Use the side regions for existing information/actions that belong outside the playfield: pilot identity and records, concise control help, and secondary actions. Prefer moving/repositioning the existing DOM nodes or styling their shared wrappers over cloning buttons or IDs.
- During gameplay, place the score and key controls in a desktop HUD arrangement that remains readable and does not overlap the center playfield. Pause and audio controls must remain reachable by mouse and keyboard.
- Present start, pause, settings, game-over, registry, and history content in the same visual system. On desktop, cards can use more horizontal room, but lists and dialogs must remain bounded and scrollable.
- Use a scenic full-shell backdrop or locally approved background assets only after licensing and packaging are resolved. Continue rendering one game canvas; do not make background decoration another interactive or physics surface.

This yields a distinct landscape desktop *composition* and uses side space while retaining the existing simulation, canvas ratio, controls, and collision geometry. The playfield itself remains portrait; that is the explicit compatibility tradeoff.

### Full-width landscape playfield decision

If approval requires a genuinely wide playable canvas, do not implement it as a CSS stretch. A wider logical world or camera changes the distance between the bird and incoming obstacles, spawn timing, time-to-collision, the repeated background/ground coverage, and possibly difficulty/score cadence. A renderer-only transform cannot remove all those consequences.

Before attempting that mode, approve a separate design specifying the desktop world/camera dimensions and measurable equivalence criteria for obstacle arrival time, gap readability, collision feel, and score pace. Treat it as a gameplay compatibility project even if gravity and jump-force constants remain numerically unchanged.

## 4. Recommended mobile layout

- Keep the existing portrait-first 9:16 stage and its full-height scaling within safe visual viewport bounds.
- Keep the compact HUD, thumb-reachable pause/audio controls, overlay cards, and touch/pointer input within the stage.
- Preserve `env(safe-area-inset-*)`, `visualViewport` sizing, dynamic viewport updates, touch-action behavior, scrolling for long forms, and reduced-motion behavior.
- Do not move all mobile controls into the desktop sidebars or introduce a mandatory landscape orientation.
- Re-test virtual keyboard behavior in the pilot input and the ability to scroll long registry/history screens without losing close/back actions.

## 5. Recommended tablet layout

Do not classify tablets from user-agent or device model. Use available content width, height, and aspect ratio:

- **Portrait tablets** (for example 768×1024): retain the portrait stage and compact controls; use the additional width for margins or modestly expanded dialog/cards without changing the game world.
- **Landscape tablets / constrained landscape** (for example 1024×768): use a compact two-region composition only when the stage and controls fit together. Keep the portrait gameplay viewport centered or weighted to one side and collapse secondary information into a compact panel or dialog.
- **Wide desktop**: switch to the full landscape shell only when both viewport width and height are adequate. A starting CSS breakpoint for Step 6C.2 to validate is `min-width: 1200px`, `min-height: 650px`, and landscape aspect ratio at least 4:3. Treat this as a testable design threshold, not a device category.
- **Short landscape phones** (for example 844×390): use compact landscape controls and dialogs, but do not switch to a dense desktop sidebar layout; the short height is the limiting dimension.

Use CSS grid/flex constraints and, where useful, container queries so the composition responds to the actual game shell size. Keep breakpoint behavior deterministic around the thresholds and test just below/above them.

## 6. Canvas and gameplay compatibility strategy

### Recommended strategy: one adaptive shell, one portrait simulation canvas

Keep the simulation world at 450×800 and retain the current `V_WIDTH`, `V_HEIGHT`, entity positions, obstacle dimensions/gaps/spawning, physics values, scoring, and collision code. Adapt the **HTML/CSS composition around the canvas**, not the game coordinates. The canvas should stay aspect-locked and uniformly scaled; `setupCanvas()` should remain responsible for backing-buffer DPR only.

This separates three concerns:

1. **Simulation coordinates:** fixed game-world units used by Bird, obstacles, ground, collisions, and scoring.
2. **Canvas raster resolution:** backing width/height multiplied by the capped device pixel ratio.
3. **Presentation layout:** CSS placement of the fixed-ratio canvas and shared DOM controls in phone, tablet, or desktop shells.

If display input ever depends on pointer position, convert using the canvas bounding rectangle and the logical 450×800 dimensions. Current gameplay pointer input acts on the canvas without mapping a pointer coordinate into world coordinates; keep that behavior unless the interaction design changes.

### Why not duplicate the whole app for desktop/mobile

Two canvases or duplicated menus would risk duplicate game loops, divergent event handlers, repeated image loading, duplicate DOM IDs, split focus order, and inconsistent pilot/history state. A single `GameEngine`, single canvas, and single set of accessible DOM controls are the safer design. Use CSS layout modes and a small number of wrapper elements instead of separate interactive copies.

### If a landscape playfield is later approved

Separate a simulation model from a camera/render viewport first. Define how the visible world maps to existing collision coordinates and how obstacles remain at equivalent arrival intervals. Audit every hardcoded `V_WIDTH`/`V_HEIGHT` assumption in background tiling, obstacle spawn/cleanup, ground drawing, particles, floating text, HUD anchoring, and collision boundaries. Do not silently equate “canvas width changed” with “gameplay preserved.”

## 7. Required files and proposed Step 6C.2 changes

| File | Proposed change | Purpose / boundaries |
|---|---|---|
| [index.html](./index.html) | Add only the minimum semantic shell/wrapper structure needed for desktop grid regions; reuse current canvas, HUD, menus, buttons, forms, and dialogs. | Enables distinct desktop composition without duplicate IDs, events, or game instances. Preserve accessible labels and logical focus order. |
| [style.css](./style.css) | Add layout tokens and desktop/tablet/phone layout rules; scope desktop colors, background, side regions, and dialog placement; keep phone/safe-area/reduced-motion rules. | Primary implementation surface for layout. Avoid global restyling that removes the mobile presentation or existing usability protections. |
| [game.js](./game.js) | Prefer no gameplay changes. If required for layout, narrowly revise `handleViewportChange()` to calculate presentation-shell sizes and keep `setupCanvas()` DPR-only. | Do not alter physics, world dimensions, obstacle behavior, score, profiles, history, or state transitions. No CSS-driven stretching of the canvas. |
| [README.md](./README.md) | After implementation, document the distinct phone/tablet/desktop presentation and accurately state which dimensions and devices were tested. | Keep device-emulation results separate from real-device verification. |
| [server.js](./server.js) | No change expected for layout alone. Add an exact asset allowlist entry only if an approved local coastal asset is later introduced. | Preserve loopback binding, path validation, and explicit allowlisting. |
| [audio.js](./audio.js) | No change expected. | Current Web Audio synthesis is independent of viewport layout. |

No new assets are required to implement the shell/layout structure itself. If coastal scenery is to become production artwork, first select which supplied reference is approved for use, establish provenance/licensing, define mobile crops and target resolutions, and package assets explicitly. Do not use the external cruise-page image URL or screenshots as runtime game assets.

## 8. Regression risks

1. **Canvas distortion or clipping:** Changing parent width/height independently can stretch art or crop ground/obstacles.
2. **Changed gameplay timing:** Expanding logical world width or changing spawn position/scale can alter obstacle arrival time, gap visibility, and score rate.
3. **Background seams:** Existing parallax layers tile at exactly 450 logical pixels. A wider renderer or expanded world needs deliberate coverage/repetition.
4. **Overlay anchoring:** Existing full-container overlays, pilot registry, and flight history assume the current container and card sizing. Moving wrappers can change scroll bounds, centering, and focus visibility.
5. **Duplicate state/IDs:** Separate markup for desktop/mobile risks duplicated controls, event wiring, and misleading screen-reader navigation.
6. **HUD/obstacle occlusion:** Side panels must not sit over the game viewport or intercept canvas pointer input.
7. **High-DPI memory/render cost:** Larger displayed/backing surfaces and scenic layers increase fill rate and memory pressure; retain the DPR cap and profile lower-end hardware.
8. **Safe area/virtual viewport regressions:** Desktop wrapper changes must not break mobile visual viewport sizing, notches, orientation changes, or keyboard-open layouts.
9. **Asset rights and fidelity:** The supplied images are visual references, not verified licensed game assets. Any use/cropping/conversion requires explicit approval and asset provenance.
10. **Color contrast and readability:** Gold/cream over sunset art needs stable contrast backing, focus indicators, and readable score states.

## 9. Testing plan for Step 6C.2

### Viewport matrix

Run actual browser checks at all required sizes, including a fresh page load after each viewport/orientation change:

| Viewport | Expected presentation |
|---|---|
| 320×568 | Compact portrait phone |
| 390×844 | Portrait phone |
| 430×932 | Large portrait phone |
| 768×1024 | Portrait tablet |
| 1024×768 | Constrained landscape/tablet transitional layout |
| 1366×768 | Desktop/laptop landscape shell |
| 1920×1080 | Large desktop landscape shell |
| 2560×1440 | Large desktop, capped content width |
| 844×390 | Short landscape phone; compact controls, not desktop sidebars |

For each, verify no horizontal overflow; canvas preserves 9:16; background and game objects are not clipped; the proposed shell regions do not overlap gameplay; buttons, dialogs, and forms fit and can scroll; and the breakpoint choice matches actual available space.

### Screen and interaction coverage

- Start/menu: Play, settings, pilot registry, and flight logs.
- Gameplay: bird sprite/fallback, HUD, score/best, pause/audio, obstacle/ground visibility.
- Pause, resume, game over, retry, pilot form/list, history filters, and settings.
- Keyboard, pointer/mouse, touch-emulated pointer, focus order, focus visibility, Escape/back behavior if applicable, and reduced-motion preference.
- Resize and orientation transitions while on the menu, playing, paused, and in a long dialog.
- Pilot/history state and scoring remain unchanged through the layout modes.

### Technical checks

- Capture screenshots at the viewport matrix sizes and compare stage bounds and UI occlusion.
- Inspect browser console/network for errors and duplicate asset loads.
- Check the 450×800 logical world and canvas aspect/backing dimensions at DPR 1 and 2.
- Run `node --check game.js`, `node --check server.js`, and `git diff --check`.
- Record real Android/iOS device coverage separately. Emulated viewport checks do not prove physical touch, safe-area, browser chrome, or virtual-keyboard compatibility.

## 10. Recommended Step 6C.2 implementation sequence

1. **Approve product behavior:** Confirm that the desktop target is a landscape shell around the existing portrait gameplay world. If a truly wide playable field is required, define its camera/world and approve a separate balancing scope first.
2. **Record design tokens:** Choose the golden-hour coastal palette, panel treatment, typography, and asset provenance. Treat supplied images as references until usage rights and specific asset choices are approved.
3. **Add semantic shell structure:** Add the minimum wrappers/regions in `index.html`; keep one canvas, one HUD, one set of controls, one `GameEngine`, and unique IDs.
4. **Implement viewport-driven layout:** Use mobile-first rules for narrow/short layouts, tablet composition for intermediate space, and the approved wide-desktop grid. Ensure JS sizing and CSS constraints agree; remove or revise the fixed 480px JS/CSS cap only where the new shell requires it.
5. **Keep the world invariant:** Preserve 450×800 simulation coordinates and aspect-locked canvas rendering. Do not widen by CSS stretching or alter entity/obstacle/scoring constants.
6. **Adapt shared controls and overlays:** Place existing DOM UI into responsive regions using layout rules; check pointer targets, scrollability, accessible names, and focus order.
7. **Run the viewport/screen matrix:** Capture screenshots, exercise all screens and inputs, inspect console/network, and compare gameplay invariants before changing any rendering-world assumptions.
8. **Document actual outcomes:** Update README with passed/failed/untested viewports and state clearly that real-device testing is not complete unless performed.

## Audit boundaries and approval required

- Read-only inspection only; no source code, CSS, images, README, or server configuration were modified for this audit.
- Existing Step 6B.3 worktree changes and reports were present at inspection and were preserved.
- No new browser viewport runs were performed during this audit; the viewport table above is a proposed validation plan, not a claim of Step 6C.1 test results.
- Approval is needed on the desktop composition versus a truly landscape gameplay world, and on whether the supplied coastal references may be used only as inspiration or as licensed/approved production assets.
