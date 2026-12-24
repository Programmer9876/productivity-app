import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { signOut } from "firebase/auth";
import Home from "@/components/Home";
import TimerProvider from "@/components/TimerProvider";
import ToastProvider from "@/components/ToastProvider";
import UserDataProvider from "@/data/UserDataProvider";
import { database } from "@/test/fakeDatabase";
import type { StoredUser } from "@/types";

const chart = vi.hoisted(() => ({ broken: false }));
vi.mock("@/firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/auth");
vi.mock("firebase/database", () => import("@/test/fakeDatabase"));
vi.mock("@/components/DailyChart", () => ({
  default: () => {
    if (chart.broken) throw new Error("The chart file is gone");
    return null;
  },
}));

const MINUTE = 60_000;
const NOON = new Date(2025, 4, 20, 12).getTime();
const YESTERDAY = NOON - 24 * 60 * MINUTE;

const task = (title: string, extra = {}) => ({
  title, estimateMin: 30, estimateSource: "suggested", bucket: "today", createdAt: YESTERDAY, ...extra,
});

function open(data: object = {}) {
  database.reset({ users: { me: data } });
  render(
    <UserDataProvider uid="me">
      <ToastProvider>
        <TimerProvider>
          <Home />
        </TimerProvider>
      </ToastProvider>
    </UserDataProvider>,
  );
  return userEvent.setup();
}
const stored = () => database.read("users/me") as StoredUser;
const titles = () => Object.values(stored().tasks ?? {}).map(({ title }) => title);
const button = (name: string | RegExp) => screen.getByRole("button", { name });

beforeEach(() => {
  chart.broken = false;
  localStorage.clear();
  vi.clearAllMocks();
  // Only the clock is faked, so waiting still works.
  vi.useFakeTimers({ toFake: ["Date"], now: NOON });
});
afterEach(() => vi.useRealTimers());

