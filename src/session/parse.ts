/**
 * Turns the YAML text of a session file into a Session, or into the list of
 * errors validate.ts found in it.
 *
 * 1. The yaml package reads the text. Syntax errors stop here.
 * 2. validateSession checks the document (see validate.ts).
 * 3. session_date falls back to the file name's date, then to today, and the
 *    checked file is converted to the Session the app uses, with intervals in
 *    seconds.
 */
import { LineCounter, parseDocument } from "yaml";
import { parseInterval } from "./time";
import type { Round, Session, SetEntry, SetItem } from "./types";
import {
  isDate,
  validateSession,
  type RawEntry,
  type RawSession,
  type RawSet,
} from "./validate";

export type ParseResult =
  { ok: true; session: Session } | { ok: false; errors: string[] };

export interface ParseOptions {
  /** The file's name, such as "2026-12-04-100-free-race-pace.yaml". Its date prefix stands in for a missing session_date. */
  fileName?: string;
  /** The date used when neither session_date nor the file name gives one. Defaults to today, in local time. */
  today?: Date;
}

export function parseSession(
  yamlText: string,
  options: ParseOptions = {},
): ParseResult {
  const lines = new LineCounter();
  const doc = parseDocument(yamlText, { lineCounter: lines });
  if (doc.errors.length > 0) {
    return {
      ok: false,
      errors: doc.errors.map((error) => error.message.split("\n")[0] ?? ""),
    };
  }

  const validated = validateSession(doc, lines);
  if (!validated.ok) return validated;

  const sessionDate =
    validated.raw.session_date ??
    dateFromFileName(options.fileName) ??
    localDate(options.today ?? new Date());
  return { ok: true, session: toSession(validated.raw, sessionDate) };
}

/** The date at the start of a file name such as "2026-12-04-100-free.yaml", if it is a real date. */
function dateFromFileName(fileName: string | undefined): string | undefined {
  const prefix = fileName?.split("/").pop()?.slice(0, 10);
  return prefix !== undefined && isDate(prefix) ? prefix : undefined;
}

/** "YYYY-MM-DD" for a date in local time, so late evening doesn't become tomorrow. */
function localDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// ---------------------------------------------------------------------------
// Conversion: the checked YAML shape to the Session the app uses.

function toSession(raw: RawSession, sessionDate: string): Session {
  return {
    title: raw.title,
    sessionDate,
    sections: raw.sections.map((section) => ({
      name: section.name,
      sets: section.sets.map(toEntry),
      ...(section.notes !== undefined && { notes: section.notes }),
    })),
    ...(raw.pool !== undefined && { pool: raw.pool }),
    ...(raw.start !== undefined && { start: raw.start }),
  };
}

function toEntry(raw: RawEntry): SetEntry {
  if ("rounds" in raw) {
    const round: Round = {
      kind: "round",
      rounds: raw.rounds,
      sets: raw.sets.map(toSetItem),
      ...(raw.notes !== undefined && { notes: raw.notes }),
    };
    return round;
  }
  return toSetItem(raw);
}

function toSetItem(raw: RawSet): SetItem {
  return {
    kind: "set",
    reps: raw.reps,
    distance: raw.distance,
    description: raw.description,
    ...(raw.stroke !== undefined && { stroke: raw.stroke }),
    ...(raw.interval !== undefined && {
      interval: parseInterval(raw.interval),
    }),
    ...(raw.notes !== undefined && { notes: raw.notes }),
  };
}
