import { moveTasks } from "@/data/actions";
import { useUserData } from "@/data/context";
import { useNow } from "@/hooks/useNow";
import { useTimer } from "@/hooks/timer";
import { useToast } from "@/hooks/toast";
import { formatMinutes, formatTime, formatTimeFrom } from "@/utils/date";
import { dayEndsAt, planDay } from "@/utils/plan";
import { plural, shorten } from "@/utils/text";
import { sessionSoFar } from "@/utils/timer";
import type { Task } from "@/types";

const REFRESH_MS = 15_000;

/** When today's open tasks will be finished, and what to move if they won't fit. */
export default function PlanSummary({ tasks }: { tasks: Task[] }) {
  const { uid, tracked, calibration, settings } = useUserData();
  const { timer } = useTimer();
  const { notify, attempt } = useToast();
  const now = useNow(REFRESH_MS);

  if (tasks.length === 0) return null;

  // Count the round in progress, or the finish time would slip while working.
  const live = sessionSoFar(timer, now);
  const spent = new Map(tracked);
  if (live?.taskId) spent.set(live.taskId, (spent.get(live.taskId) ?? 0) + live.seconds);

  // The task being worked on goes first, so it is the last one to be moved.
  const ordered = [...tasks].sort(
    (a, b) => Number(b.id === timer.taskId) - Number(a.id === timer.taskId),
  );
  const plan = planDay(ordered, spent, calibration, settings, now);
  const adjusted = tasks.some((task) => task.estimateSource === "user");
  const percent = calibration ? Math.round((calibration.factor - 1) * 100) : 0;
  const cutoff = formatTime(dayEndsAt(settings.dayEnd, now));

  const handleDefer = () => {
    const moved = plan.defer;
    attempt(moveTasks(uid, moved, "later"), "Couldn't move those tasks. Try again.");
    notify(`Moved ${plural(moved.length, "task")} to Later.`, {
      undo: () => moveTasks(uid, moved, "today"),
    });
  };

  return (
    <div className="mt-4 rounded-lg bg-canvas p-3">
      <p>
        <strong>{formatMinutes(plan.workMin)}</strong> of work left. Start now and you finish around{" "}
        <strong>{formatTimeFrom(plan.finishAt, now)}</strong>
        {plan.totalMin > plan.workMin &&
          `, with ${formatMinutes(plan.totalMin - plan.workMin)} of breaks`}
        .
      </p>
      {adjusted && Math.abs(percent) >= 10 && (
        <p className="mt-1 text-sm text-muted">
          Your tasks usually take {Math.abs(percent)}% {percent > 0 ? "longer" : "less time"} than
          you estimate, so this is adjusted for that.
        </p>
      )}
      {plan.overMin > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-cheat-ink">
          <p>
            That's {formatMinutes(Math.max(1, plan.overMin))} past your {cutoff} cutoff. Won't fit:{" "}
            {plan.defer.map(({ title }) => shorten(title)).join(", ")}.
          </p>
          <button type="button" onClick={handleDefer} className="btn text-ink">
            Move {plural(plan.defer.length, "task")} to Later
          </button>
        </div>
      )}
    </div>
  );
}
