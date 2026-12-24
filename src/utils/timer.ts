import type { Session, Settings } from "@/types";

/**
 * The focus timer as a pure state machine. A running timer stores the time it
 * ends at instead of counting ticks, so it stays right through background-tab
 * throttling, a sleeping laptop or a page reload.
 */

export type Phase = "focus" | "shortBreak" | "longBreak";

interface Base {
  phase: Phase;
  /** Full length of this phase, including any added time. */
  durationMs: number;
  /** Focus rounds finished since the last long break. */
  rounds: number;
  taskId?: string;
}

type Running = Base & { status: "running"; sessionId: string; startedAt: number; endsAt: number };

export type Timer =
  | (Base & { status: "idle" })
  | (Base & { status: "paused"; sessionId: string; startedAt: number; remainingMs: number })
  | Running;

/** Shorter stretches are treated as a false start and not recorded. */
const MIN_SESSION_SECONDS = 60;
const MINUTE = 60_000;
/** After this long, an idle timer starts again from round one. */
const NEW_SITTING_MS = 4 * 60 * MINUTE;

export function phaseLength(phase: Phase, settings: Settings): number {
  const minutes = {
    focus: settings.focusMin,
    shortBreak: settings.shortBreakMin,
    longBreak: settings.longBreakMin,
  }[phase];
  return minutes * MINUTE;
}

export function idle(
  settings: Settings,
  { phase = "focus", rounds = 0, taskId }: Partial<Pick<Base, "phase" | "rounds" | "taskId">> = {},
): Timer {
  return {
    status: "idle",
    phase,
    durationMs: phaseLength(phase, settings),
    rounds,
    ...(taskId ? { taskId } : {}),
  };
}

export function remainingMs(timer: Timer, now: number): number {
  if (timer.status === "running") return Math.max(0, timer.endsAt - now);
  return timer.status === "paused" ? timer.remainingMs : timer.durationMs;
}

/** `sessionId` is fixed at the start so that saving twice cannot count twice. */
export function start(timer: Timer, now: number, sessionId: string): Timer {
  if (timer.status !== "idle") return timer;
  return {
    ...timer,
    status: "running",
    sessionId,
    startedAt: now,
    endsAt: now + timer.durationMs,
  };
}

export function pause(timer: Timer, now: number): Timer {
  if (timer.status !== "running") return timer;
  const { endsAt, ...rest } = timer;
  return { ...rest, status: "paused", remainingMs: Math.max(0, endsAt - now) };
}

/** Moves the start past the pause, so a round resumed on a later day counts then. */
export function resume(timer: Timer, now: number): Timer {
  if (timer.status !== "paused") return timer;
  const { remainingMs: left, ...rest } = timer;
  return {
    ...rest,
    status: "running",
    startedAt: now - (timer.durationMs - left),
    endsAt: now + left,
  };
}

/** Adds time to a phase in progress. */
export function extend(timer: Timer, minutes: number): Timer {
  if (timer.status === "idle") return timer;
  const extra = minutes * MINUTE;
  const durationMs = timer.durationMs + extra;
  return timer.status === "running"
    ? { ...timer, durationMs, endsAt: timer.endsAt + extra }
    : { ...timer, durationMs, remainingMs: timer.remainingMs + extra };
}

export function isFinished(timer: Timer, now: number): timer is Running {
  return timer.status === "running" && now >= timer.endsAt;
}

/** The focus time to record if the timer ended now; none for breaks. */
export function sessionSoFar(timer: Timer, now: number): Session | undefined {
  if (timer.status === "idle" || timer.phase !== "focus") return undefined;
  const seconds = Math.round((timer.durationMs - remainingMs(timer, now)) / 1000);
  if (seconds < MIN_SESSION_SECONDS) return undefined;
  return {
    id: timer.sessionId,
    startedAt: timer.startedAt,
    seconds,
    ...(timer.taskId ? { taskId: timer.taskId } : {}),
  };
}

/** The phase after this one, ready to start. */
export function next(timer: Timer, settings: Settings): Timer {
  const { taskId } = timer;
  if (timer.phase !== "focus") {
    const rounds = timer.phase === "longBreak" ? 0 : timer.rounds;
    return idle(settings, { rounds, taskId });
  }
  const rounds = timer.rounds + 1;
  const phase = rounds >= settings.longBreakEvery ? "longBreak" : "shortBreak";
  return idle(settings, { phase, rounds, taskId });
}

/**
 * What follows a phase that ran out. A focus round leads straight into its
 * break, counted from when the round ended; if that is over too, into a new
 * round, or a new sitting once enough time has passed.
 */
export function advance(timer: Running, settings: Settings, now: number, breakId: string): Timer {
  const following = next(timer, settings);
  if (timer.phase !== "focus") return following;
  const rest = start(following, timer.endsAt, breakId);
  if (!isFinished(rest, now)) return rest;
  return now - rest.endsAt < NEW_SITTING_MS
    ? next(rest, settings)
    : idle(settings, { taskId: timer.taskId });
}

/** 83000 -> "1:23". Rounded up, so it reads 0:00 only when time is up. */
export function formatClock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function serializeTimer(timer: Timer, now: number): string {
  return JSON.stringify({ ...timer, savedAt: now });
}

/** Restores a saved timer, or undefined if there is none worth going back to. */
export function parseTimer(json: string | null, now: number): Timer | undefined {
  try {
    const value = JSON.parse(json ?? "null") as (Timer & { savedAt?: number }) | null;
    const isNumber = (field: unknown) => typeof field === "number" && Number.isFinite(field);
    if (!value || !["focus", "shortBreak", "longBreak"].includes(value.phase)) return undefined;
    if (!isNumber(value.durationMs) || !isNumber(value.rounds)) return undefined;
    if (value.status === "idle") {
      return now - (value.savedAt ?? now) < NEW_SITTING_MS ? value : undefined;
    }
    if (typeof value.sessionId !== "string" || !isNumber(value.startedAt)) return undefined;
    if (value.status === "running") return isNumber(value.endsAt) ? value : undefined;
    if (value.status === "paused") return isNumber(value.remainingMs) ? value : undefined;
    return undefined;
  } catch {
    return undefined;
  }
}
