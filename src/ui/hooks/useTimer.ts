/**
 * Keeps the timer engine running on screen.
 *
 * The engine never reads the clock itself; this hook does. While the timer is
 * running it asks the browser for a callback before every screen refresh
 * (requestAnimationFrame), reads Date.now(), runs `tick`, and stores the
 * result, so Preact redraws the digits. When the timer is stopped, ready or
 * complete, nothing changes on its own, so the loop stops.
 *
 * Browsers stop animation frames while the tab is hidden or the device is
 * asleep. That is fine: the first frame after waking ticks with the real time,
 * and the engine carries any overshoot into the following reps.
 */
import { useCallback, useEffect, useState } from "preact/hooks";
import type { SessionTimeline } from "../../session/types";
import { createTimer, tick } from "../../timer/engine";
import type { TimerState } from "../../timer/types";
import type { TimerAction, TimerHandle } from "../types";

interface Snapshot {
  state: TimerState;
  now: number;
}

/** A timer for `timeline`, ready to start its first section. */
export function useTimer(timeline: SessionTimeline): TimerHandle {
  const [snapshot, setSnapshot] = useState<Snapshot>(() => ({
    state: createTimer(timeline),
    now: Date.now(),
  }));
  const running = snapshot.state.status === "running";

  // Runs after the first draw, then again only when the timer starts or
  // stops running (the [running] at the end).
  useEffect(() => {
    if (!running) return;

    // The frame the browser will call onFrame for next. Kept so it can be cancelled.
    let pendingFrame: number;

    // Called by the browser just before each screen refresh: move the timer
    // on to now and save it (which redraws the screen), then ask to be called
    // again at the next refresh.
    function onFrame() {
      const now = Date.now();
      setSnapshot((saved) => ({ state: tick(saved.state, now), now }));
      pendingFrame = window.requestAnimationFrame(onFrame);
    }

    // Ask for the first frame; from then on, each frame asks for the next.
    pendingFrame = window.requestAnimationFrame(onFrame);

    // When the timer stops running or the screen closes, cancel the waiting
    // frame. onFrame isn't called again, so the loop ends.
    return () => window.cancelAnimationFrame(pendingFrame);
  }, [running]);

  // Made once and kept (the [] at the end), so buttons get the same function on every draw.
  const act = useCallback((action: TimerAction) => {
    const now = Date.now();
    // Catch up first (tick), then run the button's action at the same moment.
    setSnapshot((saved) => ({
      state: action(tick(saved.state, now), now),
      now,
    }));
  }, []);

  return { state: snapshot.state, now: snapshot.now, act };
}
