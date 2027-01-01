import { nearestZ } from "../environment/channel";
import * as T from "three/webgpu";
import { seed } from "../environment/channel";

// One pool, two alternating bursts. Droplets keep their world-space position
// when the boat changes direction or pulls ahead of a stroke.
export function paddleSpray(scene: T.Scene) {
  const count = 64,
    random = seed(161);
  const drops = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({
      color: 0xe4faff,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    }),
    count,
  );
  scene.add(drops);
  drops.frustumCulled = false;
  drops.layers.set(1);
  drops.visible = false;
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const matrix = new T.Matrix4();
  const water = Array.from({ length: count }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 0,
  }));
  let cursor = 0;
  const pos = new T.Vector3();
  return {
    reset() {
      for (const d of water) d.size = 0;
      drops.visible = false;
    },
    burst(tip: T.Vector3, root: T.Group, speed: number) {
      root.updateMatrix();
      pos.copy(tip).applyMatrix4(root.matrix);
      for (let i = 0; i < 28; i++) {
        const d = water[cursor++ % count];
        d.x = pos.x + (random() - 0.5) * 0.15;
        d.y = 0.058;
        d.z = pos.z + (random() - 0.5) * 0.15;
        d.vx = (random() - 0.5) * 1.55;
        d.vy = 0.63 + random() * 1.85;
        d.vz = (random() - 0.5) * 1.5 - speed * 0.13;
        d.size = 0.006 + random() * 0.014;
      }
      drops.visible = true;
    },
    update(dt: number, boatZ: number) {
      if (!drops.visible || dt === 0) return;
      let active = 0;
      for (const d of water) {
        if (!d.size) continue;
        d.vy -= 9.8 * dt;
        d.y += d.vy * dt;
        d.x += d.vx * dt;
        d.z = nearestZ(d.z + d.vz * dt, boatZ);
        if (d.y < 0) {
          d.size = 0;
          continue;
        }
        const radius = d.size * Math.min(1, d.y * 9);
        matrix.makeScale(radius, radius * (1 + Math.abs(d.vy) * 0.55), radius);
        matrix.setPosition(d.x, d.y, d.z);
        drops.setMatrixAt(active++, matrix);
      }
      drops.count = active;
      drops.visible = active > 0;
      drops.instanceMatrix.needsUpdate = true;
    },
  };
}
