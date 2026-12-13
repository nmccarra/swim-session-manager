/**
 * The runner's buttons. Each one runs a single engine action through useTimer,
 * which stores the new state so the screen redraws.
 */
import {
  currentRep,
  nextRep,
  nextSection,
  pause,
  previousSection,
  restartRep,
  restartSection,
  resume,
  start,
} from "../../timer/engine";
import type { ControlsProps } from "../types";

export function Controls({ state, act }: ControlsProps) {
  const { status, sectionIndex, timeline } = state;
  const isFirstSection = sectionIndex === 0;
  const isLastSection = sectionIndex === timeline.sections.length - 1;
  const noInterval = currentRep(state)?.interval === undefined;
  return (
    <div class="controls">
      <div class="main-controls">
        {status === "ready" && (
          <button class="primary" type="button" onClick={() => act(start)}>
            Start
          </button>
        )}
        {status === "running" && (
          <button class="primary" type="button" onClick={() => act(pause)}>
            Pause
          </button>
        )}
        {status === "paused" && (
          <button class="primary" type="button" onClick={() => act(resume)}>
            Resume
          </button>
        )}
        {status === "running" && noInterval && (
          <button class="primary" type="button" onClick={() => act(nextRep)}>
            Next rep
          </button>
        )}
      </div>
      <div class="section-controls">
        {status !== "ready" && (
          <>
            <button type="button" onClick={() => act(restartRep)}>
              Restart rep
            </button>
            <button type="button" onClick={() => act(restartSection)}>
              Restart section
            </button>
          </>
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
