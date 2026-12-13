/**
 * One lane's timer: useLanes with a single lane, for screens and tests that
 * only need one. See useLanes.ts for how the timer is kept running.
 */
import type { LaneTimeline } from "../../session/types";
import type { TimerHandle } from "../types";
import { useLanes } from "./useLanes";

/** A timer for `timeline`, ready to start its first section. */
export function useTimer(timeline: LaneTimeline): TimerHandle {
  const { states, now, act } = useLanes([timeline]);
  return { state: states[0], now, act };
}
