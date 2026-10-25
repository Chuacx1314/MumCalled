// Ticket 39b (expert takeover). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { cameraTransform } from "./cameraTransform";

describe("cameraTransform (39b)", () => {
  const box = { width: 1000, height: 600 };
  it("no target -> identity", () => {
    expect(cameraTransform(box, null)).toEqual({ scale: 1, x: 0, y: 0 });
  });
  it("zooms so the target fills ~60% of the view, capped at maxScale, and centres it", () => {
    const t = { x: 700, y: 400, width: 200, height: 60 };
    const r = cameraTransform(box, t, 2.2);
    expect(r.scale).toBeCloseTo(2.2);
    expect(r.x).toBeCloseTo(500 - 800 * 2.2);
    expect(r.y).toBeCloseTo(300 - 430 * 2.2);
  });
  it("never zooms out below 1 for a big target", () => {
    const r = cameraTransform(box, { x: 0, y: 0, width: 990, height: 590 });
    expect(r.scale).toBe(1);
  });
});
