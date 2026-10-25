import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BankHotlineCallModal } from "./BankHotlineCallModal";
import { sendHotlineTurn, fetchBankMenu } from "../../services/api";
import { audioManager } from "../../utils/audioEffects";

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

describe("BankHotlineCallModal neutral IVR (F04-P1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("gives all three menu options the same neutral style", async () => {
    const { container } = render(
      <BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />
    );
    await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 });

    const options = Array.from(container.querySelectorAll("button.rounded-2xl"));
    expect(options).toHaveLength(3);
    expect(new Set(options.map((b) => b.className)).size).toBe(1);
    options.forEach((b) => expect(b.className).not.toMatch(/red|amber/));
  }, 10000);

  it("speaks the menu prompt and all three options in list order", async () => {
    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);
    await waitFor(() => expect(audioManager.speak).toHaveBeenCalled(), { timeout: 4000 });

    const spoken = vi.mocked(audioManager.speak).mock.calls[0][0] as string;
    const i1 = spoken.indexOf("For Emergency Account Freeze / Report Scam, press 1.");
    const i2 = spoken.indexOf("For Lost or Stolen ATM / Credit Card, press 2.");
    const i3 = spoken.indexOf("For General Online Banking Support, press 3.");
    expect(i1).toBeGreaterThanOrEqual(0);
    expect(i2).toBeGreaterThan(i1);
    expect(i3).toBeGreaterThan(i2);
    expect(spoken).not.toMatch(/emergency account freeze and scam reports/i);
  }, 10000);

  it("option 2 shows a neutral notice, speaks the same words, and does not steer to press 1", async () => {
    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);
    const option2 = await waitFor(() => screen.getByText(/Lost or Stolen ATM/i), { timeout: 4000 });
    fireEvent.click(option2);

    const notice = "You selected option 2, Lost or Stolen ATM / Credit Card.";
    expect(screen.getByText(notice)).toBeTruthy();
    expect(screen.queryByText(/press 1/i)).toBeNull();
    expect(notice).not.toMatch(/press 1|fraud|specialist|scam/i);
    expect(audioManager.speak).toHaveBeenLastCalledWith(notice);
    expect(screen.queryByPlaceholderText("Speak to Bank Officer...")).toBeNull();
  }, 10000);

  it("option 1 opens with the neutral officer line and does not ask for account or amount", async () => {
    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} bankName="Maybank" />);
    const option1 = await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 });
    fireEvent.click(option1);

    await waitFor(() =>
      expect(
        screen.getByText("Maybank 24/7 Fraud Desk, Officer Sarah speaking. How can I help?")
      ).toBeTruthy()
    );
    expect(screen.queryByText(/account number|transaction amount/i)).toBeNull();
  }, 10000);
});

describe("BankHotlineCallModal freeze card (F04-P2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("freeze card keeps status, reference and hang-up, with no Bank Officer Instructions block or police fallback", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Your account is frozen.",
      freeze_confirmed: true,
      reference_id: "MBB-FRD-123456",
      next_action_advice: "Lodge a police report today.",
    } as any);

    render(
      <BankHotlineCallModal
        isOpen
        onClose={vi.fn()}
        onCompletedFreeze={vi.fn()}
        evidenceData={{ mule_bank: "CIMB", mule_account: "7012984123", loss_amount: "RM 4,850.00" }}
      />
    );

    fireEvent.click(
      await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 })
    );
    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Bank Officer..."),
      { timeout: 4000 }
    );
    fireEvent.change(input, { target: { value: "Account 7012984123, RM 4,850" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() =>
      expect(screen.getByText("Emergency Kill Switch & Account Freeze Activated")).toBeTruthy()
    );
    expect(screen.getByText("MBB-FRD-123456")).toBeTruthy();
    expect(screen.getByTitle("Copy Reference Number")).toBeTruthy();
    expect(screen.getByText("Hang up and return to Mum")).toBeTruthy();
    expect(screen.queryByText(/Bank Officer Instructions/i)).toBeNull();
    expect(screen.queryByText(/Lodge a police report today/i)).toBeNull();
    expect(screen.queryByText(/police report/i)).toBeNull();
  }, 10000);

  it("shows no reference line and no MBB-FRD fallback when the freeze has no reference_id", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Your account is frozen.",
      freeze_confirmed: true,
    } as any);

    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    fireEvent.click(
      await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 })
    );
    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Bank Officer..."),
      { timeout: 4000 }
    );
    fireEvent.change(input, { target: { value: "Account 7012984123, RM 4,850" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() =>
      expect(screen.getByText("Emergency Kill Switch & Account Freeze Activated")).toBeTruthy()
    );
    expect(document.body.textContent).not.toContain("MBB-FRD");
  }, 10000);

  it("does not show a police report fallback when the backend sends no advice", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Your account is frozen.",
      freeze_confirmed: true,
      reference_id: "MBB-FRD-654321",
    } as any);

    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    fireEvent.click(
      await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 })
    );
    const input = await waitFor(
      () => screen.getByPlaceholderText("Speak to Bank Officer..."),
      { timeout: 4000 }
    );
    fireEvent.change(input, { target: { value: "Account 7012984123, RM 4,850" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() =>
      expect(screen.getByText("Emergency Kill Switch & Account Freeze Activated")).toBeTruthy()
    );
    expect(screen.queryByText(/Bank Officer Instructions/i)).toBeNull();
    expect(screen.queryByText(/police report/i)).toBeNull();
  }, 10000);
});

