import type { Course } from "../environment/course";
import * as T from "three/webgpu";
import { texture, uv as surfaceUV, vec3, mix, smoothstep } from "three/tsl";
import { banks } from "../environment/banks";
import { river } from "../water/river";
import { wakeMap } from "../water/wakes";
import { seed, nearestZ } from "../environment/channel";
import type { Profile } from "../rendering/profile";
export async function valle(scene: T.Scene, p: Profile, course: Course) {
  const loader = new T.TextureLoader();
  const [sky, trees, noise] = await Promise.all(
    ["andes", "trees", "current"].map((n) =>
      loader.loadAsync("/" + n + ".webp"),
    ),
  );
  sky.colorSpace = trees.colorSpace = T.SRGBColorSpace;
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  scene.background = new T.Color("#96c6e1");
  // Curved panorama gives the drag camera room to turn without stretching the peaks.
  // A complete turn advances two texture widths, so the mirrored plate joins at the back.
  sky.wrapS = T.MirroredRepeatWrapping;
  const dome = new T.CylinderGeometry(295, 295, 820, 160, 1, true);
  const uv = dome.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const angle = Math.PI * (1 - 2 * uv.getX(i));
    const u = 0.676 + angle / Math.PI + 0.189 * Math.sin(angle);
    uv.setXY(i, u, ((uv.getY(i) - 0.5) * 1.65 * 820) / 590 + 0.39);
  }
  // Fade the bottom of the sky plate into the same haze as the distant bank.
  const horizon = new T.MeshBasicNodeMaterial({ fog: false, side: T.BackSide });
  horizon.colorNode = mix(
    vec3(0.417, 0.594, 0.667),
    texture(sky).rgb,
    smoothstep(0.34, 0.565, surfaceUV().y),
  );
  const mountain = new T.Mesh(dome, horizon);
  scene.add(mountain);
  const sun = new T.DirectionalLight(0xffeed4, 2.45);
  sun.position.set(-24, 32, -31);
  sun.target.position.set(0, 0, -12);
  sun.castShadow = !!p.shadow;
  sun.shadow.mapSize.setScalar(p.shadow || 512);
  Object.assign(sun.shadow.camera, {
    left: -32,
    right: 32,
    top: 32,
    bottom: -32,
    near: 0.1,
    far: 105,
  });
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.0003;
  scene.add(sun, sun.target, new T.HemisphereLight(0xdfefff, 0xaaa17c, 1.54));
  const rocks = course.rocks;
  banks(scene, trees, noise, p);
  const wakes = wakeMap(rocks);
  let shadowZ = 0;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  const water = river(noise, p, wakes);
  scene.add(water.mesh);
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(0.018, 4, 3),
    new T.MeshBasicMaterial({
      color: 0xc6eff0,
      transparent: true,
      opacity: 0.68,
    }),
    Math.max(120, rocks.length * 2),
  );
  drops.frustumCulled = false;
  drops.layers.set(1);
  scene.add(drops);
  const random = seed(11),
    m = new T.Matrix4();
  const spray = Array.from({ length: drops.count }, (_, i) => {
    const rock = rocks[i % rocks.length] ?? { x: -10, z: -5, r: 1 };
    const side = -Math.sign(rock.x);
    return {
      x: rock.x + side * rock.r * (0.88 + random() * 0.22),
      z: rock.z + random() * 0.5,
      side,
      phase: random(),
      speed: 1 + random(),
      h: 0.07 + random() * 0.21,
    };
  });
  return {
    rocks,
    water,
    update(t: number, c: T.PerspectiveCamera, bothWays: boolean) {
      if (Math.abs(c.position.z - shadowZ) > 14) {
        shadowZ = c.position.z;
        sun.position.z = shadowZ - 31;
        sun.target.position.z = shadowZ - 12;
        sun.shadow.needsUpdate = true;
      }
      water.update(t, c.position.z, bothWays);
      mountain.position.copy(c.position);
      mountain.rotation.y = 0.16;
      spray.forEach((s, i) => {
        const f = (t * s.speed + s.phase) % 1;
        drops.setMatrixAt(
          i,
          m.makeTranslation(
            s.x + s.side * f * 0.36,
            4 * s.h * f * (1 - f),
            nearestZ(s.z, c.position.z) - f * 0.8,
          ),
        );
      });
      drops.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      water.dispose();
      wakes.dispose();
      sun.shadow.dispose();
      [sky, trees, noise].forEach((a) => a.dispose());
    },
  };
}
