/** The coaching notes panel, below the runner's main card. */
import { currentRep } from "../../timer/engine";
import { isFinished } from "../../timer/lanes";
import type { NotesProps } from "../types";

/**
 * The current rep's notes (the round's, then the set's), then the section's
 * notes under the section's name. With none at all it says so, so the panel
 * never disappears and the layout doesn't jump between reps.
 *
 * With lanes there is still one panel. Rep notes that every lane shares are
 * listed once; when they differ, each lane's are listed under its name. A
 * lane that has finished its section has none.
 */
export function Notes({ states }: NotesProps) {
  const [first] = states;
  const section = first?.timeline.sections[first.sectionIndex];
  const sectionNotes = section?.notes;
  const lanes = states
    .filter((state) => !isFinished(state))
    .map((state) => ({
      name: state.timeline.name,
      notes: currentRep(state)?.notes ?? [],
    }));
  const shared = lanes.every(
    (lane) => lane.notes.join("\n") === lanes[0]?.notes.join("\n"),
  );
  const anyRepNotes = lanes.some((lane) => lane.notes.length > 0);
  return (
    <aside class="notes-panel" aria-label="Notes">
      {!anyRepNotes && !sectionNotes && (
        <p class="no-notes">No notes provided.</p>
      )}
      {anyRepNotes && shared && <NoteList notes={lanes[0]?.notes ?? []} />}
      {anyRepNotes &&
        !shared &&
        lanes
          .filter((lane) => lane.notes.length > 0)
          .map((lane) => (
            <div class="lane-notes" key={lane.name}>
              <h3>{lane.name}</h3>
              <NoteList notes={lane.notes} />
            </div>
          ))}
      {section && sectionNotes && (
        <>
          <h3>{section.name}</h3>
          <p class="section-notes">{sectionNotes}</p>
        </>
      )}
    </aside>
  );
}

function NoteList({ notes }: { notes: string[] }) {
  return (
    <ul class="rep-notes">
      {notes.map((note, index) => (
        <li key={index}>{note}</li>
      ))}
    </ul>
  );
}
