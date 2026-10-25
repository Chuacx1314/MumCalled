// Ticket 37c (QA round 1, BUG-DEBRIEF-01). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { DebriefModal } from "./DebriefModal";

describe("Retry button names the moment to beat (37c)", () => {
  it("accessible name includes the goal, matching the visible text", async () => {
    const debrief: any = {
      scenario_id: "pos_laju_fpx",
      milestones: [{ id: "m0", goal: "Call 997 now", status: "missed", t_ms: null, time_formatted: null, deadline_seconds: null, source: "s", details: null }],
      timeline: [], critique: [], harmful_advice: [],
      total_milestones: 1, reached_count: 0, late_count: 0, missed_count: 1,
    };
    render(
      <DebriefModal isOpen={true} onClose={vi.fn()} onRestart={vi.fn()} onRetry={vi.fn()} callDuration="01:30"
        scenarioId="pos_laju_fpx" conversationHistory={[]} preloadedDebrief={debrief} />
    );
    expect(await screen.findByRole("button", { name: /Retry — beat: Call 997 now/ })).toBeTruthy();
  });
});
