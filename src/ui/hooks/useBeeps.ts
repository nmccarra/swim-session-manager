/**
 * Beeps at 3, 2 and 1 seconds left of a rep's interval, unless muted.
 *
 * Each draw works out the whole seconds left, as the big digits show them.
 * When that number changes to 3, 2 or 1, it beeps once. The rep it belongs to
 * is part of the check, so restarting a rep beeps again on the way down, and
 * a number shown on several draws in a row only beeps the first time.
 *
 * Reps with no interval, and a timer that isn't running, never beep.
 */
import { useEffect, useRef } from "preact/hooks";
import { remainingSeconds } from "../../timer/engine";
import type { TimerState } from "../../timer/types";
import { beep, unlockAudio } from "../audio";

const BEEP_AT = [3, 2, 1];

export function useBeeps(state: TimerState, now: number, muted: boolean): void {
  // Sound only plays after a tap or key press, so unlock it on the first one.
  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);

  const remaining =
    state.status === "running" ? remainingSeconds(state, now) : undefined;
  const secondsLeft =
    remaining === undefined ? undefined : Math.ceil(remaining);
  const rep = `${state.sectionIndex}:${state.repIndex}:${state.repStartedAt}`;

  // The last beep, as rep and second, so each second beeps only once.
  const lastBeep = useRef("");
  useEffect(() => {
    if (muted || secondsLeft === undefined) return;
    if (!BEEP_AT.includes(secondsLeft)) return;
    const thisBeep = `${rep}:${secondsLeft}`;
    if (lastBeep.current === thisBeep) return;
    lastBeep.current = thisBeep;
    beep();
  }, [muted, secondsLeft, rep]);
}
