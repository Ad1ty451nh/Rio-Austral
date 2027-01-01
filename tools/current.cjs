const sharp = require("sharp");
let n = 512,
  seed = 42,
  r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  h = new Float32Array(n * n);
for (let m = 4; m <= 256; m *= 2) {
  let a = Float32Array.from({ length: m * m }, r),
    at = (x, y) => a[(y % m) * m + (x % m)],
    smooth = (t) => t * t * (3 - 2 * t);
  for (let i = 0; i < h.length; i++) {
    let u = ((i % n) * m) / n,
      v = (Math.floor(i / n) * m) / n,
      x = Math.floor(u),
      y = Math.floor(v),
      f = smooth(u - x),
      g = smooth(v - y);
    h[i] +=
      ((at(x, y) * (1 - f) + at(x + 1, y) * f) * (1 - g) +
        (at(x, y + 1) * (1 - f) + at(x + 1, y + 1) * f) * g -
        0.5) *
      Math.pow(4 / m, 0.72);
  }
}
let pixels = Buffer.alloc(n * n * 3),
  cl = (x) => Math.min(255, Math.max(0, x));
for (let i = 0; i < h.length; i++) {
  pixels[i * 3] = cl(128 + (h[i] - h[(i + 1) % h.length]) * 3100);
  pixels[i * 3 + 1] = cl(128 + (h[i] - h[(i + n) % h.length]) * 3100);
  pixels[i * 3 + 2] = cl(128 + h[i] * 175);
}
sharp(pixels, { raw: { width: n, height: n, channels: 3 } })
  .webp({ lossless: true })
  .toFile("public/current.webp");
