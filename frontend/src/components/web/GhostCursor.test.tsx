// Ticket 39a (expert takeover). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { GhostCursor } from "./GhostCursor";

describe("GhostCursor (39a)", () => {
  it("is drawn at the given point, hidden from screen readers, and moves smoothly", () => {
    render(<GhostCursor x={120} y={45} />);
    const c = screen.getByTestId("ghost-cursor");
    expect(c.getAttribute("aria-hidden")).toBe("true");
    expect(c.style.transform).toContain("translate(120px, 45px)");
    expect(c.style.transition).toMatch(/transform/);
    expect(screen.queryByTestId("ghost-click")).toBeNull();
  });
  it("shows a click ripple while clicking", () => {
    render(<GhostCursor x={0} y={0} clicking />);
    expect(screen.getByTestId("ghost-click")).toBeTruthy();
  });
});
