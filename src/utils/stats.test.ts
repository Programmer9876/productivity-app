import { describe, expect, it } from "vitest";
import { addDays, fromDateKey, toDateKey } from "@/utils/date";
import { collectLogs } from "@/utils/logs";
import { averages, dailyStats, focusMinutes, streaks } from "@/utils/stats";
import type { LogEntry, StoredUser, Tier } from "@/types";

import alternate from "../../unitTests/history_alternate_30_days.json";
import consecutive from "../../unitTests/history_fixed_30_days.json";
import random from "../../unitTests/history_random_30_days.json";
import week from "../../unitTests/history_format_entries_7_days.json";

const log = (day: string, tier: Tier = 0, index = 0): LogEntry => ({
  key: `${day}-${tier}-${index}`,
  text: "",
  timestamp: fromDateKey(day).getTime() + index,
  day,
  tier,
  source: tier ? "cheats" : "entries",
  editable: true,
});

const fixture = (history: StoredUser["history"]) => {
  const logs = collectLogs({ history });
  return { logs, last: logs[0].day };
};

describe("streaks", () => {
  it("reads the recorded histories", () => {
    const full = fixture(consecutive);
    expect(streaks(full.logs, full.last)).toEqual({ current: 30, longest: 30 });

    const gaps = fixture(alternate);
    expect(streaks(gaps.logs, gaps.last)).toEqual({ current: 1, longest: 1 });

    const mixed = fixture(random);
    expect(streaks(mixed.logs, addDays(mixed.last, 7))).toEqual({ current: 0, longest: 3 });
  });

  it("survives an empty today but not a missed day", () => {
    const logs = ["2025-05-20", "2025-05-21", "2025-05-22"].map((day) => log(day));
    expect(streaks(logs, "2025-05-22").current).toBe(3);
    expect(streaks(logs, "2025-05-23")).toEqual({ current: 3, longest: 3 });
    expect(streaks(logs, "2025-05-24")).toEqual({ current: 0, longest: 3 });
  });

  it("does not count a day with only cheats", () => {
    const logs = [log("2025-05-20"), log("2025-05-21", 1), log("2025-05-22")];
    expect(streaks(logs, "2025-05-22")).toEqual({ current: 1, longest: 1 });
  });

  it("is zero without logs", () => {
    expect(streaks([], "2025-05-22")).toEqual({ current: 0, longest: 0 });
  });
});

describe("dailyStats", () => {
  it("keeps days in order across a month boundary, with gaps as zero", () => {
    const logs = [log("2025-04-29"), log("2025-05-01"), log("2025-05-01", 2)];
    expect(dailyStats(logs, 4, "2025-05-01")).toEqual([
      { day: "2025-04-28", clean: 0, cheats: 0 },
      { day: "2025-04-29", clean: 1, cheats: 0 },
      { day: "2025-04-30", clean: 0, cheats: 0 },
      { day: "2025-05-01", clean: 1, cheats: 1 },
    ]);
  });

  it("reads the recorded week", () => {
    const { logs, last } = fixture(week);
    expect(dailyStats(logs, 7, last).map((stat) => stat.clean)).toEqual([2, 2, 2, 2, 2, 2, 2]);
  });
});

describe("averages", () => {
  it("averages over a new account's own days, not a full month", () => {
    const logs = [log("2025-05-21"), log("2025-05-21", 0, 1), log("2025-05-22", 1)];
    expect(averages(logs, "2025-05-22")).toEqual({
      entriesPerDay: 1,
      cleanDays: 1,
      activeDays: 2,
      days: 2,
      bestWeekday: undefined,
    });
  });

  it("names the best weekday after two weeks", () => {
    // 2025-05-19 and 2025-05-26 are Mondays.
    const logs = [
      ...["2025-05-19", "2025-05-26"].flatMap((day) => [0, 1, 2].map((i) => log(day, 0, i))),
      ...["2025-05-20", "2025-05-21", "2025-05-29"].map((day) => log(day)),
    ];
    expect(averages(logs, "2025-06-01").bestWeekday).toBe("Monday");
    expect(averages(logs, "2025-05-30").bestWeekday).toBeUndefined();
  });

  it("is zero without logs", () => {
    expect(averages([], "2025-05-22").entriesPerDay).toBe(0);
  });
});

it("sums focus time for the days asked for", () => {
  const session = (day: string, seconds: number) => ({
    id: day,
    seconds,
    startedAt: fromDateKey(day).getTime() + 3_600_000,
  });
  const sessions = [session("2025-05-15", 600), session("2025-05-16", 600), session("2025-05-22", 1500)];
  expect(focusMinutes(sessions, 1, "2025-05-22")).toBe(25);
  expect(focusMinutes(sessions, 7, "2025-05-22")).toBe(35);
  expect(toDateKey(sessions[0].startedAt)).toBe("2025-05-15");
});
