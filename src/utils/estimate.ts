import type { Session, Task } from "@/types";

/**
 * Time estimates learned from the user's own finished tasks.
 *
 * A new task is estimated from finished tasks with similar titles, then from
 * its tag, and only before there is any history from a table of starting guesses.
 */

export interface Suggestion {
  minutes: number;
  basis: "similar" | "tag" | "guess";
  /** How many finished tasks the suggestion is based on. */
  count: number;
}

const DEFAULT_GUESS_MIN = 30;
const MIN_SIMILARITY = 0.5;
const MAX_MATCHES = 8;

/** Starting guesses by word, used until there is history to learn from. */
const STARTING_GUESSES: [minutes: number, words: string][] = [
  [10, "email reply call text message pay book order schedule water vitamins"],
  [20, "dishes tidy laundry plan walk stretch meditate journal"],
  [30, "read meeting clean review errand vacuum shower"],
  [45, "workout exercise cook groceries shop run fix homework practice"],
  [60, "study gym write debug research draft lecture revise"],
  [90, "essay report code build project design presentation assignment implement"],
];

const STOP_WORDS = new Set(
  "a an and at by do for from in into of on or some the to up with my".split(" "),
);

/** Crude on purpose: enough to match "writing essays" with "write essay". */
function stem(word: string): string {
  const base = word.replace(/(?:ies)$/, "y").replace(/(?:ing|ed|es|s)$/, "");
  return (base.length >= 3 ? base : word).replace(/e$/, "");
}

export function titleWords(title: string): Set<string> {
  const words = title.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(
    words.filter((word) => !STOP_WORDS.has(word) && !/^\d+$/.test(word)).map(stem),
  );
}

/** Dice coefficient: 1 for the same words, 0 for none in common. */
function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  const shared = [...a].filter((word) => b.has(word)).length;
  return (2 * shared) / (a.size + b.size);
}

function weightedMedian(values: { value: number; weight: number }[]): number {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  const half = sorted.reduce((sum, item) => sum + item.weight, 0) / 2;
  let seen = 0;
  for (const { value, weight } of sorted) {
    seen += weight;
    if (seen >= half) return value;
  }
  return 0;
}

const median = (values: number[]) =>
  weightedMedian(values.map((value) => ({ value, weight: 1 })));

/** To the nearest 5 minutes, and never less than 5. */
export function roundEstimate(minutes: number): number {
  return Math.max(5, Math.round(minutes / 5) * 5);
}

/** Tracked focus seconds per task id. */
export function trackedSeconds(sessions: Session[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const { taskId, seconds } of sessions) {
    if (taskId) totals.set(taskId, (totals.get(taskId) ?? 0) + seconds);
  }
  return totals;
}

/** How long a task took: what the user said, else what the timer measured. */
export function actualMinutes(
  task: Task,
  tracked: Map<string, number>,
): number | undefined {
  if (task.actualMin !== undefined) return task.actualMin;
  const seconds = tracked.get(task.id) ?? 0;
  return seconds >= 60 ? seconds / 60 : undefined;
}

interface Finished {
  task: Task;
  minutes: number;
}

function finishedTasks(tasks: Task[], tracked: Map<string, number>): Finished[] {
  return tasks.flatMap((task) => {
    const minutes = task.completedAt ? actualMinutes(task, tracked) : undefined;
    return minutes === undefined ? [] : [{ task, minutes }];
  });
}

export function suggestEstimate(
  title: string,
  tag: string | undefined,
  tasks: Task[],
  tracked: Map<string, number>,
): Suggestion {
  const words = titleWords(title);
  const finished = finishedTasks(tasks, tracked);

  const similar = finished
    .map(({ task, minutes }) => ({
      value: minutes,
      weight: similarity(words, titleWords(task.title)),
    }))
    .filter(({ weight }) => weight >= MIN_SIMILARITY)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, MAX_MATCHES);
  if (similar.length > 0) {
    return {
      minutes: roundEstimate(weightedMedian(similar)),
      basis: "similar",
      count: similar.length,
    };
  }

  const tagged = tag ? finished.filter(({ task }) => task.tag === tag) : [];
  if (tagged.length > 0) {
    return {
      minutes: roundEstimate(median(tagged.map(({ minutes }) => minutes))),
      basis: "tag",
      count: tagged.length,
    };
  }

  return { minutes: startingGuess(words), basis: "guess", count: 0 };
}

const GUESS_BY_WORD = new Map(
  STARTING_GUESSES.flatMap(([minutes, words]) =>
    words.split(" ").map((word) => [stem(word), minutes] as const),
  ),
);

/** The longest guess wins: "email report" is mostly the report. */
function startingGuess(words: Set<string>): number {
  const guesses = [...words].flatMap((word) => GUESS_BY_WORD.get(word) ?? []);
  return guesses.length > 0 ? Math.max(...guesses) : DEFAULT_GUESS_MIN;
}

export interface Calibration {
  /** Median of actual / estimated time; 1.4 means tasks take 40% longer. */
  factor: number;
  count: number;
}

const CALIBRATION_WINDOW = 20;
const MIN_TASKS_TO_CALIBRATE = 3;

/**
 * How far off the user's own estimates run. Accepted suggestions are left out:
 * they already come from actual times, so correcting them would double-count.
 */
export function calibrate(
  tasks: Task[],
  tracked: Map<string, number>,
): Calibration | undefined {
  const ratios = finishedTasks(tasks, tracked)
    .filter(({ task }) => task.estimateSource === "user")
    .sort((a, b) => (b.task.completedAt ?? 0) - (a.task.completedAt ?? 0))
    .slice(0, CALIBRATION_WINDOW)
    .map(({ task, minutes }) => minutes / task.estimateMin);

  if (ratios.length < MIN_TASKS_TO_CALIBRATE) return undefined;
  return { factor: Math.min(3, Math.max(0.5, median(ratios))), count: ratios.length };
}

export interface ParsedTask {
  title: string;
  estimateMin?: number;
  tag?: string;
}

const TAG = /(?:^|\s)#([\p{L}\p{N}_-]+)/u;
const HOURS = String.raw`(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)`;
const MINUTES = String.raw`(\d+)\s*(?:m|mins?|minutes?)`;
/** Only at the end, so "Run 5m intervals" keeps its title. */
const DURATION = new RegExp(
  String.raw`(?:^|\s)(?:~|for\s+)?(?:${HOURS}(?:\s*${MINUTES})?|${MINUTES})$`,
  "i",
);

export const MAX_ESTIMATE_MIN = 24 * 60;

/** "Write essay 1h30m #school" -> title, 90 minutes, tag "school". */
export function parseTaskInput(input: string): ParsedTask {
  const tag = input.match(TAG)?.[1].toLowerCase();
  const text = input.replace(TAG, " ").replace(/\s+/g, " ").trim();

  const match = text.match(DURATION);
  const title = match ? text.slice(0, match.index).trim() : text;
  // "45m" on its own is a title, not a task without one.
  if (!match || !title) return { title: text, tag };

  const minutes = Number(match[1] ?? 0) * 60 + Number(match[2] ?? match[3] ?? 0);
  const estimateMin = Math.min(MAX_ESTIMATE_MIN, Math.round(minutes));
  return estimateMin > 0 ? { title, estimateMin, tag } : { title: text, tag };
}
