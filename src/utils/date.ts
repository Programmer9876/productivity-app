/**
 * Day arithmetic on local calendar days ("YYYY-MM-DD"). `toISOString()` gives
 * the UTC day, which rolls over during the evening for anyone west of Greenwich.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function toDateKey(date: Date | number = new Date()): string {
  const d = new Date(date);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

/** Local midnight of a date key. `new Date(key)` would parse it as UTC. */
export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(key: string, days: number): string {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** Rounded because a local day lasts 23 or 25 hours when the clocks change. */
export function daysBetween(from: string, to: string): number {
  return Math.round((fromDateKey(to).getTime() - fromDateKey(from).getTime()) / MS_PER_DAY);
}

/** The `count` days ending with `today`, oldest first. */
export function recentDays(count: number, today: string): string[] {
  return Array.from({ length: count }, (_, i) => addDays(today, i - (count - 1)));
}

export function msUntilTomorrow(now: number): number {
  return fromDateKey(addDays(toDateKey(now), 1)).getTime() - now;
}

export function formatDay(key: string): string {
  return fromDateKey(key).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** "4:25 PM", "11:45 AM tomorrow" or "9:00 AM on Dec 26". */
export function formatTimeFrom(timestamp: number, now: number): string {
  const day = toDateKey(timestamp);
  const ahead = daysBetween(toDateKey(now), day);
  if (ahead === 0) return formatTime(timestamp);
  return `${formatTime(timestamp)} ${ahead === 1 ? "tomorrow" : `on ${formatDay(day)}`}`;
}

/** 95 -> "1h 35m". */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}
