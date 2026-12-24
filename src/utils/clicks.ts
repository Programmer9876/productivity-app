import type { MouseEvent } from "react";

const REPEAT_MS = 400;
const REPEAT_PX = 20;
let previous = { time: -Infinity, x: 0, y: 0 };

/** Enter or Space on a button, which count as clicks without a pointer. */
export const isKeyboardClick = ({ detail }: Pick<MouseEvent, "detail">): boolean => detail === 0;

/**
 * The second click of a double-click. When a row goes away the next one moves
 * up under the pointer, so acting on this click would hit the wrong row.
 * Phones don't always report a double tap as one, hence the time and place.
 */
export function isRepeatClick(
  event: Pick<MouseEvent, "detail" | "timeStamp" | "clientX" | "clientY">,
): boolean {
  if (isKeyboardClick(event)) return false;
  const { detail, timeStamp: time, clientX: x, clientY: y } = event;
  const repeats =
    time - previous.time < REPEAT_MS && Math.hypot(x - previous.x, y - previous.y) < REPEAT_PX;
  previous = { time, x, y };
  return detail > 1 || repeats;
}
