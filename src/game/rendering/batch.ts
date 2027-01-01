import * as T from "three/webgpu";
import {
  mergeVertices,
  mergeGeometries,
} from "three/addons/utils/BufferGeometryUtils.js";

// Bake local transforms only for rigid parts. Moving joints remain independent.
export function combine(
  parts: T.Mesh[],
  paint: T.MeshStandardMaterial,
  vertexColors = false,
) {
  const pieces = parts.map((part) => {
    const geo = part.geometry.index
      ? part.geometry.clone()
      : mergeVertices(part.geometry);
    part.updateMatrix();
    geo.applyMatrix4(part.matrix);
    geo.deleteAttribute("uv");
    if (vertexColors) {
      const c = (part.material as T.MeshStandardMaterial).color;
      const rgb = new Float32Array(3 * geo.attributes.position.count);
      for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
      geo.setAttribute("color", new T.BufferAttribute(rgb, 3));
    }
    part.removeFromParent();
    return geo;
  });
  const geometry = mergeGeometries(pieces);
  for (const g of pieces) g.dispose();
  return new T.Mesh(geometry, paint);
}

export function rigidParts(parent: T.Group) {
  const parts = parent.children.filter(
    (m): m is T.Mesh =>
      m instanceof T.Mesh && !m.geometry.hasAttribute("color"),
  );
  if (!parts.length) return;
  parent.add(
    combine(
      parts,
      new T.MeshStandardMaterial({ roughness: 0.52, vertexColors: true }),
      true,
    ),
  );
}
