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

- Only `index.html`, `style.css`, `game.js`, and `audio.js` are served.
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

- The game canvas keeps its original 9:16 aspect ratio and scales to fit the
  available viewport in portrait and landscape layouts. Overlays can scroll on
  short screens, and the HUD and touch controls compact for narrow screens.
- The game stage accounts for mobile safe areas and visual viewport changes,
  including browser chrome and virtual-keyboard resizing. Browser zoom remains
  available.
- The canvas keeps its 450×800 logical drawing space and scales its backing
  resolution up to 2× device pixel ratio. Pointer input supports touch, mouse,
  and touchpad clicks without handling compatibility events twice.
- The canvas has an accessible description and fallback text; icon controls
  have accessible names, the pilot field has a label, and pilot selection works
  with keyboard controls.
- Interactive elements show a visible keyboard focus indicator. Decorative
  motion is reduced when the operating system requests reduced motion.
- Browser-emulated layout and interaction checks covered 320×568, 390×844,
  430×932, 768×1024, 1024×768, 1366×768, 1920×1080, and 2560×1440, plus an
  844×390 landscape check. The checks verified the 9:16 stage, no horizontal
  overflow, visible HUD/game-over controls, and menu, pause/resume, retry,
  pilot-selection, and settings flows. Rotation and pointer input were emulated;
  real Android/iOS devices, physical touch hardware, notches, and virtual
  keyboards have not been verified.
