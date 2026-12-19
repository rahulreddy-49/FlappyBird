# Step 6B.1 — Kingfisher Asset Integration Audit

**Project:** WingRush  
**Audit date:** 2026-12-12  
**Branch / commit:** `main` / `8a9abba545ebedbd6c3c5877edd7665b8b9dc705`  
**Worktree at inspection:** Clean  
**Scope:** Read-only inspection of existing bird/render pipeline, server allowlist, and user-provided asset attachments. No source or asset files were changed.

## Executive finding

The supplied sprite-sheet attachment is technically suitable for a 4-column × 2-row extraction: it is a 1536×768 RGBA PNG, with eight exact 384×384 cells, transparent background, and consistent left-to-right bird orientation. The supplied 8-frame GIF agrees with the atlas sequence.

However, neither requested production filename — `wingrush_kingfisher_spritesheet.png` nor `wingrush_kingfisher_flight_cycle.gif` — exists in the project tree. The spritesheet was supplied as a read-only chat attachment named `Pasted Image 3.png`; the GIF is a separate attachment. The local server only serves explicitly allowlisted project files. Thus the intended production asset is not yet available at a project path that can be loaded and validated in the game.

## Existing Bird implementation and rendering

- The game uses a fixed logical canvas of 450×800 in [game.js](./game.js:8).
- The `Bird` class is defined in [game.js](./game.js:181). Its initial position is `(120, V_HEIGHT / 2 - 50)`. The collision radius is 18 logical pixels; gravity is `0.44`, jump force `-7.6`, and terminal velocity `11` ([Bird constructor](./game.js:182)).
- `Bird.update(dt)` advances gravity/velocity, clamps the ceiling, updates pitch, tracks thrust, and oscillates `wingAngle` between approximately ±0.55 radians ([Bird.update](./game.js:210)). These are gameplay/simulation values and should remain unchanged.
- `Bird.draw(ctx)` saves the canvas state, translates to `(bird.x, bird.y)`, and rotates by `bird.rotation` ([Bird.draw](./game.js:241)). It procedurally draws the current jet-like body, thrusters, visor, and two articulated wing segments. The existing drawing is centered around the bird’s logical origin; this origin is separate from the circle collision test.
- `Obstacle.collidesWith(bird)` uses the bird’s radius against the obstacle geometry ([Obstacle.collidesWith](./game.js:493)); the game loop invokes it during gameplay ([game.js](./game.js:1404)). The rendered sprite must not define or alter collision geometry.
- `GameEngine.render()` calls `bird.draw()` as part of the ordinary canvas render pass ([game.js](./game.js:1416)). The canvas backing size and context transform are configured in [setupCanvas()](./game.js:696), scaling by device pixel ratio capped at 2. Draw source coordinates should therefore use the existing 450×800 logical coordinate space.
- Input, score, local storage, pilot profiles, and flight history are separate game responsibilities in [game.js](./game.js). A visual-only bird integration need not change those flows.

## Asset inspection

### Supplied spritesheet attachment

The attachment visually matching the requested sprite sheet is `Pasted Image 3.png`. It is not currently present in the repository under the requested name.

| Property | Inspection result |
|---|---|
| Format / dimensions | PNG, RGBA, 1536×768 pixels |
| Grid | Exactly divisible into 4 columns × 2 rows |
| Cell size | 384×384 pixels |
| Transparency | Real alpha channel; corner alpha is 0; approximately 80.98% of pixels fully transparent, 0.86% partially transparent, remainder fully opaque |
| File size | 662,912 bytes in the supplied attachment |
| Orientation | All eight poses face to the right, matching the current bird’s forward direction |
| Frame placement | Alpha bounds are horizontally centered within about 4 pixels across cells; vertical bounds vary as the wings move |

Per-cell nontransparent alpha bounds, in cell-local coordinates, are:

| Row-major frame | Cell origin `(sx, sy)` | Alpha bounds `(left, top, right, bottom)` |
|---:|---:|---:|
| 0 | `(0, 0)` | `(26, 133, 364, 360)` |
| 1 | `(384, 0)` | `(27, 132, 364, 300)` |
| 2 | `(768, 0)` | `(32, 130, 364, 266)` |
| 3 | `(1152, 0)` | `(33, 52, 364, 270)` |
| 4 | `(0, 384)` | `(33, 41, 364, 273)` |
| 5 | `(384, 384)` | `(34, 105, 364, 276)` |
| 6 | `(768, 384)` | `(32, 133, 364, 331)` |
| 7 | `(1152, 384)` | `(27, 133, 364, 350)` |

These are full-cell crops, not tight per-pose crops. The large vertical alpha-bound changes are mostly wing pose and should not be “corrected” by independently trimming/recentering frames. The source-cell center/pivot should remain fixed through the cycle; otherwise the bird will appear to bob as its wings change.

### GIF reference

The supplied `Kingfisher in Flight Animation.gif` attachment is 443×443 pixels, has 8 frames, loops indefinitely (`loop=0`), and specifies 120 ms per frame. That is an 8.33 fps image cadence and a 960 ms full-cycle period (~1.04 cycles per second).

I compared each GIF frame’s alpha silhouette after resizing to 384×384 against each atlas cell. Frames 0–7 each best matched atlas cells 0–7 respectively, with silhouette intersection-over-union approximately 0.959–0.965. This supports row-major extraction order and consistent animation content between the two supplied references. The GIF should be treated as a visual reference, not the runtime animation source.

`Pasted Image 5.png` is a 920×460 RGB flattened preview with an opaque gray background; it does not retain transparency and should not be used as the runtime sprite sheet. The single-pose `Pasted Image 4.png` is transparent RGBA, but is not a substitute for the eight-pose atlas.

