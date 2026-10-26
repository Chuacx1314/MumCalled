// Ticket 41a2 (Mum's mood is real). Written by the orchestrator; builders must not edit this file.
// The call glow follows the mood Mum's agent reports (state.mood), not a hardcoded DISTRESSED.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { sendCallMessage } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return { ...actual, sendCallMessage: vi.fn() };
});

const props = {
  status: "active" as const,
  onAccept: vi.fn(),
  onDecline: vi.fn(),
  onEndCall: vi.fn(),
  onMinimize: vi.fn(),
  onExpand: vi.fn(),
  callDuration: "00:10",
  scenarioId: "pos_laju_fpx",
  callId: "call-test-mood",
};

const reply = (mood?: string) =>
  ({ reply: "Okay boy.", state: { ended: false, money_lost: 0, actions_taken: [], ...(mood ? { mood } : {}) }, events: [] }) as any;

async function send(container: HTMLElement, text: string) {
  const input = container.querySelector("input[type='text']") as HTMLInputElement;
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() => expect(screen.queryByText(/Mum is responding/)).toBeNull());
}

const level = () => screen.getByTestId("panic-glow").getAttribute("data-level");

describe("Mum's reported mood drives the glow (41a2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("calm -> no glow, anxious -> amber, panicked -> red", async () => {
    vi.mocked(sendCallMessage)
      .mockResolvedValueOnce(reply("calm"))
      .mockResolvedValueOnce(reply("anxious"))
      .mockResolvedValueOnce(reply("panicked"));
    const { container } = render(<WhatsAppCallModal {...props} />);
    await send(container, "It's a scam, don't pay.");
    await waitFor(() => expect(level()).toBe("none"));
    await send(container, "Wait, what did they say?");
    await waitFor(() => expect(level()).toBe("amber"));
    await send(container, "Hurry up!");
    await waitFor(() => expect(level()).toBe("red"));
  });

  it("calmer is amber, and a reply without a mood keeps the last level", async () => {
    vi.mocked(sendCallMessage).mockResolvedValueOnce(reply("calmer")).mockResolvedValueOnce(reply());
    const { container } = render(<WhatsAppCallModal {...props} />);
    await send(container, "Breathe, Mum.");
    await waitFor(() => expect(level()).toBe("amber"));
    await send(container, "Okay.");
    await waitFor(() => expect(level()).toBe("amber"));
  });
});
