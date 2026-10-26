import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DebriefModal } from "./DebriefModal";

vi.mock("./ExpertDemoView", () => ({
  ExpertDemoView: (props: any) => (
    <div data-testid="expert-demo-view" data-scenario={props.scenarioId} data-events={props.helperTimeline?.length} data-takeover={String(props.takeover)}>
      <button onClick={props.onClose}>Close expert</button>
    </div>
  ),
}));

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

describe("Debrief 'Watch the expert' button (13d)", () => {
  it("opens ExpertDemoView with scenario and helper timeline, and closes it", async () => {
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[{ role: "user", content: "test" }]}
        eventLog={events}
      />
    );
    expect(screen.queryByTestId("expert-demo-view")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: /watch the expert/i }));
    const view = screen.getByTestId("expert-demo-view");
    expect(view.getAttribute("data-scenario")).toBe("pos_laju_fpx");
    expect(view.getAttribute("data-events")).toBe("2");
    // 39f6: the debrief opens the full takeover replay.
    expect(view.getAttribute("data-takeover")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /close expert/i }));
    expect(screen.queryByTestId("expert-demo-view")).toBeNull();
  });
});
