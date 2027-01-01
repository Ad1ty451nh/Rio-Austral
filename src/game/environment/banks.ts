import { chunks, largeStones } from "./course";
import { grass } from "./grass";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three/webgpu";
import {
  attribute,
  cameraPosition,
  modelPosition,
  normalize,
  vec2,
  texture,
  positionLocal,
  positionWorld,
  vec3,
} from "three/tsl";
import { center, width, slope, seed } from "./channel";
import type { Profile } from "../rendering/profile";
const colors = ["#5a6056", "#77786f", "#8b887b", "#454944", "#b2ab96"];
function surface(noise: T.Texture, ground = false) {
  const mat = new T.MeshStandardNodeMaterial({
    roughness: 0.96,
    vertexColors: ground,
  });
  const coord = positionLocal.xz.add(positionLocal.yy.mul(0.66));
  const grain = texture(noise, coord.mul(0.53)).b;
  const grit = texture(noise, coord.mul(1.81)).r;
  const veins = texture(noise, coord.mul(0.16)).b;
  mat.colorNode = vec3(
    grain.mul(1.04).add(veins.mul(0.68)).add(grit.mul(0.42)).sub(0.09),
  ).mul(positionWorld.y.smoothstep(-0.05, 0.43).mul(0.54).add(0.46));
  return mat;
}
function treeCard(k: number) {
  const bounds = [
    [5, 101, 0],
    [101, 232, 0],
    [231, 406, 0],
    [356, 512, 103],
  ][k];
  const g = new T.PlaneGeometry(1, 1, 1, k < 2 ? 4 : 12),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const y = 339 - uv.getY(i) * (339 - bounds[2]);
    let l = bounds[0],
      r = bounds[1];
    const split = Math.min(406, 353 + Math.max(0, 227 - y) * 0.53);
    if (k === 2) r = split;
    if (k === 3) l = split;
    if (k === 0 && y < 150) r = 96;
    if (k === 1 && y < 150) r = 227;
    const x = uv.getX(i) ? r : l;
    g.attributes.position.setX(
      i,
      (x - (bounds[0] + bounds[1]) / 2) / (bounds[1] - bounds[0]),
    );
    uv.setXY(i, x / 512, 1 - y / 341.33);
  }
  return g;
}
export function banks(
  scene: T.Scene,
  trees: T.Texture,
  noise: T.Texture,
  p: Profile,
) {
  const meadow = grass(p.density);
  const random = seed(578);
  const terrain = surface(noise, true),
    stone = surface(noise);
  const leaves = new T.MeshBasicNodeMaterial({
    map: trees,
    alphaTest: 0.42,
    side: T.DoubleSide,
  });
  // Each instance stores an unrotated quad and its trunk's X coordinate.
  // Rotate around that trunk on the GPU for both direct and reflected views.
  const trunk = attribute("trunkX", "float");
  const offset = positionLocal.x.sub(trunk);
  const toEye = normalize(
    cameraPosition.xz.sub(vec2(trunk, positionLocal.z.add(modelPosition.z))),
  );
  leaves.positionNode = vec3(
    trunk.add(offset.mul(toEye.y)),
    positionLocal.y,
    positionLocal.z.sub(offset.mul(toEye.x)),
  );
  const cards = [0, 1, 2, 3].map(treeCard);
  const rocks = [0, 2, 4].map((detail) => {
    const g = new T.IcosahedronGeometry(1, detail),
      v = g.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        y = v.getY(i),
        z = v.getZ(i),
        r =
          1 +
          0.13 * Math.sin(x * 5 + z * 2) * Math.cos(y * 4) +
          0.047 * Math.sin(z * 13 + y * 9);
      v.setXYZ(i, x * r, Math.min(0.76, y * r + x * 0.15), z * r);
    }
    g.deleteAttribute("normal");
    g.deleteAttribute("uv");
    const rock = mergeVertices(g);
    rock.computeVertexNormals();
    g.dispose();
    return rock;
  });
  const obj = new T.Object3D();
  // Build the upstream sections last to preserve all downstream random sequences.
  for (const chunk of chunks) {
    const stones = largeStones(chunk);
    const start = 18 - chunk * 27;
    const lod = new T.LOD();
    lod.name = "bank";
    lod.position.z = start - 13.5;
    scene.add(lod);
    for (let detail = 0; detail < 2; detail++) {
      const group = new T.Group();
      group.position.z = -lod.position.z;
      lod.addLevel(group, detail ? 42 : 0);
      if (!detail) group.add(meadow(start));
      const count = detail ? 24 : 48;
      for (const side of [-1, 1]) {
        const geo = new T.PlaneGeometry(1, 1, count, count),
          v = geo.attributes.position,
          c = [];
        for (let i = 0; i < v.count; i++) {
          const z = start - 27 * geo.attributes.uv.getY(i),
            d = -4 + 53 * Math.pow(0.5 + side * v.getX(i), 1.6);
          v.setXYZ(i, center(z) + side * (width(z) + d), slope(d, z, side), z);
          const color = new T.Color("#968876").lerp(
            new T.Color("#394523"),
            Math.min(1, Math.max(0, (d - 1.6 + random()) * 0.56)),
          );
          c.push(...color.multiplyScalar(0.68 + random() * 0.48).toArray());
        }
        geo.setAttribute("color", new T.Float32BufferAttribute(c, 3));
        geo.computeVertexNormals();
        const land = new T.Mesh(geo, terrain);
        land.receiveShadow = true;
        group.add(land);
      }

      for (let k = 0; k < 7; k++) {
        // Independent streams keep boulders and trees fixed across LOD and preset changes.
        const tree = k < 4;
        // Offsets preserve the original High layout (6 samples per tree, 9 per rock).
        let rng = seed(382 + chunk);
        const skip = [
          0,
          74 * 6,
          121 * 6,
          192 * 6,
          370 * 6,
          370 * 6 + 510 * 9,
          0,
        ][k];
        for (let sample = 0; sample < skip; sample++) rng();

        const total = Math.floor(
          [88, 56, 84, 210, 510, 86, stones.length][k] *
            (tree ? p.density : 1) *
            (detail ? (k === 4 ? 0 : 0.72) : 1),
        );
        if (!total) continue;
        const batch = new T.InstancedMesh(
          tree ? cards[k].clone() : rocks[detail ? (k === 6 ? 1 : 0) : k - 4],
          tree ? leaves : stone,
          total,
        );
        const pivots = tree
          ? new T.InstancedBufferAttribute(new Float32Array(total), 1)
          : null;
        if (pivots) batch.geometry.setAttribute("trunkX", pivots);
        for (let i = 0; i < total; i++) {
          if (k === 6) {
            const s = stones[i];
            obj.position.set(s.x, s.y + s.size * 0.11, s.z);
            obj.scale.set(s.size * 1.25, s.height, s.size);
            obj.rotation.set(s.rx, s.ry, s.rz);
            obj.updateMatrix();
            batch.setMatrixAt(i, obj.matrix);
            batch.setColorAt(
              i,
              new T.Color(colors[Math.floor(s.tint * colors.length)]),
            );
            continue;
          }
          // Ultra adds foliage after High without reusing the next species' sequence.
          if (tree && i === [74, 47, 71, 178][k])
            rng = seed(17001 + chunk * 4 + k);
          const side = rng() > 0.5 ? 1 : -1,
            z = start - rng() * 27;
          const d = tree
            ? k === 3
              ? 1.65 + rng() * 6
              : 3.8 + Math.pow(rng(), 1.4) * 37
            : rng() * 5 - 1.3;
          const x = center(z) + side * (width(z) + d),
            y = slope(d, z, side);
          let color;
          if (tree) {
            const h =
              (k === 3 ? 1.1 + rng() * 2.5 : 5 + rng() * 10) *
              (k === 2 ? 0.8 : 1);
            obj.position.set(x, y + h * 0.44 - 0.16, z);
            obj.scale.set(h * [0.32, 0.41, 0.56, 0.74][k], h, 1);
            obj.rotation.set(0, 0, 0);
            obj.scale.x *= 0.92 + rng() * 0.12;
            pivots!.setX(i, x);
            color = new T.Color().setScalar(0.37 + rng() * 0.57);
          } else {
            const size = [0.06, 0.32][k - 4] * (0.45 + rng() * 1.48);
            obj.position.set(x, y + size * 0.11, z);
            obj.scale.set(size * 1.25, size * (0.55 + rng() * 0.53), size);

            obj.rotation.set(rng() * 0.45, rng() * 6, rng() * 0.62);
            color = new T.Color(colors[Math.floor(rng() * colors.length)]);
          }
          obj.updateMatrix();
          batch.setMatrixAt(i, obj.matrix);
          batch.setColorAt(i, color);
        }
        // Pebbles and small shrubs only contribute to the direct view.
        if (k === 4 || k === 3) batch.layers.set(1);
        batch.castShadow = !detail && k !== 4;
        batch.receiveShadow = !tree && k !== 4;
        group.add(batch);
      }
    }
  }
  for (const card of cards) card.dispose();
}
