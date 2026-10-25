// Ticket 06 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { createBargeInDetector, truncateSpoken } from "./bargeIn";

describe("createBargeInDetector", () => {
  it("fires only after the level stays above threshold for minMs", () => {
    const d = createBargeInDetector({ threshold: 0.1, minMs: 300 });
    expect(d.push(0.2, 0)).toBe(false);
    expect(d.push(0.2, 150)).toBe(false);
    expect(d.push(0.2, 310)).toBe(true);
  });

  it("a dip below threshold restarts the window", () => {
    const d = createBargeInDetector({ threshold: 0.1, minMs: 300 });
    d.push(0.2, 0);
    d.push(0.05, 200);
    expect(d.push(0.2, 400)).toBe(false);
    expect(d.push(0.2, 710)).toBe(true);
  });

  it("ignores levels at or below the playback echo floor", () => {
    const d = createBargeInDetector({ threshold: 0.1, minMs: 300 });
    d.setEchoFloor(0.3);
    d.push(0.25, 0);
    expect(d.push(0.25, 400)).toBe(false);
    d.push(0.5, 500);
    expect(d.push(0.5, 820)).toBe(true);
  });

  it("fires once per speech burst until reset", () => {
    const d = createBargeInDetector({ threshold: 0.1, minMs: 100 });
    d.push(0.2, 0);
    expect(d.push(0.2, 120)).toBe(true);
    expect(d.push(0.2, 240)).toBe(false);
    d.reset();
    d.push(0.2, 300);
    expect(d.push(0.2, 420)).toBe(true);
  });
});

describe("truncateSpoken", () => {
  it("keeps the words already heard and ends with a dash", () => {
    expect(truncateSpoken("Aiyo boy the police say I must pay now", 0.5)).toBe("Aiyo boy the police—");
  });
  it("keeps at least one word", () => {
    expect(truncateSpoken("Aiyo boy", 0)).toBe("Aiyo—");
  });
  it("returns the full text when fully played", () => {
    expect(truncateSpoken("Aiyo boy", 1)).toBe("Aiyo boy");
  });
});
