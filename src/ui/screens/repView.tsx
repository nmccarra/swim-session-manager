/** The rep being swum: section, progress circles, label, notes, clock and the next rep. */
import { currentRep, nextRepInSection } from "../../timer/engine";
import { formatDistance } from "../format";
import type { RepViewProps } from "../types";
import { Clock } from "./clock";
import { RepDots } from "./repDots";

/** The section, the current rep and its clock, and the next rep. */
export function RepView({ state, now, pool }: RepViewProps) {
  const section = state.timeline.sections[state.sectionIndex];
  const rep = currentRep(state);
  if (!section || !rep) return null;
  const next = nextRepInSection(state);
  // In rounds, the green circles count the reps of one round; otherwise the reps of the section.
  const repsShown = rep.round?.repsPerRound ?? section.reps.length;
  const repNumber = rep.round?.repInRound ?? state.repIndex + 1;
  return (
    <>
      <header class="progress">
        <span class="section-name">{section.name}</span>
        <RepDots
          total={repsShown}
          done={repNumber - 1}
          colour="green"
          label={`Rep ${repNumber} of ${repsShown}`}
        />
        {rep.round && (
          <RepDots
            total={rep.round.total}
            done={rep.round.number - 1}
            colour="purple"
            label={`Round ${rep.round.number} of ${rep.round.total}`}
          />
        )}
      </header>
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
