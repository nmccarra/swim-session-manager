/** The runner's interval clock. */
import { formatSeconds } from "../../session/time";
import {
  digitColour,
  elapsedSeconds,
  remainingSeconds,
} from "../../timer/engine";
import type { ClockProps } from "../types";

/**
 * The large digits, readable from the pool deck. The big number is the time
 * since the send-off, like a pace clock. With an interval: coloured by
 * the time left, which is shown underneath. Without one: a plain count-up.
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
        <span class="remaining">No interval</span>
      </div>
    );
  }
  return (
    <div class="clock">
      {stopped}
      <span class={`digits ${digitColour(remaining)}`}>{elapsed}</span>
      <span class="remaining">
        {formatSeconds(Math.ceil(Math.max(remaining, 0)))} left
      </span>
    </div>
  );
}
