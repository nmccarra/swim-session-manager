/**
 * Decides whether a session file is acceptable, and says why not in words a
 * writer can act on, such as "Main Set, set 2: interval '4:5' is not mm:ss".
 *
 * validateSession runs four checks on a YAML document that has already been
 * read without syntax errors, and reports every problem it finds, not just the first:
 * 1. Values that must be quoted (interval, rest, session_date, start) are quoted,
 *    because other YAML readers turn unquoted 1:10 into 70.
 * 2. zod checks the shape and values against the schema below.
 * 3. Lanes: every lane named on a set, round or section is declared at the
 *    top, and a section that gives lanes their own sets gives every lane some.
 * 4. Each section's distance, when given, matches the sum of its sets.
 */
import { isScalar, Scalar, visit, type Document, type LineCounter } from "yaml";
import { z } from "zod";
import { formatClock, parseInterval } from "./time";

export type ValidationResult =
  { ok: true; raw: RawSession } | { ok: false; errors: string[] };

export function validateSession(
  doc: Document,
  lines: LineCounter,
): ValidationResult {
  const errors = unquotedValues(doc, lines);
  const data: unknown = doc.toJS();
  const checked = sessionSchema.safeParse(data);
  if (!checked.success) {
    const described = checked.error.issues
      .flatMap((issue) => flatten(issue, data))
      .flatMap((issue) => describeIssue(issue, data));
    // A nested round reports once, not once per field.
    errors.push(...new Set(described));
    return { ok: false, errors };
  }
  const laneErrors = laneProblems(checked.data);
  errors.push(...laneErrors);
  // Distances need every lane's sets to be there, so wait until lanes are right.
  if (laneErrors.length === 0) errors.push(...sectionDistances(checked.data));
  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, raw: checked.data };
}

/** True for a real calendar date written as "YYYY-MM-DD". */
function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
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

/** Lane name to what that lane does differently. */
function byLane<T extends z.ZodType>(schema: T) {
  return z.record(z.string(), schema, {
    error: 'must list lanes by name, such as Lane 2: { interval: "2:00" }',
  });
}

const setFields = {
  reps: count,
  distance: count,
  stroke: text.optional(),
  description: text,
  interval: interval.optional(),
  rest: interval.optional(),
  notes: text.optional(),
};
const setError = { error: "must be a set with reps, distance and description" };

/** What a lane can change on a set: any of its values, never its shape. */
const setOverrideSchema = z.strictObject(
  {
    reps: count.optional(),
    distance: count.optional(),
    stroke: text.optional(),
    description: text.optional(),
    interval: interval.optional(),
    rest: interval.optional(),
    notes: text.optional(),
  },
  { error: "must be the values that differ for this lane" },
);

const roundOverrideSchema = z.strictObject(
  {
    rounds: count.optional(),
    rest: interval.optional(),
    notes: text.optional(),
  },
  { error: "must be the values that differ for this lane" },
);

/** A set as written in a section shared by every lane: it may vary by lane. */
const setSchema = z.strictObject(
  { ...setFields, lanes: byLane(setOverrideSchema).optional() },
  setError,
);

/** A set in one lane's own sets: it already belongs to one lane. */
const laneSetSchema = z.strictObject(setFields, setError);

function roundOf<T extends z.ZodType>(set: T) {
  return {
    rounds: count,
    sets: z
      .array(set, { error: "must be a list of sets" })
      .min(1, "must have at least one set"),
    rest: interval.optional(),
    notes: text.optional(),
  };
}

const roundSchema = z.strictObject({
  ...roundOf(setSchema),
  lanes: byLane(roundOverrideSchema).optional(),
});

const laneRoundSchema = z.strictObject(roundOf(laneSetSchema));

function entriesOf<T extends z.ZodType>(entry: T) {
  return z
    .array(entry, { error: "must be a list of sets" })
    .min(1, "must have at least one set");
}

