/**
 * Shows the screen the URL hash names, and the next one whenever the hash
 * changes (a link tapped, or the browser's back button).
 */
import { parseRoute } from "./router";
import { groupScreen } from "./screens/group";
import { homeScreen } from "./screens/home";
import { notFoundScreen } from "./screens/notFound";
import { sessionScreen } from "./screens/session";
import type { AppData, Route } from "./types";

export function startApp(root: HTMLElement, data: AppData): void {
  const show = () => {
    root.replaceChildren(screenFor(parseRoute(window.location.hash), data));
    window.scrollTo?.(0, 0);
  };
  window.addEventListener("hashchange", show);
  show();
}

export function screenFor(route: Route, data: AppData): HTMLElement {
  if (route.screen === "home") return homeScreen(data.groups, data.errors);
  const group = data.groups.find((g) => g.id === route.groupId);
  if (!group) {
    return notFoundScreen(`There is no group called "${route.groupId}".`);
  }
  if (route.screen === "group") return groupScreen(group);
  const entry = group.sessions.find((s) => s.id === route.sessionId);
  if (!entry) {
    return notFoundScreen(
      `${group.name} has no session called "${route.sessionId}".`,
    );
  }
  if (!entry.result.ok) return groupScreen(group);
  return sessionScreen(entry, entry.result.session);
}
