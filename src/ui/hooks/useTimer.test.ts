// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseSession } from "../../session/parse";
import { sessionTimeline } from "../../session/timeline";
import {
  elapsedSeconds,
  nextSection,
  restartRep,
  start,
  stop,
} from "../../timer/engine";
import { useTimer } from "./useTimer";

const parsed = parseSession(`title: Test
session_date: "2026-12-04"
sections:
  - name: Main Set
    sets:
      - reps: 2
        distance: 50
        description: Fast
        interval: "1:00"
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
});
afterEach(() => {
  vi.useRealTimers();
});

/** Moves the fake clock on, running the animation frames due in that time. */
function wait(seconds: number) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

describe("useTimer", () => {
  it("starts ready on the first rep, with nothing moving", () => {
    const { result } = renderHook(() => useTimer(timeline));
    wait(5);
    expect(result.current.state.status).toBe("ready");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the elapsed time up to date while running", () => {
    const { result } = renderHook(() => useTimer(timeline));
    act(() => result.current.act(start));
    wait(12);
    const { state, now } = result.current;
    expect(elapsedSeconds(state, now)).toBeCloseTo(12, 1);
  });

  it("moves to the next rep when the interval runs out", () => {
    const { result } = renderHook(() => useTimer(timeline));
    act(() => result.current.act(start));
    wait(61);
    expect(result.current.state.repIndex).toBe(1);
    expect(
      elapsedSeconds(result.current.state, result.current.now),
    ).toBeCloseTo(1, 1);
  });

  it("stops the loop at section complete", () => {
    const { result } = renderHook(() => useTimer(timeline));
    act(() => result.current.act(start));
    wait(121);
    expect(result.current.state.status).toBe("sectionComplete");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops the loop and freezes the clock when stopped, and restarts from zero", () => {
    const { result } = renderHook(() => useTimer(timeline));
    act(() => result.current.act(start));
    wait(10);
    act(() => result.current.act(stop));
    expect(vi.getTimerCount()).toBe(0);
    wait(30);
    expect(
      elapsedSeconds(result.current.state, result.current.now),
    ).toBeCloseTo(10, 1);
    act(() => result.current.act(restartRep));
    wait(5);
    expect(
      elapsedSeconds(result.current.state, result.current.now),
    ).toBeCloseTo(5, 1);
  });

  it("catches up before an action, so a late press still counts reps", () => {
    const { result } = renderHook(() => useTimer(timeline));
    act(() => result.current.act(start));
    // No frames run, as when the tab is hidden: the next action catches up first.
    vi.setSystemTime(Date.now() + 65_000);
    act(() => result.current.act(stop));
    expect(result.current.state.repIndex).toBe(1);
    expect(
      elapsedSeconds(result.current.state, result.current.now),
    ).toBeCloseTo(5, 1);
  });

  it("counts up a rep with no interval until the coach moves on", () => {
    const { result } = renderHook(() => useTimer(timeline));
    act(() => result.current.act(start));
    wait(121);
    act(() => result.current.act(nextSection));
    wait(300);
    expect(
      elapsedSeconds(result.current.state, result.current.now),
    ).toBeCloseTo(300, 0);
    act(() => result.current.act(nextSection));
    expect(result.current.state.status).toBe("sessionComplete");
  });

  it("stops asking for frames when the screen closes", () => {
    const { result, unmount } = renderHook(() => useTimer(timeline));
    act(() => result.current.act(start));
    wait(1);
    const cancel = vi.spyOn(window, "cancelAnimationFrame");
    // Preact 11 runs cleanups on its next flush, which act() forces.
    act(() => unmount());
    expect(cancel).toHaveBeenCalled();
  });
});
