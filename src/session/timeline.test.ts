import { describe, expect, it } from "vitest";
import sampleText from "../../resources/sessions/white/2026-12-04-100-free-race-pace.yaml?raw";
import twoLaneText from "../../resources/sessions/white/2026-12-11-two-lane-race-pace.yaml?raw";
import { parseSession } from "./parse";
import { sectionTimeline, sessionTimeline } from "./timeline";
import type { Section, SetEntry, SetItem } from "./types";

const parsed = parseSession(sampleText);
if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
const sample = parsed.session;
const timeline = sessionTimeline(sample).lanes[0];

function section(name: string) {
  const found = timeline.sections.find((s) => s.name === name);
  if (!found) throw new Error(`no section ${name}`);
  return found;
}

describe("the sample session", () => {
  it.each([
    ["Warm Up", 5, 500],
    ["Technique", 8, 400],
    ["Main Set", 8, 600],
    ["Starts", 6, 150],
    ["Cool Down", 1, 200],
  ])("%s is %i reps and %im", (name, reps, distance) => {
    expect(section(name).reps).toHaveLength(reps);
    expect(section(name).distance).toBe(distance);
  });

  it("labels each rep with its place in the set", () => {
    expect(section("Warm Up").reps.map((rep) => rep.label)).toEqual([
      "Rep 1 of 1: 300 FC/BR, Easy",
      "Rep 1 of 4: 50 FC, Build 1-4",
      "Rep 2 of 4: 50 FC, Build 1-4",
      "Rep 3 of 4: 50 FC, Build 1-4",
      "Rep 4 of 4: 50 FC, Build 1-4",
    ]);
  });

  it("leaves the stroke out of the label when there isn't one", () => {
    expect(section("Starts").reps[0]?.label).toBe(
      "Rep 1 of 2: 25, Streamline glide, then easy to the wall",
    );
  });

  it("repeats a round's sets and labels each rep with its round and its place in the round", () => {
    expect(
      section("Main Set").reps.map((rep) => [rep.round, rep.label]),
    ).toEqual([
      [
        { number: 1, total: 2, repInRound: 1, repsPerRound: 4 },
        "Rep 1 of 1: 100 FC, From a push, 100 free race rhythm",
      ],
      [
        { number: 1, total: 2, repInRound: 2, repsPerRound: 4 },
        "Rep 1 of 2: 50 FC, From a push, 100 free race pace",
      ],
      [
        { number: 1, total: 2, repInRound: 3, repsPerRound: 4 },
        "Rep 2 of 2: 50 FC, From a push, 100 free race pace",
      ],
      [
        { number: 1, total: 2, repInRound: 4, repsPerRound: 4 },
        "Rep 1 of 1: 100 FC, Easy",
      ],
      [
        { number: 2, total: 2, repInRound: 1, repsPerRound: 4 },
        "Rep 1 of 1: 100 FC, From a push, 100 free race rhythm",
      ],
      [
        { number: 2, total: 2, repInRound: 2, repsPerRound: 4 },
        "Rep 1 of 2: 50 FC, From a push, 100 free race pace",
      ],
      [
        { number: 2, total: 2, repInRound: 3, repsPerRound: 4 },
        "Rep 2 of 2: 50 FC, From a push, 100 free race pace",
      ],
      [
        { number: 2, total: 2, repInRound: 4, repsPerRound: 4 },
        "Rep 1 of 1: 100 FC, Easy",
      ],
    ]);
  });

  it("gives reps outside rounds no round", () => {
    expect(section("Warm Up").reps[0]).not.toHaveProperty("round");
  });

  it("carries the round's notes, then the set's", () => {
    const [first] = section("Main Set").reps;
    expect(first?.notes).toHaveLength(2);
    expect(first?.notes[0]).toMatch(/^Set individual push-start targets/);
    expect(first?.notes[1]).toBe(
      "Hold race rhythm through the third 25, strong kick home.",
    );
    expect(section("Technique").reps[0]?.notes).toEqual([]);
  });

  it("keeps the interval in seconds, and none when the set has no interval", () => {
    const [easy, build] = section("Warm Up").reps;
    expect(easy).not.toHaveProperty("interval");
    expect(build?.interval).toBe(70);
  });

  it("plans each rep from the one before", () => {
    expect(section("Warm Up").reps.map((rep) => rep.plannedStart)).toEqual([
      0, 360, 430, 500, 570,
    ]);
    expect(section("Warm Up").reps.map((rep) => rep.plannedDuration)).toEqual([
      360, 70, 70, 70, 70,
    ]);
  });

  it("plans clock times from the session start", () => {
    expect(section("Warm Up").reps.map((rep) => rep.plannedClock)).toEqual([
      "19:30",
      "19:36",
      "19:37",
      "19:38",
      "19:39",
    ]);
    expect(
      timeline.sections.map((s) => [s.name, s.reps[0]?.plannedClock]),
    ).toEqual([
      ["Warm Up", "19:30"],
      ["Technique", "19:40"],
      ["Main Set", "19:53"],
      ["Starts", "20:11"],
      ["Cool Down", "20:23"],
    ]);
    expect(section("Main Set").reps[4]?.plannedClock).toBe("20:02");
  });

  it("totals each section and the session", () => {
    expect(
      timeline.sections.map((s) => [s.name, s.plannedStart, s.plannedDuration]),
    ).toEqual([
      ["Warm Up", 0, 640],
      ["Technique", 640, 760],
      ["Main Set", 1400, 1110],
      ["Starts", 2510, 720],
      ["Cool Down", 3230, 240],
    ]);
    expect(timeline.distance).toBe(1850);
    expect(timeline.plannedDuration).toBe(3470);
  });
});

