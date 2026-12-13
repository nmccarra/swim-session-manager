/**
 * Beeps at 3, 2 and 1 seconds left of a rep's interval, and a long beep at
 * 0:00 when the time runs out, unless muted.
 *
 * After each draw it compares this draw with the one before:
 * - The whole seconds left (as the big digits show them) changed to 3, 2
 *   or 1, or a new rep started there: a short beep. A number shown on many
 *   draws in a row only beeps the first time.
 * - The last draw was in the rep's final second and the time has now run
 *   out: a long beep. "Run out" means the next rep started exactly when the
 *   last one ended, or the section or session is complete. Stop, restart
 *   and section moves don't count, and nor does catching up after the
 *   screen was asleep.
 *
 * Reps with no interval, and a timer that isn't running, never beep.
 */
import { useEffect, useRef } from "preact/hooks";
import { currentRep, remainingSeconds } from "../../timer/engine";
import type { TimerState } from "../../timer/types";
import { beep, longBeep, unlockAudio } from "../audio";
import type { BeepMoment } from "../types";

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

  // The last draw, to compare with. Kept up to date even while muted, so
  // turning the beeps on mid-second doesn't beep straight away.
  const previous = useRef<BeepMoment | undefined>(undefined);
  // No dependency list: runs after every draw.
  useEffect(() => {
    const before = previous.current;
    const current = momentOf(state, now);
    previous.current = current;
    if (muted || before === undefined) return;
    if (timeRanOut(before, state)) {
      longBeep();
      return;
    }
    const changed =
      current.secondsLeft !== before.secondsLeft ||
      current.repStartedAt !== before.repStartedAt;
    if (
      changed &&
      current.secondsLeft !== undefined &&
      BEEP_AT.includes(current.secondsLeft)
    ) {
      beep();
    }
  });
}

function momentOf(state: TimerState, now: number): BeepMoment {
  const interval = currentRep(state)?.interval;
  const running = state.status === "running" && interval !== undefined;
  const remaining = running ? remainingSeconds(state, now) : undefined;
  return {
    secondsLeft: remaining === undefined ? undefined : Math.ceil(remaining),
    repStartedAt: state.repStartedAt,
    ...(running && { endsAt: state.repStartedAt + interval * 1000 }),
  };
}

function timeRanOut(before: BeepMoment, state: TimerState): boolean {
  if (before.secondsLeft !== 1 || before.endsAt === undefined) return false;
  if (state.status === "running") return state.repStartedAt === before.endsAt;
  return (
    state.status === "sectionComplete" || state.status === "sessionComplete"
  );
}
