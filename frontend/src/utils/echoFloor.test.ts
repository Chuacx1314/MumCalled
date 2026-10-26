// Ticket 45 (call-realism). Written by the orchestrator; builders must not edit this file.
// Mum's own voice from the speakers must not count as the helper barging in.
// The echo floor is learned from the loud part of the opening, not the median, so a quiet or
// late start ("Hello?") does not leave the gate too low for her louder words.
import { describe, it, expect } from "vitest";
import { createBargeInDetector, echoFloorFrom } from "./bargeIn";

// 20 samples (50 ms each): Mum's audio starts late, quiet at first, then loud.
const opening = [0, 0, 0, 0, 0, 0, 0, 0.01, 0.01, 0.02, 0.05, 0.1, 0.18, 0.2, 0.22, 0.24, 0.2, 0.19, 0.21, 0.23];

describe("echoFloorFrom (45)", () => {
  it("is at least as loud as the loudest part of Mum's own echo", () => {
    expect(echoFloorFrom(opening)).toBeGreaterThanOrEqual(0.24);
  });

  it("is 0 when nothing was heard, and never negative", () => {
    expect(echoFloorFrom([])).toBe(0);
    expect(echoFloorFrom([0, 0, 0])).toBe(0);
  });

  it("with that floor, Mum's echo at her loudest does not fire, but the helper talking louder does", () => {
    const d = createBargeInDetector({ threshold: 0.06, minMs: 300 });
    d.setEchoFloor(echoFloorFrom(opening));
    let fired = false;
    for (let t = 0; t <= 1000; t += 50) fired = d.push(0.24, t) || fired;
    expect(fired).toBe(false);
    d.reset();
    for (let t = 2000; t <= 2500; t += 50) fired = d.push(0.6, t) || fired;
    expect(fired).toBe(true);
  });
});
