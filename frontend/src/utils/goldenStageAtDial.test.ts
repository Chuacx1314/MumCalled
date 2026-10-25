// Ticket 14c (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { goldenStageAtDial } from "./goldenStages";

const ev = (t_ms: number, type: string, payload: any = {}) => ({ t_ms, actor: "helper", type, payload }) as any;

describe("stage reached when 997 was dialled (14c)", () => {
  it("measures from the first money loss in a normal call", () => {
    const events = [ev(0, "call_started"), ev(60000, "action_taken", { action: "transfer" }), ev(60000 + 120000, "dial", { number: "997" })];
    expect(goldenStageAtDial(events, "in_call")?.id).toBe("call_997");
    const late = [ev(0, "call_started"), ev(10000, "action_taken"), ev(10000 + 1000 * 1000, "dial", { number: "997" })];
    expect(goldenStageAtDial(late, "in_call")?.id).toBe("call_bank");
  });

  it("measures from call start when the call began after the loss (post_incident)", () => {
    const events = [ev(0, "call_started"), ev(45 * 60 * 1000, "dial", { number: "997" })];
    expect(goldenStageAtDial(events, "post_incident")?.id).toBe("money_moving");
  });

  it("ignores other numbers and returns null when 997 was never dialled", () => {
    const events = [ev(0, "action_taken"), ev(5000, "dial", { number: "999" })];
    expect(goldenStageAtDial(events, "in_call")).toBeNull();
  });

  it("returns null when there was no loss in a normal call", () => {
    expect(goldenStageAtDial([ev(5000, "dial", { number: "997" })], "in_call")).toBeNull();
  });
});
