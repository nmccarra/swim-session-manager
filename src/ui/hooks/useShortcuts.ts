/**
 * Keyboard shortcuts, for running a session at a desk while testing.
 *
 * Listens for keys on the whole page while the component using it is on
 * screen, and stops when it closes. Keys pressed with Ctrl, Alt or Cmd are
 * left alone, so browser shortcuts still work.
 *
 * Space is taken over completely: without that, space on a button that still
 * has focus from a tap would also press that button.
 */
import { useEffect, useRef } from "preact/hooks";
import type { Shortcuts } from "../types";

export function useShortcuts(shortcuts: Shortcuts): void {
  // Read the latest shortcuts on each key press, so the listener is added once.
  const latest = useRef(shortcuts);
  latest.current = shortcuts;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const action = latest.current[event.key];
      if (!action) return;
      event.preventDefault();
      if (!event.repeat) action();
    };
    // A button is pressed on space's key up, so that is stopped too.
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === " " && latest.current[" "]) event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);
}
