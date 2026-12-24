import type { Settings } from "@/types";

export const DEFAULT_SETTINGS: Settings = {
  dailyGoal: 4,
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longBreakEvery: 4,
  dayEnd: "22:00",
  sound: true,
};

type NumberSetting = Exclude<keyof Settings, "dayEnd" | "sound">;

export const SETTING_LIMITS: Record<NumberSetting, [min: number, max: number]> = {
  dailyGoal: [1, 50],
  focusMin: [5, 180],
  shortBreakMin: [1, 60],
  longBreakMin: [1, 120],
  longBreakEvery: [2, 12],
};

/** Stored settings with gaps filled in and out-of-range values pulled back in. */
export function normalizeSettings(stored: Partial<Settings> = {}): Settings {
  const settings = { ...DEFAULT_SETTINGS };

  for (const name of Object.keys(SETTING_LIMITS) as NumberSetting[]) {
    const value = Number(stored[name]);
    const [min, max] = SETTING_LIMITS[name];
    if (stored[name] !== undefined && Number.isFinite(value)) {
      settings[name] = Math.min(max, Math.max(min, Math.round(value)));
    }
  }
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(stored.dayEnd ?? "")) {
    settings.dayEnd = stored.dayEnd as string;
  }
  if (typeof stored.sound === "boolean") settings.sound = stored.sound;

  return settings;
}
