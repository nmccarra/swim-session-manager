/**
 * Whether the beeps are muted, remembered between visits in localStorage.
 * Starts unmuted. Returns the current value and a function that flips it.
 */
import { useCallback, useEffect, useState } from "preact/hooks";

const KEY = "swim-session-manager:muted";

export function useMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState(readMuted);
  // Save it whenever it changes.
  useEffect(() => writeMuted(muted), [muted]);
  const toggleMuted = useCallback(() => setMuted((was) => !was), []);
  return [muted, toggleMuted];
}

// localStorage can throw (private browsing, storage turned off): fall back to unmuted.
function readMuted(): boolean {
  try {
    return localStorage.getItem(KEY) === "true";
  } catch {
    return false;
  }
}

function writeMuted(muted: boolean): void {
  try {
    localStorage.setItem(KEY, String(muted));
  } catch {
    // Not remembered, but the toggle still works for this visit.
  }
}
