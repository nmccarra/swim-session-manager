/** A session's screen, ready to start. */
import { sessionTimeline } from "../../session/timeline";
import { formatDate, formatDistance } from "../format";
import { routeHash } from "../router";
import type { SessionScreenProps } from "../types";
import { BackLink } from "./shared";

/**
 * A session, ready to start. For now this lists its sections; the section
 * runner (step 7) takes over this screen.
 */
export function SessionScreen({ entry, session }: SessionScreenProps) {
  const timeline = sessionTimeline(session);
  return (
    <main class="screen session">
      <BackLink
        href={routeHash({ screen: "group", groupId: entry.group })}
        label="Sessions"
      />
      <h1>{session.title}</h1>
      <p class="meta">
        {formatDate(session.sessionDate)} ·{" "}
        {formatDistance(timeline.distance, session.pool)}
      </p>
      <ol class="sections">
        {timeline.sections.map((section) => (
          <li key={section.name}>
            <span class="name">{section.name}</span>
            <span class="distance">
              {formatDistance(section.distance, session.pool)}
            </span>
          </li>
        ))}
      </ol>
    </main>
  );
}
