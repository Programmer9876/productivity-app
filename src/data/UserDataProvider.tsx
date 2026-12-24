import { useEffect, useMemo, useState, type ReactNode } from "react";
import { onValue, ref } from "firebase/database";
import { db } from "@/firebase";
import Message from "@/components/Message";
import { UserDataContext, type UserData } from "@/data/context";
import { useOldVersionGuard } from "@/data/useOldVersionGuard";
import { parseSessions, parseTasks } from "@/data/parse";
import { useToday } from "@/hooks/useToday";
import { calibrate, trackedSeconds } from "@/utils/estimate";
import { collectLogs } from "@/utils/logs";
import { normalizeSettings } from "@/utils/settings";
import type { StoredUser } from "@/types";

const SLOW_MS = 8000;

/** Keeps one live subscription to everything the signed-in user has stored. */
export default function UserDataProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const today = useToday();
  const [raw, setRaw] = useState<StoredUser>();
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);
  useOldVersionGuard(uid);

  useEffect(() => {
    const timeout = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timeout);
  }, []);

  useEffect(
    () =>
      onValue(
        ref(db, `users/${uid}`),
        (snapshot) => {
          setRaw((snapshot.val() as StoredUser | null) ?? {});
          setFailed(false);
        },
        (error) => {
          console.error("Could not load user data:", error);
          setFailed(true);
        },
      ),
    [uid],
  );

  const parsed = useMemo(() => {
    if (!raw) return undefined;
    const tasks = parseTasks(raw.tasks);
    const sessions = parseSessions(raw.sessions);
    const tracked = trackedSeconds(sessions);
    return {
      raw,
      tasks,
      sessions,
      tracked,
      logs: collectLogs(raw),
      settings: normalizeSettings(raw.settings),
      calibration: calibrate(tasks, tracked),
      lastSignIn: raw.lastSignIn,
    };
  }, [raw]);

  const value = useMemo<UserData | undefined>(
    () => parsed && { uid, today, ...parsed },
    [uid, today, parsed],
  );

  if (failed) {
    return (
      <Message title="Couldn't load your data">
        The database refused the request. Reload the page, or sign out and back in.
      </Message>
    );
  }
  if (!value) {
    return (
      <Message title="Loading your day…">
        {slow && "The server isn't answering. This page will load by itself once the connection is back."}
      </Message>
    );
  }
  return <UserDataContext.Provider value={value}>{children}</UserDataContext.Provider>;
}
