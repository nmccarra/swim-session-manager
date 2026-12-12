/**
 * Sessions from the repository: every YAML file in resources/sessions/<group>/.
 * The files themselves are gathered by Vite at build time (see index.ts); this
 * turns their paths and text into SessionEntry values.
 */
import { parseSession } from "../session/parse";
import type { SessionEntry } from "./types";

/** Where a session file can be seen and edited on GitHub. */
export const REPOSITORY_URL =
  "https://github.com/nmccarra/swim-session-manager/blob/main";

/** "/resources/sessions/white/2026-12-04-x.yaml" to its group and id. */
const SESSION_PATH = /\/resources\/sessions\/([^/]+)\/([^/]+)\.ya?ml$/;

/** Turns { path: text } for each session file into entries, parsing each one. */
export function fileEntries(
  files: Record<string, string>,
  today?: Date,
): SessionEntry[] {
  return Object.entries(files).flatMap(([path, text]) => {
    const match = SESSION_PATH.exec(path);
    if (!match) return [];
    const [, group = "", id = ""] = match;
    const result = parseSession(text, today ? { today } : {});
    return [
      {
        group,
        id,
        title: result.ok ? result.session.title : `${id}.yaml`,
        ...(result.ok && { sessionDate: result.session.sessionDate }),
        source: "file",
        link: `${REPOSITORY_URL}${path.slice(path.indexOf("/resources/"))}`,
        result,
      },
    ];
  });
}
