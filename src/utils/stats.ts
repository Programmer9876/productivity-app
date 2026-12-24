import { addDays, daysBetween, fromDateKey, recentDays, toDateKey } from "@/utils/date";
import type { LogEntry, Session } from "@/types";

export interface DayStat {
  day: string;
  clean: number;
  cheats: number;
}

export interface Streaks {
  current: number;
  longest: number;
}

/** Entry and cheat counts for each of the last `count` days, gaps included. */
export function dailyStats(logs: LogEntry[], count: number, today: string): DayStat[] {
  const stats = new Map<string, DayStat>(
    recentDays(count, today).map((day) => [day, { day, clean: 0, cheats: 0 }]),
  );
  for (const log of logs) {
    const stat = stats.get(log.day);
    if (!stat) continue;
    if (log.tier === 0) stat.clean += 1;
    else stat.cheats += 1;
  }
  return [...stats.values()];
}

/**
 * Runs of consecutive days with at least one clean entry. The current run
 * survives an empty today: it is only broken once a whole day is missed.
 */
export function streaks(logs: LogEntry[], today: string): Streaks {
  const days = new Set(logs.filter((log) => log.tier === 0).map((log) => log.day));

  let longest = 0;
  let run = 0;
  let previous: string | undefined;
  for (const day of [...days].sort()) {
    run = previous !== undefined && daysBetween(previous, day) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }

  let current = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  return { current, longest };
}

export interface Averages {
  /** Clean entries per day over the window, counting days with none. */
  entriesPerDay: number;
  /** Days with at least one entry and no cheats. */
  cleanDays: number;
  /** Days with any log at all. */
  activeDays: number;
  /** Size of the window: up to `windowDays`, less for a newer account. */
  days: number;
  /** Weekday with the most entries on average, once there are two weeks of data. */
  bestWeekday?: string;
}

export const MIN_DAYS_FOR_WEEKDAY = 14;

export function averages(logs: LogEntry[], today: string, windowDays = 30): Averages {
  const past = logs.filter((log) => log.day <= today);
  if (past.length === 0) return { entriesPerDay: 0, cleanDays: 0, activeDays: 0, days: 0 };

  const firstDay = past.reduce((min, log) => (log.day < min ? log.day : min), today);
  const days = Math.min(windowDays, daysBetween(firstDay, today) + 1);
  const stats = dailyStats(past, days, today);

  const active = stats.filter((stat) => stat.clean + stat.cheats > 0);
  const entries = stats.reduce((sum, stat) => sum + stat.clean, 0);

  return {
    entriesPerDay: entries / days,
    cleanDays: active.filter((stat) => stat.cheats === 0).length,
    activeDays: active.length,
    days,
    bestWeekday: days >= MIN_DAYS_FOR_WEEKDAY && entries > 0 ? bestWeekday(stats) : undefined,
  };
}

function bestWeekday(stats: DayStat[]): string {
  const totals = Array.from({ length: 7 }, () => ({ entries: 0, days: 0 }));
  for (const stat of stats) {
    const total = totals[fromDateKey(stat.day).getDay()];
    total.entries += stat.clean;
    total.days += 1;
  }
  const mean = (index: number) => totals[index].entries / (totals[index].days || 1);
  const best = totals.reduce((top, _, index) => (mean(index) > mean(top) ? index : top), 0);
  // 2023-01-01 was a Sunday.
  return new Date(2023, 0, 1 + best).toLocaleDateString("en-US", { weekday: "long" });
}

/** Focus minutes in the `count` days ending today, by the day a session began. */
export function focusMinutes(sessions: Session[], count: number, today: string): number {
  const from = addDays(today, 1 - count);
  const seconds = sessions
    .filter(({ startedAt }) => {
      const day = toDateKey(startedAt);
      return day >= from && day <= today;
    })
    .reduce((sum, session) => sum + session.seconds, 0);
  return seconds / 60;
}
