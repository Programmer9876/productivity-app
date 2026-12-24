import { expect, it } from "vitest";
import { parseSessions, parseTasks } from "@/data/parse";

it("reads tasks in the order they were added, repairing bad fields", () => {
  const tasks = parseTasks({
    b: { title: "Second", createdAt: 2, completedAt: 5, actualMin: 30, tag: "x", bucket: "later", estimateMin: 45, estimateSource: "user" },
    a: { title: "First", createdAt: 1, estimateMin: -5, actualMin: Number.NaN },
  });
  expect(tasks).toEqual([
    { id: "a", title: "First", createdAt: 1, estimateMin: 30, estimateSource: "suggested", bucket: "today" },
    { id: "b", title: "Second", createdAt: 2, completedAt: 5, actualMin: 30, tag: "x", bucket: "later", estimateMin: 45, estimateSource: "user" },
  ]);
});

it("leaves out what remains of a task deleted on another device", () => {
  expect(parseTasks({ a: { completedAt: 5 }, b: { bucket: "later" } })).toEqual([]);
});

it("reads sessions and skips unusable ones", () => {
  expect(parseSessions({ a: { taskId: "t", startedAt: 1, seconds: 60 }, b: { startedAt: 1 }, c: { startedAt: 2, seconds: 0 } })).toEqual([
    { id: "a", taskId: "t", startedAt: 1, seconds: 60 },
  ]);
  expect(parseSessions()).toEqual([]);
});
