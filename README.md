# Río Austral · Valle Escondido

## Free Kayaking

Choose **Free Kayaking** on the main menu. Start still, paddle forward with W or ↑ and backward with S or ↓. A and D steer. Release to glide to a stop. On touchscreens use the arrow buttons. Click the labeled camera switch or press C to cycle through Chase, Bow and Scenic. You can also select a camera directly while paused. Press H to hide the display. Space or Escape pauses, R restarts the session, and Main menu leaves it.

The river repeats every 432 m in either direction. Active time includes rest stops and excludes pauses. Distance follows the kayak's path, including sideways and backward movement. Both statistics reset when you start a new session.

## Gate run

 Choose Play or open Destinations for the Valle Escondido preview. Start a 140 m fictional arcade run and pass through six pairs of gold markers. W boosts, S brakes, A and D steer, C switches between Chase, Bow and Scenic, Space pauses and R restarts. Arrow keys also work. Kayak controls stay active in all three views. Sound begins on interaction.

## Local use

Use Node 24 and npm. Run `npm ci` on a clean checkout, then `npm run dev` and open the printed localhost URL. Visitors need only a modern browser with hardware acceleration. WebGPU needs HTTPS or localhost. The Three.js renderer falls back to WebGL 2. Append `?webgl` to test that path directly.

- Space or Escape pauses. Resume, restart, inspect gate results, adjust settings or return to the main menu. Enter or W also starts the run from the menu.
- H hides the HUD. Press H again or click the river to restore it. Touch devices have steering, brake and boost buttons.
- Settings has Graphics, Sound and Display tabs. Apply settings saves preferences locally. Close discards unsaved changes. GPU settings briefly rebuild the scene, preserving distance, velocity, gate results and score. Leaving a run or refreshing the tab resets it.
- Graphics presets set the default water, shadows, vegetation and resolution. Auto inherits the preset. Adaptive resolution can lower the selected resolution to recover frame rate. Color grading uses a subtle display filter.
- Reduce menu motion freezes the opening scene and removes the initial pan. The system reduced-motion preference disables CSS transitions. Fullscreen is requested directly from the browser using the corner button when supported.
- Sound begins on interaction. Master controls all sounds. The environment slider controls the river, wind and birds independently of splashes.

## Check and publish

`npm test` runs strict type checking and CPU-side scene checks for stable collisions, wake coverage, model batching and finite animation transforms. `npm run build` checks types and produces dist. `npm run preview` serves the build. Use Vercel's Vite preset with dist at the domain root. No environment variables or server endpoints are needed.

For a visual smoke test load both renderer paths, inspect Graphics for the active API, wait for the FPS sample, toggle pause and resume, and cycle the four quality levels. Watch for missing reflections, seams and shader errors. Compare at identical viewport sizes with adaptation off. The lazy engine chunk exceeds Vite's 500 kB advisory size.

See ARCHITECTURE.md for design decisions, ASSETS.md for provenance and ROADMAP.md for future scope.

## Exploring the scene

Every camera supports 360° free look in both modes. Chase orbits close to the kayak, Bow looks around from the seat and Scenic offers a wider orbit. Drag or use J/L to turn and I/K to tilt. B toggles the rear view. F or double-click resets the view. Scroll or pinch to zoom. Adjust camera sensitivity under Settings → Display. Movement stays active while looking around, including when H hides the HUD.

## Browser verification

With the preview running on port 4197, copy tools/menu.cjs into a separate test directory with playwright-core installed there. Run node menu.cjs chrome 4197 for the forced WebGL 2 path or node menu.cjs msedge 4197 full for automatic renderer selection plus finish and replay. Use a fresh browser context. The test exercises dialogs, pause, in-run graphics rebuilds, saved preferences and narrow viewports. Screenshots go in the test working directory. The old play.cjs and verify.cjs files cover previous interfaces and are superseded.
### Performance checks

Use the same isolated Playwright setup as for menu.cjs. Copy tools/bench.cjs and tools/stress.cjs there. Run one browser at a time against the production preview.

- node bench.cjs msedge 4197 edge-test
- node bench.cjs chrome 4197 chrome-test
- node stress.cjs 4197

The benchmark holds boost, waits 2.4 seconds, then samples animation frame callbacks for 15 seconds at 1440 × 900. It prints canvas widths so adaptive resolution is visible. The stress test alternates Low and High while paused in Chrome. It checks that only one canvas remains and the summary stays unchanged. Its memory readings cover JavaScript and DOM counters, excluding dedicated GPU allocations. See PERFORMANCE.md for local observations.
