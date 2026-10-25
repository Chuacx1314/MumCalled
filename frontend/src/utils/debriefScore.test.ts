// Ticket 11 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { computeDebriefScore, momentToBeat } from "./debriefScore";

const m = (status: "reached" | "late" | "missed", goal = "g") => ({ id: goal, goal, status, source: "s" });

describe("computeDebriefScore", () => {
  it("full marks for all reached and no harmful advice", () => {
    expect(computeDebriefScore({ milestones: [m("reached"), m("reached")], harmful_advice: [] } as any)).toBe(100);
  });
  it("late counts half, missed counts zero", () => {
    expect(computeDebriefScore({ milestones: [m("reached"), m("late"), m("missed"), m("missed")], harmful_advice: [] } as any)).toBe(38);
  });
  it("each harmful advice costs 10, never below 0", () => {
    expect(computeDebriefScore({ milestones: [m("reached"), m("reached")], harmful_advice: ["a", "b"] } as any)).toBe(80);
    expect(computeDebriefScore({ milestones: [m("missed")], harmful_advice: ["a"] } as any)).toBe(0);
  });
  it("no milestones gives 0", () => {
    expect(computeDebriefScore({ milestones: [], harmful_advice: [] } as any)).toBe(0);
  });
});

describe("momentToBeat", () => {
  it("picks the first missed milestone, else the first late one, else null", () => {
    expect(momentToBeat([m("reached", "a"), m("late", "b"), m("missed", "c")] as any)?.goal).toBe("c");
    expect(momentToBeat([m("reached", "a"), m("late", "b")] as any)?.goal).toBe("b");
    expect(momentToBeat([m("reached", "a")] as any)).toBeNull();
  });
});
