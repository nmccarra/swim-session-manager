/**
 * The section runner: the rep being swum, its interval clock in large digits,
 * and what comes next, with the buttons in a card of their own beside or below
 * it and the coaching notes in a card below. Runs one
 * section at a time, stopping on a section complete screen between sections.
 * Space, left and right arrow are shortcuts for start/stop, previous and next
 * section.
 *
 * A session with lanes shows one panel per lane side by side, under the
 * section's name, all driven by one row of controls: every button acts on
 * every lane at the same moment. Each lane rolls over on its own interval, and
 * the section is complete once every lane has finished it.
 *
 * Runner owns the timers (useLanes) and picks what to show; the pieces are in
 * their own files: repView.tsx (with clock.tsx and repDots.tsx),
 * controls.tsx, notes.tsx, sectionComplete.tsx and sessionComplete.tsx.
 */
import {
  nextRep,
  nextSection,
  previousSection,
  restartRep,
  start,
  stop,
} from "../../timer/engine";
import { lanesStatus } from "../../timer/lanes";
import type { TimerState } from "../../timer/types";
import { useBeeps } from "../hooks/useBeeps";
import { useLanes } from "../hooks/useLanes";
import { useShortcuts } from "../hooks/useShortcuts";
import { useWakeLock } from "../hooks/useWakeLock";
import type { RunnerProps } from "../types";
import { Controls } from "./controls";
import { Notes } from "./notes";
import { RepView } from "./repView";
import { SectionComplete } from "./sectionComplete";
import { SessionComplete } from "./sessionComplete";

export function Runner({ timeline, pool }: RunnerProps) {
  const { states, now, act, actOn } = useLanes(timeline.lanes);
  const status = lanesStatus(states);
  // Keep the screen on from Start until the session is complete, including
  // while stopped and between sections, when the coach is talking.
  useWakeLock(status !== "ready" && status !== "sessionComplete");
  useBeeps(states, now);
  useShortcuts({
    " ": () => act(startOrStop),
    ArrowLeft: () => act(previousSection),
    ArrowRight: () => act(nextSection),
  });
  const [first] = states;
  switch (status) {
    case "sectionComplete":
      return <SectionComplete states={states} pool={pool} act={act} />;
    case "sessionComplete":
      return <SessionComplete timeline={timeline.lanes[0]} pool={pool} />;
    default:
      if (states.length === 1) {
        return (
          <>
            <div class={`runner-layout ${status}`}>
              <section class={`runner ${status}`}>
                <RepView state={first} now={now} pool={pool} />
              </section>
              <Controls states={states} act={act} />
            </div>
            <Notes states={states} />
          </>
        );
      }
      return (
        <>
          <div class={`runner-layout ${status} lanes`}>
            <section class={`runner ${status} lanes lanes-${states.length}`}>
              <h2 class="section-name">
                {first.timeline.sections[first.sectionIndex]?.name}
              </h2>
              <div class="lane-panels">
                {states.map((state, lane) => (
                  <RepView
                    key={lane}
                    state={state}
                    now={now}
                    pool={pool}
                    asLane
                    onNextRep={() => actOn(lane, nextRep)}
                  />
                ))}
              </div>
            </section>
            <Controls states={states} act={act} />
          </div>
          <Notes states={states} />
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
