import { beforeEach, describe, expect, it, vi } from "vitest";
import { set, update } from "firebase/database";
import { addLog, completeTask, reopenTask, restoreLog, restoreTask } from "@/data/actions";
import type { Task } from "@/types";

vi.mock("@/firebase", () => ({ db: {} }));
vi.mock("firebase/database", () => ({
  ref: (_db: unknown, path: string) => path,
  push: () => ({ key: "new-id" }),
  set: vi.fn(async () => {}),
  update: vi.fn(async () => {}),
}));

const task: Task = {
  id: "t1", title: "Essay", estimateMin: 60, estimateSource: "user", bucket: "today", createdAt: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Date, "now").mockReturnValue(5000);
});

describe("actions", () => {
  it("writes entries and cheats to their own collections", () => {
    void addLog("me", "ran");
    expect(set).toHaveBeenLastCalledWith("users/me/entries/new-id", { key: "new-id", text: "ran", timestamp: 5000 });
    void addLog("me", "slipped", 2);
    expect(set).toHaveBeenLastCalledWith("users/me/cheats/new-id", expect.objectContaining({ tier: 2 }));
  });

  it("finishes and logs a task in one write, under a key that cannot repeat", () => {
    void completeTask("me", task);
    expect(update).toHaveBeenCalledExactlyOnceWith("users/me", {
      "tasks/t1/completedAt": 5000,
      "entries/task-t1": { key: "task-t1", text: "Essay", timestamp: 5000, taskId: "t1" },
    });
  });

  it("takes the log entry back when a task is reopened", () => {
    void reopenTask("me", { ...task, completedAt: 5000 });
    expect(update).toHaveBeenCalledWith("users/me", expect.objectContaining({
      "tasks/t1/completedAt": null,
      "entries/task-t1": null,
    }));
  });

  it("restores without fields Firebase rejects", () => {
    void restoreTask("me", task);
    void restoreLog("me", {
      key: "a", text: "x", timestamp: 1, day: "2025-05-20", tier: 0, source: "entries", editable: true,
    });
    for (const [, value] of vi.mocked(set).mock.calls) {
      expect(Object.values(value as object)).not.toContain(undefined);
    }
    expect(set).toHaveBeenLastCalledWith("users/me/entries/a", { key: "a", text: "x", timestamp: 1 });
  });
});
