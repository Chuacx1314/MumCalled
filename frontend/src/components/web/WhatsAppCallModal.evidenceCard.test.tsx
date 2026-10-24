import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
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
  callId: "call-test-1",
};

function mockReply(evidencePayload: unknown) {
  vi.mocked(sendCallMessage).mockResolvedValue({
    reply: "Ah boy, what happened?",
    state: { ended: false, money_lost: 4850, actions_taken: [] },
    events: [{ type: "evidence_sent", payload: { evidence: evidencePayload } }],
  } as any);
}

async function sendOneMessage(container: HTMLElement) {
  const input = container.querySelector("input[type='text']") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "Please send me the SMS screenshot" } });
  fireEvent.keyDown(input, { key: "Enter" });
}

function evidenceCardText(): string {
  const title = screen.getByText(/Captured Incident Evidence/);
  const card = title.closest(".animate-fade-in") as HTMLElement;
  return card.textContent ?? "";
}

describe("WhatsAppCallModal evidence card (F02-P2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("shows the backend mule truth as the receiving account", async () => {
    mockReply({
      tool_truth: { semak_mule: { bank: "CIMB Bank", account: "7012984123" } },
    });
    const { container } = render(<WhatsAppCallModal {...baseProps} />);
    await sendOneMessage(container);

    await waitFor(() => expect(screen.getByText(/Captured Incident Evidence/)).toBeTruthy());
    const text = evidenceCardText();
    expect(text).toContain("Receiving account");
    expect(text).toContain("CIMB Bank • 7012984123");
  });

  it("omits the account line and invents no bank or account when the backend gives none", async () => {
    mockReply({ tool_truth: {} });
    const { container } = render(<WhatsAppCallModal {...baseProps} />);
    await sendOneMessage(container);

    await waitFor(() => expect(screen.getByText(/Captured Incident Evidence/)).toBeTruthy());
    const text = evidenceCardText();
    expect(text).not.toContain("Receiving account");
    expect(text).not.toContain("CIMB");
    expect(text).not.toContain("Maybank");
    expect(text).not.toContain("7012984123");
    expect(text).not.toContain("4,850");
  });
});
