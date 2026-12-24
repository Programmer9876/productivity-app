import { useEffect } from "react";
import { Pause, Play, Plus, SkipForward, Square } from "lucide-react";
import { useUserData } from "@/data/context";
import { useNow } from "@/hooks/useNow";
import { useTimer } from "@/hooks/timer";
import { formatClock, remainingMs, type Phase } from "@/utils/timer";

const PHASE_LABELS: Record<Phase, string> = {
  focus: "Focus",
  shortBreak: "Short break",
  longBreak: "Long break",
};

const APP_TITLE = "Commitlite";

export default function FocusTimer() {
  const { tasks, settings } = useUserData();
  const { timer, toggle, stop, addMinutes } = useTimer();
  const running = timer.status === "running";
  const now = useNow(running ? 250 : null);

  const left = remainingMs(timer, now);
  const clock = formatClock(left);
  const isBreak = timer.phase !== "focus";
  const round = Math.min(settings.longBreakEvery, timer.rounds + (isBreak ? 0 : 1));
  const task = tasks.find(({ id }) => id === timer.taskId);
  const label = isBreak ? PHASE_LABELS[timer.phase] : (task?.title ?? PHASE_LABELS.focus);

  useEffect(() => {
    document.title = running ? `${clock} · ${label}` : APP_TITLE;
    return () => {
      document.title = APP_TITLE;
    };
  }, [running, clock, label]);

  const toggleLabel = running ? "Pause" : timer.status === "paused" ? "Resume" : "Start";

  return (
    <section className="card" aria-labelledby="timer-heading">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="timer-heading" className="font-semibold">
          {PHASE_LABELS[timer.phase]}
        </h2>
        <p className="text-sm text-muted">
          Round {round} of {settings.longBreakEvery}
        </p>
      </div>

      <p className="mt-3 text-center font-mono text-6xl font-semibold tabular-nums" role="timer">
        {clock}
      </p>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${100 - (left / timer.durationMs) * 100}%` }}
        />
      </div>
      {!isBreak && (
        <p className="mt-3 min-h-5 break-words text-center text-sm text-muted">
          {task ? task.title : "Press play on a task to track time on it."}
        </p>
      )}

      <div className="mt-4 flex gap-2">
        <button type="button" onClick={toggle} className="btn-primary flex-1">
          {running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
          {toggleLabel}
        </button>
        {timer.status !== "idle" && (
          <button type="button" onClick={() => addMinutes(5)} className="btn">
            <Plus size={16} aria-hidden />5 min
          </button>
        )}
        {isBreak ? (
          <button type="button" onClick={stop} className="btn">
            <SkipForward size={16} aria-hidden />
            Skip
          </button>
        ) : (
          timer.status !== "idle" && (
            <button type="button" onClick={stop} className="btn">
              <Square size={14} aria-hidden />
              Stop
            </button>
          )
        )}
      </div>
    </section>
  );
}
