/** A group's screen: its sessions, newest first. */
import { sessionTimeline } from "../../session/timeline";
import type { Group, SessionEntry } from "../../sources/types";
import { el } from "../dom";
import { routeHash } from "../router";
import { backLink, errorList, formatDate, formatDistance } from "./shared";

/** A group's sessions, in the order buildGroups put them (newest first). */
export function groupScreen(group: Group): HTMLElement {
  return el(
    "main",
    { class: "screen group" },
    backLink("#/", "Groups"),
    el("h1", {}, group.name),
    group.sessions.length === 0
      ? el("p", { class: "empty" }, "No sessions in this group yet.")
      : el("ul", { class: "sessions" }, ...group.sessions.map(sessionItem)),
  );
}

/** One session in the list: a link to it, or its errors if it doesn't parse. */
function sessionItem(entry: SessionEntry): HTMLElement {
  if (!entry.result.ok) {
    return el(
      "li",
      { class: "session broken" },
      el("span", { class: "title" }, entry.title),
      el("span", { class: "problem" }, "This session has mistakes:"),
      errorList(entry.result.errors),
      el(
        "a",
        { class: "fix", href: entry.link, target: "_blank", rel: "noopener" },
        entry.source === "notion" ? "Open in Notion" : "Open on GitHub",
      ),
    );
  }
  const { session } = entry.result;
  return el(
    "li",
    { class: "session" },
    el(
      "a",
      {
        href: routeHash({
          screen: "session",
          groupId: entry.group,
          sessionId: entry.id,
        }),
      },
      el("span", { class: "title" }, session.title),
      el(
        "span",
        { class: "meta" },
        `${formatDate(session.sessionDate)} · ${formatDistance(sessionTimeline(session).distance, session.pool)}`,
      ),
      el(
        "span",
        { class: "sections" },
        session.sections.map((section) => section.name).join(", "),
      ),
    ),
  );
}
