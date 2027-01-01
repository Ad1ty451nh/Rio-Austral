import * as T from "three/webgpu";
import { center, width } from "./environment/channel";
import { usePrefs, stats } from "../config";
import type { Boulder } from "./water/wakes";

const { damp, clamp } = T.MathUtils;
const circle = 2 * Math.PI;
const neutral = 0.292;
// Keep the kayak in view as the camera passes rocks and the edge of the forest.
export function clearRadius(
  x: number,
  z: number,
  dx: number,
  dz: number,
  requested: number,
  rocks: Boulder[],
) {
  let radius = requested;
  for (let d = 1.6; d < radius; d += 0.2) {
    const pz = z + dz * d;
    if (Math.abs(x + dx * d - center(pz)) > width(pz) - 0.48) {
      radius = d;
      break;
    }
  }
  for (const rock of rocks) {
    const rx = rock.x - x,
      rz = rock.z - z;
    const along = rx * dx + rz * dz;
    if (along <= 0 || along > radius + rock.r + 1) continue;
    const chord = (rock.r * 1.24 + 0.33) ** 2 - (rx * dz - rz * dx) ** 2;
    if (chord > 0)
      radius = Math.min(radius, Math.max(1.6, along - Math.sqrt(chord)));
  }
  return radius;
}

export function cameraRig(canvas: HTMLCanvasElement, rocks: Boulder[]) {
  const controller = new AbortController(),
    opts = { signal: controller.signal };
  const pointers = new Map<number, T.Vector2>(),
    keys = new Set<string>();
  let azimuth = 0,
    elevation = neutral,
    yaw = 0,
    pitch = neutral,
    radius = 6.65,
    distance = 6.65,
    clearance = 6.65;
  const active = () => {
    const s = stats.getState();
    return s.mode === 2 && s.status === "running" && !s.paused && !s.panel;
  };
  const stop = () => {
    keys.clear();
    pointers.clear();
  };
  function reset() {
    azimuth = 0;
    elevation = neutral;
    radius = 6.65;
    // Choose the closest equivalent angle after any number of revolutions.
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  }
  function changeAngle(delta: number) {
    azimuth += delta;
    const turns = Math.round(azimuth / circle) * circle;
    azimuth -= turns;
    yaw -= turns;
  }
  function tilt(delta: number) {
    elevation = clamp(elevation + delta, 0.015, 1.35);
  }
  function zoom(factor: number) {
    radius = clamp(radius * factor, 3.25, 10);
  }
  const unsubscribe = stats.subscribe((next, prev) => {
    if (next.mode !== prev.mode || next.paused || next.status !== "running")
      stop();
    if (next.mode !== prev.mode) {
      reset();
      yaw = 0;
      pitch = neutral;
      distance = clearance = radius;
      canvas.classList.toggle("orbit", next.mode === 2);
    }
  });
  canvas.classList.toggle("orbit", stats.getState().mode === 2);
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!active() || e.button !== 0 || pointers.size >= 2) return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
    },
    opts,
  );
  const release = (e: PointerEvent) => pointers.delete(e.pointerId);
  for (const event of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    canvas.addEventListener(event, release, opts);
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const p = pointers.get(e.pointerId);
      if (!p || !active()) return;
      if (pointers.size === 2) {
        for (const other of pointers.values())
          if (other !== p) {
            const prev = p.distanceTo(other);
            const now = Math.hypot(e.clientX - other.x, e.clientY - other.y);
            if (prev > 8 && now > 8) zoom(prev / now);
          }
      } else {
        const speed = usePrefs.getState().sensitivity;
        changeAngle(
          (-(e.clientX - p.x) * circle * speed) /
            Math.max(320, canvas.clientWidth),
        );
        tilt(
          ((e.clientY - p.y) * 2 * speed) / Math.max(300, canvas.clientHeight),
        );
      }
      p.set(e.clientX, e.clientY);
    },
    opts,
  );
  canvas.addEventListener(
    "dblclick",
    () => {
      if (active()) reset();
    },
    opts,
  );
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!active() || e.ctrlKey) return;
      e.preventDefault();
      zoom(
        Math.exp(
          clamp(e.deltaY * (e.deltaMode ? 16 : 1) * 0.0014, -0.45, 0.45),
        ),
      );
    },
    { ...opts, passive: false },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (!active() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "KeyF") reset();
      if (e.code === "KeyB") {
        const rear = (azimuth < 0 ? -1 : 1) * Math.PI;
        changeAngle(
          Math.abs(rear - azimuth) < 0.01 ? -azimuth : rear - azimuth,
        );
      }
      if (["KeyJ", "KeyL", "KeyI", "KeyK"].includes(e.code)) keys.add(e.code);
    },
    opts,
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), opts);
  window.addEventListener("blur", stop, opts);
  return {
    update(camera: T.PerspectiveCamera, dt: number, x: number, z: number) {
      const rate = usePrefs.getState().sensitivity * dt;
      changeAngle(
        (Number(keys.has("KeyJ")) - Number(keys.has("KeyL"))) * rate * 2.2,
      );
      tilt((Number(keys.has("KeyI")) - Number(keys.has("KeyK"))) * rate * 1.3);
      yaw = damp(yaw, azimuth, 16, dt);
      pitch = damp(pitch, elevation, 14, dt);
      distance = damp(distance, radius, 12, dt);
      const heading = Math.atan((center(z + 4) - center(z - 5)) / 9) + yaw;
      const dx = Math.sin(heading),
        dz = Math.cos(heading);
      const ground = distance * Math.cos(pitch);
      const limit = clearRadius(x, z, dx, dz, ground, rocks);
      clearance = Math.min(limit, damp(clearance, limit, 6, dt));
      // Raise the view when the horizontal orbit must shrink near a bank.
      const height =
        distance * Math.sin(pitch) + Math.max(0, ground - clearance) * 0.63;
      camera.position.set(
        x + dx * clearance,
        0.55 + height,
        z + dz * clearance,
      );
      camera.lookAt(x, 0.55, z);
      camera.rotateX(0.137 * Math.cos(pitch));
      camera.fov = 55;
      camera.updateProjectionMatrix();
    },
    dispose() {
      unsubscribe();
      controller.abort();
    },
  };
}
