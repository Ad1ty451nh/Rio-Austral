# Río Austral architecture

## Single-player simulation

The browser creates one session in `src/browser/controller.ts`. Its lifetime spans menus and renderer rebuilds. Neither the UI nor the renderer owns a copy of the active run. Reloading the page starts fresh.

- `game/environment/course.ts` defines Valle Escondido in metres. The course ID identifies the channel functions, start, length, ordered gates and seeded collision layout. Change the ID when these rules change. Graphics presets only affect visual detail.
- `game/simulation/movement.ts` takes a player, course and steering, boost and brake intent. It returns the next player plus stroke and impact events. World position and heading are derived from distance, lane and lateral velocity.
- `game/simulation/session.ts` provides the pure transition `step(course, state, input)`. One step advances a running player by 1/60 second. The session accumulates elapsed time between draws. The browser caps long frames at 100 ms. A paused or finished session consumes no ticks.
- `browser/runtime.ts` supplies elapsed time and sampled controls, routes events to audio and passes the current state to the view. The HUD subscribes to a projection of the run in Zustand. Commands go through the controller. Camera input, GPU settings, browser storage and menus have no role in physics or scoring.
- `game/core.ts` owns GPU resources. The view draws a supplied state and optional visual effects. Gate colors come from the ordered results. Score is the count of successful crossings. Camera state and temporary spray particles belong to presentation.

## State and replay

A snapshot captures a completed tick. It contains a schema version, course ID, tick, player ID and motion values, status, pause flag and gate results. It contains no browser handles, meshes, key codes or wall-clock timestamps. The fractional time until the next tick belongs to the local clock and resets on restore.

For a replay, restore a trusted snapshot into a session with the same player and course, then supply the same inputs and commands at the same ticks. Restore checks compatibility only. The simulation has no transport, remote players or account system. Tests compare frame schedules within one runtime and make no guarantee of bitwise equivalence across different JavaScript engines.

Run `npm test` for headless simulation and scene checks. Run `npm run build` for the production bundle.

## Free Kayaking

The free command starts a session at rest. Restart preserves the mode and clears both counters. Free movement uses signed speed and bypasses gate evaluation and the course distance cap. State version 2 adds the mode, accumulated horizontal path and active seconds. The browser supplies monotonic active time separately from capped physics time. Each step adds the length of the actual horizontal displacement after collisions, ignoring displacements below 0.3 mm.

The valley repeats every 16 sections of 27 m. The channel blends into its next copy upstream. Simulation coordinates stay near the origin. Distance, collision checks, camera clearance, spray and bank placement use the nearest periodic image. Only the scenery repeats. Neither the session nor the odometer resets at a join.

## Rendering decisions

The water grid is displaced in the vertex stage. Three scrolling samples of a packed slope and noise field perturb planar reflections. The blue channel modulates foam and approximates the riverbed. Transparency is strongest near the banks. This is an artistic depth proxy, without physical refraction, fluid simulation or screen-space ambient occlusion. WebP saves transfer size only. GPU block compression remains future work.

The optional tools/current.cjs authoring script needs sharp in an isolated authoring environment. It is not part of the build. Run it from the project root to regenerate public/current.webp. Future Blender models should use metre units, Y-up glTF exports, explicit LODs and tested KTX2 texture fallbacks.

## Camera and shoreline

A mirrored cylindrical mountain plate supports a full horizontal orbit in game/camera.ts. The pause dialog stops camera input and skips unchanged draws. Static sun shadows are cached. Re-enable shadow updates when adding moving shadow casters.

The course supplies near-surface boulders to the bank generator and water/wakes.ts. A 384 × 3456 world-space texture stores approximate foam, trail and contact weights around those rocks. The shader perturbs the result with scrolling noise. Spray uses the same positions. The near bank adds instanced grass and indexed rock meshes with smooth normals.

Phase 2 preview uses a lateral offset from the river center, with soft collision responses. The player view drives chase and bow cameras, the articulated paddle and a shader wake. The Web Audio graph starts on interaction. These mechanics are fictional.

## Phase 3 interface

React owns the main menu, gameplay HUD and native modal dialogs. Panel state locks gameplay input. Blur pauses the current run. The renderer stays mounted across menus and an eased camera offset frames the opening view. The one active destination uses a local preview captured from the game.

Graphics changes use a draft until Apply. The GPU-dependent subset triggers one renderer rebuild. The new view reads the existing session on its first draw. After initialization the pause dialog stays open until the player resumes. Camera zoom and orientation reset on rebuild. Audio and display toggles do not recreate geometry. Settings are persistent in browser storage. Run data is intentionally transient.

## Phase 4 rendering and resource use

The bank generator reserves separate random sequences for each group. Lower presets thin vegetation without changing boulders. Both geometry levels use the same placement sequence. The wake map spans 48 × 432 m. Its bounds are shared by the CPU baker and the shader. Only water rows near or ahead of the camera are submitted. All modes draw upstream sections when turning. Chase and Bow can skip distant upstream sections when facing forward.

The direct view includes layers 0 and 1. The planar reflection uses layer 0 only, skipping small shrubs, grass, pebbles and spray. A shared grass mesh is scattered across near-detail sections throughout the valley. Distant trees use simplified silhouette geometry. Texture formats remain WebP and uncompressed GPU textures. Benchmark on target devices before adding a transcoder.

The paddler, paddle and kayak fittings are batched separately. Gate bases, posts and bands are grouped by material. Arm bends follow shoulder and grip positions. A fixed pool of 64 world-space particles handles paddle spray without allocating a new mesh on each stroke. Scene traversal disposes of the combined meshes and instances when settings rebuild the renderer.

## Free look

The kayak always reads movement input. Camera controls use a separate key set and track pointer IDs independently of the on-screen steering buttons. Bow rotates at the seat and zooms by changing the field of view. In Chase and Scenic a damped orbit follows the kayak with a heading tied to the river bend. The camera rises and pulls in near banks and large rocks. Elevation stays above the river and below the vertical pole. Additional upstream sections, a wrapped sky and camera-facing foliage cover reverse angles. The panorama uses mirrored artwork and the vegetation still uses cutout geometry.
