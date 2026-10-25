// Ticket 21 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { sendCallMessage } from "../../services/api";
import { audioManager } from "../../utils/audioEffects";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return { ...actual, sendCallMessage: vi.fn(), resumeCall: vi.fn().mockResolvedValue({}), fetchPressureEvents: vi.fn().mockResolvedValue({ events: [], reply: null }) };
});
const anyFn = vi.hoisted(() => () => new Proxy({}, { get: (t: any, k) => (t[k] ??= vi.fn()) }));
vi.mock("../../utils/audioEffects", () => ({ audioManager: anyFn() }));
vi.mock("../../services/eventLogger", () => ({ globalEventLogger: anyFn() }));

const OPENER = "OPENER_LINE Hello ah boy, help mummy";
const base = { onAccept: vi.fn(), onDecline: vi.fn(), onEndCall: vi.fn(), onMinimize: vi.fn(), onExpand: vi.fn(),
  callDuration: "00:10", callId: "c1", scenarioId: "pdrm_saman_vbs_zip", initialOpener: OPENER, initialOpenerEn: OPENER };

describe("Ticket 21: callback does not replay the opener", () => {
  beforeEach(() => { vi.clearAllMocks(); window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

  it("speaks and shows the opener once across a hang-up and callback", async () => {
    vi.mocked(sendCallMessage).mockResolvedValueOnce({ call_id: "c1", reply: "Okay boy", events: [],
      state: { call_id: "c1", scenario_id: "pdrm_saman_vbs_zip", disclosed_facts: [], actions_taken: [], money_lost: 0, frozen: false, ended: false, events: [] } } as any);
    const { rerender } = render(<WhatsAppCallModal {...base} status="active" />);
    fireEvent.change(screen.getByLabelText(/advice to mum/i), { target: { value: "don't open it" } });
    fireEvent.click(screen.getByLabelText(/send advice/i));
    await waitFor(() => expect(screen.getByText("Okay boy")).toBeTruthy());

    rerender(<WhatsAppCallModal {...base} status="hidden" />);
    vi.mocked(audioManager.speak).mockClear();
    rerender(<WhatsAppCallModal {...base} status="active" isOutgoingCall />);
    await new Promise((r) => setTimeout(r, 2500));

    const spokeOpener = vi.mocked(audioManager.speak).mock.calls.some((c) => String(c[0]).includes("OPENER_LINE"));
    expect(spokeOpener).toBe(false);
    expect(screen.getAllByText(/OPENER_LINE/).length).toBe(1);
  }, 10000);
});
