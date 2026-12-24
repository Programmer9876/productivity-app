import { fromDateKey, toDateKey } from "@/utils/date";
import type { CheatTier, LogEntry, LogSource, StoredLog, StoredUser, Tier } from "@/types";

function toTier(raw: unknown, source: LogSource): Tier {
  if (raw === 1 || raw === 2 || raw === 3) return raw;
  return source === "cheats" ? 1 : 0;
}

function toLog(
  key: string,
  record: StoredLog,
  source: LogSource,
  fallbackTime: number,
  editable: boolean,
): LogEntry {
  const timestamp = record.timestamp ?? fallbackTime;
  return {
    key,
    text: record.text ?? "",
    timestamp,
    day: toDateKey(timestamp),
    tier: toTier(record.tier, source),
    source,
    ...(record.taskId ? { taskId: record.taskId } : {}),
    editable,
  };
}

/**
 * Every log the user has, newest first, each filed under the local day it was
 * written on.
 *
 * Older versions moved logs into `history/<day>` on the next sign-in and filed
 * them under the day of that sign-in. The timestamps are right even where
 * the folder is not, so the folder is only used when a record has none.
 */
export function collectLogs(user: StoredUser): LogEntry[] {
  const logs = new Map<string, LogEntry>();

  for (const [day, records] of Object.entries(user.history ?? {})) {
    for (const [key, record] of Object.entries(records)) {
      const source = record.tier ? "cheats" : "entries";
      const log = toLog(key, record, source, fromDateKey(day).getTime(), false);
      // Test fixtures and imports can reuse a key across days, so key by both.
      logs.set(`${key}@${log.timestamp}`, log);
    }
  }

  for (const source of ["entries", "cheats"] as const) {
    for (const [key, record] of Object.entries(user[source] ?? {})) {
      const log = toLog(key, record, source, 0, true);
      logs.set(`${key}@${log.timestamp}`, log);
    }
  }

  return [...logs.values()].sort((a, b) => b.timestamp - a.timestamp);
}

export function logsOn(logs: LogEntry[], day: string): LogEntry[] {
  return logs.filter((log) => log.day === day);
}

export function countClean(logs: LogEntry[]): number {
  return logs.filter((log) => log.tier === 0).length;
}

export function countCheats(logs: LogEntry[]): Record<CheatTier, number> {
  const counts: Record<CheatTier, number> = { 1: 0, 2: 0, 3: 0 };
  for (const { tier } of logs) if (tier !== 0) counts[tier] += 1;
  return counts;
}

/**
 * +1 per clean entry, -1 / -3 for tier 1 / 2 cheats, and a tier 3 cheat wipes
 * whatever was earned before it. Scored oldest first, because the wipe makes
 * the order matter and the UI holds logs newest first.
 */
export function cleanPoints(logs: Pick<LogEntry, "tier" | "timestamp">[]): number {
  let points = 0;
  for (const { tier } of [...logs].sort((a, b) => a.timestamp - b.timestamp)) {
    if (tier === 0) points += 1;
    else if (tier === 1) points -= 1;
    else if (tier === 2) points -= 3;
    else points = 0;
  }
  return Math.max(0, points);
}
