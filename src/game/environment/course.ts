import { center, seed, slope, width } from "./channel";
export type Boulder = Readonly<{ x: number; z: number; r: number }>;
export type Gate = Readonly<{ x: number; z: number; halfWidth: number }>;
export type Course = Readonly<{
  id: string;
  startZ: number;
  length: number;
  gates: readonly Gate[];
  rocks: readonly Boulder[];
  center: (z: number) => number;
  width: (z: number) => number;
}>;

// The final rock layer uses its own fixed stream. A layout change requires a new course id.
export function largeStones(chunk: number) {
  const rng = seed(382 + chunk);
  for (let i = 0; i < 370 * 6 + 596 * 9; i++) rng();
  return Array.from({ length: 18 }, () => {
    const side = rng() > 0.5 ? 1 : -1,
      z = 18 - chunk * 27 - rng() * 27,
      d = rng() * 5 - 2.4;
    const x = center(z) + side * (width(z) + d),
      y = slope(d, z, side);
    const size = 1.05 * (0.45 + rng() * 1.48);
    return {
      x,
      y,
      z,
      size,
      height: size * (0.55 + rng() * 0.53),
      rx: rng() * 0.45,
      ry: rng() * 6,
      rz: rng() * 0.62,
      tint: rng(),
    };
  });
}
export const chunks = [
  0, 1, 2, 3, 4, 5, 6, 7, -1, -2, -3, -4, -5, -6, -7, -8,
] as const;
const startZ = 6;
export const valley: Course = Object.freeze({
  id: "valle-escondido-v2",
  startZ,
  length: 140,
  center,
  width,
  gates: Object.freeze(
    [-2.3, 2.6, 0.4, -3, 2.7, -1.7].map((offset, i) => {
      const z = startZ - (i + 1) * 21;
      return Object.freeze({ x: center(z) + offset, z, halfWidth: 2 });
    }),
  ),
  rocks: Object.freeze(
    chunks
      .flatMap(largeStones)
      .filter(({ y, size }) => y > -size * 0.58 && y < 0.2)
      .map(({ x, z, size }) => Object.freeze({ x, z, r: size * 0.98 })),
  ),
});