describe("tasks", () => {
  it("learns the next estimate from how long a task took", async () => {
    const user = open();
    await user.type(screen.getByLabelText("New task"), "Write essay 45m #School{Enter}");
    expect(Object.values(stored().tasks!)[0]).toMatchObject({
      title: "Write essay", estimateMin: 45, estimateSource: "user", tag: "school",
    });

    await user.click(screen.getByRole("checkbox", { name: "Done: Write essay" }));
    expect(Object.values(stored().entries!)[0]).toMatchObject({ text: "Write essay" });
    await user.type(screen.getByLabelText('Minutes "Write essay" took'), "70{Enter}");

    await user.type(screen.getByLabelText("New task"), "Write history essay");
    expect(screen.getByText(/based on 1 task like this/)).toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(Object.values(stored().tasks!)[1]).toMatchObject({ estimateMin: 70, estimateSource: "suggested" });
  });

  it("ignores the second half of a double-click, which lands on the next row", () => {
    open({ tasks: { a: task("Alpha"), b: task("Bravo"), c: task("Charlie") } });
    fireEvent.click(button("Delete task: Alpha"), { detail: 1, clientY: 500 });
    fireEvent.click(button("Delete task: Bravo"), { detail: 2, clientY: 500 });
    fireEvent.click(screen.getByRole("checkbox", { name: "Done: Bravo" }), { detail: 2, clientY: 500 });
    expect(titles()).toEqual(["Bravo", "Charlie"]);
    expect(stored().entries).toBeUndefined();
  });

  it("gives every deletion its own undo", async () => {
    const user = open({
      tasks: { a: task("Alpha"), b: task("Bravo") },
      entries: { e: { key: "e", text: "Ran", timestamp: NOON } },
    });
    button("Delete task: Alpha").focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Undo" })).toHaveFocus();
    button("Delete entry: Ran").focus();
    await user.keyboard("{Enter}");
    expect(stored().entries).toEqual({});

    // The second click of a double-click lands on the older message.
    const [first, second] = screen.getAllByRole("button", { name: "Undo" });
    fireEvent.click(second, { detail: 1, clientY: 600 });
    fireEvent.click(first, { detail: 2, clientY: 600 });
    expect(titles()).toEqual(["Bravo"]);
    fireEvent.click(first, { detail: 1, clientY: 700 });
    expect(titles().sort()).toEqual(["Alpha", "Bravo"]);
    expect(stored().entries).toMatchObject({ e: { text: "Ran" } });
  });

  it("edits the title, tag and estimate exactly as typed", async () => {
    const user = open({ tasks: { a: task("2 minute pitch", { tag: "work" }) } });
    await user.click(button("Edit 2 minute pitch"));
    await user.type(screen.getByLabelText("Task title"), " for Sam #1");
    await user.clear(screen.getByLabelText("Tag"));
    await user.type(screen.getByLabelText("Tag"), "#Study group{Enter}");
    expect(stored().tasks!.a).toEqual(task("2 minute pitch for Sam #1", { tag: "study-group" }));
    expect(button("Edit 2 minute pitch for Sam #1")).toHaveFocus();

    await user.click(button("Edit 2 minute pitch for Sam #1"));
    await user.clear(screen.getByLabelText("Tag"));
    await user.clear(screen.getByLabelText("Estimate in minutes"));
    await user.type(screen.getByLabelText("Estimate in minutes"), "50{Enter}");
    expect(stored().tasks!.a).toEqual(
      task("2 minute pitch for Sam #1", { estimateMin: 50, estimateSource: "user" }),
    );
  });

  it("shows what it understood before adding", async () => {
    const user = open();
    await user.type(screen.getByLabelText("New task"), "20 minutes of reading #fun");
    expect(screen.getByText(/for “reading” #fun/)).toBeInTheDocument();
  });

  it("keeps a time saved on another device when the field is only passed through", async () => {
    const user = open({ tasks: { a: task("Essay", { completedAt: NOON, actualMin: 10 }) } });
    const field = () => screen.getByLabelText('Minutes "Essay" took');
    expect(field()).toHaveValue(10);
    const { updateTask } = await import("@/data/actions");
    await updateTask("me", "a", { actualMin: 90 });
    await waitFor(() => expect(field()).toHaveValue(90));
    await user.click(field());
    await user.tab();
    expect(stored().tasks!.a.actualMin).toBe(90);
  });

  it("falls back to tracked time when the time is cleared", async () => {
    const user = open({
      tasks: { a: task("Essay", { completedAt: NOON, actualMin: 40 }) },
      sessions: { s: { taskId: "a", startedAt: NOON, seconds: 1500 } },
    });
    await user.clear(screen.getByLabelText('Minutes "Essay" took'));
    await user.tab();
    expect(stored().tasks!.a.actualMin).toBeUndefined();
    expect(screen.getByLabelText('Minutes "Essay" took')).toHaveValue(25);
  });

  it("offers to move only what doesn't fit, by name", async () => {
    const user = open({
      tasks: { a: task("Portfolio", { estimateMin: 900 }), b: task("Call mom", { createdAt: NOON }) },
    });
    expect(screen.getByText(/Won't fit: Portfolio\./)).toBeInTheDocument();
    await user.click(button("Move 1 task to Later"));
    expect(stored().tasks).toMatchObject({ a: { bucket: "later" }, b: { bucket: "today" } });
  });
});

describe("timer", () => {
  it("credits a round to a task picked part-way through", async () => {
    const user = open({ tasks: { a: task("Essay") } });
    await user.click(button("Start"));
    vi.setSystemTime(NOON + 10 * MINUTE);
    await user.click(button("Focus on Essay"));
    expect(await screen.findByRole("timer")).toHaveTextContent("15:00");
    vi.setSystemTime(NOON + 26 * MINUTE);
    expect(await screen.findByText(/5-minute break has started/)).toBeInTheDocument();
    expect(Object.values(stored().sessions!)).toEqual([{ taskId: "a", startedAt: NOON, seconds: 1500 }]);
    expect(button("Pause")).toBeInTheDocument();
  });

  it("leaves a round alone when this tab doesn't know its task yet", async () => {
    const user = open({ tasks: { a: task("Essay") } });
    await user.click(button("Focus on Essay"));
    const [key] = Object.keys(localStorage);
    const elsewhere = { ...JSON.parse(localStorage.getItem(key)!), taskId: "added-in-the-other-tab" };
    fireEvent(window, new StorageEvent("storage", { key, newValue: JSON.stringify(elsewhere) }));
    expect(button("Pause")).toBeInTheDocument();
    const { addLog } = await import("@/data/actions");
    await addLog("me", "More data arrives");
    expect(await screen.findByText("More data arrives")).toBeInTheDocument();
    expect(button("Pause")).toBeInTheDocument();
  });

  it("stops when the task is finished on another device, at the time it was finished", async () => {
    const user = open({ tasks: { a: task("Essay") } });
    await user.click(button("Focus on Essay"));
    vi.setSystemTime(NOON + 20 * MINUTE);
    const { updateTask } = await import("@/data/actions");
    await updateTask("me", "a", { completedAt: NOON + 5 * MINUTE } as never);
    await waitFor(() =>
      expect(Object.values(stored().sessions ?? {})).toEqual([{ taskId: "a", startedAt: NOON, seconds: 300 }]),
    );
    expect(button("Start")).toBeInTheDocument();
  });
});

describe("log", () => {
  const data = {
    entries: { e: { key: "e", text: "Read", timestamp: YESTERDAY } },
    history: { "2025-05-10": { h: { text: "Swam", timestamp: NOON - 10 * 24 * 60 * MINUTE } } },
  };

  it("looks back at earlier days, skipping empty ones", async () => {
    const user = open(data);
    expect(screen.queryByText("Read")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("New entry"), "Half-written");
    await user.click(button("Earlier day"));
    expect(screen.getByRole("heading", { name: "Yesterday's log" })).toBeInTheDocument();
    expect(button("Delete entry: Read")).toBeInTheDocument();
    await user.click(button("Earlier day"));
    expect(screen.getByText("Swam")).toBeInTheDocument();
    expect(button("Earlier day")).toBeDisabled();
    expect(screen.getByLabelText("New entry")).not.toBeVisible();
    await user.click(button("Later day"));
    await user.click(button("Later day"));
    expect(screen.getByLabelText("New entry")).toBeVisible();
    expect(screen.getByLabelText("New entry")).toHaveValue("Half-written");
  });

  it("mentions yesterday's cheats in the check-in", () => {
    open({ cheats: { c: { key: "c", text: "Slipped", timestamp: YESTERDAY, tier: 1 } } });
    expect(screen.getByText(/You logged 1 cheat yesterday\./)).toBeInTheDocument();
  });
});

describe("safety", () => {
  it("says so when a write is refused", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = open();
    database.refuseWrites();
    await user.type(screen.getByLabelText("New entry"), "Ran{Enter}");
    expect(await screen.findByText("Couldn't save that entry. Try again.")).toBeInTheDocument();
  });

  it("stops old open tabs from archiving today's logs", () => {
    vi.setSystemTime(new Date(2025, 4, 20, 22)); // Already the 21st in UTC.
    open();
    expect(stored().lastActiveDate).toBe("2025-05-21");
  });

  it("pauses the round in progress when signing out", async () => {
    const user = open();
    await user.click(button("Start"));
    vi.setSystemTime(NOON + 3 * MINUTE);
    await user.click(button("Sign out"));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    vi.setSystemTime(NOON + 60 * MINUTE);
    expect(button("Resume")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("22:00");
  });

  it("warns before leaving or signing out with unsaved changes", async () => {
    const leaving = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = open();
    await user.type(screen.getByLabelText("New entry"), "Ran{Enter}");
    await waitFor(() => expect(leaving()).toBe(false));

    await user.click(button("Start"));
    database.loseConnection();
    await user.type(screen.getByLabelText("New entry"), "Swam{Enter}");
    expect(leaving()).toBe(true);
    await user.click(button("Sign out"));
    await waitFor(() => expect(confirm).toHaveBeenCalled(), { timeout: 3000 });
    expect(signOut).not.toHaveBeenCalled();
    expect(button("Pause")).toBeInTheDocument();
  });

  it("keeps working when the chart can't load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    chart.broken = true;
    open({ entries: { e: { key: "e", text: "Ran", timestamp: NOON } } });
    expect(await screen.findByText(/The chart couldn't load/)).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByLabelText("New task")).toBeInTheDocument();
  });
});
