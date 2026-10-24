import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PastCallsModal } from "./PastCallsModal";
import * as pastCallsService from "../../services/pastCallsService";
import type { PastCallRecord } from "../../services/pastCallsService";

describe("PastCallsModal", () => {
  const mockCalls: PastCallRecord[] = [
    {
      call_id: "call-101",
      date: "2026-10-24T14:30:00.000Z",
      scenario_id: "pos_laju_fpx",
      scenario_title: "Pos Laju Parcel Tax & Fake Maybank2u FPX",
      call_duration: "01:15",
      score: 75,
      key_milestone_times: { call_nsrc_997: "00:35" },
      time_to_key_step: "00:35",
      event_log: [{ t_ms: 0, actor: "mum", type: "call_started", payload: {} }],
      debrief: {
        scenario_id: "pos_laju_fpx",
        call_id: "call-101",
        milestones: [
          { id: "call_nsrc_997", goal: "Call 997", status: "reached", t_ms: 35000, time_formatted: "00:35", source: "NSRC" },
          { id: "contact_bank_freeze", goal: "Contact bank", status: "reached", t_ms: 60000, time_formatted: "01:00", source: "ABM" },
          { id: "reject_paid_recovery", goal: "Reject recovery", status: "missed", source: "PDRM" },
          { id: "stop_engaging_scammer", goal: "Stop talking", status: "reached", t_ms: 15000, source: "BNM" },
        ],
        timeline: [],
        critique: [],
        harmful_advice: [],
        total_milestones: 4,
        reached_count: 3,
        late_count: 0,
        missed_count: 1,
      },
      missed_milestones: ["reject_paid_recovery"],
      harmful_advice: [],
    },
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders past calls with date, scenario, score, and key step time", () => {
    vi.spyOn(pastCallsService, "getPastCalls").mockReturnValue(mockCalls);

    render(
      <PastCallsModal
        isOpen={true}
        onClose={vi.fn()}
        onOpenDebrief={vi.fn()}
      />
    );

    expect(screen.getByText(/Pos Laju Parcel Tax/i)).toBeDefined();
    expect(screen.getByText("75%")).toBeDefined();
    expect(screen.getByText(/00:35/)).toBeDefined();
  });

  it("renders per-skill trends computed from summaries", () => {
    vi.spyOn(pastCallsService, "getPastCalls").mockReturnValue(mockCalls);

    render(
      <PastCallsModal
        isOpen={true}
        onClose={vi.fn()}
        onOpenDebrief={vi.fn()}
      />
    );

    expect(screen.getByText(/997 Rapid Reporting/i)).toBeDefined();
    expect(screen.getByText(/Bank Fraud Lockdown/i)).toBeDefined();
  });

  it("opens old debrief when clicking review button", () => {
    vi.spyOn(pastCallsService, "getPastCalls").mockReturnValue(mockCalls);
    const onOpenDebriefMock = vi.fn();

    render(
      <PastCallsModal
        isOpen={true}
        onClose={vi.fn()}
        onOpenDebrief={onOpenDebriefMock}
      />
    );

    const reviewButton = screen.getByRole("button", { name: /Open Debrief|Review Debrief/i });
    fireEvent.click(reviewButton);

    expect(onOpenDebriefMock).toHaveBeenCalledTimes(1);
    expect(onOpenDebriefMock).toHaveBeenCalledWith(mockCalls[0]);
  });
});
