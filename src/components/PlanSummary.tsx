import { moveTasks } from "@/data/actions";
import { useUserData } from "@/data/context";
import { useNow } from "@/hooks/useNow";
import { useTimer } from "@/hooks/timer";
import { useToast } from "@/hooks/toast";
import { formatMinutes, formatTime } from "@/utils/date";
import { dayEndsAt, planDay } from "@/utils/plan";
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

  const plan = planDay(tasks, spent, calibration, settings, now);
  const percent = calibration ? Math.round((calibration.factor - 1) * 100) : 0;
  const cutoff = formatTime(dayEndsAt(settings.dayEnd, now));

  const handleDefer = () => {
    const moved = plan.defer;
    attempt(moveTasks(uid, moved, "later"), "Couldn't move those tasks. Try again.");
    notify(moved.length === 1 ? "Moved 1 task to Later." : `Moved ${moved.length} tasks to Later.`, () =>
      moveTasks(uid, moved, "today"),
    );
  };

  return (
    <div className="mt-4 rounded-lg bg-canvas p-3">
      <p>
        <strong>{formatMinutes(plan.workMin)}</strong> of work left. Start now and you finish around{" "}
        <strong>{formatTime(plan.finishAt)}</strong>
        {plan.totalMin > plan.workMin &&
          `, with ${formatMinutes(plan.totalMin - plan.workMin)} of breaks`}
        .
      </p>
      {Math.abs(percent) >= 10 && (
        <p className="mt-1 text-sm text-muted">
          Your own estimates usually run {Math.abs(percent)}% {percent > 0 ? "short" : "long"}, so
          this is adjusted for that.
        </p>
      )}
      {plan.overMin > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-cheat-ink">
          <p>
            That's {formatMinutes(Math.max(1, plan.overMin))} past your {cutoff} cutoff.
          </p>
          <button type="button" onClick={handleDefer} className="btn text-ink">
            Move {plan.defer.length === 1 ? "1 task" : `${plan.defer.length} tasks`} to Later
          </button>
        </div>
      )}
    </div>
  );
}
