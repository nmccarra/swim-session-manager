/** The screen between sections. */
import { nextSection, restartSection } from "../../timer/engine";
import { formatDistance } from "../format";
import type { SectionCompleteProps } from "../types";

/** Shown between sections: what was swum, and what's next. */
export function SectionComplete({ state, pool, act }: SectionCompleteProps) {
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
