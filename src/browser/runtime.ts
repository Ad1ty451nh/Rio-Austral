import { levels, stats, usePrefs } from "../config";
import { createView } from "../game/core";
import { ambience, splash } from "../game/audio";
import {
  session,
  dispatch,
  advanceClock,
  bindInput,
  readInput,
  publish,
} from "./controller";
import { orbitInput } from "./orbit";
export async function start(host: HTMLDivElement) {
  const forceWebGL =
    !navigator.gpu || new URLSearchParams(location.search).has("webgl");
  const prefs = usePrefs.getState(),
    base = levels[prefs.quality];
  const preset = (choice: keyof typeof levels | "Auto") =>
    choice === "Auto" ? base : levels[choice];
  const water = preset(prefs.water);
  const p = {
    ...base,
    shadow: preset(prefs.shadow).shadow,
    density: preset(prefs.vegetation).density,
    mirror: water.mirror,
    grid: water.grid,
    scale: prefs.resolution || base.scale,
  };
  const cap = prefs.resolution || Math.min(devicePixelRatio, p.scale);

  const view = await createView(
    p,
    session.course,
    session.state,
    forceWebGL,
    p.range * prefs.range,
  );
  host.appendChild(view.canvas);
  const orbit = orbitInput(view.canvas);
  const unbind = bindInput();
  publish();
  let dirty = true;
  const watch = stats.subscribe((s, old) => {
    if (
      s.mode !== old.mode ||
      s.status !== old.status ||
      s.paused !== old.paused
    )
      dirty = true;
  });
  let scale = cap,
    elapsed = 0,
    last = performance.now(),
    stamp = last,
    frames = 0,
    slow = 0;
  function resize() {
    dirty = true;
    view.resize(innerWidth, innerHeight, scale);
    stats.setState({ scale });
  }
  const unsubscribe = usePrefs.subscribe((next, old) => {
    if (next.reduce !== old.reduce) dirty = true;
    if (next.adaptive !== old.adaptive) {
      scale = cap;
      slow = 0;
      resize();
    }
  });
  function onVisibility() {
    if (document.hidden) {
      if (session.state.free) dispatch("pause");
      ambience(0, 0);
    }
  }
  document.addEventListener("visibilitychange", onVisibility);
  resize();
  window.addEventListener("resize", resize);
  const api = view.api;
  let raf = 0;
  function frame() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    const settings = usePrefs.getState();
    const paused =
      session.state.paused ||
      (session.state.status === "ready" && settings.reduce);
    last = now;
    if (!paused) elapsed += dt;
    if (paused && !dirty && stats.getState().ready) {
      stamp = now;
      frames = 0;
      raf = requestAnimationFrame(frame);
      return;
    }

    const effects = session.advance(dt, readInput(), advanceClock(now));
    const state = session.state;
    publish();
    ambience(
      settings.muted || document.hidden || state.paused || paused
        ? 0
        : settings.volume * (state.status === "ready" ? 0.32 : 1),
      Math.abs(state.player.speed),
      settings.environment,
    );
    for (const effect of effects) splash(effect.side, effect.type === "impact");
    view.draw(
      elapsed,
      dt,
      state,
      effects,
      stats.getState().mode,
      settings.reduce,
      orbit.sample(dt),
    );
    dirty = false;
    if (!frames && !stats.getState().ready) {
      stats.setState({ ready: true, api });
      stamp = performance.now();
    }
    frames++;
    if (now - stamp >= 1100) {
      const fps = Math.round((frames * 1000) / (now - stamp));
      stats.setState({ fps });
      stamp = now;
      frames = 0;
      if (usePrefs.getState().adaptive && !document.hidden) {
        slow =
          fps < 47
            ? Math.max(0, slow) + 1
            : fps > 58
              ? Math.min(0, slow) - 1
              : 0;
        if (Math.abs(slow) >= 3) {
          const next = Math.max(
            0.5,
            Math.min(cap, scale - Math.sign(slow) * 0.1),
          );
          if (next !== scale) {
            scale = next;
            resize();
          }
          slow = 0;
        }
      }
    }
    raf = requestAnimationFrame(frame);
  }
  frame();
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    watch();
    unsubscribe();
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);

    unbind();
    ambience(0, 0);
    orbit.dispose();
    view.dispose();
    view.canvas.remove();
  };
}
