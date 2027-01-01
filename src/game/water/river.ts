import * as T from "three/webgpu";
import {
  cameraPosition,
  positionWorld,
  positionLocal,
  vec2,
  vec3,
  uv,
  uniform,
  texture,
  sin,
  reflector,
  mix,
  normalize,
  dot,
  reflect,
  pow,
  smoothstep,
  float,
} from "three/tsl";
import { wakeBounds } from "./wakes";
import { center, width, period } from "../environment/channel";
import type { Profile } from "../rendering/profile";
export function river(map: T.Texture, p: Profile, wakes: T.Texture) {
  const boat = uniform(new T.Vector4(0, 0, 0, 0)),
    clock = uniform(0),
    mat = new T.MeshBasicNodeMaterial();
  const nearZ = period,
    farZ = -period,
    spanZ = nearZ - farZ;
  const across = Math.ceil(p.grid * 0.56),
    rows = 2 * Math.ceil((p.grid * 4 * period) / 214);
  const geo = new T.PlaneGeometry(1, 1, across, rows);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = nearZ - geo.attributes.uv.getY(i) * spanZ;
    pos.setXYZ(i, center(z) + pos.getX(i) * 2 * (width(z) + 2), 0, z);
  }
  // Fit whole wave and noise cycles to the river so rebasing preserves water detail.
  const cycles = (rate: number) => Math.round(rate * period) / period;
  const angular = (rate: number) => cycles(rate / (2 * Math.PI)) * 2 * Math.PI;
  const a = positionLocal.x,
    b = positionLocal.z;
  mat.positionNode = positionLocal.add(
    vec3(
      0,
      sin(b.mul(angular(1.9)).add(a).add(clock.mul(1.7)))
        .mul(0.046)
        .add(
          sin(b.mul(angular(3.2)).sub(a.mul(1.6)).add(clock.mul(2.7))).mul(
            0.028,
          ),
        ),
      0,
    ),
  );
  const q = positionWorld.xz,
    t = clock;
  const one = texture(
    map,
    q.mul(vec2(0.074, cycles(0.13))).add(vec2(t.mul(0.012), t.mul(0.115))),
  );
  const two = texture(
    map,
    q.mul(vec2(0.19, cycles(0.36))).add(vec2(t.mul(-0.024), t.mul(0.26))),
  );
  const fine = texture(
    map,
    q.mul(vec2(0.49, cycles(0.79))).add(vec2(0, t.mul(0.53))),
  );
  const tilt = one.rg
    .sub(0.5)
    .mul(0.34)
    .add(two.rg.sub(0.5).mul(0.21))
    .add(fine.rg.sub(0.5).mul(0.12));
  const { width: span, length, left, start } = wakeBounds;
  const mask = texture(
    wakes,
    q.sub(vec2(left, start)).add(tilt.mul(0.64)).div(vec2(span, length)),
  );
  const offset = q.sub(boat.xy);
  const along = offset.x.mul(sin(boat.w)).add(offset.y.mul(boat.w.cos()));
  const cross = offset.x
    .mul(boat.w.cos())
    .sub(offset.y.mul(sin(boat.w)))
    .abs();
  // Break the hull trail into streaks with two moving scales of turbulence.
  const eddies = texture(
    map,
    vec2(cross.mul(0.63), along.mul(0.22).sub(clock.mul(0.76))).add(
      tilt.mul(0.46),
    ),
  );
  const trail = float(1)
    .sub(
      smoothstep(
        0.025,
        0.34,
        cross
          .sub(along.mul(0.235).add(0.33))
          .add(eddies.b.sub(0.5).mul(0.46))
          .abs(),
      ),
    )
    .mul(smoothstep(-0.95, 0.35, along))
    .mul(float(1).sub(smoothstep(0.55, 4.1, along)))
    .mul(boat.z);
  const wake = trail
    .mul(fine.b.mul(0.41).add(eddies.r.mul(0.56)).add(0.34))
    .add(mask.r.mul(0.73).add(mask.g.mul(0.9)))
    .clamp();
  const chop = tilt.mul(wake.mul(1.6).add(1));
  const normal = normalize(vec3(chop.x, 1, chop.y));
  const mirror = reflector({ resolutionScale: p.mirror, bounces: false });
  mirror.target.rotation.x = -Math.PI / 2;
  mirror.uvNode = mirror.uvNode!.add(chop.mul(vec2(0.11, 0.21)));
  const eye = normalize(cameraPosition.sub(positionWorld));
  const fresnel = pow(float(1).sub(dot(eye, normal).clamp()), 3)
    .mul(0.68)
    .add(0.075);
  const edge = uv().x.sub(0.5).abs().mul(2);
  const bed = texture(map, q.mul(cycles(0.51)).add(tilt.mul(0.32))).b;
  const depth = smoothstep(0.45, 0.93, edge.add(one.b.sub(0.5).mul(0.22)));
  const shallows = vec3(0.135, 0.47, 0.34).mul(bed.add(0.47));
  const hullShadow = float(1).sub(
    smoothstep(0.14, 0.68, cross.add(along.mul(along).mul(0.117))),
  );
  const base = mix(
    vec3(0.006, 0.227, 0.238).mul(one.b.mul(0.43).add(0.82)),
    shallows,
    depth,
  );
  const glint = pow(
    dot(reflect(eye.negate(), normal), normalize(vec3(-0.42, 0.38, -1))).max(0),
    210,
  ).mul(3);
  const foam = smoothstep(
    0.69,
    0.92,
    one.b
      .mul(0.45)
      .add(two.b.mul(0.3))
      .add(fine.b.mul(0.25))
      .add(smoothstep(0.64, 0.94, edge).mul(0.2))
      .add(wake.mul(0.37)),
  );
  mat.colorNode = mix(
    mix(base, mirror.rgb, fresnel)
      .mul(float(1).sub(mask.b.mul(0.52)))
      .mul(float(1).sub(hullShadow.mul(0.48)))
      .add(glint),
    vec3(0.86, 0.96, 1),
    foam,
  );
  mat.transparent = true;
  mat.opacityNode = float(1).sub(depth.mul(0.36).mul(float(1).sub(foam)));
  const mesh = new T.Mesh(geo, mat);
  mesh.add(mirror.target);
  return {
    boat,
    mesh,
    // Layer 1 contains subpixel details and spray, omitted by the mirror camera.
    configure(camera: T.PerspectiveCamera) {
      camera.layers.enable(1);
      mirror.reflector.getVirtualCamera(camera).layers.set(0);
    },
    update(seconds: number, cameraZ: number, bothWays: boolean) {
      clock.value = seconds;
      // PlaneGeometry stores the farthest edge first. Cull entire index rows.
      const reach = Math.min(155, p.range + 26);
      const begin = Math.max(
        0,
        Math.floor(((cameraZ - reach - farZ) * rows) / spanZ),
      );
      const end = Math.min(
        rows,
        Math.ceil(((cameraZ + (bothWays ? reach : 10) - farZ) * rows) / spanZ),
      );
      geo.setDrawRange(begin * 6 * across, (end - begin) * 6 * across);
    },
    dispose: () => {
      mirror.dispose();
    },
  };
}
