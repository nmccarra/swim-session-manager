/** A session's screen, ready to start. */
import { sessionTimeline } from "../../session/timeline";
import type { Session } from "../../session/types";
import type { SessionEntry } from "../../sources/types";
import { el } from "../dom";
import { routeHash } from "../router";
import { backLink, formatDate, formatDistance } from "./shared";

/**
 * A session, ready to start. For now this lists its sections; the section
 * runner (step 7) takes over this screen.
 */
export function sessionScreen(
  entry: SessionEntry,
  session: Session,
): HTMLElement {
  const timeline = sessionTimeline(session);
  return el(
    "main",
    { class: "screen session" },
    backLink(routeHash({ screen: "group", groupId: entry.group }), "Sessions"),
    el("h1", {}, session.title),
    el(
      "p",
      { class: "meta" },
      `${formatDate(session.sessionDate)} · ${formatDistance(timeline.distance, session.pool)}`,
    ),
    el(
      "ol",
      { class: "sections" },
      ...timeline.sections.map((section) =>
        el(
          "li",
          {},
          el("span", { class: "name" }, section.name),
          el(
            "span",
            { class: "distance" },
            formatDistance(section.distance, session.pool),
          ),
        ),
      ),
    ),
  );
}