describe("sectionTimeline", () => {
  const warmUp: Section = {
    name: "Warm Up",
    sets: [
      { kind: "set", reps: 2, distance: 50, description: "Easy", interval: 60 },
    ],
  };

  it("starts at 0 with no clock times by default", () => {
    const expanded = sectionTimeline(warmUp);
    expect(expanded.reps.map((rep) => rep.plannedStart)).toEqual([0, 60]);
    expect(expanded.reps[0]).not.toHaveProperty("plannedClock");
  });

  it("starts where it is told to", () => {
    const expanded = sectionTimeline(warmUp, 600, "07:00");
    expect(expanded.reps.map((rep) => rep.plannedClock)).toEqual([
      "07:10",
      "07:11",
    ]);
  });

  it("plans a rep with no interval at the default of 2:00 per 100", () => {
    const expanded = sectionTimeline({
      name: "Cool Down",
      sets: [{ kind: "set", reps: 1, distance: 150, description: "Easy" }],
    });
    expect(expanded.plannedDuration).toBe(180);
  });
});

describe("lanes", () => {
  const twoLanes = parseSession(twoLaneText);
  if (!twoLanes.ok) throw new Error(twoLanes.errors.join("\n"));
  const [lane1, lane2] = sessionTimeline(twoLanes.session).lanes;
  const reps = (lane: typeof lane1 | undefined, name: string) =>
    lane?.sections.find((s) => s.name === name)?.reps ?? [];

  it("gives a session without lanes one lane, with no name", () => {
    const { lanes } = sessionTimeline(sample);
    expect(lanes).toHaveLength(1);
    expect(lanes[0]).not.toHaveProperty("name");
  });

  it("gives each lane its name, in order", () => {
    expect([lane1.name, lane2?.name]).toEqual(["Lane 1", "Lane 2"]);
  });

  it("gives every lane the same sections", () => {
    const names = (lane: typeof lane1 | undefined) =>
      lane?.sections.map((s) => s.name);
    expect(names(lane1)).toEqual(["Warm Up", "Main Set", "Kick", "Cool Down"]);
    expect(names(lane2)).toEqual(names(lane1));
  });

  it("applies a lane's intervals, and the set's to other lanes", () => {
    const intervals = (lane: typeof lane1 | undefined) =>
      reps(lane, "Warm Up").map((rep) => rep.interval);
    expect(intervals(lane1)).toEqual([undefined, 70, 70, 70, 70]);
    expect(intervals(lane2)).toEqual([undefined, 80, 80, 80, 80]);
  });

  it("applies a lane's reps and rounds", () => {
    const labels = (lane: typeof lane1 | undefined) =>
      reps(lane, "Main Set").map((rep) => [rep.interval, rep.round?.total]);
    expect(labels(lane1)).toEqual([
      [105, undefined],
      [105, undefined],
      [105, undefined],
      [105, undefined],
      [60, 2],
      [60, 2],
      [60, 2],
      [60, 2],
    ]);
    expect(labels(lane2)).toEqual([
      [120, undefined],
      [120, undefined],
      [120, undefined],
      [70, 1],
      [70, 1],
    ]);
    expect(reps(lane2, "Main Set")[0]?.label).toBe(
      "Rep 1 of 3: 100 FC, Steady",
    );
  });

  it("gives each lane its own sets where the section has them", () => {
    const kick = (lane: typeof lane1 | undefined) =>
      reps(lane, "Kick").map((rep) => rep.distance);
    expect(kick(lane1)).toEqual([50, 50, 50, 50]);
    expect(kick(lane2)).toEqual([25, 25, 25, 25, 25, 25]);
  });

  it("totals each lane on its own", () => {
    expect([lane1.distance, lane2?.distance]).toEqual([1500, 1250]);
    expect([lane1.plannedDuration, lane2?.plannedDuration]).toEqual([
      1820, 1690,
    ]);
  });
});

