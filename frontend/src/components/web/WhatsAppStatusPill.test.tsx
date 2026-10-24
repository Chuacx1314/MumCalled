import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";

describe("F02-P3 status pill", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("never shows 'Awaiting Guidance' in the call modal", () => {
    const { container } = render(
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
    expect(screen.queryByText(/awaiting guidance/i)).toBeNull();
    expect(container.textContent).not.toContain("Awaiting Guidance");
  });

  it("never shows 'Microphone Muted' in the status pill", () => {
    const { container } = render(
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
    expect(screen.queryByText(/microphone muted/i)).toBeNull();
    expect(container.textContent).not.toContain("Microphone Muted");
  });
});
