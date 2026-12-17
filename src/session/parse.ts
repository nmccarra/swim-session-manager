/**
 * Turns the YAML text of a session file into a Session, or into the list of
 * errors validate.ts found in it.
 *
 * 1. The yaml package reads the text. Syntax errors stop here.
 * 2. validateSession checks the document (see validate.ts).
 * 3. A missing session_date becomes today, and the checked file is converted
 *    to the Session the app uses, with intervals and rests in seconds.
 */
import { LineCounter, parseDocument } from "yaml";
import { parseInterval } from "./time";
import type {
  Round,
  RoundOverride,
  Section,
  Session,
  SetEntry,
  SetItem,
  SetOverride,
} from "./types";
import {
  validateSession,
  type RawEntry,
  type RawRoundOverride,
  type RawSection,
  type RawSession,
  type RawSet,
} from "./validate";

export type ParseResult =
  { ok: true; session: Session } | { ok: false; errors: string[] };

export interface ParseOptions {
  /** The date used when the file has no session_date. Defaults to today, in local time. */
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
    validated.raw.session_date ?? localDate(options.today ?? new Date());
  return { ok: true, session: toSession(validated.raw, sessionDate) };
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
    sections: raw.sections.map(toSection),
    ...(raw.pool !== undefined && { pool: raw.pool }),
    ...(raw.start !== undefined && { start: raw.start }),
    ...(raw.lanes !== undefined && { lanes: raw.lanes }),
  };
}

function toSection(raw: RawSection): Section {
  return {
    name: raw.name,
    sets: raw.sets?.map(toEntry) ?? [],
    ...(raw.notes !== undefined && { notes: raw.notes }),
    ...(raw.lanes !== undefined && {
      lanes: byLane(raw.lanes, (lane) => lane.sets.map(toEntry)),
    }),
  };
}

function toEntry(raw: RawEntry): SetEntry {
  if ("rounds" in raw) {
    const round: Round = {
      kind: "round",
      rounds: raw.rounds,
      sets: raw.sets.map(toSetItem),
      ...(raw.rest !== undefined && { rest: parseInterval(raw.rest) }),
      ...(raw.notes !== undefined && { notes: raw.notes }),
      ...(raw.lanes !== undefined && {
        lanes: byLane(raw.lanes, toRoundOverride),
      }),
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
    ...(raw.rest !== undefined && { rest: parseInterval(raw.rest) }),
    ...(raw.notes !== undefined && { notes: raw.notes }),
    ...(raw.lanes !== undefined && { lanes: byLane(raw.lanes, toOverride) }),
  };
}

function toOverride(raw: NonNullable<RawSet["lanes"]>[string]): SetOverride {
  const { interval, rest, ...others } = raw;
  return {
    ...setOnly(others),
    ...(interval !== undefined && { interval: parseInterval(interval) }),
    ...(rest !== undefined && { rest: parseInterval(rest) }),
  };
}

function toRoundOverride(raw: RawRoundOverride): RoundOverride {
  const { rest, ...others } = raw;
  return {
    ...setOnly(others),
    ...(rest !== undefined && { rest: parseInterval(rest) }),
  };
}

/** The fields that are set, without the ones zod reads as undefined. */
function setOnly<T extends object>(
  value: T,
): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(
    Object.entries(value).filter(([, field]) => field !== undefined),
  ) as { [K in keyof T]?: Exclude<T[K], undefined> };
}

/** The same lanes, with each lane's value converted. */
function byLane<T, U>(
  lanes: Record<string, T>,
  convert: (value: T) => U,
): Record<string, U> {
  return Object.fromEntries(
    Object.entries(lanes).map(([name, value]) => [name, convert(value)]),
  );
}
