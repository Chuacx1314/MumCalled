// Ticket 27 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ChatArea } from "./ChatArea";

const base = {
  onStartCall: vi.fn(), onOpenSandbox: vi.fn(), isCallActive: false, isCallRinging: false,
  callDuration: "00:00", onExpandCallModal: vi.fn(), onSendMessage: vi.fn(),
};

describe("Ticket 27: forwarded cards have a Check it action", () => {
  beforeEach(() => { window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

  it("shows Check it on a forwarded message and passes its target", () => {
    const onCheckForward = vi.fn();
    render(<ChatArea {...base} onCheckForward={onCheckForward} messages={[
      { id: "f1", sender: "mum", text: "Forwarded: Pos Laju: pay at https://poslaju-fee.com", time: "10:00",
        forward: { tool: "domain_lookup", query: "poslaju-fee.com" } },
      { id: "m2", sender: "mum", text: "hello", time: "10:01" },
    ]} />);
    const btns = screen.getAllByRole("button", { name: /check it/i });
    expect(btns).toHaveLength(1);
    fireEvent.click(btns[0]);
    expect(onCheckForward).toHaveBeenCalledWith({ tool: "domain_lookup", query: "poslaju-fee.com" });
  });
});
