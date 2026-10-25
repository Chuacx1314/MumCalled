import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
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

  it("numbers calls Call 1 (oldest) to Call N (newest) while keeping newest-first order", () => {
    // getPastCalls returns newest first, so the first record is Call 3.
    const records: PastCallRecord[] = ["c3", "c2", "c1"].map((id) => ({ ...mockCalls[0], call_id: id }));
    vi.spyOn(pastCallsService, "getPastCalls").mockReturnValue(records);
    const onOpenDebriefMock = vi.fn();

    render(<PastCallsModal isOpen={true} onClose={vi.fn()} onOpenDebrief={onOpenDebriefMock} />);

    const labels = screen.getAllByText(/^Call \d$/).map((el) => el.textContent);
    expect(labels).toEqual(["Call 3", "Call 2", "Call 1"]);

    const debriefButtons = screen.getAllByRole("button", { name: /Open Debrief/i });
    fireEvent.click(debriefButtons[0]);
    expect(onOpenDebriefMock).toHaveBeenCalledWith(records[0]);
  });

  describe("skill card trend pill and attempt dots", () => {
    // getPastCalls returns newest first. status997 undefined = call had no 997 milestone.
    const makeCall = (id: string, status997?: "reached" | "missed"): PastCallRecord => ({
      ...mockCalls[0],
      call_id: id,
      debrief: {
        ...mockCalls[0].debrief,
        milestones: status997
          ? [{ id: "call_nsrc_997", goal: "Call 997", status: status997, t_ms: 35000, time_formatted: "00:35", source: "NSRC" }]
          : [],
      },
    });

    const skillCard = (name: string) => screen.getByText(name).closest("li") as HTMLElement;

    const renderWith = (records: PastCallRecord[]) => {
      vi.spyOn(pastCallsService, "getPastCalls").mockReturnValue(records);
      render(<PastCallsModal isOpen={true} onClose={vi.fn()} onOpenDebrief={vi.fn()} />);
    };

    it("shows Last: passed when the most recent attempt reached the milestone", () => {
      renderWith([makeCall("new", "reached"), makeCall("old", "missed")]);

      expect(within(skillCard("997 Rapid Reporting")).getByText("Last: passed")).toBeDefined();
      expect(screen.queryByText("Improving")).toBeNull();
      expect(screen.queryByText("Declining")).toBeNull();
      expect(screen.queryByText("Stable")).toBeNull();
    });

    it("shows Last: missed when the most recent attempt missed, with 5 dots (3 grey, then reached, missed)", () => {
      renderWith([makeCall("new", "missed"), makeCall("old", "reached")]);

      const card = skillCard("997 Rapid Reporting");
      expect(within(card).getByText("Last: missed")).toBeDefined();

      const dots = within(card).getAllByTestId("attempt-dot");
      expect(dots.map((d) => d.getAttribute("data-state"))).toEqual([
        "none",
        "none",
        "none",
        "reached",
        "missed",
      ]);
    });

    it("caps dots at the 5 most recent attempts", () => {
      renderWith([
        makeCall("c6", "reached"),
        makeCall("c5", "missed"),
        makeCall("c4", "reached"),
        makeCall("c3", "reached"),
        makeCall("c2", "missed"),
        makeCall("c1", "missed"),
      ]);

      const card = skillCard("997 Rapid Reporting");
      const dots = within(card).getAllByTestId("attempt-dot");
      expect(dots).toHaveLength(5);
      expect(dots.map((d) => d.getAttribute("data-state"))).toEqual([
        "missed",
        "reached",
        "reached",
        "missed",
        "reached",
      ]);
      expect(within(card).getByText("Last: passed")).toBeDefined();
    });

    it("shows Last: none and five grey dots when a skill has no attempts", () => {
      renderWith([makeCall("only", undefined)]);

      const card = skillCard("997 Rapid Reporting");
      expect(within(card).getByText("Last: none")).toBeDefined();
      const dots = within(card).getAllByTestId("attempt-dot");
      expect(dots).toHaveLength(5);
      expect(dots.every((d) => d.getAttribute("data-state") === "none")).toBe(true);
    });
  });

  describe("call list duration and score trend", () => {
    const makeCall = (id: string, score: number, date: string, duration: string, scenario_id = "pos_laju_fpx"): PastCallRecord => ({
      ...mockCalls[0],
      call_id: id,
      score,
      date,
      scenario_id,
      call_duration: duration,
    });

    const renderWith = (records: PastCallRecord[]) => {
      vi.spyOn(pastCallsService, "getPastCalls").mockReturnValue(records);
      render(<PastCallsModal isOpen={true} onClose={vi.fn()} onOpenDebrief={vi.fn()} />);
    };

    it("shows the Duration row when a real hang-up duration was saved", () => {
      renderWith([makeCall("a", 75, "2026-10-24T10:00:00.000Z", "01:15")]);
      expect(screen.getByText("Duration: 01:15")).toBeDefined();
    });

    it("hides the Duration row for 00:00 or empty, without showing a fake 00:00", () => {
      renderWith([
        makeCall("a", 75, "2026-10-24T10:00:00.000Z", "00:00"),
        makeCall("b", 60, "2026-10-24T11:00:00.000Z", ""),
      ]);
      expect(screen.queryByText(/Duration:/)).toBeNull();
      expect(screen.queryByText(/00:00/)).toBeNull();
      // The rest of the row is still there.
      expect(screen.getAllByText(/Key step:/i)).toHaveLength(2);
    });

    it("shows a plus trend on the later call and nothing on the first call", () => {
      renderWith([
        makeCall("new", 100, "2026-10-24T12:00:00.000Z", "01:00"),
        makeCall("old", 75, "2026-10-24T10:00:00.000Z", "01:00"),
      ]);
      const trends = screen.getAllByTestId("score-trend");
      expect(trends).toHaveLength(1);
      expect(trends[0].textContent).toBe("+25% vs previous");
      expect(trends[0].className).not.toMatch(/emerald|rose|red|green/);
    });

    it("shows a minus sign for a drop and nothing for no change", () => {
      renderWith([
        makeCall("c", 50, "2026-10-24T13:00:00.000Z", "01:00"),
        makeCall("b", 50, "2026-10-24T12:00:00.000Z", "01:00"),
        makeCall("a", 75, "2026-10-24T10:00:00.000Z", "01:00"),
      ]);
      const texts = screen.getAllByTestId("score-trend").map((el) => el.textContent);
      expect(texts).toEqual(["−25% vs previous"]);
      expect(screen.queryByText(/same as previous/)).toBeNull();
    });

    it("compares only with the previous call of the same scenario", () => {
      renderWith([
        makeCall("traffic", 90, "2026-10-24T12:00:00.000Z", "01:00", "pdrm_zip_vbs"),
        makeCall("laju", 60, "2026-10-24T11:00:00.000Z", "01:00"),
      ]);
      expect(screen.queryByTestId("score-trend")).toBeNull();
    });
  });
});
