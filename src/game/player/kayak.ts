import * as T from "three/webgpu";
import { rigidParts } from "../rendering/batch";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const V = T.Vector3;
export function kayak() {
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  function paint(color: number, roughness = 0.58) {
    return new T.MeshStandardMaterial({ color, roughness });
  }
  const red = paint(0xef3912, 0.32),
    black = paint(0x13202a),
    trim = paint(0x364147),
    yellow = paint(0xffad19),
    white = paint(0xfaf3dc, 0.4),
    blue = paint(0x136479),
    silver = paint(0xc5d5d1);
  const sphere = new T.SphereGeometry(1, 18, 12);
  const small = new T.SphereGeometry(1, 10, 6);
  const pipe = new T.CylinderGeometry(1, 1, 1, 12);
  function mesh(
    parent: T.Group,
    g: T.BufferGeometry,
    m: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const o = new T.Mesh(g, m);
    parent.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function oval(
    parent: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = mesh(
      parent,
      Math.max(w, h, d) < 0.12 ? small : sphere,
      m,
      x,
      y,
      z,
    );
    o.scale.set(w, h, d);
    return o;
  }
  const axis = new V(0, 1, 0),
    delta = new V();
  function link(o: T.Mesh, a: T.Vector3, b: T.Vector3, r: number) {
    o.position.lerpVectors(a, b, 0.5);
    delta.subVectors(b, a);
    o.scale.set(r, delta.length(), r);
    o.quaternion.setFromUnitVectors(axis, delta.normalize());
  }
  function rod(
    parent: T.Group,
    m: T.Material,
    a: T.Vector3,
    b: T.Vector3,
    r: number,
  ) {
    const o = mesh(parent, pipe, m);
    link(o, a, b, r);
    return o;
  }
  // Vary keel depth, rocker and beam independently along the shell.
  const points = [],
    index = [],
    colors = [];
  for (let j = 0; j <= 56; j++) {
    const u = j / 28 - 1,
      beam = Math.pow(Math.max(0.0001, 1 - u * u), 0.73),
      lift = 0.06 + 0.17 * u ** 4;
    for (let i = 0; i <= 32; i++) {
      const theta = (i * Math.PI) / 16,
        up = Math.cos(theta);
      points.push(
        0.39 * beam * Math.sin(theta),
        lift + (0.185 * beam + 0.032) * up,
        u * 1.57,
      );
      const c =
        up < -0.35
          ? 0x932215
          : Math.abs(u) > 0.8 && Math.abs(u) < 0.86
            ? 0xffc236
            : 0xf14210;
      colors.push(...new T.Color(c).toArray());
      const n = j * 33 + i;
      if (i < 32 && j < 56) index.push(n, n + 33, n + 1, n + 1, n + 33, n + 34);
    }
  }
  const hull = new T.BufferGeometry();
  hull.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  hull.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  hull.setIndex(index);
  hull.computeVertexNormals();
  mesh(
    root,
    hull,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.3,
      side: T.DoubleSide,
    }),
  );
  oval(root, black, 0, 0.237, 0, 0.322, 0.074, 0.526);
  oval(root, trim, 0, 0.265, 0, 0.29, 0.062, 0.47);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      rod(
        root,
        black,
        new V(0.2 * side, 0.233, 0.59 * end),
        new V(-0.14 * side, 0.238, 1.09 * end),
        0.011,
      );
      oval(root, black, 0.2 * side, 0.21, 0.59 * end, 0.032, 0.024, 0.034);
      oval(root, black, 0.14 * side, 0.229, 1.09 * end, 0.032, 0.024, 0.034);
    }
    rod(
      root,
      black,
      new V(-0.065, 0.272, side * 1.36),
      new V(0.065, 0.272, side * 1.36),
      0.022,
    );
  }
  // Raised deck lacing, grab loops and recessed stern hatch.
  for (const end of [-1, 1]) {
    for (const s of [-1, 1]) {
      rod(
        root,
        black,
        new V(0.2 * s, 0.233, 0.59 * end),
        new V(0, 0.294, 0.835 * end),
        0.009,
      );
      rod(
        root,
        black,
        new V(0, 0.294, 0.835 * end),
        new V(-0.14 * s, 0.238, 1.09 * end),
        0.009,
      );
      rod(
        root,
        trim,
        new V(0.06 * s, 0.27, 1.35 * end),
        new V(0.042 * s, 0.312, 1.43 * end),
        0.012,
      );
    }
    rod(
      root,
      black,
      new V(0.042, 0.312, 1.43 * end),
      new V(-0.042, 0.312, 1.43 * end),
      0.014,
    );
  }
  oval(root, black, 0, 0.237, 0.83, 0.159, 0.038, 0.191);
  oval(root, trim, 0, 0.257, 0.83, 0.141, 0.025, 0.169);
  const patch = (
    parent: T.Group,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.008,
  ) => mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), material, x, y, z);
  rigidParts(root);
  body.position.set(0, 0.27, 0.1);
  const ochre = paint(0xc96814),
    amber = paint(0xffbc39),
    tape = paint(0xf7f4d8);
  oval(body, blue, 0, 0.295, 0, 0.242, 0.317, 0.172);
  patch(body, black, 0, 0.318, 0.025, 0.42, 0.428, 0.302, 0.098);
  patch(body, ochre, 0, 0.344, 0.136, 0.397, 0.353, 0.122, 0.052);
  patch(body, amber, 0, 0.41, 0.171, 0.34, 0.18, 0.081, 0.034);
  patch(body, yellow, 0, 0.262, 0.17, 0.354, 0.105, 0.068, 0.025);
  patch(body, black, 0, 0.171, 0.042, 0.431, 0.046, 0.295, 0.02);
  patch(body, trim, 0, 0.171, 0.199, 0.085, 0.056, 0.028);
  patch(body, black, 0, 0.171, 0.215, 0.046, 0.024, 0.009);
  for (const s of [-1, 1]) {
    oval(body, blue, s * 0.196, 0.462, 0.006, 0.095, 0.116, 0.125);
    patch(
      body,
      black,
      s * 0.154,
      0.404,
      0.162,
      0.053,
      0.274,
      0.087,
      0.022,
    ).rotation.z = s * -0.088;
    patch(body, tape, s * 0.157, 0.464, 0.21, 0.032, 0.081, 0.012);
    patch(body, trim, s * 0.142, 0.342, 0.214, 0.067, 0.044, 0.019);
    patch(body, black, s * 0.142, 0.34, 0.227, 0.039, 0.019, 0.012);
    patch(body, black, s * 0.134, 0.53, 0.065, 0.069, 0.061, 0.226, 0.024);
    patch(
      body,
      black,
      s * 0.055,
      0.408,
      0.215,
      0.085,
      0.015,
      0.011,
    ).rotation.z = -s * 0.53;
    patch(body, white, s * 0.056, 0.38, 0.215, 0.07, 0.009, 0.008).rotation.z =
      -s * 0.53;
  }
  oval(body, black, 0, 0.576, -0.004, 0.145, 0.069, 0.138);
  oval(body, black, 0, 0.609, 0, 0.105, 0.109, 0.105);
  oval(body, trim, 0, 0.724, -0.032, 0.128, 0.149, 0.138);
  oval(body, white, 0, 0.783, -0.019, 0.153, 0.124, 0.173);
  oval(body, white, 0, 0.757, -0.146, 0.135, 0.022, 0.104);
  for (const s of [-1, 1]) {
    oval(body, black, s * 0.056, 0.889, -0.008, 0.014, 0.009, 0.045);
    oval(body, black, s * 0.133, 0.736, -0.022, 0.017, 0.056, 0.047);
  }
  // Front-facing details are visible when orbiting upstream.
  const lens = paint(0x23566a, 0.17);
  for (const s of [-1, 1]) {
    oval(body, black, s * 0.057, 0.709, -0.157, 0.076, 0.039, 0.037);
    oval(body, lens, s * 0.057, 0.71, -0.176, 0.069, 0.031, 0.026);
    oval(body, silver, s * 0.049, 0.72, -0.2, 0.028, 0.003, 0.002);
    patch(body, yellow, s * 0.096, 0.364, -0.123, 0.151, 0.291, 0.082, 0.033);
    patch(body, black, s * 0.103, 0.39, -0.166, 0.034, 0.236, 0.012);
    patch(body, tape, s * 0.103, 0.428, -0.177, 0.025, 0.052, 0.009);
  }
  oval(body, black, 0, 0.751, -0.008, 0.15, 0.052, 0.17);
  patch(body, trim, 0, 0.745, 0.157, 0.086, 0.039, 0.012);
  patch(body, silver, 0, 0.744, 0.166, 0.053, 0.016, 0.008);
  for (const s of [-1, 1]) {
    oval(body, black, s * 0.072, 0.826, 0.119, 0.012, 0.013, 0.043).rotation.x =
      0.43;
    oval(body, black, s * 0.102, 0.798, 0.104, 0.011, 0.012, 0.029).rotation.x =
      0.25;
  }
  oval(body, red, 0, 0.811, 0.148, 0.032, 0.012, 0.008);
  rigidParts(body);
  const paddle = new T.Group();
  root.add(paddle);
  rod(paddle, black, new V(-0.92, 0, 0), new V(0.92, 0, 0), 0.019);
  const arms = [-1, 1].map((s) => {
    oval(paddle, yellow, s * 1.062, 0, 0, 0.284, 0.107, 0.027).rotation.z =
      s * 0.045;
    oval(paddle, red, s * 1.253, 0, 0, 0.081, 0.069, 0.029);
    rod(paddle, silver, new V(s * 0.59, 0, 0), new V(s * 0.63, 0, 0), 0.021);
    oval(paddle, black, s * 0.393, 0, 0, 0.064, 0.055, 0.061);
    return {
      s,
      upper: mesh(root, sphere, blue),
      lower: mesh(root, sphere, blue),
      joint: oval(root, blue, 0, 0, 0, 0.077, 0.076, 0.077),
      a: new V(),
      b: new V(),
      c: new V(),
    };
  });
  rigidParts(paddle);
  const tip = new V();
  function sleeve(o: T.Mesh, a: T.Vector3, b: T.Vector3, r: number) {
    link(o, a, b, r);
    o.scale.y = o.scale.y * 0.5 + 0.054;
  }
  return {
    root,
    blade(side: number) {
      return tip
        .set(side * 1.13, 0, 0)
        .applyQuaternion(paddle.quaternion)
        .add(paddle.position);
    },
    update(
      t: number,
      phase: number,
      effort: number,
      steer: number,
      first: boolean,
    ) {
      body.visible = !first;
      body.rotation.x = -0.05 - 0.05 * effort * Math.cos(phase * 2);
      body.rotation.y = 0.34 * Math.cos(phase) * effort;
      body.rotation.z = -steer * 0.17 + 0.075 * Math.sin(phase) * effort;
      paddle.position.set(
        0,
        0.565 + 0.046 * Math.cos(phase * 2) * effort,
        -0.27,
      );
      paddle.rotation.set(
        0.08,
        0.46 * Math.cos(phase) * effort,
        0.55 * Math.sin(phase) * effort,
      );
      for (const { s, upper, lower, joint, a, b, c } of arms) {
        a.set(s * 0.203, 0.46, 0)
          .applyQuaternion(body.quaternion)
          .add(body.position);
        c.set(s * 0.393, 0, 0)
          .applyQuaternion(paddle.quaternion)
          .add(paddle.position);
        // Bend in the plane perpendicular to the shoulder-to-grip axis.
        const span = delta.subVectors(c, a).length();
        delta.normalize();
        b.set(0.78 * s, -1, 0.72);
        b.addScaledVector(delta, -b.dot(delta))
          .normalize()
          .multiplyScalar(
            Math.sqrt(Math.max(0.002, 0.305 ** 2 - span ** 2 * 0.25)),
          );
        b.addScaledVector(a, 0.5).addScaledVector(c, 0.5);
        joint.position.copy(b);
        sleeve(upper, a, b, 0.089);
        sleeve(lower, b, c, 0.069);
      }
      root.rotation.z = steer * 0.11 + Math.sin(t * 2.9) * 0.025;
      root.rotation.x = Math.sin(t * 2.2) * 0.022;
    },
  };
}
