// Ticket 14b (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EmergencyAlertBanner } from "./EmergencyAlertBanner";
import { GOLDEN_STAGES, TRAINING_CLOCK_NOTE } from "../../utils/goldenStages";

describe("EmergencyAlertBanner stages (14b)", () => {
  it("shows the current stage label", () => {
    const { rerender } = render(<EmergencyAlertBanner loss={1} countdownSeconds={3500} />);
    expect(screen.getByTestId("alert-stage").textContent).toContain(GOLDEN_STAGES[0].label);
    rerender(<EmergencyAlertBanner loss={1} countdownSeconds={2000} />);
    expect(screen.getByTestId("alert-stage").textContent).toContain(GOLDEN_STAGES[1].label);
    rerender(<EmergencyAlertBanner loss={1} countdownSeconds={600} />);
    expect(screen.getByTestId("alert-stage").textContent).toContain(GOLDEN_STAGES[2].label);
    rerender(<EmergencyAlertBanner loss={1} countdownSeconds={0} />);
    expect(screen.getByTestId("alert-stage").textContent).toContain(GOLDEN_STAGES[3].label);
  });

  it("draws one labelled marker per stage, marking the current one", () => {
    render(<EmergencyAlertBanner loss={1} countdownSeconds={2000} />);
    const markers = screen.getAllByTestId("golden-stage-marker");
    expect(markers).toHaveLength(GOLDEN_STAGES.length);
    markers.forEach((m, i) => expect(m.getAttribute("aria-label")).toContain(GOLDEN_STAGES[i].label));
    expect(markers.map((m) => m.getAttribute("aria-current"))).toEqual([null, "step", null, null]);
  });

  it("shows the training-clock note and the stage source", () => {
    render(<EmergencyAlertBanner loss={1} countdownSeconds={600} />);
    expect(screen.getByText(TRAINING_CLOCK_NOTE)).toBeTruthy();
    expect(screen.getByTestId("alert-stage").getAttribute("title")).toBe(GOLDEN_STAGES[2].source);
  });

  it("keeps the existing loss and countdown elements", () => {
    render(<EmergencyAlertBanner loss={3800} countdownSeconds={3534} />);
    expect(screen.getByTestId("alert-loss").textContent).toContain("RM 3,800.00");
    expect(screen.getByTestId("alert-countdown").textContent).toContain("58:54");
  });
});
