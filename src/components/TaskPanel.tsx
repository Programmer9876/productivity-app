import PlanSummary from "@/components/PlanSummary";
import TaskForm from "@/components/TaskForm";
import TaskRow from "@/components/TaskRow";
import { useUserData } from "@/data/context";
import { toDateKey } from "@/utils/date";
import { actualMinutes } from "@/utils/estimate";
import type { Task } from "@/types";

function TaskGroup({ title, tasks }: { title: string; tasks: Task[] }) {
  if (tasks.length === 0) return null;
  return (
    <details className="mt-4 border-t border-line pt-3">
      <summary className="cursor-pointer py-1 text-sm font-medium text-muted">
        {title} ({tasks.length})
      </summary>
      <TaskList tasks={tasks} />
    </details>
  );
}

function TaskList({ tasks }: { tasks: Task[] }) {
  return (
    <ul className="divide-y divide-line">
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} />
      ))}
    </ul>
  );
}

export default function TaskPanel() {
  const { tasks, today, tracked } = useUserData();
  const open = tasks.filter((task) => task.completedAt === undefined);
  const forToday = open.filter((task) => task.bucket === "today");
  const later = open.filter((task) => task.bucket === "later");
  const done = tasks.filter((task) => task.completedAt && toDateKey(task.completedAt) === today);
  const missingTime = done.some((task) => actualMinutes(task, tracked) === undefined);

  return (
    <section className="card" aria-labelledby="tasks-heading" tabIndex={-1}>
      <h2 id="tasks-heading" className="mb-3 text-lg font-semibold">
        Today's tasks
      </h2>
      <TaskForm />
      <PlanSummary tasks={forToday} />
      {forToday.length > 0 ? (
        <div className="mt-2">
          <TaskList tasks={forToday} />
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">
          {done.length > 0
            ? "Everything for today is done."
            : "Nothing planned yet. Add a task and it gets a time estimate."}
        </p>
      )}
      {done.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <h3 className="py-1 text-sm font-medium text-muted">Done today ({done.length})</h3>
          {missingTime && (
            <p className="text-sm text-muted">
              Fill in how long these took and new estimates get better.
            </p>
          )}
          <TaskList tasks={done} />
        </div>
      )}
      <TaskGroup title="Later" tasks={later} />
    </section>
  );
}