const sectionSchema = z.strictObject(
  {
    name: text,
    distance: count.optional(),
    notes: text.optional(),
    sets: entriesOf(z.union([setSchema, roundSchema])).optional(),
    lanes: byLane(
      z.strictObject(
        { sets: entriesOf(z.union([laneSetSchema, laneRoundSchema])) },
        { error: "must be the lane's sets, as sets: [...]" },
      ),
    ).optional(),
  },
  { error: "must be a section with a name and sets" },
);

const sessionSchema = z.strictObject(
  {
    title: text,
    session_date: dateText.optional(),
    pool: text.optional(),
    start: clockText.optional(),
    lanes: z
      .array(text, { error: "must be a list of lane names" })
      .min(2, "must name at least two lanes")
      .optional(),
    sections: z
      .array(sectionSchema, { error: "must be a list of sections" })
      .min(1, "must have at least one section"),
  },
  { error: "must be a session with a title and sections" },
);

/** A session file as written, after it has passed the schema. */
export type RawSession = z.infer<typeof sessionSchema>;
export type RawSection = z.infer<typeof sectionSchema>;
export type RawSet = z.infer<typeof setSchema>;
export type RawRoundOverride = z.infer<typeof roundOverrideSchema>;
export type RawEntry = RawSet | z.infer<typeof roundSchema>;

/** A set or round in one lane's own sets, which has no lanes of its own. */
type RawLaneEntry =
  z.infer<typeof laneSetSchema> | z.infer<typeof laneRoundSchema>;

// ---------------------------------------------------------------------------
// Quotes: catch values other YAML readers would turn into numbers or dates.
// Only a value that is right apart from its quotes is reported here; anything
// else is wrong whether quoted or not, and the schema reports it.

const QUOTED_FIELDS = new Map<string, (text: string) => boolean>([
  ["interval", (text) => succeeds(() => parseInterval(text))],
  ["rest", (text) => succeeds(() => parseInterval(text))],
  ["session_date", isDate],
  ["start", (text) => succeeds(() => formatClock(text, 0))],
]);

function unquotedValues(doc: Document, lines: LineCounter): string[] {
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
// Lanes: names used on sets, rounds and sections must be declared at the top.

function laneProblems(raw: RawSession): string[] {
  const declared = raw.lanes;
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const name of declared ?? []) {
    if (seen.has(name)) errors.push(`lanes: '${name}' is listed twice`);
    seen.add(name);
  }

  /** Lanes named at path that aren't declared, or any lanes if none are. */
  const checkNames = (path: Path, lanes: object | undefined): void => {
    if (lanes === undefined) return;
    const { place } = describePath(raw, path);
    if (declared === undefined) {
      errors.push(
        message(place, "lanes are given but the session has no lanes: list"),
      );
      return;
    }
    for (const name of Object.keys(lanes)) {
      if (!declared.includes(name)) {
        errors.push(message(place, `lane '${name}' isn't declared`));
      }
    }
  };

  raw.sections.forEach((section, s) => {
    const place = describePath(raw, ["sections", s]).place;
    if (section.sets !== undefined && section.lanes !== undefined) {
      errors.push(
        message(place, "has both sets and lanes; give one or the other"),
      );
    } else if (section.sets === undefined && section.lanes === undefined) {
      errors.push(message(place, "sets is missing"));
    }
    checkNames(["sections", s], section.lanes);
    if (section.lanes !== undefined && declared !== undefined) {
      for (const name of declared) {
        if (!(name in section.lanes)) {
          errors.push(message(place, `lanes is missing '${name}'`));
        }
      }
    }
    section.sets?.forEach((entry, e) => {
      const entryPath = ["sections", s, "sets", e];
      checkNames(entryPath, entry.lanes);
      if ("rounds" in entry) {
        entry.sets.forEach((set, i) =>
          checkNames([...entryPath, "sets", i], set.lanes),
        );
      }
    });
  });
  return errors;
}

// ---------------------------------------------------------------------------
// Distances: a section's distance, when given, must match its sets. With
// lanes, the check is skipped for a section whose lanes swim different
// distances.

