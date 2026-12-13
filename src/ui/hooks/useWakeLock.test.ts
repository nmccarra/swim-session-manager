// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWakeLock } from "./useWakeLock";

/** A stand-in for the browser's wake lock, recording requests and releases. */
function mockWakeLock() {
  const release = vi.fn(() => Promise.resolve());
  const request = vi.fn(() => Promise.resolve({ release }));
  Object.defineProperty(navigator, "wakeLock", {
    configurable: true,
    value: { request },
  });
  return { request, release };
}

/** Lets the granted request's promise settle. */
async function settle() {
  await act(async () => {
    await Promise.resolve();
  });
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

let wakeLock: ReturnType<typeof mockWakeLock>;
beforeEach(() => {
  wakeLock = mockWakeLock();
});
afterEach(() => {
  Reflect.deleteProperty(navigator, "wakeLock");
  Reflect.deleteProperty(document, "visibilityState");
});

describe("useWakeLock", () => {
  it("does nothing while inactive", () => {
    renderHook(() => useWakeLock(false));
    expect(wakeLock.request).not.toHaveBeenCalled();
  });

  it("asks for a screen lock when active, and releases it when inactive", async () => {
    const { rerender } = renderHook(({ active }) => useWakeLock(active), {
      initialProps: { active: false },
    });
    rerender({ active: true });
    await settle();
    expect(wakeLock.request).toHaveBeenCalledWith("screen");
    rerender({ active: false });
    await settle();
    expect(wakeLock.release).toHaveBeenCalledTimes(1);
  });

  it("releases the lock when the screen closes", async () => {
    const { unmount } = renderHook(() => useWakeLock(true));
    await settle();
    act(() => unmount());
    expect(wakeLock.release).toHaveBeenCalledTimes(1);
  });

  it("releases a lock granted after the screen has closed", async () => {
    const { unmount } = renderHook(() => useWakeLock(true));
    act(() => unmount());
    await settle();
    expect(wakeLock.release).toHaveBeenCalledTimes(1);
  });

  it("asks again when the page is shown after being hidden", async () => {
    renderHook(() => useWakeLock(true));
    await settle();
    setVisibility("hidden");
    setVisibility("visible");
    await settle();
    expect(wakeLock.request).toHaveBeenCalledTimes(2);
  });

  it("is left alone where the browser has no wake lock", () => {
    Reflect.deleteProperty(navigator, "wakeLock");
    expect(() => renderHook(() => useWakeLock(true))).not.toThrow();
  });

  it("ignores a refused request", async () => {
    wakeLock.request.mockImplementation(() => Promise.reject(new Error("no")));
    renderHook(() => useWakeLock(true));
    await settle();
    expect(wakeLock.release).not.toHaveBeenCalled();
  });
});
