// Tickets 27 + 30 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ChatArea } from "./ChatArea";

const base = {
  onStartCall: vi.fn(), onOpenSandbox: vi.fn(), isCallActive: false, isCallRinging: false,
  callDuration: "00:00", onExpandCallModal: vi.fn(), onSendMessage: vi.fn(),
};

describe("Tickets 27/30: one Check button per target", () => {
  beforeEach(() => { window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

  it("shows Check link / Check number and passes each target", () => {
    const onCheckForward = vi.fn();
    const link = { tool: "domain_lookup", query: "poslaju-fee.com" };
    const num = { tool: "semak_mule", query: "0123456789", category: "phone_number" };
    render(<ChatArea {...base} onCheckForward={onCheckForward} messages={[
      { id: "f1", sender: "mum", text: "Forwarded: +60123456789: pay at https://poslaju-fee.com", time: "10:00", forward: [link, num] },
      { id: "m2", sender: "mum", text: "hello", time: "10:01" },
    ] as any} />);
    fireEvent.click(screen.getByRole("button", { name: /check link/i }));
    expect(onCheckForward).toHaveBeenLastCalledWith(link);
    fireEvent.click(screen.getByRole("button", { name: /check number/i }));
    expect(onCheckForward).toHaveBeenLastCalledWith(num);
    expect(screen.queryByRole("button", { name: /check file/i })).toBeNull();
  });

  it("Semak Mule category comes from the target, not from a leading 0", () => {
    const src = readFileSync(resolve(__dirname, "MockBrowserModal.tsx"), "utf8");
    expect(src).not.toMatch(/startsWith\("0"\)/);
    expect(src).toMatch(/defaultCategory/);
  });
});
