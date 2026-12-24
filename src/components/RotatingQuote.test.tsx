import { expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import RotatingQuote from "@/components/RotatingQuote";

it("moves on every five seconds, wraps around, and survives a parent re-render", () => {
  vi.useFakeTimers();
  const { container, rerender } = render(<div><RotatingQuote /></div>);
  const seen = [container.textContent];
  for (let i = 0; i < 5; i += 1) {
    act(() => vi.advanceTimersByTime(5000));
    rerender(<div data-render={i}><RotatingQuote /></div>);
    seen.push(container.textContent);
  }
  expect(new Set(seen).size).toBe(5);
  expect(seen[5]).toBe(seen[0]);
  vi.useRealTimers();
});
