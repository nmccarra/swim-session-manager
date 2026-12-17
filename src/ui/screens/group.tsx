/** A group's screen: its sessions, newest first. */
import { sessionTimeline } from "../../session/timeline";
import { formatDate, formatDistance } from "../format";
import { routeHash } from "../router";
import type { GroupScreenProps, SessionItemProps } from "../types";
import { BackLink, ErrorList } from "./shared";

/** A group's sessions, in the order buildGroups put them (newest first). */
export function GroupScreen({ group }: GroupScreenProps) {
  return (
    <main class="screen group">
      <BackLink href="#/" label="Groups" />
      <h1>{group.name}</h1>
      {group.sessions.length === 0 ? (
        <p class="empty">No sessions in this group yet.</p>
      ) : (
        <ul class="sessions">
          {group.sessions.map((entry) => (
            <SessionItem key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </main>
  );
}

/** One session in the list: a link to it, or its errors if it doesn't parse. */
function SessionItem({ entry }: SessionItemProps) {
  if (!entry.result.ok) {
    return (
      <li class="session broken">
        <span class="title">{entry.title}</span>
        <span class="problem">This session has mistakes:</span>
        <ErrorList errors={entry.result.errors} />
        <a class="fix" href={entry.link} target="_blank" rel="noopener">
          {entry.source === "notion" ? "Open in Notion" : "Open on GitHub"}
        </a>
      </li>
    );
  }
  const { session } = entry.result;
  const distance = formatDistance(
    sessionTimeline(session).lanes[0].distance,
    session.pool,
  );
  return (
    <li class="session">
      <a
        href={routeHash({
          screen: "session",
          groupId: entry.group,
          sessionId: entry.id,
        })}
      >
        <span class="title">{session.title}</span>
        <span class="meta">
          {formatDate(session.sessionDate)} · {distance}
        </span>
        <span class="sections">
          {session.sections.map((section) => section.name).join(", ")}
        </span>
      </a>
    </li>
  );
}
