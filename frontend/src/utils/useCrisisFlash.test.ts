// Ticket 20 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCrisisFlash } from "./useCrisisFlash";

describe("useCrisisFlash", () => {
  afterEach(() => vi.useRealTimers());

  it("flashes for 500 ms when the banner first appears, then stops", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ visible }) => useCrisisFlash(visible), { initialProps: { visible: false } });
    expect(result.current.flash).toBe(false);
    rerender({ visible: true });
    expect(result.current.flash).toBe(true);
    expect(result.current.shake).toBe(true);
    act(() => { vi.advanceTimersByTime(600); });
    expect(result.current.flash).toBe(false);
  });

  it("does not flash again while the banner stays visible", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ visible }) => useCrisisFlash(visible), { initialProps: { visible: true } });
    act(() => { vi.advanceTimersByTime(600); });
    rerender({ visible: true });
    expect(result.current.flash).toBe(false);
  });

  it("can flash again after reset()", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ visible }) => useCrisisFlash(visible), { initialProps: { visible: true } });
    act(() => { vi.advanceTimersByTime(600); });
    act(() => { result.current.reset(); });
    rerender({ visible: false });
    rerender({ visible: true });
    expect(result.current.flash).toBe(true);
  });
});
