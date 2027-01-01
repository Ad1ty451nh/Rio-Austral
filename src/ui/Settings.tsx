import { useState } from "react";
import { levels, stats, usePrefs, type Quality } from "../config";
import { fullscreen, panel } from "./controls";
export function Settings() {
  const [draft, set] = useState(usePrefs.getState),
    [tab, select] = useState("Graphics");
  const { api, scale } = stats();
  function toggle(
    k: "fps" | "guide" | "adaptive" | "grading" | "reduce" | "muted",
    label: string,
  ) {
    return (
      <label>
        {label}
        <input
          type="checkbox"
          checked={draft[k]}
          onChange={() => set({ ...draft, [k]: !draft[k] })}
        />
      </label>
    );
  }
  function slider(k: "volume" | "environment" | "sensitivity", label: string) {
    return (
      <label>
        {label}
        <span className="row">
          <input
            type="range"
            min={k === "sensitivity" ? 0.4 : 0}
            max={k === "sensitivity" ? 2 : 1}
            step=".05"
            value={draft[k]}
            onChange={(e) => set({ ...draft, [k]: Number(e.target.value) })}
          />
          <output>{Math.round(draft[k] * 100)}%</output>
        </span>
      </label>
    );
  }
  const qualities = Object.keys(levels) as Quality[];
  return (
    <div className="settings">
      <div className="tabs">
        {["Graphics", "Sound", "Display"].map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => select(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === "Graphics" && (
        <>
          <div className="presets">
            {qualities.map((quality) => (
              <button
                key={quality}
                aria-pressed={quality === draft.quality}
                onClick={() =>
                  set({
                    ...draft,
                    quality,
                    shadow: "Auto",
                    water: "Auto",
                    vegetation: "Auto",
                    resolution: 0,
                  })
                }
              >
                {quality}
              </button>
            ))}
          </div>
          <label>
            Render resolution
            <select
              value={draft.resolution}
              onChange={(e) =>
                set({ ...draft, resolution: Number(e.target.value) })
              }
            >
              {[0, 0.5, 0.65, 0.85, 1, 1.25, 1.5].map((v) => (
                <option key={v} value={v}>
                  {v ? v * 100 + "%" : "Auto"}
                </option>
              ))}
            </select>
          </label>
          {(["water", "shadow", "vegetation"] as const).map((k, i) => (
            <label key={k}>
              {["Water quality", "Shadows", "Vegetation density"][i]}
              <select
                value={draft[k]}
                onChange={(e) => set({ ...draft, [k]: e.target.value })}
              >
                {["Auto", ...qualities].map((v) => (
                  <option key={v} value={v}>
                    {k === "shadow" && v === "Low" ? "Off" : v}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            View distance
            <select
              value={draft.range}
              onChange={(e) => set({ ...draft, range: Number(e.target.value) })}
            >
              <option value="0.75">Near</option>
              <option value="1">Normal</option>
              <option value="1.25">Far</option>
            </select>
          </label>
          {toggle("adaptive", "Adaptive resolution")}
          {toggle("grading", "Cinematic color grading")}
          <p className="note">
            {api} · Current resolution {Math.round(scale * 100)}%
          </p>
        </>
      )}
      {tab === "Sound" && (
        <>
          {slider("volume", "Master volume")}
          {slider("environment", "River, wind and birds")}
          {toggle("muted", "Mute all sound")}
        </>
      )}
      {tab === "Display" && (
        <>
          {slider("sensitivity", "Scenic camera sensitivity")}
          {toggle("fps", "Show FPS")}
          {toggle("guide", "Show control hints")}
          {toggle("reduce", "Reduce menu motion")}
          <button className="line" onClick={fullscreen}>
            Toggle fullscreen
          </button>
        </>
      )}
      <button
        className="primary"
        onClick={() => {
          usePrefs.setState(draft);
          if (stats.getState().status === "ready")
            stats.setState({ paused: draft.reduce });
          panel("");
        }}
      >
        Apply settings
      </button>
    </div>
  );
}