describe("rest", () => {
  const set = (reps: number, changes: Partial<SetItem> = {}): SetItem => ({
    kind: "set",
    reps,
    distance: 50,
    description: "Fast",
    interval: 60,
    ...changes,
  });
  const expand = (...sets: SetEntry[]) =>
    sectionTimeline({ name: "Main Set", sets });
  /** Each entry as its length, with R for a rest. */
  const shape = (...sets: SetEntry[]) =>
    expand(...sets).reps.map((rep) =>
      rep.rest ? `R${rep.interval}` : `${rep.interval}`,
    );

  it("comes once after a set, after its last rep", () => {
    expect(shape(set(2, { rest: 30 }), set(1))).toEqual([
      "60",
      "60",
      "R30",
      "60",
    ]);
  });

  it("comes after every round, including the last when another set follows", () => {
    const rounds: SetEntry = {
      kind: "round",
      rounds: 2,
      rest: 90,
      sets: [set(1)],
    };
    expect(shape(rounds, set(1))).toEqual(["60", "R90", "60", "R90", "60"]);
  });

  it("is left out at the end of a section", () => {
    expect(shape(set(1, { rest: 30 }))).toEqual(["60"]);
    const rounds: SetEntry = {
      kind: "round",
      rounds: 2,
      rest: 90,
      sets: [set(1, { rest: 30 })],
    };
    const { reps, plannedDuration } = expand(rounds);
    expect(reps).toHaveLength(3);
    expect(plannedDuration).toBe(60 + 120 + 60);
  });

  it("adds a set's rest and its round's into one", () => {
    const rounds: SetEntry = {
      kind: "round",
      rounds: 2,
      rest: 60,
      sets: [set(1, { rest: 30 })],
    };
    expect(shape(rounds)).toEqual(["60", "R90", "60"]);
    expect(expand(rounds).reps[1]?.label).toBe("Rest 1:30");
  });

  it("treats 0:00 as no rest, so a lane can drop it", () => {
    expect(shape(set(1, { rest: 0 }), set(1))).toEqual(["60", "60"]);
  });

  it("takes time but adds no distance, and keeps the place in the round", () => {
    const { reps, distance } = expand(
      {
        kind: "round",
        rounds: 2,
        sets: [set(1, { rest: 30 }), set(1)],
      },
      set(1),
    );
    expect(distance).toBe(250);
    expect(reps.map((rep) => rep.plannedStart)).toEqual([
      0, 60, 90, 150, 210, 240, 300,
    ]);
    expect(reps[1]?.round).toEqual({
      number: 1,
      total: 2,
      repInRound: 1,
      repsPerRound: 2,
    });
  });
});
