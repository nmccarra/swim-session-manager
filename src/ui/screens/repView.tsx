/**
 * The rep being swum: progress circles, label, clock and the next rep.
 *
 * In a session with one lane it is headed with the section's name. With
 * lanes, the runner shows one per lane side by side, each headed with the
 * lane's name, and a lane on a rep with no interval gets its own Next rep
 * button, since lanes reach those reps at different times. A lane that has
 * finished its section shows full circles and a dimmed 0:00 until the others
 * finish.
 */
import { currentRep, nextRepInSection } from "../../timer/engine";
import { isFinished } from "../../timer/lanes";
import { formatDistance } from "../format";
import type { RepViewProps } from "../types";
import { Clock } from "./clock";
import { RepDots } from "./repDots";

export function RepView({ state, now, pool, asLane, onNextRep }: RepViewProps) {
  const section = state.timeline.sections[state.sectionIndex];
  const rep = currentRep(state);
  if (!section || !rep) return null;
  const finished = isFinished(state);
  const next = nextRepInSection(state);
  // In rounds, the green circles count the reps of one round; otherwise the reps of the section.
  const repsShown = rep.round?.repsPerRound ?? section.reps.length;
  const repNumber = rep.round?.repInRound ?? state.repIndex + 1;
  const heading = asLane ? (state.timeline.name ?? "") : section.name;
  return (
    <div class={`rep${asLane ? " lane" : ""}${finished ? " finished" : ""}`}>
      <header class="progress">
        <span class={asLane ? "lane-name" : "section-name"}>{heading}</span>
        <RepDots
          total={repsShown}
          done={finished ? repsShown : repNumber - 1}
          colour="green"
          label={
            finished
              ? `${repsShown} reps done`
              : `Rep ${repNumber} of ${repsShown}`
          }
        />
        {rep.round && (
          <RepDots
            total={rep.round.total}
            done={finished ? rep.round.total : rep.round.number - 1}
            colour="purple"
            label={
              finished
                ? `${rep.round.total} rounds done`
                : `Round ${rep.round.number} of ${rep.round.total}`
            }
          />
        )}
      </header>
      <p class="label">{rep.label}</p>
      <Clock state={state} now={now} />
      {asLane &&
        onNextRep &&
        state.status === "running" &&
        rep.interval === undefined && (
          <button class="lane-next-rep" type="button" onClick={onNextRep}>
            Next rep
          </button>
        )}
      {!finished && (
        <p class="next">
          {next
            ? `Next: ${next.label}`
            : `Last rep of ${section.name} (${formatDistance(section.distance, pool)})`}
        </p>
      )}
    </div>
  );
}
