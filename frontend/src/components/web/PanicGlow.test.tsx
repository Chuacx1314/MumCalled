// Ticket 08 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";

describe("Panic edge glow in the call window", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("renders a glow layer for Mum's panic and drops the percentage chip", () => {
    const { container } = render(
      <WhatsAppCallModal status="active" onAccept={vi.fn()} onDecline={vi.fn()} onEndCall={vi.fn()}
        onMinimize={vi.fn()} onExpand={vi.fn()} callDuration="00:10" scenarioId="pos_laju_fpx" />
    );
    const glow = screen.getByTestId("panic-glow");
    expect(["none", "amber", "red"]).toContain(glow.getAttribute("data-level"));
    expect(glow.getAttribute("aria-hidden")).toBe("true");
    expect(container.textContent).not.toMatch(/\d+\s*%/);
  });
});
