import { describe, expect, it } from "vitest";
import { parseSession, type ParseResult } from "./parse";

const sessionFiles = import.meta.glob<string>("/resources/sessions/**/*.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});

const SAMPLE = "/resources/sessions/white/2026-12-04-100-free-race-pace.yaml";

function errorsOf(result: ParseResult): string[] {
  return result.ok ? [] : result.errors;
}

/** A small valid session to break one rule at a time. */
function session(sets: string, top = 'session_date: "2026-12-04"'): string {
  return `title: Test
${top}
sections:
  - name: Main Set
    sets:
${sets}`;
}

const GOOD_SET = `      - reps: 4
        distance: 50
        description: Easy
        interval: "1:10"`;

describe("session files", () => {
  const entries = Object.entries(sessionFiles);

  it("finds the session files", () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it.each(entries)("%s parses", (path, text) => {
    expect(errorsOf(parseSession(text, { fileName: path }))).toEqual([]);
  });
});

describe("the sample session", () => {
  const result = parseSession(sessionFiles[SAMPLE] ?? "", { fileName: SAMPLE });
  if (!result.ok) throw new Error(result.errors.join("\n"));
  const { session: sample } = result;

  it("reads the top-level fields", () => {
    expect(sample.title).toBe("100 free race pace");
    expect(sample.sessionDate).toBe("2026-12-04");
    expect(sample.pool).toBe("25m");
    expect(sample.start).toBe("19:30");
    expect(sample.sections.map((s) => s.name)).toEqual([
      "Warm Up",
      "Technique",
      "Main Set",
      "Starts",
      "Cool Down",
    ]);
  });

  it("turns intervals into seconds and leaves off-the-clock swims without one", () => {
    const [easy, build] = sample.sections[0]?.sets ?? [];
    expect(easy).toEqual({
      kind: "set",
      reps: 1,
      distance: 300,
      stroke: "FC/BR",
      description: "Easy",
    });
    expect(build).toMatchObject({ kind: "set", reps: 4, interval: 70 });
  });

  it("reads rounds with their own sets and notes", () => {
    const round = sample.sections[2]?.sets[0];
    expect(round).toMatchObject({ kind: "round", rounds: 2 });
    expect(
      round?.kind === "round" && round.sets.map((s) => s.interval),
    ).toEqual([180, 105, 165]);
    expect(round?.notes).toMatch(/^Set individual push-start targets/);
  });

  it("keeps section notes", () => {
    expect(sample.sections[3]?.notes).toBe(
      "Waves, one diver per block. Use a push start when block clearance is pending.",
    );
  });
});

describe("interval", () => {
  it("must be mm:ss", () => {
    expect(
      errorsOf(parseSession(session(GOOD_SET.replace('"1:10"', '"4:5"')))),
    ).toEqual(["Main Set, set 1: interval '4:5' is not mm:ss"]);
  });

  it("must be in quotes", () => {
    expect(
      errorsOf(parseSession(session(GOOD_SET.replace('"1:10"', "1:10")))),
    ).toEqual(['line 9: interval 1:10 must be in quotes, as "1:10"']);
  });

  it("rejects off, quoted or not", () => {
    expect(
      errorsOf(parseSession(session(GOOD_SET.replace('"1:10"', '"off"')))),
    ).toEqual(["Main Set, set 1: interval 'off' is not mm:ss"]);
    expect(
      errorsOf(parseSession(session(GOOD_SET.replace('"1:10"', "off")))),
    ).toEqual(["Main Set, set 1: interval 'off' is not mm:ss"]);
  });

  it("rejects a number", () => {
    expect(
      errorsOf(parseSession(session(GOOD_SET.replace('"1:10"', "70")))),
    ).toEqual(["Main Set, set 1: interval 70 is not mm:ss"]);
  });

  it("can be left out for an off-the-clock swim", () => {
    const result = parseSession(
      session(GOOD_SET.replace(/\n.*interval.*/, "")),
    );
    expect(result.ok && result.session.sections[0]?.sets[0]).not.toHaveProperty(
      "interval",
    );
  });
});

describe("sets", () => {
  it.each(["reps", "distance", "description"])("requires %s", (field) => {
    const set = GOOD_SET.split("\n")
      .filter((line) => !line.includes(`${field}:`))
      .join("\n")
      .replace(/^ {8}/, "      - ");
    expect(errorsOf(parseSession(session(set)))).toEqual([
      `Main Set, set 1: ${field} is missing`,
    ]);
  });

  it("takes stroke and notes as optional", () => {
    const set = `${GOOD_SET}\n        stroke: FC\n        notes: Smooth`;
    const result = parseSession(session(set));
    expect(result.ok && result.session.sections[0]?.sets[0]).toMatchObject({
      stroke: "FC",
      notes: "Smooth",
    });
  });

  it("rejects reps that aren't a whole number above 0", () => {
    expect(
      errorsOf(parseSession(session(GOOD_SET.replace("reps: 4", "reps: 0")))),
    ).toEqual(["Main Set, set 1: reps must be more than 0"]);
    expect(
      errorsOf(parseSession(session(GOOD_SET.replace("reps: 4", "reps: 1.5")))),
    ).toEqual(["Main Set, set 1: reps must be a whole number"]);
  });

  it("reports a misspelt field instead of ignoring it", () => {
    expect(
      errorsOf(parseSession(session(GOOD_SET.replace("interval", "intreval")))),
    ).toEqual(["Main Set, set 1: unknown field 'intreval'"]);
  });
});

describe("rounds", () => {
  const round = (inner: string) => `      - rounds: 2
        sets:
${inner}`;
  const indent = (text: string) => text.replace(/^/gm, "    ");

  it("finds errors inside a round", () => {
    expect(
      errorsOf(
        parseSession(
          session(round(indent(GOOD_SET.replace('"1:10"', '"4:5"')))),
        ),
      ),
    ).toEqual(["Main Set, set 1 (rounds), set 1: interval '4:5' is not mm:ss"]);
  });

  it("can't be nested", () => {
    expect(
      errorsOf(parseSession(session(round(indent(round(indent(GOOD_SET))))))),
    ).toEqual(["Main Set, set 1 (rounds), set 1: rounds can't be nested"]);
  });
});

describe("section distance", () => {
  it("is optional", () => {
    expect(parseSession(session(GOOD_SET)).ok).toBe(true);
  });

  it("is checked against the sets", () => {
    const text = session(GOOD_SET).replace(
      "  - name: Main Set\n",
      "  - name: Main Set\n    distance: 250\n",
    );
    expect(errorsOf(parseSession(text))).toEqual([
      "Main Set: distance is 250 but the sets add up to 200",
    ]);
  });

  it("counts every round", () => {
    const text = `title: Test
session_date: "2026-12-04"
sections:
  - name: Main Set
    distance: 400
    sets:
      - rounds: 2
        sets:
          - reps: 2
            distance: 100
            description: Steady`;
    expect(parseSession(text).ok).toBe(true);
  });
});

describe("session_date", () => {
  it("must be a quoted date", () => {
    expect(
      errorsOf(parseSession(session(GOOD_SET, "session_date: 2026-12-04"))),
    ).toEqual([
      'line 2: session_date 2026-12-04 must be in quotes, as "2026-12-04"',
    ]);
    expect(
      errorsOf(parseSession(session(GOOD_SET, 'session_date: "2026-02-30"'))),
    ).toEqual(['session_date must be a real date, as "YYYY-MM-DD"']);
  });

  it("comes from the file name when left out", () => {
    const result = parseSession(session(GOOD_SET, ""), {
      fileName: "white/2026-12-11-threshold.yaml",
    });
    expect(result.ok && result.session.sessionDate).toBe("2026-12-11");
  });

  it("prefers the field to the file name", () => {
    const result = parseSession(session(GOOD_SET), {
      fileName: "2026-01-01-old.yaml",
    });
    expect(result.ok && result.session.sessionDate).toBe("2026-12-04");
  });

  it("is today when neither the field nor the file name gives one", () => {
    const result = parseSession(session(GOOD_SET, ""), {
      fileName: "threshold.yaml",
      today: new Date(2026, 11, 12, 23, 30),
    });
    expect(result.ok && result.session.sessionDate).toBe("2026-12-12");
  });
});

describe("whole file", () => {
  it("reports YAML syntax errors", () => {
    const errors = errorsOf(parseSession("title: [unclosed"));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/line 1/);
  });

  it("rejects an empty file", () => {
    expect(errorsOf(parseSession(""))).toEqual([
      "must be a session with a title and sections",
    ]);
  });

  it("requires a title", () => {
    expect(
      errorsOf(parseSession(session(GOOD_SET).replace("title: Test\n", ""))),
    ).toEqual(["title is missing"]);
  });

  it("reports every problem, not just the first", () => {
    const text = session(
      GOOD_SET.replace("reps: 4", "reps: 0").replace('"1:10"', '"4:5"'),
    );
    expect(errorsOf(parseSession(text))).toEqual([
      "Main Set, set 1: reps must be more than 0",
      "Main Set, set 1: interval '4:5' is not mm:ss",
    ]);
  });

  it("reports a set that isn't a set", () => {
    expect(errorsOf(parseSession(session("      - 12")))).toEqual([
      "Main Set, set 1: must be a set with reps, distance and description",
    ]);
  });

  it("checks the start time", () => {
    expect(
      errorsOf(
        parseSession(
          session(GOOD_SET, 'session_date: "2026-12-04"\nstart: "7:30"'),
        ),
      ),
    ).toEqual(['start must be a 24-hour time, as "HH:MM"']);
  });
});
