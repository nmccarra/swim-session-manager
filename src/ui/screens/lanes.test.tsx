// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import { Runner } from "./runner";

// Lane 1 swims 2 x 50 @ 1:00; Lane 2 swims 1 x 50 @ 1:30, so it finishes
// the Main Set first. In Kick, only Lane 1 has a rep with no interval.
const parsed = parseSession(`title: Two lanes
session_date: "2026-12-11"
lanes: [Lane 1, Lane 2]
sections:
  - name: Main Set
    sets:
      - reps: 2
        distance: 50
        description: Steady
        interval: "1:00"
        notes: Hold form
        lanes:
          Lane 2: { reps: 1, interval: "1:30", notes: Breathe every 3 }
  - name: Kick
    lanes:
      Lane 1:
        sets:
          - { reps: 1, distance: 100, description: Kick }
      Lane 2:
        sets:
          - { reps: 1, distance: 50, description: Kick, interval: "1:00" }
  - name: Cool Down
    sets:
      - reps: 1
        distance: 100
        description: Easy
        interval: "2:00"
        notes: Long and smooth
`);
if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
const timeline = sessionTimeline(parsed.session);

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

function showLanes() {
  const { container } = render(<Runner timeline={timeline} pool="25m" />);
  const panels = () => [...container.querySelectorAll(".rep.lane")];
  /** Text of selector in each lane's panel, left to right. */
  const each = (selector: string) =>
    panels().map((panel) => panel.querySelector(selector)?.textContent ?? null);
  const button = (name: string, within: Element = container) =>
    [...within.querySelectorAll("button")].find((b) => b.textContent === name);
  const press = (name: string, within?: Element) => {
    const found = button(name, within);
    if (!found) throw new Error(`no ${name} button`);
    act(() => {
      fireEvent.click(found);
    });
  };
  return { container, panels, each, button, press };
}

describe("Runner with lanes", () => {
  it("shows one panel per lane, headed with its name, under the section", () => {
    const { container, each } = showLanes();
    expect(container.querySelector("h2.section-name")?.textContent).toBe(
      "Main Set",
    );
    expect(each(".lane-name")).toEqual(["Lane 1", "Lane 2"]);
    expect(each(".label")).toEqual([
      "Rep 1 of 2: 50, Steady",
      "Rep 1 of 1: 50, Steady",
    ]);
    expect(each(".digits")).toEqual(["1:00", "1:30"]);
  });

  it("counts each lane down on its own interval and rolls over on its own", () => {
    const { press, each } = showLanes();
    press("Start");
    wait(30.5);
    expect(each(".digits")).toEqual(["0:30", "1:00"]);
    wait(31);
    expect(each(".label")).toEqual([
      "Rep 2 of 2: 50, Steady",
      "Rep 1 of 1: 50, Steady",
    ]);
    expect(each(".digits")).toEqual(["0:59", "0:29"]);
  });

  it("stops and restarts every lane together", () => {
    const { press, each, container } = showLanes();
    press("Start");
    wait(10.5);
    press("Stop");
    expect(container.querySelectorAll(".stopped-label")).toHaveLength(2);
    wait(5);
    expect(each(".digits")).toEqual(["0:50", "1:20"]);
    press("Restart rep");
    wait(0.5);
    expect(each(".digits")).toEqual(["1:00", "1:30"]);
    expect(container.querySelector(".runner")?.classList).toContain("running");
  });

  it("moves every lane to the next section together", () => {
    const { press, each, container } = showLanes();
    press("Start");
    press("Next section ›");
    expect(container.querySelector("h2.section-name")?.textContent).toBe(
      "Kick",
    );
    expect(each(".label")).toEqual([
      "Rep 1 of 1: 100, Kick",
      "Rep 1 of 1: 50, Kick",
    ]);
  });

  it("greys out Skip rep once any lane is on its last rep", () => {
    const { press, button } = showLanes();
    press("Start");
    // Lane 2 has one rep, so it starts on its last.
    expect(button("Skip rep")?.disabled).toBe(true);
  });

  it("keeps a lane that finishes early on full circles and a dimmed 0:00", () => {
    const { press, panels, each, container } = showLanes();
    press("Start");
    wait(95.5);
    const [, lane2] = panels();
    expect(lane2?.classList).toContain("finished");
    expect(
      lane2?.querySelector(".dots.green")?.getAttribute("aria-label"),
    ).toBe("1 reps done");
    expect(lane2?.querySelectorAll(".dot.filled")).toHaveLength(1);
    expect(each(".digits")).toEqual(["0:25", "0:00"]); // Lane 1 has 24.5 s left
    expect(each(".next")).toEqual(["Last rep of Main Set (100m)", null]);
    expect(container.textContent).not.toMatch(/waiting/i);
  });

  it("completes the section only when every lane has", () => {
    const { press, container } = showLanes();
    press("Start");
    wait(95);
    expect(container.querySelector(".runner.complete")).toBeNull();
    wait(30);
    expect(container.querySelector("h2")?.textContent).toBe(
      "Main Set complete",
    );
    expect(
      [...container.querySelectorAll(".summary")].map((p) => p.textContent),
    ).toEqual(["Lane 1: 2 reps · 100m", "Lane 2: 1 reps · 50m"]);
  });

  it("puts Next rep in the panel of a lane on a rep with no interval, acting on that lane only", () => {
    const { press, panels, button, container } = showLanes();
    press("Start");
    press("Next section ›");
    const [lane1, lane2] = panels();
    if (!lane1 || !lane2) throw new Error("no panels");
    expect(button("Next rep", lane1)).toBeDefined();
    expect(button("Next rep", lane2)).toBeUndefined();
    expect(
      button("Next rep", container.querySelector(".controls") ?? container),
    ).toBeUndefined();
    wait(5.5);
    press("Next rep", lane1);
    expect(panels()[0]?.classList).toContain("finished");
    expect(panels()[1]?.classList).not.toContain("finished");
    expect(panels()[1]?.querySelector(".digits")?.textContent).toBe("0:55");
  });

  it("groups notes by lane when they differ, and lists shared ones once", () => {
    const { press, container } = showLanes();
    const notes = () => container.querySelector(".notes-panel");
    expect(
      [...(notes()?.querySelectorAll(".lane-notes h3") ?? [])].map(
        (h) => h.textContent,
      ),
    ).toEqual(["Lane 1", "Lane 2"]);
    expect(
      [...(notes()?.querySelectorAll("li") ?? [])].map((li) => li.textContent),
    ).toEqual(["Hold form", "Breathe every 3"]);
    press("Start");
    press("Next section ›");
    press("Next section ›");
    expect(notes()?.querySelectorAll(".lane-notes")).toHaveLength(0);
    expect(
      [...(notes()?.querySelectorAll("li") ?? [])].map((li) => li.textContent),
    ).toEqual(["Long and smooth"]);
  });

  it("shows a single panel, with no lane names, for a session without lanes", () => {
    const single = parseSession(`title: One
sections:
  - name: Main Set
    sets:
      - { reps: 1, distance: 50, description: Easy, interval: "1:00" }
`);
    if (!single.ok) throw new Error(single.errors.join("\n"));
    const { container } = render(
      <Runner timeline={sessionTimeline(single.session)} />,
    );
    expect(container.querySelector(".lane-panels")).toBeNull();
    expect(container.querySelectorAll(".rep")).toHaveLength(1);
    expect(container.querySelector(".section-name")?.textContent).toBe(
      "Main Set",
    );
  });
});
