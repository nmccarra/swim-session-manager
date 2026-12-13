// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import { Runner } from "./runner";

const parsed = parseSession(`title: Test
session_date: "2026-12-04"
sections:
  - name: Warm Up
    sets:
      - reps: 1
        distance: 200
        description: Easy
  - name: Main Set
    sets:
      - reps: 3
        distance: 50
        description: Fast
        interval: "1:00"
  - name: Cool Down
    sets:
      - reps: 1
        distance: 100
        description: Easy
        interval: "2:00"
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

/** Moves the fake clock on. The screen updates once a frame (16ms), so tests read it mid-second. */
function wait(seconds: number) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

function showRunner() {
  const { container } = render(<Runner timeline={timeline} />);
  const text = (selector: string) =>
    container.querySelector(selector)?.textContent;
  const label = (selector: string) =>
    container.querySelector(selector)?.getAttribute("aria-label");
  const button = (name: string) =>
    [...container.querySelectorAll("button")].find(
      (b) => b.textContent === name,
    );
  const buttons = () =>
    [...container.querySelectorAll("button")].map((b) => b.textContent);
  const press = (name: string) => {
    const found = button(name);
    if (!found) throw new Error(`no ${name} button in ${buttons().join(", ")}`);
    act(() => {
      fireEvent.click(found);
    });
  };
  const key = (key: string) => {
    act(() => {
      fireEvent.keyDown(window, { key });
    });
  };
  return { container, text, label, button, buttons, press, key };
}

describe("buttons", () => {
  it("offers Start and section navigation before starting", () => {
    const { buttons, button } = showRunner();
    expect(buttons()).toEqual([
      "Start",
      "‹ Previous section",
      "Next section ›",
      "Beeps on",
    ]);
    expect(button("‹ Previous section")?.disabled).toBe(true);
  });

  it("shows Next rep only for a running rep with no interval", () => {
    const { buttons, press } = showRunner();
    press("Start");
    expect(buttons()).toContain("Next rep");
    press("Stop");
    expect(buttons()).not.toContain("Next rep");
    press("Next section ›");
    expect(buttons()).not.toContain("Next rep");
  });

  it("Next rep ends a rep with no interval", () => {
    const { text, press } = showRunner();
    press("Start");
    wait(200.5);
    expect(text(".digits")).toBe("3:20");
    press("Next rep");
    expect(text("h2")).toBe("Warm Up complete");
  });

  it("Stop freezes the clock, and offers restarts and section moves but no resume", () => {
    const { container, text, buttons, press } = showRunner();
    press("Next section ›");
    wait(10.5);
    press("Stop");
    expect(container.querySelector(".runner")?.classList).toContain("stopped");
    expect(text(".stopped-label")).toBe("Stopped");
    wait(30);
    expect(text(".digits")).toBe("0:50");
    expect(text(".secondary")).toBe("0:10");
    expect(buttons()).toEqual([
      "Restart rep",
      "Skip rep",
      "Restart section",
      "‹ Previous section",
      "Next section ›",
      "Beeps on",
    ]);
  });

  it("Restart rep from stopped starts the rep again from zero, running", () => {
    const { container, text, press, label } = showRunner();
    press("Next section ›");
    wait(70.5);
    press("Stop");
    press("Restart rep");
    expect(container.querySelector(".runner")?.classList).toContain("running");
    expect(label(repDots)).toBe("Rep 2 of 3");
    wait(5.5);
    expect(text(".digits")).toBe("0:55");
  });

  it("Restart section from stopped starts the first rep, running", () => {
    const { container, press, label } = showRunner();
    press("Next section ›");
    wait(70.5);
    press("Stop");
    press("Restart section");
    expect(container.querySelector(".runner")?.classList).toContain("running");
    expect(label(repDots)).toBe("Rep 1 of 3");
  });

  it("Restart rep starts the rep again from zero", () => {
    const { text, press, label } = showRunner();
    press("Next section ›");
    wait(70.5);
    expect(label(repDots)).toBe("Rep 2 of 3");
    press("Restart rep");
    wait(0.5);
    expect(label(repDots)).toBe("Rep 2 of 3");
    expect(text(".digits")).toBe("1:00");
  });

  it("Restart section goes back to the section's first rep", () => {
    const { container, text, press, label } = showRunner();
    press("Next section ›");
    wait(70.5);
    expect(container.querySelectorAll(".dot.filled")).toHaveLength(1);
    press("Restart section");
    wait(0.5);
    expect(text(".section-name")).toBe("Main Set");
    expect(label(repDots)).toBe("Rep 1 of 3");
    expect(container.querySelectorAll(".dot.filled")).toHaveLength(0);
    expect(text(".digits")).toBe("1:00");
  });

  it("moves back and forward between sections, starting each straight away", () => {
    const { container, text, press } = showRunner();
    press("Next section ›");
    expect(text(".section-name")).toBe("Main Set");
    expect(container.querySelector(".runner")?.classList).toContain("running");
    press("Next section ›");
    expect(text(".section-name")).toBe("Cool Down");
    press("‹ Previous section");
    expect(text(".section-name")).toBe("Main Set");
  });

  it("End session on the last section finishes the session", () => {
    const { text, press } = showRunner();
    press("Next section ›");
    press("Next section ›");
    press("End session");
    expect(text("h2")).toBe("Session complete");
  });

  it("can repeat a section from section complete", () => {
    const { text, press, label } = showRunner();
    press("Next section ›");
    wait(180.5);
    expect(text("h2")).toBe("Main Set complete");
    press("Repeat Main Set");
    expect(text(".section-name")).toBe("Main Set");
    expect(label(repDots)).toBe("Rep 1 of 3");
  });
});

describe("Skip rep", () => {
  it("starts the next rep straight away", () => {
    const { text, label, press } = showRunner();
    press("Next section ›");
    wait(20.5);
    press("Skip rep");
    expect(label(repDots)).toBe("Rep 2 of 3");
    wait(0.5);
    expect(text(".digits")).toBe("1:00");
  });

  it("starts the next rep running from stopped", () => {
    const { container, label, press } = showRunner();
    press("Next section ›");
    wait(20.5);
    press("Stop");
    press("Skip rep");
    expect(container.querySelector(".runner")?.classList).toContain("running");
    expect(label(repDots)).toBe("Rep 2 of 3");
  });

  it("fills the skipped rep's circle green like the others", () => {
    const { container, press } = showRunner();
    press("Next section ›");
    press("Skip rep");
    expect(container.querySelectorAll(".dot.filled")).toHaveLength(1);
  });

  it("is greyed out and does nothing on the section's last rep", () => {
    const { label, button, press } = showRunner();
    press("Next section ›");
    press("Skip rep");
    press("Skip rep");
    expect(label(repDots)).toBe("Rep 3 of 3");
    expect(button("Skip rep")?.disabled).toBe(true);
    press("Skip rep");
    expect(label(repDots)).toBe("Rep 3 of 3");
  });

  it("is there for a rep with no interval (greyed out here, as Warm Up has one rep)", () => {
    const { button, press } = showRunner();
    press("Start");
    expect(button("Skip rep")?.disabled).toBe(true);
  });
});

describe("beeps toggle", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("turns the beeps off and on, and is there before starting", () => {
    const { button, press } = showRunner();
    expect(button("Beeps on")?.getAttribute("aria-pressed")).toBe("true");
    press("Beeps on");
    expect(button("Beeps off")?.getAttribute("aria-pressed")).toBe("false");
    press("Beeps off");
    expect(button("Beeps on")).toBeDefined();
  });
});

describe("keyboard shortcuts", () => {
  it("space starts, stops, and starts the rep again from zero", () => {
    const { container, text, key } = showRunner();
    const status = () => container.querySelector(".runner")?.classList;
    key(" ");
    expect(status()).toContain("running");
    wait(20.5);
    key(" ");
    expect(status()).toContain("stopped");
    key(" ");
    expect(status()).toContain("running");
    wait(0.5);
    expect(text(".digits")).toBe("0:00");
  });

  it("left and right arrows move between sections", () => {
    const { text, key } = showRunner();
    key("ArrowRight");
    key("ArrowRight");
    expect(text(".section-name")).toBe("Cool Down");
    key("ArrowLeft");
    expect(text(".section-name")).toBe("Main Set");
  });

  it("leaves keys pressed with Ctrl or Cmd to the browser", () => {
    const { text } = showRunner();
    act(() => {
      fireEvent.keyDown(window, { key: "ArrowRight", metaKey: true });
    });
    expect(text(".section-name")).toBe("Warm Up");
  });

  it("stops listening when the runner closes", () => {
    const { unmount } = render(<Runner timeline={timeline} />);
    // Preact 11 runs cleanups on its next flush, which act() forces.
    const remove = vi.spyOn(window, "removeEventListener");
    act(() => unmount());
    expect(remove).toHaveBeenCalledWith("keydown", expect.any(Function));
  });
});
