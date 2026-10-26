// Ticket 41b1 (idle nudges). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { nudgeLine, useIdleNudge } from "./idleNudge";

describe("nudgeLine (41b1)", () => {
  it("first nudge asks if the helper is still there; later ones get more anxious and differ", () => {
    expect(nudgeLine(1)).toMatch(/still there/i);
    const lines = [nudgeLine(1), nudgeLine(2), nudgeLine(3)];
    expect(new Set(lines).size).toBe(3);
    expect(nudgeLine(9)).toBe(nudgeLine(3));
    lines.forEach((l) => expect(l).not.toMatch(/[一-鿿]/)); // English only
  });
});

describe("useIdleNudge (41b1)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = (initial: { active: boolean; activityKey: number }) => {
    const onNudge = vi.fn();
    const onGiveUp = vi.fn();
    const hook = renderHook((p: { active: boolean; activityKey: number }) =>
      useIdleNudge({ ...p, idleMs: 1000, maxNudges: 3, onNudge, onGiveUp }), { initialProps: initial });
    return { ...hook, onNudge, onGiveUp };
  };

  it("nudges every idleMs (1, 2, 3), then gives up once after one more idle period", () => {
    const { onNudge, onGiveUp } = setup({ active: true, activityKey: 0 });
    act(() => vi.advanceTimersByTime(999));
    expect(onNudge).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onNudge).toHaveBeenLastCalledWith(1);
    act(() => vi.advanceTimersByTime(2000));
    expect(onNudge.mock.calls.map((c) => c[0])).toEqual([1, 2, 3]);
    expect(onGiveUp).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1000));
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(10000));
    expect(onNudge).toHaveBeenCalledTimes(3);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });

  it("helper activity resets the timer AND the nudge count", () => {
    const { rerender, onNudge, onGiveUp } = setup({ active: true, activityKey: 0 });
    act(() => vi.advanceTimersByTime(2000)); // nudges 1, 2
    rerender({ active: true, activityKey: 1 });
    act(() => vi.advanceTimersByTime(999));
    expect(onNudge).toHaveBeenCalledTimes(2);
    act(() => vi.advanceTimersByTime(1));
    expect(onNudge).toHaveBeenLastCalledWith(1);
    expect(onGiveUp).not.toHaveBeenCalled();
  });

  it("inactive (Mum speaking, waiting for reply, call ended) never nudges; reactivating starts a fresh idle period", () => {
    const { rerender, onNudge } = setup({ active: false, activityKey: 0 });
    act(() => vi.advanceTimersByTime(5000));
    expect(onNudge).not.toHaveBeenCalled();
    rerender({ active: true, activityKey: 0 });
    act(() => vi.advanceTimersByTime(999));
    expect(onNudge).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onNudge).toHaveBeenCalledWith(1);
  });

  it("clears its timer on unmount", () => {
    const { unmount, onNudge } = setup({ active: true, activityKey: 0 });
    unmount();
    act(() => vi.advanceTimersByTime(5000));
    expect(onNudge).not.toHaveBeenCalled();
  });
});
