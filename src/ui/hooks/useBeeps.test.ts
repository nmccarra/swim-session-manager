// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import { restartRep, start, stop } from "../../timer/engine";
import { beep, longBeep, unlockAudio } from "../audio";
import { useBeeps } from "./useBeeps";
import { useLanes } from "./useLanes";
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
const timeline = sessionTimeline(parsed.session).lanes[0];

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
function render() {
  return renderHook(() => {
    const timer = useTimer(timeline);
    useBeeps([timer.state], timer.now);
    return timer;
  });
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
  it("beeps once each at 5, 4, 3, 2 and 1 seconds left", () => {
    const { result } = render();
    act(() => result.current.act(start));
    wait(4.9);
    expect(beep).not.toHaveBeenCalled();
    wait(0.2);
    expect(beep).toHaveBeenCalledTimes(1);
    for (const count of [2, 3, 4, 5]) {
      wait(1);
      expect(beep).toHaveBeenCalledTimes(count);
    }
    wait(0.8);
    expect(beep).toHaveBeenCalledTimes(5);
  });

  it("gives a long beep at 0:00 as the next rep starts, then counts down again", () => {
    const { result } = render();
    act(() => result.current.act(start));
    wait(9.9);
    expect(longBeep).not.toHaveBeenCalled();
    wait(0.2);
    expect(longBeep).toHaveBeenCalledTimes(1);
    expect(beep).toHaveBeenCalledTimes(5);
    wait(10);
    expect(beep).toHaveBeenCalledTimes(10);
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
    expect(beep).toHaveBeenCalledTimes(4);
    act(() => result.current.act(restartRep));
    wait(9.5);
    expect(beep).toHaveBeenCalledTimes(9);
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

describe("useBeeps with lanes", () => {
  // Lane 1's rep runs 10 seconds, Lane 2's 7, so their countdowns overlap.
  const lanes = parseSession(`title: Lanes
lanes: [Lane 1, Lane 2]
sections:
  - name: Main Set
    sets:
      - reps: 1
        distance: 50
        description: Fast
        interval: "0:10"
        lanes:
          Lane 2: { interval: "0:07" }
  - name: Cool Down
    sets:
      - { reps: 1, distance: 200, description: Easy }
`);
  if (!lanes.ok) throw new Error(lanes.errors.join("\n"));
  const { lanes: timelines } = sessionTimeline(lanes.session);

  // The same, with the slower lane second.
  const slowerSecond = parseSession(`title: Lanes
lanes: [Lane 1, Lane 2]
sections:
  - name: Main Set
    sets:
      - reps: 1
        distance: 50
        description: Fast
        interval: "0:07"
        lanes:
          Lane 2: { interval: "0:10" }
`);
  if (!slowerSecond.ok) throw new Error(slowerSecond.errors.join("\n"));

  function renderLanes(laneTimelines = timelines) {
    return renderHook(() => {
      const runner = useLanes(laneTimelines);
      useBeeps(runner.states, runner.now);
      return runner;
    });
  }

  it("counts down 5, 4, 3, 2, 1 for every lane, with one beep when two lanes reach the same second", () => {
    const { result } = renderLanes();
    act(() => result.current.act(start));
    // Lane 2 counts down at 2 to 6 seconds in; Lane 1 at 5 to 9, so the
    // 5- and 6-second beeps are shared.
    wait(6.5);
    expect(beep).toHaveBeenCalledTimes(5);
    wait(3);
    expect(beep).toHaveBeenCalledTimes(8);
  });

  it("counts down the slower lane after the faster lane has finished, when the slower lane is second", () => {
    const { result } = renderLanes(sessionTimeline(slowerSecond.session).lanes);
    act(() => result.current.act(start));
    wait(7.5);
    expect(result.current.states[0]?.status).toBe("sessionComplete");
    const before = vi.mocked(beep).mock.calls.length;
    wait(2);
    expect(vi.mocked(beep).mock.calls.length - before).toBe(2);
  });

  it("gives the long beep when any lane's time runs out", () => {
    const { result } = renderLanes();
    act(() => result.current.act(start));
    wait(7.5);
    expect(longBeep).toHaveBeenCalledTimes(1);
    wait(3);
    expect(longBeep).toHaveBeenCalledTimes(2);
  });
});
