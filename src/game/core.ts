import { nearestZ } from "./environment/channel";
import * as T from "three/webgpu";
import { runView } from "./player/run";
import { cameraRig, type Orbit } from "./camera";
import { valle } from "./destinations/valle";
import type { Profile } from "./rendering/profile";
import type { Course } from "./environment/course";
import type { RunState } from "./simulation/session";
import type { Effect } from "./simulation/movement";
export async function createView(
  p: Profile,
  course: Course,
  initial: RunState,
  forceWebGL: boolean,
  range: number,
) {
  const renderer = new T.WebGPURenderer({ forceWebGL, antialias: false });
  await renderer.init();

  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1, 0.1, 900);
  renderer.shadowMap.enabled = !!p.shadow;
  renderer.shadowMap.type = T.PCFShadowMap;
  scene.fog = new T.FogExp2(0xb4d4de, 1.07 / range);
  const env = await valle(scene, p, course);
  env.water.configure(camera);

  const game = runView(scene, course);
  const rig = cameraRig(course, initial.status === "ready");
  return {
    canvas: renderer.domElement,
    api: "isWebGLBackend" in renderer.backend ? "WebGL 2" : "WebGPU",
    resize(width: number, height: number, scale: number) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(scale);
      renderer.setSize(width, height);
    },
    draw(
      elapsed: number,
      dt: number,
      state: RunState,
      effects: readonly Effect[],
      mode: number,
      reduce: boolean,
      orbit: Orbit,
    ) {
      const boat = game.update(elapsed, dt, state, effects, mode);
      env.water.boat.value.set(
        boat.x,
        boat.z,
        Math.min(1, Math.abs(boat.speed) * 0.29),
        boat.yaw + (boat.speed < 0 ? Math.PI : 0),
      );

      rig.update(
        camera,
        dt,
        boat.x,
        boat.z,
        orbit,
        mode,
        state.player.lateralSpeed,
        state.status === "ready",
        reduce,
        elapsed,
      );
      // Submit upstream rows when the camera turns or a wide viewport can see behind.
      const bothWays =
        mode === 2 || Math.abs(orbit.yaw) > 0.001 || camera.aspect > 2.1;
      env.update(elapsed, camera, bothWays);
      for (const item of scene.children) {
        if (item.name !== "bank") continue;
        item.position.z = nearestZ(item.position.z, camera.position.z);
        const ahead = camera.position.z - item.position.z;
        item.visible =
          (bothWays ? Math.abs(ahead) : ahead) < range + 38 &&
          (bothWays || ahead > -23);
      }
      renderer.render(scene, camera);
    },
    dispose() {
      env.dispose();
      const resources = new Set<T.BufferGeometry | T.Material>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          resources.add(o.geometry);
          resources.add(o.material);
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      resources.forEach((r) => r.dispose());
      renderer.dispose();
    },
  };
}
