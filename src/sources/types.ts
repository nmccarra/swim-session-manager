/**
 * The types the session sources work with. Screens only see SessionEntry and
 * Group, so a new source (such as Notion) can be added without changing them.
 */
import type { Session } from "../session/types";

/** Where a session came from. */
export type SessionSource = "file" | "notion";

/** One session as the screens list it, whichever source it came from. */
export interface SessionEntry {
  /** The group's id, such as "white": its folder name under resources/sessions. */
  group: string;
  /** Unique within the group, such as "2026-12-04-100-free-race-pace". Used in the URL. */
  id: string;
  /** The session's title, or the file name when the file doesn't parse. */
  title: string;
  /** The day the session is scheduled, "YYYY-MM-DD". Absent when the file doesn't parse. */
  sessionDate?: string;
  source: SessionSource;
  /** Where to see or fix the original, such as the file on GitHub. */
  link: string;
  /** The parsed session, or the errors that stopped it parsing. */
  result: { ok: true; session: Session } | { ok: false; errors: string[] };
}

/** A group's settings from resources/groups.yaml. */
export interface GroupConfig {
  /** Matches the group's folder name under resources/sessions. */
  id: string;
  /** Shown on the home screen, such as "White squad". */
  name: string;
  /** The group's Notion database, as a link or a 32-character ID. Used from step 11. */
  notion?: string;
}

/** resources/groups.yaml once read: the groups it lists, and anything wrong with it. */
export interface GroupsConfig {
  groups: GroupConfig[];
  errors: string[];
}

/** A group as the home screen shows it, with its sessions newest first. */
export interface Group {
  id: string;
  name: string;
  sessions: SessionEntry[];
}
