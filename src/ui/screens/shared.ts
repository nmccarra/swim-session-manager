/** Pieces and formatting used by more than one screen. */
import { el } from "../dom";

/** The "‹ Groups" style link at the top of a screen, back to the one above it. */
export function backLink(href: string, label: string): HTMLElement {
  return el("a", { class: "back", href }, `‹ ${label}`);
}

/** A list of problems, such as a session file's mistakes, shown in red. */
export function errorList(errors: string[]): HTMLElement {
  return el(
    "ul",
    { class: "errors" },
    ...errors.map((error) => el("li", {}, error)),
  );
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
