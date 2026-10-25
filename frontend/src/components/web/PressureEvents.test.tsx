// Ticket 09 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { WhatsAppCallModal } from "./WhatsAppCallModal";
import { fetchPressureEvents } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return { ...actual, fetchPressureEvents: vi.fn() };
});
const anyFn = vi.hoisted(() => () => new Proxy({}, { get: (t: any, k) => (t[k] ??= vi.fn()) }));
vi.mock("../../utils/audioEffects", () => ({ audioManager: anyFn() }));
vi.mock("../../services/eventLogger", () => ({ globalEventLogger: anyFn() }));

describe("Ticket 09: scammer pressure during the call", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("polls for pressure events and shows the incoming item and Mum's reaction", async () => {
    vi.mocked(fetchPressureEvents).mockResolvedValue({ events: [], reply: null } as any);
    vi.mocked(fetchPressureEvents).mockResolvedValueOnce({
      events: [{ id: "sms_final", kind: "sms", sender: "PDRM-NOTIS", text: "FINAL NOTICE: settle saman within 1 hour" }],
      reply: "Aiyo, now they SMS me again!",
      state: { ended: false },
    } as any);

    render(
      <WhatsAppCallModal status="active" onAccept={vi.fn()} onDecline={vi.fn()} onEndCall={vi.fn()}
        onMinimize={vi.fn()} onExpand={vi.fn()} callDuration="00:10" scenarioId="pdrm_saman_vbs_zip" callId="c1" />
    );

    await waitFor(() => expect(fetchPressureEvents).toHaveBeenCalledWith("c1", expect.any(Number)), { timeout: 7000 });
    await waitFor(() => expect(screen.getAllByText(/FINAL NOTICE: settle saman/).length).toBeGreaterThan(0));
    expect(screen.getAllByText(/PDRM-NOTIS/).length).toBeGreaterThan(0);
    expect(screen.getByText("Aiyo, now they SMS me again!")).toBeTruthy();
  }, 15000);
});
