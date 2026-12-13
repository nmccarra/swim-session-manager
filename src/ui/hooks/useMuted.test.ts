// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { useMuted } from "./useMuted";

afterEach(() => {
  localStorage.clear();
});

describe("useMuted", () => {
  it("starts unmuted", () => {
    const { result } = renderHook(() => useMuted());
    expect(result.current[0]).toBe(false);
  });

  it("flips when toggled, and remembers it for the next visit", () => {
    const first = renderHook(() => useMuted());
    act(() => first.result.current[1]());
    expect(first.result.current[0]).toBe(true);
    act(() => first.unmount());
    const next = renderHook(() => useMuted());
    expect(next.result.current[0]).toBe(true);
    act(() => next.result.current[1]());
    expect(localStorage.getItem("swim-session-manager:muted")).toBe("false");
  });
});
