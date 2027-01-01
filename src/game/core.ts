import * as T from "three/webgpu";
import { levels, usePrefs, stats } from "../config";
import { run } from "./player/run";
import { ambience } from "./audio";
import { cameraRig } from "./camera";
import { valle } from "./destinations/valle";
export async function start(host: HTMLDivElement) {
  const forceWebGL =
    !navigator.gpu || new URLSearchParams(location.search).has("webgl");
  const renderer = new T.WebGPURenderer({ forceWebGL, antialias: false });
  await renderer.init();
  host.appendChild(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1, 0.1, 900);
  const prefs = usePrefs.getState(),
    base = levels[prefs.quality];
  const preset = (choice: keyof typeof levels | "Auto") =>
    choice === "Auto" ? base : levels[choice];
  const water = preset(prefs.water);
  const p = {
    ...base,
    shadow: preset(prefs.shadow).shadow,
    density: preset(prefs.vegetation).density,
    mirror: water.mirror,
    grid: water.grid,
    scale: prefs.resolution || base.scale,
  };
  const cap = prefs.resolution || Math.min(devicePixelRatio, p.scale);
  renderer.shadowMap.enabled = !!p.shadow;
  renderer.shadowMap.type = T.PCFShadowMap;
  scene.fog = new T.FogExp2(0xb4d4de, 1.07 / (p.range * prefs.range));
  const env = await valle(scene, p);
  env.water.configure(camera);
  const game = run(scene, env.rocks);
  const rig = cameraRig(renderer.domElement, env.rocks);
  let dirty = true;
  const watch = stats.subscribe((s, old) => {
    if (
      s.mode !== old.mode ||
      s.status !== old.status ||
      s.paused !== old.paused
    )
      dirty = true;
  });
  let scale = cap,
    elapsed = 0,
    last = performance.now(),
    stamp = last,
    frames = 0,
    slow = 0;
  function resize() {
    dirty = true;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(scale);
    renderer.setSize(innerWidth, innerHeight);
    stats.setState({ scale });
  }
  const unsubscribe = usePrefs.subscribe((next, old) => {
    if (next.adaptive !== old.adaptive) {
      scale = cap;
      slow = 0;
      resize();
    }
  });
  function onVisibility() {
    if (document.hidden) ambience(0, 0);
  }
  document.addEventListener("visibilitychange", onVisibility);
  resize();
  window.addEventListener("resize", resize);
  const api = "isWebGLBackend" in renderer.backend ? "WebGL 2" : "WebGPU";
  let raf = 0;
  function frame() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    const paused = stats.getState().paused;
    last = now;
    if (!paused) elapsed += dt;
    if (paused && !dirty && stats.getState().ready) {
      stamp = now;
      frames = 0;
      raf = requestAnimationFrame(frame);
      return;
    }
    const boat = game.update(elapsed, dt, camera);
    if (stats.getState().paused) ambience(0, 0);
    env.water.boat.value.set(
      boat.x,
      boat.z,
      Math.min(1, boat.speed * 0.29),
      boat.yaw,
    );
    const scenic = stats.getState().mode === 2;
    if (scenic) rig.update(camera, dt, boat.x, boat.z);

    dirty = false;
    env.update(elapsed, camera, scenic);
    for (const item of scene.children) {
      if (item.name !== "bank") continue;
      const ahead = camera.position.z - item.position.z;
      item.visible =
        (scenic ? Math.abs(ahead) : ahead) < p.range * prefs.range + 38 &&
        (scenic || ahead > -23);
    }
    renderer.render(scene, camera);
    if (!frames && !stats.getState().ready) {
      stats.setState({ ready: true, api });
      stamp = performance.now();
    }
    frames++;
    if (now - stamp >= 1100) {
      const fps = Math.round((frames * 1000) / (now - stamp));
      stats.setState({ fps });
      stamp = now;
      frames = 0;
      if (usePrefs.getState().adaptive && !document.hidden) {
        slow =
          fps < 47
            ? Math.max(0, slow) + 1
            : fps > 58
              ? Math.min(0, slow) - 1
              : 0;
        if (Math.abs(slow) >= 3) {
          const next = Math.max(
            0.5,
            Math.min(cap, scale - Math.sign(slow) * 0.1),
          );
          if (next !== scale) {
            scale = next;
            resize();
          }
          slow = 0;
        }
      }
    }
    raf = requestAnimationFrame(frame);
  }
  frame();
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    watch();
    unsubscribe();
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    game.dispose();
    ambience(0, 0);
    rig.dispose();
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
    renderer.domElement.remove();
  };
}
