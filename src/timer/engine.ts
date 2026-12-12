/**
 * The timer: which rep is being swum and how long it has been going.
 *
 * Everything here is a plain function of the state and the current time, so
 * it can be tested by moving a fake clock forward. There is no DOM and no
 * real clock: the screen passes `now` in (milliseconds, such as
 * performance.now()) and renders whatever state comes back.
 *
 * Time is kept as timestamps, not counted ticks: a rep's elapsed time is
 * now minus when it started. A setInterval that adds a second per tick drifts,
 * and loses time when the tab is in the background; a timestamp does not.
 *
 * Moving to another section (next, previous or restart) starts its first rep
 * straight away. Reps with no interval count up until nextRep is called.
 */
import type { Rep, SessionTimeline } from "../session/types";

export type TimerStatus =
  "ready" | "running" | "paused" | "sectionComplete" | "sessionComplete";

export interface TimerState {
  timeline: SessionTimeline;
  /** Which section is on screen. */
  sectionIndex: number;
  /** Which rep of that section is being swum, or is next when ready. */
  repIndex: number;
  status: TimerStatus;
  /** When the current rep started, in ms. Moved forward by the length of each pause. */
  repStartedAt: number;
  /** When the timer was paused, in ms. Only set while paused. */
  pausedAt?: number;
}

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

/** Seconds the current rep has been going. Stands still while paused; 0 when not started. */
export function elapsedSeconds(state: TimerState, now: number): number {
  switch (state.status) {
    case "running":
      return (now - state.repStartedAt) / 1000;
    case "paused":
      return ((state.pausedAt ?? now) - state.repStartedAt) / 1000;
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

export type DigitColour = "normal" | "amber" | "red";

/** Normal at 10 seconds or more left, amber below 10, red below 3. */
export function digitColour(secondsRemaining: number): DigitColour {
  if (secondsRemaining < 3) return "red";
  if (secondsRemaining < 10) return "amber";
  return "normal";
}

// ---------------------------------------------------------------------------
// The clock moving on

/**
 * Moves on to the next rep each time the current rep's interval runs out.
 * Overshoot carries into the next rep, so no time is lost even if ticks are
 * late, such as after the tab was in the background. Stops on section
 * complete after a section's last rep. A rep with no interval never runs out.
 */
export function tick(state: TimerState, now: number): TimerState {
  let next = state;
  for (;;) {
    const interval = currentRep(next)?.interval;
    if (next.status !== "running" || interval === undefined) return next;
    const endsAt = next.repStartedAt + interval * 1000;
    if (now < endsAt) return next;
    next = advanceRep(next, endsAt);
  }
}

// ---------------------------------------------------------------------------
// Actions

/** Starts the first rep from ready. */
export function start(state: TimerState, now: number): TimerState {
  if (state.status !== "ready") return state;
  return { ...state, status: "running", repStartedAt: now };
}

export function pause(state: TimerState, now: number): TimerState {
  if (state.status !== "running") return state;
  return { ...state, status: "paused", pausedAt: now };
}

/** Carries on from where it was paused: the pause doesn't use up any of the interval. */
export function resume(state: TimerState, now: number): TimerState {
  if (state.status !== "paused") return state;
  const { pausedAt = now, ...rest } = state;
  return {
    ...rest,
    status: "running",
    repStartedAt: state.repStartedAt + (now - pausedAt),
  };
}

/** Ends the current rep now and starts the next. For reps with no interval, which count up until tapped. */
export function nextRep(state: TimerState, now: number): TimerState {
  if (state.status !== "running") return state;
  return advanceRep(state, now);
}

/** Starts the current rep again from zero. A paused timer stays paused, at zero. */
export function restartRep(state: TimerState, now: number): TimerState {
  if (state.status === "running") return { ...state, repStartedAt: now };
  if (state.status === "paused") {
    return { ...state, repStartedAt: now, pausedAt: now };
  }
  return state;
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
    ...withoutPause(state),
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
  return { ...withoutPause(state), status };
}

/** A copy of the state with no pausedAt, for any status other than paused. */
function withoutPause(state: TimerState): TimerState {
  const copy = { ...state };
  delete copy.pausedAt;
  return copy;
}
