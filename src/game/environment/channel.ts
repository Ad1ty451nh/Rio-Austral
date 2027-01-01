// A ring of 16 sections keeps coordinates bounded even during very long trips.
export const period = 16 * 27;
export const nearestZ = (z: number, origin = 0) =>
  z - period * Math.round((z - origin) / period);
function periodic(z: number, sample: (z: number) => number) {
  const local = z - period * Math.floor((z + 198) / period);
  if (local <= 165) return sample(local);
  const t = (local - 165) / 69,
    mix = t * t * (3 - 2 * t);
  return sample(local) * (1 - mix) + sample(local - period) * mix;
}
export const center = (z: number) => periodic(z, bend);
export const width = (z: number) => periodic(z, span);
export const slope = (d: number, z: number, side: number) =>
  periodic(z, (v) => height(d, v, side));
const bend = (z: number) =>
  4 * Math.sin(z * 0.072) + 7 * Math.sin(z * 0.037) - 0.5;
const span = (z: number) =>
  9 + 1.2 * Math.cos(z * 0.17) + 0.55 * Math.sin(z * 0.39);
function height(d: number, z: number, side: number) {
  return (
    -0.45 +
    Math.min(3, d) * 0.36 +
    Math.max(0, d - 2) *
      (0.43 +
        0.22 * Math.sin(z * 0.094 + side * 2) +
        0.11 * Math.sin(d * 0.24 + z * 0.09)) +
    0.21 * Math.sin(z * 0.93 + d) +
    0.12 * Math.cos(z * 1.6 - d * 3)
  );
}
export function seed(n: number) {
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
