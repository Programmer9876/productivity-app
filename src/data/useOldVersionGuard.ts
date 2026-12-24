import { useEffect } from "react";
import { markActive } from "@/data/actions";
import { useNow } from "@/hooks/useNow";

/**
 * Keeps old copies of the app from archiving logs.
 *
 * Earlier versions moved every log into `history` on the first check-in of a
 * UTC day, unless `lastActiveDate` was already that day. A tab left open since
 * before the update can still run that code, and two of them can erase the
 * archive, so this version always marks the day first.
 */
export function useOldVersionGuard(uid: string): void {
  const utcDay = new Date(useNow(60_000)).toISOString().slice(0, 10);

  useEffect(() => {
    markActive(uid, utcDay).catch((error) => console.error("Could not mark the day:", error));
  }, [uid, utcDay]);
}
