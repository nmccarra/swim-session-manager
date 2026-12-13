/**
 * Keeps every lane's timer running on screen, on one clock.
 *
 * The engine never reads the clock itself; this hook does. While any lane is
 * running it asks the browser for a callback before every screen refresh
 * (requestAnimationFrame), reads Date.now() once, runs `tick` on every lane
 * with that same time, and stores the result, so Preact redraws. When no lane
 * is running, nothing changes on its own, so the loop stops.
 *
 * Browsers stop animation frames while the tab is hidden or the device is
 * asleep. That is fine: the first frame after waking ticks with the real time,
 * and the engine carries any overshoot into the following reps.
 */
import { useCallback, useEffect, useState } from "preact/hooks";
import type { LaneTimeline } from "../../session/types";
import { createTimer, tick } from "../../timer/engine";
import type { TimerAction, TimerState } from "../../timer/types";
import type { LanesHandle } from "../types";

interface Snapshot {
  states: [TimerState, ...TimerState[]];
  now: number;
}

/** Runs `action` on each lane after catching it up to now (tick). Lane index `only` limits it to one lane. */
function step(
  states: Snapshot["states"],
  action: TimerAction,
  now: number,
  only?: number,
): Snapshot["states"] {
  return states.map((state, lane) =>
    only === undefined || only === lane
      ? action(tick(state, now), now)
      : tick(state, now),
  ) as Snapshot["states"];
}

/** A timer per lane, each ready to start its first section. */
export function useLanes(
  lanes: readonly [LaneTimeline, ...LaneTimeline[]],
): LanesHandle {
  const [snapshot, setSnapshot] = useState<Snapshot>(() => ({
    states: lanes.map((lane) => createTimer(lane)) as Snapshot["states"],
    now: Date.now(),
  }));
  const running = snapshot.states.some((state) => state.status === "running");

  // Runs after the first draw, then again only when the lanes start or stop
  // running (the [running] at the end).
  useEffect(() => {
    if (!running) return;

    // The frame the browser will call onFrame for next. Kept so it can be cancelled.
    let pendingFrame: number;

    // Called by the browser just before each screen refresh: move every lane
    // on to now and save them (which redraws the screen), then ask to be
    // called again at the next refresh.
    function onFrame() {
      const now = Date.now();
      setSnapshot((saved) => ({
        states: saved.states.map((state) =>
          tick(state, now),
        ) as Snapshot["states"],
        now,
      }));
      pendingFrame = window.requestAnimationFrame(onFrame);
    }

    // Ask for the first frame; from then on, each frame asks for the next.
    pendingFrame = window.requestAnimationFrame(onFrame);

    // When no lane is running or the screen closes, cancel the waiting
    // frame. onFrame isn't called again, so the loop ends.
    return () => window.cancelAnimationFrame(pendingFrame);
  }, [running]);

  // Made once and kept (the [] at the end), so buttons get the same function on every draw.
  const act = useCallback((action: TimerAction) => {
    const now = Date.now();
    setSnapshot((saved) => ({ states: step(saved.states, action, now), now }));
  }, []);

  const actOn = useCallback((lane: number, action: TimerAction) => {
    const now = Date.now();
    setSnapshot((saved) => ({
      states: step(saved.states, action, now, lane),
      now,
    }));
  }, []);

  return { states: snapshot.states, now: snapshot.now, act, actOn };
}
