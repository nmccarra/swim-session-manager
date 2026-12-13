import { describe, expect, it } from "vitest";
import sampleText from "../../resources/sessions/white/2026-12-04-100-free-race-pace.yaml?raw";
import { parseSession } from "../session/parse";
import { sessionTimeline } from "../session/timeline";
import type { Session, SetItem } from "../session/types";
import {
  createTimer,
  currentRep,
  digitColour,
  elapsedSeconds,
  nextRep,
  nextRepInSection,
  nextSection,
  previousSection,
  remainingSeconds,
  restartRep,
  restartSection,
  skipRep,
  start,
  stop,
  tick,
} from "./engine";
import type { TimerState } from "./types";

const s = (seconds: number) => seconds * 1000;

function set(reps: number, distance: number, interval?: number): SetItem {
  return {
    kind: "set",
    reps,
    distance,
    description: "Swim",
    ...(interval !== undefined && { interval }),
  };
}

/** A session of one or more sections, each a list of sets. */
function timerFor(...sections: SetItem[][]): TimerState {
  const session: Session = {
    title: "Test",
    sessionDate: "2026-12-04",
    sections: sections.map((sets, i) => ({ name: `Section ${i + 1}`, sets })),
  };
  return createTimer(sessionTimeline(session).lanes[0]);
}

/** Where the timer is, as [status, section, rep]. */
function at(state: TimerState): [string, number, number] {
  return [state.status, state.sectionIndex, state.repIndex];
}

describe("a 4 x 50 @ 1:10", () => {
  const ready = timerFor([set(4, 50, 70)]);

  it("waits until started", () => {
    expect(at(ready)).toEqual(["ready", 0, 0]);
    expect(elapsedSeconds(ready, s(500))).toBe(0);
    expect(tick(ready, s(500))).toBe(ready);
  });

  it("runs every rep in simulated time and stops after the last rep", () => {
    let state = start(ready, s(1000));
    const seen: [string, number, number][] = [];
    for (let t = 1000; t <= 1000 + 4 * 70 + 30; t += 1) {
      state = tick(state, s(t));
      seen.push(at(state));
    }
    const reps = [...new Set(seen.map(([, , rep]) => rep))];
    expect(reps).toEqual([0, 1, 2, 3]);
    expect(state.status).toBe("sessionComplete");
  });

  it("rolls over at exactly zero", () => {
    const running = start(ready, s(0));
    expect(at(tick(running, s(69.999)))).toEqual(["running", 0, 0]);
    expect(remainingSeconds(tick(running, s(69.999)), s(69.999))).toBeCloseTo(
      0.001,
    );
    const rolled = tick(running, s(70));
    expect(at(rolled)).toEqual(["running", 0, 1]);
    expect(elapsedSeconds(rolled, s(70))).toBe(0);
  });

  it("carries overshoot into the next rep", () => {
    const late = tick(start(ready, s(0)), s(75));
    expect(at(late)).toEqual(["running", 0, 1]);
    expect(elapsedSeconds(late, s(75))).toBe(5);
  });

  it("catches up several reps after a long gap, such as a background tab", () => {
    const late = tick(start(ready, s(0)), s(150));
    expect(at(late)).toEqual(["running", 0, 2]);
    expect(elapsedSeconds(late, s(150))).toBe(10);
  });

  it("freezes the clock where it was stopped", () => {
    const stopped = stop(tick(start(ready, s(0)), s(20)), s(20));
    expect(at(stopped)).toEqual(["stopped", 0, 0]);
    expect(stopped.stoppedAt).toBe(s(20));
    expect(elapsedSeconds(stopped, s(50))).toBe(20);
    expect(at(tick(stopped, s(500)))).toEqual(["stopped", 0, 0]);
  });

  it("only stops while running", () => {
    expect(stop(ready, s(5))).toBe(ready);
  });
});

describe("a rep with no interval", () => {
  const ready = timerFor([set(1, 300), set(2, 50, 60)]);

  it("counts up until next rep is tapped", () => {
    const state = tick(start(ready, s(0)), s(1000));
    expect(at(state)).toEqual(["running", 0, 0]);
    expect(elapsedSeconds(state, s(1000))).toBe(1000);
    expect(remainingSeconds(state, s(1000))).toBeUndefined();
    const next = nextRep(state, s(1000));
    expect(at(next)).toEqual(["running", 0, 1]);
    expect(remainingSeconds(next, s(1010))).toBe(50);
  });

  it("only moves on while running", () => {
    const stopped = stop(start(ready, s(0)), s(10));
    expect(nextRep(stopped, s(20))).toBe(stopped);
    expect(nextRep(ready, s(20))).toBe(ready);
  });
});

describe("skipping a rep", () => {
  const ready = timerFor([set(3, 50, 60)]);

  it("starts the next rep now while running", () => {
    const skipped = skipRep(tick(start(ready, s(0)), s(20)), s(20));
    expect(at(skipped)).toEqual(["running", 0, 1]);
    expect(elapsedSeconds(skipped, s(25))).toBe(5);
  });

  it("starts the next rep running from stopped", () => {
    const stopped = stop(start(ready, s(0)), s(20));
    const skipped = skipRep(stopped, s(50));
    expect(at(skipped)).toEqual(["running", 0, 1]);
    expect(skipped).not.toHaveProperty("stoppedAt");
    expect(elapsedSeconds(skipped, s(55))).toBe(5);
  });

  it("works on reps with no interval too", () => {
    const noInterval = timerFor([set(2, 100)]);
    expect(at(skipRep(start(noInterval, s(0)), s(10)))).toEqual([
      "running",
      0,
      1,
    ]);
  });

  it("does nothing on the section's last rep, or before starting", () => {
    const last = tick(start(ready, s(0)), s(125));
    expect(at(last)).toEqual(["running", 0, 2]);
    expect(skipRep(last, s(125))).toBe(last);
    expect(skipRep(ready, s(0))).toBe(ready);
  });
});

