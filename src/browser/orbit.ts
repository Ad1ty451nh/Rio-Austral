import * as T from "three/webgpu";
import { usePrefs, stats } from "../config";
const { damp, clamp } = T.MathUtils;
const circle = 2 * Math.PI;
const neutral = 0.292;
export function orbitInput(canvas: HTMLCanvasElement) {
  const controller = new AbortController(),
    opts = { signal: controller.signal };
  const pointers = new Map<number, T.Vector2>(),
    keys = new Set<string>();
  let azimuth = 0,
    elevation = neutral,
    yaw = 0,
    pitch = neutral,
    radius = 6.65,
    distance = 6.65;
  const active = () => {
    const s = stats.getState();
    return s.status === "running" && !s.paused && !s.panel;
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
    elevation = clamp(
      elevation + delta,
      stats.getState().mode === 1 ? -1.05 : 0.015,
      1.35,
    );
  }
  function zoom(factor: number) {
    radius = clamp(radius * factor, 3.25, 10);
  }
  const unsubscribe = stats.subscribe((next, prev) => {
    if (next.mode !== prev.mode || next.paused || next.status !== "running")
      stop();
    if (next.status !== prev.status)
      canvas.classList.toggle("orbit", next.status === "running");
    if (
      next.mode !== prev.mode ||
      next.status === "ready" ||
      (next.results !== prev.results && next.results.length === 0)
    ) {
      reset();
      yaw = 0;
      pitch = neutral;
      distance = radius;
    }
  });
  canvas.classList.toggle("orbit", stats.getState().status === "running");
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
    sample(dt: number) {
      const rate = usePrefs.getState().sensitivity * dt;
      changeAngle(
        (Number(keys.has("KeyJ")) - Number(keys.has("KeyL"))) * rate * 2.2,
      );
      tilt((Number(keys.has("KeyI")) - Number(keys.has("KeyK"))) * rate * 1.3);
      yaw = damp(yaw, azimuth, 16, dt);
      pitch = damp(pitch, elevation, 14, dt);
      distance = damp(distance, radius, 12, dt);
      return { yaw, pitch, distance };
    },
    dispose() {
      unsubscribe();
      controller.abort();
    },
  };
}
