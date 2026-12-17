/**
 * The rep being swum: progress circles, label, clock and the next rep.
 *
 * In a session with one lane it is headed with the section's name. With
 * lanes, the runner shows one per lane side by side, each headed with the
 * lane's name. A lane that has finished its section shows full circles and a
 * dimmed 0:00 until the others finish.
 *
 * A rest counts down like a rep, but isn't one: it has no circle, and the
 * circles show what has been swum so far.
 */
import { swims } from "../../session/timeline";
import { currentRep, nextRepInSection } from "../../timer/engine";
import { isFinished } from "../../timer/lanes";
import { formatDistance } from "../format";
import type { RepViewProps } from "../types";
import { Clock } from "./clock";
import { RepDots } from "./repDots";

export function RepView({ state, now, pool, asLane }: RepViewProps) {
  const section = state.timeline.sections[state.sectionIndex];
  const rep = currentRep(state);
  if (!section || !rep) return null;
  const finished = isFinished(state);
  const next = nextRepInSection(state);
  // In rounds, the green circles count the reps of one round; otherwise the reps of the section.
  const repsShown = rep.round?.repsPerRound ?? swims(section.reps).length;
  // The swim on screen; during a rest, the one just finished.
  const repNumber =
    rep.round?.repInRound ??
    swims(section.reps.slice(0, state.repIndex + 1)).length;
  const resting = rep.rest === true && !finished;
  const repsDone = finished ? repsShown : resting ? repNumber : repNumber - 1;
  // Rest after a round's last rep: that round is done too.
  const roundDone = resting && repNumber === repsShown;
  const heading = asLane ? (state.timeline.name ?? "") : section.name;
  return (
    <div
      class={`rep${asLane ? " lane" : ""}${finished ? " finished" : ""}${resting ? " resting" : ""}`}
    >
      <header class="progress">
        <span class={asLane ? "lane-name" : "section-name"}>{heading}</span>
        <RepDots
          total={repsShown}
          done={repsDone}
          resting={resting}
          colour="green"
          label={
            finished
              ? `${repsShown} reps done`
              : resting
                ? `${repsDone} of ${repsShown} reps done`
                : `Rep ${repNumber} of ${repsShown}`
          }
        />
        {rep.round && (
          <RepDots
            total={rep.round.total}
            done={
              finished
                ? rep.round.total
                : roundDone
                  ? rep.round.number
                  : rep.round.number - 1
            }
            resting={roundDone}
            colour="purple"
            label={
              finished
                ? `${rep.round.total} rounds done`
                : roundDone
                  ? `${rep.round.number} of ${rep.round.total} rounds done`
                  : `Round ${rep.round.number} of ${rep.round.total}`
            }
          />
        )}
      </header>
      <p class="label">{rep.label}</p>
      <Clock state={state} now={now} />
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