/** The distance of entries as one lane swims them; lane is absent with no lanes. */
function entriesDistance(
  entries: readonly (RawEntry | RawLaneEntry)[],
  lane: string | undefined,
): number {
  return entries.reduce((total, entry) => {
    const changes =
      lane === undefined || !("lanes" in entry)
        ? undefined
        : entry.lanes?.[lane];
    if ("rounds" in entry) {
      const rounds =
        (changes as { rounds?: number } | undefined)?.rounds ?? entry.rounds;
      return total + rounds * entriesDistance(entry.sets, lane);
    }
    const set = { ...entry, ...(changes as object | undefined) };
    return total + set.reps * set.distance;
  }, 0);
}

function sectionDistance(
  section: RawSection,
  lane: string | undefined,
): number {
  const entries =
    section.sets ??
    (lane === undefined ? undefined : section.lanes?.[lane]?.sets) ??
    [];
  return entriesDistance(entries, lane);
}

function sectionDistances(raw: RawSession): string[] {
  const lanes = raw.lanes ?? [undefined];
  return raw.sections.flatMap((section) => {
    const totals = lanes.map((lane) => sectionDistance(section, lane));
    const [total] = totals;
    if (
      total === undefined ||
      section.distance === undefined ||
      section.distance === total ||
      totals.some((other) => other !== total)
    ) {
      return [];
    }
    return [
      `${section.name}: distance is ${section.distance} but the sets add up to ${total}`,
    ];
  });
}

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

function hasRounds(value: unknown): boolean {
  return typeof value === "object" && value !== null && "rounds" in value;
}

/**
 * "Main Set, set 4 (rounds), set 2" for sections.2.sets.3.sets.1, and any
 * field left over. A lane's name is added where the path goes into lanes:
 * "Kick, Lane 1, set 2", or "Main Set, set 1, Lane 2".
 */
function describePath(
  data: unknown,
  path: Path,
): { place: string; field?: string } {
  const parts: string[] = [];
  let i = 0;
  let sets = 0;
  const lane = () => {
    if (path[i] === "lanes" && typeof path[i + 1] === "string") {
      parts.push(path[i + 1] as string);
      i += 2;
    }
  };
  if (path[0] === "sections" && typeof path[1] === "number") {
    const name = at(data, ["sections", path[1], "name"]);
    parts.push(typeof name === "string" ? name : `section ${path[1] + 1}`);
    i = 2;
  }
  lane();
  while (path[i] === "sets" && typeof path[i + 1] === "number") {
    if (sets > 0) parts[parts.length - 1] += " (rounds)";
    parts.push(`set ${(path[i + 1] as number) + 1}`);
    sets += 1;
    i += 2;
  }
  lane();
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

/** True when path ends inside a set or round's lanes, at one lane's values. */
function isLaneOverride(path: Path): boolean {
  const n = path.length;
  return (
    path[n - 2] === "lanes" &&
    typeof path[n - 3] === "number" &&
    path[n - 4] === "sets"
  );
}

function describeIssue(issue: z.core.$ZodIssue, data: unknown): string[] {
  // A set inside a round that is itself a round: one message, not one per field.
  const path = issue.path;
  for (let i = 0; i + 3 < path.length; i += 1) {
    if (
      path[i] === "sets" &&
      typeof path[i + 1] === "number" &&
      path[i + 2] === "sets"
    ) {
      const itemPath = path.slice(0, i + 4);
      if (hasRounds(at(data, itemPath))) {
        return [
          message(describePath(data, itemPath).place, "rounds can't be nested"),
        ];
      }
      break;
    }
  }
  const { place, field } = describePath(data, issue.path);
  if (issue.code === "unrecognized_keys") {
    const body = isLaneOverride(issue.path)
      ? (key: string) => `'${key}' can't be set for a lane`
      : (key: string) => `unknown field '${key}'`;
    return issue.keys.map((key) => message(place, body(key)));
  }
  if (issue.code === "invalid_type" && at(data, issue.path) === undefined) {
    return [message(place, `${field ?? "value"} is missing`)];
  }
  return [message(place, field ? `${field} ${issue.message}` : issue.message)];
}
