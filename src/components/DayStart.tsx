import { startDay } from "@/data/actions";
import { useUserData } from "@/data/context";
import { useToast } from "@/hooks/toast";
import { addDays, formatDay, toDateKey } from "@/utils/date";
import { countClean, logsOn } from "@/utils/logs";
import { plural } from "@/utils/text";

/** The once-a-day check-in: how yesterday went and what carried over. */
export default function DayStart() {
  const { uid, logs, tasks, today, lastSignIn } = useUserData();
  const { attempt } = useToast();
  if (lastSignIn === today) return null;

  const isNew = !logs.some((log) => log.day < today);
  const yesterdays = logsOn(logs, addDays(today, -1));
  const entries = countClean(yesterdays);
  const cheats = yesterdays.length - entries;
  const logged = [
    entries > 0 && plural(entries, "entry", "entries"),
    cheats > 0 && plural(cheats, "cheat"),
  ].filter(Boolean);
  const carriedOver = tasks.filter(
    (task) => !task.completedAt && task.bucket === "today" && toDateKey(task.createdAt) < today,
  ).length;

  const summary = [
    isNew
      ? "Add what you plan to do today and each task gets a time estimate."
      : logged.length > 0
        ? `You logged ${logged.join(" and ")} yesterday.`
        : "Nothing was logged yesterday. Today's a new day.",
    carriedOver > 0 && `${plural(carriedOver, "unfinished task")} carried over.`,
  ].filter(Boolean);

  return (
    <section className="card flex flex-wrap items-center justify-between gap-4" aria-labelledby="day-heading">
      <div>
        <h2 id="day-heading" className="text-lg font-semibold">
          {isNew ? "Welcome to Commitlite" : `It's ${formatDay(today)}`}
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