## Recommended extraction and integration contract

Use the PNG atlas as a single decoded image. For row-major frame index `i` from 0 to 7, the source rectangle is:

```text
sx = (i % 4) * 384
sy = floor(i / 4) * 384
sw = 384
sh = 384
```

In the existing `Bird.draw(ctx)` transform:

1. Keep the existing `save()`, translation to the bird’s logical `(x, y)`, and `rotate(this.rotation)`.
2. Draw the full 384×384 source cell into one fixed-size destination rectangle centered on a single, calibrated bird pivot.
3. Keep source and destination rectangles constant for every frame. Do not compute a new crop or pivot from each frame’s visible alpha bounds.
4. Remove or bypass the old vector drawing only after the loaded-sprite branch is known to work; retain the current drawing as a load-failure fallback.
5. Do not modify `radius`, `collidesWith()`, gravity, jump force, velocity, input, obstacle sizes, score, or stored data.

As an initial visual sizing experiment, render the 384-pixel cell into about a 90×90 logical-pixel destination square. Based on its alpha bounds, that produces approximately 77–79 logical pixels of horizontal bird artwork and 32–54 pixels of visible vertical artwork depending on pose. This is only a starting point: compare the sprite silhouette to the existing radius-18 collision circle and adjust visual scale/pivot without changing that circle. Check at DPR 1 and 2 and on the smallest portrait and landscape layouts.

## Animation timing and caching

- Use the PNG sheet and existing `Bird.update(dt)`/render pipeline; do not draw the GIF directly. An animated GIF cannot be controlled reliably by the game’s simulation state, and using it alongside the sheet duplicates decode/work.
- Load one `Image` once for the lifetime of the game engine (not once per flap or per newly created `Bird`). Draw a source rectangle from that same image; do not repeatedly slice, resize, or create offscreen canvases during `render()`.
- Advance a stored frame index from accumulated game time at approximately 120 ms per pose, wrapping through 0–7. The existing update uses normalized frame delta, so convert `dt` consistently (one nominal frame is about 16.67 ms). Do not use frame index as a physics input.
- Accumulate animation time only while gameplay updates the bird, so pause naturally freezes the wing cycle. Clamp/consume time consistently with the existing loop’s `dt` cap.
- Avoid per-frame `createImageBitmap`, PNG decoding, or pixel reads. The atlas is ~648 KiB compressed and about 4.5 MiB when decoded to RGBA; a single cached atlas is reasonable, but avoid keeping duplicate decoded copies.
- Browser devtools/profile checks should confirm no repeated network request, decode, or unbounded allocation occurs during flight.

## Server and asset-path requirements

[server.js](./server.js:8) defines a strict `PUBLIC_ASSETS` map containing only `/index.html`, `/style.css`, `/game.js`, and `/audio.js`; it does not currently serve either requested image. Its URL/path validation and localhost-only binding should be preserved.

When the named PNG is actually added to the project, add one exact URL-to-file entry (for example, `/assets/wingrush_kingfisher_spritesheet.png` → `assets/wingrush_kingfisher_spritesheet.png`) with MIME type `image/png`. Keep the explicit allowlist; do not enable arbitrary directory/file serving. The GIF does not need to be allowlisted if retained only as an audit/reference attachment.

## Fallback behavior

The present procedural bird rendering is an appropriate fallback and should remain available. Recommended behavior:

- If the sprite is not yet loaded, keep drawing the existing bird.
- On successful image load, switch only the visual branch to the sprite.
- If loading errors or the image is incomplete, log a concise warning and continue with the procedural drawing; never leave an invisible player or interrupt gameplay.
- Do not retry-load the asset every frame. A single loader state (`loading`, `ready`, or `failed`) is sufficient.
- If a later revision changes frame dimensions, validate the asset contract at load/build time or document the new grid; do not silently infer arbitrary frame geometry during rendering.

## Risks and verification before implementation

1. **Production file missing:** A project search found no `wingrush_kingfisher_spritesheet.png` or `wingrush_kingfisher_flight_cycle.gif`. The supplied attachments are not served from the repository. Add the canonical PNG at a project asset path before implementation, and confirm the canonical file matches the inspected attachment.
2. **Pivot/pose registration:** The frame canvas is fixed, but alpha bounds vary vertically due to wings. Use one fixed pivot and review a slow-motion frame sequence on the game canvas to catch visual jitter.
3. **Hitbox readability:** The transparent bird artwork is much larger than the 36-pixel collision diameter at the proposed scale. Keep the collision radius unchanged, but make sure the visible body/wing silhouette does not imply a different collision envelope; adjust draw scale only.
4. **DPR/memory:** The existing canvas can be 900×1600 at DPR 2. Verify the sprite does not incur repeated decoding or excessive shadow/compositing work on lower-end mobile hardware.
5. **Compatibility:** Validate touch/keyboard/mouse controls, pause/resume, retry, scoring, collision, profile/history persistence, and responsive layouts after visual integration. This audit did not execute those gameplay regressions or test real devices.
6. **Asset provenance:** The attachments do not include a licence/provenance record. Confirm the artwork may be used and distributed with the project before release.

## Recommendation

**NEEDS ASSET REFINEMENT** — specifically, asset delivery/packaging and integration calibration, not a redraw of the supplied sprite art. The inspected attachment passes the technical 4×2 grid, transparency, and frame-sequence checks. Before integration, add the canonical PNG under its intended project path, confirm its provenance, and approve a fixed pivot/render scale against the existing radius-18 hitbox. The GIF is a validated reference and should not be used as the runtime animation.
