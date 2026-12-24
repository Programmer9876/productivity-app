import { describe, expect, it } from "vitest";
import { breakMinutes, dayEndsAt, planDay } from "@/utils/plan";
import { DEFAULT_SETTINGS, normalizeSettings } from "@/utils/settings";
import type { EstimateSource, Task } from "@/types";

const task = (id: string, estimateMin: number, estimateSource: EstimateSource = "user"): Task => ({
  id,
  title: id,
  estimateMin,
  estimateSource,
  bucket: "today",
  createdAt: 0,
});
const at = (hour: number, minute = 0) => new Date(2025, 4, 20, hour, minute).getTime();
const none = new Map<string, number>();

describe("breakMinutes", () => {
  it("puts breaks between rounds, not after the last", () => {
    expect(breakMinutes(25, DEFAULT_SETTINGS)).toBe(0);
    expect(breakMinutes(26, DEFAULT_SETTINGS)).toBe(5);
    expect(breakMinutes(125, DEFAULT_SETTINGS)).toBe(3 * 5 + 15);
  });
});

describe("dayEndsAt", () => {
  it("handles a cutoff after midnight", () => {
    expect(dayEndsAt("22:00", at(9))).toBe(at(22));
    expect(dayEndsAt("01:30", at(20))).toBe(new Date(2025, 4, 21, 1, 30).getTime());
    expect(dayEndsAt("01:30", at(0, 45))).toBe(at(1, 30));
    expect(dayEndsAt("05:30", at(20))).toBe(new Date(2025, 4, 21, 5, 30).getTime());
  });
});

describe("planDay", () => {
  it("adds work and breaks up to a finish time", () => {
    const plan = planDay([task("a", 25), task("b", 25)], none, undefined, DEFAULT_SETTINGS, at(9));
    expect(plan).toMatchObject({ workMin: 50, totalMin: 55, finishAt: at(9, 55), overMin: 0, defer: [] });
  });

  it("takes off time already spent, but never calls an open task finished", () => {
    const tracked = new Map([["a", 20 * 60], ["b", 90 * 60]]);
    const plan = planDay([task("a", 60), task("b", 60)], tracked, undefined, DEFAULT_SETTINGS, at(9));
    expect(plan.workMin).toBe(40 + 5);
  });

  it("corrects the user's own estimates but not suggested ones", () => {
    const tasks = [task("a", 60), task("b", 60, "suggested")];
    expect(planDay(tasks, none, { factor: 1.5, count: 5 }, DEFAULT_SETTINGS, at(9)).workMin).toBe(150);
  });

  it("counts a two-minute task as two minutes", () => {
    expect(planDay([task("a", 2)], none, undefined, DEFAULT_SETTINGS, at(9)).workMin).toBe(2);
  });

  it("moves only what doesn't fit, keeping earlier tasks first", () => {
    const big = [task("a", 25), task("b", 600), task("c", 10)];
    expect(planDay(big, none, undefined, DEFAULT_SETTINGS, at(15)).defer.map(({ id }) => id)).toEqual(["b"]);

    const tasks = [task("a", 25), task("b", 25), task("c", 120)];
    const plan = planDay(tasks, none, undefined, DEFAULT_SETTINGS, at(21));
    expect(plan.overMin).toBeGreaterThan(0);
    expect(plan.defer.map(({ id }) => id)).toEqual(["c"]);
  });

  it("moves everything once the day is over", () => {
    expect(planDay([task("a", 5)], none, undefined, DEFAULT_SETTINGS, at(23)).defer).toHaveLength(1);
  });
});

it("repairs stored settings", () => {
  expect(normalizeSettings()).toEqual(DEFAULT_SETTINGS);
  expect(
    normalizeSettings({ focusMin: 9999, shortBreakMin: 0, dailyGoal: Number.NaN, dayEnd: "25:00", sound: false }),
  ).toEqual({ ...DEFAULT_SETTINGS, focusMin: 180, shortBreakMin: 1, sound: false });
});
