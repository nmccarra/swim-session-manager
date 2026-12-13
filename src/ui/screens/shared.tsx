/** Pieces used by more than one screen. */
import type { BackLinkProps, ErrorListProps } from "../types";

/** The "‹ Groups" style link at the top of a screen, back to the one above it. */
export function BackLink({ href, label }: BackLinkProps) {
  return (
    <a class="back" href={href}>
      ‹ {label}
    </a>
  );
}

/** A list of problems, such as a session file's mistakes, shown in red. */
export function ErrorList({ errors }: ErrorListProps) {
  return (
    <ul class="errors">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}
