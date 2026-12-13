/** The home screen: one large button per group. */
import type { Group } from "../../sources/types";
import { el } from "../dom";
import { routeHash } from "../router";
import { errorList } from "./shared";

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

function sessionCount(group: Group): string {
  const count = group.sessions.length;
  return count === 1 ? "1 session" : `${count} sessions`;
}
