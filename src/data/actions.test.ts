import { beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/data/actions";
import { parseTasks } from "@/data/parse";
import { database } from "@/test/fakeDatabase";
import { DEFAULT_SETTINGS } from "@/utils/settings";
import { collectLogs } from "@/utils/logs";
import type { StoredUser } from "@/types";

vi.mock("@/firebase", () => ({ db: {} }));
vi.mock("firebase/database", () => import("@/test/fakeDatabase"));

const NOW = 5000;
const essay = { title: "Essay", estimateMin: 60, estimateSource: "user", bucket: "later", createdAt: 1 };
const lab = { title: "Lab", estimateMin: 30, estimateSource: "suggested", bucket: "today", createdAt: 2, tag: "chem" };
const start = {
  entries: { e1: { key: "e1", text: "ran", timestamp: 1 }, e2: { key: "e2", text: "read", timestamp: 2 } },
  cheats: { c1: { key: "c1", text: "slipped", timestamp: 3, tier: 2 } },
  tasks: { t1: essay, t2: lab },
  sessions: { s1: { startedAt: 1, seconds: 60 } },
  settings: DEFAULT_SETTINGS,
  lastSignIn: "2025-05-19",
};

const stored = () => database.read("users/me") as StoredUser;
const task = (id: string) => parseTasks(stored().tasks).find((item) => item.id === id)!;
const log = (key: string) => collectLogs(stored()).find((item) => item.key === key)!;

beforeEach(() => {
  database.reset({ users: { me: start, other: start } });
  vi.spyOn(Date, "now").mockReturnValue(NOW);
});

/** Each write changes what it names and leaves everything else as it was. */
describe("writes", () => {
  it.each<[name: string, run: () => Promise<void>, expected: object]>([
    [
      "addLog",
      () => actions.addLog("me", "swam"),
      { entries: { ...start.entries, "id-1": { key: "id-1", text: "swam", timestamp: NOW } } },
    ],
    [
      "addLog with a tier",
      () => actions.addLog("me", "skipped", 3),
      { cheats: { ...start.cheats, "id-1": { key: "id-1", text: "skipped", timestamp: NOW, tier: 3 } } },
    ],
    ["deleteLog", () => actions.deleteLog("me", log("e1")), { entries: { e2: start.entries.e2 } }],
    [
      "addTask without a tag",
      () =>
        actions.addTask("me", {
          title: "Walk", estimateMin: 20, estimateSource: "suggested", bucket: "today", tag: undefined,
        }),
      {
        tasks: {
          ...start.tasks,
          "id-1": { title: "Walk", estimateMin: 20, estimateSource: "suggested", bucket: "today", createdAt: NOW },
        },
      },
    ],
    [
      "updateTask",
      () => actions.updateTask("me", "t2", { title: "Lab 2", tag: null, actualMin: 40 }),
      {
        tasks: {
          t1: essay,
          t2: { title: "Lab 2", estimateMin: 30, estimateSource: "suggested", bucket: "today", createdAt: 2, actualMin: 40 },
        },
      },
    ],
    [
      "moveTasks",
      () => actions.moveTasks("me", [task("t1"), task("t2")], "later"),
      { tasks: { t1: essay, t2: { ...lab, bucket: "later" } } },
    ],
    [
      "completeTask, which logs the task",
      () => actions.completeTask("me", task("t1")),
      {
        tasks: { t1: { ...essay, completedAt: NOW }, t2: lab },
        entries: { ...start.entries, "task-t1": { key: "task-t1", text: "Essay", timestamp: NOW, taskId: "t1" } },
      },
    ],
    ["deleteTask", () => actions.deleteTask("me", "t1"), { tasks: { t2: lab } }],
    [
      "saveSession",
      () => actions.saveSession("me", { id: "s2", taskId: "t1", startedAt: 9, seconds: 90 }),
      { sessions: { ...start.sessions, s2: { taskId: "t1", startedAt: 9, seconds: 90 } } },
    ],
    [
      "saveSettings",
      () => actions.saveSettings("me", { ...DEFAULT_SETTINGS, dailyGoal: 9 }),
      { settings: { ...DEFAULT_SETTINGS, dailyGoal: 9 } },
    ],
    ["startDay", () => actions.startDay("me", "2025-05-20"), { lastSignIn: "2025-05-20" }],
    ["markActive", () => actions.markActive("me", "2025-05-20"), { lastActiveDate: "2025-05-20" }],
  ])("%s", async (_name, run, expected) => {
    await run();
    expect(stored()).toEqual({ ...start, ...expected });
    expect(database.read("users/other")).toEqual(start);
  });
});

describe("taking things back", () => {
  it("restores deleted tasks and logs exactly", async () => {
    const [t2, e1, c1] = [task("t2"), log("e1"), log("c1")];
    await actions.deleteTask("me", "t2");
    await actions.deleteLog("me", e1);
    await actions.deleteLog("me", c1);
    await actions.restoreTask("me", t2);
    await actions.restoreLog("me", e1);
    await actions.restoreLog("me", c1);
    expect(stored()).toEqual(start);
  });

  it("reopens a task for today, without its time or its log entry", async () => {
    await actions.completeTask("me", task("t1"));
    await actions.updateTask("me", "t1", { actualMin: 90 });
    await actions.reopenTask("me", task("t1"));
    expect(stored()).toEqual({ ...start, tasks: { t1: { ...essay, bucket: "today" }, t2: lab } });
  });

  it("logs a task once, however often it is finished", async () => {
    await actions.completeTask("me", task("t1"));
    await actions.completeTask("me", task("t1"));
    expect(Object.keys(stored().entries!)).toEqual(["e1", "e2", "task-t1"]);
  });
});
