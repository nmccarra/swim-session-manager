/** The screen between sections. */
import { swims } from "../../session/timeline";
import { nextSection, restartSection } from "../../timer/engine";
import { formatDistance } from "../format";
import type { SectionCompleteProps } from "../types";

/** Shown between sections, once every lane has finished: what was swum, and what's next. */
export function SectionComplete({ states, pool, act }: SectionCompleteProps) {
  const [first] = states;
  if (!first) return null;
  const done = first.timeline.sections[first.sectionIndex];
  const next = first.timeline.sections[first.sectionIndex + 1];
  if (!done || !next) return null;
  /** "8 reps · 600m", or "Lane 1: 8 reps · 600m" with lanes. */
  const summary = states.map((state) => {
    const section = state.timeline.sections[state.sectionIndex];
    const text = `${swims(section?.reps ?? []).length} reps · ${formatDistance(section?.distance ?? 0, pool)}`;
    return state.timeline.name ? `${state.timeline.name}: ${text}` : text;
  });
  const nextDistances = states
    .map((state) =>
      formatDistance(
        state.timeline.sections[state.sectionIndex + 1]?.distance ?? 0,
        pool,
      ),
    )
    .join(" / ");
  return (
    <section class="runner complete">
      <h2>{done.name} complete</h2>
      {summary.map((line) => (
        <p class="summary" key={line}>
          {line}
        </p>
      ))}
      <p class="next">
        Next: {next.name} ({nextDistances})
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
