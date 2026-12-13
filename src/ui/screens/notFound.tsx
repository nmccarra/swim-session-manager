/** The not-found screen. */
import type { NotFoundScreenProps } from "../types";
import { BackLink } from "./shared";

/** Shown for a link to a group or session that doesn't exist. */
export function NotFoundScreen({ message }: NotFoundScreenProps) {
  return (
    <main class="screen not-found">
      <BackLink href="#/" label="Groups" />
      <h1>Not found</h1>
      <p>{message}</p>
    </main>
  );
}
