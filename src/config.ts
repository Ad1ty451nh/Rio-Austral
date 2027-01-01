import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Quality } from "./game/rendering/profile";
export { levels, type Quality } from "./game/rendering/profile";
export const usePrefs = create(
  persist(
    () => ({
      quality: "High" as Quality,
      shadow: "Auto" as Quality | "Auto",
      water: "Auto" as Quality | "Auto",
      vegetation: "Auto" as Quality | "Auto",
      resolution: 0,
      grading: true,
      muted: false,
      environment: 1,
      guide: true,
      reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
      volume: 0.55,
      sensitivity: 1,
      adaptive: true,
      fps: true,
      range: 1,
    }),
    { name: "austral-1" },
  ),
);
export const cameraNames = ["Chase", "Bow", "Scenic"] as const;
export const stats = create(() => ({
  notice: "",
  mode: 0,
  panel: "" as "" | "Settings" | "Destinations" | "Credits" | "Controls",
  status: "ready" as "ready" | "running" | "finished",
  distance: 0,
  free: false,
  elapsed: 0,
  score: 0,
  results: [] as readonly boolean[],
  fps: 0,
  api: "",
  scale: 1,
  error: "",
  ready: false,
  paused: false,
}));
