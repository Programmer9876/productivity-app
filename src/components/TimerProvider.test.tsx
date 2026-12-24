import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import FocusTimer from "@/components/FocusTimer";
import TimerProvider from "@/components/TimerProvider";
import ToastProvider from "@/components/ToastProvider";
import { saveSession } from "@/data/actions";
import { UserDataContext, type UserData } from "@/data/context";
import { useTimer } from "@/hooks/timer";
import { DEFAULT_SETTINGS } from "@/utils/settings";

let ids = 0;
vi.mock("@/data/actions", () => ({
  newId: () => `session-${(ids += 1)}`,
  saveSession: vi.fn(async () => {}),
}));

const MINUTE = 60_000;
const data = {
  uid: "me",
  settings: DEFAULT_SETTINGS,
  tasks: [{ id: "t1", title: "Essay" }],
} as unknown as UserData;

function FocusOnEssay() {
  const { focusOn, release } = useTimer();
  return (
    <>
      <button onClick={() => focusOn("t1")}>focus on essay</button>
      <button onClick={() => release("t1")}>finish essay</button>
    </>
  );
}

const renderTimer = () =>
  render(
    <UserDataContext.Provider value={data}>
      <ToastProvider>
        <TimerProvider>
          <FocusTimer />
          <FocusOnEssay />
        </TimerProvider>
      </ToastProvider>
    </UserDataContext.Provider>,
  );
const click = (name: string) => act(() => screen.getByRole("button", { name }).click());
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  ids = 0;
  localStorage.clear();
  vi.clearAllMocks();
  vi.useFakeTimers({ now: new Date(2025, 4, 20, 9) });
});
afterEach(() => vi.useRealTimers());

it("saves a finished round once and starts the break", () => {
  renderTimer();
  click("focus on essay");
  pass(25 * MINUTE + 1000);
  expect(saveSession).toHaveBeenCalledExactlyOnceWith("me", expect.objectContaining({ taskId: "t1", seconds: 1500 }));
  expect(screen.getByRole("heading")).toHaveTextContent("Short break");
  pass(5 * MINUTE);
  expect(screen.getByText(/Break's over/)).toBeInTheDocument();
  expect(saveSession).toHaveBeenCalledTimes(1);
});

it("finishes a round that ran out while the page was closed", () => {
  const { unmount } = renderTimer();
  click("Start");
  unmount();
  vi.setSystemTime(new Date(2025, 4, 20, 14));
  renderTimer();
  expect(saveSession).toHaveBeenCalledExactlyOnceWith("me", expect.objectContaining({ id: "session-1", seconds: 1500 }));
});

it("keeps the time so far when a task is finished mid-round", () => {
  renderTimer();
  click("focus on essay");
  pass(10 * MINUTE);
  click("finish essay");
  expect(saveSession).toHaveBeenCalledExactlyOnceWith("me", expect.objectContaining({ taskId: "t1", seconds: 600 }));
  expect(screen.getByRole("timer")).toHaveTextContent("25:00");
});

it("does not run while paused", () => {
  renderTimer();
  click("Start");
  pass(5 * MINUTE);
  click("Pause");
  pass(60 * MINUTE);
  expect(screen.getByRole("timer")).toHaveTextContent("20:00");
  expect(saveSession).not.toHaveBeenCalled();
});
