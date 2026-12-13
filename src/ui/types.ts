/** The types the screens work with. */
import type { Session } from "../session/types";
import type { Group, SessionEntry } from "../sources/types";

/** Which screen to show, read from the URL hash. */
export type Route =
  | { screen: "home" }
  | { screen: "group"; groupId: string }
  | { screen: "session"; groupId: string; sessionId: string };

/** Everything the screens show, loaded once when the app starts. */
export interface AppData {
  groups: Group[];
  /** Problems with resources/groups.yaml, shown on the home screen. */
  errors: string[];
}

// ---------------------------------------------------------------------------
// Component props

export interface AppProps {
  data: AppData;
}

export interface ScreenProps {
  route: Route;
  data: AppData;
}

export interface HomeScreenProps {
  groups: Group[];
  /** Problems with resources/groups.yaml. */
  errors: string[];
}

export interface GroupScreenProps {
  group: Group;
}

export interface SessionItemProps {
  entry: SessionEntry;
}

export interface SessionScreenProps {
  entry: SessionEntry;
  session: Session;
}

export interface NotFoundScreenProps {
  message: string;
}

export interface BackLinkProps {
  /** Where the link goes, such as "#/". */
  href: string;
  /** The screen it goes back to, such as "Groups". */
  label: string;
}

export interface ErrorListProps {
  errors: string[];
}
