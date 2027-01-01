import { stats, cameraNames } from "../config";
import { unlock } from "../game/audio";
import { valley } from "../game/environment/course";
import { createSession, type Command } from "../game/simulation/session";
import type { Input } from "../game/simulation/movement";

export const session = createSession(valley);
let lastClock = 0;
export function advanceClock(now: number) {
  const seconds = Math.max(0, (now - lastClock) / 1000);
  lastClock = now;
  return seconds;
}
const keys = new Set<string>();
export function publish() {
  const { player, status, paused, results } = session.state;
  const { free, travelled } = session.state;
  const elapsed = Math.floor(session.state.elapsed);
  const distance = free
      ? Math.floor(travelled * 10) / 10
      : Math.floor(player.distance),
    old = stats.getState();
  if (
    old.distance !== distance ||
    old.free !== free ||
    old.elapsed !== elapsed ||
    old.status !== status ||
    old.paused !== paused ||
    old.results !== results
  )
    stats.setState({
      distance,
      free,
      elapsed,
      status,
      paused,
      results,
      score: free ? 0 : results.filter(Boolean).length,
    });
}
export function dispatch(action: Command) {
  keys.clear();
  const seconds = advanceClock(performance.now());
  if (action === "pause" && session.state.free)
    session.advance(0, readInput(), seconds);
  session.dispatch(action);
  publish();
  if (action !== "pause")
    stats.setState(
      action === "resume" ? { panel: "" } : { panel: "", mode: 0 },
    );
}
export function control(key: string, down = true) {
  if (!down) {
    keys.delete(key);
    return;
  }
  unlock();
  if (key === "FreeKayaking") return dispatch("free");
  if (key === "KeyR") return dispatch("restart");
  if (key === "HomeMenu") {
    dispatch("home");
    return;
  }
  if (key === "Enter" && session.state.status !== "running") dispatch("start");
  if (key === "KeyC" && session.state.status === "running")
    stats.setState((s) => ({ mode: (s.mode + 1) % cameraNames.length }));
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
    if (session.state.status === "ready") dispatch("start");
    if (!session.state.paused) keys.add(key);
  }
}

export function bindInput() {
  const controller = new AbortController(),
    opts = { signal: controller.signal };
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
      control(e.code);
    },
    opts,
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), opts);
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      if (session.state.status === "running") dispatch("pause");
    },
    opts,
  );

  return () => {
    controller.abort();
    keys.clear();
  };
}
function pressed(a: string, b: string) {
  return Number(keys.has(a) || keys.has(b));
}

export function readInput(): Input {
  return {
    steer: pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft"),
    boost: !!pressed("KeyW", "ArrowUp"),
    brake: !!pressed("KeyS", "ArrowDown"),
  };
}
