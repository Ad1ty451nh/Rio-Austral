import { nearestZ } from "../environment/channel";
import type { Course } from "../environment/course";
export type Input = Readonly<{ steer: number; boost: boolean; brake: boolean }>;
export const idle: Input = Object.freeze({
  steer: 0,
  boost: false,
  brake: false,
});
export const stepSeconds = 1 / 60;
export type PlayerState = Readonly<{
  id: string;
  distance: number;
  lane: number;
  speed: number;
  lateralSpeed: number;
  cooldown: number;
  phase: number;
  effort: number;
}>;
export type Effect = Readonly<{ type: "stroke" | "impact"; side: number }>;
export function playerAtStart(id: string): PlayerState {
  return {
    id,
    distance: 0,
    lane: 0,
    speed: 0,
    lateralSpeed: 0,
    cooldown: 0,
    phase: 0,
    effort: 0,
  };
}
const damp = (value: number, target: number, rate: number) =>
  target + (value - target) * Math.exp(-rate * stepSeconds);
const clamp = (value: number, bound: number) =>
  Math.min(bound, Math.max(-bound, value));
export function pose(course: Course, p: PlayerState) {
  const z = course.startZ - p.distance;
  return {
    x: course.center(z) + p.lane,
    z,
    yaw: Math.atan(
      (course.center(z + 2) - course.center(z - 2)) / 4 -
        p.lateralSpeed * 0.091,
    ),
  };
}
export function move(
  course: Course,
  p: PlayerState,
  input: Input,
  free = false,
) {
  const effects: Effect[] = [];

  const target = free
    ? input.boost === input.brake
      ? 0
      : input.boost
        ? 5.8
        : -4.2
    : input.brake
      ? 0
      : input.boost
        ? 6.7
        : 3.6;
  let speed = damp(p.speed, target, free && !target ? 1.65 : 2.9);
  if (free && !target && Math.abs(speed) < 0.018) speed = 0;
  const next = p.distance + speed * stepSeconds;
  const distance = free
      ? course.startZ - nearestZ(course.startZ - next)
      : Math.min(course.length, next),
    z = course.startZ - distance;
  let lateralSpeed = damp(p.lateralSpeed, clamp(input.steer, 1) * 4.8, 5.3);
  if (free && !input.steer && Math.abs(lateralSpeed) < 0.018) lateralSpeed = 0;
  let lane = p.lane + lateralSpeed * stepSeconds,
    cooldown = Math.max(0, p.cooldown - stepSeconds);
  const edge = course.width(z) - 1.65,
    x = course.center(z) + lane;
  const collision =
    cooldown === 0 &&
    course.rocks.some(
      (r) => (x - r.x) ** 2 + nearestZ(z - r.z) ** 2 < (r.r + 0.44) ** 2,
    );
  if (Math.abs(lane) > edge || collision) {
    const side = Math.sign(lane) || 1;
    lane = clamp(lane, edge);
    lateralSpeed = -side * 3.8;
    if (!cooldown) {
      speed *= 0.48;
      cooldown = 0.69;
      effects.push({ type: "impact", side });
    }
  }
  const pace = Math.abs(speed);
  const phase =
    p.phase + stepSeconds * (free && pace === 0 ? 0 : 1.5 + pace * 0.68);
  const effort = damp(p.effort, Math.min(1, pace * 0.46), 5);
  const stroke = Math.floor(phase / Math.PI + 0.61);
  if (stroke !== Math.floor(p.phase / Math.PI + 0.61) && effort > 0.65)
    effects.push({ type: "stroke", side: stroke % 2 ? -1 : 1 });
  const player: PlayerState = {
    id: p.id,
    distance,
    lane,
    speed,
    lateralSpeed,
    cooldown,
    phase,
    effort,
  };
  return { player, effects };
}
