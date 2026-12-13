/** The screen at the end of a session. */
import { formatDistance } from "../format";
import type { SessionCompleteProps } from "../types";

/** Shown after the last section: how much was swum. */
export function SessionComplete({ timeline, pool }: SessionCompleteProps) {
  return (
    <section class="runner complete">
      <h2>Session complete</h2>
      <p class="summary">
        {timeline.sections.length} sections ·{" "}
        {formatDistance(timeline.distance, pool)}
      </p>
    </section>
  );
}
