// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import { Runner } from "./runner";

function timelineOf(text: string) {
  const parsed = parseSession(text);
  if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
  return sessionTimeline(parsed.session);
}

const COOL_DOWN = `
  - name: Cool Down
    sets:
      - { reps: 1, distance: 100, description: Easy }`;

const rounds = timelineOf(`title: Rounds
sections:
  - name: Main Set
    sets:
      - rounds: 2
        rest: "1:00"
        sets:
          - reps: 1
            distance: 50
            description: Fast
            interval: "0:30"
            rest: "0:20"
          - { reps: 1, distance: 50, description: Easy, interval: "0:30" }${COOL_DOWN}`);

const set = timelineOf(`title: Set
sections:
  - name: Main Set
    sets:
      - { reps: 1, distance: 50, description: Untimed, rest: "0:20" }
      - { reps: 1, distance: 50, description: Fast, interval: "0:30" }${COOL_DOWN}`);

const lanes = timelineOf(`title: Lanes
lanes: [Lane 1, Lane 2]
sections:
  - name: Main Set
    sets:
      - reps: 1
        distance: 50
        description: Fast
        interval: "0:30"
        rest: "0:40"
        lanes:
          Lane 2: { rest: "0:20" }
      - { reps: 1, distance: 50, description: Easy, interval: "0:30" }${COOL_DOWN}`);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-11T19:30:00") });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function wait(seconds: number) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

function show(timeline: typeof rounds) {
  const { container } = render(<Runner timeline={timeline} pool="25m" />);
  const each = (selector: string) =>
    [...container.querySelectorAll(selector)].map((found) => found.textContent);
  const dots = (colour: string) => {
    const row = container.querySelector(`.dots.${colour}`);
    return {
      label: row?.getAttribute("aria-label"),
      filled: row?.querySelectorAll(".filled").length,
      current: row?.querySelectorAll(".current").length,
    };
  };
  const press = (name: string) => {
    const button = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === name,
    );
    if (!button) throw new Error(`no ${name} button`);
    act(() => {
      fireEvent.click(button);
    });
  };
  return { container, each, dots, press };
}

describe("rest", () => {
  it("counts down under its own label, with the next swim below", () => {
    const { each, press, container } = show(rounds);
    press("Start");
    expect(each(".next")).toEqual(["Next: Rest 0:20"]);
    wait(30.5);
    expect(container.querySelector(".rep.resting")).not.toBeNull();
    expect(each(".label")).toEqual(["Rest 0:20"]);
    expect(each(".digits")).toEqual(["0:20"]);
    expect(each(".next")).toEqual(["Next: Rep 1 of 1: 50, Easy"]);
    wait(20);
    expect(container.querySelector(".rep.resting")).toBeNull();
    expect(each(".label")).toEqual(["Rep 1 of 1: 50, Easy"]);
  });

  it("has no circle: the swims so far are filled and none is current", () => {
    const { dots, press } = show(rounds);
    press("Start");
    wait(30.5); // between round 1's two swims
    expect(dots("green")).toEqual({
      label: "1 of 2 reps done",
      filled: 1,
      current: 0,
    });
    expect(dots("purple")).toEqual({
      label: "Round 1 of 2",
      filled: 0,
      current: 1,
    });
    wait(50); // after round 1
    expect(dots("green")).toEqual({
      label: "2 of 2 reps done",
      filled: 2,
      current: 0,
    });
    expect(dots("purple")).toEqual({
      label: "1 of 2 rounds done",
      filled: 1,
      current: 0,
    });
  });

  it("isn't counted as a rep", () => {
    const { dots, each, press } = show(set);
    press("Start");
    expect(dots("green").label).toBe("Rep 1 of 2");
    press("Skip rep");
    expect(dots("green").label).toBe("1 of 2 reps done");
    press("Skip rep");
    expect(dots("green").label).toBe("Rep 2 of 2");
    wait(30.5);
    expect(each(".summary")).toEqual(["2 reps · 100m"]);
  });

  it("follows a rep with no interval when the coach skips on, and can be restarted", () => {
    const { each, press } = show(set);
    press("Start");
    press("Skip rep");
    wait(5.5);
    expect(each(".digits")).toEqual(["0:15"]);
    press("Restart rep");
    expect(each(".label")).toEqual(["Rest 0:20"]);
    expect(each(".digits")).toEqual(["0:20"]);
  });

  it("runs on each lane's own clock", () => {
    const { each, press } = show(lanes);
    press("Start");
    wait(30.5);
    expect(each(".rep.lane .label")).toEqual(["Rest 0:40", "Rest 0:20"]);
    wait(20);
    expect(each(".rep.lane .label")).toEqual([
      "Rest 0:40",
      "Rep 1 of 1: 50, Easy",
    ]);
  });
});
