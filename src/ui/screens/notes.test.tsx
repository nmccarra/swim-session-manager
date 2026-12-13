// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import { Runner } from "./runner";

/**
 * Main Set: section notes, then a round with notes around a set with notes,
 * then a set with none. Cool Down: no notes anywhere.
 */
const parsed = parseSession(`title: Test
session_date: "2026-12-04"
sections:
  - name: Main Set
    notes: Pace clock on the left wall
    sets:
      - rounds: 1
        notes: Hold race pace
        sets:
          - reps: 1
            distance: 100
            description: Fast
            interval: "1:00"
            notes: Strong finish
      - reps: 1
        distance: 100
        description: Easy
        interval: "1:00"
  - name: Cool Down
    sets:
      - reps: 1
        distance: 200
        description: Easy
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

function showRunner() {
  const { container } = render(<Runner timeline={timeline} />);
  const panel = () => container.querySelector(".notes-panel");
  return {
    container,
    panel,
    repNotes: () =>
      [...(panel()?.querySelectorAll(".rep-notes li") ?? [])].map(
        (li) => li.textContent,
      ),
    press: (name: string) => {
      const button = [...container.querySelectorAll("button")].find(
        (b) => b.textContent === name,
      );
      if (!button) throw new Error(`no ${name} button`);
      act(() => {
        fireEvent.click(button);
      });
    },
  };
}

describe("notes panel", () => {
  it("shows the rep's notes in order, the round's then the set's", () => {
    const { repNotes } = showRunner();
    expect(repNotes()).toEqual(["Hold race pace", "Strong finish"]);
  });

  it("shows the section's notes under the section's name", () => {
    const { panel } = showRunner();
    expect(panel()?.querySelector("h3")?.textContent).toBe("Main Set");
    expect(panel()?.querySelector(".section-notes")?.textContent).toBe(
      "Pace clock on the left wall",
    );
  });

  it("updates when the next rep starts, keeping the section's notes", () => {
    const { panel, repNotes, press } = showRunner();
    press("Start");
    wait(60.5);
    expect(repNotes()).toEqual([]);
    expect(panel()?.querySelector(".section-notes")?.textContent).toBe(
      "Pace clock on the left wall",
    );
    expect(panel()?.querySelector(".no-notes")).toBeNull();
  });

  it('says "No notes provided." when the rep and section have none', () => {
    const { panel, press } = showRunner();
    press("Next section ›");
    expect(panel()?.textContent).toBe("No notes provided.");
  });

  it("sits below the main card, which no longer lists notes", () => {
    const { container } = showRunner();
    expect(
      container.querySelector(".runner-layout + .notes-panel"),
    ).not.toBeNull();
    expect(container.querySelector(".runner li")).toBeNull();
  });
});