describe("restarting", () => {
  const ready = timerFor([set(4, 50, 70)], [set(2, 100, 120)]);

  it("restarts the current rep from zero", () => {
    const state = restartRep(tick(start(ready, s(0)), s(100)), s(100));
    expect(at(state)).toEqual(["running", 0, 1]);
    expect(elapsedSeconds(state, s(100))).toBe(0);
  });

  it("restarts a stopped rep from zero and starts it running", () => {
    const stopped = stop(tick(start(ready, s(0)), s(100)), s(100));
    const state = restartRep(stopped, s(130));
    expect(at(state)).toEqual(["running", 0, 1]);
    expect(state).not.toHaveProperty("stoppedAt");
    expect(elapsedSeconds(state, s(135))).toBe(5);
  });

  it("restarts a stopped section and starts it running", () => {
    const stopped = stop(tick(start(ready, s(0)), s(100)), s(100));
    const state = restartSection(stopped, s(130));
    expect(at(state)).toEqual(["running", 0, 0]);
    expect(state).not.toHaveProperty("stoppedAt");
  });

  it("restarts the section from its first rep, straight away", () => {
    const state = restartSection(tick(start(ready, s(0)), s(150)), s(150));
    expect(at(state)).toEqual(["running", 0, 0]);
    expect(elapsedSeconds(state, s(160))).toBe(10);
  });

  it("does nothing to restart a rep before starting", () => {
    expect(restartRep(ready, s(5))).toBe(ready);
  });
});

describe("moving between sections", () => {
  const ready = timerFor([set(1, 50, 60)], [set(1, 50, 60)], [set(1, 50, 60)]);

  it("stops on section complete, then next section starts straight away", () => {
    const complete = tick(start(ready, s(0)), s(60));
    expect(at(complete)).toEqual(["sectionComplete", 0, 0]);
    expect(at(tick(complete, s(500)))).toEqual(["sectionComplete", 0, 0]);
    const next = nextSection(complete, s(90));
    expect(at(next)).toEqual(["running", 1, 0]);
    expect(elapsedSeconds(next, s(95))).toBe(5);
  });

  it("can skip ahead or go back mid-section", () => {
    const running = start(ready, s(0));
    expect(at(nextSection(running, s(10)))).toEqual(["running", 1, 0]);
    expect(at(previousSection(nextSection(running, s(10)), s(20)))).toEqual([
      "running",
      0,
      0,
    ]);
  });

  it("does nothing to go back from the first section", () => {
    const running = start(ready, s(0));
    expect(previousSection(running, s(10))).toBe(running);
  });

  it("starts the next section running from stopped", () => {
    const stopped = stop(start(ready, s(0)), s(10));
    const next = nextSection(stopped, s(20));
    expect(at(next)).toEqual(["running", 1, 0]);
    expect(next).not.toHaveProperty("stoppedAt");
  });

  it("completes the session after the last section", () => {
    let state = start(ready, s(0));
    state = nextSection(nextSection(state, s(1)), s(2));
    expect(at(state)).toEqual(["running", 2, 0]);
    expect(at(tick(state, s(62)))).toEqual(["sessionComplete", 2, 0]);
    expect(at(nextSection(state, s(3)))).toEqual(["sessionComplete", 2, 0]);
  });
});

describe("digitColour", () => {
  it.each([
    [70, "normal"],
    [10.0, "normal"],
    [9.1, "normal"],
    [9.0, "amber"],
    [5.1, "amber"],
    [5.0, "red"],
    [0.1, "red"],
    [0, "red"],
  ])("%s seconds left is %s", (seconds, colour) => {
    expect(digitColour(seconds)).toBe(colour);
  });
});

describe("the sample session", () => {
  const parsed = parseSession(sampleText);
  if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
  const timeline = sessionTimeline(parsed.session).lanes[0];

  it("runs from start to finish with no UI", () => {
    let state = start(createTimer(timeline), 0);
    let now = 0;
    const swum: string[] = [];
    let lastRep: unknown;
    while (state.status !== "sessionComplete") {
      const rep = currentRep(state);
      if (rep !== lastRep && state.status === "running" && rep) {
        swum.push(
          `${timeline.sections[state.sectionIndex]?.name}: ${rep.label}`,
        );
        lastRep = rep;
      }
      if (state.status === "sectionComplete") {
        state = nextSection(state, now);
      } else if (rep?.interval === undefined) {
        now += s(rep?.plannedDuration ?? 0);
        state = nextRep(state, now);
      } else {
        now += 1000;
        state = tick(state, now);
      }
    }
    expect(swum).toHaveLength(
      timeline.sections.reduce((n, section) => n + section.reps.length, 0),
    );
    expect(swum[0]).toBe("Warm Up: Rep 1 of 1: 300 FC/BR, Easy");
    expect(swum.at(-1)).toBe("Cool Down: Rep 1 of 1: 200 FC/BR, Easy");
    expect(state.sectionIndex).toBe(timeline.sections.length - 1);
  });

  it("shows the rep after the current one", () => {
    const state = start(createTimer(timeline), 0);
    expect(nextRepInSection(state)?.label).toBe("Rep 1 of 4: 50 FC, Build 1-4");
  });
});
