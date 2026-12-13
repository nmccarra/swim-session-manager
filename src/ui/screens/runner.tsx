/**
 * The section runner: the rep being swum, its interval clock in large digits,
 * and what comes next. Runs one section at a time, stopping on a section
 * complete screen between sections. The buttons are in controls.tsx;
 * space, left and right arrow are shortcuts for start/stop, previous and next section.
 *
 * The big number is the time since the rep started, like a pace clock; the
 * time left of the interval is shown smaller underneath, and sets the digits'
 * colour (amber under 10 seconds, red under 3).
 */
import { formatSeconds } from "../../session/time";
import {
  currentRep,
  digitColour,
  elapsedSeconds,
  nextRepInSection,
  nextSection,
  previousSection,
  remainingSeconds,
  restartSection,
  restartRep,
  start,
  stop,
} from "../../timer/engine";
import type { TimerState } from "../../timer/types";
import { formatDistance } from "../format";
import { useShortcuts } from "../hooks/useShortcuts";
import { useTimer } from "../hooks/useTimer";
import type {
  ClockProps,
  RepViewProps,
  RunnerProps,
  SectionCompleteProps,
  SessionCompleteProps,
} from "../types";
import { Controls } from "./controls";

export function Runner({ timeline, pool }: RunnerProps) {
  const { state, now, act } = useTimer(timeline);
  useShortcuts({
    " ": () => act(startOrStop),
    ArrowLeft: () => act(previousSection),
    ArrowRight: () => act(nextSection),
  });
  switch (state.status) {
    case "sectionComplete":
      return <SectionComplete state={state} pool={pool} act={act} />;
    case "sessionComplete":
      return <SessionComplete timeline={timeline} pool={pool} />;
    default:
      return (
        <section class={`runner ${state.status}`}>
          <RepView state={state} now={now} pool={pool} />
          <Controls state={state} act={act} />
        </section>
      );
  }
}

/** Space: starts when ready, stops when running, and starts the rep again from zero when stopped. */
function startOrStop(state: TimerState, now: number): TimerState {
  switch (state.status) {
    case "ready":
      return start(state, now);
    case "running":
      return stop(state, now);
    case "stopped":
      return restartRep(state, now);
    default:
      return state;
  }
}

/** The section, the current rep and its clock, and the next rep. */
function RepView({ state, now, pool }: RepViewProps) {
  const section = state.timeline.sections[state.sectionIndex];
  const rep = currentRep(state);
  if (!section || !rep) return null;
  const next = nextRepInSection(state);
  return (
    <>
      <header class="progress">
        <span class="section-name">{section.name}</span>
        <span class="rep-count">
          Rep {state.repIndex + 1} of {section.reps.length}
        </span>
      </header>
      {rep.round && <p class="round">{rep.round}</p>}
      <p class="label">{rep.label}</p>
      {rep.notes.length > 0 && (
        <ul class="notes">
          {rep.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <Clock state={state} now={now} />
      <p class="next">
        {next
          ? `Next: ${next.label}`
          : `Last rep of ${section.name} (${formatDistance(section.distance, pool)})`}
      </p>
    </>
  );
}

/**
 * The large digits. With an interval: time since the send-off, coloured by
 * the time left, which is shown underneath. Without one: a plain count-up.
 */
function Clock({ state, now }: ClockProps) {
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

/** Shown between sections: what was swum, and what's next. */
function SectionComplete({ state, pool, act }: SectionCompleteProps) {
  const { sections } = state.timeline;
  const done = sections[state.sectionIndex];
  const next = sections[state.sectionIndex + 1];
  if (!done || !next) return null;
  return (
    <section class="runner complete">
      <h2>{done.name} complete</h2>
      <p class="summary">
        {done.reps.length} reps · {formatDistance(done.distance, pool)}
      </p>
      <p class="next">
        Next: {next.name} ({formatDistance(next.distance, pool)})
      </p>
      <div class="controls">
        <button class="primary" type="button" onClick={() => act(nextSection)}>
          Start {next.name}
        </button>
        <button type="button" onClick={() => act(restartSection)}>
          Repeat {done.name}
        </button>
      </div>
    </section>
  );
}

function SessionComplete({ timeline, pool }: SessionCompleteProps) {
  return (
    <section class="runner complete">
      <h2>Session complete</h2>
      <p class="summary">
        {timeline.sections.length} sections ·{" "}
        {formatDistance(timeline.distance, pool)}
      </p>
    </section>
  );
}
