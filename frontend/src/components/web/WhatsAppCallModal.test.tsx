import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";

describe("Incoming call screen (F01-P3)", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("does not render the dead 'More options' button", () => {
    render(
      <WhatsAppCallModal
        status="ringing"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        scenarioId="pos_laju_fpx"
      />
    );
    expect(screen.queryByTitle("More options")).toBeNull();
  });

  it("keeps Accept and Decline wired to their handlers", () => {
    const onAccept = vi.fn();
    const onDecline = vi.fn();
    render(
      <WhatsAppCallModal
        status="ringing"
        onAccept={onAccept}
        onDecline={onDecline}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        scenarioId="pos_laju_fpx"
      />
    );
    fireEvent.click(screen.getByTitle("Accept call"));
    // The header X now shares the "Decline call" title, so both decline controls are checked.
    const declineButtons = screen.getAllByTitle("Decline call");
    expect(declineButtons).toHaveLength(2);
    declineButtons.forEach((button) => fireEvent.click(button));
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onDecline).toHaveBeenCalledTimes(2);
  });
});

describe("Call drawer guards (polish r1 call-e)", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  const renderActiveCall = () =>
    render(
      <WhatsAppCallModal
        status="active"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        callDuration="00:10"
        scenarioId="pos_laju_fpx"
      />
    );

  it("does not render a tactical chip row in the open call drawer", () => {
    renderActiveCall();
    // Guard against a vacuous pass: the drawer must be open before we check it is free of chips.
    expect(screen.getByText("In-Call Transcript")).toBeTruthy();
    expect(screen.queryByText(/tactical/i)).toBeNull();
    expect(screen.queryByRole("group", { name: /tactical/i })).toBeNull();
  });

  it("shows an inline notice instead of a blocking alert when speech recognition is unavailable", () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    renderActiveCall();
    fireEvent.click(screen.getByLabelText("Hands-free mic"));
    expect(alertSpy).not.toHaveBeenCalled();
    expect(screen.getByText("Voice input is not available in this browser.")).toBeTruthy();
    alertSpy.mockRestore();
  });
});
