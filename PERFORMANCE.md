# Valle Escondido performance notes

## Test conditions

One local PC, headless desktop browsers, production preview, 1440 × 900 viewport, High preset, adaptive rendering enabled. Each run holds W with no steering, waits 2.4 seconds and samples requestAnimationFrame intervals over 15 seconds. No screenshots are taken during measurement. One sample per build and browser. These observations measure browser frame delivery, not dedicated GPU timing.

| Build | Browser and API | Average FPS | Median ms | p95 ms | p99 ms | Frames over 25 ms | Canvas widths |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Phase 3 | Edge WebGPU | 60.1 | 16.7 | 17.0 | 17.3 | 0 / 901 | 1440 |
| Phase 4 first pass | Edge WebGPU | 51.8 | 16.7 | 33.6 | 49.8 | 108 / 777 | 1440 |
| Phase 4 final | Edge WebGPU | 60.1 | 16.7 | 17.0 | 17.3 | 0 / 901 | 1440 |
| Phase 3 | Chrome forced WebGL 2 | 53.9 | 16.7 | 33.3 | 34.0 | 88 / 809 | 1440, 1296 |
| Phase 4 first pass | Chrome forced WebGL 2 | 51.0 | 16.7 | 33.7 | 34.3 | 131 / 765 | 1296, 1152 |
| Phase 4 final | Chrome forced WebGL 2 | 53.5 | 16.7 | 33.5 | 34.1 | 95 / 802 | 1440, 1296 |

The first visual pass increased the cost of grass and water effects. The final pass limits water geometry to the visible reach and excludes fine foliage, pebbles and spray from planar reflections. The final timings were close to the starting build. The small Chrome difference is inconclusive given the short tests and normal background load. The WebGL 2 fallback still has occasional long frames.

## Rebuild and model checks

Chrome, WebGL 2, 1024 × 640. Six alternating Low and High rebuilds during a paused run preserved the summary and one canvas. The production check recorded 72 DOM nodes and 185 listeners after each forced garbage collection. The JavaScript heap was about 10 MiB. Backing storage alternated between 10 and 12 MiB. A preliminary test retained element handles in the test harness. The committed test waits with a locator to avoid retaining those handles.

The CPU checks cover all 53 near-water collision rocks and the full wake mask. The kayak and paddler now use 10 meshes, with moving joints and rigid parts separated. Each marker pair uses two meshes.

## Limits and follow-up

The tests do not establish long-session GPU memory use, mobile performance or performance on other PCs. Test native WebGPU and WebGL on more adapters before tuning presets further. The current environment still uses WebP images and uncompressed GPU textures. Compare KTX2 decode time, GPU memory and foliage alpha quality before adopting texture compression.

