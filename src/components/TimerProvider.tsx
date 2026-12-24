import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { newId, saveSession } from "@/data/actions";
import { useUserData } from "@/data/context";
import { TimerContext, type TimerControls } from "@/hooks/timer";
import { useToast } from "@/hooks/toast";
import { playChime, unlockChime } from "@/utils/chime";
import * as timers from "@/utils/timer";
import type { Timer } from "@/utils/timer";

function load(key: string): Timer | undefined {
  try {
    return timers.parseTimer(localStorage.getItem(key));
  } catch {
    return undefined; // Storage can be blocked, e.g. in private windows.
  }
}

function store(key: string, timer: Timer): void {
  try {
    localStorage.setItem(key, JSON.stringify(timer));
  } catch {
    // The timer still works; it just won't survive a reload.
  }
}

/** Runs the focus timer, saves finished focus time, and keeps tabs in step. */
export default function TimerProvider({ children }: { children: ReactNode }) {
  const { uid, settings } = useUserData();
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

  // Finish a phase when its time is up, including one that ran out while the
  // page was closed or the laptop asleep.
  useEffect(() => {
    if (timer.status !== "running") return;

    const finishIfDue = () => {
      const current = latest.current;
      if (current.status !== "running" || !timers.isFinished(current, Date.now())) return;
      record(current.endsAt);
      const next = timers.next(current, settings);
      change(next);
      if (settings.sound) playChime();
      notify(
        current.phase === "focus"
          ? `Focus round done. Take ${Math.round(next.durationMs / 60_000)} minutes.`
          : "Break's over. Ready for the next round?",
      );
    };

    finishIfDue();
    const interval = setInterval(finishIfDue, 500);
    return () => clearInterval(interval);
  }, [timer, settings, change, record, notify]);

  // An idle timer follows the lengths chosen in settings.
  useEffect(() => {
    const current = latest.current;
    if (current.status !== "idle") return;
    if (current.durationMs === timers.phaseLength(current.phase, settings)) return;
    change(timers.idle(settings, current));
  }, [settings, change]);

  useEffect(() => {
    const syncFromOtherTab = (event: StorageEvent) => {
      if (event.key !== storageKey) return;
      const next = timers.parseTimer(event.newValue);
      if (!next) return;
      latest.current = next;
      setTimer(next);
    };
    window.addEventListener("storage", syncFromOtherTab);
    return () => window.removeEventListener("storage", syncFromOtherTab);
  }, [storageKey]);

  const controls = useMemo<TimerControls>(() => {
    const end = (taskId?: string) => {
      record(Date.now());
      const { phase, rounds } = latest.current;
      change(timers.idle(settings, { rounds: phase === "longBreak" ? 0 : rounds, taskId }));
    };

    return {
      timer,
      focusOn: (taskId) => {
        unlockChime();
        end(taskId);
        change(timers.start(latest.current, Date.now(), newId(uid)));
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
      release: (taskId) => {
        const current = latest.current;
        if (current.taskId !== taskId) return;
        if (current.phase === "focus") end();
        else change({ ...current, taskId: undefined });
      },
    };
  }, [timer, settings, uid, change, record]);

  return <TimerContext.Provider value={controls}>{children}</TimerContext.Provider>;
}
