import { useState, type FormEvent } from "react";
import { CalendarClock, Check, Pause, Pencil, Play, Sun, Trash2 } from "lucide-react";
import {
  completeTask,
  deleteTask,
  moveTasks,
  reopenTask,
  restoreTask,
  updateTask,
} from "@/data/actions";
import { useUserData } from "@/data/context";
import { useTimer } from "@/hooks/timer";
import { useToast } from "@/hooks/toast";
import { formatMinutes } from "@/utils/date";
import { actualMinutes, MAX_ESTIMATE_MIN } from "@/utils/estimate";
import type { Task } from "@/types";

const SAVE_FAILED = "Couldn't save that change. Try again.";

function EditTask({ task, onClose }: { task: Task; onClose: () => void }) {
  const { uid } = useUserData();
  const { attempt } = useToast();
  const [title, setTitle] = useState(task.title);
  const [estimate, setEstimate] = useState(String(task.estimateMin));

  const minutes = Math.min(MAX_ESTIMATE_MIN, Math.round(Number(estimate)));
  const valid = title.trim() !== "" && minutes >= 1;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    const changed = minutes !== task.estimateMin;
    attempt(
      updateTask(uid, task.id, {
        title: title.trim(),
        ...(changed ? { estimateMin: minutes, estimateSource: "user" as const } : {}),
      }),
      SAVE_FAILED,
    );
    onClose();
  };

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      className="flex flex-wrap gap-2 py-2"
    >
      <input
        autoFocus
        aria-label="Task title"
        className="min-w-0 flex-1 basis-48"
        maxLength={200}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <input
        type="number"
        min={1}
        max={MAX_ESTIMATE_MIN}
        aria-label="Estimate in minutes"
        className="w-24"
        value={estimate}
        onChange={(event) => setEstimate(event.target.value)}
      />
      <button type="submit" disabled={!valid} className="btn-primary">
        Save
      </button>
      <button type="button" onClick={onClose} className="btn">
        Cancel
      </button>
    </form>
  );
}

/** Asks how long a finished task took; that is what later estimates learn from. */
function ActualTime({ task }: { task: Task }) {
  const { uid, tracked } = useUserData();
  const { attempt } = useToast();
  const actual = actualMinutes(task, tracked);
  const saved = actual === undefined ? "" : String(Math.round(actual));
  const [value, setValue] = useState(saved);

  const save = () => {
    if (value === saved) return;
    const minutes = Math.min(MAX_ESTIMATE_MIN, Math.round(Number(value)));
    attempt(updateTask(uid, task.id, { actualMin: minutes >= 1 ? minutes : null }), SAVE_FAILED);
  };

  return (
    <label className="flex items-center gap-1.5 text-sm text-muted">
      took
      <input
        type="number"
        min={1}
        max={MAX_ESTIMATE_MIN}
        placeholder="?"
        aria-label={`Minutes "${task.title}" took`}
        className="w-20 px-2 py-1"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      />
      min
    </label>
  );
}

export default function TaskRow({ task }: { task: Task }) {
  const { uid, tracked } = useUserData();
  const { timer, focusOn, toggle, release } = useTimer();
  const { notify, attempt } = useToast();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li>
        <EditTask task={task} onClose={() => setEditing(false)} />
      </li>
    );
  }

  const done = task.completedAt !== undefined;
  const spent = tracked.get(task.id) ?? 0;
  const active = timer.taskId === task.id && timer.phase === "focus" && timer.status !== "idle";

  const focusLabel = !active ? "Focus on" : timer.status === "running" ? "Pause" : "Resume";

  const handleToggleDone = () => {
    if (done) return attempt(reopenTask(uid, task), SAVE_FAILED);
    release(task.id);
    attempt(completeTask(uid, task), SAVE_FAILED);
  };

  const handleDelete = () => {
    release(task.id);
    attempt(deleteTask(uid, task.id), "Couldn't delete that task. Try again.");
    notify("Task deleted.", () => restoreTask(uid, task));
  };

  return (
    <li
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 py-2 ${active ? "-mx-2 rounded-md bg-accent-soft px-2" : ""}`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Done: ${task.title}`}
        onClick={handleToggleDone}
        className="group inline-flex size-10 shrink-0 items-center justify-center"
      >
        <span
          className={`inline-flex size-6 items-center justify-center rounded-full border-2 ${
            done
              ? "border-accent bg-accent text-on-accent"
              : "border-muted text-transparent group-hover:border-accent group-hover:text-accent"
          }`}
        >
          <Check size={14} strokeWidth={3} aria-hidden />
        </span>
      </button>

      <div className="min-w-0 flex-1 basis-40">
        <p className={`break-words ${done ? "text-muted line-through" : ""}`}>{task.title}</p>
        <p className="text-sm text-muted">
          {spent >= 60 && !done && `${formatMinutes(spent / 60)} of `}
          {formatMinutes(task.estimateMin)}
          {done && " estimated"}
          {task.tag && ` · #${task.tag}`}
        </p>
      </div>

      <div className="ml-auto flex items-center">
        {done ? (
          <ActualTime key={tracked.get(task.id)} task={task} />
        ) : (
          <>
            <button
              type="button"
              onClick={() => (active ? toggle() : focusOn(task.id))}
              className="btn-icon text-accent"
              aria-label={`${focusLabel} ${task.title}`}
              title={focusLabel}
            >
              {focusLabel === "Pause" ? (
                <Pause size={18} aria-hidden />
              ) : (
                <Play size={18} aria-hidden />
              )}
            </button>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="btn-icon"
              aria-label={`Edit ${task.title}`}
              title="Edit"
            >
              <Pencil size={16} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() =>
                attempt(
                  moveTasks(uid, [task], task.bucket === "today" ? "later" : "today"),
                  SAVE_FAILED,
                )
              }
              className="btn-icon"
              aria-label={`Move ${task.title} to ${task.bucket === "today" ? "later" : "today"}`}
              title={task.bucket === "today" ? "Do it later" : "Do it today"}
            >
              {task.bucket === "today" ? (
                <CalendarClock size={16} aria-hidden />
              ) : (
                <Sun size={16} aria-hidden />
              )}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={handleDelete}
          className="btn-icon"
          aria-label={`Delete ${task.title}`}
          title="Delete"
        >
          <Trash2 size={16} aria-hidden />
        </button>
      </div>
    </li>
  );
}
