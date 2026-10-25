import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ExpertDemoView } from "./ExpertDemoView";
import { fetchExpertScript } from "../../services/api";
import { audioManager } from "../../utils/audioEffects";

// Captured onEnd callbacks of every speak() call, so the test decides when a line ends.
const speakCalls: { text: string; options: any; onEnd?: () => void }[] = [];

vi.mock("../../utils/audioEffects", () => ({
  audioManager: {
    speak: vi.fn((text: string, options: any, _onStart?: () => void, onEnd?: () => void) => {
      speakCalls.push({ text, options, onEnd });
    }),
    stopSpeaking: vi.fn(),
  },
}));

vi.mock("./MockBrowserModal", () => ({
  MockBrowserView: (props: any) => (
    <div data-testid="mock-browser" data-tool={props.initialTool}>
      <div data-spot="semak-reports">reports</div>
    </div>
  ),
}));

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    fetchExpertScript: vi.fn(async () => ({
      steps: [
        { say: "First, check the account on Semak Mule.", tool: "semak_mule", spot: "semak-reports", caption: "12 reports" },
        { say: "Then call 997.", tool: null, spot: null, caption: "Call NSRC" },
        { say: "Finally, freeze the bank account.", tool: null, spot: null, caption: "Freeze" },
      ],
    })),
  };
});

const timeline = [
  { t_ms: 5000, actor: "player", type: "tool_used", payload: { tool: "semak_mule" } },
  { t_ms: 40000, actor: "player", type: "call_started", payload: { number: "997" } },
] as any[];

function renderView(onClose = vi.fn()) {
  render(<ExpertDemoView scenarioId="scam_1" helperTimeline={timeline} onClose={onClose} />);
  return onClose;
}

describe("ExpertDemoView (13d)", () => {
  beforeEach(() => {
    speakCalls.length = 0;
    vi.mocked(audioManager.speak).mockClear();
    vi.mocked(fetchExpertScript).mockClear();
  });

  it("fetches the expert script with scenario id and helper timeline", async () => {
    renderView();
    await waitFor(() => expect(fetchExpertScript).toHaveBeenCalledWith("scam_1", timeline));
  });

  it("speaks the first step with the expert voice and shows its caption", async () => {
    renderView();
    await waitFor(() => expect(speakCalls.length).toBe(1));
    expect(speakCalls[0].text).toBe("First, check the account on Semak Mule.");
    expect(speakCalls[0].options?.role).toBe("expert");
    expect(screen.getAllByText("12 reports").length).toBeGreaterThan(0);
  });

  it("shows the mock browser on the step's tool", async () => {
    renderView();
    const browser = await screen.findByTestId("mock-browser");
    expect(browser.getAttribute("data-tool")).toBe("semak_mule");
  });

  it("advances to the next step when the spoken line ends", async () => {
    renderView();
    await waitFor(() => expect(speakCalls.length).toBe(1));
    speakCalls[0].onEnd?.();
    await waitFor(() => expect(speakCalls.length).toBe(2));
    expect(speakCalls[1].text).toBe("Then call 997.");
    expect(screen.getAllByText("Call NSRC").length).toBeGreaterThan(0);
  });

  it("has labelled previous / pause / next controls", async () => {
    renderView();
    await waitFor(() => expect(speakCalls.length).toBe(1));
    expect(screen.getByRole("button", { name: /previous step/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^pause$/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /next step/i })).toBeTruthy();
  });

  it("pause turns into play, and a line ending while paused does not advance", async () => {
    renderView();
    await waitFor(() => expect(speakCalls.length).toBe(1));
    fireEvent.click(screen.getByRole("button", { name: /^pause$/i }));
    expect(screen.getByRole("button", { name: /^play$/i })).toBeTruthy();
    speakCalls[0].onEnd?.();
    await new Promise((r) => setTimeout(r, 20));
    expect(speakCalls.length).toBe(1);
    expect(screen.getAllByText("12 reports").length).toBeGreaterThan(0);
  });

  it("next step jumps forward and speaks that step", async () => {
    renderView();
    await waitFor(() => expect(speakCalls.length).toBe(1));
    fireEvent.click(screen.getByRole("button", { name: /next step/i }));
    await waitFor(() => expect(speakCalls.some((c) => c.text === "Then call 997.")).toBe(true));
    expect(screen.getAllByText("Call NSRC").length).toBeGreaterThan(0);
  });

  it("shows the helper's timeline beside the expert steps", async () => {
    renderView();
    await screen.findByTestId("helper-timeline");
    expect(screen.getByTestId("helper-timeline").textContent).toMatch(/00:05/);
    expect(screen.getByTestId("helper-timeline").textContent).toMatch(/00:40/);
    expect(screen.getByTestId("expert-steps").textContent).toMatch(/Then call 997\./);
  });

  it("close button calls onClose", async () => {
    const onClose = renderView();
    fireEvent.click(await screen.findByRole("button", { name: /close/i }));
    expect(onClose).toHaveBeenCalled();
  });
});
