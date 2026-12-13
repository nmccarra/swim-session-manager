/** The runner's interval clock. */
import { formatSeconds } from "../../session/time";
import {
  digitColour,
  elapsedSeconds,
  remainingSeconds,
} from "../../timer/engine";
import type { ClockProps } from "../types";

/**
 * The large digits, readable from the pool deck. With an interval, the big
 * number counts down the time left to the next send-off, coloured as it runs
 * low, and the time since the send-off counts up underneath. Without an
 * interval there is nothing to count down, so the big number counts up.
 *
 * While running and amber or red, the digits blink and a tint of the same
 * colour flashes over the whole screen, so the warning is seen from the
 * water: once a second for amber, twice a second for red.
 */
export function Clock({ state, now }: ClockProps) {
  const elapsed = formatSeconds(elapsedSeconds(state, now));
  const remaining = remainingSeconds(state, now);
  const stopped = state.status === "stopped" && (
    <span class="stopped-label">Stopped</span>
  );
  if (remaining === undefined) {
    return (
      <div class="clock">
        {stopped}
        <span class="digits">{elapsed}</span>
        <span class="secondary">No interval</span>
      </div>
    );
  }
  // Whole seconds round up, so the last second reads 0:01 and the rep moves on at 0:00.
  const left = formatSeconds(Math.ceil(remaining));
  const colour = digitColour(remaining);
  const flashing = state.status === "running" && colour !== "normal";
  return (
    <div class="clock">
      {stopped}
      <span class={`digits ${colour}${flashing ? " flashing" : ""}`}>
        {left}
      </span>
      <span class="secondary">{elapsed}</span>
      {flashing && <div class={`screen-flash ${colour}`} aria-hidden="true" />}
    </div>
  );
}
