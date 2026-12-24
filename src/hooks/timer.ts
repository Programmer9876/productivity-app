import { createContext, useContext } from "react";
import type { Timer } from "@/utils/timer";

export interface TimerControls {
  timer: Timer;
  /** Starts a focus round, saving the one in progress if there is one. */
  focusOn: (taskId?: string) => void;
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
