import { expect, it } from "vitest";
import { isRepeatClick } from "@/utils/clicks";

const click = (timeStamp: number, clientY = 100, detail = 1) =>
  isRepeatClick({ detail, timeStamp, clientX: 50, clientY });

it("spots a double tap even when the browser counts it as two taps", () => {
  expect(click(1000)).toBe(false);
  expect(click(1200)).toBe(true);
  expect(click(2000)).toBe(false);
  expect(click(2100, 160)).toBe(false); // Another row.
  expect(click(9000, 100, 2)).toBe(true); // The browser says so.
});

it("never holds back the keyboard", () => {
  expect([click(20_000, 0, 0), click(20_050, 0, 0)]).toEqual([false, false]);
});
