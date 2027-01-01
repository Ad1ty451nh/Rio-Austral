import * as T from "three/webgpu";
import { center, width } from "../environment/channel";
import { kayak } from "./kayak";
import { stats, usePrefs } from "../../config";
import { ambience, splash, unlock } from "../audio";
import type { Boulder } from "../water/wakes";
import { paddleSpray } from "./spray";
import { combine } from "../rendering/batch";
const { damp, clamp } = T.MathUtils;
export const finish = 140;

// Only GPU settings rebuild the renderer. Carry the active run across that boundary.
type Snapshot = {
  distance: number;
  speed: number;
  lane: number;
  v: number;
  phase: number;
  effort: number;
  score: number;
  hit: number;
  prevStroke: number;
  gates: { passed: boolean; color: number; glow: number }[];
};
let saved: Snapshot | undefined;
export function run(scene: T.Scene, rocks: Boulder[]) {
  const craft = kayak();
  scene.add(craft.root);
  const foam = paddleSpray(scene);
  const pole = new T.CylinderGeometry(0.052, 0.085, 1.37, 10),
    ring = new T.SphereGeometry(1, 14, 10);
  const white = new T.MeshStandardMaterial({ color: 0xfff6df });
  const gates = [-2.3, 2.6, 0.4, -3, 2.7, -1.7].map((offset, i) => {
    const z = 6 - (i + 1) * 21,
      x = center(z) + offset;
    const material = new T.MeshStandardMaterial({
      color: 0xffab0c,
      emissive: 0x663300,
    });
    const pair = new T.Group();
    pair.position.set(x, 0, z);
    scene.add(pair);
    for (const side of [-1, 1]) {
      const post = new T.Mesh(pole, material);
      post.position.set(side * 2, 0.63, 0);
      pair.add(post);
      const base = new T.Mesh(ring, material);
      base.position.set(side * 2, 0.14, 0);
      base.scale.set(0.25, 0.22, 0.25);
      pair.add(base);
      for (const y of [0.89, 1.19]) {
        const band = new T.Mesh(ring, white);
        band.position.set(side * 2, y, 0);
        band.scale.set(0.074, 0.087, 0.074);
        pair.add(band);
      }
    }
    for (const mat of [white, material]) {
      const parts = pair.children.filter(
        (m): m is T.Mesh => m instanceof T.Mesh && m.material === mat,
      );
      pair.add(combine(parts, mat));
    }
    return { x, z, pair, material, passed: false };
  });
  const keys = new Set<string>(),
    controller = new AbortController(),
    opts = { signal: controller.signal };
  let distance = 0,
    speed = 0,
    lane = 0,
    v = 0,
    phase = 0,
    effort = 0,
    score = 0,
    hit = 0,
    prevStroke = 0;
  if (saved && stats.getState().status !== "ready") {
    ({ distance, speed, lane, v, phase, effort, score, hit, prevStroke } =
      saved);
    saved.gates.forEach(({ passed, color, glow }, i) => {
      const g = gates[i];
      g.passed = passed;
      g.material.color.setHex(color);
      g.material.emissive.setHex(glow);
    });
  }
  saved = undefined;
  let framing = stats.getState().status === "ready" ? 1 : 0;
  const look = new T.Vector3(),
    pos = new T.Vector3();

  function reset(home = false) {
    distance = speed = lane = v = phase = score = effort = hit = prevStroke = 0;
    keys.clear();
    foam.reset();
    for (const g of gates) {
      g.passed = false;
      g.material.color.setHex(0xffab0c);
      g.material.emissive.setHex(0x663300);
    }
    stats.setState({
      distance: 0,
      score: 0,
      results: [],
      status: home ? "ready" : "running",
      panel: "",
      paused: home && usePrefs.getState().reduce,
      mode: 0,
    });
  }
  function action(key: string) {
    unlock();
    if (key === "HomeMenu") {
      reset(true);
      return;
    }
    if (
      key === "KeyR" ||
      (key === "Enter" && stats.getState().status !== "running")
    )
      reset();
    if (key === "KeyC" && stats.getState().status === "running")
      stats.setState((s) => ({ mode: (s.mode + 1) % 3 }));
    if (
      [
        "KeyA",
        "KeyD",
        "ArrowLeft",
        "ArrowRight",
        "KeyW",
        "KeyS",
        "ArrowUp",
        "ArrowDown",
      ].includes(key)
    ) {
      if (stats.getState().status === "ready") reset();
      keys.add(key);
    }
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        !stats.getState().ready ||
        stats.getState().panel ||
        document.querySelector("dialog[open]") ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (e.code === "Enter" && e.target instanceof HTMLButtonElement) return;
      action(e.code);
    },
    opts,
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), opts);
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      if (stats.getState().status === "running")
        stats.setState({ paused: true });
    },
    opts,
  );
  window.addEventListener(
    "river-control",
    (e) => {
      const { code, down } = (e as CustomEvent).detail;
      if (down) action(code);
      else keys.delete(code);
    },
    opts,
  );
  function pressed(a: string, b: string) {
    return Number(keys.has(a) || keys.has(b));
  }
  return {
    update(t: number, dt: number, camera: T.PerspectiveCamera) {
      const state = stats.getState(),
        scenic = state.mode === 2,
        first = state.mode === 1;
      if (state.paused) keys.clear();
      const prefs = usePrefs.getState();
      const playing = state.status === "running" && !state.paused;
      ambience(
        prefs.muted || document.hidden
          ? 0
          : prefs.volume * (playing ? 1 : state.status === "ready" ? 0.32 : 0),
        speed,
        prefs.environment,
      );
      const turn = pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft");
      let strokeSide = 0;
      if (playing) {
        const target = pressed("KeyS", "ArrowDown")
          ? 0
          : pressed("KeyW", "ArrowUp")
            ? 6.7
            : 3.6;
        speed = damp(speed, target, 2.9, dt);
        distance = Math.min(finish, distance + speed * dt);
        const z = 6 - distance;
        v = damp(v, turn * 4.8, 5.3, dt);
        lane += v * dt;
        hit = Math.max(0, hit - dt);
        const edge = width(z) - 1.65;
        const rock = rocks.find(
          (r) => Math.hypot(center(z) + lane - r.x, z - r.z) < r.r + 0.44,
        );
        if (Math.abs(lane) > edge || (rock && hit === 0)) {
          const side = Math.sign(lane) || 1;
          lane = clamp(lane, -edge, edge);
          v = -side * 3.8;
          if (!hit) {
            speed *= 0.48;
            hit = 0.69;
            splash(side, true);
          }
        }
        for (const g of gates)
          if (!g.passed && z <= g.z) {
            g.passed = true;
            const ok = Math.abs(center(z) + lane - g.x) < 2;
            if (ok) score++;
            stats.setState((s) => ({ results: [...s.results, ok] }));
            g.material.color.setHex(ok ? 0x25ffab : 0x667783);
            g.material.emissive.setHex(ok ? 0x095843 : 0x161e22);
          }
        if (state.distance !== Math.floor(distance) || state.score !== score)
          stats.setState({ distance: Math.floor(distance), score });
        if (distance === finish)
          stats.setState({ status: "finished", paused: true });
        phase += dt * (1.5 + speed * 0.68);
        effort = damp(effort, Math.min(1, speed * 0.46), 5, dt);
        const stroke = Math.floor(phase / Math.PI + 0.61);
        if (stroke !== prevStroke && effort > 0.65) {
          strokeSide = stroke % 2 ? -1 : 1;
          splash(strokeSide);
        }
        prevStroke = stroke;
      }
      const z = 6 - distance,
        x = center(z) + lane;
      const yaw = Math.atan((center(z + 2) - center(z - 2)) / 4 - v * 0.091);
      craft.root.position.set(
        x,
        0.024 * Math.sin(t * 3.4) + 0.019 * Math.cos(phase * 2),
        z,
      );
      craft.root.rotation.y = yaw;
      craft.update(t, phase, effort, v / 4.8, first);
      if (strokeSide) foam.burst(craft.blade(strokeSide), craft.root, speed);
      foam.update(playing ? dt : 0);
      for (const g of gates) {
        g.pair.visible = scenic || g.z < z + 8;
        g.pair.position.y = 0.055 * Math.sin(t * 2.3 + g.z);
      }
      if (!scenic) {
        const followYaw = Math.atan((center(z + 4) - center(z - 5)) / 9);
        const back = first
          ? 0.02
          : 4.35 + Math.max(0, 0.84 - camera.aspect) * 2.6;
        pos.set(
          x + Math.sin(followYaw) * back,
          first ? 1.04 : 1.82,
          z + Math.cos(followYaw) * back,
        );
        look.set(
          x - Math.sin(followYaw) * 5 - (first ? v * 0.21 : 0),
          first ? 0.39 : 0.43,
          z - Math.cos(followYaw) * 5,
        );
        camera.position.copy(pos);
        camera.lookAt(look);
        framing = prefs.reduce
          ? Number(state.status === "ready")
          : damp(framing, Number(state.status === "ready"), 5.5, dt);
        if (framing > 0.0001 && !first) {
          const sway = prefs.reduce ? 0 : Math.sin(t * 0.22);
          camera.rotateY(
            framing * (Math.min(camera.aspect * 0.165, 0.36) + sway * 0.018),
          );
          camera.rotateX(framing * (0.045 + 0.009 * sway));
        }
        camera.fov = first ? 76 : 57 + framing * 4;
        camera.updateProjectionMatrix();
      }
      return { x, z, speed, yaw };
    },
    dispose: () => {
      controller.abort();
      saved = {
        distance,
        speed,
        lane,
        v,
        phase,
        effort,
        score,
        hit,
        prevStroke,
        gates: gates.map((g) => ({
          passed: g.passed,
          color: g.material.color.getHex(),
          glow: g.material.emissive.getHex(),
        })),
      };
    },
  };
}
