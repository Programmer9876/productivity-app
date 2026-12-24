import { createContext, useContext } from "react";
import { useNow } from "@/hooks/useNow";
import { remainingMs, type Timer } from "@/utils/timer";

export interface TimerControls {
  timer: Timer;
  /**
   * Starts a focus round on a task, saving the one in progress. A round that has
   * no task yet is given this one instead, so the time so far counts towards it.
   */
  focusOn: (taskId: string) => void;
  /** Starts, pauses or resumes the current phase. */
  toggle: () => void;
  /** Ends the phase early, keeping the focus time so far. */
  stop: () => void;
  addMinutes: (minutes: number) => void;
  /** Stops working on a task, for when it is finished or deleted. */
  release: (taskId: string) => void;
}

export const TimerContext = createContext<TimerControls | null>(null);

export function useTimer(): TimerControls {
  const value = useContext(TimerContext);
  if (!value) throw new Error("useTimer needs a TimerProvider above it");
  return value;
}

/** Milliseconds left on the timer, kept up to date while it runs. */
export function useTimeLeft(): number {
  const { timer } = useTimer();
  return remainingMs(timer, useNow(timer.status === "running" ? 250 : null));
}
