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

  it.each(entries)("%s parses", (_path, text) => {
    expect(errorsOf(parseSession(text))).toEqual([]);
  });
});

describe("the sample session", () => {
  const result = parseSession(sessionFiles[SAMPLE] ?? "");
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

  it("is today when left out", () => {
    const result = parseSession(session(GOOD_SET, ""), {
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

describe("lanes", () => {
  const TWO_LANES = 'session_date: "2026-12-04"\nlanes: [Lane 1, Lane 2]';
  const withLanes = (sets: string) => session(sets, TWO_LANES);
  /** GOOD_SET with a lanes: block for Lane 2. */
  const laneSet = (override: string) =>
    `${GOOD_SET}\n        lanes:\n          Lane 2: ${override}`;

  const example = parseSession(
    sessionFiles[
      "/resources/sessions/white/2026-12-11-two-lane-race-pace.yaml"
    ] ?? "",
  );
  if (!example.ok) throw new Error(example.errors.join("\n"));
  const sample = example.session;

  it("reads the lane names, in order", () => {
    expect(sample.lanes).toEqual(["Lane 1", "Lane 2"]);
  });

  it("reads a lane's changes to a set, with intervals in seconds", () => {
    const [, build] = sample.sections[0]?.sets ?? [];
    expect(build).toMatchObject({
      interval: 70,
      lanes: { "Lane 2": { interval: 80 } },
    });
    expect(sample.sections[1]?.sets[0]).toMatchObject({
      lanes: { "Lane 2": { reps: 3, interval: 120 } },
    });
  });

  it("reads a lane's changes to a round", () => {
    expect(sample.sections[1]?.sets[1]).toMatchObject({
      kind: "round",
      rounds: 2,
      lanes: { "Lane 2": { rounds: 1 } },
    });
  });

  it("reads each lane's own sets", () => {
    const kick = sample.sections[2];
    expect(kick?.sets).toEqual([]);
    expect(kick?.lanes?.["Lane 1"]?.[0]).toMatchObject({
      reps: 4,
      distance: 50,
    });
    expect(kick?.lanes?.["Lane 2"]?.[0]).toMatchObject({
      reps: 6,
      distance: 25,
    });
  });

  it("leaves a session without lanes as it was", () => {
    const result = parseSession(session(GOOD_SET));
    expect(result.ok && result.session).not.toHaveProperty("lanes");
    expect(result.ok && result.session.sections[0]).not.toHaveProperty("lanes");
  });

  it.each([
    [
      "names at least two lanes",
      session(GOOD_SET, 'session_date: "2026-12-04"\nlanes: [Lane 1]'),
      "lanes must name at least two lanes",
    ],
    [
      "names each lane once",
      session(GOOD_SET, 'session_date: "2026-12-04"\nlanes: [Lane 1, Lane 1]'),
      "lanes: 'Lane 1' is listed twice",
    ],
    [
      "only uses declared lanes",
      withLanes(`${GOOD_SET}\n        lanes:\n          Lane 3: { reps: 2 }`),
      "Main Set, set 1: lane 'Lane 3' isn't declared",
    ],
    [
      "only changes what a lane can change",
      withLanes(laneSet("{ stroke2: BK }")),
      "Main Set, set 1, Lane 2: 'stroke2' can't be set for a lane",
    ],
    [
      "checks a lane's values like the set's",
      withLanes(laneSet('{ interval: "1:7" }')),
      "Main Set, set 1, Lane 2: interval '1:7' is not mm:ss",
    ],
    [
      "needs lanes declared before a set uses them",
      session(laneSet("{ reps: 2 }")),
      "Main Set, set 1: lanes are given but the session has no lanes: list",
    ],
    [
      "lets a round change only rounds and notes",
      withLanes(`      - rounds: 2
        lanes:
          Lane 2: { reps: 3 }
        sets:
  ${GOOD_SET.replaceAll("\n", "\n  ")}`),
      "Main Set, set 1, Lane 2: 'reps' can't be set for a lane",
    ],
  ])("%s", (_rule, text, error) => {
    expect(errorsOf(parseSession(text))).toEqual([error]);
  });

  /** A Main Set whose lanes: gives each lane named its own sets. */
  function laneSections(lanes: string[], extra = ""): string {
    const own = lanes
      .map(
        (lane) =>
          `      ${lane}:\n        sets:\n  ${GOOD_SET.replaceAll("\n", "\n  ")}`,
      )
      .join("\n");
    return `title: Test
session_date: "2026-12-04"
lanes: [Lane 1, Lane 2]
sections:
  - name: Main Set
${extra}    lanes:
${own}`;
  }

  it("lets a section give each lane its own sets", () => {
    expect(errorsOf(parseSession(laneSections(["Lane 1", "Lane 2"])))).toEqual(
      [],
    );
  });

  it("needs every lane given its own sets", () => {
    expect(errorsOf(parseSession(laneSections(["Lane 1"])))).toEqual([
      "Main Set: lanes is missing 'Lane 2'",
    ]);
  });

  it("doesn't allow shared sets as well as each lane's own", () => {
    const text = laneSections(["Lane 1", "Lane 2"], `    sets:\n${GOOD_SET}\n`);
    expect(errorsOf(parseSession(text))).toEqual([
      "Main Set: has both sets and lanes; give one or the other",
    ]);
  });

  it("needs sets, shared or each lane's own", () => {
    const text = `title: Test
sections:
  - name: Main Set
`;
    expect(errorsOf(parseSession(text))).toEqual(["Main Set: sets is missing"]);
  });

  it("doesn't let a lane's own sets vary by lane", () => {
    const text = laneSections(["Lane 1", "Lane 2"]).replace(
      `interval: "1:10"`,
      `interval: "1:10"\n          lanes:\n            Lane 2: { reps: 2 }`,
    );
    expect(errorsOf(parseSession(text))).toEqual([
      "Main Set, Lane 1, set 1: unknown field 'lanes'",
    ]);
  });

  describe("section distance", () => {
    const withDistance = (sets: string, distance: number) =>
      withLanes(sets).replace(
        "  - name: Main Set\n",
        `  - name: Main Set\n    distance: ${distance}\n`,
      );

    it("is checked when every lane swims the same distance", () => {
      expect(
        errorsOf(
          parseSession(withDistance(laneSet('{ interval: "1:20" }'), 250)),
        ),
      ).toEqual(["Main Set: distance is 250 but the sets add up to 200"]);
    });

    it("is skipped when the lanes swim different distances", () => {
      expect(
        errorsOf(parseSession(withDistance(laneSet("{ reps: 3 }"), 250))),
      ).toEqual([]);
    });
  });
});

describe("rest", () => {
  const ROUNDS = `      - rounds: 2
        rest: "1:00"
        sets:
          - { reps: 4, distance: 50, description: Fast, rest: "0:20" }`;

  it("is read in seconds, on sets and rounds", () => {
    const result = parseSession(session(ROUNDS));
    if (!result.ok) throw new Error(result.errors.join("\n"));
    expect(result.session.sections[0]?.sets[0]).toMatchObject({
      rest: 60,
      sets: [{ rest: 20 }],
    });
  });

  it("must be mm:ss, in quotes", () => {
    expect(
      errorsOf(parseSession(session(`${GOOD_SET}\n        rest: "60"`))),
    ).toEqual(["Main Set, set 1: rest '60' is not mm:ss"]);
    expect(
      errorsOf(parseSession(session(ROUNDS.replace('"1:00"', "1:00")))),
    ).toEqual(['line 7: rest 1:00 must be in quotes, as "1:00"']);
  });

  it("can differ for a lane, on sets and rounds", () => {
    const result = parseSession(
      session(
        `      - rounds: 2
        lanes:
          Lane 2: { rest: "1:30" }
        sets:
          - reps: 4
            distance: 50
            description: Fast
            lanes:
              Lane 2: { rest: "0:45" }`,
        "lanes: [Lane 1, Lane 2]",
      ),
    );
    if (!result.ok) throw new Error(result.errors.join("\n"));
    expect(result.session.sections[0]?.sets[0]).toMatchObject({
      lanes: { "Lane 2": { rest: 90 } },
      sets: [{ lanes: { "Lane 2": { rest: 45 } } }],
    });
  });
});
