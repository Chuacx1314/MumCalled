// Ticket 14a (call-realism). Written by the orchestrator; builders must not edit this file.
// Sources: docs/research/2026-10-25-golden-window-timings.md
import { describe, it, expect } from "vitest";
import { GOLDEN_STAGES, goldenStageAt, TRAINING_CLOCK_NOTE } from "./goldenStages";

describe("golden window stages (14a)", () => {
  it("has four stages in order, each with a label and a source", () => {
    expect(GOLDEN_STAGES.map((s) => s.id)).toEqual(["call_997", "call_bank", "money_moving", "report_anyway"]);
    for (const s of GOLDEN_STAGES) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.source.length).toBeGreaterThan(10);
    }
    const starts = GOLDEN_STAGES.map((s) => s.startsAtElapsedS);
    expect(starts).toEqual([0, 300, 2400, 3600]);
  });

  it("cites the verified sources", () => {
    const src = GOLDEN_STAGES.map((s) => s.source).join(" | ");
    expect(src).toMatch(/997/);
    expect(src).toMatch(/Bank Negara|BNM/);
    expect(src).toMatch(/malaysia\.gov\.my/);
  });

  it("picks the stage from the remaining countdown of a 60-minute training window", () => {
    expect(goldenStageAt(3600).id).toBe("call_997");
    expect(goldenStageAt(3301).id).toBe("call_997");
    expect(goldenStageAt(3300).id).toBe("call_bank");
    expect(goldenStageAt(1201).id).toBe("call_bank");
    expect(goldenStageAt(1200).id).toBe("money_moving");
    expect(goldenStageAt(1).id).toBe("money_moving");
    expect(goldenStageAt(0).id).toBe("report_anyway");
    expect(goldenStageAt(-5).id).toBe("report_anyway");
  });

  it("says plainly that the 60 minutes is a training clock and the official rule is 24 hours", () => {
    expect(TRAINING_CLOCK_NOTE).toMatch(/training/i);
    expect(TRAINING_CLOCK_NOTE).toMatch(/24 hours/);
  });
});
