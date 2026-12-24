import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/utils/settings";
import {
  advance, extend, formatClock, idle, isFinished, next, parseTimer, pause, remainingMs, resume, serializeTimer,
  sessionSoFar, start, type Timer,
} from "@/utils/timer";

const MIN = 60_000;
const T0 = 1_000_000;
const running = start(idle(DEFAULT_SETTINGS, { taskId: "task" }), T0, "session");

describe("timer", () => {
  it("runs on the clock, not on ticks", () => {
    expect(remainingMs(running, T0 + 10 * MIN)).toBe(15 * MIN);
    expect(isFinished(running, T0 + 25 * MIN - 1)).toBe(false);
    expect(isFinished(running, T0 + 25 * MIN)).toBe(true);
    expect(remainingMs(running, T0 + 999 * MIN)).toBe(0);
  });

  it("does not count paused time", () => {
    const paused = pause(running, T0 + 10 * MIN);
    expect(remainingMs(paused, T0 + 60 * MIN)).toBe(15 * MIN);
    const resumed = resume(paused, T0 + 60 * MIN);
    expect(isFinished(resumed, T0 + 74 * MIN)).toBe(false);
    expect(isFinished(resumed, T0 + 75 * MIN)).toBe(true);
    expect(sessionSoFar(resumed, T0 + 75 * MIN)?.seconds).toBe(25 * 60);
  });

  it("records added time", () => {
    const longer = extend(running, 5);
    expect(sessionSoFar(longer, T0 + 30 * MIN)?.seconds).toBe(30 * 60);
    expect(extend(pause(running, T0), 5)).toMatchObject({ remainingMs: 30 * MIN });
  });

  it("records a round stopped early, but not a false start or a break", () => {
    expect(sessionSoFar(running, T0 + 59_000)).toBeUndefined();
    expect(sessionSoFar(running, T0 + 7 * MIN)).toEqual({
      id: "session", taskId: "task", startedAt: T0, seconds: 7 * 60,
    });
    const rest = start(idle(DEFAULT_SETTINGS, { phase: "shortBreak" }), T0, "s");
    expect(sessionSoFar(rest, T0 + 5 * MIN)).toBeUndefined();
  });

  it("gives a long break after every fourth round, then starts over", () => {
    let timer = idle(DEFAULT_SETTINGS);
    const phases: string[] = [];
    for (let i = 0; i < 9; i += 1) {
      phases.push(timer.phase);
      timer = next(timer, DEFAULT_SETTINGS);
    }
    expect(phases).toEqual([
      "focus", "shortBreak", "focus", "shortBreak", "focus", "shortBreak", "focus", "longBreak", "focus",
    ]);
    expect(timer.rounds).toBe(1);
  });

  it("leads from a round straight into its break, counted from when the round ended", () => {
    const round = running as Extract<Timer, { status: "running" }>;
    const rest = advance(round, DEFAULT_SETTINGS, T0 + 26 * MIN, "break");
    expect(rest).toMatchObject({ phase: "shortBreak", status: "running", endsAt: T0 + 30 * MIN, taskId: "task" });
    expect(advance(round, DEFAULT_SETTINGS, T0 + 31 * MIN, "break")).toMatchObject({
      phase: "focus", status: "idle", rounds: 1, taskId: "task",
    });
    expect(advance(round, DEFAULT_SETTINGS, T0 + 16 * 60 * MIN, "break")).toMatchObject({
      phase: "focus", status: "idle", rounds: 0, taskId: "task",
    });
  });

  it("counts a round resumed on a later day towards that day", () => {
    const day = 24 * 60 * MIN;
    const resumed = resume(pause(running, T0 + 10 * MIN), T0 + 3 * day);
    expect(sessionSoFar(resumed, T0 + 3 * day + 15 * MIN)).toMatchObject({
      id: "session", startedAt: T0 + 3 * day - 10 * MIN, seconds: 25 * 60,
    });
  });

  it("forgets idle rounds after a few hours, but not a round in progress", () => {
    const second = idle(DEFAULT_SETTINGS, { rounds: 1 });
    expect(parseTimer(serializeTimer(second, T0), T0 + 60 * MIN)?.rounds).toBe(1);
    expect(parseTimer(serializeTimer(second, T0), T0 + 600 * MIN)).toBeUndefined();
    expect(parseTimer(serializeTimer(running, T0), T0 + 600 * MIN)).toMatchObject(running);
  });

  it("rejects anything that is not a saved timer", () => {
    for (const bad of [null, "", "{", "null", "[]", '{"phase":"focus"}', JSON.stringify({ ...running, endsAt: null })]) {
      expect(parseTimer(bad, T0)).toBeUndefined();
    }
  });

  it("shows 0:00 only when time is up", () => {
    expect([25 * MIN, 61_000, 1, 0].map(formatClock)).toEqual(["25:00", "1:01", "0:01", "0:00"]);
  });
});
