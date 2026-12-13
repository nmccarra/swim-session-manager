/** A list of rep notes, in the notes panel. */
import type { NoteListProps } from "../types";

export function NoteList({ notes }: NoteListProps) {
  return (
    <ul class="rep-notes">
      {notes.map((note, index) => (
        <li key={index}>{note}</li>
      ))}
    </ul>
  );
}
