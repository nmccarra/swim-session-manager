/**
 * The list screens. Each takes the data it shows and returns an element; none
 * of them reads files, the clock or the URL, so tests can render them with
 * any data.
 */
import { sessionTimeline } from "../session/timeline";
import type { Session } from "../session/types";
import type { Group, SessionEntry } from "../sources/types";
import { el } from "./dom";
import { routeHash } from "./router";

export const APP_TITLE = "Swim Session Manager";

/** The groups, one large button each, with how many sessions they hold. */
export function homeScreen(groups: Group[], errors: string[]): HTMLElement {
  return el(
    "main",
    { class: "screen home" },
    el("h1", {}, APP_TITLE),
    errors.length > 0 && errorList(errors),
    groups.length === 0
      ? el("p", { class: "empty" }, "No groups yet.")
      : el(
          "nav",
          { class: "groups" },
          ...groups.map((group) =>
            el(
              "a",
              {
                class: "group",
                href: routeHash({ screen: "group", groupId: group.id }),
              },
              el("span", { class: "name" }, group.name),
              el("span", { class: "count" }, sessionCount(group)),
            ),
          ),
        ),
  );
}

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

/** Shown for a link to a group or session that doesn't exist. */
export function notFoundScreen(message: string): HTMLElement {
  return el(
    "main",
    { class: "screen not-found" },
    backLink("#/", "Groups"),
    el("h1", {}, "Not found"),
    el("p", {}, message),
  );
}

// ---------------------------------------------------------------------------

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

function backLink(href: string, label: string): HTMLElement {
  return el("a", { class: "back", href }, `‹ ${label}`);
}

function errorList(errors: string[]): HTMLElement {
  return el(
    "ul",
    { class: "errors" },
    ...errors.map((error) => el("li", {}, error)),
  );
}

function sessionCount(group: Group): string {
  const count = group.sessions.length;
  return count === 1 ? "1 session" : `${count} sessions`;
}

/**
 * "2026-12-04" to "Fri 4 Dec 2026". Read as UTC, so the day never shifts with
 * the time zone, and put together from its parts, because browsers differ on
 * the punctuation in between.
 */
export function formatDate(date: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).formatToParts(new Date(`${date}T00:00:00Z`));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")} ${part("year")}`;
}

/** 1850 in a "25m" pool to "1,850m"; yards for a pool such as "25y" or "25yd". */
export function formatDistance(distance: number, pool?: string): string {
  const unit = pool !== undefined && /y(d|ds)?$/i.test(pool) ? "yd" : "m";
  return `${distance.toLocaleString("en-GB")}${unit}`;
}
