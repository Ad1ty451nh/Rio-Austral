import { useLayoutEffect, useRef } from "react";
import { stats } from "../config";
import { GateResults, control, Icon, panel, resume, Round } from "./controls";
import { Settings } from "./Settings";
const destinations = [
  {
    name: "Valle Escondido",
    location: "Patagonia, Chile",
    image: "/valley.jpg",
    description:
      "A turquoise channel winds through evergreen forest below snow-streaked peaks. Steer between the gold markers to score all six gates.",
    available: true,
  },
];
export function Panels() {
  const { panel: page, status, score, distance, notice } = stats();
  const ref = useRef<HTMLDialogElement>(null);
  const paused = !page && status === "running",
    finished = !page && status === "finished";
  function close() {
    if (page) panel("");
    else if (paused) resume();
    else control("HomeMenu");
  }
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.scrollTop = 0;
    d.querySelector<HTMLButtonElement>(".primary, .tabs button")?.focus({
      preventScroll: true,
    });
    return () => d.close();
  }, [page, status]);
  return (
    <dialog
      aria-labelledby="heading"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      onKeyDown={(e) => {
        if (paused && e.key === " " && e.target === ref.current) {
          e.preventDefault();
          resume();
        }
      }}
    >
      <section className="sheet">
        <div className="row spread">
          <span className="caps">
            {page ? "Río Austral" : "Valle Escondido"}
          </span>
          <Round name="close" title="Close" click={close} />
        </div>
        <h2 id="heading">{page || (finished ? "Run complete" : "Paused")}</h2>
        {notice && <p role="status">{notice}</p>}
        {page === "Settings" && <Settings />}
        {page === "Destinations" &&
          destinations.map((d) => (
            <div key={d.name} className="destination">
              <div
                className="photo"
                style={{ backgroundImage: "url(" + d.image + ")" }}
              >
                <span className="caps">
                  {d.available ? "Available" : "Coming soon"}
                </span>
              </div>
              <h3>{d.name}</h3>
              <div className="caps">{d.location}　·　140 m</div>
              <p>{d.description}</p>
              <button
                className="primary"
                disabled={!d.available}
                onClick={() => control("Enter")}
              >
                Play <Icon name="arrow" />
              </button>
            </div>
          ))}
        {page === "Credits" && (
          <>
            <p>
              Río Austral is a fictional arcade journey inspired by the
              Futaleufú River in Chilean Patagonia.
            </p>
            <dl>
              <dt>World &amp; character</dt>
              <dd>
                Original 3D geometry, animated water and procedural vegetation
                placement
              </dd>
              <dt>Landscape artwork</dt>
              <dd>Mountain panorama and tree cutouts generated with OpenAI</dd>
              <dt>Sound design</dt>
              <dd>Original real-time synthesis with Web Audio</dd>
              <dt>Built with</dt>
              <dd>Three.js, React, Zustand, TypeScript and Vite</dd>
            </dl>
          </>
        )}
        {page === "Controls" && (
          <>
            <p>
              The current carries you forward. Pass between each pair of gold
              markers to collect a gate.
            </p>
            {[
              ["Steer", "A / D or ← / →"],
              ["Boost / brake", "W / S or ↑ / ↓"],
              ["Switch camera", "C"],
              ["Pause / resume", "Space or Esc"],
              ["Restart", "R"],
              ["Hide HUD", "H"],
              ["Scenic orbit", "Drag or J / L"],
              ["Raise / lower camera", "I / K"],
              ["Look behind / center", "B / F"],
              ["Scenic zoom", "Scroll or pinch"],
            ].map(([a, b]) => (
              <div className="key" key={a}>
                {a}
                <kbd>{b}</kbd>
              </div>
            ))}
          </>
        )}
        {(paused || finished) && (
          <>
            <GateResults />
            <p className="summary">
              {distance} m　·　{score} of 6 gates
              {finished && score === 6 ? "　·　Perfect run" : ""}
            </p>
            <button
              className="primary"
              onClick={paused ? resume : () => control("Enter")}
            >
              {paused ? "Resume run" : "Run again"}
              <Icon name="arrow" />
            </button>
            {paused && (
              <>
                <button className="line" onClick={() => control("KeyR")}>
                  Restart run
                </button>
                <button className="line" onClick={() => panel("Settings")}>
                  Settings
                </button>
                <button className="line" onClick={() => panel("Controls")}>
                  Controls
                </button>
              </>
            )}
            <button className="line" onClick={() => control("HomeMenu")}>
              Main menu
            </button>
          </>
        )}
      </section>
    </dialog>
  );
}
