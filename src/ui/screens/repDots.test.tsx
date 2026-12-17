// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import { Runner } from "./runner";
import { RepDots } from "./repDots";

/**
 * One section of 1:00 reps: 2 rounds of (2 + 1 reps), then 2 reps outside
 * rounds, then 3 rounds of 1 rep. 6 + 2 + 3 = 11 reps.
 */
const parsed = parseSession(`title: Test
session_date: "2026-12-04"
sections:
  - name: Main Set
    sets:
      - rounds: 2
        sets:
          - reps: 2
            distance: 50
            description: Fast
            interval: "1:00"
          - reps: 1
            distance: 50
            description: Easy
            interval: "1:00"
      - reps: 2
        distance: 100
        description: Steady
        interval: "1:00"
      - rounds: 3
        sets:
          - reps: 1
            distance: 50
            description: Fast
            interval: "1:00"
`);
if (!parsed.ok) throw new Error(parsed.errors.join("\\n"));
const timeline = sessionTimeline(parsed.session).lanes[0];

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-04T19:30:00") });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Moves the fake clock on. The screen updates once a frame (16ms), so tests read it mid-second. */
function wait(seconds: number) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

/** The circles of one row, as "filled", "current" or "empty". */
function circles(row: Element | null) {
  return [...(row?.querySelectorAll(".dot") ?? [])].map((dot) =>
    dot.classList.contains("filled")
      ? "filled"
      : dot.classList.contains("current")
        ? "current"
        : "empty",
  );
}

describe("RepDots", () => {
  it("fills the completed circles and marks the current one", () => {
    const { container } = render(
      <RepDots total={4} done={1} colour="green" label="Rep 2 of 4" />,
    );
    const row = container.querySelector(".dots");
    expect(row?.classList).toContain("green");
    expect(row?.getAttribute("aria-label")).toBe("Rep 2 of 4");
    expect(circles(row)).toEqual(["filled", "current", "empty", "empty"]);
  });
});

describe("progress circles in the runner", () => {
  function showRunner() {
    const { container } = render(<Runner timeline={timeline} />);
    act(() => {
      const start = [...container.querySelectorAll("button")].find(
        (b) => b.textContent === "Start",
      );
      if (start) fireEvent.click(start);
    });
    return {
      reps: () => circles(container.querySelector(".dots.green")),
      rounds: () => circles(container.querySelector(".dots.purple")),
      repLabel: () =>
        container.querySelector(".dots.green")?.getAttribute("aria-label"),
      roundLabel: () =>
        container.querySelector(".dots.purple")?.getAttribute("aria-label"),
    };
  }

  it("in rounds, shows one green circle per rep of the round, not of the section", () => {
    const { reps, repLabel } = showRunner();
    expect(reps()).toEqual(["current", "empty", "empty"]);
    expect(repLabel()).toBe("Rep 1 of 3");
  });

  it("fills green across the round's sets, then starts empty for the next round", () => {
    const { reps, rounds, repLabel } = showRunner();
    wait(60.5);
    expect(reps()).toEqual(["filled", "current", "empty"]);
    wait(60);
    expect(reps()).toEqual(["filled", "filled", "current"]);
    expect(repLabel()).toBe("Rep 3 of 3");
    wait(60);
    expect(reps()).toEqual(["current", "empty", "empty"]);
    expect(repLabel()).toBe("Rep 1 of 3");
    expect(rounds()).toEqual(["filled", "current"]);
  });

  it("outside rounds, counts the reps of the whole section", () => {
    const { reps, repLabel } = showRunner();
    wait(360.5);
    expect(repLabel()).toBe("Rep 7 of 11");
    expect(reps()).toHaveLength(11);
    expect(reps().filter((circle) => circle === "filled")).toHaveLength(6);
  });

  it("fills a purple circle per round, hides the row between rounds groups, and empties it for the next group", () => {
    const { rounds, roundLabel } = showRunner();
    expect(rounds()).toEqual(["current", "empty"]);
    expect(roundLabel()).toBe("Round 1 of 2");
    wait(180.5);
    expect(rounds()).toEqual(["filled", "current"]);
    expect(roundLabel()).toBe("Round 2 of 2");
    wait(180);
    expect(rounds()).toEqual([]);
    wait(120);
    expect(rounds()).toEqual(["current", "empty", "empty"]);
    expect(roundLabel()).toBe("Round 1 of 3");
  });
});
