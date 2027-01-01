# Phase 1 decisions
1. Create a standalone Vite app beside the Expo projects. Use React only for the viewer controls. Persist preferences through Zustand.
2. Load the engine on demand. Use Three WebGPURenderer with a shared TSL graph for WebGPU and WebGL 2. Keep a forced WebGL diagnostic path.
3. Let each destination own its landscape and camera path. Build a seeded river corridor in metres, looking toward negative Z. Share the channel profile with water and shoreline effects.
4. Spend the second scene pass on planar reflections. Approximate depth and refracted bed detail in the water shader. Use compressed WebP artwork, mipmaps, instanced vegetation and detail tiers to limit cost.
5. Validate types, production output, camera motion, quality controls and available browser backends. Hardware profiling remains device-specific.

## Boundaries and tradeoffs

The viewer in src/main.tsx subscribes to preferences and statistics in src/config.ts. The engine owns the animation loop and GPU lifetime. The destination factory returns update and dispose functions. Register a different factory in core.ts to change destinations. The valley uses eight independently culled sections with two detail tiers. Quality changes rebuild resources, trading a short loading screen for predictable disposal.

The water grid is displaced in the vertex stage. Three scrolling samples of a packed slope and noise field perturb planar reflections. The blue channel modulates foam and approximates the riverbed. Transparency is strongest near the banks. This is an artistic depth proxy, without physical refraction, fluid simulation or screen-space ambient occlusion. WebP saves transfer size only. GPU block compression remains future work.

The optional tools/current.cjs authoring script needs sharp in an isolated authoring environment. It is not part of the build. Run it from the project root to regenerate public/current.webp. Future Blender models should use metre units, Y-up glTF exports, explicit LODs and tested KTX2 texture fallbacks.

## Camera and shoreline

A mirrored cylindrical mountain plate supports a full horizontal orbit in game/camera.ts. The pause dialog stops camera input and skips unchanged draws. Static sun shadows are cached. Re-enable shadow updates when adding moving shadow casters.

The bank generator shares near-surface boulders with water/wakes.ts. A 384 × 1536 world-space texture stores approximate foam, trail and contact weights around those rocks. The shader perturbs the result with scrolling noise. Spray uses the same positions. The near bank adds instanced grass and indexed rock meshes with smooth normals.

Phase 2 preview uses a lateral offset from the river center, with soft collision responses. The player module drives scoring, chase and bow cameras, the articulated paddle and a shader wake. The Web Audio graph starts on interaction. These mechanics are fictional.

## Phase 3 interface

React owns the main menu, gameplay HUD and native modal dialogs. Panel state locks gameplay input. Blur pauses the current run. The renderer stays mounted across menus and an eased camera offset frames the opening view. The one active destination uses a local preview captured from the game.

Graphics changes use a draft until Apply. The GPU-dependent subset triggers one renderer rebuild. The run module holds a short-lived snapshot of motion, paddle phase and gate state during disposal. After initialization the pause dialog stays open until the player resumes. Camera zoom and orientation reset on rebuild. Audio and display toggles do not recreate geometry. Settings are persistent in browser storage. Run data is intentionally transient.

## Phase 4 rendering and resource use

The bank generator reserves separate random sequences for each group. Lower presets thin vegetation without changing boulders. Both geometry levels use the same placement sequence. The wake map spans 48 × 192 m, including all 140 m of gameplay. Its bounds are shared by the CPU baker and the shader. Only water rows near or ahead of the camera are submitted. Scenic renders river and bank sections on both sides of the camera. Chase and Bow retain the forward-only optimization.

The direct view includes layers 0 and 1. The planar reflection uses layer 0 only, skipping small shrubs, grass, pebbles and spray. A shared grass mesh is scattered across near-detail sections throughout the playable area. Distant trees use simplified silhouette geometry. Texture formats remain WebP and uncompressed GPU textures. Benchmark on target devices before adding a transcoder.

The paddler, paddle and kayak fittings are batched separately. Gate bases, posts and bands are grouped by material. Arm bends follow shoulder and grip positions. A fixed pool of 64 world-space particles handles paddle spray without allocating a new mesh on each stroke. Scene traversal disposes of the combined meshes and instances when settings rebuild the renderer.

## Scenic camera

The kayak always reads movement input. Camera controls use a separate key set and track pointer IDs independently of the on-screen steering buttons. A damped orbit follows the kayak with a heading tied to the river bend. The camera rises and pulls in near banks and large rocks. Elevation stays above the river and below the vertical pole. Additional upstream sections, a wrapped sky and camera-facing foliage cover reverse angles. The panorama uses mirrored artwork and the vegetation still uses cutout geometry.
