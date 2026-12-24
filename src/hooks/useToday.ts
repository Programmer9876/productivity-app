import { useEffect, useState } from "react";
import { msUntilTomorrow, toDateKey } from "@/utils/date";

/** Checked at least this often: a sleeping laptop can miss midnight. */
const MAX_WAIT_MS = 60_000;

/** Today's date key, updated at midnight. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDateKey());

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timeout);
      setToday(toDateKey());
      timeout = setTimeout(refresh, Math.min(MAX_WAIT_MS, msUntilTomorrow(Date.now()) + 50));
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return today;
}
