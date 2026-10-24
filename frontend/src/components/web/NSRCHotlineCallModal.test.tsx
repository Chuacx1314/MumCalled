import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NSRCHotlineCallModal } from "./NSRCHotlineCallModal";
import { sendHotlineTurn } from "../../services/api";
import { globalEventLogger } from "../../services/eventLogger";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    sendHotlineTurn: vi.fn(),
  };
});

vi.mock("../../utils/audioEffects", () => ({
  audioManager: {
    startOutgoingRingtone: vi.fn(),
    stopOutgoingRingtone: vi.fn(),
    stopSpeaking: vi.fn(),
    playConnectTone: vi.fn(),
    playDisconnectTone: vi.fn(),
    speak: vi.fn(),
  },
}));

vi.mock("../../services/eventLogger", () => ({
  globalEventLogger: { recordHotlineMessage: vi.fn() },
}));

describe("NSRCHotlineCallModal failed turn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a neutral busy line and records no freeze when the API call fails", async () => {
    vi.mocked(sendHotlineTurn).mockRejectedValueOnce(new Error("network down"));
    const onCompletedFreeze = vi.fn();

    render(
      <NSRCHotlineCallModal
        isOpen
        onClose={vi.fn()}
        onCompletedFreeze={onCompletedFreeze}
      />
    );

    // The modal waits about 2.5s on the dialing screen before the input appears.
    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Insp. Rozlan..."),
      { timeout: 4000 }
    );

    fireEvent.change(input, { target: { value: "CIMB 7012984123 RM 4,850" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByText("Line busy, please try again.")).toBeTruthy();
    });

    // No fake freeze: no success card, no reference number, no completion callback.
    expect(screen.queryByText(/Stop-Payment Dispatched/i)).toBeNull();
    expect(screen.queryByText("NSRC-2026-997812")).toBeNull();
    expect(onCompletedFreeze).not.toHaveBeenCalled();

    // The event log must not contain a freeze event.
    const freezeLogged = vi
      .mocked(globalEventLogger.recordHotlineMessage)
      .mock.calls.some((call) => call[3] === true);
    expect(freezeLogged).toBe(false);
  }, 10000);
});
