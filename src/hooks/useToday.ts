import { useEffect, useState } from "react";
import { msUntilTomorrow, toDateKey } from "@/utils/date";

/** Today's date key, updated at midnight and when the tab comes back into view. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDateKey());

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timeout);
      setToday(toDateKey());
      timeout = setTimeout(refresh, msUntilTomorrow(Date.now()) + 50);
    };
    refresh();
    // Timers stop while a laptop sleeps, so midnight can pass unnoticed.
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
