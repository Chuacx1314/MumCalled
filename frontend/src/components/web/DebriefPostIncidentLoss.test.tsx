import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { DebriefModal, formatDebriefMoneyLost } from "./DebriefModal";
import type { CallEventItem, DebriefEvaluationResponse } from "../../services/api";

const makeDebrief = (
  scenarioId = "pos_laju_fpx",
  timeline: DebriefEvaluationResponse["timeline"] = []
): DebriefEvaluationResponse => ({
  scenario_id: scenarioId,
  milestones: [
    {
      id: "stop_engaging_scammer",
      goal: "Stop talking to and do not engage with the scammer",
      status: "reached",
      t_ms: 10000,
      time_formatted: "00:10",
      deadline_seconds: null,
      source: "Maybank [6]",
      details: "Instructed Mum to disengage",
    },
  ],
  timeline,
  critique: [],
  harmful_advice: [],
  total_milestones: 1,
  reached_count: 1,
  late_count: 0,
  missed_count: 0,
});

describe("DebriefModal post-incident vs pre-incident loss display (Medium #9)", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("shows 'No additional loss' with pre-call loss context on post-incident scenarios when no extra money was lost", async () => {
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:15"
        scenarioId="pos_laju_fpx"
        phase="post_incident"
        initialLoss="RM 4,850.00"
        conversationHistory={[]}
        eventLog={[]}
        preloadedDebrief={makeDebrief("pos_laju_fpx")}
      />
    );

    const lossEl = await screen.findByTestId("hero-money-lost");
    expect(lossEl.textContent).toBe("No additional loss (RM 4,850.00 lost before call)");
    expect(lossEl.textContent).not.toMatch(/no money lost/i);
  });

  it("shows 'No additional loss' on post-incident scenarios when initialLoss is omitted or pending", async () => {
    const { unmount } = render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:15"
        scenarioId="pos_laju_fpx"
        phase="post_incident"
        conversationHistory={[]}
        eventLog={[]}
        preloadedDebrief={makeDebrief("pos_laju_fpx")}
      />
    );

    const lossEl = await screen.findByTestId("hero-money-lost");
    expect(lossEl.textContent).toBe("No additional loss");
    unmount();

    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:15"
        scenarioId="macau_pdrm_call"
        phase="post_incident"
        initialLoss="RM 25,000.00 (Pending)"
        conversationHistory={[]}
        eventLog={[]}
        preloadedDebrief={makeDebrief("macau_pdrm_call")}
      />
    );

    const pendingLossEl = await screen.findByTestId("hero-money-lost");
    expect(pendingLossEl.textContent).toBe("No additional loss");
  });

  it("clearly distinguishes pre-call loss when additional loss occurred during a post-incident call", async () => {
    const eventsWithCumulativeLoss: CallEventItem[] = [
      {
        t_ms: 45000,
        actor: "mum",
        type: "action_taken",
        payload: { action_id: "pay_recovery_lawyer", money_effect: 2000, money_lost: 6850 },
      },
    ];

    const { unmount } = render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:15"
        scenarioId="pos_laju_fpx"
        phase="post_incident"
        initialLoss="RM 4,850.00"
        conversationHistory={[]}
        eventLog={eventsWithCumulativeLoss}
        preloadedDebrief={makeDebrief("pos_laju_fpx")}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId("hero-money-lost").textContent).toBe(
        "RM 6,850.00 lost (RM 4,850.00 before call)"
      );
    });
    unmount();

    expect(formatDebriefMoneyLost(2000, "post_incident", "RM 4,850.00")).toBe(
      "RM 2,000.00 additional loss (RM 4,850.00 before call)"
    );
  });

  it("keeps 'No money lost' and exact loss amount for pre-incident scenarios", async () => {
    const { unmount } = render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:15"
        scenarioId="pdrm_saman_vbs_zip"
        phase="pre_incident"
        initialLoss="RM 0.00 (Pre-Incident - Pending Extraction)"
        conversationHistory={[]}
        eventLog={[]}
        preloadedDebrief={makeDebrief("pdrm_saman_vbs_zip")}
      />
    );

    const noLossEl = await screen.findByTestId("hero-money-lost");
    expect(noLossEl.textContent).toBe("No money lost");
    unmount();

    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:15"
        scenarioId="pdrm_saman_vbs_zip"
        phase="pre_incident"
        initialLoss="RM 0.00 (Pre-Incident - Pending Extraction)"
        conversationHistory={[]}
        eventLog={[
          { t_ms: 30000, actor: "mum", type: "action_taken", payload: { action_id: "extract_zip", cost: 1500 } },
        ]}
        preloadedDebrief={makeDebrief("pdrm_saman_vbs_zip")}
      />
    );

    const lostEl = await screen.findByTestId("hero-money-lost");
    expect(lostEl.textContent).toBe("RM 1,500.00 lost");
  });
});
