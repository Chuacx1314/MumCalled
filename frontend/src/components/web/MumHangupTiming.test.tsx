// Ticket 24 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { sendCallMessage, fetchPressureEvents } from "../../services/api";
import { audioManager } from "../../utils/audioEffects";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return { ...actual, sendCallMessage: vi.fn(), resumeCall: vi.fn().mockResolvedValue({}), fetchPressureEvents: vi.fn().mockResolvedValue({ events: [], reply: null }) };
});
const anyFn = vi.hoisted(() => () => new Proxy({}, { get: (t: any, k) => (t[k] ??= vi.fn()) }));
vi.mock("../../utils/audioEffects", () => ({ audioManager: anyFn() }));
vi.mock("../../services/eventLogger", () => ({ globalEventLogger: anyFn() }));

const ended = { call_id: "c1", scenario_id: "pdrm_saman_vbs_zip", disclosed_facts: [], actions_taken: [], money_lost: 0, frozen: false, ended: true, events: [] };
const props = (onEndCall: any) => ({ status: "active" as const, onAccept: vi.fn(), onDecline: vi.fn(), onEndCall, onMinimize: vi.fn(),
  onExpand: vi.fn(), callDuration: "00:10", scenarioId: "pdrm_saman_vbs_zip", callId: "c1" });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sayRude = () => {
  fireEvent.change(screen.getByLabelText(/advice to mum/i), { target: { value: "you are stupid" } });
  fireEvent.click(screen.getByLabelText(/send advice/i));
};
const hangupReply = (reply: string) => vi.mocked(sendCallMessage).mockResolvedValueOnce({ call_id: "c1", reply,
  events: [{ type: "call_ended", t_ms: 1, payload: { reason: "rude" } }], state: ended } as any);

describe("Ticket 24: Mum's hang-up timing", () => {
  beforeEach(() => { vi.clearAllMocks(); window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

  it("gives time to read her last line when speech ends instantly (speaker off)", async () => {
    vi.mocked(audioManager.speak).mockImplementation(((_t: any, _o: any, _s: any, onEnd: any) => { onEnd?.(); }) as any);
    hangupReply("Enough! Mummy hang up now. Bye!");
    const onEndCall = vi.fn();
    render(<WhatsAppCallModal {...props(onEndCall)} />);
    sayRude();
    await waitFor(() => screen.getByText(/Mummy hang up now/));
    await sleep(1200);
    expect(onEndCall).not.toHaveBeenCalled();
    await waitFor(() => expect(onEndCall).toHaveBeenCalled(), { timeout: 7000 });
  }, 12000);

  it("does not cut off a long reply that is still playing", async () => {
    vi.mocked(audioManager.speak).mockImplementation(((_t: any, _o: any, onStart: any, onEnd: any) => {
      onStart?.(); setTimeout(() => onEnd?.(), 4500);
    }) as any);
    hangupReply("Aiyo you talk like that to mummy, I am very sad, I hang up now and call your father instead lah!");
    const onEndCall = vi.fn();
    render(<WhatsAppCallModal {...props(onEndCall)} />);
    sayRude();
    await waitFor(() => screen.getByText(/call your father/));
    await sleep(3800);
    expect(onEndCall).not.toHaveBeenCalled();
    expect(audioManager.stopSpeaking).not.toHaveBeenCalled();
    await waitFor(() => expect(onEndCall).toHaveBeenCalled(), { timeout: 3000 });
  }, 15000);

  it("ends the call when Mum hangs up during a pressure reaction", async () => {
    vi.mocked(audioManager.speak).mockImplementation(((_t: any, _o: any, onStart: any, onEnd: any) => { onStart?.(); setTimeout(() => onEnd?.(), 100); }) as any);
    vi.mocked(fetchPressureEvents).mockResolvedValueOnce({
      events: [{ id: "cw", kind: "call_waiting", sender: "Unknown", text: "Incoming call" }],
      reply: "Aiyo the police calling, I hang up on you first!",
      state: ended,
      events_raw: [{ type: "call_ended", t_ms: 1, payload: { reason: "told_to_act" } }],
    } as any);
    const onEndCall = vi.fn();
    render(<WhatsAppCallModal {...props(onEndCall)} />);
    await waitFor(() => expect(onEndCall).toHaveBeenCalled(), { timeout: 12000 });
  }, 16000);
});
