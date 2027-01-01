import assert from "node:assert/strict";
import { createServer } from "vite";
import { Scene, Texture, PerspectiveCamera, Vector3 } from "three/webgpu";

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
  const { valley } = await vite.ssrLoadModule(
    "/src/game/environment/course.ts",
  );
  const reference = valley.rocks;
  await testSimulation(vite, valley);
  await testFree(vite, valley);
  await testLook(vite, valley);
  for (const density of [0.85, 0.42, 0.65, 1]) {
    const scene = new Scene();
    banks(scene, new Texture(), new Texture(), { density });
    const positions = new Set();
    scene.traverse((o) => {
      if (!o.isInstancedMesh) return;
      const a = o.instanceMatrix.array;
      for (let i = 0; i < o.count * 16; i += 16)
        positions.add([a[i + 12], a[i + 14]].join());
    });
    for (const r of reference)
      assert.ok(
        positions.has([Math.fround(r.x), Math.fround(r.z)].join()),
        "Collision missing from rendered banks",
      );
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

async function testSimulation(vite, course) {
  const { createSession, step } = await vite.ssrLoadModule(
    "/src/game/simulation/session.ts",
  );
  const { idle } = await vite.ssrLoadModule("/src/game/simulation/movement.ts");
  function replay(rate) {
    const run = createSession(course, "solo");
    run.dispatch("start");
    for (const input of [
      idle,
      { ...idle, boost: true, steer: 1 },
      { ...idle, steer: -1 },
      { ...idle, brake: true },
    ]) {
      for (let frame = 0; frame < rate; frame++) run.advance(1 / rate, input);
    }
    return run.snapshot();
  }
  const expected = replay(60);
  assert.equal(expected.tick, 240);
  for (const rate of [30, 55, 120, 144])
    assert.deepEqual(replay(rate), expected);
  const a = createSession(course, "solo"),
    b = createSession(course, "solo");
  a.restore(JSON.parse(JSON.stringify(expected)));
  assert.equal(b.state.status, "ready");
  assert.throws(() => b.restore({ ...expected, courseId: "other" }));
  a.dispatch("pause");
  const paused = a.snapshot();
  assert.deepEqual(a.advance(4, idle), []);
  assert.deepEqual(a.state, paused);
  a.dispatch("resume");
  b.restore(a.snapshot());
  const effects = a.advance(45, idle);
  assert.deepEqual(b.advance(45, idle), effects);
  assert.deepEqual(b.state, a.state);
  assert.equal(a.state.status, "finished");
  assert.equal(a.state.player.distance, course.length);
  assert.equal(a.state.results.length, course.gates.length);
  assert.ok(a.state.results.includes(false) && a.state.results.includes(true));
  assert.ok(effects.some((e) => e.type === "stroke"));
  a.dispatch("restart");
  assert.equal(a.state.tick, 0);
  assert.deepEqual(a.state.results, []);
  const rock = { x: course.center(course.startZ), z: course.startZ, r: 1 };
  const hit = step({ ...course, rocks: [rock] }, a.state, idle);
  assert.equal(hit.effects[0].type, "impact");
  assert.equal(a.state.player.cooldown, 0);
  assert.ok(hit.state.player.cooldown > 0);
  console.log("Simulation checks passed at 30, 55, 60, 120 and 144 fps");
}

async function testFree(vite, course) {
  const { createSession } = await vite.ssrLoadModule(
    "/src/game/simulation/session.ts",
  );
  const { idle, pose } = await vite.ssrLoadModule(
    "/src/game/simulation/movement.ts",
  );
  const { period } = await vite.ssrLoadModule(
    "/src/game/environment/channel.ts",
  );
  const session = createSession(course);
  session.dispatch("free");
  session.advance(12, idle);
  assert.equal(session.state.travelled, 0);
  assert.equal(session.state.elapsed, 12);
  session.advance(0.3, { ...idle, steer: 1 });
  assert.ok(session.state.travelled > 0.5);
  assert.equal(session.state.player.distance, 0);
  session.advance(6, idle);
  const drift = session.state.travelled;
  session.advance(60, idle);
  assert.equal(session.state.travelled, drift);
  session.dispatch("restart");
  assert.ok(session.state.free);
  assert.equal(session.state.elapsed, 0);
  assert.equal(session.state.travelled, 0);
  let length = 0,
    joins = 0;
  for (const input of [
    { ...idle, boost: true },
    { ...idle, brake: true },
  ]) {
    for (let i = 0; i < 60 * 240; i++) {
      const before = pose(course, session.state.player);
      session.advance(1 / 60, input);
      const after = pose(course, session.state.player);
      const dz = Math.abs(after.z - before.z);
      if (dz > period / 2) joins++;
      const delta = Math.hypot(after.x - before.x, Math.min(dz, period - dz));
      assert.ok(delta < 0.2);
      if (delta >= 0.0003) length += delta;
    }
  }
  assert.ok(joins >= 5);
  assert.ok(Math.abs(length - session.state.travelled) < 1e-6);
  assert.ok(length > 2300);
  assert.deepEqual(session.state.results, []);
  assert.equal(session.state.status, "running");
  session.dispatch("pause");
  const paused = session.snapshot();
  session.advance(90, idle);
  assert.deepEqual(session.state, paused);
  session.dispatch("resume");
  session.advance(0.1, idle, 2);
  assert.equal(session.state.elapsed, paused.elapsed + 2);
  session.dispatch("home");
  assert.equal(session.state.free, false);
  assert.equal(session.state.travelled, 0);
  console.log(
    "Free Kayaking passed",
    joins,
    "terrain joins,",
    length.toFixed(1),
    "m",
  );
}

async function testLook(vite, course) {
  const { cameraRig } = await vite.ssrLoadModule("/src/game/camera.ts");
  for (const mode of [0, 1, 2]) {
    const rig = cameraRig(course, false),
      camera = new PerspectiveCamera();
    const x = course.center(6);
    function aim(yaw, pitch = 0.292) {
      rig.update(
        camera,
        1 / 60,
        x,
        6,
        { yaw, pitch, distance: 6.65 },
        mode,
        0,
        false,
        false,
        0,
      );
      const dir = camera.getWorldDirection(new Vector3());
      assert.ok(camera.position.y > 0);
      if (mode === 1)
        assert.ok(camera.position.distanceTo(new Vector3(x, 1.04, 6)) < 1e-6);
      return dir.setY(0).normalize();
    }
    const start = aim(0);
    for (let i = 1; i <= 72; i++) {
      const yaw = (i * Math.PI) / 18;
      assert.ok(Math.abs(aim(yaw).dot(start) - Math.cos(yaw)) < 1e-5);
    }
    for (const pitch of [0.015, 1.35])
      assert.ok(aim(Math.PI, pitch).dot(start) < -0.99);
  }
  console.log("Chase, Bow and Scenic passed full rotation checks");
}
