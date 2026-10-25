// Ticket 05 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { sendCallMessage } from "../../services/api";
import { globalEventLogger } from "../../services/eventLogger";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return { ...actual, sendCallMessage: vi.fn(), resumeCall: vi.fn().mockResolvedValue({}), fetchPressureEvents: vi.fn().mockResolvedValue({ events: [], reply: null }) };
});
const anyFn = vi.hoisted(() => () => new Proxy({}, { get: (t: any, k) => (t[k] ??= vi.fn()) }));
vi.mock("../../utils/audioEffects", () => ({ audioManager: anyFn() }));
vi.mock("../../services/eventLogger", () => ({ globalEventLogger: anyFn() }));

describe("Ticket 05: Mum hangs up by herself", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("ends the call without the helper pressing hang-up when Mum ends it", async () => {
    vi.mocked(sendCallMessage).mockResolvedValueOnce({
      call_id: "c1",
      reply: "Enough! I don't want to talk to you. Bye!",
      events: [{ type: "call_ended", t_ms: 1000, payload: { reason: "rude" } }],
      state: { call_id: "c1", scenario_id: "pdrm_saman_vbs_zip", disclosed_facts: [], actions_taken: [], money_lost: 0, frozen: false, ended: true, events: [] },
    } as any);
    const onEndCall = vi.fn();
    render(
      <WhatsAppCallModal status="active" onAccept={vi.fn()} onDecline={vi.fn()} onEndCall={onEndCall}
        onMinimize={vi.fn()} onExpand={vi.fn()} callDuration="00:10" scenarioId="pdrm_saman_vbs_zip" callId="c1" />
    );
    fireEvent.change(screen.getByLabelText(/advice to mum/i), { target: { value: "you are so stupid" } });
    fireEvent.click(screen.getByLabelText(/send advice/i));

    await waitFor(() => expect(onEndCall).toHaveBeenCalled(), { timeout: 6000 });
    expect(vi.mocked(globalEventLogger.endSession)).toHaveBeenCalledWith(expect.anything(), "victim");
  }, 10000);
});
