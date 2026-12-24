import { push, ref, set, update } from "firebase/database";
import { db } from "@/firebase";
import type {
  CheatTier,
  LogEntry,
  Session,
  Settings,
  StoredLog,
  StoredTask,
  Task,
} from "@/types";

/**
 * Every write the app makes. Each one shows up in the UI straight away through
 * the live subscription; the promise settles once the server has answered.
 */

const userRef = (uid: string, path = "") => ref(db, `users/${uid}${path && `/${path}`}`);

export function newId(uid: string): string {
  return push(userRef(uid)).key as string;
}

/** Fixed per task, so completing it twice cannot log it twice. */
const taskLogKey = (taskId: string) => `task-${taskId}`;

export function addLog(uid: string, text: string, tier?: CheatTier): Promise<void> {
  const key = newId(uid);
  const log: StoredLog = { key, text, timestamp: Date.now(), ...(tier ? { tier } : {}) };
  return set(userRef(uid, `${tier ? "cheats" : "entries"}/${key}`), log);
}

export function deleteLog(uid: string, log: LogEntry): Promise<void> {
  return set(userRef(uid, `${log.source}/${log.key}`), null);
}

export function restoreLog(uid: string, log: LogEntry): Promise<void> {
  const { key, text, timestamp, tier, taskId, source } = log;
  const stored: StoredLog = {
    key,
    text,
    timestamp,
    ...(tier ? { tier } : {}),
    ...(taskId ? { taskId } : {}),
  };
  return set(userRef(uid, `${source}/${key}`), stored);
}

export type NewTask = Pick<Task, "title" | "estimateMin" | "estimateSource" | "tag" | "bucket">;

export function addTask(uid: string, { tag, ...task }: NewTask): Promise<void> {
  const stored: StoredTask = { ...task, createdAt: Date.now(), ...(tag ? { tag } : {}) };
  return set(userRef(uid, `tasks/${newId(uid)}`), stored);
}

type TaskChanges = Partial<
  Pick<Task, "title" | "estimateMin" | "estimateSource"> & {
    tag: string | null;
    actualMin: number | null;
  }
>;

export function updateTask(uid: string, id: string, changes: TaskChanges): Promise<void> {
  return update(userRef(uid, `tasks/${id}`), changes);
}

export function moveTasks(uid: string, tasks: Task[], bucket: Task["bucket"]): Promise<void> {
  return update(
    userRef(uid, "tasks"),
    Object.fromEntries(tasks.map(({ id }) => [`${id}/bucket`, bucket])),
  );
}

/** Marks the task done and logs it, so finished tasks count towards the day. */
export function completeTask(uid: string, task: Task): Promise<void> {
  const now = Date.now();
  const key = taskLogKey(task.id);
  const log: StoredLog = { key, text: task.title, timestamp: now, taskId: task.id };
  return update(userRef(uid), {
    [`tasks/${task.id}/completedAt`]: now,
    [`entries/${key}`]: log,
  });
}

export function reopenTask(uid: string, task: Task): Promise<void> {
  return update(userRef(uid), {
    [`tasks/${task.id}/completedAt`]: null,
    [`tasks/${task.id}/actualMin`]: null,
    [`tasks/${task.id}/bucket`]: "today",
    [`entries/${taskLogKey(task.id)}`]: null,
  });
}

/** Leaves its log entry and focus sessions alone: that work still happened. */
export function deleteTask(uid: string, id: string): Promise<void> {
  return set(userRef(uid, `tasks/${id}`), null);
}

export function restoreTask(uid: string, { id, ...task }: Task): Promise<void> {
  return set(userRef(uid, `tasks/${id}`), task);
}

export function saveSession(uid: string, { id, ...session }: Session): Promise<void> {
  return set(userRef(uid, `sessions/${id}`), session);
}

export function saveSettings(uid: string, settings: Settings): Promise<void> {
  return set(userRef(uid, "settings"), settings);
}

export function markActive(uid: string, utcDay: string): Promise<void> {
  return set(userRef(uid, "lastActiveDate"), utcDay);
}

export function startDay(uid: string, today: string): Promise<void> {
  return set(userRef(uid, "lastSignIn"), today);
}
