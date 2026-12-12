/**
 * Turns the YAML text of a session file into a checked Session, or into a
 * list of readable errors such as "Main Set, set 2: interval '4:5' is not mm:ss".
 *
 * It works in three passes:
 * 1. The yaml package reads the text. Syntax errors stop here.
 * 2. Values that must be quoted (interval, session_date, start) are checked
 *    for quotes, because other YAML readers turn unquoted 1:10 into 70.
 * 3. zod checks the shape and values; the result is converted to a Session
 *    and each section's distance is checked against its sets.
 */
import { isScalar, LineCounter, parseDocument, Scalar, visit } from "yaml";
import { z } from "zod";
import { formatClock, parseInterval } from "./time";
import type { Round, Section, Session, SetEntry, SetItem } from "./types";

export type ParseResult =
  { ok: true; session: Session } | { ok: false; errors: string[] };

export interface ParseOptions {
  /** The file's name, such as "2026-12-04-100-free-race-pace.yaml". Its date prefix stands in for a missing session_date. */
  fileName?: string;
}

// ---------------------------------------------------------------------------
// Schema: the shape of the YAML file, with the messages a writer sees.

function succeeds(check: () => unknown): boolean {
  try {
    check();
    return true;
  } catch {
    return false;
  }
}

function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

const text = z.string({ error: "must be text" });

const count = z
  .number({ error: "must be a number" })
  .int("must be a whole number")
  .positive("must be more than 0");

const interval = z.custom<string>(
  (value) => typeof value === "string" && succeeds(() => parseInterval(value)),
  {
    error: (issue) =>
      `${typeof issue.input === "string" ? `'${issue.input}'` : String(issue.input)} is not mm:ss`,
  },
);

const dateText = z
  .string({ error: 'must be a date in quotes, as "YYYY-MM-DD"' })
  .refine(isDate, 'must be a real date, as "YYYY-MM-DD"');

const clockText = z
  .string({ error: 'must be a time in quotes, as "HH:MM"' })
  .refine(
    (value) => succeeds(() => formatClock(value, 0)),
    'must be a 24-hour time, as "HH:MM"',
  );

const setSchema = z.strictObject(
  {
    reps: count,
    distance: count,
    stroke: text.optional(),
    description: text,
    interval: interval.optional(),
    notes: text.optional(),
  },
  { error: "must be a set with reps, distance and description" },
);

const roundSchema = z.strictObject({
  rounds: count,
  sets: z
    .array(setSchema, { error: "must be a list of sets" })
    .min(1, "must have at least one set"),
  notes: text.optional(),
});

const sectionSchema = z.strictObject(
  {
    name: text,
    distance: count.optional(),
    notes: text.optional(),
    sets: z
      .array(z.union([setSchema, roundSchema]), {
        error: "must be a list of sets",
      })
      .min(1, "must have at least one set"),
  },
  { error: "must be a section with a name and sets" },
);

const sessionSchema = z.strictObject(
  {
    title: text,
    session_date: dateText.optional(),
    pool: text.optional(),
    start: clockText.optional(),
    sections: z
      .array(sectionSchema, { error: "must be a list of sections" })
      .min(1, "must have at least one section"),
  },
  { error: "must be a session with a title and sections" },
);

type RawSession = z.infer<typeof sessionSchema>;
type RawSet = z.infer<typeof setSchema>;
type RawEntry = RawSet | z.infer<typeof roundSchema>;

// ---------------------------------------------------------------------------
// Errors: where in the file an issue is, in words.

type Path = readonly PropertyKey[];

function at(data: unknown, path: Path): unknown {
  let value = data;
  for (const key of path) {
    if (typeof value !== "object" || value === null) return undefined;
    value = (value as Record<PropertyKey, unknown>)[key];
  }
  return value;
}

/** "Main Set, set 4 (rounds), set 2" for sections.2.sets.3.sets.1, and any field left over. */
function describePath(
  data: unknown,
  path: Path,
): { place: string; field?: string } {
  const parts: string[] = [];
  let i = 0;
  if (path[0] === "sections" && typeof path[1] === "number") {
    const name = at(data, ["sections", path[1], "name"]);
    parts.push(typeof name === "string" ? name : `section ${path[1] + 1}`);
    i = 2;
  }
  while (path[i] === "sets" && typeof path[i + 1] === "number") {
    if (parts.length > 1) parts[parts.length - 1] += " (rounds)";
    parts.push(`set ${(path[i + 1] as number) + 1}`);
    i += 2;
  }
  const rest = path.slice(i).map(String).join(".");
  return rest
    ? { place: parts.join(", "), field: rest }
    : { place: parts.join(", ") };
}

function message(place: string, body: string): string {
  return place ? `${place}: ${body}` : body;
}

/** zod reports a failed union as one issue holding each option's issues; keep the option the writer meant. */
function flatten(issue: z.core.$ZodIssue, data: unknown): z.core.$ZodIssue[] {
  if (issue.code !== "invalid_union") return [issue];
  const item = at(data, issue.path);
  const chosen = issue.errors[hasRounds(item) ? 1 : 0] ?? [];
  return chosen.flatMap((inner) =>
    flatten({ ...inner, path: [...issue.path, ...inner.path] }, data),
  );
}

