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

describe("NSRCHotlineCallModal has no prefilled-answer buttons", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders only the free-text input, never a quick-reply button", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Noted. Which bank received the money?",
      freeze_confirmed: false,
    } as any);

    const { container } = render(
      <NSRCHotlineCallModal
        isOpen
        onClose={vi.fn()}
        onCompletedFreeze={vi.fn()}
        evidenceData={{ mule_bank: "CIMB", mule_account: "7012984123", loss_amount: "RM 4,850.00" }}
      />
    );

    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Insp. Rozlan..."),
      { timeout: 4000 }
    );

    // Opening state: no Step 1 chip.
    const prefilledBefore = Array.from(container.querySelectorAll("button")).filter((b) =>
      /report:|submit|officer[!,]|freeze/i.test(b.textContent ?? "")
    );
    expect(prefilledBefore.map((b) => b.textContent)).toEqual([]);

    // After one real turn the Step 2 chip used to appear; it must not now.
    fireEvent.change(input, { target: { value: "It went to CIMB account 7012984123" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByText("Noted. Which bank received the money?")).toBeTruthy();
    });

    const prefilledAfter = Array.from(container.querySelectorAll("button")).filter((b) =>
      /report:|submit|officer[!,]|freeze/i.test(b.textContent ?? "")
    );
    expect(prefilledAfter.map((b) => b.textContent)).toEqual([]);
    expect(screen.getByPlaceholderText("Speak to Insp. Rozlan...")).toBeTruthy();
  }, 10000);
});

describe("NSRCHotlineCallModal turn payload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not send scenario transaction details, so the officer only uses what the helper typed", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Which bank received the money?",
      freeze_confirmed: false,
    } as any);

    render(
      <NSRCHotlineCallModal
        isOpen
        onClose={vi.fn()}
        onCompletedFreeze={vi.fn()}
        evidenceData={{ mule_bank: "CIMB", mule_account: "7012984123", loss_amount: "RM 4,850.00" }}
      />
    );

    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Insp. Rozlan..."),
      { timeout: 4000 }
    );

    fireEvent.change(input, { target: { value: "Please stop the transfer" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(sendHotlineTurn).toHaveBeenCalledTimes(1);
    });

    const payload = vi.mocked(sendHotlineTurn).mock.calls[0][0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty("loss_amount");
    expect(payload).not.toHaveProperty("mule_bank");
    expect(payload).not.toHaveProperty("mule_account");
    expect(payload).not.toHaveProperty("account_number");
    expect(payload.role).toBe("nsrc");
  }, 10000);
});

describe("NSRCHotlineCallModal freeze card (F04-P5)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("freeze card keeps status, reference, copy and return button, with no advice or Directives block", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Stop-payment order sent to the bank.",
      freeze_confirmed: true,
      reference_id: "NSRC-2026-111222",
      next_action_advice: "Advise Mum to lodge a police report today.",
    } as any);

    render(
      <NSRCHotlineCallModal
        isOpen
        onClose={vi.fn()}
        onCompletedFreeze={vi.fn()}
        evidenceData={{ mule_bank: "CIMB", mule_account: "7012984123", loss_amount: "RM 4,850.00" }}
      />
    );

    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Insp. Rozlan..."),
      { timeout: 4000 }
    );
    fireEvent.change(input, { target: { value: "CIMB 7012984123 RM 4,850" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() =>
      expect(screen.getByText("PayNet Inter-Bank Stop-Payment Dispatched")).toBeTruthy()
    );
    expect(screen.getByText("NSRC-2026-111222")).toBeTruthy();
    expect(screen.getByTitle("Copy Reference Number")).toBeTruthy();
    expect(screen.getByText("Hang Up & Return to Mum's Call")).toBeTruthy();
    expect(screen.queryByText(/Directives/i)).toBeNull();
    expect(screen.queryByText(/Advise Mum to lodge a police report/i)).toBeNull();
    expect(screen.queryByText(/police report/i)).toBeNull();
  }, 10000);

  it("freeze card shows no reference number or copy button when the backend sends no reference_id", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Stop-payment order sent to the bank.",
      freeze_confirmed: true,
    } as any);

    render(<NSRCHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Insp. Rozlan..."),
      { timeout: 4000 }
    );
    fireEvent.change(input, { target: { value: "CIMB 7012984123 RM 4,850" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() =>
      expect(screen.getByText("PayNet Inter-Bank Stop-Payment Dispatched")).toBeTruthy()
    );
    expect(screen.queryByText("NSRC-2026-997812")).toBeNull();
    expect(screen.queryByTitle("Copy Reference Number")).toBeNull();
  }, 10000);

  it("freeze card shows no directives or police fallback when the backend sends no advice", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Stop-payment order sent to the bank.",
      freeze_confirmed: true,
      reference_id: "NSRC-2026-333444",
    } as any);

    render(<NSRCHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Insp. Rozlan..."),
      { timeout: 4000 }
    );
    fireEvent.change(input, { target: { value: "CIMB 7012984123 RM 4,850" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() =>
      expect(screen.getByText("PayNet Inter-Bank Stop-Payment Dispatched")).toBeTruthy()
    );
    expect(screen.queryByText(/Directives/i)).toBeNull();
    expect(screen.queryByText(/police report/i)).toBeNull();
  }, 10000);
});

describe("NSRCHotlineCallModal training copy and wording", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the Training copy label and no Malay subtitle or government badge", () => {
    render(<NSRCHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    expect(screen.getByText("Training copy")).toBeTruthy();
    expect(screen.queryByText(/Gov Joint Ops/i)).toBeNull();
    expect(screen.queryByText(/Pusat Respons/i)).toBeNull();
  });

  it("loading line does not claim a stop-payment before a freeze is confirmed", async () => {
    vi.mocked(sendHotlineTurn).mockReturnValueOnce(new Promise<never>(() => {}));

    render(<NSRCHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Insp. Rozlan..."),
      { timeout: 4000 }
    );
    fireEvent.change(input, { target: { value: "CIMB 7012984123 RM 4,850" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain("Insp. Rozlan is replying");
    });
    expect(screen.queryByText(/stop-payment/i)).toBeNull();
  }, 10000);

  it("keeps the transcript selectable", async () => {
    const { container } = render(
      <NSRCHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />
    );

    await waitFor(() => screen.getByText(/National Scam Response Centre 997/), { timeout: 4000 });

    const transcript = container.querySelector(".select-text");
    expect(transcript?.textContent).toContain("Insp. Rozlan speaking");
    expect(container.querySelector(".select-none")).toBeNull();
  }, 10000);
});
