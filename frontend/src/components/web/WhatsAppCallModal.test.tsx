import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { fetchPressureEvents } from "../../services/api";
import { globalEventLogger } from "../../services/eventLogger";

vi.mock("../../services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return {
    ...actual,
    fetchPressureEvents: vi.fn().mockResolvedValue({ events: [], reply: null }),
    recordCallEvent: vi.fn(async (_callId: string, event: unknown) => event),
  };
});

describe("Incoming call screen (F01-P3)", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("does not render the dead 'More options' button", () => {
    render(
      <WhatsAppCallModal
        status="ringing"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        scenarioId="pos_laju_fpx"
      />
    );
    expect(screen.queryByTitle("More options")).toBeNull();
  });

  it("keeps Accept and Decline wired to their handlers", () => {
    const onAccept = vi.fn();
    const onDecline = vi.fn();
    render(
      <WhatsAppCallModal
        status="ringing"
        onAccept={onAccept}
        onDecline={onDecline}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        scenarioId="pos_laju_fpx"
      />
    );
    fireEvent.click(screen.getByTitle("Accept call"));
    // The header X now shares the "Decline call" title, so both decline controls are checked.
    const declineButtons = screen.getAllByTitle("Decline call");
    expect(declineButtons).toHaveLength(2);
    declineButtons.forEach((button) => fireEvent.click(button));
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onDecline).toHaveBeenCalledTimes(2);
  });
});

describe("Call drawer guards (polish r1 call-e)", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  const renderActiveCall = () =>
    render(
      <WhatsAppCallModal
        status="active"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        callDuration="00:10"
        scenarioId="pos_laju_fpx"
      />
    );

  it("does not render a tactical chip row in the open call drawer", () => {
    renderActiveCall();
    // Guard against a vacuous pass: the drawer must be open before we check it is free of chips.
    expect(screen.getByText("In-Call Transcript")).toBeTruthy();
    expect(screen.queryByText(/tactical/i)).toBeNull();
    expect(screen.queryByRole("group", { name: /tactical/i })).toBeNull();
  });

  it("shows an inline notice instead of a blocking alert when speech recognition is unavailable", () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    renderActiveCall();
    fireEvent.click(screen.getByLabelText("Hands-free mic"));
    expect(alertSpy).not.toHaveBeenCalled();
    expect(screen.getByText("Voice input is not available in this browser.")).toBeTruthy();
    alertSpy.mockRestore();
  });

  it("uses a provider-neutral Voice Station caption instead of hardcoded Gemini branding (Medium #10)", () => {
    renderActiveCall();
    expect(screen.getByText("Voice Station • Tap to speak")).toBeTruthy();
    expect(screen.queryByText(/Gemini Voice Station/i)).toBeNull();
  });
});

describe("Opening event dedup & pressure polling lifecycle (Medium #7)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not re-log Mum's t_ms=0 opening message on Accept when already logged for the same callId", () => {
    globalEventLogger.startSession(Date.now(), "call_dedup_1");
    globalEventLogger.recordMessage("mum", "Hello? Ah boy ah!!", 0);
    const startSpy = vi.spyOn(globalEventLogger, "startSession");
    const msgSpy = vi.spyOn(globalEventLogger, "recordMessage");

    const onAccept = vi.fn();
    render(
      <WhatsAppCallModal
        status="ringing"
        callId="call_dedup_1"
        initialOpener="Hello? Ah boy ah!!"
        onAccept={onAccept}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        scenarioId="pos_laju_fpx"
      />
    );

    fireEvent.click(screen.getByTitle("Accept call"));
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(startSpy).not.toHaveBeenCalled();
    expect(msgSpy).not.toHaveBeenCalled();
    expect(globalEventLogger.getEvents().filter((e) => e.actor === "mum" && e.type === "message" && e.t_ms === 0)).toHaveLength(1);

    startSpy.mockRestore();
    msgSpy.mockRestore();
  });

  it("pauses pressure polling while minimized, frozen, or in callback_mum mode", async () => {
    vi.useFakeTimers();
    vi.mocked(fetchPressureEvents).mockResolvedValue({ events: [], reply: null } as any);

    const { rerender } = render(
      <WhatsAppCallModal
        status="minimized"
        callId="call_poll_min"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        scenarioId="pos_laju_fpx"
      />
    );

    await vi.advanceTimersByTimeAsync(15000);
    expect(fetchPressureEvents).not.toHaveBeenCalled();

    rerender(
      <WhatsAppCallModal
        status="active"
        callMode="callback_mum"
        callId="call_poll_min"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        scenarioId="pos_laju_fpx"
      />
    );

    await vi.advanceTimersByTimeAsync(15000);
    expect(fetchPressureEvents).not.toHaveBeenCalled();

    rerender(
      <WhatsAppCallModal
        status="active"
        isFrozen={true}
        callId="call_poll_min"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        scenarioId="pos_laju_fpx"
      />
    );

    await vi.advanceTimersByTimeAsync(15000);
    expect(fetchPressureEvents).not.toHaveBeenCalled();
  });

  it("stops pressure polling once pressure events are exhausted", async () => {
    vi.useFakeTimers();
    vi.mocked(fetchPressureEvents).mockResolvedValue({
      events: [],
      reply: null,
      state: {
        call_id: "call_exhaust",
        scenario_id: "pos_laju_fpx",
        disclosed_facts: [],
        actions_taken: [],
        money_lost: 0,
        frozen: false,
        ended: false,
      },
    } as any);

    render(
      <WhatsAppCallModal
        status="active"
        callId="call_exhaust"
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onEndCall={vi.fn()}
        onMinimize={vi.fn()}
        onExpand={vi.fn()}
        scenarioId="pos_laju_fpx"
      />
    );

    // Advance past the 60s empty-event exhaustion window
    await vi.advanceTimersByTimeAsync(75000);
    const countAfterExhaust = vi.mocked(fetchPressureEvents).mock.calls.length;
    expect(countAfterExhaust).toBeGreaterThan(0);

    // Further time should not trigger any additional pressure polls
    await vi.advanceTimersByTimeAsync(60000);
    expect(vi.mocked(fetchPressureEvents).mock.calls.length).toBe(countAfterExhaust);
  });
});
