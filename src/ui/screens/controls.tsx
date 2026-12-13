/**
 * The runner's buttons, in a card of their own. Each one runs a single engine action through useTimer,
 * which stores the new state so the screen redraws.
 *
 * Stop freezes the clock. There is no resume: from stopped, the coach picks
 * restart rep, restart section, skip rep, or another section, and it starts
 * straight away. Skip rep is greyed out on a section's last rep, so a section
 * can't be ended by accident.
 *
 * With lanes, every button acts on every lane at the same moment, and Skip
 * rep is greyed out once any lane is on its last rep. Next rep, for reps with
 * no interval, is in each lane's own panel instead (repView.tsx).
 */
import {
  currentRep,
  nextRep,
  nextRepInSection,
  nextSection,
  previousSection,
  restartRep,
  restartSection,
  skipRep,
  start,
  stop,
} from "../../timer/engine";
import { lanesStatus } from "../../timer/lanes";
import type { ControlsProps } from "../types";

export function Controls({ states, act }: ControlsProps) {
  const [first] = states;
  if (!first) return null;
  const status = lanesStatus(states);
  // Sections are shared, so any lane says where the session is.
  const { sectionIndex, timeline } = first;
  const isFirstSection = sectionIndex === 0;
  const isLastSection = sectionIndex === timeline.sections.length - 1;
  const oneLane = states.length === 1;
  const noInterval = currentRep(first)?.interval === undefined;
  const isLastRep = states.some(
    (state) => nextRepInSection(state) === undefined,
  );
  return (
    <div class="controls controls-card">
      <div class="main-controls">
        {status === "ready" && (
          <button class="primary" type="button" onClick={() => act(start)}>
            Start
          </button>
        )}
        {status === "running" && (
          <button class="primary stop" type="button" onClick={() => act(stop)}>
            Stop
          </button>
        )}
        {status === "stopped" && (
          <button class="primary" type="button" onClick={() => act(restartRep)}>
            Restart rep
          </button>
        )}
        {status === "running" && oneLane && noInterval && (
          <button class="primary" type="button" onClick={() => act(nextRep)}>
            Next rep
          </button>
        )}
      </div>
      <div class="section-controls">
        {status === "running" && (
          <button type="button" onClick={() => act(restartRep)}>
            Restart rep
          </button>
        )}
        {status !== "ready" && (
          <button
            type="button"
            disabled={isLastRep}
            onClick={() => act(skipRep)}
          >
            Skip rep
          </button>
        )}
        {status !== "ready" && (
          <button type="button" onClick={() => act(restartSection)}>
            Restart section
          </button>
        )}
        <button
          type="button"
          disabled={isFirstSection}
          onClick={() => act(previousSection)}
        >
          ‹ Previous section
        </button>
        <button type="button" onClick={() => act(nextSection)}>
          {isLastSection ? "End session" : "Next section ›"}
        </button>
      </div>
    </div>
  );
}
