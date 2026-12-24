import { createContext, useContext } from "react";
import type { Calibration } from "@/utils/estimate";
import type { LogEntry, Session, Settings, StoredUser, Task } from "@/types";

export interface UserData {
  uid: string;
  /** Today's date key; changes at midnight while the app is open. */
  today: string;
  logs: LogEntry[];
  tasks: Task[];
  sessions: Session[];
  settings: Settings;
  /** Focus seconds per task id. */
  tracked: Map<string, number>;
  calibration: Calibration | undefined;
  lastSignIn: string | undefined;
  /** The data as stored, for export. */
  raw: StoredUser;
}

export const UserDataContext = createContext<UserData | null>(null);

export function useUserData(): UserData {
  const value = useContext(UserDataContext);
  if (!value) throw new Error("useUserData needs a UserDataProvider above it");
  return value;
}
