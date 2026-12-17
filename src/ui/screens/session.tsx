/** A session's screen: its title, then the section runner. */
import { useMemo } from "preact/hooks";
import { sessionTimeline } from "../../session/timeline";
import { formatDate, formatDistance } from "../format";
import { routeHash } from "../router";
import type { SessionScreenProps } from "../types";
import { Runner } from "./runner";
import { BackLink } from "./shared";

export function SessionScreen({ entry, session }: SessionScreenProps) {
  // One lane until the runner shows lanes side by side (#42).
  const timeline = useMemo(() => sessionTimeline(session).lanes[0], [session]);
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
      <Runner timeline={timeline} pool={session.pool} />
    </main>
  );
}
