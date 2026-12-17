/**
 * Lanes run side by side, each with its own timer state, started and stopped
 * together. Each lane rolls over on its own interval, so a lane can finish a
 * section before the others: it waits, finished, until every lane has.
 *
 * Pure functions, like engine.ts: no clock, no DOM.
 */
import type { TimerState, TimerStatus } from "./types";

/** True once a lane has swum the last rep of its section (or of the session). */
export function isFinished(state: TimerState): boolean {
  return (
    state.status === "sectionComplete" || state.status === "sessionComplete"
  );
}

/**
 * What the runner as a whole is doing: running while any lane is, stopped
 * while any lane is stopped, and complete only once every lane is. Lanes are
 * started, stopped and moved together, so a lane is only ever ahead by having
 * finished its section.
 */
export function lanesStatus(states: readonly TimerState[]): TimerStatus {
  if (states.some((state) => state.status === "running")) return "running";
  if (states.some((state) => state.status === "stopped")) return "stopped";
  if (states.every((state) => state.status === "ready")) return "ready";
  if (states.every((state) => state.status === "sessionComplete")) {
    return "sessionComplete";
  }
  return "sectionComplete";
}
