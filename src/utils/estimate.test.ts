import { describe, expect, it } from "vitest";
import { actualMinutes, calibrate, parseTaskInput, suggestEstimate, trackedSeconds } from "@/utils/estimate";
import type { Task } from "@/types";

let id = 0;
const done = (title: string, actualMin: number | undefined, extra: Partial<Task> = {}): Task => ({
  id: `t${(id += 1)}`,
  title,
  estimateMin: 30,
  estimateSource: "user",
  bucket: "today",
  createdAt: id,
  completedAt: id,
  ...(actualMin === undefined ? {} : { actualMin }),
  ...extra,
});
const none = new Map<string, number>();

describe("parseTaskInput", () => {
  it.each([
    ["Write essay 45m", { title: "Write essay", estimateMin: 45 }],
    ["Write essay 1h30m #School", { title: "Write essay", estimateMin: 90, tag: "school" }],
    ["#school Write essay for 1.5 hours", { title: "Write essay", estimateMin: 90, tag: "school" }],
    ["Write essay ~2h 15 min", { title: "Write essay", estimateMin: 135 }],
    ["Write essay", { title: "Write essay" }],
    ["Run 5m intervals", { title: "Run 5m intervals" }],
    ["Read chapter 12", { title: "Read chapter 12" }],
    ["Study 1h30", { title: "Study", estimateMin: 90 }],
    ["Read paper 1 hour and 30 minutes", { title: "Read paper", estimateMin: 90 }],
    ["Read paper 2 hours, 15 minutes", { title: "Read paper", estimateMin: 135 }],
    ["45m Write essay", { title: "Write essay", estimateMin: 45 }],
    ["Write essay (45m)", { title: "Write essay", estimateMin: 45 }],
    ["Write essay - about 45m.", { title: "Write essay", estimateMin: 45 }],
    ["Write essay 45m #school #english", { title: "Write essay #english", estimateMin: 45, tag: "school" }],
    ["Review PR #456 20m #work", { title: "Review PR #456", estimateMin: 20, tag: "work" }],
    ["Close #42 and #43", { title: "Close #42 and #43" }],
    ["Reduce token expiry to 24h", { title: "Reduce token expiry to 24h" }],
    ["Essay due in 48h", { title: "Essay due in 48h" }],
    ["Practice scales 3 x 10m", { title: "Practice scales 3 x 10m" }],
    ["Meet Sam at 8h30", { title: "Meet Sam at 8h30" }],
    ["Team check in 15m", { title: "Team check in", estimateMin: 15 }],
    ["Post on X 10m", { title: "Post on X", estimateMin: 10 }],
    ["Write essay (about 45m)", { title: "Write essay", estimateMin: 45 }],
    ["Meeting (Zoom, 30 min)", { title: "Meeting (Zoom, 30 min)" }],
    ["20 minutes of reading", { title: "reading", estimateMin: 20 }],
    ["1 hour, 30 minutes of piano", { title: "piano", estimateMin: 90 }],
    ["45 min: write essay", { title: "write essay", estimateMin: 45 }],
    ["1h30 write essay", { title: "write essay", estimateMin: 90 }],
    ["1h 30m math homework", { title: "math homework", estimateMin: 90 }],
    ["2h for essay", { title: "essay", estimateMin: 120 }],
    ["1h 30 write essay", { title: "1h 30 write essay" }],
    ["100m sprint training", { title: "100m sprint training" }],
    ["24 hour gym signup", { title: "24 hour gym signup" }],
    ["45min essay", { title: "essay", estimateMin: 45 }],
    ["2 hours math homework", { title: "math homework", estimateMin: 120 }],
    ["1h 30 min write essay", { title: "write essay", estimateMin: 90 }],
    ["45m - 2 chapters of biology", { title: "2 chapters of biology", estimateMin: 45 }],
    ["45m - 60m essay", { title: "45m - 60m essay" }],
    ["5m-10m run", { title: "5m-10m run" }],
    ["1 minute pitch", { title: "1 minute pitch" }],
    ["3M interview prep", { title: "3M interview prep" }],
    ["2m cable order", { title: "2m cable order" }],
    ["45m", { title: "45m" }],
    ["Nap 0m", { title: "Nap 0m" }],
    ["  ", { title: "" }],
    ["Sleep 90h", { title: "Sleep", estimateMin: 1440 }],
  ])("%s", (input, expected) => {
    expect(parseTaskInput(input)).toEqual({ tag: undefined, ...expected });
  });
});

describe("parseTaskInput with every way of writing a time", () => {
  const times: [text: string, minutes: number][] = [
    ["45m", 45], ["45min", 45], ["45 min", 45], ["45 mins", 45], ["45 minutes", 45],
    ["1h", 60], ["1hr", 60], ["1 hour", 60], ["2 hours", 120], ["1.5h", 90], ["1h30", 90],
    ["1h30m", 90], ["1h 30m", 90], ["1h 30 min", 90], ["1 hour 30 minutes", 90], ["1 hour and 30 minutes", 90],
  ];
  const titles = [
    "Write essay", "2 chapters of biology", "Read chapter 4", "Fix issue #123", "Team check in", "Run 5k",
    "Read pages 30-45", "C# homework", "1:1 with Sam", "Prep 5 minute talk", "Clean (kitchen, bath)",
  ];
  const after = [" T", " - T", ", T", ": T", " for T", " ~T", " ~ T", " about T", " (T)", " [T]", " (about T)", " T."];
  const before = ["T: ", "T - ", "T, ", "T of "];
  const cases = titles.flatMap((title) =>
    times.flatMap(([time, minutes]) => [
      ...after.map((form) => ({ input: title + form.replace("T", time), title, minutes })),
      ...before.map((form) => ({ input: form.replace("T", time) + title, title, minutes })),
    ]),
  );

  it("reads the time and leaves exactly the title", () => {
    const wrong = cases.flatMap(({ input, title, minutes }) => {
      const parsed = parseTaskInput(`${input} #tag`);
      const right = parsed.title === title && parsed.estimateMin === minutes && parsed.tag === "tag";
      return right ? [] : [{ input, ...parsed }];
    });
    expect(wrong).toEqual([]);
  });

  it("with only a space after a leading time, reads it exactly or leaves the text alone", () => {
    const wrong = titles.flatMap((title) =>
      times.flatMap(([time, minutes]) => {
        const input = `${time} ${title}`;
        const parsed = parseTaskInput(input);
        const read = parsed.title === title && parsed.estimateMin === minutes;
        const untouched = parsed.title === input && parsed.estimateMin === undefined;
        return read || untouched ? [] : [{ input, ...parsed }];
      }),
    );
    expect(wrong).toEqual([]);
  });
});

