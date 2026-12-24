import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useToday } from "@/hooks/useToday";

beforeEach(() => vi.useFakeTimers({ now: new Date(2025, 4, 20, 23, 59) }));
afterEach(() => vi.useRealTimers());

it("changes at midnight while the app stays open, day after day", () => {
  const { result } = renderHook(useToday);
  expect(result.current).toBe("2025-05-20");
  act(() => vi.advanceTimersByTime(2 * 60_000));
  expect(result.current).toBe("2025-05-21");
  act(() => vi.advanceTimersByTime(24 * 3_600_000));
  expect(result.current).toBe("2025-05-22");
});

it("catches up when a laptop wakes after midnight", () => {
  const { result } = renderHook(useToday);
  vi.setSystemTime(new Date(2025, 4, 23, 8));
  act(() => void window.dispatchEvent(new Event("focus")));
  expect(result.current).toBe("2025-05-23");
});