function hasRounds(value: unknown): boolean {
  return typeof value === "object" && value !== null && "rounds" in value;
}

function describeIssue(issue: z.core.$ZodIssue, data: unknown): string[] {
  // A set inside a round that is itself a round: one message, not one per field.
  const [, , outer, , inner] = issue.path;
  if (outer === "sets" && inner === "sets") {
    const itemPath = issue.path.slice(0, 6);
    if (hasRounds(at(data, itemPath))) {
      return [
        message(describePath(data, itemPath).place, "rounds can't be nested"),
      ];
    }
  }
  const { place, field } = describePath(data, issue.path);
  if (issue.code === "unrecognized_keys") {
    return issue.keys.map((key) => message(place, `unknown field '${key}'`));
  }
  if (issue.code === "invalid_type" && at(data, issue.path) === undefined) {
    return [message(place, `${field ?? "value"} is missing`)];
  }
  return [message(place, field ? `${field} ${issue.message}` : issue.message)];
}

// ---------------------------------------------------------------------------
// Quotes: catch values other YAML readers would turn into numbers or dates.
// Only a value that is right apart from its quotes is reported here; anything
// else is wrong whether quoted or not, and the schema reports it.

const QUOTED_FIELDS = new Map<string, (text: string) => boolean>([
  ["interval", (text) => succeeds(() => parseInterval(text))],
  ["session_date", isDate],
  ["start", (text) => succeeds(() => formatClock(text, 0))],
]);

function unquotedValues(
  doc: ReturnType<typeof parseDocument>,
  lines: LineCounter,
): string[] {
  const errors: string[] = [];
  visit(doc, {
    Pair(_, pair) {
      const { key, value } = pair;
      if (!isScalar(key) || !isScalar(value) || value.type !== Scalar.PLAIN) {
        return;
      }
      const name = String(key.value);
      const written = value.source ?? String(value.value);
      if (!QUOTED_FIELDS.get(name)?.(written) || !value.range) return;
      const line = lines.linePos(value.range[0]).line;
      errors.push(
        `line ${line}: ${name} ${written} must be in quotes, as "${written}"`,
      );
    },
  });
  return errors;
}

// ---------------------------------------------------------------------------
// Conversion: the checked YAML shape to the Session the app uses.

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

/** Total distance of a list of entries: reps x distance, times rounds for a round. */
export function entriesDistance(entries: readonly SetEntry[]): number {
  return entries.reduce(
    (total, entry) =>
      total +
      (entry.kind === "round"
        ? entry.rounds * entriesDistance(entry.sets)
        : entry.reps * entry.distance),
    0,
  );
}

function toSession(
  raw: RawSession,
  sessionDate: string,
): { session: Session; errors: string[] } {
  const errors: string[] = [];
  const sections = raw.sections.map((rawSection): Section => {
    const sets = rawSection.sets.map(toEntry);
    const total = entriesDistance(sets);
    if (rawSection.distance !== undefined && rawSection.distance !== total) {
      errors.push(
        `${rawSection.name}: distance is ${rawSection.distance} but the sets add up to ${total}`,
      );
    }
    return {
      name: rawSection.name,
      sets,
      ...(rawSection.notes !== undefined && { notes: rawSection.notes }),
    };
  });
  const session: Session = {
    title: raw.title,
    sessionDate,
    sections,
    ...(raw.pool !== undefined && { pool: raw.pool }),
    ...(raw.start !== undefined && { start: raw.start }),
  };
  return { session, errors };
}

/** The date at the start of a file name such as "2026-12-04-100-free.yaml", if it is a real date. */
function dateFromFileName(fileName: string | undefined): string | undefined {
  const prefix = fileName?.split("/").pop()?.slice(0, 10);
  return prefix !== undefined && isDate(prefix) ? prefix : undefined;
}

// ---------------------------------------------------------------------------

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

  const errors = unquotedValues(doc, lines);
  const data: unknown = doc.toJS();
  const checked = sessionSchema.safeParse(data);
  if (!checked.success) {
    const described = checked.error.issues
      .flatMap((issue) => flatten(issue, data))
      .flatMap((issue) => describeIssue(issue, data));
    // A nested round reports once, not once per field.
    errors.push(...new Set(described));
  }
  if (!checked.success || errors.length > 0) {
    return { ok: false, errors };
  }

  const sessionDate =
    checked.data.session_date ?? dateFromFileName(options.fileName);
  if (sessionDate === undefined) {
    return {
      ok: false,
      errors: [
        'session_date is missing; add it as "YYYY-MM-DD" or start the file name with the date',
      ],
    };
  }

  const converted = toSession(checked.data, sessionDate);
  return converted.errors.length > 0
    ? { ok: false, errors: converted.errors }
    : { ok: true, session: converted.session };
}
