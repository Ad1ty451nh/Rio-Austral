import { nearestZ } from "./environment/channel";
import * as T from "three/webgpu";
import type { Course } from "./environment/course";
const { damp } = T.MathUtils;
export type Orbit = Readonly<{ yaw: number; pitch: number; distance: number }>;
// Keep the kayak in view as the camera passes rocks and the edge of the forest.
export function clearRadius(
  x: number,
  z: number,
  dx: number,
  dz: number,
  requested: number,
  { rocks, center, width }: Course,
) {
  let radius = requested;
  for (let d = 1.6; d < radius; d += 0.2) {
    const pz = z + dz * d;
    if (Math.abs(x + dx * d - center(pz)) > width(pz) - 0.48) {
      radius = d;
      break;
    }
  }
  for (const rock of rocks) {
    const rx = rock.x - x,
      rz = nearestZ(rock.z - z);
    const along = rx * dx + rz * dz;
    if (along <= 0 || along > radius + rock.r + 1) continue;
    const chord = (rock.r * 1.24 + 0.33) ** 2 - (rx * dz - rz * dx) ** 2;
    if (chord > 0)
      radius = Math.min(radius, Math.max(1.6, along - Math.sqrt(chord)));
  }
  return radius;
}

export function cameraRig(course: Course, initialReady: boolean) {
  const { center } = course;
  let clearance = 6.65,
    framing = Number(initialReady);
  return {
    update(
      camera: T.PerspectiveCamera,
      dt: number,
      x: number,
      z: number,
      orbit: Orbit,
      mode: number,
      lateralSpeed: number,
      ready: boolean,
      reduce: boolean,
      t: number,
    ) {
      const { yaw, pitch, distance } = orbit;
      const forward = Math.atan((center(z + 4) - center(z - 5)) / 9);
      framing = reduce ? Number(ready) : damp(framing, Number(ready), 5.5, dt);
      if (mode === 1) {
        // Keep the eye fixed at the seat. Rotate around world up before pitching locally.
        camera.position.set(x, 1.04, z);
        const heading = Math.atan2(
          Math.sin(forward) * 5 + lateralSpeed * 0.21,
          Math.cos(forward) * 5,
        );
        camera.rotation.set(0.292 - pitch - 0.129, heading + yaw, 0, "YXZ");
        camera.fov = T.MathUtils.clamp((76 * distance) / 6.65, 43, 94);
      } else {
        const chase = mode === 0;
        const heading = forward + yaw;
        const dx = Math.sin(heading),
          dz = Math.cos(heading);
        const back = 4.35 + Math.max(0, 0.84 - camera.aspect) * 2.6;
        const radius = chase
          ? Math.max(3.1, (Math.hypot(back, 1.27) * distance) / 6.65)
          : distance;
        const angle = chase ? pitch - 0.292 + Math.atan2(1.27, back) : pitch;
        const ground = radius * Math.cos(angle);
        const limit = clearRadius(x, z, dx, dz, ground, course);
        clearance = Math.min(limit, damp(clearance, limit, 6, dt));
        const height =
          Math.max(0.16, radius * Math.sin(angle)) +
          Math.max(0, ground - clearance) * 0.63;
        camera.position.set(
          x + dx * clearance,
          0.55 + height,
          z + dz * clearance,
        );
        camera.lookAt(x, 0.55, z);
        const lift = chase
          ? Math.atan2(1.27, back) - Math.atan2(1.39, back + 5)
          : 0.137;
        camera.rotateX(lift * Math.cos(angle));
        if (framing > 0.0001 && chase) {
          const sway = reduce ? 0 : Math.sin(t * 0.22);
          camera.rotateY(
            framing * (Math.min(camera.aspect * 0.165, 0.36) + sway * 0.018),
          );
          camera.rotateX(framing * (0.045 + 0.009 * sway));
        }
        camera.fov = chase ? 57 + framing * 4 : 55;
      }
      camera.updateProjectionMatrix();
    },
  };
}
