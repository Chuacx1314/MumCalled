// Ticket 13a (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { SpotlightOverlay } from "./SpotlightOverlay";

const target = (spot: string, rect: { left: number; top: number; width: number; height: number }) => {
  const el = document.createElement("div");
  el.setAttribute("data-spot", spot);
  el.getBoundingClientRect = () => ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, x: rect.left, y: rect.top, toJSON: () => ({}) }) as DOMRect;
  document.body.appendChild(el);
  return el;
};

const setReducedMotion = (on: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: on && q.includes("reduce"), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(), onchange: null, dispatchEvent: vi.fn(),
  }));
};

describe("Ticket 13a: spotlight overlay", () => {
  afterEach(() => { document.body.innerHTML = ""; });

  it("cuts a hole 8px around the target and shows the caption", () => {
    setReducedMotion(false);
    target("whois-age", { left: 100, top: 200, width: 50, height: 20 });
    render(<SpotlightOverlay spot="whois-age" caption="Domain is 3 days old" />);
    const hole = screen.getByTestId("spotlight-hole");
    expect(hole.style.left).toBe("92px");
    expect(hole.style.top).toBe("192px");
    expect(hole.style.width).toBe("66px");
    expect(hole.style.height).toBe("36px");
    expect(screen.getByText("Domain is 3 days old")).toBeTruthy();
  });

  it("glides when moving, but not under reduced motion", () => {
    setReducedMotion(false);
    target("whois-age", { left: 0, top: 0, width: 10, height: 10 });
    const { unmount } = render(<SpotlightOverlay spot="whois-age" caption="x" />);
    expect(screen.getByTestId("spotlight-hole").style.transition).toMatch(/\d/);
    unmount();
    setReducedMotion(true);
    render(<SpotlightOverlay spot="whois-age" caption="x" />);
    expect(screen.getByTestId("spotlight-hole").style.transition).toBe("none");
  });

  it("missing target: caption only, no hole", () => {
    setReducedMotion(false);
    render(<SpotlightOverlay spot="scan-detections" caption="Look at the detections" />);
    expect(screen.queryByTestId("spotlight-hole")).toBeNull();
    expect(screen.getByText("Look at the detections")).toBeTruthy();
  });

  it("spot null renders nothing", () => {
    setReducedMotion(false);
    const { container } = render(<SpotlightOverlay spot={null} caption="x" />);
    expect(container.innerHTML).toBe("");
  });

  it("is labelled for screen readers", () => {
    setReducedMotion(false);
    target("semak-reports", { left: 0, top: 0, width: 10, height: 10 });
    render(<SpotlightOverlay spot="semak-reports" caption="12 police reports" />);
    expect(screen.getByRole("status").textContent).toContain("12 police reports");
  });
});
