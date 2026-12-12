/** The types the screens work with. */
import type { Group } from "../sources/types";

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
