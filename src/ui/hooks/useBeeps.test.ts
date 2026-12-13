// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import { restartRep, start, stop } from "../../timer/engine";
import { beep, longBeep, unlockAudio } from "../audio";
import { useBeeps } from "./useBeeps";
import { useTimer } from "./useTimer";

vi.mock("../audio", () => ({
  beep: vi.fn(),
  longBeep: vi.fn(),
  unlockAudio: vi.fn(),
}));

const parsed = parseSession(`title: Test
session_date: "2026-12-04"
sections:
  - name: Main Set
    sets:
      - reps: 2
        distance: 50
        description: Fast
        interval: "0:10"
  - name: Cool Down
    sets:
      - reps: 1
        distance: 200
        description: Easy
`);
if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
const timeline = sessionTimeline(parsed.session);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-04T19:30:00") });
  vi.mocked(beep).mockClear();
  vi.mocked(longBeep).mockClear();
  vi.mocked(unlockAudio).mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

/** The timer and the beeps together, as the runner uses them. */
function render(muted = false) {
  return renderHook(
    ({ muted }) => {
      const timer = useTimer(timeline);
      useBeeps(timer.state, timer.now, muted);
      return timer;
    },
    { initialProps: { muted } },
  );
}

/**
 * Moves the fake clock on a tenth of a second at a time, letting the screen
 * redraw after each step, as it would in a browser. (One big jump would only
 * redraw at the end and skip the seconds in between.)
 */
function wait(seconds: number) {
  for (let step = 0; step < Math.round(seconds * 10); step += 1) {
    act(() => {
      vi.advanceTimersByTime(100);
    });
  }
}

describe("useBeeps", () => {
  it("beeps once each at 3, 2 and 1 seconds left", () => {
    const { result } = render();
    act(() => result.current.act(start));
    wait(6.9);
    expect(beep).not.toHaveBeenCalled();
    wait(0.2);
    expect(beep).toHaveBeenCalledTimes(1);
    wait(1);
    expect(beep).toHaveBeenCalledTimes(2);
    wait(1);
    expect(beep).toHaveBeenCalledTimes(3);
    wait(0.8);
    expect(beep).toHaveBeenCalledTimes(3);
  });

  it("gives a long beep at 0:00 as the next rep starts, then counts down again", () => {
    const { result } = render();
    act(() => result.current.act(start));
    wait(9.9);
    expect(longBeep).not.toHaveBeenCalled();
    wait(0.2);
    expect(longBeep).toHaveBeenCalledTimes(1);
    expect(beep).toHaveBeenCalledTimes(3);
    wait(10);
    expect(beep).toHaveBeenCalledTimes(6);
  });

  it("gives a long beep at 0:00 on the section's last rep", () => {
    const { result } = render();
    act(() => result.current.act(start));
    wait(20.1);
    expect(result.current.state.status).toBe("sectionComplete");
    expect(longBeep).toHaveBeenCalledTimes(2);
  });

  it("gives no long beep when stopped or restarted in the last second", () => {
    const { result } = render();
    act(() => result.current.act(start));
    wait(9.5);
    act(() => result.current.act(restartRep));
    wait(9.5);
    act(() => result.current.act(stop));
    wait(5);
    expect(longBeep).not.toHaveBeenCalled();
  });

  it("beeps again when a rep is restarted on the way down", () => {
    const { result } = render();
    act(() => result.current.act(start));
    wait(8.5);
    expect(beep).toHaveBeenCalledTimes(2);
    act(() => result.current.act(restartRep));
    wait(9.5);
    expect(beep).toHaveBeenCalledTimes(5);
  });

  it("doesn't beep when muted", () => {
    const { result } = render(true);
    act(() => result.current.act(start));
    wait(20.1);
    expect(beep).not.toHaveBeenCalled();
    expect(longBeep).not.toHaveBeenCalled();
  });

  it("doesn't beep while stopped or for a rep with no interval", () => {
    const { result } = render();
    act(() => result.current.act(start));
    wait(5);
    act(() => result.current.act(stop));
    wait(10);
    expect(beep).not.toHaveBeenCalled();
  });

  it("unlocks sound on the first tap or key press", () => {
    render();
    window.dispatchEvent(new Event("pointerdown"));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(unlockAudio).toHaveBeenCalledTimes(2);
  });
});
