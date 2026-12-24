import { describe, expect, it } from "vitest";
import { cleanPoints, collectLogs, countCheats, countClean, logsOn } from "@/utils/logs";
import type { Tier } from "@/types";

const at = (month: number, day: number, hour = 12) => new Date(2025, month - 1, day, hour).getTime();

describe("collectLogs", () => {
  it("files old history under the day it was written, not the day it was archived", () => {
    const logs = collectLogs({
      history: { "2025-05-20": { a: { text: "written on the 18th", timestamp: at(5, 18) } } },
    });
    expect(logs[0].day).toBe("2025-05-18");
  });

  it("falls back to the archive day when a record has no time", () => {
    const [log] = collectLogs({ history: { "2025-05-20": { a: { text: "undated" } } } });
    expect(log.day).toBe("2025-05-20");
  });

  it("merges entries, cheats and history, newest first", () => {
    const logs = collectLogs({
      entries: { a: { text: "entry", timestamp: at(5, 20, 9) } },
      cheats: { b: { text: "cheat", timestamp: at(5, 20, 11), tier: 2 } },
      history: { "2025-05-19": { c: { text: "old", timestamp: at(5, 19) } } },
    });
    expect(logs.map((log) => log.text)).toEqual(["cheat", "entry", "old"]);
    expect(logs.map((log) => log.editable)).toEqual([true, true, false]);
  });

  it("shows a log once if it is in both entries and history", () => {
    const record = { text: "same", timestamp: at(5, 20) };
    const logs = collectLogs({ entries: { a: record }, history: { "2025-05-20": { a: record } } });
    expect(logs).toHaveLength(1);
    expect(logs[0].editable).toBe(true);
  });

  it("treats a cheat without a valid tier as tier 1", () => {
    const logs = collectLogs({ cheats: { a: { timestamp: 1 }, b: { timestamp: 2, tier: 9 } } });
    expect(logs.map((log) => log.tier)).toEqual([1, 1]);
  });

  it("splits days at local midnight", () => {
    const logs = collectLogs({
      entries: { a: { timestamp: at(5, 20, 23) }, b: { timestamp: at(5, 21, 0) } },
    });
    expect(logsOn(logs, "2025-05-20")).toHaveLength(1);
    expect(logsOn(logs, "2025-05-21")).toHaveLength(1);
  });
});

describe("scoring", () => {
  const logs = (...tiers: Tier[]) => tiers.map((tier, timestamp) => ({ tier, timestamp }));

  it("adds entries, takes off cheats and never goes below zero", () => {
    expect(cleanPoints(logs(0, 0, 0, 1))).toBe(2);
    expect(cleanPoints(logs(0, 0, 0, 0, 2))).toBe(1);
    expect(cleanPoints(logs(0, 2))).toBe(0);
  });

  it("wipes only what came before a tier 3 cheat, whatever order logs arrive in", () => {
    const day = logs(0, 0, 0, 3, 0);
    expect(cleanPoints(day)).toBe(1);
    expect(cleanPoints([...day].reverse())).toBe(1);
  });

  it("counts entries and cheats separately", () => {
    const all = collectLogs({
      entries: { a: { timestamp: 1 }, b: { timestamp: 2 } },
      cheats: { c: { timestamp: 3, tier: 3 } },
    });
    expect(countClean(all)).toBe(2);
    expect(countCheats(all)).toEqual({ 1: 0, 2: 0, 3: 1 });
  });
});
