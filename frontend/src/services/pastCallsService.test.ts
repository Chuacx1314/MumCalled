import { describe, it, expect, beforeEach } from "vitest";
import {
  savePastCall,
  getPastCalls,
  getPastSummaries,
  computeSkillTrends,
  computeCallScore,
  computeScoreDeltas,
  clearPastCalls,
  type PastCallRecord,
} from "./pastCallsService";
import type { DebriefEvaluationResponse } from "./api";

describe("pastCallsService", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const mockDebrief1: DebriefEvaluationResponse = {
    scenario_id: "pos_laju_fpx",
    call_id: "call-1",
    milestones: [
      { id: "call_nsrc_997", goal: "Call 997", status: "missed", source: "NSRC" },
      { id: "contact_bank_freeze", goal: "Contact bank", status: "reached", t_ms: 45000, time_formatted: "00:45", source: "ABM" },
      { id: "reject_paid_recovery", goal: "Reject recovery", status: "reached", t_ms: 60000, source: "PDRM" },
      { id: "stop_engaging_scammer", goal: "Stop talking", status: "reached", t_ms: 15000, source: "BNM" },
    ],
    timeline: [],
    critique: [],
    harmful_advice: [],
    total_milestones: 4,
    reached_count: 3,
    late_count: 0,
    missed_count: 1,
  };

  const mockDebrief2: DebriefEvaluationResponse = {
    scenario_id: "pos_laju_fpx",
    call_id: "call-2",
    milestones: [
      { id: "call_nsrc_997", goal: "Call 997", status: "reached", t_ms: 25000, time_formatted: "00:25", source: "NSRC" },
      { id: "contact_bank_freeze", goal: "Contact bank", status: "reached", t_ms: 40000, time_formatted: "00:40", source: "ABM" },
      { id: "reject_paid_recovery", goal: "Reject recovery", status: "reached", t_ms: 50000, source: "PDRM" },
      { id: "stop_engaging_scammer", goal: "Stop talking", status: "reached", t_ms: 10000, source: "BNM" },
    ],
    timeline: [],
    critique: [],
    harmful_advice: [],
    total_milestones: 4,
    reached_count: 4,
    late_count: 0,
    missed_count: 0,
  };

  it("saves calls in localStorage and retrieves them after reload", () => {
    const call1: PastCallRecord = {
      call_id: "call-1",
      date: "2026-10-24T10:00:00.000Z",
      scenario_id: "pos_laju_fpx",
      scenario_title: "Pos Laju Parcel Tax & Fake Maybank2u FPX",
      call_duration: "01:15",
      score: computeCallScore(mockDebrief1),
      key_milestone_times: { call_nsrc_997: "Missed", contact_bank_freeze: "00:45" },
      time_to_key_step: "00:45",
      event_log: [{ t_ms: 0, actor: "mum", type: "call_started", payload: {} }],
      debrief: mockDebrief1,
      missed_milestones: ["call_nsrc_997"],
      harmful_advice: [],
    };

    savePastCall(call1);

    const calls = getPastCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0].call_id).toBe("call-1");
    expect(calls[0].score).toBe(75);
    expect(calls[0].time_to_key_step).toBe("00:45");
  });

  it("computes per-skill trends accurately across sequential calls", () => {
    const call1: PastCallRecord = {
      call_id: "call-1",
      date: "2026-10-24T10:00:00.000Z",
      scenario_id: "pos_laju_fpx",
      scenario_title: "Pos Laju Parcel Tax",
      call_duration: "01:30",
      score: 75,
      key_milestone_times: { call_nsrc_997: "Missed" },
      time_to_key_step: "00:45",
      event_log: [],
      debrief: mockDebrief1,
      missed_milestones: ["call_nsrc_997"],
      harmful_advice: [],
    };

    const call2: PastCallRecord = {
      call_id: "call-2",
      date: "2026-10-24T11:00:00.000Z",
      scenario_id: "pos_laju_fpx",
      scenario_title: "Pos Laju Parcel Tax",
      call_duration: "01:10",
      score: 100,
      key_milestone_times: { call_nsrc_997: "00:25" },
      time_to_key_step: "00:25",
      event_log: [],
      debrief: mockDebrief2,
      missed_milestones: [],
      harmful_advice: [],
    };

    savePastCall(call1);
    savePastCall(call2);

    const trends = computeSkillTrends(getPastCalls());
    expect(trends.length).toBeGreaterThan(0);

    const nsrcTrend = trends.find((t) => t.skill_id === "rapid_nsrc_reporting");
    expect(nsrcTrend).toBeDefined();
    expect(nsrcTrend?.total_attempts).toBe(2);
    expect(nsrcTrend?.success_rate).toBe(50);
    expect(nsrcTrend?.trend_direction).toBe("improving");

    const bankTrend = trends.find((t) => t.skill_id === "bank_containment");
    expect(bankTrend).toBeDefined();
    expect(bankTrend?.success_rate).toBe(100);
  });

  it("produces past summaries suitable for backend DebriefRequest", () => {
    const call1: PastCallRecord = {
      call_id: "call-1",
      date: "2026-10-24T10:00:00.000Z",
      scenario_id: "pos_laju_fpx",
      scenario_title: "Pos Laju Parcel Tax",
      call_duration: "01:30",
      score: 75,
      key_milestone_times: { call_nsrc_997: "Missed" },
      event_log: [],
      debrief: mockDebrief1,
      missed_milestones: ["call_nsrc_997"],
      harmful_advice: [],
    };
    savePastCall(call1);

    const summaries = getPastSummaries();
    expect(summaries).toHaveLength(1);
    expect(summaries[0].call_id).toBe("call-1");
    expect(summaries[0].missed_milestones).toContain("call_nsrc_997");
  });

  it("excludes the call being debriefed when asked, so it never counts as a past call", () => {
    const base = {
      scenario_id: "pos_laju_fpx",
      date: "2026-10-24T10:00:00.000Z",
      scenario_title: "Pos Laju Parcel Tax & Fake Maybank2u FPX",
      call_duration: "01:15",
      key_milestone_times: {},
      event_log: [],
      harmful_advice: [],
    };
    savePastCall({ ...base, call_id: "call-1", score: 75, debrief: mockDebrief1, missed_milestones: ["call_nsrc_997"] });
    savePastCall({ ...base, call_id: "call-2", score: 100, debrief: mockDebrief2, missed_milestones: [] });

    expect(getPastSummaries("call-2").map((s) => s.call_id)).toEqual(["call-1"]);
    expect(getPastSummaries().map((s) => s.call_id).sort()).toEqual(["call-1", "call-2"]);
    expect(getPastSummaries("call-missing")).toHaveLength(2);
  });

  describe("computeScoreDeltas", () => {
    const rec = (call_id: string, scenario_id: string, date: string, score: number): PastCallRecord => ({
      call_id,
      scenario_id,
      date,
      scenario_title: scenario_id,
      call_duration: "01:00",
      score,
      key_milestone_times: {},
      event_log: [],
      debrief: mockDebrief1,
      missed_milestones: [],
      harmful_advice: [],
    });

    it("gives no entry for the first call of each scenario", () => {
      const deltas = computeScoreDeltas([rec("a", "pos_laju_fpx", "2026-10-24T10:00:00.000Z", 75)]);
      expect(deltas.has("a")).toBe(false);
      expect(deltas.size).toBe(0);
    });

    it("compares each call with the previous one by date, not by array order", () => {
      // Array is newest-first as getPastCalls returns it, but the input order must not matter.
      const records = [
        rec("third", "pos_laju_fpx", "2026-10-24T12:00:00.000Z", 100),
        rec("first", "pos_laju_fpx", "2026-10-24T10:00:00.000Z", 50),
        rec("second", "pos_laju_fpx", "2026-10-24T11:00:00.000Z", 75),
      ];
      const deltas = computeScoreDeltas(records);
      expect(deltas.has("first")).toBe(false);
      expect(deltas.get("second")).toBe(25);
      expect(deltas.get("third")).toBe(25);
    });

    it("only compares calls of the SAME scenario", () => {
      const records = [
        rec("p1", "pos_laju_fpx", "2026-10-24T10:00:00.000Z", 50),
        rec("z1", "pdrm_zip_vbs", "2026-10-24T11:00:00.000Z", 90),
        rec("p2", "pos_laju_fpx", "2026-10-24T12:00:00.000Z", 60),
      ];
      const deltas = computeScoreDeltas(records);
      expect(deltas.has("z1")).toBe(false);
      expect(deltas.get("p2")).toBe(10);
    });

    it("reports negative and zero changes", () => {
      const records = [
        rec("a", "pos_laju_fpx", "2026-10-24T10:00:00.000Z", 80),
        rec("b", "pos_laju_fpx", "2026-10-24T11:00:00.000Z", 60),
        rec("c", "pos_laju_fpx", "2026-10-24T12:00:00.000Z", 60),
      ];
      const deltas = computeScoreDeltas(records);
      expect(deltas.get("b")).toBe(-20);
      expect(deltas.get("c")).toBe(0);
    });

    it("rounds to whole points, and never returns -0", () => {
      const records = [
        rec("a", "pos_laju_fpx", "2026-10-24T10:00:00.000Z", 50),
        rec("b", "pos_laju_fpx", "2026-10-24T11:00:00.000Z", 52.5),
        rec("c", "pos_laju_fpx", "2026-10-24T12:00:00.000Z", 52),
        rec("d", "pos_laju_fpx", "2026-10-24T13:00:00.000Z", 51.5),
      ];
      const deltas = computeScoreDeltas(records);
      expect(deltas.get("b")).toBe(3); // 2.5 rounds up
      expect(deltas.get("c")).toBe(0); // -0.5 rounds to 0, not -0
      expect(deltas.get("d")).toBe(0); // -0.5 rounds to 0, not -0
      expect(Object.is(deltas.get("c"), -0)).toBe(false);
    });
  });
});
