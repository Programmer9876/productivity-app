import { describe, expect, it } from "vitest";
import { addDays, daysBetween, formatMinutes, formatTimeFrom, fromDateKey, msUntilTomorrow, recentDays, toDateKey } from "@/utils/date";

describe("date keys", () => {
  it("uses the local day, not the UTC one", () => {
    const lateEvening = new Date(2025, 4, 18, 23, 30);
    expect(lateEvening.toISOString()).toContain("2025-05-19");
    expect(toDateKey(lateEvening)).toBe("2025-05-18");
  });

  it("round-trips through local midnight", () => {
    expect(fromDateKey("2025-05-18").getHours()).toBe(0);
    expect(toDateKey(fromDateKey("2025-12-31"))).toBe("2025-12-31");
  });

  it("steps over month, year and leap-day boundaries", () => {
    expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(recentDays(3, "2025-03-01")).toEqual(["2025-02-27", "2025-02-28", "2025-03-01"]);
  });

  it("counts one day across both clock changes", () => {
    expect(daysBetween("2025-03-09", "2025-03-10")).toBe(1);
    expect(daysBetween("2025-11-02", "2025-11-03")).toBe(1);
  });

  it("knows how long is left today, even on a 25-hour day", () => {
    expect(msUntilTomorrow(new Date(2025, 4, 18, 23, 59).getTime())).toBe(60_000);
    expect(msUntilTomorrow(new Date(2025, 10, 2).getTime())).toBe(25 * 3_600_000);
  });
});

it("says which day a time is on when it isn't today", () => {
  const now = new Date(2025, 4, 20, 15).getTime();
  const at = (day: number, hour: number) => formatTimeFrom(new Date(2025, 4, day, hour).getTime(), now);
  expect([at(20, 16), at(21, 1), at(22, 9)]).toEqual(["4:00 PM", "1:00 AM tomorrow", "9:00 AM on May 22"]);
});

it("formats minutes", () => {
  expect([0, 45, 60, 95, 59.6].map(formatMinutes)).toEqual(["0m", "45m", "1h", "1h 35m", "1h"]);
});
