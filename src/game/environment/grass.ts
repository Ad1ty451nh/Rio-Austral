import * as T from "three/webgpu";
import { center, seed, slope, width } from "./channel";

// Share a tuft of curved blades across the near riverbank.
export function grass(density: number) {
  const rng = seed(1505),
    vertices: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < 11; i++) {
    const theta = rng() * Math.PI * 2,
      dx = Math.sin(theta),
      dz = Math.cos(theta);
    const h = 0.18 + rng() * 0.32,
      lean = 0.12 + rng() * 0.19;
    const base = rng() * 0.16;
    function point(t: number, side: number) {
      const d = base + lean * t * t,
        w = 0.016 * side * (1 - t);
      vertices.push(dx * d + dz * w, h * t, dz * d - dx * w);
      colors.push(0.04 + 0.39 * t, 0.06 + 0.42 * t, 0.01 + 0.09 * t);
    }
    point(0, -1);
    point(0, 1);
    point(0.58, 1);
    point(0.58, 1);
    point(0.58, -1);
    point(0, -1);
    point(0.58, -1);
    point(0.58, 1);
    point(1, 0);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const blades = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  return (start: number) => {
    const rng = seed(2048 - start * 13);
    const batch = new T.InstancedMesh(geo, blades, Math.floor(685 * density));
    batch.layers.set(1);
    const obj = new T.Object3D();
    for (let i = 0; i < batch.count; i++) {
      const side = rng() < 0.5 ? -1 : 1,
        z = start - rng() * 27,
        d = 1.32 + rng() * 3.65;
      obj.position.set(
        center(z) + side * (width(z) + d),
        slope(d, z, side) - 0.095,
        z,
      );
      obj.scale.setScalar(0.52 + rng() * 0.63 + 0.21 * Math.sin(z * 1.6));
      obj.rotation.y = rng() * 6.28;
      obj.updateMatrix();
      batch.setMatrixAt(i, obj.matrix);
      batch.setColorAt(i, new T.Color().setScalar(0.34 + rng() * 0.6));
    }
    return batch;
  };
}
