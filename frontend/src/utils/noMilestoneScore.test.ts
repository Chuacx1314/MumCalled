// Ticket 29 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { computeCallScore, computeScoreDeltas } from "../services/pastCallsService";
import { tierLabel } from "./debriefScore";

const rec = (id: string, score: number | null, date: string) =>
  ({ call_id: id, scenario_id: "s1", score, date } as any);

describe("Ticket 29: no milestones means no score", () => {
  it("a debrief without milestones has no score", () => {
    expect(computeCallScore({ total_milestones: 0, reached_count: 0, milestones: [] } as any)).toBeNull();
  });
  it("unscored calls never produce a score change", () => {
    const d = computeScoreDeltas([
      rec("a", 80, "2026-10-01T10:00:00Z"),
      rec("b", null, "2026-10-02T10:00:00Z"),
      rec("c", 90, "2026-10-03T10:00:00Z"),
    ]);
    expect(d.has("b")).toBe(false);
    expect(d.get("c")).toBe(10);
  });
  it("tier label is a dash when there is no score", () => {
    expect(tierLabel(null)).toBe("—");
    expect(tierLabel(95)).toBe("S");
    expect(tierLabel(10)).toBe("C");
  });
});
