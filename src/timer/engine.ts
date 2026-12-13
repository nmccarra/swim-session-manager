/**
 * The timer: which rep is being swum and how long it has been going.
 *
 * Everything here is a plain function of the state and the current time, so
 * it can be tested by moving a fake clock forward. There is no DOM and no
 * real clock: the screen passes `now` in as Date.now() milliseconds and
 * renders whatever state comes back. Use Date.now() rather than
 * performance.now(), which may stop counting while an iPad is asleep, and
 * use the same clock for every call.
 *
 * Time is kept as timestamps, not counted ticks: a rep's elapsed time is
 * now minus when it started. A setInterval that adds a second per tick drifts,
 * and loses time when the tab is in the background; a timestamp does not.
 *
 * Moving to another section (next, previous or restart) starts its first rep
 * straight away. Reps with no interval count up until nextRep is called.
 *
 * There is no pause and resume. Stop freezes the clock; from there the coach
 * restarts the rep or the section, skips the rep, or moves to another section,
 * and each of those starts running straight away.
 */
import type { Rep, SessionTimeline } from "../session/types";
import type { DigitColour, TimerState } from "./types";

/** A timer waiting to start the first rep of a section. */
export function createTimer(
  timeline: SessionTimeline,
  sectionIndex = 0,
): TimerState {
  return {
    timeline,
    sectionIndex,
    repIndex: 0,
    status: "ready",
    repStartedAt: 0,
  };
}

// ---------------------------------------------------------------------------
// Reading the state

export function currentRep(state: TimerState): Rep | undefined {
  return state.timeline.sections[state.sectionIndex]?.reps[state.repIndex];
}

/** The rep after the current one in this section, if there is one. */
export function nextRepInSection(state: TimerState): Rep | undefined {
  return state.timeline.sections[state.sectionIndex]?.reps[state.repIndex + 1];
}

/** Seconds the current rep has been going. Frozen where it stopped while stopped; 0 when not started. */
export function elapsedSeconds(state: TimerState, now: number): number {
  switch (state.status) {
    case "running":
      return (now - state.repStartedAt) / 1000;
    case "stopped":
      return ((state.stoppedAt ?? now) - state.repStartedAt) / 1000;
    default:
      return 0;
  }
}

/** Seconds left of the current rep's interval, or undefined for a rep with no interval. */
export function remainingSeconds(
  state: TimerState,
  now: number,
): number | undefined {
  const interval = currentRep(state)?.interval;
  return interval === undefined
    ? undefined
    : interval - elapsedSeconds(state, now);
}

/**
 * Follows the whole seconds the big digits show (rounded up): red from 0:05
 * down, amber from 0:09 to 0:06, normal from 0:10 up. Red starts with the
 * first countdown beep.
 */
export function digitColour(secondsRemaining: number): DigitColour {
  const shown = Math.ceil(secondsRemaining);
  if (shown <= 5) return "red";
  if (shown <= 9) return "amber";
  return "normal";
}

// ---------------------------------------------------------------------------
// The clock moving on

/**
 * Moves on to the next rep each time the current rep's interval runs out.
 * Overshoot carries into the next rep, so no time is lost even if ticks are
 * late, such as after the tab was in the background. Stops on section
 * complete after a section's last rep. A rep with no interval never runs out.
 *
 * If the current rep has ended, tick moves to the next rep and checks again,
 * so several reps that ended while the screen was asleep are all caught up.
 */
export function tick(state: TimerState, now: number): TimerState {
  const endsAt = repEndsAt(state);
  if (endsAt === undefined || now < endsAt) return state;
  return tick(advanceRep(state, endsAt), now);
}

/** When the current rep's interval runs out, in ms; undefined if it can't run out (not running, or no interval). */
function repEndsAt(state: TimerState): number | undefined {
  const interval = currentRep(state)?.interval;
  if (state.status !== "running" || interval === undefined) return undefined;
  return state.repStartedAt + interval * 1000;
}

// ---------------------------------------------------------------------------
// Actions

/** Starts the first rep from ready. */
export function start(state: TimerState, now: number): TimerState {
  if (state.status !== "ready") return state;
  return { ...state, status: "running", repStartedAt: now };
}

/** Stops the clock where it is. Restart rep or section, or a section move, starts it again. */
export function stop(state: TimerState, now: number): TimerState {
  if (state.status !== "running") return state;
  return { ...state, status: "stopped", stoppedAt: now };
}

/** Ends the current rep now and starts the next. For reps with no interval, which count up until tapped. */
export function nextRep(state: TimerState, now: number): TimerState {
  if (state.status !== "running") return state;
  return advanceRep(state, now);
}

/**
 * Leaves the current rep early and starts the next one now, running, whether
 * running or stopped. Does nothing on a section's last rep, so a section can't
 * be ended by accident: nextRep or nextSection end it instead.
 */
export function skipRep(state: TimerState, now: number): TimerState {
  if (state.status !== "running" && state.status !== "stopped") return state;
  if (nextRepInSection(state) === undefined) return state;
  return {
    ...withoutStop(state),
    status: "running",
    repIndex: state.repIndex + 1,
    repStartedAt: now,
  };
}

/** Starts the current rep again from zero, straight away, whether running or stopped. */
export function restartRep(state: TimerState, now: number): TimerState {
  if (state.status !== "running" && state.status !== "stopped") return state;
  return { ...withoutStop(state), status: "running", repStartedAt: now };
}

/** Starts the current section again from its first rep, straight away. */
export function restartSection(state: TimerState, now: number): TimerState {
  return startSection(state, state.sectionIndex, now);
}

/** Starts the next section's first rep straight away; after the last section, the session is complete. */
export function nextSection(state: TimerState, now: number): TimerState {
  const index = state.sectionIndex + 1;
  if (index >= state.timeline.sections.length) {
    return finished(state, "sessionComplete");
  }
  return startSection(state, index, now);
}

/** Starts the previous section's first rep straight away. Does nothing on the first section. */
export function previousSection(state: TimerState, now: number): TimerState {
  if (state.sectionIndex === 0) return state;
  return startSection(state, state.sectionIndex - 1, now);
}

// ---------------------------------------------------------------------------

/** Ends the current rep at `endedAt` and starts the next one then, or completes the section. */
function advanceRep(state: TimerState, endedAt: number): TimerState {
  const reps = state.timeline.sections[state.sectionIndex]?.reps ?? [];
  if (state.repIndex + 1 < reps.length) {
    return { ...state, repIndex: state.repIndex + 1, repStartedAt: endedAt };
  }
  const lastSection = state.sectionIndex === state.timeline.sections.length - 1;
  return finished(state, lastSection ? "sessionComplete" : "sectionComplete");
}

function startSection(
  state: TimerState,
  sectionIndex: number,
  now: number,
): TimerState {
  return {
    ...withoutStop(state),
    sectionIndex,
    repIndex: 0,
    status: "running",
    repStartedAt: now,
  };
}

function finished(
  state: TimerState,
  status: "sectionComplete" | "sessionComplete",
): TimerState {
  return { ...withoutStop(state), status };
}

/** A copy of the state with no stoppedAt, for any status other than stopped. */
function withoutStop(state: TimerState): TimerState {
  const copy = { ...state };
  delete copy.stoppedAt;
  return copy;
}
