import { dispatch, control } from "../browser/controller";
export { control };
import { cameraNames, stats, usePrefs } from "../config";
import { unlock } from "../game/audio";
export const paths = {
  waves: "M2 7q3-3 6 0t6 0t8 0M2 12q3-3 6 0t6 0t8 0M2 17q3-3 6 0t6 0t8 0",
  mountain: "M1 19 9 6l3 5 5-8 7 16M6 19l6-8 5 8M1 22q5-2 11 0t12 0",
  arrow: "M3 12h17m-7-7 7 7-7 7",
  map: "M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15",
  settings:
    "M3 7h4m6 0h8M3 17h9m6 0h3M13 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  sound: "M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6",
  credits: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5",
  close: "M5 5l14 14M19 5 5 19",
  fullscreen: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  pause: "M8 5v14M16 5v14",
  restart: "M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  controls: "M2 5h20v14H2zM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M7 15h10",
  pin: "M12 22C8 17 4 14 4 10a8 8 0 1 1 16 0c0 4-4 7-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "pause" ? 3 : 1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export const panel = (name: ReturnType<typeof stats.getState>["panel"]) => {
  unlock();
  if (stats.getState().status === "running") dispatch("pause");
  stats.setState({ panel: name });
};
export function resume() {
  unlock();
  dispatch("resume");
}
export function mute() {
  unlock();
  usePrefs.setState((p) => ({ muted: !p.muted }));
}
export async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    stats.setState({ notice: "Fullscreen is unavailable in this window." });
    setTimeout(() => stats.setState({ notice: "" }), 3200);
  }
}
export function Round({
  name,
  title,
  click,
}: {
  name: keyof typeof paths;
  title: string;
  click: () => void;
}) {
  return (
    <button
      className="round"
      aria-label={title}
      title={title}
      onClick={(e) => {
        click();
        if (e.detail) e.currentTarget.blur();
      }}
    >
      <Icon name={name} />
    </button>
  );
}
export function GateResults() {
  const results = stats((s) => s.results);
  return (
    <div
      className="results"
      role="img"
      aria-label={
        results
          .map((v, i) => "Gate " + (i + 1) + (v ? " cleared" : " missed"))
          .join(", ") || "Six gates ahead"
      }
    >
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          className={
            results[i] === undefined ? "" : results[i] ? "clear" : "miss"
          }
        >
          {results[i] === undefined ? i + 1 : results[i] ? "✓" : "×"}
        </span>
      ))}
    </div>
  );
}

export function TripStats() {
  const { elapsed, distance } = stats();
  const duration = [
    Math.floor(elapsed / 3600),
    Math.floor(elapsed / 60) % 60,
    elapsed % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <dl className="trip">
      <div>
        <dt>Time elapsed</dt>
        <dd>{duration}</dd>
      </div>
      <div>
        <dt>Distance travelled</dt>
        <dd>{distance.toFixed(1)} m</dd>
      </div>
    </dl>
  );
}
function CameraSwitch() {
  const mode = stats((s) => s.mode);
  return (
    <button
      className="chip"
      aria-label="Change camera"
      aria-keyshortcuts="C"
      title={
        cameraNames[mode] +
        " · Switch to " +
        cameraNames[(mode + 1) % cameraNames.length] +
        " (C)"
      }
      onClick={(e) => {
        control("KeyC");
        e.currentTarget.blur();
      }}
    >
      <Icon name="camera" />
      {cameraNames[mode]} · C
    </button>
  );
}
export function Hud() {
  const { free, mode, distance, score, results } = stats(),
    guide = usePrefs((s) => s.guide);
  return (
    <>
      {free ? (
        <header>
          <TripStats />
          <div className="row">
            <CameraSwitch />
            <Round name="pause" title="Pause" click={() => dispatch("pause")} />
          </div>
        </header>
      ) : (
        <>
          {results.length > 0 && distance - results.length * 21 < 5 && (
            <div key={results.length} role="status" className="gate">
              {results.at(-1) ? "✓" : "×"}　Gate {results.length}{" "}
              {results.at(-1) ? "cleared" : "missed"}
            </div>
          )}
          <footer>
            <div className="meter">
              <span className="caps">
                {distance} / 140 m　·　{score} / 6 gates
              </span>
              <progress aria-label="Run distance" value={distance} max={140} />
            </div>
            {guide && (
              <div className="tips">
                {mode === 2
                  ? "Drag 360°　 B  Look back　 F  Center"
                  : "A D  Steer　 W  Boost　 S  Brake　 Drag 360°"}
              </div>
            )}
            <div className="row">
              <CameraSwitch />
              <Round
                name="restart"
                title="Restart"
                click={() => control("KeyR")}
              />
              <Round
                name="pause"
                title="Pause"
                click={() => dispatch("pause")}
              />
            </div>
          </footer>
        </>
      )}
      <div className="touch">
        {[
          ["KeyA", "←", "Left"],
          ["KeyD", "→", "Right"],
          ["KeyS", free ? "↓" : "−", free ? "Paddle backward" : "Brake"],
          ["KeyW", free ? "↑" : "+", free ? "Paddle forward" : "Boost"],
        ].map(([code, text, name]) => (
          <button
            className="round"
            aria-label={name}
            key={code}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              control(code);
            }}
            onLostPointerCapture={() => control(code, false)}
          >
            {text}
          </button>
        ))}
      </div>
    </>
  );
}
