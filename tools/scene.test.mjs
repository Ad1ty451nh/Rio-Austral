import assert from "node:assert/strict";
import { createServer } from "vite";
import { Scene, Texture } from "three/webgpu";

// Load the same TypeScript modules as the game without a browser or GPU.
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { banks } = await vite.ssrLoadModule("/src/game/environment/banks.ts");
  const { wakeMap, wakeBounds } = await vite.ssrLoadModule(
    "/src/game/water/wakes.ts",
  );
  const { kayak } = await vite.ssrLoadModule("/src/game/player/kayak.ts");
  let reference;
  for (const density of [0.85, 0.42, 0.65, 1]) {
    const scene = new Scene();
    const rocks = banks(scene, new Texture(), new Texture(), { density });
    reference ??= rocks;
    assert.deepEqual(rocks, reference, "Density changed course collisions");
  }
  assert.ok(reference.some((r) => r.z < -100));
  const map = wakeMap(reference);
  const { width, height, data } = map.image;
  for (const r of reference) {
    const i = Math.floor(((r.x - wakeBounds.left) * width) / wakeBounds.width);
    const j = Math.floor(
      ((r.z - wakeBounds.start) * height) / wakeBounds.length,
    );
    assert.ok(
      data[(j * width + i) * 4 + 2] > 100,
      "Missing boulder contact in wake map",
    );
  }
  const player = kayak();
  let meshes = 0;
  player.root.traverse((o) => {
    if (o.isMesh) {
      meshes++;
      assert.ok(o.geometry.attributes.position.count);
    }
  });
  assert.ok(meshes <= 12, "Rigid model parts are no longer batched");
  for (let t = 0; t < 7; t += 0.1) {
    player.update(t, t * 2, 1, Math.sin(t), false);
    player.root.updateMatrixWorld();
    player.root.traverse((o) =>
      assert.ok(o.matrixWorld.elements.every(Number.isFinite)),
    );
  }
  console.log(
    "Scene checks passed:",
    reference.length,
    "stable boulders, complete wake coverage,",
    meshes,
    "kayak meshes",
  );
} finally {
  await vite.close();
}
