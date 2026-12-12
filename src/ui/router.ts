/**
 * The current screen lives in the URL hash, so a refresh or a launch from the
 * home screen icon returns to the same place:
 *   #/                              home: the groups
 *   #/white                         a group's sessions
 *   #/white/2026-12-04-100-free     a session
 */
import type { Route } from "./types";

export function parseRoute(hash: string): Route {
  const [groupId, sessionId] = hash
    .replace(/^#\/?/, "")
    .split("/")
    .filter((part) => part !== "")
    .map(decodeURIComponent);
  if (groupId === undefined) return { screen: "home" };
  if (sessionId === undefined) return { screen: "group", groupId };
  return { screen: "session", groupId, sessionId };
}

export function routeHash(route: Route): string {
  switch (route.screen) {
    case "home":
      return "#/";
    case "group":
      return `#/${encodeURIComponent(route.groupId)}`;
    case "session":
      return `#/${encodeURIComponent(route.groupId)}/${encodeURIComponent(route.sessionId)}`;
  }
}
