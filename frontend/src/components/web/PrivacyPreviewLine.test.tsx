import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { PrivacyPreviewLine, getVisiblePrivacyPreview } from "./PrivacyPreviewLine";
import { sendCallMessage } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return { ...actual, sendCallMessage: vi.fn() };
});

const baseProps = {
  status: "active" as const,
  onAccept: vi.fn(),
  onDecline: vi.fn(),
  onEndCall: vi.fn(),
  onMinimize: vi.fn(),
  onExpand: vi.fn(),
  callDuration: "00:10",
  scenarioId: "pos_laju_fpx",
  callId: "call-test-privacy",
};

describe("getVisiblePrivacyPreview", () => {
  const transcript = [
    { sender: "mum" },
    { sender: "user" },
    { sender: "mum" },
    { sender: "user" },
    { sender: "mum" },
  ];
  const pending = { index: 3, typed: "call 012-3456789", masked_text: "call [PHONE MASKED]", masked_by: "regex" };

  it("returns the preview for the latest user message when text changed", () => {
    expect(getVisiblePrivacyPreview(pending, transcript)).toEqual(pending);
  });

  it("returns null for an earlier user message", () => {
    expect(getVisiblePrivacyPreview({ ...pending, index: 1 }, transcript)).toBeNull();
  });

  it("returns null when masked text equals the typed text", () => {
    expect(getVisiblePrivacyPreview({ ...pending, masked_text: pending.typed }, transcript)).toBeNull();
  });

  it("returns null when there is no pending preview", () => {
    expect(getVisiblePrivacyPreview(null, transcript)).toBeNull();
  });
});

describe("PrivacyPreviewLine", () => {
  it("shows the masked text and the masker tag", () => {
    render(<PrivacyPreviewLine maskedText="ic [IC MASKED]" maskedBy="regex" />);
    const line = screen.getByTestId("privacy-preview");
    expect(line.textContent).toContain("Sent to AI as: ic [IC MASKED]");
    expect(line.textContent).toContain("masked by regex");
  });
});

describe("WhatsAppCallModal privacy preview (x08)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  async function sendAndWait(container: HTMLElement, text: string) {
    const input = container.querySelector("input[type='text']") as HTMLInputElement;
    fireEvent.change(input, { target: { value: text } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(screen.queryByText(/Mum is responding/)).toBeNull());
  }

  it("shows the masked line only under the latest sent message", async () => {
    vi.mocked(sendCallMessage)
      .mockResolvedValueOnce({
        reply: "Ah boy?",
        state: { ended: false, money_lost: 0, actions_taken: [] },
        events: [],
        privacy_preview: { masked_text: "my IC is [IC MASKED]", masked_by: "regex" },
      } as any)
      .mockResolvedValueOnce({
        reply: "Okay.",
        state: { ended: false, money_lost: 0, actions_taken: [] },
        events: [],
        privacy_preview: { masked_text: "call [PHONE MASKED] now", masked_by: "gateway" },
      } as any);

    const { container } = render(<WhatsAppCallModal {...baseProps} />);
    await sendAndWait(container, "my IC is 850102-14-5566");
    await sendAndWait(container, "call 012-3456789 now");

    const lines = screen.getAllByTestId("privacy-preview");
    expect(lines).toHaveLength(1);
    expect(lines[0].textContent).toContain("call [PHONE MASKED] now");
    expect(lines[0].textContent).toContain("masked by gateway");

    // The line sits inside the wrapper of the second (latest) message, not the first.
    const latestWrapper = screen.getByText("call 012-3456789 now").closest(".items-end") as HTMLElement;
    expect(latestWrapper.contains(lines[0])).toBe(true);
    const firstWrapper = screen.getByText("my IC is 850102-14-5566").closest(".items-end") as HTMLElement;
    expect(firstWrapper.contains(lines[0])).toBe(false);
  });

  it("shows nothing when the masked text equals what was typed", async () => {
    vi.mocked(sendCallMessage).mockResolvedValueOnce({
      reply: "Ah boy?",
      state: { ended: false, money_lost: 0, actions_taken: [] },
      events: [],
      privacy_preview: { masked_text: "Hello Mum", masked_by: "regex" },
    } as any);

    const { container } = render(<WhatsAppCallModal {...baseProps} />);
    await sendAndWait(container, "Hello Mum");

    expect(screen.getByText("Hello Mum")).toBeTruthy();
    expect(screen.queryByTestId("privacy-preview")).toBeNull();
  });
});
