// Ticket 11 (call-realism). Written by the orchestrator; builders must not edit this file.
import type { ComponentProps } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { DebriefModal } from "./DebriefModal";
import { savePastCall } from "../../services/pastCallsService";
import type {
  CallEventItem,
  DebriefEvaluationResponse,
  DebriefMilestoneResult,
} from "../../services/api";
import { fetchDebriefEvaluation } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    fetchDebriefEvaluation: vi.fn(async (scenarioId: string, eventLog: CallEventItem[]) => {
      return {
        scenario_id: scenarioId,
        milestones: [
          {
            id: "stop_engaging_scammer",
            goal: "Stop talking to and do not engage with the scammer",
            status: "reached",
            t_ms: 12000,
            time_formatted: "00:12",
            deadline_seconds: null,
            source: "Maybank [6]: 'do not engage with the scammer'",
            details: "Instructed Mum to stop engaging with scammer at 00:12",
          },
          {
            id: "call_nsrc_997",
            goal: "Call 997 (NSRC) so authorities can block bank accounts and transactions",
            status: "reached",
            t_ms: 35000,
            time_formatted: "00:35",
            deadline_seconds: 180,
            source: "Govt portal (malaysia.gov.my) [1]",
            details: "Dialled 997 at 00:35",
          },
          {
            id: "contact_bank_freeze",
            goal: "Contact the bank's 24/7 fraud hotline or use the Kill Switch",
            status: "late",
            t_ms: 200000,
            time_formatted: "03:20",
            deadline_seconds: 180,
            source: "Maybank [5][6][7]",
            details: "Contacted bank late at 03:20",
          },
          {
            id: "lodge_police_report",
            goal: "Lodge a police report at the nearest police station",
            status: "missed",
            t_ms: null,
            time_formatted: null,
            deadline_seconds: null,
            source: "Govt portal (malaysia.gov.my) [1]",
            details: "Did not advise lodging a police report",
          },
        ],
        timeline: [
          {
            t_ms: 0,
            time_formatted: "00:00",
            actor: "system",
            type: "call_started",
            description: "Call answered",
            payload: {},
          },
          {
            t_ms: 12000,
            time_formatted: "00:12",
            actor: "helper",
            type: "message",
            description: 'Helper: "Mum stop talking to the scammer!"',
            payload: { text: "Mum stop talking to the scammer!" },
          },
          {
            t_ms: 20000,
            time_formatted: "00:20",
            actor: "mum",
            type: "message",
            description: 'Mum: "Okay boy, I won\'t reply!"',
            payload: { text: "Okay boy, I won't reply!" },
          },
          {
            t_ms: 35000,
            time_formatted: "00:35",
            actor: "helper",
            type: "dial",
            description: "Helper dialled 997 (NSRC Hotline)",
            payload: { number: "997" },
          },
        ],
        total_milestones: 4,
        reached_count: 2,
        late_count: 1,
        missed_count: 1,
        critique: [
          {
            t_ms: 35000,
            time_formatted: "00:35",
            what_happened: "Delayed calling NSRC 997",
            what_to_do_instead: "Call 997 immediately within 24 hours",
            source: "malaysia.gov.my [1]",
            skipped_check_result: "Semak Mule would have shown: 14 reports",
          },
        ],
        harmful_advice: [
          "Advised paying unverified recovery fee",
        ],
      };
    }),
    askDebriefQuestion: vi.fn(async (scenarioId: string, question: string, eventLog: CallEventItem[]) => {
      return {
        scenario_id: scenarioId,
        question: question,
        answer: "In this call, at 00:35 you dialled 997. NSRC guidelines recommend calling within 24 hours.",
      };
    }),
  };
});

const events: CallEventItem[] = [
  { t_ms: 0, actor: "system", type: "call_ended", payload: {} },
  { t_ms: 35000, actor: "helper", type: "dial", payload: { number: "997" } },
];
const open = (extra: Partial<ComponentProps<typeof DebriefModal>> = {}) =>
  render(<DebriefModal isOpen onClose={vi.fn()} onRestart={vi.fn()} onRetry={vi.fn()} callDuration="01:30"
    scenarioId="pos_laju_fpx" conversationHistory={[{ role: "user", content: "x" }]} eventLog={events} {...extra} />);

describe("Ticket 11: three-panel live debrief", () => {
  beforeEach(() => { window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

  it("lays out timeline, golden path and corrections as three named regions", async () => {
    open();
    await waitFor(() => expect(screen.getByRole("region", { name: /call timeline/i })).toBeTruthy());
    expect(screen.getByRole("region", { name: /golden path/i })).toBeTruthy();
    expect(screen.getByRole("region", { name: /key corrections/i })).toBeTruthy();
  });

  it("score counts up to the computed value", async () => {
    // 900ms rAF count-up; generous timeout so a loaded machine does not flake.
    open();
    // 2 reached, 1 late, 1 missed of 4 => 62.5 -> 63, minus 10 for one harmful advice => 53
    await waitFor(() => expect(screen.getByTestId("debrief-score").textContent).toContain("53"), { timeout: 8000 });
  }, 12000);

  it("clicking a milestone jumps the timeline to that moment", async () => {
    open();
    const golden = await screen.findByRole("region", { name: /golden path/i });
    fireEvent.click(within(golden).getByRole("button", { name: /call 997/i }));
    const timeline = screen.getByRole("region", { name: /call timeline/i });
    await waitFor(() => {
      const current = timeline.querySelector('[aria-current="true"]');
      expect(current).not.toBeNull();
      expect(current!.textContent).toMatch(/00:35/);
    }, { timeout: 5000 });
  });

  it("retry names the moment to beat", async () => {
    open();
    await waitFor(() => expect(screen.getByRole("button", { name: /^lodge a police report/i })).toBeTruthy());
  });

  it("has no confetti or cheerleading", async () => {
    const { container } = open();
    await waitFor(() => screen.getByRole("region", { name: /golden path/i }));
    expect(container.innerHTML).not.toMatch(/confetti/i);
    expect(container.textContent).not.toMatch(/🎉|amazing|awesome|great job/i);
  });
});