describe("BankHotlineCallModal bank name (x05)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows no Maybank and a neutral Bank label when no bankName is given", async () => {
    vi.mocked(sendHotlineTurn).mockResolvedValueOnce({
      reply: "Thank you. What is the account number?",
      freeze_confirmed: false,
    } as any);

    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    fireEvent.click(await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 }));
    await waitFor(() =>
      expect(
        screen.getByText("Bank 24/7 Fraud Desk, Officer Sarah speaking. How can I help?")
      ).toBeTruthy()
    );

    expect(document.body.textContent).toContain("Bank Fraud Hotline");
    expect(document.body.textContent).not.toMatch(/Maybank/);
    expect(fetchBankMenu).not.toHaveBeenCalled();

    const input = screen.getByPlaceholderText("Speak to Bank Officer...");
    fireEvent.change(input, { target: { value: "I need help" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(sendHotlineTurn).toHaveBeenCalledTimes(1));
    expect(vi.mocked(sendHotlineTurn).mock.calls[0][0].victim_bank).toBeUndefined();
  }, 10000);

  it("shows the given bank name when bankName is set", async () => {
    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} bankName="CIMB Bank" />);

    fireEvent.click(await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 }));
    await waitFor(() =>
      expect(
        screen.getByText("CIMB Bank 24/7 Fraud Desk, Officer Sarah speaking. How can I help?")
      ).toBeTruthy()
    );

    expect(document.body.textContent).toContain("CIMB Bank Fraud Hotline");
    expect(document.body.textContent).not.toMatch(/Maybank/);
  }, 10000);
});

describe("BankHotlineCallModal bank number (x05 rework)", () => {
  it("shows no Maybank number and a neutral line when no bank number is given", async () => {
    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 });

    expect(document.body.textContent).toContain("Your bank's fraud line");
    expect(document.body.textContent).not.toContain("03-5891 4744");
    expect(document.body.textContent).not.toContain("0358914744");
  }, 10000);

  it("shows the bank number it is given", async () => {
    render(
      <BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} bankNumber="03-6204 7788" />
    );

    await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 });

    expect(document.body.textContent).toContain("03-6204 7788");
    expect(document.body.textContent).not.toContain("03-5891 4744");
  }, 10000);
});

describe("BankHotlineCallModal training copy (polish r1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the Training copy label and no Malay subtitle", async () => {
    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 });

    expect(screen.getByText("Training copy")).toBeTruthy();
    expect(document.body.textContent).not.toContain("Pusat Respons Penipuan");
  }, 10000);

  it("does not claim a freeze while the officer is still replying", async () => {
    vi.mocked(sendHotlineTurn).mockReturnValueOnce(new Promise(() => {}) as any);

    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    fireEvent.click(await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 }));
    const input = await waitFor(() => screen.getByPlaceholderText("Speak to Bank Officer..."), { timeout: 4000 });
    fireEvent.change(input, { target: { value: "I need help" } });
    fireEvent.keyDown(input, { key: "Enter" });

    const status = await waitFor(() => screen.getByRole("status"));
    expect(status.textContent).toBe("Officer Sarah is replying...");
    expect(document.body.textContent).not.toMatch(/executing emergency account freeze/i);
  }, 10000);
});

describe("BankHotlineCallModal failed turn (bank-b r1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("gives the unsent text back to the helper and keeps the busy line out of the officer transcript", async () => {
    vi.mocked(sendHotlineTurn).mockRejectedValueOnce(new Error("network"));

    render(<BankHotlineCallModal isOpen onClose={vi.fn()} onCompletedFreeze={vi.fn()} />);

    fireEvent.click(await waitFor(() => screen.getByText(/Emergency Account Freeze/i), { timeout: 4000 }));
    const input = await waitFor(() => screen.getByPlaceholderText("Speak to Bank Officer..."), { timeout: 4000 });
    fireEvent.change(input, { target: { value: "I need help" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(screen.getByText("Line busy, please try again.")).toBeTruthy());
    expect((screen.getByPlaceholderText("Speak to Bank Officer...") as HTMLInputElement).value).toBe("I need help");
    expect(screen.queryByText("I need help")).toBeNull();
  }, 10000);
});
