/**
 * The runner's buttons. Each one runs a single engine action through useTimer,
 * which stores the new state so the screen redraws.
 *
 * Stop freezes the clock. There is no resume: from stopped, the coach picks
 * restart rep, restart section, skip rep, or another section, and it starts
 * straight away. Skip rep is greyed out on a section's last rep, so a section
 * can't be ended by accident. The last row turns the 3, 2, 1 beeps on and off.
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
import type { ControlsProps } from "../types";

export function Controls({ state, act, muted, toggleMuted }: ControlsProps) {
  const { status, sectionIndex, timeline } = state;
  const isFirstSection = sectionIndex === 0;
  const isLastSection = sectionIndex === timeline.sections.length - 1;
  const noInterval = currentRep(state)?.interval === undefined;
  const isLastRep = nextRepInSection(state) === undefined;
  return (
    <div class="controls">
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
        {status === "running" && noInterval && (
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
      <div class="sound-controls">
        <button type="button" aria-pressed={!muted} onClick={toggleMuted}>
          {muted ? "Beeps off" : "Beeps on"}
        </button>
      </div>
    </div>
  );
}
