/**
 * Keeps the screen on while `active` is true, using the Screen Wake Lock API.
 *
 * The browser hands back a lock (a "sentinel") that keeps the screen on until
 * it's released. This asks for one when `active` becomes true and releases it
 * when `active` becomes false or the screen closes.
 *
 * The browser drops the lock by itself whenever the page is hidden (another
 * app, or the iPad locked), so it is asked for again when the page is shown.
 *
 * Browsers without the API, or that refuse the lock (low battery, for example),
 * are left alone: the screen then follows the device's Auto-Lock setting.
 */
import { useEffect } from "preact/hooks";

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let closed = false;

    function requestLock() {
      navigator.wakeLock.request("screen").then(
        (granted) => {
          // The effect may have been cleaned up while the request was waiting.
          if (closed) void granted.release();
          else lock = granted;
        },
        () => {},
      );
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") requestLock();
    }

    requestLock();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      void lock?.release();
    };
  }, [active]);
}
