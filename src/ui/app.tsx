/**
 * The app: shows the screen the URL hash names, and the next one whenever the
 * hash changes (a link tapped, or the browser's back button).
 */
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { parseRoute } from "./router";
import { GroupScreen } from "./screens/group";
import { HomeScreen } from "./screens/home";
import { NotFoundScreen } from "./screens/notFound";
import { SessionScreen } from "./screens/session";
import type { AppData, AppProps, ScreenProps } from "./types";

/** Draws the app into `root`. Called once, by main.ts. */
export function startApp(root: HTMLElement, data: AppData): void {
  render(<App data={data} />, root);
}

export function App({ data }: AppProps) {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const follow = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo?.(0, 0);
    };
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  return <Screen route={route} data={data} />;
}

/** The screen for a route: a group or session that doesn't exist is Not found. */
export function Screen({ route, data }: ScreenProps) {
  if (route.screen === "home") {
    return <HomeScreen groups={data.groups} errors={data.errors} />;
  }
  const group = data.groups.find((g) => g.id === route.groupId);
  if (!group) {
    return (
      <NotFoundScreen
        message={`There is no group called "${route.groupId}".`}
      />
    );
  }
  if (route.screen === "group") return <GroupScreen group={group} />;
  const entry = group.sessions.find((s) => s.id === route.sessionId);
  if (!entry) {
    return (
      <NotFoundScreen
        message={`${group.name} has no session called "${route.sessionId}".`}
      />
    );
  }
  if (!entry.result.ok) return <GroupScreen group={group} />;
  return <SessionScreen entry={entry} session={entry.result.session} />;
}
