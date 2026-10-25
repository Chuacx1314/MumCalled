// Ticket 26 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { computeCallScore } from "../../services/pastCallsService";
import { computeDebriefScore, tierFromScore } from "../../utils/debriefScore";

const d: any = {
  milestones: [
    { id: "a", goal: "a", status: "reached", source: "" },
    { id: "b", goal: "b", status: "reached", source: "" },
    { id: "c", goal: "c", status: "late", source: "" },
    { id: "d", goal: "d", status: "missed", source: "" },
  ],
  harmful_advice: ["x"], total_milestones: 4, reached_count: 2, late_count: 1, missed_count: 1,
};

describe("Ticket 26: one score everywhere", () => {
  it("saved past-call score equals the shown debrief score", () => {
    expect(computeCallScore(d)).toBe(computeDebriefScore(d));
  });
  it("tier comes from the same score", () => {
    expect(tierFromScore(100)).toBe("S");
    expect(tierFromScore(90)).toBe("S");
    expect(tierFromScore(80)).toBe("A");
    expect(tierFromScore(75)).toBe("A");
    expect(tierFromScore(53)).toBe("B");
    expect(tierFromScore(40)).toBe("B");
    expect(tierFromScore(39)).toBe("C");
  });
  it("a rude hang-up by Mum costs 10 points", () => {
    const withHangup = { ...d, timeline: [{ t_ms: 1, time_formatted: "00:01", actor: "victim", type: "call_ended", description: "", payload: { reason: "rude" } }] };
    expect(computeDebriefScore(withHangup)).toBe(computeDebriefScore(d) - 10);
  });
});
