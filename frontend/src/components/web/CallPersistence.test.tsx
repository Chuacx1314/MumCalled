// Ticket 02 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { sendCallMessage, resumeCall } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    sendCallMessage: vi.fn(),
    resumeCall: vi.fn().mockResolvedValue({}),
  };
});

const anyFn = vi.hoisted(() => () => new Proxy({}, { get: (t: any, k) => (t[k] ??= vi.fn()) }));
vi.mock("../../utils/audioEffects", () => ({ audioManager: anyFn() }));
vi.mock("../../services/eventLogger", () => ({ globalEventLogger: anyFn() }));

const base = {
  onAccept: vi.fn(),
  onDecline: vi.fn(),
  onEndCall: vi.fn(),
  onMinimize: vi.fn(),
  onExpand: vi.fn(),
  callDuration: "00:10",
  callId: "c1",
};

async function talk(text: string, reply: string) {
  vi.mocked(sendCallMessage).mockResolvedValueOnce({
    call_id: "c1",
    reply,
    events: [],
    state: { call_id: "c1", scenario_id: "pdrm_saman_vbs_zip", disclosed_facts: [], actions_taken: [], money_lost: 0, frozen: false, ended: false, events: [] },
  } as any);
  const box = screen.getByLabelText(/advice to mum/i);
  fireEvent.change(box, { target: { value: text } });
  fireEvent.click(screen.getByLabelText(/send advice/i));
  await waitFor(() => expect(screen.getByText(reply)).toBeTruthy(), { timeout: 4000 });
}

describe("Ticket 02: call history survives hang-up", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("calling Mum back keeps the earlier transcript and marks the gap", async () => {
    const { rerender } = render(<WhatsAppCallModal {...base} status="active" scenarioId="pdrm_saman_vbs_zip" />);
    await talk("Do not open the zip", "Okay boy, I won't");

    rerender(<WhatsAppCallModal {...base} status="hidden" scenarioId="pdrm_saman_vbs_zip" />);
    rerender(<WhatsAppCallModal {...base} status="active" isOutgoingCall scenarioId="pdrm_saman_vbs_zip" />);

    expect(screen.getByText("Do not open the zip")).toBeTruthy();
    expect(screen.getByText("Okay boy, I won't")).toBeTruthy();
    expect(screen.getAllByText(/call ended/i).length).toBeGreaterThan(0);
    await waitFor(() => expect(resumeCall).toHaveBeenCalledWith("c1"));
  });

  it("a different scenario still starts a clean transcript", async () => {
    const { rerender } = render(<WhatsAppCallModal {...base} status="active" scenarioId="pdrm_saman_vbs_zip" />);
    await talk("Do not open the zip", "Okay boy, I won't");

    rerender(<WhatsAppCallModal {...base} status="hidden" scenarioId="pdrm_saman_vbs_zip" />);
    rerender(<WhatsAppCallModal {...base} callId="c2" status="active" scenarioId="pos_laju_fpx" />);

    expect(screen.queryByText("Do not open the zip")).toBeNull();
  });
});