describe("suggestEstimate", () => {
  it("starts from a guess when there is no history", () => {
    expect(suggestEstimate("Reply to emails", undefined, [], none)).toEqual({ minutes: 10, basis: "guess", count: 0 });
    expect(suggestEstimate("Frobnicate", undefined, [], none).minutes).toBe(30);
    expect(suggestEstimate("Draft the report", undefined, [], none).minutes).toBe(90);
    expect(suggestEstimate("Email the report", undefined, [], none).minutes).toBe(10);
    expect(suggestEstimate("Planning", undefined, [], none).minutes).toBe(20);
  });

  it("learns from tasks with similar titles", () => {
    const tasks = [done("Write math essay", 100), done("Writing an art essay", 120), done("Do laundry", 15)];
    expect(suggestEstimate("Write history essay", undefined, tasks, none)).toEqual({
      minutes: 110,
      basis: "similar",
      count: 2,
    });
  });

  it("needs more in common than one verb", () => {
    const tasks = [done("Write essay", 120)];
    expect(suggestEstimate("Write email", undefined, tasks, none).basis).toBe("guess");
  });

  it("follows the latest times of a task done often", () => {
    const tasks = [
      ...Array.from({ length: 8 }, () => done("Gym", 90)),
      ...Array.from({ length: 8 }, () => done("Gym", 30)),
    ];
    expect(suggestEstimate("Gym", undefined, tasks, none)).toMatchObject({ minutes: 30, count: 8 });
  });

  it("trusts closer titles more", () => {
    const tasks = [
      done("Clean kitchen", 20), done("Clean kitchen", 20),
      done("Clean kitchen floor tiles", 60), done("Clean kitchen floor tiles", 60),
    ];
    expect(suggestEstimate("Clean kitchen", undefined, tasks, none).minutes).toBe(20);
  });

  it("ignores numbers, so the next chapter matches the last one", () => {
    const tasks = [done("Read chapter 3", 42)];
    expect(suggestEstimate("Read chapter 4", undefined, tasks, none).minutes).toBe(40);
  });

  it("is not thrown off by one outlier", () => {
    const tasks = [20, 25, 25, 400].map((minutes) => done("Clean kitchen", minutes));
    expect(suggestEstimate("Clean kitchen", undefined, tasks, none).minutes).toBe(25);
  });

  it("falls back to the tag", () => {
    const tasks = [
      done("Lab prep", 50, { tag: "chem" }),
      done("Problem set", 70, { tag: "chem" }),
      done("Sprints", 5, { tag: "gym" }),
    ];
    expect(suggestEstimate("Titration", "chem", tasks, none)).toMatchObject({ basis: "tag", count: 2, minutes: 60 });
  });

  it("only learns from finished tasks with a known time", () => {
    const tasks = [done("Write essay", undefined), done("Write essay", 80, { completedAt: undefined })];
    expect(suggestEstimate("Write essay", undefined, tasks, none).basis).toBe("guess");
  });
});

describe("actualMinutes", () => {
  it("adds up focus sessions, unless the user gave a time", () => {
    const tracked = trackedSeconds([
      { id: "a", taskId: "x", startedAt: 1, seconds: 600 },
      { id: "b", taskId: "x", startedAt: 2, seconds: 300 },
      { id: "c", startedAt: 3, seconds: 999 },
    ]);
    expect(actualMinutes(done("a", undefined, { id: "x" }), tracked)).toBe(15);
    expect(actualMinutes(done("a", 40, { id: "x" }), tracked)).toBe(40);
    expect(actualMinutes(done("a", undefined, { id: "y" }), tracked)).toBeUndefined();
  });
});

describe("calibrate", () => {
  it("waits for three tasks", () => {
    expect(calibrate([done("a", 60), done("b", 60)], none)).toBeUndefined();
  });

  it("takes the typical overrun", () => {
    const tasks = [done("a", 30), done("b", 45), done("c", 300)];
    expect(calibrate(tasks, none)).toEqual({ factor: 1.5, count: 3 });
  });

  it("looks at the last 20 tasks and never corrects by more than 3 times", () => {
    const old = Array.from({ length: 30 }, () => done("a", 30));
    const recent = Array.from({ length: 20 }, () => done("a", 300));
    expect(calibrate([...old, ...recent], none)).toEqual({ factor: 3, count: 20 });
  });

  it("leaves out accepted suggestions", () => {
    const tasks = [1, 2, 3].map(() => done("a", 90, { estimateSource: "suggested" }));
    expect(calibrate(tasks, none)).toBeUndefined();
  });
});
