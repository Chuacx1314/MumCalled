// Ticket 08 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { panicGlowLevel } from "./panicGlow";

describe("panicGlowLevel", () => {
  it.each([
    ["PANIC_MAX", "red"],
    ["PANIC_HIGH", "red"],
    ["DISTRESSED", "red"],
    ["PANIC_ANXIOUS", "amber"],
    ["ANXIOUS", "amber"],
    ["SUSPICIOUS", "amber"],
    ["CALMED", "none"],
    ["RESOLVED", "none"],
    ["", "none"],
    ["SOMETHING_ELSE", "none"],
  ])("%s -> %s", (state, level) => {
    expect(panicGlowLevel(state)).toBe(level);
  });
});
