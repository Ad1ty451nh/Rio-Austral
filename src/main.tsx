import { dispatch } from "./browser/controller";
import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import { stats, usePrefs } from "./config";
import {
  Icon,
  Round,
  control,
  Hud,
  fullscreen,
  mute,
  panel,
} from "./ui/controls";
import { Panels } from "./ui/Panels";
import { unlock } from "./game/audio";
import "./style.css";

function Home() {
  return (
    <>
      <nav aria-label="Main menu">
        <h1>
          Río
          <br />
          <em>Austral</em>
        </h1>
        <button className="primary play" onClick={() => control("Enter")}>
          Play <Icon name="arrow" />
        </button>
        <button
          className="nav free-play"
          onClick={() => control("FreeKayaking")}
        >
          <Icon name="waves" />
          Free Kayaking
        </button>
        <button className="nav" onClick={() => panel("Destinations")}>
          <Icon name="map" />
          Destinations
        </button>
        <button className="nav" onClick={() => panel("Settings")}>
          <Icon name="settings" />
          Settings
        </button>
        <button className="nav" onClick={() => panel("Credits")}>
          <Icon name="credits" />
          Credits
        </button>
      </nav>
      <button className="location" onClick={() => panel("Destinations")}>
        <Icon name="pin" />
        <span>
          Valle Escondido<span className="caps">140 m　 /　 6 gates</span>
        </span>
      </button>
      <button className="help" onClick={() => panel("Controls")}>
        <Icon name="controls" />
        Controls
      </button>
    </>
  );
}
function App() {
  const ref = useRef<HTMLDivElement>(null);
  const {
      status,
      free,
      paused,
      ready,
      error,
      fps,
      panel: page,
      notice,
    } = stats(),
    p = usePrefs();
  const tap = useRef<{ x: number; y: number } | null>(null);
  const [hidden, hide] = useState(false);
  const home = status === "ready",
    overlay = !!page || status === "finished" || (!home && paused);
  useEffect(() => {
    let stop: (() => void) | undefined,
      closed = false;
    stats.setState({ ready: false, error: "", fps: 0 });
    import("./browser/runtime")
      .then((m) => m.start(ref.current!))
      .then((dispose) => {
        if (closed) dispose();
        else stop = dispose;
      })
      .catch((e) => {
        console.error(e);
        stats.setState({ error: String(e) });
      });
    return () => {
      closed = true;
      stop?.();
    };
  }, [p.quality, p.shadow, p.vegetation, p.water, p.range, p.resolution]);
  useEffect(() => {
    if (home || overlay) hide(false);
    const key = (e: KeyboardEvent) => {
      if (!ready || overlay || e.repeat || e.ctrlKey || e.altKey || e.metaKey)
        return;
      if (e.key === "Escape" && !home) {
        e.preventDefault();
        dispatch("pause");
        return;
      }
      if (e.key === " " && !home && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        dispatch("pause");
      }
      if (e.code === "KeyH" && !home) hide((x) => !x);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", unlock);
    };
  }, [home, overlay, ready]);
  return (
    <div className={p.reduce ? "reduce" : ""}>
      <div
        id="view"
        className={p.grading ? "grade" : ""}
        ref={ref}
        onPointerDown={(e) => {
          tap.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
        }}
        onPointerMove={(e) => {
          const p = tap.current;
          if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5)
            tap.current = null;
        }}
        onClick={() => {
          if (tap.current) hide(false);
          tap.current = null;
        }}
      />
      {ready && !hidden && !overlay && (
        <main className={home ? "home" : free ? "run roam" : "run"}>
          {!free && (
            <header>
              <div className="brand">
                <Icon name="mountain" />
                <span className="caps">
                  {home ? "Patagonia　/　Chile" : "Río Austral"}
                </span>
              </div>
              <div className="row">
                {p.fps && !(home && p.reduce) && (
                  <small>
                    <i />
                    {fps || "—"} FPS
                  </small>
                )}
                <Round
                  name={p.muted ? "mute" : "sound"}
                  title={p.muted ? "Unmute" : "Mute"}
                  click={mute}
                />
                {!home && (
                  <Round
                    name="settings"
                    title="Settings"
                    click={() => panel("Settings")}
                  />
                )}
                {document.fullscreenEnabled && (
                  <Round
                    name="fullscreen"
                    title="Fullscreen"
                    click={fullscreen}
                  />
                )}
              </div>
            </header>
          )}
          {home ? <Home /> : <Hud />}
          {!free && notice && <output className="notice">{notice}</output>}
        </main>
      )}
      {overlay && ready && <Panels />}
      {!ready && (
        <article role="status">
          <Icon name="mountain" />
          {error ? (
            <>
              <p>{error}</p>
              <a href="?webgl">Retry with WebGL 2</a>
            </>
          ) : (
            <>
              <h2>Valle Escondido</h2>
              <div className="load" />
              <span className="caps">Loading river</span>
            </>
          )}
        </article>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
