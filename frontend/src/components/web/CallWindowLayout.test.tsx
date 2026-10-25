// Tickets 38a + 38b (player report, 2026-10-25). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";

const renderActive = () =>
  render(
    <WhatsAppCallModal status="active" onAccept={vi.fn()} onDecline={vi.fn()} onEndCall={vi.fn()}
      onMinimize={vi.fn()} onExpand={vi.fn()} callDuration="00:10" scenarioId="pos_laju_fpx" />
  );

describe("38a: call controls stay reachable when cards pile up", () => {
  beforeEach(() => { window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

  it("the card area scrolls on its own and the controls bar sits outside it", () => {
    renderActive();
    const scroll = screen.getByTestId("call-left-scroll");
    expect(scroll.className).toMatch(/overflow-y-auto/);
    expect(scroll.className).toMatch(/min-h-0/);
    const controls = screen.getByTestId("call-controls");
    expect(scroll.contains(controls)).toBe(false);
    expect(controls.contains(screen.getByLabelText(/^microphone$/i))).toBe(true);
    expect(screen.getAllByTitle(/end call/i).some((b) => controls.contains(b))).toBe(true);
  });
});

describe("38b: the title-bar maximize button really maximizes", () => {
  beforeEach(() => { window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

  it("toggles the call window between normal and maximized", () => {
    renderActive();
    const win = screen.getByTestId("call-window");
    expect(win.getAttribute("data-maximized")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Maximize call window" }));
    expect(win.getAttribute("data-maximized")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Restore call window" }));
    expect(win.getAttribute("data-maximized")).toBe("false");
  });

  it("the maximize button no longer toggles the chat (chat keeps its own button)", () => {
    renderActive();
    const max = screen.getByRole("button", { name: "Maximize call window" });
    expect(max.getAttribute("title") ?? "").not.toMatch(/chat/i);
    expect(screen.getAllByTitle(/in-call chat/i).length).toBeGreaterThan(0);
  });
});
