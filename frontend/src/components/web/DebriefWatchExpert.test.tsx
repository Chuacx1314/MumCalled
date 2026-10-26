// expert-takeover/01: "Watch the expert" hands control to the app-level takeover instead of opening an overlay.
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DebriefModal } from "./DebriefModal";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    fetchDebriefEvaluation: vi.fn(async (scenarioId: string) => ({ scenario_id: scenarioId, milestones: [] })),
  };
});

const events = [
  { t_ms: 0, actor: "system", type: "call_ended", payload: {} },
  { t_ms: 35000, actor: "helper", type: "dial", payload: { number: "997" } },
] as any[];

describe("Debrief 'Watch the expert' button (expert-takeover/01)", () => {
  it("calls onWatchExpert with the helper timeline and opens no overlay", async () => {
    const onWatchExpert = vi.fn();
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[{ role: "user", content: "test" }]}
        eventLog={events}
        onWatchExpert={onWatchExpert}
      />
    );
    fireEvent.click(await screen.findByRole("button", { name: /watch the expert/i }));
    expect(onWatchExpert).toHaveBeenCalledTimes(1);
    expect(onWatchExpert.mock.calls[0][0]).toHaveLength(2);
    expect(screen.queryByText(/golden path walkthrough/i)).toBeNull();
  });
});
