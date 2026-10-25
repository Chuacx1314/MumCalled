// Ticket 07 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EmergencyAlertBanner } from "./EmergencyAlertBanner";

describe("EmergencyAlertBanner", () => {
  it("shows the loss amount as its own large element", () => {
    render(<EmergencyAlertBanner loss="RM 3,800.00" countdownSeconds={3534} />);
    expect(screen.getByTestId("alert-loss").textContent).toContain("RM 3,800.00");
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("formats the golden-window countdown as mm:ss", () => {
    render(<EmergencyAlertBanner loss="RM 1" countdownSeconds={3534} />);
    expect(screen.getByTestId("alert-countdown").textContent).toContain("58:54");
  });

  it("raises urgency as time runs out", () => {
    const { rerender } = render(<EmergencyAlertBanner loss="RM 1" countdownSeconds={3000} />);
    expect(screen.getByTestId("alert-countdown").getAttribute("data-urgency")).toBe("normal");
    rerender(<EmergencyAlertBanner loss="RM 1" countdownSeconds={1500} />);
    expect(screen.getByTestId("alert-countdown").getAttribute("data-urgency")).toBe("high");
    rerender(<EmergencyAlertBanner loss="RM 1" countdownSeconds={500} />);
    expect(screen.getByTestId("alert-countdown").getAttribute("data-urgency")).toBe("critical");
  });

  it("animates in once and never loops", () => {
    const { container } = render(<EmergencyAlertBanner loss="RM 1" countdownSeconds={100} />);
    const html = container.innerHTML;
    expect(html).toMatch(/alert-enter/);
    expect(html).not.toMatch(/animate-pulse|animate-ping|infinite/);
  });
});
