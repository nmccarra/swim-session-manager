/** The coaching notes panel, below the runner's main card. */
import { currentRep } from "../../timer/engine";
import type { NotesProps } from "../types";

/**
 * The current rep's notes (the round's, then the set's), then the section's
 * notes under the section's name. With none at all it says so, so the panel
 * never disappears and the layout doesn't jump between reps.
 */
export function Notes({ state }: NotesProps) {
  const section = state.timeline.sections[state.sectionIndex];
  const repNotes = currentRep(state)?.notes ?? [];
  const sectionNotes = section?.notes;
  return (
    <aside class="notes-panel" aria-label="Notes">
      {repNotes.length === 0 && !sectionNotes && (
        <p class="no-notes">No notes provided.</p>
      )}
      {repNotes.length > 0 && (
        <ul class="rep-notes">
          {repNotes.map((note, index) => (
            <li key={index}>{note}</li>
          ))}
        </ul>
      )}
      {sectionNotes && (
        <>
          <h3>{section.name}</h3>
          <p class="section-notes">{sectionNotes}</p>
        </>
      )}
    </aside>
  );
}
