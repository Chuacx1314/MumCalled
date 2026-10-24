import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BankHotlineCallModal } from "./BankHotlineCallModal";
import { sendHotlineTurn } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    sendHotlineTurn: vi.fn(),
    fetchBankMenu: vi.fn().mockRejectedValue(new Error("offline")),
  };
});

vi.mock("../../utils/audioEffects", () => ({
  audioManager: {
    startOutgoingRingtone: vi.fn(),
    stopOutgoingRingtone: vi.fn(),
    stopSpeaking: vi.fn(),
    playConnectTone: vi.fn(),
    playDisconnectTone: vi.fn(),
    playDTMFTone: vi.fn(),
    speak: vi.fn(),
  },
}));

vi.mock("../../services/eventLogger", () => ({
  globalEventLogger: { recordHotlineMessage: vi.fn() },
}));

const PREFILL_PATTERN = /report:|submit|officer[!,]|freeze/i;

describe("BankHotlineCallModal has no prefilled-answer buttons", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders only the free-text input and IVR digits, never a quick-reply button", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Thank you. What is the transaction amount?",
      freeze_confirmed: false,
    } as any);

    const { container } = render(
      <BankHotlineCallModal
        isOpen
        onClose={vi.fn()}
        onCompletedFreeze={vi.fn()}
        evidenceData={{ mule_bank: "CIMB", mule_account: "7012984123", loss_amount: "RM 4,850.00" }}
      />
    );

    // Dialing takes about 2s, then the IVR menu appears. Press 1 to reach the person.
    const emergencyOption = await waitFor(
      () => screen.getByText(/Emergency Account Freeze/i),
      { timeout: 4000 }
    );
    fireEvent.click(emergencyOption);

    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Bank Officer..."),
      { timeout: 4000 }
    );

    // Opening state with the officer greeting: no Step 1 chip.
    const prefilledBefore = Array.from(container.querySelectorAll("button")).filter((b) =>
      PREFILL_PATTERN.test(b.textContent ?? "")
    );
    expect(prefilledBefore.map((b) => b.textContent)).toEqual([]);

    // After one real turn the Step 2 chip used to appear; it must not now.
    fireEvent.change(input, { target: { value: "Account 7012984123, RM 4,850" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByText("Thank you. What is the transaction amount?")).toBeTruthy();
    });

    const prefilledAfter = Array.from(container.querySelectorAll("button")).filter((b) =>
      PREFILL_PATTERN.test(b.textContent ?? "")
    );
    expect(prefilledAfter.map((b) => b.textContent)).toEqual([]);
    expect(screen.getByPlaceholderText("Speak to Bank Officer...")).toBeTruthy();
  }, 10000);
});
