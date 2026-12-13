// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import { Runner } from "./runner";
import { RepDots } from "./repDots";

/** One section: 2 rounds of a 1:00 rep, a single 1:00 rep, then 3 rounds of a 1:00 rep. */
const parsed = parseSession(`title: Test
session_date: "2026-12-04"
sections:
  - name: Main Set
    sets:
      - rounds: 2
        sets:
          - reps: 1
            distance: 100
            description: Fast
            interval: "1:00"
      - reps: 1
        distance: 100
        description: Easy
        interval: "1:00"
      - rounds: 3
        sets:
          - reps: 1
            distance: 50
            description: Fast
            interval: "1:00"
`);
if (!parsed.ok) throw new Error(parsed.errors.join("\\n"));
const timeline = sessionTimeline(parsed.session);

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
      roundLabel: () =>
        container.querySelector(".dots.purple")?.getAttribute("aria-label"),
    };
  }

  it("starts with every rep empty and the first one current", () => {
    const { reps } = showRunner();
    expect(reps()).toEqual([
      "current",
      "empty",
      "empty",
      "empty",
      "empty",
      "empty",
    ]);
  });

  it("fills one green circle as each rep completes", () => {
    const { reps } = showRunner();
    wait(60.5);
    expect(reps().slice(0, 2)).toEqual(["filled", "current"]);
    wait(60);
    expect(reps().slice(0, 3)).toEqual(["filled", "filled", "current"]);
  });

  it("fills a purple circle per round, hides the row between blocks, and empties it for the next block", () => {
    const { rounds, roundLabel } = showRunner();
    expect(rounds()).toEqual(["current", "empty"]);
    expect(roundLabel()).toBe("Round 1 of 2");
    wait(60.5);
    expect(rounds()).toEqual(["filled", "current"]);
    expect(roundLabel()).toBe("Round 2 of 2");
    wait(60);
    expect(rounds()).toEqual([]);
    wait(60);
    expect(rounds()).toEqual(["current", "empty", "empty"]);
    expect(roundLabel()).toBe("Round 1 of 3");
  });
});
