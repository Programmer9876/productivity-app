import { fromDateKey, addDays, toDateKey } from "@/utils/date";
import type { Calibration } from "@/utils/estimate";
import type { Settings, Task } from "@/types";

/** Left for a task that has used up its estimate but is still open. */
const OVERRUN_MIN = 5;
/** A `dayEnd` before noon means the night after, not the morning of. */
const NOON = 12;

/** What the estimate is expected to turn into, given how the user estimates. */
export function expectedMinutes(task: Task, calibration?: Calibration): number {
  const factor = task.estimateSource === "user" ? (calibration?.factor ?? 1) : 1;
  return task.estimateMin * factor;
}

export function remainingMinutes(
  task: Task,
  spentSeconds: number,
  calibration?: Calibration,
): number {
  const expected = expectedMinutes(task, calibration);
  return Math.max(Math.min(OVERRUN_MIN, expected), expected - spentSeconds / 60);
}

/** Breaks between focus rounds; none after the last one. */
export function breakMinutes(workMin: number, settings: Settings): number {
  const breaks = Math.max(0, Math.ceil(workMin / settings.focusMin) - 1);
  const long = Math.floor(breaks / settings.longBreakEvery);
  return long * settings.longBreakMin + (breaks - long) * settings.shortBreakMin;
}

/** When today ends for planning. After midnight, last night may still be going. */
export function dayEndsAt(dayEnd: string, now: number): number {
  const [hours, minutes] = dayEnd.split(":").map(Number);
  const today = toDateKey(now);
  const at = (day: string) => {
    const date = fromDateKey(day);
    date.setHours(hours, minutes);
    return date.getTime();
  };
  if (hours >= NOON || at(today) > now) return at(today);
  return at(addDays(today, 1));
}

export interface Plan {
  workMin: number;
  /** Work plus breaks. */
  totalMin: number;
  finishAt: number;
  /** Minutes the plan runs past the end of the day; 0 if it fits. */
  overMin: number;
  /** Tasks that do not fit once the ones before them are done. */
  defer: Task[];
}

/** `tasks` are the open tasks for today, in the order they will be done. */
export function planDay(
  tasks: Task[],
  tracked: Map<string, number>,
  calibration: Calibration | undefined,
  settings: Settings,
  now: number,
): Plan {
  const minutes = tasks.map((task) =>
    remainingMinutes(task, tracked.get(task.id) ?? 0, calibration),
  );
  const available = (dayEndsAt(settings.dayEnd, now) - now) / 60_000;
  const withBreaks = (work: number) => work + breakMinutes(work, settings);

  const workMin = minutes.reduce((sum, value) => sum + value, 0);
  const totalMin = withBreaks(workMin);

  let kept = 0;
  const defer = tasks.filter((_, index) => {
    if (withBreaks(kept + minutes[index]) > available) return true;
    kept += minutes[index];
    return false;
  });

  return {
    workMin,
    totalMin,
    finishAt: now + totalMin * 60_000,
    overMin: Math.max(0, totalMin - available),
    defer,
  };
}
