// Ticket 25 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { sendCallMessage, fetchPressureEvents } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return { ...actual, sendCallMessage: vi.fn(), resumeCall: vi.fn().mockResolvedValue({}), fetchPressureEvents: vi.fn() };
});
const anyFn = vi.hoisted(() => () => new Proxy({}, { get: (t: any, k) => (t[k] ??= vi.fn()) }));
vi.mock("../../utils/audioEffects", () => ({ audioManager: anyFn() }));
vi.mock("../../services/eventLogger", () => ({ globalEventLogger: anyFn() }));

const state = { call_id: "c1", scenario_id: "pdrm_saman_vbs_zip", disclosed_facts: [], actions_taken: [], money_lost: 0, frozen: false, ended: false, events: [] };

describe("Ticket 25: pressure tick and helper turn do not clobber each other", () => {
  beforeEach(() => { vi.clearAllMocks(); window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

  it("keeps both the scam item and the helper exchange, and never sends both at once", async () => {
    let pressureDone = false;
    vi.mocked(fetchPressureEvents).mockImplementationOnce(() => new Promise((r) => setTimeout(() => { pressureDone = true; r({
      events: [{ id: "s1", kind: "sms", sender: "PDRM-NOTIS", text: "FINAL NOTICE pay now" }], reply: "Aiyo another SMS!", state } as any); }, 1500)));
    vi.mocked(fetchPressureEvents).mockResolvedValue({ events: [], reply: null, state } as any);
    let sentWhilePressure = false;
    vi.mocked(sendCallMessage).mockImplementation(async () => {
      if (!pressureDone) sentWhilePressure = true;
      return { call_id: "c1", reply: "Okay boy I won't pay", events: [], state } as any;
    });

    render(<WhatsAppCallModal status="active" onAccept={vi.fn()} onDecline={vi.fn()} onEndCall={vi.fn()} onMinimize={vi.fn()}
      onExpand={vi.fn()} callDuration="00:10" scenarioId="pdrm_saman_vbs_zip" callId="c1" />);
    await waitFor(() => expect(fetchPressureEvents).toHaveBeenCalled(), { timeout: 4000 });
    fireEvent.change(screen.getByLabelText(/advice to mum/i), { target: { value: "Don't pay anything" } });
    fireEvent.click(screen.getByLabelText(/send advice/i));

    await waitFor(() => expect(screen.getByText("Okay boy I won't pay")).toBeTruthy(), { timeout: 6000 });
    expect(sentWhilePressure).toBe(false);
    expect(screen.getAllByText(/FINAL NOTICE pay now/).length).toBeGreaterThan(0);
    expect(screen.getByText("Aiyo another SMS!")).toBeTruthy();
    expect(screen.getByText("Don't pay anything")).toBeTruthy();
  }, 15000);
});
