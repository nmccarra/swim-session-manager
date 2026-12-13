// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import { Runner } from "./runner";

const parsed = parseSession(`title: Test
session_date: "2026-12-04"
pool: 25m
sections:
  - name: Main Set
    sets:
      - rounds: 2
        notes: Hold race pace
        sets:
          - reps: 1
            distance: 100
            stroke: FC
            description: Fast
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

const repDots = ".dots.green";
const roundDots = ".dots.purple";

/** Moves the fake clock on. The screen updates once a frame (16ms), so tests read it mid-second. */
function wait(seconds: number) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

function showRunner() {
  const { container } = render(<Runner timeline={timeline} pool="25m" />);
  const text = (selector: string) =>
    container.querySelector(selector)?.textContent;
  const label = (selector: string) =>
    container.querySelector(selector)?.getAttribute("aria-label");
  const press = (name: string) => {
    const button = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === name,
    );
    if (!button) throw new Error(`no ${name} button`);
    act(() => {
      fireEvent.click(button);
    });
  };
  return { container, text, label, press };
}

describe("Runner", () => {
  it("waits on the first rep with a Start button", () => {
    const { container, text, label } = showRunner();
    expect(container.querySelector(".runner")?.classList).toContain("ready");
    expect(text(".section-name")).toBe("Main Set");
    expect(label(repDots)).toBe("Rep 1 of 1");
    expect(label(roundDots)).toBe("Round 1 of 2");
    expect(text(".notes-panel li")).toBe("Hold race pace");
    expect(text(".digits")).toBe("1:00");
    expect(text(".secondary")).toBe("0:00");
    expect(text(".next")).toMatch(/^Next: /);
  });

  it("counts the big digits down and the time since the send-off up", () => {
    const { text, press } = showRunner();
    press("Start");
    wait(12.5);
    expect(text(".digits")).toBe("0:48");
    expect(text(".secondary")).toBe("0:12");
  });

  it("colours the digits amber from 0:09 and red from 0:05", () => {
    const { container, text, press } = showRunner();
    const digits = () => container.querySelector(".digits")?.classList;
    press("Start");
    wait(50.5);
    expect(text(".digits")).toBe("0:10");
    expect(digits()).toContain("normal");
    wait(1);
    expect(text(".digits")).toBe("0:09");
    expect(digits()).toContain("amber");
    wait(3);
    expect(text(".digits")).toBe("0:06");
    expect(digits()).toContain("amber");
    wait(1);
    expect(text(".digits")).toBe("0:05");
    expect(digits()).toContain("red");
    wait(4);
    expect(text(".digits")).toBe("0:01");
    expect(digits()).toContain("red");
  });

  it("flashes the digits and the screen while amber or red, and not when stopped", () => {
    const { container, press } = showRunner();
    const digits = () => container.querySelector(".digits")?.classList;
    const screenFlash = () => container.querySelector(".screen-flash");
    press("Start");
    wait(50.5);
    expect(digits()).not.toContain("flashing");
    expect(screenFlash()).toBeNull();
    wait(1);
    expect(digits()).toContain("flashing");
    expect(screenFlash()?.classList).toContain("amber");
    wait(4);
    expect(screenFlash()?.classList).toContain("red");
    press("Stop");
    expect(digits()).not.toContain("flashing");
    expect(screenFlash()).toBeNull();
  });

  it("moves to the next rep when the interval runs out", () => {
    const { text, press, label } = showRunner();
    press("Start");
    wait(61.5);
    expect(label(repDots)).toBe("Rep 1 of 1");
    expect(label(roundDots)).toBe("Round 2 of 2");
    expect(text(".digits")).toBe("0:59");
    expect(text(".secondary")).toBe("0:01");
    expect(text(".next")).toBe("Last rep of Main Set (200m)");
  });

  it("stops on section complete with the next section and a button to start it", () => {
    const { text, press } = showRunner();
    press("Start");
    wait(121);
    expect(text("h2")).toBe("Main Set complete");
    expect(text(".summary")).toBe("2 reps · 200m");
    expect(text(".next")).toBe("Next: Cool Down (200m)");
    press("Start Cool Down");
    expect(text(".section-name")).toBe("Cool Down");
    wait(30.5);
    expect(text(".digits")).toBe("0:30");
  });

  it("counts up with no colour for a rep with no interval", () => {
    const { container, text, press } = showRunner();
    press("Start");
    wait(121);
    press("Start Cool Down");
    wait(200.5);
    expect(text(".digits")).toBe("3:20");
    expect(text(".secondary")).toBe("No interval");
    expect(container.querySelector(".digits")?.className).toBe("digits");
  });
});

describe("keeping the screen awake", () => {
  const release = vi.fn(() => Promise.resolve());
  const request = vi.fn(() => Promise.resolve({ release }));
  beforeEach(() => {
    request.mockClear();
    release.mockClear();
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request },
    });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "wakeLock");
  });

  it("holds the lock from Start, through Stop and section complete, until the session is complete", async () => {
    const { press } = showRunner();
    expect(request).not.toHaveBeenCalled();
    press("Start");
    expect(request).toHaveBeenCalledTimes(1);
    // Let the lock be granted.
    await act(async () => {
      await Promise.resolve();
    });
    press("Stop");
    wait(0.5);
    press("Restart rep");
    wait(121);
    expect(release).not.toHaveBeenCalled();
    press("Start Cool Down");
    press("End session");
    expect(release).toHaveBeenCalledTimes(1);
  });
});
