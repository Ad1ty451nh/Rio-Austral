import { nearestZ } from "../environment/channel";
import type { Course } from "../environment/course";
import {
  move,
  playerAtStart,
  pose,
  stepSeconds,
  type Effect,
  type Input,
  type PlayerState,
} from "./movement";

export type RunState = Readonly<{
  version: 2;
  free: boolean;
  travelled: number;
  elapsed: number;
  courseId: string;
  tick: number;
  player: PlayerState;
  status: "ready" | "running" | "finished";
  paused: boolean;
  results: readonly boolean[];
}>;
export type Command =
  "free" | "start" | "restart" | "home" | "pause" | "resume";
export function initialState(course: Course, id = "player"): RunState {
  return {
    version: 2,
    free: false,
    travelled: 0,
    elapsed: 0,
    courseId: course.id,
    tick: 0,
    player: playerAtStart(id),
    status: "ready",
    paused: false,
    results: [],
  };
}
export function command(
  course: Course,
  s: RunState,
  action: Command,
): RunState {
  switch (action) {
    case "home":
      return initialState(course, s.player.id);
    case "free":
    case "start":
    case "restart":
      return {
        ...initialState(course, s.player.id),
        free: action === "restart" ? s.free : action === "free",
        status: "running",
      };
    case "pause":
    case "resume":
      return s.status === "running" ? { ...s, paused: action === "pause" } : s;
  }
}
// Exactly one tick. The caller controls time and supplies intent, never key codes.
export function step(
  course: Course,
  s: RunState,
  input: Input,
): { state: RunState; effects: Effect[] } {
  if (s.courseId !== course.id || s.version !== 2)
    throw new Error("Incompatible course or state version");
  if (s.status !== "running" || s.paused) return { state: s, effects: [] };
  const { player, effects } = move(course, s.player, input, s.free);
  const { x, z } = pose(course, player);
  if (s.free) {
    // Measure the horizontal path after constraints, excluding bobbing and sub-millimetre drift.
    const before = pose(course, s.player);
    const delta = Math.hypot(x - before.x, nearestZ(z - before.z));
    return {
      state: {
        ...s,
        player,
        tick: s.tick + 1,
        travelled: s.travelled + (delta >= 0.0003 ? delta : 0),
      },
      effects,
    };
  }
  let results = s.results;
  while (results.length < course.gates.length) {
    const gate = course.gates[results.length];
    if (z > gate.z) break;
    results = [...results, Math.abs(x - gate.x) < gate.halfWidth];
  }
  const done = player.distance >= course.length;
  return {
    state: {
      ...s,
      tick: s.tick + 1,
      player,
      results,
      status: done ? "finished" : "running",
      paused: done,
    },
    effects,
  };
}

// One owner per single-player session. Renderers can be replaced without touching it.
export function createSession(course: Course, id = "player") {
  let state = initialState(course, id),
    fraction = 0;
  return {
    course,
    get state() {
      return state;
    },
    snapshot(): RunState {
      return structuredClone(state);
    },
    restore(copy: RunState) {
      if (
        copy.version !== 2 ||
        copy.courseId !== course.id ||
        copy.player.id !== id ||
        copy.results.length > course.gates.length
      )
        throw new Error("Incompatible saved run");
      state = structuredClone(copy);
      fraction = 0;
    },
    dispatch(action: Command) {
      state = command(course, state, action);
      fraction = 0;
    },
    advance(seconds: number, input: Input, activeSeconds = seconds) {
      const effects: Effect[] = [];
      if (state.paused || state.status !== "running") return effects;
      if (
        !Number.isFinite(seconds) ||
        seconds < 0 ||
        !Number.isFinite(activeSeconds) ||
        activeSeconds < 0
      )
        throw new RangeError("Invalid elapsed time");
      if (state.free)
        state = { ...state, elapsed: state.elapsed + activeSeconds };
      fraction += seconds / stepSeconds;
      while (fraction >= 1 - 1e-9 && !state.paused) {
        const next = step(course, state, input);
        state = next.state;
        effects.push(...next.effects);
        fraction -= 1;
      }
      return effects;
    },
  };
}
