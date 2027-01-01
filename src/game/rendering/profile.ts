export const levels = {
  Low: {
    scale: 0.65,
    mirror: 0.22,
    shadow: 0,
    density: 0.42,
    range: 85,
    grid: 60,
  },
  Medium: {
    scale: 0.85,
    mirror: 0.35,
    shadow: 1024,
    density: 0.65,
    range: 112,
    grid: 92,
  },
  High: {
    scale: 1,
    mirror: 0.5,
    shadow: 2048,
    density: 0.85,
    range: 145,
    grid: 144,
  },
  Ultra: {
    scale: 1.4,
    mirror: 0.75,
    shadow: 4096,
    density: 1,
    range: 175,
    grid: 210,
  },
};
export type Quality = keyof typeof levels;
export type Profile = typeof levels.High;
