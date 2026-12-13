/**
 * The section runner: the rep being swum, its interval clock in large digits,
 * and what comes next, with the coaching notes in a panel below. Runs one section at a time, stopping on a section
 * complete screen between sections. Space, left and right arrow are
 * shortcuts for start/stop, previous and next section.
 *
 * Runner owns the timer (useTimer) and picks what to show; the pieces are in
 * their own files: repView.tsx (with clock.tsx and repDots.tsx),
 * controls.tsx, notes.tsx, sectionComplete.tsx and sessionComplete.tsx.
 */
import {
  nextSection,
  previousSection,
  restartRep,
  start,
  stop,
} from "../../timer/engine";
import type { TimerState } from "../../timer/types";
import { useBeeps } from "../hooks/useBeeps";
import { useMuted } from "../hooks/useMuted";
import { useShortcuts } from "../hooks/useShortcuts";
import { useTimer } from "../hooks/useTimer";
import { useWakeLock } from "../hooks/useWakeLock";
import type { RunnerProps } from "../types";
import { Controls } from "./controls";
import { Notes } from "./notes";
import { RepView } from "./repView";
import { SectionComplete } from "./sectionComplete";
import { SessionComplete } from "./sessionComplete";

export function Runner({ timeline, pool }: RunnerProps) {
  const { state, now, act } = useTimer(timeline);
  // Keep the screen on from Start until the session is complete, including
  // while stopped and between sections, when the coach is talking.
  useWakeLock(state.status !== "ready" && state.status !== "sessionComplete");
  const [muted, toggleMuted] = useMuted();
  useBeeps(state, now, muted);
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
        <>
          <section class={`runner ${state.status}`}>
            <RepView state={state} now={now} pool={pool} />
            <Controls
              state={state}
              act={act}
              muted={muted}
              toggleMuted={toggleMuted}
            />
          </section>
          <Notes state={state} />
        </>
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
