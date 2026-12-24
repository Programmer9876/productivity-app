import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { newId, saveSession } from "@/data/actions";
import { useUserData } from "@/data/context";
import { TimerContext, type TimerControls } from "@/hooks/timer";
import { useToast } from "@/hooks/toast";
import { playChime, unlockChime } from "@/utils/chime";
import * as timers from "@/utils/timer";
import type { Task } from "@/types";
import type { Timer } from "@/utils/timer";

function load(key: string): Timer | undefined {
  try {
    return timers.parseTimer(localStorage.getItem(key), Date.now());
  } catch {
    return undefined; // Storage can be blocked, e.g. in private windows.
  }
}

function store(key: string, timer: Timer): void {
  try {
    localStorage.setItem(key, timers.serializeTimer(timer, Date.now()));
  } catch {
    // The timer still works; it just won't survive a reload.
  }
}

function endMessage(ended: Timer, following: Timer): string {
  if (ended.phase !== "focus") return "Break's over. Ready for the next round?";
  if (following.phase === "focus") return "Your focus round finished and was saved.";
  const minutes = Math.round(following.durationMs / 60_000);
  return `Focus round done. Your ${minutes}-minute break has started.`;
}

/** Runs the focus timer, saves finished focus time, and keeps tabs in step. */
export default function TimerProvider({ children }: { children: ReactNode }) {
  const { uid, settings, tasks, today } = useUserData();
  const { notify, attempt } = useToast();
  const storageKey = `commitlite:timer:${uid}`;

  const [timer, setTimer] = useState<Timer>(() => load(storageKey) ?? timers.idle(settings));
  // Handlers read the latest timer from here, so two in a row can't both act
  // on the same one.
  const latest = useRef(timer);

  const change = useCallback(
    (next: Timer) => {
      latest.current = next;
      setTimer(next);
      store(storageKey, next);
    },
    [storageKey],
  );

  const record = useCallback(
    (at: number) => {
      const session = timers.sessionSoFar(latest.current, at);
      if (session) attempt(saveSession(uid, session), "Couldn't save your focus time.");
    },
    [uid, attempt],
  );

  const announce = useCallback(
    (ended: Timer, following: Timer) => {
      if (settings.sound) playChime();
      notify(endMessage(ended, following));
    },
    [settings.sound, notify],
  );

  /** Back to an idle focus round, keeping the time spent up to `at`. */
  const end = useCallback(
    (taskId?: string, at = Date.now()) => {
      record(at);
      const { phase, rounds } = latest.current;
      change(timers.idle(settings, { rounds: phase === "longBreak" ? 0 : rounds, taskId }));
    },
    [settings, change, record],
  );

  const release = useCallback(
    (taskId: string, at?: number) => {
      const current = latest.current;
      if (current.taskId !== taskId) return;
      if (current.phase === "focus") end(undefined, at);
      else change({ ...current, taskId: undefined });
    },
    [end, change],
  );

  // The task can also be finished or deleted in another tab or on another device.
  // This runs before the next effect so that a round is not credited past that.
  const lastTasks = useRef<Task[]>(undefined);
  useEffect(() => {
    const before = lastTasks.current;
    lastTasks.current = tasks;
    const { taskId } = timer;
    const isOpen = (list: Task[]) =>
      list.some((task) => task.id === taskId && task.completedAt === undefined);
    if (!taskId || isOpen(tasks)) return;
    // Not known to be open here before either: this tab is behind the one that
    // started the round, and has no say in it.
    if (before && !isOpen(before)) return;
    release(taskId, tasks.find(({ id }) => id === taskId)?.completedAt);
  }, [tasks, timer, release]);

  // Finish a phase when its time is up, including one that ran out while the
  // page was closed or the laptop asleep.
  useEffect(() => {
    if (timer.status !== "running") return;

    const finishIfDue = () => {
      const now = Date.now();
      const current = latest.current;
      if (!timers.isFinished(current, now)) return;
      record(current.endsAt);
      const following = timers.advance(current, settings, now, newId(uid));
      change(following);
      announce(current, following);
    };

    finishIfDue();
    const interval = setInterval(finishIfDue, 500);
    return () => clearInterval(interval);
  }, [timer, settings, uid, change, record, announce]);

  // After a reload the browser blocks sound again until the page is used.
  useEffect(() => {
    if (timer.status !== "running" || !settings.sound) return;
    window.addEventListener("click", unlockChime);
    window.addEventListener("keydown", unlockChime);
    return () => {
      window.removeEventListener("click", unlockChime);
      window.removeEventListener("keydown", unlockChime);
    };
  }, [timer.status, settings.sound]);

  // An idle timer follows the lengths chosen in settings.
  useEffect(() => {
    const current = latest.current;
    if (current.status !== "idle") return;
    if (current.durationMs === timers.phaseLength(current.phase, settings)) return;
    change(timers.idle(settings, current));
  }, [settings, change]);

  // A new day starts from round one.
  const lastDay = useRef(today);
  useEffect(() => {
    if (lastDay.current === today) return;
    lastDay.current = today;
    const current = latest.current;
    if (current.status === "idle") change(timers.idle(settings, { taskId: current.taskId }));
  }, [today, settings, change]);

  useEffect(() => {
    const syncFromOtherTab = (event: StorageEvent) => {
      if (event.key !== storageKey) return;
      const now = Date.now();
      const next = timers.parseTimer(event.newValue, now);
      if (!next) return;
      const previous = latest.current;
      latest.current = next;
      setTimer(next);
      // The other tab got there first, but may not be the one allowed to make a sound.
      if (timers.isFinished(previous, now)) announce(previous, next);
    };
    window.addEventListener("storage", syncFromOtherTab);
    return () => window.removeEventListener("storage", syncFromOtherTab);
  }, [storageKey, announce]);

  const controls = useMemo<TimerControls>(
    () => ({
      timer,
      focusOn: (taskId) => {
        unlockChime();
        const now = Date.now();
        const current = latest.current;
        if (current.phase === "focus" && current.status !== "idle" && !current.taskId) {
          change(timers.resume({ ...current, taskId }, now));
          return;
        }
        end(taskId);
        change(timers.start(latest.current, now, newId(uid)));
      },
      toggle: () => {
        unlockChime();
        const now = Date.now();
        const current = latest.current;
        if (current.status === "idle") change(timers.start(current, now, newId(uid)));
        else if (current.status === "running") change(timers.pause(current, now));
        else change(timers.resume(current, now));
      },
      stop: () => end(latest.current.taskId),
      addMinutes: (minutes) => change(timers.extend(latest.current, minutes)),
      release,
    }),
    [timer, uid, change, end, release],
  );

  return <TimerContext.Provider value={controls}>{children}</TimerContext.Provider>;
}
