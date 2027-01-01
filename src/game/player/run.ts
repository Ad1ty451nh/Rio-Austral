import * as T from "three/webgpu";
import { kayak } from "./kayak";
import { combine } from "../rendering/batch";
import { paddleSpray } from "./spray";
import type { Course } from "../environment/course";
import type { RunState } from "../simulation/session";
import { pose, type Effect } from "../simulation/movement";

export function runView(scene: T.Scene, course: Course) {
  const craft = kayak();
  scene.add(craft.root);
  const foam = paddleSpray(scene);
  const pole = new T.CylinderGeometry(0.052, 0.085, 1.37, 10),
    ring = new T.SphereGeometry(1, 14, 10);
  const white = new T.MeshStandardMaterial({ color: 0xfff6df });
  const gates = course.gates.map(({ x, z, halfWidth }) => {
    const material = new T.MeshStandardMaterial({
      color: 0xffab0c,
      emissive: 0x663300,
    });
    const pair = new T.Group();
    pair.position.set(x, 0, z);
    scene.add(pair);
    for (const side of [-1, 1]) {
      const post = new T.Mesh(pole, material);
      post.position.set(side * halfWidth, 0.63, 0);
      pair.add(post);
      const base = new T.Mesh(ring, material);
      base.position.set(side * halfWidth, 0.14, 0);
      base.scale.set(0.25, 0.22, 0.25);
      pair.add(base);
      for (const y of [0.89, 1.19]) {
        const band = new T.Mesh(ring, white);
        band.position.set(side * halfWidth, y, 0);
        band.scale.set(0.074, 0.087, 0.074);
        pair.add(band);
      }
    }
    for (const mat of [white, material]) {
      const parts = pair.children.filter(
        (m): m is T.Mesh => m instanceof T.Mesh && m.material === mat,
      );
      pair.add(combine(parts, mat));
    }
    return { x, z, pair, material };
  });

  let lastTick = 0;
  let previous: RunState["results"] | undefined;

  return {
    update(
      t: number,
      dt: number,

      state: RunState,
      effects: readonly Effect[],
      mode: number,
    ) {
      const { phase, effort, speed, lateralSpeed: v } = state.player;
      const { x, z, yaw } = pose(course, state.player);
      const first = mode === 1,
        playing = state.status === "running" && !state.paused;
      if (state.tick < lastTick) foam.reset();
      lastTick = state.tick;
      if (previous !== state.results) {
        previous = state.results;
        gates.forEach(({ material }, i) => {
          const hit = state.results[i];
          material.color.setHex(
            hit === undefined ? 0xffab0c : hit ? 0x25ffab : 0x667783,
          );
          material.emissive.setHex(
            hit === undefined ? 0x663300 : hit ? 0x095843 : 0x161e22,
          );
        });
      }
      craft.root.position.set(
        x,
        0.024 * Math.sin(t * 3.4) + 0.019 * Math.cos(phase * 2),
        z,
      );
      craft.root.rotation.y = yaw;
      craft.update(t, phase, effort, v / 4.8, first);
      for (const e of effects)
        if (e.type === "stroke")
          foam.burst(craft.blade(e.side), craft.root, speed);
      foam.update(playing ? dt : 0, z);
      for (const g of gates) {
        g.pair.visible = !state.free;
        g.pair.position.y = 0.055 * Math.sin(t * 2.3 + g.z);
      }
      return { x, z, speed, yaw };
    },
  };
}
