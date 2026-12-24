import { startDay } from "@/data/actions";
import { useUserData } from "@/data/context";
import { useToast } from "@/hooks/toast";
import { addDays, formatDay, toDateKey } from "@/utils/date";
import { countClean, logsOn } from "@/utils/logs";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** The once-a-day check-in: how yesterday went and what carried over. */
export default function DayStart() {
  const { uid, logs, tasks, today, lastSignIn } = useUserData();
  const { attempt } = useToast();
  if (lastSignIn === today) return null;

  const yesterday = countClean(logsOn(logs, addDays(today, -1)));
  const carriedOver = tasks.filter(
    (task) => !task.completedAt && task.bucket === "today" && toDateKey(task.createdAt) < today,
  ).length;

  const summary = [
    logs.length === 0
      ? "Add what you plan to do today and each task gets a time estimate."
      : yesterday > 0
        ? `You logged ${plural(yesterday, "entry", "entries")} yesterday.`
        : "Nothing was logged yesterday. Today's a new day.",
    carriedOver > 0 && `${plural(carriedOver, "unfinished task", "unfinished tasks")} carried over.`,
  ].filter(Boolean);

  return (
    <section className="card flex flex-wrap items-center justify-between gap-4" aria-labelledby="day-heading">
      <div>
        <h2 id="day-heading" className="text-lg font-semibold">
          {logs.length === 0 ? "Welcome to Commitlite" : `It's ${formatDay(today)}`}
        </h2>
        <p className="mt-1 text-muted">{summary.join(" ")}</p>
      </div>
      <button
        type="button"
        onClick={() => attempt(startDay(uid, today), "Couldn't save your check-in. Try again.")}
        className="btn-primary"
      >
        Start the day
      </button>
    </section>
  );
}
