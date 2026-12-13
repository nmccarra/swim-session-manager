import { describe, expect, it } from "vitest";
import sampleText from "../../resources/sessions/white/2026-12-04-100-free-race-pace.yaml?raw";
import { parseSession } from "./parse";
import { sectionTimeline, sessionTimeline } from "./timeline";
import type { Section } from "./types";

const parsed = parseSession(sampleText);
if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
const sample = parsed.session;
const timeline = sessionTimeline(sample);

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

  it("repeats a round's sets and labels each rep with its round", () => {
    expect(
      section("Main Set").reps.map((rep) => [rep.round, rep.label]),
    ).toEqual([
      [
        { number: 1, total: 2, block: 0 },
        "Rep 1 of 1: 100 FC, From a push, 100 free race rhythm",
      ],
      [
        { number: 1, total: 2, block: 0 },
        "Rep 1 of 2: 50 FC, From a push, 100 free race pace",
      ],
      [
        { number: 1, total: 2, block: 0 },
        "Rep 2 of 2: 50 FC, From a push, 100 free race pace",
      ],
      [{ number: 1, total: 2, block: 0 }, "Rep 1 of 1: 100 FC, Easy"],
      [
        { number: 2, total: 2, block: 0 },
        "Rep 1 of 1: 100 FC, From a push, 100 free race rhythm",
      ],
      [
        { number: 2, total: 2, block: 0 },
        "Rep 1 of 2: 50 FC, From a push, 100 free race pace",
      ],
      [
        { number: 2, total: 2, block: 0 },
        "Rep 2 of 2: 50 FC, From a push, 100 free race pace",
      ],
      [{ number: 2, total: 2, block: 0 }, "Rep 1 of 1: 100 FC, Easy"],
    ]);
  });

  it("numbers each rounds block in a section from 0", () => {
    const twoBlocks: Section = {
      name: "Main Set",
      sets: [1, 2].map(() => ({
        kind: "round" as const,
        rounds: 2,
        sets: [
          { kind: "set" as const, reps: 1, distance: 50, description: "Fast" },
        ],
      })),
    };
    expect(sectionTimeline(twoBlocks).reps.map((rep) => rep.round)).toEqual([
      { number: 1, total: 2, block: 0 },
      { number: 2, total: 2, block: 0 },
      { number: 1, total: 2, block: 1 },
      { number: 2, total: 2, block: 1 },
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
