// Tickets 41b2 (idle nudges in the call) and 41c2 (Mum acts alone). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { sendCallMessage, mumActsAlone } from "../../services/api";
import { audioManager } from "../../utils/audioEffects";
import { nudgeLine } from "../../utils/idleNudge";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    sendCallMessage: vi.fn(),
    mumActsAlone: vi.fn(),
    resumeCall: vi.fn().mockResolvedValue({}),
    fetchPressureEvents: vi.fn().mockResolvedValue({ events: [], reply: null }),
  };
});
const anyFn = vi.hoisted(() => () => new Proxy({}, { get: (t: any, k) => (t[k] ??= vi.fn()) }));
vi.mock("../../utils/audioEffects", () => ({ audioManager: anyFn() }));
vi.mock("../../services/eventLogger", () => ({ globalEventLogger: anyFn() }));

const base = {
  onAccept: vi.fn(),
  onDecline: vi.fn(),
  onMinimize: vi.fn(),
  onExpand: vi.fn(),
  callDuration: "00:10",
  callId: "c-idle",
  scenarioId: "pos_laju_fpx",
  status: "active" as const,
};

const state = (extra: any = {}) => ({
  call_id: "c-idle", scenario_id: "pos_laju_fpx", disclosed_facts: [], actions_taken: [], money_lost: 0,
  frozen: false, ended: false, events: [], ...extra,
});

describe("Idle nudges in the call (41b2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("when the helper goes silent Mum asks if they are still there, in the chat and out loud", async () => {
    render(<WhatsAppCallModal {...base} onEndCall={vi.fn()} idleNudgeMs={60} />);
    await waitFor(() => expect(screen.getByText(nudgeLine(1))).toBeTruthy(), { timeout: 2000 });
    expect(vi.mocked(audioManager.speak).mock.calls.some((c) => c[0] === nudgeLine(1))).toBe(true);
    await waitFor(() => expect(screen.getByText(nudgeLine(2))).toBeTruthy(), { timeout: 2000 });
  });

  it("nudges also run after the money is gone (post_incident phase, the default Pos Laju call) (43)", async () => {
    render(<WhatsAppCallModal {...base} phase="post_incident" onEndCall={vi.fn()} idleNudgeMs={60} />);
    await waitFor(() => expect(screen.getByText(nudgeLine(1))).toBeTruthy(), { timeout: 2000 });
  });

  it("no nudges by default within a normal pause (default is ~25 s)", async () => {
    render(<WhatsAppCallModal {...base} onEndCall={vi.fn()} />);
    await new Promise((r) => setTimeout(r, 300));
    expect(screen.queryByText(nudgeLine(1))).toBeNull();
  });

  it("sending advice resets the nudges", async () => {
    vi.mocked(sendCallMessage).mockResolvedValue({ call_id: "c-idle", reply: "Okay boy", events: [], state: state() } as any);
    render(<WhatsAppCallModal {...base} onEndCall={vi.fn()} idleNudgeMs={400} />);
    await new Promise((r) => setTimeout(r, 250));
    fireEvent.change(screen.getByLabelText(/advice to mum/i), { target: { value: "Don't pay anything" } });
    fireEvent.click(screen.getByLabelText(/send advice/i));
    await waitFor(() => expect(screen.getByText("Okay boy")).toBeTruthy());
    await new Promise((r) => setTimeout(r, 250));
    expect(screen.queryByText(nudgeLine(1))).toBeNull();
  });
});

describe("Mum acts alone when ignored (41c2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("after 3 unanswered nudges she takes the bait: backend called once, her line shown, then she hangs up", async () => {
    const onEndCall = vi.fn();
    vi.mocked(mumActsAlone).mockResolvedValue({
      call_id: "c-idle",
      reply: "You're not answering, boy. The police officer is on the other line, I'll do what he says. Bye first.",
      events: [
        { type: "action_taken", actor: "mum", t_ms: 1, payload: { action_id: "transfer_protected_account", money_effect: 2000, money_lost: 2000, sms_alert: "RM2000 transferred" } },
        { type: "call_ended", actor: "mum", t_ms: 1, payload: { reason: "acted_alone" } },
      ],
      state: state({ ended: true, money_lost: 2000, actions_taken: ["transfer_protected_account"] }),
    } as any);
    render(<WhatsAppCallModal {...base} onEndCall={onEndCall} idleNudgeMs={40} />);
    await waitFor(() => expect(mumActsAlone).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(vi.mocked(mumActsAlone).mock.calls[0][0]).toBe("c-idle");
    expect(screen.getByText(nudgeLine(3))).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/police officer is on the other line/)).toBeTruthy());
    await waitFor(() => expect(onEndCall).toHaveBeenCalled(), { timeout: 6000 });
    expect(mumActsAlone).toHaveBeenCalledTimes(1);
  }, 12000);
});
