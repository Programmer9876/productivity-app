/** Domain types. "Stored" types mirror `users/<uid>` in the Realtime Database. */

export const CHEAT_TIERS = [1, 2, 3] as const;
export type CheatTier = (typeof CHEAT_TIERS)[number];
/** 0 is a clean entry; 1-3 are cheat severities. */
export type Tier = 0 | CheatTier;

export const CHEAT_TIER_LABELS: Record<CheatTier, string> = {
  1: "Minor slip",
  2: "Moderate violation",
  3: "Serious breach",
};

export type LogSource = "entries" | "cheats";

export interface StoredLog {
  key?: string;
  text?: string;
  timestamp?: number;
  tier?: number;
  /** Set when the entry was created by completing a task. */
  taskId?: string;
}

export interface StoredTask {
  title?: string;
  estimateMin?: number;
  /** Whether the user chose the estimate or accepted the app's suggestion. */
  estimateSource?: EstimateSource;
  tag?: string;
  bucket?: Bucket;
  createdAt?: number;
  completedAt?: number;
  /** Time taken as told by the user; overrides tracked focus time. */
  actualMin?: number;
}

export interface StoredSession {
  taskId?: string;
  startedAt?: number;
  seconds?: number;
}

export interface StoredUser {
  entries?: Record<string, StoredLog>;
  cheats?: Record<string, StoredLog>;
  /** Written by older versions, which moved each day's logs here. Read-only now. */
  history?: Record<string, Record<string, StoredLog>>;
  tasks?: Record<string, StoredTask>;
  sessions?: Record<string, StoredSession>;
  settings?: Partial<Settings>;
  lastSignIn?: string;
  /** Only read by older versions; see `useOldVersionGuard`. */
  lastActiveDate?: string;
}

export interface LogEntry {
  key: string;
  text: string;
  timestamp: number;
  /** Local calendar day, "YYYY-MM-DD". */
  day: string;
  tier: Tier;
  source: LogSource;
  taskId?: string;
  /** False for logs archived by older versions, which are shown but not edited. */
  editable: boolean;
}

export type Bucket = "today" | "later";
export type EstimateSource = "user" | "suggested";

export interface Task {
  id: string;
  title: string;
  estimateMin: number;
  estimateSource: EstimateSource;
  tag?: string;
  bucket: Bucket;
  createdAt: number;
  completedAt?: number;
  actualMin?: number;
}

export interface Session {
  id: string;
  taskId?: string;
  startedAt: number;
  seconds: number;
}

export interface Settings {
  dailyGoal: number;
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  /** Focus rounds before a long break. */
  longBreakEvery: number;
  /** "HH:MM" after which the plan warns that the day is overbooked. */
  dayEnd: string;
  sound: boolean;
}
