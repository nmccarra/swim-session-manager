/**
 * Every session the app knows about, grouped and ordered for the screens.
 *
 * Vite bundles every session file and groups.yaml at build time with
 * import.meta.glob, so the same build works from a web server, a local file
 * or a Claude artifact, none of which can list a folder at run time.
 */
import { fileEntries } from "./files";
import { parseGroupsConfig } from "./groups";
import type { Group, GroupConfig, SessionEntry } from "./types";

/** Loads the bundled session files and groups.yaml and builds the groups. */
export function loadGroups(): { groups: Group[]; errors: string[] } {
  const files = import.meta.glob<string>("/resources/sessions/*/*.{yaml,yml}", {
    query: "?raw",
    import: "default",
    eager: true,
  });
  const configFile = import.meta.glob<string>("/resources/groups.yaml", {
    query: "?raw",
    import: "default",
    eager: true,
  });
  const config = parseGroupsConfig(Object.values(configFile)[0]);
  return {
    groups: buildGroups(config.groups, fileEntries(files)),
    errors: config.errors,
  };
}

/**
 * Puts entries into groups: first the groups in groups.yaml, in its order,
 * then any other group with sessions, alphabetically and named after its
 * folder. Each group's sessions are newest first by session date, ties by
 * title; sessions that didn't parse come last.
 */
export function buildGroups(
  config: readonly GroupConfig[],
  entries: readonly SessionEntry[],
): Group[] {
  const listed = new Set(config.map((group) => group.id));
  const unlisted = [...new Set(entries.map((entry) => entry.group))]
    .filter((id) => !listed.has(id))
    .sort((a, b) => a.localeCompare(b));
  return [
    ...config.map(({ id, name }) => ({ id, name })),
    ...unlisted.map((id) => ({ id, name: id })),
  ].map(({ id, name }) => ({
    id,
    name,
    sessions: entries.filter((entry) => entry.group === id).sort(newestFirst),
  }));
}

function newestFirst(a: SessionEntry, b: SessionEntry): number {
  if (a.sessionDate !== b.sessionDate) {
    if (a.sessionDate === undefined) return 1;
    if (b.sessionDate === undefined) return -1;
    return b.sessionDate.localeCompare(a.sessionDate);
  }
  return a.title.localeCompare(b.title);
}
