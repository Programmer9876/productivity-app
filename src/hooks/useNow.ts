import { useEffect, useReducer } from "react";

/** The current time. Re-renders every `intervalMs`, or not at all when null. */
export function useNow(intervalMs: number | null): number {
  const [, tick] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (intervalMs === null) return;
    const interval = setInterval(tick, intervalMs);
    return () => clearInterval(interval);
  }, [intervalMs]);

  return Date.now();
}
