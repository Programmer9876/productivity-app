import type { Session, Task } from "@/types";

/**
 * Time estimates learned from the user's own finished tasks.
 *
 * A new task is estimated from finished tasks with similar titles, then from
 * its tag, and from a table of starting guesses when neither has a match.
 */

export interface Suggestion {
  minutes: number;
  basis: "similar" | "tag" | "guess";
  /** How many finished tasks the suggestion is based on. */
  count: number;
}

const DEFAULT_GUESS_MIN = 30;
/** Has to be beaten: "write essay" and "write email" score exactly this. */
const MIN_SIMILARITY = 0.5;
const MAX_MATCHES = 8;

/** Starting guesses by word, for tasks unlike any finished one. */
const STARTING_GUESSES: [minutes: number, words: string][] = [
  [10, "email reply call text message pay book order schedule water vitamins"],
  [20, "dishes tidy laundry plan walk stretch meditate journal"],
  [30, "read meeting clean review errand vacuum shower"],
  [45, "workout exercise cook groceries shop run fix homework practice"],
  [60, "study gym write debug research draft lecture revise"],
  [90, "essay report code build project design presentation assignment implement"],
];

/** As the first word these say what the task is: "email the report" is an email. */
const QUICK_VERBS = "email reply call message pay schedule".split(" ");

const STOP_WORDS = new Set(
  "a an and at by do for from in into of on or some the to up with my".split(" "),
);

/** Crude on purpose: enough to match "writing essays" with "write essay". */
function stem(word: string): string {
  const base = word.replace(/(?:ies)$/, "y").replace(/(?:ing|ed|es|s)$/, "");
  return (base.length >= 3 ? base : word)
    .replace(/e$/, "")
    .replace(/([^aeiou])\1$/, "$1"); // "running" -> "runn" -> "run"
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
  for (const [index, { value, weight }] of sorted.entries()) {
    seen += weight;
    if (seen > half) return value;
    if (seen === half) return (value + sorted[index + 1].value) / 2;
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
      finishedAt: task.completedAt ?? 0,
    }))
    .filter(({ weight }) => weight > MIN_SIMILARITY)
    // Most alike first, then most recent, so habits that change are noticed.
    .sort((a, b) => b.weight - a.weight || b.finishedAt - a.finishedAt)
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

const QUICK_STEMS = new Set(QUICK_VERBS.map(stem));

/** The longest guess wins: "draft report" is mostly the report. */
function startingGuess(words: Set<string>): number {
  const [first] = words;
  if (QUICK_STEMS.has(first)) return GUESS_BY_WORD.get(first) ?? DEFAULT_GUESS_MIN;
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

/** Starts with a letter, so that "Fix issue #123" keeps its number. */
const TAG = /(?:^|\s)#(\p{L}[\p{L}\p{N}_-]*)/u;

const HOURS = String.raw`(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)`;
const MINUTES = String.raw`(\d+)\s*(?:m|mins?|minutes?)`;
/** "45m", "1.5 hours", "1h30", "1h 30m", "1 hour and 30 minutes". */
const TIME = String.raw`(?:${HOURS}(?:\s*(?:,|and)?\s*${MINUTES}|(\d{2}))?|${MINUTES})`;
const AMOUNT = String.raw`\d+\s*(?:h|hrs?|hours?|m|mins?|minutes?)\b`;
/**
 * The forms that can stand in front of a title with nothing in between. Not "1
 * minute" or "24 hour", which describe what follows, nor "100m", a distance.
 */
const LEADING_TIME =
  String.raw`(?:(\d(?:\.\d+)?|1[0-2])(?:h|\s?(?:hrs?|hours))(?:\s?(\d+)\s?(?:m|mins?|minutes)|(\d{2}))?` +
  String.raw`|([5-9]|[1-8]\d|90)(?:m|\s?(?:mins?|minutes)))`;
const APPROX = String.raw`(?:~|about)\s*`;
/** Tags may follow the time. */
const END = String.raw`\.?(?=(?:\s+#\S+)*$)`;

/**
 * Where a time is read as the estimate, tried in this order. A leading time has
 * to be unmistakable, because plenty of titles start with an amount: "100m
 * sprint", "24 hour gym", "1 minute pitch". Anywhere else it stays in the title.
 */
const TIME_PATTERNS = [
  // "Write essay (45m)"
  new RegExp(String.raw`(?:^|\s)[(\[](?:${APPROX})?${TIME}[)\]]${END}`, "i"),
  // "Write essay for 45m"
  new RegExp(String.raw`(?:^|\s)(?:${APPROX}|for\s+)?${TIME}${END}`, "i"),
  // "45 min: write essay", "20 minutes of reading", but not the range "45m - 60m"
  new RegExp(
    String.raw`^${TIME}(?:\s*[-–:,]\s+(?!${AMOUNT})|\s*[-–:,](?=[^\s\d])|\s+of\s+)(?=\S)`,
    "i",
  ),
  // "45m write essay", "1h30 write essay", "2 hours write essay"
  new RegExp(String.raw`^${LEADING_TIME}\s+(?:(?:for|to|on)\s+)?(?=[^\s\d–:,-])`),
];

/** After these words a time is part of the task: "meet at 8h30", "3 x 10m". */
const TIME_BELONGS_TO_TITLE =
  /(?:^|\s)(?:to|at|in|within|every|by|due|and|before|until|from|under|than|\d+\s*x)$/i;
/** But not after "in" when it is part of the verb: "team check in 15m". */
const VERB_WITH_IN = /(?:check|sign|log|plug|turn|hand|move|clock|fill)[\s-]in$/i;

export const MAX_ESTIMATE_MIN = 24 * 60;

/** "Write essay 1h30m #school" -> title, 90 minutes, tag "school". */
export function parseTaskInput(input: string): ParsedTask {
  const tag = input.match(TAG)?.[1].toLowerCase();
  const text = input.replace(TAG, " ").replace(/\s+/g, " ").trim();
  const untimed = { title: text, tag };

  const pattern = TIME_PATTERNS.find((candidate) => candidate.test(text));
  const match = pattern && text.match(pattern);
  if (match?.index === undefined) return untimed;

  const before = text.slice(0, match.index).trim();
  if (TIME_BELONGS_TO_TITLE.test(before) && !VERB_WITH_IN.test(before)) return untimed;
  const after = text.slice(match.index + match[0].length).trim();
  const title = `${before.replace(/\s*[-–,:~]$/, "")} ${after}`.trim();
  // "45m" on its own is a title, not a task without one.
  if (!title) return untimed;

  const [, hours = 0, withHours, bareMinutes, alone] = match;
  const minutes = Number(hours) * 60 + Number(withHours ?? bareMinutes ?? alone ?? 0);
  const estimateMin = Math.min(MAX_ESTIMATE_MIN, Math.round(minutes));
  return estimateMin > 0 ? { title, estimateMin, tag } : untimed;
}
