/**
 * The types the timer engine works with. engine.ts holds the logic.
 */
import type { SessionTimeline } from "../session/types";

/** Where the timer is: waiting, swimming, stopped by the coach, or done with a section or the session. */
export type TimerStatus =
  "ready" | "running" | "stopped" | "sectionComplete" | "sessionComplete";

/** Everything the timer knows. Engine functions take one and return the next. */
export interface TimerState {
  /** The session being run, expanded into reps. */
  timeline: SessionTimeline;
  /** Which section is on screen. */
  sectionIndex: number;
  /** Which rep of that section is being swum, or is next when ready. */
  repIndex: number;
  /** What the timer is doing. */
  status: TimerStatus;
  /** When the current rep started, in ms. */
  repStartedAt: number;
  /** When the timer was stopped, in ms, so the clock shows where it stopped. Only set while stopped. */
  stoppedAt?: number;
}

/** The colour of the interval digits: normal at 10 seconds or more left, amber below 10, red below 3. */
export type DigitColour = "normal" | "amber" | "red";
