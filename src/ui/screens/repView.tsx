/** The rep being swum: section, progress, label, notes, clock and the next rep. */
import { currentRep, nextRepInSection } from "../../timer/engine";
import { formatDistance } from "../format";
import type { RepViewProps } from "../types";
import { Clock } from "./clock";

/** The section, the current rep and its clock, and the next rep. */
export function RepView({ state, now, pool }: RepViewProps) {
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
