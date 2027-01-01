import * as T from "three/webgpu";
export type Boulder = { x: number; z: number; r: number };
// A single world-space mask replaces a loop over all rocks per water fragment.
// R is a broken bow wave, G is the V-shaped trail, B is contact darkening.
export const wakeBounds = { width: 48, length: 192, left: -24, start: -174 };
export function wakeMap(rocks: Boulder[]) {
  const { width, length, left, start } = wakeBounds;
  const resolution = 8,
    columns = width * resolution,
    rows = length * resolution;
  const pixels = new Uint8Array(columns * rows * 4);
  for (const { x, z, r } of rocks) {
    const cx = (x - left) * resolution,
      cy = (z - start) * resolution,
      radius = r * resolution;
    for (
      let j = Math.max(0, Math.floor(cy - 5 * radius));
      j < Math.min(rows, cy + 1.7 * radius);
      j++
    ) {
      for (
        let i = Math.max(0, Math.floor(cx - 2.7 * radius));
        i < Math.min(columns, cx + 2.7 * radius);
        i++
      ) {
        const dx = Math.abs((i - cx) / radius),
          dz = (j - cy) / radius,
          d = Math.hypot(dx, dz);
        const k = (j * columns + i) * 4;
        const bow = Math.exp(-11 * (d - 1.07) ** 2);
        const wake =
          dz < 0 ? Math.exp(-6 * (dx - 1 + dz * 0.25) ** 2 + dz * 0.55) : 0;
        pixels[k] = Math.max(pixels[k], 255 * bow);
        pixels[k + 1] = Math.max(pixels[k + 1], 255 * wake);
        pixels[k + 2] = Math.max(pixels[k + 2], 255 * Math.exp(-d * d * 0.63));
        pixels[k + 3] = 255;
      }
    }
  }
  const map = new T.DataTexture(pixels, columns, rows);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
