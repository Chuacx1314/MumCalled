// Tickets 14b and 44 (call-realism). Written by the orchestrator; builders must not edit this file.
// 44: during the call the banner must not name what to do (that is the answer the debrief scores);
// it keeps the loss, the countdown and unnamed progress markers.
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EmergencyAlertBanner } from "./EmergencyAlertBanner";
import { GOLDEN_STAGES, TRAINING_CLOCK_NOTE } from "../../utils/goldenStages";

describe("EmergencyAlertBanner stages (14b, 44)", () => {
  it("never names a stage, at any point of the countdown (44)", () => {
    for (const s of [3500, 2000, 600, 0]) {
      const { container, unmount } = render(<EmergencyAlertBanner loss={1} countdownSeconds={s} />);
      const html = container.innerHTML;
      GOLDEN_STAGES.forEach((g) => {
        expect(html).not.toContain(g.label);
        expect(html).not.toContain(g.source);
      });
      expect(html).not.toMatch(/997/);
      unmount();
    }
  });

  it("draws one unnamed marker per stage, marking the current one", () => {
    render(<EmergencyAlertBanner loss={1} countdownSeconds={2000} />);
    const markers = screen.getAllByTestId("golden-stage-marker");
    expect(markers).toHaveLength(GOLDEN_STAGES.length);
    markers.forEach((m, i) => expect(m.getAttribute("aria-label")).toBe(`Stage ${i + 1} of ${GOLDEN_STAGES.length}`));
    expect(markers.map((m) => m.getAttribute("aria-current"))).toEqual([null, "step", null, null]);
  });

  it("shows the training-clock note", () => {
    render(<EmergencyAlertBanner loss={1} countdownSeconds={600} />);
    expect(screen.getByText(TRAINING_CLOCK_NOTE)).toBeTruthy();
  });

  it("keeps the existing loss and countdown elements", () => {
    render(<EmergencyAlertBanner loss={3800} countdownSeconds={3534} />);
    expect(screen.getByTestId("alert-loss").textContent).toContain("RM 3,800.00");
    expect(screen.getByTestId("alert-countdown").textContent).toContain("58:54");
  });
});
