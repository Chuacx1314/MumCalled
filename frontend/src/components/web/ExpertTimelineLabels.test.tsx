// Ticket 40 (player report: helper timeline shows "message" on every row). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ExpertDemoView } from "./ExpertDemoView";

vi.mock("../../utils/audioEffects", () => ({ audioManager: { speak: vi.fn(), stopSpeaking: vi.fn() } }));
vi.mock("./MockBrowserModal", () => ({ MockBrowserView: () => <div /> }));
vi.mock("../../services/api", async (orig) => ({
  ...((await orig()) as any),
  fetchExpertScript: vi.fn(async () => ({ steps: [{ say: "Hi", tool: null }] })),
}));

const ev = (t_ms: number, actor: string, type: string, payload: any) => ({ t_ms, actor, type, payload }) as any;

describe("helper timeline shows what happened (40)", () => {
  it("labels messages, dials and tool checks in plain words", async () => {
    render(
      <ExpertDemoView
        scenarioId="s"
        onClose={vi.fn()}
        helperTimeline={[
          ev(1000, "helper", "message", { text: "this is fake" }),
          ev(2000, "mum", "message", { text: "Should I click open or not?" }),
          ev(3000, "helper", "dial", { number: "997" }),
          ev(4000, "helper", "tool_used", { tool: "semak_mule" }),
        ]}
      />
    );
    const tl = await screen.findByTestId("helper-timeline");
    expect(tl.textContent).toContain("You: this is fake");
    expect(tl.textContent).toContain("Mum: Should I click open or not?");
    expect(tl.textContent).toContain("Dialled 997");
    expect(tl.textContent).toContain("Checked Semak Mule");
    expect(tl.textContent).not.toMatch(/\bmessage\b/);
  });
});
