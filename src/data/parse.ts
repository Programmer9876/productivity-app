import { MAX_ESTIMATE_MIN } from "@/utils/estimate";
import type { Session, StoredUser, Task } from "@/types";

const positive = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

/**
 * Tasks in the order they were added. One without a title was deleted on
 * another device while this one was changing it, so it stays deleted.
 */
export function parseTasks(stored: StoredUser["tasks"] = {}): Task[] {
  return Object.entries(stored)
    .filter(([, task]) => task.title)
    .map(([id, task]): Task => ({
      id,
      title: task.title ?? "",
      estimateMin: positive(task.estimateMin) ? Math.min(MAX_ESTIMATE_MIN, task.estimateMin) : 30,
      estimateSource: task.estimateSource === "user" ? "user" : "suggested",
      bucket: task.bucket === "later" ? "later" : "today",
      createdAt: task.createdAt ?? 0,
      ...(task.tag ? { tag: task.tag } : {}),
      ...(positive(task.completedAt) ? { completedAt: task.completedAt } : {}),
      ...(positive(task.actualMin) ? { actualMin: task.actualMin } : {}),
    }))
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function parseSessions(stored: StoredUser["sessions"] = {}): Session[] {
  return Object.entries(stored).flatMap(([id, { taskId, startedAt, seconds }]) =>
    positive(startedAt) && positive(seconds)
      ? [{ id, startedAt, seconds, ...(taskId ? { taskId } : {}) }]
      : [],
  );
}
