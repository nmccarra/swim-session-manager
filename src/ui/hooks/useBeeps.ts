/**
 * Beeps at 5, 4, 3, 2 and 1 seconds left of a rep's interval, and a long beep at
 * 0:00 when the time runs out.
 *
 * After each draw it compares this draw with the one before:
 * - The whole seconds left (as the big digits show them) changed to 5, 4,
 *   3, 2 or 1, or a new rep started there: a short beep. A number shown on many
 *   draws in a row only beeps the first time.
 * - The last draw was in the rep's final second and the time has now run
 *   out: a long beep. "Run out" means the next rep started exactly when the
 *   last one ended, or the section or session is complete. Stop, restart
 *   and section moves don't count, and nor does catching up after the
 *   screen was asleep.
 *
 * Reps with no interval, and a timer that isn't running, never beep.
 *
 * With lanes, the long beep plays when any lane's time runs out, and the 5,
 * 4, 3, 2, 1 beeps follow only the first lane, so overlapping countdowns
 * don't blur together.
 */
import { useEffect, useRef } from "preact/hooks";
import { currentRep, remainingSeconds } from "../../timer/engine";
import type { TimerState } from "../../timer/types";
import { beep, longBeep, unlockAudio } from "../audio";
import type { BeepMoment } from "../types";

const BEEP_AT = [5, 4, 3, 2, 1];

export function useBeeps(states: readonly TimerState[], now: number): void {
  // Sound only plays after a tap or key press, so unlock it on the first one.
  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);

  // The last draw, one moment per lane, to compare with.
  const previous = useRef<BeepMoment[] | undefined>(undefined);
  // No dependency list: runs after every draw.
  useEffect(() => {
    const befores = previous.current;
    const currents = states.map((state) => momentOf(state, now));
    previous.current = currents;
    if (befores === undefined) return;
    const ranOut = states.map((state, lane) => {
      const before = befores[lane];
      return before !== undefined && timeRanOut(before, state);
    });
    if (ranOut.includes(true)) longBeep();
    // The countdown follows the first lane. When its own time has just run
    // out, the next rep's first second isn't a countdown beep, even if that
    // rep is 5 seconds or shorter.
    const before = befores[0];
    const current = currents[0];
    if (ranOut[0] || before === undefined || current === undefined) return;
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
